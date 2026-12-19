import test from 'node:test';
import assert from 'node:assert/strict';
import { AREA_DECKS, H, MAP_PATHS, areaDeckAt } from '../js/island/foot.js';
import hillRound from '../js/island/areas/hillRound.js';

test('the paved high-bridge approach stays level enough to walk both ways', () => {
  assert.equal(AREA_DECKS.length, 0);
  let bridge;
  const noop = () => {};
  try {
    hillRound.register({ H, AREA_DECKS, addCirc: noop, addBox: noop, poi: noop, INTERACT: [],
      addHighBridge: b => { bridge = b; },
      addDeck: d => AREA_DECKS.push({ ...d, c: Math.cos(d.yaw), s: Math.sin(d.yaw) }),
    });
    const paths = MAP_PATHS().areas, path = paths.find(p => p.id === 'rb_plateau_path'), fish = paths.find(p => p.id === 'fish_approach');
    const falls = paths.find(p => p.id === 'wf_hill_trail'), skull = paths.find(p => p.id === 'skull_public_approach');
    assert.ok(path.pave && fish.pave);
    assert.deepEqual(path.pts.at(-1), fish.pts[0], 'the bridge path joins a single paved fishing lane');
    assert.deepEqual(fish.pts.at(-1), [-205, -62.5], 'the shared lane still reaches Gill dock');
    assert.deepEqual(falls.pts[0], [-266, -60]);
    assert.deepEqual(skull.pts.at(-1), [90,180]);
    assert.equal(skull.pave,false);
    const pts = [[bridge.bx, bridge.bz], ...path.pts, ...fish.pts.slice(1)];
    let last = areaDeckAt(...pts[0]);
    assert.ok(Number.isFinite(last), 'the landing begins on its actual deck');
    for (let k = 1; k < pts.length; k++) {
      const [x, z] = pts[k - 1], [nx, nz] = pts[k];
      const n = Math.ceil(Math.hypot(nx - x, nz - z) / 0.14);
      for (let i = 1; i <= n; i++) {
        const px = x + (nx - x) * i / n, pz = z + (nz - z) * i / n;
        const y = areaDeckAt(px, pz) ?? H(px, pz);
        assert.ok(Math.abs(y - last) < 0.22, `a step at ${px.toFixed(2)}, ${pz.toFixed(2)} rises or drops ${Math.abs(y - last).toFixed(2)} m`);
        last = y;
      }
    }
  } finally { AREA_DECKS.length = 0; }
});
