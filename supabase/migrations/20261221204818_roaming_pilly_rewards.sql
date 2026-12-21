-- Roaming land Pilly: authoritative, bounded per-player encounters and one gold receipt.
-- Existing patrol actors are local to the player's browser, so a server receives hit reports,
-- not an independent combat simulation. No arbitrary death/payout action exists.
-- The fixed spawn allowlist, fresh authenticated (client-reported) Harbor foot presence,
-- safe polygon, proximity, travel and attack cadence constrain those reports.
-- No existing table, function, ownership, save row or permission is changed.

begin;
create table public.pvp_patrol_encounters (
  player_id text not null,
  spawn_id integer not null check (spawn_id between 0 and 39),
  encounter uuid not null default gen_random_uuid(),
  hp integer not null default 45 check (hp between 0 and 45),
  room text not null,
  opened_at timestamptz not null default now(),
  last_hit_at timestamptz,
  last_x double precision,
  last_z double precision,
  killed_at timestamptz,
  hit_reqs text[] not null default '{}' check (cardinality(hit_reqs) <= 3),
  primary key (player_id, spawn_id),
  unique (encounter),
  check ((hp = 0) = (killed_at is not null))
);
alter table public.pvp_patrol_encounters enable row level security;
revoke all on public.pvp_patrol_encounters from public, anon, authenticated;
grant select, insert, update, delete on public.pvp_patrol_encounters to service_role;

-- Exact v910 sanctuary ring from js/island/safeZones.js after 3 Chaikin passes.
-- Input is foot-world coordinates (Harbor frame translated by -890,-150).
create function public.pvp_patrol_safe(p_x double precision, p_z double precision)
returns boolean language plpgsql immutable strict security invoker set search_path = public, pg_temp as $$
declare poly double precision[][] := array[[-627.5,-422.8125],[-632.5,-422.1875],[-637.5,-421.40625],[-642.5,-420.46875],[-647.5,-419.375],[-652.5,-418.125],[-657.5,-416.71875],[-662.5,-415.15625],[-667.5,-413.4375],[-672.5,-411.5625],[-677.421875,-409.453125],[-682.265625,-407.109375],[-687.03125,-404.53125],[-691.71875,-401.71875],[-696.328125,-398.671875],[-700.859375,-395.390625],[-705.3125,-391.875],[-709.6875,-388.125],[-713.828125,-384.296875],[-717.734375,-380.390625],[-721.40625,-376.40625],[-724.84375,-372.34375],[-728.046875,-368.203125],[-731.015625,-363.984375],[-733.75,-359.6875],[-736.25,-355.3125],[-738.671875,-350.546875],[-741.015625,-345.390625],[-743.28125,-339.84375],[-745.46875,-333.90625],[-747.578125,-327.578125],[-749.609375,-320.859375],[-751.5625,-313.75],[-753.4375,-306.25],[-755.234375,-298.4375],[-756.953125,-290.3125],[-758.59375,-281.875],[-760.15625,-273.125],[-761.640625,-264.0625],[-763.046875,-254.6875],[-764.375,-245],[-765.625,-235],[-766.875,-224.84375],[-768.125,-214.53125],[-769.375,-204.0625],[-770.625,-193.4375],[-771.875,-182.65625],[-773.125,-171.71875],[-774.375,-160.625],[-775.625,-149.375],[-776.796875,-138.125],[-777.890625,-126.875],[-778.90625,-115.625],[-779.84375,-104.375],[-780.703125,-93.125],[-781.484375,-81.875],[-782.1875,-70.625],[-782.8125,-59.375],[-783.46875,-48.828125],[-784.15625,-38.984375],[-784.875,-29.84375],[-785.625,-21.40625],[-786.40625,-13.671875],[-787.21875,-6.640625],[-788.0625,-0.3125],[-788.9375,5.3125],[-789.59375,10.78125],[-790.03125,16.09375],[-790.25,21.25],[-790.25,26.25],[-790.03125,31.09375],[-789.59375,35.78125],[-788.9375,40.3125],[-788.0625,44.6875],[-786.90625,49.140625],[-785.46875,53.671875],[-783.75,58.28125],[-781.75,62.96875],[-779.46875,67.734375],[-776.90625,72.578125],[-774.0625,77.5],[-770.9375,82.5],[-767.65625,87.34375],[-764.21875,92.03125],[-760.625,96.5625],[-756.875,100.9375],[-752.96875,105.15625],[-748.90625,109.21875],[-744.6875,113.125],[-740.3125,116.875],[-735.78125,120.4375],[-731.09375,123.8125],[-726.25,127],[-721.25,130],[-716.09375,132.8125],[-710.78125,135.4375],[-705.3125,137.875],[-699.6875,140.125],[-693.828125,142],[-687.734375,143.5],[-681.40625,144.625],[-674.84375,145.375],[-668.046875,145.75],[-661.015625,145.75],[-653.75,145.375],[-646.25,144.625],[-638.90625,143.59375],[-631.71875,142.28125],[-624.6875,140.6875],[-617.8125,138.8125],[-611.09375,136.65625],[-604.53125,134.21875],[-598.125,131.5],[-591.875,128.5],[-585.46875,125.25],[-578.90625,121.75],[-572.1875,118],[-565.3125,114],[-558.28125,109.75],[-551.09375,105.25],[-543.75,100.5],[-536.25,95.5],[-528.75,90.6875],[-521.25,86.0625],[-513.75,81.625],[-506.25,77.375],[-498.75,73.3125],[-491.25,69.4375],[-483.75,65.75],[-476.25,62.25],[-468.75,58.9375],[-461.25,55.8125],[-453.75,52.875],[-446.25,50.125],[-438.75,47.5625],[-431.25,45.1875],[-423.75,43],[-416.25,41],[-408.75,39],[-401.25,37],[-393.75,35],[-386.25,33],[-378.75,31],[-371.25,29],[-363.75,27],[-356.25,25],[-348.75,22.890625],[-341.25,20.671875],[-333.75,18.34375],[-326.25,15.90625],[-318.75,13.359375],[-311.25,10.703125],[-303.75,7.9375],[-296.25,5.0625],[-288.90625,1.921875],[-281.71875,-1.484375],[-274.6875,-5.15625],[-267.8125,-9.09375],[-261.09375,-13.296875],[-254.53125,-17.765625],[-248.125,-22.5],[-241.875,-27.5],[-235.625,-32.296875],[-229.375,-36.890625],[-223.125,-41.28125],[-216.875,-45.46875],[-210.625,-49.453125],[-204.375,-53.234375],[-198.125,-56.8125],[-191.875,-60.1875],[-185.9375,-63.578125],[-180.3125,-66.984375],[-175,-70.40625],[-170,-73.84375],[-165.3125,-77.296875],[-160.9375,-80.765625],[-156.875,-84.25],[-153.125,-87.75],[-149.5,-91.28125],[-146,-94.84375],[-142.625,-98.4375],[-139.375,-102.0625],[-136.25,-105.71875],[-133.25,-109.40625],[-130.375,-113.125],[-127.625,-116.875],[-125.15625,-120.65625],[-122.96875,-124.46875],[-121.0625,-128.3125],[-119.4375,-132.1875],[-118.09375,-136.09375],[-117.03125,-140.03125],[-116.25,-144],[-115.75,-148],[-115.5,-152.015625],[-115.5,-156.046875],[-115.75,-160.09375],[-116.25,-164.15625],[-117,-168.234375],[-118,-172.328125],[-119.25,-176.4375],[-120.75,-180.5625],[-122.59375,-184.40625],[-124.78125,-187.96875],[-127.3125,-191.25],[-130.1875,-194.25],[-133.40625,-196.96875],[-136.96875,-199.40625],[-140.875,-201.5625],[-145.125,-203.4375],[-149.78125,-205.203125],[-154.84375,-206.859375],[-160.3125,-208.40625],[-166.1875,-209.84375],[-172.46875,-211.171875],[-179.15625,-212.390625],[-186.25,-213.5],[-193.75,-214.5],[-201.40625,-215.25],[-209.21875,-215.75],[-217.1875,-216],[-225.3125,-216],[-233.59375,-215.75],[-242.03125,-215.25],[-250.625,-214.5],[-259.375,-213.5],[-267.96875,-212.5],[-276.40625,-211.5],[-284.6875,-210.5],[-292.8125,-209.5],[-300.78125,-208.5],[-308.59375,-207.5],[-316.25,-206.5],[-323.75,-205.5],[-331.25,-204.53125],[-338.75,-203.59375],[-346.25,-202.6875],[-353.75,-201.8125],[-361.25,-200.96875],[-368.75,-200.15625],[-376.25,-199.375],[-383.75,-198.625],[-391.09375,-198.03125],[-398.28125,-197.59375],[-405.3125,-197.3125],[-412.1875,-197.1875],[-418.90625,-197.21875],[-425.46875,-197.40625],[-431.875,-197.75],[-438.125,-198.25],[-444.21875,-198.96875],[-450.15625,-199.90625],[-455.9375,-201.0625],[-461.5625,-202.4375],[-467.03125,-204.03125],[-472.34375,-205.84375],[-477.5,-207.875],[-482.5,-210.125],[-487.34375,-212.40625],[-492.03125,-214.71875],[-496.5625,-217.0625],[-500.9375,-219.4375],[-505.15625,-221.84375],[-509.21875,-224.28125],[-513.125,-226.75],[-516.875,-229.25],[-520.546875,-231.8125],[-524.140625,-234.4375],[-527.65625,-237.125],[-531.09375,-239.875],[-534.453125,-242.6875],[-537.734375,-245.5625],[-540.9375,-248.5],[-544.0625,-251.5],[-546.953125,-254.71875],[-549.609375,-258.15625],[-552.03125,-261.8125],[-554.21875,-265.6875],[-556.171875,-269.78125],[-557.890625,-274.09375],[-559.375,-278.625],[-560.625,-283.375],[-561.5625,-288.15625],[-562.1875,-292.96875],[-562.5,-297.8125],[-562.5,-302.6875],[-562.1875,-307.59375],[-561.5625,-312.53125],[-560.625,-317.5],[-559.375,-322.5],[-558.359375,-327.5],[-557.578125,-332.5],[-557.03125,-337.5],[-556.71875,-342.5],[-556.640625,-347.5],[-556.796875,-352.5],[-557.1875,-357.5],[-557.8125,-362.5],[-558.671875,-367.34375],[-559.765625,-372.03125],[-561.09375,-376.5625],[-562.65625,-380.9375],[-564.453125,-385.15625],[-566.484375,-389.21875],[-568.75,-393.125],[-571.25,-396.875],[-573.90625,-400.390625],[-576.71875,-403.671875],[-579.6875,-406.71875],[-582.8125,-409.53125],[-586.09375,-412.109375],[-589.53125,-414.453125],[-593.125,-416.5625],[-596.875,-418.4375],[-600.15625,-420.078125],[-602.96875,-421.484375],[-605.3125,-422.65625],[-607.1875,-423.59375],[-608.59375,-424.296875],[-609.53125,-424.765625],[-610,-425],[-610,-425],[-610.625,-424.921875],[-611.875,-424.765625],[-613.75,-424.53125],[-616.25,-424.21875],[-619.375,-423.828125],[-623.125,-423.359375]]; i integer; j integer; inside boolean := false;
begin
  j := array_length(poly,1);
  for i in 1..array_length(poly,1) loop
    if (poly[i][2] > p_z) <> (poly[j][2] > p_z) then
      if p_x < (poly[j][1]-poly[i][1])*(p_z-poly[i][2])/(poly[j][2]-poly[i][2])+poly[i][1] then inside := not inside; end if;
    end if;
    j := i;
  end loop;
  return inside;
end $$;
revoke all on function public.pvp_patrol_safe(double precision,double precision) from public,anon,authenticated;
grant execute on function public.pvp_patrol_safe(double precision,double precision) to service_role;

create function public.pvp_patrol_op(
  p_player text, p_op text, p_spawn integer, p_req text,
  p_x double precision, p_z double precision, p_net text default null,
  p_encounter uuid default null, p_enemy_x double precision default null, p_enemy_z double precision default null,
  p_weapon text default null, p_damage integer default null
) returns jsonb language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_pid text := public.pvp_main(p_player);
  n timestamptz := clock_timestamp();
  -- Each 4 IDs belong to one center. FOOT world -> Harbor +890,+150.
  centers double precision[][] := array[[206,-244],[200,-140],[340,-120],[-340,-240],[-120,0],[20,-340],[-100,-420],[-260,-340],[120,-380],[240,180]];
  site integer; hx double precision; hz double precision;
  r public.pvp_patrol_encounters%rowtype;
  pr public.pvp_admin_presence%rowtype;
  prev record; age double precision; allowed double precision; dt double precision;
  equip text; cap integer := 19; hp_left integer; mv jsonb; gold_req text;
  result jsonb; current_gold integer; current_rev integer := 0;
begin
  if v_pid is null or p_op is null or p_op not in ('start','hit') or p_spawn is null or p_spawn not between 0 and 39
     or p_req is null or p_req !~ '^[A-Za-z0-9_:-]{8,64}$'
     or p_x is null or p_z is null or not (abs(p_x)<=2000 and abs(p_z)<=2000)
     or (p_net is not null and p_net !~ '^[a-z0-9]{6,20}$')
  then return jsonb_build_object('ok',false,'why','bad request'); end if;
  if p_op='hit' and (p_encounter is null or p_weapon is null or p_weapon not in ('sword','musket')
      or p_damage is null or p_damage not between 19 and 21 or p_enemy_x is null or p_enemy_z is null
      or not (abs(p_enemy_x)<=2000 and abs(p_enemy_z)<=2000)) then
    return jsonb_build_object('ok',false,'why','bad request');
  end if;
  perform public.pvp_isl_lock(v_pid);
  n := clock_timestamp();
  -- Each encounter UUID is generated by Postgres. A retry of a committed kill
  -- is resolved against the existing durable ledger, never by accepting a death report.
  if p_op='hit' then
    gold_req := 'patrol:'||p_encounter::text;
    mv := public.pvp_isl_replay(v_pid,gold_req,'patrol_kill',p_spawn::text||':'||p_encounter::text,50);
    if mv is not null then
      if not coalesce((mv->>'ok')::boolean,false) then return jsonb_build_object('ok',false,'why','stale encounter'); end if;
      -- The immutable receipt proves this kill was paid, but its historical
      -- balance may predate a purchase/reward (especially the owner's rev=0
      -- shared pot). Return the current absolute balance/revision instead.
      if v_pid=public.pvp_inv_owner() then
        select gold into current_gold from public.pvp_group_saves where main=v_pid for update;
      elsif v_pid like 'wallet:%' then
        select gold,shop_rev into current_gold,current_rev from public.pvp_profiles where id=v_pid for update;
      else
        select gold,shop_rev into current_gold,current_rev from public.pvp_dev_profiles where id=v_pid for update;
      end if;
      mv:=mv-'gold'-'rev';
      if current_gold is not null then mv:=mv||jsonb_build_object('gold',current_gold,'rev',coalesce(current_rev,0)); end if;
      return mv||jsonb_build_object('encounter',p_encounter,'hp',0,'dead',true,'receipt',p_encounter);
    end if;
  end if;
  if not public.pvp_flag('island_gold') then return jsonb_build_object('ok',false,'why','closed'); end if;
  if not public.pvp_rl_hit('patrol:'||v_pid,60,180) then return jsonb_build_object('ok',false,'why','slow down','left_s',5); end if;
  site := p_spawn/4+1;
  hx := centers[site][1]+890; hz := centers[site][2]+150;
  if public.pvp_patrol_safe(p_x-890,p_z-150) or
    (p_x-hx)^2+(p_z-hz)^2>110^2 then
    return jsonb_build_object('ok',false,'why','get closer to the patrol');
  end if;
  -- Latest own Harbor heartbeat, not another player or caller-selected arbitrary identity.
  -- 30s shared pulse; allow a 45s window. Do not accept hull, cottage or sea.
  select * into pr from public.pvp_admin_presence
    where pvp_admin_presence.pid=v_pid and (p_net is null or net_id=p_net)
    order by updated_at desc limit 1;
  if not found or pr.mode is distinct from 'foot' or pr.room is null or pr.room !~ '^Harbor #[1-9][0-9]*$'
    or pr.x is null or pr.z is null or not (abs(pr.x)<=2000 and abs(pr.z)<=2000)
    then return jsonb_build_object('ok',false,'why','waiting for Harbor foot presence','left_s',2);
  end if;
  age := extract(epoch from n-pr.updated_at);
  if age < -1 or age > 45 then return jsonb_build_object('ok',false,'why','waiting for Harbor foot presence','left_s',2); end if;
  allowed := least(300,25+12*greatest(age,0));
  if (p_x-pr.x)^2+(p_z-pr.z)^2>allowed^2 then return jsonb_build_object('ok',false,'why','waiting for nearby Harbor presence','left_s',2); end if;
  if exists (select 1 from public.pvp_admin_controls c where c.target_pid=v_pid and c.frozen and c.expires_at>n) then
    return jsonb_build_object('ok',false,'why','player frozen');
  end if;
  select * into r from public.pvp_patrol_encounters where player_id=v_pid and spawn_id=p_spawn for update;
  if p_op='start' then
    if r.hp=0 and r.killed_at+interval '48 seconds'>n then
      return jsonb_build_object('ok',false,'why','respawn cooldown','encounter',r.encounter,'hp',0,'dead',true,
        'left_s',greatest(1,ceil(extract(epoch from r.killed_at+interval '48 seconds'-n))));
    end if;
    if r.encounter is null or r.hp=0 then
      insert into public.pvp_patrol_encounters(player_id,spawn_id,room,opened_at) values(v_pid,p_spawn,pr.room,n)
      on conflict(player_id,spawn_id) do update set encounter=gen_random_uuid(),hp=45,room=excluded.room,
        opened_at=n,last_hit_at=null,last_x=null,last_z=null,killed_at=null,hit_reqs='{}'
      returning * into r;
    elsif r.room is distinct from pr.room then
      -- Encounter identity survives rejoining another Harbor copy, not a second payout.
      update public.pvp_patrol_encounters set room=pr.room where player_id=v_pid and spawn_id=p_spawn returning * into r;
    end if;
    return jsonb_build_object('ok',true,'encounter',r.encounter,'hp',r.hp,'dead',false);
  end if;
  if r.encounter is distinct from p_encounter or r.hp=0 or r.room is distinct from pr.room then
    return jsonb_build_object('ok',false,'why','stale encounter');
  end if;
  if p_req=any(r.hit_reqs) then return jsonb_build_object('ok',true,'encounter',r.encounter,'hp',r.hp,'dead',false,'delta',0,'retry',true); end if;
  if (p_enemy_x-hx)^2+(p_enemy_z-hz)^2>24.1^2 or public.pvp_patrol_safe(p_enemy_x-890,p_enemy_z-150)
     or (p_x-p_enemy_x)^2+(p_z-p_enemy_z)^2>(case p_weapon when 'sword' then 4.0 else 85.0 end)^2 then
    return jsonb_build_object('ok',false,'why','out of range','hp',r.hp,'encounter',r.encounter);
  end if;
  if r.last_hit_at is not null then
    dt := extract(epoch from n-r.last_hit_at);
    -- Real fastest sword ~0.50s, musket ~0.93s. Allow network compression.
    allowed := case p_weapon when 'sword' then .30 else .55 end;
    if dt<allowed then return jsonb_build_object('ok',false,'why','hit cadence','hp',r.hp,'encounter',r.encounter,'left_s',allowed-dt); end if;
  end if;
  -- Prevent teleporting between distant spawn groups at each requested hit.
  select last_hit_at,last_x,last_z into prev from public.pvp_patrol_encounters
    where player_id=v_pid and last_hit_at is not null order by last_hit_at desc limit 1;
  if found then
    dt:=extract(epoch from n-prev.last_hit_at);
    allowed:=20+12*greatest(dt,0);
    if (p_x-prev.last_x)^2+(p_z-prev.last_z)^2>allowed^2 then
      return jsonb_build_object('ok',false,'why','movement not verified','hp',r.hp,'encounter',r.encounter,'left_s',2);
    end if;
  end if;
  -- The current game does 19–21 damage, never arbitrary amounts. Stored equipment
  -- caps the reported damage; all legal rarities need three fresh hits to kill.
  if public.pvp_flag('weapon_stats') then
    select item into equip from public.pvp_inv_equip where player_id=v_pid and slot=p_weapon;
    if equip ~ ':legendary(:[0-9]+)?$' then cap:=21;
    elsif equip ~ ':(rare|epic)(:[0-9]+)?$' then cap:=20; end if;
  end if;
  hp_left:=greatest(0,r.hp-least(cap,p_damage));
  if hp_left=0 then
    -- Fixed 50 Booty, even owners, same revision/owner account rules as island jobs.
    -- Existing unique request ledger + locked row is the exactly-once receipt;
    -- no balance can change by repeating a defeated spawn with another request ID.
    mv:=public.pvp_isl_move(v_pid,50,gold_req,'patrol_kill',p_spawn::text||':'||r.encounter::text,null);
    if not coalesce((mv->>'ok')::boolean,false) then return mv||jsonb_build_object('hp',r.hp,'encounter',r.encounter); end if;
  else mv:=jsonb_build_object('ok',true,'delta',0);
  end if;
  update public.pvp_patrol_encounters set hp=hp_left,last_hit_at=n,last_x=p_x,last_z=p_z,
     killed_at=case when hp_left=0 then n else null end,hit_reqs=array_append(hit_reqs,p_req)
    where player_id=v_pid and spawn_id=p_spawn;
  result:=mv||jsonb_build_object('encounter',r.encounter,'hp',hp_left,'dead',hp_left=0);
  if hp_left=0 then result:=result||jsonb_build_object('receipt',r.encounter); end if;
  return result;
end $$;
revoke all on function public.pvp_patrol_op(text,text,integer,text,double precision,double precision,text,uuid,double precision,double precision,text,integer) from public,anon,authenticated;
grant execute on function public.pvp_patrol_op(text,text,integer,text,double precision,double precision,text,uuid,double precision,double precision,text,integer) to service_role;

commit;
