import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { addCrew, addLookout, applyShipCrewRoster, setCrewGear, prepareLowerGunners } from '../js/crew.js';
import { crewPropGeometry,recordCrewPropSpans,appendCrewPropSpan } from '../js/crewProps.js';

function legacy(source){
 const p=source.attributes.aPart,ix=source.index.array,out=[];
 for(let i=0;i<ix.length;i+=3)
  if(p.getX(ix[i])>=4.5&&p.getX(ix[i+1])>=4.5&&p.getX(ix[i+2])>=4.5)
   out.push(ix[i],ix[i+1],ix[i+2]);
 return new ix.constructor(out);
}
function compare(g){
 const p=g.attributes.aPart,get=p.getX;let reads=0;
 p.getX=function(i){reads++;return get.call(this,i)};
 let ref,actual,oldReads,newReads;
 try{ref=legacy(g);oldReads=reads;reads=0;actual=crewPropGeometry(g);newReads=reads;}
 finally{p.getX=get;}
 assert.deepEqual(actual.index.array,ref);
 assert.equal(actual.index.array.constructor,g.index.array.constructor);
 assert.deepEqual(actual.groups,[]);
 for(const [k,a] of Object.entries(g.attributes))assert.equal(actual.attributes[k],a,'original shared attribute '+k);
 actual.dispose();return {newReads,oldReads,n:ref.length};
}
test('actual indexed crew, successive lookouts, roster/gear rebuild retain exact ordered wheel and scope indices',()=>{
 const body=new THREE.Group(),guns=Array.from({length:24},(_,i)=>({x:i%2?1:-1,y:0,z:i,sx:i%2?1:-1,i:Math.floor(i/2)}));
 const lod=addCrew(body,{guns,helm:{x:0,y:0,z:5}});body.add(lod);
 let a=compare(lod.children[0].geometry);assert.ok(a.n>0&&a.newReads<a.oldReads);
 addLookout(body,body,{at:{x:0,y:7,z:0}});a=compare(lod.children[0].geometry);assert.ok(a.newReads<a.oldReads);
 addLookout(body,body,{at:{x:0,y:8,z:1},v:7});a=compare(lod.children[0].geometry);assert.ok(a.newReads<a.oldReads);
 assert.ok(applyShipCrewRoster(body,{'port:1':'mara'}));
 a=compare(lod.children[0].geometry);assert.ok(a.newReads<a.oldReads);
 assert.ok(setCrewGear(body,{uniformEmpty:true,gear:{},colors:null},'test-reset'));
 a=compare(lod.children[0].geometry);assert.ok(a.newReads<a.oldReads);
});
test('standalone lookout and gun-only crew retain exactly all/zero authored props',()=>{
 let body=new THREE.Group();let lod=addLookout(body,body,{at:{x:0,y:5,z:0}});
 let a=compare(lod.children[0].geometry);assert.ok(a.n>0);assert.equal(a.oldReads,a.newReads);
 body=new THREE.Group();lod=addCrew(body,{guns:[{x:1,y:0,z:0,sx:1}]});body.add(lod);
 a=compare(lod.children[0].geometry);assert.equal(a.n,0);assert.equal(a.newReads,0);assert.ok(a.oldReads>0);
});
test('unknown geometry, invalid metadata, and part or index version/identity change fall back to an exact full scan',()=>{
 const g=new THREE.BufferGeometry(),pa=new THREE.Float32BufferAttribute([0,0,0,5,5,5,5,5,0],1);
 g.setAttribute('aPart',pa);g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(27),3));g.setIndex([0,1,2,3,4,5,6,7,8]);
 let a=compare(g);assert.equal(a.newReads,a.oldReads);assert.equal(a.n,3);
 recordCrewPropSpans(g,[[3,9]]);a=compare(g);assert.ok(a.newReads<a.oldReads);assert.equal(a.n,3);
 pa.setX(0,5);pa.setX(1,5);pa.setX(2,5);pa.needsUpdate=true;a=compare(g);assert.equal(a.newReads,a.oldReads);assert.equal(a.n,6);
 recordCrewPropSpans(g,[[0,9]]);g.index.needsUpdate=true;a=compare(g);assert.equal(a.newReads,a.oldReads);
 recordCrewPropSpans(g,[[0,9]]);g.setAttribute('aPart',new THREE.Float32BufferAttribute(pa.array.slice(),1));a=compare(g);assert.equal(a.newReads,a.oldReads);
 recordCrewPropSpans(g,[[0,9]]);g.setIndex(new THREE.BufferAttribute(g.index.array.slice(),1));a=compare(g);assert.equal(a.newReads,a.oldReads);
 recordCrewPropSpans(g,[[1,4]]);a=compare(g);assert.equal(a.newReads,a.oldReads);
 const old=g.clone(),merged=g.clone();appendCrewPropSpan(old,merged,0);a=compare(merged);assert.equal(a.newReads,a.oldReads);
});

test('actual lower gun-deck staging has no props and does not publish a replacement crew surface',()=>{
 const body=new THREE.Group(),lod=addCrew(body,{guns:[{x:1,y:0,z:2,sx:1,i:0}],helm:{x:0,y:0,z:5},lower:[{i:1,gx:1,y:-1,z:2},{i:2,gx:1,y:-1,z:3}]});
 body.add(lod);const upper=lod.children[0].geometry;
 let done=false;for(let i=0;i<10&&!done;i++)done=prepareLowerGunners(body);
 assert.ok(done);const lower=lod.userData.lowerPrep.lower;assert.ok(lower&&!lower.visible);
 const a=compare(lower.children[0].geometry);assert.equal(a.n,0);assert.equal(a.newReads,0);assert.ok(a.oldReads>0);
 assert.equal(lod.children[0].geometry,upper);
});
