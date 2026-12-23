-- Production candidate: guarded, atomic, default-off public capability cohort. No KOTH/kill rewrite.
begin;
set local lock_timeout='2s';
set local statement_timeout='12s';
-- Reject a concurrent release or active player admission rather than force
-- an occupied room/match off the old protocol.
lock table public.pvp_harbor_seats,public.pvp_ctf_matches,public.pvp_ctf_members in share row exclusive mode;
do $$begin
 if exists(select 1 from public.pvp_harbor_seats where seen>=now()-interval '20 seconds') then raise exception 'fleet rollout requires no active Harbor seats';end if;
 if exists(select 1 from public.pvp_ctf_members where seen_at>=now()-interval '45 seconds') then raise exception 'fleet rollout requires no active CTF members';end if;
 if exists(select 1 from information_schema.columns where table_schema='public' and table_name='pvp_harbor_seats' and column_name='fleet_protocol')
 or to_regclass('public.pvp_fleet_admitted') is not null or to_regclass('public.pvp_fleet_room_caps') is not null
 or exists(select 1 from public.pvp_flags where k in ('fleet_capability_public','fleet_admit_new','fleet_private','fleet_ledger')) then
  raise exception 'fleet rollout expected untouched pre-migration schema';end if;
 if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.pvp_harbor(text,text,text,text,integer,integer)')) is distinct from '03a0849afe5b3a17048784e865ca00af' then raise exception 'fleet baseline changed: pvp_harbor';end if;
 if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.pvp_harbor_core(text,text,text,text,integer,integer)')) is distinct from '5ce0d0dd5353aa45e225d904c68c2b19' then raise exception 'fleet baseline changed: pvp_harbor_core';end if;
 if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.pvp_harbor_view(text,text,text,integer)')) is distinct from '07dc1a50e3658af4704f5c4fdd77849b' then raise exception 'fleet baseline changed: pvp_harbor_view';end if;
 if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.pvp_harbor_v2(text,text,text,text,integer,integer,text,text,integer)')) is distinct from '0356b6469157597f423b07556ed373e9' then raise exception 'fleet baseline changed: pvp_harbor_v2';end if;
 if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.pvp_seat_state(text,text,text,integer)')) is distinct from '2fae19061d3a661ddc6d1681afabd0b8' then raise exception 'fleet baseline changed: pvp_seat_state';end if;
 if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.pvp_ctf_op_v2(text,text,text,text,text,uuid,text,double precision,double precision,double precision,boolean,boolean)')) is distinct from '8eda76fe2ec20f475186ef5b4edbd7be' then raise exception 'fleet baseline changed: pvp_ctf_op_v2';end if;
 if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.pvp_claim_kill(text,text,text,text,text,integer,text)')) is distinct from '3541f60533c3c4d5c76243497aa6c640' then raise exception 'fleet baseline changed: pvp_claim_kill';end if;
end$$;
insert into public.pvp_flags(k,on_,note) values
 ('fleet_capability_public',false,'Opaque public Harbor copy protocol, no new public KOTH receipts'),
 ('fleet_admit_new',false,'Permit new fleet protocol seats; off drains active copies without eviction'),
 ('fleet_private',false,'Private fleet transport with verified signer only'),
 ('fleet_ledger',false,'Confirmed private-transport fleet KOTH only')
on conflict(k) do nothing;
create or replace function public.pvp_fleet_flags_v4()
returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('public',pvp_flag('fleet_capability_public'),'admit',pvp_flag('fleet_admit_new'),'private',pvp_flag('fleet_private'),'ledger',pvp_flag('fleet_ledger'))
$$;
revoke all on function public.pvp_fleet_flags_v4() from public,anon,authenticated;
grant execute on function public.pvp_fleet_flags_v4() to service_role;
alter table public.pvp_harbor_seats add column fleet_protocol integer not null default 0 check(fleet_protocol in (0,1));

create or replace function public.pvp_harbor_view_protocol(p_prefix text, p_seat text, p_op text, p_cap int,p_protocol int)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r pvp_harbor_seats;
begin
  select * into r from pvp_harbor_seats where seat = p_seat and fleet_protocol=p_protocol;
  return jsonb_build_object(
    'state', (case when p_op = 'peek' then 'peek' when r.seat is null then 'none' else r.state end),
    'copy', r.copy,
    'n', (select count(*) from pvp_harbor_seats where prefix = p_prefix and fleet_protocol=p_protocol and copy = r.copy and state = 'play'),
    's', (select count(*) from pvp_harbor_seats where prefix = p_prefix and fleet_protocol=p_protocol and copy = r.copy and state = 'spec'),
    'cap', p_cap,
    'pirates', (select count(*) from pvp_harbor_seats where prefix = p_prefix and fleet_protocol=p_protocol and state = 'play'),
    'copies', (select coalesce(jsonb_agg(jsonb_build_array(t.copy, t.k) order by t.copy), '[]'::jsonb)
               from (select h.copy, count(*) filter (where h.state = 'play') k from pvp_harbor_seats h where h.prefix = p_prefix and h.fleet_protocol=p_protocol group by h.copy) t),
    'load', round(pvp_lobby_load() + pvp_harbor_load(), 1));
end;
$$;
revoke all on function public.pvp_harbor_view_protocol(text, text, text, int,int) from public, anon, authenticated;


create or replace function public.pvp_harbor_core_protocol(p_seat text, p_prefix text, p_op text, p_name text, p_cap int, p_want_copy int,p_protocol int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  rate constant numeric := 1.2; total_max constant numeric := 95; harbor_max constant numeric := 80; max_copies constant int := 60;
  cap int; r pvp_harbor_seats; c int; n int; s int; arena numeric; hb numeric; room_load numeric; delta numeric; victim pvp_harbor_seats; free_c int;
  want int;
begin
  if p_protocol not in (0,1) or p_seat is null or char_length(p_seat) not between 12 and 40 or p_prefix is null or p_prefix !~ '^pfp-harbor(-[a-zA-Z0-9]{1,16})?$'
     or p_op not in ('beat', 'spec', 'peek', 'leave') then
    return jsonb_build_object('state', 'error');
  end if;
  cap := (case when p_prefix = 'pfp-harbor' then 8 else least(greatest(coalesce(p_cap, 8), 1), 8) end);
  want := case when p_want_copy = -1 then -1 when p_want_copy is not null and p_want_copy between 1 and max_copies then p_want_copy else null end;

  if p_op = 'peek' then
    return pvp_harbor_view_protocol(p_prefix, p_seat, p_op, cap,p_protocol);
  end if;

  if p_op = 'leave' then
    perform pg_advisory_xact_lock(hashtext('pvp_harbor:' || p_prefix));
    delete from pvp_harbor_seats where seat = p_seat and fleet_protocol=p_protocol;
    return jsonb_build_object('state', 'left');
  end if;

  select * into r from pvp_harbor_seats where seat = p_seat;
  if found and r.fleet_protocol<>p_protocol then return jsonb_build_object('state','error','why','protocol');end if;
  if found then
    update pvp_harbor_seats set seen = now(), name = coalesce(left(p_name, 20), name) where seat = p_seat;
    if r.prefix <> p_prefix or (p_op = 'beat' and r.state <> 'play') or (p_op = 'spec' and r.state <> 'spec') then
      perform pg_advisory_xact_lock(hashtext('pvp_harbor_budget'));
      perform pg_advisory_xact_lock(hashtext('pvp_harbor:' || p_prefix));
      delete from pvp_harbor_seats where seat = p_seat and fleet_protocol=p_protocol; r := null;
    end if;
  end if;

  -- existing-seat heartbeat: no global lock. Occasional stale cleanup (try-lock, never blocks the beat).
  if r.seat is not null then
    if random() < 0.05 then perform pvp_harbor_gc(); end if;
    return pvp_harbor_view_protocol(p_prefix, p_seat, p_op, cap,p_protocol);
  end if;

  -- new seat (beat / spec): serialize budget + this prefix only
  perform pg_advisory_xact_lock(hashtext('pvp_harbor_budget'));
  perform pg_advisory_xact_lock(hashtext('pvp_harbor:' || p_prefix));
  delete from pvp_harbor_seats where seen < now() - interval '20 seconds';
  arena := pvp_lobby_load();

  if p_op = 'beat' then
    hb := pvp_harbor_load();
    if p_protocol=0 and (arena + hb > total_max or hb > harbor_max) then
      select h.* into victim from pvp_harbor_seats h
        where h.state = 'play' and h.fleet_protocol=0 and (select count(*) from pvp_harbor_seats x where x.prefix = h.prefix and x.copy = h.copy) >= 2
        order by h.joined desc limit 1;
      if victim.seat is not null then
        select min(g) into free_c from generate_series(1, max_copies) g
          where not exists (select 1 from pvp_harbor_seats x where x.prefix = victim.prefix and x.copy = g);
        if free_c is not null then update pvp_harbor_seats set copy = free_c, joined = clock_timestamp() where seat = victim.seat; end if;
      end if;
    end if;
    hb := pvp_harbor_load(); c := null;
    if want = -1 then
      select min(g) into free_c from generate_series(1, max_copies) g
        where not exists (select 1 from pvp_harbor_seats x where x.prefix = p_prefix and x.copy = g);
      if free_c is not null and arena + hb + rate <= total_max and hb + rate <= harbor_max then c := free_c; end if;
    elsif want is not null then
      if exists(select 1 from pvp_harbor_seats h where h.prefix=p_prefix and h.copy=want and h.fleet_protocol<>p_protocol) then
         return jsonb_build_object('state','error','why','protocol','requires_protocol',1-p_protocol);
      end if;
      select count(*) filter (where state = 'play'), count(*) filter (where state = 'spec') into n, s
        from pvp_harbor_seats where prefix = p_prefix and copy = want;
      n := coalesce(n, 0); s := coalesce(s, 0);
      if n < cap then
        room_load := (case when n + s >= 2 then n * rate * (n + s) else 0 end);
        delta := (n + 1) * rate * (n + 1 + s) - room_load;
        if arena + hb + delta <= total_max and hb + delta <= harbor_max then c := want; end if;
      end if;
    end if;
    if c is null then
      for c, n, s in
        select copy, count(*) filter (where state = 'play'), count(*) filter (where state = 'spec') from pvp_harbor_seats
          where prefix = p_prefix and fleet_protocol=p_protocol group by copy order by copy
      loop
        if n >= 1 and n < cap then
          room_load := (case when n + s >= 2 then n * rate * (n + s) else 0 end);
          delta := (n + 1) * rate * (n + 1 + s) - room_load;
          if arena + hb + delta <= total_max and hb + delta <= harbor_max then exit; end if;
        end if;
        c := null;
      end loop;
    end if;
    if c is null then
      select min(g) into c from generate_series(1, max_copies) g
        where not exists (select 1 from pvp_harbor_seats x where x.prefix = p_prefix and x.copy = g);
    end if;
    if c is null then return jsonb_build_object('state', 'full'); end if;
    insert into pvp_harbor_seats (seat, prefix, copy, state, name,fleet_protocol) values (p_seat, p_prefix, c, 'play', coalesce(left(p_name, 20), 'PIRATE'),p_protocol);
  elsif p_op = 'spec' then
    select copy, count(*) filter (where state = 'play'), count(*) filter (where state = 'spec') into c, n, s from pvp_harbor_seats
      where prefix = p_prefix and fleet_protocol=p_protocol group by copy having count(*) filter (where state = 'play') > 0 order by 2 desc, copy limit 1;
    if c is null then return jsonb_build_object('state', 'empty', 'pirates', 0); end if;
    hb := pvp_harbor_load();
    delta := n * rate * (n + s + 1) - (case when n + s >= 2 then n * rate * (n + s) else 0 end);
    if arena + hb + delta > total_max or hb + delta > harbor_max then return jsonb_build_object('state', 'full', 'why', 'spectators'); end if;
    insert into pvp_harbor_seats (seat, prefix, copy, state, name,fleet_protocol) values (p_seat, p_prefix, c, 'spec', coalesce(left(p_name, 20), 'PIRATE'),p_protocol);
  end if;

  return pvp_harbor_view_protocol(p_prefix, p_seat, p_op, cap,p_protocol);
end;
$$;
revoke all on function public.pvp_harbor_core_protocol(text, text, text, text, int, int,int) from public, anon, authenticated;


create or replace function public.pvp_harbor_core(p_seat text,p_prefix text,p_op text,p_name text default null,p_cap int default null,p_want_copy int default null)
returns jsonb language sql security definer set search_path=public as $$select public.pvp_harbor_core_protocol(p_seat,p_prefix,p_op,p_name,p_cap,p_want_copy,0)$$;
revoke all on function public.pvp_harbor_core(text,text,text,text,int,int) from public,anon,authenticated;

create or replace function public.pvp_harbor(p_seat text, p_prefix text, p_op text, p_name text default null, p_cap int default null, p_want_copy int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare ip text;
begin
  if p_seat is not null then perform pg_advisory_xact_lock(hashtextextended('fleet_seat:'||p_seat,0));end if;
  if exists(select 1 from public.pvp_harbor_seats h where h.seat=p_seat and h.fleet_protocol=1) then return jsonb_build_object('state','error','why','fleet protocol required');end if;
  if p_op = 'peek' then
    return pvp_harbor_core(p_seat, p_prefix, p_op, p_name, p_cap, p_want_copy);
  end if;
  ip := pvp_req_ip();
  if not pvp_rl_hit('hi:' || ip, 60, 600) then return jsonb_build_object('state', 'error', 'why', 'rate'); end if;
  if p_seat is not null and not pvp_rl_hit('hs:' || left(p_seat, 40), 60, 60) then return jsonb_build_object('state', 'error', 'why', 'rate'); end if;
  if p_op in ('beat', 'spec') and not exists (select 1 from pvp_harbor_seats where seat = p_seat)
     and not pvp_rl_hit('hj:' || ip, 600, 30) then return jsonb_build_object('state', 'full', 'why', 'rate'); end if;
  return pvp_harbor_core(p_seat, p_prefix, p_op, p_name, p_cap, p_want_copy);
end $$;
revoke all on function public.pvp_harbor(text, text, text, text, int, int) from public;
grant execute on function public.pvp_harbor(text, text, text, text, int, int) to anon, authenticated;


create or replace function public.pvp_harbor_v2(
  p_seat text,p_prefix text,p_op text,p_name text default null,p_cap integer default null,p_want_copy integer default null,
  p_intent text default 'sync',p_berth text default null,p_revision integer default 0
) returns jsonb language plpgsql security definer set search_path=public as $$
declare a jsonb; r public.pvp_harbor_seats; candidate text; legacy boolean; accepted boolean; ip text;
begin
  if p_seat is not null then perform pg_advisory_xact_lock(hashtextextended('fleet_seat:'||p_seat,0));end if;
  if exists(select 1 from public.pvp_harbor_seats h where h.seat=p_seat and h.fleet_protocol=1) then return jsonb_build_object('state','error','why','fleet protocol required');end if;
  if p_seat is null or char_length(p_seat) not between 12 and 40 or p_prefix is null
    or p_prefix !~ '^pfp-harbor(-[a-zA-Z0-9]{1,16})?$'
    or p_op is null or p_intent is null or p_op not in ('beat','claim') or p_intent not in ('spawn','sync')
    or p_revision is null or p_revision not between 0 and 2147483646
    or (p_berth is not null and p_berth !~ '^B([1-9]|1[0-4])$') then
    return jsonb_build_object('state','error','why','invalid');
  end if;
  if p_op='beat' then
    a:=public.pvp_harbor(p_seat,p_prefix,'beat',p_name,p_cap,p_want_copy);
    if a->>'state'<>'play' then return a; end if;
  else
    -- A manual dock/ship transfer/release needs no extra room admission.
    ip:=public.pvp_req_ip();
    if not public.pvp_rl_hit('hi:'||ip,60,600) or not public.pvp_rl_hit('hs:'||left(p_seat,40),60,60) then
      return jsonb_build_object('state','error','why','rate');
    end if;
    a:=jsonb_build_object('state','play');
  end if;
  -- Same lock ordering both paths: caller's row first, then room resource.
  -- Never touch another player's seat/lease, and never compact the row numbers.
  select * into r from public.pvp_harbor_seats where seat=p_seat and prefix=p_prefix and state='play' and seen>=now()-interval '20 seconds' for update;
  if not found then return jsonb_build_object('state','error','why','seat'); end if;
  if p_revision<=r.berth_revision and r.berth_aware then
    accepted:=case when p_intent='spawn' then true else r.berth_slot is not distinct from p_berth end;
    return a||jsonb_build_object('copy',r.copy,'berth',r.berth_slot,'berth_revision',r.berth_revision,'lease_ok',accepted,'berth_v2',true);
  end if;
  perform pg_advisory_xact_lock(hashtext('pvp_harbor_berth:'||r.prefix||':'||r.copy));
  candidate:=p_berth;
  if p_intent='spawn' then
    -- During rollout, old clients do not report real docking state to SQL.
    -- Never guess their berth; this new entrant starts offshore instead.
    select exists(select 1 from public.pvp_harbor_seats h where h.prefix=r.prefix and h.copy=r.copy and h.state='play'
      and h.seat<>r.seat and not h.berth_aware and h.seen>=now()-interval '20 seconds') into legacy;
    candidate:=r.berth_slot;
    if candidate is null and not legacy then
      -- ID B10 is displayed B1. East/Crimson B11..B14 are manual only.
      select 'B'||g into candidate from generate_series(10,1,-1) g
        where not exists(select 1 from public.pvp_harbor_seats h where h.prefix=r.prefix and h.copy=r.copy and h.state='play' and h.berth_slot='B'||g and h.seat<>r.seat) order by g desc limit 1;
    end if;
  end if;
  accepted:=candidate is null or not exists(select 1 from public.pvp_harbor_seats h where h.prefix=r.prefix and h.copy=r.copy and h.state='play' and h.berth_slot=candidate and h.seat<>r.seat);
  if accepted then
    update public.pvp_harbor_seats set berth_slot=candidate,berth_revision=p_revision,berth_aware=true where seat=r.seat;
    r.berth_slot:=candidate;
  else
    update public.pvp_harbor_seats set berth_revision=p_revision,berth_aware=true where seat=r.seat;
  end if;
  return a||jsonb_build_object('copy',r.copy,'berth',r.berth_slot,'berth_revision',p_revision,'lease_ok',accepted,'berth_v2',true);
end;
$$;
revoke all on function public.pvp_harbor_v2(text,text,text,text,integer,integer,text,text,integer) from public;
grant execute on function public.pvp_harbor_v2(text,text,text,text,integer,integer,text,text,integer) to anon,authenticated;

-- Opaque public fallback capability: two independent v4 UUIDs = 244
-- random bits. Never expose this table or include its topic in beats/views.
create table public.pvp_fleet_room_caps(epoch uuid primary key,topic text unique not null,created_at timestamptz not null default now());
alter table public.pvp_fleet_room_caps enable row level security;
revoke all on public.pvp_fleet_room_caps from public,anon,authenticated,service_role;
create table public.pvp_fleet_admitted (
  seat text primary key references public.pvp_harbor_seats(seat) on delete cascade,
  pid text not null, net text not null, copy int not null, epoch uuid not null,
  unique(net)
);
alter table public.pvp_fleet_admitted enable row level security;
revoke all on public.pvp_fleet_admitted from public,anon,authenticated;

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
 return a||jsonb_build_object('fleet_admission',jsonb_build_object('protocol',1,'copy',c,'epoch',e,'admission_locked_until_empty',true,'requires_all_clients',true,'legacy_spectators_excluded',true,'prefix',pref));
end
$$;
revoke all on function public.pvp_fleet_beat_v4(text,text,text,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.pvp_fleet_beat_v4(text,text,text,text,text,text,integer) to service_role;
-- Ticket lookup is only callable by trusted Edge after authenticating pid/net.
create or replace function public.pvp_fleet_ticket_v4(p_pid text,p_net text,p_seat text,p_prefix text,p_copy integer,p_epoch uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.pvp_fleet_admitted f join public.pvp_harbor_seats h using(seat)
 where f.pid=p_pid and f.net=p_net and f.seat=p_seat and f.copy=p_copy and f.epoch=p_epoch
 and h.prefix=p_prefix and h.fleet_protocol=1 and h.copy=p_copy and h.state='play' and h.seen>=now()-interval '20 seconds')
$$;
revoke all on function public.pvp_fleet_ticket_v4(text,text,text,text,integer,uuid) from public,anon,authenticated;
grant execute on function public.pvp_fleet_ticket_v4(text,text,text,text,integer,uuid) to service_role;

-- Staged v3 adds the exact legacy berth lease behavior exclusively to the
-- already authenticated compatible cohort. Claims cannot allocate a seat.
create or replace function public.pvp_fleet_v4(
 p_pid text,p_net text,p_seat text,p_prefix text,p_op text,p_name text,p_want_copy integer,
 p_intent text,p_berth text,p_revision integer
) returns jsonb language plpgsql security definer set search_path=public as $$
declare a jsonb; r public.pvp_harbor_seats; candidate text; legacy boolean; accepted boolean; ip text; pref text:=p_prefix;
begin
 if pref !~ '^pfp-harbor(-[a-z0-9]{2,12})?$' or pref is null or p_pid is null or p_net is null or p_net !~ '^[a-z0-9]{6,20}$' or p_seat is null or p_seat not like p_net||'%' or length(p_seat) not between length(p_net)+4 and 40 or p_op is null or p_op not in ('beat','claim','leave')
    or p_intent is null or p_intent not in ('spawn','sync') or p_revision is null or p_revision not between 0 and 2147483646 or (p_berth is not null and p_berth !~ '^B([1-9]|1[0-4])$') then
  return jsonb_build_object('state','error','why','invalid');
 end if;
 perform pg_advisory_xact_lock(hashtextextended('fleet_seat:'||p_seat,0));
 if p_op='leave' then return public.pvp_fleet_beat_v4(p_pid,p_net,p_seat,p_prefix,'leave',p_name,p_want_copy); end if;
 if p_op='beat' then
  a:=public.pvp_fleet_beat_v4(p_pid,p_net,p_seat,p_prefix,'beat',p_name,p_want_copy);
  if a->>'state'<>'play' then return a; end if;
 else
  if not public.pvp_rl_hit('fleetclaim:'||p_pid,60,60) or not exists(select 1 from public.pvp_fleet_admitted f join public.pvp_harbor_seats h using(seat)
    where f.pid=p_pid and f.net=p_net and f.seat=p_seat and h.prefix=pref and h.copy=f.copy and h.state='play' and h.seen>=now()-interval '20 seconds') then
    return jsonb_build_object('state','error','why','seat');
  end if;
  a:=jsonb_build_object('state','play');
 end if;
  -- Same lock ordering both paths: caller's row first, then room resource.
  -- Never touch another player's seat/lease, and never compact the row numbers.
  select * into r from public.pvp_harbor_seats where seat=p_seat and prefix=pref and state='play' and seen>=now()-interval '20 seconds' for update;
  if not found then return jsonb_build_object('state','error','why','seat'); end if;
  if p_revision<=r.berth_revision and r.berth_aware then
    accepted:=case when p_intent='spawn' then true else r.berth_slot is not distinct from p_berth end;
    return a||jsonb_build_object('copy',r.copy,'berth',r.berth_slot,'berth_revision',r.berth_revision,'lease_ok',accepted,'berth_v2',true);
  end if;
  perform pg_advisory_xact_lock(hashtext('pvp_harbor_berth:'||r.prefix||':'||r.copy));
  candidate:=p_berth;
  if p_intent='spawn' then
    -- During rollout, old clients do not report real docking state to SQL.
    -- Never guess their berth; this new entrant starts offshore instead.
    select exists(select 1 from public.pvp_harbor_seats h where h.prefix=r.prefix and h.copy=r.copy and h.state='play'
      and h.seat<>r.seat and not h.berth_aware and h.seen>=now()-interval '20 seconds') into legacy;
    candidate:=r.berth_slot;
    if candidate is null and not legacy then
      -- ID B10 is displayed B1. East/Crimson B11..B14 are manual only.
      select 'B'||g into candidate from generate_series(10,1,-1) g
        where not exists(select 1 from public.pvp_harbor_seats h where h.prefix=r.prefix and h.copy=r.copy and h.state='play' and h.berth_slot='B'||g and h.seat<>r.seat) order by g desc limit 1;
    end if;
  end if;
  accepted:=candidate is null or not exists(select 1 from public.pvp_harbor_seats h where h.prefix=r.prefix and h.copy=r.copy and h.state='play' and h.berth_slot=candidate and h.seat<>r.seat);
  if accepted then
    update public.pvp_harbor_seats set berth_slot=candidate,berth_revision=p_revision,berth_aware=true where seat=r.seat;
    r.berth_slot:=candidate;
  else
    update public.pvp_harbor_seats set berth_revision=p_revision,berth_aware=true where seat=r.seat;
  end if;
  return a||jsonb_build_object('copy',r.copy,'berth',r.berth_slot,'berth_revision',p_revision,'lease_ok',accepted,'berth_v2',true);

end;
$$;
revoke all on function public.pvp_fleet_v4(text,text,text,text,text,text,integer,text,text,integer) from public,anon,authenticated;
grant execute on function public.pvp_fleet_v4(text,text,text,text,text,text,integer,text,text,integer) to service_role;

create or replace function public.pvp_seat_state(p_seat text, p_kind text, p_prefix text, p_n integer)
returns text language sql stable security definer set search_path = public as $$
  select case
    when p_kind = 'arena' then (select state from pvp_seats where seat = p_seat and prefix = p_prefix and state in ('play', 'offer', 'spec'))
    when p_kind = 'harbor' then (select state from pvp_harbor_seats where seat = p_seat and prefix = p_prefix and copy = p_n and fleet_protocol=0)
  end;
$$;
revoke all on function public.pvp_seat_state(text, text, text, integer) from public, anon, authenticated;


create or replace function public.pvp_fleet_capability_v4(p_pid text,p_net text,p_seat text,p_prefix text,p_copy integer,p_epoch uuid)
returns text language sql stable security definer set search_path=public as $$
 select room.topic from public.pvp_fleet_room_caps room where epoch=p_epoch
 and public.pvp_fleet_ticket_v4(p_pid,p_net,p_seat,p_prefix,p_copy,p_epoch)
$$;
revoke all on function public.pvp_fleet_capability_v4(text,text,text,text,integer,uuid) from public,anon,authenticated;
grant execute on function public.pvp_fleet_capability_v4(text,text,text,text,integer,uuid) to service_role;
create or replace function public.pvp_fleet_lookup_v4(p_prefix text,p_copy integer)
returns integer language sql stable security definer set search_path=public as $$
 select min(fleet_protocol) from public.pvp_harbor_seats where prefix=p_prefix and copy=p_copy and seen>=now()-interval '20 seconds'
$$;
revoke all on function public.pvp_fleet_lookup_v4(text,integer) from public,anon,authenticated;
grant execute on function public.pvp_fleet_lookup_v4(text,integer) to service_role;
create or replace function public.pvp_fleet_lookup_many_v4(p_rooms jsonb)
returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce(jsonb_object_agg(k,mode),'{}'::jsonb) from(
 select h.prefix||':'||h.copy k,min(h.fleet_protocol) mode
 from public.pvp_harbor_seats h join jsonb_to_recordset(p_rooms) r(prefix text,copy int) on r.prefix=h.prefix and r.copy=h.copy
 where h.seen>=now()-interval '20 seconds' group by h.prefix,h.copy) m
$$;
revoke all on function public.pvp_fleet_lookup_many_v4(jsonb) from public,anon,authenticated;
grant execute on function public.pvp_fleet_lookup_many_v4(jsonb) to service_role;
alter table public.pvp_ctf_matches drop constraint pvp_ctf_matches_room_check;
alter table public.pvp_ctf_matches add constraint pvp_ctf_matches_room_check check(room~'^pfp-harbor(-[a-z0-9]{2,12})?:[1-9][0-9]*(:f[a-f0-9]{32})?$');
create or replace function public.pvp_ctf_op_v2(
 p_player text,p_op text,p_net text,p_seat text,p_team text default null,p_match uuid default null,p_req text default null,
 p_x double precision default null,p_y double precision default null,p_z double precision default null,
 p_ground boolean default false,p_alive boolean default true
) returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare v_pid text:=public.pvp_main(p_player); n timestamptz:=clock_timestamp();
 pr public.pvp_admin_presence%rowtype; g public.pvp_ctf_matches%rowtype; me public.pvp_ctf_members%rowtype; m public.pvp_ctf_members%rowtype;
 ownflag public.pvp_ctf_flags%rowtype; enemyflag public.pvp_ctf_flags%rowtype;
 v_room text; v_seen_room text; a_side text; b_side text; a_n integer; b_n integer; enemy text; valid_pos boolean:=false; v_ground boolean:=false;
 age double precision; dt double precision; reach double precision; movement_ok boolean:=true;
 mv jsonb; payout_req text; why text; assigned text; current_gold integer; current_rev integer:=0; take_counts boolean;
begin
 if v_pid is null or p_op is null or p_op not in ('state','join','leave','take','capture','ko')
   or p_net is null or p_net !~ '^[a-z0-9]{6,20}$'
   or p_seat is null or length(p_seat)<>length(p_net)+16 or left(p_seat,length(p_net))<>p_net or substring(p_seat from length(p_net)+1)!~'^[a-f0-9]{16}$'
   or (p_op='join' and (p_team is null or p_team not in ('red','blue','yellow')))
   or (p_op in ('take','capture','ko','leave') and p_match is null)
   or (p_op='take' and (p_team is null or p_team not in ('red','blue','yellow')))
   or (p_op='capture' and (p_req is null or p_req !~ '^[A-Za-z0-9_:-]{8,64}$'))
 then return jsonb_build_object('ok',false,'error','bad request'); end if;
 perform pg_advisory_xact_lock(hashtextextended('pvp_ctf_player:'||v_pid,0));
 -- Exactly-once capture replay before requiring current membership. Use fresh
 -- absolute balance rather than an older ledger balance, including owner pot.
 if p_op='capture' then
   payout_req:='ctf:'||p_req;
   mv:=public.pvp_isl_replay(v_pid,payout_req,'ctf_capture',p_match::text,100);
   if mv is not null then
     if not coalesce((mv->>'ok')::boolean,false) then return jsonb_build_object('ok',false,'error','request id reused'); end if;
     if v_pid=public.pvp_inv_owner() then select gold into current_gold from public.pvp_group_saves where main=v_pid for update;
     elsif v_pid like 'wallet:%' then select gold,shop_rev into current_gold,current_rev from public.pvp_profiles where id=v_pid for update;
     else select gold,shop_rev into current_gold,current_rev from public.pvp_dev_profiles where id=v_pid for update; end if;
     mv:=mv-'gold'-'rev';
     if current_gold is not null then mv:=mv||jsonb_build_object('gold',current_gold,'rev',coalesce(current_rev,0)); end if;
     return mv||jsonb_build_object('capture',true,'match',p_match);
   end if;
 end if;
 if not public.pvp_flag('island_gold') then return jsonb_build_object('ok',false,'error','closed'); end if;
 if not public.pvp_rl_hit('ctf:'||v_pid,60,90) then return jsonb_build_object('ok',false,'error','slow down'); end if;
 select * into pr from public.pvp_admin_presence where pid=v_pid and net_id=p_net;
 if found and pr.room~'^Harbor #[1-9][0-9]*$' and extract(epoch from n-pr.updated_at) between -1 and 45 then
   -- The live admission seat distinguishes public/private prefixes and copy.
   -- Position remains client-reported; no seat means no gameplay authority.
   select h.prefix||':'||h.copy||case when h.fleet_protocol=1 then ':f'||replace(f.epoch::text,'-','') else '' end
       into v_seen_room from public.pvp_harbor_seats h left join public.pvp_fleet_admitted f on f.seat=h.seat and f.copy=h.copy
          and public.pvp_main(f.pid)=v_pid and f.net=p_net
     where h.state='play' and h.seen>n-interval '20 seconds'
       and h.seat=p_seat
       and h.copy::text=substring(pr.room from 9)
       and h.prefix~'^pfp-harbor(-[a-z0-9]{2,12})?$'
       and (h.fleet_protocol=0 or (h.fleet_protocol=1 and f.seat is not null))
     order by h.seen desc limit 1;
   age:=greatest(0,extract(epoch from n-pr.updated_at)); v_room:=v_seen_room;
   if v_seen_room is not null and pr.mode='foot' and p_x is not null and p_y is not null and p_z is not null
     and pr.x is not null and pr.y is not null and pr.z is not null
     and abs(p_x)<=2000 and abs(p_z)<=2000 and p_y between -5 and 180
     and (p_x-pr.x)^2+(p_z-pr.z)^2<=least(300,25+12*age)^2 and abs(p_y-pr.y)<=25+4*age
   then valid_pos:=true; v_ground:=coalesce(p_ground,false) and coalesce(public.pvp_ctf_ground(p_x,p_y,p_z),false); end if;
 else pr:=null; end if;
 -- An existing membership determines its actual room. A change of
 -- Harbor copy is a leave, not a way to play two matches simultaneously.
 select * into me from public.pvp_ctf_members where player_id=v_pid;
 if found then select room into v_room from public.pvp_ctf_matches where id=me.match_id; end if;
 if v_room is null then return jsonb_build_object('ok',false,'error','waiting for Harbor presence'); end if;
 perform pg_advisory_xact_lock(hashtextextended('pvp_ctf_room:'||v_room,0)); n:=clock_timestamp();
 select * into g from public.pvp_ctf_matches where room=v_room for update;
 if not found then
   if p_op<>'join' then return jsonb_build_object('ok',true,'state',public.pvp_ctf_view(v_room,v_pid)); end if;
   if not valid_pos or not v_ground or not coalesce(p_alive,false) or exists(select 1 from public.pvp_admin_controls where target_pid=v_pid and frozen and expires_at>n) or not public.pvp_ctf_near(p_team,p_x,p_y,p_z,true) then return jsonb_build_object('ok',false,'error','join at your Rook'); end if;
   insert into public.pvp_ctf_matches(room) values(v_room) returning * into g;
 end if;
 -- Short disconnect grace; preserve a recently valid drop for recovery.
 for m in select * from public.pvp_ctf_members where match_id=g.id and seen_at<n-interval '50 seconds' loop
   perform public.pvp_ctf_drop(g.id,m.player_id,n,true);
   delete from public.pvp_ctf_members where player_id=m.player_id;
 end loop;
 update public.pvp_ctf_flags set state='home',holder=null,x=null,y=null,z=null,journey_at=null,drop_until=null
   where match_id=g.id and state='dropped' and drop_until<=n;
 -- A stale carrier position is not evidence of a legal journey; give
 -- network jitter 25 s before dropping at the last sampled valid spot.
 for m in select c.* from public.pvp_ctf_members c join public.pvp_ctf_flags f on f.holder=c.player_id and f.match_id=g.id
   where c.pos_at is null or c.pos_at<n-interval '25 seconds'
 loop perform public.pvp_ctf_drop(g.id,m.player_id,n,true); end loop;
 select * into me from public.pvp_ctf_members where player_id=v_pid and match_id=g.id;
 if me.player_id is not null and (p_op='leave' and p_match=g.id or (v_seen_room is not null and v_seen_room<>v_room)) then
   perform public.pvp_ctf_drop(g.id,v_pid,n,false);
   delete from public.pvp_ctf_members where player_id=v_pid; me:=null;
   why:=case when p_op='leave' then 'you left the match' else 'you changed Harbor' end;
 end if;
 -- Empty queues reserve nothing. A live pair is fixed until the end,
 -- even when a player leaves during a simultaneous join.
 if g.phase='queue' then
   delete from public.pvp_ctf_flags f where f.match_id=g.id
     and not exists(select 1 from public.pvp_ctf_members c where c.match_id=g.id and c.side=f.side);
 end if;
 select min(side),case when count(*)=2 then max(side) end into a_side,b_side
   from public.pvp_ctf_flags where match_id=g.id;
 select count(*) filter(where side=a_side),count(*) filter(where side=b_side)
   into a_n,b_n from public.pvp_ctf_members where match_id=g.id;
 if g.phase='live' then
   if a_n=0 or b_n=0 then
     update public.pvp_ctf_matches set phase='finished',winner=case when a_n>0 then a_side when b_n>0 then b_side end,
       reason=case when a_n=0 and b_n=0 then 'both teams left'
                   else initcap(case when a_n=0 then a_side else b_side end)||' team left or disconnected' end,
       ended_at=n,paused_at=null where id=g.id returning * into g;
   elsif abs(a_n-b_n)>1 then
     if g.paused_at is null then update public.pvp_ctf_matches set paused_at=n where id=g.id returning * into g;
     elsif g.paused_at<n-interval '120 seconds' then
       update public.pvp_ctf_matches set phase='finished',reason='unbalanced teams timeout',winner=null,ended_at=n,paused_at=null where id=g.id returning * into g;
     end if;
   elsif g.paused_at is not null then update public.pvp_ctf_matches set paused_at=null where id=g.id returning * into g;
   end if;
 end if;
 if g.phase='finished' then
   update public.pvp_ctf_flags set state='home',holder=null,x=null,y=null,z=null,journey_at=null,drop_until=null where match_id=g.id;
 end if;
 if why is not null then return jsonb_build_object('ok',true,'message',why,'state',public.pvp_ctf_view(v_room,v_pid)); end if;
 if p_op='join' then
   if not valid_pos or not v_ground or not coalesce(p_alive,false) or v_seen_room is distinct from v_room or exists(select 1 from public.pvp_admin_controls where target_pid=v_pid and frozen and expires_at>n) or not public.pvp_ctf_near(p_team,p_x,p_y,p_z,true) then
     return jsonb_build_object('ok',false,'error','join at your Rook','state',public.pvp_ctf_view(v_room,v_pid));
   end if;
   if g.phase='finished' then
     if g.ended_at+interval '8 seconds'>n then return jsonb_build_object('ok',false,'error','round finished','state',public.pvp_ctf_view(v_room,v_pid)); end if;
     delete from public.pvp_ctf_flags where match_id=g.id;
     delete from public.pvp_ctf_members where match_id=g.id;
     delete from public.pvp_ctf_matches where room=v_room;
     insert into public.pvp_ctf_matches(room)values(v_room)returning * into g;
     me:=null;a_n:=0;b_n:=0;a_side:=null;b_side:=null;
   end if;
   if me.player_id is null then
     if g.phase='queue' then
       -- The second player chooses the opponent by visiting a different
       -- Rook. Two arrivals at one Rook must not silently pick an opponent.
       if p_team=a_side then
         return jsonb_build_object('ok',false,'error','choose another Rook to start','state',public.pvp_ctf_view(v_room,v_pid));
       end if;
       if a_side is null then a_side:=p_team; else b_side:=p_team; end if;
       assigned:=p_team;
       insert into public.pvp_ctf_flags(match_id,side) values(g.id,assigned);
     else
       if b_side is null or p_team not in (a_side,b_side) then
         return jsonb_build_object('ok',false,'error','this Rook is out this round','state',public.pvp_ctf_view(v_room,v_pid));
       end if;
       assigned:=case when a_n<b_n then a_side when b_n<a_n then b_side else p_team end;
       if (assigned=a_side and a_n>=4) or (assigned=b_side and b_n>=4) then
         return jsonb_build_object('ok',false,'error','both teams full','state',public.pvp_ctf_view(v_room,v_pid));
       end if;
     end if;
     insert into public.pvp_ctf_members(player_id,match_id,side,net_id,name,ready,seen_at,x,y,z,pos_at,valid_ground)
       values(v_pid,g.id,assigned,p_net,left(coalesce(pr.name,'PIRATE'),20),public.pvp_ctf_near(assigned,p_x,p_y,p_z,true),n,p_x,p_y,p_z,n,true) returning * into me;
     if assigned=a_side then a_n:=a_n+1; else b_n:=b_n+1; end if;
   end if;
   if g.phase='queue' and a_n>=1 and b_n>=1 then
     update public.pvp_ctf_matches set phase='live',started_at=n where id=g.id returning * into g;
   elsif g.phase='live' and abs(a_n-b_n)<=1 and g.paused_at is not null then
     update public.pvp_ctf_matches set paused_at=null where id=g.id returning * into g;
   end if;
 end if;
 if me.player_id is null then
   return jsonb_build_object('ok',p_op in ('state','leave'),'error',case when p_op not in ('state','leave') then 'not in match' end,'state',public.pvp_ctf_view(v_room,v_pid));
 end if;
 if p_op in ('take','capture','ko','leave') and p_match is distinct from g.id then
   return jsonb_build_object('ok',false,'error','stale match','state',public.pvp_ctf_view(v_room,v_pid));
 end if;
 -- Snapshot latest position under the room lock. A carrier cannot use a
 -- ship, swim, zipline, fast teleport, sanctuary or stale heartbeat.
 if v_seen_room=v_room then
   if me.pos_at is not null and valid_pos then
     dt:=greatest(0,extract(epoch from n-me.pos_at));
     reach:=8+12*dt;
     movement_ok:=dt<=25 and (p_x-me.x)^2+(p_z-me.z)^2<=reach^2 and abs(p_y-me.y)<=5+6*dt;
   end if;
   if exists(select 1 from public.pvp_ctf_flags where match_id=g.id and holder=v_pid) then
     if p_op='ko' or not coalesce(p_alive,true) then
       -- Death uses the actual last reachable death point, otherwise the
       -- previously sampled ground; invalid positions return home.
       if valid_pos and v_ground and movement_ok then update public.pvp_ctf_members set x=p_x,y=p_y,z=p_z,pos_at=n,valid_ground=true where player_id=v_pid; end if;
       perform public.pvp_ctf_drop(g.id,v_pid,n,v_ground and movement_ok);
     elsif not v_ground or not movement_ok then
       perform public.pvp_ctf_drop(g.id,v_pid,n,true);
       if p_op in ('take','capture') then why:='flag dropped: travel on foot'; end if;
     end if;
   end if;
   update public.pvp_ctf_members set seen_at=n,net_id=p_net,
     name=left(coalesce(pr.name,name),20),ready=ready or (v_ground and coalesce(p_alive,false) and public.pvp_ctf_near(me.side,p_x,p_y,p_z,true)),
     x=case when valid_pos then p_x else x end,y=case when valid_pos then p_y else y end,z=case when valid_pos then p_z else z end,
     pos_at=case when valid_pos then n else pos_at end,valid_ground=v_ground where player_id=v_pid returning * into me;
 elsif p_op='ko' then
   perform public.pvp_ctf_drop(g.id,v_pid,n,false);
 end if;
 if p_op in ('state','join','leave','ko') then return jsonb_build_object('ok',true,'state',public.pvp_ctf_view(v_room,v_pid)); end if;
 if why is not null then return jsonb_build_object('ok',false,'error',why,'state',public.pvp_ctf_view(v_room,v_pid)); end if;
 if p_match is distinct from g.id or g.phase<>'live' then why:='match is not live';
 elsif g.paused_at is not null then why:='teams unbalanced: join smaller side';
 elsif not me.ready then why:='report to your Rook first';
 elsif not exists(select 1 from public.pvp_ctf_members where match_id=g.id and side=a_side and ready) or not exists(select 1 from public.pvp_ctf_members where match_id=g.id and side=b_side and ready) then why:='waiting for teams to report to their Rooks';
 elsif not v_ground or not coalesce(p_alive,false) or v_seen_room is distinct from v_room then why:='get onto dry ground';
 elsif exists(select 1 from public.pvp_admin_controls where target_pid=v_pid and frozen and expires_at>n) then why:='player frozen';
 end if;
 if why is not null then return jsonb_build_object('ok',false,'error',why,'state',public.pvp_ctf_view(v_room,v_pid)); end if;
 enemy:=case me.side when a_side then b_side when b_side then a_side end;
 if enemy is null or (p_op='take' and p_team not in (me.side,enemy)) then
   return jsonb_build_object('ok',false,'error','inactive flag','state',public.pvp_ctf_view(v_room,v_pid));
 end if;
 select * into ownflag from public.pvp_ctf_flags where match_id=g.id and side=me.side;
 select * into enemyflag from public.pvp_ctf_flags where match_id=g.id and side=enemy;
 if p_op='take' then
   if p_team=me.side then
     if ownflag.state='dropped' and (ownflag.x-p_x)^2+(ownflag.z-p_z)^2<=2.8^2 and abs(ownflag.y-p_y)<=1.5 then
       update public.pvp_ctf_flags set state='home',holder=null,x=null,y=null,z=null,journey_at=null,drop_until=null where match_id=g.id and side=me.side;
     else why:='your flag is not here'; end if;
   elsif enemyflag.state='home' and public.pvp_ctf_near(enemy,p_x,p_y,p_z,false) then
     update public.pvp_ctf_flags set state='held',holder=v_pid,journey_at=n,drop_until=null,x=null,y=null,z=null where match_id=g.id and side=enemy;
   elsif enemyflag.state='dropped' and (enemyflag.x-p_x)^2+(enemyflag.z-p_z)^2<=2.8^2 and abs(enemyflag.y-p_y)<=1.5 then
     update public.pvp_ctf_flags set state='held',holder=v_pid,drop_until=null,x=null,y=null,z=null where match_id=g.id and side=enemy;
   else why:='enemy flag is not here'; end if;
   return jsonb_build_object('ok',why is null,'error',why,'state',public.pvp_ctf_view(v_room,v_pid));
 end if;
 if enemyflag.state<>'held' or enemyflag.holder is distinct from v_pid then why:='you are not carrying the enemy flag';
 elsif ownflag.state<>'home' then why:='return your flag first';
 elsif not public.pvp_ctf_near(me.side,p_x,p_y,p_z,false) then why:='capture on your upper deck';
 elsif enemyflag.journey_at is null or enemyflag.journey_at>n-interval '63 seconds' then why:='flag journey not verified';
 end if;
 if why is not null then return jsonb_build_object('ok',false,'error',why,'state',public.pvp_ctf_view(v_room,v_pid)); end if;
 -- Fixed payout on valid capture only; all team/flag/score state in same
 -- transaction as existing island ledger/revision. No payout on a forfeit.
 mv:=public.pvp_isl_move(v_pid,100,payout_req,'ctf_capture',g.id::text,null);
 if not coalesce((mv->>'ok')::boolean,false) then return mv||jsonb_build_object('error',mv->>'why','state',public.pvp_ctf_view(v_room,v_pid)); end if;
 update public.pvp_ctf_flags set state='home',holder=null,x=null,y=null,z=null,journey_at=null,drop_until=null where match_id=g.id and side=enemy;
 update public.pvp_ctf_matches set red_score=red_score+case when me.side='red' then 1 else 0 end,
  blue_score=blue_score+case when me.side='blue' then 1 else 0 end,
  yellow_score=yellow_score+case when me.side='yellow' then 1 else 0 end where id=g.id returning * into g;
 if g.red_score=3 or g.blue_score=3 or g.yellow_score=3 then
   update public.pvp_ctf_matches set phase='finished',winner=me.side,reason='three captures',ended_at=n,paused_at=null where id=g.id;
   update public.pvp_ctf_flags set state='home',holder=null,x=null,y=null,z=null,journey_at=null,drop_until=null where match_id=g.id;
 end if;
 return mv||jsonb_build_object('capture',true,'match',g.id,'state',public.pvp_ctf_view(v_room,v_pid));
end $$;
revoke all on function public.pvp_ctf_near(text,double precision,double precision,double precision,boolean),public.pvp_ctf_view(text,text),public.pvp_ctf_op_v2(text,text,text,text,text,uuid,text,double precision,double precision,double precision,boolean,boolean) from public,anon,authenticated;
grant execute on function public.pvp_ctf_near(text,double precision,double precision,double precision,boolean),public.pvp_ctf_view(text,text),public.pvp_ctf_op_v2(text,text,text,text,text,uuid,text,double precision,double precision,double precision,boolean,boolean) to service_role;
-- During the client/Edge switch, legacy callers cannot mutate the
-- three-choice room with two-color assumptions.

-- Old public kill function and grants are deliberately untouched.
do $$begin
 if (select md5(prosrc) from pg_proc where oid=to_regprocedure('public.pvp_claim_kill(text,text,text,text,text,integer,text)')) is distinct from '3541f60533c3c4d5c76243497aa6c640' then raise exception 'legacy kill function changed';end if;
 if exists(select 1 from public.pvp_flags where k in('fleet_capability_public','fleet_admit_new','fleet_private','fleet_ledger') and on_) then raise exception 'fleet flags must remain false';end if;
 if has_function_privilege('anon','public.pvp_ctf_op_v2(text,text,text,text,text,uuid,text,double precision,double precision,double precision,boolean,boolean)','EXECUTE') or not has_function_privilege('service_role','public.pvp_ctf_op_v2(text,text,text,text,text,uuid,text,double precision,double precision,double precision,boolean,boolean)','EXECUTE') then raise exception 'CTF grant drift';end if;
end$$;
commit;