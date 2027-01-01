import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMOR_MAX,RUM_ARMOR,FOOD_HP,armorOf,rumArmor,drinkRum,damageCaptain,healFood,createFoodUse } from '../js/inventory/foodUse.js';
import { createVoyageHud } from '../js/hudDeclutter.js';
import { retailAction } from '../supabase/functions/retail/retailEdge.mjs';
import { readFileSync } from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const req='10000000-0000-4000-8000-000000000001',rum='isl:cottage_spiced_rum';
test('rum gives 25/40 ablative armor at full or wounded HP, cap 50; fish heals HP only',()=>{
 const st={hp:40,armor:0,down:0};assert.equal(drinkRum(st,25),25);assert.equal(st.hp,40);
 assert.equal(drinkRum(st,40),25);assert.equal(st.armor,ARMOR_MAX);assert.equal(drinkRum(st,25),0);
 assert.equal(healFood(st,100,15),15);assert.equal(st.armor,50);assert.equal(st.hp,55);
 assert.equal(drinkRum({hp:0},40),0);assert.equal(drinkRum({hp:100,down:1},40),0);
 assert.equal(drinkRum({hp:100},999),0);assert.equal(rumArmor('val:musket_parts'),0);
});
test('ordinary damage eats armor first, spills into HP; drowning and event damage bypass armor; death clears it',()=>{
 const st={hp:50,armor:25};assert.deepEqual(damageCaptain(st,10),{hpLost:0,armorSpent:10});assert.equal(st.hp,50);assert.equal(st.armor,15);
 assert.deepEqual(damageCaptain(st,20),{hpLost:5,armorSpent:15});assert.equal(st.hp,45);assert.equal(st.armor,0);
 drinkRum(st,40);assert.deepEqual(damageCaptain(st,15,{shield:false}),{hpLost:15,armorSpent:0});assert.equal(st.armor,40);assert.equal(st.hp,30);
 assert.deepEqual(damageCaptain(st,30,{shield:false}),{hpLost:30,armorSpent:0});assert.equal(st.hp,0);assert.equal(st.armor,0);
 assert.deepEqual(damageCaptain(st,1),{hpLost:0,armorSpent:0});
});
test('trusted rum receipt cannot masquerade as HP; one retry ID, one application, no second debit',async()=>{
 let current=true, calls=[],state={hp:100,armor:0},valid=false;
 const f=createFoodUse({capture:()=>({same:()=>current,canEat:key=>rumArmor(key)&&armorOf(state)<ARMOR_MAX,apply:(amt,key)=>drinkRum(state,amt)}),
  call:async b=>{calls.push(b);return valid?{ok:true,item:b.item,requestId:b.requestId,effect:'armor',armor:25}:{ok:true,item:b.item,requestId:b.requestId,hp:25};},uuid:()=>req});
 assert.equal((await f.use(rum)).ok,false);assert.equal(state.armor,0);assert.equal(f.pending(),rum);
 assert.equal((await f.use('fish:minnow')).ok,false);
 valid=true;assert.deepEqual(await f.use(),{ok:true,armored:25});assert.deepEqual(calls[0],calls[1]);assert.equal(state.hp,100);assert.equal(state.armor,25);assert.equal(f.pending(),null);
});
test('rum receipt after death/identity switch does not apply; at full shield no request',async()=>{
 let current=true,calls=0,state={hp:100,armor:50};
 const f=createFoodUse({capture:()=>({same:()=>current,canEat:key=>rumArmor(key)&&armorOf(state)<ARMOR_MAX,apply:n=>drinkRum(state,n)}),
  call:async b=>{calls++;current=false;return {ok:true,...b,effect:'armor',armor:25}},uuid:()=>req});
 assert.equal((await f.use(rum)).ok,false);assert.equal(calls,0);
 state.armor=0;assert.equal((await f.use(rum)).ok,false);assert.equal(calls,1);assert.equal(state.armor,0);
});
test('rum allowlist matches the exact existing SKUs in Edge and SQL, no arbitrary inventory use',async()=>{
 const sql=read('supabase/migrations/20270101034424_rum_armor_v1441_receipts.sql'), m=Object.fromEntries([...sql.matchAll(/when '([^']+)' then (\d+)/g)].map(x=>[x[1],+x[2]]));
 assert.deepEqual(m,{...FOOD_HP,...RUM_ARMOR});
 const rpc=[], db={rpc:async(name,args)=>{rpc.push({name,args});return name==='pvp_main'?{data:'dev:'+'a'.repeat(24)}:{data:{ok:true,requestId:req,item:args.p_item,effect:'armor',armor:rumArmor(args.p_item)}}}};
 const c={db,sha256:async()=> 'a'.repeat(64),json:(status,data)=>({status,data})};
 const b={dk:'x'.repeat(24),action:'eat',requestId:req};
 for(const item of Object.keys(RUM_ARMOR)){assert.equal((await retailAction(c,{...b,item})).status,200);assert.equal(rpc.at(-1).name,'pfp_food_eat_v1');}
 assert.equal((await retailAction(c,{...b,item:'isl:invalid_rum'})).status,400);
 assert.equal((await retailAction(c,{...b,item:rum,dk:'bad'})).status,401);
});
test('all 3 meters paint independently with accessible values and hide outside harbor',()=>{
 const nodes=new Map(),get=id=>{
  if(!nodes.has(id))nodes.set(id,{style:{},dataset:{},hidden:true,attrs:{},parentElement:{dataset:{}},classList:{toggle(){}},querySelector:sel=>get(id+sel),setAttribute(k,v){this.attrs[k]=v}});
  return nodes.get(id);
 };
 const h=createVoyageHud(get);h.health(320,400,false,true);
 h.captainVitals({hp:62,maxHp:100,armor:25,maxArmor:50,armorActive:true});
 assert.equal(get('vital').textContent,'Hull 320/400');assert.equal(get('captain-hp-text').textContent,'HP 62/100');assert.equal(get('captain-armor-text').textContent,'Armor 25/50');
 assert.equal(get('captain-hp').style.width,'62%');assert.equal(get('captain-armor').style.width,'50%');assert.equal(get('captain-vitals').hidden,false);
 assert.match(get('captain').attrs['aria-label'],/Hull 320\/400.*Captain HP 62\/100.*Armor 25\/50/);
 h.captainVitals({hp:62,maxHp:100,armor:25,maxArmor:50,armorActive:false});
 assert.equal(get('captain-armor-text').textContent,'Armor 25/50 · off');assert.equal(get('captain-vitals').dataset.armorPaused,'true');
 h.captainVitals(null);assert.equal(get('captain-vitals').hidden,true);assert.doesNotMatch(get('captain').attrs['aria-label'],/Armor/);
 for(const id of ['player-hp','captain-vitals','captain-hp','captain-armor'])assert.equal(read('index.html').split('id="'+id+'"').length,2);
});
test('actual damage paths include shielded peer/patrol/shark, drowning bypass and competitive guard; boarding retains armor',()=>{
 const battle=read('js/onfoot/battle.js'),dock=read('js/dock/index.js'),ui=read('js/inventory/ui.js');
 assert.match(battle,/damageCaptain\(me,n,\{shield:shield&&rumAllowed\(\)\}\)/);
 assert.match(battle,/takeDrowningHit[\s\S]{0,250}applyFootDamage\(n,false\)/);
 assert.match(battle,/takeSharkHit[\s\S]{0,400}applyFootDamage\(n\)/);
 assert.match(battle,/takePatrolHit[\s\S]{0,450}damageCaptain\(me,n,\{shield:rumAllowed\(\)\}\)/);
 assert.match(battle,/rumAllowed\(\)[\s\S]{0,400}captureFlag\?\.\(\)\?\.mine/);
 assert.match(battle,/if\(resetHp\|\|me.hp<=0\)\{me.hp = ARENA.hp;me.armor=0;\}/);
 assert.match(dock,/rumArmor\(key\)\?drinkRum\(battle.me,amount\):healFood/);
 assert.match(ui,/DRINK · \+/);
 assert.match(battle,/r.lastDown = ba\[6\]; r.hpShown = ba\[1\]/);assert.doesNotMatch(battle,/hpShown = Math.max\(0,\s*\(.*hpShown.*\) - /);
});
