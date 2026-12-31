-- Additive inactive Ship Shop foundation. No existing writers or triggers are attached; no enrollment or stock transaction is reachable from the game.
create schema pfp_materials_v1;
revoke all on schema pfp_materials_v1 from public,anon,authenticated,service_role;
create table pfp_materials_v1.control(id boolean primary key default true check(id), enabled boolean not null default false);
insert into pfp_materials_v1.control default values;
create table pfp_materials_v1.tracks(track text primary key, cap integer not null check(cap in(6,8)));
insert into pfp_materials_v1.tracks values ('hull',6),('armor',6),('sails',6),('rudder',6),('cannons',8),('reload',6),('range',6);
create table pfp_materials_v1.catalog(sku text primary key,track text not null references pfp_materials_v1.tracks,price integer not null check(price in(5,50)),unique(track,price));
insert into pfp_materials_v1.catalog values
 ('timber:oak','hull',50),('timber:pegs','hull',5),
 ('fittings:ironplate','armor',50),('fittings:rivets','armor',5),
 ('canvas:cloth','sails',50),('canvas:thread','sails',5),
 ('timber:rudderstock','rudder',50),('fittings:hingepin','rudder',5),
 ('fittings:cannonmount','cannons',50),('fittings:mountpin','cannons',5),
 ('yard:tackle','reload',50),('yard:cord','reload',5),
 ('yard:glass','range',50),('yard:brassring','range',5);
create table pfp_materials_v1.recipe(track text not null references pfp_materials_v1.tracks,tier integer not null check(tier between 1 and 8), sku text not null references pfp_materials_v1.catalog,qty integer not null check(qty between 1 and 10000),primary key(track,tier,sku));
insert into pfp_materials_v1.recipe
 select t.track,c.tier,p.sku,case when p.price=50 then c.total/50 else (c.total%50)/5 end
 from pfp_materials_v1.tracks t join pfp_materials_v1.catalog p on p.track=t.track
 cross join (values (1,350),(2,810),(3,1400),(4,2250),(5,3540),(6,5630),(7,9050),(8,12920)) c(tier,total)
 where c.tier<=t.cap and (p.price=50 or c.total%50<>0);
-- An enrolled profile is deliberately fenced from all legacy gold/tier writers.
-- NO existing profiles may be enrolled until drained and all credit/spend/sync
-- and prestige operations use a common transaction/revision adapter.
create table pfp_materials_v1.enrollment(
 player_id text primary key, store text not null check(store in('dev','group','wallet')), epoch uuid not null default gen_random_uuid(),
 gold integer not null check(gold between 0 and 10000000), levels jsonb not null check(jsonb_typeof(levels)='object'),
 profile_rev integer not null check(profile_rev>=0), prestige integer not null check(prestige>=0),
 revision bigint not null default 0 check(revision>=0), compatible boolean not null default false
);
create table pfp_materials_v1.stock(
 player_id text not null references pfp_materials_v1.enrollment, sku text not null references pfp_materials_v1.catalog,
 qty integer not null check(qty between 0 and 10000),primary key(player_id,sku)
);
-- Only independently trusted room runtime may issue presence proofs in the
-- future. The ordinary Edge RPC and service_role cannot insert here.
-- Merely owning a v4 seat or a client-sent berth lease is NOT enough.
create table pfp_materials_v1.presence(
 id uuid primary key default gen_random_uuid(), player_id text not null references pfp_materials_v1.enrollment,
 raw_id text not null, enrollment_epoch uuid not null, op jsonb not null check(jsonb_typeof(op)='object'),
 prefix text not null, copy int not null, net text not null, seat text not null, room_epoch uuid not null, seat_joined timestamptz not null,
 berth text, berth_revision integer, site text not null check(site in('materials_store','own_berth')),
 rack text check(rack in('timber','canvas','fittings','yard')),
 check((site='materials_store' and rack is not null) or (site='own_berth' and rack is null)),
 issued_at timestamptz not null default clock_timestamp(), expires_at timestamptz not null, used_req text unique,
 check(expires_at>issued_at and expires_at<=issued_at+interval '10 sec'),
 check(site<>'own_berth' or (berth is not null and berth ~ '^B([1-9]|1[0-4])$' and berth_revision>=0))
);
create table pfp_materials_v1.receipt(
 req text primary key check(req ~ '^[A-Za-z0-9_-]{16,64}$'), player_id text not null references pfp_materials_v1.enrollment,
 epoch uuid not null, proof_id uuid not null unique references pfp_materials_v1.presence, op jsonb not null,
 revision bigint not null, price integer not null check(price>=0), result jsonb not null, created_at timestamptz not null default now(),
 unique(player_id,epoch,revision)
);
-- Defense in depth; no policy for client callers, no service-role table grants.
do $$ declare t record; begin
 for t in select tablename from pg_catalog.pg_tables where schemaname='pfp_materials_v1' loop
  execute format('alter table pfp_materials_v1.%I enable row level security',t.tablename);
  execute format('revoke all on pfp_materials_v1.%I from public,anon,authenticated,service_role',t.tablename);
 end loop;
end $$;

-- Device secret is hashed/verified by the Edge. A password-authenticated device
-- must additionally present its active account-token hash; wallet sessions
-- require their actual active hash. No raw-id-only login fallback.
create function pfp_materials_v1.canonical(p_raw text,p_expected text,p_login_hash text)
returns text language plpgsql security definer set search_path=pg_catalog as $$
declare pid text; login public.pvp_acct_devices; linked text;
begin
 if p_raw is null or p_expected is null then return null; end if;
 if p_raw ~ '^dev:[0-9a-f]{24}$' then
   select * into login from public.pvp_acct_devices where dev=p_raw and expires_at>clock_timestamp() for share;
   if found then
     if p_login_hash is null or p_login_hash !~ '^[0-9a-f]{64}$' or login.token_hash is distinct from p_login_hash then return null; end if;
   elsif p_login_hash is not null then return null;
   end if;
 elsif p_raw ~ '^wallet:[1-9A-HJ-NP-Za-km-z]{32,44}$' then
   if p_login_hash is null or p_login_hash !~ '^[0-9a-f]{64}$' then return null; end if;
   perform 1 from public.pvp_sessions where token_hash=p_login_hash and wallet=substr(p_raw,8) and expires_at>clock_timestamp() for share;
   if not found then return null; end if;
 else return null;
 end if;
 pid:=public.pvp_main(p_raw);
 if pid is distinct from p_expected then return null; end if;
 return pid;
end $$;

create function pfp_materials_v1.view_for(e pfp_materials_v1.enrollment)
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_object('ok',true,'enabled',true,'enrolled',true,'scope',e.player_id,'epoch',e.epoch,'revision',e.revision::text,
    'gold',e.gold,'levels',e.levels,'profileRev',e.profile_rev,'prestige',e.prestige,
    'stock',coalesce((select jsonb_object_agg(c.sku,coalesce(s.qty,0))
       from pfp_materials_v1.catalog c left join pfp_materials_v1.stock s on s.sku=c.sku and s.player_id=e.player_id),'{}'::jsonb))
$$;
-- Default-off reads have no stock/currency projection for unenrolled accounts.
create function public.pvp_ship_parts_state_draft(p_raw text,p_expected text,p_login_hash text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare pid text;e pfp_materials_v1.enrollment;g int;lv jsonb;rv int;pres int;
begin
 pid:=pfp_materials_v1.canonical(p_raw,p_expected,p_login_hash);
 if pid is null then return jsonb_build_object('ok',false,'why','identity'); end if;
 select * into e from pfp_materials_v1.enrollment where player_id=pid;
 if not found then return jsonb_build_object('ok',true,'enabled',false);end if;
 -- Existing enrolled players cannot silently fall back to the old upgrade route
 -- on a disable or compatibility pause. Keep their known stock protected.
 if not e.compatible or not exists(select 1 from pfp_materials_v1.control where enabled) then
   return jsonb_build_object('ok',false,'why','paused_enrolled','enrolled',true);
 end if;
 if e.store='group' then select gold,upgrades into g,lv from public.pvp_group_saves where main=pid;rv:=e.profile_rev;
 elsif e.store='dev' then select gold,upgrades,shop_rev into g,lv,rv from public.pvp_dev_profiles where id=pid;
 else select gold,upgrades,shop_rev into g,lv,rv from public.pvp_profiles where id=pid;end if;
 select pr.level into pres from public.pvp_prestige pr where pr.player_id=pid;
 if g is distinct from e.gold or lv is distinct from e.levels or rv is distinct from e.profile_rev or coalesce(pres,0)<>e.prestige then
   return jsonb_build_object('ok',false,'why','reconciliation_required','enrolled',true);
 end if;
 return pfp_materials_v1.view_for(e);
end $$;

-- Guard only changes economic columns for the explicitly enrolled store.
-- It protects against whole-snapshot writes and delta refunds AND deliberately
-- fails closed for OLD legitimate credits, prestige, and other shops.
-- Thus this DRAFT cannot be applied/enrolled until those producers are adapted.
create function pfp_materials_v1.legacy_fence()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare e pfp_materials_v1.enrollment;pid text; new_pid text;lane text; rev integer;
begin
 lane:=case when tg_table_name='pvp_group_saves' then 'group' when tg_table_name='pvp_dev_profiles' then 'dev' else 'wallet' end;
 if tg_op<>'INSERT' then pid:=case when lane='group' then to_jsonb(old)->>'main' else to_jsonb(old)->>'id' end;end if;
 if tg_op<>'DELETE' then new_pid:=case when lane='group' then to_jsonb(new)->>'main' else to_jsonb(new)->>'id' end;
   rev:=(to_jsonb(new)->>'shop_rev')::int;
 end if;
 if tg_op='INSERT' then
   if (lane='group' and exists(select 1 from public.pvp_group_saves where main=new_pid)) or
      (lane='dev' and exists(select 1 from public.pvp_dev_profiles where id=new_pid)) or
      (lane='wallet' and exists(select 1 from public.pvp_profiles where id=new_pid)) then return new;end if;
 end if;
 if tg_op<>'UPDATE' or new_pid is distinct from pid then
   if exists(select 1 from pfp_materials_v1.enrollment where store=lane and player_id in(pid,new_pid)) then
     raise exception 'enrolled ship identity/reseed fence' using errcode='23514';
   end if;
   if tg_op='DELETE' then return old; else return new;end if;
 end if;
 if new.gold is not distinct from old.gold and new.upgrades is not distinct from old.upgrades
    and (lane='group' or (to_jsonb(new)->>'shop_rev') is not distinct from (to_jsonb(old)->>'shop_rev')) then return new; end if;
 select * into e from pfp_materials_v1.enrollment where player_id=pid and store=lane;
 if not found then return new; end if;
 if new.gold is distinct from e.gold or new.upgrades is distinct from e.levels or (lane<>'group' and rev is distinct from e.profile_rev) then
   raise exception 'ship materials sync fence: compatible economic adapter required' using errcode='23514';
 end if;
 return new;
end $$;

-- This transaction is callable only by the verified Edge after identity
-- resolution; the short-lived proof remains a separate trusted-host input.
create function public.pvp_ship_parts_tx_draft(p_raw text,p_expected text,p_login_hash text,p_req text,p_proof uuid,p_op jsonb)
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
 elsif op='install' then
   if (select count(*) from jsonb_object_keys(p_op))<>4 or jsonb_typeof(p_op->'track')<>'string' or
      jsonb_typeof(p_op->'expectedLevel')<>'number' or coalesce(p_op->>'expectedLevel','') !~ '^[0-8]$' then return jsonb_build_object('ok',false,'why','bad_request');end if;
   track:=p_op->>'track';level:=(p_op->>'expectedLevel')::int;
   select t.cap into cap from pfp_materials_v1.tracks t where t.track=track;
   if not found or level>=cap or coalesce(lv->>track,'0')<>level::text then return jsonb_build_object('ok',false,'why','stale_or_complete_tier');end if;
   if exists(select 1 from pfp_materials_v1.recipe rr left join pfp_materials_v1.stock s on s.player_id=pid and s.sku=rr.sku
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
   for rec in select rr.sku,rr.qty from pfp_materials_v1.recipe rr where rr.track=track and rr.tier=level+1 loop
     update pfp_materials_v1.stock s set qty=s.qty-rec.qty where s.player_id=pid and s.sku=rec.sku;
   end loop;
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
   values(pid,p_req,case when op='buy' then 'parts:'||sku else 'parts:install:'||track||':'||(level+1)::text end,cost,g+cost,g,rv);
 end if;
 result:=jsonb_build_object('req',p_req,'op',p_op,'price',cost,'revision',e.revision::text,'goldAfter',e.gold);
 insert into pfp_materials_v1.receipt(req,player_id,epoch,proof_id,op,revision,price,result) values(p_req,pid,e.epoch,p_proof,p_op,e.revision,cost,result);
 update pfp_materials_v1.presence set used_req=p_req where id=p_proof;
 return jsonb_build_object('ok',true,'retry',false,'receipt',result,'state',pfp_materials_v1.view_for(e));
exception when unique_violation then
 return jsonb_build_object('ok',false,'why','request_conflict');
end $$;

revoke all on all functions in schema pfp_materials_v1 from public,anon,authenticated,service_role;
revoke all on function public.pvp_ship_parts_state_draft(text,text,text),public.pvp_ship_parts_tx_draft(text,text,text,text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.pvp_ship_parts_state_draft(text,text,text) to service_role;
-- Raw mutations remain unavailable even to the Edge until sequenced wrappers are installed.
-- Enforce the no-activation guarantee at installation time.
do $$begin
 if exists(select 1 from pfp_materials_v1.control where enabled) or exists(select 1 from pfp_materials_v1.enrollment) or exists(select 1 from pfp_materials_v1.stock)
 then raise exception 'inactive foundation invariant failed';end if;
end $$;
