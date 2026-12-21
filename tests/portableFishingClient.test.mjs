import test from 'node:test';import assert from 'node:assert/strict';
import {PORTABLE_FISHING_CONFIG,validatePortableCast} from '../supabase/functions/pvp/fishing.ts';
import {COLLECTION_ROWS,collectionFromCatalog,collectionRows,adoptCollection,confirmedRod,collectionEligible,parseCollection} from '../js/collectionAuthority.js';
import {findPortableCast,createPortableFishing} from '../js/dock/portableFishing.js';
const cat={version:2,tag:'privateers-scuba-v1',collections:{privateers:true,scuba:true,fishing_pole:true},items:Object.fromEntries([...COLLECTION_ROWS.map(x=>[x.canonical,{price:500}]),['gear:rod:fishing_pole',{price:1500}]]),slots:{trim:['none','privateer_belt'],crewtrim:['none','privateer_belt'],scuba:['none','scuba_kit'],rod:['none','fishing_pole']},portableFishing:PORTABLE_FISHING_CONFIG};
test('rod price and entitlement only from advertised deployed contract',()=>{
 const gear={rod:'fishing_pole'},own=['rod:fishing_pole'];const c=collectionFromCatalog(cat,gear,own);
 assert.equal(c.equipped.rod,'fishing_pole');const st={source:'live',collection:c,owned:{gear:own}};
 assert.equal(collectionRows(st).find(x=>x.id==='fishing_pole').price,1500);assert.equal(collectionRows(st,true).some(x=>x.id==='fishing_pole'),false);
 assert.equal(collectionEligible(st,'rod','none'),true);adoptCollection(c,own);assert.equal(confirmedRod(),true);adoptCollection(c,[]);assert.equal(confirmedRod(),false);
 const old=collectionFromCatalog({...cat,portableFishing:null},gear,own);adoptCollection(old,own);assert.equal(confirmedRod(),false);assert.equal(collectionRows({...st,collection:old}).some(x=>x.id==='fishing_pole'),false);
 adoptCollection(null);
});
const fake=(x,z,y,platform='shore')=>({me:{x:x+900,z:z-700,y,yaw:Math.PI,speed:0,platform},water:(a,b)=>b<z-702?y-.8:null,ground:()=>y-1.2,blocked:()=>false,toFoot:(a,b)=>[a-900,b+700],zone:()=>y>50?'lake':y>10?'lake':'sea'});
for(const c of [fake(-205,-72,20.8),fake(-212,-224,68),fake(700,700,3,'ship_deck'),fake(700,700,.5,'canoe')]){
 test('client target conversion and server validation '+c.me.platform+' '+c.me.y,()=>{
 const hit=findPortableCast(c.me,c);assert.ok(hit);assert.equal(validatePortableCast(hit.cast).ok,true,JSON.stringify(hit.cast));
 assert.equal(findPortableCast({...c.me,speed:1},c),null);assert.equal(findPortableCast({...c.me,swimming:true},c),null);assert.equal(findPortableCast(c.me,{...c,water:()=>null}),null);
 });
}
test('confirmed bite, real green-zone fight and one matching landing',async()=>{
 let time=0, enabled=true;let c=fake(-205,-72,20.8),requests=[],toasts=[],state;
 const f=createPortableFishing({context:()=>c,eligible:()=>enabled,getIdentity:()=> 'pirate',now:()=>time,random:()=>.5,onFrame:x=>state=x,toast:x=>toasts.push(x),request:async(action,body)=>{requests.push({action,body});return action==='inv_fish_bite'?{ok:true,mode:'pole',zone:body.cast.zone,platform:body.cast.platform,ticket:'signed',rarity:'common'}:{ok:true,mode:'pole',zone:body.cast.zone,platform:body.cast.platform,item:'fish:perch',cm:32};}});
 f.tick();assert.equal(f.label(),'CAST FISHING POLE');await f.press();assert.equal(f.phase,'wait');await f.press();assert.equal(requests.length,1);time=2500;f.tick();assert.equal(f.phase,'bite');await f.press();assert.equal(f.phase,'fight');assert.equal(requests.length,1);
 for(let i=0;i<1450&&f.phase==='fight';i++){time+=10;f.tick();const q=state?.fight;if(q&&Math.abs(q.p-q.zc)<=q.zone/2&&time/1000-q.lastPull>=.21)await f.press();}
 assert.equal(requests.length,2);assert.equal(requests[1].body.ticket,'signed');assert.equal(requests[0].body.cast.sessionId,requests[1].body.cast.sessionId);assert.ok(toasts.at(-1).includes('MOSSY PERCH'));await f.press();assert.equal(requests.length,2);
 enabled=false;f.tick();assert.equal(f.phase,'idle');
});
test('missing or denied ticket never falls back to dock catch',async()=>{
 let c=fake(-205,-72,20.8),n=0;const f=createPortableFishing({context:()=>c,eligible:()=>true,getIdentity:()=> 'pirate',now:()=>0,request:async()=>{n++;return {ok:false};}});await f.press();assert.equal(f.phase,'idle');await f.press();assert.equal(n,1);
});
