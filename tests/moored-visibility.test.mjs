import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three-0.165.0/build/three.module.js';
import { readFileSync } from 'node:fs';

function rig(){
  const src=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
  const code=src.slice(src.indexOf('const dockFrustum ='),src.indexOf('function frame() {',src.indexOf('const dockFrustum =')));
  const camera=new THREE.PerspectiveCamera(70,1.5,.1,2000);
  const scene=new THREE.Scene(), enemies=[],playerView={presenting:false,immersive:false};
  const pop=(x,z,other={})=>{
    const mesh=new THREE.Group();mesh.userData.len=40;mesh.position.set(x,0,z);scene.add(mesh);
    const e={mesh,remote:true,net:{kind:'player'},anchor:true,_safe:true,alive:true,speed:0,...other};
    enemies.push(e);return e;
  };
  const renderer={render(){}};
  const draw=Function('THREE','enemies','camera','scene','playerView','composer','renderer',code+';return drawGameFrame;')(
    THREE,enemies,camera,scene,playerView,null,renderer);
  return {camera,scene,pop,draw,playerView,renderer};
}
test('actual Three r165 frustum skips only hidden remote moorings and restores on camera turn',()=>{
  assert.equal(THREE.REVISION,'165');
  const {camera,pop,draw,renderer}=rig();
  const hulls=[pop(0,-250),pop(0,250),pop(0,30),pop(0,250,{anchor:false}),pop(0,250,{net:{kind:'bot'}}),
               pop(0,250,{sinking:1}),pop(0,-200),pop(0,250,{remote:false})];
  hulls[6].mesh.visible=false;
  const visible=()=>hulls.map(e=>Number(e.mesh.visible));
  let sample;
  renderer.render=()=>sample=visible();draw();
  assert.deepEqual(sample,[1,0,1,1,1,1,0,1]);
  assert.deepEqual(visible(),[1,1,1,1,1,1,0,1]);
  camera.rotation.y=Math.PI;draw();assert.deepEqual(sample,[0,1,1,1,1,1,0,1]);
});
test('visibility is restored on renderer errors and XR bypasses desktop culling',()=>{
  const {pop,draw,renderer,playerView}=rig();const e=pop(0,220);pop(0,-220);pop(0,100);
  renderer.render=()=>{assert.ok(!e.mesh.visible);throw Error('test render error');};
  assert.throws(draw,/test render error/);assert.ok(e.mesh.visible);
  playerView.presenting=playerView.immersive=true;
  renderer.render=()=>assert.ok(e.mesh.visible);draw();
});
test('fog beyond the entire ship, near margins, and 13 moored ships',()=>{
  const {pop,draw,renderer,scene}=rig();scene.fog=new THREE.FogExp2(0x334444,.01);
  const ships=[pop(0,-349),pop(0,-351),pop(0,-80)];
  for(let i=0;i<10;i++)ships.push(pop(i*18,225));
  let shown=0;renderer.render=()=>{shown=ships.filter(s=>s.mesh.visible).length};draw();
  assert.equal(shown,2);assert.ok(ships.every(s=>s.mesh.visible));
});
