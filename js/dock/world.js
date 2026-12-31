import {SUMMIT,summitOutletCurrent,landingHeight} from '../island/summit.js';
import { setWalkFrame } from '../island/libTex.js';
import { lagoonTreasureAt } from './deepTreasure.js';
import { ADM } from '../adminState.js';
import { SAIL_ALL, inSailSea } from './canoe.js';
import { createOpenSeabed } from '../dive/seabedLight.js';
import {createEastLanding} from '../island/eastLanding.js';
import { createCaveWeather } from '../weatherRoofs.js';
import { attachHarborHolidayTree, HARBOR_HOLIDAY_SITE } from '../island/harborHolidayTree.js';
import { hit as tavernHit, clipBoom as tavernBoom, tavernRoofFloor, tavernRoofBlock, tavernRoofCeiling } from '../tavern/layout.js';
import { tavernCameraNear, clipTavernJambs } from '../tavern/cameraLens.js';
import {createTavernExterior} from '../tavern/exterior.js';
import { createHarborShelter } from './weatherShelter.js';
import { createSurfaceShelter } from '../island/surfaceShelter.js';
import { createOutdoorWeather, surfaceWeatherMaterial } from '../island/surfaceWeather.js';
import {HILL_PLACES,squadHall} from '../island/hillStreet.js';
import {CASINO_KIT} from '../island/casino.js';
import {createIndoorWalls} from './indoorWalls.js';
import {strongholdCameraFraction} from '../island/areas/pillyStronghold.js';
// [Emerly] PUMPFUN PIRATES: builds the walkable harbor world for a layout (js/dock/layout.js) inside the GAME scene:
// the main island with Raul's coast town (js/island/foot.js coast mode, placed by the layout's frame) plus berth markers. Exposes the walk API in harbor coordinates (ground / blocked / interact).
import * as THREE from 'three';
import * as SeaLife from '../seaLife.js';
import { waveHeight, tidalSurface } from '../ocean.js'; // [v348] t1833u: swimmers ride the live swell
import { toon } from '../toon.js';
import { makeAtlas } from '../island/art.js';
import { islandSurface, grassMaterial } from '../island/look.js';
import * as ShoreLook from '../island/look.js';
import { addPaintStands, paintStandBlocked } from './paintStand.js';
import { Kit, M, outlineMaterial } from '../island/kit.js';
import { loadTownKit, loadNatureKit } from '../island/townkit.js';
import { freezeStatic, retainHarborTransforms } from '../opt.js'; // [Emerly perf-v304]
import { upgradeRiver, mouthSink, mouthSea } from '../island/riverWater.js';
import { createRiverCurrent } from '../island/riverCurrent.js';
import * as LH_CLIMB from './lighthouseClimb.js';
import {towerClimb,towerFloor} from '../island/areas/roostSite.js';
import { ledgeMantle,edgeActions } from './ledgeMantle.js';
import {createTradeRoofWalk} from '../island/tradeRoofWalk.js';
import {TRADE_ROW_ON} from '../island/tradeConfig.js';
import { fortCameraFraction, fortMantleFloor } from '../island/areas/fort.js';
import { CAM_ROOMS, HQ_PLAZA_CLEAR, LAMPS } from '../island/plazaTown.js'; // [clothes-aaa] indoor camera boxes (walk-in shops) // [clean-water] AAA river/lagoon/falls (&riverfx=0 = old)

const GOLD = 0xffc93c;
// The map's terrain grid does not encompass the entire legal sailing disc.
// Only deep, unblocked ocean can be swum in beyond that grid; preserve dry
// borders, solid objects, legacy restricted sailing, decks and rock shelves.
// A shallow-draft boat can follow the actual raised freshwater surface and
// pass under sufficiently high structures, but never through dry ground.
export function createCanoeHydro({FM,toF,foot,water,deckAt,isLighthouse=()=>false,restoreLayer=()=>null}) {
  return function canoeHydro(x,z,probe=false) {
    if (isLighthouse(x,z)) return null;
    const [fx,fz]=toF(x,z), still=foot.waterAt?.(fx,fz);
    if (!Number.isFinite(still)) return null;
    const surface=water(x,z)??still;
    if (!probe) return surface;
    const bed=FM.H(fx,fz);
    if (still-bed<.68) return null;
    foot.setLayer?.(still);
    try {
      const floor=Math.max(deckAt(x,z)??-Infinity,foot.groundAt(fx,fz));
      if (floor>=still-.35&&floor<still+2.18) return null;
      if (FM.hitCollider(fx,fz,.32)) return null;
    } finally { foot.setLayer?.(restoreLayer()); }
    return surface;
  };
}

export function openSeaOutsideTerrain(FM,hx,hz,fx,fz) {
  if(!SAIL_ALL||typeof FM.insideTerrainWalkGrid!=='function'||FM.insideTerrainWalkGrid(fx,fz)||
      !inSailSea(hx,hz)||FM.hitCollider?.(fx,fz))return false;
  const sample={};
  const water=FM.waterAt(fx,fz,sample),bed=FM.H(fx,fz);
  return sample.k==='sea'&&Number.isFinite(water)&&Number.isFinite(bed)&&water-bed>FM.FOOT_SWIM.depth+.15;
}



// foot.js terrain chunks carry two-sided skirts whose bottom vertices end up with zero normals (computeVertexNormals cancels them):
// normalize(0) = NaN in the lighting, and High's bloom smears one NaN pixel over the whole frame (black screen in the game).
// Guard it in our copy of the surface material (no foot.js edit): a zero normal reads as straight up.
function nanSafe(m) {
  const base = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => { base.call(m, s, r);
    const fix = 'vec3 nfix = dot(normal, normal) < 1e-12 ? vec3(0.0, 1.0, 0.0) : normal;\n';
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', fix + 'vec3 objectNormal = nfix;\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3( tangent.xyz );\n#endif')
      .replace('vON = normal;', 'vON = nfix;'); };
  m.customProgramCacheKey = () => key.call(m) + '_dk';
}

// Some meshes in the harbor share normal buffers (including cloned props).
// Only the first eligible mesh has to sanitize a given attribute. Keep the
// attribute API for interleaved, packed and normalized vertex formats.
export function repairHarborNormals(root, mats, shoreTerrain) {
  const seen = new Set();
  root.traverse(o => {
    if (!o.isMesh) return;
    // The High coast's Crown Stair is now a separate visual section. Its
    // ordinary coast material is restored to base toon, but retain the
    // normal repair which was applied before the visual split.
    const splitCoast=o.material===mats.toon&&o.name==='island_toon'&&o.parent?.name==='foot_coast'&&o.parent.children.some(m=>m.userData.visualSection==='crown_stair');
    if ((o.material === mats.toon&&!splitCoast) || o.material === mats.sway || o.material === shoreTerrain) return;
    const n = o.geometry?.attributes?.normal;
    if (!n || seen.has(n)) return;
    seen.add(n);
    let fixed = false;
    if (n.itemSize === 3 && !n.isInterleavedBufferAttribute && !n.normalized && n.array instanceof Float32Array) {
      const a = n.array;
      for (let i = 0; i < a.length; i += 3) {
        if (Math.abs(a[i]) + Math.abs(a[i+1]) + Math.abs(a[i+2]) > 1e-6) continue;
        a[i] = a[i+2] = 0;
        a[i+1] = 1;
        fixed = true;
      }
    } else {
      for (let i = 0; i < n.count; i++) {
        if (Math.abs(n.getX(i)) + Math.abs(n.getY(i)) + Math.abs(n.getZ(i)) > 1e-6) continue;
        n.setXYZ(i, 0, 1, 0);
        fixed = true;
      }
    }
    if (fixed) n.needsUpdate = true;
  });
}

// Entering/exiting the real cave is possible through the portal. Stop the
// third-person boom at solid limestone instead of letting the new outer
// shell hide a player inside. In the mouth, keep outside boom poses that
// genuinely look straight through the opening.
function skullCameraFraction(ax, ay, az, bx, by, bz) {
  if (Math.abs(ax)>6.5 || ay<0 || ay>7 || az < -12.5 || az > 6.02) return 1;
  if (az>5.4 && (Math.abs(ax)>3 || ay>3.35)) return 1;
  const dx=bx-ax, dy=by-ay, dz=bz-az;
  let t=1;
  if (dx!==0 && Math.abs(bx)>6.13) t=Math.min(t,(Math.sign(bx)*6.13-ax)/dx);
  if (dy>0 && by>6.65) t=Math.min(t,(6.65-ay)/dy);
  if (dy<0 && by<.37) t=Math.min(t,(.37-ay)/dy);
  if (dz<0 && bz< -12.13) t=Math.min(t,(-12.13-az)/dz);
  if (dz>0 && bz>5.04) {
    const a=Math.min(1,Math.max(0,(5.04-az)/dz)), b=Math.min(1,Math.max(0,(6.08-az)/dz));
    const clear=k=>Math.abs(ax+dx*k)<2.64 && ay+dy*k>.37 && ay+dy*k<3.03;
    if (!clear(a) || !clear(b)) t=Math.min(t,a);
  }
  return Math.max(0,t);
}
// Timber rails above the swell and clear brass rungs underneath. Keep
// the deck itself free of ladder-emblem plates. These are art in the
// existing dock hardware batch, not new blocking geometry.
export function addBerthRecoveryArt(kit, L, seaY) {
  const [x,z] = L.rung, [ox,oz] = L.out;
  const y = L.yTop, yaw = Math.atan2(ox,oz), bottom = seaY-1.30;
  // Place each rectangular part in the ladder's shared lateral/outward frame.
  const part = (cx,cz,u,dy,v,w,h,d,color) => kit.add(new THREE.BoxGeometry(w,h,d),color,{
    m:M(cx+oz*u+ox*v,y+dy,cz-ox*u+oz*v,yaw),mat:0,outline:false
  });
  const timber=0x584234, strap=0x8d6e43, brass=0xe7b364;
  for(const u of [-.40,.40]){
    part(x,z,u,(bottom-y+.44)*.5,0,.105,y+.44-bottom,.115,timber);
    part(x,z,u,.43,-.19,.112,.1,.49,strap);
    part(x,z,u,.20,-.38,.112,.45,.116,timber);
    part(x,z,u,-.29,-.11,.124,.10,.30,strap);
    part(x,z,u,-1.28,-.1,.124,.10,.30,strap);
  }
  // Keep the pose phase anchored at the same datum as the actual rungs.
  for(let h=seaY-1.0;h<=y-.07;h+=.32)part(x,z,0,h-y,0,.82,.083,.11,brass);
}

// Walker substeps, crew, pets and the camera all sample the same static harbor
// decks. Bin them once by conservative world bounds, then retain the exact
// oriented floor tests and highest-surface rule for overlapping piers.
export function createHarborDeckLookup(decks, layer=()=>null) {
  const cells = new Map();
  const cell = v => Math.floor(v / 16);
  const key = (i, j) => i * 65536 + j;
  function addDeck(src) {
    const d = { ...src, c: Math.cos(src.yaw), s: Math.sin(src.yaw) };
    const section = d.section;
    // Splayed joins have offset edges instead of a centered half-width.
    const w = section ? Math.max(Math.abs(section.minA), Math.abs(section.minB),
      Math.abs(section.maxA), Math.abs(section.maxB)) : d.hw;
    const rx = Math.abs(d.s) * d.hl + Math.abs(d.c) * w + .001;
    const rz = Math.abs(d.c) * d.hl + Math.abs(d.s) * w + .001;
    for (let i = cell(d.x - rx); i <= cell(d.x + rx); i++) {
      for (let j = cell(d.z - rz); j <= cell(d.z + rz); j++) {
        const k = key(i, j);
        if (!cells.has(k)) cells.set(k, []);
        const entries=cells.get(k);
        entries.push(d);
        if(d.landing)entries.hasLanding=true;
      }
    }
  }
  for (const src of decks) addDeck(src);
  function deckAt(x, z, roof = false, crewDockOnly = false) {
    const nearby = cells.get(key(cell(x), cell(z)));
    if (!nearby) return null;
    let y = null;
    for (const d of nearby) {
      if (roof && !d.timber) continue;
      if (crewDockOnly && (d.landing||!/^(?:boardwalk|bw2_\d+|bw_join_\d+|jetty_\w+|jetty\d+|head\d+|stem\d+|plaza_slab)$/.test(d.id||'')))continue;
      const dx = x - d.x, dz = z - d.z;
      const margin = roof ? 0 : .35;
      const along = dx * d.s + dz * d.c, across = dx * d.c - dz * d.s;
      if (d.landing) {
        const p=d.landing,v=along+p.center,feet=layer();
        if(feet!=null && feet<d.y-1.55)continue; // leave lower rock passages accessible
        if(Math.abs(along)<=d.hl && Math.abs(across)<=(v < -p.back?p.apron:p.half))
          y=Math.max(y??-Infinity,d.y-p.top+landingHeight(p,across,v));
        continue;
      }
      if (d.section && Math.abs(along) <= d.hl + 1e-5) {
        // Trim only the outside edges, leaving no strip between the decks.
        const j = d.section, t = Math.max(0, Math.min(1, (along + d.hl) / (2 * d.hl)));
        const min = j.minA + t * (j.minB - j.minA), max = j.maxA + t * (j.maxB - j.maxA);
        if (-across >= min + margin && -across <= max - margin) {
          const top = j.ya + t * (j.yb - j.ya);
          y = roof ? Math.min(y ?? Infinity, top - d.timber) : Math.max(y ?? -Infinity, top);
        }
      } else if (Math.abs(along) <= d.hl && Math.abs(across) <= d.hw - margin) {
        y = roof ? Math.min(y ?? Infinity, d.y - d.timber) : Math.max(y ?? -Infinity, d.y);
      }
    }
    return y;
  }
  // Only look up rail volumes on occupied deck cells. The open rear
  // corners of the two summit stations lead to the bridge and shore loop.
  deckAt.railHit=(x,z)=>{
    const nearby=cells.get(key(cell(x),cell(z)));
    if(nearby?.hasLanding)for(const d of nearby){
      const p=d.landing;if(!p)continue;
      const feet=layer();
      if(feet!=null && (feet<d.y-1.55 || feet>d.y+3.4))continue;
      const dx=x-d.x,dz=z-d.z,u=Math.abs(dx*d.c-dz*d.s),v=dx*d.s+dz*d.c+p.center;
      if(Math.abs(v)<.54 && Math.abs(u-p.post)<.50)return true;
      if(feet!=null && feet>d.y+1.26)continue;
      if(v>=p.railStart-.25 && v<=p.railEnd+.25){
        const rail=p.railStart<0?p.railX:p.post+(p.railX-p.post)*Math.max(0,v)/p.railEnd;
        if(Math.abs(u-rail)<.39)return true;
      }
    }
    return false;
  };
  // Only the actual authored wharf/pier support, never a zip landing,
  // walkable ship hull, arbitrary bridge or other elevated object.
  deckAt.crewDockAt=(x,z)=>{const top=deckAt(x,z),dock=deckAt(x,z,false,true);return Number.isFinite(top)&&dock===top?dock:null;};
  deckAt.addDeck=addDeck;
  return deckAt;
}

// Optional Harbor rock tops, in Harbor coordinates. Null means let the stock
// terrain, deck and lighthouse checks handle the point exactly as before.
export function createHarborStackWalk(sample, swim, slope, seaAt) {
  function height(x, z) {
    if (typeof sample !== 'function' || !Number.isFinite(x) || !Number.isFinite(z)) return null;
    const y = sample(x, z);
    return Number.isFinite(y) ? y : null;
  }
  function water(x, z) {
    const y = height(x, z);
    return y === null ? undefined : y < swim.seaY ? seaAt(x, z) : null;
  }
  function blocked(x, z, px, pz) {
    const y = height(x, z);
    if (y === null) return null;
    if (!Number.isFinite(px) || !Number.isFinite(pz)) return false;
    const from = height(px, pz);
    if (from === null) return y > swim.seaY + swim.climb;
    if (y - from <= .02 || (from < swim.seaY - .5 && y <= swim.seaY + swim.climb)) return false;
    const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
    if (d < 1e-4) return false;
    const e = Math.max(d, .10), behind = height(x-dx*e/d, z-dz*e/d) ?? from;
    return (y - behind) / e > slope;
  }
  return { height, water, blocked };
}

// A dry pier is a lower bound on the source floor: ground() takes the highest
// of the active deck, terrain and wreck, and water() is null on that deck.
// Only a taller step needs the exact floor. Stacks and lighthouse stairs
// replace that rule, and activeDeck excludes swimmers beneath the planks.
export function createDockStepCheck({activeDeck, stacks, lighthouse, stand}) {
  return function dockStepBlocked(top, px, pz, layer) {
    if (px === undefined) return false;
    const from = activeDeck(px, pz);
    if (from !== null && top - from <= 2.4 && stacks.height(px, pz) === null &&
        !lighthouse?.surface(px, pz, layer)) return false;
    return top - stand(px, pz) > 2.4;
  };
}

export function createLandingSeparation({separateWalls,toF,toH,ground,water,blocked,layer,getLayer}){
  // The horizontal move ran at the previous frame's height. On descent a
  // parapet or a building can now touch the body even with no input.
  return function separateLanding(x,z,y,air) {
    const saved=getLayer();
    try {
      layer(y);
      const [fx,fz]=toF(x,z), p=separateWalls(fx,fz,y);
      if(!p||!blocked(x,z))return null;
      const [a,b]=toH(p.x,p.z);
      if(blocked(a,b))return null;
      // The island's local wall solver checks geometry; the actual world
      // also owns deck edges, roofs, indoor props and dry footing rules.
      // Reject any intermediate stride that those rules would block.
      let px=x,pz=z;
      const n=Math.max(1,Math.ceil(Math.hypot(a-x,b-z)/.075));
      for(let i=1;i<=n;i++){
        const qx=x+(a-x)*i/n,qz=z+(b-z)*i/n;
        if(blocked(qx,qz,px,pz))return null;
        px=qx;pz=qz;
      }
      const floor=ground(a,b),surface=water(a,b);
      if(surface!=null&&surface>floor)return null;
      if(!Number.isFinite(floor)||(air?floor>y+.025:Math.abs(floor-y)>.26))return null;
      if(!air&&y!==floor){layer(floor);if(blocked(a,b))return null;}
      return {x:a,z:b,floor};
    } finally { layer(saved); }
  };
}

export async function buildWorld({ layout, scene, quality, ocean, renderer, uTime, stackSurface = null, skullImg = null, isWinter = null, holiday = null, holidayTime = Date.now, rehearsal = null }) {
  const mobileDev = typeof navigator !== 'undefined' && (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/\bMacintosh\b/i.test(navigator.userAgent) && (navigator.maxTouchPoints || 0) > 1));
  const LOW = quality === 'low' || mobileDev, FM = layout.FM;
  const t0 = performance.now();
  const roofShelter=createHarborShelter({footToHarbor:layout.footToHarbor,camRooms:CAM_ROOMS,hillPlaces:HILL_PLACES,hall:squadHall});
  const caveWeather=createCaveWeather(FM,layout.harborToFoot);
  const weatherShelter=camera=>{const selection=roofShelter(camera);selection.caveWeather=caveWeather;return selection;};
  weatherShelter.rooms=roofShelter.rooms;
  const weather=createOutdoorWeather({shelter:createSurfaceShelter(),FM,worldToFoot:layout.harborToFoot,caveWeather});
  let wonderland=null, winterImport=null, winterFactory=null, retryWinterAt=0;
  let display=null, activeHoliday=null, loadDisplay=null, makeDisplay=null, retryDisplay=0;
  function clearWinterLights(){
    wonderland?.dispose();
    wonderland=null;
  }
  const setSurfaceWeather=(rain,winter,dt)=>{
    if(wonderland && !isWinter?.())clearWinterLights();
    if(display && holiday?.()!==activeHoliday)clearDisplay(); // also works inside a house or ship
    return weather.step(dt,rain,winter,weatherShelter.rooms);
  };
  // ---- the main island, placed by the layout frame (foot world -> harbor world) ----
  const root = new THREE.Group(); root.name = 'onfoot_world'; scene.add(root);
  const foot0 = layout.footToHarbor(0, 0), footX = layout.footToHarbor(1, 0);
  const yaw = Math.atan2(-(footX[1] - foot0[1]), footX[0] - foot0[0]); // rotation.y that maps local +x onto the frame's +x
  const footGroup = new THREE.Group(); footGroup.position.set(foot0[0], 0, foot0[1]); footGroup.rotation.y = yaw; root.add(footGroup); footGroup.updateMatrixWorld(true);
  setWalkFrame(footGroup.matrixWorld);
  // [v330 perf] BANKSY "optimized load time": the skull image, brand font, town kit, nature kit and the plaza storefronts (+ docks, battery,
  // material library) used to download one after another (5 serial awaits). They don't depend on each other, so they all start NOW and are
  // awaited in the same order as before (same results, same failure fallbacks: only the downloads overlap). &parworld=0 = the old serial chain.
  const appleTouch = typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (/\bMacintosh\b/i.test(navigator.userAgent) && (navigator.maxTouchPoints || 0) > 1));
  const bootSearch = typeof location === 'undefined' ? '' : location.search;
  const PAR = !/[?&]parworld=0(&|$)/.test(bootSearch) && (!appleTouch || new URLSearchParams(bootSearch).get('parworld') === '1');
  const NAT_ON = new URLSearchParams(location.search).get('nature') !== '0';
  // main's bootArt has already loaded both the skull and the matching font.
  // A standalone world still needs its own load and fallback.
  const skullP = skullImg || new Promise(res => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = () => res(null); i.src = 'assets/skull_transparent.png'; });
  const fontP = skullImg ? null : Promise.resolve(document.fonts?.load('40px "Just Another Hand"')).catch(() => {});
  const kitP = PAR ? loadTownKit(LOW, renderer).catch(e => { console.warn('[onfoot] town kit failed', e); return null; }) : null;
  const natP = PAR && NAT_ON ? loadNatureKit(LOW, renderer).catch(e => { console.warn('[onfoot] nature kit failed', e); return null; }) : null;
  const shopsP = PAR ? Promise.resolve(FM.PV?.plazaShopsReady?.(LOW, renderer)).catch(() => null) : null;
  const skull = await skullP;
  if (fontP) await fontP;
  const atlas = makeAtlas(skull);
  // If admission started the atlas on another core, use that same result.
  // Serial/compact and non-worker builds keep the original local path.
  await ShoreLook.terrainReady(LOW);
  // All surviving plaza street lamps, in Foot metres. Match the same
  // HQ exclusion as the actual posts (no light pools at removed lamps).
  // Skip legacy plaza and High debug real lighting to avoid double light.
  const plazaLamps = FM.PLAZA_SHOPS_ON && FM.PLAZA_SHOPS_ON !== FM.PLAZA_SHOPS &&
    (LOW || !/[?&]islandlights=1(?:&|$)/.test(bootSearch)) && layout.CO?.t2w
    ? LAMPS.filter(([lx,lz]) => !HQ_PLAZA_CLEAR(lx,lz)).map(([lx,lz]) => layout.CO.t2w(lx,lz))
    : null;
  const MATS = { toon: islandSurface(toon(0xffffff, null, { vertexColors: true }), { low: LOW, uTime, road: FM.roadMask(LOW), plazaLamps }), sway: islandSurface(toon(0xffffff, null, { vertexColors: true }), { low: LOW, uTime, sway: true }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), atlas: toon(0xffffff, atlas.tex, { side: THREE.DoubleSide }) };
  for (const m of [MATS.toon, MATS.sway]) nanSafe(m);
  surfaceWeatherMaterial(MATS.toon,weather,{low:LOW,hq:roofShelter.hq});
  const swashPilot = !LOW && FM.CO?.COAST_ON && new URLSearchParams(bootSearch).get('shorepilot') === '1'
    ? ShoreLook.beachSwashUniforms?.(ocean, FM.CO, layout.footToHarbor) : null;
  const shoreTerrain = swashPilot
    ? islandSurface(toon(0xffffff, null, { vertexColors: true }), { low: false, road: FM.roadMask(false), swashPilot })
    : null;
  if (shoreTerrain) { nanSafe(shoreTerrain); surfaceWeatherMaterial(shoreTerrain,weather); }
  const OUT = { plain: outlineMaterial(0.09), sway: outlineMaterial(0.09, uTime) };
  const rawKit = PAR ? await kitP : await loadTownKit(LOW, renderer).catch(e => { console.warn('[onfoot] town kit failed', e); return null; });
  const KIT = rawKit ? {...rawKit,mat:surfaceWeatherMaterial(rawKit.mat,weather,{low:LOW,copy:true})} : null;
  // [release] Raul's island art M2: the Blender nature kit (palms, jungle trees, ferns, rocks, cliffs, Skull Peak); ?nature=0 = procedural
  const NAT = KIT && NAT_ON ? await (PAR ? natP : loadNatureKit(LOW, renderer).catch(e => { console.warn('[onfoot] nature kit failed', e); return null; })) : null;
  await (PAR ? shopsP : FM.PV?.plazaShopsReady?.(LOW, renderer)); // [Timothy] (+ the material library) Blender storefront models (plaza v2) before the plaza is built; resolves null on failure
  const foot = FM.createFoot({ scene: footGroup, isle: null, MATS, OUT, low: LOW, atlas, uTime, uWaves: ocean.uniforms.uWaves, renderer, kit: KIT, nat: NAT, decorHulls: false, shoreTerrain }); // live berths: no toy hulls parked in them
  // These Blender batches have their own shaders, separate from the terrain
  // and procedural Kit. Keep glass, glowing windows, furniture and NPCs on
  // their original materials; only the named static building/deck skins age.
  const wxBuildingNames=new Set(['plaza_shops_solid','dock_wood','dock_solid','hill_solid','casino_solid','battery_solid']);
  const wxMaterials=new WeakMap();
  function coatBuilding(o,streamed=false){
    const m=o.material;
    if(!o.isMesh||o.isSkinnedMesh||!m||(!m.isMeshToonMaterial&&!m.isMeshPhongMaterial)||(!streamed&&!wxBuildingNames.has(m.name)))return;
    let skin=wxMaterials.get(m);
    if(!skin){skin=surfaceWeatherMaterial(m,weather,{low:LOW,copy:true});wxMaterials.set(m,skin);wxMaterials.set(skin,skin);}
    o.material=skin;
  }
  // Reuse the existing walk. These two meshes can first enter the frustum at
  // the top of a jump even when the dock was already visible from the helm.
  const pierViews=[];
  foot.root.traverse(o=>{
    coatBuilding(o);
    if(o.name==='hill_street_merged_solid'||o.name==='battery_pfp_flag_back')pierViews.push(o);
  });
  const wxMarket=foot.root.getObjectByName('fish_market_streamed_exterior');
  let wxMarketKids=0;
  function coatStreamedMarket(){
    if(wxMarket&&wxMarket.children.length!==wxMarketKids){
      wxMarketKids=wxMarket.children.length;
      wxMarket.traverse(o=>coatBuilding(o,true));
    }
  }
  const reefTick = SeaLife.createHarborReefs?.({ footRoot: foot.root, FM, quality: LOW ? 'low' : quality, footToHarbor: layout.footToHarbor, waveHeight, clock: uTime, setReefSchool: ocean.setReefSchool });
  const coastalLife = SeaLife.createCoastalMarineLife?.({ footRoot: foot.root, FM, quality: LOW ? 'low' : quality, footToHarbor: layout.footToHarbor, waveHeight, clock: uTime });
  const wrecks = SeaLife.createCoastalWrecks?.({ footRoot: foot.root, FM, quality: LOW ? 'low' : quality });
  const tidal = !!(ocean.uniforms.uRiverFrame && ocean.bindCoast && layout.footToHarbor);
  const freshwater = upgradeRiver(foot.root, { FM, low: LOW, uTime, ocean: ocean.uniforms, tidal }); // [clean-water] depth-coloured river + lagoon + waterfall plunge (&riverfx=0 = old)
  if (layout.shopInteract) for (const q of layout.shopInteract()) if (!layout.interact.some(o => o.id === q.id)) layout.interact.push(q);
  // same NaN guard for foot.js's own foliage materials (trees / ferns carry a few zero normals): fix those geometries once
  repairHarborNormals(foot.root, MATS, shoreTerrain);
  for(const p of layout.east?.piles||[]) foot.addDockPile(p.x,p.z,p.r,p.y0,p.y1);
  if(layout.east)foot.addWharfCrates();
  const eastUpdate = layout.east && createEastLanding(footGroup, FM.H, layout.east.ladders, LOW);
  // ---- berth hardware: recovery ladders + fixed iron bollards ----
  const k = new Kit();
  const recoveryByBerth = new Map((layout.berthRescue||[]).map(L => [L.berth,L]));
  for (const b of layout.berths) {
    const recovery = recoveryByBerth.get(b.id);
    if (recovery) addBerthRecoveryArt(k,recovery,FM.FOOT_SWIM.seaY);
    else k.add(new THREE.BoxGeometry(1.0, 0.05, 1.0), GOLD, { m: M(b.ashore.x, (b.ashore.y ?? layout.deckY) + 0.03, b.ashore.z, b.yaw), mat: 0, outline: false });
    for (const [bx, bz] of b.bollards || []) { const y = b.ashore.y ?? layout.deckY; // [v117] iron mooring bollards (bow + stern line)
      k.add(new THREE.CylinderGeometry(0.26, 0.32, 0.62, 8), 0x2b2b30, { m: M(bx, y + 0.31, bz, 0), mat: 0 });
      k.add(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 8), 0x3a3a40, { m: M(bx, y + 0.66, bz, 0), mat: 0 }); }
  }
  const paintStands=addPaintStands({root,kit:k,berths:layout.berths});
  const quay = k.build(MATS, OUT); quay.name = 'onfoot_berths'; root.add(quay);
  // [Emerly perf-v304] freeze the foot island root (named 'foot' by createFoot) + static berth markers; never the whole scene
  if (foot?.root) freezeStatic(foot.root);
  const tavernRoot=FM.CO?.COAST_ON && FM.PV?.PLAZA_V2 ? new THREE.Group() : null;
  if(tavernRoot){
    const [x,z]=FM.townToWorld(118,-24);
    tavernRoot.name='Gilded Kraken';
    tavernRoot.position.set(x,2.90,z);
    tavernRoot.rotation.y=FM.CO.t2wYaw(0);
    footGroup.add(tavernRoot);
    freezeStatic(createTavernExterior(tavernRoot,{mats:MATS,out:OUT}));
  }
  freezeStatic(quay);
  retainHarborTransforms(scene, root, footGroup);
  // ---- walk API (harbor coords) ----
  let lhLayer = null;
  const deckAt = createHarborDeckLookup(layout.decks,()=>lhLayer);
  // The ride loads after the harbor's deck index has been built.
  const zipDecks=new Set();
  function registerZipLanding(deck){
    if(!deck?.landing || zipDecks.has(deck.id))return;
    deckAt.addDeck(deck);zipDecks.add(deck.id);
  }
  const SEA_SWELL = !(typeof location !== 'undefined' && /[?&]seaswell=0(&|$)/.test(location.search));
  const DECK_COLL = !(typeof location !== 'undefined' && /[?&]deckcoll=0/.test(location.search));
  const toF = layout.harborToFoot;
  const tradeRoof=createTradeRoofWalk({CO:layout.CO,streetY:FM.PV?.STREET_Y,toF,
    enabled:!!(FM.PV?.PLAZA_V2&&TRADE_ROW_ON)});
  function climbTopAt(fx,fz,y,probe=false){
    const a=FM.climbTopAt?.(fx,fz,y,probe),b=tradeRoof.at(fx,fz,y,probe);
    if(!a||!b)return a||b;
    return FM.topY(a,fx,fz)>=FM.topY(b,fx,fz)?a:b;
  }
  let openSeabed=null;
  function underwaterFloor(x,z){openSeabed ||= createOpenSeabed(FM,foot.root,LOW);return openSeabed(...toF(x,z));}
  const tower = foot.lighthouses?.find(g => g.userData.gallery);
  tower?.updateWorldMatrix(true, false);
  const lighthouse = LH_CLIMB.lighthouseWalks?.(foot.lighthouses) ?? LH_CLIMB.lighthouseWalk(tower);
  function layer(y) { lhLayer = y; foot.setLayer?.(y); }
  // Presentation-only authored floor query. Never touches the mutable
  // local terrain layer, movement, damage, or reward authority.
  function peerFallsFloor(x,z,y){
    const F=FM.FALLS_PASSAGE;if(!F||!Number.isFinite(x)||!Number.isFinite(z))return null;
    const [fx,fz]=toF(x,z);
    return y===undefined?F.bed(fx,fz):F.level(fx,fz,y);
  }
  // Affine world -> height texel centres. The harbor frame rotates the island.
  const { X0, Z0, G, NX, NZ } = FM.TERRAIN;
  const a = toF(0,0), b = toF(1,0), c = toF(0,1);
  const u = G*(NX+1), v = G*(NZ+1);
  const uv = new THREE.Matrix3().set(
    (b[0]-a[0])/u, (c[0]-a[0])/u, (a[0]-X0+G/2)/u,
    (b[1]-a[1])/v, (c[1]-a[1])/v, (a[1]-Z0+G/2)/v, 0,0,1);
  const joined = !!(freshwater && tidal);
  ocean.bindCoast?.(root, uv, FM, (x, z) => FM.H(...toF(x, z)), joined ? layout.footToHarbor : null);
  // The rigid harbor transform also rotates directions; translations affect
  // the ray origin only. Returned t is in the same units as the caller's ray.
  function rayTrees(o, d, min, max) {
    const [x, z] = toF(o[0], o[2]);
    return foot.rayTrees([x, o[1], z], [
      (b[0]-a[0])*d[0] + (c[0]-a[0])*d[2], d[1],
      (b[1]-a[1])*d[0] + (c[1]-a[1])*d[2],
    ], min, max);
  }
  const stacks = createHarborStackWalk(stackSurface, FM.FOOT_SWIM, FM.WALK_RULES?.slope ?? 1.25,
    (x,z) => FM.FOOT_SWIM.seaY + (SEA_SWELL ? waveHeight(x,z,uTime?.value || 0) : 0));
  // Unlayered callers (berths, boarding, layout probes) still see the deck top.
  // Only a real wet actor below a suspended timber deck uses the channel bed.
  function underRoof(x,z,y=lhLayer) {
    if (!Number.isFinite(y) || y > 1.5) return null;
    const roof=deckAt(x,z,true);
    if (roof===null || y>=roof) return null;
    const [fx,fz]=toF(x,z);
    const pool=foot.waterAt?.(fx,fz);
    return Number.isFinite(pool) && y<=pool+.48 && foot.groundAt(fx,fz)<pool-.06 ? roof : null;
  }
  function activeDeck(x,z) {
    const top=deckAt(x,z);
    return top!==null && underRoof(x,z)!==null ? null : top;
  }
  let beaconFloor=null, beaconX, beaconZ, beaconLayer;
  const rookFloor={y:null};let rookX,rookZ,rookLayer;
  function ground(x, z) {
    const trade=tradeRoof.floor(x,z,lhLayer);if(trade!==null)return trade;
    if(tavernRoot){const roof=tavernRoofFloor(x,z,lhLayer);if(roof!==null)return roof;}
    if(beaconFloor)beaconFloor=null;
    if(rookFloor.y!==null)rookFloor.y=null;
    const stack = stacks.height(x, z); if (stack !== null) return stack;
    const stair = lighthouse?.surface(x, z, lhLayer);
    if(stair){
      // Physics asks for stair contact immediately after reading the floor.
      // Reuse the selected winding without another global tower query.
      if(stair.kind!=='approach'){beaconFloor=stair;beaconX=x;beaconZ=z;beaconLayer=lhLayer;}
      return stair.y;
    }
    const d = activeDeck(x, z), [fx, fz] = toF(x, z), g = foot.groundAt(fx, fz, rookFloor);
    if(rookFloor.y!==null){rookX=x;rookZ=z;rookLayer=lhLayer;}
    // Authored wreck floors remain solid. Never change
    // the ocean wave or its sailing collisions/safe boundaries.
    return Math.max(d ?? -Infinity, g, wrecks?.floor(fx, fz) ?? -Infinity); }
  // Fixed high bridge decks are finite slabs, not height-map columns.
  // Read the same registered surveys as the walking system, without their
  // walker-layer filtering. No generic collision or movement changes.
  function batteryBridgeHit(a,b){
    const [ax,az]=toF(a.x,a.z),[bx,bz]=toF(b.x,b.z);
    let first=null;
    for(const B of FM.HIGH_BRIDGES||[]){
      const D=B.shotDeck;if(!D||!B.L)continue;
      const sn=Math.sin(B.yaw),cs=Math.cos(B.yaw);
      const x0=(ax-B.ax)*cs-(az-B.az)*sn,z0=(ax-B.ax)*sn+(az-B.az)*cs;
      const dx=(bx-ax)*cs-(bz-az)*sn,dz=(bx-ax)*sn+(bz-az)*cs;
      let lo=0,hi=first??1;
      function clip(o,d,min,max){
        if(Math.abs(d)<1e-9)return o>=min&&o<=max;
        let u=(min-o)/d,v=(max-o)/d;if(u>v)[u,v]=[v,u];
        lo=Math.max(lo,u);hi=Math.min(hi,v);return lo<=hi;
      }
      // Include only the actual authored box-shaped structural supports.
      // A coarse footprint rejects remote spans before checking courses.
      if(clip(x0,dx,-4.2,4.2)&&clip(z0,dz,-1.6,B.L+1.6)){
        const broadLo=lo,broadHi=hi;
        for(const [x,y,z,w,h,d] of B.shotSupports||[]){
          lo=broadLo;hi=Math.min(broadHi,first??1);
          if(lo<=hi&&clip(x0,dx,x-w/2,x+w/2)&&clip(z0,dz,z-d/2,z+d/2)&&
            clip(a.y,b.y-a.y,y-h/2,y+h/2))first=lo;
        }
      }
      lo=0;hi=first??1;
      if(!clip(x0,dx,-D.half,D.half)||!clip(z0,dz,0,B.L))continue;
      // Bridge spans follow gentle, surveyed curves. Subdivide the clipped
      // visual segment against those surfaces, preserving the air underneath.
      const rel=u=>a.y+(b.y-a.y)*u-B.yAt((z0+dz*u)/B.L)-D.top;
      const n=Math.max(1,Math.ceil((hi-lo)*Math.abs(dz)/.2));
      let u=lo,y=rel(lo);
      for(let i=1;i<=n;i++){
        const v=lo+(hi-lo)*i/n,w=rel(v);
        if(y>=-D.depth&&y<=0){first=u;break;}
        if((y>0&&w<=0)||(y< -D.depth&&w>= -D.depth)){
          const edge=y>0?0:-D.depth;
          first=u+(v-u)*(edge-y)/(w-y);break;
        }
        if(w>=-D.depth&&w<=0){first=v;break;}
        u=v;y=w;
      }
    }
    return first;
  }
  function batteryGround(x,z){
    const [fx,fz]=toF(x,z);
    for(const B of FM.HIGH_BRIDGES||[]){
      if(!B.shotDeck||!B.L)continue;
      const sn=Math.sin(B.yaw),cs=Math.cos(B.yaw),dx=fx-B.ax,dz=fz-B.az;
      if(Math.abs(dx*cs-dz*sn)>B.half+.6||dx*sn+dz*cs < -.6||dx*sn+dz*cs>B.L+.6)continue;
      // Avoid treating the deck as ground all the way down to the valley.
      // Retain the height-map and existing non-bridge surfaces.
      const saved=lhLayer;layer(null);
      try{return ground(x,z);}finally{layer(saved);}
    }
    return ground(x,z);
  }
  function batteryFooting(x,z){return foot.batteryTreadAt(...toF(x,z));}
  function curvedStairFooting(x,z){return foot.curvedTreadAt(...toF(x,z));}
  function stairContact(x,z,floor) {
    if(beaconFloor&&beaconX===x&&beaconZ===z&&beaconLayer===lhLayer&&Math.abs(floor-beaconFloor.y)<.001)return true;
    if(rookFloor.y!==null&&rookX===x&&rookZ===z&&rookLayer===lhLayer&&Math.abs(floor-rookFloor.y)<.001)return true;
    const tread=foot.batteryTreadAt(...toF(x,z));
    return tread !== null && Math.abs(tread-floor)<.001;
  }
  // Use the same diminishing swell across both sides of the river/sea tag.
  // Unbound legacy water retains its own fallback. Collision stays on the still bed.
  function water(x, z) { const stack = stacks.water(x, z); if (stack !== undefined) return stack; if (lighthouse?.surface(x, z, lhLayer)) return null; if (activeDeck(x, z) !== null || !foot.waterAt) return null; const [fx, fz] = toF(x, z), s = foot.waterAt(fx, fz);
    if (s === null || !SEA_SWELL) return s; const W = FM.WATER_KIND, k = W?.k;
    if (joined) {
      if (k !== 'sea' && !(k === 'river' && W.mouth)) return s;
      return tidalSurface(fx,fz,s,x,z,uTime?.value || 0);
    }
    if (k === 'sea') return FM.FOOT_SWIM.seaY + waveHeight(x, z, uTime?.value || 0);
    if (k === 'river' && (W.mouth || mouthSea(W.h) > 0)) return Math.max(mouthSink(s, W.h), FM.FOOT_SWIM.seaY + waveHeight(x, z, uTime?.value || 0));
    return s; }
  const canoeHydro=createCanoeHydro({FM,toF,foot,water,deckAt,
    isLighthouse:(x,z)=>!!lighthouse?.surface(x,z,lhLayer),restoreLayer:()=>lhLayer});
  const riverCurrent = createRiverCurrent(FM.MAP_PATHS().river, FM.LAKE, FM.FOOT_SWIM.depth);
  function current(x, z, feetY, out, outletOnly=false) {
    out.x = out.z = 0;out.spill=false;
    const [fx,fz]=toF(x,z), outlet=fx>=-215&&fx<=-197&&fz>=-226&&fz<=SUMMIT.lipZ;
    if ((outletOnly&&!outlet)||!foot.waterAt||
        (deckAt(x,z) !== null && underRoof(x,z,feetY) === null) || lighthouse?.surface(x,z,feetY)) return out;
    const s=foot.waterAt(fx,fz), tag=FM.WATER_KIND;
    const flume=outlet&&tag?.k==='lake';
    if (s===null||(!flume&&(outletOnly||tag?.k!=='river'||tag.mouth))) return out;
    // Resolve deck/bridge height at the swimmer's layer without affecting later probes.
    let bottom;
    foot.setLayer?.(feetY);
    try { bottom=foot.groundAt(fx,fz); } finally { foot.setLayer?.(lhLayer); }
    if(flume)summitOutletCurrent(fx,fz,s-bottom,out);
    else riverCurrent(fx,fz,s-bottom,out);
    // The existing rigid rotation maps a foot-space direction back to Harbor space.
    const dx=out.x,dz=out.z;
    out.x=(b[0]-a[0])*dx+(b[1]-a[1])*dz;
    out.z=(c[0]-a[0])*dx+(c[1]-a[1])*dz;
    return out;
  }
  function summitSpillEdge(x,z) {
    const [fx,fz]=toF(x,z);
    return fz>SUMMIT.lipZ&&fz<SUMMIT.lipZ+.30&&Math.abs(fx-SUMMIT.lipX)<2.65;
  }
  function stand(x, z) { const g = ground(x, z), s = water(x, z); return s !== null && s - g > FM.FOOT_SWIM.depth ? s - FM.FOOT_SWIM.float : g; }
  const dockStepBlocked = createDockStepCheck({activeDeck, stacks, lighthouse, stand});
  function blocked(x, z, px, pz) {
    if (FM.ADMIN_COL?.nocs.length && FM.nocAt(...toF(x, z))) return false; // [v346] owner PASS ZONE: the harbor decks' step rule too
    // Temporary holiday obstruction in the same foot frame as its visible
    // plaza art. Do not register it with the saved/editor obstacle registry.
    if(activeHoliday==='newyear'&&holiday?.()==='newyear'&&display){
      const [fx,fz]=toF(x,z);
      if(display.blocked(fx,fz,lhLayer,...(px===undefined?[]:toF(px,pz))))return true;
    }
    const trade=tradeRoof.block(x,z,lhLayer,px,pz);
    if(trade!==null){
      const [fx,fz]=toF(x,z);
      return trade||FM.ADMIN_COL?.cols.some(o=>FM.shapeHit(o,fx,fz,.45)&&
        (o.y0==null||lhLayer<o.y1&&lhLayer+1.8>o.y0))||false;
    }
    if(tavernRoot){
      const roof=tavernRoofBlock(x,z,lhLayer,px,pz);
      if(roof!==null){
        const [fx,fz]=toF(x,z);
        return roof||FM.ADMIN_COL?.cols.some(o=>FM.shapeHit(o,fx,fz,.45)&&
          (o.y0==null||lhLayer<o.y1&&lhLayer+1.8>o.y0))||false;
      }
      if(tavernHit(z-178,274-x))return true;
    }
    const stack = stacks.blocked(x, z, px, pz); if (stack !== null) return stack;
    const rail = lighthouse?.blocked(x, z, px, pz, lhLayer); if (rail != null) return rail;
    const ceiling=underRoof(x,z);
    const d = ceiling === null ? deckAt(x,z) : null;
    if (ceiling!==null && px!==undefined) {
      const [fx,fz]=toF(x,z), bed=foot.groundAt(fx,fz), surf=water(x,z);
      const swimming=surf!==null && surf-bed>FM.FOOT_SWIM.depth;
      // An incoming swimmer/wader must fit; this is a ceiling, not a floor
      // or a pull-up. Free dives separately sweep their body against the roof.
      if ((swimming ? Math.max(lhLayer,surf-FM.FOOT_SWIM.float)+.94 : Math.max(lhLayer,bed)+1.65)>ceiling)
        return true;
    }
    if (d !== null && DECK_COLL && deckAt.railHit(x,z))return true;
    if (d !== null && DECK_COLL) for(const p of paintStands.values())if(paintStandBlocked(p,x,z,lhLayer))return true;
    if (d !== null && DECK_COLL && FM.hitCollider?.(...toF(x, z),.45,...(px===undefined?[]:toF(px,pz)))) return true; // [Timothy collisions] props ON a deck block too (bollards, coils, posts, rails, crates, stalls on the boardwalk / jetties / plaza deck zones were walk-through); ?deckcoll=0 = old
    if (d !== null) return dockStepBlocked(d, px, pz, lhLayer);
    const [fx, fz] = toF(x, z);
    if(openSeaOutsideTerrain(FM,x,z,fx,fz))return false;
    if (px === undefined) return foot.blocked(fx, fz);
    const fromDeck = activeDeck(px, pz);
    if (fromDeck !== null) return foot.blocked(fx, fz) || foot.H(fx, fz) - fromDeck > 2.4; // stepping off a deck
    const [pfx, pfz] = toF(px, pz); return foot.blocked(fx, fz, pfx, pfz);
  }
  const separateLanding=createLandingSeparation({separateWalls:FM.separateWalls,toF,toH:layout.footToHarbor,ground,water,blocked,layer,getLayer:()=>lhLayer});
  function climb(x,z,y,dx,dz) {
    const [fx,fz]=toF(x,z),[nx,nz]=toF(x+dx,z+dz);
    const rail=lighthouse?.climb(x,z,y,dx,dz);
    const rook=rail?null:towerClimb(fx,fz,y,nx-fx,nz-fz);
    if(!rail&&!rook)return null;
    const plan=rail||rook;
    if(rook){
      [plan.x,plan.z]=layout.footToHarbor(plan.x,plan.z);
      [plan.contactX,plan.contactZ]=layout.footToHarbor(plan.contactX,plan.contactZ);
    }
    // Honor intervening blockers/terrain edits. Only the authored low solid
    // may be crossed by the short ascent, not a wall or edited prop behind it.
    const saved=lhLayer;
    try {
      layer(y);
      if(!rail&&!blocked(plan.contactX,plan.contactZ,x,z))return null;
      layer(plan.top);
      for(let i=0;i<=10;i++){
        const a=x+(plan.x-x)*i/10,b=z+(plan.z-z)*i/10;
        const [c,d]=toF(a,b);
        // The lighthouse's old solid map circle covers the gallery in plan
        // view; its surveyed walking surface replaces that placeholder.
        const custom=rail&&FM.ADMIN_COL?.cols.some(o=>FM.shapeHit(o,c,d,.45)&&
          (o.y0==null||(plan.top<o.y1&&plan.top+1.8>o.y0)));
        if(custom||(!rail&&FM.hitCollider?.(c,d))||ground(a,b)>plan.top+.024)return null;
      }
      if(plan.land!=null){
        layer(plan.land+.03);
        if(Math.abs(ground(plan.x,plan.z)-plan.land)>.055||blocked(plan.x,plan.z))return null;
      }
      return plan;
    }finally{layer(saved);}
  }
  // Used only on a new airborne jump edge. Sample the feet, head and
  // a full-width landing before starting; no bypass of ordinary blockers.
  const grab=ledgeMantle({toF,at:climbTopAt,ground,water,layer,getLayer:()=>lhLayer,blocked,
    clearance(x,h,z){
      const [fx,fz]=toF(x,z), ceiling=tradeRoof.ceiling(x,z,h)??foot.jumpCeiling?.(fx,fz,h);
      if(ceiling!=null&&h+1.78>=ceiling)return false;
      const underside=deckAt(x,z,true);
      if(underside!=null&&h+.03<underside&&h+1.78>underside)return false;
      if(fortCameraFraction(fx,h+.12,fz,fx,h+1.72,fz)<1)return false;
      for(const room of weatherShelter.rooms()){
        if(h>=room.ceil||h+1.78<room.ceil)continue;
        const u=x-room.x,v=z-room.z;
        if(Math.abs(u*room.ux+v*room.uz)<=room.hw+.20&&
           Math.abs(-u*room.uz+v*room.ux)<=room.hd+.20)return false;
      }
      return true;
    }});
  function mantle(x,z,y,launch,dx,dz,retry=false){
    const top=grab(x,z,y,launch,dx,dz);
    if(top)return top;
    // A fast second press may precede enough vertical clearance on a
    // non-indexed stone coping. Re-run the same physical sweep on retries.
    if(y<launch+.18||y>launch+2.62)return null;
    const saved=lhLayer, ux=-dz,uz=dx, reach=1.54, width=.195;
    const ceilings=weatherShelter.rooms().filter(r=>y+3>=r.y0&&y<r.ceil&&Math.hypot(x-r.x,z-r.z)<=Math.hypot(r.hw,r.hd)+2);
    const hitsCeiling=(a,h,b)=>ceilings.some(r=>{
      const u=a-r.x,v=b-r.z;
      return h<r.ceil&&h+1.78>=r.ceil&&Math.abs(u*r.ux+v*r.uz)<=r.hw+width&&Math.abs(-u*r.uz+v*r.ux)<=r.hd+width;
    });
    const floor=(a,b,h)=>{layer(h);return ground(a,b);};
    const safe=(a,h,b)=>{
      layer(h);
      const [c,d]=toF(a,b);
      const roof=deckAt(a,b,true);
      if((roof!==null&&h+.03<roof&&h+1.78>roof)||
         hitsCeiling(a,h,b)||blocked(a,b)||ground(a,b)>h+.033||
         fortCameraFraction(c,h+.12,d,c,h+1.72,d)<1)return false;
      // Terrain can be sloped right into the edge of the capsule.
      return [[ux,width,uz],[ux,-width,uz],[dx,width,dz],[dx,-width,dz]]
        .every(([sx,m,sz])=>ground(a+sx*m,b+sz*m)<=h+.045);
    };
    try{
      let encountered=false;
      for(let d=.22;d<=reach;d+=.065){
        const a=x+dx*d,b=z+dz*d,[fx,fz]=toF(a,b), cap=fortMantleFloor(fx,fz,y+1.55);
        layer(y);
        const contact=blocked(a,b,x,z)||ground(a,b)>y+.18;
        encountered=encountered||contact;
        if(!encountered)continue;
        // Generic targets must be an actual terrain/walk floor seen from
        // below, not an unrelated layer or an invisible shop/keep roof.
        const top=cap??floor(a,b,y);
        if(top<launch+.47||top>launch+2.42||top<y-.20||top>y+1.50)continue;
        layer(top+.02);
        if(water(a,b)!=null||![[0,0],[dx,dz],[-dx,-dz],[ux,uz],[-ux,-uz]].every(([sx,sz])=>
          Math.abs(ground(a+sx*width,b+sz*width)-top)<.075))continue;
        const apex=Math.max(y,top)+.085;
        const clear=(u,v,w)=>{const prev=lhLayer;try{return safe(u,v,w);}finally{layer(prev);}};
        let clearPath=true;
        for(let k=0;k<=20&&clearPath;k++){
          const t=k/20;
          clearPath=t<.5?clear(x,y+(apex-y)*t*2,z):clear(x+(a-x)*(t-.5)*2,apex,z+(b-z)*(t-.5)*2);
        }
        if(clearPath&&clear(a,top+.01,b))return {x:a,z:b,top:apex,land:top,clear};
      }
      return null;
    }finally{layer(saved);}
  }
  // A companion can fly over open ocean. Use the existing spatial hash and
  // terrain, not the walker-only sea/step rules. Two conservative footprint
  // samples per approved short flight segment; no layer/terrain mutations.
  function flightBlocked(x, z, px, pz, y) {
    const [fx, fz] = toF(x, z), [sx, sz] = toF(px, pz);
    const mx = (fx + sx) * .5, mz = (fz + sz) * .5, clearance = .72;
    return FM.H(fx, fz) + clearance > y || FM.hitCollider(fx, fz, .40)
      || FM.H(mx, mz) + clearance > y || FM.hitCollider(mx, mz, .40);
  }
  // [clothes-aaa] BANKSY t232u "make them walk in stores": while your head is inside a walk-in shop room (plazaTown CAM_ROOMS: the
  // clothes shop), the orbit camera stays inside it: pulled in along the boom to 0.3 m inside the walls and under the ceiling, the way
  // the hull / houses interiors clamp theirs. Called by js/onfoot/walker.js camPos (harbor coords; the foot frame is rigid, so the
  // boom fraction is the same in both).
  // Exact authored cave volume classification; never infer caves from a
  // collapsed boom (shop/ship/tower walls may also collapse it).
  function isCaveView(hx,hy,hz){
    if(!FM.skullTunnelCam)return false;
    const [fx,fz]=toF(hx,hz);
    return FM.skullTunnelCam(fx,hy,fz,fx,hy,fz)!==null;
  }
  const indoorWalls=createIndoorWalls({toF,kit:()=>CASINO_KIT,rooms:()=>weatherShelter.rooms(),camRooms:CAM_ROOMS});
  function camClamp(out, hx, hy, hz) {
    // Keep the orbit boom on the same side of submerged dock boards as its
    // player pivot. The normal above-deck camera has no new constraint.
    const roof=hy<=2.3?underRoof(hx,hz,hy-1.5):null;
    if(roof!==null && hy < roof-.12 && out.y>roof-.12) {
      const t=(roof-.12-hy)/(out.y-hy);
      out.set(hx+(out.x-hx)*t,roof-.12,hz+(out.z-hz)*t);
    }
    if(tavernRoot){
      tavernBoom(out,hx,hy,hz);
      clipTavernJambs(out,hx,hy,hz,tavernRoot.children.some(o=>o.name==='The Gilded Kraken'&&o.visible));
    }
    lighthouse?.camera(out, hx, hy, hz);
    const [fx, fz] = toF(hx, hz);
    if(FM.skullTunnelCam){
      const [tx,tz]=toF(out.x,out.z),t=FM.skullTunnelCam(fx,hy,fz,tx,out.y,tz);
      if(t!==null){if(t<1)out.set(hx+(out.x-hx)*t,hy+(out.y-hy)*t,hz+(out.z-hz)*t);return out;}
    }
    const skull = FM.SKULL;
    if (skull && Math.abs(fx-skull.x)<=6.5 && Math.abs(fz-skull.z)<=12.5 && hy>=skull.y && hy<=skull.y+7) {
      const [tx, tz] = toF(out.x, out.z);
      const f = skullCameraFraction(skull.x-fx, hy-skull.y, skull.z-fz, skull.x-tx, out.y-skull.y, skull.z-tz);
      if (f < 1) out.set(hx+(out.x-hx)*f, hy+(out.y-hy)*f, hz+(out.z-hz)*f);
    }
    if (fx > -415 && fx < -395 && fz > -52 && fz < -33 && hy > 37 && hy < 46.5) {
      const [tx, tz] = toF(out.x, out.z), f = fortCameraFraction(fx, hy, fz, tx, out.y, tz);
      if (f < 1) out.set(hx + (out.x-hx)*f, hy + (out.y-hy)*f, hz + (out.z-hz)*f);
    }
    // Pilly has genuinely layered wall galleries. Clamp the lower camera
    // against the same open door/solid wall volumes, before the ordinary
    // room clamps. No change for the exposed upper ramparts.
    if(fx>=-523&&fx<=-381&&fz>=559&&fz<=633){
      const [tx,tz]=toF(out.x,out.z),f=strongholdCameraFraction(fx,hy,fz,tx,out.y,tz);
      if(f<1)out.set(hx+(out.x-hx)*f,hy+(out.y-hy)*f,hz+(out.z-hz)*f);
    }
    indoorWalls(out,hx,hy,hz);
    tradeRoof.clip(out,hx,hy,hz);
    if (!CAM_ROOMS.length) return out;
    for (const R of CAM_ROOMS) {
      const dx = fx - R.x, dz = fz - R.z, rr = R.hw + R.hd; if (dx > rr || dx < -rr || dz > rr || dz < -rr) continue;   // [v5] AABB reject (runs per frame)
      const a = dx * R.ux + dz * R.uz, b = dx * R.vx + dz * R.vz;
      if (Math.abs(a) > R.hw || Math.abs(b) > R.hd || hy < R.y0 - 0.5 || hy > R.ceil + 0.5) continue;
      const [cx, cz] = toF(out.x, out.z), ca = (cx - R.x) * R.ux + (cz - R.z) * R.uz, cb = (cx - R.x) * R.vx + (cz - R.z) * R.vz;
      const m = 0.3, A = R.hw - m, B = R.hd - m; let t = 1;
      if (Math.abs(ca) > A && Math.abs(ca - a) > 1e-6) t = Math.min(t, (Math.sign(ca) * A - a) / (ca - a));
      if (Math.abs(cb) > B && Math.abs(cb - b) > 1e-6) t = Math.min(t, (Math.sign(cb) * B - b) / (cb - b));
      t = Math.max(0, Math.min(1, t));
      if (t < 1) out.set(hx + (out.x - hx) * t, hy + (out.y - hy) * t, hz + (out.z - hz) * t);
      if (out.y > R.ceil - 0.35) out.y = R.ceil - 0.35;
      return out; }
    return out; }
  const _cf = new THREE.Vector3();
  let winterTree=null;
  if(isWinter && FM.PLAZA_SHOPS_ON && FM.PLAZA_SHOPS_ON!==FM.PLAZA_SHOPS && layout.CO?.COAST_ON){
    const {lx,lz}=HARBOR_HOLIDAY_SITE;
    const [x,z]=layout.CO.t2w(lx,lz), [hx,hz]=layout.footToHarbor(x,z);
    winterTree=attachHarborHolidayTree({parent:foot.root,x,z,yaw:layout.CO.t2wYaw(0),low:LOW,
      groundY:()=>ground(hx,hz),isWinter});
  }
  // Fetch Christmas decorations independently of precipitation. A late module response
  // never creates art on its own (the event may already be over).
  function tickWinterLights(cam,t,allowArt){
    if(!isWinter?.() || !layout.CO?.COAST_ON || !FM.PV?.PLAZA_V2){
      if(wonderland)clearWinterLights();
      return;
    }
    if(wonderland){wonderland.update(cam,t,allowArt);return;}
    if(winterImport||t<retryWinterAt)return;
    if(!winterFactory){
      winterImport=import('../island/winterWonderland.js')
        .then(m=>{winterFactory=m.createWinterWonderland;})
        .catch(e=>{retryWinterAt=t+60;console.warn('[winter] decorations unavailable',e);})
        .finally(()=>{winterImport=null;});
      return;
    }
    wonderland=winterFactory({now:typeof holidayTime==='function'?holidayTime:Date.now,parent:foot.root,CO:layout.CO,FM,foot,layout,ground:foot.H||FM.H,low:LOW});
    wonderland.update(cam,t,allowArt);
  }
  // Keep the non-Christmas geometry out of the normal island load. Changing
  // the dropdown while importing never shows an earlier selection.
  function clearDisplay(){
    display?.dispose();
    display=activeHoliday=null;
  }
  function tickHoliday(cam,t){
    const theme=holiday?.();
    if(display && activeHoliday!==theme)clearDisplay();
    if(!theme || theme==='off' || theme==='christmas' || !layout.CO?.COAST_ON || !FM.PV?.PLAZA_V2)return;
    if(!makeDisplay){
      if(!loadDisplay && t>=retryDisplay){
        loadDisplay=import('../island/holidayDisplay.js')
          .then(m=>{makeDisplay=m.createHolidayDisplay;})
          .catch(e=>{retryDisplay=t+30;console.warn('[holiday] decorations unavailable',e);})
          .finally(()=>{loadDisplay=null;});
      }
      return;
    }
    if(!display){
      const {lx,lz}=HARBOR_HOLIDAY_SITE;
      const [x,z]=layout.CO.t2w(lx,lz), [hx,hz]=layout.footToHarbor(x,z);
      display=makeDisplay({theme,shelter:typeof weatherShelter==='function'?weatherShelter:null,parent:foot.root,CO:layout.CO,FM,foot,layout,ground:foot.H||FM.H,low:LOW,
        plaza:{x,z,yaw:layout.CO.t2wYaw(0),groundY:()=>ground(hx,hz)}});
      activeHoliday=theme;
    }
    // Shared clock still drives decor, nightly fireworks and admin rehearsal.
    // Actual New Year countdown/finale follows each player's device time.
    const now=holidayTime();
    display.update(cam,t,now,rehearsal?.(),theme==='newyear'?Date.now():now);
  }
  let harborLife=null, harborLifeLoad=false;
  const harborLifeOn=typeof location==='undefined'||!/[?&]harborlife=0(?:&|$)/.test(location.search);
  function tickHarborLife(cam,t,fx,fz){
    if(harborLife){harborLife.update(cam,t);return;}
    if(!harborLifeOn||harborLifeLoad||!FM.PV?.PLAZA_V2||cam.y>=40)return;
    const [lx,lz]=layout.CO.w2t(fx,fz);
    if(!harborLifeNear(lx,lz,cam.y))return;
    harborLifeLoad=true;import('../island/harborLife.js').then(({createHarborLife})=>{harborLife=createHarborLife({parent:root,layout,allowArt:scene.userData?.allowHarborArt,quality:LOW?'low':quality,ground,water,blocked});}).catch(e=>console.warn('[harbor life]',e));
  }
  let meadowWalker=null;
  function update(cam, t, storm = 0, viewCamera = null, allowArt = null, walker = null) { const [fx, fz] = toF(cam.x, cam.z); _cf.set(fx, cam.y, fz); eastUpdate?.(fx,fz);
    if(walker){meadowWalker||=new THREE.Vector3();const [wx,wz]=toF(walker.x,walker.z);meadowWalker.set(wx,walker.y,wz);}
    foot.update(_cf, t, { noclip: !!ADM.noclip, storm, camW: cam, viewCamera, walker:walker?meadowWalker:null, winter:walker&&!!isWinter?.() }); coatStreamedMarket(); freshwater?.userData.updateFreshwaterFish?.(_cf, t); reefTick?.(_cf, t); coastalLife?.(_cf, t); wrecks?.update(_cf, t); winterTree?.(_cf,t,allowArt); tickWinterLights(_cf,t,allowArt); tickHoliday(_cf,t); tickHarborLife(cam,t,fx,fz); }
  // foot.js interact points (Squad Hall, digs, treasure cave) in harbor coords
  const footInteract = FM.INTERACT.map(q => { const [x, z] = layout.footToHarbor(q.x, q.z); return { ...q, x, z, src: q, kind: q.kind==='spyglass' ? 'spyglass' : q.id.startsWith('dig') ? 'dig' : q.id, label: q.label.replace(/^E · /, '') }; });

  // The cabin/housing wrappers deliberately substitute the active interior
  // pocket. Height-aware ad hoc swimmer/camera probes must pass through them.
  function heightProbe(api,key,x,z,y) {
    const saved=lhLayer;
    layer(y);
    try { return api[key](x,z); }
    finally { layer(saved); }
  }
  function blockProbeAtHeight(x,z,y,px,pz) {
    const saved=lhLayer;
    layer(y);
    try { return blocked(x,z,px,pz); }
    finally { layer(saved); }
  }
  function ledgePoseFloor(x,z,y){
    const roof=tavernRoot?tavernRoofFloor(x,z,y):null;
    if(roof!==null&&Math.abs(y-roof)<=.28)return roof;
    const trade=tradeRoof.floor(x,z,y);if(trade!==null&&Math.abs(trade-y)<=.28)return trade;
    const [fx,fz]=toF(x,z),o=FM.climbTopAt?.(fx,fz,y+.4,true);
    if(!o||o.vaultOnly)return null;
    const height=FM.topY(o,fx,fz);
    return Math.abs(y-height)<=.4?height:null;
  }
  function roofWalkAt(x,z,y){
    if(!Number.isFinite(y))return false;
    const roof=tavernRoot?tavernRoofFloor(x,z,y):null;
    if(roof!==null&&Math.abs(y-roof)<=.28)return true;
    const trade=tradeRoof.floor(x,z,y);if(trade!==null&&Math.abs(trade-y)<=.28)return true;
    const [fx,fz]=toF(x,z),o=FM.climbTopAt?.(fx,fz,y+.028,true);
    return !!o?.roofWalk&&Math.abs(y-FM.topY(o,fx,fz))<=.28;
  }
  const stats = { ms: Math.round(performance.now() - t0), footBuildMs: FM.BUILD_MS, foot: foot.stats };
  return { root, foot, footGroup, atlas, tavernRoot, underwaterFloor, pierViews, batteryBridgeHit,batteryGround,
    get harborLife(){return harborLife;},
    waterAtHeight(x,z,y){return heightProbe(this,'water',x,z,y);},
    groundAtHeight(x,z,y){return heightProbe(this,'ground',x,z,y);},
    blockedAtHeight:blockProbeAtHeight,
    wallCoverCandidates(x,z,y){
      if(roofWalkAt(x,z,y))return [];
      const [fx,fz]=toF(x,z);
      return FM.wallCoverCandidates(fx,fz,y).map(q=>{
        const [a,b]=layout.footToHarbor(q.x,q.z),[u,v]=layout.footToHarbor(q.x+q.nx,q.z+q.nz);
        return {x:a,z:b,nx:u-a,nz:v-b};
      });
    },
    // Cosmetic peer elevation is verified against real surfaces.
    ledgePoseFloor, roofWalkAt,
    ...edgeActions(grab,toF,climbTopAt,(x,z,y)=>heightProbe({ground},'ground',x,z,y)),
    rookPoseFloor(x,z,y){return ledgePoseFloor(x,z,y)??towerFloor(...toF(x,z),y,{});},
    separateLanding,
    swimCeiling(x,z,y){return underRoof(x,z,y);},
    jumpCeiling(x,z,y){return tradeRoof.ceiling(x,z,y)??(tavernRoot?tavernRoofCeiling(x,z,y):null)??foot.jumpCeiling?.(...toF(x,z),y);},
    diveBlocked(x,y,z,cam=false){
      const roof=deckAt(x,z,true), extent=cam ? .12 : .94;
      if(roof!==null && y<roof+1 && y+extent>=roof) return true;
      const [fx,fz]=toF(x,z);return wrecks?.diveBlocked?.(fx,y,fz,cam)??false;
    },
    setDiveRecovered(fn){wrecks?.setRecovered?.(fn);},
    get holidayHaze(){return !!display?.haze;},
    hideHolidayMist(v){display?.setBlocked?.(v);},
    deepTreasure(w){const l=lagoonTreasureAt(w,ground,water);if(l)return l;const q=wrecks?.treasure?.(); if(!q)return null; const [x,z]=layout.footToHarbor(q.x,q.z);return {...q,x,z};}, weatherShelter, setSurfaceWeather, peerFallsFloor, ground, stairContact, batteryFooting, curvedStairFooting, water, canoeHydro, current, summitSpillEdge, stand, blocked, climb, mantle, mantleBuffer:.34, harborStackSurface: stacks.height, flightBlocked, rayTrees, deckAt, registerZipLanding, camClamp, indoorCameraNear(camera){const near=indoorWalls.near(camera);return tavernRoot?Math.min(near,tavernCameraNear(camera,tavernRoot.children.some(o=>o.name==='The Gilded Kraken'&&o.visible))):near;}, isCaveView, lighthouse, layer, /* [path-fix2] the body height for high bridges (foot.js setLayer) */ update, footInteract, activate: (q, t) => foot.activate(q.src, t), rearm: (q) => { foot.rearm?.(q.src.id); q.used = false; }, stats, quay, paintStands };
}

// Extend the lazy bootstrap only around active neighborhoods, not across the island.
export function harborLifeNear(lx,lz,y=0){
 const hill=lx>=-28&&lx<=39&&lz>=-221&&lz< -70;
 const plaza=lx>=-192&&lx<=115&&lz>=-70&&lz<=100;
 const tavern=lx>=88&&lx<=140&&lz>=-44&&lz<=4;
 return hill?y<40:y<=30&&(plaza||tavern);
}

// ship colliders -> props.js harbor zone sets (clustered, so each ship only scans the circles near it)
export function colliderSets(circles, cell = 60) {
  const m = new Map();
  for (const c of circles) { const k = Math.floor(c.x / cell) + ':' + Math.floor(c.z / cell); if (!m.has(k)) m.set(k, []); m.get(k).push(c); }
  return [...m.values()].map(list => { const x = list.reduce((a, c) => a + c.x, 0) / list.length, z = list.reduce((a, c) => a + c.z, 0) / list.length;
    return { circles: list, bound: { x, z, r: Math.max(...list.map(c => Math.hypot(c.x - x, c.z - z) + c.r)) } }; });
}
