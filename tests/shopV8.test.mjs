import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pirateLookRevision} from '../js/pirateGLB.js';
import {mannequinMaterial, STATUE_TONE} from '../js/island/plazaMannequins.js';

test('desktop shop displays can use V8 on Low assets while phone and V7 switch stay unchanged', () => {
  assert.equal(pirateLookRevision({lod:'lo',v8Display:true}),8);
  assert.equal(pirateLookRevision({lod:'lo',v8Display:true,phone:true}),7);
  assert.equal(pirateLookRevision({lod:'lo',v8Display:true,query:'?pirateLook=v7'}),7);
  assert.equal(pirateLookRevision({lod:'lo',v8Display:true,alternate:true}),7);
  assert.equal(pirateLookRevision({lod:'lo'}),7);
  assert.equal(pirateLookRevision({lod:'hi'}),8);
});

test('clothes forms remain shared matte neutral casting materials', () => {
  const a=mannequinMaterial(null,'test'), b=mannequinMaterial(null,'test',true);
  assert.notEqual(a,b);
  assert.equal(mannequinMaterial(null,'test',true),b);
  assert.equal(a.color.getHex(),STATUE_TONE);
  assert.equal(b.color.getHex(),STATUE_TONE);
  assert.equal(a.map,b.map);
  assert.equal(a.normalMap,b.normalMap);
  const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>\n#include <opaque_fragment>'};
  b.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/fwidth\(cast8/);
  assert.doesNotMatch(shader.fragmentShader,/v7Skin|v7Hair|v7Iris|sampler2D/);
});

test('existing store NPC routes explicitly opt in while keeping lightweight body LOD', () => {
  const read=p=>readFileSync(new URL('../js/'+p,import.meta.url),'utf8');
  for(const p of ['island/shopKeepers.js','island/casino.js']){
    assert.match(read(p),/pirateFigure\(\{ low: true, v8Display: !low,/);
  }
  assert.match(read('island/plazaMannequins.js'),/lod: 'lo', v8Display: !low/);
  assert.match(read('dock/pumpfun.js'),/keeper=await PirateGLB.create\(\{lod:'lo',v8Display:true\}\)/);
});
