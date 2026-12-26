import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const base=new URL('../',import.meta.url);
globalThis.location=new URL('http://127.0.0.1/?houses=0&lowmem=0');
globalThis.document={baseURI:base.href,addEventListener(){},querySelector(){return null},getElementById(){return null},createElement:()=>({getContext:()=>ctx})};
globalThis.Image=class {set src(v){ queueMicrotask(()=>this.onerror?.()); }};
globalThis.window=globalThis;globalThis.addEventListener=()=>{};globalThis.dispatchEvent=()=>{};globalThis.localStorage={getItem:()=>null};
globalThis.fetch=async()=>{throw new Error('offline fixture')};
const ctx=new Proxy({}, {get(_,k){if(k==='createImageData')return (w,h)=>({data:new Uint8ClampedArray(w*h*4)});if(k==='getImageData')return (_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)});if(k==='measureText')return ()=>({width:20});if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>({addColorStop(){}});return ()=>{};}});
const {KIT,residentKitTexture}=await import('../js/shipKit.js');
const {createHouses,buildInteriorRoom}=await import('../js/dock/houses.js');
const {preloadQuartersGlb,buildCaptainsQuartersRoom,releaseQuartersAssets}=await import('../js/dock/shipHull.js');
const paths=['deck_d','deck_n','hull_d','hull_n','sail_d','sail_n'].map(k=>'assets/ships/kit/'+k+'.jpg');
const digest=b=>createHash('sha256').update(b).digest('hex');
function fakeImage(path){const src=new URL(path,base).href,b=readFileSync(new URL(src));const h=path.includes('/deck_')?512:path.includes('/sail_')?796:1024;return {src,complete:true,naturalWidth:1024,naturalHeight:h,width:1024,height:h,bytes:digest(b)};}
const configure=(t,path,rep)=>{t.colorSpace=path.includes('_n.jpg')?T.NoColorSpace:T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=8;t.needsUpdate=true;return t;};
const sig=t=>[t.image.src,t.image.bytes,t.image.width,t.image.height,t.colorSpace,t.repeat.toArray(),t.offset.toArray(),t.wrapS,t.wrapT,t.flipY,t.minFilter,t.magFilter,t.format,t.type,t.generateMipmaps,t.premultiplyAlpha,t.unpackAlignment,t.anisotropy,t.version,t.source.version];
function ready(){ KIT.ready=true;KIT.lo=false;for(const k of ['deck','hull','sail']){KIT.img[k]=fakeImage('assets/ships/kit/'+k+'_d.jpg');KIT.nrm[k]=new T.Texture(fakeImage('assets/ships/kit/'+k+'_n.jpg'));}}
test('exact tier and readiness only; each source and texture is owned separately',()=>{
 ready();for(const path of paths){const t=residentKitTexture(path),u=residentKitTexture(path),expected=new T.Texture(fakeImage(path));expected.needsUpdate=true;
 assert.notEqual(t,u);assert.notEqual(t.source,u.source);assert.equal(t.image,u.image);assert.deepEqual(sig(t),sig(expected));t.repeat.set(5,2);t.dispose();assert.deepEqual(u.repeat.toArray(),[1,1]);}
 KIT.lo=true;assert.equal(residentKitTexture(paths[0]),null);KIT.lo=false;KIT.ready=false;assert.equal(residentKitTexture(paths[0]),null);ready();KIT.img.deck.complete=false;assert.equal(residentKitTexture(paths[0]),null);ready();KIT.img.deck.src='https://example.invalid/deck_d.jpg';assert.equal(residentKitTexture(paths[0]),null);ready();
});
test('actual desktop cottage and quarters preload use exact resident images, no original sampler mutation or disposed ship images',async t=>{
 ready();const requests=[];
 t.mock.method(T.TextureLoader.prototype,'load',function(path,finish){requests.push(path);const tex=new T.Texture(fakeImage(path));tex.needsUpdate=true;queueMicrotask(()=>finish(tex));return tex;});
 t.mock.method(GLTFLoader.prototype,'loadAsync',async()=>({scene:new T.Group()}));
 const images=Object.values(KIT.img),normals=Object.values(KIT.nrm),saved=normals.map(sig);
 assert.equal(createHouses({}).on,false); // real createHouses boot preload before optional disabled-house return
 await Promise.resolve();
 await preloadQuartersGlb();
 assert.equal(requests.filter(p=>p.startsWith('assets/ships/kit/')).length,0);
 assert.equal(requests.filter(p=>p.startsWith('assets/captains/')).length,4);
 const h=buildInteriorRoom({tier:'captain',cottageId:'garden'}),q=buildCaptainsQuartersRoom();
 const capture=(root)=>{const seen=new Map();root.traverse(o=>{for(const m of [].concat(o.material||[])){for(const p of ['map','normalMap']){const x=m?.[p];if(x?.image?.src?.includes('/assets/ships/kit/'))seen.set(x.image.src,x);}}});return seen;};
 const H=capture(h),Q=capture(q);assert(H.size>=4);assert(Q.size>=4);
 for(const [M,quarter] of [[H,false],[Q,true]])for(const [src,x] of M){const p=paths.find(i=>src===new URL(i,base).href);assert(p);const k=p.split('/').pop().split('_')[0],rep=quarter?1:k==='deck'?4:k==='hull'?2:1;const expected=new T.Texture(fakeImage(p));expected.needsUpdate=true;configure(expected,p,rep);assert.deepEqual(sig(x),sig(expected));const original=p.includes('_n.jpg')?KIT.nrm[k].image:KIT.img[k];assert.equal(x.image,original);if(p.includes('_n.jpg'))assert.notEqual(x.source,KIT.nrm[k].source);}
 for(const [src,x] of H)if(Q.has(src))assert.notEqual(x.source,Q.get(src).source);
 assert(releaseQuartersAssets());assert.deepEqual(normals.map(sig),saved);assert.deepEqual(Object.values(KIT.img),images);assert(KIT.ready);
 console.log('actual room maps',H.size,Q.size,'duplicate kit loads',requests.filter(p=>p.includes('/kit/')).length);
 KIT.ready=false;requests.length=0;await preloadQuartersGlb();assert.deepEqual(requests.filter(p=>p.startsWith('assets/ships/kit/')).sort(),paths.slice().sort());assert.equal(requests.filter(p=>p.startsWith('assets/captains/')).length,4);assert(releaseQuartersAssets());ready();
});
