import test from 'node:test';import assert from 'node:assert/strict';
import {createSharedRaid,parseRaidSnapshot} from '../js/dock/raidAuthority.js';
import {ARRIVAL_MANIFEST as manifest} from '../js/dock/raidArrivalManifest.js';
import {sampleArrival} from '../js/dock/raidArrivalTimeline.js';
const raidId='12345678-1234-4234-8234-123456789abc',actorId='12345678-1234-4234-8234-123456789abd',room='pfp-harbor-1',start=1000000;
const ready=start+manifest.battleReadyMs,arrival={version:1,routeRev:manifest.routeRev,scheduledAt:start,battleNotBefore:ready};
function snap(over={}){return {version:1,map:'thorn-grid-v1',raidId,room,phase:'waiting',tick:0,doorHp:300,wave:0,serverNow:start+2000,startsAt:ready,endsAt:ready+75000,actors:[],enemies:[],receipt:null,arrival,...over};}
const unit={id:actorId,ix:40,iz:20,hp:100,maxHp:100,aim:0,lastSeq:0,active:true,lastAct:'none',actTick:0};
const settle=async()=>{for(let i=0;i<15;i++)await Promise.resolve();};
test('native route manifest ends at exact canonical first-wave spawn cells, shared aboard to ready',()=>{
 const a=parseRaidSnapshot(snap(),room).arrival;
 assert.deepEqual(sampleArrival(a,a.scheduledAt).map(r=>[r.ship.x,r.ship.z,r.state]),[[450,188,'aboard'],[456,172,'aboard'],[462,160,'aboard']]);
 assert.deepEqual(sampleArrival(a,a.battleNotBefore).map(r=>[r.crew.x,r.crew.z,r.state]),[[286,86,'ready'],[309.5,86,'ready'],[327,82,'ready']]);
 assert.equal(parseRaidSnapshot(snap({arrival:{...arrival,routeRev:'f'.repeat(64)}}),room),null);
 assert.equal(parseRaidSnapshot(snap({arrival:{...arrival,battleNotBefore:ready-1}}),room),null);
 assert.equal(parseRaidSnapshot(snap({startsAt:ready-1}),room),null);
 assert.equal(parseRaidSnapshot(snap({arrival:null}),room).arrival,null);
});
test('waiting input stays at 1Hz, no local motion, changes to 4Hz at live; cannot replace frozen arrival plan',async()=>{
 let now=0,seqs=[],view=[],forceMove=[1,0],next=snap();
 const r=createSharedRaid({edge:async(action)=>({ok:true,raidV1:true,snapshot:action==='raid_join_v1'?snap({actors:[unit]}):next,...(action==='raid_join_v1'?{actor:actorId,lease:{jwt:'a.b.c',expiresAt:ready+90000}}:{})}),direct:async(jwt,body)=>{seqs.push(body);return{ok:true,raidV1:true,snapshot:snap({...next,actors:[{...unit,lastSeq:body.seq}]})}},
 admission:()=>({room,seat:'seat-a',net:'pirate-a'}),identity:()=>()=>true,capable:()=>true,advertised:()=>true,eligible:()=>true,near:()=>true,readInput:()=>({dir:forceMove,yaw:0}),onSnapshot:s=>view.push(s),clock:()=>now,wall:()=>start+now,visible:()=>true,uuid:()=>raidId});
 assert.ok(await r.poll(true));assert.ok(await r.join());assert.equal(r.queueAttack('shot'),false);
 r.tick();await settle();assert.equal(seqs.length,1);assert.deepEqual([seqs[0].dx,seqs[0].dz,seqs[0].act],[0,0,'none']);
 now=999;r.tick();await settle();assert.equal(seqs.length,1);now=1000;r.tick();await settle();assert.equal(seqs.length,2);
 next=snap({phase:'live',startsAt:ready,endsAt:ready+180000,serverNow:ready,tick:1,wave:1});
 now=2000;r.tick();await settle();assert.equal(r.state().snapshot.phase,'live');assert.ok(r.queueAttack('shot'));
 // First live result was a waiting heartbeat; within the next scheduled interval
 // it resumes normal active input. No client arrival/clock/geometry fields sent.
 now=3000;r.tick();await settle();assert.equal(seqs.at(-1).act,'shot');assert.deepEqual(Object.keys(seqs.at(-1)).sort(),['act','actor','aim','dx','dz','raid','seq']);
 let count=seqs.length;now=3250;r.tick();await settle();assert.equal(seqs.length,count+1);
 next=snap({phase:'live',startsAt:ready+1000,endsAt:ready+181000,serverNow:ready+2000,tick:2,wave:1,arrival:{...arrival,scheduledAt:start+1000,battleNotBefore:ready+1000}});
 now=3500;r.tick();await settle();assert.equal(r.state().snapshot.arrival.scheduledAt,start);
});
