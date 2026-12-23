import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../js/pvpSave.js',import.meta.url),'utf8');
const deferred=()=>{let resolve,reject;const p=new Promise((a,b)=>{resolve=a;reject=b});return {p,resolve,reject}};
function score(){
 let t=0;const gets=[],calls=[];const api=(action,body)=>{calls.push([action,body]);return Promise.resolve({rows:[{period:body.period}]});};
 const fetch=(url,options)=>{const d=deferred();gets.push({url,options,...d});return d.p};
 const body=src.slice(src.indexOf('const topCache = new Map();'),src.indexOf('// [v72] rename:')).replace(/export /g,'');
 const f=new Function('api','fetch','Date','PVP_FN_URL','SCOREFEED_URL',body+';return {fetchScorefeed,clearScorefeedCache,fetchKillsTop,clearKillsTopCache}');
 return {gets,calls,at:ms=>t=ms,...f(api,fetch,{now:()=>t},'pvp','score')};
}
const response=(data,status=200,etag='"old"')=>({ok:status===200,status,json:async()=>data,headers:{get:k=>k==='ETag'?etag:null}});
test('same public feed shares one in-flight GET across real distinct board callers; existing TTL and ETag retained',async()=>{
 const q=score(),a=q.fetchScorefeed(),b=q.fetchKillsTop('day'),c=q.fetchKillsTop('month');
 assert.equal(q.gets.length,1);assert.deepEqual(q.gets[0].options,{headers:{},cache:'default'});
 const f={ok:true,waves:{all:[{score:5}]},koth:{day:[{score:9}],month:[{score:7}]}};
 q.gets[0].resolve(response(f));assert.deepEqual(await a,f);assert.deepEqual(await b,f.koth.day);assert.deepEqual(await c,f.koth.month);
 q.at(29999);assert.deepEqual(await q.fetchScorefeed(),f);assert.equal(q.gets.length,1);
 q.at(30000);const p=q.fetchScorefeed();assert.equal(q.gets[1].options.headers['If-None-Match'],'"old"');
 q.gets[1].resolve(response(null,304));assert.deepEqual(await p,f);q.at(59999);assert.deepEqual(await q.fetchScorefeed(),f);
});
test('clear disconnects in-flight generations and late old request cannot overwrite fresh public feed or top cache',async()=>{
 const q=score(),old=q.fetchKillsTop('all');q.clearKillsTopCache();const fresh=q.fetchKillsTop('all');
 assert.equal(q.gets.length,2);const newest={ok:true,koth:{all:[{name:'new'}]}};
 q.gets[1].resolve(response(newest));assert.deepEqual(await fresh,newest.koth.all);
 q.gets[0].resolve(response({ok:true,koth:{all:[{name:'old'}]}}));await old;
 assert.deepEqual(await q.fetchScorefeed('all'),newest);assert.deepEqual(await q.fetchKillsTop('all'),newest.koth.all);assert.equal(q.gets.length,2);
});
test('failed public reads still fall back by requested period and next attempt recovers',async()=>{
 const q=score(),a=q.fetchKillsTop('day'),b=q.fetchKillsTop('month');assert.equal(q.gets.length,1);
 q.gets[0].resolve(response(null,503));assert.deepEqual(await a,[{period:'day'}]);assert.deepEqual(await b,[{period:'month'}]);
 assert.deepEqual(q.calls,[['top',{period:'day'}],['top',{period:'month'}]]);
 const p=q.fetchScorefeed();q.gets[1].reject(new Error('offline'));await assert.rejects(p,/offline/);
 const next=q.fetchScorefeed();q.gets[2].resolve(response({ok:true,waves:{all:[]}}));assert.deepEqual(await next,{ok:true,waves:{all:[]}});
});
function progress(){
 let t=0,owner={dk:'device-a'},name='Pirate A';const requests=[];
 const api=(action,body)=>{const d=deferred();requests.push({action,body,...d});return d.p};
 const body=src.slice(src.indexOf('const progressReads = new Map();'),src.indexOf('// [inventory] migration 036:')).replace(/export /g,'');
 const f=new Function('api','PVP_FN_URL','session','ls','DK_KEY','SESSION_KEY','addEventListener','dispatchEvent','performance','serverCollectionScope','equipIdentity','clearCollectionAccount','clearAuraProof',body+';return {readPlayerProgress,invalidateProgress,signalProgressRefresh,signalProgressIdentityChange}');
 const q=f(api,'pvp',()=>owner.token?owner:null,{get:k=>k==='dk'?owner.dk:k==='pfp_name'?name:null},'dk','sess',()=>{},()=>{},{now:()=>t},null,()=>null,()=>{},()=>{});
 return {...q,requests,at:ms=>t=ms,owner:next=>owner=next,name:next=>name=next};
}
const level=(n=4)=>({ok:true,enabled:true,level:n,cycleXp:530,lifetimeXp:530,prestige:0,kills:3,deaths:1,kd:3,rank:2,revision:7,board:[{rank:1,name:'Captain',lifetimeXp:1300}]});
test('rich signed response supplies only same account level fields; board retains limit and original expiry',async()=>{
 const q=progress(),a=q.readPlayerProgress({board:true}),b=q.readPlayerProgress(),c=q.readPlayerProgress();
 assert.equal(q.requests.length,1);assert.deepEqual(q.requests[0].body,{dk:'device-a',board:true,limit:50});
 q.at(1000);q.requests[0].resolve(level());assert.deepEqual(await a,level());assert.deepEqual(await b,{...level(),board:[]});assert.deepEqual(await c,{...level(),board:[]});
 q.at(59999);assert.deepEqual(await q.readPlayerProgress(),{...level(),board:[]});assert.equal(q.requests.length,1);
 q.at(60000);const d=q.readPlayerProgress();assert.deepEqual(q.requests[1].body,{dk:'device-a',board:false});q.requests[1].resolve({...level(5),board:[]});assert.equal((await d).level,5);
});
test('board failure never poisons independent level read or causes duplicate fallback',async()=>{
 const q=progress(),a=q.readPlayerProgress({board:true}),b=q.readPlayerProgress(),c=q.readPlayerProgress();
 q.requests[0].reject(new Error('board down'));assert.equal(await a,null);
 await new Promise(r=>setImmediate(r));assert.equal(q.requests.length,2);assert.deepEqual(q.requests[1].body,{dk:'device-a',board:false});
 q.requests[1].resolve({...level(),board:[]});assert.equal((await b).level,4);assert.equal((await c).level,4);
});
test('same source account identity and name required; no sharing across wallet, guest, profile switch or invalidation',async()=>{
 for(const mode of ['wallet','device','profile','name']){
  const q=progress(),a=q.readPlayerProgress({board:true});
  if(mode==='wallet')q.owner({token:'wallet-b'});
  if(mode==='device')q.owner({dk:'device-b'});
  if(mode==='profile')q.signalProgressIdentityChange();
  if(mode==='name')q.name('Pirate B');
  const b=q.readPlayerProgress();assert.equal(q.requests.length,2,mode);
  q.requests[1].resolve({...level(9),board:[]});q.requests[0].resolve(level());
  assert.equal((await b).level,9,mode);assert.equal((await a)?.level??null,mode==='name'?4:null,mode);
 }
 const q=progress(),a=q.readPlayerProgress({board:true}),b=q.readPlayerProgress();q.signalProgressRefresh();q.requests[0].resolve(level());
 assert.equal(await a,null);assert.equal(await b,null);assert.equal(q.requests.length,1,'stale share does not fall through into a new identity');
});
test('level-only cache never pretends to contain the board; name change during pending board falls back',async()=>{
 let q=progress(),a=q.readPlayerProgress();q.requests[0].resolve({...level(),board:[]});await a;
 let b=q.readPlayerProgress({board:true});assert.equal(q.requests.length,2);assert.equal(q.requests[1].body.limit,50);q.requests[1].resolve(level());assert.deepEqual(await b,level());
 q=progress();a=q.readPlayerProgress({board:true});b=q.readPlayerProgress();q.name('new pirate');q.requests[0].resolve(level());await a;
 await new Promise(r=>setImmediate(r));assert.equal(q.requests.length,2);q.requests[1].resolve({...level(6),board:[]});assert.equal((await b).level,6);
});
test('all-time views coalesce on scoped URL, daily stays independent and full is never replaced by a subset',async()=>{
 const q=score(),waves=q.fetchScorefeed('all'),arena=q.fetchKillsTop('all'),daily=q.fetchScorefeed('daily'),full=q.fetchScorefeed();
 assert.equal(q.gets.length,3);assert.deepEqual(q.gets.map(x=>x.url),['score?scope=all','score?scope=daily','score']);
 const a={ok:true,waves:{all:[{score:100}]},koth:{all:[{kills:4}]}},d={ok:true,daily:{seed:'2026-12-23',rows:[]}},f={...a,...d,waves:{...a.waves,month:[],day:[]},koth:{...a.koth,month:[],day:[]}};
 q.gets[0].resolve(response(a));q.gets[1].resolve(response(d));q.gets[2].resolve(response(f));
 assert.deepEqual(await waves,a);assert.deepEqual(await arena,a.koth.all);assert.deepEqual(await daily,d);assert.deepEqual(await full,f);
 assert.deepEqual(await q.fetchScorefeed(),f);assert.equal(q.gets.length,3);
});
test('narrow callers share a fresh/in-flight full response, but a failed full does not poison narrower scope',async()=>{
 let q=score(),full=q.fetchScorefeed(),all=q.fetchScorefeed('all'),daily=q.fetchScorefeed('daily');
 assert.equal(q.gets.length,1);const f={ok:true,waves:{all:[],month:[],day:[]},koth:{all:[],month:[],day:[]},daily:{seed:'x',rows:[]}};
 q.gets[0].resolve(response(f));assert.deepEqual(await full,f);assert.deepEqual(await all,f);assert.deepEqual(await daily,f);
 assert.deepEqual(await q.fetchScorefeed('daily'),f);assert.equal(q.gets.length,1);
 q=score();full=q.fetchScorefeed();all=q.fetchScorefeed('all');q.gets[0].resolve(response(null,503));assert.equal(await full,null);
 await new Promise(r=>setImmediate(r));assert.equal(q.gets.length,2);assert.equal(q.gets[1].url,'score?scope=all');q.gets[1].resolve(response(f));assert.deepEqual(await all,f);
});
test('scoped conditional ETags remain isolated and invalidation cannot repopulate from old deferred scope',async()=>{
 const q=score(),old=q.fetchScorefeed('daily');q.clearScorefeedCache();const fresh=q.fetchScorefeed('daily');
 q.gets[1].resolve(response({ok:true,daily:{seed:'new',rows:[]}},200,'"daily-new"'));q.gets[0].resolve(response({ok:true,daily:{seed:'old',rows:[]}},200,'"daily-old"'));
 await fresh;await old;q.at(30000);const a=q.fetchScorefeed('all'),d=q.fetchScorefeed('daily');
 assert.equal(q.gets[2].options.headers['If-None-Match'],undefined);assert.equal(q.gets[3].options.headers['If-None-Match'],'"daily-new"');
 q.gets[2].resolve(response({ok:true,waves:{all:[]}},200,'"all"'));q.gets[3].resolve(response(null,304));assert.equal((await d).daily.seed,'new');assert.ok((await a).waves);
});
