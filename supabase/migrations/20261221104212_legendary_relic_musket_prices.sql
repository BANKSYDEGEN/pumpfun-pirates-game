-- Distinct legendary map relic keys. The previous four ordinary musket models
-- and all their upgrade levels/ownership remain unchanged. Existing item and
-- gun-instance checks permit these bases; pvp_musk_key and pvp_inv_musk_level
-- retain the base through level 17–20. Price rows enable the existing map
-- receipt transaction and Trader sale, with no added shop purchase SKU.
insert into public.pvp_inv_prices (item, shop, price)
  select pvp_musk_key(b, lv), 'antiques', 5000
  from unnest(array['relic_navy','relic_blunder','relic_dragoon','relic_bone']) b, generate_series(16,20) lv
  on conflict (item,shop) do nothing;
