import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fallsLayerAllowsHit,clearSwordPath} from '../js/onfoot/melee.js';
globalThis.location=new URL('http://localhost/?coast=1');
const F=await import('../js/island/foot.js'),D=F.FALLS_PASSAGE,O=D.origin;
const world={peerFallsFloor:(x,z,y)=>y===undefined?D.bed(x,z):D.level(x,z,y)};
const [a,b,c]=D.routes.spine[34],x=O.x-a,z=O.z-c,bed=O.y+b,top=F.H(x,z);
const local=y=>({x,z,y});
const peer=(y,hint=false,known=true)=>({x,z,body:{y},fallsHint:hint,fallsHintKnown:known});
test('deny both directions between actual surface and cave floor; same support leaves old checks intact',()=>{
 assert.equal(fallsLayerAllowsHit(world,local(top),peer(bed,true)),false);
 assert.equal(fallsLayerAllowsHit(world,local(bed),peer(top)),false);
 assert.equal(fallsLayerAllowsHit(world,local(bed),peer(bed,true)),true);
 assert.equal(fallsLayerAllowsHit(world,local(top),peer(top)),true);
 // A forged layer code that disagrees with authority cannot authorize a hit.
 for(const y of [bed,top])assert.equal(fallsLayerAllowsHit(world,local(y),peer(top,true)),false);
 assert.equal(fallsLayerAllowsHit(world,local(top),peer(bed,false)),false);
});
test('older peers, missing bodies and transition packets are fail-closed on overlapping cave layers only',()=>{
 for(const y of [bed,top]){
  assert.equal(fallsLayerAllowsHit(world,local(y),peer(top,false,false)),false);
  assert.equal(fallsLayerAllowsHit(world,local(y),{x,z,fallsHint:true,fallsHintKnown:true}),false);
 }
 assert.equal(fallsLayerAllowsHit(world,local(top),{x:450,z:200}),true);
 assert.equal(fallsLayerAllowsHit(world,local(bed),{x:450,z:200}),false);
 assert.equal(fallsLayerAllowsHit(world,{x:450,z:200,y:5},{x:455,z:205}),true);
 assert.equal(fallsLayerAllowsHit({},local(bed),peer(top)),true);
 assert.equal(fallsLayerAllowsHit(world,local(bed),{...peer(top),fy:top}),false);
 assert.equal(fallsLayerAllowsHit(world,local(top),{...peer(top),fy:top}),true);
 assert.equal(fallsLayerAllowsHit(world,local(top),{...peer(top),fy:bed}),false);
});
test('gate only ANDs existing outgoing and incoming damage checks; it never overrides reach or prior denial',()=>{
 const code=readFileSync(new URL('../js/onfoot/battle.js',import.meta.url),'utf8');
 assert.match(code,/!isMate\(id, r\) && fallsLayerAllowsHit\(world,walker.w,p\) && \(STANCES_ON/);
 assert.match(code,/delta > 0 && ok && !isMate\(m.i, r\) && fallsLayerAllowsHit\(world,walker.w,p\)\) takeHit/);
 assert.equal(clearSwordPath({ground:()=>top},local(bed),x,z,top),false);
});
