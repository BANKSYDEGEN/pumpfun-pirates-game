-- HELD: additive transaction to prevent an account sync from overwriting a
-- newer account mirror after a concurrent stock debit or account sync.
-- No existing writer is changed, no account is enrolled, no stock is enabled.
create or replace function public.pfp_acct_sync_commit_v1(
  p_dev text, p_main text, p_token_hash text,
  p_expected_gold integer, p_expected_rev integer, p_expected_updated_at timestamptz,
  p_expected_last jsonb, p_expected_last_at timestamptz,
  p_next jsonb, p_next_last jsonb, p_exp timestamptz
) returns text language plpgsql security invoker set search_path = pg_catalog, public as $$
declare
  r public.pvp_dev_profiles%rowtype;
  d public.pvp_acct_devices%rowtype;
  n public.pvp_dev_profiles%rowtype;
  stamp timestamptz;
begin
  -- Consistent profile-then-device lock order for the stock transaction too.
  select * into r from public.pvp_dev_profiles where id=p_main for update;
  if not found then return 'missing_profile'; end if;
  select * into d from public.pvp_acct_devices where dev=p_dev for update;
  if not found or d.main is distinct from p_main
    or d.token_hash is distinct from p_token_hash or d.expires_at<=clock_timestamp()
    then return 'identity_changed'; end if;
  if d.last is distinct from p_expected_last or d.last_at is distinct from p_expected_last_at
    then return 'mirror_changed'; end if;
  if r.gold is distinct from p_expected_gold or r.shop_rev is distinct from p_expected_rev
    or r.updated_at is distinct from p_expected_updated_at then return 'profile_changed'; end if;
  if jsonb_typeof(p_next) is distinct from 'object' or jsonb_typeof(p_next_last) is distinct from 'object'
    or p_exp is null or p_exp <= clock_timestamp() or p_exp>clock_timestamp()+interval '61 days'
    then return 'invalid'; end if;
  -- Edge must still calculate caps, owned/equipped state and prestige before
  -- calling this restricted RPC. Explicit column set does not permit rev/ID writes.
  n := jsonb_populate_record(r,p_next);
  if n.gold is null or n.gold not between 0 and 10000000
    or n.upgrades is null or n.skin is null or n.gear is null
    or n.kills is null or n.deaths is null or n.bot_kills is null
    or n.harbor_kills is null or n.boss_kills is null or n.battery_hits is null
    or p_next_last is distinct from jsonb_build_object('gold',n.gold,'stats',jsonb_build_object(
       'kills',n.kills,'deaths',n.deaths,'botKills',n.bot_kills,'harborKills',n.harbor_kills,
       'bossKills',n.boss_kills,'batteryHits',n.battery_hits))
    then return 'invalid'; end if;
  stamp := greatest(clock_timestamp(), r.updated_at+interval '1 microsecond',
                    d.last_at+interval '1 microsecond');
  update public.pvp_dev_profiles set gold=n.gold, upgrades=n.upgrades, skin=n.skin, gear=n.gear,
     kills=n.kills, deaths=n.deaths, bot_kills=n.bot_kills, harbor_kills=n.harbor_kills,
     boss_kills=n.boss_kills, battery_hits=n.battery_hits, updated_at=stamp where id=p_main;
  update public.pvp_acct_devices set last=p_next_last, last_at=stamp,
    expires_at=greatest(d.expires_at,p_exp) where dev=p_dev;
  return 'committed';
end;
$$;
revoke all on function public.pfp_acct_sync_commit_v1(text,text,text,integer,integer,timestamptz,jsonb,timestamptz,jsonb,jsonb,timestamptz) from public, anon, authenticated;
grant execute on function public.pfp_acct_sync_commit_v1(text,text,text,integer,integer,timestamptz,jsonb,timestamptz,jsonb,jsonb,timestamptz) to service_role;
