import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
const src=readFileSync(new URL('../js/gearThumbs.js',import.meta.url),'utf8');
const retire=new Function('fig','figBorrowed',src.slice(src.indexOf('function retireFigure()'),src.indexOf('function setup('))+';retireFigure();');
const actor=({borrow=true,v7=true,existing=false,base=false}={})=>{
 const position=new THREE.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3),index=new THREE.Uint16BufferAttribute([0,1,2],1);
 const worldGeo=new THREE.BufferGeometry();worldGeo.setAttribute('position',position);worldGeo.setIndex(index);
 const g=new THREE.BufferGeometry();g.setAttribute('position',position);g.setIndex(base?index:new THREE.Uint16BufferAttribute([2,1,0],1));g.userData.baseIndex=index;
 const body=new THREE.MeshLambertMaterial(),skeleton=new THREE.Skeleton([]),boneTex=new THREE.Texture();skeleton.boneTexture=boneTex;
 const worldMap=new THREE.Texture();body.map=worldMap;
 const mat=new THREE.MeshToonMaterial(),merged=new THREE.Mesh(new THREE.BufferGeometry(),mat);merged.userData.bird=false;
 const cap=new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({map:worldMap}));
 const fig=new THREE.Group(),p={v7,root:new THREE.Group(),atlasMeshes:[{skeleton,material:body,geometry:g,userData:{ownGeo:true}},{skeleton,material:body,geometry:g,userData:{ownGeo:true}}],gearMesh:merged,winterCap:cap};
 const counts={};const track=(n,x)=>{counts[n]=0;if(x?.addEventListener)x.addEventListener('dispose',()=>counts[n]++);else {const f=x.dispose;x.dispose=()=>{counts[n]++;f?.call(x)}}};
 for(const [n,x] of Object.entries({body,skeleton:boneTex,g,merged:merged.geometry,cap:cap.geometry,capMat:cap.material,worldGeo,worldMap,mergedMat:mat}))track(n,x);
 if(existing){counts.existing=0;p.dispose=()=>counts.existing++}
 const parent=new THREE.Group();parent.add(fig);fig.add(p.root);p.root.add(merged,cap);
 fig.userData.v4=p;let disposed=0;fig.userData.dispose=()=>{disposed++;p.dispose?.();fig.userData.v4=null};
 let disposingAttrs,disposingIndex;g.addEventListener('dispose',()=>{disposingAttrs=Object.keys(g.attributes);disposingIndex=g.index});
 retire(fig,borrow);return {counts,fig,g,disposed,p,worldGeo,position,index,disposingAttrs,disposingIndex};
};
test('borrowed V7 only retires explicit private resources once; shared world attributes/index/maps/material stay intact',()=>{
 const a=actor();assert.equal(a.disposed,1);assert.equal(a.fig.parent,null);assert.deepEqual(a.counts,{body:1,skeleton:1,g:1,merged:1,cap:1,capMat:1,worldGeo:0,worldMap:0,mergedMat:0});
 assert.deepEqual(a.disposingAttrs,[]);assert.ok(a.disposingIndex&&a.disposingIndex!==a.index);assert.equal(a.worldGeo.attributes.position,a.position);assert.equal(a.worldGeo.index,a.index);assert.equal(a.p.gearMesh,null);assert.equal(a.p.winterCap,null);
});
test('base index is not presented to the geometry disposal listener',()=>{const a=actor({base:true});assert.equal(a.disposingIndex,null);assert.equal(a.counts.g,1);assert.equal(a.worldGeo.index,a.index);assert.equal(a.worldGeo.attributes.position,a.position);});
test('desktop own-renderer, legacy V6 and rigs with an actual disposer keep their original lifetime behavior',()=>{
 for(const [opts,expected] of [[{borrow:false},undefined],[{v7:false},undefined],[{existing:true},1]]){const a=actor(opts);assert.equal(a.disposed,1);assert.equal(a.counts.existing,expected);for(const name of ['body','skeleton','g','merged','cap','capMat','worldGeo','worldMap','mergedMat'])assert.equal(a.counts[name],0,name);assert.equal(a.g.attributes.position,a.position);}
});
test('cleanup happens at existing serialized setup swap and drained release boundary, not an active preview or world render',()=>{
 const release=src.slice(src.indexOf('function release(force'),src.indexOf('setInterval(release'));
 assert.match(release,/queue.length \|\| LIVE.size \|\| dressing \|\| pumping\) return;[\s\S]*retireFigure\(\)/);
 const exit=src.slice(src.indexOf('export function releaseGearPreviews'));
 assert.match(exit,/generation !== previewGeneration\) return;[\s\S]*pumping \|\| dressing[\s\S]*release\(true\)/);
 assert.match(src,/if \(figP && figLod === profileKey\) return figP;[\s\S]{0,130}if \(fig\) retireFigure\(\);\s*figBorrowed = borrow;/);
});
