import test from 'node:test';
import assert from 'node:assert/strict';
import { createOcean, WATER_FOOTPRINT_FILTER } from '../js/ocean.js';
import { riverMaterial } from '../js/island/riverWater.js';

test('water and inland share the non-Low band filter without new textures or draw layers',()=>{
  const sea=createOcean('ultra'), args={uTime:{value:0},LAKE:{x:-205,z:-130,y:21,r:58},ocean:sea.uniforms};
  const inland=riverMaterial({...args,ultra:true,low:false});
  try {
    assert.ok(sea.mesh.material.fragmentShader.includes(WATER_FOOTPRINT_FILTER));
    assert.ok(inland.fragmentShader.includes(WATER_FOOTPRINT_FILTER));
    assert.match(sea.mesh.material.fragmentShader,/waterBand\(waterFootprint, 12\.0\)/);
    assert.match(inland.fragmentShader,/waterBand\(footprint, 8\.3\)/);
    assert.match(sea.mesh.material.fragmentShader,/waterNoiseWeight\(waterFootprint, 3\.2\)/);
    assert.ok(inland.fragmentShader.indexOf('waterFootprintAt(dFdx(p), dFdy(p))') < inland.fragmentShader.indexOf('rLake > uDiscR) discard'));
    assert.equal(sea.uniforms.uNoise.value.image.data.length,65536);
    assert.doesNotMatch(WATER_FOOTPRINT_FILTER,/texture|discard|uTime\s*=/);
    assert.match(sea.mesh.material.fragmentShader,/float washMip = smoothstep\(3\.5,18\.0,dist\)/);
    assert.match(sea.mesh.material.fragmentShader,/fineSlope \* waterBand\(waterFootprint, 12\.0\)/);
    assert.equal(sea.mesh.isMesh,true); assert.equal(sea.mesh.children.length,0);
  } finally { inland.dispose(); sea.mesh.material.dispose(); sea.mesh.geometry.dispose(); sea.uniforms.uNoise.value.dispose(); }
});

test('storm detail bends only the visual ripples using the same two foam taps',()=>{
  const sea=createOcean('low'),shader=sea.mesh.material.fragmentShader;
  try{
    assert.match(shader,/vec2 chop = p \+ \(foamSeed - \.5\) \* \(\.92 \* breakUp\)/);
    assert.match(shader,/float ft = foamSeed.x \* \.62 \+ foamSeed.y \* \.38/);
    assert.match(shader,/float ph0 = uWaves\[0\]\.w \* dot\(uWaves\[0\]\.xy,p\)/);
    assert.doesNotMatch(sea.mesh.material.vertexShader,/chop|foamSeed/);
  }finally{sea.mesh.material.dispose();sea.mesh.geometry.dispose();sea.uniforms.uNoise.value.dispose();}
});
test('the new AA path does not modify ocean physics, river vertex motion or device floors',()=>{
  const low=createOcean('low'), high=createOcean('high'), ultra=createOcean('ultra');
  const args={uTime:{value:0},LAKE:{x:-205,z:-130,y:21,r:58}};
  const r0=riverMaterial({...args,ultra:false,low:true}),r1=riverMaterial({...args,ultra:true,low:false});
  try {
    assert.equal(low.mesh.material.vertexShader,high.mesh.material.vertexShader);
    assert.equal(ultra.mesh.material.vertexShader,high.mesh.material.vertexShader);
    assert.equal(r0.vertexShader,r1.vertexShader);
    assert.deepEqual(low.mesh.material.defines,{LOW_Q:1});assert.deepEqual(high.mesh.material.defines,{});
    assert.ok(!low.uniforms.uFish); assert.ok(!high.uniforms.uFish); assert.equal(ultra.uniforms.uFish.value.length,6);
  } finally { for(const o of [low,high,ultra]){o.mesh.material.dispose();o.mesh.geometry.dispose();o.uniforms.uNoise.value.dispose();}r0.dispose();r1.dispose(); }
});
