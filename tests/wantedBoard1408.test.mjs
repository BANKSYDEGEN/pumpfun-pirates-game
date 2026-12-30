import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
const ctx2d = new Proxy({}, {get:(_,k)=>k==='measureText'?()=>({width:0}):/^create(Linear|Radial)Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{},set:()=>true});
const el=()=>{const cls=new Set(),o={width:0,height:0,style:{},dataset:{},classList:{add:k=>cls.add(k),remove:k=>cls.delete(k),toggle(k,v){v?cls.add(k):cls.delete(k)},contains:k=>cls.has(k)},children:[]};return new Proxy(o,{get:(t,k)=>k in t?t[k]:k==='getContext'?()=>ctx2d:k==='querySelectorAll'?()=>[]:()=>el(),set:(t,k,v)=>(t[k]=v,true)});};
globalThis.document??=new Proxy({head:el(),body:el()},{get:(t,k)=>k in t?t[k]:k==='createElement'?()=>el():/^(querySelector|getElementById)$/.test(k)?()=>null:k==='querySelectorAll'?()=>[]:()=>{}});
globalThis.addEventListener??=()=>{};globalThis.removeEventListener??=()=>{};
const data=new Map();globalThis.localStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
const {createMMApi}=await import('../js/island/moneyMakers/api.js');
const C=await import('../js/island/moneyMakers/config.js');
const MM=await import('../js/island/moneyMakers/index.js');
const sleep=()=>new Promise(resolve=>setImmediate(resolve));
const key='cave_raiders';
test('original four contracts keep exact payout IDs and objective requirements',()=>{
  assert.deepEqual(C.CONTRACTS.map(c=>[c.id,c.kind,c.need,c.gold]),[['cave_raiders','raider',5,150],['jungle_stalkers','stalker',4,120],['cursed_captains','captain',2,250],['salvage_patrol','any',6,100]]);
  assert.equal(C.DAY_CAPS.contract,620);assert.match(C.contractReceiptNotice({ok:true,retry:true}),/ALREADY RECORDED/);
  assert.doesNotMatch(C.contractReceiptNotice({ok:true,delta:150,paid:150}),/150/);
});
test('contract board requires real claim status, completed objective and exact response; offline never pays local gold',async()=>{
  data.clear();let identity='a',calls=[],mode='offline',claimed=[];data.set('pfp_isl_v1',JSON.stringify({day:C.dayKey(),prog:{cave_raiders:5},claimed:{jungle_stalkers:1}}));
  const game={gold:100};
  const api=createMMApi({pvp:()=>({inv:{call:async(action,b)=>{calls.push([action,b]);if(mode==='offline')return {ok:false,error:'closed',status:409};if(action==='isl_state')return {ok:true,contracts:claimed};if(mode==='wrong')return {ok:true,contract:'other',gold:999};if(mode==='lost')throw Error('network');return {ok:true,contract:b.contract,gold:250,retry:mode==='replay'};}}}),game,captureOwner:()=>{const id=identity;return ()=>id===identity;},contractScope:async()=>identity.repeat(64)});
  await sleep();assert.equal(api.contracts().find(c=>c.id===key).prog,0,'legacy progress never silently assigned');
  for(let i=0;i<5;i++)api.onKill('raider');
  assert.equal(await api.refreshContracts(),false);assert.equal((await api.claimContract(key)).ok,false);assert.equal(game.gold,100);assert.ok(!calls.some(([a])=>a==='isl_contract'));
  mode='live';assert.equal(await api.refreshContracts(),true);
  assert.equal((await api.claimContract('jungle_stalkers')).ok,false);
  mode='lost';assert.equal((await api.claimContract(key)).ok,false);
  const request=calls.at(-1)[1].reqId;
  mode='wrong';assert.equal((await api.claimContract(key)).ok,false);assert.equal(game.gold,100);
  assert.equal(calls.at(-1)[1].reqId,request);
  mode='replay';claimed=[key];assert.equal((await api.claimContract(key)).ok,true);assert.equal(calls.findLast(([a])=>a==='isl_contract')[1].reqId,request);assert.equal(game.gold,100); // replay snapshots may be stale
  assert.ok(api.contracts().find(c=>c.id===key).claimed);
  identity='b';assert.equal(api.contractReady(),false);
  assert.equal((await api.claimContract(key)).ok,false);
  claimed=[];assert.equal(await api.refreshContracts(),true);assert.equal(api.contracts().find(c=>c.id===key).claimed,false);assert.equal(api.contracts().find(c=>c.id===key).prog,0);assert.equal((await api.claimContract(key)).ok,false);
  for(let i=0;i<2;i++)api.onKill('raider');assert.equal(api.contracts().find(c=>c.id===key).prog,2);
  identity='a';await api.refreshContracts();assert.equal(api.contracts().find(c=>c.id===key).prog,5);assert.equal(JSON.parse(data.get('pfp_isl_v1')).prog.cave_raiders,5);
});
test('actual Wanted Board world interaction offers trackable objective and completed claim, with confirmed reward feedback',async()=>{
  data.clear();let claims=[],calls=[],messages=[],status='live';
  const root=new THREE.Group(),stub=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:stub,apply:()=>stub});
  const world={root,ground:()=>0,water:()=>null,footInteract:[]};
  const actor={active:true,x:MM.SITES.wanted.x,z:MM.SITES.wanted.z,y:MM.SITES.wanted.y},game={gold:900};
  const pvp=()=>({inv:{call:async(action,b)=>{calls.push([action,b]);if(action==='isl_state')return {ok:true,contracts:claims};if(action==='isl_board')return {ok:true,wanted:[],duels:[],claims:[]};if(action==='isl_contract'){claims=[b.contract];return {ok:true,contract:b.contract,delta:150,paid:150,gold:900};}return {ok:false,error:'unknown action'};}}});
  const mm=MM.createMoneyMakers({scene:root,world,layout:stub,walker:{w:actor},pirate:{object:new THREE.Group()},battle:{me:{down:0}},houses:null,fnet:null,game,toast:m=>messages.push(m),sfx:null,touch:null,pvp,updateHud(){},onFoot:()=>true,insideSafe:()=>false,directOwnerProof:()=>()=>true,contractScope:async()=> 'a'.repeat(64)});
  const t=globalThis.PFP_MM.t,spot=world.footInteract.find(q=>q.id==='mm_wanted');
  assert.ok(spot);mm.interact(spot);await sleep();
  let view=t.ui.view;assert.ok(view?.wantedBoard);let html=view.html();
  for(const c of C.CONTRACTS){assert.ok(html.includes(c.name));assert.ok(html.includes(c.task));}
  assert.match(html,/data-a="track:cave_raiders"/);assert.match(html,/data-a="claim:cave_raiders" disabled/);
  await view.act('track:cave_raiders',{},{});assert.equal(t.ui.isOpen,false);
  for(let i=0;i<5;i++)t.api.onKill('raider');
  mm.interact(spot);await sleep();view=t.ui.view;html=view.html();assert.match(html,/STOP TRACKING/);assert.match(html,/Return to the Wanted Board/);
  assert.match(html,/data-a="claim:cave_raiders" >/);
  await view.act('claim:cave_raiders',{disabled:false},{});
  assert.match(view.html(),/CLAIM RECORDED/);assert.ok(messages.some(m=>m.includes('CONTRACT RECORDED')));assert.ok(!messages.some(m=>m.includes('+150')));
  assert.equal(calls.filter(([a])=>a==='isl_contract').length,1);
});

test('pending identity resolution and asynchronous activity from a previous captain cannot award the new captain; day rolls over without deleting legacy progress',async()=>{
  data.clear();let identity='a',resolveOld;
  const oldScope=new Promise(resolve=>resolveOld=resolve),oldTime=Date.now;
  data.set('pfp_isl_v1',JSON.stringify({day:C.dayKey(),prog:{cave_raiders:4}}));
  try{
    const captureOwner=()=>{const id=identity;return ()=>id===identity;};
    const api=createMMApi({pvp:()=>({inv:{call:async()=>({ok:true,contracts:[]})}}),captureOwner,contractScope:()=>identity==='a'?oldScope:Promise.resolve(identity.repeat(64))});
    const priorEvent=captureOwner();api.onKill('raider',priorEvent);
    identity='b';await api.refreshContracts();api.onKill('raider',priorEvent);resolveOld('a'.repeat(64));await sleep();
    assert.equal(api.contracts().find(c=>c.id===key).prog,0);
    api.onKill('raider');assert.equal(api.contracts().find(c=>c.id===key).prog,1);
    const now=oldTime();Date.now=()=>now+86400000;
    assert.equal(api.contracts().find(c=>c.id===key).prog,0);assert.equal(api.contractReady(),false);
    await api.refreshContracts();assert.equal(api.contracts().find(c=>c.id===key).prog,0);
    assert.equal(JSON.parse(data.get('pfp_isl_v1')).prog.cave_raiders,4);
  }finally{Date.now=oldTime;}
});
