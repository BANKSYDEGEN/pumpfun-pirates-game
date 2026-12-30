import test from 'node:test';import assert from 'node:assert/strict';
import {gunsmithView,gunsmithLevelParts,GUNSMITH_TIER_PARTS,GUNSMITH_ATTACHMENT_PARTS,gunsmithIntent,recoverGunsmithIntent} from '../js/gunsmithContract.js';
const scope='a'.repeat(64);const gid='11111111-1111-4111-8111-111111111111';const intent={op:'level',item:'wpn:musket:navy:common',gid,scope};
function fixture(){
 const data=new Map(),storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};let calls=[],valid=true,counter=0;
 return {data,storage,calls,stop:()=>valid=false,call:send=>gunsmithIntent({storage,key:'k',intent,current:()=>valid,send:b=>{calls.push(b);return send(b)},makeReq:()=>String(++counter).padStart(32,'0')}),recover:read=>recoverGunsmithIntent({storage,key:'k',scope,current:()=>valid,read})};
}
const receipt=b=>({ok:true,contract:2,scope,req:b.req,op:b.op,from:b.item,item:'wpn:musket:navy:common:2',gid,parts:1,price:0,replay:true});
test('canonical quote schedule: exactly 37 parts LV1-20, 30 account tiers, 14 attachments',()=>{
 assert.equal(Array.from({length:19},(_,i)=>gunsmithLevelParts(i+1)).reduce((a,b)=>a+b,0),37);
 assert.equal(GUNSMITH_TIER_PARTS.reduce((a,b)=>a+b,0)*3,30);
 assert.equal(Object.values(GUNSMITH_ATTACHMENT_PARTS).reduce((a,b)=>a+b,0),14);
 assert.equal(gunsmithLevelParts(20),null);
 assert.deepEqual(gunsmithView({ok:true,contract:2,mode:'active',parts:1,scope,owner:false}),{mode:'active',parts:1,scope,owner:false});
 for(const r of [null,{ok:true,mode:'off',parts:0,owner:false},{ok:true,contract:2,mode:'active',parts:-1,scope,owner:false},{ok:true,contract:2,mode:'active',parts:1,scope:'bad',owner:false}])assert.equal(gunsmithView(r).mode,'unavailable');
});
test('ambiguous transport holds request; retry the same receipt, never make a second order',async()=>{
 const f=fixture();await f.call(()=>{throw Error('network')});assert.equal(f.calls.length,1);assert.ok(f.data.has('k'));
 const r=await f.call(receipt);assert.ok(r.ok);assert.equal(f.calls[0].req,f.calls[1].req);assert.equal(f.data.size,0);
});
test('ambiguous old item read-only recovery succeeds after item was upgraded',async()=>{
 const f=fixture();await f.call(()=>({ok:false,status:503,error:'offline'}));let reads=0;
 assert.equal(await f.recover((b)=>{reads++;return receipt(b)}),true);assert.equal(reads,1);assert.equal(f.calls.length,1);assert.equal(f.data.size,0);
});
test('unconfirmed or foreign response does not clear intent; identity change blocks new dispatch',async()=>{
 const f=fixture();await f.call(b=>({...receipt(b),scope:'b'.repeat(64)}));assert.ok(f.data.has('k'));
 assert.equal(await f.recover(b=>({...receipt(b),gid:'22222222-2222-4222-8222-222222222222'})),false);
 f.stop();await f.call(receipt);assert.equal(f.calls.length,1);
});
test('terminal rejection must bind exact scope, request, item and gid to clear intent',async()=>{
 const f=fixture();await f.call(b=>({ok:false,contract:2,terminal:true,status:409,scope,req:b.req,op:b.op,from:b.item,gid,error:'not enough parts'}));assert.equal(f.data.size,0);
 const g=fixture();await g.call(b=>({ok:false,contract:2,terminal:true,status:409,scope,req:b.req,op:b.op,from:'another-item',gid,error:'not enough parts'}));assert.ok(g.data.has('k'));
});
test('storage failure, null gid, and pending different order fail closed',async()=>{
 const f=fixture();const bad=await gunsmithIntent({storage:{getItem:()=>null,setItem(){throw Error('full')}},key:'k',intent,current:()=>true,send:()=>{throw Error('never call')}});assert.equal(bad.error,'could not save order');
 const no=await gunsmithIntent({storage:f.storage,key:'k',intent:{...intent,gid:null},current:()=>true,send:()=>{throw Error('never call')}});assert.equal(no.ok,false);
 await f.call(()=>({ok:false,status:503,error:'offline'}));
 const pending=await gunsmithIntent({storage:f.storage,key:'k',intent:{op:'buy',item:'val:acc_scope',scope},current:()=>true,send:()=>{throw Error('never call')}});assert.match(pending.error,/pending/);
});


import {fittingPanel} from '../js/inventory/fittingPanel.js';
import {muskTierOf,muskTierStart} from '../js/inventory/catalog.js';
test('active fitting panel: authoritative parts, every level, milestone, missing parts and attachment prices, no Booty',()=>{
 for(let lv=1;lv<=20;lv++){
  const rarity=muskTierOf(lv),opts={gun:{gid,place:'equip',acc:{}},info:{level:lv,rarity},parts:99,gold:999999,owner:true,accessories:true,loose:()=>0,ready:false};
  const p=fittingPanel({...opts,gunsmith:{mode:'active',parts:0,owner:false}});
  assert.doesNotMatch(p,/Booty|undefined|NaN/);
  assert.match(p,/0 musket parts available/);
  for(const n of [2,3,4,5])assert.match(p,new RegExp(n+' musket parts at the Musket Shop'));
  if(lv===20)assert.match(p,/Maximum level reached/);else{
   const n=gunsmithLevelParts(lv), t=n+' musket part'+(n===1?'':'s');
   assert.ok(p.includes('Next level · '+t));assert.ok(p.includes('Still need '+t));
  }
  const target=muskTierStart(rarity)+5;
  if(target<=20&&target>lv+1){let n=0;for(let l=lv;l<target;l++)n+=gunsmithLevelParts(l);assert.ok(p.includes('Lv '+target+' · '+muskTierOf(target).toUpperCase()+' · '+n+' musket parts total from here'));}
  const off=fittingPanel(opts);assert.equal(off,fittingPanel({...opts,gunsmith:{mode:'off',parts:0,owner:false}}));
  for(const mode of ['paused','unavailable']){const q=fittingPanel({...opts,gunsmith:{mode,parts:0,owner:false}});assert.doesNotMatch(q,/Booty|Next level|Still need|total from here/);assert.match(q,/Gunsmith unavailable/);}
  const free=fittingPanel({...opts,gunsmith:{mode:'active',parts:0,owner:true}});assert.doesNotMatch(free,/Still need|Booty/);if(lv<20)assert.match(free,/Next level · Free/);
 }
});

test('direct fit controls only for receipt-confirmed equipped copy and available loose stock; all four slots detach independently',()=>{
  const slots=['scope','stock','horn','bayonet'];
  const opts={gun:{gid,place:'equip',item:'wpn:musket:navy:common',acc:{}},info:{level:1,rarity:'common'},parts:1,gold:0,owner:false,accessories:true,loose:k=>1,ready:true,fitControls:true,gunsmith:{mode:'active',parts:4,owner:false}};
  for(const slot of slots)assert.match(fittingPanel(opts),new RegExp('data-fit-add="'+slot+'"'));
  for(const slot of slots){
    const withFitting={...opts,gun:{...opts.gun,acc:{[slot]:'val:acc_'+slot}}};
    const html=fittingPanel(withFitting);
    assert.match(html,new RegExp('data-fit-drop="'+slot+'"'));
    assert.doesNotMatch(html,new RegExp('data-fit-add="'+slot+'"'));
    assert.match(html,new RegExp('data-fit-art="'+slot+'"'));
  }
  for(const patch of [{gun:{...opts.gun,place:'bag'}},{gun:{...opts.gun,gid:null}},{ready:false},{fitControls:false},{loose:()=>0}]){
    assert.doesNotMatch(fittingPanel({...opts,...patch}),/data-fit-(add|drop)=/);
  }
});
