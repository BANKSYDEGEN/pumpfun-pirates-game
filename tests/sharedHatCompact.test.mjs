import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const readGLB = async path => {
  const b = await readFile(new URL('../assets/pirates/items/' + path, import.meta.url));
  assert.equal(b.toString('ascii', 0, 4), 'glTF');
  const n=b.readUInt32LE(12),j=JSON.parse(b.toString('utf8',20,20+n)),bin=b.subarray(28+n);
  const prim=j.meshes[0].primitives[0];
  const get=async (a) => {
    const ac=j.accessors[a],v=j.bufferViews[ac.bufferView],e=v.extensions?.EXT_meshopt_compression;
    let bytes;
    if(e){
      await MeshoptDecoder.ready;
      bytes=new Uint8Array(v.byteLength);
      MeshoptDecoder.decodeGltfBuffer(bytes,e.count,e.byteStride,bin.subarray(e.byteOffset,e.byteOffset+e.byteLength),e.mode,e.filter);
    }else bytes=bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);
    const out=ac.componentType===5123?new Uint16Array(Uint8Array.from(bytes).buffer):new Float32Array(Uint8Array.from(bytes).buffer);
    return out;
  };
  const attrs=Object.fromEntries(await Promise.all(Object.entries(prim.attributes).map(async ([k,a])=>[k,await get(a)])));
  const I=await get(prim.indices),image=j.bufferViews[j.images[0].bufferView],tex=bin.subarray(image.byteOffset||0,(image.byteOffset||0)+image.byteLength);
  return {b,j,attrs,I,tex};
};
const digest = b => createHash('sha256').update(b).digest('hex');
const whiteFaces=({attrs,I})=>{
  const {COLOR_0:C,POSITION:P,NORMAL:N,TEXCOORD_0:U,_TINT:T}=attrs;
  const white=i=>C[i*3]>.9&&C[i*3+1]>.9&&C[i*3+2]>.9;
  let faces=[];
  const vertex=i=>JSON.stringify([...P.subarray(3*i,3*i+3),...N.subarray(3*i,3*i+3),...U.subarray(2*i,2*i+2),...C.subarray(3*i,3*i+3),T[i]]);
  for(let i=0;i<I.length;i+=3){
    const face=Array.from(I.subarray(i,i+3));
    if(face.every(white))faces.push(face.map(vertex).sort().join(';'));
  }
  return faces.sort();
};
const range=(p,c)=>{
  let a=Infinity,b=-Infinity;
  for(let i=c;i<p.length;i+=3){a=Math.min(a,p[i]);b=Math.max(b,p[i]);}
  return[a,b];
};
for(const [h,budget,exactLogo] of [['tricorn',1500,320],['bicorne',1600,269],['bandana',1700,291]]){
  test(h+' shared compact asset preserves original baked skull triangle geometry/UV/normals/colors and trim texture',async()=>{
    const orig=await readGLB('v7m_refit/hat_'+h+'_male_lo.glb'),compact=await readGLB('v9_shared_hats/hat_'+h+'_shared_lo.glb');
    assert.equal(digest(compact.tex),digest(orig.tex));
    assert.equal(whiteFaces(orig).length,exactLogo);
    assert.deepEqual(whiteFaces(compact),whiteFaces(orig));
    assert.ok(compact.I.length/3<=budget);
    assert.ok(compact.I.length<orig.I.length*.18);
    assert.ok(compact.b.byteLength<orig.b.byteLength*.5);
    const p=compact.attrs.POSITION,n=compact.attrs.NORMAL;
    assert.ok(compact.I.every(i=>i<p.length/3));
    for(let i=0;i<n.length;i+=3)assert.ok(Math.abs(Math.hypot(...n.subarray(i,i+3))-1)<.02001);
    assert.ok(p.every(Number.isFinite));
    for(let c=0;c<3;c++){
      const a=range(orig.attrs.POSITION,c),b=range(p,c);
      assert.ok(Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))<.0035);
    }
    assert.deepEqual(compact.j.materials,orig.j.materials);
  });
}
