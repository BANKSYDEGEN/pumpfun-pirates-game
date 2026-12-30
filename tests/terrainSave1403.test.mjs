import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeTerrainSaveQueue,terrainSnapshot,terrainEqual,rebaseTerrain,validTerrainDraft} from '../js/island/terrainSaveQueue.js';
const full=(cells={},rev=1,pieces={},paint={})=>({ok:true,owner:true,rev,cells,pieces,paint});
const clone=v=>JSON.parse(JSON.stringify(v));
function setup(start=full({1:10,4:40})){
 let host=clone(start),draft=null,visible=null,status=[],calls=[],active=true;
 const state={get host(){return host},set host(x){host=clone(x)},get draft(){return draft},get visible(){return visible},get status(){return status},calls,get active(){return active},set active(v){active=v}};
 let override=null,loadOverride=null;
 const queue=makeTerrainSaveQueue({initial:host,rev:host.rev,
  current:()=>active,save:async(q,r)=>{calls.push([clone(q),r]);if(override)return override(q,r);return commit(q,r);},
  load:async()=>loadOverride?loadOverride():clone(host),apply:q=>{visible=clone(q);},canonical:()=>{},persist:v=>{draft=v?clone(v):null;return true;},status:(...v)=>status.push(v)});
 function commit(q,r){if(r!==host.rev)return{ok:false,status:409,body:clone(host)};host=full(clone(q.cells),r+1,clone(q.pieces),clone(q.paint));return{ok:true,rev:host.rev};}
 return {queue,state,commit,override:f=>override=f,loadOverride:f=>loadOverride=f};
}
test('dirty exit while earlier save is in-flight drains serially, never stale rev or lost later stroke',async()=>{
 const h=setup();let release;let first=true;h.override(async(q,r)=>{if(first){first=false;await new Promise(x=>release=x);}return h.commit(q,r);});
 h.queue.note(full({1:11,4:40}));const a=h.queue.flush();
 assert.equal(h.state.calls.length,1);h.queue.note(full({1:11,4:41,5:50}));
 const exit=h.queue.flush();assert.strictEqual(a,exit);assert.equal(h.state.calls.length,1);assert.deepEqual(h.state.draft.target.cells,{1:11,4:41,5:50});
 release();assert.equal(await exit,true);assert.deepEqual(h.state.calls.map(x=>x[1]),[1,2]);
 assert.deepEqual(h.state.host.cells,{1:11,4:41,5:50});assert.equal(h.state.draft,null);
});
test('offline request retains durable local draft; same tab reload replays only after canonical owner read',async()=>{
 const h=setup();h.override(async()=>({ok:false,error:'offline'}));h.queue.note(full({1:11,4:40}));assert.equal(await h.queue.flush(),false);
 const saved=h.state.draft;assert.ok(validTerrainDraft(saved));assert.deepEqual(saved.target.cells,{1:11,4:40});assert.deepEqual(h.state.host.cells,{1:10,4:40});
 const r=setup(h.state.host);assert.ok(!r.queue.restore(saved,{...h.state.host,owner:false}));assert.equal(r.state.visible,null);
 assert.ok(r.queue.restore(saved,h.state.host));assert.deepEqual(r.state.visible.cells,{1:11,4:40});
 assert.equal(await r.queue.flush(),true);assert.deepEqual(r.state.host.cells,{1:11,4:40});assert.equal(r.state.draft,null);
});
test('409 disjoint height, reset, paint, and pieces rebase without changing independent edit',async()=>{
 const h=setup(full({1:10,4:40},1,{'@a':{dx:1}},{1:1001}));
 h.queue.note(full({1:11},1,{'@a':{dx:1}},{1:1001,3:2003}));
 h.state.host=full({1:10,4:40,7:70},2,{'@a':{dx:2},'@b':{dy:1}},{1:1001,2:3002});
 assert.equal(await h.queue.flush(),true);assert.deepEqual(h.state.host.cells,{1:11,7:70});assert.deepEqual(h.state.host.paint,{1:1001,2:3002,3:2003});assert.deepEqual(h.state.host.pieces,{'@a':{dx:2},'@b':{dy:1}});
});
test('409 same-key conflicting change never overwrites; explicit keep-draft preserves unrelated remote edits',async()=>{
 const h=setup();h.queue.note(full({1:11,4:40}));h.state.host=full({1:99,4:40,7:70},2);
 assert.equal(await h.queue.flush(),false);assert.ok(h.queue.blocked);assert.deepEqual(h.state.host.cells,{1:99,4:40,7:70});
 assert.deepEqual(h.state.draft.target.cells,{1:11,4:40});assert.equal(await h.queue.flush(),false);
 assert.equal(h.state.calls.length,1);assert.equal(await h.queue.flush(true),true);assert.deepEqual(h.state.host.cells,{1:11,4:40,7:70});
});
test('lost success response reconciles canonical exact match without rewriting',async()=>{
 const h=setup();h.override(async(q,r)=>{h.commit(q,r);return{ok:false,error:'timeout'};});
 h.queue.note(full({1:11,4:40}));assert.equal(await h.queue.flush(),false);assert.equal(h.state.host.rev,2);
 const r=setup(h.state.host);assert.ok(r.queue.restore(h.state.draft,h.state.host));assert.equal(await r.queue.flush(),true);assert.equal(r.state.calls.length,0);assert.equal(r.state.host.rev,2);assert.equal(r.state.draft,null);
});
test('successful receipt without canonical readback stays pending; later same canonical recovery clears it',async()=>{
 const h=setup();h.loadOverride(()=>null);h.queue.note(full({1:11,4:40}));assert.equal(await h.queue.flush(),false);assert.ok(h.state.draft);
 h.loadOverride(null);assert.equal(await h.queue.flush(),true);assert.equal(h.state.host.rev,2);assert.equal(h.state.draft,null);
});
test('account switch while in-flight cannot apply receipt or retry under changed identity',async()=>{
 const h=setup();let release;h.override(async(q,r)=>{await new Promise(x=>release=x);return h.commit(q,r);});
 h.queue.note(full({1:11,4:40}));const pending=h.queue.flush();h.state.active=false;release();assert.equal(await pending,false);assert.ok(h.state.draft);assert.equal(h.state.visible,null);assert.equal(await h.queue.flush(),false);assert.equal(h.state.calls.length,1);
});
test('wire normalization matches clamped height and excludes admin world keys from client edits',()=>{
 const A=terrainSnapshot(full({1:5000,2:-5000,3:0},1,{'!env':{fog:1},'@a':{dx:0,dy:900},'+abcd':{t:1,x:2,y:3,z:4,ry:0,marker:1}},{1:1001,2:9001}));
 assert.deepEqual(A.cells,{1:3000,2:-3000});assert.deepEqual(A.paint,{1:1001});assert.deepEqual(A.pieces,{'@a':{dy:80},'+abcd':{t:1,x:2,y:3,z:4,ry:0}});
});
test('undo to original while request is in flight stays journaled across reload',async()=>{
 const h=setup();let release;h.override(async(q,r)=>{await new Promise(x=>release=x);h.commit(q,r);return{ok:false,error:'lost response'};});
 h.queue.note(full({1:11,4:40}));const p=h.queue.flush();
 h.queue.note(full({1:10,4:40}));assert.ok(h.state.draft?.flight);assert.equal(h.queue.dirty,true);
 const recovery=h.state.draft;release();await p;assert.deepEqual(h.state.host.cells,{1:11,4:40});
 const r=setup(h.state.host);assert.ok(r.queue.restore(recovery,h.state.host));assert.deepEqual(r.state.visible.cells,{1:10,4:40});assert.equal(await r.queue.flush(),true);assert.deepEqual(r.state.host.cells,{1:10,4:40});
});
test('unchanged canonical neutral/unknown and admin-owned records survive a height-only save verbatim',async()=>{
 const original=full({1:10},1,{'@neutral':{dx:0,dy:0,dz:0,ry:0},'!env':{fog:1},'@actual':{dy:3}},{2:1001});
 const h=setup(original);h.queue.note(full({1:11},1,{'@actual':{dy:3}},{2:1001}));assert.equal(await h.queue.flush(),true);
 assert.deepEqual(h.state.calls[0][0].pieces,original.pieces);assert.deepEqual(h.state.host.pieces,original.pieces);
});
test('storage refusal is disclosed and no draft is shown as confirmed',async()=>{
 const initial=full({1:10}),notes=[];const q=makeTerrainSaveQueue({initial,rev:1,save:async()=>({ok:false,error:'offline'}),load:async()=>null,apply:()=>{},canonical:()=>{},persist:()=>false,status:(...v)=>notes.push(v)});
 q.note(full({1:11}));assert.equal(notes.at(-1)[0],'storage');assert.equal(await q.flush(),false);assert.match(notes.at(-1)[1],/Local storage unavailable/);assert.ok(q.dirty);
});
