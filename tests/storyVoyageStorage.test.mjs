import test from 'node:test';
import assert from 'node:assert/strict';
import {createVoyageStorage, VOYAGE_SAVE_KEY, restoreVoyage, currentStep} from '../js/dock/chapters.js';
const OLD='pfp_story_v1';
const prior={v:1,ch:{done:['ch1_m1','ch1_m2'],cur:'ch1_m3',s:0,carry:false,drop:{x:45,z:2},flags:{prior:'yes'}},lq:{i:37},cave:{on:false,forged:5},retries:4};
const fixture=(seed)=>{
 const m=new Map(Object.entries(seed).map(([k,v])=>[k,JSON.stringify(v)])), writes=[];
 const store=()=>({getItem:k=>m.get(k)||null,setItem:(k,v)=>{writes.push(k);m.set(k,v);}});
 return {m,writes,store};
};
test('read-only legacy load maps cargo in memory, retains exact bytes, and does not persist passive startup changes',()=>{
 const f=fixture({[OLD]:prior}), save=createVoyageStorage(f.store), snapshot=save.read(), p=restoreVoyage(snapshot.ch);
 assert.equal(p.s,1);assert.equal(currentStep(p).s.type,'deliver');assert.deepEqual(p.drop,prior.ch.drop);
 assert.deepEqual(snapshot.lq,prior.lq);assert.deepEqual(snapshot.cave,prior.cave);
 assert.equal(save.write({...snapshot,ch:p},false),false);assert.deepEqual(f.writes,[]);
 assert.deepEqual(JSON.parse(f.m.get(OLD)),prior);
});
test('genuine voyage action writes the new key only; reload is idempotent; old client still loads exact rollback checkpoint',()=>{
 const f=fixture({[OLD]:prior}), save=createVoyageStorage(f.store), snapshot=save.read();
 const ch={...restoreVoyage(snapshot.ch),carry:true,drop:null};
 assert.equal(save.write({...snapshot,ch}),true);
 assert.deepEqual(f.writes,[VOYAGE_SAVE_KEY]);
 const next=createVoyageStorage(f.store), post=next.read();
 assert.equal(post.ch.s,1);assert.equal(restoreVoyage(post.ch).s,1);assert.ok(post.ch.carry);
 assert.ok(next.write({...post,greeted:true},false));assert.deepEqual(f.writes,[VOYAGE_SAVE_KEY,VOYAGE_SAVE_KEY]);
 assert.equal(f.m.get(OLD),JSON.stringify(prior));assert.equal(JSON.parse(f.m.get(OLD)).ch.s,0);
});
test('malformed new snapshots fall back without repairing legacy, storage errors do not write legacy',()=>{
 const f=fixture({[OLD]:prior,[VOYAGE_SAVE_KEY]:{v:1,ch:{s:99}}});
 assert.deepEqual(createVoyageStorage(f.store).read(),prior);
 const broken=createVoyageStorage(()=>{throw Error('Storage unavailable')});
 assert.equal(broken.read(),null);assert.equal(broken.write({ch:{}}),false);
});
test('a fresh profile does not create either storage row until a real action',()=>{
 const f=fixture({}), save=createVoyageStorage(f.store);
 assert.equal(save.read(),null);assert.equal(save.write({ch:{}},false),false);
 assert.equal(save.write({ch:{cur:'ch1_m1',s:0}}),true);
 assert.deepEqual(f.writes,[VOYAGE_SAVE_KEY]);assert.equal(f.m.has(OLD),false);
});
test('older board and idol progress are retained when a legacy snapshot has no chapter object',()=>{
 const early={v:1,greeted:true,lq:{i:7},cave:{on:false,forged:2}};
 const f=fixture({[OLD]:early}), save=createVoyageStorage(f.store);
 assert.deepEqual(save.read(),early);
 assert.equal(save.write(early,false),false);
 assert.equal(f.m.get(OLD),JSON.stringify(early));
});
