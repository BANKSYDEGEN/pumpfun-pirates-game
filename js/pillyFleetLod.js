import * as THREE from 'three';
import {toon} from './toon.js';
import {flagMats,shipSwimProfile} from './ships.js';
import {commodoreCloth,makePillTexture} from './commodoreCloth.js';
import {harborShipModel} from './dock/harborShipModel.js';
import {squarePlan} from './sailPlan.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Exact shared player hull compiler exterior; one atlas and seven separately
// compressed meshes. No interior, animated crew or shadow workloads.
const ASSET=new URL('../assets/ships/kit/pilly-fleet-lod-v1.bin',import.meta.url);
const SHA256='3b48bf553dfd63bff4f5a6f8bf8e9c4a12321ebc2beb280dda4b3decf09ce101';
const BOUNDS=[{"flag":[[-1.01953125,14.6796875,-1.2109375],[-1.01953125,18.55078125,4.65625]],"cabin":[[-2.58203125,0.4375,-10.71875],[2.58203125,5.18359375,-2.890625]]},{"flag":[[-1.0390625,17.57421875,-1.75],[-1.0390625,21.75390625,4.58203125]],"cabin":[[-2.921875,0.5234375,-12.0703125],[2.921875,5.421875,-3.38671875]]},{"flag":[[-1.0625,21.95703125,-2.94921875],[-1.0625,26.45703125,3.8671875]],"cabin":[[-3.2734375,0.6171875,-13.9921875],[3.2734375,5.66796875,-4.15625]]},{"flag":[[-1.08203125,26.39453125,-2.265625],[-1.08203125,31.26953125,5.12109375]],"cabin":[[-3.6328125,0.73828125,-17.046875],[3.6328125,5.9609375,-5.45703125]]},{"flag":[[-1.1015625,35.05859375,-1.8671875],[-1.1015625,40.71484375,6.703125]],"cabin":[[-4.39453125,1.00390625,-21.296875],[4.39453125,6.5,-7.1328125]]},{"flag":[[-1.12890625,39.8203125,0.609375],[-1.12890625,45.99609375,9.9609375]],"cabin":[[-4.8984375,1.171875,-23.7265625],[4.8984375,6.90234375,-8.05078125]]},{"flag":[[-1.12890625,39.7421875,-1.83203125],[-1.12890625,47.5234375,9.9609375]],"cabin":[[-4.8984375,1.171875,-23.7265625],[4.8984375,6.90234375,-8.05078125]]}];
const farCache=new Map(),fallbackFlags=new Map(),fallbackPoles=new Map(),pending=new Set();
const poleMat=toon(0x584026);
let loader=null,pack=null,decoder=null,mat=null,task=0,failed=false;
const regularFallback=Object.freeze({id:'pilly-slime',swatch:{hull:0x3b271a,band:0x1f6b37,stripe:0xd4d1c1,trim:0xd9c38a,sail:0xc1bba8},palette:{wood:0x3b271a,tar:0x241c14,window:0x786e48,hem:0x5d7a4a},parts:{iron:0x353a41,oak:0x58301a,deck:0x9d6940}});
function unpack(section){
 const first=pack.start+section.offset,last=first+section.size;
 if(first<pack.start||last>pack.bytes.length||!Number.isSafeInteger(section.raw)||section.raw<1||section.raw>2000000)throw Error('Pilly LOD section');
 const bytes=decoder.decode(pack.bytes.subarray(first,last),section.raw);
 if(bytes.byteLength!==section.raw)throw Error('Pilly LOD length');return bytes;
}
export function prewarmFleetLod(){
 if(loader)return loader;
 // Entry never waits on this optional art. Slow/offline clients keep a
 // class-shaped, correctly painted/flagged fallback, not the tan sloop.
 loader=Promise.all([fetch(ASSET,{priority:'low'}).then(async r=>{if(!r.ok)throw Error('Pilly LOD '+r.status);const b=await r.arrayBuffer();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
 if(hash!==SHA256)throw Error('Pilly LOD release hash');return b;}),
 import('three/addons/libs/zstddec.module.js').then(async({ZSTDDecoder})=>{const d=new ZSTDDecoder();await d.init();return d;})])
 .then(([buffer,d])=>{const b=new Uint8Array(buffer),v=new DataView(buffer);
  if(b.length<8||String.fromCharCode(...b.subarray(0,4))!=='PFL1')throw Error('Pilly LOD header');
  const length=v.getUint32(4,true);if(length>16000||length+8>=b.length)throw Error('Pilly LOD header length');
  const h=JSON.parse(new TextDecoder().decode(b.subarray(8,8+length)));
  if(h.version!==1||h.classes?.length!==7||h.atlas?.raw!==h.atlas.w*h.atlas.h*4)throw Error('Pilly LOD version');
  decoder=d;pack={bytes:b,start:8+length,...h};schedule();return true;
 }).catch(e=>{failed=true;pending.clear();console.warn('[Pilly fleet] using compact class fallback',e.message);return false;});
 return loader;
}
function hullMaterial(){
 if(mat)return mat;
 const {atlas:a}=pack,atlas=new THREE.DataTexture(unpack(a),a.w,a.h);
 atlas.colorSpace=THREE.SRGBColorSpace;atlas.magFilter=atlas.minFilter=THREE.LinearFilter;atlas.generateMipmaps=false;atlas.needsUpdate=true;
 mat=toon(0xffffff,atlas,{vertexColors:true,side:THREE.DoubleSide,alphaTest:.35});mat.color.multiplyScalar(.84);
 mat.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aTile; varying vec2 vFleetTile; varying vec2 vFleetUv;').replace('#include <uv_vertex>','#include <uv_vertex>\nvFleetTile=aTile; vFleetUv=uv;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vFleetTile; varying vec2 vFleetUv;').replace('#include <map_fragment>',
   'float idx=floor(vFleetTile.x+.5), mode=floor(vFleetTile.y+.5);\n'+
   'vec2 tile=vec2(mod(idx,8.0),floor(idx/8.0)),q=clamp(vFleetUv,0.0,1.0);\n'+
   'if(mod(mode,2.0)>.5)q.x=fract(vFleetUv.x);\n'+
   'if(mode>1.5)q.y=fract(vFleetUv.y);\n'+
   'diffuseColor *= texture2D(map,(tile*64.0+vec2(2.5)+q*59.0)/vec2('+a.w+'.0,'+a.h+'.0));');
 };
 mat.customProgramCacheKey=()=> 'pilly-fleet-authored-atlas-v1';
 return mat;
}
function decodeClass(id){
 const row=pack.classes[id],raw=unpack(row),fields=new Map(row.sections.map(([k,off,n])=>[k,[off,n]]));
 const read=(key,type)=>{const [off,n]=fields.get(key);if(!Number.isSafeInteger(n)||n<0||off<0||off+n*type.BYTES_PER_ELEMENT>raw.byteLength)throw Error('Pilly LOD attribute');return new type(raw.buffer,raw.byteOffset+off,n);};
 const geom=(pos,idx)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(read(pos,Int16Array),v=>v/256),3));g.setIndex(new THREE.BufferAttribute(read(idx,Uint16Array),1));g.computeBoundingSphere();return g;};
 const g=geom('p','i');g.setAttribute('normal',new THREE.BufferAttribute(read('n',Int8Array),3,true));g.setAttribute('color',new THREE.BufferAttribute(read('c',Uint8Array),3,true));g.setAttribute('uv',new THREE.BufferAttribute(Float32Array.from(read('u',Int16Array),v=>v/256),2));g.setAttribute('aTile',new THREE.BufferAttribute(read('t',Uint8Array),2));
 const flag=geom('fp','fi');flag.setAttribute('uv',new THREE.BufferAttribute(read('fu',Uint16Array),2,true));flag.computeVertexNormals();hullMaterial();
 return {g,flag};
}
function schedule(){
 if(task||failed||!pack||!pending.size)return;
 // One class per callback. A guest receiving the whole fleet in the
 // first snapshot must never decompress all seven on the network tick.
 const run=()=>{task=0;const id=pending.values().next().value;pending.delete(id);
  try{if(!farCache.has(id))farCache.set(id,decodeClass(id));}catch(e){failed=true;pending.clear();console.warn('[Pilly fleet] class fallback:',e.message);}
  schedule();
 };
 task=typeof requestAnimationFrame==="function"?requestAnimationFrame(run):setTimeout(run,0);
}
export function requestFleetLod(id){
 if(!Number.isInteger(id)||id<0||id>6||failed||farCache.has(id))return;
 pending.add(id);prewarmFleetLod();schedule();
}
export const fleetLodReady=id=>farCache.has(id);
function addFlag(body,geo,opts){
 const map=opts.boss?commodoreCloth(true):opts.flagMap||makePillTexture();
 for(const m of flagMats(map)){const mesh=new THREE.Mesh(geo,m);mesh.name='pilly-authored-flag-lod';mesh.userData.sharedGeo=true;mesh.userData.noMerge=true;body.add(mesh);}
}
function fallbackFlag(id){
 if(fallbackFlags.has(id))return fallbackFlags.get(id);
 const [lo,hi]=BOUNDS[id].flag,g=new THREE.PlaneGeometry(hi[2]-lo[2],hi[1]-lo[1]);
 g.rotateY(-Math.PI/2);g.translate(lo[0],(lo[1]+hi[1])/2,(lo[2]+hi[2])/2);fallbackFlags.set(id,g);return g;
}
export function fleetLodBody(id,opts,spec,def,socket){
 requestFleetLod(id);
 const cached=farCache.get(id);
 if(cached){const body=new THREE.Group(),hull=new THREE.Mesh(cached.g,hullMaterial());hull.name='pilly-authored-hull-lod';hull.userData.sharedGeo=true;hull.userData.noMerge=true;body.add(hull);addFlag(body,cached.flag,opts);return {body,authored:true};}
 const fallback=harborShipModel({...spec,npcFleet:def,npcProfile:shipSwimProfile({...socket.raw,quarters:true}),npcSocket:socket,npcCabin:BOUNDS[id].cabin,npcClass:id},opts.boss?opts.skin:regularFallback);
 const body=fallback.userData.body;addFlag(body,fallbackFlag(id),opts);
 if(!fallbackPoles.has(id)){
  // The warm rig is normalized to the compact 17m reference. Join its
  // actual mainmast head to the exact authored flag socket; no floating flag
  // while the packaged exterior is downloading or offline.
  const [lo,hi]=BOUNDS[id].flag,[tf,hf]=def.masts[0],z=(tf-.5)*17,next=def.masts[1]?(def.masts[1][0]-.5)*17:8;
  const rows=squarePlan({height:16.66*hf,beam:5.4,factor:hf,trim:spec.sailTrim,forward:Math.max(1,next-z)}).slice(0,def.rows);
  const head=new THREE.Vector3(0,spec.deckY+(rows.at(-1).y+.28)*spec.baseLen/17,z*spec.len/17);
  const foot=new THREE.Vector3(lo[0],lo[1]-.55,hi[2]),top=new THREE.Vector3(lo[0],hi[1]+.65,hi[2]);
  const spar=(a,b)=>{const d=b.clone().sub(a),g=new THREE.CylinderGeometry(.052,.065,Math.max(.01,d.length()),6);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));g.translate(...a.clone().lerp(b,.5).toArray());return g;};
  const pieces=[spar(head,foot),spar(foot,top)],geo=mergeGeometries(pieces,false);pieces.forEach(g=>g.dispose());fallbackPoles.set(id,geo);
 }
 const pole=new THREE.Mesh(fallbackPoles.get(id),poleMat);pole.userData.sharedGeo=true;pole.userData.noMerge=true;body.add(pole);
 return {body,authored:false};
}
