import { seatBridgeTies } from './walkField.js';
// [Raul] PUMPFUN PIRATES island: the Blender town kit (tools/island/town_kit_blender.py -> assets/island/town_kit*.glb).
// Hero assets: 6 colonial house variants + the Squad Hall, harbor pier stem / T-head modules, barrels, crates, sacks,
// lamps, torches, chests, bollards. One shared trim sheet (albedo, A = emissive mask; normal map on High), contact AO baked
// into vertex colours. Placements from the street / pier builders are MERGED into one mesh per group, so the whole kit
// costs one draw call (+ shadow) wherever it is used. Low: LOD1 meshes, 1024 albedo, no normal map.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { softRamp } from './look.js';

function decodeGeometry(src, m, town = false) {
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv', 'color']) { const a = src.attributes[k]; if (!a) continue;
    // Town tint and baked AO are immutable normalized RGB8 in the GLBs.
    // Keep that exact format. Nature still needs editable float colours.
    if (town && k === 'color' && a.normalized && a.array instanceof Uint8Array) {
      const rgb = new THREE.BufferAttribute(new Uint8Array(a.count * 3), 3, true);
      for (let i = 0; i < a.count; i++) rgb.setXYZ(i, a.getX(i), a.getY(i), a.getZ(i));
      g.setAttribute(k, rgb);
      continue;
    }
    // Nature's surface tag still reads alpha from src; the render color is RGB.
    const n = k === 'color' && a.itemSize === 4 ? 3 : a.itemSize, out = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) { out[i * n] = a.getX(i); if (n > 1) out[i * n + 1] = a.getY(i); if (n > 2) out[i * n + 2] = a.getZ(i); if (n > 3) out[i * n + 3] = a.getW(i); }
    g.setAttribute(k, new THREE.BufferAttribute(out, k === 'color' ? Math.min(n, 4) : n)); }
  if (src.index) {
    // Match Three.setIndex(Array)'s fixed primitive-restart cutoff without the
    // intermediate JS number array. The new attribute still owns its copy.
    const a = src.index.array;
    let i = a.length - 1;
    while (i >= 0 && !(a[i] >= 65535)) i--;
    g.setIndex(new (i >= 0 ? THREE.Uint32BufferAttribute : THREE.Uint16BufferAttribute)(a, 1));
  }
  g.applyMatrix4(m); return g;
}
// KTX2 (Basis) textures: transcoded to the GPU's compressed format (BC / ETC / ASTC); falls back to the webp twin files
let _ktx = null;
// [perf2] ONE KTX2 loader (one basis worker pool + one transcoder compile) for the town kits AND the material library (was two pools of 4 workers); phones use 2 workers
export function sharedKTX2(renderer) { if (!_ktx) { _ktx = new KTX2Loader().setTranscoderPath(new URL('../../vendor/three-0.165.0/examples/jsm/libs/basis/', import.meta.url).href) /* [security M4] self-hosted */;
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || matchMedia('(pointer: coarse)').matches) _ktx.setWorkerLimit(2); _ktx.detectSupport(renderer); } return _ktx; }
function gltfLoader(renderer) { const l = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  if (renderer) l.setKTX2Loader(sharedKTX2(renderer));
  return l; }
async function loadKit(name, low, renderer) {
  const base = `assets/island/${name}${low ? '_low' : ''}`;
  try { if (!renderer) throw 0; const gl = await gltfLoader(renderer).loadAsync(base + '.glb'); gl.userData.ktx2 = true; gl.userData.url = base + '.glb'; return gl; }
  catch (e) { if (e) console.warn('kit ktx2 failed, webp fallback', e); const gl = await gltfLoader(null).loadAsync(base + '.webp.glb'); gl.userData.url = base + '.webp.glb'; return gl; }
}
// GPU bytes of a texture (compressed mip chain when KTX2, else RGBA8 + mips)
export function texBytes(t) { if (!t) return 0; if (t.isCompressedTexture && t.mipmaps && t.mipmaps.length) return t.mipmaps.reduce((s, m) => s + (m.data ? m.data.byteLength : 0), 0);
  const im = t.image || {}; return Math.round((im.width || 0) * (im.height || 0) * 4 * 1.33); }
let _kit = null;
// [v330 perf] one in-flight load per kit: js/dock/index.js starts the downloads before the island module is even imported, and
// js/dock/world.js awaits the same promise (no second copy). A failed load is forgotten so a later call can retry.
let _kitP = null, _natP = null;
export function loadTownKit(low, renderer = null) {
  if (_kit) return Promise.resolve(_kit);
  if (!_kitP) { _kitP = loadTownKit0(low, renderer); _kitP.catch(() => { _kitP = null; }); }
  return _kitP;
}
export function loadNatureKit(low, renderer = null) {
  if (_nat) return Promise.resolve(_nat);
  if (!_natP) { _natP = loadNatureKit0(low, renderer); _natP.catch(() => { _natP = null; }); }
  return _natP;
}
export function installTownTrimShader(mat,low) {
  mat.onBeforeCompile = (s) => { // A channel of the trim albedo = emissive mask (lit windows, lantern glass)
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      #ifdef USE_MAP
      { float em = 1.0 - texture2D(map, vMapUv).a; totalEmissiveRadiance += diffuseColor.rgb * em * 1.35; }
      #endif`).replace('#include <map_fragment>', low ? `#include <map_fragment>
      #ifdef USE_MAP
      // The authored amber trim tile uses alpha=0 as an emissive mask, not transparency.
      // Some compact atlas encoders clear RGB where alpha is zero. Restore the original
      // linear amber only where that specific tile has lost its colour; keep other trim.
      if (vMapUv.x > .895 && vMapUv.x < .918 && vMapUv.y > .910 && vMapUv.y < .948 &&
          diffuseColor.a < .08 && max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b) < .02) {
        diffuseColor.rgb = vec3(1., .64448, .14703);
      }
      #endif
      diffuseColor.a = opacity;` : '#include <map_fragment>\ndiffuseColor.a = opacity;');
  };
  mat.customProgramCacheKey = () => 'townkit_' + (low ? 'l_ambertrim1' : 'h');
}
async function loadTownKit0(low, renderer = null) {
  if (_kit) return _kit;
  const gl = await loadKit('town_kit', low, renderer), url = gl.userData.url; gl.scene.updateMatrixWorld(true);
  const geos = {}, geos1 = {}; let map = null, normalMap = null;
  gl.scene.traverse(o => { if (!o.isMesh) return; const nm = o.name.replace(/_LOD[01]$/, ''), lod = /_LOD1$/.test(o.name) ? 1 : 0;
    const decode=()=>{
      const g=decodeGeometry(o.geometry,o.matrixWorld,true);
      return nm==='bridgePlank' ? seatBridgeTies(g) : g;
    };
    const primary = lod === (low ? 1 : 0) ? decode() : null;
    if (primary) geos[nm] = primary;
    // On Low both selectors use the same read-only LOD1 template.
    if (lod === 1) geos1[nm] = geos1[nm] || primary || decode();
    map = map || o.material.map; normalMap = normalMap || o.material.normalMap; });
  if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = low ? 4 : 8; } // [v330 perf] phones 2 -> 4: crisper trim at grazing angles (~free)
  const mat = new THREE.MeshToonMaterial({ map, normalMap: low ? null : normalMap, vertexColors: true, gradientMap: softRamp() });
  if (mat.normalMap) mat.normalScale.set(1, 1);
  installTownTrimShader(mat,low);
  const bytes = texBytes(map) + (mat.normalMap ? texBytes(normalMap) : 0);
  return (_kit = { geos, geos1, mat, low, url, ktx2: !!gl.userData.ktx2, texBytes: Math.round(bytes), names: Object.keys(geos) });
}
// placements: [[name, Matrix4], ...] -> one merged mesh (one draw call)
export function kitMesh(kit, list, name = 'townkit', lod1 = false) {
  // All town templates share the flat attribute layout from decodeGeometry.
  // Allocate the final buffers once. In a busy harbor, retaining a transformed
  // clone per placement plus a JS array of indices doubled the peak footprint.
  const templates = lod1 ? kit.geos1 : kit.geos;
  let first, vertices = 0, indices = 0;
  for (const [nm] of list) {
    const src = templates[nm]; if (!src) continue;
    first ||= src;
    vertices += src.attributes.position.count;
    indices += src.index?.count || 0;
  }
  if (!first) return null;
  const g = new THREE.BufferGeometry(), keys = Object.keys(first.attributes);
  for (const key of keys) {
    const { array, itemSize, normalized } = first.attributes[key];
    g.setAttribute(key, new THREE.BufferAttribute(new array.constructor(vertices * itemSize), itemSize, normalized));
  }
  const Index = vertices > 65535 ? Uint32Array : Uint16Array;
  const index = new Index(indices), normal = new THREE.Matrix3();
  let vertex = 0, cursor = 0;
  for (const [nm, matrix] of list) {
    const src = templates[nm]; if (!src) continue;
    for (const key of keys) {
      const { array, itemSize } = g.attributes[key], start = vertex * itemSize;
      const data = src.attributes[key].array;
      array.set(data, start);
      if (key === 'position' || key === 'normal') {
        const view = new THREE.BufferAttribute(array.subarray(start, start + data.length), itemSize);
        if (key === 'position') view.applyMatrix4(matrix);
        else view.applyNormalMatrix(normal.getNormalMatrix(matrix));
      }
    }
    if (src.index) {
      const ids = src.index.array;
      for (let i = 0; i < ids.length; i++) index[cursor++] = vertex + ids[i];
    }
    vertex += src.attributes.position.count;
  }
  if (indices) g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, kit.mat); mesh.name = name; mesh.castShadow = !kit.low; mesh.receiveShadow = !kit.low; mesh.userData.tris = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
  return mesh;
}
// house variants: [width, floors] (depth 9 m; the Squad Hall 16 x 14)
export const HOUSE_VARIANTS = [[7, 2], [9, 2], [11, 3], [7, 3], [9, 3], [11, 2]];
export function pickHouse(w, fl, seed) { let best = 0, bd = 1e9; HOUSE_VARIANTS.forEach(([vw, vf], i) => { const d = Math.abs(vw - w) + (vf === fl ? 0 : 50) + (i === seed % 6 ? -0.5 : 0); if (d < bd) { bd = d; best = i; } }); return best; }

// ---------- the Blender NATURE kit (tools/island/nature_kit_blender.py -> assets/island/nature_kit*.glb) ----------
// palm0-2, tree0-2, fern, rock0-2, cliff0-1, spire0 (LOD0 + LOD1) and the Skull Peak skull. Vertex colour = tint x baked AO,
// colour ALPHA = look.js surface id x 1/16 (3 rock, 5 bark, 6 leaf, 7 bone, 9 cliff, 14 cut-out card). Cards sample the card
// sheet through aCardUv (+ uv for the alpha-tested shadow pass). aSway is derived here per asset family.
function natGeo(src, m, name) {
  const g = decodeGeometry(src, m), P = g.attributes.position, n = P.count, src4 = src.attributes.color, mat = new Uint8Array(n), sw = new Float32Array(n);
  for (let i = 0; i < n; i++) mat[i] = src4 && src4.itemSize === 4 ? Math.round(src4.getW(i) * 16) : 3;
  let maxY = 0, cx = 0, cz = 0, nc = 0; for (let i = 0; i < n; i++) { maxY = Math.max(maxY, P.getY(i)); if (mat[i] === 14) { cx += P.getX(i); cz += P.getZ(i); nc++; } } if (nc) { cx /= nc; cz /= nc; }
  for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), card = mat[i] === 14;
    sw[i] = /^palm/.test(name) ? (card ? 0.5 + Math.min(2.2, Math.hypot(x - cx, z - cz) / 2.4) : Math.pow(y / Math.max(1, maxY), 2) * 0.55)
      : /^tree/.test(name) ? Math.max(0, (y - 5) / 9) * (card ? 0.9 : 0.6) : /^fern/.test(name) ? Math.hypot(x, z) / 1.9 : 0; }
  g.setAttribute('aMat', new THREE.BufferAttribute(mat, 1)); g.setAttribute('aSway', new THREE.BufferAttribute(sw, 1));
  if (src.attributes.uv) { g.setAttribute('aCardUv', g.attributes.uv); }
  return g;
}
let _nat = null;
async function loadNatureKit0(low, renderer = null) {
  if (_nat) return _nat;
  const gl = await loadKit('nature_kit', low, renderer); gl.scene.updateMatrixWorld(true);
  const geos = {}; let cards = null;
  gl.scene.traverse(o => { if (!o.isMesh) return; const nm = o.name.replace(/_LOD[01]$/, ''), lod = /_LOD1$/.test(o.name) ? 1 : 0;
    geos[nm + '_' + lod] = natGeo(o.geometry, o.matrixWorld, nm); cards = cards || o.material.map; });
  if (cards) { cards.colorSpace = THREE.SRGBColorSpace; cards.anisotropy = low ? 4 : 8; } // [v330 perf] phones 2 -> 4
  const tris = Object.fromEntries(Object.entries(geos).map(([k, g]) => [k, (g.index ? g.index.count : g.attributes.position.count) / 3]));
  return (_nat = { geos, cards, low, url: gl.userData.url, ktx2: !!gl.userData.ktx2, texBytes: texBytes(cards), tris, get: (nm, lod) => geos[nm + '_' + lod] || geos[nm + '_1'] || geos[nm + '_0'] });
}
