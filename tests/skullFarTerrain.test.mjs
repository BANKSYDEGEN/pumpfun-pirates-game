import test from 'node:test';import assert from 'node:assert/strict';
import {register} from 'node:module';register('./helpers/threeLoader.mjs',import.meta.url);
globalThis.location={search:'?coast=1'};
const T=await import('three');const F=await import('../js/island/foot.js');
const {createSkullGate}=await import('../js/island/skullGate.js');
const {makeSkullRockIndex}=await import('../js/island/skullCaveArt.js');
const S=F.SKULL,h=F.TERRAIN,ci=Math.floor((S.x-h.X0)/(h.G*h.CH)),cj=Math.floor((S.z-h.Z0)/(h.G*h.CH));
function mesh(g){const o=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));o.updateMatrixWorld(true);return o;}
const gate=createSkullGate(true,S,{value:0});gate.group.updateMatrixWorld(true);
const bone=gate.group.getObjectByName('skull_bone');
const terrains=[1,4,8].map(step=>mesh(F.chunkGeo(ci,cj,step)));
function visible(x,z,y){
 const o=new T.Vector3(x,y,z),c=new T.Vector3(S.x,S.y+18,S.z);
 assert.ok(F.H(x,z)<0,'offshore');
 const d=c.clone().sub(o).normalize(),r=new T.Vector3().crossVectors(d,new T.Vector3(0,1,0)).normalize(),up=new T.Vector3().crossVectors(r,d).normalize(),ray=new T.Raycaster(),counts=[0,0,0];
 for(let v=-14;v<=14;v+=2)for(let u=-14;u<=14;u+=2){
  ray.set(o,c.clone().addScaledVector(r,u).addScaledVector(up,v).sub(o).normalize());
  const a=ray.intersectObject(bone,false)[0];if(!a)continue;
  terrains.forEach((g,i)=>{const b=ray.intersectObject(g,false)[0];if(!b||b.distance>a.distance+.005)counts[i]++;});
 }
 return counts;
}
test('offshore ship heights retain the near mountain shoulder at both distant terrain steps',()=>{
 for(const p of [[-300,188,12],[-300,120,20],[400,188,12],[550,-200,12]]){
  const counts=visible(...p);
  // The ridge now encloses the temples. Only the forward sea view
  // should expose most of the carving. Keep the same LOD tolerances.
  const inset=F.MAP_PATHS().areas.some(path=>path.id==='yellow_west');
  if(inset&&p[1]>=120)assert.ok(counts[0]>0&&counts[0]<60,JSON.stringify({p,counts}));
  else assert.ok(counts[0]>60);
  for(const n of counts.slice(1))assert.ok(Math.abs(n-counts[0])<=3,JSON.stringify({p,counts}));
 }
 assert.ok(terrains[1].geometry.index.count/3<=1900);
 assert.ok(terrains[2].geometry.index.count/3<=1500);
});
test('the hillside leaves the mouth open on foot and at both sailing distances',()=>{
 for(const g of terrains)for(const dx of [-1.4,0,1.4])for(const dy of [1,2.2]){
  const r=new T.Raycaster(new T.Vector3(S.x+dx,S.y+dy,S.z-13),new T.Vector3(0,0,1),0,21);
  assert.equal(r.intersectObject(g,false).length,0,'terrain through the hall entrance');
 }
});
test('distant shoulder uses native edited heights, not a baked visual mountain',()=>{
 const x=80,z=208,q=h.IDX(...h.cell(x,z)),before=F.H(x,z),old=h.dump()[q]||0;
 try {h.set([[q,h.brushDelta(q,before+2)]]);const g=F.chunkGeo(ci,cj,8),p=g.attributes.position;let seen=false;
 for(let i=0;i<p.count;i++)if(p.getX(i)===x&&p.getZ(i)===z&&Math.abs(p.getY(i)-F.H(x,z))<.001)seen=true;
 assert.ok(seen&&Math.abs(F.H(x,z)-before-2)<.01);g.dispose();
 }finally{h.set([[q,old/100]]);}
});
test('desktop remote jaw halves sailing draw geometry while retaining the exact near collision',async()=>{
 const index=makeSkullRockIndex(),g=createSkullGate(false,S,{value:0},index);
 const base=g.group.getObjectByName('skull_jaw'),remote=g.group.getObjectByName('skull_jaw_far');
 const h0=index.top(3,6,30),blocked=index.overlaps(0,9,.035,1.7);
 const triangles=()=>g.group.children.filter(o=>o.visible).reduce((n,o)=>n+o.geometry.index.count/3,0);
 g.update({x:-300,z:188},false);assert.ok(remote.visible&&!base.visible);assert.equal(triangles(),12992);
 await g.detail();g.update(S,false);assert.ok(base.visible&&!remote.visible);const high=triangles();assert.ok(high>40000);
 g.update({x:-300,z:188},false);assert.equal(triangles(),12992);assert.equal(index.top(3,6,30),h0);assert.equal(index.overlaps(0,9,.035,1.7),blocked);
 g.update(S,false);assert.equal(triangles(),high);
});

test('an old-reference roof beyond the saved brush range is not flattened by a new stroke',()=>{
 const q=h.IDX(...h.cell(84,208)),before=F.H(84,208);
 assert.ok(before-h.base(q)>28);
 assert.equal(h.brushDelta(q,before+2),0);
 assert.equal(F.H(84,208),before);
});
