import test from 'node:test';
import assert from 'node:assert/strict';
import {chestSupplement,appendChestSupplement} from '../js/retailReceipt.js';
import {retailAction} from '../supabase/functions/retail/retailEdge.mjs';
const ref='a'.repeat(8)+'-aaaa-aaaa-aaaa-'+'a'.repeat(12),kind='map',items=[{item:'val:ship_oak',qty:4}];
test('only matching bounded actual chest receipt can extend primary loot',()=>{
 const r={ok:true,kind,ref,items};
 assert.deepEqual(chestSupplement(kind,ref,r),items);
 for(const bad of [{...r,ref:'bogus'},{...r,items:[{item:'val:ship_fake',qty:1}]},{...r,items:[{item:'val:ship_oak',qty:7}]},{...r,items:[...items,...items]},{...r,items:[{item:'val:musket_parts',qty:1}]}])assert.deepEqual(chestSupplement(kind,ref,bad),[]);
 const base={ok:true,items:[{item:'val:ruby',qty:1},{item:'val:musket_parts',qty:2}]};
 assert.deepEqual(appendChestSupplement(base,items).items,[...base.items,...items]);
 assert.deepEqual(appendChestSupplement(appendChestSupplement(base,items),items).items,[...base.items,...items]);
});
test('read receipt uses canonical caller only, cannot supply user or award amount',async()=>{
 const calls=[],ctx={sha256:async()=> 'a'.repeat(64),json:(status,body)=>({status,...body}),db:{rpc:async(name,args)=>{calls.push({name,args});return {data:name==='pvp_main'?'dev:'+'b'.repeat(24):{ok:true,kind,ref,items}}}}};
 const r=await retailAction(ctx,{action:'chest',dk:'a'.repeat(32),kind,ref,player:'victim',qty:999});
 assert.equal(r.status,200);assert.equal(calls[1].name,'pfp_retail_chest_receipt_v1');
 assert.deepEqual(calls[1].args,{p_raw:'dev:'+'a'.repeat(24),p_pid:'dev:'+'b'.repeat(24),p_proof:null,p_kind:kind,p_ref:ref});
 assert.equal((await retailAction(ctx,{action:'chest',dk:'a'.repeat(32),kind:'grant',ref})).status,400);
});
