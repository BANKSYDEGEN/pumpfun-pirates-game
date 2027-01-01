-- Cosmetic preference only. No XP, economy, inventory or prestige writes.
create schema pfp_level_aura;
revoke all on schema pfp_level_aura from public,anon,authenticated,service_role;
create table pfp_level_aura.preference(
 player_id text primary key, level integer not null check(level between 50 and 238150 and level%50=0),
 updated_at timestamptz not null default now()
);
create table pfp_level_aura.owner_visibility(
 seat text primary key references public.pvp_harbor_seats(seat) on delete cascade,
 epoch uuid not null,visible boolean not null,updated_at timestamptz not null default now()
);
alter table pfp_level_aura.preference enable row level security;
alter table pfp_level_aura.owner_visibility enable row level security;
revoke all on all tables in schema pfp_level_aura from public,anon,authenticated,service_role;

-- A threshold at every 50th level matches the continuous XP curve exactly.
-- For n=L-1, sum unrounded quadratic costs; the 25-term correction sums to 0
-- and n%25=24 for every milestone, whose correction prefix is exactly +7.
-- Numeric arithmetic avoids bigint overflow; transport caps at JS safe XP.
create function pfp_level_aura.through(p_xp bigint)
 returns integer language plpgsql immutable set search_path=pg_catalog as $$
declare lo int:=0; hi int:=4763; mid int; n numeric; xp numeric:=least(9007199254740991::numeric,greatest(0::numeric,coalesce(p_xp,0)::numeric));
begin
 while lo<hi loop
  mid:=(lo+hi+1)/2; n:=mid*50-1;
  if (100*n+45*n*(n-1)/2+n*(n-1)*(2*n-1)/3+7)<=xp then lo:=mid;else hi:=mid-1;end if;
 end loop;
 return lo*50;
end $$;
revoke all on function pfp_level_aura.through(bigint) from public,anon,authenticated,service_role;

create function public.pvp_level_aura_pref_v1(p_raw text,p_pid text,p_proof text,p_set integer default null)
 returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare unlocked int; selected int;
begin
 if p_pid is null or pfp_materials_v1.canonical(p_raw,p_pid,p_proof) is distinct from p_pid then
  return jsonb_build_object('ok',false,'why','identity');
 end if;
 select pfp_level_aura.through(greatest(lifetime_xp,cycle_xp)) into unlocked
 from public.player_progress where player_id=p_pid;
 unlocked:=coalesce(unlocked,0);
 if p_set is not null then
  if p_set<0 or p_set%50<>0 or p_set>unlocked then return jsonb_build_object('ok',false,'why','locked');end if;
  perform pg_advisory_xact_lock(hashtextextended('pfp-level-aura:'||p_pid,0));
  if p_set=0 then delete from pfp_level_aura.preference where player_id=p_pid;
  else insert into pfp_level_aura.preference(player_id,level) values(p_pid,p_set)
   on conflict(player_id) do update set level=excluded.level,updated_at=now();
  end if;
 end if;
 select level into selected from pfp_level_aura.preference where player_id=p_pid;
 -- A canonical relink or migration can make a historic preference ineligible.
 -- Never advertise a selected milestone beyond the current canonical proof.
 if selected is null or selected>unlocked then selected:=0;end if;
 return jsonb_build_object('ok',true,'protocol','level_aura_v1','progressionMode','continuous','through',unlocked,'selection',selected);
end $$;
revoke all on function public.pvp_level_aura_pref_v1(text,text,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.pvp_level_aura_pref_v1(text,text,text,integer) to service_role;

-- A peer's glow is projected from its admitted seat and canonical stored XP;
-- only same copy/epoch/prefix. No client-declared appearance, XP, owner bit,
-- canonical IDs or wallet addresses are sent to another player.
create function public.pvp_level_aura_peers_v1(p_raw text,p_pid text,p_proof text,p_net text,p_peers text[],p_show boolean)
 returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare me record; result jsonb; owner_pid text:=public.pvp_inv_owner();
begin
 if p_pid is null or pfp_materials_v1.canonical(p_raw,p_pid,p_proof) is distinct from p_pid
 or p_net is null or p_net !~ '^[a-z0-9]{6,20}$' or cardinality(coalesce(p_peers,array[]::text[]))>8 or p_show is null then
  return '{}'::jsonb;
 end if;
 select f.seat,f.copy,f.epoch,h.prefix,f.pid into me
 from public.pvp_fleet_admitted f join public.pvp_harbor_seats h on h.seat=f.seat
 where f.net=p_net and public.pvp_main(f.pid)=p_pid and f.copy=h.copy and h.fleet_protocol=1
 and h.state='play' and h.seen>=now()-interval '20 seconds';
 if not found then return '{}'::jsonb; end if;
 if p_pid=owner_pid then
  insert into pfp_level_aura.owner_visibility(seat,epoch,visible) values(me.seat,me.epoch,p_show)
  on conflict(seat) do update set epoch=excluded.epoch,visible=excluded.visible,updated_at=now();
 end if;
 with eligible as (
  select f.net,pfp_level_aura.through(greatest(p.lifetime_xp,p.cycle_xp)) as unlocked,coalesce(a.level,0) as selected
  from public.pvp_fleet_admitted f
  join public.pvp_harbor_seats h on h.seat=f.seat and h.copy=f.copy
  join public.player_progress p on p.player_id=public.pvp_main(f.pid)
  left join pfp_level_aura.preference a on a.player_id=p.player_id
  left join pfp_level_aura.owner_visibility v on v.seat=f.seat and v.epoch=f.epoch
  where f.net=any(coalesce(p_peers,array[]::text[])) and f.net<>p_net
  and f.copy=me.copy and f.epoch=me.epoch and h.prefix=me.prefix and h.state='play'
  and h.fleet_protocol=1 and h.seen>=now()-interval '20 seconds'
  and (p.player_id<>owner_pid or (v.visible and v.updated_at>=now()-interval '45 seconds'))
 )
 select coalesce(jsonb_object_agg(net,jsonb_build_object('milestone',case when selected between 50 and unlocked then selected else unlocked end,
  'explicit',selected between 50 and unlocked,'ttl',45000)),'{}'::jsonb) into result
 from eligible where unlocked>=50;
 return result;
end $$;
revoke all on function public.pvp_level_aura_peers_v1(text,text,text,text,text[],boolean) from public,anon,authenticated,service_role;
grant execute on function public.pvp_level_aura_peers_v1(text,text,text,text,text[],boolean) to service_role;
