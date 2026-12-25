import test from 'node:test';
import assert from 'node:assert/strict';
import {makeMarketFeed,CACHE_KEY,GT_COOLDOWN_KEY,GT_COOLDOWN_MS,GT_COOLDOWN_MAX_MS,DISCOVERY_MS,SHARED_MS,WATCH_TOKENS} from '../js/pumpfun/market.js';

const GT = u=>u.includes('api.geckoterminal.com/');
const mint=WATCH_TOKENS[0].ca,mint2=WATCH_TOKENS[1].ca;
const store=()=>{const m=new Map();return {m,getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
const response=(value,status=200,headers={})=>({ok:status===200,status,json:async()=>value,headers:{get:k=>headers[k]??null}});
const idle=()=>({data:[],included:[]});
const old=globalThis.fetch;
// The production module also has an independent lazy DexPaid reader; keep
// every network path isolated, including this intentionally untested source.
globalThis.fetch=async()=>response([]);
test.after(()=>{globalThis.fetch=old;});
const pool=(m,when,volume='5',dex='pumpswap')=>({data:[{attributes:{name:'T / SOL',pool_created_at:new Date(when).toISOString(),volume_usd:{h24:volume}},relationships:{base_token:{data:{id:'t'}},dex:{data:{id:dex}}}}],included:[{id:'t',attributes:{address:m,symbol:'TOK',name:'Token'}}]});
const body=u=>u.includes('/latest/dex/tokens/')?{pairs:WATCH_TOKENS.map(t=>({chainId:'solana',baseToken:{address:t.ca,symbol:t.sym},priceUsd:'0.02'}))}:u.includes('token-boosts')?[]:idle();
const cooldown=s=>JSON.parse(s.getItem(GT_COOLDOWN_KEY));
const tick=(f)=>Promise.all(Array.from({length:9},()=>f.tick(true,true,false)));

test('one 429/CORS-like failure ends every pending GT request; persistent bounded exponential cooldown and healthy recovery',async()=>{
 let now=1000000,fail='http',calls=[];
 const storage=store(),fetcher=async u=>{calls.push(u);if(GT(u)&&fail){if(fail==='cors')throw new TypeError('Failed to fetch');return response(null,429);}return response(body(u));};
 for(const [i,want] of [60000,120000,240000,GT_COOLDOWN_MAX_MS,GT_COOLDOWN_MAX_MS].entries()){
  const f=makeMarketFeed({storage,clock:()=>now,fetcher,gtGapMs:1});calls=[];fail=i%2?'cors':'http';
  await tick(f);
  assert.equal(calls.filter(GT).length,1,'one provider hit for nine callers at strike '+i);
  assert.ok(calls.some(u=>u.includes('dexscreener.com/latest/dex/tokens/')),'independent price feed remains available');
  assert.equal(f.state.prices.SUNK.price,.02);
  const c=cooldown(storage);assert.equal(c.until,now+want);assert.equal(c.strikes,Math.min(4,i+1));
  const blocked=makeMarketFeed({storage,clock:()=>now,fetcher,gtGapMs:1});calls=[];now=c.until-1;
  await tick(blocked);assert.equal(calls.filter(GT).length,0,'reload respects same-origin persisted deadline');
  await blocked.tick(false);await f.tick(false);now=c.until;
 }
 fail=null;now+=DISCOVERY_MS;calls=[];
 const f=makeMarketFeed({storage,clock:()=>now,fetcher,gtGapMs:1});await tick(f);
 assert.ok(calls.filter(GT).length>=3);assert.equal(calls.filter(u=>u.includes('/new_pools?')).length,1);
 assert.equal(storage.getItem(GT_COOLDOWN_KEY),null,'only a successful quiet period resets the strike');
 assert.doesNotMatch(f.state.status.bonding,/offline/i);await f.tick(false);
});

test('readable Retry-After overrides generated delay and long server request is respected',async()=>{
 for(const retry of [600000,721000]){
 const storage=store();let now=1000000,calls=[];
 const f=makeMarketFeed({storage,clock:()=>now,gtGapMs:1,fetcher:async u=>{calls.push(u);return GT(u)?response(null,429,{'Retry-After':retry===600000?'600':new Date(now+retry).toUTCString()}):response(body(u));}});
 await tick(f);assert.equal(calls.filter(GT).length,1);assert.equal(cooldown(storage).until,now+retry);
 now+=DISCOVERY_MS;calls=[];await tick(f);assert.equal(calls.filter(GT).length,0);await f.tick(false);
 }
});

test('new_pools page 2 CORS failure preserves exact migration last-good rows/timestamp; recovery after cooldown updates real source',async()=>{
 let now=2000000,mode='partial',calls=[];
 const storage=store(),t0=now-120000,original={mint,symbol:'OLD',createdAt:t0,venue:'pumpswap',volume:123};
 storage.setItem(CACHE_KEY,JSON.stringify({migrated:[original],updated:{migrated:t0}}));
 const fetcher=async u=>{calls.push(u);if(u.includes('/new_pools?')){
  if(u.endsWith('page=1'))return response(pool(mint2,now-1000));
  if(mode==='partial')throw new TypeError('CORS');
  return response(idle());
 }return response(body(u));};
 const f=makeMarketFeed({storage,clock:()=>now,gtGapMs:1,fetcher});
 await tick(f);
 assert.deepEqual(f.state.migrated,[original]);assert.equal(f.state.updated.migrated,t0);
 assert.match(f.state.status.migrated,/last good snapshot/i);
 assert.equal(calls.filter(u=>u.includes('/new_pools?')).length,2);
 const failureIndex=calls.findIndex(u=>u.includes('/new_pools?')&&u.endsWith('page=2'));
 assert.equal(calls.slice(failureIndex+1).filter(GT).length,0,'nothing after first provider failure');
 const saved=JSON.parse(storage.getItem(CACHE_KEY));assert.equal(saved.updated.migrated,t0);assert.deepEqual(saved.migrated,[original]);
 now+=DISCOVERY_MS;mode='healthy';calls=[];await tick(f);
 assert.equal(f.state.updated.migrated,now);assert.equal(f.state.migrated[0].mint,mint2);assert.equal(f.state.migrated[1].mint,mint);
 assert.doesNotMatch(f.state.status.migrated,/failed/i);await f.tick(false);
});

test('curve success cannot overwrite good full volume rows when PumpSwap is rate-limited',async()=>{
 let now=3000000,calls=[];
 const storage=store(),t0=now-120000,original={mint,symbol:'FULL-VOLUME',volume:123};
 storage.setItem(CACHE_KEY,JSON.stringify({volume:[original],updated:{volume:t0}}));
 const f=makeMarketFeed({storage,clock:()=>now,gtGapMs:1,fetcher:async u=>{
 calls.push(u);if(u.includes('/dexes/pumpswap/'))return response(null,429);
 return response(body(u));}});
 await tick(f);assert.deepEqual(f.state.volume,[original]);assert.equal(f.state.updated.volume,t0);
 assert.match(f.state.status.volume,/last good snapshot/i);assert.equal(calls.filter(GT).length,2);
 assert.equal(f.state.updated.bonding,now);await f.tick(false);
});

test('ETag and 304 are scoped to the shared resource, and no third-party request gets its validator',async()=>{
 let now=4000000,cacheReads=0,calls=[];const cacheURL='https://cache.example/boardfeed';
 const fetcher=async(u,opt)=>{calls.push([u,opt]);if(u===cacheURL){cacheReads++;
  if(cacheReads===2)return response(null,304);
  return response({ok:true,state:{updated:{},prices:{},details:{}}},200,{'ETag':'"shared"'});}
  return response(body(u),200,{'ETag':'"other"'});
 };
 const f=makeMarketFeed({storage:null,clock:()=>now,cacheURL,fetcher,gtGapMs:1});
 await tick(f);assert.ok(calls.some(([u])=>GT(u)));
 now+=SHARED_MS;await tick(f);
 assert.equal(cacheReads,2);
 assert.deepEqual(calls.filter(([u])=>u===cacheURL).map(([,o])=>o.headers['If-None-Match']),[undefined,'"shared"']);
 for(const [u,opt] of calls.filter(([u])=>u!==cacheURL))assert.deepEqual(opt.headers,{},u);
 assert.ok(calls.every(([,o])=>o.cache==='default'&&o.credentials==='omit'));
 await f.tick(false);
});

test('leaving HQ aborts and drains pending work; no GT calls after departure',async()=>{
 let calls=[],start;const began=new Promise(r=>start=r);
 const f=makeMarketFeed({storage:null,gtGapMs:1,fetcher:(u,opt)=>{calls.push(u);if(!GT(u))return Promise.resolve(response(body(u)));
 start();return new Promise((_,reject)=>opt.signal.addEventListener('abort',()=>reject(new DOMException('aborted','AbortError')),{once:true}));}});
 const done=tick(f);await began;await f.tick(false);await done;
 assert.equal(calls.filter(GT).length,1);
});
