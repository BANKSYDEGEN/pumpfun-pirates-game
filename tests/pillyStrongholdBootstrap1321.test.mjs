import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyPopulationWorld,applyStrongholdStatus,strongholdPopulationEnabled,strongholdTreasuryEnabled} from '../js/worldPopulation.js';
globalThis.location=new URL('https://offline.invalid/?coast=1');
const {createWorldAdmin}=await import('../js/adminWorld.js');
const T=await import('three'),F=await import('../js/island/foot.js');
const {strongholdHit,pillyStronghold:fort}=await import('../js/island/areas/pillyStronghold.js');
const {createEnemies}=await import('../js/island/moneyMakers/enemies.js');
const {createPillyPatrol}=await import('../js/dock/pillyPatrol.js');
let now=Date.now();
const yes=[{k:'bell_stronghold',on_:true},{k:'island_gold',on_:true}];
let reads=0;
async function worldReply(rows,world={},error=null){
 reads++;
 const get=k=>error?null:!!rows?.some(r=>r.k===k&&r.on_===true);
 return {ok:true,strongholdV1:get('bell_stronghold'),strongholdGoldV1:get('island_gold'),populationV1:true,populationDensityV1:true,minimapV1:true,holidayV1:true,raidV1:false,raidRewardV1:false,raidRoleCertifiedV1:false,raidRoleProbeV1:false,serverNow:++now,world,at:'2026-12-28T00:00:00.000Z'};
}
test('actual client cold world fetch with public metadata fixture enables fort without bag, preserves off and no reward reads',async()=>{
 globalThis.window={};assert.equal(strongholdPopulationEnabled(),false);
 window.PFP_INV_FLAGS={bell_stronghold:true,island_gold:false};assert.equal(strongholdPopulationEnabled(),true);assert.equal(strongholdTreasuryEnabled(),false);delete window.PFP_INV_FLAGS;
 const world={'!pop_land_pilly':{enabled:true}};
 let reply=await worldReply(null,world,{message:'offline'});assert.equal(reply.strongholdV1,null);assert.equal(reply.strongholdGoldV1,null);
 const game={};const admin=createWorldAdmin({dock:()=>null,game,isOwner:()=>false,invRead:async(action)=>{assert.equal(action,'admin_world_get');return reply}});
 window.PFP_INV_FLAGS={bell_stronghold:true,island_gold:true};
 const unavailable=reply;reply={...reply};delete reply.strongholdV1;delete reply.strongholdGoldV1;await admin.fetchWorld();
 assert.equal(strongholdPopulationEnabled(),true);assert.equal(strongholdTreasuryEnabled(),true);
 reply=unavailable;await admin.fetchWorld();assert.equal(strongholdPopulationEnabled(),false);assert.equal(strongholdTreasuryEnabled(),false);
 delete window.PFP_INV_FLAGS;reply=await worldReply(yes,world);assert.equal(reply.strongholdV1,true);assert.equal(reply.strongholdGoldV1,true);
 await admin.fetchWorld();assert.equal(strongholdPopulationEnabled(),true);assert.equal(window.PFP_INV_FLAGS,undefined);assert.equal(game.raidV1,false);
 reply=await worldReply([yes[0],{...yes[1],on_:false}],world);assert.equal(reply.strongholdV1,true);assert.equal(reply.strongholdGoldV1,false);await admin.fetchWorld();
 window.PFP_INV_FLAGS={bell_stronghold:true,island_gold:true};assert.equal(strongholdPopulationEnabled(),true);assert.equal(strongholdTreasuryEnabled(),false);
 const ctx=fort.build({low:true}),toasts=[];const step=()=>{ctx.player([-452,545],{toast:t=>toasts.push(t)});ctx.player([-452,596],{toast:t=>toasts.push(t)})};
 step();assert.equal(toasts.at(-1),'PILLY ISLAND · FORT');
 reply=await worldReply([yes[0]],world);assert.equal(reply.strongholdV1,true);assert.equal(reply.strongholdGoldV1,false);await admin.fetchWorld();assert.equal(strongholdPopulationEnabled(),true);assert.equal(strongholdTreasuryEnabled(),false);step();assert.equal(toasts.at(-1),'PILLY ISLAND · FORT');
 reply=await worldReply([{...yes[0],on_:false},yes[1]],world);assert.equal(reply.strongholdV1,false);await admin.fetchWorld();
 reply=await worldReply(null,world,{message:'offline'});assert.equal(reply.strongholdV1,null);assert.equal(reply.strongholdGoldV1,null);await admin.fetchWorld();assert.equal(strongholdPopulationEnabled(),false);
 reply=await worldReply(yes,{'!pop_land_pilly':{enabled:false}});await admin.fetchWorld();assert.equal(strongholdPopulationEnabled(),false);
 reply=await worldReply(yes,world);await admin.fetchWorld();assert.equal(strongholdPopulationEnabled(),true);assert.equal(strongholdTreasuryEnabled(),true);step();assert.match(toasts.at(-1),/Defeat 4 different guards/);ctx.onDispose();
 assert.equal(applyStrongholdStatus(false,reply.serverNow-1,performance.now(),false),false);assert.equal(strongholdPopulationEnabled(),true);assert.equal(strongholdTreasuryEnabled(),true);
 assert.equal(strongholdPopulationEnabled(performance.now()+91000),false);assert.equal(strongholdTreasuryEnabled(performance.now()+91000),false);assert.equal(reads,8);
});
const atlas=new Proxy({},{get:()=>[0,0,1,1]});
F.buildStreet(atlas,true,[]);F.buildInland(atlas,true,[]);F.buildCoast(atlas,true,[],false);
for(const low of [true,false]){
 test('actual terrain and GLB: cold garrison stays visible in protected view, all 12 slots, tier '+(low?'Low':'High'),async()=>{
  const saved={document:globalThis.document,fetch:globalThis.fetch,ProgressEvent:globalThis.ProgressEvent};
  globalThis.document={baseURI:'https://offline.invalid/',createElement:()=>({getContext:()=>({clearRect(){},fillRect(){}})})};
  globalThis.ProgressEvent??=class extends Event{constructor(name,props){super(name);Object.assign(this,props)}};
  globalThis.fetch=async req=>{
    assert.equal(req.url??String(req),'https://offline.invalid/assets/pirates/items/v7/pet_pilly.glb');
    const bytes=readFileSync(new URL('../assets/pirates/items/v7/pet_pilly.glb',import.meta.url));
    return new Response(bytes,{headers:{'content-length':String(bytes.length)}});
  };
  try{
   const p={x:-496,z:561,y:6.5,alive:true},cores=[];let protectedView=true,hurt=0,awards=0,finishHit;
   const patrol=createPillyPatrol({world:{root:new T.Group(),ground:F.H,water:F.waterAt,deckAt:F.areaDeckAt,blocked:(x,z)=>F.hitCollider(x,z,.45),rayTrees:strongholdHit},
      layout:{footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z]},actor:()=>protectedView?null:p,streamActor:()=>p,strongholdEnabled:strongholdPopulationEnabled,
      low,hurt:()=>hurt++,reward:{hit:async()=>{awards++;return new Promise(r=>{finishHit=r})}},
      enemies:ctx=>{const c=createEnemies(ctx);cores.push(c);return c;}});
   const active=()=>cores.flatMap(c=>c.list);const cap=low?4:8,seen=new Set();
   applyPopulationWorld({});applyStrongholdStatus(false,++now);patrol.tick(.05,true);assert.equal(active().length,0);
   applyStrongholdStatus(true,++now,performance.now(),false);assert.equal(strongholdTreasuryEnabled(),false);
   for(const px of [-496,-452,-408]){
    p.x=px;p.y=F.H(p.x,p.z);for(let j=0;j<130;j++){patrol.tick(.05,true);assert.ok(active().length<=cap);for(const e of active())seen.add(e.spawnId);}
    assert.ok(active().length);
    for(let i=0;i<200&&active().some(e=>e.pilly?.pending);i++)await new Promise(r=>setTimeout(r,10));
    assert.equal(active().filter(e=>e.pilly?.root?.parent===e.o).length,active().length);
    const e=active()[0];assert.equal(patrol.trace(p.x,p.z,{x:0,z:1},200),null);assert.equal(patrol.sword(p,{x:0,z:1},{}),false);assert.deepEqual(patrol.crewTargets(),[]);assert.equal(patrol.hit({e},20),false);
   }
   assert.deepEqual([...seen].sort((a,b)=>a-b),Array.from({length:12},(_,i)=>40+i));assert.equal(awards,0);assert.equal(hurt,0);
   protectedView=false;p.x=-452;p.z=596;p.y=F.H(p.x,p.z);for(let i=0;i<108;i++)patrol.tick(.05,true);
   assert.ok(active().some(e=>e.alertUntil>0));
   const old=active()[0];assert.equal(patrol.hit({e:old},20),true);assert.equal(awards,1);assert.ok(old.rewardBusy);
   protectedView=true;patrol.tick(.05,true);assert.ok(active().length);assert.equal(old.o.parent,null);assert.ok(!active().includes(old));assert.ok(active().every(e=>!e.encounter));
   const replacement=active()[0],hp=replacement.hp;
   finishHit({ok:true,hp:1,dead:false});await Promise.resolve();await Promise.resolve();assert.equal(replacement.hp,hp);assert.equal(patrol.hit({e:replacement},20),false);assert.equal(awards,1);
   protectedView=false;patrol.tick(.05,true);assert.ok(active().length);assert.equal(replacement.o.parent,null);assert.ok(active().every(e=>!e.encounter));protectedView=true;patrol.tick(.05,true);
   applyPopulationWorld({'!pop_land_pilly':{enabled:false}});patrol.tick(.05,true);assert.equal(active().length,0);
   applyPopulationWorld({});for(let i=0;i<30;i++)patrol.tick(.05,true);assert.ok(active().length);applyStrongholdStatus(false,++now);patrol.tick(.05,true);assert.equal(active().length,0);
  }finally{Object.assign(globalThis,saved)}
 });
}
test('actual reward queue cannot start queued encounters or hit a stale encounter after protected transition',async()=>{
 const {createPatrolRewards}=await import('../js/dock/pillyRewards.js');
 const saved={document:globalThis.document,fetch:globalThis.fetch,ProgressEvent:globalThis.ProgressEvent};
 globalThis.document={baseURI:'https://offline.invalid/',createElement:()=>({getContext:()=>({clearRect(){},fillRect(){}})})};
 globalThis.ProgressEvent??=class extends Event{constructor(name,props){super(name);Object.assign(this,props)}};
 globalThis.fetch=async req=>{
  assert.equal(req.url??String(req),'https://offline.invalid/assets/pirates/items/v7/pet_pilly.glb');
  const bytes=readFileSync(new URL('../assets/pirates/items/v7/pet_pilly.glb',import.meta.url));
  return new Response(bytes,{headers:{'content-length':String(bytes.length)}});
 };
 try{
  let releaseStart,started;const calls=[],credits=[],notices=[];
  const starting=new Promise(r=>started=r);
  const rewards=createPatrolRewards({call:async(action,body)=>{
    calls.push([action,body.spawn]);assert.equal(action,'isl_patrol_v2_start');started();return new Promise(r=>releaseStart=r);
  },refreshPresence:async()=>{},netId:()=> 'fixture',credit:r=>credits.push(r),notify:t=>notices.push(t)});
  const p={x:-452,z:596,y:F.H(-452,596),alive:true},cores=[];let protectedView=false;
  const patrol=createPillyPatrol({world:{root:new T.Group(),ground:F.H,water:F.waterAt,deckAt:F.areaDeckAt,blocked:(x,z)=>F.hitCollider(x,z,.45),rayTrees:strongholdHit},
      layout:{footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z]},actor:()=>protectedView?null:p,streamActor:()=>p,strongholdEnabled:strongholdPopulationEnabled,
      low:true,hurt:()=>{},reward:rewards,enemies:ctx=>{const c=createEnemies(ctx);cores.push(c);return c;}});
  applyPopulationWorld({});applyStrongholdStatus(true,++now,performance.now(),true);
  for(let i=0;i<130;i++)patrol.tick(.05,true);
  const [e1,e2]=cores.flatMap(c=>c.list);assert.ok(e1&&e2);
  assert.equal(patrol.hit({e:e1},20),true);assert.equal(patrol.hit({e:e2},20),true);await starting;
  protectedView=true;patrol.tick(.05,true);assert.equal(e1.o.parent,null);assert.equal(e2.o.parent,null);
  releaseStart({ok:true,encounter:'synthetic-old-encounter',hp:100});
  await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
  assert.equal(calls.length,1);assert.deepEqual(calls[0],['isl_patrol_v2_start',e1.spawnId]);assert.equal(credits.length,0);assert.equal(notices.length,0);
  const replacement=cores.flatMap(c=>c.list)[0];assert.ok(replacement);assert.equal(patrol.hit({e:replacement},20),false);assert.ok(!replacement.encounter);
  assert.ok(!e1.rewardBusy&&!e2.rewardBusy);
 }finally{Object.assign(globalThis,saved)}
});
