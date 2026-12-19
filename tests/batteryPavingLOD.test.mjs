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
test('far and phone assets use warm cobbles across the battery ring, gate landing, apron and ramp',async()=>{
 T.DefaultLoadingManager.setURLModifier(u=>u.startsWith('http')?u:'http://local/'+u);
 const orig=fetch;globalThis.fetch=async r=>{const u=typeof r==='string'?r:r.url;assert.ok(u.startsWith('http://local/'));return new Response(readFileSync(new URL(u.slice(13),root)));};
 try {
  for(const low of [false,true]){
   const K=await loadBattery(low);assert.ok(K);
   const g=K.lods.at(-1),m=new T.Mesh(g),{uv:U,color:C}=g.attributes;
   assert.equal(g.index.count/3,8712);
   if(!low)assert.equal(K.lods[0].index.count/3,34258);
   for(const [x,z] of [[155,45],[150,34],[168,25],[179,12],[117,0],[144,1]]){
    const f=new T.Raycaster(new T.Vector3(x-160,35,z-42),new T.Vector3(0,-1,0)).intersectObject(m)[0]?.face;
    assert.ok(f);
    for(const i of [f.a,f.b,f.c]){
     assert.equal(Math.floor(U.getX(i)*16),LIB_ID.cobble);
     assert.ok(C.getX(i)>.42&&C.getX(i)<.56);
    }
   }
  }
 }finally{globalThis.fetch=orig;T.DefaultLoadingManager.setURLModifier(undefined);}
});
test('retagging keeps terrain/geometry and non-paving surfaces unchanged',()=>{
 const g=new T.BufferGeometry(),y=21.004;
 for(const [k,a,s]of [['position',[0,y,0,2,y,0,3,y+.5,0,4,y,0],3],['normal',[0,1,0,1,0,0,0,1,0,0,1,0],3],['uv',[.1412,0,.1412,0,.1412,0,.066,0],2],['color',Array.from({length:4},()=>[41/255,35/255,28/255]).flat(),3]])g.setAttribute(k,new T.Float32BufferAttribute(a,s));
 g.setIndex([0,1,2,0,2,3]);const old=g.clone();
 assert.equal(dressBatteryPaving(g),1);
 for(const a of ['position','normal'])assert.deepEqual(g.attributes[a].array,old.attributes[a].array);
 assert.deepEqual(g.index.array,old.index.array);
 assert.deepEqual(g.attributes.color.array.slice(3),old.attributes.color.array.slice(3));
});
