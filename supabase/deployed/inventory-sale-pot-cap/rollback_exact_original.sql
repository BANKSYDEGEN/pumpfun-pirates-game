begin;
set local lock_timeout='120ms';
set local statement_timeout='5s';
do $f$ begin
 if not exists(select 1 from pg_proc where oid='public.pvp_inv_sell(text,text,integer,text,numeric)'::regprocedure and md5(prosrc)='ab95ed498bc91a073013338fd26166c0' and md5(pg_get_functiondef(oid))='d3e0c0db425fd6152aafe759e41e3858') then raise exception 'candidate sell source mismatch';end if;
 if not exists(select 1 from pg_proc where oid='public.pvp_inv_pot_take(text)'::regprocedure and md5(prosrc)='4519a81df89b9a303d17eb985919e77a' and md5(pg_get_functiondef(oid))='50f3c678ff419cee22d0dccc87faf59a') then raise exception 'candidate pot source mismatch';end if;
end$f$;
CREATE OR REPLACE FUNCTION public.pvp_inv_pot_take(p_player text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); g bigint;
begin select gold into g from pvp_inv_owner_pot where player_id = pid for update; if coalesce(g, 0) = 0 then return 0; end if;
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
  bal bigint; rv integer;
begin
  if p_shop not in ('fish', 'antiques') then return jsonb_build_object('ok', false, 'why', 'bad shop'); end if;
  if not pvp_flag(p_shop || '_sell') then return jsonb_build_object('ok', false, 'why', 'shop closed'); end if;
  if p_qty is null or p_qty < 1 or p_qty > 100000 then return jsonb_build_object('ok', false, 'why', 'bad qty'); end if;
  if not pvp_rl_hit('sell:' || pid, 10, 20) then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
  if p_item like 'map:%' then
    if p_shop <> 'antiques' or p_qty <> 1 then return jsonb_build_object('ok', false, 'why', 'not bought here'); end if;
    select price into base from pvp_inv_prices where item = 'map' and shop = 'antiques';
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
  perform pvp_inv_gold(pid, g);
  update pvp_inv_log set gold = g where id = (select max(id) from pvp_inv_log where player_id = pid);
  -- [syncfix] + the balance + shop rev after the sale, so the client re-bases its save (gold stays = the proceeds, as before)
  if pid like 'wallet:%' then select gold, shop_rev into bal, rv from pvp_profiles where id = pid;
  else select gold, shop_rev into bal, rv from pvp_dev_profiles where id = pid; end if;
  return jsonb_build_object('ok', true, 'gold', g, 'base', base, 'qty', p_qty, 'mult', m, 'owner', pid = pvp_inv_owner(),
    'left', (select coalesce(sum(qty), 0) from pvp_inv where player_id = pid and item = p_item), 'balance', bal, 'rev', rv);
end $function$
;
commit;
