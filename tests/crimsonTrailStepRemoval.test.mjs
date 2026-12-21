import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { newBody, placeBody, stepBody } from '../js/onfoot/physics.js';
globalThis.location={search:'?coast=1'};
const F=await import('../js/island/foot.js');
const {default:mods,_route:RT}=await import('../js/island/areas/route.js');
const {buildGateJunction,GATEJX}=await import('../js/island/gateJunction.js');
const LIB=await import('../js/island/libTex.js');
const atlas=new Proxy({}, {get:()=>[0,0,1,1]});
F.buildStreet(atlas,true,[]);
F.buildInland(atlas,true,[]);
F.buildCoast(atlas,true,[],false);
const world={ground:(x,z)=>F.areaDeckAt(x,z)??F.H(x,z),water:F.waterAt,layer:F.setLayer};
function sample(a,b,off=0,spacing=.12){
 const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),n=Math.ceil(L/spacing);
 return Array.from({length:n+1},(_,i)=>[a[0]+dx*i/n+dz/L*off,a[1]+dz*i/n-dx/L*off]);
}
test('every repeated Crimson Trail stair run and retaining obstacle is retired',()=>{
 assert.ok(RT.stairs.length>=70);
 assert.equal(F.AREA_DECKS.filter(d=>/^route_stair_/.test(d.id)).length,0);
 const retired=[...F.obstacleIds()].filter(([id,o])=>o.retiredRouteStair);
 console.log('retired stair flights',RT.stairs.length,'treads',RT.stairs.reduce((n,s)=>n+s.prof.length,0),'retaining walls',retired.length);
 assert.ok(retired.length>=30);
 for(const [id,o] of retired){
  assert.equal(o.off,true);
  assert.ok(!F.MAP_BOXES().includes(o));
  assert.ok(!F.obstaclesNear(o.x,o.z,2).some(q=>q.id===id));
 }
 const [id,o]=retired[0];
 F.applyAdminColliders({['!cmod_'+id]:{s:'box',x:o.x,z:o.z,w:3,d:3,yaw:0}});
 assert.ok(!F.ADMIN_COL.cols.some(c=>c.ob===id),'old saved wall move cannot resurrect retired collision');
 F.applyAdminColliders({});
});
test('existing authored bridge and plaza stair access remain intact',()=>{
 assert.ok(F.AREA_DECKS.some(d=>d.id==='rb_climb'));
 assert.ok(F.AREA_DECKS.some(d=>d.id==='rope_bridge_steps_s'));
 assert.ok(F.AREA_DECKS.some(d=>d.id==='rope_bridge_steps_n'));
});
test('former stair runs now follow the terrain in both directions',()=>{
 let count=0,maxGrade=0,collisions=[];
 // The actual roundabout-to-trail Climb replaces the first old gate steps, and stays intact.
 for (const s of RT.stairs.filter(s=>s.along>45)){
  for (const lateral of [-1,0,1]){
   const points=sample(s.a,s.b,lateral,.085);
   for(const q of [points,[...points].reverse()]){
    const b=newBody();placeBody(b,world,...q[0]);
    let prev=q[0],py=world.ground(...prev);
    for (const p of q){
     const y=world.ground(...p),delta=Math.hypot(p[0]-prev[0],p[1]-prev[1]);
     if(delta>1e-5)maxGrade=Math.max(maxGrade,Math.abs(y-py)/delta);
     F.setLayer(y);
     if(F.hitCollider(...p))collisions.push([s.i,...p]);
     stepBody(b,world,...p,1/60,5.2);
     assert.ok(!b.air&&!b.swim,'footing lost at '+p);
     count++;prev=p;py=y;
    }
   }
  }
 }
 F.setLayer(null);console.log('native walk samples',count,'max grade',maxGrade,'collisions',collisions.slice(0,8),collisions.length);
 assert.equal(collisions.length,0);
 assert.ok(maxGrade<F.WALK_RULES.slope);
});
test('former stair treads have continuous visible native terrain, near High and compact Low',()=>{
 const ray=new T.Raycaster(), mat=new T.MeshBasicMaterial({side:T.DoubleSide});
 const {X0,Z0,G,CH}=F.TERRAIN;
 for(const step of [1,2]){
  const meshes=new Map();let max=0,n=0;
  for(const s of RT.stairs.filter(s=>s.along>45))for(const off of [-1,0,1])for(const [x,z] of sample(s.a,s.b,off,.5)){
   const ci=Math.floor((x-X0)/(G*CH)),cj=Math.floor((z-Z0)/(G*CH)),key=ci+','+cj;
   if(!meshes.has(key))meshes.set(key,new T.Mesh(F.chunkGeo(ci,cj,step),mat));
   ray.set(new T.Vector3(x,200,z),new T.Vector3(0,-1,0));
   const hit=ray.intersectObject(meshes.get(key))[0];
   assert.ok(hit,'terrain surface missing at '+[x,z]);
   max=Math.max(max,Math.abs(hit.point.y-F.H(x,z)));n++;
  }
  console.log('terrain ray checks',step,n,'max error',max);
  for(const m of meshes.values())m.geometry.dispose();
  assert.ok(max<.10,'terrain surface diverges from walker');
 }
 mat.dispose();
});
test('both route tiers omit all retired lamp and Ridge View meshes; ruin props remain',()=>{
 const MATS={toon:new T.MeshBasicMaterial(),glow:new T.MeshBasicMaterial()},OUT={plain:new T.MeshBasicMaterial(),sway:new T.MeshBasicMaterial()};
 assert.equal(RT.lamps.length,19);
 for(const low of [true,false]){
  for(const mod of mods.slice(1)){
   const result=mod.build({MATS,OUT,low,H:F.H});
   assert.equal(result.near.children.length,1);
   assert.ok(!result.flames);
   const kit=result.near.children[0];
   assert.equal(kit.userData.kitItems.size,mod.id==='route_low'?5:16);
   assert.equal(kit.userData.tris.toon,mod.id==='route_low'?204:312);
   assert.ok(![...kit.userData.kitItems.keys()].some(k=>k.startsWith('lamp_trim')));
  }
  buildGateJunction({MATS,OUT,low,H:F.H},LIB);
  assert.equal(GATEJX.stats.caps,0);
 }
});
test('the existing cobble path is continuous beneath every removed tread on both texture tiers',()=>{
 for(const low of [true,false]){
  const {tex,uv}=F.roadMask(low),{data,width,height}=tex.image;
  for(const s of RT.stairs.filter(s=>s.along>45))for(const [x,z] of sample(s.a,s.b,0,.5)){
   const fx=(x-uv.x)*uv.z*width-.5,fz=(z-uv.y)*uv.w*height-.5;
   const i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j;
   const red=(a,b)=>data[2*(b*width+a)]; // RG: paving distance, earth-bed weight
   const coverage=(red(i,j)*(1-u)+red(i+1,j)*u)*(1-v)+(red(i,j+1)*(1-u)+red(i+1,j+1)*u)*v;
   assert.ok(coverage>245,'paving gap at '+[x,z]);
  }
 }
});
