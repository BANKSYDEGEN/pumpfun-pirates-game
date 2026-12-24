-- Additive owner-only existing owned weapon/parrot administration.
-- No player/owner grants run by this migration itself.
begin;
create schema pfp_admin_owner_v1;
revoke all on schema pfp_admin_owner_v1 from public,anon,authenticated,service_role;
create function pfp_admin_owner_v1.auth(p_raw text,p_owner text,p_login_hash text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
declare d public.pvp_acct_devices;
begin
 if p_raw is null or p_owner is null or public.pvp_main(p_raw) is distinct from p_owner
 or public.pvp_main(p_owner) is distinct from p_owner or not public.pvp_is_owner(p_owner) then return false;end if;
 -- Owner operations are rare. Fence concurrent remap and active password
 -- mapping before locking owned inventory. Refuse on contention, never guess.
 lock table public.pvp_alias,public.pvp_acct_devices,public.pvp_links,public.pvp_players,public.pvp_owner_ids in share mode nowait;
 if p_raw ~ '^dev:[0-9a-f]{24}$' then
  select * into d from public.pvp_acct_devices where dev=p_raw and expires_at>clock_timestamp();
  if found then if p_login_hash is distinct from d.token_hash then return false;end if;
  elsif p_login_hash is not null then return false;end if;
 elsif p_raw ~ '^wallet:[1-9A-HJ-NP-Za-km-z]{32,44}$' then
  if p_login_hash is null or p_login_hash !~ '^[0-9a-f]{64}$' then return false;end if;
  perform 1 from public.pvp_sessions where wallet=substr(p_raw,8) and token_hash=p_login_hash and expires_at>clock_timestamp() for share;
  if not found then return false;end if;
 else return false;end if;
 return public.pvp_main(p_raw)=p_owner and public.pvp_main(p_owner)=p_owner and public.pvp_is_owner(p_owner);
exception when lock_not_available then return false;
end $$;
revoke all on function pfp_admin_owner_v1.auth(text,text,text) from public,anon,authenticated,service_role;
-- Existing world setting path may invoke this independent owner session
-- check before its existing CAS operation; no raw target accepted.
create function public.pvp_admin_owner_auth_v1(p_raw text,p_owner text,p_login_hash text)
returns boolean language sql security definer set search_path=pg_catalog as $$select pfp_admin_owner_v1.auth(p_raw,p_owner,p_login_hash)$$;
revoke all on function public.pvp_admin_owner_auth_v1(text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.pvp_admin_owner_auth_v1(text,text,text) to service_role;

create function public.pvp_admin_parrot_upgrade(p_raw text,p_owner text,p_login_hash text,p_id uuid,p_mode text,p_expected_xp integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare r public.pvp_parrots; lv int; target_xp int;
begin
 if not pfp_admin_owner_v1.auth(p_raw,p_owner,p_login_hash) then return jsonb_build_object('ok',false,'why','owner only');end if;
 if p_id is null or p_mode is null or p_mode not in ('next','max') or p_expected_xp is null or p_expected_xp not between 0 and 10000 then return jsonb_build_object('ok',false,'why','bad request');end if;
 -- Same possession→metadata order as actual parrot operations.
 perform 1 from public.pvp_inv where player_id=p_owner and item='par:'||p_id and qty=1 for update;
 if not found then return jsonb_build_object('ok',false,'why','not your parrot');end if;
 select * into r from public.pvp_parrots where id=p_id for update;
 if not found then return jsonb_build_object('ok',false,'why','not your parrot');end if;
 lv:=public.pvp_pet_lv(r.xp);
 if r.xp<>p_expected_xp then return jsonb_build_object('ok',false,'why','stale xp','id',p_id,'xp',r.xp,'lv',lv,'colors',public.pvp_parrot_unlock(r.xp));end if;
 target_xp:=case when p_mode='max' then 10000 else least(10000,100*(lv+1)*(lv+1)) end;
 if target_xp>r.xp then update public.pvp_parrots set xp=target_xp where id=p_id;end if;
 return jsonb_build_object('ok',true,'changed',target_xp>r.xp,'id',p_id,'xp',target_xp,'lv',public.pvp_pet_lv(target_xp),'colors',public.pvp_parrot_unlock(target_xp));
end $$;
revoke all on function public.pvp_admin_parrot_upgrade(text,text,text,uuid,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.pvp_admin_parrot_upgrade(text,text,text,uuid,text,integer) to service_role;

create table pfp_admin_owner_v1.weapon_receipt(
 owner_id text not null,source_item text not null,mode text not null check(mode in('next','max')),target_item text not null,
 created boolean not null,created_at timestamptz not null default clock_timestamp(),
 primary key(owner_id,source_item,mode)
);
alter table pfp_admin_owner_v1.weapon_receipt enable row level security;
revoke all on pfp_admin_owner_v1.weapon_receipt from public,anon,authenticated,service_role;
create function public.pvp_admin_weapon_upgrade(p_raw text,p_owner text,p_login_hash text,p_source text,p_mode text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare slot text; base text; rarity text; lv int; target text; receipt pfp_admin_owner_v1.weapon_receipt; created boolean:=false;
begin
 if not pfp_admin_owner_v1.auth(p_raw,p_owner,p_login_hash) then return jsonb_build_object('ok',false,'why','owner only');end if;
 if p_source is null or length(p_source)>64 or p_mode is null or p_mode not in('next','max') then return jsonb_build_object('ok',false,'why','bad request');end if;
 slot:=split_part(p_source,':',2);base:=split_part(p_source,':',3);rarity:=split_part(p_source,':',4);
 if slot='musket' and base in('rusty','navy','blunder','dragoon','bone') then
  lv:=public.pvp_musk_lv(p_source);
  if lv is null or lv>=20 then return jsonb_build_object('ok',false,'why','bad item');end if;
  target:=public.pvp_musk_key(base,case when p_mode='max' then 20 else lv+1 end);
 elsif slot='sword' and base in('rusty','cutlass','rapier','bone') and rarity in('common','rare') and p_source='wpn:sword:'||base||':'||rarity then
  target:='wpn:sword:'||base||':'||case when p_mode='max' or rarity='rare' then 'epic' else 'rare' end;
 else return jsonb_build_object('ok',false,'why','bad item');end if;
 -- Same logical source+mode has one durable receipt, so a lost reply,
 -- duplicate tap or replay after trading the target cannot add a second
 -- copy. Owner can still use their existing explicit spawn UI separately.
 perform pg_advisory_xact_lock(hashtextextended('admin-weapon-upgrade:'||p_owner,0));
 select * into receipt from pfp_admin_owner_v1.weapon_receipt where owner_id=p_owner and source_item=p_source and mode=p_mode;
 if found then return jsonb_build_object('ok',true,'changed',false,'retry',true,'item',receipt.target_item,'qty',0);end if;
 perform 1 from public.pvp_inv where player_id=p_owner and item=p_source and qty>0 for update;
 if not found then return jsonb_build_object('ok',false,'why','not your weapon');end if;
 -- A previously owned target already satisfies upgrade, no surplus grant.
 perform 1 from public.pvp_inv where player_id=p_owner and item=target and qty>0 for update;
 if not found then
  perform public.pvp_inv_add(p_owner,target,1,'gift','admin_weapon_upgrade',p_source||':'||p_mode);
  created:=true;
 end if;
 insert into pfp_admin_owner_v1.weapon_receipt(owner_id,source_item,mode,target_item,created) values(p_owner,p_source,p_mode,target,created);
 return jsonb_build_object('ok',true,'changed',created,'retry',false,'item',target,'qty',case when created then 1 else 0 end);
exception when unique_violation then return jsonb_build_object('ok',false,'why','request conflict');
end $$;
revoke all on function public.pvp_admin_weapon_upgrade(text,text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.pvp_admin_weapon_upgrade(text,text,text,text,text) to service_role;
notify pgrst,'reload schema';
commit;
