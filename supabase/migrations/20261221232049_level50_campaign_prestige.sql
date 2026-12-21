-- Replace both legacy entry points before a new client can offer Prestige.
-- Migration itself changes no player records.
begin;
create or replace function public.pvp_prestige_do(
  p_player text, p_store text, p_store_id text, p_max jsonb, p_from integer, p_force boolean default false
) returns jsonb language sql security definer set search_path = pg_catalog
as $$ select jsonb_build_object('ok',false,'why','refresh_for_campaign_prestige') $$;

create or replace function public.pvp_player_prestige(p_player text, p_expected_revision bigint)
returns jsonb language sql security definer set search_path = pg_catalog
as $$ select jsonb_build_object('ok',false,'why','refresh_for_campaign_prestige') $$;

create or replace function public.pvp_campaign_prestige(
  p_player text, p_store text, p_expected_revision bigint
) returns jsonb language plpgsql security definer set search_path = pg_catalog
as $$
declare
  pid text := public.pvp_main(p_player);
  prog public.player_progress;
  ship_level integer;
  upgrades_before jsonb;
  booty integer;
  save_rev integer;
  zero_levels jsonb;
  skeleton_added integer;
begin
  if pid is null or pid !~ '^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$'
     or p_expected_revision is null or p_expected_revision < 0 then
    return jsonb_build_object('ok',false,'why','bad_request');
  end if;

  -- Lock the actual ship save first. Every mutation below rolls back together.
  if p_store = 'wallet' and pid like 'wallet:%' then
    select s.upgrades,s.gold,s.shop_rev into upgrades_before,booty,save_rev
      from public.pvp_profiles s where s.id=pid for update;
  elsif p_store = 'dev' and pid like 'dev:%' then
    select s.upgrades,s.gold,s.shop_rev into upgrades_before,booty,save_rev
      from public.pvp_dev_profiles s where s.id=pid for update;
  elsif p_store = 'group' and pid like 'dev:%' then
    select s.upgrades,s.gold into upgrades_before,booty
      from public.pvp_group_saves s where s.main=pid for update;
  else
    return jsonb_build_object('ok',false,'why','bad_store');
  end if;
  if not found then return jsonb_build_object('ok',false,'why','no_save'); end if;

  select * into prog from public.player_progress where player_id=pid for update;
  if not found then return jsonb_build_object('ok',false,'why','not_max_level'); end if;
  if prog.revision <> p_expected_revision then
    return jsonb_build_object('ok',false,'why','stale_revision');
  end if;
  if prog.cycle_xp < 133875 then return jsonb_build_object('ok',false,'why','not_max_level'); end if;

  insert into public.pvp_prestige (player_id) values (pid) on conflict (player_id) do nothing;
  select level into ship_level from public.pvp_prestige where player_id=pid for update;
  if ship_level >= 100 then return jsonb_build_object('ok',false,'why','top_prestige'); end if;

  select coalesce(jsonb_object_agg(k, 0), '{}'::jsonb) into zero_levels
    from jsonb_object_keys(coalesce(upgrades_before, '{}'::jsonb)) as t(k);
  update public.pvp_prestige set level=ship_level+1, updated_at=now(),
    log=log || jsonb_build_array(jsonb_build_object(
      'at',now(),'from',ship_level,'store',p_store,'levels',upgrades_before,'mode','level50'
    )) where player_id=pid;

  -- Revision fences older ship snapshots. No change to gold, gold_pending, gear or ownership.
  if p_store='wallet' then
    update public.pvp_profiles set upgrades=zero_levels, shop_rev=coalesce(shop_rev,0)+1
      where id=pid returning shop_rev into save_rev;
  elsif p_store='dev' then
    update public.pvp_dev_profiles set upgrades=zero_levels, shop_rev=coalesce(shop_rev,0)+1
      where id=pid returning shop_rev into save_rev;
  else
    update public.pvp_group_saves set upgrades=zero_levels where main=pid;
  end if;

  update public.player_progress set cycle_xp=0, prestige=prestige+1,
    revision=revision+1, updated_at=now() where player_id=pid returning * into prog;
  insert into public.player_prestige_entitlements (player_id, entitlement, granted_at_prestige)
    values (pid,'cosmetic:skeleton',prog.prestige) on conflict (player_id,entitlement) do nothing;
  get diagnostics skeleton_added=row_count;
  return jsonb_build_object(
    'ok',true,'ship_prestige',ship_level+1,'levels',zero_levels,'gold',booty,'rev',save_rev,
    'prestige',prog.prestige,'revision',prog.revision,'cycle_xp',prog.cycle_xp,
    'lifetime_xp',prog.lifetime_xp,'skeleton_unlocked',true,'skeleton_newly_granted',skeleton_added=1
  );
end $$;

-- The shared owner save has no shop_rev. Evaluate the epoch under the very same
-- row lock as the reset, before allowing its existing max-merge of upgrade tiers.
create or replace function public.pvp_campaign_group_sync(
  p_dev text, p_gold integer, p_delta integer, p_levels jsonb,
  p_gain_base integer, p_gain_per_min integer, p_seen integer
) returns jsonb language plpgsql security definer set search_path = pg_catalog
as $$
declare
  pid text := public.pvp_main(p_dev);
  lv integer;
begin
  if pid is null or not exists (select 1 from public.pvp_alias a where a.main=pid) then
    return jsonb_build_object('ok',false,'why','not a group');
  end if;
  insert into public.pvp_group_saves (main) values (pid) on conflict (main) do nothing;
  perform 1 from public.pvp_group_saves where main=pid for update;
  select level into lv from public.pvp_prestige where player_id=pid;
  if coalesce(p_seen,0)<coalesce(lv,0) then p_levels:='{}'::jsonb; end if;
  return public.pvp_group_sync(p_dev,p_gold,p_delta,p_levels,p_gain_base,p_gain_per_min)
    || jsonb_build_object('prestige',coalesce(lv,0));
end $$;

revoke all on function public.pvp_campaign_prestige(text,text,bigint) from public, anon, authenticated;
revoke all on function public.pvp_campaign_group_sync(text,integer,integer,jsonb,integer,integer,integer) from public, anon, authenticated;
grant execute on function public.pvp_campaign_prestige(text,text,bigint) to service_role;
grant execute on function public.pvp_campaign_group_sync(text,integer,integer,jsonb,integer,integer,integer) to service_role;
commit;
