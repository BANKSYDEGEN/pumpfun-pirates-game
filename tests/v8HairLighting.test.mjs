import assert from 'node:assert/strict';
import test from 'node:test';
import {applyV8Finish,pirateLookRevision} from '../js/pirateGLB.js';
const before=()=>({fragmentShader:'#include <opaque_fragment>',uniforms:{}});
test('native V8 hair lighting stays within the existing hair mask and follows the active directional light',()=>{
 for(const female of [false,true]) {
  const s=applyV8Finish(before(),female);
  assert.match(s.fragmentShader,/#if NUM_DIR_LIGHTS > 0/);
  assert.match(s.fragmentShader,/directionalLights\[0\].direction/);
  assert.match(s.fragmentShader,/dFdx\(comb8\),dFdy\(comb8\)/);
  assert.match(s.fragmentShader,/outgoingLight \+= diffuseColor\.rgb\*hairMask8\*sheen8/);
  assert.match(s.fragmentShader,/skinMask8\*skinGrain8\*skinAA8\*\.035/);
  assert.doesNotMatch(s.fragmentShader,/texture2D|\bsampler2D\b|dFdx\(diffuseColor\)|diffuseColor\.rgb\s*=/);
  assert.deepEqual(s.uniforms,{});
 }
});
test('native Low, legacy override, alternate bodies and phone never opt into the new finish',()=>{
 for(const a of [{lod:'lo'},{lod:'lo',phone:true,v8Display:true},{alternate:true},{body:'v7'},{query:'?pirateLook=v7'}])assert.equal(pirateLookRevision(a),7);
 assert.equal(pirateLookRevision({lod:'lo',v8Display:true}),8);
 assert.match(applyV8Finish(before(),false).fragmentShader,/pillSafe8/);
 assert.doesNotMatch(applyV8Finish(before(),true).fragmentShader,/pillSafe8/);
});
