import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createOcean} from '../js/ocean.js';
import {riverMaterial} from '../js/island/riverWater.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
test('optical grade preserves ocean and river vertex program, uniform budgets and existing transparency',()=>{
  for (const [quality,ou,ru] of [['low',34,17],['high',39,18],['ultra',41,18]]) {
    const o=createOcean(quality),r=riverMaterial({uTime:{value:0},low:quality==='low',ultra:quality==='ultra',LAKE:{x:0,z:0,r:20}});
    try {
      const om=o.mesh.material;
      assert.equal(hash(om.vertexShader),'6a6bcb6a8ae4bdb96f34565a303b6452d62c1decaf1172b2827db4b165a88c3a');
      assert.equal(hash(r.vertexShader),'7e9948dcef0d91a2d0f8a8ecd9583774320b629ac33945c6015c1fa0b09ca971');
      assert.equal(Object.keys(om.uniforms).length,ou);
      assert.equal(Object.keys(r.uniforms).length,ru);
      assert.equal(om.transparent,true);
      assert.equal(om.depthWrite,true);
      assert.equal(r.transparent,true);
      assert.doesNotMatch(om.fragmentShader+r.fragmentShader,/uSceneDepth|uSceneColor|uWaterContacts|uSceneCapture/);
    } finally {o.mesh.geometry.dispose();o.mesh.material.dispose();o.uniforms.uNoise.value.dispose();r.dispose();}
  }
});
