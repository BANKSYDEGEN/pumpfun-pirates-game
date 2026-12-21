import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  collectionFromCatalog,
  serverCollectionGear,
  adoptCollection,
  confirmedCollection,
  confirmedScuba,
  confirmedRod,
  collectionEligible,
  sanitizeCollectionGear,
} from '../js/collectionAuthority.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const indexTs = fs.readFileSync(
  path.resolve(__dirname, '../supabase/functions/pvp/index.ts'),
  'utf8',
);

const LIVE_CATALOG = {
  version: 2,
  tag: 'privateers-scuba-v1',
  collections: { privateers: true, scuba: true, fishing_pole: true },
  slots: {
    trim: ['none', 'privateer_belt', 'privateer_chain', 'privateer_sash'],
    crewtrim: ['none', 'privateer_belt', 'privateer_chain', 'privateer_sash'],
    scuba: ['none', 'scuba_kit'],
    rod: ['none', 'fishing_pole'],
  },
  portableFishing: {
    version: 1,
    sku: 'gear:rod:fishing_pole',
    slot: 'rod',
    price: 1500,
    modes: ['dock', 'pole'],
    allowedZones: ['ocean', 'shoreline', 'lagoon', 'lake', 'river', 'cove', 'ship_deck', 'canoe'],
    allowedPlatforms: ['shore', 'dock', 'ship_deck', 'canoe'],
    maxCastRangeM: 18,
    minCastRangeM: 1.5,
    maxPlatformSpeedMps: 0.35,
    maxElevationAboveWaterM: 14,
    minElevationAboveWaterM: -0.35,
    ticketMinMs: 1200,
    ticketTtlMs: 30000,
    requiresOwnedAndEquipped: true,
    dockBorrowedRodUnchanged: true,
  },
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
};

function takeShop(j, ownerGear = null) {
  const gr = j.owned?.gear || [];
  const serverCatalog = 'catalog' in j ? j.catalog : null;
  const serverOwner = j.owner === true;
  const echo = serverCollectionGear(j);
  const serverGear = echo ? { ...echo } : serverOwner && ownerGear ? { ...ownerGear } : null;
  return adoptCollection(collectionFromCatalog(serverCatalog, serverGear, gr, serverOwner), gr, serverOwner);
}

test('owner shop_state without equipped allows live collectionAuthority to confirm owner outfits, scuba, and rod', () => {
  const ownerGear = {
    outfit: 'privateer_admiral',
    hat: 'privateer_bicorne',
    trim: 'privateer_belt',
    scuba: 'scuba_kit',
    rod: 'fishing_pole',
    crewoutfit: 'privateer_jade',
    crewhat: 'privateer_skull',
    crewtrim: 'privateer_sash',
  };
  const reply = { ok: true, owner: true, owned: { skins: ['classic'], gear: [] }, catalog: LIVE_CATALOG };
  assert.equal(serverCollectionGear(reply), null);

  const adopted = takeShop(reply, ownerGear);
  assert.ok(adopted);
  const c = confirmedCollection();
  assert.equal(c.equipped.outfit, 'privateer_admiral');
  assert.equal(c.equipped.hat, 'privateer_bicorne');
  assert.equal(c.equipped.trim, 'privateer_belt');
  assert.equal(c.equipped.scuba, 'scuba_kit');
  assert.equal(c.equipped.rod, 'fishing_pole');
  assert.equal(c.equipped.crewoutfit, 'privateer_jade');
  assert.equal(c.equipped.crewhat, 'privateer_skull');
  assert.equal(c.equipped.crewtrim, 'privateer_sash');
  assert.equal(confirmedScuba(), true);
  assert.equal(confirmedRod(), true);
  assert.deepEqual(sanitizeCollectionGear(ownerGear), ownerGear);
});

test('non-owner shop_state with echoed equipped.gear confirms owned Privateers, Scuba, and Fishing Pole', () => {
  const reply = {
    ok: true,
    owner: false,
    owned: {
      skins: ['classic'],
      gear: ['outfit:privateer_pearl', 'hat:privateer_headdress', 'trim:privateer_chain', 'scuba:scuba_kit', 'rod:fishing_pole'],
    },
    catalog: LIVE_CATALOG,
    equipped: {
      gear: {
        outfit: 'privateer_pearl',
        hat: 'privateer_headdress',
        trim: 'privateer_chain',
        scuba: 'scuba_kit',
        rod: 'fishing_pole',
        crewoutfit: 'privateer_pearl',
        crewhat: 'privateer_headdress',
        crewtrim: 'privateer_chain',
      },
    },
  };
  const adopted = takeShop(reply, null);
  assert.ok(adopted);
  assert.equal(adopted.collection.equipped.outfit, 'privateer_pearl');
  assert.equal(adopted.collection.equipped.scuba, 'scuba_kit');
  assert.equal(adopted.collection.equipped.rod, 'fishing_pole');
  assert.equal(confirmedScuba(), true);
  assert.equal(confirmedRod(), true);
  assert.equal(collectionEligible(adopted, 'outfit', 'privateer_pearl'), true);
  assert.equal(collectionEligible(adopted, 'outfit', 'privateer_admiral'), false);
});

test('supabase/functions/pvp/index.ts guards owner shop_state gear and owner wallet save/load', () => {
  assert.match(
    indexTs,
    /case "shop_state":[\s\S]*?if \(who\.owner\) \{[\s\S]*?b\.profile && typeof b\.profile === "object" \? cleanProfile\(b\.profile\)\.gear : undefined/,
  );
  assert.match(
    indexTs,
    /case "save":[\s\S]*?const whoS = await whoAmI\(b\), isOwnerS = whoS\?\.owner === true;[\s\S]*?fitEquipped\(next, ownW, isOwnerS\)/,
  );
  assert.match(
    indexTs,
    /case "load":[\s\S]*?const whoL = await whoAmI\(b\), isOwnerL = whoL\?\.owner === true;[\s\S]*?boostsFor\(lp\.gear, ownedOfProfile\(lp\), isOwnerL\)/,
  );
});
