import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const {H,TRAILS}=await import('../js/island/foot.js');
const {default:bridge,RB}=await import('../js/island/areas/ropeBridge.js');

test('D3 south junction stays on the original ramp floor, not the side bank',()=>{
 const a=TRAILS.A.findIndex(([x,z])=>x===44&&z===-149);
 const b=TRAILS.A.findIndex(([x,z])=>x===17&&z===-150);
 assert.equal(b-a,11,'preserve original indexed waypoints');
 const ramp=TRAILS.A.slice(a,b+1);
 for(let i=1;i<ramp.length;i++){
   const [x,z]=ramp[i], [ax,az]=ramp[i-1];
   assert.ok(x<ax && Math.abs(z-(-150.6+(x-17)*2/29))<0.61);
   assert.ok(Math.abs(H(x,z)-H(ax,az))/Math.hypot(x-ax,z-az)<.32);
 }
});

test('D3 pole locations, both walkable stair decks, width and height interfaces are retained',()=>{
 const decks=[], pois=[], circs=[];
 bridge.register({H,addDeck:d=>decks.push(d),poi:(id,_label,x,z)=>pois.push([id,x,z]),addCirc:(...p)=>circs.push(p)});
 assert.deepEqual(pois,[['rope_bridge_s',16,-150],['rope_bridge_n',16,-58]]);
 assert.deepEqual(circs,[[12.6,-148.5,.35],[19.4,-57,.35]]);
 assert.equal(RB.hw,1.9);
 assert.deepEqual(decks.map(d=>[d.id,d.x,d.z,d.hw,d.hl,d.prof.length]),
    [['rope_bridge_steps_s',16,-127,1.9,23,92],['rope_bridge_steps_n',16,-54,1.9,9,36]]);
 assert.equal(decks[0].yb,35.36);assert.equal(decks[1].ya,35.36);
 assert.ok(decks.every(d=>d.prof.every(Number.isFinite)));
});
