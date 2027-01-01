-- Retire every historical Prestige reset entry point before rolling out
-- uncapped levels. This is reversible DDL only: no player row, XP event,
-- ownership, Booty, ship, quest, inventory or cosmetics records are changed.
begin;
create or replace function public.pvp_prestige_do(
 p_player text,p_store text,p_store_id text,p_max jsonb,p_from integer,p_force boolean default false
) returns jsonb language sql security definer set search_path=pg_catalog
as $$ select jsonb_build_object('ok',false,'why','prestige_retired') $$;
create or replace function public.pvp_player_prestige(p_player text,p_expected_revision bigint)
returns jsonb language sql security definer set search_path=pg_catalog
as $$ select jsonb_build_object('ok',false,'why','prestige_retired') $$;
create or replace function public.pvp_campaign_prestige(p_player text,p_store text,p_expected_revision bigint)
returns jsonb language sql security definer set search_path=pg_catalog
as $$ select jsonb_build_object('ok',false,'why','prestige_retired') $$;
revoke all on function public.pvp_prestige_do(text,text,text,jsonb,integer,boolean) from public,anon,authenticated;
revoke all on function public.pvp_player_prestige(text,bigint) from public,anon,authenticated;
revoke all on function public.pvp_campaign_prestige(text,text,bigint) from public,anon,authenticated;
grant execute on function public.pvp_prestige_do(text,text,text,jsonb,integer,boolean) to service_role;
grant execute on function public.pvp_player_prestige(text,bigint) to service_role;
grant execute on function public.pvp_campaign_prestige(text,text,bigint) to service_role;
commit;
