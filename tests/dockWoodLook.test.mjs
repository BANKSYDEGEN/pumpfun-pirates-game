import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { dockWoodMaterial } from '../js/island/plazaShops.js';
import { ShaderLib } from 'three';

test('existing dock wood is unchanged on Low, non-Ultra and distant Ultra LOD', () => {
  for (const m of [dockWoodMaterial(true,true,true),dockWoodMaterial(false,true,false),dockWoodMaterial(false,false,true)]) {
    assert.ok(m.isMeshToonMaterial);
    assert.equal(m.customProgramCacheKey().includes('dock_salt'),false);
  }
});

test('near Ultra uses the existing grain map for satin boards and damp pilings', () => {
  const m=dockWoodMaterial(false,true,true);
  assert.ok(m.isMeshPhongMaterial);
  const program={ uniforms:{},vertexShader:ShaderLib.phong.vertexShader,fragmentShader:ShaderLib.phong.fragmentShader };
  m.onBeforeCompile(program);
  assert.match(program.fragmentShader,/float wet = piling/);
  assert.match(program.fragmentShader,/specularStrength \*= \(0\.10 \+ 0\.18 \* plank \+ 0\.66 \* wet\) \* grain/);
  assert.match(program.fragmentShader,/libTri\(libL/);
  assert.deepEqual(Object.keys(program.uniforms).sort(),['uLib','uLibBump','uLibOn','uLibTile','uWalkFromWorld']);
  const src=readFileSync(new URL('../js/island/plazaShops.js',import.meta.url),'utf8');
  assert.match(src,/\(lv === 0 \? nearWood : wood\)/);
  assert.match(src,/const mat=pick\(mm\.material,lv\);/);
  assert.match(src,/new THREE.Mesh\(geom,mat\)/);
});
