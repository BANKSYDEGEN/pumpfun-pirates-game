import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/bridgeFootFixture.mjs';
import {DIG_SPOTS,mapPoolV2Ids,rollIds,legacyValidIds,spotById} from '../js/island/digSpots.js';
import {SPAWNS} from '../js/island/shardSpawns.js';
import {MAP_SPOTS,MAP_SPOTS_ALL,MAP_SPOTS_V2,MAP_SPOTS_ALL_V2} from '../supabase/functions/pvp/digSpots.ts';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
const low=process.env.DIG_TEST_TIER!=='high', {F,floor}=fixture(low);
const ids=mapPoolV2Ids(),digs=id=>floor.digs.find(q=>q.id===id),prompt=id=>F.INTERACT.find(q=>q.id===id);
test('all 36 V2 caches have exact genuine ground, visual rows and prompts, with no premature art/physics',()=>{
 assert.equal(ids.length,36);assert.deepEqual(ids,MAP_SPOTS_V2);assert.deepEqual(rollIds(),MAP_SPOTS);assert.deepEqual(legacyValidIds(),MAP_SPOTS_ALL);
 assert.equal(MAP_SPOTS_ALL_V2.length,56);
 for(const id of [...rollIds(),...ids]){
  const s=spotById(id),d=digs(id),q=prompt(id);
  assert.deepEqual([d.x,d.z,q.x,q.z],[s.x,s.z,s.x,s.z]);
  assert.equal(d.grp,undefined);assert.equal(q.hidden(),true);
  if(s.pool===2){
   assert.ok(F.H(s.x,s.z)>=1.4);assert.equal(floor.waterAt(s.x,s.z),null);
   assert.equal(floor.areaDeckAt(s.x,s.z),null);assert.equal(F.hitCollider(s.x,s.z,2.8),false);
   assert.ok(Math.abs(floor.groundAt(s.x,s.z)-F.H(s.x,s.z))<.08);
   assert.equal(q.scopeFloor,d.y+.5);assert.equal(q.yReach,2);
   assert.ok(SPAWNS.every(([,x,z])=>Math.hypot(s.x-x,s.z-z)>=16));
  }
 }
 assert.ok(digs('dig28').grp.visible);assert.equal(prompt('dig28').hidden,undefined);
});
test('held legacy and V2 maps reveal only their own mound, dig once, finish animation and hide after last receipt',()=>{
 const old=digs('dig1'),modern=digs('dig51'),unused=digs('dig29');
 floor.setDigMaps([old.id,modern.id]);assert.equal(prompt(old.id).hidden(),false);assert.equal(prompt(modern.id).hidden(),false);assert.equal(unused.grp,undefined);
 for(const d of [old,modern]){
  const q=prompt(d.id);
  assert.equal(floor.activate(q,1),'dig');assert.equal(d.grp.visible,true);assert.equal(q.used,true);
  assert.equal(d.t,1);assert.equal(floor.activate(q,2),'dig');assert.equal(d.t,1);
 }
 floor.setDigMaps([]);for(const d of [old,modern]){assert.equal(d.grp.visible,true);assert.equal(prompt(d.id).hidden(),true);floor.rearm(d.id);assert.equal(d.grp.visible,false);assert.equal(prompt(d.id).used,false);}
 assert.equal(unused.grp,undefined);
});
test('server selector prevents old cached clients advancing drop cursors, leaves both generations of held claims accepted',()=>{
 const source=readFileSync(new URL('../supabase/functions/pvp/index.ts',import.meta.url),'utf8'),match=source.match(/const mapPoolFor = \(b: Record<string, unknown>\) => [^;]+;/);
 assert.ok(match);
 const code=stripTypeScriptTypes(match[0]);
 const select=enabled=>Function('MAP_POOL_V2','MAP_SPOTS','MAP_SPOTS_V2',code+'\nreturn mapPoolFor;')(enabled,MAP_SPOTS,MAP_SPOTS_V2);
 assert.deepEqual(select(false)({}),MAP_SPOTS);assert.deepEqual(select(false)({mapPoolRevision:2}),MAP_SPOTS);
 assert.equal(select(true)({}),null);assert.equal(select(true)({mapPoolRevision:'2'}),null);assert.deepEqual(select(true)({mapPoolRevision:2}),MAP_SPOTS_V2);
 assert.ok(MAP_SPOTS_ALL.every(x=>MAP_SPOTS_ALL_V2.includes(x)));assert.ok(MAP_SPOTS_V2.every(x=>MAP_SPOTS_ALL_V2.includes(x)));
});

test('release defaults to V2 issuance with an explicit emergency off override',()=>{
 const source=readFileSync(new URL('../supabase/functions/pvp/index.ts',import.meta.url),'utf8');
 const spec=source.match(/const MAP_POOL_V2_RELEASED = [^;]+;\s*const MAP_POOL_V2 = [^;]+;/)?.[0];assert.ok(spec);
 const run=value=>Function('Deno',spec+'\nreturn MAP_POOL_V2;')({env:{get:()=>value}});
 assert.equal(run(undefined),true);assert.equal(run('1'),true);assert.equal(run('0'),false);
});

test('map pool readiness has a read-only non-identity status route',()=>{
 const source=readFileSync(new URL('../supabase/functions/pvp/index.ts',import.meta.url),'utf8');
 assert.ok(source.includes('case "map_pool_status_v2": return json(200,{ok:true,revision:MAP_POOL_V2?2:1,ordinaryCount:(MAP_POOL_V2?MAP_SPOTS_V2:MAP_SPOTS).length});'));
});
