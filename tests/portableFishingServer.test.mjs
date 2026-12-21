// [gilly-portable-fishing] Node test suite verifying Fishing Pole SKU (1,500 Booty),
// backward compatibility with live collectionAuthority.js, shop_equip / shop_buy flows,
// and portable fishing backend contract invariants.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectionFromCatalog } from '../js/collectionAuthority.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const libSrc = fs.readFileSync(path.join(ROOT, 'supabase/functions/pvp/lib.ts'), 'utf8');
const fishingSrc = fs.readFileSync(path.join(ROOT, 'supabase/functions/pvp/fishing.ts'), 'utf8');
const invSrc = fs.readFileSync(path.join(ROOT, 'supabase/functions/pvp/inventory.ts'), 'utf8');
const idxSrc = fs.readFileSync(path.join(ROOT, 'supabase/functions/pvp/index.ts'), 'utf8');

// Simulate the server shop_buy + shop_equip + identity switch state machine
function makeShopSim() {
  const balances = new Map([['playerA', 2000], ['playerB', 800]]);
  const owned = new Map([['playerA', new Set(['gear:scuba:scuba_kit', 'gear:outfit:privateer_admiral'])], ['playerB', new Set()]]);
  const gear = new Map([
    ['playerA', { rod: 'none', scuba: 'scuba_kit', outfit: 'privateer_admiral' }],
    ['playerB', { rod: 'none', scuba: 'none', outfit: 'shirtless' }],
  ]);
  const revs = new Map([['playerA', 1], ['playerB', 1]]);
  const reqs = new Map();
  const prices = { 'gear:rod:fishing_pole': 1500, 'gear:scuba:scuba_kit': 3500 };

  return {
    buy(pid, item, req, clientRev) {
      if (!(item in prices)) return { status: 400, error: 'not for sale' };
      if (clientRev !== undefined && clientRev < revs.get(pid)) return { status: 409, error: 'stale state' };
      if (reqs.has(req)) return { status: 200, ok: true, retry: true, gold: balances.get(pid), rev: revs.get(pid) };
      if (owned.get(pid).has(item)) return { status: 409, error: 'already owned', gold: balances.get(pid) };
      const price = prices[item];
      if (balances.get(pid) < price) return { status: 402, error: 'not enough Booty', gold: balances.get(pid) };
      balances.set(pid, balances.get(pid) - price);
      owned.get(pid).add(item);
      revs.set(pid, revs.get(pid) + 1);
      reqs.set(req, true);
      return { status: 200, ok: true, item, price, gold: balances.get(pid), rev: revs.get(pid), retry: false };
    },
    equip(pid, slot, id) {
      if (slot !== 'rod' || !['none', 'fishing_pole'].includes(id)) return { status: 400, error: 'unknown item' };
      if (id !== 'none' && !owned.get(pid).has(`gear:${slot}:${id}`)) return { status: 403, error: 'not owned' };
      gear.get(pid)[slot] = id;
      return { status: 200, ok: true, equipped: { gear: { ...gear.get(pid) } } };
    },
    state(pid) {
      return { gold: balances.get(pid), rev: revs.get(pid), owned: [...owned.get(pid)], gear: { ...gear.get(pid) } };
    },
  };
}

test('Server source exposes gear:rod:fishing_pole at 1,500 Booty, captain-only rod slot, and shop_equip action', () => {
  assert.match(fishingSrc, /FISHING_POLE_SKU\s*=\s*"gear:rod:fishing_pole"/);
  assert.match(fishingSrc, /FISHING_POLE_PRICE\s*=\s*1500/);
  assert.match(libSrc, /"gear:rod:fishing_pole":\s*\{\s*price:\s*FISHING_POLE_PRICE\s*\}/);
  assert.match(libSrc, /rod:\s*\["none",\s*"fishing_pole"\]/);
  assert.doesNotMatch(libSrc, /crewrod\s*:/);
  assert.match(libSrc, /collections:\s*\{\s*privateers:\s*true,\s*scuba:\s*true,\s*fishing_pole:\s*true\s*\}/);
  assert.match(libSrc, /portableFishing:\s*PORTABLE_FISHING_CONFIG/);
  assert.match(idxSrc, /case\s+"shop_equip":/);
  assert.match(invSrc, /parseFishingMode/);
  assert.match(invSrc, /hasFishingPoleEntitlement/);
  assert.match(invSrc, /validatePortableCast/);
  assert.match(invSrc, /pvp_scuba_state/);
});

test('pvp_owned_item_check regex accepts gear:rod:fishing_pole', () => {
  const re = /^(skin:[a-z0-9_]{2,24}|gear:[a-z]{2,10}:[a-z0-9_]{2,24})$/;
  assert.equal(re.test('gear:rod:fishing_pole'), true);
});

test('Catalog v2 with fishing_pole + portableFishing remains 100% backward-compatible with live collectionAuthority.js', () => {
  const catalog = {
    version: 2,
    tag: 'privateers-scuba-v1',
    collections: { privateers: true, scuba: true, fishing_pole: true },
    items: {
      'gear:outfit:privateer_admiral': { price: 2500 },
      'gear:outfit:privateer_jade': { price: 1500 },
      'gear:outfit:privateer_cinder': { price: 1800 },
      'gear:outfit:privateer_pearl': { price: 2200 },
      'gear:hat:privateer_bicorne': { price: 1400 },
      'gear:hat:privateer_cavalier': { price: 1800 },
      'gear:hat:privateer_skull': { price: 2200 },
      'gear:hat:privateer_headdress': { price: 2500 },
      'gear:trim:privateer_belt': { price: 600 },
      'gear:trim:privateer_chain': { price: 1200 },
      'gear:trim:privateer_sash': { price: 800 },
      'gear:scuba:scuba_kit': { price: 3500 },
      'gear:rod:fishing_pole': { price: 1500 },
    },
    slots: {
      trim: ['none', 'privateer_belt', 'privateer_chain', 'privateer_sash'],
      crewtrim: ['none', 'privateer_belt', 'privateer_chain', 'privateer_sash'],
      scuba: ['none', 'scuba_kit'],
      rod: ['none', 'fishing_pole'],
    },
    portableFishing: { version: 1, sku: 'gear:rod:fishing_pole', price: 1500, modes: ['dock', 'pole'] },
  };
  const parsed = collectionFromCatalog(
    catalog,
    { outfit: 'privateer_admiral', scuba: 'scuba_kit', rod: 'fishing_pole' },
    ['outfit:privateer_admiral', 'scuba:scuba_kit', 'rod:fishing_pole'],
    false,
  );
  assert.ok(parsed, 'collectionFromCatalog must still accept catalog v2 with fishing_pole enabled');
  assert.equal(parsed.items.length, 12);
  assert.equal(parsed.equipped.outfit, 'privateer_admiral');
  assert.equal(parsed.equipped.scuba, 'scuba_kit');
});

test('Shop purchase lifecycle: unavailable SKU, stale state, insufficient Booty, 1,500 purchase, duplicate, equip/unequip, identity switch', () => {
  const sim = makeShopSim();

  // Unavailable SKU
  assert.equal(sim.buy('playerA', 'gear:rod:mythic_pole', 'req_bad_0000000001').status, 400);

  // Stale state
  assert.equal(sim.buy('playerA', 'gear:rod:fishing_pole', 'req_stale_00000001', 0).status, 409);

  // Insufficient Booty (playerB has 800 < 1,500)
  const poor = sim.buy('playerB', 'gear:rod:fishing_pole', 'req_poor_000000001');
  assert.equal(poor.status, 402);
  assert.equal(poor.error, 'not enough Booty');
  assert.equal(sim.state('playerB').gold, 800);

  // Unowned equip rejected
  assert.equal(sim.equip('playerA', 'rod', 'fishing_pole').status, 403);

  // Successful 1,500 Booty purchase
  const ok = sim.buy('playerA', 'gear:rod:fishing_pole', 'req_buy_0000000001');
  assert.equal(ok.status, 200);
  assert.equal(ok.price, 1500);
  assert.equal(ok.gold, 500);

  // Idempotent retry does not double-charge
  const retry = sim.buy('playerA', 'gear:rod:fishing_pole', 'req_buy_0000000001');
  assert.equal(retry.status, 200);
  assert.equal(retry.retry, true);
  assert.equal(retry.gold, 500);

  // Duplicate purchase with fresh req rejected
  const dup = sim.buy('playerA', 'gear:rod:fishing_pole', 'req_dup_0000000002');
  assert.equal(dup.status, 409);
  assert.equal(sim.state('playerA').gold, 500);

  // Equip & unequip rod
  assert.equal(sim.equip('playerA', 'rod', 'fishing_pole').equipped.gear.rod, 'fishing_pole');
  assert.equal(sim.equip('playerA', 'rod', 'none').equipped.gear.rod, 'none');

  // Identity switch: playerB still cannot equip playerA's pole
  assert.equal(sim.equip('playerB', 'rod', 'fishing_pole').status, 403);

  // Unrelated Privateers & Scuba remain intact
  assert.equal(sim.state('playerA').gear.scuba, 'scuba_kit');
  assert.equal(sim.state('playerA').gear.outfit, 'privateer_admiral');
});
