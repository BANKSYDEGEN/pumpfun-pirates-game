// [Timothy] THE GOLDEN DOUBLOON CASINO (#47, BANKSY via Emerly): static data, pure (no three.js) so the map, the terrain and tests can read it.
// A walk-in pirate casino on Main Street's east row between the SQUAD HALL (#33) and the UPGRADE SHOP (#5). Model: tools/casino_blender/build_casino.py
// -> assets/island/casino_hall.glb (+ _low). Town-local frame (js/island/coast.js): lx along the waterfront (Main Street centre lx 0, the east row's
// building line lx 14), +lz out to sea. Building frame (Blender): x = lz - CZ, y = lx - CX (front = -y = the street). &casino=0 = no casino at all.
// Booty only: every amount reads 100 Booty (no currency signs, no tickers, nothing but Booty).
import { CLUB_ROOMS,LIFT } from './casinoClub.js';
import { COAST_ON } from './coast.js';

const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
export const CASINO_ON = COAST_ON && !(Q && Q.get('casino') === '0');
export const CLUB_ON = CASINO_ON && Q?.get('club') !== '0' && !['0','1'].includes(Q?.get('plaza'));
export const LIVE_ROULETTE_ON = !(Q && Q.get('liveroulette') === '0');

const CX = 21.25, CZ = -50.4, W = 16.7, D = 14.5;
export const CASINO_Y = 2.72;                 // the walk deck inside (= the plank floor; Main Street outside the arch is 2.69)
export const CASINO_FLAT = 2.69;              // terrain under the hall is lowered to the street level (never raised)
const town = (x, y) => ({ lx: +(CX + y).toFixed(3), lz: +(CZ + x).toFixed(3) });

export const CASINO_HALL = {
  id: 'casino', n: 47, name: 'THE GOLDEN DOUBLOON', label: 'CASINO', storeys: 3,
  lx: CX, lz: CZ, w: W, d: D, ly: -Math.PI / 2,                                   // faces -lx (Main Street), like the Squad Hall
  rect: { lx0: CX - D / 2, lx1: CX + D / 2, lz0: CZ - W / 2, lz1: CZ + W / 2 },     // lx 14 .. 28.5, lz -58.75 .. -42.05
  inner: { lx0: 14.7, lx1: 27.9, lz0: -58.2, lz1: -42.6 },                        // the gaming hall inside the walls
  arch: { lx: 14, lz: CZ, w: 5.0, open: 4.8, h: 4.4 },                            // the open arch (colliders leave 4.8 m clear)
  floorY: CASINO_Y, ceil: 8.2+(CLUB_ON?LIFT:0),   // [AAA] BANKSY t216u: the raised coffered ceiling (was 5.4)
  vault: { lx0: 14.7, lx1: 17.95, lz0: -58.2, lz1: -55.95 },                      // the treasure dais (solid): the old slope under that corner
};

// the four stations: table centre (at) + the E point on the players' side (e, 1.6-1.7 m from the table, >= 5.5 m from each other)
export const CASINO_TABLES = [
  { id: 'casino_blackjack', game: 'blackjack', title: 'PIRATE BLACKJACK', label: 'E · PIRATE BLACKJACK', at: town(-5.6, -1.4), e: town(-4.0, -1.4), r: 2.4 },
  { id: 'casino_roulette', game: 'roulette', live: true, title: 'LIVE ROULETTE', label: 'E · LIVE ROULETTE', at: town(5.6, -1.4), e: town(4.0, -1.4), r: 2.4 },   // [Emerly] the shared table (js/casino/liveTable.js)
  { id: 'casino_dice', game: 'dice', title: "DEAD MAN'S DICE", label: "E · DEAD MAN'S DICE", at: town(-5.7, 4.2), e: town(-4.0, 4.2), r: 2.4 },
  { id: 'casino_slots', game: 'slots', title: 'TREASURE SLOTS', label: 'E · TREASURE SLOTS', at: town(7.3, 4.2), e: town(5.6, 4.2), r: 2.4 },
];
// [v378] BANKSY t1984u/t1985u: THE HIGH SEAS ROOM, the wing straight back through an arch in the hall's back wall into the walled yard
// (rework flag "expand casino to here"). Building frame x -8 .. 8, y 7.25 .. 33.5 (tools/casino_blender/build_casino.py WX / WYE).
// One game per table: every table / slot machine is its own station (no game tabs at any table).
export const CASINO_WING = {
  rect: { lx0: CX + D / 2, lx1: CX + 33.5, lz0: CZ - 8, lz1: CZ + 8 },               // lx 28.5 .. 54.75, lz -58.4 .. -42.4
  inner: { lx0: CX + D / 2 - 0.6, lx1: CX + 32.9, lz0: CZ - 7.45, lz1: CZ + 7.45 },  // the walk deck (starts under the back arch)
  chand: [9.0, 13.9, 19.7, 25.0],                                                     // aisle chandeliers (building y): warm lights under them
};
const WT_ = (game, n, x, y, ex, title) => ({ id: `casino_${game}_${n}`, game, title, label: `E · ${title}`, at: town(x, y), e: town(ex, y), r: 2.2, wing: true, ...(game === 'roulette' ? { live: true, title: 'LIVE ROULETTE ' + 'I'.repeat(n), label: 'E · LIVE ROULETTE ' + 'I'.repeat(n) } : {}) });   // [Emerly casino3d] the wing roulette tables join the shared live round
const WING_SLOTS = [];
{ let k = 2; for (const [x, y] of [[-6.95, 27.4], [6.95, 27.4]]) for (const dy of [-1.3, 0, 1.3]) { const s = x < 0 ? -1 : 1;
  WING_SLOTS.push({ id: `casino_slots_${k}`, game: 'slots', title: 'TREASURE SLOTS', label: 'E · TREASURE SLOTS', at: town(x, y + dy), e: town(x - s * 1.55, y + dy), r: 0.6, wing: true }); k++; } }
export const CASINO_WING_TABLES = [
  WT_('blackjack', 2, -5.4, 11.0, -3.15, 'FIVE-SEAT BLACKJACK'), WT_('roulette', 2, 5.2, 11.0, 3.6, 'BUCCANEER ROULETTE II'),
  WT_('dice', 2, -5.2, 16.8, -3.5, "SHARED DICE"), WT_('blackjack', 3, 5.4, 16.8, 3.15, 'PIRATE BLACKJACK III'),
  WT_('roulette', 3, -5.2, 22.6, -3.6, 'BUCCANEER ROULETTE III'), WT_('dice', 3, 5.2, 22.6, 3.5, "DEAD MAN'S DICE III"),
  ...WING_SLOTS,
];
export const CASINO_GAMES = CASINO_TABLES.map(t => t.game);

// Main Street grade in coast mode (js/island/hillStreet.js hallGround): the Squad Hall floor
export const streetGrade = (lz) => 3.0 + Math.max(0, -lz - 50) * 0.11;
// the Squad Hall's north strip: its floor rides this deck (the terrain row lz -60 under it is lowered for the casino's south bay)
export const SQUAD_NORTH_DECK = { lx0: 14.6, lx1: 27.9, lz0: -64, lz1: -59.6 };

// foot.js coastH (after hallGround): flatten the terrain grid under the hall to the street level. The grid points are lx = 14, 18 .. 30
// and lz = -44 .. -56 (step 4); row lz -60 (under the Squad Hall's north wall) is lowered for lx 18 .. 26 (+ 30 a little) so its slope
// never pokes through the casino floor; (14, -60) stays: Main Street keeps its grade (the treasure dais covers that corner inside).
export function casinoGround(lx, lz, h) {
  if (!CASINO_ON) return h;
  if(CLUB_ON) {
    // Clear the grade beneath the direct stair to the blackjack aisle.
    if(lx>17.5&&lx<26.5&&lz>-64.21&&lz<-63.79)return Math.min(h,3.62);
    // Four metre terrain samples include the neighbouring row on each edge.
    if(lx>29.8 && lx<46.2 && lz>-68.2 && lz<-59.8)return Math.min(h,CASINO_FLAT);
    if(lx>13.8 && lx<30.2 && lz<-63.8 && lz>-84.2)return Math.min(h,5.24);
    if(lx>29.8 && lx<46.2 && Math.abs(lz+72)<.2)return Math.min(h,5.19);
  }
  if (lx > 13 && lx < 31 && lz > -57 && lz < -43) return Math.min(h, CASINO_FLAT);
  if (lx > 30.5 && lx < 57 && lz > -57 && lz < -43) return Math.min(h, CASINO_FLAT);   // [v378] the wing
  if (lz > -61 && lz < -59) { if (lx > 17 && lx < 27) return Math.min(h, CASINO_FLAT); if (lx > 29 && lx < 31) return Math.min(h, 2.78); if (lx > 33 && lx < 55) return Math.min(h, CASINO_FLAT); }
  return h;
}
// no grass / foliage in the hall (town-local)
const inR = (R, lx, lz, m) => lx > R.lx0 - m && lx < R.lx1 + m && lz > R.lz0 - m && lz < R.lz1 + m;
export const casinoClear = (lx, lz) => CASINO_ON && (inR(CASINO_HALL.rect, lx, lz, 0.5) || inR(CASINO_WING.rect, lx, lz, 0.5) || (CLUB_ON && CLUB_ROOMS.some(r=>inR(r.rect,lx,lz,.5))));
// js/island/coliseum.js NEW_STORES (&colirent=1 only): a store whose footprint overlaps the casino is not built (like the Squad Hall's squadOverlap)
export const casinoOverlap = (lx0, lx1, lz0, lz1) => { if (!CASINO_ON) return false; return [CASINO_HALL.rect, CASINO_WING.rect, ...(CLUB_ON?CLUB_ROOMS.map(r=>r.rect):[])].some(R => lx0 < R.lx1 && lx1 > R.lx0 && lz0 < R.lz1 && lz1 > R.lz0); };
// A prompt / INTERACT entry → its casino game ('blackjack' | 'roulette' | 'dice' | 'slots'), or null when it is not a casino table.
// js/dock/index.js and js/island/main.js open js/casino/ui.js on that game.
let LAST_STATION = null;
export const lastCasinoStation = () => LAST_STATION;   // [Emerly casino3d] which table E was pressed at (js/casino/ui.js puts the 3D play there)
export function casinoInteract(q) {
  const id = typeof q === 'string' ? q : String(q?.id || q?.kind || q?.src?.id || '');
  if(CLUB_ON && /^club_(draw_[12]|bess|tap)$/.test(id)){LAST_STATION=id;return id.startsWith('club_draw')?'draw':'bar';}
  const m = /^casino_(blackjack|roulette|dice|slots)(?:_\d+)?\b/.exec(id);   if (!m) return null; LAST_STATION = (/^casino_[a-z]+(?:_\d+)?/.exec(id) || [id])[0];   // [v378] wing tables: casino_blackjack_2 ...
  if (typeof q === 'object' && (q.live || q.src?.live) && LIVE_ROULETTE_ON) return 'liveroulette';   // [Emerly] LIVE ROULETTE (?liveroulette=0 = the classic table)
  const g = typeof q === 'object' ? (q.game || q.src?.game) : null; return CASINO_GAMES.includes(g) ? g : m[1];
}
