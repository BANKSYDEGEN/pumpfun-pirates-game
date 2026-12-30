import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {webcrypto,createHash} from 'node:crypto';
const root=new URL('../',import.meta.url),source=readFileSync(new URL('sw.js',root),'utf8');
const base='https://game.test/',u=req=>new URL(req.url||req,base).href;
function fixture({badPack=false,badDirect=false,failOnRequest=null}={}){
 const handlers={},cachesMap=new Map(),network=[],deleted=[],skip=[],messages=[];
 const self={location:new URL(base+'sw.js?m=1'),registration:{scope:base,waiting:{}},navigator:{userAgent:'iPhone'},clients:{claim:async()=>{},matchAll:async()=>[]},skipWaiting:async()=>skip.push(1),addEventListener:(k,h)=>handlers[k]=h};
 const caches={async open(n){if(!cachesMap.has(n)){const m=new Map();cachesMap.set(n,{m,async match(x){return m.get(u(x))?.clone()},async put(x,r){m.set(u(x),r)},async keys(){return [...m.keys()].map(url=>({url}))},async add(x){const r=await ctx.fetch(x);if(!r.ok)throw Error('missing');await this.put(x,r)}})}return cachesMap.get(n)},async keys(){return [...cachesMap.keys()]},async delete(n){deleted.push(n);return cachesMap.delete(n)}};
 const ctx=vm.createContext({URL,Response,TextEncoder,Uint8Array,crypto:webcrypto,self,caches,async fetch(req){const p=new URL(u(req)).pathname.slice(1);network.push(p);if(p===failOnRequest)throw Error('offline');
  if(badPack&&p.startsWith('release-packs/'))return new Response('{"./js/main.js":"stale code"}',{headers:{'Content-Type':'application/json'}});
  if(badDirect&&p==='js/main.js')return new Response('bad code');
  try{return new Response(readFileSync(new URL(p,root)))}catch{return new Response('',{status:404})}}});
 vm.runInContext(source,ctx);
 const manifest=vm.runInContext('RELEASE_INTEGRITY',ctx),version=vm.runInContext('VERSION',ctx);
 async function life(k){let p;handlers[k]({waitUntil(x){p=x}});await p;}
 async function msg(type,path,others=[]){
  const from={id:'tab',type:'window',url:base+path};self.clients.matchAll=async()=>[from,...others.map((v,i)=>({id:'other'+i,type:'window',url:base+v}))];
  let pending;handlers.message({data:{type,deadline:Date.now()+5000},source:from,ports:[{postMessage:x=>messages.push(x)}],waitUntil:x=>pending=x});await pending;return messages.at(-1);
 }
 return {network,deleted,skip,manifest,version,caches,life,msg};
}
test('fresh phone install uses 16 code packs instead of hundreds of requests, verifies every exact shell entry',async()=>{
 const f=fixture();await f.life('install');
 assert.equal(f.network.filter(p=>p.startsWith('release-packs/')).length,16);
 assert.equal(f.network.filter(p=>/^(js|css)\//.test(p)).length,0);
 assert.ok(f.network.length<100, String(f.network.length));
 const c=await f.caches.open(f.version);for(const [path,hash] of Object.entries(f.manifest.files)){
  const r=await c.match(path);assert.ok(r?.ok,path);assert.equal(createHash('sha256').update(Buffer.from(await r.arrayBuffer())).digest('hex'),hash,path);
 }
 assert.ok((await c.match('./js/main.js')).headers.get('Content-Type').startsWith('text/javascript'));
 assert.ok((await c.match('./css/style.css')).headers.get('Content-Type').startsWith('text/css'));
 assert.deepEqual(f.deleted,[]);assert.deepEqual(f.skip,[]);
});
test('updating from stale v1319 reuses exact matching source, never stale bytes, and does not retire old cache during install',async()=>{
 const f=fixture(),old=await f.caches.open('pfp-v1319');
 for(const path of Object.keys(f.manifest.files).slice(0,640))await old.put(path,new Response(readFileSync(new URL(path,root))));
 await old.put('./js/main.js',new Response('old build'));await f.life('install');
 assert.deepEqual(f.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'old build');
 assert.ok(f.network.length<100,f.network.length);assert.equal(await (await (await f.caches.open(f.version)).match('./js/main.js')).text(),readFileSync(new URL('js/main.js',root),'utf8'));
 await f.life('activate');assert.ok(f.deleted.includes('pfp-v1319'));
});
test('bad pack falls back to individual files; wrong direct bytes reject, keep old cache and retry safely',async()=>{
 const f=fixture({badPack:true,badDirect:true});const old=await f.caches.open('pfp-v1319');await old.put('./js/main.js',new Response('old build'));
 await assert.rejects(f.life('install'),/shell integrity mismatch .\/js\/main.js/);
 assert.deepEqual(f.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'old build');
});
test('recovery activation is restricted to sole explicit update page, cannot skip other windows',async()=>{
 const f=fixture();const msg=await f.msg('PFP_RELEASE_STATUS','update.html?nocache=1');assert.equal(msg.version,f.version.slice(4));
 const denied=await f.msg('PFP_RECOVERY_UPDATE','update.html?nocache=1',['?active=1']);assert.equal(denied.reason,'other_windows');assert.equal(f.skip.length,0);
 await f.msg('PFP_RECOVERY_UPDATE','index.html');assert.equal(f.skip.length,0);
 const yes=await f.msg('PFP_RECOVERY_UPDATE','update.html?nocache=1');assert.equal(yes.ok,true);assert.equal(f.skip.length,1);
});
