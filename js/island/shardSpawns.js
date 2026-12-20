// [story-missions] DAILY IDOL SHARD SPAWNS: pure data + the per-day pick (no three.js, unit-tested). Built in the world by js/dock/idolShards.js.
// BANKSY t399u/t400u (Nov 29): "Leave a few shards on map too to find, but have them change locations" · "Like 50 spawn points but only 5 spawn per day".
import { insideSafeZone } from './safeZones.js';

const Q = typeof location !== 'undefined' ? location.search : '';
export const MAP_SHARDS_ON = !/[?&]shards=0(&|$)/.test(Q);
export const PER_DAY = 5;
export const SERVER_SPOTS = 7;                // jungle_shard_0..6 (edge SHARD_SPOT_RE)
export const MAP_SPOT = (i) => 'jungle_shard_' + i;   // i = 0..PER_DAY-1

export const today = () => new Date().toISOString().slice(0, 10);

// [name, fx, fz] foot frame. Names are the island's own place labels (the nearest POI / map landmark).
export const SPAWNS = [
  ['Sandbar lighthouse', -744.5, -442], ['Skull Peak treasure cave', 80.5, 175], ['Gallows hill + ruins', 110.5, -327], ['Waterfall + lagoon', -201.5, -189],
  ['Dig site 1', -347, 170.5], ['Dig site 2', -21, 436], ['Dig site 3', 403, -460], ['Dig site 4', -325, -580], ['Dig site 5', 424.5, 94.5], ['Dig site 6', -619, -258],
  ['Dig site 16', -448, 418], ['Dig site 17', -318, 545], ['Dig site 18', 417, 548], ['Dig site 19', 555, -410], ['Dig site 20', -143, -755], ['Dig site 21', -489, 415],
  ['Dig site 22', -323, 588], ['Dig site 23', 432, 587], ['Dig site 24', 573, -441.5], ['Dig site 25', -471, 452], ['Dig site 26', -358, 555], ['Dig site 27', -278, 554],
  ['Town gate', -434, -81], ["Grandpa Gill's fishing dock", -200.5, -68.5], ['Grotto behind the falls', -208.5, -189], ['Stepping stones', -262, -154.5],
  ['Jungle trailhead', 9, -401.5], ['Jungle temple ruins', 50, -447.5], ['High ledge', 52, -479], ['Ruin Steps (Gallows Hill, west)', 73, -357],
  ['Ruin Steps (Gallows Hill, east)', 154, -307], ['The Overlook', -252.5, -290.5], ['Ridge View', -135.5, -350.5], ['Ruin Steps', -15, -400],
  ['Rope bridge (north approach)', 14, -51], ['Hilltop Fort', -417.5, -55], ['Fort stair', -433.5, -62], ['Cottage neighborhood', -376, -135],
  ['High rope bridge: plateau path', -274, -71.5], ['Fountain plaza', -415.5, -77.5], ["Pirates' Climb stairs", -420, -105], ["Pirates' Climb stairs (lower)", -410.5, -111],
  ['High rope bridge: plateau end', -284, -72.5], ['Pumpfun Pirates HQ', -582, -105], ['Ship Store', -608, -64.5], ['Cannon Headland', -678, 70],
  ['Sword Pit', -535, -29], ['Musket Range', -489.5, -36], ["Mossbeard's Outpost", 4, -386.5], ['Casino', -589, -75.5],
];

// deterministic per day: mulberry32 seeded by the date string; greedy pick with an 80 m spread (relaxed if it can't fill)
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hashDay = (d) => { let h = 2166136261; for (const c of String(d)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
// avoid = [[fx, fz], ...] (foot frame): no spawn within 15 m of those (the location quests' search spots), so two E prompts never overlap
function dayOrder(day, avoid) {
  const r = rng(hashDay('pfp-shards:' + day)), idx0 = SPAWNS.map((_, i) => i);
  for (let i = idx0.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx0[i], idx0[j]] = [idx0[j], idx0[i]]; }
  return idx0.filter(i => !avoid.some(([x, z]) => Math.hypot(SPAWNS[i][1] - x, SPAWNS[i][2] - z) < 15));
}
const distance = (a, b) => Math.hypot(SPAWNS[a][1] - SPAWNS[b][1], SPAWNS[a][2] - SPAWNS[b][2]);
function choose(idx, n, spread) {
  for (let s = spread; s >= 0; s -= 20) { const out = [];
    for (const i of idx) { if (out.length >= n) break; if (out.every(o => distance(o, i) >= s)) out.push(i); }
    if (out.length >= n) return out; }
  return idx.slice(0, n);
}



// Retain the original slot of every legal selection: the server's daily claim
// keys are slots, not locations. Only replace a protected spot in its own slot.
export function pickDaySlots(day = today(), n = PER_DAY, spread = 80, avoid = [], harborProtected = () => false) {
  const order = dayOrder(day, avoid);
  const legal = new Set(order.filter(i => {
    const [, x, z] = SPAWNS[i];
    return !insideSafeZone(x, z) && !harborProtected(x, z);
  }));
  const slots = choose(order, n, spread).map(i => legal.has(i) ? i : null);
  const placed = slots.filter(i => i !== null);
  for (let slot = 0; slot < slots.length; slot++) {
    if (slots[slot] !== null) continue;
    const pool = order.filter(i => legal.has(i) && !placed.includes(i));
    // Only the distance preference can be relaxed, never the safe-zone check.
    for (let min = spread; ; min = Math.max(0, min - 20)) {
      const replacement = pool.find(i => placed.every(j => distance(i, j) >= min));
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

export function pickDay(day = today(), n = PER_DAY, spread = 80, avoid = [], harborProtected = () => false) {
  return pickDaySlots(day, n, spread, avoid, harborProtected).filter(i => i !== null);
}
