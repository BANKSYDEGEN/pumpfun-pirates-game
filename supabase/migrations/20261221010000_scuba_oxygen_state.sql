-- [privateers-scuba] Additive-only server-authoritative Scuba oxygen / drowning state.
-- Existing pvp_owned, pvp_purchases, pvp_profiles, pvp_dev_profiles, and pvp_shop_buy are UNTOUCHED:
-- pvp_owned_item_check already accepts all 12 new gear:* keys (4 coats, 4 hats, 3 trims, 1 scuba_kit).
-- This migration only adds persistent per-player underwater air state so continuous submersion,
-- 10s no-kit grace, 120s owned+equipped scuba_kit air, genuine 1.0s surface refill, and 10 HP/s
-- drowning drain hold across reconnects, Deno isolates, free dive / salvage switches, menus, and canoes.

begin;

create table if not exists public.pvp_scuba_state (
  player_id       text primary key,
  submerged       boolean not null default false,
  air_left        double precision not null default 10 check (air_left >= 0 and air_left <= 120),
  max_air         double precision not null default 10 check (max_air in (10, 120)),
  submerged_since timestamptz,
  surfaced_since  timestamptz,
  last_tick_at    timestamptz not null default now(),
  mode            text not null default 'surface' check (mode in ('surface', 'free_swim', 'salvage', 'canoe', 'menu')),
  total_drain     double precision not null default 0 check (total_drain >= 0),
  updated_at      timestamptz not null default now()
);

alter table public.pvp_scuba_state enable row level security;
revoke all on public.pvp_scuba_state from public, anon, authenticated;
grant select, insert, update, delete on public.pvp_scuba_state to service_role;

create or replace function public.pvp_scuba_tick(
  p_player    text,
  p_submerged boolean,
  p_entitled  boolean,
  p_mode      text default 'free_swim',
  p_respawn   boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c_grace_no_kit     constant double precision := 10.0;
  c_kit_duration     constant double precision := 120.0;
  c_drain_per_sec    constant double precision := 10.0;
  c_surface_confirm  constant double precision := 1.0;
  c_max_tick_dt      constant double precision := 30.0;
  c_lethal_drain     constant double precision := 100.0;

  pid      text := public.pvp_main(p_player);
  v_now    timestamptz := now();
  v_mode   text := case when p_mode in ('surface', 'free_swim', 'salvage', 'canoe', 'menu') then p_mode else 'free_swim' end;
  v_max    double precision := case when coalesce(p_entitled, false) then c_kit_duration else c_grace_no_kit end;
  v_sub    boolean := coalesce(p_submerged, false);

  cur      public.pvp_scuba_state;
  v_air    double precision;
  v_dt     double precision := 0.0;
  v_over   double precision := 0.0;
  v_dmg    double precision := 0.0;
  v_drain  double precision := 0.0;
  v_sub_at timestamptz := null;
  v_sur_at timestamptz := null;
  v_refill boolean := false;
begin
  if pid is null or char_length(pid) < 4 then
    return jsonb_build_object('ok', false, 'why', 'bad identity');
  end if;

  select * into cur from public.pvp_scuba_state where player_id = pid for update;

  if not found then
    v_air := v_max;
    v_sub_at := case when v_sub then v_now else null end;
    v_sur_at := case when v_sub then null else v_now end;
    insert into public.pvp_scuba_state (
      player_id, submerged, air_left, max_air, submerged_since, surfaced_since, last_tick_at, mode, total_drain, updated_at
    ) values (
      pid, v_sub, v_air, v_max, v_sub_at, v_sur_at, v_now, case when v_sub then v_mode else 'surface' end, 0, v_now
    );
    return jsonb_build_object(
      'ok', true,
      'submerged', v_sub,
      'airLeft', round(v_air::numeric, 2),
      'maxAir', v_max,
      'drowning', false,
      'damage', 0,
      'totalDrain', 0,
      'entitled', coalesce(p_entitled, false),
      'refilled', false,
      'mode', case when v_sub then v_mode else 'surface' end,
      'serverTimeMs', floor(extract(epoch from v_now) * 1000),
      'config', jsonb_build_object(
        'graceNoKitSec', c_grace_no_kit,
        'kitDurationSec', c_kit_duration,
        'drainPerSec', c_drain_per_sec,
        'resetsOnSurface', true
      )
    );
  end if;

  -- Explicit respawn reset is ONLY allowed after lethal drowning drain (>= 100 HP)
  if coalesce(p_respawn, false) and cur.total_drain >= c_lethal_drain then
    v_air := v_max;
    v_sub := false;
    v_drain := 0.0;
    v_sub_at := null;
    v_sur_at := v_now;
    v_refill := true;
    update public.pvp_scuba_state set
      submerged = false,
      air_left = v_air,
      max_air = v_max,
      submerged_since = null,
      surfaced_since = v_now,
      last_tick_at = v_now,
      mode = 'surface',
      total_drain = 0,
      updated_at = v_now
    where player_id = pid;
    return jsonb_build_object(
      'ok', true,
      'submerged', false,
      'airLeft', round(v_air::numeric, 2),
      'maxAir', v_max,
      'drowning', false,
      'damage', 0,
      'totalDrain', 0,
      'entitled', coalesce(p_entitled, false),
      'refilled', true,
      'mode', 'surface',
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
  v_air := cur.air_left;
  v_drain := cur.total_drain;
  v_sub_at := cur.submerged_since;
  v_sur_at := cur.surfaced_since;

  -- Losing/unequipping scuba_kit mid-dive clamps air down to no-kit max immediately;
  -- equipping scuba_kit mid-dive NEVER grants a free refill until genuine surfacing.
  if v_air > v_max then
    v_air := v_max;
  end if;

  if v_sub then
    -- Submerging clears any partial surface-hold timer (blocks 1-frame surface-blip spoof)
    v_sur_at := null;
    if v_sub_at is null then
      v_sub_at := v_now;
    end if;

    -- Drain air on continuous submersion (including across reconnects, mode switches, menus, canoe)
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
    -- Above water: require genuine surface hold (>= 1.0s) before resetting air to full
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

  update public.pvp_scuba_state set
    submerged = v_sub,
    air_left = v_air,
    max_air = v_max,
    submerged_since = v_sub_at,
    surfaced_since = v_sur_at,
    last_tick_at = v_now,
    mode = case when v_sub then v_mode else 'surface' end,
    total_drain = v_drain,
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

revoke all on function public.pvp_scuba_tick(text, boolean, boolean, text, boolean) from public, anon, authenticated;
grant execute on function public.pvp_scuba_tick(text, boolean, boolean, text, boolean) to service_role;

notify pgrst, 'reload schema';
commit;
