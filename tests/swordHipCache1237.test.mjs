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
for(const low of [false,true])test((low?'Compact':'High')+' streamed dressed V9 and V7 actual hip cache supports interleaved positions and revisions',async t=>{
 const flags={...gfxFlags},old={self:globalThis.self,Image:globalThis.Image,document:globalThis.document,Path2D:globalThis.Path2D};
 t.after(()=>{Object.assign(gfxFlags,flags);for(const [k,v] of Object.entries(old)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}});
 globalThis.Path2D=class{};globalThis.self=globalThis;globalThis.Image=class{set src(s){queueMicrotask(()=>this.onload?.())}};
 globalThis.document={baseURI:'file:///',createElement:()=>({getContext:()=>context})};
 t.mock.method(GLTFLoader.prototype,'loadAsync',geometryOnly);t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
 Object.assign(gfxFlags,{ultra:!low,nativeTex:!low,compact:low,phoneMode:low});
 await loadWeaponModels(low,{sword:'cutlass'});
 for(const [bodyVersion,female] of [['v9',false],['v7',true]]){
 const p=await PirateGLB.create({female,body:bodyVersion,lod:low?'lo':'hi'}),body=p.atlasMeshes[0];
 await equip(p,'classic_pants');await equip(p,'privateer_admiral');await equip(p,'cape_royal');
 const wardrobe=[];body.parent.traverse(o=>{if(o.isSkinnedMesh&&o.skeleton===body.skeleton&&o.geometry?.attributes.position&&(o===body||o.visible))wardrobe.push(o);});
 // Actual loader should yield interleaved on some assets, but retain exact
 // authentic dressed values regardless of loader's decompression path.
 const garment=wardrobe.find(o=>o!==body);assert.ok(garment);
 const oldP=garment.geometry.attributes.position;
 const arr=new Float32Array(oldP.count*4);
 for(let i=0;i<oldP.count;i++){arr[i*4]=oldP.getX(i);arr[i*4+1]=oldP.getY(i);arr[i*4+2]=oldP.getZ(i);}
 const interleaved=new T.InterleavedBuffer(arr,4),attr=new T.InterleavedBufferAttribute(interleaved,3,0);
 garment.geometry.setAttribute('position',attr);
 assert.equal(attr.version,undefined);assert.equal(interleaved.version,0);
 syncCarry(p,{carrySword:'cutlass',hook:'none'},body);p.footSpeed=0;p.footState='idle';p.update(1/60);
 const active=p.carry,initial=active.holsterT,blade=active.sword;
 assert.ok(initial&&initial.p.toArray().every(Number.isFinite));assert.equal(blade.parent,active.hip);
 placeCarryNow(p);assert.equal(active.holsterT,initial,'stable interleaved cache reuses hip fit');
 // Update the actual interleaved buffer version without replacing the
 // attribute: the next native carry post or template snapshot must refit.
 interleaved.needsUpdate=true;for(let frame=0;frame<40;frame++)p.update(1/60);
 assert.notEqual(active.holsterT,initial);assert.equal(active.sword,blade);
 assert.deepEqual(active.holsterT.p.toArray(),initial.p.toArray());
 const revised=active.holsterT;placeCarryNow(p);assert.equal(active.holsterT,revised);
 p.forCrew=true;syncCarry(p,{carryCrew:1,carrySword:'cutlass',carryHand:'L'},body);placeCarryNow(p);
 assert.equal(p.carry.sword.parent,p.carry.hip);assert.ok(p.carry.holsterT.p.toArray().every(Number.isFinite));
 console.log(JSON.stringify({low,bodyVersion,actualCharacterVersion:p.characterVersion,sourceInterleaved:!!oldP.isInterleavedBufferAttribute,vertices:attr.count}));
 }
});
