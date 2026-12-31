import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const root='https://example.test';
function mock({portrait=false,wide=true,offline=true}={}){
 const handlers={},reads=[],writes=[],requests=[];
 const ctx=vm.createContext({URL,URLSearchParams,Response:{error:()=>({error:true})},self:{location:new URL(root+'/sw.js'),registration:{scope:root+'/'},navigator:{},addEventListener:(type,fn)=>handlers[type]=fn},caches:{open:async()=>({match:async req=>{const u=req.url||req;reads.push(u);if(portrait&&u.endsWith('montage-poster-portrait.webp'))return {asset:'portrait'};if(wide&&u.endsWith('montage-poster.webp'))return {asset:'wide'};return undefined},put:async req=>writes.push(req.url||req)}),keys:async()=>[]},fetch:async req=>{requests.push(req.url||req);if(offline)throw new Error('offline');return {ok:true,status:200,asset:'network',clone(){return this}}},setTimeout:()=>0});
 vm.runInContext(sw,ctx);
 async function get(path,range=false){let reply;const jobs=[];handlers.fetch({request:{method:'GET',url:root+path,headers:{has:k=>k==='range'&&range},mode:'cors'},respondWith(p){reply=p},waitUntil(p){jobs.push(p)}});const r=await reply;await Promise.all(jobs);return r;}
 return {ctx,get,reads,writes,requests};
}
test('optional portrait and VP9 movie variants bypass the service worker including Range requests',async()=>{
 const h=mock();
 for(const f of ['flyover-hd-v1427.mp4','flyover-wide-v1427.mp4','flyover-portrait-v1427.mp4','flyover-lite-v1427.mp4','flyover-hd-v1424.mp4','flyover-wide-v1424.mp4','flyover-portrait-v1424.mp4','flyover-lite-v1424.mp4','flyover-hd-v1418.mp4','flyover-wide-v1418.mp4','flyover-portrait-v1418.mp4','flyover-lite-v1418.mp4','montage-hd-portrait.mp4','montage-hd-compact.mp4','montage-hd-wide.mp4','montage-sharp-portrait.mp4','montage-sharp-compact.mp4','montage-sharp-wide.mp4','montage-portrait.mp4','montage-wide.webm','montage-wide.mp4','montage-compact.mp4','montage-compact.webm'])for(const range of [false,true])assert.equal(await h.get('/assets/passage/'+f,range),undefined);
 assert.deepEqual(h.requests,[]);assert.deepEqual(h.writes,[]);assert.deepEqual(h.reads,[]);
 const shell=vm.runInContext('SHELL',h.ctx),assets=vm.runInContext('ASSETS',h.ctx);
 assert.ok(assets.includes('./assets/passage/montage-poster-portrait.webp'));
 assert.ok(![...shell,...assets].some(s=>/\/passage\/(?:montage|flyover)-.*\.(mp4|webm)$/.test(s)));
});
test('portrait offline miss uses cached landscape still, never HTML; cached portrait wins',async()=>{
 const hit=mock({portrait:true});assert.deepEqual(await hit.get('/assets/passage/montage-poster-portrait.webp'),{asset:'portrait'});assert.equal(hit.requests.length,0);
 const miss=mock();assert.deepEqual(await miss.get('/assets/passage/montage-poster-portrait.webp'),{asset:'wide'});assert.equal(miss.requests.length,1);
 const empty=mock({wide:false});assert.deepEqual(await empty.get('/assets/passage/montage-poster-portrait.webp'),{error:true});
 const unrelated=mock();assert.deepEqual(await unrelated.get('/assets/passage/a.webp'),{error:true});
});
