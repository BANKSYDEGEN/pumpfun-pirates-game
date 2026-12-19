import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs', import.meta.url);
const { skullRelief, caveStone, skullSample } = await import('../js/island/skullCaveArt.js');
function sample(value,x,y) {
 const i=(y-8.3)/(30.35-8.3);let best=null;
 for(let j=0;j<=200;j++){const p=skullSample(-1+j/100,i);if(!best||Math.abs(p.x-x)<Math.abs(best.x-x))best=p;}
 return best[value];
}
test('both eyes and nose are physically recessed with dark stone, rather than flat art',()=>{
 for(const eye of [-5.3,5.3]){
  assert.ok(sample('z',0,17)-sample('z',eye,17)>3.8);
  assert.ok(sample('shade',eye,17)<.45);
 }
 assert.ok(sample('z',3.7,12)-sample('z',0,12)>2.5);
});
test('both relief tiers have a passable opening and compact indexed geometry',()=>{
 for(const low of [false,true]){
   const g=skullRelief(low), a=g.getAttribute('position');
   assert.ok(g.index.count/3<(low?3000:7000));assert.equal(a.count,g.attributes.color.count);
   assert.ok(g.attributes.normal.array.every(Number.isFinite));
   const mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));
   const ray=new T.Raycaster(new T.Vector3(0,2,20),new T.Vector3(0,0,-1));
   assert.equal(ray.intersectObject(mesh).length,0,'jaw entry must stay clear');
   ray.ray.origin.set(0,23,20);assert.ok(ray.intersectObject(mesh).length>0);
 }
});
test('interior walls meet at flat edges with at most 34 cm relief, floor 7 cm',()=>{
 for(const horizontal of [false,true]){const g=caveStone(13,18,{horizontal}),a=g.attributes.position;
  for(let i=0;i<a.count;i++){const z=a.getZ(i);assert.ok(z>=0&&z<=(horizontal?.071:.341));if(Math.abs(a.getX(i))===6.5||Math.abs(a.getY(i))===9)assert.equal(z,0);}
 }
});
