// V7 ship crew: authentic male/female V7 LODs, matching V7 item refits, cached role poses.
// Distant deck/cannon/wheel/rigging crew remain one merged draw; near crew use crewNativeV7 and original player assets.
// Stable generic outfit/dye variants never grant items or alter the player's saved Crew Shop uniform.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { loadPirateGLB, TINTS, femaleHairCover, compactV9BodyProfile, v7MaskImage, v7MaskTexture } from './pirateGLB.js';
import { sharedBodyClips } from './onfoot/retarget.js';
import { SKIN_SWATCHES, HAIR_SWATCHES, EYE_SWATCHES } from './pirateGear.js';
import { skullTexture, ITEM_BY_ID, fitCrewTemplate } from './pirateItems.js';
import { plaitTone } from './femalePlait.js';
import { crewWeapOn, crewWeaponsOf } from './carryRules.js';   // [crew-weapons] // [v123] the hat skull decal texture (crew slot tF0)

// Authentic V7 crew-only LOD derivatives; original player GLBs are unchanged.
export const CREW_BODY_GLB = { male: 'assets/pirates/pirate_male_v7_crew.glb', female: 'assets/pirates/pirate_female_v7_crew.glb' };
export const GENERIC_CREW_STYLES = [
  { hat: 'none', outfit: 'shirt', outfitColor: 0, pants: 'canvas_pants', boots: 'boots_classic' },
];

export const CREW_H = 1.25;                     // the procedural crew's height (feet y 0, faces +Z); uS scales it on the ship
export let V4 = null;                           // { tpl: { m: { idle, cannon }, f: {...} }, tex: [atlasM, atlasF, faceM, faceF], hipY, shY, eyeY }
const hash = (i) => ((Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1;
const PART = { 'thigh.L': 1, 'shin.L': 1, 'thigh.R': 2, 'shin.R': 2, 'upperarm.L': 3, 'forearm.L': 3, 'upperarm.R': 4, 'forearm.R': 4 };
const bn = (s) => (s || '').replace(/[^A-Za-z0-9]/g, '').toLowerCase(); // GLTFLoader sanitises 'thigh.L' -> 'thighL'
const PARTN = Object.fromEntries(Object.entries(PART).map(([k, v]) => [bn(k), v]));

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m = new THREE.Matrix4(), _t = new THREE.Matrix4(), _n3 = new THREE.Matrix3();
// applyGear attaches live carryState references (including a back-reference to the body).
// Object3D.copy JSON-clones userData; cloning that runtime cycle aborts the ENTIRE
// uniform bake, so armed working crew kept the default no-hat outfit. The bake
// needs only rig/geometry, not runtime behaviours. Always restore the live source.
export function cloneCrewBakeRig(root) {
  const saved = []; root.traverse(o => { saved.push([o, o.userData]); o.userData = {}; });
  try { return SkeletonUtils.clone(root); }
  finally { for (const [o, data] of saved) o.userData = data; }
}
// Skin a shared vertex once per mesh and pose. Expand just the output streams
// for merging, retaining triangle order and the caller's face-specific paint.
// A fitted garment can hide arbitrary triangles, so cache only visited indices.
export function skinCrewMesh(mesh, idx, { pos, nrm, part }, offset = 0, scale = 1, y0 = 0) {
  const { position: P, normal: N, skinIndex: J, skinWeight: W } = mesh.geometry.attributes;
  const first = idx ? new Int32Array(P.count).fill(-1) : null;
  const count = idx ? idx.length : P.count;
  const bm = mesh.skeleton.boneMatrices, parts = mesh.skeleton.bones.map(b => PARTN[bn(b?.name)] || 0);
  const full = new THREE.Matrix4(), worldBind = new THREE.Matrix4().multiplyMatrices(mesh.matrixWorld, mesh.bindMatrixInverse);
  for (let q = 0; q < count; q++) {
    const i = idx ? idx[q] : q, dst = offset + q, d = dst * 3;
    if (first && first[i] >= 0) {
      const src = first[i], s = src * 3;
      pos[d] = pos[s]; pos[d+1] = pos[s+1]; pos[d+2] = pos[s+2];
      nrm[d] = nrm[s]; nrm[d+1] = nrm[s+1]; nrm[d+2] = nrm[s+2];
      part[dst] = part[src];
      continue;
    }
    if (first) first[i] = dst;
    _v.fromBufferAttribute(P, i); mesh.applyBoneTransform(i, _v); _v.applyMatrix4(mesh.matrixWorld);
    pos[d] = _v.x * scale; pos[d+1] = (_v.y - y0) * scale; pos[d+2] = _v.z * scale;
    _m.elements.fill(0);
    let best = -1, bw = -1;
    for (let k = 0; k < 4; k++) {
      const w = W.getComponent(i, k); if (w <= 0) continue;
      const j = J.getComponent(i, k); _t.fromArray(bm, j * 16);
      for (let e = 0; e < 16; e++) _m.elements[e] += _t.elements[e] * w;
      if (w > bw) { bw = w; best = j; }
    }
    full.multiplyMatrices(worldBind, _m).multiply(mesh.bindMatrix); _n3.setFromMatrix4(full);
    _n.fromBufferAttribute(N, i).applyMatrix3(_n3).normalize();
    nrm[d] = _n.x; nrm[d+1] = _n.y; nrm[d+2] = _n.z;
    part[dst] = parts[best] || 0;
  }
}
function bake(gltf, clipName, time, slot, masked = false) {
  const scene = cloneCrewBakeRig(gltf.scene); scene.updateMatrixWorld(true);
  const clip = gltf.animations.find(a => a.name === clipName) || gltf.animations.find(a => a.name === 'idle');
  if (clip) { const mx = new THREE.AnimationMixer(scene); mx.clipAction(clip).play(); mx.update(Math.min(time, clip.duration * 0.999)); }
  scene.updateMatrixWorld(true);
  let body = null, face = null; const extra = [];
  scene.traverse(o => { if (o.isSkinnedMesh && o.geometry.attributes._tint && !body) body = o; else if (!gltf.bodyOnly && o.isSkinnedMesh && /^v5_(face|tattoo)/.test(o.name)) extra.push(o); else if (!gltf.bodyOnly && o.isMesh && !o.isSkinnedMesh && !face) face = o; });
  if (!body) scene.traverse(o => { if (o.isSkinnedMesh && !body) body = o; });
  // The cloned bake rig intentionally strips userData. Resolve the verified
  // V9 shape from its original approved compact body, and only rebind the
  // clone. This keeps every merged crew draw and frame budget unchanged.
  if(!gltf.bodyOnly){
    let original=null;
    gltf.scene.traverse(o=>{if(!original&&o.isSkinnedMesh&&o.geometry===body.geometry)original=o;});
    const profile=compactV9BodyProfile(original,slot===2);
    if(!profile)throw new Error('Compact crew V9 source not verified');
    body.geometry=profile.view;
  } // fitted PirateGLB already uses V9; keep its clothing hide index intact
  body.skeleton.update();
  const sources = [body, ...extra];
  const corners = mesh => mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count;
  const total = sources.reduce((n, mesh) => n + corners(mesh), face ? corners(face) : 0);
  // Preserve double precision through smoothing, winding and foot alignment.
  // The colour and part streams can be written straight into their final arrays.
  const out = {
    pos: new Float64Array(total * 3), nrm: new Float64Array(total * 3), uv: new Float64Array(total * 2),
    col: new Float32Array(total * 3), tint: new Int16Array(total), part: new Float32Array(total),
  };
  let offset = 0;
  for (const src of sources) {
    // Clothing can move vertices but preserves their order and attributes.
    const cover = slot === 2 && src === body
      ? src.geometry.getAttribute('_hairCover') || femaleHairCover(src.geometry) : null;
    const idx = src.geometry.index?.array, hairTag = TINTS.indexOf('hair');
    const { uv: U, color: Cc, _tint: T } = src.geometry.attributes;
    const count = corners(src), atlas = src === body ? (masked ? 16 + slot : slot) : /^v5_tattoo/.test(src.name) ? 6 : slot + 10;
    skinCrewMesh(src, idx, out, offset);
    let hairTriangle = false, maleAtlas = atlas;
    for (let q = 0; q < count; q++) {
      const i = idx ? idx[q] : q, dst = offset + q;
      // Keep the whole triangle on the same atlas slot, even at hair boundaries.
      if (cover && q % 3 === 0) {
        hairTriangle = cover.getX(i) + cover.getX(idx ? idx[q+1] : q+1) + cover.getX(idx ? idx[q+2] : q+2) > 1.5;
      }
      // Compact male UV simplification can blend across the sculpted
      // skin/hair islands. Preserve the *authored* geometry tags on pure
      // triangles: 8 skin, 10 hair, 11 true mixed/other. The latter still
      // use the complete canonical mask. No interpolated material slots.
      if(masked&&slot===0&&src===body&&q%3===0){
        const j=idx?idx[q+1]:q+1,k=idx?idx[q+2]:q+2;
        const a=T?Math.round(T.getX(i)):-1,b=T?Math.round(T.getX(j)):-1,c=T?Math.round(T.getX(k)):-1;
        maleAtlas=a===hairTag&&b===hairTag&&c===hairTag?20:a===0&&b===0&&c===0?16:22;
      }
      if (hairTriangle) {
        // Solid hair uses its own white slot; no ordinary cloth tint or mask.
        out.uv[dst * 2] = masked ? 14.75 : 8.75;
        const relief=src.geometry.attributes._plaitRelief;
        const tone=relief?plaitTone(Math.round(relief.getX(i)*255)):1;
        out.col[dst * 3] = out.col[dst * 3 + 1] = out.col[dst * 3 + 2] = tone;
        out.tint[dst] = hairTag;
      } else {
        out.uv[dst * 2] = U ? U.getX(i) + (masked&&slot===0&&src===body?maleAtlas:atlas) : -1;
        out.uv[dst * 2 + 1] = U ? U.getY(i) : -1;
        out.col[dst * 3] = Cc ? Cc.getX(i) : 1;
        out.col[dst * 3 + 1] = Cc ? Cc.getY(i) : 1;
        out.col[dst * 3 + 2] = Cc ? Cc.getZ(i) : 1;
        const tag = T ? Math.round(T.getX(i)) : -1;
        out.tint[dst] = cover && tag === hairTag ? -1 : tag;
      }
    }
    offset += count;
  }
  const bodyEnd = extra.length ? corners(body) * 3 : 0;
  if (bodyEnd) { // [crew holes] the painted eyes sit a hair off the face: at crew scale they z-fought it (torn / streaked eyes). Lift them along their normal
    let y0 = Infinity, y1 = -Infinity; for (let i = 1; i < bodyEnd; i += 3) { y0 = Math.min(y0, out.pos[i]); y1 = Math.max(y1, out.pos[i]); } const e = (y1 - y0) * 0.004;
    for (let i = bodyEnd; i < offset * 3; i++) if (out.uv[Math.floor(i / 3) * 2] >= 10) out.pos[i] += out.nrm[i] * e; }
  if (face) {
    const {position: P, normal: N, uv: U} = face.geometry.attributes, idx = face.geometry.index?.array;
    _n3.getNormalMatrix(face.matrixWorld);
    for (let q = 0; q < corners(face); q++) {
      const i = idx ? idx[q] : q, dst = offset + q;
      _v.fromBufferAttribute(P, i).applyMatrix4(face.matrixWorld).toArray(out.pos, dst * 3);
      _n.fromBufferAttribute(N, i).applyMatrix3(_n3).normalize().toArray(out.nrm, dst * 3);
      out.uv[dst * 2] = U.getX(i) + slot + 4; out.uv[dst * 2 + 1] = U.getY(i);
      out.col[dst * 3] = out.col[dst * 3 + 1] = out.col[dst * 3 + 2] = 1;
      out.tint[dst] = -1;
    }
  }
  { // [v123] smooth crew normals: weld by position + 2 neighbour passes. The v5 hair is a spiky sculpt; per-face normals made the
    // crew shader's inked rim / light bands speckle it ("shredded" hair, white shoulder patches). Shape is untouched.
    const P = out.pos, N = out.nrm, n = P.length / 3, key = new Int32Array(n), map = new Map(); let K = 0;
    for (let i = 0; i < n; i++) {
      const x = Math.round(P[i * 3] * 400), y = Math.round(P[i * 3 + 1] * 400), z = Math.round(P[i * 3 + 2] * 400);
      // Pack the three signed 11-bit grid coordinates without allocating a string per corner.
      const k = Math.abs(x) < 1024 && Math.abs(y) < 1024 && Math.abs(z) < 1024
        ? (x * 2048 + y) * 2048 + z : x + ',' + y + ',' + z;
      let id = map.get(k); if (id === undefined) { id = K++; map.set(k, id); } key[i] = id; }
    const acc = new Float32Array(K * 3); for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) acc[key[i] * 3 + a] += N[i * 3 + a];
    const nb = Array.from({ length: K }, () => new Set()); for (let v = 0; v + 2 < n; v += 3) { const a = key[v], b = key[v + 1], c = key[v + 2]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
    // Reuse each unit normal for every neighbour and every face corner.
    // Keep doubles here so the Float32 accumulator rounds in the original order.
    const unit = new Float64Array(K * 3);
    for (let it = 0; it <= 2; it++) {
      for (let k = 0; k < K * 3; k += 3) {
        const l = Math.hypot(acc[k], acc[k+1], acc[k+2]) || 1;
        unit[k] = acc[k] / l; unit[k+1] = acc[k+1] / l; unit[k+2] = acc[k+2] / l;
      }
      if (it === 2) break;
      for (let k = 0; k < K; k++) for (const j of nb[k]) {
        for (let a = 0; a < 3; a++) acc[k * 3 + a] += unit[j * 3 + a] * 0.5;
      }
    }
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) N[i * 3 + a] = unit[key[i] * 3 + a];
  }
  { // [v122] v5 hotfix: the decimated Low body has a few triangles wound against their normals; crews render front faces only -> holes. Re-wind them.
    const P = out.pos, N = out.nrm, sw = (a, s, i, j) => { for (let k = 0; k < s; k++) { const x = a[i * s + k]; a[i * s + k] = a[j * s + k]; a[j * s + k] = x; } };
    for (let v = 0; v + 2 < P.length / 3; v += 3) { const i = v * 3;
      const ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2], bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2];
      const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
      if (cx * (N[i] + N[i + 3] + N[i + 6]) + cy * (N[i + 1] + N[i + 4] + N[i + 7]) + cz * (N[i + 2] + N[i + 5] + N[i + 8]) < 0) {
        sw(P, 3, v + 1, v + 2); sw(N, 3, v + 1, v + 2); sw(out.uv, 2, v + 1, v + 2); sw(out.col, 3, v + 1, v + 2); sw(out.tint, 1, v + 1, v + 2); sw(out.part, 1, v + 1, v + 2); } } }
  const bone = (nm) => { const b = body.skeleton.bones.find(q => bn(q.name) === bn(nm)); return b ? b.getWorldPosition(new THREE.Vector3()) : null; };
  return { out, hip: bone('thigh.L'), sh: bone('upperarm.L'), head: bone('head'), tex: [body.material.map, face?.material.map || null, extra.find(o => /^v5_face/.test(o.name))?.material?.map || null, extra.find(o => /^v5_tattoo/.test(o.name))?.material?.map || null] };
}
function finish(b, k, y0) { // normalise: feet on y 0, CREW_H tall, centred on x/z
  const p = b.out.pos; for (let i = 0; i < p.length; i += 3) { p[i] *= k; p[i + 1] = (p[i + 1] - y0) * k; p[i + 2] *= k; }
  return { pos: new Float32Array(p), nrm: new Float32Array(b.out.nrm), uv: new Float32Array(b.out.uv), col: b.out.col, tint: b.out.tint, part: b.out.part };
}
let _loading = null;
export function initCrewV4({ lod = 'lo' } = {}) { // [crew holes] lod from pirateBodyLod({ many: true }) in main.js
  if (_loading) return _loading;
  _loading = (async () => {
    // Load immutable 256px box-prefiltered canonical masks for distant merged crew only.
    // Native player/crew keep their exact original mask objects and material keys.
    const maskKeys=['assets/pirates/v7_male_tint_far256.png','assets/pirates/v7_female_tint_far256.png'];
    const maskReady=Promise.all(maskKeys.map(v7MaskImage)).catch(()=>null);
    const [gm, gf] = await Promise.all([loadPirateGLB(CREW_BODY_GLB.male), loadPirateGLB(CREW_BODY_GLB.female)]);
    // Only canonical V7 body-only derivatives may reuse the dormant
    // female face sampler + old stripe sampler. Preserve legacy assets.
    const bodyOnly=g=>{let body=0,foreign=0;g.scene.traverse(o=>{if(o.isMesh){if(o.isSkinnedMesh&&o.userData?.v7&&o.geometry?.attributes._tint)body++;else foreign++;}});return body===1&&!foreign;};
    const images=bodyOnly(gm)&&bodyOnly(gf)?await maskReady:null;
    const tintMasks=images?.every(im=>im?.width>0&&im?.height>0)?maskKeys.map(v7MaskTexture):null;
    gf.animations = sharedBodyClips(gf, gm);
    // V7 keeps its painted face/hair boundaries. V5 hair-rim expansion must never retint this artwork.
    const tpl = {}, tex = [];
    let hipY = 0.36, shY = 0.72, eyeY = 0.97;
    for (const [sex, g, slot] of [['m', gm, 0], ['f', gf, 2]]) {
      const idle = bake(g, 'idle', 0, slot, !!tintMasks), gun = bake(g, 'cannon', 0, slot, !!tintMasks);
      let y0 = Infinity, y1 = -Infinity; for (let i = 1; i < idle.out.pos.length; i += 3) { y0 = Math.min(y0, idle.out.pos[i]); y1 = Math.max(y1, idle.out.pos[i]); }
      const k = CREW_H / (y1 - y0);
      if (sex === 'm') { if (idle.hip) hipY = (idle.hip.y - y0) * k; if (idle.sh) shY = (idle.sh.y - y0) * k; if (idle.head) eyeY = (idle.head.y - y0) * k + 0.12; }
      tpl[sex] = { idle: finish(idle, k, y0), cannon: finish(gun, k, y0), k, y0 }; tex[slot === 0 ? 0 : 1] = idle.tex[0]; tex[2] ||= skullTexture(); tex[3] ||= idle.tex[3] || skullTexture(); tex[slot === 0 ? 4 : 5] = idle.tex[2] || null; // [v123] v5 has no face decal: slot tF0 = the hat skull
    }
    for (const t of tex) if (t) { t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; }
    if(tintMasks&&tex[2]!==tex[3])throw Error('Unexpected legacy face texture; refusing crew tint sampler reuse');
    V4 = { version: 9, ready: false, tpl, tex, tintMasks, hipY, shY, eyeY, generic: [] };
    // One-time cached V7 clothing bakes, never live per-seat skeletons. No ownership or wire data changes.
    for (const style of GENERIC_CREW_STYLES) { const chunks = await crewGearV4(style, null, { parallelFit: true }); if (chunks) V4.generic.push(chunks); }
    V4.ready = true; return V4;
  })().catch(e => { console.warn('[crew] v4 pirates failed, keeping the procedural crew', e); return null; });
  return _loading;
}
// one seat's pirate: stable look from the seat id v; pose 'idle' | 'cannon'. Same attributes as crew.js pirate(): position, normal, color, aPart (+ uv)
const _c = new THREE.Color();
export const crewFemale = (v) => hash(v * 3.17 + 1) < 0.42;
// Keep existing seat looks unless the seat rolled a blue/green swatch. Retain
// one in ten of those rolls, then spread the rest over the other existing options.
const SKIN_COLOR_ACCENTS = new Set([11, 12]); // Zombie, Deep Sea
const HAIR_COLOR_ACCENTS = new Set([10, 12]); // Blue, Green
const BASE_SKIN_IDS = SKIN_SWATCHES.map((_, i) => i + 1).filter(i => !SKIN_COLOR_ACCENTS.has(i));
const BASE_HAIR_IDS = HAIR_SWATCHES.map((_, i) => i + 1).filter(i => !HAIR_COLOR_ACCENTS.has(i));
function seatColor(seed, length, accents, base, helm) {
  const original = 1 + Math.floor(hash(seed) * length);
  return helm || !accents.has(original) || hash(seed + 103.1) < 0.10
    ? original : base[Math.floor(hash(seed + 219.7) * base.length)];
}
export function crewAppearance(v, helm = false) {
  return { female: crewFemale(v),
    skinColor: seatColor(v * 5.3 + 2, SKIN_SWATCHES.length, SKIN_COLOR_ACCENTS, BASE_SKIN_IDS, helm),
    hairColor: seatColor(v * 7.9 + 3, HAIR_SWATCHES.length, HAIR_COLOR_ACCENTS, BASE_HAIR_IDS, helm),
    eyeColor: 1 + Math.floor(hash(v * 9.1 + 4) * EYE_SWATCHES.length) };
}
export function crewPirateV4(v, pose = 'idle', { female: fem = null, bare = false, template = null, helm = false, compact = false } = {}) {
  if (!bare && fem === null && V4?.generic?.length) { const i = Math.floor(hash(v * 4.37) * V4.generic.length); return crewPirateV4Dressed(v, pose, V4.generic[i], 'v7-generic-' + i, compact); }
  const female = fem ?? crewFemale(v), T = template || V4.tpl[female ? 'f' : 'm'][pose] || V4.tpl[female ? 'f' : 'm'].idle;
  return paintedSeat(v, T, null, false, helm, compact);
}

// [v106] CREW GEAR (BANKSY: "Make sure all the pirates on my ship wear same clothes I choose"). The player's hat + clothes are put
// on a hidden Low v4 pirate (male + female) with Timothy's applyGear (same colours / hat colour rules as your own pirate), posed with
// the same clips the crew bodies were baked from (idle, cannon), and baked to static crew-space chunks: position, normal, colour,
// shader part (dominant bone), uv (slot 4 = the gear stripe texture). js/crew.js merges a chunk onto every seat's body, so the
// dressed crew is STILL one mesh / one draw call per ship. Hooks, pegs, parrots and eyewear stay on the captain only.
const _gp = {}; let _gearMod = null;
const gearMod = () => (_gearMod ||= import('./pirateGear.js'));
async function gearPirate(sex) {
  if (_gp[sex]) return _gp[sex];
  const { PirateGLB } = await import('./pirateGLB.js');
  // V7 garments use the LIVE V7 male/female refits, not V5 clothing on a different body.
  // Only two hidden skeletons are used during a cached bake; the ship remains one GPU-animated mesh.
  return (_gp[sex] = PirateGLB.create({ female: sex === 'f', lod: 'lo', bodyURL: CREW_BODY_GLB[sex === 'f' ? 'female' : 'male'], maleClipURL: CREW_BODY_GLB.male }).then((p) => { p.forCrew = true; return p; }));   // [v133] crews bake the light Low tops
}
export const CREW_GEAR_SLOTS = ['hat', 'outfit']; // what the crew copies from the captain (hatColor rides along)
// [Raul shop2 fixes] BANKSY via Emerly "deck crew wear the new items": the crew keep THEIR OWN hat + outfit (Crew Shop, js/crewLoadout.js) and
// also wear the captain's shop-items-2 EXTRAS: beard (male crew only, like the captain), earrings, gold teeth, boots, cape. Pets + pegs stay
// on the captain (no ship full of monkeys). Phone / Low crews: beard + cape only (earrings / teeth / boots are sub-pixel at crew size and
// cost the most triangles per seat). Baked into the same chunk: still ONE crew draw call per ship.
export const CREW_EXTRA_SLOTS = [], CREW_EXTRA_LOW = [];   // [v184] BANKSY "Crew shouldn't copy any of my items": no captain extras on the crew (they keep their own Crew Shop hat + coat)
export function captainExtras(gear, low = false) {
  const o = {}; for (const k of low ? CREW_EXTRA_LOW : CREW_EXTRA_SLOTS) if (gear?.[k] && gear[k] !== 'none') o[k] = gear[k]; return o;
}
export const CREW_OWN_EXTRAS = ['beard', 'face', 'cape', 'boots', 'pants','trim'];
// [crew-weapons] BANKSY 4:42 PM Nov 5: "Just make them all have what you have": every crew pirate (deck, ashore, followers) carries the
// captain's CURRENT sword (IN HAND — grip on the no-hook forearm; a right-hook captain's crew hold it in the LEFT hand) and
// musket (slung on the BACK, same placeMusket slot as the player / walking crew). Client only. &crewweap=0 = none.
// [crew-weapons-swap] t2446u: was hip + back; now hand + back.
export { crewWeapOn, crewWeaponsOf };   // [crew-weapons] pure, in js/carryRules.js (node tests)

export function crewGearOf(gear) {
  if (!gear) return null; const g = { hat: gear.hat || 'none', outfit: gear.outfit || 'shirtless', eyes: gear.eyes || 'plain',   /* [v6-store-clothes] crew eyewear */ parrot: 'none', hook: 'none', hatColor: gear.hatColor | 0, outfitColor: gear.outfitColor | 0, capeColor: gear.capeColor | 0, pantsColor: gear.pantsColor | 0, bootsColor: gear.bootsColor | 0 }; // [Timothy] + the free clothes colour
  for (const k of CREW_EXTRA_SLOTS) if (gear[k] && gear[k] !== 'none') g[k] = gear[k];   // [Raul shop2 fixes]
  for (const k of CREW_OWN_EXTRAS) if (gear[k] && gear[k] !== 'none') g[k] = gear[k];   // [v6-store-clothes] the crew's OWN Crew Shop extras (not the captain's)
  if (gear.carryCrew === 1) { g.carryCrew = 1; g.carrySword = gear.carrySword || 'none'; g.carryMusket = gear.carryMusket || 'none'; g.carryHand = gear.carryHand || 'R'; }   // [crew-weapons]
  return (g.hat === 'none' && !g.carryCrew && g.outfit === 'shirtless' && g.eyes === 'plain' && !CREW_EXTRA_SLOTS.some((k) => g[k]) && !CREW_OWN_EXTRAS.some((k) => g[k])) ? null : g;
}
// An empty pants slot means the body's modest underwear, never auto-equipped classic pants.
export function shoreCrewGear(gear) { return crewGearOf(gear); }
// Keep recently used data for quick hull swaps. Evict one cold entry at a
// time so a busy dock never flushes the entire cache in a single frame.
function crewBufferCache(maxBytes, maxEntries) {
  const entries = new Map();
  let bytes = 0;
  function remove(key) {
    const entry = entries.get(key);
    if (entry) { bytes -= entry.bytes; entries.delete(key); }
  }
  return {
    get(key) {
      const entry = entries.get(key);
      if (entry) { entries.delete(key); entries.set(key, entry); }
      return entry?.value;
    },
    put(key, value, size) {
      remove(key);
      if (size > maxBytes) return;
      entries.set(key, { value, bytes: size }); bytes += size;
      while (bytes > maxBytes || entries.size > maxEntries) remove(entries.keys().next().value);
    },
  };
}
// Active ships hold their own rosterChunks. Expiring a completed bake
// never changes a live uniform. In-flight fits are deduplicated separately.
export function crewUniformCache(maxBytes = 16 * 1024 * 1024, maxEntries = 6) {
  const cache = crewBufferCache(maxBytes, maxEntries);
  return {
    get: cache.get,
    put(key, promise, chunks) {
      let size = 0;
      for (const rig of [chunks.m, chunks.f]) if (rig) {
        for (const pose of ['idle', 'cannon']) {
          for (const part of [rig.body[pose], rig[pose]]) {
            for (const stream of Object.values(part)) size += stream.byteLength;
          }
        }
      }
      cache.put(key, promise, size);
    },
  };
}
const _gc = crewUniformCache(), _pendingGear = new Map();
let _gearQueue = Promise.resolve();
export function crewGearV4(gear, colors = null, { parallelFit = false } = {}) { // -> Promise<{ m: { idle, cannon }, f: {...} } | null>
  const g = crewGearOf(gear); if(!g)return Promise.resolve(null);
  // A real roster can arrive while the background body poses are still
  // yielding. Wait for that existing initialization instead of poisoning
  // the caller's 15-second failure cooldown; the built-in generic bake
  // itself runs only once V4 has been assigned, so this cannot self-wait.
  if(!V4){
    if(!_loading)return Promise.resolve(null);
    const savedGear={...g},savedColors=colors?{...colors}:null;
    return _loading.then(v=>v?.ready?crewGearV4(savedGear,savedColors):null);
  }
  const key = JSON.stringify([g, colors]), cached = _gc.get(key) || _pendingGear.get(key); if (cached) return cached;
  const pr = _gearQueue.then(async () => {
    const PG = await gearMod(), out = {};
    if (g.carryCrew) { try { await (await import('./onfoot/swords.js')).loadWeaponModels(true, { sword: g.carrySword, musket: g.carryMusket }); } catch {} }   // [crew-weapons] the real weapon models before the bake
    // The built-in startup uniform is the only parallel bootstrap entry.
    // Both skeletons are detached, and no output is consumed until the
    // complete final coverage pass has finished. Keep every later custom
    // wardrobe bake on its original immediate fitting path.
    const bootstrap = parallelFit && GENERIC_CREW_STYLES.length===1 && gear===GENERIC_CREW_STYLES[0] &&
      g.hat==='none' && g.outfit==='shirt' && g.pants==='canvas_pants' && g.boots==='boots_classic' && !g.carryCrew;
    const fit = async sex => {
      const p = await gearPirate(sex);
      const dress = () => PG.applyGear(p, g, colors);
      await (bootstrap ? fitCrewTemplate(p, dress) : dress());
      return p;
    };
    // The two bootstrap outfits use separate rigs. Download/fit both at once
    // but keep their vertex bakes ordered and later loadouts in this same queue.
    const bootFits = parallelFit ? await Promise.all(['m', 'f'].map(fit)) : null;
    for (const [i, sex] of ['m', 'f'].entries()) {
      const p = bootFits ? bootFits[i] : await fit(sex);
      // [Timothy] ONE gear system: Timothy's merged gear mesh + Raul's skinned items (tricorn, crown, pirate shirt, captain's coat; js/pirateItems.js)
      const items = Object.values(p.items || {}).map((it) => it.obj).filter((o) => o?.isSkinnedMesh && o.parent), meshes = [...(p.gearMesh ? [p.gearMesh] : []), ...items];
      const carry = g.carryCrew ? (await import('./carryWeapons.js')).placeCarryNow : null;   // [crew-weapons] the captain's sword + musket, baked rigid
      // Some accessories are intentionally offered to only one body.
      // Leave the other body bare without discarding this whole uniform.
      if (!meshes.length && !(g.carryCrew && p.carry && (p.carry.sword || p.carry.musket))) continue;
      // Bake the actual V7 item hide indices, not a bare body poking through clothing.
      const T = V4.tpl[sex], body = { scene: p.scene, animations: Object.values(p.clips), bodyOnly: true };
      out[sex] = { body: {} };
      for (const pose of ['idle', 'cannon']) out[sex].body[pose] = finish(bake(body, pose, 0, sex === 'm' ? 0 : 2, !!V4.tintMasks), T.k, T.y0);
      out[sex].top = !p.v7 && g.outfit !== 'shirtless';   // [v128] the seat body is pulled in under tops (as the player since v124)
      const paint=Object.values(p.items||{}).find(it=>it.id==='facepaint_retardio'&&it.obj?.material?.map)?.obj;
      const paintSlot=sex==='m'?10:12;
      if(paint&&!V4.tex[sex==='m'?4:5])out[sex].paintTex=paint.material.map;
      const crown = Object.values(p.items || {}).find((it) => it.id === 'crown')?.obj; // [v109b] its velvet takes each seat's own hair colour
      const decals = Object.values(p.items || {}).map((it) => it.decal).filter((o) => o?.isSkinnedMesh && o.parent); // [v123] the PUMPFUN skull on the hat (crew slot tF0)
      const hairy = new Set(Object.values(p.items || {}).filter((it) => /^beard_(moustache|forked)$/.test(it.id)).map((it) => it.obj));   // [Raul shop2 fixes] beards in each seat's hair colour
      const raul2 = new Set(Object.values(p.items || {}).filter((it) => it.obj && ITEM_BY_ID[it.id]?.single).map((it) => it.obj));   // shop items 2: drop their ink shells (the crew shader inks its own rim)
      // Match near deck crew: keep the crown and real hair, not the optional flat hair filler.
      for (const pose of ['idle', 'cannon']) out[sex][pose] = joinChunks([...(carry ? bakeCarry(p, pose, V4.tpl[sex], carry) : []), ...meshes.map((m) => bakeGear(p, m, pose, V4.tpl[sex], m !== p.gearMesh, m === crown ? 1 : hairy.has(m) ? 2 : 0, false, raul2.has(m), m===paint&&out[sex].paintTex?paintSlot:0)), ...decals.map((m) => bakeGear(p, m, pose, V4.tpl[sex], false, false, true))]);
    }
    if (!out.m && !out.f) return null;
    out.gear = g; out.colors = colors; return out;
  }).catch((e) => { console.warn('[crew] gear bake failed, crew keeps the default outfit', e); return null; });
  _pendingGear.set(key, pr);
  _gearQueue = pr.then(chunks => {
    _pendingGear.delete(key);
    if (chunks) _gc.put(key, pr, chunks);
  });
  return pr;
}
// [crew-weapons-swap] carried sword (forearm/hand) + musket (spine/back) in this pose -> a crew chunk (vertex colour, no stripe uv)
function bakeCarry(p, pose, T, placeNow) {
  const clip = p.clips[pose] || p.clips.idle; p.mixer.stopAllAction(); p.action = null; p.clip = null;
  if (clip) { const a = p.mixer.clipAction(clip); a.reset().play(); p.mixer.update(0); }
  p.scene.updateMatrixWorld(true); const out = [];
  for (const m of placeNow(p)) { m.updateWorldMatrix(true, false); const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, idx = g.index ? g.index.array : null, n = idx ? idx.length : P.count;
    let bone=m.parent;while(bone&&!bone.isBone)bone=bone.parent;
    const part = PARTN[bn(bone?.name)] || 0, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2), pt = new Float32Array(n).fill(part), vel = new Float32Array(n);
    _n3.getNormalMatrix(m.matrixWorld); const gold = m.material?.emissive && m.material.emissive.r > 0.1;
    for (let q = 0; q < n; q++) { const i = idx ? idx[q] : q; _v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld);
      pos[q * 3] = _v.x * T.k; pos[q * 3 + 1] = (_v.y - T.y0) * T.k; pos[q * 3 + 2] = _v.z * T.k;
      if (N) { _n.fromBufferAttribute(N, i).applyMatrix3(_n3).normalize(); nrm[q * 3] = _n.x; nrm[q * 3 + 1] = _n.y; nrm[q * 3 + 2] = _n.z; } else nrm[q * 3 + 1] = 1;
      const k = gold ? 1.35 : 1, shade=m.material?.color; col[q * 3] = (C ? C.getX(i) : shade?.r??.6) * k; col[q * 3 + 1] = (C ? C.getY(i) : shade?.g??.6) * k; col[q * 3 + 2] = (C ? C.getZ(i) : shade?.b??.6) * (gold ? 0.8 : 1);
      uv[q * 2] = 8.75; }
    out.push({ pos, nrm, col, uv, part: pt, vel }); }
  return out;
}
function joinChunks(cs) { // [Timothy] several baked chunks -> one (same layout)
  if (cs.length === 1) return cs[0]; const o = {};
  for (const k of ['pos', 'nrm', 'col', 'uv', 'part', 'vel']) { const n = cs.reduce((a, c) => a + c[k].length, 0), a = new Float32Array(n); let off = 0; for (const c of cs) { a.set(c[k], off); off += c[k].length; } o[k] = a; }
  return o;
}
// [Raul gear colours] a map's pixels (cached per image) for the per-vertex sample above (the HQ helmet / luchador mask in the crew's colour)
const _texPx = new WeakMap();
function texPixels(t) {
  const img = t?.image; if (!img?.width || typeof document === 'undefined') return null; if (_texPx.has(img)) return _texPx.get(img);
  let r = null; try { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); r = { w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data }; } catch (e) { console.warn('[crew] map sample', e); }
  _texPx.set(img, r); return r;
}
function bakeGear(p, mesh, pose, T, plain = false, velvet = false, decal = false, noInk = false, paintSlot = 0) {   // velvet: 1 = crown velvet (accent tint), 2 = the whole item (beards, scaled by its own shade) // plain: no stripe uv (Raul's items: vertex colour only)
  const clip = p.clips[pose] || p.clips.idle; p.mixer.stopAllAction(); p.action = null; p.clip = null;
  if (clip) { const a = p.mixer.clipAction(clip); a.reset().play(); p.mixer.update(0); }
  p.scene.updateMatrixWorld(true); mesh.skeleton.update();
  const g = mesh.geometry, P = g.attributes.position, C = g.attributes.color, U = g.attributes.uv;
  let idx = g.index ? g.index.array : null;
  if (noInk && idx && C) { const keep = [], isInk = (i) => { const r = C.getX(i), g = C.getY(i), b = C.getZ(i); return r > 0.003 && r < 0.0088 && Math.abs(g / r - 0.747) < 0.05 && Math.abs(b / r - 0.63) < 0.07; };
    // [Raul shop2 fixes] drop the item's inverted-hull ink shell (INK #15110f, x the Low light bake): the crew material is DoubleSide, so the
    // shell would paint the whole item black; the crew shader draws its own rim ink. Halves the triangles per seat too.
    for (let t = 0; t < idx.length; t += 3) if (!(isInk(idx[t]) && isInk(idx[t + 1]) && isInk(idx[t + 2]))) keep.push(idx[t], idx[t + 1], idx[t + 2]);
    idx = keep; }
  const n = idx ? idx.length : P.count;
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2), part = new Float32Array(n), vel = new Float32Array(n);
  let vmax = 0; if (velvet === 2 && C) for (let i = 0; i < C.count; i++) vmax = Math.max(vmax, C.getX(i) + C.getY(i) + C.getZ(i));
  const TT = velvet === 1 ? g.attributes._tint : null, iA = TINTS.indexOf('accent'), TX = plain && mesh.userData.texVerts ? texPixels(mesh.material?.map) : null;   // [Raul gear colours] helmet / mask: their painted (recoloured) map
  skinCrewMesh(mesh, idx, { pos, nrm, part }, 0, T.k, T.y0);
  for (let q = 0; q < n; q++) {
    const i = idx ? idx[q] : q;
    col[q * 3] = C ? C.getX(i) : 1; col[q * 3 + 1] = C ? C.getY(i) : 1; col[q * 3 + 2] = C ? C.getZ(i) : 1;
    if (TX && U) { const x = Math.min(TX.w - 1, Math.floor((U.getX(i) % 1 + 1) % 1 * TX.w)), y = Math.min(TX.h - 1, Math.floor((U.getY(i) % 1 + 1) % 1 * TX.h)), o = (y * TX.w + x) * 4, D = TX.d;
      col[q * 3] *= (D[o] / 255) ** 2.2; col[q * 3 + 1] *= (D[o + 1] / 255) ** 2.2; col[q * 3 + 2] *= (D[o + 2] / 255) ** 2.2; }   // [Raul gear colours] painted map -> vertex colour (linear)
    uv[q * 2]=paintSlot?paintSlot+Math.min(.999999,Math.max(0,U.getX(i))):decal?4+Math.min(.999,U.getX(i)):8+(U&&!plain?U.getX(i):.75); uv[q * 2 + 1]=paintSlot?U.getY(i):U&&!plain?U.getY(i):0;
    if (decal) { col[q * 3] = col[q * 3 + 1] = col[q * 3 + 2] = 1; }
    if (TT && Math.round(TT.getX(i)) === iA) vel[q] = 1;
    if (velvet === 2 && vmax > 0) vel[q] = Math.max(0.05, (col[q * 3] + col[q * 3 + 1] + col[q * 3 + 2]) / vmax);   // the seat's hair x this vertex's shade (a shade darker under the braids)
  }
  return { pos, nrm, col, uv, part, vel };
}
// Shape and paint masks are identical for all seats using one fitted pose.
// Index that pose once, then share its immutable streams until the ship merge.
// Weak keys tie the shape lifetime to the pose, never to a growing roster of IDs.
const _shapes = new WeakMap();
const SKIN = -1, HAIR = -2;
function seatShape(T, ch, top, compact) {
  const source = ch || T;
  if (compact && _shapes.has(source)) return _shapes.get(source);
  const g = new THREE.BufferGeometry();
  const attr = (name, body, gear, width) => {
    const out = new Float32Array(body.length + (gear?.length || 0));
    out.set(body);
    if (gear) out.set(gear, body.length);
    g.setAttribute(name, new THREE.BufferAttribute(out, width));
  };
  attr('position', T.pos, ch?.pos, 3);
  attr('normal', T.nrm, ch?.nrm, 3);
  attr('color', T.col, ch?.col, 3);
  attr('aPart', T.part, ch?.part, 1);
  attr('uv', T.uv, ch?.uv, 2);
  if (top) { // [v128] fit the older belt under coats without moving gear vertices
    const BP = g.attributes.position.array.subarray(0, T.pos.length);
    let H = 0; for (let i = 1; i < BP.length; i += 3) H = Math.max(H, BP[i]);   // and showed as holes in its back; pull the torso in under the top
    let cx = 0, cz = 0, c = 0; for (let i = 0; i < BP.length; i += 3) { const y = BP[i + 1] / H; if (y > 0.36 && y < 0.72) { cx += BP[i]; cz += BP[i + 2]; c++; } } cx /= c || 1; cz /= c || 1;
    for (let i = 0; i < BP.length; i += 3) { const y = BP[i + 1] / H; if (y <= 0.34 || y >= 0.74) continue; const w = Math.min(1, (y - 0.34) / 0.04, (0.74 - y) / 0.04), s = 1 - 0.12 * w;
      BP[i] = cx + (BP[i] - cx) * s; BP[i + 2] = cz + (BP[i + 2] - cz) * s; }
  }
  // Include the tint in the weld key. Equal base colours can still need
  // different skin, hair or per-vertex velvet shades after the weld.
  const paint = new Float32Array(g.attributes.position.count);
  const skin = TINTS.indexOf('skin'), hair = TINTS.indexOf('hair');
  for (let i = 0; i < T.tint.length; i++) paint[i] = T.tint[i] === skin ? SKIN : T.tint[i] === hair ? HAIR * ((T.uv[i*2]===8.75||T.uv[i*2]===14.75) ? T.col[i*3] : 1) : 0;
  if (ch?.vel) paint.set(ch.vel, T.tint.length);
  if (!compact) return { geometry: g, paint };
  const shape = indexSeatShape(g, paint);
  _shapes.set(source, shape);
  return shape;
}

// These five fixed streams are private Float32 copies. Weld exact matches
// in place, avoiding a large string key and another geometry per corner.
// Buckets use only position. Comparing every stream preserves overlapping
// apparel, UV seams, separate bones and differently painted triangles.
export function indexSeatShape(g, paint = new Float32Array(g.attributes.position.count)) {
  const A = g.attributes, P = A.position.array, N = A.normal.array;
  const C = A.color.array, U = A.uv.array, B = A.aPart.array;
  const xyz = new Uint32Array(P.buffer), n = paint.length;
  let capacity = 1;
  while (capacity < n * 2) capacity *= 2;
  const buckets = new Uint32Array(capacity), mask = capacity - 1;
  const index = n < 65535 ? new Uint16Array(n) : new Uint32Array(n);
  let count = 0;
  for (let i = 0; i < n; i++) {
    const p = i * 3, u = i * 2;
    const hash = Math.imul(xyz[p], 73856093) ^ Math.imul(xyz[p+1], 19349663) ^ Math.imul(xyz[p+2], 83492791);
    let slot = (hash ^ (hash >>> 16)) & mask;
    while (buckets[slot]) {
      const j = buckets[slot] - 1, q = j * 3;
      if (P[p] === P[q] && P[p+1] === P[q+1] && P[p+2] === P[q+2] &&
          N[p] === N[q] && N[p+1] === N[q+1] && N[p+2] === N[q+2] &&
          C[p] === C[q] && C[p+1] === C[q+1] && C[p+2] === C[q+2] &&
          U[u] === U[j*2] && U[u+1] === U[j*2+1] && B[i] === B[j] && paint[i] === paint[j]) break;
      slot = (slot + 1) & mask;
    }
    if (!buckets[slot]) {
      const q = count * 3, t = count * 2;
      P[q] = P[p]; P[q+1] = P[p+1]; P[q+2] = P[p+2];
      N[q] = N[p]; N[q+1] = N[p+1]; N[q+2] = N[p+2];
      C[q] = C[p]; C[q+1] = C[p+1]; C[q+2] = C[p+2];
      U[t] = U[u]; U[t+1] = U[u+1]; B[count] = B[i]; paint[count] = paint[i];
      buckets[slot] = ++count;
    }
    index[i] = buckets[slot] - 1;
  }
  g.setIndex(new THREE.BufferAttribute(index, 1));
  for (const [name, attr] of Object.entries(A)) {
    g.setAttribute(name, new THREE.BufferAttribute(attr.array.slice(0, count * attr.itemSize), attr.itemSize));
  }
  return { geometry: g, paint: paint.slice(0, count) };
}

// Keep only the recoloured stream, never its body or fitted pose. The
// ship merge copies it before any deck-specific colour adjustments.
const _colors = crewBufferCache(4 * 1024 * 1024, 64);
function paintedSeat(v, T, ch, top, helm, compact) {
  const { geometry, paint } = seatShape(T, ch, top, compact);
  const look = crewAppearance(v, helm);
  const key = geometry.id + '|' + look.skinColor + '|' + look.hairColor + (V4?.tintMasks?'|'+look.eyeColor:'');
  const g = compact ? new THREE.BufferGeometry() : geometry;
  if (compact) {
    const cached = _colors.get(key);
    g.setIndex(geometry.index);
    g.attributes = { ...geometry.attributes, color: cached || geometry.attributes.color.clone() };
    if (cached) return g;
  }
  const C = g.attributes.color.array;
  const skin = _c.set(SKIN_SWATCHES[look.skinColor - 1][1]).clone();
  const hair = _c.set(HAIR_SWATCHES[look.hairColor - 1][1]);
  const uv=geometry.attributes.uv.array,masked=!!V4?.tintMasks;
  // Same seat's actual skin, hair, iris IDs in the existing three floats.
  // Every vertex of a masked body triangle has the identical normalized
  // palette code. Untinted texture pixels are protected by the real masks.
  const lookCode=[(look.skinColor-1)/(SKIN_SWATCHES.length-1),(look.hairColor-1)/(HAIR_SWATCHES.length-1),(look.eyeColor-1)/(EYE_SWATCHES.length-1)];
  for (let i = 0; i < paint.length; i++) {
    if(masked&&uv[i*2]>=16&&uv[i*2]<24){C[i*3]=lookCode[0];C[i*3+1]=lookCode[1];C[i*3+2]=lookCode[2];continue;}
    const t = paint[i];
    if (!t) continue;
    const c = t === SKIN ? skin : hair, k = t > 0 ? t : t===SKIN ? 1 : t/HAIR;
    C[i * 3] = c.r * k; C[i * 3 + 1] = c.g * k; C[i * 3 + 2] = c.b * k;
  }
  if (compact) _colors.put(key, g.attributes.color, C.byteLength);
  return g;
}

export function crewPirateV4Dressed(v, pose, chunks, tag, compact = false) {
  if(chunks?.uniformEmpty)return crewPirateV4(v,pose,{bare:true,compact});
  const female = crewFemale(v), rig = chunks?.[female ? 'f' : 'm'], ch = rig?.[pose] || rig?.idle;
  const T = rig?.body?.[pose] || rig?.body?.idle;
  if (!ch) return crewPirateV4(v, pose, { bare: true, template: T, compact });
  return paintedSeat(v, T || V4.tpl[female ? 'f' : 'm'][pose], ch, rig.top, false, compact);
}
