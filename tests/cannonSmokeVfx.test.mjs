import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { FX } from '../js/fx.js';
const origin = new T.Vector3(0,2.1,0), direction = new T.Vector3(1,0,0);
globalThis.document ||= { createElement:()=>({ getContext:()=>({ clearRect(){}, fillRect(){} }) }) };

test('cannon ash uses three/five/seven existing points, never a solid ball or an extra attribute',()=>{
  for(const [q,n] of [['low',3],['high',5],['ultra',7]]){
    const scene=new T.Scene(), fx=new FX(scene,q), before=scene.children.length;
    fx.muzzle(origin,direction);
    assert.equal(fx.soft.n,n);assert.equal(fx.puff.n,0);
    assert.equal(fx.fire.n,0); assert.equal(fx.glow.n,1+Math.round(10*fx.q));
    assert.ok(fx.glow.size[0]>=.55 && fx.glow.size[0]<=.73); assert.ok(fx.glow.life[0]<.14);
    assert.equal(scene.children.length,before);
    assert.deepEqual(Object.keys(fx.soft.points.geometry.attributes),['position','aColor','aSize','aAlpha']);
    assert.equal(fx.soft.points.material.depthWrite,false);
    assert.equal(Boolean(fx.soft.points.material.defines.SMOKE_BILLOW),q!=='low');
    for(let i=0;i<n;i++)assert.ok(fx.soft.size[i]<0);
    fx.update(1/60,1/60);
    assert.ok(fx.soft.alpha[0]<.05);
    const x0=fx.soft.pos[0],y0=fx.soft.pos[1],s0=fx.soft.size[0];
    for(let f=2;f<27;f++)fx.update(1/60,f/60);
    assert.ok(fx.soft.alpha[0]>.4);
    assert.ok(fx.soft.pos[0]>x0 && fx.soft.pos[1]>y0 && fx.soft.size[0]<s0);
    for(let f=27;f<175;f++)fx.update(1/60,f/60);
    assert.equal(fx.soft.n,0); assert.equal(fx.soft.points.geometry.drawRange.count,0);
  }
});

test('ship damage, splashes and wake are still regular pooled effects; battery uses the single shared plume',()=>{
  const fx=new FX(new T.Scene(),'low'), p=new T.Vector3(1,0,2);
  fx.smoke(p,false);fx.wake(p,direction);fx.spray(p,direction);fx.splash(p);
  assert.ok(fx.soft.n>3);for(let i=0;i<fx.soft.n;i++)assert.ok(fx.soft.size[i]>0);
  const src=readFileSync(new URL('../js/dock/battery.js',import.meta.url),'utf8');
  assert.match(src,/fx\?\.muzzle\(_p\.clone\(\), _w\.clone\(\)\)/);
  const shot=src.slice(src.indexOf('  function shoot('),src.indexOf('  function fire('));
  assert.doesNotMatch(shot,/fx\?\.smoke\(/);
});
