import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs',import.meta.url);
const {createOcean,waveHeight}=await import('../js/ocean.js');
const {seaLife}=await import('../js/seaLife.js');

for (const tier of ['low','high','ultra']) test('real model pose selects one transmitted silhouette in '+tier,()=>{
  const scene=new T.Scene(),o=createOcean(tier),candidate=[];
  const islands={isFree:()=>true,harborZone:{wildlifeLand:()=>false}};
  const path={x:-5,z:4}, m=new T.Matrix4(), v=new T.Vector3();
  const run=seaLife(scene,islands,waveHeight,tier,()=>{},null,(...args)=>candidate.push(args));
  const dolphin=scene.getObjectByName('sea_dolphin');
  for(const t of [11.206,27.675]){
    o.clearDolphin();candidate.length=0;run(t,path,true);
    assert.ok(candidate.length>0, String(t));
    for(const [i,b] of candidate.entries()){
      const index=i+(t>27?1:0); // member zero actually breaches here
      dolphin.getMatrixAt(index,m);v.setFromMatrixPosition(m);
      assert.ok(v.distanceTo({x:b[0],y:b[1],z:b[2]})<2e-5);
      assert.ok(v.y<waveHeight(v.x,v.z,t)-.35);
      o.addDolphin(...b,100-i*2);
    }
    assert.equal(o.uniforms.uDolphin.value.w,candidate.at(-1)[4]);
    o.addDolphin(999,0,999,0,2,900);
    assert.notEqual(o.uniforms.uDolphin.value.x,999);
  }
  islands.harborZone={wildlifeLand:()=>true};
  candidate.length=0;run(12,path,true);assert.equal(candidate.length,0);
  o.clearDolphin();assert.equal(o.uniforms.uDolphin.value.w,0);
  const src=o.mesh.material.fragmentShader;
  assert.match(src,/dist < 38\.0 && V\.y > 0\.17 && st < \.94/);
  assert.match(src,/depthToBody > \.15 && depthToBody < min\(depth,4\.9\)/);
  assert.match(src,/attenuation=exp\(-\.185\*travel\)/);
  assert.match(src,/shelfClarity[^;]*smoothstep\(6\.2,11\.2,depth\)/);
  assert.equal(o.mesh.children.length,0);
  o.mesh.geometry.dispose();o.mesh.material.dispose();o.uniforms.uNoise.value.dispose();
});
