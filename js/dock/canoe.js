import {recallAt} from './eastPort.js';
import { GILLY_CANOE, LANDING_ON, gillyCastingPierContains } from '../island/areas/gillySite.js';
import { LAGOON_DOCK, lagoonDockY } from '../island/areas/lagoon.js';
import { berthLabel } from './berthLabels.js';
// [Emerly sail-around] BANKSY 8:04 PM Nov 5: sail the whole island + 5 outer islets, drop anchor offshore, board a canoe
// with small crew + pet, dig on side islands, recall ship at the harbor dock, swim much faster. CLIENT ONLY.
// &sailall=0 = old west-harbor ring + no canoe / offshore anchor / ship-recall (dig spots stay on if shipped).
import { seatCanoeRider, CANOE_CREW_BENCHES } from '../onfoot/canoeSeat.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, deckPlankTexture } from '../toon.js';
import { getLocalGear } from '../pirateGear.js';
import { hullDist } from '../hullReach.js'; // [board-anywhere] BOARD SHIP anywhere round the hull (canoe, swimming, shore)

export const SAIL_ALL = !(typeof location !== 'undefined' && /[?&]sailall=0(?:&|$)/.test(location.search || ''));

// Harbor-frame sailing disc: foot centre (-80, -40) → harbor via HC=(-890,-150); R covers main island + 5 ISLETS with sea beyond.
// [board-anywhere] BANKSY t1722u: board your ship from anywhere round its hull (js/hullReach.js box), not just near its centre
export const BOARD_HULL = { canoe: 6.5, foot: 5.5 };
export const shipRefOf = (s, st) => (st && (st.mode === 'canoe' || st.mode === 'beached' || st.mode === 'afloat') && Number.isFinite(st.ax) ? { x: st.ax, z: st.az, yaw: st.ayaw, mesh: s?.mesh } : s);
export const SAIL = { cx: 810, cz: 110, r: 1250, nearShore: 180, canoeR: 20, beachR: 8, boardR: 7.5, canoeSpd: [13, 16.5], canoeRev: 6 };

export function inSailSea(x, z) { return Math.hypot(x - SAIL.cx, z - SAIL.cz) <= SAIL.r; }
// Harbor-frame spawn ring around the main island (outside SAFE HARBOR / west arena), deep water only when filtered by caller.
export function islandSpawnRing(n = 18, r = 720) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i + 0.35) / n * Math.PI * 2;
    out.push([SAIL.cx + Math.cos(a) * r, SAIL.cz + Math.sin(a) * r]);
  }
  return out;
}
export function clampSail(x, z) {
  const dx = x - SAIL.cx, dz = z - SAIL.cz, d = Math.hypot(dx, dz);
  if (d <= SAIL.r || d < 1e-4) return [x, z];
  return [SAIL.cx + dx / d * SAIL.r, SAIL.cz + dz / d * SAIL.r];
}

// The hull, peer canoe and Gilly's replacement all use the same deck-grade
// oak tile and three finish tints. Generated once, never downloaded or repainted
// on a canoe spawn. A small textured fill retains grain in dim/storm light.
let canoeTimber;
function canoeWoodMaterials() {
  if (canoeTimber) return canoeTimber;
  const map = typeof HTMLCanvasElement === 'undefined' ? null : deckPlankTexture(true);
  const finish = (name, color, light, side=THREE.FrontSide) => {
    const m = new THREE.MeshPhongMaterial({
      color, map, side:THREE.DoubleSide, shininess:15, specular:0x282220,
      emissiveMap:map, emissive:0xffd7ad, emissiveIntensity:light,
    });
    m.name=name;
    // The three finishes differ only in uniforms and face culling. Keep
    // original front-only rail/thwart visibility, and original shadow culling,
    // while avoiding a second cold Phong shader when the reserve canoe appears.
    const oneSided=side===THREE.FrontSide;
    if(oneSided)m.shadowSide=THREE.BackSide;
    const frontOnly={value:oneSided?1:0};
    m.onBeforeCompile=s=>{
      s.uniforms.canoeFrontOnly=frontOnly;
      s.fragmentShader='uniform float canoeFrontOnly;\n'+s.fragmentShader.replace(
        '#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(canoeFrontOnly>.5&&!gl_FrontFacing)discard;');
    };
    m.customProgramCacheKey=()=> 'canoe-timber-side1';
    return m;
  };
  return canoeTimber = {
    wood:finish('canoe-oak',0xe9bc91,.20,THREE.DoubleSide),
    dark:finish('canoe-thwart',0xcdac8b,.21),
    gunw:finish('canoe-rail',0xb29a82,.16),
  };
}

// A roughly 4 m by 1.4 m deck tile. The hull's parametric cross-section
// unwraps across V, while boards like the thwarts run across the boat on U.
const OAK_U=4, OAK_V=1.4;
function orientTimber(geo, grain, seed = 0) {
  const pos=geo.attributes.position, norm=geo.attributes.normal;
  const uv=new Float32Array(pos.count*2);
  const get=(axis,i)=>axis===0?pos.getX(i):axis===1?pos.getY(i):pos.getZ(i);
  for(let i=0;i<pos.count;i++){
    const ax=Math.abs(norm.getX(i)),ay=Math.abs(norm.getY(i)),az=Math.abs(norm.getZ(i));
    const face=ax>=ay&&ax>=az?0:ay>=az?1:2;
    // An end face still gets two live UV axes, instead of smearing a single texel.
    const u=face===grain?(grain===0?2:0):grain;
    const v=3-u-face;
    uv[2*i]=get(u,i)/OAK_U+seed*.37;
    uv[2*i+1]=get(v,i)/OAK_V+seed*.53;
  }
  geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  return geo;
}

// Remote snapshots already need a visible canoe. Local controllers can
// prepare the same components incrementally on approach to a launch point.
export function makeCanoeMesh() {
  const g = canoeRoot();
  for (const _ of canoeParts(g)) { /* build this visible boat immediately */ }
  return g;
}
function canoeRoot() {
  const g = new THREE.Group(); g.name = 'canoe';
  return g;
}
function* canoeParts(g) {
  // Hollowed wooden jolly-boat / pirate canoe: +Z = bow, -Z = stern. Truly open interior (no closed top).
  const {wood,dark,gunw}=canoeWoodMaterials();
  const brass = toon(0xc89b54, null, { key: 'canoe-brass' });
  const glass = toon(0xffcf66, null, { key: 'canoe-lantern' });

  // Cross-section helpers (z from -2.75 stern → +2.85 bow)
  const Z0 = -2.75, Z1 = 2.85, LEN = Z1 - Z0;
  const halfW = (z) => {
    const t = (z - Z0) / LEN; // 0 stern .. 1 bow
    // pointed stern + bow, fullest amidships (~1.55 m beam)
    const mid = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.04) / 0.92)));
    const taper = Math.pow(Math.max(0, mid), 0.72);
    return 0.10 + 0.68 * taper;
  };
  const sheerY = (z) => {
    const t = (z - Z0) / LEN;
    const q = (t - 0.5) * 2; // -1..+1
    return 0.52 + 0.43 * q * q; // ~0.52 amidships → ~0.95 at tips
  };
  const keelY = (z) => {
    const t = (z - Z0) / LEN;
    const q = (t - 0.5) * 2;
    return -0.02 - 0.06 * (1 - q * q); // slight rocker
  };

  // Loft a U-shaped open canoe skin (outer or inner). openTop = leave gunwales unconnected.
  function loftHull({ inset = 0, yLift = 0, flip = false } = {}) {
    const N = 12, M = 10; // 13 stations, 11 pts per half-U (port gunwale → keel → starboard gunwale)
    const pos = [], idx = [], uv = [];
    const stations = [];
    for (let i = 0; i <= N; i++) {
      const z = Z0 + (i / N) * LEN;
      const w = Math.max(0.04, halfW(z) - inset);
      const ys = sheerY(z) + yLift, yk = keelY(z) + inset * 0.55 + yLift;
      const ring = [];
      for (let j = 0; j <= M; j++) {
        const u = j / M; // 0 port gunwale → 0.5 keel → 1 starboard gunwale
        const ang = u * Math.PI; // 0..π
        const x = -w * Math.cos(ang);
        // flatten the floor a bit (pow > 1 pulls mid points down toward keel)
        const y = ys - (ys - yk) * Math.pow(Math.sin(ang), 1.35);
        ring.push([x, y, z]);
      }
      stations.push(ring);
      for (let j=0;j<ring.length;j++) {
        pos.push(...ring[j]);
        uv.push((z-Z0)/OAK_U+.18,j/M*1.28+(flip?.18:0));
      }
    }
    const P = M + 1;
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a = i * P + j, b = a + 1, c = a + P, d = c + 1;
      if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
    // close pointed tips with tiny fans so ends don't show a hole
    for (const [si, flipTip] of [[0, true], [N, false]]) {
      const base = pos.length / 3;
      const ring = stations[si];
      const tipZ = ring[0][2] + (si === 0 ? -0.04 : 0.04);
      const tipY = (sheerY(ring[0][2]) + keelY(ring[0][2])) * 0.5 + yLift + 0.08;
      pos.push(0, tipY, tipZ);
      uv.push((tipZ-Z0)/OAK_U+.18,.64+(flip?.18:0));
      for (let j = 0; j < M; j++) {
        const a = base, b = si * P + j, c = si * P + j + 1;
        if (flipTip ^ flip) idx.push(a, c, b); else idx.push(a, b, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  }

  // Cap rail / gunwale: thin strip along both port & starboard sheer lines
  function gunwaleGeo() {
    const N = 24, pos = [], idx = [], uv = [];
    const halfT = 0.045, halfH = 0.035;
    for (let side = -1; side <= 1; side += 2) {
      const base = pos.length / 3;
      for (let i = 0; i <= N; i++) {
        const z = Z0 + (i / N) * LEN;
        const x = side * halfW(z);
        const y = sheerY(z);
        // outward normal-ish offset for a chunky rail
        const xo = side * 0.03;
        pos.push(x - xo, y - halfH, z, x + xo + side * halfT, y - halfH, z,
                 x + xo + side * halfT, y + halfH, z, x - xo, y + halfH, z);
        const u=(z-Z0)/OAK_U+.35, v=side<0?.22:.35;
        uv.push(u,v,u,v+.04,u,v+.09,u,v+.14);
      }
      for (let i = 0; i < N; i++) {
        const a = base + i * 4;
        idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5);
        idx.push(a + 1, a + 5, a + 2, a + 2, a + 5, a + 6);
        idx.push(a + 2, a + 6, a + 3, a + 3, a + 6, a + 7);
        idx.push(a + 3, a + 7, a, a, a + 7, a + 4);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  }

  const woodGeos = [], darkGeos = [], gunwGeos = [], brassGeos = [];

  woodGeos.push(loftHull({ inset: 0 }));
  woodGeos.push(loftHull({ inset: 0.07, yLift: 0.02, flip: true })); // inner hollow skin

  yield;
  // Floor duckboards
  {
    const pos = [], idx = [], uv = [];
    const Nz = 10, Nx = 4;
    for (let i = 0; i <= Nz; i++) {
      const z = -2.2 + (i / Nz) * 4.4;
      const w = Math.max(0.12, halfW(z) - 0.18);
      for (let j = 0; j <= Nx; j++) {
        const x = -w + (j / Nx) * 2 * w;
        pos.push(x, 0.16, z);
        uv.push((z-Z0)/OAK_U+.34,x/OAK_V+.5);
      }
    }
    const P = Nx + 1;
    for (let i = 0; i < Nz; i++) for (let j = 0; j < Nx; j++) {
      const a = i * P + j, b = a + 1, c = a + P, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(idx); geo.computeVertexNormals();
    woodGeos.push(geo);
  }

  // Keel spine under the canoe
  {
    const k = new THREE.BoxGeometry(0.1, 0.1, 5.0);
    k.translate(0, -0.08, 0.05);
    darkGeos.push(orientTimber(k,2,.91));
  }

  yield;
  // 5 curved interior ribs (approx as thick U slabs via boxes on each side + floor bar)
  for (const z of [-1.9, -0.95, 0, 0.95, 1.9]) {
    const w = halfW(z) - 0.12;
    const h = sheerY(z) - 0.18;
    const bar = new THREE.BoxGeometry(w * 2 * 0.92, 0.05, 0.07); bar.translate(0, 0.20, z); darkGeos.push(orientTimber(bar,0,.46+z*.18));
    for (const side of [-1, 1]) {
      const rib = new THREE.BoxGeometry(0.06, h, 0.07);
      rib.translate(side * (w - 0.02), 0.20 + h * 0.5, z);
      darkGeos.push(orientTimber(rib,1,.80+z*.11+side*.24));
    }
  }

  yield;
  // 4 sturdy thwart benches
  for (const z of [-1.65, -0.55, 0.55, 1.55]) {
    const w = Math.max(0.5, halfW(z) * 1.55 - 0.2);
    const b = new THREE.BoxGeometry(w, 0.09, 0.32); b.translate(0, 0.38, z); darkGeos.push(orientTimber(b,0,.8+z*.2));
    // support posts
    for (const side of [-1, 1]) {
      const post = new THREE.BoxGeometry(0.06, 0.24, 0.06); post.translate(side * (w * 0.38), 0.26, z); darkGeos.push(orientTimber(post,1,.53+z*.14+side*.12));
    }
  }

  // Upturned carved bow stem + stern post
  {
    const bow = new THREE.CylinderGeometry(0.05, 0.08, 1.15, 6); bow.translate(0, 0.55, 2.55);
    // tip curl
    const curl = new THREE.SphereGeometry(0.11, 6, 5); curl.translate(0, 1.15, 2.55);
    woodGeos.push(orientTimber(bow,1,.22),orientTimber(curl,1,.28));
    const stern = new THREE.CylinderGeometry(0.045, 0.07, 0.95, 6); stern.translate(0, 0.48, -2.45);
    const scurl = new THREE.SphereGeometry(0.09, 6, 5); scurl.translate(0, 0.98, -2.45);
    woodGeos.push(orientTimber(stern,1,.73),orientTimber(scurl,1,.79));
  }

  gunwGeos.push(gunwaleGeo());

  // Coiled rope near the prow
  {
    for (let i = 0; i < 3; i++) {
      const tor = new THREE.TorusGeometry(0.14 - i * 0.03, 0.035, 5, 10);
      tor.rotateX(Math.PI / 2); tor.translate(0.05, 0.22 + i * 0.04, 2.25);
      brassGeos.push(tor);
    }
  }
  // Warm brass bow lantern
  {
    const post = new THREE.CylinderGeometry(0.025, 0.03, 0.35, 5); post.translate(-0.18, 0.55, 2.35); darkGeos.push(orientTimber(post,1,.12));
    const cage = new THREE.BoxGeometry(0.12, 0.14, 0.12); cage.translate(-0.18, 0.78, 2.35); brassGeos.push(cage);
    const bulb = new THREE.SphereGeometry(0.055, 6, 5); bulb.translate(-0.18, 0.78, 2.35);
    // keep glass separate so it can glow with its own material
    const glassMesh = new THREE.Mesh(bulb, glass); glassMesh.castShadow = false; g.add(glassMesh);
  }

  yield;
  // Merge static wood / dark / gunwale / brass into few draw calls
  const merge = (geos) => {
    if (!geos.length) return null;
    const cleaned = geos.map((geo) => {
      // The unwrapped wooden surfaces must keep UVs through batching.
      for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
      if (!geo.attributes.normal) geo.computeVertexNormals();
      return geo;
    });
    try {
      const m = mergeGeometries(cleaned, false);
      cleaned.forEach((c) => c.dispose());
      if (m) m.computeVertexNormals();
      return m;
    } catch {
      return cleaned[0];
    }
  };
  const addMerged = (geos, mat, cast = true) => {
    const geo = merge(geos); if (!geo) return;
    const mesh = new THREE.Mesh(geo, mat); mesh.name=mat.name; mesh.castShadow = cast; mesh.receiveShadow = true; g.add(mesh);
  };
  addMerged(woodGeos, wood);
  addMerged(darkGeos, dark);
  addMerged(gunwGeos, gunw);
  addMerged(brassGeos, brass, false);

  yield;
  // Real wooden paddles (animated separately — left & right)
  function makePaddle(side) {
    const pg = new THREE.Group(); pg.name = side < 0 ? 'padL' : 'padR';
    // pivot sits at the gunwale oarlock amidships; shaft hangs down/out into the water
    const shaft = new THREE.Mesh(orientTimber(new THREE.CylinderGeometry(0.028, 0.032, 1.55, 6),1,.16), dark);
    shaft.position.set(0, -0.55, 0); pg.add(shaft);
    const grip = new THREE.Mesh(orientTimber(new THREE.BoxGeometry(0.16, 0.04, 0.045),0,.33), dark);
    grip.position.set(0, 0.22, 0); pg.add(grip);
    // flat teardrop blade
    const blade = new THREE.Mesh(orientTimber(new THREE.BoxGeometry(0.06, 0.42, 0.22),1,.58), wood);
    blade.position.set(0, -1.28, 0); blade.scale.set(1, 1, 1.15); pg.add(blade);
    const tip = new THREE.Mesh(orientTimber(new THREE.SphereGeometry(0.07, 5, 4),1,.58), wood);
    tip.position.set(0, -1.48, 0); tip.scale.set(0.55, 1.1, 1.4); pg.add(tip);
    // rest pose: angled out over the gunwale into the water
    pg.position.set(side * 0.78, 0.50, 0.15);
    pg.rotation.z = side * 0.55;
    pg.rotation.x = side < 0 ? 0.15 : -0.15;
    return pg;
  }
  g.add(makePaddle(-1), makePaddle(1));
  return g;
}

// [v314] BANKSY 9:2x PM Nov 5: "board ship / go to island doesn't work, you still control big ship" + "and go under the waves":
// the canoe owns its own keys (W/A/S/D, arrows, Shift) + a drag / wheel / pinch camera, the anchored ship is locked while you
// are off it (canoe / beached), GO TO ISLAND + BOARD SHIP coexist, landings search for dry sand, and the canoe
// rides ON the swell (5-point wave sample, pitch + roll, its own water cap in the ocean shader via hullCap()).
const CANOE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space', 'KeyQ', 'KeyC', 'KeyF']);
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const CANOE_DIM = { len: 5.6, halfBeam: 0.78, ride: 0.28, capLift: 0.42, bow: 2.5, side: 0.75 };

export function buildCanoeStations(layout){
  if(typeof layout?.footToHarbor!=='function')return [];
  const toH=layout.footToHarbor, stations=[];
  function add({id,name,label,tag,source,land,dir,deckY}){
    const [x,z]=toH(...source),[a,b]=toH(source[0]+dir[0],source[1]+dir[1]);
    stations.push({id,name,label,tag,x,z,yaw:Math.atan2(a-x,b-z),approach:toH(...land),deckY});
  }
  if(LANDING_ON)add({id:'gilly',name:'gilly_waiting_canoe',label:'GILLY’S DOCK',tag:'boardGilly',
    source:GILLY_CANOE.launch,land:GILLY_CANOE.approach,dir:GILLY_CANOE.heading,deckY:lagoonDockY()});
  const town=layout.CO;
  if(typeof town?.t2w!=='function')return stations;
  for(const p of town.PIERS||[]){
    // Only the two matching west beach finger piers whose float props
    // were removed, and only if that deck exists in the active map.
    if(p.k<2)continue;
    const deck=layout.decks?.find(d=>d.id==='jetty'+(p.k+1));
    if(!deck)continue;
    const source=town.t2w(p.lx-26,16),out=town.t2w(p.lx-26,17);
    add({id:'west-'+p.k,name:'west_waiting_canoe_'+p.k,label:'WEST BOARDWALK',tag:'boardWestCanoe',
      source,land:town.t2w(p.lx-30,16),dir:[out[0]-source[0],out[1]-source[1]],deckY:deck.y});
  }
  return stations;
}

export function createCanoe({ scene, layout, walker, pirate, crewF, petF, getPlayer, toast = () => {}, sfx = null, waveY = null, low = false, canvas = null, world = null, touch = false, gillyBusy = () => false, swimHullAt = null, onBoard = null, transferBusy = null }) {
  if (!SAIL_ALL) return null;
  const FM = layout.FM, toFoot = layout.harborToFoot;
  const stackAt = typeof world?.harborStackSurface === 'function' ? world.harborStackSurface : () => null;
  const H = (x, z) => { const y = stackAt(x,z); return Number.isFinite(y) ? y : FM.H(...toFoot(x, z)); };
  const mesh = canoeRoot(); mesh.visible = false; mesh.rotation.order = 'YXZ'; scene.add(mesh);
  let parts = canoeParts(mesh), pL=null, pR=null;
  function prepareCanoe() {
    if (parts && parts.next().done) {
      parts=null;
      pL=mesh.getObjectByName('padL');pR=mesh.getObjectByName('padR');
    }
  }
  function ensureCanoe() {
    // Instant launch, teleport or tutorial. No partially visible boats.
    while (parts) prepareCanoe();
  }
  const st = {
    mode: 'sea', // sea | canoe | beached | afloat (empty floating canoe)  ([v314] no separate 'anchored' state: the on-screen ⚓ button sets s.anchor)
    ax: 0, az: 0, ayaw: 0, // anchored ship pose (saved on GO TO ISLAND · CANOE)
    cx: 0, cz: 0, cyaw: 0, cspd: 0, // canoe
    pierTrip: false, pierLanding: null,
    bx: 0, bz: 0, stackMoor: false, // beached canoe or wet berth at the original sail limit
    crewN: 2,
    y: 0, pitch: 0, roll: 0, snap: true, // floating pose (smoothed)
  };
  const keys = {};
  const cam = { yaw: 0, pitch: 0.30, dist: 10.5, drags: new Map(), look: 0 };
  const CAM_D = [5.5, 22], CAM_P = [-0.05, 1.05];
  let bobT = 0;
  const clearKeys = () => { for (const k in keys) keys[k] = false; };
  const wy = (x, z) => {
    if(st.pierTrip){
      const surface=world?.canoeHydro?.(x,z)??world?.water?.(x,z);
      if(Number.isFinite(surface))return surface;
      const center=world?.canoeHydro?.(st.cx,st.cz)??world?.water?.(st.cx,st.cz);
      if(Number.isFinite(center))return center;
    }
    const v = waveY?.(x, z); return Number.isFinite(v) ? v : 0;
  };
  const passable=(x,z)=>inSailSea(x,z)&&Number.isFinite(world?.canoeHydro?.(x,z,true));
  function pierHullFits(x,z,yaw){
    if(!passable(x,z))return false;
    const fx=Math.sin(yaw),fz=Math.cos(yaw),sx=Math.cos(yaw),sz=-Math.sin(yaw);
    return passable(x+fx*2.1,z+fz*2.1)&&passable(x-fx*2.1,z-fz*2.1)&&
      passable(x+sx*.64,z+sz*.64)&&passable(x-sx*.64,z-sz*.64);
  }
  const RESTOCK_S=.9, CLEAR_R=7.5;
  const stations=buildCanoeStations(layout).map(spec=>({...spec,clear:1,poll:0,safe:false,spare:null}));
  function stationOccupied(p){
    const moored=st.mode==='beached';
    const own=st.mode!=='sea'&&Math.hypot((moored?st.bx:st.cx)-p.x,(moored?st.bz:st.cz)-p.z)<CLEAR_R;
    return own||gillyBusy(p.x,p.z,CLEAR_R);
  }
  function updatePierSupplies(dt,camera){
    for(const p of stations){
      const {x,z,yaw}=p, close=camera?.position&&Math.hypot(camera.position.x-x,camera.position.z-z)<(p.id==='gilly'?125:92);
      // Don't build a waiting canoe across the harbor during a jump.
      // Keep an existing boat or a nearby boarding point fully interactive.
      if(close&&!p.spare&&transferBusy?.()&&Math.hypot(camera.position.x-x,camera.position.z-z)>10)continue;
      if(!close){p.poll=0;if(p.spare)p.spare.visible=false;continue;}
      if(stationOccupied(p)) p.clear=0;
      else p.clear=Math.min(RESTOCK_S,p.clear+dt);
      if(p.clear<RESTOCK_S){p.poll=0;if(p.spare)p.spare.visible=false;continue;}
      p.poll-=dt;
      if(p.poll<=0){p.poll=.25;p.safe=pierHullFits(x,z,yaw);}
      const surface=world?.canoeHydro?.(x,z);
      if(!Number.isFinite(surface)||!p.safe){if(p.spare)p.spare.visible=false;continue;}
      if(!p.spare){
        // Every supply shares the same canoe geometry/materials. Only one
        // controlled canoe exists; the parked models have no drive state.
        if(parts&&p.id!=='gilly')continue; // the existing warmup slices it on approach
        ensureCanoe();
        p.spare=mesh.clone(true);p.spare.name=p.name;
        if(low&&p.id!=='gilly')p.spare.traverse(o=>{if(o.isMesh)o.castShadow=false;});
        scene.add(p.spare);
      }
      // Distant station clones share one material set. A player in reach
      // can always see and board immediately, even on a slow GPU.
      const near=Math.hypot(camera.position.x-x,camera.position.z-z)<=10;
      p.spare.visible=near||p.spare.visible||(scene.userData?.allowHarborArt?.(p.spare,mesh)??true);
      p.spare.position.set(x,surface+CANOE_DIM.ride+Math.sin(bobT*2.2)*.02,z);
      p.spare.rotation.set(Math.sin(bobT*1.7)*.012,yaw,Math.sin(bobT*1.3)*.015);
    }
  }
  function canLaunchPier(p,W,s){
    if(st.mode==='canoe'||!p||!W?.active||!s?.alive||s.sinking>0||W.air||W.ride||W.carryK||W.body?.climb||walker?.freeSwim?.active||
       Math.hypot(W.x-p.x,W.z-p.z)>8||p.clear<RESTOCK_S||stationOccupied(p))return false;
    // Preserve Gilly's original spare behavior, but do not let one of the
    // new supply stations replace a different still-owned active boat.
    if(st.mode!=='sea'&&(p.id!=='gilly'||st.pierHome&&st.pierHome!=='gilly'))return false;
    if(!pierHullFits(p.x,p.z,p.yaw))return false;
    if(W.swim){
      const y=world.water?.(W.x,W.z),dx=W.x-p.x,dz=W.z-p.z;
      const long=dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw),side=dx*Math.cos(p.yaw)-dz*Math.sin(p.yaw);
      return Number.isFinite(y)&&!W.freeSwimming&&Math.abs(W.y-(y-(FM.FOOT_SWIM?.float??1.12)))<.55&&
        Math.hypot(Math.max(0,Math.abs(long)-CANOE_DIM.len*.5),Math.max(0,Math.abs(side)-CANOE_DIM.halfBeam))<1.9&&
        [0,.33,.66].every(i=>passable(W.x-dx*i,W.z-dz*i));
    }
    const [ax,az]=p.approach;
    if(p.id==='gilly'){
      const [fx,fz]=toFoot(W.x,W.z);
      return Math.abs(W.y-p.deckY)<=.65&&gillyCastingPierContains(fx,fz,LAGOON_DOCK)&&
        Math.hypot(fx-GILLY_CANOE.approach[0],fz-GILLY_CANOE.approach[1])<3.5;
    }
    const y=world.deckAt?.(W.x,W.z);
    return Math.abs(W.y-p.deckY)<.60&&Number.isFinite(y)&&Math.abs(y-p.deckY)<.18&&
      Math.hypot(W.x-ax,W.z-az)<3.5&&!world.blocked?.(W.x,W.z);
  }
  const reachSupply=(W,s,tag)=>stations.find(p=>(!tag||p.tag===tag)&&canLaunchPier(p,W,s));
  let initialPet='none';
  function boardRiders(){
    onBoard?.();
    if(crewF?.enterCanoe)crewF.enterCanoe();
    else crewF?.enter?.();
    if(petF?.seatCanoe){
      const data=pirate?.figure?.userData;
      initialPet=data?.gear?.parrot??getLocalGear()?.parrot??'none';
      petF.seatCanoe(st,data?.v4,initialPet);
    }else petF?.enter?.({x:st.cx,z:st.cz,yaw:st.cyaw});
  }
  function enterPierCanoe(s, controls, walkerExit) {
    walkerExit(); st.mode='canoe';st.cspd=0;st.pierLanding=null;clearKeys();resetCam();st.snap=true;
    if(controls)controls.enabled=false;
    document.documentElement.classList.add('pfp-canoe');mesh.visible=true;placeFloat(0,true);st.snap=false;
    boardRiders();
    lockShip(s);sfx?.coin?.();
  }
  function boardSupply(tag,W,s,docking,controls,walkerExit){
    const p=reachSupply(W,s,tag);
    if(!p||typeof walkerExit!=='function'||!['docked','sea'].includes(docking?.mode??'sea'))return false;
    st.ax=s.x;st.az=s.z;st.ayaw=s.yaw;st.pierTrip=true;st.pierHome=p.id;st.keepMoor=docking?.mode==='docked';
    st.cx=p.x;st.cz=p.z;st.cyaw=p.yaw;
    p.clear=0;if(p.spare)p.spare.visible=false;
    enterPierCanoe(s,controls,walkerExit);toast(p.id==='gilly'?'CANOE READY · paddle east down the river':'CANOE READY · paddle out from the boardwalk');return true;
  }
  function pierLandingSpot(docking){
    if(st.mode!=='canoe'||!st.pierTrip||Math.abs(st.cspd)>2.2)return null;
    const surface=world?.canoeHydro?.(st.cx,st.cz);
    if(!Number.isFinite(surface))return null;
    let best=null,sep=6.3;
    function tryDeck(x,z,y,label){
      const dx=x-st.cx,dz=z-st.cz,d=Math.hypot(dx,dz);
      if(d>sep)return;
      const floor=world.deckAt?.(x,z)??world.ground?.(x,z);
      if(!Number.isFinite(floor)||Math.abs(floor-y)>.4||floor-surface<.45||floor-surface>3.65)return;
      best={x,z,y:floor,yaw:Math.atan2(dx,dz),label};sep=d;
    }
    for(const p of stations)tryDeck(...p.approach,p.deckY,p.label);
    for(const b of docking?.berths||[])if(b.ashore)tryDeck(b.ashore.x,b.ashore.z,b.ashore.y,'BERTH '+berthLabel(b));
    if(best)return best;
    // Also allow genuine nearby dry banks, not a teleport to tall cliffs.
    for(const r of [2,3.5,5])for(let i=0;i<8;i++){
      const yaw=st.cyaw+i*Math.PI/4,x=st.cx+Math.sin(yaw)*r,z=st.cz+Math.cos(yaw)*r,y=world.ground?.(x,z);
      if(y>surface+.18&&y<surface+1.5&&!world.blocked?.(x,z)&&!Number.isFinite(world.water?.(x,z)))
        return {x,z,y,yaw,label:'RIVER BANK'};
    }
    return null;
  }
  function landPier(docking,goAshoreAt){
    const land=pierLandingSpot(docking);
    if(!land||typeof goAshoreAt!=='function')return false;
    st.mode='beached';st.pierLanding=land;st.bx=st.cx;st.bz=st.cz;st.cspd=0;clearKeys();cam.drags.clear();
    document.documentElement.classList.remove('pfp-canoe');
    uprightRiders();placeFloat(0,true);goAshoreAt(land.x,land.z,land.yaw);sfx?.coin?.();return true;
  }
  // [v320] riders copy the canoe's YXZ quaternion; stand them back upright (no pitch / roll) whenever they leave the canoe
  // (BANKSY t1688u: "I and pet walk sideways after canoe" = a stale rotation.z from an XYZ decomposition of the canoe pose)
  function uprightRiders(pirateObjOverride = null) {
    const up = (o) => { if (!o?.rotation) return; delete o.userData.canoeSeat; o.rotation.order = 'YXZ'; o.rotation.x = 0; o.rotation.z = 0; };
    up(pirateObjOverride || pirate?.object);
    for (const c of (crewF?.list || [])) up(c?.p?.object);
    up(petF?.mesh || petF?.object);
  }

  // ---- canoe input: its own keys + camera look (the walker is inactive while paddling) ----
  function onKey(e, down) {
    const c = e?.code; if (!c) return false;
    if (!down) { const had = !!keys[c]; keys[c] = false; return had && st.mode === 'canoe'; }
    if (st.mode !== 'canoe' || !CANOE_KEYS.has(c)) return false;
    keys[c] = true; return true;
  }
  if (typeof addEventListener === 'function') addEventListener('blur', () => { clearKeys(); cam.drags.clear(); });
  if (canvas?.addEventListener) {
    canvas.addEventListener('pointerdown', (e) => { if (st.mode !== 'canoe') return; cam.drags.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    canvas.addEventListener('wheel', (e) => { if (st.mode !== 'canoe') return; cam.dist = Math.min(CAM_D[1], Math.max(CAM_D[0], cam.dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: true });
  }
  if (typeof addEventListener === 'function') {
    addEventListener('pointermove', (e) => { if (st.mode !== 'canoe') return; const d = cam.drags.get(e.pointerId); if (!d) return;
      if (cam.drags.size === 2) { const [a, b] = [...cam.drags.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y); d.x = e.clientX; d.y = e.clientY; const d1 = Math.hypot(a.x - b.x, a.y - b.y);
        cam.dist = Math.min(CAM_D[1], Math.max(CAM_D[0], cam.dist * (d0 / Math.max(1, d1)))); return; }
      const k = touch ? 0.0075 : 0.0055; cam.yaw -= (e.clientX - d.x) * k; cam.pitch = Math.min(CAM_P[1], Math.max(CAM_P[0], cam.pitch + (e.clientY - d.y) * k * 0.8));
      d.x = e.clientX; d.y = e.clientY; cam.look = performance.now(); });
    const up = (e) => cam.drags.delete(e.pointerId); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  function padLook(rx, ry, dt, k = [2.8, 1.7]) { if (st.mode !== 'canoe') return; cam.yaw -= rx * k[0] * dt; cam.pitch = Math.min(CAM_P[1], Math.max(CAM_P[0], cam.pitch + ry * k[1] * dt)); cam.look = performance.now(); }
  function camBehind() { cam.yaw = st.cyaw; cam.look = 0; }
  function resetCam() { cam.yaw = st.cyaw; cam.pitch = 0.30; cam.dist = 10.5; cam.look = 0; cam.drags.clear(); }

  const nearLand = (x, z, r = SAIL.nearShore) => {
    for (let a = 0; a < 8; a++) {
      const ang = a / 8 * Math.PI * 2, d = H(x + Math.cos(ang) * r * 0.55, z + Math.sin(ang) * r * 0.55);
      if (d > -0.5) return true;
    }
    return H(x, z) > -1.2;
  };
  // [v314] the beach shelf jumps -2.0 -> +0.8 across one 4 m grid cell, so "shallow" was a < 1 m strip: probe 9 m around instead
  function canLandAshore(x, z) {
    if (H(x, z) >= -1.7) return true;
    for (const r of [3, 6, 9]) for (let a = 0; a < 12; a++) { const ang = a / 12 * Math.PI * 2; if (H(x + Math.sin(ang) * r, z + Math.cos(ang) * r) > -0.2) return true; }
    return false;
  }
  const stackEntryY=(FM.FOOT_SWIM?.seaY??.05)+(FM.FOOT_SWIM?.climb??1.6)+.30;
  const walkable = (x, z) => {
    const rock=stackAt(x,z), onStack=Number.isFinite(rock);
    if(onStack && rock>stackEntryY)return false; // step onto the shelf, never canoe up to the crown
    return (onStack?rock:FM.H(...toFoot(x,z)) )>.65 && !world?.blocked?.(x,z);
  };
  function clearStackLanding(x,z,px,pz) {
    const y=stackAt(px,pz);
    if(!Number.isFinite(y))return true; // untouched for regular beaches and berths
    const dx=px-x,dz=pz-z,steps=Math.ceil(Math.hypot(dx,dz)/.30);
    for(let i=1;i<steps;i++){
      const f=i/steps;
      if(H(x+dx*f,z+dz*f)>y+.20)return false;
    }
    return true;
  }
  // dry walkable ground near (x, z): straight ahead first, then 8 directions (nearest-to-heading preferred), out to maxR
  function findDry(x, z, yaw, maxR = 18) {
    const seen = new Set(), list = [];
    for (let k = 0; k < 8; k++) { const a = yaw + k * Math.PI / 4; list.push(a); }
    list.sort((a, b) => Math.abs(wrapA(a - yaw)) - Math.abs(wrapA(b - yaw)));
    let best = null, bs = 1e9;
    for (const a of list) { const key = Math.round(wrapA(a) * 100); if (seen.has(key)) continue; seen.add(key);
      for (let r = 1; r <= maxR; r += 1) { const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
        if (walkable(px, pz) && clearStackLanding(x,z,px,pz)) { const score = r + Math.abs(wrapA(a - yaw)) * 2.5; if (score < bs) { bs = score; best = { x: px, z: pz, yaw: a, r }; } break; } }
      if (best && Math.abs(wrapA(a - yaw)) < 1e-3) break; // straight ahead is dry: take it
    }
    return best;
  }
  // nearest shoreline heading within R (for the canoe launch), null = none
  function shoreHeading(x, z, R = 220) {
    let best = null, bd = 1e9;
    for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2;
      for (let r = 8; r <= R; r += 6) { if (H(x + Math.sin(a) * r, z + Math.cos(a) * r) > -0.2) { if (r < bd) { bd = r; best = a; } break; } } }
    return best === null ? null : { yaw: best, d: bd };
  }

  // [v314] BANKSY t1675u: no DROP ANCHOR popup (it blocked pulling up to the main dock). The ship anchors only via the existing
  // on-screen ⚓ button / Space (main.js toggleAnchor); GO TO ISLAND · CANOE shows only while anchored offshore, away from the dock.
  const nearMainDock = (s, docking) => !!s && ((s.x > 135 && s.x < 240 && Math.abs(s.z) < 95) // the main harbor dock berth corridor
    || (docking?.berths || []).some(b => Math.hypot(s.x - b.x, s.z - b.z) < 90)); // + every berth (B1..B10 run z -103..131)
  function placeFloat(dt, snap) {
    if (parts) ensureCanoe();
    const fx = Math.sin(st.cyaw), fz = Math.cos(st.cyaw), px = Math.cos(st.cyaw), pz = -Math.sin(st.cyaw), L = CANOE_DIM.bow, B = CANOE_DIM.side;
    const hC = wy(st.cx, st.cz), hF = wy(st.cx + fx * L, st.cz + fz * L), hA = wy(st.cx - fx * L, st.cz - fz * L);
    const hP = wy(st.cx + px * B, st.cz + pz * B), hS = wy(st.cx - px * B, st.cz - pz * B);
    const ty = Math.max(hC, (hF + hA) * 0.5, (hP + hS) * 0.5) + CANOE_DIM.ride;
    const tp = -Math.atan2(hF - hA, 2 * L) * 0.85, tr = Math.atan2(hP - hS, 2 * B) * 0.70;
    const k = snap ? 1 : 1 - Math.exp(-dt * 10);
    st.y += (ty - st.y) * k; st.pitch += (tp - st.pitch) * k; st.roll += (tr - st.roll) * k;
    if (st.y < ty - 0.05) st.y = ty - 0.05; // never lag under a rising crest
    mesh.position.set(st.cx, st.y + Math.sin(bobT * 2.2) * 0.02, st.cz);
    mesh.rotation.set(st.pitch + Math.sin(bobT * 1.7) * 0.012, st.cyaw, st.roll + Math.sin(bobT * 1.3) * 0.015);
  }
  // Lower the existing one-person-controlled canoe into the water at the
  // approached side; the captain stays on deck. The normal swim/board path
  // is the only way to enter it. No second inventory item or network reward.
  function deckLaunchSpot(s,docking,site){
    if(st.mode!=='sea'||!s?.alive||s.sinking||!s.anchor||
      Math.abs(s.speed||0)>.35||docking?.mode!=='sea'||nearMainDock(s,docking)||
      !site||![-1,1].includes(site.side)||!Number.isFinite(site.x+site.z))return null;
    const yaw=s.yaw||0,rx=Math.cos(yaw),rz=-Math.sin(yaw),side=site.side;
    const dx=site.x-s.x,dz=site.z-s.z;
    const across=(dx*rx+dz*rz)*side;
    const half=(s.mesh?.userData?.beam||8)*.5;
    if(across<half-2.7||across>half+5.5)return null;
    const offset=Math.max(1.9,half+1.75-across);
    const x=site.x+rx*offset*side,z=site.z+rz*offset*side;
    // Full hull and the access side stay in deep, clear water. Reject
    // crowded water, rocks and adjacent ships, rather than trying the far side.
    if(gillyBusy(x,z,5))return null;
    const blocked=swimHullAt?.(x,z);
    for(const a of [-2.8,0,2.8])for(const b of [-.85,0,.85]){
      const px=x+Math.sin(yaw)*a+rx*b,pz=z+Math.cos(yaw)*a+rz*b;
      const water=swimSurface(px,pz,s);
      if(water==null||blocked?.(px,water-.5,pz))return null;
    }
    return {x,z,yaw};
  }
  function launchFromDeck(s,docking,site){
    const p=deckLaunchSpot(s,docking,site);
    if(!p)return false;
    st.pierTrip=false;st.pierHome=null;st.pierLanding=null;st.keepMoor=false;
    st.ax=s.x;st.az=s.z;st.ayaw=s.yaw;
    st.cx=p.x;st.cz=p.z;st.cyaw=p.yaw;st.cspd=0;st.mode='afloat';st.deckLaunch=true;
    clearKeys();st.snap=true;bobT=0;
    mesh.visible=true;placeFloat(0,true);st.snap=false;
    toast('CANOE LOWERED · jump into the water and climb in');
    sfx?.coin?.();return true;
  }
  function stowDeckLaunch(s){
    if(!st.deckLaunch||st.mode!=='afloat')return false;
    st.deckLaunch=false;st.mode='sea';mesh.visible=false;clearKeys();
    if(s){s._offshore=false;s._canoeAway=false;}
    return true;
  }
  function canBoardShipFromCanoe(s,docking) {
    if (st.mode !== 'canoe' || !s?.alive || s.sinking > 0 || docking && docking.mode !== 'sea') return false;
    return (!st.pierTrip && Math.hypot(st.cx - st.ax, st.cz - st.az) < SAIL.canoeR)
      || hullDist(shipRefOf(s, st), st.cx, st.cz) <= BOARD_HULL.canoe;
  }
  function boardShipFromCanoe(s, goAboardShip, controls,docking) {
    if (!canBoardShipFromCanoe(s,docking)) return false;
    mesh.visible = false; st.deckLaunch=false; st.mode = 'sea'; st.pierTrip=false;st.pierHome=null;st.pierLanding=null; clearKeys();
    document.documentElement.classList.remove('pfp-canoe'); // ship HUD back (html.pfp-canoe hides #controls / #hint)
    if (controls) controls.enabled = true;
    try { crewF?.exit?.(); petF?.exit?.(); } catch {}
    uprightRiders();
    if (pirate?.object) pirate.object.visible = false;
    s.x = st.ax; s.z = st.az; s.yaw = st.ayaw; s.speed = 0; s.sail = 0; s.turn = 0; s.anchor = true; s._offshore = false; s._canoeAway = false;
    goAboardShip?.(); toast('BACK ABOARD · ⚓ or W to sail'); return true;
  }
  function stackMoorReach(x,z,y,bx,bz) {
    if (![x,z,y,bx,bz].every(Number.isFinite) || !inSailSea(bx,bz) || H(bx,bz)>-.05) return false;
    const dx=x-bx, dz=z-bz, span=Math.hypot(dx,dz);
    if (span>=SAIL.boardR-.10 || y>2.40) return false; // not from another high ledge
    const steps=Math.ceil(span/.30);
    // Check the visible step from the canoe in both directions; do not board
    // from behind the intervening rock or across a higher band's side.
    for(let i=1;i<steps;i++){
      const f=i/steps, h=H(bx+dx*f,bz+dz*f);
      if(h>Math.max(y,.05)+.20)return false;
    }
    return true;
  }
  const canReachBeached = W => Math.hypot(W.x-st.bx,W.z-st.bz)<SAIL.boardR
    && (!st.stackMoor || stackMoorReach(W.x,W.z,W.y,st.bx,st.bz));
  function landAshore(goAshoreAt, ship) {
    if (st.mode !== 'canoe'||st.pierTrip) return false;
    const spot = findDry(st.cx, st.cz, st.cyaw, 18) || findDry(st.cx, st.cz, st.cyaw, 30);
    if (!spot) { toast('NO BEACH HERE · paddle closer to the sand'); return false; }
    // walk the landing point back toward the canoe while still dry (short hop to the beached canoe)
    let x = spot.x, z = spot.z; const ux = Math.sin(spot.yaw), uz = Math.cos(spot.yaw);
    for (let i = 0; i < 20; i++) { const nx = x - ux * 0.5, nz = z - uz * 0.5; if (!walkable(nx, nz)) break; x = nx; z = nz; }
    // beach the canoe right at the waterline (H ≈ -0.15..+0.25) on the line between the canoe and the landing point
    let bx = st.cx, bz = st.cz;
    for (let r = 0; r <= spot.r + 0.01; r += 0.25) { const qx = st.cx + ux * r, qz = st.cz + uz * r; if (H(qx, qz) >= -0.15) { bx = qx; bz = qz; break; } bx = qx; bz = qz; }
    if (H(bx, bz) > 0.25) { bx -= ux * 0.75; bz -= uz * 0.75; }
    // The outermost dry ledge is beyond the boat limit. Keep the canoe at its
    // current legal wet approach instead of beaching it past that limit.
    const stackY = stackAt(x,z), stackMoor = Number.isFinite(stackY) && !inSailSea(bx,bz);
    if (stackMoor) {
      bx=st.cx; bz=st.cz;
      if(!stackMoorReach(x,z,stackY,bx,bz)) { toast('PADDLE ALONG THE SHELF · keep the canoe within reach'); return false; }
    }
    st.stackMoor=stackMoor;
    st.bx = bx; st.bz = bz; st.cyaw = spot.yaw + Math.PI; // beached bow faces out to sea, ready to relaunch
    st.mode = 'beached'; st.cspd = 0; clearKeys(); cam.drags.clear();
    placeBeached();
    document.documentElement.classList.remove('pfp-canoe');
    uprightRiders();
    if (ship) ship._canoeAway = true; goAshoreAt?.(x, z, spot.yaw); uprightRiders(); sfx?.coin?.(); return true;
  }
  function placeBeached() {
    if (parts) ensureCanoe();
    const g = H(st.bx, st.bz), w = wy(st.bx, st.bz);
    mesh.visible = true;
    mesh.position.set(st.bx, st.stackMoor ? w + CANOE_DIM.ride : Math.max(g + 0.08, Math.min(w + CANOE_DIM.ride, g + 0.6), 0.05), st.bz);
    mesh.rotation.set(0.06, st.cyaw, 0.04);
  }
  function boardCanoeFromShore() {
    if (st.mode !== 'beached') return false;
    st.mode = 'canoe'; st.cx = st.bx; st.cz = st.bz;
    // nudge seaward along the bow (beached facing out to sea) until there is water to paddle
    let ok = st.stackMoor;
    st.stackMoor = false;
    for (let i = 0; !ok && i < 16; i++) { const nx = st.cx + Math.sin(st.cyaw) * 1.0, nz = st.cz + Math.cos(st.cyaw) * 1.0; st.cx = nx; st.cz = nz; if (H(nx, nz) < -0.6) { ok = true; break; } }
    if (!ok) { const sh = shoreHeading(st.cx, st.cz, 40); if (sh) { st.cyaw = sh.yaw + Math.PI; for (let i = 0; i < 12 && H(st.cx, st.cz) > -0.6; i++) { st.cx += Math.sin(st.cyaw); st.cz += Math.cos(st.cyaw); } } }
    st.cspd = 0; clearKeys(); resetCam(); placeFloat(0, true);
    document.documentElement.classList.add('pfp-canoe');
    mesh.visible = true;
    boardRiders();
    toast('CANOE READY · paddle back to your ship'); return true;
  }
  // A floating canoe can be left anywhere there is clear swimming water.
  // Launch at a side of the hull, not through its floor or the nearby ship.
  // Share one live water sample across depth, hull and boarding checks.
  // Prompts and actual input still validate separately against moving ships.
  const swimSurface = (x,z,s) => {
    if(!inSailSea(x,z))return null;
    const surface=world?.water?.(x,z);
    if(!Number.isFinite(surface))return null;
    const bed=world?.ground?.(x,z);
    return Number.isFinite(bed) &&
      surface-bed>(FM.FOOT_SWIM?.depth??1.25)+.15 && !world.blocked?.(x,z) &&
      (!s?.mesh || hullDist(s,x,z)>.45) ? surface : null;
  };
  function swimExitSpot(s) {
    if(st.mode!=='canoe' || st.script || !s?.alive || s.sinking>0 || Math.abs(st.cspd)>2.2 || !world)return null;
    const rightX=Math.cos(st.cyaw),rightZ=-Math.sin(st.cyaw),frontX=Math.sin(st.cyaw),frontZ=Math.cos(st.cyaw);
    // Test the same feet-to-shoulder shell used by ordinary swimmers.
    // Prepare nearby ships lazily, once per search, after the terrain checks.
    let shipBlocked;
    const clearHull=(x,z,y)=>!shipBlocked||!shipBlocked(x,y-(FM.FOOT_SWIM?.float??1.12),z);
    for(const side of [1,-1])for(const forward of [0.55,-.55,1.55,-1.55]){
      const x=st.cx+frontX*forward+rightX*side*1.75,z=st.cz+frontZ*forward+rightZ*side*1.75;
      const edgeX=st.cx+frontX*forward+rightX*side*.87,edgeZ=st.cz+frontZ*forward+rightZ*side*.87;
      const mx=(edgeX+x)*.5,mz=(edgeZ+z)*.5;
      const y=swimSurface(x,z,s);if(y==null)continue;
      const edgeY=swimSurface(edgeX,edgeZ,s);if(edgeY==null)continue;
      const my=swimSurface(mx,mz,s);if(my==null)continue;
      if(shipBlocked===undefined)shipBlocked=swimHullAt?.(st.cx,st.cz) || null;
      if(clearHull(x,z,y)&&clearHull(edgeX,edgeZ,edgeY)&&clearHull(mx,mz,my))return {x,z,yaw:st.cyaw+side*Math.PI*.5};
    }
    return null;
  }
  function canBoardAfloat(W,s) {
    if(st.mode!=='afloat'||!W?.active||!W.swim||W.freeSwimming||W.air||W.body?.climb||W.ride||W.carryK||!s?.alive||s.sinking>0||!world)return false;
    const dx=W.x-st.cx,dz=W.z-st.cz,along=dx*Math.sin(st.cyaw)+dz*Math.cos(st.cyaw),across=dx*Math.cos(st.cyaw)-dz*Math.sin(st.cyaw);
    // Only at the side or end of this actual hull; no teleport from far away or below.
    const hullGap=Math.hypot(Math.max(0,Math.abs(along)-CANOE_DIM.len*.5),Math.max(0,Math.abs(across)-CANOE_DIM.halfBeam));
    if(hullGap>2.15)return false;
    const water=swimSurface(W.x,W.z,s);
    if(water==null||Math.abs(W.y-(water-(FM.FOOT_SWIM?.float??1.12)))>.5)return false;
    for(const t of [.25,.5,.75])if(swimSurface(W.x-dx*t,W.z-dz*t,s)==null)return false;
    return true;
  }
  function leaveCanoeToSwim(s,goSwimAt) {
    const spot=swimExitSpot(s);
    if(!spot||typeof goSwimAt!=='function')return false;
    if(goSwimAt(spot.x,spot.z,spot.yaw)===false)return false;
    st.mode='afloat';st.cspd=0;clearKeys();cam.drags.clear();uprightRiders();
    document.documentElement.classList.remove('pfp-canoe');mesh.visible=true;lockShip(s);
    toast('IN THE WATER · climb back into the canoe from its side');
    return true;
  }
  function boardCanoeFromWater(s,W,walkerExit) {
    if(!canBoardAfloat(W,s)||typeof walkerExit!=='function')return false;
    walkerExit();st.deckLaunch=false;st.mode='canoe';s._canoeAway=true;st.cspd=0;clearKeys();resetCam();st.snap=true;
    document.documentElement.classList.add('pfp-canoe');mesh.visible=true;placeFloat(0,true);st.snap=false;
    boardRiders();
    lockShip(s);toast('BACK IN THE CANOE');return true;
  }
  function recallShip(s, docking, controls, station=null) {
    if(station && (!station.target || !docking?.isFree(station.target))){toast('ALL LOCAL BERTHS TAKEN');return false;}
    if (!s?.alive || !docking) return false;
    // clear canoe / offshore
    mesh.visible = false; st.deckLaunch=false; st.mode = 'sea'; st.pierTrip=false;st.pierHome=null;st.pierLanding=null; s._offshore = false; s._canoeAway = false; s.anchor = false; clearKeys(); uprightRiders();
    document.documentElement.classList.remove('pfp-canoe');
    if (controls) controls.enabled = true;
    // if we were canoeing (not on foot), stow crew/pet back off the canoe
    if (!document.documentElement.classList.contains('pfp-onfoot')) {
      try { crewF?.exit?.(); petF?.exit?.(); } catch {}
      if (pirate?.object) pirate.object.visible = false;
    }
    let b = station?.target || docking.spawnPick?.();
    if (!b && docking.berths) b = docking.berths.find(q => !q.remote && !docking.takenBy?.(q.id));
    if (b) { docking.moor(s, b); toast(`SHIP RETURNED TO BERTH ${berthLabel(b)}`); sfx?.coin?.(); return true; }
    // fallback: park just off the harbor mouth
    s.x = 40; s.z = 0; s.yaw = Math.PI / 2; s.speed = 0; s.sail = 0;
    toast('SHIP RETURNED OFF THE HARBOR'); sfx?.coin?.(); return true;
  }
  function clearAll(s, controls) {
    for(const p of stations){if(p.spare)p.spare.visible=false;p.clear=1;p.poll=0;}
    mesh.visible = false; st.deckLaunch=false; st.mode = 'sea'; st.script = false; st.stackMoor = false; st.pierTrip=false;st.pierHome=null;st.pierLanding=null; clearKeys(); uprightRiders();
    if (s) { s._offshore = false; s._canoeAway = false; }
    document.documentElement.classList.remove('pfp-canoe');
    if (controls) controls.enabled = true;
    if (!document.documentElement.classList.contains('pfp-onfoot')) {
      try { crewF?.exit?.(); petF?.exit?.(); } catch {}
      if (pirate?.object) pirate.object.visible = false;
    }
  }

  // Keep the paddling speed relative to the water. The current moves an
  // occupied river canoe without driving the paddles, steering or dismount limit.
  const drift={x:0,z:0};
  function pierSteer(dt,turn,want) {
    if (!(dt>0)) return;
    dt=Math.min(dt,.2);
    const y=st.snap?wy(st.cx,st.cz):st.y;
    drift.x=drift.z=0;
    world?.current?.(st.cx,st.cz,y,drift);
    const flow=Math.hypot(drift.x,drift.z);
    if(!turn&&!flow&&!want&&!st.cspd)return;
    // Bound bow travel as well as centre travel during a slow frame.
    const vmax=Math.max(Math.abs(st.cspd),Math.abs(want))+flow+2.1*Math.abs(turn);
    const steps=Math.max(1,Math.ceil(vmax*dt/.46)), h=dt/steps;
    const response=-Math.expm1(-3*h);
    for(let i=0;i<steps;i++){
      const yaw=wrapA(st.cyaw-turn*h);
      const delta=(want-st.cspd)*response;
      const travel=want*h-delta/3; // exact integral of the 3/s paddle response
      st.cspd+=delta;
      if(!want&&Math.abs(st.cspd)<.001)st.cspd=0;
      const px=st.cx+Math.sin(yaw)*travel,pz=st.cz+Math.cos(yaw)*travel;
      const x=px+drift.x*h,z=pz+drift.z*h;
      if(pierHullFits(x,z,yaw)){
        st.cx=x;st.cz=z;st.cyaw=yaw;
      }else if(flow>0&&travel!==0&&pierHullFits(px,pz,yaw)){
        // A cross-current against a piling must still let the player back out.
        st.cx=px;st.cz=pz;st.cyaw=yaw;
      }else{
        if(turn&&pierHullFits(st.cx,st.cz,yaw))st.cyaw=yaw;
        st.cspd*=.2;
        break;
      }
    }
  }
  function canoeSteer(dt, input) {
    if (st.mode !== 'canoe') return;
    const { f = 0, s = 0, run = false } = input || {};
    const want = f > 0.05 ? (run ? SAIL.canoeSpd[1] : SAIL.canoeSpd[0]) * f : f < -0.05 ? SAIL.canoeRev * f : 0;
    if(st.pierTrip)return pierSteer(dt,s*1.8,want);
    st.cyaw = wrapA(st.cyaw - s * 1.8 * dt); // D / stick right = turn right (yaw decreases, same as the ship's helm)
    st.cspd += (want - st.cspd) * Math.min(1, dt * 3);
    let nx = st.cx + Math.sin(st.cyaw) * st.cspd * dt, nz = st.cz + Math.cos(st.cyaw) * st.cspd * dt;
    // don't drive up onto dry land
    if (H(nx, nz) > -0.05) { st.cspd *= 0.2; nx = st.cx; nz = st.cz; }
    [nx, nz] = clampSail(nx, nz);
    st.cx = nx; st.cz = nz;
  }

  function lockShip(s) {
    if(st.pierTrip&&st.keepMoor){s._canoeAway=true;return;}
    s.x = st.ax; s.z = st.az; s.yaw = st.ayaw; s.speed = 0; s.sail = 0; s.turn = 0; s.anchor = true; s._offshore = true;
  }
  function tick(dt, { s, joy, camera, controls, pirateObj } = {}) {
    if (st.mode !== 'canoe') { st.v8Phase=null; if(pirate?.object?.userData?.rowPower)pirate.object.userData.rowPower=0; }
    bobT += dt;
    if (parts && st.mode === 'sea' && !transferBusy?.()) {
      const cam = camera?.position;
      // Begin outside Gilly's 125 m display range, or during an offshore
      // anchoring maneuver. No build on the way into an ordinary berth.
      if ((s?.anchor && !s._safe) || (cam && stations.some(p=>Math.hypot(cam.x-p.x,cam.z-p.z)<(p.id==='gilly'?170:110)))) prepareCanoe();
    }
    if(st.mode==='afloat'&&(!s?.alive||st.deckLaunch&&s.sinking>0))clearAll(s,controls);
    if ((st.mode === 'canoe' || st.mode === 'beached' || st.mode === 'afloat') && s) lockShip(s); // locked only while you are off the ship
    if (st.mode === 'canoe') {
      if (!st.script) {
        const K = keys;
        let f = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0);
        let side = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0);
        let run = !!(K.ShiftLeft || K.ShiftRight);
        if (joy?.on && Math.hypot(joy.x, joy.y) > 0.12) { f = -joy.y; side = joy.x; run = Math.hypot(joy.x, joy.y) > 0.88; }
        canoeSteer(dt, { f, s: side, run });
      }
      updatePierSupplies(dt,camera);
      mesh.visible = true;
      placeFloat(dt, st.snap); st.snap = false;
      // paddle stroke: fore-aft swing + outward dip while moving; rest cleanly when idle
      const moving = Math.abs(st.cspd) > 0.35;
      const cadence = 2.2 + Math.abs(st.cspd) * 0.45;
      const motion=pirate?.viewLook?.v4?.motionV8;
      let phase=bobT*cadence;
      if(motion?.eligible()){
        st.v8Phase=((st.v8Phase??phase)+(moving?dt*cadence:0))%(2*Math.PI);
        phase=st.v8Phase;pirate.object.userData.rowCycle=phase;pirate.object.userData.rowPower=moving?Math.min(1,Math.abs(st.cspd)/2):0;
      } else st.v8Phase=null;
      const swing = moving ? Math.sin(phase) * 0.72 : Math.sin(bobT * 0.7) * 0.06;
      const dip = moving ? 0.18 + Math.abs(Math.sin(phase)) * 0.22 : 0.08;
      if (pL) { pL.rotation.x = swing; pL.rotation.z = -0.55 - dip; }
      if (pR) { pR.rotation.x = -swing; pR.rotation.z = 0.55 + dip; }
      // seat pirate + crew + pet INSIDE the hollow canoe with its full transform (yaw + pitch + roll + position)
      // benches at local z = -1.65, -0.55, +0.55, +1.55; floor y ≈ 0.16
      // One current hull transform serves every rider. The renderer updates
      // the oars and hull parts normally, without another full tree walk.
      mesh.updateWorldMatrix(true,false);
      if (pirateObj) seatCanoeRider(pirate, mesh, 0.55, dt,true);
      const crew = crewF?.list || [];
      const crewZ = CANOE_CREW_BENCHES;
      for (let i = 0; i < crew.length; i++) {
        const c = crew[i];
        if (i >= Math.min(st.crewN, crewZ.length)) { c.p.object.visible = false; continue; }
        seatCanoeRider(c.p, mesh, crewZ[i], dt,true);
      }
      if (petF?.seatCanoe){
        const data=pirate?.figure?.userData;
        petF.seatCanoe(st,data?.v4,data?.gear?.parrot??initialPet);
      }else if (!petF?.mesh) {
        try { petF?.update?.(0, { x: st.cx, z: st.cz, yaw: st.cyaw }, { pirateObj: pirate?.object, petId: getLocalGear()?.parrot || 'none' }); } catch {}
      }
      const pet=petF?.mesh||petF?.object;
      if(pet){
        pet.visible=true;pet.rotation.order='YXZ';
        pet.position.set(0,.40,1.60).applyMatrix4(mesh.matrixWorld);
        pet.quaternion.copy(mesh.quaternion);
      }
      // camera: drag / wheel / pinch look, drifting back behind the canoe while paddling
      if (moving && !cam.drags.size && performance.now() - cam.look > 1200) cam.yaw += wrapA(st.cyaw - cam.yaw) * Math.min(1, dt * 1.4);
      if (camera && controls && !st.script) {
        const cp = Math.cos(cam.pitch), by = st.y;
        let dist = cam.dist;
        // never put the camera inside the anchored ship's hull: pull in, then lift over the deck if still inside
        const inShip = (x, z) => { if (!s?.mesh) return false; const ud = s.mesh.userData || {}, hl = (ud.len || 30) * 0.5 + 2, hb = (ud.beam || 8) * 0.5 + 2, dx = x - s.x, dz = z - s.z;
          const f = dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw), l = dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw); return Math.abs(f) < hl && Math.abs(l) < hb; };
        while (dist > 4 && inShip(st.cx - Math.sin(cam.yaw) * dist * cp, st.cz - Math.cos(cam.yaw) * dist * cp)) dist -= 0.5;
        let px = st.cx - Math.sin(cam.yaw) * dist * cp, pz = st.cz - Math.cos(cam.yaw) * dist * cp, py = by + 1.6 + Math.sin(cam.pitch) * dist + 1.0;
        if (inShip(px, pz)) py = Math.max(py, (s.y || 0) + 14);
        py = Math.max(py, wy(px, pz) + 2.0);
        camera.position.set(px, py, pz);
        camera.lookAt(st.cx, by + 1.15, st.cz);
        return true; // camera owned
      }
    } else if(st.mode==='afloat'){
      updatePierSupplies(dt,camera);
      // The empty canoe retains its last position and floats on the swell.
      // Do not animate the seated captain, steal swim input or own the camera.
      mesh.visible=true;placeFloat(dt,st.snap);st.snap=false;
    } else if (st.mode === 'beached') {
      updatePierSupplies(dt,camera);
      if(st.pierTrip)placeFloat(dt,st.snap);else placeBeached();
    } else {
      updatePierSupplies(dt,camera);
      mesh.visible = false;
    }
    return st.mode === 'canoe';
  }
  // the canoe's water cap for the ocean shader (main.js uHulls / uHullY): same layout as main.js hullCap()
  // { x, z, yaw, len, capY (cap height at the hull centre, the shader subtracts 0.3), slopeZ (dY per m forward), slopeX (dY per m to +X), halfBeam, speed }
  function hullCap() {
    if (!mesh.visible || (st.mode !== 'canoe' && st.mode !== 'beached' && st.mode !== 'afloat')) return null;
    const x = mesh.position.x, z = mesh.position.z, pitch = mesh.rotation.x, roll = mesh.rotation.z;
    return { x, z, yaw: mesh.rotation.y, len: CANOE_DIM.len, capY: mesh.position.y + CANOE_DIM.capLift, slopeZ: Math.tan(-pitch), slopeX: Math.tan(roll), halfBeam: CANOE_DIM.halfBeam, speed: st.mode === 'canoe' ? st.cspd : 0 };
  }

  function prompts({ s, onFoot, W, docking }) {
    if (!SAIL_ALL) return onFoot && W && st.mode === 'sea' && s?.alive && !(s.sinking > 0) && docking?.mode === 'sea' && hullDist(s, W.x, W.z) <= BOARD_HULL.foot ? { a: { label: 'RETURN TO SHIP', key: 'E', primary: true, tag: 'boardShipSwim' }, b: null } : null; // [board-anywhere] &sailall=0 too
    // canoe mode: GO TO ISLAND and BOARD SHIP can both show
    if (st.mode === 'canoe') {
      const pier=st.pierTrip?pierLandingSpot(docking):null;
      const nearShore = st.pierTrip?!!pier:canLandAshore(st.cx, st.cz, st.cyaw);
      const nearShip = canBoardShipFromCanoe(s,docking);
      const ashore=pier?'STEP ASHORE · '+pier.label:'GO TO ISLAND', ashoreTag=pier?'landPier':'land';
      const swim=swimExitSpot(s)?{label:'GET OUT · SWIM',tag:'leaveCanoeSwim'}:null;
      if (nearShore && nearShip) return { a: { label: ashore, key: 'E', primary: true, tag: ashoreTag }, b: { label: 'RETURN TO SHIP', key: 'Q', tag: 'boardShip' }, c:swim&&{...swim,key:'H'} };
      if (nearShore) return { a: { label: ashore, key: 'E', primary: true, tag: ashoreTag }, b: swim&&{...swim,key:'Q'} };
      if (nearShip) return { a: { label: 'RETURN TO SHIP', key: 'E', primary: true, tag: 'boardShip' }, b: swim&&{...swim,key:'Q'} };
      return { a: swim?{...swim,key:'E',primary:true}:{ label:Math.abs(st.cspd)>2.2?'SLOW DOWN TO SWIM':'PADDLE TO SHORE (WASD)', disabled: true }, b: null };
    }
    if(onFoot&&canBoardAfloat(W,s))return {a:{label:'CLIMB INTO CANOE',key:'E',primary:true,tag:'boardCanoeWater'},b:null};
    const supply=onFoot&&reachSupply(W,s);
    if(supply)return {a:{label:'BOARD CANOE · '+supply.label,key:'E',primary:true,tag:supply.tag},b:null};
    const pierReach=W?.active&&!W.swim&&!W.air&&!W.ride&&!W.carryK&&st.pierLanding&&
      Math.abs(W.y-st.pierLanding.y)<.65&&Math.hypot(W.x-st.pierLanding.x,W.z-st.pierLanding.z)<3.5;
    if(st.mode==='beached'&&onFoot&&st.pierTrip&&pierReach)return {a:{label:'BOARD CANOE',key:'E',primary:true,tag:'boardPierCanoe'},b:null};
    // on foot near beached canoe
    if (st.mode === 'beached' && !st.pierTrip && onFoot && W && canReachBeached(W))
      return { a: { label: 'BOARD CANOE', key: 'E', primary: true, tag: 'boardCanoeShore' }, b: null };
    // [board-anywhere] on foot (shore, rocks, a pier) or swimming within BOARD_HULL.foot of your un-moored ship's hull, canoe out or not
    if (onFoot && W && s?.alive && !(s.sinking > 0) && (!docking || docking.mode === 'sea') && hullDist(shipRefOf(s, st), W.x, W.z) <= BOARD_HULL.foot)
      return { a: { label: 'RETURN TO SHIP', key: 'E', primary: true, tag: 'boardShipSwim' }, b: null };
    // swimming to canoe / ship
    if (onFoot && W?.swim) {
      if (st.mode === 'beached' && !st.pierTrip && canReachBeached(W))
        return { a: { label: 'BOARD CANOE', key: 'E', primary: true, tag: 'boardCanoeShore' }, b: null };
    }
    // harbor recall: on foot, ship not at a berth
    if (onFoot && W && docking && s?.alive && docking.mode === 'sea' && st.mode !== 'canoe') {
      const berths = docking.berths || [];
      const local=recallAt(docking,W);
      if(local && local.port==='crimson'){
        const a=local.target?{label:'RETURN SHIP TO DOCK',key:'E',primary:true,tag:'recall'}:
          {label:'ALL BERTHS TAKEN',disabled:true};
        return {a,b:null};
      }
      let near = null;
      for (const b of berths) {
        if (!b.remote && Math.hypot(W.x - b.ashore.x, W.z - b.ashore.z) < 6) { near = b; break; }
      }
      // also boardwalk waterfront: near any berth within 14 m of quay line
      if (!near) for (const b of berths) {
        if (!b.remote && Math.hypot(W.x - b.x, W.z - b.z) < 14) { near = b; break; }
      }
      if (near && !(docking.berth && docking.mode === 'docked'))
        return { a: { label: 'RETURN SHIP TO DOCK', key: 'E', primary: true, tag: 'recall' }, b: null };
    }
    return null;
  }

  function act(tag, ctx) {
    const { s, controls, goAshoreAt, goSwimAt, goAboard, docking, walkerExit, walkerEnter, walker } = ctx || {};
    if(tag==='leaveCanoeSwim')return leaveCanoeToSwim(s,goSwimAt);
    if(tag==='boardCanoeWater')return boardCanoeFromWater(s,walker?.w,walkerExit);
    if(tag==='boardGilly'||tag==='boardWestCanoe')return boardSupply(tag,walker?.w,s,docking,controls,walkerExit);
    if(tag==='landPier')return landPier(docking,goAshoreAt);
    if(tag==='boardPierCanoe'){
      const W=walker?.w,land=st.pierLanding;
      if(!s?.alive||s.sinking>0||st.mode!=='beached'||!st.pierTrip||!land||typeof walkerExit!=='function'||
         !W?.active||W.swim||W.air||W.ride||W.carryK||Math.abs(W.y-land.y)>=.65||Math.hypot(W.x-land.x,W.z-land.z)>=3.5||
         !pierHullFits(st.cx,st.cz,st.cyaw))return false;
      enterPierCanoe(s,controls,walkerExit);return true;
    }
    if (tag === 'boardShip') {
      return boardShipFromCanoe(s, () => { goAboard?.(true); }, controls,docking);
    }
    if (tag === 'boardShipSwim') {
      const W=walker?.w;
      if(!s?.alive||s.sinking>0||docking?.mode!=='sea'||!W?.active||W.air||W.ride||
        walker.freeSwim?.active||hullDist(shipRefOf(s,st),W.x,W.z)>BOARD_HULL.foot)return false;
      const away = (st.mode === 'canoe' || st.mode === 'beached' || st.mode === 'afloat') && Number.isFinite(st.ax); // [board-anywhere] only an anchored-away ship snaps back to its anchor
      clearAll(s, controls); if (away) { s.x = st.ax; s.z = st.az; s.yaw = st.ayaw; } s.speed = 0; s.sail = 0; s.anchor = true; s._offshore = false; s._canoeAway = false; st.mode = 'sea';
      uprightRiders(); goAboard?.(true); return true;
    }
    if (tag === 'land') return landAshore((x, z, yaw) => { goAshoreAt?.(x, z, yaw); }, s); // goAshoreAt enters crew + pet itself
    if (tag === 'boardCanoeShore') {
      if(st.pierTrip)return false;
      if(st.stackMoor && (!walker?.w || !canReachBeached(walker.w))) return false;
      walkerExit?.(); return boardCanoeFromShore();
    }
    if (tag === 'recall') {
      const hit=recallAt(docking,walker?.w);
      if(hit?.port==='crimson') {
        if(!s?.alive||docking.mode!=='sea')return false;
        return recallShip(s,docking,controls,hit);
      }
      return recallShip(s,docking,controls);
    }
    return false;
  }

  // Silent, camera-free helpers for the harbor tutorial canoe cutscene. Restore with tutRestore.
  function sideOff(s) {
    const yaw = s.yaw, rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const off = Math.max(6.5, (s.mesh?.userData?.beam || 8) * 0.5 + 4.5);
    const sideScore = (sd) => { const x = s.x + rx * off * sd, z = s.z + rz * off * sd; if (H(x, z) > -1.0) return 1e9;
      for (let r = 10; r <= 220; r += 10) if (H(s.x + rx * r * sd, s.z + rz * r * sd) > -0.2) return r; return 500; };
    const side = sideScore(1) <= sideScore(-1) ? 1 : -1;
    return { x: s.x + rx * off * side, z: s.z + rz * off * side, side };
  }
  function tutDeploy(s, docking, { x, z, yaw } = {}) {
    if (!s?.alive) return false;
    try { docking?.release?.(); } catch {}
    st.script = true; clearKeys();
    s.x = x; s.z = z; s.yaw = yaw; s.speed = 0; s.sail = 0; s.turn = 0; s.anchor = true;
    st.ax = s.x; st.az = s.z; st.ayaw = s.yaw; s._offshore = true;
    const off = sideOff(s);
    st.cx = off.x; st.cz = off.z;
    const sh = shoreHeading(st.cx, st.cz, 220);
    st.cyaw = sh ? sh.yaw : yaw; st.cspd = 0; st.mode = 'canoe'; s._canoeAway = true;
    resetCam(); st.snap = true; bobT = 0;
    mesh.visible = true; placeFloat(0, true); st.snap = false;
    document.documentElement.classList.add('pfp-canoe');
    try {
      crewF?.enter?.();
      const seat = { x: st.cx, z: st.cz, yaw: st.cyaw };
      petF?.enter?.(seat);
      petF?.update?.(0, seat, { pirateObj: pirate?.object, petId: getLocalGear()?.parrot || 'none' });
    } catch {}
    return true;
  }
  function tutPlace(x, z, yaw, spd = 0) {
    ensureCanoe();
    st.script = true; st.mode = 'canoe'; st.cx = x; st.cz = z;
    if (Number.isFinite(yaw)) st.cyaw = yaw;
    st.cspd = spd; mesh.visible = true;
    document.documentElement.classList.add('pfp-canoe');
  }
  function tutBeach(x, z, yaw) {
    st.script = true; st.mode = 'beached'; st.bx = x; st.bz = z; st.cx = x; st.cz = z;
    if (Number.isFinite(yaw)) st.cyaw = yaw;
    st.cspd = 0; placeBeached();
    document.documentElement.classList.remove('pfp-canoe');
    uprightRiders();
  }
  function tutRelaunch() {
    if (st.mode !== 'beached') return false;
    st.script = true; st.mode = 'canoe'; st.cx = st.bx; st.cz = st.bz; st.cspd = 0;
    for (let i = 0; i < 16; i++) {
      const nx = st.cx + Math.sin(st.cyaw) * 1.0, nz = st.cz + Math.cos(st.cyaw) * 1.0;
      st.cx = nx; st.cz = nz; if (H(nx, nz) < -0.6) break;
    }
    resetCam(); placeFloat(0, true);
    document.documentElement.classList.add('pfp-canoe');
    mesh.visible = true;
    try { crewF?.enter?.(); petF?.enter?.({ x: st.cx, z: st.cz, yaw: st.cyaw }); } catch {}
    return true;
  }
  function tutBoardShip(s) {
    st.script = true;
    mesh.visible = false; st.deckLaunch=false; st.mode = 'sea'; st.cspd = 0; clearKeys();
    document.documentElement.classList.remove('pfp-canoe');
    try { crewF?.exit?.(); petF?.exit?.(); } catch {}
    uprightRiders();
    if (pirate?.object) pirate.object.visible = false;
    if (s) {
      s.x = st.ax; s.z = st.az; s.yaw = st.ayaw; s.speed = 0; s.sail = 0; s.turn = 0;
      s.anchor = true; s._offshore = false; s._canoeAway = false;
    }
  }
  function tutRestore(s, docking, snap, controls) {
    st.script = false;
    clearAll(s, null);
    if (s && snap) {
      s.x = snap.sx; s.z = snap.sz; s.yaw = snap.syaw;
      s.speed = 0; s.sail = 0; s.turn = 0; s.anchor = !!snap.anchor;
      s._offshore = false; s._canoeAway = false;
    }
    try {
      if (snap?.dockMode === 'docked' && snap.berth && docking?.moor && s) docking.moor(s, snap.berth);
    } catch {}
    if (controls) controls.enabled = false;
  }

  return {
    get mode() { return st.mode; },
    get state() { return st; },
    get keys() { return keys; },
    get cam() { return cam; },
    mesh, nearMainDock, tick, prompts, act, clearAll, recallShip, onKey, clearKeys, padLook, camBehind, hullCap,
    deckLaunchSpot, launchFromDeck, stowDeckLaunch,
    canLandAshore, findDry, nearLand, inSailSea, clampSail,
    tutDeploy, tutPlace, tutBeach, tutRelaunch, tutBoardShip, tutRestore,
  };
}
