import test from 'node:test';
import assert from 'node:assert/strict';
import { RANGE, RANGE_YAW, RANGE_GATE, RANGE_POLYGON, RANGE_COTTAGE_PATH, rangeTown, DUMMIES, COVER, ARENA_CENTER, inDuel, inPit, inRange, stamp, rangeBackstopDistance } from '../js/island/battleAreas.js';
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
    assert.ok(inRange(...rangeTown(lx,RANGE.line)));
    assert.ok(inRange(...rangeTown(lx,RANGE.targetLz)));
  }
  const FM={townToWorld:t2w};
  const places=mapLandmarks(FM).filter(q=>['sword_pit','coliseum','musket_range'].includes(q.id));
  assert.deepEqual(places.map(p=>p.id), ['coliseum','musket_range']);
  const [cx,cz]=t2w(...ARENA_CENTER);
  assert.deepEqual([places[0].x,places[0].z],[cx,cz]);
  const rangePin=mapBuildings(FM).find(p=>p.id==='musket_range');
  assert.deepEqual([rangePin.x,rangePin.z],t2w(...RANGE_GATE));
  assert.deepEqual(rangePin.polygons,[RANGE_POLYGON.map(p=>t2w(...p))]);
});

test('the entrance faces the actual cottage lane and the valley path eases into the original floor plan', () => {
  assert.equal(RANGE_YAW, Math.PI); assert.equal(RANGE.y, 8.8);
  assert.deepEqual(RANGE_GATE, rangeTown(...RANGE.gate));
  assert.ok(t2w(...RANGE_GATE)[0] > t2w(...rangeTown(RANGE.lanes[1],RANGE.targetLz))[0]);
  const pts=RANGE_COTTAGE_PATH.map(([x,z,y])=>[...t2w(x,z),y]);
  assert.ok(Math.hypot(pts[0][0]+408.54,pts[0][1]+118.85)<1e-9);
  assert.ok(!inRange(...RANGE_COTTAGE_PATH[0].slice(0,2)));
  assert.ok(inRange(...RANGE_COTTAGE_PATH.at(-1).slice(0,2)));
  for(let i=1;i<pts.length;i++) {
    const [x,z,y]=pts[i], [a,b,h]=pts[i-1];
    assert.ok(Math.abs(y-h)/Math.hypot(x-a,z-b)<0.2);
  }
  assert.equal(stamp(18,-115,13).h,13,'unrelated Hill Street unchanged');
});

function backstop(x,z,tx,tz,d) { return rangeBackstopDistance(...rangeTown(x,z),...rangeTown(tx,tz),d); }
test('practice backstop never clips jungle shots or any shot fired from outside the range', () => {
  const [jx,jz]=w2t(69,-357), [tx,tz]=w2t(75,-371); // Idol Grove and northward shot in foot space
  assert.equal(rangeBackstopDistance(jx,jz,tx,tz,18),null);
  assert.equal(backstop(RANGE.lx0-3,RANGE.lz1+2,RANGE.lx0+3,RANGE.lz0-10,45),null);
  assert.equal(backstop(RANGE.lanes[1],RANGE.lz1+0.3,RANGE.lanes[1],RANGE.lz0-20,55),null);
  assert.equal(backstop(RANGE.lanes[1],RANGE.line,RANGE.lanes[1],RANGE.lz1+20,35),null);
  assert.equal(backstop(RANGE.lx0+1,RANGE.line,RANGE.lx0-20,RANGE.lz0-20,55),null);
  const d=backstop(RANGE.lanes[1],RANGE.line,RANGE.lanes[1],RANGE.line-60,60);
  assert.ok(Math.abs(d-(RANGE.line-(RANGE.lz0+1.55)))<1e-7);
  assert.ok(d>RANGE.line-RANGE.targetLz);
});
