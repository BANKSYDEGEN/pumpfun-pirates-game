-- Apply only after exact compatible deployment is verified.
update pfp_gunsmith_v2.mode set mode='active' where singleton and mode='off';
