import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
const A=await import('../js/island/areas/fountainCourt.js');
const {FOUNTAIN, RB2, FOUNTAIN_ANCHORS}=await import('../js/island/areas/hillRound.js');
const triangles=g=>g.index.count/3;
test('both tiers keep stone and open water inside the collision footprint with a visible stepped aerial silhouette',()=>{
 for(const low of [false,true])for(const far of [false,true]){
  const stone=A.createFountainSolid(low,far);
  assert.equal(stone.name,'rb_fountain_glb');assert.equal(stone.children.length,1);
  const g=stone.children[0].geometry,p=g.attributes.position;
  const r=Math.max(...Array.from({length:p.count},(_,i)=>Math.hypot(p.getX(i),p.getZ(i))));
  assert.ok(r<=4.201&&r>=4.16); assert.ok(g.boundingSphere.radius>4);
  assert.ok(Math.max(...Array.from({length:p.count},(_,i)=>p.getY(i)))>=5.7);
  assert.ok(triangles(g)<(low||far?1800:3800));
  const water=A.createFountainWater(low,far);assert.equal(water.root.children.length,far?1:2);
  const wp=water.root.children[0].geometry.attributes.position;
  assert.ok(Math.abs(wp.getY(0)*1.4+RB2.y-FOUNTAIN_ANCHORS.coin.y)<1e-5);
  assert.ok(FOUNTAIN.rimY>FOUNTAIN.waterY);
 }
});
test('plaza paving flags stay on their supporting deck and under the trim-height limit',()=>{
 for(const low of [false,true]){
   const [cx,cz]=RB2.c,[x0,x1,z0,z1]=RB2.plaza;
   const court=A.createCourtPaving({cx,cz,y:RB2.y,rect:RB2.plaza,low});
   const g=court.geometry,a=g.attributes.position,n=g.attributes.normal;
   assert.ok(triangles(g)<400);
   for(let i=0;i<a.count;i++){
     assert.ok(a.getX(i)>x0&&a.getX(i)<x1&&a.getZ(i)>z0&&a.getZ(i)<z1);
     assert.ok(a.getY(i)>RB2.y&&a.getY(i)<RB2.y+.033);
     assert.ok(n.getY(i)>.9,'walkable-looking flags face up');
   }
 }
});
