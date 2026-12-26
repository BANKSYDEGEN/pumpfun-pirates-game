import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const candidate=readFileSync(new URL('../js/pirateItems.js',import.meta.url),'utf8');
const guard='  if (sash) {\n  // Hole-only tops need no fabric reference; these values are sash-only.\n';
assert.ok(candidate.includes(guard));
// Exact original function: the fabric reference was computed before the
// sash test, even for hole-only maps. Keep it as a comparison oracle.
const old=candidate.replace(guard,'').replace('  // sash mask = red texels','  if (sash) {\n  // sash mask = red texels');
const src=[old,candidate];
function build(code) {
 let hist=0,reads=0,writes=0, canvases=0;
 const start=code.indexOf('const _pantsTex = new WeakMap()'),end=code.indexOf('// Red sash flaps',start);
 const doc={createElement(){canvases++;const cv={width:0,height:0,getContext(){return {drawImage(im){cv.image=im},getImageData(){reads++;return {data:new Uint8ClampedArray(cv.image.data)}},putImageData(x){writes++;cv.output=x.data}}}};return cv}};
 const count=class extends Uint32Array{constructor(n){super(n);if(n===768)hist++;}};
 const fn=new Function('document','THREE','Uint32Array',code.slice(start,end)+'\nreturn cleanPantsTex')(doc,{CanvasTexture:class{constructor(image){this.image=image}}},count);
 return {fn,count:()=>({hist,reads,writes,canvases})};
}
const hash=b=>createHash('sha256').update(b).digest('hex');
const make=(d,w,h)=>({image:{data:d,w,h,width:w,height:h},flipY:false,colorSpace:'srgb',wrapS:1001,wrapT:1000,magFilter:1006,minFilter:1008,anisotropy:2,channel:1});
function runPair(name,data,w,h,sash,rounds=1){
 const times=[[],[]];let digest;
 for(let r=0;r<rounds;r++){
  const outputs=[];
  for(let b of r%2===0?[0,1]:[1,0]){
   const F=build(src[b]),m=make(data,w,h),t=performance.now(),o=F.fn(m,sash);times[b].push(performance.now()-t);
   assert.deepEqual(F.count(),{hist:b===0||sash?1:0,reads:1,writes:1,canvases:1});
   assert.equal(F.fn(m,sash),o);assert.deepEqual(F.count(),{hist:b===0||sash?1:0,reads:1,writes:1,canvases:1});
   for(const k of ['flipY','colorSpace','wrapS','wrapT','magFilter','minFilter','anisotropy','channel'])assert.equal(o[k],m[k]);
   assert.equal(o.needsUpdate,true);
   outputs[b]=o.image.output;
  }
  assert.deepEqual(outputs[0],outputs[1]);digest=hash(outputs[1]);
 }
 assert.ok(digest);
}
test('sash and hole-only cleanup stay byte-identical; histogram only when used',()=>{
let state=1234;const rand=()=>{state=Math.imul(state,1664525)+1013904223|0;return state>>>24;};
for(let i=0;i<60;i++){
 const w=i%7===0?1:19+i,h=i%11===0?1:23+i,d=new Uint8ClampedArray(w*h*4);
 for(let j=0;j<d.length;j+=4){d[j]=rand();d[j+1]=rand();d[j+2]=rand();d[j+3]=rand();if(i%3===0||j%12===0)d.fill(0,j,j+3)}
 runPair('damaged-'+i,d,w,h,!!(i%2));
}
});
