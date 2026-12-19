import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./helpers/threeLoader.mjs', import.meta.url);
globalThis.location = { search: '?coast=1' };
const F = await import('../js/island/foot.js');
const CO = await import('../js/island/coast.js');
const { newBody, placeBody, stepBody } = await import('../js/onfoot/physics.js');
const { riverGeometry, mouthSink, mouthSea } = await import('../js/island/riverWater.js');
const { waveHeight } = await import('../js/ocean.js');

function riverPoints(minX, maxX) {
  const path = F.MAP_PATHS().river, out = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [x, z] = path[i], [a, b] = path[i + 1], n = Math.ceil(Math.hypot(a - x, b - z) / 0.185);
    for (let j = 0; j < n; j++) {
      const lx = x + (a - x) * j / n, lz = z + (b - z) * j / n;
      if (lx >= minX && lx <= maxX) out.push([lx, lz]);
    }
  }
  return out;
}

test('lake outlet tracks the actual ribbon without a height step or leaving swim in either direction', () => {
  const path = riverPoints(-158, -131), tags = new Set();
  for (const points of [path, [...path].reverse()]) {
    const body = newBody(), world = { ground: F.H, water: F.waterAt };
    placeBody(body, world, ...points[0]);
    let last = body.y;
    for (const [x, z] of points) {
      const ev = stepBody(body, world, x, z, 1 / 30, 5.55);
      tags.add(F.WATER_KIND.k);
      assert.equal(ev, null);
      assert.ok(body.swim && !body.air && !body.climb);
      assert.ok(Math.abs(body.y - last) < 0.04, 'no snap at the old lake mask or 4 m river cells');
      last = body.y;
    }
  }
  assert.deepEqual(tags, new Set(['lake', 'river']));
  for (const low of [false, true]) {
    const g = riverGeometry({ H: F.H, LAKE: F.LAKE, RIVERP: F.MAP_PATHS().river, low });
    const p = g.attributes.position, f = g.attributes.aFlow;
    let compared = 0;
    for (let i = 0; i < p.count; i++) {
      if (f.getZ(i) !== 0 || Math.abs(f.getY(i)) > 1e-6 || p.getX(i) < -153 || p.getX(i) > -112) continue;
      assert.ok(Math.abs(F.waterAt(p.getX(i), p.getZ(i)) - p.getY(i)) < 0.04, 'query follows drawn outlet elevation');
      compared++;
    }
    assert.ok(compared > 5);
    g.dispose();
  }
});

test('the shallow Harbor shelf admits the ocean swell before the river/sea classification changes', () => {
  for (const t of [0.2, 2, 5, 11, 22]) {
    let last = null, switches = 0, sawCrest = false;
    for (const [x, z] of riverPoints(467, 499)) {
      const s = F.waterAt(x, z), { k, h, mouth } = F.WATER_KIND;
      const sea = F.FOOT_SWIM.seaY + waveHeight(...CO.toHarbor(x, z), t);
      const water = k === 'sea' ? sea : mouth || mouthSea(h) > 0 ? Math.max(mouthSink(s, h), sea) : s;
      assert.ok(k === 'sea' || k === 'river');
      if (k === 'river') {
        assert.equal(h, 0, 'reproduces the road-height (zero) shore shelf in the Harbor layout');
        assert.equal(mouth, true, 'the mouth is recognized before water samples turn into sea');
        if (sea > s) { assert.equal(water, sea); sawCrest = true; }
      }
      // Water below the ground is dry, so only count the visible/walkable surface at a trough.
      const floor = Math.max(h, water);
      if (last && last.k !== k) {
        switches++;
        assert.ok(Math.abs(last.floor - floor) < 0.12);
      }
      last = { k, floor };
    }
    assert.equal(switches, 1);
    if (t === 2) assert.equal(sawCrest, true);
  }
});

test('lagoon and swim cove keep their original levels; dry terrain remains dry', () => {
  assert.equal(F.waterAt(F.LAKE.x, F.LAKE.z), F.LAKE.y + 0.05);
  assert.equal(F.WATER_KIND.k, 'lake');
  const C = CO.SWIM_COVE;
  assert.equal(F.waterAt(...CO.t2w(C.lx, C.lz + 4)), C.y);
  assert.equal(F.WATER_KIND.k, 'cove');
  assert.equal(F.waterAt(60, 70), null);
});
