import './helpers/threeRegister.mjs';
import {test} from 'node:test';import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {fishHall,fishProps} from '../js/island/fishHall.js';
import {buildTradeHall,beginTradeHall,disposeTradeHall} from '../js/island/tradeKit.js';
import {TRADE_SITES} from '../js/island/tradeConfig.js';
import {fishSkinUv} from '../js/island/fishDisplaySkin.js';
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const record=(o,enable=false)=>{const c=[],p={localUv:enable};for(const k of ['box','rod','quad','tri','cyl','sign','lamp'])p[k]=(...a)=>c.push([k,...a]);fishHall(p,o);return c};
const digest=g=>{const h=createHash('sha256');for(const [n,a] of Object.entries(g.attributes))h.update(n).update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));return h.update('index').update(Buffer.from(g.index.array.buffer,g.index.array.byteOffset,g.index.array.byteLength)).digest('hex')};
const market=TRADE_SITES.find(x=>x.id==='fishmarket');
test('Low, facade and Far geometry stays byte-exact',()=>{
 for(const [o,h] of [
    [{low:true,far:false},'fccf3e11b662508da44d1e2409dd78d785fa84d0f42831f98d8c38d8a2f07582'],
    [{low:false,far:true},'3fcf5a090f6e22b18b4d271c7972f306d11eee5920ffe03217395c32737b3a6f'],
    [{low:true,far:true},'3fcf5a090f6e22b18b4d271c7972f306d11eee5920ffe03217395c32737b3a6f'],
    [{low:false,far:false,facade:true},'2b859d6653a2824ea6be2beaccd5aea0b83a3dbf47354a163ddb2d2358722326'],
    [{low:true,far:false,facade:true},'e926e4a0ad3cf72ec65d5a32739e632a10ba853c31be337e7cad625b85b1f834'],
    [{low:false,far:false,facade:true,facadeHigh:true},'497bc62aeee01f0a1a5bdad2301eacfb9454bfee326073d5b8eda9ecae41722b']
  ])assert.equal(sha(record(o)),h);
  assert.equal(sha(fishProps),'eeaaae883da9388eefb65fe918843c5049c6ad46ab0257c11182c895c71dd117');
  for(const [low,far,h] of [[true,false,'4be80689a0f7f8d9169a3fd003ad6a289b6fd80de65c274cc390c57d3080606f'],[false,true,'559d3e7a8bb397b2f0706b3203f05496d1ac0cfab9ce0863be8948b9284dc348'],[true,true,'634458f05d36677c96e071c98e446ac2d46097bf6f9a99a8182be909ca7d4d6d']]){
    const r=buildTradeHall(market,low,far);assert.equal(digest(r.children[0].geometry),h);disposeTradeHall(r);
  }
});
test('Only the 32 iced fish have body UVs with a continuous back seam, original body positions exact',()=>{
 const baseline=record({low:false,far:false}),c=record({low:false,far:false},true),painted=c.filter(r=>r[0]==='quad'&&Array.isArray(r[8])),raw=c.filter(r=>!(r[0]==='quad'&&Array.isArray(r[8])));
 assert.equal(painted.length,32*5*8);
 let j=0,removed=0,uvn=0,fins=0;
 // All altered bodies are identical positions and face shade; only vertex
 // tint and local UVs change. Omitted geometry is only the old eye rods.
 for(const a of baseline){
   const b=c[j];if(JSON.stringify(a)===JSON.stringify(b)){j++;continue;}
   if(b?.[0]==='quad'&&Array.isArray(b[8])&&a[0]==='quad'&&a[1]==='fish'){
     assert.deepEqual(a.slice(3),b.slice(3,8));assert.equal(b[2],0xffffff);
     for(const [u,v,nx,ny,nz] of b[8]){assert.ok(u>=0&&u<=1&&v>=0&&v<=1);assert.ok(Math.abs(Math.hypot(nx,ny,nz)-1)<.00001)}
     uvn++;j++;continue;
   }
   if(a[0]==='tri'&&b?.[0]==='tri'&&a[1]==='fish'&&b[1]==='fish'&&JSON.stringify(a.slice(3))===JSON.stringify(b.slice(3))){
     for(const p of a.slice(3).filter(Array.isArray))assert.ok(Math.abs(p[0])<12.1&&p[1]>1.1&&p[1]<1.7&&p[2]>-3&&p[2]<-1.8);
     fins++;j++;continue;
   }
   assert.equal(a[0],'rod');assert.ok(a[1]==='fish'||a[1]==='glass');removed++;
 }
 assert.equal(j,c.length);assert.equal(uvn,1280);assert.equal(removed,64);assert.ok(fins>320&&fins<1000);
 for(let k=0;k<4;k++){
   const p=fishSkinUv(.5,0,k),q=fishSkinUv(.5,1,k);assert.equal(p[0],q[0]);assert.ok(p[1]>q[1]);
 }
 const r=buildTradeHall(market,false,false),g=r.children[0].geometry,a=g.attributes.aCourt;
 let marked=0;for(let i=0;i<a.count;i++)if(a.getZ(i)===16){marked++;assert.ok(a.getX(i)>=0&&a.getX(i)<=1&&a.getY(i)>=0&&a.getY(i)<=1)}
 assert.equal(marked,5120);assert.equal(g.index.count/3,36732);assert.equal(r.children.length,2);assert.equal(g.userData.localUV,undefined);
 const job=beginTradeHall(market,false);let streamed;while(!(streamed=job.step(100)));
 assert.equal(digest(streamed.children[0].geometry),digest(g));disposeTradeHall(r);disposeTradeHall(streamed);
});
