import test from 'node:test';
import assert from 'node:assert/strict';
import {createPatrolRewards} from '../js/dock/pillyRewards.js';
import {receiveVoyage} from '../js/dock/voyageEvents.js';
import {restoreFifthLight,reduceFifthLight} from '../js/dock/fifthLightLocal.js';
const enc='94028816-8d43-4c4e-9a42-120000000001';
const fresh=(spawn=43)=>({spawn,x:430,z:746,enemyX:431,enemyZ:745,weapon:'sword',damage:20});
const paid=(extra={})=>({ok:true,dead:true,hp:0,delta:50,gold:1050,rev:3,encounter:enc,receipt:enc,...extra});
function fixture({stage=8,fort=[40,41,42],call}={}){
 let state=restoreFifthLight({v:1,stage,accepted:true,step:0,fort}),owner='one',epoch=0;
 const calls=[],credits=[],events=[];
 const stop=receiveVoyage((act,d)=>{events.push(d);state=reduceFifthLight(state,{stage:state.stage,step:state.step,op:act,paid:true,spawn:d.spawn});},()=>[owner,epoch,state.stage,state.step,state.accepted].join('|'));
 const rewards=createPatrolRewards({call:async(a,b)=>{calls.push([a,{...b}]);return call(a,b,calls.length)},credit:r=>credits.push(r.gold),captureOwner:()=>{const prior=owner,stamp=epoch;return()=>owner===prior&&epoch===stamp}});
 return {rewards,stop,state:()=>state,events,calls,credits,switch(){owner='two';epoch++},stage(n){state=restoreFifthLight({v:1,stage:n,accepted:true})}};
}
test('lost response on exact last fort guard recovers same confirmed server receipt; duplicate cannot advance again',async()=>{
 const f=fixture({call:(a,b,n)=>n===1?{ok:false,error:'network'}:paid({retry:true})});
 try{
  const e={encounter:enc}; const r=await f.rewards.hit(e,fresh());
  assert.equal(r.retry,true);assert.equal(f.state().stage,9);assert.equal(f.events.length,1);
  assert.deepEqual(f.calls[0],f.calls[1]);assert.deepEqual(f.credits,[1050]);
  await f.rewards.hit(e,fresh());assert.equal(f.events.length,1);
 }finally{f.stop()}
});
test('intercept honors three distinct accepted guard slots on a recovered receipt',async()=>{
 const f=fixture({stage:16,fort:[36,37],call:(a,b,n)=>n===1?{ok:false,error:'offline'}:paid({retry:true})});
 try{await f.rewards.hit({encounter:enc},fresh(38));assert.equal(f.state().stage,17);assert.deepEqual(f.events.map(x=>x.spawn),[38]);}finally{f.stop()}
});
test('initial historical replay, wrong encounter, absent receipt, practice and repeat guard slots cannot earn new mission progress',async()=>{
 for(const [call,spawn] of [
  [()=>paid({retry:true}),43],
  [(a,b,n)=>n===1?null:paid({retry:true,receipt:'different'}),43],
  [(a,b,n)=>n===1?null:paid({retry:true,receipt:undefined}),43],
  [(a,b,n)=>n===1?null:paid({retry:true,encounter:'different'}),43],
  [(a,b,n)=>n===1?null:paid({retry:true,practice:true}),43],
  [(a,b,n)=>n===1?null:paid({retry:true}),42],
 ]){
  const f=fixture({call});try{await f.rewards.hit({encounter:enc},fresh(spawn));assert.equal(f.state().stage,8);assert.equal(f.state().fort.length,3);}finally{f.stop()}
 }
});
test('captain switching after first response cancels retry and does not credit or progress new account',async()=>{
 let f;f=fixture({call:(a,b,n)=>{f.switch();return {ok:false,error:'offline'}}});
 try{const r=await f.rewards.hit({encounter:enc},fresh());assert.equal(r.error,'identity_changed');assert.equal(f.calls.length,1);assert.equal(f.credits.length,0);assert.equal(f.events.length,0);}finally{f.stop()}
});
test('same paid reply cannot advance a journal that progressed while the hit was in flight',async()=>{
 let f;f=fixture({call:(a,b,n)=>{if(n===1){f.stage(16);return {ok:false,error:'offline'}}return paid({retry:true})}});
 try{await f.rewards.hit({encounter:enc},fresh());assert.equal(f.state().stage,16);assert.equal(f.events.length,0);assert.deepEqual(f.credits,[1050]);}finally{f.stop()}
});
test('queued hit belongs to the captain and mission at hit time, not the eventual queue execution',async()=>{
 let resolve,whenStarted;const started=new Promise(r=>whenStarted=r);
 const f=fixture({call:(a,b,n)=>{whenStarted();return new Promise(r=>resolve=r)}});
 try{
  const first=f.rewards.hit({encounter:enc},fresh()),second=f.rewards.hit({encounter:enc},fresh());
  await started;f.switch();resolve(paid());
  assert.equal((await first).error,'identity_changed');assert.equal((await second).error,'identity_changed');assert.equal(f.calls.length,1);assert.equal(f.events.length,0);assert.equal(f.credits.length,0);
 }finally{f.stop()}
});

