import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createWalker } from '../js/onfoot/walker.js';
import { createTps } from '../js/onfoot/tps.js';
import { El, fakeDom } from './helpers/fakeDom.mjs';

const rooms = [{x:0,z:1.5,ux:1,uz:0,vx:0,vz:1,hw:2.1,hd:1.5,y0:0,ceil:2.14}];
function roomWorld() {
  // Run the production room clamp with a low ceiling and an open doorway at z=0.
  const src=readFileSync(new URL('../js/dock/world.js',import.meta.url),'utf8');
  const code=src.slice(src.indexOf('  function camClamp(out,'),src.indexOf('  const _cf = new THREE.Vector3();'));
  const camClamp=new Function('CAM_ROOMS','toF','lighthouse','tavernRoot','FM','indoorWalls','underRoof',`${code}\nreturn camClamp;`)(rooms,(x,z)=>[x,z],null,null,{},()=>{},()=>null);
  return {
    ground:()=>0,
    blocked:(x,z)=>Math.abs(x)>2.1 || z>3 || (z<0&&Math.abs(x)>.65),
    camClamp,
  };
}
function mount(touch) {
  const {doc}=fakeDom(), world=roomWorld();
  globalThis.MutationObserver=class { observe(){} };
  const ce=doc.createElement;
  doc.createElement=(tag)=>{
    const e=ce(tag);
    e.querySelectorAll=(s)=>s==='i'?
      (e.id==='tps-x'?['d','t','b','l','r']:['','','','']).map(className=>Object.assign(new El('i',doc),{className})):[];
    return e;
  };
  const camera=new THREE.PerspectiveCamera(65,1.6,.1,300);
  const canvas=ce('canvas'), pirate={object:new THREE.Group(), update(){}};
  const walker=createWalker({camera,canvas,world,pirate,touch,low:true});
  return {world,camera,canvas,walker};
}

test('an orbit coming through a doorway is constrained on the very first displayed frame',()=>{
  const {camera,walker}=mount(false);
  walker.enter(0,-.12,0);
  assert.ok(camera.position.z< -1);
  walker.w.z=.06;
  walker.update(1/60);
  assert.ok(camera.position.z>=0,'camera is still beyond the doorway');
  assert.ok(camera.position.y<=2.14-.35,'camera is above the indoor ceiling clearance');
  assert.ok(camera.getWorldDirection(new THREE.Vector3()).z>.8,'a collapsed doorway boom must still look forward');
  // Turn toward the back wall; its clearance applies during the easing too.
  walker.w.z=2.65; walker.w.camYaw=Math.PI; walker.w.pitch=.85;
  for(let i=0;i<4;i++){
    walker.update(1/60);
    assert.ok(camera.position.z<=3,'camera crossed the back wall');
    assert.ok(camera.position.y<=2.14-.35,'camera crossed the room ceiling');
  }
});

test('shoulder aim uses the room ceiling before it sets the aim direction',()=>{
  const {world,camera,canvas,walker}=mount(true);
  walker.enter(0,1.8,0);
  const tps=createTps({world,walker,camera,canvas,touch:true,attack(){},pointers:()=>[]});
  tps.tick(1/60,true);
  assert.equal(typeof walker.w.camHook,'function');
  tps.st.pitch=-.8;
  walker.w.camHook(1/60);
  assert.ok(camera.position.y<=2.14-.35,'shoulder camera is above the ceiling clearance');
  assert.ok(camera.position.z>=0 && camera.position.z<=3,'shoulder camera left the room');
});
