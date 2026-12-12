// [casino2] dead man's dice on the 3D tub: the throw path ends at rest on its spot, the dice settle with the server's faces up,
// chips go on the box you bet, the result waits for the dice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
let M = null; try { M = await import('../js/island/table3d.js'); } catch { M = null; }
let THREE = null; try { THREE = await import('three'); } catch { THREE = null; }

test('the throw ends exactly at rest on its spot and never sinks into the felt', { skip: !M }, () => {
  const from = [0.2, 1.1, 0.75], wall = [0, 0, -0.56], to = [-0.2, 0, -0.08];
  const end = M.dicePath(1, from, wall, to, 0.662, 0.12); assert.ok(Math.abs(end[0] - to[0]) < 1e-9 && Math.abs(end[2] - to[2]) < 1e-9 && Math.abs(end[1] - 0.722) < 1e-9);
  let prev = null; for (let t = 0; t <= 1.0001; t += 0.01) { const p = M.dicePath(Math.min(1, t), from, wall, to, 0.662, 0.12); assert.ok(p[1] >= 0.722 - 1e-9, 't=' + t);
    if (prev) assert.ok(Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]) < 0.06, 'smooth at ' + t); prev = p; }
});
test('every final orientation shows the server face up (any yaw)', { skip: !M || !THREE }, () => {
  const N = { 3: [1, 0, 0], 4: [-1, 0, 0], 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1] };
  for (let v = 1; v <= 6; v++) for (const yaw of [0, 0.7, 2.1]) { const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiply(M.dieBase(v));
    assert.ok(new THREE.Vector3(...N[v]).applyQuaternion(q).y > 0.999, v + '@' + yaw); }
});
test('chips go on the box you bet; the result waits for the dice', { skip: !M }, () => {
  for (const k of ['under7', 'seven', 'over7', 'doubles']) assert.ok(M.DICE_SPOT[k]);
  assert.ok(M.DICE_SPOT.under7[0] < M.DICE_SPOT.seven[0] && M.DICE_SPOT.seven[0] < M.DICE_SPOT.over7[0]);
  const ui = src('js/casino/ui.js'), b = ui.slice(ui.indexOf('async function dcRoll'), ui.indexOf('// ---- TREASURE SLOTS'));
  assert.ok(b.indexOf('await settled()') < b.indexOf('result(t, k)') && b.indexOf('await settled()') < b.indexOf("q('sum'"));
  assert.match(b, /chipsBack\(T\); release\(\)/);
});
