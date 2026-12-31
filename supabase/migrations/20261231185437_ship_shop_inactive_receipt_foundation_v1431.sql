-- Inactive stock receipt schema and procedures. No real profile triggers, existing writers or app mutation permissions; no enrollment.


create table pfp_materials_v1.economic_effect(
 player_id text not null references pfp_materials_v1.enrollment,epoch uuid not null,
 source text not null check(source in('island','inventory','pet','prestige','verified_gain','shop','house','wish','waves','map','holder','gift','parrot_equip','storage','pot','casino')),
 event_key text not null check(length(event_key) between 1 and 128),revision bigint not null,
 gold_before integer not null,gold_after integer not null,level_before jsonb not null,level_after jsonb not null,
 profile_rev integer not null,prestige integer not null,created_at timestamptz not null default now(),
 primary key(player_id,epoch,source,event_key),unique(player_id,epoch,revision)
);
alter table pfp_materials_v1.economic_effect enable row level security;
revoke all on pfp_materials_v1.economic_effect from public,anon,authenticated,service_role;
-- Contract: caller owns profile row lock BEFORE the enrollment row, aligned
-- with existing island and Prestige producers and patched materials tx.
-- Trusted outer producer remains responsible for its original event/receipt.
create function pfp_materials_v1.mirror(p_pid text,p_store text,p_source text,p_event text,p_gold integer,p_rev integer,p_levels jsonb,p_prestige integer)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare e pfp_materials_v1.enrollment;g int;lv jsonb;rv int;pr int;before_e pfp_materials_v1.enrollment;
begin
 if not exists(select 1 from pfp_materials_v1.enrollment where player_id=p_pid) then return;end if;
 if p_store='group' then select gold,upgrades into g,lv from public.pvp_group_saves where main=p_pid for update;rv:=null;
 elsif p_store='dev' then select gold,upgrades,shop_rev into g,lv,rv from public.pvp_dev_profiles where id=p_pid for update;
 elsif p_store='wallet' then select gold,upgrades,shop_rev into g,lv,rv from public.pvp_profiles where id=p_pid for update;
 else raise exception 'bad material store' using errcode='23514';end if;
 select * into e from pfp_materials_v1.enrollment where player_id=p_pid for update;
 if not found or e.store<>p_store or g is distinct from e.gold or lv is distinct from e.levels or (p_store<>'group' and rv is distinct from e.profile_rev) then
  raise exception 'material economic adapter stale profile' using errcode='23514';end if;
 select x.level into pr from public.pvp_prestige x where x.player_id=p_pid;pr:=coalesce(pr,0);
 if p_source='prestige' then
   if p_prestige is distinct from e.prestige+1 or pr is distinct from p_prestige or p_levels is null
     or exists(select 1 from jsonb_each(p_levels) r where r.value<>'0'::jsonb) or p_gold is distinct from e.gold
   then raise exception 'material prestige adapter stale epoch' using errcode='23514';end if;
 else
   if pr is distinct from e.prestige or p_levels is not null or p_prestige is not null then
     raise exception 'material economic adapter stale prestige' using errcode='23514';end if;
 end if;
 if p_gold is null or p_gold<0 or p_gold>10000000 or (p_store<>'group' and (p_rev is null or p_rev<e.profile_rev or p_rev>e.profile_rev+1)) then
   raise exception 'bad material economic state' using errcode='23514';end if;
 before_e:=e;
 update pfp_materials_v1.enrollment set gold=p_gold,levels=coalesce(p_levels,e.levels),profile_rev=coalesce(p_rev,e.profile_rev),prestige=coalesce(p_prestige,e.prestige),revision=revision+1 where player_id=p_pid returning * into e;
 insert into pfp_materials_v1.economic_effect(player_id,epoch,source,event_key,revision,gold_before,gold_after,level_before,level_after,profile_rev,prestige)
 values(p_pid,e.epoch,p_source,p_event,e.revision,before_e.gold,e.gold,before_e.levels,e.levels,e.profile_rev,e.prestige);
end $$;

-- Shared internal delta implementation for exact enrolled inventory helper.
-- Original inventory caller's receipt (where one exists) still owns operation
-- idempotency. Never expose this function as a client/Edge RPC.
create function pfp_materials_v1.delta(p_pid text,p_delta bigint,p_bump int,p_source text,p_event text)
returns integer language plpgsql security definer set search_path=pg_catalog as $$
declare e pfp_materials_v1.enrollment;g integer;after_g integer;rv integer;lane text;
begin
 select * into e from pfp_materials_v1.enrollment where player_id=p_pid;
 if not found then return null;end if;
 lane:=e.store;
 if lane='group' then select gold into g from public.pvp_group_saves where main=p_pid for update;rv:=null;
 elsif lane='wallet' then select gold,shop_rev into g,rv from public.pvp_profiles where id=p_pid for update;
 else select gold,shop_rev into g,rv from public.pvp_dev_profiles where id=p_pid for update;end if;
 if g is null or p_delta is null or p_delta< -10000000 or p_delta>1000000000000 or g+p_delta<0 or p_bump not in(0,1) then return null;end if;
 after_g:=least(10000000,g+p_delta);
 perform pfp_materials_v1.mirror(p_pid,lane,p_source,p_event,after_g,rv+p_bump,null,null);
 if lane='group' then update public.pvp_group_saves set gold=after_g where main=p_pid;
 elsif lane='wallet' then update public.pvp_profiles set gold=after_g,shop_rev=rv+p_bump where id=p_pid;
 else update public.pvp_dev_profiles set gold=after_g,shop_rev=rv+p_bump where id=p_pid;end if;
 return after_g;
end $$;

-- Additive current snapshot for a new client. Preserve existing legacy
-- receipt's historic gold/rev as-is; never rebase against that older amount.
create function pfp_materials_v1.extra(p_pid text)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare e pfp_materials_v1.enrollment;
begin
 select * into e from pfp_materials_v1.enrollment where player_id=p_pid;
 if not found then return '{}'::jsonb;end if;
 return jsonb_build_object('materialsState',pfp_materials_v1.view_for(e));
end $$;

-- Immutable authoritative gain mailbox; separate future host issuer required.
-- No generic Edge/worker grant. Never populate from client claimed local delta.


create function pfp_materials_v1.identity_fence()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare o jsonb:='{}';n jsonb:='{}';x text; candidate text[]:='{}';v text;
begin
 if tg_op<>'INSERT' then o:=to_jsonb(old);end if;
 if tg_op<>'DELETE' then n:=to_jsonb(new);end if;
 if tg_table_name='pvp_players' then
   if tg_op='UPDATE' and (o->>'id') is not distinct from (n->>'id') and (o->>'wallet') is not distinct from (n->>'wallet') then return new;end if;
   if tg_op='INSERT' and n->>'wallet' is null then return new;end if;
   candidate:=array[o->>'id',n->>'id',case when o->>'wallet' is not null then 'wallet:'||(o->>'wallet') end,case when n->>'wallet' is not null then 'wallet:'||(n->>'wallet') end];
 elsif tg_table_name='pvp_alias' then
   if tg_op='UPDATE' and (o->>'dev') is not distinct from (n->>'dev') and (o->>'main') is not distinct from (n->>'main') then return new;end if;
   candidate:=array[o->>'dev',n->>'dev',o->>'main',n->>'main'];
 elsif tg_table_name='pvp_links' then
   if tg_op='UPDATE' and (o->>'dev') is not distinct from (n->>'dev') and (o->>'wallet') is not distinct from (n->>'wallet') and (o->>'profile') is not distinct from (n->>'profile') and (o->>'merged') is not distinct from (n->>'merged') then return new;end if;
   candidate:=array[o->>'dev',n->>'dev',o->>'wallet',n->>'wallet',o->>'profile',n->>'profile'];
 else -- pvp_accounts canonical main; ordinary name/password renewal unchanged
   if tg_op='UPDATE' and (o->>'main') is not distinct from (n->>'main') then return new;end if;
   candidate:=array[o->>'main',n->>'main'];
 end if;
 foreach x in array candidate loop
   if x is not null and exists(select 1 from pfp_materials_v1.enrollment where player_id=x or player_id=public.pvp_main(x)) then
     raise exception 'material enrollment identity remap requires reconciliation' using errcode='23514';
   end if;
 end loop;
 if tg_op='DELETE' then return old;end if;return new;
end $$;

-- Prevent a newly inserted account login from changing a device's meaning
-- between lookup and commit when no active account row existed.
create function pfp_materials_v1.new_login_fence()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin perform pg_advisory_xact_lock(hashtextextended('material-login:'||new.dev,0));return new;end $$;

create or replace function pfp_materials_v1.canonical(p_raw text,p_expected text,p_login_hash text)
returns text language plpgsql security definer set search_path=pg_catalog as $$
declare pid text;login public.pvp_acct_devices;
begin
 if p_raw is null or p_expected is null then return null;end if;
 if p_raw ~ '^dev:[0-9a-f]{24}$' then
   select * into login from public.pvp_acct_devices where dev=p_raw for share;
   if not found then
     perform pg_advisory_xact_lock(hashtextextended('material-login:'||p_raw,0));
     select * into login from public.pvp_acct_devices where dev=p_raw for share;
   end if;
   if found then
     if login.expires_at<=clock_timestamp() or p_login_hash is null or p_login_hash !~ '^[0-9a-f]{64}$' or login.token_hash is distinct from p_login_hash then return null;end if;
   elsif p_login_hash is not null then return null;end if;
 elsif p_raw ~ '^wallet:[1-9A-HJ-NP-Za-km-z]{32,44}$' then
   if p_login_hash is null or p_login_hash !~ '^[0-9a-f]{64}$' then return null;end if;
   perform 1 from public.pvp_sessions where token_hash=p_login_hash and wallet=substr(p_raw,8) and expires_at>clock_timestamp() for share;
   if not found then return null;end if;
 else return null;end if;
 pid:=public.pvp_main(p_raw);
 if pid is distinct from p_expected then return null;end if;
 return pid;
end $$;


-- Isolated compatibility foundation; no existing route changed and no purchase enabled.
-- A canonical snapshot receipt is created only in the transaction that writes the
-- exact profile. A cursor cannot claim an earlier or different browser save.
create table public.pfp_snapshot_receipt_v1 (
  raw_id text primary key,
  main_id text not null,
  lane text not null check(lane in ('device','wallet','wallet_linked')),
  proof_hash text,
  seq bigint not null check(seq between 1 and 9007199254740991),
  request_id uuid not null,
  payload_hash text not null check(payload_hash ~ '^[a-f0-9]{64}$'),
  base_at timestamptz not null,
  committed_at timestamptz not null,
  receipt jsonb not null
);
alter table public.pfp_snapshot_receipt_v1 enable row level security;
revoke all on public.pfp_snapshot_receipt_v1 from public,anon,authenticated;
revoke all on public.pfp_snapshot_receipt_v1 from service_role;

create function public.pfp_snapshot_commit_v1(
 p_raw text,p_expected text,p_lane text,p_proof text,p_seq bigint,p_req uuid,p_hash text,
 p_base_at timestamptz,p_expected_rev integer,p_prev jsonb,p_next jsonb
) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare d public.pvp_dev_profiles%rowtype; w public.pvp_profiles%rowtype;
 q public.pfp_snapshot_receipt_v1%rowtype;
 nowrow jsonb; nextrow jsonb; ack jsonb; st timestamptz; valid_q boolean;
begin
 if p_raw is null or p_expected is null or p_lane is null
 or p_seq is null or p_seq not between 1 and 9007199254740991
 or p_req is null or p_hash is null or p_hash !~ '^[a-f0-9]{64}$'
 or p_base_at is null or p_expected_rev is null
 or jsonb_typeof(p_prev) is distinct from 'object'
 or jsonb_typeof(p_next) is distinct from 'object'
 then return jsonb_build_object('status','invalid');end if;
 -- Account and owner paths are separate; a snapshot must never replace a
 -- password-account or shared owner's delta pot.
 if p_lane='device' then
   if p_raw !~ '^dev:[a-f0-9]{24}$' or p_proof is not null
      or exists(select 1 from public.pvp_acct_devices where dev=p_raw and expires_at>clock_timestamp())
   then return jsonb_build_object('status','identity_changed');end if;
 elsif p_lane in ('wallet','wallet_linked') then
   if p_raw !~ '^wallet:[1-9A-HJ-NP-Za-km-z]{32,44}$' or p_proof is null or p_proof !~ '^[a-f0-9]{64}$'
   then return jsonb_build_object('status','identity_changed');end if;
   perform 1 from public.pvp_sessions where token_hash=p_proof and wallet=substr(p_raw,8) and expires_at>clock_timestamp() for share;
   if not found then return jsonb_build_object('status','identity_changed');end if;
 else return jsonb_build_object('status','invalid');end if;
 if public.pvp_main(p_raw) is distinct from p_expected
    or exists(select 1 from public.pvp_alias where main=p_expected)
 then return jsonb_build_object('status','identity_changed');end if;
 if p_lane='wallet' then
   if p_expected<>p_raw then return jsonb_build_object('status','identity_changed');end if;
   select * into w from public.pvp_profiles where id=p_expected and wallet=substr(p_raw,8) for update;
   if not found then return jsonb_build_object('status','missing_profile');end if;
   nowrow:=to_jsonb(w);
 else
   if p_expected !~ '^dev:[a-f0-9]{24}$' then return jsonb_build_object('status','identity_changed');end if;
   select * into d from public.pvp_dev_profiles where id=p_expected for update;
   if not found then return jsonb_build_object('status','missing_profile');end if;
   nowrow:=to_jsonb(d);
 end if;
 -- Re-resolve after obtaining the row lock. Do not seed, merge, move,
 -- or enroll an account here. Link changes use a separate migration protocol.
 if public.pvp_main(p_raw) is distinct from p_expected
    or exists(select 1 from public.pvp_alias where main=p_expected)
    or (p_lane='device' and exists(select 1 from public.pvp_acct_devices where dev=p_raw and expires_at>clock_timestamp()))
 then return jsonb_build_object('status','identity_changed');end if;
 select * into q from public.pfp_snapshot_receipt_v1 where raw_id=p_raw for update;
 valid_q:=found and q.main_id=p_expected and q.lane=p_lane and q.proof_hash is not distinct from p_proof;
 if valid_q then
   if p_seq=q.seq then
     if q.receipt->>'kind' is distinct from 'snapshot' or q.request_id<>p_req or q.payload_hash<>p_hash or q.base_at<>p_base_at
     then return jsonb_build_object('status','request_conflict');end if;
     return q.receipt||jsonb_build_object('status','replayed','cursor_current',
       (nowrow->>'updated_at')::timestamptz=q.committed_at and (nowrow->>'shop_rev')::int=(q.receipt->>'rev')::int);
   end if;
   if p_seq<>q.seq+1 then return jsonb_build_object('status','sequence_conflict');end if;
   if p_base_at<>q.committed_at then return jsonb_build_object('status','base_conflict');end if;
 elsif p_seq<>1 then return jsonb_build_object('status','sequence_conflict');end if;
 -- The *actual* complete row observed by the service must still match,
 -- including counters, gear, pending gold and upgrade state.
 if nowrow is distinct from p_prev or (nowrow->>'updated_at')::timestamptz<>p_base_at
    or (nowrow->>'shop_rev')::int<>p_expected_rev
 then return jsonb_build_object('status','profile_changed');end if;
 if p_next->>'gold' is null or (p_next->>'gold')::int not between 0 and 10000000
    or jsonb_typeof(p_next->'upgrades') is distinct from 'object'
    or jsonb_typeof(p_next->'gear') is distinct from 'object'
    or (p_lane='wallet' and jsonb_typeof(p_next->'skins') is distinct from 'object')
    or (p_lane<>'wallet' and jsonb_typeof(p_next->'skin') is distinct from 'string')
 then return jsonb_build_object('status','invalid');end if;
 -- Explicit allowlist: the Edge still enforces pace, costs, ownership and
 -- prestige. The caller cannot change ids, shop_rev, wallet, or pending gold.
 st:=greatest(clock_timestamp(),p_base_at+interval '1 microsecond');
 if p_lane='wallet' then
   w:=jsonb_populate_record(w,p_next);
   update public.pvp_profiles set gold=w.gold,upgrades=w.upgrades,skins=w.skins,gear=w.gear,
     kills=w.kills,deaths=w.deaths,bot_kills=w.bot_kills,harbor_kills=w.harbor_kills,boss_kills=w.boss_kills,battery_hits=w.battery_hits,
     updated_at=st where id=p_expected returning to_jsonb(pvp_profiles.*) into nextrow;
 else
   d:=jsonb_populate_record(d,p_next);
   update public.pvp_dev_profiles set gold=d.gold,upgrades=d.upgrades,skin=d.skin,gear=d.gear,
     kills=d.kills,deaths=d.deaths,bot_kills=d.bot_kills,harbor_kills=d.harbor_kills,boss_kills=d.boss_kills,battery_hits=d.battery_hits,
     updated_at=st where id=p_expected returning to_jsonb(pvp_dev_profiles.*) into nextrow;
 end if;
 ack:=jsonb_build_object('kind','snapshot','seq',p_seq,'request_id',p_req,'base_at',p_base_at,
   'cursor',st,'scope',p_expected,'lane',p_lane,'gold',(nextrow->>'gold')::int,'rev',p_expected_rev,
   'levels',nextrow->'upgrades','skin',coalesce(nextrow->'skin',nextrow->'skins'->'equipped'),'gear',nextrow->'gear',
   'stats',jsonb_build_object('kills',nextrow->'kills','deaths',nextrow->'deaths','botKills',nextrow->'bot_kills',
       'harborKills',nextrow->'harbor_kills','bossKills',nextrow->'boss_kills','batteryHits',nextrow->'battery_hits'));
 insert into public.pfp_snapshot_receipt_v1(raw_id,main_id,lane,proof_hash,seq,request_id,payload_hash,base_at,committed_at,receipt)
 values(p_raw,p_expected,p_lane,p_proof,p_seq,p_req,p_hash,p_base_at,st,ack)
 on conflict(raw_id) do update set main_id=excluded.main_id,lane=excluded.lane,proof_hash=excluded.proof_hash,
 seq=excluded.seq,request_id=excluded.request_id,payload_hash=excluded.payload_hash,base_at=excluded.base_at,
 committed_at=excluded.committed_at,receipt=excluded.receipt;
 return ack||jsonb_build_object('status','committed','cursor_current',true);
end $$;
revoke all on function public.pfp_snapshot_commit_v1(text,text,text,text,bigint,uuid,text,timestamptz,integer,jsonb,jsonb) from public,anon,authenticated;
revoke execute on function public.pfp_snapshot_commit_v1(text,text,text,text,bigint,uuid,text,timestamptz,integer,jsonb,jsonb) from service_role;

-- Held owner-group delta bridge using the exact current campaign group sync.
-- Preserve the group's existing pace timestamp; a separate receipt cursor
-- advances on each successful request, including zero/negative deltas.
create table public.pfp_group_receipt_v1(
 raw_id text primary key,main_id text not null,seq bigint not null check(seq between 1 and 9007199254740991),
 request_id uuid not null,payload_hash text not null,base_cursor uuid, cursor uuid not null,
 receipt jsonb not null
);
alter table public.pfp_group_receipt_v1 enable row level security;
revoke all on public.pfp_group_receipt_v1 from public,anon,authenticated,service_role;
create function public.pfp_group_sync_receipt_v1(
 p_raw text,p_main text,p_login_hash text,p_seq bigint,p_req uuid,p_hash text,
 p_base uuid,p_delta int,p_gold int,p_levels jsonb,p_seen int
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare g public.pvp_group_saves%rowtype;q public.pfp_group_receipt_v1%rowtype;a jsonb;r jsonb;c uuid;
begin
 if p_seq is null or p_seq not between 1 and 9007199254740991 or p_req is null
 or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_raw !~ '^dev:[a-f0-9]{24}$'
 or p_delta is null or p_delta not between -10000000 and 10000000
 or p_gold is null or p_gold not between 0 and 10000000
 or jsonb_typeof(p_levels) is distinct from 'object' or p_seen is null then
 return jsonb_build_object('status','invalid');end if;
 if pfp_materials_v1.canonical(p_raw,p_main,p_login_hash) is distinct from p_main
 or not exists(select 1 from public.pvp_alias where main=p_main)
 then return jsonb_build_object('status','identity_changed');end if;
 -- Existing device first-sync semantics are NOT used for adoption. Actual
 -- first-time device still uses old group_sync; a prepared receipt requires
 -- membership and a local durable acknowledgement of this canonical state.
 select * into g from public.pvp_group_saves where main=p_main and p_raw=any(devs) for update;
 if not found then return jsonb_build_object('status','not_prepared');end if;
 select * into q from public.pfp_group_receipt_v1 where raw_id=p_raw for update;
 if found then
   if q.main_id<>p_main then return jsonb_build_object('status','identity_changed');end if;
   if p_seq=q.seq then
     if q.request_id<>p_req or q.payload_hash<>p_hash or q.base_cursor is distinct from p_base
     or q.receipt->>'kind' is distinct from 'group_save'
     then return jsonb_build_object('status','request_conflict');end if;
     return q.receipt||jsonb_build_object('status','replayed','cursor_current',
       to_jsonb(g) is not distinct from q.receipt->'group_row');
   end if;
   if p_seq<>q.seq+1 or p_base is distinct from q.cursor then return jsonb_build_object('status','sequence_conflict');end if;
 else
   -- A zero-delta exact match can make a receipt, but does not prove any
   -- offline legacy tabs have adopted it; the material enrollment stays OFF.
   if p_seq<>1 or p_base is not null or p_delta<>0 or p_gold<>g.gold
      or p_levels is distinct from g.upgrades
   then return jsonb_build_object('status','not_prepared');end if;
 end if;
 r:=public.pvp_campaign_group_sync(p_raw,p_gold,p_delta,p_levels,1000000,100000,p_seen);
 if r->>'ok' is distinct from 'true' then return jsonb_build_object('status','save_denied','why',r->>'why');end if;
 select * into g from public.pvp_group_saves where main=p_main;
 c:=gen_random_uuid();
 a:=jsonb_build_object('kind','group_save','scope',p_main,'seq',p_seq,'request_id',p_req,'base_at',p_base,'cursor',c,
 'gold',g.gold,'levels',g.upgrades,'prestige',r->'prestige','group_row',to_jsonb(g));
 insert into public.pfp_group_receipt_v1(raw_id,main_id,seq,request_id,payload_hash,base_cursor,cursor,receipt)
 values(p_raw,p_main,p_seq,p_req,p_hash,p_base,c,a)
 on conflict(raw_id) do update set main_id=excluded.main_id,seq=excluded.seq,request_id=excluded.request_id,payload_hash=excluded.payload_hash,
 base_cursor=excluded.base_cursor,cursor=excluded.cursor,receipt=excluded.receipt;
 return a||jsonb_build_object('status','committed','cursor_current',true);
end $$;
revoke all on function public.pfp_group_sync_receipt_v1(text,text,text,bigint,uuid,text,uuid,int,int,jsonb,int) from public,anon,authenticated;
revoke execute on function public.pfp_group_sync_receipt_v1(text,text,text,bigint,uuid,text,uuid,int,int,jsonb,int) from service_role;

-- HELD: integration of existing economic-effect ledger with exact versioned
-- saves. Existing non-enrolled profiles are untouched. This does not enable
-- enrollment or permit a legacy snapshot to create ship upgrades from nothing.
alter table pfp_materials_v1.economic_effect drop constraint economic_effect_source_check;
alter table pfp_materials_v1.economic_effect add constraint economic_effect_source_check
 check(source in('island','inventory','pet','prestige','verified_gain','shop','house','wish','waves','map','holder','gift','parrot_equip','storage','pot','casino','snapshot_sync','account_sync','group_sync','admin_self'));

create function pfp_materials_v1.sync_save(p_pid text,p_store text,p_source text,p_event text,p_gold int,p_rev int,p_levels jsonb)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
declare e pfp_materials_v1.enrollment; k text; g integer;lv jsonb;rv int;pr int;
begin
 select * into e from pfp_materials_v1.enrollment where player_id=p_pid for update;
 if not found then return false;end if;
 if not e.compatible or p_store is distinct from e.store
 or p_source not in ('snapshot_sync','account_sync','group_sync')
 or jsonb_typeof(p_levels) is distinct from 'object'
 then raise exception 'material save not compatible' using errcode='23514';end if;
 -- Caller already holds the corresponding profile row lock. Check exact
 -- existing mirrored state even on a zero-delta save.
 if p_store='group' then select gold,upgrades into g,lv from public.pvp_group_saves where main=p_pid;
 elsif p_store='wallet' then select gold,upgrades,shop_rev into g,lv,rv from public.pvp_profiles where id=p_pid;
 else select gold,upgrades,shop_rev into g,lv,rv from public.pvp_dev_profiles where id=p_pid;end if;
 select level into pr from public.pvp_prestige where player_id=p_pid;pr:=coalesce(pr,0);
 if g is distinct from e.gold or lv is distinct from e.levels or
   (p_store<>'group' and rv is distinct from e.profile_rev) or pr is distinct from e.prestige
 then raise exception 'material save reconciliation required' using errcode='23514';end if;
 -- A versioned save can use normal paid game earnings, but cannot silently
 -- install a tier. Direct Workshop bundles must have a separate receipt
 -- during coexistence, rather than relying on client-supplied level fields.
 for k in select x from (select jsonb_object_keys(e.levels)x union select jsonb_object_keys(p_levels)x) s loop
   if coalesce((e.levels->>k)::int,0) is distinct from coalesce((p_levels->>k)::int,0) then
      raise exception 'material install must have its own receipt' using errcode='23514';
   end if;
 end loop;
 if p_store<>'group' and p_rev is distinct from e.profile_rev then
    raise exception 'material save revision changed' using errcode='23514';end if;
 if p_gold is distinct from e.gold then
   perform pfp_materials_v1.mirror(p_pid,p_store,p_source,p_event,p_gold,p_rev,null,null);
 end if;
 return true;
end $$;
revoke all on function pfp_materials_v1.sync_save(text,text,text,text,int,int,jsonb) from public,anon,authenticated,service_role;

create or replace function public.pfp_snapshot_commit_v1(
 p_raw text,p_expected text,p_lane text,p_proof text,p_seq bigint,p_req uuid,p_hash text,
 p_base_at timestamptz,p_expected_rev integer,p_prev jsonb,p_next jsonb
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare d public.pvp_dev_profiles%rowtype; w public.pvp_profiles%rowtype;
 q public.pfp_snapshot_receipt_v1%rowtype;
 nowrow jsonb; nextrow jsonb; ack jsonb; st timestamptz; valid_q boolean; enrolled boolean;
begin
 if p_raw is null or p_expected is null or p_lane is null
 or p_seq is null or p_seq not between 1 and 9007199254740991
 or p_req is null or p_hash is null or p_hash !~ '^[a-f0-9]{64}$'
 or p_base_at is null or p_expected_rev is null
 or jsonb_typeof(p_prev) is distinct from 'object'
 or jsonb_typeof(p_next) is distinct from 'object'
 then return jsonb_build_object('status','invalid');end if;
 -- Account and owner paths are separate; a snapshot must never replace a
 -- password-account or shared owner's delta pot.
 if p_lane='device' then
   if p_raw !~ '^dev:[a-f0-9]{24}$' or p_proof is not null
      or exists(select 1 from public.pvp_acct_devices where dev=p_raw and expires_at>clock_timestamp())
   then return jsonb_build_object('status','identity_changed');end if;
 elsif p_lane in ('wallet','wallet_linked') then
   if p_raw !~ '^wallet:[1-9A-HJ-NP-Za-km-z]{32,44}$' or p_proof is null or p_proof !~ '^[a-f0-9]{64}$'
   then return jsonb_build_object('status','identity_changed');end if;
   perform 1 from public.pvp_sessions where token_hash=p_proof and wallet=substr(p_raw,8) and expires_at>clock_timestamp() for share;
   if not found then return jsonb_build_object('status','identity_changed');end if;
 else return jsonb_build_object('status','invalid');end if;
 if public.pvp_main(p_raw) is distinct from p_expected
    or exists(select 1 from public.pvp_alias where main=p_expected)
 then return jsonb_build_object('status','identity_changed');end if;
 if p_lane='wallet' then
   if p_expected<>p_raw then return jsonb_build_object('status','identity_changed');end if;
   select * into w from public.pvp_profiles where id=p_expected and wallet=substr(p_raw,8) for update;
   if not found then return jsonb_build_object('status','missing_profile');end if;
   nowrow:=to_jsonb(w);
 else
   if p_expected !~ '^dev:[a-f0-9]{24}$' then return jsonb_build_object('status','identity_changed');end if;
   select * into d from public.pvp_dev_profiles where id=p_expected for update;
   if not found then return jsonb_build_object('status','missing_profile');end if;
   nowrow:=to_jsonb(d);
 end if;
 -- Re-resolve after obtaining the row lock. Do not seed, merge, move,
 -- or enroll an account here. Link changes use a separate migration protocol.
 if public.pvp_main(p_raw) is distinct from p_expected
    or exists(select 1 from public.pvp_alias where main=p_expected)
    or (p_lane='device' and exists(select 1 from public.pvp_acct_devices where dev=p_raw and expires_at>clock_timestamp()))
 then return jsonb_build_object('status','identity_changed');end if;
 select * into q from public.pfp_snapshot_receipt_v1 where raw_id=p_raw for update;
 valid_q:=found and q.main_id=p_expected and q.lane=p_lane and q.proof_hash is not distinct from p_proof;
 if valid_q then
   if p_seq=q.seq then
     if q.receipt->>'kind' is distinct from 'snapshot' or q.request_id<>p_req or q.payload_hash<>p_hash or q.base_at<>p_base_at
     then return jsonb_build_object('status','request_conflict');end if;
     return q.receipt||jsonb_build_object('status','replayed','cursor_current',
       (nowrow->>'updated_at')::timestamptz=q.committed_at and (nowrow->>'shop_rev')::int=(q.receipt->>'rev')::int);
   end if;
   if p_seq<>q.seq+1 then return jsonb_build_object('status','sequence_conflict');end if;
   if p_base_at<>q.committed_at then return jsonb_build_object('status','base_conflict');end if;
 elsif p_seq<>1 then return jsonb_build_object('status','sequence_conflict');end if;
 -- The *actual* complete row observed by the service must still match,
 -- including counters, gear, pending gold and upgrade state.
 if nowrow is distinct from p_prev or (nowrow->>'updated_at')::timestamptz<>p_base_at
    or (nowrow->>'shop_rev')::int<>p_expected_rev
 then return jsonb_build_object('status','profile_changed');end if;
 if p_next->>'gold' is null or (p_next->>'gold')::int not between 0 and 10000000
    or jsonb_typeof(p_next->'upgrades') is distinct from 'object'
    or jsonb_typeof(p_next->'gear') is distinct from 'object'
    or (p_lane='wallet' and jsonb_typeof(p_next->'skins') is distinct from 'object')
    or (p_lane<>'wallet' and jsonb_typeof(p_next->'skin') is distinct from 'string')
 then return jsonb_build_object('status','invalid');end if;
 -- Explicit allowlist: the Edge still enforces pace, costs, ownership and
 -- prestige. The caller cannot change ids, shop_rev, wallet, or pending gold.
 enrolled:=pfp_materials_v1.sync_save(p_expected,case when p_lane='wallet' then 'wallet' else 'dev' end,
    'snapshot_sync',p_req::text,(p_next->>'gold')::int,p_expected_rev,p_next->'upgrades');
 if enrolled then p_next:=jsonb_set(p_next,'{upgrades}',nowrow->'upgrades',true);end if;
 st:=greatest(clock_timestamp(),p_base_at+interval '1 microsecond');
 if p_lane='wallet' then
   w:=jsonb_populate_record(w,p_next);
   update public.pvp_profiles set gold=w.gold,upgrades=w.upgrades,skins=w.skins,gear=w.gear,
     kills=w.kills,deaths=w.deaths,bot_kills=w.bot_kills,harbor_kills=w.harbor_kills,boss_kills=w.boss_kills,battery_hits=w.battery_hits,
     updated_at=st where id=p_expected returning to_jsonb(pvp_profiles.*) into nextrow;
 else
   d:=jsonb_populate_record(d,p_next);
   update public.pvp_dev_profiles set gold=d.gold,upgrades=d.upgrades,skin=d.skin,gear=d.gear,
     kills=d.kills,deaths=d.deaths,bot_kills=d.bot_kills,harbor_kills=d.harbor_kills,boss_kills=d.boss_kills,battery_hits=d.battery_hits,
     updated_at=st where id=p_expected returning to_jsonb(pvp_dev_profiles.*) into nextrow;
 end if;
 ack:=jsonb_build_object('kind','snapshot','seq',p_seq,'request_id',p_req,'base_at',p_base_at,
   'cursor',st,'scope',p_expected,'lane',p_lane,'gold',(nextrow->>'gold')::int,'rev',p_expected_rev,
   'levels',nextrow->'upgrades','skin',coalesce(nextrow->'skin',nextrow->'skins'->'equipped'),'gear',nextrow->'gear',
   'stats',jsonb_build_object('kills',nextrow->'kills','deaths',nextrow->'deaths','botKills',nextrow->'bot_kills',
       'harborKills',nextrow->'harbor_kills','bossKills',nextrow->'boss_kills','batteryHits',nextrow->'battery_hits'));
 insert into public.pfp_snapshot_receipt_v1(raw_id,main_id,lane,proof_hash,seq,request_id,payload_hash,base_at,committed_at,receipt)
 values(p_raw,p_expected,p_lane,p_proof,p_seq,p_req,p_hash,p_base_at,st,ack)
 on conflict(raw_id) do update set main_id=excluded.main_id,lane=excluded.lane,proof_hash=excluded.proof_hash,
 seq=excluded.seq,request_id=excluded.request_id,payload_hash=excluded.payload_hash,base_at=excluded.base_at,
 committed_at=excluded.committed_at,receipt=excluded.receipt;
 return ack||jsonb_build_object('status','committed','cursor_current',true);
end $$;
revoke all on function public.pfp_snapshot_commit_v1(text,text,text,text,bigint,uuid,text,timestamptz,integer,jsonb,jsonb) from public,anon,authenticated;
revoke execute on function public.pfp_snapshot_commit_v1(text,text,text,text,bigint,uuid,text,timestamptz,integer,jsonb,jsonb) from service_role;

-- Additive and OFF: no existing sync path, account enrollment, stock grant,
-- or legacy save writer changes. Install only on the isolated fixture.
-- A single bounded receipt per device; no growing per-save history.
create table if not exists public.pfp_acct_sync_receipt_v2(
 dev text primary key,
 main text not null,
 token_hash text not null,
 seq bigint not null check (seq>0),
 request_id text not null,
 payload_sha256 text not null,
 base_at timestamptz not null,
 committed_at timestamptz not null,
 receipt jsonb not null
);
alter table public.pfp_acct_sync_receipt_v2 enable row level security;
revoke all on table public.pfp_acct_sync_receipt_v2 from public,anon,authenticated;
revoke all on table public.pfp_acct_sync_receipt_v2 from service_role;

create or replace function public.pfp_acct_sync_commit_v2(
 p_dev text,p_main text,p_token_hash text,p_seq bigint,p_request_id text,p_payload_sha256 text,
 p_base_at timestamptz,p_expected_gold integer,p_expected_rev integer,p_expected_updated_at timestamptz,
 p_expected_last jsonb,p_next jsonb,p_next_last jsonb,p_exp timestamptz,p_pend integer
) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare
 r public.pvp_dev_profiles%rowtype;
 d public.pvp_acct_devices%rowtype;
 q public.pfp_acct_sync_receipt_v2%rowtype;
 result text;
 confirmed jsonb;
 valid_receipt boolean; enrolled boolean;
begin
 if p_seq is null or p_seq<1 or p_seq>9007199254740991
   or p_request_id is null or p_request_id !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   or p_payload_sha256 is null or p_payload_sha256 !~ '^[0-9a-f]{64}$'
   or p_base_at is null or p_pend is null or p_pend not between 0 and 10000000
 then return jsonb_build_object('status','invalid'); end if;
 -- Same lock order as the V1 transaction and stock debit, then receipt.
 select * into r from public.pvp_dev_profiles where id=p_main for update;
 if not found then return jsonb_build_object('status','missing_profile'); end if;
 select * into d from public.pvp_acct_devices where dev=p_dev for update;
 if not found or d.main is distinct from p_main or d.token_hash is distinct from p_token_hash
   or d.expires_at is null or d.expires_at<=clock_timestamp()
 then return jsonb_build_object('status','identity_changed'); end if;
 select * into q from public.pfp_acct_sync_receipt_v2 where dev=p_dev for update;
 valid_receipt := found and q.token_hash is not distinct from p_token_hash and q.main is not distinct from p_main;
 if valid_receipt then
   if p_seq=q.seq then
     if q.receipt->>'kind' is distinct from 'save' or q.request_id<>p_request_id or q.payload_sha256<>p_payload_sha256 or q.base_at<>p_base_at
     then return jsonb_build_object('status','request_conflict'); end if;
     -- Recovery never writes and never returns a new current/account state as
     -- if it were the response to the old request.
     return q.receipt || jsonb_build_object('status','replayed',
       'cursor_current',d.last_at=q.committed_at and d.last is not distinct from q.receipt->'mirror');
   end if;
   if p_seq<=q.seq or p_seq<>q.seq+1 then return jsonb_build_object('status','sequence_conflict'); end if;
   if p_base_at<>q.committed_at then return jsonb_build_object('status','base_conflict'); end if;
 else
   -- Only a previously authenticated, explicitly acknowledged cursor may use
   -- seq1; merely asking for the current cursor is NOT proof of adoption.
   if p_seq<>1 then return jsonb_build_object('status','sequence_conflict'); end if;
 end if;
 if d.last_at is distinct from p_base_at or d.last is distinct from p_expected_last
 then return jsonb_build_object('status','mirror_changed'); end if;
 if r.gold is distinct from p_expected_gold or r.shop_rev is distinct from p_expected_rev
   or r.updated_at is distinct from p_expected_updated_at
 then return jsonb_build_object('status','profile_changed'); end if;
 -- Only the verified V2 sequenced operation can mirror an enrolled save.
 -- The deployed V1 function remains unchanged: a legacy direct V1 call
 -- cannot alter an enrolled canonical balance under the deferred fence.
 enrolled:=pfp_materials_v1.sync_save(p_main,'dev','account_sync',p_request_id,
   (p_next->>'gold')::int,p_expected_rev,p_next->'upgrades');
 if enrolled then p_next:=jsonb_set(p_next,'{upgrades}',r.upgrades,true);end if;
 result:=public.pfp_acct_sync_commit_v1(p_dev,p_main,p_token_hash,p_expected_gold,p_expected_rev,
   p_expected_updated_at,p_expected_last,p_base_at,p_next,p_next_last,p_exp);
 if result<>'committed' then
   if enrolled then raise exception using errcode='P0001',message='versioned material save did not commit';end if;
   return jsonb_build_object('status',result);
 end if;
 select * into d from public.pvp_acct_devices where dev=p_dev;
 select * into r from public.pvp_dev_profiles where id=p_main;
 confirmed:=jsonb_build_object('kind','save','seq',p_seq,'request_id',p_request_id,
   'base_at',p_base_at,'cursor',d.last_at,'mirror',d.last,'gold',r.gold,'rev',r.shop_rev,
   'pend',p_pend,'levels',r.upgrades,'skin',r.skin,'gear',r.gear);
 insert into public.pfp_acct_sync_receipt_v2(dev,main,token_hash,seq,request_id,payload_sha256,base_at,committed_at,receipt)
 values(p_dev,p_main,p_token_hash,p_seq,p_request_id,p_payload_sha256,p_base_at,d.last_at,confirmed)
 on conflict(dev) do update set main=excluded.main,token_hash=excluded.token_hash,seq=excluded.seq,
   request_id=excluded.request_id,payload_sha256=excluded.payload_sha256,base_at=excluded.base_at,
   committed_at=excluded.committed_at,receipt=excluded.receipt;
 return confirmed||jsonb_build_object('status','committed','cursor_current',true);
end;
$$;
revoke all on function public.pfp_acct_sync_commit_v2(text,text,text,bigint,text,text,timestamptz,integer,integer,timestamptz,jsonb,jsonb,jsonb,timestamptz,integer) from public,anon,authenticated;
revoke execute on function public.pfp_acct_sync_commit_v2(text,text,text,bigint,text,text,timestamptz,integer,integer,timestamptz,jsonb,jsonb,jsonb,timestamptz,integer) from service_role;

create or replace function public.pfp_group_sync_receipt_v1(
 p_raw text,p_main text,p_login_hash text,p_seq bigint,p_req uuid,p_hash text,
 p_base uuid,p_delta int,p_gold int,p_levels jsonb,p_seen int
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare g public.pvp_group_saves%rowtype;q public.pfp_group_receipt_v1%rowtype;a jsonb;r jsonb;c uuid;pr integer;next_gold integer;
begin
 if p_seq is null or p_seq not between 1 and 9007199254740991 or p_req is null
 or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_raw !~ '^dev:[a-f0-9]{24}$'
 or p_delta is null or p_delta not between -10000000 and 10000000
 or p_gold is null or p_gold not between 0 and 10000000
 or jsonb_typeof(p_levels) is distinct from 'object' or p_seen is null then
 return jsonb_build_object('status','invalid');end if;
 if pfp_materials_v1.canonical(p_raw,p_main,p_login_hash) is distinct from p_main
 or not exists(select 1 from public.pvp_alias where main=p_main)
 then return jsonb_build_object('status','identity_changed');end if;
 -- Existing device first-sync semantics are NOT used for adoption. Actual
 -- first-time device still uses old group_sync; a prepared receipt requires
 -- membership and a local durable acknowledgement of this canonical state.
 select * into g from public.pvp_group_saves where main=p_main and p_raw=any(devs) for update;
 if not found then return jsonb_build_object('status','not_prepared');end if;
 select * into q from public.pfp_group_receipt_v1 where raw_id=p_raw for update;
 if found then
   if q.main_id<>p_main then return jsonb_build_object('status','identity_changed');end if;
   if p_seq=q.seq then
     if q.request_id<>p_req or q.payload_hash<>p_hash or q.base_cursor is distinct from p_base
     or q.receipt->>'kind' is distinct from 'group_save'
     then return jsonb_build_object('status','request_conflict');end if;
     return q.receipt||jsonb_build_object('status','replayed','cursor_current',
       to_jsonb(g) is not distinct from q.receipt->'group_row');
   end if;
   if p_seq<>q.seq+1 or p_base is distinct from q.cursor then return jsonb_build_object('status','sequence_conflict');end if;
 else
   -- A zero-delta exact match can make a receipt, but does not prove any
   -- offline legacy tabs have adopted it; the material enrollment stays OFF.
   if p_seq<>1 or p_base is not null or p_delta<>0 or p_gold<>g.gold
      or exists(select 1 from (select jsonb_object_keys(p_levels) k union select jsonb_object_keys(g.upgrades) k) s where coalesce(p_levels->s.k,'0'::jsonb) is distinct from coalesce(g.upgrades->s.k,'0'::jsonb))
   then return jsonb_build_object('status','not_prepared');end if;
   p_levels:=g.upgrades;
 end if;
 if exists(select 1 from pfp_materials_v1.enrollment where player_id=p_main) then
   -- Same existing owner-group cap and positive-delta pace; exact already
   -- seeded device means no new local gold seed. The group receipt prevents
   -- duplicate application. Do not rewrite canonical sparse upgrade JSON.
   select level into pr from public.pvp_prestige where player_id=p_main;pr:=coalesce(pr,0);
   if p_seen<pr then p_levels:=g.upgrades;end if;
   if p_delta>1000000+round(100000*least(60,extract(epoch from now()-g.updated_at)/60))::int
     then return jsonb_build_object('status','save_denied','why','gold gained too fast');end if;
   next_gold:=least(10000000,greatest(0,g.gold+p_delta));
   perform pfp_materials_v1.sync_save(p_main,'group','group_sync',p_req::text,next_gold,null,p_levels);
   update public.pvp_group_saves set gold=next_gold,updated_at=case when p_delta>0 then now() else g.updated_at end where main=p_main;
   r:=jsonb_build_object('ok',true,'prestige',pr);
 else
 r:=public.pvp_campaign_group_sync(p_raw,p_gold,p_delta,p_levels,1000000,100000,p_seen);
 end if;
 if r->>'ok' is distinct from 'true' then return jsonb_build_object('status','save_denied','why',r->>'why');end if;
 select * into g from public.pvp_group_saves where main=p_main;
 c:=gen_random_uuid();
 a:=jsonb_build_object('kind','group_save','scope',p_main,'seq',p_seq,'request_id',p_req,'base_at',p_base,'cursor',c,
 'gold',g.gold,'levels',g.upgrades,'prestige',r->'prestige','profileRev',coalesce((select e.profile_rev from pfp_materials_v1.enrollment e where e.player_id=p_main),0),'group_row',to_jsonb(g));
 insert into public.pfp_group_receipt_v1(raw_id,main_id,seq,request_id,payload_hash,base_cursor,cursor,receipt)
 values(p_raw,p_main,p_seq,p_req,p_hash,p_base,c,a)
 on conflict(raw_id) do update set main_id=excluded.main_id,seq=excluded.seq,request_id=excluded.request_id,payload_hash=excluded.payload_hash,
 base_cursor=excluded.base_cursor,cursor=excluded.cursor,receipt=excluded.receipt;
 return a||jsonb_build_object('status','committed','cursor_current',true);
end $$;
revoke all on function public.pfp_group_sync_receipt_v1(text,text,text,bigint,uuid,text,uuid,int,int,jsonb,int) from public,anon,authenticated;
revoke execute on function public.pfp_group_sync_receipt_v1(text,text,text,bigint,uuid,text,uuid,int,int,jsonb,int) from service_role;

-- Isolated bridge: guest and wallet purchase/installation transactions use
-- the snapshot cursor from the exact acknowledged save. No production enable.
create function public.pfp_snapshot_parts_tx_v1(
 p_raw text,p_main text,p_lane text,p_proof_hash text,p_seq bigint,p_req uuid,p_hash text,
 p_base_at timestamptz,p_presence uuid,p_op jsonb
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare q public.pfp_snapshot_receipt_v1%rowtype; r jsonb; m jsonb; a jsonb; stamp timestamptz;
begin
 if p_seq is null or p_seq not between 2 and 9007199254740991 or p_req is null
 or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_base_at is null or p_presence is null
 or jsonb_typeof(p_op) is distinct from 'object' or p_lane not in ('device','wallet','wallet_linked')
 then return jsonb_build_object('status','invalid');end if;
 if p_lane='device' then
   if p_raw !~ '^dev:[a-f0-9]{24}$' or p_proof_hash is not null
      or exists(select 1 from public.pvp_acct_devices where dev=p_raw and expires_at>clock_timestamp())
   then return jsonb_build_object('status','identity_changed');end if;
 elsif p_raw !~ '^wallet:[1-9A-HJ-NP-Za-km-z]{32,44}$' or p_proof_hash is null then
   return jsonb_build_object('status','identity_changed');
 end if;
 if pfp_materials_v1.canonical(p_raw,p_main,p_proof_hash) is distinct from p_main
 or exists(select 1 from public.pvp_alias where main=p_main)
 then return jsonb_build_object('status','identity_changed');end if;
 -- Same profile→receipt→material lock order as the snapshot commit path.
 if p_lane='wallet' then
   if p_main<>p_raw then return jsonb_build_object('status','identity_changed');end if;
   select to_jsonb(p) into r from public.pvp_profiles p where id=p_main for update;
 else
   if p_main !~ '^dev:[a-f0-9]{24}$' then return jsonb_build_object('status','identity_changed');end if;
   select to_jsonb(p) into r from public.pvp_dev_profiles p where id=p_main for update;
 end if;
 if not found then return jsonb_build_object('status','missing_profile');end if;
 select * into q from public.pfp_snapshot_receipt_v1 where raw_id=p_raw for update;
 if not found or q.main_id is distinct from p_main or q.lane is distinct from p_lane
 or q.proof_hash is distinct from p_proof_hash
 then return jsonb_build_object('status','not_prepared');end if;
 if p_seq=q.seq then
   if q.request_id<>p_req or q.payload_hash<>p_hash or q.base_at<>p_base_at
      or q.receipt->>'kind' is distinct from 'ship_parts'
      or q.receipt->'material_receipt'->'op' is distinct from p_op
      or q.receipt->>'proof' is distinct from p_presence::text
   then return jsonb_build_object('status','request_conflict');end if;
   return q.receipt||jsonb_build_object('status','replayed','cursor_current',
      (r->>'updated_at')::timestamptz=q.committed_at
      and (r->>'shop_rev')::int=(q.receipt->>'rev')::int
      and (r->>'gold')::int=(q.receipt->>'gold')::int);
 end if;
 if p_seq<>q.seq+1 then return jsonb_build_object('status','sequence_conflict');end if;
 -- Exact matching currently acknowledged state; never silently rebase.
 if p_base_at<>q.committed_at or (r->>'updated_at')::timestamptz<>q.committed_at
 or (r->>'shop_rev')::int<>(q.receipt->>'rev')::int
 or (r->>'gold')::int<>(q.receipt->>'gold')::int
 or r->'upgrades' is distinct from q.receipt->'levels'
 or coalesce((r->>'gold_pending')::int,0)<>0
 then return jsonb_build_object('status','save_not_acknowledged');end if;
 m:=public.pvp_ship_parts_tx_draft(p_raw,p_main,p_proof_hash,p_req::text,p_presence,p_op);
 if m->>'ok' is distinct from 'true' then return jsonb_build_object('status','purchase_denied','why',m->>'why');end if;
 if m->>'retry' is distinct from 'false' then return jsonb_build_object('status','request_conflict');end if;
 stamp:=greatest(clock_timestamp(),q.committed_at+interval '1 microsecond');
 if p_lane='wallet' then update public.pvp_profiles set updated_at=stamp where id=p_main returning to_jsonb(pvp_profiles.*) into r;
 else update public.pvp_dev_profiles set updated_at=stamp where id=p_main returning to_jsonb(pvp_dev_profiles.*) into r;end if;
 a:=jsonb_build_object('kind','ship_parts','seq',p_seq,'request_id',p_req,'base_at',p_base_at,
 'cursor',stamp,'scope',p_main,'lane',p_lane,'gold',(r->>'gold')::int,'rev',(r->>'shop_rev')::int,
 'levels',r->'upgrades','skin',coalesce(r->'skin',r->'skins'->'equipped'),'gear',r->'gear',
 'stats',jsonb_build_object('kills',r->'kills','deaths',r->'deaths','botKills',r->'bot_kills','harborKills',r->'harbor_kills','bossKills',r->'boss_kills','batteryHits',r->'battery_hits'),
 'proof',p_presence::text,'material_receipt',m->'receipt','material_state',m->'state');
 update public.pfp_snapshot_receipt_v1 set seq=p_seq,request_id=p_req,payload_hash=p_hash,
 base_at=p_base_at,committed_at=stamp,receipt=a where raw_id=p_raw;
 return a||jsonb_build_object('status','committed','cursor_current',true);
end $$;
revoke all on function public.pfp_snapshot_parts_tx_v1(text,text,text,text,bigint,uuid,text,timestamptz,uuid,jsonb) from public,anon,authenticated;
revoke execute on function public.pfp_snapshot_parts_tx_v1(text,text,text,text,bigint,uuid,text,timestamptz,uuid,jsonb) from service_role;

-- Owner/group stock transaction on the exact prior acknowledged shared pot.
-- Group's normal delta baseline is not changed by a purchase receipt replay.
create function public.pfp_group_parts_tx_v1(p_raw text,p_main text,p_login_hash text,
 p_seq bigint,p_req uuid,p_hash text,p_base uuid,p_presence uuid,p_op jsonb)
 returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare g public.pvp_group_saves%rowtype;q public.pfp_group_receipt_v1%rowtype;m jsonb;a jsonb;c uuid;
begin
 if p_seq is null or p_seq not between 2 and 9007199254740991 or p_req is null
 or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_base is null or p_presence is null
 or jsonb_typeof(p_op) is distinct from 'object' or p_raw !~ '^dev:[a-f0-9]{24}$'
 then return jsonb_build_object('status','invalid');end if;
 if pfp_materials_v1.canonical(p_raw,p_main,p_login_hash) is distinct from p_main
 or not exists(select 1 from public.pvp_alias where main=p_main)
 then return jsonb_build_object('status','identity_changed');end if;
 select * into g from public.pvp_group_saves where main=p_main and p_raw=any(devs) for update;
 if not found then return jsonb_build_object('status','not_prepared');end if;
 select * into q from public.pfp_group_receipt_v1 where raw_id=p_raw for update;
 if not found or q.main_id<>p_main then return jsonb_build_object('status','not_prepared');end if;
 if p_seq=q.seq then
   if q.request_id<>p_req or q.payload_hash<>p_hash or q.base_cursor is distinct from p_base
      or q.receipt->>'kind' is distinct from 'ship_parts' or q.receipt->>'proof' is distinct from p_presence::text
      or q.receipt->'material_receipt'->'op' is distinct from p_op
   then return jsonb_build_object('status','request_conflict');end if;
   return q.receipt||jsonb_build_object('status','replayed','cursor_current',to_jsonb(g) is not distinct from q.receipt->'group_row');
 end if;
 if p_seq<>q.seq+1 or p_base is distinct from q.cursor then return jsonb_build_object('status','sequence_conflict');end if;
 if to_jsonb(g) is distinct from q.receipt->'group_row' then return jsonb_build_object('status','save_not_acknowledged');end if;
 m:=public.pvp_ship_parts_tx_draft(p_raw,p_main,p_login_hash,p_req::text,p_presence,p_op);
 if m->>'ok' is distinct from 'true' then return jsonb_build_object('status','purchase_denied','why',m->>'why');end if;
 if m->>'retry' is distinct from 'false' then return jsonb_build_object('status','request_conflict');end if;
 select * into g from public.pvp_group_saves where main=p_main; c:=gen_random_uuid();
 a:=jsonb_build_object('kind','ship_parts','seq',p_seq,'request_id',p_req,'base_at',p_base,'cursor',c,
 'scope',p_main,'gold',g.gold,'levels',g.upgrades,'group_row',to_jsonb(g),'proof',p_presence::text,
 'material_receipt',m->'receipt','material_state',m->'state');
 update public.pfp_group_receipt_v1 set seq=p_seq,request_id=p_req,payload_hash=p_hash,
 base_cursor=p_base,cursor=c,receipt=a where raw_id=p_raw;
 return a||jsonb_build_object('status','committed','cursor_current',true);
end $$;
revoke all on function public.pfp_group_parts_tx_v1(text,text,text,bigint,uuid,text,uuid,uuid,jsonb) from public,anon,authenticated;
revoke execute on function public.pfp_group_parts_tx_v1(text,text,text,bigint,uuid,text,uuid,uuid,jsonb) from service_role;

-- Held password-account stock purchase/install wrapper. No activation,
-- no real account enrollment, no worker proof issuer. Uses recovered exact
-- material transaction and the latest immutable save receipt cursor.
-- Direct unversioned entrypoint stays inaccessible in this isolated build.
revoke execute on function public.pvp_ship_parts_tx_draft(text,text,text,text,uuid,jsonb) from service_role;
create or replace function public.pfp_acct_parts_tx_v2(
 p_raw text,p_main text,p_token_hash text,p_seq bigint,p_request_id text,p_payload_sha256 text,
 p_base_at timestamptz,p_proof uuid,p_op jsonb
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare
 r public.pvp_dev_profiles%rowtype;
 d public.pvp_acct_devices%rowtype;
 q public.pfp_acct_sync_receipt_v2%rowtype;
 m jsonb; confirmed jsonb; stamp timestamptz; next_mirror jsonb;
begin
 if p_seq is null or p_seq<2 or p_seq>9007199254740991
 or p_request_id is null or p_request_id !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 or p_payload_sha256 is null or p_payload_sha256 !~ '^[0-9a-f]{64}$'
 or p_base_at is null or p_proof is null or jsonb_typeof(p_op) is distinct from 'object'
 then return jsonb_build_object('status','invalid'); end if;
 -- Serialize all versioned account writes on profile then device then receipt.
 select * into r from public.pvp_dev_profiles where id=p_main for update;
 if not found then return jsonb_build_object('status','missing_profile'); end if;
 select * into d from public.pvp_acct_devices where dev=p_raw for update;
 if not found or d.main is distinct from p_main or d.token_hash is distinct from p_token_hash
 or d.expires_at is null or d.expires_at<=clock_timestamp()
 or pfp_materials_v1.canonical(p_raw,p_main,p_token_hash) is distinct from p_main
 then return jsonb_build_object('status','identity_changed'); end if;
 select * into q from public.pfp_acct_sync_receipt_v2 where dev=p_raw for update;
 if not found or q.main is distinct from p_main or q.token_hash is distinct from p_token_hash then
 return jsonb_build_object('status','not_prepared');end if;
 if p_seq=q.seq then
  if q.request_id<>p_request_id or q.payload_sha256<>p_payload_sha256 or q.base_at<>p_base_at
     or q.receipt->>'kind' is distinct from 'ship_parts'
     or q.receipt->'material_receipt'->'op' is distinct from p_op
     or q.receipt->>'proof' is distinct from p_proof::text
   then return jsonb_build_object('status','request_conflict');end if;
   return q.receipt||jsonb_build_object('status','replayed','cursor_current',
      d.last_at=q.committed_at and d.last is not distinct from q.receipt->'mirror'
      and r.gold=(q.receipt->>'gold')::int and r.shop_rev=(q.receipt->>'rev')::int);
 end if;
 if p_seq<>q.seq+1 then return jsonb_build_object('status','sequence_conflict');end if;
 if p_base_at<>q.committed_at or d.last_at<>p_base_at
   or d.last is distinct from q.receipt->'mirror'
 then return jsonb_build_object('status','mirror_changed');end if;
 -- Shop leaving a pending gain or other device progress unacknowledged is
 -- unsafe. Caller retains unsynced save; no purchase debits on this branch.
 if q.receipt->>'pend' is distinct from '0'
 or r.gold is distinct from (q.receipt->>'gold')::int
 or r.shop_rev is distinct from (q.receipt->>'rev')::int
 or r.gold is distinct from (d.last->>'gold')::int
 then return jsonb_build_object('status','save_not_acknowledged');end if;
 -- Existing material contract validates canonical enrollment epoch, strict
 -- receipt ID, same trusted short-lived physical rack/berth proof, SKU,
 -- price, available stock and exact material revision. No new grant API.
 m:=public.pvp_ship_parts_tx_draft(p_raw,p_main,p_token_hash,p_request_id,p_proof,p_op);
 if m->>'ok' is distinct from 'true' then
  return jsonb_build_object('status','purchase_denied','why',m->>'why'); end if;
 if m->>'retry' is distinct from 'false' then
  -- Historic unversioned material receipt can't become a new versioned ACK.
  return jsonb_build_object('status','request_conflict');end if;
 select * into r from public.pvp_dev_profiles where id=p_main;
 stamp:=greatest(clock_timestamp(),r.updated_at+interval '1 microsecond',d.last_at+interval '1 microsecond');
 next_mirror:=jsonb_set(d.last,'{gold}',to_jsonb(r.gold),true);
 update public.pvp_dev_profiles set updated_at=stamp where id=p_main;
 update public.pvp_acct_devices set last=next_mirror,last_at=stamp where dev=p_raw;
 confirmed:=jsonb_build_object('kind','ship_parts','seq',p_seq,'request_id',p_request_id,'base_at',p_base_at,
 'cursor',stamp,'mirror',next_mirror,'gold',r.gold,'rev',r.shop_rev,'pend',0,'levels',r.upgrades,
 'skin',r.skin,'gear',r.gear,'proof',p_proof::text,'material_receipt',m->'receipt','material_state',m->'state');
 update public.pfp_acct_sync_receipt_v2 set seq=p_seq,request_id=p_request_id,payload_sha256=p_payload_sha256,
 base_at=p_base_at,committed_at=stamp,receipt=confirmed where dev=p_raw;
 return confirmed||jsonb_build_object('status','committed','cursor_current',true);
end;
$$;
revoke all on function public.pfp_acct_parts_tx_v2(text,text,text,bigint,text,text,timestamptz,uuid,jsonb) from public,anon,authenticated;
revoke execute on function public.pfp_acct_parts_tx_v2(text,text,text,bigint,text,text,timestamptz,uuid,jsonb) from service_role;

-- Held transitional direct purchase (not loose stock) at own berth.
alter table pfp_materials_v1.control add column direct_bundle_enabled boolean not null default true;
create or replace function public.pvp_ship_parts_tx_draft(p_raw text,p_expected text,p_login_hash text,p_req text,p_proof uuid,p_op jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$

#variable_conflict use_variable
declare pid text;e pfp_materials_v1.enrollment;r pfp_materials_v1.receipt; k pfp_materials_v1.presence;
 op text;sku text;q int;track text;level int;cap int;cost int:=0;stockqty int;g int;lv jsonb;rv int;pres int;
 rec record; result jsonb;is_group boolean;current_rev bigint;
begin
 if p_req is null or p_req !~ '^[A-Za-z0-9_-]{16,64}$' or p_proof is null or p_op is null or jsonb_typeof(p_op)<>'object' then
   return jsonb_build_object('ok',false,'why','bad_request');end if;
 pid:=pfp_materials_v1.canonical(p_raw,p_expected,p_login_hash);
 if pid is null then return jsonb_build_object('ok',false,'why','identity');end if;
 perform 1 from pfp_materials_v1.control where enabled for share;
 if not found then return jsonb_build_object('ok',false,'why','disabled');end if;
 select * into e from pfp_materials_v1.enrollment where player_id=pid;
 if not found or not e.compatible then return jsonb_build_object('ok',false,'why','not_enrolled');end if;
 -- Caller cannot choose a store. The canonical mapping itself chooses the lane;
 -- an existing group (owner alias) always uses the group rather than its
 -- possibly present auxiliary pvp_dev_profiles row.
 is_group:=exists(select 1 from public.pvp_alias where main=pid);
 if (is_group and (e.store<>'group' or p_raw like 'wallet:%')) or
    (not is_group and ((pid like 'dev:%' and e.store<>'dev') or (pid like 'wallet:%' and e.store<>'wallet'))) then
    return jsonb_build_object('ok',false,'why','store_scope');end if;
 if e.store='group' then
   select gold,upgrades into g,lv from public.pvp_group_saves where main=pid and p_raw=any(devs) for update;rv:=e.profile_rev;
 elsif e.store='dev' then select gold,upgrades,shop_rev into g,lv,rv from public.pvp_dev_profiles where id=pid for update;
 else select gold,upgrades,shop_rev into g,lv,rv from public.pvp_profiles where id=pid for update;
 end if;
 if g is null then return jsonb_build_object('ok',false,'why','no_save');end if;
 select * into e from pfp_materials_v1.enrollment where player_id=pid for update;
 if not found or not e.compatible then return jsonb_build_object('ok',false,'why','not_enrolled');end if;
 -- Serialize request ids across different players; no cross-account replay.
 perform pg_advisory_xact_lock(hashtextextended('pfp-parts:'||p_req,0));
 select * into r from pfp_materials_v1.receipt where req=p_req;
 if found then
   if r.player_id<>pid or r.epoch<>e.epoch or r.proof_id<>p_proof or r.op<>p_op or not exists(select 1 from pfp_materials_v1.presence pr where pr.id=r.proof_id and pr.raw_id=p_raw) then return jsonb_build_object('ok',false,'why','request_conflict');end if;
   return jsonb_build_object('ok',true,'retry',true,'receipt',r.result,'state',pfp_materials_v1.view_for(e));
 end if;

 select pr.level into pres from public.pvp_prestige pr where pr.player_id=pid;pres:=coalesce(pres,0);
 if g is distinct from e.gold or lv is distinct from e.levels or rv is distinct from e.profile_rev or pres is distinct from e.prestige then
   return jsonb_build_object('ok',false,'why','reconciliation_required');end if;
 if pfp_materials_v1.canonical(p_raw,p_expected,p_login_hash) is distinct from pid then return jsonb_build_object('ok',false,'why','identity');end if;
 if jsonb_typeof(p_op->'expectedRevision')<>'string' or coalesce(p_op->>'expectedRevision','')<>e.revision::text then
   return jsonb_build_object('ok',false,'why','stale_revision');end if;
 op:=p_op->>'op';
 if op='buy' then
   if (select count(*) from jsonb_object_keys(p_op))<>4 or jsonb_typeof(p_op->'sku')<>'string' or jsonb_typeof(p_op->'qty')<>'number' or
      coalesce(p_op->>'qty','') !~ '^[1-9][0-9]{0,3}$' then return jsonb_build_object('ok',false,'why','bad_request');end if;
   sku:=p_op->>'sku';q:=(p_op->>'qty')::int;
   select price*q into cost from pfp_materials_v1.catalog c where c.sku=sku;
   if not found then return jsonb_build_object('ok',false,'why','not_for_sale');end if;
   if cost>g then return jsonb_build_object('ok',false,'why','not_enough_booty');end if;
   select s.qty into stockqty from pfp_materials_v1.stock s where s.player_id=pid and s.sku=sku;
   if coalesce(stockqty,0)+q>10000 then return jsonb_build_object('ok',false,'why','stock_cap');end if;
 elsif op in ('install','direct_install') then
   if (select count(*) from jsonb_object_keys(p_op))<>4 or jsonb_typeof(p_op->'track')<>'string' or
      jsonb_typeof(p_op->'expectedLevel')<>'number' or coalesce(p_op->>'expectedLevel','') !~ '^[0-8]$' then return jsonb_build_object('ok',false,'why','bad_request');end if;
   track:=p_op->>'track';level:=(p_op->>'expectedLevel')::int;
   select t.cap into cap from pfp_materials_v1.tracks t where t.track=track;
   if not found or level>=cap or coalesce(lv->>track,'0')<>level::text then return jsonb_build_object('ok',false,'why','stale_or_complete_tier');end if;
   if op='direct_install' then
     -- Temporary coexistence: keep the existing Workshop direct-install
     -- price until BOTH physical rack purchases and chest supplies are live.
     if not exists(select 1 from pfp_materials_v1.control where direct_bundle_enabled) then
       return jsonb_build_object('ok',false,'why','direct_bundle_disabled');end if;
     cost:=(array[350,810,1400,2250,3540,5630,9050,12920])[level+1];
     if cost>g then return jsonb_build_object('ok',false,'why','not_enough_booty');end if;
   elsif exists(select 1 from pfp_materials_v1.recipe rr left join pfp_materials_v1.stock s on s.player_id=pid and s.sku=rr.sku
      where rr.track=track and rr.tier=level+1 and coalesce(s.qty,0)<rr.qty) then return jsonb_build_object('ok',false,'why','missing_supplies');end if;
 else return jsonb_build_object('ok',false,'why','bad_request');end if;
 -- Exact scoped immutable proof, active generation, current seat and berth.
 select * into k from pfp_materials_v1.presence where id=p_proof for update;
 if not found or k.player_id<>pid or k.raw_id<>p_raw or k.enrollment_epoch<>e.epoch or k.op<>p_op or k.used_req is not null
    or k.expires_at<=clock_timestamp() or k.issued_at>clock_timestamp()
    or k.site<>(case when op='buy' then 'materials_store' else 'own_berth' end)
    or (op='buy' and k.rack is distinct from split_part(sku,':',1)) then
   return jsonb_build_object('ok',false,'why','presence');end if;
 perform 1 from public.pvp_harbor_seats h join public.pvp_fleet_admitted f using(seat)
  where h.seat=k.seat and h.joined=k.seat_joined and h.state='play' and h.prefix=k.prefix and h.copy=k.copy and h.fleet_protocol=1
    and f.pid=pid and f.net=k.net and f.epoch=k.room_epoch and f.copy=k.copy and h.seen>=clock_timestamp()-interval '20 seconds'
    and (op='buy' or (h.berth_slot=k.berth and h.berth_revision=k.berth_revision))
  for share of h,f;
 if not found or k.expires_at<=clock_timestamp() then return jsonb_build_object('ok',false,'why','stale_presence');end if;
 if exists(select 1 from public.pvp_purchases where req=p_req) then return jsonb_build_object('ok',false,'why','request_conflict');end if;
 if op='buy' then
   insert into pfp_materials_v1.stock(player_id,sku,qty) values(pid,sku,q)
     on conflict on constraint stock_pkey do update set qty=pfp_materials_v1.stock.qty+excluded.qty;
   g:=g-cost;
 else
   if op='install' then
     for rec in select rr.sku,rr.qty from pfp_materials_v1.recipe rr where rr.track=track and rr.tier=level+1 loop
       update pfp_materials_v1.stock s set qty=s.qty-rec.qty where s.player_id=pid and s.sku=rec.sku;
     end loop;
   else g:=g-cost;end if;
   lv:=jsonb_set(lv,array[track],to_jsonb(level+1),true);
 end if;
 if e.store<>'group' then rv:=rv+1;end if;
 update pfp_materials_v1.enrollment set gold=g,levels=lv,profile_rev=rv,revision=revision+1 where player_id=pid returning * into e;
 if e.store='group' then update public.pvp_group_saves set gold=g,upgrades=lv where main=pid;
 elsif e.store='dev' then update public.pvp_dev_profiles set gold=g,upgrades=lv,shop_rev=rv where id=pid;
 else update public.pvp_profiles set gold=g,upgrades=lv,shop_rev=rv where id=pid;
 end if;
 -- Standard spendSince() audit remains exact for dev/wallet material purchases.
 -- A tier installation is a price-zero event; it must never charge twice.
 if e.store<>'group' then
   insert into public.pvp_purchases(player_id,req,item,price,gold_before,gold_after,rev)
   values(pid,p_req,case when op='buy' then 'parts:'||sku else 'parts:'||op||':'||track||':'||(level+1)::text end,cost,g+cost,g,rv);
 end if;
 result:=jsonb_build_object('req',p_req,'op',p_op,'price',cost,'revision',e.revision::text,'goldAfter',e.gold);
 insert into pfp_materials_v1.receipt(req,player_id,epoch,proof_id,op,revision,price,result) values(p_req,pid,e.epoch,p_proof,p_op,e.revision,cost,result);
 update pfp_materials_v1.presence set used_req=p_req where id=p_proof;
 return jsonb_build_object('ok',true,'retry',false,'receipt',result,'state',pfp_materials_v1.view_for(e));
exception when unique_violation then
 return jsonb_build_object('ok',false,'why','request_conflict');
end $$;

-- A separate paid-only order permission (NOT an independently observed pose).
-- The supported client offers this only at the four physical rack approaches.
-- A modified client that has a valid active Harbor seat can pay the exact same
-- price remotely. It receives no free grants, bypassed charges, tier upgrade,
-- combat/loot proof, or actual position certification. Remains separately OFF.
alter table pfp_materials_v1.control add column paid_rack_enabled boolean not null default false;
alter table pfp_materials_v1.presence add column authorization_kind text not null default 'observed'
 check(authorization_kind in ('observed','paid_rack'));
alter table pfp_materials_v1.presence add constraint paid_rack_only check(
 authorization_kind<>'paid_rack' or (site='materials_store' and op->>'op'='buy' and rack=split_part(op->>'sku',':',1) and berth is null and berth_revision is null));

create function public.pfp_paid_rack_authorize_v1(
 p_raw text,p_main text,p_login_hash text,p_seat text,p_net text,p_prefix text,p_copy int,p_epoch uuid,p_op jsonb
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
#variable_conflict use_variable
declare pid text;e pfp_materials_v1.enrollment; h public.pvp_harbor_seats%rowtype;
 sku text; qty int; rack text; price int; prior uuid; proof uuid; issued timestamptz;
begin
 if p_seat is null or length(p_seat) not between 12 and 40 or p_net is null or length(p_net) not between 12 and 100
 or p_prefix is null or length(p_prefix) not between 3 and 40 or p_copy is null or p_copy not between 1 and 99 or p_epoch is null
 or jsonb_typeof(p_op) is distinct from 'object' or p_op->>'op' is distinct from 'buy'
 or (select count(*) from jsonb_object_keys(p_op))<>4 or jsonb_typeof(p_op->'sku') is distinct from 'string'
 or jsonb_typeof(p_op->'qty') is distinct from 'number' or coalesce(p_op->>'qty','') !~ '^[1-9][0-9]{0,3}$'
 or jsonb_typeof(p_op->'expectedRevision') is distinct from 'string' or coalesce(p_op->>'expectedRevision','') !~ '^[0-9]{1,16}$'
 then return jsonb_build_object('ok',false,'why','bad_request');end if;
 pid:=pfp_materials_v1.canonical(p_raw,p_main,p_login_hash);
 if pid is null then return jsonb_build_object('ok',false,'why','identity');end if;
 perform 1 from pfp_materials_v1.control where enabled and paid_rack_enabled for share;
 if not found then return jsonb_build_object('ok',false,'why','disabled');end if;
 select * into e from pfp_materials_v1.enrollment where player_id=pid for update;
 if not found or not e.compatible then return jsonb_build_object('ok',false,'why','not_enrolled');end if;
 if p_op->>'expectedRevision' is distinct from e.revision::text then return jsonb_build_object('ok',false,'why','stale_revision');end if;
 sku:=p_op->>'sku';qty:=(p_op->>'qty')::int;rack:=split_part(sku,':',1);
 select c.price*qty into price from pfp_materials_v1.catalog c where c.sku=sku;
 if not found or price<=0 then return jsonb_build_object('ok',false,'why','not_for_sale');end if;
 if e.gold<price then return jsonb_build_object('ok',false,'why','not_enough_booty');end if;
 if coalesce((select s.qty from pfp_materials_v1.stock s where s.player_id=pid and s.sku=sku),0)+qty>10000 then
 return jsonb_build_object('ok',false,'why','stock_cap');end if;
 select a.* into h from public.pvp_harbor_seats a join public.pvp_fleet_admitted f using(seat)
 where a.seat=p_seat and a.prefix=p_prefix and a.copy=p_copy and a.state='play' and a.fleet_protocol=1
 and a.seen>=clock_timestamp()-interval '20 seconds' and f.pid=pid and f.net=p_net and f.copy=p_copy and f.epoch=p_epoch
 for share of a,f;
 if not found then return jsonb_build_object('ok',false,'why','seat_unavailable');end if;
 issued:=clock_timestamp();
 delete from pfp_materials_v1.presence pr where pr.player_id=pid and pr.authorization_kind='paid_rack' and pr.used_req is null and pr.expires_at<=issued;
 select pr.id into prior from pfp_materials_v1.presence pr where pr.player_id=pid and pr.raw_id=p_raw and pr.enrollment_epoch=e.epoch
 and pr.authorization_kind='paid_rack' and pr.op=p_op and pr.seat=h.seat and pr.seat_joined=h.joined and pr.room_epoch=p_epoch and pr.net=p_net
 and pr.used_req is null and pr.expires_at>issued+interval '2 seconds' limit 1;
 if found then return jsonb_build_object('ok',true,'id',prior,'location',rack,'kind','paid_rack');end if;
 if (select count(*) from pfp_materials_v1.presence pr where pr.player_id=pid and pr.authorization_kind='paid_rack' and pr.used_req is null)>=5
 then return jsonb_build_object('ok',false,'why','try_again');end if;
 insert into pfp_materials_v1.presence(player_id,raw_id,enrollment_epoch,op,prefix,copy,net,seat,room_epoch,seat_joined,site,rack,issued_at,expires_at,authorization_kind)
 values(pid,p_raw,e.epoch,p_op,h.prefix,h.copy,p_net,h.seat,p_epoch,h.joined,'materials_store',rack,issued,issued+interval '10 seconds','paid_rack')
 returning id into proof;
 return jsonb_build_object('ok',true,'id',proof,'location',rack,'kind','paid_rack');
end $$;
revoke all on function public.pfp_paid_rack_authorize_v1(text,text,text,text,text,text,int,uuid,jsonb) from public,anon,authenticated;
revoke execute on function public.pfp_paid_rack_authorize_v1(text,text,text,text,text,text,int,uuid,jsonb) from service_role;

-- Apply after direct-workshop and paid-rack-authorization.
create or replace function public.pvp_ship_parts_tx_draft(p_raw text,p_expected text,p_login_hash text,p_req text,p_proof uuid,p_op jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$

#variable_conflict use_variable
declare pid text;e pfp_materials_v1.enrollment;r pfp_materials_v1.receipt; k pfp_materials_v1.presence;
 op text;sku text;q int;track text;level int;cap int;cost int:=0;stockqty int;g int;lv jsonb;rv int;pres int;
 rec record; result jsonb;is_group boolean;current_rev bigint;
begin
 if p_req is null or p_req !~ '^[A-Za-z0-9_-]{16,64}$' or p_proof is null or p_op is null or jsonb_typeof(p_op)<>'object' then
   return jsonb_build_object('ok',false,'why','bad_request');end if;
 pid:=pfp_materials_v1.canonical(p_raw,p_expected,p_login_hash);
 if pid is null then return jsonb_build_object('ok',false,'why','identity');end if;
 perform 1 from pfp_materials_v1.control where enabled for share;
 if not found then return jsonb_build_object('ok',false,'why','disabled');end if;
 select * into e from pfp_materials_v1.enrollment where player_id=pid;
 if not found or not e.compatible then return jsonb_build_object('ok',false,'why','not_enrolled');end if;
 -- Caller cannot choose a store. The canonical mapping itself chooses the lane;
 -- an existing group (owner alias) always uses the group rather than its
 -- possibly present auxiliary pvp_dev_profiles row.
 is_group:=exists(select 1 from public.pvp_alias where main=pid);
 if (is_group and (e.store<>'group' or p_raw like 'wallet:%')) or
    (not is_group and ((pid like 'dev:%' and e.store<>'dev') or (pid like 'wallet:%' and e.store<>'wallet'))) then
    return jsonb_build_object('ok',false,'why','store_scope');end if;
 if e.store='group' then
   select gold,upgrades into g,lv from public.pvp_group_saves where main=pid and p_raw=any(devs) for update;rv:=e.profile_rev;
 elsif e.store='dev' then select gold,upgrades,shop_rev into g,lv,rv from public.pvp_dev_profiles where id=pid for update;
 else select gold,upgrades,shop_rev into g,lv,rv from public.pvp_profiles where id=pid for update;
 end if;
 if g is null then return jsonb_build_object('ok',false,'why','no_save');end if;
 select * into e from pfp_materials_v1.enrollment where player_id=pid for update;
 if not found or not e.compatible then return jsonb_build_object('ok',false,'why','not_enrolled');end if;
 -- Serialize request ids across different players; no cross-account replay.
 perform pg_advisory_xact_lock(hashtextextended('pfp-parts:'||p_req,0));
 select * into r from pfp_materials_v1.receipt where req=p_req;
 if found then
   if r.player_id<>pid or r.epoch<>e.epoch or r.proof_id<>p_proof or r.op<>p_op or not exists(select 1 from pfp_materials_v1.presence pr where pr.id=r.proof_id and pr.raw_id=p_raw) then return jsonb_build_object('ok',false,'why','request_conflict');end if;
   return jsonb_build_object('ok',true,'retry',true,'receipt',r.result,'state',pfp_materials_v1.view_for(e));
 end if;

 select pr.level into pres from public.pvp_prestige pr where pr.player_id=pid;pres:=coalesce(pres,0);
 if g is distinct from e.gold or lv is distinct from e.levels or rv is distinct from e.profile_rev or pres is distinct from e.prestige then
   return jsonb_build_object('ok',false,'why','reconciliation_required');end if;
 if pfp_materials_v1.canonical(p_raw,p_expected,p_login_hash) is distinct from pid then return jsonb_build_object('ok',false,'why','identity');end if;
 if jsonb_typeof(p_op->'expectedRevision')<>'string' or coalesce(p_op->>'expectedRevision','')<>e.revision::text then
   return jsonb_build_object('ok',false,'why','stale_revision');end if;
 op:=p_op->>'op';
 if op='buy' then
   if (select count(*) from jsonb_object_keys(p_op))<>4 or jsonb_typeof(p_op->'sku')<>'string' or jsonb_typeof(p_op->'qty')<>'number' or
      coalesce(p_op->>'qty','') !~ '^[1-9][0-9]{0,3}$' then return jsonb_build_object('ok',false,'why','bad_request');end if;
   sku:=p_op->>'sku';q:=(p_op->>'qty')::int;
   select price*q into cost from pfp_materials_v1.catalog c where c.sku=sku;
   if not found then return jsonb_build_object('ok',false,'why','not_for_sale');end if;
   if cost>g then return jsonb_build_object('ok',false,'why','not_enough_booty');end if;
   select s.qty into stockqty from pfp_materials_v1.stock s where s.player_id=pid and s.sku=sku;
   if coalesce(stockqty,0)+q>10000 then return jsonb_build_object('ok',false,'why','stock_cap');end if;
 elsif op in ('install','direct_install') then
   if (select count(*) from jsonb_object_keys(p_op))<>4 or jsonb_typeof(p_op->'track')<>'string' or
      jsonb_typeof(p_op->'expectedLevel')<>'number' or coalesce(p_op->>'expectedLevel','') !~ '^[0-8]$' then return jsonb_build_object('ok',false,'why','bad_request');end if;
   track:=p_op->>'track';level:=(p_op->>'expectedLevel')::int;
   select t.cap into cap from pfp_materials_v1.tracks t where t.track=track;
   if not found or level>=cap or coalesce(lv->>track,'0')<>level::text then return jsonb_build_object('ok',false,'why','stale_or_complete_tier');end if;
   if op='direct_install' then
     -- Temporary coexistence: keep the existing Workshop direct-install
     -- price until BOTH physical rack purchases and chest supplies are live.
     if not exists(select 1 from pfp_materials_v1.control where direct_bundle_enabled) then
       return jsonb_build_object('ok',false,'why','direct_bundle_disabled');end if;
     cost:=(array[350,810,1400,2250,3540,5630,9050,12920])[level+1];
     if cost>g then return jsonb_build_object('ok',false,'why','not_enough_booty');end if;
   elsif exists(select 1 from pfp_materials_v1.recipe rr left join pfp_materials_v1.stock s on s.player_id=pid and s.sku=rr.sku
      where rr.track=track and rr.tier=level+1 and coalesce(s.qty,0)<rr.qty) then return jsonb_build_object('ok',false,'why','missing_supplies');end if;
 else return jsonb_build_object('ok',false,'why','bad_request');end if;
 -- Exact scoped immutable proof, active generation, current seat and berth.
 select * into k from pfp_materials_v1.presence where id=p_proof for update;
 if not found or k.player_id<>pid or k.raw_id<>p_raw or k.enrollment_epoch<>e.epoch or k.op<>p_op or k.used_req is not null
    or k.expires_at<=clock_timestamp() or k.issued_at>clock_timestamp()
    or k.site<>(case when op='buy' then 'materials_store' else 'own_berth' end)
    or (op='buy' and k.rack is distinct from split_part(sku,':',1)) then
   return jsonb_build_object('ok',false,'why','presence');end if;
 perform 1 from public.pvp_harbor_seats h join public.pvp_fleet_admitted f using(seat)
  where h.seat=k.seat and h.joined=k.seat_joined and h.state='play' and h.prefix=k.prefix and h.copy=k.copy and h.fleet_protocol=1
    and f.pid=pid and f.net=k.net and f.epoch=k.room_epoch and f.copy=k.copy and h.seen>=clock_timestamp()-interval '20 seconds'
    and (op='buy' or (h.berth_slot=k.berth and h.berth_revision=k.berth_revision))
  for share of h,f;
 if not found or k.expires_at<=clock_timestamp() then return jsonb_build_object('ok',false,'why','stale_presence');end if;
 if k.authorization_kind='paid_rack' and (op<>'buy' or not exists(select 1 from pfp_materials_v1.control where paid_rack_enabled)) then return jsonb_build_object('ok',false,'why','paid_rack_disabled');end if;
 if exists(select 1 from public.pvp_purchases where req=p_req) then return jsonb_build_object('ok',false,'why','request_conflict');end if;
 if op='buy' then
   insert into pfp_materials_v1.stock(player_id,sku,qty) values(pid,sku,q)
     on conflict on constraint stock_pkey do update set qty=pfp_materials_v1.stock.qty+excluded.qty;
   g:=g-cost;
 else
   if op='install' then
     for rec in select rr.sku,rr.qty from pfp_materials_v1.recipe rr where rr.track=track and rr.tier=level+1 loop
       update pfp_materials_v1.stock s set qty=s.qty-rec.qty where s.player_id=pid and s.sku=rec.sku;
     end loop;
   else g:=g-cost;end if;
   lv:=jsonb_set(lv,array[track],to_jsonb(level+1),true);
 end if;
 if e.store<>'group' then rv:=rv+1;end if;
 update pfp_materials_v1.enrollment set gold=g,levels=lv,profile_rev=rv,revision=revision+1 where player_id=pid returning * into e;
 if e.store='group' then update public.pvp_group_saves set gold=g,upgrades=lv where main=pid;
 elsif e.store='dev' then update public.pvp_dev_profiles set gold=g,upgrades=lv,shop_rev=rv where id=pid;
 else update public.pvp_profiles set gold=g,upgrades=lv,shop_rev=rv where id=pid;
 end if;
 -- Standard spendSince() audit remains exact for dev/wallet material purchases.
 -- A tier installation is a price-zero event; it must never charge twice.
 if e.store<>'group' then
   insert into public.pvp_purchases(player_id,req,item,price,gold_before,gold_after,rev)
   values(pid,p_req,case when op='buy' then 'parts:'||sku else 'parts:'||op||':'||track||':'||(level+1)::text end,cost,g+cost,g,rv);
 end if;
 result:=jsonb_build_object('req',p_req,'op',p_op,'price',cost,'revision',e.revision::text,'goldAfter',e.gold);
 insert into pfp_materials_v1.receipt(req,player_id,epoch,proof_id,op,revision,price,result) values(p_req,pid,e.epoch,p_proof,p_op,e.revision,cost,result);
 update pfp_materials_v1.presence set used_req=p_req where id=p_proof;
 return jsonb_build_object('ok',true,'retry',false,'receipt',result,'state',pfp_materials_v1.view_for(e));
exception when unique_violation then
 return jsonb_build_object('ok',false,'why','request_conflict');
end $$;

-- HELD paid install permission based on current server-held berth lease.
-- This is NOT observed-world proof. Only consumes already owned stock or
-- exact live direct Booty price, never loot, heal, credit or other permission.
alter table pfp_materials_v1.control add column paid_berth_enabled boolean not null default false;
alter table pfp_materials_v1.presence drop constraint presence_authorization_kind_check;
alter table pfp_materials_v1.presence add constraint presence_authorization_kind_check check(authorization_kind in ('observed','paid_rack','paid_berth'));
alter table pfp_materials_v1.presence add constraint paid_berth_only check(
 authorization_kind<>'paid_berth' or (site='own_berth' and op->>'op' in ('install','direct_install') and rack is null and berth is not null and berth_revision is not null));

create function public.pfp_paid_berth_authorize_v1(
 p_raw text,p_main text,p_login_hash text,p_seat text,p_net text,p_prefix text,p_copy int,p_epoch uuid,p_op jsonb
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
#variable_conflict use_variable
declare pid text;e pfp_materials_v1.enrollment; h public.pvp_harbor_seats%rowtype;
 track text; level int; cap int; price int; prior uuid; proof uuid; issued timestamptz;
begin
 if p_seat is null or length(p_seat) not between 12 and 40 or p_net is null or length(p_net) not between 12 and 100
 or p_prefix is null or length(p_prefix) not between 3 and 40 or p_copy is null or p_copy not between 1 and 99 or p_epoch is null
 or jsonb_typeof(p_op) is distinct from 'object' or coalesce(p_op->>'op','') not in ('install','direct_install')
 or (select count(*) from jsonb_object_keys(p_op))<>4 or jsonb_typeof(p_op->'track') is distinct from 'string'
 or jsonb_typeof(p_op->'expectedLevel') is distinct from 'number' or coalesce(p_op->>'expectedLevel','') !~ '^[0-7]$'
 or jsonb_typeof(p_op->'expectedRevision') is distinct from 'string' or coalesce(p_op->>'expectedRevision','') !~ '^[0-9]{1,16}$'
 then return jsonb_build_object('ok',false,'why','bad_request');end if;
 pid:=pfp_materials_v1.canonical(p_raw,p_main,p_login_hash);
 if pid is null then return jsonb_build_object('ok',false,'why','identity');end if;
 perform 1 from pfp_materials_v1.control where enabled and paid_berth_enabled for share;
 if not found then return jsonb_build_object('ok',false,'why','disabled');end if;
 select * into e from pfp_materials_v1.enrollment where player_id=pid for update;
 if not found or not e.compatible then return jsonb_build_object('ok',false,'why','not_enrolled');end if;
 if p_op->>'expectedRevision' is distinct from e.revision::text then return jsonb_build_object('ok',false,'why','stale_revision');end if;
 track:=p_op->>'track';level:=(p_op->>'expectedLevel')::int;
 select t.cap into cap from pfp_materials_v1.tracks t where t.track=track;
 if not found or level>=cap or coalesce(e.levels->>track,'0')<>level::text then return jsonb_build_object('ok',false,'why','stale_or_complete_tier');end if;
 if p_op->>'op'='direct_install' then
   if not exists(select 1 from pfp_materials_v1.control where direct_bundle_enabled) then return jsonb_build_object('ok',false,'why','direct_bundle_disabled');end if;
   price:=(array[350,810,1400,2250,3540,5630,9050,12920])[level+1];
   if e.gold<price then return jsonb_build_object('ok',false,'why','not_enough_booty');end if;
 elsif exists(select 1 from pfp_materials_v1.recipe rr left join pfp_materials_v1.stock st on st.player_id=pid and st.sku=rr.sku
 where rr.track=track and rr.tier=level+1 and coalesce(st.qty,0)<rr.qty) then
 return jsonb_build_object('ok',false,'why','missing_supplies');end if;
 select a.* into h from public.pvp_harbor_seats a join public.pvp_fleet_admitted f using(seat)
 where a.seat=p_seat and a.prefix=p_prefix and a.copy=p_copy and a.state='play' and a.fleet_protocol=1
 and a.berth_slot ~ '^B([1-9]|1[0-4])$' and a.berth_revision>=0 and a.seen>=clock_timestamp()-interval '20 seconds' and f.pid=pid and f.net=p_net and f.copy=p_copy and f.epoch=p_epoch
 for share of a,f;
 if not found then return jsonb_build_object('ok',false,'why','seat_unavailable');end if;
 issued:=clock_timestamp();
 delete from pfp_materials_v1.presence pr where pr.player_id=pid and pr.authorization_kind='paid_berth' and pr.used_req is null and pr.expires_at<=issued;
 select pr.id into prior from pfp_materials_v1.presence pr where pr.player_id=pid and pr.raw_id=p_raw and pr.enrollment_epoch=e.epoch
 and pr.authorization_kind='paid_berth' and pr.op=p_op and pr.seat=h.seat and pr.seat_joined=h.joined and pr.room_epoch=p_epoch and pr.net=p_net and pr.berth=h.berth_slot and pr.berth_revision=h.berth_revision
 and pr.used_req is null and pr.expires_at>issued+interval '2 seconds' limit 1;
 if found then return jsonb_build_object('ok',true,'id',prior,'location','own_berth','kind','paid_berth');end if;
 if (select count(*) from pfp_materials_v1.presence pr where pr.player_id=pid and pr.authorization_kind='paid_berth' and pr.used_req is null)>=5
 then return jsonb_build_object('ok',false,'why','try_again');end if;
 insert into pfp_materials_v1.presence(player_id,raw_id,enrollment_epoch,op,prefix,copy,net,seat,room_epoch,seat_joined,site,berth,berth_revision,issued_at,expires_at,authorization_kind)
 values(pid,p_raw,e.epoch,p_op,h.prefix,h.copy,p_net,h.seat,p_epoch,h.joined,'own_berth',h.berth_slot,h.berth_revision,issued,issued+interval '10 seconds','paid_berth')
 returning id into proof;
 return jsonb_build_object('ok',true,'id',proof,'location','own_berth','kind','paid_berth');
end $$;
revoke all on function public.pfp_paid_berth_authorize_v1(text,text,text,text,text,text,int,uuid,jsonb) from public,anon,authenticated;
revoke execute on function public.pfp_paid_berth_authorize_v1(text,text,text,text,text,text,int,uuid,jsonb) from service_role;

-- Apply after direct-workshop and paid-rack-authorization.
create or replace function public.pvp_ship_parts_tx_draft(p_raw text,p_expected text,p_login_hash text,p_req text,p_proof uuid,p_op jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$

#variable_conflict use_variable
declare pid text;e pfp_materials_v1.enrollment;r pfp_materials_v1.receipt; k pfp_materials_v1.presence;
 op text;sku text;q int;track text;level int;cap int;cost int:=0;stockqty int;g int;lv jsonb;rv int;pres int;
 rec record; result jsonb;is_group boolean;current_rev bigint;
begin
 if p_req is null or p_req !~ '^[A-Za-z0-9_-]{16,64}$' or p_proof is null or p_op is null or jsonb_typeof(p_op)<>'object' then
   return jsonb_build_object('ok',false,'why','bad_request');end if;
 pid:=pfp_materials_v1.canonical(p_raw,p_expected,p_login_hash);
 if pid is null then return jsonb_build_object('ok',false,'why','identity');end if;
 perform 1 from pfp_materials_v1.control where enabled for share;
 if not found then return jsonb_build_object('ok',false,'why','disabled');end if;
 select * into e from pfp_materials_v1.enrollment where player_id=pid;
 if not found or not e.compatible then return jsonb_build_object('ok',false,'why','not_enrolled');end if;
 -- Caller cannot choose a store. The canonical mapping itself chooses the lane;
 -- an existing group (owner alias) always uses the group rather than its
 -- possibly present auxiliary pvp_dev_profiles row.
 is_group:=exists(select 1 from public.pvp_alias where main=pid);
 if (is_group and (e.store<>'group' or p_raw like 'wallet:%')) or
    (not is_group and ((pid like 'dev:%' and e.store<>'dev') or (pid like 'wallet:%' and e.store<>'wallet'))) then
    return jsonb_build_object('ok',false,'why','store_scope');end if;
 if e.store='group' then
   select gold,upgrades into g,lv from public.pvp_group_saves where main=pid and p_raw=any(devs) for update;rv:=e.profile_rev;
 elsif e.store='dev' then select gold,upgrades,shop_rev into g,lv,rv from public.pvp_dev_profiles where id=pid for update;
 else select gold,upgrades,shop_rev into g,lv,rv from public.pvp_profiles where id=pid for update;
 end if;
 if g is null then return jsonb_build_object('ok',false,'why','no_save');end if;
 select * into e from pfp_materials_v1.enrollment where player_id=pid for update;
 if not found or not e.compatible then return jsonb_build_object('ok',false,'why','not_enrolled');end if;
 -- Serialize request ids across different players; no cross-account replay.
 perform pg_advisory_xact_lock(hashtextextended('pfp-parts:'||p_req,0));
 select * into r from pfp_materials_v1.receipt where req=p_req;
 if found then
   if r.player_id<>pid or r.epoch<>e.epoch or r.proof_id<>p_proof or r.op<>p_op or not exists(select 1 from pfp_materials_v1.presence pr where pr.id=r.proof_id and pr.raw_id=p_raw) then return jsonb_build_object('ok',false,'why','request_conflict');end if;
   return jsonb_build_object('ok',true,'retry',true,'receipt',r.result,'state',pfp_materials_v1.view_for(e));
 end if;

 select pr.level into pres from public.pvp_prestige pr where pr.player_id=pid;pres:=coalesce(pres,0);
 if g is distinct from e.gold or lv is distinct from e.levels or rv is distinct from e.profile_rev or pres is distinct from e.prestige then
   return jsonb_build_object('ok',false,'why','reconciliation_required');end if;
 if pfp_materials_v1.canonical(p_raw,p_expected,p_login_hash) is distinct from pid then return jsonb_build_object('ok',false,'why','identity');end if;
 if jsonb_typeof(p_op->'expectedRevision')<>'string' or coalesce(p_op->>'expectedRevision','')<>e.revision::text then
   return jsonb_build_object('ok',false,'why','stale_revision');end if;
 op:=p_op->>'op';
 if op='buy' then
   if (select count(*) from jsonb_object_keys(p_op))<>4 or jsonb_typeof(p_op->'sku')<>'string' or jsonb_typeof(p_op->'qty')<>'number' or
      coalesce(p_op->>'qty','') !~ '^[1-9][0-9]{0,3}$' then return jsonb_build_object('ok',false,'why','bad_request');end if;
   sku:=p_op->>'sku';q:=(p_op->>'qty')::int;
   select price*q into cost from pfp_materials_v1.catalog c where c.sku=sku;
   if not found then return jsonb_build_object('ok',false,'why','not_for_sale');end if;
   if cost>g then return jsonb_build_object('ok',false,'why','not_enough_booty');end if;
   select s.qty into stockqty from pfp_materials_v1.stock s where s.player_id=pid and s.sku=sku;
   if coalesce(stockqty,0)+q>10000 then return jsonb_build_object('ok',false,'why','stock_cap');end if;
 elsif op in ('install','direct_install') then
   if (select count(*) from jsonb_object_keys(p_op))<>4 or jsonb_typeof(p_op->'track')<>'string' or
      jsonb_typeof(p_op->'expectedLevel')<>'number' or coalesce(p_op->>'expectedLevel','') !~ '^[0-8]$' then return jsonb_build_object('ok',false,'why','bad_request');end if;
   track:=p_op->>'track';level:=(p_op->>'expectedLevel')::int;
   select t.cap into cap from pfp_materials_v1.tracks t where t.track=track;
   if not found or level>=cap or coalesce(lv->>track,'0')<>level::text then return jsonb_build_object('ok',false,'why','stale_or_complete_tier');end if;
   if op='direct_install' then
     -- Temporary coexistence: keep the existing Workshop direct-install
     -- price until BOTH physical rack purchases and chest supplies are live.
     if not exists(select 1 from pfp_materials_v1.control where direct_bundle_enabled) then
       return jsonb_build_object('ok',false,'why','direct_bundle_disabled');end if;
     cost:=(array[350,810,1400,2250,3540,5630,9050,12920])[level+1];
     if cost>g then return jsonb_build_object('ok',false,'why','not_enough_booty');end if;
   elsif exists(select 1 from pfp_materials_v1.recipe rr left join pfp_materials_v1.stock s on s.player_id=pid and s.sku=rr.sku
      where rr.track=track and rr.tier=level+1 and coalesce(s.qty,0)<rr.qty) then return jsonb_build_object('ok',false,'why','missing_supplies');end if;
 else return jsonb_build_object('ok',false,'why','bad_request');end if;
 -- Exact scoped immutable proof, active generation, current seat and berth.
 select * into k from pfp_materials_v1.presence where id=p_proof for update;
 if not found or k.player_id<>pid or k.raw_id<>p_raw or k.enrollment_epoch<>e.epoch or k.op<>p_op or k.used_req is not null
    or k.expires_at<=clock_timestamp() or k.issued_at>clock_timestamp()
    or k.site<>(case when op='buy' then 'materials_store' else 'own_berth' end)
    or (op='buy' and k.rack is distinct from split_part(sku,':',1)) then
   return jsonb_build_object('ok',false,'why','presence');end if;
 perform 1 from public.pvp_harbor_seats h join public.pvp_fleet_admitted f using(seat)
  where h.seat=k.seat and h.joined=k.seat_joined and h.state='play' and h.prefix=k.prefix and h.copy=k.copy and h.fleet_protocol=1
    and f.pid=pid and f.net=k.net and f.epoch=k.room_epoch and f.copy=k.copy and h.seen>=clock_timestamp()-interval '20 seconds'
    and (op='buy' or (h.berth_slot=k.berth and h.berth_revision=k.berth_revision))
  for share of h,f;
 if not found or k.expires_at<=clock_timestamp() then return jsonb_build_object('ok',false,'why','stale_presence');end if;
 if k.authorization_kind='paid_rack' and (op<>'buy' or not exists(select 1 from pfp_materials_v1.control where paid_rack_enabled)) then return jsonb_build_object('ok',false,'why','paid_rack_disabled');end if;
 if k.authorization_kind='paid_berth' and (op not in ('install','direct_install') or not exists(select 1 from pfp_materials_v1.control where paid_berth_enabled)) then return jsonb_build_object('ok',false,'why','paid_berth_disabled');end if;
 if exists(select 1 from public.pvp_purchases where req=p_req) then return jsonb_build_object('ok',false,'why','request_conflict');end if;
 if op='buy' then
   insert into pfp_materials_v1.stock(player_id,sku,qty) values(pid,sku,q)
     on conflict on constraint stock_pkey do update set qty=pfp_materials_v1.stock.qty+excluded.qty;
   g:=g-cost;
 else
   if op='install' then
     for rec in select rr.sku,rr.qty from pfp_materials_v1.recipe rr where rr.track=track and rr.tier=level+1 loop
       update pfp_materials_v1.stock s set qty=s.qty-rec.qty where s.player_id=pid and s.sku=rec.sku;
     end loop;
   else g:=g-cost;end if;
   lv:=jsonb_set(lv,array[track],to_jsonb(level+1),true);
 end if;
 if e.store<>'group' then rv:=rv+1;end if;
 update pfp_materials_v1.enrollment set gold=g,levels=lv,profile_rev=rv,revision=revision+1 where player_id=pid returning * into e;
 if e.store='group' then update public.pvp_group_saves set gold=g,upgrades=lv where main=pid;
 elsif e.store='dev' then update public.pvp_dev_profiles set gold=g,upgrades=lv,shop_rev=rv where id=pid;
 else update public.pvp_profiles set gold=g,upgrades=lv,shop_rev=rv where id=pid;
 end if;
 -- Standard spendSince() audit remains exact for dev/wallet material purchases.
 -- A tier installation is a price-zero event; it must never charge twice.
 if e.store<>'group' then
   insert into public.pvp_purchases(player_id,req,item,price,gold_before,gold_after,rev)
   values(pid,p_req,case when op='buy' then 'parts:'||sku else 'parts:'||op||':'||track||':'||(level+1)::text end,cost,g+cost,g,rv);
 end if;
 result:=jsonb_build_object('req',p_req,'op',p_op,'price',cost,'revision',e.revision::text,'goldAfter',e.gold);
 insert into pfp_materials_v1.receipt(req,player_id,epoch,proof_id,op,revision,price,result) values(p_req,pid,e.epoch,p_proof,p_op,e.revision,cost,result);
 update pfp_materials_v1.presence set used_req=p_req where id=p_proof;
 return jsonb_build_object('ok',true,'retry',false,'receipt',result,'state',pfp_materials_v1.view_for(e));
exception when unique_violation then
 return jsonb_build_object('ok',false,'why','request_conflict');
end $$;

-- Exact receipt/state projection includes whether the temporary direct
-- bundle and lease-backed install are enabled. UI may not infer either.
create or replace function pfp_materials_v1.view_for(e pfp_materials_v1.enrollment)
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_object('ok',true,'enabled',true,'enrolled',true,'scope',e.player_id,'epoch',e.epoch,'revision',e.revision::text,
 'gold',e.gold,'levels',e.levels,'profileRev',e.profile_rev,'prestige',e.prestige,
 'directBundleEnabled',coalesce((select direct_bundle_enabled from pfp_materials_v1.control),false),
 'paidBerthEnabled',coalesce((select paid_berth_enabled from pfp_materials_v1.control),false),
 'stock',coalesce((select jsonb_object_agg(c.sku,coalesce(s.qty,0)) from pfp_materials_v1.catalog c left join pfp_materials_v1.stock s on s.sku=c.sku and s.player_id=e.player_id),'{}'::jsonb))
$$;
revoke all on function pfp_materials_v1.view_for(pfp_materials_v1.enrollment) from public,anon,authenticated,service_role;

-- Read-only candidate cursor, NOT an enrollment or acknowledgment.
-- A new runtime must perform an exact versioned save and durably verify its
-- returned receipt before claiming a prepared lane. Existing receipt rows
-- require the original local journal; never seed or replace a missing one.
create function public.pfp_material_checkpoint_v1(p_raw text,p_main text,p_login_hash text,p_lane text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare r jsonb; d public.pvp_acct_devices%rowtype;g public.pvp_group_saves%rowtype; pr int;base jsonb; seq bigint; rv int;
begin
 if pfp_materials_v1.canonical(p_raw,p_main,p_login_hash) is distinct from p_main then return jsonb_build_object('ok',false,'why','identity_changed');end if;
 if p_lane='group' then
   if p_raw !~ '^dev:[a-f0-9]{24}$' or not exists(select 1 from public.pvp_alias where main=p_main) then return jsonb_build_object('ok',false,'why','identity_changed');end if;
   select * into g from public.pvp_group_saves where main=p_main and p_raw=any(devs);
   if not found then return jsonb_build_object('ok',false,'why','not_prepared');end if;
   select q.seq into seq from public.pfp_group_receipt_v1 q where raw_id=p_raw;
   if found then return jsonb_build_object('ok',false,'why','existing_journal_required','seq',seq);end if;
   select profile_rev into rv from pfp_materials_v1.enrollment where player_id=p_main;rv:=coalesce(rv,0);
   select level into pr from public.pvp_prestige where player_id=p_main;
   return jsonb_build_object('ok',true,'candidate',true,'mode','group','cursor',null,'seq',0,'gold',g.gold,'levels',g.upgrades,'rev',rv,'prestige',coalesce(pr,0));
 elsif p_lane='account' then
   if p_raw !~ '^dev:[a-f0-9]{24}$' or exists(select 1 from public.pvp_alias where main=p_main) or p_login_hash is null then return jsonb_build_object('ok',false,'why','identity_changed');end if;
   select * into d from public.pvp_acct_devices where dev=p_raw and main=p_main and token_hash=p_login_hash and expires_at>clock_timestamp();
   if not found then return jsonb_build_object('ok',false,'why','identity_changed');end if;
   select q.seq into seq from public.pfp_acct_sync_receipt_v2 q where dev=p_raw;
   if found then return jsonb_build_object('ok',false,'why','existing_journal_required','seq',seq);end if;
   select to_jsonb(p) into r from public.pvp_dev_profiles p where id=p_main;
   if not found then return jsonb_build_object('ok',false,'why','missing_profile');end if;
   base:=to_jsonb(d.last_at);
 elsif p_lane in ('device','wallet','wallet_linked') then
   if exists(select 1 from public.pvp_alias where main=p_main) then return jsonb_build_object('ok',false,'why','identity_changed');end if;
   if p_lane='device' and (p_raw !~ '^dev:[a-f0-9]{24}$' or p_login_hash is not null) or
      p_lane<>'device' and (p_raw !~ '^wallet:[1-9A-HJ-NP-Za-km-z]{32,44}$' or p_login_hash is null) then return jsonb_build_object('ok',false,'why','identity_changed');end if;
   select q.seq into seq from public.pfp_snapshot_receipt_v1 q where raw_id=p_raw;
   if found then return jsonb_build_object('ok',false,'why','existing_journal_required','seq',seq);end if;
   if p_lane='wallet' and p_main=p_raw then select to_jsonb(p) into r from public.pvp_profiles p where id=p_main;
   elsif p_lane<>'wallet' and p_main like 'dev:%' then select to_jsonb(p) into r from public.pvp_dev_profiles p where id=p_main;end if;
   if r is null then return jsonb_build_object('ok',false,'why','missing_profile');end if;
   base:=r->'updated_at';
 else return jsonb_build_object('ok',false,'why','identity_changed');end if;
 select level into pr from public.pvp_prestige where player_id=p_main;
 if coalesce((r->>'gold_pending')::int,0)<>0 then return jsonb_build_object('ok',false,'why','pending_gold');end if;
 return jsonb_build_object('ok',true,'candidate',true,'mode',case when p_lane='account' then 'account' else 'snapshot' end,'seq',0,'cursor',base,
 'gold',(r->>'gold')::int,'levels',r->'upgrades','rev',(r->>'shop_rev')::int,'prestige',coalesce(pr,0),
 'stats',jsonb_build_object('kills',r->'kills','deaths',r->'deaths','botKills',r->'bot_kills','harborKills',r->'harbor_kills','bossKills',r->'boss_kills','batteryHits',coalesce(r->'battery_hits','0'::jsonb)),
 'gear',r->'gear','skin',coalesce(r->'skin',r->'skins'->'equipped'),
 'mirror',case when p_lane='account' then d.last else null end);
end $$;
revoke all on function public.pfp_material_checkpoint_v1(text,text,text,text) from public,anon,authenticated;
grant execute on function public.pfp_material_checkpoint_v1(text,text,text,text) to service_role;


-- HELD until opt-in account writer cutover is supported and authorized.
-- Preserve an old-version unsequenced save for reconciliation, NEVER apply
-- it as a guessed credit/delta or allow it to overwrite the canonical save.
-- All existing non-enrolled accounts and ordinary legacy writers are unchanged.
create table pfp_materials_v1.legacy_draft (
 player_id text not null, raw_id text not null,
 lane text not null check(lane in ('device','wallet','wallet_linked','account','group')),
 epoch uuid not null, payload_sha256 text not null check(payload_sha256 ~ '^[0-9a-f]{64}$'),
 profile jsonb not null check(jsonb_typeof(profile)='object'),
 sent_rev int, sent_delta int, first_seen timestamptz not null default clock_timestamp(),
 canonical_gold int not null, canonical_levels jsonb not null, canonical_rev int not null,
 primary key(player_id,raw_id,epoch,payload_sha256)
);
alter table pfp_materials_v1.legacy_draft enable row level security;
revoke all on pfp_materials_v1.legacy_draft from public,anon,authenticated,service_role;
create function public.pfp_materials_legacy_draft_v1(
 p_raw text,p_main text,p_login_hash text,p_lane text,p_digest text,p_profile jsonb,p_rev int,p_delta int)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare pid text; e pfp_materials_v1.enrollment; d pfp_materials_v1.legacy_draft; n int;
begin
 if p_lane is null or p_lane not in ('device','wallet','wallet_linked','account','group') or
    (p_digest is null or p_digest !~ '^[0-9a-f]{64}$') or
    jsonb_typeof(p_profile) is distinct from 'object' or octet_length(p_profile::text)>32768 or
    (p_rev is not null and p_rev<0) or (p_delta is not null and abs(p_delta::bigint)>10000000)
 then return jsonb_build_object('status','invalid'); end if;
 pid:=pfp_materials_v1.canonical(p_raw,p_main,p_login_hash);
 if pid is null then return jsonb_build_object('status','identity_changed');end if;
 select * into e from pfp_materials_v1.enrollment where player_id=pid for update;
 if not found or not e.compatible then return jsonb_build_object('status','legacy_allowed');end if;
 select * into d from pfp_materials_v1.legacy_draft where player_id=pid and raw_id=p_raw
 and epoch=e.epoch and payload_sha256=p_digest;
 if found then
   if (d.lane,d.profile,d.sent_rev,d.sent_delta) is distinct from (p_lane,p_profile,p_rev,p_delta)
   then return jsonb_build_object('status','request_conflict');end if;
   return jsonb_build_object('status','draft_preserved','retry',true,'requires_update',true);
 end if;
 -- Never evict unreviewed saves to make room for anonymous retry spam.
 select count(*) into n from pfp_materials_v1.legacy_draft where player_id=pid;
 if n>=64 then return jsonb_build_object('status','recovery_full','requires_update',true);end if;
 insert into pfp_materials_v1.legacy_draft(player_id,raw_id,lane,epoch,payload_sha256,profile,sent_rev,sent_delta,canonical_gold,canonical_levels,canonical_rev)
 values(pid,p_raw,p_lane,e.epoch,p_digest,p_profile,p_rev,p_delta,e.gold,e.levels,e.profile_rev);
 return jsonb_build_object('status','draft_preserved','retry',false,'requires_update',true);
end $$;
revoke all on function public.pfp_materials_legacy_draft_v1(text,text,text,text,text,jsonb,int,int) from public,anon,authenticated;
revoke execute on function public.pfp_materials_legacy_draft_v1(text,text,text,text,text,jsonb,int,int) from service_role;

-- Read-only recovery of old unsequenced saves previously preserved for this
-- exact authenticated device/account lane. Never interpret or apply a delta.
create function public.pfp_materials_legacy_export_v1(
 p_raw text,p_main text,p_login_hash text,p_digest text default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare pid text; rows jsonb;
begin
 if p_digest is not null and p_digest !~ '^[0-9a-f]{64}$' then return jsonb_build_object('ok',false,'why','invalid');end if;
 pid:=pfp_materials_v1.canonical(p_raw,p_main,p_login_hash);
 if pid is null then return jsonb_build_object('ok',false,'why','identity_changed');end if;
 -- List summaries only; exact digest returns one normalized save for download.
 -- Do not expose raw/canonical identities, epoch, proof hashes or credentials.
 if p_digest is null then
   select coalesce(jsonb_agg(jsonb_build_object('digest',d.payload_sha256,'lane',d.lane,'received',d.first_seen,
     'reportedGold',d.profile->'gold','revision',d.sent_rev,'status','unreconciled') order by d.first_seen desc),'[]'::jsonb)
   into rows from pfp_materials_v1.legacy_draft d where d.player_id=pid and d.raw_id=p_raw;
 else
   select coalesce(jsonb_agg(jsonb_build_object('digest',d.payload_sha256,'lane',d.lane,'received',d.first_seen,
     'profile',d.profile,'sentRevision',d.sent_rev,'sentDelta',d.sent_delta,'canonicalAtReceipt',jsonb_build_object(
      'gold',d.canonical_gold,'levels',d.canonical_levels,'rev',d.canonical_rev),
     'status','unreconciled') order by d.first_seen desc),'[]'::jsonb)
   into rows from pfp_materials_v1.legacy_draft d where d.player_id=pid and d.raw_id=p_raw and d.payload_sha256=p_digest;
 end if;
 return jsonb_build_object('ok',true,'drafts',rows);
end $$;
revoke all on function public.pfp_materials_legacy_export_v1(text,text,text,text) from public,anon,authenticated;
grant execute on function public.pfp_materials_legacy_export_v1(text,text,text,text) to service_role;


-- HELD: universal transaction-end invariant on enrolled account economics.
-- No fake acknowledgement, no automatic enrollment, and no old-client data
-- reset. Non-enrolled rows keep existing behavior. Approved transaction
-- writers must update the canonical enrollment mirror in the same SQL
-- transaction as the real save. An unadapted writer cannot refund a purchase.
create function pfp_materials_v1.check_canonical_writer()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare pid text; expected_store text; e pfp_materials_v1.enrollment; r jsonb;
 actual_gold int; actual_levels jsonb; actual_rev int; raw_old text; raw_new text;
begin
 expected_store:=case tg_table_name when 'pvp_dev_profiles' then 'dev' when 'pvp_profiles' then 'wallet' when 'pvp_group_saves' then 'group' else null end;
 if expected_store is null or tg_table_schema<>'public' then raise exception using errcode='P0001',message='invalid material writer target';end if;
 if tg_op<>'INSERT' then raw_old:=to_jsonb(old)->>(case when expected_store='group' then 'main' else 'id' end);end if;
 if tg_op<>'DELETE' then raw_new:=to_jsonb(new)->>(case when expected_store='group' then 'main' else 'id' end);end if;
 if tg_op='DELETE' or (tg_op='UPDATE' and raw_old is distinct from raw_new) then
   if exists(select 1 from pfp_materials_v1.enrollment x where x.player_id=raw_old and x.store=expected_store)
   then raise exception using errcode='P0001',message='enrolled material save requires custody-preserving identity transition';end if;
 end if;
 if raw_new is null then return null;end if;
 -- Use direct canonical identity, not a client-supplied alias. Auxiliary
 -- device rows of the owner group must retain their previous separate role.
 pid:=raw_new;
 select * into e from pfp_materials_v1.enrollment x where x.player_id=pid and x.store=expected_store for share;
 if not found then return null;end if;
 -- At transaction end compare the actual final row, not stale intermediate
 -- NEW records queued by individual updates. The profile row remains locked.
 if expected_store='dev' then select to_jsonb(x) into r from public.pvp_dev_profiles x where x.id=pid;
 elsif expected_store='wallet' then select to_jsonb(x) into r from public.pvp_profiles x where x.id=pid;
 else select to_jsonb(x) into r from public.pvp_group_saves x where x.main=pid;end if;
 if r is null then raise exception using errcode='P0001',message='material canonical save missing';end if;
 actual_gold:=(r->>'gold')::int;actual_levels:=r->'upgrades';
 actual_rev:=case when expected_store='group' then e.profile_rev else (r->>'shop_rev')::int end;
 if actual_gold is distinct from e.gold or actual_levels is distinct from e.levels or actual_rev is distinct from e.profile_rev
 then raise exception using errcode='P0001',message='material account save requires versioned reconciliation';end if;
 return null;
end $$;
revoke all on function pfp_materials_v1.check_canonical_writer() from public,anon,authenticated,service_role;


revoke all on all functions in schema pfp_materials_v1 from public,anon,authenticated,service_role;


do $$begin
 if exists(select 1 from pfp_materials_v1.control where enabled or paid_rack_enabled or paid_berth_enabled) or exists(select 1 from pfp_materials_v1.enrollment)
 or exists(select 1 from pg_trigger where tgname like 'pfp_materials_%')
 then raise exception 'inactive receipt foundation invariant failed';end if;
end $$;