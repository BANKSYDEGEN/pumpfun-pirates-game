import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createTavernExterior,tavernDetailVisible,syncTavernExterior,TAVERN_EXTERIOR} from '../js/tavern/exterior.js';
import {doors,hit} from '../js/tavern/layout.js';
import {mergeIslandKits} from '../js/staticMerge.js';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Tavern has a tiny, weather-material exterior on first Harbor build, before any hall import',()=>{
 const root=new T.Group(),mats={toon:new T.MeshStandardMaterial({vertexColors:true}),glow:new T.MeshBasicMaterial({vertexColors:true})};
 const f=createTavernExterior(root,{mats,out:{}});
 assert.equal(f.name,TAVERN_EXTERIOR);assert.equal(f.visible,true);assert.equal(root.children.length,1);assert.equal(f.children.length,2);
 assert.equal(f.children[0].material,mats.toon);assert.equal(f.children[1].material,mats.glow);
 const B=new T.Box3().setFromObject(f);assert.ok(B.min.x<=-19&&B.max.x>=23&&B.min.z<=-20&&B.max.z>=20);
 assert.ok(B.min.y>=-1.16&&B.max.y>=15&&B.max.y<15.8);
 let tris=0;
 f.traverse(o=>{if(!o.isMesh)return;assert.ok(!o.userData.kitItems);assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});
 assert.ok(tris<10000&&tris>1000,'two small material batches, '+tris);
 assert.match(read('js/dock/world.js'),/footGroup.add\(tavernRoot\);\s*freezeStatic\(createTavernExterior\(tavernRoot/);
 });
test('proxy always remains visible on boat, at distance, while lazy import is pending or if no detail exists',()=>{
 const root=new T.Group(),f=new T.Group();f.name=TAVERN_EXTERIOR;root.add(f);
 for(const low of [true,false]) {
  const threshold=low?90:138;
  for(const [available,dist,want] of [[false,0,false],[false,50,false],[true,threshold,false],[true,threshold-1,true],[true,1,true],[true,Infinity,false],[false,NaN,false]]){
   const v=tavernDetailVisible(available,dist,low);assert.equal(v,want);syncTavernExterior(root,v);assert.equal(f.visible,!want);
  }
 }
 assert.match(read('js/tavern/hall.js'),/syncTavernExterior\(parent,body.visible\)/);
 assert.match(read('js/tavern/pub.js'),/hall\.update\(t,music\.playing\?music\.beat:t\*1\.77,music,d,x,z,available\)/);
 assert.match(read('js/tavern/pub.js'),/hall\.hide\(\);sports\.updateVisibility\(Infinity\)/);
 assert.match(read('js/dock/index.js'),/!tavern && !tavernLoad && ashore/);
});
test('decorative exterior leaves the real four entry routes untouched and visually open',()=>{
 const root=new T.Group(),mats={toon:new T.MeshStandardMaterial({vertexColors:true}),glow:new T.MeshBasicMaterial({vertexColors:true})};
 const f=createTavernExterior(root,{mats,out:{}});root.updateMatrixWorld(true);
 for(const d of doors){
  assert.equal(hit(d.x,d.z,.31,.78),false,d.name);
  const ray=new T.Raycaster(new T.Vector3(d.x+Math.sin(d.yaw)*1.3,1.75,d.z+Math.cos(d.yaw)*1.3),new T.Vector3(-Math.sin(d.yaw),0,-Math.cos(d.yaw)),0,2.6);
  assert.equal(ray.intersectObject(f,true).length,0,'no proxy door blocking '+d.name);
 }
});

test('delayed island merge cannot detach or bake the replaceable exterior into the static world',()=>{
 const scene=new T.Scene(),root=new T.Group(),lot=new T.Group();scene.add(root);root.add(lot);
 const mats={toon:new T.MeshStandardMaterial({vertexColors:true}),glow:new T.MeshBasicMaterial({vertexColors:true})};
 const f=createTavernExterior(lot,{mats,out:{}}),sibling=createTavernExterior(root,{mats,out:{}});
 // Simulate another kit in the same cell with compatible attributes.
 sibling.children[0].name='island_toon';sibling.children[0].userData.noMerge=false;
 mergeIslandKits(scene);
 assert.equal(f.children.length,2);assert.ok(f.children.every(c=>c.userData.noMerge));
 assert.ok(f.children.every(c=>!c.name.startsWith('island_')));
 f.visible=false;assert.equal(f.children[0].parent,f);
});
