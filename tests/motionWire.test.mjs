import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Batcher} from '../js/transport.js';
import {stanceCode,ladderWeight,readStance} from '../js/onfoot/stanceMotion.js';
import {skinCode,skinName} from '../js/onfoot/footSkin.js';
test('pose and cosmetic wire data round-trip through existing packet deltas and default for older peers',()=>{
 const cfg={hz:10,soloHz:10,keepalive:5},out=[],got=[];
 const tx=new Batcher('sender01',cfg,m=>{out.push(JSON.parse(JSON.stringify(m)));return true;});
 const rx=new Batcher('recv0001',cfg,()=>true);tx.stop();rx.stop();rx.on('s',m=>got.push(m));
 let st={n:'TEST',ft:[0,0,0,0],fs:skinCode('skeleton'),fp:stanceCode({crouch:true})};
 tx.setState(()=>({...st}));tx.flush(true);rx.receive(out.at(-1));
 assert.equal(skinName(got.at(-1).fs),'skeleton');assert.equal(got.at(-1).fp,1);
 st={...st,fp:stanceCode({slide:true})};tx.flush(true);
 assert.equal('fs' in out.at(-1).s,false);rx.receive(out.at(-1));assert.equal(got.at(-1).fs,1);assert.equal(got.at(-1).fp,2);
 st={...st,fp:stanceCode({ride:()=>{},ridePose:'ladder',ladderOver:.5}),fy:31};tx.flush(true);rx.receive(out.at(-1));assert.equal(ladderWeight(got.at(-1).fp,got.at(-1).fy),.5);
 const data={};rx.receive({i:'oldclnt1',s:{n:'OLD',ft:[0,0,0,0]}});assert.equal(skinName(got.at(-1).fs),'pirate');readStance(data,got.at(-1).fp);assert.deepEqual(data,{slide:false,crouch:false});
 for(const bad of [null,1.5,24,999,'13'])assert.equal(ladderWeight(bad,31),null);
 assert.equal(ladderWeight(13,Infinity),null);
});
test('peer pose never changes the standing hit cylinder during mixed-version play',()=>{
 const s=readFileSync(new URL('../js/onfoot/battle.js',import.meta.url),'utf8');
 assert.match(s,/g \+ 1\.95, 'pirate'/);
 assert.match(s,/vOk\(a, py - 0\.2, py \+ 2\.1\)/);
 assert.doesNotMatch(s,/py \+ 2\.1 - peerDrop/);
 const r=readFileSync(new URL('../server/relay.js',import.meta.url),'utf8');
 assert.match(r,/for \(const \[k, v\] of Object\.entries\(m\.s\)\) \{ if \(k === '__proto__' \|\| k === 'constructor' \|\| k === 'prototype' \|\| k === 'i'\) continue;[^\n]*f\[k\] = v; \}/);
});
