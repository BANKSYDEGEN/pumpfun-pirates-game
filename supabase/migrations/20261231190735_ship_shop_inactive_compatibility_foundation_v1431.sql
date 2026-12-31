-- Inactive compatibility foundation. No live legacy writer, account records, triggers, enrollment or stock changed.
-- Preparation and cutover flags default FALSE. No new RPC write grants or raw receipt table rights.

-- wallet-writer-key.HELD.sql
-- A signed wallet can be open on multiple clients at once. Keep its canonical
-- balance as one account, but never share/overwrite the per-writer request
-- journal between two valid wallet sessions. Internal key contains only a
-- server-hashed session credential, never a raw token or client-supplied PID.
create or replace function pfp_materials_v1.snapshot_writer(p_raw text,p_lane text,p_proof text)
returns text language sql immutable security invoker set search_path=pg_catalog as $$
 select case when p_lane='device' and p_proof is null then p_raw
 when p_lane in ('wallet','wallet_linked') and p_proof ~ '^[0-9a-f]{64}$' then p_raw||':'||p_proof else null end
$$;
revoke all on function pfp_materials_v1.snapshot_writer(text,text,text) from public,anon,authenticated,service_role;

-- account-writer-key.HELD.sql
-- A fresh authenticated password session retains the same canonical account
-- but gets its own receipt sequence. Old-token receipts remain stored for
-- recovery, not overwritten/reset by re-login.
create or replace function pfp_materials_v1.account_writer(p_dev text,p_proof text)
returns text language sql immutable security invoker set search_path=pg_catalog as $$
 select case when p_dev ~ '^dev:[a-f0-9]{24}$' and p_proof ~ '^[a-f0-9]{64}$' then p_dev||':'||p_proof else null end
$$;
revoke all on function pfp_materials_v1.account_writer(text,text) from public,anon,authenticated,service_role;

-- snapshot-commit.wallet-writers.HELD.sql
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
 select * into q from public.pfp_snapshot_receipt_v1 where raw_id=pfp_materials_v1.snapshot_writer(p_raw,p_lane,p_proof) for update;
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
 values(pfp_materials_v1.snapshot_writer(p_raw,p_lane,p_proof),p_expected,p_lane,p_proof,p_seq,p_req,p_hash,p_base_at,st,ack)
 on conflict(raw_id) do update set main_id=excluded.main_id,lane=excluded.lane,proof_hash=excluded.proof_hash,
 seq=excluded.seq,request_id=excluded.request_id,payload_hash=excluded.payload_hash,base_at=excluded.base_at,
 committed_at=excluded.committed_at,receipt=excluded.receipt;
 return ack||jsonb_build_object('status','committed','cursor_current',true);
end $$;
revoke all on function public.pfp_snapshot_commit_v1(text,text,text,text,bigint,uuid,text,timestamptz,integer,jsonb,jsonb) from public,anon,authenticated;
revoke execute on function public.pfp_snapshot_commit_v1(text,text,text,text,bigint,uuid,text,timestamptz,integer,jsonb,jsonb) from service_role;

-- rack-snapshot.wallet-writers.HELD.sql
-- Isolated bridge: guest and wallet purchase/installation transactions use
-- the snapshot cursor from the exact acknowledged save. No production enable.
create or replace function public.pfp_snapshot_parts_tx_v1(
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
 select * into q from public.pfp_snapshot_receipt_v1 where raw_id=pfp_materials_v1.snapshot_writer(p_raw,p_lane,p_proof_hash) for update;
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
 base_at=p_base_at,committed_at=stamp,receipt=a where raw_id=pfp_materials_v1.snapshot_writer(p_raw,p_lane,p_proof_hash);
 return a||jsonb_build_object('status','committed','cursor_current',true);
end $$;
revoke all on function public.pfp_snapshot_parts_tx_v1(text,text,text,text,bigint,uuid,text,timestamptz,uuid,jsonb) from public,anon,authenticated;
revoke execute on function public.pfp_snapshot_parts_tx_v1(text,text,text,text,bigint,uuid,text,timestamptz,uuid,jsonb) from service_role;

-- account-sync-session-writers.HELD.sql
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
 select * into q from public.pfp_acct_sync_receipt_v2 where dev=pfp_materials_v1.account_writer(p_dev,p_token_hash) for update;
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
 values(pfp_materials_v1.account_writer(p_dev,p_token_hash),p_main,p_token_hash,p_seq,p_request_id,p_payload_sha256,p_base_at,d.last_at,confirmed)
 on conflict(dev) do update set main=excluded.main,token_hash=excluded.token_hash,seq=excluded.seq,
   request_id=excluded.request_id,payload_sha256=excluded.payload_sha256,base_at=excluded.base_at,
   committed_at=excluded.committed_at,receipt=excluded.receipt;
 return confirmed||jsonb_build_object('status','committed','cursor_current',true);
end;
$$;
revoke all on function public.pfp_acct_sync_commit_v2(text,text,text,bigint,text,text,timestamptz,integer,integer,timestamptz,jsonb,jsonb,jsonb,timestamptz,integer) from public,anon,authenticated;
revoke execute on function public.pfp_acct_sync_commit_v2(text,text,text,bigint,text,text,timestamptz,integer,integer,timestamptz,jsonb,jsonb,jsonb,timestamptz,integer) from service_role;

-- account-rack-session-writers.HELD.sql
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
 select * into q from public.pfp_acct_sync_receipt_v2 where dev=pfp_materials_v1.account_writer(p_raw,p_token_hash) for update;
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
 base_at=p_base_at,committed_at=stamp,receipt=confirmed where dev=pfp_materials_v1.account_writer(p_raw,p_token_hash);
 return confirmed||jsonb_build_object('status','committed','cursor_current',true);
end;
$$;
revoke all on function public.pfp_acct_parts_tx_v2(text,text,text,bigint,text,text,timestamptz,uuid,jsonb) from public,anon,authenticated;
revoke execute on function public.pfp_acct_parts_tx_v2(text,text,text,bigint,text,text,timestamptz,uuid,jsonb) from service_role;

-- materials-checkpoint.session-writers.HELD.sql
-- Read-only candidate cursor, NOT an enrollment or acknowledgment.
-- A new runtime must perform an exact versioned save and durably verify its
-- returned receipt before claiming a prepared lane. Existing receipt rows
-- require the original local journal; never seed or replace a missing one.
create or replace function public.pfp_material_checkpoint_v1(p_raw text,p_main text,p_login_hash text,p_lane text)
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
   select q.seq into seq from public.pfp_acct_sync_receipt_v2 q where dev=pfp_materials_v1.account_writer(p_raw,p_login_hash);
   if found then return jsonb_build_object('ok',false,'why','existing_journal_required','seq',seq);end if;
   select to_jsonb(p) into r from public.pvp_dev_profiles p where id=p_main;
   if not found then return jsonb_build_object('ok',false,'why','missing_profile');end if;
   base:=to_jsonb(d.last_at);
 elsif p_lane in ('device','wallet','wallet_linked') then
   if exists(select 1 from public.pvp_alias where main=p_main) then return jsonb_build_object('ok',false,'why','identity_changed');end if;
   if p_lane='device' and (p_raw !~ '^dev:[a-f0-9]{24}$' or p_login_hash is not null) or
      p_lane<>'device' and (p_raw !~ '^wallet:[1-9A-HJ-NP-Za-km-z]{32,44}$' or p_login_hash is null) then return jsonb_build_object('ok',false,'why','identity_changed');end if;
   select q.seq into seq from public.pfp_snapshot_receipt_v1 q where raw_id=pfp_materials_v1.snapshot_writer(p_raw,p_lane,p_login_hash);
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

-- writer-readiness.session-writers.HELD.sql
-- HELD. Genuine versioned receipt readiness for a future optional stock
-- cutover. No enrollment, no token revocation or account reset. An account
-- with an unavailable active device does not become eligible automatically.
create table pfp_materials_v1.writer_ready (
 player_id text not null, raw_id text not null,
 lane text not null check(lane in ('device','wallet','wallet_linked','account','group')),
 seq bigint not null check(seq>0), request_id uuid not null, cursor text not null,
 proof_hash text, gold integer not null, levels jsonb not null, profile_rev int not null,
 prestige int not null, confirmed_at timestamptz not null default clock_timestamp(),
 primary key(player_id,raw_id)
);
alter table pfp_materials_v1.writer_ready enable row level security;
revoke all on pfp_materials_v1.writer_ready from public,anon,authenticated,service_role;

-- No raw IDs are exposed in status. For registered password accounts the
-- retired account-root DK is not an active password device; a late legacy
-- save must go through the protected-draft path instead of overwriting stock.
create or replace function pfp_materials_v1.active_writers(p_pid text,p_raw text)
returns table(raw_id text, lane text, proof_hash text)
language sql stable security definer set search_path=pg_catalog as $$
 with kinds as (
  select exists(select 1 from public.pvp_alias where main=p_pid) as group_mode,
         exists(select 1 from public.pvp_accounts where main=p_pid) as password_mode
 ), required as (
   select d.dev as raw_id,'account'::text as lane,d.token_hash as proof_hash
     from public.pvp_acct_devices d,kinds k where d.main=p_pid and d.expires_at>now() and not k.group_mode
   union
   select x.dev,'group',a.token_hash from public.pvp_group_saves g cross join lateral unnest(g.devs) x(dev) cross join kinds k left join public.pvp_acct_devices a on a.dev=x.dev and a.main=p_pid and a.expires_at>now() where g.main=p_pid and k.group_mode
   union
   select a.dev,'group',d.token_hash from public.pvp_alias a cross join kinds k left join public.pvp_acct_devices d on d.dev=a.dev and d.main=p_pid and d.expires_at>now() where a.main=p_pid and k.group_mode
   union
   select p_pid,'device',null::text from kinds k where p_pid like 'dev:%' and not k.group_mode and not k.password_mode
   union
   select p_pid,'wallet',ss.token_hash from kinds k join public.pvp_sessions ss on 'wallet:'||ss.wallet=p_pid and ss.expires_at>now() where p_pid like 'wallet:%' and not k.group_mode
   union
   select 'wallet:'||p.wallet,'wallet_linked',ss.token_hash from public.pvp_players p join public.pvp_sessions ss on ss.wallet=p.wallet and ss.expires_at>now() cross join kinds k where p.id=p_pid and p.wallet is not null and p_pid like 'dev:%' and not k.group_mode
   union
   select l.wallet,'wallet_linked',ss.token_hash from public.pvp_links l join public.pvp_sessions ss on 'wallet:'||ss.wallet=l.wallet and ss.expires_at>now() cross join kinds k where l.profile=p_pid and l.wallet is not null and l.merged and not k.group_mode
 )
 select distinct q.raw_id,q.lane,q.proof_hash from required q
$$;
revoke all on function pfp_materials_v1.active_writers(text,text) from public,anon,authenticated,service_role;

-- Resolve the exact latest persisted receipt and current canonical economic
-- state. This is a readiness record, not a claim of game earnings; no write
-- to a live profile is performed here.
create or replace function public.pfp_material_writer_ack_v1(
 p_raw text,p_main text,p_login_hash text,p_lane text,p_seq bigint,p_request uuid,p_cursor text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare pid text; g int; lv jsonb; rv int; pr int; row_json jsonb; rec jsonb; proof text; actual_seq bigint; actual_req uuid; actual_cursor text;
begin
 if p_lane is null or p_lane not in ('device','wallet','wallet_linked','account','group') or p_seq is null or p_seq<1 or p_request is null or p_cursor is null or length(p_cursor)>64
 then return jsonb_build_object('ok',false,'why','invalid');end if;
 pid:=pfp_materials_v1.canonical(p_raw,p_main,p_login_hash);
 if pid is null then return jsonb_build_object('ok',false,'why','identity_changed');end if;
 if not exists(select 1 from pfp_materials_v1.active_writers(pid,p_raw) w where w.raw_id=p_raw and w.lane=p_lane and w.proof_hash is not distinct from p_login_hash) then
   return jsonb_build_object('ok',false,'why','not_active_writer');end if;
 if p_lane='group' then
   select to_jsonb(s) into row_json from public.pvp_group_saves s where s.main=pid;
   select q.seq,q.request_id,q.cursor::text,q.receipt into actual_seq,actual_req,actual_cursor,rec from public.pfp_group_receipt_v1 q where q.raw_id=p_raw and q.main_id=pid;
   rv:=coalesce((select profile_rev from pfp_materials_v1.enrollment where player_id=pid),0);
 elsif p_lane='account' then
   select to_jsonb(s) into row_json from public.pvp_dev_profiles s where s.id=pid;
   select q.seq,q.request_id::uuid,q.committed_at::text,q.receipt,q.token_hash into actual_seq,actual_req,actual_cursor,rec,proof from public.pfp_acct_sync_receipt_v2 q where q.dev=pfp_materials_v1.account_writer(p_raw,p_login_hash) and q.main=pid;
   if proof is distinct from p_login_hash or (rec->>'pend')::int is distinct from 0
     or not exists(select 1 from public.pvp_acct_devices d where d.dev=p_raw and d.main=pid and d.token_hash=p_login_hash and d.last is not distinct from rec->'mirror')
   then return jsonb_build_object('ok',false,'why','account_pending');end if;
 else
   if p_lane='wallet' then select to_jsonb(s) into row_json from public.pvp_profiles s where s.id=pid;
   else select to_jsonb(s) into row_json from public.pvp_dev_profiles s where s.id=pid;end if;
   select q.seq,q.request_id,q.committed_at::text,q.receipt,q.proof_hash into actual_seq,actual_req,actual_cursor,rec,proof from public.pfp_snapshot_receipt_v1 q where q.raw_id=pfp_materials_v1.snapshot_writer(p_raw,p_lane,p_login_hash) and q.main_id=pid and q.lane=p_lane;
   if proof is distinct from p_login_hash then return jsonb_build_object('ok',false,'why','identity_changed');end if;
 end if;
 if row_json is null or rec is null or actual_seq is distinct from p_seq or actual_req is distinct from p_request then return jsonb_build_object('ok',false,'why','receipt_missing');end if;
 if p_lane='group' then
   if p_cursor is distinct from actual_cursor then return jsonb_build_object('ok',false,'why','cursor_changed');end if;
 else
   begin if p_cursor::timestamptz is distinct from actual_cursor::timestamptz then return jsonb_build_object('ok',false,'why','cursor_changed');end if;
   exception when invalid_datetime_format or datetime_field_overflow then return jsonb_build_object('ok',false,'why','invalid');end;
   rv:=(row_json->>'shop_rev')::int;
 end if;
 g:=(row_json->>'gold')::int;lv:=row_json->'upgrades';pr:=coalesce((select level from public.pvp_prestige where player_id=pid),0);
 if (rec->>'gold')::int is distinct from g or rec->'levels' is distinct from lv or
    (case when p_lane='group' then (rec->>'profileRev')::int else (rec->>'rev')::int end) is distinct from rv or
    coalesce((row_json->>'gold_pending')::int,0)<>0
 then return jsonb_build_object('ok',false,'why','save_changed');end if;
 insert into pfp_materials_v1.writer_ready(player_id,raw_id,lane,seq,request_id,cursor,proof_hash,gold,levels,profile_rev,prestige)
 values(pid,case when p_lane='account' then pfp_materials_v1.account_writer(p_raw,p_login_hash) when p_lane in ('wallet','wallet_linked') then pfp_materials_v1.snapshot_writer(p_raw,p_lane,p_login_hash) else p_raw end,p_lane,p_seq,p_request,actual_cursor,p_login_hash,g,lv,rv,pr)
 on conflict(player_id,raw_id) do update set lane=excluded.lane,seq=excluded.seq,request_id=excluded.request_id,cursor=excluded.cursor,proof_hash=excluded.proof_hash,
 gold=excluded.gold,levels=excluded.levels,profile_rev=excluded.profile_rev,prestige=excluded.prestige,confirmed_at=clock_timestamp();
 return jsonb_build_object('ok',true,'ready',true,'seq',p_seq);
end $$;
revoke all on function public.pfp_material_writer_ack_v1(text,text,text,text,bigint,uuid,text) from public,anon,authenticated,service_role;

create or replace function public.pfp_material_writer_status_v1(p_raw text,p_main text,p_login_hash text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare pid text; r jsonb; g int; lv jsonb; rv int; pr int; total int; ready int; group_mode boolean; pending bool;
begin
 pid:=pfp_materials_v1.canonical(p_raw,p_main,p_login_hash);
 if pid is null then return jsonb_build_object('ok',false,'why','identity_changed');end if;
 group_mode:=exists(select 1 from public.pvp_alias where main=pid);
 if group_mode then select to_jsonb(x) into r from public.pvp_group_saves x where x.main=pid;
 rv:=coalesce((select profile_rev from pfp_materials_v1.enrollment where player_id=pid),0);
 elsif pid like 'wallet:%' then select to_jsonb(x) into r from public.pvp_profiles x where x.id=pid;rv:=(r->>'shop_rev')::int;
 else select to_jsonb(x) into r from public.pvp_dev_profiles x where x.id=pid;rv:=(r->>'shop_rev')::int;end if;
 if r is null then return jsonb_build_object('ok',false,'why','missing_profile');end if;
 g:=(r->>'gold')::int;lv:=r->'upgrades';pr:=coalesce((select level from public.pvp_prestige where player_id=pid),0);
 pending:=coalesce((r->>'gold_pending')::int,0)<>0;
 select count(*),count(*) filter(where
    a.seq is not null and a.gold=g and a.levels=lv and a.profile_rev=rv and a.prestige=pr and
    case when w.lane='account' then a.proof_hash=w.proof_hash and exists(select 1 from public.pfp_acct_sync_receipt_v2 q where q.dev=pfp_materials_v1.account_writer(w.raw_id,w.proof_hash) and q.main=pid and q.seq=a.seq and q.request_id=a.request_id::text and q.token_hash=a.proof_hash)
    when w.lane='group' then a.proof_hash is not distinct from w.proof_hash and exists(select 1 from public.pfp_group_receipt_v1 q where q.raw_id=w.raw_id and q.main_id=pid and q.seq=a.seq and q.request_id=a.request_id)
    else (w.lane='device' or exists(select 1 from public.pvp_sessions ss where ss.token_hash=a.proof_hash and 'wallet:'||ss.wallet=w.raw_id and ss.expires_at>now())) and exists(select 1 from public.pfp_snapshot_receipt_v1 q where q.raw_id=pfp_materials_v1.snapshot_writer(w.raw_id,w.lane,w.proof_hash) and q.main_id=pid and q.seq=a.seq and q.request_id=a.request_id and q.lane=w.lane and q.proof_hash is not distinct from a.proof_hash)
    end)
 into total,ready from pfp_materials_v1.active_writers(pid,p_raw) w left join pfp_materials_v1.writer_ready a on a.player_id=pid and a.raw_id=case when w.lane='account' then pfp_materials_v1.account_writer(w.raw_id,w.proof_hash) when w.lane in ('wallet','wallet_linked') then pfp_materials_v1.snapshot_writer(w.raw_id,w.lane,w.proof_hash) else w.raw_id end and a.lane=w.lane;
 return jsonb_build_object('ok',true,'activeWriters',total,'readyWriters',ready,'pendingLegacyGold',pending,'canRequestCutover',total>0 and total=ready and not pending);
end $$;
revoke all on function public.pfp_material_writer_status_v1(text,text,text) from public,anon,authenticated,service_role;

-- enrollment.DRAFT.sql
-- Held: deployment-only canonical drain permit, not exposed to Edge/client.
-- A trusted enrollment coordinator must attest every existing session/device
-- and bar incompatible admission before writing this private permit.
create table pfp_materials_v1.drain_permit(
 player_id text primary key, identities text[] not null, store text not null check(store in('dev','group','wallet')),
 gold integer not null, levels jsonb not null, profile_rev integer not null, prestige integer not null,
 -- The coordinator must attest ALL server-side shadows, pending pots and custody rows.
 custody_snapshot jsonb not null check(jsonb_typeof(custody_snapshot)='object'),
 issued_at timestamptz default clock_timestamp() not null, expires_at timestamptz not null,
 check(expires_at>issued_at and expires_at<=issued_at+interval '60 sec')
);
alter table pfp_materials_v1.drain_permit enable row level security;
revoke all on pfp_materials_v1.drain_permit from public,anon,authenticated,service_role;
-- A private exact snapshot (never a public response). Row ordering is deterministic.
-- Includes inactive device/wallet saves so a shadow change cannot be missed.
create or replace function pfp_materials_v1.drain_snapshot(p_ids text[])
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
select jsonb_build_object(
 'dev',coalesce((select jsonb_agg(to_jsonb(d) order by d.id) from public.pvp_dev_profiles d where d.id=any(p_ids)),'[]'::jsonb),
 'wallet',coalesce((select jsonb_agg(to_jsonb(d) order by d.id) from public.pvp_profiles d where d.id=any(p_ids)),'[]'::jsonb),
 'group',coalesce((select jsonb_agg(to_jsonb(d) order by d.main) from public.pvp_group_saves d where d.main=any(p_ids)),'[]'::jsonb),
 'pot',coalesce((select jsonb_agg(to_jsonb(d) order by d.player_id) from public.pvp_inv_owner_pot d where d.player_id=any(p_ids)),'[]'::jsonb),
 'inv',coalesce((select jsonb_agg(to_jsonb(d) order by to_jsonb(d)) from public.pvp_inv d where d.player_id=any(p_ids)),'[]'::jsonb),
 'storage',coalesce((select jsonb_agg(to_jsonb(d) order by d.player_id,d.cottage_id,d.slot) from public.pvp_house_storage d where d.player_id=any(p_ids)),'[]'::jsonb),
 'houses',coalesce((select jsonb_agg(to_jsonb(d) order by d.player_id,d.cottage_id) from public.pvp_houses d where d.player_id=any(p_ids)),'[]'::jsonb),
 'maps',coalesce((select jsonb_agg(to_jsonb(d) order by d.player_id,d.id) from public.pvp_maps d where d.player_id=any(p_ids)),'[]'::jsonb),
 'owned',coalesce((select jsonb_agg(to_jsonb(d) order by d.player_id,d.item) from public.pvp_owned d where d.player_id=any(p_ids)),'[]'::jsonb),
 'prestige',coalesce((select jsonb_agg(to_jsonb(d) order by d.player_id) from public.pvp_prestige d where d.player_id=any(p_ids)),'[]'::jsonb)
) $$;
revoke all on function pfp_materials_v1.drain_snapshot(text[]) from public,anon,authenticated,service_role;

create or replace function pfp_materials_v1.enroll_drained(p_raw text,p_expected text,p_login_hash text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare pid text; p pfp_materials_v1.drain_permit; ids text[]; kind text; g integer; lv jsonb; rv integer; pres integer; e pfp_materials_v1.enrollment; seeded text[];
begin
 -- Row- and relation-level lock scope is acceptable only during separately
 -- queued maintenance enrollment, not a public gameplay RPC.
 lock table public.pvp_alias,public.pvp_links,public.pvp_players,public.pvp_acct_devices,public.pvp_accounts,public.pvp_profiles,public.pvp_dev_profiles,public.pvp_group_saves,public.pvp_prestige,public.pvp_inv_owner_pot,public.pvp_inv,public.pvp_owned,public.pvp_house_storage,public.pvp_houses,public.pvp_maps in share row exclusive mode;
 pid:=pfp_materials_v1.canonical(p_raw,p_expected,p_login_hash);
 if pid is null then return jsonb_build_object('ok',false,'why','identity');end if;
 if exists(select 1 from pfp_materials_v1.enrollment where player_id=pid) then return jsonb_build_object('ok',false,'why','already_enrolled');end if;
 select * into p from pfp_materials_v1.drain_permit where player_id=pid and expires_at>clock_timestamp() for update;
 if not found then return jsonb_build_object('ok',false,'why','no_trusted_drain');end if;
 select array_agg(i order by i) into ids from (
 select pid i union select dev from public.pvp_alias where main=pid
 union select dev from public.pvp_acct_devices where main=pid
 union select dev from public.pvp_links where profile=pid
 union select wallet from public.pvp_links where profile=pid and wallet is not null
 union select unnest(devs) from public.pvp_group_saves where main=pid
 union select 'wallet:'||wallet from public.pvp_players where id=pid and wallet is not null
 ) s;
 if p.identities is distinct from ids then return jsonb_build_object('ok',false,'why','alias_set_changed');end if;
 if exists(select 1 from unnest(ids) i where public.pvp_main(i)<>pid and not exists(select 1 from public.pvp_acct_devices a where a.dev=i and a.main=pid and a.expires_at<=clock_timestamp())) then return jsonb_build_object('ok',false,'why','identity_changed');end if;
 if exists(select 1 from public.pvp_links where (profile=pid or dev=pid) and not merged) then return jsonb_build_object('ok',false,'why','unmerged_link');end if;
 if public.pvp_is_owner(pid) and not exists(select 1 from public.pvp_alias where main=pid) then
   return jsonb_build_object('ok',false,'why','owner_auxiliary_lane');
 end if;
 if exists(select 1 from public.pvp_alias where main=pid) then
  -- The actual legacy wallet load reads the dev row, whereas owner group
  -- clients use group. Never silently switch this dual-lane account.
  if exists(select 1 from unnest(ids) i where i like 'wallet:%') then
    return jsonb_build_object('ok',false,'why','owner_wallet_dual_lane');end if;
  kind:='group';select gold,upgrades,devs into g,lv,seeded from public.pvp_group_saves where main=pid for update;rv:=0;
  if exists(select 1 from public.pvp_alias a where a.main=pid and not a.dev=any(seeded)) then return jsonb_build_object('ok',false,'why','unseeded_group');end if;
 elsif pid like 'wallet:%' then kind:='wallet';select gold,upgrades,shop_rev into g,lv,rv from public.pvp_profiles where id=pid for update;
 else kind:='dev';select gold,upgrades,shop_rev into g,lv,rv from public.pvp_dev_profiles where id=pid for update;
 end if;
 if kind='group' and not (p_raw=any(seeded)) then return jsonb_build_object('ok',false,'why','unseeded_group');end if;
 if g is null or p.store<>kind then return jsonb_build_object('ok',false,'why','store_scope');end if;
 -- Unreconciled legacy local/remote pending deltas must not be silently reset.
 if exists(select 1 from public.pvp_dev_profiles d where d.id=any(ids) and d.gold_pending<>0) then return jsonb_build_object('ok',false,'why','pending_legacy_credit');end if;
 select coalesce((select level from public.pvp_prestige where player_id=pid),0) into pres;
 if (g,lv,rv,pres) is distinct from (p.gold,p.levels,p.profile_rev,p.prestige) then return jsonb_build_object('ok',false,'why','drained_snapshot_changed');end if;
 if p.custody_snapshot is distinct from pfp_materials_v1.drain_snapshot(ids) then
   return jsonb_build_object('ok',false,'why','drained_custody_changed');end if;
 if exists(select 1 from public.pvp_inv_owner_pot where player_id=any(ids) and gold<>0) then
   return jsonb_build_object('ok',false,'why','pending_legacy_pot');end if;
 if exists(select 1 from jsonb_each(lv) j where not exists(select 1 from pfp_materials_v1.tracks t where t.track=j.key and jsonb_typeof(j.value)='number' and (j.value#>>'{}') ~ '^[0-9]+$' and (j.value#>>'{}')::numeric<=t.cap)) then return jsonb_build_object('ok',false,'why','invalid_existing_levels');end if;
 insert into pfp_materials_v1.enrollment(player_id,store,gold,levels,profile_rev,prestige,compatible) values(pid,kind,g,lv,rv,pres,true) returning * into e;
 delete from pfp_materials_v1.drain_permit where player_id=pid;
 return pfp_materials_v1.view_for(e);
end $$;
revoke all on function pfp_materials_v1.enroll_drained(text,text,text) from public,anon,authenticated,service_role;

-- opt-in-enrollment.HELD.sql
-- HELD: optional stock account cutover, never automatic on login or update.
-- Requires actual current-writer receipt acknowledgments, exact custody
-- snapshot, and a separate explicit player's choice. Legacy offline drafts
-- are retained for reconciliation; no old session is revoked or reset.
alter table pfp_materials_v1.control add column cutover_enabled boolean not null default false;
create or replace function public.pfp_material_enroll_opt_in_v1(p_raw text,p_main text,p_login_hash text,p_consent text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare pid text; ready jsonb; ids text[]; r jsonb; kind text; g int; lv jsonb; rv int; pr int; result jsonb;
begin
 if p_consent is distinct from 'ship-supplies-versioned-save-v1' then return jsonb_build_object('ok',false,'why','explicit_consent_required');end if;
 perform 1 from pfp_materials_v1.control where enabled and paid_rack_enabled and paid_berth_enabled and cutover_enabled for share;
 if not found then return jsonb_build_object('ok',false,'why','disabled');end if;
 -- Match private enrollment lock order; readiness receipt and custody checks
 -- are inside the same transaction. No profile row or credit is rewritten.
 lock table public.pvp_alias,public.pvp_links,public.pvp_players,public.pvp_acct_devices,public.pvp_accounts,public.pvp_profiles,public.pvp_dev_profiles,public.pvp_group_saves,public.pvp_prestige,public.pvp_inv_owner_pot,public.pvp_inv,public.pvp_owned,public.pvp_house_storage,public.pvp_houses,public.pvp_maps in share row exclusive mode;
 lock table public.pfp_snapshot_receipt_v1,public.pfp_acct_sync_receipt_v2,public.pfp_group_receipt_v1,pfp_materials_v1.writer_ready in share row exclusive mode;
 pid:=pfp_materials_v1.canonical(p_raw,p_main,p_login_hash);
 if pid is null then return jsonb_build_object('ok',false,'why','identity_changed');end if;
 if exists(select 1 from pfp_materials_v1.enrollment where player_id=pid) then
   return jsonb_build_object('ok',false,'why','already_enrolled');end if;
 ready:=public.pfp_material_writer_status_v1(p_raw,p_main,p_login_hash);
 if ready->>'canRequestCutover' is distinct from 'true' then return jsonb_build_object('ok',false,'why','writers_not_ready','readiness',ready);end if;
 select array_agg(i order by i) into ids from (
 select pid i union select dev from public.pvp_alias where main=pid
 union select dev from public.pvp_acct_devices where main=pid
 union select dev from public.pvp_links where profile=pid
 union select wallet from public.pvp_links where profile=pid and wallet is not null
 union select unnest(devs) from public.pvp_group_saves where main=pid
 union select 'wallet:'||wallet from public.pvp_players where id=pid and wallet is not null
 ) s;
 if exists(select 1 from public.pvp_alias where main=pid) then
   kind:='group';select to_jsonb(x) into r from public.pvp_group_saves x where main=pid;rv:=0;
 elsif pid like 'wallet:%' then
   kind:='wallet';select to_jsonb(x) into r from public.pvp_profiles x where id=pid;rv:=(r->>'shop_rev')::int;
 else
   kind:='dev';select to_jsonb(x) into r from public.pvp_dev_profiles x where id=pid;rv:=(r->>'shop_rev')::int;
 end if;
 if r is null then return jsonb_build_object('ok',false,'why','missing_profile');end if;
 g:=(r->>'gold')::int;lv:=r->'upgrades';pr:=coalesce((select level from public.pvp_prestige where player_id=pid),0);
 insert into pfp_materials_v1.drain_permit(player_id,identities,store,gold,levels,profile_rev,prestige,custody_snapshot,expires_at)
 values(pid,ids,kind,g,lv,rv,pr,pfp_materials_v1.drain_snapshot(ids),clock_timestamp()+interval '30 seconds')
 on conflict(player_id) do nothing;
 if not found then return jsonb_build_object('ok',false,'why','enrollment_pending');end if;
 result:=pfp_materials_v1.enroll_drained(p_raw,p_main,p_login_hash);
 if result->>'ok' is distinct from 'true' then
   delete from pfp_materials_v1.drain_permit where player_id=pid;
   return result;
 end if;
 -- No raw internal identity in client reply. It must retain its existing
 -- durable receipt journal and refresh authoritative stock state.
 return result-'scope';
end $$;
revoke all on function public.pfp_material_enroll_opt_in_v1(text,text,text,text) from public,anon,authenticated,service_role;

-- material-prepare-gate.HELD.sql
-- Separate OFF-by-default preparation gate. Players may explicitly prepare
-- their own save writer; this does not enable stock or enroll an account.
alter table pfp_materials_v1.control add column prepare_enabled boolean not null default false;
create or replace function public.pfp_material_prepare_ready_v1(p_raw text,p_main text,p_login_hash text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare pid text; r jsonb;rv int;pr int;enabled bool;joined bool;
begin
 pid:=pfp_materials_v1.canonical(p_raw,p_main,p_login_hash);
 if pid is null then return jsonb_build_object('ok',false,'why','identity_changed');end if;
 enabled:=exists(select 1 from pfp_materials_v1.control where prepare_enabled);
 joined:=exists(select 1 from pfp_materials_v1.enrollment where player_id=pid);
 if not enabled or joined then return jsonb_build_object('ok',true,'canPrepare',enabled,'enrolled',joined);end if;
 if exists(select 1 from public.pvp_alias where main=pid) then select to_jsonb(x) into r from public.pvp_group_saves x where main=pid;rv:=0;
 elsif pid like 'wallet:%' then select to_jsonb(x) into r from public.pvp_profiles x where id=pid;rv:=(r->>'shop_rev')::int;
 else select to_jsonb(x) into r from public.pvp_dev_profiles x where id=pid;rv:=(r->>'shop_rev')::int;end if;
 if r is null then return jsonb_build_object('ok',false,'why','missing_profile');end if;
 pr:=coalesce((select level from public.pvp_prestige where player_id=pid),0);
 return jsonb_build_object('ok',true,'canPrepare',true,'enrolled',false,'gold',(r->>'gold')::int,'levels',r->'upgrades','profileRev',rv,'prestige',pr);
end $$;
revoke all on function public.pfp_material_prepare_ready_v1(text,text,text) from public,anon,authenticated,service_role;

-- exact-first-rebase.HELD.sql
-- HELD: receipt-only exact canonical rebase after existing server economic
-- events or a second compatible device changes canonical progress. No gold,
-- stock, level, gear or stats is credited/overwritten; an unequal local
-- profile is preserved for recovery, never guessed as an earnings delta.
create or replace function public.pfp_material_exact_rebase_v1(
 p_raw text,p_main text,p_login_hash text,p_lane text,p_seq bigint,p_req uuid,p_hash text,p_base text,p_local jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare pid text;e pfp_materials_v1.enrollment;g public.pvp_group_saves%rowtype;r jsonb;d public.pvp_acct_devices%rowtype;
 qg public.pfp_group_receipt_v1%rowtype;qa public.pfp_acct_sync_receipt_v2%rowtype;qs public.pfp_snapshot_receipt_v1%rowtype;
 old_seq bigint;old_req uuid;old_hash text;old_base text;old_receipt jsonb;new_cursor text;stamp timestamptz;pr int;canonical jsonb;next_mirror jsonb;ack jsonb;already_enrolled boolean;existing_receipt boolean;
begin
 if p_req is null or p_seq is null or p_seq<1 or p_seq>9007199254740991 or p_hash is null or p_hash !~ '^[0-9a-f]{64}$'
 or (p_base is null and (p_lane<>'group' or p_seq<>1)) or length(p_base)>64 or p_lane is null or p_lane not in ('device','wallet','wallet_linked','account','group') or jsonb_typeof(p_local) is distinct from 'object'
 then return jsonb_build_object('status','invalid');end if;
 pid:=pfp_materials_v1.canonical(p_raw,p_main,p_login_hash);
 if pid is null then return jsonb_build_object('status','identity_changed');end if;
 if p_lane='group' then
  select * into g from public.pvp_group_saves where main=pid and p_raw=any(devs) for update;
  if not found then return jsonb_build_object('status','not_prepared');end if;
  r:=to_jsonb(g);
  select * into qg from public.pfp_group_receipt_v1 where raw_id=p_raw for update;
  if found and qg.main_id is distinct from pid then return jsonb_build_object('status','identity_changed');end if;
  existing_receipt:=found;
  if existing_receipt then old_seq:=qg.seq;old_req:=qg.request_id;old_hash:=qg.payload_hash;old_base:=qg.base_cursor::text;old_receipt:=qg.receipt;new_cursor:=qg.cursor::text;
  else old_seq:=0;new_cursor:=null;end if;
 elsif p_lane='account' then
  select to_jsonb(x) into r from public.pvp_dev_profiles x where x.id=pid for update;
  select * into d from public.pvp_acct_devices where dev=p_raw and main=pid and token_hash=p_login_hash and expires_at>clock_timestamp() for update;
  if not found then return jsonb_build_object('status','identity_changed');end if;
  select * into qa from public.pfp_acct_sync_receipt_v2 where dev=pfp_materials_v1.account_writer(p_raw,p_login_hash) for update;
  if found and (qa.main is distinct from pid or qa.token_hash is distinct from p_login_hash) then return jsonb_build_object('status','identity_changed');end if;
  existing_receipt:=found;
  if existing_receipt then old_seq:=qa.seq;old_req:=qa.request_id::uuid;old_hash:=qa.payload_sha256;old_base:=qa.base_at::text;old_receipt:=qa.receipt;new_cursor:=qa.committed_at::text;
  else old_seq:=0;new_cursor:=d.last_at::text;end if;
 else
  if p_lane='wallet' then select to_jsonb(x) into r from public.pvp_profiles x where x.id=pid for update;
  else select to_jsonb(x) into r from public.pvp_dev_profiles x where x.id=pid for update;end if;
  select * into qs from public.pfp_snapshot_receipt_v1 where raw_id=pfp_materials_v1.snapshot_writer(p_raw,p_lane,p_login_hash) for update;
  if found and (qs.main_id is distinct from pid or qs.lane is distinct from p_lane or qs.proof_hash is distinct from p_login_hash) then return jsonb_build_object('status','identity_changed');end if;
  existing_receipt:=found;
  if existing_receipt then old_seq:=qs.seq;old_req:=qs.request_id;old_hash:=qs.payload_hash;old_base:=qs.base_at::text;old_receipt:=qs.receipt;new_cursor:=qs.committed_at::text;
  else old_seq:=0;new_cursor:=r->>'updated_at';end if;
 end if;
 if r is null then return jsonb_build_object('status','missing_profile');end if;
 select * into e from pfp_materials_v1.enrollment where player_id=pid for update;
 already_enrolled:=found;
 pr:=coalesce((select level from public.pvp_prestige where player_id=pid),0);
 if already_enrolled then
   if not e.compatible or not exists(select 1 from pfp_materials_v1.control where enabled) then return jsonb_build_object('status','not_enrolled');end if;
 else
   if not exists(select 1 from pfp_materials_v1.control where prepare_enabled) then return jsonb_build_object('status','preparation_disabled');end if;
   e.gold:=(r->>'gold')::int;e.levels:=r->'upgrades';e.profile_rev:=case when p_lane='group' then 0 else (r->>'shop_rev')::int end;e.prestige:=pr;e.revision:=0;
 end if;
 if (r->>'gold')::int is distinct from e.gold or r->'upgrades' is distinct from e.levels or
 (p_lane<>'group' and (r->>'shop_rev')::int is distinct from e.profile_rev) or coalesce((r->>'gold_pending')::int,0)<>0
 then return jsonb_build_object('status','reconciliation_required');end if;
 if pr is distinct from e.prestige then return jsonb_build_object('status','reconciliation_required');end if;
 -- Retry recovers only the exact same originally committed receipt.
 if p_seq=old_seq then
  if p_req is distinct from old_req or p_hash is distinct from old_hash or old_receipt->>'kind' is distinct from 'exact_rebase' then return jsonb_build_object('status','request_conflict');end if;
  if (case when p_lane='group' then p_base is distinct from old_base else p_base::timestamptz is distinct from old_base::timestamptz end)
  then return jsonb_build_object('status','request_conflict');end if;
  return old_receipt||jsonb_build_object('status','replayed','cursor_current',old_receipt->'materialRevision'=to_jsonb(e.revision::text) and (old_receipt->>'gold')::int=e.gold and (old_receipt->>'rev')::int=e.profile_rev and old_receipt->'levels'=e.levels and (old_receipt->>'prestige')::int=e.prestige
   and case when p_lane='group' then old_receipt->'group_row' is not distinct from r
   when p_lane='account' then d.last_at=qa.committed_at and d.last is not distinct from old_receipt->'mirror'
   else (r->>'updated_at')::timestamptz=qs.committed_at end);
 end if;
 if p_seq<>old_seq+1 then return jsonb_build_object('status','sequence_conflict');end if;
 if (case when p_lane='group' then p_base is distinct from new_cursor else p_base::timestamptz is distinct from new_cursor::timestamptz end) then
  return jsonb_build_object('status','base_conflict');end if;
 canonical:=jsonb_build_object('gold',e.gold,'levels',e.levels,'rev',e.profile_rev,'prestige',e.prestige);
 if p_lane<>'group' then canonical:=canonical||jsonb_build_object(
 'stats',jsonb_build_object('kills',r->'kills','deaths',r->'deaths','botKills',r->'bot_kills','harborKills',r->'harbor_kills','bossKills',r->'boss_kills','batteryHits',coalesce(r->'battery_hits','0'::jsonb)),
 'gear',r->'gear','skin',coalesce(r->'skin',r->'skins'->'equipped'));end if;
 -- Semantic zero tiers allowed; every other persisted field must be exactly
 -- current. Caller can keep unrelated pending earnings; do not rebase them.
 if p_local->'gold' is distinct from canonical->'gold' or p_local->'rev' is distinct from canonical->'rev'
 or p_local->'prestige' is distinct from canonical->'prestige' or jsonb_typeof(p_local->'levels') is distinct from 'object'
 or exists(select 1 from (select jsonb_object_keys(p_local->'levels') k union select jsonb_object_keys(e.levels) k) s
 where coalesce(p_local->'levels'->s.k,'0'::jsonb) is distinct from coalesce(e.levels->s.k,'0'::jsonb))
 or (p_lane<>'group' and (p_local->'stats' is distinct from canonical->'stats' or p_local->'gear' is distinct from canonical->'gear' or p_local->'skins'->'equipped' is distinct from canonical->'skin'))
 then return jsonb_build_object('status','local_unconfirmed');end if;
 if p_lane='group' then new_cursor:=gen_random_uuid()::text;
 elsif p_lane='account' then
  -- Current exact local profile equals the canonical state. Only update the
  -- authenticated device's baseline, without adding the difference to gold.
  next_mirror:=jsonb_build_object('gold',e.gold,'stats',canonical->'stats');
  stamp:=greatest(clock_timestamp(),d.last_at+interval '1 microsecond');
  update public.pvp_acct_devices set last=next_mirror,last_at=stamp where dev=p_raw;
  new_cursor:=to_jsonb(stamp)#>>'{}';
 else new_cursor:=r->>'updated_at';end if;
 ack:=canonical||jsonb_build_object('kind','exact_rebase','seq',p_seq,'request_id',p_req,'base_at',p_base,'cursor',new_cursor,
 'materialRevision',e.revision::text,'pend',0,'mirror',next_mirror,'group_row',case when p_lane='group' then r else null end);
 if p_lane='group' then
  insert into public.pfp_group_receipt_v1(raw_id,main_id,seq,request_id,payload_hash,base_cursor,cursor,receipt)
  values(p_raw,pid,p_seq,p_req,p_hash,p_base::uuid,new_cursor::uuid,ack)
  on conflict(raw_id) do update set seq=excluded.seq,request_id=excluded.request_id,payload_hash=excluded.payload_hash,base_cursor=excluded.base_cursor,cursor=excluded.cursor,receipt=excluded.receipt;
 elsif p_lane='account' then
  insert into public.pfp_acct_sync_receipt_v2(dev,main,token_hash,seq,request_id,payload_sha256,base_at,committed_at,receipt)
  values(pfp_materials_v1.account_writer(p_raw,p_login_hash),pid,p_login_hash,p_seq,p_req::text,p_hash,p_base::timestamptz,new_cursor::timestamptz,ack)
  on conflict(dev) do update set seq=excluded.seq,request_id=excluded.request_id,payload_sha256=excluded.payload_sha256,base_at=excluded.base_at,committed_at=excluded.committed_at,receipt=excluded.receipt;
 else
  insert into public.pfp_snapshot_receipt_v1(raw_id,main_id,lane,proof_hash,seq,request_id,payload_hash,base_at,committed_at,receipt)
  values(pfp_materials_v1.snapshot_writer(p_raw,p_lane,p_login_hash),pid,p_lane,p_login_hash,p_seq,p_req,p_hash,p_base::timestamptz,new_cursor::timestamptz,ack)
  on conflict(raw_id) do update set seq=excluded.seq,request_id=excluded.request_id,payload_hash=excluded.payload_hash,base_at=excluded.base_at,committed_at=excluded.committed_at,receipt=excluded.receipt;
 end if;
 return ack||jsonb_build_object('status','committed','cursor_current',true);
exception when invalid_datetime_format or datetime_field_overflow then return jsonb_build_object('status','invalid');
end $$;
revoke all on function public.pfp_material_exact_rebase_v1(text,text,text,text,bigint,uuid,text,text,jsonb) from public,anon,authenticated,service_role;

-- No previously disabled role may write directly or invoke these inactive adapters.
revoke all on table public.pfp_acct_sync_receipt_v2 from public,anon,authenticated,service_role;
do $$ begin
 if exists(select 1 from pfp_materials_v1.control where enabled or paid_rack_enabled or paid_berth_enabled or prepare_enabled or cutover_enabled)
 or exists(select 1 from pfp_materials_v1.enrollment)
 or exists(select 1 from pfp_materials_v1.stock)
 then raise exception 'inactive compatibility package requires empty gated state'; end if;
end $$;
