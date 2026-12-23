import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/bridgeFootFixture.mjs';
import {TOWERS} from '../js/island/areas/roostSite.js';
import {renderedTreeGround} from '../js/island/forestHorizon.js';
import {zipLines} from '../js/dock/zipline.js';
for(const low of [true,false])test('Yellow summit access, return and visible ground '+(low?'Low':'High'),()=>{
 const {walk,F,floor,scene,T}=fixture(low),t=TOWERS.find(t=>t.side==='yellow');
 const paths=F.MAP_PATHS().areas,pts=id=>paths.find(p=>p.id===id).pts;
 const west=pts('yellow_west'),east=pts('yellow_east'),south=pts('yellow_south');
 const link=pts('yellow_cave'),mouth=pts('skull_public_approach'),ledge=pts('skull_east_ledge');
 const fork=(path,[x,z])=>{
   const i=path.findIndex(([a,b])=>Math.hypot(x-a,z-b)<.01);
   assert.ok(i>=0,'missing junction at '+[x,z]);return i;
 };
 const routes={
   hall:[[90,176],[90,180],[90,183],[90,188],[90,193],[90,198]],
   crown:[[90,230],[90,218],[90,210],[90,200],[90,193],[90,190],[90,186],[90,183]],
   zip:[zipLines(F).skullLine.B,...west],
   skull:[...mouth.slice(fork(mouth,link[0])).reverse(),...link.slice(1),...west.slice(fork(west,link.at(-1))+1)],
   ledge:[...ledge.filter(([,z])=>z>200.6),...east],
   cape:south
 };
 for(const [name,path] of Object.entries(routes)){
  if(name!=='hall'&&name!=='crown')assert.deepEqual(path.at(-1),[t.entry.x,t.entry.z]);
  // Re-entering the walker from XY alone selects the topmost ground.
  // Carry the live feet height through the turnaround inside the hall.
  const returnLeg=path.slice(0,-1).reverse();
  const trips=name==='hall'||name==='crown' ? [[...path,...returnLeg]] : [path,[...path].reverse()];
  for(const route of trips){
   const result=walk(route,low?30:60);
   assert.equal(result.marks.length,route.length-1,name+' blocked '+JSON.stringify(result.marks.at(-1)));
   assert.equal(result.count,0,name+' lost footing '+JSON.stringify(result.err[0]));
   if(name==='hall')for(const {actual} of result.marks)assert.ok(Math.abs(actual[2]-F.SKULL.y)<.15);
   if(name==='crown')for(const {actual} of result.marks)assert.ok(actual[2]>F.SKULL.y+31.5);
   for(const {goal,actual,n} of result.marks)assert.ok(n<3600&&Math.hypot(goal[0]-actual[0],goal[1]-actual[1])<.16);
  }
 }
 const shelf=scene.getObjectByName('skull_hillside'),bone=scene.getObjectByName('skull_bone');
 shelf.updateWorldMatrix(true,false);bone.updateWorldMatrix(true,false);
 for(const x of [86,90,94])for(const z of [183,186,188,190]){
  const ray=new T.Raycaster(new T.Vector3(x,190,z),new T.Vector3(0,-1,0));
  const roof=ray.intersectObject(shelf,false)[0],skull=ray.intersectObject(bone,false)[0];
  assert.ok(roof&&skull&&roof.point.y>skull.point.y+1,'crown must sit inside ridge at '+[x,z]);
  F.setLayer(roof.point.y);
  assert.ok(Math.abs(floor.groundAt(x,z)-roof.point.y)<.08,'walkable limestone at '+[x,z]);
 }
 F.setLayer(null);
 const {G,X0,Z0,CH}=F.TERRAIN,meshes=new Map();
 for(const path of [west,link,east,south])for(let k=1;k<path.length;k++){
  const [a,b]=path[k-1],[c,d]=path[k],len=Math.hypot(c-a,d-b);
  for(let s=0;s<len;s+=.5)for(const off of [-1.4,0,1.4]){
   const x=a+((c-a)*s+(d-b)*off)/len,z=b+((d-b)*s-(c-a)*off)/len;
   const i=Math.floor((x-X0)/(CH*G)),j=Math.floor((z-Z0)/(CH*G)),key=i+','+j;
   if(!meshes.has(key))meshes.set(key,F.chunkGeo(i,j,low?2:1));
   const h=F.H(x,z),surface=renderedTreeGround(meshes.get(key),x,z);
   assert.ok(Math.abs(h-surface)<.12,'mesh mismatch at '+[x,z]);
   if(Math.hypot(x-t.x,z-t.z)>11){
    F.setLayer(h);
    assert.ok(!F.hitCollider(x,z),'obstacle at '+[x,z]);
   }
  }
 }
 for(const m of meshes.values())m.dispose();
 const ci=Math.floor((t.x-X0)/(CH*G)),cj=Math.floor((t.z-Z0)/(CH*G));
 const far=F.chunkGeo(ci,cj,low?8:4);
 assert.ok(Math.abs(renderedTreeGround(far,t.x,t.z)-t.y)<.01,'distant tower needs solid ground');
 far.dispose();
});
