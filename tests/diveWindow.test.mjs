import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createSky,createOcean} from '../js/ocean.js';
import {createUnderwaterLook} from '../js/dock/underwaterLook.js';

function rig(quality,renderer,film=false) {
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(70,1.6,.08,9000);
  const {mesh:sky,uniforms:u}=createSky(film),{mesh:ocean}=createOcean(quality,film);
  const hemi=new T.HemisphereLight(),sun=new T.DirectionalLight();
  scene.fog=new T.FogExp2(0x24414d,.004);
  scene.background=new T.Color(0x9ac6f3);
  scene.add(sky,ocean,hemi,sun);
  const look=createUnderwaterLook({scene,sky,ocean,hemi,sun,renderer,quality});
  const saved=[ocean.material,sky.material,u.uDiveWindow.value,u.uDiveTint.value,scene.background];
  const dry=()=>{
    const current=[ocean.material,sky.material,u.uDiveWindow.value,u.uDiveTint.value,scene.background];
    current.forEach((v,i)=>assert.equal(v,saved[i]));
    assert.equal(u.uDiveWindow.value.x,0);
    assert.equal(scene.fog.density,.004);
  };
  const draw=(depth,frame)=>{
    camera.position.y=-depth;
    return look.draw({kind:'sea',depth,surface:0},camera,.1,frame);
  };
  return {scene,camera,sky,u,ocean,look,draw,dry};
}

for (const tier of ['low','high','ultra']) {
  test(tier+' shares the live sky and underside during a dive, then restores surface optics',()=>{
    const f=rig(tier,undefined,tier==='ultra'),{u,ocean,sky}=f;
    const surface=ocean.material;
    u.uTime.value=143.2;
    const wet=()=>{
      assert.ok(sky.visible);
      assert.equal(ocean.material.side,T.BackSide);
      assert.equal(ocean.material.uniforms.uDiveWindow.value,u.uDiveWindow.value);
      assert.equal(ocean.material.uniforms.uDiveTint.value,u.uDiveTint.value);
      assert.deepEqual(u.uDiveWindow.value.toArray(),[11.1,1,1,143.2]);
      assert.equal(ocean.material.vertexShader,surface.vertexShader);
      assert.equal(ocean.material.uniforms.uWaves,surface.uniforms.uWaves);
      assert.ok(f.scene.fog.density>.02 && f.scene.fog.density<.05);
    };
    f.draw(11.1,wet);
    f.dry();
    assert.throws(()=>f.draw(11.1,()=>{wet();throw Error('failed frame');}),/failed frame/);
    f.dry();
    u.uSunVis.value=0;
    u.uStorm.value=1;
    f.draw(4,()=>{
      assert.ok(u.uDiveWindow.value.y>1 && u.uDiveWindow.value.z>1);
      assert.equal(ocean.material.uniforms.uDaylight.value,0);
      assert.equal(f.scene.getObjectByName('underwater_god_rays').visible,false);
    });
    f.draw(-.2,f.dry);
    sky.visible=false;
    f.draw(2,()=>assert.equal(sky.visible,false));
    assert.equal(sky.visible,false);
    f.dry();
  });
}

test('without idle callbacks the live window works while underside compilation is pending',async()=>{
  const old=globalThis.requestIdleCallback;
  let resolveCompile,started,compileCount=0;
  const compiling=new Promise(resolve=>{started=resolve;});
  const renderer={
    getContext:()=>({isContextLost:()=>false}),
    compileAsync:()=>{compileCount++;started();return new Promise(resolve=>{resolveCompile=resolve;});}
  };
  try {
    delete globalThis.requestIdleCallback;
    const f=rig('low',renderer),surface=f.ocean.material;
    f.look.warm({kind:'sea'},f.camera);
    f.look.warm({kind:'sea'},f.camera);
    assert.equal(compileCount,0);
    await compiling;
    f.draw(3,()=>{
      assert.equal(f.ocean.material,surface);
      assert.equal(f.u.uDiveWindow.value.x,3);
      assert.ok(f.sky.visible);
    });
    resolveCompile();await Promise.resolve();
    f.draw(3,()=>assert.equal(f.ocean.material.side,T.BackSide));
    assert.equal(compileCount,1);
    f.dry();
  } finally {
    if(old===undefined)delete globalThis.requestIdleCallback;
    else globalThis.requestIdleCallback=old;
  }
});
