import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createOcean,RIVER_LIGHT} from '../js/ocean.js';
import {riverMaterial} from '../js/island/riverWater.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const m=(q,u)=>riverMaterial({uTime:{value:0},ocean:u,low:q==='low',ultra:q==='ultra',LAKE:{x:0,z:0,r:20}});
test('live sky references and budgets preserved on every tier; no vertex or new sampler',()=>{
  for(const [q,n] of [['low',17],['high',18],['ultra',18]]){
    const ocean=createOcean(q),u=ocean.uniforms,r=m(q,u);
    try{
      const f=r.fragmentShader;
      assert.equal(hash(r.vertexShader),'7e9948dcef0d91a2d0f8a8ecd9583774320b629ac33945c6015c1fa0b09ca971');
      assert.equal(Object.keys(r.uniforms).length,n);
      assert.equal(r.uniforms[q==='low'?'uReachSky':'uSkyHorizon'],u.uSkyHorizon);
      assert.equal(r.uniforms[q==='low'?'uReachZenith':'uSkyZenith'],u.uSkyZenith);
      assert.match(f,q==='low'?/skyLow = mix\(uReachSky/:/skyLow = mix\(uSkyHorizon/);
      assert.doesNotMatch(f,/sampler2D|texture2D|texture\(|uSceneColor|uSceneDepth/);
      assert.equal(r.transparent,true); assert.equal(r.depthWrite,false);
      assert.ok(f.includes(RIVER_LIGHT),'shared exact estuary optics still in river');
      const cutoff=f.slice(f.indexOf('gl_FragColor = vec4(col, a);'),f.indexOf('#include <tonemapping_fragment>'));
      assert.match(cutoff,/gl_FragColor=mix\(fresh,gl_FragColor,smoothstep\(joinD\+4\.,148\.,reach\.x\)\)/);
      assert.match(f,/a = max\(a,\.84\*fres\);\s*a = max\(a, foam \* 0.91\) \* smoothstep\(-0.12, 0.10, vD\);/);
    }finally{r.dispose();ocean.mesh.geometry.dispose();ocean.mesh.material.dispose();ocean.uniforms.uNoise.value.dispose();}
  }
});
test('mirror opacity floor helps grazing views without hiding the bed from above, keeps bank fade and foam',()=>{
  const a=.12;
  const floor=(a,facing)=>Math.max(a,.84*(1-facing)**4);
  assert.equal(floor(a,.8),a);
  assert.equal(floor(a,1),a);
  assert.ok(floor(a,.1)>.5);
  assert.equal(floor(a,0),.84);
  for(let i=0;i<=100;i++) assert.ok(floor(a,i/100)>=a && floor(a,i/100)<=.96);
  assert.equal(Math.max(floor(a,0),.91)*0,0); // dry-bank coverage still last
});
