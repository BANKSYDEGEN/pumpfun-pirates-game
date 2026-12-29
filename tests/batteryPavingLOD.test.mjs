import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
globalThis.location={search:'?coast=1',href:'http://local/'};
globalThis.ProgressEvent??=class extends Event{constructor(t,o){super(t);Object.assign(this,o);}};
const root=new URL('../',import.meta.url),T=await import('three');
const {loadBattery,dressBatteryPaving}=await import('../js/island/plazaShops.js');
const {LIB_ID}=await import('../js/island/libTex.js');
const {hillWorks,stairTreadAt}=await import('../js/island/batteryWorks.js');
test('far and phone GLBs use the neutral staircase limestone family and the static draw budget; the authored ramp takes over the old strip',async()=>{
 T.DefaultLoadingManager.setURLModifier(u=>u.startsWith('http')?u:'http://local/'+u);
 const orig=fetch;globalThis.fetch=async r=>{const u=typeof r==='string'?r:r.url;assert.ok(u.startsWith('http://local/'));return new Response(readFileSync(new URL(u.slice(13),root)));};
 try {
  for(const low of [false,true]){
   const K=await loadBattery(low);assert.ok(K);
   const g=K.lods.at(-1),m=new T.Mesh(g),{uv:U,color:C}=g.attributes;
   assert.ok(g.index.count/3>0 && g.index.count/3<=8712,'far/phone static draw stays inside the original ceiling');
   if(!low)assert.ok(K.lods[0].index.count/3>g.index.count/3 && K.lods[0].index.count/3<=34258,'near remains more detailed without raising the previous ceiling');
   for(const [x,z] of [[155,45],[150,34],[168,25],[179,12]]){
    const f=new T.Raycaster(new T.Vector3(x-160,35,z-42),new T.Vector3(0,-1,0)).intersectObject(m)[0]?.face;
    assert.ok(f);
    for(const i of [f.a,f.b,f.c]){
     assert.equal(Math.floor(U.getX(i)*16),0);
     assert.ok(C.getX(i)>.36&&C.getX(i)<.45);
     const a=g.attributes.aCourt,p=g.attributes.position;
     assert.equal(a.getZ(i),0,'exact stair lime layer');
     assert.ok(Math.abs(a.getX(i)-(p.getX(i)+160)/2.64)<.00002);
     assert.ok(Math.abs(a.getY(i)+(p.getZ(i)+42)/2.64)<.00002);
    }
   }
   // The approach now belongs entirely to the continuous town floor.
   for(const lod of K.lods)for(const x of [110.1,114.4,117,121.89])for(const z of [-3.71,-.25,0,3.55]){
    const ray=new T.Raycaster(new T.Vector3(x-160,2.73,z-42),new T.Vector3(0,-1,0),0,.25);
    assert.equal(ray.intersectObject(new T.Mesh(lod)).length,0,'no battery floor through the town cobbles');
   }
   const steps=hillWorks(low,[],[],true);steps.updateMatrixWorld(true);
   for(const [x,z] of [[126,0],[144,1],[151,-2],[170,0]]) {
    const y=stairTreadAt(x,z);
    assert.ok(Number.isFinite(y));
    const down=new T.Vector3(0,-1,0);
    const actual=new T.Raycaster(new T.Vector3(x,y+.28,z),down,0,.55).intersectObject(steps,true)[0];
    const obsolete=new T.Raycaster(new T.Vector3(x-160,y+.26,z-42),down,0,.5).intersectObject(m)[0];
    assert.ok(actual&&Math.abs(actual.point.y-y)<.028,'solid tread replaces the old strip');
    assert.equal(obsolete,undefined,'old flat GLB strip must not z-fight or poke through the steps');
   }
  }
 }finally{globalThis.fetch=orig;T.DefaultLoadingManager.setURLModifier(undefined);}
});
test('retagging preserves geometry, complete paver faces only and non-paving selectors',()=>{
 const g=new T.BufferGeometry(),y=21.004;
 for(const [k,a,s]of [['position',[0,y,0,2,y,0,2,y,1,3,y+.5,0,4,y,0,4,y,1],3],['normal',[0,1,0,0,1,0,0,1,0,0,1,0,0,0,1,0,1,0],3],['uv',[.1412,0,.1412,0,.1412,0,.1412,0,.066,0,.066,0],2],['color',Array.from({length:6},()=>[41/255,35/255,28/255]).flat(),3]])g.setAttribute(k,new T.Float32BufferAttribute(a,s));
 g.setIndex([0,1,2,3,4,5]);const old=g.clone();
 assert.equal(dressBatteryPaving(g),3);
 for(const a of ['position','normal'])assert.deepEqual(g.attributes[a].array,old.attributes[a].array);
 assert.deepEqual(g.index.array,old.index.array);
 assert.deepEqual(g.attributes.color.array.slice(9),old.attributes.color.array.slice(9));
 assert.deepEqual(g.attributes.uv.array.slice(6),old.attributes.uv.array.slice(6));
 for(const k of [0,1,2])assert.equal(Math.floor(g.attributes.uv.getX(k)*16),0);
 const mixed=old.clone();mixed.setIndex([0,1,2,2,3,4,3,4,5]);
 assert.equal(dressBatteryPaving(mixed),0,'a shared corner may never interpolate selectors');
 assert.deepEqual(mixed.attributes.uv.array,old.attributes.uv.array);
});
