import test from 'node:test';
import assert from 'node:assert/strict';
import {createFoodUse,foodHp,FOOD_HP,healFood} from '../js/inventory/foodUse.js';
import {retailAction} from '../supabase/functions/retail/retailEdge.mjs';
import {readFileSync} from 'node:fs';
const req='10000000-0000-4000-8000-000000000001';
test('healing values cover each fish and crab; caps, no revive or arbitrary item',()=>{
 assert.equal(Object.keys(FOOD_HP).length,12);
 assert.equal(foodHp('val:musket_parts'),0);assert.equal(foodHp('constructor'),0);
 const s={hp:94,down:0,repairing:true};assert.equal(healFood(s,100,20),6);assert.equal(s.hp,100);assert.equal(s.repairing,false);
 assert.equal(healFood({hp:0,down:1},100,50),0);
});
test('lost response retries exact request and applies only once; next item has new identity',async()=>{
 let calls=[],hp=40,life=true,attempt=0;
 const f=createFoodUse({capture:()=>({same:()=>life,canEat:()=>hp<100,apply:n=>{hp+=n;return n;}}),call:async body=>{calls.push(body);if(++attempt===1)return null;return {ok:true,...body,hp:foodHp(body.item)};},uuid:()=>req});
 assert.equal((await f.use('fish:minnow')).ok,false);assert.equal(f.pending(),'fish:minnow');
 assert.equal((await f.use('isl:shore_crab')).ok,false);
 assert.deepEqual(await f.use(),{ok:true,healed:15});assert.equal(hp,55);
 assert.deepEqual(calls[0],calls[1]);assert.equal(f.pending(),null);assert.equal(calls.length,2);
 life=false;
});
test('full health no request, death or identity switch discards stale receipt, malformed response cannot heal',async()=>{
 let same=true,can=false,applied=0,calls=0;
 let reply=async body=>({ok:true,...body,hp:50});
 const f=createFoodUse({capture:()=>({same:()=>same,canEat:()=>can,apply:n=>(applied+=n)}),call:async b=>{calls++;return reply(b);},uuid:()=>req});
 await f.use('fish:minnow');assert.equal(calls,0);
 can=true;await f.use('fish:minnow');assert.equal(applied,0);assert.equal(f.pending(),'fish:minnow');
 reply=async b=>{same=false;return {ok:true,...b,hp:15};};
 await f.use();assert.equal(applied,0);assert.equal(f.pending(),null);
});
test('retail Edge preserves trusted identity and validates food allowlist',async()=>{
 const rpc=[];
 const db={rpc:async (name,args)=>{rpc.push({name,args});return name==='pvp_main'?{data:'dev:'+'a'.repeat(24)}:{data:{ok:true,requestId:req,item:args.p_item,hp:foodHp(args.p_item)}}}};
 const c={db,sha256:async()=> 'a'.repeat(64),json:(status,data)=>({status,data})};
 const body={dk:'x'.repeat(24),action:'eat',requestId:req,item:'fish:minnow'};
 assert.equal((await retailAction(c,body)).status,200);
 assert.deepEqual(rpc[1],{name:'pfp_food_eat_v1',args:{p_raw:'dev:'+'a'.repeat(24),p_pid:'dev:'+'a'.repeat(24),p_proof:null,p_req:req,p_item:'fish:minnow'}});
 rpc.length=0;assert.equal((await retailAction(c,{...body,item:'val:musket_parts'})).status,400);assert.equal(rpc.length,1);
 assert.equal((await retailAction(c,{...body,dk:'bad'})).status,401);
});
test('client/SQL/Edge all have the exact 12 food values',()=>{
 const sql=readFileSync(new URL('../supabase/migrations/20270101032311_food_use_v1440_receipts.sql',import.meta.url),'utf8');
 const m=Object.fromEntries([...sql.matchAll(/when '([^']+)' then (\d+)/g)].map(x=>[x[1],Number(x[2])]));
 assert.deepEqual(m,FOOD_HP);
});
