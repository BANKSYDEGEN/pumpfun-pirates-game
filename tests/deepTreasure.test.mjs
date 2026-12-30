import test from 'node:test';
import {evaluateDeepTreasureClaim,DEEP_TREASURE_SITE_MAP,DEEP_TREASURE_COOLDOWN_MS} from '../supabase/functions/pvp/deepTreasure.ts';
import assert from 'node:assert/strict';
import {fakeDom} from './helpers/fakeDom.mjs';
fakeDom({search:'?coast=1'});
const F=await import('../js/island/foot.js'),CO=await import('../js/island/coast.js');
const {insideSafeZoneH}=await import('../js/island/safeZones.js');
const {inSailSea}=await import('../js/dock/canoe.js');
const {buildCoastalWreck}=await import('../js/seaLife.js');
const {DEEP_TREASURE_SITES,DEEP_TREASURE_VERSION,diveTelemetry,chestXZ,deepTreasureEligibility,createDeepTreasure,validatedTreasureLoot}=await import('../js/dock/deepTreasure.js');
test('eight distinct deep-water wrecks outside safe zone and within sailing and terrain bounds',()=>{
 const seen=new Set();
 for(const q of DEEP_TREASURE_SITES){
  assert(!seen.has(q.id));seen.add(q.id);
  for(let dx=-8;dx<=8;dx+=2)for(let dz=-8;dz<=8;dz+=2){
   const x=q.x+dx,z=q.z+dz,h=CO.toHarbor(x,z),water=F.waterAt(x,z);
   assert.equal(F.WATER_KIND.k,'sea',q.id);assert(water-F.H(x,z)>=15&&water-F.H(x,z)<=21,q.id);
   assert(F.insideTerrainWalkGrid(x,z)&&!F.hitCollider(x,z)&&inSailSea(...h)&&!insideSafeZoneH(...h),q.id);
  }
  const [x,z]=chestXZ(q);const {G,X0,Z0,CH}=F.TERRAIN;
  assert.equal(Math.floor((x-X0)/(G*CH)),Math.floor((q.x-X0)/(G*CH)),q.id);
  assert.equal(Math.floor((z-Z0)/(G*CH)),Math.floor((q.z-Z0)/(G*CH)),q.id);
 }
 assert.equal(seen.size,8);
});
for(const low of [false,true])test('all wreck meshes and chest claim anchors are placed on seabed, '+(low?'Low':'High'),()=>{
 for(const q of DEEP_TREASURE_SITES){
  const b=buildCoastalWreck(q,F.H,F,low);assert(b&&b.treasure,q.id);
  const {x,y,z}=b.treasure;assert(Math.abs(y-F.H(x,z)-.55)<1e-6);
  const auth=DEEP_TREASURE_SITE_MAP.get(q.id),[hx,hz]=CO.toHarbor(x,z);
  assert(Math.hypot(hx-auth.chestX,y-auth.chestY,hz-auth.chestZ)<.35,q.id);
  assert(b.floor(x,z)>F.H(x,z)+.5,q.id);
  const pos=b.geo.attributes.position;
  assert(pos.count>200);assert(pos.count<5000);
  for(let i=0;i<pos.count;i++)assert(Number.isFinite(pos.getY(i))&&pos.getY(i)<-10,q.id);
  b.geo.dispose();
 }
});
const site={id:'deep_blackwake',x:40,z:-330,y:-16.85};
const oxygen={entitled:true,submerged:true,airLeft:80,mode:'free_swim',divePosVerified:true,deepTreasureVersion:DEEP_TREASURE_VERSION};
const w={active:true,freeSwimming:true,x:40,y:-16.2,z:-330};
const instance='pfp-harbor-1';
const ctx={active:true,w,site,water:0.05,oxygen,instance,evidence:diveTelemetry(w,.05,instance)};
test('claim is depth-, distance-, active dive-, and server scuba-authority-gated',()=>{
 assert.equal(deepTreasureEligibility(ctx),'ready');
 assert.equal(deepTreasureEligibility({...ctx,evidence:null}),'VERIFYING DIVE POSITION…');
 assert.equal(deepTreasureEligibility({...ctx,instance:'pfp-harbor-2'}),'VERIFYING DIVE POSITION…');
 assert.equal(deepTreasureEligibility({...ctx,w:{...w,y:-5}}),null);
 assert.equal(deepTreasureEligibility({...ctx,w:{...w,x:43}}),null);
 assert.equal(deepTreasureEligibility({...ctx,w:{...w,freeSwimming:false}}),null);
 assert.equal(deepTreasureEligibility({...ctx,oxygen:{...oxygen,entitled:false}}),'SCUBA KIT REQUIRED');
 assert.equal(deepTreasureEligibility({...ctx,oxygen:{...oxygen,airLeft:0}}),'SURFACE FOR AIR');
 assert.equal(deepTreasureEligibility({...ctx,oxygen:{...oxygen,deepTreasureVersion:undefined}}),'TREASURE SALVAGE UNAVAILABLE');
});
test('no practice reward; transport retry uses identical request ID and only actual receipt refreshes inventory',async()=>{
 let t=0,calls=[],refreshed=0,notes=[],reply={ok:false,error:'offline'};
 const d=createDeepTreasure({sample:()=>ctx,call:async(...a)=>{calls.push(a);return reply;},notify:m=>notes.push(m),refresh:()=>refreshed++,now:()=>t,requestId:()=> 'req-1'});
 assert.equal(await d.claim(),false);assert.equal(refreshed,0);assert.equal(await d.claim(),false);
 t=4000;reply={ok:true,site:site.id,receipt:'receipt-1',nextClaimAt:14400000,items:{'isl:sea_pearl':1}};assert.equal(await d.claim(),true);
 assert.equal(refreshed,1);assert.equal(calls.length,2);assert.deepEqual(calls[0],calls[1]);
});
test('identity reset discards outstanding server reply rather than refresh another player',async()=>{
 let finish,refresh=0;const d=createDeepTreasure({sample:()=>ctx,call:()=>new Promise(r=>finish=r),notify:()=>{},refresh:()=>refresh++,requestId:()=> 'r'});
 const p=d.claim();d.reset();finish({ok:true,site:site.id,receipt:'r',nextClaimAt:14400000,items:{'isl:sea_pearl':1}});assert.equal(await p,false);assert.equal(refresh,0);
});
const T=await import('three');
const {createCoastalWrecks}=await import('../js/seaLife.js');
const {createFreeSwim}=await import('../js/onfoot/freeSwim.js');
for(const low of [false,true])test('stream every wreck at actual terrain grid detail and dive to chest then surface: '+(low?'Low':'High'),()=>{
 const root=new T.Group(),wrecks=createCoastalWrecks({footRoot:root,FM:F,quality:low?'low':'high'});
 const {X0,Z0,G,NX,NZ,CH}=F.TERRAIN;
 let time=0;
 for(const q of DEEP_TREASURE_SITES){
  const i=Math.floor((q.x-X0)/(G*CH)),j=Math.floor((q.z-Z0)/(G*CH));
  const pos=[],step=low?2:1;
  for(let z=j*CH;z<=Math.min(NZ,(j+1)*CH);z+=step)for(let x=i*CH;x<=Math.min(NX,(i+1)*CH);x+=step){
   const xx=X0+x*G,zz=Z0+z*G;pos.push(xx,F.H(xx,zz),zz);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  const m=new T.Mesh(geo);m.name='chunk_'+i+'_'+j;root.add(m);
  wrecks.update({x:q.x,y:-15,z:q.z},++time);
  const site=wrecks.treasure();assert(site&&site.id===q.id,q.id);
  const [hx,hz]=CO.toHarbor(site.x,site.z);
  const world={water:(x,z)=>F.waterAt(...CO.fromHarbor(x,z)),ground:(x,z)=>Math.max(F.H(...CO.fromHarbor(x,z)),wrecks.floor(...CO.fromHarbor(x,z))),blocked:()=>false};
  const w={active:true,body:{swim:true},x:hx,z:hz,y:-1.07,keys:{},joy:{},speed:0,camYaw:0,yaw:0};
  const swim=createFreeSwim({w,world,low,swimSpeed:3});
  assert(swim.enter());for(let n=0;n<60;n++)swim.swimStep(1/60);
  for(let level=0;level<12;level++){swim.diveDeeper();for(let n=0;n<50;n++)swim.swimStep(1/60);}
  assert.equal(deepTreasureEligibility({w,site:{...site,x:hx,z:hz},water:world.water(hx,hz),oxygen,active:true,instance,evidence:diveTelemetry(w,world.water(hx,hz),instance)}),'ready',q.id);
  swim.rise();for(let n=0;n<360;n++)swim.swimStep(1/60);assert.equal(swim.active,false,q.id);
  wrecks.update({x:q.x+100,y:0,z:q.z},++time);
  assert.equal(wrecks.treasure(),null);assert.equal(root.getObjectByName('coastal_sunken_wreck').visible,false);
  assert.equal(root.children.filter(c=>c.name==='coastal_sunken_wreck').length,1);
  root.remove(m);geo.dispose();
 }
});

const {createScubaOxygen,scubaExposure}=await import('../js/dock/scubaOxygen.js');
const {stepScubaState}=await import('../supabase/functions/pvp/scuba.ts');

test('real swim descent + serialized oxygen telemetry + actual server pure claim + cooldown + surface',async()=>{
 const a=DEEP_TREASURE_SITE_MAP.get('deep_blackwake'), pid='dev:test';
 const clock={t:1_750_000_000_000}, world={water:()=>0,ground:()=>-17.4,blocked:()=>false};
 const w={active:true,body:{swim:true},x:a.chestX,z:a.chestZ,y:-1.07,keys:{},joy:{},speed:0,camYaw:0,yaw:0};
 const swim=createFreeSwim({w,world,low:true,swimSpeed:3});
 const store={claims:[],goodsByPlayer:new Map(),diveUsedTodayByPlayer:new Map(),scubaByPlayer:new Map(),islandGoldOpen:true};
 let requests=[],received=0;
 function response(row,r={}){return {ok:true,...row,entitled:true,damage:0,drowning:false,deepTreasureVersion:DEEP_TREASURE_VERSION,divePosVerified:!!row.posVerified,serverTimeMs:clock.t,...r};}
 const oxy=createScubaOxygen({now:()=>clock.t,call:async(action,body)=>{
    requests.push([action,body]);
    const prev=store.scubaByPlayer.get(pid)||null;
    if(action==='scuba_state')return response(prev||stepScubaState(null,{submerged:false,entitled:true},clock.t).state);
    const r=stepScubaState(prev,{...body,entitled:true},clock.t);store.scubaByPlayer.set(pid,r.state);
    return response(r.state,{damage:r.damage,drowning:r.drowning,refilled:r.refilled});
 }});
 const site={id:a.id,x:a.chestX,y:a.chestY,z:a.chestZ}, instance='pfp-harbor-1';
 const sample=()=>({w,site,water:0,oxygen:oxy.state,evidence:oxy.diveEvidence,active:true,instance});
 const d=createDeepTreasure({sample,now:()=>clock.t,requestId:()=> 'req_treasure_1',notify:()=>{},refresh:r=>{received++;assert.equal(r.goods['isl:barnacled_doubloons'],1);},call:async(action,body)=>{
   assert.deepEqual(Object.keys(body).sort(),['reqId','site']);
   const r=evaluateDeepTreasureClaim(store,{playerId:pid,...body,entitled:true,nowMs:clock.t,roll:.1,receiptId:'receipt-test'});
   // Production SQL emits floor(epoch * 1000)::bigint; the pure simulation
   // clock uses fractional step times, so mirror the wire representation.
   return Number.isFinite(r.nextClaimAt)?{...r,nextClaimAt:Math.floor(r.nextClaimAt)}:r;
 }});
 async function tick(){const q=scubaExposure({eligible:true,onFoot:true,free:swim.active,water:0,y:w.y});if(q.submerged)q.telemetry=diveTelemetry(w,0,instance);oxy.step(q);await new Promise(r=>setImmediate(r));}
 await tick();assert.equal(await d.claim(),false);assert(swim.enter());
 for(let n=0;n<15*60;n++){if(n%50===0)swim.diveDeeper();swim.swimStep(1/60);clock.t+=1000/60;if(n%60===0)await tick();}
 await tick(); assert.equal(deepTreasureEligibility(sample()),'ready'); assert.equal(await d.claim(),true);
 assert.equal(received,1); assert.equal(store.claims[0].nextClaimAtMs,clock.t+DEEP_TREASURE_COOLDOWN_MS);
 assert.equal(await d.claim(),false);assert.equal(store.claims.length,1);
 const sub=requests.filter(([a,b])=>a==='scuba_tick'&&b.submerged);assert(sub.length>3&&sub.every(([a,b])=>b.mode==='free_swim'&&b.instance===instance&&Number.isFinite(b.depth)));
 swim.rise();for(let n=0;n<360;n++){swim.swimStep(1/60);clock.t+=1000/60;if(n%60===0)await tick();}
 await tick();assert.equal(swim.active,false);assert.equal(oxy.state.submerged,false);assert.equal(oxy.diveEvidence,null);assert.equal(await d.claim(),false);
 const surface=requests.filter(([a,b])=>a==='scuba_tick'&&!b.submerged);assert(surface.every(([a,b])=>!('x' in b)&&!('instance' in b)));
});

test('fixed-wreck acknowledgement requires nonempty exact loot, and malformed receipts retry the same request',async()=>{
 let t=0,reply,calls=[],notes=[],refreshes=[];
 const d=createDeepTreasure({sample:()=>ctx,call:async(...a)=>{calls.push(a);return reply;},notify:m=>notes.push(m),refresh:r=>refreshes.push(r),now:()=>t,requestId:()=> 'same-request'});
 const valid={ok:true,site:site.id,receipt:'receipt',nextClaimAt:14400000};
 for(const items of [undefined,{},[],{'isl:sea_pearl':0},{'isl:sea_pearl':'1'},{'isl:sea_pearl':1.2},{'isl:sea_pearl':3},{'isl:unknown':1},{'isl:sea_pearl':2,'isl:black_pearl':1}]){
   reply={...valid,items};assert.equal(await d.claim(),false);assert.equal(refreshes.length,0);assert.match(notes.at(-1),/RECEIPT NOT VERIFIED/);t+=4000;
 }
 reply={...valid,items:{'isl:sea_pearl':1,'isl:black_pearl':1}};
 assert.equal(await d.claim(),true);assert.equal(refreshes.length,1);assert.match(notes.at(-1),/SEA PEARL.*BLACK PEARL/);
 assert(calls.every(a=>a[1].reqId==='same-request'));
 assert.equal(validatedTreasureLoot('lagoon_a',{'isl:barnacled_doubloons':1}),null);
 assert.equal(validatedTreasureLoot('lagoon_a',{'isl:sea_pearl':2}),'2 × SEA PEARL');
});
test('already recovered after a lost reply refreshes inventory without applying error-supplied goods',async()=>{
 let t=1000,seen=[],notes=[],reply={ok:false,error:'already claimed',nextClaimAt:60000,goods:{'isl:sea_pearl':9999}};
 const d=createDeepTreasure({sample:()=>ctx,call:async()=>reply,notify:m=>notes.push(m),refresh:(...a)=>seen.push(a),now:()=>t,requestId:()=> 'new-request'});
 assert.equal(await d.claim(),false);assert.deepEqual(seen,[[]]);assert.match(notes.at(-1),/ALREADY RECOVERED/);assert(d.unavailable(site.id));
});
// The full server table continues to be accepted without locally invented loot.
test('client acknowledgement accepts each actual fixed-wreck server loot roll',async()=>{
 const {rollDeepTreasureLoot}=await import('../supabase/functions/pvp/deepTreasure.ts');
 for(const roll of [0,.35,.55,.78,.90,.98,.99999])assert(validatedTreasureLoot(site.id,rollDeepTreasureLoot(roll)));
});

test('deep treasure client shows Parts only from exact optional receipt, distinguishes prior recorded claim',async()=>{
  for(const [parts,retry,expected] of [[3,false,true],[3,true,true],[undefined,false,false],[0,false,false],[6,false,false],['3',false,false]]){
    const notes=[],refreshes=[];
    const reply={ok:true,site:site.id,receipt:'dt_'+'a'.repeat(32),nextClaimAt:14400000,items:{'isl:sea_pearl':1},musketParts:parts,retry};
    const d=createDeepTreasure({sample:()=>ctx,call:async()=>reply,notify:m=>notes.push(m),refresh:r=>refreshes.push(r),now:()=>0,requestId:()=> 'receipt-only'});
    assert.equal(await d.claim(),true);assert.equal(refreshes.length,1);
    assert.equal(/3 × MUSKET PARTS/.test(notes[0]),expected);
    if(retry)assert.match(notes[0],/TREASURE RECORDED/);
    if(expected)assert.match(notes[0],/PARTS AT GUNSMITH/);
  }
});
