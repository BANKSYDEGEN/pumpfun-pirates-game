// [story-missions] DAILY IDOL SHARD SPAWNS: pure data + the per-day pick (no three.js, unit-tested). Built in the world by js/dock/idolShards.js.
// BANKSY t399u/t400u (Nov 29): "Leave a few shards on map too to find, but have them change locations" · "Like 50 spawn points but only 5 spawn per day".
import { pointInPoly } from './safeZones.js';

const Q = typeof location !== 'undefined' ? location.search : '';
export const MAP_SHARDS_ON = !/[?&]shards=0(&|$)/.test(Q);
export const PER_DAY = 5;
export const SERVER_SPOTS = 7;                // jungle_shard_0..6 (edge SHARD_SPOT_RE)
export const MAP_SPOT = (i) => 'jungle_shard_' + i;   // i = 0..PER_DAY-1

export const today = () => new Date().toISOString().slice(0, 10);

// [name, fx, fz] foot frame. Names are the island's own place labels (the nearest POI / map landmark).
const LEGACY_SPAWNS = [
  ['Sandbar lighthouse', -744.5, -442], ['Skull Peak treasure cave', 80.5, 175], ['Gallows Rum Works', 110.5, -327], ['Waterfall + lagoon', -201.5, -189],
  ['Dig site 1', -347, 170.5], ['Dig site 2', -21, 436], ['Dig site 3', 403, -460], ['Dig site 4', -325, -580], ['Dig site 5', 424.5, 94.5], ['Dig site 6', -619, -258],
  ['Dig site 16', -542, 565], ['Dig site 17', -318, 545], ['Dig site 18', 417, 548], ['Dig site 19', 555, -410], ['Dig site 20', -143, -755], ['Dig site 21', -552, 645],
  ['Dig site 22', -323, 588], ['Dig site 23', 432, 587], ['Dig site 24', 573, -441.5], ['Dig site 25', -440, 649], ['Dig site 26', -358, 555], ['Dig site 27', -278, 554],
  ['Town gate', -434, -81], ["Grandpa Gill's fishing dock", -200.5, -68.5], ['Grotto behind the falls', -208.5, -189], ['West lagoon bank', -262, -154.5],
  ['Jungle trailhead', 9, -401.5], ['Sunken Ruins', 50, -447.5], ['High ledge', 52, -479], ['Gallows Valley west gate', 73, -357],
  ['Gallows Valley east gate', 154, -307], ['The Overlook', -252.5, -290.5], ['Ridge View', -135.5, -350.5], ['Ruin Steps', -15, -400],
  ['Rope bridge (north approach)', 14, -51], ['Hilltop Fort', -417.5, -55], ['Fort stair', -433.5, -62], ['Cottage neighborhood', -376, -135],
  ['High rope bridge: plateau path', -274, -71.5], ['Fountain plaza', -415.5, -77.5], ["Pirates' Climb stairs", -420, -105], ["Pirates' Climb stairs (lower)", -410.5, -111],
  ['High rope bridge: plateau end', -284, -72.5], ['Pumpfun Pirates HQ', -582, -105], ['Ship Store', -608, -64.5], ['Cannon Headland', -678, 70],
  ['Sword Pit', -535, -29], ['Musket Range', -489.5, -36], ["Mossbeard's Outpost", 4, -386.5], ['Casino', -589, -75.5],
];

// UTC cutover keeps the live day's original receipt/placement mapping until midnight.
// Removed southwest islet coordinates above/below move to dry Pilly Island.
// Candidate indices, daily slot order and server receipts stay stable; today's
// only selected moved candidate is old dig25, still jungle_shard_0.
// If deploying after this date, verify the active day before changing the cutover.
// Slots are server daily IDs (not candidate indices); never reset or migrate claims.
export const SHARD_SURVEY_START = '2026-12-24';
// Updated actual terrain survey: dry, accessible verges, clear of both protected
// polygons, tree trunks, props, decks, paths and dig/shop/quest prompts.
export const SPAWNS = Object.freeze([
  Object.freeze(["Northern Sandbar", -158, -760]),
  Object.freeze(["Northwest Island", -342, -576]),
  Object.freeze(["Crimson Light, western bank", 546, -424]),
  Object.freeze(["Crimson Light, south shore", 578, -432]),
  Object.freeze(["Southstar Light", 418, 568]),
  Object.freeze(["Southstar Islet, northern bank", 410, 536]),
  Object.freeze(["Southern coastline east of the Blacksmith", 202, 496]),
  Object.freeze(["Pilly Island, northern meadow", -334, 528]),
  Object.freeze(["Pilly Island, southern shore", -342, 600]),
  Object.freeze(["Pilly Island, west shore", -382, 552]),
  Object.freeze(["Pilly Island, east shore", -278, 560]),
  Object.freeze(["Pilly Island, northwest shore", -512, 540]),
  Object.freeze(["Pilly Island, southwest shore", -526, 647]),
  Object.freeze(["Slope north of the Blacksmith", 130, 503]),
  Object.freeze(["South bank by the Blacksmith", 146, 552]),
  Object.freeze(["Blue Rook, forest clearing", -475, -382]),
  Object.freeze(["Blue Rook, western ridge", -534, -408]),
  Object.freeze(["Blue Rook, eastern ridge", -438, -384]),
  Object.freeze(["Red Rook, forest clearing", 242, -441]),
  Object.freeze(["Red Rook, western ridge", 194, -456]),
  Object.freeze(["Red Rook, eastern ridge", 298, -392]),
  Object.freeze(["Temple Jungle, ruins verge", 34, -448]),
  Object.freeze(["Temple Jungle, northern ledge", 34, -480]),
  Object.freeze(["Mossbeard’s Outpost, west verge", -6, -384]),
  Object.freeze(["Jungle trailhead, western bank", -46, -408]),
  Object.freeze(["Ridge View, east verge", -134, -328]),
  Object.freeze(["The Overlook, north slope", -246, -320]),
  Object.freeze(["Waterfall Hill, summit verge", -182, -256]),
  Object.freeze(["Waterfall Hill, western ridge", -294, -240]),
  Object.freeze(["Gill’s Lagoon, north bank", -262, -168]),
  Object.freeze(["Gill’s Lagoon, east bank", -134, -144]),
  Object.freeze(["Gill’s Lagoon, pier approach", -230, -72]),
  Object.freeze(["High Bridge, plateau verge", -302, -56]),
  Object.freeze(["Gallows Rum Works, western bank", 98, -328]),
  Object.freeze(["Gallows Valley, east gate", 170, -312]),
  Object.freeze(["Crimson Trail, north foothill", 250, -256]),
  Object.freeze(["Rope Bridge, south approach", 36, -130]),
  Object.freeze(["Rope Bridge, north verge", 42, -8]),
  Object.freeze(["Crimson Trail, eastern ridge", 362, -176]),
  Object.freeze(["Crimson Trail, eastern riverbank", 282, -96]),
  Object.freeze(["Thornwatch, northern verge", 322, 40]),
  Object.freeze(["Thornwatch, southern fork", 226, 120]),
  Object.freeze(["Thornwatch, eastern hillside", 354, 88]),
  Object.freeze(["Doubloon Trail, Skull Peak approach", 53, 154]),
  Object.freeze(["East Skull foothills", 202, 216]),
  Object.freeze(["Skull Peak, western clearing", 82, 194]),
  Object.freeze(["Smugglers’ Cove, western shore", 210, 304]),
  Object.freeze(["Smugglers’ Cove, eastern ridge", 298, 256]),
  Object.freeze(["Doubloon Trail, southern forest", -62, 336]),
  Object.freeze(["Western coastal clearing", -342, 176]),
]);
export const spawnsForDay = (day = today()) => day < SHARD_SURVEY_START ? LEGACY_SPAWNS : SPAWNS;

// deterministic per day: mulberry32 seeded by the date string; greedy pick with an 80 m spread (relaxed if it can't fill)
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hashDay = (d) => { let h = 2166136261; for (const c of String(d)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
// avoid = [[fx, fz], ...] (foot frame): no spawn within 15 m of those (the location quests' search spots), so two E prompts never overlap
function dayOrder(day, avoid, pool) {
  const r = rng(hashDay('pfp-shards:' + day)), idx0 = pool.map((_, i) => i);
  for (let i = idx0.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx0[i], idx0[j]] = [idx0[j], idx0[i]]; }
  return idx0.filter(i => !avoid.some(([x, z]) => Math.hypot(pool[i][1] - x, pool[i][2] - z) < 15));
}
const distance = (pool, a, b) => Math.hypot(pool[a][1] - pool[b][1], pool[a][2] - pool[b][2]);
function choose(idx, n, spread, pool) {
  for (let s = spread; s >= 0; s -= 20) { const out = [];
    for (const i of idx) { if (out.length >= n) break; if (out.every(o => distance(pool, o, i) >= s)) out.push(i); }
    if (out.length >= n) return out; }
  return idx.slice(0, n);
}



// Retain the original slot of every legal selection: the server's daily claim
// keys are slots, not locations. Only replace a protected spot in its own slot.
export function pickDaySlots(day = today(), n = PER_DAY, spread = 80, avoid = [], harborProtected = () => false, eligible = () => true) {
  const pool = spawnsForDay(day), survey = pool === SPAWNS;
  const order = dayOrder(day, avoid, pool);
  const legal = new Set(order.filter(i => {
    const [, x, z] = pool[i];
    // Fixed protected polygon, even in admin PvP events.
    return !pointInPoly(x, z) && !harborProtected(x, z) && (!survey || eligible(x,z));
  }));
  const slots = choose(order, n, spread, pool).map(i => legal.has(i) ? i : null);
  const placed = slots.filter(i => i !== null);
  for (let slot = 0; slot < slots.length; slot++) {
    if (slots[slot] !== null) continue;
    const candidates = order.filter(i => legal.has(i) && !placed.includes(i));
    // Only the distance preference can be relaxed, never the safe-zone check.
    for (let min = spread; ; min = Math.max(0, min - 20)) {
      const replacement = candidates.find(i => placed.every(j => distance(pool, i, j) >= min));
      if (replacement !== undefined) {
        slots[slot] = replacement;
        placed.push(replacement);
        break;
      }
      if (min === 0) break;
    }
  }
  return slots;
}

export function pickDay(day = today(), n = PER_DAY, spread = 80, avoid = [], harborProtected = () => false, eligible = () => true) {
  return pickDaySlots(day, n, spread, avoid, harborProtected, eligible).filter(i => i !== null);
}
