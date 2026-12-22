import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
const model=readFileSync(new URL('../js/pirateGLB.js',import.meta.url),'utf8');
const from=model.indexOf('  copyStandingBounds(target) {');
const end=model.indexOf('  // Low (exported from Blender',from);
const get=Function('standingBoundsByBody','THREE','return ({'+model.slice(from,end)+'}).copyStandingBounds')(new WeakMap(),THREE);
const other=n=>new THREE.Mesh(new THREE.BoxGeometry(1,n,1));
test('standing bounds cache matches actual installed body and does not cross asset or look variants',()=>{
 const shared=new THREE.Group(), alternate=new THREE.Group();
 const input=(source,lod,look,url,height)=>({_standingBody:source,lod,_look:look,_url:url,root:other(height)});
 const sample=p=>get.call(p,new THREE.Box3());
 const height=b=>b.max.y-b.min.y;
 assert.equal(height(sample(input(shared,'hi',8,'body-hi',2))),2);
 const x=sample(input(shared,'hi',8,'body-hi',2));x.min.y=99;
 const clone=input(shared,'hi',8,'body-hi',2);clone.root.updateWorldMatrix=()=>assert.fail('warm clone should skip bounds traversal');
 assert.equal(height(sample(clone)),2);
 assert.equal(height(sample(input(shared,'hi',7,'body-hi',3))),3);
 assert.equal(height(sample(input(shared,'lo',7,'body-lo',4))),4);
 assert.equal(height(sample(input(alternate,'hi',8,'body-hi',5))),5);
});
test('only new unposed captain and crew templates use cached measurements, before clothing or animation',()=>{
 const captain=readFileSync(new URL('../js/pirates.js',import.meta.url),'utf8');
 const crew=readFileSync(new URL('../js/crewNativeV7.js',import.meta.url),'utf8');
 assert.match(captain,/PirateGLB.create\([^]*?copyStandingBounds\(new THREE.Box3\(\)\)[^]*?p.play\([^]*?gearOnReady\(root, p\)/);
 assert.match(crew,/PirateGLB.create\([^]*?copyStandingBounds\(new THREE.Box3\(\)\)[^]*?await applyGear\(p,nativeGear,colors\)/);
});
