import test from 'node:test';
import assert from 'node:assert/strict';
import {makeUsaFeed,usaPoolPrice,USA_DETAIL_MS} from '../js/usa250/feed.js';
import {USA250} from '../js/usa250/data.js';
import {drawWallPanel} from '../js/pumpfun/wallboards.js';
const CA=USA250.ca,POOL='411CyzHx2Eo6doRmXKxWhnUekUqNF4ETKDCiJECuev8L';
const SOL='So11111111111111111111111111111111111111112';
const row=(base=CA,address=POOL,reserve='24762',price='.00013793')=>({attributes:{address,base_token_price_usd:price,market_cap_usd:null,fdv_usd:'137928',reserve_in_usd:reserve,volume_usd:{h24:'68.75'},price_change_percentage:{h24:'0'}},relationships:{base_token:{data:{id:'solana_'+base}},quote_token:{data:{id:'solana_'+SOL}}}});
const res=j=>({ok:true,json:async()=>j});
const prices={data:[row(SOL,SOL,'999999','25'),row(CA,SOL,'0','.05'),row()]};
const chart={meta:{base:{address:CA}},data:{attributes:{ohlcv_list:[[2000,0,0,0,.00013793,3],[1000,0,0,0,.0001323,0]]}}};
test('fallback selects verified base mint, positive liquid pool, not larger unrelated token',()=>{
 const p=usaPoolPrice(prices);assert.equal(p.pair.pairAddress,POOL);assert.equal(p.price,.00013793);assert.equal(p.cap,null);assert.equal(p.fdv,137928);assert.equal(p.liquidity,24762);assert.equal(p.volume,68.75);
 assert.equal(usaPoolPrice({data:[row(SOL),row(CA,SOL,'0')]}),null);
});
test('Dex 200 empty -> GT exact pool -> real 24-hour base token chart with empty intervals, on proximity only',async()=>{
 let n=10000000;const hits=[];const f=makeUsaFeed({clock:()=>n,storage:null,fetcher:async u=>{hits.push(u); if(u.includes('dexscreener'))return res({pairs:null});if(u.includes('/tokens/'+CA+'/pools'))return res(prices);if(u.endsWith('/info'))return res({data:{attributes:{holders:{count:1972}}}});return res(chart);}});
 await f.tick(false);assert.equal(hits.length,0);await f.tick(true);assert.equal(hits.length,4);assert.ok(hits[3].includes('/pools/'+POOL+'/ohlcv/hour?aggregate=1&limit=24&currency=usd&include_empty_intervals=true&token=base'));
 assert.equal(f.state.prices.USA250.source,'geckoterminal');assert.equal(f.state.details.USA250.holders,1972);assert.deepEqual(f.state.details.USA250.chart,[[1000,.0001323],[2000,.00013793]]);assert.equal(f.state.details.USA250.chartStale,false);assert.equal(f.state.status.prices,'GeckoTerminal · 60s snapshots');
});
test('wrong chart mint or provider outage does not invent a chart; last valid points labelled stale',async()=>{
 let n=10000000,wrong=false;const f=makeUsaFeed({clock:()=>n,storage:null,fetcher:async u=>{if(u.includes('dexscreener'))return res({pairs:[]});if(u.includes('/tokens/'+CA+'/pools'))return res(prices);if(u.endsWith('/info'))return res({data:{attributes:{holders:{count:11}}}});return res(wrong?{...chart,meta:{base:{address:SOL}}}:chart);}});
 await f.tick(true);const before=f.state.details.USA250.chart,at=f.state.details.USA250.chartAt;
 wrong=true;n+=USA_DETAIL_MS;await f.tick(true);assert.deepEqual(f.state.details.USA250.chart,before);assert.equal(f.state.details.USA250.chartAt,at);assert.equal(f.state.details.USA250.chartStale,true);
});
test('FDV never presented as MC; old chart marked on desktop and compact; HQ unaffected',()=>{
 const texts=[];const ctx=new Proxy({measureText(t){return{width:String(t).length*8}},fillText(t){texts.push(String(t))},createLinearGradient(){return {addColorStop(){}}},createRadialGradient(){return{addColorStop(){}}}},{get(o,k){return k in o?o[k]:(()=>{})}});
 const cv={width:640,height:512,getContext:()=>ctx};const state={prices:{USA250:usaPoolPrice(prices)},details:{USA250:{chart:[[1000,.001],[2000,.002]],chartStale:true}},status:{prices:'GeckoTerminal · 60s snapshots'},updated:{prices:20}};
 const board={slot:'usa250',key:'prices',icon:'ours',title:'$USA250',ours:['USA250'],token:USA250,noTrades:true};
 for(const compact of [false,true]){texts.length=0;drawWallPanel(cv,board,state,100,compact);assert.ok(texts.includes('FDV'));assert.ok(!texts.includes('MC'));assert.ok(texts.includes('LAST GOOD CHART'));}
});
