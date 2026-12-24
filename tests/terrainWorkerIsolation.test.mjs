import test from 'node:test';
import assert from 'node:assert/strict';
import {Worker as Thread} from 'node:worker_threads';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
const digest=x=>createHash('sha256').update(x).digest('hex');
const fresh=()=>import('../js/island/terrainDetail.js?case='+Math.random());
const expected='7e281908d06b6dba6497a2b00b80e162541680ca2315447440c77ff1316c86be';
test('real separate thread runs original module worker, transfers exact 256 and 512 atlases',async()=>{
 let messages=0, killed=0;
 globalThis.Worker=class {
  constructor(url){
   this.thread=new Thread(`const {parentPort,workerData}=require('node:worker_threads');globalThis.self={postMessage(v,t){parentPort.postMessage(v,t)}};import(workerData).then(()=>parentPort.on('message',data=>self.onmessage({data}))); `,{eval:true,workerData:url.href});
   this.thread.on('message',data=>{messages++;this.onmessage?.({data})});this.thread.on('error',e=>this.onerror?.({preventDefault(){},error:e}));
  }
  postMessage(s){this.thread.postMessage(s)} terminate(){killed++;this.thread.terminate()}
 };
 const m=await fresh();
 for(const [size,hash] of [[256,expected],[512,'31d764550304f31b99a41d2b4f1d9dc77dc95489c2576fc903d8eaf68d19018b']]){
  const start=performance.now(),p=m.prepareDetail(size);assert.equal(m.prepareDetail(size),p);
  let ticks=0;const timer=setInterval(()=>ticks++,5);await p;clearInterval(timer);
  const bytes=m.takeDetail(size),elapsed=performance.now()-start;
  assert.equal(digest(bytes),hash);assert.ok(ticks>0,'main thread continued');assert.equal(m.prepareDetail(size),undefined);
  console.log({size,workerMs:Math.round(elapsed),mainTicks:ticks});
 }
 assert.equal(messages,2);assert.equal(killed,2);delete globalThis.Worker;
});
test('failure, stale callback, early consumption and pagehide cancellation use exact fallback',async()=>{
 let instance;
 globalThis.Worker=class {constructor(){instance=this;}postMessage(){}terminate(){this.dead=true}};
 let m=await fresh(),p=m.prepareDetail(256);instance.onerror({preventDefault(){}});await p;assert.equal(instance.dead,true);assert.equal(digest(m.takeDetail(256)),expected);
 m=await fresh();p=m.prepareDetail(256);const old=instance;assert.equal(digest(m.takeDetail(256)),expected);await p;old.onmessage({data:new Uint8Array(256*256*26)});assert.equal(m.prepareDetail(256),undefined);
 m=await fresh();p=m.prepareDetail(256);m.cancelDetailJobs();await p;assert.equal(instance.dead,true);assert.equal(digest(m.takeDetail(256)),expected);
 m=await fresh();p=m.prepareDetail(256);const t=performance.now();await m.detailReady(256);assert.ok(performance.now()-t>=1400);await p;assert.equal(instance.dead,true);assert.equal(digest(m.takeDetail(256)),expected);
 delete globalThis.Worker;
});
