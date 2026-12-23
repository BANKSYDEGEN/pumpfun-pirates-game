import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs',import.meta.url);
const {seaLife,dolphinOrbitDeep}=await import('../js/seaLife.js');

test('dolphin route test rejects a dry or shallow spot under the outer leap, with bounded checks',()=>{
 let n=0;
 const shelf=(x,z)=>{n++;return x>24&&x<31&&z>2&&z<8;};
 assert.equal(shelf(0,0),false);
 assert.equal(dolphinOrbitDeep(shelf,0,0,26,3.3),false);
 n=0;assert.equal(dolphinOrbitDeep(()=>{n++;return false;},0,0,26,3.3),true);
 assert.ok(n>180&&n<400);
});

test('dolphin gate takes effect immediately on zone switch; deep open sea and exposed fish schools clear without reallocating buffers',()=>{
 const scene=new T.Scene(),splashes=[];
 const islands={harborZone:null,isFree:()=>true};
 const update=seaLife(scene,islands,()=>0,'high',(...x)=>splashes.push(x));
 const dolphin=scene.getObjectByName('sea_dolphin');
 const focus={x:1.71*(26*2.6+60),z:-1.71*(26*2.6+60)};
 const buffers=scene.children.map(x=>x.instanceMatrix);
 const first=2.4;
 update(first,focus,true);assert.ok(dolphin.visible && dolphin.count);
 const fish=scene.getObjectByName('sea_fish'),fishCount=fish.count;
 const before=scene.children.filter(x=>x!==dolphin&&x.name!=='sea_fish').map(x=>[x.visible,x.count,Array.from(x.instanceMatrix.array)]);
 islands.harborZone={land:()=>true};
 update(first,focus,true);assert.equal(dolphin.visible,false);assert.equal(dolphin.count,0);
 assert.deepEqual(scene.children.filter(x=>x!==dolphin&&x.name!=='sea_fish').map(x=>[x.visible,x.count,Array.from(x.instanceMatrix.array)]),before);
 assert.ok(fish.count<fishCount&&fish.count<=12);
 assert.equal(splashes.length,0);
 assert.deepEqual(scene.children.map(x=>x.instanceMatrix),buffers);
 islands.harborZone=null;
 update(first,focus,true);assert.ok(dolphin.visible&&dolphin.count);
 update(first,focus,false);assert.equal(dolphin.visible,false);
});

test('Harbor preview can supply its own shelf without rewriting land rules',()=>{
 const scene=new T.Scene();
 const islands={harborZone:{land:()=>false,wildlifeLand:()=>true},isFree:()=>true};
 const update=seaLife(scene,islands,()=>0,'low',()=>{});
 update(2.4,{x:0,z:0},true);
 assert.equal(scene.getObjectByName('sea_dolphin').count,0);
});
