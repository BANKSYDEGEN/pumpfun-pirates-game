-- [starter-wpn] BANKSY t407u (Nov 29): "Also give players a basic starter sword and gun."
-- LOCAL ONLY, NOT APPLIED. Needs BANKSY's OK before `supabase db push` (and the matching inventory.ts inv_state call before an edge deploy).
--
-- pvp_inv_starter(p_player): ONCE per main pirate (pvp_inv_once 'starter_wpn_v1') puts a RUSTY CUTLASS + RUSTY FLINTLOCK in the bag
-- (wpn:sword:rusty:common / wpn:musket:rusty:common) and, only if that EQUIPPED slot is empty and you own nothing better for it,
-- equips them so they show on the body (js/inventory/ui.js restores equipped -> carried after inv_state).
--   * never grants a copy you already hold (any source), never touches an equipped weapon, never replaces a store / found weapon
--     (an owned gear:<slot>:<not rusty> or any other wpn:<slot>:* in the bag = no auto-equip for that slot; the copy still lands)
--   * source 'carry_buy' on purpose: the 036 inventory already treats carry_buy as NOT tradeable (pvp_inv_take refuses it: no sell for the
--     500g common price, no market, no salvage; a gift keeps it carry_buy, 049). A new 'starter' source would be tradeable everywhere
--     pvp_inv_take is used, so fresh alts could farm 2 x 500g. The audit log row says why = 'starter' / ref = 'starter_wpn_v1'.
--   * kill switch: pvp_flags 'starter_wpn' (seeded ON here; set on_ = false to stop new grants). Not owner-only, not 'kit'.
-- Called from inv_state next to pvp_inv_carry (supabase/functions/pvp/inventory.ts, fails soft if this file was not run yet).
begin;

insert into public.pvp_flags (k, on_, note) values ('starter_wpn', true, 'starter rusty cutlass + flintlock, once per pirate (20261129190000)')
  on conflict (k) do nothing;

create or replace function public.pvp_inv_starter(p_player text) returns jsonb language plpgsql security definer set search_path = public as $$
declare pid text := public.pvp_main(p_player); n integer; v_slot text; v_key text; granted text[] := '{}'; equipped text[] := '{}';
begin
  if pid is null or not pvp_flag('starter_wpn') then return jsonb_build_object('ok', true, 'granted', false); end if;
  insert into pvp_inv_once (player_id, k) values (pid, 'starter_wpn_v1') on conflict do nothing; get diagnostics n = row_count;
  if n = 0 then return jsonb_build_object('ok', true, 'granted', false); end if;   -- once per pirate, ever
  foreach v_slot in array array['sword', 'musket'] loop
    v_key := 'wpn:' || v_slot || ':rusty:common';
    if not exists (select 1 from pvp_inv where player_id = pid and item = v_key) then
      perform pvp_inv_add(pid, v_key, 1, 'carry_buy', 'starter', 'starter_wpn_v1'); granted := granted || v_key;
    end if;
    if not exists (select 1 from pvp_inv_equip e where e.player_id = pid and e.slot = v_slot)
       and not exists (select 1 from pvp_owned o where o.player_id = pid and o.item ~ ('^gear:' || v_slot || ':') and split_part(o.item, ':', 3) <> 'rusty')
       and not exists (select 1 from pvp_inv i where i.player_id = pid and i.item like 'wpn:' || v_slot || ':%' and i.item <> v_key) then
      insert into pvp_inv_equip (player_id, slot, item) values (pid, v_slot, v_key) on conflict (player_id, slot) do nothing;   -- empty slot only
      get diagnostics n = row_count; if n = 1 then equipped := equipped || v_key; end if;
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'granted', true, 'items', to_jsonb(granted), 'equipped', to_jsonb(equipped));
end $$;

revoke all on function public.pvp_inv_starter(text) from public, anon, authenticated;
commit;
