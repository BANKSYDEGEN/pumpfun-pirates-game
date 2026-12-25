import { updateFlyingParrot } from './parrotFlight.js';
// [Timothy] PUMPFUN PIRATES island shop: REAL 3D card art for every gear item (BANKSY: "Make sure in clothes shop all items render
// as real items"). One small offscreen three.js renderer draws Raul's v4 pirate wearing the item (applyGear + gear_hi / gear_lo.glb,
// the very meshes the game draws), framed on that item: hats in your hat colour, clothes in your ship skin's colours, eyewear,
// all 7 parrots, both hooks; treasure maps get a little rendered scroll.
//
//   import { gearThumb, gearThumbEl, gearLive } from './gearThumbs.js';
//   gearThumb(slot, id, { skin, hatColor, hookSide, legSide, skinColor, hairColor, w, h }) -> Promise<dataURL>   cached per item + what
//   changes its look (skin for clothes, hatColor for hats, the side for hooks / pegs, your skin + hair colour for all)
//   gearThumbEl(slot, id, opts) -> <img>: the pre-baked PNG (assets/pirates/thumbs/<slot>_<id>.png) at once, the live render when ready
//   gearLive(el, slot, id, opts) -> stop(): a slowly turning preview of the item in el (a <canvas>), stops itself when el leaves the page
//
// Cost: renders are queued, ONE per animation frame (~3-15 ms on a phone), so opening the shop never hitches a frame; the renderer
// (one WebGL context, <= 320 px) is released 15 s after the last use. Nothing here touches the game scene, stats or the network.
import { devHook } from './env.js'; // [security L] console/test hook: local dev servers only
import * as THREE from 'three';
import { pirateFigure } from './pirates.js';
import { pirateLookRevision } from './pirateGLB.js';
import { gfxFlags } from './phoneMode.js';
import { v8CoatAsset, v8DeckAsset,skullTextureReady } from './pirateItems.js';
import { applyGear, normalizeGear, raulItemOf, getWardrobeRenderer } from './pirateGear.js';

const LOW = (() => { try { return /quality=low/.test(location.search) || matchMedia('(pointer: coarse)').matches; } catch { return false; } })();
// Canonical gear art: the existing male/female PNG paths now hold real V9 fitted-body renders.
// Ship-only and standalone companion art retain their independent assets.
const PNG = (slot, id) => new URL(`../assets/pirates/thumbs/${slot}_${id}.png`, import.meta.url).href;
export const thumbFallback = PNG;
const SHIP_SLOTS = new Set(['flag', 'figure']);   // [Raul shop items 2] ship items: the pre-baked PNG only (no pirate to dress)
const legacyFallbackOf = (slot, id, o) => o.png
  ? new URL(`../assets/pirates/thumbs/${o.png}.png`, import.meta.url).href
  : slot === 'outfit' && id === 'shirt' && (o.body | 0) === 1
    ? PNG('r2/outfit', 'shirt_f') // baked once with the real V7 Low garment, not the legacy V6 sash
    : PNG(slot, (o.body | 0) && slot !== 'beard' && !SHIP_SLOTS.has(slot) ? id + '_f' : id);
const refittedShirt = id => id === 'shirt' || id === 'tshirt' || id === 'tank';
const fallbackOf = (slot, id, o) => !o.png && slot === 'outfit' && refittedShirt(id)
  ? PNG('refit807/outfit', id + ((o.body | 0) === 1 ? '_f' : ''))
  : legacyFallbackOf(slot, id, o);
function loadBakedThumb(img,slot,id,o,fallback = null) {
  const preferred = fallbackOf(slot,id,o), legacy = legacyFallbackOf(slot,id,o);
  const sources = [...new Set([preferred,legacy,fallback].filter(Boolean))];
  let i = 0;
  img.onerror = () => {
    if (++i < sources.length) { img.src = sources[i]; return; }
    img.onerror = null; img.style.visibility = 'hidden';
  };
  img.src = sources[i];
}
const phoneAsset = () => typeof navigator !== 'undefined' && (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches));
const lodOf = (o) => o.lod || (gfxFlags.previewQuality === 'low' || (!gfxFlags.previewQuality && LOW) ? 'lo' : 'hi');
function assetKey(slot, id, o) {
  if (slot === 'map') return 'map';
  const lod = lodOf(o), version = pirateLookRevision({ lod, compactV9:true, phone: phoneAsset(), compact:gfxFlags.compact||gfxFlags.phoneMode,ultra:gfxFlags.ultra&&!gfxFlags.phoneMode,pcHigh:gfxFlags.nativeTex&&!gfxFlags.phoneMode, query: typeof location !== 'undefined' ? location.search : '' });
  const v8=version>=8;
  const p = { lod, v8, v9:version===9, female: (o.body | 0) === 1 };
  const activated = { ...(o.wear || {}), [slot]: id };
  const assets = ['outfit', 'pants', 'boots'].map((slot) => {
    const rid = raulItemOf(slot, activated[slot], o);
    return v8CoatAsset(p, rid, lod === 'lo') || v8DeckAsset(p, rid, lod === 'lo') || '';
  });
  const detail=version===9&&(lod==='lo'||phoneAsset()||gfxFlags.compact||gfxFlags.phoneMode)?'compact':'full';
  return `v${version}-${lod}-${detail}:${assets.join(',')}`;
}
// framing per slot (pirate space: y up, +z = the pirate's front, +x = his left; height 1.75 m)
//   c = look-at point, d = camera direction, r = half the shown height
const FRAME = {   // measured from the skinned item bounds in the idle pose (big-head v4: head ~1.2-1.75 m, hands ~0.55 m)
  hat:    { c: [0, 1.68, 0.05], d: [0.3, 0.3, 1], r: 0.42 },   // [v142] v5 heads: tall hats (captain's hat to ~2.05 m) no longer cut at the top
  eyes:   { c: [0, 1.29, 0.12], d: [0.22, 0.05, 1], r: 0.3 },   // [v142] v5 eye line ~1.27 m
  face:   { c: [0, 1.22, 0.12], d: [0.22, 0.05, 1], r: 0.32 },   // [v145] face paint: eyes to chin
  outfit: { c: [0, 0.9, 0], d: [0.3, 0.12, 1], r: 0.52 },
  parrot: { c: [0.27, 1.28, 0], d: [0.9, 0.2, 0.85], r: 0.36 },
  hook:   { c: [-0.25, 0.68, 0.06], d: [-0.75, 0.25, 1], r: 0.2 },   // [v142] v5 shorter arms: the hand sits higher / closer in
  leg:    { c: [-0.14, 0.2, 0.05], d: [-0.25, 0.35, 1], r: 0.3 },   // right leg; LEFT = mirrored [v142] v5 peg y 0-0.33
  beard:  { c: [0, 1.12, 0.12], d: [0.35, 0.05, 1], r: 0.36 },   // [Raul shop items 2] chin to chest (braids)
  ears:   { c: [0.18, 1.2, 0.0], d: [0.85, 0.05, 0.75], r: 0.24 },
  teeth:  { c: [0, 1.15, 0.15], d: [0.1, 0.02, 1], r: 0.15 },
  boots:  { c: [0, 0.09, 0.06], d: [0.95, 0.28, 0.75], r: 0.15 },   // [v6-store-clothes] BANKSY 1:52 PM "better previews": side 3/4 close-up of the shoe pair, filling the card
  pants:  { c: [0, 0.5, 0.02], d: [0.35, 0.1, 1], r: 0.44 },     // [v6-store-clothes] hips to ankles (was the outfit torso frame)
  cape:   { c: [0, 0.85, -0.05], d: [0.7, 0.15, -1], r: 0.6 },
  full:   { c: [0, 0.98, 0], d: [0.2, 0.06, 1], r: 1.12 },   // [v6-store-clothes] CHANGING ROOM: head to feet
  // [Raul items redo 2] the ground pets stand by the captain's left foot (js/petRig.js anchors x 1.25 for the 1.75 m mannequin)
  'parrot:pet_cat': { c: [0.47, 0.2, 0.05], d: [0.75, 0.22, 1], r: 0.27 }, 'parrot:pet_cat_black': { c: [0.47, 0.2, 0.05], d: [0.75, 0.22, 1], r: 0.27 }, 'parrot:pet_monkey': { c: [0.56, 0.36, 0.05], d: [0.45, -0.05, 1], r: 0.46 },
  'parrot:pet_chimp': { c: [0.64, 0.4, 0.05], d: [0.45, -0.05, 1], r: 0.5 }, 'parrot:pet_gorilla': { c: [0.85, 0.5, 0.05], d: [0.75, 0.22, 1], r: 0.62 }, 'parrot:pet_gorilla_white': { c: [0.85, 0.5, 0.05], d: [0.75, 0.22, 1], r: 0.62 }, 'parrot:pet_tiger': { c: [0.62, 0.46, 0.05], d: [0.6, 0.0, 1], r: 0.64 },
  // One-piece wrestling gear extends below the waist, unlike the shirt crops.
  'outfit:singlet': { c: [0, .72, .04], d: [.3, .12, 1], r: .50 },
  'hat:crown_imperial': { c: [0, 1.82, 0.05], d: [0.3, 0.22, 1], r: 0.5 },
  'hat:mask_luchador': { c: [0, 1.4, 0.05], d: [0.3, 0.12, 1], r: 0.36 },   // [Raul wrestler] the full-head mask: brow skull to the open chin   // [v143] the tall Imperial Crown (cross ~2.2 m) with the face under it
};
// the frame for this slot, mirrored to the pirate's LEFT (+x) for a left hook / peg
function frameOf(slot, o, id) { if (o?.frame === 'full') return FRAME.full; const F = FRAME[slot + ':' + id] || FRAME[slot] || FRAME.outfit, side = slot === 'hook' ? o.hookSide : slot === 'leg' ? o.legSide : 'R';
  return side === 'L' ? { c: [-F.c[0], F.c[1], F.c[2]], d: [-F.d[0], F.d[1], F.d[2]], r: F.r } : F; }
// Fit the rendered footwear (including its cuffs and soles), not a fixed
// ankle-height crop. Keep a stable frame across the live turn; the bounds
// are sampled once per dressed mesh, never on every preview frame.
const shoeFrames = new WeakMap();
function shoeFrame(boot) {
  const index = boot.geometry.index, P = boot.geometry.attributes.position;
  let fit = shoeFrames.get(boot);
  if (fit?.index === index && fit.P === P) return fit;
  if (!P?.count || index?.count === 0) return null;
  fig.updateMatrixWorld(true);
  const transform = new THREE.Matrix4().copy(fig.matrixWorld).invert().multiply(boot.matrixWorld);
  const box = new THREE.Box3(), p = new THREE.Vector3();
  const used = index ? new Uint8Array(P.count) : null;
  for (let j = 0, n = index?.count ?? P.count; j < n; j++) {
    const i = index ? index.getX(j) : j;
    if (used?.[i]) continue;
    if (used) used[i] = 1;
    boot.getVertexPosition(i, p);
    box.expandByPoint(p.applyMatrix4(transform));
  }
  if (box.isEmpty()) return null;
  fit = { index, P, box, center: box.getCenter(new THREE.Vector3()), ranges: new Map() };
  shoeFrames.set(boot, fit);
  return fit;
}
const shoeY = new THREE.Vector3(0, 1, 0);
function aimPreview(slot, id, opts, w, h, turn=false) {
  const F = frameOf(slot, opts, id), d = new THREE.Vector3(...F.d).normalize();
  const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  let dist = F.r / tan;
  const boot = slot === 'boots' && opts.frame !== 'full' && fig.userData.v4?.items?.boots?.obj;
  const fit = boot && shoeFrame(boot);
  if (!fit) {
    cam.position.set(...F.c).addScaledVector(d, dist);
    cam.lookAt(...F.c);
    return;
  }
  // Use both viewport axes: portrait details and a narrow card need more
  // room for the pair. A fixed conservative fit covers the whole turn.
  const aspect = w / h, key = aspect + ':' + turn;
  let needed = fit.ranges.get(key);
  if (needed === undefined) {
    const right = new THREE.Vector3().crossVectors(shoeY, d).normalize();
    const up = new THREE.Vector3().crossVectors(d, right);
    const half = fit.box.getSize(new THREE.Vector3()).multiplyScalar(.5);
    const p = new THREE.Vector3();
    const angles = turn ? [-.7, -.525, -.35, -.175, 0, .175, .35, .525, .7] : [0];
    needed = dist * .8;
    for (const yaw of angles) for (const x of [-half.x, half.x]) for (const y of [-half.y, half.y]) for (const z of [-half.z, half.z]) {
      p.set(x, y, z).add(fit.center).applyAxisAngle(shoeY, yaw).sub(fit.center);
      needed = Math.max(needed, p.dot(d) + Math.max(Math.abs(p.dot(right)) / aspect, Math.abs(p.dot(up))) / (tan * (turn ? .88 : .91)));
    }
    fit.ranges.set(key, needed);
  }
  const target = fit.center;
  cam.position.copy(target).addScaledVector(d, needed);
  cam.lookAt(target);
}
const lookOf = (slot, o) => slot === 'map' ? '' : [slot === 'outfit' || o.wear?.outfit ? (o.skin || 'classic') + ':' + (o.outfitColor | 0) : '', slot === 'hat' ? (o.hatColor | 0) : '', slot === 'hook' ? (o.hookSide === 'L' ? 'L' : 'R') : '',
  slot === 'leg' ? (o.legSide === 'L' ? 'L' : 'R') : '', o.skinColor | 0, o.hairColor | 0, o.body | 0, o.eyeColor | 0, slot === 'cape' ? (o.capeColor | 0) : '', slot === 'pants' ? (o.pantsColor | 0) : '', slot === 'boots' ? (o.bootsColor | 0) : '', o.wear ? JSON.stringify(o.wear) + (o.skin || '') : '',o.colors?JSON.stringify(o.colors):''].join('|');   // [Timothy] wear = other items worn under it (the Crew Shop's uniform)
const keyOf = (slot, id, o) => `${slot}:${id}|${lookOf(slot, o)}|${o.w || TW}x${o.h || TH}|${assetKey(slot, id, o)}|${o.frame || ''}`;
const TW = 200, TH = 102;   // the shop card swatch is 150 x 76 (css .ishop-sw), drawn at ~1.33x
const cache = new Map();   // key -> dataURL
let previewGeneration = 0, dressing = 0, workEpoch = 0;
let activeJob = null;
const jobCurrent = job => job.epoch === workEpoch && (!job.o.previewActive || job.o.previewActive());
let R = null, scene = null, cam = null, fig = null, figP = null, figLod = null, figBorrowed = false, scroll = null, idleT = 0;
const queue = []; let pumping = false;
export const thumbStats = { renders: 0, ms: [], dressMs: [], drawMs: [], firstReadyMs: 0 };

// The borrowed phone renderer is the persistent world renderer. A V7
// preview has its own body shader and cloned skeleton, but its GLB/profile
// vertex attributes and atlas maps are shared with the game. Release only
// resources whose individual ownership is explicit, after the dress queue
// has finished. A disposed preview cannot be drawn again.
function retireFigure() {
  if (!fig) return;
  const p=fig.userData.v4;
  fig.removeFromParent(); fig.userData.dispose?.();
  if(!figBorrowed||!p?.v7||p.dispose)return;
  const seen=new Set();
  const release=x=>{if(x&&!seen.has(x)){seen.add(x);x.dispose?.();}};
  p.mixer?.stopAllAction(); if(p.scene)p.mixer?.uncacheRoot(p.scene);
  for(const mesh of p.atlasMeshes||[]){
    release(mesh.skeleton);
    for(const m of [].concat(mesh.material||[]))release(m);
    const g=mesh.geometry;
    // ownGeo was allocated by ownGeometry for this wearer. Its fitted index
    // differs from baseIndex only when applyHide allocated a private index.
    // Shared vertex attributes must not be deleted by WebGLGeometries.
    if(mesh.userData.ownGeo&&g?.userData.baseIndex&&!seen.has(g)){
      for(const k of Object.keys(g.attributes))g.deleteAttribute(k);
      g.morphAttributes={};
      if(g.index===g.userData.baseIndex)g.setIndex(null);
      release(g);
    }
  }
  // Same ownership as dressClothes / winterCap's existing replacement path.
  if(p.gearMesh){p.gearMesh.removeFromParent();release(p.gearMesh.geometry);if(p.gearMesh.userData.bird)release(p.gearMesh.material);p.gearMesh=null;}
  if(p.winterCap){p.winterCap.removeFromParent();release(p.winterCap.geometry);release(p.winterCap.material);p.winterCap=null;}
}
function setup(lod, body, borrow=false) {
  if (!R&&!borrow) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    R = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: !LOW && gfxFlags.previewQuality !== 'low', preserveDrawingBuffer: true, powerPreference: 'low-power' });
    R.setPixelRatio(1); R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15; R.setClearColor(0x000000, 0);
  }
  if (!scene) {
    scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xfff4e0, 0x3a4a5a, 1.7));
    const key = new THREE.DirectionalLight(0xffffff, 2.3); key.position.set(2, 4, 3); scene.add(key);
    const rim = new THREE.DirectionalLight(0xbfd8ff, 0.9); rim.position.set(-2, 2, -3); scene.add(rim);
    cam = new THREE.PerspectiveCamera(28, 1, 0.05, 20);
  }
  const version=pirateLookRevision({lod,compactV9:true,phone:phoneAsset(),compact:gfxFlags.compact||gfxFlags.phoneMode,ultra:gfxFlags.ultra&&!gfxFlags.phoneMode,pcHigh:gfxFlags.nativeTex&&!gfxFlags.phoneMode,query:typeof location!=='undefined'?location.search:''});
  const profileKey=[version,lod,body|0,!!gfxFlags.ultra,!!gfxFlags.compact,!!gfxFlags.phoneMode,!!gfxFlags.nativeTex].join('/');
  if (figP && figLod === profileKey) return figP;
  // Crew and desktop item details share this renderer, not the first mannequin's LOD.
  if (fig) retireFigure();
  figBorrowed = borrow;
  figLod = profileKey;
  const t0 = performance.now();
  figP = new Promise((res, reject) => {
    fig = pirateFigure({ bodyFromGear: true, female: (body | 0) === 1, look: { skin: 0, hair: 0 }, low: lod === 'lo', height: 1.75, clip: 'idle',
      onReady: (p) => { p.wardrobePreview = true; thumbStats.firstReadyMs = Math.round(performance.now() - t0); res(p); },
      onLoadFailure: () => reject(new Error('Preview pirate model unavailable'))
    });
    scene.add(fig);
  }).catch((error) => {
    retireFigure(); fig = figP = figLod = null; figBorrowed = false;
    throw error;
  });
  return figP;
}
const IDLE_MS = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 3000 : 15000; // [shop-exit-crash] phones: free this 2nd GL context sooner (iOS drops the game's own context under memory pressure)
function release(force = false) { if (!scene || (!force && performance.now() - idleT < IDLE_MS) || queue.length || LIVE.size || dressing || pumping) return;
  try { if(figBorrowed)retireFigure();else fig?.userData.dispose?.(); } catch {} R?.dispose(); R?.forceContextLoss?.(); R = scene = cam = fig = figP = figLod = null; figBorrowed = false; }
setInterval(release, IDLE_MS === 3000 ? 1500 : 5000);

// a little treasure map scroll (parchment with a dotted path and a red X between two wooden rolls)
function mapScroll() {
  if (scroll) return scroll;
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const g = cv.getContext('2d');
  g.fillStyle = '#ead7a4'; g.fillRect(0, 0, 256, 160); g.fillStyle = 'rgba(120,80,30,.18)'; for (let i = 0; i < 40; i++) g.fillRect(Math.random() * 256, Math.random() * 160, 6, 3);
  g.fillStyle = '#7fb6c9'; g.beginPath(); g.ellipse(70, 60, 38, 26, 0.3, 0, 7); g.fill(); g.fillStyle = '#9bc46a'; g.beginPath(); g.ellipse(180, 95, 50, 34, -0.2, 0, 7); g.fill();
  g.strokeStyle = '#6b4527'; g.lineWidth = 4; g.setLineDash([8, 7]); g.beginPath(); g.moveTo(40, 130); g.bezierCurveTo(90, 40, 140, 150, 186, 88); g.stroke(); g.setLineDash([]);
  g.strokeStyle = '#c4161c'; g.lineWidth = 9; g.beginPath(); g.moveTo(176, 78); g.lineTo(198, 100); g.moveTo(198, 78); g.lineTo(176, 100); g.stroke();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const grp = new THREE.Group(); const W = 0.9, H = 0.56;
  const pg = new THREE.PlaneGeometry(W, H, 16, 1), pos = pg.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, 0.06 * Math.cos(x / W * Math.PI * 2)); } pg.computeVertexNormals();
  grp.add(new THREE.Mesh(pg, new THREE.MeshToonMaterial({ map: tex, side: THREE.DoubleSide })));
  const wood = new THREE.MeshToonMaterial({ color: 0x8a5a32 }), paper = new THREE.MeshToonMaterial({ color: 0xd9c08a });
  for (const sx of [-1, 1]) { const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, H + 0.02, 14), paper); roll.position.set(sx * W / 2, 0, 0.06); grp.add(roll);
    for (const sy of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), wood); k.position.set(sx * W / 2, sy * (H / 2 + 0.04), 0.06); grp.add(k); } }
  grp.rotation.set(-0.5, 0.25, 0.08); return (scroll = grp);
}

const dressKey = (slot, id, o) => `${slot}:${id}|${lookOf(slot, o)}|${assetKey(slot,id,o)}`;
async function dressFor(slot, id, o) {
  dressing++; try {
  await setup(lodOf(o), o.body,!!o.borrow);
  // Framing-only coverage: keep classic pants beneath item close-ups unless these cards show pants/boots or explicitly use a crew uniform.
  const cover = (typeof location === 'undefined' || !/[?&]crewholes=0(?:&|$)/.test(location.search)) && slot !== 'pants' && slot !== 'boots' && !o.wear?.pants;
  await applyGear(fig, normalizeGear({ ...(o.wear || {}), [slot]: id, hatColor: o.hatColor | 0, hookSide: o.hookSide, legSide: o.legSide, skinColor: o.skinColor | 0, hairColor: o.hairColor | 0, body: o.body | 0, eyeColor: o.eyeColor | 0, outfitColor: o.outfitColor | 0, capeColor: o.capeColor | 0, pantsColor: o.pantsColor | 0, bootsColor: o.bootsColor | 0, ...(cover ? { pants: 'classic_pants' } : null) }), o.colors || (o.skin?{skin:o.skin}:null));
  if ((slot==='outfit'&&['shirt','tshirt','tank','singlet'].includes(id))||id==='privateer_skull'||id==='privateer_sash')await skullTextureReady();
  fig.userData.thumbKey = dressKey(slot, id, o);
  } finally { dressing--; }
}
async function renderOne(slot, id, o, current) {
  if(!current())return null;
  const p = await setup(lodOf(o), o.body,!!o.borrow);
  if(!current())return null; const w = Math.min(1024, o.w || TW), h = Math.min(1024, o.h || TH); const t0 = performance.now();
  const isMap = slot === 'map';
  if (isMap) { fig.visible = false; const s = mapScroll(); if (!s.parent) scene.add(s); s.visible = true; cam.position.set(0, 0.25, 1.9); cam.lookAt(0, 0, 0); }
  else {
    if (scroll) scroll.visible = false; fig.visible = true;
    const td = performance.now(); await dressFor(slot, id, o); if(!current())return null; thumbStats.dressMs.push(Math.round((performance.now() - td) * 10) / 10);
    await new Promise((r) => requestAnimationFrame(r));   // dress and draw in separate frames (each stays short)
    if(!current())return null;
    (fig.userData.v4 || p).mixer?.setTime(0.35); updateFlyingParrot(fig.userData.v4 || p, 1/30, null, true); fig.updateMatrixWorld(true); // [v112] the body may have been swapped (BODY pick)
    aimPreview(slot, id, o, w, h);
  }
  cam.aspect = w / h; cam.updateProjectionMatrix();
  if(!current())return null;
  const tr=performance.now();
  let url;
  if(o.borrow){url=sharedStill(w,h);}
  else{
    if(R.domElement.width!==w||R.domElement.height!==h)R.setSize(w,h,false);
    R.render(scene,cam);url=R.domElement.toDataURL('image/png');
  } thumbStats.drawMs.push(Math.round((performance.now() - tr) * 10) / 10);
  const ms = performance.now() - t0; thumbStats.renders++; thumbStats.ms.push(Math.round(ms * 10) / 10); idleT = performance.now();
  return url;
}
// Phones render one small still through the already-existing game context.
 // Preserve every renderer setting we touch. No new context, image loop or
 // resizing of the live canvas; the temporary render target is always freed.
function sharedStill(w,h){
  const r=getWardrobeRenderer();if(!r||r.xr.isPresenting||r.getContext().isContextLost())return null;
  const target=new THREE.WebGLRenderTarget(w,h,{depthBuffer:true});
  target.texture.colorSpace=THREE.SRGBColorSpace;
  const saved=r.getRenderTarget(),face=r.getActiveCubeFace(),mip=r.getActiveMipmapLevel();
  const clear=new THREE.Color();r.getClearColor(clear);
  const alpha=r.getClearAlpha(),auto=r.autoClear,xr=r.xr.enabled;
  const viewport=r.getViewport(new THREE.Vector4()),scissor=r.getScissor(new THREE.Vector4()),test=r.getScissorTest();
  try {
    r.xr.enabled=false;r.autoClear=true;r.setClearColor(0,0);r.setRenderTarget(target);
    r.render(scene,cam);
    const rgba=new Uint8Array(w*h*4);r.readRenderTargetPixels(target,0,0,w,h,rgba);
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d'),im=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)im.data.set(rgba.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);
    ctx.putImageData(im,0,0);return c.toDataURL('image/png');
  } finally {
    r.setRenderTarget(saved,face,mip);r.setViewport(viewport);r.setScissor(scissor);r.setScissorTest(test);
    r.setClearColor(clear,alpha);r.autoClear=auto;r.xr.enabled=xr;target.dispose();
  }
}
function pump() {
  if (pumping) return; pumping = true;
  const step = async () => {
    if (dressing) { requestAnimationFrame(step); return; }
    const job = queue.shift(); if (!job) { pumping = false; return; }
    activeJob=job;
    try { job.res(await renderOne(job.slot, job.id, job.o, () => jobCurrent(job))); } catch (e) { console.warn('[gear thumbs]', e); job.res(null); } finally { if(activeJob===job)activeJob=null; }
    requestAnimationFrame(step);   // one render per frame: never a hitch
  };
  requestAnimationFrame(step);
}
// [v368] BANKSY t1950u "crew shop crashes game on mobile": phones never open this 2nd WebGL context (a 2048 px V7 body next to the game's
// own context = iOS kills the tab). They show the pre-baked PNGs only. ?livethumbs=1 forces the live renders back on.
const PHONE_PNG_ONLY = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && !(typeof location !== 'undefined' && /[?&]livethumbs=1(?:&|$)/.test(location.search));
const paletteKeys=new Set();
export function gearThumb(slot, id, opts = {}) {
  opts = { ...opts, lod: lodOf(opts) };
  previewGeneration++;
  if (SHIP_SLOTS.has(slot) || (PHONE_PNG_ONLY&&(!opts.palettePreview||!getWardrobeRenderer()))) return Promise.resolve(null);
  if(PHONE_PNG_ONLY)opts={...opts,lod:'lo',borrow:true};
  const k = keyOf(slot, id, opts);
  if(cache.get(k) instanceof Promise){
    const at=queue.findIndex(j=>j.k===k), pending=at>=0?queue[at]:activeJob?.k===k?activeJob:null;
    if(pending&&!jobCurrent(pending)){
      cache.delete(k);
      if(at>=0){queue.splice(at,1);pending.res(null);}
    }
  }
  if (cache.has(k)) { if (opts.priority) { const i = queue.findIndex((j) => j.k === k); if (i > 0) queue.unshift(...queue.splice(i, 1)); } return Promise.resolve(cache.get(k)); }   // [Timothy] the detail pane jumps the card queue
  const pr = new Promise((res) => { const job = { k, slot, id, o: opts, res, epoch:workEpoch }; if (opts.priority) queue.unshift(job); else queue.push(job); pump(); }).then((u) => { if(cache.get(k)===pr){if (!u) cache.delete(k); else cache.set(k, u);} return u; });
  cache.set(k,pr);
  if(opts.palettePreview){
    paletteKeys.add(k);
    if(paletteKeys.size>24){const old=paletteKeys.values().next().value;paletteKeys.delete(old);cache.delete(old);}
  }
  return pr;
}
export const gearThumbCached = (slot, id, opts = {}) => { const v = cache.get(keyOf(slot, id, opts)); return v && typeof v.then !== 'function' ? v : null; };
// Lazy cards keep their original per-card intersection order, but need only
// one cleanup timer. A hidden shop keeps its grid connected, so exit also
// cancels watches explicitly instead of waiting for DOM removal.
const lazyThumbs = new Set();
let lazyThumbSweep = null;
function stopLazyThumb(watch) {
  if (!lazyThumbs.delete(watch)) return false;
  watch.observer.disconnect();
  if (!lazyThumbs.size && lazyThumbSweep !== null) {
    clearTimeout(lazyThumbSweep); lazyThumbSweep = null;
  }
  return true;
}
function scheduleLazyThumbSweep() {
  if (!lazyThumbs.size || lazyThumbSweep !== null) return;
  lazyThumbSweep = setTimeout(() => {
    lazyThumbSweep = null;
    for (const watch of lazyThumbs) if (!watch.img.isConnected) stopLazyThumb(watch);
    scheduleLazyThumbSweep();
  }, 1600);
}
export function gearThumbEl(slot, id, opts = {}) {
  const img = new Image(); img.className = 'gear-thumb'; img.alt = ''; img.decoding = 'async'; img.draggable = false;
  const rid = raulItemOf(slot, id, opts), icon = rid && new URL(`../assets/pirates/items/icons/${rid}.png`, import.meta.url).href;   // Raul's 256 px icon (the chosen side)
  loadBakedThumb(img,slot,id,opts,icon);
  const load = () => gearThumb(slot, id, opts).then((u) => { if (u && (!opts.lazy || img.isConnected)) { img.onerror = null; img.style.visibility = ''; img.src = u; img.classList.add('real'); } });
  // Catalog imagery first, high-quality 3D only for visible cards. Hidden/search-filtered
  // cards do not lock the shared renderer in a queue. No observer on Low/phone.
  if (opts.lazy && !PHONE_PNG_ONLY && typeof IntersectionObserver === 'function') {
    const watch = { img, observer: new IntersectionObserver(entries => {
      if (!img.isConnected) { stopLazyThumb(watch); return; }
      if (entries.some(e => e.isIntersecting) && stopLazyThumb(watch)) load();
    }) };
    lazyThumbs.add(watch);
    queueMicrotask(() => {
      if (!lazyThumbs.has(watch)) return;
      if (img.isConnected) watch.observer.observe(img.parentElement || img);
      else stopLazyThumb(watch);
    });
    scheduleLazyThumbSweep();
  } else load();
  return img;
}
// live turning preview (the detail pane): draws the shared renderer into el's own 2D canvas ~24 fps while el is on the page
const LIVE = new Set();
export function gearLive(el, slot, id, opts = {}) {
  opts = { ...opts, lod: lodOf(opts) };
  previewGeneration++;
  const cv = el.tagName === 'CANVAS' ? el : el.appendChild(document.createElement('canvas')); const w = Math.min(1024, opts.w || (LOW ? 240 : 320)), h = Math.min(1024, opts.h || Math.round(w * 76 / 150));
  cv.width = w; cv.height = h; cv.className = cv.className || 'gear-live'; const ctx = cv.getContext('2d');
  let on = true, last = 0, a = 0, ready = false, redress = false; const me = { stop }, dk = dressKey(slot, id, opts);
  if (SHIP_SLOTS.has(slot)) { const im = new Image(); im.onload = () => { ctx.drawImage(im, 0, 0, w, h); opts.onFrame?.(); }; im.src = PNG(slot, id); return () => {}; }
  if (PHONE_PNG_ONLY) { const im = new Image(); im.onload = () => { ctx.clearRect(0, 0, w, h); const k = Math.min(w / im.width, h / im.height); ctx.drawImage(im, (w - im.width * k) / 2, (h - im.height * k) / 2, im.width * k, im.height * k); opts.onFrame?.(); }; loadBakedThumb(im,slot,id,opts); return () => {}; }   // [v368] phones: the baked PNG, no live turn   // [Raul shop items 2]
  LIVE.add(me);
  // [Timothy] the pane is never empty: the pre-baked PNG at once, then this item's real still (rendered FIRST, ahead of the cards),
  // then the slow turn once the card queue has drained (the shared figure is re-dressed for the cards until then)
  let turned = false; const still = new Image(); still.decoding = 'async';
  still.onload = () => { if (on && !turned) { ctx.clearRect(0, 0, w, h); const k=Math.min(w/still.width,h/still.height); ctx.drawImage(still,(w-still.width*k)/2,(h-still.height*k)/2,still.width*k,still.height*k); opts.onFrame?.(); } };
  if (slot !== 'map') loadBakedThumb(still,slot,id,opts);
  (async () => { const u = await gearThumb(slot, id, { ...opts, priority: true }); if (u && on && !turned) { still.onerror = null; still.src = u; } ready = !!u; })();   // dresses + caches the still first
  function frame(t) {
    if (!on) return; if (!cv.isConnected) return stop();
    requestAnimationFrame(frame); if (!ready || t - last < 1000 / (LOW ? 20 : 30) || pumping || dressing || cv.offsetParent === null || document.hidden) return; last = t;
    if (slot === 'map' && !R) return;
    if (slot === 'map') { const s = mapScroll(); s.rotation.y = 0.25 + Math.sin(t / 900) * 0.35; fig.visible = false; s.visible = true; cam.position.set(0, 0.25, 1.9); cam.lookAt(0, 0, 0); }
    else {
      if (fig?.userData.thumbKey !== dk) { if (!queue.length && !redress) { redress = true; dressFor(slot, id, opts).finally(() => { redress = false; }); } return; }   // stills first
      if (scroll) scroll.visible = false; fig.visible = true; a += 0.03; fig.rotation.y = Math.sin(a) * 0.7;
      aimPreview(slot, id, opts, w, h, true);
    }
    cam.aspect = w / h; cam.updateProjectionMatrix(); if (R.domElement.width !== w || R.domElement.height !== h) R.setSize(w, h, false);
    updateFlyingParrot(fig.userData.v4, 1/30, null, true); R.render(scene, cam); ctx.clearRect(0, 0, w, h); ctx.drawImage(R.domElement, 0, 0); fig.rotation.y = 0; idleT = performance.now(); turned = true; opts.onFrame?.();
  }
  requestAnimationFrame(frame);
  function stop() { on = false; LIVE.delete(me); }
  return stop;
}
devHook('PFP_GEAR_THUMBS', { gearThumb, gearThumbEl, gearLive, thumbStats, cacheSize: () => cache.size, _fig: () => fig });

// Drain the current async dress safely, then free the preview context on room exit.
export function releaseGearPreviews() {
  const generation = ++previewGeneration;
  ++workEpoch; // cancel in-flight dress/readback before the game becomes interactive
  if(activeJob && cache.get(activeJob.k) instanceof Promise)cache.delete(activeJob.k);
  for (const watch of lazyThumbs) stopLazyThumb(watch);
  for (const live of [...LIVE]) live.stop();
  for (const job of queue.splice(0)) { if(cache.get(job.k) instanceof Promise)cache.delete(job.k);job.res(null); }
  const finish = () => {
    if (generation !== previewGeneration) return;
    if (pumping || dressing) { requestAnimationFrame(finish); return; }
    release(true);
  };
  // Let at least one world frame/input task run rather than disposing GPU resources in the close click.
  requestAnimationFrame(() => requestAnimationFrame(finish));
}
