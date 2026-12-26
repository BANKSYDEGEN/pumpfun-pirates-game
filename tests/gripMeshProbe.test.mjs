import './helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
import {fakeDom} from './helpers/fakeDom.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {nodeDraco} from './helpers/armDraco.mjs';
import * as T from 'three';
import {swimPose,rig} from '../js/onfoot/swimPose.js';
import test from 'node:test';
import assert from 'node:assert/strict';
const {doc}=fakeDom();doc.baseURI='file:///';globalThis.self=globalThis;
const create=doc.createElement;doc.createElement=tag=>{const el=create(tag);if(tag==='canvas')el.getContext=()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?(_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});return el;};
globalThis.Image=class{set src(s){queueMicrotask(()=>this.onload?.())}};
GLTFLoader.prototype.loadAsync=async url=>{const src=readFileSync(new URL(new URL(url,'file:///').pathname.slice(1),new URL('../',import.meta.url)));const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder);loader.register(()=>({name:'geom',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));return loader.parseAsync(src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength),'');};
T.TextureLoader.prototype.load=()=>new T.Texture();
const {loadPirate}=await import('../js/onfoot/pirate.js'),{gfxFlags}=await import('../js/phoneMode.js');
for(const low of [true,false])for(const female of [false,true])test('actual skinned grip mesh '+(low?'Low':'High')+' '+(female?'female':'male'),async()=>{
 Object.assign(gfxFlags,{ultra:false,compact:low,phoneMode:low,nativeTex:!low});
 const p=loadPirate({low,look:{female,skin:0,hair:0},gear:{hat:'none',outfit:'shirtless',pants:'classic_pants',boots:'boots_classic'}});
 p.prepare();for(let i=0;i<200&&!p.readyRig;i++)await new Promise(r=>setImmediate(r));const native=p.readyRig;assert(native?.v7);const r=rig(native);assert(r);
 swimPose(native,'climb',.2,0,0,{hanging:true,lipHeight:.90,lipReach:.50});native.update(.05);p.object.updateMatrixWorld(true);
 const metrics={female:native.female,low,scale:native.root.scale.x,root:native.root.position.toArray(),hands:[]};
 for(const side of ['L','R']){
  const bone=r.B['forearm.'+side],center=bone.getWorldPosition(new T.Vector3()),sign=side==='L'?1:-1;
  let best=Infinity,closest,highest=-Infinity,deepest=-Infinity,n=0;
  native.scene.traverse(o=>{if(!o.isSkinnedMesh||!o.skeleton||o.name.toLowerCase().includes('outfit'))return;const g=o.geometry,j=g.getAttribute('skinIndex'),w=g.getAttribute('skinWeight'),id=o.skeleton.bones.indexOf(bone);if(!j||!w||id<0)return;
    const a=new T.Vector3();for(let i=0;i<j.count;i++){let weight=0;for(let k=0;k<4;k++)if(j.getComponent(i,k)===id)weight+=w.getComponent(i,k);if(weight<.65)continue;o.getVertexPosition(i,a);o.localToWorld(a);if(a.distanceTo(center)<.10)continue;n++;const e=Math.hypot(a.y-.90,a.z-.50);if(e<best){best=e;closest=a.toArray();}highest=Math.max(highest,a.y);deepest=Math.max(deepest,a.z);}
  });
  metrics.hands.push({side,best,closest,highest,deepest,center:center.toArray(),n});
 }
 assert(metrics.hands.every(v=>v.best<.025));
 const intrusions={body:0,arms:0,depth:0,maxBody:0};
 native.scene.traverse(o=>{if(!o.isSkinnedMesh||!o.skeleton)return;const g=o.geometry,j=g.getAttribute('skinIndex'),w=g.getAttribute('skinWeight');if(!j||!w)return;const a=new T.Vector3();for(let i=0;i<j.count;i++){o.getVertexPosition(i,a);o.localToWorld(a);if(a.y>.86||a.z<.4912)continue;let arm=0;for(let k=0;k<4;k++){const name=o.skeleton.bones[j.getComponent(i,k)]?.name||'';if(/arm/i.test(name))arm+=w.getComponent(i,k);}if(arm>.5){intrusions.arms++;intrusions.depth=Math.max(intrusions.depth,a.z-.4912);}else{intrusions.body++;if(a.z-.4912>intrusions.maxBody){intrusions.maxBody=a.z-.4912;intrusions.worst={p:a.toArray(),mesh:o.name,bone:o.skeleton.bones[j.getComponent(i,0)]?.name};}}}});
 metrics.intrusions=intrusions;assert.equal(intrusions.body,0);assert.equal(intrusions.arms,0);
 console.log('NATIVE GRIP',JSON.stringify(metrics));p.dispose();
});
