-- Independent existing-client inventory cash safety. Exact active source+ACL guard.
-- No account enrollment, new currency, price or success-receipt changes.
begin;
set local lock_timeout='120ms';
set local statement_timeout='5s';
do $f$ begin
 if not exists(select 1 from pg_proc where oid='public.pvp_inv_gold(text,bigint)'::regprocedure and md5(prosrc)='cd2d8a2c411a0288d5bb057c2bd3c5e5' and md5(pg_get_functiondef(oid))='7681845800e4f30f2052245cdaf63abd' and prosecdef and not has_function_privilege('anon',oid,'execute') and not has_function_privilege('authenticated',oid,'execute') and has_function_privilege('service_role',oid,'execute')) then raise exception 'active source/ACL mismatch: pvp_inv_gold(text,bigint)';end if;
 if not exists(select 1 from pg_proc where oid='public.pvp_inv_sell(text,text,integer,text,numeric)'::regprocedure and md5(prosrc)='a1a16c0d5dd7ad083efb1ecca40494cc' and md5(pg_get_functiondef(oid))='9b97c854bbba3256b0a8ed8ac7f90c26' and prosecdef and not has_function_privilege('anon',oid,'execute') and not has_function_privilege('authenticated',oid,'execute') and has_function_privilege('service_role',oid,'execute')) then raise exception 'active source/ACL mismatch: pvp_inv_sell(text,text,integer,text,numeric)';end if;
 if not exists(select 1 from pg_proc where oid='public.pvp_inv_pot_take(text)'::regprocedure and md5(prosrc)='7214c8dfbbb5fcbc782bdbc63628d2d9' and md5(pg_get_functiondef(oid))='a7bd60f37616e1495fe988e026770e0c' and prosecdef and not has_function_privilege('anon',oid,'execute') and not has_function_privilege('authenticated',oid,'execute') and has_function_privilege('service_role',oid,'execute')) then raise exception 'active source/ACL mismatch: pvp_inv_pot_take(text)';end if;
 if not exists(select 1 from pg_proc where oid='public.pvp_inv_map(text,text)'::regprocedure and md5(prosrc)='68dc800f050b058c20107307cfeddea5' and md5(pg_get_functiondef(oid))='909245c836744b8748fdd06175747a20' and prosecdef and not has_function_privilege('anon',oid,'execute') and not has_function_privilege('authenticated',oid,'execute') and has_function_privilege('service_role',oid,'execute')) then raise exception 'active source/ACL mismatch: pvp_inv_map(text,text)';end if;
 if not exists(select 1 from pg_proc where oid='public.pvp_inv_take(text,text,integer,text,text)'::regprocedure and md5(prosrc)='69f7731da0e3c811bfdc6202a8a48d32' and md5(pg_get_functiondef(oid))='35fdb551f87d15ec4c93a97920ad44f5' and prosecdef and not has_function_privilege('anon',oid,'execute') and not has_function_privilege('authenticated',oid,'execute') and has_function_privilege('service_role',oid,'execute')) then raise exception 'active source/ACL mismatch: pvp_inv_take(text,text,integer,text,text)';end if;
end$f$;
CREATE OR REPLACE FUNCTION public.pvp_inv_pot_take(p_player text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); g bigint; bal bigint; credit bigint;
begin select gold into g from pvp_inv_owner_pot where player_id = pid for update; if coalesce(g, 0) = 0 then return 0; end if;
  -- Owner and negative ordinary admin adjustments keep their original lane.
  -- Positive ordinary seller proceeds may exceed remaining balance capacity:
  -- only collect the portion which actually lands; leave every other coin.
  if pid <> pvp_inv_owner() and g>0 then
    if pid like 'wallet:%' then select gold into bal from pvp_profiles where id=pid for update;
    else select gold into bal from pvp_dev_profiles where id=pid for update;end if;
    if bal is null then return 0;end if;
    credit:=least(g,10000000-bal);
    if credit<=0 then return 0;end if;
    if pvp_inv_gold(pid,credit) is distinct from true then return 0;end if;
    update pvp_inv_owner_pot set gold=gold-credit,updated_at=now() where player_id=pid;
    return credit;
  end if;
  update pvp_inv_owner_pot set gold = 0, updated_at = now() where player_id = pid;
  if pid <> pvp_inv_owner() then perform pvp_inv_gold(pid, g); end if;   -- the owner's gold lives on his save only
  return g; end $function$
;
CREATE OR REPLACE FUNCTION public.pvp_inv_sell(p_player text, p_item text, p_qty integer, p_shop text, p_mult numeric DEFAULT 1.0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); base integer; m numeric := least(1.40, greatest(1.0, coalesce(p_mult, 1.0))); g bigint; mid uuid;
  bal bigint; rv integer; before_gold bigint;
begin
  if p_shop not in ('fish', 'antiques') then return jsonb_build_object('ok', false, 'why', 'bad shop'); end if;
  if not pvp_flag(p_shop || '_sell') then return jsonb_build_object('ok', false, 'why', 'shop closed'); end if;
  if p_qty is null or p_qty < 1 or p_qty > 100000 then return jsonb_build_object('ok', false, 'why', 'bad qty'); end if;
  if not pvp_rl_hit('sell:' || pid, 10, 20) then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
  begin -- after existing rate limit; rollback all item/ledger changes on failed credit
  if p_item like 'map:%' then
    if p_shop <> 'antiques' or p_qty <> 1 then return jsonb_build_object('ok', false, 'why', 'not bought here'); end if;
    select price into base from pvp_inv_prices where item = 'map' and shop = 'antiques';
    if base is null then return jsonb_build_object('ok', false, 'why', 'not bought here'); end if;
    mid := pvp_inv_map(pid, p_item); if mid is null then return jsonb_build_object('ok', false, 'why', 'not enough'); end if;
    update pvp_maps set player_id = 'gone:' || pid, via = 'sold' where id = mid;
    insert into pvp_inv_log (player_id, item, delta, why) values (pid, p_item, -1, 'sell:antiques');
  else
    select price into base from pvp_inv_prices where item = p_item and shop = p_shop;
    if base is null and p_shop = 'antiques' and p_item like 'dup:%' then select price into base from pvp_inv_rarity_prices where rarity = split_part(p_item, ':', 4); end if;
    if base is null then return jsonb_build_object('ok', false, 'why', 'not bought here'); end if;
    if pvp_inv_take(pid, p_item, p_qty, 'sell:' || p_shop) is null then return jsonb_build_object('ok', false, 'why', 'not enough'); end if;
  end if;
  g := floor(base::numeric * p_qty * m);
  if pid <> pvp_inv_owner() then
    if pid like 'wallet:%' then select gold into before_gold from pvp_profiles where id=pid for update;
    else select gold into before_gold from pvp_dev_profiles where id=pid for update;end if;
    if before_gold is null or g is null or g<0 then raise exception 'sale save unavailable' using errcode='PZ002';end if;
    if g>10000000-before_gold then raise exception 'full sale payout unavailable' using errcode='PZ001';end if;
  end if;
  if pvp_inv_gold(pid,g) is distinct from true then raise exception 'sale save unavailable' using errcode='PZ002';end if;
  update pvp_inv_log set gold = g where id = (select max(id) from pvp_inv_log where player_id = pid);
  -- [syncfix] + the balance + shop rev after the sale, so the client re-bases its save (gold stays = the proceeds, as before)
  if pid like 'wallet:%' then select gold, shop_rev into bal, rv from pvp_profiles where id = pid;
  else select gold, shop_rev into bal, rv from pvp_dev_profiles where id = pid; end if;
  return jsonb_build_object('ok', true, 'gold', g, 'base', base, 'qty', p_qty, 'mult', m, 'owner', pid = pvp_inv_owner(),
    'left', (select coalesce(sum(qty), 0) from pvp_inv where player_id = pid and item = p_item), 'balance', bal, 'rev', rv);
  exception when sqlstate 'PZ001' then return jsonb_build_object('ok',false,'why','balance cap');
   when sqlstate 'PZ002' then return jsonb_build_object('ok',false,'why','save unavailable');
  end;
end $function$
;
commit;
