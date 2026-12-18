-- [syncfix] BANKSY t3079s11130: server-side gold CREDITS bump shop_rev, so a stale device save (older rev) sent on refresh
-- can no longer overwrite them (dev_sync / save keep the server gold when the client's rev is older and its gold is lower).
begin;

create or replace function public.pvp_inv_gold(p_pid text, p_delta bigint) returns boolean language plpgsql security definer set search_path = public as $$
declare n integer; bump integer := case when p_delta > 0 then 1 else 0 end; -- [syncfix] a credit bumps the rev
begin
  if p_delta = 0 then return true; end if;
  if p_pid = pvp_inv_owner() then
    insert into pvp_inv_owner_pot (player_id, gold) values (p_pid, p_delta) on conflict (player_id) do update set gold = pvp_inv_owner_pot.gold + p_delta, updated_at = now(); return true; end if;
  if p_pid like 'wallet:%' then update pvp_profiles set gold = least(10000000, gold + p_delta), shop_rev = coalesce(shop_rev, 0) + bump where id = p_pid and gold + p_delta >= 0;
  else update pvp_dev_profiles set gold = least(10000000, gold + p_delta), shop_rev = coalesce(shop_rev, 0) + bump where id = p_pid and gold + p_delta >= 0; end if;
  get diagnostics n = row_count; return n = 1;
end $$;

create or replace function public.pvp_inv_sell(p_player text, p_item text, p_qty integer, p_shop text, p_mult numeric default 1.0)
returns jsonb language plpgsql security definer set search_path = public as $$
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
end $$;

CREATE OR REPLACE FUNCTION public.pvp_isl_move(p_player text, p_delta integer, p_req text, p_kind text, p_ref text DEFAULT NULL::text, p_cap integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); g integer; rv integer := 0; rp jsonb; used integer;
  is_wallet boolean := pid like 'wallet:%'; is_owner boolean := pid = public.pvp_inv_owner();
  d integer := greatest(-10000000, least(10000000, coalesce(p_delta, 0)));
begin
  if p_req is null or char_length(p_req) not between 8 and 80 or p_kind is null then return jsonb_build_object('ok', false, 'why', 'bad request'); end if;
  perform public.pvp_isl_lock(pid);                                   -- [review fix 2] lock first, then replay / cap / balance
  rp := public.pvp_isl_replay(pid, p_req, p_kind, p_ref, d);          -- [review fix 1] same pirate + kind + ref + delta, else rejected
  if rp is not null then return rp; end if;
  if d > 0 and p_cap is not null then
    select coalesce(sum(delta), 0) into used from pvp_isl_ledger where player_id = pid and kind = p_kind and day = pvp_isl_today() and delta > 0;
    if used + d > p_cap then return jsonb_build_object('ok', false, 'why', 'daily cap', 'cap', p_cap, 'used', used); end if;
  end if;
  begin   -- [review fix 2] a unique one-time row that already exists rolls this whole move back (savepoint), never a double pay
  if is_owner then
    insert into pvp_group_saves (main) values (pid) on conflict (main) do nothing;
    select gold into g from pvp_group_saves where main = pid for update;
    g := coalesce(g, 0);
    if g + d < 0 then return jsonb_build_object('ok', false, 'why', 'not enough gold', 'gold', g, 'owner', true); end if;
    g := least(10000000, g + d);
    update pvp_group_saves set gold = g, updated_at = now() where main = pid;
    perform pvp_isl_save_sync(pid, g);
  else
    if is_wallet then select gold, shop_rev into g, rv from pvp_profiles where id = pid for update;
    else select gold, shop_rev into g, rv from pvp_dev_profiles where id = pid for update; end if;
    if not found then return jsonb_build_object('ok', false, 'why', 'no save yet'); end if;
    g := coalesce(g, 0); rv := coalesce(rv, 0);
    if g + d < 0 then return jsonb_build_object('ok', false, 'why', 'not enough gold', 'gold', g, 'owner', false); end if;
    g := least(10000000, g + d);
    rv := rv + 1;   -- [syncfix] a credit bumps the shop rev too (was: only a debit), so a stale save can't overwrite it   -- a debit bumps the shop rev (pvp_casino_debit); the reply's rev re-bases the next save
    if is_wallet then update pvp_profiles set gold = g, shop_rev = rv where id = pid;
    else update pvp_dev_profiles set gold = g, shop_rev = rv where id = pid; end if;
  end if;
  insert into pvp_isl_ledger (player_id, req, kind, ref, delta, gold_after, rev) values (pid, p_req, p_kind, p_ref, d, g, rv);
  exception when unique_violation then return jsonb_build_object('ok', false, 'why', 'already paid');
  end;
  return jsonb_build_object('ok', true, 'gold', g, 'delta', d, 'rev', rv, 'owner', is_owner);
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_waves_claim(p_player text, p_run text, p_score integer, p_wave integer, p_sunk integer, p_elapsed integer, p_base integer, p_gold integer, p_holder boolean, p_day_cap integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); r pvp_waves_runs; today integer; g integer := p_gold;
begin
  select * into r from pvp_waves_runs where run_id = p_run for update;
  if not found or r.player_id <> pid then return jsonb_build_object('ok', false, 'why', 'unknown run'); end if;
  if exists (select 1 from pvp_waves_payouts where run_id = p_run) then return jsonb_build_object('ok', false, 'why', 'already paid'); end if;
  select coalesce(sum(base_gold), 0) into today from pvp_waves_payouts where player_id = pid and created_at > now() - interval '24 hours';
  if today >= p_day_cap then return jsonb_build_object('ok', false, 'why', 'daily waves gold cap reached'); end if;
  if today + p_base > p_day_cap then g := round(g::numeric * (p_day_cap - today) / greatest(1, p_base)); p_base := p_day_cap - today; end if;
  insert into pvp_waves_payouts (run_id, player_id, score, wave, sunk, elapsed_s, base_gold, gold, holder) values (p_run, pid, p_score, p_wave, p_sunk, p_elapsed, p_base, g, p_holder);
  if pid like 'wallet:%' then update pvp_profiles set gold = least(10000000, gold + g), shop_rev = coalesce(shop_rev, 0) + 1 where id = pid; -- [syncfix]
  elsif pid <> 'dev:e191a32e15abea4f14355121' then update pvp_dev_profiles set gold = least(10000000, gold + g), shop_rev = coalesce(shop_rev, 0) + 1 where id = pid; end if; -- [syncfix]
  return jsonb_build_object('ok', true, 'gold', g, 'base', p_base, 'today', today + p_base);
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_holder_claim(p_wallet text, p_gold integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d date := (now() at time zone 'America/Indiana/Indianapolis')::date; g bigint; pid text;
begin
  insert into pvp_holder_claims (wallet, day, gold) values (p_wallet, d, p_gold) on conflict do nothing;
  if not found then return jsonb_build_object('ok', false, 'day', d, 'why', 'already claimed today'); end if;
  select id into pid from pvp_players where wallet = p_wallet and id like 'dev:%' limit 1;
  if pid is not null then
    insert into pvp_dev_profiles (id) values (pid) on conflict (id) do nothing;
    update pvp_dev_profiles set gold = least(10000000, gold + p_gold), shop_rev = coalesce(shop_rev, 0) + 1 where id = pid returning gold into g; -- [syncfix]
  else
    update pvp_profiles set gold = gold + p_gold, shop_rev = coalesce(shop_rev, 0) + 1 where id = 'wallet:' || p_wallet returning gold into g; -- [syncfix]
  end if;
  return jsonb_build_object('ok', true, 'day', d, 'gold', g);
end $function$;

CREATE OR REPLACE FUNCTION public.pvp_map_dig(p_player text, p_map uuid, p_spot text, p_holder boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); m pvp_maps; last timestamptz; today integer; base integer; g integer;
begin
  select * into m from pvp_maps where id = p_map for update;
  if not found or m.player_id <> pid then return jsonb_build_object('ok', false, 'why', 'not your map'); end if;
  if m.dug_at is not null then return jsonb_build_object('ok', false, 'why', 'already dug'); end if;
  if m.spot <> p_spot then return jsonb_build_object('ok', false, 'why', 'wrong spot'); end if;
  if m.created_at > now() - interval '30 seconds' then return jsonb_build_object('ok', false, 'why', 'too soon'); end if;
  select max(dug_at), count(*) filter (where dug_at > now() - interval '24 hours') into last, today from pvp_maps where player_id = pid and dug_at is not null;
  if last is not null and last > now() - interval '20 seconds' then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
  if today >= 25 then return jsonb_build_object('ok', false, 'why', 'daily dig limit'); end if;
  base := case m.tier when 'common' then 600 + pvp_map_roll('gold:' || m.id) * 601 / 1000
                      when 'rare' then 5000 + pvp_map_roll('gold:' || m.id) * 3001 / 1000
                      else 15000 + pvp_map_roll('gold:' || m.id) * 10001 / 1000 end;
  g := case when p_holder then base * 2 else base end;
  update pvp_maps set dug_at = now(), gold = g, holder = p_holder where id = m.id;
  if pid like 'wallet:%' then update pvp_profiles set gold = least(10000000, gold + g), shop_rev = coalesce(shop_rev, 0) + 1 where id = pid; -- [syncfix]
  elsif pid <> 'dev:e191a32e15abea4f14355121' then update pvp_dev_profiles set gold = least(10000000, gold + g), shop_rev = coalesce(shop_rev, 0) + 1 where id = pid; end if; -- [syncfix]
  return jsonb_build_object('ok', true, 'gold', g, 'base', base, 'tier', m.tier);
end $function$;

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
      if pid like 'wallet:%' then update pvp_profiles set gold = least(10000000, gold + dg), shop_rev = coalesce(shop_rev, 0) + 1 where id = pid; -- [syncfix]
      else update pvp_dev_profiles set gold = least(10000000, gold + dg), shop_rev = coalesce(shop_rev, 0) + 1 where id = pid; end if; -- [syncfix]
    end if;
  end if;
  insert into pvp_map_loot (map_id, player_id, item, crew, dup, dup_gold) values (p_map, pid, p_item, coalesce(p_crew, false), n = 0, dg)
    on conflict (map_id) do nothing;
  return r || jsonb_build_object('item', p_item, 'crew', coalesce(p_crew, false), 'dup', n = 0, 'dup_gold', dg,
                                 'dig_gold', (r->>'gold')::integer, 'gold', (r->>'gold')::integer + dg);
end $function$;

commit;
