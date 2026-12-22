// node --test tests/safeZonesAndLoot.test.mjs
// The red Harbor trace leaves the freshwater lagoon outside the foot ward.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { insideSafeZone, canFightOnFoot, zoneAt, wardPosts, safeShapes, isInsideColiseum, LAKE } from '../js/island/safeZones.js';
import { DIG_SPOTS } from '../js/island/digSpots.js';

test('new trace leaves the cast spot, Grandpa Gill and dock approach outside the foot ward', () => {
  assert.equal(insideSafeZone(-205, -95.8), false, 'lagoon_fish cast prompt');
  assert.equal(insideSafeZone(-199.5, -61.5), false, 'Grandpa Gill');
  assert.equal(insideSafeZone(-205, -63), false, 'south shore dock approach');
  for (let z = -63; z >= -97; z -= 1) assert.equal(insideSafeZone(-205, z), false, `dock plank z ${z}`);
  assert.equal(canFightOnFoot({}, -205, -95.8, 100), true);
  assert.equal(zoneAt(-205, -95.8), null);
  const src = readFileSync(new URL('../js/island/areas/lagoon.js', import.meta.url), 'utf8');
  assert.match(src, /const LAKE = \{ x: -205, z: -130, r: 58/); assert.deepEqual({ ...LAKE }, { x: -205, z: -130, r: 58 });
});

test('new trace removes lagoon ward lanterns; digs and Coliseum geometry are untouched', () => {
  const near = wardPosts(14).filter(([x, z]) => Math.hypot(x + 205, z + 120) < 80);
  assert.deepEqual(near, [], 'no boundary lanterns round the now-contested lagoon');
  for (const [x, z] of near) assert.ok(Math.hypot(x - LAKE.x, z - LAKE.z) >= LAKE.r + 2, 'no lantern floating on the lake');
  assert.ok(safeShapes().some((s) => s.part === 'island_sanctuary' || s.part === 'fishing_lagoon'));
  for (const d of DIG_SPOTS.filter((x) => x.active)) assert.ok(Math.hypot(d.x + 205, d.z + 120) - 72 > 200, d.id);
  for (let a = 0; a < 6.28; a += 0.2) assert.equal(isInsideColiseum(-205 + Math.cos(a) * 72, -120 + Math.sin(a) * 72), false);
});
