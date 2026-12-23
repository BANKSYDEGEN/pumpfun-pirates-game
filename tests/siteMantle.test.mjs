import test from 'node:test';
import assert from 'node:assert/strict';
import {setMaxListeners} from "node:events";
import * as T from 'three';
import {TOWERS,RISE,inWorld,local,towerClimb,towerFloor,localBlock} from '../js/island/areas/roostSite.js';
import {buildLighthouse} from '../js/lighthouseKit.js';
import {lighthouseWalk} from '../js/dock/lighthouseClimb.js';
import {createWalker,JUMP} from '../js/onfoot/walker.js';
import {createMotion} from '../js/viewMotion.js';

const doc=new EventTarget();
setMaxListeners(0,doc);
doc.activeElement=null;doc.querySelector=()=>null;doc.documentElement={classList:{contains:()=>false}};
doc.createElement=()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})});
globalThis.document=doc;globalThis.addEventListener=doc.addEventListener.bind(doc);
globalThis.localStorage={getItem:()=>null,setItem(){}};
const makeWalker=world=>{
  const canvas=new EventTarget(), scene=new T.Scene(), object=new T.Group();scene.add(object);
  return createWalker({canvas,camera:new T.PerspectiveCamera(),world,pirate:{object,update(){}},low:true});
};
function place(walker,x,z,y,yaw){
  walker.enter(x,z,yaw);const w=walker.w;
  Object.assign(w.body,{y,last:y,air:false,swim:false,airT:0,vy:0,wade:0});
  Object.assign(w,{y,camYaw:yaw,yaw,air:false,swim:false});
}
function loadInput(walker,kind){
  if(kind==='key'){
    let prevented=false;
    walker.onKey({code:'Space',repeat:false,preventDefault(){prevented=true;}},true);
    assert.ok(prevented);
  } else {
    // Controller A and touch Jump share this public entry point.
    walker.w.joy.on=kind==='pad';walker.w.joy.y=kind==='pad'?-1:0;walker.jump();
  }
}
const near=(a,b,eps=.001)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
test('actual red and blue Rook lockers support a deliberate pull-up, not ordinary movement',()=>{
  for(const tower of TOWERS){
    const y=tower.y+RISE,xz=inWorld(tower,4.2,-6.65),dir=[tower.s,0],yaw=Math.atan2(...dir);
    const plan=towerClimb(...xz,y,...dir);
    assert.ok(plan, tower.id);near(plan.land,y+.824);
    near(towerFloor(plan.x,plan.z,plan.land),plan.land);
    near(towerFloor(plan.x,plan.z,y),y);
    assert.ok(localBlock(...local(tower,plan.x,plan.z),RISE));
    assert.equal(towerClimb(...xz,y,-dir[0],0),null);
    let layer=null;
    const world={layer:y=>{layer=y;},ground:(x,z)=>towerFloor(x,z,layer)??tower.y,water:()=>null,
      blocked:(x,z)=>localBlock(...local(tower,x,z),(layer??tower.y)-tower.y),climb:towerClimb};
    const walker=makeWalker(world);
    place(walker,...xz,y,yaw);walker.w.keys.KeyW=true;
    for(let i=0;i<18;i++)walker.update(.016);
    near(walker.w.y,y);assert.ok(!walker.w.ride);
    place(walker,...xz,y,yaw);
    loadInput(walker,tower.blue?'pad':'key');walker.update(.016);assert.ok(walker.w.ride?.mantle);
    const motion=createMotion();motion.tick(.016,0,walker.w,{},'foot');assert.equal(motion.kind,'mantle');
    for(let i=0;i<46;i++)walker.update(.016);
    near(walker.w.y,plan.land);assert.equal(walker.w.ride,null);assert.ok(!walker.w.body.air);
    assert.equal(walker.w.jumps,0);
  }
});
test('outside Rook rail stays solid when walking and vault ends in a gravity-driven fall',()=>{
  for(const tower of TOWERS){
    const y=tower.y+RISE,xz=inWorld(tower,2.65,8.13),dir=[tower.s,0],yaw=Math.atan2(...dir);
    const plan=towerClimb(...xz,y,...dir);assert.ok(plan,tower.id);assert.equal(plan.land,null);
    assert.ok(localBlock(...local(tower,plan.contactX,plan.contactZ),RISE));
    assert.equal(towerFloor(plan.x,plan.z,plan.top),null);
    let layer=null;
    const walker=makeWalker({layer:y=>{layer=y;},ground:(x,z)=>towerFloor(x,z,layer)??tower.y,water:()=>null,
      blocked:(x,z)=>localBlock(...local(tower,x,z),(layer??tower.y)-tower.y),climb:towerClimb});
    place(walker,...xz,y,yaw);loadInput(walker,'touch');walker.update(.016);
    for(let i=0;i<42;i++)walker.update(.016);
    assert.ok(walker.w.body.air&&walker.w.body.vy<0);
    assert.ok(walker.w.y>y-.5,'no teleport to ground');
    for(let i=0;i<86;i++)walker.update(.016);
    assert.equal(walker.w.body.air,false);near(walker.w.y,tower.y);
  }
});
test('rendered lighthouse gallery and spiral vault on both Harbor towers, High and Low',()=>{
  const opts=[{height:20,climbable:true},{height:14,base:'apron',sandWalk:{entryY:.38}}];
  for(const opt of opts)for(const low of [false,true]){
    const mesh=buildLighthouse({...opt,low,yaw:.37});
    mesh.position.set(18,3,-8);mesh.rotation.y=.64;mesh.updateMatrixWorld(true);
    const walk=lighthouseWalk(mesh),g=mesh.userData.gallery;
    const body=mesh.getObjectByName('lh_body');assert.ok(body.geometry.attributes.position.count>0);
    const candidates=[localMid(walk.top,g.topLand,g.railR-.53,mesh.position,Math.PI/2)];
    function localMid(point,oldR,newR,center,rot){
      const a=(point.x-center.x)/oldR,b=(point.z-center.z)/oldR;
      return {x:center.x+(a*Math.cos(rot)-b*Math.sin(rot))*newR,
        z:center.z+(a*Math.sin(rot)+b*Math.cos(rot))*newR,y:point.y};
    }
    for(const p of [.22,.59])candidates.push(walk.point(p));
    for(const q of candidates){
      const r=Math.hypot(q.x-mesh.position.x,q.z-mesh.position.z),dx=(q.x-mesh.position.x)/r,dz=(q.z-mesh.position.z)/r;
      const from=walk.surface(q.x,q.z,q.y);assert.ok(from);
      const p=walk.climb(q.x,q.z,q.y,dx,dz);assert.ok(p,`${opt.height} ${low} ${from.kind}`);
      assert.ok(walk.blocked(p.x,p.z,q.x,q.z,q.y));assert.equal(walk.climb(q.x,q.z,q.y,-dx,-dz),null);
      assert.equal(walk.climb(q.x,q.z,q.y-5,dx,dz),null);
      assert.equal(p.land,null);assert.ok(p.top>q.y+1.12);
      let layer=null;const walker=makeWalker({
        layer:y=>{layer=y;},ground:(x,z)=>walk.surface(x,z,layer)?.y??0,water:()=>null,
        blocked:(x,z,px,pz)=>walk.blocked(x,z,px,pz,layer)||false,climb:walk.climb});
      place(walker,q.x,q.z,q.y,Math.atan2(dx,dz));loadInput(walker,'touch');walker.update(.016);
      assert.ok(walker.w.ride?.mantle);
      for(let i=0;i<42;i++)walker.update(.016);
      assert.ok(walker.w.body.air&&walker.w.body.vy<0);
    }
  }
});
test('ordinary jumps use the shared regular height and a downed climber returns safely to original support',()=>{
  const ground={ground:()=>0,water:()=>null,blocked:()=>false,climb:()=>null};
  const w=makeWalker(ground);place(w,0,0,0,0);w.jump();w.update(.016);
  assert.equal(w.w.jumps,1);assert.ok(w.w.body.air);assert.equal(JUMP.h,1.43);
  ground.climb=()=>({x:0,z:1,top:1.2,land:1.03});
  place(w,0,0,0,0);w.jump();w.update(.016);assert.ok(w.w.ride?.mantle);
  w.w.down=true;w.update(.016);assert.equal(w.w.ride,null);near(w.w.y,0);near(w.w.z,0);
});
