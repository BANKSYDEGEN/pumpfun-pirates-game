import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {createDirectObjectiveFactory} from '../js/island/moneyMakers/directObjective.js';
const source=readFileSync(new URL('../js/island/moneyMakers/index.js',import.meta.url),'utf8');
const section=(a,b)=>{const x=source.indexOf(a),y=source.indexOf(b,x);assert.ok(x>=0&&y>x);return source.slice(x,y)};
const code=section('  const objectiveRewardMode=','  // ---- the Skeleton Horde ----')
 +section('  async function payWave(','  function endHorde(')
 +section('  function tickHorde(','  // ======================= 3. SMUGGLER CRATE RUNS')
 +section('  function returnUnpaidCrate(','  function tickCrate(');
const paid=(b,extra={})=>({ok:true,protocol:'island_objective_direct_v1',reqId:b.reqId,run:b.run,kind:b.tier?'crate':'horde',tier:b.tier||null,wave:b.wave||null,delta:b.tier?100:60,credited:b.tier?100:60,gold:600,rev:8,owner:false,retry:false,syncMode:'direct',...extra});
function fixture({fail=true,ackFails=false,mode=true}={}){
 let time=1000,serial=0,owner='one',seq='0',legacy=0,xp=0,spawned=0,ended=0,carry={tier:'standard',run:'fixture_run_1',to:'harbor',route:'route1',pvpM:0,rewardMode:mode};
 const calls=[],events=[],notices=[],state={crates:0},horde={on:true,run:'fixture_horde_1',wave:1,next:0,paid:0,xpWave:{expected:3,defeated:3},rewardMode:mode,ownerProof:()=>owner==='one'},w={x:2,z:4,y:1,active:true};
 const make=createDirectObjectiveFactory({mode:()=>true,identity:()=>owner,captureOwner:()=>{const o=owner;return()=>owner===o},uuid:()=> 'fixture_req_'+ ++serial,flushLocal:async()=>({ok:true}),snapshotGold:()=>1000,adoptReceipt:async()=>{if(ackFails){ackFails=false;return false}return true},
  call:async(a,b)=>{calls.push([a,b]);if(fail){fail=false;return {ok:false,status:503,error:'network'}}return paid(b,{retry:calls.length>1})}});
 const deps={ctx:{directObjectiveReady:()=>mode,directObjective:make},performance:{now:()=>time},say:m=>notices.push(m),captureVoyage:()=>a=>events.push(a),horde,
  api:{call:async()=>{legacy++;return {ok:true,delta:60}},st:state,save(){},onKill(){}},deviceXp:{completeHordeWave(){xp++;return 8}},
  hordeRing:{material:{}},hordeArena:{legal:()=>true},pve:{alive:()=>[]},W:()=>w,walkerOn:()=>true,battle:{me:{}},houses:null,C:{CRATE:{deliverR:3},HORDE:{waves:[{},{},{},{},{}]},crateGold:()=>100},G:()=>1,SITES:{buyers:{harbor:{x:2,z:4,y:1}}},ROUTES:[{id:'route1',tier:'standard',to:'harbor'}],why:r=>r.error,gfmt:String,
  P:{crateMesh:()=>({add(){}}),label:()=>({position:{}})},put(){},drops:new Map(),takeCrate(){},spawnWave(){spawned++;return true},endHorde(){ended++;horde.on=false}};
 const f=Function(...Object.keys(deps),"let carry="+JSON.stringify(carry)+";carry.ownerProof=()=>true;function stopCarry(){carry=null};"+code+";return {deliver,payWave,tickHorde,serviceHaul:()=>servicePayment(haulPayment,true),serviceWave:()=>servicePayment(wavePayment,true),get:()=>({carry,haulPayment,wavePayment})}")(...Object.values(deps));
 return {f,calls,events,notices,horde,state,setMode:m=>mode=m,on:()=>horde.on,xp:()=>xp,spawned:()=>spawned,ended:()=>ended,legacy:()=>legacy,advance:n=>time+=n,switch(){owner='two'}};
}
test('actual valid fence handoff retains one immutable pending payout and confirms mission only after ACK',async()=>{
 const x=fixture({ackFails:true});await x.f.deliver('harbor');assert.equal(x.f.get().carry,null);assert.ok(x.f.get().haulPayment);assert.equal(x.calls.length,1);assert.deepEqual(x.events,[]);assert.equal(x.state.crates,0);assert.equal(x.legacy(),0);
 x.advance(800);await x.f.deliver('harbor');assert.ok(x.f.get().haulPayment);assert.equal(x.calls.length,2);assert.deepEqual(x.calls[0],x.calls[1]);assert.deepEqual(x.events,[]);
 x.advance(800);await x.f.deliver('harbor');assert.equal(x.f.get().haulPayment,null);assert.equal(x.calls.length,2);assert.deepEqual(x.events,['haul']);assert.equal(x.state.crates,1);assert.equal(x.legacy(),0);
});
test('actual Horde clear waits for payout and does not spawn next wave while receipt pending',async()=>{
 const x=fixture();x.f.tickHorde();await Promise.resolve();await Promise.resolve();assert.ok(x.f.get().wavePayment);assert.equal(x.horde.next,0);assert.equal(x.spawned(),0);assert.deepEqual(x.events,[]);
 x.advance(1000);x.f.tickHorde();assert.equal(x.horde.wave,1);assert.equal(x.spawned(),0);
 // Await the current in-flight promise if still in progress, then retry exact.
 await new Promise(r=>setTimeout(r,0));x.advance(800);await x.f.serviceWave();
 assert.equal(x.f.get().wavePayment,null);assert.ok(x.horde.next>0);assert.deepEqual(x.events,['wave']);assert.equal(x.horde.paid,60);assert.equal(x.xp(),1);assert.deepEqual(x.calls[0],x.calls[1]);assert.equal(x.legacy(),0);
});
test('unknown account state keeps crate in hand and never calls local fallback',async()=>{
 const x=fixture({mode:null});await x.f.deliver('harbor');assert.ok(x.f.get().carry);assert.equal(x.f.get().haulPayment,null);assert.equal(x.calls.length,0);assert.equal(x.legacy(),0);
});
test('captain switch cancels exact pending physical operation with no new award',async()=>{
 const x=fixture();await x.f.deliver('harbor');x.switch();x.advance(1000);await x.f.serviceHaul();assert.equal(x.calls.length,1);assert.equal(x.f.get().haulPayment,null);assert.deepEqual(x.events,[]);assert.equal(x.state.crates,0);
});

test('mode pinned before activity; later explicit OFF never downgrades an in-flight direct reward',async()=>{
 const x=fixture({fail:false});x.setMode(false);await x.f.deliver('harbor');assert.equal(x.legacy(),0);assert.equal(x.calls.length,1);assert.equal(x.calls[0][1].paymentVersion,'direct-v1');
});
test('legacy mode pinned before activation remains legacy',async()=>{
 const x=fixture({mode:false});x.setMode(true);await x.f.deliver('harbor');assert.equal(x.legacy(),1);assert.equal(x.calls.length,0);
});

test('actual drop pickup leaves crate and peer claim marker untouched until takeCrate succeeds',()=>{
 const src=section('  function takeCrate(','  function stopCarry(')+section('  function tickDrops(','  // ======================= 4. CRAB POTS');
 let mode=null,identity=true,notices=[],removed=0,rids=0;
 const route={id:'standard',tier:'standard',to:'harbor'},w={x:1,z:2},d={o:{rotation:{y:0}},x:1,z:2,until:1e9,run:'existing_peer',tier:'standard',peer:'p'},drops=new Map([['p:p',d]]),taken=new Set(),ring={},beacon={};
 const deps={ctx:{directOwnerProof:()=>()=>identity},objectiveRewardMode:()=>mode,W:()=>w,walkerOn:()=>true,SITES:{buyers:{harbor:{name:'Fence'}}},ROUTES:[route],C:{CRATE:{speedK:.9,pickR:3}},performance:{now:()=>1000},rid:()=>String(++rids),pirate:{object:{add(){},userData:{}}},myCrate:{},buyerMk:{harbor:{ring,beacon}},say:m=>notices.push(m),drops,taken,root:{remove(){removed++}}};
 const f=Function(...Object.keys(deps),'let carry=null,haulPayment=null;'+src+';return {tickDrops,takeCrate,setPending:v=>haulPayment=v,clear:()=>carry=null,get:()=>carry}')(...Object.values(deps));
 f.tickDrops();assert.equal(removed,0);assert.equal(taken.size,0);assert.equal(drops.size,1);assert.deepEqual(notices,[]);
 mode=true;f.setPending({});f.tickDrops();assert.equal(drops.size,1);assert.equal(taken.size,0);
 f.setPending(null);f.tickDrops();assert.equal(removed,1);assert.ok(taken.has(d.run));assert.equal(f.get().rewardMode,true);
 f.clear();identity=false;const mine={...d,peer:null,mine:true,rewardMode:true,ownerProof:()=>identity};drops.set('me:one',mine);f.tickDrops();assert.equal(drops.size,1);assert.equal(removed,1);
});
