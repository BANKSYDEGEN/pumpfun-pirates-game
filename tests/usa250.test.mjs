// [usa250] the $USA250 / USA250 Digital Impact Network building (village lot #23, across Powder Lane from the Outfit Store)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { USA250, USA250_LOT, LINKS, LINK_HOSTS, safeLink, STEPS, DISCLAIMER, COIN_NOTE, DIN_LOGO, KEY_HOOK } from '../js/usa250/data.js';
import { makeUsaFeed, USA_PRICE_MS } from '../js/usa250/feed.js';
import { WATCH_TOKENS } from '../js/pumpfun/market.js';
import { VILLAGE_LOTS, VILLAGE_RENTALS, VILLAGE_RENTABLE, USA_HALL, VILLAGE_HALL, isUsaLot } from '../js/island/village.js';
import usaArea, { USA_LOT, USA_BOARD, usaFrame, interactSpots } from '../js/island/areas/usa250.js';
import { AREA_MODS } from '../js/island/areas/index.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const SRC = ['js/usa250/data.js', 'js/usa250/feed.js', 'js/usa250/ui.js', 'js/island/areas/usa250.js'];
const CA = '3FPVPJ1ymLmmdfh24p9Zeu6uWyvbPYBRhUqABppxpump';   // usa250coin.com "Official Mint Address" + the @USA250_COIN bio

test('the official mint (usa250coin.com) and logo paths', () => {
  assert.equal(USA250.ca, CA); assert.equal(USA250.sym, 'USA250'); assert.match(USA250.ca, /^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
  for (const p of [USA250.logo, DIN_LOGO]) assert.ok(readFileSync(new URL('../' + p, import.meta.url)).length > 1000, p);
});

test('every link is an official https link (usa250din.com / usa250coin.com / x.com); no referral, pump.fun or DexScreener link', () => {
  assert.deepEqual([...LINK_HOSTS].sort(), ['usa250coin.com', 'usa250din.com', 'x.com']);
  for (const [k, u] of Object.entries(LINKS)) assert.ok(safeLink(u), k + ' ' + u);
  assert.equal(LINKS.recipient, 'https://usa250din.com/recipients/apply'); assert.equal(LINKS.contributor, 'https://usa250din.com/contributors/apply');
  for (const bad of ['https://pump.fun/coin/' + CA, 'http://usa250din.com', 'https://dexscreener.com/solana/x', 'javascript:alert(1)', 'https://usa250din.com.evil.io/', '']) assert.ok(!safeLink(bad), bad);
  for (const f of SRC) { const s = read(f); assert.ok(!/ref=|pump\.fun\/|dexscreener\.com\//i.test(s.replace(/api\.dexscreener\.com/g, '')), f + ' has a forbidden link'); }
  assert.ok(!/tokenURL/.test(read('js/usa250/ui.js')), 'no pump.fun referral helper in the USA250 UI');
});

test('the walkthrough: what it is / why sign up / how to sign up, from the official site', () => {
  assert.deepEqual(STEPS.map(s => s.id), ['what', 'why', 'how']);
  for (const s of STEPS) { assert.ok(s.lines.length >= 3 && s.lines.length <= 5, s.id); for (const l of s.lines) assert.ok(l.length > 10 && l.length < 140, l); }
  const all = STEPS.flatMap(s => s.lines).join(' ');
  for (const w of ['July 4, 2026', 'wallet-to-wallet', 'No platform fee', 'Register as a Recipient', 'Register as a Contributor', 'dedicated wallet']) assert.ok(all.includes(w), w);
  assert.match(DISCLAIMER, /Flatiron Solutions LLC/); assert.match(DISCLAIMER, /Not affiliated with the U\.S\. government/);
  assert.match(COIN_NOTE, /not required/);
});

test('lot #23 (across Powder Lane from the Outfit Store) is the one USA250 hall: tall, two street doors, not for rent', () => {
  const usa = VILLAGE_LOTS.filter(isUsaLot); assert.equal(usa.length, 1); const o = usa[0];
  assert.equal(o.n, USA250_LOT); assert.equal(o.n, 23); assert.equal(o.face, 'E'); assert.equal(o.lx0, -93.5); assert.equal(o.lx1, -76.6); assert.equal(o.lz0, -47); assert.equal(o.lz1, -27.4);
  assert.ok(USA_HALL.h >= 9 && USA_HALL.doorH >= 6.5 && USA_HALL.doorW >= 4.5, 'tall ceiling + tall doors');
  assert.ok(USA_HALL.h > VILLAGE_HALL.h + 2, 'ceiling far taller than a normal village hall');
  assert.ok(USA_HALL.doorH < USA_HALL.h - 1, 'the door fits under the ceiling');
  assert.ok(!VILLAGE_RENTALS.some(r => r && r.lot === 23) && !VILLAGE_RENTABLE.some(r => r && r.lot === 23));
  assert.equal(VILLAGE_RENTALS.filter(Boolean).length, VILLAGE_LOTS.length - 1);
  assert.equal(USA_LOT, o);
});

test('the hall frame + interact points sit inside lot #23, the desk spot faces the back wall', () => {
  const id = (x, z) => [x, z], fr = usaFrame(id); assert.ok(fr);
  const sp = interactSpots(id); assert.deepEqual(sp.map(q => q.id), ['usa250_din', 'usa250_chart']);
  for (const q of sp) { assert.equal(q.area, 'usa250'); assert.ok(q.x > -93.5 && q.x < -76.6 && q.z > -47 && q.z < -27.4, q.id + ' inside the lot'); assert.ok(q.r >= 2 && q.r <= 3.5); assert.match(q.label, /^E · /); }
});

test('the area registers its desk collider + two prompts and is in AREA_MODS', () => {
  assert.ok(AREA_MODS.includes(usaArea)); assert.equal(usaArea.id, 'usa250');
  const boxes = [], INTERACT = []; usaArea.register({ addBox: (...a) => boxes.push(a), addDeck() {}, INTERACT, townToWorld: (x, z) => [x, z] });
  assert.equal(boxes.length, 1); assert.deepEqual(INTERACT.map(q => q.id), ['usa250_din', 'usa250_chart']);
  assert.equal(typeof KEY_HOOK, 'object');
});

test('the chart board is the HQ "ours" board, but never touches WATCH_TOKENS / the boardfeed', () => {
  assert.deepEqual(WATCH_TOKENS.map(t => t.sym), ['SUNK', 'AHOY']);
  assert.equal(USA_BOARD.icon, 'ours'); assert.deepEqual(USA_BOARD.ours, ['USA250']); assert.equal(USA_BOARD.token, USA250); assert.equal(USA_BOARD.noTrades, true);
  const w = read('js/pumpfun/wallboards.js'); assert.match(w, /WATCH_TOKENS\.find\(t => t\.sym === sym\) \|\| board\.token/); assert.match(w, /board\.noTrades/);
  assert.ok(!/USA250/.test(read('supabase/functions/boardfeed/index.ts')), 'no server change in this branch');
});

const pair = { chainId: 'solana', dexId: 'pumpswap', pairAddress: '411CyzHx2Eo6doRmXKxWhnUekUqNF4ETKDCiJECuev8L', baseToken: { address: CA, symbol: 'USA250' }, quoteToken: { address: 'So11111111111111111111111111111111111111112', symbol: 'SOL' },
  priceUsd: '0.0002', marketCap: 200000, fdv: 200000, liquidity: { usd: 30000 }, volume: { h24: 250 }, priceChange: { h24: -3.4 } };
const res = (j, ok = true) => ({ ok, status: ok ? 200 : 429, json: async () => j });
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }; };

test('feed: reads DexScreener + GeckoTerminal for the official mint only while near, at most every 60 s', async () => {
  const urls = []; let t = 1_000_000; const st = mem();
  const fetcher = async (u) => { urls.push(u); if (u.includes('dexscreener')) return res({ pairs: [pair] }); if (u.endsWith('/info')) return res({ data: { attributes: { holders: { count: 1087 } } } });
    return res({ data: { attributes: { ohlcv_list: [[1000, 0, 0, 0, 0.00021, 1], [2000, 0, 0, 0, 0.0002, 1]] } } }); };
  const f = makeUsaFeed({ fetcher, clock: () => t, storage: st });
  await f.tick(false); assert.equal(urls.length, 0, 'never reads when away');
  await f.tick(true); assert.ok(urls[0].endsWith('/latest/dex/tokens/' + CA)); assert.ok(urls.some(u => u.includes('/tokens/' + CA + '/info'))); assert.ok(urls.some(u => u.includes('/pools/' + pair.pairAddress + '/ohlcv/hour')));
  const p = f.state.prices.USA250; assert.equal(p.price, 0.0002); assert.equal(f.state.details.USA250.holders, 1087); assert.equal(f.state.details.USA250.chart.length, 2);
  const n = urls.length; t += 5000; await f.tick(true); assert.equal(urls.length, n, 'no re-read inside 60 s');
  t += USA_PRICE_MS; await f.tick(true); assert.equal(urls.length, n + 1, 'one DexScreener read per minute, details every 5 min');
  assert.ok(st.m.get('pfp_usa250_feed_v1'));
});

test('feed: offline never invents a figure; a saved snapshot is marked stale', async () => {
  const f = makeUsaFeed({ fetcher: async () => res({}, false), clock: () => 5, storage: mem() });
  await f.tick(true); assert.equal(f.state.prices.USA250, undefined); assert.equal(f.state.status.prices, 'Feed offline'); assert.equal(f.state.details.USA250.holders, null); assert.deepEqual(f.state.details.USA250.chart, []);
  const other = makeUsaFeed({ fetcher: async () => res({ pairs: [{ ...pair, baseToken: { address: 'So11111111111111111111111111111111111111112' } }] }), clock: () => 5, storage: mem() });
  await other.tick(true); assert.equal(other.state.prices.USA250, undefined, 'a pair for another mint is ignored');
});

test('feed: uses the boardfeed shared row first if the server ever carries USA250', async () => {
  let calls = 0; const now = 10_000_000;
  const f = makeUsaFeed({ fetcher: async () => { calls++; return res({}); }, clock: () => now, storage: mem(), shared: () => ({ prices: { USA250: { price: 0.0003, updated: now - 1000 } }, details: {} }) });
  await f.tick(true); assert.equal(calls, 0); assert.equal(f.state.prices.USA250.price, 0.0003); assert.equal(f.state.status.prices, 'Shared server cache');
});

test('no Post-branch file, battle.js, VERSION or service worker is touched by the USA250 code', () => {
  for (const f of SRC) { const s = read(f); assert.ok(!/from '\.\.\/(\.\.\/)?(dock\/index|islandMap|gamepad|onfoot\/battle)\.js'/.test(s), f); }
});

// [usa250 whitehouse] BANKSY t2773u "Maybe make it White House style with pillars"
import { USA_PORTICO } from '../js/island/village.js';
import { USA_DAIS } from '../js/island/villageBuild.js';
test('White House porticos: four round columns per door, clear of both 5 x 7 m doorways and the plaza stair lane, inside the lot', () => {
  const P = USA_PORTICO, o = VILLAGE_LOTS.find(isUsaLot), half = P.plinth / 2;
  for (const Q of [P.front, P.side]) { assert.equal(Q.cols.length, 4); for (const c of Q.cols) assert.ok(Math.abs(c) - half >= USA_HALL.doorW / 2 + .3, 'column clear of the door: ' + c); assert.ok(Q.span > Math.max(...Q.cols.map(Math.abs)) + half); }
  assert.ok(P.front.out >= 1.0 && P.front.out <= 1.6, 'shallow Powder Lane portico'); assert.ok(P.front.at + half <= P.front.out);
  const cheekOuter = USA_HALL.side.w / 2 + .5 + .2; for (const c of P.side.cols) assert.ok(Math.abs(c) - P.side.pedestal / 2 > cheekOuter, 'pedestal clear of the stair cheeks');
  assert.ok(P.colTop > USA_HALL.doorH + .5 && P.colTop < P.archTop && P.archTop < P.friezeTop && P.friezeTop < P.corniceTop);
  assert.ok(P.sign.y - P.sign.h / 2 >= P.archTop - .01 && P.sign.y + P.sign.h / 2 <= P.friezeTop + .01, 'the DIN sign rests on the frieze');
  const d = (o.lx1 - o.lx0) - .1; assert.ok(P.side.span < d / 2, 'plaza portico stays within the lot (no overlap with lot 22)');
  const w = (o.lz1 - o.lz0) - .1; assert.ok(P.front.span < w / 2, 'Powder Lane portico stays within the lot frontage (no overlap with lot 20)');
  assert.ok(USA_DAIS.u0 > USA_HALL.doorW / 2 + 1 && USA_DAIS.v0 > USA_HALL.side.w / 2 + .3, 'corner daises clear of both door lanes');
});
test('White House look: no village shutters / red gable / stone on #23, porticos + colliders in the builder', () => {
  const s = read('js/island/villageBuild.js');
  assert.match(s, /if \(!o\.usa\) \{[\s\S]*?villageHouse\(o, ph\)[\s\S]*?continue;[\s\S]*?usaHall\(\{ k,/);
  assert.match(s, /WM = PLASTER, stone = USA_WHITE/); assert.match(s, /for \(const c of FP\.cols\) wallBox/); assert.match(s, /for \(const c of SP\.cols\) wallBox/); assert.match(s, /_portico'/);
  assert.match(read('js/island/areas/usa250.js'), /USA_PORTICO\.sign/);
});
