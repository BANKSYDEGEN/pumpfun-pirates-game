import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {instantiateFlightParrot,perchParrot,animateParrot,syncFlyingParrot,updateFlyingParrot,setParrotWorld,disposeFlyingParrot} from '../js/parrotFlight.js';
import {createAboardParrot} from '../js/dock/aboardParrot.js';

T.TextureLoader.prototype.load=()=>new T.Texture();
const file=fs.readFileSync(new URL('../assets/pirates/items/v7/parrot_flight.glb',import.meta.url));
const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .register(()=>({name:'EXT_texture_webp',loadTexture:()=>Promise.resolve(new T.Texture())}))
  .parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
test('Rest resets flight posture. Primary, tail and head weights stay normalized and distinct',()=>{
 const bird=instantiateFlightParrot(gltf);
 const m=bird.getObjectByProperty('isSkinnedMesh',true);
 const {skinWeight:w,skinIndex:j}=m.geometry.attributes;
 const counts={};
 for(let i=0;i<w.count;i++){
   let sum=0;for(let k=0;k<4;k++){
     const a=w.getComponent(i,k);sum+=a;
     const name=m.skeleton.bones[j.getComponent(i,k)].name;
     counts[name]=(counts[name]||0)+a;
   }assert.ok(Math.abs(sum-1)<.009);
 }
 assert.ok(counts.tail>50&&counts.head>120);
 animateParrot(bird,1.1,{drive:1});
 assert.ok(bird.userData.flightBones.body.rotation.x>.9);
 assert.ok(bird.userData.toes.value>.9);
 perchParrot(bird,1.1);assert.equal(bird.userData.toes.value,0);
 assert.ok(Math.abs(bird.userData.flightBones.body.rotation.x)<.0001);
 bird.userData.dispose();
});
test('Idle bird lands and departs of its own accord. Repainting preserves animation and position',async()=>{
 const p={root:new T.Group(),parrotTrail:true};
 p.root.add(new T.Mesh(new T.BoxGeometry(.5,1.75,.3)));
 let loads=0;
 const load=async id=>{loads++;return instantiateFlightParrot(gltf,id);};
 try{
  setParrotWorld({ground:()=>0,water:()=>null,flightBlocked:()=>false});
  await syncFlyingParrot(p,'parrot_green',load);
  const b=p._flight;b.phase=1.7;b.initialized=false;
  let prev=0,rest=false,leaving=false,glide=false,flaps=false;
  for(let frame=0;frame<4000;frame++){
   const dt=[1/24,1/55,1/120][frame%3];
   updateFlyingParrot(p,dt);
   if(b.fold===1&&!rest){
     rest=true;
     b.bird.updateMatrixWorld(true);
     const mesh=b.bird.getObjectByProperty('isSkinnedMesh',true), pos=mesh.geometry.attributes.position;
     mesh.skeleton.update();
     let toe=Infinity,low=Infinity;
     for(let i=0;i<pos.count;i++){
       const y=mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(mesh.matrixWorld).y;
       low=Math.min(low,y);
       if(pos.getZ(i)>.01&&pos.getY(i)<-.15&&Math.abs(pos.getX(i))<.17)toe=Math.min(toe,y);
     }
     assert.ok(Math.abs(toe)<.012,'toes land on the surface '+toe);
     assert.ok(low>-.02,'feathers clear the floor '+low);
   }
   if(rest&&b.fold===0&&!b.perch)leaving=true;
   assert.ok(Math.abs(b.fold-prev)<.30);prev=b.fold;
   if(frame===90){
     const pos=b.wpos.clone();await syncFlyingParrot(p,'parrot_diamond',load);
     assert.equal(loads,1);assert.equal(p._flight,b);assert.ok(pos.equals(b.wpos));
   }
   if(leaving)break;
  }
  assert.ok(rest&&leaving);
  for(let i=0;i<800;i++){
    p.root.position.z+=.1;updateFlyingParrot(p,1/60);
    if(i>180&&b.glide>.62)glide=true;
    if(glide&&b.glide<.32)flaps=true;
  }
  assert.ok(glide&&flaps);
 }finally{disposeFlyingParrot(p);setParrotWorld(null);}
});
test('Temporary onboard load failure recovers without a new request every frame',async()=>{
 const ship=new T.Group(),walker=new T.Group(),body=new T.Group();
 ship.userData={body,captainRoute:{plan:{closetX:0,closetZ:0,floor:0}}};
 let count=0;
 const cage=createAboardParrot({load:async id=>{if(++count===1)throw Error('Offline');return instantiateFlightParrot(gltf,id);}});
 const tick=async t=>{cage.step({ship,walker,t,slot:'parrot_red',aboard:true});await new Promise(resolve=>setImmediate(resolve));};
 await tick(1);await tick(2);assert.equal(count,1);
 await tick(10);assert.equal(count,2);assert.equal(body.children.length,1);
 cage.clear();assert.equal(body.children.length,0);assert.equal(walker.userData.parrotStowed,false);
});

test('New dry sprint keeps both companions nearby without warping at 20, 30 and 60 Hz',async()=>{
 const url=new URL('../js/onfoot/pets.js',import.meta.url);
 // Isolate rendering and body contacts while retaining production movement and breadcrumb sampling.
 const moduleText=fs.readFileSync(url,'utf8')
  .replace(/import .* from '\.\.\/pirateItems.js';/,'const petMesh=async()=>null, petLayerTick=()=>{};')
  .replace(/import .* from '\.\/physics.js';/,'const newBody=()=>({y:0}), placeBody=()=>{}, stepBody=()=>{}, wadeFactor=()=>1;')
  .replace(/from '([^']+)'/g,(_,name)=>'from '+JSON.stringify(new URL(name,url).href));
 const {createPetFollower}=await import('data:text/javascript;base64,'+Buffer.from(moduleText).toString('base64'));
 for(const hz of [20,30,60]){
   const world={ground:()=>0,water:()=>null,blocked:()=>false};
   const walker={x:0,z:0,yaw:0};
   const cat=createPetFollower({scene:new T.Scene(),world});
   const p={root:new T.Group(),parrotTrail:true};
   p.root.add(new T.Mesh(new T.BoxGeometry(.5,1.75,.3)));
   setParrotWorld(world);
   try{
     await syncFlyingParrot(p,'parrot_red',async id=>instantiateFlightParrot(gltf,id));
     p._flight.phase=2.3;
     for(let i=0;i<45*hz;i++){
       const z=cat.state.z;
       walker.z+=11/hz;p.root.position.z=walker.z;
       cat.update(1/hz,walker,{petId:'pet_cat'});updateFlyingParrot(p,1/hz);
       if(i>hz){
         assert.ok(Math.abs(cat.state.z-z)<13/hz);
         assert.ok(Math.abs(cat.state.z-walker.z)<7);
         assert.ok(Math.abs(p._flight.wpos.z-walker.z)<8);
       }
     }
     cat.update(1/hz,walker,{petId:'none'});assert.equal(cat.active,false);
   }finally{cat.dispose();disposeFlyingParrot(p);setParrotWorld(null);}
 }
});
