// [ground-lowres] BANKSY t2776u / t2777u: on LOW the foot terrain mesh uses an 8 m LOD (step 2) even
// next to the camera, while the height grid and the flatten stamps are 4 m. A coarse triangle whose
// vertices sit on the hillside just outside a street or a building interpolates through the cobbles
// and the interior floors. Collision (H(), blocked()'s slope check) uses the same 4 m bilinear grid,
// so those unflattened corners also make the walk snag or pop. This cut runs last in the height
// fill: it only LOWERS ground under every paved street, plaza and building floor (plus a 5.5 m
// margin, so every 4 m triangle that overlaps a footprint has all four vertices down) and eases
// back to the hillside over 3.5 m. Where two paved surfaces overlap (Hill Street over the plaza
// slab, a shop floor over the street), the HIGHER surface wins, so a hall is never cut down to a
// lower neighbour. Visible mesh tops stay where they are; terrain sits ~3 cm under them.
// Hill-street shop GLBs are still placed at H(door) ≈ the street grade.
import { VILLAGE_ON, VILLAGE_ROADS, VILLAGE_LOTS, PLAZA_EXT, roadY, floorOf } from './village.js';
import { STREET_Y, SLAB } from './plazaTown.js';
import { HQ, PET_STORE } from '../pumpfun/site.js';
import { RENTABLE_SHOPS, SQUAD_HALL } from './hillShops.js';
import { CASINO_ON, CASINO_HALL, CASINO_WING, CASINO_FLAT } from './casinoData.js';

export const PAVE_MARGIN = 5.5;   // > one 4 m cell, enough for HIGH / forced-urban LOW (step 1)
export const PAVE_BLEND = 3.5;
const UNDER = 0.02;               // sit just under the visible slab / plank / gravel (under the 3 cm street-grade walk tolerance)

const hillGrade = (lz) => 3.0 + Math.max(0, -lz - 50) * 0.11;   // QUAY.y (2.6) + 0.4 + 0.11 m/m, same as foot.js
function shopY(s, lz) {
  const I = s.interior;
  if (I?.floorY) {
    const t = I.lz1 === I.lz0 ? 0 : (lz - I.lz0) / (I.lz1 - I.lz0);
    return I.floorY.atLz0 + (I.floorY.atLz1 - I.floorY.atLz0) * t;
  }
  if (I?.slope) return hillGrade(lz);
  return s.doorY ?? hillGrade(lz);
}

// World-space AABB of every region we cut (town-local, plus a generous pad). foot.js uses this
// to keep those terrain chunks on the 4 m LOD even on LOW, so 8/16/32 m triangles cannot skip
// the flattened vertices.
export const PAVE_TOWN_BB = Object.freeze({ lx0: -160, lx1: 115, lz0: -230, lz1: 12 });

// Candidate bounds include the full verge and an epsilon beyond it, so
// every original contributing floor (including ties) is tested in order.
// These are the authored plan only: player edit heights still enter as h.
const SIZE=16,plotKey=(i,j)=>i*1024+j,NO_PLOTS=[];
let plots;
function indexPlots(){
  const bins=new Map();
  function add(x0,x1,z0,z1,y,margin=PAVE_MARGIN,blend=PAVE_BLEND){
    const r=[x0,x1,z0,z1,y,margin,blend],reach=margin+blend+1e-6;
    for(let x=Math.floor((x0-reach)/SIZE);x<=Math.floor((x1+reach)/SIZE);x++)
      for(let z=Math.floor((z0-reach)/SIZE);z<=Math.floor((z1+reach)/SIZE);z++){
        const k=plotKey(x,z);
        let list=bins.get(k);
        if(!list)bins.set(k,list=[]);
        list.push(r);
      }
  }
  add(SLAB.lx0, SLAB.lx1, SLAB.lz0, SLAB.lz1, STREET_Y, 4, 3);
  add(6 - 7, 6 + 7, -208, -40, (x, z) => hillGrade(z), 5.5, 3.5);
  if (VILLAGE_ON) {
    add(PLAZA_EXT.lx0, PLAZA_EXT.lx1, PLAZA_EXT.lz0, PLAZA_EXT.lz1, STREET_Y, 4, 3);
    for (const r of VILLAGE_ROADS) add(r.lx0, r.lx1, r.lz0, r.lz1, (x, z) => roadY(r, x, z) + 0.05, 4, 3);
    for (const o of VILLAGE_LOTS) {
      const y = floorOf(o) + 0.12;
      add(o.lx0, o.lx1, o.lz0, o.lz1, y);
      if (o.annex) add(o.annex[0], o.annex[1], o.annex[2], o.annex[3], y);
    }
  }
  add(HQ.lx0, HQ.lx1, HQ.lz0, HQ.lz1, HQ.floor);
  if (PET_STORE) add(PET_STORE.x0, PET_STORE.x1, PET_STORE.z0, PET_STORE.z1, PET_STORE.floor);
  for (const s of RENTABLE_SHOPS) {
    const I = s.interior; if (!I) continue;
    add(I.lx0, I.lx1, I.lz0, I.lz1, (x, z) => shopY(s, z));
  }
  if (SQUAD_HALL?.rect) {
    const R = SQUAD_HALL.rect, I = SQUAD_HALL.interior;
    add(R.lx0, R.lx1, R.lz0, R.lz1, (x, z) => (I?.floorY ? shopY(SQUAD_HALL, z) : hillGrade(z)));
  }
  if (CASINO_ON) {
    const H = CASINO_HALL, W = CASINO_WING;
    if (H?.rect) add(H.rect.lx0, H.rect.lx1, H.rect.lz0, H.rect.lz1, CASINO_FLAT ?? 2.69);
    if (W?.rect) add(W.rect.lx0, W.rect.lx1, W.rect.lz0, W.rect.lz1, CASINO_FLAT ?? 2.69);
  }
  return bins;
}

export function paveCover(lx, lz, h) {
  if (lx < PAVE_TOWN_BB.lx0 || lx > PAVE_TOWN_BB.lx1 || lz < PAVE_TOWN_BB.lz0 || lz > PAVE_TOWN_BB.lz1) return h;
  // Inside a footprint (d == 0, plus 20 cm of wall): that surface owns the cut. A neighbour's
  // margin must not impose a TALLER target that would leave a hillside standing inside a lower room
  // (HQ behind lot #24, the plaza under Hill Street's first metres).
  // Inside one or more footprints: the HIGHEST of those surfaces wins (Hill Street over the plaza
  // slab, a shop floor over the street). In the verge only: the LOWEST nearby pavement wins, so a
  // tall neighbour's margin cannot leave a hillside standing through a lower room (HQ behind lot 16).
  // Verge rule: within CLOSE metres of one or more footprints, cut to the LOWEST of those (so a
  // 4 m vertex in the alley between a tall lot and a lower room cannot stay at the tall floor and
  // interpolate through the lower room). Beyond CLOSE, only the NEAREST pavement counts — a low
  // floor 7 m away (HQ's blend zone) must not drag Hill Street or a shop door down a metre.
  const CLOSE = 2.5;
  plots ??= indexPlots();
  let inside = -1e9, closeMin = 1e9, closeN = 0, farTgt = 0, farW = 0;
  const consider = (x0, x1, z0, z1, y, margin = PAVE_MARGIN, blend = PAVE_BLEND) => {
    const dx = Math.max(x0 - lx, 0, lx - x1), dz = Math.max(z0 - lz, 0, lz - z1), d = Math.hypot(dx, dz);
    if (d >= margin + blend) return;
    const tgt = typeof y === 'function' ? y(lx, lz) : y;
    if (d <= 0.2) { if (tgt > inside) inside = tgt; return; }
    if (d <= CLOSE) { closeMin = Math.min(closeMin, tgt); closeN++; return; }
    const w = d <= margin ? 1 : (() => { const t = 1 - (d - margin) / blend; return t * t * (3 - 2 * t); })();
    if (w > farW) { farTgt = tgt; farW = w; }
  };

  for(const r of plots.get(plotKey(Math.floor(lx/SIZE),Math.floor(lz/SIZE))) || NO_PLOTS)
    consider(...r);
  if (inside > -1e8) return Math.min(h, inside - UNDER);
  if (closeN) return Math.min(h, closeMin - UNDER);
  if (farW <= 0) return h;
  const tgt = farTgt - UNDER;
  return h * (1 - farW) + Math.min(h, tgt) * farW;
}
