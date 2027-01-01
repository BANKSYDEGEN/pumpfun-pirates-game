-- Additive, server-owned Cape Ember Blacksmith recipe registry, normal inventory and
-- existing cosmetic entitlement grants. No profile, Booty or wallet writes.
-- Install only after explicit approval. No experimental material enrollment.
begin;
create table pfp_retail.forge_recipes(
 id text primary key check(id~'^[a-z_]{3,32}$'),
 input text not null check(input~'^(isl|val):[a-z_]{2,24}$'),
 cost integer not null check(cost between 1 and 100),
 output text not null,
 qty integer not null check(qty between 1 and 20),
 kind text not null check(kind in('stock','gear')),
 check(input<>output),
 check((kind='stock' and output~'^val:[a-z_]{2,20}$') or
       (kind='gear' and qty=1 and output~'^gear:[a-z]{2,10}:[a-z0-9_]{2,24}$'))
);
create table pfp_retail.forge_receipts(
 player_id text not null, request_id uuid not null, raw_id text not null,
 recipe text not null, batches integer not null, result jsonb not null,
 created_at timestamptz not null default clock_timestamp(),primary key(player_id,request_id)
);
alter table pfp_retail.forge_recipes enable row level security;
alter table pfp_retail.forge_receipts enable row level security;
revoke all on table pfp_retail.forge_recipes,pfp_retail.forge_receipts from public,anon,authenticated,service_role;
insert into pfp_retail.forge_recipes(id,input,cost,output,qty,kind) values
 ('iron_plate','isl:iron_ore',1,'val:ship_ironplate',1,'stock'),
 ('iron_rivets','isl:iron_ore',1,'val:ship_rivets',6,'stock'),
 ('iron_pins','isl:iron_ore',1,'val:ship_hingepin',6,'stock'),
 ('iron_mount','isl:iron_ore',1,'val:ship_cannonmount',1,'stock'),
 ('iron_mountpins','isl:iron_ore',1,'val:ship_mountpin',6,'stock'),
 ('iron_parts','isl:iron_ore',1,'val:musket_parts',1,'stock'),
 ('powder_yard','isl:refined_saltpeter',1,'val:ship_tackle',1,'stock'),
 ('powder_parts','isl:refined_saltpeter',1,'val:musket_parts',1,'stock'),
 ('gold_hoops','isl:cave_gold_nugget',1,'gear:ears:earring_hoop',1,'gear'),
 ('gold_double','isl:cave_gold_nugget',2,'gear:ears:earring_double',1,'gear'),
 ('gold_hook','isl:cave_gold_nugget',9,'gear:hook:hook_gold',1,'gear'),
 ('gold_flag','isl:cave_gold_nugget',25,'gear:flag:flag_gold',1,'gear');

-- Add to the same forge registry in the approved mining/treasure release.
-- No separate endpoint, no existing recipe updates, no profile or currency mutation.
insert into pfp_retail.forge_recipes(id,input,cost,output,qty,kind) values
 ('sea_pearl_chain','isl:sea_pearl',9,'gear:trim:privateer_chain',1,'gear'),
 ('sea_pearl_mermaid','isl:sea_pearl',38,'gear:figure:fig_mermaid',1,'gear'),
 ('river_pearl_head','val:river_pearl',5,'gear:hat:privateer_headdress',1,'gear'),
 ('river_pearl_mermaid','val:river_pearl',9,'gear:figure:fig_mermaid',1,'gear'),
 ('black_pearl_chain','isl:black_pearl',3,'gear:trim:privateer_chain',1,'gear'),
 ('black_pearl_kraken','isl:black_pearl',18,'gear:figure:fig_kraken',1,'gear'),
 ('ruby_crown','val:ruby',7,'gear:hat:crown',1,'gear'),
 ('diamond_grill','val:diamond',2,'gear:teeth:grill_diamond',1,'gear'),
 ('crown_jewel_imperial','val:crown_jewel',5,'gear:hat:crown_imperial',1,'gear'),
 ('bar_golden_flag','val:gold_bar',7,'gear:flag:flag_gold',1,'gear'),
 ('bar_golden_lion','val:gold_bar',14,'gear:figure:fig_lion',1,'gear'),
 ('bar_gold_hook','val:gold_bar',2,'gear:hook:hook_gold',1,'gear'),
 ('bar_gold_grill','val:gold_bar',1,'gear:teeth:grill_gold',1,'gear'),
 ('silver_ring_hoops','val:silver_ring',1,'gear:ears:earring_double',1,'gear'),
 ('gem_ring_headdress','val:gem_ring',1,'gear:hat:privateer_headdress',1,'gear'),
 ('pearl_necklace_chain','val:pearl_necklace',1,'gear:trim:privateer_chain',1,'gear'),
 ('jewel_necklace_chain','val:jewel_necklace',1,'gear:trim:privateer_chain',1,'gear'),
 ('jewel_necklace_crown','val:jewel_necklace',4,'gear:hat:crown',1,'gear'),
 ('doubloons_flag','isl:barnacled_doubloons',32,'gear:flag:flag_gold',1,'gear'),
 ('idol_imperial','val:golden_idol',1,'gear:hat:crown_imperial',1,'gear');

-- Existing slot counting: stackable key=one, weapons=per copy, equipped
-- sword/musket not counted. Existing over-cap bags can transform materials,
-- but this operation cannot add more occupied slots.
create function pfp_retail.forge_slots(p_pid text)
returns bigint language sql stable set search_path=pg_catalog as $$
 select coalesce(sum(case when t.item like 'wpn:%' then greatest(0,t.qty-t.eq)
                           else case when t.qty>t.eq then 1 else 0 end end),0)::bigint
 from(select i.item,sum(i.qty) qty,
   (select count(*) from public.pvp_inv_equip e where e.player_id=p_pid and e.item=i.item and e.slot in('sword','musket')) eq
   from public.pvp_inv i where i.player_id=p_pid and i.item not like 'map:%' group by i.item)t;
$$;
revoke all on function pfp_retail.forge_slots(text) from public,anon,authenticated,service_role;

create function public.pfp_forge_state_v1(p_raw text,p_pid text,p_proof text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare own boolean;gear_owner boolean;
begin
 if p_pid is null or pfp_materials_v1.canonical(p_raw,p_pid,p_proof) is distinct from p_pid then
   return jsonb_build_object('ok',false,'why','identity');end if;
 own:=p_pid=public.pvp_inv_owner();gear_owner:=public.pvp_is_owner(p_pid);
 return jsonb_build_object('ok',true,'owner',own,
   'recipes',(select coalesce(jsonb_agg(to_jsonb(r) order by r.id),'[]'::jsonb) from pfp_retail.forge_recipes r),
   'stock',(select coalesce(jsonb_object_agg(k.item,coalesce((select sum(v.qty) from public.pvp_inv v where v.player_id=p_pid and v.item=k.item and v.source<>'carry_buy' and not(public.pvp_flag('test_only_lock') and v.source='kit')),0)),'{}'::jsonb) from (select distinct input item from pfp_retail.forge_recipes)k),
   'held',(select coalesce(jsonb_object_agg(k.item,coalesce((select sum(v.qty) from public.pvp_inv v where v.player_id=p_pid and v.item=k.item),0)),'{}'::jsonb) from (select distinct output item from pfp_retail.forge_recipes where kind='stock')k),
   'gear',(select coalesce(jsonb_object_agg(k.item,gear_owner or exists(select 1 from public.pvp_owned o where o.player_id=p_pid and o.item=k.item)),'{}'::jsonb) from(select distinct output item from pfp_retail.forge_recipes where kind='gear')k));
end $$;
revoke all on function public.pfp_forge_state_v1(text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.pfp_forge_state_v1(text,text,text) to service_role;

create function public.pfp_forge_craft_v1(p_raw text,p_pid text,p_proof text,p_req uuid,p_recipe text,p_batches integer)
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
 if not found or (r.kind='gear' and p_batches<>1) then return jsonb_build_object('ok',false,'why','bad_recipe');end if;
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
