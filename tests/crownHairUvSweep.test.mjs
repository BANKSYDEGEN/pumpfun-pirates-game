import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {densestHairUV} from '../js/pirateItems.js';
function brute(uvs){
 let best=uvs[0]??null,max=-1;
 for(const q of uvs){let n=0;for(const w of uvs)if(Math.abs(w[0]-q[0])<.02&&Math.abs(w[1]-q[1])<.02)n++;
 if(n>max){max=n;best=q;}}
 return best;
}
test('strict boundaries and source-order ties, repeated and nonfinite UVs',()=>{
 for(const points of [[],[[0,0]],[[.02,0],[0,0],[.04,0],[.02,0]],[[1,1],[0,0]],[[NaN,0],[0,0]],[[8.75,-2],[8.77,-2],[8.75,-2]],[[0,0],[.02-.00000000000000001,0],[.02+.00000000000000001,0]]])
 assert.equal(densestHairUV(points),brute(points));
});
test('exact original vertex on randomized atlas clusters',()=>{
 let seed=9;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 for(let t=0;t<200;t++){
 const q=Array.from({length:t+1},(_,i)=>[Math.round((rand()*.2+.1*(i%4))*500)/500,Math.round((rand()*.2-.2*(i%3))*500)/500]);
 assert.equal(densestHairUV(q),brute(q),'sample '+t);
 }
});
test('dense duplicated chart remains a bounded sweep',()=>{
 const points=Array.from({length:24000},(_,i)=>[8.75+(i%4)/1000,-2+(i%6)/1000]);
 assert.equal(densestHairUV(points),points[0]);
});
