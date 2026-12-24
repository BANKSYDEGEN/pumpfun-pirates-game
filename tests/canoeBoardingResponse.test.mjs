import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fakeDom} from './helpers/fakeDom.mjs';
import {createCanoe} from '../js/dock/canoe.js';
import {seatCanoeRider} from '../js/onfoot/canoeSeat.js';
import {createFollowers} from '../js/onfoot/followers.js';
import {createPetFollower} from '../js/onfoot/pets.js';
import {PirateGLB} from '../js/pirateGLB.js';

function launch(t){
  const {doc}=fakeDom(),create=doc.createElement;
  doc.baseURI='file:///';
  doc.createElement=tag=>{
    const el=create(tag);
    if(tag==='canvas')el.getContext=()=>new Proxy({}, {get:(_,k)=>
      k==='getImageData'?(_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):
      k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});
    return el;
  };
  t.mock.method(PirateGLB,'create',()=>new Promise(()=>{}));
  const scene=new T.Scene(),w={x:196,y:2,z:16,yaw:0,active:true,jumps:0},walker={w};
  const counts={ground:0,water:0,blocked:0,far:0,boarding:0},dry=(x,z)=>Math.abs(x-196)<=1.2&&Math.abs(z-16)<=2;
  const layout={harborToFoot:(x,z)=>[x,z],footToHarbor:(x,z)=>[x,z],FM:{H:()=>-4},
    CO:{PIERS:[{k:2,lx:226}],t2w:(x,z)=>[x,z]},decks:[{id:'jetty3',y:2}]};
  const world={deckAt(x,z){if(x>600)counts.far++;return dry(x,z)?2:null;},
    ground(x,z){counts.ground++;return dry(x,z)?2:-4;},water(x,z){counts.water++;return dry(x,z)?null:0;},
    blocked(){counts.blocked++;return false;},canoeHydro:()=>0};
  const s={x:1000,z:100,yaw:0,alive:true,anchor:true};
  const docking={mode:'docked',berths:Array.from({length:14},(_,i)=>({x:650+i,z:32,ashore:{x:650+i,y:2,z:32}}))};
  const pirate={object:new T.Group(),figure:{userData:{gear:{parrot:'none'}}},update(){}};
  const life=[100,100,100],away=[];
  const crewF=createFollowers({scene,world,walker,low:true,stageLocal:true,shoreRoster:{health:i=>life[i]},onActive:v=>away.push(v)});
  const petF=createPetFollower({scene,world,low:true});
  t.after(()=>{crewF.dispose();petF.dispose();});
  const canoe=createCanoe({scene,layout,walker,pirate,world,crewF,petF,low:true,
    swimHullAt:()=>()=>false,onBoard(){counts.boarding++;}});
  const ctx={s,docking,walker,walkerExit(){w.active=false;crewF.exit();petF.exit();},
    goAshoreAt(x,z,yaw){Object.assign(w,{x,z,yaw,y:2,active:true});crewF.enter();petF.enter(w);}};
  const tick=()=>canoe.tick(1/60,{s,pirateObj:pirate.object});
  return {s,w,crewF,petF,pirate,life,counts,ctx,tick,canoe,docking,world,away};
}

test('boarding seats an existing shore crew without any new formation or terrain checks',t=>{
  const {crewF,petF,w,life,pirate,counts,ctx,tick,canoe,docking,s,away}=launch(t);
  for(let i=0;i<5;i++)crewF.prepareNext();
  crewF.enter();petF.enter(w);
  assert.ok(counts.ground>0&&counts.blocked>0);
  life[1]=0;
  const scans=t.mock.method(pirate.object,'traverse');
  const first={...counts};
  assert.ok(canoe.act('boardWestCanoe',ctx));
  assert.equal(counts.ground,first.ground);assert.equal(counts.water,first.water);
  assert.equal(counts.blocked-first.blocked,1,'only the live pier approach is revalidated');
  assert.equal(counts.boarding,1);
  assert.deepEqual(away,[true,false,true], "crew away lifecycle is preserved when seated");
  assert.equal(canoe.act('boardWestCanoe',ctx),false);
  assert.equal(counts.boarding,1);
  const hull=t.mock.method(canoe.mesh,'updateWorldMatrix');
  for(let i=0;i<10;i++)tick();
  assert.equal(hull.mock.callCount(),10);
  assert.equal(scans.mock.callCount(),10,'no extra pet lookup on the unrigged model');
  assert.deepEqual(crewF.list.map(c=>c.shoreSlot),[0,2]);
  assert.ok(crewF.list.every(c=>c.p.object.visible&&c.p.object.userData.canoeSeat));
  assert.equal(canoe.prompts({s,docking,onFoot:false,W:w}).a.tag,'landPier');
  assert.equal(counts.far,0,'no distant berth floor probes');
  assert.ok(canoe.act('landPier',ctx));
  assert.ok(w.active&&crewF.active&&counts.ground>first.ground);
  assert.ok(crewF.list.every(c=>!c.p.object.userData.canoeSeat));
  assert.ok(canoe.act('boardPierCanoe',ctx));
  assert.equal(counts.boarding,2);
  assert.equal(away.at(-1),true);
  crewF.exit();assert.equal(away.at(-1),false);
});

test('deck launch and swim entry resample each wet cell once and refuse stale prompts',t=>{
  const {w,s,ctx,counts,tick,canoe,docking,world,crewF}=launch(t);
  docking.mode='sea';
  assert.ok(canoe.launchFromDeck(s,docking,{x:s.x+5,z:s.z,side:1}));
  assert.equal(counts.water,9);assert.equal(counts.boarding,0);
  Object.assign(w,{x:canoe.state.cx+1.35,z:canoe.state.cz,y:-1.12,swim:true});
  assert.equal(canoe.prompts({s,docking,onFoot:true,W:w}).a.tag,'boardCanoeWater');
  assert.equal(counts.water,13);
  const dry=world.blocked;
  world.blocked=()=>true;
  assert.equal(canoe.act('boardCanoeWater',ctx),false);
  assert.equal(counts.boarding,0);assert.ok(w.active);
  world.blocked=dry;
  assert.ok(canoe.act('boardCanoeWater',ctx));assert.equal(counts.boarding,1);
  const before={...counts};
  for(let i=0;i<5;i++){crewF.prepareNext();tick();}
  assert.deepEqual(counts,before,'crew arriving late are seated without a dry placement search');
  assert.equal(crewF.list.filter(c=>c.p.object.visible).length,2);
  assert.ok(!crewF.list[2].p.object.visible);
});

test('seated riders reuse the bone lookup while following live motion and rig replacement',t=>{
  const object=new T.Group(),boat=new T.Group(),hip=new T.Bone();
  hip.name='root';object.add(hip);
  const actor={object,figure:{userData:{v4:{}}}};
  const walks=t.mock.method(object,'traverse');
  for(let i=0;i<50;i++){
    hip.position.y=.05*i;
    seatCanoeRider(actor,boat,.55,1/60);
    assert.ok(Math.abs(object.position.y+hip.position.y-.425)<1e-8);
  }
  assert.equal(walks.mock.callCount(),1);
  const next=new T.Bone();next.name='root';next.position.y=.77;
  hip.removeFromParent();object.add(next);
  seatCanoeRider(actor,boat,.55,1/60);
  assert.equal(walks.mock.callCount(),2);
  actor.figure.userData.v4={};
  seatCanoeRider(actor,boat,.55,1/60);
  assert.equal(walks.mock.callCount(),3);
  assert.ok(Math.abs(object.position.y+.77-.425)<1e-8);
});

test('an equipped pet keeps one visible copy when it finishes loading on the bow',async t=>{
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  let ready;
  t.mock.method(GLTFLoader.prototype,'loadAsync',()=>new Promise(r=>{ready=r;}));
  const {pirate,ctx,tick,canoe,petF,counts}=launch(t);
  const bound=new T.Group(),rig={root:new T.Group(),items:{shoulder:{obj:bound}}};
  pirate.figure.userData={gear:{parrot:'pet_cat'},v4:rig};
  assert.ok(canoe.act('boardWestCanoe',ctx));
  tick();assert.ok(bound.visible);assert.equal(petF.mesh,null);
  const cat=new T.Mesh(new T.BoxGeometry(.25,.25,.35),new T.MeshBasicMaterial());
  ready({scene:cat});await new Promise(r=>setImmediate(r));
  tick();
  assert.ok(petF.mesh?.visible);assert.equal(bound.visible,false);
  assert.ok(petF.mesh.position.distanceTo(new T.Vector3(0,.40,1.60).applyMatrix4(canoe.mesh.matrixWorld))<1e-6);
  assert.equal(counts.ground,0);
  canoe.clearAll(ctx.s);
  assert.equal(petF.mesh.visible,false);assert.equal(bound.visible,true);
});
