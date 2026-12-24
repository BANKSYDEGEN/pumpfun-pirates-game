import './helpers/threeRegister.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { nodeDraco } from './helpers/armDraco.mjs';
import { fakeDom } from './helpers/fakeDom.mjs';
import { createFollowers } from '../js/onfoot/followers.js';
import { PirateGLB } from '../js/pirateGLB.js';
import { getCrewLoadout, setCrewLoadout } from '../js/crewLoadout.js';
import { gfxFlags } from '../js/phoneMode.js';

function scene(t,low,extra={}) {
  const {doc}=fakeDom(), create=doc.createElement;
  doc.baseURI='file:///';
  doc.createElement=tag=>{
    const el=create(tag);
    if(tag==='canvas')el.getContext=()=>new Proxy({}, {get:(_,k)=>
      k==='getImageData'?(_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):
      k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});
    return el;
  };
  const walker={w:{x:0,y:3,z:.16,yaw:0,jumps:1}};
  const deckAt=(x,z)=>Math.abs(x)<=2 && z>=0?3:null;
  const world={deckAt,ground:(x,z)=>deckAt(x,z)??-3,water:(x,z)=>deckAt(x,z)===null?0:null,blocked:()=>false};
  const team=createFollowers({scene:new T.Scene(),world,walker,low,stageLocal:true,shoreRoster:{health:()=>100},...extra});
  t.after(()=>team.dispose());
  for(let i=0;i<5;i++)team.prepareNext();
  return {team,walker};
}

// Keep the real body, rig and wardrobe. Use local geometry in place of network textures.
async function geometryOnly(url){
  const source=readFileSync(new URL('../'+new URL(url,'file:///').pathname.slice(1),import.meta.url));
  const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder);
  loader.register(()=>({name:'geometryTest',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));
  return loader.parseAsync(source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength),'');
}

test('staged local crew equip their actual clothes while hidden and reuse the same meshes on landing',async t=>{
  const flags={...gfxFlags}, original=getCrewLoadout();
  t.after(()=>{Object.assign(gfxFlags,flags);setCrewLoadout(original);});
  globalThis.self=globalThis;
  globalThis.Image=class{set src(s){queueMicrotask(()=>this.onload?.())}};
  t.mock.method(GLTFLoader.prototype,'loadAsync',geometryOnly);
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
  Object.assign(gfxFlags,{ultra:false,compact:true,phoneMode:true,nativeTex:false});
  setCrewLoadout({crewhat:'tricorn',crewoutfit:'shirt',crewpants:'classic_pants',crewboots:'boots_classic'});
  const colors={skin:'classic',shipHull:'#123456',shipTrim:'#ef9876'};
  const {team}=scene(t,true,{colorsOf:()=>colors});
  const crew=team.list;
  assert.equal(crew.length,3);
  const ready=()=>crew.every(c=>['head','outfit','base','boots'].every(slot=>c.p.viewLook.v4?.items?.[slot]?.obj));
  for(let i=0;i<100&&!ready();i++)await new Promise(r=>setImmediate(r));
  assert.ok(ready(),'all three hidden rigs have their outfits before entry');
  const before=crew.map(c=>{
    const look=c.p.viewLook;
    assert.equal(c.p.object.visible,false);
    assert.deepEqual(look.gear,c.p.object.userData.gear);
    assert.deepEqual(look.gearColors,colors);
    return {ticket:look.v4.gearTicket,shirt:look.v4.items.outfit.obj};
  });
  const walks=crew.map(c=>t.mock.method(c.p.object,'traverse'));
  team.enter(true);team.update(1/60);team.exit();team.enter(true);
  for(const [i,c] of crew.entries()){
    assert.equal(walks[i].mock.callCount(),0);
    assert.equal(c.p.viewLook.v4.gearTicket,before[i].ticket);
    assert.equal(c.p.viewLook.v4.items.outfit.obj,before[i].shirt);
  }
  const rig=crew[0].p.viewLook.v4;
  rig.gearKey=null;
  team.exit();team.enter(true);
  assert.ok(rig.gearTicket>before[0].ticket,'failed gear can still retry');
  assert.equal(crew[1].p.viewLook.v4.gearTicket,before[1].ticket);
});

test('a uniform change before body arrival updates the queued outfit and combat wrapper together',t=>{
  t.mock.method(PirateGLB,'create',()=>new Promise(()=>{}));
  const original=getCrewLoadout();
  t.after(()=>setCrewLoadout(original));
  setCrewLoadout({crewoutfit:'shirt'});
  const {team}=scene(t,true);
  setCrewLoadout({crewoutfit:'suit',crewhat:'tricorn'});
  team.enter(true);
  for(const c of team.list){
    assert.equal(c.p.viewLook.v4,null);
    assert.equal(c.p.figure.userData.gear.outfit,'suit');
    assert.equal(c.p.figure.userData.gear.hat,'tricorn');
    assert.deepEqual(c.p.figure.userData.gear,c.p.object.userData.gear);
  }
});

test('remote followers still appear together on explicit paced entry',t=>{
  t.mock.method(PirateGLB,'create',()=>new Promise(()=>{}));
  const {team}=scene(t,true,{count:2,gearOf:()=>({outfit:'shirt'}),shoreRoster:null});
  team.enter(true);
  assert.equal(team.list.length,2);
  assert.ok(team.list.every(c=>c.p.object.visible));
});

for(const low of [true,false])test('staged '+(low?'low':'high')+' dock paint keeps the full formation moving',t=>{
  t.mock.method(PirateGLB,'create',()=>new Promise(()=>{}));
  const {team,walker}=scene(t,low),crew=team.list;
  const poses=crew.map(c=>t.mock.method(c.p,'update'));
  team.enter(true);
  assert.ok(crew.every(c=>!c.p.object.visible&&c.body.y===3&&!c.body.swim));
  const formation=crew.map(c=>[c.x,c.z]);
  const counts=[];
  for(let n=0;n<6;n++){
    walker.w.z+=.21;
    team.update(1/60);
    counts.push(crew.filter(c=>c.p.object.visible).length);
    for(let i=0;i<crew.length;i++){
      if(!crew[i].p.object.visible)assert.equal(poses[i].mock.callCount(),0);
      assert.equal(crew[i].p.object.position.z,crew[i].z);
      assert.equal(crew[i].body.swim,false);
    }
  }
  assert.deepEqual(counts,low?[0,1,1,2,2,3]:[1,2,3,3,3,3]);
  team.exit();walker.w.z=.16;team.enter();
  assert.ok(crew.every(c=>c.p.object.visible));
  assert.deepEqual(crew.map(c=>[c.x,c.z]),formation);
  team.exit();team.enter(true);
  crew[1].fight='gun';crew[2].zip=true;
  team.update(1/60);
  assert.ok(crew[1].p.object.visible&&crew[2].p.object.visible);
  team.exit();team.update(1/60);
  assert.ok(crew.every(c=>!c.p.object.visible));
});
