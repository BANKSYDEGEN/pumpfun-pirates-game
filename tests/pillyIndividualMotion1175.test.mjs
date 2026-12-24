import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
register('./helpers/threeLoader.mjs',import.meta.url);
const T=await import('three');
const {makePillyRaider}=await import('../js/crewAiPilly.js');
const {createEnemies,pillyVisualPhase,PVE_KINDS}=await import('../js/island/moneyMakers/enemies.js');
const {RAIDER_WINDUP,RAIDER_RECOVERY,RAIDER_FLINCH}=await import('../js/raiderMotion.js');
const canvas=()=>({getContext:()=>({clearRect(){},fillRect(){},fillText(){}})});
function offline(t){
 const before={doc:globalThis.document,fetch:globalThis.fetch,progress:globalThis.ProgressEvent};
 globalThis.document={baseURI:'https://offline.invalid/',createElement:canvas};
 globalThis.fetch=async req=>{const u=new URL(req.url||String(req));assert.equal(u.origin,'https://offline.invalid');const bytes=await readFile(fileURLToPath(new URL('..'+u.pathname,import.meta.url)));return new Response(bytes,{status:200,headers:{'content-length':String(bytes.length)}});};
 globalThis.ProgressEvent??=class extends Event{constructor(n,p){super(n);Object.assign(this,p);}};
 t.after(()=>{globalThis.document=before.doc;globalThis.fetch=before.fetch;globalThis.ProgressEvent=before.progress;});
}
function sample(actor){
 const body=actor.root.getObjectByName(actor.low&&!actor.musket?'pilly-raider-lite':'pilly-raider-rig');
 assert.ok(body);
 const joint=body.getObjectByName('arm_R')||body;
 return {joint:joint.quaternion.clone(),pos:body.position.clone(),blade:actor.socket.children[0].quaternion.clone()};
}
const delta=(a,b)=>Math.max(a.joint.angleTo(b.joint),a.pos.distanceTo(b.pos),a.blade.angleTo(b.blade));
test('stable per-life visual seed independent of encounter RNG; unique same-camp actors',()=>{
 const old=Math.random;Math.random=()=>{throw Error('encounter RNG unexpectedly sampled')};
 try{
  const phases=Array.from({length:20},(_,i)=>pillyVisualPhase(i+1,920,-312));
  assert.equal(new Set(phases).size,20);assert(phases.every(v=>v>=0&&v<1));
  assert.equal(phases[2],pillyVisualPhase(3,920,-312));
  assert.notEqual(phases[2],pillyVisualPhase(3,920,-311));
 }finally{Math.random=old;}
});
test('actual Low/High body and armed native rigs: independent idle/gait, identical procedural swing gate, fixed radius and weapon fit',async t=>{
 offline(t);
 for(const [low,armed] of [[true,false],[false,false],[true,true],[false,true]]){
  const opts={low,armed},a=await makePillyRaider({...opts,phase:.17}),b=await makePillyRaider({...opts,phase:.67});
  try{
   assert.equal(a.hitRadius,b.hitRadius);assert.equal(a.tris,b.tris);
   let idle=0,run=0;
   for(let i=0;i<150;i++){
    const moving=i>=50,chase=i>=50&&i<100,st={still:!moving,moving,chase,dt:.033,t:i*.033};
    for(const q of [a,b]){q.update(st);if(armed)q.setWeaponPose({mode:'carry'});}
    const d=delta(sample(a),sample(b));
    if(i<50)idle=Math.max(idle,d);else run=Math.max(run,d);
   }
   assert.ok(idle>.015,'native idle phase should differ '+idle);
   assert.ok(run>.02,'native gait phase should differ '+run);
   if(armed)for(const q of [a,b])for(const mode of ['carry','aim','fire','reload']){
    q.update({moving:false,still:true,dt:.033,t:4});q.setWeaponPose({mode,progress:.45,pitch:.08});q.root.updateMatrixWorld(true);
    const grip=q.musket.localToWorld(new T.Vector3(0,-.014,.365));
    const hand=q.root.getObjectByName('pilly-patrol-right-hand').getWorldPosition(new T.Vector3());
    assert.ok(grip.distanceTo(hand)<1e-6,mode+' must stay fitted throughout independent idle phase');
   }
   console.log(low?'Low':'High',armed?'armed':'sword','idle max angle/metres',idle.toFixed(4),'moving',run.toFixed(4));
   // Equal procedural windup/swing/recovery at every exact sample. Body
   // stance can differ, but the committed blade's local drive is unshifted.
   for(const left of [RAIDER_WINDUP+RAIDER_RECOVERY,.36,.27,RAIDER_RECOVERY,.1,0]){
    for(const q of [a,b]){
     q.update({moving:false,chase:false,still:false,swing:left,windup:RAIDER_WINDUP,hitT:0,dt:.033,t:5});
     if(armed)q.setWeaponPose({mode:'melee'});
    }
    assert.ok(a.socket.children[0].quaternion.angleTo(b.socket.children[0].quaternion)<1e-6);
    assert.equal(a.sword.visible,true);assert.equal(b.sword.visible,true);
   }
  }finally{a.dispose();b.dispose();}
 }
});
test('real createEnemies lazy-loaded native Low and High actors: phase differs but same hit clock, damage, HP and interruption',async t=>{
 offline(t);
 for(const low of [true,false]){
  const p={x:0,z:0,y:0,alive:true},hits=[];let now=0;
  const core=createEnemies({root:new T.Group(),low,ground:()=>0,blocked:()=>false,me:()=>p,emitKills:false,hurt:(n,kind,e)=>hits.push({n,kind,id:e.id,now})});
  const es=[core.spawn('raider',-1.3,0,{home:[0,0],tag:'story'}),core.spawn('raider',1.3,0,{home:[0,0],tag:'story'})];
  try{
   const deadline=Date.now()+5000;
   while(es.some(e=>!e.pilly?.root)&&Date.now()<deadline)await new Promise(r=>setTimeout(r,10));
   assert.ok(es.every(e=>e.pilly?.root),'real lazy body loaded');
   const [a,b]=es;assert.ok(delta(sample(a.pilly),sample(b.pilly))>.005,'actual spawn seeds rig phase');
   for(const e of es)e.cool=0;
   for(let i=0;i<9;i++){now+=.05;core.tick(.05,now);}
   assert.equal(hits.length,2);assert.equal(hits[0].now,hits[1].now);
   assert.ok(hits.every(h=>h.n===PVE_KINDS.raider.dmg));assert.ok(es.every(e=>e.hp===e.max&&e.max===PVE_KINDS.raider.hp));
   for(const e of es){e.cool=0;e.swing=0;}now+=.05;core.tick(.05,now);
   assert.ok(es.every(e=>e.swing>RAIDER_RECOVERY));
   for(const e of es)core.damage(e,5,'musket',{high:true,side:1});
   assert.ok(es.every(e=>e.hitT===RAIDER_FLINCH&&e.swing===0&&e.hp===PVE_KINDS.raider.hp-5));
   for(let i=0;i<6;i++){now+=.05;core.tick(.05,now);}
   assert.equal(hits.length,2,'no phantom hit after interrupted windup');
  }finally{core.clear();}
 }
});
test('same-life seed survives Low/High construction and delayed lazy body swap without resetting combat state',async t=>{
 offline(t);
 const seed=pillyVisualPhase(7,144,-288),path=[{moving:false,still:true},{moving:true,chase:true},{moving:true,chase:false}];
 const checkpoints=[];
 for(const low of [true,false,true,false]){
  const rig=await makePillyRaider({low,phase:seed});
  try{
   for(let k=0;k<path.length;k++)for(let i=0;i<12;i++)rig.update({...path[k],dt:.033,t:k*.396+i*.033});
   checkpoints.push(sample(rig));
  }finally{rig.dispose();}
 }
 // Same native rig construction after intervening different LOD allocation
 // uses the original immutable phase, not Three object ID or global RNG.
 assert.ok(delta(checkpoints[0],checkpoints[2])<1e-6);
 assert.ok(delta(checkpoints[1],checkpoints[3])<1e-6);
 for(const low of [true,false]){
  const cap={x:8,z:0,y:0,alive:true},core=createEnemies({root:new T.Group(),low,ground:()=>0,me:()=>cap,emitKills:false});
  const e=core.spawn('raider',2,3,{home:[144,-288],tag:'local_patrol'});
  const aim={x:2,z:3,dx:1,dz:0,dy:0,at:10};
  Object.assign(e,{marksman:true,aim,wind:.22,swing:.43,windup:.48,hitT:.14,yaw:.73,cool:1.2});
  const snapshot={x:e.x,z:e.z,yaw:e.yaw,aim:e.aim,wind:e.wind,swing:e.swing,windup:e.windup,hitT:e.hitT,cool:e.cool,hp:e.hp};
  try{
   const deadline=Date.now()+5000;
   while(!e.pilly?.root&&Date.now()<deadline)await new Promise(r=>setTimeout(r,10));
   assert.ok(e.pilly?.root&&e.pilly.musket);
   for(const [key,value] of Object.entries(snapshot))assert.equal(e[key],value,key+' cannot be changed by asset completion');
  }finally{core.clear();}
 }
});
