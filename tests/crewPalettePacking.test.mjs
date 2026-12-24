import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {addCrew,dressCrew} from '../js/crew.js';

const color=hex=>new THREE.Color(hex).toArray();
const packedInput=color(0x131313).map(x=>Math.round(x*4095));
const known=color(0x131313);
const alias=[(packedInput[0]-1)/4095,(packedInput[1]+4096)/4095,packedInput[2]/4095];
const negativeAlias=[packedInput[0]/4095,(packedInput[1]+1)/4095,(packedInput[2]-4096)/4095];
const ordinary=[0.123,0.456,0.789], hdr=[1.2,0.5,-0.1];
const from=[color(0xc4161c),known,color(0x39ff6a),color(0x2b2018),color(0x1a1208),
 ordinary,alias,negativeAlias,hdr,[NaN,Infinity,-Infinity],[-0,0,0]];
function make(){
 const body=new THREE.Group(),lod=addCrew(body,{guns:[{x:1,y:0,z:2,sx:1,i:0}],helm:{x:0,y:0,z:5}});
 body.add(lod);const g=lod.children[0].geometry,a=new Float32Array(from.flat());
 g.setAttribute('color',new THREE.BufferAttribute(a,3));delete g.userData.baseColor;
 return {body,lod,g,a,original:a.slice()};
}
test('packed rounded palette preserves legacy diamond and navy colours, outlier nonmatches and original bytes',()=>{
 const {body,lod,g,a,original}=make(),colorAttr=g.attributes.color;
 const paint=(id,expected)=>{
  const v=colorAttr.version;
  assert.equal(dressCrew(body,id),true);
  assert.equal(colorAttr.version,v+1);assert.equal(lod.userData.outfit,id);
  assert.deepEqual(a,new Float32Array(expected.flat()));
  assert.deepEqual(g.userData.baseColor,original);
 };
 // Beard swatch and arbitrary/out-of-range colours are not coat or hat palette entries.
 paint('diamond',[color(0xbfe8ff),color(0xdaf6ff),from[2],color(0x3a5a7a),color(0xffffff),...from.slice(5)]);
 paint('navy',[color(0x1b2f6b),color(0x2c4ca8),from[2],color(0xdcd2b8),color(0xffcd77),...from.slice(5)]);
 paint('classic',from);paint('not-a-livery',from);
});
test('rounded decimal triplet matching remains exact near a quantization boundary',()=>{
 const {body,g,a}=make();
 // Same rounded triplet as a known hat color vs a neighboring 12-bit bin.
 const near=packedInput.map(x=>(x+0.25)/4095),neighbor=packedInput.map(x=>(x+0.75)/4095);
 a.set(near,0);a.set(neighbor,3);
 const baseline=a.slice();dressCrew(body,'diamond');
 assert.deepEqual(a.slice(0,3),new Float32Array(color(0xdaf6ff)));
 assert.deepEqual(a.slice(3,6),baseline.slice(3,6));
 assert.deepEqual(g.userData.baseColor,baseline);
});
