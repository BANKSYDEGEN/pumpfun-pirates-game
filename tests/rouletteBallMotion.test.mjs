// [v668] BANKSY pt2955u: the ball must only slow down (relative to the wheel), never stall then speed up, and rest in the server's pocket.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.performance ??= { now: () => Date.now() };
const L = await import('../js/casino/liveStore.js');
const R = await import('../js/casino/liveRoulette.js');
const TAU = Math.PI * 2, POCK = TAU / 37;
const at = (round, p, n) => L.wheelPose(round * R.ROUND_MS + R.BETS_MS + p * R.ROLL_MS, n);
test('ball speed relative to the wheel never rises, no jumps, and it rests in the server pocket', () => {
  for (let k = 0; k < 120; k++) {
    const round = 41790000 + k * 13, number = R.WHEEL[(k * 11 + 3) % 37];
    const dt = 1 / 600; let prevRel = null, prevV = null, maxJump = 0;
    for (let p = 0; p <= 1 + 1e-9; p += dt) {
      const P = at(round, p, number); assert.ok(P.ball != null);
      const rel = P.ball - P.rotor;
      if (prevRel != null) { const v = Math.abs(rel - prevRel) / (dt * R.ROLL_MS / 1000);   // rad/s relative to the wheel
        maxJump = Math.max(maxJump, Math.abs(rel - prevRel));
        if (prevV != null) assert.ok(v <= prevV + 0.02, 'relative speed rose at p=' + p.toFixed(3) + ' round ' + round + ': ' + prevV.toFixed(3) + ' -> ' + v.toFixed(3));
        prevV = v; }
      prevRel = rel;
    }
    assert.ok(maxJump < 0.6, 'no angle jumps (' + maxJump + ')');   // < 24 rad/s at 1/40 s steps
    const end = at(round, 1, number), i = ((Math.round((end.ball - end.rotor) / POCK) % 37) + 37) % 37;
    assert.equal(R.WHEEL[i], number, 'rests in the server pocket'); assert.equal(end.number, number); assert.ok(Math.abs(end.rr - L.R_POCK) < 1e-9);
    const P0 = at(round, 0.02, number), P1 = at(round, 0.04, number); assert.ok((P1.rotor - P0.rotor) > 0 && (P1.ball - P0.ball) < 0, 'ball runs against the wheel');
    const hops = new Set(); for (let p = L.HOPS.spiralEnd; p < L.SETTLE_P; p += 0.002) if (at(round, p, number).h > L.BALL_Y + 1e-4) hops.add(1); assert.ok(hops.size, 'hops');
    assert.ok(L.hopCount(round) >= 1 && L.hopCount(round) <= 3);
  }
});
test('the wheel turns through the whole roll (phone too: nothing depends on quality)', () => {
  const a = at(41790000, 0.1, 5).rotor, b = at(41790000, 0.5, 5).rotor; assert.ok(b - a > 3);
});
