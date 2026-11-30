-- BANKSY: pvp_claim_loot_atomic (066) adds claimed loot with source 'loot', but pvp_inv_source_check
-- (055) never allowed 'loot', so EVERY bag claim raised 23514 and the edge replied
-- "Loot unavailable — try again shortly". Allow 'loot' (tradeable, like 'find'). Back up before applying.
begin;
alter table public.pvp_inv drop constraint pvp_inv_source_check;
alter table public.pvp_inv add constraint pvp_inv_source_check check (source = any (array['fish','chest','find','gift','market','kit','carry_buy','carry_grant','house','isl','loot']));
commit;
