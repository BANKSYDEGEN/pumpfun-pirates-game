-- Versioned additive recipe exposure; install only together with inactive accessory schema.
begin;
alter table pfp_retail.forge_recipes add column protocol integer not null default 1 check(protocol in (1,2));
-- New recipes remain invisible/unavailable until the separate accessory flag is enabled.
-- Reuse the existing private forge registry and same fixed one-item transaction.
insert into pfp_retail.forge_recipes(id,input,cost,output,qty,kind) values
 ('silver_ring_wear','val:silver_ring',1,'gear:trim:treasure_silver_ring',1,'gear'),
 ('gem_ring_wear','val:gem_ring',1,'gear:trim:treasure_gem_ring',1,'gear'),
 ('jewel_necklace_wear','val:jewel_necklace',1,'gear:trim:treasure_jewel_chain',1,'gear'),
 ('idol_pendant','val:golden_idol',1,'gear:trim:treasure_idol_pendant',1,'gear');
update pfp_retail.forge_recipes set protocol=2 where id in ('silver_ring_wear','gem_ring_wear','jewel_necklace_wear','idol_pendant');
create or replace function public.pfp_forge_state_v1(p_raw text,p_pid text,p_proof text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare own boolean;gear_owner boolean;
begin
 if p_pid is null or pfp_materials_v1.canonical(p_raw,p_pid,p_proof) is distinct from p_pid then
   return jsonb_build_object('ok',false,'why','identity');end if;
 own:=p_pid=public.pvp_inv_owner();gear_owner:=public.pvp_is_owner(p_pid);
 return jsonb_build_object('ok',true,'owner',own,
   'recipes',(select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'input',r.input,'cost',r.cost,'output',r.output,'qty',r.qty,'kind',r.kind) order by r.id),'[]'::jsonb) from pfp_retail.forge_recipes r where protocol=1),
   'stock',(select coalesce(jsonb_object_agg(k.item,coalesce((select sum(v.qty) from public.pvp_inv v where v.player_id=p_pid and v.item=k.item and v.source<>'carry_buy' and not(public.pvp_flag('test_only_lock') and v.source='kit')),0)),'{}'::jsonb) from (select distinct input item from pfp_retail.forge_recipes where protocol=1)k),
   'held',(select coalesce(jsonb_object_agg(k.item,coalesce((select sum(v.qty) from public.pvp_inv v where v.player_id=p_pid and v.item=k.item),0)),'{}'::jsonb) from (select distinct output item from pfp_retail.forge_recipes where kind='stock' and protocol=1)k),
   'gear',(select coalesce(jsonb_object_agg(k.item,gear_owner or exists(select 1 from public.pvp_owned o where o.player_id=p_pid and o.item=k.item)),'{}'::jsonb) from(select distinct output item from pfp_retail.forge_recipes where kind='gear' and protocol=1)k));
end $$;
revoke all on function public.pfp_forge_state_v1(text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.pfp_forge_state_v1(text,text,text) to service_role;

create or replace function public.pfp_forge_state_v2(p_raw text,p_pid text,p_proof text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare own boolean;gear_owner boolean;
begin
 if p_pid is null or pfp_materials_v1.canonical(p_raw,p_pid,p_proof) is distinct from p_pid then
   return jsonb_build_object('ok',false,'why','identity');end if;
 own:=p_pid=public.pvp_inv_owner();gear_owner:=public.pvp_is_owner(p_pid);
 return jsonb_build_object('ok',true,'owner',own,
   'recipes',(select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'input',r.input,'cost',r.cost,'output',r.output,'qty',r.qty,'kind',r.kind) order by r.id),'[]'::jsonb) from pfp_retail.forge_recipes r where (protocol=1 or public.pvp_flag('treasure_accessories_v1'))),
   'stock',(select coalesce(jsonb_object_agg(k.item,coalesce((select sum(v.qty) from public.pvp_inv v where v.player_id=p_pid and v.item=k.item and v.source<>'carry_buy' and not(public.pvp_flag('test_only_lock') and v.source='kit')),0)),'{}'::jsonb) from (select distinct input item from pfp_retail.forge_recipes where (protocol=1 or public.pvp_flag('treasure_accessories_v1')))k),
   'held',(select coalesce(jsonb_object_agg(k.item,coalesce((select sum(v.qty) from public.pvp_inv v where v.player_id=p_pid and v.item=k.item),0)),'{}'::jsonb) from (select distinct output item from pfp_retail.forge_recipes where kind='stock' and (protocol=1 or public.pvp_flag('treasure_accessories_v1')))k),
   'gear',(select coalesce(jsonb_object_agg(k.item,gear_owner or exists(select 1 from public.pvp_owned o where o.player_id=p_pid and o.item=k.item)),'{}'::jsonb) from(select distinct output item from pfp_retail.forge_recipes where kind='gear' and (protocol=1 or public.pvp_flag('treasure_accessories_v1')))k));
end $$;
revoke all on function public.pfp_forge_state_v2(text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.pfp_forge_state_v2(text,text,text) to service_role;

create or replace function public.pfp_forge_craft_v1(p_raw text,p_pid text,p_proof text,p_req uuid,p_recipe text,p_batches integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare r pfp_retail.forge_recipes;prev pfp_retail.forge_receipts;spent int;out_qty int;held bigint;used_before bigint;max_slots bigint;own bool;gear_owner bool;n integer;res jsonb;
begin
 if p_pid is null or p_req is null or p_recipe is null or p_batches is null or p_batches not between 1 and 99 then
   return jsonb_build_object('ok',false,'why','bad_request');end if;
 -- Same per-canonical-player lock as island resource grants and retail.
 perform public.pvp_isl_lock(p_pid);
 if pfp_materials_v1.canonical(p_raw,p_pid,p_proof) is distinct from p_pid then return jsonb_build_object('ok',false,'why','identity');end if;
 select * into prev from pfp_retail.forge_receipts where player_id=p_pid and request_id=p_req;
 if found then
   if prev.raw_id<>p_raw or prev.recipe<>p_recipe or prev.batches<>p_batches then return jsonb_build_object('ok',false,'why','request_conflict');end if;
   return prev.result||jsonb_build_object('retry',true);
 end if;
 select * into r from pfp_retail.forge_recipes where id=p_recipe;
 if not found or (r.kind='gear' and p_batches<>1) or (r.protocol=2 and not public.pvp_flag('treasure_accessories_v1')) then return jsonb_build_object('ok',false,'why','bad_recipe');end if;
 spent:=p_batches*r.cost;out_qty:=p_batches*r.qty;own:=p_pid=public.pvp_inv_owner();gear_owner:=public.pvp_is_owner(p_pid);
 if r.kind='gear' and (gear_owner or exists(select 1 from public.pvp_owned o where o.player_id=p_pid and o.item=r.output)) then
   return jsonb_build_object('ok',false,'why','already_owned');end if;
 -- Serialize against existing stack writers as well; never trust a client
 -- quantity, ownership flag, item key, output cap or price.
 perform 1 from public.pvp_inv v where v.player_id=p_pid order by v.item,v.source for update;
 used_before:=pfp_retail.forge_slots(p_pid);
 max_slots:=greatest(16,used_before);
 if r.kind='stock' then
   select coalesce(sum(v.qty),0) into held from public.pvp_inv v where v.player_id=p_pid and v.item=r.output;
   if held+out_qty>10000 then return jsonb_build_object('ok',false,'why','inventory_full');end if;
 end if;
 -- Subtransaction: if final output/equip/slot condition fails, restore every
 -- consumed ingredient and its audit row. No fake output or half-spend.
 begin
   if public.pvp_inv_take(p_pid,r.input,spent,'forge_input',p_req::text) is distinct from spent then
      raise exception 'forge:not_enough_material' using errcode='P0001';end if;
   if r.kind='stock' then
     perform public.pvp_inv_add(p_pid,r.output,out_qty,'find','forge_output',p_req::text);
     select coalesce(sum(v.qty),0) into held from public.pvp_inv v where v.player_id=p_pid and v.item=r.output;
     if held>10000 or (not own and public.pvp_flag('bagcap') and pfp_retail.forge_slots(p_pid)>max_slots) then
       raise exception 'forge:inventory_full' using errcode='P0001';end if;
   else
     -- The real existing accessory/flag entitlement. The normal shop/gear
     -- routes validate and equip it as before, never equip or alter profiles here.
     insert into public.pvp_owned(player_id,item,source,price) values(p_pid,r.output,'grant',0) on conflict(player_id,item) do nothing;
     get diagnostics n=row_count;
     if n<>1 then raise exception 'forge:already_owned' using errcode='P0001';end if;
   end if;
   res:=jsonb_build_object('ok',true,'requestId',p_req,'recipe',p_recipe,'batches',p_batches,
     'input',r.input,'spent',spent,'output',r.output,'qty',out_qty,'kind',r.kind);
   insert into pfp_retail.forge_receipts(player_id,request_id,raw_id,recipe,batches,result) values(p_pid,p_req,p_raw,p_recipe,p_batches,res);
 exception when sqlstate 'P0001' then
   if sqlerrm in('forge:not_enough_material','forge:inventory_full','forge:already_owned') then
      return jsonb_build_object('ok',false,'why',substring(sqlerrm from 7));end if;
   raise;
 end;
 return res||jsonb_build_object('retry',false);
end $$;
revoke all on function public.pfp_forge_craft_v1(text,text,text,uuid,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.pfp_forge_craft_v1(text,text,text,uuid,text,integer) to service_role;
commit;
