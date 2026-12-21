import test from 'node:test';
import assert from 'node:assert/strict';

await import('../tools/roundabout_blender/node/reg.mjs');
const F = await import('../js/island/foot.js');
const C = await import('../js/island/coliseum.js');
const A = await import('../js/island/battleAreas.js');
const CO = await import('../js/island/coast.js');
const { STAND_BANKS } = await import('../js/island/coliseumStands.js');
const { newBody, placeBody, stepBody } = await import('../js/onfoot/physics.js');

const atlas = new Proxy({}, { get: () => [0, 0, 1, 1] });
F.buildStreet(atlas, true, []);
F.buildInland(atlas, true, []);
F.buildCoast(atlas, true, [], false);
const world = {ground:(x,z)=>F.areaDeckAt(x,z)??F.H(x,z),layer:F.setLayer};

function route(points) {
  const body = newBody();
  let prev;
  for(const [s,d,expect] of points) {
    const {lx,lz}=C.contourAt(s,d), [x,z]=CO.t2w(lx,lz);
    const floor=world.ground(x,z);
    const where='station '+s.toFixed(2)+', inset '+d.toFixed(2)+' m';
    assert.equal(A.inDuel(lx,lz),false,'On contest floor at '+where);
    F.setLayer(floor);
    try {assert.equal(F.hitCollider(x,z,.45),false,'Obstruction at '+where);}
    finally {F.setLayer(null);}
    if(expect!=null) assert.ok(Math.abs(floor-C.FOOT.y-expect)<.09,'Unexpected deck height '+floor+' at '+where);
    if(prev!=null) {
      assert.ok(Math.abs(floor-prev)<.15,'Abrupt rise/drop from '+prev+' to '+floor+' at '+where);
      stepBody(body,world,x,z,1/60,5);
      assert.ok(!body.air && !body.swim,'Lost footing at '+where);
    } else placeBody(body,world,x,z);
    prev=floor;
  }
}
const span=(a,b,fn)=>{
  const count=Math.ceil(Math.abs(a-b)/.08);
  return Array.from({length:count+1},(_,i)=>fn(a+(b-a)*i/count));
};
test('Both approaches from the main gate stay outside the contest floor',()=>{
  for(const target of [280,299]){
    const c=C.contourNearest(C.MAIN_GATE.shellLx,C.MAIN_GATE.lz);
    route(span(c.s,target,s=>[s,7.1,0]));
  }
});
test('Sixteen stair flights, shoulders and descents support a walking pirate',()=>{
  assert.equal(STAND_BANKS.flatMap(b=>b.stairs).length,16);
  for(const bank of STAND_BANKS) for(const s of bank.stairs) for(const dx of [-.5,0,.5]) {
    const flight=span(7.1,2.22,d=>[s+dx,d,d<=2.8?2.30:d>=6.16?0:null]);
    route(flight);
    route(flight.reverse());
  }
});
test('All banks have a continuous crosswalk, including the west seam and all seven boxes',()=>{
  assert.equal(STAND_BANKS.flatMap(b=>b.boxes).length,7);
  for(const bank of STAND_BANKS) {
    route(span(bank.stairs[0],bank.stairs.at(-1),s=>[s,2.22,2.30]));
    for(const [a,b] of bank.boxes){
      route(span(2.22,4,d=>[(a+b)*.5,d,2.30]));
      route(span(a+.9,b-.9,s=>[s,3.65,2.30]));
    }
  }
});
test('Twenty-four crew seats retain their reserved transforms above the third plank',()=>{
  assert.equal(C.COLISEUM_CREW_SEATS.length,24);
  for(const {x,y,z} of C.COLISEUM_CREW_SEATS) {
    assert.ok(Math.abs(F.areaDeckAt(x,z)-y)<.01);
    assert.ok(F.hitCollider(x,z,.45),'Crew bench should keep the occupied space clear');
  }
});
test('Each ordinary seating bank can also be stepped onto directly from the apron',()=>{
  for(const s of [316,107,186,254]){
    let prev;
    for(const d of [6.45,5.60,4.48,3.36,2.22]){
      const p=C.contourAt(s,d), [x,z]=CO.t2w(p.lx,p.lz), y=world.ground(x,z);
      assert.equal(F.hitCollider(x,z,.45),false,'Open row obstructed at '+s+', '+d);
      if(prev!=null) assert.ok(y-prev>.48 && y-prev<.60,'Bench rise '+(y-prev)+' at '+s+', '+d);
      prev=y;
    }
  }
});
