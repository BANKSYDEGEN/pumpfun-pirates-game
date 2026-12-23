import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {nodeDraco} from './helpers/armDraco.mjs';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {pirateLookRevision,PirateGLB} from '../js/pirateGLB.js';
import {equip,unequip} from '../js/pirateItems.js';
import {gfxFlags} from '../js/phoneMode.js';
import {requireV9,v9Ready} from '../js/pirateV9.js';

test('V9 is the desktop High/Ultra character and an explicit option',()=>{
  for(const o of [{body:'v9'},{ultra:true},{pcHigh:true},{query:'?pirateLook=v9'}])assert.equal(pirateLookRevision(o),9);
  assert.equal(pirateLookRevision({body:'v8',ultra:true}),8);
  assert.equal(pirateLookRevision({body:'v7',ultra:true}),7);
  assert.equal(pirateLookRevision({query:'?pirateLook=v8',ultra:true}),8);
  for(const o of [{phone:true},{compact:true},{lod:'lo'},{alternate:true},{lod:'lo',v8Display:true}]){
    assert.notEqual(pirateLookRevision({...o,ultra:true,body:'v9'}),9);
  }
});

async function geometryOnly(url){
  const path=new URL('../'+new URL(url,'file:///').pathname.slice(1),import.meta.url);
  const raw=readFileSync(path);
  const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder);
  loader.register(()=>({name:'geometryTest',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));
  return loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
}
for(const female of [false,true])test((female?'Female':'Male')+' keeps the V9 body and face through every outfit',async t=>{
  const original={self:globalThis.self,document:globalThis.document,Image:globalThis.Image},ultra=gfxFlags.ultra;
  t.after(()=>{gfxFlags.ultra=ultra;for(const [k,v] of Object.entries(original)){if(v===undefined)delete globalThis[k];else globalThis[k]=v}});
  globalThis.self=globalThis;globalThis.Image=class{set src(s){queueMicrotask(()=>this.onload?.())}};
  globalThis.document={baseURI:'file:///',createElement:()=>({getContext:()=>null})};
  t.mock.method(GLTFLoader.prototype,'loadAsync',geometryOnly);
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
  gfxFlags.ultra=true;
  const p=await PirateGLB.create({female,body:'v9',lod:'hi'});
  const base=await PirateGLB.create({female,body:'v8',lod:'hi'});
  const automatic=await PirateGLB.create({female,lod:'hi'});
  assert.equal(automatic.characterVersion,9);assert.equal(base.characterVersion,8);
  assert.equal(v9Ready(base),false);assert.throws(()=>requireV9(base));
  const body=p.atlasMeshes[0],face=p._performance,bones=body.skeleton,points=p._v9Body;
  assert.equal(requireV9(p),p);assert.equal(p.characterVersion,9);
  assert.notEqual(points,base.atlasMeshes[0].geometry.userData.basePos||base.atlasMeshes[0].geometry.attributes.position);
  assert.equal(p.motionV9,p.motionV8);
  const old=await equip(base,'suit');
  const top=await equip(p,'suit');
  assert.notEqual(old.geometry.attributes.position,top.geometry.attributes.position);
  assert.notDeepEqual(old.geometry.attributes.skinWeight.array,top.geometry.attributes.skinWeight.array);
  await equip(p,'hat_tricorn');await equip(p,'classic_pants');await equip(p,'boots_classic');
  p.play('run');p.setExpression('smile',3);p.talk(1);
  for(const id of ['shirt','cloth_tshirt','cloth_tank','cloth_singlet','cloth_coat','suit',
    'privateer_admiral','privateer_pearl','privateer_jade','privateer_cinder']){
    const m=await equip(p,id);
    assert.equal(m.skeleton,bones);assert.equal(m.userData.characterVersion,9);
    const w=m.geometry.attributes.skinWeight;
    for(let i=0;i<w.count;i++){
      const sum=w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i);
      if(!(Math.abs(1-sum)<1e-5))assert.fail('Bad shoulder weights '+id);
    }
    p.update(1/60);
    assert.equal(requireV9(p),p);assert.equal(p._performance,face);
    assert.equal(body.geometry.userData.basePos,points);
    if(p.items.head.decal)assert.equal(p.items.head.decal.skeleton,bones);
  }
  for(const s of ['head','outfit','base','boots'])unequip(p,s);
  assert.equal(requireV9(p),p);assert.equal(p._v9Body,points);
  assert.equal(p.atlasMeshes[0],body);assert.equal(body.skeleton,bones);
  assert.equal(p._performance,face);
});
