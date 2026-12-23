import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createOcean } from '../js/ocean.js';
import { createWakes } from '../js/wake.js';
import { readFileSync } from 'node:fs';
test('project unchanged wake foam only onto visible ocean and restore fallback', () => {
  for (const quality of ['low','high','ultra']) {
    const ocean=createOcean(quality,false), wakes=createWakes(quality,ocean.uniforms.uWaves);
    const sea=ocean.mesh.material, wake=wakes.mesh.material, shader=wake.fragmentShader, index=wakes.mesh.geometry.index;
    assert.equal(wake.depthTest,true); assert.equal(wake.stencilWrite,false); assert.equal(wakes.uniforms.uProjection.value,0);
    wakes.projectOn(sea,true);
    assert.equal(sea.stencilWrite,true); assert.equal(sea.stencilZPass,THREE.ReplaceStencilOp); assert.equal(sea.stencilZFail,THREE.KeepStencilOp); assert.equal(sea.stencilWriteMask,1);
    assert.equal(wake.depthTest,false); assert.equal(wake.depthWrite,false); assert.equal(wake.stencilWrite,true); assert.equal(wake.stencilWriteMask,0);assert.equal(wake.stencilFunc,THREE.EqualStencilFunc);assert.equal(wake.stencilRef,1); assert.equal(wakes.mesh.renderOrder,2.01); assert.equal(wakes.uniforms.uProjection.value,1);
    wakes.projectOn(sea,false);
    assert.equal(sea.stencilWrite,false); assert.equal(wake.stencilWrite,false);assert.equal(wake.depthTest,true);assert.equal(wakes.mesh.renderOrder,3); assert.equal(wakes.uniforms.uProjection.value,0);
    wakes.projectOn(sea,true);assert.equal(wake.stencilWrite,true);assert.equal(wake.fragmentShader,shader);assert.equal(wakes.mesh.geometry.index,index);
  }
});
test('entry configures stencil for direct and composited scenes; post target and alternate ocean fall back',()=>{
  const code=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
  assert.match(code,/WebGLRenderer\(\{ canvas, stencil: true/);
  assert.match(code,/stencilBuffer: wakeStencil, samples:/);
  assert.match(code,/renderTarget1\.depthBuffer = false; composer\.renderTarget1\.stencilBuffer = false/);
  assert.match(code,/wakes\.projectOn\(wakeSurface, wakeStencil && ocean\.mesh\.visible && ocean\.mesh\.material === wakeSurface\)/);
});
