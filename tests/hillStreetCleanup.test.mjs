import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
globalThis.location=new URL('http://localhost/?coast=1');
const F=await import('../js/island/foot.js');
const atlas=new Proxy({}, {get:()=>({u0:0,u1:1,v0:0,v1:1})});
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
for(const low of [false,true])test('modern street has no legacy cargo blockers; same lamp count and building footprints '+low,()=>{
 const circles0=F.MAP_CIRCS().length,boxes0=F.MAP_BOXES().length,flames=[];
 const kit=F.buildStreet(atlas,low,flames);
 const circles=F.MAP_CIRCS().slice(circles0);
 assert.ok(kit.pieces.length>1000);
 // Exact v905 pre-cleanup fallback Kit counter and gate torch pieces.
 assert.equal(kit.pn,low?1331:1971);
 assert.deepEqual(kit.pieces.slice(-4).map(p=>p.key),low?['p1327','p1328','p1329','p1330']:['p1967','p1968','p1969','p1970']);
 assert.equal(circles.length,14);
 assert.equal(F.MAP_BOXES().length-boxes0,99);
 assert.equal(flames.length,16);
 assert.equal(circles.filter(c=>c.r===.8).length,0);
 assert.equal(circles.filter(c=>c.r===.3).length,14);
 for(const f of flames){
   const [lx,lz]=F.worldToTown(f.x,f.z);
   const lampBase=f.y-(f.lamp?3.95:2.75);
   approx(lampBase,F.streetGravelY(lx,lz)-.055);
 }
});

test('retired High cargo editor IDs stay retired even on Low; other custom collisions still work',()=>{
 F.applyAdminColliders({});
 // Former isolated sack/barrel positions actually removed from the High pass.
 const points=[F.townToWorld(-.8,-78.8),F.townToWorld(-.8,-194)];
 const x=50,z=455;
 try{
   for(const [ox,oz] of points) {
     const id='ob_c_'+Math.round(ox*10).toString(36)+'_'+Math.round(oz*10).toString(36);
     F.applyAdminColliders({['!cmod_'+id]:{s:'cyl',x,z,r:2}});
     assert.equal(F.hitCollider(x,z,0),false,'saved moved cargo cannot resurrect an invisible collider');
   }
   F.applyAdminColliders({'!cmod_ob_c_unrelated':{s:'cyl',x,z,r:2}});
   assert.equal(F.hitCollider(x,z,0),true,'ordinary custom collision edit unaffected');
 }finally{F.applyAdminColliders({})}
});
