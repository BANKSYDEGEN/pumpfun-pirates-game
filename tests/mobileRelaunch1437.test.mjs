import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../sw.js',import.meta.url),'utf8'),root='https://game.test/';
const v=source.match(/^const VERSION = 'pfp-(v\d+)'/m)[1];
function worker(indexVersion=v,codeVersion=v){
 let handlers={},fetches=0;
 const self={location:new URL(root+'sw.js'),registration:{scope:root},addEventListener:(k,fn)=>handlers[k]=fn};
 const cache={match:async p=>String(p).includes('buildVersion.js')?new Response("export const BUILD_VERSION = '"+codeVersion+"';"):new Response('<meta name="pfp-build" content="'+indexVersion+'">',{headers:{'content-type':'text/html','cache-control':'max-age=600'}})};
 vm.runInContext(source,vm.createContext({self,URL,URLSearchParams,Response,Headers,caches:{open:async()=>cache},fetch:async()=>{fetches++;throw Error('offline')}}));
 const ready=async()=>{let work,result;handlers.message({data:{type:'PFP_RELEASE_READY'},source:{id:'a',type:'window',url:root+'update.html'},ports:[{postMessage:r=>result=r}],waitUntil:p=>work=p});await work;return result;};
 const get=async(path,mode='navigate')=>{let response;handlers.fetch({request:{method:'GET',url:root+path,mode,headers:new Headers()},respondWith:p=>response=p,waitUntil:()=>{}});return await response;};
 return {ready,get,fetches:()=>fetches};
}
test('active worker only verifies matching pinned HTML and build module',async()=>{
 assert.equal((await worker().ready()).ok,true);
 assert.equal((await worker('v1425').ready()).ok,false);
 assert.equal((await worker(v,'v1425').ready()).ok,false);
});
test('unique relaunch serves pinned no-store HTML; old worker cannot fulfill a newer target',async()=>{
 const w=worker(),r=await w.get('index.html?pfpRelease='+v+'&pfpLaunch=unique');
 assert.equal(r.headers.get('cache-control'),'no-store');assert.match(await r.text(),new RegExp(v));
 const stale=await w.get('index.html?pfpRelease=v999999&pfpLaunch=unique');
 assert.equal(stale.status,302);assert.match(stale.headers.get('location'),/update\.html/);
 assert.match(await (await w.get('index.html','cors')).text(),new RegExp(v));
 assert.equal(w.fetches(),0);
});
test('offline live-version probe never reports cached old worker',async()=>{
 const w=worker(),r=await w.get('sw.js?nocache=1&pfpCheck=unique','cors');assert.equal(r.type,'error');
});
