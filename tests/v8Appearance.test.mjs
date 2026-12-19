import test from 'node:test';
import assert from 'node:assert/strict';
import { pirateLookRevision, applyV8Finish } from '../js/pirateGLB.js';
import { sampleBraidClearance, v8SideLockStep } from '../js/pirateItems.js';

test('desktop V8 is appearance-only; legacy, phone, Low and custom bodies keep their original path', () => {
  assert.equal(pirateLookRevision({}),8);
  assert.equal(pirateLookRevision({body:'v8',query:'?pirateLook=v7'}),8);
  assert.equal(pirateLookRevision({body:'v7'}),7);
  assert.equal(pirateLookRevision({query:'?pirateLook=v7'}),7);
  assert.equal(pirateLookRevision({body:'v8',phone:true}),7);
  assert.equal(pirateLookRevision({lod:'lo',body:'v8'}),7);
  assert.equal(pirateLookRevision({alternate:true}),7);
  assert.equal(pirateLookRevision({body:'v5'}),7);
});

test('braid clearance interpolates across adjacent rings without a step or changing endpoints', () => {
  const rings=[0,.03,.06];
  assert.equal(sampleBraidClearance(rings,-1),0);
  assert.equal(sampleBraidClearance(rings,2),.06);
  assert.equal(sampleBraidClearance(rings,.0225),.045);
  assert.ok(Math.abs(sampleBraidClearance(rings,.015001)-sampleBraidClearance(rings,.014999)) < .00001);
});

test('side locks retain finite clearance at the braid graph boundary', () => {
  const graph=new Map([[1,new Set([2,3])],[2,new Set([1])],[3,new Set([1])]]);
  // 3 belongs to the braid and does not participate in the side-lock map.
  const current=new Map([[1,.02],[2,.08]]);
  const smoothed=v8SideLockStep(current,graph,true);
  assert.equal(smoothed.get(1),.05);
  assert.equal(smoothed.get(2),.05);
  assert.equal(v8SideLockStep(current,graph,false).get(1),.08);
  assert.equal(current.get(1),.02);
});

test('body finish adds no samplers and only uses original skin/hair masks', () => {
  const shader={fragmentShader:'#include <opaque_fragment>',uniforms:{}};
  assert.equal(applyV8Finish(shader,true),shader);
  assert.match(shader.fragmentShader,/skinMask8.*mask7\.r/);
  assert.match(shader.fragmentShader,/hairMask8.*mask7\.g/);
  assert.match(shader.fragmentShader,/fwidth\(pore8\)/);
  assert.doesNotMatch(shader.fragmentShader,/sampler2D|texture2D/);
  assert.deepEqual(shader.uniforms,{});
  assert.match(shader.fragmentShader,/hairAxis8 = vec3\(1\.0, \.23/);
});

test('male right-arm pump.fun pill is isolated from V8 shading at filtered edges', () => {
  const src = () => ({fragmentShader:'#include <opaque_fragment>'});
  const male = applyV8Finish(src(), false).fragmentShader;
  assert.match(male,/pillZone8 = abs\(vBind7 - vec3\(-\.224,\.773,-\.002\)\)/);
  assert.match(male,/hairMask8 \*= keepInk8; skinMask8 \*= keepInk8;/);
  assert.doesNotMatch(applyV8Finish(src(),true).fragmentShader,/pillZone8/);
});
