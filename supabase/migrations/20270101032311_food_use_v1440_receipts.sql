-- Additive food-consumption receipt; no existing profile, currency, or writer changes.
-- The trusted existing canonical identity guard locks account/session proof.
create table pfp_retail.food_receipts(
 player_id text not null, request_id uuid not null, raw_id text not null,
 item text not null, hp integer not null check(hp between 15 and 50),
 created_at timestamptz not null default now(), primary key(player_id,request_id)
);
alter table pfp_retail.food_receipts enable row level security;
revoke all on table pfp_retail.food_receipts from public,anon,authenticated,service_role;
create function public.pfp_food_eat_v1(p_raw text,p_pid text,p_proof text,p_req uuid,p_item text)
 returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare amount integer; rec pfp_retail.food_receipts;
begin
 if p_pid is null or pfp_materials_v1.canonical(p_raw,p_pid,p_proof) is distinct from p_pid then
  return jsonb_build_object('ok',false,'why','identity');
 end if;
 amount:=case p_item
  when 'fish:minnow' then 15 when 'fish:perch' then 20 when 'fish:snapper' then 25 when 'fish:eel' then 30
  when 'fish:pike' then 35 when 'fish:carp' then 40 when 'fish:koi' then 45 when 'fish:leviathan' then 50
  when 'isl:shore_crab' then 20 when 'isl:blue_claw_crab' then 30 when 'isl:spiny_king_crab' then 40 when 'isl:golden_emperor_crab' then 50
  else null end;
 if p_req is null or amount is null then return jsonb_build_object('ok',false,'why','not food');end if;
 perform pg_advisory_xact_lock(hashtextextended('pfp-food:'||p_pid,0));
 select * into rec from pfp_retail.food_receipts where player_id=p_pid and request_id=p_req;
 if found then
  if rec.raw_id is distinct from p_raw or rec.item is distinct from p_item then return jsonb_build_object('ok',false,'why','request mismatch');end if;
  return jsonb_build_object('ok',true,'requestId',p_req,'item',rec.item,'hp',rec.hp,'retry',true);
 end if;
 if public.pvp_inv_take(p_pid,p_item,1,'eat_food',p_req::text) is null then
  return jsonb_build_object('ok',false,'why','not enough');
 end if;
 insert into pfp_retail.food_receipts(player_id,request_id,raw_id,item,hp) values(p_pid,p_req,p_raw,p_item,amount);
 return jsonb_build_object('ok',true,'requestId',p_req,'item',p_item,'hp',amount,'retry',false);
end $$;
revoke all on function public.pfp_food_eat_v1(text,text,text,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.pfp_food_eat_v1(text,text,text,uuid,text) to service_role;
