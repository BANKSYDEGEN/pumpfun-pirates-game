import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fakeDom} from './helpers/fakeDom.mjs';
import {shoreCrewBlocks} from '../js/dock/deckWalk.js';
const dom=fakeDom();
const {createWalker}=await import('../js/onfoot/walker.js');
function run({contact=true,world={},crew={}}={}){
 const raw={ground:()=>0,water:()=>null,blocked:()=>false,...world};
 const c={x:0,y:0,z:2,body:{},p:{object:{visible:true,userData:{}}},...crew};
 let q;
 const w={...raw,blocked:(x,z,px,pz)=>raw.blocked(x,z,px,pz)||(contact&&q&&shoreCrewBlocks(raw,q.w,[c],x,z,px,pz))};
 q=createWalker({camera:new T.PerspectiveCamera(),canvas:dom.doc.createElement('canvas'),world:w,pirate:{object:new T.Group(),update(){}},touch:false});
 q.enter(0,0,0);q.w.look=Infinity;
 for(const code of ['KeyW','ShiftLeft'])q.onKey({code,preventDefault(){}},true);
 let min=Infinity;
 for(let i=0;i<40;i++){q.update(.05);min=Math.min(min,Math.hypot(c.x-q.w.x,c.z-q.w.z));}
 return {min,x:q.w.x,z:q.w.z};
}
test('actual grounded walker cannot sprint through visible local shore crew and can pass around them',()=>{
 const base=run({contact:false}),actual=run();
 console.log({base,actual});assert.ok(base.min<.18);assert.ok(actual.min>=.54);assert.ok(actual.z>2.5);
});
test('normal egress retained on narrow passage, pier, water, different tiers, hidden and transferring crew',()=>{
 for(const scenario of [
 {world:{blocked:x=>Math.abs(x)>.43}},{world:{deckAt:()=>0}},{world:{water:()=>.35}},
 {crew:{y:3}},{crew:{shoreDead:true}},{crew:{deckTransfer:true}},{crew:{body:{climb:true}}},
 {crew:{p:{object:{visible:false,userData:{}}}}},{crew:{p:{object:{visible:true,userData:{ladderStep:0}}}}}
 ]) {
  const base=run({...scenario,contact:false}),actual=run(scenario);
  assert.deepEqual(actual,base,JSON.stringify(scenario));
 }
});
