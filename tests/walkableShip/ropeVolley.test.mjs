import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spareBoardingGunSlot} from '../../js/boardingGunSlot.js';

const source=readFileSync(new URL('../../js/upgrades.js',import.meta.url),'utf8');
const gunList=new Function(source.slice(source.indexOf('export function gunList(')).replace('export function','function')+'\nreturn gunList;')();
for(const count of [4,6,9,12])for(const extra of [0,1,2]){
 test(count+' firing positions+'+extra+' spare positions: preserve exact volley and never use opening',()=>{
  const n=count+extra,slot=spareBoardingGunSlot(n,count);
  const make=include=>Array.from({length:n},(_,i)=>({i,userData:include&&i===slot?{boardingOpening:true}:{}}));
  const compute=(m,cannons=count)=>gunList({cannons,mesh:{userData:{deckGuns:n,muzzles:{port:m}}}},'port');
  const before=compute(make(false)).map(x=>x.i),after=compute(make(true)).map(x=>x.i);
  assert.deepEqual(after,before);
  assert.equal(after.length,count);
  if(extra){
   assert.ok(slot>=0&&!after.includes(slot));
   const mismatch=compute(make(true),n);
   assert.equal(mismatch.length,n);
   assert.ok(mismatch.every(g=>!g.userData.boardingOpening));
  }else assert.equal(slot,-1);
 });
}
