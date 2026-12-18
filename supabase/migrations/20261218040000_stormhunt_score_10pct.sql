-- PUMPFUN PIRATES: Storm Hunt pays 10% of the run's SCORE (BANKSY t3064u-t3065u, approved t3073s11105:
-- "keeping 2x holder and pet Gold Find bonuses on top of 10%"). Was 100 Booty per wave (cap 6,000 / run, 30,000 / day).
-- Only widens the per-run limits on pvp_waves_payouts. No gold, score, leaderboard, player or payout row is changed.
-- base_gold = floor(score * 0.10) <= 100,000 (score ceiling 1,000,000); gold = base x2 holder/owner x pet Gold Find (<= 1.1) <= 220,000.
begin;
alter table public.pvp_waves_payouts drop constraint if exists pvp_waves_payouts_base_gold_check;
alter table public.pvp_waves_payouts drop constraint if exists pvp_waves_payouts_gold_check;
alter table public.pvp_waves_payouts add constraint pvp_waves_payouts_base_gold_check check (base_gold between 0 and 100000);
alter table public.pvp_waves_payouts add constraint pvp_waves_payouts_gold_check check (gold between 0 and 250000);
commit;
-- public.pvp_waves_claim is unchanged: its only cap is the daily cap driven by p_day_cap, and the edge function now passes
-- p_day_cap = 100000000 (effectively no daily cap). Its one-payout-per-run guard ("already paid") stays.
