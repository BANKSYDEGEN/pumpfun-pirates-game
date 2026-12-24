import '../helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import test from 'node:test';
import assert from 'node:assert/strict';
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');
KIT.ready=true;
const {compilePreview,TRAITS}=await import('../../js/upgradeVisuals.js');
const {pvpSkin}=await import('../../js/pvpSkins.js');
const {disposeShip}=await import('../../js/ships.js');

import {createShipSwimHull,hullSection} from '../../js/dock/shipSwimHull.js';

for(const quality of ['low','high']) for(let tier=0;tier<TRAITS.hull.length;tier++)
test(quality+' '+TRAITS.hull[tier].name+' blocks bow, stern and sides; below keel and outside rope remain clear',()=>{
  const mesh=compilePreview({hull:tier,cannons:8,sails:tier},{pvp:true,quality,skin:pvpSkin(tier===6?'golden':'classic'),flagMap:new T.Texture()});
  const group=new T.Group();group.add(mesh);mesh.position.set(30,.28,-14);mesh.rotation.y=.29+tier*.61;mesh.userData.body.rotation.z=.084;
  const ship={mesh,alive:true,x:30,z:-14};const solid=createShipSwimHull();solid.prepare(ship,null,30,-14);
  const ud=mesh.userData,raw=ud.swimHull;
  const src=ud.body.getObjectByName('pvpLift')||ud.body;
  const at=(x,y,z)=>src.localToWorld(new T.Vector3(x,y,z)).toArray();
  try{
    assert.equal(solid.count,1);
    for(const [x,z] of [[0,raw.z0+.18],[0,raw.z1-.3],[0,0],[1.03,0],[-1.03,0]]){
      const {keel,rim}=hullSection(ud,z),y=(keel+rim)/2-.08;
      assert.equal(solid.blocked(...at(x,y,z)),true,'section '+x+'/'+z+' solid');
      assert.equal(solid.blocked(...at(x,keel-2.2,z)),false,'room to dive below keel');
    }
    for(const z of [raw.z0-1,raw.z1+1])assert.equal(solid.blocked(...at(0,0,z)),false,'no invisible overly long hull');
    const width=hullSection(ud,0).shape.halfW(.5);
    const [ax,ay,az]=at(0,hullSection(ud,0).rim+2,0);
    for(const side of [1,-1]){
      const [px,,pz]=at(side*(width+1.7),hullSection(ud,0).rim+2,0);
      assert.ok(!solid.blocksMove(ax,ay,az,px,pz),'ordinary above-deck movement remains free');
      assert.ok(solid.blocksMove(ax,ay,az,px,pz,true),'peer hull has no unsanctioned drop through the top');
      assert.ok(!solid.blocksMove(px,ay,pz,ax,az,true),'exiting an overlap remains possible');
    }
    assert.equal(solid.blocked(...at(width+1,0,0)),false,'room to touch outside the boarding rope');
    const bay=ud.walkInfo.boardingBay;
    if(bay)assert.equal(solid.blocked(...at(ud.walkInfo.half(bay.z)+1,0,bay.z)),false,'rope-side water remains reachable');
    const [x,y,z]=at(0,0,0),w={x,y,z,speed:8};
    assert.equal(solid.recover(w,()=>true),true);
    assert.equal(solid.blocked(w.x,w.y,w.z),false);assert.equal(w.y,y);
  }finally{disposeShip(mesh);}
});

test('peer visibility, transforms and moving overlaps follow the live model and deduplicate own hull',()=>{
  const group=new T.Group(),mesh=new T.Group(),body=new T.Group(),lift=new T.Group();lift.name='pvpLift';group.add(mesh);mesh.add(body);body.add(lift);
  mesh.userData.body=body;lift.position.y=.8;lift.scale.set(1.7,1.3,1.2);mesh.rotation.y=Math.PI/2;mesh.position.set(-3,0,5);
  const shape={halfW:t=>4*(.9-.6*t),keel:()=>-3};
  mesh.userData.swimHull={shape,tAt:z=>(z+9)/18,rim:()=>2.4,z0:-9,z1:9,maxReach:20};
  const peer={ship:{mesh,alive:true,x:-3,z:5}},map=new Map([['peer',peer]]),solid=createShipSwimHull();
  const center=()=>lift.getWorldPosition(new T.Vector3()).toArray();
  solid.prepare(peer.ship,map,-3,5);assert.equal(solid.count,1);assert.ok(solid.blocked(...center()));
  assert.equal(solid.blocked(-3,.8,40),false);
  const [x,y,z]=center(),w={x,y,z};
  assert.ok(solid.recover(w,(x,y,z)=>z<4),'alternate wet exit when pier blocks other side');
  assert.ok(w.z<4&&!solid.blocked(w.x,w.y,w.z));
  const lens=new T.Vector3(x,y,z+8),out=new T.Vector3(x,y,z-8);solid.clampCamera(out,lens.x,lens.y,lens.z);
  assert.ok(out.z>z&&out.z<lens.z&&!solid.blocked(out.x,out.y,out.z,false));
  mesh.position.x+=20;peer.ship.x+=20;solid.prepare(null,map,17,5);assert.ok(solid.blocked(...center()));assert.ok(!solid.blocked(x,y,z));
  mesh.visible=false;solid.prepare(null,map,17,5);assert.equal(solid.count,0);
  mesh.visible=true;peer.ship.sinking=true;solid.prepare(null,map,17,5);assert.equal(solid.count,0);
});

test('only occupied berth end-guide rendering removed; recovery art and dynamic berth labels remain',()=>{
  const world=readFileSync(new URL('../../js/dock/world.js',import.meta.url),'utf8');
  const dock=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
  assert.doesNotMatch(world,/harbor-berth-slot-ends|createBerthEnds/);
  assert.match(world,/if \(recovery\) addBerthRecoveryArt/);
  assert.match(dock,/signs\.tick\(dt, berthNameForSign\)/);
  assert.match(dock,/onFoot&&!deckWalk&&!shipHull\?\.inHull/);
});

test('free-dive movement sweeps into the actual hull and cannot surface until the player clears underneath it',async()=>{
  const {createFreeSwim}=await import('../../js/onfoot/freeSwim.js');
  const scene=new T.Group(),mesh=new T.Group();
  scene.add(mesh);
  mesh.userData.swimHull={shape:{halfW:t=>Math.max(.6,2.7*(1-.85*t**7)),keel:()=>-3.8},
    tAt:z=>(z+7)/14,rim:()=>2,z0:-7,z1:7,maxReach:15};
  const collider=createShipSwimHull(),ship={mesh,alive:true,x:0,z:0};
  collider.prepare(ship,null,0,7);
  const w={x:0,y:-.65,z:8.8,speed:0,camYaw:Math.PI,yaw:Math.PI,keys:{KeyW:false},body:{swim:true},active:true};
  const world={water:()=>0,ground:()=>-16,blocked:()=>false,diveBlocked:(x,y,z,cam)=>collider.blocked(x,y,z,!cam)};
  const swim=createFreeSwim({w,world,swimSpeed:6});
  assert.ok(swim.enter());
  for(let i=0;i<70;i++)swim.swimStep(.03);
  w.keys.KeyW=true;
  for(let i=0;i<85;i++)swim.swimStep(.03);
  assert.ok(w.z>7&&!collider.blocked(w.x,w.y,w.z),'blocked at submerged bow');
  w.keys.KeyW=false;
  for(let i=0;i<2;i++){swim.diveDeeper();for(let j=0;j<60;j++)swim.swimStep(.03);}
  assert.ok(w.y<-5);
  w.keys.KeyW=true;
  for(let i=0;i<42;i++)swim.swimStep(.03);
  assert.ok(Math.abs(w.z)<3,'passes beneath tapered keel when deep enough');
  w.keys.KeyW=false;swim.rise();
  for(let i=0;i<90;i++)swim.swimStep(.03);
  assert.ok(swim.active&&w.y<-4);
  assert.equal(swim.prompts().a.label,'SWIM OUT TO SURFACE');
  w.camYaw=Math.PI/2;w.keys.KeyW=true;
  for(let i=0;i<150;i++)swim.swimStep(.03);
  assert.equal(swim.active,false,'surfacing works after clearing the side');
});

test('actual Harbor-style AI ship uses its hull, deduplicates player/peer mirrors and never creates invisible boxes',async()=>{
  const {buildShip,ENEMY_SCHEMES}=await import('../../js/ships.js');
  const scene=new T.Group();
  const actual=buildShip({scheme:ENEMY_SCHEMES[0],len:17,beam:5,depth:3.2,cannonsPerSide:3,light:true,flagMap:new T.Texture()});
  scene.add(actual);actual.position.set(10,0,20);actual.rotation.y=.85;
  const bot={alive:true,mesh:actual,x:10,z:20},empty={alive:true,mesh:new T.Group(),x:10,z:20};
  scene.add(empty.mesh);
  const hull=createShipSwimHull(),bots=new Map([['enemy',bot],['no-model',empty]]);
  try{
    hull.prepare(null,null,10,20,bots);
    assert.equal(hull.count,1);assert.ok(hull.blocked(10,0,20));
    const peers=new Map([['duplicate',{ship:bot}]]);
    hull.prepare(bot,peers,10,20,bots);
    assert.equal(hull.count,1,'same real mesh is never processed twice');
    hull.prepare(null,null,270,20,bots);assert.equal(hull.count,0,'far AI skipped');
    actual.visible=false;hull.prepare(null,null,10,20,bots);assert.equal(hull.count,0);
    actual.visible=true;bot.sinking=.01;hull.prepare(null,null,10,20,bots);assert.equal(hull.count,0);
  }finally{disposeShip(actual);}
});
