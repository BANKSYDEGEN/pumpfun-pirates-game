-- Non-destructive: preserve every paid reward and original starter receipt.
update public.pvp_flags set on_=false where k='voyage_starter_reward_v1';
