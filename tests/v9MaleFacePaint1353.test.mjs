import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const kit='assets/pirates/items/v7m_paint/';
const tiers={hi:{vertices:1637,faces:1139,parents:[[288,5],[289,13],[290,16],[291,18],[292,19],[535,26],[536,23],[537,19],[538,7],[539,4]]},lo:{vertices:1584,faces:1067,parents:[[288,2],[289,6],[290,7],[291,6],[292,13],[535,14],[536,11],[537,14],[538,3],[539,2]]}};
function parse(path){
 const b=readFileSync(new URL('../'+path,import.meta.url)),n=b.readUInt32LE(12),j=JSON.parse(b.toString('utf8',20,20+n)),bin=b.subarray(28+n);
 const view=i=>{const v=j.bufferViews[i],o=v.byteOffset||0;return bin.subarray(o,o+v.byteLength);};
 const m=j.meshes[0].primitives[0],get=k=>{const i=k==='indices'?m.indices:m.attributes[k],a=j.accessors[i],raw=view(a.bufferView),off=a.byteOffset||0,bytes={5123:2,5125:4,5126:4}[a.componentType],size={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],stride=j.bufferViews[a.bufferView].byteStride||size*bytes,data=Buffer.alloc(a.count*size*bytes);for(let v=0;v<a.count;v++)raw.copy(data,v*size*bytes,off+v*stride,off+v*stride+size*bytes);return {a,size,bytes,data,values:Array.from({length:a.count*size},(_,i)=>a.componentType===5126?data.readFloatLE(i*bytes):a.componentType===5123?data.readUInt16LE(i*bytes):data.readUInt32LE(i*bytes))};};
 return {j,m,get,view};
}
const old=parse(kit+'facepaint_retardio_male.glb');
for(const [tier,spec] of Object.entries(tiers)){const next=parse(kit+'facepaint_retardio_male_v9_'+tier+'.glb'),parentFaces=new Map(spec.parents);
test(tier+' V9 male paint preserves the original exact art, material, rig and every existing vertex attribute',()=>{
 assert.deepEqual(next.j.materials,old.j.materials);assert.deepEqual(next.j.skins,old.j.skins);assert.deepEqual(next.j.nodes,old.j.nodes);
 assert.ok(next.view(next.j.images[0].bufferView).equals(old.view(old.j.images[0].bufferView)),'texture bytes');
 for(const k of Object.keys(old.m.attributes)){
  const a=old.get(k),b=next.get(k);assert.equal(a.a.count,1522);assert.equal(b.a.count,spec.vertices);
  assert.ok(b.data.subarray(0,a.data.length).equals(a.data),k);
  assert.ok(b.values.every(Number.isFinite),k);
 }
 const w=next.get('WEIGHTS_0').values;
 for(let i=0;i<w.length;i+=4)assert.ok(Math.abs(w.slice(i,i+4).reduce((a,b)=>a+b,0)-1)<1e-5,'normalized weights');
});
const area=(u,v,w)=>Math.abs((v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0]));
test(tier+' only the ten displaced V9 nose parent faces are replaced, all original UV area is retained',()=>{
 const a=old.get('indices').values,b=next.get('indices').values,uv=next.get('TEXCOORD_0').values;
 assert.equal(a.length,999*3);assert.equal(b.length,spec.faces*3);
 const point=i=>uv.slice(2*i,2*i+2);let j=0;
 for(let i=0;i<a.length/3;i++){
  const t=a.slice(i*3,i*3+3);
  if(!parentFaces.has(i)){assert.deepEqual(b.slice(j,j+3),t);j+=3;continue;}
  const original=area(...t.map(point));let after=0;
  for(let k=0;k<parentFaces.get(i);k++){const tr=b.slice(j,j+3);assert.ok(tr.every(v=>v<spec.vertices));after+=area(...tr.map(point));j+=3;}
  assert.ok(Math.abs(after/original-1)<.001,'paint texture area preserved');
 }
 assert.equal(j,b.length);
});
}
test('only V9 source-locked male uses the refitted paint and legacy/female choices remain',()=>{
 const s=readFileSync(new URL('../js/pirateItems.js',import.meta.url),'utf8');
 assert.match(s,/!p\.female && p\.v7 && body\.userData\.sourceLocked && V7M_PAINT\[def\.id\]\) \{ const u = p\.v9 \? 'assets\/pirates\/items\/v7m_paint\/facepaint_retardio_male_v9_' \+ \(gfxFlags\.nativeTex && !gfxFlags\.phoneMode \? 'hi' : 'lo'\) \+ '\.glb' : V7M_PAINT\[def\.id\]/);
 assert.match(s,/p\.female && p\.v7 && V7F_PAINT\[def\.id\]/);
});
