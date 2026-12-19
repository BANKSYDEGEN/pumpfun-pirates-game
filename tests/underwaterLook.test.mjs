import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createUnderwaterLook} from '../js/dock/underwaterLook.js';

function fixture(renderer){
 const scene=new T.Scene(),sky=new T.Group(),ocean=new T.Mesh(new T.PlaneGeometry(),new T.ShaderMaterial());
 scene.background=new T.Color(0xff93a7);scene.fog=new T.FogExp2(0xd19f94,.0042);
 const hemi=new T.HemisphereLight(0xffe0b0,0x224455,1.9),sun=new T.DirectionalLight(0xffe0c0,2.1);
 const camera=new T.PerspectiveCamera(), look=createUnderwaterLook({scene,sky,ocean,hemi,sun,renderer});
 const state=()=>[scene.background,scene.background.getHex(),scene.fog.color.getHex(),scene.fog.density,sky.visible,ocean.material,sun.intensity,hemi.intensity,hemi.color.getHex(),hemi.groundColor.getHex(),sun.color.getHex()];
 const original=state();
 const wet=(depth,fn)=>look.draw({depth,kind:'sea'},camera,1/30,fn);
 const unchanged=()=>assert.deepEqual(state(),original);
 return {scene,sky,ocean,camera,state,original,wet,unchanged,look};
}
test('measured depth switches scene optics only during underwater draw, with exact restoration even if renderer throws',()=>{
 const f=fixture();
 for(let i=0;i<4;i++)f.wet(2,()=>{
  assert.ok(f.scene.fog.density>.02);assert.notEqual(f.scene.background,f.original[0]);
  assert.equal(f.sky.visible,false);assert.equal(f.ocean.material.side,T.BackSide);
 });
 f.unchanged();assert.throws(()=>f.wet(2,()=>{throw Error('frame failed');}),/frame failed/);f.unchanged();
});
test('slightly above the surface never tints; entry and exit tolerate wave jitter; teleport and null restore',()=>{
 const f=fixture();
 f.wet(.06,f.unchanged);
 f.wet(.3,()=>assert.equal(f.sky.visible,false));
 f.wet(.13,()=>assert.equal(f.sky.visible,false));
 f.wet(-.12,f.unchanged);
 f.wet(.06,f.unchanged);
 f.wet(2,()=>assert.equal(f.sky.visible,false));f.camera.position.x=100;
 f.wet(.06,f.unchanged);f.look.draw(null,f.camera,1/30,f.unchanged);
});

test('free-swim eye immediately gets optical treatment without constructing a draw-time water program', async()=>{
 const old=globalThis.requestIdleCallback, idle=[], compile=[];
 let release;
 globalThis.requestIdleCallback=fn=>{idle.push(fn);return 0;};
 const renderer={compileAsync:(mesh,camera,scene)=>{compile.push({mesh,camera,scene});return new Promise(r=>{release=r;});},
   extensions:{has:()=>true},getContext:()=>({isContextLost:()=>false})};
 try {
   const f=fixture(renderer);
   f.look.warm({kind:'sea'},f.camera);f.look.warm({kind:'sea'},f.camera);
   assert.equal(idle.length,1);assert.equal(compile.length,0,'not in current frame');
   f.wet(.17,()=>{assert.equal(f.sky.visible,false);assert.equal(f.ocean.material,f.original[5]);});
   idle[0]({timeRemaining:()=>2});assert.equal(compile.length,1);
   assert.equal(compile[0].mesh.geometry,f.ocean.geometry);assert.equal(compile[0].mesh.parent,null);
   f.wet(.32,()=>assert.equal(f.ocean.material,f.original[5],'no normal-frame workload while shader is pending'));
   release();await Promise.resolve();
   f.wet(.42,()=>assert.notEqual(f.ocean.material,f.original[5]));
   f.look.warm({kind:'sea'},f.camera);assert.equal(idle.length,1);
   f.wet(-.01,f.unchanged);
 } finally {
   if(old===undefined)delete globalThis.requestIdleCallback;else globalThis.requestIdleCallback=old;
 }
});
