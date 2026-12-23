import test from 'node:test';import assert from 'node:assert/strict';import {fixture}from'./helpers/bridgeFootFixture.mjs';import {renderedTreeGround}from'../js/island/forestHorizon.js';
for(const low of [true,false])test('small interior north-rim fold has a fair grade and matching streamed ground '+(low?'Low':'High'),()=>{
 const {F,walk}=fixture(low),t=F.TERRAIN,m=new Map();let peak=0,crease=0;
 for(let z=-424;z<=-392;z+=.5)for(let x=272;x<=288;x+=.5){
   const i=Math.floor((x-t.X0)/(t.CH*t.G)),j=Math.floor((z-t.Z0)/(t.CH*t.G)),k=i+','+j;
   if(!m.has(k))m.set(k,F.chunkGeo(i,j,low?2:1));
   const h=F.H(x,z),r=renderedTreeGround(m.get(k),x,z);assert.ok(Number.isFinite(r));peak=Math.max(peak,Math.abs(h-r));
 }
 assert.ok(peak<.12,`render/walk difference ${peak}`);for(const q of m.values())q.dispose();
 for(const [x,z] of [[280,-400],[280,-404],[276,-416]]){const h=F.H(x,z);crease=Math.max(crease,Math.abs(2*h-F.H(x-4,z)-F.H(x+4,z)),Math.abs(2*h-F.H(x,z-4)-F.H(x,z+4)));}assert.ok(crease<3.5,`sharp fold ${crease}`);
 for(const z of [-416,-408,-400]){const route=[[268,z],[276,z],[280,z],[284,z],[292,z]],r=walk([...route,...route.slice(0,-1).reverse()],low?30:60);assert.equal(r.marks.length,8);assert.equal(r.err.length,0);}
 const x=280,z=-400,q=t.IDX(...t.cell(x,z)),h=F.H(x,z),old=t.base(q);assert.ok(h>old+.8);assert.ok(Math.abs(t.brushHeight(q)-h)<.001);
 try{t.set([[q,2]]);assert.ok(Math.abs(F.H(x,z)-old-2)<.001);}finally{t.set([[q,0]]);}assert.ok(Math.abs(F.H(x,z)-h)<.001);
});
