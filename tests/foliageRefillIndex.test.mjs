import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {makeFoliageIndex} from '../js/island/foot.js';

const pair=(d,t,i)=>[d,t,i];
const sites=Array.from({length:4600},(_,i)=>[(i%80)*17.4-675,i/3,Math.floor(i/80)*20.1-770,i/1600]);
const ref=(spots,x,z,r)=>spots.map((t,i)=>[(t[0]-x)**2+(t[2]-z)**2,t,i]).filter(a=>a[0]<r*r).map(([d,t,i])=>pair(Math.sqrt(d),t,i)).sort((a,b)=>a[0]-b[0]);

test('indexed output exactly matches original strict range and stable ordering over the local map',()=>{
 const index=makeFoliageIndex(),spot=sites.concat([[64,0,0,1],[-64,0,0,2],[0,0,64,3],[0,0,-64,4]]);
 for(const [x,z] of [[0,0],[-64,0],[63.999,64],[-445,-277],[172,340]])for(const r of [16,52,64,120,300,760,5000]){
  const out=[];index.collect(spot,x,z,r,out,pair,r===5000);
  assert.deepEqual(out,ref(spot,x,z,r));
 }
});

test('removed tree arrays invalidate by identity, same arrays may shrink, and far ties preserve original rank',()=>{
 const tree=sites.concat([[64,0,0,1],[-64,0,0,2],[0,0,64,3],[0,0,-64,4]]);
 const index=makeFoliageIndex();
 const lookup=a=>{const out=[];index.collect(a,0,0,65,out,pair);return out;};
 assert.deepEqual(lookup(tree),ref(tree,0,0,65));
 const removed=tree.filter((t,i)=>i%21!==0);
 assert.deepEqual(lookup(removed),ref(removed,0,0,65));
 removed.pop();
 assert.deepEqual(lookup(removed),ref(removed,0,0,65));
});
