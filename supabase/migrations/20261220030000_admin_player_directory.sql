-- PUMPFUN PIRATES · Fleet Intelligence historical player directory (owner-only, read-only).
-- Additive read-only RPC only: ZERO table changes, ZERO mutations to player state, saves, balances, XP, or inventory.
-- Deploy this migration BEFORE or alongside the updated pvp edge function.
-- Service-role only; double owner-gated via public.pvp_inv_owner().
begin;

create or replace function public.pvp_admin_player_directory(
  p_owner text,
  p_limit integer default 40,
  p_query text default null,
  p_sort text default 'last_activity',
  p_filter text default 'all',
  p_xp_enabled boolean default false,
  p_as_of timestamptz default now(),
  p_cursor_val text default null,
  p_cursor_key text default null,
  p_salt text default ''
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 40), 1), 100);
  v_query text := nullif(lower(btrim(coalesce(p_query, ''))), '');
  v_sort text := coalesce(nullif(btrim(p_sort), ''), 'last_activity');
  v_filter text := coalesce(nullif(btrim(p_filter), ''), 'all');
  v_as_of timestamptz := coalesce(p_as_of, now());
  v_xp_ready boolean := coalesce(p_xp_enabled, false) and to_regclass('public.player_progress') is not null;
  v_salt text := coalesce(p_salt, '');
  v_rows jsonb := '[]'::jsonb;
  v_has_more boolean := false;
  v_next_val text := null;
  v_next_key text := null;
begin
  -- Double owner gate: service_role only + canonical owner identity check.
  if p_owner is distinct from public.pvp_inv_owner() then
    return jsonb_build_object('ok', false, 'why', 'owner only');
  end if;

  if v_sort not in ('last_activity', 'booty', 'kills', 'xp', 'first_saved', 'name') then
    return jsonb_build_object('ok', false, 'why', 'bad sort');
  end if;

  if v_filter not in ('all', 'online', 'has_pvp', 'has_xp') then
    return jsonb_build_object('ok', false, 'why', 'bad filter');
  end if;

  with
  -- 1. Canonical retained identities (resolved once via pvp_main; distinct people never merged by display name)
  canonical_ids as (
    select distinct public.pvp_main(id) as pid from public.pvp_players
    union
    select distinct public.pvp_main(id) as pid from public.pvp_profiles
    union
    select distinct public.pvp_main(id) as pid from public.pvp_dev_profiles
    union
    select distinct main as pid from public.pvp_group_saves
  ),
  -- 2. Authoritative display name per canonical identity
  names as (
    select distinct on (public.pvp_main(id))
      public.pvp_main(id) as pid,
      coalesce(nullif(btrim(name), ''), 'PIRATE') as display_name
    from public.pvp_players
    order by public.pvp_main(id), (id = public.pvp_main(id)) desc, updated_at desc, id asc
  ),
  -- 3. Saved profiles union (wallet + device) matching migration 064 canonical precedence
  profiles as (
    select id, gold, created_at, updated_at from public.pvp_profiles
    union all
    select id, gold, created_at, updated_at from public.pvp_dev_profiles
  ),
  canonical_profile as (
    select distinct on (public.pvp_main(id))
      public.pvp_main(id) as pid,
      gold,
      updated_at
    from profiles
    order by public.pvp_main(id), updated_at desc, id asc
  ),
  first_saved as (
    select public.pvp_main(id) as pid, min(created_at) as first_saved_at
    from profiles
    group by 1
  ),
  -- 4. Latest recorded activity timestamp (migration 064 pattern: profile / player / group save)
  activity as (
    select public.pvp_main(id) as pid, updated_at as at from profiles
    union all
    select public.pvp_main(id) as pid, updated_at as at from public.pvp_players
    union all
    select main as pid, updated_at as at from public.pvp_group_saves
  ),
  last_activity as (
    select pid, max(at) as last_recorded_activity_at
    from activity
    group by pid
  ),
  -- 5. Pending owner/market pot (kept separate from saved_booty; never summed into saved_booty)
  pending_pots as (
    select public.pvp_main(player_id) as pid, sum(gold)::bigint as pending_booty
    from public.pvp_inv_owner_pot
    group by 1
  ),
  -- 6. Fresh active session elapsed (<= 45s old, valid reported start; single latest fresh session, never summed)
  fresh_sessions as (
    select distinct on (public.pvp_main(pid))
      public.pvp_main(pid) as pid,
      floor(extract(epoch from (v_as_of - session_started_at)))::integer as elapsed_seconds
    from public.pvp_admin_presence
    where updated_at > v_as_of - interval '45 seconds'
      and updated_at <= v_as_of + interval '5 seconds'
      and session_started_at is not null
      and session_started_at <= v_as_of
      and session_started_at >= v_as_of - interval '7 days'
    order by public.pvp_main(pid), updated_at desc, net_id asc
  ),
  -- 7. Server-recorded confirmed PvP kills & deaths (alias-resolved once without duplicating events)
  kill_counts as (
    select public.pvp_main(killer_id) as pid, count(*)::bigint as kills
    from public.pvp_kills
    where public.pvp_main(killer_id) <> public.pvp_main(victim_id)
    group by 1
  ),
  death_counts as (
    select public.pvp_main(victim_id) as pid, count(*)::bigint as deaths
    from public.pvp_kills
    where public.pvp_main(killer_id) <> public.pvp_main(victim_id)
    group by 1
  ),
  -- 8. Server-authoritative account XP (ONLY when p_xp_enabled is true; legitimate 0 preserved, unknown stays null)
  xp_rows as (
    select distinct on (public.pvp_main(player_id))
      public.pvp_main(player_id) as pid,
      lifetime_xp,
      cycle_xp
    from public.player_progress
    where v_xp_ready
    order by public.pvp_main(player_id), lifetime_xp desc, updated_at desc, player_id asc
  ),
  assembled as (
    select
      -- Non-reversible opaque row key: no raw wallet/device/account ID ever leaves Postgres
      left(encode(sha256(convert_to('dir:' || c.pid || ':' || v_salt, 'UTF8')), 'hex'), 24) as row_key,
      coalesce(n.display_name, 'PIRATE') as display_name,
      fs.first_saved_at,
      la.last_recorded_activity_at,
      null::text as country_or_region,
      sess.elapsed_seconds as current_session_elapsed_seconds,
      null::integer as total_play_seconds,
      coalesce(kc.kills, 0)::bigint as kills,
      coalesce(dc.deaths, 0)::bigint as deaths,
      case when v_xp_ready then xr.lifetime_xp else null::bigint end as lifetime_xp,
      case when v_xp_ready then xr.cycle_xp else null::bigint end as cycle_xp,
      coalesce(g.gold, cp.gold)::bigint as saved_booty,
      case when g.main is not null then g.updated_at else cp.updated_at end as balance_as_of,
      case when coalesce(pp.pending_booty, 0) <> 0 then pp.pending_booty else null::bigint end as pending_booty
    from canonical_ids c
    left join names n on n.pid = c.pid
    left join first_saved fs on fs.pid = c.pid
    left join last_activity la on la.pid = c.pid
    left join canonical_profile cp on cp.pid = c.pid
    left join public.pvp_group_saves g on g.main = c.pid
    left join pending_pots pp on pp.pid = c.pid
    left join fresh_sessions sess on sess.pid = c.pid
    left join kill_counts kc on kc.pid = c.pid
    left join death_counts dc on dc.pid = c.pid
    left join xp_rows xr on xr.pid = c.pid
  ),
  filtered as (
    select *
    from assembled a
    where (v_query is null or position(v_query in lower(a.display_name)) > 0)
      and (
        v_filter = 'all'
        or (v_filter = 'online' and a.current_session_elapsed_seconds is not null)
        or (v_filter = 'has_pvp' and (a.kills > 0 or a.deaths > 0))
        or (v_filter = 'has_xp' and v_xp_ready and a.lifetime_xp is not null and a.lifetime_xp > 0)
      )
  ),
  keyset_filtered as (
    select *
    from filtered f
    where p_cursor_key is null
      or (
        case v_sort
          when 'last_activity' then
            case when p_cursor_val is null then
              (f.last_recorded_activity_at is null and f.row_key > p_cursor_key)
            else
              (f.last_recorded_activity_at < p_cursor_val::timestamptz)
              or (f.last_recorded_activity_at = p_cursor_val::timestamptz and f.row_key > p_cursor_key)
              or (f.last_recorded_activity_at is null)
            end
          when 'booty' then
            case when p_cursor_val is null then
              (f.saved_booty is null and f.row_key > p_cursor_key)
            else
              (f.saved_booty < p_cursor_val::bigint)
              or (f.saved_booty = p_cursor_val::bigint and f.row_key > p_cursor_key)
              or (f.saved_booty is null)
            end
          when 'kills' then
            (f.kills < p_cursor_val::bigint)
            or (f.kills = p_cursor_val::bigint and f.row_key > p_cursor_key)
          when 'xp' then
            case when p_cursor_val is null then
              (f.lifetime_xp is null and f.row_key > p_cursor_key)
            else
              (f.lifetime_xp < p_cursor_val::bigint)
              or (f.lifetime_xp = p_cursor_val::bigint and f.row_key > p_cursor_key)
              or (f.lifetime_xp is null)
            end
          when 'first_saved' then
            case when p_cursor_val is null then
              (f.first_saved_at is null and f.row_key > p_cursor_key)
            else
              (f.first_saved_at > p_cursor_val::timestamptz)
              or (f.first_saved_at = p_cursor_val::timestamptz and f.row_key > p_cursor_key)
              or (f.first_saved_at is null)
            end
          when 'name' then
            (lower(f.display_name) > p_cursor_val)
            or (lower(f.display_name) = p_cursor_val and f.row_key > p_cursor_key)
          else false
        end
      )
  ),
  ordered as (
    select *
    from keyset_filtered
    order by
      case when v_sort = 'last_activity' then last_recorded_activity_at end desc nulls last,
      case when v_sort = 'booty' then saved_booty end desc nulls last,
      case when v_sort = 'kills' then kills end desc,
      case when v_sort = 'xp' then lifetime_xp end desc nulls last,
      case when v_sort = 'first_saved' then first_saved_at end asc nulls last,
      case when v_sort = 'name' then lower(display_name) end asc,
      row_key asc
    limit v_limit + 1
  ),
  numbered as (
    select
      row_number() over () as rn,
      o.*,
      case v_sort
        when 'last_activity' then to_char(o.last_recorded_activity_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
        when 'booty' then o.saved_booty::text
        when 'kills' then o.kills::text
        when 'xp' then o.lifetime_xp::text
        when 'first_saved' then to_char(o.first_saved_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
        when 'name' then lower(o.display_name)
      end as cursor_val
    from ordered o
  ),
  page as (
    select * from numbered where rn <= v_limit
  )
  select
    coalesce(
      (select jsonb_agg(jsonb_build_object(
        'key', p.row_key,
        'displayName', p.display_name,
        'firstSavedAt', p.first_saved_at,
        'lastRecordedActivityAt', p.last_recorded_activity_at,
        'countryOrRegion', null,
        'currentSessionElapsedSeconds', p.current_session_elapsed_seconds,
        'totalPlaySeconds', null,
        'kills', p.kills,
        'deaths', p.deaths,
        'lifetimeXp', p.lifetime_xp,
        'cycleXp', p.cycle_xp,
        'savedBooty', p.saved_booty,
        'balanceAsOf', p.balance_as_of,
        'pendingBooty', p.pending_booty
      ) order by p.rn) from page p),
      '[]'::jsonb
    ),
    exists(select 1 from numbered where rn > v_limit),
    (select p.cursor_val from page p order by p.rn desc limit 1),
    (select p.row_key from page p order by p.rn desc limit 1)
  into v_rows, v_has_more, v_next_val, v_next_key;

  return jsonb_build_object(
    'ok', true,
    'asOf', v_as_of,
    'xpEnabled', v_xp_ready,
    'hasMore', v_has_more,
    'nextCursorVal', case when v_has_more then v_next_val else null end,
    'nextCursorKey', case when v_has_more then v_next_key else null end,
    'rows', v_rows
  );
end $$;

revoke all on function public.pvp_admin_player_directory(text, integer, text, text, text, boolean, timestamptz, text, text, text) from public, anon, authenticated;
grant execute on function public.pvp_admin_player_directory(text, integer, text, text, text, boolean, timestamptz, text, text, text) to service_role;

commit;
