// [Timothy] PvP tier looks for the NON-specialty kill-tier skins. PUMPFUN PIRATES PvP.
// Upgrades the palette skins into proper unlocks with richer materials, trim and sail details and a few small
// add-on parts, each a step fancier than the one before and all well below FLAMING (2500) / DIAMOND (5000):
//   blood     CRIMSON SAILS   (10)   red lacquer sheen, glowing crimson hem, gold rubbing strakes
//   seagreen  SEA GREEN       (25)   sea-glint lacquer, stitched glowing hems + pinstripes, verdigris strake, glowing brass portholes
//   midnight  BLACK PEARL     (50)   black lacquer with a cold silver rim, pearl-sheen sails, twin silver strakes, iridescent pearl figurehead
//   coral     CORAL REEF      (150) coral growth + shells on the hull, pulsing bioluminescent spots, rippling caustic sails, glowing wake
//   storm     STORM RIDER     (300) storm-plate strakes, lightning veins on the sails, ship-wide lightning flashes, lightning rods + crackling arcs, spray wake
//   admiral   ADMIRAL WHITE   (2000) gold gleam sweeping the hull, gold-embroidered sails, three gold strakes, gilded figurehead,
//                                    masthead crowns, gilt transom frieze, streaming pennants, gold sparkle wake
// Tiers (kills) are NOT set here: they stay in config.js PVP_SKIN_TIERS. Golden / Ghost / Kraken are not touched.
//
// Uses the parts-override API in ./partsOverride.js (materialFx + partsOverride), attached at load by applyTierLooks().
// Hitbox untouched (runPartsOverride snapshots + restores it; nothing here writes len / beam / depth). Add-ons sit on
// the hull surface inside the beam, never on muzzles / flag pole / sails.
// Phone cost: no textures, no post-processing, shared shader programs (per-ship wake values are pushed into the shared
// material in onBeforeRender with uniformsNeedUpdate). Add-on geometry is merged per skin + hull size and cached
// (userData.sharedGeo, so disposeShip() never frees a shared buffer). Draw calls per ship: +1..+3 (blood/seagreen/
// midnight), +2..+5 (coral/storm/admiral, high).
// LOW quality: shader looks stay, no particles (no wakes, no arcs), no pennants.
// Animation runs on the shared wind.uTime clock; speed-driven wakes read each ship's own speed: see tierTick().
//
import { shellX } from '../../../js/hullDetails.js';
import * as THREE from 'three';
import { wind, inheritFlatShipMaterial } from '../../../js/ships.js';
import { toon, outlineFor, outlineMat } from '../../../js/toon.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TIER_IDS = ['blood', 'seagreen', 'midnight', 'coral', 'storm', 'admiral'];

// ---------- storm seed: deterministic per ship ----------
// Lightning (flash timing, vein layout, arc flicker) = f(wind.uTime, hash(stable ship id)), so every client that sees a
// given ship computes the same pattern for it. Id field, first one present wins:
//   mesh.userData.netId   (set by tierTick(mesh, { speed, id }) or by the PvP code: remote = p.id / s.net.id, local = myId)
//   mesh.userData.playerId | pvpId | ownerId   (accepted aliases)
// No stable id in userData -> seed 0: still deterministic and identical on every client, just shared by all id-less ships.
// (No per-ship id exists in mesh.userData in this repo today; Emerly's pvp.js keeps it on the ship object as s.net.id.)
const STORM_SEED = { value: 0 }; // one uniform object shared by every storm material; set per draw from the ship's id
export function shipSeed(ud) {
  const id = ud?.netId ?? ud?.playerId ?? ud?.pvpId ?? ud?.ownerId;
  if (id === undefined || id === null || id === '') return 0;
  if (ud.tlSeedFor === id) return ud.tlSeed;
  let h = 2166136261; const str = String(id); for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } // FNV-1a
  ud.tlSeedFor = id; ud.tlSeed = ((h >>> 0) % 10007) / 10007; return ud.tlSeed;
}
function seedOnDraw(ship, o) { // push this ship's seed before each draw of a storm material (shared materials, so flag the upload)
  const prev = o.onBeforeRender;
  o.onBeforeRender = function (r, sc, cam, geo, m, grp) { prev?.call(this, r, sc, cam, geo, m, grp); STORM_SEED.value = shipSeed(ship.userData); if (m) m.uniformsNeedUpdate = true; };
}

// ---------- shader kit ----------
const KIT = `float tlHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
// Keep thin metalwork and lightning from sparkling at a distance.
float tlLine(float d, float w){
  float a = max(0.001, 0.65 * fwidth(d));
  return (1.0 - smoothstep(max(w - a, 0.0), w + a, abs(d))) * min(1.0, w / a);
}
// Piecewise-linear displacement keeps corners on the lightning leader.
float tlJag(float y, float seed){
  vec3 p = vec3(floor(y), seed, 1.27);
  return mix(tlHash(p), tlHash(p + vec3(1.0, 0.0, 0.0)), fract(y)) - 0.5;
}
float tlFlash(float T, float S){ float t = T * 3.0 + S * 7.0, s = floor(t); return step(0.9, tlHash(vec3(s, 1.7 + S * 13.0, 3.1))) * pow(1.0 - fract(t), 2.0); }`;
const VERT_HEAD = '#include <common>\nvarying vec3 vTlP; varying vec2 vTlUv;';
const VERT_BODY = '#include <begin_vertex>\nvTlP = position; vTlUv = uv;';
const FRAG_HEAD = `#include <common>\nvarying vec3 vTlP; varying vec2 vTlUv; uniform float uTlT; uniform float uTlSeed; uniform vec2 uShipMotion;\n${KIT}`;
const PRE = `#include <emissivemap_fragment>
{ vec3 Nv = normalize(normal); vec3 Vv = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition);
  float fres = pow(1.0 - clamp(dot(Nv, Vv), 0.0, 1.0), 2.5), T = uTlT; vec2 U = vTlUv; vec3 P = vTlP;
  float drive = uShipMotion.x, turn = uShipMotion.y;
`;
function addLook(n, base, body, key) {
  n.userData.shipMotion = true;
  const prev = base.onBeforeCompile, prevKey = base.customProgramCacheKey?.() || 'toon';
  n.onBeforeCompile = (s, r) => {
    prev?.call(n, s, r);
    s.uniforms.uTlT = wind.uTime; s.uniforms.uTlSeed = STORM_SEED;
    s.vertexShader = s.vertexShader.replace('#include <common>', VERT_HEAD).replace('#include <begin_vertex>', VERT_BODY);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG_HEAD).replace('#include <emissivemap_fragment>', PRE + body + '\n}');
  };
  n.customProgramCacheKey = () => prevKey + '|tl-' + key;
  return n;
}

// ---------- per-skin material looks (hull = every non-sail toon material, sail = sail cloth) ----------
const LOOK = {
  blood: { outline: 0x2a0606, hullK: 0.9, emissive: 0x140202, glow: 0xff5a2a,
    hull: `float luster = smoothstep(0.83, 1.0, sin(P.z * 0.48 + P.y * 1.1 + T * 1.4 + turn * P.x * 0.28));
      totalEmissiveRadiance += vec3(0.8, 0.055, 0.028) * fres * 0.48
        + vec3(1.0, 0.22, 0.055) * luster * (0.06 + 0.07 * drive + 0.24 * fres);`,
    sail: `float fold = sin(U.x * 17.0 + U.y * 3.0 + turn + 0.7 * sin(T * 2.0 + U.y * 8.0));
      float scallop = U.y - 0.075 - 0.075 * abs(2.0 * U.x - 1.0);
      float glint = smoothstep(0.55, 1.0, cos(6.28 * U.x - T * 2.2 + turn));
      diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(0.0, 0.33, U.y));
      totalEmissiveRadiance += vec3(0.95, 0.038, 0.014) * (fres * 0.17
        + (1.0 - smoothstep(0.0, 0.17, U.y)) * (0.36 + 0.12 * fold + drive * 0.2))
        + vec3(1.0, 0.42, 0.095) * tlLine(scallop, 0.009) * (0.32 + 0.53 * glint);` },
  seagreen: { outline: 0x06281a, hullK: 0.92, emissive: 0x021208, glow: 0x5cff9a,
    hull: `float wave = P.z * 0.84 + T * 1.6 + P.x * turn * 0.27;
      float glint = smoothstep(0.88, 1.0, sin(wave + P.y * 3.4 + 0.65 * sin(P.y * 4.0 - T)));
      totalEmissiveRadiance += vec3(0.13, 0.8, 0.42) * fres * 0.4
        + vec3(0.28, 0.96, 0.72) * glint * (0.1 + 0.23 * drive) * (0.6 + 0.4 * sin(wave));`,
    sail: `float crest = 0.109 + (0.024 + drive * 0.028) * sin(U.x * 12.0 - T * 2.0 + turn)
        + 0.015 * sin(U.x * 19.0 + T * 1.3);
      float foam = U.y - crest;
      float pin = tlLine(fract(U.x * 8.0) - 0.5, 0.04);
      float light = smoothstep(0.44, 1.0, sin(U.y * 8.0 - T * 2.1 + turn * U.x * 2.0));
      totalEmissiveRadiance += vec3(0.13, 0.9, 0.48) * (pin * (0.09 + light * 0.19)
        + 0.42 * (1.0 - smoothstep(-0.13, 0.01, foam)) + smoothstep(0.94, 1.0, U.y) * 0.31)
        + vec3(0.58, 1.0, 0.84) * tlLine(foam, 0.011) * (0.35 + drive * 0.3);` },
  midnight: { outline: 0x0a1424, hullK: 0.7, emissive: 0x020408, glow: 0x8fd4ff,
    hull: `float sheen = 0.5 + 0.5 * sin(6.0 * fres + 0.42 * P.z + 0.65 * T + turn * P.x * 0.3);
      vec3 nacre = mix(vec3(0.44, 0.3, 0.95), vec3(0.29, 0.82, 1.0), sheen);
      totalEmissiveRadiance += nacre * (fres * 0.42 + sheen * sheen * (0.028 + drive * 0.04));`,
    sail: `float ripple = sin(U.y * 8.0 - T * 1.4 + turn * (U.x - 0.5) * 3.0);
      float band = 0.5 + 0.5 * cos(7.2 * fres + U.x * 4.0 + 0.62 * ripple - T * 0.74);
      vec3 silk = mix(vec3(0.46, 0.29, 0.88), vec3(0.18, 0.68, 1.0), band);
      float crescent = U.y - 0.064 - 0.63 * (U.x - 0.5) * (U.x - 0.5);
      totalEmissiveRadiance += silk * (fres * 0.32 + band * band * (0.06 + 0.065 * drive))
        + vec3(0.68, 0.84, 1.0) * (tlLine(crescent, 0.016 + 0.008 * ripple) * (0.33 + 0.5 * band)
        + 0.28 * (1.0 - smoothstep(0.012, 0.064, U.y)));` },
  coral: { outline: 0x0c2a26, hullK: 1.0, emissive: 0x081a16, glow: 0xffb08a,
    hull: `vec3 cell = P * 1.45;
      float h = tlHash(floor(cell));
      float r = length(fract(cell) - 0.5);
      float pulse = 0.5 + 0.5 * sin(T * 2.3 + P.z * 0.9 + h * 3.5 + turn * P.x * 0.25);
      float spot = (1.0 - smoothstep(0.04, 0.3, r)) * step(0.68, h);
      totalEmissiveRadiance += vec3(0.15, 1.0, 0.78) * spot * (0.2 + pulse + drive * 0.55)
        + vec3(1.0, 0.4, 0.29) * fres * (0.18 + 0.13 * pulse);`,
    sail: `vec2 water = U * vec2(20.0, 13.0) + vec2(turn * U.y * 2.4, -T * 0.84);
      vec2 lens = sin(water + 1.7 * sin(water.yx * 0.63 + vec2(T * 1.42, -T * 0.79)));
      float caustic = 1.0 - smoothstep(0.0, 0.45, abs(lens.x + lens.y));
      float foot = 1.0 - smoothstep(0.0, 0.38, U.y);
      totalEmissiveRadiance += mix(vec3(1.0, 0.45, 0.31), vec3(0.15, 1.0, 0.82), foot)
        * (caustic * caustic * (0.14 + 0.26 * foot + 0.12 * drive) + 0.42 * foot * foot);` },
  storm: { outline: 0x0c1622, hullK: 0.95, emissive: 0x04080c, glow: 0xbfe8ff, artK: 0.12, artSail: 0x5b82b4, artGlow: 0x2f8fe0,
    hull: `float fl = tlFlash(T, uTlSeed);
      float charge = smoothstep(0.8, 1.0, cos(P.z + P.y * 2.1 + T * 2.8 + uTlSeed * 6.28 + turn));
      totalEmissiveRadiance += vec3(0.53, 0.8, 1.0) * (fres * 0.36 + fl * 0.29)
        + vec3(0.12, 0.54, 1.0) * charge * (0.08 + drive * 0.16 + fl * 0.63);`,
    sail: `float fl = tlFlash(T, uTlSeed);
      float field = smoothstep(0.215,0.38,length((U-0.5)*vec2(1.58,1.0)));
      // Lift the pale thread without greying the dark ground.
      diffuseColor.rgb *= mix(vec3(2.08,1.42,1.13),vec3(1.),field);
      float y = 1.0 - U.y;
      float seed = 1.7 + uTlSeed * 19.0;
      float bend = 0.14 * tlJag(y * 7.0, seed) + 0.046 * tlJag(y * 23.0, seed + 1.0);
      float path = abs(U.x - 0.5 - turn * 0.065 * y) - 0.38 + 0.13 * y + bend;
      float fork = path - (y - 0.44) * 0.55;
      float leader = field*(tlLine(path, 0.009) + 0.7 * tlLine(fork, 0.006) * smoothstep(0.44, 0.49, y));
      float run = smoothstep(0.42, 1.0, cos(6.28 * y - T * 4.3 + seed));
      float aura = field*(1.0 - smoothstep(0.0, 0.08, abs(path)));
      totalEmissiveRadiance += vec3(0.5, 0.81, 1.0) * (leader * (0.22 + 0.56 * run + fl * 1.7) + fl * 0.13)
        + vec3(0.1, 0.36, 1.0) * aura * (0.19 + drive * 0.13 + 0.29 * run + fl * 0.6);` },
  admiral: { outline: 0x3a2a08, hullK: 1.0, emissive: 0x0c0802, glow: 0xffe2a8,
    hull: `float sun = sin(P.z * 0.35 + T * 1.48 + P.y * 0.54 + turn * P.x * 0.23);
      float gleam = 0.19 * smoothstep(0.8, 1.0, sun) + (0.27 + drive * 0.16) * smoothstep(0.988, 1.0, sun);
      totalEmissiveRadiance += vec3(1.0, 0.71, 0.25) * (gleam + fres * 0.19);`,
    sail: `vec2 edge = min(U, 1.0 - U);
      float e = min(edge.x, edge.y);
      float thread = tlLine(e - 0.046, 0.009) + 0.72 * tlLine(e - 0.106, 0.006);
      float motif = abs(fract((edge.x < edge.y ? U.y : U.x) * 14.0) - 0.5);
      float knot = tlLine(motif * 0.07 + abs(e - 0.076) - 0.023, 0.007);
      float sw = smoothstep(0.73, 1.0, sin(U.x * 4.8 - T * 1.7 + U.y * (2.4 + turn)));
      float braid = min(1.0, thread + knot);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.64, 0.29, 0.045), braid * 0.9);
      totalEmissiveRadiance += vec3(1.0, 0.67, 0.18) * braid * (0.37 + sw * (0.75 + drive * 0.32))
        + vec3(1.0, 0.84, 0.58) * sw * (0.09 + fres * 0.13);` },
};
function makeFx(id) {
  const L = LOOK[id], cache = new WeakMap();
  return (m) => {
    if (!m || m.colorWrite === false) return m; // never the depth-only water lid
    if (cache.has(m)) return cache.get(m);
    let n = m;
    if (m.side === THREE.BackSide && m.isMeshBasicMaterial) {
      n = m.clone(); n.onBeforeCompile = m.onBeforeCompile; n.customProgramCacheKey = m.customProgramCacheKey; n.color.set(L.outline);
    } else if (m.isMeshToonMaterial) {
      const isSail = m.customProgramCacheKey?.() === 'sail';
      n = m.clone();
      if (!isSail) n.color.multiplyScalar(L.hullK);
      n.emissive = new THREE.Color(L.emissive); n.emissiveIntensity = 1;
      const art = !isSail && (m.userData.art || m.userData.kitRole); // [Timothy v2] new hull: softer rim / sweep glow (the flat castle walls caught too much) and a darker body
      if (art) n.color.multiplyScalar(0.8);
      const ak = L.artK ?? 0.4; // [Timothy v2 fix] STORM: rim / flash over the v2 body much softer so the slate reads (was silver-white)
      if (isSail && L.artSail && m.userData.uEdge?.value > 0) n.color.multiply(new THREE.Color(L.artSail));
      addLook(n, m, isSail ? L.sail : art ? L.hull.replace(/totalEmissiveRadiance \+=([^;]*);/g, `totalEmissiveRadiance += ${ak.toFixed(2)} * ($1);`) : L.hull, id + (isSail ? 's' : art ? 'ha' : 'h'));
      if (id === 'storm') n.userData.tlStorm = true;
    } else if (m.isMeshBasicMaterial) { n = m.clone(); if (m.userData.art && L.artGlow != null) n.color.set(L.artGlow); else n.color.set(L.glow).multiplyScalar(1.8); } // [Timothy v2 fix] STORM v2 windows/lanterns: electric blue, not white
    if (n !== m) inheritFlatShipMaterial(m, n);
    cache.set(m, n); return n;
  };
}

// ---------- add-on parts (merged per skin + hull size, cached) ----------
const ni = (g) => g.index ? g.toNonIndexed() : g;
const place = (g, p, r = [0, 0, 0], s = [1, 1, 1]) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
function clean(g) { g = ni(g); for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }
const merge = (list) => { const g = mergeGeometries(list, false); list.forEach(x => x.dispose()); return g; };
// Continuous bevelled strip. Follow both breaks in the deck line and bury
// the roots of the bevel in the hull, including the two tapered ends.
function strake(out, ud, sx, dy, h = 0.18, t0 = 0.08, t1 = 0.92) {
  const { shape } = ud.layout, zAt = zAtOf(ud), pos = [], idx = [];
  const stations = new Set([0.2, 0.85]);
  for (let i = 0; i <= 20; i++) stations.add(t0 + (t1 - t0) * i / 20);
  const bay=ud.walkInfo?.boardingBay;
  // The upper decorative strake used to bridge the missing gunwale.
  // Add real cut endpoints, keeping the original stations and taper elsewhere.
  const cut=bay && dy-h*.5<.70 ? [bay.z-bay.half-.025,bay.z+bay.half+.025] : null;
  if(cut)for(const z of cut){
    if(z<=zAt(t0)||z>=zAt(t1))continue;
    let a=t0,b=t1;
    for(let i=0;i<28;i++){const t=(a+b)*.5;if(zAt(t)<z)a=t;else b=t;}
    stations.add((a+b)*.5);
  }
  const ts = [...stations].sort((a, b) => a - b);
  // Cross section from the lower edge to the upper edge.
  const profile = [[0.5, -0.04], [0.29, 0.09], [-0.29, 0.09], [-0.5, -0.04]];
  for (let i = 0; i < ts.length; i++) {
    const t = ts[i], end = i === 0 || i === ts.length - 1;
    for (const [k, offset] of profile) {
      const d = dy + k * h * (end ? 0.34 : 1);
      pos.push(sx * (shellX(shape, t, d) + (end ? -0.04 : offset)), shape.top(t) - d, zAt(t));
    }
    if (i && (!cut || zAt((ts[i-1]+t)*.5)<=cut[0] || zAt((ts[i-1]+t)*.5)>=cut[1])) for (let j = 0; j < 3; j++) {
      const a = (i - 1) * 4 + j, b = a + 4;
      if (sx > 0) idx.push(a, a + 1, b, b, a + 1, b + 1);
      else idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); out.push(clean(g)); g.dispose();
}
const _geo = new Map();
function cached(id, ud, quality, build) {
  const { mastDefs, sailTop, yardScale } = ud.layout;
  const rig = ['storm', 'arcs', 'admiral', 'pen'].includes(id) ? [mastDefs, sailTop, yardScale] : [];
  const key = [id, ud.len, ud.baseLen, ud.beam, ud.depth, quality, ud.walkInfo?.boardingBay?.z,ud.walkInfo?.boardingBay?.half,...rig].join('|');
  if (!_geo.has(key)) _geo.set(key, build());
  return _geo.get(key);
}
const MAT = {};
const mat = (k, make) => MAT[k] || (MAT[k] = make());
const gold = () => mat('gold', () => addLook(toon(0xffcd77, null, { emissive: new THREE.Color(0x4a3008), emissiveIntensity: 1 }), toon(0xffcd77), LOOK.admiral.hull, 'gold'));
const silver = () => mat('silver', () => addLook(toon(0xc8d4e0, null, { emissive: new THREE.Color(0x101820), emissiveIntensity: 1 }), toon(0xc8d4e0), `totalEmissiveRadiance += vec3(0.8, 0.9, 1.0) * fres * 0.7;`, 'silver'));
const pearl = () => mat('pearl', () => addLook(toon(0xf4f0ff, null, { emissive: new THREE.Color(0x202028), emissiveIntensity: 1 }), toon(0xf4f0ff),
  `vec3 ir = 0.5 + 0.5 * cos(6.2831 * (fres * 1.8 + T * 0.08 + P.y * 0.2 + vec3(0.0, 0.33, 0.67))); totalEmissiveRadiance += ir * (0.25 + fres * 0.6);`, 'pearl'));
const verdigris = () => mat('verd', () => toon(0x3fa88a, null, { emissive: new THREE.Color(0x0a2a1e), emissiveIntensity: 1 }));
const brass = () => mat('brass', () => toon(0xc9a24a, null, { emissive: new THREE.Color(0x2a1a04), emissiveIntensity: 1 }));
const glow = (c, k = 2.0) => mat('glow' + c, () => { const m = new THREE.MeshBasicMaterial(); m.color.set(c).multiplyScalar(k); return m; });
const coralM = () => mat('coral', () => addLook(toon(0xff6a50, null, { emissive: new THREE.Color(0x5a160a), emissiveIntensity: 1 }), toon(0xff7f6a),
  `totalEmissiveRadiance += vec3(1.0, 0.55, 0.45) * smoothstep(0.6, 1.0, fract(P.y * 1.3)) * 0.25 * (0.6 + 0.4 * sin(T * 1.7 + P.z));`, 'coral'));
const shellM = () => mat('shell', () => toon(0xffe0cc, null, { emissive: new THREE.Color(0x2a1a14), emissiveIntensity: 1 }));
const slate = () => mat('slate', () => { const m = addLook(toon(0x5a6470, null, { emissive: new THREE.Color(0x06090c), emissiveIntensity: 1 }), toon(0x5a6470), LOOK.storm.hull, 'slate'); m.userData.tlStorm = true; return m; });
const slateArt = () => mat('slateA', () => { const m = addLook(toon(0x5fb2e4, null, { emissive: new THREE.Color(0x061420), emissiveIntensity: 1 }), toon(0x5fb2e4), LOOK.storm.hull.replace(/totalEmissiveRadiance \+=([^;]*);/g, 'totalEmissiveRadiance += 0.25 * ($1);'), 'slateA'); m.userData.tlStorm = true; return m; }); // [Timothy v2 fix] lightning-blue wales on the slate hull
const line = (c) => mat('line' + c, () => outlineMat(0.04, c));
function meshOf(ctx, geo, m, outlineCol) {
  const o = new THREE.Mesh(geo, m); o.userData.sharedGeo = true; ctx.add(o);
  if (outlineCol != null) { const l = outlineFor(o, 0.04); l.material = line(outlineCol); l.userData.sharedGeo = false; ctx.add(l); }
  return o;
}
const zAtOf = (ud) => ud.layout.zAt || ((t) => (t - 0.5) * ud.len);
const deckAtOf = (ud) => (t) => ud.layout.shape.top(t) - ud.layout.deckDrop;

const PARTS = {
  blood(ship, ctx) {
    const g = cached('blood', ctx.ud, '', () => { const o = []; for (const sx of [1, -1]) strake(o, ctx.ud, sx, 0.32); return merge(o); });
    meshOf(ctx, g, gold(), null);
  },
  seagreen(ship, ctx) {
    const ud = ctx.ud, { shape } = ud.layout, zAt = zAtOf(ud);
    const G = cached('seagreen', ud, '', () => {
      const s = [], ring = [], lens = [];
      for (const sx of [1, -1]) {
        strake(s, ud, sx, 0.3, 0.16); strake(s, ud, sx, 1.55, 0.2, 0.12, 0.88);
        for (const t of [0.24, 0.36, 0.48, 0.6, 0.72]) {
          const x = sx * (shellX(shape, t, 1.5) + 0.095), y = shape.top(t) - 1.5, z = zAt(t); // [v87] below the gun line (at -0.9 the glowing ports read as the cannons)
          const slope = (shellX(shape, t + 0.01, 1.5) - shellX(shape, t - 0.01, 1.5)) / (zAt(t + 0.01) - zAt(t - 0.01));
          const rot = [0, sx * (Math.PI / 2 + Math.atan(slope)), 0];
          ring.push(clean(place(new THREE.TorusGeometry(0.24, 0.06, 5, 10), [x, y, z], rot)));
          lens.push(clean(place(new THREE.CircleGeometry(0.2, 10), [x + sx * 0.025, y, z], rot)));
        }
      }
      return { s: merge(s), ring: merge(ring), lens: merge(lens) };
    });
    meshOf(ctx, G.s, verdigris(), null); meshOf(ctx, G.ring, brass(), null); meshOf(ctx, G.lens, glow(0x5cff9a, 1.6), null);
  },
  midnight(ship, ctx) {
    const ud = ctx.ud, { shape, bowY } = ud.layout, zAt = zAtOf(ud);
    const G = cached('midnight', ud, '', () => {
      const s = [], p = [];
      for (const sx of [1, -1]) { strake(s, ud, sx, 0.28, 0.12); strake(s, ud, sx, 0.62, 0.08); }
      const cz = zAt(1) + 0.25; // [v87] cradle + pearl pulled back onto the stem
      s.push(clean(place(new THREE.ConeGeometry(0.5, 1.3, 6), [0, bowY - 0.1, cz], [-1.9, 0, 0])));      // silver cradle under the pearl
      p.push(clean(place(new THREE.SphereGeometry(0.62, 14, 10), [0, bowY + 0.45, cz + 0.35])));
      return { s: merge(s), p: merge(p) };
    });
    meshOf(ctx, G.s, silver(), null); meshOf(ctx, G.p, pearl(), 0x0a1424);
  },
  coral(ship, ctx) {
    const ud = ctx.ud, { shape, bowY } = ud.layout, zAt = zAtOf(ud), low = ctx.quality === 'low';
    const G = cached('coral', ud, ctx.quality, () => {
      const c = [], sh = [];
      const ts = low ? [0.2, 0.5, 0.8] : [0.14, 0.3, 0.46, 0.62, 0.78, 0.9];
      for (const sx of [1, -1]) ts.forEach((t, i) => {
        const d = 1.6 + (i % 2) * 0.45, x = sx * shellX(shape, t, d), y = shape.top(t) - d, z = zAt(t);
        for (let k = 0; k < (low ? 3 : 5); k++) { const h = 0.8 + ((i * 7 + k * 3) % 5) * 0.22, a = (k - 2) * 0.42;
          const g = new THREE.ConeGeometry(0.16 + (k % 2) * 0.07, h, 5); g.translate(0, h / 2, 0);
          c.push(clean(place(g, [x + sx * 0.05, y, z + (k - 2) * 0.22], [a * 0.5, 0, -sx * (0.5 + Math.abs(a) * 0.4)]))); }
        if (i % 2 === 0) sh.push(clean(place(new THREE.SphereGeometry(0.28, 8, 5), [sx * (shellX(shape, t, 1.25) + 0.05), shape.top(t) - 1.25, z], [0, 0, 0], [0.4, 1, 1.1])));
      });
      // bow cluster: rooted on both cheeks of the stem just below the bowsprit, branching forward / out / up
      for (let k = 0; k < (low ? 4 : 7); k++) { const sx = k % 2 ? 1 : -1, t = 0.955 + (k % 3) * 0.012, h = 0.7 + (k % 4) * 0.22;
        const g = new THREE.ConeGeometry(0.15, h, 5); g.translate(0, h / 2, 0);
        c.push(clean(place(g, [sx * shape.halfW(t) * 0.85, shape.top(t) - 0.7 - (k % 3) * 0.35, zAt(t)], [0.55 + (k % 3) * 0.2, 0, -sx * (0.45 + (k % 2) * 0.25)]))); }
      return { c: merge(c), sh: merge(sh) };
    });
    meshOf(ctx, G.c, coralM(), 0x3a0c06); meshOf(ctx, G.sh, shellM(), null);
    if (!low) ctx.add(wake(ud, 'coral'), ship);
  },
  storm(ship, ctx) {
    const ud = ctx.ud, { mastDefs } = ud.layout, zAt = zAtOf(ud), deckAt = deckAtOf(ud), low = ctx.quality === 'low';
    const G = cached('storm', ud, '', () => {
      const s = [], tip = [], arcs = [];
      for (const sx of [1, -1]) { strake(s, ud, sx, 0.3, 0.22); strake(s, ud, sx, 1.2, 0.3, 0.15, 0.85); }
      mastDefs.forEach(([tf, hf], i) => { if (i === 0) return; // the main masthead keeps the flag
        const my = deckAt(tf) + (ud.baseLen ?? ud.len) * 0.98 * hf * (1 + (i === 1 ? ud.layout.sailTop || 0 : 0)), z = zAt(tf);
        s.push(clean(place(new THREE.CylinderGeometry(0.04, 0.08, 2.0, 5), [0, my + 1.0, z])));
        tip.push(clean(place(new THREE.SphereGeometry(0.16, 8, 6), [0, my + 2.05, z])));
        arcs.push([0, my + 2.05, z]); });
      mastDefs.forEach(([tf, hf]) => { const mh = (ud.baseLen ?? ud.len) * 0.98 * hf, yw = ud.beam * 1.5 * hf * (ud.layout.yardScale || 1); for (const sx of [1, -1]) arcs.push([sx * yw / 2, deckAt(tf) + mh * 0.74, zAt(tf) + 0.22]); });
      // A one-mast rig has a flag, not a secondary masthead light.
      return { s: merge(s), tip: tip.length ? merge(tip) : null, arcs };
    });
    meshOf(ctx, G.s, ud.art ? slateArt() : slate(), null); if (G.tip) meshOf(ctx, G.tip, glow(0xbfe8ff, 2.4), null);
    if (!low) { ctx.add(arcPoints(ship, ud, G.arcs)); ctx.add(wake(ud, 'storm'), ship); }
    ship.traverse(o => { if (o.isMesh && o.material?.userData?.tlStorm) seedOnDraw(ship, o); });
  },
  admiral(ship, ctx) {
    const ud = ctx.ud, { shape, mastDefs, bowY } = ud.layout, zAt = zAtOf(ud), deckAt = deckAtOf(ud), low = ctx.quality === 'low';
    const G = cached('admiral', ud, ctx.quality, () => {
      const g = [];
      for (const sx of [1, -1]) { strake(g, ud, sx, 0.26, 0.14); strake(g, ud, sx, 0.62, 0.1); strake(g, ud, sx, 1.7, 0.16, 0.12, 0.88); }
      // gilded figurehead: body, head, swept wings
      const fz = zAt(1) + 0.7;
      g.push(clean(place(new THREE.ConeGeometry(0.5, 2.0, 7), [0, bowY - 0.5, fz], [1.05, 0, 0]))); // [v87] body rooted on the stem, tip under the head (was flipped: the head floated)
      g.push(clean(place(new THREE.SphereGeometry(0.38, 10, 8), [0, bowY + 0.3, fz + 0.75])));
      for (const sx of [1, -1]) g.push(clean(place(new THREE.BoxGeometry(0.08, 0.8, 1.5), [sx * 0.5, bowY - 0.1, fz + 0.1], [-0.4, 0, sx * 0.55])));
      // Masthead crowns and a brass transom ribbon clear of the stern lights.
      mastDefs.forEach(([tf, hf], i) => {
        const h = (ud.baseLen ?? ud.len) * 0.98 * hf, top = deckAt(tf) + h;
        if (i) g.push(clean(place(new THREE.TorusGeometry(0.19, 0.065, 5, 10), [0, top - 0.15, zAt(tf)], [Math.PI / 2, 0, 0])));
        g.push(clean(place(new THREE.TorusGeometry(0.25, 0.055, 5, 12), [0, deckAt(tf) + h * 0.5, zAt(tf)], [Math.PI / 2, 0, 0])));
      });
      if (!low) for (const { x, y, z, height } of pennantPins(ud)) {
        g.push(clean(place(new THREE.CylinderGeometry(0.034, 0.061, height + 0.14, 5), [x, y + height / 2, z])));
        g.push(clean(place(new THREE.SphereGeometry(0.087, 6, 4), [x, y + height + 0.07, z])));
      }
      const sy=(ud.captainRoute?.lower.top ?? shape.top(0)+1.5)+0.06, sz=zAt(0)-0.14;
      for (const sx of [-1,1]) {
        const trim = [0,0.2,0.44,0.65,0.82].map(f =>
          new THREE.Vector3(sx*f*shape.halfW(0),sy+0.16*Math.sin(2.9*f),sz));
        g.push(clean(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trim),low?6:12,0.045,5,false)));
        for (const i of [1,3]) {
          const p=trim[i];
          g.push(clean(place(new THREE.CylinderGeometry(0.042,0.042,0.25,6),[p.x,p.y,sz+0.116],[Math.PI/2,0,0])));
        }
      }
      return { g: merge(g) };
    });
    meshOf(ctx, G.g, gold(), 0x3a2a08);
    if (!low) { ctx.add(pennants(ud)); ctx.add(wake(ud, 'admiral'), ship); }
  },
};

// ---------- streaming pennants (admiral, high): wide swallowtail flags, one merged mesh, waved on the GPU ----------
// navy field, gold border + gold centre stripe; the wave is a travelling sine (lateral + vertical) that grows toward
// the fly end, plus a fixed S-curve so a still frame (shop preview, screenshot) still shows a flag in the wind.
const _penMat = new THREE.ShaderMaterial({
  uniforms: { uT: wind.uTime },
  vertexShader: `attribute float aK; attribute float aV; uniform float uT; varying float vK; varying float vV; varying float vShade;
    void main(){ vK = aK; vV = aV; vec3 p = position; float w = 0.25 + 0.75 * aK;
      float ph = uT * 4.2 - aK * 7.5;
      p.x += (sin(ph) * 0.55 + sin(aK * 5.5) * 0.35) * w * aK * 1.6;
      p.y += sin(uT * 3.1 - aK * 6.0) * 0.22 * w * aK - aK * aK * 0.35;
      vShade = 0.72 + 0.28 * cos(ph);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
  fragmentShader: `varying float vK; varying float vV; varying float vShade;
    void main(){ float a = abs(vV); float border = step(0.78, a) + step(vK, 0.04); float stripe = step(a, 0.16) * step(0.12, vK);
      vec3 c = mix(vec3(0.1, 0.17, 0.44), vec3(1.0, 0.8, 0.42), clamp(border + stripe, 0.0, 1.0));
      gl_FragColor = vec4(c * vShade, 1.0); }`,
  side: THREE.DoubleSide,
});
// one swallowtail ribbon in local space: hoist at z = 0, flies aft to z = -L; aV -1 (foot) .. 1 (head)
function swallowtail(L, H, N = 16, notch = 0.68) {
  const pos = [], aK = [], aV = [], idx = [];
  const half = (k) => H / 2 * (1 - 0.5 * k); // tapers toward the fly
  for (const sgn of [1, -1]) { const base = pos.length / 3;
    for (let j = 0; j <= N; j++) { const k = j / N, km = Math.min(k, notch);
      pos.push(0, sgn * half(k), -k * L); aK.push(k); aV.push(sgn);                    // outer edge runs to the tail tip
      pos.push(0, sgn * (k > notch ? half(k) * 0.18 : 0), -km * L); aK.push(km); aV.push(0); } // centre line stops at the notch
    for (let j = 0; j < N; j++) { const a = base + j * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, c, b, b, c, d); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(aK, 1)); g.setAttribute('aV', new THREE.Float32BufferAttribute(aV, 1));
  g.setIndex(idx); return g;
}
// Fly the two swallowtails from the aftmost yard. A foremast streamer
// dragged directly through the main course and ladder on short hulls.
function pennantPins(ud) {
  const [t, factor] = ud.layout.mastDefs.reduce((a, b) => a[0] < b[0] ? a : b), len = ud.baseLen ?? ud.len;
  const y = deckAtOf(ud)(t) + len * 0.98 * factor * 0.98;
  const z = zAtOf(ud)(t) + 0.22, halfYard = ud.beam * 0.54 * factor * (ud.layout.yardScale || 1);
  return [-1, 1].map(side => ({ x: side * (halfYard - 0.09), y, z, height: 1.07 }));
}
function pennants(ud) {
  const g = cached('pen', ud, '', () => {
    const list = pennantPins(ud).map(({ x, y, z, height }) => {
      const p = swallowtail((ud.baseLen ?? ud.len) * 0.24, height - 0.14);
      return p.translate(x, y + height / 2, z - 0.026);
    });
    return mergeGeometries(list, false);
  });
  const m = new THREE.Mesh(g || new THREE.BufferGeometry(), _penMat); m.frustumCulled = false; m.userData.sharedGeo = !!g; return m;
}

// ---------- storm arcs (high): crackling sparks on rods + yard tips, flicker on the shared clock ----------
const _arcMat = new THREE.ShaderMaterial({
  uniforms: { uT: wind.uTime, uPR: { value: 1 }, uSeed: STORM_SEED },
  vertexShader: `attribute float aS; uniform float uT; uniform float uPR; uniform float uSeed; varying float vA;
    float h(float n){ return fract(sin(n) * 43758.5453); }
    void main(){ float s = floor(uT * 14.0 + aS * 5.0 + uSeed * 11.0); vA = step(0.55, h(s + aS * 31.0 + uSeed * 97.0));
      vec3 p = position + (vec3(h(s + 1.0), h(s + 2.0), h(s + 3.0)) - 0.5) * 0.6;
      vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = clamp(220.0 / max(1.0, -mv.z), 3.0, 40.0) * uPR; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float a = (max(0.0, 1.0 - abs(q.x) * 12.0) * max(0.0, 1.0 - abs(q.y) * 2.2)
      + max(0.0, 1.0 - abs(q.y) * 12.0) * max(0.0, 1.0 - abs(q.x) * 2.2) + (1.0 - smoothstep(0.0, 0.2, length(q)))) * vA; if (a < 0.02) discard;
      gl_FragColor = vec4(vec3(0.7, 0.9, 1.0) * a * 1.6, a); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
function arcPoints(ship, ud, pts) {
  const g = cached('arcs', ud, '', () => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
    b.setAttribute('aS', new THREE.Float32BufferAttribute(pts.map((_, i) => i * 0.618 % 1), 1)); return b; });
  const p = new THREE.Points(g, _arcMat); p.frustumCulled = false; p.renderOrder = 3; p.userData.sharedGeo = true;
  p.onBeforeRender = (r) => { _arcMat.uniforms.uPR.value = r.getPixelRatio(); STORM_SEED.value = shipSeed(ship.userData); _arcMat.uniformsNeedUpdate = true; };
  return p;
}

// ---------- speed-driven wake (coral / storm / admiral, high): one shared Points material, per-ship values pushed ----------
const WAKE = { coral: [0.3, 1.0, 0.85, 0], storm: [0.85, 0.93, 1.0, 1], admiral: [1.0, 0.82, 0.45, 2] }; // rgb, style
const _wakeMat = new THREE.ShaderMaterial({
  uniforms: { uT: wind.uTime, uSpeed: { value: 0 }, uBox: { value: new THREE.Vector3() }, uCol: { value: new THREE.Vector4() }, uPR: { value: 1 } },
  vertexShader: `attribute vec3 seed; uniform float uT; uniform float uSpeed; uniform vec3 uBox; uniform vec4 uCol; uniform float uPR; varying float vA;
    void main(){ float life = fract(uT * (0.24 + seed.z * 0.14) + seed.x);
      vec3 p = vec3((seed.y - 0.5) * uBox.x * (0.35 + life * 1.1), 0.15, uBox.z - life * uBox.y * (0.35 + 0.65 * uSpeed));
      if (uCol.w > 0.5 && uCol.w < 1.5) p.y += sin(life * 3.1416) * (0.8 + seed.z); // storm spray arcs up
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float tw = 0.5 + 0.5 * sin(uT * (uCol.w > 1.5 ? 9.0 : 3.0) + seed.y * 80.0);
      vA = (1.0 - life) * (0.55 + 0.45 * tw) * uSpeed;
      float sz = uCol.w > 0.5 && uCol.w < 1.5 ? 1.4 : 0.7;
      gl_PointSize = clamp(sz * (0.5 + 0.5 * seed.z) * (1.0 - life * 0.5) * 260.0 / max(1.0, -mv.z), 1.0, 60.0) * uPR;
      gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec4 uCol; varying float vA; void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q);
      float a = (1.0 - smoothstep(0.0, 0.5, d)) * vA * (uCol.w > 0.5 && uCol.w < 1.5 ? 0.45 : 0.9); if (a < 0.02) discard;
      gl_FragColor = vec4(uCol.rgb * a, a); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
let _wakeGeo = null;
function wake(ud, id) {
  if (!_wakeGeo) { const n = 28, s = new Float32Array(n * 3); for (let i = 0; i < s.length; i++) s[i] = ((Math.sin(i * 91.7 + 17.3) * 43758.5453) % 1 + 1) % 1;
    _wakeGeo = new THREE.BufferGeometry(); _wakeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); _wakeGeo.setAttribute('seed', new THREE.BufferAttribute(s, 3)); }
  const p = new THREE.Points(_wakeGeo, _wakeMat); p.frustumCulled = false; p.renderOrder = 4; p.userData.sharedGeo = true; p.userData.tierWake = id;
  const box = new THREE.Vector3(ud.beam, ud.len * 0.9, -ud.len * 0.46), col = WAKE[id], F = { v: 0 };
  p.userData.tier = F;
  p.onBeforeRender = (r) => { wakeSpeed(p, F); const U = _wakeMat.uniforms; U.uSpeed.value = F.v; U.uBox.value.copy(box); U.uCol.value.set(...col); U.uPR.value = r.getPixelRatio(); _wakeMat.uniformsNeedUpdate = true; };
  return p;
}
// each ship's own speed, never the local player's: tierTick() feed (remote ships) > userData.speed > measured movement
const _wp = new THREE.Vector3(), SPEED_FULL = 10;
function wakeSpeed(p, F) {
  const ship = p.parent; if (!ship) return;
  const ud = ship.userData, now = performance.now(), S = ud.tierFx || (ud.tierFx = { t: now, x: 0, z: 0 });
  if (now - S.t < 12) return;
  const dt = Math.min(0.25, (now - S.t) / 1000); ship.getWorldPosition(_wp);
  let v; if (S.fedAt && now - S.fedAt < 600) v = S.fed; else if (typeof ud.speed === 'number') v = ud.speed; else v = Math.hypot(_wp.x - S.x, _wp.z - S.z) / dt;
  S.x = _wp.x; S.z = _wp.z; S.t = now;
  F.v += (Math.min(1, Math.max(0, Math.abs(v) / SPEED_FULL)) - F.v) * Math.min(1, dt * 4);
}

// Per-frame hook for PvP ships whose speed comes from the network (one shared hook for all six tier skins):
//   tierTick(ship, { speed, id })   speed in world units / s (the synced value); id = that ship's stable PvP id
//   (remote: s.net.id, local: myId), stored as userData.netId for the storm seed if not already set.
// No-op unless ship.userData.skinId is one of TIER_IDS. Shader / arc / pennant animation runs on the shared
// wind.uTime clock on every client with no tick at all; the tick only feeds the speed-driven wakes.
export function tierTick(ship, { speed, id } = {}) {
  const ud = ship?.userData; if (!ud || !TIER_IDS.includes(ud.skinId)) return;
  if (id !== undefined && id !== null && ud.netId === undefined) ud.netId = id; // stable PvP id -> storm seed (see shipSeed)
  if (typeof speed !== 'number') return;
  const S = ud.tierFx || (ud.tierFx = { t: performance.now(), x: 0, z: 0 });
  S.fed = speed; S.fedAt = performance.now();
}

// { id: { materialFx, partsOverride } } for the six tier skins
export const TIER_LOOKS = Object.fromEntries(TIER_IDS.map(id => [id, { materialFx: makeFx(id), partsOverride: (ship, ctx) => PARTS[id](ship, ctx) }]));
// attach the looks to the matching skin objects (Golden / Ghost / Kraken and every other id are left alone)
export function applyTierLooks(skins) {
  for (const s of skins || []) { const L = s && TIER_LOOKS[s.id]; if (L) { s.materialFx = L.materialFx; s.partsOverride = L.partsOverride; } }
  return skins;
}
export default TIER_LOOKS;
