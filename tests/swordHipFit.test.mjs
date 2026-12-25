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
for(const low of [false,true])test((low?'Compact':'High')+' V9 actual six swords fit close on both hips, full blade and unchanged drawn grip',async t=>{
 const flags={...gfxFlags},old={self:globalThis.self,Image:globalThis.Image,document:globalThis.document,Path2D:globalThis.Path2D};
 t.after(()=>{Object.assign(gfxFlags,flags);for(const [k,v] of Object.entries(old)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}});
 globalThis.Path2D=class{};globalThis.self=globalThis;globalThis.Image=class{set src(s){queueMicrotask(()=>this.onload?.())}};
 globalThis.document={baseURI:'file:///',createElement:()=>({getContext:()=>context})};
 t.mock.method(GLTFLoader.prototype,'loadAsync',geometryOnly);t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
 Object.assign(gfxFlags,{ultra:!low,nativeTex:!low,compact:low,phoneMode:low});
 await loadWeaponModels(low);
 let count=0,worstRatio=0,least=Infinity;
 for(const female of [false,true]){
  const p=await PirateGLB.create({female,body:'v9',lod:low?'lo':'hi'});assert.equal(p.characterVersion,9);
  const body=p.atlasMeshes[0];await equip(p,'classic_pants');await equip(p,'boots_classic');
  for(const outfit of ['shirt','privateer_admiral']){
   await equip(p,outfit);
   if(outfit==='privateer_admiral'){await equip(p,'cape_royal');assert(p.items.cape?.obj);}
   for(const hand of ['L','R'])for(const sword of SWORD_IDS){
    const gear={carrySword:sword,carryMusket:'none',hook:'hook_iron',hookSide:hand==='L'?'R':'L'};
    syncCarry(p,gear,body);await loadWeaponModels(low,{sword});placeCarryNow(p);
    let {st,m,H,bb}=binding(p);const gun=st.sword,pos=new T.Vector3().setFromMatrixPosition(m),sign=hand==='L'?-1:1;
    const oldX=.38*H/1.75,oldZ=.18*H/1.75;
    const ratio=Math.hypot(pos.x,pos.z)/Math.hypot(oldX,oldZ);worstRatio=Math.max(worstRatio,ratio);
    assert.equal(gun.parent,st.hip);assert.equal(gun.userData.side,hand);assert.equal(Math.sign(pos.x),sign);
    assert.ok(ratio<1.01,JSON.stringify({female,low,outfit,hand,sword,ratio,pos:pos.toArray()}));
    assert.ok(Math.abs(pos.z)<oldZ*.75);
    // Full unmodified sword scale and geometry, blade points rearward/downward
    // and hangs within a natural outward belt angle if a wide coat needs it.
    const v=new T.Vector3(0,1,0).transformDirection(m);assert.ok(v.y<-.20&&v.z<-.20&&Math.abs(v.x)<.31);
    const sc=new T.Vector3().setFromMatrixScale(m);assert.ok(Math.abs(sc.x-CARRY.sword.scale*H/1.75)<1e-5,JSON.stringify({sc:sc.toArray(),value:CARRY.sword.scale*H/1.75,st:gun.scale.toArray(),female,low,sword,hand}));
    const attr=gun.geometry.attributes.position,pt=new T.Vector3();let floor=Infinity;
    for(let i=0;i<attr.count;i++)floor=Math.min(floor,pt.fromBufferAttribute(attr,i).applyMatrix4(m).y);
    least=Math.min(least,floor-bb.min.y);assert(floor>=bb.min.y-.015);
    const grip=st.handT,geo=gun.geometry;assert(grip&&geo);
    p.footSpeed=0;p.footState='idle';carryArmed(p.root,true,false);p.update(1/60);
    assert.equal(gun.parent,st.hand);assert.equal(gun.visible,false);assert.equal(gun.geometry,geo);same(gun.position,grip.p);same(gun.scale,grip.s);assert.ok(Math.abs(gun.quaternion.dot(grip.q))>.99999);
    carryArmed(p.root,false,false);p.update(1/60);assert.equal(gun.parent,st.hip);assert.equal(gun.visible,true);assert.equal(gun.geometry,geo);
    count++;
   }
   if(p.items.cape)unequip(p,'cape');
  }
  // A wardrobe update with identical weapon ID must refresh the belt fit;
  // a tiny pose transition changes only the cached stowed transform.
  await equip(p,'shirt');syncCarry(p,{carrySword:'cutlass',hook:'none'},body);
  placeCarryNow(p);p.footSpeed=0;p.footState='idle';const active=p.carry;
  const oldFit=active.holsterT,blade=active.sword;
  await equip(p,'privateer_admiral');await equip(p,'cape_royal');
  for(let i=0;i<40;i++)p.update(1/60);
  assert.notEqual(active.holsterT,oldFit);assert.equal(active.sword,blade);
  const parent=new T.Group();parent.add(p.root);parent.userData.crouch=true;
  for(let i=0;i<40;i++)p.update(1/60);
  assert.equal(active.stowPose,1);assert(active.stowLowT);assert.equal(active.sword.parent,active.hip);
  parent.userData.crouch=false;parent.userData.slide=true;
  for(let i=0;i<40;i++)p.update(1/60);
  assert.equal(active.stowPose,2);assert(active.stowSlideT);assert.equal(active.sword,blade);
  parent.userData.slide=false;
  for(let i=0;i<40;i++)p.update(1/60);
  assert.equal(active.stowPose,0);same(active.sword.scale,active.holsterT.s);
  parent.remove(p.root);
  // Bake path shared by owned/remote ship template: no foot state needed.
  p.footSpeed=undefined;p.forCrew=true;syncCarry(p,{carryCrew:1,carrySword:'cutlass',carryHand:'L'},body);
  placeCarryNow(p);assert.equal(p.carry.sword.parent,p.carry.hip);assert.equal(p.carry.sword.visible,true);assert.equal(p.carry.sword.userData.side,'L');
 }
 assert.equal(count,48);
 console.log(JSON.stringify({low,count,worstRatio,minimumFloorClearance:least}));
});
