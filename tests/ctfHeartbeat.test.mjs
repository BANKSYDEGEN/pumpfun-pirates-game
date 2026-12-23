import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const THREE=await import('three');
const {createRookCTF,ctfBases}=await import('../js/dock/rookCTF.js');
const {toHarbor}=await import('../js/island/coast.js');
const layout={footToHarbor:toHarbor},b=ctfBases(layout);
const roomA='pfp-harbor:1:f'+ '1'.repeat(32),roomB='pfp-harbor:1:f'+ '2'.repeat(32);
const make=(room,phase='queue',side=null)=>({room,match:'10000000-0000-4000-8000-000000000000',phase,side,ready:!!side,counts:{red:1,yellow:1},readyCounts:{red:1,yellow:1},score:{red:0,yellow:0},players:[{net:'aaaaaa',side:'red',ready:true},{net:'bbbbbb',side:'yellow',ready:true}],flags:{red:{state:'home'},yellow:{state:'home'}}});
function fixture(room=roomA,p=null){
 let clock=0,context={key:room+'|seat',room,live:false},state=make(room),fn=null,calls=[],gold=[];
 const c=createRookCTF({world:{root:new THREE.Group()},layout,selfId:()=> 'cccccc',position:()=>p,peerPosition:()=>null,now:()=>clock,makeUi:null,scope:()=>context,gold:r=>gold.push(r),call:async(a,v)=>{calls.push(v);if(fn)return fn(v);return {ok:true,state};}});
 return {c,calls,gold,tick:async(dt=0,on=true)=>{clock+=dt;await c.tick(on);},advance:dt=>{clock+=dt;},setState:s=>state=s,live:v=>{context={...context,live:v};},scope:x=>{context=x;},fn:f=>fn=f,pos:q=>{p=q;}};
}
test('distant anchored/helm observer discovers a real match via authenticated heartbeat, no idle polling',async()=>{
 const f=fixture();await f.tick();assert.equal(f.calls.length,1);
 for(let i=0;i<60;i++)await f.tick(1000);
 assert.equal(f.calls.length,1);
 f.setState(make(roomA,'live'));f.live(true);await f.tick(1);
 assert.equal(f.calls.length,2);assert.equal(f.c.state.phase,'live');assert.equal(f.c.state.side,null);
 f.setState(make(roomA,'finished'));f.live(false);await f.tick(10001);assert.equal(f.c.state.phase,'finished');
 for(let i=0;i<120;i++)await f.tick(1000);
 assert.equal(f.calls.length,3);
});
test('notice is a hint only, retries every 10s on actual failure and never creates score/role',async()=>{
 const f=fixture();await f.tick();f.live(true);f.fn(async()=>{throw Error('network');});
 await f.tick(9999);assert.equal(f.calls.length,1);await f.tick(1);assert.equal(f.calls.length,2);assert.equal(f.c.state.phase,'queue');
 for(let i=0;i<9;i++)await f.tick(1000);
 assert.equal(f.calls.length,2);f.fn(null);f.setState(make(roomA,'live'));await f.tick(1000);
 assert.equal(f.calls.length,3);assert.equal(f.c.state.phase,'live');assert.equal(f.gold.length,0);
});
test('cross-generation state or prior match membership response ignored, new same-room response accepted',async()=>{
 const f=fixture();await f.tick();let resolve;f.live(true);f.fn(()=>new Promise(r=>resolve=r));
 f.advance(11000);const old=f.c.tick(true);await new Promise(r=>setImmediate(r));
 f.scope({key:roomB+'|new',room:roomB,live:true});assert.equal(f.c.state,null);await f.tick();
 resolve({ok:true,state:make(roomA,'live','red')});await old;assert.equal(f.c.state,null);assert.equal(f.c.mine(),false);
 f.fn(null);f.setState(make(roomA,'live','red'));await f.tick();assert.equal(f.c.state,null);
 f.setState(make(roomB,'live'));await f.tick(10001);assert.equal(f.c.state.room,roomB);assert.equal(f.c.mine(),false);
});
test('stale saved join prompt cannot run after changing Harbor',async()=>{
 const f=fixture(roomA,{...b.blue.entry,ground:true,alive:true});await f.tick();const prompt=f.c.prompt();assert.ok(prompt);
 f.scope({key:roomB+'|new',room:roomB,live:false});f.setState(make(roomB));await f.tick();await prompt.fn();
 assert.equal(f.calls.filter(m=>m.op==='join').length,0);
});
test('missing seat, expired scope, spectate and legacy no-notice remain idle',async()=>{
 const f=fixture();f.scope(null);await f.tick();assert.equal(f.calls.length,0);
 const legacy='pfp-harbor:2';f.scope({key:legacy+'|seat',room:legacy,live:false});f.setState(make(legacy));await f.tick();
 assert.equal(f.calls.length,1);await f.tick(120000);assert.equal(f.calls.length,1);
 f.scope({key:roomA+'|new',room:roomA,live:true});await f.tick(100000,false);
 assert.equal(f.calls.length,1);assert.equal(f.c.state,null);
});
test('exact production scope derives only from valid current seat/heartbeat generation; never peer-sourced',async()=>{
 const src=readFileSync(new URL('../js/pvp.js',import.meta.url),'utf8');
 const a=src.indexOf('  function applyHarborSeat('),z=src.indexOf('  async function prepareBerth',a);
 assert.ok(a>0&&z>a);const frag=src.slice(a,z);
 const {readFleetAdmission}=await import('../js/pillyFleetGate.js');
 const epoch='10000000-2000-4000-8000-000000000000';
 let now=100;const P=Function('readFleetAdmission','performance',
 'let hb={},hbNet={protocol:1,prefix:"pfp-harbor"},hbSeatId="aaaaaa0123456789abcdef",active=true,where="harbor",spec={on:false},lastFleetEpoch=null,fleetQa=true,leaseV2,confirmedBerth;function clearLocalAi(){}\n'+frag+
 '\nreturn {applyHarborSeat,ctfScope,hb,hbNet,setSeat:s=>hbSeatId=s,spectate:()=>spec.on=true};')(readFleetAdmission,{now:()=>now});
 const beat={state:'play',copy:2,n:3,fleet_admission:{protocol:1,copy:2,prefix:'pfp-harbor',epoch,admission_locked_until_empty:true,requires_all_clients:true,legacy_spectators_excluded:true},ctf_live:true};
 P.applyHarborSeat(beat,now);
 assert.equal(P.ctfScope().room,'pfp-harbor:2:f'+epoch.replaceAll('-',''));assert.equal(P.ctfScope().live,true);
 P.hb.fleetAdmission=null;assert.equal(P.ctfScope().live,true); // socket closed while seat still valid
 P.hb.grace=true;assert.equal(P.ctfScope().live,false);P.hb.grace=false;
 now+=17500;assert.equal(P.ctfScope(),null);
 const oldBeat={...beat};delete oldBeat.ctf_live;P.applyHarborSeat(oldBeat,now);assert.equal(P.ctfScope().live,false);assert.equal(P.ctfScope().room,'pfp-harbor:2:f'+epoch.replaceAll('-',''));
 P.applyHarborSeat({...beat,ctf_live:'true'},now);assert.equal(P.ctfScope().live,false);
 P.applyHarborSeat({...beat,fleet_admission:{...beat.fleet_admission,prefix:'pfp-harbor-private'}},now);assert.equal(P.ctfScope(),null);
 P.hbNet.protocol=0;P.applyHarborSeat({...beat,ctf_live:true,fleet_admission:null},now);assert.equal(P.ctfScope().room,'pfp-harbor:2');assert.equal(P.ctfScope().live,false);
 P.setSeat('otherseat');assert.equal(P.ctfScope(),null);P.applyHarborSeat(beat,now);P.spectate();assert.equal(P.ctfScope(),null);
 assert.ok(!src.includes("on('ctf_live'"));
});

test('exact v1135 consumer ignores new boolean; current transport and Edge pass unknown fields',async()=>{
 const fs=readFileSync(new URL('../js/pvp.js',import.meta.url),'utf8');
 // Exact v1135 applyHarborSeat fragment, Git blob 9db40c72aa73a00f095457fa44fd068b54fb8c31.
 const oldApply="  function applyHarborSeat(r,now){\n    Object.assign(hb,{lastSeat:now,copy:r.copy|0,n:r.n|0,s:r.s|0,pirates:r.pirates|0,copies:Array.isArray(r.copies)?r.copies:[],cap:r.cap||hb.cap,wantCopy:0});\n    hb.fleetAdmission=readFleetAdmission(r,hb.copy,now);\n    if(hbNet?.protocol===1&&lastFleetEpoch&&hb.fleetAdmission?.epoch!==lastFleetEpoch){clearLocalAi(true);try{globalThis.PFP_VOICE?.resetMic?.();}catch{}}\n    if(fleetQa)lastFleetEpoch=hb.fleetAdmission?.epoch||null;\n    leaseV2=r.berth_v2===true;confirmedBerth=leaseV2&&r.lease_ok===true?r.berth??null:null;\n  }\n";
 const {readFleetAdmission}=await import('../js/pillyFleetGate.js');
 const {createFleetHarborNet}=await import('../js/transport.js');
 // Run old exact applyHarborSeat function against new heartbeat.
 const P=Function('readFleetAdmission',
 'let hb={},hbNet={protocol:1},lastFleetEpoch=null,fleetQa=true,leaseV2,confirmedBerth;function clearLocalAi(){}\n'+oldApply+'\nreturn {applyHarborSeat,hb};')(readFleetAdmission);
 const epoch='10000000-2000-4000-8000-000000000000',reply={state:'play',copy:2,n:3,s:0,pirates:3,lease_ok:true,berth:'B1',berth_v2:true,fleet_admission:{protocol:1,copy:2,prefix:'pfp-harbor',epoch,admission_locked_until_empty:true,requires_all_clients:true,legacy_spectators_excluded:true},ctf_live:true};
 P.applyHarborSeat(reply,100);assert.equal(P.hb.copy,2);assert.equal(P.hb.fleetAdmission.epoch,epoch);assert.equal(P.hb.ctf_live,undefined);
 const net=createFleetHarborNet({myId:'aaaaaa',callFleet:async()=>reply});
 assert.deepEqual(await net.call('beat',{seat:'aaaaaa0123456789abcdef',revision:1}),reply);
 const edge=readFileSync(new URL('../supabase/functions/pvp/fleetQa.ts',import.meta.url),'utf8');
 assert.match(edge,/rpc\("pvp_fleet_v4"[\s\S]{0,600}return c.json\(200,data\);/);
 assert.ok(fs.includes('r.ctf_live===true'));
});
