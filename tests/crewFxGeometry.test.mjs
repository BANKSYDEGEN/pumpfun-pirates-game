import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createCrewFight} from '../js/onfoot/crewFight.js';

function fixture(n=7,rayTrees=null){
 const scene=new T.Scene(),created=new Set(),materials=new Map();
 const watch=(o,set)=>{if(set.has(o))return;set.set(o,0);o.addEventListener('dispose',()=>set.set(o,set.get(o)+1));};
 const add=scene.add;const geometries=new Map();
 scene.add=function(...objs){for(const o of objs){created.add(o);watch(o.geometry,geometries);watch(o.material,materials);}return add.apply(this,objs);};
 const unit=(x,z)=>({x,z,y:0,yaw:0,speed:0,body:{},p:{object:new T.Group()}});
 const crews={me:Array.from({length:n},(_,i)=>unit(-2,i*.65)),rival:Array.from({length:n},(_,i)=>unit(2,i*.65))},caps={me:unit(-4,0),rival:unit(4,0)};
 let t=0;const f=createCrewFight({THREE:T,scene,crewOf:id=>crews[id]||[],captainOf:id=>caps[id],nativeStance:true,now:()=>t,rayTrees});
 const step=(dt=.05)=>{t+=dt;f.tick(dt,t);};
 return {scene,created,geometries,materials,crews,f,step,activePuffs:()=>scene.children.filter(o=>o.isMesh),get t(){return t;}};
}
test('overlapping puffs share immutable geometry, preserve independent materials and release on final expiry',()=>{
 const w=fixture();
 w.f.engage('me','gun','rival');
 w.step();const p=w.activePuffs();assert.equal(p.length,3);
 assert.equal(new Set(p.map(x=>x.geometry)).size,1);
 assert.equal(new Set(p.map(x=>x.material)).size,3);
 const first=p[0].geometry,attrs=Array.from(first.attributes.position.array);
 assert.notEqual(p[0].scale.x,p[1].scale.x);
 assert.equal(w.geometries.get(first),0);
 // First muzzle flash expires; longer smoke remains and must retain geometry.
 w.step(.12);assert.ok(w.activePuffs().includes(p[1]));assert.equal(w.geometries.get(first),0);assert.equal(w.materials.get(p[0].material),1);
 assert.deepEqual(Array.from(first.attributes.position.array),attrs);
 w.f.stop('me');for(let i=0;i<30;i++)w.step();
 assert.equal(w.scene.children.length,0);assert.equal(w.geometries.get(first),1);assert.ok([...w.materials.values()].every(n=>n===1));
 w.f.engage('me','gun','rival',w.t);w.step();const next=w.activePuffs()[0].geometry;assert.notEqual(next,first);
 w.f.clear();w.f.clear();assert.equal(w.geometries.get(next),1);assert.equal(w.geometries.get(first),1);assert.equal(w.scene.children.length,0);
});
test('large simultaneous cosmetics use one puff sphere per fight instance and never exceed effect cap',()=>{
 const w=fixture(30);
 w.f.engage('me','gun','rival');w.f.engage('rival','gun','me');
 for(let i=0;i<65;i++){w.step();assert.ok(w.scene.children.length<=96);const p=w.activePuffs();assert.ok(new Set(p.map(x=>x.geometry)).size<=1);assert.ok(p.every(o=>w.geometries.get(o.geometry)===0));}
 const other=fixture();other.f.engage('me','gun','rival');other.step();const geo=other.activePuffs()[0].geometry;
 assert.ok(!w.geometries.has(geo));w.f.clear();assert.equal(other.geometries.get(geo),0);other.f.clear();
 assert.ok([...w.geometries.values()].every(n=>n===1));assert.ok([...w.materials.values()].every(n=>n===1));
});
test('blocked shots retain pending FX cleanup after combat ends even with no cosmetic HP hit',()=>{
 const w=fixture(1,()=>.5);
 assert.ok(w.f.engage('me','gun','rival'));w.step();assert.equal(w.f.log.length,0);assert.equal(w.f.hpOf(w.crews.rival[0]),100);
 w.f.stop('me');assert.equal(w.f.active,false);assert.ok(w.f.recovering,'deck exit must clear lingering effects');assert.ok(w.scene.children.length);
 w.f.clear();assert.equal(w.scene.children.length,0);assert.equal(w.f.recovering,false);assert.ok([...w.geometries.values()].every(n=>n===1));assert.ok([...w.materials.values()].every(n=>n===1));
});
