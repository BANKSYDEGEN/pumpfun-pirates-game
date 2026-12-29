import {register} from 'node:module';import assert from 'node:assert/strict';import test from 'node:test';register('./helpers/threeLoader.mjs',import.meta.url);globalThis.location=new URL('http://localhost/?coast=1');
const T=await import('three');const F=await import('../js/island/foot.js'),CO=await import('../js/island/coast.js'),B=await import('../js/island/battery.js'),{hillWorks,onTerrace}=await import('../js/island/batteryWorks.js');
const route=[[174,0],[177.57,0],[180,2.5],[180,8],[176,22],[169,30],[165,36]];
test('both staircase shoulders and the full gun apron are continuous limestone grades at Low and High',()=>{
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,.4);
 for(const low of [true,false]){const mesh=hillWorks(low,B.GUNS,route,true);mesh.updateMatrixWorld(true);let n=0;const tris=mesh.getObjectByName('cannon_hill_masonry').geometry.index.count/3;assert.ok(tris<=(low?5600:9800));
 for(let x=137.8;x<190.2;x+=.8)for(let z=5.6;z<65.61;z+=.8){if(!onTerrace(x,z)||Math.hypot(x-160,z-42)<20.3)continue;
  ray.ray.origin.set(x,21.22,z);const hit=ray.intersectObject(mesh,true)[0]?.point.y;const h=F.H(...CO.t2w(x,z));assert.ok(Number.isFinite(hit)&&Math.abs(hit-h)<.071,`terrace at ${low} ${x} ${z}: ${hit}/${h}`);assert.ok(B.pave(x,z)>.89,'paved texture reaches the whole crown');assert.equal(B.clearAt(x,z),2,'no vegetation on paved crown');n++;}
 assert.ok(n>2200);
 }
});
test('saved terrain edits still override the new floor grade, and the unpaved cliffs remain terrain',()=>{
 const pos=CO.t2w(146,18),g=F.TERRAIN; {const i=Math.floor((pos[0]-g.X0)/g.G),j=Math.floor((pos[1]-g.Z0)/g.G);const ids=[g.IDX(i,j),g.IDX(i+1,j),g.IDX(i,j+1),g.IDX(i+1,j+1)],orig=ids.map(q=>g.delta.get(q)||0);assert.equal(F.H(...pos),21);try{g.set(ids.map(q=>[q,2]));assert.ok(F.H(...pos)>22.5);}finally{g.set(ids.map((q,i)=>[q,orig[i]]));}}assert.equal(onTerrace(160,70),false);assert.equal(onTerrace(125,15),false);assert.equal(B.pave(120,20),0);
});
