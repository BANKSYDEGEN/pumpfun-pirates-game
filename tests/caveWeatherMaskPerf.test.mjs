import test from 'node:test';import assert from 'node:assert/strict';import {register}from'node:module';register('./helpers/threeLoader.mjs',import.meta.url);
globalThis.location=new URL('http://localhost/?coast=1');const F=await import('../js/island/foot.js');const {createCaveWeather}=await import('../js/weatherRoofs.js');
test('overlapping northern roof stamps query every subpixel only once and preserve the packed mask',()=>{
 const passage=F.FALLS_PASSAGE;let count=0;const seen=new Set();const FM={...F,FALLS_PASSAGE:{...passage,bed(x,z){const key=x+','+z;assert.ok(!seen.has(key),'repeat outdoor or roof sample '+key);seen.add(key);count++;return passage.bed(x,z);}}};
 const result=createCaveWeather(FM,F.CO.fromHarbor),map=result.uCaveMap.value,{width,height,data}=map.image;const rows=Math.round(1/result.uCaveLimit.value.w),baseH=height-rows;
 // Independent reference: old stamp algorithm queried zero/outside samples
 // repeatedly but set the same nonzero bytes. Retain its exact output.
 const expected=new Uint8Array(width*rows*4);let oldCalls=0;
 function stamp([px,,pz],radius){const cx=Math.floor(2*(passage.origin.x-px+326)),cz=Math.floor(2*(passage.origin.z-pz+560));
   for(let j=Math.max(0,cz-radius);j<Math.min(2*rows,cz+radius+1);j++)for(let i=Math.max(0,cx-radius);i<Math.min(2*width,cx+radius+1);i++){
    const k=((j>>1)*width+(i>>1))*4+(j&1)*2+(i&1);if(expected[k])continue;oldCalls++;const bed=passage.bed(i*.5-325.75,j*.5-559.75);if(bed!=null)expected[k]=Math.round(bed*8)+1;
   }}
 for(const route of Object.values(passage.routes))for(const p of route)stamp(p,10);stamp(passage.hub,9);if(passage.hall)stamp([0,0,-14],30);
 assert.deepEqual(data.subarray(baseH*width*4),expected);assert.ok(count<oldCalls*.45,`roof mask sample count ${count}/${oldCalls}`);map.dispose();
});
