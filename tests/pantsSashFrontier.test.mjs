import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../js/pirateItems.js',import.meta.url),'utf8');
const start=code.indexOf('  const sm = new Uint8Array(N);',code.indexOf('function cleanPantsTex('));
const end=code.indexOf('  for (let i = 0; i < N; i++) { if (!sm[i]) continue;',start);
assert.ok(start>0&&end>start);
const isRed=(D,k)=>D[k]>85&&D[k+1]<D[k]*.5&&D[k+2]<D[k]*.55;
const isSashy=(D,k)=>{const r=D[k],g=D[k+1],b=D[k+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b);return (r>45&&g<r*.7&&b<r*.7)||(mx>160&&mx-mn<60)||mx<40;};
const candidate=new Function('D','w','h','isRed',`const N=w*h;\n${code.slice(start,end)}\nreturn sm;`);
const actual=(D,w,h)=>candidate(D,w,h,k=>isRed(D,k));
function original(D,w,h){const N=w*h,sm=new Uint8Array(N);for(let i=0;i<N;i++)if(isRed(D,i*4))sm[i]=1;
 for(let step=0;step<5;step++){const add=[];for(let i=0;i<N;i++){if(sm[i]||!isSashy(D,i*4))continue;const x=i%w;if((x>0&&sm[i-1])||(x<w-1&&sm[i+1])||(i>=w&&sm[i-w])||(i+w<N&&sm[i+w]))add.push(i);}for(const i of add)sm[i]=1;}return sm;}
function image(w,h,colors){const D=new Uint8ClampedArray(w*h*4);for(let i=0;i<w*h;i++)D.set([...colors(i),255],i*4);return D;}
const red=[220,30,20],gray=[202,202,202],blue=[25,100,150],black=[6,6,6];
test('exact five eligible cardinal-neighbor layers; no diagonal or row wrap',()=>{
 const D=image(15,15,i=>i===7*15+7?red:gray),r=actual(D,15,15);for(let j=0;j<225;j++)assert.equal(r[j],Math.abs(j%15-7)+Math.abs(Math.floor(j/15)-7)<=5?1:0);
 const row=image(9,2,i=>i===8?red:i===9?gray:blue);assert.equal(actual(row,9,2)[9],0);
});
test('no-red, dense-red, degenerate dimensions, barriers and randomized textures stay byte-identical',()=>{
 let state=2147483647;const rand=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
 const colors=[red,gray,blue,black,[60,35,30],[169,140,99],[70,18,17],[150,150,150]];
 for(let k=0;k<600;k++){const w=k%10===0?1:Math.floor(rand()*80)+1,h=k%11===0?1:Math.floor(rand()*80)+1;const D=image(w,h,i=>k%7===0?red:k%7===1?blue:colors[Math.floor(rand()*colors.length)]);assert.deepEqual(actual(D,w,h),original(D,w,h),`${k}:${w}×${h}`);}
});
