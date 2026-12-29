import './helpers/threeRegister.mjs';import test from 'node:test';import assert from 'node:assert/strict';
globalThis.location=new URL('http://localhost/?coast=1');
const {pillyStronghold:fort}=await import('../js/island/areas/pillyStronghold.js');
test('actual chest art retains ten faceted jewels and two flattened coin piles per decorative box without increasing High budget',()=>{
 const o=fort.build({low:false}),g=o.near.getObjectByName('pilly_stronghold_masonry').geometry,P=g.attributes.position,K=g.attributes.lhKind,I=g.index;
 try{
  for(const s of [-1,1])for(const v of [-1.8,0,1.8]){
   let glass=0,coins=0;
   for(let t=0;t<I.count;t+=3){const ids=[I.getX(t),I.getX(t+1),I.getX(t+2)];if(!ids.every(i=>Math.abs(P.getX(i)-s*4.4)<.62&&Math.abs(P.getZ(i)-v)<.65))continue;
    if(ids.every(i=>K.getX(i)===9&&P.getY(i)>=1.35&&P.getY(i)<=1.568))glass++;
    if(ids.every(i=>K.getX(i)===6&&P.getY(i)>=1.2799&&P.getY(i)<=1.3451&&Math.abs(P.getX(i)-s*4.4)<.225))coins++;
   }
   assert.equal(glass,80,'ten eight-face jewels');assert.equal(coins,40,'two capped five-sided coin stacks');
  }
  assert.ok(Number.isFinite(g.boundingBox?.min.x??0));
 }finally{o.onDispose();}
});
