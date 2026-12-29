import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {gfxFlags} from '../js/phoneMode.js';
import {newBody,placeBody,stepBody} from '../js/onfoot/physics.js';
globalThis.location={search:'?coast=1'};
const F=await import('../js/island/foot.js');
const {default:hillRound}=await import('../js/island/areas/hillRound.js');
const paths=F.MAP_PATHS().areas;
const shortcut=paths.find(p=>p.id==='cottage_waterfall_connector');
const ascent=paths.find(p=>p.id==='wf_hill_trail');
const a=ascent.pts.findIndex(p=>p[0]===-274&&p[1]===-95);
const b=ascent.pts.findIndex(p=>p[0]===-228&&p[1]===-212);
const route=[...shortcut.pts,...ascent.pts.slice(a+1,b+1)];
function samples(path,offset=0,spacing=.2){
 const result=[];
 for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i],dx=u-x,dz=v-z,L=Math.hypot(dx,dz);
  if(L<1e-8)continue;
  const n=Math.ceil(L/spacing);
  for(let j=0;j<=n;j++)result.push([x+dx*j/n+dz/L*offset,z+dz*j/n-dx/L*offset]);
 }
 return result;
}
test('new cottage route joins existing Trail A and the original summit approach',()=>{
 assert.ok(shortcut.pave && ascent.pave);
 assert.ok(F.TRAILS.A.some(p=>p[0]===shortcut.pts[0][0]&&p[1]===shortcut.pts[0][1]));
 assert.deepEqual(shortcut.pts.at(-1),ascent.pts[a]);
 assert.deepEqual(hillRound.terrain.paths.find(p=>p.id==='wf_hill_trail').paveTo,[-228,-212]);
 for(const off of [-1,0,1]){
  let prev=null;
  for(const q of samples(route,off)){
   const y=F.H(...q);
   assert.equal(F.waterAt(...q),null);
   assert.ok(F.onWalkway(...q),'path is recognized for map and walking clearance');
   if(prev){const d=Math.hypot(q[0]-prev[0],q[1]-prev[1]);if(d>.005)assert.ok(Math.abs(y-prev[2])/d<1.05,'walkable grade');}
   prev=[...q,y];
  }
 }
});
test('native inland blockers and body physics permit two-way walking from cottage fork to summit',()=>{
 F.buildInland(new Proxy({}, {get:()=>[0,0,1,1]}),true,[]);
 const world={ground:(x,z)=>F.areaDeckAt(x,z)??F.H(x,z),water:F.waterAt,layer:F.setLayer};
 for(const p of [route,[...route].reverse()]){
  const body=newBody(),q=samples(p,0,.075);placeBody(body,world,...q[0]);
  for(const pos of q){
   F.setLayer(body.y);
   assert.equal(F.hitCollider(...pos),false,'solid blocker on trail');
   stepBody(body,world,...pos,1/60,4.5);
   assert.ok(!body.air&&!body.swim);
  }
 }
 F.setLayer(null);
});
test('native road raster is continuous on desktop and compact mobile and remains absent in the lake',()=>{
 for(const low of [false,true]){
  gfxFlags.compact=low;
  const {tex,uv}=F.roadMask(low),{data,width,height}=tex.image;
  const at=(x,z)=>{
   const fx=(x-uv.x)*uv.z*width-.5,fz=(z-uv.y)*uv.w*height-.5;
   const i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j;
   // Sample only the road channel. Green holds the secondary tread.
   return (data[2*(j*width+i)]*(1-u)+data[2*(j*width+i+1)]*u)*(1-v)+(data[2*((j+1)*width+i)]*(1-u)+data[2*((j+1)*width+i+1)]*u)*v;
  };
  const values=samples(route,0,.5).map(q=>at(...q));
  assert.ok(Math.min(...values)>100,'no broken stone tread at texture LOD');
  assert.equal(at(-212,-244),0);
  assert.equal(at(-205,-130),0);
 }
});
test('drawn High and Low terrain stays under the real walking surface, including chunk seams',()=>{
 const ray=new T.Raycaster(),mat=new T.MeshBasicMaterial({side:T.DoubleSide});
 const {X0,Z0,G,CH}=F.TERRAIN;
 for(const step of [1,2]){
  const meshes=new Map();
  for(const [x,z] of route){
   const ci=Math.floor((x-X0)/(G*CH)),cj=Math.floor((z-Z0)/(G*CH)),key=ci+','+cj;
   if(!meshes.has(key))meshes.set(key,new T.Mesh(F.chunkGeo(ci,cj,step),mat));
   ray.set(new T.Vector3(x,200,z),new T.Vector3(0,-1,0));
   const hit=ray.intersectObject(meshes.get(key))[0];
   assert.ok(hit,'terrain seam hole');
   assert.ok(Math.abs(hit.point.y-F.H(x,z))<.25,'walk tread follows terrain');
  }
  for(const m of meshes.values())m.geometry.dispose();
 }
 mat.dispose();
});
