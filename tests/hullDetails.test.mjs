import test from 'node:test';
import assert from 'node:assert/strict';
import { hullCarvings, plankSection, shellX } from '../js/hullDetails.js';

test('the raised plank lips align with the painted rows and share a centered keel', () => {
  for (const w of [0.06, 2.7, 4.7]) {
    const half = [[w * 0.92, 3, -4], [w, 2, -4], [w * 0.85, 0, -4], [0, -2, -4]];
    const arc = [0];
    for (let j = 1; j < half.length; j++) {
      arc.push(arc[j-1] + Math.hypot(half[j][0] - half[j-1][0], half[j][1] - half[j-1][1]));
    }
    const { ring, v } = plankSection(half, arc);
    const keel = (ring.length - 1) / 2;
    assert.deepEqual(ring[0], half[0]);
    assert.deepEqual(ring[keel], half.at(-1));
    assert.equal(v[0], 1);
    assert.equal(v[keel], 0);
    for (const row of [1, 3, 5, 6, 7, 9, 11]) assert.ok(v.includes(1 - row / 20));
    for (let i = 0; i < keel; i++) {
      const [x, y, z] = ring[i];
      assert.deepEqual(ring.at(-1 - i), [-x, y, z]);
      assert.equal(v.at(-1 - i), v[i]);
      assert.ok(v[i] > v[i+1] && y > ring[i+1][1]);
    }
  }
});

const K = { dark: {}, gold: {}, winArt: {} };
for (const lite of [false, true]) {
  test(`gallery and bow relief stay outside the gun row, face outwards and reuse three materials, lite=${lite}`, () => {
    for (const [len, beam, stretch] of [[17, 5.4, 1], [24.5, 9.4, 2.5]]) {
      const start = -(1 + 0.47 * (stretch - 1)) * len / 2;
      const zAt = t => start + len * (t + (stretch - 1) * Math.max(0, Math.min(0.47, t - 0.25)));
      const tAt = z => z < zAt(0.25) ? (z - start) / len : z < zAt(0.72)
        ? 0.25 + (z - zAt(0.25)) / (len * stretch) : 0.72 + (z - zAt(0.72)) / len;
      const top = t => 1.8 + t*t, wallX = (t, y) => beam / 2 * (1 - t*t) - 0.06 * (y - top(t));
      const parts = hullCarvings(K, { zAt, tAt, top, wallX, tw: () => beam * 0.38, Q: 4.3, tB: 0.37, lite });
      assert.deepEqual(new Set(parts.keys()), new Set(Object.values(K)));
      let triangles = 0;
      for (const { pos, uv, idx } of parts.values()) {
        assert.ok(pos.every(Number.isFinite) && uv.every(Number.isFinite));
        assert.equal(pos.length / 3, uv.length / 2);
        triangles += idx.length / 3;
        for (let i = 0; i < idx.length; i += 3) {
          const [a, b, c] = idx.slice(i, i+3).map(j => j*3);
          const [x, y, z] = pos.slice(a, a+3);
          const nx = (pos[b+1]-y)*(pos[c+2]-z) - (pos[b+2]-z)*(pos[c+1]-y);
          const nz = (pos[b]-x)*(pos[c+1]-y) - (pos[b+1]-y)*(pos[c]-x);
          if (z < start) assert.ok(nz < 0);
          else {
            assert.ok(nx * x > 0);
            assert.ok(tAt(z) < 0.35 || tAt(z) > 0.84);
            assert.ok(Math.abs(x) > wallX(tAt(z), y));
          }
        }
      }
      assert.ok(triangles <= (lite ? 340 : 1400));
    }
  });
}

test('hull trim and diamond seats track the planking from the rim to the keel', () => {
  const shape = { top: t => 2 + t, keel: t => t - 1, halfW: t => 4 - 3 * t };
  for (const t of [0, 0.35, 0.75, 1]) {
    const w = shape.halfW(t);
    assert.equal(shellX(shape, t, -0.5), shellX(shape, t, 0));
    assert.equal(shellX(shape, t, 0), 0.92 * w);
    const mid = shellX(shape, t, 3 * Math.pow(0.5, 1.1));
    assert.ok(Math.abs(mid - w * Math.pow(0.75, 0.21) * 0.99) < 1e-10);
    assert.equal(shellX(shape, t, 3), 0);
    assert.equal(shellX(shape, t, 5), 0);
  }
});
