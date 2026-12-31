import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(process.env.PFP_ROUTE_BASELINE?process.env.PFP_ROUTE_BASELINE+'/'+f:new URL('../'+f,import.meta.url),'utf8');
const pvp=read('js/pvp.js'),transport=read('js/transport.js');
const section=(s,a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x);assert.ok(x>=0&&y>x);return s.slice(x,y);};
const selector=section(transport,'export function createHarborNet(','// ---------------- relay server').replaceAll('export function ','function ').replaceAll('export const ','const ');
const prepare=section(pvp,'  async function prepareBerth(','  function consumeBerthPlan(');
const spec=section(pvp,'  async function specJoinHarbor()','  // Harbor viewers track');
const hbTick=section(pvp,'  function hbTick(now)','  async function hbConnect(');
const leave=section(pvp,'  function leave(unloading = false)','  async function starterShirt(');
const routeDecl=pvp.match(/  const hbSpectatorNet=.*\n/)?.[0]||'';
const mk=new Function('h',`
 const PVP_RELAY_URL='',SUPABASE_URL='https://fixture.invalid',SUPABASE_ANON_KEY='fixture',HARBOR_NET={on:true,beat:6,afk:60};
 const HARBOR_PREFIX_RE=/^pfp-harbor(-[a-z0-9]{1,16})?$/,retryAfterOf=()=>0;
 const fetch=h.fetch,openBatched=h.openBatched,callFleet=h.callFleet;
 ${selector}
 const captureInventoryOwner=()=>()=>true;
 const friendAutoJoinMode=()=>'off';const readPublicHarborDirectory=async()=>null,populatedPublicHarbor=async()=>null;
 const fleetQa=true,myId='fixture',HB_CAP=null,name='Fixture',QS=new URLSearchParams();
 const hbNet=createFleetAwareHarborNet({prefix:'pfp-harbor',myId,callFleet});${routeDecl}
 let n=0,hbSeatId='spectator-seat',active=true,where='harbor',room=null,roomIdx=0,isHost=false,hostId=null;
 const newHarborSeat=()=> 'player-seat-'+(++n);
 const spec={on:false,harbor:false,fromTitle:false},hb={copy:0,n:0,s:0,pirates:0,beatAt:0,specBeatAt:0,specEmptyT:0,gen:0,cap:8};
 let spawnBerthPlan=null,firstBerthSea=false,leaseWanted=null,leaseV2=false,confirmedBerth=null,preparedResume=null,leaseRevision=0,leaseClaimPending=false;
 const me={dead:true,lastInput:10000},pl={mesh:{visible:false}},P=()=>pl,K={controls:{touches:{}},game:{state:'playing'},banner(){}},document={hidden:false,documentElement:{classList:{add(){},remove(){}}}};
 const clearPeers=()=>{},clearLocalAi=()=>{},wire=()=>{},bossBar=()=>{},livePeers=()=>[{}],piles=new Map(),removePile=()=>{},setBoostZone=()=>{},harborUi=()=>{},panHeld=new Set(),touchPan=new Map(),setHudOff=()=>{},partyLeave=()=>{},sqReset=()=>{},sqVis=()=>{};
 const net={lobby:async()=>({})},lobbyOpts=()=>({}),lob={state:'harbor'},lobbyCall=()=>{};
 const respawnHarbor=()=>{h.respawns++;pl.mesh.visible=true;};
 const applyHarborSeat=(r,now)=>{hb.copy=r.copy;hb.n=r.n;hb.lastSeat=now;};
 const netGate={mute(){},wait(){return 0},fail(){},ok(){}},berthLocalSync=()=>{},canKeepSeat=()=>false,hud=()=>{},hbDisconnect=()=>{},hbConnect=()=>{};
 ${prepare}${spec}${hbTick}${leave}
 return {hb,spec,hbNet,prepare:prepareBerth,tick:hbTick,specTick:hbSpecTick,
  async watch(){spec.on=spec.harbor=spec.fromTitle=true;await specJoinHarbor();},
  play:specToHarbor,menu(){leave(false);},newTitle(){active=true;where='harbor';},
  get seat(){return hbSeatId;},get where(){return where;},get visible(){return pl.mesh.visible;}};
`);
const epoch='11111111-1111-4111-8111-111111111111';
function fixture({status={ok:true,enabled:true},legacy=false,lookup=1}={}){
 const calls=[],h={respawns:0,status,delayStatus:null,delaySpec:null};
 h.fetch=async(url,o)=>{const j=JSON.parse(o.body);calls.push({route:'legacy',op:j.p_op,seat:j.p_seat,prefix:j.p_prefix});let r=j.p_op==='spec'?{state:'spec',copy:1,n:2,pirates:2}:j.p_op==='beat'?{state:'play',copy:1,n:1,berth_v2:true,lease_ok:true,berth:'B1'}:{state:'leave'};if(j.p_op==='spec'&&h.delaySpec)r=await h.delaySpec;return {ok:true,json:async()=>r};};
 h.callFleet=async(action,j)=>{calls.push({route:'fleet',op:action==='fleet_admit_v4'?j.op:action,seat:j.seat,prefix:j.prefix});if(action==='fleet_status_v4'){if(h.status instanceof Error)throw h.status;return h.delayStatus?await h.delayStatus:h.status;}if(action==='fleet_lookup_v4')return {ok:true,protocol:lookup};if(j.op==='beat')return {state:'play',copy:1,n:1,berth_v2:true,lease_ok:true,berth:'B1',fleet_admission:{protocol:1,copy:1,admission_locked_until_empty:true,requires_all_clients:true,legacy_spectators_excluded:true,prefix:j.prefix,epoch}};return {state:'leave'};};
 h.openBatched=async(topic)=>{calls.push({route:'socket',op:'open',topic});return {close(){},send(){},open:true};};
 const a=mk(h);if(legacy)a.hbNet.setProtocol(0);return {a,h,calls};
}
const beats=calls=>calls.filter(c=>c.op==='beat');
const flush=async()=>{await new Promise(r=>setImmediate(r));};
test('direct Play retains modern protocol and actual prepareBerth uses fleet admission',async()=>{const {a,calls}=fixture();await a.prepare();assert.equal(a.hbNet.protocol,1);assert.deepEqual(beats(calls).map(c=>c.route),['fleet']);});
test('Spectate -> Play Harbor uses same normal modern selector, rotating seat, no captain heartbeat while watching',async()=>{const {a,calls,h}=fixture();const old=a.seat;await a.watch();a.tick(20000);assert.equal(beats(calls).length,0);assert.equal(a.where,'spec');assert.equal(a.visible,false);await a.play();a.tick(20000);await flush();assert.equal(a.hbNet.protocol,1);assert.equal(a.where,'harbor');assert.notEqual(a.seat,old);assert.equal(h.respawns,1);assert.deepEqual(beats(calls).map(c=>[c.route,c.seat]),[['fleet',a.seat]]);assert.ok(calls.filter(c=>c.op==='leave'&&c.seat===old).every(c=>c.route==='legacy'));assert.equal(calls.filter(c=>c.op==='fleet_status_v4').length,1);});
test('Spectate -> Main Menu -> direct Play uses normal fleet prepare and old seat only legacy',async()=>{const {a,calls}=fixture();const old=a.seat;await a.watch();a.menu();assert.equal(beats(calls).length,0);a.newTitle();await a.prepare();assert.equal(a.hbNet.protocol,1);assert.notEqual(a.seat,old);assert.deepEqual(beats(calls).map(c=>[c.route,c.seat]),[['fleet',a.seat]]);assert.ok(calls.filter(c=>c.op==='leave'&&c.seat===old).every(c=>c.route==='legacy'));});
test('explicit legacy selection, explicit drain, and legacy resume preserve legacy admission',async()=>{for(const opts of [{legacy:true},{status:{ok:true,enabled:false}}]){const {a,calls}=fixture(opts);await a.watch();await a.play();a.tick(20000);await flush();assert.deepEqual(beats(calls).map(c=>c.route),['legacy']);}const {a,calls}=fixture({lookup:0});await a.prepare({prefix:'pfp-harbor-friends',copy:1});assert.deepEqual(beats(calls).map(c=>[c.route,c.prefix]),[['legacy','pfp-harbor-friends']]);});
test('null, rejection or non-authoritative status does not downgrade modern player routing',async()=>{for(const status of [null,new Error('network unavailable'),{ok:false,enabled:false}]){const {a,calls}=fixture({status});await a.watch();await a.play();a.tick(20000);await flush();assert.deepEqual(beats(calls).map(c=>c.route),['fleet']);}});
test('pending compatibility check does not revive captain or submit spectator/playing beat; menu cancels stale result',async()=>{const {a,h,calls}=fixture();await a.watch();let resolve;h.delayStatus=new Promise(r=>resolve=r);const pending=a.play();a.tick(20000);a.specTick(.1,20000);await a.play();assert.equal(a.visible,false);assert.equal(a.spec.on,true);assert.equal(h.respawns,0);assert.equal(beats(calls).length,0);assert.equal(calls.filter(c=>c.op==='spec').length,1);a.menu();resolve({ok:true,enabled:false});await pending;assert.equal(h.respawns,0);assert.equal(a.hbNet.protocol,1);assert.equal(beats(calls).length,0);});
test('late spectator renewal cleanup stays legacy after modern player starts; no count change',async()=>{const {a,h,calls}=fixture();await a.watch();const old=a.seat;let resolve;h.delaySpec=new Promise(r=>resolve=r);a.specTick(.1,20000);await a.play();a.tick(20000);await flush();const before=a.hb.n;resolve({state:'spec',copy:1,n:99,pirates:99});await flush();assert.equal(a.hb.n,before);assert.equal(calls.at(-1).route,'legacy');assert.equal(calls.at(-1).op,'leave');assert.equal(calls.at(-1).seat,old);assert.deepEqual(beats(calls).map(c=>c.route),['fleet']);});

test('legacy spectator cleanup is pinned even if player protocol and prefix change before old reply arrives',async()=>{const {a,h,calls}=fixture({legacy:true});await a.watch();const old=a.seat;let resolve;h.delaySpec=new Promise(r=>resolve=r);a.specTick(.1,20000);a.menu();a.newTitle();a.hbNet.setProtocol(1);a.hbNet.setPrefix('pfp-harbor-other');await a.prepare({prefix:'pfp-harbor-other',copy:1});resolve({state:'spec',copy:1,n:99,pirates:99});await flush();assert.deepEqual(beats(calls).map(c=>[c.route,c.prefix]),[['fleet','pfp-harbor-other']]);assert.deepEqual(calls.at(-1),{route:'legacy',op:'leave',seat:old,prefix:'pfp-harbor'});assert.equal(a.hb.n,1);});