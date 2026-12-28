import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {vaultMaterial} from '../js/island/skullVaultLook.js';
const src=m=>createHash('sha256').update(m.vertexShader).update(m.fragmentShader).update(JSON.stringify(m.defines)).digest('hex');
const tex=m=>createHash('sha256').update(m.uniforms.tStone.value.image.data).digest('hex');
test('compact cave shader is byte exact and High keeps the same generated stone tile',()=>{
 const low=vaultMaterial(true,{value:0},{x:0,y:0,z:0}),hi=vaultMaterial(false,{value:0},{x:0,y:0,z:0});
 assert.equal(src(low),'ec9698e898e5e0c0c8ee08c8b44065753b8e4cb406cda3129c673dcf0569a567');
 assert.equal(tex(low),'a13458da1095f9a9275410db5bdadf4f806a1d806e93f6498b38c3c66444e4bd');assert.equal(tex(hi),'87d0781e7e14a549237b7df487467c78f1e596398f97013afae1181a715b4490');
 assert.deepEqual(Object.keys(hi.uniforms).sort(),['tStone','uOrigin','uTime']);
 assert.deepEqual(hi.defines,{});
 assert.doesNotMatch(low.fragmentShader,/float mineral=|float damp=/);
 assert.match(hi.fragmentShader,/if\(id==0\.\|\|id==11\.\)\{\s+float mineral=/);
 const start=hi.fragmentShader.indexOf('// High-only stone finish:'),end=hi.fragmentShader.indexOf('if(id==0.||id==11.)result*=',start);
 const added=hi.fragmentShader.slice(start,end);assert.doesNotMatch(added,/(?:texture2D|texture|sin|cos|lamp|pow)\s*\(/);
 // Removing only the new block reconstructs the original High source.
 const original=hi.fragmentShader.replace(/\s*\/\/ High-only stone finish:[\s\S]*?result\+=spec\*tint\*damp\*vec3\(\.042,\.085,\.107\);\s*\}/,'');
 const orig=Object.assign({},hi,{fragmentShader:original});assert.equal(src(orig),'7e6e0b5b21fac52d583a5673d186b66cf401cc9ea4be607ee85527ef540ac996');
});
