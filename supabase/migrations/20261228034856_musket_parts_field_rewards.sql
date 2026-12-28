-- New rewards only. No scan of historic saves or backfill.
set local lock_timeout = '1500ms';
set local statement_timeout = '15s';
create schema pfp_parts;
revoke all on schema pfp_parts from public, anon, authenticated;
grant usage on schema pfp_parts to service_role;

-- The new switch can be paused independently of fishing, maps and salvage.
insert into public.pvp_flags(k,on_,note) values
 ('musket_field_parts',true,'Patrol, Pilly Horde, naval, wreck, story and contract Musket Parts');
do $checks$
begin
  if not (public.pvp_flag('musket_rank') and public.pvp_flag('quest_booty') and public.pvp_flag('island_gold')) then
    raise exception 'Required game flags are not active';
  end if;
end
$checks$;

-- No API endpoint. Only internal event triggers award inventory.
-- The receipt and the inventory mutation share the source transaction.
create function pfp_parts.credit(pid text, reason text, receipt text, amount integer)
returns void language plpgsql security invoker set search_path='' as $fn$
begin
  if pid is null or receipt is null or amount is null or amount not between 1 and 5 then return; end if;
  if not (public.pvp_flag('musket_rank') and public.pvp_flag('musket_field_parts')) then return; end if;
  insert into public.pvp_inv_once(player_id,k)
  values(pid,'parts1:'||reason||':'||receipt)
  on conflict (player_id,k) do nothing;
  if found then
    perform public.pvp_inv_add(pid,'val:musket_parts',amount,'find','parts_'||reason,receipt);
  end if;
end $fn$;

create function pfp_parts.island_reward()
returns trigger language plpgsql security invoker set search_path='' as $fn$
begin
  if new.kind='patrol_kill' and new.delta=50 and new.req ~ '^patrol:[0-9a-f-]{36}$'
     and split_part(new.ref,':',2)=substr(new.req,8) then
    perform pfp_parts.credit(new.player_id,'patrol',new.req,1);
  elsif new.kind='horde' and new.ref ~ '^[A-Za-z0-9_-]{8,40}:[1-5]$' then
    perform pfp_parts.credit(new.player_id,'horde',new.ref,1);
  elsif new.kind='contract' and new.ref in ('cave_raiders','jungle_stalkers','cursed_captains','salvage_patrol') then
    perform pfp_parts.credit(new.player_id,'contract',new.day::text||':'||new.ref,1);
  elsif new.kind='quest' and new.delta=1000 and new.ref in (
    'ch1_m1','ch1_m2','ch1_m3','ch1_m4','ch1_m5','ch1_m6',
    'ch2_m1','ch2_m2','ch2_m3','ch2_m4','ch2_m5',
    'ch3_m1','ch3_m2','ch3_m3','ch3_m4','ch3_m5',
    'ch4_m1','ch4_m2','ch4_m3','ch4_m4','ch4_m5',
    'ch5_m1','ch5_m2','ch5_m3','ch5_m4','ch5_m5',
    'ch6_m1','ch6_m2','ch6_m3','ch6_m4','ch6_m5','ch6_m6',
    'ch7_m1','ch7_m2','ch7_m3','ch7_m4',
    'ch8_m1','ch8_m2','ch8_m3','ch8_m4'
  ) then
    -- The quest service permits repeat Booty payouts. Bound parts to a real mission per island day.
    perform pfp_parts.credit(new.player_id,'mission',new.day::text||':'||new.ref,2);
  end if;
  return new;
end $fn$;

create function pfp_parts.at_sea()
returns trigger language plpgsql security invoker set search_path='' as $fn$
begin
  if tg_table_name='pvp_deep_treasure_claims' then
    perform pfp_parts.credit(new.player_id,'wreck',new.receipt,3);
  elsif tg_table_name='pvp_waves_payouts' then
    perform pfp_parts.credit(new.player_id,'storm',new.run_id,least(5,new.sunk));
  elsif tg_table_name='pvp_kills' then
    perform pfp_parts.credit(new.killer_id,'arena',new.id::text,1);
  end if;
  return new;
end $fn$;

-- The saved AI-sink statistic advances with one of harbor_kills or boss_kills.
-- No rewards on inserts, cash-only updates, unpaired increments or bulk merge jumps.
-- Per-ordinal receipts also suppress replays of an earlier save and overlapping syncs.
create function pfp_parts.fleet()
returns trigger language plpgsql security invoker set search_path='' as $fn$
declare
  total integer := new.bot_kills - old.bot_kills;
  bosses integer := new.boss_kills - old.boss_kills;
  normal integer := new.harbor_kills - old.harbor_kills;
  pid text;
begin
  if total not between 1 and 8 or bosses < 0 or normal < 0 or bosses::bigint+normal<>total then return new; end if;
  pid:=public.pvp_main(new.id);
  for i in 1..total loop
    perform pfp_parts.credit(pid,'fleet',(old.bot_kills+i)::text,case when i<=bosses then 3 else 1 end);
  end loop;
  return new;
end $fn$;

revoke all on all functions in schema pfp_parts from public, anon, authenticated;
grant execute on all functions in schema pfp_parts to service_role;

create trigger pfp_parts_island after insert on public.pvp_isl_ledger
for each row when (new.delta>0 and new.kind in ('patrol_kill','quest','contract','horde'))
execute function pfp_parts.island_reward();

create trigger pfp_parts_wreck after insert on public.pvp_deep_treasure_claims
for each row when (left(new.site,5)='deep_' and new.receipt ~ '^dt_[0-9a-f]{32}$')
execute function pfp_parts.at_sea();

create trigger pfp_parts_storm after insert on public.pvp_waves_payouts
for each row when (new.sunk>0 and new.base_gold>0)
execute function pfp_parts.at_sea();

-- Naval Battle Royale only. Generic land kills do not count as ship sinks.
create trigger pfp_parts_arena after insert on public.pvp_kills
for each row when (new.room ~ '^pfp-pvp-v1(sq)?-[0-9]{1,2}$' and new.killer_id<>new.victim_id)
execute function pfp_parts.at_sea();

create trigger pfp_parts_dev_fleet after update of bot_kills on public.pvp_dev_profiles
for each row when (new.bot_kills>old.bot_kills) execute function pfp_parts.fleet();
create trigger pfp_parts_wallet_fleet after update of bot_kills on public.pvp_profiles
for each row when (new.bot_kills>old.bot_kills) execute function pfp_parts.fleet();

-- All inserts use randomly generated test identities and are rolled back.
do $verify$
declare
  u text:=replace(gen_random_uuid()::text,'-','');
  a text:='dev:'||left(u,24);
  w text:=translate(u,'0','L');
  b text:='wallet:'||w;
  encounter text:=gen_random_uuid()::text;
  req text:='qst_'||u;
  parts integer;
  v jsonb;
  n integer;
  test_on boolean:=true;
begin
  if exists(select 1 from public.pvp_inv where player_id in (a,b)) or public.pvp_main(a)<>a or public.pvp_main(b)<>b then
    raise exception 'fixture identity collision';
  end if;
  begin
    insert into public.pvp_dev_profiles(id,bot_kills,harbor_kills) values(a,17,17);
    insert into public.pvp_profiles(id,wallet) values(b,w);
    insert into public.pvp_players(id,name) values (a,'Mate '||left(u,8)),(b,'Bosun '||right(u,8));
    if exists(select 1 from public.pvp_inv where player_id in (a,b)) then raise exception 'profile seed paid'; end if;

    v:=public.pvp_isl_quest(a,'ch1_m1',req);
    if (v->>'delta')::int is distinct from 1000 then raise exception 'quest fixture refused %', v->>'why'; end if;
    perform public.pvp_isl_quest(a,'ch1_m1',req);
    perform public.pvp_isl_quest(a,'ch1_m1',req||'_repeat');
    perform public.pvp_isl_quest(a,'invalid_parts_test',req||'_invalid');
    perform public.pvp_isl_quest(a,'ch8_m4',req||'_later');
    perform public.pvp_isl_contract(a,'salvage_patrol',u||'_contract');
    perform public.pvp_isl_horde(a,u,1,u||'_wave1');
    perform public.pvp_isl_move(a,50,'patrol:'||encounter,'patrol_kill','77:'||encounter,null);
    perform public.pvp_isl_move(a,50,'patrol:'||encounter,'patrol_kill','77:'||encounter,null);
    select coalesce(sum(qty),0) into parts from public.pvp_inv where player_id=a and item='val:musket_parts';
    if parts<>(case when test_on then 7 else 0 end) then raise exception 'ledger mismatch %',parts; end if;
    if (select gold from public.pvp_dev_profiles where id=a)<>4210 then raise exception 'Booty changed'; end if;

    insert into public.pvp_deep_treasure_claims(player_id,site,req_id,receipt,items,next_claim_at)
      values(a,'deep_northstar',u,'dt_'||u,'{"isl:sea_pearl":1}',now()+interval '1 hour'),
            (a,'lagoon_a',u||'_shallow','dt_'||replace(gen_random_uuid()::text,'-',''),'{"isl:sea_pearl":1}',now()+interval '1 day');
    insert into public.pvp_waves_runs(run_id,player_id) values(u,a);
    insert into public.pvp_waves_payouts(run_id,player_id,score,wave,sunk,elapsed_s,base_gold,gold)
      values(u,a,500,5,8,600,500,500);
    insert into public.pvp_kills(killer_id,victim_id,room,killer_net,victim_net,life)
      values(a,b,'pfp-pvp-v1sq-8',left(u,12),right(u,12),3),
            (a,b,'pfp-harbor-8',left(u,12),right(u,12),4);
    update public.pvp_dev_profiles set bot_kills=19,harbor_kills=18,boss_kills=1 where id=a;
    update public.pvp_dev_profiles set bot_kills=19 where id=a;
    update public.pvp_dev_profiles set bot_kills=17,harbor_kills=17,boss_kills=0 where id=a;
    update public.pvp_dev_profiles set bot_kills=19,harbor_kills=18,boss_kills=1 where id=a;
    update public.pvp_dev_profiles set bot_kills=20 where id=a;
    update public.pvp_dev_profiles set bot_kills=120,harbor_kills=118 where id=a;
    update public.pvp_profiles set bot_kills=1,harbor_kills=1 where id=b;
    select coalesce(sum(qty),0) into parts from public.pvp_inv where player_id=a and item='val:musket_parts';
    if parts<>(case when test_on then 20 else 0 end) then raise exception 'sea mismatch %',parts; end if;
    select coalesce(sum(qty),0) into n from public.pvp_inv where player_id=b and item='val:musket_parts';
    if n<>(case when test_on then 1 else 0 end) then raise exception 'wallet mismatch %',n; end if;
    if test_on then
      if exists (
        select 1 from (values ('parts_fleet',4),('parts_patrol',1),('parts_horde',1),('parts_mission',4),('parts_contract',1),
            ('parts_storm',5),('parts_arena',1),('parts_wreck',3)) expected(why,qty)
        where expected.qty is distinct from (select sum(l.delta)::integer from public.pvp_inv_log l where l.player_id=a and l.why=expected.why)
      ) then raise exception 'incorrect source totals'; end if;
      if public.pvp_inv_take(a,'val:musket_parts',20,'qa_spend',req) is distinct from 20 then raise exception 'not spendable'; end if;
      if public.pvp_inv_take(a,'val:musket_parts',1,'qa_spend',req) is not null then raise exception 'overspend'; end if;
    end if;
    raise exception using errcode='ZP001', message='discard simulated gameplay';
  exception when sqlstate 'ZP001' then null;
  end;
  if exists(select 1 from public.pvp_inv_log where player_id in (a,b))
     or exists(select 1 from public.pvp_players where id in (a,b))
     or exists(select 1 from public.pvp_inv_once where player_id in (a,b))
     or exists(select 1 from public.pvp_isl_ledger where player_id in (a,b))
     or exists(select 1 from public.pvp_kills where killer_id=a)
     or exists(select 1 from public.pvp_dev_profiles where id=a)
     or exists(select 1 from public.pvp_profiles where id=b)
     or exists(select 1 from public.pvp_deep_treasure_claims where player_id=a)
     or exists(select 1 from public.pvp_waves_payouts where player_id=a)
     or exists(select 1 from public.pvp_inv where player_id in (a,b))
     then raise exception 'test events survived rollback'; end if;
end
$verify$;
