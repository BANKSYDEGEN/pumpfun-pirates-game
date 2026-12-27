import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Batcher } from '../js/transport.js';
import { HARBOR_NET, PVP_NET } from '../js/config.js';
import { arrivalQueue, nearRank, mooredStep, canKeepSeat } from '../js/dock/remoteWork.js';

function sender(cfg=HARBOR_NET) {
  const frames=[];
  let ok=true;
  const link=new Batcher('player01',cfg,msg=>{if(ok)frames.push(structuredClone(msg));return ok;});
  link.stop();
  const state={i:'player01',n:'Player',lv:[3,2,1],x:1,z:1,y:1,v:1,bt:20,ft:[10,11,12,13],dk:'B1',ds:1,ai:0};
  link.setState(()=>({...state}));
  return {link,state,frames,online:v=>ok=v};
}
test('old-style receiver sees complete current positions and cleared berth and foot fields',()=>{
  const {link,state,frames}=sender();
  const rx=new Batcher('player02',HARBOR_NET,()=>true);rx.stop();
  let observed;rx.on('s',msg=>observed=msg);
  link.flush(true);rx.receive(frames.at(-1));
  state.x=4;state.dk='';state.ds=0;state.ft='';state.bt=0;
  link.flush(true);assert.equal('z' in frames.at(-1).s,false);rx.receive(frames.at(-1));
  assert.deepEqual(observed,state);
  state.lv=[4,3,2];link.flush(false);assert.equal(frames.at(-1).s.n,'Player');
});
test('failed send and hello each force a full refresh',()=>{
  const {link,frames,state,online}=sender();
  link.flush(true);online(false);state.x=30;link.flush(true);online(true);link.flush(false);
  assert.deepEqual(frames[1].s,state);
  link.receive({i:'entrant',e:[['hello',{}]]});link.flush(false);
  assert.deepEqual(frames[2].s,state);
});
test('immediate hit and cannon events still flush in order, arena payload stays complete',()=>{
  for(const cfg of [HARBOR_NET,PVP_NET.supabase]){
    const {link,frames}=sender(cfg);link.flush(false);link.send('hit',{n:1});link.send('shot',{n:2},{now:true});
    assert.deepEqual(frames.at(-1).e,[['hit',{n:1}],['shot',{n:2}]]);
    if(cfg!==HARBOR_NET)assert.equal(frames.at(-1).s.z,1);
  }
});
test('distant berths cannot slow two nearby pirates on foot',()=>{
  const {link}=sender();link.flush(true);
  link.receive({i:'player02',s:{x:1800,z:300,ft:[10,10,0,0]}});
  assert.equal(link.hz(),1);
  link.receive({i:'player02',s:{ft:''}});assert.equal(link.hz(),.5);
});
test('slow RPC grace ends before the seat expires, and never masks rejection',()=>{
  assert.equal(canKeepSeat({state:'full'},100),false);
  for(const status of [401,403,429])assert.equal(canKeepSeat({status},4000),false);
  for(const status of [500,503,0]){
    assert.ok(canKeepSeat({state:'error',status},11000));
    assert.ok(!canKeepSeat({state:'error',status},17500));
  }
});
test('13 hulls and three walkers share one budget, near-first, replace and cancel',()=>{
  const frames=[],built=[];
  const q=arrivalQueue(fn=>frames.push(fn),()=>100);
  for(let i=13;i>0;i--)q.add('ship'+i,()=>built.push(i),()=>i,true);
  for(let i=1;i<=3;i++)q.add('foot'+i,()=>built.push(-i),()=>i+50);
  q.add('ship2',()=>built.push(102),()=>2,true);q.remove('foot2');
  while(frames.length){assert.equal(frames.length,1);const n=built.length;frames.shift()();assert.equal(built.length,n+1);}
  assert.deepEqual(built,[1,102,3,4,5,6,7,8,9,10,11,12,13,-1,-3]);
  assert.equal(q.size,0);
});
test('a phone can warm one hull while a walker builds, then resume',async()=>{
  let release;
  const frames=[],built=[];
  const q=arrivalQueue(fn=>frames.push(fn),()=>0,1);
  q.add('a',()=>new Promise(done=>{release=done;built.push('a')}),()=>0,true);
  q.add('b',()=>built.push('b'),()=>1,true);
  q.add('walk',()=>built.push('w'),()=>2);
  while(frames.length)frames.shift()();
  assert.deepEqual(built,['a','w']);release();await Promise.resolve();
  frames.shift()();assert.deepEqual(built,['a','w','b']);
});
test('moored levels preserve elapsed time, immediate transfer, sinking, camera approach and departure',()=>{
  const camera={position:{x:1,z:1}};
  let d=260;
  const e={x:261,z:1,net:{kind:'player'},mesh:{position:{distanceToSquared:()=>d*d}},alive:true,anchor:true,_safe:true,speed:0,turn:0};
  assert.equal(nearRank(camera,e),260);
  let total=0,n=0;
  for(let i=0;i<60;i++){let dt=mooredStep(e,1/60,camera,true,true);if(dt)n++;total+=dt;}
  assert.ok(n<=11);assert.ok(Math.abs(total+e._visualDt-1)<1e-6);
  e.x=210;assert.ok(mooredStep(e,.01,camera,true,true));
  d=20;assert.ok(mooredStep(e,.01,camera,true,true));
  d=260;e.sinking=.01;assert.ok(mooredStep(e,.01,camera,true,true));
  e.sinking=0;e.anchor=false;assert.ok(mooredStep(e,.01,camera,true,true));
  e.anchor=true;assert.ok(mooredStep(e,.01,camera,false,true));
});
test('actual peer handler coalesces joins without replaying gameplay or creating ghosts',async()=>{
  const code=readFileSync(new URL('../js/pvp.js',import.meta.url),'utf8');
  const body=code.slice(code.indexOf('  function showPeer('),code.indexOf('  let rateRoom,'));
  assert.ok(body.includes('function onState('));
  const frames=[],built=[],scene=new Set(),peers=new Map(),enemies=[],pending=[];
  let observations=0,crews=0;
  const noop=()=>{},identity=x=>x;
  const scope={
    arrivals:arrivalQueue(fn=>frames.push(fn),()=>300,2),nearRank,performance:{now:()=>300},
    peers,enemies,where:'harbor',myId:'local01',name:'Local',hostId:'',isNetId:()=>true,
    window:{PFP:{dock:{onPeerState:()=>observations++}}},
    UPGRADES:[],knownSkin:()=>true,esc:identity,clampXZ:(x,z)=>[x,z],SAIL_ALL:true,
    isBerthTransfer:()=>false,modeStats:()=>({cannons:4}),PVP_MODE:1,MAX_SPEED:100,MAX_HP:200,
    clamp:(a,b,c)=>Math.min(c,Math.max(a,b)),angWrap:identity,cleanWire:()=>'',eyeOf:()=>0,
    collectionTrimFromWire:()=>0,gearFromWire:()=>({}),crewGear:identity,crewFromWire:()=>({}),crewColorFromWire:()=>0,
    PVP_BOUNTY:{cap:200,announce:100},kd:()=>'',PEER_TIMEOUT:6000,SHIP_WARM:true,
    K:{camera:{position:{x:0,z:0}},warmShip:()=>new Promise(done=>pending.push(done)),disposeShip:noop},
    scene:{add:m=>{m.parent=true;scene.add(m)},remove:m=>{m.parent=null;scene.delete(m)}},
    compilePreview:(lv,sk)=>{built.push(sk);return {position:{copy:noop,set:noop},quaternion:{copy:noop},sk}},
    shipOptsFor:identity,applyShipGear:noop,attachCaptain:noop,syncCrewGear:()=>crews++,hbPaint:noop,
    makeBar:e=>e.nameEl={},later:fn=>fn()
  };
  const handle=Function(...Object.keys(scope),body+';return onState;')(...Object.values(scope));
  const msg={i:'player01',n:'Ada',x:10,z:1,h:90,m:100,l:1,dk:'B2',sk:'classic'};
  handle(msg);handle({...msg,x:12});assert.equal(observations,2);assert.equal(built.length,0);
  frames.shift()();await Promise.resolve();assert.equal(observations,2);
  assert.equal(enemies[0].x,12);assert.equal(enemies[0]._safe,true);
  pending.shift()();await new Promise(done=>setImmediate(done));
  handle({...msg,x:12});assert.equal(crews,1);
  handle({...msg,sk:'gold'});frames.shift()();await Promise.resolve();
  assert.equal(enemies[0].mesh.sk,'classic');
  handle({...msg,sk:'silver'});pending.shift()();await new Promise(done=>setImmediate(done));
  assert.equal(enemies[0].mesh.sk,'classic');
  frames.shift()();await Promise.resolve();pending.shift()();await new Promise(done=>setImmediate(done));
  assert.equal(enemies[0].mesh.sk,'silver');assert.equal(scene.size,1);
  handle({...msg,i:'player03'});peers.delete('player03');frames.shift()();
  assert.equal(scene.size,1);assert.equal(enemies.length,1);
});

test('a walking arrival uses the latest pose, respects cancels and never repeats a docking claim',()=>{
  const code=readFileSync(new URL('../js/onfoot/net.js',import.meta.url),'utf8');
  const frames=[];
  let builds=0,claims=0,berthDrops=0;
  const scope={
    arrivals:arrivalQueue(cb=>frames.push(cb),()=>1),nearRank,waterFX:()=>null,
    isNetId:()=>true,skinName:()=>'',validatedPeerCanoe:()=>null,ladderWeight:()=>null,shoreHang:()=>false,
    cleanWire:()=>'',knownGearSkin:()=>false,collectionTrimFromWire:()=>'',gearFromWire:()=>({}),
    applyGear:()=>{},shoreCrewGear:()=>({}),crewGear:()=>({}),crewWeaponsOf:()=>({}),
    crewFromWire:()=>({}),crewColorFromWire:()=>0,decodeWeaponLook:()=>null,
    WSYNC_ON:false,setObjLook:()=>{},nameTag:()=>({position:{},material:{map:{dispose(){}}}}),
    loadPirate:()=>{builds++;return {object:{userData:{},add(){}},dispose(){}}}
  };
  const start=code.indexOf('export function createFootNet');
  assert.ok(start>0);
  const factory=Function(...Object.keys(scope),code.slice(start).replace('export function','return function'))(...Object.values(scope));
  const f=factory({scene:{add(){}},docking:{onPeer:()=>claims++,dropPeer:()=>berthDrops++}});
  const m={i:'player04',ft:[1,1,0,0],dk:'B4'};
  f.onPeerState(m);f.onPeerState({...m,ft:[3,1,0,0]});assert.equal(builds,0);
  frames.shift()();assert.equal(claims,2);assert.equal(builds,1);assert.equal(f.peers.get(m.i).x,3);
  f.onPeerState({...m,i:'player03'});f.onPeerState({...m,i:'player03',ft:''});
  while(frames.length)frames.shift()();
  assert.equal(builds,1);assert.equal(claims,4);
  f.onPeerState({i:m.i,ft:[4,1,0,0]});assert.equal(claims,4,'visual state without dk does not release current berth');
  f.drop(m.i,false);assert.equal(berthDrops,0,'expiring the visual model does not expire its berth');
  f.onPeerState({...m,i:'player05'});f.drop('player05');assert.equal(berthDrops,1,'explicit leave releases the berth once');
  f.onPeerState({...m,i:'player06'});f.clear();while(frames.length)frames.shift()();
  assert.equal(builds,1);assert.equal(f.peers.size,0);
});
