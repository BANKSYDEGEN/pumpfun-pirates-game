import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { coastalShrub, shoreWildflowers, coastCanopy, coastRidgeBudget } from '../js/island/coastalBotany.js';

test('both understory forms stay in native visual footprint and native per-batch triangle budget',()=>{
 for(const low of [false,true]){
   const m=coastalShrub(low),a=m.attributes;
   assert.equal(a.position.count/3,low?10:48);
   assert.equal(a.position.count,a.aSway.count);
   assert.equal(a.position.count,a.aCardUv.count);
   for(let i=0;i<a.position.count;i++){
    const x=a.position.getX(i),y=a.position.getY(i),z=a.position.getZ(i);
    assert.ok(Math.hypot(x,z)<1.82&&y>=0&&y<1.23);
    assert.ok(a.normal.getX(i)**2+a.normal.getY(i)**2+a.normal.getZ(i)**2>.99);
   }
 }
});
test('wildflower cluster uses no more triangles than even one native flower',()=>{
 const a=shoreWildflowers().attributes;
 assert.equal(a.position.count/3,38);
 assert.ok(a.position.array.every(Number.isFinite)&&a.normal.array.every(Number.isFinite));
});
test('tree crown tone never edits geometry, trunks, coverage or native atlas attributes',()=>{
 const g=coastalShrub(false),m=g.attributes.aMat;
 assert.ok(g.attributes.aCardUv.array.every(x=>x>0&&x<1));
 m.setX(1,5);m.setX(2,14);
 const before=Array.from(g.attributes.color.array),h=coastCanopy(g);
 assert.equal(coastCanopy(g),h);
 assert.deepEqual(Array.from(g.attributes.color.array),before);
 assert.notDeepEqual(Array.from(h.attributes.color.array),before);
 assert.deepEqual(Array.from(h.attributes.color.array.slice(3,6)),before.slice(3,6));
 for(const k of ['position','normal','aMat','aSway','aCardUv'])assert.deepEqual(h.attributes[k].array,g.attributes[k].array);
});
test('elevated Low silhouette reuses at most 30 existing proxies, and High keeps exact original distance policy',()=>{
 assert.deepEqual(coastRidgeBudget(false,0),{cap:0,reach:330,split:475,stride:8});
 assert.deepEqual(coastRidgeBudget(false,1),{cap:36,reach:620,split:475,stride:8});
 assert.deepEqual(coastRidgeBudget(true,0),{cap:0,reach:210,split:365,stride:12});
 assert.deepEqual(coastRidgeBudget(true,1),{cap:15,reach:520,split:365,stride:12});
});
