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
async function ready(es){const deadline=Date.now()+5000;while(es.some(e=>!e.pilly?.root)&&Date.now()<deadline)await new Promise(r=>setTimeout(r,10));assert.ok(es.every(e=>e.pilly?.root),'native Pilly assets loaded');}
const step=(core,e,dt=.05)=>{const x=e.x,z=e.z;core.tick(dt);return Math.hypot(e.x-x,e.z-z);};
for(const low of [true,false])test(`${low?'Low':'High'} native Pilly idle at blocked return-home, genuine gait resumes on clearing`,async t=>{
 offline(t);let blocked=true,tag='story';const core=createEnemies({root:new T.Group(),low,ground:()=>0,blocked:(x,z)=>blocked&&z>0,me:()=>null,emitKills:false});
 const e=core.spawn('raider',0,0,{home:[0,8],tag});t.after(()=>core.clear());await ready([e]);
 const states=[];const native=e.pilly.update;e.pilly.update=st=>{states.push(st);native(st);};
 for(let i=0;i<40;i++)assert.equal(step(core,e),0);
 assert.ok(states.every(s=>!s.moving&&s.still),'blocked pure-axis zero step must be idle, not Walk at pace zero');
 blocked=false;let moved=0;for(let i=0;i<20;i++)moved+=step(core,e);
 assert.ok(moved>1);assert.ok(states.slice(-20).every(s=>s.moving&&!s.chase&&s.pace>0));
 blocked=true;for(let i=0;i<10;i++)assert.equal(step(core,e),0);assert.ok(states.slice(-10).every(s=>!s.moving&&s.still));
 console.log(`native ${low?'Low':'High'} blocked 2s at 0m; released travel ${moved.toFixed(3)}m`);
});
for(const low of [true,false])test(`${low?'Low':'High'} native Pilly spread-only travel plays walk in held PvE positions, stops when spaced`,async t=>{
 offline(t);const hits=[];const core=createEnemies({root:new T.Group(),low,ground:()=>0,blocked:()=>false,me:()=>({x:0,y:0,z:0,alive:true}),emitKills:false,hurt:n=>hits.push(n),directive:e=>({x:e.x,z:e.z,chase:true,hold:true})});
 const es=[core.spawn('gladiator',0,0,{tag:'horde'}),core.spawn('raider',0,0,{tag:'thornwatch-practice'}),core.spawn('captain',0,.08,{tag:'story'})];t.after(()=>core.clear());await ready(es);
 const poses=es.map(e=>{const poses=[],native=e.pilly.update;e.pilly.update=st=>{poses.push(st);native(st);};return poses;});
 let moves=0,peak=0;for(let i=0;i<160;i++){const old=es.map(e=>[e.x,e.z]);core.tick(.05);for(let j=0;j<es.length;j++){const e=es[j],d=Math.hypot(e.x-old[j][0],e.z-old[j][1]),s=poses[j].at(-1);if(d>1e-5){moves++;peak=Math.max(peak,d);assert.ok(s.moving&&!s.chase&&s.pace>0,'spacing-only root travel must use actual walking pose');}else assert.equal(s.moving,false);}}
 assert.ok(moves>10);assert.equal(hits.length,0);assert.ok(es.every(e=>e.hp===e.max));assert.ok(poses.every(p=>!p.at(-1).moving));console.log(`native ${low?'Low':'High'} spread steps ${moves}, peak ${peak.toFixed(3)}m, no hits`);
});
