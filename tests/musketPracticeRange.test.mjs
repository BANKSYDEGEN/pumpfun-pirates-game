import test from 'node:test';
import assert from 'node:assert/strict';
import { RANGE, DUMMIES, COVER, ARENA_CENTER, inDuel, inPit, inRange, stamp, rangeBackstopDistance } from '../js/island/battleAreas.js';
import { t2w, w2t } from '../js/island/coast.js';
import { pointInPoly } from '../js/island/safeZones.js';
import { mapLandmarks } from '../js/mapLandmarks.js';
import { mapBuildings } from '../js/mapBuildings.js';

test('one continuous Coliseum floor; no practice divisions, dummies, cover or legacy zones', () => {
  for (const [x, z] of [[55,-156], [61,-136], [61,-101], [65,-170]]) {
    assert.ok(inDuel(x,z)); assert.ok(!inPit(x,z)); assert.ok(!inRange(x,z));
    assert.equal(stamp(x,z,9.2).h,9.2);
  }
  assert.ok(!inDuel(91,-136));
  assert.deepEqual(DUMMIES, []); assert.deepEqual(COVER, []);
});

test('the whole practice parcel stays in the unchanged sanctuary and map pins are distinct', () => {
  for (let lx=RANGE.lx0; lx<=RANGE.lx1; lx+=2) for (let lz=RANGE.lz0; lz<=RANGE.lz1; lz+=2) {
    assert.ok(pointInPoly(...t2w(lx,lz)));
    assert.ok(!inDuel(lx,lz));
    assert.equal(stamp(lx,lz,16).h,RANGE.y);
  }
  for (const lx of RANGE.lanes) {
    assert.ok(inRange(lx,RANGE.line));
    assert.ok(inRange(lx,RANGE.targetLz));
  }
  const FM={townToWorld:t2w};
  const places=mapLandmarks(FM).filter(q=>['sword_pit','coliseum','musket_range'].includes(q.id));
  assert.deepEqual(places.map(p=>p.id), ['coliseum','musket_range']);
  const [cx,cz]=t2w(...ARENA_CENTER);
  assert.deepEqual([places[0].x,places[0].z],[cx,cz]);
  const rangePin=mapBuildings(FM).find(p=>p.id==='musket_range');
  assert.deepEqual([rangePin.x,rangePin.z],t2w(...RANGE.gate));
});

test('practice backstop never clips jungle shots or any shot fired from outside the range', () => {
  const [jx,jz]=w2t(69,-357), [tx,tz]=w2t(75,-371); // Idol Grove and northward shot in foot space
  assert.equal(rangeBackstopDistance(jx,jz,tx,tz,18),null);
  assert.equal(rangeBackstopDistance(RANGE.lx0-3,RANGE.lz1+2,RANGE.lx0+3,RANGE.lz0-10,45),null);
  assert.equal(rangeBackstopDistance(RANGE.lanes[1],RANGE.lz1+0.3,RANGE.lanes[1],RANGE.lz0-20,55),null);
  assert.equal(rangeBackstopDistance(RANGE.lanes[1],RANGE.line,RANGE.lanes[1],RANGE.lz1+20,35),null);
  assert.equal(rangeBackstopDistance(RANGE.lx0+1,RANGE.line,RANGE.lx0-20,RANGE.lz0-20,55),null);
  const d=rangeBackstopDistance(RANGE.lanes[1],RANGE.line,RANGE.lanes[1],RANGE.line-60,60);
  assert.ok(Math.abs(d-(RANGE.line-(RANGE.lz0+1.55)))<1e-7);
  assert.ok(d>RANGE.line-RANGE.targetLz);
});
