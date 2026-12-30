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
 const initial=full({1:10},7,{'!env':{fog:1},'@a':{dx:1}},{1:1001}),notes=[],calls=[];
 let active=true,release,writes=0,loads=0,applies=0,canonical=0;
 const q=makeTerrainSaveQueue({initial,rev:7,current:()=>active,save:async(row,rev)=>{calls.push([clone(row),rev]);await new Promise(r=>release=r);return{ok:false,error:'offline'};},load:async()=>{loads++;return null;},apply:()=>applies++,canonical:()=>canonical++,persist:()=>{writes++;return false;},status:(...v)=>notes.push(v)});
 assert.equal(q.exportUnsaved(),null);
 q.note(full({1:11},7,{'@a':{dx:2},'!env':{fog:0}},{1:1002}));
 assert.equal(notes.at(-1)[0],'storage');assert.equal(q.canExportUnsaved,true);
 assert.equal(q.exportUnsaved().rev,7);
 const pending=q.flush();
 q.note(full({1:12,2:4},7,{'@a':{dx:3},'+abcd':{t:2,x:3,y:4,z:5,ry:0},'!env':{fog:0}},{1:1003,2:2004}));
 const before=[writes,loads,applies,canonical,calls.length,notes.length];
 const archive=q.exportUnsaved();
 assert.deepEqual(archive,{format:'pfp-terrain-current-unsaved-v1',confirmed:false,rev:7,
   base:{cells:{1:10},pieces:{'@a':{dx:1}},paint:{1:1001}},
   target:{cells:{1:12,2:4},pieces:{'@a':{dx:3},'+abcd':{t:2,x:3,y:4,z:5,ry:0}},paint:{1:1003,2:2004}},
   flight:{rev:7,sent:{cells:{1:11},pieces:{'@a':{dx:2}},paint:{1:1002}}}});
 assert.equal(validTerrainDraft(archive),false);
 archive.target.pieces['@a'].dx=123;archive.base.cells[1]=99;archive.flight.sent.paint[1]=999;
 assert.equal(q.exportUnsaved().target.pieces['@a'].dx,3);
 assert.equal(q.exportUnsaved().base.cells[1],10);assert.equal(q.exportUnsaved().flight.sent.paint[1],1002);
 assert.deepEqual([writes,loads,applies,canonical,calls.length,notes.length],before);
 assert.equal(q.dirty,true);assert.equal(q.saving,true);assert.equal(q.rev,7);
 active=false;assert.equal(q.canExportUnsaved,false);assert.equal(q.exportUnsaved(),null);
 assert.deepEqual([writes,loads,applies,canonical,calls.length,notes.length],before);
 active=true;release();assert.equal(await pending,false);
 assert.match(notes.at(-1)[1],/Local storage unavailable/);assert.ok(q.dirty);
 assert.equal(q.exportUnsaved().target.cells[1],12);assert.deepEqual(calls[0][0].pieces['!env'],{fog:1});
});
