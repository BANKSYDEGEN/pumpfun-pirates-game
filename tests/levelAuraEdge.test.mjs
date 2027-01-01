import test from 'node:test';
import assert from 'node:assert/strict';
import {levelAuraAction,levelAuraPeerProjection} from '../supabase/functions/pvp/nftAura.ts';
const dk='d'.repeat(32),key='x'.repeat(43),acct='c'.repeat(43),wallet='A'.repeat(32),raw='dev:'+'a'.repeat(24);
const json=(status,data)=>({status,data});
test('new action refuses old progression, canonical identities and keys only, arbitrary level cannot grant',async()=>{
 let who={raw,pid:raw,wallet:null},calls=[];
 const c={whoAmI:async()=>who,sha256:async v=>'hash-'+v,json,db:{rpc:async(name,args)=>{calls.push([name,args]);return name==='pvp_rl_hit'?{data:true}:{data:{ok:true,through:100,selection:args.p_set||0}}}}};
 assert.equal((await levelAuraAction(c,{dk},false)).status,503);assert.equal(calls.length,0);
 assert.equal((await levelAuraAction(c,{dk,selection:51},true)).status,400);assert.equal(calls.length,0);
 assert.equal((await levelAuraAction(c,{dk,selection:50,level:99999,owner:true},true)).status,200);
 assert.deepEqual(calls.at(-1),['pvp_level_aura_pref_v1',{p_raw:raw,p_pid:raw,p_proof:null,p_set:50}]);
 who={raw,pid:'dev:'+'b'.repeat(24),wallet:null};
 await levelAuraAction(c,{dk,acct,selection:100},true);assert.equal(calls.at(-1)[1].p_proof,'hash-'+acct);assert.equal(calls.at(-1)[1].p_pid,who.pid);
 assert.equal((await levelAuraAction(c,{dk,token:key},true)).status,401); // failed wallet must not downgrade to device
 who={raw:'wallet:'+wallet,pid:'wallet:'+wallet,wallet};
 await levelAuraAction(c,{token:key},true);assert.deepEqual(calls.at(-1)[1],{p_raw:who.raw,p_pid:who.pid,p_proof:'hash-'+key,p_set:null});
 assert.equal((await levelAuraAction(c,{token:key,dk},true)).status,401);
});
test('peer projection accepts exact SQL result, not caller claims; older Edge response receives no new fields when disabled',async()=>{
 const who={raw,pid:raw,wallet:null},ids=['peer0001','peer0002','peer0003'];
 let call;
 const c={whoAmI:async()=>who,sha256:async v=>'hash-'+v,json,db:{rpc:async(n,args)=>{call=[n,args];return {data:{peer0001:{milestone:50,explicit:true,ttl:45000},peer0002:{milestone:51,explicit:true,ttl:45000},peer0003:{milestone:100,explicit:true,ttl:1},fake:{milestone:200,explicit:true,ttl:45000}}};}}};
 assert.equal(await levelAuraPeerProjection(c,{dk},who,'self0001',ids,false),undefined);
 const r=await levelAuraPeerProjection(c,{dk,acct,owner:true,level:99999},who,'self0001',ids,true);
 assert.deepEqual(r,{peer0001:{milestone:50,explicit:true,ttl:45000}});
 assert.deepEqual(call,['pvp_level_aura_peers_v1',{p_raw:raw,p_pid:raw,p_proof:'hash-'+acct,p_net:'self0001',p_peers:ids,p_show:true}]);
});
