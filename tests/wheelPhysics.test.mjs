// [Emerly v657] LIVE ROULETTE ball physics: deterministic, ends in the server's pocket for every seed, no position jumps, smooth wheel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.performance ??= { now: () => Date.now() };
const WP = await import('../js/casino/wheelPhysics.js');
const R = await import('../js/casino/liveRoulette.js');
const L = await import('../js/casino/liveStore.js');
const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const mod = (x) => ((x % WP.TAU) + WP.TAU) % WP.TAU;

test('the simulator is deterministic and uses only exact arithmetic (no sin / cos / exp / pow)', () => {
  const a = WP.simulate(41000123, 0, 0), b = WP.simulate(41000123, 0, 0);
  assert.deepEqual(Buffer.from(a.samples.buffer), Buffer.from(b.samples.buffer)); assert.equal(a.pocket, b.pocket);
  assert.doesNotMatch(src('js/casino/wheelPhysics.js'), /Math\.(sin|cos|tan|atan2?|exp|log|pow|hypot|random)\b|Date\.now/);
});

test('the ball rests in the server\'s pocket for 150 seeds, never jumps, and the rattle ends well inside the 15 s roll', () => {
  let maxStep = 0, maxH = 0, maxDh = 0, minRest = 99, maxRest = 0;
  for (let k = 0; k < 150; k++) {
    const round = 41500000 + k * 37, idx = (k * 11 + 5) % 37, p = WP.solve(round, idx);
    assert.ok(p, 'solved ' + k); assert.equal(p.pocket, idx); assert.ok(p.settled);
    const S = p.samples, at = (t) => { const f = (t - WP.T_LAUNCH) * WP.HZ, i = Math.min(p.n - 2, Math.floor(f)), u = f - i, g = (c) => S[i * 3 + c] * (1 - u) + S[(i + 1) * 3 + c] * u; return [g(0), g(1), g(2)]; };
    let prev = null;
    for (let t = WP.T_LAUNCH; t < WP.T_END; t += 1 / 60) { const [ph, r, h] = at(t), x = r * Math.sin(-ph), z = -r * Math.cos(-ph); if (prev) { maxStep = Math.max(maxStep, Math.hypot(x - prev[0], z - prev[1])); maxDh = Math.max(maxDh, Math.abs(h - prev[2])); } prev = [x, z, h]; maxH = Math.max(maxH, h); }
    // really at rest in the wheel's frame over the last second, and in that pocket
    const rel = (t) => { const [ph] = at(t); return -ph - WP.rotorAt(round, 20 + t, p.delta); };
    assert.ok(Math.abs(rel(WP.T_END - 0.02) - rel(WP.T_END - 1)) < 0.006, 'at rest ' + k);
    assert.equal(((Math.round(rel(WP.T_END - 0.02) / WP.POCK) % 37) + 37) % 37, idx);
    minRest = Math.min(minRest, p.restAt); maxRest = Math.max(maxRest, p.restAt);
  }
  assert.ok(maxStep < 0.075, 'max step per 1/60 s ' + maxStep);   // the fastest the ball runs (~4 m/s) is 0.067 per frame
  assert.ok(maxDh < 0.06 && maxH < 0.14, 'heights ' + maxDh + ' ' + maxH);
  assert.ok(maxRest < WP.T_REST_MAX && minRest > 5, 'rest times ' + minRest + ' ' + maxRest);
});

test('hops are damped parabolas: each landing keeps part of the speed, so the hops shrink and the ball ends at rest', () => {
  let total = 0, shrink = 0, multi = 0;
  for (let k = 0; k < 30; k++) { const p = WP.solve(41501000 + k * 17, (k * 7) % 37), S = p.samples, peaks = [];
    for (let i = 1; i < p.n - 1; i++) { const h = S[i * 3 + 2] - WP.H_FLOOR, a = S[(i - 1) * 3 + 2] - WP.H_FLOOR, b = S[(i + 1) * 3 + 2] - WP.H_FLOOR, r = S[i * 3 + 1]; if (r < WP.R_C && h > a && h >= b && h > 0.002) peaks.push(h); }
    total += peaks.length; if (peaks.length >= 3) { multi++; const m = Math.ceil(peaks.length / 2); if (Math.max(...peaks.slice(m)) <= Math.max(...peaks.slice(0, m))) shrink++; } }
  assert.ok(total >= 40, 'hops ' + total); assert.ok(multi >= 5 && shrink >= multi * 0.8, shrink + '/' + multi);
});

test('the wheel turns smoothly all round, and rounds join up (no snap at the round change, no speed jumps)', () => {
  let maxAcc = 0, pv = null, prev = WP.rotorAt(41500000, 0);
  for (let t = 1 / 60; t <= 43; t += 1 / 60) { const x = WP.rotorAt(41500000, t, 0), v = (x - prev) * 60; if (pv != null) maxAcc = Math.max(maxAcc, Math.abs(v - pv) * 60); pv = v; prev = x; }
  assert.ok(maxAcc < 0.3, 'accel ' + maxAcc);
  for (const r of [41500000, 41500001, 41500000 + 4095, 41500000 + 4096]) assert.ok(Math.abs(mod(WP.rotorAt(r, 43, 0)) - mod(WP.rotorAt(r + 1, 0, 0))) % WP.TAU < 1e-6 || Math.abs(Math.abs(mod(WP.rotorAt(r, 43, 0)) - mod(WP.rotorAt(r + 1, 0, 0))) - WP.TAU) < 1e-6, 'join ' + r);
  // with a tweak the wheel is back on the untweaked track by the end of the round
  assert.ok(Math.abs(WP.rotorAt(41500000, 43, 3.1) - WP.rotorAt(41500000, 43, 0)) < 1e-9);
  const sp = (t) => (WP.rotorAt(41500000, t + 0.01) - WP.rotorAt(41500000, t)) / 0.01; assert.ok(sp(21) > sp(2) && sp(36) < sp(21) && sp(36) > 0.2);   // spins up, then slows to a steady turn, never stops
});

test('wheelPose: ball launched from its pocket without a jump, one path for everyone, lands in the server number, and rides the wheel after', () => {
  let worstAll = 0;
  for (let k = 0; k < 40; k++) {
    const round = 41600000 + k * 53, t0 = round * 43000, idx = (k * 5 + 2) % 37, number = R.WHEEL[idx], prevIdx = (k * 3 + 1) % 37;
    L.S.history = [R.WHEEL[prevIdx]]; L.S.fetchedRound = round; L.S.number = number;
    let last = null, worst = 0;
    for (let ms = 19000; ms < 42990; ms += 1000 / 60) { const now = t0 + ms, c = R.clock(now), P = L.wheelPose(now, c.phase === "bets" ? null : number);
      const x = P.rr * Math.sin(P.ball), z = -P.rr * Math.cos(P.ball); if (last) worst = Math.max(worst, Math.hypot(x - last[0], z - last[1], P.h - last[2])); last = [x, z, P.h]; }
    worstAll = Math.max(worstAll, worst);
    const P = L.wheelPose(t0 + 38000, number), rel = ((((P.ball - P.rotor) / WP.POCK) % 37) + 37) % 37; assert.ok(Math.abs(rel - idx) < 0.02 || Math.abs(rel - idx - 37) < 0.02 || Math.abs(rel - idx + 37) < 0.02, 'rests in pocket ' + k + ' ' + rel + ' vs ' + idx);
    const P2 = L.wheelPose(t0 + 36000, number); assert.equal(P2.landed, true);
  }
  assert.ok(worstAll < 0.085, 'worst frame-to-frame jump ' + worstAll);
});
test('the service worker caches the physics; no crypto wording', () => {
  assert.match(src('sw.js'), /wheelPhysics\.js/); assert.doesNotMatch(src('js/casino/wheelPhysics.js'), /\$|\b(sol|usdc|crypto|token|wallet|phantom)\b/i);
});
