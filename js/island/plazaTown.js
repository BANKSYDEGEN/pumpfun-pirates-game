import { GUILD_PET } from './guildSwitch.js';
import { gfxFlags } from '../phoneMode.js';
import { berthLabel } from '../dock/berthLabels.js';
import { ladderCatalog } from '../dock/ladders.js';
import { BOARDWALK as BEACH_BOARDWALK, FOOT_SWIM } from './coast.js';
import { VILLAGE_ON } from './village.js';
import { hqParts, hqLadderParts, petShellParts, gableVertices } from '../pumpfun/model.js';
import { hqNewParts } from '../pumpfun/hqBuildingModel.js';
import { HQ_ROOF, HQ_LADDER, HQ_TOWERS } from '../pumpfun/site.js';
import { HQ, HQ_WALLS, HQ_OUTWORKS, HQ_TRENCH, TOKEN_BOARD_SPOTS, PET_SHOP, PET_LOT, PET_STORE, PET_WALLS, PET_PROPS, petFloor, HQ_WALK_DECKS } from '../pumpfun/site.js';
import { TRADE_ROW_ON, registerTradeRow } from './tradeConfig.js';
import { SHIP_STORE, buildShipStore } from './shipStore.js';
import { OUTFIT_STORE, outfitWalls, outfitRooms } from './outfitStore.js';   // [outfit-store] Clothes + Accessories = one building
// [Timothy] PUMPFUN PIRATES island plaza v2 = the HERO AREA (PHASE 1 BLOCKOUT). BANKSY: "Port Royal-style harbor town", main
// look ref brand/requests/plaza_ref/port_royal_hero_banksy.jpg ("Like that"). Behind ?plaza=2: without the flag nothing here
// runs and the v103 plaza + the 7 old berths are untouched. (&pvships=1 adds the ship-footprint boxes for layout review.)
//
// MODULE CONTRACT (so later island areas can attach to it):
//   PLAZA          one config object: frame, bounds, connectors, berths, jetties, storefronts, billboard slots, props
//   plazaGround()  the only terrain edit (dock corner apron), called from js/island/foot.js coastH
//   buildPlazaV2() geometry, into foot.js's merged toon kit (same palette / outlines / surface layers as the island)
//   buildPlazaSigns() + buildBerthPreview()  the only extra meshes (1 draw call each)
//   harborParts()  berths / walkable decks / ship colliders / spawn for js/dock/layout.js (the game's docking + on-foot)
// Everything is in the TOWN-LOCAL frame of js/island/coast.js: lx along the waterfront (west -> east), +lz out to sea,
// quay edge lz = 0, quay top CO.QUAY.y (2.6), boardwalk deck top 2.95. Nothing outside PLAZA.bounds is touched except the
// connectors' seams (listed below), so a redesigned neighbour only has to meet a connector at its x / z / height.
//
// LAYOUT (sea at the bottom of the top-down shot), the ref's street-along-the-harbor:
//   lz -30 .. -42  LAND SIDE: 2-3 storey STONE buildings shoulder to shoulder (masonry, quoins, string courses; timber only
//                  for balconies, shutters, beams, sign brackets, awnings). West: CLOTHES SHOP · PET STORE · TOKEN HALL
//                  ($SUNK $AHOY $PUMP) · SHIP SHOP | MAIN STREET mouth (lx -1..13) | east: UPGRADE SHOP · CREW SHOP ·
//                  TOKEN HALL 2 ($HQ $RETARDIO + TRENDING row upstairs) · TOKEN EXCHANGE (unchanged) · house · tower
//   lz -30 .. -20  MARKET STREET along the harbor: walk-up counters, carved hanging signs on iron brackets, lamps, tavern tables
//   lz -20 .. -14  canvas-awning produce stalls + carts, facing the shops (open at Main Street, so the axis reads to the sea)
//   lz -14 ..   0  quay promenade: STORM HUNT + ARENA boards (unchanged, face the berths), palms, cargo between jetty roots
//   lz   0 ..  56  5 JETTIES x 2 = 10 BERTHS (full-size ships side by side, bows to sea), approach lane lz 66+
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ON_PORTAL } from '../config.js';
import { TOKENX_ON, HALL_BOARDS_ON, hallTokenHidden } from './coast.js';   // [v240] kill switches: &tokenx=1 kiosk, &hallboards=1 hall posters + TRENDING row
import { SHOPS_KIT, SHOP_PLACES, SHIP_STORE_PLACES, DOCKS_KIT, DOCK_PLACES } from './plazaShops.js';   // [Timothy] Blender storefront models (loaded before createFoot)
const PHONE_TEX = (() => { try { return matchMedia('(pointer: coarse)').matches || /[?&]quality=low/.test(location.search); } catch { return false; } })(); // [mobile-perf-2] phones: smaller runtime canvases
export { VILLAGE_ON, villageGround, villageRoadY, villageClear, VILLAGE_RENTALS, VILLAGE_LOTS, VILLAGE_ROADS } from './village.js';   // [post-village]
import { buildVillage } from './villageBuild.js'; export { buildVillagePools, buildVillageArt } from './villageBuild.js'; import { villageClear as vClear } from './village.js';
export { hillLot, hillClear, bigShop, rentLot, squadHall, hallGround, hallFront, squadOverlap } from './hillStreet.js';   // [Timothy] foot.js buildStreet: the Blender hill street lots (js/island/hillStreet.js)
export { buildPlazaShops, plazaShopsReady } from './plazaShops.js';
export { clubPlaced, casinoSite, casinoGround, casinoClear, casinoOverlap } from './casino.js';   // [Timothy] THE GOLDEN DOUBLOON CASINO (#47): foot.js terrain + buildStreet + grass hooks
export { CLUB_ON } from './casinoData.js';

const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
// PLAZA_V2_DEFAULT = the build's default (flip to true to ship v2 as THE plaza); ?plaza=2 forces it on, ?plaza=1 forces the v103 plaza
export const PLAZA_V2_DEFAULT = true;   // [v146] BANKSY "Push new plaza": the harbor town is THE plaza; ?plaza=1 or ?plaza=0 = the old v103 plaza
export const PLAZA_V2 = (() => { const v = Q ? Q.get('plaza') : null; return v === '2' ? true : v === '1' || v === '0' ? false : PLAZA_V2_DEFAULT; })();
const SHOW_SHIPS = !!Q && Q.get('pvships') === '1';
const Y_QUAY = 2.6, Y_DECK = 2.95;
// the visible street = the top of foot.js's cobbled plaza slab (quay + 0.13); v2 walks ON it (a deck rect over the slab, the terrain
// under it lifted to 4 cm below), so feet stand on the cobbles, not 13 cm into them as on the v103 plaza
export const STREET_Y = Y_QUAY + 0.13, SLAB = { lx0: -54, lx1: 99, lz0: -54, lz1: 0 };

// ---- the full-size ship (measured in the game: upgradeVisuals.compileShip, every upgrade at VIII, pvp, Box3 of the mesh;
// tools/measure_ship.py -> screens/ship_footprint.txt): hull 44.12 x 10.37 m; with yards, bowsprit and stern gallery the
// footprint is 22.56 m wide, from 23.96 m aft to 33.69 m forward of the ship's origin (57.65 m overall).
export const SHIP = { hullLen: 44.12, beam: 10.37, yardW: 22.56, aft: 23.96, fwd: 33.69 };
// ---- berths: ships lie bow-out, side by side, at least 23 m centre to centre (yards 22.56 m); each jetty carries one ship
// on each side. [berth-halfback] t2442u: park halfway back from bc4faea9 (was shipOff 14.5 / shipLz 45;
// pre-change 13 / 35 → now 13.75 / 40). Largest hull keeps ~2.6 m side clearance and ~8 m stern-to-boardwalk.
// Neighbouring ships between jetties retain 23 m centre spacing (yards 22.56 m).
// ---- the WATERFRONT BOARDWALK (BANKSY "make dock the board walk all the way down"): one continuous timber deck over the water
// just outside the seawall (lz 0..8), from the old west boardwalk (lx -176, deck 2.95) to the mole (lx 100). It slopes 0.27 %
// down to street level by lx -55 and runs flat at street level from there; the land behind the sloped part is raised to the
// same heights (plazaGround), so the street meets the boardwalk along its whole length, every jetty roots into it at the same
// height, and walk height = visual height (layout.js gets it as short flat decks, < 1.5 cm off the slope).
export const BOARDWALK = { lx0: -176, lxS: -55, lx1: 100, lz0: 0, lz1: 8, yW: Y_DECK, yE: STREET_Y + 0.02 };
export const bwY = (lx) => { const B = BOARDWALK; return lx <= B.lx0 ? B.yW : lx >= B.lxS ? B.yE : B.yW + (B.yE - B.yW) * (lx - B.lx0) / (B.lxS - B.lx0); };
// Flush splayed apron where the two different-width waterfront decks meet.
const JOIN_X = BOARDWALK.lx0, JOIN_REACH = 6;
const westJoin = BEACH_BOARDWALK, eastJoin = BOARDWALK;
export const BOARDWALK_JOIN = Object.freeze([
  Object.freeze({ a:JOIN_X-JOIN_REACH, b:JOIN_X, minA:westJoin.lz0, minB:westJoin.lz0, maxA:westJoin.lz1, maxB:eastJoin.lz1, side:'water', inner:westJoin.lz1, ya:westJoin.y+.15, yb:eastJoin.yW }),
  Object.freeze({ a:JOIN_X, b:JOIN_X+JOIN_REACH, minA:westJoin.lz0, minB:eastJoin.lz0, maxA:eastJoin.lz1, maxB:eastJoin.lz1, side:'shore', inner:eastJoin.lz0, ya:eastJoin.yW, yb:bwY(JOIN_X+JOIN_REACH) }),
]);
export const JETTY = { w: 12, lz0: BOARDWALK.lz1, lz1: 59, shipOff: 13.75, shipLz: 40 }; // [berth-halfback] t2442u: halfway between pre-bc4faea9 (13/35) and v568 push (14.5/45)
// The legacy authoring datum stays intact for the baked plaques; the live
// shared name board/workshop sits between the boardwalk and inner ladder.
export const BERTH_WORKSHOP_LZ = BOARDWALK.lz1 + 3.5;
export const BERTH_SIGN_LZ = 35 - 18;
const JETTY_LX = [-150, -98, -46, 6, 58];                      // lx 6 = on the Main Street axis (arrival looks straight up it)
export const JETTIES = JETTY_LX.map((lx, i) => ({ id: 'J' + (i + 1), lx, y: +bwY(lx).toFixed(3), lz0: JETTY.lz0 }));   // timber, rooted flush in the boardwalk
export const BERTHS = JETTIES.flatMap((j, i) => [-1, 1].map((s, k) => ({ id: 'B' + (i * 2 + k + 1), jetty: j.id, lx: j.lx + s * JETTY.shipOff, lz: JETTY.shipLz, ly: 0,
  ashore: { lx: j.lx + s * (JETTY.w / 2 - 1.4), lz: JETTY.shipLz, y: j.y }, side: s })));
export const APPROACH = { lz0: JETTY.shipLz + SHIP.fwd + 0.3, lx0: Math.min(...BERTHS.map(b => b.lx)) - SHIP.yardW / 2, lx1: Math.max(...BERTHS.map(b => b.lx)) + SHIP.yardW / 2 };
export const keepOldPier = (lx) => lx < APPROACH.lx0 - 30;      // the v103 T-head piers outside the berth fan stay (art only)
export const clearOfJetties = (lx, pad = 0) => JETTIES.every(j => Math.abs(lx - j.lx) > JETTY.w / 2 + pad);
export const clearOfBerths = (lx, lz, pad = 0) => !(lz > 0 && lx > APPROACH.lx0 - pad && lx < APPROACH.lx1 + pad);

// ---- land side ----
export const FACADE_LZ = -30, ROW_D = 12, STALL_LZ = -17;
// storefronts: Blender GLBs already have open arches + dressed interiors (tools/plaza_blender/plaza_shops_blender.py).
// [v250] BANKSY 8:33 PM 'Move sword shop and other shop buttons inside the stores': walk-in like FISH MARKET / MARKETPLACE —
// hollow wall colliders (door gap), prompt on the shop floor (promptLz), not the street. vendor = js/shopCatalog.js VENDORS id.
// [v254] BANKSY 9:33 PM 'Move the crew shop, upgrade shop, pet shop, clothing store back outside cuz can't go inside those':
// Clothes / Pets / Upgrade / Crew go back outside (street prompt + solid footprint). [shipshop-fix] Ship too: walk-in was blocked by the GLB counter / awning-post colliders at the door (same as the four).
export const SHOPS_OUTSIDE = new Set(['shop_pets']);   // [outfit-store] Clothes is walk-in again (one building with Accessories) // [shipshop-fix] BANKSY 9:44 PM 'Ship shop doesn't work': Ship kept walk-in in v254, same blocked door as the other four
// [clothes-aaa] BANKSY t231u-t232u "3a upgrade clothing store" / "make them walk in stores and make them deeper" + [outfit-store] 5:52 PM
// "Combine clothing and accessories stores, make it 2 different areas of store tho": Clothes + Accessories are ONE 20 m x 18 m walk-in
// (js/island/outfitStore.js OUTFIT_STORE, lx -54 .. -34, lz -30 .. -48), floor = the street (no step), no street counters. Each area's
// prompt stands in front of its own counter at the back (lz -43.4); the props' colliders ride in the GLB extras.
export const CLOTHES_ROOM = Object.freeze({ depth: OUTFIT_STORE.depth, promptLz: OUTFIT_STORE.promptLz, ceil: OUTFIT_STORE.ceil, room: Object.freeze(outfitRooms()[0]) });
// [v250] walk-in wall colliders (town-local [lx, lz, w, d]): back wall, two side walls, the two front piers either side of the door;
// [clothes-aaa] s.depth = a deeper room (the front stays on FACADE_LZ)
export function walkInWalls(s) {
  const w = s.w, d = s.depth || ROW_D, hw = w / 2, hd = d / 2, t = 0.5, DOOR = Math.min(w * 0.66, w - 2.6), pier = hw - DOOR / 2, px = DOOR / 2 + pier / 2, cz = FACADE_LZ - hd, out = [];
  out.push([s.lx, cz - hd + t / 2, w + 0.6, t + 0.6]); for (const sx of [-1, 1]) { out.push([s.lx + sx * (hw - t / 2), cz, t + 0.6, d + 0.6]); out.push([s.lx + sx * px, cz + hd - t / 2, pier + 0.3, t + 0.6]); }
  return out;
}
export const CAM_ROOMS = [];   // [clothes-aaa] indoor camera boxes (foot-world frame, filled by buildPlazaV2): js/dock/world.js camClamp
export const ACCESSORIES_ROOM = Object.freeze({ counter: Object.freeze({ x: 0, z: -1.6, w: 5.4, d: 1.1 }), promptLz: FACADE_LZ - 5.5 });
// Swap the complete fitted storefronts, not only their prompts: baked cages, keeper, signs,
// colliders and accessory racks follow the same ID/anchor used by layout and both maps.
export const STOREFRONTS = [
  { id: 'shop_clothes', name: 'CLOTHES SHOP', vendor: 'clothes', lx: -49, w: 10, fl: 3, v: 0, awn: 0xd8322f, label: 'CLOTHES SHOP · TOPS, PANTS, SHOES' },
  // Pets relocated to hill L4 (pumpfun/site.js); no old shell, keeper or collider here.
  { id: 'shop_ships', name: 'SHIP SHOP', vendor: 'ships', lx: 32, w: 10, mapHidden: true, fl: 3, v: 2, awn: 0x2a6df4, label: 'SHIP SHOP · SHIP SKINS' },
  { id: 'shop_upgrades', name: 'UPGRADE SHOP', vendor: 'ships', open: 'upgrades', mapHidden: true, lx: 20.5, w: 11, fl: 2, v: 3, awn: 0xffc93c, label: 'UPGRADE SHOP · SHIP UPGRADES' },
  { id: 'shop_crew', name: 'ACCESSORIES STORE', vendor: 'accessories', lx: -38.5, w: 9, fl: 2, v: 1, awn: 0x6a4fb3, label: 'ACCESSORIES STORE · HATS, JEWELRY & MORE' },   // Stable landmark ID; crew are already aboard, dressing is in the hull.
].map(s => ({ ...s, lz: FACADE_LZ + 0.7, ...(SHOPS_OUTSIDE.has(s.id) ? {} : { walkIn: true, promptLz: ACCESSORIES_ROOM.promptLz }), ...(OUTFIT_STORE.areas.some(a => a.id === s.id) ? { depth: OUTFIT_STORE.depth, promptLz: OUTFIT_STORE.promptLz, mapHidden: true, part: OUTFIT_STORE.id } : {}), ...(SHIP_STORE.counters.some(c => c.id === s.id) ? { depth: SHIP_STORE.depth, promptLz: SHIP_STORE.promptLz } : {}) }));   // [v250] mid-floor prompt; [outfit-store] two vendors, one building + one map pin; [v254] outside shops: street prompt lz+3.8 + solid footprint
// token halls: stone warehouses whose ground floor carries the walk-up billboards (the v103 billboard art + live MC strip +
// CA / DexScreener panel, just moved: foot.js PLAZA_TOKENS is remapped through TOKEN_SLOTS, so v144's HQ / RETARDIO follow)
export const HALLS = [{ id: 'hall_e', lx: 47, w: 18, fl: 2, trending: 5, market: true }];   // [v240] hall_e = the player MARKETPLACE (#7)
export const TOKEN_SLOTS = { SUNK: TOKEN_BOARD_SPOTS.SUNK.lx, AHOY: TOKEN_BOARD_SPOTS.AHOY.lx, PUMP: TOKEN_BOARD_SPOTS.PUMP.lx, HQ: 42.5, RETARDIO: 51.5 };
export const tokenSpot = sym => TOKEN_BOARD_SPOTS[sym] || { lx: TOKEN_SLOTS[sym], lz: FACADE_LZ + .6 };
export const TRENDING = { lx0: 39.5, lx1: 54.5, y: 6.6, n: 5 };   // upstairs row on hall_e: room for the coming trending boards
export const HOUSES = [   // [v248] the plaza tavern house (lx 66-74, decor) is inside the wider FISH MARKET now
  // [v247] house_e (#10, lx 77.9) is gone: the FISH MARKET (FISH_MARKET below) fills it + the harbor tower's spot (#11)
  ];
// Keep the public layout arrays for tools that inspect promenade access.
export const STALLS = [], CARTS = [], TAVERN_TABLES = [], CARGO = [];
// [v247] BANKSY 7:44 PM: the FISH MARKET is a walk-in shop on the row where #10 house_e (lx 74.4-81.4) + #11 the harbor tower (81.5-90.5) stood:
// lx 74.5-89.5 (0.5 m clear of the tavern), front on FACADE_LZ, ROW_D deep. The SELL FISH prompt is on the shop floor (lz -35.5, r 3).
// (v240: an open shed on the old Token Exchange + tavern-table spot, lx 64.25 lz -25.6; that spot has the tavern tables back)
export const FISH_MARKET = { lx: 73.2, lz: FACADE_LZ - ROW_D / 2, w: 32.6, d: ROW_D, promptLz: -35.5 };   // [v248] BANKSY 7:57 PM 'fill the gap': lx 56.9-89.5, from the MARKETPLACE (hall_e ends 56, plinth 56.3) to the v247 far end; absorbs the gap + the plaza tavern house (decor, #9)
export const FISH_HALL = true;   // foot.js: no harbor tower
// Weather only: share the ground-floor ceiling dimensions with the hall meshes.
const PLAZA_HALL_WALL = 0.5;
const MARKET_GROUND = 4.9, FISH_GROUND = 4.6;
const PLAZA_CEILING_OFFSET = 0.06, PLAZA_CEILING_THICKNESS = 0.1;
const hallWeather = (id, lx, w, d, ground) => ({
  id, lx0: lx-w/2+PLAZA_HALL_WALL, lx1: lx+w/2-PLAZA_HALL_WALL,
  lz0: FACADE_LZ-d+PLAZA_HALL_WALL, lz1: FACADE_LZ-PLAZA_HALL_WALL,
  y0: STREET_Y, ceil: STREET_Y+ground-PLAZA_CEILING_OFFSET-PLAZA_CEILING_THICKNESS/2,
});
export const PLAZA_WEATHER_HALLS = [
  ...HALLS.filter(h => h.market).map(h => hallWeather('marketplace', h.lx, h.w, ROW_D, MARKET_GROUND)),
  hallWeather('fishmarket', FISH_MARKET.lx, FISH_MARKET.w, FISH_MARKET.d, FISH_GROUND),
];
export const MARKET_DOOR = { lx: 47, lz: FACADE_LZ - 5.5 };   // [v248] the TRADE prompt inside the hall, mid-floor (walk in)   // [v240] the MARKETPLACE prompt at the hall_e entrance
export const PLAZA_PALM_ON = !(typeof location !== 'undefined' && /[?&]plazapalm=0(&|$)/.test(location.search));   // [Emerly] &plazapalm=0 hides palms and their collisions
export const PALM_SPOTS = [];   // [Emerly] [x, y, z, yaw, variant] world, filled by buildPlazaV2
export const PALMS = [[-56, -12], [-24, -9], [-3, -9], [15, -9], [44, -9], [76, -8], [92, -14], [-68, -10]];
export const LAMPS = [-54, -42, -30, -18, -4, 16, 28, 40, 52, 60, 93].map(lx => [lx, -20.4]);   // [v248] lx 64 -> 60 (clear of the wider FISH MARKET door at 73.2; on the street line like the others)   // [v247] lx 64 back (the old fish shed spot), lx 80 -> 93 (clear of the FISH MARKET door)   // [v240] lx 64 dropped: it stood in front of the FISH MARKET sign
export const CRANE = { lx: 40, lz: -2.2 };
export const DOCK = { deckEnd: BOARDWALK.lx0 };   // the v103 boardwalk stops where the v2 one starts (flush, same 2.95)
// BANKSY t303u "remove the 3 boards, the cart and the torches outside": the plaza in front of the PUMPFUN HQ gate is kept clear
export const HQ_PLAZA_CLEAR = (lx, lz) => lx > -45 && lx < 0 && lz > -30 && lz < -8;
export const plazaBoardOff = (sym) => !VILLAGE_ON && ['SUNK', 'AHOY', 'PUMP'].includes(sym);   // [v5] village: back on the Outfit wing
export const remapTokens = (list) => list.filter(t => TOKEN_SLOTS[t.sym] !== undefined).map(t => ({ ...t, ...tokenSpot(t.sym) }));
export const SPAWN = { lx: 6, lz: 50, ly: Math.PI };            // GO ASHORE fallback: the end of the Main Street jetty, facing town

export const PLAZA = {
  id: 'plaza-v2', frame: 'town-local (js/island/coast.js t2w / w2t)',
  bounds: { lx0: -176, lx1: 100, lz0: -56, lz1: 66 },             // land part lx -55..100 = the coast.js PLAZA flat
  connectors: [                                                    // where neighbouring areas attach (x, z, deck / ground height)
    { id: 'main_street', lx: 6, lz: -56, y: Y_QUAY, dir: 'inland', w: 14, note: 'js/island/foot.js STREET (lots from lz -68)' },
    { id: 'boardwalk_west', lx: -176, lz: 2, y: Y_DECK, dir: 'west', w: 8, note: 'coast.js BOARDWALK + the v103 piers P3/P4' },
    { id: 'shore_west', lx: -176, lz: -7, y: Y_DECK, dir: 'west', w: 14, note: 'raised shore strip behind the boardwalk (plazaGround)' },
    { id: 'mole_east', lx: BOARDWALK.lx1, lz: (BOARDWALK.lz0 + BOARDWALK.lz1) / 2, y: BOARDWALK.yE, dir: 'east', w: 8, note: 'Raised stone junction to the causeway lighthouse and Cannon Hill ramp' },
    { id: 'headland_east', lx: 100, lz: -30, y: Y_QUAY, dir: 'east', w: 40, note: 'tower + cliff battery' },
  ],
  ship: SHIP, boardwalk: BOARDWALK, jetty: JETTY, jetties: JETTIES, berths: BERTHS, approach: APPROACH,
  storefronts: STOREFRONTS, triggers: Object.fromEntries(STOREFRONTS.filter(s => s.trigger).map(s => [s.trigger, { id: s.id, lx: s.lx, lz: s.promptLz ?? (FACADE_LZ - 5.5) }])), halls: HALLS, tokenSlots: TOKEN_SLOTS, trending: TRENDING, spawn: SPAWN,
};

// v2 ground: the shore behind the sloped boardwalk (lx -176..-55, lz -14..0) is raised to the boardwalk's height, fading into the
// beach over 8 m inland and 10 m west, so street level = boardwalk level along the whole waterfront (east of -55 the quay
// already sits at street level)
// [post-petstore] &petold=1 = the old Blender L4 house (before shots)
export const PET_REWORK = !(typeof location !== 'undefined' && /[?&]petold=1/.test(location.search));
export function plazaGround(lx, lz, h) {
  if(lx>=(VILLAGE_ON?-43.9:-47.4)&&lx<=-34.4&&lz>=-57.4&&lz<=-48.0) h=Math.min(h,HQ.floor-.05);   // p8: paved yard behind the Outfit Store, level with the trench
  if(lx>=HQ.lx0-3&&lx<=HQ.lx1&&lz>=HQ.lz0-3&&lz<HQ.lz1){const o=Math.max(HQ.lx0-lx,HQ.lz0-lz,0),trench=lz<HQ_TRENCH.westLz+.2||lx>=HQ.lx0;h=Math.min(h,trench?(o<=HQ_TRENCH.w?HQ.floor-.05:h):HQ.floor-.05+(o<2?Math.ceil(o/.5)*.65:o*1.3));}   // whole footprint flat; west/back: paved trench behind a retaining wall (p3)   // [post-hq-castle] whole footprint
  const B = BOARDWALK, sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  if (lz <= 0.5 && lx > SLAB.lx0 - 4 && lx < SLAB.lx1 + 4 && lz > SLAB.lz0 - 4) {             // under the cobbled slab: 4 cm below its top
    const w = sm(SLAB.lx0 - 4, SLAB.lx0, lx) * (1 - sm(SLAB.lx1, SLAB.lx1 + 4, lx)) * sm(SLAB.lz0 - 4, SLAB.lz0, lz); h = h * (1 - w) + (STREET_Y - 0.04) * w; }   // [ground-lowres] flatten to 4 cm under the slab (was Math.max: filled holes but never cut hills, so earth stood in the plaza)
  if (lx < B.lx0 - 10 || lx > B.lxS + 1 || lz < -22 || lz > 0.5) return h;
  const w = sm(B.lx0 - 10, B.lx0, lx) * sm(-22, -14, lz); return h * (1 - w) + Math.max(h, bwY(lx) - 0.01) * w;
}
export const BW_SEGS = (() => { const out = [], B = BOARDWALK, n = 12, step = (B.lxS - B.lx0) / n;   // walkable flat pieces
  for (let i = 0; i < n; i++) { const a = B.lx0 + i * step; out.push([a, a + step, bwY(a + step / 2)]); } out.push([B.lxS, B.lx1, B.yE]); return out; })();

// game side (js/dock/layout.js, ?plaza=2): L(lx, lz) -> harbor [x, z]; yawW(ly) -> harbor yaw
export function harborParts(L, yawW) {
  const sea = (() => { const [a, b] = L(0, 0), [c, d] = L(0, 1); return { x: c - a, z: d - b }; })();
  const berths = BERTHS.map(b => { const [x, z] = L(b.lx, b.lz), [ax, az] = L(b.ashore.lx, b.ashore.lz);
    const [wx, wz] = L(b.ashore.lx, BERTH_WORKSHOP_LZ);
    const j = JETTIES.find(j => j.id === b.jetty), [ex, ez] = L(j.lx + b.side * JETTY.w / 2, b.lz), [nx, nz] = L(j.lx + b.side * (JETTY.w / 2 + 1), b.lz);
    return { id: b.id, x, z, edge: { x: ex, z: ez }, away: { x: nx-ex, z: nz-ez }, yaw: yawW(b.ly), len: SHIP.hullLen, beam: SHIP.beam, quay: false, ashore: { x: ax, z: az, y: b.ashore.y },
      workshopPost: { x: wx, z: wz },
      signBollards: [L(b.ashore.lx, BERTH_SIGN_LZ + 2), L(b.ashore.lx, BERTH_SIGN_LZ + 34)],
      bollards: [L(b.ashore.lx, b.lz - 16), L(b.ashore.lx, b.lz + 16)], out: sea }; });
  // Use the same tapered-section solver as the two western filler planks.
  // Along runs from a to b. The solver trims each side by .35 metres.
  // Finish exactly at the landward paving, keeping the old recovery margin
  // on the water side. Keep y and hw for legacy navigation tools.
  const decks = BW_SEGS.map(([a,b,y],i) => {
    const half=(BOARDWALK.lz1-BOARDWALK.lz0)/2;
    const [x,z]=L((a+b)/2,BOARDWALK.lz0+half);
    const section={minA:-half-.35,minB:-half-.35,maxA:half+.5,maxB:half+.5,ya:bwY(a),yb:bwY(b)};
    return {id:'bw2_'+i,x,z,yaw:yawW(Math.PI/2),hl:(b-a)/2,hw:half+.5,y,section,timber:.52};
  });
  for(const [i,j] of BOARDWALK_JOIN.entries()){
    const [x,z]=L((j.a+j.b)*.5,0);
    decks.push({id:'bw_join_'+i,x,z,yaw:yawW(Math.PI/2),hl:(j.b-j.a)*.5,section:j,timber:.22});
  }
  decks.push(...JETTIES.map(j => { const lz0 = j.lz0 - 1, [x, z] = L(j.lx, (lz0 + JETTY.lz1) / 2); return { id: 'jetty_' + j.id, x, z, yaw: yawW(0), hw: JETTY.w / 2, hl: (JETTY.lz1 - lz0) / 2, y: j.y, timber:.48 }; })); // root overlaps the boardwalk by 1 m
  const circles = []; for (const j of JETTIES) for (let lz = 4; lz <= JETTY.lz1; lz += 4) { const [x, z] = L(j.lx, lz); circles.push({ x, z, r: JETTY.w / 2 + 0.2, h: j.y + 2, pier: true }); }
  { const [x, z] = L((SLAB.lx0 + SLAB.lx1) / 2, (SLAB.lz0 + SLAB.lz1) / 2); decks.push({ id: 'plaza_slab', x, z, yaw: yawW(0), hw: (SLAB.lx1 - SLAB.lx0) / 2 + 0.35, hl: (SLAB.lz1 - SLAB.lz0) / 2, y: STREET_Y }); }
  const [sx, sz] = L(SPAWN.lx, SPAWN.lz);
  return { berths, decks, circles, spawn: { x: sx, z: sz, yaw: yawW(SPAWN.ly) } };
}

// sign labels: one canvas (brand font, carved boards, skull on the hanging ones) + one merged plane mesh
export function signList() {
  const S = STOREFRONTS.map(s => ({ key: s.id, text: s.id === 'shop_ships' ? 'SHIP SKINS' : s.id === 'shop_upgrades' ? 'SHIP UPGRADES' : s.name, col: '#ffdda0', bg: ({shop_clothes:'#592336',shop_crew:'#402451',shop_upgrades:'#693d1c',shop_ships:'#123955'})[s.id] || '#50311e', skull: true }));
  S.push({ key: SHIP_STORE.id, text: 'SHIP STORE', col: '#ffcd77', bg: '#243a54', skull: true });
  S.push({ key: OUTFIT_STORE.id, text: OUTFIT_STORE.name, col: '#ffcd77', bg: '#1c2840', skull: true });   // [outfit-store] procedural fallback board
  S.push({ key: 'market', text: 'MARKETPLACE', col: '#ffcd77', bg: '#5a3219', big: true, skull: true }, { key: 'fishmarket', text: 'FISH MARKET', col: '#ffffff', bg: '#14557d', big: true }); // [v240]
  if (!ON_PORTAL && HALL_BOARDS_ON) { S.push({ key: 'tok_HQ', text: '$HQ', col: '#ffcd77', bg: '#161616', big: true }, { key: 'tok_RETARDIO', text: '$RETARDIO', col: '#ffcd77', bg: '#161616', big: true });
    for (let i = 0; i < TRENDING.n; i++) S.push({ key: 'trend' + i, text: 'TRENDING #' + (i + 1), col: '#7cff6b', bg: '#161616' }); }
  S.push({ key: 'hall', text: 'HARBOR EXCHANGE HALL', col: '#ffcd77', bg: '#5a3219' }, { key: 'tavern', text: 'THE SUNK TAVERN', col: '#ffcd77', bg: '#5a3219', skull: true });
  for (const b of BERTHS) S.push({ key: 'berth_' + b.id, text: 'BERTH ' + berthLabel(b).slice(1), col: '#fff1d2', bg: '#3d2a1c' });
  return S;
}

// A shaped cloth replaces the rigid plank above the same storefront opening.
// Cook both sides into the existing plaza kit; no animated shader, cast light,
// additional mesh/material pass, texture request, or placement/collision change.
export function plazaAwningPanels({ width, depth, wallHeight, fall, panels, main, trim = 0xf1e4cc }) {
  const out = [];
  const N = 4, D = 3;
  for (let i = 0; i < panels; i++) {
    const positions = [], triangles = [];
    const wide = width / panels;
    const x0 = -width / 2 + i * wide;
    const seam = (i % 3 - 1) * 0.018;
    const coords = (u,t,back) => {
      const fold = Math.sin(Math.PI * u), sag = Math.sin(Math.PI*t);
      return [x0 + wide*u, wallHeight - fall*t - 0.15*sag + 0.07*fold*sag + seam*fold - (back ? 0.014 : 0), depth*t];
    };
    const quad = (a,b,c,d,reverse) => {
      if (reverse) triangles.push(a,c,b,a,d,c);
      else triangles.push(a,b,c,a,c,d);
    };
    for (const back of [false,true]) {
      const off = positions.length / 3;
      for (let d = 0; d <= D; d++) for (let u = 0; u <= N; u++) positions.push(...coords(u/N,d/D,back));
      for (let d = 0; d < D; d++) for (let u = 0; u < N; u++) {
        const a = off+d*(N+1)+u,b=a+N+1;
        quad(a,b,b+1,a+1,back);
      }
      const edge = positions.length / 3;
      for (let u=0;u<=N;u++) {
        const U=u/N,fold=Math.sin(Math.PI*U), p=coords(U,1,back);
        positions.push(...p,p[0],p[1]-0.22-0.125*fold,p[2]+0.035+(back? -0.014:0));
      }
      for(let u=0;u<N;u++){const a=edge+u*2;quad(a,a+1,a+3,a+2,back);}
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
    g.setIndex(triangles); g.computeVertexNormals(); g.computeBoundingBox();
    out.push({geometry:g,color:i%2 ? trim : main});
  }
  return out;
}

// builder: h = foot.js kit helpers (merged toon kit: every stone piece shares the masonry surface layer, 0 extra materials)
// [Timothy] material library (js/island/libTex.js): masonry walls = stone_ashlar (MASON 11 -> the library via look.js), quoins / lintels /
// string courses = stone_trim, timber = timber, awnings + stall canvas = awning_cloth, rope coils = rope (aMat 20 + library id)
// The mobile docks GLB is the Blender LOD1, which deliberately omitted
// every ladder. Recreate just the functional ladder art in the existing
// merged coast batch, from the same catalogue used by swim/climb.
export function buildDockRescueLadders({k,W,box,M,at,low,hasDockKit}) {
  if(!low && hasDockKit)return [];
  const ladders=ladderCatalog({PV:{BOARDWALK,JETTY,JETTIES,bwY}});
  const bottom=FOOT_SWIM.seaY-1.2;
  for(const L of ladders){
    const y=L.yTop,top=y+.68, yaw=Math.atan2(L.out[0],L.out[1]);
    k.detail('rescue_ladder_'+L.id,()=>at(...L.rung,yaw,()=>{
      for(const x of [-.29,.29]){
        W(k,box(.09,top-bottom,.095),0x8c7456,26,M(x,(top+bottom)*.5,0),false);
        // Dark galvanized/aged hoops are visible looking down from a deck,
        // not merely a pair of poles submerged in the water.
        W(k,box(.095,.09,.40),0x726858,0,M(x,top-.045,-.155),false);
        W(k,box(.095,.64,.095),0x726858,0,M(x,y+.32,-.31),false);
        W(k,box(.12,.10,.32),0x65584a,0,M(x,y-.31,-.11),false);
      }
      for(let r=bottom+.30;r<y-.08;r+=.32)
        W(k,box(.59,.078,.10),0xb49a72,26,M(0,r,0),false);
    },0));
  }
  return ladders;
}

// Built into the existing coast mesh. Lanterns use the same world positions as
// the paving's night spill and the same flame instance list as the rest of town.
export function buildPlazaDressing(h) {
  const { k, W, box, cyl, M, T, at, F, low, addCirc, hasTownKit } = h;
  const iron = 0x253438, verdigris = 0x356361, brass = 0xc89b50, gold = 0xe2bb71;
  const oak = 0x855338, tar = 0x4b3327, hemp = 0xc4a370, stone = 0xa49984;
  const put = (g, color, m, layer = 0) => W(k, g, color, layer, m, false);
  // Turned profile with shared rims, faceted shoulders and no hidden end caps.
  // Each row describes the next [radius, height, colour of this band].
  function turned(rows, sides) {
    const pos = [], colors = [];
    for (let i = 1; i < rows.length; i++) {
      const [r0, y0] = rows[i-1], [r1, y1, tint] = rows[i];
      for (let j = 0; j < sides; j++) {
        const a = j * 2 * Math.PI / sides, b = (j+1) * 2 * Math.PI / sides;
        const point = (r, y, t) => { pos.push(r*Math.sin(t), y, r*Math.cos(t)); colors.push(tint); };
        if (r0) { point(r0,y0,a); point(r0,y0,b); point(r1,y1,b); }
        if (r1) { point(r0,y0,a); point(r1,y1,b); point(r1,y1,a); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
    g.computeVertexNormals();
    put(g, (_,i) => colors[i], M());
  }
  function lantern() {
    turned([
      [.29,0], [.29,.10,iron], [.20,.19,verdigris], [.18,.23,brass],
      [.135,.62,iron], [.14,.68,brass], [.085,.76,verdigris],
      [.066,2.46,iron], [.11,2.5,brass], [.11,2.57,verdigris],
      [.24,2.72,iron], [.265,2.79,brass], [.265,2.86,iron], [0,2.86,brass]
    ],low ? 6 : 10);
    // A pierced cage with a visible flame, even from up on the hill.
    for (let i = 0; i < 4; i++) {
      const a = (i+.5)*Math.PI/2;
      put(box(.032,.66,.032),iron,M(.219*Math.sin(a),3.17,.219*Math.cos(a),a));
    }
    turned([
      [0,3.48], [.32,3.48,iron], [.32,3.525,brass], [.18,3.6,verdigris],
      [.075,3.72,verdigris], [.075,3.78,iron], [0,3.90,gold]
    ],low ? 6 : 10);
    if (!low) {
      for (const y of [2.93,3.405])
        put(new THREE.CylinderGeometry(.235,.235,.036,12,1,true),brass,M(0,y,0));
    }
  }
  for (const [lx,lz] of LAMPS) {
    if (HQ_PLAZA_CLEAR(lx,lz)) continue;
    const [x,z] = T(lx,lz);
    k.detail('plaza_lamp_'+lx, () => at(lx,lz,0,lantern,STREET_Y));
    // buildFlames raises the anchor .10 m. Cap the tip under the vented hood.
    F.push({ x, y:STREET_Y+2.75, z, flameGain:.29, spill:'plaza' });
    addCirc(x,z,.30);
    if (!hasTownKit) k.pn += 2; // replaced fallback torch
  }

  // Retire saved collision overrides at the same transformed centres used to
  // register the decor, even if a player drags those blockers in Build Mode.
  const retire = (lx,lz,type) => h.retireProp?.(...T(lx,lz),type);
  // Empty walkways stay empty in both kits. Reserve only the original editor
  // numbers, never the old cart body, its shafts or their collision box.
  if (typeof location !== 'undefined' && /[?&]plazastalls=1(?:&|$)/.test(location.search))
    k.pn += 7 * (hasTownKit ? 21 : 24);
  for (const x of [-50,-42,-34,-26,-18,26,34]) {
    retire(x,STALL_LZ-.2,'b');
    retire(x+2.8,STALL_LZ+1,'c');
  }
  retire(40+.9*Math.cos(.3),-22-.9*Math.sin(.3),'b');
  k.pn += 5 + (hasTownKit ? 0 : 3); // one active cart with a barrel

  PALM_SPOTS.length = 0;
  if (PLAZA_PALM_ON) {
    for (const [i,[lx,lz]] of PALMS.entries()) {
      if (vClear(lx,lz)) continue;
      const [x,z] = T(lx,lz);
      PALM_SPOTS.push([x,STREET_Y,z,i*1.3,i%3]);
      addCirc(x,z,.50);
    }
  } else {
    for (const [lx,lz] of PALMS) retire(lx,lz,'c');
    k.pn += 10 * PALMS.length; // retired blockout variant, no trunk colliders
  }

  // Nine rope discs, fourteen crates and nine barrels used to occupy the
  // promenade. The imported crate and barrel models used no numbered IDs.
  for (const [lx,lz] of [[-34,-3.5],[-28,-4],[-20,-3.5],[-14,-4.5],[20,-3.5],[26,-4],[34,-3.5],[74,-4.5],[82,-3.5]]) {
    retire(lx-1.8,lz+.6,'c');
    retire(lx+1.8,lz+.4,'c');
    retire(lx,lz,'c');
  }
  k.pn += 9*2 + (hasTownKit ? 0 : 14*4 + 9*3);

  // Working-quay silhouette with an unloaded hook parked well above the
  // boardwalk. All ground-level hardware fits inside the original .9 m base.
  function davit() {
    const n = low ? 8 : 12;
    const shaft = (x,y,z,r,l,c,mat=0) => put(cyl(r,r,l,n), c, M(x,y,z,0,0,Math.PI/2),mat);
    const beam = (x,y0,z0,y1,z1,w,d) => {
      const dy=y1-y0,dz=z1-z0;
      put(box(w,Math.hypot(dy,dz),d),oak,M(x,(y0+y1)/2,(z0+z1)/2,0,Math.atan2(dz,dy)),26);
    };
    const line = (x,y0,z0,y1,z1) => {
      const dy=y1-y0,dz=z1-z0;
      put(cyl(.036,.036,Math.hypot(dy,dz),low?4:6),hemp,M(x,(y0+y1)/2,(z0+z1)/2,0,Math.atan2(dz,dy)),31);
    };
    put(cyl(.76,.87,.35,n),stone,M(0,.175,0),22);
    turned([[.68,.35],[.68,.45,iron],[.54,.48,brass],[.45,.8,verdigris],[.45,.89,brass],[0,.89,iron]],n);
    put(cyl(.235,.34,6.78,n),tar,M(0,4.24,0),26);
    for (const [y,r] of [[1.1,.35],[2.69,.33],[4.42,.31],[7.45,.26]])
      put(cyl(r,r,.14,n),iron,M(0,y,0));
    put(cyl(.075,.30,.26,n),brass,M(0,7.74,0));
    // Twin cheek timbers hold the sheave. The running fall passes down to
    // the bronze windlass. The backstay runs over the boom, clear of the load.
    for (const s of [-1,1]) {
      beam(s*.235,4.49,-.54,6.23,5.7,.175,.31);
      beam(s*.203,2.63,.05,5.68,3.76,.17,.22);
      line(s*.21,7.46,0,6.24,5.65);
      shaft(s*.35,4.64,0,.115,.10,brass);
      shaft(s*.35,6.23,5.65,.097,.10,brass);
    }
    shaft(0,6.23,5.65,.27,.265,iron);
    shaft(0,1.61,.43,.215,.79,hemp,31);
    for (const s of [-1,1]) {
      put(box(.13,1.05,.18),tar,M(s*.34,1.1,.25,0,.35),26);
      shaft(s*.41,1.61,.43,.29,.086,verdigris);
      shaft(s*.475,1.61,.43,.114,.07,brass);
    }
    if (!low) {
      for (let i=-3;i<=3;i++) shaft(i*.087,1.61,.43,.225,.035,0x947140,31);
      for (const z of [.65,3.73,5.16]) {
        const y=4.49+(z+.54)*1.74/6.24;
        put(box(.67,.35,.11),iron,M(0,y,z,0,-.272));
      }
    }
    shaft(0,4.91,.43,.205,.32,brass);
    line(0,1.61,.635,4.91,.635);
    line(0,5.105,.43,6.489,5.65);
    line(0,6.23,5.92,5.19,5.92);
    put(cyl(.11,.085,.22,8),brass,M(0,5.19,5.92));
    put(new THREE.TorusGeometry(.17,.042,low?4:6,low?8:14,4.17),
        iron,M(0,4.98,6.045,Math.PI/2,0,2.85));
  }
  k.detail('plaza_davit',()=>at(CRANE.lx,CRANE.lz,0,davit,STREET_Y));
  addCirc(...T(CRANE.lx,CRANE.lz),.9);
  k.pn += 5;
}

// Low retains the original decagonal candle positions, with an iron
// suspension in the existing plaza batch rather than another light or mesh.
export function hqChandelierFrame() {
  const radius=1.25, rise=1.04, parts=[], up=new THREE.Vector3(0,1,0);
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    parts.push(new THREE.BoxGeometry(.82,.1,.12).rotateY(Math.PI/2-a).translate(radius*Math.cos(a),0,radius*Math.sin(a)));
  }
  const end=new THREE.Vector3(0,rise,0);
  for(const i of [0,3,7]){
    const a=i*Math.PI/5, start=new THREE.Vector3(radius*Math.cos(a),.015,radius*Math.sin(a));
    const delta=end.clone().sub(start), q=new THREE.Quaternion().setFromUnitVectors(up,delta.clone().normalize());
    const m=start.lerp(end,.5);
    parts.push(new THREE.BoxGeometry(.06,delta.length()+.08,.06).applyQuaternion(q).translate(m.x,m.y,m.z));
  }
  const height=HQ.ceil-7-rise+.08;
  parts.push(new THREE.BoxGeometry(.07,height,.07).translate(0,rise-.04+height/2,0));
  const combined=mergeGeometries(parts);
  parts.forEach(g=>g.dispose());
  return combined;
}
export function buildPlazaV2(h) {
  const { k, W, box, cyl, M, at, torchPost, addBox, addCirc, T, F, A, low, C, yaw0, deckY } = h, Y0 = STREET_Y;   // everything stands on the slab top
  const signs = [], MASON = 11, TRIM = 22, TIMBER = 26, ROPE = 31, CLOTH = 32, STONES = [0xc9bfae, 0xb9b2a6, 0xd6c7a8, 0xa99f90], QUOIN = 0x8a837a;
  const sign = (key, w, hh, lx, y, lz, ly = 0) => { const [x, z] = T(lx, lz); signs.push([key, w, hh, M(x, y, z, yaw0 + ly)]); };
  const cz = FACADE_LZ - ROW_D / 2;
  const sculptedCloth = !low && gfxFlags.ultra;
  const drape = (spec, z) => {
    for (const panel of plazaAwningPanels(spec)) W(k, panel.geometry, panel.color, CLOTH, M(0,0,z), false);
  };
  const frontDetail = (key, fn) => k.detail ? k.detail(key, fn) : fn();
  // Shallow window recess with inset panes, asymmetric sky/room tint, and real timber mullions.
  // Front silhouettes are decorative: nothing projects farther than the existing stone sill.
  const fishWindow = (x, y, z, w, hh, warm, big) => {
    const frame = big ? 0x20434a : 0x284d50, wood = big ? 0x345f66 : 0x325457;
    W(k, box(w + .13, hh + .13, .13), frame, TIMBER, M(x, y, z + .04), false);
    frontDetail('fish_market_window_trim', () => {
      const shades = warm ? [0x637a7e, 0x526c73, 0xb89465, 0x876a50] : [0x557780, 0x69878d, 0x324c57, 0x40606c];
      for (let row = 0; row < 2; row++) for (let side = 0; side < 2; side++)
        W(k, new THREE.PlaneGeometry(w / 2 - .055, hh / 2 - .055), shades[row * 2 + side], 0, M(x + (side - .5) * w / 2, y + (.5 - row) * hh / 2, z + .124), false);
      W(k, box(.085, hh + .05, .045), wood, TIMBER, M(x, y, z + .135), false);
      W(k, box(w + .05, .068, .045), wood, TIMBER, M(x, y, z + .135), false);
    });
  };
  // ---- stone building (front = local +z = the street): plinth, ashlar storeys + string courses, quoins, stone-framed windows
  // with timber shutters, ground-floor shop arch, timber balcony + beams, tile roof, stone gables + chimney ----
  function stoneHouse(lx, w, fl, v, o = {}) {
    const [x, z] = T(lx, cz); if (!o.hollow) addBox(x, z, w + 0.6, ROW_D + 0.6, yaw0);   // [v250] hollow = walk-in (caller adds wall colliders)
    at(lx, cz, 0, () => {
      const d = ROW_D, fh = 3.5, col = STONES[v % 4], sh = C.SHUTTER[(v + 2) % C.SHUTTER.length];
      if (!o.openGround) W(k, box(w + 0.6, 0.7, d + 0.6), QUOIN, TRIM, M(0, 0.15, 0));
      else W(k, box(w, .08, d), QUOIN, TRIM, M(0, .02, 0), false);
      for (let f = 0; f < fl; f++) { const y0 = 0.5 + f * fh;
        if (f === 0 && o.openGround) {
          const t = .5, door = Math.min(w * .66, w - 2.6), pier = (w - door) / 2;
          W(k, box(w, fh, t), col, MASON, M(0, y0 + fh / 2, -d / 2 + t / 2));
          for (const sx of [-1, 1]) {
            W(k, box(t, fh, d), col, MASON, M(sx * (w / 2 - t / 2), y0 + fh / 2, 0));
            W(k, box(pier, fh, t), col, MASON, M(sx * (door / 2 + pier / 2), y0 + fh / 2, d / 2 - t / 2));
          }
        } else W(k, box(w, fh, d), col, MASON, M(0, y0 + fh / 2, 0));
        W(k, box(w + 0.36, 0.3, d + 0.36), QUOIN, TRIM, M(0, y0 + fh, 0), false);                       // string course
        for (const sx of [-1, 1]) for (let q = 0; q < (low ? 1 : 3); q++) W(k, box(0.8, low ? fh : 0.9, 0.8), QUOIN, TRIM, M(sx * (w / 2 - 0.3), y0 + (low ? fh / 2 : 0.55 + q * 1.15), d / 2 - 0.3), false); // quoins
        const nw = Math.max(1, Math.floor(w / 3.2));
        for (let i = 0; i < nw; i++) { const wx = (i - (nw - 1) / 2) * (w / nw);
          if (f === 0 && o.shop) continue;
          W(k, box(1.1, 1.6, 0.12), 0x2b3d4a, 0, M(wx, y0 + 1.9, d / 2 + 0.02), false);                   // window
          W(k, box(1.6, 0.32, 0.3), QUOIN, TRIM, M(wx, y0 + 2.85, d / 2 + 0.1), false);                  // lintel
          W(k, box(1.5, 0.18, 0.4), QUOIN, TRIM, M(wx, y0 + 1.05, d / 2 + 0.15), false);                 // sill
          if (!low || i % 2 === 0) for (const s of [-1, 1]) W(k, box(0.58, 1.6, 0.08), sh, TIMBER, M(wx + s * 0.88, y0 + 1.9, d / 2 + 0.22, s * 0.45), false); }
        if (f > 0 && (f === 1 || !low)) { W(k, box(w - 0.8, 0.22, 1.4), C.WOOD, TIMBER, M(0, y0 + 0.1, d / 2 + 0.7));   // timber balcony
          W(k, box(w - 0.8, 0.12, 0.12), C.WOOD_D, TIMBER, M(0, y0 + 1.15, d / 2 + 1.35), false);
          for (let b = -(w - 0.8) / 2; b <= (w - 0.8) / 2 + 0.01; b += low ? 1.2 : 0.5) W(k, box(0.09, 1.0, 0.09), C.WOOD_L, TIMBER, M(b, y0 + 0.65, d / 2 + 1.35), false);
          for (const sx of [-1, 1]) W(k, box(0.2, 0.9, 0.2), C.WOOD_D, TIMBER, M(sx * (w / 2 - 0.8), y0 - 0.3, d / 2 + 0.55, 0, 0.75), false); }
      }
      if (o.shop) { if (!o.openGround) W(k, box(w * 0.62, 2.9, 0.14), 0x2a1d14, 0, M(0, 1.95, d / 2 + 0.02), false);          // shop opening + arch
        W(k, box(w * 0.62 + 0.8, 0.5, 0.4), QUOIN, TRIM, M(0, 3.6, d / 2 + 0.15), false); for (const sx of [-1, 1]) W(k, box(0.5, 3.1, 0.4), QUOIN, TRIM, M(sx * (w * 0.31 + 0.2), 2.05, d / 2 + 0.15), false); }
      const top = 0.5 + fl * fh; W(k, box(w + 0.2, 0.3, 0.3), C.WOOD_D, TIMBER, M(0, top - 0.2, d / 2 + 0.25), false);   // eave beam
      const pitch = 0.55, half = d / 2 + 0.8, slab = half / Math.cos(pitch), rise = Math.tan(pitch) * half;
      for (const s of [-1, 1]) W(k, box(w + 1.0, 0.32, slab), C.ROOFS[v % 4], 4, M(0, top + rise / 2, s * half / 2, 0, s * pitch));
      W(k, cyl(0.26, 0.26, w + 1.1, 6), C.ROOFS[(v + 1) % 4], 4, M(0, top + rise + 0.05, 0, 0, 0, Math.PI / 2), false);
      const gable = new THREE.BufferGeometry(); gable.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -d / 2, 0, 0, d / 2, 0, rise - 0.15, 0], 3)); gable.computeVertexNormals();
      for (const sx of [-1, 1]) { const g = gable.clone(); if (sx < 0) g.scale(-1, 1, 1); W(k, g, col, MASON, M(sx * (w / 2 + 0.01), top, 0, sx > 0 ? 0 : Math.PI), false); }
      W(k, box(1.0, 2.6, 1.0), QUOIN, TRIM, M(w * 0.3, top + rise * 0.6 + 1.0, -d * 0.2));
    }, Y0);
  }
  // carved hanging sign on an iron bracket, perpendicular to the facade (reads down the street both ways) + facade board
  const hanging = (key, lx, w) => { at(lx + w / 2 - 1.1, FACADE_LZ, 0, () => { W(k, box(0.12, 0.12, 2.2), C.IRON, 0, M(0, 5.6, 1.1), false); W(k, box(0.08, 0.6, 0.08), C.IRON, 0, M(0, 5.3, 0.3, 0, 0.8), false);
      for (const sz of [0.9, 2.0]) W(k, box(0.04, 0.35, 0.04), C.IRON, 0, M(0, 5.4, sz), false); W(k, box(0.16, 1.45, 2.7), C.WOOD_D, TIMBER, M(0, 4.5, 1.45)); }, Y0);
    sign(key, 2.5, 1.3, lx + w / 2 - 1.1 + 0.09, Y0 + 4.5, FACADE_LZ + 1.45, Math.PI / 2); sign(key, 2.5, 1.3, lx + w / 2 - 1.1 - 0.09, Y0 + 4.5, FACADE_LZ + 1.45, -Math.PI / 2); };

  // [v248] MARKETPLACE walk-in (BANKSY 7:58 PM "add inside to marketplace so walk in to trade"): the hall's ground floor is a hollow shell
  // (back + side walls, front piers either side of the 3.4 m doorway, a flagstone floor at street height, the upper storey's underside as
  // the ceiling) with trading stalls inside: rug-draped counters down both side walls, a long back counter with chests, cloth bolts, pots
  // and gold, hanging rugs + lanterns. The TRADE prompt is on the floor in the middle (MARKET_DOOR), not on the doorstep.
  function marketInside(hl) {
    const w = hl.w, d = ROW_D, hw = w / 2, hd = d / 2, t = PLAZA_HALL_WALL, G = MARKET_GROUND, DOOR = 3.4, pier = hw - DOOR / 2, px = DOOR / 2 + pier / 2, col = 0xa99f90, RUGS = [0x9b2335, 0x1f6f8b, 0x6a4fb3, 0xc98a1b];
    at(hl.lx, cz, 0, () => {
      W(k, box(w - 0.4, 0.06, d - 0.4), 0xb9b2a6, TRIM, M(0, 0.03, 0));                                                     // flagstone floor
      W(k, box(w + 0.6, 0.7, t + 0.6), QUOIN, TRIM, M(0, 0.15, -hd + t / 2)); for (const sx of [-1, 1]) { W(k, box(t + 0.6, 0.7, d + 0.6), QUOIN, TRIM, M(sx * (hw - t / 2), 0.15, 0)); W(k, box(pier + 0.3, 0.7, t + 0.6), QUOIN, TRIM, M(sx * px, 0.15, hd - t / 2)); }
      W(k, box(w, G - 0.5, t), col, MASON, M(0, 0.5 + (G - 0.5) / 2, -hd + t / 2)); for (const sx of [-1, 1]) { W(k, box(t, G - 0.5, d), col, MASON, M(sx * (hw - t / 2), 0.5 + (G - 0.5) / 2, 0)); W(k, box(pier, G - 0.5, t), col, MASON, M(sx * px, 0.5 + (G - 0.5) / 2, hd - t / 2)); }
      W(k, box(DOOR, G - 4.0, t), col, MASON, M(0, 4.0 + (G - 4.0) / 2, hd - t / 2)); W(k, box(w - 0.6, PLAZA_CEILING_THICKNESS, d - 0.6), C.WOOD_D, TIMBER, M(0, G - PLAZA_CEILING_OFFSET, 0), false);   // over the door + the timber ceiling
      // side stalls: rug-draped counters with goods, a hanging rug behind each
      for (const sx of [-1, 1]) for (const zz of [-2.6, 1.4]) { const x = sx * (hw - t - 1.0), r = RUGS[(zz > 0 ? 1 : 0) + (sx > 0 ? 2 : 0)];
        W(k, box(1.3, 0.9, 3.0), C.WOOD, TIMBER, M(x, 0.45, zz)); W(k, box(1.5, 0.1, 3.2), r, CLOTH, M(x, 0.95, zz), false);
        W(k, box(0.06, 2.4, 2.6), r, CLOTH, M(sx * (hw - t - 0.03), 2.6, zz), false);
        W(k, box(0.7, 0.42, 0.45), C.WOOD_D, TIMBER, M(x, 1.21, zz - 0.8)); W(k, box(0.74, 0.07, 0.49), C.GOLD, 0, M(x, 1.38, zz - 0.8), false);
        for (let i = 0; i < 3; i++) W(k, cyl(0.16, 0.2, 0.42, 10), [0xb5653a, 0x8a5a2b, 0xc98a1b][i], 0, M(x, 1.21, zz + 0.2 + i * 0.36), false);
        W(k, new THREE.ConeGeometry(0.26, 0.24, 8), C.GOLD, 0, M(x + sx * -0.3, 1.12, zz + 1.25), false); }
      // the back counter: chests, cloth bolts, bottles, gold
      W(k, box(w - 8, 0.95, 1.3), C.WOOD, TIMBER, M(0, 0.48, -hd + t + 1.1)); W(k, box(w - 7.8, 0.1, 1.5), 0x9b2335, CLOTH, M(0, 1.0, -hd + t + 1.1), false);
      for (let x = -hw + 5, i = 0; x <= hw - 5; x += 2.2, i++) { if (i % 2) { W(k, box(0.7, 0.42, 0.45), C.WOOD_D, TIMBER, M(x, 1.26, -hd + t + 1.0)); W(k, box(0.74, 0.07, 0.49), C.GOLD, 0, M(x, 1.43, -hd + t + 1.0), false); }
        else for (let j = 0; j < 2; j++) W(k, cyl(0.15, 0.15, 1.1, 10), RUGS[(i + j) % 4], CLOTH, M(x, 1.2 + j * 0.28, -hd + t + 1.1, 0, 0, Math.PI / 2), false); }
      for (let x = -hw + 4, i = 0; x <= hw - 4; x += 3.3, i++) W(k, box(2.2, 2.2, 0.05), RUGS[i % 4], CLOTH, M(x, 2.9, -hd + t + 0.03), false);   // rugs on the back wall
      for (const x of [-hw / 2, 0, hw / 2]) { W(k, cyl(0.02, 0.02, 0.8, 3), C.IRON, 0, M(x, G - 0.5, -0.5), false); W(k, box(0.34, 0.46, 0.34), 0xffd27a, 0, M(x, G - 1.1, -0.5), false); }   // hanging lanterns
    }, Y0);
    const B = (lx, lz, a, b) => addBox(...T(hl.lx + lx, cz + lz), a, b, yaw0);
    B(0, -hd + t / 2, w + 0.6, t + 0.6); for (const sx of [-1, 1]) { B(sx * (hw - t / 2), 0, t + 0.6, d + 0.6); B(sx * px, hd - t / 2, pier + 0.3, t + 0.6); for (const zz of [-2.6, 1.4]) B(sx * (hw - t - 1.0), zz, 1.5, 3.2); }
    B(0, -hd + t + 1.1, w - 7.6, 1.6);
  }
  // [v240] THE MARKETPLACE (BANKSY 6:19 PM): the Harbor Exchange Hall (hall_e) is the player market. Stone-framed entrance with open
  // doors + an amber awning, a big MARKETPLACE board upstairs where the TRENDING row was, a hanging bracket sign down the street, and goods
  // walls + tables (rugs, cloth bolts, chests, pots, bottles, gold) where the $HQ / $RETARDIO posters stood. Library materials only.
  function marketHall(hl) {
    const AMBER = 0xa77a12, RUGS = [0x9b2335, 0x1f6f8b, 0x6a4fb3, 0xc98a1b];
    at(hl.lx, FACADE_LZ, 0, () => {
      W(k, box(4.3, 0.55, 0.45), QUOIN, TRIM, M(0, 4.25, 0.18)); for (const sx of [-1, 1]) W(k, box(0.5, 3.75, 0.45), QUOIN, TRIM, M(sx * 1.95, 2.35, 0.18));
      for (const sx of [-1, 1]) W(k, box(0.1, 3.3, 1.6), C.WOOD_D, TIMBER, M(sx * 1.6, 2.15, 0.85, sx * 0.35), false);   // open door leaves
      W(k, box(4.8, 0.24, 1.1), QUOIN, TRIM, M(0, 0.12, 0.55));                                                 // door step
      if (sculptedCloth) drape({width:5.4,depth:2.0,wallHeight:4.99,fall:0.47,panels:6,main:AMBER},0);
      else {W(k, box(5.4, 0.1, 2.0), AMBER, CLOTH, M(0, 4.75, 1.0, 0, 0.26)); for (let i = 0; i < 6; i++) W(k, box(0.86, 0.4, 0.06), i % 2 ? 0xf2efe6 : AMBER, CLOTH, M(-2.25 + i * 0.9, 4.32, 1.98), false); }
      W(k, box(12.0, 3.1, 0.24), C.WOOD_D, TIMBER, M(0, 6.9, 0.12)); W(k, box(12.4, 0.2, 0.34), C.GOLD, 0, M(0, 8.5, 0.14), false); W(k, box(12.4, 0.2, 0.34), C.GOLD, 0, M(0, 5.3, 0.14), false); // the big board
      for (const sx of [-1, 1]) { const gx = sx * 4.7;
        // Dressed-limestone pilasters bracket the stalls without entering either door lane.
        frontDetail('market_hall_pilasters', () => {
          W(k, box(.44, 3.93, .21), 0xc5b497, TRIM, M(sx * 7.62, 2.38, .12), false);
          W(k, box(.68, .18, .28), 0xbea78a, TRIM, M(sx * 7.62, 4.43, .14), false);
          W(k, box(.68, .26, .31), 0x9b886c, TRIM, M(sx * 7.62, .37, .14), false);
        });
                                                          // goods walls (old poster slots)
        W(k, box(3.9, 3.3, 0.16), C.WOOD_D, TIMBER, M(gx, 2.55, 0.1)); for (let r = 0; r < 3; r++) W(k, box(1.1, 2.6, 0.05), RUGS[(r + (sx > 0 ? 1 : 0)) % 4], CLOTH, M(gx - 1.25 + r * 1.25, 2.75, 0.2), false);
        for (let r = 0; r < 3; r++) for (const y of [1.9, 3.3]) W(k, box(1.1, 0.12, 0.05), 0xf2efe6, CLOTH, M(gx - 1.25 + r * 1.25, y, 0.23), false);   // rug bands
        // goods table: cloth-covered counter + chests, pots, cloth bolts, bottles, a gold pile
        W(k, box(3.4, 0.9, 1.3), C.WOOD, TIMBER, M(gx, 0.45, 2.1)); W(k, box(3.6, 0.1, 1.5), sx < 0 ? 0x9b2335 : 0x1f6f8b, CLOTH, M(gx, 0.95, 2.1), false);
        for (const cx of [-1.1, 0.9]) { W(k, box(0.7, 0.42, 0.45), C.WOOD_D, TIMBER, M(gx + cx, 1.21, 1.9)); W(k, box(0.74, 0.07, 0.49), C.GOLD, 0, M(gx + cx, 1.38, 1.9), false); }
        for (let i = 0; i < 3; i++) W(k, cyl(0.16, 0.2, 0.42, 10), [0xb5653a, 0x8a5a2b, 0xc98a1b][i], 0, M(gx - 0.2 + i * 0.32, 1.21, 2.45), false);   // clay pots
        for (let i = 0; i < 2; i++) W(k, cyl(0.15, 0.15, 1.1, 10), RUGS[(i + 2) % 4], CLOTH, M(gx + 0.1, 1.15 + i * 0.28, 1.7, 0, 0, Math.PI / 2), false);   // cloth bolts
        for (let i = 0; i < 4; i++) W(k, cyl(0.06, 0.07, 0.34, 6), 0x2f6b3a, 0, M(gx + 1.35, 1.17, 2.0 + i * 0.16), false);   // bottles
        W(k, new THREE.ConeGeometry(0.3, 0.26, 8), C.GOLD, 0, M(gx + 0.4, 1.13, 2.55), false); }
    }, Y0);
    sign('market', 11.2, 2.8, hl.lx, Y0 + 6.9, FACADE_LZ + 0.25);
    hanging('market', hl.lx, hl.w);
    for (const sx of [-1, 1]) addBox(...T(hl.lx + sx * 4.7, FACADE_LZ + 2.1), 3.7, 1.6, yaw0);
  }
  // [v247] THE FISH MARKET (BANKSY 7:44 PM "replace building 10 and 11 with fish market, keep in line with the other shops"): one walk-in
  // stone shop on the shop row where #10 (house_e) + #11 (the harbor tower) stood. Same frontage (FACADE_LZ), depth (ROW_D) and style as
  // the row (plinth, ashlar, quoins, string course, balcony, tile roof + gables), a wide open door under a blue + white awning, the big
  // FISH MARKET board upstairs + a hanging bracket sign; inside: the fish counter on crushed ice along the back, a brass scale, price
  // slates, a back bench with nets, iced crates by the walls. The SELL FISH prompt is on the shop floor (walk in, then sell).
  function fishHall() {
    const F0 = FISH_MARKET, w = F0.w, d = ROW_D, hw = w / 2, hd = d / 2, G = FISH_GROUND, fh = 3.5, top = G + fh, col = 0xbcc2ba, DOOR = 4.4, t = PLAZA_HALL_WALL;
    const BLUE = 0x1d7fb8, WHITE = 0xf2efe6, ICE = [0xdff1fa, 0xc6e4f2, 0xf4fbff], BRASS = 0xc9a03a, FISHC = [0xb8c4cc, 0x6f8fa8, 0xe8795a, 0xe8b13a, 0xd8433a, 0x7f9f5a, 0x9aa9b4];
    const pier = (hw - DOOR / 2), px = DOOR / 2 + pier / 2, CL = Math.min(w - 6, 26), CH = CL / 2;
    const pitch = 0.55, half = hd + 0.8, slab = half / Math.cos(pitch), rise = Math.tan(pitch) * half;
    const exterior = fn => h.fishMarketStream && k.visualSection ? k.visualSection('fishMarket', fn) : fn();
    at(F0.lx, cz, 0, () => {
      W(k, box(w - 0.4, 0.06, d - 0.4), 0xb9b2a6, TRIM, M(0, 0.03, 0));                                                     // flagstone floor (walk height = street)
      W(k, box(w + 0.6, 0.7, t + 0.6), QUOIN, TRIM, M(0, 0.15, -hd + t / 2)); for (const sx of [-1, 1]) W(k, box(t + 0.6, 0.7, d + 0.6), QUOIN, TRIM, M(sx * (hw - t / 2), 0.15, 0));   // plinth under the walls
      for (const sx of [-1, 1]) W(k, box(pier + 0.3, 0.7, t + 0.6), QUOIN, TRIM, M(sx * px, 0.15, hd - t / 2));
      W(k, box(w, G, t), col, MASON, M(0, G / 2, -hd + t / 2)); for (const sx of [-1, 1]) W(k, box(t, G, d), col, MASON, M(sx * (hw - t / 2), G / 2, 0));        // ground-floor shell
      for (const sx of [-1, 1]) W(k, box(pier, G, t), col, MASON, M(sx * px, G / 2, hd - t / 2));
      W(k, box(DOOR, G - 3.6, t), col, MASON, M(0, 3.6 + (G - 3.6) / 2, hd - t / 2));
      exterior(() => {
        W(k, box(DOOR + 0.8, 0.5, 0.4), QUOIN, TRIM, M(0, 3.75, hd + 0.15), false); for (const sx of [-1, 1]) W(k, box(0.5, 3.6, 0.4), QUOIN, TRIM, M(sx * (DOOR / 2 + 0.2), 1.8, hd + 0.15), false);   // door frame
        for (const sx of [-1, 1]) for (let wx0 = DOOR / 2 + 2.4; wx0 < hw - 1.4; wx0 += 4.2) { const wx = sx * wx0; fishWindow(wx, 2.2, hd, 2.35, 1.65, (sx < 0) !== (wx0 < 7), true); W(k, box(2.9, 0.32, 0.3), QUOIN, TRIM, M(wx, 3.2, hd + 0.1), false); W(k, box(2.8, 0.18, 0.4), QUOIN, TRIM, M(wx, 1.3, hd + 0.15), false); }   // shop windows
        W(k, box(w + 0.36, 0.3, d + 0.36), QUOIN, TRIM, M(0, G, 0), false);                                                    // string course
      });
      W(k, box(w, fh, d), col, MASON, M(0, G + fh / 2, 0)); W(k, box(w - 0.6, PLAZA_CEILING_THICKNESS, d - 0.6), C.WOOD_D, TIMBER, M(0, G - PLAZA_CEILING_OFFSET, 0), false);   // upper storey (its underside = the shop ceiling, timber)
      exterior(() => {
        for (const sx of [-1, 1]) for (let q = 0; q < (low ? 2 : 6); q++) W(k, box(0.8, low ? 3.8 : 0.9, 0.8), QUOIN, TRIM, M(sx * (hw - 0.3), low ? 1.9 + q * 4 : 0.55 + q * 1.3, hd - 0.3), false);   // quoins
        for (const sx of [-1, 1]) for (let wx0 = 5.4; wx0 < hw - 1.0; wx0 += 3.4) { const wx = sx * wx0; fishWindow(wx, G + 1.9, hd, 1.1, 1.6, (sx > 0) === (wx0 < 8), false); W(k, box(1.6, 0.32, 0.3), QUOIN, TRIM, M(wx, G + 2.85, hd + 0.1), false);
          for (const s of [-1, 1]) W(k, box(0.58, 1.6, 0.08), 0x41666a, TIMBER, M(wx + s * 0.88, G + 1.9, hd + 0.22, s * 0.45), false); }
      });
      W(k, box(8.8, 2.5, 0.22), C.WOOD_D, TIMBER, M(0, G + 1.75, hd + 0.12)); W(k, box(9.0, 0.16, 0.3), BLUE, 0, M(0, G + 3.02, hd + 0.14), false); W(k, box(9.0, 0.16, 0.3), BLUE, 0, M(0, G + 0.48, hd + 0.14), false);   // the big board
      exterior(() => {
        W(k, box(w + 0.2, 0.3, 0.3), C.WOOD_D, TIMBER, M(0, top - 0.2, hd + 0.25), false);                                    // eave beam
        for (const s of [-1, 1]) W(k, box(w + 1.0, 0.32, slab), 0xad5e47, 4, M(0, top + rise / 2, s * half / 2, 0, s * pitch));
        W(k, cyl(0.26, 0.26, w + 1.1, 6), 0x904737, 4, M(0, top + rise + 0.05, 0, 0, 0, Math.PI / 2), false);
        // The fallback gables follow the actual pitched slabs, not the
        // narrower wall box. Give each end its outward winding so a cold
        // load also seals the roof before the optional GLB takes over.
        for (const sx of [-1, 1]) {
          const g = new THREE.BufferGeometry(), z = -sx * (half + .02);
          g.setAttribute('position', new THREE.Float32BufferAttribute([0,-.02,-z, 0,-.02,z, 0,rise-.10,0],3));
          g.computeVertexNormals(); W(k,g,col,MASON,M(sx*(hw+.01),top,0),false);
        }
      });
      W(k, box(1.0, 2.6, 1.0), QUOIN, TRIM, M(w * 0.3, top + rise * 0.6 + 1.0, -d * 0.2));                                  // chimney
      exterior(() => {
        // the blue + white awning over the door + the shop windows
        { const aw = Math.min(w * 0.8, w - 2), na = Math.round(aw / 1.2);
          if (sculptedCloth) drape({width:aw,depth:2.15,wallHeight:4.29,fall:0.48,panels:na,main:BLUE,trim:WHITE},hd-0.08);
          else { W(k, box(aw, 0.1, 2.2), BLUE, CLOTH, M(0, 4.05, hd + 1.0, 0, 0.26));
            for (let i = 0; i < na; i++) W(k, box(aw / na - 0.04, 0.42, 0.06), i % 2 ? WHITE : BLUE, CLOTH, M(-aw / 2 + (i + 0.5) * aw / na, 3.62, hd + 2.08), false); } }
        // Salt-worn threshold, flush to the old street/flagstone floor. Does not narrow the door gap.
        frontDetail('fish_market_door_sill', () => W(k, box(DOOR, .04, .82), 0x9ba8a1, TRIM, M(0, .02, hd + .02), false));
      });
      // inside: the counter + the ice bed (tilted to the door) + the catch
      const cz2 = -hd + 2.3;
      W(k, box(CL, 1.0, 1.3), C.WOOD, TIMBER, M(0, 0.5, cz2)); W(k, box(CL + 0.3, 0.12, 1.5), C.WOOD_L, TIMBER, M(0, 1.06, cz2), false);
      W(k, box(CL - 0.3, 0.2, 1.25), ICE[1], 0, M(0, 1.24, cz2, 0, 0.18), false);
      const nIce = Math.round((low ? 2 : 4.5) * CL); for (let i = 0; i < nIce; i++) { const tt = (i * 0.6180339) % 1, u = (i * 0.3819660 + 0.17) % 1;
        W(k, new THREE.IcosahedronGeometry(0.09 + (i % 3) * 0.03, 0), ICE[i % 3], 0, M(-CH + 0.3 + tt * (CL - 0.6), 1.36 - (u - 0.5) * 0.22, cz2 - 0.55 + u * 1.1, i), false); }
      const step = low ? 0.75 : 0.52; let n = 0; for (let x = -CH + 0.5; x <= CH - 0.5; x += step) for (const row of [0, 1]) { const c = FISHC[(n++ * 3 + row) % FISHC.length], L = 0.34 + ((n * 7) % 5) * 0.04;
        const zz = cz2 - 0.35 + row * 0.62, yy = 1.43 - (row - 0.5) * 0.12 + 0.02, rot = (row ? 0.25 : -0.2) + ((n % 3) - 1) * 0.12;
        k.at(M(x + row * 0.2, yy, zz, rot, 0.18), () => { W(k, new THREE.SphereGeometry(1, 10, 6), c, 0, M(0, 0, 0, 0, 0, 0, [L, L * 0.3, L * 0.36]), false);
          W(k, new THREE.ConeGeometry(0.15, 0.24, 4), c, 0, M(-L - 0.08, 0, 0, 0, 0, Math.PI / 2, [1, 1, 0.35]), false);
          W(k, new THREE.SphereGeometry(0.035, 5, 4), 0x161616, 0, M(L * 0.7, 0.03, L * 0.3), false); }); }
      for (let x = -CH + 1.5; x <= CH - 1.4; x += 3.8) { W(k, box(0.05, 0.5, 0.05), C.WOOD_D, TIMBER, M(x, 1.55, cz2 + 0.68), false); W(k, box(0.62, 0.4, 0.05), 0x2b2b2b, 0, M(x, 1.9, cz2 + 0.7), false); W(k, box(0.66, 0.05, 0.06), C.WOOD_L, TIMBER, M(x, 2.12, cz2 + 0.7), false); }   // price slates
      { const sx = 1.9, sz = cz2 + 0.2; W(k, cyl(0.025, 0.025, 1.6, 4), C.IRON, 0, M(sx, G - 0.85, sz), false); W(k, box(1.0, 0.07, 0.07), BRASS, 0, M(sx, 2.75, sz), false);   // the hanging scale off the ceiling
        for (const p of [-0.45, 0.45]) { W(k, cyl(0.012, 0.012, 0.42, 3), C.IRON, 0, M(sx + p, 2.53, sz), false); W(k, cyl(0.24, 0.17, 0.07, 12), BRASS, 0, M(sx + p, 2.31, sz), false); }
        W(k, new THREE.SphereGeometry(1, 10, 6), FISHC[3], 0, M(sx - 0.45, 2.41, sz, 0.3, 0, 0, [0.22, 0.07, 0.08]), false); }
      W(k, box(CL, 0.9, 0.8), C.WOOD_D, TIMBER, M(0, 0.45, -hd + t + 0.45)); W(k, box(CL + 0.2, 0.1, 0.9), C.WOOD_L, TIMBER, M(0, 0.95, -hd + t + 0.45), false);   // back bench
      for (let x = -CH + 1.5; x <= CH - 1; x += 3.3) W(k, cyl(0.26, 0.22, 0.42, 10), C.WOOD_L, TIMBER, M(x, 1.21, -hd + t + 0.45), false);
      for (let x = -CH + 3, i = 0; x <= CH - 2; x += 6.5, i++) W(k, box(i % 2 ? 4.0 : 5.0, i % 2 ? 1.2 : 1.4, 0.05), i % 2 ? 0xc9b38a : 0xd9c39a, ROPE, M(x, 2.6, -hd + t + 0.03), false);   // nets on the back wall
      for (const sx of [-1, 1]) for (const zz of [-1.2, 1.6]) { W(k, box(0.9, 0.8, 0.9), C.WOOD, TIMBER, M(sx * (hw - t - 0.6), 0.4, zz)); W(k, box(0.82, 0.08, 0.82), ICE[0], 0, M(sx * (hw - t - 0.6), 0.84, zz), false);   // iced crates by the walls
        for (let f = 0; f < 3; f++) W(k, new THREE.SphereGeometry(1, 8, 5), FISHC[(f + zz > 0) % FISHC.length], 0, M(sx * (hw - t - 0.6) - 0.22 + f * 0.22, 0.92, zz, 1.4 + f * 0.2, 0, 0, [0.3, 0.07, 0.09]), false); }
      for (const sx of [-1, 1]) for (const lzz of [-0.5]) { W(k, box(0.3, 0.42, 0.3), 0xffd27a, 0, M(sx * (hw - t - 0.2), 3.0, lzz), false); W(k, box(0.38, 0.08, 0.38), C.IRON, 0, M(sx * (hw - t - 0.2), 3.25, lzz), false); }   // wall lanterns
    }, Y0);
    sign('fishmarket', 8.3, 2.1, F0.lx, Y0 + G + 1.75, FACADE_LZ + 0.24); hanging('fishmarket', F0.lx, w);
    // colliders: the walls (door gap 4.4 m), the counter, the back bench, the crates
    const box2 = (lx, lz, a, b) => addBox(...T(F0.lx + lx, cz + lz), a, b, yaw0);
    box2(0, -hd + t / 2, w + 0.6, t + 0.6); for (const sx of [-1, 1]) { box2(sx * (hw - t / 2), 0, t + 0.6, d + 0.6); box2(sx * px, hd - t / 2, pier + 0.3, t + 0.6); }
    box2(0, -hd + 2.3, CL + 0.4, 1.6); box2(0, -hd + t + 0.45, CL + 0.3, 1.0); for (const sx of [-1, 1]) for (const zz of [-1.2, 1.6]) addBox(...T(F0.lx+sx*(hw-t-.6),cz+zz),.90,.90,yaw0,{walkTop:true,y0:Y0,y1:Y0+.88});
  }
  // [v250] walk-in storefront colliders: walls + door gap (match Blender arch ow), no solid footprint — same pattern as fishHall / marketInside
  function shopWalkInCols(s) {
    for (const [lx, lz, a, b] of walkInWalls(s)) addBox(...T(lx, lz), a, b, yaw0);
  }
  // [outfit-store] Clothes + Accessories: one Blender building (GLB node 'shop_clothes') on both former plots, two arches, a middle wall
  // with an archway; both counters' colliders + the props ride in the GLB extras (building frame, relative to OUTFIT_STORE.lx).
  // Shared materials only: no lights, textures, canvases or extra WebGL contexts.
  // [clothes-aaa] one indoor camera box (town-local room box -> foot-world frame)
  function camRoom(R, ceil, base = Y0) { const mx = (R.lx0 + R.lx1) / 2, mz = (R.lz0 + R.lz1) / 2, [x, z] = T(mx, mz), [ex, ez] = T(mx + 1, mz), [fx, fz] = T(mx, mz + 1);
    CAM_ROOMS.push({ id: R.id, x, z, ux: ex - x, uz: ez - z, vx: fx - x, vz: fz - z, hw: (R.lx1 - R.lx0) / 2, hd: (R.lz1 - R.lz0) / 2, y0: base, ceil: base + ceil }); }
  function outfitStore() {
    const S = OUTFIT_STORE, glb = SHOPS_KIT && SHOPS_KIT.shops.shop_clothes;
    if (glb) {
      { const [x, z] = T(S.lx, cz); SHOP_PLACES.push({ id: 'shop_clothes', m: M(x, Y0, z, yaw0) }); }
      for (const [lx, lz, a, b] of outfitWalls()) addBox(...T(lx, lz), a, b, yaw0);
      for (const c of glb.colliders) { const [x, z] = T(S.lx + c[1], cz + c[2]); if (c[0] === 'c') addCirc(x, z, c[3]); else addBox(x, z, c[3], c[4], yaw0 + (c[5] || 0)); }
      for (const R of outfitRooms()) camRoom(R, S.ceil);
    } else {   // &shopsglb=0 / GLB failed: the plain 12 m house on the same footprint, one wide door (both prompts r 3.4 reach inside)
      stoneHouse(S.lx, S.w, 3, 0, { shop: true, hollow: true, openGround: true });
      shopWalkInCols({ lx: S.lx, w: S.w });
      sign(S.id, S.w * 0.62, 0.85, S.lx, Y0 + 4.35, FACADE_LZ + 0.52);
    }
  }
  SHOP_PLACES.length = 0; CAM_ROOMS.length = 0;
  // Use the EXACT shared W/box/M stone kit and masonry/trim/tile library layers as stoneHouse.
  function addHallParts(parts){for(const p of parts) { if((low&&p.detail)||(!low&&p.lowOnly)||p.glow)continue; // glow flames: render.js buildHQ (unlit, near only)
    const [x,z]=T(p.x,p.z); let geo;
    if(p.kind==='chandelier')geo=hqChandelierFrame();
    else if(p.kind==='gable'){geo=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(gableVertices(p),3));geo.computeVertexNormals();}
    else if(p.kind==='cyl'){const n=low?Math.max(8,p.n>>1):p.n;geo=p.half?new THREE.CylinderGeometry(p.r,p.r1,p.h,Math.max(4,n>>1),1,false,-Math.PI/2,Math.PI):cyl(p.r,p.r1,p.h,n);}else geo=box(p.w,p.h,p.d);   // half: exterior half-drum (towers)
    const add=()=>W(k,geo,Number(p.c.replace('#','0x')),p.mat||0,M(x,p.y,z,yaw0+(p.ry||0),p.rx||0,p.rz||0),false);
    if(p.gateTrim) k.detail('hq_spandrels',add);
    else if(p.ladder) k.detail('hq_roof_ladder',add);
    else if(p.kind==='chandelier')k.detail('hq_chandelier_supports',add);
    else add();
  }}
  // Do not renumber or modify existing editor geometry. The original
  // HQ is a reversible section, kept for any saved edit or Build Mode.
  if(k.visualSection)k.visualSection('hq_legacy_shell',()=>addHallParts(hqParts()));
  else addHallParts(hqParts());
  addHallParts([...hqLadderParts(),...(PET_REWORK&&!GUILD_PET?petShellParts():[])]);
  if(k.visualSection)k.visualSection('hq_producer_shell',()=>k.detail('hq_producer_shell',()=>addHallParts(hqNewParts())));
  // [post-hq-castle] one floor over the WHOLE footprint (the old rear mass is gone), the back dais (0.4 m: a step), and the
  // Hill Street door threshold, which meets the street flush (street H at lz -48 is ~2.7 = HQ.floor)
  for(const D of HQ_WALK_DECKS){const c=T(D.lx,D.lz);h.addDeck?.({id:D.id,x:c[0],z:c[1],hw:D.hw,hl:D.hl,yaw:yaw0+(D.ry||0),y:HQ.floor+D.top});}
  // Collision exists even before the interactive canvases load.
  const roof=HQ_ROOF, spanX=HQ.lx1-HQ.lx0, spanZ=HQ.lz1-HQ.lz0;
  const [roofX,roofZ]=T(roof.lx,roof.lz);
  h.addDeck?.({id:HQ_LADDER.id,x:roofX,z:roofZ,yaw:yaw0,y:roof.y,
    hw:spanX/2-roof.inset,hl:spanZ/2-roof.inset,minLayer:roof.y-.6});
  const hallBand={y0:HQ.floor-1,y1:roof.y-.6};
  for (const [lx,lz,w,d] of HQ_WALLS) addBox(...T(lx,lz),w,d,yaw0,hallBand);
  // Stop walking at the parapet, even over either arch. The reversible
  // ladder ride alone crosses the lip, so a cooldown cannot drop you in.
  const upper={y0:roof.y-.5,y1:roof.y+4.5};
  for(const x of [HQ.lx0+.3,HQ.lx1-.3]) addBox(...T(x,roof.lz),.6,spanZ,yaw0,upper);
  for(const z of [HQ.lz0+.3,HQ.lz1-.3]) addBox(...T(roof.lx,z),spanX,.6,yaw0,upper);
  for(const t of HQ_TOWERS) addCirc(...T(t.lx,t.lz),t.r+.35,0,upper);
  for(const x of [HQ.lx0+.4,HQ.lx1-.4]) addCirc(...T(x,HQ.lz0+.4),1.55,0,upper);
  addBox(...T(...HQ_LADDER.rung),.16,HQ_LADDER.halfWidth*2+.13,yaw0,hallBand);
  for (const [lx,lz,w,d] of HQ_OUTWORKS) addBox(...T(lx,lz),w,d,yaw0);   // p3 trench retaining walls
  addBox(...T(VILLAGE_ON?-39.3:-41.05,-57.2),VILLAGE_ON?10.6:14.1,1.2,yaw0);   // [post-village v3] trimmed 3.5 m for rental #24   // p9 yard retaining kerb
  camRoom({ id: HQ.id, lx0: HQ.lx0+.8, lx1: HQ.lx1-.8, lz0: HQ.lz0+.8, lz1: HQ.lz1-.5 }, HQ.ceil-.4, HQ.floor);
  if(PET_REWORK){ const S=PET_STORE, I=S.I, c=T((I.lx0+I.lx1)/2,(I.lz0+I.lz1)/2); h.addDeck?.({x:c[0],z:c[1],hw:(I.lx1-I.lx0)/2+.25,hl:(I.lz1-I.lz0)/2,yaw:yaw0,y:S.floor});   // [post-petstore] flat floor + threshold
    for (const [lx,lz,w,d] of PET_WALLS) addBox(...T(lx,lz),w,d,yaw0); for (const [,lx,lz,w,d] of PET_PROPS) addBox(...T(lx,lz),w,d,yaw0);
    camRoom({id:PET_SHOP.id,...I},S.ceil-.4,S.floor); }
  else camRoom({id:PET_SHOP.id,...PET_LOT.interior},4.1,petFloor(PET_LOT.lz));
  try { const t0 = performance.now(); buildVillage(h, { camRoom, Y0, C }); if (VILLAGE_ON) globalThis.__villageBuildMs = +(performance.now() - t0).toFixed(1); } catch (e) { console.warn('[post-village] build failed', e); }   // [post-village] townhouses, public hall and roads
  SHIP_STORE_PLACES.length = 0;
  if (TRADE_ROW_ON) registerTradeRow(h, camRoom, PLAZA_WEATHER_HALLS);
  else {
    // [ship-aaa] the Blender SHIP STORE hall when it loaded, else Emerly's procedural shell; the keepers stand behind the counters either way
    buildShipStore(h, { stoneHouse, shopWalkInCols, sign, glb: SHOPS_KIT && SHOPS_KIT.shops.ship_store, room: camRoom,
      place: (lx, lz) => { const [x, z] = T(lx, lz); SHOP_PLACES.push({ id: SHIP_STORE.id, m: M(x, Y0, z, yaw0) }); } });
    { const [x, z] = T(SHIP_STORE.lx, SHIP_STORE.lz); SHIP_STORE_PLACES.push(M(x, Y0, z, yaw0)); }
    outfitStore();
  }
  for (const s of STOREFRONTS) {
    if (s.id === 'shop_ships' || s.id === 'shop_upgrades') continue; // combined shell above, never attach old baked storefronts
    if (s.part === OUTFIT_STORE.id) continue; // [outfit-store] both areas live in the one building above (outfitStore)
    const glb = SHOPS_KIT && SHOPS_KIT.shops[s.id];
    if (glb) {   // [v250] Blender model already has open arch + interior; hollow walls + prop / awning-post colliders (no solid footprint)
      { const [x, z] = T(s.lx, cz); if (!s.walkIn) addBox(x, z, s.w + 0.6, ROW_D + 0.6, yaw0); SHOP_PLACES.push({ id: s.id, m: M(x, Y0, z, yaw0).scale(new THREE.Vector3(s.modelScaleX || 1, 1, 1)) }); }   // [v254] outside shops: solid footprint again
      if (s.walkIn) shopWalkInCols(s);
      for (const c of glb.colliders) {
        const sx = s.modelScaleX || 1, [x, z] = T(s.lx + c[1] * sx, cz + c[2]);
        if (c[0] === 'c') addCirc(x, z, c[3]); // conservative enclosing circle after width-only fit
        else if (sx !== 1) { const a = c[5] || 0; addBox(x, z, (Math.abs(Math.cos(a)) * c[3] + Math.abs(Math.sin(a)) * c[4]) * sx, Math.abs(Math.sin(a)) * c[3] + Math.abs(Math.cos(a)) * c[4], yaw0); }
        else addBox(x, z, c[3], c[4], yaw0 + (c[5] || 0));
      }
      { const [x, z] = T(s.lx, FACADE_LZ + 1.0); addBox(x, z, s.w * 0.6 + 0.4, 1.4, yaw0); } for (const sx of [-1, 1]) addCirc(...T(s.lx + sx * s.w * 0.33, FACADE_LZ + 2.5), 0.25);
      continue; }
    stoneHouse(s.lx, s.w, s.fl, s.v, { shop: true, hollow: !!s.walkIn });   // [v250] hollow: walls-only colliders (shopWalkInCols); [v254] outside shops solid
    if (s.walkIn) shopWalkInCols(s);
    at(s.lx, FACADE_LZ, 0, () => {                                          // walk-up counter + canvas awning on timber posts
      W(k, box(s.w * 0.6, 1.1, 1.0), C.WOOD, TIMBER, M(0, 0.55, 1.0)); W(k, box(s.w * 0.6 + 0.3, 0.14, 1.25), C.WOOD_L, TIMBER, M(0, 1.16, 1.0), false);
      for (const sx of [-1, 1]) W(k, box(0.22, 3.0, 0.22), C.WOOD_D, TIMBER, M(sx * s.w * 0.33, 1.5, 2.5), false);
      if (sculptedCloth) drape({width:s.w*0.72,depth:2.72,wallHeight:3.57,fall:0.55,panels:6,main:s.awn},0);
      else { W(k, box(s.w * 0.72, 0.12, 2.8), s.awn, CLOTH, M(0, 3.25, 1.35, 0, 0.24));
        for (let i = 0; i < 6; i++) W(k, box(s.w * 0.72 / 6 - 0.04, 0.45, 0.06), i % 2 ? 0xf2efe6 : s.awn, CLOTH, M(-s.w * 0.36 + (i + 0.5) * s.w * 0.12, 2.8, 2.72), false); }
      W(k, box(s.w * 0.64, 1.0, 0.16), C.WOOD_D, TIMBER, M(0, 4.35, 0.42), false);
    }, Y0);
    sign(s.id, s.w * 0.6, 0.85, s.lx, Y0 + 4.35, FACADE_LZ + 0.52); hanging(s.id, s.lx, s.w);
    { const [x, z] = T(s.lx, FACADE_LZ + 1.0); addBox(x, z, s.w * 0.6 + 0.4, 1.4, yaw0); } for (const sx of [-1, 1]) addCirc(...T(s.lx + sx * s.w * 0.33, FACADE_LZ + 2.5), 0.25); // counter + awning posts are solid
  }
  for (const hl of HALLS) {                                                 // stone warehouse: billboards on the ground floor
    if (TRADE_ROW_ON && hl.market) continue;
    const [x, z] = T(hl.lx, cz); if (!hl.market) addBox(x, z, hl.w + 0.6, ROW_D + 0.6, yaw0);   // [v248] the MARKETPLACE is walk-in (marketInside: walls only)
    if (hl.market) marketInside(hl);
    at(hl.lx, cz, 0, () => { if (!hl.market) { W(k, box(hl.w + 0.6, 0.7, ROW_D + 0.6), QUOIN, TRIM, M(0, 0.15, 0)); W(k, box(hl.w, 4.4, ROW_D), 0xa99f90, MASON, M(0, 2.7, 0)); }
      W(k, box(hl.w + 0.4, 0.4, ROW_D + 0.4), QUOIN, TRIM, M(0, 5.0, 0), false); W(k, box(hl.w, 3.6, ROW_D), 0xc9bfae, MASON, M(0, 6.9, 0));
      for (const sx of [-1, 1]) for (let q = 0; q < 6; q++) W(k, box(0.8, 0.9, 0.8), QUOIN, TRIM, M(sx * (hl.w / 2 - 0.3), 1.0 + q * 1.4, ROW_D / 2 - 0.3), false);
      if (hl.market) {
        // Hipped slate canopy ends behind the existing rooftop sign; keep sign position and legible silhouette.
        const hx = hl.w / 2 + .52, hz = ROW_D / 2 + .73, ridge = hx - 2.5;
        const v = [[-hx,8.97,-hz],[hx,8.97,-hz],[hx,8.97,hz],[-hx,8.97,hz],[-ridge,11.17,-.64],[ridge,11.17,-.64]];
        const faces = [[0,4,5],[0,5,1],[1,5,2],[2,5,4],[2,4,3],[3,4,0]];
        const roof = new THREE.BufferGeometry();
        roof.setAttribute('position', new THREE.Float32BufferAttribute(faces.flatMap(f => f.flatMap(i => v[i])),3));
        roof.computeVertexNormals();
        W(k, roof, 0x626c71, 29, M(0,0,0), false);
        frontDetail('market_hall_roof_trim', () => {
          W(k, box(hl.w + 1.1, .24, ROW_D + 1.5), 0x654830, TIMBER, M(0,8.85,0), false);
          W(k, box(ridge * 2, .10, .22), 0x556368, 0, M(0,11.19,-.64), false);
        });
      } else W(k, box(hl.w + 1.2, 0.4, ROW_D + 1.6), C.ROOF, 4, M(0, 8.9, 0)); W(k, box(hl.w * 0.7, 1.4, 0.2), C.WOOD_D, TIMBER, M(0, 9.9, ROW_D / 2 - 0.4), false);
      W(k, box(hl.w + 0.2, 0.3, 0.3), C.WOOD_D, TIMBER, M(0, 8.5, ROW_D / 2 + 0.2), false); }, Y0);
    sign('hall', hl.w * 0.66, 1.2, hl.lx, Y0 + 9.9, FACADE_LZ - 0.28);
    if (hl.market) marketHall(hl);   // [v240] entrance, MARKETPLACE signs, goods walls + tables
    if (hl.trending && !ON_PORTAL && HALL_BOARDS_ON) for (let i = 0; i < TRENDING.n; i++) { const lx = TRENDING.lx0 + i * (TRENDING.lx1 - TRENDING.lx0) / (TRENDING.n - 1);
      at(lx, FACADE_LZ, 0, () => W(k, box(2.9, 2.2, 0.2), C.WOOD_D, TIMBER, M(0, TRENDING.y, 0.12), false), Y0); sign('trend' + i, 2.6, 1.9, lx, Y0 + TRENDING.y, FACADE_LZ + 0.24); }
  }
  if (!ON_PORTAL) for (const [sym, lx] of Object.entries(TOKEN_SLOTS)) if (!A['bb' + sym] && !hallTokenHidden(sym) && !plazaBoardOff(sym)) {     // slot frames for boards not in this build
    at(lx, tokenSpot(sym).lz, 0, () => { for (const sx of [-1, 1]) W(k, box(0.26, 5.8, 0.26), C.WOOD_D, TIMBER, M(sx * 2.05, 2.9, 0)); W(k, box(4.5, 4.0, 0.24), C.WOOD_D, TIMBER, M(0, 3.75, 0)); }, Y0);
    sign('tok_' + sym, 4.1, 3.6, lx, Y0 + 3.85, tokenSpot(sym).lz + .14); }
  if (TOKENX_ON) { const [x, z] = T(62, -27.4); addBox(x, z, 4.9, 1.2, yaw0); }   // the v103 token exchange counter (was walk-through); [v240] hidden unless &tokenx=1
  for (const hs of HOUSES) { const glb = hs.glb && SHOPS_KIT && SHOPS_KIT.shops[hs.glb];
    if (glb) { const [x, z] = T(hs.lx, cz); addBox(x, z, hs.w + 0.6, ROW_D + 0.6, yaw0); SHOP_PLACES.push({ id: hs.glb, m: M(x, Y0, z, yaw0) }); continue; }
    stoneHouse(hs.lx, hs.w, hs.fl, hs.v); if (hs.tavern) hanging('tavern', hs.lx, hs.w); }
  if (!TRADE_ROW_ON) fishHall();   // [v247] the walk-in FISH MARKET on the shop row (#10 + #11)
  buildPlazaDressing(h);
  // ---- the waterfront boardwalk: flat east part at street level, gently sloped west part; stilts, a low sea rail between the jetty
  // roots (open at every jetty), bollards on the edge; the 5 jetties root into its outer edge at the same height ----
  // [Timothy] Blender docks (plazaShops.js DOCKS_KIT): boardwalk, jetty decks, pilings, bollards, mooring posts, rope, ladders and the
  // B1-B10 plaques come from assets/island/docks*.glb (same decks / heights / bollard spots, colliders from the GLB); the torch posts stay
  DOCK_PLACES.length = 0;
  const topProp=(y)=>({y0:y-.05,y1:y+2.5});
  const piling=(lx,lz,r,y0,y1)=>addCirc(...T(lx,lz),r,0,{y0,y1,dockPile:true});
  if (DOCKS_KIT) {
    DOCKS_KIT.chunks.forEach((c, i) => {
      const [x, z] = T(c.lx, c.lz);
      DOCK_PLACES.push({ i, m: M(x, 0, z, yaw0) });
      const J=JETTIES.find(j=>'dock_'+j.id===c.name);
      for (const q of c.colliders) {
        const h=topProp(J?.y ?? bwY(q[1]));
        if (q[0] === 'b') addBox(...T(q[1], q[2]), q[3], q[4], yaw0,h);
        else addCirc(...T(q[1], q[2]), q[3],0,h);
      }
    });
    // Baked support stations from tools/plaza_blender/docks_blender.py.
    // Low uses the reduced near LOD's actual rows rather than invisible piles.
    const B=BOARDWALK, segs=BW_SEGS.slice(0,12);
    const flat=(B.lx1-B.lxS)/6;
    for(let i=0;i<6;i++) segs.push([B.lxS+i*flat,B.lxS+(i+1)*flat,B.yE]);
    for(const [a,b,y] of segs) {
      const n=Math.max(1,Math.round((b-a)/5)), d=(b-a)/n;
      for(let i=0;i<n;i+=low?2:1) {
        const x=a+(i+.5)*d;
        if(!low && x<=B.lxS) piling(x,.6,.20,-4,y-.32);
        piling(x,7.6,.20,-4,y-.32);
      }
    }
    for(const J of JETTIES) for(let z=J.lz0+2.5;z<JETTY.lz1+.15;z+=low?12:6)
      for(const x of low?[-5.6,5.6]:[-5.6,0,5.6]) piling(J.lx+x,z,low?.26:.24,-4.5,J.y-.45);
  }
  if (!DOCKS_KIT) { const B = BOARDWALK, D = B.lz1 - B.lz0, zc = (B.lz0 + B.lz1) / 2;
    const plank = (a, b, ya, yb) => { const L = b - a, ang = Math.atan2(ya - yb, L), len = Math.hypot(L, ya - yb);
      at((a + b) / 2, zc, 0, () => { W(k, box(len, 0.3, D), 0x927558, 27, M(0, -0.15, 0, 0, 0, -ang));
        for (let x = -L / 2 + 2; x < L / 2; x += 5) {
          W(k, cyl(0.25, 0.3, 7, 6), C.WOOD_D, 2, M(x, -3.65 - x * Math.tan(ang), D / 2 - 0.3), false);
          const mid=(ya+yb)*.5-3.65-x*Math.tan(ang);
          piling((a+b)*.5+x,B.lz1-.3,.30,mid-3.5,mid+3.5);
        } }, (ya + yb) / 2); };
    // split into ~6 m bays: one long box stretches the wood atlas into sand-like streaks; bays keep the grain at pier scale
    for (const [a, b] of [[B.lx0, B.lxS], [B.lxS, B.lx1]]) { const n = Math.ceil((b - a) / 6), st = (b - a) / n;
      for (let i = 0; i < n; i++) { const xa = a + i * st, xb = xa + st; plank(xa, xb, bwY(xa), bwY(xb)); } }
    const roots = JETTIES.map(j => [j.lx - JETTY.w / 2, j.lx + JETTY.w / 2]).sort((p, q) => p[0] - q[0]), spans = []; let x0 = B.lx0;
    for (const [a, b] of roots) { spans.push([x0, a]); x0 = b; } spans.push([x0, B.lx1]);
    for (const [a, b] of spans) { if (b - a < 1) continue; const L = b - a, ya = bwY(a), yb = bwY(b), ang = Math.atan2(ya - yb, L);
      at((a + b) / 2, B.lz1 - 0.2, 0, () => { W(k, box(Math.hypot(L, ya - yb), 0.14, 0.14), C.WOOD_D, 2, M(0, 0.95, 0, 0, 0, -ang), false);
        for (let x = -L / 2 + 0.3; x <= L / 2; x += 2.5) W(k, cyl(0.07, 0.08, 1.0, 5), C.WOOD_D, 2, M(x, 0.45 + x * Math.tan(-ang), 0), false); }, (ya + yb) / 2);
      for (let x = a + 6; x < b - 3; x += 12) { const [bx, bz] = T(x, B.lz1 - 0.9); W(k, cyl(0.28, 0.34, 0.8, 8), C.IRON, 0, M(bx, bwY(x) + 0.4, bz), false); addCirc(bx, bz, 0.4,0,topProp(bwY(x))); } } }
  // Full-detail baked docks already contain their own ladders; neither the
  // mobile replacement nor the no-GLB fallback adds colliders or new prompts.
  buildDockRescueLadders({k,W,box,M,at,low,hasDockKit:!!DOCKS_KIT});
  // One surface contract feeds both the above walk deck and these matching
  // splayed oak filler planks. Keep the original sea rail and dock props.
  for(const j of BOARDWALK_JOIN){
    const mid=(j.a+j.b)*.5, len=j.b-j.a, count=low?9:12;
    const geo=(start,end,off)=>{
      const out=[];
      const P=(t,edge)=>{
        const o=j.side==='water'?j.maxA+t*(j.maxB-j.maxA):j.minA+t*(j.minB-j.minA);
        const z=edge?o:j.inner, y=j.ya+t*(j.yb-j.ya)+off;
        return [-len*.5+t*len,y,z];
      };
      const q=[P(start,false),P(start,true),P(end,false),P(end,true)];
      // The rim has a vertical face. Keep its opposite winding on each side.
      const rim=[q[1],q[3],q[1].map((v,i)=>i===1?v-.22:v),q[3].map((v,i)=>i===1?v-.22:v)];
      const order=j.side==='water'?[0,1,2,2,1,3]:[0,2,1,2,3,1];
      for(const ix of order)out.push(...q[ix]);
      if(off<0)for(const ix of [...order].reverse())out.push(...rim[ix]);
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(out,3));
      g.computeVertexNormals();return g;
    };
    const timber=[0x927558,0x95795b,0x967b5f,0x907659];
    k.detail('boardwalk_join_'+j.side,()=>at(mid,0,0,()=>{
      W(k,geo(0,1,-.025),0x5d4731,2,M(),false);
      for(let i=0;i<count;i++){
        const a=i/count+(i===0?0:.0014), b=(i+1)/count-(i===count-1?0:.0014);
        W(k,geo(a,b,0),timber[(i*3)%timber.length],27,M(),false);
      }
    },0));
  }
  for (const j of JETTIES) { const L = JETTY.lz1 - j.lz0;
    if (!DOCKS_KIT) at(j.lx, (j.lz0 + JETTY.lz1) / 2, 0, () => {
      { const n = Math.ceil(L / 6), st = L / n; for (let i = 0; i < n; i++) for (const sx of [-1, 1]) W(k, box(JETTY.w / 2, 0.3, st), 0x927558, 27, M(sx * JETTY.w / 4, j.y - 0.15, -L / 2 + (i + 0.5) * st)); } // 6 x 6 m bays (grain at pier scale) for (let zz = -L / 2 + 2; zz < L / 2; zz += 6) for (const sx of [-JETTY.w / 2 + 0.4, 0, JETTY.w / 2 - 0.4]) W(k, cyl(0.28, 0.32, 8, 6), C.WOOD_D, 2, M(sx, j.y - 4.3, zz), false);
      for (const sx of [-1, 1]) for (const zz of [-16, 0, 16]) W(k, cyl(0.28, 0.34, 0.8, 8), C.IRON, 0, M(sx * (JETTY.w / 2 - 0.5), j.y + 0.4, JETTY.shipLz - (j.lz0 + JETTY.lz1) / 2 + zz), false); // bollards
    }, 0);
    if (!DOCKS_KIT) for (const sx of [-1, 1]) for (const zz of [-16, 0, 16]) addCirc(...T(j.lx + sx * (JETTY.w / 2 - 0.5), JETTY.shipLz + zz), 0.4,0,topProp(j.y));
    for (const sx of [-1, 1]) { const [x, z] = T(j.lx + sx * (JETTY.w / 2 - 0.6), JETTY.lz1 - 1); torchPost(k, F, x, j.y, z); addCirc(x, z, 0.3,0,topProp(j.y)); const [x0, z0] = T(j.lx + sx * (JETTY.w / 2 + 0.6), BOARDWALK.lz1 - 0.6); torchPost(k, F, x0, bwY(j.lx), z0); addCirc(x0, z0, 0.3,0,topProp(bwY(j.lx))); } }
  return signs;
}

// review-only ship footprints (?plaza=2&pvships=1): hull box + the full yard / bowsprit footprint outline per berth
export function buildBerthPreview() {
  if (!SHOW_SHIPS) return null; const g = new THREE.Group(); g.name = 'plaza_v2_berth_preview';
  import('./coast.js').then(CO => { const hullM = new THREE.MeshLambertMaterial({ color: 0x7b3b20 }), lineM = new THREE.LineBasicMaterial({ color: 0xffe14a }), laneM = new THREE.LineBasicMaterial({ color: 0x4af0ff });
    const hullG = new THREE.BoxGeometry(SHIP.beam, 6, SHIP.hullLen), inst = new THREE.InstancedMesh(hullG, hullM, BERTHS.length), m = new THREE.Matrix4(), yaw = CO.t2wYaw(0);
    const rect = (lx0, lx1, lz0, lz1, y) => [[lx0, lz0], [lx1, lz0], [lx1, lz1], [lx0, lz1], [lx0, lz0]].map(([a, b]) => { const [x, z] = CO.t2w(a, b); return new THREE.Vector3(x, y, z); });
    BERTHS.forEach((b, i) => { const [x, z] = CO.t2w(b.lx, b.lz); m.compose(new THREE.Vector3(x, 0.5, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1)); inst.setMatrixAt(i, m);
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(rect(b.lx - SHIP.yardW / 2, b.lx + SHIP.yardW / 2, b.lz - SHIP.aft, b.lz + SHIP.fwd, 0.6)), lineM)); });
    g.add(inst); g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(rect(APPROACH.lx0, APPROACH.lx1, APPROACH.lz0, APPROACH.lz0 + 60, 0.6)), laneM)); });
  return g;
}

// the sign mesh
export function buildPlazaSigns(signs) {
  const L = signList(), CW = 512, RH = 128, cv = document.createElement('canvas'), SK = PHONE_TEX ? 0.625 : 1; cv.width = CW * SK; cv.height = RH * L.length * SK; const g = cv.getContext('2d'), R = {}; g.setTransform(SK, 0, 0, SK, 0, 0); // [mobile-perf-2] phones: 8.4 -> 3.3 MB, same layout
  const skull = new Image(); skull.src = 'assets/skull_transparent.png';
  const paint = () => L.forEach((s, i) => { const y = i * RH; g.fillStyle = s.bg; g.fillRect(0, y, CW, RH); g.strokeStyle = s.col; g.lineWidth = 8; g.strokeRect(6, y + 6, CW - 12, RH - 12);
    if (s.skull) {
      const bevel = g.createLinearGradient(0,y,0,y+RH);
      bevel.addColorStop(0,'rgba(255,222,146,0.32)');
      bevel.addColorStop(.43,'rgba(40,20,8,0.04)');
      bevel.addColorStop(1,'rgba(8,4,2,0.54)');
      g.fillStyle=bevel; g.fillRect(11,y+11,CW-22,RH-22);
      g.strokeStyle='#ba8c49'; g.lineWidth=2; g.strokeRect(14,y+14,CW-28,RH-28);
      for(const x of [20,CW-20]) for(const dy of [20,RH-20]){
        g.beginPath();g.arc(x,y+dy,3.7,0,2*Math.PI);g.fillStyle='#ffdb85';g.fill();
      }
    }
    const sk = s.skull && skull.complete && skull.naturalWidth, x0 = sk ? 60 : 0; if (sk) g.drawImage(skull, 18, y + 18, 92, 92);
    let px = s.big ? 96 : 84; g.font = `${px}px "Just Another Hand", cursive`; while (px > 30 && g.measureText(s.text).width > CW - 40 - x0 * 1.6) { px -= 4; g.font = `${px}px "Just Another Hand", cursive`; }
    if(s.skull){
      g.textAlign='center';g.textBaseline='middle';g.fillStyle='#160e09';
      g.fillText(s.text,CW/2+x0*.8+2,y+RH/2+7);
    }
    g.fillStyle = s.col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.text, CW / 2 + x0 * 0.8, y + RH / 2 + 4); R[s.key] = [1 - (i + 1) / L.length, 1 - i / L.length]; });
  paint();
  const geos = []; for (const [key, w, hh, m] of signs) { const r = R[key]; if (!r) continue; const pg = new THREE.PlaneGeometry(w, hh), uv = pg.attributes.uv;
    for (let q = 0; q < uv.count; q++) uv.setY(q, r[0] + uv.getY(q) * (r[1] - r[0])); pg.applyMatrix4(m); geos.push(pg); }
  if (!geos.length) return null;
  const pos = [], uvs = [], idx = []; let base = 0; for (const pg of geos) { pos.push(...pg.attributes.position.array); uvs.push(...pg.attributes.uv.array); idx.push(...Array.from(pg.index.array, v => v + base)); base += pg.attributes.position.count; pg.dispose(); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(idx);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); mesh.name = 'plaza_v2_signs';
  const repaint = () => { paint(); tex.needsUpdate = true; }; skull.onload = repaint; document.fonts?.load?.('84px "Just Another Hand"').then(repaint).catch(() => {});
  return mesh;
}
