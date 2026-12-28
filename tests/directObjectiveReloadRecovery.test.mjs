import test from 'node:test';import assert from 'node:assert/strict';import {createDirectObjectiveFactory} from '../js/island/moneyMakers/directObjective.js';
const key='fixture-profile',MARK='directObjectivePendingV1';
function fixture({commit=true,storageFails=false,advancePersists=true}={}){
 let raw=JSON.stringify({profiles:{device:{gold:1000}}}),owner='acctA',stage='owner|7|0|true',persisted=stage,seq=0,serial=0,canonical=1000,paid=null,events=0;const calls=[],notices=[];
 const storage={getItem:()=>raw,setItem:(_k,v)=>{if(storageFails&&JSON.parse(v)[MARK])throw Error('storage fail');raw=v}};
 const scope=()=>({current:stage,persisted,eligible:stage.endsWith('|7|0|true')});
 const event=()=>{events++;stage='owner|8|0|false';if(advancePersists)persisted=stage};
 const call=async(a,b)=>{
  calls.push([a,{...b}]);
  if(b.recoverOnly){if(!paid)return {ok:false,status:409,error:'no confirmed payment'};return {...paid,retry:true,gold:canonical}}
  if(commit){canonical+=100;paid={ok:true,protocol:'island_objective_direct_v1',reqId:b.reqId,run:b.run,kind:'crate',tier:b.tier,wave:null,delta:100,credited:100,gold:canonical,rev:1,owner:false,retry:false,syncMode:'direct'}}
  return {ok:false,status:503,error:'lost reply'};
 };
 const create=()=>createDirectObjectiveFactory({mode:()=>true,identity:()=>owner,captureOwner:()=>{const o=owner;return()=>owner===o},uuid:()=> 'fixture_req_'+ ++serial,
  flushLocal:async()=>({ok:true}),snapshotGold:()=>1000,adoptReceipt:async()=>true,call,storage,storageKey:key,recoveryScope:scope,captureRecoveryVoyage:()=>event,notify:m=>notices.push(m)});
 return {create,event,storage,scope,calls,notices,marker:()=>JSON.parse(raw)[MARK],gold:()=>canonical,events:()=>events,switch(){owner='acctB'},reloadStage(){stage=persisted},persist(){advancePersists=true}};
}
const start=f=>f({action:'isl_crate',run:'fixture_run_1',tier:'standard',voyage:()=>{}});
test('actual persisted operation survives reload, receipt-only recovery uses exact ID and emits once after ACK',async()=>{
 const x=fixture(),a=x.create(),p=start(a);assert.equal((await p.attempt()).state,'pending');assert.equal(x.gold(),1100);assert.equal(x.events(),0);assert.equal(x.marker().body.reqId,'fixture_req_1');
 const b=x.create();await b.recover();assert.equal(x.gold(),1100);assert.equal(x.events(),1);assert.equal(x.marker(),undefined);assert.deepEqual(x.calls[1][1],{...x.calls[0][1],recoverOnly:true});await b.recover();assert.equal(x.calls.length,2);
});
test('missing existing receipt never creates a payment during recovery, retains explicit unpaid marker',async()=>{
 const x=fixture({commit:false}),p=start(x.create());await p.attempt();const b=x.create();await b.recover();assert.equal(x.gold(),1000);assert.equal(x.events(),0);assert.equal(x.marker().noReceipt,true);assert.equal(x.calls.length,2);assert.equal(x.calls[1][1].recoverOnly,true);
 await b.recover();assert.equal(x.gold(),1000);assert.equal(x.events(),0);assert.equal(x.calls.filter(c=>!c[1].recoverOnly).length,1);
});
test('owner changes and failed storage cannot send a new or recovered payment',async()=>{
 const a=fixture(),p=start(a.create());await p.attempt();a.switch();await a.create().recover();assert.equal(a.calls.length,1);assert.equal(a.events(),0);
 const b=fixture({storageFails:true}),q=start(b.create());assert.equal((await q.attempt()).state,'pending');assert.equal(b.calls.length,0);assert.equal(b.gold(),1000);
});
test('recovery marker remains when local journal progress storage did not persist; reload repeats only receipt lookup',async()=>{
 const x=fixture({advancePersists:false}),p=start(x.create());await p.attempt();await x.create().recover();assert.equal(x.events(),1);assert.ok(x.marker());assert.equal(x.scope().persisted,'owner|7|0|true');
 x.reloadStage();x.persist();await x.create().recover();assert.equal(x.events(),2);assert.equal(x.gold(),1100);assert.equal(x.marker(),undefined);assert.equal(x.calls.filter(c=>!c[1].recoverOnly).length,1);
});
