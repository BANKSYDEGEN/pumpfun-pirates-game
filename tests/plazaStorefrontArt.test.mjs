import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { M } from '../js/island/kit.js';
// The neighbouring Village uses the actual Kit and is unrelated to this two-store mock.
globalThis.location = new URL('http://localhost/?village=0&tradehalls=0');
const { buildPlazaV2, FACADE_LZ, FISH_MARKET, MARKET_DOOR } = await import('../js/island/plazaTown.js');
delete globalThis.location;

function probe(low) {
  const calls = [], boxes = [];
  let rootX = 0, rootZ = 0;
  const noop = () => {};
  buildPlazaV2({
    k: { detail: (_n,fn) => fn(), at: (m, fn) => fn(), add: g => g.dispose() },
    W: (_, g, color, mat, m) => {
      if (!g.isBufferGeometry) return;
      const p = m ? new THREE.Vector3().setFromMatrixPosition(m) : new THREE.Vector3();
      if (rootX === FISH_MARKET.lx || rootX === MARKET_DOOR.lx) {
        const pos = g.getAttribute('position'), n = g.getAttribute('normal');
        calls.push({ x: rootX + p.x, y: p.y, z: rootZ + p.z, color, mat,
          tri: (g.index?.count ?? pos.count) / 3, normal: n && n.getY(0) });
      }
      g.dispose();
    },
    box: (...v) => new THREE.BoxGeometry(...v), cyl: (...v) => new THREE.CylinderGeometry(...v),
    M, at: (x, z, y, fn) => { rootX = x; rootZ = z; fn(); }, T: (x, z) => [x, z],
    addBox: (x, z, w, d) => boxes.push({x,z,w,d}), addCirc: noop, barrel: noop, crate: noop,
    sacks: noop, torchPost: noop, stall: noop, F: () => 0, A: {}, low, yaw0: 0, deckY: 0,
    C: { SHUTTER: [0,0,0,0], ROOFS: [0,0,0,0] },
  });
  return { calls, boxes };
}

for (const low of [false, true]) test(`legacy waterfront façades keep original door lanes and use bounded existing geometry (Low=${low})`, () => {
  const { calls, boxes } = probe(low);
  const fishGlass = calls.filter(o => o.mat === 0 && o.tri === 2 && Math.abs(o.z - FACADE_LZ - .124) < 1e-4);
  assert.equal(fishGlass.length, 48, '12 existing Fish Market windows now show 4 tinted panes each');
  assert.ok(fishGlass.every(o => Math.abs(o.x - FISH_MARKET.lx) > 2.2));
  assert.equal(new Set(fishGlass.map(o => o.color)).size, 8);
  const roof = calls.find(o => o.color === 0x626c71);
  assert.equal(roof?.tri, 6, 'Marketplace roof remains one simple shell');
  assert.equal(roof?.mat, 29, 'reuse roof tile layer');
  assert.ok(roof?.normal > 0.9, 'exterior roof faces upward');
  assert.ok(calls.some(o => o.x === FISH_MARKET.lx && o.color === 0x9ba8a1 && o.y === .02));
  for (const x of [MARKET_DOOR.lx, FISH_MARKET.lx]) {
    for (let z = FACADE_LZ + 1; z > FACADE_LZ - 5; z -= .2)
      assert.ok(!boxes.some(b => Math.abs(b.x - x) < b.w / 2 + .42 && Math.abs(b.z - z) < b.d / 2 + .42), `clear door at ${x},${z}`);
  }
});
