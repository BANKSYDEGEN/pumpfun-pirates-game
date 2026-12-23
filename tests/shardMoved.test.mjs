import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixture} from './helpers/bridgeFootFixture.mjs';
import * as CO from '../js/island/coast.js';
import {pointInPoly} from '../js/island/safeZones.js';
import {SPAWNS,spawnsForDay,pickDaySlots,MAP_SPOT} from '../js/island/shardSpawns.js';
const low=process.env.SHARD_TIER!=='high';
const {floor,F,T,walk}=fixture(low);
if(process.env.SHARD_SAVED_FIXTURE)F.TERRAIN.replace(JSON.parse(readFileSync(process.env.SHARD_SAVED_FIXTURE,'utf8')).cells);
const harbor=CO.SAFE.map(p=>CO.t2w(...p)),safe=(x,z)=>pointInPoly(x,z)||pointInPoly(x,z,harbor);
const legacy=spawnsForDay('2026-12-23');
const moved=[...[10,15,19].map(i=>legacy[i]),...[11,12,13,15,18,43,45].map(i=>SPAWNS[i])];
function approach(x,z){
 for(let a=0;a<Math.PI*2;a+=Math.PI/8){
  let px=x,pz=z,ok=true;
  for(let i=1;i<=8;i++){const u=x+i*Math.cos(a),v=z+i*Math.sin(a);
   if(floor.waterAt(u,v)!=null||floor.areaDeckAt(u,v)!=null||floor.blocked(u,v,px,pz)||floor.blocked(px,pz,u,v)||Math.abs(floor.groundAt(u,v)-floor.groundAt(px,pz))>.7){ok=false;break;}
   px=u;pz=v;
  }
  if(ok)return [px,pz];
 }
}
test('relocated candidate indices remain distinct and every moved pickup has a real dry walking approach',async()=>{
 const {terrainProbeGeometry}=await import('../js/island/forestHorizon.js');
 const {X0,Z0,G,CH}=F.TERRAIN,scratch=new T.BufferGeometry(),mesh=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial()),ray=new T.Raycaster(new T.Vector3(0,0,0),new T.Vector3(0,-1,0),0,10);
 const gs=new Map(),results=[];
 for(const [name,x,z] of moved){
  const h=floor.groundAt(x,z);assert.ok(h>=1.6,name);assert.equal(safe(x,z),false,name);assert.equal(floor.waterAt(x,z),null,name);assert.equal(floor.areaDeckAt(x,z),null,name);assert.equal(F.hitCollider(x,z,2.2),false,name);
  const a=approach(x,z);assert.ok(a,name);
  const w=walk([a,[x,z]],low?30:60);assert.ok(w.marks.length===1&&w.marks[0].n<3600,name);assert.equal(w.count,0,name);
  const i=Math.floor((x-X0)/(G*CH)),j=Math.floor((z-Z0)/(G*CH)),key=i+','+j;
  if(!gs.has(key))gs.set(key,F.chunkGeo(i,j,low?2:1));mesh.geometry=terrainProbeGeometry(gs.get(key),x,z,scratch);ray.ray.origin.set(x,h+5,z);
  const rendered=ray.intersectObject(mesh,false)[0]?.point.y,gap=Math.abs(rendered-h);
  assert.ok(Number.isFinite(gap)&&gap<.4,name+': '+gap);results.push({name,frames:w.frames,gap:Number(gap.toFixed(3))});
 }
 console.log(JSON.stringify({low,saved:!!process.env.SHARD_SAVED_FIXTURE,results}));
 for(const g of gs.values())g.dispose();scratch.dispose();mesh.material.dispose();
});
test('today original slot order and same-day taken slot 0 stay exact after relocation/rebuild',async()=>{
 const picked=pickDaySlots('2026-12-23',5,80,[],(x,z)=>pointInPoly(x,z,harbor));
 assert.deepEqual(picked,[19,20,31,2,42]);assert.deepEqual(legacy[19],['Dig site 25',-440,649]);
 assert.deepEqual(picked.map((_,i)=>MAP_SPOT(i)),['jungle_shard_0','jungle_shard_1','jungle_shard_2','jungle_shard_3','jungle_shard_4']);
 const {createIdolShards}=await import('../js/dock/idolShards.js');
 const key='pfp_isle_v1',store={[key]:JSON.stringify({mapShardDay:'2026-12-23',mapShardsTaken:[0,2],untouched:true})},events=[];
 globalThis.localStorage={getItem:k=>store[k],setItem:(k,v)=>store[k]=v};globalThis.window={addEventListener(){},dispatchEvent:e=>events.push(e.detail)};
 const root=new T.Scene(),world={ground:floor.groundAt,deckAt:floor.areaDeckAt,water:floor.waterAt,blocked:floor.blocked,footInteract:F.INTERACT.map(q=>({...q}))},layout={footToHarbor:(x,z)=>[x,z],safe:{kind:'poly',pts:harbor}};
 const s=createIdolShards({scene:root,world,layout,low,day:()=> '2026-12-23'});
 const check=()=>{assert.deepEqual(s.today.map(q=>q.i),picked);assert.equal(s.today[0].taken,true);assert.equal(s.today[0].spot,'jungle_shard_0');assert.equal(s.today[2].taken,true);assert.equal(s.mapList().length,3);assert.equal(s.pick(world.footInteract.find(q=>q.id==='idol_shard_map_0')),false);assert.equal(events.length,0);};
 check();s._dev.build();check();assert.equal(JSON.parse(store[key]).untouched,true);
 store[key]=JSON.stringify({mapShardDay:'2026-12-23',mapShardsTaken:[],untouched:true});s._dev.build();
 const q=world.footInteract.find(q=>q.id==='idol_shard_map_0');assert.ok(s.pick(q));assert.deepEqual(events,[{item:'val:idol_shard',spot:'jungle_shard_0',map:'Dig site 25'}]);assert.equal(s.pick(q),false);
 assert.deepEqual(JSON.parse(store[key]).mapShardsTaken,[0]);
});
