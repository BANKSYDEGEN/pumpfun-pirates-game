import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {rng} from '../js/toon.js';
import {shipWood} from '../js/shipFinish.js';
const source=readFileSync(new URL('../js/shipFinish.js',import.meta.url),'utf8');
const cut=source.slice(source.indexOf('function canvas('),source.indexOf('let preparedProceduralDeck'))+source.slice(source.indexOf('// Directional grain'),source.indexOf('// Oxide speckling'));
const parent=cut.replace('    // The two stroke colours are constant for every fibre in this row.\n    // Keep the original canvas operations; avoid repeated Color conversion.\n    const darkStroke=stain(paint,.40),lightStroke=stain(paint,1.68);\n','').replace('g.strokeStyle=dark?darkStroke:lightStroke;','g.strokeStyle=stain(paint,dark ? .40 : 1.68);');
assert.notEqual(parent,cut);
const parentWood=new Function('THREE','rng',parent.replaceAll('export function ','function ')+'\nreturn shipWood;')(T,rng);
function fixture(){
 const hash=createHash('sha256');let calls=0,id=0,ctxs=0;
 const emit=(...x)=>{hash.update(JSON.stringify(x));hash.update('\n');calls++;};
 const doc={createElement(tag){assert.equal(tag,'canvas');const c={width:0,height:0,id:++id};
  c.getContext=(name,opts)=>{ctxs++;emit('ctx',c.id,name,opts);
   const g={createLinearGradient(...a){const gradId=++id;emit('createLinearGradient',gradId,...a);return {gradId,addColorStop(...a){emit('colorStop',gradId,...a)}};},
    getImageData(x,y,w,h){emit('getImageData',x,y,w,h);const d=new Uint8ClampedArray(w*h*4);for(let i=0;i<d.length;i++)d[i]=(i*31+7)&255;return {data:d};},
    putImageData(img,x,y){emit('putImageData',x,y,createHash('sha256').update(img.data).digest('hex'));},
    drawImage(c,...a){emit('drawImage',c.id,c.width,c.height,...a)}};
   for(const k of ['fillRect','beginPath','lineTo','stroke','ellipse','arc','fill','translate','rotate'])g[k]=(...a)=>emit(k,...a);
   return new Proxy(g,{set(o,k,v){emit('set',k,v?.gradId??v);o[k]=v;return true;}});
  };return c;
 }};
 return {doc,digest:()=>hash.digest('hex'),count:()=>calls,contexts:()=>ctxs};
}
const opts=[
 {base:0x673821,rows:20,seed:11,w:512,h:512,bands:[{from:0,to:.05,color:0x2c1f17,flat:true},{from:.05,to:.25,color:0x813d24,stripe:0xa1743d,flat:true},{from:.25,to:.3,color:0x2c1f17,flat:true},{from:.3,to:.35,color:0xa1743d,flat:true},{from:.8,to:.85,color:0x2c1f17,stripe:0xa1743d,flat:true},{from:.85,to:1.01,color:0x281d16}]},
 {base:0x78432b,rows:6,seed:12,bands:[{from:0,to:.17,color:0x2c1f17,flat:true}]},
 {base:0x714128,rows:1,seed:61,w:512,h:128,nails:false,vertical:true,solid:true,cpuVertical:true},
 {base:0x4a2c18,rows:4,seed:91,w:256,h:128},{base:0x5a3820,rows:3,seed:93,w:256,h:128,vertical:true},
 {base:'#3a5f7d',rows:7,seed:93,w:73,h:33,solid:true},{base:0x123456,rows:1,seed:0,w:1,h:1}
];
test('stock timber and selected skin tiles preserve every canvas operation, coordinate, colour, pixel-write and texture sampler; skip only invariant Color conversions',()=>{
 let total=[0,0];
 const prior=globalThis.document,oldHex=T.Color.prototype.getHexString;
 try{
  for(const o of opts){
   const result=[];
   for(const [i,fn]of [parentWood,shipWood].entries()){
    const f=fixture();globalThis.document=f.doc;let n=0;T.Color.prototype.getHexString=function(...a){n++;return oldHex.apply(this,a)};
    const t=fn(o);result.push({digest:f.digest(),calls:f.count(),contexts:f.contexts(),meta:[t.name,t.image.width,t.image.height,t.wrapS,t.wrapT,t.anisotropy,t.colorSpace,t.flipY,t.generateMipmaps,t.minFilter,t.magFilter]});
    total[i]+=n;t.dispose();
   }
   assert.deepEqual(result[1],result[0],JSON.stringify(o));
  }
 }finally{T.Color.prototype.getHexString=oldHex;if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
 assert(total[1]<total[0]*.35);console.log('color conversions',total);
});
