import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const {H}=await import('../js/island/foot.js');
const {default:bridge,ropeLandingGround}=await import('../js/island/areas/ropeBridge.js');

test('both D3 decks meet continuous treads above terrain across the walk lane',()=>{
 const decks=[];
 bridge.register({H,addDeck:d=>decks.push(d),poi(){},addCirc(){}});
 for(const d of decks){
   const north=d.id.endsWith('_n');
   const first=north?d.prof[0]:d.prof.at(-1);
   assert.ok(first-35.36>.10 && first-35.36<.18);
   for(let i=0;i<d.prof.length;i++){
     if(i>0)assert.ok(Math.abs(d.prof[i]-d.prof[i-1])<=.34);
     const z=d.z-d.hl+(i+.5)*.5;
     if(north?z<-51:z>-116)
       for(const x of [14.25,16,17.75]) assert.ok(H(x,z)<d.prof[i]-.16,JSON.stringify([x,z,H(x,z),d.prof[i]]));
   }
 }
 assert.equal(ropeLandingGround(16,-65,5),5,'never raise underwater ground');
 assert.equal(ropeLandingGround(24,-62,52),52,'leave outer banks unchanged');
 assert.equal(ropeLandingGround(16,-80,5),5,'do not change terrain under crossing');
});
