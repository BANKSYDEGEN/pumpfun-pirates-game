import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createUnderwaterLook} from '../js/dock/underwaterLook.js';

function fixture(){
 const scene=new T.Scene(),sky=new T.Group(),ocean=new T.Mesh(new T.PlaneGeometry(),new T.ShaderMaterial());
 scene.background=new T.Color(0xff93a7);scene.fog=new T.FogExp2(0xd19f94,.0042);
 const hemi=new T.HemisphereLight(0xffe0b0,0x224455,1.9),sun=new T.DirectionalLight(0xffe0c0,2.1);
 const camera=new T.PerspectiveCamera(), look=createUnderwaterLook({scene,sky,ocean,hemi,sun});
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
 f.wet(.13,f.unchanged);
 f.wet(.3,()=>assert.equal(f.sky.visible,false));
 f.wet(.13,()=>assert.equal(f.sky.visible,false));
 f.wet(-.12,f.unchanged);
 f.wet(.13,f.unchanged);
 f.wet(2,()=>assert.equal(f.sky.visible,false));f.camera.position.x=100;
 f.wet(.13,f.unchanged);f.look.draw(null,f.camera,1/30,f.unchanged);
});
