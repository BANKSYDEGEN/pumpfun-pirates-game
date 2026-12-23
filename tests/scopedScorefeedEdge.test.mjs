// Exercise the actual TypeScript Edge handler with synthetic database rows.
// Node's native Request/Response/compression; Deno.serve and env are shims.
import test from 'node:test';
import assert from 'node:assert/strict';
let seq=0;
const rows=Array.from({length:90},(_,i)=>({wallet:'wallet-'+i,name:'Captain '+i,score:10000-i,wave:i%9,sunk:i%7,created_at:'2026-12-23T00:00:00Z'}));
const kills=Array.from({length:50},(_,i)=>({name:'K'+i,kills:200-i,deaths:i}));
const counts=[];
const nativeFetch=globalThis.fetch,nativeDeno=globalThis.Deno,nativeNow=Date.now;
let failRanges=false;
function fixture(url,opts){
 const u=new URL(url);assert.equal(u.origin,'http://127.0.0.1:9999');assert.equal(opts.headers.apikey,'synthetic-local-service');
 const path=u.pathname;
 const period=path.endsWith('pvp_kills_top')?JSON.parse(opts.body).p_period:null;
 counts.push({path,period});
 if(path.endsWith('/scores')&&failRanges)return Promise.resolve(new Response('{}',{status:503}));
 return Promise.resolve(Response.json(period?kills.map(r=>({...r,period})):rows));
}
async function handler(){
 let handle;
 globalThis.Deno={env:{get:k=>k==='SUPABASE_URL'?'http://127.0.0.1:9999':'synthetic-local-service'},serve:h=>{handle=h;}};
 await import(new URL('../supabase/functions/scorefeed/index.ts?fresh='+(++seq),import.meta.url));
 return (scope='',opts={})=>handle(new Request('http://edge.example/scorefeed'+(scope?'?scope='+scope:''),opts));
}
const origin={'Origin':'https://game.pumpfunpirates.com'};
const get=async r=>{assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'public, max-age=30');return r.json()};
test('scoped actual Edge handler preserves default contract, coalesces 14 clients, validates cache/failure/daily rollover',async()=>{
 globalThis.fetch=fixture;let now=Date.UTC(2026,11,23,0,15);Date.now=()=>now;
 try{
  let h=await handler();counts.length=0;
  const rr=await Promise.all(Array.from({length:14},()=>h('all',{headers:origin})));assert.equal(counts.length,2);assert.deepEqual(counts.filter(x=>x.period).map(x=>x.period),['all']);
  const etag=rr[0].headers.get('ETag');const a=await get(rr[0]);assert.equal(a.waves.all.length,90);assert.equal(a.koth.all.length,50);assert.equal(a.daily,undefined);assert.equal(a.waves.day,undefined);
  for(const r of rr.slice(1))assert.deepEqual(await get(r),a);
  assert.equal(rr[1].headers.get('Access-Control-Expose-Headers'),'ETag');const pre=await h('all',{method:'OPTIONS',headers:origin});assert.equal(pre.status,204);assert.match(pre.headers.get('Access-Control-Allow-Headers'),/If-None-Match/i);
  const cond=await h('all',{headers:{...origin,'If-None-Match':etag}});assert.equal(cond.status,304);assert.equal(counts.length,2);
  const zipped=await h('all',{headers:{...origin,'Accept-Encoding':'gzip'}});assert.equal(zipped.headers.get('Content-Encoding'),'gzip');assert.deepEqual(JSON.parse(await new Response(zipped.body.pipeThrough(new DecompressionStream('gzip'))).text()),a);
  now+=1000;const d=await get(await h('daily',{headers:origin}));assert.equal(counts.length,3);assert.equal(d.daily.seed,'2026-12-23');assert.equal(d.waves,undefined);assert.equal(d.koth,undefined);
  const f=await get(await h('',{headers:origin}));assert.equal(counts.length,7);
  assert.deepEqual(f.waves.all,a.waves.all);assert.deepEqual(f.koth.all,a.koth.all);assert.deepEqual(f.daily,d.daily);
  assert.deepEqual(Object.keys(f.waves),['all','month','day']);assert.deepEqual(Object.keys(f.koth),['all','month','day']);
  assert.deepEqual(await get(await h('arbitrary',{headers:origin})),f);assert.equal(counts.length,7);
  assert.ok(JSON.stringify(a).length<JSON.stringify(f).length);assert.ok(JSON.stringify(d).length<JSON.stringify(f).length);
  now+=14000;await get(await h('all'));assert.equal(counts.length,9,'all slice expires at its own 15s even after full read');
  // 14 fresh mixed old+new clients share at most seven DB calls.
  h=await handler();counts.length=0;await Promise.all(Array.from({length:14},(_,i)=>h(['','all','daily'][i%3])));assert.equal(counts.length,7);
  // Fresh daily-only deployment never touches KOTH or Storm endpoints.
  h=await handler();counts.length=0;await Promise.all(Array.from({length:14},()=>h('daily')));assert.equal(counts.length,1);assert.ok(counts[0].path.endsWith('/leaderboard_daily'));
  now=Date.UTC(2026,11,24,0,0);const roll=await get(await h('daily'));assert.equal(roll.daily.seed,'2026-12-24');assert.equal(counts.length,2);
  // Full failure does not poison the two scoped feeds; normal next call recovers.
  h=await handler();counts.length=0;failRanges=true;const failed=await h('');assert.equal(failed.status,503);assert.equal(failed.headers.get('Cache-Control'),'no-store');
  const good=await get(await h('all'));assert.equal(good.waves.all.length,90);assert.equal((await get(await h('daily'))).daily.rows.length,90);
  failRanges=false;assert.equal((await get(await h(''))).koth.day.length,50);
  const disallowed=await h('all',{headers:{Origin:'https://other.example'}});assert.equal(disallowed.headers.get('Access-Control-Allow-Origin'),null);assert.equal((await h('all',{method:'POST'})).status,405);
 }finally{globalThis.fetch=nativeFetch;globalThis.Deno=nativeDeno;Date.now=nativeNow;failRanges=false;}
});
