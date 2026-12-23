import test from 'node:test';
import assert from 'node:assert/strict';
import {LAGOON_TREASURE_SITES, LAGOON_TREASURE_VERSION, lagoonTreasureAt, deepTreasureEligibility, createDeepTreasure, diveTelemetry} from '../js/dock/deepTreasure.js';
import {createScubaOxygen,scubaExposure} from '../js/dock/scubaOxygen.js';
import {stepScubaState} from '../supabase/functions/pvp/scuba.ts';
import {evaluateDeepTreasureClaim,LAGOON_TREASURE_SITES as SERVER_SITES} from '../supabase/functions/pvp/deepTreasure.ts';
globalThis.location={search:'?coast=1'};
const F=await import('../js/island/foot.js');
const {createFreeSwim}=await import('../js/onfoot/freeSwim.js');
for(const low of [false,true]) for(const a of LAGOON_TREASURE_SITES)test(`real ${low?'Low':'High'} swim collects ${a.id} with server oxygen and 24h pearl receipt`,async()=>{
  const target=SERVER_SITES.find(s=>s.id===a.id);assert(target);
  assert.equal(target.chestX,a.x);assert.equal(target.chestZ,a.z);assert.equal(target.chestY,a.y);
  const world={water:(x,z)=>F.waterAt(x-890,z-150),ground:(x,z)=>F.H(x-890,z-150),blocked:()=>false};
  const water=world.water(a.x,a.z);assert.equal(water,20.05);
  let t=1750000000000;const pid='dev:qa',instance='pfp-harbor-1';const store={claims:[],goodsByPlayer:new Map(),diveUsedTodayByPlayer:new Map(),scubaByPlayer:new Map()};
  const w={active:true,body:{swim:true},x:a.x,z:a.z,y:water-1.07,keys:{},joy:{},speed:0,camYaw:0,yaw:0};
  const swim=createFreeSwim({w,world,low,swimSpeed:3});assert(swim.enter());
  const oxy=createScubaOxygen({now:()=>t,call:async(action,b)=>{
    const result=stepScubaState(store.scubaByPlayer.get(pid)||null,{...b,entitled:true,submerged:action==='scuba_state'?false:b.submerged},t);
    store.scubaByPlayer.set(pid,result.state);
    return {ok:true,...result.state,damage:result.damage,drowning:result.drowning,refilled:result.refilled,entitled:true,deepTreasureVersion:'wrecks-v1',lagoonTreasureVersion:LAGOON_TREASURE_VERSION,divePosVerified:result.divePosVerified,serverTimeMs:t};
  }});
  const ctx=()=>({active:true,w,site:lagoonTreasureAt(w,world.ground,world.water),water:world.water(w.x,w.z),oxygen:oxy.state,instance,evidence:oxy.diveEvidence});
  const tick=async()=>{const exp=scubaExposure({eligible:true,onFoot:true,free:true,water,y:w.y});if(exp.submerged)exp.telemetry=diveTelemetry(w,water,instance);oxy.step(exp);await new Promise(r=>setImmediate(r));};
  const descend=async()=>{for(let n=0;n<60;n++){swim.swimStep(1/60);t+=1000/60;}await tick();};
  await descend();for(let level=0;level<10;level++){swim.diveDeeper();await descend();}
  await descend();await descend();assert.equal(deepTreasureEligibility(ctx()),'ready',JSON.stringify(ctx()));
  const notes=[];let receipts=0;const d=createDeepTreasure({sample:ctx,call:async(action,b)=>evaluateDeepTreasureClaim(store,{playerId:pid,...b,entitled:true,nowMs:t,roll:.2,receiptId:'receipt_qa'}),notify:m=>notes.push(m),refresh:()=>receipts++,now:()=>t,requestId:()=> 'request_qa'});
  assert.equal(d.prompt().label,'COLLECT PEARL');assert.equal(await d.claim(),true);assert.equal(receipts,1);assert.match(notes[0],/2 × SEA PEARL/);
  assert.equal(store.goodsByPlayer.get(pid)['isl:sea_pearl'],2);assert.equal(store.claims[0].nextClaimAtMs-store.claims[0].claimedAtMs,86400000);
  assert.equal(await d.claim(),false);assert.equal(evaluateDeepTreasureClaim(store,{playerId:pid,site:a.id,reqId:'request_qa2',entitled:true,nowMs:t}).error,'already claimed');
  assert.equal(evaluateDeepTreasureClaim(store,{playerId:pid,site:a.id,reqId:'request_qa',entitled:true,nowMs:t}).retry,true);
  assert.equal(store.goodsByPlayer.get(pid)['isl:sea_pearl'],2);
  swim.rise();for(let n=0;n<360;n++)swim.swimStep(1/60);assert.equal(swim.active,false);
});
test('freshwater telemetry is limited to real lagoon region, never an offshore fake height',()=>{
  const base={entitled:true,submerged:true,mode:'free_swim',instance:'pfp-harbor',x:680,y:8,z:15,depth:12.05};
  assert.equal(stepScubaState(null,base,1000).state.posX,680);
  assert.equal(stepScubaState(null,{...base,x:43,z:-331},1000).state.posX,null);
  assert.equal(stepScubaState(null,{...base,depth:5},1000).state.posX,null);
});
test('controller keeps treasure Y and shark defense RT usable at the same time',async()=>{
  const {padAction,BTN}=await import('../js/gamepad.js');
  assert.equal(padAction('foot',BTN.RT,{}, {sharkPunch:true}),'sharkPunch');
  assert.equal(padAction('foot',BTN.Y,{}, {sharkPunch:true}),'zipTurn|leaveHullDoor|promptC|weapon');
  assert.equal(padAction('foot',BTN.RT,{}, {sharkPunch:false}),'attack');
  assert.equal(padAction('sea',BTN.RT,{}, {sharkPunch:true}),'fireStar');
});
test('the open hall has no chest, prompt, blocker or reward callback',async()=>{
  const {default:lagoon}=await import('../js/island/areas/lagoon.js');
  const q={id:'lagoon_grotto'},INTERACT=[],circles=[];
  lagoon.register({H:F.H,INTERACT,poi(){},addBox(){},addDeck(){},addCirc(...p){circles.push(p)}});
  assert.ok(!INTERACT.some(p=>p.id===q.id));
  assert.ok(!circles.some(([x,z,r])=>Math.hypot(x+206,z+196.8)<=r));
  assert.equal(lagoon.label(q,{}),null);
  const api={me:()=>({y:21}),claimGrottoPearl:()=>assert.fail('retired chest claim')};
  assert.equal(await lagoon.activate(q,1,api,{}),null);
});
test('old pearl receipts leave the fishing journal completable',async()=>{
  const {default:lagoon}=await import('../js/island/areas/lagoon.js');
  const {store}=await import('../js/island/areas/common.js');
  const get=store.get,pearls=['p_grotto','p1','p2','p3','p4','p5'];
  try{
    store.get=()=>({pearls});
    assert.match(lagoon.activate({id:'lagoon_gill'},1,{},{}),/RIVER PEARLS 5\/5/);
    assert.equal(pearls.length,6);
  }finally{store.get=get;}
});
