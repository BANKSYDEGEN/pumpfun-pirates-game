import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {applyPopulationWorld,setLocalMarineDensity,marineDensityForHarbor,localMarineDensity,populationDensity,populationBudget,POP_DENSITY} from '../js/worldPopulation.js';
import {mergeWorld,isWorldId,worldOf,cleanWorld,saveTerrainAtomically} from '../supabase/functions/pvp/adminWorld.ts';
const marine=POP_DENSITY.marine.key, land=POP_DENSITY.land.key;
test('strict shared marine setting, existing world flags and terrain data preserved; invalid shapes refused',()=>{
 assert.equal(marine,'!pop_density_marine');assert(isWorldId(marine));
 const old={foo:{x:2},'!hud_minimap':{enabled:false},[land]:{percent:75}};
 for(const p of [50,75,100,125,150]){
  const m=mergeWorld(old,{[marine]:{percent:p}});
  assert.deepEqual(m.pieces,{...old,[marine]:{percent:p}});
  assert.deepEqual(worldOf(m.pieces)[marine],{percent:p});
 }
 for(const invalid of [{percent:49},{percent:151},{percent:100.1},{percent:'100'},{percent:100,extra:true},{enabled:true},true,[]]){
  assert.equal(cleanWorld(marine,invalid),null);assert.match(mergeWorld(old,{[marine]:invalid}).error,/bad record/);
 }
 const drop=mergeWorld({...old,[marine]:{percent:100}},{[marine]:null});assert.deepEqual(drop.pieces,old);
});
test('shared fish schools are gated by both capability flags, solo/local fallback unaffected and caps retained',()=>{
 assert(setLocalMarineDensity(150,true));
 assert.equal(setLocalMarineDensity(50,false),false);
 applyPopulationWorld({[marine]:{percent:50},[land]:{percent:75}},true,false);
 assert.equal(marineDensityForHarbor(true),150);assert.equal(populationDensity('land'),75);
 applyPopulationWorld({[marine]:{percent:50},[land]:{percent:75}},true,true);
 assert.equal(marineDensityForHarbor(true),50);assert.equal(marineDensityForHarbor(false),150);assert.equal(localMarineDensity(),150);
 assert.equal(populationBudget(5,5,150),5);assert.equal(populationBudget(8,10,150),10);assert.equal(populationBudget(10,12,150),12);
 applyPopulationWorld({[marine]:{percent:50}},false,true);assert.equal(marineDensityForHarbor(true),150);
 applyPopulationWorld({[marine]:{percent:999}},true,true);assert.equal(marineDensityForHarbor(true),100);
 applyPopulationWorld({},true,true);assert.equal(marineDensityForHarbor(true),100);
 setLocalMarineDensity(100,true);applyPopulationWorld({});
});
test('actual Edge owner proof + CAS only, public read capability, disabled and invalid refuse, no account writes',async()=>{
 const {adminAction}=await import('../supabase/functions/pvp/admin.ts');
 let state={pieces:{foo:{x:1},[land]:{percent:75}},updated_at:'2026-12-28T00:00:00.000Z'},writes=0,authCalls=0,auth=true,forceConflict=false;
 const db={
  rpc(name,args){
   if(name==='pvp_world_projection_v1')return {maybeSingle:async()=>({data:state})};
   assert.equal(name,'pvp_admin_owner_auth_v1');assert.equal(args.p_raw,'dev:fixture');assert.equal(args.p_owner,'dev:fixture');authCalls++;return Promise.resolve({data:auth});
  },
  from(name){
   if(name==='pvp_flags')return{select:()=>({in:async()=>({data:[]})})};
   assert.equal(name,'pvp_terrain');
   return{select:()=>({eq:()=>({maybeSingle:async()=>({data:state})})}),update(next){
    return {eq:()=>({eq:(_k,at)=>({select:async()=>{if(forceConflict){forceConflict=false;state={pieces:{...state.pieces,other:{z:4}},updated_at:'2026-12-28T00:00:00.001Z'};return{data:[]};}assert.equal(at,state.updated_at);writes++;state=next;return{data:[{id:'island'}]};}})})};
   }};
  }
 };
 const call=(owner,enabled,action,body)=>adminAction({db,json:(s,b,h)=>Response.json(b,{status:s,headers:h}),now:()=>Date.parse('2026-12-28T00:01:00.000Z'),populationDensityEnabled:enabled,whoAmI:async()=>({owner,pid:'dev:fixture',wallet:null,raw:'dev:fixture'})},action,body);
 const body={dk:'fixture',set:{[marine]:{percent:50}}};
 assert.equal((await call(false,true,'admin_world_put',{...body,owner:true})).status,403);assert.equal(writes,0);assert.equal(authCalls,0);
 assert.equal((await call(true,false,'admin_world_put',body)).status,409);assert.equal(writes,0);
 auth=false;assert.equal((await call(true,true,'admin_world_put',body)).status,403);assert.equal(writes,0);
 auth=true;assert.equal((await call(true,true,'admin_world_put',{dk:'fixture',set:{[marine]:{percent:'50'}}})).status,400);assert.equal(writes,0);
 forceConflict=true;const res=await call(true,true,'admin_world_put',body);assert.equal(res.status,200);assert.equal(writes,1);assert.deepEqual(state.pieces,{foo:{x:1},other:{z:4},[land]:{percent:75},[marine]:{percent:50}});
 const publicRead=await (await call(false,true,'admin_world_get',{})).json();assert.equal(publicRead.marineDensityV1,true);assert.deepEqual(publicRead.world[marine],{percent:50});assert.deepEqual(publicRead.world[land],{percent:75});
 const off=await (await call(false,false,'admin_world_get',{})).json();assert.equal(off.marineDensityV1,false);assert.equal(writes,1);
});
test('actual marine school budget path modifies only decorative open-ocean selection',()=>{
 const s=readFileSync(new URL('../js/seaLife.js',import.meta.url),'utf8');
 assert.match(s,/populationBudget\(slots,maxSlots,marineDensityForHarbor\(!!zone\)\)/);
 assert.match(s,/maxSlots=tier==='low'\?slots:tier==='ultra'\?12:10/);
 assert.equal((s.match(/marineDensityForHarbor\(/g)||[]).length,1);
});
test('actual school selector uses shared Harbor percent without changing allocations or solo behavior',async()=>{
 globalThis.location={search:'?coast=1'};
 const {openOceanSchools}=await import('../js/seaLife.js');
 const islands={isFree:()=>true,harborZone:{land:()=>false}};
 for(const [tier,base,cap] of [['low',5,5],['high',8,10],['ultra',10,12]]){
  const s=openOceanSchools(islands,tier);
  const n=(p)=>{applyPopulationWorld({[marine]:{percent:p}},true,true);return s.select(0,0).length};
  assert.equal(n(50),Math.round(base*.5));assert.equal(n(100),base);assert.equal(n(150),cap);
  assert.equal(s.maxCapacity,cap*s.members);
  setLocalMarineDensity(75,true);islands.harborZone=null;
  assert.equal(s.select(0,0).length,Math.round(base*.75));
  islands.harborZone={land:()=>false};
 }
 setLocalMarineDensity(100,true);applyPopulationWorld({});
});
test('legacy Build Mode save cannot introduce or drop shared marine density',()=>{
 const index=readFileSync(new URL('../supabase/functions/pvp/index.ts',import.meta.url),'utf8');
 assert.match(index,/if \(isWorldId\(id\)\) continue;/);
 assert.match(index,/for \(const \[id, v\] of Object\.entries\(\(cur\?\.pieces as Record<string, any>\) \|\| \{\}\)\) if \(isWorldId\(id\)\) pieces\[id\] = v;/);
 assert(isWorldId(marine));assert.equal(worldOf({[marine]:{percent:150}})[marine].percent,150);
});
