import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PILLY_FLEET_PROTOCOL,readFleetAdmission,canSpawnFleet,canReadFleetTag} from '../js/pillyFleetGate.js';
const src=readFileSync(new URL('../js/pvp.js',import.meta.url),'utf8');
const epoch='admitted-room-epoch-37', now=1000, heartbeatMs=6000,copy=2;
const oldBeat={state:'play',copy,n:1,s:0};
const policy={protocol:PILLY_FLEET_PROTOCOL,copy,epoch,admission_locked_until_empty:true,requires_all_clients:true,legacy_spectators_excluded:true};
const admission=readFleetAdmission({...oldBeat,fleet_admission:policy},copy,now);
const newPeer={fleetProtocol:1,fleetEpoch:epoch};
const oldPeer={};
const ready=(extra={})=>canSpawnFleet({admission,copy,now,heartbeatMs,grace:false,n:2,s:0,peers:[newPeer],hasRoom:true,isHost:true,listening:false,...extra});
test('legacy heartbeat and unknown admission never enable new geometry; all restrictions must be affirmative',()=>{
 assert.equal(readFleetAdmission(oldBeat,copy,now),null);
 for(const extra of [{protocol:0},{copy:3},{epoch:''},{admission_locked_until_empty:false},{requires_all_clients:false},{legacy_spectators_excluded:false}]){
  assert.equal(readFleetAdmission({...oldBeat,fleet_admission:{...policy,...extra}},copy,now),null);
 }
 assert(admission);assert(ready());
 for(const extra of [{admission:null},{peers:[oldPeer]},{peers:[]},{peers:[newPeer,newPeer]},{peers:[{...newPeer,fleetEpoch:'different-room'}]},{s:1},{listening:true},{isHost:false},{grace:true},{copy:3},{now:now+2*heartbeatMs+1},{n:0},{hasRoom:false}])assert(!ready(extra),JSON.stringify(extra));
 assert(ready({n:1,peers:[],hasRoom:false,isHost:false})); // only a durable server lock makes even a solo room safe
 assert(!ready({n:1,peers:[],hasRoom:false,isHost:false,admission:null}));
});
const def={id:2,levels:{hull:2}},fleetBotId=(seq,suffix,d)=>d?'b'+seq+'f'+d.id+suffix:null,
 decode=id=>/^b\d+f[0-5][a-z\d]{4}$/.test(id)?def:null;
function hostHarness(initial=[],roomReady=false,source=src){
 const body=source.slice(source.indexOf('  function aiTick(dt)'),source.indexOf('  // harbor economy:'));
 const run=new Function('initial','initialReady','fleetBotId','fleetBotClass','def',`
 let enabled=initialReady,botSeq=0,botT=0;const bots=new Map(initial.map(e=>[e.net.id,e])),logs=[],myId='abcdeabcd';
 const hbNet=null,hb={},bossTick=()=>{},where='harbor',spec={on:false},populationEnabled=()=>true,dropShip=()=>{},aiWanted=()=>true,
 harborAiCount=()=>3,copyLevel=()=>0,SAIL_ALL=false,room=null,livePeers=()=>[],HARBOR_NET={extraAi:1,extraAiMax:3},HARBOR_SIZE_PER_LV=.01,
 fleetRoomReady=()=>enabled,nextFleetPatrol=()=>def,fleetSpec=()=>({len:32}),
 pickSpawn=(_s,_p,radius)=>{logs.push({radius});return {pt:[30,60],crowded:false}},
 K={spawnEnemy:(x,z,t,type,tag)=>{const e={mesh:{parent:true},alive:true,x,z,harborBoss:false,pilly:tag,bar:{querySelector:()=>({textContent:''})}};logs.at(-1).tag=tag;return e;}},
 scaleAi=()=>{},islandPatrolInit=()=>{},capPiles=()=>{},clearLocalAi=()=>{};
 ${body}
 return {spawn(){botT=0;aiTick(2)},set(v){enabled=v},bots,logs};
 `);
 return run(initial,roomReady,fleetBotId,decode,def);
}
test('actual aiTick uses legacy radius/id when no admission; existing legacy and tagged bots never reclassify on capability changes',()=>{
 const legacy={net:{id:'b99abcd'},alive:true,mesh:{parent:true},pilly:null};
 const h=hostHarness([legacy],false);
 h.spawn();assert.equal(h.logs[0].radius,16);assert.equal(h.logs[0].tag,null);assert.equal(h.bots.get('b99abcd'),legacy);
 h.set(true);h.spawn();assert.equal(h.logs[1].tag,def);const active=[...h.bots.values()].find(e=>e.pilly===def);
 assert(active);assert.equal(h.bots.get('b99abcd'),legacy);
 // Gate loss does not convert or despawn the existing new class.
 h.set(false);h.spawn();assert.equal([...h.bots.values()].find(e=>e.pilly===def),active);
 // A naturally defeated legacy patrol is replaced with legacy while unknown clients remain.
 legacy.alive=false;h.spawn();assert.equal(h.logs.at(-1).tag,null);assert.equal([...h.bots.values()].find(e=>e.pilly===def),active);
});
function receiverHarness(hostReady){
 const body=src.slice(src.indexOf('  function syncBots(rows)'),src.indexOf('  let botHits ='));
 const run=new Function('hostReady','fleetBotClass',`
 const bots=new Map(),seenBs=new Set(),isHost=false,AI_LOOT={cap:1500},populationEnabled=()=>true,
 fleetHostReady=()=>hostReady(),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),angWrap=v=>v,hoardTag=()=>{};
 const makeProxy=(id,boss,x,z,k,guns)=>{const e={alive:true,remote:true,id,pilly:fleetBotClass(id),aiK:k};bots.set(id,e);return e};
 ${body}
 return {bots,syncBots};
 `);
 return run(hostReady,decode);
}
test('actual syncBots keeps old-host rows on legacy geometry and ignores unadmitted new tags; admitted new host matches tagged class',()=>{
 const old=['b8abcd',0,3,4,.7,2,80,100,1.3,1,3,.6,80,7,50,0,2,0];
 const tag=['b9f2abcd',0,8,9,.7,2,150,170,1.3,1,3,.6,80,7,50,0,2,0]; // unchanged row length, class lives in ID
 let auth=false;
 const receiver=receiverHarness(()=>canReadFleetTag({admission:auth?admission:null,copy,now,heartbeatMs,grace:false,host:newPeer}));
 receiver.syncBots([old,tag]);
 assert.equal(receiver.bots.get(old[0]).pilly,null);assert(!receiver.bots.has(tag[0]));
 auth=true;receiver.syncBots([old,tag]);const active=receiver.bots.get(tag[0]);assert.equal(active.pilly,def);assert.equal(active.netState.m,170);
 auth=false;receiver.syncBots([old,tag]);assert.equal(receiver.bots.get(tag[0]),active);assert.equal(active.netState.h,150);
});
test('old on-foot fp wire untouched, pending gate emits no new fields on legacy heartbeat, suppression and payout routes unchanged',()=>{
 const state=src.slice(src.indexOf('  function stateMsg()'),src.indexOf('  // ---------------- HUD / menus'));
 assert.doesNotMatch(state,/m\.fp\s*=/);
 assert.match(state,/if\(hb\.fleetAdmission\|\|sentFleetAdmission\)/);
 assert.match(src,/if\(!populationEnabled\('ships'\)\)\{capPiles\(true\);return;\}/);
 assert.match(src,/e\.gold = harborGoldRoll\(L\)/);
 assert.match(src,/e\.gold = harborGold\(L\) \* B\.pay/);
});

if(process.env.PILLY_LEGACY_SOURCE)test('exact older host v1097 and candidate host without admission spawn identical ids, radius and legacy hull calls',()=>{
 const baseline=hostHarness([],false,readFileSync(process.env.PILLY_LEGACY_SOURCE,'utf8')),candidate=hostHarness();
 for(let i=0;i<3;i++){baseline.spawn();candidate.spawn();}
 assert.deepEqual([...candidate.bots.keys()],[...baseline.bots.keys()]);assert.equal(candidate.logs.length,baseline.logs.length);
 for(let i=0;i<3;i++){assert.equal(candidate.logs[i].radius,baseline.logs[i].radius);assert.equal(candidate.logs[i].tag??null,baseline.logs[i].tag??null);}
});

function bossHarness(source=src,enabled=false){
 const bossDef={id:5,levels:{hull:6}},bossDecode=id=>/^b\d+f5[a-z\d]{4}$/.test(id)?bossDef:null;
 const body=source.slice(source.indexOf('  function spawnBoss()'),source.indexOf('  function bossTick(dt)'));
 return new Function('enabled','fleetBotId','fleetBotClass','def',`
 const hbNet=null,logs=[],bots=new Map(),boss={e:null};let botSeq=0;const myId='abcdabcd',where='harbor',SAIL_ALL=false;
 const bossAlive=()=>false,P=()=>({x:0,z:0}),fleetRoomReady=()=>enabled,PILLY_FLEET=[def],fleetSpec=()=>({len:46}),
 HARBOR_SIZE_PER_LV=.01,HARBOR_BOSS={scale:1.25},copyLevel=()=>10,pickSpawn=(_s,_isle,radius)=>{logs.push({radius});return {pt:[90,100],crowded:false}},
 K={spawnEnemy:(x,z,t,type,tag)=>{logs.at(-1).tag=tag;return {alive:true,bar:{querySelector:()=>({textContent:''}),classList:{add(){}}}}}},
 hunterPilot=()=>null,scaleAi=()=>{},islandPatrolInit=()=>{},patrolHeading=()=>0;
 ${body}
 const e=spawnBoss();return {id:e.net.id,tag:logs[0].tag??null,radius:logs[0].radius,boss:e.harborBoss};
 `)(enabled,fleetBotId,bossDecode,bossDef);
}
test('actual Commodore spawn remains legacy by default, class only after admission',()=>{
 const legacy=bossHarness();assert.equal(legacy.id,'b1abcd');assert.equal(legacy.tag,null);assert.equal(legacy.radius,18);assert.equal(legacy.boss,true);
 const admitted=bossHarness(src,true);assert.equal(admitted.id,'b1f5abcd');assert(admitted.tag);assert(admitted.radius>18);assert.equal(admitted.boss,true);
 if(process.env.PILLY_LEGACY_SOURCE)assert.deepEqual(legacy,bossHarness(readFileSync(process.env.PILLY_LEGACY_SOURCE,'utf8')));
});
