import test from 'node:test';
import assert from 'node:assert/strict';
import { lighthouseGallery, lighthouseWalk, spiralSection } from '../js/dock/lighthouseClimb.js';

const gallery=lighthouseGallery(20,Math.PI/2), matrixWorld={elements:[0,0,-1,0,0,1,0,0,1,0,0,0,108,2.418,118,1]};
const make=()=>lighthouseWalk({userData:{gallery},matrixWorld});

test('only the causeway lighthouse has a walking surface; overhead coils do not catch swimmers below',()=>{
  assert.equal(lighthouseWalk(null),null);
  assert.equal(lighthouseWalk({userData:{}}),null);
  const L=make(), upper=L.point(.66), sameXY=L.point(.16);
  assert.ok(Math.abs(upper.y-sameXY.y)>10);
  assert.equal(L.surface(upper.x,upper.z,0),null);
  assert.equal(L.surface(upper.x,upper.z,null),null);
  assert.ok(Math.abs(L.surface(upper.x,upper.z,upper.y).y-upper.y)<.001);
  assert.ok(Math.abs(L.surface(upper.x,upper.z,sameXY.y).y-sameXY.y)<.001);
  assert.equal(L.surface(108,118,L.top.y),null,'lantern room remains solid');
});

test('physical 2-turn spiral permits adjacent treads in both directions and blocks stepping over the side',()=>{
  const L=make(), top=L.point(1), N=480;
  assert.equal(gallery.turns,2);
  assert.ok(gallery.floor/gallery.steps<.235);
  assert.ok(L.deck(top.x,top.z,top.y));
  for (const seq of [Array.from({length:N+1},(_,i)=>i/N),Array.from({length:N+1},(_,i)=>1-i/N)]) {
    let prev=L.point(seq[0]), y=prev.y;
    for (const t of seq.slice(1)) {
      const p=L.point(t), hit=L.surface(p.x,p.z,y);
      assert.equal(L.blocked(p.x,p.z,prev.x,prev.z,y),false);
      assert.ok(hit && Math.abs(hit.y-y) <= .232);
      y=hit.y; prev=p;
    }
    assert.ok(Math.abs(y-L.point(seq.at(-1)).y)<.001);
  }
  for (const t of [.16,.34,.65,.83]) {
    const p=L.point(t), q=spiralSection(gallery,t), k=(q.r+q.half+.22)/q.r;
    assert.equal(L.blocked(108+(p.x-108)*k,118+(p.z-118)*k,p.x,p.z,p.y),true);
  }
  assert.equal(L.blocked(108,118,top.x,top.z,top.y),true);
});

test('camera stops at masonry or lantern glass and leaves an outward view free',()=>{
  const L=make(), p=L.top, obj=(x,y,z)=>({x,y,z,set(x,y,z){Object.assign(this,{x,y,z});}});
  const a=obj(115,p.y+2,p.z); L.camera(a,p.x,p.y+1.5,p.z);
  assert.ok(a.x<108-gallery.lanternR && a.x>=p.x);
  const b=obj(p.x-8,p.y+5,p.z); L.camera(b,p.x,p.y+1.5,p.z);
  assert.equal(b.x,p.x-8);
});
