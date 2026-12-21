import test from 'node:test';
import assert from 'node:assert/strict';

await import('../tools/roundabout_blender/node/reg.mjs');
const F = await import('../js/island/foot.js');
const {newBody, placeBody, jumpBody, stepBody} = await import('../js/onfoot/physics.js');
const atlas = new Proxy({}, {get: () => [0, 0, 1, 1]});
F.buildStreet(atlas, true, []);
F.buildInland(atlas, true, []);
F.buildCoast(atlas, true, [], false);

const near = (a, b, tolerance, label) =>
  assert.ok(Math.abs(a - b) <= tolerance, `${label}: ${a} vs ${b}`);

// Follow the open aisle from the fountain to the yard, turning through the
// landing on concentric quarter circles. Distance is in each lane's metres.
function route(offset) {
  const radius = 2.5 - offset;
  const rise = 14.4, turn = rise + 17.1, exit = turn + radius * Math.PI / 2;
  const end = exit + 15;
  function at(s) {
    if (s <= turn) return [-434 + offset, -78 + s];
    if (s < exit) {
      const angle = (s - turn) / radius;
      return [-431.5 - radius * Math.cos(angle), -46.5 + radius * Math.sin(angle)];
    }
    return [-431.5 + (s - exit), -44 - offset];
  }
  return {rise, turn, exit, end, at};
}

function ground(x, z) {
  const bridge = F.highBridgeAt(x, z);
  if (bridge) return bridge.y + .12;
  const deck = F.areaDeckAt(x, z);
  // The stair carries through the gateway. Beyond its end the graded
  // courtyard is terrain, so do not silently substitute dirt under a flight.
  if (x < -418.5 - 1e-6) assert.ok(Number.isFinite(deck), `missing deck at ${x}, ${z}`);
  return deck ?? F.H(x, z);
}
function clear(x, z, y) {
  F.setLayer(y);
  try {
    assert.equal(F.hitCollider(x, z, .45), false, `blocked at ${x}, ${z}, ${y}`);
    assert.equal(F.highBridgeAt(x, z), null, 'gate must pass below the wall walk');
  } finally { F.setLayer(null); }
}

test('apron, both castle flights and the turn have flush deck boundaries', () => {
  function deck(id) {
    const found = F.AREA_DECKS.filter(d => d.id === id && !d.off);
    assert.equal(found.length, 1, id);
    return found[0];
  }
  const apron = deck('rb_castle'), a = deck('fort_stair_1');
  const landing = deck('fort_landing'), b = deck('fort_stair_2');
  near(apron.z + apron.hl, a.z - a.hl, 1e-5, 'plaza to first flight');
  near(a.z + a.hl, landing.z - landing.hl, 1e-5, 'first flight to turn');
  near(landing.x + landing.hw, b.x - b.hl, 1e-5, 'turn to final flight');
  near(a.ya, apron.y, .005, 'first riser');
  near(a.yb, landing.y, .005, 'landing entry');
  near(landing.y, b.ya, .005, 'landing exit');
  near(b.yb, 36, .005, 'castle yard');
});

test('center and both shoulders clear the junction, turn and castle gate', () => {
  for (const offset of [-1.2, 0, 1.2]) {
    const {rise, turn, exit, end, at} = route(offset);
    const count = Math.ceil(end / .08);
    let previous = 20.1;
    for (let i = 0; i <= count; i++) {
      const s = i * end / count, [x, z] = at(s), y = ground(x, z);
      clear(x, z, y);
      const where = `lane ${offset} at ${x}, ${z}`;
      assert.ok(F.Htri(x, z) <= y + .025, `terrain above walk surface, ${where}`);
      if (s <= rise) near(y, 20.1, .015, where);
      if (s >= turn && s <= exit) near(y, 31, .015, where);
      if (x >= -421) near(y, 36, .025, where);
      near(y, previous, .15, `height discontinuity, ${where}`);
      assert.ok(y >= previous - .005, `dip, ${where}`);
      previous = y;
    }
  }
});

test('walk, sprint and jump in each direction without falls or landing on the gate roof', () => {
  const world = {ground, layer: F.setLayer};
  for (const offset of [-1.2, 0, 1.2]) {
    const {rise, exit, end, at} = route(offset);
    for (const dir of [-1, 1]) for (const [speed, fps, jump] of [[4, 60, false], [9.6, 30, false], [9.6, 60, true]]) {
      const body = newBody(), dt = 1 / fps;
      let s = dir > 0 ? 0 : end, landed = 0;
      const targets = jump ? (dir > 0 ? [rise + 2, exit + 2] : [exit + 9, rise + 14]) : [];
      placeBody(body, world, ...at(s));
      while (dir > 0 ? s < end : s > 0) {
        if (targets.length && (s - targets[0]) * dir >= 0) {
          assert.ok(jumpBody(body, 1.1));
          targets.shift();
        }
        s = Math.max(0, Math.min(end, s + dir * speed * dt));
        const [x, z] = at(s);
        clear(x, z, body.y);
        const event = stepBody(body, world, x, z, dt, speed);
        assert.notEqual(event, 'fall', `fall at ${x}, ${z}`);
        if (event === 'land') landed++;
        assert.ok(body.y < 39, 'snapped to wall walk');
      }
      assert.equal(landed, jump ? 2 : 0);
      assert.equal(body.air, false);
      near(body.y, dir > 0 ? 36 : 20.1, .005, 'settled at destination');
    }
  }
});
