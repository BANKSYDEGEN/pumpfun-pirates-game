// Synthetic server acceptance tests for Independent Privateers Wardrobe + Scuba Kit backend rollout.
// Zero prod DB calls, zero real accounts, zero frontend edits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SCUBA_CONFIG,
  SCUBA_ACTIONS,
  SCUBA_SURFACE_CONFIRM_MS,
  hasScubaEntitlement,
  stepScubaState,
  scubaAction,
} from '../supabase/functions/pvp/scuba.ts';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const libSrc = read('supabase/functions/pvp/lib.ts');
const idxSrc = read('supabase/functions/pvp/index.ts');
const migSrc = read('supabase/migrations/20261221010000_scuba_oxygen_state.sql');

const EXPECTED_SKUS = {
  'gear:outfit:privateer_admiral': 2500,
  'gear:outfit:privateer_jade': 1500,
  'gear:outfit:privateer_cinder': 1800,
  'gear:outfit:privateer_pearl': 2200,
  'gear:hat:privateer_bicorne': 1400,
  'gear:hat:privateer_cavalier': 1800,
  'gear:hat:privateer_skull': 2200,
  'gear:hat:privateer_headdress': 2500,
  'gear:trim:privateer_belt': 600,
  'gear:trim:privateer_chain': 1200,
  'gear:trim:privateer_sash': 800,
  'gear:scuba:scuba_kit': 3500,
};

// Exact prod DB constraint from 022_island_shop.sql (verified read-only against live pg_constraint)
const PVP_OWNED_ITEM_RE = /^(skin:[a-z0-9_]{2,24}|gear:[a-z]{2,10}:[a-z0-9_]{2,24})$/;

test('12 canonical Privateers + Scuba SKUs exist in SHOP_ITEMS and pass prod pvp_owned_item_check with zero DB migration', () => {
  for (const [sku, price] of Object.entries(EXPECTED_SKUS)) {
    assert.match(sku, PVP_OWNED_ITEM_RE, `${sku} must satisfy pvp_owned_item_check`);
    assert.match(libSrc, new RegExp(`"${sku}": \\{ price: ${price} \\}`), `${sku} must be priced at ${price} in lib.ts`);
  }
  // No duplicate crew SKUs for Privateers or Scuba
  assert.doesNotMatch(libSrc, /"gear:crewtrim:/);
  assert.doesNotMatch(libSrc, /"gear:crewscuba:/);
  assert.doesNotMatch(libSrc, /"gear:crewoutfit:privateer_/);
  assert.doesNotMatch(libSrc, /"gear:crewhat:privateer_/);
});

test('GEAR_SLOTS are strictly append-only, CREW_BASE shares trim, and scuba has no crew slot', () => {
  assert.match(libSrc, /hat: \["none", "bandana", "tricorn", "bicorne", "crown", "crown_imperial", "helmet_hq", "mask_luchador", "privateer_bicorne", "privateer_cavalier", "privateer_skull", "privateer_headdress"\]/);
  assert.match(libSrc, /outfit: \["shirtless", "tank", "tshirt", "coat", "shirt", "suit", "singlet", "privateer_admiral", "privateer_jade", "privateer_cinder", "privateer_pearl"\]/);
  assert.match(libSrc, /crewhat: \["bandana", "tricorn", "bicorne", "crown", "crown_imperial", "helmet_hq", "privateer_bicorne", "privateer_cavalier", "privateer_skull", "privateer_headdress"\]/);
  assert.match(libSrc, /crewoutfit: \["tank", "tshirt", "coat", "shirt", "suit", "singlet", "tanktop", "privateer_admiral", "privateer_jade", "privateer_cinder", "privateer_pearl"\]/);
  assert.match(libSrc, /trim: \["none", "privateer_belt", "privateer_chain", "privateer_sash"\]/);
  assert.match(libSrc, /crewtrim: \["none", "privateer_belt", "privateer_chain", "privateer_sash"\]/);
  assert.match(libSrc, /scuba: \["none", "scuba_kit"\]/);
  assert.doesNotMatch(libSrc, /crewscuba:/);
  assert.match(libSrc, /CREW_BASE: Record<string, string> = {[^}]*crewtrim: "trim"/);
});

test('versioned shop capability & active SKU contract is wired into shopView and scubaAction into index.ts', () => {
  assert.match(libSrc, /export const SHOP_CATALOG_VERSION = 2;/);
  assert.match(libSrc, /export function shopCatalogView\(\)/);
  assert.match(idxSrc, /catalog: shopCatalogView\(\)/);
  assert.match(idxSrc, /SCUBA_ACTIONS\.includes\(String\(b\.action\)/);
  assert.deepEqual([...SCUBA_ACTIONS], ['scuba_state', 'scuba_tick']);
  assert.deepEqual(SCUBA_CONFIG, {
    graceNoKitSec: 10,
    kitDurationSec: 120,
    drainPerSec: 10,
    resetsOnSurface: true,
  });
});

test('Scuba entitlement requires BOTH owned pvp_owned row and equipped scuba_kit (or owner)', () => {
  assert.equal(hasScubaEntitlement({ scuba: 'scuba_kit' }, new Set(), false), false);
  assert.equal(hasScubaEntitlement({ scuba: 'none' }, new Set(['gear:scuba:scuba_kit']), false), false);
  assert.equal(hasScubaEntitlement(null, new Set(['gear:scuba:scuba_kit']), false), false);
  assert.equal(hasScubaEntitlement({ scuba: 'scuba_kit' }, new Set(['gear:scuba:scuba_kit']), false), true);
  assert.equal(hasScubaEntitlement({ scuba: 'scuba_kit' }, new Set(), true), true);
  assert.equal(hasScubaEntitlement({ scuba: 'none' }, new Set(), true), false);
});

test('No-kit submersion: 10s grace, then 10 HP/s drowning drain', () => {
  let t = 1_000_000;
  let r = stepScubaState(null, { submerged: true, entitled: false, mode: 'free_swim' }, t);
  assert.equal(r.state.airLeft, 10);
  assert.equal(r.state.maxAir, 10);
  assert.equal(r.damage, 0);
  assert.equal(r.drowning, false);

  t += 6000;
  r = stepScubaState(r.state, { submerged: true, entitled: false, mode: 'free_swim' }, t);
  assert.equal(r.state.airLeft, 4);
  assert.equal(r.damage, 0);
  assert.equal(r.drowning, false);

  t += 4000;
  r = stepScubaState(r.state, { submerged: true, entitled: false, mode: 'free_swim' }, t);
  assert.equal(r.state.airLeft, 0);
  assert.equal(r.damage, 0);
  assert.equal(r.drowning, true);

  t += 3000;
  r = stepScubaState(r.state, { submerged: true, entitled: false, mode: 'free_swim' }, t);
  assert.equal(r.state.airLeft, 0);
  assert.equal(r.damage, 30);
  assert.equal(r.state.totalDrain, 30);
  assert.equal(r.drowning, true);
});

test('Owned & equipped scuba_kit: 120s (2 min) air, resets to full 120s on genuine 1s surfacing, 10 HP/s drain after', () => {
  let t = 2_000_000;
  let r = stepScubaState(null, { submerged: true, entitled: true, mode: 'free_swim' }, t);
  assert.equal(r.state.airLeft, 120);
  assert.equal(r.state.maxAir, 120);

  // Dive 90 seconds in three 30s ticks
  for (let i = 0; i < 3; i++) {
    t += 30_000;
    r = stepScubaState(r.state, { submerged: true, entitled: true, mode: 'free_swim' }, t);
  }
  assert.equal(r.state.airLeft, 30);
  assert.equal(r.damage, 0);

  // 1-frame / 400ms fake surface blip MUST NOT reset air!
  t += 200;
  r = stepScubaState(r.state, { submerged: false, entitled: true, mode: 'surface' }, t);
  assert.equal(r.refilled, false);
  assert.equal(r.state.airLeft, 30);
  t += 400;
  r = stepScubaState(r.state, { submerged: true, entitled: true, mode: 'free_swim' }, t);
  assert.equal(r.refilled, false);
  assert.equal(r.state.airLeft, 30);

  // Genuine surfacing (>= 1000ms) resets to full 120s!
  t += 1000;
  r = stepScubaState(r.state, { submerged: false, entitled: true, mode: 'surface' }, t);
  assert.equal(r.refilled, false);
  t += SCUBA_SURFACE_CONFIRM_MS;
  r = stepScubaState(r.state, { submerged: false, entitled: true, mode: 'surface' }, t);
  assert.equal(r.refilled, true);
  assert.equal(r.state.airLeft, 120);
  assert.equal(r.state.totalDrain, 0);

  // Exhaust full 120s + 5s over -> 50 HP drain
  t += 1000;
  r = stepScubaState(r.state, { submerged: true, entitled: true, mode: 'salvage' }, t);
  for (let i = 0; i < 4; i++) {
    t += 30_000;
    r = stepScubaState(r.state, { submerged: true, entitled: true, mode: 'salvage' }, t);
  }
  assert.equal(r.state.airLeft, 0);
  assert.equal(r.damage, 0);
  assert.equal(r.drowning, true);

  t += 5000;
  r = stepScubaState(r.state, { submerged: true, entitled: true, mode: 'salvage' }, t);
  assert.equal(r.damage, 50);
  assert.equal(r.state.totalDrain, 50);
});

test('Anti-exploit: mode switches (salvage/canoe/menu), reconnect, mid-dive kit equip, and premature respawn cannot reset air', () => {
  let t = 3_000_000;
  let r = stepScubaState(null, { submerged: true, entitled: false, mode: 'free_swim' }, t);
  t += 7000;
  r = stepScubaState(r.state, { submerged: true, entitled: false, mode: 'salvage' }, t);
  assert.equal(r.state.airLeft, 3);

  // Switching to canoe or menu while submerged retains airLeft and continues draining
  t += 2000;
  r = stepScubaState(r.state, { submerged: true, entitled: false, mode: 'canoe' }, t);
  assert.equal(r.state.airLeft, 1);

  t += 1000;
  r = stepScubaState(r.state, { submerged: true, entitled: false, mode: 'menu' }, t);
  assert.equal(r.state.airLeft, 0);
  assert.equal(r.drowning, true);

  // Equipping scuba_kit mid-dive WITHOUT surfacing does NOT grant free air!
  t += 2000;
  r = stepScubaState(r.state, { submerged: true, entitled: true, mode: 'free_swim' }, t);
  assert.equal(r.state.airLeft, 0);
  assert.equal(r.damage, 20);
  assert.equal(r.state.totalDrain, 20);

  // Premature respawn (< 100 HP drained) is ignored
  t += 1000;
  r = stepScubaState(r.state, { submerged: true, entitled: true, mode: 'free_swim', respawn: true }, t);
  assert.equal(r.refilled, false);
  assert.equal(r.state.airLeft, 0);
  assert.equal(r.state.totalDrain, 30);

  // After lethal drain (>= 100 HP), respawn resets cleanly to surfaced full air
  t += 7000;
  r = stepScubaState(r.state, { submerged: true, entitled: true, mode: 'free_swim' }, t);
  assert.equal(r.state.totalDrain, 100);
  t += 500;
  r = stepScubaState(r.state, { submerged: false, entitled: true, mode: 'surface', respawn: true }, t);
  assert.equal(r.refilled, true);
  assert.equal(r.state.airLeft, 120);
  assert.equal(r.state.totalDrain, 0);
});

test('Anti-exploit: unequipping scuba_kit mid-dive clamps remaining air down to 10s immediately', () => {
  let t = 4_000_000;
  let r = stepScubaState(null, { submerged: true, entitled: true, mode: 'free_swim' }, t);
  t += 10_000;
  r = stepScubaState(r.state, { submerged: true, entitled: true, mode: 'free_swim' }, t);
  assert.equal(r.state.airLeft, 110);

  t += 2000;
  r = stepScubaState(r.state, { submerged: true, entitled: false, mode: 'free_swim' }, t);
  assert.equal(r.state.maxAir, 10);
  assert.equal(r.state.airLeft, 8);
});

test('scubaAction handler enforces auth, ignores forged client kit flags, and fails soft with 503 if migration pending', async () => {
  const json = (status, body) => new Response(JSON.stringify(body), { status });

  // 1) Unauthenticated -> 401
  const r401 = await scubaAction({
    db: {},
    whoAmI: async () => null,
    ownedSet: async () => new Set(),
    getGear: async () => null,
    json,
  }, 'scuba_state', {});
  assert.equal(r401.status, 401);

  // 2) Bad submerged param -> 400
  const r400 = await scubaAction({
    db: {},
    whoAmI: async () => ({ pid: 'dev:0123456789abcdef01234567', raw: 'dev:0123456789abcdef01234567', owner: false, wallet: null }),
    ownedSet: async () => new Set(),
    getGear: async () => ({ scuba: 'scuba_kit' }),
    json,
  }, 'scuba_tick', { submerged: 'yes' });
  assert.equal(r400.status, 400);

  // 3) Forged client entitled/hasKit flag is ignored; p_entitled is false when unowned
  let capturedRpc = null;
  const rForge = await scubaAction({
    db: {
      rpc: async (fn, args) => {
        capturedRpc = { fn, args };
        return { data: { ok: true, submerged: true, airLeft: 10, maxAir: 10, drowning: false, damage: 0, totalDrain: 0, entitled: args.p_entitled, config: SCUBA_CONFIG }, error: null };
      },
    },
    whoAmI: async () => ({ pid: 'dev:0123456789abcdef01234567', raw: 'dev:0123456789abcdef01234567', owner: false, wallet: null }),
    ownedSet: async () => new Set(['gear:outfit:privateer_admiral']), // owns coat, NOT scuba_kit
    getGear: async () => ({ scuba: 'scuba_kit' }),
    json,
  }, 'scuba_tick', { submerged: true, entitled: true, hasKit: true, mode: 'free_swim' });
  assert.equal(rForge.status, 200);
  assert.equal(capturedRpc.fn, 'pvp_scuba_tick');
  assert.equal(capturedRpc.args.p_entitled, false);

  // 4) Missing migration -> graceful 503 pending
  const r503 = await scubaAction({
    db: {
      rpc: async () => ({ data: null, error: { code: 'PGRST202', message: 'Could not find the function public.pvp_scuba_tick' } }),
    },
    whoAmI: async () => ({ pid: 'dev:0123456789abcdef01234567', raw: 'dev:0123456789abcdef01234567', owner: false, wallet: null }),
    ownedSet: async () => new Set(['gear:scuba:scuba_kit']),
    getGear: async () => ({ scuba: 'scuba_kit' }),
    json,
  }, 'scuba_tick', { submerged: true, mode: 'free_swim' });
  assert.equal(r503.status, 503);
  const b503 = await r503.json();
  assert.equal(b503.pending, true);
  assert.deepEqual(b503.config, SCUBA_CONFIG);
});

test('Additive SQL migration is strictly service_role-only, RLS-enabled, and touches zero existing tables', () => {
  assert.match(migSrc, /create table if not exists public.pvp_scuba_state/);
  assert.match(migSrc, /alter table public.pvp_scuba_state enable row level security;/);
  assert.match(migSrc, /revoke all on public.pvp_scuba_state from public, anon, authenticated;/);
  assert.match(migSrc, /grant select, insert, update, delete on public.pvp_scuba_state to service_role;/);
  assert.match(migSrc, /create or replace function public\.pvp_scuba_tick\(/);
  assert.match(migSrc, /security definer/);
  assert.match(migSrc, /set search_path = public/);
  assert.match(migSrc, /public\.pvp_main\(p_player\)/);
  assert.match(migSrc, /for update;/);
  assert.match(migSrc, /c_grace_no_kit\s+constant double precision := 10\.0;/);
  assert.match(migSrc, /c_kit_duration\s+constant double precision := 120\.0;/);
  assert.match(migSrc, /c_drain_per_sec\s+constant double precision := 10\.0;/);
  assert.match(migSrc, /c_surface_confirm\s+constant double precision := 1\.0;/);
  assert.doesNotMatch(migSrc, /alter table\s+public\.pvp_(owned|profiles|dev_profiles|purchases|players)/i);
  assert.doesNotMatch(migSrc, /create or replace function\s+public\.pvp_shop_buy/i);
});
