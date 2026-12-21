import test from 'node:test';
import {evaluateDeepTreasureClaim,DEEP_TREASURE_SITE_MAP,DEEP_TREASURE_COOLDOWN_MS} from '../supabase/functions/pvp/deepTreasure.ts';
import assert from 'node:assert/strict';
const {DEEP_TREASURE_SITES,DEEP_TREASURE_VERSION,diveTelemetry,chestXZ,deepTreasureEligibility,createDeepTreasure}=await import('../js/dock/deepTreasure.js');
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
 t=4000;reply={ok:true,site:site.id,receipt:'receipt-1',nextClaimAt:14400000};assert.equal(await d.claim(),true);
 assert.equal(refreshed,1);assert.equal(calls.length,2);assert.deepEqual(calls[0],calls[1]);
});
test('identity reset discards outstanding server reply rather than refresh another player',async()=>{
 let finish,refresh=0;const d=createDeepTreasure({sample:()=>ctx,call:()=>new Promise(r=>finish=r),notify:()=>{},refresh:()=>refresh++,requestId:()=> 'r'});
 const p=d.claim();d.reset();finish({ok:true,site:site.id,receipt:'r',nextClaimAt:14400000});assert.equal(await p,false);assert.equal(refresh,0);
});
const {createFreeSwim}=await import('../js/onfoot/freeSwim.js');
const {createScubaOxygen,scubaExposure}=await import('../js/dock/scubaOxygen.js');
const {stepScubaState}=await import('../supabase/functions/pvp/scuba.ts');

for(const key of DEEP_TREASURE_SITE_MAP.keys())test(key+' real swim descent + serialized oxygen telemetry + actual server pure claim + cooldown + surface',async()=>{
 const a=DEEP_TREASURE_SITE_MAP.get(key), pid='dev:test';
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
   return evaluateDeepTreasureClaim(store,{playerId:pid,...body,entitled:true,nowMs:clock.t,roll:.1,receiptId:'receipt-test'});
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
