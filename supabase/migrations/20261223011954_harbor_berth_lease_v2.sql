-- Additive, NOT applied. Existing six-argument pvp_harbor remains untouched.
begin;
alter table public.pvp_harbor_seats add column if not exists berth_slot text;
alter table public.pvp_harbor_seats add column if not exists berth_revision integer not null default -1;
alter table public.pvp_harbor_seats add column if not exists berth_aware boolean not null default false;
alter table public.pvp_harbor_seats add constraint pvp_harbor_berth_slot_valid check(berth_slot is null or berth_slot ~ '^B([1-9]|1[0-4])$');
create unique index if not exists pvp_harbor_one_berth_per_copy on public.pvp_harbor_seats(prefix,copy,berth_slot) where berth_slot is not null and state='play';
-- The existing anonymous transport authorizes by a generated, unshared
-- session seat; no user-provided world coordinates or other seat IDs returned.
-- Reuse the existing seat TTL and rate controls, preserving room/queue budgets.
create or replace function public.pvp_harbor_v2(
  p_seat text,p_prefix text,p_op text,p_name text default null,p_cap integer default null,p_want_copy integer default null,
  p_intent text default 'sync',p_berth text default null,p_revision integer default 0
) returns jsonb language plpgsql security definer set search_path=public as $$
declare a jsonb; r public.pvp_harbor_seats; candidate text; legacy boolean; accepted boolean; ip text;
begin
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
commit;
