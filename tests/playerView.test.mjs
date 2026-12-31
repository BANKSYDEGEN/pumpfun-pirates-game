// node --import ./tests/helpers/threeRegister.mjs --test tests/playerView.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createPlayerView,headsetBrowser,eyeHeight,viewSettings,viewMode,placeEye} from '../js/playerView.js';
import {createHeadset,snapDirection,stick} from '../js/headset.js';
import {fakeDom,El} from './helpers/fakeDom.mjs';
import {createTps} from '../js/onfoot/tps.js';
import {createWalker} from '../js/onfoot/walker.js';
import {lighthouseGallery,lighthouseWalk} from '../js/dock/lighthouseClimb.js';
import {swordGeo,musketGeo} from '../js/onfoot/swords.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);
function setup(){
  const {doc,key,win}=fakeDom();
  globalThis.MutationObserver=class {observe(){}};
  doc.addEventListener=()=>{};
  const make=doc.createElement;
  doc.createElement=(tag)=>{
    const e=make(tag);e.setAttribute=(k,v)=>{e[k]=v;};
    e.getContext=()=>new Proxy({},{get:(o,n)=>o[n]||(()=>{})});
    e.querySelectorAll=sel=>sel==='i'?(e.id==='tps-x'?['d','t','b','l','r']:['','','','']).map(className=>Object.assign(new El('i',doc),{className})):[];
    return e;
  };
  for(const id of ['status','toggle','vr','dot','options','fov','sens','key','help','fov-value','sens-value','sea','station','deck','fade','return','return-button','return-note','return-status','availability']){
    const el=doc.createElement('button');el.id='pv-'+id;
  }
  globalThis.localStorage={getItem(){return null;},setItem(){}};
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(61,1.6,.5,9000),canvas=doc.createElement('canvas');
  canvas.ownerDocument=doc;
  const pirate={object:new T.Group(),update(){}},world={ground:()=>0,water:()=>null,blocked:()=>false};
  scene.add(pirate.object);
  const walker=createWalker({camera,canvas,world,pirate,touch:false,low:true});
  walker.enter(3,5,0);
  let attacks=0;
  const tps=createTps({walker,camera,canvas,touch:false,world,attack(){},pointers:()=>[],
    aimables:()=>({spheres:[[3,1.55,13,.6,'target']],cyls:[]})});
  const d={walker,world,pirate,on:true,docking:{mode:'sea'},onFoot:true,battle:{zone:2,attack:()=>attacks++,tps,me:{hp:83,onFoot:true}},
    viewAction:()=>'',viewCycle(){},viewCrouch(){}};
  const p={mesh:new T.Group(),alive:true,hp:100,yaw:0,sail:1};scene.add(p.mesh);
  const ctx={scene,camera,canvas,dock:()=>d,player:()=>p,blocked:()=>false,key:()=>'V',isToggle:k=>k==='KeyV',
    disabled:()=>false,spectating:()=>false,game:{state:'playing',t:1},renderer:{shadowMap:{enabled:true},xr:{}},
    activity(){},releasePad(){},anchor(){},fire(){},sail(){}};
  const toggleViaV=()=>{const wasFirst=doc.getElementById('pv-toggle').textContent==='First person';for(let i=0;i<4;i++){key('KeyV');if((doc.getElementById('pv-toggle').textContent==='First person')!==wasFirst)break;}};
  return {ctx,d,p,key,toggleViaV,doc,win,attacks:()=>attacks};
}
test('settings sanitize bad saved values and default to third person',()=>{
  assert.deepEqual(viewSettings({first:1,fov:NaN,sensitivity:-5}),{first:false,fov:78,sensitivity:.25});
  assert.equal(viewSettings({fov:120}).fov,100);
});
test('eye follows the player through crouch, surface swim, diving, deck and helm transforms',()=>{
  const {d,p}=setup(),v=new T.Vector3();
  const w=d.walker.w;w.cameraDrop=.35;near(eyeHeight(w),1.2);
  w.body.swim=true;w.body.surf=6;near(eyeHeight(w),6.32);
  w.freeSwimming=true;w.y=5.9;near(eyeHeight(w),5.83);
  w.body.swim=w.freeSwimming=false;d.deckWalking=true;
  d.pirate.object.position.set(2,4,7);placeEye(v,d,p,viewMode(d));near(v.y,5.2);near(v.z,7);
  d.deckWalking=false;d.onFoot=false;d.canoeing=true;
  d.canoe={state:{},mesh:new T.Group()};d.canoe.mesh.position.set(1,2,3);
  placeEye(v,d,p,viewMode(d));near(v.y,3.26);near(v.z,3.55);d.canoeing=false;
  const body=new T.Group(),lift=new T.Group();lift.name='pvpLift';body.add(lift);lift.position.y=3;
  p.mesh.userData={body,captainRoute:{stand:{x:-1,y:4,z:-5}}};p.mesh.add(body);p.mesh.position.x=4;body.scale.setScalar(2);
  placeEye(v,d,p,viewMode(d));near(v.x,2);near(v.y,18.08);near(v.z,-10);
});
test('switch camera with V, aim at the visible target, render the actual held weapon, restore camera and pirate',()=>{
  const {ctx,d,key,toggleViaV}=setup(),{camera}=ctx,view=createPlayerView(ctx),w=d.walker.w;
  const peer=new T.Group();ctx.scene.add(peer);
  const frame=()=>{view.begin(.016);d.walker.update(.016);d.battle.tps.tick(.016,true);};
  frame();assert.equal(view.firstPerson,false);toggleViaV();frame();
  assert.equal(view.firstPerson,true);assert.ok(w.eyeRay);assert.equal(d.battle.tps.aimPoint(false).kind,'target');
  for(const [zone,geo] of [[1,swordGeo('cutlass')],[2,musketGeo('navy')]]){
    const weapon=new T.Mesh(geo,new T.MeshStandardMaterial());
    d.battle.zone=zone;d.battle.rig={st:{},[zone===1?'sword':'musket']:weapon};
    const pre=camera.position.clone(),near0=camera.near,q=camera.quaternion.clone();view.apply();view.beforeDraw();
    assert.equal(d.pirate.object.visible,false);assert.equal(peer.visible,true);
    near(camera.position.y,1.55);near(camera.getWorldDirection(new T.Vector3()).z,1);
    let count=0;ctx.scene.traverseVisible(o=>{if(o.geometry===geo)count++;});assert.equal(count,1);
    view.restore();assert.equal(d.pirate.object.visible,true);assert.ok(camera.position.equals(pre));
    assert.ok(camera.quaternion.equals(q));assert.equal(camera.near,near0);
  }
  toggleViaV();frame();assert.equal(w.eyeRay,null);assert.equal(view.firstPerson,false);
});
test('menus and text input never capture the toggle or leave the local rig hidden',()=>{
  const {ctx,d,doc,key,toggleViaV}=setup();let blocked=false;ctx.blocked=()=>blocked;const view=createPlayerView(ctx);
  doc.activeElement=doc.createElement('input');toggleViaV();assert.equal(view.requested,false);
  doc.activeElement=null;toggleViaV();view.begin(.016);assert.equal(d.walker.w.eyeView,true);
  blocked=true;view.begin(.016);assert.equal(d.walker.w.eyeView,false);assert.equal(view.firstPerson,false);
  blocked=false;view.begin(.016);assert.ok(view.firstPerson);
  d.viewSuspended=true;view.begin(.016);assert.equal(view.firstPerson,false);
});
test('XR axes and snap turns use dead zones and require stick release',()=>{
  assert.deepEqual(stick({axes:[.1,-.1]}),[0,0]);assert.deepEqual(stick({axes:[.1,.1,-1,1]}),[-1,1]);
  near(snapDirection(1,false),-Math.PI/6);assert.equal(snapDirection(1,true),null);assert.equal(snapDirection(.1,true),0);
});
test('simulated XR session moves, turns, attacks once per press, steers, fires and restores the renderer',async()=>{
  const {ctx,d,p,attacks}=setup();let closed=0,shots=[],sail=0;
  const session=new EventTarget(),ref=new EventTarget();
  const source=handedness=>({handedness,targetRaySpace:{},gripSpace:{},gamepad:{buttons:Array.from({length:6},()=>({pressed:false})),axes:[0,0,0,0]}});
  const left=source('left'),right=source('right');
  session.inputSources=[left,right];session.end=async()=>session.dispatchEvent(new Event('end'));
  Object.defineProperty(navigator,'xr',{value:{requestSession:async()=>session},configurable:true});
  ctx.renderer.xr={getReferenceSpace:()=>ref,setReferenceSpaceType(){},setFramebufferScaleFactor(){},setFoveation(){},async setSession(){}};
  ctx.fire=key=>shots.push(key);ctx.sail=n=>sail=n;
  const vr=createHeadset(ctx,()=>closed++),pose={transform:{position:new T.Vector3(),orientation:new T.Quaternion()}};
  const frame={getViewerPose:()=>pose,getPose:()=>pose},tick=(mode='foot')=>vr.input(frame,1/72,mode);
  await vr.start();assert.equal(ctx.renderer.shadowMap.enabled,false);tick();left.gamepad.axes[3]=-1;
  right.gamepad.buttons[0].pressed=true;right.gamepad.axes[2]=1;tick();tick();
  near(d.walker.w.camYaw,-Math.PI/6);assert.equal(attacks(),1);assert.equal(d.walker.w.joy.y,-1);
  vr.place(new T.Vector3(4,3,5),ctx.camera);vr.hud('foot');near(ctx.camera.position.y,3);
  const dir=new T.Vector3();vr.aim(dir);near(dir.length(),1);assert.equal(vr.right.tracked,true);
  pose.transform.position.x=1;tick();vr.place(new T.Vector3(4,3,5),ctx.camera);
  near(ctx.camera.position.distanceTo(new T.Vector3(4,3,5)),.18);
  // Actual simulated headset pose + left stick feed the ordinary diver.
  Object.assign(d.world,{ground:()=>-14,water:()=>0});
  d.walker.enter(0,0,-Math.PI/6);d.walker.update(1/60);
  assert.equal(d.walker.freeSwim.enter(),true);
  for(let i=0;i<55;i++)d.walker.update(1/60);
  right.gamepad.axes[2]=0;right.gamepad.buttons[0].pressed=false;
  const stroke=angle=>{pose.transform.orientation.setFromAxisAngle(new T.Vector3(1,0,0),angle);
    for(let i=0;i<32;i++){tick();d.walker.update(1/60);}};
  const shallow=d.walker.freeSwim.depth;stroke(-.85);
  const deep=d.walker.freeSwim.depth;assert.ok(deep>shallow+.6);
  stroke(.85);assert.ok(d.walker.freeSwim.depth<deep-.6);
  d.walker.freeSwim.reset();pose.transform.orientation.identity();
  left.gamepad.buttons[0].pressed=true;left.gamepad.axes[2]=1;tick('helm');tick('helm');
  assert.deepEqual(shots,['port']);assert.equal(sail,p.sail+1);assert.equal(vr.steering,-1);
  assert.equal(d.walker.w.joy.on,false);await vr.stop();await Promise.resolve();
  assert.equal(closed,1);assert.equal(vr.active,false);assert.equal(ctx.renderer.xr.enabled,false);assert.equal(ctx.renderer.shadowMap.enabled,true);
  navigator.xr.requestSession=async()=>{throw new Error('Denied');};
  await assert.rejects(vr.start(),/Denied/);assert.equal(vr.active,false);assert.equal(ctx.renderer.shadowMap.enabled,true);
  delete navigator.xr;
});

import {swordPose,reloadPhase,createViewHands} from '../js/viewHands.js';
import {V7_SWORD_DUR,V7_SWORD_HIT_S} from '../js/onfoot/v7Sword.js';
test('both blade cuts pass through the sight on contact, return to guard and stay continuous',()=>{
  const timing={dur:V7_SWORD_DUR,hitAt:V7_SWORD_HIT_S*V7_SWORD_DUR};
  const pose=(seq,t)=>swordPose({seq,t},timing,[]);
  assert.notDeepEqual(pose(1,.08),pose(2,.08));
  for (const seq of [1,2]){
    const hit=pose(seq,timing.hitAt);
    assert.deepEqual(pose(seq,0),pose(seq,timing.dur));
    const angle=new T.Euler(hit[3],hit[4],hit[5],'YXZ');
    const tip=new T.Vector3(0,.695,0).applyEuler(angle).add(new T.Vector3(...hit.slice(0,3)));
    assert.ok(Math.abs(tip.x)<.015 && Math.abs(tip.y)<.015 && tip.z<-.9);
    for(let t=.001;t<timing.dur;t+=.001){
      const a=pose(seq,t),b=pose(seq,t-.001);assert.ok(a.every((v,i)=>Math.abs(v-b[i])<.033));
    }
  }
});
test('reload uses equipped duration and sight stays clear of the barrel under full zoom',()=>{
  assert.equal(reloadPhase({reloadTime:.25,reloadLength:.5}),.5);
  assert.equal(reloadPhase({reloadTime:.65,reloadLength:1.3}),.5);
  assert.equal(reloadPhase({reloadTime:0}),1);
  const scene=new T.Scene(),hands=createViewHands(scene),camera=new T.PerspectiveCamera(70,1.7,.085,9000);
  const w={eyeRay:{},camYaw:0};
  for(const musketId of ['navy','rusty','blunder']){
    const rig={musketId,musket:new T.Mesh(musketGeo(musketId)),st:{reloadTime:0}};
    const battle={zone:2,rig,tps:{st:{ads:1}}};
    hands.update(camera,battle,w,'foot',1);hands.update(camera,battle,w,'foot',2);
    const box=new T.Box3().setFromBufferAttribute(rig.musket.geometry.attributes.position).applyMatrix4(w.eyeRay.barrel);
    assert.ok(box.max.y<0,musketId+' blocks the sight');
  }
});
test('a close range shot follows the near target instead of the old orbit fallback',()=>{
  const {ctx,d}=setup(),view=createPlayerView(ctx);
  view.toggle();view.begin(.016);
  const tps=createTps({walker:d.walker,camera:ctx.camera,canvas:ctx.canvas,world:d.world,attack(){},pointers:()=>[],
    aimables:()=>({spheres:[[3,1.55,6,.2,'target']],cyls:[]})});
  tps.tick(.016,true);
  const result=tps.shotYaw(3,5);near(result.yaw,0);near(result.aim[2],5.8);
});

import {createMotion,swimPose,rung,broadsideTime} from '../js/viewMotion.js';
import {createStations,wheelPoint} from '../js/viewStations.js';
import {strokeInput} from '../js/headset.js';
import {mountDeckSurface} from '../js/dock/deckWalk.js';

test('continuous walker camera from sprint through slide, landing, dive and resurfacing',()=>{
  const {ctx,d,key,toggleViaV}=setup(),view=createPlayerView(ctx),w=d.walker.w;
  d.battle.zone=0;toggleViaV();
  function frames(n){
    let max=-Infinity,y,impact=false;
    while(n--){
      ctx.game.t+=1/60;view.begin(1/60);d.walker.update(1/60);view.apply();view.beforeDraw();
      assert.ok(view.firstPerson);assert.ok(!d.pirate.object.visible);
      y=ctx.camera.position.y;assert.ok(Number.isFinite(y));max=Math.max(max,y);
      if(w.body.ev==='land')impact=true;
      view.restore();assert.ok(d.pirate.object.visible);
    }
    return {y,max,impact};
  }
  const press=(code,down=true)=>d.walker.onKey({code,preventDefault(){}},down);
  near(frames(2).y,1.55);press('KeyW');press('ShiftLeft');frames(57);
  assert.ok(w.running);d.walker.toggleCrouch();
  assert.ok(frames(15).y<1.27);assert.ok(w.slide);
  press('KeyW',false);press('ShiftLeft',false);d.walker.cancelCrouch();frames(28);
  d.walker.jump();const jump=frames(82);assert.ok(jump.max>2.56&&jump.impact);assert.ok(!w.air);
  d.world.ground=()=>-10;d.world.water=()=>0;d.walker.enter(0,0,0);
  assert.ok(Math.abs(frames(29).y-.32)<.02);assert.equal(view.movement,'swim');
  assert.ok(d.walker.freeSwim.enter());const shallow=frames(66).y;
  assert.ok(shallow<-.9);d.walker.freeSwim.diveDeeper();assert.ok(frames(65).y<shallow-1);
  d.walker.freeSwim.rise();assert.ok(Math.abs(frames(160).y-.32)<.02);assert.ok(!w.freeSwimming);
});
test('swim strokes respond to speed, depth changes and surface recovery',()=>{
  const motion=createMotion(),h=new T.Group(),w={body:{swim:true},speed:0};
  const tick=vy=>motion.tick(1/60,1,w,{diveVy:vy},'foot');
  tick(0);const base=motion.stroke;w.speed=7;
  for(let j=0;j<40;j++)tick(0);
  assert.ok(motion.stroke>base*90);
  swimPose(h,0,motion);const l=h.position.z;swimPose(h,1,motion);assert.ok(Math.abs(l-h.position.z)>.08);
  w.freeSwimming=true;
  for(let j=0;j<40;j++)tick(-2.4);
  assert.ok(motion.vertical<-.9);swimPose(h,0,motion);const underwater=h.position.z;
  swimPose(h,1,motion);assert.ok(Math.abs(h.position.z-underwater)<.075);assert.ok(h.position.x>.12);
  for(let j=0;j<40;j++)tick(2.4);
  assert.ok(motion.vertical>.9);
});
test('a gripping wrist stays on a world rung and retraces it on reversal',()=>{
  for(let i=0;i<2;i++){
    const a=rung(i+.1,.3,i,{}), b=rung(i+.9,.3,i,{});
    assert.ok(a.closed&&b.closed);near(a.y+.03,b.y+.27);
    assert.ok(rung(i+1.5,.3,i,{}).z>.1);
    assert.deepEqual(rung(i+.9,.3,i,{}),b);
  }
  const {ctx,d,key,toggleViaV}=setup(),view=createPlayerView(ctx),w=d.walker.w;
  toggleViaV();d.battle.zone=0;
  const data=d.pirate.object.userData;
  Object.assign(data,{ladderStep:.2,ladderSpacing:.3});
  let elapsed=0;w.ride=dt=>{elapsed+=dt;w.y+=dt;return 'active';};
  w.ridePose='ladder';w.xrClimb=0;view.begin(.02);d.walker.update(.02);near(elapsed,0);
  w.xrClimb=4;d.walker.update(.02);near(elapsed,.02);
  view.apply();view.beforeDraw();assert.equal(view.movement,'ladder');
  const glove=ctx.scene.getObjectByName('Left glove');const at=glove.position.clone();view.restore();
  w.camYaw=1;view.apply();view.beforeDraw();near(at.distanceTo(glove.position),0);view.restore();
  delete w.xrClimb;d.walker.update(.02);near(elapsed,.04);
});
test('both hands stay on moving trolley grips, shooting releases only the right hand',()=>{
  const {ctx,d,key,toggleViaV}=setup(),view=createPlayerView(ctx),w=d.walker.w;
  toggleViaV();d.battle.zone=0;
  w.ride=Object.assign(()=> 'active',{isZipline:true});
  const at=[new T.Vector3(3.36,1.14,5.08),new T.Vector3(2.64,1.14,5.08)];
  d.zipline={viewGrip(i,out){out.copy(at[i]);return true;}};
  const frame=()=>{view.begin(.016);d.walker.update(.016);view.apply();view.beforeDraw();};
  frame();assert.equal(view.movement,'zip');
  const left=ctx.scene.getObjectByName('Left glove'),right=ctx.scene.getObjectByName('Right glove');
  assert.ok(left.position.equals(at[0])&&right.position.equals(at[1]));view.restore();
  d.battle.zone=2;d.battle.rig={st:{},musket:new T.Mesh(musketGeo('navy'),new T.MeshBasicMaterial())};
  at[0].y+=.2;frame();assert.ok(left.position.equals(at[0]));assert.ok(!right.position.equals(at[1]));
  view.restore();w.ride=null;d.battle.zone=0;frame();assert.equal(view.movement,'ground');view.restore();
});
function shipSetup(){
  const {ctx,p,d,key,toggleViaV,doc,win}=setup();d.onFoot=false;d.battle.zone=0;d.walker.exit();
  const body=new T.Group();p.mesh.add(body);
  Object.assign(p.mesh.userData,{body,crew:{uS:{value:1.35},uSteer:{value:.38}},
    anchors:[{role:'captain',wheel:new T.Vector3(0,1.28,0),pos:new T.Vector3(0,0,-.54)}],
    gunSlots:[-1,1].map(sx=>({sx,x:sx*2,gx:sx*1.1,y:0,z:1,r:.32,i:0})),
    walkInfo:{z0:-4,z1:4,half:()=>2.22,deckY:()=>0}});
  p.reload=5;p.cd={port:0,star:0};return {ctx,p,d,key,toggleViaV,body,doc,win};
}
test('helm contacts follow the visible rotating rim through either turn and ship transforms',()=>{
  const {ctx,p,d,body}=shipSetup();
  body.rotation.set(.03,.4,-.08);p.mesh.position.set(3,4,7);body.scale.setScalar(1.32);
  const s=createStations(ctx),m=createMotion(),pos=new T.Vector3(),ud=p.mesh.userData;
  for(let u=-1;u<=1;u+=.025){
    ud.crew.uSteer.value=u;s.update(m,pos,d,p,'helm');
    for(let i=0;i<2;i++){
      const wheel=ud.anchors[0].wheel;
      const hand=body.worldToLocal(m.reach[i].clone());
      near(Math.hypot(hand.x-wheel.x,hand.y-wheel.y),1.35*.419);
      near(hand.distanceTo(wheelPoint(wheel,1.35,u,i,new T.Vector3())),0);
    }
  }
});
test('gun sights clear the shrouds and stay on an active barrel after changing the cannon count',()=>{
  const {ctx,p,d,body}=shipSetup(),s=createStations(ctx),m=createMotion(),pos=new T.Vector3();
  const u=p.mesh.userData;
  u.deckGuns=3;u.muzzles={port:[{},{},{}],star:[{},{},{}]};
  u.layout={mastDefs:[[0],[6]],zAt:t=>t};
  u.gunSlots=u.gunSlots.flatMap(g=>[-.63,2.7,6.1].map((z,i)=>({...g,z,i})));
  for(const side of ['port','star']){
    s.select(side);
    for(const [count,expected] of [[3,2.7],[2,6.1],[1,2.7]]){
      p.cannons=count;
      s.update(m,pos,d,p,'helm');
      assert.equal(m.kind,'gun');near(body.worldToLocal(pos.clone()).z,expected);
    }
  }
});
test('both gun stations share cooldowns, recoil does not kick the headset and deck resets the station',()=>{
  const {ctx,p,d}=shipSetup(),s=createStations(ctx),m=createMotion(),pos=new T.Vector3();
  for(const side of ['port','star']){
    s.select(side);s.update(m,pos,d,p,'helm');assert.equal(m.kind,'gun');
    const start=pos.clone();p.cd[side]=2.86;near(broadsideTime(p,side),2.9);
    const calls=[];s.shot(side,{pulse:i=>calls.push(i)});ctx.game.t+=.065;
    s.update(m,pos,d,p,'helm',{});near(pos.distanceTo(start),0);assert.deepEqual(calls,[side==='port'?0:1]);
    s.update(m,pos,d,p,'helm');assert.ok(pos.distanceTo(start)>.04);
    near(p.cd[side],2.86);ctx.game.t+=2;
  }
  s.update(m,pos,d,p,'deck');assert.equal(s.side,'');
});
test('boarding uses the approached side and cancels on damage, stale event or hull swap',()=>{
  for(const side of [-1,1]){
    const {ctx,p,d}=shipSetup(),s=createStations(ctx),m=createMotion(),pos=new T.Vector3();
    const update=()=>s.update(m,pos,d,p,'helm');
    d.viewBoard={x:side*5,y:-2,z:0,t:ctx.game.t,ship:p.mesh};
    update();assert.ok(s.boarding);assert.equal(m.kind,'boarding');const start=pos.clone();
    assert.equal(Math.sign(start.x),side);
    ctx.game.t+=.81;update();assert.ok(pos.y>start.y+1);
    const ladder=ctx.scene.getObjectByName('Boarding ladder');assert.ok(ladder.visible);
    s.hide();assert.ok(!ladder.visible);
    p.hp-=1;update();assert.ok(!s.boarding);
    ctx.game.t+=2;d.viewBoard={...d.viewBoard};update();assert.ok(!s.boarding);
    d.viewBoard={...d.viewBoard,t:ctx.game.t};update();assert.ok(s.boarding);
    p.mesh=new T.Group();update();assert.ok(!s.boarding);
  }
});
test('tracked pulling uses hand movement relative to the head and never exceeds stick speed',()=>{
  const hand={previous:new T.Vector3(),b:[false,true],grip:{position:new T.Vector3(0,1.3,-.5)}};
  const head=new T.Vector3(0,1.6,0),axis=new T.Vector3(0,0,-1),v=new T.Vector3();
  const read=()=>strokeInput(hand,head,axis,.02,true,v);
  read();assert.equal(hand.pull,0);
  hand.grip.position.z+=.04;head.z+=.04;read();near(hand.pull,0);
  hand.grip.position.z+=.08;hand.grip.position.y-=.08;read();near(hand.pull,1);near(hand.downward,1);
  hand.b[1]=false;read();near(hand.pull,0);near(hand.downward,0);
  hand.b[1]=true;read();near(hand.pull,0);
  const m=createMotion();for(let i=0;i<20;i++)m.tick(.02,i,{speed:9.6,slide:true},{},'foot',{});
  near(m.eyes,0);near(m.lean,0);
});

import {captainRoute} from '../js/captainRoute.js';
test('walking on a sailing deck keeps collision local while feet follow the displaced and turning ship',()=>{
  const {ctx,d,p,key,toggleViaV,body}=shipSetup();
  const route=captainRoute({zAt:t=>t*28-14,tAt:z=>(z+14)/28,beam:8,deckAt:()=>0,roomTop:2.5,upperRise:1,boss:false});
  const frame={x:4,y:3,z:1,yaw:.38,scale:1.2};
  Object.assign(p.mesh.userData,{captainRoute:route,walkInfo:{half:()=>4,z0:-6,z1:11,deckY:()=>0,base:[]},gunSlots:[]});
  const w=d.walker.w,deck=mountDeckSurface(p.mesh.userData,frame,()=>w);
  const a=route.stand,[x,y,z]=deck.global(a.x,a.y,a.z);
  d.walker.enter(x,z,frame.yaw);w.y=y;w.body.y=y;w.body.swim=false;w.camYaw=frame.yaw;
  assert.ok(deck.nearHelm());assert.ok(!deck.blocked(x,z));
  const [lx,lz]=deck.local(x,z);near(lx,a.x);near(lz,a.z);
  const view=createPlayerView(ctx);toggleViaV();d.deckWalking=true;
  for(const turn of [0,.5,2.7,-2.2]){
    p.mesh.position.set(48*turn,1+turn,123.4);p.mesh.rotation.y=frame.yaw+turn;
    body.scale.setScalar(frame.scale);
    const feet=body.localToWorld(new T.Vector3(lx,a.y,lz));
    d.pirate.object.position.copy(feet);d.deckYaw=turn;
    view.begin(.016);view.apply();view.beforeDraw();
    const look=ctx.camera.getWorldDirection(new T.Vector3());
    near(look.x,Math.sin(turn+frame.yaw));near(look.z,Math.cos(turn+frame.yaw));
    near(ctx.camera.position.x,feet.x);near(ctx.camera.position.z,feet.z);
    near(ctx.camera.position.y,feet.y+1.55);assert.ok(deck.nearHelm());view.restore();
  }
});
test('VR handles both guns, a water stroke, grip ascent, lost tracking and release',async()=>{
  const {ctx,p,d}=shipSetup(),w=d.walker.w;
  const session=new EventTarget(),ref=new EventTarget();
  const pad=h=>({handedness:h,targetRaySpace:{},gripSpace:{},gamepad:{buttons:Array.from({length:6},()=>({pressed:false})),axes:[0,0,0,0]}});
  const left=pad('left'),right=pad('right'),shots=[];
  session.inputSources=[left,right];session.end=async()=>session.dispatchEvent(new Event('end'));
  Object.defineProperty(navigator,'xr',{value:{requestSession:async()=>session},configurable:true});
  ctx.renderer.xr={getReferenceSpace:()=>ref,setReferenceSpaceType(){},setFramebufferScaleFactor(){},setFoveation(){},async setSession(){}};
  ctx.fire=k=>shots.push(k);
  const station=createStations(ctx),vr=createHeadset(ctx,()=>{},station);
  const pose=new T.Vector3(),hand=new T.Vector3(.17,0,-.27),q=new T.Quaternion();
  const testFrame={getViewerPose:()=>({transform:{position:pose,orientation:q}}),getPose:()=>({transform:{position:hand,orientation:q}})};
  const step=m=>vr.input(testFrame,.016,m);
  try{
    await vr.start();step('helm');
    left.gamepad.buttons[4].pressed=true;step('helm');assert.equal(station.side,'port');
    left.gamepad.buttons[4].pressed=false;step('helm');
    left.gamepad.buttons[4].pressed=true;step('helm');assert.equal(station.side,'star');
    left.gamepad.buttons[4].pressed=false;
    left.gamepad.buttons[0].pressed=right.gamepad.buttons[0].pressed=true;
    step('helm');step('helm');assert.deepEqual(shots,['port','star']);
    left.gamepad.buttons[0].pressed=right.gamepad.buttons[0].pressed=false;
    right.gamepad.buttons[1].pressed=true;step('helm');
    hand.z+=.10;step('helm');assert.equal(shots.length,2);
    hand.z+=.06;step('helm');step('helm');assert.deepEqual(shots,['port','star','star']);
    right.gamepad.buttons[1].pressed=false;step('helm');
    d.walker.enter(0,0,0);w.body.swim=true;right.gamepad.buttons[1].pressed=true;
    step('foot');hand.z+=.065;step('foot');assert.ok(w.joy.on&&w.joy.y<-.4);
    w.body.swim=false;w.ride=()=>{};w.ridePose='ladder';step('foot');hand.y-=.05;step('foot');
    near(w.xrClimb,1);right.gamepad.buttons[1].pressed=false;step('foot');assert.equal(w.xrClimb,undefined);
    right.gamepad.buttons[1].pressed=true;step('foot');near(w.xrClimb,0);
    vr.input(null,.016,'foot');assert.equal(w.xrClimb,undefined);assert.equal(w.joy.on,false);
    assert.ok(p.alive);
  }finally{await vr.stop();delete navigator.xr;}
});

test('controller and keyboard cycle Near, Medium, Far, then First person',()=>{
  const {ctx,d,key,toggleViaV,doc}=setup(),w=d.walker.w,view=createPlayerView(ctx);
  const label=()=>doc.getElementById('pv-toggle').textContent;
  for(const [n,name] of [[3.8,'Near'],[7,'Medium'],[12.8,'Far']]){
    view.cycleView();view.begin(.016);d.walker.update(.016);
    assert.equal(label(),'Third person · '+name);assert.equal(w.dist,n);
    assert.equal(view.firstPerson,false);
  }
  view.cycleView();view.begin(.016);assert.equal(label(),'First person');assert.ok(view.firstPerson);
  for(const [dist,name] of [[3.8,'Near'],[7,'Medium'],[12.8,'Far']]){key('KeyV');view.begin(.016);assert.equal(label(),'Third person · '+name);assert.equal(w.dist,dist);}
  key('KeyV');view.begin(.016);assert.ok(view.firstPerson);
  view.cycleView();view.begin(.016);assert.equal(w.dist,3.8);assert.equal(label(),'Third person · Near');
  w.dist=4.2;view.begin(.016);assert.equal(w.dist,4.2,'manual wheel zoom remains usable');
  d.canoeing=true;d.canoe={cam:{dist:10.5}};view.begin(.016);assert.equal(d.canoe.cam.dist,6.2);
  const sea=[];ctx.seaDistance=n=>sea.push(n);d.onFoot=false;d.canoeing=false;view.begin(.016);
  view.begin(.016);assert.deepEqual(sea,[.71]);
});

test('first-person helm offers Walk deck even without cannon stations and retains capture on deck transitions',()=>{
  const {ctx,d,p,key,toggleViaV,doc,win}=shipSetup();ctx.padDeckGlyph=()=> '△';
  p.mesh.userData.gunSlots=[];
  const button=doc.getElementById('pv-deck'), events={};
  doc.addEventListener=(name,fn)=>{events[name]=fn;};
  let locks=0,unlocks=0,calls=0,eligible=true;
  ctx.canvas.requestPointerLock=()=>{locks++;doc.pointerLockElement=ctx.canvas;events.pointerlockchange();};
  doc.exitPointerLock=()=>{unlocks++;doc.pointerLockElement=null;events.pointerlockchange();};
  Object.defineProperty(d,'canViewDeck',{get:()=>eligible&&!d.deckWalking});
  const route=captainRoute({zAt:t=>t*28-14,tAt:z=>(z+14)/28,beam:8,deckAt:()=>0,roomTop:2.5,upperRise:1,boss:false});
  const frame={x:0,y:0,z:0,yaw:0,scale:1};
  Object.assign(p.mesh.userData,{captainRoute:route,walkInfo:{half:()=>4,z0:-6,z1:11,deckY:()=>0,base:[]}});
  const w=d.walker.w,surface=mountDeckSurface(p.mesh.userData,frame,()=>w);
  d.viewWalkDeck=()=>{
    const at=surface.deck.route.stand,[x,y,z]=surface.global(at.x,at.y,at.z);
    d.walker.enter(x,z,0);w.y=y;w.body.y=y;
    d.pirate.object.position.set(x,y,z);d.deckWalking=true;calls++;return true;
  };
  const view=createPlayerView(ctx),display=()=>{view.begin(.016);view.apply();view.restore();};
  assert.equal(view.padLeaveHelm(),false);
  toggleViaV();display();assert.equal(locks,1,'V captures the mouse on desktop');
  assert.ok(!doc.getElementById('pv-sea').hidden&&!button.hidden);
  assert.ok(doc.getElementById('pv-station').hidden);
  assert.equal(button.textContent,'Walk deck · △');
  // Alt makes the overlay clickable without changing the selected camera.
  for(const fn of win.ls.keydown||[])fn({key:'Alt',code:'AltLeft',target:{},preventDefault(){}});
  assert.equal(unlocks,1);
  button.onclick();display();assert.equal(calls,1);assert.ok(w.eyeView);assert.ok(surface.nearHelm());
  assert.equal(view.padLeaveHelm(),false,'not consumed when already on deck');
  d.deckWalking=false;d.walker.exit();eligible=false;display();
  assert.equal(view.padLeaveHelm(),false);assert.ok(button.hidden||doc.getElementById('pv-sea').hidden);
  eligible=true;display();
  for(const fn of win.ls.pointerdown||[])fn({target:ctx.canvas,button:0,pointerType:'mouse',shiftKey:true,preventDefault(){},stopImmediatePropagation(){}});
  assert.equal(locks,2);
  assert.equal(view.padLeaveHelm(),true);assert.equal(unlocks,1,'locked mouse stays captured on the deck');assert.equal(calls,2);
});
test('Triangle leaves only the active wheel, not a cannon station or a blocked panel',()=>{
  const {ctx,d,key,toggleViaV}=shipSetup();let blocked=false,called=0;
  ctx.blocked=()=>blocked;d.canViewDeck=true;d.viewWalkDeck=()=>{called++;return true;};
  const view=createPlayerView(ctx);toggleViaV();view.begin(.016);key('BracketLeft');
  assert.equal(view.padLeaveHelm(),false);assert.equal(view.station,'port');
  key('BracketLeft');blocked=true;assert.equal(view.padLeaveHelm(),false);
  blocked=false;d.viewSuspended=true;assert.equal(view.padLeaveHelm(),false);
  d.viewSuspended=false;d.canViewDeck=false;assert.equal(view.padLeaveHelm(),false);
  assert.equal(called,0);d.canViewDeck=true;key('KeyZ');assert.equal(called,1);
});

test('near orbit stops before a real lighthouse wall and never draws the pirate face through the lens',()=>{
  const {ctx,d}=setup(),{camera}=ctx,w=d.walker.w,view=createPlayerView(ctx);
  const tower=new T.Group(), gallery=tower.userData.gallery=lighthouseGallery();
  const light=lighthouseWalk(tower), g=light.top.y;
  d.world.ground=()=>g;
  d.world.camClamp=light.camera;
  // Above the upper gallery, look out from the room-facing edge of the spiral.
  const wallR=gallery.lanternR+.16, x=wallR+.13;
  d.walker.enter(x,0,Math.PI/2);
  w.dist=3.2;
  const peer=new T.Group();ctx.scene.add(peer);
  const frame=()=>{view.begin(.016);d.walker.update(.016);view.apply();};
  const q=camera.quaternion.clone();frame();
  assert.ok(camera.position.x>=wallR+.08 && camera.position.x<=x+.001);
  const pos=camera.position.clone(), aim=camera.quaternion.clone(), nearValue=camera.near;
  assert.equal(d.pirate.object.visible,true);
  view.beforeDraw();assert.equal(d.pirate.object.visible,false);
  assert.equal(peer.visible,true);assert.equal(view.firstPerson,false);
  assert.ok(camera.position.equals(pos));assert.ok(camera.quaternion.equals(aim));near(camera.near,nearValue);
  view.restore();assert.equal(d.pirate.object.visible,true);
  w.camYaw=-Math.PI/2;
  for(let i=0;i<40;i++)frame();
  view.beforeDraw();assert.equal(d.pirate.object.visible,true);
  assert.ok(camera.position.x>x+2.5);assert.ok(!camera.quaternion.equals(q));
  view.restore();
});

test('shoulder ADS keeps its position, zoom and aim while a tight clamp excludes only the local draw',()=>{
  const {ctx,d}=setup(), {camera,canvas}=ctx;
  const tps=createTps({walker:d.walker,camera,canvas,touch:true,world:d.world,attack(){},pointers:()=>[],
    aimables:()=>({spheres:[],cyls:[]})});
  d.battle.tps=tps;
  let tight=false;
  d.world.camClamp=(out,x,y,z)=>{if(tight)out.set(x+(out.x-x)*.04,y+(out.y-y)*.04,z+(out.z-z)*.04);};
  const view=createPlayerView(ctx);
  const frame=()=>{view.begin(.016);tps.tick(.016,true);d.walker.update(.016);view.apply();};
  frame();tps.st.adsHeld=true;
  for(let i=0;i<80;i++)frame();
  assert.ok(Math.abs(camera.zoom-1.5)<1e-4);
  view.beforeDraw();assert.equal(d.pirate.object.visible,true);view.restore();
  tight=true;frame();
  const pos=camera.position.clone(),aim=tps.aimPoint(false),proj=camera.projectionMatrix.clone();
  view.beforeDraw();assert.equal(d.pirate.object.visible,false);
  assert.deepEqual(tps.aimPoint(false),aim);assert.ok(camera.position.equals(pos));
  assert.ok(camera.projectionMatrix.equals(proj));view.restore();
  assert.equal(d.pirate.object.visible,true);
  tight=false;for(let i=0;i<40;i++)frame();
  view.beforeDraw();assert.equal(d.pirate.object.visible,true);view.restore();
});

test('PC ADS view offsets survive a zero-length orbit boom and clear exactly on return to open space',()=>{
  const {ctx,d}=setup(),{camera}=ctx,tps=d.battle.tps,view=createPlayerView(ctx);
  let cut=1;
  d.world.camClamp=(out,x,y,z)=>out.set(x+(out.x-x)*cut,y+(out.y-y)*cut,z+(out.z-z)*cut);
  const frame=()=>{view.begin(.016);d.walker.update(.016);tps.tick(.016,true);view.apply();};
  frame();tps.st.adsHeld=true;tps.st.anchor=[620,260];
  for(let i=0;i<55;i++)frame();
  assert.ok(camera.view?.enabled);
  assert.notEqual(camera.view.offsetX,0);
  view.beforeDraw();assert.equal(d.pirate.object.visible,true);view.restore();
  cut=0;frame();
  const offset={...camera.view}, pos=camera.position.clone(), aim=tps.aimPoint(false);
  view.beforeDraw();assert.equal(d.pirate.object.visible,false);
  assert.ok(camera.position.equals(pos));assert.deepEqual(camera.view,offset);assert.deepEqual(tps.aimPoint(false),aim);
  view.restore();
  cut=1;for(let i=0;i<44;i++)frame();
  view.beforeDraw();assert.equal(d.pirate.object.visible,true);view.restore();
});

test('surface-swim view clears the drawn sea after pose, but preserves diving, jumps and dry cameras',()=>{
  const {ctx,d,key,toggleViaV}=setup(), {camera}=ctx, w=d.walker.w, view=createPlayerView(ctx);
  const outside=camera.position.clone();
  let sea=true, calls=0;
  d.isSurfaceSeaSwim=()=>sea;
  ctx.drawnSeaSurface=()=>{calls++;return 1.1;};
  w.body.swim=true;w.body.surf=.1;w.y=-1;
  toggleViaV();view.begin(.016);view.apply();
  near(camera.position.y,1.35);near(w.body.surf,.1);near(w.y,-1);
  view.restore();assert.ok(camera.position.equals(outside));
  assert.equal(calls,1);
  w.freeSwimming=true;view.begin(.016);view.apply();
  assert.ok(camera.position.y<.4);assert.equal(calls,1);view.restore();
  w.freeSwimming=false;w.body.hop=true;view.begin(.016);view.apply();
  assert.ok(camera.position.y<1);assert.equal(calls,1);view.restore();
  w.body.hop=false;sea=false;view.begin(.016);view.apply();
  assert.ok(camera.position.y<1);assert.equal(calls,1);view.restore();
  sea=true;toggleViaV();view.begin(.016);view.apply();
  assert.ok(camera.position.equals(outside));assert.equal(calls,1);
});

test('docked first person owns the separate Exit Helm action and keeps the sea overlay hidden',()=>{
  const {ctx,d,key,toggleViaV,doc}=shipSetup();
  d.docking={mode:'docked'};let onLeave=null,called=0;
  d.viewSetDockHelm=fn=>{onLeave=fn};
  Object.defineProperty(d,'canViewDeck',{get:()=>!!onLeave&&!d.deckWalking});
  d.viewWalkDeck=()=>{d.deckWalking=true;called++;return true;};
  const view=createPlayerView(ctx),display=()=>{view.begin(.016);view.apply();view.restore();};
  display();assert.equal(onLeave,null);
  toggleViaV();display();assert.equal(typeof onLeave,'function');
  assert.ok(doc.getElementById('pv-sea').hidden,'no duplicate Walk deck control');
  assert.equal(view.padLeaveHelm(),true);assert.equal(called,1);
  display();assert.equal(onLeave,null);
  assert.equal(view.padLeaveHelm(),false);
  d.deckWalking=false;display();assert.equal(onLeave(),true);assert.equal(called,2);
});


test('flat inventory, island shop and map stop real simulated session once; only a fresh gesture returns',async()=>{
  const {ctx,doc,p,d}=setup(); let starts=0, stops=0, denied=false, blocking=false, watched=false;
  ctx.blocked=()=>blocking;ctx.spectating=()=>watched;
  ctx.resume=()=>{ctx.game.state='playing';};ctx.resize=()=>{};
  ctx.renderer.xr={getReferenceSpace:()=>new EventTarget(),setReferenceSpaceType(){},setFramebufferScaleFactor(){},setFoveation(){},async setSession(){}};
  Object.defineProperty(globalThis,'isSecureContext',{value:true,configurable:true});
  Object.defineProperty(navigator,'xr',{configurable:true,value:{
    isSessionSupported:async()=>true,
    requestSession:async()=>{
      starts++;if(denied)throw Error('test blocked');
      const session=new EventTarget();session.end=async()=>{stops++;session.dispatchEvent(new Event('end'));};return session;
    },
  }});
  try{
    const inv=doc.createElement('div'),shop=doc.createElement('div'); inv.id='inv-panel';shop.id='island-shop';shop.classList.add('hidden');
    const vr=doc.getElementById('pv-vr'), card=doc.getElementById('pv-return'), button=doc.getElementById('pv-return-button'), note=doc.getElementById('pv-return-note');
    const flush=()=>new Promise(setImmediate),view=createPlayerView(ctx);
    for(let i=0;i<15 && vr.disabled;i++)await flush();
    assert.equal(vr.disabled,false);
    ctx.game.state='paused';await vr.onclick();assert.equal(starts,1);assert.equal(ctx.game.state,'playing');
    const cases=[
      ()=>{inv.classList.add('on');return ()=>inv.classList.remove('on');},
      ()=>{shop.classList.remove('hidden');return ()=>shop.classList.add('hidden');},
      ()=>{doc.documentElement.classList.add('isle-map-open');return ()=>doc.documentElement.classList.remove('isle-map-open');}
    ];
    for(const [index,open] of cases.entries()){
      const close=open();view.begin(.016);view.begin(.016);await flush();view.begin(.016);
      assert.equal(stops,index+1);assert.equal(starts,index+1);assert.equal(view.immersive,false);
      assert.equal(note.hidden,false);assert.equal(button.hidden,true);
      await button.onclick({isTrusted:true});assert.equal(starts,index+1);
      close();view.begin(.016);assert.equal(card.hidden,false);assert.equal(button.hidden,false);
      await button.onclick({isTrusted:false});assert.equal(starts,index+1);
      blocking=true;await button.onclick({isTrusted:true});blocking=false;
      d.viewSuspended=true;await button.onclick({isTrusted:true});d.viewSuspended=false;
      assert.equal(starts,index+1);
      await button.onclick({isTrusted:true});view.begin(.016);
      assert.equal(starts,index+2);assert.equal(view.immersive,true);assert.equal(card.hidden,true);
    }
    const closeOther=cases[0]();view.begin(.016);await flush();closeOther();view.begin(.016);
    denied=true;await button.onclick({isTrusted:true});assert.match(doc.getElementById('pv-return-status').textContent,/could not enter VR/i);
    assert.equal(view.immersive,false);assert.equal(button.hidden,false);
    watched=true;await button.onclick({isTrusted:true});view.begin(.016);assert.equal(card.hidden,true);assert.equal(starts,5);
    watched=false;p.alive=false;view.begin(.016);assert.equal(card.hidden,true);
  }finally{
    delete navigator.xr;delete globalThis.isSecureContext;
  }
});

test('desktop first-person mouse look works without a held button, releases and recaptures safely',()=>{
 const {ctx,d,doc,win,key,toggleViaV}=setup(), events={};let locks=0,unlocks=0,menu=false,desktop=true,table=false;
 doc.addEventListener=(name,fn)=>{events[name]=fn;};
 ctx.blocked=()=>menu;ctx.cursorBlocked=()=>table;ctx.desktopMouse=()=>desktop;
 ctx.canvas.requestPointerLock=()=>{locks++;doc.pointerLockElement=ctx.canvas;events.pointerlockchange();};
 doc.exitPointerLock=()=>{unlocks++;doc.pointerLockElement=null;events.pointerlockchange();};
 const view=createPlayerView(ctx),w=d.walker.w,frame=()=>view.begin(.016);
 const ev=(name,fields)=>{for(const fn of win.ls[name]||[])fn({target:ctx.canvas,preventDefault(){},stopImmediatePropagation(){},...fields});};
 toggleViaV();frame();assert.equal(locks,1);
 const y=w.camYaw,p=w.pitch;ev('mousemove',{movementX:-450,movementY:-250,buttons:0});near(w.camYaw,y);near(w.pitch,p);ev('mousemove',{movementX:140,movementY:50,buttons:0});
 near(w.camYaw,y-.308);near(w.pitch,p+.11);
 // World eye reuses the first-person camera but a table needs a normal cursor.
 table=true;frame();assert.equal(unlocks,1);assert.ok(view.firstPerson);
 const prior=w.camYaw;ev('mousemove',{movementX:200,movementY:20,buttons:0});near(w.camYaw,prior);
 ev('pointerdown',{pointerType:'mouse',button:0,clientX:10,clientY:10});assert.equal(locks,1);
 table=false;frame();let consumed=0;
 ev('pointerdown',{pointerType:'mouse',button:0,clientX:10,clientY:10,preventDefault(){consumed++}});
 assert.equal(locks,2);assert.equal(consumed,1,'capture click must not become a gameplay click');
 menu=true;frame();assert.equal(unlocks,2);assert.equal(view.firstPerson,false);
 menu=false;frame();
 doc.activeElement=doc.createElement('input');doc.activeElement.blur=()=>{doc.activeElement=null;};
 ev('pointerdown',{pointerType:'mouse',button:0,clientX:10,clientY:10});assert.equal(locks,3,'one world click restores input after a closed search');
 doc.pointerLockElement=null;events.pointerlockchange();
 ev('pointermove',{pointerType:'mouse',buttons:0,clientX:50,clientY:20});
 ev('pointermove',{pointerType:'mouse',buttons:0,clientX:100,clientY:40});near(w.camYaw,prior);
 ev('pointerdown',{pointerType:'mouse',button:0,clientX:100,clientY:40});assert.equal(locks,4);
 desktop=false;frame();assert.equal(unlocks,3);
 toggleViaV();frame();assert.equal(view.firstPerson,false);
 toggleViaV();frame();assert.ok(view.firstPerson);assert.equal(locks,4,'controller/touch never locks');
});
test('unavailable pointer lock falls back to mouse hover while preserving touch drag',()=>{
 const {ctx,d,doc,win,key,toggleViaV}=setup(),view=createPlayerView(ctx),w=d.walker.w;
 const ev=(name,fields)=>{for(const fn of win.ls[name]||[])fn({target:ctx.canvas,preventDefault(){},stopImmediatePropagation(){},...fields});};
 toggleViaV();view.begin(.016);const y=w.camYaw,p=w.pitch;
 ev('pointermove',{pointerType:'mouse',buttons:0,clientX:40,clientY:45});
 ev('pointermove',{pointerType:'mouse',buttons:0,clientX:90,clientY:65});
 near(w.camYaw,y-.11);near(w.pitch,p+.044);
 ev('pointerdown',{pointerType:'touch',button:0,pointerId:3,clientX:40,clientY:50});
 ev('pointermove',{pointerType:'touch',pointerId:3,clientX:90,clientY:60});
 near(w.camYaw,y-.41);near(w.pitch,p+.104);
 ev('keydown',{key:'Alt',code:'AltLeft'});const freed=w.camYaw;
 ev('pointermove',{pointerType:'mouse',clientX:100,clientY:100});ev('pointermove',{pointerType:'mouse',clientX:160,clientY:120});
 near(w.camYaw,freed);
});

test('a late browser capture after a menu opens is immediately released',()=>{
 const {ctx,doc,key,toggleViaV}=setup(), events={};let blocked=false,exits=0;
 doc.addEventListener=(name,fn)=>{events[name]=fn;};
 ctx.blocked=()=>blocked;ctx.canvas.requestPointerLock=()=>{};
 doc.exitPointerLock=()=>{exits++;doc.pointerLockElement=null;events.pointerlockchange();};
 const view=createPlayerView(ctx);toggleViaV();view.begin(.016);
 blocked=true;view.begin(.016);
 doc.pointerLockElement=ctx.canvas;events.pointerlockchange();
 assert.equal(exits,1);assert.equal(doc.pointerLockElement,null);assert.equal(view.firstPerson,false);
});

test('automatic headset first person requires both the real XR capability and a supported browser family',()=>{
  const cases=[
    ['Mozilla/5.0 (X11; Linux x86_64; Quest 3) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36 OculusBrowser/35.0.0.0 VR',true,0,'quest'],
    ['Mozilla/5.0 (Linux; Android 12; Quest 2) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36 OculusBrowser/35.0.0.0',true,0,'quest'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15',true,0,'vision'],
    ['visionOS Safari/605.1.15',true,0,'vision'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15',true,5,''],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15',false,0,''],
    ['Quest 3 OculusBrowser/35.0',false,0,''],
    ['Ray-Ban Meta Display Browser',true,0,''],
    ['Mozilla/5.0 (Windows NT 10.0) Chrome/130.0.0.0 Safari/537.36',true,0,''],
    ['Mozilla/5.0 (Linux; Android 14; Pixel) Chrome/130.0.0.0 Mobile Safari/537.36',true,5,''],
  ];
  for(const [ua,supported,touch,expect] of cases)assert.equal(headsetBrowser(ua,supported,touch),expect,ua);
});

test('headset gets a flat eye and optional Enter VR button; only a trusted in-world click starts immersive VR',async()=>{
  const {ctx,doc}=setup();
  let starts=0,locks=0,saves=0,blocking=false,support=true,probe,session;
  const ua=Object.getOwnPropertyDescriptor(navigator,'userAgent');
  ctx.desktopMouse=()=>true;ctx.blocked=()=>blocking;ctx.resize=()=>{};
  ctx.canvas.requestPointerLock=()=>locks++;
  localStorage.setItem=()=>saves++;
  ctx.renderer.xr={getReferenceSpace:()=>new EventTarget(),setReferenceSpaceType(){},setFramebufferScaleFactor(){},setFoveation(){},async setSession(){}};
  Object.defineProperty(globalThis,'isSecureContext',{value:true,configurable:true});
  Object.defineProperty(navigator,'userAgent',{value:'Quest 3 OculusBrowser/35.0 VR',configurable:true});
  Object.defineProperty(navigator,'xr',{configurable:true,value:{
    isSessionSupported:async mode=>{assert.equal(mode,'immersive-vr');return support;},
    addEventListener:(event,fn)=>{if(event==='devicechange')probe=fn;},
    requestSession:async()=>{
      starts++;session=new EventTarget();session.end=async()=>session.dispatchEvent(new Event('end'));return session;
    },
  }});
  try{
    const vr=doc.getElementById('pv-vr'),button=doc.getElementById('pv-return-button');
    const view=createPlayerView(ctx),flush=()=>new Promise(setImmediate);
    for(let i=0;i<15&&vr.disabled;i++)await flush();
    assert.equal(vr.disabled,false);
    view.startAtHelm();view.begin(.016);
    assert.equal(view.firstPerson,true);assert.equal(view.requested,true);
    assert.equal(button.textContent,'Enter VR');assert.equal(button.hidden,false);
    assert.deepEqual([starts,locks,saves],[0,0,0]);
    view.toggle();view.begin(.016);
    assert.equal(view.firstPerson,false);assert.equal(button.hidden,true);
    view.startAtHelm();view.begin(.016);
    assert.equal(view.firstPerson,true);
    support=false;await probe();view.begin(.016);
    assert.equal(view.firstPerson,false);assert.equal(button.hidden,true);
    support=true;await probe();view.begin(.016);
    assert.equal(view.firstPerson,true);assert.equal(button.hidden,false);
    await button.onclick({isTrusted:false});
    blocking=true;await button.onclick({isTrusted:true});blocking=false;
    assert.deepEqual([starts,locks],[0,0]);
    await button.onclick({isTrusted:true});view.begin(.016);
    assert.equal(starts,1);assert.equal(view.immersive,true);assert.equal(button.hidden,true);
    await session.end();
  }finally{
    delete navigator.xr;delete navigator.userAgent;delete globalThis.isSecureContext;
    if(ua)Object.defineProperty(navigator,'userAgent',ua);
  }
});
