import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
const {fitCavalierBootBinding,bootKeep}=await import('../js/bootPeg.js');
globalThis.self=globalThis;
async function asset(sex){
  const folder=sex==='female'?'v7f_fit':'v7m_refit';
  const raw=readFileSync(new URL('../assets/pirates/items/'+folder+'/boots_cavalier_'+sex+'_hi.glb',import.meta.url));
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(()=>({name:'geometryOnly',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));
  const gltf=await loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
  let mesh;gltf.scene.traverse(o=>{if(o.isSkinnedMesh)mesh=o;});return mesh;
}
function components(g){
  const n=g.attributes.position.count,I=g.index.array;
  const adjacent=Array.from({length:n},()=>[]);
  for(let i=0;i<I.length;i+=3){
    const a=I[i],b=I[i+1],c=I[i+2];adjacent[a].push(b,c);adjacent[b].push(a,c);adjacent[c].push(a,b);
  }
  const seen=new Uint8Array(n),side=new Uint8Array(n);const P=g.attributes.position;
  for(let a=0;a<n;a++)if(!seen[a]){
    const todo=[a],members=[];seen[a]=1;let x=0;
    while(todo.length){const i=todo.pop();members.push(i);x+=P.getX(i);for(const j of adjacent[i])if(!seen[j]){seen[j]=1;todo.push(j);}}
    for(const i of members)side[i]=Number(x>0);
  }
  return side;
}
for(const sex of ['male','female'])test('High '+sex+' Cavalier only repairs opposing-leg indices and removes whole peg-side boot',async()=>{
  const src=await asset(sex),original=src.geometry,geo=original.clone(),names=src.skeleton.bones.map(b=>b.name);
  const side=components(geo),J=geo.attributes.skinIndex,W=geo.attributes.skinWeight;
  const before=J.array.slice(), originalIndex=geo.index.array.slice();
  const fixed=fitCavalierBootBinding(geo,names);assert.deepEqual(fixed,side);
  assert.notEqual(geo.attributes.skinIndex,original.attributes.skinIndex);
  assert.deepEqual(original.attributes.skinIndex.array,before,'cached asset cannot be mutated');
  for(const [k,a] of Object.entries(original.attributes))if(k!=='skinIndex')assert.deepEqual(geo.attributes[k].array,a.array,k);
  assert.deepEqual(geo.index.array,originalIndex,'the full authored mesh is unchanged');
  const cachedA=original.clone(),cachedB=original.clone();
  assert.deepEqual(fitCavalierBootBinding(cachedA,names,original),side);
  assert.deepEqual(fitCavalierBootBinding(cachedB,names,original),side);
  assert.deepEqual(cachedA.attributes.skinIndex.array,geo.attributes.skinIndex.array);
  assert.deepEqual(cachedB.attributes.skinIndex.array,geo.attributes.skinIndex.array);
  assert.notEqual(cachedA.attributes.skinIndex.array,cachedB.attributes.skinIndex.array);
  cachedA.attributes.skinIndex.array[0]=255;
  const cachedC=original.clone();fitCavalierBootBinding(cachedC,names,original);
  assert.deepEqual(cachedC.attributes.skinIndex.array,geo.attributes.skinIndex.array,'memoized template cannot be poisoned by a wearer');

  const keys=names.map(n=>n.replace(/[^a-z]/gi,'').toLowerCase());
  let corrections=0;
  for(let i=0;i<J.count;i++){
    const own=side[i]?'l':'r',other=side[i]?'r':'l';
    for(let k=0;k<4;k++){
      const beforeIndex=J.getComponent(i,k),idx=geo.attributes.skinIndex.getComponent(i,k),weight=W.getComponent(i,k),name=keys[beforeIndex];
      if(weight>0&&(name==='shin'+other||name==='thigh'+other)){
        assert.equal(keys[idx],name.slice(0,-1)+own);corrections++;
      }else assert.equal(idx,beforeIndex);
    }
  }
  assert.ok(corrections>25,'asset includes actual opposing-leg leaks');
  for(const left of [false,true]) {
    const retained=bootKeep(geo.attributes.position,geo.index.array,left,!left,fixed);
    const expected=[];
    for(let i=0;i<originalIndex.length;i+=3)if(Boolean(side[originalIndex[i]])!==left)expected.push(...originalIndex.slice(i,i+3));
    assert.deepEqual(retained,expected,'no stray cross-centre cuff remains on the peg side');
  }
  assert.deepEqual(bootKeep(geo.attributes.position,geo.index.array,false,false,fixed),Array.from(originalIndex));
  const bad=original.clone();const unchanged=bad.attributes.skinIndex;
  assert.equal(fitCavalierBootBinding(bad,names.map(n=>n==='shinL'?'missing':n)),null);
  assert.equal(bad.attributes.skinIndex,unchanged,'unknown rig remains original');
});
test('generic boots keep original bind-space sign gate',()=>{
  const P={getX:i=>[-.1,-.1,-.1,.1,.1,.1][i]},I=[0,1,2,3,4,5];
  assert.deepEqual(bootKeep(P,I,true,false),[0,1,2]);
  assert.deepEqual(bootKeep(P,I,false,true),[3,4,5]);
});
