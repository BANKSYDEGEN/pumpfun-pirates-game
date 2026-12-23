// Walk the rooks using the island's obstacle grid and real on-foot physics.
import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';

globalThis.location = new URL('http://localhost/?coast=1');
const F = await import('../js/island/foot.js');
const { TOWERS, RISE, inWorld } = await import('../js/island/areas/roostSite.js');
const { canFightOnFoot, insideSafeZone, pointInPoly } = await import('../js/island/safeZones.js');
const { newBody, placeBody, stepBody } = await import('../js/onfoot/physics.js');
F.buildInland(new Proxy({}, {get: () => [0,0,1,1]}), true, []);

const world = {
  ground: (x,z) => F.areaDeckAt(x,z) ?? F.H(x,z),
  water: F.waterAt,
  layer: F.setLayer
};
const close = (a,b) => Math.abs(a-b) < .005;
const tau = 2*Math.PI;
const radial = (r,a) => [r*Math.sin(a), r*Math.cos(a)];
const path = [];
function sample(length, point) {
  const n = Math.ceil(length/.08);
  for (let i=1; i<=n; i++) path.push(point(i/n));
}
function line(x,z) {
  const [a,b] = path.at(-1);
  sample(Math.hypot(x-a,z-b), f => [a+(x-a)*f,b+(z-b)*f]);
}
function arc(r,start,end) {
  sample(r*Math.abs(end-start), f => radial(r,start+(end-start)*f));
}

path.push([-6,3.34]);
line(0,3.34);
for (let i=0; i<3; i++) arc(3.34,0,tau);
arc(3.34,0,Math.PI/6);
line(...radial(6.62,Math.PI/6));
arc(6.62,Math.PI/6,0);
const flagRoute = path.slice();
path.splice(0,path.length-1);
arc(6.62,0,Math.PI/2);
line(6.62,-2.4);
line(5.5,-5);
line(5.5,-6.61);
line(4.6,-7.15);
line(0,-7.15);
const cabinRoute = path.slice();

function walk(t,route,startY,endY) {
  const body = newBody();
  placeBody(body,world,...inWorld(t,...route[0]),startY);
  assert.ok(close(body.y,startY),'incorrect starting floor');
  try {
    for (const [a,b] of route) {
      const [x,z] = inWorld(t,a,b);
      const where = ' at local ('+a.toFixed(2)+', '+b.toFixed(2)+'), height '+(body.y-t.y).toFixed(2);
      F.setLayer(body.y);
      const y = world.ground(x,z);
      assert.equal(F.hitCollider(x,z,.45),false,'blocked'+where);
      assert.ok(Math.abs(y-body.y)<=.25,'floor jumps to '+(y-t.y)+where);
      stepBody(body,world,x,z,1/60,4.8);
      assert.ok(!body.air && !body.swim,'lost footing'+where);
    }
    assert.ok(close(body.y,endY),'incorrect final height '+body.y+' instead of '+endY);
  } finally {
    F.setLayer(null);
  }
}

test('all combat rooks are registered', () => {
  assert.deepEqual(TOWERS.map(t=>t.side),['red','blue','yellow']);
  for (const t of TOWERS) assert.ok(F.FOOT_POIS.some(p => p.id===t.id && p.x===t.x && p.z===t.z));
});

for (const t of TOWERS) {
  const upper = t.y+RISE;
  test(t.name+' has a continuous climb through three turns to the flag and back', () => {
    const [x,z] = inWorld(t,...flagRoute.at(-1));
    assert.ok(close(x,t.flagHome.x) && close(z,t.flagHome.z) && close(upper,t.flagHome.y));
    walk(t,flagRoute,t.y,upper);
    walk(t,[...flagRoute].reverse(),upper,t.y);
  });
  test(t.name+' has a route between the flag and the cabin in both directions', () => {
    walk(t,cabinRoute,upper,upper);
    walk(t,[...cabinRoute].reverse(),upper,upper);
  });
  test(t.name+' separates the ground, each stair winding and the gallery', () => {
    try {
      for (let i=0; i<=3; i++) {
        const feet = t.y+i*RISE/3;
        F.setLayer(feet);
        assert.ok(close(world.ground(...inWorld(t,0,3.34)),feet),'wrong winding '+i);
        assert.equal(F.hitCollider(t.x,t.z,.45),true,'trunk does not block winding '+i);
      }
      const atRail = inWorld(t,8.85,0);
      F.setLayer(t.y);
      assert.equal(F.hitCollider(...atRail,.45),false,'rail blocks the ground');
      assert.ok(close(world.ground(t.flagHome.x,t.flagHome.z),t.y),'ground walker jumped to the flag');
      F.setLayer(upper);
      assert.equal(F.hitCollider(...atRail,.45),true,'missing gallery rail');
      assert.ok(close(world.ground(t.flagHome.x,t.flagHome.z),upper),'gallery walker fell through');
    } finally {
      F.setLayer(null);
    }
  });
  test(t.name+' and its approaches are outside the sanctuary and allow combat', () => {
    for (let a=-9; a<=9; a++) for (let b=-9; b<=9; b++) {
      const [x,z] = inWorld(t,a,b);
      assert.equal(pointInPoly(x,z),false);
      assert.equal(insideSafeZone(x,z),false);
      assert.equal(canFightOnFoot({},x,z,0),true);
    }
  });
}
