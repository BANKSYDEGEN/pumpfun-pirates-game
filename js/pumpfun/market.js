import { markRows } from './liveui.js';
import { JOIN_BURST_MS, burstMs } from '../joinBurst.js'; // [scale-burst] first boardfeed jitter
import { makePortal, migrationTicker, rowTicker, tickerMetadata, retainTicker } from './portal.js';
import { BOARD_ROWS } from './boardgrid.js';
// One shared proximity-driven free poller + one free PumpPortal socket per game client.
export const SHARED_CACHE_URL='https://qhandcjwlkmovjzwzqfk.supabase.co/functions/v1/boardfeed';
export const PRICE_MS = 60000, DISCOVERY_MS = 150000; // boards poll every 2.5 min
// [scale-free] boardfeed every 60 s near the HQ (was 30 s). The function still refreshes every 15 s; the response is public
// max-age=75 + ETag so a repeat inside the window is served from the browser cache and does not spend an invocation.
export const SHARED_MS = 60000;
export const WATCH_TOKENS = [
 {sym:'SUNK',ca:'By1Nd4iQ3dwdfS6SSepg5PmMXifghR8skw3p2p6Bpump'},
 {sym:'AHOY',ca:'39eBixffUCh2GqF8sEE9fZ1rqoeP2HxNsstN5X5ppump'}];
const DEX='https://api.dexscreener.com';
const finite=(v)=>v!==null && v!=='' && Number.isFinite(+v) ? +v : null;
export const safeMint=v=>typeof v==='string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v);
export const safeImg=v=>typeof v==='string'&&v.length<=400&&/^https:\/\/[a-z0-9.-]+\/[^\s"'<>]*$/i.test(v)?v:null; // board logos only; logos.js re-checks the host
export const safeText=v=>String(v??'').replace(/[\x00-\x1f\x7f]/g,' ').slice(0,48);
export function selectPair(pairs,ca) {return (Array.isArray(pairs)?pairs:[]).filter(p=>p.chainId==='solana'&&p.baseToken?.address===ca&&finite(p.priceUsd)>0).sort((a,b)=>(finite(b.liquidity?.usd)||0)-(finite(a.liquidity?.usd)||0))[0]||null;}
export function pairRow(p) {return {mint:p.baseToken.address,...tickerMetadata(p.baseToken.symbol,p.baseToken.address),name:safeText(p.baseToken.name),price:finite(p.priceUsd),cap:finite(p.marketCap),fdv:finite(p.fdv),change:finite(p.priceChange?.h24),volume:finite(p.volume?.h24),liquidity:finite(p.liquidity?.usd),imageUrl:safeImg(p.info?.imageUrl)};}
// GeckoTerminal's free API allows ~30 calls/min PER IP; the v491-v493 boards fired 8 at once every 120 s and phones behind a shared IP got 429s,
// which left boards on "Feed offline" (BANKSY t2276u "most of the boards are offline"). Every GT read now goes through ONE queue:
// <= 1 call / 2.5 s, most important lists first, shared-provider cooldown on 429/CORS failures. Last good rows are kept in memory + localStorage and shown
// with "updated Xm ago"; "Feed offline" only appears when a board has never had data.
export const GT_GAP_MS = 2500, CACHE_KEY = 'pfp_hq_feed_v1', CACHE_MAX_AGE = 12 * 3600000;
export const GT_COOLDOWN_KEY = 'pfp_gt_cooldown_v1', GT_COOLDOWN_MS=60000, GT_COOLDOWN_MAX_MS=300000;
const retryAfterMs=(value,now)=>{if(typeof value!=='string'||!value.trim())return 0;
 const n=/^\d+(?:\.\d+)?$/.test(value.trim())?Number(value)*1000:Date.parse(value)-now;
 return Number.isFinite(n)&&n>0&&Number.isSafeInteger(Math.ceil(now+n))?Math.ceil(n):0;};
const GT = 'https://api.geckoterminal.com/';
const BOARD_KEYS = ['trending','callouts','bonding','dexpaid','migrated','volume'];
const defaultStorage = () => { try { return globalThis.localStorage || null; } catch { return null; } };
export function makeMarketFeed({fetcher=(...a)=>fetch(...a),clock=()=>Date.now(),storage=defaultStorage(),gtGapMs=GT_GAP_MS,sleep=ms=>new Promise(r=>setTimeout(r,ms)),portalSocket,cacheURL=null,burst=0,rnd=Math.random}={}) {
 const state={prices:{},newtokens:[],trending:[],callouts:[],bonding:[],dexpaid:[],migrated:[],volume:[],details:{},updated:{},status:{newtokens:'Connecting to PumpPortal…',prices:'Loading…',trending:'Loading…',callouts:'Loading…',dexpaid:'Loading…',bonding:'Loading…',migrated:'Loading…',volume:'Loading…'},revision:0};
 // Just Migrated merges GT new PumpSwap pools + PumpPortal migration events (neither source blocks the other).
 let gtMig=[],portalMig=[],gtMigOk=null,mergeMig=null,gtMigAt=0;
 // Cache successful symbol lookups by exact mint; socket events and future
 // snapshots may arrive without metadata. Bound memory independently of feeds.
 const migMeta=new Map();
 function rememberMigMeta(r,symbol){
  if(!safeMint(r.mint)||!symbol)return;
  const old=migMeta.get(r.mint);
  if(old?.symbolKnown===true&&r.symbolKnown!==true)return;
  migMeta.delete(r.mint);migMeta.set(r.mint,{symbol,symbolKnown:r.symbolKnown===true||old?.symbol===symbol&&old?.symbolKnown===true,name:safeText(r.name)||old?.name||'',imageUrl:safeImg(r.imageUrl)||old?.imageUrl||null});
  while(migMeta.size>128)migMeta.delete(migMeta.keys().next().value);
 }
 function applyMigMeta(rows){
  return rows.map(r=>{
   const symbol=rowTicker(r);
   if(symbol){rememberMigMeta(r,symbol);const known=migMeta.get(r.mint);return {...r,symbol:known?.symbol||symbol,symbolKnown:known?.symbolKnown===true};}
   const known=migMeta.get(r.mint);
   return known?{...r,...known,name:r.name||known.name,imageUrl:r.imageUrl||known.imageUrl}:{...r,symbol:'',symbolKnown:false};
  });
 }
 const publishMig=()=>{if(!mergeMig)return;const rows=applyMigMeta(mergeMig([portalMig,gtMig],clock()));
  if(rows.length){markRows(state,'migrated',rows,clock());state.migrated=rows;state.updated.migrated=Math.max(gtMigAt,...portalMig.map(r=>r.observedAt||0),0);state.status.migrated=gtMigOk===false?'Refresh failed · showing last good snapshot':'GeckoTerminal new PumpSwap pools + live PumpPortal migrations';}
  else if(gtMigOk===false&&!portalMig.length){state.migrated=[];state.status.migrated='Feed offline';}
  else if(gtMigOk){state.migrated=[];state.status.migrated='No pump.fun migrations seen in the last 24h';}
  state.revision++;};
 const portal=makePortal({socket:portalSocket,clock,publish:(rows,status)=>{markRows(state,'newtokens',rows.newtokens,clock());state.newtokens=rows.newtokens;state.status.newtokens=status;if(rows.newtokens.length)state.updated.newtokens=rows.newtokens[0].observedAt;if(rows.migrated.length)portalMig=rows.migrated;state.revision++;publishMig();}});
 let nextP=0,nextD=0,busyP=null,busyD=null,active=false,discovery=false,world=false;const controllers=new Set();
 // ---- last good snapshot (memory + localStorage) ----
 try { const c = storage && JSON.parse(storage.getItem(CACHE_KEY) || 'null'), now = clock();
  if (c && typeof c === 'object') { for (const k of BOARD_KEYS) { const at = +c.updated?.[k]; if (Array.isArray(c[k]) && c[k].length && now - at < CACHE_MAX_AGE) { state[k] = c[k].filter(r => r && safeMint(r.mint)).slice(0, 20); if (state[k].length) { state.updated[k] = at; state.status[k] = 'Saved snapshot · refreshing'; } } }
   for (const t of WATCH_TOKENS) { const p = c.prices?.[t.sym]; if (p && now - (+p.updated || 0) < CACHE_MAX_AGE && finite(p.price)) { state.prices[t.sym] = { ...p, stale: true }; state.updated.prices = Math.max(state.updated.prices || 0, +p.updated); } const d = c.details?.[t.sym]; if (d && now - (+d.updated || 0) < CACHE_MAX_AGE) state.details[t.sym] = d; else if (t.sym === 'SUNK' && d?.bonded === true) state.details[t.sym] = {bonded:true}; }
   gtMig = state.migrated.slice();gtMigAt=state.updated.migrated||0;
   if (state.updated.prices) state.status.prices = 'Saved snapshot · refreshing'; } } catch {}
 let saveAt = 0;
 function save(force = false) { if (!storage) return; const now = clock(); if (!force && now - saveAt < 15000) return; saveAt = now;
  try { const c = { updated: state.updated, prices: {}, details: state.details }; for (const k of BOARD_KEYS) c[k] = state[k];
   for (const [k, p] of Object.entries(state.prices)) { const { pair, ...rest } = p; c.prices[k] = { ...rest, pair: pair?.pairAddress ? { pairAddress: pair.pairAddress } : null }; }
   storage.setItem(CACHE_KEY, JSON.stringify(c)); } catch {} }
 const keepSymbols = (k,rows) => rows.map(r=>retainTicker(r,state[k]?.find(p=>p.mint===r.mint)));
 const good = (k, rows, status) => { rows=keepSymbols(k,rows);markRows(state,k,rows,clock()); state[k] = rows; state.updated[k] = clock(); state.status[k] = status; state.revision++; };
 const failed = (k, label) => { state.status[k] = state[k].length ? 'Refresh failed · showing last good snapshot' : 'Feed offline' + (label ? ' · ' + label : ''); state.revision++; };
 // The public boardfeed validator is scoped to that resource; never send
 // its ETag to third-party hosts (or substitute its JSON for their 304).
 let feedEtag='',feedJson=null;
 async function rawGet(url){const c=new AbortController();controllers.add(c);const tm=setTimeout(()=>c.abort(),10000);
  try{const headers={},sharedResource=!!cacheURL&&url===cacheURL;if(sharedResource&&feedEtag)headers['If-None-Match']=feedEtag;
   const r=await fetcher(url,{signal:c.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'default',headers});
   if(sharedResource&&r.status===304&&feedJson)return feedJson;
   if(!r.ok){const e=Error('HTTP '+r.status);e.status=r.status;e.retryAfter=retryAfterMs(r.headers?.get?.('Retry-After'),clock());throw e;}
   const data=await r.json();if(sharedResource){feedEtag=r.headers?.get?.('ETag')||r.headers?.get?.('etag')||'';feedJson=feedEtag?data:null;}return data;
  }finally{clearTimeout(tm);controllers.delete(c);}}
 // ---- one deduplicated GeckoTerminal queue and provider-wide cooldown ----
 const gtJobs=[],gtPending=new Map();let gtSeq=0,gtRun=false,gtNext=0,gtUntil=0,gtStrikes=0;
 const gtAllowed=()=>active&&!globalThis.document?.hidden;
 const gtSort=()=>gtJobs.sort((a,b)=>a.prio-b.prio||a.seq-b.seq);
 const readCooldown=()=>{try{const c=JSON.parse(storage?.getItem(GT_COOLDOWN_KEY)||'null');
  if(Number.isSafeInteger(c?.until)&&c.until>gtUntil&&Number.isInteger(c.strikes)&&c.strikes>=1&&c.strikes<=4){gtUntil=c.until;gtStrikes=c.strikes;}}catch{}};
 const cooling=()=>{readCooldown();return clock()<gtUntil;};
 const cooldownError=()=>Object.assign(Error('GeckoTerminal cooling down'),{status:429});
 const settleGt=(j,error,value)=>{if(gtPending.get(j.url)===j)gtPending.delete(j.url);if(error)j.reject(error);else j.resolve(value);};
 const drainGt=error=>{for(const j of gtJobs.splice(0))settleGt(j,error);};
 function throttleGt(error){
  readCooldown();gtStrikes=Math.min(4,gtStrikes+1);
  const delay=Math.min(GT_COOLDOWN_MAX_MS,GT_COOLDOWN_MS*2**(gtStrikes-1));
  // The generated delay is capped; a readable server Retry-After can
  // ask us to wait longer. CORS-hidden 429s are TypeError, not a reason
  // to immediately retry other pages/boards on the same free IP limit.
  gtUntil=Math.max(gtUntil,Math.ceil(clock()+Math.max(delay,error.retryAfter||0)));
  try{storage?.setItem(GT_COOLDOWN_KEY,JSON.stringify({until:gtUntil,strikes:gtStrikes}));}catch{}
 }
 function gtGet(url,prio=5){
  if(!gtAllowed())return Promise.reject(Error('inactive'));
  if(cooling())return Promise.reject(cooldownError());
  const existing=gtPending.get(url);if(existing){existing.prio=Math.min(prio,existing.prio);gtSort();return existing.promise;}
  let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});
  const job={url,prio,seq:gtSeq++,resolve,reject,promise};gtPending.set(url,job);gtJobs.push(job);gtSort();if(!gtRun)gtPump();return promise;
 }
 async function gtPump(){gtRun=true;try{while(gtJobs.length){
   if(!gtAllowed()){drainGt(Error('inactive'));break;}
   if(cooling()){drainGt(cooldownError());break;}
   const wait=gtNext-Date.now();if(wait>0)await sleep(wait);
   if(!gtJobs.length)break;
   if(!gtAllowed()){drainGt(Error('inactive'));break;}
   if(cooling()){drainGt(cooldownError());break;}
   const j=gtJobs.shift();
   try{const v=await rawGet(j.url);gtNext=Date.now()+gtGapMs;
    // One success from a different endpoint must not reset the penalty
    // just before another failing page. Require a quiet discovery interval.
    readCooldown();if(gtStrikes&&clock()-gtUntil>=DISCOVERY_MS){gtStrikes=0;gtUntil=0;try{storage?.removeItem?.(GT_COOLDOWN_KEY);}catch{}}
    settleGt(j,null,v);
   }catch(e){gtNext=Date.now()+gtGapMs;
    if(gtAllowed()&&(e.status===429||e.name==='TypeError')){throttleGt(e);settleGt(j,e);drainGt(cooldownError());break;}
    settleGt(j,e);
   }
  }}finally{gtRun=false;}}
 const get=(url,prio)=>url.startsWith(GT)?gtGet(url,prio):rawGet(url);
 // A migration often precedes metadata on PumpPortal/GeckoTerminal. Resolve
 // only displayed unknowns, one keyless DexScreener batch per discovery
 // interval, while near the hall. No new GeckoTerminal traffic and no
 // per-socket-event requests. A missing pair stays explicitly unresolved.
 let nextMigMeta=0,busyMigMeta=null;
 function refreshMigrationSymbols(){
  const now=clock();
  if(!gtAllowed()||!discovery)return Promise.resolve();
  if(busyMigMeta)return busyMigMeta;
  // Other board and launch metadata may already identify this exact mint.
  const visible=state.migrated.map(r=>r.mint);
  for(const k of ['newtokens','bonding','volume','trending','migrated'])for(const r of state[k]||[]){
   if(!visible.includes(r.mint))continue;
   const symbol=rowTicker(r);
   if(symbol)rememberMigMeta(r,symbol);
  }
  function apply(){
   const rows=applyMigMeta(state.migrated);
   if(rows.some((r,i)=>r.symbol!==state.migrated[i].symbol||r.symbolKnown!==state.migrated[i].symbolKnown)){
    markRows(state,'migrated',rows,clock());state.migrated=rows;state.revision++;save(true);
   }
  }
  apply();
  if(now<nextMigMeta)return Promise.resolve();
  const mints=[...new Set(state.migrated.filter(r=>safeMint(r.mint)&&!rowTicker(r)).map(r=>r.mint))].slice(0,BOARD_ROWS);
  if(!mints.length)return Promise.resolve();
  nextMigMeta=now+DISCOVERY_MS;
  busyMigMeta=(async()=>{
   try{
    const data=await rawGet(DEX+'/tokens/v1/solana/'+mints.join(','));
    const pairs=Array.isArray(data)?data:Array.isArray(data?.pairs)?data.pairs:[];
    for(const mint of mints){
     // Metadata does not require a priced pair, but the Solana base mint
     // must exactly match the migration (never take a quote token).
     const p=pairs.filter(p=>p?.chainId==='solana'&&p.baseToken?.address===mint&&migrationTicker(p.baseToken.symbol,mint,true))
      .sort((a,b)=>(finite(b.liquidity?.usd)||0)-(finite(a.liquidity?.usd)||0))[0];
     if(p)rememberMigMeta({mint,symbolKnown:true,name:p.baseToken.name,imageUrl:p.info?.imageUrl},migrationTicker(p.baseToken.symbol,mint,true));
    }
    if(gtAllowed()&&discovery)apply();
   }catch(e){if(e.status===429||e.name==='TypeError')nextMigMeta=Math.max(nextMigMeta,clock()+Math.max(300000,e.retryAfter||0));}
  })().finally(()=>{busyMigMeta=null;});
  return busyMigMeta;
 }
 async function prices(){let bad=false;await Promise.all(WATCH_TOKENS.map(async t=>{try{
  // Separate token reads avoid the aggregate endpoint's 30-pair truncation.
  const j=await get(DEX+'/latest/dex/tokens/'+t.ca),p=selectPair(j.pairs,t.ca);
  if(!p)throw Error('no priced pair');state.prices[t.sym]={...pairRow(p),pair:p,updated:clock(),stale:false};
 }catch{bad=true;if(state.prices[t.sym])state.prices[t.sym].stale=true;}}));
 if(!bad)state.updated.prices=clock();
 state.status.prices=bad?(Object.keys(state.prices).length?'Some prices failed · last good values marked stale':'Feed offline'):'DexScreener · 60s snapshots';state.revision++;save();}
 let curveSnapshot = null,busyDetail=null;
 function details(){if(busyDetail)return busyDetail;if(!gtAllowed()||cooling())return Promise.resolve();
  busyDetail=refreshDetails().finally(()=>{busyDetail=null;});return busyDetail;}
 async function refreshDetails(){const f=await import('./feeds.js');   // lazy: only after the main lists, lowest GT priority
  for(const sym of ['AHOY','SUNK']){try{if(busyP)await busyP.catch(()=>{});const t=WATCH_TOKENS.find(t=>t.sym===sym),old=state.details[sym]||{},fresh=old.holders!=null&&clock()-(old.holdersAt||0)<600000;
   const d=await f.fetchTokenDetail(u=>get(u,8),t.ca,state.prices[sym]?.pair?.pairAddress,{skipHolders:fresh,curve:sym==='SUNK'&&!old.bonded,curveSnapshot});
   const bonded=old.bonded===true||d.curve?.bonded===true;
   state.details[sym]={...(sym==='SUNK'?{bonded,curveProgress:bonded?null:d.curve?.progress??null}:{}),holders:d.holders??old.holders??null,holdersAt:d.holders!=null?clock():old.holdersAt||0,chart:d.chart.length?d.chart:(old.chart||[]),updated:d.holders!=null||d.chart.length?clock():old.updated||0};state.revision++;}catch{}}
  save(true);}
 async function discoveries(){curveSnapshot=null;let f=null,swapMigrations=[];try{f=await import('./feeds.js');}catch{}   // load first so the main GT reads queue ahead of the rest
 await Promise.all([
  // DEX JUST PAID (BANKSY 2026-11-07): verified paid DexScreener profiles, own 120s cache; lazy module, errors never escape.
  (async()=>{try{const d=await import('./dexpaid.js');const rows=await d.fetchDexJustPaid(),st=d.dexPaidFeed.state.status;if(rows.length||!/offline/i.test(st))good('dexpaid',rows,st);else failed('dexpaid');}catch{failed('dexpaid');}})(),
  // HQ wall boards: paint the curve board immediately, but a failed
  // PumpSwap read must not replace a full volume snapshot with partial rows.
  (async()=>{try{const G=GT+'api/v2/networks/solana',q='?sort=h24_volume_usd_desc&include=base_token&page=1';
   const curveP=get(G+'/dexes/pump-fun/pools'+q,0),swapP=get(G+'/dexes/pumpswap/pools'+q,1).catch(()=>null);
   const rememberCurve=j=>{const c=f.tokenCurveState(j,WATCH_TOKENS.find(t=>t.sym==='SUNK').ca);if(c&&(!curveSnapshot?.bonded||c.bonded))curveSnapshot=c;};
   const curveJ=await curveP;rememberCurve(curveJ);const curve=f.parseCurvePools(curveJ),bonding=f.aboutToBond(curve);
   good('bonding',bonding,bonding.length?'GeckoTerminal pump.fun curve pools · ≈ progress from curve price':'No tokens 60–99% bonded in the top curve pools');
   const swapJ=await swapP;if(!swapJ){failed('volume');return;}
   rememberCurve(swapJ);const swap=f.parseSwapPools(swapJ),volume=f.volumeLeaders([...curve,...swap]);swapMigrations=f.justMigrated(swap,clock());
   good('volume',volume,volume.length?'GeckoTerminal · pump.fun curve + PumpSwap pools · 24h volume':'No pump.fun pools in this snapshot');
  }catch{for(const k of ['bonding','volume'])failed(k);}})(),
  // JUST MIGRATED: GT new_pools pages (shared queue), merged with PumpPortal events + last good rows.
  (async()=>{try{if(!f)throw Error('no feeds');mergeMig=f.mergeMigrated;const newest=Math.max(0,...gtMig.filter(r=>r.venue==='pumpswap').map(r=>r.createdAt||0));
   const rows=await f.fetchNewPumpSwap(u=>get(u,1),{stopBefore:newest,requireComplete:true});gtMigOk=true;gtMigAt=clock();gtMig=f.mergeMigrated([rows,gtMig],clock());}catch{gtMigOk=false;}publishMig();})(),
  (async()=>{try{const j=await get(GT+'api/v2/networks/solana/trending_pools?include=base_token',2);
   const tokens=new Map((j.included||[]).map(t=>[t.id,t.attributes])); const rows=[]; const seen=new Set();
   for(const p of j.data||[]){const a=p.attributes||{},base=tokens.get(p.relationships?.base_token?.data?.id),mint=base?.address;const dex=p.relationships?.dex?.data?.id||'';
    if(!safeMint(mint)||!/(pump)/i.test(dex)||seen.has(mint))continue;seen.add(mint);rows.push({mint,...tickerMetadata(base.symbol,mint),name:safeText(base.name),price:finite(a.base_token_price_usd),cap:finite(a.market_cap_usd)??finite(a.fdv_usd),change:finite(a.price_change_percentage?.h24),volume:finite(a.volume_usd?.h24),imageUrl:safeImg(base.image_url)});}
   if(rows.length)good('trending',rows.slice(0,BOARD_ROWS),'GeckoTerminal · Pump venues, Solana trending');else failed('trending','no Pump venue rows');
  }catch{failed('trending');}})(),
  // DEX BOOSTED (BANKSY: renamed from Callout Feed): DexScreener token-boosts/latest
  (async()=>{try{const f=await import('./feeds.js');const rows=await f.fetchCallouts(get,clock());if(rows.length)good('callouts',rows,'Latest DexScreener boosts · pump.fun tokens');else failed('callouts','no pump.fun boosts');
  }catch{failed('callouts');}})()
 ]);
 // Older verified PumpSwap rows fill gaps after a complete refresh. On a
 // failed pagination, retain the exact last-good migration source/time.
 if(mergeMig&&swapMigrations.length&&(gtMigOk!==false||!gtMig.length)){
  if(!gtMigAt)gtMigAt=clock();gtMig=mergeMig([gtMig,swapMigrations],clock());publishMig();
 }
 save(true);details().catch(()=>{});await refreshMigrationSymbols();}
 function directTick(on,discover=false,worldOn=on){active=!!on;discovery=!!discover;world=!!worldOn;portal.tick(world&&!!(portalSocket||globalThis.document)&&!(globalThis.document?.hidden)); if(!active){for(const c of controllers)c.abort();drainGt(Error('inactive'));return Promise.resolve();}const now=clock(),jobs=[];
  if(now>=nextP&&!busyP){nextP=now+PRICE_MS;busyP=prices().finally(()=>{busyP=null;});}if(busyP)jobs.push(busyP);
  if(discovery&&now>=nextD&&!busyD){nextD=now+DISCOVERY_MS;busyD=discoveries().finally(()=>{busyD=null;});}if(busyD)jobs.push(busyD);
  return Promise.all(jobs);}
 let nextShared=null,busyShared=null,nextDetailFallback=0;
 async function shared(discover) {
  const data=await rawGet(cacheURL),remote=data?.state,now=clock();
  if(!data.ok||!remote||!remote.updated)throw Error('shared cache offline');
  let complete=true;
  for(const k of BOARD_KEYS){
   const at=+remote.updated[k];
   if(Array.isArray(remote[k])&&at>0&&now-at<180000&&at<=now+30000&&!/offline|failed/i.test(remote.status?.[k]||'')){
    let rows=remote[k].filter(r=>r&&safeMint(r.mint)).slice(0,k==='callouts'?20:BOARD_ROWS);
    if(k==='migrated'){const f=await import('./feeds.js');mergeMig=f.mergeMigrated;gtMig=f.mergeMigrated([rows,gtMig],now);gtMigOk=true;gtMigAt=at;rows=applyMigMeta(f.mergeMigrated([portalMig,gtMig],now));}
    rows=keepSymbols(k,rows);markRows(state,k,rows,now);state[k]=rows;state.updated[k]=Math.max(at,k==='migrated'?Math.max(0,...portalMig.map(r=>r.observedAt||0)):0);state.status[k]=remote.status?.[k]||'Shared server cache';
   }else{if(discover)complete=false;
    // hq-data-v2: server last-good snapshot (mode 'last-good' or an old key) fills a board that has nothing, keeping its ORIGINAL
    // source time; the footer then reads FEED OFFLINE / STALE instead of going blank. Fresher local rows are never replaced.
    if(!(state[k]||[]).length&&Array.isArray(remote[k])&&remote[k].length&&at>0&&at<=now+30000){state[k]=remote[k].filter(r=>r&&safeMint(r.mint)).slice(0,k==='callouts'?20:BOARD_ROWS);state.updated[k]=at;state.status[k]=/offline/i.test(remote.status?.[k]||'')?remote.status[k]:'Feed offline · last good snapshot';}}
  }
  let pricesOK=true;
  for(const t of WATCH_TOKENS){const p=remote.prices?.[t.sym];if(p&&finite(p.price)>0&&now-(+p.updated||0)<180000&&!p.stale){state.prices[t.sym]=p;}else{pricesOK=false;if(p&&finite(p.price)>0&&!state.prices[t.sym])state.prices[t.sym]={...p,stale:true};}
   const d=remote.details?.[t.sym];if(d&&now-(+d.updated||0)<CACHE_MAX_AGE){const old=state.details[t.sym]||{};state.details[t.sym]={...old,...d,holders:d.holders??old.holders??null,chart:d.chart?.length>=2?d.chart:(old.chart||[]),bonded:old.bonded||d.bonded};}}
  if(remote.trades&&typeof remote.trades==='object'){state.trades||={};state.flashes||={};const fl=state.flashes.trades||={};for(const t of WATCH_TOKENS){const rows=(Array.isArray(remote.trades[t.sym])?remote.trades[t.sym]:[]).filter(r=>r&&(r.side==='buy'||r.side==='sell')&&finite(r.at)>0&&typeof r.id==='string').slice(0,20);const seen=new Set((state.trades[t.sym]||[]).map(r=>r.id));if(state.trades[t.sym])for(const r of rows)if(!seen.has(r.id))fl[r.id]=now+2500;for(const [k,u] of Object.entries(fl))if(u<now)delete fl[k];state.trades[t.sym]=rows;}state.tradeStream=data.helius?.tradeStream||null;}
  // TOP HOLDERS (Helius scan): server-only source, real rows or nothing.
  if(remote.holdersTop&&typeof remote.holdersTop==='object'){state.holdersTop||={};for(const t of WATCH_TOKENS){const h=remote.holdersTop[t.sym];if(!h||!Array.isArray(h.rows))continue;state.holdersTop[t.sym]={rows:h.rows.filter(r=>r&&finite(r.pct)&&(typeof r.wallet==='string'&&/^[1-9A-HJ-NP-Za-km-z]{4}…[1-9A-HJ-NP-Za-km-z]{4}$/.test(r.wallet)||typeof r.label==='string')).slice(0,BOARD_ROWS),top10Pct:finite(h.top10Pct),holders:finite(h.holders),status:safeText(h.status).slice(0,60)};state.updated['holders'+t.sym]=+remote.updated?.['holders'+t.sym]||+h.at||0;}}
  if(remote.offline)state.serverOffline=true;else delete state.serverOffline;
  if(pricesOK){state.updated.prices=remote.updated.prices;state.status.prices=remote.status?.prices||'Shared server cache';}else complete=false;
  if(complete&&discover&&now>=nextDetailFallback&&WATCH_TOKENS.some(t=>(state.details[t.sym]?.chart||[]).length<2)){nextDetailFallback=now+300000;details().catch(()=>{});}
  state.revision++;save(true);await refreshMigrationSymbols();return complete;
 }
 function tick(on,discover=false,worldOn=on){
  // Socket lifetime follows the world, not the expensive proximity-driven HTTP boards.
  world=!!worldOn;portal.tick(world&&!!(portalSocket||globalThis.document)&&!globalThis.document?.hidden);
  if(!on||!cacheURL)return directTick(on,discover,worldOn);
  if(globalThis.document?.hidden)return Promise.resolve(); // [scale] Fix 2: no boardfeed while the tab is hidden (nextShared stays due)
  active=true;discovery=!!discover;
  if(busyShared)return busyShared;
  if(nextShared==null)nextShared=clock()+burstMs(burst,rnd);
  if(clock()<nextShared)return Promise.resolve();
  nextShared=clock()+SHARED_MS;
  busyShared=shared(discover).catch(()=>false).then(ok=>ok||!active?undefined:directTick(active,discovery,world)).finally(()=>{busyShared=null;});
  return busyShared;
 }
 globalThis.document?.addEventListener('visibilitychange',()=>{portal.tick(world&&!document.hidden);});
 return {state,tick};
}
export const marketFeed=makeMarketFeed({cacheURL:SHARED_CACHE_URL,burst:JOIN_BURST_MS});
