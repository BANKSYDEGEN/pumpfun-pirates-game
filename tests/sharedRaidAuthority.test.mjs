import test from 'node:test';
import assert from 'node:assert/strict';
import {createSharedRaid,parseRaidSnapshot,raidInput,raidGridPoint} from '../js/dock/raidAuthority.js';
const R='12345678-1234-4234-8234-123456789abc', A='12345678-1234-4234-8234-123456789abd',room='pfp-harbor-1';
const time=1700000000000;
function snap(overrides={}){
 return {version:1,map:'thorn-grid-v1',raidId:R,room,phase:'waiting',tick:0,doorHp:300,wave:0,serverNow:time,startsAt:time+15000,endsAt:time+200000,actors:[],enemies:[],receipt:null,...overrides};
}
const unit=(lastSeq=0,over={})=>({id:A,ix:30,iz:31,hp:100,maxHp:100,aim:2,lastSeq,active:true,lastAct:'none',actTick:0,...over});
const settle=async()=>{for(let i=0;i<6;i++)await Promise.resolve();};
function fixture(){
 let now=10,cap=false,near=true,eligible=true,who='x',where=room,dir=[1,0],yaw=Math.PI/2,
   event=snap(),bodyCalls=[],edgeCalls=[],views=[],enters=[],exits=[],deferred=null,qualify=true;
 const r=createSharedRaid({
  edge:async(action,body)=>{edgeCalls.push({action,body});
   if(deferred){const d=deferred;deferred=null;return await d;}
   if(action==='raid_join_v1')return {ok:true,raidV1:true,actor:A,lease:{jwt:'a.b.c',expiresAt:time+300000},snapshot:snap({phase:'live',actors:[unit()]})};
   if(action==='raid_leave_v1')return {ok:true,raidV1:true,snapshot:event};
   return {ok:true,raidV1:true,snapshot:event};},
  direct:async(jwt,b)=>{assert.equal(jwt,'a.b.c');bodyCalls.push(b);return {ok:true,raidV1:true,snapshot:snap({phase:'live',tick:b.seq,wave:1,actors:[unit(b.seq,{ix:31,actTick:b.seq,lastAct:b.act})]})};},
  admission:()=>({room:where,seat:'seat-a',net:'pirate-a'}),identity:()=>{const id=who;return()=>id===who;},capable:()=>cap,
  advertised:()=>false,eligible:()=>eligible,near:()=>near,readInput:()=>({dir,yaw}),preflight:async()=>qualify,
  onSnapshot:(s,id)=>views.push({s,id}),onEnter:(s,id)=>enters.push(id),onExit:()=>exits.push(true),clock:()=>now,wall:()=>time+now,
  visible:()=>true,uuid:()=>R
 });
 return {r,bodyCalls,edgeCalls,views,enters,exits,setCap:v=>cap=v,setNear:v=>near=v,setQualify:v=>qualify=v,setWho:v=>who=v,setWhere:v=>where=v,setEvent:v=>event=v,advance:v=>now+=v,defer:v=>deferred=v};
}
test('default OFF means no new calls, models or cached activation',async()=>{
 const f=fixture();f.r.tick();f.advance(50000);f.r.tick();await settle();assert.equal(f.edgeCalls.length,0);assert.equal(await f.r.join(),false);assert.equal(f.r.active,false);
 assert.equal((await f.r.start()).ok,false);
});
test('canonical snapshot whitelist rejects malformed, wrong room, overflow, invented player IDs',()=>{
 assert.ok(parseRaidSnapshot(snap(),room));
 for(const v of [snap({version:2}),snap({map:'other'}),snap({room:'pfp-harbor-2'}),snap({wave:4}),snap({doorHp:301}),snap({actors:[unit(0,{id:'player'})]}),snap({actors:[unit(),unit()]}),snap({actors:[unit(0,{ix:97})]}),snap({enemies:[{id:1,ix:2,iz:2,hp:51,maxHp:50,aim:0}]})])assert.equal(parseRaidSnapshot(v,room),null);
 assert.deepEqual(raidGridPoint(96,44),[330,92]);
 assert.deepEqual(raidInput([1,0],Math.PI/2,'strike'),{dx:1,dz:0,aim:2,act:'strike'});
});
test('actual Edge action sequence, signed lease direct input only, monotonically increasing seq and no local reward',async()=>{
 const f=fixture();f.setCap(true);assert.ok(await f.r.poll(true));f.setNear(false);assert.equal(await f.r.join(),false);
 f.setNear(true);f.setQualify(false);assert.equal(await f.r.join(),false);assert.equal(f.edgeCalls.filter(c=>c.action==='raid_join_v1').length,0);
 f.setQualify(true);assert.ok(await f.r.join());assert.deepEqual(f.enters,[A]);assert.equal(f.r.active,true);
 assert.ok(f.r.queueAttack('shot'));f.r.tick();await settle();assert.deepEqual(f.bodyCalls[0],{raid:R,actor:A,seq:1,dx:1,dz:0,aim:2,act:'shot'});
 f.advance(249);f.r.tick();await settle();assert.equal(f.bodyCalls.length,1);
 f.advance(1);f.r.tick();await settle();assert.equal(f.bodyCalls[1].seq,2);assert.equal(f.bodyCalls[1].act,'none');
 f.r.leave();await settle();assert.deepEqual(f.exits,[true]);assert.equal(f.r.active,false);assert.deepEqual(f.edgeCalls.at(-1),{action:'raid_leave_v1',body:{raid:R,actor:A}});
 assert.equal(f.edgeCalls.some(x=>/reward|claim|payout/.test(x.action)),false);
});
test('identity switch rejects in-flight state and transport purges admitted raid',async()=>{
 const f=fixture();f.setCap(true);let release;f.defer(new Promise(r=>{release=r;}));const pending=f.r.poll(true);f.setWho('new');f.r.tick();release({ok:true,raidV1:true,snapshot:snap()});assert.equal(await pending,false);assert.equal(f.r.state().snapshot,null);
 await f.r.poll(true);await f.r.join();assert.equal(f.r.active,true);f.setWhere('pfp-harbor-2');f.r.tick();assert.equal(f.r.active,false);assert.equal(f.bodyCalls.length,0);
});
test('terminal receipt is only view evidence and invalid receipt metadata is omitted',()=>{
 const done=snap({phase:'won',tick:1800,receipt:{raidId:R,phase:'won',version:1,gold:100000}});
 assert.deepEqual(parseRaidSnapshot(done,room).receipt,{raidId:R,phase:'won',version:1});
 assert.equal(parseRaidSnapshot({...done,receipt:{raidId:A,phase:'won',version:1}},room).receipt,null);
});
test('scrubbed terminal lease recovers exact owned result even with core paused',async()=>{
 const f=fixture();f.setCap(true);await f.r.poll(true);await f.r.join();f.setCap(false);f.advance(16000);
 const outcome=snap({phase:'won',tick:100,wave:3,actors:[unit(1)],receipt:{raidId:R,phase:'won',version:1}});
 f.defer(Promise.resolve({ok:true,raidV1:false,snapshot:outcome}));f.r.tick();await settle();
 assert.equal(f.r.active,true);assert.equal(f.r.state().snapshot.phase,'won');assert.deepEqual(f.edgeCalls.at(-1),{action:'raid_result_v1',body:{raid:R,actor:A}});
 assert.equal(f.bodyCalls.length,0);f.r.leave();await settle();assert(!f.r.active);
});
