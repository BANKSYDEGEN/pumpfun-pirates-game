-- Keep v1440 receipts and function signature intact. The legacy hp column stores
-- magnitude, discriminated by effect; only real consumable stock is debited.
alter table pfp_retail.food_receipts add column effect text not null default 'hp' check(effect in ('hp','armor'));
create or replace function public.pfp_food_eat_v1(p_raw text,p_pid text,p_proof text,p_req uuid,p_item text)
 returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare amount integer; effect text; rec pfp_retail.food_receipts;
begin
 if p_pid is null or pfp_materials_v1.canonical(p_raw,p_pid,p_proof) is distinct from p_pid then
  return jsonb_build_object('ok',false,'why','identity');
 end if;
 amount:=case p_item
  when 'fish:minnow' then 15 when 'fish:perch' then 20 when 'fish:snapper' then 25 when 'fish:eel' then 30
  when 'fish:pike' then 35 when 'fish:carp' then 40 when 'fish:koi' then 45 when 'fish:leviathan' then 50
  when 'isl:shore_crab' then 20 when 'isl:blue_claw_crab' then 30 when 'isl:spiny_king_crab' then 40 when 'isl:golden_emperor_crab' then 50
  when 'isl:cottage_spiced_rum' then 25 when 'isl:reserve_spiced_rum' then 40
  else null end;
 effect := case when p_item in ('isl:cottage_spiced_rum','isl:reserve_spiced_rum') then 'armor' else 'hp' end;
 if p_req is null or amount is null then return jsonb_build_object('ok',false,'why','not food');end if;
 perform pg_advisory_xact_lock(hashtextextended('pfp-food:'||p_pid,0));
 select * into rec from pfp_retail.food_receipts where player_id=p_pid and request_id=p_req;
 if found then
  if rec.raw_id is distinct from p_raw or rec.item is distinct from p_item then return jsonb_build_object('ok',false,'why','request mismatch');end if;
  return jsonb_build_object('ok',true,'requestId',p_req,'item',rec.item,'effect',rec.effect,rec.effect,rec.hp,'retry',true);
 end if;
 if public.pvp_inv_take(p_pid,p_item,1,case effect when 'armor' then 'drink_rum' else 'eat_food' end,p_req::text) is null then
  return jsonb_build_object('ok',false,'why','not enough');
 end if;
 insert into pfp_retail.food_receipts(player_id,request_id,raw_id,item,hp,effect) values(p_pid,p_req,p_raw,p_item,amount,effect);
 return jsonb_build_object('ok',true,'requestId',p_req,'item',p_item,'effect',effect,effect,amount,'retry',false);
end $$;
revoke all on function public.pfp_food_eat_v1(text,text,text,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.pfp_food_eat_v1(text,text,text,uuid,text) to service_role;
