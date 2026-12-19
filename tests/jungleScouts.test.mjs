import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createEnemies } from '../js/island/moneyMakers/enemies.js';
import { CONTRACTS } from '../js/island/moneyMakers/config.js';
import { CHAPTERS } from '../js/dock/chapters.js';

globalThis.document = { createElement: () => ({ getContext: () => ({ clearRect() {}, fillRect() {} }) }) };
const bus = new EventTarget();
globalThis.dispatchEvent = ev => bus.dispatchEvent(ev);
const setup = (over = {}) => createEnemies({ root: new THREE.Group(), ground: () => 7, me: () => null, ...over });

test('ruins scout is humanoid and legitimately defeatable with blade and musket', () => {
  const pve = setup(), kills = [];
  bus.addEventListener('pfp-pve-kill', e => kills.push(e.detail));
  const sword = pve.spawn('stalker', 930, -300, { tag: 'stalkers', pilly: false });
  assert.equal(sword.K.name, 'BLACKWAKE SCOUT');
  assert.equal(sword.o.userData.legs.length, 2);
  assert.equal(sword.o.userData.arms.length, 2);
  const blade = { reach: 2, arc: 1, dmg: 25 };
  const north = { x: 0, z: 1 };
  assert.ok(pve.sword({ x: 930, z: -301 }, north, blade));
  assert.equal(sword.hp, 13);
  assert.ok(pve.sword({ x: 930, z: -300.01 }, north, blade)); // overlapping an attacking NPC still registers
  assert.ok(!pve.sword({ x: 930, z: -301 }, north, blade));
  const musket = pve.spawn('stalker', 930, -300, { tag: 'stalkers', pilly: false });
  assert.equal(pve.shot(930, -312, north, 6, 34), null); // existing cover/range limit
  assert.equal(pve.shot(930, -312, north, 60, 34).a, 12);
  assert.equal(musket.hp, 4);
  assert.ok(pve.shot(930, -312, north, 60, 34));
  assert.deepEqual(kills.map(({ kind, tag, from }) => [kind, tag, from]), [
    ['stalker', 'stalkers', 'sword'], ['stalker', 'stalkers', 'musket'],
  ]);
  const story = CHAPTERS.flatMap(ch => ch.missions).find(m => m.id === 'ch3_m2');
  assert.equal(story.steps[1].match.kind, '^stalker$');
  assert.equal(story.steps[1].n, 2);
  assert.deepEqual(CONTRACTS.filter(c => c.kind === 'stalker').map(({ id, need, gold }) => [id, need, gold]), [['jungle_stalkers', 4, 120]]);
});

test('jungle scouts cannot chase, hit or be hit across the sanctuary boundary', () => {
  let hurts = 0;
  const pve = setup({ insideSafe: (x, z) => z < -300, me: () => ({ x: 930, z: -300.2, alive: true }), hurt: () => hurts++ });
  const e = pve.spawn('stalker', 930, -299.9, { pilly: false });
  const f = { x: 0, z: 1 };
  assert.equal(pve.sword({ x: 930, z: -300.2 }, f, { dmg: 99 }), false);
  assert.equal(pve.shot(930, -301, f, 20, 99), null);
  for (let i = 0; i < 100; i++) pve.tick(.033, i*.033);
  assert.equal(hurts, 0);
  assert.ok(e.z >= -300);
});
