import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fakeDom} from './helpers/fakeDom.mjs';
fakeDom({search:'?coast=1&plaza=2'});
const F=await import('../js/island/foot.js');
const {CO:{SWIM_COVE:C,t2w}}=F;
const {Kit,M}=await import('../js/island/kit.js');
const {shoreClear,boardwalkAt,swimJetty}=await import('../js/island/westBeachLanding.js');
const {newBody,placeBody,stepBody}=await import('../js/onfoot/physics.js');
const J=C.jetty;
const at=(x,z)=>F.coveDeckAt(...t2w(x,z));

const route=[[-166.5,0],[-168.1,-2.4],[-173.45,-8.2],[-176.86,-12.54],[-179.33,-17.5],[-180.8,-23],[-182,-29],[-183.35,-35],[-184.76,-40],[-186.1,-42.97],[-187.84,-44.9],[-190,-45.87],[-191.45,-46],[-194,-46]];
test('the west bend has a continuous walking surface and excludes vegetation from the path and pool',()=>{
  let y=2.95;
  for(let i=1;i<route.length;i++){
    const [a,b]=route[i-1],[x,z]=route[i];
    for(let k=0;k<=64;k++){
      const u=a+(x-a)*k/64,v=b+(z-b)*k/64,h=boardwalkAt(u,v);
      assert.ok(Number.isFinite(h)&&Math.abs(h-y)<.02,[u,v,h,y].join(','));
      assert.ok(Math.abs(at(u,v)-h)<.001);
      assert.ok(F.Htri(...t2w(u,v))<=h+.02,[u,v,h].join(','));
      for(const d of [-2,0,2])assert.ok(shoreClear(u+d,v));
      y=h;
    }
  }
  for(let i=0;i<64;i++)assert.ok(shoreClear(C.lx+C.ax*Math.cos(i),C.lz+C.az*Math.sin(i)));
  assert.equal(shoreClear(-150,-48),false);
  assert.equal(boardwalkAt(-180,-40),null);
});

for(const low of [false,true])test((low?'Low':'High')+' risers, board and path match rendered timber at boot height',()=>{
  const k=new Kit();
  swimJetty(k,(x,z,a,fn)=>k.at(M(x,0,z,a),fn),F.Htri,low,true);
  assert.equal(k.pn,36);
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
  const meshes=[...k.b].filter(([b])=>b==='toon'||b.startsWith('toon:')).flatMap(([,parts])=>parts).map(g=>new T.Mesh(g,mat));
  const compare=(x,z,tol=.007)=>{
    const ray=new T.Raycaster(new T.Vector3(x,9,z),new T.Vector3(0,-1,0));
    const y=ray.intersectObjects(meshes,false)[0]?.point.y;
    assert.ok(Math.abs(y-at(x,z))<tol,[x,z,y,at(x,z)].join(','));
  };
  for(let i=0;i<10;i++){
    const x=J.lx1-.4*(i+.5);
    for(const offset of [-.68,0,.68])compare(x,J.lz+offset);
    assert.ok(Math.abs(at(x-.4,J.lz)-at(x,J.lz)-.20)<1e-5);
  }
  for(const x of [-200.1,-217.3,-219.5,-221.5,-222.6,-224.44,-225.86])compare(x,J.lz,.025);
  for(let i=1;i<route.length;i++){
    const [x,z]=route[i],[a,b]=route[i-1];
    compare((x+a)/2,(z+b)/2,.027);
  }
  assert.equal(at(-224,J.lz+.51),null);
  assert.equal(at(-226.1,J.lz),null);
});

test('running off the springboard enters deep water, splashes once and returns via the ladder',()=>{
  const world={ground:(x,z)=>F.coveDeckAt(x,z)??F.H(x,z),water:F.waterAt};
  const body=newBody(),events=[];
  placeBody(body,world,...t2w(-225.94,J.lz));
  assert.equal(body.swim,false);
  const frame=(x,z,speed=6)=>{const e=stepBody(body,world,...t2w(x,z),1/60,speed);if(e)events.push(e);};
  for(let i=0;i<90;i++)frame(-226.04-.10*i,J.lz);
  assert.deepEqual(events,['fall','splash']);
  assert.ok(body.swim&&body.surf===C.y);
  for(let i=1;i<=50;i++)frame(-234.94,J.lz-i*.10);
  for(let i=1;i<=252;i++)frame(-234.94+i*.10,J.lz-5);
  for(let i=1;i<=100;i++)frame(-209.74,J.lz-5+Math.min(5,i*.07),4.2);
  assert.ok(!body.swim&&!body.air&&Math.abs(body.y-J.y)<.01);
});

test('four accessible porches meet the actual harbor deck and keep open water outside their footprints',()=>{
  F.buildCoast(new Proxy({}, {get:()=>[0,0,1,1]}),true,[]);
  for(const [x,from,to] of [[-205.14,-2,-5.34],[-229.81,-2,-5.19],[-281.59,-2,-11.57],[-253.057,6,11.9]]){
    let y=2.95;
    for(let i=1;i<=64;i++){
      const z=from+(to-from)*i/64,[X,Z]=t2w(x,z),h=F.areaDeckAt(X,Z);
      assert.ok(Number.isFinite(h)&&Math.abs(h-y)<.45,[x,z,h,y].join(','));
      assert.ok(!F.hitCollider(X,Z),[x,z].join(','));
      y=h;
    }
  }
  assert.equal(F.areaDeckAt(...t2w(-248,8)),null);
});
