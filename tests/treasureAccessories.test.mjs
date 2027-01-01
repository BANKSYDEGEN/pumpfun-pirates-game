import test from 'node:test';
import assert from 'node:assert/strict';
import {ACCESSORY_ROWS,accessoryWire,accessoriesFromWire,createTreasureAccessoryStore,parseAccessoryState} from '../js/treasureAccessories.js';
import {FORGE_RECIPES,FORGE_INPUTS,readForgeState} from '../js/inventory/forgeRecipes.js';
import {retailAction} from '../supabase/functions/retail/retailEdge.mjs';
import {previewPiece} from '../js/privateerMixPreview.js';
const owner='dev:'+'a'.repeat(24),other='dev:'+'b'.repeat(24);
const reply=(scope=owner,ring='none',necklace='none',owned=ACCESSORY_ROWS.map(r=>r.id))=>({ok:true,enabled:true,protocol:'treasure_accessories_v1',scope,owned,equipped:{ring,necklace}});
test('treasure accessory identity, fixed owned-only slots, and optional legacy-compatible wire',async()=>{
 let identity=owner,server=reply(),promise=null,calls=[];
 const c=createTreasureAccessoryStore({request:async req=>{calls.push(req);if(promise)return promise;if(req.slot)server=reply(identity,req.slot==='ring'?req.item:server.equipped.ring,req.slot==='necklace'?req.item:server.equipped.necklace);return server;},capture:()=>{const i=identity;return()=>i===identity;}});
 assert.ok(await c.read());assert.equal(await c.select('ring','treasure_silver_ring'),true);assert.equal(await c.select('necklace','treasure_idol_pendant'),true);
 assert.deepEqual(c.current().equipped,{ring:'treasure_silver_ring',necklace:'treasure_idol_pendant'});assert.equal(calls[1].scope,owner);
 assert.equal(await c.select('ring','treasure_idol_pendant'),false);assert.equal(parseAccessoryState(reply(owner,'treasure_silver_ring','none',[])),null);
 let done;promise=new Promise(r=>done=r);const pending=c.read();identity=other;c.clear();done(reply(owner,'treasure_silver_ring'));assert.equal(await pending,null);assert.equal(c.current(),null);
 for(const ring of ['none','treasure_silver_ring','treasure_gem_ring'])for(const necklace of ['none','treasure_jewel_chain','treasure_idol_pendant']) assert.deepEqual(accessoriesFromWire(accessoryWire({ring,necklace})),{ring,necklace});
 for(const w of [undefined,'',12,'3a','012','__','12 '])assert.deepEqual(accessoriesFromWire(w),{ring:'none',necklace:'none'});
});
test('new forge can safely operate on legacy or expanded exact registry',()=>{
 const state=count=>({ok:true,owner:false,recipes:FORGE_RECIPES.slice(0,count),stock:Object.fromEntries(Object.keys(FORGE_INPUTS).map(k=>[k,1])),held:Object.fromEntries(FORGE_RECIPES.filter(r=>r.kind==='stock').map(r=>[r.output,0])),gear:Object.fromEntries(FORGE_RECIPES.filter(r=>r.kind==='gear').map(r=>[r.output,false]))});
 assert.equal(readForgeState(state(32)).recipeIds.length,32);assert.equal(readForgeState(state(36)).recipeIds.length,36);assert.equal(readForgeState(state(35)),null);
});
test('existing Retail adapter validates exact owned accessory scope, no forged profile',async()=>{
 const calls=[],db={rpc:async(name,args)=>{calls.push([name,args]);return name==='pvp_main'?{data:owner}:{data:{ok:true}};}};
 const c={db,sha256:async()=>('a'.repeat(64)),json:(status,data)=>({status,data})};
 const b={action:'treasure_accessory',dk:'x'.repeat(24),slot:'ring',item:'treasure_silver_ring',scope:owner,owner:true,profile:{gear:{trim:'fake'}}};
 assert.equal((await retailAction(c,b)).status,200);
 assert.deepEqual(calls.at(-1),['pvp_treasure_accessory',{p_raw:owner,p_expected:owner,p_slot:'ring',p_item:'treasure_silver_ring',p_login_hash:null}]);
 assert.equal((await retailAction(c,{...b,item:'treasure_idol_pendant'})).status,409);assert.equal((await retailAction(c,{...b,scope:other})).status,409);
});
test('128 native geometry permutations mount the exact jewelry pieces',()=>{
 const names=['root','spine','head','braid','tails','upperarmL','forearmL','upperarmR','forearmR','thighL','shinL','thighR','shinR'];let n=0;
 for(const female of [false,true])for(const low of [false,true])for(const side of ['L','R'])for(let cut=0;cut<4;cut++)for(const r of ACCESSORY_ROWS){
  const g=previewPiece(female,names,'suit',low,cut,'trim',r.piece,false,side);
  assert.ok(g.attributes.position.count&&g.index.count);assert.ok(g.index.array.every(i=>i>=0&&i<g.attributes.position.count));assert.ok(g.attributes.position.array.every(Number.isFinite));
  if(r.slot==='ring')for(let i=0;i<g.attributes.position.count;i++)assert.equal(g.attributes.skinIndex.getX(i),names.indexOf('forearm'+side));
  g.dispose();n++;
 }
 assert.equal(n,128);
});
