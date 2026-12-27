// [Raul] PvP GHOST SHIP specialty build, unlocks at GHOST_KILLS lifetime kills. Cosmetic only.
// Tattered spectral wreck: see-through glowing hull with a ragged, broken gunwale, a dark rib cage showing
// through it, shredded sails (alpha-tested holes, no sorting cost), and wispy green mist that clings to the
// waterline and streams aft with the ship's own speed. Hitbox untouched (partsOverride API).
// Cost: +3 draw calls net (spectral hull + ribs replace hull + outline; +rib outline... none; +mist Points; torn sails reuse
// the sail meshes). Low quality: fewer sections / ribs, 12 mist puffs instead of 36.
import { THREE, toon, place, merge, meshOf, loftHull, injectShine, fxOf, hash, wind, liftRig, signatureWake, sealGeometry } from './pvpKit.js';

export const GHOST_KILLS = 100; // [prestige] BANKSY (was 1500); the BUY goal itself: js/shopCatalog.js + pvp lib.ts SHOP_ITEMS

// Keep the mist tied to the ship. Ripples peel aft as a turn lifts one flank.
const SPECTRAL = `
  float lift = max(0.0, sign(vGhostP.x) * uShipMotion.y);
  float drift = vGhostP.z + 0.52 * uKT + vGhostP.y * (0.42 + 0.78 * uShipMotion.x);
  float curl = sin(1.45 * drift - uKT * 0.45 + sin(vGhostP.y * 2.3 - uKT * 1.7));
  float surge = sin(drift * 0.82 + 0.51 * curl + uKT);
  float crest = vGhostP.y - 0.76 - lift * 0.56 - surge * (0.42 + uShipMotion.x * 0.28) - curl * 0.13;
  float veil = exp(-abs(crest) * 1.7);
  float thread = 1.0 - smoothstep(0.015, 0.078 + fwidth(crest), abs(crest));
  float ripple = sin(4.2 * drift + 2.7 * curl - vGhostP.y * 2.0);
  float sheet = smoothstep(0.42, 1.0, ripple) * (0.15 + 0.85 * veil);
  float plank = abs(fract(vGhostP.y * 3.2 + vGhostP.z * 0.027) - 0.5);
  float joint = smoothstep(0.008, 0.065 + fwidth(plank), plank);
  vec3 depth = mix(vec3(0.015, 0.074, 0.085), vec3(0.025, 0.31, 0.23), veil);
  diffuseColor.rgb *= 0.58 + joint * 0.28;
  totalEmissiveRadiance = depth * (0.57 + joint * 0.43)
    + vec3(0.05, 0.73, 0.69) * (sheet * 0.61 + fres * 0.75)
    + vec3(0.43, 1.0, 0.51) * thread * (0.41 + 0.32 * sheet + lift * 0.25);`;
const GHOST_CLOTH = `
  #ifdef USE_ALPHAMAP
    vec2 uvGhost = vAlphaMapUv;
    float foot = 1.0 - smoothstep(0.04, 0.59, uvGhost.y);
    float wave = sin(uvGhost.y * 9.0 - uKT * 2.1 + uvGhost.x * 5.0);
    float wisp = sin(uvGhost.x * 34.0 + wave * 1.72 - uKT * 0.83);
    // The filtered cutout already contains the ripped silhouette.
    float fringe = 1.0 - smoothstep(0.51, 0.99, texture2D(alphaMap, uvGhost).g);
    totalEmissiveRadiance += vec3(0.16, 0.92, 0.68) *
      (foot * (0.21 + 0.42 * smoothstep(0.22, 1.0, wisp)) + 0.78 * fringe + 0.22 * fres);
  #endif`;
// Detailed haunted hull: preserve its solid hull silhouette and moving
// phase, concentrate luminance near waterline instead of a uniform mint wash.
// Same spectral math, no additional varying, texture, draw or fog layer.
const DROWNED_HULL = SPECTRAL
  .replace('vec3(0.015, 0.074, 0.085), vec3(0.025, 0.31, 0.23)', 'vec3(0.009,0.020,0.041), vec3(0.012,0.37,0.30)')
  .replace('0.58 + joint * 0.28', '0.28 + joint * 0.37')
  .replace('sheet * 0.61 + fres * 0.75', 'sheet * veil * .88 + fres * (.11+.56*veil)')
  .replace('0.41 + 0.32 * sheet + lift * 0.25', '0.56 + 0.32 * sheet + lift * 0.25');
// Existing cutout and skull ink stay intact. The two current sin terms
// produce a moonlit blue/cyan cloth of varied depth, brighter torn hem
// and a pale, legible emblem. Do not add procedural noise or extra samples.
const DROWNED_CLOTH=GHOST_CLOTH.replace('totalEmissiveRadiance += vec3(0.16, 0.92, 0.68) *\n      (foot * (0.21 + 0.42 * smoothstep(0.22, 1.0, wisp)) + 0.78 * fringe + 0.22 * fres);',`
    float ink=smoothstep(.17,.55,diffuseColor.r);
    float current=smoothstep(-.28,.95,wisp);
    diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.28,.38,.61), diffuseColor.rgb, ink);
    totalEmissiveRadiance = mix(vec3(.012,.027,.06)+vec3(.025,.075,.13)*current,
      vec3(.20,.40,.38),ink) + vec3(.04,.62,.57)*
      (foot*(.17+.41*current)+.69*fringe+.11*fres);
  `);
let _torn = null;
function tornTex() { // ragged holes + shredded foot (alpha map; white = cloth)
  if (_torn) return _torn;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#000';
  let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 10; i++) { g.beginPath(); const x = r() * 128, y = 18 + r() * 84; g.moveTo(x, y); for (let k = 0; k < 7; k++) g.lineTo(x + (r() - 0.5) * 36, y + (r() - 0.5) * 30); g.fill(); }
  g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= 128; x += 6) g.lineTo(x, 100 + r() * 26 - (x % 24 === 0 ? 18 : 0)); g.lineTo(128, 0); g.closePath();
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#fff'; g.fill(); g.globalCompositeOperation = 'source-over';
  _torn = new THREE.CanvasTexture(c); return _torn;
}
// Detailed sail mask: the same tiny alpha texture and shader as the original,
// but fibre-aligned tears and a shredded foot leave the central skull intact.
let _worn = null;
function wornTex() {
  if (_worn) return _worn;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#000';
  let seed = 31; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // A hem comes apart in irregular panels along its warp. The long
  // notches are concentrated near the stress edges, not the painted emblem.
  const tears = [[6,15,3],[15,24,4],[28,12,2],[39,8,2],[47,7,2],
    [79,9,3],[92,12,2],[104,26,5],[117,20,3],[124,10,3]];
  g.beginPath(); g.moveTo(0, 128);
  for (let x = 0; x <= 128; x += 1) {
    const shoulder = Math.min(1, Math.abs(x - 64) / 46);
    const tide = Math.sin(x * .112 + .6) * 5 + Math.sin(x * .29 + .6) * 4;
    const scratch = 2.5 * r();
    let loss = 0;
    for (const [at, depth, width] of tears) {
      const d = Math.abs(x - at) / width;
      if (d < 1) loss = Math.max(loss, depth * (1 - d));
    }
    const raw = 115 - 14 * shoulder - Math.max(0, tide) - scratch - loss;
    // The enlarged tears cut alpha-covered area on overlapping sails,
    // while maintaining the central emblem region.
    const y = x >= 32 && x <= 96 ? Math.max(96, raw) : raw;
    g.lineTo(x, y);
  }
  g.lineTo(128, 128); g.closePath(); g.fill();
  // Narrow lengthwise ruptures from the canvas' stress edges; avoid making
  // arbitrary large polygon holes across the painted skull.
  for (let i = 0; i < 12; i++) {
    const side = i & 1 ? 1 : -1, x = 64 + side * (39 + 18 * r());
    const y = 15 + 66 * r(), len = 6 + 19 * r(), w = 1.1 + 3.5 * r();
    const lean = (r() - .5) * 6;
    g.beginPath(); g.moveTo(x, y);
    g.lineTo(x - w * .5, y + len * .28);
    g.lineTo(x + lean - w, y + len * .59);
    g.lineTo(x + lean * .8, y + len);
    g.lineTo(x + lean + w * .6, y + len * .47);
    g.lineTo(x + w * .45, y + len * .18); g.closePath(); g.fill();
  }
  _worn = new THREE.CanvasTexture(c); return _worn;
}
const _sail = new Map(), _wornSail = new Map();
function tornSail(m, low) {
  const cache = low ? _sail : _wornSail;
  if (cache.has(m)) return cache.get(m);
  const n = m.clone(); n.onBeforeCompile = m.onBeforeCompile; n.customProgramCacheKey = m.customProgramCacheKey;
  n.alphaMap = low ? tornTex() : wornTex(); n.alphaTest = 0.5; n.transparent = true; n.depthWrite = false;
  injectShine(n, low ? GHOST_CLOTH : DROWNED_CLOTH, {}, low ? 'spectral-cloth' : 'drowned-cloth');
  cache.set(m, n); return n;
}
const _geo = new Map();
function geos(ud, low) {
  const { len, beam, depth, layout } = ud, { shape } = layout, key = [len, beam, depth].map(v => v.toFixed(2)).join('|') + low;
  if (_geo.has(key)) return _geo.get(key);
  const zAt = (t) => (t - 0.5) * len, N = low ? 12 : 18;
  // broken gunwale: each section drops by a jagged amount (bigger bites amidships), hull flares a little
  const jag = (t) => { const i = Math.round(t * N * 1.7); return (hash(i) * 0.9 + (hash(i + 50) > 0.7 ? 0.7 : 0)) * (0.4 + Math.sin(t * Math.PI) * 0.8); };
  const ring = (t) => { const w = shape.halfW(t) * 1.02, yt = shape.top(t) - jag(t), yk = shape.keel(t), h = yt - yk;
    return [[w * 0.98, yt], [w * 1.04, yt - h * 0.35], [w * 0.8, yt - h * 0.78], [0, yk]]; };
  const hull = merge([loftHull(len, ring, N), sealGeometry(ud, ring)]); // [Raul] closed interior
  // rib cage: bony arcs every section, visible through the spectral planks
  const ribs = [], nr = low ? 6 : 10;
  for (let i = 0; i < nr; i++) {
    const t = 0.08 + i / (nr - 1) * 0.82, w = shape.halfW(t), yt = shape.top(t) + 0.2, yk = shape.keel(t), pts = [];
    for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI; pts.push(new THREE.Vector3(Math.cos(a) * w * 0.94, yk + (yt - yk) * (1 - Math.pow(Math.sin(a), 1.4)) + Math.sin(a) * 0.05, zAt(t))); }
    ribs.push(place(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), low ? 8 : 14, 0.1, 4, false)));
  }
  // keelson spine
  const sp = []; for (let i = 0; i <= 10; i++) { const t = 0.05 + i / 10 * 0.9; sp.push(new THREE.Vector3(0, shape.keel(t) + 0.15, zAt(t))); }
  ribs.push(place(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp), 16, 0.14, 4, false)));
  const out = { hull, ribs: merge(ribs) }; _geo.set(key, out); return out;
}
// waterline mist: soft puffs that rise, swell and stream aft with the ship's own speed (GPU-animated)
const _mistMat = new THREE.ShaderMaterial({
  uniforms: { uT: wind.uTime, uSpeed: { value: 0 }, uAlive: { value: 1 }, uBox: { value: new THREE.Vector3() } },
  vertexShader: `attribute vec3 seed; uniform float uT; uniform float uSpeed; uniform float uAlive; uniform vec3 uBox; varying float vA; varying float vPhase;
    void main(){ float life = fract(uT * (0.08 + seed.z * 0.06) + seed.x);
      float side = fract(seed.x * 17.3) < 0.5 ? -1.0 : 1.0;
      vec3 p = vec3(side * uBox.x * (0.45 + life * 0.5), 0.2 + life * 2.2, (seed.y * 2.0 - 1.0) * uBox.y * 0.5 - life * uSpeed * uBox.y * 0.6);
      p.x += sin(uT * 0.7 + seed.x * 20.0) * 0.6;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vPhase = seed.x * 23.0 + uT * 1.3;
      vA = sin(life * 3.14159) * 0.26 * uAlive;
      gl_PointSize = (3.5 + life * 5.0) * 120.0 / max(1.0, -mv.z) * (1.0 + seed.z);
      gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying float vA; varying float vPhase;
    void main(){
      vec2 p = gl_PointCoord - 0.5;
      float soft = 1.0 - smoothstep(0.04, 0.5, length(p));
      float curve = p.y - 0.09 * sin(p.x * 7.1 + vPhase) - 0.035 * sin(p.x * 18.0 - vPhase);
      float strand = exp(-abs(curve) * 21.0);
      float a = vA * soft * (0.28 + 0.72 * strand);
      if (a < 0.006) discard;
      gl_FragColor = vec4(mix(vec3(0.09, 0.64, 0.67), vec3(0.53, 1.0, 0.65), strand), a); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
const _mistGeo = new Map();
function mist(ud, low, F) {
  const n = low ? 12 : 36;
  if (!_mistGeo.has(n)) { const g = new THREE.BufferGeometry(), s = new Float32Array(n * 3); for (let i = 0; i < s.length; i++) s[i] = hash(i + 7);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 3)); _mistGeo.set(n, g); }
  const m = _mistMat.clone(); m.uniforms.uT = wind.uTime; m.uniforms.uBox.value.set(ud.beam, ud.len, 0);
  F.uSpeed = m.uniforms.uSpeed; F.uAlive = m.uniforms.uAlive;
  const p = new THREE.Points(_mistGeo.get(n), m); p.frustumCulled = false; p.renderOrder = 4; p.userData.sharedGeo = true;
  p.userData.dispose = () => { delete p.userData.dispose; m.dispose(); };
  return p;
}
let _hullMat = null, _drownedHullMat = null, _ribMat = null;
function spectralHull(detail) {
  const m = toon(detail ? 0x253248 : 0x3f6e5c, null, { side: THREE.DoubleSide });
  m.userData.shipMotion = true;
  injectShine(m,detail ? DROWNED_HULL : SPECTRAL, {}, detail ? 'drowned-hull' : 'pvp-ghost');
  const shine = m.onBeforeCompile;
  m.onBeforeCompile = (s,r) => {
    shine(s,r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGhostP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGhostP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGhostP; uniform vec2 uShipMotion;');
  };
  return m;
}
export function ghostPartsOverride(ship, ctx) {
  const low = ctx.quality === 'low', F = fxOf(ship);
  const art = !!(ctx.ud.art || ctx.ud.captainRoute);
  if (!art) { ctx.hide(ctx.base.hull); ctx.hide(ctx.base.hullOutline); }
  _hullMat = _hullMat || spectralHull(false);
  const hullMat = !low && art ? (_drownedHullMat ||= spectralHull(true)) : _hullMat;
  _ribMat = _ribMat || (() => { const m = toon(0x2a3a32, null); m.emissive = new THREE.Color(0x0f4a2a); m.emissiveIntensity = 0.5; return m; })();
  if (art) { if (ctx.base.hull) ctx.base.hull.material = hullMat; }
  else { const G = geos(ctx.ud, low); meshOf(G.ribs, _ribMat, ctx, { outline: low ? 0 : 0.04 });
  meshOf(G.hull, hullMat, ctx, { outline: low ? 0 : 0.05 }); }
  ship.traverse(o => {
    if (!o.isMesh) return;
    const m=o.material;
    if(m?.customProgramCacheKey?.()?.startsWith('sail')) o.material=tornSail(m,low);
  });
  ctx.add(mist(ctx.ud, low, F), ship); // on the ship (level with the water), not the bobbing body
  signatureWake(ship, ctx, { c0: 0xb0ffd8, c1: 0x20ff80, n: 40, size: 360, rise: 2.4 }); // rising will-o'-wisp wake
  liftRig(ctx, { lift: 0.5, sx: 1.08, sy: 1.18, sz: 1.08 });
}
// per-frame (local + remote): mist streams aft with this ship's speed, fades out when it sinks. No-op on other skins.
export function ghostTick(mesh, { speed = 0, alive = true, dt = 1 / 60 } = {}) {
  if (mesh?.userData?.skinId !== 'ghost') return;
  const F = mesh.userData.pvpFx; if (!F?.uSpeed) return;
  const k = Math.min(1, Math.abs(speed) / 10), e = Math.min(1, dt * 3);
  F.uSpeed.value += (k - F.uSpeed.value) * e; F.uAlive.value += ((alive ? 1 : 0) - F.uAlive.value) * e;
}
export const GHOST_PVP = { id: 'ghost', killsRequired: GHOST_KILLS, partsOverride: ghostPartsOverride, tick: ghostTick };
export default GHOST_PVP;
