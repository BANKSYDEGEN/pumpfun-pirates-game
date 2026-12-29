// Flaming uses the fitted rails of the detailed hull or the horned fallback
// hull. Both feed the same two fire draws and the existing ship wake.
import { fireGeometry, attachFire } from './flameFlow.js';
import { inheritFlatShipMaterial } from '../../../js/ships.js';
import { THREE, toon, outlineFor, place, merge, loftHull, injectShine, fxOf, hash, wind, liftRig, signatureWake, sealGeometry } from './pvpKit.js';

export const FLAMING_KILLS = 200; // [prestige] BANKSY (was 2500); tier lives in config.js 'flaming'; mirrored here for the harness skin only

const NOISE = `float fzH(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float fzN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(fzH(i), fzH(i + vec3(1,0,0)), f.x), mix(fzH(i + vec3(0,1,0)), fzH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(fzH(i + vec3(0,0,1)), fzH(i + vec3(1,0,1)), f.x), mix(fzH(i + vec3(0,1,1)), fzH(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
// object-space position for anything that must ride with the ship (seams, sail fire)
function objSpace(m, key, frag) {
  injectShine(m, frag, {}, key);
  m.userData.shipMotion = true;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { prev.call(m, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFzP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFzP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFzP;\n' + NOISE + '\nuniform vec2 uShipMotion;'); };
  return m;
}
// obsidian + lava: dark glassy planks, ridged-noise seams that pulse along the hull, heat glow at the waterline
const LAVA = (k, hk = '0.22', fk = '0.35') => `{ float n = fzN(vFzP * vec3(2.0,3.2,1.65)), r = 1.0 - abs(n * 2.0 - 1.0);
  float seam = smoothstep(0.963, 0.997, r) * smoothstep(0.46, 0.72, fzN(vFzP * 4.1 + 5.0));
  float pulse = 0.68 + 0.32 * sin(uKT * 2.2 + vFzP.z * 0.5 + vFzP.y * 1.3) + 0.18 * uShipMotion.x;
  vec3 lava = mix(vec3(0.72, 0.055, 0.008), vec3(0.98, 0.33, 0.035), seam * pulse);
  float heat = (1.0 - smoothstep(-0.6, 1.6, vFzP.y)) * (0.55 + 0.45 * sin(uKT * 3.1 + vFzP.z * 0.8));
  diffuseColor.rgb *= 1.0 - seam * 0.6;
  totalEmissiveRadiance = lava * seam * pulse * ${k} * 0.64 + vec3(1.0, 0.3, 0.04) * heat * ${k} * ${hk}
    + vec3(0.9, 0.45, 0.25) * pow(max(dot(Rw, normalize(vec3(0.4, 0.8, 0.45))), 0.0), 30.0) * 0.12 + vec3(1.0, 0.35, 0.05) * fres * ${fk}; }`;
// burning sails: fire climbing from the foot in rising noise tongues, charred cloth, glowing burnt-through holes
const SAIL = `#ifdef USE_MAP
{ vec2 u = vMapUv;
  float bend = 0.22 * uShipMotion.y * u.y * u.y;
  vec2 p = vec2(vFzP.x * 0.74 + bend * 7.5, u.y * 4.8 - uKT * 2.45 + vFzP.z * 0.27);
  float warp = fzN(vec3(p * 0.48, uKT * 0.41)) - 0.5;
  float n = 0.62 * fzN(vec3(p + vec2(warp * 2.0, 0.), 1.1))
          + 0.38 * fzN(vec3(p * 2.2 + vec2(0.,uKT), 3.0));
  float fire = smoothstep(0.0, 0.43, 0.32 - u.y + (n - 0.5) * 1.02 + uShipMotion.x * 0.08);
  // Object-space burns pierce the front and mirrored back in the same place.
  vec3 charP = vFzP * vec3(0.83, 1.26, 0.72);
  float hole = 0.74 * fzN(charP) + 0.26 * fzN(charP * 2.65 + 1.8);
  if (hole > 0.8 && u.y < 0.9) discard;
  float rim = smoothstep(0.742, 0.8, hole) * (1.0 - smoothstep(0.87,0.91,u.y));
  diffuseColor.rgb *= vec3(0.61, 0.42, 0.37) * (1.0 - fire);
  vec3 fc = mix(vec3(1.0, 0.045, 0.004), vec3(1.22, 0.52, 0.034), fire * fire);
  totalEmissiveRadiance = fc * fire * (0.94 + 0.06 * sin(uKT * 10.0 + u.x * 30.0)) + vec3(1.0, 0.28, 0.03) * rim; }
#endif`;
const _fx = new WeakMap();
export function flamingRedesignMaterialFx(m) {
  if (!m?.isMeshToonMaterial || m.userData.fzDone) return m;
  if (_fx.has(m)) return _fx.get(m);
  const sail = m.customProgramCacheKey?.().startsWith('sail');
  const n = m.clone(); n.onBeforeCompile = m.onBeforeCompile; n.customProgramCacheKey = m.customProgramCacheKey;
  if (sail) { n.color.set(0xffffff); n.alphaTest = 0; objSpace(n, 'fz-sail', SAIL); }
  else if (m.userData.art || m.userData.kitRole) { // [Timothy v2 fix] new hull: charred black, only the cracks glow (no orange heat wash / rim that read as bronze)
    n.color.multiplyScalar(0.21).lerp(new THREE.Color(0x100a0a), 0.44); if (n.emissive) n.emissive.set(0); objSpace(n, 'fz-charA', LAVA('1.22', '0.04', '0.06')); }
  else { n.color.multiplyScalar(0.22).lerp(new THREE.Color(0x1a0d0a), 0.5); if (n.emissive) n.emissive.set(0); objSpace(n, 'fz-char', LAVA('0.9')); }
  inheritFlatShipMaterial(m, n);
  n.userData.fzDone = true; _fx.set(m, n); return n;
}

// ---------- reshaped hull: high flared gunwale, raked ram bow, towering horned stern, spiked rail ----------
const _geo = new Map();
function geos(ud, low) {
  const { len, beam, layout } = ud, { shape } = layout, key = [len, beam].map(v => v.toFixed(2)).join('|') + low;
  if (_geo.has(key)) return _geo.get(key);
  const zAt = (t) => (t - 0.5) * len;
  const sheer = (t) => 0.55 + (t < 0.24 ? 3.0 * Math.pow(1 - t / 0.24, 0.8) : 0) + (t > 0.8 ? 1.9 * Math.pow((t - 0.8) / 0.2, 1.4) : 0);
  const top = (t) => shape.top(t) + sheer(t);
  const ring = (t) => { const w = shape.halfW(t) * 1.04, yt = top(t), yk = shape.keel(t) - 0.15, h = yt - yk;
    return [[w * 1.06, yt], [w * 1.12, yt - h * 0.18], [w * 1.0, yt - h * 0.5], [w * 0.62, yt - h * 0.85], [0, yk]]; };
  const hull = merge([loftHull(len, ring, low ? 12 : 20, 0.02, 0.995), sealGeometry(ud, ring)]); // [Raul] closed interior
  const sp = [];
  // ram: a long iron-black blade off the stem, plus two side tusks
  const bt = 0.985, by = shape.top(bt) + 0.6;
  sp.push(place(new THREE.ConeGeometry(0.45, len * 0.24, 6), [0, by, zAt(bt) + len * 0.1], [Math.PI / 2 - 0.12, 0, 0]));
  for (const sx of [1, -1]) sp.push(place(new THREE.ConeGeometry(0.24, len * 0.12, 5), [sx * 0.6, by - 0.8, zAt(0.95) + len * 0.05], [Math.PI / 2 + 0.25, 0, -sx * 0.35]));
  // stern: two curved horns rising off the quarter towers
  for (const sx of [1, -1]) { const w = shape.halfW(0.06), y0 = top(0.06), z0 = zAt(0.06);
    sp.push(place(new THREE.ConeGeometry(0.42, 3.4, 6), [sx * w * 0.9, y0 + 1.5, z0 - 0.3], [-0.45, 0, -sx * 0.4]));
    sp.push(place(new THREE.ConeGeometry(0.22, 1.6, 5), [sx * w * 1.1, y0 + 3.0, z0 - 1.1], [-1.1, 0, -sx * 0.6])); }
  // gunwale spikes, angled out and up
  const nS = low ? 6 : 10;
  for (const sx of [1, -1]) for (let i = 0; i < nS; i++) { const t = 0.16 + i / (nS - 1) * 0.66, q = ring(t)[0];
    sp.push(place(new THREE.ConeGeometry(0.16, 1.1 + hash(i + sx * 9) * 0.5, 5), [sx * (q[0] + 0.05), q[1] + 0.35, zAt(t)], [0, 0, -sx * 0.55])); }
  // flame anchors: along both gunwales, the stern rail, the bow and the waterline quarters
  const nF = low ? 24 : 72, A = [], S = [];
  const push = (x, y, z, sz, i) => { A.push(x, y, z); S.push(hash(i * 3.1), sz, hash(i * 7.7)); };
  for (let i = 0; i < nF; i++) { const u = i / nF;
    if (u < 0.72) { const sx = i % 2 ? 1 : -1, t = 0.06 + hash(i + 1) * 0.9, q = ring(t)[0]; push(sx * q[0] * 1.02, q[1] - 0.1, zAt(t), 1.3 + hash(i + 2) * 1.6, i); }
    else if (u < 0.88) { const t = 0.03 + hash(i) * 0.06, w = shape.halfW(t); push((hash(i + 4) * 2 - 1) * w, top(t) + 0.2, zAt(t), 2.0 + hash(i + 5) * 1.6, i); }
    else { const t = 0.93 + hash(i) * 0.06; push((hash(i + 6) * 2 - 1) * 0.7, top(t), zAt(t), 1.4 + hash(i + 3), i); } }
  const out = { hull, spikes: merge(sp), ...fireGeometry(A, S, low, !low, true) };
  _geo.set(key, out);
  return out;
}

// Burn through the trailing edge of the flag.
const FLAG = `#ifdef USE_MAP
{ vec2 u = vMapUv;
  // Both rendered flag sides share the same burnt cloth edge.
  #ifndef FLIP_SIDED
    u.x = 1.0 - u.x;
  #endif
  // Vary the scallop with height and time only. The burn is monotone
  // along the cloth, so no detached floating scraps remain past the edge.
  float n = fzN(vec3(uKT * 0.63, u.y * 5.0 - uKT * 1.8, 2.0));
  float burn = smoothstep(0.55, 1.06, u.x * 0.88 + n * 0.36); if (burn > 0.86) discard;
  float edge = smoothstep(0.55, 0.86, burn);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.03, 0.02), burn * 0.8);
  totalEmissiveRadiance = mix(vec3(1.0, 0.3, 0.03), vec3(1.0, 0.8, 0.3), edge) * edge * (0.8 + 0.2 * sin(uKT * 13.0 + u.y * 20.0)) * 1.4; }
#endif`;
const _artGeo = new Map();
function artFlames(ud, low) {
  const { layout } = ud, { shape } = layout, zAt = layout.zAt;
  const art = ud.art || { Q: ud.captainRoute.lower.top,
    railY: t => t < 0.37 ? ud.captainRoute.lower.top + 0.68 : shape.top(t) + 0.62 };
  const gap=ud.walkInfo?.boardingBay?.edges;
  const key = [ud.len, ud.beam, ud.depth, art.Q, +!!ud.art].map(v => v.toFixed(2)).join('|') + low +
    (gap ? '|' + gap[1] + '|' + gap[2] : '');
  if (_artGeo.has(key)) return _artGeo.get(key);
  const wall = (t, y) => Math.max(0.2, shape.halfW(t) - 0.06 * Math.max(0, y - shape.top(t)));
  const A = [], S = []; let i = 0;
  const push = (x, y, z, sz) => { A.push(x, y, z); S.push(hash(i * 3.1), sz, hash(i * 7.7)); i++; };
  // Keep the existing count and budget. Place smaller roots on the timber,
  // away from deck circulation, helm and mast ladder. The visible plume
  // above these includes smoke, not a full-height opaque fire sheet.
  const nR = low ? 18 : 44, nD = low ? 4 : 12, nS = low ? 3 : 5, nB = low ? 3 : 8;
  for (let k = 0; k < nR; k++) {
    const sx = k % 2 ? 1 : -1;
    let t = .10 + (Math.floor(k/2) + .15 + hash(k)*.73) / (nR/2) * .79;
    if(gap && t>gap[1]-.025 && t<gap[2]+.025) t=t<(gap[1]+gap[2])/2 ? gap[1]-.031 : gap[2]+.031;
    const y=art.railY(t), tuck=.23+hash(k+19)*.32;
    push(sx*(wall(t,y)+.07),y-tuck,zAt(t),2.05+hash(k+2)*1.35);
  }
  // Burning exterior hull strakes just below the bulwarks instead of deck blobs.
  for (let k=0;k<nD;k++) {
    const sx=k%2?1:-1;let t=.40+hash(k+40)*.39;
    if(gap && t>gap[1]-.025 && t<gap[2]+.025) t=t<(gap[1]+gap[2])/2 ? gap[1]-.032 : gap[2]+.032;
    const y=shape.top(t)-.5-hash(k+43)*.33;
    push(sx*(shape.halfW(t)+.05),y,zAt(t),2.15+hash(k+41)*1.18);
  }
  // Stern corners: not across the wheel or the central transom.
  for (let k=0;k<nS;k++) {
    const t=.018+hash(k+60)*.045, y=art.railY(t), sx=k%2?1:-1;
    push(sx*wall(t,y)*(.86+.12*hash(k+61)),y-.37,zAt(t)+.12,1.65+hash(k+62)*.90);
  }
  for (let k=0;k<nB;k++) {
    const t=.88+hash(k+80)*.085,y=art.railY(t),sx=k%2?1:-1;
    push(sx*(wall(t,y)+.05),y-.25,zAt(t),2.0+hash(k+82)*1.2);
  }
  const out = fireGeometry(A, S, low, !low, true);
  _artGeo.set(key, out);
  return out;
}
let _lava = null, _spike = null;
export function flamingRedesignPartsOverride(ship, ctx) {
  if (ctx.ud.art || ctx.ud.captainRoute) return flamingArt(ship, ctx);
  const low = ctx.quality === 'low', G = geos(ctx.ud, low);
  ctx.hide(ctx.base.hull); ctx.hide(ctx.base.hullOutline);
  _lava = _lava || objSpace(toon(0x2a1612, null, { side: THREE.DoubleSide }), 'fz-hull', LAVA('1.6'));
  _spike = _spike || objSpace(toon(0x16100e, null), 'fz-spike', LAVA('1.4'));
  _lava.userData.fzDone = _spike.userData.fzDone = true;
  const h = new THREE.Mesh(G.hull, _lava); h.userData.sharedGeo = true; ctx.add(h); if (!low) ctx.add(outlineFor(h, 0.06));
  const s = new THREE.Mesh(G.spikes, _spike); s.userData.sharedGeo = true; ctx.add(s); if (!low) ctx.add(outlineFor(s, 0.04));
  signatureWake(ship, ctx, { c0: 0xffd060, c1: 0xff1a00, n: 56, size: 380, rise: 1.6 });
  const fl = attachFire(ship, ctx, G, wind.uTime);
  // heat glow: lanterns turn into flickering fire light
  const L = []; ship.traverse(o => { if (o.isPointLight) { o.color.set(0xff7a2a); o.userData.fzBase = o.intensity *= 0.6; L.push(o); } });
  if (L.length) fl.onBeforeRender = () => { const t = wind.uTime.value; for (const o of L) o.intensity = o.userData.fzBase * (0.8 + 0.2 * Math.sin(t * 17.0) * Math.sin(t * 7.3)); };
  liftRig(ctx, { lift: 0.55, sx: 1.1, sy: 1.22, sz: 1.1 }); // taller + bigger, between Kraken and Diamond
}
// optional per-frame hook (remote ships: feed the synced speed). No-op on other skins.
export function flamingRedesignTick(mesh, { speed } = {}) {
  if (mesh?.userData?.skinId !== 'flaming' || typeof speed !== 'number') return;
  fxOf(mesh).speed = speed;
}
export const FLAMING_REDESIGN = { materialFx: flamingRedesignMaterialFx, partsOverride: flamingRedesignPartsOverride, tick: flamingRedesignTick };

// Retain the textured base hull under the glowing cracks.
const _flagFx = new Map();
function flamingArt(ship, ctx) {
  const low = ctx.quality === 'low', G = artFlames(ctx.ud, low);
  const hull = ctx.base.hull;
  if (hull) hull.material = flamingRedesignMaterialFx(hull.material);
  signatureWake(ship, ctx, { c0: 0xffd060, c1: 0xff1a00, n: low ? 40 : 64, size: 380, rise: 1.8 });
  const fl = attachFire(ship, ctx, G, wind.uTime);
  const fimg = new Set(); ctx.ud.flag?.traverse?.(o => { if (o.isMesh && o.material?.map?.image) fimg.add(o.material.map.image); });
  const fl0 = []; ship.traverse(o => { if (o.isMesh && fimg.has(o.material?.map?.image)) fl0.push(o); }); // every flag copy (upgrades move / re-fly it)
  for (const o of fl0) if (o.isMesh && o.material?.map) { const m0 = o.material;
    let f = _flagFx.get(m0); if (!f) { f = m0.clone(); f.color.set(0xffffff); f.onBeforeCompile = () => {}; objSpace(f, 'fz-flag', FLAG); f.userData.fzDone = true; _flagFx.set(m0, f); } o.material = f; }
  const L = []; ship.traverse(o => { if (o.isPointLight) { o.color.set(0xff7a2a); o.userData.fzBase = o.intensity *= 0.35; L.push(o); } }); // [Timothy v2 fix] less fire light on the hull (it tinted it bronze)
  if (L.length) fl.onBeforeRender = () => { const t = wind.uTime.value; for (const o of L) o.intensity = o.userData.fzBase * (0.75 + 0.25 * Math.sin(t * 17.0) * Math.sin(t * 7.3)); };
  liftRig(ctx, { lift: 0.55, sx: 1.1, sy: 1.22, sz: 1.1 });
}
