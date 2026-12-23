import test from 'node:test';
import assert from 'node:assert/strict';
import { COURSES, courseGate, courseBearing, crossedGate } from '../js/dock/storyCourse.js';
import { toHarbor, t2w, ISLET, MOLE } from '../js/island/coast.js';

const at = (g, along, across = 0) => ({
  x: g.x + along * g.nx + across * g.nz,
  z: g.z + along * g.nz - across * g.nx,
  alive: true,
});

test('all three courses require their own ordered gates, and tolerate a missed turn', () => {
  assert.deepEqual(Object.values(COURSES).map(q => q.length), [3, 4, 5]);
  for (const [id, gates] of Object.entries(COURSES)) {
    let passed = 0;
    for (const gate of gates) {
      assert.equal(courseGate(id, passed), gate);
      assert.ok(Math.abs(Math.hypot(gate.nx, gate.nz) - 1) < 1e-9);
      const next = courseGate(id, passed + 1);
      if (next) assert.equal(crossedGate(gate, at(next, -1), at(next, 1)), false);
      for (const offset of [0, gate.r - 1, 1 - gate.r]) {
        const a = at(gate, -2, offset), b = at(gate, 3, offset);
        assert.ok(crossedGate(gate, a, b));
        assert.ok(crossedGate(gate, b, a));
      }
      assert.equal(crossedGate(gate, at(gate, -1, gate.r + 1), at(gate, 1, gate.r + 1)), false);
      passed++;
    }
    assert.equal(courseGate(id, passed), null);
  }
  assert.equal(courseGate('missing', 0), null);
  assert.equal(courseGate('soundings', -1), null);
});

test('stationary, off-axis, dead or teleported ships cannot collect a gate', () => {
  const g = courseGate('soundings', 0), a = at(g, -1), b = at(g, 1);
  assert.equal(crossedGate(g, null, b), false);
  assert.equal(crossedGate(g, a, a), false);
  assert.equal(crossedGate(g, at(g, -2), at(g, -2, 3)), false);
  assert.equal(crossedGate(g, at(g, -40), b), false);
  for (const state of [{ alive: false }, { sinking: 1 }, { anchor: true }, { _canoeAway: true }]) {
    assert.equal(crossedGate(g, a, { ...b, ...state }), false);
  }
});

test('bearing matches the island map with north at negative z', () => {
  const ship = { x: 1, z: 2 };
  const compass = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  compass.forEach((s, i) => {
    const angle = i * Math.PI / 4;
    assert.equal(courseBearing({ x: 1 + Math.sin(angle), z: 2 - Math.cos(angle) }, ship), s);
  });
  assert.equal(courseBearing(null, ship), '');
});

test('gates avoid the lighthouses and outer islets, inside the sailing and rock-clear limits', () => {
  const shoals = [
    [...toHarbor(...t2w(ISLET.lx, ISLET.lz)), ISLET.r],
    [...toHarbor(...t2w(MOLE.lx, MOLE.lz1)), MOLE.tipR],
    // Bell & Bone has a separate passage test against its actual footprint in coastEntry.
    ...[[420, 560, 38], [560, -420, 34], [-150, -770, 30]]
      .map(([x,z,r]) => [...toHarbor(x, z), r]),
  ];
  for (const g of Object.values(COURSES).flat()) {
    assert.ok(Math.hypot(g.x - 810, g.z - 110) + g.r < 1250, g.name);
    assert.ok(Math.hypot(g.x, g.z) + g.r < 1350, g.name);
    for (const [x, z, r] of shoals) {
      assert.ok(Math.hypot(g.x - x, g.z - z) - g.r > r * 1.2 + 25, g.name);
    }
  }
});

test('west-only sailing retains playable routes and the same checkpoint numbering', async () => {
  const original = globalThis.location;
  try {
    globalThis.location = { search: '?sailall=0' };
    const { COURSES: compact } = await import('../js/dock/storyCourse.js?westOnly');
    for (const [id, gates] of Object.entries(compact)) {
      assert.equal(gates.length, COURSES[id].length);
      for (const g of gates) assert.ok(Math.hypot(g.x, g.z) + g.r < 420, g.name);
    }
  } finally {
    if (original === undefined) delete globalThis.location;
    else globalThis.location = original;
  }
});
