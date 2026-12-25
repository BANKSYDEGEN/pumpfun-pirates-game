import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {TAVERN_ALBEDOS,tavernAlbedoSize,keepTavernAlbedos} from '../js/tavern/albedos.js';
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
 assert.match(native,/const albedos = await prepareTavernAlbedos\(low\);\s*if \(!keepTavernAlbedos\(albedos,stillNeeded\)\) return null;\s*const pub = createPub\([^\n]*albedos/);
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

test('late tavern decode on helm or outside radius cannot create hall; next eligible shore tick can retry',()=>{
 const d=read('js/dock/index.js'),n=read('js/tavern/native.js');
 assert.match(d,/function tavernStillNeeded\(\) \{[\s\S]*?!tavernAshore\(\)[\s\S]*?125\*125/);
 assert.match(d,/stillNeeded: tavernStillNeeded/);
 assert.match(d,/finally\(\(\) => \{ tavernLoad = null; \}\)/);
 assert.match(n,/if \(!stillNeeded\(\)\) return null;\s*const albedos = await/);
 let count=0,needed=false;
 const decoded=new Map(TAVERN_ALBEDOS.map(k=>[k,{dispose(){count++}}]));
 assert.equal(keepTavernAlbedos(decoded,()=>needed),false);
 assert.equal(count,7);
 needed=true;
 const next=new Map(TAVERN_ALBEDOS.map(k=>[k,{dispose(){count++}}]));
 assert.equal(keepTavernAlbedos(next,()=>needed),true);
 assert.equal(count,7,'eligible shore build retains decoded originals');
});

test('real native tavern entry cancels after asynchronous decode if captain left ashore',async t=>{
 const T=await import('three');
 const {fakeDom}=await import('./helpers/fakeDom.mjs');
 const {doc}=fakeDom();doc.addEventListener=()=>{};doc.removeEventListener=()=>{};
 globalThis.localStorage={getItem:()=>null,setItem(){}};
 const {createNativeTavern}=await import('../js/tavern/native.js');
 let eligible=true,network=0,reads=0,decoded=0,disposed=0,release;
 const gate=new Promise(resolve=>{release=resolve});
 const dims=Object.fromEntries(TAVERN_ALBEDOS.map(k=>[k,tavernAlbedoSize(k,true)]));
 t.mock.method(globalThis,'fetch',async url=>{
  network++;
  const k=String(url).match(/([^/]+)-low\.webp$/)[1];
  return {ok:true,blob:async()=>({kind:k})};
 });
 t.mock.method(URL,'createObjectURL',b=>'blob:'+b.kind);
 t.mock.method(URL,'revokeObjectURL',()=>{});
 t.mock.method(T.Texture.prototype,'dispose',()=>{disposed++});
 globalThis.Image=class{
  set src(url){[this.naturalWidth,this.naturalHeight]=dims[url.slice(5)];}
  decode(){decoded++;return gate}
 };
 const options={walker:{w:{}},world:{get tavernRoot(){reads++;throw Error('late or unexpected hall build');}},low:true,stillNeeded:()=>eligible};
 eligible=false;
 assert.equal(await createNativeTavern(options),null);
 assert.equal(network,0,'not even art requests once player has returned to helm');
 eligible=true;
 const pending=createNativeTavern(options);
 for(let i=0;i<10&&decoded<7;i++)await new Promise(r=>setImmediate(r));
 assert.equal(decoded,7);assert.equal(reads,0);
 eligible=false;release();
 assert.equal(await pending,null);assert.equal(reads,0);assert.equal(disposed,7,'all never-uploaded maps released');
});

test('actual tavern eligibility rejects airborne gangplank departures until true dry landing',()=>{
 const d=read('js/dock/index.js'),start=d.indexOf('  function tavernAshore()'),end=d.indexOf('  function updateTavern(',start);
 assert.ok(start>=0&&end>start);
 const W={active:true,air:false,body:{air:false},swim:false,ride:null,down:false,x:205,z:140};
 const eligibility=new Function('walker','onFoot','deckWalk','shipHull','houses','zip','ladders','battle','ADM','harborOn','world','tavernLocal',
   d.slice(start,end)+';return {tavernAshore,tavernStillNeeded};')({w:W,freeSwim:{active:false}},true,null,null,null,null,null,null,{},()=>true,{tavernRoot:{}},(x,z)=>[z-178,274-x]);
 assert.equal(eligibility.tavernStillNeeded(),true,'dry deck approach within radius');
 for(const [air,bodyAir,swim,expected] of [[true,false,false,false],[false,true,false,false],[true,true,false,false],[false,false,true,false],[false,false,false,true]]){
   W.air=air;W.body.air=bodyAir;W.swim=swim;
   assert.equal(eligibility.tavernAshore(),expected);
   assert.equal(eligibility.tavernStillNeeded(),expected);
 }
 W.air=false;W.body.air=false;W.swim=false;W.ride=()=>{};assert.equal(eligibility.tavernStillNeeded(),false);
 W.ride=null;assert.equal(eligibility.tavernStillNeeded(),true,'once grounded, normal hall can load');
});
