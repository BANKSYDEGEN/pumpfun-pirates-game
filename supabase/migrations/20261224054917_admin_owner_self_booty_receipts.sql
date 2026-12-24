-- Additive owner-only self-credit of fictional in-game Booty.
-- Existing peer admin grants, pending pot, and local profile lanes stay intact.
begin;
create table public.pvp_admin_self_booty_receipts(
  req uuid primary key,
  owner_id text not null check (owner_id ~ '^dev:[0-9a-f]{24}$'),
  raw_id text not null check (raw_id ~ '^dev:[0-9a-f]{24}$'),
  delta integer not null check (delta between 1 and 1000000),
  gold_after integer not null check (gold_after between 0 and 10000000),
  created_at timestamptz not null default clock_timestamp()
);
alter table public.pvp_admin_self_booty_receipts enable row level security;
revoke all on public.pvp_admin_self_booty_receipts from public,anon,authenticated,service_role;

create function public.pvp_admin_self_booty(p_raw text,p_owner text,p_req uuid,p_delta integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare
  main_id text := public.pvp_inv_owner();
  crew public.pvp_group_saves;
  saved public.pvp_admin_self_booty_receipts;
  after_gold integer;
begin
  -- Main owner group is the ONLY supported existing authoritative owner
  -- balance. Extra owner rights are not the same as shared gold custody.
  if p_raw is null or p_raw !~ '^dev:[0-9a-f]{24}$'
     or p_owner is distinct from main_id or not public.pvp_is_owner(p_owner)
     or public.pvp_main(p_raw) is distinct from p_owner then
    return jsonb_build_object('ok',false,'why','owner_group_only');
  end if;
  if p_req is null or p_req::text !~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' or p_delta is null or p_delta not between 1 and 1000000 then
    return jsonb_build_object('ok',false,'why','bad_request');
  end if;
  -- Temporary password account devices are not permanent owner aliases.
  -- A real owner alias remains a verified group device key; a device logged
  -- into a different account is not allowed to credit the owner's group.
  if exists(select 1 from public.pvp_acct_devices
    where dev=p_raw and expires_at>clock_timestamp() and main<>p_owner) then
    return jsonb_build_object('ok',false,'why','owner_group_only');
  end if;
  if p_raw<>p_owner then
    perform 1 from public.pvp_alias where dev=p_raw and main=p_owner for share;
    if not found then return jsonb_build_object('ok',false,'why','owner_group_only'); end if;
  else
    perform 1 from public.pvp_alias where main=p_owner limit 1 for share;
    if not found then return jsonb_build_object('ok',false,'why','owner_group_only'); end if;
  end if;
  select * into crew from public.pvp_group_saves where main=p_owner for update;
  if not found or not (p_raw=any(crew.devs)) then
    return jsonb_build_object('ok',false,'why','owner_group_save_not_ready');
  end if;
  -- Same row lock as canonical group_sync; preserve its delta semantics.
  -- No pending pot mutation or client-controlled credit, no new save seed.
  if public.pvp_main(p_raw) is distinct from p_owner then
    return jsonb_build_object('ok',false,'why','owner_group_only');
  end if;
  select * into saved from public.pvp_admin_self_booty_receipts where req=p_req;
  if found then
    if (saved.owner_id,saved.raw_id,saved.delta) is distinct from (p_owner,p_raw,p_delta) then
      return jsonb_build_object('ok',false,'why','request_conflict');
    end if;
    return jsonb_build_object('ok',true,'req',p_req,'delta',saved.delta,'gold',crew.gold,'creditedBalance',saved.gold_after,'retry',true);
  end if;
  -- Never silently clamp: a confirmed receipt is for exactly the requested
  -- amount. Roll back/refuse if the full amount does not fit the cap.
  if crew.gold>10000000-p_delta then
    return jsonb_build_object('ok',false,'why','balance_cap','gold',crew.gold);
  end if;
  after_gold:=crew.gold+p_delta;
  update public.pvp_group_saves set gold=after_gold where main=p_owner;
  -- Preserve updated_at: it is the legitimate group's last local earnings
  -- timestamp for rate limiting, not an arbitrary admin credit timestamp.
  insert into public.pvp_admin_self_booty_receipts(req,owner_id,raw_id,delta,gold_after)
    values(p_req,p_owner,p_raw,p_delta,after_gold);
  insert into public.pvp_inv_log(player_id,item,delta,why,ref,gold)
    values(p_owner,'gold',0,'admin_gold_self',p_req::text,p_delta);
  return jsonb_build_object('ok',true,'req',p_req,'delta',p_delta,'gold',after_gold,'creditedBalance',after_gold,'retry',false);
exception when unique_violation then
  -- PL/pgSQL exception subtransaction rolls back any credit/log if receipt
  -- insertion fails. Do not return success on an unmatched conflicting req.
  return jsonb_build_object('ok',false,'why','request_conflict');
end
$$;
revoke all on function public.pvp_admin_self_booty(text,text,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.pvp_admin_self_booty(text,text,uuid,integer) to service_role;
commit;
