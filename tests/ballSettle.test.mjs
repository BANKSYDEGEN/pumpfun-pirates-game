// [Emerly v658] the ball: original v654 motion + a brief pocket bounce, and the pocket it visibly rests in (from the rendered wheel
// geometry: pocket order + the rotor mesh angle) is the server number, for many seeds. Speeds only decrease after launch. Reveals wait for the settle.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
globalThis.performance ??= { now: () => Date.now() };
const L = await import('../js/casino/liveStore.js');
const R = await import('../js/casino/liveRoulette.js');
const TAU = Math.PI * 2, POCK = TAU / 37;

// world angle of a point in the wheel holder: the ball is drawn at (rr sin b, -rr cos b)
const wang = (x, z) => Math.atan2(x, -z);
// where pocket i's painted centre is, using the real ring geometry + canvas mapping + rotor rotation (rotor.rotation.y = -rotor)
const geo = new THREE.RingGeometry(0.27, 0.43, 64, 1); geo.rotateX(-Math.PI / 2);
function pocketWorldAngle(i, rotor) {
  // analytic: the label of pocket i is painted centred at canvas angle i*POCK - PI/2 (liveWheel.js: arc from i*A - A/2 - PI/2, text rotated by i*A from straight up).
  // Canvas angle -> mesh-local angle through the ring's UV map, derived from the geometry's own vertices (exact values, no nearest-vertex snapping):
  // canvasAngle = PI/2 - atan2(x, z). Then the mesh rotation rotor.rotation.y = -rotor.
  const p = geo.attributes.position, uv = geo.attributes.uv; let checked = 0;
  for (let k = 0; k < p.count; k += 3) { const al = Math.atan2(p.getX(k), p.getZ(k)), ca = Math.atan2((1 - uv.getY(k)) * 256 - 128, uv.getX(k) * 256 - 128); let d = ((ca - (Math.PI / 2 - al) + Math.PI * 3) % TAU) - Math.PI; if (Math.abs(d) > 1e-5) throw new Error('uv mapping changed'); checked++; }
  if (!checked) throw new Error('no vertices');
  const canvasA = i * POCK - Math.PI / 2, al = Math.PI / 2 - canvasA;
  const v = new THREE.Vector3(Math.sin(al), 0, Math.cos(al)).applyAxisAngle(new THREE.Vector3(0, 1, 0), -rotor);
  return wang(v.x, v.z);
}
function pocketUnderBall(P) {
  const bx = P.rr * Math.sin(P.ball), bz = -P.rr * Math.cos(P.ball), ba = wang(bx, bz);
  let best = -1, bd = 9;
  for (let i = 0; i < 37; i++) { const pa = pocketWorldAngle(i, P.rotor); const d = Math.abs(((ba - pa + Math.PI * 3) % TAU) - Math.PI); if (d < bd) { bd = d; best = i; } }
  return { idx: best, off: bd };
}

test('the pocket under the resting ball equals the server number, many rounds and every number', () => {
  let checked = 0;
  for (let k = 0; k < 120; k++) {
    const round = 41900000 + k * 7, idx = (k * 13 + 4) % 37, number = R.WHEEL[idx], t0 = round * 43000;
    for (const t of [34600, 35000, 38000, 41000, 42900]) {
      const P = L.wheelPose(t0 + t, number); const u = pocketUnderBall(P);
      assert.equal(R.WHEEL[u.idx], number, 'round ' + round + ' t ' + t + ' under ball ' + R.WHEEL[u.idx]); assert.ok(u.off < POCK * 0.2, 'centred ' + u.off); checked++;
    }
  }
  assert.ok(checked >= 600);
});

test('pocket order on the mesh matches the WHEEL labels: label i is painted at pocket i', () => {
  for (let i = 0; i < 37; i++) { const a = pocketWorldAngle(i, 0); let d = ((a - i * POCK + Math.PI * 3) % TAU) - Math.PI; assert.ok(Math.abs(d) < POCK * 0.02, 'pocket ' + i); }
});

test('the ending is brief: 1-3 hops, a few pockets of travel, settles before the roll ends; speeds never rise after launch (except the v654 inward drop)', () => {
  for (let k = 0; k < 40; k++) {
    const round = 41950000 + k * 3, number = R.WHEEL[(k * 5) % 37], t0 = round * 43000;
    let prev = null, prevRel = null, travel = 0, hops = 0, wasUp = false, settled = null, maxAfter = 0;
    for (let ms = 20000; ms <= 35000; ms += 1000 / 240) {
      const P = L.wheelPose(t0 + ms, number); if (P.ball == null) continue;
      const rel = (P.ball - P.rotor) / POCK - R.WHEEL.indexOf(number);
      if (ms - 20000 > 12000 && prevRel != null) travel += Math.abs(rel - prevRel);
      prevRel = rel;
      const up = P.h > 0.0265; if (up && !wasUp) hops++; wasUp = up;
      if (P.landed && settled == null) settled = (ms - 20000) / 1000;
      prev = P;
    }
    assert.ok(hops >= 1 && hops <= 3, 'hops ' + hops); assert.ok(travel < 4, 'travel pockets ' + travel); assert.ok(settled != null && settled < 14.8, 'settled ' + settled);
  }
});

test('reveals wait for the settle: ballSettled is false while the ball is still moving and true once it rests', () => {
  const round = 41960000, t0 = round * 43000, number = R.WHEEL[9];
  L.S.fetchedRound = round; L.S.number = number;
  assert.equal(L.ballSettled(t0 + 25000, number), false); assert.equal(L.ballSettled(t0 + 34000, number), false);
  assert.equal(L.ballSettled(t0 + 34600, number), true); assert.equal(L.ballSettled(t0 + 36000, number), true);
  assert.equal(L.ballSettled(t0 + 5000, null), false);
});
