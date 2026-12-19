import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { harborSurfaceBlend as b,HARBOR_SURFACE as R } from '../js/island/harborTerrainLook.js';

test('Harbor material influence is zero inland, smoothly feathered, and covers the Cannon Hill cliff',()=>{
  assert.equal(b(-676,70),1);
  assert.equal(b(-646,-135),1);
  assert.equal(b(-300,70),0);
  assert.equal(b(-650,230),0);
  const z=60;
  assert.equal(b(R.x0,z),0);
  assert.ok(b(R.x0+1,z)<.001);
  assert.ok(b(R.x1-1,z)>.999);
});

const scene = (mode) => JSON.parse(execFileSync(process.execPath,['--import','./tests/helpers/threeRegister.mjs','--input-type=module','-e',`
 globalThis.location={search:'?harborterrain=${mode}'};
 const F=await import('./js/island/foot.js'), {G,X0,Z0,IDX}=F.TERRAIN;
 const digest=a=>{ let h=0;const d=new Uint32Array(a.buffer,a.byteOffset,Math.floor(a.byteLength/4));for(const q of d)h=(Math.imul(h,1664525)^q)>>>0;return h;};
 const [i,j]=F.TERRAIN.cell(-676,70),qx=X0+i*G,qz=Z0+j*G,cell=IDX(i,j);
 const ci=Math.floor(i/F.TERRAIN.CH),cj=Math.floor(j/F.TERRAIN.CH);
 let out={};
 function data(geo){
  const a=geo.attributes,k=geo.index.array;
  let exact=null;for(let n=0;n<a.position.count;n++)if(a.position.getX(n)===qx&&a.position.getZ(n)===qz){exact=[a.color.getX(n),a.color.getY(n),a.color.getZ(n)];break;}
  return { pos:digest(a.position.array),norm:digest(a.normal.array),index:digest(k),w0:digest(a.aW0.array),w1:digest(a.aW1.array),
   size:[a.position.count,k.length],c:digest(a.color.array),paintedColor:exact };
 }
 out.coast=[1,2,4].map(step=>data(F.chunkGeo(ci,cj,step)));
 out.inland=data(F.chunkGeo(3,2,1));
 F.TERRAIN.set([[cell,.24]]);F.TERRAIN.paint([[cell,[6,1]]]);
 out.colorWithPaint=data(F.chunkGeo(ci,cj,1));
 out.savedData=[F.TERRAIN.dump(),F.TERRAIN.dumpPaint(),F.H(qx,qz),F.Htri(qx,qz),F.waterAt(qx,qz)];
 console.log(JSON.stringify(out));
`],{cwd:new URL('../',import.meta.url),encoding:'utf8'}));
test('Coastal palette leaves geometry, LOD indices, splat weights, water, and saved edits invariant',()=>{
  const a=scene(0),b=scene(1);
  const strip=({c,paintedColor,...g})=>g;
  assert.deepEqual(a.coast.map(strip),b.coast.map(strip));
  for(let i=0;i<3;i++)assert.notEqual(a.coast[i].c,b.coast[i].c,'coastal art applies at each sampled LOD');
  assert.deepEqual(a.inland,b.inland,'unrelated inland chunk unchanged');
  assert.deepEqual(a.savedData,b.savedData,'in-memory paint/height edits round trip unchanged');
  assert.deepEqual(strip(a.colorWithPaint),strip(b.colorWithPaint));
  assert.deepEqual(a.colorWithPaint.paintedColor,b.colorWithPaint.paintedColor,'opaque owner paint keeps its original color');
});
