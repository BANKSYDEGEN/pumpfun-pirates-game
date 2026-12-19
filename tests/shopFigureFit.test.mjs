import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {register} from 'node:module';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs',import.meta.url);
const {accessoryHeadSlots,accessoryPlasterIndex,castShopHead,fitStoreMerchant,MALE_SHOP_DISPLAYS}=await import('../js/island/plazaMannequins.js');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');

test('real High and Low store assets remove only the isolated Accessory plaster pieces', async()=>{
 for(const tier of ['', '_low']){
  const data=await readFile(new URL('../assets/island/plaza_shops'+tier+'.glb',import.meta.url));
  const gl=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
  gl.scene.updateMatrixWorld(true);
  const shop=gl.scene.getObjectByName('shop_clothes'),iv=shop.matrixWorld.clone().invert();
  for(const lod of shop.children){
   const i=+lod.name.at(-1), slots=accessoryHeadSlots(i);
   const solid=lod.isMesh?lod:lod.children.find(o=>o.isMesh&&o.material.name==='plaza_solid');
   if(!solid)continue;
   const geo=solid.geometry, matrix=iv.clone().multiply(solid.matrixWorld);
   const cut=accessoryPlasterIndex(geo,matrix,slots);
   if(i===2){assert.equal(cut,null);continue;}
   const counts=i===0?[80,80,80,80,196]:[20,20,76];
   assert.deepEqual(Array.from(cut.removed),counts);
   assert.equal(geo.index.count-cut.index.length,3*counts.reduce((s,n)=>s+n,0));
   // Kept triangles stay in original order with identical indices; all other
   // material primitives, vertex attributes, coordinates and UVs are untouched.
   let offset=0;
   for(let a=0;a<geo.index.count;a+=3)
    if(geo.index.getX(a)===cut.index[offset]&&geo.index.getX(a+1)===cut.index[offset+1]&&geo.index.getX(a+2)===cut.index[offset+2])offset+=3;
   assert.equal(offset,cut.index.length);
   assert.equal(slots.some(s=>s.female),true);
  }
 }
});

test('head casting clips the real neck plane rather than leaving hidden body triangles or a rig',()=>{
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([-.5,.68,0,.5,.68,0,0,.74,.1, -.1,.75,0,.1,1.08,0,0,1.25,.1],3));
 g.setAttribute('normal',new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1],3));
 g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,.5,1,0,0,1,0,.5,1],2));g.setIndex([0,1,2,3,4,5]);
 for(const female of [false,true]){
  const cut=castShopHead(g,female), p=cut.attributes.position;
  assert.deepEqual(Object.keys(cut.attributes).sort(),['normal','position','uv']);
  assert.equal(cut.index.count,6);
  assert.ok(cut.boundingBox.min.y >= -.001 && cut.boundingBox.max.y < .44);
  for(let i=0;i<p.count;i++)assert.ok(Math.abs(p.getX(i))<.2);
 }
});

test('merchant scale comes from live floor-to-crown bounds and does not alter its booth anchors',()=>{
 const expected=[[-5.5,-4.5],[6,-4.5]];
 for(const [i,d] of MALE_SHOP_DISPLAYS.ship_store.entries()){
  const root=new T.Group(), mesh=new T.Mesh(new T.BoxGeometry(.8,1.46,.4));
  mesh.position.y=.7;root.add(mesh);root.position.set(d.x,d.y,d.z);root.rotation.y=d.yaw;
  assert.equal(fitStoreMerchant(root,d.y,d.height),true);
  const b=new T.Box3().setFromObject(root,true);
  assert.ok(Math.abs(b.min.y)<1e-6);
  assert.ok(Math.abs(b.max.y-1.78)<1e-6);
  assert.deepEqual([root.position.x,root.position.z],expected[i]);
  assert.equal(root.rotation.y,d.yaw);
 }
});
