// [usa250] the $USA250 board's data, the SAME sources + parsers as the HQ $SUNK / $AHOY boards (js/pumpfun/market.js + feeds.js):
// DexScreener tokens API (price, MC, liquidity, 24 h volume + change) and GeckoTerminal (holders + the 24 h hourly line).
// Client-only, PROXIMITY-GATED: it only reads while you are inside / at the building (tick(true)), one DexScreener read per 60 s and one
// GeckoTerminal pair per 5 min, so it never touches the shared boardfeed edge function or WATCH_TOKENS (adding a token there would make
// every HQ client fall back to direct reads, because the server cache has no $USA250 row). If the boardfeed server ever carries a
// USA250 row (server change = BANKSY's OK) it is used first. Never invents a figure: no data = "—" / "Chart loading…".
import { USA250 } from './data.js';
import { selectPair, pairRow, marketFeed } from '../pumpfun/market.js';
export const USA_PRICE_MS = 60000, USA_DETAIL_MS = 300000, USA_CACHE_KEY = 'pfp_usa250_feed_v1', USA_CACHE_MAX = 12 * 3600000;
const DEX = 'https://api.dexscreener.com', GT = 'https://api.geckoterminal.com/api/v2/networks/solana';
const finite = v => v !== null && v !== '' && v !== undefined && Number.isFinite(+v) ? +v : null;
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
    try { const j = await get(DEX + '/latest/dex/tokens/' + USA250.ca), p = selectPair(j?.pairs, USA250.ca); if (!p) throw Error('no priced pair');
      state.prices[S] = { ...pairRow(p), pair: { pairAddress: p.pairAddress }, updated: clock(), stale: false }; state.updated.prices = clock(); state.status.prices = 'DexScreener · 60s snapshots'; }
    catch { if (state.prices[S]) { state.prices[S].stale = true; state.status.prices = 'Refresh failed · last good value'; } else state.status.prices = 'Feed offline'; }
    state.revision++; save(); }
  async function details() { const pool = state.prices[S]?.pair?.pairAddress, old = state.details[S] || {}, out = { holders: null, chart: [] };
    try { const j = await get(GT + '/tokens/' + USA250.ca + '/info'); out.holders = finite(j?.data?.attributes?.holders?.count); } catch {}
    if (typeof pool === 'string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(pool)) try { const j = await get(GT + '/pools/' + pool + '/ohlcv/hour?aggregate=1&limit=24&currency=usd'), L = j?.data?.attributes?.ohlcv_list;
      out.chart = (Array.isArray(L) ? L : []).map(c => [finite(c[0]), finite(c[4])]).filter(([t, c]) => t != null && c != null && c > 0).sort((a, b) => a[0] - b[0]); } catch {}
    state.details[S] = { holders: out.holders ?? old.holders ?? null, chart: out.chart.length >= 2 ? out.chart : (old.chart || []), updated: out.holders != null || out.chart.length ? clock() : (old.updated || 0) };
    state.revision++; save(); }
  // the boardfeed shared cache, only if the server ever adds a USA250 row (it does not today)
  function fromShared(now) { const sh = shared(); const p = sh?.prices?.[S], d = sh?.details?.[S]; let used = false;
    if (p && finite(p.price) > 0 && now - (+p.updated || 0) < 180000 && !p.stale) { state.prices[S] = p; state.updated.prices = +p.updated; state.status.prices = 'Shared server cache'; used = true; }
    if (d && Array.isArray(d.chart) && d.chart.length >= 2 && now - (+d.updated || 0) < USA_CACHE_MAX) state.details[S] = d;
    if (used) state.revision++; return used; }
  function tick(on) { if (!on || busy) return busy || Promise.resolve(); if (globalThis.document?.hidden) return Promise.resolve(); const now = clock();
    if (now >= nextP) { nextP = now + USA_PRICE_MS; if (fromShared(now)) return Promise.resolve();
      busy = (async () => { await prices(); if (clock() >= nextD) { nextD = clock() + USA_DETAIL_MS; await details(); } })().finally(() => { busy = null; }); return busy; }
    return Promise.resolve(); }
  return { state, tick, _dev: { prices, details } };
}
let _feed = null;
export function usaFeed() { if (!_feed) _feed = makeUsaFeed({ shared: () => marketFeed?.state || null }); return _feed; }
