import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {attachNativeCrew,nativeCrewDiagnostics} from '../js/crewNativeV7.js';
import {PirateGLB} from '../js/pirateGLB.js';
const next=()=>new Promise(r=>setImmediate(r));
function fixture(t,low){
 let now=1000,templates=0,allocated=0,disposed=0,drawsFreed=0,matsFreed=0,skeletonsFreed=0;
 const idle=[],states=[],scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.1,1500),renderer={info:{render:{frame:0}}};
 const oldDoc=globalThis.document,oldIdle=globalThis.requestIdleCallback,oldPerf=globalThis.performance;
 globalThis.document={hidden:false};globalThis.requestIdleCallback=fn=>idle.push(fn);
 Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>now}});
 t.mock.method(PirateGLB,'create',async()=>{templates++;const root=new T.Group(),head=new T.Bone(),geo=new T.BoxGeometry(1,2,1);head.name='head';
  const count=geo.attributes.position.count;geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Uint16Array(count*4),4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(Array.from({length:count*4},(_,i)=>+(i%4===0)),4));
  const body=new T.SkinnedMesh(geo,new T.MeshBasicMaterial());root.add(body);body.add(head);body.bind(new T.Skeleton([head]));
  // Synthetic small local body uses actual Three.js rig + skeleton + palette allocation; network wardrobe fetch omitted.
  return {v7:true,root,copyStandingBounds(out){return out.setFromObject(root)},clips:{idle:new T.AnimationClip('idle',1,[])},_faceTick(){}};});
 function add(z,v,owner=false){
  const geom=new T.BoxGeometry(1,2,1);geom.setAttribute('aPart',new T.Float32BufferAttribute(new Float32Array(geom.attributes.position.count),1));
  const u=Object.fromEntries(['uNativeCrew','uT','uGap','uFireP','uFireS','uHit'].map(k=>[k,{value:0}]));
  const mesh=new T.Mesh(geom,new T.ShaderMaterial({uniforms:u}));const lod=new T.LOD();lod.addLevel(mesh,0);lod.addLevel(new T.Object3D(),900);lod.position.z=z;lod.userData.pfpLocalShip=owner;scene.add(lod);
  const seat={v,info:[0,1,0,0],o:[0,0,0]};const state=attachNativeCrew(lod,mesh,[seat],low);states.push(state);mesh.onBeforeRender(renderer,scene,camera);return state;
 }
 const seen=new Set();
 function frame(z,advance=16){now+=advance;camera.position.set(0,0,z);camera.lookAt(0,0,z-10);camera.updateMatrixWorld();scene.updateMatrixWorld();renderer.info.render.frame++;scene.onBeforeRender(renderer,scene,camera);for(const s of states)for(const b of s.batches){if(!seen.has(b.palette)){seen.add(b.palette);allocated++;b.palette.addEventListener('dispose',()=>disposed++);for(const draw of b.draws){draw.addEventListener('dispose',()=>drawsFreed++);for(const mat of [].concat(draw.material))mat.addEventListener('dispose',()=>matsFreed++);}for(const a of b.actors){const dispose=a.skeleton.dispose.bind(a.skeleton);a.skeleton.dispose=()=>{skeletonsFreed++;dispose();};}}}}
 async function drain(z){for(const fn of idle.splice(0))fn();await next();frame(z);}
 t.after(()=>{for(const s of states)if(!s.disposed)s.group.userData.dispose();globalThis.document=oldDoc;globalThis.requestIdleCallback=oldIdle;Object.defineProperty(globalThis,'performance',{configurable:true,value:oldPerf});assert.equal(nativeCrewDiagnostics().states.length,0);});
 return {scene,add,frame,drain,idle,states,count:()=>({allocated,disposed,drawsFreed,matsFreed,skeletonsFreed,resident:states.filter(s=>s.batches.length).length,templates})};
}
for(const low of [true,false])test('successive camera detail selections bound '+(low?'Low':'High')+' native rig/palette residency without evicting owner or nearest detail',async t=>{
 const h=fixture(t,low);const decks=Array.from({length:14},(_,i)=>h.add(-80*i,25+i,i===0));
 for(let i=0;i<decks.length;i++){
  const z=-80*i+4;h.frame(z);await h.drain(z);
  assert.equal(decks[i].error,null,`deck ${i} populated`);assert.equal(decks[i].ready,true,`deck ${i} ready`);assert.equal(decks[i].group.visible,true,`deck ${i} selected`);
  assert.equal(decks[0].ready,true,'own deck retained while other decks chosen');
 }
 const c=h.count();console.log('resident allocations',low?'Low':'High',JSON.stringify(c));
 assert.equal(c.allocated,14);assert.ok(c.resident<=(low?3:5),JSON.stringify(c));assert.equal(c.allocated-c.disposed,c.resident);assert.equal(c.disposed,c.drawsFreed);assert.equal(c.disposed,c.matsFreed);assert.equal(c.disposed,c.skeletonsFreed);
 assert.ok(decks[0].batches.length&&decks.at(-1).batches.length);
});


test('evicted cold deck remains merged during fast wheel reversal; settled re-entry recreates exact seat palette and reuses props',async t=>{
 const h=fixture(t,true),decks=Array.from({length:5},(_,i)=>h.add(-80*i,25+i,i===0));
 let firstProps,paletteData,propsDisposed=0,sourceDisposed=0;
 for(let i=0;i<decks.length;i++){
  const z=-80*i+4;h.frame(z);await h.drain(z);
  if(i===1){firstProps=decks[i].props;paletteData=Array.from(decks[i].batches[0].palette.image.data);firstProps.geometry.addEventListener('dispose',()=>propsDisposed++);decks[i].mesh.geometry.addEventListener('dispose',()=>sourceDisposed++);}
 }
 assert.equal(decks[1].ready,false);assert.equal(decks[1].props,firstProps);assert.equal(propsDisposed,0);assert.equal(sourceDisposed,0);
 const allocations=h.count().allocated;
 // Most recent remote warm deck and last selected deck are both reused.
 for(let i=0;i<20;i++){h.frame(i%2?-236:-316);await h.drain(i%2?-236:-316);}
 assert.equal(h.count().allocated,allocations);
 // A quick camera sweep over an evicted deck never starts a new palette.
 for(let i=0;i<10;i++){h.frame(i%2?-76:-316);await h.drain(i%2?-76:-316);}
 assert.equal(h.count().allocated,allocations);assert.equal(decks[1].batches.length,0);assert.equal(h.idle.length,0);
 h.frame(-316);h.frame(-76);h.frame(-76,349);assert.equal(h.idle.length,0,'under stable 350ms');h.frame(-76,2);assert.equal(h.idle.length,1);await h.drain(-76);
 assert.equal(decks[1].ready,true);assert.equal(decks[1].group.visible,true);assert.equal(decks[1].props,firstProps);assert.equal(decks[1].batches[0].actors[0].seat,decks[1].seats[0]);
 assert.deepEqual(Array.from(decks[1].batches[0].palette.image.data),paletteData);assert.equal(h.count().allocated,allocations+1);assert.equal(propsDisposed,0);assert.equal(sourceDisposed,0);
});

test('actual vendor OrbitControls wheel can traverse multiple deck LOD choices; near render slots and residency remain bounded',async t=>{
 const h=fixture(t,false),decks=Array.from({length:6},(_,i)=>h.add(15*i,40+i,i===0));
 h.frame(4);await h.drain(4);assert.ok(decks[0].ready);
 const handlers=new Map(),root={addEventListener(){},removeEventListener(){}},dom={style:{},getRootNode:()=>root,addEventListener:(name,fn)=>handlers.set(name,fn),removeEventListener:name=>handlers.delete(name)};
 const cam=new T.PerspectiveCamera(55,1,.5,9000);cam.position.set(0,0,16);const orbit=new OrbitControls(cam,dom);orbit.minDistance=16;orbit.maxDistance=95;orbit.enableDamping=true;orbit.dampingFactor=.08;
 t.after(()=>orbit.dispose());
 const visit=async()=>{orbit.update();const z=cam.position.z;assert.ok(Number.isFinite(z)&&z>=15.999&&z<=95.001);h.frame(z);await h.drain(z);assert.ok(decks.filter(s=>s.group.visible).length<=2);assert.ok(h.count().resident<=5);};
 await visit();
 function scroll(d){handlers.get('wheel')({deltaY:d,deltaMode:0,clientX:0,clientY:0,preventDefault(){}});}
 for(let i=0;i<36;i++){scroll(100);await visit();}
 for(let i=0;i<80;i++){scroll(i%2?-100:100);await visit();}
 for(let i=0;i<36;i++){scroll(-100);await visit();}
 assert.ok(h.count().allocated>=4,'real wheel changes visible deck detail winners');assert.ok(orbit.getDistance()<17);assert.ok(decks[0].ready);console.log('orbit wheel sample',JSON.stringify(h.count()));
});

test('helm cut keeps existing merged/native crew and postpones queued native construction until completed draws',async t=>{
 const h=fixture(t,true),a=h.add(0,25,true),b=h.add(-80,26);
 h.frame(4);assert.equal(h.idle.length,1);
 h.scene.userData.helmTransition=true;
 await h.drain(4);assert.equal(a.ready,false);assert.equal(a.mesh.visible,true);assert.equal(h.idle.length,0);
 h.frame(-76);assert.equal(b.mesh.visible,true);assert.equal(h.count().allocated,0);assert.equal(h.idle.length,0);
 h.scene.userData.helmTransition=false;
 h.frame(4);await h.drain(4);assert.equal(a.ready,true);assert.equal(a.group.visible,true);
 h.scene.userData.helmTransition=true;h.frame(4);
 assert.equal(a.ready,true);assert.equal(a.group.visible,true);assert.equal(h.count().allocated,1);assert.equal(h.idle.length,0);
 h.scene.userData.helmTransition=false;h.frame(-76);await h.drain(-76);assert.equal(b.ready,true);assert.equal(h.count().allocated,2);
});
