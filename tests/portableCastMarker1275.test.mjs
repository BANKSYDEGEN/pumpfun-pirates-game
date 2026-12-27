import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {createPortableFishing,createPortableCastMarker,findPortableCast} from '../js/dock/portableFishing.js';

function fixture(platform='shore'){
 let clock=0,eligible=true,hasContext=true,forward=true,rear=true,obstacle=false,surface=0,requests=[],shown=[],caught=[];
 let me={x:0,y:2,z:0,yaw:0,speed:0,platform,armed:false};
 const water=(x,z)=>((forward&&z>2.5)||(rear&&z< -2.5))?surface:null;
 const ground=(x,z)=>obstacle&&z>1.1?12:-3;
 const ctx={me,water,ground,blocked:()=>false,toFoot:(x,z)=>[x-123,z+7],zone:()=> 'sea'};
 const context=()=>hasContext?ctx:null;
 const rod=createPortableFishing({context,eligible:()=>eligible,getIdentity:()=> 'isolated-no-account',now:()=>clock,
   request:async (a,b)=>{requests.push([a,b]);return {ok:false};},onCast:(m,p)=>shown.push(p),onCatch:c=>caught.push(c)});
 const tick=(t=0)=>{clock=t;rod.tick();};
 const ready=()=>{tick();assert.equal(rod.label(),'CAST FISHING POLE');assert.equal(rod.aim(context()),null);tick(120);return rod.aim(context());};
 return {me,ctx,rod,tick,ready,aim:()=>rod.aim(context()),requests,shown,caught,
   forward:v=>forward=v,rear:v=>rear=v,obstacle:v=>obstacle=v,surface:v=>surface=v,eligible:v=>eligible=v,context:v=>hasContext=v};
}

test('fresh preview agrees with actual signed-ticket target and is not a catch request',async()=>{
 for(const platform of ['shore','dock','ship_deck','canoe']){
  const f=fixture(platform);const p=f.ready();assert.deepEqual(p,findPortableCast(f.me,f.ctx).render);
  assert.deepEqual(f.requests,[]);assert.deepEqual(f.caught,[]);
  await f.rod.press();assert.equal(f.requests.length,1);assert.equal(f.requests[0][0],'inv_fish_bite');
  assert.deepEqual(f.shown,[p]);const actual=f.requests[0][1].cast;assert.equal(actual.platform,platform);assert.deepEqual(actual.target,{x:p.x-123,y:p.y,z:p.z+7});
  assert.equal(f.rod.phase,'idle');assert.equal(f.aim(),null);assert.deepEqual(f.caught,[]);
 }
});

test('backward automatic fallback remains; true obstruction changes the selected marker before casting',async()=>{
 const f=fixture();f.forward(false);const rear=f.ready();assert.ok(rear.z<0);assert.ok(Math.abs(Math.atan2(rear.x,rear.z))>=Math.PI*.5);
 // A better earlier candidate becomes valid within the old 300ms scan horizon.
 f.forward(true);const front=f.aim();assert.deepEqual(front,{x:0,y:0,z:14});
 // Blocking the forward arc restores rear fallback immediately, not the stale front mark.
 f.obstacle(true);const blocked=f.aim();assert.ok(blocked.z<0);assert.deepEqual(blocked,findPortableCast(f.me,f.ctx).render);
 f.obstacle(false);f.surface(.3);assert.deepEqual(f.aim(),{x:0,y:.3,z:14});assert.equal(f.requests.length,0);
 await f.rod.press();assert.deepEqual(f.shown,[{x:0,y:.3,z:14}]);assert.equal(f.requests.length,1);
});

test('marker hides immediately on turn, motion, armed pose, missing water, revoked gear or lost context; prompt/cast retained',async()=>{
 const f=fixture();assert.ok(f.ready());
 f.me.yaw=.7;assert.equal(f.aim(),null);assert.equal(f.rod.label(),'CAST FISHING POLE');
 f.tick(140);f.tick(450);assert.ok(f.aim());assert.deepEqual(f.aim(),findPortableCast(f.me,f.ctx).render);
 f.me.x+=.1;assert.equal(f.aim(),null);f.me.speed=1;assert.equal(f.aim(),null);
 f.me.speed=0;f.tick(800);f.tick(920);assert.ok(f.aim());
 f.me.armed=true;assert.equal(f.aim(),null);f.me.armed=false;
 f.me.swimming=true;assert.equal(f.aim(),null);f.me.swimming=false;
 f.context(false);assert.equal(f.rod.aim(null),null);f.tick(950);f.context(true);f.tick(1700);f.tick(1820);assert.ok(f.aim());
 f.eligible(false);assert.equal(f.aim(),null);f.eligible(true);f.forward(false);f.rear(false);assert.equal(f.aim(),null);
 await f.rod.press();assert.equal(f.requests.length,0);assert.equal(f.rod.label(),null);
 f.rear(true);f.tick(2500);f.tick(2620);assert.ok(f.aim());f.rod.reset();assert.equal(f.aim(),null);
});

test('cached offscreen fallback allocates no marker and performs zero extra terrain scans',()=>{
 const f=fixture();f.forward(false);assert.ok(f.ready());let waterCalls=0;
 const water=f.ctx.water;f.ctx.water=(x,z)=>{waterCalls++;return water(x,z);};
 const scene=new T.Scene(),mark=createPortableCastMarker(scene,T),cam=new T.PerspectiveCamera(55,1.6,.1,100);
 cam.position.set(0,3,0);cam.lookAt(0,0,10);cam.updateMatrixWorld(true);
 assert.equal(f.rod.aim(f.ctx,p=>mark.inView(p,cam)),null);assert.equal(waterCalls,0);assert.equal(scene.children.length,0);
 const back=findPortableCast(f.me,f.ctx).render;cam.lookAt(back.x,back.y,back.z);cam.updateMatrixWorld(true);const p=f.rod.aim(f.ctx,q=>mark.inView(q,cam));assert.ok(p);assert.ok(waterCalls>0);assert.deepEqual(p,findPortableCast(f.me,f.ctx).render);
 f.forward(true);assert.equal(f.rod.aim(f.ctx,q=>mark.inView(q,cam)),null,'new first choice is offscreen: do not show stale fallback');
});

test('one depth-tested cached ring uses exact waterline and does not allocate until visible or mutate game art',()=>{
 const scene=new T.Scene();const marker=createPortableCastMarker(scene,T);marker.update(null);assert.equal(scene.children.length,0);
 marker.update({x:1,y:2,z:3});assert.equal(scene.children.length,1);const ring=scene.children[0],geo=ring.geometry,mat=ring.material;
 assert.equal(ring.name,'portable-cast-target');assert.equal(ring.position.y,2.09);assert.equal(ring.visible,true);assert.equal(ring.rotation.x,-Math.PI/2);
 assert.equal(geo.index.count/3,48);assert.equal(mat.depthTest,true);assert.equal(mat.depthWrite,false);assert.equal(ring.renderOrder,6);
 marker.update(null);assert.equal(ring.visible,false);marker.update({x:4,y:5,z:6});assert.equal(scene.children.length,1);assert.equal(ring.geometry,geo);assert.equal(ring.material,mat);assert.deepEqual(ring.position.toArray(),[4,5.09,6]);
});

test('actual presentation routes hide the portable mark where Gilly owns the cast, but leave original action callbacks intact',()=>{
 const src=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
 const block=src.slice(src.indexOf('function setActs(a, b'),src.indexOf('function placeActs()'));
 assert.match(block,/const showPole=actions\.some\(s=>s\?\.tag==='portableFish'&&!s\.quietCast\)&&!actions\.some\(s=>s\?\.tag==='dockFish'\)/);
 assert.ok(block.indexOf('portableMark.update(showPole?portableRod?.aim(poleContext,castPointInView):null)')<block.indexOf('if (sig === uiSig)'));
 assert.match(src,/function showPortableVisual\(me,p\)\{\s*portableMark.update\(null\)/);
 assert.match(src,/function clearPortableVisual\(\)\{portableMark.update\(null\)/);
 assert.match(src,/portableMark.update\(null\);\s*if\(confirmedRod\(\)\|\|portableRod\)portable\(\).tick\(\)/);
 assert.match(src,/if\(pole&&\(portableRod.phase!=='idle'\|\|!legacy\)\)portableRod.press\(\);else if\(legacy\)press\(legacy\)/);
 assert.match(src,/fish:\(\)=>\{const legacy=dockFish\(\);if\(canFishPole\(\)&&\(portableRod.phase!=='idle'\|\|!legacy\)\)portableRod.press\(\);else if\(legacy\)press\(legacy\);\}/);
});
