import {galleryBounce} from './gallery/light.js';
// [Raul] PUMPFUN PIRATES Blender pirates (tools/blender/build_pirates.py -> assets/pirates/pirate_{male,female}_{hi,lo}.glb).
// v4: one GLB per base and LOD, rest pose = T-pose. Each LOD is ONE smooth-skinned mesh on the shared humanoid armature (root, spine,
// head, braid, tails, upperarm/forearm/thigh/shin .L/.R) + the flat face decal; Blender-authored clips idle / walk / run / cannon /
// steer, draco geometry + webp textures. Colour lives in COLOR_0 ('_tint' = TINTS index per vertex, -1 = fixed colour), so retint =
// rewrite COLOR_0 (setColors). High ('pirate_hi_body'): toon x greyscale detail + AO atlas + normal atlas, ink hull as a second
// material (3 draw calls with the face). Low ('pirate_lo_body'): unlit baked-light atlas (2 draw calls with the face).
// Milestone 1 (starter bases only): shirtless male / wrap-top female, plain pants, basic boots, hair + face. Shop items: js/pirateItems.js.
import * as THREE from 'three';
import { maleV8Geometry, maleMotion, stepMaleMotion, applyMaleMotion, femaleUltraGeometry, applyFemaleMotion, stepFemaleMotion, createPerformance, stepPerformance, cueFace, cueMouth, applyFaceRig } from './pirateV8Ultra.js';
import { femaleHairCover, FEMALE_HAIR_DEFAULT } from './femaleHair.js';
import { refineFemalePlait } from './femalePlait.js';
export { femaleHairCover };
import { createV9Motion, v9Ready, v9VisualReady, requireV9 } from './pirateV9.js';
import { sharedBodyClips } from './onfoot/retarget.js';
import { locomotionClip } from './onfoot/locomotion.js';
import { gfxFlags } from './phoneMode.js';
import { OPT_ON, animStep } from './opt.js'; // [Emerly perf-v304] &opt=0 = full-rate mixers
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'; // [v381] the restored V7 male + his gear refits are Meshopt-packed
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

// [v121] BANKSY "Push them in game for now": the v5 bases (turnaround-sheet look, painted anime eyes, pill tattoo) on the SAME v4
// armature + clips, same layout ('pirate_{hi,lo}_body' atlas x COLOR_0 + _TINT; skin / hair / shirt tint keys), plus 'v5_face_eyes'
// (iris tint, setIris) and 'v5_tattoo' (alpha decal). Players (on foot, captain, remote, shop thumbs) use v5; the baked ship crew keeps v4.
// [V6] BANKSY "Do v6 characters": the V6 bases (whole AI-generated character from his exact turnaround sheets: sculpted hair, bare
// hands + feet, white underwear) REPLACE the v5 bodies for every player path. Same v5 armature / bone names / pivots / clips / origin /
// scale / 'v5warp' extras, same layout ('pirate_{hi,lo}_body' detail atlas x COLOR_0 + _TINT skin / hair, -1 = fixed underwear /
// tattoo) and 'v5_face_eyes' (= the V6 eyes / brows / lips alpha decal, iris tint via setIris). Body extras { v6: 1 }.
// hi ~19k / lo ~3.5k tris. Tools: tools/v6 (rig.py + morph.py + paint.py). BANKSY "V5 is fine tuned ... should be same shape": each V6 body (hi + lo)
// is CONFORMED to the v5 body shape (v5 skeleton + weights, the V6 paint / face / hair kept), so every v5 item GLB (items/v5) is worn UNCHANGED;
// the legacy base outfit (cloth_base: pants, belt, sash, boots, her wrap top) is still auto-worn, so nobody shows up barefoot / pantless. The ship crew bake keeps the v5 Low bodies
// (their painted outfits = the captain's clothes; V6 crews would all be in underwear).
// [V7 male] BANKSY-approved Meshy sculpt + single right-arm PumpFun pill, reweighted onto the
// unchanged 13-bone game rig. Same clips / gear warp / attachment pivots; V6 is retained as load fallback.
// Build: tools/v7/build_male.py. Female and the legacy V5 deck-crew bake are unchanged.
export const PIRATE_GLB = {
  male: { hi: 'assets/pirates/pirate_male_v7_hi.glb', lo: 'assets/pirates/pirate_male_v7_lo.glb' },
  female: { hi: 'assets/pirates/pirate_female_v7_hi.glb', lo: 'assets/pirates/pirate_female_v7_lo.glb' },
};
// [Emerly V7 female] BANKSY t1900u "let meshi do all the work just rig it": the Meshy V7 female mesh / texture / normals / hands / braid
// UNTOUCHED (uniform scale only); the 13 game bones were moved onto HER joints instead (same names / orientations / clips).
// Female hair has a solid swatch. The original atlas still supplies her face, skin, eyes, cloth and tattoos.
// Build: tools/v7/build_female.py. V6 = load fallback.
export const PIRATE_GLB_V5 = {
  male: { hi: 'assets/pirates/pirate_male_v5_hi.glb', lo: 'assets/pirates/pirate_male_v5_lo.glb' },
  female: { hi: 'assets/pirates/pirate_female_v5_hi.glb', lo: 'assets/pirates/pirate_female_v5_lo.glb' },
};
export const PIRATE_GLB_V4 = {
  male: { hi: 'assets/pirates/pirate_male_hi.glb', lo: 'assets/pirates/pirate_male_lo.glb' },
  female: { hi: 'assets/pirates/pirate_female_hi.glb', lo: 'assets/pirates/pirate_female_lo.glb' },
};
// [v121] v5 GEAR WARP: every hat / eyewear / hook / peg / garment was authored on the v4 body. The v5 body keeps its own sculpted
// proportions (uniform scale only), so gear is mapped v4 bind space -> v5 bind space instead: heights by landmarks (feet, arm line,
// eye line, crown), arms compressed past the shoulder to the shorter v5 arm, the face plane moved to the v5 face, hats scaled to
// the bigger v5 hair. W = the body's 'v5warp' extras (tools: brand/v5 rig.py). v5Inv = the way back (hide rules, clothes shells).
const lerpA = (v, A, B) => { if (v <= A[0]) return B[0] + (v - A[0]) * ((B[1] - B[0]) / (A[1] - A[0] || 1)); for (let i = 1; i < A.length; i++) if (v <= A[i] || i === A.length - 1) { const t = (v - A[i - 1]) / ((A[i] - A[i - 1]) || 1); return B[i - 1] + t * (B[i] - B[i - 1]); } return v; };
const sstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const bandW = (W, y) => sstep(W.band[0] - 0.05, W.band[0] + 0.02, y) * (1 - sstep(W.band[1] - 0.02, W.band[1] + 0.05, y));
export function v5Fwd(W, x, y, z, hat = false, out = [0, 0, 0]) {
  const s0 = W.sh * 0.85, ax = Math.abs(x); let nx = x;
  if (ax > s0) { const w = Math.min(1, (ax - s0) / (W.sh * 0.3)) * bandW(W, y); nx = Math.sign(x) * (s0 + (ax - s0) * (1 + (W.armK - 1) * w)); }
  const ny = lerpA(y, W.a4, W.a5), hw = sstep(W.neck, W.neck + 0.08, y); let nz = z + hw * W.faceDz, fx = nx, fy = ny;
  if (hat) { const cx = W.headC[0], cy = W.a5[2], cz = W.headC[1] + W.faceDz * 0; fx = cx + (nx - cx) * W.hatS; fy = cy + (ny - cy) * W.hatS; nz = cz + (nz - cz) * W.hatS; }
  out[0] = fx; out[1] = fy; out[2] = nz; return out;
}
export function v5Inv(W, x, y, z, out = [0, 0, 0]) {
  const y4 = lerpA(y, W.a5, W.a4), s0 = W.sh * 0.85, ax = Math.abs(x); let a = ax;
  if (ax > s0) { const b = bandW(W, y4); for (let k = 0; k < 4; k++) { const w = Math.min(1, (a - s0) / (W.sh * 0.3)) * b; a = s0 + (ax - s0) / (1 + (W.armK - 1) * w); } }
  out[0] = Math.sign(x) * a; out[1] = y4; out[2] = z - sstep(W.neck, W.neck + 0.08, y4) * W.faceDz; return out;
}
// per-hat seat on the v5 hair after the warp (scale about the head centre, drop dy, push dz, tilt rx back): tuned on the gear grid
export const V5_HAT_FIT = { bandana: { s: 1, dy: 0, dz: 0, rx: 0 }, tricorn: { s: 1, dy: 0, dz: 0, rx: 0 }, bicorne: { s: 1, dy: 0, dz: 0, rx: 0 }, crown: { s: 1, dy: 0, dz: 0, rx: 0 } };
export function v5Hat(W, id, p) {   // p = [x, y, z] already warped; in place
  const F = V5_HAT_FIT[id]; if (!F) return p; const cx = W.headC[0], cy = W.a5[2], cz = W.headC[1];
  let x = cx + (p[0] - cx) * F.s, y = cy + (p[1] - cy) * F.s, z = cz + (p[2] - cz) * F.s;
  if (F.rx) { const c = Math.cos(F.rx), s = Math.sin(F.rx), yy = y - cy, zz = z - cz; y = cy + yy * c + zz * s; z = cz - yy * s + zz * c; }
  p[0] = x; p[1] = y - F.dy; p[2] = z + F.dz; return p;
}
export const TINTS = ['skin', 'hair', 'coat', 'accent', 'hat', 'pants', 'boots', 'shirt'];
export const PIRATE_CLIPS = ['idle', 'walk', 'run', 'cannon', 'steer'];
// face / mouth decal atlases are 2 x 2: neutral | shout / hurt | blink  -> UV offset per expression
export const EXPR_UV = { neutral: [0, 0], shout: [0.5, 0], hurt: [0, 0.5], blink: [0.5, 0.5] };

let _loader = null; const _cache = new Map();
function loader() {
  if (_loader) return _loader;
  const draco = new DRACOLoader(); draco.setDecoderPath(new URL('../vendor/three-0.165.0/examples/jsm/libs/draco/gltf/', import.meta.url).href); // [security M4] self-hosted (was jsDelivr)
  // [v339 mobile-stability] phones: 2 Draco WASM workers (default 4 = ~4 decoder heaps of native RAM on iOS); pirate bodies are boot-critical so not 1
  try { if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || matchMedia('(pointer: coarse)').matches) draco.setWorkerLimit(2); } catch {}
  _loader = new GLTFLoader(); _loader.setDRACOLoader(draco); _loader.setMeshoptDecoder(MeshoptDecoder); return _loader;
}
export function loadPirateGLB(url) {
  if (!_cache.has(url)) _cache.set(url, loader().loadAsync(new URL(url, document.baseURI).href).then(gl=>capTex(gl,url)).catch((e) => { _cache.delete(url); if (/pirate_(male|female)_v7_(hi|lo)\.glb$/.test(url)) return loadPirateGLB(url.replace('_v7_', '_v6_')); throw e; })); // [v112] retry a failed load next time
  return _cache.get(url);
}
// [perf3] the v5 pirate atlases are 2048 px (22 MB of GPU memory each with mips, six of them). Cap baked GLB maps at 1024 px:
// a pirate never covers enough of the screen for 2048 to show. ?pirtex=2048 (or 4096) turns it off.
const TEX_CAP = (() => { try { const m = /[?&]pirtex=(\d+)/.exec(location.search); return m ? +m[1] : 1024; } catch { return 1024; } })();
// [disembark-ios] BANKSY t2516u "issues on mobile of get off ship": stepping ashore on a phone drew 4 High V7 bodies at once (you + 3 crew),
// uploading five 2048 px textures (male + female atlas, her normal map, both tint masks: ~112 MB of GPU memory, mips included) in one frame,
// and iPhone Safari killed the tab. Phones cap V7 maps + masks at 1024 px (~28 MB). The phone framebuffer never samples the 2048 level (a
// body is a few hundred pixels tall there: the GPU already reads the 1024 mip or lower), so nothing looks different. Desktop keeps 2048.
// ?pirtex=… still overrides (?pirtex=2048 = the old phone behaviour).
const PHONE_TEX = (() => { try { return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || matchMedia('(pointer: coarse)').matches; } catch { return false; } })();
const V7_CAP = PHONE_TEX ? 1024 : 2048;
const ITEM_CAP = (PHONE_TEX && TEX_CAP === 1024) ? 512 : TEX_CAP;
function capImage(img, cap) { // canvas copy at <= cap px (RGB art: no alpha to premultiply), shared per source image
  if (!img?.width || Math.max(img.width, img.height) <= cap || typeof document === 'undefined') return img;
  let c = _capped.get(img); if (!c) { const f = cap / Math.max(img.width, img.height); c = document.createElement('canvas'); c.width = Math.round(img.width * f); c.height = Math.round(img.height * f);
    const cx = c.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(img, 0, 0, c.width, c.height); _capped.set(img, c); }
  return c;
}
const _capped = new WeakMap();
function capTex(gl,url) {
  if (typeof document === 'undefined') return gl;
  // Only base-colour trouser maps feed the later CPU sash classifier.
  const pantsReadback = /\/(?:classic_pants|canvas_pants|sailor_trousers|leather_breeches)_(?:male|female)_(?:hi|lo)\.glb$/.test(url);
  const bitmaps = typeof ImageBitmap !== 'undefined' ? new Set() : null;
  gl.scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap']) {
    const cap = o.userData?.v7 ? (TEX_CAP === 1024 ? V7_CAP : TEX_CAP) : ITEM_CAP; // [opt] V7 bodies keep 1024/2048; phone item GLBs cap at 512px (4x less VRAM)
    const t = m[k], img = t?.image; if (!img?.width || Math.max(img.width, img.height) <= cap) continue;
    try { let c = _capped.get(img); if (!c) { const f = cap / Math.max(img.width, img.height); c = document.createElement('canvas'); c.width = Math.round(img.width * f); c.height = Math.round(img.height * f);
        const cx = pantsReadback && k==='map' ? c.getContext('2d',{willReadFrequently:true}) : c.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(img, 0, 0, c.width, c.height); _capped.set(img, c); }
      t.image = c; t.needsUpdate = true;
      if (bitmaps && img instanceof ImageBitmap) bitmaps.add(img); } catch (e) { console.warn('[pirate] texture cap', e); } } });
  if (bitmaps) for (const bm of bitmaps) { try { bm.close(); } catch {} }
  return gl;
}
// [v364 BANKSY t1922u/t1933u] V7 FACE RIG: the Meshy faces are painted into a fragmented texture (no face bones), so blinks + talking
// are drawn in the shader in BIND space (the undeformed body position, which follows the head through skinning): an eyelid wipes down
// over each painted eye and back (a blink), and a dark mouth opening grows over the painted lips while the pirate talks (emote voice
// lines). At rest nothing is drawn: the NFT eye shape stays exactly as painted. Centre xyz + half size xy, measured on the front renders.
export const V7_FACE = {
  male: { eyeL: [0.0947, 1.0294, 0.1497], eyeR: [-0.0928, 1.0294, 0.1498], eyeS: [0.058, 0.046], mouth: [0, 0.9232, 0.1543], mouthW: 0.05, lid: '#f0a06e' },
  female: { eyeL: [0.0959, 1.0705, 0.1546], eyeR: [-0.098, 1.0706, 0.1549], eyeS: [0.057, 0.055], mouth: [0, 0.9655, 0.1883], mouthW: 0.05, lid: '#fcb996' },
};
// V7 keeps the original Meshy texture intact. Independent pixel masks recolour skin / hair / iris;
// teal tattoos, underwear, eyebrows, pupils and glints are never tinted.
const _v7Masks = {};
// [perf v466] ONE load per mask url, shared with the plaza mannequins' pixel read (js/island/plazaMannequins.js maskPixels), which used to fetch it again
const _v7MaskImg = {};
export function v7MaskTexture(key) { if (!_v7Masks[key]) { let ok, bad; _v7MaskImg[key] = new Promise((a, b) => { ok = a; bad = b; }); _v7MaskImg[key].catch(() => {});
  const t = new THREE.TextureLoader().load(new URL('../' + key, import.meta.url).href, (tx) => { if (TEX_CAP === 1024 && V7_CAP < 2048) { try { const c = capImage(tx.image, V7_CAP); if (c !== tx.image) { tx.image = c; tx.needsUpdate = true; } } catch (e) { console.warn('[pirate] mask cap', e); } } ok(tx.image); }, undefined, bad); /* [disembark-ios] phones: 1024 px masks */ t.flipY = false; _v7Masks[key] = t; } return _v7Masks[key]; }
export function v7MaskImage(key) { v7MaskTexture(key); return _v7MaskImg[key] || Promise.resolve(_v7Masks[key]?.image || null); }
function v7FaceMask(fem) { return v7MaskTexture('assets/pirates/v7_' + (fem ? 'female' : 'male') + '_face.webp'); }
// V8 keeps approved V7 geometry, rig, textures and tint masks. It is a
// rendering revision, not a new saved body type. Phone/Low keep the exact V7
// path. Nearby desktop shop displays explicitly opt in on their existing Low
// geometry; ?pirateLook=v7 remains the desktop comparison / downgrade switch.
export function pirateLookRevision({ lod = 'hi', phone = false, body = null, alternate = false, v8Display = false, ultra=false, pcHigh=false, compact=false, compactV9=false, query = '' } = {}) {
  // The real compact V9 derivative is opt-in for production canonical models.
  // Preserve explicit historical comparison tools and unrelated alternate rigs.
  const requested=body || new URLSearchParams(query).get('pirateLook');
  if(compactV9&&!alternate&&(!body||['v7','v8','v9'].includes(body))&&requested!=='v7'&&requested!=='v8')return 9;
  if (phone || (lod !== 'hi' && !(lod === 'lo' && v8Display)) || alternate || (body != null && body !== 'v7' && body !== 'v8' && body !== 'v9')) return 7;
  const pick = body || new URLSearchParams(query).get('pirateLook');
  if(pick==='v7')return 7;
  if(lod==='hi'&&!compact&&(pick==='v9'||((ultra||pcHigh)&&pick!=='v8')))return 9;
  return 8;
}

export function applyV8Finish(shader, female = false, femaleFlow = false, maleUltra = false, femaleUltra = false) {
  // Keep the paint colours, eye outlines, tattoo and uncovered fabric. The
  // existing mask separates skin and hair from artwork which must not change.
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float hairMask8 = smoothstep(.12,.84,mask7.g);
      float skinMask8 = smoothstep(.16,.84,mask7.r) * (1.0-hairMask8) * (1.0-lidK7);
      ${female ? '' : `
      // Preserve the original pump.fun capsule even at filtered mask edges.
      // Bind-space bounds cover the right upper-arm ink, not the other arm.
      vec3 pillZone8 = abs(vBind7 - vec3(-.224,.773,-.002));
      vec3 pillSafe8 = 1.0 - smoothstep(vec3(.052,.039,.060),vec3(.075,.059,.080),pillZone8);
      float keepInk8 = 1.0 - pillSafe8.x*pillSafe8.y*pillSafe8.z;
      hairMask8 *= keepInk8; skinMask8 *= keepInk8;
      `}
      // Derivatives fade microdetail when it becomes subpixel. No added
      // samplers, masks, geometry or draw calls, and no moving screen noise.
      vec2 pore8 = (vBind7.xy + vec2(.56,-.37)*vBind7.z)*298.0;
      vec2 poreAA8 = fwidth(pore8);
      float skinAA8 = 1.0 - smoothstep(.54,2.4,max(poreAA8.x,poreAA8.y));
      float skinGrain8 = sin(pore8.x+sin(pore8.y*.57))*sin(pore8.y*.84);
      // Reuse the authored texture/masks but remove the generic bright rim.
      // The finish follows the mesh curl direction and the real sunlight instead.
      ${femaleFlow ? `
      // Comb from the part out to the temples, then inward at the nape.
      // On the braid, strands follow the chevrons. Below the tie they
      // fan out vertically again. Bind coordinates keep the fibres in place.
      float side8 = sqrt(vBind7.x*vBind7.x + .00002);
      float down8 = 1.38-vBind7.y;
      float front8 = smoothstep(-.17,.12,vBind7.z);
      float back8 = side8 + .84*(vBind7.y-1.14)*(vBind7.y-1.14) + .16*vBind7.z;
      float fringe8 = side8 - .71*down8 + .18*vBind7.z + .025*sin(12.*down8);
      float sweep8 = mix(back8,fringe8,front8);
      float plait8 = (1.-smoothstep(.07,.15,side8))*(1.-smoothstep(.85,1.04,vBind7.y))
        *(1.-smoothstep(-.11,-.055,vBind7.z));
      float knot8 = smoothstep(.428,.496,vBind7.y);
      float braidComb8 = side8 - .86*(vBind7.y-.478)*knot8 + .13*vBind7.z
        + .005*sin(vBind7.y*53.+vBind7.x*11.);
      float comb8 = mix(sweep8,braidComb8+.43*plait8,plait8);
      float bundle8 = comb8*142. + .47*sin(84.*comb8 + down8*5.);
      float fibre8 = comb8*603. + .85*sin(bundle8*.72);
      float ribbonAA8 = 1.-smoothstep(.52,2.55,fwidth(bundle8));
      float fibreAA8 = 1.-smoothstep(.48,2.6,fwidth(fibre8));
      float strands8 = .54*sin(bundle8)*ribbonAA8 + .46*sin(fibre8)*fibreAA8;
      ` : maleUltra ? `
      // Follow the existing comb on the crown and fan in towards the chin.
      float side8 = sqrt(vBind7.x*vBind7.x+.00006);
      float beard8 = smoothstep(.018,.135,vBind7.z)*(1.-smoothstep(.94,1.12,vBind7.y));
      float part8 = side8+.55*(vBind7.y-1.11)*(vBind7.y-1.11)+.24*vBind7.z;
      float chin8 = side8/(1.+2.65*max(0.,vBind7.y-.765))+.12*vBind7.z;
      float comb8 = mix(part8,chin8,beard8)+.002*sin(28.*vBind7.y+vBind7.z*16.);
      float band8 = comb8*183.+.48*sin(comb8*78.+vBind7.y*21.);
      float fibre8 = comb8*724.+sin(2.4*band8);
      float strands8 = .25*sin(band8)*(1.-smoothstep(.53,2.67,fwidth(band8)))
        +.75*sin(fibre8)*(1.-smoothstep(.52,2.67,fwidth(fibre8)));
      float root8 = (1.-smoothstep(.01,.083,side8))*smoothstep(1.16,1.32,vBind7.y);
      float underside8 = 1.-smoothstep(-.42,.64,inverseTransformDirection(normal,viewMatrix).y);
      float lockTone8 = .91 - .13*root8 - .23*underside8 - .39*vHollow8;
      outgoingLight *= mix(vec3(1.),vec3(1.,.974,.944)*lockTone8,hairMask8);
      // Soft local occlusion under beard and locks, restricted to bare skin.
      float chinShade8 = (1.-smoothstep(.731,.853,vBind7.y)) *
        smoothstep(.578,.785,vBind7.y) * (1.-smoothstep(.06,.202,side8));
      float armFold8 = (1.-smoothstep(.0,.058,abs(side8-.142))) *
        (1.-smoothstep(.0,.092,abs(vBind7.y-.669))) * (1.-smoothstep(.015,.094,abs(vBind7.z)));
      float bodyTone8 = 1.-.105*vHollow8-.27*chinShade8-.17*armFold8;
      vec3 skinOut8 = outgoingLight * bodyTone8;
      skinOut8 /= 1.+.32*max(0.,dot(skinOut8,vec3(.39,.48,.13))-.31);
      outgoingLight = mix(outgoingLight,skinOut8,skinMask8);
      ` : `
      vec3 hairAxis8 = vec3(1.0, ${female ? '.23' : '.48'}, -.35);
      float comb8 = dot(vBind7,hairAxis8) + .0065*sin(vBind7.y*44.0);
      float fibre8 = comb8*385.0;
      float fibreAA8 = 1.0-smoothstep(.58,2.8,fwidth(fibre8));
      float strands8 = sin(fibre8)*fibreAA8;
      `}
      ${femaleFlow ? `
      // Deeper roots under the part and a softer golden band along the
      // sweep of the hair. Both remain proportional to the selected dye.
      float roots8 = (1.-smoothstep(.012,.104,side8)) * smoothstep(1.17,1.355,vBind7.y);
      float lock8 = sin(comb8*68.+.35*sin(31.*vBind7.y));
      float hollow8 = smoothstep(.0,.92,lock8)*ribbonAA8;
      float gloss8 = smoothstep(.74,1.,sin(vBind7.y*19.+side8*3.2-2.7));
      outgoingLight *= 1. + hairMask8 * (.066*gloss8 - .20*roots8 - .123*hollow8);
      ` : ''}
      ${femaleUltra ? `
      float shadeBraid8=1.-smoothstep(-.41,.69,inverseTransformDirection(normal,viewMatrix).y);
      float braidTone8=.96-.22*shadeBraid8-.46*vHollow8;
      outgoingLight *= mix(vec3(1.),vec3(1.,.988,.967)*braidTone8,hairMask8);
      float neck8=(1.-smoothstep(.048,.16,abs(vBind7.x)))*smoothstep(.75,.88,vBind7.y)*(1.-smoothstep(.89,.966,vBind7.y));
      vec3 matte8=outgoingLight*(1.-.105*vHollow8-.22*neck8);
      matte8 /= 1.+.30*max(0.,dot(matte8,vec3(.39,.48,.13))-.32);
      outgoingLight=mix(outgoingLight,matte8,skinMask8);
      ` : ''}
      float sheen8 = 0.0;
      #if NUM_DIR_LIGHTS > 0
        // Gradient cross-step follows a comb iso-line on the currently
        // deformed surface. Degenerate UV/edge derivatives contribute zero.
        vec2 axis8 = vec2(dFdx(comb8),dFdy(comb8));
        vec3 flow8 = dFdx(vViewPosition)*axis8.y-dFdy(vViewPosition)*axis8.x;
        float flow2 = dot(flow8,flow8);
        flow8 *= inversesqrt(max(flow2,1e-28));
        vec3 h8 = normalize(vViewPosition)+directionalLights[0].direction;
        vec3 half8 = h8 * inversesqrt(max(dot(h8,h8),1e-10));
        float tangentHalf8 = dot(flow8,half8);
        float across8 = clamp(1.0-tangentHalf8*tangentHalf8,0.0,1.0);
        float broad8 = across8*across8; broad8 *= broad8;
        float facing8 = smoothstep(.15,.85,dot(normal,half8));
        float light8 = clamp(dot(reflectedLight.directDiffuse,vec3(.2126,.7152,.0722))*2.7,0.0,1.0);
        sheen8 = broad8*facing8*light8*step(1e-24,flow2);
      #endif
      outgoingLight *= 1.0 + skinMask8*skinGrain8*skinAA8*${maleUltra || femaleUltra ? '.006' : '.035'} + hairMask8*strands8*${femaleUltra ? '.109' : femaleFlow ? '.142' : maleUltra ? '.094' : '.026'};
      #if NUM_DIR_LIGHTS > 0
        // Shape the skin in wider shots as well as close-ups. A soft
        // terminator response and broad, restrained satin highlight use
        // the real key light, not the camera-facing outline.
        float skinFace8 = skinMask8 * (1.0-smoothstep(.06,.43,mask7.b));
        vec3 skinKey8 = directionalLights[0].direction;
        float skinNL8 = dot(normal,skinKey8);
        float skinWrap8 = (1.0-smoothstep(.02,.70,abs(skinNL8-.16))) *
          smoothstep(-.30,.04,skinNL8);
        float skinNV8 = clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
        float skinHalf8 = max(dot(normal,half8),0.0);
        float skinSatin8 = skinHalf8*skinHalf8;
        skinSatin8 *= skinSatin8;
        skinSatin8 *= skinSatin8;
        vec3 skinLight8 = directionalLights[0].color;
        skinLight8 /= max(1.0,max(skinLight8.r,max(skinLight8.g,skinLight8.b)));
        // Restrict the moist lower arc to the painted iris. Preserve the
        // original pupil, painted catchlights and closing eyelid.
        vec2 irisXY8 = (vBind7.xy - (vBind7.x>0. ? v7EyeL.xy : v7EyeR.xy)) / v7FaceS.xy;
        float irisOpen8 = mask7.b * (1.-lidK7) * (1.-smoothstep(.06,.80,v7Face.x));
        float arc8 = smoothstep(.04,.67,-irisXY8.y)*(1.-smoothstep(.52,.92,length(irisXY8)));
        vec2 specXY8 = irisXY8 - vec2(.36,.21) * half8.xy - vec2(-.34,.31);
        float glint8 = 1.-smoothstep(.03,.16,length(specXY8));
        outgoingLight += skinLight8 * irisOpen8 * smoothstep(.03,.42,skinNL8)
          * (glint8*.37 + arc8*(.39*diffuseColor.rgb + vec3(.008,.017,.023)));
        outgoingLight += skinFace8 * skinLight8 * (
          diffuseColor.rgb * skinWrap8 * vec3(.128,.097,.071) +
          (${maleUltra || femaleUltra ? '.005 + .006*skinNV8' : '.030 + .032*skinNV8'}) * skinSatin8 * smoothstep(.03,.43,skinNL8));
      #endif

      outgoingLight += diffuseColor.rgb*hairMask8*sheen8*(${femaleUltra ? '.098+strands8*.041' : femaleFlow ? '.215+strands8*.104' : maleUltra ? '.085+strands8*.025' : '.116+strands8*.023'});
      ${femaleFlow ? `
      // A narrower reflection along each lock also reads on near-black dyes.
      #if NUM_DIR_LIGHTS > 0
        float silky8 = broad8*broad8 * broad8 * facing8 * step(1e-24,flow2);
        float key8 = smoothstep(.08,.68,dot(normal,directionalLights[0].direction));
        outgoingLight += hairMask8 * silky8 * key8 * (${femaleUltra ? '.011+.006*strands8' : '.032+.014*strands8'})
          * min(vec3(1.),directionalLights[0].color*.58);
      #endif` : ''}
      #include <opaque_fragment>`);
  return shader;
}

const blondeLinear = new THREE.Color(FEMALE_HAIR_DEFAULT).toArray().join(',');
function v7Material(src, p, low, tint) {
  let cfg = null; try { cfg = typeof tint === 'string' ? JSON.parse(tint) : tint || null; } catch {}   // [Emerly V7 female] per-body mask
  const key = cfg?.mask || ('assets/pirates/v7_male_tint' + (low ? '_lo' : '') + '.webp');
  v7MaskTexture(key);
  // [Emerly V7 female] her Meshy normal map rides along on High (keeps the sculpted hair / cloth relief of the approved render)
  const m = new THREE.MeshLambertMaterial({ name: 'v7body', map: src.map, normalMap: (!low && cfg && src.normalMap) || null, side: THREE.DoubleSide });
  const v8 = !!p.v8 && !p._compactV9, solid = !!p._solidHair; // compact keeps the cheap lighting path; its actual geometry is V9
  // Compact world avatars use one actual male/female shader program. The
  // body-specific hair coverage remains per-rig data, not a compile variant.
  const shareHair=()=>low&&p._compactV9&&p.worldLitWardrobe&&!p.forCrew;
  m.onBeforeCompile = s => {
    const shared=shareHair(),plaitFinish=p._look===9&&(shared||!!p._plaitRefit);
    if(shared){
      m.defaultAttributeValues={_hairCover:[0],_plaitRelief:[128/255,0,0]}; // male has no female cover attribute
      s.uniforms.v7SolidHair={value:solid?1:0};
    }
    Object.assign(s.uniforms, p._v7Tint, { v7Mask: { value: _v7Masks[key] } });
    s.vertexShader = 'varying vec3 vBind7; varying vec3 vFwd7;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBind7 = position;').replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n vec3 fw7 = vec3(0., 0., 1.);\n #ifdef USE_SKINNING\n fw7 = (skinMatrix * vec4(fw7, 0.)).xyz;\n #endif\n vFwd7 = normalize(normalMatrix * fw7);');
    s.fragmentShader = (shared?'uniform float v7SolidHair;\n':'')+'uniform sampler2D v7Mask; uniform vec3 v7Skin; uniform vec3 v7Hair; uniform vec3 v7Iris; uniform vec3 v7On;\nvarying vec3 vBind7; varying vec3 vFwd7; uniform vec3 v7EyeL, v7EyeR, v7Mouth, v7Lid; uniform sampler2D v7FaceM; uniform vec4 v7FaceS; uniform vec2 v7Face;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (lidK7 > 0.5) normal = vFwd7;').replace('#include <map_fragment>', `#include <map_fragment>
      float lidK7 = 0.0;
      vec3 mask7 = texture2D(v7Mask, vMapUv).rgb;
      vec3 base7 = diffuseColor.rgb;
      // Preserve the painted folds and freckles outside the new hair region.
      float skin7 = dot(base7, vec3(.2126,.7152,.0722)) / .43;
      diffuseColor.rgb = mix(diffuseColor.rgb, v7Skin * skin7, mask7.r * v7On.r);
      ${solid&&!shared ? '' : `
      ${shared?'if(v7SolidHair<.5){':''}
      float hair7 = dot(base7, vec3(.2126,.7152,.0722)) / .38;
      diffuseColor.rgb = mix(diffuseColor.rgb, v7Hair * hair7, mask7.g * v7On.g);
      ${shared?'}':''}`}
      diffuseColor.rgb = mix(diffuseColor.rgb, v7Iris * max(.16, base7.b / .6), mask7.b * v7On.b);
      ${solid||shared ? `
      // One albedo for every lock, independent of skin, texture and mip level.
      // Only the edge where hair meets skin or leather is antialiased.
      ${shared?'float cover7=0.0; if(v7SolidHair>.5){ cover7 =':'float cover7 ='} smoothstep(.30,.54,vHairCover7);
      // Round the edge at the centre part where long forehead triangles
      // meet the fringe. Keep the overhanging locks and crown pad intact.
      float edge7 = (1.0-smoothstep(.064,.094,abs(vBind7.x))) * smoothstep(1.185,1.21,vBind7.y)
        * smoothstep(.14,.16,vBind7.z) * (1.0-smoothstep(.18,.19,vBind7.z));
      float line7 = smoothstep(1.225,1.229,vBind7.y + .72*vBind7.x*vBind7.x);
      cover7 = mix(cover7,line7,edge7);
      vec3 dye7 = v7On.g > .5 ? v7Hair : vec3(${blondeLinear});
      ${plaitFinish? `
      // Two or three soft, interlocking comb ridges per lobe, plus fine
      // filaments. Ride the original continuous strand coordinate, not the
      // discarded hair tint texture. At small pixel size fade without noise.
      float combPlait7=vPlaitRelief7.y*70.0;
      float fibrePlait7=combPlait7*2.37+.35*sin(combPlait7*.53);
      float broadPlait7=sin(combPlait7+.27*sin(combPlait7*.43));
      float broadAA7=1.0-smoothstep(.56,2.45,fwidth(combPlait7));
      float fineAA7=1.0-smoothstep(.53,2.55,fwidth(fibrePlait7));
      float combTone7=(.115*smoothstep(.12,.95,broadPlait7)-.135*smoothstep(.03,.87,-broadPlait7))*broadAA7
        +.044*sin(fibrePlait7)*fineAA7;
      float plaitTone7=1.0+(vPlaitRelief7.x-128.0/255.0)*.66+combTone7*vPlaitRelief7.z;
      diffuseColor.rgb = mix(diffuseColor.rgb, dye7*plaitTone7, cover7);
      ` : 'diffuseColor.rgb = mix(diffuseColor.rgb, dye7, cover7);'}
      mask7.g = 0.0; // disable painted streaks, dark roots and strand gloss
      mask7.rb *= 1.0 - cover7;
      ${shared?'}':''}` : ''}
    `).replace('#include <color_fragment>', `#include <color_fragment>
      if (${solid||shared ? 'cover7 < .5 && ' : ''}(v7Face.x > 0.001 || v7Face.y > 0.001)) {
        vec3 lid7 = mix(v7Lid, v7Skin * (dot(v7Lid, vec3(.2126,.7152,.0722)) / .43), v7On.r);
        vec3 fm7 = texture2D(v7FaceM, vMapUv).rgb;   // the painted eyes (+ their outline), traced per texel
        for (int e = 0; e < 2; e++) { vec3 c7 = e == 0 ? v7EyeL : v7EyeR; vec2 d7 = (vBind7.xy - c7.xy) / (v7FaceS.xy * vec2(1.12, 1.0)); float in7 = e == 0 ? fm7.r : fm7.g;
          if (abs(vBind7.z - c7.z) < 0.07 && dot(d7, d7) < 2.2 && (in7 > 0.08 || (dot(d7, d7) < 1.3 && abs(vBind7.z - c7.z) < 0.035)) && !(d7.y > 0.75 && in7 < 0.5 && dot(base7, vec3(.333)) < 0.2)) {   // (the brow stays)   // the lid comes down from the top of the eye
            float yb = 1.25 - 1.45 * v7Face.x - 0.3 * (1.0 - clamp(d7.x * d7.x, 0.0, 1.0));   // curved lid edge: closed = a soft downward arc
            if (d7.y > yb + 0.14 || (v7Face.x > 0.85 && d7.y < yb - 0.02)) { diffuseColor.rgb = lid7 * (0.9 + 0.1 * clamp(d7.y, 0.0, 1.0)); lidK7 = 1.0; }
            else if (d7.y > yb && v7Face.x > 0.05) diffuseColor.rgb = vec3(0.08, 0.045, 0.035);   // lash line on the lid edge
          } }
        vec2 m7 = (vBind7.xy - v7Mouth.xy) / vec2(v7FaceS.z * (0.75 + 0.2 * v7Face.y), 0.003 + 0.019 * v7Face.y);
        if (v7Face.y > 0.02 && abs(vBind7.z - v7Mouth.z) < 0.045) { float r7 = dot(m7, m7);
          if (r7 < 1.0) diffuseColor.rgb = mix(vec3(0.15, 0.04, 0.04), vec3(0.45, 0.12, 0.12), smoothstep(0.2, 1.0, -m7.y) * 0.6);   // mouth inside + a hint of tongue
          else if (r7 < 1.5) diffuseColor.rgb *= 0.75; }   // lip shadow
      }
    `);
    if (solid||shared) {
      if(plaitFinish)m.defaultAttributeValues={...m.defaultAttributeValues,_plaitRelief:[128/255,0,0]};
      s.vertexShader = 'attribute float _hairCover; varying float vHairCover7;\n'+(plaitFinish?'attribute vec3 _plaitRelief; varying vec3 vPlaitRelief7;\n':'') +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHairCover7 = _hairCover;'+(plaitFinish?' vPlaitRelief7 = _plaitRelief;':''));
      // Use the sculpted normals on hair, keeping the detail map on the rest.
      s.fragmentShader = 'varying float vHairCover7;\n'+(plaitFinish?'varying vec3 vPlaitRelief7;\n':'') + s.fragmentShader.replace('#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\n '+(shared?'if(v7SolidHair>.5) ':'')+'normal = normalize(mix(normal,nonPerturbedNormal,cover7));');
    }
    if (!low && !p._performance) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float contour = pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),3.0);
      outgoingLight += contour * (1.0-lidK7) * ${v8 ? 'outgoingLight' : 'diffuseColor.rgb'} * vec3(0.16,0.145,0.12);
      #include <opaque_fragment>`);
    if (p._plaitFlow) {
      s.uniforms.uV8PlaitFlow = p._plaitFlow.offset;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float _v8Plait; uniform vec4 uV8PlaitFlow;')
        .replace(' vBind7 = position;', `
          vBind7 = position;
          float swing8 = 1. - smoothstep(.32,.84,position.y);
          float lift8 = 1. - smoothstep(uV8PlaitFlow.w-.18,uV8PlaitFlow.w,position.y);
          transformed.x += _v8Plait * swing8 * uV8PlaitFlow.x;
          transformed.z -= _v8Plait * (swing8*uV8PlaitFlow.y + lift8*uV8PlaitFlow.z);`);
    }
    if (v8) {
      // Blend the head's large-scale curvature into the cheeks. Use the
      // same skin transform as the lids so the light follows a turned head.
      s.vertexShader = s.vertexShader.replace('vec3 fw7 = vec3(0., 0., 1.);',
        'vec3 fw7 = vec3(position.x*3.8,(position.y-v7FaceY)*3.5,1.);'
          .replace('v7FaceY', p.female ? '1.083' : '1.05'));
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        float cheek8 = smoothstep(.064,.13,vBind7.z) * smoothstep(.88,.97,vBind7.y)
          * smoothstep(.30,.86,mask7.r) * (1.-smoothstep(.10,.50,mask7.g+mask7.b));
        normal = normalize(mix(normal,vFwd7,cheek8*.46));
      `);
      if (p._maleMotion) applyMaleMotion(s,p._maleMotion);
      if (p._braidMotion) applyFemaleMotion(s,p._braidMotion);
      if (p._performance) applyFaceRig(s,p._performance,p.female);
      applyV8Finish(s, p.female, !!p._plaitFlow, !!p._maleMotion, !!p._braidMotion);
    }
    // A small albedo-relative floor for actual world characters only.
    // It fades to zero on already lit surfaces, preserves tinted skin,
    // hair and eyes, and leaves the environment/preview lighting alone.
    if(p.worldLitWardrobe&&!p.forCrew){
      galleryBounce(s);
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      const vec3 pirateLuma = vec3(.2126,.7152,.0722);
      float pirateReflectance = max(.04,dot(diffuseColor.rgb,pirateLuma));
      float pirateLight = dot(outgoingLight,pirateLuma)/pirateReflectance;
      outgoingLight += diffuseColor.rgb * (.88*max(0.,.14-pirateLight));
      outgoingLight+=diffuseColor.rgb*vec3(1.,.83,.65)*galleryFill*max(0.,.5+.14*inverseTransformDirection(normal,viewMatrix).y-max(.14,pirateLight));
      #include <opaque_fragment>`);
    }
  };
  m.customProgramCacheKey = () => (p.worldLitWardrobe&&!p.forCrew?'world-read3-':'')+(p._maleMotion ? 'male-ultra2-' : p._braidMotion ? 'female-ultra2-' : '') + (shareHair()?'compact-shared-hair3-':solid?(p._plaitRefit?'solid-hair-plait3-':'solid-hair-'):'') + (v8 ? ('v8-look-iris-' + (p.female ? 'f' : 'm') + (p._plaitFlow ? '-plait-flow2' : '') + (low ? '-lo-display' : '')) : 'v7-tint-v5face' + (low ? '' : '-contour') + (p._plaitFlow ? '-plait-flow2' : '')); return m;
}
// Real-world wardrobe only: preserve directional highlights and baked color,
 // but keep the shadow side readable under the very dark night sky.
export function worldWardrobeReadFloor(mat) {
  if(!mat?.isMeshLambertMaterial&&!mat?.isMeshToonMaterial)return mat;
  if(mat.userData.worldWardrobeReadFloor)return mat;
  const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.onBeforeCompile=function(s,r){
    previous.call(this,s,r);
    galleryBounce(s);
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      const vec3 clothLuma=vec3(.2126,.7152,.0722);
      float clothReflectance=max(.04,dot(diffuseColor.rgb,clothLuma));
      float clothLight=dot(outgoingLight,clothLuma)/clothReflectance;
      // Very dark fabric keeps a little coloured detail instead of
      // becoming an indistinguishable black silhouette. Fade in only
      // for low albedo AND low incoming light; white cloth stays .12.
      float darkClothLift=.30*(1.-smoothstep(.04,.18,clothReflectance))*(1.-smoothstep(.08,.25,clothLight));
      outgoingLight+=diffuseColor.rgb*(.88*max(0.,.12+darkClothLift-clothLight));
      outgoingLight+=diffuseColor.rgb*vec3(1.,.83,.65)*galleryFill*max(0.,.48+.12*inverseTransformDirection(normal,viewMatrix).y-max(.12+darkClothLift,clothLight));
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=>key+'|wardrobe-read3';
  mat.userData.worldWardrobeReadFloor=true;
  return mat;
}
let _grad = null;
// The supplied label is "<slot> <asset id>". Matching whole categories keeps
// beard fibres, earrings and the leather surrounding a buckle distinct.
function gearSurface(label) {
  const [slot, asset = slot] = label.trim().toLowerCase().split(/\s+/);
  if (!slot) return 'merged'; // sunglasses and shoulder birds share one mesh
  if (slot === 'pants') return asset === 'leather_breeches' ? 'breeches' : 'pants';
  if (slot === 'beard' || asset.startsWith('beard_')) return 'hair';
  if (slot === 'boots' || /^(boots?|shoes?|sandals|leather|belt|eyes_eyepatch|eyepatch)(_|$)/.test(asset)) return 'leather';
  if (/^(eyes_vr|eyes_sunglasses|sunglasses|laser)$/.test(asset)) return 'glass';
  if (/^(hat_tricorn|hat_bicorne|tricorn|bicorne)$/.test(asset)) return 'hat';
  if (/^crown/.test(asset)) return 'crown';
  if (slot === 'ears' || /^(earring|hook|peg_gold|gold|metal|steel|silver|ring|chain|jewel|necklace)(_|$)/.test(asset)) return 'metal';
  if (/^helmet/.test(asset)) return 'enamel';
  if (asset === 'suit' || asset === 'cloth_coat') return 'coat';
  return 'cloth';
}

// Reuse Three's shadowed, attenuated incident lights (sun, lamps and preview
// lights). The painted ramp stays visible, with a continuous falloff across
// each band. The two highlight widths share one half-vector per light.
const GEAR_LIGHTING = `
#include <lights_toon_pars_fragment>
#undef RE_Direct
#define RE_Direct RE_Direct_Gear
vec3 gearSoft, gearSharp;
void RE_Direct_Gear( const in IncidentLight lamp, const in vec3 p,
    const in vec3 n, const in vec3 eye, const in vec3 clearcoatNormal,
    const in ToonMaterial surface, inout ReflectedLight lit ) {
  float nl = dot(n, lamp.direction);
  vec3 ramp = getGradientIrradiance(n, lamp.direction);
  vec3 roll = vec3(.21 + .91*smoothstep(-.62, 1., nl));
  lit.directDiffuse += mix(ramp,roll,.58) * lamp.color * BRDF_Lambert(surface.diffuseColor);
  vec3 h = lamp.direction + eye;
  float nh = saturate(dot(n,h)*inversesqrt(max(dot(h,h),1e-7)));
  float broad = nh*nh; broad *= broad; broad *= broad; broad *= broad;
  float tight = broad*broad; tight *= tight;
  lit.directSpecular += (gearSoft*broad + gearSharp*tight) * lamp.color * saturate(nl);
}
`;

// Finish the fitted item after dye, glow, rig and cape hooks have been installed.
export function finishGear(mat, slot = '') {
  if (!mat?.isMeshToonMaterial) return mat;
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  const finish = gearSurface(slot);
  const pants = finish === 'pants' || finish === 'breeches';
  const fabric = finish === 'cloth' || finish === 'coat' || finish === 'pants';
  const leather = finish === 'leather' || finish === 'hat' || finish === 'breeches';
  const lenses = finish === 'glass' || finish === 'merged';
  const woven = gfxFlags.ultra && fabric && /^(outfit|pants|cape)(?:\s|$)/i.test(slot);
  const fine = !gfxFlags.phoneMode && !gfxFlags.compact;
  mat.onBeforeCompile = function (s,r) {
    prev.call(this,s,r);
    // Use bind space, so the grain follows the animated garment. When the
    // renderer merges a bird with sunglasses, keep it out of the lens mask.
    const bird = finish === 'merged' && s.vertexShader.includes('attribute float aBird;');
    const tagged = pants || finish === 'coat' || finish === 'hat';
    const tag = tagged ? '_tint' : bird ? 'aBird' : '0.';
    const attribute = tagged && !s.vertexShader.includes('attribute float _tint;') ? 'attribute float _tint;\n' : '';
    s.vertexShader = attribute + 'varying vec4 vGearSurface;\n' + s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vGearSurface = vec4(position, ' + tag + ');');
    // Classify metal before shoe dye, using the fixed vertex colours of
    // buckles, toe caps and fittings. A gold fabric dye stays fabric.
    const hard = finish === 'metal' ? '1.' :
      finish === 'crown' ? 'max(gearBrass, smoothstep(.26,.70,gearPeak))' :
      finish === 'leather' ? 'max(gearBrass, gearSteel)' :
      pants ? 'gearBrass * gearBelt' :
      tagged ? 'gearBrass * (1.0-step(0.,vGearSurface.w))' :
      finish === 'glass' ? '1.' :
      finish === 'merged' ? 'step(.91,vGearSurface.y) * step(.065,vGearSurface.z) * (1.-step(.5,vGearSurface.w))' : '0.';
    const soft = leather ? '.045' : finish === 'pants' ? 'mix(.010,.045,gearBelt)' : finish === 'enamel' ? '.058' : finish === 'hair' ? '.016' : '.010';
    s.fragmentShader = 'varying vec4 vGearSurface;\n' + s.fragmentShader
      .replace('#include <lights_toon_pars_fragment>', GEAR_LIGHTING)
      .replace('#include <lights_toon_fragment>', `
        #include <lights_toon_fragment>
        vec3 gearBase = diffuseColor.rgb;
        ${finish === 'crown' ? '' : `#if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
          gearBase = vColor.rgb;
        #endif`}
        float gearPeak = max(gearBase.r,max(gearBase.g,gearBase.b));
        float gearBrass = smoothstep(.16,.36,gearBase.r) * smoothstep(.041,.12,gearBase.g-gearBase.b);
        // White vertex colours carry the original painted texture.
        float gearSteel = smoothstep(.25,.43,min(gearBase.r,min(gearBase.g,gearBase.b))) * (1.-smoothstep(.69,.93,gearPeak));
        // Match the fitted trousers' dye exclusion for the belt and fittings.
        float gearBelt = ${pants ? 'step(2.5,vGearSurface.w)*step(vGearSurface.w,3.5) * (1.-step(.99,min(gearBase.r,min(gearBase.g,gearBase.b))))' : '0.'};
        float gearHard = ${hard};
        float gearVisible = ${lenses ? '1.' : leather ? '.11+.89*smoothstep(.004,.022,gearPeak)' : 'smoothstep(.008,.028,gearPeak)'};
        vec3 gearGlint = ${lenses ? 'vec3(.72,.87,1.)' : 'mix(vec3(.88,.95,1.),vec3(1.,.76,.36),gearBrass)'};
        gearSoft = mix(vec3(${soft}), gearGlint*.084, gearHard) * gearVisible;
        gearSharp = mix(vec3(${leather ? '.016' : finish === 'enamel' ? '.041' : '0.'}), gearGlint*.30, gearHard) * gearVisible;
      `)
      .replace('#include <opaque_fragment>', `
        vec3 vWeave = vGearSurface.xyz;
        float finishEdge = 1.-saturate(dot(normal,geometryViewDir));
        float gearFresnel = finishEdge * finishEdge * finishEdge;
        ${woven ? `
          vec2 thread = (vWeave.xy + vWeave.z * vec2(.70,-.40)) * 567.0;
          vec2 txAA = fwidth(thread);
          float filterK = 1.0 - smoothstep(.45,2.6,max(txAA.x,txAA.y));
          float warp = sin(thread.x + .27*sin(thread.y*.5));
          float weft = sin(thread.y - .27*sin(thread.x*.5));
          float interlace = warp*weft;
          float yarn = sin(thread.x*.18 + thread.y*.07)*sin(thread.y*.14);
          float yarnAA = 1.0 - smoothstep(.35,1.0,max(txAA.x,txAA.y)*.25);
          outgoingLight *= 1.0 + (.061*interlace*filterK + .026*yarn*yarnAA)*(1.-max(gearHard,gearBelt));
        ` : fabric && fine ? `
          vec2 thread = (vWeave.xy+vWeave.z*vec2(.7,-.4))*370.0;
          float filterK = 1.0-smoothstep(.55,2.7,max(fwidth(thread.x),fwidth(thread.y)));
          outgoingLight *= 1.0+.056*sin(thread.x)*sin(thread.y)*filterK*(1.-max(gearHard,gearBelt));
        ` : leather && fine ? `
          vec2 grain = (vWeave.xy + vec2(.44,-.73)*vWeave.z)*393.;
          vec2 grainWidth = fwidth(grain);
          float grainFade = 1.-smoothstep(.50,2.2,max(grainWidth.x,grainWidth.y));
          float grainValue = sin(grain.x+.87*sin(grain.y))*sin(grain.y*.79+.63*sin(grain.x));
          reflectedLight.directSpecular *= 1.+.29*grainValue*grainFade*(1.-gearHard);
        ` : finish === 'hair' && fine ? `
          float lock = (vWeave.x-vWeave.z*.36+.009*sin(vWeave.y*37.))*364.;
          outgoingLight *= 1.+.077*sin(lock)*(1.-smoothstep(.53,2.4,fwidth(lock)));
        ` : ''}
        outgoingLight *= 1. + gearFresnel * ${fabric ? '.14' : '.095'};
        outgoingLight += reflectedLight.directSpecular;
        #if NUM_HEMI_LIGHTS > 0
          vec3 gearReflection = reflect(-geometryViewDir,normal);
          vec3 gearSky = getHemisphereLightIrradiance(hemisphereLights[0],gearReflection);
          outgoingLight += gearSky * gearGlint * gearVisible * gearHard *
            ${lenses ? '(.042 + .18*gearFresnel)' : '(.066 + .12*gearFresnel)'};
        #endif
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => key+'|gear-'+finish+(woven ? '-woven-v2' : '')+(fine ? '-fine' : '-light')+'-lit1';
  return mat;
}
export function gradient() {
  if (_grad) return _grad;
  _grad = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 235, 235, 235, 255, 255, 255, 255, 255]), 4, 1);
  _grad.minFilter = _grad.magFilter = THREE.NearestFilter; _grad.needsUpdate = true; return _grad;
}
const tintOf = (m) => m?.userData?.tint || '';
const kindOf = (m) => (m?.name || '').split('.')[0];

// colors: { skin, hair, coat, accent, ... } (hex / css / THREE.Color); keys not given keep the baked default
const V6_LIFT = 1.12;   // [V6 quality 2] BANKSY 'both faces darker than V5's clean flat skin': the lit V6 body a touch brighter (V5 toon bands read lighter)
function toonize(src, colors, low, v6 = false) {
  const k = kindOf(src), key = tintOf(src);
  // [V6 AAA v2] velvety collectible body (sheen + subtle bump from detail atlas) + wet glossy anime eyes (clearcoat).
  // v5eyes = V6 face/eye decal material name from the GLB (kindOf splits on '.').
  if (v6 && (k === 'pirate_hi' || k === 'v6face' || k === 'v5eyes')) {
    const isFace = (k === 'v6face' || k === 'v5eyes');
    const m = new THREE.MeshPhysicalMaterial({
      name: src.name,
      color: isFace ? 0xffffff : new THREE.Color(V6_LIFT, V6_LIFT, V6_LIFT),
      map: src.map || null,
      vertexColors: k === 'pirate_hi',
      roughness: isFace ? 0.22 : 0.42,
      metalness: 0,
      envMapIntensity: isFace ? 1.25 : 0.9,
      // subtle micro-relief from the detail/AO atlas (hair grooves, tank ribs) — tiny so skin stays velvet
      bumpMap: (!low && src.map) ? src.map : null,
      bumpScale: isFace ? 0.0 : 0.0035,
      sheen: isFace ? 0.0 : 0.22,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(0xfff3e8),
      clearcoat: isFace ? 0.6 : 0.0,
      clearcoatRoughness: isFace ? 0.12 : 0.0,
      alphaTest: isFace ? 0.5 : 0,
      transparent: false,
      side: isFace ? THREE.FrontSide : THREE.DoubleSide, // [v280] body DoubleSide; eyes front-only
    });
    if (m.map) { m.map.anisotropy = Math.max(m.map.anisotropy || 0, 8); m.map.colorSpace = m.map.colorSpace || THREE.SRGBColorSpace; }
    if (m.bumpMap) { m.bumpMap.anisotropy = Math.max(m.bumpMap.anisotropy || 0, 4); }
    m.userData = { tint: key, decal: isFace ? 'face' : '' };
    return m;
  }
  if (k === 'ink') return new THREE.MeshBasicMaterial({ color: 0x0b0b0c, name: 'ink', side: THREE.FrontSide });
  const decal = k === 'face' || k === 'mouth' || k === 'skull';
  const atlas = k === 'pirate_hi';   // merged High: ONE greyscale detail + AO atlas x COLOR_0 (tint colours), normal atlas
  const m = new THREE.MeshToonMaterial({ name: src.name, color: atlas ? 0xffffff : src.color.clone(), map: src.map || null, gradientMap: gradient(), vertexColors: atlas,
    normalMap: low ? null : src.normalMap || null, transparent: false, alphaTest: decal ? 0.5 : 0 });
  if (src.normalMap && !low) m.normalScale.set(1, 1);
  if (decal && m.map) { m.map = m.map.clone(); m.map.needsUpdate = true; }
  if (key && colors?.[key] != null) m.color.set(colors[key]);
  m.userData = { tint: key, decal: decal ? k : '' };
  return m;
}

// [v106] SkeletonUtils.clone shares geometry between clones, so COLOR_0 writes leaked into every pirate. Give the mesh its own
// geometry wrapper that shares every buffer (positions, skin, uv, index) except a cloned colour attribute: no extra mesh memory.
function ownColorAttr(o) {
  const g = o.geometry, c = g.attributes.color; o.userData.ownColor = true; if (!c) return;
  const n = new THREE.BufferGeometry(); n.setIndex(g.index); for (const k in g.attributes) n.setAttribute(k, k === 'color' ? c.clone() : g.attributes[k]);
  for (const k in g.morphAttributes) n.morphAttributes[k] = g.morphAttributes[k]; n.morphTargetsRelative = g.morphTargetsRelative;
  for (const gr of g.groups) n.addGroup(gr.start, gr.count, gr.materialIndex); n.boundingBox = g.boundingBox; n.boundingSphere = g.boundingSphere; n.drawRange = { ...g.drawRange }; n.userData = g.userData; n.name = g.name;
  o.geometry = n;
}
// [v115] eye colour: patch one face material. The authored iris is light blue (sRGB #88c0f0 + highlight #b0d8f0): blue clearly above red.
// Shade (dark iris -> highlight) is kept from the original red channel; edge pixels blend by how blue they are, so the outlines stay crisp.
function irisPatch(m, uIris, uOn) {
  m.onBeforeCompile = ((prev) => (s, r) => { prev?.(s, r); s.uniforms.uIris = uIris; s.uniforms.uIrisOn = uOn;
    s.fragmentShader = 'uniform vec3 uIris; uniform float uIrisOn;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (lidK7 > 0.5) normal = vFwd7;').replace('#include <map_fragment>', `#include <map_fragment>
      float lidK7 = 0.0;
      if (uIrisOn > 0.5) { vec3 c0 = diffuseColor.rgb; float blu = c0.b - c0.r; float k = smoothstep(0.12, 0.32, blu);
        float hl = clamp((c0.r - 0.24) / 0.19, 0.0, 1.0); vec3 tint = mix(uIris, mix(uIris, vec3(1.0), 0.22), hl);
        diffuseColor.rgb = mix(c0, tint, k); }`); })(m.onBeforeCompile);
  const key = m.customProgramCacheKey?.bind(m); m.customProgramCacheKey = () => (key ? key() : '') + '|iris'; m.needsUpdate = true;
}
// [v138] BANKSY "beard edge": the v5 sculpt's beard / hair is ringed by fixed-colour verts whose baked texture is orange-brown, so every
// beard and hairline read as a shredded orange fringe (worse on Low's big triangles). The fixed verts touching the hair (2 rings) join
// the hair tint, once per shared geometry; the hair colour then runs cleanly to the skin edge.
const _rim = new WeakSet();
// [crew holes] ONE place for the v5 body fixes every render path needs (walking crew / captain / shop figure via PirateGLB, the deck crew
// bake in js/crewV4.js): the hair rim (skin-tinted verts round the hair -> hair, no skin specks / torn hair). Idempotent per geometry.
// [v280 crew holes] V6 bodies carry the spliced V5 head/hair on the SAME atlas mesh (userData.v6=1): skipping hairRim left
// skin/orange fringe through the hair on followers + mannequins (the player often covers it with a hat). Hair rim only
// retints fixed (-1) verts that share a face with hair (head/neck); underwear at the waist is untouched. &crewholes=0 = old skip.
export function prepV5Body(root, lod = 'hi') {
  const skipV6 = typeof location !== 'undefined' && /[?&]crewholes=0(?:&|$)/.test(location.search);
  root.traverse((o) => { if (o.isSkinnedMesh && o.geometry?.attributes?._tint && !(skipV6 && o.userData?.v6)) hairRim(o.geometry, lod === 'lo' ? 5 : 2); });
}
// [crew holes] which v5 body a render path uses (the v128 holes fix: the decimated Low body only where the GPU budget needs it).
// many = a path that draws a dozen+ bodies at once (the deck crew bake): High only on HIGH quality desktops.
export const pirateBodyLod = ({ low = false, many = false, quality = 'high' } = {}) => (low || (many && quality !== 'high') ? 'lo' : 'hi');
function hairRim(g, rings = 2) {
  const T = g.attributes._tint, C = g.attributes.color, P = g.attributes.position, N = g.attributes.normal, I = g.index?.array; if (!T || !C || !P || !I || _rim.has(T)) return; _rim.add(T);
  const iH = TINTS.indexOf('hair'), n = P.count, wid = new Int32Array(n), wm = new Map(); let nw = 0;
  for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 1e4) + ',' + Math.round(P.getY(i) * 1e4) + ',' + Math.round(P.getZ(i) * 1e4); let w = wm.get(k); if (w === undefined) { w = nw++; wm.set(k, w); } wid[i] = w; }
  const tw = new Int8Array(nw).fill(-2); for (let i = 0; i < n; i++) { const t = Math.round(T.getX(i)); if (t === iH || tw[wid[i]] === -2) tw[wid[i]] = t; }
  const hc = [0, 0, 0]; for (let i = 0; i < n; i++) if (Math.round(T.getX(i)) === iH) { hc[0] = C.getX(i); hc[1] = C.getY(i); hc[2] = C.getZ(i); break; }
  const lip = new Uint8Array(nw); if (N) for (let i = 0; i < n; i++) if (Math.abs(P.getX(i)) < 0.08 && N.getZ(i) > 0.6 && P.getY(i) > 0.96) lip[wid[i]] = 1;   // the mouth (front-facing, centre) stays as painted
  const hy = new Uint8Array(nw); for (let i = 0; i < n; i++) if (P.getY(i) > 0.86) hy[wid[i]] = 1;   // Low's wider rim: head / neck only
  for (let ring = 0; ring < rings; ring++) { const add = [];
    for (let f = 0; f < I.length; f += 3) { const a = wid[I[f]], b = wid[I[f + 1]], c = wid[I[f + 2]]; if (tw[a] !== iH && tw[b] !== iH && tw[c] !== iH) continue; for (const v of [a, b, c]) if (tw[v] === -1 && !lip[v] && (ring < 2 || hy[v])) add.push(v); }
    for (const v of add) tw[v] = iH; }
  for (let i = 0; i < n; i++) if (tw[wid[i]] === iH && Math.round(T.getX(i)) === -1) { T.setX(i, iH); C.setXYZ(i, hc[0], hc[1], hc[2]); }
  T.needsUpdate = true; C.needsUpdate = true;
}
const femaleV8HairGeo = new WeakMap(), plaitOnlyGeo = new WeakMap();
export function softenFemaleV8HairNormals(position, normal, tint) {
  if (!position || !normal || !tint || position.count !== normal.count || position.count !== tint.count) return null;
  const groups = new Map();
  for (let i = 0; i < position.count; i++) {
    if (Math.round(tint.getX(i)) !== TINTS.indexOf('hair')) continue;
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map(v => Math.round(v * 20000)).join(',');
    const ids = groups.get(key);
    if (ids) ids.push(i); else groups.set(key, [i]);
  }
  const mean = new THREE.Vector3(), mixed = new THREE.Vector3();
  let result = null;
  for (const ids of groups.values()) {
    if (ids.length < 2) continue;
    const ns = ids.map(i => new THREE.Vector3().fromBufferAttribute(normal, i).normalize());
    let agree = 1;
    for (let a = 0; a < ns.length; a++) for (let b = a + 1; b < ns.length; b++) agree = Math.min(agree, ns[a].dot(ns[b]));
    // Leave deep seams, opposing faces and essentially continuous ones alone.
    if (agree < .743 || agree > .9986) continue;
    mean.set(0, 0, 0);
    for (const n of ns) mean.add(n);
    if (mean.lengthSq() < 1e-4) continue;
    mean.normalize();
    result ||= normal.clone();
    for (let j = 0; j < ns.length; j++) {
      mixed.copy(ns[j]).lerp(mean, .64).normalize();
      result.setXYZ(ids[j], mixed.x, mixed.y, mixed.z);
    }
  }
  return result;
}
const v8HairRefine = typeof location === 'undefined' || new URLSearchParams(location.search).get('pirateHair') !== '0';
// Low keeps its V7 shading and textures. Opt-in while physical iPhones are untested.
const lowPlaitPreview = typeof location !== 'undefined' && new URLSearchParams(location.search).get('pirateHairLow') === '1';
const v8PlaitFlow = typeof location === 'undefined' || new URLSearchParams(location.search).get('pirateHairFlow') !== '0';
// The female GLB stores hair, skin and even the braid tie in one mesh.
// Grow from the tip through welded UV seams, stopping below the junction
// with the neck. This includes inner faces and the tie regardless of tint.
// The byte attribute is shared by fitting, skin weights and the swing shader.
export function femaleV8PlaitMask(src) {
  const P = src.getAttribute('position'), T = src.getAttribute('_tint'), I = src.getIndex();
  if (!P || !T || !I || ![27268,8346].includes(P.count) || P.count !== T.count) return null;
  const n = P.count, ids = new Map(), rep = new Int32Array(n).fill(-1);
  const parent = new Int32Array(n);
  const root = i => {
    while (i !== parent[i]) i = parent[i] = parent[parent[i]];
    return i;
  };
  const join = (a,b) => { if (a >= 0 && b >= 0) parent[root(a)] = root(b); };
  let tip = -1;
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    if (y < .28 || y > .78 || Math.abs(x) > .10 || z >= -.075) continue;
    const key = Math.round(x*20000)+','+Math.round(y*20000)+','+Math.round(z*20000);
    if (!ids.has(key)) { ids.set(key, i); parent[i] = i; }
    rep[i] = ids.get(key);
    if (Math.round(T.getX(i)) === TINTS.indexOf('hair') && (tip < 0 || y < P.getY(tip))) tip = i;
  }
  if (tip < 0) return null;
  for (let i = 0; i < I.count; i += 3) {
    const a = rep[I.getX(i)], b = rep[I.getX(i+1)], c = rep[I.getX(i+2)];
    join(a,b); join(b,c); join(c,a);
  }
  const plait = root(rep[tip]), weights = new Uint8Array(n), smooth = THREE.MathUtils.smoothstep;
  for (let i = 0; i < n; i++) {
    const y = P.getY(i);
    if (y < .74) {
      if (rep[i] >= 0 && root(rep[i]) === plait) weights[i] = 255;
      continue;
    }
    // Blend into the sculpted hair over the nape and taper to zero at
    // the shoulder line, fixing the seam where the plait joins the head.
    if (y >= 1.06 || P.getZ(i) >= -.073) continue;
    const side = 1 - smooth(Math.abs(P.getX(i)), .067, .18);
    const back = 1 - smooth(P.getZ(i), -.116, -.073);
    const nape = side * back * (1 - smooth(y, .845, 1.06));
    const strand = rep[i] >= 0 && root(rep[i]) === plait ? 1 : 0;
    weights[i] = Math.round(255 * THREE.MathUtils.lerp(strand, nape, smooth(y, .74, .78)));
  }
  return new THREE.BufferAttribute(weights, 1, true);
}
export function stepFemaleV8Plait(flow, dt, clip, footState, dressed, cape = null) {
  const cap=Math.max(0,Math.min(.05,Number.isFinite(dt)?dt:0));
  const wet=/^(swim|tread|climb|hop|canoe)$/.test(footState||'');
  // Small inertia instead of snapped on/off at walk and run transitions.
  const demand=wet?0:clip==='run'?1:clip==='walk'?.56:0;
  flow.energy += (demand-flow.energy)*(1-Math.exp(-cap*7));
  flow.phase = (flow.phase+cap*(3.5+7*flow.energy))%(Math.PI*2);
  const swing=(.003+.031*flow.energy)*(dressed?.72:1);
  // Share the animated cape's actual lift and collar height. The tail stays
  // seated on the same folds from dry land through swimming and back.
  flow.offset.value.set(Math.sin(flow.phase)*swing, .010+(.003+.022*flow.energy)*(.5+.5*Math.cos(flow.phase*2)),
    cape?.uLyT?.value || 0, cape?.uLyB?.value?.y || 0);
}
const refinedFemaleHairGeo=new WeakMap(),refinedPlaitOnlyGeo=new WeakMap();
function femaleV8HairGeometry(src, motionOnly = false, refine = false) {
  const cache = refine ? (motionOnly?refinedPlaitOnlyGeo:refinedFemaleHairGeo) : (motionOnly ? plaitOnlyGeo : femaleV8HairGeo);
  if (cache.has(src)) return cache.get(src);
  const { position, normal, _tint } = src.attributes;
  const softened = motionOnly ? null : softenFemaleV8HairNormals(position, normal, _tint);
  const plait = femaleV8PlaitMask(src);
  // Verify original authored cover before modifying bind positions.
  const cover = refine ? femaleHairCover(src) : null;
  const refit = plait && cover ? refineFemalePlait(position, softened || normal, plait, cover) : null;
  if (!softened && !plait) { cache.set(src, src); return src; }
  const geometry = new THREE.BufferGeometry();
  geometry.name = src.name;
  geometry.setIndex(src.index);
  for (const [name, attr] of Object.entries(src.attributes)) geometry.setAttribute(name, name === 'position' && refit ? refit.position : name === 'normal' && (refit || softened) ? refit?.normal || softened : attr);
  if (plait) geometry.setAttribute('_v8Plait', plait);
  if (refit) { geometry.setAttribute('_hairCover',cover); geometry.setAttribute('_plaitRelief',refit.relief); }
  geometry.morphAttributes = src.morphAttributes;
  geometry.morphTargetsRelative = src.morphTargetsRelative;
  geometry.boundingBox = src.boundingBox; geometry.boundingSphere = src.boundingSphere;
  geometry.groups = src.groups; geometry.drawRange = src.drawRange;
  geometry.userData = { ...src.userData };
  cache.set(src, geometry);
  return geometry;
}

// Shared with intentionally static compact crew/mannequin bakes. Returns the
// actual V9 profile without mutating the caller's source mesh or skeleton.
export function compactV9BodyProfile(mesh,female=false) {
  if(!mesh?.isSkinnedMesh||!mesh.userData?.v7)return null;
  if(!female)return mesh.userData.sourceLocked?maleV8Geometry(mesh):null;
  const g=femaleV8HairGeometry(mesh.geometry,true,true),cover=g.getAttribute('_hairCover')||femaleHairCover(g);
  if(!cover)return null;
  g.setAttribute('_hairCover',cover);
  return femaleUltraGeometry(g);
}

// GLTF source objects already live in the loader cache. A cloned rig starts
// in the same authored pose, so measure that bare body once per asset/look,
// not once per hull captain and crew wardrobe. No animated bounds use this.
const standingBoundsByBody = new WeakMap();
export class PirateGLB {
  // opts: { female, lod: 'hi'|'lo', colors }
  static async create(opts = {}) { const p = new PirateGLB(opts); await p.ready; return p; }
  constructor({ female = false, lod = 'hi', colors = null, v4 = false, body = null, bodyURL = null, maleClipURL = null, v8Display = false, lowPlaitLocal = false } = {}) {
    this._lowPlaitLocal = lowPlaitLocal;
    this.female = female; this.lod = lod; this.maleClipURL = maleClipURL; this.root = new THREE.Group(); this.root.name = 'pirateGLB';
    this.decals = []; this.tinted = []; this.action = null; this.clip = null;
    // body: 'v5' | 'v6' | null (null = __PIRATE_BODY_V5 ? v5 : live PIRATE_GLB). bodyURL is only used for the lightweight V7 ship-crew derivative; normal player selection is unchanged.
    const useV5 = body === 'v5' || (!body && !v4 && !!globalThis.__PIRATE_BODY_V5);
    const crewURL='assets/pirates/pirate_'+(female?'female':'male')+'_v7_crew.glb';
    const approvedCrew=bodyURL===crewURL&&lod==='lo';
    this._look = pirateLookRevision({ lod, phone: PHONE_TEX, body, v8Display, ultra:gfxFlags.ultra&&!gfxFlags.phoneMode,pcHigh:gfxFlags.nativeTex&&!gfxFlags.phoneMode,compact:gfxFlags.compact||gfxFlags.phoneMode,compactV9:true, alternate: !!(v4 || useV5 || bodyURL&&!approvedCrew),
      query: typeof location !== 'undefined' ? location.search : '' });
    this._explicitV9=body==='v9'&&this._look===9;
    this._compactV9=this._look===9&&(lod==='lo'||PHONE_TEX||gfxFlags.phoneMode||gfxFlags.compact||approvedCrew);
    this._approvedCrewV9=approvedCrew;
    this._url = bodyURL || (v4 ? PIRATE_GLB_V4 : useV5 ? PIRATE_GLB_V5 : PIRATE_GLB)[female ? 'female' : 'male'][lod];   // [V6] tools/gear_viewer.html?body=v5: V5 vs V6 review shots
    this.ready = loadPirateGLB(this._url).then((g) => this._init(g, colors));
  }
  async _init(gltf, colors) {
    this._standingBody = gltf.scene;
    const scene = SkeletonUtils.clone(gltf.scene); const low = this.lod === 'lo';
    this.v7 = false; scene.traverse(o => { if (o.userData?.v7) this.v7 = true; });
    this.v8 = this.v7 && this._look >= 8;
    const wantV9=this.v7&&this._look===9;
    this.v9=false;
    this._v7Tint = { v7Skin: { value: new THREE.Color() }, v7Hair: { value: new THREE.Color() }, v7Iris: { value: new THREE.Color() }, v7On: { value: new THREE.Vector3() } };
    if (this.v7) { const F = V7_FACE[this.female ? 'female' : 'male']; Object.assign(this._v7Tint, { v7EyeL: { value: new THREE.Vector3(...F.eyeL) }, v7EyeR: { value: new THREE.Vector3(...F.eyeR) }, v7Mouth: { value: new THREE.Vector3(...F.mouth) },
      v7Lid: { value: new THREE.Color(F.lid) }, v7FaceS: { value: new THREE.Vector4(F.eyeS[0], F.eyeS[1], F.mouthW, 0) }, v7Face: { value: new THREE.Vector2() }, v7FaceM: { value: v7FaceMask(this.female) } });
      this._face = { blinkIn: 1.5 + Math.random() * 3, blinkT: -1, talk: 0, ph: Math.random() * 9 }; }
    this.v6 = false; scene.traverse((o) => { if (o.userData?.v6) this.v6 = true; });   // [V6] (no hair rim, glossy material)
    scene.traverse((o) => {
      if (!o.isMesh) return;
      if (this.v7 && o.userData.v7) {
        if (wantV9 && !this.female && o.isSkinnedMesh && o.userData.sourceLocked && (this._url === PIRATE_GLB.male[this.lod] || this._approvedCrewV9)) {
          const profile=maleV8Geometry(o);
          if(profile) {
            this._maleProfile=profile;this._v9Body=profile.bare.position;
            o.geometry=profile.view;o.userData.v8Shoulder=true;
            if(!this._compactV9)this._maleMotion=maleMotion(o.skeleton.bones.find(b=>b.name==='root'));
          }
        }
        const lowPlait = low && this._lowPlaitLocal && lowPlaitPreview && v8PlaitFlow && this._url === PIRATE_GLB.female.lo;
        if (this.female && (v8HairRefine||wantV9) && o.isSkinnedMesh && (this._url === PIRATE_GLB.female[this.lod] || this._approvedCrewV9)) {
          o.geometry = femaleV8HairGeometry(o.geometry, low || !this.v8, wantV9);
          if(wantV9&&o.geometry.hasAttribute('_plaitRelief'))this._plaitRefit=true;
          if (!this._compactV9 && ((this.v8 && !low) || lowPlait) && (v8PlaitFlow||wantV9) && o.geometry.hasAttribute('_v8Plait')) this._plaitFlow ||= { phase: 0, energy: 0, offset: { value: new THREE.Vector4(0,.0115,0,0) } };
        }
        if (this.female && o.isSkinnedMesh &&
            (this._url === PIRATE_GLB.female[this.lod] || this._url === 'assets/pirates/pirate_female_v7_crew.glb')) {
          const cover = o.geometry.getAttribute('_hairCover') || femaleHairCover(o.geometry);
          if (cover) {
            o.geometry.setAttribute('_hairCover', cover);
            this._solidHair = true;
          }
        }
        if (wantV9 && this.female &&
            o.isSkinnedMesh && this._solidHair && (this._url===PIRATE_GLB.female[this.lod]||this._approvedCrewV9) && (this._compactV9||this._plaitFlow)) {
          const finished=femaleUltraGeometry(o.geometry);
          if(finished){
            this._femaleProfile=finished;this._v9Body=finished.bare.position;
            o.geometry=finished.view;o.userData.v8Shoulder=true;
            const bones=o.skeleton.bones;
            if(!this._compactV9){
              this._braidMotion=maleMotion(bones.find(b=>b.name==='root'));
              this._braidMotion.thigh=bones.find(b=>b.name.replace(/[^a-z]/gi,'')==='thighL');
              this._braidMotion.sway=0;
            }
          }
        }
        if(this._maleMotion || this._braidMotion)this._performance ||= createPerformance();
        o.material = v7Material(o.material, this, low, o.userData.v7tint);
        return;
      }
      o.material = Array.isArray(o.material) ? o.material.map((m) => toonize(m, colors, low, this.v6)) : toonize(o.material, colors, low, this.v6);
      for (const m of [o.material].flat()) { if (m.userData?.decal) this.decals.push(m); else if (m.userData?.tint) this.tinted.push(m); }
    });
    this.atlasMeshes = []; scene.traverse((o) => { if (o.isSkinnedMesh && o.geometry.attributes._tint) this.atlasMeshes.push(o); });
    this.v5 = this.v7; this.warp = null; scene.traverse((o) => { if (/^v5_/.test(o.name)) this.v5 = true; });
    if (this.v5) for (const o of this.atlasMeshes) { o.userData.v5 = true; try { this.warp ||= JSON.parse(o.userData.v5warp || 'null'); } catch {} } // [v121]
    if (this.v5 && this.warp) for (const o of this.atlasMeshes) o.userData.warp = this.warp;
    // The plait belongs to the body. A fresh pirate can run before any
    // gear is equipped. Resolve this after both modules have initialized.
    if (this.female && this.atlasMeshes.some(o=>o.geometry.hasAttribute('_v8Plait'))) {
      const { initializeFemaleHair } = await import('./pirateItems.js');
      initializeFemaleHair(this);
    }
    // [v138] the eye decal stays front-only: drawn both sides it showed through the hair as blue specks on the back of Low heads
    if (this.v5 && !this.v7) prepV5Body(scene, this.lod);   // [v138] (shared with the crew bake: js/crewV4.js)
    if (low && !this.v7) this._mergeLow(scene);
    // [v123] v5 bodies are an AI sculpt with some faces wound inward: draw both sides (front-only showed HOLLOW pirates / crew followers)
    if (this.v5) scene.traverse((o) => { if (o.isMesh && !/ink/i.test(o.name) && !/face_eyes/i.test(o.name)) for (const m of [o.material].flat()) if (m && m.name !== 'ink') { m.side = THREE.DoubleSide; m.needsUpdate = true; } });
    // [v115] iris tint: the face decal's light-blue iris (both tones) is re-coloured in the shader, sclera / pupil / lids / glints untouched
    this._iris = { value: new THREE.Color(1, 1, 1) }; this._irisOn = { value: 0 };
    scene.traverse((o) => { if (!o.isMesh || !/face/i.test(o.name)) return; for (const m of [o.material].flat()) if (m?.map) irisPatch(m, this._iris, this._irisOn); });
    if (colors) this.setColors(colors);
    this.scene = scene; this.root.add(scene);
    scene.traverse((o) => { if (o.isBone) o.userData.swRest = o.quaternion.clone(); });   // [Raul] bind pose for the procedural swim poses (js/onfoot/swimPose.js)
    const animations = this.v7 && this.female ? sharedBodyClips(gltf, await loadPirateGLB(this.maleClipURL || PIRATE_GLB.male[this.lod])) : gltf.animations;
    this.mixer = new THREE.AnimationMixer(scene); this.clips = Object.fromEntries(animations.map((a) => [a.name, this.v7 && (a.name === 'walk' || a.name === 'run') ? locomotionClip(a) : a]));
    if(this._performance&&wantV9){
      this.motionV9=this.motionV8=createV9Motion(this);
      this.v9=!!this.motionV9;
    }
    // Compact uses the actual V9 shoulder/body profile and fitted clothes,
    // without a second animation layer, normal map, or higher triangle count.
    if(wantV9&&this._compactV9)this.v9=!!this._v9Body;
    if(wantV9&&!(this._compactV9?v9VisualReady(this):v9Ready(this))){
      if(this._explicitV9)throw Error('V9 character geometry unavailable');
      this._look=8;this.v9=false;
    }
    this.characterDetail=this.v9?(this._compactV9?'compact':'full'):'legacy';
    this.root.userData.characterDetail=this.characterDetail;
    this.characterVersion=this._look;
    this.characterName='V'+this._look+' '+(this.female?'Female':'Male');
    this.root.userData.characterVersion=this.characterVersion;
    this.root.userData.characterName=this.characterName;
    this.play('idle');
    return this;
  }
  copyStandingBounds(target) {
    let variants=standingBoundsByBody.get(this._standingBody);
    if (!variants) standingBoundsByBody.set(this._standingBody, variants=new Map());
    // High V8 can change the braid geometry. Legacy/alternate URL fallbacks
    // use their own actual glTF source and never borrow another body's height.
    const key=this.lod+':'+this._look+':'+this._url;
    let box=variants.get(key);
    if (!box) {
      box=new THREE.Box3().setFromObject(this.root);
      variants.set(key,box);
    }
    return target.copy(box);
  }
  // Low (exported from Blender already merged): 'pirate_lo_body' = ONE smooth-skinned mesh (T-pose bind), ONE atlas with baked AO + soft light in
  // the albedo, COLOR_0 = tint colour, '_tint' = tint key index (TINTS) -> unlit material, retint = rewrite COLOR_0.
  _mergeLow(scene) {
    scene.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const at = o.material.alphaTest || 0; o.material = this.v5 && o.geometry.attributes._tint ? Object.assign(new THREE.MeshLambertMaterial({ map: o.material.map || null, vertexColors: true, name: 'pirate_lo', side: THREE.DoubleSide }), { color: new THREE.Color(...(this.v6 ? [1.08, 1.08, 1.08] : [1.22, 1.22, 1.22])) }) /* [v128] v5 Low has no baked light in its atlas: lit (Lambert, cheap) so arms / skin aren't flat pale patches */ : new THREE.MeshBasicMaterial({ map: o.material.map || null, vertexColors: !!o.geometry.attributes.color, name: 'pirate_lo', alphaTest: at, side: THREE.DoubleSide }); /* [V6] the V6 eyes decal has no COLOR_0: vertexColors on it drew the Low eyes black */ /* [remote-crew-solid] BANKSY 7:14 PM: the Low body drawn front-only = hollow crew (same as v123) */ o.frustumCulled = false; if (o.geometry.attributes._tint) this.lowMesh = o; // [v121] v5: + eyes / tattoo meshes (tattoo keeps its alpha cut-out)
    });
  }
  // retint by ship skin / creator colours: { coat, accent, skin, hair, ... }
  setColors(colors) {
    for (const m of this.tinted) if (colors[m.userData.tint] != null) m.color.set(colors[m.userData.tint]);
    const col = new THREE.Color();
    if (this.v7) { for (const [key, axis] of [['skin', 'x'], ['hair', 'y']]) { if (colors[key] != null) { this._v7Tint[key === 'skin' ? 'v7Skin' : 'v7Hair'].value.set(colors[key]); this._v7Tint.v7On.value[axis] = 1; } } return; }
    for (const o of this.atlasMeshes || []) {   // merged meshes (High + Low): retint = rewrite COLOR_0 per tint key
      if (!o.userData.ownColor) ownColorAttr(o); // [v106] per-instance COLOR_0: recolouring one pirate never recolours its clones (crew followers, mixed crews)
      const g = o.geometry, t = g.attributes._tint, c = g.attributes.color; if (!t || !c) continue;
      for (let i = 0; i < t.count; i++) { const k = TINTS[Math.round(t.getX(i))]; if (k && colors[k] != null) { col.set(colors[k]); c.setXYZ(i, col.r, col.g, col.b); } }
      c.needsUpdate = true;
    }
  }
  play(name, { fade = 0.2, timeScale = 1 } = {}) {
    const clip = this.clips?.[name]; if (!clip || this.clip === name) return;
    const a = this.mixer.clipAction(clip); a.reset().setEffectiveTimeScale(timeScale).play();
    if(this.motionV8 && this.action && /^(walk|run)$/.test(name) && /^(walk|run)$/.test(this.clip)) a.time=this.action.time/this.action.getClip().duration*clip.duration;
    if (this.action) this.action.crossFadeTo(a, fade, false);
    this.action = a; this.clip = name;
  }
  setIris(hex) { if (this.v7) { this._v7Tint.v7On.value.z = hex ? 1 : 0; if (hex) this._v7Tint.v7Iris.value.set(hex); return; } if (!this._iris) return; if (hex) { this._iris.value.set(hex); this._irisOn.value = 1; } else this._irisOn.value = 0; } // [v115] null = the drawn blue
  setMouthPose(shape) { cueMouth(this._performance,shape); }
  setExpression(name, seconds = (name==='hurt'?.58:name==='shout'?.88:Infinity)) {
    cueFace(this._performance,name,seconds);
    const uv = EXPR_UV[name] || EXPR_UV.neutral;
    for (const m of this.decals) if (m.userData.decal !== 'skull' && m.map) { m.map.offset.set(uv[0], uv[1]); m.map.updateMatrix(); }
  }
  // [Raul emotes] shared post-mixer pose hook: procedural layers (js/onfoot/swimPose.js order 0, js/onfoot/emotePose.js order 1) run in
  // order after the clip, each blending its own bones; battle.js still wraps update() so its arm aim lands last
  addPost(key, fn, order = 0) { const L = this.posts || (this.posts = []); if (L.some((x) => x.key === key)) return; L.push({ key, fn, order }); L.sort((a, b) => a.order - b.order); }
  // [v364] V7 face: talk(seconds) = the mouth moves (emote voice lines); blinks run on their own every 2-6 s
  talk(sec = 2.5) { if (this._face) this._face.talk = Math.max(this._face.talk, sec); }
  _faceTick(dt) { const f = this._face, u = this._v7Tint?.v7Face?.value; if (!f || !u) return; dt = Math.min(dt, 0.1);
    f.blinkIn -= dt; if (f.blinkIn <= 0 && f.blinkT < 0) { f.blinkT = 0; f.blinkIn = 2 + Math.random() * 4 - (Math.random() < 0.15 ? 1.7 : 0); }
    let b = 0; if (f.blinkT >= 0) { f.blinkT += dt; const k = f.blinkT / 0.16; b = k < 0.45 ? k / 0.45 : k < 0.6 ? 1 : Math.max(0, 1 - (k - 0.6) / 0.4); if (k >= 1) f.blinkT = -1; }
    let m = 0; if (f.talk > 0) { f.talk -= dt; f.ph += dt; const t = f.ph; m = Math.max(0, 0.55 + 0.45 * Math.sin(t * 17.0) * Math.sin(t * 5.3 + 1.0)) * Math.min(1, f.talk * 4); }
    const faceCovered=!!this.items?.face||this.items?.head?.id==='mask_luchador';
    const chat = faceCovered||this.items?.teeth ? null : this.voiceFace;
    if(this._performance) {
      stepPerformance(this._performance,dt,f.talk,this.clip,{faceCovered,mouthCovered:!!this.items?.teeth,chat});
      m=this._performance.mouth.value.x;
    } else if(chat||f.voiceM) {
      const target=chat?.open||0;
      f.voiceM=faceCovered||this.items?.teeth?0:(f.voiceM||0)+(target-(f.voiceM||0))*(1-Math.exp(-dt*(target>0?26:35)));
      if(f.voiceM<.001)f.voiceM=0;
      m=Math.max(m,f.voiceM);
    }
    u.set(b, m); }
  update(dt) { // [Emerly perf-v304] distance LOD on the mixer (posts still run when near / mid so swim + zipline grips stay live)
    if (this._face) this._faceTick(dt);
    const step = OPT_ON ? animStep(this, dt) : dt;
    // Keep the last sampled pose on distance-LOD skips. Restore pristine
    // constant tracks before Three evaluates, then layer land, swim and gear.
    const poseFrame = step > 0 || this._zip?.w > 0 || this._sw?.w > 0 || this.root?.userData?.emote;
    if (poseFrame) {this.motionV8?.restore();this.footMotion?.restore();}
    if (step > 0) { this.mixer?.update(step); for (const k in this.items || {}) this.items[k]?.mixer?.update(step); }
    else if (this._zip?.w > 0 || this._sw?.w > 0) { /* keep procedural grips / swim when layered even if mixer skipped */ }
    if (poseFrame) {this.motionV8?.capture();this.footMotion?.apply();}
    if (this.posts && poseFrame) for (const x of this.posts) x.fn.call(this, dt);
    const bodyMotion=this.motionV8?.bouncing?'action':this.clip;
    if (this._maleMotion && step>0) stepMaleMotion(this._maleMotion,step,bodyMotion,this.footState,!!this.items?.head,!!this.items?.face||this.items?.head?.id==='mask_luchador');
    if (this._braidMotion && step>0) stepFemaleMotion(this._braidMotion,this._plaitFlow,step,bodyMotion,this.footState,
      !!(this.items?.outfit || this.items?.cape), this.items?.cape?.obj?.userData?.layer?.U);
    else if (this._plaitFlow && !this._braidMotion) stepFemaleV8Plait(this._plaitFlow, dt, this.clip, this.footState,
      !!(this.items?.outfit || this.items?.cape), this.items?.cape?.obj?.userData?.layer?.U);
  }   // items: js/pirateItems.js (parrot idle)
  stats() { let tris = 0, calls = 0; this.root.traverse((o) => { if (!o.isMesh) return; const g = o.geometry; const t = (g.index ? g.index.count : g.attributes.position.count) / 3; tris += t; calls += Array.isArray(o.material) ? g.groups.length || o.material.length : 1; }); return { tris: Math.round(tris), calls }; }
}
