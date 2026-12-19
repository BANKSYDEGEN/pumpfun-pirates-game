import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs',import.meta.url);
const { bodyFX, newBody, waterFX }=await import('../js/onfoot/physics.js');

for(const low of [true,false])test('wake fragments trail motion and follow the changing water slope; spray stays one soft point pool '+low,()=>{
  const scene=new T.Scene(),fx=waterFX(scene,low);
  const b=newBody();Object.assign(b,{swim:true,surf:0,wetFX:true,fxX:0,fxZ:0});
  let h=0,samples=0;
  bodyFX(fx,b,1,0,5,1/60,(x)=>{samples++;return x*.30+h;});
  const foam=scene.children.find(x=>x.name==='foot_ripple'&&x.visible);
  assert.ok(foam);assert.equal(foam.rotation.y,Math.PI/2);
  assert.ok(foam.geometry.index.count/3 <= (low?40:64));
  assert.equal(foam.material.forceSinglePass,true);
  const p=foam.geometry.attributes.position;
  for(let i=0;i<p.count;i++)assert.ok(p.getZ(i)<0,'every strip is behind the swimmer');
  const now=performance.now(); fx.update(now+45);h=.5;fx.update(now+170);fx.update(now+290);
  assert.ok(foam.position.x<1&&foam.position.y>.65&&foam.rotation.x<-.15);
  assert.ok(samples<=6);
  const spray=scene.getObjectByName('foot_splash');
  assert.equal(spray.geometry.attributes.position.count,low?24:48);
  const shader={uniforms:{},vertexShader:'gl_PointSize = size;',fragmentShader:'#include <alphatest_fragment>'};
  spray.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/gl_PointCoord/);
  assert.match(shader.fragmentShader,/smoothstep\(\.17,1\.,q\)/);
  assert.match(shader.vertexShader,/uSprayAge/);
});
