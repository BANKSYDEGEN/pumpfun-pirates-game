import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const gradient={addColorStop(){}},ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false,add(){},remove(){},toggle(){}}}};
globalThis.location={hostname:'127.0.0.1',search:'?coast=1',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.window=globalThis;globalThis.addEventListener=()=>{};globalThis.fetch=async()=>{throw Error('offline');};globalThis.Image=class{set src(v){this.onerror?.();}};
const T=await import('three'),{KIT}=await import('../js/shipKit.js');KIT.ready=true;
const {compilePreview}=await import('../js/upgradeVisuals.js'),{pvpSkin}=await import('../js/pvpSkins.js'),{disposeShip}=await import('../js/ships.js');
const {createDocking}=await import('../js/dock/docking.js'),{parkedPose}=await import('../js/dock/parkPose.js'),{harborParts}=await import('../js/island/plazaTown.js'),CO=await import('../js/island/coast.js');
const {readFleetAdmission}=await import('../js/pillyFleetGate.js');
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const section=(s,a,b)=>{let i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j)};
const pvp=src('js/pvp.js'),dock=src('js/dock/index.js'),transport=src('js/transport.js');
const selector=section(transport,'export function createHarborNet(','// ---------------- relay server').replaceAll('export function ','function ').replaceAll('export const ','const ');
const lease=section(pvp,'  function applyHarborSeat(','  function cancelBerthPreparation(');
const spawn=section(dock,'  function spawnNow(','  function berthSafeForWake(');
const buildFor=(lease,spawn)=>new Function('h','readFleetAdmission','createDocking','layout','ship',`
 const performance={now:()=>h.now},PVP_RELAY_URL='',SUPABASE_URL='https://fixture.invalid',SUPABASE_ANON_KEY='fixture',HARBOR_NET={on:true,beat:6,afk:60,cap:8};
 const HARBOR_PREFIX_RE=/^pfp-harbor(-[a-z0-9]{1,16})?$/,retryAfterOf=()=>0;
 const fetch=h.fetch,callFleet=h.callFleet,openBatched=()=>{throw Error('solo fixture must not open socket')};
 ${selector}
 const fleetQa=true,myId='fixture',HB_CAP=null,name='Fixture',QS=new URLSearchParams();
 const hbNet=createFleetAwareHarborNet({prefix:'pfp-harbor',myId,callFleet});
 let hbSeatId='fixture-seat',active=true,where='harbor',arrivalAborted=false,room=null;
 const spec={on:false},hb={copy:0,n:0,s:0,pirates:0,cap:8,gen:0,busy:false};
 let spawnBerthPlan=null,firstBerthSea=false,leaseWanted=null,leaseV2=false,confirmedBerth=null,preparedResume=null,leaseRevision=0,leaseClaimPending=false,lastFleetEpoch=null,arrivalBerthRefresh=null;
 const captureInventoryOwner=()=>{const id=h.owner;return ()=>id===h.owner;};
 const friendAutoJoinMode=()=>'off';const readPublicHarborDirectory=async()=>null,populatedPublicHarbor=async()=>null;
 const clearLocalAi=()=>{},markInput=()=>{},netGate={ok(){}};
 ${lease}
 const docking=createDocking({berths:layout.berths,myId}),ctx={pvp:()=>({consumeBerthPlan,get firstBerthSea(){return firstBerthSea;}}),camReset:()=>{}};
 const BERTH_SPAWN=true;let onFoot=false,spawnFrom=null;const hidden=()=>true,toast=()=>{};
 ${spawn}
 return {prepare:prepareBerth,refresh:typeof refreshArrivalBerth==='function'?refreshArrivalBerth:async()=>false,spawn:()=>spawnNow(ship),consume:consumeBerthPlan,
   docking,hb,plan:()=>spawnBerthPlan,get firstBerthSea(){return firstBerthSea;},seat:()=>hbSeatId,revision:()=>leaseRevision,
   changeSeat(){hbSeatId='other-seat';},changeGen(){hb.gen++;},changeRevision(){leaseRevision++;},setBusy(v){hb.busy=v;},applyBeat:r=>applyHarborSeat(r,h.now)};
`);
const build=buildFor(lease,spawn);
const epoch='11111111-1111-4111-8111-111111111111', otherEpoch='22222222-2222-4222-8222-222222222222';
const layout=harborParts((x,z)=>CO.toHarbor(...CO.t2w(x,z)),CO.t2wYaw),flagMap=new T.Texture();
function mock({deny={},hold=false,legacy=false,buildFn=build}={}){
 const h={now:1000,owner:'owner-a',calls:[],deny,hold,legacy};
 const reply=j=>({state:'play',copy:1,n:1,s:0,pirates:1,berth_v2:true,lease_ok:true,berth:'B1',berth_revision:j.revision,
   fleet_admission:{protocol:1,copy:1,epoch,prefix:j.prefix,admission_locked_until_empty:true,requires_all_clients:true,legacy_spectators_excluded:true}});
 h.callFleet=async(action,j)=>{if(action==='fleet_status_v4')return {ok:true,enabled:!h.legacy};assert.equal(action,'fleet_admit_v4');h.calls.push(j);
   const r=reply(j);if(j.intent==='spawn')return r;if(h.hold)return new Promise(resolve=>h.release=()=>resolve({...r,...h.deny}));return {...r,...h.deny};};
 h.fetch=async(_u,o)=>{const j=JSON.parse(o.body);h.calls.push({intent:j.p_intent,berth:j.p_berth,revision:j.p_revision,seat:j.p_seat,wantCopy:j.p_want_copy,prefix:j.p_prefix});
   return {ok:true,json:async()=>({...reply({revision:j.p_revision,prefix:j.p_prefix}),fleet_admission:undefined,...(j.p_intent==='sync'?h.deny:{})})};};
 const mesh=compilePreview({hull:6,cannons:8,sails:6,armor:6,reload:6,range:6,rudder:6},{quality:'low',pvp:true,ownerGunDeck:true,flagMap,skin:pvpSkin('diamond')});
 const ship={mesh,x:0,z:0,yaw:0,alive:true,anchor:false,sail:3,speed:8};
 const a=buildFn(h,readFleetAdmission,createDocking,layout,ship);
 return {a,h,ship,dispose:()=>disposeShip(mesh)};
}
function docked(q){q.a.spawn();const d=q.a.docking;assert.equal(d.mode,'docked');assert.equal(d.berth.id,'B1');assert(d.st.leased);assert.equal(q.ship.sail,0);assert(q.ship.anchor);const p=parkedPose(q.ship,d.berth);assert.equal(q.ship.x,p.x);assert.equal(q.ship.z,p.z);assert.equal(q.a.consume(),null,'single consumption');q.a.spawn();assert.equal(d.berth.id,'B1');}
function sea(q){q.a.spawn();assert.equal(q.a.docking.mode,'sea');assert.equal(q.a.docking.berth,null);assert(q.a.firstBerthSea);assert(q.ship.anchor);assert.equal(q.ship.sail,0);}
const run=async(opts,fn)=>{const q=mock(opts);try{await q.a.prepare();assert.equal(q.h.calls.length,1);await fn(q);}finally{q.dispose();}};
test('12.002s cold native owned Diamond first berth keeps exact assigned server moor without any extra request',()=>run({},async q=>{q.h.now+=12002;await q.a.refresh();assert.equal(q.h.calls.length,1);docked(q);}));
test('22.238s native cold Max Diamond renews exact same server-owned berth before immediate mooring, one extra request',()=>run({},async q=>{q.h.now+=22238;await q.a.refresh();assert.equal(q.h.calls.length,2);assert.deepEqual([q.h.calls[1].intent,q.h.calls[1].berth,q.h.calls[1].seat,q.h.calls[1].wantCopy,q.h.calls[1].prefix,q.h.calls[1].revision],['sync','B1',q.h.calls[0].seat,1,'pfp-harbor',q.h.calls[0].revision+1]);await q.a.refresh();assert.equal(q.h.calls.length,2);docked(q);}));
test('denied, stolen, wrong copy/revision/epoch/unsupported responses never cause a new dock or local fallback',async()=>{
 for(const deny of [{lease_ok:false},{state:'full'},{berth:'B2'},{copy:2},{berth_revision:1},{berth_v2:false},{fleet_admission:{protocol:1,copy:1,epoch:otherEpoch,prefix:'pfp-harbor'}},{state:'error',status:0}]){
  await run({deny},async q=>{q.h.now+=22238;await q.a.refresh();await q.a.refresh();assert.equal(q.h.calls.length,2);sea(q);});
 }
});
test('owner, seat or generation changed before fresh request: current state is never renewed',async()=>{for(const change of [q=>q.h.owner='owner-b',q=>q.a.changeSeat(),q=>q.a.changeGen(),q=>q.a.changeRevision()])await run({},async q=>{q.h.now+=22238;change(q);await q.a.refresh();assert.equal(q.h.calls.length,1);sea(q);});});
test('owner/seat/generation changes during in-flight renewal invalidate response',async()=>{for(const change of [q=>q.h.owner='owner-b',q=>q.a.changeSeat(),q=>q.a.changeGen(),q=>q.a.changeRevision()])await run({hold:true},async q=>{q.h.now+=22238;const p=q.a.refresh();assert(q.h.release);change(q);q.h.release();await p;sea(q);});});
test('normal heartbeat arriving before bounded renewal avoids any extra beat',()=>run({},async q=>{q.h.now+=22238;q.a.setBusy(true);setTimeout(()=>{q.a.applyBeat({state:'play',copy:1,n:1,berth_v2:true,lease_ok:true,berth:'B1',fleet_admission:{protocol:1,copy:1,epoch,prefix:'pfp-harbor',admission_locked_until_empty:true,requires_all_clients:true,legacy_spectators_excluded:true}});q.a.setBusy(false);},10);await q.a.refresh();assert.equal(q.h.calls.length,1);docked(q);}));
test('real timeout is bounded; late reply cannot give an expired initial plan fresh authority',()=>run({hold:true},async q=>{q.h.now+=22238;const p=q.a.refresh();assert(q.h.release);await p;sea(q);q.h.release();await new Promise(r=>setImmediate(r));assert.equal(q.a.docking.mode,'sea');assert.equal(q.h.calls.length,2);}));
test('verified legacy v2 renewal preserves exact assigned native berth without an epoch invention',()=>run({legacy:true},async q=>{q.h.now+=22238;await q.a.refresh();assert.equal(q.h.calls.length,2);docked(q);}));

// Optional exact old-source regression using the same native hull, mock
// server and original startup consume/spawn code, not a model of the guard.
if(process.env.PFP_BERTH_BASELINE){
 const root=process.env.PFP_BERTH_BASELINE;
 const oldPvp=readFileSync(root+'/js/pvp.js','utf8'),oldDock=readFileSync(root+'/js/dock/index.js','utf8');
 const oldBuild=buildFor(section(oldPvp,'  function applyHarborSeat(','  function cancelBerthPreparation('),section(oldDock,'  function spawnNow(','  function berthSafeForWake('));
 test('exact previous cold source accepts 12s but refuses stale 22s before dock, no renewal',async()=>{
  await run({buildFn:oldBuild},async q=>{q.h.now+=12002;await q.a.refresh();assert.equal(q.h.calls.length,1);docked(q);});
  await run({buildFn:oldBuild},async q=>{q.h.now+=22238;await q.a.refresh();assert.equal(q.h.calls.length,1);sea(q);});
 });
}
const mainBody=section(src('js/main.js'),'.then(async d => {','}).catch(e => { dockFailed').slice(6)+'}';
const loadHook=new Function('h',`
 let dock=null;const game={mode:'pvp',runId:'r1'};
 const pvp={active:true,where:'harbor',spectating:false,refreshArrivalBerth:()=>{h.events.push('refresh');return h.wait;}};
 const entryPending=()=>h.pending,joinEpoch=()=>h.gen,arrivalMark=s=>h.events.push(s),arrivalStep=()=>{};
 const done=${mainBody};return {run:()=>done({arriveBerth:()=>{assertNoPublish();h.events.push('consume');}}),changeRun(){game.runId='r2';},get dock(){return dock;}};
 function assertNoPublish(){if(dock!==null)throw Error('dock published before actual consume');}
`);
test('actual cold world callback consumes before publishing dock, and cancellation/new run cannot spawn old lease',async()=>{
 for(const mode of ['success','cancel','new run','new generation','no network plan']){
  let resolve;const h={events:[],pending:true,gen:1,wait:new Promise(r=>resolve=r)},hook=loadHook(h),done=hook.run();
  assert(hook.dock===null);
  if(mode==='cancel')h.pending=false;else if(mode==='new run')hook.changeRun();else if(mode==='new generation')h.gen++;
  resolve(mode!=='no network plan');await done;assert(hook.dock);
  assert.equal(h.events.includes('consume'),mode==='success');
 }
});
