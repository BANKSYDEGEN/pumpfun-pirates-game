import test from 'node:test';import assert from 'node:assert/strict';
import {Batcher} from '../js/transport.js';import {HARBOR_NET,PVP_NET} from '../js/config.js';
function link(cfg=HARBOR_NET){const frames=[];const b=new Batcher('peer0001',cfg,m=>{frames.push(structuredClone(m));return true;});b.stop();b.setState(()=>({i:'peer0001',n:'fixture',x:7,z:8,ft:'',dk:'B1'}));return {b,frames};}
const afterTask=()=>new Promise(r=>queueMicrotask(r));
test('three AI volleys from one animation task still dispatch all events in order, with one legacy batch',async()=>{
 const {b,frames}=link();for(let i=0;i<3;i++)b.send('shot',{o:'bot'+i,b:[[i]],fleetAll:1},{now:true,coalesceAi:true,validAi:()=>true});
 assert.equal(frames.length,0);await afterTask();assert.equal(frames.length,1);assert.deepEqual(frames[0].e.map(e=>e[1].o),['bot0','bot1','bot2']);
 const rx=new Batcher('peer0002',HARBOR_NET,()=>true);rx.stop();const events=[];rx.on('shot',(m,from)=>events.push([m.o,from]));rx.receive(frames[0]);assert.deepEqual(events,[['bot0','peer0001'],['bot1','peer0001'],['bot2','peer0001']]);
});
test('player shot, hit and bye remain immediate; a synchronous flush consumes queued AI first',async()=>{
 const {b,frames}=link();b.send('shot',{o:'bot'},{now:true,coalesceAi:true,validAi:()=>true});b.send('shot',{o:'peer0001'},{now:true});
 assert.equal(frames.length,1);assert.deepEqual(frames[0].e.map(e=>e[1].o),['bot','peer0001']);
 b.send('hit',{h:[]},{now:true});b.send('bye',{i:'peer0001'},{now:true});assert.equal(frames.length,3);await afterTask();assert.equal(frames.length,3);
});
test('legacy arena and ordinary Harbor send remain synchronous; no stale queued send after stop or reset',async()=>{
 for(const cfg of [HARBOR_NET,PVP_NET.supabase]){
  const {b,frames}=link(cfg);b.send('shot',{o:'player'},{now:true});assert.equal(frames.length,1);
  b.send('shot',{o:'bot'},{now:true,coalesceAi:true,validAi:()=>true});
  if(cfg===HARBOR_NET){assert.equal(frames.length,1);b.stop();await afterTask();assert.equal(frames.length,1);}
  else assert.equal(frames.length,2);
 }
});
test('40 event max and queued order retained under synthetic host burst',async()=>{
 const {b,frames}=link();for(let i=0;i<43;i++)b.send('shot',{i},{now:true,coalesceAi:true,validAi:()=>true});await afterTask();
 assert.deepEqual(frames.map(f=>f.e.length),[40,3]);assert.deepEqual(frames.flatMap(f=>f.e.map(e=>e[1].i)),Array.from({length:43},(_,i)=>i));
});

test('definitive local send failure retries once in same task, no duplicate after success or stale authority',async()=>{
 let fail=true,valid=true;const frames=[],b=new Batcher('peer0001',HARBOR_NET,m=>{if(fail){fail=false;return false;}frames.push(structuredClone(m));return true;});b.stop();b.setState(()=>({i:'peer0001',n:'fixture',x:7,z:8}));
 b.send('shot',{o:'bot'},{now:true,coalesceAi:true,validAi:()=>valid});await afterTask();await afterTask();
 assert.equal(frames.length,1);assert.equal(frames[0].e[0][1].o,'bot');
 b.send('shot',{o:'old-host'},{now:true,coalesceAi:true,validAi:()=>valid});valid=false;await afterTask();assert.equal(frames.length,1);
});
test('a failed socket which remains failed does not loop or later replay stale volley',async()=>{
 let calls=0;const b=new Batcher('peer0001',HARBOR_NET,()=>{calls++;return false;});b.stop();
 b.send('shot',{o:'bot'},{now:true,coalesceAi:true,validAi:()=>true});await afterTask();await afterTask();await afterTask();
 assert.equal(calls,2);assert.equal(b.q.length,0);
});

test('AI behind a pre-existing >40 ordinary backlog is reached same task in original order',async()=>{
 const {b,frames}=link();for(let i=0;i<85;i++)b.send('emo',{i});
 b.send('shot',{i:85},{now:true,coalesceAi:true,validAi:()=>true});
 for(let i=0;i<4;i++)await afterTask();
 assert.deepEqual(frames.map(x=>x.e.length),[40,40,6]);
 assert.deepEqual(frames.flatMap(x=>x.e.map(e=>e[1].i)),Array.from({length:86},(_,i)=>i));
 assert.equal(b.q.length,0);
});
