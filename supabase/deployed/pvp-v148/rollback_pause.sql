-- Preserve committed receipts and inventory, stop new paid orders.
update pfp_gunsmith_v2.mode set mode='paused' where singleton;
