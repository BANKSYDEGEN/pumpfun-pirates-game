import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {attachAiPillyCrew, AI_PILLY_URL} from '../js/crewAiPilly.js';
test('only visible near AI crew clone full rigs; High distant LOD retains all stations and restores full geometry', async()=>{
 const bytes=await readFile(new URL('../'+AI_PILLY_URL,import.meta.url));
 const prevDoc=globalThis.document,prevFetch=globalThis.fetch,prevProgress=globalThis.ProgressEvent;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,16/9,.1,1000);
 globalThis.document={baseURI:'https://offline.invalid/'};
 globalThis.fetch=async req=>{assert.equal(req.url??String(req),'https://offline.invalid/'+AI_PILLY_URL);return new Response(bytes,{status:200,headers:{'content-length':String(bytes.length)}});};
 globalThis.ProgressEvent??=class extends Event{constructor(type,props){super(type);Object.assign(this,props);}};
 const states=[];
 try{
  for(let i=0;i<8;i++){
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));geo.setAttribute('aPart',new T.Float32BufferAttribute([5,5,5],1));geo.setIndex([0,1,2]);
   const m=new T.MeshBasicMaterial();m.uniforms={uNativeCrew:{value:0},uFireP:{value:-100},uFireS:{value:-100},uGap:{value:.13},uDk:{value:new T.Vector4()},uDk2:{value:new T.Vector4()},uS:{value:1.35},uCapOff:{value:0},uT:{value:20}};
   const mesh=new T.Mesh(geo,m),lod=new T.LOD();lod.addLevel(mesh,0);lod.addLevel(new T.Group(),95);
   lod.position.z=-20-i*35;scene.add(lod);
   const seats=Array.from({length:12},(_,n)=>({o:[n%2?2:-2,0,Math.floor(n/2)-3],info:[0,n%2?1:-1,n/12,n]}));
   const s=attachAiPillyCrew(lod,mesh,seats,false);states.push(s);
   await s.setGear();mesh.onBeforeRender(null,scene,cam);
  }
  assert.ok(states.every(s=>s.ready&&s.actors.length===0&&s.far.count===12));
  function view(z){cam.position.set(0,0,z);cam.lookAt(0,0,z-1);cam.updateMatrixWorld(true);scene.updateMatrixWorld(true);scene.onBeforeRender({},scene,cam);}
  view(0);const first=states[0],mid=states[1],distant=states[2];
  assert.equal(first.group.visible,true);assert.equal(first.actors.length,12);
  assert.equal(mid.far.visible,true);assert.ok(mid.far.geometry===mid.T.lite.geo,"mid full geometry");
  assert.equal(distant.far.visible,true);assert.ok(distant.far.geometry===distant.T.liteMid?.geo,"distant medium geometry");
  assert.equal(distant.T.lite.tris,8556);assert.ok(distant.T.liteMid.tris<distant.T.lite.tris*.65);
  assert.equal(distant.far.count,12);
  const before=distant.far.instanceMatrix.array.slice();
  view(-24);assert.ok(distant.far.geometry===distant.T.lite.geo,"return to full");
  assert.deepEqual(distant.far.instanceMatrix.array,before); // same stations, no jump
  for(let i=0;i<8;i++){view(-i*35);assert.ok(states.filter(s=>s.actors.length).length<=4);}
  view(0);assert.ok(first.group.visible&&first.actors.length===12);
  console.log(JSON.stringify({residentActors:states.reduce((n,s)=>n+s.actors.length,0),eagerActors:states.length*12,farFullTriangles:distant.T.lite.tris,farMidTriangles:distant.T.liteMid.tris}));
 }finally{for(const s of states)s.group.userData.dispose();globalThis.document=prevDoc;globalThis.fetch=prevFetch;globalThis.ProgressEvent=prevProgress;}
});
