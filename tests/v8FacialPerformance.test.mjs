import assert from 'node:assert/strict';
import test from 'node:test';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
const {createPerformance,cueFace,cueMouth,stepPerformance}=await import('../js/pirateV8Ultra.js');
const step=(r,seconds,voice=0,clip='idle',hz=60)=>{for(let i=0;i<Math.ceil(seconds*hz);i++)stepPerformance(r,1/hz,voice,clip);};
const vals=r=>[...r.face.value.toArray(),...r.mouth.value.toArray()];
test('explicit face cues animate independently and expire at the requested duration',()=>{
 const a=createPerformance(),b=createPerformance();cueFace(a,'smile',.5);step(a,.3);assert.ok(a.face.value.z>.9);assert.ok(a.mouth.value.x>.2);assert.deepEqual(vals(b),Array(8).fill(0));step(a,1.2);assert.deepEqual(vals(a),Array(8).fill(0));
 for(const mood of ['smile','focus','surprise','hurt','shout']){cueFace(a,mood);step(a,.5);assert.ok(vals(a).some(v=>v!==0));assert.ok(vals(a).every(Number.isFinite));}cueFace(a,'neutral');step(a,1.1);assert.deepEqual(vals(a),Array(8).fill(0));
});
test('all explicit visemes have finite distinct opens/spreads and reset to neutral after release',()=>{
 const r=createPerformance(),poses={};for(const name of ['aa','ee','oh','oo','fv','closed']){cueMouth(r,name);step(r,.5);poses[name]=r.mouth.value.toArray();assert.ok(poses[name].every(Number.isFinite));}
 assert.ok(poses.aa[0]>.9&&poses.ee[1]>.9&&poses.oh[1]<-.6&&poses.oo[1]<-.9&&poses.fv[2]>.9&&poses.closed[0]<.001);cueMouth(r,null);step(r,1.1);assert.deepEqual(vals(r),Array(8).fill(0));
});
test('speech toggles mouth shapes on both lower and higher frame rates without residual animation',()=>{
 for(const hz of [30,60,120]){const r=createPerformance(),poses=new Set();for(let i=0;i<hz*3;i++){stepPerformance(r,1/hz,1,'idle');if(i%Math.floor(hz/10)===0)poses.add(r.mouth.value.x.toFixed(2));}assert.ok(poses.size>10);step(r,1.1,0,'idle',hz);assert.deepEqual(vals(r),Array(8).fill(0));}
});
test('cannon is a temporary automatic focused face, and unknown cues are safe',()=>{const r=createPerformance();step(r,.5,0,'cannon');assert.ok(r.face.value.x<-.25);assert.ok(r.face.value.y>.35);step(r,1.1);assert.deepEqual(vals(r),Array(8).fill(0));cueFace(r,'unknown');cueMouth(r,'unknown');step(r,.3);assert.deepEqual(vals(r),Array(8).fill(0));});
