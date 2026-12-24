-- Explicit rollback authorization required. Revert Group B Edge first
-- (depends on auth helper), then Group A dispatch. Preserve actual credits,
-- inventory/parrot XP, receipts and audit.
begin;
revoke execute on function public.pvp_admin_self_booty(text,text,uuid,integer) from service_role;
revoke execute on function public.pvp_admin_parrot_upgrade(text,text,text,uuid,text,integer) from service_role;
revoke execute on function public.pvp_admin_weapon_upgrade(text,text,text,text,text) from service_role;
revoke execute on function public.pvp_admin_owner_auth_v1(text,text,text) from service_role;
notify pgrst,'reload schema';
commit;
