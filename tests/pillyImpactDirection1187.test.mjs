import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
register('./helpers/threeLoader.mjs',import.meta.url);
const T=await import('three');
const {createEnemies}=await import('../js/island/moneyMakers/enemies.js');
const canvas=()=>({getContext:()=>({clearRect(){},fillRect(){},fillText(){}})});
function offline(t){
 const before={doc:globalThis.document,fetch:globalThis.fetch,progress:globalThis.ProgressEvent};
 globalThis.document={baseURI:'https://offline.invalid/',createElement:canvas};
 globalThis.fetch=async req=>{const u=new URL(req.url||String(req));assert.equal(u.origin,'https://offline.invalid');const bytes=await readFile(fileURLToPath(new URL('..'+u.pathname,import.meta.url)));return new Response(bytes,{status:200,headers:{'content-length':String(bytes.length)}});};
 globalThis.ProgressEvent??=class extends Event{constructor(n,p){super(n);Object.assign(this,p);}};
 t.after(()=>{globalThis.document=before.doc;globalThis.fetch=before.fetch;globalThis.ProgressEvent=before.progress;});
}
const {createPillyPatrol,PATROL_SITE}=await import('../js/dock/pillyPatrol.js');
async function ready(e){const deadline=Date.now()+5000;while(!e.pilly?.root&&Date.now()<deadline)await new Promise(r=>setTimeout(r,10));assert.ok(e.pilly?.root);}
function tilt(e){const q=e.pilly.root.getObjectByName(e.pilly.low&&!e.pilly.musket?'pilly-raider-lite':'pilly-raider-rig');assert.ok(q);return q.getObjectByName('body')||q;}
function lean(e,core,dt=.034){let state;const update=e.pilly.update;e.pilly.update=st=>{state=st;update(st);};core.tick(dt);e.pilly.update=update;assert.ok(state.hitT>0);const node=tilt(e),hit=node.quaternion.clone();update({...state,dt:0,hitT:0});const idle=node.quaternion.clone();const delta=hit.multiply(idle.invert());return new T.Euler().setFromQuaternion(delta,'YXZ');}
const hitDirs=[{x:0,z:1,front:-1,side:0},{x:0,z:-1,front:1,side:0},{x:1,z:0,front:0,side:1},{x:-1,z:0,front:0,side:-1}];
for(const low of [true,false])test(`${low?'Low':'High'} actual native story and Coliseum Pilly react away from centered musket/sword impacts`,async t=>{
 offline(t);for(const [kind,tag] of [['raider','story'],['captain','horde']]){
  const p={x:0,y:0,z:0,alive:true};const core=createEnemies({root:new T.Group(),ground:()=>0,me:()=>p,low,emitKills:false,blocked:()=>false});
  const e=core.spawn(kind,0,0,{tag,hp:100});await ready(e);
  try{for(const weapon of ['musket','sword'])for(const yaw of [0,Math.PI/2])for(const dir of hitDirs){
   e.yaw=yaw;e.hitT=0;core.syncHp(e,100);p.x=(dir.x*Math.cos(yaw)+dir.z*Math.sin(yaw))*2;p.z=(-dir.x*Math.sin(yaw)+dir.z*Math.cos(yaw))*2;e.o.rotation.y=yaw;
   const f={x:-p.x/2,z:-p.z/2};const rays=Object.assign(()=>true,{ray:{o:[p.x,1.1,p.z],d:[f.x,0,f.z]}});
   const hit=weapon==='musket'?core.shot(p.x,p.z,f,8,5,rays):core.sword(p,f,{reach:2.2,arc:1.2,dmg:5});
   assert.ok(hit);assert.equal(e.hp,95);assert.ok(Math.abs(e.hitSide-dir.side)<1e-6);assert.ok(Math.abs(e.hitForward-dir.front)<1e-6);
   const v=lean(e,core);if(dir.front)assert.ok(v.x*dir.front>.04,`${kind} ${weapon} pitch ${v.x}`);else assert.ok(v.z*dir.side>.035,`${kind} ${weapon} roll ${v.z}`);
  }}finally{core.clear();}
 }
});
for(const low of [true,false])test(`${low?'Low':'High'} real patrol trace snapshots impact direction, denied receipt leaves HP unchanged`,async t=>{
 offline(t);const [x,z]=PATROL_SITE.home,p={x,y:0,z:z+2,alive:true};let core;const asks=[],settle=[];
 const world={root:new T.Group(),ground:()=>0,water:()=>null,blocked:()=>false};
 const patrol=createPillyPatrol({sites:[PATROL_SITE],world,actor:()=>p,low,layout:{footToHarbor:(...a)=>a,harborToFoot:(...a)=>a},reward:{hit:(e,s)=>{asks.push(s);return new Promise(r=>settle.push(r));}},enemies:ctx=>(core=createEnemies(ctx))});
 const e=core.spawn('raider',x,z,{tag:'local_patrol'});Object.assign(e,{yaw:0,spawnId:1,slot:0,route:0,turnAt:20,alertUntil:50,wind:0});t.after(()=>patrol.clear());await ready(e);
 const f={x:0,z:-1};const hit=patrol.trace(p.x,p.z,f,8,Object.assign(()=>true,{ray:{o:[p.x,1.1,p.z],d:[0,0,-1]}}));assert.ok(hit);assert.ok(patrol.hit(hit,19));assert.equal(e.hp,45);assert.equal(e.hitForward,-1);assert.equal(Math.abs(e.hitSide),0);
 settle.shift()({ok:false});await new Promise(r=>setImmediate(r));assert.equal(e.hp,45);assert.equal(e.bar.material.visible,false);
 assert.ok(patrol.hit(hit,19));e.yaw=Math.PI;settle.shift()({ok:true,hp:26});await new Promise(r=>setImmediate(r));assert.equal(e.hp,26);assert.equal(e.hitForward,-1,'retains original contact-side sample on delayed receipt');assert.equal(asks.length,2);assert.ok(asks.every(a=>!Object.hasOwn(a,'recoilSide')&&!Object.hasOwn(a,'recoilForward')));
 // A paid patrol still cannot take crew-authored damage. Local practice is
 // the established exception; it uses that crew member as the visual source.
 const crew={x:x+1,y:0,z,p:{object:{}},shoreFight:true};const target=patrol.crewTargets()[0];assert.equal(target.hit(crew,5),false);assert.equal(e.hp,26);
 e.practice=true;e.yaw=0;assert.equal(target.hit(crew,5),true);assert.equal(e.hp,21);assert.equal(e.hitSide,1);assert.equal(e.hitForward,0);assert.equal(asks.length,2);
});
