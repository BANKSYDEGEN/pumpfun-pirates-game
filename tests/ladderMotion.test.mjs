import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const T=await import('three');
const {swimPose,rungOffset}=await import('../js/onfoot/swimPose.js');
const {mountDeckSurface}=await import('../js/dock/deckWalk.js');
const {lookoutRoute}=await import('../js/lookoutRoute.js');

test('rung targets stay put through the support half of a stride',()=>{
  for(let i=-40;i<=40;i++){
    const t=i/100;
    assert.ok(Math.abs(t+rungOffset(t))<1e-10);
    assert.ok(Math.abs(rungOffset(t+20)-rungOffset(t))<1e-10);
  }
});
for(const sex of ['male','female'])test(sex+' ladder grip follows the same rung in either travel direction',()=>{
  const bytes=readFileSync(new URL('../assets/pirates/pirate_'+sex+'_v7_lo.glb',import.meta.url));
  const gl=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  const ns=gl.nodes.map(n=>{
    const b=new T.Bone();b.name=n.name;
    if(n.translation)b.position.fromArray(n.translation);
    if(n.rotation)b.quaternion.fromArray(n.rotation);
    return b;
  });
  gl.nodes.forEach((n,i)=>n.children?.forEach(c=>ns[i].add(ns[c])));
  const scene=ns[14], p={root:scene,scene};scene.scale.setScalar(1.25);
  function at(step,over=0){
    scene.position.y=step*.30;
    swimPose(p,'ladder',.15,0,0,{ladderStep:step,ladderSpacing:.30,ladderOver:over});
    p.post();scene.updateMatrixWorld(true);
    for(const b of ns)assert.ok(Math.abs(b.quaternion.length()-1)<1e-5);
    return p._swRig.B['forearm.L'].localToWorld(new T.Vector3(.12,0,0));
  }
  const a=at(.55),b=at(.8);
  assert.ok(a.distanceTo(b)<.015,JSON.stringify({a,b}));
  const c=at(1.65);
  assert.ok(c.y>a.y+.15);
  assert.ok(at(.55).distanceTo(a)<1e-6);
  at(1,.5);at(1,1);
  assert.equal(swimPose(p,'idle',.2),false);
});

test('reversing on the mast retraces the same phase and releases pose data',()=>{
  const L=lookoutRoute({mast:0,floor:0,top:10});
  const a=L.path[0], w={...a,body:{}},object={userData:{swimK:.25}};
  const meta={captainRoute:{lower:{},path:[a],stand:a,door:{width:2,z:-5}},walkInfo:{deckY:()=>0,half:()=>3},lookoutRoute:L};
  const surface=mountDeckSurface(meta,{x:0,y:0,z:0,yaw:0},()=>w);
  const cancel=surface.lookoutRide(w,object,false);
  for(let i=0;i<20;i++)w.ride(.05);
  const phase=object.userData.ladderStep;
  assert.ok(Math.abs(phase-w.y/L.spacing)<1e-6);
  w.ride(.05);cancel.reverse();w.ride(.05);
  assert.ok(Math.abs(object.userData.ladderStep-phase)<1e-6);
  cancel();
  assert.equal(w.ride,null);
  assert.deepEqual(object.userData,{swimK:.25});
});

test('lagoon climb uses the standard dock rungs, steps onto the deck and restores the previous pose',async()=>{
  const {createLadders}=await import('../js/dock/ladders.js');
  const w={x:4,y:0,z:1,camYaw:0,active:true,keys:{KeyW:true},body:{swim:true}};
  const userData={swimK:.1}, walker={w}, pirate={object:{userData}};
  const layout={CO:{},decks:[],footToHarbor:(x,z)=>[x,z]};
  const lagoon={x:4,z:1,y:2,dock:{x:2}};
  const world={blocked:()=>false,ground:()=>2};
  const ladders=createLadders({walker,layout,world,pirate,lagoon});
  assert.ok(ladders.climb(ladders.list[0]));
  let crossedLip=false;
  for(let i=0;i<120 && w.ride;i++) {
    if(w.ride(1/30)==='done')break;
    assert.equal(userData.ladderSpacing,.32);
    if(userData.ladderOver>0)crossedLip=true;
    else assert.ok(Math.abs(userData.ladderStep-(Math.min(w.y,2)-1.79)/.32)<1e-5);
  }
  assert.ok(crossedLip);
  assert.equal(w.ride,null);
  assert.deepEqual([w.x,w.y,w.z],[2,2,1]);
  assert.deepEqual(userData,{swimK:.1});
});
