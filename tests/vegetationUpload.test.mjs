import './helpers/threeRegister.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
const T=await import('three');const {uploadVegetationPrefix}=await import('../js/island/forestHorizon.js');
function flush(attr,gpu){
 const range=attr.updateRanges;
 if(!range.length)gpu.set(attr.array);
 else for(const r of range)gpu.set(attr.array.subarray(r.start,r.start+r.count),r.start);
 attr.clearUpdateRanges();
}
for(const size of [1,16])test('active vegetation prefix preserves actual GPU row bytes through shrink, regrowth and pending hidden updates size='+size,()=>{
 const attr=new T.InstancedBufferAttribute(new Float32Array(100*size),size),gpu=new Float32Array(attr.array.length);
 const fill=(n,f)=>{for(let i=0;i<n*size;i++)attr.array[i]=Math.fround(Math.sin(i*.87+f)*3);};
 let stamp=attr.version;assert.equal(uploadVegetationPrefix(attr,0),false);assert.equal(attr.version,stamp);
 fill(35,1);uploadVegetationPrefix(attr,35);assert.deepEqual(attr.updateRanges,[{start:0,count:35*size}]);
 // Hidden bucket: no GPU draw between growth and shrink.
 fill(90,2);uploadVegetationPrefix(attr,90);
 fill(10,3);uploadVegetationPrefix(attr,10);assert.deepEqual(attr.updateRanges,[{start:0,count:90*size}]);
 flush(attr,gpu);assert.deepEqual(gpu.slice(0,10*size),attr.array.slice(0,10*size));
 // Horizon can expose same previously prepared slots again without a dirty
 // flag; the pending high-water upload above must have kept them intact.
 assert.deepEqual(gpu.slice(0,90*size),attr.array.slice(0,90*size));
 fill(18,4);uploadVegetationPrefix(attr,18);assert.deepEqual(attr.updateRanges,[{start:0,count:18*size}]);
 flush(attr,gpu);assert.deepEqual(gpu.slice(0,18*size),attr.array.slice(0,18*size));
 stamp=attr.version;uploadVegetationPrefix(attr,0);assert.equal(attr.version,stamp);
 // Recreated/edited terrain rows replace only current active instances.
 fill(100,5);uploadVegetationPrefix(attr,100);flush(attr,gpu);assert.deepEqual(gpu,attr.array);
});
