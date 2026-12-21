import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {compactLongCrew} from '../js/crewNativeV7.js';
import {pillyDeckRange} from '../js/crewAiPilly.js';

test('long pirate crew retains each dressed seat, roles, texture slots and live origin/colour edits in one small batch',()=>{
 const seat=(x,phase,slot,part=0)=>{
  const g=new T.SphereGeometry(.4,40,30);
  g.translate(0,.7,0);
  const n=g.attributes.position.count,C=[],O=[],I=[],P=[];
  const uv=g.attributes.uv;
  for(let i=0;i<n;i++){C.push(.7,.4,.2);O.push(x,3,0);I.push(0,1,phase,0);P.push(part);uv.setX(i,T.MathUtils.clamp(uv.getX(i),0,1)+slot*2);}
  for(const [name,arr,size] of [['color',C,3],['aOrigin',O,3],['aInfo',I,4],['aPart',P,1]])g.setAttribute(name,new T.Float32BufferAttribute(arr,size));
  return g;
 };
 const parts=[seat(-4,.2,0),seat(4,.4,1),seat(0,.9,2,6)],source=mergeGeometries(parts,false);
 source.boundingSphere=new T.Sphere(new T.Vector3(),30);
 const long=compactLongCrew(source),g=long.geometry;
 assert.ok(g.index.count<source.index.count*.35);
 assert.deepEqual(new Set(g.attributes.aOrigin.array.filter((_,i)=>i%3===0)),new Set([-4,4]));
 assert.deepEqual(new Set(Array.from({length:g.attributes.aInfo.count},(_,i)=>Math.round(g.attributes.aInfo.getZ(i)*10))),new Set([2,4]));
 assert.deepEqual(new Set(g.attributes.aPart.array),new Set([0]));
 assert.deepEqual(new Set(Array.from({length:g.attributes.uv.count},(_,i)=>Math.floor(g.attributes.uv.getX(i)*.5))),new Set([0,1]));
 const before=g.attributes.color.version;
 long.sync();assert.equal(g.attributes.color.version,before);
 for(let i=0;i<source.attributes.color.count;i++){source.attributes.color.setXYZ(i,.2,.5,.7);if(source.attributes.aOrigin.getX(i)===4)source.attributes.aOrigin.setX(i,5);}
 source.attributes.color.needsUpdate=true;source.attributes.aOrigin.needsUpdate=true;
 long.sync();assert.equal(g.attributes.color.version,before+1);
 assert.ok(g.attributes.color.array.every((v,i)=>Math.abs(v-[.2,.5,.7][i%3])<1e-6));
 assert.deepEqual(new Set(g.attributes.aOrigin.array.filter((_,i)=>i%3===0)),new Set([-4,5]));
 assert.deepEqual(g.boundingSphere,source.boundingSphere);
 assert.deepEqual([55,80,95].map(pillyDeckRange),[140,160,200]);
 console.log('long crew test triangles',source.index.count/3,'→',g.index.count/3);
 g.dispose();source.dispose();parts.forEach(p=>p.dispose());
});
test('remote player ships no longer override the shared deck LOD, but expensive separate captain is still culled',()=>{
 const src=readFileSync(new URL('../js/pvp.js',import.meta.url),'utf8');
 const fn=src.slice(src.indexOf('function farCrew(e)'),src.indexOf('// [dock-lag] BANKSY t3070u'));
 assert.doesNotMatch(fn,/lod\.visible/);
 assert.match(fn,/cap\.visible = !far/);assert.match(fn,/uCapOff\.value=far\?0:1/);
 const native=readFileSync(new URL('../js/crewNativeV7.js',import.meta.url),'utf8');
 assert.match(native,/lod\.levels\[1\]\.distance=pillyDeckRange\(originalRange\)/);
 assert.match(native,/bakedLong=false/);assert.match(native,/s\.outer\.visible=false/);
});
