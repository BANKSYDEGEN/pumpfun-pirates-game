import test from 'node:test';
import assert from 'node:assert/strict';
import * as BA from '../js/broadsideAim.js';
import { readFileSync } from 'node:fs';
const G = 20;
function sim(p, v, T) { let x = p.x, y = p.y, z = p.z, vy = v.y; for (let t = 0; t < 6; t += 1 / 120) { vy -= G / 120; x += v.x / 120; y += vy / 120; z += v.z / 120; if (y < 0) break; if (Math.hypot(x - T.x, z - T.z) < 6 && y < 6) return true; } return false; }
test('v651: one volley = one arc; every gun parallel, same speed and elevation; lands on the led target', () => {
  for (const yaw of [0, 0.7, 1.9, -2.4, 3.1]) for (const side of [1, -1]) for (const off of [-0.6, 0, 0.5]) {
    const dir = { x: Math.cos(yaw) * side, z: -Math.sin(yaw) * side }, fw = { x: Math.sin(yaw), z: Math.cos(yaw) };
    const a = Math.atan2(dir.x, dir.z) + off, T = { x: Math.sin(a) * 60, z: Math.cos(a) * 60, yaw: yaw + 1, speed: 7, deckY: 3, depth: 3 };
    assert.ok(BA.inCone(dir, T.x, T.z, BA.ORIG.cone));
    const lp = BA.leadPoint(0, 0, T, 1), v = BA.origVolley(0, 0, 2.5, dir, lp.x, lp.z, BA.hullAimY(T));
    assert.ok(v, 'locked');
    const hd = Math.atan2(v.x, v.z), want = Math.atan2(lp.x, lp.z);
    assert.ok(Math.abs(Math.atan2(Math.sin(hd - want), Math.cos(hd - want))) < 1e-9, 'heading at the led target');
    assert.ok(v.x * dir.x + v.z * dir.z > 0, 'out of the side being fired');
    assert.ok(Math.abs(Math.hypot(v.x, v.z) - 42) < 1e-9);
    // guns spaced along the keel all fire the same v -> parallel, and the middle one hits a stationary target at the aim point
    for (const k of [-8, 0, 8]) { const p = { x: fw.x * k + dir.x * 2, y: 2.5, z: fw.z * k + dir.z * 2 }; assert.ok(sim(p, v, { x: lp.x + fw.x * k + dir.x * 2, z: lp.z + fw.z * k + dir.z * 2 })); }
  }
});
test('v651: plain broadside is also one arc, straight out of the side', () => {
  const dir = { x: 0.6, z: -0.8 }, v = BA.plainVolley(dir, { x: 3, z: 2 }, 45);
  assert.ok(Math.abs((v.x - 3) * dir.z - (v.z - 2) * dir.x) < 1e-9);
});
test('v651: main.js has no per-gun fan / jitter / homing in fire()', () => {
  const m = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const f = m.slice(m.indexOf('function fire('), m.indexOf('function playerFire('));
  assert.ok(!/rnd\(-1, 1\)|rnd\(-0\.6, 0\.6\)|fan|playerIntercept/.test(f));
  assert.match(f, /home = null/);
});
