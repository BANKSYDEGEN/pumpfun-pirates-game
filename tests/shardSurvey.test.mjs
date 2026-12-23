import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/bridgeFootFixture.mjs';
import {pointInPoly,SAFE_POLY} from '../js/island/safeZones.js';
import * as CO from '../js/island/coast.js';
import {SPAWNS,spawnsForDay,pickDaySlots,SHARD_SURVEY_START,MAP_SPOT} from '../js/island/shardSpawns.js';
const harbor=CO.SAFE.map(p=>CO.t2w(...p)),safe=(x,z)=>pointInPoly(x,z)||pointInPoly(x,z,harbor);
const low=process.env.SHARD_TIER!=='high';
const {floor,F,T,scene}=fixture(low);
const {terrainProbeGeometry}=await import('../js/island/forestHorizon.js');
const harborProtected=(x,z)=>pointInPoly(x,z,harbor);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function approach(x,z){
 for(let a=0;a<Math.PI*2;a+=Math.PI/8){
  let px=x,pz=z,ok=true;
  for(let i=1;i<=8;i++){
   const u=x+i*Math.cos(a),v=z+i*Math.sin(a);
   if(floor.waterAt(u,v)!=null||floor.areaDeckAt(u,v)!=null||floor.blocked(u,v,px,pz)||floor.blocked(px,pz,u,v)||Math.abs(floor.groundAt(u,v)-floor.groundAt(px,pz))>.7){ok=false;break;}
   px=u;pz=v;
  }
  if(ok)return [px,pz];
 }
}
function segmentDist(p,arr) {
 let m=Infinity;
 for(let i=1;i<arr.length;i++){
  const a=arr[i-1],b=arr[i],x=b[0]-a[0],z=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/(x*x+z*z||1)));
  m=Math.min(m,Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*z));
 }
 return m;
}
test('all 50 actual survey locations dry, out of both fixed safety masks, free of colliders, prompts and trails',()=>{
 const paths=F.MAP_PATHS(), routes=[paths.A,paths.B,...paths.areas.map(p=>p.pts)];
 assert.equal(SPAWNS.length,50);let minSep=Infinity,minTrail=Infinity,minSafe=Infinity,maxDelta=0;
 const gs=new Map(),scratch=new T.BufferGeometry(),mesh=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial());
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,10), {X0,Z0,G,CH}=F.TERRAIN;
 for(const [name,x,z] of SPAWNS){
  const p=[x,z],h=floor.groundAt(x,z);
  assert.ok(Number.isFinite(h)&&h>=1.6,name);
  assert.equal(safe(x,z),false,name);
  minSafe=Math.min(minSafe,segmentDist(p,[...SAFE_POLY,SAFE_POLY[0]]),segmentDist(p,[...harbor,harbor[0]]));
  assert.equal(floor.waterAt(x,z),null,name);assert.equal(floor.areaDeckAt(x,z),null,name);assert.equal(F.hitCollider(x,z,2.2),false,name);
  assert.equal(F.onWalkway(x,z,2.8),false,name);
  minTrail=Math.min(minTrail,...routes.map(r=>segmentDist(p,r)));
  assert.ok(F.INTERACT.every(q=>dist(p,[q.x,q.z])>=Math.max(q.r+5,9)),name);
  for(let a=0;a<Math.PI*2;a+=Math.PI/4){
   const u=x+2*Math.cos(a),v=z+2*Math.sin(a);
   assert.equal(safe(u,v),false,name);assert.equal(floor.waterAt(u,v),null,name);assert.equal(floor.areaDeckAt(u,v),null,name);assert.equal(floor.blocked(u,v,x,z),false,name);assert.ok(Math.abs(floor.groundAt(u,v)-h)<=.8,name);
  }
  assert.ok(approach(x,z),name+' no clear 8m walking approach');
  // Ground sample is exactly the same near-resolution terrain mesh used by
  // game streaming. Ensure floating orb height stays clear of visible soil.
  const i=Math.floor((x-X0)/(G*CH)),j=Math.floor((z-Z0)/(G*CH)),key=i+','+j;
  if(!gs.has(key))gs.set(key,F.chunkGeo(i,j,low?2:1));const actual=gs.get(key);
  mesh.geometry=terrainProbeGeometry(actual,x,z,scratch);ray.ray.origin.set(x,h+5,z);
  const drawn=ray.intersectObject(mesh,false)[0]?.point.y;
  assert.ok(Number.isFinite(drawn),name);maxDelta=Math.max(maxDelta,Math.abs(drawn-h));if(Math.abs(drawn-h)>=.4)console.log('HEIGHT_DIFF',name,x,z,Math.abs(drawn-h));
  for(const q of SPAWNS)if(q[0]!==name)minSep=Math.min(minSep,dist(p,[q[1],q[2]]));
 }
 assert.ok(minSep>=32&&minTrail>=7&&minSafe>=9);assert.ok(maxDelta<.4);
 console.log(JSON.stringify({low,slots:50,minSep,minTrail,minSafe,maxDelta}));
 for(const g of gs.values())g.dispose();
 scratch.dispose();mesh.material.dispose();
});
test('UTC cutover preserves today’s 5 exact old slots and all next-year five-slot selections are legal',()=>{
 const before=pickDaySlots('2026-12-23',5,80,[],harborProtected);
 assert.deepEqual(before,[19,20,31,2,42]);
 assert.equal(spawnsForDay('2026-12-23')[19][0],'Dig site 25');
 for(const i of before){const [name,x,z]=spawnsForDay('2026-12-23')[i];assert.equal(safe(x,z),false,name);assert.equal(floor.waterAt(x,z),null,name);assert.equal(floor.blocked(x,z,x+.2,z),false,name);}
 assert.equal(spawnsForDay(SHARD_SURVEY_START),SPAWNS);
 const seen=new Set();
 for(let t=Date.parse(SHARD_SURVEY_START),i=0;i<366;i++,t+=86400000){
  const day=new Date(t).toISOString().slice(0,10),pick=pickDaySlots(day,5,80,[],harborProtected);
  assert.equal(pick.length,5);assert.equal(new Set(pick).size,5);assert.deepEqual(pick,pickDaySlots(day,5,80,[],harborProtected));
  for(const id of pick){seen.add(id);const [,x,z]=SPAWNS[id];assert.equal(safe(x,z),false);}
  for(let a=0;a<5;a++)for(let b=a+1;b<5;b++)assert.ok(dist(SPAWNS[pick[a]].slice(1),SPAWNS[pick[b]].slice(1))>=80);
 }
 assert.equal(seen.size,50);
 const pick=pickDaySlots(SHARD_SURVEY_START),[name,x,z]=SPAWNS[pick[1]],replaced=pickDaySlots(SHARD_SURVEY_START,5,80,[],harborProtected,(u,v)=>u!==x||v!==z);
 assert.notEqual(replaced[1],pick[1],name);
 assert.deepEqual(replaced.filter((_,i)=>i!==1),pick.filter((_,i)=>i!==1));
 assert.deepEqual(pick.map((_,i)=>MAP_SPOT(i)),['jungle_shard_0','jungle_shard_1','jungle_shard_2','jungle_shard_3','jungle_shard_4']);
});
test('runtime builds exact five visual meshes and same-day taken slots survive rebuild / next-day rollover',async()=>{
 const {createIdolShards}=await import('../js/dock/idolShards.js');
 const date={value:'2026-12-23'},store={pfp_isle_v1:JSON.stringify({mapShardDay:date.value,mapShardsTaken:[2],untouched:true})};
 globalThis.localStorage={getItem:k=>store[k],setItem:(k,v)=>store[k]=v};
 globalThis.window={addEventListener(){},dispatchEvent(){throw Error('test must not emit claim')}};
 const root=new T.Scene(),world={ground:floor.groundAt,deckAt:floor.areaDeckAt,water:floor.waterAt,blocked:floor.blocked,footInteract:F.INTERACT.map(q=>({...q}))},
 layout={footToHarbor:(x,z)=>[x,z],safe:{kind:'poly',pts:harbor}};
 const shards=createIdolShards({scene:root,world,layout,low,day:()=>date.value});
 const got=shards.today;
 assert.equal(got.length,5);assert.deepEqual(got.map(q=>q.i),[19,20,31,2,42]);assert.equal(got[2].taken,true);
 assert.equal(shards.mapList().length,4);
 shards._dev.build();assert.equal(shards.today[2].taken,true);assert.equal(shards.mapList().length,4);
 date.value=SHARD_SURVEY_START;shards.tick(3,1);
 assert.equal(shards.today.length,5);assert.ok(shards.today.every(q=>!q.taken&&SPAWNS[q.i][0]===q.name));assert.equal(shards.mapList().length,5);assert.equal(JSON.parse(store.pfp_isle_v1).untouched,true);
 for(const q of shards.today){const obj=root.getObjectByName('idol_shard_'+q.i);assert.ok(obj?.visible&&obj.children.length>0);assert.ok(Math.abs(obj.children[0].position.y-1.1)<=.081);}
 assert.equal(world.footInteract.filter(q=>q.kind==='idol_shard').length,5);
});
