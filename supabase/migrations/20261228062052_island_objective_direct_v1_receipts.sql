-- Narrow versioned lane: keeps the installed horde/crate amounts, caps, ordering and cooldowns.
-- New calls only. No historic ledger replay may invent an atomic mirror receipt.
begin;
insert into public.pvp_flags(k,on_,note) values ('island_objective_direct_v1',false,'Direct guest/wallet/owner crate/Horde exact receipt recovery; default paused') on conflict(k) do nothing;
create table if not exists public.pvp_isl_objective_direct_receipt_v1(
 req text primary key,
 player_id text not null, kind text not null check(kind in ('crate','horde')),
 ref text not null, nominal integer not null check(nominal>0), credited integer not null check(credited between 0 and nominal),
 sync_mode text not null check(sync_mode='direct'),
 created_at timestamptz not null default now()
);
alter table public.pvp_isl_objective_direct_receipt_v1 enable row level security;
revoke all on table public.pvp_isl_objective_direct_receipt_v1 from public,anon,authenticated;
grant select,insert on table public.pvp_isl_objective_direct_receipt_v1 to service_role;
create or replace function public.pvp_isl_objective_direct_v1(
 p_raw text,p_expected text,p_login_hash text,p_kind text,p_run text,p_tier text,p_wave integer,p_req text,p_recover boolean default false
) returns jsonb language plpgsql security invoker set search_path to '' set lock_timeout to '120ms' as $function$
declare pid text; permitted boolean; checked_at timestamptz; flag_on boolean; own boolean;
 v_ref text; nominal integer; before_gold integer; g integer; rv integer; credit integer;
 moved jsonb; receipt public.pvp_isl_objective_direct_receipt_v1%rowtype; old_paid boolean; sync_mode text;
begin
 if p_raw is null or p_expected is null or p_raw !~ '^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$'
  or p_expected !~ '^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$'
  or (p_login_hash is not null and p_login_hash !~ '^[0-9a-f]{64}$') then return jsonb_build_object('ok',false,'why','no identity'); end if;
 if p_recover is null or p_run is null or p_run !~ '^[A-Za-z0-9_-]{8,40}$' or p_req is null or p_req !~ '^[A-Za-z0-9_:-]{8,64}$' then return jsonb_build_object('ok',false,'why','bad request'); end if;
 if p_kind='crate' and p_wave is null and p_tier in ('standard','cutthroat') then
  v_ref:=p_run; nominal:=case p_tier when 'standard' then 100 else 220 end;
 elsif p_kind='horde' and p_tier is null and p_wave between 1 and 5 then
  v_ref:=p_run||':'||p_wave; nominal:=(array[60,90,120,160,520])[p_wave];
 else return jsonb_build_object('ok',false,'why','bad request'); end if;
 if not p_recover and not public.pvp_flag('island_objective_direct_v1') then return jsonb_build_object('ok',false,'why','payment paused'); end if;
 if current_setting('transaction_isolation') <> 'read committed' then return jsonb_build_object('ok',false,'why','identity unavailable'); end if;
 lock table public.pvp_acct_devices,public.pvp_accounts,public.pvp_alias,public.pvp_links,public.pvp_players in share mode nowait;
 if p_raw like 'wallet:%' then lock table public.pvp_sessions in share mode nowait; end if;
 select f.on_ into flag_on from public.pvp_flags f where f.k='island_objective_direct_v1' for share nowait;
 if not p_recover and flag_on is distinct from true then return jsonb_build_object('ok',false,'why','payment paused'); end if;
 checked_at:=clock_timestamp(); pid:=public.pvp_main(p_raw);
 if pid is distinct from p_expected or public.pvp_main(pid) is distinct from pid then return jsonb_build_object('ok',false,'why','identity changed'); end if;
 permitted:=case when p_raw like 'wallet:%' then exists(select 1 from public.pvp_sessions s where s.token_hash=p_login_hash and s.wallet=substr(p_raw,8) and s.expires_at>checked_at)
 when p_login_hash is not null then exists(select 1 from public.pvp_acct_devices d where d.dev=p_raw and d.token_hash=p_login_hash and d.expires_at>checked_at and public.pvp_main(d.main)=pid)
 else not exists(select 1 from public.pvp_accounts a where a.main=pid)
 and not exists(select 1 from public.pvp_acct_devices d where d.dev=p_raw and d.expires_at>least(checked_at,now())) end;
 if permitted is distinct from true then return jsonb_build_object('ok',false,'why','no identity'); end if;

 perform public.pvp_isl_lock(pid); own:=pid=public.pvp_inv_owner();
 if not own and p_raw like 'dev:%' and p_login_hash is not null then return jsonb_build_object('ok',false,'why','ordinary account uses existing payout lane');end if;
 sync_mode:='direct';
 -- Serialize alongside unchanged existing payers and canonical profile writers.
 if own then select s.gold,0 into before_gold,rv from public.pvp_group_saves s where s.main=pid for update;
 elsif pid like 'wallet:%' then select s.gold,s.shop_rev into before_gold,rv from public.pvp_profiles s where s.id=pid for update;
 else select s.gold,s.shop_rev into before_gold,rv from public.pvp_dev_profiles s where s.id=pid for update; end if;
 if before_gold is null then return jsonb_build_object('ok',false,'why','no save yet'); end if;
 select * into receipt from public.pvp_isl_objective_direct_receipt_v1 x where x.req=p_req;
 old_paid:=found;
 if old_paid then
  if receipt.player_id<>pid or receipt.kind<>p_kind or receipt.ref<>v_ref or receipt.nominal<>nominal
   or not exists(select 1 from public.pvp_isl_ledger l where l.req=p_req and l.player_id=pid and l.kind=p_kind and l.ref=v_ref and l.delta=nominal) then
   return jsonb_build_object('ok',false,'why','request id reused'); end if;
  return jsonb_build_object('ok',true,'protocol','island_objective_direct_v1','reqId',p_req,'kind',p_kind,'run',p_run,'tier',p_tier,'wave',p_wave,
   'delta',nominal,'credited',receipt.credited,'syncMode',receipt.sync_mode,'retry',true,'gold',before_gold,'rev',coalesce(rv,0),'owner',own);
 end if;
 -- Recovery from a persisted client operation is a receipt lookup only.
 -- No ledger marker means no payment; never recreate the physical action.
 if p_recover then return jsonb_build_object('ok',false,'why','no confirmed payment');end if;
 if exists(select 1 from public.pvp_isl_ledger l where l.req=p_req) then return jsonb_build_object('ok',false,'why','legacy receipt'); end if;
 -- Existing RPCs remain sole authority for nominal amounts, daily caps and ordering.
 moved:=case when p_kind='crate' then public.pvp_isl_crate(pid,p_tier,p_run,p_req) else public.pvp_isl_horde(pid,p_run,p_wave,p_req) end;
 if moved->>'ok' is distinct from 'true' then return moved; end if;
 if coalesce(moved->>'retry','false')<>'false' or (moved->>'delta')::integer is distinct from nominal
   or not exists(select 1 from public.pvp_isl_ledger l where l.req=p_req and l.player_id=pid and l.kind=p_kind and l.ref=v_ref and l.delta=nominal) then
   raise exception using errcode='P0001',message='objective receipt mismatch'; end if;
 g:=(moved->>'gold')::int; credit:=g-before_gold;
 if credit is null or credit<0 or credit>nominal then raise exception using errcode='P0001',message='objective credit mismatch';end if;
 -- Direct guest/wallet/owner receipts have no ordinary account snapshot mirror.
 insert into public.pvp_isl_objective_direct_receipt_v1(req,player_id,kind,ref,nominal,credited,sync_mode) values(p_req,pid,p_kind,v_ref,nominal,credit,sync_mode);
 return jsonb_build_object('ok',true,'protocol','island_objective_direct_v1','reqId',p_req,'kind',p_kind,'run',p_run,'tier',p_tier,'wave',p_wave,
  'delta',nominal,'credited',credit,'syncMode',sync_mode,'retry',false,'gold',g,'rev',(moved->>'rev')::int,'owner',own);
exception when lock_not_available or deadlock_detected then return jsonb_build_object('ok',false,'why','identity busy');
when others then return jsonb_build_object('ok',false,'why','payment unavailable');
end $function$;
revoke all on function public.pvp_isl_objective_direct_v1(text,text,text,text,text,text,integer,text,boolean) from public,anon,authenticated;
grant execute on function public.pvp_isl_objective_direct_v1(text,text,text,text,text,text,integer,text,boolean) to service_role;
commit;
