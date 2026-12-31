import {physicalRetailCounters} from '../retailRegistry.js';
import { TRADE_ROW_ON } from '../island/tradeConfig.js';
import { SHIPWRIGHT_SERVICE } from '../island/shipwrightHall.js';
import { SHIP_STORE } from '../island/shipStore.js';
import { KING_OF_THE_HILL_TITLE } from '../captainBoard.js';
import {eastPort,remoteOn} from './eastPort.js';
import {berthRecoveryLadders} from './ladders.js';
import { HQ, PET_SHOP } from '../pumpfun/site.js';
import { APP_SIGN } from '../pumpfun/appSign.js';
// [Emerly] PUMPFUN PIRATES docking + on-foot: the HARBOR LAYOUT CONFIG. Everything in js/dock/* and js/onfoot/* is driven by
// this data (no hard-wired piers), so a new waterfront only has to change the source data, not the mechanics.
//
// A layout (all positions in the GAME's harbor world frame, metres; yaw = ship/pirate heading, forward = (sin yaw, cos yaw)):
//   id            string
//   berths[]      { id, x, z, yaw, len, beam, ashore: { x, z }, out: { x, z } }   yaw = the parked ship's bow; out = unit
//                 vector to open water (SET SAIL eases forward and swings that way). ashore = where the pirate steps onto a deck.
//   safe          { kind: 'circle', x, z, r } | { kind: 'poly', pts: [[x, z], ...] } (+ exit: { x, z } = where AI heads to leave it)
//   graceS        seconds after leaving the zone before you may fire
//   decks[]       { id, x, z, yaw, hw, hl, y }   walkable oriented rectangles over water (piers, boardwalks, jetties): centre,
//                 yaw of the long axis, half-width (across), half-length (along), deck top. Steps on / off are implied (<= 2.4 m).
//   interact[]    { id, kind, x, z, r, label }   kinds: waves | arena | squadhall | spyglass | shop | stall | tavern | bounties |
//                 exchange | market | dig | cave   (foot.js INTERACT points are added by world.js)
//   shipCircles[] { x, z, r, h }   solid water-line circles for ships + cannonballs (pier stems / heads, quay, mole, land edge)
//   footToHarbor / harborToFoot   the frame between Raul's on-foot island (js/island/foot.js world) and the harbor
//   spawn         { x, z, yaw }   fallback stand point after GO ASHORE
//
// SOURCE: Raul's coast data js/island/coast.js (raul/harbor-coast aa0fd43, ?coast=1): the town + 8 berths are built into the
// harbor-facing (west) coast of the main island; harbor frame = foot world - HC (no rotation), spawn 0,0 = foot (-890, -150).
// Nothing here is a number of ours except the deck heights / margins marked RAUL below and the berth exit swing.
import * as CO from '../island/coast.js';

const DECK_Y = CO.BOARDWALK.y + 0.15;      // RAUL: plank top of the boardwalk / pier stems / T-heads (kit modules sit at PY)
const HEAD_ASHORE_LZ = 42.6;               // RAUL: where a pirate stands on the T-head next to his ship (heads span lz 40..44)
const L = (lx, lz) => CO.toHarbor(...CO.t2w(lx, lz));
const rect = (id, lx0, lx1, lz0, lz1, y = DECK_Y) => { const [x, z] = L((lx0 + lx1) / 2, (lz0 + lz1) / 2);
  return { id, x, z, yaw: CO.t2wYaw(0), hw: (lx1 - lx0) / 2, hl: (lz1 - lz0) / 2, y }; };   // long axis = town lz (out to sea)

// Main Street shop doors: the same lot walk as foot.js buildStreet (signs '-1:1' tavern, '-1:4' bounties; the SHOP door is
// foot.js SHOP_SPOTS.shop)
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
function streetLots(S) { const lots = []; for (let z = S.z0 - 10, n = 0; z > S.z1 + 8; n++) { const w = 7 + hash(n, 3) * 4; lots.push([z - w / 2, w, n]); z -= w + 1.6; } return lots; }

// Admission can overlap the terrain import and shore survey with the profile.
// Keep the prepared layout only until its first world takes ownership. That
// world appends interactions and other runtime data to these arrays.
let preparedLayout = null;
export function prepareDockLayout() {
  if (!preparedLayout) {
    const task = buildLayout();
    preparedLayout = task;
    task.catch(() => { if (preparedLayout === task) preparedLayout = null; });
  }
  return preparedLayout;
}
export function coastLayout() {
  const task = preparedLayout;
  preparedLayout = null;
  return task || buildLayout();
}

async function buildLayout() {
  const FM = await import('../island/foot.js'); // the on-foot island (heightmap built on import; coast mode follows ?coast=1)
  const footToHarbor = CO.toHarbor, harborToFoot = CO.fromHarbor;
  const sea = (() => { const [a, b] = L(0, 0), [c, d] = L(0, 1); return { x: c - a, z: d - b }; })(); // town +lz = out to sea
  // ---- berths ----
  const berths = CO.COAST_BERTHS.map(b => { const [ax, az] = L(b.lx, b.quay ? b.ashoreLz : HEAD_ASHORE_LZ); // [v117] quay berths step onto the seawall
    const bl = (s) => L(b.lx + s * (b.len / 2 - 5), b.quay ? b.ashoreLz + 1.6 : CO.PIERS[0].head1 - 0.6);  // mooring bollards at bow + stern
    const [ex, ez] = L(b.lx, b.quay ? 0 : CO.PIERS[0].head1);
    return { edge: { x: ex, z: ez }, away: sea, id: b.id, x: b.hx, z: b.hz, yaw: b.yaw, len: b.len, beam: b.maxBeam, quay: !!b.quay, outLen: b.outLen, ashore: { x: ax, z: az, y: b.quay ? CO.QUAY.y : DECK_Y }, bollards: [bl(-1), bl(1)], out: sea }; });
  // ---- walkable decks over water (the quay, plaza and mole are terrain in foot.js coast mode) ----
  const B = CO.BOARDWALK, PV2 = FM.PLAZA_SHOPS_ON && FM.PLAZA_SHOPS_ON !== FM.PLAZA_SHOPS; // [Timothy] ?plaza=2 (js/island/plazaTown.js): 10 jetty berths, dock ramp
  const PVH = PV2 ? FM.PV.harborParts(L, CO.t2wYaw) : null;
  const decks = PV2 ? [rect('boardwalk', B.lx0, FM.PV_DOCK.deckEnd, B.lz0, B.lz1)] : [rect('boardwalk', B.lx0, B.lx1, B.lz0, B.lz1)]; // v2: + the waterfront boardwalk (PVH.decks)
  if (PVH) { decks.push(...PVH.decks); berths.length = 0; berths.push(...PVH.berths); }
  for (const p of CO.PIERS) { if (PVH && !FM.PV.keepOldPier(p.lx)) continue;
    decks.push(rect('stem' + (p.k + 1), p.lx - 2.6, p.lx + 2.6, p.lz0 - 1, p.head0 + 0.5));
    decks.push(rect('head' + (p.k + 1), p.lx - p.half, p.lx + p.half, p.head0, p.head1));
    decks.push(rect('jetty' + (p.k + 1), p.lx - 32.6, p.lx - 27.4, 3, 22));
  }
  // ---- ship colliders: pier stems + T-heads, side jetties, quay face, mole, land edge ----
  const shipCircles = [], ring = (lx, lz, r, h = DECK_Y + 2) => { const [x, z] = L(lx, lz); shipCircles.push({ x, z, r, h, pier: true }); };
  if (PVH) shipCircles.push(...PVH.circles);
  for (const p of CO.PIERS) { if (PVH && !FM.PV.keepOldPier(p.lx)) continue; for (let lz = p.lz0; lz <= p.head0; lz += 4) ring(p.lx, lz, 3.2);
    for (let lx = p.lx - p.half + 2; lx <= p.lx + p.half - 2; lx += 4) ring(lx, (p.head0 + p.head1) / 2, 2.6);
    for (let lz = 4; lz <= 22; lz += 4) ring(p.lx - 30, lz, 3); }
  { const m = CO.MOLE; for (let lz = m.lz0; lz <= m.lz1; lz += 5) ring(m.lx, lz, m.w / 2 + 0.5, m.y + 3); ring(m.lx, m.lz1, m.tipR, m.y + 3); }
  if (PVH) { // Cover the new junction's sea face, behind the existing berth exits.
    const J = CO.MOLE_JOIN;
    for (let lx = J.lx0 + 2; lx <= J.lx1 - 1; lx += 3) ring(lx, J.lz1 - 2.25, 2.25, J.hillY + 3);
  }
  if (CO.ISLET) ring(CO.ISLET.lx, CO.ISLET.lz, 5.8, 20); // [v108] the sandbar lighthouse (tower + stone apron): ships bump it, cannonballs stop on it
  // The harbor frame is translation-only. Avoid allocating a coordinate
  // pair for every height lookup in the shoreline survey.
  const SAMPLE = 8, [ox, oz] = harborToFoot(0, 0);
  const land = (x, z) => FM.H(x + ox, z + oz) > -0.8;
  for (let x = -480; x <= 560; x += SAMPLE) for (let z = -480; z <= 480; z += SAMPLE) {
    if (x * x + z * z > 560 * 560) continue;
    const height = FM.H(x + ox, z + oz);
    if (!(height > -0.8)) continue;
    if (land(x + SAMPLE, z) && land(x - SAMPLE, z) && land(x, z + SAMPLE) && land(x, z - SAMPLE)) continue; // interior
    shipCircles.push({ x, z, r: SAMPLE * 0.78, h: Math.max(4, height + 6) });
  }
  // ---- interact points ----
  const interact = [], PP = Object.fromEntries(CO.PLAZA_POIS.map(q => [q.id, q]));
  const P = (id, kind, lx, lz, label, r = 3.2) => { const [x, z] = L(lx, lz); interact.push({ id, kind, x, z, r, label }); };
  const standingPoint=CO.boardApproach(PP.arena);
  P('arena','arena',standingPoint.lx,standingPoint.lz,KING_OF_THE_HILL_TITLE+' · STANDINGS / JOIN',3.6);
  if (CO.TOKENX_ON) P('exchange', 'exchange', PP.exchange.lx, PP.exchange.lz + 4.2, 'TOKEN EXCHANGE'); // [v240] kiosk + prompt hidden unless &tokenx=1 (dock/index.js 'exchange' case kept)
  // [v103] the old HARBOR MARKET: CLOTHES SHOP + SHIP SKINS / UPGRADES shops and the three token billboards (foot.js PLAZA_*)
  for (const sp of (FM.PLAZA_SHOPS_ON || FM.PLAZA_SHOPS)) { if (!sp.vendor && !sp.soon) continue;
    // Keep Otto's stable mission target ID while replacing both live desks.
    if(PV2 && TRADE_ROW_ON && SHIP_STORE.counters.some(c=>c.id===sp.id)){
      const S=SHIPWRIGHT_SERVICE;
      if(sp.id===S.id){
        const [x,z]=L(SHIP_STORE.lx+S.x,SHIP_STORE.lz+S.promptZ);
        interact.push({id:S.id,kind:'shop',vendor:S.vendor,mapHidden:true,x,z,r:S.promptR,label:S.label});
      }
      continue;
    }
    const [x, z] = L(sp.lx, sp.promptLz != null ? sp.promptLz : sp.lz + 3.8); // [v250] walk-in: STOREFRONTS.promptLz on the shop floor; old v1 plaza keeps street lz+3.8
    interact.push(sp.vendor ? { id: sp.id, kind: 'shop', vendor: sp.vendor, slot: sp.slot, open: sp.open, ...(sp.mapHidden ? { mapHidden: true } : {}), x, z, r: 3.4, label: sp.label } : { id: sp.id, kind: 'soon', x, z, r: 3.4, label: sp.soon }); }
  if (PV2) { P(HQ.id, 'pumpfun', HQ.prompt.lx, HQ.prompt.lz, 'PUMPFUN PIRATES · LIVE TOKEN BOARDS', HQ.prompt.r);
    // [pumpfun-app-sign] E / pad A near either app plaque opens the referral URL
    P('hq_app_front', 'referral', APP_SIGN.front.lx, -27.0, APP_SIGN.label, APP_SIGN.promptR);
    P('hq_app_hill', 'referral', HQ.lx1 + 2.2, HQ.hillDoor.lz + APP_SIGN.hill.lzOff, APP_SIGN.label, APP_SIGN.promptR);
    const [px,pz]=L(PET_SHOP.lx,PET_SHOP.lz); interact.push({id:PET_SHOP.id,kind:'shop',vendor:'pets',x:px,z:pz,r:PET_SHOP.r,label:'PET STORE · PARROTS & COMPANIONS'}); }
  for (const tb of (FM.PLAZA_TOKENS_ON || FM.PLAZA_TOKENS)) { const [x, z] = tb.wall ? L(tb.lx - 2.2, tb.lz) : L(tb.lx, tb.lz + 2.2); interact.push({ id: 'token_' + tb.sym, kind: 'token', sym: tb.sym, x, z, r: 2.4, label: (FM.PLAZA_TOKENS_TITLE?.[tb.sym] || '$' + tb.sym) + ' · CA + PUMP.FUN' }); }
  // Timothy's SHOP door + the red / blue stalls: foot.js fills SHOP_SPOTS while it builds the street (createFoot), so world.js
  // calls this right after
  const shopInteract = () => Object.values(FM.SHOP_SPOTS).map(s => { const [x, z] = footToHarbor(s.x, s.z);
    return { id: s.id, kind: s.id === 'shop' ? 'shop' : 'stall', x, z, r: s.r + 0.6, label: s.id === 'shop' ? 'SHOP · SKINS + GEAR' : s.label.replace(/^E · /, '') }; });
  { const S = FM.STREET, lots = streetLots(S), sign = { tavern: [-1, 1], bounties: [-1, 4] }; // [hide-tavern] gated by CO.SHOW_*
    for (const [kind, [side, n]] of Object.entries(sign)) {
      if (kind === 'tavern' && !CO.SHOW_TAVERN) continue; if (kind === 'bounties' && !CO.SHOW_BOUNTY_BOARDS) continue;
      const lot = lots[n]; if (!lot) continue;
      const [x, z] = footToHarbor(...FM.townToWorld(S.x + side * (S.half - 0.5), lot[0])); interact.push({ id: kind, kind, x, z, r: 3.4, label: kind === 'tavern' ? 'TAVERN' : 'BOUNTY BOARD' }); } }
  // ---- SAFE HARBOR: Raul's town-local polygon (berths + 22 m, quay front, mole) ----
  const safe = { kind: 'poly', pts: CO.SAFE.map(([lx, lz]) => L(lx, lz)), exit: { x: 0, z: 0 } };
  const spawn = PVH ? PVH.spawn : (() => { const [x, z] = L(PP.arrive.lx, PP.arrive.lz); return { x, z, yaw: CO.t2wYaw(Math.PI) }; })();
  const east=remoteOn()?eastPort(footToHarbor):null;
  if(east){
    berths.push(...east.berths); decks.push(...east.decks); shipCircles.push(...east.circles);
  }
  const berthRescue = berthRecoveryLadders(PVH ? berths : berths.filter(b => b.remote));
  if(PV2&&TRADE_ROW_ON)interact.push(...physicalRetailCounters({building:'ship_store',origin:{x:SHIP_STORE.lx,z:SHIP_STORE.lz},toHarbor:L,floorY:FM.PV.STREET_Y}));
  return { east, berthRescue, id: 'raul-coast-aa0fd43', shopInteract, berths, decks, safe, graceS: 4, interact, shipCircles, spawn, footToHarbor, harborToFoot, FM, CO, deckY: DECK_Y };
}
