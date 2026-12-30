// Graded streets, sealed townhouses and the walk-in DIN hall at lot 23.
// The houses share their geometry and texture palette with Hill Street.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { villageHouse, houseGeometry, houseRoofSurvey } from './townHouses.js';
import { HQ } from '../pumpfun/site.js';
import { VILLAGE_ON, VILLAGE_ROADS, VILLAGE_LOTS, VILLAGE_HALL, USA_HALL, USA_PORTICO, PLAZA_EXT, lotFrame, floorOf, roadY, roadLift, RUM_HILL_EDGE } from './village.js';
const POOLS = [];   // [x, y, z, r] foot-world, filled by buildVillage, drawn by buildVillagePools
// [village-opt] the village used to be folded into the ONE coast kit mesh, synchronously inside buildCoast: ~130-200 ms of
// Kit.add (de-index, vertex colours, terrain AO, outline shells) on the harbor load path, a coast mesh that could never be
// culled (the village drew whenever any of the waterfront was on screen) and coast piece ids shifted by the village's pieces.
// Register collision and navigation now, then build visible exteriors in four
// culled batches. Only the public hall needs a near-only interior.
class RecKit {
  constructor(src = null) { this.stack = src ? src.stack : [new THREE.Matrix4()]; this.q = []; this.ao = src ? src.ao : null; }
  at(m, fn) { this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m)); fn(); this.stack.pop(); }
  add(geo, color, opts = {}) { this.q.push([geo, color, opts, this.stack[this.stack.length - 1].clone()]); return geo; }
  reserve(m) { this.q.push([null, 0, {m}, this.stack[this.stack.length - 1].clone()]); }
}
const LAZY = (make) => ({ lazy: make });   // [village-opt] geometry built at replay time, not on the load path
const realGeo = (g) => (g && g.lazy ? g.lazy() : g);
const EXT = { k: null, ao: null };
// [usa250] BANKSY t2773u: lot #23 as a white neoclassical (White House style) hall. Same footprint, same 9.5 m hall and 5 x 7 m doors; the
// village facade (string course, shutters, quoins, red gable) is replaced by: white walls, sandstone water table, corner pilasters, tall
// windows with pediment / cornice hoods, a cornice + balustrade on both street faces over a low grey hipped roof, and a tetrastyle portico
// (round columns: plinth, torus, shaft, echinus, abacus; architrave, frieze for the DIN sign, cornice, pediment) on each doorway.
const USA_HOOD = 0xcdbb94, USA_WHITE = 0xd8d1c7, USA_TRIM = 0xc9c1b5, USA_SAND = 0xb4a894, USA_ROOF = 0x586272, USA_GLASS = 0x2a3b52, USA_NAVY = 0x14234f, USA_GOLD = 0xd9a85a;
// interior corner daises (front corners, both sides of the hall): a two-step marble dais with a full-height column. They also cover the coarse
// coast-terrain triangle that pokes ~0.1-0.5 m through the floor in the NE (Powder Lane / lot 20) corner of this lot.
export const USA_DAIS = Object.freeze({ u0: 5.4, v0: 3.05, lo: .42, hi: .67, inset: .6, col: Object.freeze({ u: 7.6, v: 5.75 }) });
const usaStairTop=(rise,count,i)=>.12-rise*(i+1)/(count+1);
function usaHall({ k, WI, W, M, box, cyl, w, d, Hh, t, door, du, DH, SD, gY, low }) {
  const P = USA_PORTICO, PLASTER = 0, TRIM = 0, seg = low ? 10 : 16, L = (fn) => ({ lazy: fn });
  const prism = (half, rise, depth) => L(() => { const sh = new THREE.Shape(); sh.moveTo(-half, 0); sh.lineTo(half, 0); sh.lineTo(0, rise); sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false }); });
  // ---- walls dressing, in the hall frame (front face z = d/2, plaza face x = -w/2) ----
  // [usa250 tidy] each facade knows which end is the SE street corner (c = -1 / +1 in facade x): ONE corner pier, ONE cornice mitre, ONE
  // balustrade corner post there; the party-wall ends keep a plain pilaster and stop flush (nothing pokes into lots 20 / 22)
  const face = (fn) => { k.at(M(0, 0, d / 2), () => fn(w, [[-w / 2 - .16, du - door / 2 - .5], [du + door / 2 + .5, w / 2]], -1, true));
    k.at(M(-w / 2, 0, SD.v, -Math.PI / 2), () => fn(d, [[-d / 2 - SD.v, -SD.w / 2 - .7], [SD.w / 2 + .7, d / 2 - SD.v]], 1, false)); };
  face((len, runs, c, lead) => {   // in a facade frame: x along the face, z out of it, y up from the floor; lead = this face owns the corner pieces
    const E = len / 2, span = (a, b) => [(a + b) / 2, b - a];
    for (const [a, b] of runs) W(k, box(b - a, .6, .16), USA_SAND, TRIM, M((a + b) / 2, .25, .08), false);                          // water table (closed round the corner)
    { const x = -c * (E - .45); W(k, box(.75, Hh - .1, .18), USA_WHITE, PLASTER, M(x, (Hh - .1) / 2 + .05, .09), false);           // party-end pilaster
      W(k, box(.95, .35, .3), USA_TRIM, TRIM, M(x, Hh - .55, .15), false); W(k, box(.9, .35, .26), USA_SAND, TRIM, M(x, .72, .13), false); }
    { const [m, L] = lead ? span(Math.min(c * (E + .41), -c * E), Math.max(c * (E + .41), -c * E)) : span(Math.min(-c * E, c * (E - .21)), Math.max(-c * E, c * (E - .21)));
      W(k, box(L, .42, .62), USA_TRIM, TRIM, M(m, Hh + .21, .1)); }                                                                   // cornice (mitred: the lead face runs over the corner)
    { const [m, L] = lead ? span(Math.min(c * (E + .2), -c * E), Math.max(c * (E + .2), -c * E)) : span(-E, E); W(k, box(L, .5, .2), USA_WHITE, PLASTER, M(m, Hh - .25, .1), false); }   // frieze band
    // balustrade on the roof edge: posts, turned balusters, rails, from the corner post to the party end
    const bz = -.25, x0 = c * (E - .25), x1 = -c * (E - .3), n = Math.max(2, Math.round(len / 3.2)), lo = Math.min(x0, x1), hi = Math.max(x0, x1);
    if (lead) W(k, box(.62, 1.05, .62), USA_WHITE, PLASTER, M(x0, Hh + .42 + .525, bz), false);                                    // the one corner post
    for (let i = 1; i <= n; i++) W(k, box(.42, .95, .42), USA_WHITE, PLASTER, M(x0 + (x1 - x0) * i / n, Hh + .42 + .475, bz), false);
    W(k, box(hi - lo - .3, .14, .32), USA_TRIM, TRIM, M((lo + hi) / 2, Hh + .49, bz), false); W(k, box(hi - lo - .3, .16, .4), USA_TRIM, TRIM, M((lo + hi) / 2, Hh + 1.2, bz), false);
    for (let x = lo + .45; x < hi - .3; x += low ? .7 : .42) W(k, cyl(.07, .1, .58, 6), USA_WHITE, PLASTER, M(x, Hh + .85, bz), false);
  });
  { const cu = -w / 2 + .4, cv = d / 2 - .4;   // the SE corner pier: one square pier wrapping both street faces (cap + base)
    W(k, box(1.15, Hh - .1, 1.15), USA_WHITE, PLASTER, M(cu, (Hh - .1) / 2 + .05, cv));
    W(k, box(1.35, .35, 1.35), USA_TRIM, TRIM, M(cu, Hh - .55, cv), false); W(k, box(1.3, .35, 1.3), USA_SAND, TRIM, M(cu, .72, cv), false); }
  // tall windows in the bays (not behind a door, not under a pilaster), alternating pediment / cornice hoods
  const win = (x, tri) => { const y0 = 1.9, wh = 3.4, ww = 1.3;
    W(k, box(ww, wh, .06), USA_GLASS, 0, M(x, y0 + wh / 2, .03), false);
    for (const s of [-1, 1]) W(k, box(.2, wh + .3, .14), USA_WHITE, PLASTER, M(x + s * (ww / 2 + .1), y0 + wh / 2, .07), false);
    W(k, box(.06, wh, .08), USA_WHITE, 0, M(x, y0 + wh / 2, .05), false); for (const f of [.34, .67]) W(k, box(ww, .06, .08), USA_WHITE, 0, M(x, y0 + wh * f, .05), false);
    W(k, box(ww + .5, .14, .3), USA_HOOD, TRIM, M(x, y0 - .1, .15)); W(k, box(.28, .128, .14), USA_HOOD, TRIM, M(x, y0 + wh + .083, .1), false);   // sill + keystone
    W(k, box(ww + .7, .22, .38), USA_HOOD, TRIM, M(x, y0 + wh + .27, .19));                                                          // [usa250 tidy] hood cornice: sandstone + outline so it reads on white
    if (tri) W(k, prism(ww / 2 + .4, .55, .34), USA_HOOD, TRIM, M(x, y0 + wh + .38, .02)); else W(k, box(ww + .5, .14, .3), USA_HOOD, TRIM, M(x, y0 + wh + .45, .15)); };
  k.at(M(0, 0, d / 2), () => { for (const x of [-7.7, -4.75, 4.75, 7.7]) win(x, Math.abs(x) < 6); });
  k.at(M(-w / 2, 0, SD.v, -Math.PI / 2), () => { for (const x of [-5.2, 5.2]) win(x, true); });
  // door surrounds: white architrave + a cornice on consoles over each 5 x 7 m opening (outside the opening)
  const doorTrim = () => { for (const s of [-1, 1]) W(k, box(.3, DH + .2, .12), USA_WHITE, PLASTER, M(s * (door / 2 + .62), (DH + .2) / 2, .34), false);
    W(k, box(door + 1.9, .3, .4), USA_TRIM, TRIM, M(0, DH + .62, .3), false); };
  k.at(M(du, 0, d / 2), doorTrim); k.at(M(-w / 2, 0, SD.v, -Math.PI / 2), doorTrim);
  // low grey hipped roof behind the balustrade (+ a flat lead deck under it)
  W(k, box(w - .2, .2, d - .2), USA_ROOF, 0, M(0, Hh + .1, 0), false);
  W(k, L(() => { const g = new THREE.CylinderGeometry(0, 1, 1, 4, 1); g.rotateY(Math.PI / 4); g.scale((w - 2.2) / Math.SQRT2, .95, (d - 2.2) / Math.SQRT2); return g; }), USA_ROOF, 0, M(0, Hh + .2 + .475, 0));
  // ---- the two porticos (portico frame: x along the face, z out of the wall face, y up from the lot floor) ----
  const portico = (Q, ground) => { const H0 = .12, r = P.colR, sh0 = .5, sh1 = P.colTop - .45;
    if (Q.pedestal) for (const x of Q.cols) { const hh = H0 - ground; W(k, box(Q.pedestal, hh, Q.pedestal), USA_SAND, TRIM, M(x, ground + hh / 2, Q.at)); W(k, box(Q.pedestal + .12, .12, Q.pedestal + .12), USA_TRIM, TRIM, M(x, H0 - .06, Q.at), false); }
    else W(k, box(2 * Q.span, H0 + .5, Q.out), USA_SAND, TRIM, M(0, H0 - (H0 + .5) / 2, Q.out / 2));                                 // stylobate (walkable, on the road edge)
    for (const x of Q.cols) {
      W(k, box(P.plinth, .2, P.plinth), USA_TRIM, TRIM, M(x, H0 + .1, Q.at));
      W(k, cyl(r + .12, r + .14, .18, seg), USA_WHITE, PLASTER, M(x, H0 + .29, Q.at), false);
      W(k, cyl(r * .86, r, sh1 - sh0, seg), USA_WHITE, PLASTER, M(x, (sh0 + sh1) / 2, Q.at));                                       // shaft (slight taper)
      W(k, cyl(r * .95, r * .95, .07, seg), USA_TRIM, TRIM, M(x, sh1 + .03, Q.at), false);
      W(k, cyl(r + .13, r * .86, .2, seg), USA_WHITE, PLASTER, M(x, sh1 + .17, Q.at), false);                                      // echinus
      W(k, box(.9, .2, .9), USA_TRIM, TRIM, M(x, P.colTop - .1, Q.at)); }                                                          // abacus
    const dz = Math.max(Q.out - .1, Q.at + .46);   // the architrave face lines up with the abaci
    W(k, box(2 * Q.span - .4, P.archTop - P.colTop, dz), USA_TRIM, TRIM, M(0, (P.colTop + P.archTop) / 2, dz / 2));               // architrave
    W(k, box(2 * Q.span - .3, P.friezeTop - P.archTop, dz - .08), USA_WHITE, PLASTER, M(0, (P.archTop + P.friezeTop) / 2, (dz - .08) / 2));   // frieze (the DIN sign rests here)
    if (!low) for (let x = -Q.span + .35; x < Q.span - .2; x += .38) W(k, box(.16, .16, .1), USA_TRIM, 0, M(x, P.friezeTop - .1, dz - .03), false);   // dentils
    W(k, box(2 * Q.span + .2, P.corniceTop - P.friezeTop, Q.out + .15), USA_TRIM, TRIM, M(0, (P.friezeTop + P.corniceTop) / 2, (Q.out + .15) / 2));   // cornice
    W(k, prism(Q.span, P.pedRise, Q.out - .2), USA_WHITE, PLASTER, M(0, P.corniceTop, 0));                                         // pediment + tympanum
    const ra = Math.atan2(P.pedRise, Q.span), rl = Math.hypot(Q.span, P.pedRise) + .3;
    for (const s of [-1, 1]) W(k, box(rl, .26, .42), USA_TRIM, TRIM, M(s * Q.span / 2, P.corniceTop + P.pedRise / 2 + .1, Q.out - .2, 0, 0, -s * ra));   // raking cornices
    W(k, cyl(.5, .5, .08, seg), USA_NAVY, 0, M(0, P.corniceTop + .72, Q.out - .17, 0, Math.PI / 2), false);                          // tympanum medallion (navy + gold ring, no logo)
    W(k, cyl(.6, .6, .05, seg), USA_GOLD, 0, M(0, P.corniceTop + .72, Q.out - .2, 0, Math.PI / 2), false); };
  { const D = USA_DAIS, iu = w / 2 - t, iv = d / 2 - t;
    for (const s of [-1, 1]) { const a = D.u0, b = iu, c = D.v0, e = iv, a2 = a + D.inset, c2 = c + D.inset;
      WI(box(b - a, D.lo - .12, e - c), USA_WHITE, PLASTER, M(s * (a + b) / 2, (D.lo + .12) / 2, (c + e) / 2));
      WI(box(b - a + .1, .06, e - c + .1), USA_TRIM, TRIM, M(s * (a + b) / 2, D.lo - .02, (c + e) / 2), false);
      WI(box(b - a2, D.hi - D.lo, e - c2), USA_TRIM, TRIM, M(s * (a2 + b) / 2, (D.hi + D.lo) / 2, (c2 + e) / 2));
      const cu = s * D.col.u, cv = D.col.v, r = .3, s1 = Hh - 1.25;
      WI(box(.8, .2, .8), USA_TRIM, TRIM, M(cu, D.hi + .1, cv)); WI(cyl(r + .1, r + .12, .16, seg), USA_WHITE, PLASTER, M(cu, D.hi + .28, cv), false);
      WI(cyl(r * .88, r, s1 - D.hi - .36, seg), USA_WHITE, PLASTER, M(cu, (D.hi + .36 + s1) / 2, cv));
      WI(cyl(r + .12, r * .88, .2, seg), USA_WHITE, PLASTER, M(cu, s1 + .1, cv), false); WI(box(.86, .2, .86), USA_TRIM, TRIM, M(cu, s1 + .3, cv)); } }
  k.at(M(0, 0, d / 2), () => portico(P.front, 0));
  k.at(M(-w / 2, 0, SD.v, -Math.PI / 2), () => portico(P.side, gY));
}   // the recorded exterior art (buildVillageArt replays it)
// Each planar run starts and ends on its real grade break. The east end
// twists onto Hill Street, so give only that short section a finer grid.
export function villagePaving(T, plazaY) {
  const pos = [], index = [];
  function stations(lo, hi, knots, pitch) {
    const line = [lo];
    for (const end of [...knots.filter(t => t > lo && t < hi).sort((a,b) => a-b), hi]) {
      const start = line.at(-1), n = Math.ceil((end-start)/pitch);
      for (let i=1; i<=n; ++i) line.push(start+(end-start)*i/n);
    }
    return line;
  }
  function panel(xs, zs, height) {
    const stride = xs.length;
    for (let j=0; j<zs.length; ++j) for (let i=0; i<stride; ++i) {
      const lx=xs[i], lz=zs[j], [x,z]=T(lx,lz), d=pos.length/3;
      pos.push(x, height(lx,lz), z);
      if (i && j) {
        const a=d-stride-1;
        index.push(a,d-1,d, a,d,a+1);
      }
    }
  }
  const P=PLAZA_EXT;
  for (const r of VILLAGE_ROADS) {
    const along=r.ax==='x', twist=along && r.lx1>RUM_HILL_EDGE;
    const knots=r.K.map(([t])=>t);
    const xs=stations(r.lx0,twist?-12:r.lx1,along?knots:[],1.25);
    if (twist) xs.push(...stations(-12,RUM_HILL_EDGE,[],.5).slice(1));
    const zs=stations(r.lz0,r.lz1,along?[]:[...knots,P.lz0-1.25],1.25);
    panel(xs,zs,(x,z)=>roadY(r,x,z)+roadLift(z));
  }
  panel(stations(P.lx0,P.lx1,[],2),stations(P.lz0,P.lz1,[],2),()=>plazaY);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(index); g.computeVertexNormals();
  return g.toNonIndexed();
}

export function buildVillage(h, { camRoom, Y0, C }) {
  if (!VILLAGE_ON) return 0;
  const { W, M, at, addBox, T, low, yaw0 } = h, MASON = 11, TRIM = 22, TIMBER = 26, PLASTER = 24, PLANKS = 27;
  const box = (a, b, c) => LAZY(() => new THREE.BoxGeometry(a, b, c)), cyl = (a, b, c, n = 10) => LAZY(() => new THREE.CylinderGeometry(a, b, c, n));   // same as foot.js box / cyl, deferred
  const k = new RecKit(h.k); EXT.k = k; EXT.ao = h.k.ao;   // [village-opt] shares the coast kit's matrix stack (h.at pushes onto it)
  const STONES = [0xc9bfae, 0xb9b2a6, 0xd6c7a8, 0xa99f90, 0xcfc2a2, 0xb5ab9a], QUOIN = 0x8a837a, GRAVEL = 0xc9bfae;
  const ROOFS = [...C.ROOFS, 0x8e4a2c, 0x6f5546, 0xa8542e];
  POOLS.length = 0;
  const lotsDoors = VILLAGE_LOTS.map(o => lotFrame(o).door);
  // [usa250] the Powder Lane portico stylobate covers the kerb in front of #23 (no kerb stones / colliders under it)
  const usaStyl = VILLAGE_LOTS.filter(o => o.usa).map(o => { const f = lotFrame(o), P = USA_PORTICO.front, d = f.d - .1, c = (u, v) => [f.cx + u * Math.cos(f.yaw) + v * Math.sin(f.yaw), f.cz - u * Math.sin(f.yaw) + v * Math.cos(f.yaw)];
    const cs = [c(-P.span - .2, d / 2), c(P.span + .2, d / 2 + P.out + .2)]; return { lx0: Math.min(cs[0][0], cs[1][0]), lx1: Math.max(cs[0][0], cs[1][0]), lz0: Math.min(cs[0][1], cs[1][1]), lz1: Math.max(cs[0][1], cs[1][1]) }; });
  const inRect = (r, lx, lz, m = 0) => lx > r.lx0 - m && lx < r.lx1 + m && lz > r.lz0 - m && lz < r.lz1 + m;
  const step = 1.25; // retain the registered legacy curb slots
  W(k, villagePaving(T,Y0), GRAVEL, 10, null, false);
  { const P = PLAZA_EXT, c = T((P.lx0 + P.lx1) / 2, (P.lz0 + P.lz1) / 2); h.addDeck?.({ id: 'village_plaza', x: c[0], z: c[1], hw: (P.lx1 - P.lx0) / 2, hl: (P.lz1 - P.lz0) / 2, yaw: yaw0, y: Y0 }); }
  // ---- kerbs: dressed stone along both long edges; open at junctions, the plaza, Hill Street and every door ----
  const kr = [];
  for (const r of VILLAGE_ROADS) { const along = r.ax === 'x', L0 = along ? r.lx0 : r.lz0, L1 = along ? r.lx1 : r.lz1;
    for (const side of [0, 1]) for (let a = L0; a < L1 - .3; a += step) { const a1 = Math.min(L1, a + step), am = (a + a1) / 2;
      const e = along ? (side ? r.lz1 - .15 : r.lz0 + .15) : (side ? r.lx1 - .15 : r.lx0 + .15), o = along ? (side ? r.lz1 + .7 : r.lz0 - .7) : (side ? r.lx1 + .7 : r.lx0 - .7);
      const lx = along ? am : e, lz = along ? e : am, ox = along ? am : o, oz = along ? o : am;
      if (r.name === 'RUM ROW' && r.lx1 > -8 && along && am > -8) continue;   // [rum-hill-join] no village kerbs in the Rum Row / Hill Street mouth
      if (ox > -3 || VILLAGE_ROADS.some(q => q !== r && inRect(q, ox, oz)) || inRect(PLAZA_EXT, ox, oz, .5)) continue;
      if (lotsDoors.some(d => Math.hypot(d.lx - lx, d.lz - lz) < 3.4) || usaStyl.some(q => inRect(q, lx, lz, .2))) continue;
      const [x,z] = T(lx,lz); k.reserve(M(x,0,z,yaw0)); // keep the replay quadrant and old piece slot without making a curb
      kr.push([side, along, e, a, a1]); }
    // [v4] kerb colliders: one box per unbroken run (not per stone)
    kr.sort((p, q) => p[0] - q[0] || p[3] - q[3]);
    for (let i = 0; i < kr.length;) { let j = i; while (j + 1 < kr.length && kr[j + 1][0] === kr[i][0] && Math.abs(kr[j + 1][3] - kr[j][4]) < .01) j++;
      const [, al, e, a] = kr[i], a1 = kr[j][4], m = (a + a1) / 2, L = a1 - a; if (L > .5) addBox(...T(al ? m : e, al ? e : m), al ? L : .3, al ? .3 : L, yaw0, {off:true, retiredCurb:true}); i = j + 1; }
    kr.length = 0; }
  // ---- buildings ----
  const rot = (f, u, v) => [f.cx + u * Math.cos(f.yaw) + v * Math.sin(f.yaw), f.cz - u * Math.sin(f.yaw) + v * Math.cos(f.yaw)];
  const wallBox = (f, u, v, a, b, height) => { const [lx, lz] = rot(f, u, v), sw = Math.abs(Math.cos(f.yaw)) > .5; addBox(...T(lx, lz), sw ? a : b, sw ? b : a, yaw0,height); };
  INTERIORS.length = 0;
  let ki = null; const WI = (g, c, mat, m, o) => { ki.stack.push(k.stack[k.stack.length - 1].clone()); W(ki, g, c, mat, m, o); ki.stack.pop(); };
  // Keep the hall lanterns in the same transform as the interior.
  const KA = (g, c, o) => { ki.stack.push(k.stack[k.stack.length - 1].clone()); ki.add(g, c, o); ki.stack.pop(); };
  let n = 0;
  for (const o of VILLAGE_LOTS) {
    const f = lotFrame(o), y = floorOf(o), w = f.w - .1, d = f.d - .1;
    let lo = y; for (const [u, q] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5], [0, 0], [0, .5], [0, -.5], [-.5, 0], [.5, 0]]) { const [lx, lz] = rot(f, u * w, q * d), [x, z] = T(lx, lz); lo = Math.min(lo, h.H(x, z)); }
    const ph = Math.max(.4, y - lo + .5);
    if (!o.usa) {
      // One exterior and one solid footprint. No interior, deck or room
      // trigger under a sealed roof. Keep V6's off-centre bay in lot space.
      const spec = villageHouse(o, ph);
      at(f.cx, f.cz, f.yaw, () => {
        k.add(LAZY(() => houseGeometry(spec, low)), 0, { house: 'village_house_' + o.n });
      }, y);
      // Reuse the exact existing body footprint and ID. Its solid sides
      // now end at the surveyed near/far roof instead of infinity.
      const roof=houseRoofSurvey(spec),[bx,bz]=T(f.cx,f.cz),a=yaw0+f.yaw,c=Math.cos(a),s=Math.sin(a);
      wallBox(f,0,0,spec.w,spec.d,{walkTop:true,roofWalk:true,grade:roof.grade,eave:y+roof.eave,y0:y-ph-1,y1:y+roof.max,
        copingY(x,z){const dx=x-bx,dz=z-bz;return y+roof.at(dx*c-dz*s,dx*s+dz*c);}});

      if (o.annex) { const [a0, a1, b0, b1] = o.annex, cx = (a0 + a1) / 2, cz = (b0 + b1) / 2, aw = a1 - a0, ad = b1 - b0, hh = top0(o);
        at(cx, cz, 0, () => { W(k, box(aw, hh + 4.5, ad), STONES[2], MASON, M(0, (hh + 4.5) / 2 - 4.5, 0));   // [v7] down to the cut yard grade
          for (const s of [-1, 1]) W(k, box(aw + .4, .32, ad / 2 / Math.cos(.5) + .3), ROOFS[(o.n * 5) % ROOFS.length], 4, M(0, hh + Math.tan(.5) * ad / 4, s * ad / 4, 0, s * .5)); }, y);
        addBox(...T(cx, cz), aw, ad, yaw0); }
      n++;
      continue;
    }
    // Only the public hall reaches this branch. Preserve its existing room
    // number so saved edits to its interior still refer to the same pieces.
    const [x, z] = T(f.cx, f.cz);
    ki = new RecKit();
    INTERIORS.push({ k: ki, x, z, index: o.n - 1 });
    const Hh = USA_HALL.h, t = VILLAGE_HALL.wall, du = f.du, door = USA_HALL.doorW;
    const dl = du - door / 2, dr = du + door / 2, DH = USA_HALL.doorH;
    const SD = USA_HALL.side, sv0 = SD.v - SD.w / 2, sv1 = SD.v + SD.w / 2;
    const WM = PLASTER, stone = USA_WHITE, quoin = USA_TRIM;
    const painted = (kit, geometry, color, mat, matrix) => W(kit, geometry, color, mat === PLANKS ? mat : 0, matrix, false);
    at(f.cx, f.cz, f.yaw, () => {
      painted(k, box(w + .3, ph, d + .3), USA_SAND, TRIM, M(0, -.05 - ph / 2, 0));                                   // stone base: top 0.17 m under the slab
      painted(k, box(w - 2 * t, .2, d - 2 * t), 0xa0703f, PLANKS, M(0, .02, 0));                                   // plank slab (top = floor + 0.12)
      painted(k, box(w, Hh, t), stone, WM, M(0, Hh / 2, -d / 2 + t / 2));                                      // back wall
      for (const s of [-1, 1]) { if (SD && s === SD.s) {                                                                  // [usa250] south wall: 5 x 7 m doorway onto the plaza
          for (const [a, b] of [[-d / 2, sv0], [sv1, d / 2]]) painted(k, box(t, Hh, b - a), stone, WM, M(s * (w / 2 - t / 2), Hh / 2, (a + b) / 2));
          painted(k, box(t, Hh - DH, SD.w), stone, WM, M(s * (w / 2 - t / 2), DH + (Hh - DH) / 2, SD.v));
          for (const e of [-1, 1]) painted(k, box(.55, DH, .5), quoin, TRIM, M(s * (w / 2 + .02), DH / 2, SD.v + e * (SD.w / 2 + .25)), false);
          painted(k, box(.55, .45, SD.w + 1.0), quoin, TRIM, M(s * (w / 2 + .02), DH + .22, SD.v), false);
          painted(k, box(t + .15, .2, SD.w), quoin, TRIM, M(s * (w / 2 - (t - .15) / 2), .02, SD.v), false);                  // stone threshold (top = floor + 0.12)
          const R = y + .12 - Y0, n = SD.steps, L = n * SD.run, x0 = s * (w / 2 + .15);                                    // stair down to the plaza paving (Y0)
          for (let q = 0; q < n; q++) { const top = usaStairTop(R,n,q), hh = top - (.12 - R) + .06; painted(k, box(SD.run, hh, SD.w + .6), USA_SAND, TRIM, M(x0 + s * (q + .5) * SD.run, top - hh / 2, SD.v), false); }
          for (const e of [-1, 1]) { const hh = R + .55; painted(k, box(L, hh, .4), quoin, TRIM, M(x0 + s * L / 2, .12 + .45 - hh / 2, SD.v + e * (SD.w / 2 + .5))); painted(k, box(L + .1, .12, .5), USA_TRIM, TRIM, M(x0 + s * L / 2, .63, SD.v + e * (SD.w / 2 + .5)), false); }
        } else painted(k, box(t, Hh, d), stone, WM, M(s * (w / 2 - t / 2), Hh / 2, 0)); }                                 // party walls
      { const pl = dl + w / 2, pr = w / 2 - dr; if (pl > .05) painted(k, box(pl, Hh, t), stone, WM, M(-w / 2 + pl / 2, Hh / 2, d / 2 - t / 2));
        if (pr > .05) painted(k, box(pr, Hh, t), stone, WM, M(w / 2 - pr / 2, Hh / 2, d / 2 - t / 2)); }
      painted(k, box(door, Hh - DH, t), stone, WM, M(du, DH + (Hh - DH) / 2, d / 2 - t / 2));                 // over the doorway
      for (const s of [-1, 1]) painted(k, box(.5, DH, .55), quoin, TRIM, M(du + s * (door / 2 + .25), DH / 2, d / 2 + .02), false);   // jambs (outside the bay)
      painted(k, box(door + 1.0, .45, .55), quoin, TRIM, M(du, DH + .22, d / 2 + .02), false);                          // lintel
      // Replaced near room decorations retain their original pN slots. The old
      // shell ceiling stays sealed and surviving dais pieces keep the exact
      // same IDs. Retired keys are never assigned to the new architecture.
      const iw = w - 2 * t, id = d - 2 * t, PL = 0xd9cebd, BM = 0xf7f3ea, BMM = 0;
      const reserveRoom = () => ki.reserve(null);
      reserveRoom( box(iw, Hh - .4, .04), PL, PLASTER, M(0, (Hh - .4) / 2 + .12, -d / 2 + t + .02), false);
      for (const s of [-1, 1]) { if (SD && s === SD.s) { for (const [a, b] of [[-id / 2, sv0], [sv1, id / 2]]) reserveRoom(box(.04, Hh - .4, b - a), PL, PLASTER, M(s * (iw / 2 - .02), (Hh - .4) / 2 + .12, (a + b) / 2), false);
          reserveRoom(box(.04, Hh - .28 - DH, SD.w), PL, PLASTER, M(s * (iw / 2 - .02), DH + (Hh - .28 - DH) / 2, SD.v), false); }   // [usa250] lining round the side doorway
        else reserveRoom( box(.04, Hh - .4, id), PL, PLASTER, M(s * (iw / 2 - .02), (Hh - .4) / 2 + .12, 0), false); }
      WI( box(iw, .12, id), PL, 0, M(0, Hh - .3, 0), false);
      for (let z = -id / 2 + 2.4; z < id / 2 - 1; z += 3.2) reserveRoom( box(iw, .4, .4), BM, BMM, M(0, Hh - .55, z), false);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) reserveRoom( box(.6, Hh - .4, .6), BM, BMM, M(sx * (iw / 2 - .2), (Hh - .4) / 2 + .12, sz * (id / 2 - .2)), false);
      for (const z of id > 12 ? [-id * .22, id * .22] : [0]) { reserveRoom( cyl(.02, .02, 1.3, 4), 0x222222, 0, M(0, Hh - 1.0, z), false); reserveRoom(box(.46, .08, .46), 0x1d1d1d, 0, M(0, Hh - 1.69, z), false); reserveRoom(box(.4, .06, .4), 0x1d1d1d, 0, M(0, Hh - 2.2, z), false);
        reserveRoom();
        }
      for(const z of [-2.48,2.48]){const [lx,lz]=rot(f,0,z),[x,zz]=T(lx,lz);POOLS.push([x,y+.138,zz,2.67]);}
      usaHall({ k, WI, W: painted, M, box, cyl, w, d, Hh, t, iw, id, door, du, DH, SD, gY: Y0 - y, low });   // [usa250] White House hall: portico + pediment on both doors
    }, y);
    // DIN hall perimeter, porticos, front and side doors, deck and camera.
    wallBox(f, 0, -d / 2 + t / 2, w, t); for (const s of [-1, 1]) { if (SD && s === SD.s) { for (const [a, b] of [[-d / 2, sv0], [sv1, d / 2]]) wallBox(f, s * (w / 2 - t / 2), (a + b) / 2, t, b - a); } else wallBox(f, s * (w / 2 - t / 2), 0, t, d); }
    if (SD) { const R = y + .12 - Y0, L = SD.steps * SD.run, x0 = SD.s * (w / 2 + .15), [ax, az] = T(...rot(f, x0, SD.v)), [bx, bz] = T(...rot(f, x0 + SD.s * L, SD.v)), [tx, tz] = T(...rot(f, SD.s * (w / 2 - t / 2 - .05), SD.v));
      for (const e of [-1, 1]) wallBox(f, x0 + SD.s * L / 2, SD.v + e * (SD.w / 2 + .5), L, .4);                                   // [usa250] stair cheek walls (match the art)
      for (const e of [-1, 1]) { wallBox(f, SD.s * (w / 2 + .02), SD.v + e * (SD.w / 2 + .25), .55, .5); wallBox(f, du + e * (door / 2 + .25), d / 2 + .02, .5, .55); }   // [usa250] both doorways' stone jambs
      const yawS = Math.atan2(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2;
      h.addDeck?.({ id: 'village_' + o.n + '_stair', x: mx, z: mz, hw: SD.w / 2 + .25, hl: L / 2, yaw: yawS, y: y + .12, y1: y + .12 - R,
        // Keep the graded walking plane; boot contacts use the actual stones.
        exactContact: true, contactTreads: Array.from({length:SD.steps},(_,i)=>y+usaStairTop(R,SD.steps,i)) });
      { const PO = USA_PORTICO, FP = PO.front, SP = PO.side;   // [usa250] portico columns (plinth size) + plaza pedestals; the Powder Lane stylobate is a walkable deck
        for (const c of FP.cols) wallBox(f, c, d / 2 + FP.at, PO.plinth, PO.plinth);
        for (const c of SP.cols) wallBox(f, SD.s * (w / 2 + SP.at), SD.v + c, SP.pedestal, SP.pedestal);
        { const D = USA_DAIS, iu = w / 2 - t, iv = d / 2 - t; for (const s of [-1, 1]) wallBox(f, s * (D.u0 + iu) / 2, (D.v0 + iv) / 2, iu - D.u0, iv - D.v0); }   // corner daises
        const [px, pz] = T(...rot(f, 0, d / 2)), [qx, qz] = T(...rot(f, 0, d / 2 + FP.out));
        h.addDeck?.({ id: 'village_' + o.n + '_portico', x: (px + qx) / 2, z: (pz + qz) / 2, hw: FP.span, hl: FP.out / 2 + .05, yaw: Math.atan2(qx - px, qz - pz), y: y + .12 }); }
      h.addDeck?.({ id: 'village_' + o.n + '_sill', x: (ax + tx) / 2, z: (az + tz) / 2, hw: SD.w / 2 + .25, hl: Math.hypot(ax - tx, az - tz) / 2 + .05, yaw: yawS, y: y + .12, contactEndInset: .05 }); }   // the doorway floor through the wall
    { const pl = dl + w / 2, pr = w / 2 - dr; if (pl > .05) wallBox(f, -w / 2 + pl / 2, d / 2 - t / 2, pl, t); if (pr > .05) wallBox(f, w / 2 - pr / 2, d / 2 - t / 2, pr, t); }
    { const sw = Math.abs(Math.cos(f.yaw)) > .5, [lx, lz] = rot(f, 0, .35), c = T(lx, lz); h.addDeck?.({ id: 'village_' + o.n, x: c[0], z: c[1], hw: (sw ? w : d + .7) / 2 - .3, hl: (sw ? d + .7 : w) / 2 - .3, yaw: yaw0, y: y + .12 }); }
    { const a = rot(f, -w / 2 + t + .2, -d / 2 + t + .2), b = rot(f, w / 2 - t - .2, d / 2 - t - .2);
      camRoom({ id: 'village_' + o.n, lx0: Math.min(a[0], b[0]), lx1: Math.max(a[0], b[0]), lz0: Math.min(a[1], b[1]), lz1: Math.max(a[1], b[1]) }, Hh - .6, y); }
    n++;
  }
  // [v4] Outfit store west wing: carries the shop front out to Powder Lane (x -59); the GLB store, its interior and doors are untouched
  { const a0 = -58.9, a1 = -54.05, b0 = -47.9, b1 = -30.1, cx = (a0 + a1) / 2, cz = (b0 + b1) / 2, aw = a1 - a0, ad = b1 - b0;
    const yr = roadY(VILLAGE_ROADS.find(r => r.lx1 === -59 && r.lz1 === -27.4) || VILLAGE_ROADS[0], -60, cz);
    let lo = yr; for (const u of [0, .5, 1]) for (const v of [0, .5, 1]) lo = Math.min(lo, h.H(...T(a0 + u * aw, b0 + v * ad)));
    const Hw = 6.4, base = yr + .1, ph = base - lo + .6;
    at(cx, cz, 0, () => {
      // Match the near producer's ash plinth, lacquer wall and dark cornice
      // on the original three permanent wing pieces. Flat material avoids
      // the old speckled plaster showing through at any stream/LOD stage.
      W(k, box(aw + .3, ph, ad + .3), 0xb4a18b, 0, M(0, -ph / 2, 0));
      W(k, box(aw, Hw, ad), 0x722632, 0, M(0, Hw / 2, 0));
      W(k, box(aw + .4, .45, ad + .4), 0x193338, 0, M(0, Hw + .2, 0));
      // [v5] BANKSY t342/t343: no shop windows or awnings; the live $SUNK / $AHOY / $PUMP boards hang here (site.js TOKEN_BOARD_SPOTS)
    }, base);
    addBox(...T(cx, cz), aw, ad, yaw0);
  }
  // [v5] #24 back: flagstone fill between the rental and the yard kerb so no grass sliver shows at ground level
  { const top = HQ.floor + .145;   // flush with the yard paving (model.js: slab top Y + .145)
    for (const [x0, x1, z0, z1] of [[-44.9, -43.3, -58.2, -48.0], [-43.4, -40.0, -57.9, -56.5]]) { const [x, z] = T((x0 + x1) / 2, (z0 + z1) / 2);
      W(k, box(x1 - x0, .6, z1 - z0), 0x8f877a, TRIM, M(x, top - .3, z, yaw0), false); }
    for (const [x0, x1, z0, z1] of [[-45, -34.1, -57.2, -47.5]]) { const [x, z] = T((x0 + x1) / 2, (z0 + z1) / 2);
      W(k, box(x1 - x0, .6, z1 - z0), 0x8f877a, TRIM, M(x, top - .32, z, yaw0), false); } }   // [v6] under-paving fill: closes the grass gap along the yard edges
  // [v4] coped retaining walls wherever the cut behind / beside a lot would show a raw grass slope
  { const inAny = (lx, lz) => VILLAGE_LOTS.some(q => lx > q.lx0 - q.m - .2 && lx < q.lx1 + q.m + .2 && lz > q.lz0 - q.m - .2 && lz < q.lz1 + q.m + .2 || (q.annex && lx > q.annex[0] - .5 && lx < q.annex[1] + .5 && lz > q.annex[2] - .5 && lz < q.annex[3] + .5))
      || VILLAGE_ROADS.some(r => inRect(r, lx, lz, 1)) || inRect(PLAZA_EXT, lx, lz, 1) || lx > -34;
    for (const o of VILLAGE_LOTS) { const y = floorOf(o), m = o.m + .1, X0 = o.lx0 - m, X1 = o.lx1 + m, Z0 = o.lz0 - m, Z1 = o.lz1 + m;
      for (const [ax, c, a0, a1, s] of [[1, Z0, X0, X1, -1], [1, Z1, X0, X1, 1], [0, X0, Z0, Z1, -1], [0, X1, Z0, Z1, 1]])
        for (let a = a0; a < a1 - .2; a += 2) { const b = Math.min(a1, a + 2), mid = (a + b) / 2, ox = ax ? mid : c + s * 1.6, oz = ax ? c + s * 1.6 : mid;
          if (inAny(ox, oz)) continue; const ho = h.H(...T(ox, oz)); if (ho - y < .45) continue;
          const hh = ho - y + .45, [x, z] = T(ax ? mid : c + s * .22, ax ? c + s * .22 : mid);
          W(k, box(ax ? b - a + .02 : .45, hh, ax ? .45 : b - a + .02), STONES[1], MASON, M(x, y - .3 + hh / 2, z, yaw0));
          W(k, box(ax ? b - a + .1 : .6, .14, ax ? .6 : b - a + .1), QUOIN, TRIM, M(x, y - .3 + hh + .07, z, yaw0), false); } } }
  return n;
}
function top0(o) { return (o.n === 7 ? VILLAGE_HALL.grand : VILLAGE_HALL.h) + Math.max(0, o.fl - 2) * 3.5 - 1.5; }
const INTERIORS = [];
// [village-opt] replay the recorded village art off the load path: `slice` ms of work per turn of the event loop, then yield.
// Exterior: 4 quadrant kits (split like the old interior clusters), each its own merged toon / glow mesh + outline shell (LOD:
// the 9 cm shell is under a third of a pixel past ~220 m, so it is dropped there). The hall interior appears within 70 m.
// Every mesh is named village_* (main.js mergeIslandKits only re-merges island_* meshes).
// Returns { group, done } at once; group fills in as it builds. opts.sync = build everything now (tests / ?villagesync=1).
export function buildVillageArt(mats, out, { low = false, slice = 6, sync = false, outlineFar = 220, interiorFar = 70 } = {}) {
  if (!VILLAGE_ON || !EXT.k) return null;
  const root = new THREE.Group(); root.name = 'village_art'; root.userData.noMerge = true;
  const rec = EXT.k.q.splice(0), ao = EXT.ao, rooms = INTERIORS.splice(0); EXT.k = null;
  const cellOf = (r) => { const [geo, , o, mat] = r; let x = mat.elements[12], z = mat.elements[14];
    if (o.m) { x = mat.elements[0] * o.m.elements[12] + mat.elements[4] * o.m.elements[13] + mat.elements[8] * o.m.elements[14] + x; z = mat.elements[2] * o.m.elements[12] + mat.elements[6] * o.m.elements[13] + mat.elements[10] * o.m.elements[14] + z; }
    if (!o.m && x === 0 && z === 0 && !geo.lazy) { geo.computeBoundingBox(); const c = geo.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(mat); x = c.x; z = c.z; }   // pre-placed (roads)
    return [x, z]; };
  const X = rec.map(cellOf), cx = X.reduce((a, p) => a + p[0], 0) / (X.length || 1), cz = X.reduce((a, p) => a + p[1], 0) / (X.length || 1);
  const cells = [0, 1, 2, 3].map(() => { const q = new Kit(); q.ao = ao; return { k: q, n: 0, x: 0, z: 0 }; });
  const cellIdx = X.map(([x, z]) => (x < cx ? 0 : 1) + (z < cz ? 0 : 2));
  const replay = (kit, [geo, color, o, mat], exteriorSlot) => {
    if (!geo) { kit.pn++; return; } // retired kerb slot
    kit.stack.length = 1; kit.stack[0] = mat;
    if (!o.house) {
      // The old exterior's pN slots were per-piece, per-quadrant. Their
      // ordering changed when each house became a single piece. Keep edits
      // to retired walls away from the surviving porticos and roads.
      if (exteriorSlot === undefined) kit.add(realGeo(geo), color, o);
      else kit.detail('village_exterior_' + exteriorSlot, () => kit.add(realGeo(geo), color, o));
      return;
    }
    // Read the material layer from the indexed source. Kit expands only
    // the geometry and paint, avoiding a throwaway UV copy per corner.
    const source = realGeo(geo);
    const { uv } = source.attributes, sourceIndex = source.index.array;
    kit.detail(o.house, () => {
      const g = kit.add(source, 0, { mat: 0, outline: false, keepPaint: true });
      const layers = g.attributes.aMat.array;
      for (let i = 0; i < layers.length; i++) {
        const layer = Math.floor(uv.getX(sourceIndex[i]) * 16);
        layers[i] = layer ? 20 + layer : 0;
      }
    });
  };
  const finish = (grp, name, x, z) => { grp.name = name; grp.traverse(m => { if (!m.isMesh) return; m.name = name + '_' + (m.userData.outline ? 'outline' : m.userData.bucket);
      if (!m.userData.outline && m.userData.bucket !== 'glow') { m.castShadow = !low; m.receiveShadow = !low; } m.userData.noMerge = true; });
    const lod = new THREE.LOD(); lod.name = name + '_lod'; lod.position.set(x, 0, z); return { grp, lod }; };   // LOD children sit at (-x, -z): world-placed geometry
  const steps = [];
  rec.forEach((r, i) => steps.push(() => { const c = cells[cellIdx[i]]; c.n++; c.x += X[i][0]; c.z += X[i][1]; replay(c.k, r, i); }));
  steps.push(() => cells.forEach((c, i) => { if (!c.n) return; const x = c.x / c.n, z = c.z / c.n, { grp, lod } = finish(c.k.build(mats, out), 'village_q' + i, x, z);
    const shell = grp.children.filter(m => m.userData.outline); for (const m of shell) grp.remove(m);   // solid parts: always (frustum culled)
    root.add(grp);
    if (shell.length) { const sg = new THREE.Group(); sg.name = 'village_q' + i + '_shell'; sg.position.set(-x, 0, -z); for (const m of shell) sg.add(m); lod.addLevel(sg, 0); lod.addLevel(new THREE.Object3D(), outlineFar); root.add(lod); } }));
  rooms.forEach(({ k: rk, x, z, index }) => { const kit = new Kit(); kit.ao = ao;
    rk.q.forEach(r => steps.push(() => replay(kit, r)));
    steps.push(() => { const { grp, lod } = finish(kit.build(mats, out), 'village_room' + index, x, z); grp.position.set(-x, 0, -z); lod.addLevel(grp, 0); lod.addLevel(new THREE.Object3D(), interiorFar); root.add(lod); }); });
  const settle = () => { root.updateMatrixWorld(true); root.traverse(o => { o.matrixAutoUpdate = false; }); };   // the foot root is frozen (opt.js freezeStatic)
  const stats = { steps: steps.length, ms: 0, slices: 0 };
  if (sync) { const t = performance.now(); for (const f of steps) f(); settle(); stats.ms = performance.now() - t; root.userData.build = stats; return { group: root, done: Promise.resolve(root) }; }
  const done = new Promise(res => { let i = 0; const run = () => { const t = performance.now(); stats.slices++;
      while (i < steps.length && performance.now() - t < slice) steps[i++]();
      stats.ms += performance.now() - t; if (i < steps.length) return void setTimeout(run, 0); settle(); root.userData.build = stats; res(root); };
    setTimeout(run, 0); });
  return { group: root, done };
}
// painted light pools under the lanterns: ONE additive mesh (radial canvas, 128 px), no lights
export function buildVillagePools() {
  if (!VILLAGE_ON || !POOLS.length) return null;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,196,110,0.14)'); gr.addColorStop(.5, 'rgba(255,170,80,0.063)'); gr.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const geos = POOLS.map(([x, y, z, r]) => { const p = new THREE.PlaneGeometry(2 * r, 2 * r); p.rotateX(-Math.PI / 2); p.translate(x, y + .02, z); return p; });
  const pos = [], uv = [], idx = []; let b = 0; for (const p of geos) { pos.push(...p.attributes.position.array); uv.push(...p.attributes.uv.array); idx.push(...Array.from(p.index.array, v => v + b)); b += p.attributes.position.count; p.dispose(); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  m.name = 'village_pools'; m.renderOrder = 2; return m;
}
