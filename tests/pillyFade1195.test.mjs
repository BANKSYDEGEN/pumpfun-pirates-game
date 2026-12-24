import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=process.env.PFP_BASE?pathToFileURL(process.env.PFP_BASE+'/'):new URL('../',import.meta.url);
const from=x=>import(new URL(x,root).href);
const {makePillyRaider}=await from('js/crewAiPilly.js');
const {createEnemies}=await from('js/island/moneyMakers/enemies.js');
const {RAIDER_WINDUP,RAIDER_RECOVERY}=await from('js/raiderMotion.js');
const canvas=()=>({getContext:()=>({clearRect(){},fillRect(){},fillText(){}})});
function offline(t){
 const before={doc:globalThis.document,fetch:globalThis.fetch,progress:globalThis.ProgressEvent};
 globalThis.document={baseURI:'https://offline.invalid/',createElement:canvas};
 globalThis.fetch=async req=>{const u=new URL(req.url||String(req));assert.equal(u.origin,'https://offline.invalid');const bytes=await readFile(fileURLToPath(new URL(u.pathname.slice(1),root)));return new Response(bytes,{status:200,headers:{'content-length':String(bytes.length)}});};
 globalThis.ProgressEvent??=class extends Event{constructor(n,p){super(n);Object.assign(this,p);}};
 t.after(()=>{globalThis.document=before.doc;globalThis.fetch=before.fetch;globalThis.ProgressEvent=before.progress;});
}
function capture(t){
 const byRoot=new Map(), original=T.AnimationMixer.prototype.clipAction;
 T.AnimationMixer.prototype.clipAction=function(...args){const a=original.apply(this,args),root=this.getRoot(),byName=byRoot.get(root)||{};byName[a.getClip().name]=a;byRoot.set(root,byName);return a;};
 t.after(()=>{T.AnimationMixer.prototype.clipAction=original;});
 return actor=>{
  const rig=actor.root.getObjectByName('pilly-raider-rig'),a=byRoot.get(rig);
  assert.ok(a?.Idle&&a?.Walk&&a?.Run,'native GLTF actions present');return a;
 };
}
const close=(a,b,e=1e-6)=>Math.abs(a-b)<e;
const weight=a=>a.getEffectiveWeight();
function phaseAdvance(now,then,duration){return (now-then+duration)%duration;}
function armFit(actor){const hand=actor.root.getObjectByName('pilly-patrol-right-hand');actor.root.updateMatrixWorld(true);return actor.musket.localToWorld(new T.Vector3(0,-.014,.365)).distanceTo(hand.getWorldPosition(new T.Vector3()));}
async function ready(e){const deadline=Date.now()+5000;while(!e.pilly?.root&&Date.now()<deadline)await new Promise(r=>setTimeout(r,10));assert.ok(e.pilly?.root);}
for(const [low,armed] of [[true,true],[false,true],[false,false]])test((low?'Low':'High')+' '+(armed?'armed':'sword')+' native GLTF crossfade uses frame clock, slow stride remains slow',async t=>{
 offline(t);const actions=capture(t);
 const actor=await makePillyRaider({low,armed,phase:.17});t.after(()=>actor.dispose());
 const a=actions(actor),dt=.05,pace=.02;let now=0;
 const frame=(s={})=>{now+=dt;actor.update({moving:false,still:true,dt,t:now,...s});if(armed)actor.setWeaponPose({mode:s.swing?'melee':'carry'});};
 for(let i=0;i<6;i++)frame();
 assert.ok(close(weight(a.Idle),1));frame({moving:true,still:false,pace});
 const start=a.Walk.time;
 for(let i=0;i<3;i++)frame({moving:true,still:false,pace});
 const dw=phaseAdvance(a.Walk.time,start,a.Walk.getClip().duration);
 console.log((low?'Low':'High')+' '+(armed?'armed':'sword')+' tiny step 0.20s wall, walk='+weight(a.Walk)+', idle='+weight(a.Idle)+', walk-clock='+dw);
 assert.ok(close(dw,3*dt*pace),'same travel-scaled clip time '+dw);
 assert.ok(weight(a.Walk)>.99&&weight(a.Idle)<.01,'walk blend resolves after .14 wall seconds even at pace .02');
 if(armed)assert.ok(armFit(actor)<1e-6,'musket grip remains fitted at tiny pace');
 // Run at real speed then idle and deliberately interrupt a transition.
 // Each fade has the same bounded wall-clock and the swing's own overlay
 // still comes from encounter-supplied time identical at different pace.
 const walkStart=a.Walk.time,walkDuration=a.Walk.getClip().duration,runDuration=a.Run.getClip().duration;
 frame({moving:true,still:false,chase:true,pace:1});
 const wantRun=(walkStart/walkDuration*runDuration+dt)%runDuration;
 assert.ok(close(a.Run.time,wantRun),'preserves normalized walk→run phase');
 assert.ok(close(phaseAdvance(a.Walk.time,walkStart,walkDuration),dt),'outgoing walk uses same measured new pace');
 for(let i=0;i<4;i++)frame({moving:true,still:false,chase:true,pace:1});
 assert.ok(weight(a.Run)>.99&&weight(a.Walk)<.01);
 const runStart=a.Run.time;
 frame({moving:true,still:false,pace:.03});
 const wantWalk=(runStart/runDuration*walkDuration+dt*.03)%walkDuration;
 assert.ok(close(a.Walk.time,wantWalk),'preserves normalized run→walk phase');
 assert.ok(close(phaseAdvance(a.Run.time,runStart,runDuration),dt*.03),'outgoing run also keeps travel-scaled clock');
 const names=[a.Idle,a.Walk,a.Run],before=names.map(q=>[q.time,weight(q)]),mixTime=a.Walk.getMixer().time;
 actor.update({moving:true,still:false,pace:.03,dt:0,t:now});
 assert.deepEqual(names.map(q=>[q.time,weight(q)]),before);
 assert.equal(a.Walk.getMixer().time,mixTime,'zero dt advances neither fade nor clip clocks');
 if(armed){
  actor.setWeaponPose({mode:'reload',progress:.45,pitch:.08});const q=actor.musket.quaternion.clone(),pos=actor.musket.position.clone();
  assert.ok(armFit(actor)<1e-6);
  actor.update({moving:true,still:false,pace:.03,dt:0,t:now});
  actor.setWeaponPose({mode:'reload',progress:.45,pitch:.08});
  assert.ok(q.angleTo(actor.musket.quaternion)<1e-6&&pos.distanceTo(actor.musket.position)<1e-6);
  assert.ok(armFit(actor)<1e-6,'zero dt preserves reload prop/grip');
 }
 for(let i=0;i<4;i++)frame();
 assert.ok(weight(a.Idle)>.99&&weight(a.Run)<.01&&weight(a.Walk)<.01);
 const swing=RAIDER_WINDUP+RAIDER_RECOVERY*.5;
 frame({swing,windup:RAIDER_WINDUP,still:false});const blade=actor.socket.children[0].quaternion.clone();
 frame({swing,windup:RAIDER_WINDUP,still:false,pace:.02});
 assert.ok(blade.angleTo(actor.socket.children[0].quaternion)<1e-6,'melee overlay clock unchanged');
 assert.equal(actor.sword.visible,true);
});
test('actual high Pilly createEnemies tiny legal shoulder yield, no attack/HP changes and completed walk blend',async t=>{
 offline(t);const actions=capture(t),hits=[],core=createEnemies({root:new T.Group(),low:false,ground:()=>0,me:()=>({alive:true,x:0,y:0,z:0}),blocked:()=>false,emitKills:false,hurt:n=>hits.push(n),directive:e=>({x:e.x,z:e.z,chase:true,hold:true})});
 const a=core.spawn('raider',-2,0,{tag:'story'}),b=core.spawn('captain',2,0,{tag:'horde'});t.after(()=>core.clear());await ready(a);await ready(b);
 for(let i=0;i<6;i++)core.tick(.05);
 // Both bodies are just inside their actual summed-radius spacing guard.
 // Existing solver moves less than a millimetre per step for several
 // frames; no authored route, hitbox, or attack input is altered.
 const gap=a.pilly.hitRadius*a.K.scale+b.pilly.hitRadius*b.K.scale+.02;
 a.x=-gap/2+.001;b.x=gap/2-.001;a.o.position.x=a.x;b.o.position.x=b.x;
 const states=[],original=a.pilly.update;a.pilly.update=s=>{states.push({...s});original(s);};
 const aa=actions(a.pilly),before={x:a.x,z:a.z,hp:a.hp,max:a.max};
 for(let i=0;i<4;i++)core.tick(.05);
 const move=Math.hypot(a.x-before.x,a.z-before.z);
 console.log('actual spacing',JSON.stringify({move,steps:states.map(s=>({moving:s.moving,pace:s.pace,chase:s.chase})),walk:weight(aa.Walk),idle:weight(aa.Idle)}));
 assert.ok(move>0&&move<.004,'real bounded small motion');
 assert.ok(states.every(s=>s.moving&&!s.chase&&s.pace>0&&s.pace<.04));
 assert.ok(weight(aa.Walk)>.99&&weight(aa.Idle)<.01,'actual tiny movement selects walk on time');
 assert.equal(hits.length,0);assert.equal(a.hp,before.hp);assert.equal(b.hp,b.max);assert.equal(a.swing,0);assert.equal(b.swing,0);
});
