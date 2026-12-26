import './helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {Session} from 'node:inspector';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {nodeDraco} from './helpers/armDraco.mjs';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const base=process.env.PFP_BAKE_BASE?pathToFileURL(process.env.PFP_BAKE_BASE+'/'):new URL('../',import.meta.url);
const from=x=>import(new URL(x,base));
async function geometryOnly(url){if(process.env.PFP_BAKE_FAIL&&url.includes(process.env.PFP_BAKE_FAIL))throw Error('fixture controlled missing garment');
 const raw=readFileSync(new URL(new URL(url,'file:///').pathname.slice(1),base));
 const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder);
 loader.register(()=>({name:'geometryTest',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));
 return loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
}
test('actual hidden generic and changed distant baked crew uniforms retain every draw stream',async t=>{
 const prior={self:globalThis.self,document:globalThis.document,Image:globalThis.Image};
 t.after(()=>{for(const [k,v]of Object.entries(prior)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}});
 globalThis.self=globalThis;
 globalThis.Image=class{constructor(){this.width=this.height=256;}set src(v){queueMicrotask(()=>this.onload?.());}};
 globalThis.document={baseURI:'file:///',createElement:()=>({getContext:()=>null})};
 t.mock.method(GLTFLoader.prototype,'loadAsync',geometryOnly);
 t.mock.method(T.TextureLoader.prototype,'load',function(url,onLoad){const tex=new T.Texture();tex.image={width:256,height:256};if(onLoad)queueMicrotask(()=>onLoad(tex));return tex;});
 const {gfxFlags}=await from('js/phoneMode.js');Object.assign(gfxFlags,{ultra:false,compact:true,phoneMode:true,nativeTex:false});
 const {initCrewV4,crewGearV4}=await from('js/crewV4.js');
 const metrics=[],counts={bodyIndex:0,allIndex:0},orig=T.BufferGeometry.prototype.setIndex,bodyIndices=new Map(),copy=T.SkinnedMesh.prototype.copy;
 t.mock.method(T.SkinnedMesh.prototype,'copy',function(source,...args){const idx=source.geometry?.index?.array;if(idx&&source.geometry?.attributes?._tint&&/body/i.test(source.name||''))bodyIndices.set(source.name+':'+source.geometry.attributes.position.count,createHash('sha256').update(Buffer.from(idx.buffer,idx.byteOffset,idx.byteLength)).digest('hex'));return copy.call(this,source,...args);});
 t.mock.method(T.BufferGeometry.prototype,'setIndex',function(index){counts.allIndex++;if(this.attributes?._tint)counts.bodyIndex++;return orig.call(this,index);});
 const hashChunks=(chunks)=>{
  assert(chunks?.m?.idle&&chunks?.m?.cannon&&chunks?.f?.idle&&chunks?.f?.cannon,'real baked native crew streams');
  const hash=createHash('sha256'),sizes={};
  for(const sex of ['m','f'])for(const group of ['gear','body'])for(const pose of ['idle','cannon']){
   const row=group==='body'?chunks[sex].body[pose]:chunks[sex][pose];
   for(const key of Object.keys(row).sort()){const a=row[key];if(!ArrayBuffer.isView(a))continue;const k=sex+'/'+group+'/'+pose+'/'+key;hash.update(k);hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));sizes[k]=a.length;}
  }
  assert(Object.values(sizes).reduce((n,x)=>n+x,0)>10000);
  return {hash:hash.digest('hex'),sizes,meta:{gear:chunks.gear,colors:chunks.colors,mTop:chunks.m.top,fTop:chunks.f.top,mPaint:!!chunks.m.paintTex,fPaint:!!chunks.f.paintTex},bodyIndices:Object.fromEntries(bodyIndices)};
 };
 async function phase(name,work){const a={...counts},t0=performance.now(),chunks=await work();metrics.push({name,ms:Math.round(performance.now()-t0),bodyIndex:counts.bodyIndex-a.bodyIndex,allIndex:counts.allIndex-a.allIndex,...hashChunks(chunks)});console.log('PHASE DONE',JSON.stringify(metrics.at(-1)));return chunks;}
 const profiler=process.env.PFP_BAKE_PROFILE?new Session():null;
 const post=(name,args={})=>new Promise((resolve,reject)=>profiler.post(name,args,(e,r)=>e?reject(e):resolve(r)));
 if(profiler){profiler.connect();await post('Profiler.enable');await post('Profiler.setSamplingInterval',{interval:200});await post('Profiler.start');}
 const initial=await phase('generic',async()=>{const v=await initCrewV4({lod:'lo'});assert(v?.ready&&v.generic.length===1);return v.generic[0];});
 if(profiler){const {profile}=await post('Profiler.stop');profiler.disconnect();
  const parent=new Map(),nodes=new Map(profile.nodes.map(x=>[x.id,x]));for(const n of profile.nodes)for(const c of n.children||[])parent.set(c,n.id);
  let hide=0,all=0;for(let i=0;i<profile.samples.length;i++){const t=profile.timeDeltas[i]/1000;all+=t;let v=profile.samples[i];while(v){if(nodes.get(v)?.callFrame?.functionName==='applyHide'){hide+=t;break;}v=parent.get(v);}}
  console.log('COVERAGE CPU',JSON.stringify({applyHideInclusiveMs:hide,profileWallMs:all}));
 }
 const expected=process.env.PFP_BAKE_FAIL
 ?{hash:'6e53ecfd578f8531509c65c015e8e88bbecff550be30d35e7f88871461d54bf3',bodyIndices:{'pirate_lo_body:9135':'f537767ad654eff4938b92bbe5565c036568ac9c5c0c55df7f228b1d91a65916','pirate_lo_body:8346':'332ab4c8c07cb3b0683bb492a716a0483275c451602c20c9c49fa6af3123f546'},writes:19}
 :{hash:'f74b9b4155244c8d18f88218fd38eaf4ce1d51493094a24dbd205e7566b17a99',bodyIndices:{'pirate_lo_body:9135':'f537767ad654eff4938b92bbe5565c036568ac9c5c0c55df7f228b1d91a65916','pirate_lo_body:8346':'a5472b082084e83ceb897ac35c5bdbd3009f5c0d886851fcfe5d05dc801c44e2'},writes:21};
 assert.equal(metrics[0].hash,expected.hash);assert.deepEqual(metrics[0].bodyIndices,expected.bodyIndices);
 if(!process.env.PFP_BAKE_BASE)assert.equal(metrics[0].bodyIndex,expected.writes,'actual startup body fit writes');

 const warmBefore={...counts},warmT0=performance.now();
 assert.equal((await initCrewV4({lod:'lo'})).generic[0],initial,'warm initialization uses exact original chunks');
 assert.deepEqual(counts,warmBefore,'warm initialization no new index writes');
 console.log('WARM INIT',JSON.stringify({ms:performance.now()-warmT0,indexWrites:0}));
 if(process.env.PFP_BAKE_ONLY==='generic'||process.env.PFP_BAKE_FAIL)return;
 const crown={hat:'crown',outfit:'coat',pants:'classic_pants',boots:'boots_classic',hatColor:1};
 const c=await phase('crown-and-coat',()=>crewGearV4(crown));
 assert.equal(metrics[1].hash,'03e0e6d2e17576279242c3bcbcf496200096399e1de8b9d61eabae94ac11a034');
 assert.deepEqual(metrics[1].bodyIndices,{'pirate_lo_body:9135':'40fbc772fdfd4839b85d89329d1bfb8454fff243c70a8428444478d42ef62351','pirate_lo_body:8346':'c0c570ec3a3209fe0c3f5dc3aba319b4c6e1cfaccabf123b3e00eecace7ca97d'});
 assert.equal(metrics[1].bodyIndex,32,'later custom wardrobe remains on original fitter');
 const before={...counts};assert.equal(await crewGearV4(crown),c);assert.deepEqual(counts,before,'warm cache no new index writes');
});
