// [island-rework] AREA LOADER: each rework area is its own module (js/island/areas/<area>.js). Split in two so phones stay light:
//   register(h)  EAGER at island build (cheap data): POIs (keep foliage clear), colliders, walkable decks, interact points, terrain edits
//   build(h)     LAZY: the meshes are only built when you come within LOAD_R of the area, shown as the NEAR set (full kit) inside
//                NEAR_R, as the FAR impostor beyond it up to SHOW_R, hidden past SHOW_R and disposed past DROP_R (per-area culling + LOD)
// Gold: nothing here pays gold while js/island/areas/flags.js AREA_GOLD_ON is false (PRICES_FOR_BANKSY.md, all pending).
import { SKULL_FOOTPATH } from '../skullApproach.js';
import lagoon from './lagoon.js';
import { summitNature } from './summitDetails.js';
import jungle from './jungle.js';
import rumValley from './rumValley.js';
import route from './route.js';
import ropeBridge from './ropeBridge.js';
import fort, { FORT_WALKIN } from './fort.js';
import bldNums from './bldNums.js'; // [v212] &bldnum=1: BANKSY's building numbers over the plaza + hill street
import invShops from './invShops.js'; // [inventory] Fish Stand + Antiques + Marketplace triggers (placeholders until Timothy's buildings)
import hillRound from './hillRound.js';   // [path-fix2] fountain roundabout + high rope bridge
import cottages from './cottages.js';     // [post/cottages] BANKSY cottage neighborhood around live Build Mode houses
import usa250 from './usa250.js';         // [usa250] the $USA250 / USA250 DIN hall on village lot #23 (signs, walkthrough, chart board)
import { libAreaBuilt } from '../libTex.js';   // [Timothy] shared material library: re-tags a built area's kit pieces (the hilltop fort, the Pirates' Climb) + the gate junction dressing
import { gfxFlags } from '../../phoneMode.js'; // [sharp] t2514u: tighter far-area load / drop on phone AUTO
export { FORT_WALKIN };
export const RB_ON = !(typeof location !== 'undefined' && /[?&]roundabout=0(&|$)/.test(location.search)); // [path-fix2] &roundabout=0 = no roundabout / high bridge: the old gate + dip path exactly
export const AREA_MODS = [lagoon, summitNature, jungle, rumValley, ...route, ropeBridge, fort, invShops, bldNums, cottages, ...(RB_ON ? [hillRound] : []), usa250];
// terrain edits (applied by foot.js to the height grid at load): pads = flat floors [x0, x1, z0, z1, y], paths = trails (painted + kept clear)
export const AREA_TERRAIN = { pads: AREA_MODS.flatMap(a => a.terrain?.pads || []), paths: [...AREA_MODS.flatMap(a => a.terrain?.paths || []), SKULL_FOOTPATH], cuts: AREA_MODS.flatMap(a => a.terrain?.cuts || []) };
const dRect = (x, z, r) => Math.hypot(Math.max(r[0] - x, 0, x - r[1]), Math.max(r[2] - z, 0, z - r[3]));
// AREA_LOG[area] = everything an area registered (colliders, decks, POIs, interact points): the Blender handoff reads it
// (docs/island_rework/handoff/<area>.md + <area>.placements.json) so the rebuild keeps every walk height + collider in place
export const AREA_LOG = {};
export function registerAreas(h) { for (const a of AREA_MODS) { const L = AREA_LOG[a.id] = { boxes: [], circs: [], decks: [], pois: [] }, n0 = h.INTERACT.length;
  a.register({ ...h, addBox: (x, z, w, d, yaw = 0, height) => { L.boxes.push({ x, z, w, d, yaw, ...height }); h.addBox(x, z, w, d, yaw, height); }, addCirc: (x, z, r) => { L.circs.push({ x, z, r }); return h.addCirc(x, z, r); },
    addDeck: (d) => { L.decks.push(d); h.addDeck(d); }, poi: (id, label, x, z, o) => { L.pois.push({ id, label, x, z }); return h.poi(id, label, x, z, o); } });
  for (const q of h.INTERACT.slice(n0)) (AREA_LOG[q.area] = AREA_LOG[q.area] || { boxes: [], circs: [], decks: [], pois: [] }, (AREA_LOG[q.area].interact = AREA_LOG[q.area].interact || []).push(q)); } }
export function createAreas({ root, MATS, OUT, low, uTime, H, waterfallHeight = H }) {
  const bias = Math.max(0.5, Number(gfxFlags.lodBias) || 1); // [sharp] lodBias > 1 loads later / drops sooner (far-off areas stay lazy)
  const LOAD_R = (low ? 240 : 380) / bias, NEAR_R = (low ? 120 : 190) / bias, SHOW_R = (low ? 300 : 560) / bias, DROP_R = LOAD_R + 260;
  const S = AREA_MODS.map(a => ({ a, b: null, preview: null, d: 1e9 })), stats = { built: 0, buildMs: 0, disposed: 0 };
  const ctx = { MATS, OUT, low, uTime, H, waterfallHeight };
  function build(s) {
    if (s.a.id === "lagoon") ctx.ocean = root.getObjectByName("foot_freshwater_fx")?.material?.uniforms;
    const t0 = performance.now(); finish(s, s.a.build(s.preview ? { ...ctx, farPreview: s.preview } : ctx), t0); }
  function finish(s, b, t0, ms = performance.now() - t0) { const t1 = performance.now();
    if (s.a.id === "waterfall_summit" && !b.far) b.far = s.preview || s.a.buildFar(ctx);
    s.b = b; libAreaBuilt(s.a.id, s.preview && s.preview === b.far ? { near: b.near } : b, ctx); s.preview = null; for (const g of [s.b.near, s.b.far].filter(Boolean)) { g.visible = false; root.add(g); }
    ms += performance.now() - t1; stats.built++; stats.buildMs += Math.round(ms); stats[s.a.id] = Math.round(ms) + ' ms'; }
  // [lag-fix] an area with buildSteps (a generator: js/island/areas/hillRound.js) builds over several frames, ~STEP_MS of steps per frame
  const STEP_MS = 10;
  function addPreview(s) {
    s.preview = s.a.buildFar(ctx);
    libAreaBuilt(s.a.id, { far: s.preview }, ctx);
    root.add(s.preview);
  }
  function startBuild(s) {
    if (!s.a.buildSteps) { build(s); return; }
    // A first approach can start inside LOAD_R. Reserve one cold proxy before
    // advancing a generator, or the normal visibility pass can create a second.
    if (s.a.buildFar && !s.preview) addPreview(s);
    s.gen = s.a.buildSteps(s.preview ? { ...ctx, farPreview: s.preview } : ctx);
    s.genMs = 0;
    stepBuild(s);
  }
  function stepBuild(s, budget = STEP_MS) { const t = performance.now(); let r; do r = s.gen.next(); while (!r.done && performance.now() - t < budget);
    const d = performance.now() - t; s.genMs += d; stats.maxStepMs = Math.max(stats.maxStepMs || 0, Math.round(d));
    if (r.done) { s.gen = null; finish(s, r.value, performance.now(), s.genMs); } }
  const sharedMats = new Set([MATS?.toon, MATS?.sway, MATS?.glow, MATS?.water, MATS?.foam, MATS?.sand, MATS?.wood, OUT].filter(Boolean));
  function disposeTree(g) {
    const mats = new Set();
    g.traverse(o => {
      if ((o.isMesh || o.isPoints || o.isLine) && o.geometry) o.geometry.dispose();
      if (o.isMesh || o.isSprite || o.isPoints || o.isLine) {
        for (const m of [].concat(o.material || [])) if (m && !sharedMats.has(m) && !m.userData?.shared && m.map?.isCanvasTexture) mats.add(m);
      }
    });
    for (const m of mats) { try { m.map?.dispose?.(); } catch {} try { m.dispose?.(); } catch {} }
  }
  function dispose(s) { s.b.onDispose?.(); for (const g of [s.b.near, s.b.far].filter(Boolean)) { root.remove(g); disposeTree(g); } s.b = null; stats.disposed++; }
  const lagoon=S.find(s=>s.a.id==='lagoon');
  const fallbackFalls=['foot_waterfall_fx','foot_plunge_fx','foot_waterfall','foot_waterfall_mist'];
  let suspended=null;
  function chooseFalls(){
    const b=lagoon?.b;
    const scenic=!!(b?.art&&(b.near.visible||b.far?.visible));
    if(scenic&&!suspended){
      suspended=fallbackFalls.map(name=>root.getObjectByName(name)).filter(o=>o?.visible);
      for(const o of suspended)o.visible=false;
    }else if(!scenic&&suspended){
      for(const o of suspended)o.visible=true;
      suspended=null;
    }
  }
  function update(cam, t, all = false) {
    let built = 0; // [lag-fix] at most ONE new area per frame (was: every area in range at once = a 1.2 s freeze going back aboard)
    for (const s of S) { s.d = dRect(cam.x, cam.z, s.a.rect);
      if (s.a.height !== undefined) s.d = Math.hypot(s.d, Math.max(0, Math.abs(cam.y - s.a.height) - 5));
      const showR = Math.max(SHOW_R, s.a.farShowFloor || 0);
      const loadR = Math.min(LOAD_R,(s.a.loadRadius?.[low?0:1] ?? s.a.detailLoad?.[low?0:1] ?? Infinity)/bias);
      const nearR = Math.min(NEAR_R,(s.a.nearRadius?.[low?0:1] ?? s.a.detailNear?.[low?0:1] ?? Infinity)/bias);
      if (s.gen) { if (all) stepBuild(s, Infinity); else if (s.d > DROP_R) s.gen = null; else if (!built++) stepBuild(s); }
      else if (!s.b && (all || (s.d < loadR && !built++))) (all ? build(s) : startBuild(s));
      if (!s.b && s.a.buildFar && s.d < showR && !s.preview) {
        addPreview(s);
      }
      if (!s.b && s.preview) {
        s.preview.visible = s.d < showR;
        if (s.d > DROP_R) {
          root.remove(s.preview); disposeTree(s.preview); s.preview=null;
        }
      }
      if (!s.b) continue;
      if (!all && s.d > DROP_R) { dispose(s); continue; }
      const near = !all && s.d < nearR, show = all || s.d < showR;
      if (s.b.near) s.b.near.visible = show && (near || !s.b.far); if (s.b.far) s.b.far.visible = show && !near;
      if (near && s.b.tick) s.b.tick(t, cam);
    }
    chooseFalls();
  }
  const owner = (q) => S.find(s => s.a.id === q.area);
  return { update, stats,
    greetCaptain(t) { owner({area:'jungle_ruins'})?.b?.pirate?.talk(t); },
    activate(q, t, api) { const s = owner(q); return s ? s.a.activate(q, t, api, s.b) : null; },
    label(q) { const s = owner(q); return s && s.a.label ? s.a.label(q, s.b) : null; },
    onPlayer(p, t, api) { for (const s of S) if (s.b && s.d < NEAR_R && s.a.onPlayer) s.a.onPlayer(p, t, api, s.b); },
    get loaded() { return S.filter(s => s.b).map(s => s.a.id); } };
}
