-- Receipt-only starter mission reward. No migration-time credits, no adoption of local journal stages.
-- Opt in only after compatible client and Edge validation. Actual issued shirt receipt is the authority,
-- NOT physical world location. One lifetime milestone per canonical pirate and permanent predecessors.
begin;
insert into public.pvp_flags(k,on_,note) values ('voyage_starter_reward_v1',false,'Once-lifetime starter-shirt return XP+Booty receipt; disabled until verified rollout') on conflict(k) do nothing;
create or replace function public.pvp_voyage_starter_reward_v1(
  p_raw text, p_expected text, p_login_hash text, p_redeem boolean default false
) returns jsonb language plpgsql security invoker set search_path to ''
set lock_timeout to '120ms'
as $function$
declare
  pid text; permitted boolean; checked_at timestamptz; flag_on boolean; participants text[];
  marker constant text:='first_voyage_reward_v1';
  accepted constant text:='first_voyage_redcoat_accepted_v1';
  returned constant text:='first_voyage_redcoat_v1';
  source_key constant text:='story_starter';
  reward_xp constant integer:=200; reward_booty constant integer:=10;
  shirt text; credit integer; g integer; v integer; owner boolean;
  returned_receipt jsonb; moved jsonb; raised_xp jsonb; old_paid boolean;
  markers integer; gold_events integer; xp_events integer; paid_booty integer;
begin
  if p_raw is null or p_expected is null or p_redeem is null
     or p_raw !~ '^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$'
     or p_expected !~ '^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$'
     or (p_login_hash is not null and p_login_hash !~ '^[0-9a-f]{64}$') then
    return jsonb_build_object('ok',false,'why','no identity');
  end if;
  if not public.pvp_flag('voyage_starter_reward_v1') then
    return jsonb_build_object('ok',true,'enabled',false,'protocol','voyage_starter_reward_v1');
  end if;
  if current_setting('transaction_isolation') <> 'read committed' then
    return jsonb_build_object('ok',false,'why','identity unavailable');
  end if;
  -- Match the installed crew preference identity fence. Serialize this rare
  -- award because a confirmed account must also mirror its credit atomically.
  lock table public.pvp_acct_devices, public.pvp_accounts, public.pvp_alias,
    public.pvp_links, public.pvp_players in share row exclusive mode nowait;
  if p_raw like 'wallet:%' then lock table public.pvp_sessions in share mode nowait; end if;
  select f.on_ into flag_on from public.pvp_flags f where f.k='voyage_starter_reward_v1' for share nowait;
  if flag_on is distinct from true then
    return jsonb_build_object('ok',true,'enabled',false,'protocol','voyage_starter_reward_v1');
  end if;
  if not (public.pvp_flag('island_gold') and public.pvp_flag('quest_booty')) then
    return jsonb_build_object('ok',false,'why','reward unavailable');
  end if;
  checked_at:=clock_timestamp();
  pid:=public.pvp_main(p_raw);
  if pid is distinct from p_expected or public.pvp_main(pid) is distinct from pid then
    return jsonb_build_object('ok',false,'why','identity changed');
  end if;
  permitted:=case when p_raw like 'wallet:%' then exists(
      select 1 from public.pvp_sessions s where s.token_hash=p_login_hash
      and s.wallet=substr(p_raw,8) and s.expires_at>checked_at)
    when p_login_hash is not null then exists(
      select 1 from public.pvp_acct_devices d where d.dev=p_raw and d.token_hash=p_login_hash
      and d.expires_at>checked_at and public.pvp_main(d.main)=pid)
    else not exists(select 1 from public.pvp_accounts a where a.main=pid)
         and not exists(select 1 from public.pvp_acct_devices d where d.dev=p_raw and d.expires_at>least(checked_at,now()))
    end;
  if permitted is distinct from true then return jsonb_build_object('ok',false,'why','no identity'); end if;

  -- Permanent identity predecessors only. NEVER include raw transient login
  -- device as a second award source merely because it logged into an account.
  select array(select distinct id from (
    select pid id union all
    select 'wallet:'||p.wallet from public.pvp_players p where p.id=pid and p.wallet is not null
    union all select l.dev from public.pvp_links l where l.profile=pid
    union all select l.wallet from public.pvp_links l where l.profile=pid
    union all select l.wallet from public.pvp_links l where l.dev=pid
    union all select a.dev from public.pvp_alias a where a.main=pid
  ) s where id is not null and public.pvp_main(id)=pid order by id) into participants;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('first_voyage_shirt_v1:'||id,0))
    from unnest(participants) id order by id;
  select substr(o.k,length('first_voyage_shirt_v1:')+1) into shirt
    from public.pvp_inv_once o
    where o.player_id=any(participants)
      and o.k=any(array['first_voyage_shirt_v1:gear:outfit:tank','first_voyage_shirt_v1:gear:outfit:tshirt','first_voyage_shirt_v1:gear:outfit:shirt'])
    order by (o.player_id=pid) desc,o.created_at,o.k limit 1;
  if shirt is null or not exists(select 1 from public.pvp_inv_once o where o.player_id=any(participants) and o.k=accepted)
     or not exists(select 1 from public.pvp_owned o where o.player_id=any(participants) and o.item=shirt) then
    return jsonb_build_object('ok',false,'why','no issued shirt receipt');
  end if;

  -- Historical redemption is available only when Redcoat himself already
  -- recorded the return; a local journal stage (or mere shirt ownership)
  -- cannot retroactively invent eligibility.
  if p_redeem and not exists(select 1 from public.pvp_inv_once o where o.player_id=any(participants) and o.k=returned) then
    return jsonb_build_object('ok',false,'why','no prior return receipt');
  end if;
  perform public.pvp_isl_lock(pid);
  owner:=(pid=public.pvp_inv_owner());
  -- Same lock order as account/ship prestige: current physical save before XP.
  if owner then
    select s.gold,0 into g,v from public.pvp_group_saves s where s.main=pid for update;
  elsif pid like 'wallet:%' then
    select s.gold,s.shop_rev into g,v from public.pvp_profiles s where s.id=pid for update;
  else
    select s.gold,s.shop_rev into g,v from public.pvp_dev_profiles s where s.id=pid for update;
  end if;
  if not found or g is null then return jsonb_build_object('ok',false,'why','no save yet'); end if;

  select count(*) into markers from public.pvp_inv_once o where o.player_id=any(participants) and o.k=marker;
  select count(*), coalesce(sum(l.delta),0) into gold_events,paid_booty from public.pvp_isl_ledger l
    where l.player_id=any(participants) and l.kind=source_key and l.ref=marker;
  select count(*) into xp_events from public.player_xp_event e
    where e.player_id=any(participants) and e.source=source_key and e.event_id=marker and e.awarded_xp=reward_xp;
  old_paid:=markers=1 and gold_events=1 and xp_events=1 and paid_booty between 0 and reward_booty;
  if not old_paid and (markers<>0 or gold_events<>0 or xp_events<>0) then
    return jsonb_build_object('ok',false,'why','reward receipt inconsistent');
  end if;
  -- The installed starter transaction provides the authoritative, ordered
  -- return acknowledgment. The entire branch below rolls back on failure.
  returned_receipt:=public.pvp_voyage_starter_shirt(p_raw,null,true,false);
  if returned_receipt->>'receipt' is distinct from returned or returned_receipt->>'item' is distinct from shirt
      or returned_receipt->>'ok' is distinct from 'true' then
    raise exception using errcode='P0001',message='starter receipt mismatch';
  end if;
  if old_paid then
    return returned_receipt || jsonb_build_object('enabled',true,'gold',g,'rev',coalesce(v,0),'owner',owner,
      'reward',jsonb_build_object('protocol','voyage_starter_reward_v1','alreadyPaid',true,'paidBooty',paid_booty,'paidXp',reward_xp,'bootyEarned',0,'xpEarned',0));
  end if;

  credit:=least(reward_booty,greatest(0,10000000-g));
  moved:=public.pvp_isl_move(pid,credit,marker||':'||pid,source_key,marker,null);
  if moved->>'ok' is distinct from 'true' or coalesce(moved->>'retry','false')<>'false'
     or (moved->>'delta')::int is distinct from credit or (moved->>'gold')::int is distinct from g+credit then
    raise exception using errcode='P0001',message='starter Booty unavailable';
  end if;
  raised_xp:=public.pvp_xp_award(pid,source_key,marker,reward_xp,jsonb_build_object('issued_shirt',shirt,'basis','server_return_receipt'));
  if raised_xp->>'ok' is distinct from 'true' or (raised_xp->>'awarded_xp')::int is distinct from reward_xp then
    raise exception using errcode='P0001',message='starter XP unavailable';
  end if;
  if not owner and p_raw like 'dev:%' and p_login_hash is not null and credit>0 then
    perform public.pvp_acct_bump(p_raw,credit);
  end if;
  insert into public.pvp_inv_once(player_id,k) values(pid,marker);
  return returned_receipt || jsonb_build_object('enabled',true,'gold',(moved->>'gold')::int,'rev',(moved->>'rev')::int,'owner',owner,
    'reward',jsonb_build_object('protocol','voyage_starter_reward_v1','alreadyPaid',false,'paidBooty',credit,'paidXp',reward_xp,'bootyEarned',credit,'xpEarned',reward_xp));
exception when lock_not_available or deadlock_detected then
  return jsonb_build_object('ok',false,'why','identity busy');
when others then
  -- PL/pgSQL exception block rolls back every write in this transaction lane;
  -- do not return potentially sensitive database internals.
  return jsonb_build_object('ok',false,'why','reward unavailable');
end $function$;
revoke all on function public.pvp_voyage_starter_reward_v1(text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.pvp_voyage_starter_reward_v1(text,text,text,boolean) to service_role;
commit;

