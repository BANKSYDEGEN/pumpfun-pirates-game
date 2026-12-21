-- Pay more only at the Gilded Kraken; imports and trader prices remain unchanged.
begin;
alter table public.pvp_isl_prices drop constraint pvp_isl_prices_shop_check;
alter table public.pvp_isl_prices add constraint pvp_isl_prices_shop_check
  check (shop in ('fish','antiques','rum','tavern'));
insert into public.pvp_isl_prices (item,shop,price) values
 ('isl:cottage_spiced_rum','tavern',175),('isl:reserve_spiced_rum','tavern',220);
CREATE OR REPLACE FUNCTION public.pvp_isl_sell(p_player text, p_item text, p_qty integer, p_shop text, p_req text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); pr integer; have integer; q integer := coalesce(p_qty, 0); mv jsonb;
begin
  if not pvp_flag('island_gold') then return jsonb_build_object('ok', false, 'why', 'closed'); end if;
  perform public.pvp_isl_lock(pid);   -- [review fix 2] this pirate's lock FIRST: caps, one-time checks + balance below run under it
  if q < 1 or q > 999 then return jsonb_build_object('ok', false, 'why', 'bad qty'); end if;
  select price into pr from pvp_isl_prices where item = p_item and shop = p_shop;
  if pr is null then return jsonb_build_object('ok', false, 'why', 'this shop does not buy that'); end if;
  mv := public.pvp_isl_replay(pid, p_req, 'sell', p_item, pr * q);   -- [review fix 1] same item + same total, else rejected
  if mv is not null then return mv || jsonb_build_object('goods', pvp_isl_goods_json(pid)); end if;
  -- Premium delivery requires the current on-foot Harbor heartbeat at the bar.
  if p_shop = 'tavern' and not exists (
    select 1 from (select mode, room, updated_at, x, z from public.pvp_admin_presence pr
      where pr.pid = p_player order by pr.updated_at desc limit 1) h
    where h.mode = 'foot' and h.room ~ '^Harbor #[1-9][0-9]*$'
      and h.updated_at between now() - interval '25 seconds' and now() + interval '1 second'
      and h.x between 268.7 and 280.3 and h.z between 186 and 189.3
  ) then return jsonb_build_object('ok', false, 'why', 'check in at the Gilded Kraken bar'); end if;
  select coalesce(sum(qty), 0) into have from (select qty from pvp_inv where player_id = pid and item = p_item and source <> 'carry_buy' for update) h;   -- [055] regular inventory
  if coalesce(have, 0) < q then return jsonb_build_object('ok', false, 'why', 'not enough', 'have', coalesce(have, 0)); end if;
  mv := public.pvp_isl_move(p_player, pr * q, p_req, 'sell', p_item);
  if not coalesce((mv->>'ok')::boolean, false) then return mv; end if;
  perform public.pvp_inv_take(pid, p_item, q, 'sell:' || p_shop, p_req);
  return mv || jsonb_build_object('sold', q, 'item', p_item, 'price', pr, 'goods', pvp_isl_goods_json(pid));
end $function$;
commit;
