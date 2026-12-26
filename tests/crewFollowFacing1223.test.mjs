import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
register('./helpers/threeLoader.mjs',import.meta.url);
const tier=process.env.PFP_CREW_FACING_TIER;
if(!tier){
 for(const quality of ['low','high'])test(quality+' actual native three dry followers face accepted prop detour',()=>{
  const out=execFileSync(process.execPath,[fileURLToPath(import.meta.url)],{env:{...process.env,PFP_CREW_FACING_TIER:quality},encoding:'utf8'});
  assert.match(out,/native dry facing/);console.log(out.trim().split('\n').find(s=>s.includes('native dry facing')));
 });
 test('only meaningful own dry detours change heading; legacy, direct, no-motion and regroup semantics stay exact',async()=>{
  const root=process.env.PFP_BASE?pathToFileURL(process.env.PFP_BASE+'/'):new URL('../',import.meta.url);
  const {makeTrail,makeMover,followStep}=await import(new URL('js/onfoot/followPath.js',root));
  function frame({stableSide=true,blocked=()=>false,stuck=0,lost=40,target=[4,4]}={}){
   const c={x:0,z:0,yaw:0,speed:3,stuck,idleT:0,look:0},p={x:4,z:4,yaw:0},trail=makeTrail();trail.push(4,4);
   const result=followStep(c,p,.05,{trail,move:makeMover(blocked,[.6,-.6,1.2,-1.2]),free:()=>true,back:0,fixedStart:target,stableSide,lost});
   return {c,result};
  }
  const oldYaw=Math.PI/8, wall=(x,z)=>x>0;
  const legacy=frame({stableSide:false,blocked:wall}).c;
  assert.equal(legacy.x,0);assert.ok(legacy.z>0);assert.equal(legacy.followTravelSpeed,null);assert.equal(legacy.yaw,oldYaw);
  const dry=frame({blocked:wall}).c;
  assert.deepEqual([dry.x,dry.z,dry.speed,dry.stuck],[legacy.x,legacy.z,legacy.speed,legacy.stuck]);assert.equal(dry.yaw,0);
  const direct=frame().c;assert.ok(direct.x>0&&direct.x===direct.z);assert.equal(direct.yaw,oldYaw);
  const tiny=frame({blocked:wall,target:[4,.04]}).c;
  assert.ok(tiny.followTravelSpeed>0&&tiny.followTravelSpeed<=.13);
  assert.ok(Math.abs(tiny.yaw-Math.atan2(4,.04)*.5)<1e-12);
  const stopped=frame({blocked:()=>true}).c;assert.deepEqual([stopped.x,stopped.z,stopped.followTravelSpeed],[0,0,0]);assert.equal(stopped.yaw,oldYaw);
  const blocked=(x,z)=>!(x>0&&z>x*2);
  const snap=frame({blocked,stuck:1.49}).c;assert.equal(snap.stuck,0);assert.equal(snap.yaw,oldYaw);
  const lost=frame({lost:1});assert.equal(lost.result,'tp');assert.equal(lost.c.yaw,0);
  const src=readFileSync(new URL('js/onfoot/followers.js',root),'utf8');
  assert.match(src,/env\.stableSide=!!shoreRoster&&!c\.body\.swim&&!c\.body\.air&&!c\.body\.climb&&!c\.body\.hop/);
  assert.match(src,/if\(tickRecovery\(c,dt,camera,i<shown\)\)return/);
  assert.ok(src.indexOf('if(c.deckTransfer)')<src.indexOf('env.stableSide='));
  assert.ok(src.indexOf('if (c.fight) {',src.indexOf('env.stableSide='))<src.indexOf('if (followStep(c, W'));
 });
} else await run(tier==='low');
async function run(low){
 const root=process.env.PFP_BASE?pathToFileURL(process.env.PFP_BASE+'/'):new URL('../',import.meta.url);
 const T=await import('three'),{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js'),{MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
 const {nodeDraco}=await import('./helpers/armDraco.mjs'),{fakeDom}=await import('./helpers/fakeDom.mjs');
 const {doc}=fakeDom();doc.baseURI='file:///';globalThis.self=globalThis;
 const create=doc.createElement;doc.createElement=tag=>{const el=create(tag);if(tag==='canvas')el.getContext=()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?(_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});return el;};
 globalThis.Image=class{set src(s){queueMicrotask(()=>this.onload?.())}};
 GLTFLoader.prototype.loadAsync=async url=>{const src=readFileSync(new URL(new URL(url,'file:///').pathname.slice(1),root));const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder);loader.register(()=>({name:'geom',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));return loader.parseAsync(src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength),'');};
 T.TextureLoader.prototype.load=()=>new T.Texture();
 const {createFollowers}=await import(new URL('js/onfoot/followers.js',root)),{gfxFlags}=await import(new URL('js/phoneMode.js',root)),{setCrewLoadout}=await import(new URL('js/crewLoadout.js',root));
 Object.assign(gfxFlags,{ultra:false,compact:low,phoneMode:low,nativeTex:!low});
 setCrewLoadout({crewhat:'none',crewoutfit:'shirtless',crewpants:'classic_pants',crewboots:'boots_classic'});
 const W={x:0,y:0,z:0,yaw:0,jumps:0},world={ground:()=>0,water:()=>null,deckAt:()=>null,blocked:(x,z)=>Math.hypot(x-9.5,z-9.5)<.4};
 const scene=new T.Scene(),team=createFollowers({scene,world,walker:{w:W},low,stageLocal:true,shoreRoster:{health:()=>100},lookSeedOf:i=>i});
 for(let i=0;i<5;i++)team.prepareNext();
 for(let i=0;i<200&&!team.list.every(c=>c.p.viewLook.v4?.gearKey);i++)await new Promise(r=>setImmediate(r));
 assert.equal(team.list.length,3);assert.ok(team.list.every(c=>c.p.viewLook.v4?.gearKey&&c.p.viewLook.v4.v7),'real native staged rigs loaded');
 const identities=team.list.map(c=>({actor:c,body:c.p.object,rig:c.p.viewLook.v4,ticket:c.p.viewLook.v4.gearTicket}));
 team.enter(true);Math.random=()=>.375;
 const logs=[],angles=[];let tick=0;
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const step=(x,z,yaw)=>{
  Object.assign(W,{x,z,yaw});assert.ok(!world.blocked(x,z),'captain walks legitimate route');const prev=team.list.map(c=>[c.x,c.z]);team.update(.05);tick++;
  for(const [i,c]of team.list.entries()){
   const dx=c.x-prev[i][0],dz=c.z-prev[i][1],d=Math.hypot(dx,dz),o=c.p.object;
   assert.equal(c,identities[i].actor);assert.equal(o,identities[i].body);assert.equal(c.p.viewLook.v4,identities[i].rig);assert.equal(c.p.viewLook.v4.gearTicket,identities[i].ticket);
   assert.ok(!world.blocked(c.x,c.z)&&!c.body.air&&!c.body.swim);
   o.updateMatrixWorld(true);const q=o.getWorldQuaternion(new T.Quaternion()),f=new T.Vector3(0,0,1).applyQuaternion(q),a=Math.atan2(f.x,f.z),err=d>1e-5?Math.abs(wrap(a-Math.atan2(dx,dz))):0;
   const log={tick,i,x:c.x,z:c.z,y:c.y,physicalSpeed:c.speed,travelSpeed:c.followTravelSpeed,stuck:c.stuck,idleT:c.idleT,blocked:world.blocked(c.x,c.z),captainDist:Math.hypot(c.x-x,c.z-z),bodyAir:c.body.air,bodySwim:c.body.swim,modelVisible:o.visible,clip:c.p.viewLook.v4.clip};
   assert.ok(log.captainDist>=1.58,'same nonintersecting captain contact distance');
   logs.push(log);if(d>1e-5&&['walk','run'].includes(log.clip))angles.push(err*180/Math.PI);
  }
 };
 for(let i=0;i<10;i++)step(0,0,0);
 for(let i=1;i<=40;i++)step(0,i*.2,0);
 for(let i=1;i<=55;i++)step(i*.2,8,Math.PI/2);
 for(let i=1;i<=40;i++)step(11,8+i*.2,0);
 for(let i=0;i<80;i++)step(11,16,0);
 const path= createHash('sha256').update(JSON.stringify(logs)).digest('hex');
 const mean=angles.reduce((a,b)=>a+b,0)/angles.length,peak=Math.max(...angles),wide=angles.filter(a=>a>45).length;
 console.log('native dry facing',low?'Low':'High','path',path,'walking samples',angles.length,'mean',mean,'peak',peak,'over45',wide);
 // v1241's close-body soft yielding intentionally changes the physical
 // trajectory during the prop turn. Keep the historical hashes for the
 // independently run prior source and pin the exact new candidate path.
 const yielding=readFileSync(new URL('js/onfoot/followPath.js',root),'utf8').includes('export function dryCrewYield');
 const old=low?'519b91c728ad206f2494be8a1e95ba9b641f11c7ebd17086b238ee55e36a51ff':'bbfaccf93c445e11c3a528448dff07fec5fa09b5ebecf8d617aa5907a6845b4c';
 const next=low?'1f04acdaee23d6d3b0cfaca0566cfb98968ad4d5b7738fe5a2224626869520f2':'b443e2bf3f9f3e692ea8e8703d5d7f1b6f08c8b60c17444f4e22cda401a23064';
 assert.equal(path,yielding?next:old,'exact prior or new dry body motion/identity gait path');
 assert.equal(angles.length,yielding?412:409);assert.ok(mean<2.1);assert.ok(peak<40);assert.equal(wide,0);
 team.dispose();
}
