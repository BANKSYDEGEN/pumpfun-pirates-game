import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import './helpers/threeRegister.mjs';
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
async function ready(e){const end=Date.now()+5000;while(!e.pilly?.root&&Date.now()<end)await new Promise(r=>setTimeout(r,10));assert.ok(e.pilly?.root,'actual native Pilly loaded');}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' != '+b);
function fixture(t,low,{combat=false,bone=false}={}){
 const wall=(x,z)=>x<4&&z>1e-8;let p=null,now=0;const hits=[];
 const core=createEnemies({root:new T.Group(),low,ground:()=>0,blocked:wall,me:()=>p,emitKills:false,hurt:(n,k,e)=>hits.push([now,n,k,e.id])});
 const e=core.spawn('raider',0,0,{home:[6,6],tag:'story',pilly:!bone});e.cool=.55;e.yaw=Math.PI/2;e.o.rotation.y=e.yaw;
 t.after(()=>core.clear());
 return{core,e,hits,run(i){
  if(combat&&i===45)p={x:e.x+2.8,z:0,y:0,alive:true};
  const x=e.x,z=e.z,prev=e.swing;now+=.05;core.tick(.05,now);
  assert.ok(!wall(e.x,e.z),'same actual collision mask');
  return{vx:e.x-x,vz:e.z-z,committed:e.swing>prev+.05,now};
 }};
}
for(const low of [true,false])test((low?'Low':'High')+' actual roaming native rig faces its accepted slide along a prop',async t=>{
 offline(t);const f=fixture(t,low);await ready(f.e);
 const native=f.e.pilly.update,frames=[];f.e.pilly.update=s=>{frames.push(s);native(s)};
 const rig=f.e.pilly.root.getObjectByName(low?'pilly-raider-lite':'pilly-raider-rig');assert.ok(rig);
 let samples=0,error=0,rigError=0;
 for(let i=0;i<140;i++){
  const {vx,vz}=f.run(i),s=frames.at(-1);
  if(Math.hypot(vx,vz)>1e-5&&Math.abs(vz)<1e-8&&f.e.x<3.99){
   samples++;error+=Math.abs(wrap(Math.atan2(vx,vz)-f.e.o.rotation.y));
   f.e.o.updateMatrixWorld(true);const forward=new T.Vector3(0,0,1).applyQuaternion(rig.getWorldQuaternion(new T.Quaternion()));
   rigError+=Math.abs(wrap(Math.atan2(vx,vz)-Math.atan2(forward.x,forward.z)));
   assert.ok(s.moving&&!s.chase);
   close(s.side,0);
  }
 }
 assert.equal(samples,110);assert.ok(error/samples<.01);assert.ok(rigError/samples<.14,'actual rendered rig world-facing error '+rigError/samples);
 close(f.e.x,4.6367390695869934);close(f.e.z,1.9185567647302917);
 assert.equal(f.hits.length,0);assert.equal(f.e.hp,f.e.max);
});
for(const low of [true,false])test((low?'Low':'High')+' same blocked patrol into combat uses original committed facing, reach, hit and recovery clocks',async t=>{
 offline(t);const f=fixture(t,low,{combat:true});await ready(f.e);
 const swings=[];
 for(let i=0;i<140;i++){const {committed,now}=f.run(i);if(committed)swings.push([now,f.e.yaw,f.e.cool,f.e.swing]);}
 assert.deepEqual(swings.map(s=>Math.round(s[0]*100)),[275,405,535,665]);
 for(const s of swings){close(s[1],1.1840935123862908);close(s[2],1.3);close(s[3],.45);}
 assert.deepEqual(f.hits.map(h=>[Math.round(h[0]*100),...h.slice(1)]),[[300,7,'raider',1],[430,7,'raider',1],[560,7,'raider',1],[690,7,'raider',1]]);
 close(f.e.x,3.234022939798442);close(f.e.z,-.6360181536064495);
 assert.equal(f.e.hp,f.e.max);
});
test('ordinary bone fallback keeps original goal-facing wall slide',t=>{
 const old=globalThis.document;globalThis.document={createElement:canvas};t.after(()=>{globalThis.document=old;});
 const f=fixture(t,true,{bone:true});
 for(let i=0;i<40;i++)f.run(i);
 assert.ok(f.e.x>1&&Math.abs(f.e.z)<1e-8);
 assert.ok(Math.abs(wrap(Math.PI/2-f.e.o.rotation.y))>.65,'legacy non-Pilly facing untouched');
});
