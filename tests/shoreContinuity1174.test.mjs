import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {readFileSync} from 'node:fs';
register('./helpers/threeLoader.mjs',import.meta.url);
const T=await import('three');
const {makeTrail,makeMover,followStep}=await import('../js/onfoot/followPath.js');
const {createShoreCrewCombat,SHORE_CREW}=await import('../js/onfoot/shoreCrew.js');
const {FLAG_ESCORT_BACK,FLAG_ESCORT_SIDE}=await import('../js/onfoot/followers.js');
const {PirateGLB}=await import('../js/pirateGLB.js');
const {gait,playLocomotion}=await import('../js/onfoot/locomotion.js');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
const {nodeDraco}=await import('./helpers/armDraco.mjs');
const {gfxFlags}=await import('../js/phoneMode.js');
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function formation(escort=false,local=true){
 const p={x:0,z:10,yaw:0},trail=makeTrail();
 for(let i=0;i<=20;i++)trail.push(0,i*.5);
 const back=escort?FLAG_ESCORT_BACK:[2.4,4,5.6],side=escort?FLAG_ESCORT_SIDE:[-1,1,0];
 const crew=back.map((b,i)=>({x:side[i],z:p.z-b,yaw:0,speed:0,idleT:0,look:0,stuck:0}));
 let wall=()=>false;
 const step=()=>{for(let i=0;i<3;i++)followStep(crew[i],p,.05,{trail,move:makeMover((...q)=>wall(...q)),free:(...q)=>!wall(...q),back:back[i],side:side[i],i,stableSide:local});};
 return{p,trail,crew,step,block:fn=>wall=fn};
}
test('own shore slots and actual CTF escort lanes stay put during 720 degrees of stationary captain yaw; resume actual path on a bend',()=>{
 for(const escort of [false,true]){
  const f=formation(escort),orig=f.crew.map(c=>({x:c.x,z:c.z}));let min=Infinity;
  for(let i=0;i<200;i++){f.p.yaw=i*.075;f.step();for(let j=0;j<3;j++){assert.ok(distance(orig[j],f.crew[j])<1e-8);assert.equal(f.crew[j].followTravelSpeed,0);}}
  f.p.yaw=Math.PI*.5;
  for(let i=0;i<100;i++){f.p.x+=.2;f.trail.push(f.p.x,f.p.z);f.step();for(let j=0;j<3;j++)for(let k=0;k<j;k++)min=Math.min(min,distance(f.crew[j],f.crew[k]));}
  assert.ok(f.crew.every(c=>c.x>12));assert.ok(min>.85,'corner gap '+min);
  // Running leader has legitimate trailing distance to settle first.
  for(let i=0;i<100;i++)f.step();
  assert.ok(f.crew.every(c=>c.followTravelSpeed===0));
  const last=f.crew.map(c=>({x:c.x,z:c.z}));
  for(let i=0;i<80;i++){f.p.yaw+=.1;f.step();}
  for(let j=0;j<3;j++)assert.ok(distance(last[j],f.crew[j])<1e-8,'stable after actual movement and settle');
 }
 // Legacy pet/remote path stays original and still uses the supplied yaw.
 const legacy=formation(false,false);const old=legacy.crew.map(c=>({x:c.x,z:c.z}));
 legacy.p.yaw=Math.PI;for(let i=0;i<100;i++)legacy.step();
 assert.ok(distance(old[0],legacy.crew[0])>.5);assert.equal(legacy.crew[0].followTravelSpeed,null);
});
test('blocked own follower reports no visual walking while physical speed and old mover stay live',()=>{
 const f=formation();f.p.x=4;f.p.z=10;f.trail.push(f.p.x,f.p.z);f.block(()=>true);
 const at=f.crew.map(c=>({x:c.x,z:c.z}));
 for(let i=0;i<15;i++){f.step();assert.ok(f.crew.every((c,j)=>distance(c,at[j])<1e-8));assert.ok(f.crew.every(c=>c.followTravelSpeed===0));}
 assert.ok(f.crew.some(c=>c.speed>1),'physical input not overwritten');f.block(()=>false);f.step();assert.ok(f.crew.some(c=>c.followTravelSpeed>.2));
});
function fights(){
 const c={x:0,z:0,y:0,shoreSlot:0,body:{},p:{object:{userData:{}}}},p={x:-1,z:0,y:0},a={x:1.72,z:0,y:0},b={x:5,z:0,y:0};
 let pool=[a,b],wall=()=>false,forbid=false,marks=[],intercepts=[],tm=0,crew=[c];
 const world={ground:()=>0,water:()=>null,blocked:(...v)=>wall(...v)};
 const combat=createShoreCrewCombat({world,followers:()=>({list:crew,hurtShore:()=>true}),player:()=>p,targets:()=>pool.map(actor=>({actor,canStrike:!forbid,hit:(who,n)=>{marks.push({actor,who,n,tm});return true;},intercept:forbid?(who=>{intercepts.push({actor,who,tm});return true;}):undefined})),safe:()=>false,enabled:()=>true});
 combat.command('attack');
 const step=n=>{for(let i=0;i<n;i++){tm+=.05;combat.tick(.05);}};
 return{c,p,a,b,combat,marks,intercepts,step,get tm(){return tm},pool:v=>pool=v,wall:v=>wall=v,forbid:()=>forbid=true};
}
test('committed sword windup stays with original hostile instead of restarting on better scan score',()=>{
 const f=fights();f.step(1);assert.equal(f.c.shoreWind,.55);f.b.x=.2;f.step(12);
 assert.equal(f.marks.length,1);assert.equal(f.marks[0].actor,f.a);assert.equal(f.marks[0].n,12);
 assert.ok(f.marks[0].tm>=.55);assert.ok(f.c.shoreStrike>0);
 f.combat.hurt(f.c,8);assert.equal(f.c.shoreStrike,0);assert.equal(f.c.p.object.userData.shoreCrewStrike,0);assert.equal(f.c.shoreFlinch,.2);
});
for(const mode of ['dead','missing','range','cover','friendly'])test('committed swing cancels safely on '+mode+' and cannot instantly hit new target',()=>{
 const f=fights();f.step(3);assert.ok(f.c.shoreWind>0);
 if(mode==='dead')f.a.dead=true;
 if(mode==='missing')f.pool([f.b]);
 if(mode==='range')f.a.x=2.4;
 if(mode==='cover')f.wall(x=>x>.4&&x<1.5);
 if(mode==='friendly')f.pool([f.p,f.c,f.b]);
 f.b.x=.2;f.step(12);assert.equal(f.marks.length,0);assert.equal(f.c.shoreWind,0);
 f.step(18);assert.equal(f.marks.length,0,'no accelerated replacement attack');
 f.step(40);assert.ok(f.marks.length>0);assert.ok(f.marks.every(m=>m.actor===f.b&&m.n===12),'only legitimate new target, no stale or friendly hit');
});
test('receipt-backed target permits only existing intercept, not damage',()=>{
 const f=fights();f.forbid();f.step(13);assert.equal(f.marks.length,0);assert.equal(f.intercepts.length,1);assert.equal(f.intercepts[0].actor,f.a);
});
async function geometryOnly(url){
 const path=new URL('../'+new URL(url,'file:///').pathname.slice(1),import.meta.url),raw=readFileSync(path);
 const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder);
 loader.register(()=>({name:'geometryTest',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));
 return loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
}
test('actual male/female High/Low native skeleton gait stops on blocked feet and resumes on genuine travel',async t=>{
 const before={...gfxFlags},original={self:globalThis.self,document:globalThis.document,Image:globalThis.Image};
 t.after(()=>{Object.assign(gfxFlags,before);for(const [k,v] of Object.entries(original)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}});
 globalThis.self=globalThis;globalThis.Image=class{set src(s){queueMicrotask(()=>this.onload?.())}};
 globalThis.document={baseURI:'file:///',createElement:()=>({getContext:()=>null})};
 t.mock.method(GLTFLoader.prototype,'loadAsync',geometryOnly);t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
 Object.assign(gfxFlags,{ultra:false,compact:true,phoneMode:true,nativeTex:false});
 for(const female of [false,true])for(const lod of ['lo','hi']){
  const rig=await PirateGLB.create({female,lod});assert.ok(rig.v7&&rig.atlasMeshes.length);
  const f=formation(),c=f.crew[0];f.p.z+=4;f.trail.push(f.p.x,f.p.z);
  for(let i=0;i<15;i++){f.step();playLocomotion(rig,gait(c.followTravelSpeed,rig.clip),c.followTravelSpeed);rig.update(.05);}
  assert.ok(['walk','run'].includes(rig.clip));
  f.block(()=>true);for(let i=0;i<7;i++){f.step();playLocomotion(rig,gait(c.followTravelSpeed,rig.clip),c.followTravelSpeed);rig.update(.05);}
  assert.equal(rig.clip,'idle');assert.ok(c.speed>0);assert.equal(c.followTravelSpeed,0);
  f.block(()=>false);for(let i=0;i<8;i++){f.step();playLocomotion(rig,gait(c.followTravelSpeed,rig.clip),c.followTravelSpeed);rig.update(.05);}
  assert.ok(['walk','run'].includes(rig.clip));rig.dispose?.();
 }
 const src=readFileSync(new URL('../js/onfoot/followers.js',import.meta.url),'utf8');
 assert.match(src,/env\.stableSide=!!shoreRoster/);assert.match(src,/c\.p\.update\(dt,dryGait\?\(c\.followTravelSpeed\?\?0\):c\.speed,c\.pose\)/);
});
