-- Dormant install. Activate only after matching Edge/client validation.
begin;
set local lock_timeout='1500ms';
set local statement_timeout='15s';
create schema pfp_gunsmith_v2;
revoke all on schema pfp_gunsmith_v2 from public,anon,authenticated;
grant usage on schema pfp_gunsmith_v2 to service_role;
create table pfp_gunsmith_v2.mode(singleton boolean primary key check(singleton),mode text not null check(mode in('off','active','paused')));
insert into pfp_gunsmith_v2.mode values(true,'off');
alter table pfp_gunsmith_v2.mode enable row level security;
revoke all on pfp_gunsmith_v2.mode from public,anon,authenticated;
grant select,update on pfp_gunsmith_v2.mode to service_role;
create function pfp_gunsmith_v2.mode_locked() returns text language sql volatile security invoker set search_path='' as $fn$
 select coalesce((select mode from pfp_gunsmith_v2.mode where singleton for share),'paused');
$fn$;
revoke all on function pfp_gunsmith_v2.mode_locked() from public,anon,authenticated;
grant execute on function pfp_gunsmith_v2.mode_locked() to service_role;
create table pfp_gunsmith_v2.receipt(req text primary key check(req ~ '^[0-9a-f]{32}$'),raw_id text not null,player_id text not null,op text not null,item text not null,gid uuid,result jsonb not null,created_at timestamptz not null default clock_timestamp());
alter table pfp_gunsmith_v2.receipt enable row level security;
revoke all on pfp_gunsmith_v2.receipt from public,anon,authenticated;
grant select,insert on pfp_gunsmith_v2.receipt to service_role;
-- Same contemporaneous account-link fence as owner-self contract. Never use a raw fallback.
create function pfp_gunsmith_v2.auth(p_raw text,p_pid text,p_hash text) returns boolean
language plpgsql security invoker set search_path='' as $fn$
declare d public.pvp_acct_devices;
begin
 if p_raw is null or p_pid is null then return false;end if;
 lock table public.pvp_alias,public.pvp_acct_devices,public.pvp_links,public.pvp_players,public.pvp_owner_ids in share mode nowait;
 if public.pvp_main(p_raw) is distinct from p_pid or public.pvp_main(p_pid) is distinct from p_pid then return false;end if;
 if p_raw ~ '^dev:[0-9a-f]{24}$' then
  select * into d from public.pvp_acct_devices where dev=p_raw and expires_at>clock_timestamp();
  if found then if p_hash is distinct from d.token_hash then return false;end if;
  elsif p_hash is not null then return false;end if;
 elsif p_raw ~ '^wallet:[1-9A-HJ-NP-Za-km-z]{32,44}$' then
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then return false;end if;
  perform 1 from public.pvp_sessions where wallet=substr(p_raw,8) and token_hash=p_hash and expires_at>clock_timestamp() for share nowait;
  if not found then return false;end if;
 else return false;end if;
 return true;
exception when lock_not_available then return false;
end $fn$;
revoke all on function pfp_gunsmith_v2.auth(text,text,text) from public,anon,authenticated;
grant execute on function pfp_gunsmith_v2.auth(text,text,text) to service_role;
create function public.pvp_gunsmith_state_v2(p_raw text,p_pid text,p_hash text) returns jsonb
language plpgsql security invoker set search_path=public,pg_temp as $fn$
declare m text;n int;
begin
 if not pfp_gunsmith_v2.auth(p_raw,p_pid,p_hash) then return jsonb_build_object('ok',false,'why','identity unavailable','contract',2);end if;
 m:=pfp_gunsmith_v2.mode_locked();
 if m='active' and not(public.pvp_flag('musket_rank') and public.pvp_flag('musket_levels')) then m:='paused';end if;
 select coalesce(sum(qty),0) into n from public.pvp_inv where player_id=p_pid and item='val:musket_parts' and source<>'carry_buy' and not(public.pvp_flag('test_only_lock') and source='kit');
 return jsonb_build_object('ok',true,'contract',2,'mode',m,'parts',n,'owner',public.pvp_is_owner(p_pid));
end $fn$;
revoke all on function public.pvp_gunsmith_state_v2(text,text,text) from public,anon,authenticated;
grant execute on function public.pvp_gunsmith_state_v2(text,text,text) to service_role;
create function pfp_gunsmith_v2.order_core(p_raw text,p_pid text,p_hash text,p_req text,p_op text,p_item text,p_gid uuid) returns jsonb
language plpgsql security invoker set search_path=public,pg_temp as $fn$
declare prior pfp_gunsmith_v2.receipt;g public.pvp_gun_inst;v_mode text;owner_free boolean;lv int;cost int;tier int;prefix text;src text;have int;nsource int;ninst int;hold_qty int;out_item text;res jsonb;eq_item text;
begin
 if p_req is null or p_req !~ '^[0-9a-f]{32}$' or p_op is null or p_item is null or length(p_item)>64 or p_op not in('level','buy') or ((p_op='level') is distinct from (p_gid is not null)) then return jsonb_build_object('ok',false,'why','bad request','contract',2);end if;
 v_mode:=pfp_gunsmith_v2.mode_locked();
 if not pfp_gunsmith_v2.auth(p_raw,p_pid,p_hash) then return jsonb_build_object('ok',false,'why','identity unavailable','contract',2);end if;
 perform pg_advisory_xact_lock(hashtextextended('gunsmith:req:'||p_req,0));
 select * into prior from pfp_gunsmith_v2.receipt where req=p_req;
 if found then
  if (prior.raw_id,prior.player_id,prior.op,prior.item,prior.gid) is distinct from (p_raw,p_pid,p_op,p_item,p_gid) then return jsonb_build_object('ok',false,'why','order changed','contract',2);end if;
  return prior.result||jsonb_build_object('replay',true);end if;
 if v_mode<>'active' or not(public.pvp_flag('musket_rank') and public.pvp_flag('musket_levels')) then return jsonb_build_object('ok',false,'why','gunsmith unavailable','contract',2);end if;
 perform pg_advisory_xact_lock(hashtextextended('gunsmith:player:'||p_pid,0));
 owner_free:=public.pvp_is_owner(p_pid);
 if p_op='level' then
   lv:=public.pvp_musk_lv(p_item);
   if lv is null or lv>=20 then return jsonb_build_object('ok',false,'why','bad level','contract',2);end if;
   cost:=case lv when 5 then 3 when 10 then 6 when 15 then 12 else 1 end;
   out_item:=public.pvp_musk_key(split_part(p_item,':',3),lv+1);
   -- Preserve exact provenance: legacy aggregate rows cannot identify which mixed-source gun was selected.
   perform 1 from public.pvp_inv where player_id=p_pid and item in(p_item,out_item,'val:musket_parts') order by item,source for update nowait;
   select count(*),coalesce(sum(qty),0),min(source) into nsource,have,src from public.pvp_inv where player_id=p_pid and item=p_item;
   if nsource<>1 or have<1 then return jsonb_build_object('ok',false,'why','inventory reconcile required','contract',2);end if;
   if src='kit' and public.pvp_flag('test_only_lock') and not owner_free then return jsonb_build_object('ok',false,'why','inventory locked','contract',2);end if;
   perform 1 from public.pvp_gun_inst where player_id=p_pid and item in(p_item,out_item) and place in('bag','equip') order by gid for update nowait;
   select count(*) into ninst from public.pvp_gun_inst where player_id=p_pid and item=p_item and place in('bag','equip');
   if ninst<>have then return jsonb_build_object('ok',false,'why','inventory reconcile required','contract',2);end if;
   select * into g from public.pvp_gun_inst where player_id=p_pid and gid=p_gid and item=p_item and place in('bag','equip') for update nowait;
   if not found then return jsonb_build_object('ok',false,'why','no gun','contract',2);end if;
   select item into eq_item from public.pvp_inv_equip where player_id=p_pid and slot='musket' for update nowait;
   if (g.place='equip' and eq_item is distinct from p_item) or (eq_item=p_item and not exists(select 1 from public.pvp_gun_inst where player_id=p_pid and item=p_item and place='equip')) then return jsonb_build_object('ok',false,'why','inventory reconcile required','contract',2);end if;
   select coalesce(sum(qty),0) into hold_qty from public.pvp_inv where player_id=p_pid and item=out_item;
   if (select count(*) from public.pvp_gun_inst where player_id=p_pid and item=out_item and place in('bag','equip'))<>hold_qty then return jsonb_build_object('ok',false,'why','inventory reconcile required','contract',2);end if;
 else
   if p_item ~ '^gear:muskupg:(reload|range|acc)[1-3]$' then
    tier:=right(p_item,1)::int;prefix:=left(p_item,-1);cost:=(array[1,3,6])[tier];
    if owner_free or exists(select 1 from public.pvp_owned where player_id=p_pid and item=p_item) then return jsonb_build_object('ok',false,'why','already owned','contract',2);end if;
    if exists(select 1 from generate_series(1,tier-1) n where not exists(select 1 from public.pvp_owned where player_id=p_pid and item=prefix||n::text)) then return jsonb_build_object('ok',false,'why','previous tier required','contract',2);end if;
   else
    cost:=case p_item when 'val:acc_stock' then 2 when 'val:acc_bayonet' then 3 when 'val:acc_horn' then 4 when 'val:acc_scope' then 5 end;
    if cost is null then return jsonb_build_object('ok',false,'why','not for sale','contract',2);end if;
   end if;
   perform 1 from public.pvp_inv where player_id=p_pid and item='val:musket_parts' for update nowait;
 end if;
 if not public.pvp_rl_hit('gunsmith2:'||p_pid,4,2) then return jsonb_build_object('ok',false,'why','slow down','contract',2);end if;
 if owner_free then cost:=0;end if;
 if cost>0 and public.pvp_inv_take(p_pid,'val:musket_parts',cost,'gunsmith_v2',p_req) is null then return jsonb_build_object('ok',false,'why','not enough parts','contract',2);end if;
 if p_op='level' then
   if have=1 then delete from public.pvp_inv where player_id=p_pid and item=p_item and source=src;
   else update public.pvp_inv set qty=qty-1,updated_at=now() where player_id=p_pid and item=p_item and source=src;end if;
   insert into public.pvp_inv_log(player_id,item,delta,source,why,ref) values(p_pid,p_item,-1,src,'musk_level',p_req);
   perform public.pvp_inv_add(p_pid,out_item,1,src,'musk_level',p_req);
   update public.pvp_gun_inst set item=out_item,updated_at=now() where gid=p_gid;
   if g.place='equip' then update public.pvp_inv_equip set item=out_item where player_id=p_pid and slot='musket';end if;
   res:=jsonb_build_object('ok',true,'contract',2,'req',p_req,'op',p_op,'item',out_item,'from',p_item,'level',lv+1,'rarity',public.pvp_musk_tier(lv+1),'gid',p_gid,'parts',cost,'price',0,'owner',owner_free);
 elsif tier is null then
   perform public.pvp_inv_add(p_pid,p_item,1,'chest','acc_buy',p_req);
   res:=jsonb_build_object('ok',true,'contract',2,'req',p_req,'op',p_op,'item',p_item,'parts',cost,'price',0,'owner',owner_free);
 else
   insert into public.pvp_owned(player_id,item,source,price) values(p_pid,p_item,'buy',0);
   res:=jsonb_build_object('ok',true,'contract',2,'req',p_req,'op',p_op,'item',p_item,'parts',cost,'price',0,'owner',owner_free);
 end if;
 insert into pfp_gunsmith_v2.receipt(req,raw_id,player_id,op,item,gid,result) values(p_req,p_raw,p_pid,p_op,p_item,p_gid,res);
 return res;
exception when lock_not_available or serialization_failure or deadlock_detected or unique_violation then return jsonb_build_object('ok',false,'why','retry same order','contract',2);
end $fn$;
revoke all on function pfp_gunsmith_v2.order_core(text,text,text,text,text,text,uuid) from public,anon,authenticated;
grant execute on function pfp_gunsmith_v2.order_core(text,text,text,text,text,text,uuid) to service_role;
-- Terminal rejections are recorded to prevent delayed copies buying once stock replenishes.
create function public.pvp_gunsmith_order_v2(p_raw text,p_pid text,p_hash text,p_req text,p_op text,p_item text,p_gid uuid) returns jsonb
language plpgsql security invoker set search_path=public,pg_temp as $fn$
declare res jsonb;
begin
 if p_req is null or p_req !~ '^[0-9a-f]{32}$' or p_op is null or p_item is null or length(p_item)>64 or p_op not in('level','buy') or ((p_op='level') is distinct from (p_gid is not null)) then return jsonb_build_object('ok',false,'why','bad request','contract',2);end if;
 perform pfp_gunsmith_v2.mode_locked();
 if not pfp_gunsmith_v2.auth(p_raw,p_pid,p_hash) then return jsonb_build_object('ok',false,'why','identity unavailable','contract',2);end if;
 perform pg_advisory_xact_lock(hashtextextended('gunsmith:req:'||p_req,0));
 res:=pfp_gunsmith_v2.order_core(p_raw,p_pid,p_hash,p_req,p_op,p_item,p_gid);
 if res->>'ok'='false' and res->>'why' in('bad level','no gun','inventory reconcile required','inventory locked','not enough parts','already owned','previous tier required','not for sale') then
  res:=res||jsonb_build_object('req',p_req,'op',p_op,'from',p_item,'gid',p_gid,'terminal',true);
  insert into pfp_gunsmith_v2.receipt(req,raw_id,player_id,op,item,gid,result) values(p_req,p_raw,p_pid,p_op,p_item,p_gid,res) on conflict(req) do nothing;
 end if;
 return res;
end $fn$;
revoke all on function public.pvp_gunsmith_order_v2(text,text,text,text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.pvp_gunsmith_order_v2(text,text,text,text,text,text,uuid) to service_role;
-- Read-only recovery works when paused, never executes an order.
create function public.pvp_gunsmith_receipt_v2(p_raw text,p_pid text,p_hash text,p_req text,p_op text,p_item text,p_gid uuid) returns jsonb
language plpgsql security invoker set search_path=public,pg_temp as $fn$
declare prior pfp_gunsmith_v2.receipt;
begin
 if p_req is null or p_req !~ '^[0-9a-f]{32}$' or p_op is null or p_item is null or length(p_item)>64 then return jsonb_build_object('ok',false,'why','bad request','contract',2);end if;
 if not pfp_gunsmith_v2.auth(p_raw,p_pid,p_hash) then return jsonb_build_object('ok',false,'why','identity unavailable','contract',2);end if;
 perform pg_advisory_xact_lock(hashtextextended('gunsmith:req:'||p_req,0));
 select * into prior from pfp_gunsmith_v2.receipt where req=p_req;
 if not found then return jsonb_build_object('ok',false,'why','receipt pending','contract',2);end if;
 if (prior.raw_id,prior.player_id,prior.op,prior.item,prior.gid) is distinct from(p_raw,p_pid,p_op,p_item,p_gid) then return jsonb_build_object('ok',false,'why','order changed','contract',2);end if;
 return prior.result||jsonb_build_object('replay',true);
end $fn$;
revoke all on function public.pvp_gunsmith_receipt_v2(text,text,text,text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.pvp_gunsmith_receipt_v2(text,text,text,text,text,text,uuid) to service_role;
CREATE OR REPLACE FUNCTION public.pvp_gun_ensure(p_player text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  pid text := public.pvp_main(p_player);
  r record; need int; have int; eq_item text; i int;
begin
  perform pg_advisory_xact_lock(hashtextextended('gunsmith:player:'||pid,0));
  select item into eq_item from pvp_inv_equip where player_id = pid and slot = 'musket';
  -- Ensure the equipped musket has exactly one place='equip' row (create or move).
  if eq_item is not null and eq_item ~ '^wpn:musket:' then
    if not exists (select 1 from pvp_gun_inst where player_id = pid and place = 'equip' and item = eq_item) then
      -- Prefer promoting a bag copy of the same item; else insert fresh.
      update pvp_gun_inst set place = 'equip', cottage_id = null, house_slot = null, updated_at = now()
        where gid = (
          select gid from pvp_gun_inst where player_id = pid and place = 'bag' and item = eq_item
          order by updated_at limit 1
        );
      if not found then
        -- clear stale equip row of a different item first
        update pvp_gun_inst set place = 'bag', updated_at = now() where player_id = pid and place = 'equip';
        insert into pvp_gun_inst (player_id, item, place, acc)
          values (pid, eq_item, 'equip', '{}'::jsonb);
      else
        update pvp_gun_inst set place = 'bag', updated_at = now()
          where player_id = pid and place = 'equip' and item is distinct from eq_item;
      end if;
    end if;
  else
    update pvp_gun_inst set place = 'bag', updated_at = now() where player_id = pid and place = 'equip';
  end if;

  -- For each musket stack in inv, ensure bag(+equip) instance count == qty.
  for r in
    select item, coalesce(sum(qty), 0)::int as qty from pvp_inv
    where player_id = pid and item like 'wpn:musket:%' group by item
  loop
    select count(*)::int into have from pvp_gun_inst
      where player_id = pid and item = r.item and place in ('equip','bag');
    need := r.qty - have;
    if need > 0 then
      for i in 1..need loop
        insert into pvp_gun_inst (player_id, item, place, acc)
          values (pid, r.item, case when eq_item = r.item and not exists (
            select 1 from pvp_gun_inst where player_id = pid and place = 'equip'
          ) then 'equip' else 'bag' end, '{}'::jsonb);
      end loop;
    elsif need < 0 then
      -- Too many: drop empty bag copies first (never delete house / non-empty acc if possible).
      delete from pvp_gun_inst where gid in (
        select gid from pvp_gun_inst
        where player_id = pid and item = r.item and place = 'bag' and acc = '{}'::jsonb
        order by updated_at desc limit (-need)
      );
    end if;
  end loop;

  -- Drop bag/equip instances whose item is no longer in inv (sold / gifted / salvaged).
  delete from pvp_gun_inst g
    where g.player_id = pid and g.place in ('equip','bag')
      and not exists (select 1 from pvp_inv i where i.player_id = pid and i.item = g.item);

  return jsonb_build_object('ok', true,
    'guns', coalesce((select jsonb_agg(jsonb_build_object(
      'gid', gid, 'item', item, 'place', place,
      'cottage_id', cottage_id, 'house_slot', house_slot, 'acc', acc
    ) order by place, item, updated_at) from pvp_gun_inst where player_id = pid), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION public.pvp_inv_buy_acc(p_player text, p_item text, p_price integer, p_owner boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player);
begin
  if pfp_gunsmith_v2.mode_locked() <> 'off' then return jsonb_build_object('ok',false,'why','gunsmith update required'); end if;
  if not pvp_flag('musket_rank') then return jsonb_build_object('ok', false, 'why', 'shop closed'); end if;
  if p_item not in ('val:acc_scope', 'val:acc_bayonet', 'val:acc_stock', 'val:acc_horn') or p_price not between 1 and 100000 then return jsonb_build_object('ok', false, 'why', 'bad item'); end if;
  if not pvp_rl_hit('macc:' || pid, 2, 1) then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
  if not p_owner and not pvp_inv_gold(pid, -p_price) then return jsonb_build_object('ok', false, 'why', 'not enough gold'); end if;
  perform pvp_inv_add(pid, p_item, 1, 'chest', 'acc_buy');
  return jsonb_build_object('ok', true, 'item', p_item, 'price', case when p_owner then 0 else p_price end);
end $function$
;

CREATE OR REPLACE FUNCTION public.pvp_inv_musk_level(p_player text, p_item text, p_gid uuid, p_owner boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); lv integer := pvp_musk_lv(p_item); base text := split_part(p_item, ':', 3);
  c record; out_item text; src text; have integer; g pvp_gun_inst; was_eq boolean := false; left_n integer;
begin
  if pfp_gunsmith_v2.mode_locked() <> 'off' then return jsonb_build_object('ok',false,'why','gunsmith update required'); end if;
  if not pvp_flag('musket_levels') then return jsonb_build_object('ok', false, 'why', 'levels closed'); end if;
  if lv is null then return jsonb_build_object('ok', false, 'why', 'bad item'); end if;
  if lv >= 20 then return jsonb_build_object('ok', false, 'why', 'max level'); end if;
  if not pvp_rl_hit('mlvl:' || pid, 2, 2) then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
  select * into c from pvp_musk_lv_cost(lv); out_item := pvp_musk_key(base, lv + 1);
  -- one copy, ANY provenance (a gold-bought musket levels up too); found / gifted copies first, the source rides along
  select source, qty into src, have from pvp_inv where player_id = pid and item = p_item
    order by case source when 'carry_buy' then 1 else 0 end, source limit 1 for update;
  if src is null then return jsonb_build_object('ok', false, 'why', 'not enough'); end if;
  if have <= 1 then delete from pvp_inv where player_id = pid and item = p_item and source = src;
  else update pvp_inv set qty = qty - 1, updated_at = now() where player_id = pid and item = p_item and source = src; end if;
  insert into pvp_inv_log (player_id, item, delta, source, why, ref) values (pid, p_item, -1, src, 'musk_level', out_item);
  if not p_owner then
    if c.parts > 0 and pvp_inv_take(pid, 'val:musket_parts', c.parts, 'musk_level', p_item) is null then raise exception 'not enough parts' using errcode = 'P0001'; end if;
    if not pvp_inv_gold(pid, -c.gold) then raise exception 'not enough gold' using errcode = 'P0001'; end if;
  end if;
  perform pvp_inv_add(pid, out_item, 1, src, 'musk_level', p_item);
  -- the copy's instance (attachments) follows: the asked gid, else a bag copy, else the equipped one
  select * into g from pvp_gun_inst where player_id = pid and item = p_item and place in ('bag', 'equip')
    order by (gid = p_gid) desc nulls last, case place when 'bag' then 0 else 1 end, updated_at limit 1 for update;
  if found then was_eq := g.place = 'equip'; update pvp_gun_inst set item = out_item, updated_at = now() where gid = g.gid; end if;
  select coalesce(sum(qty), 0) into left_n from pvp_inv where player_id = pid and item = p_item;
  update pvp_inv_equip set item = out_item where player_id = pid and slot = 'musket' and item = p_item and (was_eq or left_n = 0);
  return jsonb_build_object('ok', true, 'item', out_item, 'from', p_item, 'level', lv + 1, 'rarity', pvp_musk_tier(lv + 1), 'gid', g.gid,
    'price', case when p_owner then 0 else c.gold end, 'parts', case when p_owner then 0 else c.parts end);
exception when sqlstate 'P0001' then return jsonb_build_object('ok', false, 'why', sqlerrm); -- the whole call rolls back (nothing taken)
end $function$
;

CREATE OR REPLACE FUNCTION public.pvp_shop_buy(p_player text, p_item text, p_price integer, p_req text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_item ~ '^gear:muskupg:' and pfp_gunsmith_v2.mode_locked() <> 'off' then return jsonb_build_object('ok',false,'why','gunsmith update required'); end if;
 if p_item='gear:parrot:parrot_green' then return pvp_parrot_buy(p_player,p_req); end if;
 if p_item like 'gear:parrot:%' then return jsonb_build_object('ok',false,'why','not for sale'); end if;
 return pvp_shop_buy_pre_parrots(p_player,p_item,p_price,p_req);
end $function$
;

CREATE OR REPLACE FUNCTION public.pvp_inv_musk_rank(p_player text, p_item text, p_gold integer, p_parts integer, p_owner boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); cur text := split_part(p_item, ':', 4); nxt text; base text := split_part(p_item, ':', 3); out_item text;
begin
  if pfp_gunsmith_v2.mode_locked() <> 'off' then return jsonb_build_object('ok',false,'why','gunsmith update required'); end if;
  if pvp_flag('musket_levels') then return jsonb_build_object('ok', false, 'why', 'use level up'); end if;
  if not pvp_flag('musket_rank') then return jsonb_build_object('ok', false, 'why', 'rank closed'); end if;
  if p_item !~ '^wpn:musket:[a-z_]{2,16}:(common|rare|epic)$' or p_gold < 0 or p_parts < 0 then return jsonb_build_object('ok', false, 'why', 'bad item'); end if;
  if not pvp_rl_hit('mrank:' || pid, 3, 1) then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
  nxt := case cur when 'common' then 'rare' when 'rare' then 'epic' else 'legendary' end; out_item := 'wpn:musket:' || base || ':' || nxt;
  if pvp_inv_take(pid, p_item, 1, 'musk_rank') is null then return jsonb_build_object('ok', false, 'why', 'not enough'); end if;
  if not p_owner then
    if p_parts > 0 and pvp_inv_take(pid, 'val:musket_parts', p_parts, 'musk_rank') is null then raise exception 'not enough parts' using errcode = 'P0001'; end if;
    if not pvp_inv_gold(pid, -p_gold) then raise exception 'not enough gold' using errcode = 'P0001'; end if;
  end if;
  perform pvp_inv_add(pid, out_item, 1, 'chest', 'musk_rank', p_item);
  perform pvp_gun_rank_follow(pid, p_item, out_item);
  update pvp_inv_equip set item = out_item where player_id = pid and slot = 'musket' and item = p_item
    and not exists (select 1 from pvp_inv where player_id = pid and item = p_item);
  return jsonb_build_object('ok', true, 'item', out_item, 'from', p_item, 'price', case when p_owner then 0 else p_gold end, 'parts', case when p_owner then 0 else p_parts end);
exception when sqlstate 'P0001' then return jsonb_build_object('ok', false, 'why', sqlerrm);
end $function$
;

notify pgrst,'reload schema';
commit;

