import test from 'node:test';
import assert from 'node:assert/strict';
import {TREASURE_EXACT_RECIPES} from '../js/inventory/treasureExactRecipes.js';
import {FORGE_RECIPES,FORGE_INPUTS,readForgeState,forgeRecipe,validForgeReceipt} from '../js/inventory/forgeRecipes.js';
import {createForgeController} from '../js/inventory/forgeController.js';
import {forgePrompt,EMBER_FORGE,atForge} from '../js/inventory/forgePosition.js';
import {capeBoxes,capeEmber} from '../js/island/areas/capeEmber.js';
import {retailAction} from '../supabase/functions/retail/retailEdge.mjs';
import {readFileSync} from 'node:fs';
const scope='a'.repeat(64),req='10000000-0000-4000-8000-000000000001';
const state=()=>({ok:true,recipes:FORGE_RECIPES,owner:false,stock:Object.fromEntries(Object.keys(FORGE_INPUTS).map(k=>[k,30])),held:Object.fromEntries(FORGE_RECIPES.filter(r=>r.kind==='stock').map(r=>[r.output,0])),gear:Object.fromEntries(FORGE_RECIPES.filter(r=>r.kind==='gear').map(r=>[r.output,false]))});
function memory(){const m=new Map();return {get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
const receipt=p=>{const r=forgeRecipe(p.recipe);return {ok:true,...p,input:r.input,spent:r.cost*p.batches,output:r.output,qty:r.qty*p.batches,kind:r.kind,retry:false};};
test('exact server recipe contract including treasure and real bag/gear keys',()=>{
 const sql=readFileSync(new URL('../supabase/migrations/20270101034426_cape_ember_forge_v1441_receipts.sql',import.meta.url),'utf8');
 const rows=[...sql.matchAll(/\('([a-z_]+)','((?:isl|val):[a-z_]+)',(\d+),'((?:gear|val):[a-z_:0-9]+)',(\d+),'(stock|gear)'\)/g)].map(x=>({id:x[1],input:x[2],cost:+x[3],output:x[4],qty:+x[5],kind:x[6]}));
 const legacy=FORGE_RECIPES.slice(0,-TREASURE_EXACT_RECIPES.length);
 assert.equal(rows.length,legacy.length);assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
 assert.deepEqual(rows,legacy.map(({id,input,cost,output,qty,kind})=>({id,input,cost,output,qty,kind})));
 const old=state();old.recipes=legacy;assert.equal(readForgeState(old).recipeIds.length,legacy.length);
 assert.ok(readForgeState(state()));const bad=state();bad.recipes=bad.recipes.slice(1);assert.equal(readForgeState(bad),null);
 assert.equal(validForgeReceipt({...receipt({recipe:'iron_parts',batches:1,requestId:req}),qty:50},{recipe:'iron_parts',batches:1,requestId:req}),false);
});
test('timeout keeps journal, reload replays the same ID, no duplicate craft while pending',async()=>{
 const backing=memory();let calls=[],timeout=true,reached=true,updates=0;
 const options={scope:async()=>scope,reach:()=>reached,load:async()=>state(),order:async p=>{calls.push(p);return timeout?null:receipt(p);},update:()=>updates++,store:backing,uuid:()=>req};
 let c=createForgeController(options);await c.refresh();assert.equal((await c.craft('iron_parts',2)).status,'receipt_unknown');
 assert.equal((await c.craft('gold_hook',1)).status,'recover_pending');
 c=createForgeController(options);await c.refresh();assert.equal(c.view().pending.requestId,req);
 reached=false;assert.equal((await c.recover()).status,'move_to_forge');
 assert.equal(calls.length,1);reached=true;timeout=false;assert.equal((await c.recover()).status,'finished');assert.deepEqual(calls[0],calls[1]);assert.equal(updates,1);assert.equal(c.view().pending,null);
});
test('already owned, full output, identity and no persistence refuse locally or by receipt',async()=>{
 const s=state();s.gear['gear:hook:hook_gold']=true;let currentScope=scope,calls=0;const store=memory();
 const c=createForgeController({scope:async()=>currentScope,reach:()=>true,load:async()=>s,order:async p=>{calls++;return {ok:false,terminal:true,why:'inventory_full',requestId:p.requestId};},store,uuid:()=>req});
 await c.refresh();assert.equal((await c.craft('gold_hook',1)).status,'already_owned');assert.equal(calls,0);
 assert.equal((await c.craft('iron_parts',1)).status,'inventory_full');assert.equal(c.view().pending,null);
 currentScope='b'.repeat(64);assert.equal((await c.craft('iron_parts',1)).status,'identity_changed');assert.equal(calls,1);
 const b=createForgeController({scope:async()=>scope,reach:()=>true,load:async()=>s,order:async()=>{throw Error('unexpected');},store:{...memory(),setItem(){throw Error('blocked');}},uuid:()=>req});
 await b.refresh();assert.equal((await b.craft('iron_parts',1)).status,'storage_unavailable');
});
test('crafting follows the anvil and only the blacksmith sign faces the path',()=>{
 const q=forgePrompt({site:{id:'cape_ember',x:132,z:516,y:6.94},active:true,toHarbor:(x,z)=>[x,z]});
 assert.equal(q.id,'cape_ember_blacksmith');assert.equal(q.x,129.33);assert.equal(q.z,518.34);assert.ok(atForge({x:q.x,y:6.94,z:q.z},q));assert.ok(!atForge({x:132,y:6.94,z:517.85},q));
 const box=capeBoxes.find(b=>b[0]===EMBER_FORGE.benchX);assert.deepEqual(box.slice(0,4),[EMBER_FORGE.benchX,EMBER_FORGE.benchZ,EMBER_FORGE.w,EMBER_FORGE.d]);assert.equal(box[6],1.11);
 assert.ok(capeBoxes.some(([x,z,w,d,,,h])=>x===0&&z< -3&&w>3&&d>2&&h>5));
 assert.ok(q.z-516>box[1]+box[3]/2+.5);assert.ok(!atForge({x:q.x,y:11,z:q.z},q));
 for(const variant of [{},{low:true},{far:true}]){
   const signs=[],P=new Proxy({}, {get(_,k){return (...a)=>{if(k==='sign')signs.push(a);};}});
   capeEmber(P,variant);
   assert.deepEqual(signs.filter(a=>a[1]<6.5).map(a=>a[0]),['BLACKSMITH']);
   assert.ok(!signs.some(a=>/ember/i.test(a[0])));
 }
});
test('edge only forwards server recipe identifier and bounded batch, not caller currency/item',async()=>{
 const rpc=[];const db={rpc:async(name,args)=>{rpc.push([name,args]);return name==='pvp_main'?{data:'dev:'+'a'.repeat(24)}:{data:{ok:true}};}};
 const c={db,sha256:async()=>scope,json:(status,data)=>({status,data})};
 const b={dk:'x'.repeat(24),action:'forge_craft',recipe:'iron_parts',batches:2,requestId:req,output:'arbitrary',gold:1};
 assert.equal((await retailAction(c,b)).status,200);
 assert.equal(rpc[1][0],'pfp_forge_craft_v1');assert.deepEqual(rpc[1][1],{p_raw:'dev:'+'a'.repeat(24),p_pid:'dev:'+'a'.repeat(24),p_proof:null,p_req:req,p_recipe:'iron_parts',p_batches:2});
 assert.equal((await retailAction(c,{...b,batches:100})).status,400);assert.equal((await retailAction(c,{...b,dk:'no'})).status,401);
});
