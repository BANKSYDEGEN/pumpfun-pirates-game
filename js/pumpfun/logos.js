// Token logos for the HQ board canvases (BANKSY t2275u "Work on board ui").
// Image URLs come only from the feeds we already read (DexScreener info.imageUrl, GeckoTerminal image_url) and only from
// hosts allowed by the page CSP img-src. Loaded with crossOrigin='anonymous' so the WebGL texture never gets tainted: a host
// without CORS simply fails and the board draws a coloured initial instead. Our own tokens use same-origin art.
import { WATCH_TOKENS } from './market.js';
import { USA250 } from '../usa250/data.js';   // [usa250] the $USA250 board logo (same-origin copy of the @USA250_COIN avatar)
const HOSTS = /^https:\/\/(cdn\.dexscreener\.com|dd\.dexscreener\.com|assets\.geckoterminal\.com|coin-images\.coingecko\.com|images\.pump\.fun)\/[^\s"'<>]+$/; // [token-images] + pump.fun image CDN
export const safeImageURL = u => typeof u === 'string' && u.length <= 400 && HOSTS.test(u) && !/missing(_|\.)/.test(u) ? u : null;
const LOCAL = Object.fromEntries([...WATCH_TOKENS, USA250].map(t => [t.ca, 'assets/tokens/' + t.sym.toLowerCase() + '.png']));
export const SKULL_URL = 'assets/skull_transparent.png';
const MAX = 80, SIZE = 128, cache = new Map(); // [hq-sportsbook] 128 px source so the bigger runner-silk thumbnails stay sharp
let rev = 0, shown = 0, shownAt = 0, ok = 0, failed = 0;
function load(url, cors) {
  let e = cache.get(url); if (e) { cache.delete(url); cache.set(url, e); return e; }   // LRU touch
  if (cache.size >= MAX) cache.delete(cache.keys().next().value);
  e = { bmp: null, failed: false }; cache.set(url, e);
  if (typeof Image === 'undefined' || typeof document === 'undefined') { e.failed = true; return e; }
  const img = new Image(); if (cors) img.crossOrigin = 'anonymous'; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
  img.onload = () => { try {   // centre-crop to one small square; getImageData proves the pixels are readable (never tainted)
      const c = document.createElement('canvas'); c.width = c.height = SIZE; const x = c.getContext('2d'), s = Math.min(img.naturalWidth, img.naturalHeight) || 1;
      x.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, SIZE, SIZE); x.getImageData(0, 0, 1, 1);
      e.bmp = c; ok++; rev++; } catch { e.failed = true; failed++; } };
  img.onerror = () => { e.failed = true; failed++; };
  img.src = url; return e;
}
// -> a drawable 128x128 canvas, or null (not loaded yet / failed / not allowed)
// DexScreener's CDN and GeckoTerminal's asset host send no CORS header (checked 2026-11-08), so a WebGL-safe load always fails there:
// only try hosts that do (CoinGecko coin images) and fall back to the coloured initial otherwise, instead of a console error per logo.
// The token-hall modal shows those images as plain <img> tags, which need no CORS.
const CORS_OK = /^https:\/\/(coin-images\.coingecko\.com|images\.pump\.fun)\//; // [token-images] images.pump.fun sends Access-Control-Allow-Origin: *
// [token-images] BANKSY pt3045u: boardfeed now sends images.pump.fun URLs; for any other row (older cached feed, missing image) use the
// same public pump.fun image for that mint, so every token row can show its real logo instead of a coloured initial.
const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const pumpImageURL = mint => typeof mint === 'string' && MINT.test(mint) ? 'https://images.pump.fun/coin-image/' + mint + '?variant=128x128' : null;
export function tokenLogo(mint, url) { const local = LOCAL[mint]; const given = safeImageURL(url); const u = local || (given && CORS_OK.test(given) ? given : pumpImageURL(mint) || given); if (!u || (!local && !CORS_OK.test(u))) return null; return load(u, !local).bmp; }
export function skullLogo() { return load(SKULL_URL, false).bmp; }
// Board redraw key: bumps at most every 2 s however many logos land, so phones never re-upload textures in a burst.
export function logoRev(now = Date.now()) { if (rev !== shown && now - shownAt > 2000) { shown = rev; shownAt = now; } return shown; }
export const logoStats = () => ({ cached: cache.size, ok, failed });
// [hq-sportsbook] the boards' sportsbook display font (Barlow Condensed Black, OFL, same-origin). Loaded once; when it lands the
// logo revision bumps so every board redraws with it (until then the heavy condensed fallback stack is used).
let fontRev = 0;
try { if (typeof FontFace === 'function' && typeof document !== 'undefined' && document.fonts) { const ff = new FontFace('PFP Board', 'url(assets/fonts/BarlowCondensed-Black.ttf)');
  ff.load().then(f => { document.fonts.add(f); fontRev = 1; rev++; }).catch(() => {}); } } catch {}
export const boardFontReady = () => !!fontRev;
