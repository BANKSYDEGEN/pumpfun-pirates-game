-- Separate captain-only accessory preference, NOT a legacy gear/profile
-- slot. Inactive until exact client, route, recipes and this SQL are approved.
begin;
create table if not exists public.pvp_treasure_accessories (
 player_id text not null,
 slot text not null,
 item text not null,
 changed_at timestamptz not null default clock_timestamp(),
 primary key(player_id,slot),
 check(player_id ~ '^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$'),
 check((slot='ring' and item in ('none','treasure_silver_ring','treasure_gem_ring'))
    or (slot='necklace' and item in ('none','treasure_jewel_chain','treasure_idol_pendant')))
);
alter table public.pvp_treasure_accessories enable row level security;
revoke all on public.pvp_treasure_accessories from public,anon,authenticated,service_role;
insert into public.pvp_flags(k,on_) values('treasure_accessories_v1',false) on conflict(k) do nothing;

create or replace function public.pvp_treasure_accessory(p_raw text,p_expected text,p_slot text,p_item text,p_login_hash text)
returns jsonb language plpgsql security definer
set search_path to 'pg_catalog','public','pg_temp'
set lock_timeout to '120ms'
as $function$
declare pid text; permitted boolean; flag_enabled boolean; checked_at timestamptz;
 owned_items jsonb; equipped jsonb; allowed_item boolean;
begin
 if p_raw is null or p_expected is null
   or p_raw !~ '^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$'
   or p_expected !~ '^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$'
   or (p_login_hash is not null and p_login_hash !~ '^[0-9a-f]{64}$')
   or ((p_slot is null) <> (p_item is null))
   or (p_slot is not null and not ((p_slot='ring' and p_item in ('none','treasure_silver_ring','treasure_gem_ring'))
          or (p_slot='necklace' and p_item in ('none','treasure_jewel_chain','treasure_idol_pendant')))) then
   return jsonb_build_object('ok',false,'why','bad accessory request');
 end if;
 if not public.pvp_flag('treasure_accessories_v1') then return jsonb_build_object('ok',true,'enabled',false); end if;
 if p_item is not null then
   if current_setting('transaction_isolation') <> 'read committed' then
     return jsonb_build_object('ok',false,'why','identity unavailable');
   end if;
   -- Same short write-only identity fence as hosted crew outfit tone:
   -- row locks cannot protect against a concurrently inserted first alias/login.
   lock table public.pvp_acct_devices,public.pvp_accounts,public.pvp_alias,public.pvp_links,public.pvp_players in share mode nowait;
   if p_raw like 'wallet:%' then lock table public.pvp_sessions in share mode nowait; end if;
   select on_ into flag_enabled from public.pvp_flags where k='treasure_accessories_v1' for share nowait;
   if flag_enabled is distinct from true then return jsonb_build_object('ok',true,'enabled',false); end if;
 end if;
 checked_at:=clock_timestamp();
 -- Canonical identity check. No caller-supplied owner flag or arbitrary player.
 with scope as materialized (select public.pvp_main(p_raw) id),
 authority as materialized (
  select id,
    case when p_raw like 'wallet:%' then exists(
      select 1 from public.pvp_sessions w where w.token_hash=p_login_hash
        and w.wallet=substr(p_raw,8) and w.expires_at>checked_at)
    when p_login_hash is not null then exists(
      select 1 from public.pvp_acct_devices d where d.dev=p_raw
        and d.token_hash=p_login_hash and d.expires_at>checked_at and public.pvp_main(d.main)=id)
    else not exists(select 1 from public.pvp_accounts ac where ac.main=id) and not exists(
      select 1 from public.pvp_acct_devices d where d.dev=p_raw and d.expires_at>least(checked_at,now()))
    end as allowed from scope
 )
 select a.id,a.allowed and a.id is not distinct from p_expected and public.pvp_main(a.id) is not distinct from a.id
   into pid,permitted from authority a;
 if pid is distinct from p_expected then return jsonb_build_object('ok',false,'why','identity changed'); end if;
 if permitted is distinct from true then return jsonb_build_object('ok',false,'why','no identity'); end if;
 if p_item is not null then
   -- A real canonical owned entitlement (or existing owner full-collection
   -- privilege); take a key-share lock against deletion until preference commit.
   allowed_item:=p_item='none';
   if not allowed_item then
     perform 1 from public.pvp_owner_ids where id=pid for key share;
     allowed_item:=found;
     if not allowed_item then
       perform 1 from public.pvp_owned where player_id=pid and item='gear:trim:'||p_item for key share;
       allowed_item:=found;
     end if;
   end if;
   if not allowed_item then return jsonb_build_object('ok',false,'why','not owned'); end if;
   insert into public.pvp_treasure_accessories(player_id,slot,item) values(pid,p_slot,p_item)
     on conflict(player_id,slot) do update set item=excluded.item,changed_at=clock_timestamp();
 end if;
 -- Fixed IDs only. Independently choose last preference for each slot across
 -- currently bound aliases, and recheck ownership on read; no auto grants.
 with final_scope as materialized (select public.pvp_main(p_raw) id),
 final_authority as materialized (
   select id, id=pid and id=p_expected and public.pvp_main(id)=id and
   case when p_raw like 'wallet:%' then exists(
      select 1 from public.pvp_sessions w where w.token_hash=p_login_hash
        and w.wallet=substr(p_raw,8) and w.expires_at>clock_timestamp())
    when p_login_hash is not null then exists(
      select 1 from public.pvp_acct_devices d where d.dev=p_raw
        and d.token_hash=p_login_hash and d.expires_at>clock_timestamp() and public.pvp_main(d.main)=id)
    else not exists(select 1 from public.pvp_accounts ac where ac.main=id) and not exists(
      select 1 from public.pvp_acct_devices d where d.dev=p_raw and d.expires_at>least(clock_timestamp(),now()))
    end as allowed from final_scope
 ),
 allowed_items(item,slot) as (values ('treasure_silver_ring','ring'),('treasure_gem_ring','ring'),
    ('treasure_jewel_chain','necklace'),('treasure_idol_pendant','necklace')),
 allowed as materialized (
   select i.* from allowed_items i where public.pvp_is_owner(pid)
     or exists(select 1 from public.pvp_owned o where o.player_id=pid and o.item='gear:trim:'||i.item)
 ),
 identities as materialized (
   select pid as id union select p_raw
   union select x.dev from public.pvp_alias x where x.main=pid
   union select l.dev from public.pvp_links l where l.profile=pid
   union select 'wallet:'||p.wallet from public.pvp_players p where p.id=pid and p.wallet is not null
 ),
 picked as (
   select distinct on (f.slot) f.slot,f.item from public.pvp_treasure_accessories f
    where f.player_id in(select i.id from identities i) and public.pvp_main(f.player_id)=pid
    order by f.slot,f.changed_at desc,(f.player_id=pid) desc,f.player_id
 )
 select coalesce((select jsonb_agg(a.item order by a.item) from allowed a),'[]'::jsonb),
  jsonb_build_object('ring',coalesce((select p.item from picked p join allowed a using(item,slot) where p.slot='ring'),'none'),
                     'necklace',coalesce((select p.item from picked p join allowed a using(item,slot) where p.slot='necklace'),'none'))
 into owned_items,equipped from final_authority where allowed;
 if not found then return jsonb_build_object('ok',false,'why','no identity'); end if;
 return jsonb_build_object('ok',true,'enabled',true,'protocol','treasure_accessories_v1','scope',pid,'owned',owned_items,'equipped',equipped);
exception when lock_not_available then
 return jsonb_build_object('ok',false,'why','identity busy');
end $function$;
revoke all on function public.pvp_treasure_accessory(text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.pvp_treasure_accessory(text,text,text,text,text) to service_role;
commit;
