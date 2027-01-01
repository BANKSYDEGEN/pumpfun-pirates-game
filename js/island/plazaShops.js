import { dressHeadland, lowerBraziers } from './batteryWorks.js';
import { coat,projectFinish } from './courtFinish.js';
import { TRADE_ROW_ON } from './tradeConfig.js';
// [Timothy] PUMPFUN PIRATES plaza v2: the five STOREFRONTS as Blender-made models (BANKSY "make it in blender now, need quality put
// detail into the shops"). Source: tools/plaza_blender/plaza_shops_blender.py -> assets/island/plaza_shops.glb (desktop: LOD0-2) and
// plaza_shops_low.glb (phones: LOD1-2), meshopt-compressed, vertex colour only (no textures). Per shop one THREE.LOD; each level is
// one mesh with <= 3 primitives (toon solid / lantern glow / display glass), so the 5 shops cost 5-10 draw calls in view.
// The building frame is the blockout's (plazaTown.js stoneHouse: centre (lx, FACADE_LZ - ROW_D / 2), front = local +z), so the
// footprints, counters, interact points and walk surfaces are unchanged. Extra prop colliders ride in the GLB (node extras).
// &shopsglb=0 = the procedural blockout shells (also the fallback if the GLB fails to load).
import * as THREE from 'three';
import { addMaleShopDisplays, addAccessoryShopHeads } from './plazaMannequins.js';
import { addShopKeepers } from './shopKeepers.js';   // [shop-npcs] V7 keepers behind the Clothes + Accessories counters
import { clothesSurface, clothesLookSetup, shipSurface, shipLookSetup } from './clothesLook.js';   // [clothes-aaa] the walk-in clothes shop's painted light
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { softRamp } from './look.js';
import { loadHill, buildHill } from './hillStreet.js';   // [Timothy] the Blender hill street (Main Street)
import { loadCasinoReady, buildCasino } from './casino.js';   // [Timothy] THE GOLDEN DOUBLOON CASINO (#47, Main Street east row)
import { initLib, libMaterial, LIB_ON, LIB_ID } from './libTex.js';      // [Timothy] the shared material library (TEXCOORD_0 = layer code, no UV maps)

import { gfxFlags } from '../phoneMode.js';
import { t2w, t2wYaw } from './coast.js';

const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
export const SHOPS_GLB_ON = !(Q && Q.get('shopsglb') === '0');
// Optional landmark art. These revisioned files are deliberately not in SW precache or
// plazaShopsReady(). A missing, old or corrupt model must never hold up playing Harbor.
const FISH_MODELS = {
  near: { name: 'fish_market_front_v1.glb', tris: 18880 },
  far: { name: 'fish_market_front_v1_low.glb', tris: 2008 },
};
const fishRequests = new Map();
export function fishMarketStreamEnabled() {
  return Q?.get('fishmarketglb') !== '0' && !globalThis.navigator?.connection?.saveData;
}
// Both authored LODs use the same two inset masonry gables. Their old
// 6 m run follows the footprint, not this roof's 6.9 m pitched overhang,
// leaving a daylight slit under each rake. Their original normals also
// face inwards. Fit and turn these six one-use vertices out toward the eaves;
// the roof covering, buffer sizes, and triangle count stay unchanged.
function fitFishMarketGables(g) {
  const p=g.getAttribute('position'), uv=g.getAttribute('uv'), n=g.getAttribute('normal'), ix=g.index;
  if(!n||!ix)return false;
  const around=(a,b)=>Math.abs(a-b)<.0005;
  const matched=[];
  for(let i=0;i<ix.count;i+=3){
    const a=ix.getX(i), x=p.getX(a);
    if(!around(Math.abs(x),16.325))continue;
    const ids=[a,ix.getX(i+1),ix.getX(i+2)], side=Math.sign(x);
    if(!ids.every(j=>around(p.getX(j),x) &&
      Math.floor(uv.getX(j)*16)===2 && n.getX(j)*side<-.999))continue;
    const ridge=ids.find(j=>around(p.getY(j),12.13)&&around(p.getZ(j),0));
    const foot=ids.filter(j=>around(p.getY(j),8.08)&&around(Math.abs(p.getZ(j)),6));
    if(ridge!==undefined && foot.length===2 && p.getZ(foot[0])*p.getZ(foot[1])<0)
      matched.push({side,ridge,foot,i,ids});
  }
  if(matched.length!==2 || matched[0].side===matched[1].side)return false;
  for(const {side,ridge,foot,i,ids} of matched){
    p.setY(ridge,12.35);
    for(const j of ids)n.setXYZ(j,side,0,0);
    ix.setX(i+1,ids[2]); ix.setX(i+2,ids[1]);
    for(const j of foot)p.setZ(j,Math.sign(p.getZ(j))*6.92);
  }
  p.needsUpdate=true; n.needsUpdate=true; ix.needsUpdate=true;
  return true;
}
function fishModel(tier) {
  if (!fishRequests.has(tier)) {
    const {name,tris}=FISH_MODELS[tier];
    const url=new URL('../../assets/island/'+name,import.meta.url);
    fishRequests.set(tier,(async()=>{
      const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),12000);
      let gl;
      try {
        const response=await fetch(url,{signal:controller.signal,priority:'low'});
        if(!response.ok)throw Error('optional asset unavailable');
        const bytes=await response.arrayBuffer();
        if(bytes.byteLength>2_000_000 || bytes.byteLength<20 || new DataView(bytes).getUint32(0,true)!==0x46546c67)
          throw Error('invalid Fish Market GLB');
        gl=await new GLTFLoader().parseAsync(bytes,url.href);
      } finally {clearTimeout(timeout);}
      const meshes=[];
      gl.scene.traverse(o=>{if(o.isMesh)meshes.push(o);});
      const [m]=meshes, g=m?.geometry, extras=m?.userData;
      if(meshes.length!==1||(g?.index?.count??g?.attributes.position.count)!==tris*3 ||
          !g.getAttribute('uv') || !g.getAttribute('color') ||
          String(extras.aperture_m)!=='-2.2,2.2,0,3.6' ||
          String(extras.sign_anchor_m)!=='0,6.35,6.24' || !fitFishMarketGables(g)) {
        for(const o of meshes){o.geometry.dispose(); o.material.dispose();}
        throw Error('unexpected Fish Market geometry');
      }
      m.material.dispose(); // one real runtime material shared by the selected LODs
      return gl.scene;
    })().catch(()=>null)); // cache failure for this page, too; default art keeps working
  }
  return fishRequests.get(tier);
}
const fishIdle=fn=>typeof requestIdleCallback==='function' ? requestIdleCallback(fn,{timeout:2400}) : setTimeout(fn,800);
export function createFishMarketStream(coast,low,lx,lz,y) {
  const fallback=coast.children.filter(o=>o.userData.visualSection==='fishMarket');
  if(!fallback.length)return null;
  const [x,z]=t2w(lx,lz);
  const bounds=new THREE.Box3(new THREE.Vector3(-18,-1,-8),new THREE.Vector3(18,14,10));
  const project=new THREE.Matrix4(), worldBounds=new THREE.Box3(), frustum=new THREE.Frustum();
  const model=new THREE.LOD(); model.name='fish_market_streamed_exterior';model.position.set(x,y,z);model.rotation.y=t2wYaw(0);model.updateMatrix();
  model.matrixAutoUpdate=false;model.visible=false;coast.add(model);
  const tracked=new Set(fallback);
  const oldEdits=[...coast.userData.kitItems.values()].filter(it=>it.ranges.some(([mesh])=>tracked.has(mesh)));
  let status='fallback', active=false, nextCheck=0;
  function activate(on) {active=on;model.visible=on;for(const mesh of fallback)mesh.visible=!on;}
  async function load() {
    const [near,far]=await Promise.all([low?null:fishModel('near'),fishModel('far')]);
    if(!far||(!low&&!near)){status='failed';return;}
    const mat=libMaterial(new THREE.MeshToonMaterial({vertexColors:true,gradientMap:softRamp()}),low);
    const place=(source,at)=>{
      const group=source.clone(true);
      group.traverse(o=>{if(o.isMesh){o.material=mat;o.castShadow=false;o.receiveShadow=!low;o.userData.noMerge=true;}});
      model.addLevel(group,at);
    };
    if(near)place(near,0);
    place(far,low?0:64);status='ready';
  }
  return (cam,camera)=>{
    if(status==='fallback' && (cam.x-x)**2+(cam.z-z)**2<210**2){status='queued';fishIdle(load);}
    if(status!=='ready')return;
    const edited=globalThis.document?.documentElement.classList.contains('pfp-tedit') || oldEdits.some(it=>it.cur);
    if(edited) {if(active)activate(false);return;}
    if(active || performance.now()<nextCheck)return;
    nextCheck=performance.now()+160;
    // Swap once the complete envelope is out of the actual camera frustum. Keep the
    // old façade indefinitely if the player stands watching it, even on a warm cache.
    camera.updateWorldMatrix(true,false);model.updateWorldMatrix(true,false);
    worldBounds.copy(bounds).applyMatrix4(model.matrixWorld);
    frustum.setFromProjectionMatrix(project.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    if(!frustum.intersectsBox(worldBounds))activate(true);
  };
}
export let SHOPS_KIT = null;                 // { low, shops: { id: { lods: [Group...], colliders: [[kind, x, z, r | w, d]] } } }
export const SHIP_STORE_PLACES = []; // combined store's two V7 shopkeepers, placed by plazaTown
export const SHOP_PLACES = [];               // [{ id, m: Matrix4 }] filled by plazaTown.buildPlazaV2 (foot-world frame)
let _p = null;
// LOD switch distances (m): desktop LOD0 / LOD1 / LOD2, phones LOD1 / LOD2
const DIST = { high: [0, 42, 120], low: [0, 38] };

// ---- the headland battery (tools/plaza_blender/battery_blender.py -> assets/island/battery*.glb): static art (LOD0 / LOD1, battery-local
// frame: x = lx - 160, z = lz - 42, y = world) + the gun carriage and barrel (barrel origin = the trunnion pivot js/island/battery.js
// createGuns poses). &batteryglb=0 = the procedural battery art.
export let BATTERY_KIT = null;
const BATTERY_GLB_ON = !(Q && Q.get('batteryglb') === '0');
// Frosted lantern panes. Preserve the baked paint, including any cooler festival
// colours. Front faces transmit the light, side faces catch a narrow reflection.
const glazed=new WeakSet();
function finishLanternGlass(m) {
  if(!m?.isMeshBasicMaterial||glazed.has(m))return m;
  glazed.add(m);
  const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'_quayglass';
  m.onBeforeCompile=function(s,renderer) {
    compile.call(this,s,renderer);
    const varying='varying float paneLight;\n';
    s.vertexShader=varying+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vec3 paneNormal=normalMatrix*normal;
      paneLight=clamp(abs(dot(paneNormal,mvPosition.xyz))*inversesqrt(max(.000001,dot(paneNormal,paneNormal)*dot(mvPosition.xyz,mvPosition.xyz))),0.,1.);
    `);
    s.fragmentShader=varying+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float glassF=smoothstep(.02,.94,paneLight);
      float trim=1.-smoothstep(0.,.15,paneLight);
      vec3 transmitted=diffuseColor.rgb*mix(vec3(.84,.63,.47),vec3(1.,.98,.91),glassF);
      diffuseColor.rgb=transmitted+vec3(.086,.052,.027)*trim+.045*glassF*glassF*diffuseColor.r;
    `);
  };
  m.needsUpdate=true;return m;
}

function deq(src, m) {   // quantized glTF attributes -> float geometry in the parent frame (InstancedMesh / merge friendly)
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color', 'uv']) { const a = src.attributes[k]; if (!a) continue; const n = Math.min(a.itemSize, 3), out = new Float32Array(a.count * n);   // uv = the library layer code
    for (let i = 0; i < a.count; i++) { out[i * n] = a.getX(i); out[i * n + 1] = a.getY(i); if (n > 2) out[i * n + 2] = a.getZ(i); } g.setAttribute(k, new THREE.BufferAttribute(out, n)); }
  if (src.index) g.setIndex(Array.from(src.index.array)); g.applyMatrix4(m); return g;
}
// Existing untextured Blender boulders are tagged by their baked collision footprints.
// Paint sediment and a cool, damp base into the original colors once; no asset, shader or vertex count changes.
export function dressBatteryBoulders(g, rocks) {
  const { position: p, normal: n, uv, color: c } = g.attributes;
  if (!p || !n || !uv || !c || !rocks?.length) return 0;
  const caps = rocks.map(([lx, lz, r]) => [lx - 160, lz - 42, r * r * 1.38]);
  const col = new THREE.Color(), src = new THREE.Color(), dry = new THREE.Color(0x948775), damp = new THREE.Color(0x42484b);
  let changed = 0;
  for (let i = 0; i < p.count; i++) {
    // Library layer 0 and below deck level excludes textured gate/wall surfaces and all gun art.
    if (uv.getX(i) * 16 >= 1 || p.getY(i) >= 20.8) continue;
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let w = 0;
    for (const [cx, cz, r2] of caps) {
      const dx = x - cx, dz = z - cz, u = (dx * dx + dz * dz) / r2;
      if (u < 1) w = Math.max(w, 1 - u * u);
    }
    if (w === 0) continue;
    const beds = 0.5 + 0.5 * Math.sin(5.7 * (y + x * 0.12 + z * 0.18) + 0.5 * Math.sin(x * 0.8));
    const ridge = 0.22 * Math.max(0, n.getY(i));
    col.copy(damp).lerp(dry, 0.3 + 0.48 * beds + ridge);
    col.lerp(src.setRGB(c.getX(i), c.getY(i), c.getZ(i)), 1 - w * 0.80);
    c.setXYZ(i, col.r, col.g, col.b); changed++;
  }
  if (changed) c.needsUpdate = true;
  return changed;
}
// Same muted limestone family as Cannon Hill's authored stair treads.
// Refinish the original deck/landing/apron paver faces and the distance
// bedding in their existing mesh/material; no cap, extra draw or depth bias.
export function dressBatteryPaving(g) {
  const { position: p, normal: n, uv, color: c } = g.attributes;
  if (!p || !n || !uv || !c) return 0;
  const isColor = (i, r, g, b) => Math.abs(c.getX(i) * 255-r)<.2&&Math.abs(c.getY(i)*255-g)<.2&&Math.abs(c.getZ(i)*255-b)<.2;
  // Floor already uses courtFinish's stone layer (same as stair paint).
  // Its old library texture is a second, mismatched noisy top layer;
  // remove that sampling only on complete paver faces.
  const tile=.5/32,eligible=new Uint8Array(p.count),shade=new Float32Array(p.count);
  let changed=0;
  for(let i=0;i<p.count;i++){
    const ny=n.getY(i),layer=Math.floor(uv.getX(i)*16);
    if(ny<.90||layer!==LIB_ID.stone_trim)continue;
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i),radius=Math.hypot(x,z);
    const deck=radius<=20.01,landing=x>=13.99&&x<=26.01&&z>=-46.01&&z<=-21.99;
    const foot=x>=-50.01&&x<=-37.99&&z>=-46.01&&z<=-37.99;
    const upper=Math.abs(y-21)<.012&&(deck||landing),lower=Math.abs(y-2.6)<.012&&foot;
    const bed=ny>.995&&(upper||lower)&&isColor(i,41,35,28);
    // Near export has actual paver tops rather than the dark flat bed.
    // Exclude the authored compass inlay, masonry edge and all trim.
    const cr=c.getX(i)*255,cg=c.getY(i)*255,cb=c.getZ(i)*255;
    const warm=ny>.995&&(upper||lower)&&(!deck||radius>=4.06)&&cr>=95&&cr<=185&&cg<cr&&cb<cg&&cr-cb>=20;
    const ramp=ny>=.93&&ny<.97&&(isColor(i,32,28,23)||isColor(i,43,37,30));
    if(!bed&&!warm&&!ramp)continue;
    const variation=warm?Math.max(0,Math.min(1,(cr-105)/75)):bed?.5:(cr-32)/11;
    eligible[i]=1;shade[i]=.365+.073*variation;
  }
  // A baked vertex shared by unaffected triangles must not carry a
  // fractional library selector. Leave adjacent trim and its face intact.
  const ii=g.index?.array;if(ii){
    const reject=new Uint8Array(p.count);
    for(let j=0;j<ii.length;j+=3){const a=ii[j],b=ii[j+1],d=ii[j+2];if(eligible[a]&&eligible[b]&&eligible[d])continue;reject[a]=reject[b]=reject[d]=1;}
    // Propagate exclusions across faces sharing the affected corner until
    // no triangle interpolates one selector into another.
    let more=true;
    while(more){more=false;for(let j=0;j<ii.length;j+=3){const a=ii[j],b=ii[j+1],d=ii[j+2];if(!eligible[a]||!eligible[b]||!eligible[d]||!(reject[a]||reject[b]||reject[d]))continue;
      if(!reject[a]||!reject[b]||!reject[d]){reject[a]=reject[b]=reject[d]=1;more=true;}}}
    for(let i=0;i<p.count;i++)if(reject[i])eligible[i]=0;
  }
  const selected=[];
  for(let i=0;i<p.count;i++)if(eligible[i]){
    uv.setX(i,tile);const a=shade[i];c.setXYZ(i,a,a*.956,a*.86);selected.push(i);changed++;
  }
  // The baked mesh is mast-relative, the procedural staircase is town-
  // relative. Match its exact lime projection (guild paint: layer 0,
  // scale 2.64 m) and preserve the original projection of every other face.
  if(changed)g.userData.stairPavingIndices=selected;
  if(changed){c.needsUpdate=true;uv.needsUpdate=true;}
  return changed;
}
// Exact baked Battery LODs: 70 closed icosahedra, 20 triangles each. Filter
// only the untextured faces inside an authored footprint. All other indices
// and vertex attributes are kept, including pavement, walls and grass tufts.
// Unknown assets fail closed: the collider is only retired when every LOD matches.
function batteryWithoutBoulders(g, rocks) {
  const { position: p, uv, color: c } = g.attributes;
  const ii = g.index?.array;
  if (!p || !uv || !c || rocks.length !== 70 || !ii || ![34258, 33070, 8712].includes(ii.length / 3)) return null;
  const caps = rocks.map(([lx,lz,r]) => [lx - 160,lz - 42,r*r*1.55*1.55]);
  const keep = [];
  const rockVertex = i => uv.getX(i) * 16 < 1 && c.getY(i) <= 5*c.getX(i);
  for (let j=0; j < ii.length; j+=3) {
    const a=ii[j], b=ii[j+1], d=ii[j+2];
    if (rockVertex(a) && rockVertex(b) && rockVertex(d) &&
        (p.getY(a)+p.getY(b)+p.getY(d))/3 < 23) {
      const x=(p.getX(a)+p.getX(b)+p.getX(d))/3, z=(p.getZ(a)+p.getZ(b)+p.getZ(d))/3;
      if (caps.some(([cx,cz,r2]) => (x-cx)**2+(z-cz)**2 < r2)) continue;
    }
    keep.push(a,b,d);
  }
  return (ii.length-keep.length)/3 === rocks.length*20 ? keep : null;
}
// High-near boulder tufts were offset across the slope at each rock's old
// height. Remove all 99 complete boxes only from the known legacy export.
function batteryWithoutOrphanTufts(g, indices) {
  const { uv, color: c } = g.attributes;
  if (!uv || !c || indices.length !== 32858 * 3) return indices;
  // Blender's corner shading makes four quantized COLOR_0 variants of 0x3fa645.
  const palette = new Set([0x0d6510, 0x0a4d0c, 0x0a4f0d, 0x0d6810]);
  const tuft = i => uv.getX(i) * 16 < 1 && palette.has(
    (Math.round(c.getX(i)*255)<<16) | (Math.round(c.getY(i)*255)<<8) | Math.round(c.getZ(i)*255));
  const keep=[];
  for (let j=0; j<indices.length; j+=3) {
    const a=indices[j], b=indices[j+1], d=indices[j+2];
    if (!(tuft(a) && tuft(b) && tuft(d))) keep.push(a,b,d);
  }
  return indices.length - keep.length === 99 * 12 * 3 ? keep : indices;
}
export function loadBattery(low) {   // [cannon-hill] exported for tests/cannonHillUpgrade.test.mjs
  if (!BATTERY_GLB_ON) return Promise.resolve(null);
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`assets/island/battery${low ? '_low' : ''}.glb`).then(gl => {
    gl.scene.updateMatrixWorld(true); const root = gl.scene.getObjectByName('battery'), inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), rel = new THREE.Matrix4();
    const solid = libMaterial(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: softRamp(), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), low); solid.name = 'battery_solid';   // paving lies 3-7 mm over the terrain
    const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); glow.name = 'battery_glow'; if(!low)finishLanternGlass(glow);   // [cannon-hill] braziers / lanterns
    const merged = (name, want = 'solid') => { const node = gl.scene.getObjectByName(name); if (!node) return null; const parts = [];
      node.traverse(mm => { if (mm.isMesh && (/glow/.test(mm.material?.name || '') ? 'glow' : 'solid') === want) { rel.multiplyMatrices(inv, mm.matrixWorld); parts.push(deq(mm.geometry, rel)); } }); if (!parts.length) return null;
      const g = parts.length > 1 ? mergeGeometries(parts, false) : parts[0]; if (parts.length > 1) parts.forEach(p => p.dispose()); g.computeBoundingSphere(); return g; };
    const lv = [0, 1].map(i => ({ i, s: merged('battery_LOD' + i), g: merged('battery_LOD' + i, 'glow') })).filter(l => l.s);
    const lods = lv.map(l => l.s), glows = lv.map(l => l.g);
    let flag = null, rocks = []; try { flag = JSON.parse(root.userData.flag); } catch (e) { /* none */ }
    try { rocks = JSON.parse(root.userData.rocks || '[]'); } catch (e) { /* none */ }   // [collisions] [lx, lz, r] per Blender boulder
    const stripped = lods.map(g => batteryWithoutBoulders(g, rocks));
    const removed = stripped.length > 0 && stripped.every(Boolean);
    for (let j=0; j<lv.length; j++) {
      const {i,s}=lv[j];
      const settled = removed && i === 0 ? batteryWithoutOrphanTufts(s, stripped[j]) : stripped[j];
      dressBatteryPaving(s);
      dressBatteryBoulders(s, rocks); // preserve the current tint on untouched neighboring faces
      if (removed) s.setIndex(settled);
      dressHeadland(s);
      const limestone=s.userData.stairPavingIndices;
      if(limestone){
        projectFinish(s,'fort');
        const P=s.attributes.position,aCourt=s.attributes.aCourt;
        for(const i of limestone)aCourt.setXYZ(i,(P.getX(i)+160)/2.64,-(P.getZ(i)+42)/2.64,0);
        delete s.userData.stairPavingIndices;
      }
      if(lv[j].g)lowerBraziers(lv[j].g);
    }
    BATTERY_KIT = { low, mat: solid, glow, lods, glows, carriage: merged('gun_carriage'), barrel: merged('gun_barrel'), flag,
      rocks: removed ? [] : rocks, retiredRocks: removed ? rocks : [] };
    return BATTERY_KIT; }).catch(e => { console.warn('[battery] Blender models failed, procedural art instead', e); return null; });
}
// the static battery art as one LOD (Low: LOD1 only), placed in foot-world by the caller
export function buildBatteryStatic(pos, yaw) {
  const K = BATTERY_KIT; if (!K || !K.lods.length) return null;
  const lod = new THREE.LOD(); lod.name = 'battery_blender'; lod.position.copy(pos); lod.rotation.y = yaw;
  K.lods.forEach((g, i) => { const m = new THREE.Mesh(g, K.mat); coat(m,K.low,'fort'); m.name = 'battery_static_lod' + i; m.castShadow = !K.low; m.receiveShadow = !K.low;
    if (K.glows && K.glows[i]) { const gm = new THREE.Mesh(K.glows[i], K.glow); gm.name = 'battery_glow_lod' + i; m.add(gm); }   // [cannon-hill] brazier coals + lanterns
    lod.addLevel(m, i === 0 ? 0 : 90); });
  return lod;
}

// ---- the docks (tools/plaza_blender/docks_blender.py -> assets/island/docks*.glb): boardwalk + 5 jetties (B1-B10) in ~20-26 m chunks,
// each a THREE.LOD (desktop LOD0 / LOD1, phones LOD1). Chunk frame = town-local, origin at the chunk centre (lx, lz) = extras lxlz.
// Materials = the shared library (js/island/libTex.js: planks, timber, wet pilings, iron, rope) x vertex colour. Colliders (town-local) ride in the extras.
// &docksglb=0 = the procedural boardwalk / jetties.
export let DOCKS_KIT = null;                  // { low, chunks: [{ name, lx, lz, lods: [Group], colliders }] }
export const DOCK_PLACES = [];                // [{ i, m: Matrix4 }] filled by plazaTown.buildPlazaV2
const DOCKS_GLB_ON = !(Q && Q.get('docksglb') === '0');
// Existing deck boards/pilings keep their baked color and height textures.
// Only the nearby desktop timber gets a physical wet specular response: no
// overlay, additional texture sample, extra mesh, or added render pass.
export function dockWoodMaterial(low, near = false, ultra = gfxFlags.ultra) {
  const wetSpec = !low && near && ultra && LIB_ON;
  const m = libMaterial(wetSpec
    ? new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 26, specular: 0x9b8a73 })
    : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: softRamp() }), low);
  if (!LIB_ON) return m;
  const base = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    // Meshopt stores dock positions in a unit box with a node-side metre
    // scale. Project from actual metres in the dock axes, including chunk
    // translation, rather than stretching one texture over an entire jetty.
    s.vertexShader = s.vertexShader.replace('vLibP = position;', `
      vec3 dockWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      vec3 dockX = normalize(modelMatrix[0].xyz);
      vec3 dockZ = normalize(modelMatrix[2].xyz);
      vLibP = vec3(dot(dockWorld, dockX), dockWorld.y, dot(dockWorld, dockZ));`);
    // Sun and salt bleach the broad walk surfaces rather than saturating
    // them like fresh varnished lumber. Retain the original per-board tones.
    // This is vertex work; the fragment texture/sample count is unchanged.
    s.vertexShader = s.vertexShader.replace('vLibC = vec2(floor(c * 0.5), mod(c, 2.0)); }', `
      vLibC = vec2(floor(c * 0.5), mod(c, 2.0));
      if (abs(vLibC.x - ${LIB_ID.planks_weathered}.0) < 0.25) {
        // Per-chunk grain and grain offset now come from libTri.
        #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
        float silver = dot(vColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float deck = smoothstep(0.85,0.97,normal.y);
        vec3 salted = mix(vColor.rgb, silver * vec3(1.13,1.02,0.85),0.26);
        vec3 oak = mix(silver,0.21,0.45)*vec3(1.29,0.93,0.59);
        vColor.rgb = mix(salted,mix(vColor.rgb,oak,0.72),deck);
        #endif
      }
    }`);
    if (!wetSpec) return;
    s.fragmentShader = s.fragmentShader.replace('#include <specularmap_fragment>', `#include <specularmap_fragment>
      float piling = 1.0 - step(0.25, abs(vLibC.x - ${LIB_ID.piling_wet}.0));
      float plank = 1.0 - step(0.25, abs(vLibC.x - ${LIB_ID.planks_weathered}.0));
      // The splash-line height is now measured in metres above water.
      float wet = piling * (1.0 - smoothstep(0.28, 1.28, vLibP.y));
      float grain = 0.65 + 0.35 * max(0.0, libH);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.53, 0.65, 0.68), wet * 0.75);
      specularStrength *= (0.10 + 0.18 * plank + 0.66 * wet) * grain;
    `);
  };
  m.customProgramCacheKey = () => key.call(m) + (wetSpec ? '_dock_metres_salt' : '_dock_metres');
  return m;
}

// The cached dock packs have iron and rope in the same draw as ladder handles
// and rail caps. Use the circles embedded in the same pack to locate them.
// Updated exports omit these circles and skip the mesh pass entirely.
export function dockFixtures(name, cols) {
  const jetty = /^dock_J[1-5]$/.test(name), walk = /^dock_bw\d+$/.test(name);
  const clear = [], colliders = [];
  for (const c of cols) {
    const [kind,x,z,r] = c;
    if (jetty && kind==='b' && z===17 && r===1.55 && c[4]===1.95) continue; // old berth plaque
    if (walk && kind==='b' && z===7.8) continue; // rebuilt around the ladder openings
    const post = jetty && r===.4 && (z===19 || z===35 || z===51);
    const coil = jetty && r===.4 && z===27;
    const railSide = walk && ((r===.4 && z===7.1) || (r===.42 && z===7.3));
    if (kind==='c' && (post || coil || railSide)) {
      // The outer lines run 1.6 m over the dock edge and down to the water.
      clear.push({x,z,dx:post && z!==35 ? 1.66 : r+.01, dz:r+.01});
    } else colliders.push(c);
  }
  return {clear,colliders};
}

// The old LOD0 packs include both timber rungs and iron eyelets. Match
// only the original thin strips at those stations, in town coordinates.
// Never strip a plank, rail or pile just because one corner is in a strip.
const legacyWalkX=[-163,-122.667,-82.333,-62.167,-16.167,35.5,87.167];
function legacyGrips(jetty,centerX,x,z) {
  if(!jetty) return Math.abs(z-8.2)<.039 && legacyWalkX.some(px=>Math.abs(x-px)<.46);
  const dx=Math.abs(x-centerX);
  return (Math.abs(dx-6.2)<.039 && Math.abs(z-15.5)<.46) ||
         (Math.abs(dx-2.5)<.46 && Math.abs(z-59.35)<.039);
}

function clearDockHardware(geometry, toTown, clear, grips, rail, jetty, centerX) {
  const pos=geometry.getAttribute('position'), ix=geometry.index;
  if ((!clear.length && !grips && !rail) || !pos || !ix) return geometry;
  const p=new THREE.Vector3(), remove=new Uint8Array(pos.count);
  for (let i=0;i<pos.count;i++) {
    p.fromBufferAttribute(pos,i).applyMatrix4(toTown);
    if (rail && Math.abs(p.z-7.8)<.073 && p.y>=2.74) { remove[i]=4; continue; }
    if (grips && !(rail && Math.abs(p.z-8.2)<.005) && legacyGrips(jetty,centerX,p.x,p.z)) { remove[i]=2; continue; }
    for (const q of clear) {
      if (Math.abs(p.z-q.z)<q.dz && Math.abs(p.x-q.x)<q.dx) { remove[i]=1; break; }
    }
  }
  const keep=[];
  for (let i=0;i<ix.count;i+=3) {
    const a=ix.getX(i), b=ix.getX(i+1), c=ix.getX(i+2);
    if (!(remove[a] & remove[b] & remove[c])) keep.push(a,b,c);
  }
  if (!keep.length) return null;
  if (keep.length===ix.count) return geometry;
  const g=new THREE.BufferGeometry();
  for (const key of Object.keys(geometry.attributes)) g.setAttribute(key,geometry.attributes[key]);
  g.setIndex(keep);
  return g;
}

// Old authored B1-B10 name plaques are embedded in the jetty meshes.
// Identity is constrained to the five known jetty chunks and original plaque station.
export function withoutLegacyBerthPlaques(geometry, local, deckY, plaqueZ) {
  const pos=geometry.getAttribute('position'),index=geometry.index;
  if(!pos||!index)return geometry;
  const p=new THREE.Vector3(), side=new Int8Array(pos.count), above=new Uint8Array(pos.count);
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(local);
    if(Math.abs(Math.abs(p.x)-4.6)<.22 && Math.abs(p.z-plaqueZ)<1.01 &&
       p.y>=deckY-.012 && p.y<=deckY+2.60) {side[i]=(p.x<0?-1:1);above[i]=p.y>deckY+.02?1:0;}
  }
  const kept=[];
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    if(side[a] && side[a]===side[b] && side[a]===side[c]&&(above[a]||above[b]||above[c]))continue;
    kept.push(a,b,c);
  }
  if(kept.length===index.count)return geometry;
  const g=geometry.clone();g.setIndex(kept);return g;
}
export function loadDocks(low) {
  if (!DOCKS_GLB_ON) return Promise.resolve(null);
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`assets/island/docks${low ? '_low' : ''}.glb`).then(gl => {
    const wood = dockWoodMaterial(low); wood.name = 'dock_wood';
    const nearWood = !low && gfxFlags.ultra && LIB_ON ? dockWoodMaterial(low, true) : wood; nearWood.name = 'dock_wood';
    const solid = libMaterial(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: softRamp(), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), low); solid.name = 'dock_solid';
    const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); glow.name = 'dock_glow'; if(!low)finishLanternGlass(glow);
    const pick = (m, lv) => /wood/.test(m.name) ? (lv === 0 ? nearWood : wood) : /glow/.test(m.name) ? glow : solid;
    gl.scene.updateMatrixWorld(true); const inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), chunks = [];
    gl.scene.traverse(o => { if (!/^dock_[a-zA-Z0-9]+$/.test(o.name) || o.isMesh) return; inv.copy(o.matrixWorld).invert(); const lods = []; const jetty=/^dock_J([1-5])$/.exec(o.name), deckY=jetty?[2.907,2.821,2.75,2.75,2.75][+jetty[1]-1]:0;
      let cols = [], lxlz = [0, 0]; try { cols = JSON.parse(o.userData.colliders || '[]'); lxlz = JSON.parse(o.userData.lxlz); } catch (e) { /* none */ }
      const {clear,colliders}=dockFixtures(o.name,cols);
      for (const c of o.children) { const lv = +(/_LOD(\d)$/.exec(c.name) || [])[1]; if (isNaN(lv)) continue; const g = new THREE.Group(); g.name = c.name;
        c.traverse(mm => {
          if (!mm.isMesh) return;
          rel.multiplyMatrices(inv, mm.matrixWorld);
          const mat=pick(mm.material,lv);
          let geom=jetty?withoutLegacyBerthPlaques(mm.geometry,rel,deckY,17-o.position.z):mm.geometry;
          const iron=mm.material.name==='dock_solid';
          const grips=lv===0 && (iron || mm.material.name==='dock_wood') && (jetty || /^dock_bw\d+$/.test(o.name));
          const rail=mm.material.name==='dock_wood' && /^dock_bw\d+$/.test(o.name);
          if (geom && (grips || iron || rail))
            geom=clearDockHardware(geom,mm.matrixWorld,iron?clear:[],grips,rail,jetty,lxlz[0]);
          if (!geom) return;
          const mesh=new THREE.Mesh(geom,mat);
          rel.decompose(mesh.position, mesh.quaternion, mesh.scale);
          mesh.name = c.name + '_' + mesh.material.name.replace('dock_', ''); mesh.castShadow = !low && mesh.material !== glow; mesh.receiveShadow = !low; g.add(mesh); });
        lods[low ? lv - 1 : lv] = g; }
      chunks.push({ name: o.name, lx: lxlz[0], lz: lxlz[1], lods: lods.filter(Boolean), colliders }); });
    DOCKS_KIT = { low, chunks, mats: { wood, solid, glow } }; return DOCKS_KIT;
  }).catch(e => { console.warn('[docks] Blender models failed, procedural docks instead', e); return null; });
}

// Legacy LOD2 ship-store timber impostors are not doors in the walk-in hall.
// Remove only the three known baked boxes; fresh Blender exports omit them.
// Bay art stays in LOD2 and in the existing solid draw. The shell still has
// exactly the stock facade openings; only its recessed appearance changes.
function finishShipFarHall(g, toShop) {
  const keys = ['position','normal','color','uv'];
  if (g.index?.count !== 780*3 || g.groups.length || Object.keys(g.attributes).length !== keys.length ||
      keys.some((k,i) => !g.attributes[k]?.array || g.attributes[k].itemSize !== (i===3?2:3) || !g.attributes[k].normalized)) return;
  const v=[], n=[], c=[], ix=[];
  const shade = new THREE.Color();
  const quad=(a,b,d,e,col)=>{
    const k=v.length/3;
    const ax=b[0]-a[0], ay=b[1]-a[1], az=b[2]-a[2], bx=e[0]-a[0], by=e[1]-a[1], bz=e[2]-a[2];
    const nx=ay*bz-az*by, ny=az*bx-ax*bz, nz=ax*by-ay*bx, m=Math.hypot(nx,ny,nz);
    shade.setHex(col);
    for(const p of [a,b,d,e]) {v.push(...p);n.push(nx/m,ny/m,nz/m);c.push(shade.r,shade.g,shade.b);}
    ix.push(k,k+1,k+2,k,k+2,k+3);
  };
  const front=(a,b,y0,y1,z,col)=>quad([a,y0,z],[b,y0,z],[b,y1,z],[a,y1,z],col);
  const floor=(a,b,z0,z1,y,col)=>quad([a,y,z1],[b,y,z1],[b,y,z0],[a,y,z0],col);
  const side=(x,z0,z1,y0,y1,col)=>quad([x,y0,z0],[x,y0,z1],[x,y1,z1],[x,y1,z0],col);
  const box=(a,b,z0,z1,y0,y1,wood,top)=>{
    front(a,b,y0,y1,z1,wood);floor(a,b,z0,z1,y1,top);
    side(a,z0,z1,y0,y1,wood);side(b,z1,z0,y0,y1,wood);
  };
  // Pale stone is outside only. Paint inset planes against the inside back
  // and side walls, not at the mouths of the 5 m arches.
  front(-10.47,10.47,0,8.48,-5.44,0x173938);
  front(-10.47,10.47,0,1.18,-5.40,0x4a2c25);
  front(-10.47,10.47,1.18,1.25,-5.38,0x866137);
  side(-10.44,5.48,-5.46,0,8.48,0x224541);
  side(10.44,-5.46,5.48,0,8.48,0x214044);
  floor(-10.45,-.6,-5.46,5.49,.03,0x513926);
  floor(-.6,.6,-5.46,5.49,.03,0x302827);
  floor(.6,10.45,-5.46,5.49,.03,0x7f593a);
  floor(-1.08,1.08,-3.,5.34,.04,0x263347);
  for(const x of [-5.5,6]){
    box(x-3.1,x+3.1,-4.05,-3.15,.035,1.02,0x603822,0x7d5230);
    box(x-3.2,x+3.2,-4.12,-3.08,1.02,1.12,0x9a6a41,0xa37a4c);
    front(x-2.95,x+2.95,.13,.21,-3.12,0x9d7140);
    front(x-2.98,x+2.98,1.2,2.56,-5.36,0x392a24);
    for(const h of [1.32,1.96,2.58]) floor(x-3.05,x+3.05,-5.37,-4.97,h,0x97663e);
    for(const [u,h] of [[-1.9,1.32],[.6,1.32],[1.64,1.96],[-.55,1.96]])
      box(x+u-.24,x+u+.24,-5.30,-4.99,h,h+.30,0x75513a,0xa28152);
  }
  // Centered tabletop galleon reads as a display, not a closed middle door.
  box(-.69,1.19,-4.74,-3.77,.04,.25,0x533a28,0x89613d);
  const sail=(a,b,y0,y1,z,col)=>quad([a,y0,z],[b,y0,z],[b-.12,y1,z-.10],[a+.12,y1,z-.10],col);
  sail(-.43,.12,.48,1.12,-4.14,0xc2a577);
  sail(.24,.87,.51,1.27,-4.16,0xd4bb8b);
  front(-.49,.91,.30,.48,-4.05,0x392820);
  // Keep the warm wood frames and balcony profile at the phone switch, in
  // the same solid primitive. No thin overlays coplanar with the baked shell.
  const timber = 0x805138, edge = 0xa16c42, ironwood = 0x573826;
  for (const x of [-9.1667, -5.5, -1.8333, 1.8333, 5.5, 9.1667]) {
    for (const [y0, y1] of [[5.91,8.40],[10.10,11.70]]) {
      front(x-.72,x-.57,y0,y1,6.077,timber);
      front(x+.57,x+.72,y0,y1,6.077,timber);
      front(x-.72,x+.72,y1,y1+.13,6.077,edge);
      front(x-.75,x+.75,y0-.09,y0,6.125,ironwood);
    }
  }
  // Duplicate only the near model's readable silhouette, not its 27k-triangle
  // interior. The original far rail and deck still supply their horizontal faces.
  for(let t=0;t<=20;t++) {
    const x=-10.24+t*1.024;
    front(x-.047,x+.047,5.92,6.90,7.275,timber);
  }
  for(const x of [-10.28,-5.14,0,5.14,10.28])
    box(x-.069,x+.069,7.19,7.32,5.87,6.96,ironwood,edge);
  for(const x of [-10.286,10.286]) {
    const inward=x<0;
    side(x,...(inward?[6.01,7.19]:[7.19,6.01]),6.84,6.96,timber);
    for(const z of [6.12,6.43,6.74,7.05])
      side(x,...(inward?[z,z+.085]:[z+.085,z]),5.91,6.87,timber);
  }
  front(-10.30,10.30,5.63,5.77,7.313,edge);

  // At ~38m in Low, the original 5.6 cm line is sub-pixel on a phone.
  // Draw heavy, compact letters at the front of the board (not on its face),
  // so the store label keeps a stable readable silhouette through the swap.
  const gold=0xd2a561, board=6.177;
  front(-4.99,4.99,4.37,5.13,board,0x182539);
  for (const y of [4.37,5.075]) front(-4.99,4.99,y,y+.055,6.207,gold);
  for (const x of [-4.99,4.91]) front(x,x+.080,4.37,5.13,6.207,gold);
  const glyph={S:'tr tl ml mr br bl',H:'tl bl N ml mr N tr br',I:'tl tr N tB bB N bl br',P:'bl tl tr mr ml',T:'tl tr N tB bB',O:'bl tl tr br bl',R:'bl tl tr mr ml br',E:'tr tl bl br N ml mr'};
  const coords={tl:[0,1],tr:[1,1],ml:[0,.5],mr:[1,.5],bl:[0,0],br:[1,0],tB:[.5,1],bB:[.5,0]};
  let x=-3.98;
  for(const ch of 'SHIP STORE'){
    let prev=null;
    for(const key of (glyph[ch]||'').split(' ')){
      if(!coords[key]){prev=null;continue;}
      const q=coords[key], p=[x+q[0]*.66,4.493+q[1]*.507];
      if(prev){
        const dx=p[0]-prev[0],dy=p[1]-prev[1],L=Math.hypot(dx,dy),s=.062;
        const nx=-dy/L*s,ny=dx/L*s,ux=dx/L*s,uy=dy/L*s,z=6.227;
        quad([prev[0]-ux-nx,prev[1]-uy-ny,z],[p[0]+ux-nx,p[1]+uy-ny,z],
          [p[0]+ux+nx,p[1]+uy+ny,z],[prev[0]-ux+nx,prev[1]-uy+ny,z],0xf9d78d);
      }
      prev=p;
    }
    x+=ch===' '? .45 : .88;
  }
  const toMesh=toShop.clone().invert(), norm=new THREE.Matrix3().getNormalMatrix(toMesh);
  const cnt=g.attributes.position.count, add=v.length/3;
  if(cnt+add>65535)return;
  const t=new THREE.Vector3(), all={};
  for(const name of keys){
    const old=g.attributes[name], k=old.itemSize, a=new old.array.constructor((cnt+add)*k);
    // glTF may expose RGB in a padded/interleaved accessor. Keep the exact
    // packed values of the old shell without copying the stride padding.
    if (old.isInterleavedBufferAttribute) {
      const {array,stride}=old.data;
      for (let i=0;i<cnt;i++) for(let j=0;j<k;j++) a[i*k+j]=array[i*stride+old.offset+j];
    } else {
      a.set(old.array.subarray(0,cnt*k));
    }
    const out=new THREE.BufferAttribute(a,k,true); all[name]=out;
    for(let i=0;i<add;i++){
      const q=3*i;
      if(name==='position') t.fromArray(v,q).applyMatrix4(toMesh);
      else if(name==='normal') t.fromArray(n,q).applyNormalMatrix(norm);
      else if(name==='color') t.fromArray(c,q);
      else continue; // UV 0 = untextured vertex colors for just the new art.
      if (Math.max(Math.abs(t.x),Math.abs(t.y),Math.abs(t.z))>1.0001) return;
      out.setXYZ(cnt+i,t.x,t.y,t.z);
    }
  }
  const index=new Uint16Array(g.index.count+ix.length);
  index.set(g.index.array); for(let i=0;i<ix.length;i++)index[g.index.count+i]=ix[i]+cnt;
  for(const name of keys)g.setAttribute(name,all[name]);
  g.setIndex(new THREE.BufferAttribute(index,1));
  g.boundingBox=null; g.boundingSphere=null;
}

// The two baked close levels put the gold lettering in the board's front
// plane. Lift just those mapped gold vertices by 2.8 cm to end the depth tie.
// Limit scanning to the sign runs in the known LOD exports; no new buffers.
function liftShipStoreLettering(g, toShop, lv) {
  const spec = lv === 0 ? [97460, 165012, 40864, 43220, 2064] : [27189, 39703, 10650, 11118, 703];
  const [tris, verts, start, end, expected] = spec;
  const idx = g.getIndex(), p = g.getAttribute('position'), c = g.getAttribute('color'), uv = g.getAttribute('uv');
  if (idx?.count !== tris * 3 || p?.count !== verts || !c || !uv) return;
  const letters = new Set(), v = new THREE.Vector3();
  for (let i = start * 3; i < (end + 1) * 3; i++) {
    const j = idx.getX(i);
    if (letters.has(j) || c.getX(j)<.72 || c.getY(j)<.35 || c.getZ(j)>.1 || Math.abs(uv.getX(j)-.016)>.002) continue;
    v.fromBufferAttribute(p,j).applyMatrix4(toShop);
    if (Math.abs(v.x)<1.39 && v.y>4.48 && v.y<5.03 && Math.abs(v.z-6.14)<.003) letters.add(j);
  }
  if (letters.size !== expected) return;
  const inv = toShop.clone().invert();
  for (const j of letters) {
    v.fromBufferAttribute(p,j).applyMatrix4(toShop);v.z+=.028;v.applyMatrix4(inv);
    p.setXYZ(j,v.x,v.y,v.z);
  }
  p.needsUpdate = true;
}

function stripShipDoorImpostors(geometry, toShop) {
  const index = geometry.getIndex(), position = geometry.getAttribute('position');
  if (!position || index?.count !== 816 * 3) return;
  const arches = [-6.5, 0, 6.5], counts = [0, 0, 0];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const keep = new index.array.constructor(index.count - 36 * 3);
  let written = 0;
  for (let i = 0; i < index.count; i += 3) {
    for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(position, index.getX(i + k)).applyMatrix4(toShop);
    const arch = arches.findIndex(x => v.every(p =>
      Math.abs(p.x - x) <= 2.502 && p.y >= -0.002 && p.y <= 3.602 && Math.abs(p.z - 3.5) <= 0.027));
    if (arch !== -1) counts[arch]++;
    else {
      if (written + 3 > keep.length) return;
      for (let k = 0; k < 3; k++) keep[written++] = index.getX(i + k);
    }
  }
  if (written === keep.length && counts.every(n => n === 12)) {
    geometry.setIndex(new THREE.BufferAttribute(keep, 1));
  }
}

export function plazaShopsReady(low, renderer = null) {
  // A renderer-less first pass can still initialize its texture library later.
  const library = initLib(low, renderer);
  if (_p) return _p;
  const bat = Promise.all([loadBattery(low), (Q && /^[01]$/.test(Q.get('plaza') || '')) ? null : loadDocks(low), library]);   // [Timothy] + the material library (KTX2 array)
  if (!SHOPS_GLB_ON || (Q && /^[01]$/.test(Q.get('plaza') || ''))) return (_p = bat.then(() => null));   // ?plaza=1/0 = the old v103 plaza
  // Trade Row owns both active stores. The other two meshes in this file
  // are a retired house and the old pet shop, now replaced by the aviary.
  const url = `assets/island/plaza_shops${low ? '_low' : ''}.glb`;
  const storefronts = TRADE_ROW_ON ? null : new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url).then(gl => {
    const solid = libMaterial(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: softRamp() }), low); solid.name = 'plaza_shops_solid';
    const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); glow.name = 'plaza_shops_glow'; if(!low)finishLanternGlass(glow);
    const glass = new THREE.MeshBasicMaterial({ color: 0xd8eef6, transparent: true, opacity: 0.22, depthWrite: false }); glass.name = 'plaza_shops_glass';
    if (!low) {
      // Blue sky at grazes, warm room tint at normal incidence.
      glass.onBeforeCompile = shader => {
        shader.vertexShader = 'varying float windowEdge;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
          windowEdge=pow(1.0-clamp(abs(dot(normalize(normalMatrix*normal),normalize(-mvPosition.xyz))),0.,1.),3.);`);
        shader.fragmentShader = 'varying float windowEdge;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
          outgoingLight=mix(vec3(1.,.69,.39),vec3(.39,.72,.96),windowEdge);
          diffuseColor.a=.145+.40*windowEdge;
          #include <opaque_fragment>`);
      };
    }
    // [clothes-aaa] the clothes shop gets its own copy of the solid material (painted interior light, js/island/clothesLook.js)
    const clothesSolid = clothesSurface(libMaterial(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: softRamp() }), low)); clothesSolid.name = 'plaza_shops_solid';
    const shipSolid = shipSurface(libMaterial(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: softRamp() }), low)); shipSolid.name = 'plaza_shops_solid';   // [ship-aaa] the SHIP STORE hall's painted light
    const pick = (m, id) => /glow/.test(m.name) ? glow : /glass/.test(m.name) ? glass : id === 'shop_clothes' ? clothesSolid : id === 'ship_store' ? shipSolid : solid;
    const shops = {};
    gl.scene.updateMatrixWorld(true); const inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
    gl.scene.traverse(o => { if (!/^(shop|house|ship)_[a-z]+$/.test(o.name) || o.isMesh) return;   // [ship-aaa] + ship_store
      inv.copy(o.matrixWorld).invert();
      const ex = o.userData || {}, lods = [];
      for (const c of o.children) { const lv = +(/_LOD(\d)$/.exec(c.name) || [])[1]; if (isNaN(lv)) continue;
        const g = new THREE.Group(); g.name = c.name;
        c.traverse(mm => { if (!mm.isMesh) return; const mesh = new THREE.Mesh(mm.geometry, pick(mm.material, o.name)); rel.multiplyMatrices(inv, mm.matrixWorld);
          if (o.name === 'ship_store' && mm.material.name === 'plaza_solid') {
            if (lv === 2) {
              stripShipDoorImpostors(mm.geometry, rel);
              finishShipFarHall(mm.geometry, rel);
            } else if (lv < 2) liftShipStoreLettering(mm.geometry, rel, lv);
          }
          rel.decompose(mesh.position, mesh.quaternion, mesh.scale); mesh.name = c.name + '_' + mesh.material.name.replace('plaza_shops_', '');
          mesh.castShadow = !low && (mesh.material === solid || mesh.material === clothesSolid || mesh.material === shipSolid); mesh.receiveShadow = !low && (mesh.material === solid || mesh.material === clothesSolid || mesh.material === shipSolid); if (mesh.material === glass) mesh.renderOrder = 2; g.add(mesh); });
        lods[low ? lv - 1 : lv] = g; }
      let cols = []; try { cols = JSON.parse(ex.colliders || '[]'); } catch (e) { /* none */ }
      shops[o.name] = { lods: lods.filter(Boolean), colliders: cols }; });
    SHOPS_KIT = { low, shops, url };
    return SHOPS_KIT;
  }).catch(e => { console.warn('[plaza] shop models failed, blockout shells instead', e); SHOPS_KIT = null; return null; });
  _p = Promise.all([storefronts, bat, loadHill(low), loadCasinoReady(low)]).then(([s]) => s);   // [Timothy] + the hill street + the casino (only with the Blender plaza: buildPlazaShops places them)
  return _p;
}

// [Timothy] the casino hall rides in the hill street group (null when it did not load / &casino=0)
function withCasino(hill, roadY) { const c = buildCasino(roadY); if (!c) return hill; if (!hill) { const g = new THREE.Group(); g.name = 'hill_street'; g.add(c); return g; } hill.add(c); return hill; }
// one THREE.LOD per storefront placed by SHOP_PLACES (call after buildPlazaV2)
export function buildPlazaShops(roadY, terrainY) {
  const hill = withCasino(buildHill(roadY,terrainY), roadY);   // [Timothy] the hill street buildings (null = the colonial houses) + the casino hall
  if ((!SHOPS_KIT || !SHOP_PLACES.length) && !DOCK_PLACES.length && !SHIP_STORE_PLACES.length) return hill;
  const root = new THREE.Group(); root.name = 'plaza_v2_shops'; const d = SHOPS_KIT?.low ? DIST.low : DIST.high; let tris = 0; if (hill) root.add(hill);
  for (const { id, m } of SHOPS_KIT ? SHOP_PLACES : []) { const s = SHOPS_KIT.shops[id]; if (!s) continue;
    const lod = new THREE.LOD(); lod.name = 'plaza_' + id; m.decompose(lod.position, lod.quaternion, lod.scale);
    s.lods.forEach((g, i) => { lod.addLevel(g, d[i] ?? d[d.length - 1] + 80 * i); });
    s.lods[0].traverse(o => { if (o.isMesh) tris += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3; });
    const look = id === 'shop_clothes' ? clothesSurface : null;   // [clothes-aaa] the blank forms + their garments share the room's light
    if (id === 'ship_store') shipLookSetup(lod);   // [ship-aaa] its keepers ride in SHIP_STORE_PLACES (below)
    else { addMaleShopDisplays(lod, id, SHOPS_KIT.low, look); if (look) clothesLookSetup(lod); }
    // [shop-npcs] building frame (front wall z +6, back wall z -12, counters at Blender y 9.2 = z -9.2): one keeper behind each area's counter
    if (id === 'shop_clothes') addAccessoryShopHeads(lod, SHOPS_KIT.low, look);
    if (id === 'shop_clothes') addShopKeepers(lod, [{ x: -5, y: 0, z: -10.6, yaw: 0 }, { x: 5, y: 0, z: -10.6, yaw: 0 }], SHOPS_KIT.low, 'outfit_store_keepers');
    root.add(lod); }
  if (DOCKS_KIT) { const dd = DOCKS_KIT.low ? [0] : [0, 70];
    for (const { i, m } of DOCK_PLACES) { const c = DOCKS_KIT.chunks[i], lod = new THREE.LOD(); lod.name = 'plaza_' + c.name; m.decompose(lod.position, lod.quaternion, lod.scale);
      c.lods.forEach((g, k) => lod.addLevel(g, dd[k] ?? 70 * k)); root.add(lod); } }
  for (const m of SHIP_STORE_PLACES) { const group = new THREE.Group(); group.name = 'ship_store_keepers'; m.decompose(group.position, group.quaternion, group.scale); addMaleShopDisplays(group, 'ship_store', SHOPS_KIT?.low); root.add(group); }
  root.userData.tris = tris;
  return root;
}
