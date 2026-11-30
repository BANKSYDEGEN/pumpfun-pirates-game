-- BANKSY 11/30 (t2818u): BANKSY + Banksy 2 get the same owner rights as BANKSYDEGEN. Gold storage stays per-account
-- (BANKSYDEGEN's group pot is untouched; gold-routing functions keep the single main owner).
begin;
create table if not exists public.pvp_owner_ids (id text primary key, note text, created_at timestamptz not null default now());
alter table public.pvp_owner_ids enable row level security;
revoke all on public.pvp_owner_ids from public, anon, authenticated;
insert into public.pvp_owner_ids(id,note) values
  ('dev:e191a32e15abea4f14355121','BANKSYDEGEN main'),('dev:15d779a5d1b426591c71332d','BANKSY'),('dev:38e7d25d0ca10edf0231cf6d','Banksy 2')
  on conflict (id) do nothing;
create or replace function public.pvp_is_owner(p_id text) returns boolean language sql stable security definer set search_path = public as $$
  select p_id is not null and exists (select 1 from public.pvp_owner_ids where id = p_id) $$;
revoke all on function public.pvp_is_owner(text) from public, anon, authenticated;
grant execute on function public.pvp_is_owner(text) to service_role;

CREATE OR REPLACE FUNCTION public.pvp_map_dig_item(p_player text, p_map uuid, p_spot text, p_holder boolean, p_item text, p_crew boolean, p_dup integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); r jsonb; n integer := 0; dg integer := 0;
begin
  r := public.pvp_map_dig(p_player, p_map, p_spot, p_holder);         -- every 026 rule (owner, spot, 30 s, 20 s, 25 a day) + the gold
  if not coalesce((r->>'ok')::boolean, false) or p_item is null or public.pvp_is_owner(pid) then return r; end if;
  if p_item !~ '^gear:[a-z]{2,10}:[a-z0-9_]{2,24}$' then return r; end if;
  insert into pvp_owned (player_id, item, source, price) values (pid, p_item, 'grant', 0) on conflict (player_id, item) do nothing;
  get diagnostics n = row_count;
  if n = 0 then                                                         -- already owned: its gold instead
    dg := least(100000, greatest(0, coalesce(p_dup, 0))) * case when p_holder then 2 else 1 end;
    if dg > 0 then
      if pid like 'wallet:%' then update pvp_profiles set gold = least(10000000, gold + dg) where id = pid;
      else update pvp_dev_profiles set gold = least(10000000, gold + dg) where id = pid; end if;
    end if;
  end if;
  insert into pvp_map_loot (map_id, player_id, item, crew, dup, dup_gold) values (p_map, pid, p_item, coalesce(p_crew, false), n = 0, dg)
    on conflict (map_id) do nothing;
  return r || jsonb_build_object('item', p_item, 'crew', coalesce(p_crew, false), 'dup', n = 0, 'dup_gold', dg,
                                 'dig_gold', (r->>'gold')::integer, 'gold', (r->>'gold')::integer + dg);
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_map_dig_inv(p_player text, p_map uuid, p_spot text, p_holder boolean, p_items jsonb, p_cosmetic text, p_crew boolean, p_dup text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); m pvp_maps; last timestamptz; today integer; e jsonb; n integer := 0; got jsonb := '[]'::jsonb; dup boolean := false;
begin
  select * into m from pvp_maps where id = p_map for update;
  if not found or m.player_id <> pid then return jsonb_build_object('ok', false, 'why', 'not your map'); end if;
  if m.dug_at is not null then return jsonb_build_object('ok', false, 'why', 'already dug'); end if;
  if m.spot <> p_spot then return jsonb_build_object('ok', false, 'why', 'wrong spot'); end if;
  if m.created_at > now() - interval '30 seconds' then return jsonb_build_object('ok', false, 'why', 'too soon'); end if;
  select max(dug_at), count(*) filter (where dug_at > now() - interval '24 hours') into last, today from pvp_maps where player_id = pid and dug_at is not null;
  if last is not null and last > now() - interval '20 seconds' then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
  if today >= 25 then return jsonb_build_object('ok', false, 'why', 'daily dig limit'); end if;
  update pvp_maps set dug_at = now(), gold = 0, holder = p_holder where id = m.id;
  for e in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    if (e->>'item') ~ '^(val|wpn):' and exists (select 1 from pvp_inv_prices where item = e->>'item' and shop = 'antiques') and coalesce((e->>'qty')::int, 0) between 1 and 10 then
      perform pvp_inv_add(pid, e->>'item', (e->>'qty')::int, 'chest', 'dig', m.id::text); got := got || jsonb_build_array(e); end if;
  end loop;
  if p_cosmetic is not null and p_cosmetic ~ '^gear:[a-z]{2,10}:[a-z0-9_]{2,24}$' and not public.pvp_is_owner(pid) then
    insert into pvp_owned (player_id, item, source, price) values (pid, p_cosmetic, 'grant', 0) on conflict (player_id, item) do nothing;
    get diagnostics n = row_count; dup := n = 0;
    if dup and p_dup ~ '^dup:[a-z]{2,10}:[a-z0-9_]{2,24}:(common|uncommon|rare|epic|legendary)$' then perform pvp_inv_add(pid, p_dup, 1, 'chest', 'dig_dup', m.id::text); end if;
    insert into pvp_map_loot (map_id, player_id, item, crew, dup, dup_gold) values (m.id, pid, p_cosmetic, coalesce(p_crew, false), dup, 0) on conflict (map_id) do nothing;
  end if;
  return jsonb_build_object('ok', true, 'gold', 0, 'tier', m.tier, 'items', got, 'item', p_cosmetic, 'crew', coalesce(p_crew, false), 'dup', dup, 'dup_item', case when dup then p_dup end);
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_inv_owner_kit(p_player text, p_items text[], p_spots text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); n integer; it text; t text;
begin
  if not public.pvp_is_owner(pid) then return jsonb_build_object('ok', false, 'why', 'owner only'); end if;
  insert into pvp_inv_once (player_id, k) values (pid, 'owner_kit_v1') on conflict do nothing; get diagnostics n = row_count;
  if n = 0 then return jsonb_build_object('ok', true, 'granted', false); end if;
  foreach it in array p_items loop if it ~ '^(fish|val|wpn):' then perform pvp_inv_add(pid, it, 3, 'kit', 'owner_kit'); end if; end loop;
  foreach t in array array['common', 'rare', 'legendary'] loop for i in 1..3 loop
    insert into pvp_maps (player_id, tier, spot, source, source_ref, created_at, via) values (pid, t, case when t = 'legendary' then 'cave' else p_spots[1 + (i % array_length(p_spots, 1))] end, 'boss', 'kit:' || pid || ':' || t || ':' || i, now() - interval '1 minute', 'kit') on conflict (source_ref) do nothing;
  end loop; end loop;
  return jsonb_build_object('ok', true, 'granted', true);
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_wish_toss(p_player text, p_req text, p_price integer, p_minutes integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); g integer; rv integer; prev pvp_purchases; is_wallet boolean := pid like 'wallet:%';
  mins integer := least(greatest(coalesce(p_minutes, 5), 1), 10);
begin
  if p_price is null or p_price < 0 or p_req is null or pid is null then return jsonb_build_object('ok', false, 'why', 'bad request'); end if;
  if not pvp_flag('wish_fountain') then return jsonb_build_object('ok', false, 'why', 'closed'); end if;
  select * into prev from pvp_purchases where req = p_req;
  if found then
    if prev.player_id <> pid then return jsonb_build_object('ok', false, 'why', 'bad request'); end if;
    return jsonb_build_object('ok', true, 'gold', prev.gold_after, 'rev', prev.rev, 'retry', true);
  end if;
  if exists (select 1 from pvp_wish where player_id = pid and updated_at > now() - interval '4 seconds') then return jsonb_build_object('ok', false, 'why', 'slow down'); end if; -- 4 s between tosses
  if not pvp_rl_hit('wish:' || pid, 60, 6) then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
  if public.pvp_is_owner(pid) then -- owner: free (everything is), the wish still counts
    insert into pvp_wish (player_id, until_at, tosses) values (pid, now() + make_interval(mins => mins), 1)
      on conflict (player_id) do update set until_at = excluded.until_at, tosses = pvp_wish.tosses + 1, updated_at = now();
    return jsonb_build_object('ok', true, 'owner', true);
  end if;
  if is_wallet then select gold, shop_rev into g, rv from pvp_profiles where id = pid for update;
  else select gold, shop_rev into g, rv from pvp_dev_profiles where id = pid for update; end if;
  if not found then return jsonb_build_object('ok', false, 'why', 'no save yet'); end if;
  if g < p_price then return jsonb_build_object('ok', false, 'why', 'not enough gold', 'gold', g); end if;
  rv := rv + 1;
  if is_wallet then update pvp_profiles set gold = g - p_price, shop_rev = rv where id = pid;
  else update pvp_dev_profiles set gold = g - p_price, shop_rev = rv where id = pid; end if;
  insert into pvp_purchases (player_id, req, item, price, gold_before, gold_after, rev) values (pid, p_req, 'wish:fountain', p_price, g, g - p_price, rv);
  insert into pvp_wish (player_id, until_at, tosses) values (pid, now() + make_interval(mins => mins), 1)
    on conflict (player_id) do update set until_at = excluded.until_at, tosses = pvp_wish.tosses + 1, updated_at = now(); -- a new wish restarts the 5 min (no stacking)
  return jsonb_build_object('ok', true, 'gold', g - p_price, 'rev', rv);
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_house_buy(p_player text, p_cottage text, p_tier text, p_slots integer, p_price integer, p_req text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); g integer; rv integer; prev pvp_purchases; is_wallet boolean := pid like 'wallet:%';
  slots integer := least(greatest(coalesce(p_slots, 24), 8), 120);
  tier text := case when p_tier in ('cozy','captain','manor') then p_tier else 'cozy' end;
begin
  if p_cottage is null or p_cottage !~ '^[a-z0-9_]{2,24}$' or p_req is null or p_price is null or p_price < 0 then
    return jsonb_build_object('ok', false, 'why', 'bad request'); end if;
  if not pvp_flag('houses') then return jsonb_build_object('ok', false, 'why', 'closed'); end if;
  select * into prev from pvp_purchases where req = p_req;
  if found then
    if prev.player_id <> pid then return jsonb_build_object('ok', false, 'why', 'bad request'); end if;
    return jsonb_build_object('ok', true, 'gold', prev.gold_after, 'rev', prev.rev, 'retry', true,
      'cottage', p_cottage, 'tier', tier, 'slots', slots);
  end if;
  if exists (select 1 from pvp_houses where player_id = pid and cottage_id = p_cottage) then
    return jsonb_build_object('ok', true, 'already', true, 'cottage', p_cottage);
  end if;
  if not pvp_rl_hit('hbuy:' || pid, 60, 4) then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
  if public.pvp_is_owner(pid) then
    insert into pvp_houses (player_id, cottage_id, tier, slots) values (pid, p_cottage, tier, slots)
      on conflict do nothing;
    return jsonb_build_object('ok', true, 'owner', true, 'cottage', p_cottage, 'tier', tier, 'slots', slots);
  end if;
  if is_wallet then select gold, shop_rev into g, rv from pvp_profiles where id = pid for update;
  else select gold, shop_rev into g, rv from pvp_dev_profiles where id = pid for update; end if;
  if not found then return jsonb_build_object('ok', false, 'why', 'no save yet'); end if;
  if g < p_price then return jsonb_build_object('ok', false, 'why', 'not enough gold', 'gold', g); end if;
  rv := rv + 1;
  if is_wallet then update pvp_profiles set gold = g - p_price, shop_rev = rv where id = pid;
  else update pvp_dev_profiles set gold = g - p_price, shop_rev = rv where id = pid; end if;
  insert into pvp_purchases (player_id, req, item, price, gold_before, gold_after, rev)
    values (pid, p_req, 'house:' || p_cottage, p_price, g, g - p_price, rv);
  insert into pvp_houses (player_id, cottage_id, tier, slots) values (pid, p_cottage, tier, slots)
    on conflict do nothing;
  return jsonb_build_object('ok', true, 'gold', g - p_price, 'rev', rv, 'cottage', p_cottage, 'tier', tier, 'slots', slots);
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_house_upgrade(p_player text, p_cottage text, p_add integer, p_price integer, p_req text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); h pvp_houses; g integer; rv integer; prev pvp_purchases; is_wallet boolean := pid like 'wallet:%';
  addn integer := least(greatest(coalesce(p_add, 16), 1), 32); nxt integer;
begin
  if not pvp_flag('houses') then return jsonb_build_object('ok', false, 'why', 'closed'); end if;
  if p_req is null or p_price is null or p_price < 0 then return jsonb_build_object('ok', false, 'why', 'bad request'); end if;
  select * into prev from pvp_purchases where req = p_req;
  if found then
    if prev.player_id <> pid then return jsonb_build_object('ok', false, 'why', 'bad request'); end if;
    select * into h from pvp_houses where player_id = pid and cottage_id = p_cottage;
    return jsonb_build_object('ok', true, 'gold', prev.gold_after, 'rev', prev.rev, 'retry', true, 'slots', coalesce(h.slots, 24));
  end if;
  select * into h from pvp_houses where player_id = pid and cottage_id = p_cottage for update;
  if not found then return jsonb_build_object('ok', false, 'why', 'not owned'); end if;
  nxt := least(120, h.slots + addn);
  if nxt <= h.slots then return jsonb_build_object('ok', false, 'why', 'max slots'); end if;
  if not pvp_rl_hit('hupg:' || pid, 60, 4) then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
  if public.pvp_is_owner(pid) then
    update pvp_houses set slots = nxt, tier = case when nxt >= 60 then 'manor' when nxt >= 40 then 'captain' else tier end where player_id = pid and cottage_id = p_cottage;
    return jsonb_build_object('ok', true, 'owner', true, 'slots', nxt);
  end if;
  if is_wallet then select gold, shop_rev into g, rv from pvp_profiles where id = pid for update;
  else select gold, shop_rev into g, rv from pvp_dev_profiles where id = pid for update; end if;
  if not found then return jsonb_build_object('ok', false, 'why', 'no save yet'); end if;
  if g < p_price then return jsonb_build_object('ok', false, 'why', 'not enough gold', 'gold', g); end if;
  rv := rv + 1;
  if is_wallet then update pvp_profiles set gold = g - p_price, shop_rev = rv where id = pid;
  else update pvp_dev_profiles set gold = g - p_price, shop_rev = rv where id = pid; end if;
  insert into pvp_purchases (player_id, req, item, price, gold_before, gold_after, rev)
    values (pid, p_req, 'house_up:' || p_cottage || ':' || nxt, p_price, g, g - p_price, rv);
  update pvp_houses set slots = nxt, tier = case when nxt >= 60 then 'manor' when nxt >= 40 then 'captain' else tier end
    where player_id = pid and cottage_id = p_cottage;
  return jsonb_build_object('ok', true, 'gold', g - p_price, 'rev', rv, 'slots', nxt);
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_admin_pocket_take(p_owner text, p_target text, p_item text, p_qty integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare tgt text := public.pvp_main(p_target); r record; have integer; need integer; k integer; mid uuid;
begin
  if not public.pvp_is_owner(p_owner) then return jsonb_build_object('ok', false, 'why', 'owner only'); end if;
  if tgt is null or tgt = p_owner then return jsonb_build_object('ok', false, 'why', 'bad target'); end if;
  if p_item ~ '^map:[0-9a-f-]{36}$' then
    select id into mid from pvp_maps where id = substr(p_item, 5)::uuid and player_id = tgt and dug_at is null for update;
    if mid is null then return jsonb_build_object('ok', false, 'why', 'not there'); end if;
    update pvp_maps set player_id = p_owner, via = 'gift' where id = mid;
    insert into pvp_inv_log (player_id, item, delta, why, ref) values (tgt, p_item, -1, 'admin_take', p_owner), (p_owner, p_item, 1, 'admin_take', tgt);
    return jsonb_build_object('ok', true, 'item', p_item, 'qty', 1, 'left', 0);
  end if;
  select coalesce(sum(qty), 0) into have from (select qty from pvp_inv where player_id = tgt and item = p_item for update) s;
  if have < 1 then return jsonb_build_object('ok', false, 'why', 'not there'); end if;
  need := case when coalesce(p_qty, 0) < 1 then have else least(p_qty, have) end; k := need;
  for r in select source, qty from pvp_inv where player_id = tgt and item = p_item order by case source when 'carry_buy' then 1 else 0 end, source loop
    exit when need = 0;
    if r.qty <= need then delete from pvp_inv where player_id = tgt and item = p_item and source = r.source; need := need - r.qty;
      insert into pvp_inv_log (player_id, item, delta, source, why, ref) values (tgt, p_item, -r.qty, r.source, 'admin_take', p_owner);
    else update pvp_inv set qty = qty - need, updated_at = now() where player_id = tgt and item = p_item and source = r.source;
      insert into pvp_inv_log (player_id, item, delta, source, why, ref) values (tgt, p_item, -need, r.source, 'admin_take', p_owner); need := 0; end if;
  end loop;
  perform pvp_inv_add(p_owner, p_item, k, 'gift', 'admin_take', tgt);
  return jsonb_build_object('ok', true, 'item', p_item, 'qty', k, 'left', have - k);
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_admin_gold(p_owner text, p_target text, p_delta integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare tgt text := public.pvp_main(p_target); d integer := greatest(-1000000, least(coalesce(p_delta, 0), 1000000)); pot bigint;
begin
  if not public.pvp_is_owner(p_owner) then return jsonb_build_object('ok', false, 'why', 'owner only'); end if;
  if tgt is null or tgt = p_owner or d = 0 then return jsonb_build_object('ok', false, 'why', 'bad request'); end if;
  insert into pvp_inv_owner_pot (player_id, gold) values (tgt, d) on conflict (player_id) do update set gold = pvp_inv_owner_pot.gold + d, updated_at = now()
    returning gold into pot;
  if d < 0 then insert into pvp_inv_owner_pot (player_id, gold) values (p_owner, -d) on conflict (player_id) do update set gold = pvp_inv_owner_pot.gold - d, updated_at = now(); end if;
  insert into pvp_inv_log (player_id, item, delta, why, ref, gold) values (tgt, 'gold', 0, case when d > 0 then 'admin_gold_give' else 'admin_gold_take' end, p_owner, d);
  return jsonb_build_object('ok', true, 'delta', d, 'pot', pot);
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_inv_gift(p_from text, p_to text, p_item text, p_qty integer, p_gid uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a text := public.pvp_main(p_from); b text := public.pvp_main(p_to); mid uuid; cb integer; g uuid := null; left_n integer;
begin
  if not pvp_flag('gift') then return jsonb_build_object('ok', false, 'why', 'gifts closed'); end if;
  if b is null or b = a then return jsonb_build_object('ok', false, 'why', 'not to yourself'); end if;
  if not exists (select 1 from pvp_players where id = b) and not exists (select 1 from pvp_dev_profiles where id = b) and not exists (select 1 from pvp_profiles where id = b) and not public.pvp_is_owner(b)
    then return jsonb_build_object('ok', false, 'why', 'no such pirate'); end if;
  if p_qty is null or p_qty < 1 or p_qty > 999 then return jsonb_build_object('ok', false, 'why', 'bad qty'); end if;
  if p_item like 'wpn:%' and p_qty <> 1 then return jsonb_build_object('ok', false, 'why', 'one weapon at a time'); end if;
  if not pvp_rl_hit('gift:' || a, 60, 6) or not pvp_rl_hit('giftd:' || a, 86400, 100) then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
  if p_item like 'map:%' then
    if p_qty <> 1 then return jsonb_build_object('ok', false, 'why', 'bad qty'); end if;
    mid := pvp_inv_map(a, p_item); if mid is null then return jsonb_build_object('ok', false, 'why', 'not enough'); end if;
    update pvp_maps set player_id = b, via = 'gift' where id = mid;
    insert into pvp_inv_log (player_id, item, delta, why, ref) values (a, p_item, -1, 'gift_out', b), (b, p_item, 1, 'gift_in', a);
  else
    cb := pvp_inv_take_gift(a, p_item, p_qty, b);
    if cb is null then return jsonb_build_object('ok', false, 'why', 'not enough'); end if;
    if cb > 0 then perform pvp_inv_add(b, p_item, cb, 'carry_buy', 'gift_in', a); end if;
    if p_qty - cb > 0 then perform pvp_inv_add(b, p_item, p_qty - cb, 'gift', 'gift_in', a); end if;
    if p_item like 'wpn:musket:%' then -- the musket copy travels with its fitted attachments
      select gid into g from pvp_gun_inst where player_id = a and item = p_item and place in ('bag', 'equip')
        order by (gid = p_gid) desc nulls last, case place when 'bag' then 0 else 1 end, updated_at limit 1;
      if g is not null then
        update pvp_gun_inst set player_id = b, place = 'bag', cottage_id = null, house_slot = null, updated_at = now() where gid = g;
      end if;
    end if;
  end if;
  select coalesce(sum(qty), 0) into left_n from pvp_inv where player_id = a and item = p_item;
  if p_item like 'wpn:%' and left_n = 0 then delete from pvp_inv_equip where player_id = a and item = p_item; end if;
  return jsonb_build_object('ok', true, 'to', b, 'item', p_item, 'qty', p_qty, 'left', left_n, 'gid', g);
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_pet_op(p_player text, p_op text, p_pet text DEFAULT NULL::text, p_name text DEFAULT NULL::text, p_other text DEFAULT NULL::text, p_price integer DEFAULT NULL::integer, p_offer bigint DEFAULT NULL::bigint, p_accept boolean DEFAULT NULL::boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); is_owner boolean := public.pvp_is_owner(pid);
  owns boolean; x integer; lv integer; cost integer; g integer; o pvp_pet_offers; other text; r pvp_pets;
begin
  if p_pet is not null and p_pet !~ '^pet_[a-z0-9_]{2,20}$' then return jsonb_build_object('ok', false, 'why', 'bad pet'); end if;
  owns := is_owner or (p_pet is not null and exists (select 1 from pvp_owned where player_id = pid and item = 'gear:parrot:' || p_pet));

  if p_op = 'list' then
    return jsonb_build_object('ok', true,
      'pets', coalesce((select jsonb_agg(jsonb_build_object('pet', k.pet, 'name', p.name, 'xp', coalesce(p.xp, 0), 'lv', pvp_pet_lv(coalesce(p.xp, 0))))
        from (select substr(w.item, 13) as pet from pvp_owned w where w.player_id = pid and w.item like 'gear:parrot:pet\_%'
              union select q.pet from pvp_pets q where is_owner and q.player_id = pid) k
        left join pvp_pets p on p.player_id = pid and p.pet = k.pet), '[]'::jsonb),
      'owner', is_owner,
      'incoming', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'pet', f.pet, 'price', f.price, 'from', coalesce(pl.name, 'PIRATE')) order by f.id desc)
        from pvp_pet_offers f left join pvp_players pl on pl.id = f.seller_id where f.buyer_id = pid and f.status = 'open' and f.created > now() - interval '1 day'), '[]'::jsonb),
      'outgoing', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'pet', f.pet, 'price', f.price, 'to', coalesce(pl.name, 'PIRATE')) order by f.id desc)
        from pvp_pet_offers f left join pvp_players pl on pl.id = f.buyer_id where f.seller_id = pid and f.status = 'open' and f.created > now() - interval '1 day'), '[]'::jsonb));
  end if;

  if p_op = 'name' then
    if not owns then return jsonb_build_object('ok', false, 'why', 'not your pet'); end if;
    insert into pvp_pets (player_id, pet, name) values (pid, p_pet, nullif(p_name, '')) on conflict (player_id, pet) do update set name = excluded.name, updated = now();
    return jsonb_build_object('ok', true, 'pet', p_pet, 'name', nullif(p_name, ''));
  end if;

  if p_op = 'walk' then
    if not owns then return jsonb_build_object('ok', false, 'why', 'not your pet'); end if;
    if not pvp_rl_hit('petw:' || pid, 55, 1) then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
    insert into pvp_pets (player_id, pet, xp) values (pid, p_pet, 5) on conflict (player_id, pet) do update set xp = least(10000, pvp_pets.xp + 5), updated = now() returning xp into x;
    return jsonb_build_object('ok', true, 'pet', p_pet, 'xp', x, 'lv', pvp_pet_lv(x));
  end if;

  if p_op = 'treat' then
    if not owns then return jsonb_build_object('ok', false, 'why', 'not your pet'); end if;
    if not pvp_rl_hit('pett:' || pid, 60, 20) then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
    select xp into x from pvp_pets where player_id = pid and pet = p_pet for update; x := coalesce(x, 0); lv := pvp_pet_lv(x);
    if x >= 10000 then return jsonb_build_object('ok', false, 'why', 'max level'); end if;
    cost := 250 * (lv + 1) * (lv + 1);
    g := pvp_pet_gold(pid, -cost); if g is null then return jsonb_build_object('ok', false, 'why', 'not enough gold', 'cost', cost); end if;
    insert into pvp_pets (player_id, pet, xp) values (pid, p_pet, 100) on conflict (player_id, pet) do update set xp = least(10000, pvp_pets.xp + 100), updated = now() returning xp into x;
    return jsonb_build_object('ok', true, 'pet', p_pet, 'xp', x, 'lv', pvp_pet_lv(x), 'gold', g, 'cost', cost, 'rev', pvp_pet_rev(pid), 'owner', is_owner);
  end if;

  if p_op = 'offer' then
    if is_owner then return jsonb_build_object('ok', false, 'why', 'the house pets cannot be sold'); end if;
    if not owns then return jsonb_build_object('ok', false, 'why', 'not your pet'); end if;
    if not pvp_rl_hit('peto:' || pid, 600, 20) then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
    select id into other from pvp_players where lower(name) = lower(p_name) limit 1;
    if other is null then return jsonb_build_object('ok', false, 'why', 'no pirate with that name'); end if;
    other := public.pvp_main(other); if other = pid then return jsonb_build_object('ok', false, 'why', 'that is you'); end if;
    if public.pvp_is_owner(other) or exists (select 1 from pvp_owned where player_id = other and item = 'gear:parrot:' || p_pet) then return jsonb_build_object('ok', false, 'why', 'they already have that pet'); end if;
    if exists (select 1 from pvp_pet_offers where seller_id = pid and pet = p_pet and status = 'open') then return jsonb_build_object('ok', false, 'why', 'that pet is already offered'); end if;
    insert into pvp_pet_offers (seller_id, buyer_id, pet, price) values (pid, other, p_pet, least(greatest(coalesce(p_price, 0), 0), 10000000)) returning * into o;
    return jsonb_build_object('ok', true, 'id', o.id);
  end if;

  if p_op = 'cancel' then
    update pvp_pet_offers set status = 'cancelled' where id = p_offer and seller_id = pid and status = 'open';
    return jsonb_build_object('ok', found);
  end if;

  if p_op = 'respond' then
    select * into o from pvp_pet_offers where id = p_offer and buyer_id = pid for update;
    if not found or o.status <> 'open' then return jsonb_build_object('ok', false, 'why', 'that offer is gone'); end if;
    if not coalesce(p_accept, false) then update pvp_pet_offers set status = 'declined' where id = o.id; return jsonb_build_object('ok', true, 'state', 'declined'); end if;
    if o.created < now() - interval '1 day' then update pvp_pet_offers set status = 'void' where id = o.id; return jsonb_build_object('ok', false, 'why', 'that offer expired'); end if;
    perform 1 from pvp_owned where player_id = o.seller_id and item = 'gear:parrot:' || o.pet for update;
    if not found then update pvp_pet_offers set status = 'void' where id = o.id; return jsonb_build_object('ok', false, 'why', 'they no longer have that pet'); end if;
    if is_owner or exists (select 1 from pvp_owned where player_id = pid and item = 'gear:parrot:' || o.pet) then return jsonb_build_object('ok', false, 'why', 'you already have that pet'); end if;
    if o.price > 0 then
      g := pvp_pet_gold(pid, -o.price); if g is null then return jsonb_build_object('ok', false, 'why', 'not enough gold'); end if;
      if pvp_pet_gold(o.seller_id, o.price) is null then raise exception 'seller gold'; end if;
    end if;
    delete from pvp_owned where player_id = o.seller_id and item = 'gear:parrot:' || o.pet;
    insert into pvp_owned (player_id, item, source, price) values (pid, 'gear:parrot:' || o.pet, 'grant', o.price);
    select * into r from pvp_pets where player_id = o.seller_id and pet = o.pet for update;
    if found then
      delete from pvp_pets where player_id = o.seller_id and pet = o.pet;
      insert into pvp_pets (player_id, pet, name, xp) values (pid, o.pet, r.name, r.xp) on conflict (player_id, pet) do update set name = excluded.name, xp = excluded.xp, updated = now();
    end if;
    update pvp_pet_offers set status = 'done' where id = o.id;
    update pvp_pet_offers set status = 'void' where seller_id = o.seller_id and pet = o.pet and status = 'open';
    return jsonb_build_object('ok', true, 'state', 'done', 'pet', o.pet, 'gold', g, 'rev', pvp_pet_rev(pid), 'owner', false);
  end if;
  return jsonb_build_object('ok', false, 'why', 'unknown');
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_parrot_op(p_player text, p_op text, p_id uuid DEFAULT NULL::uuid, p_name text DEFAULT NULL::text, p_color text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text:=pvp_main(p_player); r pvp_parrots; x integer; cost integer; g integer; eq uuid; begin
 perform pvp_parrot_ensure(pid);
 select e.id into eq from pvp_parrot_equipped e join pvp_inv i on i.player_id=pid and i.item='par:'||e.id where e.player_id=pid;
 if p_op='list' then
  return jsonb_build_object('ok',true,'equipped',eq,'parrots',coalesce((select jsonb_agg((to_jsonb(p)-'legacy_player'-'legacy_item')||jsonb_build_object('lv',pvp_pet_lv(p.xp),'colors',pvp_parrot_unlock(p.xp)) order by p.created_at) from pvp_parrots p join pvp_inv i on i.item='par:'||p.id and i.player_id=pid),'[]'::jsonb));
 end if;
 if p_op='walk' then p_id:=eq; end if;
 -- Lock possession before metadata; a concurrent marketplace take cannot also spend the bird.
 perform 1 from pvp_inv where player_id=pid and item='par:'||p_id for update;
 if not found then return jsonb_build_object('ok',false,'why','not your parrot'); end if;
 select * into r from pvp_parrots where id=p_id for update;
 if p_op='name' then
  if p_name is not null and char_length(p_name)>16 then return jsonb_build_object('ok',false,'why','name too long'); end if;
  update pvp_parrots set name=nullif(p_name,'') where id=p_id;
 elsif p_op='treat' then
  if r.xp>=10000 then return jsonb_build_object('ok',false,'why','max level'); end if;
  cost:=250*(pvp_pet_lv(r.xp)+1)^2;
  g:=pvp_pet_gold(pid,-cost); if g is null then return jsonb_build_object('ok',false,'why','not enough gold'); end if;
  update pvp_parrots set xp=least(10000,xp+100) where id=p_id;
 elsif p_op='walk' then
  if not pvp_rl_hit('parwalk:'||pid,55,1) then return jsonb_build_object('ok',false,'why','slow down'); end if;
  update pvp_parrots set xp=least(10000,xp+1) where id=p_id;
 elsif p_op in ('color','equip') then
  if p_op='color' then
   if not coalesce(p_color=any(pvp_parrot_unlock(r.xp)),false) then return jsonb_build_object('ok',false,'why','color locked'); end if;
   update pvp_parrots set color=p_color where id=p_id; r.color:=p_color;
  end if;
  insert into pvp_parrot_equipped values(pid,p_id) on conflict(player_id) do update set id=excluded.id;
  update pvp_profiles set gear=jsonb_set(coalesce(gear,'{}'),'{parrot}',to_jsonb(r.color)),shop_rev=coalesce(shop_rev,0)+1 where id=pid;
  update pvp_dev_profiles set gear=jsonb_set(coalesce(gear,'{}'),'{parrot}',to_jsonb(r.color)),shop_rev=coalesce(shop_rev,0)+1 where id=pid;
 else return jsonb_build_object('ok',false,'why','bad operation'); end if;
 select * into r from pvp_parrots where id=p_id;
 return jsonb_build_object('ok',true,'id',p_id,'color',r.color,'xp',r.xp,'lv',pvp_pet_lv(r.xp),'gold',g,'cost',cost,'rev',pvp_pet_rev(pid),'owner',public.pvp_is_owner(pid));
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_parrot_buy(p_player text, p_req text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text:=pvp_main(p_player); bid uuid; g integer; prev pvp_purchases; cost integer:=2000; begin
 perform pg_advisory_xact_lock(hashtextextended('parrot:'||pid,0));
 if p_req !~ '^[A-Za-z0-9_-]{16,64}$' then return jsonb_build_object('ok',false,'why','bad request'); end if;
 select * into prev from pvp_purchases where req=p_req;
 if found then
  if prev.player_id<>pid or prev.item<>'gear:parrot:parrot_green' then return jsonb_build_object('ok',false,'why','bad request'); end if;
  return jsonb_build_object('ok',true,'retry',true,'gold',prev.gold_after,'rev',prev.rev,'price',0);
 end if;
 if not pvp_rl_hit('parbuy:'||pid,60,6) then return jsonb_build_object('ok',false,'why','slow down'); end if;
 perform pvp_parrot_ensure(pid);
 if public.pvp_is_owner(pid) then cost:=0; end if;
 g:=pvp_pet_gold(pid,-cost);
 if g is null then return jsonb_build_object('ok',false,'why','not enough gold'); end if;
 insert into pvp_parrots default values returning id into bid;
 perform pvp_inv_add(pid,'par:'||bid,1,'carry_grant','parrot_buy',p_req);
 insert into pvp_purchases(player_id,req,item,price,gold_before,gold_after,rev) values(pid,p_req,'gear:parrot:parrot_green',cost,g+cost,g,pvp_pet_rev(pid));
 return jsonb_build_object('ok',true,'id',bid,'gold',g,'rev',pvp_pet_rev(pid),'price',cost,'owner',public.pvp_is_owner(pid));
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_admin_pocket_give(p_owner text, p_target text, p_item text, p_qty integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare tgt text := public.pvp_main(p_target); q integer := greatest(1, least(coalesce(p_qty, 1), 99));
begin
  if not public.pvp_is_owner(p_owner) then return jsonb_build_object('ok', false, 'why', 'owner only'); end if;
  if tgt is null then return jsonb_build_object('ok', false, 'why', 'bad target'); end if;
  if p_item is null or p_item !~ '^(fish:[a-z_]{2,16}|val:[a-z_]{2,20}|wpn:(sword|musket):[a-z_]{2,16}:(common|rare|epic|legendary)|wpn:musket:[a-z_]{2,16}:(common:[2-5]|rare:([7-9]|10)|epic:1[2-5]|legendary:(1[7-9]|20))|dup:[a-z]{2,10}:[a-z0-9_]{2,24}:(common|uncommon|rare|epic|legendary)|isl:[a-z_]{2,24})$' then
    return jsonb_build_object('ok', false, 'why', 'bad item'); end if;
  if p_item like 'wpn:musket:%' and pvp_musk_lv(p_item) is null then return jsonb_build_object('ok', false, 'why', 'bad item'); end if;
  if p_item like 'wpn:%' then q := 1; end if;
  perform pvp_inv_add(tgt, p_item, q, 'gift', 'admin_give', p_owner);
  return jsonb_build_object('ok', true, 'item', p_item, 'qty', q, 'have', (select coalesce(sum(qty), 0) from pvp_inv where player_id = tgt and item = p_item));
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_admin_live(p_owner text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare result jsonb;
begin
  if not public.pvp_is_owner(p_owner) then
    return jsonb_build_object('ok', false, 'why', 'owner only');
  end if;
  with profiles as (
    select id, gold, updated_at from pvp_profiles
    union all select id, gold, updated_at from pvp_dev_profiles
  ), canonical as (
    select distinct on (pvp_main(id)) pvp_main(id) as pid, gold
    from profiles order by pvp_main(id), updated_at desc
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'net', p.net_id, 'gold', coalesce(g.gold, c.gold),
    'device', p.device, 'session_started_at', p.session_started_at,
    'seen_at', p.updated_at)), '[]'::jsonb) into result
  from pvp_admin_presence p left join canonical c on c.pid = p.pid
  left join pvp_group_saves g on g.main = p.pid
  where p.updated_at > now() - interval '45 seconds';
  return jsonb_build_object('ok', true, 'players', result);
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_admin_stats(p_owner text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare result jsonb;
begin
  if not public.pvp_is_owner(p_owner) then
    return jsonb_build_object('ok', false, 'why', 'owner only');
  end if;
  with profiles as (
    select id, gold, created_at, updated_at from pvp_profiles
    union all select id, gold, created_at, updated_at from pvp_dev_profiles
  ), canonical as (
    select distinct on (pvp_main(id)) pvp_main(id) as pid, gold
    from profiles order by pvp_main(id), updated_at desc
  ), balances as (
    select c.pid, coalesce(g.gold, c.gold)::bigint as gold from canonical c
    left join pvp_group_saves g on g.main = c.pid
    union all select g.main, g.gold::bigint from pvp_group_saves g
    where not exists (select 1 from canonical c where c.pid = g.main)
  ), first_seen as (
    select pvp_main(id) as pid, min(created_at) as first_at from profiles group by 1
  ), activity as (
    select pvp_main(id) as pid, updated_at as at from profiles
    union all select pvp_main(id), updated_at from pvp_players
    union all select main, updated_at from pvp_group_saves
  ), last_seen as (
    select pid, max(at) as at from activity group by pid
  ), recent_shop as (
    select item, count(*) as purchases, sum(price) as gold from pvp_purchases
    where created_at >= now() - interval '30 days' and item not like 'casino:%'
    group by item order by count(*) desc, item limit 8
  ), held as (
    select item, sum(qty) as quantity from pvp_inv group by item
    order by sum(qty) desc, item limit 8
  )
  select jsonb_build_object(
    'ok', true, 'at', now(), 'timezone', 'America/Indiana/Indianapolis',
    'identities', (select count(*) from first_seen),
    -- Latest timestamp proxies, NOT true DAU/WAU/MAU: no historical login log exists.
    'seen_today', (select count(*) from last_seen where at >= date_trunc('day', now() at time zone 'America/Indiana/Indianapolis') at time zone 'America/Indiana/Indianapolis'),
    'seen_7d', (select count(*) from last_seen where at >= now() - interval '7 days'),
    'seen_30d', (select count(*) from last_seen where at >= now() - interval '30 days'),
    'new_today', (select count(*) from first_seen where first_at >= date_trunc('day', now() at time zone 'America/Indiana/Indianapolis') at time zone 'America/Indiana/Indianapolis'),
    'new_7d', (select count(*) from first_seen where first_at >= now() - interval '7 days'),
    'new_30d', (select count(*) from first_seen where first_at >= now() - interval '30 days'),
    'saved_gold', (select coalesce(sum(gold),0) from balances),
    'pending_gold', (select coalesce(sum(gold),0) from pvp_inv_owner_pot),
    'kills_30d', (select count(*) from pvp_kills where created_at >= now() - interval '30 days'),
    'kills_total', (select count(*) from pvp_kills),
    'purchases_30d', (select count(*) from pvp_purchases where created_at >= now() - interval '30 days' and item not like 'casino:%'),
    'shop_gold_30d', (select coalesce(sum(price),0) from pvp_purchases where created_at >= now() - interval '30 days' and item not like 'casino:%'),
    'casino_bets_30d', (select count(*) from pvp_purchases where created_at >= now() - interval '30 days' and item like 'casino:%'),
    'casino_staked_30d', (select coalesce(sum(price),0) from pvp_purchases where created_at >= now() - interval '30 days' and item like 'casino:%'),
    'top_purchases', (select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb) from recent_shop s),
    'top_held', (select coalesce(jsonb_agg(to_jsonb(h)), '[]'::jsonb) from held h)
  ) into result;
  return result;
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_pilly_op(p_player text, p_op text, p_name text DEFAULT NULL::text, p_out boolean DEFAULT NULL::boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); is_owner boolean := public.pvp_is_owner(pid);
  owns boolean; o boolean; x integer; lv integer; cost integer; g integer; nm text; price constant integer := 5000;
begin
  select out into o from pvp_companions where player_id = pid and pet = 'pet_pilly';
  owns := found or is_owner; o := coalesce(o, is_owner);
  if p_op = 'buy' then
    if owns then return jsonb_build_object('ok', false, 'why', 'you already have Pilly'); end if;
    if not pvp_rl_hit('pillyb:' || pid, 60, 5) then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
    g := pvp_pet_gold(pid, -price); if g is null then return jsonb_build_object('ok', false, 'why', 'not enough gold', 'cost', price); end if;
    insert into pvp_companions (player_id, pet, out, price) values (pid, 'pet_pilly', true, price);
    owns := true; o := true;
  elsif p_op = 'out' then
    if not owns then return jsonb_build_object('ok', false, 'why', 'not your companion'); end if;
    o := coalesce(p_out, not o);
    insert into pvp_companions (player_id, pet, out, price) values (pid, 'pet_pilly', o, 0) on conflict (player_id, pet) do update set out = excluded.out;
  elsif p_op = 'name' then
    if not owns then return jsonb_build_object('ok', false, 'why', 'not your companion'); end if;
    if p_name is not null and char_length(p_name) > 16 then return jsonb_build_object('ok', false, 'why', 'name too long'); end if;
    insert into pvp_pets (player_id, pet, name) values (pid, 'pet_pilly', nullif(p_name, '')) on conflict (player_id, pet) do update set name = excluded.name, updated = now();
  elsif p_op = 'walk' then
    if not owns or not o then return jsonb_build_object('ok', false, 'why', 'Pilly is not out'); end if;
    if not pvp_rl_hit('pillyw:' || pid, 55, 1) then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
    insert into pvp_pets (player_id, pet, xp) values (pid, 'pet_pilly', 1) on conflict (player_id, pet) do update set xp = least(10000, pvp_pets.xp + 1), updated = now();
  elsif p_op = 'treat' then
    if not owns then return jsonb_build_object('ok', false, 'why', 'not your companion'); end if;
    if not pvp_rl_hit('pillyt:' || pid, 60, 20) then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
    select xp into x from pvp_pets where player_id = pid and pet = 'pet_pilly' for update; x := coalesce(x, 0); lv := pvp_pet_lv(x);
    if x >= 10000 then return jsonb_build_object('ok', false, 'why', 'max level'); end if;
    cost := 250 * (lv + 1) * (lv + 1);
    g := pvp_pet_gold(pid, -cost); if g is null then return jsonb_build_object('ok', false, 'why', 'not enough gold', 'cost', cost); end if;
    insert into pvp_pets (player_id, pet, xp) values (pid, 'pet_pilly', 100) on conflict (player_id, pet) do update set xp = least(10000, pvp_pets.xp + 100), updated = now();
  elsif p_op <> 'list' then return jsonb_build_object('ok', false, 'why', 'bad operation');
  end if;
  select xp, name into x, nm from pvp_pets where player_id = pid and pet = 'pet_pilly'; x := coalesce(x, 0);
  return jsonb_build_object('ok', true, 'owned', owns, 'out', owns and o, 'xp', x, 'lv', pvp_pet_lv(x), 'name', nm, 'price', price,
    'gold', g, 'cost', cost, 'rev', pvp_pet_rev(pid), 'owner', is_owner);
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_gold_gift(p_from text, p_to text, p_qty integer, p_req text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  a text := public.pvp_main(p_from); b text := public.pvp_main(p_to); prev pvp_purchases;
  q integer; ga integer; gb integer; rva integer; rvb integer;
  a_wallet boolean := a like 'wallet:%'; b_wallet boolean := b like 'wallet:%';
begin
  if not pvp_flag('gift') or not pvp_flag('gold_item') then return jsonb_build_object('ok', false, 'why', 'gifts closed'); end if;
  if b is null or b = a then return jsonb_build_object('ok', false, 'why', 'not to yourself'); end if;
  if p_req is null or char_length(p_req) < 16 or char_length(p_req) > 64 then return jsonb_build_object('ok', false, 'why', 'bad request'); end if;
  if p_qty is null or p_qty < 1 or p_qty > 10000000 then return jsonb_build_object('ok', false, 'why', 'bad qty'); end if;

  select * into prev from pvp_purchases where req = p_req;
  if found then
    if prev.player_id <> a then return jsonb_build_object('ok', false, 'why', 'bad request'); end if;
    return jsonb_build_object('ok', true, 'retry', true, 'gold', prev.gold_after, 'rev', prev.rev, 'to', b, 'item', 'val:gold', 'qty', prev.price);
  end if;

  if not exists (select 1 from pvp_players where id = b)
     and not exists (select 1 from pvp_dev_profiles where id = b)
     and not exists (select 1 from pvp_profiles where id = b)
     and not public.pvp_is_owner(b)
    then return jsonb_build_object('ok', false, 'why', 'no such pirate'); end if;

  if not pvp_rl_hit('ggift:' || a, 60, 6) or not pvp_rl_hit('ggiftd:' || a, 86400, 100) then
    return jsonb_build_object('ok', false, 'why', 'slow down'); end if;

  -- Lock sender then recipient (id order avoids deadlocks when both gift)
  if a < b then
    if a_wallet then select gold, shop_rev into ga, rva from pvp_profiles where id = a for update;
    else select gold, shop_rev into ga, rva from pvp_dev_profiles where id = a for update; end if;
    if b_wallet then select gold, shop_rev into gb, rvb from pvp_profiles where id = b for update;
    else
      insert into pvp_dev_profiles (id) values (b) on conflict do nothing;
      select gold, shop_rev into gb, rvb from pvp_dev_profiles where id = b for update;
    end if;
  else
    if b_wallet then select gold, shop_rev into gb, rvb from pvp_profiles where id = b for update;
    else
      insert into pvp_dev_profiles (id) values (b) on conflict do nothing;
      select gold, shop_rev into gb, rvb from pvp_dev_profiles where id = b for update;
    end if;
    if a_wallet then select gold, shop_rev into ga, rva from pvp_profiles where id = a for update;
    else select gold, shop_rev into ga, rva from pvp_dev_profiles where id = a for update; end if;
  end if;

  if ga is null then return jsonb_build_object('ok', false, 'why', 'no save yet'); end if;
  if b_wallet and gb is null then return jsonb_build_object('ok', false, 'why', 'no such pirate'); end if;
  if gb is null then gb := 0; rvb := 0; end if;
  q := least(p_qty, ga, greatest(0, 10000000 - gb));
  if q < 1 then
    if ga < 1 then return jsonb_build_object('ok', false, 'why', 'not enough gold', 'gold', ga); end if;
    return jsonb_build_object('ok', false, 'why', 'their gold full'); end if;

  rva := coalesce(rva, 0) + 1; rvb := coalesce(rvb, 0) + 1;
  if a_wallet then update pvp_profiles set gold = ga - q, shop_rev = rva where id = a;
  else update pvp_dev_profiles set gold = ga - q, shop_rev = rva where id = a; end if;
  if b_wallet then update pvp_profiles set gold = gb + q, shop_rev = rvb where id = b;
  else update pvp_dev_profiles set gold = gb + q, shop_rev = rvb where id = b; end if;

  insert into pvp_purchases (player_id, req, item, price, gold_before, gold_after, rev)
    values (a, p_req, 'gold_gift:' || b, q, ga, ga - q, rva);
  insert into pvp_inv_log (player_id, item, delta, source, why, ref, gold)
    values (a, 'val:gold', -q, 'gold', 'gift_out', b, -q),
           (b, 'val:gold', q, 'gold', 'gift_in', a, q);

  return jsonb_build_object('ok', true, 'to', b, 'item', 'val:gold', 'qty', q,
    'gold', ga - q, 'rev', rva, 'their_gold', gb + q);
end $function$;

commit;
