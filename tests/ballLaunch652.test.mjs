import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const m = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
test('v652: launch guard wired into launchBall, null-muzzle safe, NaN/expired balls cleaned up', () => {
  const lb = m.slice(m.indexOf('function launchBall'), m.indexOf('function updateBalls'));
  assert.match(lb, /clearOfOwnHull\(b\)/);
  assert.match(lb, /if \(!o\) return false;/);
  assert.match(m, /done \|\| !\(b\.life > 0\) \|\| !Number\.isFinite\(p\.x \+ p\.y \+ p\.z\)/);
});
// numeric: replicate clearOfOwnHull math
function sideDir(yaw, side) { const sx = side === 'port' ? 1 : -1; return { x: Math.cos(yaw) * sx, z: -Math.sin(yaw) * sx }; }
function guard(o, side, p, v, beam = 7) {
  const dir = sideDir(o.yaw, side), halfBeam = beam / 2;
  const out = (p.x - o.x) * dir.x + (p.z - o.z) * dir.z, need = halfBeam + 0.9;
  if (out < need) { p.x += dir.x * (need - out); p.z += dir.z * (need - out); }
  const hs = Math.hypot(v.x, v.z), vo = v.x * dir.x + v.z * dir.z;
  if (!Number.isFinite(hs) || hs < 1) { v.x = dir.x * 42; v.z = dir.z * 42; }
  else if (vo < hs * 0.25) { const sp = Math.max(hs, 30); v.x = dir.x * sp; v.z = dir.z * sp; }
  return { out: (p.x - o.x) * dir.x + (p.z - o.z) * dir.z, vo: v.x * dir.x + v.z * dir.z, dir };
}
test('v652: ball launched from a spot on the deck / centreline ends outside the hull and flies outward', () => {
  for (const yaw of [0, 0.9, -2.2, 3]) for (const side of ['port', 'star']) {
    const o = { x: 10, z: -4, yaw };
    for (const p of [{ x: 10, y: 3, z: -4 }, { x: 11, y: 3, z: -3 }, { x: 9, y: 3, z: -5 }]) {
      const fw = { x: Math.sin(yaw), z: Math.cos(yaw) };
      const r = guard(o, side, { ...p }, { x: -fw.x * 5, y: 4, z: -fw.z * 5 });
      assert.ok(r.out >= 3.5 + 0.9 - 1e-9, 'outside hull');
      assert.ok(r.vo > 0, 'outward');
    }
  }
});
test('v652: a muzzle already outside the hull is not moved; a good outward velocity is unchanged', () => {
  const o = { x: 0, z: 0, yaw: 0.5 }, dir = sideDir(0.5, 'port');
  const p = { x: dir.x * 5.2, y: 2.6, z: dir.z * 5.2 }, v = { x: dir.x * 40 + 3, y: 8, z: dir.z * 40 };
  const p0 = { ...p }, v0 = { ...v };
  guard(o, 'port', p, v);
  assert.deepEqual(p, p0); assert.deepEqual(v, v0);
});
