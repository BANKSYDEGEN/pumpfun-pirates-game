// [Raul] upgrade visuals — PUMPFUN PIRATES · Storm Hunt — modular trait-part ship compiler
// The player's ship is COMPILED from the Shipwright upgrade levels (js/upgrades.js) + the equipped skin (js/skins.js):
//   1. HULL picks one of seven hull builds (sloop → brig → frigate → man-o'-war). Each is a real hull from
//      Emerly's buildShip() at its own size, so each gets its own matching depth-only water lid.
//   2. Every other trait's part set for its level (WEAPONS, CREW, SAILS, ARMOR, SPY TOWER, RUDDER/STERN) is attached
//      to that hull's anchor points (gun slots, gunwale, masts, bow, transom, roofs) and sized to fit, so any combo works.
//   3. All trait parts are merged into ONE mesh per material (+ one outline mesh), so a maxed ship costs a handful
//      of extra draw calls. Low quality uses fewer segments / rivets / decorative pieces and fewer outlines.
//   4. Purchases are instant: likely next builds are pre-compiled (and their shaders warmed) while the game is not
//      in active play (title, shop, pause), then swapped in when bought.
// Every trait level is a plain data definition in TRAITS (swappable, future-trait friendly; nothing on-chain).
import * as THREE from 'three';
import { compileShipForScene } from './shipCompile.js'; // [skin-lag]
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildShipSteps, finishBuild, shipRowFit, shipDeckHeight, disposeShip, zMap, gunT as shipGunT, stretchFor, triSail, sailGeometry, placeCrew, mergedTags } from './ships.js';
import { CANNON, CANNON_LOW } from './navalGuns.js';
import { addLookout, dressHelm, dressCrew } from './crew.js'; // [v84] spy tower lookout · [v85] crew outfits follow the skin
import { toon, glowMat, outlineFor } from './toon.js';
import { shipWood as woodTexture, shipBrass as goldTexture, shipIron as metalTexture, finishShip } from './shipFinish.js';
import { UPGRADES, BASE_SHIP, shipStats, stormStats, pvpBoost } from './upgrades.js';
import { AIM, BROADSIDE } from './broadsideAim.js';
import { equippedSkin, skinBuildOpts, skinMaterialFx } from './skins.js';
import { KIT, kitOn, dressMaterial } from './shipKit.js'; // [Timothy] Blender ship art kit (visual only)
import { squarePlan, YARD_Z } from './sailPlan.js';
import { lookoutRoute } from './lookoutRoute.js';
import { fleetFit, fleetClass, fleetClassIndex, fleetSailTrim, fleetRangeTrim, stormGunPlan, stormCannonAllowed } from './fleetClasses.js';
import { bindShipMotion } from './shipMotion.js';
import { runPartsOverride } from '../assets/ships/pvp/partsOverride.js'; // [Raul] PvP skin parts-override API

// ---------- trait definitions (level 0..6, CANNONS 0..8) ----------
// [more levels] every shop level adds or grows something visible, and parts stack level over level.
const tierVal = (id, lv, base) => (lv > 0 ? UPGRADES.find(u => u.id === id).tiers[lv - 1].value : base);
export const TRAITS = {
  hull: [ // level 0 is the original player ship, so base gameplay is unchanged. Beam grows faster than length so
          // a bigger hull reads as WIDER from the stern chase camera, not just a taller rig.
    { name: 'SLOOP',      len: 17,   beam: 5.4, depth: 3.1 },
    { name: 'CUTTER',     len: 18,   beam: 6.0, depth: 3.25, belt: true },
    { name: 'BRIG',       len: 19,   beam: 6.6, depth: 3.4,  belt: true, forecastle: true, quarter: 1 },
    { name: 'BRIGANTINE', len: 20.2, beam: 7.2, depth: 3.6,  belt: true, forecastle: true, poop: true, quarter: 1, patches: true },
    { name: 'FRIGATE',    len: 21.5, beam: 7.9, depth: 3.8,  belt: true, forecastle: true, poop: true, fenders: true, quarter: 1, patches: true },
    { name: 'SHIP OF THE LINE', len: 23, beam: 8.6, depth: 4.05, belt: true, forecastle: true, poop: true, fenders: true, quarter: 2, patches: true },
    { name: "MAN-O'-WAR", len: 24.5, beam: 9.4, depth: 4.3,  belt: true, forecastle: true, poop: true, fenders: true, quarter: 2, patches: true, gold: true },
  ],
  sails: [ // w/h = scale of every base sail; top = topmast height (fraction of the mast)
    { w: 1,    h: 1 },
    { w: 1.08, h: 1.01, top: 0.06 },
    { w: 1.18, h: 1.03, top: 0.12 },
    { w: 1.25, h: 1.04, top: 0.15, royal: true },
    { w: 1.32, h: 1.05, top: 0.18, royal: true, spanker: true },
    { w: 1.38, h: 1.05, top: 0.2,  royal: true, spanker: true, fourthMast: true },
    { w: 1.45, h: 1.06, top: 0.22, royal: true, spanker: true, fourthMast: true, gold: true },
  ],
  cannons: [ // perSide = real deck guns (matches the cannon stat); the rest are extra weapon mounts
    { perSide: tierVal('cannons', 0, BASE_SHIP.cannons) },
    { perSide: tierVal('cannons', 1), big: 1.15 },
    { perSide: tierVal('cannons', 2), big: 1.25, swivels: true },
    { perSide: tierVal('cannons', 3), big: 1.3, swivels: true, bowChaser: true },
    { perSide: tierVal('cannons', 4), big: 1.38, swivels: true, bowChaser: true, sternGuns: true },
    { perSide: tierVal('cannons', 5), big: 1.42, swivels: true, bowChaser: true, sternGuns: true },
    { perSide: tierVal('cannons', 6), big: 1.48, swivels: true, bowChaser: true, sternGuns: true, lowerDeck: true },
    { perSide: tierVal('cannons', 7), big: 1.54, swivels: true, bowChaser: true, sternGuns: true, lowerDeck: true, mortar: true },
    { perSide: tierVal('cannons', 8), big: 1.6, swivels: true, bowChaser: true, sternGuns: true, lowerDeck: true, mortar: true, gold: true },
  ],
  reload: [{}, { racks: true }, { racks: true, litPorts: true }, { racks: true, litPorts: true, linstocks: true }, { racks: true, litPorts: true, linstocks: true, magazine: true },
    { racks: true, litPorts: true, linstocks: true, magazine: true, lockers: true }, { racks: true, litPorts: true, linstocks: true, magazine: true, lockers: true, gold: true }],
  armor: [{}, { plates: true }, { plates: true, rail: true }, { plates: true, rail: true, bands: 1 }, { plates: true, rail: true, bands: 1, ram: true },
    { plates: true, rail: true, bands: 2, ram: true }, { plates: true, rail: true, bands: 2, ram: true, gold: true }],
  range: [{}, { lookout: true }, { lookout: true, crowsNest: true, jibGlass: true }, { lookout: true, crowsNest: true, jibGlass: true, railScopes: true },
    { lookout: true, crowsNest: true, jibGlass: true, railScopes: true, watchtower: true }, { lookout: true, crowsNest: true, jibGlass: true, railScopes: true, watchtower: true, lamps: true },
    { lookout: true, crowsNest: true, jibGlass: true, railScopes: true, watchtower: true, lamps: true, gold: true }],
  rudder: [{}, { rudder: 1 }, { rudder: 1.05, sternLamps: true }, { rudder: 1.12, sternLamps: true, wheel: true }, { rudder: 1.2, sternLamps: true, wheel: true, gallery: true },
    { rudder: 1.3, sternLamps: true, wheel: true, gallery: true, straps: true }, { rudder: 1.35, sternLamps: true, wheel: true, gallery: true, straps: true, gold: true }],
};
// Starting number of firing positions per broadside in Battle Royale.
export const DECK_GUNS = 4;
// [v97] guns a side: Battle Royale = 4 + CANNONS level, all in ONE deck row along a longer hull; Waves = its tier count (visual = stat)
const gunCount = (lv, pvp = PV) => pvp ? DECK_GUNS + (lv.cannons | 0) : TRAITS.cannons[lv.cannons || 0].perSide; // GAMEPLAY guns a side (shots per volley)
// [Raul] BANKSY "only have them as side cannons, just make ship longer": the bow chaser (III+) and the two stern chasers (IV+) are
// now extra barrels in each broadside row. Visual only: shots per volley stay gunCount (js/upgrades.js gunList spreads them along
// the row), hit box / colliders keep the gameplay length.
const GUN_GAP = 1.55; // stretch per gun gap (m); each added barrel also gets 0.3 of a gap more (the row starts past the castle ladders and stops where the bow narrows)
const sideExtra = (lv) => { const C = TRAITS.cannons[lv.cannons || 0]; return C.sternGuns ? 2 : C.bowChaser ? 1 : 0; };
export const TRAIT_IDS = ['hull', 'armor', 'sails', 'rudder', 'cannons', 'reload', 'range'];
const WATCH_H = 1.9;
// [v85] the lookout rail (SPYGLASS II-IV) sits ABOVE the main mast's highest sail (on a short pole off the masthead / topmast),
// so the chase camera sees the patrolling pirate instead of the topsail. Centre y of the rail drum (floor = +0.25).
const railCY = (A) => A.mainTop + 0.45;
const foreNestY = (A) => { const f = A.masts[1]; return f.y + f.h + (A.sails.top ? f.h * A.sails.top : 0) + 0.5; };
// overall scale: hull size does most of it, every other tier adds a little (max ≈ 1.6× length, 1.9× beam)
const extraScale = (lv) => 1 + 0.0028 * TRAIT_IDS.reduce((a, id) => a + (id === 'hull' ? 0 : (lv[id] || 0)), 0);
// Harbor hull class owns physical size; fitted armor, gun and sail upgrades
// do not stretch the vessel. Preserve the original Storm Hunt scale.
const shipWorldScale = (lv, pvp) => pvp ? fleetClass(lv.hull).worldScale : extraScale(lv);

// ---------- quality ----------
let LO = false, PV = false; // restored around each cooperative skin-build step
const seg = (hi, lo) => (LO ? lo : hi);

// ---------- materials per skin (brand: gold #ffcd77, red #fa0d0d, dark #161616) ----------
const _mats = new Map();
let M = null;
function mats(skin) {
  if (_mats.has(skin.id)) return (M = _mats.get(skin.id));
  const P = skin.parts || {};
  const goldT = goldTexture({ base: P.gold ?? 0xffcd77 });
  const m = {
    oak: toon(0xffffff, woodTexture({ base: P.oak ?? 0x4a2c18, rows: 4, seed: 91, w: 256, h: 128 })),
    plank: toon(0xffffff, woodTexture({ base: P.plank ?? 0x5a3820, rows: 3, seed: 93, w: 256, h: 128, vertical: true })),
    deck: toon(0xffffff, woodTexture({ base: P.deck ?? 0x9a6b43, rows: 6, seed: 7, w: 256, h: 128 })),
    iron: toon(0xffffff, metalTexture({ base: P.iron ?? 0x23272e, highlight: 0x8d97a6, seed: 17 }), { side: THREE.DoubleSide }),
    steel: toon(0xffffff, metalTexture({ base: P.iron != null ? new THREE.Color(P.iron).lerp(new THREE.Color(0xffffff), 0.35).getHex() : 0x6f7a88, highlight: 0xdfe6ee, seed: 23 }), { side: THREE.DoubleSide }), // [Timothy v2] armour that reads on the dark v2 hulls
    gold: toon(0xffffff, goldT),
    rivet: toon(0xffffff, goldT), // same look as gold, but never outlined (hundreds of tiny parts)
    red: toon(0xfa0d0d, null, { side: THREE.DoubleSide }),
    dark: toon(0x161616),
    ball: toon(0x22252b),
    keg: toon(0xffffff, woodTexture({ base: 0x7a4a2a, rows: 5, seed: 95, w: 256, h: 128, nails: false })),
    glow: glowMat(P.glow ?? 0xffb04a, 2.6),
    lens: glowMat(0x9fe8ff, 2.4),
    gleam: glowMat(P.gold ?? 0xffcd77, 1.8),
  };
  m.iron.name = 'upg-iron'; // [Raul] tests find the gun barrels by it
  if (kitOn()) { // [Timothy] baked plank detail and normals for upgrade timber
    dressMaterial(m.oak, 'deck', { strength: 0.45 }); dressMaterial(m.plank, 'deck', { strength: 0.45 }); dressMaterial(m.deck, 'deck', { strength: 0.5 });
  }
  m.outlinedHi = new Set([m.oak, m.plank, m.deck, m.iron, m.steel, m.gold, m.dark, m.keg]);
  m.outlinedLo = new Set([m.oak, m.plank, m.deck, m.iron]);
  _mats.set(skin.id, m);
  return (M = m);
}

const cyl = (r1, r2, h, s = 8) => new THREE.CylinderGeometry(r1, r2, h, LO ? Math.max(4, s - 3) : s);
const sph = (r) => new THREE.SphereGeometry(r, seg(8, 6), seg(6, 4));
const torus = (r, t) => new THREE.TorusGeometry(r, t, seg(5, 4), seg(12, 8));
const tube = (curve, n, r, rs = 5) => new THREE.TubeGeometry(curve, Math.max(6, Math.round(n * seg(0.6, 0.4))), r, LO ? 4 : Math.min(rs, 5));
const RIVET = new THREE.OctahedronGeometry(0.08);
const box = (x, y, z, r = 0.05) => new RoundedBoxGeometry(x, y, z, 1, Math.max(0.005, Math.min(r, x / 2.2, y / 2.2, z / 2.2)));
const lathe = (pts, segs = 8) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs);
const KEG = [[0.001, 0], [0.3, 0], [0.36, 0.25], [0.36, 0.45], [0.3, 0.7], [0.001, 0.7]];
const SPYGLASS = [[0.001,0],[0.071,0],[0.071,0.3],[0.085,0.31],[0.085,0.76],[0.104,0.77],[0.104,1.27],[0.127,1.28],[0.127,1.48],[0.143,1.49],[0.143,1.55],[0.001,1.55]];
const _up = new THREE.Vector3(0, 1, 0);

// collects geometry per material; build() returns a template: merged geometry per material (+ outlines) and extras
class Layer {
  constructor(name) { this.group = new THREE.Group(); this.group.name = 'upg-' + name; this.by = new Map(); this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); }
  add(mat, geo, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
    const sv = Array.isArray(s) ? s : [s, s, s];
    const q = r.isQuaternion ? r : this._q.setFromEuler(this._e.set(r[0], r[1], r[2], r[3] || 'XYZ'));
    const c = (geo.index ? geo.clone() : geo.clone()).applyMatrix4(this._m.compose(new THREE.Vector3(...p), q, new THREE.Vector3(...sv)));
    for (const k of Object.keys(c.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) c.deleteAttribute(k); // [Timothy] colour = kit AO
    if (!c.index) { const n = c.attributes.position.count, ix = new Uint32Array(n); for (let i = 0; i < n; i++) ix[i] = i; c.setIndex(new THREE.BufferAttribute(ix, 1)); }
    if (!c.attributes.uv) c.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2));
    if (!c.attributes.normal) c.computeVertexNormals();
    if (this.curTag) c.userData.tag = this.curTag;   // [Raul shop2 fixes]
    if (!this.by.has(mat)) this.by.set(mat, []);
    this.by.get(mat).push(c);
  }
  span(mat, a, b, r1, r2 = r1, segs = 7) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    this.add(mat, cyl(r2, r1, L, segs), A.clone().add(B).multiplyScalar(0.5).toArray(), new THREE.Quaternion().setFromUnitVectors(_up, d.normalize()));
  }
  build() {
    const parts = [], outlines = [], box3 = new THREE.Box3(), outlined = LO ? M.outlinedLo : M.outlinedHi;
    for (const [mat, list] of this.by) {
      const geo = mergeGeometries(list, false); if (geo) geo.userData.tagRanges = mergedTags(list); list.forEach(g => g.dispose());
      if (!geo) continue;
      geo.computeBoundingBox(); box3.union(geo.boundingBox);
      // The shape is independent of paint. Rebind the palette slot on use
      // so a previously cached brig never lends its gold or wood to a rival.
      const slot = Object.keys(M).find(name => M[name] === mat);
      parts.push({ slot, mat, geo });
      if (outlined.has(mat)) { const o = outlineFor(new THREE.Mesh(geo, mat), 0.05); o.geometry.userData.tagRanges = geo.userData.tagRanges; outlines.push({ mat: o.material, geo: o.geometry }); }
    }
    this.by.clear();
    this.group.children.forEach(o => o.traverse(c => { if (c.geometry) c.userData.sharedGeo = true; }));
    return { parts, outlines, extras: this.group, box: box3 };
  }
}

// ---------- hull anchor points (same parametric hull as ships.js) ----------
function anchors(ud, lv) {
  const L = ud.layout, { shape } = L, len = ud.len, beam = ud.beam, depth = ud.depth, rigLen = ud.baseLen || len;
  const zAt = L.zAt || ((t) => (t - 0.5) * len); // [v97] long hulls: design t -> stretched z (ships.js zMap)
  const dz = (t, dt) => zAt(Math.min(1, t + dt / 2)) - zAt(Math.max(0, t - dt / 2)); // length of a t-span at t
  const deckAt = (t) => shape.top(t) - L.deckDrop;
  const sideX = (t, drop) => { // hull half-width `drop` metres below the gunwale at station t
    const yd = shape.top(t), yk = shape.keel(t), w = shape.halfW(t);
    const u = Math.min(1, Math.pow(Math.max(0, drop) / Math.max(0.01, yd - yk), 1 / 1.1));
    return w * Math.pow(Math.sqrt(Math.max(0, 1 - u * u)), 0.42) * (1 - 0.08 * Math.pow(1 - u, 3));
  };
  const sideYaw = (t, sx) => { const dw = (shape.halfW(Math.min(1, t + 0.01)) - shape.halfW(Math.max(0, t - 0.01))) / Math.max(0.01, dz(t, 0.02)); return Math.atan2(sx * dw, 1); };
  const n = gunCount(lv); // [v97] one deck row: Battle Royale 4 + CANNONS level, Waves its tier count
  const gunT = ud.gunT || shipGunT(n); // same slots buildShip uses ([Raul] v2 hull: the row starts ahead of the stern room)
  // Clip in metres along the actual stretched shell. The last stations
  // may straddle the end of the stretched waist, so t offsets are unsafe.
  const tAt = zMap(rigLen, L.stretch).t, bays = [], boardingBay=ud.walkInfo?.boardingBay;
  let cursor = zAt(0.38);
  const end = zAt(0.84);
  function bay(z0,z1) {
    if(boardingBay){
      const a=boardingBay.z-boardingBay.half,b=boardingBay.z+boardingBay.half;
      if(z0<b&&z1>a){fillBay(z0,Math.min(z1,a));fillBay(Math.max(z0,b),z1);return;}
    }
    fillBay(z0,z1);
  }
  function fillBay(z0,z1) {
    if (z1-z0 < 0.055) return;
    const n = Math.ceil((z1-z0)/1.22);
    for (let i=0;i<n;i++) bays.push([z0+(z1-z0)*i/n+0.006,z0+(z1-z0)*(i+1)/n-0.006]);
  }
  for (const station of gunT) {
    const gunZ = zAt(station);
    bay(cursor, Math.min(end,gunZ-0.444));
    cursor = Math.max(cursor,gunZ+0.444);
  }
  bay(cursor,end);
  const midT = gunT.slice(1).map((t, i) => (t + gunT[i]) / 2);
  const masts = L.mastDefs.map(([tf, hf]) => ({ t: tf, z: zAt(tf), y: deckAt(tf), h: rigLen * 0.98 * hf }));
  const F=ud.buildOpts.fleetClass, H=TRAITS.hull[F?.rank??lv.hull??0], S=ud.buildOpts.sailTrim;
  const route = ud.captainRoute;
  const foreT0 = 0.85, foreY = (t) => shape.top(t) + 0.32;
  const mainTop = masts[0].y + masts[0].h + (S.top ? masts[0].h * S.top : 0);
  const zB = route.door.z, runB = route.reserved[3] - zB;
  const fourthT = Math.max(0.445, 0.37 + 1.80 / (rigLen * L.stretch));
  return { L, shape, len, rigLen, dz, beam, depth, tAt, bays, boardingBay, k: depth / 3.1, zAt, deckAt, sideX, sideYaw, gunT, midT, masts, fourthT, foreT0, foreY, hull: H, sails: S, mainTop, zB, runB };
}
// Box ends are cut on constant-Z planes, so the curved bow cannot swing
// a corner through a jamb. The steel facing follows the timber beneath it.
function fitGunBays(A, Ly, sx, mat, steel) {
  const outside = steel ? (A.hull.belt ? 0.075 : 0.014) : 0.027;
  const width = steel ? 0.036 : 0.066;
  for (const [za,zb] of A.bays) {
    const g = new THREE.BoxGeometry(1,1,1);
    const p = g.attributes.position;
    for (let i=0;i<p.count;i++) {
      const z = p.getZ(i)<0 ? za : zb, t=A.tAt(z);
      const dy = p.getY(i)<0 ? (steel ? -0.295 : -0.321) : (steel ? 0.502 : 0.54);
      const x = A.sideX(t,0)-0.06*Math.max(0,dy);
      p.setXYZ(i,sx*(x+outside)+p.getX(i)*width,A.shape.top(t)+dy,z);
    }
    g.computeVertexNormals();
    Ly.add(mat,g);
    if (steel && !LO && zb-za>0.184) for(const z of [za+0.065,zb-0.065]) {
      const t=A.tAt(z);
      for(const dy of [-0.18,0.38])
        Ly.add(M.rivet,RIVET,[sx*(A.sideX(t,0)-0.06*Math.max(0,dy)+outside+width*0.5),A.shape.top(t)+dy,z],[0,0,0],0.42);
    }
  }
}
// curved strip that hugs the hull side between drops d0..d1 over stations t0..t1 (outward normals)
function hullPanel(A, t0, t1, d0, d1, sx, out = 0.06, nt = 6, nd = 3) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nt; i++) for (let j = 0; j <= nd; j++) {
    const t = t0 + (t1 - t0) * i / nt, D1 = typeof d1 === 'function' ? d1(t) : d1, d = d0 + (D1 - d0) * j / nd;
    pos.push(sx * (A.sideX(t, d) + out), A.shape.top(t) - d, A.zAt(t)); uv.push(i / nt, 1 - j / nd);
  }
  const P = nd + 1;
  for (let i = 0; i < nt; i++) for (let j = 0; j < nd; j++) {
    const a = i * P + j, b = (i + 1) * P + j, c = a + 1, d = b + 1;
    if (sx > 0) idx.push(a, b, c, c, b, d); else idx.push(a, c, b, c, d, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
function sideCurve(A, t, sx, d0, d1, out) {
  const pts = []; for (let i = 0; i <= 8; i++) { const d = d0 + (d1 - d0) * i / 8; pts.push(new THREE.Vector3(sx * (A.sideX(t, d) + out), A.shape.top(t) - d, A.zAt(t))); }
  return new THREE.CatmullRomCurve3(pts);
}
// Only sill-height metal/wood needs splitting; lower protective belts remain intact.
function clearBoarding(A,z,margin=0){
  return !A.boardingBay||Math.abs(z-A.boardingBay.z)>=A.boardingBay.half+margin;
}
function splitBoarding(A,a,b,margin=0){
  if(!A.boardingBay)return [[a,b]];
  const {z,half}=A.boardingBay,L=A.tAt(z-half-margin),R=A.tAt(z+half+margin);
  return [[a,Math.min(b,L)],[Math.max(a,R),b]].filter(([x,y])=>y-x>.001);
}
function lineCurve(A, sx, d, out, t0 = 0.04, t1 = 0.95) {
  const pts = []; for (let i = 0; i <= 20; i++) { const t = t0 + (t1 - t0) * i / 20; pts.push(new THREE.Vector3(sx * (A.sideX(t, d) + out), A.shape.top(t) - d, A.zAt(t))); }
  return new THREE.CatmullRomCurve3(pts);
}
function sailPair(geo, front, back, furl = true) { const g = new THREE.Group(); g.add(new THREE.Mesh(geo, front), new THREE.Mesh(geo, back)); g.userData.upgSail = furl; return g; }
function muzzle(Ly, side, p, order, boardingOpening=false, station=null) { const m = new THREE.Object3D(); m.position.set(...p); m.userData.upgMuzzle = side; m.userData.order = order; if(station!=null)m.userData.station=station; if(boardingOpening)m.userData.boardingOpening=true; Ly.group.add(m); }

// [Raul] v2 hull deck layout helpers (kept next to the parts they place, so the crew walk-lane obstacles match them)
function clearLookout(ship,z,pad=0){const b=ship?.userData.walkInfo?.lookoutClearance;return !b||Math.abs(z-b.z)>b.half+pad;}
function lockerAt(A, ship, sx) {
  const U=ship.userData,r=U.captainRoute,w=U.walkInfo;
  // The old 2.68 m banks were planted right in the widened stair landing.
  // Store the same covered racks ahead of the flight, or leave them stowed
  // below deck on hulls whose gun row leaves no safe outside pocket.
  if(A.shape.halfW(.37)*.9<3.2)return null;
  const from=r.lower.fromZ+1.50,to=w.z1-.73;
  const guns=U.gunSlots.filter(g=>g.sx===sx), clearance=.60;
  for(let z=from;z<=to;z+=.19){
    if(!clearBoarding(A,z,.80)||!clearLookout(ship,z,.80)||guns.some(g=>Math.abs(g.z-z)<g.r+clearance))continue;
    const x=w.half(z)-.59;
    if(x<2.31||w.base.some(q=>q&&z+.59>q[2]&&z-.59<q[3]&&sx*x+.67>q[0]&&sx*x-.67<q[1]))continue;
    return {x:sx*x,z,y:w.deckY(z)};
  }
  return null;
}
// shot rack / linstock spot for gun i: on its gunner's line, half way to the next gun (the last gun: half way back); null = no room
function rackAt(A, ship, i, sx) { const G = ship?.userData?.gunSlots?.filter(g => g.sx === sx); if (!G?.length) return null;
  const cut=ship.userData.walkInfo.lookoutClearance;
  const at=j=>cut?G.find(q=>q.i===j):G[j];
  const g = at(i), n = at(i+1)||null, p = at(i-1)||null; if (!g) return null;
  const z = n ? (g.z + n.z) / 2 : p ? (g.z + p.z) / 2 : g.z + 0.9, x = g.gx;
  const bay=ship.userData.walkInfo?.boardingBay;
  if(bay&&Math.abs(z-bay.z)<bay.half+.65)return null;
  if(!clearLookout(ship,z,.38))return null;
  const atMast = (q) => q && A.masts.some((m, mi) => !(mi === 2 && A.zB != null) && Math.abs(q.inner) - 0.38 < 0.88 && Math.abs(q.z - m.z) < 0.88); // that gunner has to stand beside his gun (where the rack would go)
  if (Math.abs((n || p || { z: z + 2 }).z - g.z) < 1.45 || rackBlocked(A, x, z) || atMast(g) || atMast(n || p)) return null; return { x, z }; }
// [Raul] the centreline keg line only where the gunners abreast of it still have room behind their breeches (narrow hull 0 with a full row: no magazine)
// Keep the middle passage open. Store powder to port only when a whole
// rack fits behind the gun crews and clear of the mainmast.
const magazineX = 0.90;
const magFits = (A, ship) => { const z = A.zAt(A.fourthT); return clearLookout(ship,z,1.90) && z - 1.9 > A.zB + A.runB && z + 1.9 < A.masts[0].z - 1.52 && (ship?.userData?.gunSlots || []).every(g => Math.abs(g.z - z) > 2.15 || g.sx < 0 || Math.abs(g.inner) - 0.38 >= magazineX + 0.68); };
// [Raul] mortar spot: the clearest main-deck t (off the masts + the magazine), sized so its bed stays clear of the gunners behind the
// breeches either side (it sat at t 0.68 between big-gun breeches, inside the gun crews)
function mortarAt(A, ship) { const S = ship?.userData?.gunSlots || [], s0 = 1.15 * A.k; let best = null;
  for (let t = 0.54; t <= 0.8; t += 0.01) { const z = A.zAt(t); let s = s0;
    for (const g of S) if (Math.abs(g.z - z) < g.r + 0.95 * s0 + 0.45) s = Math.min(s, (Math.abs(g.inner) - 0.38 - 0.3 - 0.12) / 0.95);
    const h = 0.95 * s + 0.1, clear = clearLookout(ship,z,h+.45*s) && z - h > A.masts[0].z && A.masts.every((m, i) => i === 2 || Math.abs(m.z - z) > 0.72 + h + 0.15) && Math.abs(z - A.zAt(A.fourthT)) > 2.0 + h + 0.1;
    const sc = (clear ? 0 : -9) + s - Math.abs(t - 0.68) * 0.2; if (!best || sc > best.sc) best = { t, z, y: A.deckAt(t), s, sc }; }
  return best && best.sc > -1 && best.s >= 0.3 * A.k ? best : null; } // null: no room on this deck (small hull + big guns): no mortar
function rackBlocked(A, cx, z) {
  if (Math.abs(cx) < 0.87 && z < A.masts[0].z) return true;
  if (A.zB == null) return false; // the castle ladders (x 0.6..1.2 off centre) + the shot lockers next to them
  return z>=A.zB-.27&&z<A.zB+A.runB+.34&&Math.abs(cx)>.51; }
// main-deck boxes [x0, x1, z0, z1] of this build's upgrade parts (body space): the deck walkers keep clear of them
function deckObstacles(A, lv, ship, crewReserve) {
  const out = [], C = TRAITS.cannons[lv.cannons || 0], R = TRAITS.reload[lv.reload || 0];
  const sq = (x, z, h) => out.push([x - h, x + h, z - h, z + h]);
  if (R.magazine && magFits(A, ship)) { const z = A.zAt(A.fourthT); out.push([magazineX - 0.28, magazineX + 0.28, z - 1.85, z + 1.85]); } // keg line (keg r 0.25, hoops 0.28)
  out.push(crewReserve);
  if (C.mortar && mortarAt(A, ship)) { const M0 = mortarAt(A, ship), h = 0.95 * M0.s + 0.1; out.push([-h, h, M0.z - h, M0.z + h + 0.45 * M0.s]); }
  if (C.swivels) A.midT.forEach(t => { if(!clearBoarding(A,A.zAt(t),.45)||!clearLookout(ship,A.zAt(t),.45))return; const w = A.shape.halfW(t) * 0.92, z = A.zAt(t); for (const sx of [1, -1]) out.push([sx * w - 0.4, sx * w + 0.4, z - 0.4, z + 0.4]); }); // rail swivels
  if (R.racks) A.gunT.forEach((t, i) => { for (const sx of [1, -1]) { const P = rackAt(A, ship, i, sx); if (!P) continue;
    if (i % 2 === 0) sq(P.x, P.z, 0.36); if (R.linstocks && !LO && i % 2 === 1) sq(P.x, P.z, 0.2); } });
  if (R.lockers) for (const sx of [1,-1]) { const locker=lockerAt(A,ship,sx);
    if(locker){const {x,z}=locker;out.push([x-.5,x+.5,z-.3,z+.3]);}
  }
  return out;
}

// A ratline ladder, tied to the mast at regular intervals, leading to a
// platform with a straight aft edge. No drum or ring crosses the exit.
function addMastClimb(Ly, route, T) {
  const { mast, top, radius, rungZ, floor, count, spacing, opening } = route;
  const frame = T.gold ? M.gold : M.oak, w = opening / 2;
  const cap = T.watchtower ? 0.29 : 0.23;
  const sides = LO ? 12 : 20;
  // The deck follows the rail arc, with a straight cut at the last rung.
  const outline = new THREE.Shape();
  const edge = (x,y,z) => [x,top+y,mast+z];
  const post = (x,z) => {
    Ly.span(M.oak,edge(x,0,z),edge(x,0.83,z),0.045);
    if (!LO) Ly.add(M.gold, sph(0.074),edge(x,0.84,z));
  };
  const stop = Math.asin((mast-rungZ)/radius);
  let prev;
  for (let i=0; i<=sides; i++) {
    const a = -stop + (Math.PI+2*stop)*i/sides;
    const x=radius*Math.cos(a), z=radius*Math.sin(a);
    if (i) outline.lineTo(x,-z); else outline.moveTo(x,-z);
    if (prev) {
      const [u,v]=prev;
      Ly.span(frame,edge(u,0.83,v),edge(x,0.83,z),0.054);
      Ly.span(M.gold,edge(u,-0.044,v),edge(x,-0.044,z),0.063);
    }
    if (!(i%2)) post(x,z);
    prev=[x,z];
  }
  outline.closePath();
  const drum = new THREE.ExtrudeGeometry(outline, {depth:cap, bevelEnabled:false});
  Ly.add(M.plank, drum, [0,top-cap,mast], [-Math.PI/2,0,0]);
  const rung = new THREE.BoxGeometry(0.90,0.058,0.074);
  for (let i=1; i<count; i++) {
    Ly.add(i%5 ? M.oak : M.gold, rung, [0,floor+i*spacing,rungZ]);
  }
  for (const s of [-1,1]) {
    const x = s*0.41;
    Ly.span(M.dark,[x,floor,rungZ],[x,top-0.12,rungZ],0.048,0.043,5);
    for (let i=0; i<count; i+=9) {
      const y=floor+(i+0.44)*spacing;
      Ly.span(M.iron,[x,y,rungZ],[0,y,mast],0.042,0.042,5);
    }
    post(s*w,rungZ-mast);
    Ly.span(frame,[s*w,top+0.83,rungZ],edge(s*radius*Math.cos(stop),0.83,rungZ-mast),0.054);
    // Braced cross-trees carry the platform. The aft climbing lane stays
    // clear of both the braces and the signal beacon.
    Ly.span(M.oak,[0,top-1.55,mast],[s*radius*0.77,top-cap,mast],0.087);
    if (T.watchtower) {
      for (const side of [-1,1]) Ly.span(frame,[s*0.18,top-2.21,mast+side*0.12],
        [s*0.96,top-cap,mast+side*0.34],0.095);
    }
    if (T.lamps) {
      Ly.add(M.gold,cyl(0.17,0.21,0.12,8),edge(s*radius,0.91,0));
      Ly.add(M.glow,sph(0.18),edge(s*radius,1.13,0));
    }
  }
  Ly.span(M.oak,[0,top-(T.watchtower ? 3.1 : 1.16),mast],[0,top-cap,mast],0.17,0.12);
  const {flag} = route;
  Ly.span(M.oak,[flag.x,top,flag.z],[flag.x,flag.y+0.02,flag.z],0.11,0.073);
  if (T.watchtower) {
    Ly.add(M.gold,cyl(0.26,0.34,0.22,10),[flag.x,top+0.84,flag.z]);
    Ly.add(M.gleam,sph(0.34),[flag.x,top+1.27,flag.z]);
    Ly.add(M.gold,new THREE.ConeGeometry(0.38,0.41,10),[flag.x,top+1.76,flag.z]);
  }
}

// ---------- part sets per trait ----------
const PARTS = {
  // Hull belts, forecastle fittings, quarter ledges and fenders.
  hull(A, T, Ly, ship) {
    const { k } = A;
    if (T.belt) for (const sx of [1, -1]) {
      Ly.add(M.oak, tube(lineCurve(A, sx, 1.0 * k, 0.05), 40, 0.17 * k, 6));
      fitGunBays(A,Ly,sx,M.plank,false);
    }
    if (T.forecastle && !ship?.userData?.art) { // raised bow deck with a railing ([Raul] the v2 hull has its own forecastle: this one sat buried 0.3 m under it)
      for (let i = 0; i < 6; i++) {
        const t = A.foreT0 + (i + 0.5) / 6 * 0.12, w = A.shape.halfW(t) * 1.9, y = A.foreY(t);
        Ly.add(M.deck, box(w, 0.32, A.dz(t, 0.12 / 6) + 0.04, 0.04), [0, y - 0.16, A.zAt(t)]);
        for (const sx of [1, -1]) Ly.add(M.oak, cyl(0.07, 0.08, 0.6, 5), [sx * w / 2 * 0.92, y + 0.3, A.zAt(t)]);
      }
      Ly.add(M.oak, box(A.shape.halfW(A.foreT0) * 1.9, A.foreY(A.foreT0) - A.deckAt(A.foreT0) + 0.1, 0.3, 0.06), [0, (A.foreY(A.foreT0) + A.deckAt(A.foreT0)) / 2 - 0.1, A.zAt(A.foreT0)]);
      for (const sx of [1, -1]) {
        const pts = []; for (let i = 0; i <= 6; i++) { const t = A.foreT0 + i / 6 * 0.12; pts.push(new THREE.Vector3(sx * A.shape.halfW(t) * 0.87, A.foreY(t) + 0.6, A.zAt(t))); }
        Ly.add(T.gold ? M.gold : M.oak, tube(new THREE.CatmullRomCurve3(pts), 12, 0.09, 5));
      }
    }
    if (T.fenders && !LO) for (const sx of [1, -1]) for (const t of [0.12, 0.24, ...A.midT.filter((_, i) => i % 2 === 0), 0.76, 0.86]) Ly.add(M.oak, tube(sideCurve(A, t, sx, 0.54, 1.6 * k, 0.1), 10, 0.13 * k, 6));
    if (T.gold) for (const sx of [1, -1]) for(const [a,b] of splitBoarding(A,.08,.9,.04))
      Ly.add(M.gold, tube(lineCurve(A,sx,.45*k,.12,a,b),Math.max(4,Math.ceil((b-a)*48)),.08,5));
    const F = ship?.userData?.art && ship.userData.figure;
    if (F && T.gold) { // [Timothy v2] max HULL: the figurehead is crowned, winged and gem-eyed
      Ly.curTag = 'fig';   // [Raul shop2 fixes] hidden with the skull under a shop figurehead (js/shipGear.js)
      const [fx, fy, fz] = F.p, fs = F.s;
      Ly.add(M.gold, cyl(0.38 * fs, 0.32 * fs, 0.2 * fs, 10, true), [fx, fy + 1.12 * fs, fz + 0.05 * fs]);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; Ly.add(M.gold, new THREE.ConeGeometry(0.09 * fs, 0.32 * fs, 5), [fx + Math.cos(a) * 0.35 * fs, fy + 1.36 * fs, fz + 0.05 * fs + Math.sin(a) * 0.35 * fs]); }
      Ly.add(M.gleam, sph(0.1 * fs), [fx, fy + 1.15 * fs, fz + 0.42 * fs]);
      for (const sx of [1, -1]) { // swept gold wings either side of the figure (thin fans, both faces)
        const w = new THREE.CylinderGeometry(0.95 * fs, 0.95 * fs, 0.06, 12, 1, false, 0.25 * Math.PI, 0.6 * Math.PI); w.rotateZ(Math.PI / 2);
        Ly.add(M.gold, w, [fx + sx * 0.34 * fs, fy + 0.35 * fs, fz - 0.05 * fs], [0, 0, sx * 0.25]);
      }
      Ly.curTag = null;
    }
    if (T.patches) for (const sx of [1, -1]) for (const [t, d] of [[0.16, 0.9], [0.34, 1.35], [0.58, 1.0], [0.8, 1.3]]) { // [more levels] fresh repair planks + nails on the sides
      Ly.add(M.deck, box(0.1, 0.42 * k, 1.5, 0.03), [sx * (A.sideX(t, d * k) + 0.07), A.shape.top(t) - d * k, A.zAt(t)], [0, A.sideYaw(t, sx), sx * 0.08]);
      if (!LO) for (const dz of [-0.6, 0.6]) Ly.add(M.rivet, RIVET, [sx * (A.sideX(t, d * k) + 0.13), A.shape.top(t) - d * k, A.zAt(t) + dz]);
    }
    if (T.quarter) {
      // The projecting quarter ledges follow the hull under the real side
      // lights. Knees carry their load into the wales. No false window boxes.
      const trim = T.gold ? M.gold : M.oak, n = T.quarter + 2;
      for (const sx of [1, -1]) {
        const ledge = [], bead = [];
        for (let i=0; i<=12; i++) {
          const f = i/12, t = 0.012+0.142*f, y = A.deckAt(t)+0.60;
          const x = ship.userData.captainRoute.room.half+0.225, d = 0.085+0.102*T.quarter*Math.sin(Math.PI*f);
          ledge.push(new THREE.Vector3(sx*(x+d*0.5),y,A.zAt(t)));
          bead.push(new THREE.Vector3(sx*(x+d*0.5+0.118),y+0.06,A.zAt(t)));
        }
        Ly.add(M.oak,tube(new THREE.CatmullRomCurve3(ledge),22,0.158,6));
        Ly.add(trim,tube(new THREE.CatmullRomCurve3(bead),22,0.037,5));
        for (let j=0; j<n; j++) {
          const i = Math.round(2+8*j/(n-1)), t = 0.012+0.142*i/12, end = bead[i];
          const foot = [sx*(A.sideX(t,0.67)+0.045), A.shape.top(t)-0.67, end.z];
          Ly.span(M.oak,foot,[end.x,end.y-0.08,end.z],0.052,0.104);
          if (!LO) Ly.add(M.rivet,RIVET,[end.x,end.y-0.105,end.z],[0,0,0],0.81);
        }
      }
    }
  },
  // ARMOR: dark iron plates over the hull sides with gold rivets, plated railings, iron belt, bow ram, gold trim
  armor(A, T, Ly, ship, lv) {
    if (!T.plates) return;
    const art = !!ship?.userData?.art, I = art ? M.steel : M.iron, D = art ? M.steel : M.dark, al = lv?.armor || 1; // [Timothy v2] brighter steel, thicker with level
    const RV = art ? 1.3 + al * 0.12 : 1, BR = art ? 0.08 + al * 0.015 : 0.1;
    const { k } = A, segs = Math.max(7, Math.round(A.len / 2.1));
    const toWater = (t) => Math.max(1.0, A.shape.top(t) - 0.35);
    const t0s = 0.015, t1s = 0.965;
    for (const sx of [1, -1]) {
      for (let i = 0; i < segs; i++) { // Lower armour, rivets and trim stay below the sill.
        const a = t0s + i / segs * (t1s - t0s) + 0.003, b = t0s + (i + 1) / segs * (t1s - t0s) - 0.003;
        // Continuous lower armour stays; its proud upper lip ends at the ladder sides.
        Ly.add(I,hullPanel(A,a,b,.56,toWater,sx,.08,5,5));
        for(const [za,zb] of splitBoarding(A,a,b)){
          Ly.add(I,hullPanel(A,za,zb,.355,.56,sx,.08,5,2));
        }
        for (const d of (LO ? [0.54] : [0.54, 0.81 * k])) for (const f of (LO ? [0.5] : [0.18, 0.5, 0.82])) { const t = a + (b - a) * f; if(d<.60&&!clearBoarding(A,A.zAt(t),.1))continue; Ly.add(M.rivet, RIVET, [sx * (A.sideX(t, d) + 0.13), A.shape.top(t) - d, A.zAt(t)], [0, 0, 0], RV); }
      }
      if (T.rail) fitGunBays(A,Ly,sx,I,true);
      if (T.gold) { // legendary trim: gold edging along the top of the armour and a gold band at the waterline
        for(const [a,b] of splitBoarding(A,t0s,t1s,.03))
          Ly.add(M.gold,tube(lineCurve(A,sx,.43,.14,a,b),Math.max(4,Math.ceil((b-a)*50)),.052,6));
        Ly.add(M.gold, tube(lineCurve(A, sx, 1.05 * k, 0.14, 0.05, 0.93), 48, 0.09, 6));
      }
    }
    { // iron plates across the stern transom (what the chase camera sees first) + riveted stern corners
      const z = A.zAt(0) - 0.08, top0 = A.shape.top(0.01);
      for (let d = 0.12; d < top0 - 0.35; d += 0.5) {
        const w = A.sideX(0.01, d + 0.2) * 2 * 0.98;
        Ly.add(I, box(w, 0.42, 0.1, 0.03), [0, top0 - d - 0.2, z]);
        if (!LO) for (const f of [-0.42, -0.14, 0.14, 0.42]) Ly.add(M.rivet, RIVET, [w * f, top0 - d - 0.06, z - 0.07]);
      }
      if (T.gold) Ly.add(M.gold, cyl(0.09, 0.09, A.sideX(0.01, 0.1) * 2, 6), [0, top0 - 0.08, z - 0.06], [0, 0, Math.PI / 2]);
    }
    if (T.bands) for (const sx of [1, -1]) for (const t of (T.bands > 1 ? [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9] : [0.1, 0.3, 0.5, 0.7, 0.9])) Ly.add(D, tube(sideCurve(A, t, sx, 0.515, 1.25 * A.k, 0.14 + (art ? al * 0.01 : 0)), 8, BR, 5)); // [more levels] iron hoops over the plates
    if (T.ram) { // iron bow ram + armoured prow
      const zb = A.zAt(1), yb = A.shape.top(1) - 1.25 * k;
      Ly.add(I, new THREE.ConeGeometry(0.65 * k, 2.6 * k, 8), [0, yb, zb + 1.1 * k], [Math.PI / 2, 0, 0]);
      Ly.add(M.gold, torus(0.62 * k, 0.11), [0, yb, zb - 0.1]);
      for (const sx of [1, -1]) Ly.add(I, hullPanel(A, 0.9, 0.995, 0.15, 1.5 * k, sx, 0.16, 4, 3));
    }
  },
  // SAILS: bigger sails, topgallants, royals, studding sails, a 4th mast at max (no stern spanker since v103)
  sails(A, T, Ly, ship) {
    const ud = ship.userData, ref = ud.sails[1] || ud.sails[0], mainRef = ud.sails[0];
    const sf = ref.children[0].material, sb = ref.children[1].material, mf = mainRef.children[0].material, mb = mainRef.children[1].material;
    // Each added square sail folds into its own yard. On mobile, encode
    // the folded offsets before batching so all yards still share two draws.
    const extra = [];
    const addSail = (g, pos) => {
      if (LO && ud.art) {
        if (pos) {
          const delta = g.attributes.position.clone();
          for (let i = 0; i < delta.count; i++) delta.setXYZ(i, 0, -delta.getY(i) * 0.84, -delta.getZ(i) * 0.65);
          g.morphTargetsRelative = true;
          g.morphAttributes.position = [delta];
          g.translate(...pos);
        }
        extra.push(g);
      } else {
        const q = sailPair(g, sf, sb);
        if (pos) q.position.set(...pos); else q.userData.reef = true;
        Ly.group.add(q);
      }
    };
    const yard = (yw, p) => Ly.add(T.gold ? M.gold : M.oak, lathe([[0.03, -yw / 2], [0.1, 0], [0.03, yw / 2]], 6), p, [0, 0, Math.PI / 2]);
    // The lower yards are already built to their upgraded span in buildShip.
    const rows = (m, mi) => squarePlan({ height: m.h, beam: A.beam, factor: A.L.mastDefs[mi][1],
      trim: T, art: !!ud.art, boss: !!ud.buildOpts?.boss });
    if (T.top) A.masts.slice(0, 2).forEach((m, mi) => {
      const ext = m.h * T.top, top = m.y + m.h;
      Ly.add(M.oak, cyl(0.1, 0.16, ext + 0.4, 8), [0, top + ext / 2 - 0.1, m.z]);
      Ly.add(M.gold, torus(0.17, 0.05), [0, top, m.z], [Math.PI / 2, 0, 0]);
      for (const row of rows(m, mi).slice(2)) {
        const p = [0, m.y + row.y, m.z + YARD_Z];
        yard(row.width, p);
        addSail(sailGeometry(row.width * 0.92, row.height, row.billow, [8, 6]), p);
      }
    });
    // [v103] BANKSY: NO stern spanker. The angled fore-and-aft sail on the mizzen (sail tiers 5-7, every hull / skin / AI ship)
    // blocked the captain's view from the chase camera, so it is no longer built (visual only: hit box, muzzles, stats unchanged).
    if (T.fourthMast) { // extra mast amidships with its own skull course and topsail
      const t = A.fourthT, z = A.zAt(t), y = A.deckAt(t), mh = A.rigLen * 0.98 * 0.86;
      // Seat the heel directly through a compact deck partner. Keep the
      // same mast axis and sail/yard anchors; the former deck-wide support
      // trestle and its diagonal braces no longer cross the walk lanes.
      const footRadius=.36;
      ud.walkInfo.fourthMastFoot={x:0,z,r:footRadius};
      Ly.add(M.oak,cyl(.31,footRadius,.17,12),[0,y+.065,z]);
      Ly.add(M.gold,cyl(.30,.32,.075,12),[0,y+.17,z]);
      const heel=.19;
      Ly.add(M.oak,cyl(.16,.28,mh-heel,10),[0,y+(mh+heel)/2,z]);
      Ly.add(M.gold,torus(.268,.031),[0,y+.30,z],[Math.PI/2,0,0]);
      for (const f of [0.4, 0.66, 1.0]) Ly.add(M.gold, torus(0.27 - f * 0.1, 0.06), [0, y + mh * f, z], [Math.PI / 2, 0, 0]);
      const fourth = squarePlan({ height: mh, beam: A.beam, factor: 0.86, trim: T, fourth: true,
        forward: A.masts[0].z - z - 1.50 });
      fourth.forEach((row, k) => {
        const p = [0, y + row.y, z + YARD_Z];
        yard(row.width, p);
        const g = sailPair(sailGeometry(row.width * 0.92, row.height, row.billow), k ? sf : mf, k ? sb : mb);
        g.position.set(...p);
        Ly.group.add(g);
      });
    }
    const J = ud.art && ud.jibPts;
    if (J && T.top) { // [Timothy v2] extra (outer) jib on a flying jib-boom, its head on the fore topmast stay
      const V = (a) => new THREE.Vector3(...a), dir = V(J.dir), jbB = V(J.jbB), tip = jbB.clone().addScaledVector(dir, J.bsL * 0.3);
      Ly.span(M.oak, jbB.clone().addScaledVector(dir, -J.bsL * 0.12).toArray(), tip.toArray(), 0.07, 0.05);
      const head = V(J.lead), top = head.clone().lerp(tip, 0.30);
      const foot = jbB.clone().lerp(V(J.j2Top), 0.06);
      foot.y += 0.16;
      addSail(triSail(top, tip, foot, 0.45, LO ? 5 : 8), null);
      Ly.span(M.dark, head.toArray(), tip.toArray(), 0.025);
    }
    if (ud.art && T.royal) A.masts.slice(0, 2).forEach((m, mi) => { // [Timothy v2] studding sails out past the course (and topsail) yard ends
      for (const row of rows(m, mi).slice(0, T.spanker ? 2 : 1)) {
        const sw = row.width * 0.2, yy = m.y + row.y;
        for (const sx of [1, -1]) {
          const x = sx * (row.width + sw) * 0.5;
          Ly.add(M.oak, cyl(0.05, 0.05, sw + 0.30, 6), [x - sx * 0.10, yy, m.z + YARD_Z], [0, 0, Math.PI / 2]);
          addSail(sailGeometry(sw, row.height * 0.81, 0.35, [8, 6]), [x, yy, m.z + YARD_Z]);
        }
      }
    });
    if (extra.length) {
      const group = sailPair(mergeGeometries(extra, false), sf, sb);
      group.userData.reef = true;
      Ly.group.add(group);
    }
    if (T.gold) A.masts.forEach((m, i) => { const top = m.y + m.h * (1 + (i < 2 ? T.top || 0 : 0)); Ly.add(M.gleam, sph(0.22), [0, top + 0.3, m.z]); });
  },
  // RUDDER / STERN: oak rudder with iron pintles → bigger + ship's wheel → stern gallery, gold wheel, big stern lanterns
  rudder(A, T, Ly, ship) {
    if (!T.rudder) return;
    // Scale blade area below the cabin sole. Cap the stock at the
    // transom beam, leaving all of the gallery lights above it unobstructed.
    const { k } = A, back = A.zAt(0), floor = A.deckAt(0.37), zs = back-0.31;
    const heel = A.shape.keel(0.02)+0.07, width = 0.85*T.rudder*k;
    const head = floor-0.68, height = head-heel, metal = T.gold ? M.gold : M.iron;
    const profile = new THREE.Shape();
    profile.moveTo(0,heel); profile.lineTo(width*0.88,heel);
    profile.quadraticCurveTo(width,heel,width,heel+0.14);
    profile.lineTo(width,heel+height*0.61);
    profile.lineTo(width*0.48,head); profile.lineTo(0,head); profile.closePath();
    const blade = new THREE.ExtrudeGeometry(profile, {depth:0.18,bevelSize:0.026,
      bevelThickness:0.02,bevelSegments:1,curveSegments:3});
    Ly.add(M.oak,blade,[-0.09,0,zs],[0,Math.PI/2,0]);
    const stockY = floor-(T.gallery ? 0.34 : 0.09);
    Ly.span(M.oak,[0,heel,zs],[0,stockY,zs],0.109,0.143,10);
    Ly.add(metal,cyl(0.162,0.169,0.13,10),[0,stockY,zs]);
    Ly.add(M.iron,box(0.29,0.13,0.35,0.02),[0,stockY,zs+0.18]);
    for (const f of [0.15,0.49,0.84]) {
      const y = heel+height*f, d = width*(f>0.7 ? 0.48 : 0.83);
      Ly.add(M.iron,box(0.34,0.1,0.4,0.016),[0,y,zs+0.16]);
      Ly.add(metal,cyl(0.175,0.175,0.15,10),[0,y,zs]);
      if (T.straps) {
        Ly.add(metal,box(0.248,0.101,d,0.017),[0,y,zs-d/2]);
        if (!LO) for (const sx of [-1,1]) for (const u of [0.41,0.86])
          Ly.add(M.rivet,RIVET,[sx*0.126,y,zs-d*u],[0,0,0],0.44);
      }
    }
    const half = ship.userData.captainRoute.room.half+0.12;
    const trim = T.gold ? M.gold : M.oak;
    if (T.gallery) {
      // A projecting gallery on curved knees. The handrail tops out at
      // 0.74 m above the sole, keeping the transom lights unobstructed.
      const z = back-0.98, y = floor-0.21, n = Math.ceil(half*2/(LO?0.41:0.268));
      const rail = (x, zz, width, d) => {
        Ly.add(M.oak,box(width,0.104,d,0.024),[x,y+0.894,zz]);
        Ly.add(M.oak,box(width,0.074,d,0.014),[x,y+0.135,zz]);
        if (!LO || T.gold) Ly.add(trim,box(width+0.018,0.03,d+0.018,0.008),[x,y+0.868,zz]);
      };
      Ly.add(M.deck,box(half*2+0.22,0.14,1.10,0.025),[0,y,back-0.49]);
      Ly.add(M.oak,box(half*2+0.26,0.137,0.109,0.017),[0,y,z-0.061]);
      Ly.add(trim,box(half*2+0.27,0.033,0.05,0.01),[0,y+0.03,z-0.116]);
      rail(0,z,half*2+0.155,0.14);
      // Turned oak balusters. Coarser radial sampling for distant ships.
      const spindle = lathe(LO ? [[0.061,0.15],[0.055,0.24],[0.074,0.35],[0.03,0.62],[0.057,0.87]]
        : [[0.063,0.15],[0.063,0.202],[0.047,0.215],[0.041,0.258],[0.074,0.323],
           [0.074,0.363],[0.055,0.426],[0.031,0.55],[0.035,0.669],[0.056,0.706],
           [0.056,0.737],[0.04,0.746],[0.042,0.78],[0.06,0.819],[0.06,0.86]], LO?5:7);
      for (let i=1; i<n; i++) Ly.add(M.plank,spindle,[half*(2*i/n-1),y,z]);
      const knee = new THREE.Shape();
      knee.moveTo(0,0); knee.lineTo(1,0); knee.lineTo(1,-0.127);
      knee.bezierCurveTo(0.4,-0.22,0.28,-0.33,0.16,-0.79);
      knee.lineTo(0,-0.84); knee.closePath();
      const bracket = new THREE.ExtrudeGeometry(knee,{depth:0.14,bevelSize:0.016,
        bevelThickness:0.015,bevelSegments:1,curveSegments:LO?3:7});
      for (const sx of [-1,1]) {
        rail(sx*half,back-0.46,0.14,1.04);
        for (const dz of [0.245,0.49,0.735]) Ly.add(M.plank,spindle,[sx*half,y,z+dz]);
        Ly.add(M.oak,box(0.16,0.84,0.16,0.022),[sx*half,y+0.48,z]);
        Ly.add(trim,box(0.191,0.07,0.191,0.014),[sx*half,y+0.80,z]);
        for (const f of (half>2.69 ? [0.22,0.58,0.92] : [0.36,0.89])) {
          const x = sx*Math.min(half*f,A.sideX(0,0)-0.106);
          Ly.add(M.oak,bracket,[x-0.07,y-0.068,back+0.02],[0,Math.PI/2,0]);
          if (!LO) {
            Ly.add(M.rivet,RIVET,[x,y-0.147,back-0.99],[0,0,0],0.59);
            Ly.add(trim,box(0.183,0.065,0.245,0.009),[x,y-0.69,back-0.096]);
          }
        }
      }
    } else {
      // The early rudders get a short, double-beaded transom beam.
      Ly.add(M.oak,box(half*2,0.176,0.178,0.034),[0,floor+0.38,back-0.034]);
      for (const dy of [-0.062,0.062]) Ly.span(T.sternLamps?M.rivet:M.plank,
        [-half,floor+0.38+dy,back-0.114],[half,floor+0.38+dy,back-0.114],0.023);
    }
    if (T.sternLamps) {
      // Paired brass-caged lanterns attach to the ends of the transom
      // beam, or to the gallery corners when the balcony is fitted.
      const z = back-(T.gallery ? 1.265 : 0.39), y = floor+0.45;
      for (const sx of [-1,1]) {
        const x = sx*half;
        Ly.span(M.iron,[sx*half,y+0.25,T.gallery ? back-0.98 : back+0.06],[x,y+0.25,z-0.04],0.033);
        Ly.add(M.gold,cyl(0.082,0.172,0.108,8),[x,y+0.19,z]);
        Ly.add(M.glow,cyl(0.115,0.097,0.28,8),[x,y,z]);
        Ly.add(metal,cyl(0.146,0.088,0.085,8),[x,y-0.18,z]);
        if (!LO) for (const dx of [-1,1]) for (const dz of [-1,1])
          Ly.span(M.iron,[x+dx*0.08,y-0.15,z+dz*0.08],[x+dx*0.094,y+0.15,z+dz*0.094],0.013);
      }
    }
  },
  // WEAPONS: shared broadside markers, Waves lower deck and swivels, mortar.
  cannons(A, T, Ly, ship, lv) {
    // buildShip fits the tier directly. Retain the established muzzle
    // objects in the upgrade layer for the combat and aiming systems.
    const { k } = A;
    let order = 0;
    if (T.big) for(const [side,start] of [['port',0],['star',1]]) {
      ship.userData.muzzles[side].forEach((marker,i) => muzzle(Ly,side,marker.position.toArray(),2*i+start,marker.userData.boardingOpening,marker.userData.station));
    }
    if (!PV && (T.lowerDeck || T.swivels)) { // Visual secondary guns in Waves.
      const barrel = lathe(LO ? CANNON_LOW : CANNON, seg(16,9));
      const plate = new THREE.BoxGeometry(1,1,1);
      const trim = T.gold ? M.gold : M.iron;
      if (T.lowerDeck) for (const t of A.gunT) for (const sx of [1,-1]) {
        // Put this row below the deck sole. Follow the actual waterline
        // and retain the original transverse muzzle station on every hull.
        const top = A.shape.top(t), drop = Math.min(top-0.46,1.11*k);
        const y = top-drop, z = A.zAt(t), x = A.sideX(t,drop);
        const tip = A.sideX(t,0.5*k)+1.5, breech = x-0.27;
        const r = Math.min(1.13,k)*0.85, rot = [0,0,-sx*Math.PI/2];
        const yaw = A.sideYaw(t,sx), port = [0,yaw,0];
        const xPlate = x+0.175;
        Ly.add(M.dark,plate,[sx*xPlate,y,z],port,[0.072,0.55,0.74]);
        for (const dy of [-0.285,0.285])
          Ly.add(M.oak,plate,[sx*(xPlate+0.03),y+dy,z],port,[0.127,0.075,0.835]);
        if (!LO) for (const dz of [-0.383,0.383])
          Ly.add(trim,plate,[sx*(xPlate+0.042)+dz*Math.sin(yaw),y,z+dz*Math.cos(yaw)],port,[0.094,0.53,0.055]);
        Ly.add(M.iron,barrel,[sx*breech,y,z],rot,[r,(tip-0.04-breech)/1.22,r]);
        if (T.gold) {
          const band=lathe([[0.10,-0.019],[0.131,-0.012],[0.131,0.012],[0.10,0.019]],seg(12,6));
          Ly.add(M.gold,band,[sx*(tip-0.25),y,z],rot,[r,1,r]);
        }
        muzzle(Ly,sx>0?'port':'star',[sx*tip,y,z],100+order++);
      }
      if (T.swivels) for (const t of A.midT) for (const sx of [1,-1]) {
        // A fork and through-pin support each lighter rail piece.
        const w=A.shape.halfW(t)*0.92, y=A.shape.top(t)+0.7, z=A.zAt(t);
        if(!clearLookout(ship,z,.45))continue;
        const x=sx*w, tip=w+1.2, h=y+0.26, pivot=x+sx*0.06;
        Ly.add(M.oak,cyl(0.077,0.097,0.65,7),[x,y-0.29,z]);
        Ly.add(trim,cyl(0.104,0.106,0.097,8),[x,y+0.046,z]);
        for (const dz of [-1,1])
          Ly.span(M.iron,[x,y+0.06,z+dz*0.05],[pivot,h,z+dz*0.113],0.026);
        Ly.span(trim,[pivot,h,z-0.145],[pivot,h,z+0.145],0.036);
        const s=0.93;
        Ly.add(M.iron,barrel,[sx*(tip-0.04-1.22*s),h,z],[0,0,-sx*Math.PI/2],[0.57,s,0.57]);
        muzzle(Ly,sx>0?'port':'star',[sx*tip,h,z],200+order++);
      }
    }
    // Former chase guns stay in the broadside rows via sideExtra.
    if (T.mortar) {
      const at=mortarAt(A, ship); if (!at) return;
      const {z,y,s}=at, tilt=0.35;
      const axis = h => [0,y+0.32+Math.cos(tilt)*h*s,z+Math.sin(tilt)*h*s];
      const bronze = T.gold ? M.gold : M.iron;
      // Recessed bore and cast muzzle flare. The mouth remains at the
      // original elevation and the bed stays in its reserved footprint.
      const tubeProfile = [[0.001,0],[0.255,0],[0.385,0.15],[0.419,0.30],
        [0.421,0.389],[0.393,0.412],[0.355,0.946],[0.396,0.988],[0.406,1.083],
        [0.388,1.12],[0.267,1.12],[0.248,1.08],[0.241,0.44],[0.001,0.44]];
      Ly.add(M.oak,box(1.61*s,0.315,1.72*s,0.036),[0,y+0.149,z]);
      Ly.add(M.iron,lathe(tubeProfile,seg(20,10)),axis(0),[tilt,0,0],s);
      Ly.add(M.dark,new THREE.CircleGeometry(0.246*s,12),axis(0.45),[tilt-Math.PI/2,0,0]);
      Ly.add(bronze,lathe([[0.393,0.989],[0.408,0.994],[0.411,1.027],[0.396,1.032]],seg(20,10)),axis(0),[tilt,0,0],s);
      const pin=axis(0.30);
      Ly.span(M.iron,[-0.677*s,pin[1],pin[2]],[0.677*s,pin[1],pin[2]],0.087*s);
      for (const sx of [-1,1]) {
        const x=sx*0.536*s;
        Ly.add(M.plank,box(0.18*s,0.32*s,1.28*s,0.023),[x,y+0.298+0.158*s,z+0.051*s]);
        Ly.add(bronze,box(0.21*s,0.057*s,0.33*s,0.011),[x,pin[1]+0.086*s,pin[2]]);
        for (const dz of [-1,1])
          Ly.add(M.iron,box(0.139*s,0.327,0.077*s,0.009),[sx*0.524*s,y+0.15,z+dz*0.848*s]);
      }
    }
  },
  // GUN CREW: oak shot garlands, port linings, stowed linstocks and sealed powder kegs.
  reload(A, T, Ly, ship, lv) {
    if (!T.racks) return;
    const trim=T.gold?M.gold:M.iron;
    const shot=new THREE.SphereGeometry(0.104,LO?6:9,LO?4:6);
    const batten=new THREE.BoxGeometry(1,1,1);
    const deck=ship.userData.walkInfo.deckY;
    A.gunT.forEach((t,i)=>{
      const z=A.zAt(t), top=A.shape.top(t);
      for (const sx of [1,-1]) {
        const R=rackAt(A,ship,i,sx);
        if (R && i%2===0) {
          const x=R.x, y=deck(R.z);
          Ly.add(M.oak,batten,[x,y+0.042,R.z],[0,0,0],[0.52,0.092,0.52]);
          for (const side of [-1,1]) {
            Ly.add(M.plank,batten,[x+side*0.237,y+0.104,R.z],[0,0,0],[0.046,0.135,0.52]);
            Ly.add(trim,batten,[x,y+0.092,R.z+side*0.237],[0,0,0],[0.429,0.114,0.034]);
          }
          if (LO) Ly.add(M.ball,shot,[x,y+0.192,R.z]);
          else {
            // Centres one diameter apart. The fifth shot bears on all four.
            for (const dx of [-0.104,0.104]) for (const dz of [-0.104,0.104])
              Ly.add(M.ball,shot,[x+dx,y+0.192,R.z+dz]);
            Ly.add(M.ball,shot,[x,y+0.192+0.104*Math.SQRT2,R.z]);
          }
        }
        if (T.litPorts && ship.userData.walkInfo.boardingBay?.slot!==i && !ship.userData.walkInfo.lookoutClearance?.slots.includes(i)) {
          // Thin iron or brass straps lie on the outer face of the timber
          // jambs. Their inner edges clear the 0.76 m opening.
          const x=sx*(A.sideX(t,0)+0.089);
          for(const end of [-1,1]) for(const dy of [-0.201,0.411]) {
            const zz=z+end*0.401;
            Ly.add(trim,batten,[x,top+dy,zz],[0,0,0],[0.017,0.107,0.036]);
            if (!LO) Ly.add(M.rivet,RIVET,[x+sx*0.009,top+dy,zz],[0,0,0],0.135);
          }
        }
        if (T.linstocks && !LO && i%2===1 && R) {
          // A dark slow match in a forked ferrule. Fit the heel in its own
          // shoe alongside the shot when the final two guns share a gap.
          const x=R.x, y=deck(R.z), zz=R.z-0.164;
          Ly.add(M.iron,cyl(0.031,0.042,0.144,6),[x,y+0.069,zz]);
          Ly.span(M.oak,[x,y+0.122,zz],[x,y+1.011,zz+0.043],0.02,0.015);
          Ly.span(M.dark,[x,y+0.89,zz+0.038],[x,y+0.98,zz+0.042],0.019,0.02);
          for (const sign of [-1,1])
            Ly.span(M.iron,[x,y+0.97,zz+0.041],[x+sign*0.041,y+1.079,zz+0.043],0.009);
          Ly.span(M.plank,[x-0.046,y+1.075,zz+0.043],[x+0.061,y+1.075,zz+0.043],0.011);
          Ly.span(M.dark,[x+0.056,y+1.075,zz+0.043],[x+0.078,y+1.064,zz+0.041],0.011);
        }
      }
    });
    if (T.magazine && magFits(A,ship)) {
      const z=A.zAt(A.fourthT), x=magazineX, keg=lathe(KEG,seg(14,8));
      for (const dz of [-1.6,-0.95,0.95,1.6]) {
        const y=deck(z+dz);
        Ly.add(M.keg,keg,[x,y,z+dz],[0,0,0],0.675);
        // Two tapered hoops bear on the staves. A recessed bung closes
        // the lid, leaving the powder stowage free of glowing effects.
        for (const side of [-1,1])
          Ly.add(trim,cyl(0.234-side*0.005,0.234+side*0.005,0.047,seg(14,8)),
            [x,y+0.236+side*0.123,z+dz]);
        if (!LO) {
          Ly.add(M.plank,cyl(0.193,0.2,0.016,12),[x,y+0.475,z+dz]);
          Ly.add(M.oak,cyl(0.034,0.036,0.013,7),[x,y+0.488,z+dz+0.103]);
        }
      }
    }
    if (T.lockers) for (const sx of [1,-1]) {
      const locker=lockerAt(A,ship,sx);if(!locker)continue;
      const {x,z,y}=locker;
      Ly.add(M.oak,box(0.88,0.456,0.53,0.026),[x,y+0.228,z]);
      Ly.add(M.plank,batten,[x,y+0.47,z],[0,0,0],[0.92,0.064,0.56]);
      for(const dx of [-0.356,0.356])
        Ly.add(trim,batten,[x+dx,y+0.253,z],[0,0,0],[0.053,0.508,0.565]);
      for(const dz of [-0.114,0.114])
        Ly.add(M.iron,batten,[x,y+0.533,z+dz],[0,0,0],[0.73,0.065,0.031]);
      for (const dx of [-0.21,0,0.21]) Ly.add(M.ball,shot,[x+dx,y+0.606,z]);
    }
  },
  // SPY TOWER: lookout spyglass → fore crow's nest + jib-boom glass → tall watchtower at the main masthead with a beacon
  range(A, T, Ly, ship) {
    const route = ship.userData.lookoutRoute;
    const glass = lathe(SPYGLASS, seg(8, 5));
    const scope = (p, rx, s = 1) => {
      Ly.add(M.gold, glass, p, [rx, 0, 0], s);
      // Dark eyecup, recessed blue glass and graduated brass sections.
      const at = d => [p[0],p[1]+Math.cos(rx)*d*s,p[2]+Math.sin(rx)*d*s];
      Ly.add(M.iron,cyl(0.095*s,0.10*s,0.04*s,10),at(-0.012),[rx,0,0]);
      Ly.add(M.lens,cyl(0.061*s,0.061*s,0.012*s,10),at(-0.033),[rx,0,0]);
      if (!LO) {
        Ly.add(M.lens,cyl(0.119*s,0.119*s,0.016*s,12),at(1.551),[rx,0,0]);
        for (const [d,r] of [[0.32,0.094],[0.78,0.116],[1.29,0.137],[1.51,0.151]])
          Ly.add(M.iron,cyl(r*s,r*s,0.038*s,12),at(d),[rx,0,0]);
      }
    };
    const nest = (x, y, z, r, h, gold) => {
      Ly.add(M.plank, cyl(r, r * 0.78, h, 14), [x, y, z]);
      Ly.add(gold ? M.gold : M.oak, torus(r * 1.01, 0.09), [x, y + h / 2, z], [Math.PI / 2, 0, 0]);
      const np = LO ? 4 : 8; for (let i = 0; i < np; i++) { const a = i / np * Math.PI * 2; Ly.add(M.oak, cyl(0.05, 0.05, 0.6, 4), [x + Math.cos(a) * r, y + h / 2 + 0.3, z + Math.sin(a) * r]); }
      Ly.add(gold ? M.gold : M.oak, torus(r, 0.06), [x, y + h / 2 + 0.6, z], [Math.PI / 2, 0, 0]);
    };
    addMastClimb(Ly, route, T);
    if (route.scope) {
      const {x,y,z} = route.scope;
      Ly.span(M.oak,[x,route.top,z+0.24],[x,y,z+0.24],0.095,0.062);
      Ly.add(M.gold,cyl(0.135,0.135,0.10),[x,y-0.08,z+0.24]);
      scope([x,y,z],Math.PI/2-0.075,route.glassScale??(T.watchtower ? 1.04 : 0.86));
    }
    if (T.crowsNest) {
      // [v87] the fore crow's nest sits ON the foremast head (above its topsail / topgallant), not inside the topsail
      const f = A.masts[1], fy = foreNestY(A);
      nest(0, fy, f.z, 0.95, 1.1, T.gold);
      scope([0, fy + 0.95, f.z + 0.5], Math.PI / 2 - 0.12, 0.9);
      Ly.add(M.glow, sph(0.2), [0.7, fy + 1.2, f.z]);
      // jib-boom out along the bowsprit with a brass glass at its tip
      const a = 0.35, dir = new THREE.Vector3(0, Math.sin(a), Math.cos(a)), bsL = A.L.bsL;
      const c = new THREE.Vector3(0, A.L.bowY + 0.5 + Math.sin(a) * bsL * 0.4, A.zAt(1) + bsL * 0.32);
      const tip = c.clone().addScaledVector(dir, bsL / 2), end = tip.clone().addScaledVector(dir, bsL * 0.45);
      Ly.span(M.oak, tip.clone().addScaledVector(dir, -0.4).toArray(), end.toArray(), 0.1, 0.06);
      scope([0, end.y + 0.15, end.z - 0.6], Math.PI / 2 - a, 0.7);
    }
    if (T.railScopes) for (const sx of [1, -1]) { // [more levels] brass glasses on swivel posts at the bow rail
      const t = 0.797, y = A.shape.top(t)+.70, x = sx*(A.sideX(t,0)-.039), z = A.zAt(t);
      Ly.add(M.oak, cyl(0.07, 0.09, 0.9, 5), [x, y + 0.45, z]);
      scope([x, y + 0.9, z - 0.4], Math.PI / 2 - 0.08, 0.8);
    }
  },
};

// ---------- compiler ----------
const _parts = new Map(), PARTS_MAX = 64; // trait part templates, keyed by everything that shapes them
function partKey(id, lv, skin, art, storm) {
  // Upgraded sails include actual cloth materials. Special hull options
  // (e.g. Commodore) can also change shape. All other slots are geometry.
  const variant = id === 'sails' || skin.shipOpts ? skin.id : 'standard';
  const ram = !!TRAITS.armor[lv.armor].ram;
  return [id, lv[id], lv.hull, lv.sails, lv.cannons, ram, variant, LO, PV, !!art, !!storm].join('|');
}
function partSet(id, A, lv, ship, skin) {
  const key = partKey(id, lv, skin, ship?.userData?.art, ship?.userData?.buildOpts?.storm);
  let tpl = _parts.get(key);
  if (!tpl) { const Ly = new Layer(id); PARTS[id](A, id==='hull'?A.hull:id==='sails'?A.sails:id==='range'&&ship.userData.buildOpts.fleetClass?fleetRangeTrim(TRAITS.range[lv.range],ship.userData.buildOpts.fleetClass):TRAITS[id][lv[id] || 0], Ly, ship, lv); tpl = Ly.build(); }
  _parts.delete(key); _parts.set(key, tpl); // [shop-exit-crash] LRU: was unbounded (every buy + pre-build + skin preview added ~7 templates per level combo x skin: phones ran out of memory)
  while (_parts.size > PARTS_MAX) _parts.delete(_parts.keys().next().value); // dropped templates: GC'd (built ships hold their own merged copies; shared extras keep their geometry alive)
  return tpl;
}
const normLevels = (levels = {}) => Object.fromEntries(TRAIT_IDS.map(id => [id, Math.max(0, Math.min(TRAITS[id].length - 1, levels[id] || 0))]));
const shipKey = (lv, skin, q, shadows, pvp, ownerGunDeck, storm) => `${TRAIT_IDS.map(id => lv[id]).join('')}|${skin.id}|${q}|${shadows ? 1 : 0}${pvp ? '|pvp' : ''}${ownerGunDeck?'|owned-gun-deck':''}${storm?'|storm':''}`; // [pvp skins] PvP builds add skin parts
let BASE_RIG = 0, lastOpts = {}; const _streamMats = [];


// Classic / hull-0 only. All forms here are paint or exterior fittings,
// never new decks, collision, trait parts, muzzle sockets, or moveables.
const WORKING_SLOOP = typeof location === 'undefined' || !/[?&]workingSloop=0(?:&|$)/.test(location.search);
const SLOOP_GEOMETRY = new Map();
let sloopWood, sloopHardware;

function sloopBuilder(hexes) {
  const p=[],n=[],c=[],uv=[],palette=hexes.map(v=>new THREE.Color(v)),shade=new THREE.Color();
  function add(g,tone,grain=.04){
    if(g.index){const a=g;g=g.toNonIndexed();a.dispose();}
    if(!g.attributes.normal)g.computeVertexNormals();
    const P=g.attributes.position,N=g.attributes.normal;
    for(let i=0;i<P.count;i++){
      const x=P.getX(i),y=P.getY(i),z=P.getZ(i);
      const s=1+grain*(.64*Math.sin(9.62*y+7.8*z)+.36*Math.sin(x*26-z*4.9));
      shade.copy(palette[tone]).multiplyScalar(s);
      p.push(x,y,z);n.push(N.getX(i),N.getY(i),N.getZ(i));c.push(shade.r,shade.g,shade.b);uv.push(.20*z,.34*y);
    }
    g.dispose();
  }
  function patch(fn, rows, cols, tone){
    const P=[],I=[];
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++)P.push(...fn(i/rows,j/cols));
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;I.push(a,b,a+1,b,b+1,a+1);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);
    add(g,tone,.11);
  }
  function line(points,r,tone,segments=9,sides=5){
    const curve=new THREE.CatmullRomCurve3(points.map(v=>new THREE.Vector3(...v)));
    add(new THREE.TubeGeometry(curve,segments,r,sides),tone,.10);
  }
  function stud(point,scale,tone){
    const g=new THREE.IcosahedronGeometry(1,0);
    g.scale(...scale);g.translate(...point);add(g,tone,.08);
  }
  function barrel(center,radius,height,phase){
    const points=[[.04,-.5],[.52,-.49],[.92,-.36],[1,-.10],[.94,.23],[.72,.43],[.34,.50]]
      .map(([s,y])=>new THREE.Vector2(s*radius,y*height));
    const g=new THREE.LatheGeometry(points,9);
    g.rotateZ(phase);g.translate(...center);add(g,2,.23);
    // The fluted hemp sleeve has four explicit wrapping strands, one draw
    // with the straps and weathered iron, no transparent cloth/rope sheets.
    for(let k=0;k<4;k++){
      const theta0=k*Math.PI/2, pts=[];
      for(let i=0;i<=11;i++){
        const t=i/11,y=(t-.46)*height*.97, a=theta0+t*Math.PI*2.25;
        const rr=radius*(.56+.44*Math.sin(t*Math.PI)**.64);
        const X=rr*Math.cos(a),Y=y;
        pts.push([center[0]+X*Math.cos(phase)-Y*Math.sin(phase),center[1]+X*Math.sin(phase)+Y*Math.cos(phase),center[2]+rr*Math.sin(a)]);
      }
      line(pts,.023,3,13,4);
    }
  }
  function build(){
    const g=new THREE.BufferGeometry();
    for(const [name,values,size] of [['position',p,3],['normal',n,3],['color',c,3],['uv',uv,2]])
      g.setAttribute(name,new THREE.Float32BufferAttribute(values,size));
    g.computeBoundingSphere();return g;
  }
  return {add,patch,line,stud,barrel,build};
}

function sloopForms(ud){
  const {shape,zAt}=ud.layout, {Q,tB}=ud.art;
  const bowl=sloopBuilder([0x2f2b26,0x5a4733,0x66583b,0x4e6a66,0x726653,0x402c24]);
  const fix=sloopBuilder([0x263134,0x626363,0x65503a,0x8e7651,0x8a806b]);
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), mix=(a,b,t)=>a+(b-a)*t;
  const samples=(a,b,n,f)=>Array.from({length:n+1},(_,i)=>f(mix(a,b,i/n)));
  const hullX=(t,Y)=>{
    const top=shape.top(t),k=shape.keel(t), w=shape.halfW(t),d=top-Y;
    const u=clamp(Math.pow(Math.max(0,d)/Math.max(.01,top-k),1/1.1),0,1);
    const x=w*Math.pow(Math.sqrt(Math.max(0,1-u*u)),.42)*(1-.08*(1-u)**3);
    return d>=0?x:Math.max(.08,x+.06*d);
  };
  const side=(s,t,y,extra=0)=>[s*(hullX(t,y)+extra),y,zAt(t)];
  for (const s of [-1,1]){
    // Forged lower wale is a proper relief strip with a raised, burnished
    // centre and feathered ends, completely below production gun openings.
    for(const [t0,t1,d,H,m] of [[.035,.972,1.29,.35,0],[.07,.93,1.80,.21,5]]){
      const y=t=>shape.top(t)-d*(1-.11*Math.cos(Math.PI*(t-.1)));
      bowl.patch((u,v)=>{
        const t=mix(t0,t1,u), taper=Math.sin(Math.PI*u)**.56;
        return side(s,t,y(t)+(v-.5)*H*taper,.029+.146*taper*Math.sin(Math.PI*v)**.36);
      },30,4,m);
      const line=samples(t0,t1,19,t=>{
        const f=Math.sin(Math.PI*(t-t0)/(t1-t0))**.56;
        return side(s,t,y(t)+H*f*.32,.033+.134*f);
      });
      fix.line(line,.027,m===0?1:0,24,5);
      for(const t of [.16,.24,.33,.44,.56,.68,.79,.88]){
        const f=Math.sin(Math.PI*(t-t0)/(t1-t0))**.56;
        if(!Number.isFinite(f))continue;
        fix.stud(side(s,t,y(t),.034+.149*f),[.026,.034,.033],1);
      }
    }
    // Laminate scarf joints and matte desaturated sea-green stems echo a
    // working sloop rather than the carved gold gallery of the flagship.
    const bx=t=>shape.top(t)-.66+.17*Math.cos((t-.80)*Math.PI/.21);
    bowl.patch((u,v)=>{
      const t=mix(.793,.997,u), taper=Math.sin(Math.PI*u)**.66;
      return side(s,t,bx(t)+(v-.5)*.46*taper,.025+.185*taper*Math.sin(Math.PI*v));
    },19,4,3);
    const stem=samples(.801,.989,13,t=>{
      const f=(t-.801)/.188;
      return side(s,t,bx(t)+.155*Math.sin(Math.PI*f),.036+.15*Math.sin(Math.PI*f));
    });
    bowl.line(stem,.038,2,18,5);
    for(const t of [.85,.875,.9,.927]){
      const y=bx(t);
      for(const d of [-.091,.092])fix.stud(side(s,t,y+d,.147),[.03,.036,.032],0);
    }
    // Short sister timbers and weathered rivet straps flank the exterior
    // side between bow and transom; they don't cover gun lids or gangways.
    for(const t of [.07,.172,.751,.882]){
      const y=shape.top(t)-.67, run=t<.20 ? .37 : .31;
      bowl.patch((u,v)=>{
        const tt=t+(u-.5)*.026;
        return side(s,tt,y+(v-.5)*run,.036+.10*Math.sin(Math.PI*u)*Math.sin(Math.PI*v));
      },5,4,1);
      for(const dy of [-.07,.07])fix.stud(side(s,t,y+dy,.126),[.026,.032,.036],1);
    }
    // Two rope fenders over the hull, not loose island rocks, on either
    // side of the cannon row. Tops do not protrude onto the walk deck.
    for(const [t,r,h] of [[.192,.20,.65],[.746,.18,.55]]){
      const top=shape.top(t), y=top-.73;
      const pt=side(s,t,y,r*.71);
      fix.barrel(pt,r,h,s*.145);
      const rt=t+.004;
      const p2=side(s,rt,y+h*.43,.132),p3=side(s,rt,top+(t>.38?-.37:.15),.036);
      fix.line([p2,[mix(p2[0],p3[0],.48)+s*.036,mix(p2[1],p3[1],.48),p2[2]+.035],p3],.024,3,9,5);
    }

    // Quarterdeck repair scarfs and thin iron graving pieces, flat on the
    // actual Q plane; height is millimetres, not an obstacle.
    for(let i=0;i<3;i++){
      const a=.043+i*.017, b=Math.min(tB-.036,a+.091+(i===1?.028:0));
      if(b<=a)continue;
      bowl.patch((u,v)=>{
        const t=mix(a,b,u), y=Q+.009+i*.001;
        const x=(Math.max(.1,hullX(t,y)-.36)-i*.135+(v-.5)*.101);
        return [s*x,y,zAt(t)];
      },12,1,i===1?4:1);
      for(const tt of [a+.005,b-.006]){
        const y=Q+.013,x=Math.max(.1,hullX(tt,y)-.36)-i*.135;
        fix.stud([s*x,y,zAt(tt)],[.031,.006,.032],0);
      }
    }
  }
  return [bowl.build(),fix.build()];
}

const SLOOP_PIGMENT={
  hull: {code: 'vec3(0.65, 0.82, 0.88)', chalk:'vec3(0.16, 0.19, 0.18)', dredge:'.18'},
  upper:{code: 'vec3(0.61, 0.76, 0.80)', chalk:'vec3(0.15, 0.22, 0.23)', dredge:'.21'},
  deck: {code: 'vec3(0.66, 0.76, 0.79)', chalk:'vec3(0.31, 0.31, 0.27)', dredge:'.14'}
};
function sloopPatina(source,role){
  const m=source.clone(), grain=SLOOP_PIGMENT[role], old=source.onBeforeCompile;
  const key=source.customProgramCacheKey?.() || 'toon';
  m.onBeforeCompile=(s,r)=>{
    old?.call(m,s,r);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 sloopLocal;')
      .replace('#include <project_vertex>','sloopLocal = transformed;\n#include <project_vertex>');
    // Original authored albedo, UVs, normal maps and brand paint remain
    // legible. Pigment only affects exactly-tied timber materials.
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 sloopLocal;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 sl = sloopLocal;
        float wearSl = 0.60 + 0.40*sin(sl.z*1.27+sin(sl.y*2.5-sl.x*0.8));
        float saltSl = smoothstep(0.27,0.8,wearSl) * (0.74+0.26*sin(sl.z*8.3+sl.x*2.1));
        vec3 timberSl = diffuseColor.rgb * ${grain.code};
        float valueSl = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        vec3 limeSl = valueSl > .015 ? ${grain.chalk} * sqrt(valueSl) : vec3(0.0);
        diffuseColor.rgb = mix(timberSl, timberSl * .91 + limeSl, saltSl * ${grain.dredge});`);
  };
  m.customProgramCacheKey=()=>key+'|classic-sloop-'+role;
  return m;
}

function classicSloopArt(ship,lv,opts,skin){
  const ud=ship.userData, K=ud.kitMats, L=ud.layout;
  if(!WORKING_SLOOP || opts.quality==='low' || KIT.lo || skin?.id!=='classic' || lv.hull!==0 ||
     !ud.art || !K || !L?.shape || !L.zAt || !Number.isFinite(ud.art.Q))return;
  const key=[ud.len,ud.beam,ud.depth,L.stretch,ud.art.Q,ud.art.tB].join('|');
  let meshes=SLOOP_GEOMETRY.get(key);
  if(!meshes){meshes=sloopForms(ud);if(SLOOP_GEOMETRY.size<12)SLOOP_GEOMETRY.set(key,meshes);}
  // Clones are shared only inside this ship and disposed when it is removed.
  // This cannot color any Golden, enemy, upgraded hull, or remote stock kit.
  const mats=new Map();
  ship.traverse(o=>{
    const m=o.material;
    if(!o.isMesh||!m?.isMeshToonMaterial||!m.map||o.userData.waterMask)return;
    const role=m.map===K.hull?.map?'hull':m.map===K.upper?.map?'upper':m.map===K.deck?.map?'deck':null;
    if(!role)return;
    if(!mats.has(m))mats.set(m,sloopPatina(m,role));
    o.material=mats.get(m);
  });
  const mats2=[sloopWood ||= toon(0xffffff,null,{vertexColors:true,side:THREE.DoubleSide}),
    sloopHardware ||= toon(0xffffff,null,{vertexColors:true,side:THREE.DoubleSide})];
  const names=['classic-sloop-wales','classic-sloop-work-fittings'];
  meshes.forEach((g,i)=>{
    const m=new THREE.Mesh(g,mats2[i]);m.name=names[i];
    if(SLOOP_GEOMETRY.get(key)===meshes)m.userData.sharedGeo=true;
    if(i===0 && mats.size)m.userData.dispose=()=>{for(const v of mats.values())v.dispose();};
    ud.body.add(m);
  });
}

function buildCompiled(lv, opts, skin) {
  return finishBuild(buildCompiledSteps(lv, opts, skin));
}

// Resolve gun rows and physical dimensions identically for both levels of
// detail. The compact model must not bake skin textures, materials or crew.
function planHull(lv, opts, skin, look) {
  const storm=opts.storm?stormGunPlan(lv):null;
  const F=storm?fleetClass(lv.hull):opts.pvp?fleetFit(lv):{legacy:true,rank:lv.hull}, H=TRAITS.hull[F.rank], W=TRAITS.cannons[lv.cannons], S=fleetSailTrim(TRAITS.sails[lv.sails],F);
  const { quality, skin: _s, pvp: _pvp, ...bopts } = opts;
  const paidStats=storm?stormStats({levels:lv}):shipStats({levels:lv});
  if(opts.pvp&&!storm)pvpBoost(paidStats);
  const gunPitch=Math.atan(.5*AIM.G*(paidStats.range*.5/BROADSIDE.speed)/BROADSIDE.speed);
  const nG = storm?storm.total:gunCount(lv, opts.pvp); let nV = storm?storm.upper:F.legacy?nG+sideExtra(lv):Math.min(F.gunCap,nG); const fG = stretchFor(nG, H.len, 1.55, 1.06);
  const fOf = (n) => stretchFor(n + 0.3 * (n - nG), H.len, GUN_GAP, 1.06); // [v97] the waist grows with the gun row (modest at 4, ~2x at 12); [Raul] nV visual barrels a side, fG = the gameplay stretch (hit box)
  const captainDeck = { giltGuns: !!W.gold, fourth: !!S.fourthMast, lookoutGroups:!storm&&lv.hull===TRAITS.hull.length-1&&lv.cannons===TRAITS.cannons.length-1, upperRise: H.poop ? 1.3 * H.depth / 3.1 : 0 };
  const kitArt = skin?.shipOpts ? null : { ram: !!TRAITS.armor[lv.armor].ram };
  const makeOpts = stretch => ({ len: H.len, beam: H.beam, depth: H.depth, scheme: 'player',
    cannonsPerSide: nV, bigGun: F.legacy?(W.big||0):Math.min(W.big||0,F.bigCap), masts: 3, stretch,
    hitLen: H.len * (opts.pvp ? Math.min(1.1, fG) : 1), kitArt, captainDeck, sailTrim: S, ropeBoarding:!!opts.pvp, liveBroadsideGuns:nG, gunPitch, ...bopts, ...look, ...(!F.legacy?{fleetClass:F}:{} ) });
  // Fit the gun row against the hull profile before generating geometry. Keep
  // the original stretch trials, including retries with fewer decorative guns.
  const f0 = F.legacy?fOf(nV):F.stretch;
  function grow() {
    let f = f0, fit = shipRowFit(makeOpts(f));
    for (let k = 0; k < 3 && fit < .4; k++) {
      const next = shipRowFit(makeOpts(f * 1.05));
      if (next <= fit + .1) break;
      f *= 1.05;
      fit = next;
    }
    return { f, fit };
  }
  let row = grow();
  while (nV > nG && row.fit < .3) { nV--; row = grow(); }
  for (let k = 0, f = f0; k < 4 && row.fit < .3; k++) {
    f *= 1.06;
    row = { f, fit: shipRowFit(makeOpts(f)) };
  }
  return { H, S, nG, nV, hull: makeOpts(row.f) };
}

export function remoteHullSpec(levels, skin) {
  const lv = normLevels(levels);
  const { H, S, nG, nV, hull } = planHull(lv, { pvp: true }, skin, { boss: !!skin?.shipOpts });
  const s = shipWorldScale(lv, true), baseLen = H.len * s;
  return {
    levels: lv, baseLen, len: zMap(H.len, hull.stretch).L * s,
    hitLen: hull.hitLen * s, beam: H.beam * s, depth: H.depth * s,
    deckY: shipDeckHeight(hull), shipScale: baseLen / TRAITS.hull[0].len,
    fireGuns: nG, deckGuns: nV, sailTrim: S
  };
}

function* buildCompiledSteps(lv, opts, skin, work) {
  LO = opts.quality === 'low'; PV = !!opts.pvp; // [v95] PV: Battle Royale gun rows
  mats(skin);
  yield;
  const { H, S, nG, nV, hull } = planHull(lv, opts, skin, skinBuildOpts(skin) || {});
  yield;
  const ship = yield* buildShipSteps(hull, work);
  yield;
  const ud = ship.userData, A = anchors(ud, lv);
  const F=hull.fleetClass, R=F?fleetRangeTrim(TRAITS.range[lv.range],F):TRAITS.range[lv.range], main=A.masts[0];
  const top = R.watchtower ? A.mainTop + 0.4 + WATCH_H + 0.275 : railCY(A) + 0.25;
  const climb = lookoutRoute({ mast: main.z, floor: ud.walkInfo.deckY(main.z-1.02), top, tower: R.watchtower, scope: R.lookout, ...(F?{radiusOverride:F.radius,zoomFovs:F.fovs,glassScale:F.glass}:{}) });
  // Join the two routes at the doorway turning point. Sample actual
  // planking all the way to the first rung, including stretched hulls.
  const landing = ud.captainRoute.path.find(p => !p.x && p.z > ud.captainRoute.door.z);
  const start = climb.path[0], n = Math.ceil((start.z - landing.z) / 0.4);
  climb.approach = Array.from({length:n+1}, (_,i) => {
    const z = landing.z + (start.z - landing.z)*i/n;
    return {x:0,y:ud.walkInfo.deckY(z),z};
  });
  ud.lookoutRoute = climb;
  ud.layout.sailTop = S.top || 0;
  ud.layout.yardScale = S.w;
  ud.layout.flagPole.position.copy(climb.flag);
  // merge every trait's parts into one mesh per material (+ outlines), add the animated / functional extras
  const buckets = new Map(), extraMuzzles = [];
  ud.traitBoxes = {};
  for (const id of TRAIT_IDS) {
    yield;
    const tpl = partSet(id, A, lv, ship, skin);
    ud.traitBoxes[id] = tpl.box;
    for (const p of [...tpl.parts, ...tpl.outlines]) {
      const mat = p.slot ? M[p.slot] : p.mat;
      if (!buckets.has(mat)) buckets.set(mat, []);
      buckets.get(mat).push(p.geo);
    }
    for (const x of tpl.extras.children) {
      const c = x.clone(); c.traverse(o => { if (o.geometry) o.userData.sharedGeo = true; });
      ud.body.add(c);
      c.traverse(o => { if (o.userData.upgSail) ud.sails.push(o); if (o.userData.upgMuzzle) extraMuzzles.push(o); });
    }
  }
  yield;
  const traits = new THREE.Group(); traits.name = 'upg-traits';
  for (const [mat, list] of buckets) {
    const geo = list.length === 1 ? list[0].clone() : mergeGeometries(list, false);
    if (!geo) continue; geo.userData.tagRanges = mergedTags(list);   // [Raul shop2 fixes] e.g. the max-HULL crown + wings on the skull figure ('fig')
    const mesh = new THREE.Mesh(geo, mat);
    if (mat.side === THREE.BackSide && mat.isMeshBasicMaterial) { mesh.userData.outline = true; mesh.renderOrder = 0; }
    else mesh.castShadow = mesh.receiveShadow = !!opts.shadows && !mat.isMeshBasicMaterial;
    traits.add(mesh);
    yield;
  }
  ud.body.add(traits); ud.traitsMesh = traits;
  if (extraMuzzles.some(m => m.userData.order < 100)) { ud.muzzles.port = []; ud.muzzles.star = []; } // [v95] big deck guns: their own tip markers replace buildShip's
  extraMuzzles.sort((a, b) => a.userData.order - b.userData.order).forEach(m => ud.muzzles[m.userData.upgMuzzle].push(m));
  ud.deckGuns = F ? ud.gunSlots.filter(g=>g.sx>0).length : nV; ud.fireGuns = nG; ud.stormFleet=!!opts.storm; // [Raul] the first nV muzzles a side are the deck row (stern -> bow); a volley fires nG of them spread along it
  yield;
  // The lookout patrols the starboard side, leaving the ladder and
  // the port-side spyglass clear. Keep the unupgraded bonus-free nest.
  if (R.lookout || ud.art) {
    const at = { x: -0.85, y: top, z: main.z + 0.88 };
    addLookout(ship, ud.body, { mergedCrew: !!opts.mergedCrew, at, r: 0.29, size: R.watchtower ? 1.1 : 0.95 });
    ud.anchors?.push({ role: 'lookout', index: 0, pos: new THREE.Vector3(at.x,at.y,at.z), facing: 0, radius: 0.29, platformR: climb.radius });
  }
  if (ud.art && TRAIT_IDS.some(id => lv[id] && lv[id] >= TRAITS[id].length - 1)) { // [Timothy v2] any upgrade at MAX: gold-edged crimson swallowtail streamer over the flag
    const fp = ud.layout.flagPole, fw = fp.userData.fw || 6, fh = fp.userData.fh || 4, L0 = fw * 1.5, H0 = Math.max(0.45, fh * 0.16), n = 16;
    const mk = (grow) => { const pos = [], idx = [];
      for (let i = 0; i <= n; i++) { const u = i / n, z = -u * L0, h = (H0 + grow) * (1 - u * 0.5), dy = Math.sin(u * 5.5) * 0.18 * u, x = Math.sin(u * 4 + 1) * 0.12 * u;
        pos.push(x, dy + h / 2, z, x, dy, -Math.min(u, 0.8) * L0, x, dy - h / 2, z); } // middle row stops short: swallowtail notch
      for (let i = 0; i < n; i++) { const a = i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    const red = _streamMats[0] || (_streamMats[0] = toon(0xb3121b, null, { side: THREE.DoubleSide })), gold = _streamMats[1] || (_streamMats[1] = toon(0xffcd77, null, { side: THREE.DoubleSide }));
    const st = new THREE.Group(); st.name = 'max-streamer'; st.position.set(0, fh + 0.72, 0);
    const back = new THREE.Mesh(mk(0.18), gold), front = new THREE.Mesh(mk(0), red); front.position.x = 0.03; back.position.z = 0.06; back.scale.set(1, 1, 1.04);
    if (LO) st.add(front); else st.add(back, front); fp.add(st); ud.maxStreamer = st;
  }
  yield;
  const crewReserve = [-0.51, 0.51, A.zB, A.masts[0].z - 0.4];
  const deckObstaclesForCrew = deckObstacles(A, lv, ship, crewReserve);
  const mastFoot = ud.walkInfo?.fourthMastFoot;
  const mastCrewBox=mastFoot?[-mastFoot.r,mastFoot.r,mastFoot.z-mastFoot.r,mastFoot.z+mastFoot.r]:null;
  if(mastCrewBox)deckObstaclesForCrew.push(mastCrewBox);
  // The player uses the actual parts, not the aisle reserved to keep crew out.
  ud.playerDeckProps = deckObstaclesForCrew.filter(q => q !== crewReserve&&q!==mastCrewBox);
  placeCrew(ship, deckObstaclesForCrew); // gunners avoid deck parts and the reserved passage
  dressCrew(ud.body, skin?.crewOutfit || skin?.id || 'classic'); // [v85] crew + lookout wear the skin's colours (recolours this ship's crew buffer only)
  // Keep the glass and interior timber out of all exterior material
  // passes. This also avoids filling skin caches with per-cabin copies.
  yield;
  const quarters = ud.body.getObjectByName('captain-quarters');
  if (quarters) quarters.removeFromParent();
  try {
    const fx = skinMaterialFx(skin);
    if (fx) ship.traverse(o => { if ((o.isMesh || o.isLineSegments) && !o.userData.waterMask && !o.userData.crewMesh) o.material = fx(o.material); });
    ud.skinId = skin?.id || 'classic';
    classicSloopArt(ship, lv, opts, skin);
    yield;
    if (opts.pvp || skin?.wavesLooks) runPartsOverride(ship, skin, { quality: opts.quality, levels: lv });
    dressHelm(ud.body,skin);
    yield;
    bindShipMotion(ship);
    finishShip(ship, LO);
  } finally {
    // Some prestige skins reparent the entire deck to a scaled rig.
    if (quarters) (ud.body.getObjectByName('pvpLift') || ud.body).add(quarters);
  }
  // whole-ship scale from the overall upgrade count; hitbox / wake / camera read these
  const s = shipWorldScale(lv, !!opts.pvp);
  ship.scale.setScalar(s);
  ud.len *= s; ud.hitLen *= s; ud.baseLen *= s; ud.beam *= s; ud.depth *= s; ud.shipScale = (H.len * s) / TRAITS.hull[0].len;
  const rig = (ud.layout.flagPole.position.y + 2.5 + (ud.flag?.geometry?.parameters?.height || 4)) * s; // flag top
  if (!BASE_RIG && TRAIT_IDS.every(id => !lv[id])) BASE_RIG = rig;
  ud.rigTop = rig; ud.frameK = Math.max(1, rig / (BASE_RIG || rig)); // camera framing factor (fits the tallest mast)
  ud.levels = lv; ud.hullName = H.name; ud.fleetClass=fleetClassIndex(lv.hull); ud.skinId = skin.id; ud.key = shipKey(lv, skin, opts.quality, opts.shadows, opts.pvp, opts.ownerGunDeck, opts.storm);
  return ship;
}

// Build (or take a pre-built) player ship for `levels` ({ hull: 0..3, ... }). `opts` = buildShip extras
// (sail map, flag, light, shadows) + quality ('low' | 'high') + optional skin (defaults to the equipped skin).
export function compileShip(levels = {}, opts = {}) {
  lastOpts = opts;
  const lv = normLevels(levels), skin = opts.skin || equippedSkin();
  const key = shipKey(lv, skin, opts.quality, opts.shadows, opts.pvp, opts.ownerGunDeck, opts.storm);
  if (_ready.has(key)) { const ship = _ready.get(key); _ready.delete(key); return ship; }
  _queue = _queue.filter(q => q.key !== key);
  const t0 = performance.now(), ship = buildCompiled(lv, opts, skin);
  compileShip.lastBuildMs = performance.now() - t0;
  return ship;
}

// The player can change direction midway through a build. Retain only its
// detached, partially assembled mesh so the caller can clean it up on cancel.
export function skinBuildKey(levels, opts) {
  return shipKey(normLevels(levels), opts.skin, opts.quality, opts.shadows, opts.pvp, opts.ownerGunDeck, opts.storm);
}
export function* compileSkinSteps(levels, opts, work) {
  const lv = normLevels(levels), skin = opts.skin;
  const key = shipKey(lv, skin, opts.quality, opts.shadows, opts.pvp, opts.ownerGunDeck, opts.storm);
  _queue = _queue.filter(q => q.key !== key);
  if (_ready.has(key)) {
    work.mesh = _ready.get(key);
    _ready.delete(key);
  } else {
    yield* isolatedSteps(lv, opts, skin, work);
  }
  lastOpts = opts;
  return work.mesh;
}

// A peer must never consume a local upgrade preview or change lastOpts.
export function* compileRemoteSteps(levels, opts, work) {
  return yield* isolatedSteps(normLevels(levels), opts, opts.skin, work);
}
function* isolatedSteps(lv, opts, skin, work) {
  const steps = buildCompiledSteps(lv, opts, skin, work);
  // A preview, upgrade or remote spawn may run between steps. Isolate
  // this compiler's palette and quality from all synchronous callers.
  let lo, pv, palette;
  try {
    while (true) {
      const oldLo = LO, oldPv = PV, oldM = M;
      let step;
      try {
        LO = lo; PV = pv; M = palette;
        step = steps.next();
        lo = LO; pv = PV; palette = M;
      } finally {
        LO = oldLo; PV = oldPv; M = oldM;
      }
      if (step.done) { work.mesh = step.value; return step.value; }
      yield;
    }
  } finally { steps.return(); }
}

// [Raul] skin previews: build a ship for an offscreen preview without touching the game's pre-build queue / options
export function compilePreview(levels = {}, opts = {}) { return buildCompiled(normLevels(levels), opts, opts.skin || equippedSkin()); }

// ---------- pre-build + shader warm-up (makes purchase swaps instant) ----------
let R = null; // { renderer, scene, camera, canWork }
const _ready = new Map(); let _queue = [], _pump = 0;
const PREBUILD_N = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 2 : 4; // phones: the 2 cheapest affordable next buys
const MAX_READY = PREBUILD_N;
// Three r165 polls the material state during compileAsync. An evicted
// upgrade must remain valid until that poll ends even when the menu closes.
const warming = new WeakMap();
function discardPrebuilt(ship) {
  const pending = warming.get(ship);
  if (pending) pending.then(() => disposeShip(ship));
  else disposeShip(ship);
}
export function setRenderContext(ctx) { R = ctx; if (ctx?.warmOnSet !== false) warmUp(); }
function warm(obj) {
  if (!R?.renderer) return;
  const pending = compileShipForScene(R.renderer, obj, R.camera, R.scene, SKIN_PREWARM).catch(() => {});
  warming.set(obj, pending);
  pending.then(() => warming.delete(obj));
}
// compile shader programs for every material the trait parts / purchase effect can use (once per skin + quality)
const _warmed = new Set();
export function warmUp(skin = equippedSkin()) {
  if (!R?.renderer) return;
  const q = lastOpts.quality === 'low';
  const key = skin.id + q; if (_warmed.has(key)) return; _warmed.add(key);
  LO = q; mats(skin);
  const g = new THREE.Group(), tiny = new THREE.BoxGeometry(0.01, 0.01, 0.01), fx = skinMaterialFx(skin);
  for (const k of Object.keys(M)) { const m = M[k]; if (m?.isMaterial) { const mesh = new THREE.Mesh(tiny, fx ? fx(m) : m); mesh.castShadow = true; g.add(mesh); } }
  g.add(outlineFor(new THREE.Mesh(tiny, M.oak), 0.05));
  g.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3)), sparkMat()));
  g.add(new THREE.Mesh(tiny, flashMat()));
  g.position.set(0, -500, 0);
  warm(g);
}
// queue the ships one purchase away from `levels` (cheapest next tier first); built only while not in active play
export function prebuildNext(levels = {}, { gold = Infinity } = {}) {
  const lv = normLevels(levels), skin = lastOpts.skin || equippedSkin();
  const cands = UPGRADES.filter(u => lv[u.id] < u.tiers.length && TRAITS[u.id] && (!lastOpts.storm || u.id!=='cannons' || stormCannonAllowed(lv.hull,lv.cannons+1)))
    .map(u => ({ id: u.id, cost: u.tiers[lv[u.id]].cost }))
    .sort((a, b) => (b.cost <= gold) - (a.cost <= gold) || a.cost - b.cost); // affordable first, then cheapest
  _queue = []; // older candidates are one purchase stale now
  const want = new Set();
  for (const c of cands.slice(0, PREBUILD_N)) { // [shop-exit-crash] BANKSY "lags really hard when buy an upgrade": every buy pre-built a ship for EVERY next upgrade (~7 full builds on the main thread); now the likeliest few
    const nl = { ...lv, [c.id]: lv[c.id] + 1 }, key = shipKey(nl, skin, lastOpts.quality, lastOpts.shadows, lastOpts.pvp, lastOpts.ownerGunDeck, lastOpts.storm);
    want.add(key);
    if (!_ready.has(key)) _queue.push({ key, lv: nl, skin, opts: lastOpts });
  }
  for (const [k, sh] of [..._ready]) if (!want.has(k)) { _ready.delete(k); discardPrebuilt(sh); } // free stale pre-builds
  pump();
}
// Explicit preview tooling can still warm a single choice. Normal browsing
// uses the baked cards and never queues a catalog of playable ships.
const SKIN_PREWARM = !(typeof location !== 'undefined' && /[?&]skinwarm=0(&|$)/.test(location.search));
export function prebuildSkin(levels, opts, skin) {
  if (!SKIN_PREWARM || !skin) return false; const lv = normLevels(levels), key = shipKey(lv, skin, opts.quality, opts.shadows, opts.pvp, opts.ownerGunDeck, opts.storm);
  if (_ready.has(key) || _queue.some(q => q.key === key)) return true;
  _queue = _queue.filter(q => !q.force);
  _queue.unshift({ key, lv, skin, opts, force: true }); pump(); return true;
}
export function dropPrebuilt() { for (const s of _ready.values()) discardPrebuilt(s); _ready.clear(); _queue = []; }
function pump() {
  if (_pump || !_queue.length) return;
  const idle = window.requestIdleCallback || ((f) => setTimeout(() => f({ timeRemaining: () => 8 }), 60));
  _pump = idle(() => {
    _pump = 0;
    if (!_queue.length) return;
    if (R?.canWork && !R.canWork() && !_queue[0]?.force) { setTimeout(pump, 400); return; } // never during active sailing (a skin the picker asked for: yes, it is a menu)
    const job = _queue.shift();
    if (job && !_ready.has(job.key)) {
      const ship = buildCompiled(job.lv, job.opts, job.skin);
      warm(ship);
      _ready.set(job.key, ship);
      while (_ready.size > MAX_READY) { const [k, s] = _ready.entries().next().value; _ready.delete(k); discardPrebuilt(s); }
    }
    pump();
  }, { timeout: 300 });
}
// ---------- purchase moment: pop, gold sparkle + flash, floating label (all < 1 s, never blocks input) ----------
let _spark = null, _sparkMat = null, _flashMat = null;
function sparkTex() {
  if (_spark) return _spark;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,205,119,0.95)'); r.addColorStop(1, 'rgba(255,205,119,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255,240,200,0.9)'; g.fillRect(30, 4, 4, 56); g.fillRect(4, 30, 56, 4);
  _spark = new THREE.CanvasTexture(c); return _spark;
}
function sparkMat() { return _sparkMat || (_sparkMat = new THREE.PointsMaterial({ map: sparkTex(), size: 1.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); }
function flashMat() { return _flashMat || (_flashMat = new THREE.MeshBasicMaterial({ color: 0xffcd77, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending })); }
const anims = new Set(); let raf = 0;
function tick() {
  const now = performance.now();
  for (const a of anims) if (a(now) === false) anims.delete(a);
  raf = anims.size ? requestAnimationFrame(tick) : 0;
}
function run(fn) { anims.add(fn); if (!raf) raf = requestAnimationFrame(tick); }
const easePop = (u) => (u < 0.45 ? 0.35 + (1.22 - 0.35) * (u / 0.45) : 1.22 - 0.22 * Math.sin(((u - 0.45) / 0.55) * Math.PI / 2));
// lowest on-screen point of the HUD (score bar / captain card / icon row) so labels never cover it
function hudBottom() {
  let b = 0;
  for (const id of ['hud-top', 'hud-tl', 'hud-tr']) { const el = document.getElementById(id); if (el && el.offsetParent !== null) { const r = el.getBoundingClientRect(); if (r.height && r.top < innerHeight * 0.4) b = Math.max(b, Math.min(r.bottom, id === 'hud-tr' ? r.top + 52 : r.bottom)); } }
  return b;
}

// dev/capture hook: celebrateUpgrade.timeScale = 6 slows the effect down for screenshots (default 1)
let _cut = null; // cleanup for the effect still running (rapid buys: the newest one wins, nothing stacks)
export function celebrateUpgrade(ship, id, { camera = null, label = '', legendary = false } = {}) {
  if (!ship?.parent) return;
  _cut?.();
  const ud = ship.userData, scene = ship.parent, t0 = performance.now(), TS = celebrateUpgrade.timeScale || 1, DUR = 850 * TS;
  // where the new parts are (trait bounding box in body space → world); whole ship for hull / skins
  const lb = (id && ud.traitBoxes?.[id] && !ud.traitBoxes[id].isEmpty() && id !== 'hull') ? ud.traitBoxes[id] : new THREE.Box3().setFromObject(ud.body).applyMatrix4(ud.body.matrixWorld.clone().invert());
  const box3 = lb.clone().applyMatrix4(ud.body.matrixWorld);
  const cW = box3.getCenter(new THREE.Vector3()), size = box3.getSize(new THREE.Vector3());
  // 1) quick scale pop of the ship (parts are merged into one mesh per material, so the whole build bounces)
  const body = ud.body;
  run((now) => {
    const u = Math.min(1, (now - t0) / (520 * TS)), s = 1 + (easePop(u) - 1) * (id === 'hull' || id === 'skin' ? 1 : 0.35);
    body.scale.setScalar(s);
    if (u >= 1) { body.scale.setScalar(1); return false; }
  });
  // 2) gold sparkle burst + flash
  const N = LO ? 40 : 70, pos = new Float32Array(N * 3), vel = [];
  for (let i = 0; i < N; i++) {
    pos[i * 3] = cW.x + (Math.random() - 0.5) * size.x; pos[i * 3 + 1] = cW.y + (Math.random() - 0.5) * size.y; pos[i * 3 + 2] = cW.z + (Math.random() - 0.5) * size.z;
    vel.push(new THREE.Vector3((Math.random() - 0.5) * 9, 4 + Math.random() * 9, (Math.random() - 0.5) * 9));
  }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = sparkMat().clone(); pm.size = 1.5 * (ud.shipScale || 1);
  pm.color.set(legendary ? 0xffe6a8 : 0xffcd77).multiplyScalar(1.5);
  const pts = new THREE.Points(pg, pm); pts.frustumCulled = false; scene.add(pts);
  const fm = flashMat().clone();
  const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), fm); flash.position.copy(cW); scene.add(flash);
  const Rr = Math.max(size.x, size.y, size.z) * 0.55;
  let last = t0, dead = false;
  const cleanup = () => { if (dead) return; dead = true; scene.remove(pts, flash); pg.dispose(); pm.dispose(); flash.geometry.dispose(); fm.dispose(); body.scale.setScalar(1); };
  _cut = cleanup;
  run((now) => {
    if (dead) return false;
    const u = Math.min(1, (now - t0) / DUR), dt = Math.min(0.05, (now - last) / 1000) / TS; last = now;
    for (let i = 0; i < N; i++) { const v = vel[i]; v.y -= 14 * dt; pos[i * 3] += v.x * dt; pos[i * 3 + 1] += v.y * dt; pos[i * 3 + 2] += v.z * dt; }
    pg.attributes.position.needsUpdate = true;
    pm.opacity = 1 - u * u;
    flash.scale.setScalar(Rr * (0.3 + 0.7 * Math.min(1, u * 3))); fm.opacity = 0.2 * Math.max(0, 1 - u * 2.6);
    if (u >= 1) { cleanup(); if (_cut === cleanup) _cut = null; return false; }
  });
  // 3) floating "+UPGRADE" text anchored to the new parts, clamped below the HUD and inside the safe area
  if (label) {
    const el = document.createElement('div'); el.className = 'upg-float' + (legendary ? ' legendary' : ''); el.textContent = label.replace(' · LEGENDARY', '');
    if (legendary) { const sm = document.createElement('small'); sm.textContent = 'LEGENDARY'; el.appendChild(sm); }
    const top = new THREE.Vector3(cW.x, box3.max.y, cW.z);
    document.querySelectorAll('.upg-float').forEach(e => e.remove()); // rapid buys: newest label wins
    el.style.animationDuration = `${0.95 * TS}s`; document.body.appendChild(el);
    const W = innerWidth, Hh = innerHeight, hb = hudBottom(), lh = el.offsetHeight || 50, lw = el.offsetWidth || 200;
    let x = W / 2, y = Hh * 0.4;
    if (camera) { const v = top.clone().project(camera); x = (v.x * 0.5 + 0.5) * W; y = (-v.y * 0.5 + 0.5) * Hh; }
    // the label floats up ~1.4 of its height, so keep its whole path below the HUD and above the bottom controls
    x = Math.min(W - lw / 2 - 12, Math.max(lw / 2 + 12, x));
    y = Math.min(Hh * 0.62, Math.max(hb + lh * 2.2 + 12, y));
    el.style.left = `${x}px`; el.style.top = `${y}px`;
    setTimeout(() => el.remove(), 1000 * TS);
  }
}
