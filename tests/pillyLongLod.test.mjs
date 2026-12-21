import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {attachAiPillyCrew, AI_PILLY_URL, pillyDeckRange} from '../js/crewAiPilly.js';

test('Pilly visibility extends on all qualities, without extending rig or expensive prop draw budgets', async()=>{
 const bytes=await readFile(new URL('../'+AI_PILLY_URL,import.meta.url));
 const saved={document:globalThis.document,fetch:globalThis.fetch,ProgressEvent:globalThis.ProgressEvent};
 globalThis.document={baseURI:'https://offline.invalid/'};
 globalThis.fetch=async req=>{assert.equal(req.url??String(req),document.baseURI+AI_PILLY_URL);return new Response(bytes,{headers:{'content-length':String(bytes.length)}});};
 globalThis.ProgressEvent??=class extends Event{constructor(type,props){super(type);Object.assign(this,props);}};
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.1,1000),states=[];
 function view(z,zoom=1){cam.position.set(0,0,z);cam.zoom=zoom;cam.updateProjectionMatrix();cam.lookAt(0,0,-1000);cam.updateMatrixWorld(true);scene.updateMatrixWorld(true);scene.onBeforeRender({},scene,cam);}
 try{
  for(const [old,low,next] of [[55,false,140],[80,true,160],[95,false,200]]){
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));geo.setAttribute('aPart',new T.Float32BufferAttribute([5,5,5],1));geo.setIndex([0,1,2]);
   const mat=new T.MeshBasicMaterial();mat.uniforms={uNativeCrew:{value:0},uFireP:{value:-100},uFireS:{value:-100},uGap:{value:.13},uDk:{value:new T.Vector4()},uDk2:{value:new T.Vector4()},uS:{value:1.35},uCapOff:{value:0},uT:{value:20}};
   const mesh=new T.Mesh(geo,mat),lod=new T.LOD();lod.addLevel(mesh,0);lod.addLevel(new T.Group(),old);scene.add(lod);lod.position.z=-220;
   const seats=Array.from({length:12},(_,n)=>({o:[n%2?2:-2,0,Math.floor(n/2)-3],info:[0,n%2?1:-1,n/12,n]}));
   const s=attachAiPillyCrew(lod,mesh,seats,low);states.push(s);
   await s.setGear();mesh.onBeforeRender(null,scene,cam);
   assert.equal(pillyDeckRange(old),next);assert.equal(lod.levels[1].distance,next);
   view(-220+old-3);assert.equal(s.far.visible,true);assert.equal(s.far.parent,mesh);
   const positions=s.far.instanceMatrix.array.slice();
   view(-220+old+5);assert.equal(s.group.visible,false);assert.equal(mesh.visible,false);assert.equal(s.far.visible,true);assert.equal(s.far.parent,s.outer);assert.deepEqual(s.far.instanceMatrix.array,positions);
   assert.equal(s.far.count,seats.length);assert.equal(s.actors.length,0);
   assert.equal(s.far.geometry,s.T.liteLow.geo);
   view(-220+next-5);const L=s.T.liteLong;assert.equal(s.far.geometry,L.geo);assert.ok(L.tris < s.T.liteLow.tris*.75);
   L.geo.computeBoundingBox();s.T.lite.geo.computeBoundingBox();
   const height=g=>g.boundingBox.max.y-g.boundingBox.min.y;
   assert.ok(Math.abs(height(L.geo)-height(s.T.lite.geo))*s.T.k<.12);
   view(-220+next-5);assert.equal(s.far.visible,true);
   view(-220+next+5);assert.equal(s.far.visible,false);
   view(-220+old-3);assert.equal(s.far.visible,true);assert.equal(s.far.parent,mesh);
   assert.equal(s.far.geometry,low?s.T.liteLow.geo:old-3>72?s.T.liteMid.geo:s.T.lite.geo);
   view(-220+20);assert.equal(s.group.visible,true);assert.equal(s.far.visible,false);assert.equal(s.actors.length,12);
   view(-220+next*1.5,2);assert.equal(s.far.visible,true);assert.equal(s.far.parent,s.outer);
   console.log(JSON.stringify({old,next,low,longTriangles:L.tris,lowTriangles:s.T.liteLow.tris,fullTriangles:s.T.lite.tris,instances:s.far.count}));
   s.group.userData.dispose();lod.removeFromParent();
  }
 }finally{for(const s of states)if(!s.disposed)s.group.userData.dispose();Object.assign(globalThis,saved);}
});
