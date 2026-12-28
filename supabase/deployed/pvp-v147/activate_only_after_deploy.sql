-- Run only after exact combined Edge deployment, compatible Pages deployment, read-only schema and privilege validation.
update public.pvp_flags set on_=true where k='voyage_starter_reward_v1';
