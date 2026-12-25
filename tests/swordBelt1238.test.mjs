import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {nodeDraco} from './helpers/armDraco.mjs';
import {PirateGLB} from '../js/pirateGLB.js';
import {equip,unequip} from '../js/pirateItems.js';
import {gfxFlags} from '../js/phoneMode.js';
import {carryArmed,syncCarry,placeCarryNow,CARRY} from '../js/carryWeapons.js';
import {loadWeaponModels,SWORD_IDS} from '../js/onfoot/swords.js';
const context=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):k==='getImageData'?(_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}});
async function geometryOnly(url){
 const u=new URL(url,'file:///'),path=u.pathname.includes('/workspace/')?u:new URL('../'+u.pathname.slice(1),import.meta.url),raw=readFileSync(path);
 const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder);
 loader.register(()=>({name:'geometryTest',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));
 return loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
}
const same=(a,b,eps=1e-5)=>assert.ok(a.distanceTo(b)<eps);
function binding(p){
 const st=p.carry,body=st.body;if(!body.geometry.boundingBox)body.geometry.computeBoundingBox();
 const bb=body.geometry.boundingBox,H=bb.max.y-bb.min.y,bi=body.skeleton.boneInverses[body.skeleton.bones.indexOf(st.hip)];
 st.sword.updateMatrix();const m=new T.Matrix4().copy(body.bindMatrix).invert().multiply(new T.Matrix4().copy(bi).invert()).multiply(st.sword.matrix);
 return {st,m,H,bb};
}
import {setObjLook,decodeWeaponLook} from '../js/onfoot/weaponLook.js';
for(const low of [false,true])test('real native stowed belt '+low,async t=>{
 globalThis.Path2D=class{};globalThis.self=globalThis;globalThis.Image=class{set src(s){queueMicrotask(()=>this.onload?.())}};
 globalThis.document={baseURI:'file:///',createElement:()=>({getContext:()=>context})};
 t.mock.method(GLTFLoader.prototype,'loadAsync',geometryOnly);t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
 Object.assign(gfxFlags,{ultra:!low,nativeTex:!low,compact:low,phoneMode:low});
 await loadWeaponModels(low,{sword:'cutlass'});
 for(const [bodyVersion,female] of [['v9',false],['v7',true]]){
  const p=await PirateGLB.create({female,body:bodyVersion,lod:low?'lo':'hi'}),body=p.atlasMeshes[0];
  for(const item of ['classic_pants','boots_classic','privateer_admiral','cape_royal','crown'])await equip(p,item);
  for(const hand of ['L','R']){
   setObjLook(p.root,decodeWeaponLook(3));syncCarry(p,{carrySword:'cutlass',hook:'hook_iron',hookSide:hand==='L'?'R':'L'},body);
   p.footSpeed=0;p.footState='idle';p.update(1/60);
   const {st,m,H,bb}=binding(p),pos=new T.Vector3().setFromMatrixPosition(m);
   const v=new T.Vector3(0,1,0).transformDirection(m);
   const gear=[];body.parent.traverse(o=>{if(o.isSkinnedMesh&&o.skeleton===body.skeleton&&o.visible&&!o.userData.carry)gear.push(o);});
   const nearby=[];
   const y0=pos.y,z0=pos.z,side=Math.sign(pos.x);
   for(const o of gear){const P=o.geometry.attributes.position;let edge=-Infinity;for(let i=0;i<P.count;i++){if(Math.abs(P.getY(i)-y0)<.045&&Math.abs(P.getZ(i)-z0)<.045)edge=Math.max(edge,side*P.getX(i));}nearby.push([o.name,+edge.toFixed(3)]);}
   const forge=st.sword.userData.forge;assert.ok(forge);
   const blade=st.sword.children.find(o=>o.userData.legendary);assert.ok(blade);let floor=Infinity;
   const A=blade.geometry.attributes.position,pt=new T.Vector3();blade.updateMatrix();for(let i=0;i<A.count;i++)floor=Math.min(floor,pt.fromBufferAttribute(A,i).applyMatrix4(blade.matrix).applyMatrix4(m).y);
   const maxEdge=Math.max(...nearby.map(e=>e[1]));
   assert.ok(Math.abs(pos.x)-maxEdge<.10,'forged hilt within ten centimetres of actual coat vertices');
   assert.ok(floor-bb.min.y>.05,'displayed forged blade entirely above bind floor');
   assert.ok(Math.abs(v.x)<.31&&v.y<-.20&&v.z<-.20,'natural belt angle');
   const oldGeo=blade.geometry;
   const oldPos=st.sword.position.clone(),oldQuat=st.sword.quaternion.clone();
   placeCarryNow(p);assert.equal(st.sword.parent,st.hip);assert.equal(blade.geometry,oldGeo);
   assert.ok(st.sword.position.distanceTo(oldPos)<1e-8&&Math.abs(st.sword.quaternion.dot(oldQuat))>.999999);
   // Exact crew-equipment entry point with authentic rig and same real rank.
   p.forCrew=true;syncCarry(p,{carryCrew:1,carrySword:'cutlass',carryHand:hand},body);
   p.footSpeed=0;p.footState='idle';p.update(1/60);placeCarryNow(p);
   const crewFit=binding(p);assert.ok(new T.Vector3().setFromMatrixPosition(crewFit.m).distanceTo(pos)<1e-6);
   assert.ok(p.carry.sword.userData.forge&&p.carry.sword.parent===p.carry.hip);
   p.forCrew=false;

   console.log(JSON.stringify({bodyVersion,low,hand,H,pos:pos.toArray(),dir:v.toArray(),gap:Math.abs(pos.x)-maxEdge,floor:floor-bb.min.y,nearby}));
  }
 }
});
