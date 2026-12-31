// [usa250] the $USA250 board's data, the SAME sources + parsers as the HQ $SUNK / $AHOY boards (js/pumpfun/market.js + feeds.js):
// DexScreener tokens API or exact-mint GeckoTerminal liquid base pool (price, MC/FDV, liquidity, 24 h volume + change); GeckoTerminal holders + the 24 h hourly line.
// Client-only, PROXIMITY-GATED: it only reads while you are inside / at the building (tick(true)), one DexScreener read per 60 s and one
// GeckoTerminal pair per 5 min, so it never touches the shared boardfeed edge function or WATCH_TOKENS (adding a token there would make
// every HQ client fall back to direct reads, because the server cache has no $USA250 row). If the boardfeed server ever carries a
// USA250 row (server change = BANKSY's OK) it is used first. Never invents a figure: no data = "—" / "Chart loading…".
import { USA250 } from './data.js';
import { selectPair, pairRow, marketFeed, safeMint } from '../pumpfun/market.js';
export const USA_PRICE_MS = 60000, USA_DETAIL_MS = 300000, USA_CACHE_KEY = 'pfp_usa250_feed_v1', USA_CACHE_MAX = 12 * 3600000;
const DEX = 'https://api.dexscreener.com', GT = 'https://api.geckoterminal.com/api/v2/networks/solana';
const finite = v => v !== null && v !== '' && v !== undefined && Number.isFinite(+v) ? +v : null;
// DexScreener may return HTTP 200 with no listed pairs for this mint.
// Discover the real, liquid *base-token* pool on GeckoTerminal instead;
// never use a similarly named token, an inverse quote, or an empty pool.
export function usaPoolPrice(data) {
  const rows = (Array.isArray(data?.data) ? data.data : []).filter(p =>
    p?.relationships?.base_token?.data?.id === 'solana_' + USA250.ca &&
    safeMint(p?.attributes?.address) && finite(p.attributes.base_token_price_usd) > 0 &&
    finite(p.attributes.reserve_in_usd) > 0);
  const p = rows.sort((a,b) => finite(b.attributes.reserve_in_usd) - finite(a.attributes.reserve_in_usd))[0];
  if (!p) return null;
  const a = p.attributes;
  return { mint: USA250.ca, symbol: USA250.sym, symbolKnown: true, name: USA250.title,
    price: finite(a.base_token_price_usd), cap: finite(a.market_cap_usd), fdv: finite(a.fdv_usd),
    liquidity: finite(a.reserve_in_usd), volume: finite(a.volume_usd?.h24),
    change: finite(a.price_change_percentage?.h24), pair: { pairAddress: a.address },
    source: 'geckoterminal' };
}
const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };
export function makeUsaFeed({ fetcher = (...a) => fetch(...a), clock = () => Date.now(), storage = store(), shared = () => null } = {}) {
  const S = USA250.sym, state = { prices: {}, details: {}, updated: {}, status: { prices: 'Loading…' }, revision: 0 };
  try { const c = storage && JSON.parse(storage.getItem(USA_CACHE_KEY) || 'null'), now = clock();
    if (c?.price && now - (+c.price.updated || 0) < USA_CACHE_MAX && finite(c.price.price)) { state.prices[S] = { ...c.price, stale: true }; state.updated.prices = +c.price.updated; state.status.prices = 'Saved snapshot · refreshing'; }
    if (c?.detail && now - (+c.detail.updated || 0) < USA_CACHE_MAX) state.details[S] = c.detail; } catch {}
  const save = () => { if (!storage) return; try { const { pair, ...p } = state.prices[S] || {}; storage.setItem(USA_CACHE_KEY, JSON.stringify({ price: state.prices[S] ? { ...p, pair: pair?.pairAddress ? { pairAddress: pair.pairAddress } : null } : null, detail: state.details[S] || null })); } catch {} };
  const get = async (url) => { const c = typeof AbortController !== 'undefined' ? new AbortController() : null, tm = c && setTimeout(() => c.abort(), 10000);
    try { const r = await fetcher(url, { signal: c?.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'default' }); if (!r.ok) throw Error('HTTP ' + r.status); return await r.json(); } finally { if (tm) clearTimeout(tm); } };
  let nextP = 0, nextD = 0, busy = null;
  async function prices() {
    let row = null;
    try { const j = await get(DEX + '/latest/dex/tokens/' + USA250.ca), p = selectPair(j?.pairs, USA250.ca);
      if (p && safeMint(p.pairAddress)) row = { ...pairRow(p), pair: { pairAddress: p.pairAddress }, source: 'dexscreener' }; } catch {}
    if (!row) try { row = usaPoolPrice(await get(GT + '/tokens/' + USA250.ca + '/pools?include=base_token&page=1')); } catch {}
    if (row) { state.prices[S] = {...row, updated: clock(), stale: false}; state.updated.prices = clock();
      state.status.prices = (row.source==='geckoterminal' ? 'GeckoTerminal' : 'DexScreener') + ' · 60s snapshots'; }
    else if (state.prices[S]) { state.prices[S].stale = true; state.status.prices = 'Refresh failed · last good value'; }
    else state.status.prices = 'Feed offline';
    state.revision++; save(); }
  async function details() { const pool = state.prices[S]?.pair?.pairAddress, old = state.details[S] || {}, out = { holders: null, chart: [] };
    try { const j = await get(GT + '/tokens/' + USA250.ca + '/info'); out.holders = finite(j?.data?.attributes?.holders?.count); } catch {}
    if (safeMint(pool)) try { const j = await get(GT + '/pools/' + pool + '/ohlcv/hour?aggregate=1&limit=24&currency=usd&include_empty_intervals=true&token=base'), L = j?.data?.attributes?.ohlcv_list;
      // The provider explicitly identified the base token. Reject a mismatched
      // response; old provider fixtures without metadata remain compatible.
      if (j?.meta?.base?.address && j.meta.base.address !== USA250.ca) throw Error('wrong chart mint');
      out.chart = (Array.isArray(L) ? L : []).filter(Array.isArray).map(c => [finite(c[0]), finite(c[4])]).filter(([t, c]) => t != null && c != null && c > 0).sort((a, b) => a[0] - b[0]); } catch {}
    const chartOK = out.chart.length >= 2, samePool = !old.chartPool || old.chartPool === pool;
    state.details[S] = { holders: out.holders ?? old.holders ?? null,
      chart: chartOK ? out.chart : (samePool ? old.chart || [] : []),
      chartPool: chartOK ? pool : (samePool ? old.chartPool || pool : null),
      chartAt: chartOK ? clock() : (samePool ? old.chartAt || old.updated || 0 : 0),
      chartStale: !chartOK,
      updated: out.holders != null || chartOK ? clock() : (old.updated || 0) };
    state.revision++; save(); }
  // the boardfeed shared cache, only if the server ever adds a USA250 row (it does not today)
  function fromShared(now) { const sh = shared(); const p = sh?.prices?.[S], d = sh?.details?.[S]; let used = false;
    if (p && finite(p.price) > 0 && now - (+p.updated || 0) < 180000 && !p.stale) { state.prices[S] = p; state.updated.prices = +p.updated; state.status.prices = 'Shared server cache'; used = true; }
    if (d && Array.isArray(d.chart) && d.chart.length >= 2 && now - (+d.updated || 0) < USA_CACHE_MAX) state.details[S] = d;
    if (used) state.revision++; return used; }
  function tick(on) { if (!on || busy) return busy || Promise.resolve(); if (globalThis.document?.hidden) return Promise.resolve(); const now = clock();
    if (now >= nextP) { nextP = now + USA_PRICE_MS; if (fromShared(now)) return Promise.resolve();
      busy = (async () => { const priorPool = state.prices[S]?.pair?.pairAddress; await prices(); const pool = state.prices[S]?.pair?.pairAddress; if (clock() >= nextD || (safeMint(pool) && pool !== priorPool)) { nextD = clock() + USA_DETAIL_MS; await details(); } })().finally(() => { busy = null; }); return busy; }
    return Promise.resolve(); }
  return { state, tick, _dev: { prices, details } };
}
let _feed = null;
export function usaFeed() { if (!_feed) _feed = makeUsaFeed({ shared: () => marketFeed?.state || null }); return _feed; }
