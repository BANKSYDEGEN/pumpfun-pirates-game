import test from 'node:test';
import assert from 'node:assert/strict';

// Load the same coast and Three.js hooks as the island's headless walk probes.
await import('../tools/roundabout_blender/node/reg.mjs');
const F = await import('../js/island/foot.js');
const C = await import('../js/island/coliseum.js');
const CO = await import('../js/island/coast.js');
const { newBody, placeBody, jumpBody, stepBody } = await import('../js/onfoot/physics.js');
const stair = C.CASTLE_STAIR;
const atlas = new Proxy({}, { get: () => [0, 0, 1, 1] });
// Register the castle, plaza and Coliseum in gameplay order. Use the real
// spatial hashes, deck grid and colliders, without rendering the island.
F.buildStreet(atlas, true, []);
F.buildInland(atlas, true, []);
F.buildCoast(atlas, true, [], false);

const radius = .45;
const near = (a, b, eps, where) => assert.ok(Math.abs(a - b) <= eps, `${where}: ${a} vs ${b}`);
function lane(s, offset = 0) {
  const a = C.castleAt(s - .05), b = C.castleAt(s + .05);
  const [lx, lz] = C.castleAt(s);
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const k = offset / Math.hypot(dx, dz);
  return CO.t2w(lx - dz * k, lz + dx * k);
}
function floor(x, z) {
  const y = F.areaDeckAt(x, z);
  assert.ok(Number.isFinite(y), `No walk deck at ${x}, ${z}`);
  return y;
}
function walk(x, z) {
  const y = floor(x, z);
  F.setLayer(y);
  try {
    assert.equal(F.hitCollider(x, z, radius), false, `Blocked at ${x}, ${z}, ${y}`);
  } finally { F.setLayer(null); }
  return y;
}

test('the back gate climbs in three flights with two level resting places', () => {
  assert.equal(F.AREA_DECKS.filter(d => d.id === 'coli_castle' && !d.off).length, 1);
  assert.deepEqual(C.CASTLE_JOIN, { lx: 12, lz: -206, y: 20.1 });
  near(C.castleY(0), C.FOOT.y, 1e-6, 'gate');
  near(C.castleY(stair.length), C.CASTLE_JOIN.y, 1e-6, 'court');
  assert.equal(stair.flights.length, 3);
  for (const [i, [a, b]] of stair.flights.entries()) {
    assert.ok(b > a && C.castleY(b) > C.castleY(a));
    const start = i ? stair.flights[i - 1][1] : 0;
    assert.ok(a > start);
    for (let j = 0; j <= 8; j++) {
      near(walk(...lane(start + (a - start) * j / 8)), C.castleY(a), .01, 'landing');
    }
  }
});

test('both shoulders and the center stay clear and supported from arch to plaza', () => {
  for (const offset of [-1.4, 0, 1.4]) {
    let prev;
    const n = Math.ceil(stair.length / .1);
    for (let i = 0; i <= n; i++) {
      const s = stair.length * i / n;
      const y = walk(...lane(s, offset));
      if (offset === 0) near(y, C.castleY(s), .03, `walk height at ${s}`);
      if (prev !== undefined) {
        // Scan in both directions. A discontinuity here can catch a runner
        // coming up the stairs or trigger a fall on the way down.
        near(y, prev, .15, `height change at ${s}, offset ${offset}`);
      }
      prev = y;
    }
  }
});

test('the plaza and the first fort flight remain connected across the three-way landing', () => {
  const fort = F.AREA_DECKS.find(d => d.id === 'fort_stair_1');
  const apron = F.AREA_DECKS.find(d => d.id === 'rb_castle');
  near(fort.z - fort.hl, apron.z + apron.hl, 1e-5, 'apron and flight meet');
  for (const dx of [-1.2, 0, 1.2]) {
    let previous;
    for (let i = 0; i <= 180; i++) {
      const z = -78 + i * .1, y = walk(-434 + dx, z);
      if (z <= -63.6) near(y, C.CASTLE_JOIN.y, .03, 'level castle approach');
      if (previous !== undefined) near(y, previous, .23, 'castle transition');
      previous = y;
    }
    assert.ok(previous > C.CASTLE_JOIN.y + 2, 'reaches the castle stair');
  }
});

test('sprinting and jumping both ways over each flight settles onto the same walk surface', () => {
  const world = { ground: floor, layer: F.setLayer };
  const dt = 1 / 60, speed = 9.6;
  for (const direction of [-1, 1]) for (const jump of [false, true]) {
    for (const [a, b] of stair.flights) {
      let s = direction > 0 ? a : b;
      const body = newBody();
      placeBody(body, world, ...lane(s));
      if (jump) assert.ok(jumpBody(body, 1.1));
      let landed = false;
      for (let frame = 0; frame < 90; frame++) {
        s = Math.max(0, Math.min(stair.length, s + direction * speed * dt));
        const [x, z] = lane(s);
        F.setLayer(body.y);
        try {
          assert.equal(F.hitCollider(x, z, radius), false, `snag at ${s}`);
        } finally { F.setLayer(null); }
        const ev = stepBody(body, world, x, z, dt, speed);
        assert.notEqual(ev, 'fall');
        if (ev === 'land') landed = true;
        assert.ok(body.y >= floor(x, z) - 1e-5);
      }
      assert.equal(landed, jump);
      assert.equal(body.air, false);
      near(body.y, floor(...lane(s)), 1e-5, 'feet on the deck');
    }
  }
});

test('retired v865 cheek moves do not spawn invisible blockers on the new walk', () => {
  const retired = 'ob_b_-3d8_-gw';
  assert.ok(C.retiredStairBoxId(retired));
  assert.equal(F.obstacleIds().has(retired), false);
  const [x,z] = lane(stair.toe + 2);
  const custom = { s: 'box', x, z, w: 2, d: 2, yaw: 0 };
  try {
    F.applyAdminColliders({['!cmod_'+retired]:custom});
    assert.equal(F.hitCollider(x,z,radius),false);
    // Unrelated/orphaned owner edits and explicit new colliders still work.
    F.applyAdminColliders({'!cmod_ob_b_example':custom});
    assert.equal(F.hitCollider(x,z,radius),true);
  } finally { F.applyAdminColliders({}); }
});
