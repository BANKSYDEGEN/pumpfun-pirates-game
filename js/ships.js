import {fitBattery, cutGunPorts} from './gunDeck.js';
import { clearStandardShipPaint } from './shipPaintLocal.js';
import {spareBoardingGunSlot} from './boardingGunSlot.js';
import { cutDeck, boardingPlankY } from './shipAccess.js';
// Procedural hulls, deck structures, canvas and rigging.
import { SHIP_MERGE, mergeShipBody, atlasCandidate, shipAtlas, releaseShadowProxies } from './staticMerge.js';
import { unmarkLocalIn } from './pirateGear.js'; // [shop-exit-crash] disposeShip drops the old captain from the local-gear list
import { trimCanvas, dressPlanks, fitCourse } from './fleetLivery.js';
import * as THREE from 'three';
import { squarePlan, sailPoint, YARD_Z } from './sailPlan.js';
import { fitShrouds } from './standingRig.js';
import { deckGun, gunDimensions, framePorts } from './navalGuns.js';
export { CANNON } from './navalGuns.js';
import { captainRoute } from './captainRoute.js';
import { buildCaptainDeck } from './captainDeck.js';
import { currentFlow } from './shipMotion.js';
import { plankSection, hullCarvings, shellX } from './hullDetails.js';
import { addCrew, dressCrew, addLookout, crewLodOf, setWalkLanes } from './crew.js'; // [Raul] deck crew
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { floatify } from './geoFloat.js'; // [asset-diet] t2514u
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon, glowMat, outlineFor, deckPlankTexture, clothTexture } from './toon.js';
import { shipWood as woodTexture, shipBrass as goldTexture, shipIron as metalTexture, flaxCanvas, saltDeck, proceduralDeckTexture } from './shipFinish.js';
import { KIT, kitOn, geo as kitGeo, dressMaterial, dressWoodFinish, aoTwin } from './shipKit.js'; // [Timothy] Blender ship art kit (visual only)
import { gfxFlags } from './phoneMode.js';
import {weatherDeckTint} from './shipJoinery.js';
const MEAN_RGB = new WeakMap(); // [perf2] texture image -> its mean RGBA (flatten)

// shared wind clock for the sail vertex ripple (main loop sets value)
export const wind = { uTime: { value: 0 } };

// ---------- flag textures ----------
export function makeSkullTexture(skullImg, { w = 512, h = 340, bg = '#0b0b0b', pad = 0.12, border = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.06; g.fillStyle = '#fff';
  for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 1);
  g.globalAlpha = 1;
  if (border) { g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); }
  // the REAL childlike skull logo (image file), never redrawn
  const s = Math.min(w, h) * (1 - pad * 2);
  const ar = skullImg.width / skullImg.height;
  const sw = ar >= 1 ? s : s * ar, sh = ar >= 1 ? s / ar : s;
  g.drawImage(skullImg, (w - sw) / 2, (h - sh) / 2, sw, sh);
  // frayed fly edge
  g.fillStyle = bg; for (let y = 0; y < h; y += 18) { g.beginPath(); g.moveTo(w, y); g.lineTo(w - 10 - (y % 36 ? 6 : 0), y + 9); g.lineTo(w, y + 18); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// Shared by the patrol fleet and the eight-gun Pilly Island battery.
export {makePillTexture} from './commodoreCloth.js';

// ---------- color schemes ----------
export const SCHEMES = {
  player: { seed: 11, wood: 0x78432b, body: 0x673821, band: 0x2c1f17, stripe: 0xa1743d, band2: 0x813d24, tar: 0x281d16, trim: 0xd2a257, artTrim: 0xd2a257, sail: 0xe0cda7, patch: [0xc4ab86, 0xd0bf93], hem: 0x956939, lantern: 0xffb04a, window: 0xffc46a },
  slime: { seed: 21, wood: 0x76502f, band: 0x2f9e4f, stripe: 0xf2f2f2, band2: 0x1f6b37, tar: 0x2a2018, trim: 0xd9c38a, sail: 0xe6e0cc, patch: [0xb9e8c4, 0xcfc7ae], hem: 0x5d7a4a, lantern: 0x9cffb5, window: 0x9cffb5 },
  grape: { seed: 31, wood: 0x6e4a33, band: 0x5b3591, stripe: 0x4ee37a, band2: 0x3b2266, tar: 0x221a22, trim: 0xc9b07a, sail: 0xd9e6cf, patch: [0xb79ad8, 0xbfd2b1], hem: 0x4b3a66, lantern: 0xc9a2ff, window: 0xc9a2ff },
  reef: { seed: 41, wood: 0x7a5636, band: 0x1d8686, stripe: 0xffe2a8, band2: 0x125a5a, tar: 0x1b2022, trim: 0xe0c27a, sail: 0xefe9da, patch: [0x9fd8cf, 0xd8cdb2], hem: 0x2d5a5a, lantern: 0x8ff7ff, window: 0x9cffb5, stripes: 0x4ee37a },
  boss: { seed: 51, wood: 0x4a3226, band: 0x15201a, stripe: 0x4ee37a, band2: 0x5b0f2a, tar: 0x140f0d, trim: 0x4ee37a, sail: 0x1f2b24, patch: [0x0f3a22, 0x3a1a26], hem: 0x4ee37a, lantern: 0x5cff8f, window: 0x7dffa8, stripes: 0x2d6b43 },
  // New Harbor Commodore and its earned cosmetic; Storm boss retains its existing scheme.
  commodore: { seed: 51, wood: 0x123c34, body: 0x102c2c, band: 0x081d23, stripe: 0xf1c470, band2: 0x15634e, tar: 0x091519, trim: 0xe4ad53, artTrim: 0xe4ad53, sail: 0x104b40, patch: [0x103d36, 0x15574a], hem: 0xdfb669, lantern: 0x69f9b1, window: 0xffca74, stripes: 0x154437 },
};
export const ENEMY_SCHEMES = ['slime', 'grape', 'reef'];
// [enemy variety] extra enemy builds: rammer (black hull, blood-red sails, iron bands) and runner (cream-gold sails, gold trim)
SCHEMES.rammer = { seed: 61, wood: 0x3b2a22, band: 0x121212, stripe: 0xfa0d0d, band2: 0x7a0a0a, tar: 0x120c0a, trim: 0x9aa6b8, sail: 0x9e1414, patch: [0x5e0e0e, 0x2a1414], hem: 0x161616, lantern: 0xff5a3a, window: 0xff7a4a };
SCHEMES.runner = { seed: 71, wood: 0x8a6038, band: 0xffcd77, stripe: 0x161616, band2: 0xb8862f, tar: 0x2a1c10, trim: 0xffcd77, sail: 0xf3dc9e, patch: [0xffcd77, 0xe8cf95], hem: 0xb8862f, lantern: 0xffe08a, window: 0xffe08a, stripes: 0xffcd77 };

const _kits = new Map();
const fixedMastTiles = new Map();
function mastTexture() {
  // Fixed grain across kits. The Low merge reads the rotated canvas back as
  // a 1x1 color; keep its vertical output CPU-backed too, or a GPU copy can
  // still queue a synchronous readback. High keeps its original art path.
  let base=fixedMastTiles.get(LITE);
  if(!base){base=woodTexture({ base: 0x714128, rows: 1, seed: 61, w: 512, h: 128, nails: false, vertical: true, solid: true, cpuVertical:LITE });fixedMastTiles.set(LITE,base);}
  const tile = new THREE.CanvasTexture(base.image);
  tile.name = base.name;
  tile.colorSpace = base.colorSpace;
  tile.anisotropy = base.anisotropy;
  tile.wrapS = base.wrapS;
  tile.wrapT = base.wrapT;
  return tile;
}
function* kit(name, mainSailMap, art = false) {
  art = art && kitOn(); // [Timothy] art: the Blender kit look (player ships); false = the original procedural look
  const finish = art && gfxFlags.ultra && !KIT.lo;
  const k = name + (LITE ? '+low' : '') + (mainSailMap && name !== 'player' ? '+main' : '') + (art ? '+art' : '') + (finish ? '+finish' : '');
  if (_kits.has(k)) return _kits.get(k);
  const S = SCHEMES[name];
  const body = S.body ?? (art && S.artBody != null ? S.artBody : art ? new THREE.Color(S.wood).lerp(new THREE.Color(0x17110d), 0.6).getHex() : S.wood); // [Timothy v2] every skin on the new hull: dark body, its own bright bands / trim on top // [Timothy v2] the Blender-kit player hull: dark tarred body (classic) under a bright painted gun-port band
  const hullTex = art ? woodTexture({ base: body, rows: 20, seed: S.seed, w: 512, h: 512, bands: [
    { from: 0, to: 0.05, color: S.band, flat: true }, { from: 0.05, to: 0.25, color: S.band2, stripe: S.stripe, flat: true }, { from: 0.25, to: 0.3, color: S.band, flat: true },
    { from: 0.3, to: 0.35, color: S.stripe, flat: true }, { from: 0.8, to: 0.85, color: S.band, stripe: S.stripe, flat: true }, { from: 0.85, to: 1.01, color: S.tar },
  ] }) : woodTexture({ base: S.wood, rows: 10, seed: S.seed, bands: [
    { from: 0, to: 0.2, color: S.band, stripe: S.stripe, flat: true }, { from: 0.2, to: 0.3, color: S.band2, flat: true }, { from: 0.82, to: 1.01, color: S.tar },
  ] });
  yield;
  const cabinTex = woodTexture({ base: S.wood, rows: 6, seed: S.seed + 1, bands: [{ from: 0, to: 0.17, color: S.band, flat: true }] });
  yield;
  const deckTex = art ? saltDeck(deckPlankTexture(true)) : proceduralDeckTexture(() => saltDeck(deckPlankTexture(false))); // single shared deck albedo; same UVs and existing normal map
  const sailTex = name === 'player' ? flaxCanvas() : clothTexture({ base: S.sail, seed: S.seed + 2, patchColors: S.patch, border: S.hem, stripes: S.stripes ? { color: S.stripes, n: 6 } : null });
  const paintId = name==='player' ? 'classic' : name.replace(/^skin_/,'').replace(/_moonlit$/,'');
  // flaxCanvas is shared across renderer presets. Only trim its master once.
  if(!sailTex.userData.fittedClews){
    trimCanvas(sailTex,paintId);
    sailTex.userData.fittedClews=true;
  }
  if(art || name==='commodore') dressPlanks(hullTex,paintId,false);
  // Keep the black skull flag independent of the unpainted working canvas.
  if (name === 'player') mainSailMap = null;
  yield;
  const ironTex = metalTexture({ base: name === 'boss' || name === 'commodore' ? 0x1e2a24 : 0x2b2f36, highlight: name === 'commodore' ? 0x92b6a2 : name === 'boss' ? 0x6fe39a : 0x9aa6b8, cpu: art && LITE });
  const goldTex = goldTexture({ base: art ? (S.artTrim ?? (name.startsWith('skin_') ? S.trim : null) ?? 0xffcd77) : S.trim, cpu: art && LITE }); // [Timothy v2] use the authored trim on each hull
  const kitObj = {
    S,
    hull: toon(0xffffff, hullTex, { side: THREE.DoubleSide }),
    cabin: toon(0xffffff, cabinTex),
    deck: toon(weatherDeckTint(name), deckTex), // shared grain and normals; per-livery pigment only
    mast: toon(0xffffff, mastTexture()),
    iron: Object.assign(toon(0xffffff, ironTex), { name: 'ship-iron' }), // [Raul] named: tools/ship_tests/crew_walk.py finds the guns by it
    gold: toon(0xffffff, goldTex),
    dark: toon(0x1a1410),
    rope: new THREE.LineBasicMaterial({ color: 0x392818, transparent: true, opacity: 0.95 }),
    sail: sailMaterial(sailTex, THREE.FrontSide, art ? 1 : 0),
    sailBack: sailMaterial(mirror(sailTex), THREE.BackSide, art ? 1 : 0),
    main: mainSailMap ? sailMaterial(mainSailMap, THREE.FrontSide, art ? 1 : 0) : null,
    mainBack: mainSailMap ? sailMaterial(mirror(mainSailMap), THREE.BackSide, art ? 1 : 0) : null,
    lantern: glowMat(S.lantern, 2.6),
    window: glowMat(S.window, 1.9),
  };
  yield;
  if (art) { // [Timothy v2] upper works (castles, bulwarks): gold cap moulding, red frieze, dark planking, gold mid moulding (v = metres below the rail / 3.2)
    kitObj.upper = toon(0xffffff, woodTexture({ base: body, rows: 16, seed: S.seed + 5, w: 512, h: 512, bands: [
      { from: 0, to: 0.0625, color: S.stripe, flat: true }, { from: 0.0625, to: 0.1875, color: S.band2, stripe: S.stripe, flat: true },
      { from: 0.5, to: 0.5625, color: S.stripe, flat: true }, { from: 0.875, to: 0.9375, color: S.band, flat: true }] }), { side: THREE.DoubleSide });
    dressPlanks(kitObj.upper.map,paintId,true);
    kitObj.lid = toon(S.band2); // gun-port lids, painted inside
    kitObj.winArt = glowMat(S.artWindow ?? S.window, S.artGlowK ?? 1.2); kitObj.lanArt = glowMat(S.artLantern ?? S.lantern, 1.6 * (S.artGlowK ? S.artGlowK / 1.2 : 1)); // softer glow: the bloom no longer washes the dark transom out
  }
  yield;
  if (art) { // [Timothy] baked plank / cloth detail multiplied into the scheme's own paint + baked normal maps; kit meshes get AO twins
    const K = kitObj;
    dressMaterial(K.hull, 'hull', { strength: 1.1 }); dressMaterial(K.deck, 'deck', { strength: 0.9, cpuRead: LITE }); dressMaterial(K.cabin, 'deck', { strength: 0.8, cpuRead: LITE });
    for (const m of [K.sail, K.sailBack, K.main, K.mainBack]) if (m) {
      yield;
      dressMaterial(m, 'sail', { strength: 0.8 });
    }
    dressMaterial(K.upper, 'hull', { strength: 0.9 });
    dressWoodFinish(K.hull, 'hull', finish);
    for (const m of [K.deck, K.cabin, K.upper]) dressWoodFinish(m, 'timber', finish);
    K.ironK = aoTwin(K.iron, 'iron'); K.woodK = aoTwin(K.cabin, 'wood'); K.goldK = aoTwin(K.gold, 'gold'); K.darkK = aoTwin(K.dark, 'dark');
    K.ropeK = aoTwin(toon(0x8a6a44), 'rope');
    K.ratline = ratlineMat();
    K.art = true;
  }
  for (const n of LITE ? ['mast','iron','dark','ironK','darkK','ropeK'] : ['mast','dark','darkK','ropeK']) if (kitObj[n]) kitObj[n].userData.atlasOK = true; // [perf4] js/staticMerge.js shipAtlas (gold / lid / upper stay: skins recolour them via kitMats)
  if (art) for (const m of Object.values(kitObj)) if (m?.isMaterial && m.customProgramCacheKey?.() !== 'sail') m.userData.art = true; // [Timothy v2] skins tone their glow down on the big flat castle walls
  // A synchronous spawn can finish the same kit while a skin change yields.
  if (_kits.has(k)) return _kits.get(k);
  _kits.set(k, kitObj);
  return kitObj;
}
// [Timothy] shrouds + ratlines: one alpha-tested quad per mast side (3 shrouds converging on the masthead, tarred ratlines across)
let _ratMat = null;
function ratlineMat() {
  if (_ratMat) return _ratMat;
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d');
  const x=[4,64,124];
  for (const u of x) {
    const rope=g.createLinearGradient(u-3,0,u+3,0);
    rope.addColorStop(0,'#625346');rope.addColorStop(.42,'#fff3cf');rope.addColorStop(1,'#8e735d');
    g.fillStyle=rope;g.fillRect(u-3,0,6,512);
  }
  for (let i=1;i<26;i++) {
    const y=i*512/26;
    g.strokeStyle='#c7b297';g.lineWidth=2.1;
    g.beginPath();g.moveTo(x[0],y);
    for(let k=1;k<3;k++)g.quadraticCurveTo((x[k]+x[k-1])/2,y+1.9,x[k],y);
    g.stroke();
    g.fillStyle='#9b7b61';
    for(const u of x)g.fillRect(u-4,y-2,8,4);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  _ratMat = toon(0x75553a, t, { side: THREE.DoubleSide, alphaTest: 0.45, transparent: false });
  _ratMat.name = 'kit-ratlines';
  return _ratMat;
}
export function mirror(t) { const m = t.clone(); m.wrapS = THREE.RepeatWrapping; m.repeat.x = -1; m.offset.x = 1; m.needsUpdate = true; return m; }
// [Timothy v2] edge > 0: a contrasting bolt-rope border + reef band painted in the shader (light rope on dark cloth, dark rope on
// light cloth), so it follows every skin / Squads tint for free. Same program for all sails (edge is a uniform, key stays 'sail').
export function sailMaterial(map, side = THREE.FrontSide, edge = 0) {
  const m = toon(0xffffff, map, { side });
  const uEdge = { value: edge }; m.userData.uEdge = uEdge;
  m.onBeforeCompile = (s) => {
    s.uniforms.uWindT = wind.uTime; s.uniforms.uEdge = uEdge;
    s.uniforms.uCanvasMotion = { value: new THREE.Vector2() };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uEdge;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef USE_MAP
        if (uEdge > 0.0) { vec2 q = vMapUv; float e = min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y));
          float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          vec3 rope = lum < 0.42 ? vec3(0.36, 0.25, 0.14) : vec3(0.17, 0.11, 0.065);
          float b = 1.0 - smoothstep(0.003, 0.009, e);                                  // bolt rope
          float r = (1.0 - smoothstep(0.001, 0.003, abs(q.y - 0.79))) * step(0.04, e);     // reef band near the head
          diffuseColor.rgb = mix(diffuseColor.rgb, rope, clamp(b + r * 0.36, 0.0, 1.0) * uEdge * 0.78); }
        #endif`);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWindT; uniform vec2 uCanvasMotion; attribute float aSheet;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { float ux = uv.x * 2.0 - 1.0, cx = 1.0 - ux * ux; /* [v112] was pow(negative, 2.0): undefined in GLSL (NaN on many GPUs) */ float hang = aSheet * (1.0 - uv.y);
          float ph = uWindT * 2.3 + modelMatrix[3].x * 0.05 + modelMatrix[3].z * 0.05;
          float drive = uCanvasMotion.x, rudder = uCanvasMotion.y;
          #ifdef USE_MORPHTARGETS
            hang *= 1.0 - morphTargetInfluences[0];
          #endif
          float fill = cx * hang * (0.27 * drive + 0.09 * ux * rudder);
          float ripple = sin(uv.y * 4.0 + ph + uv.x * 2.5) * 0.16 + sin(ph * 1.7 + uv.x * 7.0) * 0.05;
          transformed.z += fill + cx * hang * ripple * (1.0 + 0.32 * drive);
          transformed.x -= rudder * hang * cx * (0.10 + 0.08 * drive); }`);
  };
  m.customProgramCacheKey = () => 'sail';
  return m;
}

// ---------- geometry ----------
// Ship forward = local +Z, up = +Y, port (left) = +X, starboard (right) = -X. t=0 stern, t=1 bow.
function hullShape(len, beam, depth, quarters) {
  const halfW = (t) => t < 0.4 ? beam / 2 * (0.8 + 0.2 * Math.sin((t / 0.4) * Math.PI / 2)) : Math.max(0.06, beam / 2 * Math.pow(Math.max(0, Math.cos(((t - 0.4) / 0.6) * Math.PI / 2)), 0.68));
  const sheer = (t) => depth * (0.5 + 0.5 * Math.pow((t - 0.47) * 2, 2)) + (t < 0.2 ? depth * 0.42 * (1 - t / 0.2) : 0) + (t > 0.85 ? depth * 0.25 * (t - 0.85) / 0.15 : 0);
  const keel = (t) => -depth * 0.58 * (1 - 0.72 * Math.pow(Math.max(0, (t - 0.68) / 0.32), 1.6)) * (t < 0.05 ? 0.85 : 1);
  // The room lives below the quarterdeck. End the sheer at the companionway
  // so the deck planks, armour and closed hull cap all finish below the sill.
  const top = quarters ? t => sheer(Math.max(0.37, t)) : sheer;
  return { halfW, top, keel };
}
// [v97] LONG HULLS: the waist (design t 0.25..0.72, where the guns sit) is stretched by f; bow + stern keep their exact shape.
// Everything is still placed by design t (0 stern .. 1 bow): zMap turns t into the stretched z.
export const STRETCH_T0 = 0.25, STRETCH_T1 = 0.72;
export function zMap(len0, f = 1) {
  const A = STRETCH_T0, B = STRETCH_T1, E = (B - A) * len0 * (f - 1), L = len0 + E;
  return { L, z: (t) => (t < A ? t * len0 : t < B ? A * len0 + (t - A) * len0 * f : t * len0 + E) - L / 2,
    t: (z) => { const u = z + L / 2; return u < A * len0 ? u / len0 : u < A * len0 + (B - A) * len0 * f ? A + (u - A * len0) / (len0 * f) : (u - E) / len0; } }; // [Raul] z -> design t
}
// [Raul] PUMPFUN PIRATES crew walk lanes: straight fore-and-aft paths on the main deck that clear every wall, mast, gun, gunner
// and deck prop by r (the walkers' shader paces o.z +- span / 2 at a fixed x). obs = [[x0, x1, z0, z1], ...] in body space,
// half(z) = the free half-width inside the bulwark. Longest lanes first; lanes that overlap in z keep >= 0.8 m apart in x.
export function walkLanes({ z0, z1, half, obs, n = 3, r = 0.34, minLen = 1.6 }) {
  const dz = 0.1, xs = [], cand = [];
  for (let x = -3.5; x <= 3.5001; x += 0.25) xs.push(+x.toFixed(2));
  const free = (x, z) => Math.abs(x) + r <= half(z) && !obs.some(o => x > o[0] - r && x < o[1] + r && z > o[2] - r && z < o[3] + r);
  for (const x of xs) { let a = null, last = null;
    for (let z = z0; z <= z1 + 1e-6; z += dz) { const f = free(x, z);
      if (f) { if (a === null) a = z; last = z; }
      if ((!f || z + dz > z1 + 1e-6) && a !== null) { if (last - a >= minLen) cand.push({ x, a, b: last }); a = null; } } }
  cand.sort((p, q) => (q.b - q.a) - (p.b - p.a) || Math.abs(p.x) - Math.abs(q.x));
  const out = [];
  for (const c of cand) { if (out.length >= n) break; if (out.some(o => Math.abs(o.x - c.x) < 0.8 && c.a < o.b + r && o.a < c.b + r)) continue; out.push(c); }
  if (out.length < n && minLen > 0.05) out.push(...walkLanes({ z0, z1, half, obs: [...obs, ...out.map(o => [o.x - 0.5, o.x + 0.5, o.a - 0.3, o.b + 0.3])], n: n - out.length, r, minLen: 0 }).map(o => ({ ...o, b: o.a }))); // no room left: stand still on a free spot
  return out;
}
// [Raul] BANKSY: no crew inside a cannon, barrel, wall or deck part on any hull. Places every gunner by HIS gun (behind the breech
// on the gun's line, else beside the breech fore / aft), clear of every gun footprint (carriage + barrel), mast, deck part (extra =
// js/upgradeVisuals.js upgrade parts: magazine, mortar, 4th mast, racks, lockers) and the other gunners; then fresh walker lanes and
// idle deck spots round all of it. Patches the crew mesh in place (same geometry, same draw call) + the crew anchors.
// The merged crew's station ID is numeric and bounded on canonical
// ships. Use two tiny side tables so moving hundreds of thousands of
// origins does not allocate a temporary string for each gunner vertex.
// Foreign station keys retain the previous exact string-key lookup.
export function patchCrewGunnerOrigins(O,I,slots){
  const port=new Array(64).fill(null),star=new Array(64).fill(null);
  let dense=true;
  for(const g of slots){
    if(!Number.isInteger(g.i)||g.i<0||g.i>=64){dense=false;break;}
    (g.sx>0?port:star)[g.i]=g;
  }
  if(dense){
    for(let v=0;v<I.count;v++)if(I.getX(v)===0){
      const station=Math.round(I.getW(v));
      if(!(station>=0&&station<64))continue;
      const g=(I.getY(v)>0?port:star)[station];
      if(g&&Math.abs(O.getY(v)-g.y)<.01){O.setX(v,g.gx);O.setZ(v,g.gz);}
    }
  }else{
    const key=(sx,i)=>`${sx>0?1:-1}:${i}`,M=new Map(slots.map(g=>[key(g.sx,g.i),g]));
    for(let v=0;v<I.count;v++)if(I.getX(v)===0){
      const g=M.get(key(I.getY(v),Math.round(I.getW(v))));
      if(g&&Math.abs(O.getY(v)-g.y)<.01){O.setX(v,g.gx);O.setZ(v,g.gz);}
    }
  }
}
export function placeCrew(ship, extra = []) {
  const u = ship.userData, W = u.walkInfo, S = u.gunSlots || []; if (!W) return null;
  const CR = 0.3, hit = (x, z, B, r = CR) => B.some(o => x > o[0] - r && x < o[1] + r && z > o[2] - r && z < o[3] + r);
  const G = S.map(g => { const a = g.inner, b = g.x + g.sx * 1.2; return [Math.min(a, b), Math.max(a, b), g.z - g.r, g.z + g.r]; });
  const stat = [...W.base, ...extra], bad = [];
  const hatch=u.captainRoute?.plan?.hold?.stairs;
  if(hatch)stat.push([hatch.x-hatch.hx-.20,hatch.x+hatch.hx+.06,hatch.z-hatch.hz-.04,hatch.z+hatch.hz+.04]);
  const cand = S.map(g => { const C = [], nb = S.filter(o => o.sx === g.sx && Math.abs(o.i - g.i) === 1).map(o => (o.z + g.z) / 2);
    for (const d of [0.38, 0.6, 0.85, 1.1]) C.push([g.inner - g.sx * d, g.z]);                                   // behind the breech
    for (const dz of [1, -1]) for (const d of [-0.25, 0.1, 0.4]) C.push([g.inner - g.sx * d, g.z + dz * (g.r + 0.34)]); // beside it
    for (const z of nb) for (const d of [-0.2, 0.15, 0.5, 0.85]) C.push([g.inner - g.sx * d, z]);                // between it and the next
    return C.filter(([x, z]) => !hit(x, z, G) && !hit(x, z, stat) && Math.abs(x) + CR <= W.half(z) + 0.05 && z >= W.z0 - 0.1 && z <= W.z1 + 0.1); });
  // pick one spot per gun (in preference order), gunners >= 0.62 apart: small backtracking search, tightest guns first
  const ord = S.map((_, k) => k).sort((a, b) => cand[a].length - cand[b].length), pick = new Array(S.length).fill(null); let steps = 0;
  const far = (x, z, upto) => { for (let q = 0; q < upto; q++) { const p = pick[ord[q]]; if (p && Math.hypot(p[0] - x, p[1] - z) < 0.62) return false; } return true; };
  const dfs = (q) => { if (q === ord.length) return true; if (++steps > 40000) return false;
    for (const c of cand[ord[q]]) if (far(c[0], c[1], q)) { pick[ord[q]] = c; if (dfs(q + 1)) return true; }
    pick[ord[q]] = null; return cand[ord[q]].length === 0 && dfs(q + 1); };
  if (!dfs(0)) for (let q = 0; q < ord.length; q++) { pick[ord[q]] = cand[ord[q]].find(c => far(c[0], c[1], q)) || null; } // greedy fallback
  S.forEach((g, k) => { const c = pick[k]; if (!c) bad.push(g.i * g.sx); const [x, z] = c || [g.inner - g.sx * 0.38, g.z]; g.gx = x; g.gz = z; });
  const A = u.anchors || [];
  for (const g of S) { const a = A.find(a => a.role === 'gunner' && a.index === g.i && (a.side === 'port') === (g.sx > 0)); if (a) { a.pos.x = g.gx; a.pos.z = g.gz; if (a.node) a.node.position.copy(a.pos); } }
  const lod = crewLodOf(u.body); // (also inside a premium skin's pvpLift group)
  if (lod?.userData.seats) { const seats = lod.userData.seats, geo = lod.children[0].geometry, O = geo.attributes.aOrigin, I = geo.attributes.aInfo;
    const key = (sx, i) => `${sx > 0 ? 1 : -1}:${i}`, M = new Map(S.map(g => [key(g.sx, g.i), g]));
    for (const c of seats) if (c.info[0] === 0&&!c.lower) { const g = M.get(key(c.info[1], c.info[3])); if (g) c.o = [g.gx, c.o[1], g.gz]; }
    patchCrewGunnerOrigins(O,I,S);
    O.needsUpdate = true; }
  const obs = [...stat, ...G, ...S.map(g => [g.gx - 0.32, g.gx + 0.32, g.gz - 0.32, g.gz + 0.32])];
  const lanes = W.n===0 ? [] : walkLanes({ ...W, obs }); setWalkLanes(u.body, lanes);
  A.filter(a => a.role === 'deck' && a.index < 4).forEach(a => { const l = lanes[a.index]; if (l) { a.pos.set(l.x, W.deckY((l.a + l.b) / 2), (l.a + l.b) / 2); if (a.node) a.node.position.copy(a.pos); } });
  A.filter(a => a.role === 'deck' && a.index >= 4).forEach(a => { if (!hit(a.pos.x, a.pos.z, extra)) return; const sx = Math.sign(a.pos.x) || 1; // castle idle spots off the deck parts (bow chasers)
    for (const dz of [0, -0.4, 0.4, -0.8]) for (const dx of [0, 0.4, -0.4, 0.8, -0.8]) { const x = a.pos.x + sx * dx, z = a.pos.z + dz;
      if (!hit(x, z, extra) && Math.abs(x) + CR <= W.half(z) + 0.2) { a.pos.x = x; a.pos.z = z; if (a.node) a.node.position.copy(a.pos); return; } } bad.push('deck' + a.index); });
  u.walkLanes = lanes; u.deckObs = obs; u.crewBad = bad;
  return lanes;
}
export const relaneCrew = placeCrew; // (old name)
// sample stations: denser in the stretched waist so long hulls stay smooth
const stations = (N, f) => { if (f <= 1.001) return [...Array(N + 1)].map((_, i) => i / N);
  const extra = Math.round((f - 1) * 10), out = []; const n = N + extra;
  for (let i = 0; i <= n; i++) out.push(i / n); return out; };
// The game datum stays at the old sheer. The outside planking stops at
// the gunport sill, leaving a clear opening all the way through the rail.
const sillDrop=t=>.30*Math.max(0,Math.min(1,(t-.35)/.03,(.875-t)/.035));
// Shared authored exterior profile, used by detailed and compact fleet hulls.
// Unit scale is physical render transform, not weapon hitbox length.
export function shipSwimProfile({len,beam,depth,stretch=1,quarters=false,boarding=null,scale=1}){
  const shape=hullShape(len,beam,depth,quarters),ZM=zMap(len,stretch);
  const raw={shape,tAt:ZM.t,z0:ZM.z(0),z1:ZM.z(1),maxHalfWidth:Math.max(.06,beam*.5),maxReach:Math.hypot(ZM.L*.5,beam*.5,depth)*1.36,
    rim:(t,z)=>shape.top(t)-(boarding&&Math.abs(z-boarding.z)<=boarding.half+1e-6?.516:quarters?sillDrop(t):0)};
  if(scale===1)return raw;
  return {shape:{halfW:t=>shape.halfW(t)*scale,top:t=>shape.top(t)*scale,keel:t=>shape.keel(t)*scale},tAt:z=>raw.tAt(z/scale),z0:raw.z0*scale,z1:raw.z1*scale,
    maxHalfWidth:raw.maxHalfWidth*scale,maxReach:raw.maxReach*scale,rim:(t,z)=>raw.rim(t,z/scale)*scale};
}

function hullGeometry(len, beam, depth, zf = (t) => (t - 0.5) * len, f = 1, art = false, quarters = false, boarding = null) {
  const { halfW, top, keel } = hullShape(len, beam, depth, quarters);
  const TS = stations(22, f);
  if (art || quarters) {
    for (const t of [0.2, 0.25, .35, .38, .72, .84, .85, .875, .968, .988]) {
      if (!TS.some(u => Math.abs(u - t) < 0.002)) TS.push(t);
    }
    TS.sort((a, b) => a - b);
  }
  if(boarding)for(const t of boarding.edges)if(!TS.includes(t))TS.push(t);
  TS.sort((a,b)=>a-b);
  const N = TS.length - 1, M = art && !LITE ? 48 : 16;
  const pos = [], uv = [], idx = [], sections = [];
  for (let i = 0; i <= N; i++) {
    const t = TS[i], z = zf(t), w = halfW(t), yd = top(t), yk = keel(t);
    const ring = [];
    for (let j = 0; j <= M; j++) {
      const phi = (j / M) * Math.PI, c = Math.cos(phi), u = Math.sin(phi);
      const x = w * Math.sign(c) * Math.pow(Math.abs(c), 0.42) * (1 - 0.08 * Math.pow(1 - u, 3));
      const d = boarding&&Math.abs(z-boarding.z)<=boarding.half+1e-6 ? .516 : quarters ? sillDrop(t) : 0;
      const y = yd - d - (yd - d - yk) * Math.pow(u, 1.1);
      ring.push([x, y, z]);
    }
    // arc length from each gunwale down to the keel -> V (painted strakes follow the hull)
    const half = M / 2, arc = [0]; for (let j = 1; j <= half; j++) arc.push(arc[j - 1] + Math.hypot(ring[j][0] - ring[j - 1][0], ring[j][1] - ring[j - 1][1]));
    const section = art && !LITE ? plankSection(ring, arc) : {
      ring, v: ring.map((_, j) => {
        const v = arc[Math.min(j, M - j)] / arc[half];
        return art ? 1 - v : v;
      })
    };
    section.ring.forEach((p, j) => { pos.push(...p); uv.push(z / 5, section.v[j]); });
    sections.push(section.ring);
  }
  const P = sections[0].length;
  for (let i = 0; i < N; i++) for (let j = 0; j < P - 1; j++) { const a = i * P + j, b = a + 1, c = a + P, d = c + 1; idx.push(a, c, b, b, c, d); }
  // Separate flat end faces. The stem retains finite width, even at t=1.
  // Use the same projection at every vertex so the transom grain stays straight.
  for (const i of [0, N]) {
    const ring = sections[i], base = pos.length / 3;
    const yTop = ring[0][1], yBot = ring[(P - 1) / 2][1];
    const emit = ([x, y, z]) => {
      pos.push(x, y, z);
      uv.push(x / beam + 0.5, art ? 0.64 - 0.4 * (yTop - y) / (yTop - yBot) : y / depth);
    };
    emit([0, (yTop + yBot) / 2, ring[0][2]]);
    ring.forEach(emit);
    for (let j = 0; j < P; j++) {
      const a = base + 1 + j, b = base + 1 + (j + 1) % P;
      if (i === 0) idx.push(base, a, b); else idx.push(base, b, a);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  return { geo, sections, shape: { halfW, top, keel } };
}
// [Raul] solid bulwark: a closed panel between the gunwale cap and the top rail (both sides of it render)
function bulwarkGeometry(low, high, sx) {
  const pos = [], idx = [];
  for (let i = 0; i < low.length; i++) { const a = low[i], b = high[i]; pos.push(a.x * 0.985, a.y - 0.04, a.z, b.x + sx * 0.02, b.y - 0.02, b.z); }
  for (let i = 0; i < low.length - 1; i++) { const a = i * 2; if (sx > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(low.flatMap((a) => [a.z / 5, 0.06, a.z / 5, 0.01]), 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function deckGeometry(len, shape, drop, inset = 0.9, wk = null, zf = (t) => (t - 0.5) * len, f = 1, faceUp = false) {
  const TS = stations(22, f), N = TS.length - 1, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = TS[i], z = zf(t), w = shape.halfW(t) * (wk ?? (inset >= 1 ? 1.0 : inset * 0.93)), y = shape.top(t) - drop;
    pos.push(w, y, z, -w, y, z); uv.push(z / 4, w / 1.4, z / 4, -w / 1.4);
  }
  for (let i = 0; i < N; i++) {
    const a = i * 2;
    if (faceUp) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    else idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}
// billowed sail hanging from y=0 (yard) down to -h, curved foot
export function sailGeometry(w, h, billow, seg = [10, 8]) {
  const g = new THREE.PlaneGeometry(w, h, seg[0], seg[1]);
  const { position, uv } = g.attributes;
  // Keep the same attributes on every panel for the mobile sail batch.
  g.setAttribute('aSheet', new THREE.BufferAttribute(new Float32Array(position.count).fill(1), 1));
  for (let i = 0; i < position.count; i++) {
    position.setXYZ(i, ...sailPoint(uv.getX(i) * 2 - 1, 1 - uv.getY(i), w, h, billow));
  }
  g.computeVertexNormals();
  return g;
}
// [Timothy v2] bellied triangular head sail (luff a-b on the stay, foot b-c), cloth pushed to port by `belly` metres at the centre
export function triSail(a, b, c, belly, n = 8) {
  const pos = [], uv = [], idx = [], reef = [], sheet = [], P = (i, j) => i * (i + 1) / 2 + j;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= i; j++) {
    const u = i / n, v = i ? j / i : 0; // u: head -> foot edge, v: along the foot edge (b..c)
    const p = new THREE.Vector3().copy(a).lerp(new THREE.Vector3().copy(b).lerp(c, v), u);
    const w = Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, Math.max(0, v))) * 4 * u * (1 - u) + Math.sin(Math.PI * u) * 0.25 * (1 - Math.abs(v - 0.5) * 2);
    p.x += belly * w;
    sheet.push(4 * v * (1 - v)); // pin the luff to the stay even in a hard turn
    // Gather the free clew towards the stay instead of lowering the stay.
    const q = a.clone().lerp(b, u * (1 - v * 0.5));
    reef.push(...q.sub(p).multiplyScalar(0.90).toArray()); pos.push(p.x, p.y, p.z); uv.push(0.5 + (v - 0.5) * u, 1 - u);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { idx.push(P(i, j), P(i + 1, j), P(i + 1, j + 1)); if (j < i) idx.push(P(i, j), P(i + 1, j + 1), P(i, j + 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aSheet', new THREE.Float32BufferAttribute(sheet, 1));
  g.morphTargetsRelative = true;
  g.morphAttributes.position = [new THREE.Float32BufferAttribute(reef, 3)];
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// [Timothy] white vertex colours for a primitive that joins a kit (vertex-coloured AO) material
const vc = (g) => { g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
const WATER_MASK = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
const cyl = (r1, r2, h, s = 10, open = false) => new THREE.CylinderGeometry(r1, r2, h, s, 1, open);
function lathe(pts, segs = 12) { return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs); }
// Geometry detail tier is set once at boot for the active quality.
let LITE = false; export function setShipDetail(lite) { LITE = !!lite; }
// [v97] gun stations along a side (design t): the same slots in ships.js, upgradeVisuals.js and the crew
export const gunT = (n) => [...Array(n)].map((_, i) => 0.3 + (i / Math.max(1, n - 1)) * 0.34);
// [v97] how much the waist must stretch so n guns a side get >= `gap` m between them (min = a modest stretch for player ships)
export const stretchFor = (n, len, gap = 1.55, min = 1) => Math.max(min, n > 1 ? gap * (n - 1) / (0.34 * len) : 1);
// [v97] the crew outfit each enemy colour scheme wears (reads as "not you")
const SCHEME_OUTFIT = { slime: 'degen', grape: 'kraken', reef: 'navy', boss: 'midnight', commodore: 'midnight', rammer: 'storm', runner: 'coral' };

// collects static parts per material, then merges them into one mesh per material (few draw calls)
// [Raul shop2 fixes] tagged pieces inside a merged mesh (Parts / upgradeVisuals Layer: geometry.userData.tag before the merge) -> index
// ranges { tag: [[start, count], ...] } on the merged geometry, so one piece can be hidden later without a rebuild (setTagHidden)
export function mergedTags(list) {
  const out = {}; let o = 0;
  for (const g of list) { const n = g.index ? g.index.count : g.attributes.position.count;
    if (g.userData?.tag) (out[g.userData.tag] ||= []).push([o, n]);
    for (const [t, rs] of Object.entries(g.userData?.tagRanges || {})) for (const [a, c] of rs) (out[t] ||= []).push([o + a, c]);
    o += n; }
  return Object.keys(out).length ? out : null;
}
const _tagSaved = new WeakMap();   // index attribute -> { tag: saved index slices } (the ink outline shares its mesh's index: done once)
export function setTagHidden(root, tag, hide) {
  const seen = new Set();
  root?.traverse((m) => { const g = m.geometry, R = g?.userData?.tagRanges?.[tag], A = g?.index; if (!R || !A || seen.has(A)) return; seen.add(A);
    const I = A.array; let S = _tagSaved.get(A); if (!S) _tagSaved.set(A, (S = {}));
    if (hide && !S[tag]) { S[tag] = R.map(([a, c]) => I.slice(a, a + c)); for (const [a, c] of R) I.fill(I[a], a, a + c); A.needsUpdate = true; }   // zero-area triangles
    else if (!hide && S[tag]) { R.forEach(([a], k) => I.set(S[tag][k], a)); delete S[tag]; A.needsUpdate = true; } });
}
// Each flattened bucket belongs to this build only. The art/gradient and
// material kits stay shared; only these buckets and their own skin clones retire.
const flatShipMaterials = new WeakMap(), flatMaterialOwners = new WeakMap();
function ownFlatShipMaterial(ship, material) {
  let owned = flatShipMaterials.get(ship);
  if (!owned) flatShipMaterials.set(ship, owned = new Set());
  owned.add(material); flatMaterialOwners.set(material, owned);
}
export function inheritFlatShipMaterial(source, material) {
  const owned = flatMaterialOwners.get(source);
  if (owned) { owned.add(material); flatMaterialOwners.set(material, owned); }
}
class Parts {
  constructor() { this.by = new Map(); this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); }
  add(mat, geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
    const g = geo.index ? geo : geo; // all builders here are indexed
    const m = this._m.compose(new THREE.Vector3(...p), this._q.setFromEuler(this._e.set(...r)), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s])));
    // This private merge input only needs BufferGeometry data, not a primitive constructor.
    const c = new THREE.BufferGeometry().copy(g).applyMatrix4(m);
    for (const k of Object.keys(c.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) c.deleteAttribute(k); // [Timothy] colour = kit AO (kit materials only)
    if (!c.index) { const n = c.attributes.position.count, ix = new (n > 65535 ? Uint32Array : Uint16Array)(n); for (let i = 0; i < n; i++) ix[i] = i; c.setIndex(new THREE.BufferAttribute(ix, 1)); }
    if (!c.attributes.uv) c.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2));
    if (this.curTag) c.userData.tag = this.curTag;   // [Raul shop2 fixes] tagged pieces (mergedTags)
    if (!this.by.has(mat)) this.by.set(mat, []);
    this.by.get(mat).push(c);
  }
  // [Timothy v2] flatten (phone Low): plain toon / glow materials are merged into a few vertex-coloured meshes (outlined toon,
  // plain toon, glow), textures baked to their mean colour (the grain is sub-pixel on a phone). `keep` (base hull, mast: skins
  // look those up), sails, double-sided, transparent and emissive materials stay as they are. Adds the merged outlined
  // material to `outlined`. Same colours, far fewer draw calls.
  flatten(ship, outlined = new Set(), keep = new Set()) { // MEAN_RGB: module-level cache (below)
    const ok = (m) => !keep.has(m) && !m.transparent && m.side === THREE.FrontSide && !m.customProgramCacheKey?.().startsWith?.('sail') &&
      (m.isMeshToonMaterial ? !(m.emissive && m.emissive.getHex()) : m.isMeshBasicMaterial && !m.map);
    const G = { ol: [], toon: [], basic: [] }; let gm = null;
    for (const [mat, list] of [...this.by]) {
      if (!ok(mat)) continue;
      const c = mat.color.clone();
      if (mat.map?.image) try {
        const im = mat.map.image; let d = MEAN_RGB.get(im); // [perf2] mean colour cached per image: was a full-size draw + GPU readback per material per ship (~3-4 s on phones)
        if (!d) { const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cpuMean = mat.map.name === 'ship.brass' || mat.map.name === 'ship.iron' || mat.map.name === 'ship.timber' || mat.map.userData.lowCabin || mat.map.userData.lowDeck; const x = cv.getContext('2d', cpuMean ? { willReadFrequently: true } : undefined); x.drawImage(im, 0, 0, 1, 1); d = x.getImageData(0, 0, 1, 1).data; MEAN_RGB.set(im, d); }
        c.multiply(new THREE.Color().setRGB(d[0] / 255, d[1] / 255, d[2] / 255, THREE.SRGBColorSpace));
      } catch (e) { continue; }
      for (const g of list) {
        const n = g.attributes.position.count, old = mat.vertexColors && g.attributes.color, a = new Float32Array(n * 3);
        if (old) {
          for (let i=0,j=0; i<n; i++,j+=3) {
            a[j]=c.r*old.getX(i);a[j+1]=c.g*old.getY(i);a[j+2]=c.b*old.getZ(i);
          }
        } else {
          for (let j=0; j<a.length; j+=3) { a[j]=c.r;a[j+1]=c.g;a[j+2]=c.b; }
        }
        g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      }
      if (mat.isMeshToonMaterial) { (outlined.has(mat) ? G.ol : G.toon).push(...list); gm = gm || mat.gradientMap; } else G.basic.push(...list);
      this.by.delete(mat);
    }
    // every merged list needs the same attributes: drop any stray ones, add missing uv
    const norm = (L) => L.forEach(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals(); });
    if (G.ol.length) { norm(G.ol); const m = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: gm }); m.name = 'flat-ol'; ownFlatShipMaterial(ship, m); this.by.set(m, G.ol); outlined.add(m); }
    if (G.toon.length) { norm(G.toon); const m = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: gm }); m.name = 'flat'; ownFlatShipMaterial(ship, m); this.by.set(m, G.toon); }
    if (G.basic.length) { norm(G.basic); const m = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }); m.name = 'flat-glow'; ownFlatShipMaterial(ship, m); this.by.set(m, G.basic); }
    return this;
  }
  build(parent, outlined = new Set(), thickness = 0.05, shadows = false) {
    { const cls = new Map(); for (const mat of this.by.keys()) if (atlasCandidate(mat)) { const k = (mat.vertexColors ? 'v' : 'p') + (outlined.has(mat) ? 'o' : ''); if (!cls.has(k)) cls.set(k, []); cls.get(k).push(mat); }
      for (const [k, ms] of cls) { if (ms.length < 2) continue; const vc = k[0] === 'v', A = shipAtlas(ms, vc, ms[0].gradientMap), all = []; // [perf4] one atlas material per class
        for (const m of ms) { const r = A.rect.get(m); for (const g of this.by.get(m)) { const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set(r, i * 4);
            g.setAttribute('aAtl', new THREE.BufferAttribute(a, 4)); if (vc && !g.attributes.color) g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); if (!vc) g.deleteAttribute('color'); all.push(g); }
          this.by.delete(m); }
        this.by.set(A.mat, all); if (k.includes('o')) outlined.add(A.mat); } }
    for (const [mat, list] of this.by) {
      list.forEach(floatify);
      const geo = mergeGeometries(list, false); if (!geo) continue; geo.userData.tagRanges = mergedTags(list);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = shadows && !mat.isMeshBasicMaterial; mesh.receiveShadow = shadows && !mat.isMeshBasicMaterial;
      parent.add(mesh);
      if (outlined.has(mat)) parent.add(outlineFor(mesh, thickness));
      list.forEach(g => g.dispose());
    }
  }
}

// Candidate rows need only the hull profile. The visible ship uses the same
// calculation so its gun ports, muzzles and crew all agree with the fit test.
function broadsideRow({ len = 16, depth = 3, stretch = 1, cannonsPerSide: n = 3, boss, bigGun },
                      ZM, shape, doorZ, rise) {
  const cs = boss ? 1.25 : 1;
  const bigS = (bigGun || 0) * depth / 3.1;
  const gIn = Math.max(0.1 + 0.43 * cs, 0.35 + 0.31 * 1.25 * cs, bigS ? 0.3 - 1.525 * cs + 1.281 * bigS + 0.326 * bigS : 0);
  const gR = Math.max(0.4 * cs, 0.305 * 1.1 * cs, 0.46 * bigS);
  if (doorZ == null) return { cs, bigS, gIn, gR, rowFit: 9 };

  // Start clear of the quarterdeck ladders. Keep the original order of
  // operations here, including the 5 cm search along the narrowing bow.
  const gRow = Math.max(0.4 * cs, 0.305 * 1.1 * cs, 0.305 * bigS);
  const runB = rise * 0.55 + 0.1;
  const zs = doorZ + runB + 0.42, zOld = doorZ + 1.0 + 0.34 * len * stretch;
  const room = z => shape.halfW(ZM.t(z)) - 0.45 - gIn - 0.38;
  let ze = Math.min(zOld, ZM.z(0.84) - 0.9);
  while (ze > zs && room(ze) < 0.72) ze -= 0.05;
  ze = Math.min(zOld, Math.max(ze, zs + (n - 1) * (2 * gRow + 0.12)));
  return { cs, bigS, gIn, gR, zs, ze, rowFit: room(ze) };
}

// Match buildShip's cabin datum without generating planks, crew or textures.
export function shipDeckHeight({ len, beam, depth }) {
  return hullShape(len, beam, depth, true).top(0.5) - 0.5;
}
export function shipRowFit(opts) {
  if (!opts.captainDeck && !(opts.kitArt && kitOn())) return 9;
  const { len = 16, beam = 5.2, depth = 3, stretch = 1, boss } = opts;
  const ZM = zMap(len, stretch), shape = hullShape(len, beam, depth, true);
  const deckAt = t => shape.top(t) - 0.5;
  const cabY0 = hullShape(len, beam, depth, false).top(0.13) - 0.55;
  const cabH = 1.9 + (boss && !opts.captainDeck ? 0.4 : 0);
  const roomTop = cabY0 + cabH + 0.15;
  const { door } = captainRoute({ zAt: ZM.z, tAt: ZM.t, deckAt, beam, roomTop, boss });
  return broadsideRow(opts, ZM, shape, door.z, roomTop - deckAt(0.13 + len * 0.24 / len)).rowFit;
}

// ---------- ship builder ----------
// Spawns and shop upgrades retain the synchronous API. Only skin changes
// pause between stages. Never expose an unfinished hull to the scene.
export function finishBuild(steps) {
  let step;
  do { step = steps.next(); } while (!step.done);
  return step.value;
}
// A small steering blade for raw, uncompiled vessels. Compiled ships use
// their exact fitted upgrade blade and are never given a duplicate.
export function addSimpleRudder(ship,{back,heel,head,width,depth,material}){
  if(ship.userData.rudder||![back,heel,head,width,depth].every(Number.isFinite)||head<=heel||width<=0||depth<=0)return ship.userData.rudder||null;
  const z=back-.025*depth,thickness=.065*depth;
  const shape=new THREE.Shape();shape.moveTo(0,heel);shape.lineTo(width*.82,heel);shape.lineTo(width,heel+(head-heel)*.57);shape.lineTo(width*.48,head);shape.lineTo(0,head);shape.closePath();
  const geo=new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false,curveSegments:1});
  geo.rotateY(Math.PI/2);geo.translate(-thickness/2,0,0);
  const pivot=new THREE.Group();pivot.name='ship-rudder';pivot.position.z=z;
  const blade=new THREE.Mesh(geo,material);blade.userData.noMerge=true;blade.castShadow=false;pivot.add(blade);
  ship.userData.body.add(pivot);ship.userData.rudder=pivot;return pivot;
}
export function updateShipRudder(s,dt,now=performance.now()){
  const p=s?.mesh?.userData?.rudder;if(!p||!Number.isFinite(dt)||dt<=0)return;
  let turn=Number.isFinite(s.turn)?s.turn:0;
  // Guest Pilly snapshots carry yaw-rate but no explicit helm input.
  // Use it only for this visual pivot, never write simulation/roll state.
  if(s.remote&&s.net?.kind==='bot'){
    const st=s.netState,k=.62*(s.turnMul||1)*(.35+.65*Math.min(1,Math.max(0,(s.speed||0)/6)));
    turn=Number.isFinite(st?.yr)&&Number.isFinite(st?.at)&&now>=st.at&&now-st.at<3000?st.yr/Math.max(.01,k):0;
  }
  if(s.alive===false)turn=0;
  const target=-Math.max(-1,Math.min(1,turn))*.49;
  p.rotation.y+=(target-p.rotation.y)*(1-Math.exp(-Math.min(.5,dt)*8));
}
export function buildShip(opts) { return finishBuild(buildShipSteps(opts)); }

export function* buildShipSteps(opts, work) {
  const {
    len = 16, beam = 5.2, depth = 3, scheme = 'player', mainSailMap = null, flagMap, flagScale = 1,
    cannonsPerSide = 3, masts = 2, light = false, shadows = false, boss = false, stretch = 1,
  } = opts;
  // Sloop, Cutter and Brig have narrow authored beams, even after length
  // upgrades. Keep them single-deck, without roaming crew or a lower battery.
  const compactDeck = !!opts.captainDeck && beam <= 6.6;
  const ZM = zMap(len, stretch), fullLen = ZM.L; // [v97] len = the design length (rig, cabin, flag); fullLen = the stretched hull
  const K = yield* kit(scheme, mainSailMap, !!opts.kitArt);
  yield;
  const ART = !!K.art, kg = (n) => (ART ? kitGeo(n) : null); // [Timothy] kit mesh or null (procedural part)
  const ship = new THREE.Group();
  if (work) work.mesh = ship;
  const body = new THREE.Group(); ship.add(body); // body gets bob/tilt
  const parts = new Parts();
  // [Timothy v2] ART (player ships): the old rails / cabin / stern dressing go to `legacy` (hidden; shown again if a shape-changing
  // skin hides the base hull), the new upper works (castles, sheer rail, transom, lids) go to `dress` (hidden with the base hull)
  const legacy = ART ? new Parts() : parts, dress = ART ? new Parts() : null;

  const quarters = ART || !!opts.captainDeck;
  const shape = hullShape(len, beam, depth, quarters);
  const deckDrop = 0.5;
  const deckAt = (t) => shape.top(t) - deckDrop;
  const zAt = ZM.z;

  // Legacy rails are only used on vessels without a captain route.
  if (!quarters) for (const sx of [1, -1]) {
    const cap = [], wale = [], rail = [];
    const NR = 22 + Math.round((stretch - 1) * 10);
    for (let i = 0; i <= NR; i++) {
      const t = 0.02 + i / NR * 0.95, w = shape.halfW(t), y = shape.top(t), z = zAt(t);
      cap.push(new THREE.Vector3(sx * w * 0.97, y + 0.02, z));
      wale.push(new THREE.Vector3(sx * (w * 1.0 + 0.04), y - depth * 0.28, z));
      rail.push(new THREE.Vector3(sx * w * 0.9, y + 0.62, z));
    }
    legacy.add(K.gold, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cap), 40, 0.13, 6));
    legacy.add(K.gold, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wale), 40, 0.09, 5));
    legacy.add(K.mast, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail.slice(4)), 30, 0.07, 5));
    const post = cyl(0.06, 0.07, 0.62, 5);
    for (let i = 4; i < rail.length; i += 1) { const p = rail[i]; legacy.add(K.mast, post, [p.x, p.y - 0.31, p.z]); }
    legacy.add(K.hull, bulwarkGeometry(cap.slice(4), rail.slice(4), sx)); // [Raul] solid bulwark behind the rail posts: no sea through the balusters
  }
  let figInfo = null;
  // bow knee + figure: a gold-capped stem post
  const bowT = 0.995, bowY = shape.top(bowT);
  // [v87] seated ON the stem head (it used to overhang the bow and read as floating off the front), on a short knee post
  if (ART && kg('figurehead_gold')) { // [Timothy] gilded skull-in-a-tricorn figurehead on the cutwater, under the bowsprit
    const fs = depth / 3.1 * (opts.kitArt?.ram ? 0.85 : 1.05), fp = [0, bowY - (opts.kitArt?.ram ? 0.55 : 0.95) * fs, zAt(1) - 0.32 * fs];
    parts.curTag = 'fig'; for (const [n, m] of [['figurehead_gold', K.goldK], ['figurehead_dark', K.darkK], ['figurehead_wood', K.woodK]]) parts.add(m, kg(n), fp, [0, 0, 0], fs); parts.curTag = null;   // [Raul shop2 fixes] 'fig': a shop figurehead hides it (js/shipGear.js)
    figInfo = { p: fp, s: fs, bowY, zb: zAt(1) }; // [Timothy v2] HULL max crowns + winged figurehead (upgradeVisuals)
    parts.add(K.goldK, vc(new THREE.SphereGeometry(0.24, 14, 10)), [0, bowY + 0.3, zAt(1) - 0.24]); // stem-head knob
  } else parts.add(K.gold, new THREE.SphereGeometry(0.32, 10, 8), [0, bowY + 0.32, zAt(1) - 0.24]);
  parts.add(K.mast, cyl(0.12, 0.17, 0.75, 6), [0, bowY - 0.05, zAt(1) - 0.22]);

  yield;
  // The player stern houses the glazed great cabin beneath the helm.
  const cabT = 0.13, cabZ = zAt(cabT), cabL = len * 0.24, cabW = beam * 0.74, cabH = 1.9 + (boss && !opts.captainDeck ? 0.4 : 0);
  const deckY = deckAt(0.5);
  // Preserve the old roof datum and the helm / rig height above the water.
  const cabY0 = quarters ? hullShape(len,beam,depth,false).top(cabT) - 0.55 : deckAt(cabT) - 0.05;
  // Use the same piecewise-linear heights as the rendered planks where
  // the stern sheer changes slope near the rear of the quarters.
  const deckStations = stations(22, stretch);
  const floorAt = t => {
    const i = deckStations.findIndex(v => v >= t);
    if (i <= 0) return deckAt(t);
    const a = deckStations[i-1], b = deckStations[i];
    return deckAt(a) + (deckAt(b)-deckAt(a)) * (zAt(t)-zAt(a)) / (zAt(b)-zAt(a));
  };
  const route = (ART || opts.captainDeck) ? captainRoute({
    zAt, tAt: ZM.t, deckAt: floorAt, beam, roomTop: cabY0 + cabH + 0.15,
    upperRise: opts.captainDeck?.upperRise || 0, boss
  }) : null;
  // Broadside stations, port +X and starboard -X.
  const muzzles = { port: [], star: [] }, guns = []; // guns: deck slots for the crew
  const { cs, bigS, gIn: originalIn, gR, zs, ze, rowFit } = broadsideRow(opts, ZM, shape, route?.door.z,
    cabY0 + cabH + 0.15 - deckAt(cabT + cabL / len));
  const gIn=originalIn*.77, fitted=gunDimensions(cs,bigS,gIn,gR);
  fitted.front*=.95; // shipboard footprint only: leave shore guns unchanged
  // Port and starboard share the same station map. On the fully fitted
  // Man-o'-War keep the long existing hull, but put 9 guns into 13 positions.
  const grouped=!!(opts.captainDeck?.lookoutGroups&&opts.ropeBoarding&&route);
  const F=opts.fleetClass; let stationCount=grouped?13:cannonsPerSide;
  const mastDefs = F?.masts || (masts >= 3 ? [[opts.captainDeck?.fourth ? 0.635 : 0.57, 1.0], [0.79, 0.78], [0.32, 0.72]] : [[0.55, 1.0], [0.8, 0.78]]);
  const lookoutZ=zAt(mastDefs[0][0]), close=Math.max(1.48,gR+.63);
  let GT=route?Array.from({length:stationCount},(_,i)=>ZM.t(grouped
    ? (i<=8.5 ? zs+(lookoutZ-zs)*i/8.5 : lookoutZ+(ze-lookoutZ)*(i-8.5)/3.5)
    : zs+(stationCount>1?i/(stationCount-1):0)*(ze-zs))):gunT(stationCount);
  if(F&&route) {
    const centre=lookoutZ-1.02, gap=Math.max(1.79,gR+.94), pitch=Math.max(1.22,2*gR+.22);
    const a=[],b=[];
    for(let z=zs;z<=Math.min(ze,centre-gap)+1e-6;z+=pitch)a.push(z);
    for(let z=ze;z>=Math.max(zs,centre+gap,lookoutZ+.94)+0.01;z-=pitch)b.push(z);
    const pick=[];
    // Spread grips across both sides of the mast/side ladder: leave the
    // entire crossing open, never create a visually empty firing station.
    while(pick.length<cannonsPerSide&&(a.length||b.length)) {
      if(a.length)pick.push(a.shift());
      if(pick.length<cannonsPerSide&&b.length)pick.push(b.shift());
    }
    GT=pick.sort((a,b)=>a-b).map(ZM.t);
    stationCount=GT.length;
  }
  const ropeSlot=F?-1:grouped?3:opts.ropeBoarding&&route?spareBoardingGunSlot(stationCount,opts.liveBroadsideGuns):-1;
  const nearby=opts.ropeBoarding&&route&&!grouped&&!F?GT.map((t,i)=>({i,dz:zAt(t)-lookoutZ}))
    .filter(g=>g.i!==ropeSlot&&Math.abs(g.dz)<=close)
    .sort((a,b)=>Math.abs(a.dz)-Math.abs(b.dz)):[];
  const ahead=nearby.find(g=>g.dz>=0),aft=nearby.find(g=>g.dz<0);
  const mastSlots=grouped?[8,9]:(ahead&&aft?[ahead,aft]:nearby.slice(0,2)).map(g=>g.i);
  // A compact hull carrying late-game guns can have another breech reach
  // into the same passage. Omit that existing obstruction rather than
  // moving guns into a gangway, widening the hull, or narrowing the player.
  if(!grouped&&mastSlots.length&&shape.halfW(ZM.t(lookoutZ))*.9-.12<2.70){
    GT.forEach((t,i)=>{
      if(i===ropeSlot||mastSlots.includes(i))return;
      if(Math.abs(zAt(t)-lookoutZ)<1.11+gR+.22&&shape.halfW(t)-.45-originalIn<1.10)mastSlots.push(i);
    });
  }
  mastSlots.sort((a,b)=>a-b);
  const gone=new Set(grouped?[3,4,...mastSlots]:mastSlots);
  const lookoutClearance=gone.size||F?{z:lookoutZ,half:1.30,slots:[...gone].sort((a,b)=>a-b),mastSlots,ropeSlots:grouped?[3,4]:[]}:null;
  const visibleGT=GT.filter((_,i)=>i!==ropeSlot&&!gone.has(i));
  // Center the rope in the first double gap; other hulls keep their original
  // fitted bay. Only the boarding cut remains open where cannons were removed.
  const spareZ=F?lookoutZ-1.02:ropeSlot<0?null:grouped?(zAt(GT[3])+zAt(GT[4]))*.5:zAt(GT[ropeSlot]);
  const gunZ=visibleGT.map(zAt);
  const nearZ=zAt(.57);
  const safe=z=>gunZ.every(g=>Math.abs(g-z)>=.91);
  const endClearance=Math.max(.97,gR+.43);
  const between=[gunZ[0]-endClearance,...gunZ.slice(1).map((z,i)=>(z+gunZ[i])*.5),gunZ.at(-1)+endClearance]
    .filter(z=>z>route?.door.z+1.2&&z<zAt(.84)-.66&&safe(z))
    .sort((a,b)=>Math.abs(a-nearZ)-Math.abs(b-nearZ));
  const boardZ=opts.ropeBoarding&&route?(spareZ??between[0]??null):null;
  const half=boardZ==null?0:Math.min(grouped?1.61:1.44,...gunZ.map(z=>Math.abs(z-boardZ)-.47));
  const boarding=half>=.34?{slot:ropeSlot,z:boardZ,half,
    edges:[-.09,0,2*half,2*half+.09].map(u=>ZM.t(boardZ-half+u))}:null;
  if(boarding){
    // The wide flagship opening has a decorative iron hoop near its
    // centre. Place the ladder on the clear aft side of that opening,
    // opposite the permanent forward boarding plank. Keep the authored
    // cutout, cannon stations, plank and hull shape exactly where they are.
    boarding.ropeZ=boarding.z-(boarding.half>=1.52?.84:0);
    boarding.ropeRim=shellX(shape,ZM.t(boarding.ropeZ),.5)+.063;
  }
  // Gun-deck stairs must not eat the inboard foot path to an existing plank.
  const plannedPlank=opts.ropeBoarding&&boarding?.half>=1.32?(()=>{
    const hw=Math.min(.535,(boarding.half-.52)*.5),z=boarding.z+.435+hw;
    return {z,start:shape.halfW(ZM.t(z))*.9-.49};
  })():null;
  if (route) {
    buildCaptainDeck(parts, K, route, { body, shadows, lite: LITE, art: ART, deckY: z => floorAt(ZM.t(z)),
      holdWidth: (y,z) => {const t=ZM.t(z);return shellX(shape,t,shape.top(t)-y);},
      holdShell:{singleDeck:compactDeck,lowerGunCount:opts.storm?Math.max(0,opts.liveBroadsideGuns-GT.filter((t,i)=>i!==ropeSlot&&!gone.has(i)).length):undefined,...(!compactDeck&&opts.ropeBoarding?{mast:lookoutZ,rope:boarding?.z,
        gunRadius:gR,gunFit:fitted,gunDepth:depth,gunPitch:opts.gunPitch,gunFloorLift:F?.rank===3?.23:0,plankApproach:plannedPlank,fleetFit:!!F,stations:GT.flatMap((t,i)=>i===ropeSlot||gone.has(i)?[]:[{i,z:zAt(t)}])}:{}),
        start:zAt(0),end:zAt(1),keel:z=>shape.keel(ZM.t(z))},
      wallAt: z => {
        const t = ZM.t(z);
        return shellX(shape, t, 0) - 0.06 * Math.max(0, route.lower.top - shape.top(t));
      } });
  } else {
    legacy.add(K.cabin, new RoundedBoxGeometry(cabW, cabH, cabL, 3, 0.22), [0, cabY0 + cabH / 2, cabZ]);
    legacy.add(K.gold, new RoundedBoxGeometry(cabW + 0.4, 0.22, cabL + 0.35, 2, 0.08), [0, cabY0 + cabH + 0.08, cabZ]);
    const qp = cyl(0.06, 0.06, 0.55, 5);
    for (const sx of [1, -1]) {
      legacy.add(K.mast, cyl(0.06, 0.06, cabL, 5), [sx * cabW / 2, cabY0 + cabH + 0.62, cabZ], [Math.PI / 2, 0, 0]);
      for (let i = 0; i <= 4; i++) legacy.add(K.mast, qp, [sx * cabW / 2, cabY0 + cabH + 0.36, cabZ - cabL / 2 + i * cabL / 4]);
    }
    legacy.add(K.mast, cyl(0.06, 0.06, cabW, 5), [0, cabY0 + cabH + 0.62, cabZ - cabL / 2], [0, 0, Math.PI / 2]);
  }
  const cut=g=>route?.plan?.opening ? cutDeck(g,route.plan.opening,route.plan.hold?.stairs) : g;
  parts.add(K.deck, cut(deckGeometry(len, shape, deckDrop, 0.9, null, ZM.z, stretch, true)));
  // [Raul] solid deck: a hull-coloured sole 0.16 under the planks (below its own toon outline) reaches the hull walls (closes the waterway gap
  // between the deck edge and the side), so the interior is closed at any angle
  parts.add(K.hull, cut(deckGeometry(len, shape, deckDrop + 0.16, 1.0, 0.975, ZM.z, stretch)));

  if (!route) { // Simple distant enemy cabins only.
  const winG = new THREE.PlaneGeometry(0.5, 0.62), frameG = new RoundedBoxGeometry(0.7, 0.82, 0.08, 1, 0.04);
  const nW = boss ? 4 : 3;
  for (let i = 0; i < nW; i++) {
    const x = (i - (nW - 1) / 2) * cabW * 0.26, y = cabY0 + cabH * 0.55, z = cabZ - cabL / 2 - 0.04;
    legacy.add(K.gold, frameG, [x, y, z + 0.02]);
    legacy.add(K.window, winG, [x, y, z - 0.03], [0, Math.PI, 0]);
  }
  for (const sx of [1, -1]) for (let i = 0; i < 2; i++) {
    const z = cabZ + (i - 0.5) * cabL * 0.45, y = cabY0 + cabH * 0.55, x = sx * (cabW / 2 + 0.04);
    legacy.add(K.dark, frameG, [x - sx * 0.02, y, z], [0, Math.PI / 2, 0]);
    legacy.add(K.window, winG, [x + sx * 0.03, y, z], [0, sx * Math.PI / 2, 0]);
  }
  if (ART && kg('stern_gold')) { // [Timothy] gilded scroll board across the transom, above the stern windows
    const top = cabY0 + cabH * 0.55 + 0.43, hh = Math.max(0.3, cabY0 + cabH - 0.05 - top), sc = [cabW * 0.9, hh / 0.42, 1];
    legacy.add(K.goldK, kg('stern_gold'), [0, top, cabZ - cabL / 2 - 0.01], [0, 0, 0], sc); legacy.add(K.woodK, kg('stern_wood'), [0, top, cabZ - cabL / 2 - 0.01], [0, 0, 0], sc);
  }
  }
  yield;
  // lanterns: stern pair, bow, crow's nest; brass cage + glowing core
  const lanterns = [];
  const lantern = (p, s = 1, P = parts) => {
    if (ART && kg('lantern_gold')) P.add(K.goldK, kg('lantern_gold'), p, [0, 0, 0], s); // [Timothy] hex brass cage (kit)
    else { P.add(K.gold, cyl(0.16 * s, 0.24 * s, 0.14 * s, 8), [p[0], p[1] + 0.32 * s, p[2]]);
    P.add(K.gold, cyl(0.2 * s, 0.14 * s, 0.1 * s, 8), [p[0], p[1] - 0.28 * s, p[2]]); }
    P.add(ART && P === dress ? K.lanArt : K.lantern, new THREE.SphereGeometry(0.22 * s, 10, 8), p, [0, 0, 0], [1, 1.25, 1]);
    P.add(K.dark, cyl(0.03, 0.03, 0.5 * s, 4), [p[0], p[1] + 0.6 * s, p[2]]);
    if (P !== legacy || !ART) lanterns.push(new THREE.Vector3(...p));
  };
  if (!route) for (const sx of [1, -1]) lantern([sx * cabW * 0.46, cabY0 + cabH + 0.95, cabZ - cabL / 2 - 0.15], boss ? 1.4 : 1.15, legacy);
  lantern([0, bowY + 0.95, zAt(0.93)], 0.9, legacy);
  if (light) { const pl = new THREE.PointLight(K.S.lantern, ART ? 6 : 14, 32, 1.6); // [Timothy v2] ART: over the quarterdeck, to port (away from the helm): lights the deck + captain, not the transom face (it keeps its dark paint)
    if (ART) pl.position.set(cabW * 0.3, cabY0 + cabH + 1.6, cabZ - cabL * 0.1); else pl.position.set(0, cabY0 + cabH + 1.4, cabZ - cabL / 2 - 0.6); body.add(pl); }

  yield;
  const shell=hullGeometry(len,beam,depth,ZM.z,stretch,ART,quarters,boarding).geo;
  const lower=route?.plan?.hold?.guns;
  parts.add(K.hull,lower?.length?cutGunPorts(shell,lower):shell);
  if(lower?.length){
    const cube=new THREE.BoxGeometry(1,1,1);
    for(const g of lower)for(const sx of [-1,1]){
      const x=sx*(g.outer+.03),y=g.portY,z=g.z,h=g.portHalfY,w=g.portHalf;
      for(const k of [-1,1]){
        parts.add(K.mast,cube,[x,y+k*(h+.045),z],[0,0,0],[.18,.09,2*w+.17]);
        parts.add(K.iron,cube,[x,y,z+k*(w+.04)],[0,0,0],[.18,2*h+.10,.08]);
      }
      parts.add(K.lid||K.mast,cube,[x+sx*.12,y+h+.118,z],[0,0,sx*.28],[.29,.06,2*w+.14]);
    }
  }
  const battery=fitBattery(body,route?.plan?.hold,LITE,!!opts.captainDeck?.giltGuns,fitted);
  const showLowerBattery=battery?()=>true:null;
  const gun = deckGun(fitted, LITE, !!opts.captainDeck?.giltGuns);
  for (let i = 0; i < stationCount; i++) {
    if(gone.has(i))continue; // no geometry, collision, muzzle or assigned crew
    const t = GT[i];
    const w = shape.halfW(t), y = deckAt(t), z = zAt(t);
    for (const side of ['port', 'star']) {
      const sx = side === 'port' ? 1 : -1;
      const cx = sx * (w - 0.45);
      // Exactly one gun per position. The deck gun and the muzzle marker
      // share the same origin on all skins, including the wider Commodore.
      if(i!==ropeSlot)parts.add(gun.material,gun.geometry,[cx,y,z],[0,sx>0?0:Math.PI,0]);
      const m = new THREE.Object3D();
      m.position.set(cx+sx*(fitted.front+.04), y+fitted.axis, z);m.userData.station=i; body.add(m);
      if(i===ropeSlot)m.userData.boardingOpening=true;
      muzzles[side].push(m); // Stable station ID is metadata, not array index.
      if(i!==ropeSlot)guns.push({ x: cx, y, z, sx, i });
    }
  }
  yield;
  // [Timothy v2] NEW PLAYER HULL SILHOUETTE (ART only, visual only: every position the game reads still comes from `shape` / zAt above).
  // Raised quarterdeck + forecastle on real castle walls, a sweeping sheer rail, tumblehome topsides, open gun ports in the bulwark,
  // a lit stern gallery transom with gold mouldings and big stern lanterns, red gun-port lids, a raised helm dais.
  let art = null,overboard=null;
  if (route) {
    const top = shape.top, D = dress || parts, tB = cabT + cabL / len, tF = 0.84, Q = cabY0 + cabH + 0.15;
    const ss = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
    const lerp = (a, b, u) => a + (b - a) * u;
    const hullX = (t, d) => shellX(shape, t, d);
    const waist = (t) => top(t) + 0.66, Fc = (t) => top(t) + 0.62;
    const railY = (t) => { let y = waist(t); if (t < tB + 0.04) y = Math.max(y, lerp(Q + 0.95, waist(t), ss(tB - 0.005, tB + 0.035, t)));
      return Math.max(y, lerp(waist(t), Fc(t) + 0.9, ss(tF - 0.035, tF + 0.005, t))); };
    const wallX = (t, y) => Math.max(0.08, hullX(t, 0.0) - 0.06 * Math.max(0, y - top(t))); // topsides lean in (tumblehome)
    const NS = (LITE ? 44 : 72) + Math.round((stretch - 1) * (LITE ? 8 : 14));
    const ts = new Set(); for (let i = 0; i <= NS; i++) ts.add(0.003 + i / NS * 0.99);
    const gaps = visibleGT.map(t => [ZM.t(zAt(t)-.38), ZM.t(zAt(t)+.38)]);
    const access=boarding&&[boarding.edges[1],boarding.edges[2]];
    if(access)gaps.push(access);
    for (const [a, b] of gaps) { ts.add(a); ts.add(b); }
    for (const t of [tB - 0.005, tB + 0.035, tF - 0.035, tF + 0.005]) ts.add(t);
    const cabinFront = ZM.t(route.lower.toZ); ts.add(cabinFront);
    const T = [...ts].sort((a, b) => a - b), inGap = (t) => gaps.some(([a, b]) => t > a && t < b);
    // castle walls + waist bulwark (open gun ports), both sides, double-sided upper-works paint
    for (const sx of [1, -1]) {
      const pos = [], uv = [], idx = [];
      const edge = t => {
        const y0 = top(t) - sillDrop(t) - 0.03, y1 = railY(t), z = zAt(t);
        pos.push(sx * (hullX(t, 0.03) + 0.005), y0, z, sx * wallX(t, y1), y1, z);
        uv.push(z / 5, 1 - (y1 - y0) / 3.2, z / 5, 1);
      };
      let connected = false;
      for (let i = 0; i < T.length - 1; i++) {
        const ta = T[i], tb = T[i + 1];
        if (tb <= cabinFront || inGap((ta + tb) / 2)) { connected = false; continue; }
        if (!connected) edge(ta);
        const n = pos.length / 3 - 2;
        edge(tb);
        connected = true;
        if (sx < 0) idx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); else idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals(); D.add(K.upper || K.hull, g);
      // gold sheer rail on the wall top, gold gunwale + main wale mouldings
      const cap = [], gun = [], wale = [];
      const railPoints=new Set(Array.from({length:NS+1},(_,i)=>.004+i/NS*.99));
      if(access)for(const t of access)railPoints.add(t);
      for(const t of [...railPoints].sort((a,b)=>a-b)){
        const z=zAt(t), y=railY(t);
        cap.push(new THREE.Vector3(sx*(t<cabinFront?route.room.half+.2:wallX(t,y)),y+.03,z));
        if(t>.015&&t<.975){
          gun.push(new THREE.Vector3(sx*(hullX(t,.03)+.05),top(t)-sillDrop(t)-.053,z));
          wale.push(new THREE.Vector3(sx*(hullX(t,.98)+.06),top(t)-.98,z));
        }
      }
      const rail=(points,r)=>{
        const segments=access?[points.filter(p=>p.z<=boarding.z-boarding.half+1e-6),
          points.filter(p=>p.z>=boarding.z+boarding.half-1e-6)]:[points];
        for(const segment of segments)if(segment.length>1){
          const curve=new THREE.CatmullRomCurve3(segment);
          D.add(K.gold,new THREE.TubeGeometry(curve,segment.length*2,r,5));
          if(access){
            const p=segment[0].z<boarding.z?segment.at(-1):segment[0];
            D.add(K.gold,new THREE.SphereGeometry(r,7,5),p.toArray());
          }
        }
      };
      rail(cap,LITE?.12:.14);rail(gun,.09);
      if(boarding){
        const t=ZM.t(boarding.z), x0=shape.halfW(t)*.89, x1=hullX(t,.5)+.063;
        boarding.rim=x1; // matched by the exterior rope and rider path.
        // A structural deck plank beside, never over, the ladder. Only
        // install the authored walk surface where the unchanged cannon
        // stations leave room for two independent approaches.
        if(boarding.half>=1.32){
          // Keep the deck board alongside the .36 m rope runners, with
          // room at the opposite cap and no shift to gun stations.
          const hw=Math.min(.535,(boarding.half-.52)*.5),z=boarding.z+.435+hw;
          const t=ZM.t(z),start=shape.halfW(t)*.9-.49;
          const rim=hullX(t,.5)+.063,end=rim+1.79,y=deckAt(t)+.012;
          // Compact decks sit lower than Harbor timber; the real plank
          // rises toward its nose like a short boarding ramp. Big hulls
          // retain the exact original flat deck boards.
          const rise=F?[1.18,.98,.77,.45,0,0][F.rank]||0:0;
          const plank=boarding.plank={z,start,rim,end,hw,y,rise};
          const angle=Math.atan2(rise,end-start),theta=sx*angle,co=Math.cos(angle),sn=Math.sin(theta);
          const mid=(start+end)*.5,Y=x=>boardingPlankY(plank,x);
          const laid=(x,h,below,zz)=>[sx*x+sn*below,Y(x)-co*below,zz];
          // The anchor end laps the deck. Steel runners and two braces
          // connect to the existing side shell below the threshold.
          for(let n=0;n<5;n++){
            const zz=z+(n-2)*hw*2/5;
            D.add(K.deck,new THREE.BoxGeometry((end-start)/co,.13,hw*2/5-.006),laid(mid,.13,.067,zz),[0,0,theta]);
          }
          for(const zz of [z-hw+.074,z+hw-.074]){
            D.add(K.mast,new THREE.BoxGeometry((end-start)/co,.105,.092),laid(mid,.105,.158,zz),[0,0,theta]);
            const a=new THREE.Vector3(sx*(rim-.12),y-.88,zz),b=new THREE.Vector3(sx*(end-.23),Y(end-.23)-.16,zz);
            const g=new THREE.CylinderGeometry(.046,.06,a.distanceTo(b),6);
            g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize()));
            D.add(K.iron,g,a.add(b).multiplyScalar(.5).toArray());
            for(const x of [start+.21,rim+.14,end-.12])
              D.add(K.gold,cyl(.043,.043,.026,6),[sx*x,Y(x)+.006,zz]);
          }
          D.add(K.iron,new THREE.BoxGeometry(.074,.14,hw*2),laid(end-.026,.14,.061,z),[0,0,theta]);
        }
        // Thin flush threshold joins the existing deck plank edge to the cut hull.
        D.add(K.deck,new THREE.BoxGeometry(Math.max(.09,x1-x0),.095,2*boarding.half),
          [sx*(x0+x1)*.5,deckAt(t)-.034,boarding.z]);
      }
      D.add(K.gold, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wale), NS, LITE ? 0.11 : 0.13, 5));
    }
    framePorts(D,K,visibleGT,shape,zAt,ZM.t,LITE);
    // The boarding opening exists even when the optional art kit hasn't
    // finished loading. Only export that one jump aperture on fallback hulls.
    if(ART||boarding) overboard={
      stern:zAt(.008),bow:zAt(.982),apertureOnly:!ART,
      sample(z){const t=ZM.t(z),y=railY(t);
        const x=t<cabinFront?Math.max(route.room.half+.20,hullX(t,0)):Math.max(wallX(t,y),hullX(t,0));
        return {x,y:y+.14};
      }
    };
    if (ART) {
    // a flat deck strip between the walls at y(t) over t0..t1
    const floor = (t0, t1, yf, n) => { const pos = [], uv = [], idx = [];
      for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n, y = yf(t), z = zAt(t), w = wallX(t, y) - 0.02; pos.push(w, y, z, -w, y, z); uv.push(z / 4, w / 1.4, z / 4, -w / 1.4); }
      for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } // [Raul] faces UP (it faced down: the quarterdeck / forecastle roofs were see-through from above)
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    D.add(K.deck, floor(tF, 0.99, Fc, 10));
    // vertical bulkhead across the ship at t from y0 to y1 (break of the quarterdeck / forecastle, upper transom)
    const bulk = (t, y0, y1, dz = 0) => { const pos = [], uv = [], idx = [], z = zAt(t) + dz, n = 6;
      for (let j = 0; j <= n; j++) { const y = y0 + (y1 - y0) * j / n, w = Math.max(0.08, Math.min(wallX(t, y), y < top(t) ? hullX(t, top(t) - y) : 99)); pos.push(w, y, z, -w, y, z); uv.push(w / 5, 1 - (Q + 0.95 - y) / 3.2, -w / 5, 1 - (Q + 0.95 - y) / 3.2); }
      for (let j = 0; j < n; j++) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    const z0 = zAt(0.004), zF = zAt(tF);
    D.add(K.upper, bulk(tF, deckAt(tF) - 0.05, Fc(tF), 0.0));
    // The transom is now built around the open, glazed gallery in captainQuarters.
    // break rails: gold handrail + balusters across the front of the quarterdeck and the back of the forecastle; companion ladders
    const breakRail = (z, y, w, n, dir) => {
      for(const [a,b] of [[-w,-1.25],[-.55,.55],[1.25,w]]) if(b>a){
        D.add(K.gold, cyl(0.07,0.07,b-a,6), [(a+b)/2,y+.88,z], [0,0,Math.PI/2]);
      }
      const bal = cyl(0.045, 0.06, 0.86, 5); for (let i = 0; i <= n; i++) { const x = -w + i * 2 * w / n; if (Math.abs(x) > 0.55 && Math.abs(x) < 1.25) continue; D.add(K.mast, bal, [x, y + 0.43, z + dir * 0.04]); } };
    breakRail(zF, Fc(tF), wallX(tF, Fc(tF)) - 0.05, LITE ? 4 : 8, 1);
    for (const [zz, y0, y1, dir] of [[zF, deckAt(tF), Fc(tF), -1]]) for (const sx of [1, -1]) { // ladders (0.55..1.25 off centre: the gap in the rail)
      const run = (y1 - y0) * 0.55, ang = Math.atan2(run, y1 - y0), L = Math.hypot(run, y1 - y0), x = sx * 0.9;
      for (const dx of [-0.3, 0.3]) D.add(K.mast, new THREE.BoxGeometry(0.08, L, 0.1), [x + dx, (y0 + y1) / 2, zz + dir * run / 2], [dir * ang, 0, 0]);
      for (let k = 1; k < 6; k++) { const f = k / 6; D.add(K.mast, new THREE.BoxGeometry(0.6, 0.06, 0.2), [x, y0 + (y1 - y0) * f, zz + dir * run * (1 - f)]); }
    }
    // Forward cheek relief and stern lamps. Window frames belong to the cabin.
    const carvings = hullCarvings(K, { zAt, wallX, top, lite: LITE });
    for (const [mat, { pos, uv, idx }] of carvings) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      D.add(mat, g);
    }
    // big stern lanterns on the taffrail corners (no centre lamp: it would hide the captain at the helm from the chase camera)
    for (const sx of [1, -1]) { const x = sx * (route.room.half + .10), y = railY(0.004);
      D.add(K.iron, cyl(0.06, 0.06, 0.9, 5), [x, y + 0.4, z0 - 0.15]); lantern([x, y + 0.95, z0 - 0.2], 1.05, D); }
    lantern([wallX(0.95, Fc(0.95)) * 0.7, Fc(0.95) + 1.3, zAt(0.95)], 1.2, D); // bow lantern on the forecastle head, to PORT: clear of the captain's eye line (helm to starboard)
    art = { Q, tB, tF, Fc, railY, helm: route.helm };
    }
  }
  yield;
  // a few barrels + crates on deck for detail
  const keg = lathe([[0.001, 0], [0.3, 0], [0.36, 0.25], [0.36, 0.45], [0.3, 0.7], [0.001, 0.7]], 10);
  const stowed = [];
  [[0.25, 0.55, 0.42], [-0.3, 0.7, 0.4], [0.3, 0.78, 0.35]].forEach(([xf, t, s], i) => {
    const y = deckAt(t), z = zAt(t);
    const x = xf*beam, r = i===2 ? 0.58 : 0.37;
    if (route && guns.some(g => Math.abs(g.z-z)<gR+r+0.08 && Math.sign(x)===g.sx && Math.abs(x)+r>Math.abs(g.x)-gIn-0.8)) return;
    if(boarding&&Math.abs(z-boarding.z)<boarding.half+r+.23)return;
    if(lookoutClearance&&Math.abs(z-lookoutZ)<lookoutClearance.half+r)return;
    // Optional fifth coordinate is the local top for airborne clearance.
    stowed.push([x-r,x+r,z-r,z+r,y+.70*(i<2?s*2.4:1)]);
    if (i < 2) parts.add(K.cabin, keg, [xf * beam, y, z], [0, i, 0], s * 2.4);
    else parts.add(K.cabin, new RoundedBoxGeometry(0.8, 0.7, 0.8, 2, 0.08), [xf * beam, y + 0.35, z], [0, 0.4, 0]);
  });

  yield;
  // masts, gold bands, yards, crow's nest, sails, rigging
  const sails = [], rig = [];
  let flagPole = null, nestAt = null;
  for (const [mi, [tf, hf]] of mastDefs.entries()) {
    const mz = zAt(tf), my = deckAt(tf), mh = len * 0.98 * hf;
    // [Raul] BANKSY: a mast over the stern room (the mizzen) is stepped ON the quarterdeck roof, not on the main deck inside the room.
    // Its head, yards and sails stay where they were (rig, sails and upgrade layers all key off my / mh).
    const aboveCabin = route && mz < route.door.z;
    const fy = aboveCabin ? route.lower.top : my;
    const tenon = aboveCabin ? 0.12 : route?.plan?.hold?.stairs ? .18 : .6;
    parts.add(K.mast, cyl(0.17, 0.3, my + mh - fy + tenon, 10), [0, (fy + my + mh - tenon) / 2, mz]);
    // [Raul] mast footing: partner block, collar and four chocks, so every mast is seated on the deck
    parts.add(K.mast, new THREE.BoxGeometry(1.05, 0.16, 1.05), [0, fy + 0.08, mz]);
    parts.add(K.mast, cyl(0.38, 0.46, 0.34, 10), [0, fy + 0.17, mz]);
    for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2 + Math.PI / 4; parts.add(K.mast, new THREE.BoxGeometry(0.16, 0.26, 0.3), [Math.cos(a) * 0.5, fy + 0.21, mz + Math.sin(a) * 0.5], [0, -a, 0]); }
    for (const f of [0.08, 0.4, 0.66]) parts.add(K.gold, new THREE.TorusGeometry(0.29 - f * 0.12 + (ART ? 0.04 : 0), ART ? 0.09 : 0.06, 6, 12), [0, Math.max(my + mh * f, fy + 0.6), mz], [Math.PI / 2, 0, 0]);
    const tw = Math.min(2.4, beam * 0.36 * hf + 0.5);
    if (ART) { // [Timothy v2] a real TOP at every lower masthead (just over the course yard): platform, gold rim, crosstrees, trestle cheeks
      const ty = my + mh * 0.74 + 0.34, td = mi === 0 ? 0.70 : tw * 0.66, tz = mi === 0 ? mz + 0.02 : mz - 0.12;
      parts.add(K.cabin, new RoundedBoxGeometry(tw, 0.18, td, 2, 0.06), [0, ty, tz]);
      parts.add(K.gold, new RoundedBoxGeometry(tw + 0.14, 0.1, td + 0.14, 1, 0.04), [0, ty + 0.12, tz]);
      for (const sx of [1, -1]) parts.add(K.mast, new THREE.BoxGeometry(0.14, 0.32, td * 0.9), [sx * 0.3, ty - 0.22, tz]);
      parts.add(K.mast, new THREE.BoxGeometry(tw * 1.1, 0.12, 0.14), [0, ty - 0.12, tz + td * 0.25]);
      parts.add(K.mast, new THREE.BoxGeometry(tw * 1.1, 0.12, 0.14), [0, ty - 0.12, tz - td * 0.3]);
      parts.add(K.gold, new THREE.TorusGeometry(0.22, 0.08, 6, 12), [0, ty + 0.5, mz], [Math.PI / 2, 0, 0]); // mast cap band
      if (mi === 0) lantern([tw * 0.28, ty + 0.55, tz - td * 0.35], 0.85);
    }
    const channel = route && fitShrouds(parts,K,kg,{
      lite:LITE,shape,tAt:ZM.t,art,route,aboveCabin,mz,my,mh,topWidth:tw,boarding
    });
    const trim = opts.sailTrim || {};
    const forward = mi === 0 ? (mastDefs[1]?zAt(mastDefs[1][0]):zAt(.92)) - mz - 0.66
      : mi === 1 ? zAt(0.9) - mz - 0.10
      : zAt(trim.fourthMast ? 0.445 : mastDefs[0][0]) - mz - (trim.fourthMast ? 0.40 : 1.50);
    const rows = squarePlan({ height: mh, beam, factor: hf, trim, art: ART, boss, aft: mi === 2,
      deckRise: aboveCabin ? route.helm.y - my : 0, forward });
    rows.slice(0, F?.rows??2).forEach(({ y, width: yw, height: sh, billow }, k) => {
      const yy = my + y;
      const yk = ART ? 1.6 : 1; // [Timothy v2] chunkier yards that read from the chase camera, gold yardarms
      const yard = lathe([[0.04 * yk, -yw / 2], [0.12 * yk, -yw * 0.3], [0.14 * yk, 0], [0.12 * yk, yw * 0.3], [0.04 * yk, yw / 2]], 6);
      parts.add(K.mast, yard, [0, yy, mz + YARD_Z], [0, 0, Math.PI / 2]);
      if (ART) for (const sx of [1, -1]) parts.add(K.gold, cyl(0.1, 0.1, 0.34, 6), [sx * yw * 0.47, yy, mz + YARD_Z], [0, 0, Math.PI / 2]);
      const sg = sailGeometry(yw * (ART ? 0.97 : 0.92), sh, billow, LITE ? [8, 6] : ART ? [14, 10] : [10, 8]);
      const useMain = k === 0 && K.main;
      if(useMain && (scheme.startsWith('skin_')||scheme==='commodore'))
        fitCourse(sg,yw * (ART ? .97 : .92),sh,scheme==='commodore'?2:16/9);
      const sail = new THREE.Group();
      const front = new THREE.Mesh(sg, useMain ? K.main : K.sail), back = new THREE.Mesh(sg, useMain ? K.mainBack : K.sailBack);
      front.castShadow = back.castShadow = shadows;
      sail.add(front, back);
      sail.position.set(0, yy, mz + YARD_Z);
      body.add(sail); sails.push(sail);
      // rigging: yard tips down to the gunwale
      for (const sx of [1, -1]) rig.push([sx * yw / 2, yy, mz + YARD_Z], channel ? [sx*channel.x,channel.y,channel.z] : [sx * shape.halfW(tf - 0.04) * 0.95, shape.top(tf - 0.04) + 0.1, mz - 1.2]);
    });
    // Only the foremast stays run to the bowsprit. The two after masts
    // lead outboard to their own channels, clear of the climbing lane.
    if (route && mi !== (F&&mastDefs.length===1?0:1)) {
      for (const side of [-1,1]) rig.push([side * 0.13, my + mh, mz],
        [side*channel.x,channel.y,channel.z]);
    } else if (mi !== 1&&!(F&&mastDefs.length===1)) rig.push([0, my + mh, mz], [0, bowY + 0.6, zAt(1) + len * 0.12]);
    if (mi === 0) {
      const ny = my + mh * 0.84;
      nestAt = { y: ny, z: mz }; // [v97] the enemy lookout stands in this crow's nest
      if (!ART && !route) { parts.add(K.cabin, cyl(0.85, 0.62, 0.55, 12), [0, ny, mz]);
      parts.add(K.gold, new THREE.TorusGeometry(0.86, 0.08, 6, 16), [0, ny + 0.3, mz], [Math.PI / 2, 0, 0]);
      lantern([0.75, ny + 0.75, mz], 0.75); } // [Timothy v2] ART: the top above replaces this drum (it sat inside the topsail)
      flagPole = new THREE.Object3D(); flagPole.position.set(0, my + mh, mz); body.add(flagPole);
    }
    yield;
  }
  // bowsprit + jib
  const bsL = len * 0.34;
  // A single centreline for the spar, flying jib and Poseidon's forged head.
  const dir = new THREE.Vector3(0, Math.sin(0.35), Math.cos(0.35));
  const c0 = new THREE.Vector3(0, bowY + 0.5 + dir.y * bsL * 0.4, zAt(1) + bsL * 0.32);
  const sparAt = f => c0.clone().addScaledVector(dir, bsL * f);
  const twinJib = ART && (!F || F.heads > 1);
  const reachFactor = twinJib ? (opts.sailTrim?.top ? 1.25 : .95) : .5;
  const trident = opts.trident ? { heel:sparAt(-.5).toArray(), end:sparAt(reachFactor).toArray(), reachFactor } : null;
  if (!trident) parts.add(K.mast, ART ? cyl(0.16, 0.3, bsL, 10) : cyl(0.1, 0.2, bsL, 8), c0.toArray(), [Math.PI / 2 - 0.35, 0, 0]);
  // [v87] the jib's head hangs on the FOREMAST's forestay, ahead of the fore course's belly (it used to run from the MAIN
  // masthead straight through the middle of the foremast's square sails)
  const foreM = mastDefs.reduce((a, b) => (b[0] > a[0] ? b : a)), fz = zAt(foreM[0]), fy = deckAt(foreM[0]) + len * 0.98 * foreM[1];
  const stZ = zAt(1) + len * 0.12, stY = bowY + 0.6, ju = Math.min(0.6, (len * 0.14 + 0.2) / Math.max(1, stZ - fz));
  const jTop = new THREE.Vector3(0, fy + (stY - fy) * ju, fz + (stZ - fz) * ju);
  const jTip = new THREE.Vector3(0, bowY + 0.6 + Math.sin(0.35) * bsL * 0.8, zAt(1) + bsL * 0.62), jFoot = new THREE.Vector3(0, bowY + 0.5, zAt(0.9));
  if (trident) {
    jTip.copy(sparAt(twinJib ? .3 : .5));
    if (!twinJib) rig.push(jTip.toArray(), [0, bowY - .6, zAt(1) + .2]);
  }
  // Lead the head stays over a short spar beyond the fore topsail's full
  // wind envelope. The flying jib and its upgrade share the same fitting.
  const leadY = fy + len * 0.98 * foreM[1] * (opts.sailTrim?.top || 0) + 0.06;
  const reach = zAt(0.9) - fz;
  const lead = [0, leadY, fz + reach];
  parts.add(K.mast, cyl(0.061, 0.10, reach, 6), [0, leadY, fz + reach / 2], [Math.PI / 2, 0, 0]);
  parts.add(K.gold, cyl(0.081, 0.081, 0.14, 6), [0, leadY, lead[2] - 0.035], [Math.PI / 2, 0, 0]);
  let jibPts = null;
  const jib = new THREE.Group(); body.add(jib);
  if (twinJib) { // [Timothy v2] two bellied head sails (jib + flying jib) on a jib-boom, gold bands on the bowsprit
    const g1 = triSail(jTop, jTip, jFoot, 0.55, LITE ? 5 : 8); jib.add(new THREE.Mesh(g1, K.sail), new THREE.Mesh(g1, K.sailBack));
    const jbA = sparAt(.3), jbB = sparAt(.95);
    if (!trident) {
      parts.add(K.mast, cyl(0.09, 0.15, jbA.distanceTo(jbB), 8), jbA.clone().lerp(jbB, 0.5).toArray(), [Math.PI / 2 - 0.35, 0, 0]);
      for (const f of [0.1, 0.35]) parts.add(K.gold, new THREE.TorusGeometry(0.27 - f * 0.25, 0.07, 5, 10), sparAt(f-.18).toArray(), [-0.35, 0, 0]);
    }
    const j2Top = new THREE.Vector3(0, fy + (stY - fy) * ju * 0.55 + 0.3, fz + (stZ - fz) * ju * 0.82), j2Foot = jTip.clone().lerp(jTop, 0.08);
    j2Foot.y += 0.16; // leave a gap above the inner jib’s stay
    const g2 = triSail(j2Top, jbB, j2Foot, 0.5, LITE ? 5 : 8); jib.add(new THREE.Mesh(g2, K.sail), new THREE.Mesh(g2, K.sailBack));
    rig.push(lead, j2Top.toArray(), j2Top.toArray(), jTop.toArray(), j2Top.toArray(), jbB.toArray(), jbB.toArray(), [0, bowY - 0.6, zAt(1) + 0.2]);
    jibPts = { lead, j2Top: j2Top.toArray(), jbB: jbB.toArray(), dir: dir.toArray(), bsL, fz, fy }; // [Timothy v2] SAILS upgrade hangs an extra jib off these
  } else {
    rig.push(lead, jTop.toArray());
    const single = triSail(jTop, jTip, jFoot, 0.28, 4);
    jib.add(new THREE.Mesh(single, K.sail), new THREE.Mesh(single, K.sailBack));
  }
  jib.userData.reef = true;
  sails.push(jib);
  rig.push(jTop.toArray(), jTip.toArray());

  yield;
  { const ol = new Set([K.hull, K.cabin, K.mast, K.iron, K.gold, ...(ART ? [K.ironK] : [])]);
    (ART && LITE ? parts.flatten(ship, ol, new Set([K.hull, K.mast])) : parts).build(body, ol, boss ? 0.07 : 0.05, shadows); } // [Timothy v2] phone Low: merged // [Timothy] + kit barrels (kit wood / gold pieces skip the outline: tri budget)

  yield;
  // [Raul] PUMPFUN PIRATES crew: gunners at every gun + a few walkers in the waist (one draw call, LOD-culled)
  let hullDress = null, hullLegacy = null;
  if (ART) { // [Timothy v2] new upper works (hidden together with the base hull by shape-changing skins) + the old dressing for those skins
    const ol = new Set([K.upper, ...(LITE ? [] : [K.gold])]);
    hullDress = new THREE.Group(); hullDress.name = 'hull-dress'; (LITE ? dress.flatten(ship, ol, new Set([K.upper])) : dress).build(hullDress, ol, 0.05, shadows); body.add(hullDress);
    hullLegacy = new THREE.Group(); hullLegacy.name = 'hull-legacy'; legacy.build(hullLegacy, new Set([K.hull, K.cabin, K.mast, K.gold]), 0.05, shadows); hullLegacy.visible = false; body.add(hullLegacy);
  }
  yield;
  // [Timothy v2] CREW ANCHORS: named stand points the crew is placed from (today's chibi crew = placeholders; new pirate models drop in
  // per anchor later). { role: 'gunner'|'captain'|'deck'|'lookout', index, side, pos: Vector3 (body space, feet), facing: yaw (0 = +Z bow) }
  const helm = route ? route.helm : { x: 0, y: cabY0 + cabH + 0.15, z: cabZ + cabL / 2 - 0.75 }, capS = boss ? 1.6 : 1.35;
  const anchors = [];
  // [Raul] BANKSY: no pirate inside a cannon. Each gunner stands BEHIND his gun (inboard of the breech: base carriage + cascabel, or the
  // upgrade's big gun when opts.bigGun = its TRAITS.cannons 'big' scale), on the gun's own line, facing outboard. gunSlots = the footprint.
  const gunSlots = guns.map(g => ({ ...g, inner: g.x - g.sx * gIn, r: gR, gx: g.x - g.sx * (gIn + 0.38), gz: g.z }));
  gunSlots.forEach((g) => anchors.push({ role: 'gunner', index: g.i, side: g.sx > 0 ? 'port' : 'star', pos: new THREE.Vector3(g.gx, g.y, g.gz), facing: g.sx * Math.PI / 2, gun: new THREE.Vector3(g.x, g.y, g.z) }));
  anchors.push({ role: 'captain', index: 0, pos: new THREE.Vector3(helm.x, helm.y, helm.z - 0.40 * capS), facing: 0, wheel: new THREE.Vector3(helm.x, helm.y + 0.95 * capS, helm.z) });
  // [Raul] main-deck obstacles (body space boxes [x0, x1, z0, z1]): masts, every gun + its gunner, kegs / crate, castle ladders.
  // The deck walkers' lanes avoid them, the walls and each other; js/upgradeVisuals.js adds its deck parts and re-lanes (relaneCrew).
  const zB = route ? route.door.z : cabZ + cabL / 2, zF = art ? zAt(art.tF) : zAt(0.85), obs = [], dob = [];
  mastDefs.forEach(([tf]) => { if (!(route && zAt(tf) < zB)) dob.push([-0.58, 0.58, zAt(tf) - 0.58, zAt(tf) + 0.58]); }); // footing: 1.05 m partner block + chocks (half 0.53)
  dob.push(...stowed);
  if (route) {
    dob.push(route.reserved);
    const main = zAt(mastDefs[0][0]);
    dob.push([-0.53, 0.53, zB, main - 0.42]);
  }
  if (art) for (const sx of [1, -1]) { const runF = (art.Fc(art.tF) - deckAt(art.tF)) * 0.55 + 0.1;
    dob.push([sx * 0.9 - 0.36, sx * 0.9 + 0.36, zF - runF, zF, art.Fc(art.tF)+.04]); }
  const aftMast=mastDefs.find(([t])=>route&&zAt(t)<zB);
  // The plank can run underneath the old broad crew-station exclusion,
  // which includes space to work around the mount. Use the source mesh's
  // actual envelope for this one support surface, on both sides.
  const plankGunBox = boarding?.plank && gun.geometry.boundingBox;
  const plankGunObstacles = plankGunBox ? gunSlots.map(g => {
    const {min,max}=plankGunBox;
    const a=g.x+g.sx*min.x,b=g.x+g.sx*max.x;
    return [Math.min(a,b),Math.max(a,b),g.z+(g.sx>0?min.z:-max.z),g.z+(g.sx>0?max.z:-min.z)];
  }).filter(q=>q[2]<boarding.plank.z+boarding.plank.hw+.25&&q[3]>boarding.plank.z-boarding.plank.hw-.25) : null;
  const walkInfo = { aftMastFoot:aftMast?{z:zAt(aftMast[0]),y:route.lower.top,r:.54}:null, boardingBay:boarding, plankGunObstacles, ropePassage:ropeSlot<0?null:{slot:ropeSlot,z:spareZ}, z0: zB + 0.4, z1: zF - 0.4, half: (z) => shape.halfW(ZM.t(z)) * 0.9 - 0.12, base: dob, obs: [...dob, ...gunSlots.map(g => { const a = g.x + g.sx * 1.2, b = g.gx - g.sx * 0.32, h = Math.max(g.r, 0.32); return [Math.min(a, b), Math.max(a, b), g.z - h, g.z + h]; })], n: compactDeck ? 0 : 3, deckY: (z) => deckAt(ZM.t(z)) };
  walkInfo.gunHeight=gun.geometry.boundingBox.max.y;
  if(lookoutClearance)walkInfo.lookoutClearance=lookoutClearance;
  if(overboard)walkInfo.overboard=overboard;
  if(art){
    const start=zAt(art.tF), finish=zAt(.99), y0=deckAt(art.tF), y1=art.Fc(art.tF);
    walkInfo.forecastle={start,finish,deckY:z=>art.Fc(ZM.t(z)),
      width:z=>Math.max(.08,Math.abs(shellX(shape,ZM.t(z),0))-.065*Math.max(0,art.Fc(ZM.t(z))-shape.top(ZM.t(z)))),
      ladders:[-.9,.9].map(x=>({x,z:start,foot:{x,y:y0,z:start-(y1-y0)*.55-.40},
        top:{x,y:y1,z:start+.48},lip:{x,y:y1+.015,z:start-.04}}))};
  }
  const stairs=route?.plan?.hold?.stairs;
  if(stairs)walkInfo.obs.push([stairs.x-stairs.hx-.28,stairs.x+stairs.hx+.08,stairs.z-stairs.hz,stairs.z+stairs.hz]);
  const lanes = compactDeck ? [] : walkLanes(walkInfo);
  const deckPts = route ? [] : [[0.75, deckAt(0.52), zAt(0.42)], [-0.75, deckAt(0.52), zAt(0.58)], [0.8, deckAt(0.7), zAt(0.7)], [-0.8, deckAt(0.36), zAt(0.36)]];
  lanes.forEach((l, i) => { if (i < 4) deckPts[i] = [l.x, deckAt(ZM.t((l.a + l.b) / 2)), (l.a + l.b) / 2]; }); // [Raul] idle deck spots on clear deck (one sat inside the stern room)
  // Keep both stairs and the helm landing clear of idle crew.
  if (art && !compactDeck) deckPts.push([1.0, art.Fc(0.852), zAt(0.852)], [-1.0, art.Fc(0.852), zAt(0.852)]); // forecastle spots aft of the bow chasers
  deckPts.forEach((p, i) => anchors.push({ role: 'deck', index: i, pos: new THREE.Vector3(...p), facing: 0 }));
  const deck = { zA: zAt(STRETCH_T0), zB: zAt(STRETCH_T1), lf: len * stretch, l: len, depth, drop: deckDrop }; // walkers follow the deck sheer (crew.js)
  { const cr = addCrew(ship, { mergedCrew: !!opts.mergedCrew, anchors, lower:route?.plan?.hold?.guns, transferDeckhands:!!opts.captainDeck&&!!opts.ropeBoarding&&!opts.aiPilly&&!boss,
    helmKit: { deck: K.deck.map, gold: K.gold.map, wood: K.S.wood, trim: K.S.artTrim ?? K.S.trim }, walk: { z0: zAt(0.3), z1: zAt(0.74), y: deckAt(0.52), lanes, deck }, boss, aiPilly: !!opts.aiPilly }); if (cr) body.add(cr); } // [v95] + captain; AI-only Pilly (opts.aiPilly) — never skin_* player schemes

  yield;
  // Water mask: an invisible depth-only lid over the hull opening at gunwale height. It renders after the
  // ship (so the deck stays visible) but before the ocean (renderOrder 2), so wave crests that rise above
  // the deck can never show inside the hull. Scales with the ship (frigates / galleons / boss).
  const lid = new THREE.Mesh(deckGeometry(len, shape, -0.06, 1.0, null, ZM.z, stretch), WATER_MASK);
  lid.renderOrder = 1; lid.userData.waterMask = true;
  body.add(lid);

  // rigging lines
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rig.flat(), 3));
  const standingRig = new THREE.LineSegments(rg, K.rope);
  standingRig.userData.shipRig = true;
  body.add(standingRig);

  // flag (animated cloth, CPU wave)
  const fw = len * 0.3 * flagScale, fh = fw * 0.66;
  const fGeo = new THREE.PlaneGeometry(fw, fh, 12, 6);
  fGeo.translate(-fw / 2, fh / 2, 0); // attach edge at x=0
  fGeo.rotateY(-Math.PI / 2);        // stream toward -Z (aft)
  const flag = new THREE.Group();
  const fm = flagMats(flagMap);
  flag.add(new THREE.Mesh(fGeo, fm[0]), new THREE.Mesh(fGeo, fm[1]));
  flag.geometry = fGeo;
  flag.position.y = -fh * 0.05 + 0.4; flagPole.add(flag); flagPole.userData.fw = fw; flagPole.userData.fh = fh;
  const pole = new THREE.Mesh(cyl(0.06, 0.06, fh + 1.2, 5), K.mast); pole.position.y = fh / 2 + 0.4; flagPole.add(pole);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), K.gold); knob.position.y = fh + 1.0; flagPole.add(knob);
  const base = fGeo.attributes.position.array.slice();

  ship.userData = { gunCs: cs, body, muzzles, lowerMuzzles:battery?.muzzles, lowerBattery:battery, showLowerBattery, sails, flag, flagBase: base, len: fullLen, baseLen: len, hitLen: opts.hitLen ?? fullLen, beam, depth, deckY, lanterns }; // [v97] hitLen: the hit box (stretch ≤ +10%, Waves none)
  // [Raul] upgrade visuals: hull/mast/cabin layout so js/upgradeVisuals.js can attach upgrade layers (no visual change here)
  // [v97] enemy ships get the spyglass lookout like yours: a pirate with a telescope patrolling the main crow's nest
  // (merged into the same crew mesh, visual only; player ships add theirs from js/upgradeVisuals.js with SPYGLASS)
  if (opts.lookout && nestAt && crewLodOf(body)) addLookout(ship, body, { mergedCrew: !!opts.mergedCrew, at: { x: 0, y: nestAt.y + 0.3, z: nestAt.z }, r: 0.5, size: boss ? 1.0 : 0.9, aiPilly: !!opts.aiPilly });
  if (SCHEME_OUTFIT[scheme]) dressCrew(body, opts.outfit || SCHEME_OUTFIT[scheme]); // [v97] enemy crews in enemy colours
  // Map identity survives material clones, rig animation and local mesh merges.
  // Only standard kit colours are tagged; no material/texture is changed here.
  if (scheme==='player'&&!boss) ship.userData.defaultPaintMaps=Object.fromEntries(
    [[K.hull,'hull'],[K.upper,'upper'],[K.gold,'trim'],[K.goldK,'trim'],[K.sail,'sails'],[K.sailBack,'sails']]
      .filter(([m])=>m?.map).map(([m,role])=>[m.map.uuid,role]));
  ship.userData.buildOpts = opts; ship.userData.gunGap = Math.min(0.07, 0.5 / Math.max(1, cannonsPerSide));
  if (ship.userData.crew?.uGap) ship.userData.crew.uGap.value = ship.userData.gunGap;
  ship.userData.jibPts = jibPts; ship.userData.figure = figInfo; ship.userData.kitMats = ART ? { lid: K.lid, band2: K.band2, upper: K.upper, gold: K.gold, winArt: K.winArt, hull: K.hull, deck: K.deck } : null; ship.userData.anchors = anchors; ship.userData.hullDress = hullDress; ship.userData.hullLegacy = hullLegacy; ship.userData.art = art;
  { const root = new THREE.Group(); root.name = 'crew-anchors'; const n = {}; // empties, one per anchor (named role_side_index), for tools / later GLB crews
    for (const a of anchors) { const o = new THREE.Object3D(); o.name = [a.role, a.side, a.index].filter(v => v !== undefined).join('_'); o.position.copy(a.pos); o.rotation.y = a.facing; o.userData.anchor = a; root.add(o); a.node = o; }
    body.add(root); }
  if (route) ship.userData.captainRoute = route;
  ship.userData.walkInfo = walkInfo; ship.userData.walkLanes = lanes; ship.userData.deckObs = obs; ship.userData.gunT = GT; ship.userData.rowFit = rowFit; ship.userData.gunSlots = gunSlots; ship.userData.room = route ? { ...route.room, z0:route.room.z, z1:zB, y0:route.room.floor, y1:route.lower.top } : { z0: zAt(0), z1: cabZ + cabL / 2, y0: cabY0, y1: cabY0 + cabH, w: cabW / 2 }; // [Raul] tests + upgrade layers
  placeCrew(ship); // [Raul] gunners by their guns + walker lanes round everything (upgrade builds re-run it with their deck parts)
  // Immutable authored shell profile for exterior swim movement; build/skin
  // transform is read from the live scene node, not the combat hit box.
  ship.userData.swimHull=shipSwimProfile({len,beam,depth,stretch,quarters,boarding});
  ship.userData.layout = { shape, deckDrop, mastDefs, cab: { z: cabZ, l: cabL, w: cabW, h: cabH, y0: cabY0 }, bowY, bsL, trident, flagPole, zAt, tAt: ZM.t, stretch };
  if(!opts.compiledRudder)addSimpleRudder(ship,{back:zAt(0),heel:shape.keel(.02)+.055*depth,head:deckAt(.37)-.22*depth,width:.39*depth,depth,material:K.mast});
  yield;
  if (SHIP_MERGE) { const mark = (v, d = 0) => { if (!v || d > 3) return; if (v.isObject3D) { v.traverse(o => { o.userData.noMerge = true; }); return; } if (Array.isArray(v)) v.forEach(x => mark(x, d + 1)); else if (typeof v === 'object' && !v.isMaterial && !v.isTexture && !v.isBufferGeometry) Object.values(v).forEach(x => mark(x, d + 1)); };
    for (const [k, v] of Object.entries(ship.userData)) if (k !== 'body') mark(v);
    ship.userData.merged = mergeShipBody(body); } // [perf4] same-material body parts -> one mesh (&shipmerge=0)
  ship.userData.isShip = true; // [dock-lag] ships are tagged (js/staticMerge.js + pvp.js remote-ship warm / far crew rely on it)
  return ship;
}

export function animateShip(ship, t, sailLevel = 1) {
  ship.userData.lowerBattery?.tick();
  if (ship.userData.harborModel) return;
  const { flag, flagBase, sails } = ship.userData;
  const p = flag.geometry.attributes.position;
  const flow = currentFlow(ship);
  const drive = flow?.x || 0, cross = flow?.y || 0;
  const length = flag.geometry.parameters.width;
  for (let i = 0; i < p.count; i++) {
    const z = flagBase[i * 3 + 2], y = flagBase[i * 3 + 1];
    const d = -z; // distance from pole
    const free = d / length;
    const flutter = Math.sin(d * 1.3 - t * 7 + y * 0.4) + 0.29 * Math.sin(d * 3 - t * 11);
    const sag = length * free * free * (0.108 - 0.075 * drive);
    p.setX(i, d * ((0.115 - 0.045 * drive) * flutter + 0.20 * free * cross));
    p.setY(i, y - sag * (1 + 0.38 * Math.sin(t * 3 + d)));
  }
  p.needsUpdate = true;
  // furl sails up to the yard with sail level (0..1)
  const s = 0.16 + 0.84 * sailLevel;
  for (const sl of sails) {
    if (sl.userData.reef) {
      for (const mesh of sl.children) {
        const weights = mesh.morphTargetInfluences;
        weights[0] += (1 - sailLevel - weights[0]) * 0.08;
      }
    } else {
      sl.scale.y += (s - sl.scale.y) * 0.08;
      sl.scale.z += ((0.35 + 0.65 * sailLevel) - sl.scale.z) * 0.08;
    }
  }
}

const _flagMats = new Map();
export function flagMats(map) {
  if (!_flagMats.has(map)) _flagMats.set(map, [toon(0xffffff, map, { side: THREE.FrontSide }), toon(0xffffff, mirror(map), { side: THREE.BackSide })]);
  return _flagMats.get(map);
}
// free a removed ship's GPU geometry (materials/textures are shared per scheme and kept)
export function disposeShip(ship) { clearStandardShipPaint(ship); releaseShadowProxies(ship); ship.traverse(o => { if (o.geometry && !o.userData.sharedGeo) o.geometry.dispose(); if (typeof o.userData.dispose === 'function') try { o.userData.dispose(); } catch {} }); const owned = flatShipMaterials.get(ship); if (owned) { flatShipMaterials.delete(ship); for (const m of owned) { flatMaterialOwners.delete(m); m.dispose(); } owned.clear(); } unmarkLocalIn(ship); } // [shop-exit-crash] + its shadow proxies + its captain figure (js/pirates.js LIVE / local-gear lists held the whole old ship)
