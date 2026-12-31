-- Supplies are ordinary retail registry inventory, granted only after an
-- existing authoritative chest/treasure claim. No reconstruction or client
-- grant endpoint, no old chest reward removed, no player balance change.
create table pfp_retail.chest_receipts(
 player_id text not null,kind text not null check(kind in('wreck','map','ruin')),ref text not null,
 items jsonb not null default '[]'::jsonb,created_at timestamptz not null default now(),
 primary key(player_id,kind,ref)
);
alter table pfp_retail.chest_receipts enable row level security;
revoke all on pfp_retail.chest_receipts from public,anon,authenticated,service_role;
create function pfp_retail.chest_grant(pid text,k text,ref text,tier text,add_parts int default 0)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare picked text; n int; count_items int; rows jsonb:='[]'::jsonb; receipt_key text; added int;
begin
 if not exists(select 1 from pfp_retail.control where enabled) or pid is null or ref is null or k not in('wreck','map','ruin') then return;end if;
 -- Only callers inside trusted triggers are allowed. Exact event idempotency.
 insert into pfp_retail.chest_receipts(player_id,kind,ref) values(pid,k,ref) on conflict do nothing;
 if not found then return;end if;
 select count(*) into count_items from pfp_retail.items where stack and item like 'val:ship_%';
 if count_items=0 then return;end if;
 select item into picked from pfp_retail.items where stack and item like 'val:ship_%' order by item offset ((hashtextextended(pid||':'||k||':'||ref,3524)&9223372036854775807)%count_items) limit 1;
 n:=case when tier='legendary' then 4+((hashtextextended(ref,842)&9223372036854775807)%3)::int when tier='rare' then 2+((hashtextextended(ref,842)&9223372036854775807)%3)::int else 1+((hashtextextended(ref,842)&9223372036854775807)%2)::int end;
 -- The existing bag's per-player stack cap is 1,000,000. Do not fail the
 -- underlying ordinary treasure if a supply stack is already full.
 select least(n,1000000-coalesce(sum(qty),0))::int into n from public.pvp_inv where player_id=pid and item=picked and source='chest';
 if n>0 then
  perform public.pvp_inv_add(pid,picked,n,'chest','retail_chest',k||':'||ref);
  rows:=jsonb_build_array(jsonb_build_object('item',picked,'qty',n));
 end if;
 -- Existing wreck and treasure-map Musket Parts rewards are untouched.
 -- Ruins and lagoon get small additional parts using the existing field ledger.
 if add_parts between 1 and 3 then
  receipt_key:='retail_'||k||':'||ref;
  perform pfp_parts.credit(pid,'retail_chest',receipt_key,add_parts);
  select coalesce(sum(delta),0)::int into added from public.pvp_inv_log where player_id=pid and item='val:musket_parts' and why='parts_retail_chest' and public.pvp_inv_log.ref=receipt_key;
  if added>0 then rows:=rows||jsonb_build_array(jsonb_build_object('item','val:musket_parts','qty',added));end if;
 end if;
 update pfp_retail.chest_receipts c set items=rows where c.player_id=pid and c.kind=k and c.ref=chest_grant.ref;
end $$;
revoke all on function pfp_retail.chest_grant(text,text,text,text,int) from public,anon,authenticated,service_role;
create function pfp_retail.wreck_grant() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.receipt ~ '^dt_[0-9a-f]{32}$' and (new.site like 'deep_%' or new.site in('lagoon_a','lagoon_b')) and jsonb_typeof(new.items)='object' and new.items<>'{}'::jsonb then
  perform pfp_retail.chest_grant(new.player_id,'wreck',new.receipt,case when new.site like 'deep_%' then 'rare' else 'common' end,case when new.site in('lagoon_a','lagoon_b') then 1 else 0 end);
 end if;return new;
exception when others then raise warning 'retail wreck extra unavailable: %',sqlstate;return new;
end $$;
revoke all on function pfp_retail.wreck_grant() from public,anon,authenticated,service_role;
create function pfp_retail.find_grant() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare m public.pvp_maps%rowtype; dayref text;
begin
 if new.source<>'chest' or new.delta<=0 then return new;end if;
 if new.why='dig' and new.item like 'val:%' and new.ref ~ '^[0-9a-f-]{36}$' then
  select * into m from public.pvp_maps where id=new.ref::uuid and player_id=new.player_id and dug_at is not null;
  if found then perform pfp_retail.chest_grant(new.player_id,'map',m.id::text,m.tier,0);end if;
 elsif new.why='find' and new.ref in('jungle_ruin_chest','j_moss','j_idol','j_ledge') and new.item in('val:silver_ring','val:gold_bar','val:pearl_necklace','val:ruby') then
  dayref:=new.ref||':'||current_date::text;
  if exists(select 1 from public.pvp_inv_once where player_id=new.player_id and k='find:'||dayref) then
   perform pfp_retail.chest_grant(new.player_id,'ruin',dayref,'common',1);
  end if;
 end if;return new;
exception when others then raise warning 'retail chest extra unavailable: %',sqlstate;return new;
end $$;
revoke all on function pfp_retail.find_grant() from public,anon,authenticated,service_role;
create trigger pfp_retail_wreck_grant after insert on public.pvp_deep_treasure_claims for each row execute function pfp_retail.wreck_grant();
create trigger pfp_retail_find_grant after insert on public.pvp_inv_log for each row when (new.source='chest' and new.why in('dig','find')) execute function pfp_retail.find_grant();

create function public.pfp_retail_chest_receipt_v1(p_raw text,p_pid text,p_proof text,p_kind text,p_ref text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare r pfp_retail.chest_receipts;v_ref text;
begin
 if p_pid is null or pfp_materials_v1.canonical(p_raw,p_pid,p_proof) is distinct from p_pid then return jsonb_build_object('ok',false,'why','identity');end if;
 if p_kind='ruin' and p_ref in('jungle_ruin_chest','j_moss','j_idol','j_ledge') then v_ref:=p_ref||':'||current_date::text;
 elsif p_kind in('map','wreck') and p_ref is not null and length(p_ref)<=80 then v_ref:=p_ref;
 else return jsonb_build_object('ok',false,'why','invalid receipt');end if;
 select * into r from pfp_retail.chest_receipts c where c.player_id=p_pid and c.kind=p_kind and c.ref=v_ref;
 if not found then return jsonb_build_object('ok',false,'why','no receipt');end if;
 return jsonb_build_object('ok',true,'kind',p_kind,'ref',p_ref,'items',r.items);
end $$;
revoke all on function public.pfp_retail_chest_receipt_v1(text,text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.pfp_retail_chest_receipt_v1(text,text,text,text,text) to service_role;
