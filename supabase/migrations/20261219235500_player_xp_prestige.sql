-- PUMPFUN PIRATES · account XP (Level 1-50, 133,875 XP) and player Prestige backend
-- New dedicated tables and atomic RPCs only.
-- Touches NO existing tables, wallets, saves, balances, ship upgrades, or ship Prestige (pvp_prestige / pvp_owned).
-- Rollout: keep PFP_XP_ENABLED unset / false in Edge Function env until staging acceptance passes.
-- Rollback (non-destructive): disable PFP_XP_ENABLED and hide account-level UI; preserve already-earned rows.

begin;

-- 1. Account-wide XP & player Prestige state (keyed by canonical public.pvp_main(player_id))
create table if not exists public.player_progress (
  player_id text primary key check (player_id ~ '^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$'),
  lifetime_xp bigint not null default 0 check (lifetime_xp >= 0),
  cycle_xp bigint not null default 0 check (cycle_xp >= 0),
  prestige integer not null default 0 check (prestige >= 0),
  revision bigint not null default 0 check (revision >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Deterministic lifetime XP leaderboard ordering: lifetime_xp DESC, prestige DESC, updated_at ASC, player_id ASC
create index if not exists player_progress_lifetime_rank_idx
  on public.player_progress (lifetime_xp desc, prestige desc, updated_at asc, player_id asc)
  where lifetime_xp > 0;

-- 2. Authoritative XP receipt ledger (idempotent per source + event_id + recipient)
create table if not exists public.player_xp_event (
  id bigserial primary key,
  source text not null check (char_length(source) between 1 and 40 and source ~ '^[a-z0-9_]+$'),
  event_id text not null check (char_length(event_id) between 1 and 128),
  player_id text not null check (player_id ~ '^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$'),
  awarded_xp integer not null check (awarded_xp > 0 and awarded_xp <= 10000),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (source, event_id, player_id)
);

create index if not exists player_xp_event_player_created_idx
  on public.player_xp_event (player_id, created_at desc);

-- 3. Dedicated player Prestige cosmetic entitlements (separate from ship Prestige pvp_prestige / pvp_owned)
create table if not exists public.player_prestige_entitlements (
  player_id text not null check (player_id ~ '^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$'),
  entitlement text not null check (char_length(entitlement) between 1 and 64 and entitlement ~ '^[a-z0-9_:-]+$'),
  granted_at_prestige integer not null check (granted_at_prestige >= 1),
  created_at timestamptz not null default now(),
  primary key (player_id, entitlement)
);

-- RLS enabled, zero direct client reads or writes; service_role / definer RPCs only
alter table public.player_progress enable row level security;
alter table public.player_xp_event enable row level security;
alter table public.player_prestige_entitlements enable row level security;

revoke all on public.player_progress, public.player_xp_event, public.player_prestige_entitlements from public, anon, authenticated;
revoke all on sequence public.player_xp_event_id_seq from public, anon, authenticated;

grant select, insert, update on public.player_progress to service_role;
grant select, insert on public.player_xp_event to service_role;
grant usage, select on sequence public.player_xp_event_id_seq to service_role;
grant select, insert on public.player_prestige_entitlements to service_role;

-- Atomic XP award RPC:
-- - Canonicalizes player via public.pvp_main(p_player)
-- - Serializes concurrent awards per player via FOR UPDATE on player_progress
-- - Inserts receipt with ON CONFLICT (source, event_id, player_id) DO NOTHING
-- - Increments lifetime_xp and cycle_xp ONLY if receipt was newly inserted
-- - Excess XP at Level 50 (133,875 cycle_xp): lifetime_xp keeps incrementing for lifetime rank,
--   in-cycle level stays bounded to 50, and cycle_xp resets to 0 on Prestige (excess does not carry over).
create or replace function public.pvp_xp_award(
  p_player text,
  p_source text,
  p_event_id text,
  p_amount integer,
  p_metadata jsonb default '{}'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  pid text;
  prog public.player_progress;
  inserted integer := 0;
  skel boolean := false;
begin
  if p_player is null or p_player !~ '^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$' then
    return jsonb_build_object('ok', false, 'why', 'bad_player');
  end if;
  pid := public.pvp_main(p_player);
  if pid is null or pid !~ '^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$' then
    return jsonb_build_object('ok', false, 'why', 'bad_player');
  end if;
  if p_source is null or p_source !~ '^[a-z0-9_]{1,40}$' then
    return jsonb_build_object('ok', false, 'why', 'bad_source');
  end if;
  if p_event_id is null or char_length(btrim(p_event_id)) = 0 or char_length(p_event_id) > 128 then
    return jsonb_build_object('ok', false, 'why', 'bad_event_id');
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000 then
    return jsonb_build_object('ok', false, 'why', 'bad_amount');
  end if;

  insert into public.player_progress (player_id) values (pid)
    on conflict (player_id) do nothing;

  select * into prog from public.player_progress where player_id = pid for update;

  insert into public.player_xp_event (source, event_id, player_id, awarded_xp, metadata)
  values (p_source, p_event_id, pid, p_amount, coalesce(p_metadata, '{}'::jsonb))
  on conflict (source, event_id, player_id) do nothing;
  get diagnostics inserted = row_count;

  if inserted = 1 then
    update public.player_progress
      set lifetime_xp = lifetime_xp + p_amount,
          cycle_xp = cycle_xp + p_amount,
          updated_at = now()
      where player_id = pid
      returning * into prog;
  end if;

  select exists(
    select 1 from public.player_prestige_entitlements
    where player_id = pid and entitlement = 'cosmetic:skeleton'
  ) into skel;

  return jsonb_build_object(
    'ok', true,
    'duplicate', inserted = 0,
    'awarded_xp', case when inserted = 1 then p_amount else 0 end,
    'lifetime_xp', prog.lifetime_xp,
    'cycle_xp', prog.cycle_xp,
    'prestige', prog.prestige,
    'revision', prog.revision,
    'skeleton_unlocked', skel
  );
end $$;

revoke all on function public.pvp_xp_award(text, text, text, integer, jsonb) from public, anon, authenticated;
grant execute on function public.pvp_xp_award(text, text, text, integer, jsonb) to service_role;

-- Atomic player Prestige RPC:
-- - Conditioned on exact revision match AND cycle_xp >= 133875 (Level 50 threshold; never trusts client level)
-- - Resets ONLY cycle_xp = 0 (does not carry excess into next cycle)
-- - Increments prestige + 1 and revision + 1; preserves lifetime_xp untouched
-- - Grants 'cosmetic:skeleton' once on first Prestige (ON CONFLICT DO NOTHING)
-- - Never touches inventory, currency, ships, ship upgrades/Prestige, unlocks, or K/D
create or replace function public.pvp_player_prestige(
  p_player text,
  p_expected_revision bigint
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  pid text;
  prog public.player_progress;
  granted integer := 0;
  c_level50_xp constant bigint := 133875;
begin
  if p_player is null or p_player !~ '^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$' then
    return jsonb_build_object('ok', false, 'why', 'bad_player');
  end if;
  if p_expected_revision is null or p_expected_revision < 0 then
    return jsonb_build_object('ok', false, 'why', 'bad_revision');
  end if;
  pid := public.pvp_main(p_player);
  if pid is null or pid !~ '^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$' then
    return jsonb_build_object('ok', false, 'why', 'bad_player');
  end if;

  insert into public.player_progress (player_id) values (pid)
    on conflict (player_id) do nothing;

  select * into prog from public.player_progress where player_id = pid for update;

  if prog.revision <> p_expected_revision then
    return jsonb_build_object(
      'ok', false,
      'why', 'stale_revision',
      'revision', prog.revision,
      'cycle_xp', prog.cycle_xp,
      'lifetime_xp', prog.lifetime_xp,
      'prestige', prog.prestige
    );
  end if;

  if prog.cycle_xp < c_level50_xp then
    return jsonb_build_object(
      'ok', false,
      'why', 'not_max_level',
      'need_xp', c_level50_xp,
      'cycle_xp', prog.cycle_xp,
      'revision', prog.revision
    );
  end if;

  update public.player_progress
    set cycle_xp = 0,
        prestige = prestige + 1,
        revision = revision + 1,
        updated_at = now()
    where player_id = pid
    returning * into prog;

  insert into public.player_prestige_entitlements (player_id, entitlement, granted_at_prestige)
  values (pid, 'cosmetic:skeleton', prog.prestige)
  on conflict (player_id, entitlement) do nothing;
  get diagnostics granted = row_count;

  return jsonb_build_object(
    'ok', true,
    'lifetime_xp', prog.lifetime_xp,
    'cycle_xp', prog.cycle_xp,
    'prestige', prog.prestige,
    'revision', prog.revision,
    'skeleton_unlocked', true,
    'skeleton_newly_granted', granted = 1
  );
end $$;

revoke all on function public.pvp_player_prestige(text, bigint) from public, anon, authenticated;
grant execute on function public.pvp_player_prestige(text, bigint) to service_role;

-- Read one player's XP progress, lifetime rank, confirmed K/D, and skeleton entitlement (read-only; no row creation)
create or replace function public.pvp_player_progress_get(p_player text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  pid text;
  prog public.player_progress;
  has_prog boolean := false;
  skel boolean := false;
  my_rank bigint := null;
  my_kills bigint := 0;
  my_deaths bigint := 0;
begin
  if p_player is null or p_player !~ '^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$' then
    return jsonb_build_object('ok', false, 'why', 'bad_player');
  end if;
  pid := public.pvp_main(p_player);

  select * into prog from public.player_progress where player_id = pid;
  has_prog := found;

  select exists(
    select 1 from public.player_prestige_entitlements
    where player_id = pid and entitlement = 'cosmetic:skeleton'
  ) into skel;

  select count(*) into my_kills from public.pvp_kills where killer_id = pid;
  select count(*) into my_deaths from public.pvp_kills where victim_id = pid;

  if has_prog and prog.lifetime_xp > 0 then
    select 1 + count(*) into my_rank
    from public.player_progress o
    where o.lifetime_xp > 0
      and o.player_id <> pid
      and (
        o.lifetime_xp > prog.lifetime_xp
        or (o.lifetime_xp = prog.lifetime_xp and o.prestige > prog.prestige)
        or (o.lifetime_xp = prog.lifetime_xp and o.prestige = prog.prestige and o.updated_at < prog.updated_at)
        or (o.lifetime_xp = prog.lifetime_xp and o.prestige = prog.prestige and o.updated_at = prog.updated_at and o.player_id < prog.player_id)
      );
  end if;

  return jsonb_build_object(
    'ok', true,
    'lifetime_xp', case when has_prog then prog.lifetime_xp else 0 end,
    'cycle_xp', case when has_prog then prog.cycle_xp else 0 end,
    'prestige', case when has_prog then prog.prestige else 0 end,
    'revision', case when has_prog then prog.revision else 0 end,
    'skeleton_unlocked', skel,
    'rank', my_rank,
    'kills', my_kills,
    'deaths', my_deaths
  );
end $$;

revoke all on function public.pvp_player_progress_get(text) from public, anon, authenticated;
grant execute on function public.pvp_player_progress_get(text) to service_role;

-- Public lifetime XP leaderboard with confirmed K/D (display names and rankings only; NEVER exposes account/device/wallet IDs)
create or replace function public.pvp_xp_board(p_limit integer default 50)
returns table (
  rank bigint,
  name text,
  lifetime_xp bigint,
  cycle_xp bigint,
  prestige integer,
  kills bigint,
  deaths bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with k as (
    select killer_id as id, count(*) as kills from public.pvp_kills group by killer_id
  ),
  d as (
    select victim_id as id, count(*) as deaths from public.pvp_kills group by victim_id
  ),
  ranked as (
    select
      row_number() over (order by pp.lifetime_xp desc, pp.prestige desc, pp.updated_at asc, pp.player_id asc) as rank,
      coalesce(p.name, 'PIRATE') as name,
      pp.lifetime_xp,
      pp.cycle_xp,
      pp.prestige,
      coalesce(k.kills, 0) as kills,
      coalesce(d.deaths, 0) as deaths
    from public.player_progress pp
    left join public.pvp_players p on p.id = pp.player_id
    left join k on k.id = pp.player_id
    left join d on d.id = pp.player_id
    where pp.lifetime_xp > 0
  )
  select rank, name, lifetime_xp, cycle_xp, prestige, kills, deaths
  from ranked
  order by rank asc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

revoke all on function public.pvp_xp_board(integer) from public, anon, authenticated;
grant execute on function public.pvp_xp_board(integer) to service_role;

commit;
