import test from 'node:test';
import assert from 'node:assert/strict';
import {createSky,createOcean} from '../js/ocean.js';

test('sky uses one original dome and no texture allocation or extra render layers',()=>{
 const sky=createSky();try{
   assert.equal(sky.mesh.material.isShaderMaterial,true);
   assert.equal(sky.mesh.children.length,0);
   assert.equal(sky.mesh.geometry.parameters.radius,6500);
   assert.ok(Object.values(sky.uniforms).every(u=>!u.value?.isTexture));
   const src=sky.mesh.material.fragmentShader;
   assert.match(src,/float ahead = noise\(uv \+ ray\)/);
   assert.match(src,/float ribbons = 0\.73 \* noise\(highUV\)/);
   assert.match(src,/float twilight = 1\.0 - smoothstep\(-0\.19, 0\.010, uSunDir\.y\)/);
   assert.match(src,/float graded = smoothstep\(0\.025, 0\.125, y\)/);
   assert.match(src,/float air = smoothstep\(0\.027, 0\.116, y\)/);
   assert.match(src,/col = mix\(uHorizon, uFogColor, down\)/);
 }finally{sky.mesh.geometry.dispose();sky.mesh.material.dispose();}
});

test('sky styling does not add a sea texture or share altered sky colors with the water',()=>{
 const sky=createSky(),sea=createOcean('low');try{
   assert.notEqual(sky.uniforms.uHorizon,sea.uniforms.uSkyHorizon);
   assert.notEqual(sky.uniforms.uFogColor,sea.uniforms.uFogColor);
   assert.match(sea.mesh.material.vertexShader,/uniform vec4 uSkirt/);
   assert.doesNotMatch(sea.mesh.material.fragmentShader,/duskAir|highUV|sunVis \* twilight/);
 }finally{sky.mesh.geometry.dispose();sky.mesh.material.dispose();sea.mesh.geometry.dispose();sea.mesh.material.dispose();sea.uniforms.uNoise.value.dispose();}
});
