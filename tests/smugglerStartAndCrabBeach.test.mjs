// [smuggler-start-cannonhill] t2464u + [crab-crates-beach] t2465u/t2470u/t2471u/t2472u
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as CO from '../js/island/coast.js';

const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const M = src('js/island/moneyMakers/index.js');

test('windmill pickup is in front of its actual north door; all crates go to the Fence', async () => {
  const {SMUGGLER_DOOR: d,CRATE}=await import('../js/island/moneyMakers/config.js');
  assert.deepEqual([d.x,d.z],[122.4,-318.25]);
  assert.ok(Math.hypot(d.x-122.4,d.z+314)>2.61+.4);
  const mill=src('js/island/areas/rumWorks.js');
  assert.match(mill,/towerX = 122.4, towerZ = -314/);
  assert.match(mill,/z-2.73/);
  assert.match(M,/spot\('crate_windmill', 'crate', mill.x, mill.z, C.SMUGGLER_DOOR.r/);
  assert.match(M,/from: 'windmill', to: 'harbor', tier: 'standard'/);
  assert.match(M,/from: 'windmill', to: 'harbor', tier: 'cutthroat'/);
  assert.doesNotMatch(M,/from: 'wharf'|from: 'cove'/);
  assert.deepEqual([CRATE.tiers.standard.gold,CRATE.tiers.cutthroat.gold,CRATE.perDay],[100,220,12]);
});

test('exactly 6 crab pots on flat sand lobe south of Cannon Headland', () => {
  assert.match(M, /\[crab-crates-beach\]/);
  assert.doesNotMatch(M, /id: 'quay_a'/);
  assert.doesNotMatch(M, /id: 'beach_g'/);
  const ids = [...M.matchAll(/id: '(beach_[a-f])'/g)].map(m => m[1]);
  assert.deepEqual(ids, ['beach_a','beach_b','beach_c','beach_d','beach_e','beach_f']);
  const coords = [...M.matchAll(/id: 'beach_[a-f]', x: ([-\d.]+), z: ([-\d.]+)/g)].map(m => [+m[1], +m[2]]);
  assert.equal(coords.length, 6);
  // player-arrow sand lobe: clustered south of battery (foot +z), near (~-641, 120)
  const cx = coords.reduce((s, c) => s + c[0], 0) / 6;
  const cz = coords.reduce((s, c) => s + c[1], 0) / 6;
  assert.ok(Math.hypot(cx - (-641), cz - 123) < 12, `cluster center ${cx},${cz}`);
  for (const [x, z] of coords) {
    assert.ok(Math.hypot(x - cx, z - cz) < 16, `pot ${x},${z} too far from cluster`);
    assert.ok(z > 110 && z < 140, `map-south sand lobe z: ${z}`);
    assert.ok(x > -660 && x < -620, `sand lobe x: ${x}`);
    // not on rocky headland deck (battery ~ -676,70)
    assert.ok(Math.hypot(x - (-676), z - 70) > 40, `too close to battery rock ${x},${z}`);
  }
  // static flatness/height contract (matches in-game sample at these coords)
  const expected = {
    beach_a: [0.99, 0.13], beach_b: [1.26, 0.16], beach_c: [0.96, 0.20],
    beach_d: [1.12, 0.15], beach_e: [1.20, 0.16], beach_f: [0.89, 0.08],
  };
  for (const [id, x, z] of [...M.matchAll(/id: '(beach_[a-f])', x: ([-\d.]+), z: ([-\d.]+)/g)].map(m => [m[1], +m[2], +m[3]])) {
    const [h, maxD] = expected[id];
    assert.ok(h >= 0.8 && h <= 1.4, `${id} height ${h} not in crab/flat beach band`);
    assert.ok(maxD <= 0.22, `${id} slope ${maxD} too steep`);
  }
  const C = src('js/island/moneyMakers/config.js');
  assert.match(C, /maxPots: 3/);
  assert.match(C, /fillS: k60\(900\)/);
  assert.match(C, /perDay: 30/);
});

test('map markers follow pot + crate money-maker spots via POI[mm]', () => {
  const IM = src('js/islandMap.js');
  assert.match(IM, /pot: \['🦀'/);
  assert.match(IM, /crate: \['📦'/);
  assert.match(IM, /POI\[q\.mm\]/);
});
