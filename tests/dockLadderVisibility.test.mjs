import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
globalThis.location={search:'?coast=1'};
const PV=await import('../js/island/plazaTown.js');
const CO=await import('../js/island/coast.js');
const {ladderCatalog}=await import('../js/dock/ladders.js');
const {Kit,M}=await import('../js/island/kit.js');
const F=await import('../js/island/foot.js');
const ladders=ladderCatalog({PV});
const W=(k,g,c,mid,m,outline)=>k.add(g,c,{m,mat:mid,outline});
const options=(k,low,hasDockKit)=>({k,W,box:(...a)=>new T.BoxGeometry(...a),M,at:(x,z,yaw,f)=>k.at(M(x,0,z,yaw),f),low,hasDockKit});
test('mobile dock LOD and procedural fallback restore each catalogue ladder; high detailed GLB is not doubled',()=>{
 assert.equal(ladders.length,27);
 for(const [low,kit,expected] of [[true,true,27],[true,false,27],[false,false,27],[false,true,0]]){
  const k=new Kit();
  assert.equal(PV.buildDockRescueLadders(options(k,low,kit)).length,expected);
  assert.equal(k.pn,0,'numbered build-mode pieces unchanged');
  const keys=new Set(k.pieces.map(p=>p.key));
  assert.equal(keys.size,expected);
  assert.ok(k.b.size<=1,'no extra material batches');
  if(!expected)continue;
  const mesh=k.build({toon:new T.MeshBasicMaterial({vertexColors:true})},{}).children[0];
  assert.ok(mesh.geometry.attributes.position.count/3<7800);
  const ray=new T.Raycaster();
  for(const L of ladders){
   const key='rescue_ladder_'+L.id, item=mesh.userData.kitItems.get(key);
   assert.ok(item,key);
   assert.ok(item.box.max.y>=L.yTop+.6&&item.box.min.y<CO.FOOT_SWIM.seaY,key+' extends above deck and below water');
   // Actual ray against a middle rung from its swimming side; in the
   // central gap between stringers this can hit only a rung.
   const bottom=CO.FOOT_SWIM.seaY-1.2,r=bottom+.30+Math.round((L.yTop*.5-bottom-.30)/.32)*.32;
   const [x,z]=L.rung,[ox,oz]=L.out;
   ray.set(new T.Vector3(x+ox*.8,r,z+oz*.8),new T.Vector3(-ox,0,-oz));ray.far=1;
   assert.ok(ray.intersectObject(mesh).some(h=>Math.abs(h.point.x-x)<.09&&Math.abs(h.point.z-z)<.09),key+' visible rung');
  }
 }
});
test('real coast builder includes named ladder geometry in compact coast kit, with no new collider or outline',()=>{
 const k=F.buildCoast(new Proxy({}, {get:()=>[0,0,1,1]}),true,[],false);
 for(const L of ladders){
  const parts=k.pieces.filter(p=>p.key==='rescue_ladder_'+L.id);
  assert.ok(parts.length>=10,L.id);
  assert.ok(parts.every(p=>p.o===-1&&p.bucket==='toon'));
 }
});
