-- Additive: two legacy lagoon clam beds, direct free-swim receipts.
-- Existing RLS/site/claim and authoritative inventory/daily dive cap reused.
begin;
insert into public.pvp_deep_treasure_sites(site_id,name,foot_x,foot_z,chest_x,chest_y,chest_z)
values ('lagoon_a','Lagoon Pearl Bed A',-210,-135,680,7.68,15),('lagoon_b','Lagoon Pearl Bed B',-200,-124,690,7.70,26)
on conflict(site_id) do nothing;
create or replace function public.pvp_scuba_tick(
  p_player text,
  p_submerged boolean,
  p_entitled boolean,
  p_mode text default 'free_swim',
  p_respawn boolean default false,
  p_x double precision default null,
  p_y double precision default null,
  p_z double precision default null,
  p_depth double precision default null,
  p_instance text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c_grace_no_kit    constant double precision := 10.0;
  c_kit_duration    constant double precision := 120.0;
  c_drain_per_sec   constant double precision := 10.0;
  c_surface_confirm constant double precision := 1.0;
  c_max_tick_dt     constant double precision := 30.0;
  c_min_pos_dt      constant double precision := 0.25;
  c_max_speed_3d    constant double precision := 12.0;
  c_speed_slack     constant double precision := 4.0;
  c_max_speed_y     constant double precision := 8.0;
  c_speed_y_slack   constant double precision := 3.0;
  c_depth_y_slack   constant double precision := 3.5;

  pid      text := public.pvp_main(p_player);
  v_now    timestamptz := now();
  v_max    double precision := case when coalesce(p_entitled, false) then c_kit_duration else c_grace_no_kit end;
  v_sub    boolean := coalesce(p_submerged, false);
  v_mode   text := case when p_mode in ('surface', 'free_swim', 'salvage', 'canoe', 'menu') then p_mode else 'free_swim' end;
  cur      public.pvp_scuba_state%rowtype;
  v_dt     double precision := 0.0;
  v_air    double precision := v_max;
  v_dmg    double precision := 0.0;
  v_over   double precision := 0.0;
  v_drain  double precision := 0.0;
  v_refill boolean := false;
  v_sub_at timestamptz := null;
  v_sur_at timestamptz := null;

  v_has_pos    boolean := (p_x is not null and p_y is not null and p_z is not null and p_depth is not null);
  v_inst       text := case when p_instance is not null then lower(btrim(p_instance)) else null end;
  v_pos_x      double precision := null;
  v_pos_y      double precision := null;
  v_pos_z      double precision := null;
  v_depth      double precision := null;
  v_pos_inst   text := null;
  v_pos_at     timestamptz := null;
  v_pos_ok     boolean := false;
  v_pos_n      integer := 0;
  v_pos_rej    text := null;
  v_pos_dt     double precision := 0.0;
  v_dist3d     double precision := 0.0;
  v_dy         double precision := 0.0;
begin
  if pid is null or char_length(pid) < 3 then
    return jsonb_build_object('ok', false, 'why', 'bad player');
  end if;

  select * into cur from public.pvp_scuba_state where player_id = pid for update;

  if not found then
    if v_sub and v_mode = 'free_swim' and v_has_pos and public.pvp_is_harbor_instance(v_inst)
       and abs(p_x) <= 5000 and abs(p_z) <= 5000 and p_y between -80 and 80 and p_depth between 0 and 80
       and abs((case when ((p_x-685)*(p_x-685)+(p_z-20)*(p_z-20)) <= 24*24 then 20.05 else 0.0 end-p_y) - p_depth) <= c_depth_y_slack then
      v_pos_x := p_x;
      v_pos_y := p_y;
      v_pos_z := p_z;
      v_depth := p_depth;
      v_pos_inst := v_inst;
      v_pos_at := v_now;
      v_pos_n := 1;
      v_pos_ok := false; -- require >= 2 continuous submerged samples
    end if;

    insert into public.pvp_scuba_state (
      player_id, submerged, air_left, max_air, submerged_since, surfaced_since, last_tick_at, mode, total_drain, updated_at,
      pos_x, pos_y, pos_z, depth, instance, pos_updated_at, pos_verified, pos_samples, pos_reject_reason
    ) values (
      pid, v_sub, v_max, v_max,
      case when v_sub then v_now else null end,
      case when v_sub then null else v_now end,
      v_now,
      case when v_sub then v_mode else 'surface' end,
      0.0, v_now,
      v_pos_x, v_pos_y, v_pos_z, v_depth, v_pos_inst, v_pos_at, v_pos_ok, v_pos_n, v_pos_rej
    );

    return jsonb_build_object(
      'ok', true,
      'submerged', v_sub,
      'airLeft', round(v_max::numeric, 2),
      'maxAir', v_max,
      'drowning', false,
      'damage', 0,
      'totalDrain', 0,
      'entitled', coalesce(p_entitled, false),
      'refilled', false,
      'mode', case when v_sub then v_mode else 'surface' end,
      'deepTreasureVersion', 'wrecks-v1',
      'divePosVerified', v_pos_ok,
      'serverTimeMs', floor(extract(epoch from v_now) * 1000),
      'config', jsonb_build_object(
        'graceNoKitSec', c_grace_no_kit,
        'kitDurationSec', c_kit_duration,
        'drainPerSec', c_drain_per_sec,
        'resetsOnSurface', true
      )
    );
  end if;

  -- Respawn reset only permitted after lethal drowning drain (>= 100 HP)
  if coalesce(p_respawn, false) and cur.total_drain >= 100.0 then
    update public.pvp_scuba_state set
      submerged = false,
      air_left = v_max,
      max_air = v_max,
      submerged_since = null,
      surfaced_since = v_now,
      last_tick_at = v_now,
      mode = 'surface',
      total_drain = 0.0,
      pos_x = null, pos_y = null, pos_z = null, depth = null, instance = null,
      pos_updated_at = null, pos_verified = false, pos_samples = 0, pos_reject_reason = null,
      updated_at = v_now
    where player_id = pid;

    return jsonb_build_object(
      'ok', true,
      'submerged', false,
      'airLeft', round(v_max::numeric, 2),
      'maxAir', v_max,
      'drowning', false,
      'damage', 0,
      'totalDrain', 0,
      'entitled', coalesce(p_entitled, false),
      'refilled', true,
      'mode', 'surface',
      'deepTreasureVersion', 'wrecks-v1',
      'divePosVerified', false,
      'serverTimeMs', floor(extract(epoch from v_now) * 1000),
      'config', jsonb_build_object(
        'graceNoKitSec', c_grace_no_kit,
        'kitDurationSec', c_kit_duration,
        'drainPerSec', c_drain_per_sec,
        'resetsOnSurface', true
      )
    );
  end if;

  v_dt := least(c_max_tick_dt, greatest(0.0, extract(epoch from (v_now - cur.last_tick_at))));
  v_air := least(cur.air_left, v_max);
  v_drain := cur.total_drain;
  v_sub_at := cur.submerged_since;
  v_sur_at := cur.surfaced_since;

  if v_sub then
    v_sur_at := null;
    if v_sub_at is null then
      v_sub_at := v_now;
    end if;

    if cur.submerged then
      if v_dt <= v_air then
        v_air := v_air - v_dt;
      else
        v_over := v_dt - v_air;
        v_air := 0.0;
        v_dmg := round((v_over * c_drain_per_sec)::numeric, 2)::double precision;
        v_drain := round((v_drain + v_dmg)::numeric, 2)::double precision;
      end if;
    end if;
  else
    if v_sur_at is null then
      v_sur_at := v_now;
    end if;
    if extract(epoch from (v_now - v_sur_at)) >= c_surface_confirm then
      v_air := v_max;
      v_drain := 0.0;
      v_sub_at := null;
      v_refill := true;
    end if;
  end if;

  -- Dive location evidence evaluation (strictly fail-closed)
  if not v_sub or v_mode <> 'free_swim' then
    v_pos_x := null; v_pos_y := null; v_pos_z := null; v_depth := null; v_pos_inst := null;
    v_pos_at := null; v_pos_ok := false; v_pos_n := 0; v_pos_rej := null;
  elsif not v_has_pos then
    -- Client did not report dive location on this tick -> keep unverified
    v_pos_x := cur.pos_x; v_pos_y := cur.pos_y; v_pos_z := cur.pos_z; v_depth := cur.depth;
    v_pos_inst := cur.instance; v_pos_at := cur.pos_updated_at;
    v_pos_ok := false; v_pos_n := 0; v_pos_rej := 'missing_pos';
  elsif not public.pvp_is_harbor_instance(v_inst) then
    v_pos_x := null; v_pos_y := null; v_pos_z := null; v_depth := null; v_pos_inst := v_inst;
    v_pos_at := null; v_pos_ok := false; v_pos_n := 0; v_pos_rej := 'wrong_instance';
  elsif abs(p_x) > 5000 or abs(p_z) > 5000 or p_y < -80 or p_y > 80 or p_depth < 0 or p_depth > 80
     or abs((case when ((p_x-685)*(p_x-685)+(p_z-20)*(p_z-20)) <= 24*24 then 20.05 else 0.0 end-p_y) - p_depth) > c_depth_y_slack then
    v_pos_x := null; v_pos_y := null; v_pos_z := null; v_depth := null; v_pos_inst := v_inst;
    v_pos_at := null; v_pos_ok := false; v_pos_n := 0; v_pos_rej := 'bad_bounds';
  elsif cur.pos_updated_at is not null and extract(epoch from (v_now - cur.pos_updated_at)) < c_min_pos_dt then
    -- Rate-limited burst: preserve prior verified state without advancing sample count
    v_pos_x := cur.pos_x; v_pos_y := cur.pos_y; v_pos_z := cur.pos_z; v_depth := cur.depth;
    v_pos_inst := cur.instance; v_pos_at := cur.pos_updated_at;
    v_pos_ok := cur.pos_verified; v_pos_n := cur.pos_samples; v_pos_rej := 'rate_limited';
  elsif cur.submerged and cur.pos_updated_at is not null and cur.pos_x is not null
     and cur.instance = v_inst and extract(epoch from (v_now - cur.pos_updated_at)) <= c_max_tick_dt then
    v_pos_dt := greatest(c_min_pos_dt, extract(epoch from (v_now - cur.pos_updated_at)));
    v_dist3d := sqrt(power(p_x - cur.pos_x, 2) + power(p_y - cur.pos_y, 2) + power(p_z - cur.pos_z, 2));
    v_dy := abs(p_y - cur.pos_y);
    if v_dist3d > (c_max_speed_3d * v_pos_dt + c_speed_slack) or v_dy > (c_max_speed_y * v_pos_dt + c_speed_y_slack) then
      -- Teleport / impossible travel speed rejected
      v_pos_x := null; v_pos_y := null; v_pos_z := null; v_depth := null; v_pos_inst := v_inst;
      v_pos_at := null; v_pos_ok := false; v_pos_n := 0; v_pos_rej := 'travel_speed';
    else
      v_pos_x := p_x; v_pos_y := p_y; v_pos_z := p_z; v_depth := p_depth; v_pos_inst := v_inst;
      v_pos_at := v_now; v_pos_n := least(1000, coalesce(cur.pos_samples, 0) + 1);
      v_pos_ok := (v_pos_n >= 2);
      v_pos_rej := null;
    end if;
  else
    -- Fresh dive position anchor (first sample; needs >= 2 samples to verify)
    v_pos_x := p_x; v_pos_y := p_y; v_pos_z := p_z; v_depth := p_depth; v_pos_inst := v_inst;
    v_pos_at := v_now; v_pos_n := 1; v_pos_ok := false; v_pos_rej := null;
  end if;

  update public.pvp_scuba_state set
    submerged = v_sub,
    air_left = v_air,
    max_air = v_max,
    submerged_since = v_sub_at,
    surfaced_since = v_sur_at,
    last_tick_at = v_now,
    mode = case when v_sub then v_mode else 'surface' end,
    total_drain = v_drain,
    pos_x = v_pos_x,
    pos_y = v_pos_y,
    pos_z = v_pos_z,
    depth = v_depth,
    instance = v_pos_inst,
    pos_updated_at = v_pos_at,
    pos_verified = v_pos_ok,
    pos_samples = v_pos_n,
    pos_reject_reason = v_pos_rej,
    updated_at = v_now
  where player_id = pid;

  return jsonb_build_object(
    'ok', true,
    'submerged', v_sub,
    'airLeft', round(v_air::numeric, 2),
    'maxAir', v_max,
    'drowning', (v_sub and v_air <= 0),
    'damage', v_dmg,
    'totalDrain', v_drain,
    'entitled', coalesce(p_entitled, false),
    'refilled', v_refill,
    'mode', case when v_sub then v_mode else 'surface' end,
    'deepTreasureVersion', 'wrecks-v1',
    'divePosVerified', v_pos_ok,
    'serverTimeMs', floor(extract(epoch from v_now) * 1000),
    'config', jsonb_build_object(
      'graceNoKitSec', c_grace_no_kit,
      'kitDurationSec', c_kit_duration,
      'drainPerSec', c_drain_per_sec,
      'resetsOnSurface', true
    )
  );
end;
$$;
create or replace function public.pvp_deep_treasure_claim(
  p_player text,
  p_site text,
  p_req text,
  p_entitled boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c_cooldown        constant interval := interval '4 hours';
  c_freshness       constant interval := interval '8 seconds';
  c_min_depth       constant double precision := 14.0;
  c_max_y           constant double precision := -13.0;
  c_max_reach       constant double precision := 3.6;

  pid        text := public.pvp_main(p_player);
  v_now      timestamptz := now();
  v_site     public.pvp_deep_treasure_sites%rowtype;
  v_existing public.pvp_deep_treasure_claims%rowtype;
  v_recent   public.pvp_deep_treasure_claims%rowtype;
  cur        public.pvp_scuba_state%rowtype;
  v_dt       double precision;
  v_live_air double precision;
  v_dist3d   double precision;
  v_roll     double precision;
  v_items    jsonb;
  v_give     jsonb;
  v_receipt  text;
  v_next     timestamptz;
begin
  if pid is null or char_length(pid) < 3 then
    return jsonb_build_object('ok', false, 'error', 'no identity');
  end if;
  if p_req is null or p_req !~ '^[A-Za-z0-9_.:-]{8,80}$' then
    return jsonb_build_object('ok', false, 'error', 'bad reqId');
  end if;

  -- Validate against immutable 8-wreck allowlist
  select * into v_site from public.pvp_deep_treasure_sites where site_id = p_site;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid site');
  end if;

  -- Serialize all claims/gathers/sells for this player under existing per-player advisory lock
  perform public.pvp_isl_lock(pid);

  -- Idempotent retry: repeating a succeeded reqId for (player, site) returns the exact same receipt with zero extra payout
  select * into v_existing
  from public.pvp_deep_treasure_claims
  where player_id = pid and site = p_site and req_id = p_req;
  if found then
    return jsonb_build_object(
      'ok', true,
      'site', v_existing.site,
      'receipt', v_existing.receipt,
      'nextClaimAt', floor(extract(epoch from v_existing.next_claim_at) * 1000)::bigint,
      'items', v_existing.items,
      'goods', public.pvp_isl_goods_json(pid),
      'retry', true
    );
  end if;

  -- Reject cross-site reuse of an existing reqId
  if exists (select 1 from public.pvp_deep_treasure_claims where player_id = pid and req_id = p_req) then
    return jsonb_build_object('ok', false, 'error', 'reqId mismatch');
  end if;

  if not public.pvp_flag('island_gold') then
    return jsonb_build_object('ok', false, 'error', 'closed');
  end if;

  -- Must own and equip Scuba Kit
  if not coalesce(p_entitled, false) then
    return jsonb_build_object('ok', false, 'error', 'scuba kit required');
  end if;

  -- Must have a live, fresh, verified deep-swimming Harbor dive session with positive air
  select * into cur from public.pvp_scuba_state where player_id = pid for update;
  if not found or not cur.submerged or cur.mode <> 'free_swim' then
    return jsonb_build_object('ok', false, 'error', 'not diving');
  end if;
  if cur.last_tick_at < v_now - c_freshness then
    return jsonb_build_object('ok', false, 'error', 'stale dive session');
  end if;

  v_dt := greatest(0.0, extract(epoch from (v_now - cur.last_tick_at)));
  v_live_air := least(cur.air_left, 120.0) - v_dt;
  if v_live_air <= 0.0 then
    return jsonb_build_object('ok', false, 'error', 'out of air');
  end if;

  if not cur.pos_verified or coalesce(cur.pos_samples, 0) < 2 or cur.pos_updated_at is null
     or cur.pos_updated_at < v_now - c_freshness
     or cur.pos_x is null or cur.pos_y is null or cur.pos_z is null or cur.depth is null then
    return jsonb_build_object('ok', false, 'error', 'dive position not verified');
  end if;

  if not public.pvp_is_harbor_instance(cur.instance) then
    return jsonb_build_object('ok', false, 'error', 'wrong instance');
  end if;

  if (p_site in ('lagoon_a','lagoon_b') and (cur.depth < 10.0 or cur.pos_y > 10.05)) or (p_site not in ('lagoon_a','lagoon_b') and (cur.depth < c_min_depth or cur.pos_y > c_max_y)) then
    return jsonb_build_object('ok', false, 'error', 'too shallow');
  end if;

  v_dist3d := sqrt(
    power(cur.pos_x - v_site.chest_x, 2) +
    power(cur.pos_y - v_site.chest_y, 2) +
    power(cur.pos_z - v_site.chest_z, 2)
  );
  if v_dist3d > c_max_reach then
    return jsonb_build_object('ok', false, 'error', 'too far');
  end if;

  -- Enforce once per wreck every 4 hours per player
  select * into v_recent
  from public.pvp_deep_treasure_claims
  where player_id = pid and site = p_site and next_claim_at > v_now
  order by claimed_at desc
  limit 1;
  if found then
    return jsonb_build_object(
      'ok', false,
      'error', 'already claimed',
      'nextClaimAt', floor(extract(epoch from v_recent.next_claim_at) * 1000)::bigint
    );
  end if;

  -- Rate limit
  if not public.pvp_rl_hit('dt:' || pid, 60, 12) then
    return jsonb_build_object('ok', false, 'error', 'slow down');
  end if;

  -- Server-rolled payout: 1-2 existing treasure goods (black pearls kept rare)
  v_roll := random();
  v_items := case
    when p_site in ('lagoon_a','lagoon_b') then case
      when v_roll < 0.25 then '{"isl:sea_pearl":2}'::jsonb
      when v_roll < 0.8 then '{"isl:sea_pearl":1}'::jsonb
      else '{"isl:black_pearl":1}'::jsonb end
    when v_roll < 0.35 then '{"isl:barnacled_doubloons":1}'::jsonb
    when v_roll < 0.55 then '{"isl:barnacled_doubloons":2}'::jsonb
    when v_roll < 0.78 then '{"isl:sea_pearl":1}'::jsonb
    when v_roll < 0.90 then '{"isl:sea_pearl":2}'::jsonb
    when v_roll < 0.98 then '{"isl:black_pearl":1}'::jsonb
    else '{"isl:barnacled_doubloons":1,"isl:black_pearl":1}'::jsonb
  end;

  -- Award via existing island inventory pipeline (pvp_inv_add + daily dive cap of 30 items/day)
  v_give := public.pvp_isl_give(pid, 'dive', v_items, 'dt.v2:' || md5(jsonb_build_array(pid,p_req)::text));
  if not coalesce((v_give->>'ok')::boolean, false) then
    return jsonb_build_object(
      'ok', false,
      'error', coalesce(v_give->>'why', 'daily cap'),
      'cap', v_give->'cap'
    );
  end if;

  -- A deduplicated goods-log entry without a claim ledger record must
  -- not manufacture a success receipt (transactional new claims never do this).
  if coalesce((v_give->>'retry')::boolean,false) then
    return jsonb_build_object('ok',false,'error','claim receipt mismatch');
  end if;

  v_next := v_now + case when p_site in ('lagoon_a','lagoon_b') then interval '24 hours' else c_cooldown end;
  v_receipt := 'dt_' || replace(gen_random_uuid()::text, '-', '');

  insert into public.pvp_deep_treasure_claims (
    player_id, site, req_id, receipt, items, claimed_at, next_claim_at
  ) values (
    pid, p_site, p_req, v_receipt, v_items, v_now, v_next
  );

  return jsonb_build_object(
    'ok', true,
    'site', p_site,
    'receipt', v_receipt,
    'nextClaimAt', floor(extract(epoch from v_next) * 1000)::bigint,
    'items', v_items,
    'goods', public.pvp_isl_goods_json(pid)
  );
end;
$$;
create or replace function public.pvp_isl_gather(p_player text, p_src text, p_spot text, p_kind text, p_req text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare pid text := public.pvp_main(p_player); t pvp_isl_timers; r double precision := random(); items jsonb; n integer; g jsonb;
begin
  if not pvp_flag('island_gold') then return jsonb_build_object('ok', false, 'why', 'closed'); end if;
  perform public.pvp_isl_lock(pid);   -- [review fix 2] this pirate's lock FIRST: caps, one-time checks + balance below run under it
  if p_src = 'dive' and p_spot in ('lagoon_a','lagoon_b') then return jsonb_build_object('ok', false, 'why', 'collect by diving'); end if;
  if p_src not in ('dive', 'mine') or p_spot is null or p_spot !~ '^[a-z0-9_]{2,24}$' then return jsonb_build_object('ok', false, 'why', 'bad request'); end if;
  if exists (select 1 from pvp_isl_goods_log where req = p_req) then return jsonb_build_object('ok', true, 'retry', true, 'goods', pvp_isl_goods_json(pid)); end if;
  if not pvp_rl_hit('islg:' || pid, 60, 30) then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
  select * into t from pvp_isl_timers where player_id = pid and kind = p_src and slot = p_spot for update;
  n := coalesce((t.meta->>'n')::int, 0);
  if found and t.started_at > now() - interval '10 minutes' and n >= (case when p_src = 'mine' then 3 else 1 end) then
    return jsonb_build_object('ok', false, 'why', 'depleted', 'left_s', ceil(extract(epoch from (t.started_at + interval '10 minutes' - now())))); end if;
  if not found or t.started_at <= now() - interval '10 minutes' then n := 0; end if;
  if p_src = 'dive' then
    items := case when p_kind = 'chest' then (case when r < 0.55 then jsonb_build_object('isl:barnacled_doubloons', 1 + (r < 0.2)::int) when r < 0.9 then '{"isl:sea_pearl":1}'::jsonb else '{"isl:black_pearl":1}'::jsonb end)
             else (case when r < 0.8 then jsonb_build_object('isl:sea_pearl', 1 + (r < 0.25)::int) else '{"isl:black_pearl":1}'::jsonb end) end;
  else
    items := case p_kind when 'gold' then '{"isl:cave_gold_nugget":1}'::jsonb when 'saltpeter' then jsonb_build_object('isl:refined_saltpeter', 1 + (r < 0.5)::int)
             else jsonb_build_object('isl:iron_ore', 1 + (r < 0.5)::int) end;
  end if;
  g := public.pvp_isl_give(pid, p_src, items, p_req);
  if not coalesce((g->>'ok')::boolean, false) then return g; end if;
  insert into pvp_isl_timers (player_id, kind, slot, started_at, meta) values (pid, p_src, p_spot, now(), jsonb_build_object('n', 1))
    on conflict (player_id, kind, slot) do update set started_at = case when n = 0 then now() else pvp_isl_timers.started_at end, meta = jsonb_build_object('n', n + 1);
  return jsonb_build_object('ok', true, 'items', items, 'left', greatest(0, (case when p_src = 'mine' then 3 else 1 end) - (n + 1)), 'goods', pvp_isl_goods_json(pid));
end $$;
revoke all on function public.pvp_scuba_tick(text,boolean,boolean,text,boolean,double precision,double precision,double precision,double precision,text),public.pvp_deep_treasure_claim(text,text,text,boolean),public.pvp_isl_gather(text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.pvp_scuba_tick(text,boolean,boolean,text,boolean,double precision,double precision,double precision,double precision,text),public.pvp_deep_treasure_claim(text,text,text,boolean),public.pvp_isl_gather(text,text,text,text,text) to service_role;
notify pgrst, 'reload schema';
commit;
