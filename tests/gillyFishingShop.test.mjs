import test from 'node:test';
import assert from 'node:assert/strict';
await import('../tools/roundabout_blender/node/reg.mjs');
const F=await import('../js/island/foot.js');
const {VENDORS}=await import('../js/shopCatalog.js');
F.buildInland(new Proxy({}, {get:()=>[0,0,1,1]}),true,[]);
test('Gilly scuba and rod shop is on dry walkable ground with distinct cast and journal prompt radii',()=>{
 const p=F.INTERACT.find(x=>x.id==='lagoon_gilly_shop');assert(p);
 for(let i=-2;i<=2;i+=.5)for(let j=-2;j<=2;j+=.5)if(Math.hypot(i,j)<2.2){
  assert.equal(F.hitCollider(p.x+i,p.z+j),false);
  assert.equal(F.waterAt(p.x+i,p.z+j),null);
 }
 for(const id of ['lagoon_fish','lagoon_gill']){const q=F.INTERACT.find(x=>x.id===id);assert(q);assert(Math.hypot(q.x-p.x,q.z-p.z)>q.r+p.r);}
 assert.deepEqual(VENDORS.gilly.slots,['scuba','rod']);
});
