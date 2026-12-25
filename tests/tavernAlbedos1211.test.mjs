import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {TAVERN_ALBEDOS,tavernAlbedoSize} from '../js/tavern/albedos.js';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('lossless artwork has the original sizes and both graphics tiers',()=>{
 const dims={stone:[512,512],wood:[1024,160],deck:[1024,512],roof:[512,512],fabric:[512,512],metal:[512,512],parquet:[1024,1024]};
 assert.deepEqual(TAVERN_ALBEDOS,Object.keys(dims));
 for(const kind of TAVERN_ALBEDOS)for(const low of [false,true]){
  assert.deepEqual(tavernAlbedoSize(kind,low),dims[kind].map(x=>low?x/2:x));
  const path=new URL('../assets/tavern/albedo-v1/'+kind+'-'+(low?'low':'high')+'.webp',import.meta.url);
  assert.ok(existsSync(path));const d=readFileSync(path);
  assert.equal(d.subarray(0,4).toString(),'RIFF');
  assert.equal(d.subarray(8,16).toString(),'WEBPVP8L','must remain lossless');
 }
});
test('live hall waits for decoded albedos, with no synchronous canvas fallback',()=>{
 const dock=read('js/dock/index.js'),native=read('js/tavern/native.js'),pub=read('js/tavern/pub.js'),hall=read('js/tavern/hall.js'),joinery=read('js/tavern/timbers.js'),source=read('js/tavern/albedos.js');
 assert.match(dock,/tavern = await createNativeTavern/);
 assert.match(native,/const albedos = await prepareTavernAlbedos\(low\);\s*const pub = createPub\([^\n]*albedos/);
 assert.match(pub,/createHall\(parent,low,skullUrl,albedos\)/);
 assert.match(hall,/joinery\(body,low,albedos\)/);
 assert.match(joinery,/albedos\?albedos.get\(mat==='dial'\?'parquet':mat\)/);
 assert.match(source,/try\{return await baked\(low\);\}catch/);
 assert.match(source,/const blobs=await generated\(low\)/);
 assert.doesNotMatch(source,/\.getImageData\(/);
 assert.match(source,/setTimeout\(\(\)=>controller.abort\(\),3000\)/);
});
test('textures use original UV settings, offline worker uses original artist source and all assets stay optional',()=>{
 const source=read('js/tavern/albedos.js'),worker=read('js/tavern/albedos.worker.js'),sw=read('sw.js');
 assert.match(source,/m.wrapT=m.wrapS=T.RepeatWrapping/);
 assert.match(source,/m.colorSpace=T.SRGBColorSpace/);
 assert.match(worker,/import \{surface,parquet\} from '\.\/surfaces.js'/);
 assert.match(worker,/t.image.convertToBlob\(\{type:'image\/png'\}\)/);
 const shell=sw.slice(sw.indexOf('const SHELL'),sw.indexOf('const ASSETS'));
 assert.ok(shell.includes('./js/tavern/albedos.js'));
 assert.ok(shell.includes('./js/tavern/albedos.worker.js'));
 assert.ok(!shell.includes('assets/tavern/albedo-v1/'));
 const asset=sw.slice(sw.indexOf('const ASSETS'),sw.indexOf('const ASSETS')+2200);
 for(const kind of TAVERN_ALBEDOS)for(const tier of ['low','high'])assert.ok(asset.includes(kind+'-'+tier+'.webp'));
});
