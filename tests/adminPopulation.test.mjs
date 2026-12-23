import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {applyPopulationWorld,populationEnabled,POPULATION} from '../js/worldPopulation.js';
import {mergeWorld,isWorldId,worldOf} from '../supabase/functions/pvp/adminWorld.ts';
const land=POPULATION.land.key, ships=POPULATION.ships.key, residents=POPULATION.residents.key;
test('population flags are strict booleans, default on and independently merge',()=>{
  assert.ok([land,ships,residents].every(isWorldId));
  const a=mergeWorld({'!env':{storm:null},foo:{x:1}}, {[land]:{enabled:false}});
  const b=mergeWorld(a.pieces,{[ships]:{enabled:false}});
  const c=mergeWorld(b.pieces,{[land]:{enabled:true}});
  assert.deepEqual(c.pieces,{foo:{x:1},'!env':{storm:null},[land]:{enabled:true},[ships]:{enabled:false}});
  for(const invalid of ['off',false,{enabled:'false'},{enabled:false,extra:1},[]])assert.match(mergeWorld({}, {[land]:invalid}).error,/bad record/);
  assert.match(mergeWorld({}, {'!pop_fishing':{enabled:false}}).error,/bad id/);
  applyPopulationWorld(worldOf(b.pieces));
  assert.deepEqual(['land','ships','residents'].map(populationEnabled),[false,false,true]);
  applyPopulationWorld(worldOf(c.pieces));assert.deepEqual(['land','ships','residents'].map(populationEnabled),[true,false,true]);
  applyPopulationWorld({});assert.ok(['land','ships','residents'].every(populationEnabled));
});
test('owner-write remains authenticated, both land reward handlers consult policy, and naval toggle never retires boss',()=>{
 const get=r=>readFileSync(new URL(r,import.meta.url),'utf8'),admin=get('../supabase/functions/pvp/admin.ts'),sql=get('../supabase/migrations/20261223042000_pilly_population_transaction_guard.sql'),pvp=get('../js/pvp.js'),dock=get('../js/dock/index.js');
 assert.match(admin,/OWNER_ACTIONS\.includes\(action\) && !who\?\.owner/);
 assert.match(admin,/OWNER_ACTIONS = \[[^\]]*"admin_world_put"/);
 assert.equal(sql.match(/pvp_isl_replay[\s\S]+?if not public\.pvp_patrol_population_enabled\(\)/g).length,2);
 assert.match(pvp,/if\(b.harborBoss\)continue;dropShip\(b\);bots.delete\(id\);/);
 assert.match(pvp,/if\(!bossF&&!populationEnabled\('ships'\)\)continue;/);
 assert.match(dock,/!deckWalk && !hidden\(\) && populationEnabled\('residents'\)/);
});
test('actual Edge owner write persists; forged non-owner fields never touch storage; readers see the setting',async()=>{
 const {adminAction}=await import('../supabase/functions/pvp/admin.ts');
 let stored={pieces:{},updated_at:'2026-12-22T00:00:00.000Z'}, writes=0;
 const db={from(table){assert.equal(table,'pvp_terrain');return {select:()=>({eq:()=>({maybeSingle:async()=>({data:stored})})}),update(next){return {eq:()=>({eq:()=>({select:async()=>{writes++;stored=next;return{data:[{id:'island'}]};}})})};}};}};
 const json=(status,body)=>Response.json(body,{status});
 const run=(owner,action,body)=>adminAction({db,json,now:()=>Date.parse('2026-12-22T00:01:00.000Z'),whoAmI:async()=>({owner,pid:'dev:fixture',wallet:null,raw:'dev:fixture'})},action,body);
 const {status}=await run(false,'admin_world_put',{owner:true,set:{[land]:{enabled:false}}});
 assert.equal(status,403);assert.equal(writes,0);
 const off=await run(true,'admin_world_put',{set:{[land]:{enabled:false}}});
 assert.equal(off.status,200);assert.equal(writes,1);
 const published=await (await run(false,'admin_world_get',{})).json();
 assert.equal(published.populationV1,true);assert.deepEqual(published.world,{[land]:{enabled:false}});
});
test('actual Edge preserves SQL denial and committed replay; does not mirror or award XP on replay',async()=>{
 // Deno npm: dependencies are unrelated to these dispatch branches; the
 // fixture injects whoAmI and must never exercise cryptographic operations.
 const hooks=registerHooks({resolve(specifier,context,next){
  if(['npm:tweetnacl@1.0.3','npm:bs58@6.0.0'].includes(specifier)){
   return {url:'data:text/javascript,export default new Proxy({},{get(){throw Error("unused authentication dependency")} });',shortCircuit:true};
  }
  return next(specifier,context);
 }});
 let islandAction;try{({islandAction}=await import('../supabase/functions/pvp/island.ts'));}finally{hooks.deregister();}
 const base={spawn:0,x:1096,z:-94,net_id:'aaaaaa',reqId:'fixture_req01'}, hit={...base,encounter:'a1111111-1111-4111-8111-111111111111',enemyX:1097,enemyZ:-94,weapon:'sword',damage:19};
 let rpcs=0, xp=0, mirrors=0;
 const run=(result,action,body,who={pid:'dev:test',raw:'dev:test'})=>islandAction({whoAmI:async()=>who,json:(status,b)=>Response.json(b,{status}),xpEnabled:true,acctBump:async()=>{mirrors++;},db:{rpc:async fn=>{if(fn.startsWith('pvp_patrol_op')){rpcs++;return {data:result};}xp++;throw Error('unexpected mutation');}}},action,body);
 for(const [action,body]of [['isl_patrol_start',base],['isl_patrol_hit',hit],['isl_patrol_v2_start',{...base,patrol_layout:2}],['isl_patrol_v2_hit',{...hit,patrol_layout:2}]]){
  const before=rpcs;
  const guest=await run({},action,body,null);assert.equal(guest.status,401);assert.equal(rpcs,before);
  const off=await run({ok:false,why:'patrols disabled'},action,body);assert.equal(off.status,200);assert.equal((await off.json()).error,'patrols disabled');assert.equal(rpcs,before+1);
 }
 const receipt={ok:true,retry:true,delta:50,gold:150,dead:true,receipt:hit.encounter};
 for(const [action,body] of [['isl_patrol_hit',hit],['isl_patrol_v2_hit',{...hit,patrol_layout:2}]]){
  const r=await run(receipt,action,body);assert.deepEqual(await r.json(),{...receipt,owner:false});
 }
 assert.equal(rpcs,6);assert.equal(xp,0);assert.equal(mirrors,0);
});
