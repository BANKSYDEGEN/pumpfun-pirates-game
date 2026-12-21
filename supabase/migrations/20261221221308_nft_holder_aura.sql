-- NFT cosmetics use the existing short-lived signed-account Harbor presence row.
-- Adds nullable cache fields only; no player, economy, privilege or existing row changes.
begin;
alter table public.pvp_admin_presence
  add column nft_aura_wallet text check (nft_aura_wallet is null or nft_aura_wallet ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  add column nft_aura_holder boolean,
  add column nft_aura_until timestamptz;
commit;
