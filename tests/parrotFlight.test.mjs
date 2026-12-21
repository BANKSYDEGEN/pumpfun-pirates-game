import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {instantiateFlightParrot,perchParrot,PERCH_PITCH,PARROT_AI,animateParrot,colorParrot,flightPose,syncFlyingParrot,disposeFlyingParrot,updateFlyingParrot,setParrotWorld} from '../js/parrotFlight.js';
THREE.TextureLoader.prototype.load = () => new THREE.Texture();
const bytes=fs.readFileSync(new URL('../assets/pirates/items/v7/parrot_flight.glb',import.meta.url));const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(()=>({name:'EXT_texture_webp',loadTexture:()=>Promise.resolve(new THREE.Texture())})).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
test('compressed macaw: 2400 triangles, one draw call, seven articulated bones, one WebP atlas under 400KB',()=>{const b=instantiateFlightParrot(gltf);let calls=0,tris=0;b.traverse(o=>{if(o.isMesh){calls++;tris+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;assert.ok(o.material.map);}});assert.equal(calls,1);assert.equal(tris,2400);assert.ok(bytes.length<400000);assert.equal(Object.keys(b.userData.flightBones).length,7);animateParrot(b,0);const a=b.userData.flightBones.wing_L.rotation.z;animateParrot(b,.075);assert.notEqual(b.userData.flightBones.wing_L.rotation.z,a);
const mesh=b.getObjectByProperty('isSkinnedMesh',true), box=new THREE.Box3(), v=new THREE.Vector3();
for(const t of [0,.075,.15,.225]) {animateParrot(b,t);b.updateMatrixWorld(true);mesh.skeleton.update();box.makeEmpty();for(let i=0;i<mesh.geometry.attributes.position.count;i++)box.expandByPoint(mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld));const size=box.getSize(new THREE.Vector3());assert.ok(Math.max(size.x,size.y,size.z)<1.5,'flight rig remains bounded');}
b.userData.dispose();});
test('unlocked palette uniforms and material are instance-owned; all seven palettes preserve instance isolation',()=>{
 const a=instantiateFlightParrot(gltf),b=instantiateFlightParrot(gltf);const m=a.getObjectByProperty('isMesh',true),n=b.getObjectByProperty('isMesh',true);
 assert.notEqual(m.material,n.material);assert.equal(n.userData.flightTint.parrotTintOn.value,1);
 for(const c of ['red','blue','cockatoo','black','gold','diamond']) {colorParrot(a,'parrot_'+c);assert.equal(m.userData.flightTint.parrotTintOn.value,1);assert.equal(n.userData.flightTint.parrotTintOn.value,1);}
 const sh={vertexShader:'#include <begin_vertex>',uniforms:{},fragmentShader:'#include <map_fragment>'};m.material.onBeforeCompile(sh);assert.match(sh.fragmentShader,/texture2D\(parrotMask, vMapUv\)/);assert.ok(sh.uniforms.parrotBlue);colorParrot(a,'parrot_green');assert.equal(m.userData.flightTint.parrotTintOn.value,1);a.userData.dispose();b.userData.dispose();
});
test('independent companion: stays close, never on the pirate, leash + snap, offscreen hides but keeps flying',async()=>{
 const p={root:new THREE.Group()};p.root.add(new THREE.Mesh(new THREE.BoxGeometry(.5,1.75,.3),new THREE.MeshBasicMaterial()));
 await syncFlyingParrot(p,'parrot_green',async id=>instantiateFlightParrot(gltf,id));assert.ok(p._flight);setParrotWorld({ground:()=>0});
 const scene=new THREE.Scene();scene.add(p.root);const camera=new THREE.PerspectiveCamera(60,1,.01,500);camera.position.set(0,30,40);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
 let maxD=0,minClear=1e9;for(let i=0;i<1200;i++){updateFlyingParrot(p,1/30,camera);const w=p._flight.wpos;const d=Math.hypot(w.x,w.z);maxD=Math.max(maxD,d);if(d<PARROT_AI.clear)minClear=Math.min(minClear,w.y);assert.ok(w.y>=1.09);}
 assert.ok(maxD>4,'roams away from the pirate, not a tight orbit');assert.ok(maxD<24,'stays leashed');assert.ok(minClear>=2.8||minClear===1e9,'never sits on the pirate');
 p.root.position.set(200,0,0);p.root.updateMatrixWorld(true);updateFlyingParrot(p,1/30,camera);assert.ok(p._flight.wpos.distanceTo(new THREE.Vector3(200,0,0))<10,'snaps back after fast travel');
 camera.lookAt(0,0,-500);camera.updateMatrixWorld(true);const before=p._flight.wpos.clone();updateFlyingParrot(p,1/30,camera);assert.equal(p._flight.bird.visible,false);assert.ok(!p._flight.wpos.equals(before),'AI keeps running offscreen');
 disposeFlyingParrot(p);assert.equal(p._flight,null);setParrotWorld(null);});

test('cage rest pose stays upright, folded and bounded through lively idle actions',()=>{
 const bird=instantiateFlightParrot(gltf);bird.scale.setScalar(.76);
 const mesh=bird.getObjectByProperty('isSkinnedMesh',true), v=new THREE.Vector3();
 assert.ok(Math.abs(PERCH_PITCH)<.2,'already upright GLB must not be tipped backwards');
 const poses=new Set();
 for(let t=0;t<90;t+=.25){
  perchParrot(bird,t,1.73);bird.updateMatrixWorld(true);mesh.skeleton.update();
  poses.add(bird.userData.flightBones.wing_L.quaternion.toArray().map(x=>x.toFixed(2)).join(','));
  assert.ok(Math.abs(bird.userData.perchShuffle)<=.066);
  for(let i=0;i<mesh.geometry.attributes.position.count;i++){
   mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
   assert.ok(Math.hypot(v.x-.02,v.z+bird.userData.perchShuffle)<.45,'feathers clear cage bars');
   assert.ok(v.y+1.763>1.17 && v.y+1.763<2.25,'tail clears tray, head clears dome');
  }
 }
 assert.ok(poses.size>20,'varied wing flicks, stretch and ruffle, not a frozen bird');bird.userData.dispose();
});

// Meshy exports UV-split vertices. Decimating those islands separately used to
// leave 3,810 open edges: visible triangular holes across the wings and back.
test('macaw surface stays joined across UV seams after mobile decimation',()=>{
 const bird=instantiateFlightParrot(gltf), mesh=bird.getObjectByProperty('isSkinnedMesh',true);
 const g=mesh.geometry, p=g.attributes.position, ids=new Map(), welded=[];
 for(let i=0;i<p.count;i++){
  const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(5)).join(',');
  if(!ids.has(key))ids.set(key,ids.size);welded[i]=ids.get(key);
 }
 const edges=new Map(), index=g.index;
 for(let i=0;i<index.count;i+=3){
  const tri=[0,1,2].map(k=>welded[index.getX(i+k)]);
  for(let k=0;k<3;k++){
   const a=tri[k],b=tri[(k+1)%3];if(a===b)continue;
   const key=a<b?`${a},${b}`:`${b},${a}`;edges.set(key,(edges.get(key)||0)+1);
  }
 }
 assert.ok([...edges.values()].filter(n=>n===1).length<64,'wings and torso must not be a collection of disconnected triangles');
 assert.equal(mesh.material.side,THREE.DoubleSide);assert.equal(mesh.material.transparent,false);assert.equal(mesh.material.alphaTest,0);
 bird.userData.dispose();
});

test('owner pace/turn stay leashed and glide/bank/pitch are bounded with real articulated model',async()=>{
 const p={root:new THREE.Group()}; p.root.add(new THREE.Mesh(new THREE.BoxGeometry(.5,1.75,.3)));
 await syncFlyingParrot(p,'parrot_blue',async id=>instantiateFlightParrot(gltf,id));
 const b=p._flight; b.phase=1.7; b.seed=127; b.initialized=false;
 let pairs=0,groundProbes=0,maxStep=0,minHeading=0,maxHeading=0,near=0;
 setParrotWorld({ground:()=>{groundProbes++;return 0;},blocked:()=>{pairs++;return false;}});
 let last=b.wpos.clone(); let lastGlide=0,maxGlideDelta=0,deltaTurns=0;
 for(let i=0;i<900;i++){
  const dt=i%2===0?1/25:1/70;
  const heading=i<310?0:i<640?Math.PI/2:Math.PI;
  const speed=i>100&&i<680?4:0;
  p.root.rotation.y=heading; p.root.position.x+=Math.sin(heading)*speed*dt; p.root.position.z+=Math.cos(heading)*speed*dt;
  updateFlyingParrot(p,dt);
  maxStep=Math.max(maxStep,last.distanceTo(b.wpos));
  maxGlideDelta=Math.max(maxGlideDelta,Math.abs(b.glide-lastGlide));lastGlide=b.glide;
  minHeading=Math.min(minHeading,b.heading);maxHeading=Math.max(maxHeading,b.heading);
  assert.ok(Math.abs(b.bank)<.66&&Math.abs(b.pitch)<.45&&b.wpos.y>=1.09);
  const d=Math.hypot(b.wpos.x-p.root.position.x,b.wpos.z-p.root.position.z);
  assert.ok(d<13,'no disengagement during ordinary gait and changes of direction');
  if(d<6)near++;
  last.copy(b.wpos);
 }
 assert.ok(maxStep<1.5&&maxGlideDelta<.28,'no per-frame velocity or glide snap while following');
 assert.ok(maxHeading-minHeading>2.5&&near>700);
 assert.ok(pairs<260&&groundProbes<290,`bounded probes at normal game rate ${pairs}/${groundProbes}`);
 disposeFlyingParrot(p);setParrotWorld(null);
});

test('rejected sample clears its movement credit; hull/house hide without work and exit launches again',async()=>{
 const p={root:new THREE.Group()}; p.root.add(new THREE.Mesh(new THREE.BoxGeometry(.5,1.75,.3)));
 await syncFlyingParrot(p,'parrot_red',async id=>instantiateFlightParrot(gltf,id));
 const b=p._flight; b.phase=1.7; b.initialized=false;
 let probes=0,blockedCalls=0,allow=true;
 const classes=new Set();
 globalThis.document={hidden:false,documentElement:{classList:{contains:id=>classes.has(id)}}};
 try{
  setParrotWorld({ground:()=>{probes++;return 0;},blocked:()=>{blockedCalls++;return !allow;}});
  updateFlyingParrot(p,.05); assert.ok(b.bird.visible&&b.launch>0);
  allow=false; b.avoidIn=0;
  const before=b.wpos.clone();
  for(let i=0;i<90;i++)updateFlyingParrot(p,1/60);
  assert.equal(b.wpos.x,before.x); assert.equal(b.wpos.z,before.z);
  assert.ok(blockedCalls<=17,'fall back to bounded probes while blocked');
  allow=true;
  for(const id of ['pfp-inhull','pfp-inhouse']){
   const counts=[probes,blockedCalls]; classes.add(id);
   for(let i=0;i<30;i++)updateFlyingParrot(p,1/30);
   assert.deepEqual([probes,blockedCalls],counts);
   assert.equal(b.bird.visible,false);assert.equal(b.initialized,false);
   classes.delete(id);updateFlyingParrot(p,1/30);assert.ok(b.bird.visible&&b.launch>.7);
  }
 }finally{delete globalThis.document;disposeFlyingParrot(p);setParrotWorld(null);}
});

test('airborne collider is optional and deliberately ignores walker-only restrictions at sea',async()=>{
 const p={root:new THREE.Group()};
 p.root.add(new THREE.Mesh(new THREE.BoxGeometry(.5,1.75,.3)));
 let walked=0,flew=0;
 try {
  setParrotWorld({ground:()=>-18,blocked:()=>{walked++;return true;},flightBlocked:(x,z,px,pz,y)=>{flew++;assert.ok([x,z,px,pz,y].every(Number.isFinite));return false;}});
  await syncFlyingParrot(p,'parrot_red',async id=>instantiateFlightParrot(gltf,id));
  const b=p._flight, start=b.wpos.clone();
  for(let i=0;i<360;i++){p.root.position.z+=.14;updateFlyingParrot(p,1/30);}
  assert.equal(walked,0);assert.ok(flew>85&&flew<=122);
  assert.ok(b.wpos.distanceTo(start)>35);
  assert.ok(b.wpos.distanceTo(p.root.position)<11);
 }finally{disposeFlyingParrot(p);setParrotWorld(null);}
});

test('ground trail keeps a stable trailing flank at both walk and run pace',async()=>{
 for(const hz of [30,60,120]){
  const p={root:new THREE.Group(),parrotTrail:true};
  p.root.add(new THREE.Mesh(new THREE.BoxGeometry(.5,1.75,.3)));
  try{
   setParrotWorld({ground:()=>0,water:()=>null});
   await syncFlyingParrot(p,'parrot_green',async id=>instantiateFlightParrot(gltf,id));
   const b=p._flight, dt=1/hz; b.phase=1.7;
   for(const speed of [4.2,9.6]){
    let min=Infinity,max=0;
    for(let i=0;i<7*hz;i++){
     p.root.position.z+=speed*dt;
     // Intentionally rotate the character away from the movement. Course,
     // not camera/aim changes, must determine the follower's shoulder.
     p.root.rotation.y=Math.sin(i/hz*8)*Math.PI;
     const before=b.wpos.clone();
     updateFlyingParrot(p,dt);
     assert.ok(b.wpos.distanceTo(before)<(PARROT_AI.sprint+1)*dt);
     if(i<4*hz)continue;
     assert.equal(b.followTrail,true);
     const lag=p.root.position.z-b.wpos.z;
     min=Math.min(min,lag);max=Math.max(max,lag);
     assert.ok(b.wpos.x>1 && b.wpos.x<2.2,'keeps the same flank rather than weaving across the player');
     assert.ok(b.wpos.y>2.3&&b.wpos.y<3.4,'keeps above the pirate and ground crew');
    }
    assert.ok(min>(speed>8?3.8:2.65)&&max<(speed>8?5.3:4.2), `trailing gap ${min.toFixed(2)}–${max.toFixed(2)}m at ${speed}m/s, ${hz}hz`);
   }
  }finally{disposeFlyingParrot(p);setParrotWorld(null);}
 }
});

test('land parrot rounds a corner, recovers a U-turn, then settles nearby and takes off to follow',async()=>{
 const p={root:new THREE.Group(),parrotTrail:true};
 p.root.add(new THREE.Mesh(new THREE.BoxGeometry(.5,1.75,.3)));
 // A shoulder-building corner: both legs of the walk are clear but a
 // direct cut across the corner would enter the blocker.
 const wall=(x,z)=>x>2.2&&z<18.9&&z>11;
 let rejected=0,maxGap=0;
 try{
  setParrotWorld({ground:()=>0,water:()=>null,flightBlocked:(x,z)=>{const hit=wall(x,z);if(hit)rejected++; return hit;}});
  await syncFlyingParrot(p,'parrot_green',async id=>instantiateFlightParrot(gltf,id));
  const b=p._flight,dt=1/60;
  const move=(x,z,n)=>{ for(let i=0;i<n;i++){
   p.root.position.x+=x*dt;p.root.position.z+=z*dt;
   p.root.rotation.y=x||z?Math.atan2(x,z):p.root.rotation.y;
   const old=b.wpos.clone();updateFlyingParrot(p,dt);
   maxGap=Math.max(maxGap,Math.hypot(p.root.position.x-b.wpos.x,p.root.position.z-b.wpos.z));
   assert.ok(!wall(b.wpos.x,b.wpos.z),'bird cannot take the shortcut through the wall');
   assert.ok(b.wpos.distanceTo(old)<.38,'no teleport during corner or reversal');
   if(Math.hypot(p.root.position.x-b.wpos.x,p.root.position.z-b.wpos.z)<PARROT_AI.clear)
    assert.ok(b.wpos.y>=2.8,'on a doubled-back path the bird keeps clear over the head');
  }};
  move(0,4.2,300);move(4.2,0,300);
  assert.ok(p.root.position.x-b.wpos.x>2.65,'reacquires the trailing flank after a corner');
  move(-4.2,0,200);
  assert.ok(b.wpos.x-p.root.position.x>2.65,'reacquires the trailing flank after doubling back');
  move(0,0,900);
  assert.equal(b.perch?.stage,'rest');assert.ok(Math.hypot(p.root.position.x-b.wpos.x,p.root.position.z-b.wpos.z)<3);
  const perched=b.wpos.clone();
  move(4.2,0,115);
  assert.equal(b.perch,null);
  assert.ok(p.root.position.x-b.wpos.x>1.5 && b.wpos.distanceTo(perched)>1.2);
  assert.ok(maxGap<9,`largest turn gap ${maxGap.toFixed(2)}m, ${rejected} avoided steps`);
 }finally{disposeFlyingParrot(p);setParrotWorld(null);}
});

test('swim, deep dive and boat transition drop shore breadcrumbs and retain surface clearance',async()=>{
 const p={root:new THREE.Group(),parrotTrail:true};
 p.root.add(new THREE.Mesh(new THREE.BoxGeometry(.5,1.75,.3)));
 const dt=1/60;
 let water=false,t=0;
 const surface=(x,z)=>water ? 2+Math.sin(t*3+x*.17+z*.3)*.85 : null;
 try{
  setParrotWorld({ground:()=>water?-36:0,water:surface});
  await syncFlyingParrot(p,'parrot_red',async id=>instantiateFlightParrot(gltf,id));
  const b=p._flight;
  for(let i=0;i<300;i++){p.root.position.z+=4.2*dt;updateFlyingParrot(p,dt);}
  assert.ok(b.followTrail);
  for(const [stage,height,pace] of [['swim',.9,5.55],['dive',-25,4.2],['canoe',2.8,7],['boat',8.5,9.6]]){
   water=true;p.parrotTrail=false;
   for(let i=0;i<240;i++){
    t+=dt;p.root.position.z+=pace*dt;p.root.position.y=height;updateFlyingParrot(p,dt);
    assert.equal(b.followTrail,false,stage);assert.equal(b.trail.trail.length,0,stage);
    assert.ok(b.wpos.y>=surface(b.wpos.x,b.wpos.z)+1.35-1e-8,stage);
    assert.equal(b.perch,null,stage);
   }
   assert.ok(Math.hypot(b.wpos.x-p.root.position.x,b.wpos.z-p.root.position.z)<10,stage);
  }
  water=false;p.parrotTrail=true;p.root.position.y=0;
  for(let i=0;i<360;i++){p.root.position.z+=4.2*dt;updateFlyingParrot(p,dt);}
  assert.ok(p.root.position.z-b.wpos.z>2.65,'resumes trailing after going ashore again');
 }finally{disposeFlyingParrot(p);setParrotWorld(null);}
});

test('trail stays within the normal behind-player camera on desktop and portrait',async()=>{
 for (const [aspect,fov] of [[1280/720,55],[390/844,78]]){
  const p={root:new THREE.Group(),parrotTrail:true};
  p.root.add(new THREE.Mesh(new THREE.BoxGeometry(.5,1.75,.3)));
  const cam=new THREE.PerspectiveCamera(fov,aspect,.5,9000), dt=1/60, pitch=.28, dist=7;
  try {
   setParrotWorld({ground:()=>0,water:()=>null});
   await syncFlyingParrot(p,'parrot_blue',async id=>instantiateFlightParrot(gltf,id));
   for(const pace of [4.2,9.6]){
    cam.fov = fov + (pace>8 ? 6 : 0);cam.updateProjectionMatrix();
    for(let i=0;i<390;i++){
     const o=p.root.position; o.z+=pace*dt;
     cam.position.set(o.x,1.7+Math.sin(pitch)*dist,o.z-Math.cos(pitch)*dist);
     cam.lookAt(o.x,1.5,o.z);cam.updateMatrixWorld(true);
     updateFlyingParrot(p,dt,cam);
     if(i>=330)assert.ok(p._flight.bird.visible,`normal camera @ ${aspect.toFixed(2)} aspect and speed ${pace}`);
    }
   }
  }finally{disposeFlyingParrot(p);setParrotWorld(null);}
 }
});
