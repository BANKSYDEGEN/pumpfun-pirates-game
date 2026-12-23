-- Held staged relocation. The normal v1 RPC, CTF predicate and existing save rows remain untouched.
-- V2 shares v1 slot IDs, existing per-player lock, health, clock and durable receipt table.
begin;
create function public.pvp_patrol_safe_v2(p_x double precision,p_z double precision)
returns boolean language plpgsql immutable strict security invoker set search_path=pg_catalog,public as $$
declare poly double precision[][] := array[[-697.5625,-260.8125],[-701.0375,-257.78749999999997],[-704.1203125000001,-254.38437499999998],[-706.8109375000001,-250.60312499999998],[-709.1093750000001,-246.44374999999997],[-711.0156250000001,-241.90624999999997],[-712.5296875000001,-236.99062499999997],[-713.6515625000001,-231.69687500000003],[-714.38125,-226.02500000000003],[-714.71875,-219.97499999999997],[-715.05625,-214.04999999999998],[-715.3937499999998,-208.25],[-715.7312499999998,-202.57500000000002],[-716.0687499999999,-197.025],[-716.4062499999999,-191.6],[-716.7437500000001,-186.3],[-717.0812500000001,-181.125],[-717.4187499999999,-176.07500000000002],[-717.7265625,-170.94218750000002],[-718.0046875,-165.7265625],[-718.2531250000001,-160.42812500000002],[-718.4718750000001,-155.046875],[-718.6609375,-149.58281250000002],[-718.8203125,-144.03593750000002],[-718.9499999999999,-138.40625],[-719.0500000000001,-132.69375000000002],[-719.1796875,-126.91093750000002],[-719.3390625,-121.05781249999998],[-719.5281249999999,-115.13437499999999],[-719.7468749999999,-109.140625],[-719.9953125,-103.07656250000001],[-720.2734375,-96.94218750000002],[-720.5812500000001,-90.73750000000001],[-720.9187499999999,-84.46249999999999],[-721.2140625,-78.24374999999999],[-721.4671875,-72.08125],[-721.678125,-65.975],[-721.8468750000001,-59.925000000000004],[-721.9734375,-53.931250000000006],[-722.0578125000001,-47.993750000000006],[-722.1,-42.112500000000004],[-722.1,-36.2875],[-722.1,-30.475],[-722.1,-24.675],[-722.1,-18.887500000000003],[-722.1,-13.1125],[-722.1,-7.350000000000001],[-722.1,-1.6000000000000019],[-722.1,4.1374999999999975],[-722.1,9.862499999999997],[-722.1,15.656249999999996],[-722.1,21.518749999999997],[-722.1,27.449999999999996],[-722.1,33.449999999999996],[-722.1,39.51875],[-722.1,45.65624999999999],[-722.1,51.8625],[-722.1,58.137499999999996],[-722.0171875000001,64.159375],[-721.8515625,69.928125],[-721.6031250000001,75.44375],[-721.2718750000001,80.70625],[-720.8578125000001,85.71562499999999],[-720.3609375000001,90.47187499999998],[-719.78125,94.975],[-719.11875,99.225],[-718.3,103.32187499999998],[-717.3249999999999,107.265625],[-716.1937499999999,111.05624999999999],[-714.90625,114.69375],[-713.4625,118.178125],[-711.8625,121.50937499999999],[-710.10625,124.6875],[-708.19375,127.71249999999999],[-705.9609375,130.4578125],[-703.4078125000001,132.9234375],[-700.534375,135.109375],[-697.340625,137.015625],[-693.8265624999999,138.6421875],[-689.9921875,139.9890625],[-685.8375,141.05624999999998],[-681.3625,141.84375],[-677.109375,142.28125],[-673.0781250000001,142.36874999999998],[-669.2687500000002,142.10625],[-665.6812500000001,141.49374999999998],[-662.3156250000001,140.53125],[-659.171875,139.21875],[-656.25,137.55625],[-653.5500000000001,135.54375000000002],[-650.8234375000001,133.41875000000002],[-648.0703125,131.18125],[-645.2906250000001,128.83125],[-642.484375,126.36874999999999],[-639.6515625000001,123.79374999999999],[-636.7921875000001,121.10624999999999],[-633.90625,118.30624999999999],[-630.9937500000001,115.39375000000001],[-628.053125,112.43906250000002],[-625.084375,109.4421875],[-622.0875000000001,106.403125],[-619.0625,103.321875],[-616.009375,100.1984375],[-612.9281249999999,97.0328125],[-609.81875,93.825],[-606.68125,90.575],[-603.54375,87.31093750000001],[-600.4062500000001,84.0328125],[-597.2687500000001,80.74062500000001],[-594.13125,77.434375],[-590.99375,74.1140625],[-587.85625,70.7796875],[-584.71875,67.43124999999999],[-581.5812500000001,64.06875000000001],[-578.2906250000001,60.94375000000001],[-574.846875,58.05624999999999],[-571.25,55.40624999999999],[-567.5,52.99374999999999],[-563.596875,50.818749999999994],[-559.5406250000001,48.881249999999994],[-555.3312500000001,47.18125],[-550.96875,45.71875],[-546.5343750000001,44.243750000000006],[-542.028125,42.75625],[-537.45,41.25625],[-532.8000000000001,39.743750000000006],[-528.078125,38.21875],[-523.2843750000001,36.681250000000006],[-518.41875,35.13125],[-513.48125,33.56875],[-508.19374999999997,32.173437500000006],[-502.55625,30.9453125],[-496.56874999999997,29.884375000000002],[-490.23125,28.990625],[-483.54375,28.2640625],[-476.50625,27.704687500000002],[-469.11875000000003,27.3125],[-461.38124999999997,27.087500000000002],[-454.23281249999997,26.7640625],[-447.67343750000003,26.3421875],[-441.703125,25.821875000000002],[-436.32187500000003,25.203125],[-431.5296875,24.485937500000002],[-427.3265625,23.670312499999998],[-423.71250000000003,22.756249999999998],[-420.6875,21.743750000000002],[-417.803125,20.55],[-415.059375,19.174999999999997],[-412.45625,17.61875],[-409.99375000000003,15.881249999999998],[-407.671875,13.962499999999999],[-405.49062499999997,11.862499999999997],[-403.44999999999993,9.581249999999997],[-401.55000000000007,7.118749999999999],[-399.6078125,4.753124999999999],[-397.6234375,2.4843749999999996],[-395.59687499999995,0.3124999999999998],[-393.52812499999993,-1.7624999999999997],[-391.41718749999995,-3.7406249999999996],[-389.2640625,-5.621875],[-387.06875,-7.40625],[-384.83125,-9.09375],[-382.74687500000005,-10.9484375],[-380.81562500000007,-12.970312499999999],[-379.0375,-15.159374999999999],[-377.4125,-17.515625],[-375.94062500000007,-20.0390625],[-374.62187500000005,-22.729687500000004],[-373.45625,-25.587500000000002],[-372.44375,-28.612500000000004],[-371.4453125,-31.804687500000004],[-370.46093749999994,-35.1640625],[-369.4906249999999,-38.690625],[-368.53437499999995,-42.384375],[-367.59218749999997,-46.2453125],[-366.6640625,-50.27343749999999],[-365.75,-54.46875],[-364.84999999999997,-58.831250000000004],[-364.00624999999997,-63.181250000000006],[-363.21875,-67.51875],[-362.48749999999995,-71.84375],[-361.8125,-76.15625],[-361.19374999999997,-80.45625],[-360.63124999999997,-84.74375],[-360.125,-89.01875000000001],[-359.675,-93.28125],[-359.22656250000006,-97.43125],[-358.7796875000001,-101.46875000000001],[-358.3343750000001,-105.39375000000001],[-357.89062500000006,-109.20625000000001],[-357.44843750000007,-112.90625000000001],[-357.00781250000006,-116.49375],[-356.56875,-119.96875],[-356.13125,-123.33125000000001],[-355.83125000000007,-126.72187500000001],[-355.66875000000005,-130.140625],[-355.64375000000007,-133.58749999999998],[-355.75625,-137.0625],[-356.00625,-140.56562499999998],[-356.39374999999995,-144.09687499999998],[-356.91874999999993,-147.65625],[-357.58125000000007,-151.24374999999998],[-358.32968750000003,-154.70468749999998],[-359.1640625,-158.0390625],[-360.08437499999997,-161.24687500000002],[-361.090625,-164.328125],[-362.1828125,-167.2828125],[-363.3609375,-170.1109375],[-364.625,-172.8125],[-365.97499999999997,-175.38750000000002],[-367.52031249999993,-177.87968750000002],[-369.26093750000007,-180.2890625],[-371.19687500000003,-182.61562500000002],[-373.328125,-184.859375],[-375.65468749999997,-187.02031250000002],[-378.17656249999993,-189.09843750000002],[-380.89374999999995,-191.09375],[-383.80625000000003,-193.00625],[-386.803125,-194.86093749999998],[-389.88437500000003,-196.65781249999998],[-393.05,-198.39687499999997],[-396.3,-200.07812499999997],[-399.63437500000003,-201.70156249999997],[-403.053125,-203.26718750000003],[-406.55625000000003,-204.77500000000003],[-410.14374999999995,-206.22499999999997],[-413.81562499999995,-207.71875],[-417.571875,-209.25625000000002],[-421.41249999999997,-210.83750000000003],[-425.3375,-212.46250000000003],[-429.34687499999995,-214.13125000000002],[-433.440625,-215.84375],[-437.61875000000003,-217.59999999999997],[-441.88124999999997,-219.40000000000003],[-446.09999999999997,-221.18437500000002],[-450.27500000000003,-222.953125],[-454.40625,-224.70624999999998],[-458.49375000000003,-226.44375],[-462.5375,-228.165625],[-466.5375,-229.871875],[-470.49375000000003,-231.5625],[-474.40625,-233.23749999999998],[-478.11093750000003,-234.73125],[-481.6078125,-236.04375],[-484.896875,-237.17499999999998],[-487.97812500000003,-238.125],[-490.8515625,-238.89374999999998],[-493.5171875000001,-239.48125000000002],[-495.975,-239.88750000000002],[-498.225,-240.11249999999998],[-500.0250000000001,-240.3796875],[-501.375,-240.6890625],[-502.27500000000003,-241.040625],[-502.725,-241.43437500000002],[-502.725,-241.8703125],[-502.27500000000003,-242.34843750000002],[-501.375,-242.86875],[-500.02500000000003,-243.43125],[-499.36250000000007,-244.09062500000002],[-499.38749999999993,-244.846875],[-500.09999999999997,-245.70000000000002],[-501.5,-246.65],[-503.58750000000003,-247.696875],[-506.36250000000007,-248.84062500000002],[-509.82500000000005,-250.08125],[-513.975,-251.41875000000002],[-518.1796875,-252.7296875],[-522.4390625000001,-254.01406250000002],[-526.7531250000001,-255.27187500000002],[-531.1218749999999,-256.503125],[-535.5453124999999,-257.70781250000005],[-540.0234375,-258.8859375],[-544.5562500000001,-260.0375],[-549.14375,-261.1625],[-553.690625,-262.2171875],[-558.1968750000001,-263.2015625],[-562.6625,-264.115625],[-567.0875000000001,-264.959375],[-571.4718750000001,-265.7328125],[-575.8156250000001,-266.4359375],[-580.11875,-267.06875],[-584.38125,-267.63125],[-588.6578125,-268.13750000000005],[-592.9484375,-268.5875],[-597.253125,-268.98125000000005],[-601.571875,-269.31875],[-605.9046874999999,-269.6],[-610.2515625,-269.82500000000005],[-614.6125,-269.99375],[-618.9875,-270.10625000000005],[-623.6140624999999,-270.21875],[-628.4921875,-270.33124999999995],[-633.6218749999999,-270.44374999999997],[-639.003125,-270.55625000000003],[-644.6359375,-270.66875000000005],[-650.5203124999999,-270.78125],[-656.65625,-270.89374999999995],[-663.0437499999999,-271.00625],[-669.0671874999999,-270.7265625],[-674.7265625,-270.05468749999994],[-680.0218749999999,-268.9906249999999],[-684.953125,-267.53437499999995],[-689.5203124999999,-265.68593749999997],[-693.7234374999999,-263.4453125]]; i integer; j integer; inside boolean := false;
begin
  if public.pvp_patrol_safe(p_x,p_z) then return true; end if;
  j:=array_length(poly,1);
  for i in 1..array_length(poly,1) loop
    if (poly[i][2]>p_z)<>(poly[j][2]>p_z) then
      if p_x < (poly[j][1]-poly[i][1])*(p_z-poly[i][2])/(poly[j][2]-poly[i][2])+poly[i][1] then inside:=not inside; end if;
    end if;
    j:=i;
  end loop;
  return inside;
end $$;
revoke all on function public.pvp_patrol_safe_v2(double precision,double precision) from public,anon,authenticated;
grant execute on function public.pvp_patrol_safe_v2(double precision,double precision) to service_role;

create function public.pvp_patrol_op_v2(
  p_player text, p_op text, p_spawn integer, p_req text,
  p_x double precision, p_z double precision, p_net text default null,
  p_encounter uuid default null, p_enemy_x double precision default null, p_enemy_z double precision default null,
  p_weapon text default null, p_damage integer default null
) returns jsonb language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_pid text := public.pvp_main(p_player);
  n timestamptz := clock_timestamp();
  -- Each 4 IDs belong to one center. FOOT world -> Harbor +890,+150.
  centers double precision[][] := array[[185,-235],[245,-145],[385,-235],[-370,-280],[-80,125],[-50,-270],[-125,-465],[-260,-440],[130,-405],[215,125]];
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
  if public.pvp_patrol_safe_v2(p_x-890,p_z-150) or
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
  if (p_enemy_x-hx)^2+(p_enemy_z-hz)^2>24.1^2 or public.pvp_patrol_safe_v2(p_enemy_x-890,p_enemy_z-150)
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
revoke all on function public.pvp_patrol_op_v2(text,text,integer,text,double precision,double precision,text,uuid,double precision,double precision,text,integer) from public,anon,authenticated;
grant execute on function public.pvp_patrol_op_v2(text,text,integer,text,double precision,double precision,text,uuid,double precision,double precision,text,integer) to service_role;

commit;
