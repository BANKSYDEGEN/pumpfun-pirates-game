import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shipWood} from '../js/shipFinish.js';
const noop=()=>{};
test('only requested rotated mast output uses CPU canvas; art dimensions and sampler remain original',()=>{
 const previous=globalThis.document;
 const seen=[];
 globalThis.document={createElement(tag){
   assert.equal(tag,'canvas');
   const c={width:0,height:0,contexts:[]};
   const g={createLinearGradient:()=>({addColorStop:noop}),fillRect:noop,beginPath:noop,lineTo:noop,stroke:noop,ellipse:noop,arc:noop,fill:noop,translate:noop,rotate:noop,drawImage:noop,
    getImageData:()=>({data:new Uint8ClampedArray(c.width*c.height*4)}),putImageData:noop};
   c.getContext=(type,option)=>{assert.equal(type,'2d');c.contexts.push(option??null);return g};
   seen.push(c);return c;
 }};
 try{
  const opts={base:0x714128,rows:1,seed:61,w:32,h:8,nails:false,vertical:true,solid:true};
  const high=shipWood(opts),low=shipWood({...opts,cpuVertical:true});
  assert.equal(high.name,'ship.timber');assert.equal(low.name,high.name);
  assert.deepEqual([low.image.width,low.image.height,low.wrapS,low.wrapT,low.colorSpace,low.anisotropy],
   [high.image.width,high.image.height,high.wrapS,high.wrapT,high.colorSpace,high.anisotropy]);
  assert.deepEqual(seen[1].contexts,[null]);
  assert.deepEqual(seen[3].contexts,[{willReadFrequently:true}]);
  high.dispose();low.dispose();
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});
test('ship mast cache separates Low/High and flatten-only temporary read explicitly covers timber',()=>{
 const s=readFileSync(new URL('../js/ships.js',import.meta.url),'utf8');
 assert.match(s,/fixedMastTiles\.get\(LITE\)/);
 assert.match(s,/cpuVertical:LITE/);
 assert.match(s,/fixedMastTiles\.set\(LITE,base\)/);
 assert.match(s,/const cpuMean = .*mat\.map\.name === 'ship\.timber'/);
 assert.match(s,/ART && LITE \? parts\.flatten/);
});
