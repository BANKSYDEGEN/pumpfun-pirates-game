import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
import { clearSwordPath, createSwordBuffer, SWORD_BUFFER_S } from '../js/onfoot/melee.js';

test('only one near-ready press survives until the full cooldown', () => {
  const b = createSwordBuffer();
  const me = { life: 2, arena: 0, cool: SWORD_BUFFER_S + .001 };
  assert.equal(b.press(me, null, 'cutlass', 0), false);
  me.cool = .12;
  assert.ok(b.press(me, null, 'cutlass', 10));
  me.cool = .05;
  assert.ok(b.press(me, null, 'cutlass', 80));
  assert.equal(b.take(me, null, 'cutlass', 80), false);
  me.cool = 0;
  assert.ok(b.take(me, null, 'cutlass', 138));
  assert.equal(b.take(me, null, 'cutlass', 140), false);
  assert.equal(b.pending, false);
});

test('no input carries across a KO, respawn, encounter, weapon, arena or pause', () => {
  const story = {};
  for (const [delta, encounter, id, time] of [
    [{down: .01}, story, 'gold', 70], [{life: 9}, story, 'gold', 70],
    [{arena: 0}, story, 'gold', 70], [{}, null, 'gold', 70],
    [{}, {}, 'gold', 70], [{}, story, 'iron', 70], [{}, story, 'gold', 500],
  ]) {
    const b = createSwordBuffer();
    const me = { life: 8, arena: 1, cool: .06 };
    assert.ok(b.press(me, story, 'gold', 0));
    assert.equal(b.take({ ...me, cool: 0, ...delta }, encounter, id, time), false);
    assert.equal(b.pending, false);
    assert.ok(b.press(me, story, 'gold', 0));
    b.clear();
    assert.equal(b.take({ ...me, cool: 0 }, story, 'gold', 70), false);
  }
});

test('low and high refresh rates each accept exactly one follow-up', () => {
  for (const hz of [15, 24, 30, 60, 90, 120, 144]) {
    const me = { life: 1, arena: 0, cool: .55 }, b = createSwordBuffer();
    let queued = false, count = 0;
    for (let i = 0; i <= hz; ++i) {
      const t = i/hz;
      me.cool = Math.max(0, .55 - t);
      if (!queued && t >= .44) queued = b.press(me, null, 'blade', 1000*t);
      if (b.take(me, null, 'blade', 1000*t)) {
        assert.ok(t >= .55 && t <= .55 + 1/hz);
        ++count;
      }
    }
    assert.equal(count, 1);
  }
});

test('accept stairs, normal jumps and point blank, reject different floors and nonfinite height', () => {
  const from = {x: 0, y: 7, z: 0};
  const world = { ground: x => 7 + Math.floor(x * 2) * .2 };
  assert.ok(clearSwordPath(world, from, 2, 0));
  assert.ok(clearSwordPath(world, from, 2, 0, 8.1));
  assert.ok(clearSwordPath(world, from, 0, 0, 7));
  for (const y of [2, 11, NaN, Infinity]) assert.equal(clearSwordPath(world, from, 2, 0, y), false);
  assert.equal(clearSwordPath(world, from, 0, 0, 9), false);
  assert.equal(clearSwordPath(world, from, NaN, 0, 7), false);
});

test('check the interior for trees, terrain and walls, restoring the active layer', () => {
  const layers = [], from = { x: 2, z: 4, y: 10 };
  const world = { ground: () => 10, layer: y => layers.push(y) };
  assert.equal(clearSwordPath({ ...world, rayTrees(o, v, start, end) {
    assert.deepEqual(o, [2, 11.05, 4]);
    assert.deepEqual(v, [0, .5, 1]);
    assert.ok(start > 0 && end < 2);
    return 1;
  } }, from, 2, 6, 11), false);
  assert.deepEqual(layers, []);
  world.blocked = (x, z) => Math.abs(z - 5) < .22;
  assert.equal(clearSwordPath(world, from, 2, 6, 10), false);
  world.blocked = () => false;
  world.ground = (x, z) => Math.abs(z - 5) < .25 ? 12 : 10;
  assert.equal(clearSwordPath(world, from, 2, 6, 10), false);
  world.ground = () => 10;
  assert.ok(clearSwordPath(world, from, 2, 6, 10));
  assert.deepEqual(layers, [10, null, 10, null, 10, null]);
});

test('Pilly horde footprints and bone raiders share the contact check without bypassing their arc', async () => {
  const THREE = await import('three');
  const { createEnemies } = await import('../js/island/moneyMakers/enemies.js');
  const prior = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => ({ clearRect(){}, fillRect(){} }) }) };
  try {
    const from = { x: 0, y: 0, z: 0, alive: true };
    const world = { ground: () => 0, blocked: (x,z) => z > .75 && z < 1.35 };
    const pve = createEnemies({ root: new THREE.Group(), ground: world.ground, me: () => from });
    const bone = pve.spawn('raider', .4, 2, { pilly: false });
    const horde = pve.spawn('gladiator', -.4, 2, { pilly: false, tag: 'horde' });
    horde.pilly = { hordeRadius: .45 };
    const behind = pve.spawn('raider', 0, -1, { pilly: false });
    const swing = () => pve.sword(from, { x: 0, z: 1 }, {
      reach: 2.5, arc: 1.15, dmg: 19, clearPath: (x, z) => clearSwordPath(world, from, x, z),
    });
    assert.equal(swing(), false);
    assert.equal(bone.hp, bone.max);
    assert.equal(horde.hp, horde.max);
    world.blocked = () => false;
    assert.ok(swing());
    assert.equal(bone.hp, bone.max - 19);
    assert.equal(horde.hp, horde.max - 19);
    assert.equal(behind.hp, behind.max);
    from.y = 5;
    assert.equal(swing(), false);
    pve.clear();
  } finally {
    if (prior === undefined) delete globalThis.document;
    else globalThis.document = prior;
  }
});

test('patrol hostility is not triggered by a slash through a wall', async () => {
  const { createPillyPatrol, PATROL_SITE } = await import('../js/dock/pillyPatrol.js');
  const [x, z] = PATROL_SITE.home, from = { x, y: 0, z, active: true };
  let eligible = true;
  const raider = { x, z: z + 2, hp: 45, alertUntil: 0 };
  const world = { ground: () => 0, water: () => null, blocked: () => true };
  const identity = (x, z) => [x, z];
  const patrol = createPillyPatrol({sites:[PATROL_SITE],
    world, actor: () => eligible ? { ...from, alive: true } : null, layout: { footToHarbor: identity, harborToFoot: identity },
    enemies: () => ({ root: {}, list: [raider], damage(e, n) { e.hp -= n; return true; } }),
  });
  const swing = () => patrol.sword(from, {x: 0, z: 1}, {
    reach: 2.5, arc: 1.15, dmg: 19, clearPath: (x, z) => clearSwordPath(world, from, x, z),
  });
  assert.equal(swing(), false);
  assert.equal(raider.alertUntil, 0);
  assert.equal(raider.hp, 45);
  world.blocked = () => false;
  eligible = false;
  assert.equal(swing(), false, 'the dock gate protects an ineligible player');
  eligible = true;
  assert.ok(swing(), 'a live player can slash a patrol using walker.w without an alive field');
  assert.ok(raider.alertUntil > 0);
  assert.equal(raider.hp, 26);
});
