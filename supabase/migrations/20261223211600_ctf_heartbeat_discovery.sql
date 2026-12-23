-- Exact v4 service-only Harbor beat replacement; no new privileges, endpoints,
-- tables, flags or player data. Signal is one boolean in existing response.
-- Generate the migration filename using supabase migration new before deployment.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
do $$begin
 if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.pvp_fleet_beat_v4(text,text,text,text,text,text,integer)')) is distinct from 'bb050193a0501605ba4c2e06de44b8d1' then
  raise exception 'CTF discovery requires exact v4 heartbeat baseline';end if;
 if has_function_privilege('anon','public.pvp_fleet_beat_v4(text,text,text,text,text,text,integer)','EXECUTE')
   or has_function_privilege('authenticated','public.pvp_fleet_beat_v4(text,text,text,text,text,text,integer)','EXECUTE')
   or not has_function_privilege('service_role','public.pvp_fleet_beat_v4(text,text,text,text,text,text,integer)','EXECUTE') then
  raise exception 'CTF discovery expected service-only heartbeat';end if;
end$$;
create or replace function public.pvp_fleet_beat_v4(
 p_pid text,p_net text,p_seat text,p_prefix text,p_op text,p_name text,p_want_copy integer
) returns jsonb language plpgsql security definer set search_path=public as $$
declare a jsonb; rec public.pvp_fleet_admitted; c int; e uuid; old_copy int; pref text:=p_prefix;
begin
 if pref !~ '^pfp-harbor(-[a-z0-9]{2,12})?$' or pref is null or p_pid is null or p_net is null or p_net !~ '^[a-z0-9]{6,20}$' or p_seat is null or p_seat not like p_net||'%' or length(p_seat) not between length(p_net)+4 and 40 or p_op is null or p_op not in ('beat','leave') then
  return jsonb_build_object('state','error','why','identity');
 end if;
 perform pg_advisory_xact_lock(hashtextextended('fleet_seat:'||p_seat,0));
 perform pg_advisory_xact_lock(hashtextextended('fleet_net:'||p_net,0));
 if not public.pvp_rl_hit('fleet:'||p_pid,60,60) then return jsonb_build_object('state','error','why','rate'); end if;
 if exists(select 1 from public.pvp_harbor_seats h where h.seat=p_seat and (h.prefix<>pref or h.fleet_protocol<>1)) then
  return jsonb_build_object('state','error','why','legacy seat');
 end if;
 select * into rec from public.pvp_fleet_admitted f where f.seat=p_seat;
 if found and (rec.pid<>p_pid or rec.net<>p_net) then return jsonb_build_object('state','error','why','identity'); end if;
 if exists(select 1 from public.pvp_fleet_admitted f join public.pvp_harbor_seats h using(seat) where f.net=p_net and f.seat<>p_seat and h.seen>=now()-interval '20 seconds') then
  return jsonb_build_object('state','error','why','network id in use');
 end if;
 -- Existing legacy core can move seats for budget overflow; rec.copy is the
 -- last confirmed copy and is never silently trusted after such a move.
 if p_op='leave' then
  if rec.seat is not null then perform public.pvp_harbor_core_protocol(p_seat,pref,'leave',p_name,8,null,1); end if;
  return jsonb_build_object('state','left');
 end if;
 perform pg_advisory_xact_lock(hashtext('pvp_harbor_budget'));
 perform pg_advisory_xact_lock(hashtext('pvp_harbor:'||pref));
 delete from public.pvp_harbor_seats where fleet_protocol=1 and seen<now()-interval '20 seconds';
 select * into rec from public.pvp_fleet_admitted f where f.seat=p_seat;
 if rec.seat is null and not public.pvp_flag('fleet_admit_new') then return jsonb_build_object('state','error','why','fleet admission draining');end if;
 a:=public.pvp_harbor_core_protocol(p_seat,pref,'beat',p_name,8,p_want_copy,1);
 if a->>'state'<>'play' then return a; end if;
 c:=(a->>'copy')::integer;
 -- Every admitted occupant in this copy must belong to a single generation.
 -- Reuse only a generation of an actual fresh compatible occupant; if the
 -- prior room drained, no fresh occupant exists and epoch is rotated.
 select f.epoch into e from public.pvp_fleet_admitted f join public.pvp_harbor_seats h using(seat)
  where h.prefix=pref and h.fleet_protocol=1 and h.copy=c and f.copy=c and h.seen>=now()-interval '20 seconds'
  order by h.joined limit 1;
 e:=coalesce(e,gen_random_uuid());
 insert into public.pvp_fleet_room_caps(epoch,topic) values(e,'pfp-fleet-cap-'||replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','')) on conflict(epoch) do nothing;
 -- Per generation only; old drained capability cannot be reused.
 if random()<0.01 then delete from public.pvp_fleet_room_caps c where c.created_at<now()-interval '1 hour'
 and not exists(select 1 from public.pvp_fleet_admitted a where a.epoch=c.epoch);end if;
 if exists(select 1 from public.pvp_fleet_admitted f join public.pvp_harbor_seats h using(seat)
  where h.prefix=pref and h.fleet_protocol=1 and h.copy=c and f.copy=c and h.seen>=now()-interval '20 seconds' and f.epoch<>e) then
  raise exception 'mixed fleet generation';
 end if;
 insert into public.pvp_fleet_admitted values(p_seat,p_pid,p_net,c,e)
 on conflict(seat) do update set copy=excluded.copy,epoch=excluded.epoch;
 return a||jsonb_build_object('fleet_admission',jsonb_build_object('protocol',1,'copy',c,'epoch',e,'admission_locked_until_empty',true,'requires_all_clients',true,'legacy_spectators_excluded',true,'prefix',pref),
  'ctf_live', public.pvp_flag('island_gold') and exists(
    select 1 from public.pvp_ctf_matches m
    where m.room=pref||':'||c||':f'||replace(e::text,'-','') and m.phase='live'
      and exists(select 1 from public.pvp_ctf_members cm where cm.match_id=m.id and cm.seen_at>=now()-interval '50 seconds')
  ));
end
$$;
revoke all on function public.pvp_fleet_beat_v4(text,text,text,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.pvp_fleet_beat_v4(text,text,text,text,text,text,integer) to service_role;
commit;
