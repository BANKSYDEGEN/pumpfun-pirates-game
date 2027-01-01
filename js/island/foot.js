import { addDockLadder } from './dockLadder.js';
import { wallFaceCandidates } from '../onfoot/wallCover.js';
import { STREET_BOUNCE } from './courtFinish.js';
import { aboveTop, topY, topIndex, roofBand, wharfCrates, leavingBox } from './climbTops.js';
import { THORN_BRIDGE, thornTrail } from './thornTrail.js';
import { buildThornBridge } from './thornBridge.js';
import {walkField,plankPose,gradeWalks,trailSurvey} from './walkField.js';
import { EMBER, SOUTH_ON, COAST_LIGHTS, STATIONS, southLight, sandbarSpec, gradeSouth, clearSouth } from './areas/southSites.js';
import { inStronghold, strongholdHit, strongholdCeiling, PILLY_BATTERY } from './areas/pillyStronghold.js';
import { southHit } from './areas/southCoast.js';
import { TOWERS, towerGrade, atTower, towerFloor, towerHit } from './areas/roostSite.js';
import { LANDING_ON, GILLY_BOUNDS, gradeShore, FISH_PATHS } from './areas/gillySite.js';
import { islandForest } from './forestCanopy.js';
import { createHorizonForest, createCanopyShade, registerTerrainTiles, terrainProbeGeometry, renderedTreeGround, uploadVegetationPrefix } from './forestHorizon.js';
import {remoteOn} from '../dock/eastPort.js';
import { eastTrail } from './eastTrail.js';
import { crimsonField, openVerge, pennantSites } from './crimsonSurface.js';
import { buildCrimsonVerge } from './crimsonVerge.js';
import { buildCrimsonPennants } from './crimsonPennants.js';
import { coastalShrub, shoreWildflowers, coastCanopy, shadeTreeLod, bakeTreeTiles, collectTreeTiles, TREE_TILE, COVER_TREE_RADIUS } from './coastalBotany.js';
import * as CAVE_ART from './skullCaveArt.js';
import { createDescent, lowerApproaches, gradeMouths, portalTile, portalCut, portalClear, mouths, buildPortal } from './skullDescent.js';
import { createFallsPassage, northMouths, northPortal, gradeNorth, northTile, northCut, northClear, openGrottoCell, vaultGround } from './fallsPassage.js';
import { createVault, vaultBlocked, vaultCameraLimit, createLowerGallery } from './skullVault.js';
import { SKULL_FOOTPATH, peakPaths, fitPeak, fitSkullSpur, addSkullShelf } from './skullApproach.js';
import { DEEP_TREASURE_SITES } from '../dock/deepTreasure.js';
import { COAST_TONES, HARBOR_SURFACE_ON, harborSurfaceBlend } from './harborTerrainLook.js';
import { beachPorch,swimJetty,boardwalkAt,shoreClear } from './westBeachLanding.js';
// [Raul] PUMPFUN PIRATES on-foot island (PHASE 1 BLOCKOUT, layout review only). Loaded with island.html?foot=1 (dynamic
// import: the harbor / ship view never downloads or renders it). Two scales: from the ships you see the compact dock-town
// island (6 piers, 18 berths, arena untouched); step off and the dock town is the tip of a headland on a massive jungle
// island (~1.0 x 1.3 km, a few minutes to cross at 4.2 m/s). Heightmap (4 m grid) -> 5 x 5 chunks x 3 LODs streamed by
// camera distance + fog; jungle is instanced and streamed (nearest N trees). World frame: island centre (0,0), north = -z.
import { gfxFlags } from '../phoneMode.js';
import * as THREE from 'three';
import { Kit, M } from './kit.js';
import { createSkullGate } from './skullGate.js';
import { groundY } from './art.js';
import { groundMaterial } from './ground.js';
import { buildBirds, buildFlames, quayLight, buildNets, grassMaterial, islandSurface } from './look.js';
import { toon } from '../toon.js';
import { kitMesh, pickHouse, HOUSE_VARIANTS } from './townkit.js';
import * as CO from './coast.js';
import { activeDigs, spotById } from './digSpots.js';
import { createDigSite, digRise } from './digSpotArt.js';
import { AREA_TERRAIN, registerAreas, createAreas, FORT_WALKIN, RB_ON } from './areas/index.js'; // [island-rework] the six rework areas (lazy-built, per-area culling) // [island-rework] dig spots: one shared registry (baked coords; server lists generated from it)
import { buildHarborPaving } from './harborPaving.js';
import * as TavernSite from '../tavern/parcel.js';
import * as PV from './plazaTown.js'; // [Timothy] ?plaza=2 harbor town blockout (off by default)
import { fortHit, fortJumpCeiling, FORT_BATTERY, fortRidgeRock, fortMantleFloor, fortMantleMerlon, fortWestSillY } from './areas/fort.js';
export { FORT_GALLERY_COVER } from './areas/fort.js';
import { ropeApronContact, ropeLandingGround } from './areas/ropeBridge.js';
import { TRADE_ROW_ON } from './tradeConfig.js';
import { createTradeRow } from './tradeRow.js';
import { fishMarketStreamEnabled, createFishMarketStream, DOCKS_KIT, BATTERY_KIT } from './plazaShops.js';
import { paveCover, PAVE_TOWN_BB } from './paveCover.js'; // [ground-lowres] cut terrain under every street / floor so LOW 8 m LOD cannot poke through
import * as BT from './battery.js'; // [Timothy] headland battery: ramp, gun deck, playable guns
import { guildFloors,clearGuildDoor, GUILD_SITES, activeGuild } from './guildSites.js';
import { createGuildRow } from './guildRow.js';
import * as BA from './battleAreas.js'; // [Timothy] battle areas: MUSKET RANGE + SWORD PIT (pads, paths, art)
import * as COLI from './coliseum.js'; // [Emerly] intact colosseum (&coliseum=0 = off)
import { clearAt as cottageClearAt, indoorOrPadAt as cottagePadAt, COTTAGES_ON, COTTAGE_FORK_PAVING, COTTAGE_WALKS, inCottageFork } from './areas/cottages.js'; // [post/cottages] no trees/grass in cottages / well
const PV2 = COAST_ON_PV2();
// Tavern and its three approaches, with one tile of breathing room for
// distant terrain. Aligned to the native 4 m lattice in foot coordinates.
const TAVERN_LOT = {x0:-644,x1:-588,z0:0,z1:60};
const nearTavern = (x,z) => PV2 && x>=TAVERN_LOT.x0 && x<=TAVERN_LOT.x1 && z>=TAVERN_LOT.z0 && z<=TAVERN_LOT.z1;
function COAST_ON_PV2() { return PV.PLAZA_V2 && CO.COAST_ON; }
const COASTM = CO.COAST_ON;
export { CO }; // ?coast=1: town + berths built into the main island's west coast (js/island/coast.js); no round dock island
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { TREE_STYLE, trunkSize, trunkOverlaps, firstTrunkHit, removeTreesIn } from './treeCollision.js';
import { buildLighthouse, tickLighthouse } from '../lighthouseKit.js';
import { RBB_ON, COURT_ENTRY, fitBridgeLanding } from './areas/hillRound.js';
import { inPlateauHub, retirePlateauTrace } from './plateauHub.js';
import { crimsonSurvey, crimsonWalk } from './crimsonRoute.js';
import { gallowsGrade, gallowsSurface } from './gallowsLookout.js';
import { riverGrade, tidalWeight } from '../ocean.js';
import { RIVER_FX, riverMouthAt, riverSurfaceY } from './riverWater.js';
import { GROTTO } from './areas/lagoon.js';
export { GROTTO };
import { SUMMIT, summitPath, summitDistance, summitRect, summitWaterAt, basinHeight, inSummit } from './summit.js';

// ---------- layout ----------
// the dock town (round island) sits off the west coast, harbor face (+z local) to the open sea (west)
export const TOWN = { x: -640, z: -90, yaw: -Math.PI / 2 };
const TC = Math.cos(TOWN.yaw), TS = Math.sin(TOWN.yaw);
export const townToWorld = (lx, lz) => [TOWN.x + lx * TC + lz * TS, TOWN.z - lx * TS + lz * TC];
export const worldToTown = (x, z) => { const dx = x - TOWN.x, dz = z - TOWN.z; return [dx * TC - dz * TS, dx * TS + dz * TC]; };
// main street: a cobbled road on the land bridge from the town's back gate inland (town-local x = STREET.x, z from z0 to z1)
export const STREET = { x: 6, z0: -58, z1: -205, half: 7 };
// [rb-blender] BANKSY 1:33 PM "Probably remove the archway too": the gate lintel + its flag go with the symmetric fountain plaza; [v220] BANKSY 3:51 PM
// "remove the archways": the two 10 m gate towers (+ battlements + colliders) go too: the hill street opens straight onto the plaza (torches stay)
// (&rbarch=1 = keep it; &rbblend=0 or &roundabout=0 = the old gate exactly)
const GATE_ARCH_OFF = typeof location !== 'undefined' && !/[?&](rbblend|roundabout)=0(&|$)/.test(location.search) && !/[?&]rbarch=1(&|$)/.test(location.search);
// coastline traced from the Nublar-style reference (teardrop: broad north lobe, long tapering south), metres
const COAST = [[95,60],[150,40],[215,35],[270,45],[330,60],[385,85],[420,110],[430,150],[440,200],[432,250],[418,290],[395,330],[370,365],
  [345,400],[330,430],[318,470],[300,500],[280,520],[262,525],[250,505],[236,470],[220,430],[200,395],[180,365],[160,340],[150,320],[130,300],
  [110,285],[85,270],[60,255],[48,230],[45,200],[50,170],[62,140],[70,110],[80,85]].map(([x, y]) => [(x - 240) * 2.6, (y - 280) * 2.6]);
const ISLETS = [[420, 560, 38], [560, -420, 34], [-150, -770, 30]];
// Bell & Bone is one continuous shore. The salvage yard stays on the
// eastern rise, with a long western beach south of the open channel.
const bellRim = catmull([
  [-568,584],[-549,555],[-511,529],[-472,525],[-430,526],[-393,519],
  [-352,501],[-320,495],[-290,502],[-269,516],[-245,520],[-232,553],
  [-222,582],[-226,596],[-259,600],[-282,622],[-316,639],[-358,645],
  [-405,661],[-459,681],[-497,668],[-531,664],[-566,648],[-566,618]
], true, 8).slice(0,-1);
const bellShore = polygonDistance(bellRim);
const bellX = bellRim.map(p=>p[0]), bellZ = bellRim.map(p=>p[1]);
const bellWest = Math.min(...bellX), bellEast = Math.max(...bellX);
const bellNorth = Math.min(...bellZ), bellSouth = Math.max(...bellZ);
// Same spline and bounded ripple used in coastSD. The garrison alarm
// covers this whole island, not just the rectangular fort or another isle.
export function onPillyIsland(x,z) {
  if (!Number.isFinite(x+z)||x<bellWest-4||x>bellEast+4||z<bellNorth-4||z>bellSouth+4)return false;
  const shore=bellShore(x,z);
  const ripple=Math.abs(shore)<32?(vnoise(x*.055,z*.055)-.5)*8*(1-sm(0,32,Math.abs(shore))):0;
  return shore+ripple<=0;
}
const HEADLANDS = [[-548, -232, 34]];                                                                              // lighthouse point
const COVES = [[262, 300, 46, 'smugglers'], [-420, -470, 50], [470, 120, 40], [-240, 170, 36]];                    // bays cut into the coast
// mountain ranges: polylines [x, z, height, width]
const RANGES = [
  [[-300, -520, 55, 70], [-60, -585, 80, 80], [190, -505, 75, 80], [340, -330, 58, 70]],                          // north rim
  [[-110, -290, 50, 70], [10, -120, 78, 75], [60, 60, 95, 85], [90, 250, 120, 90], [70, 450, 80, 70], [45, 580, 40, 50]], // central spine
];
export const LAKE = { x: -205, z: -130, r: 58, y: 20 };                                                           // the lagoon below the falls
const RIVER = [[-205, -130], [-120, -96], [-30, -86], [20, -82], [100, -60], [200, -48], [320, -70], [430, -62], [520, -60]];
const FALLS_CLIFF = { x: -212, z: -236, h: 48, s: 2200 };
const PEAK = { x: 90, z: 250 };                                                                                   // the skull peak (summit)

// pirate trails: two closed loops (catmull-rom) + the main street feeds them at the town gate
const GATE = townToWorld(STREET.x, STREET.z1);
// [v105] coast mode: the west leg used to run ~500 m through the sea inlet (-280..0, 100..510); it now follows the inlet's east shore
// [bridge-path-fix] trail B: + [198, 292] keeps the loop on the dry beach round the east bay's tip (it cut 40 m through the sea there, swim)
const TRAIL_B = [[-120, -40], ...(COASTM ? [[-150, 60], [-140, 170], [-100, 290], [-30, 400], [20, 500]] : [[-210, 60], [-282, 150], [-200, 290], [-60, 420]]), [40, 540], [150, 420], [198, 292], [232, 252], [196, 150], [130, 150], [40, 60], [-30, -10]];
const ROPE_BRIDGE = { c: [16, -82], a: [16, -103], b: [16, -64] }; // [island-rework] a / b = the deck ends as live builds them (pinned for the D3 approaches)                                                              // trail A over the river gorge

// ---------- helpers ----------
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function segD(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz))); return [Math.hypot(px - ax - dx * t, pz - az - dz * t), t]; }
// The shorelines are fixed for the entire height grid. Compare squared
// distances without allocating a [distance, t] pair per edge. Use the same
// projection, ray crossing and final hypot as segD, including at vertices.
function polygonDistance(points) {
  const edges = points.map(([bx, bz], i) => {
    const [ax, az] = points[(i + points.length - 1) % points.length];
    const dx = bx - ax, dz = bz - az;
    return { ax, az, bz, dx, dz, len2: dx * dx + dz * dz };
  });
  // A segment's distance changes by at most the distance travelled. An
  // edge farther than the best by a tile diagonal at the centre therefore
  // cannot win anywhere in that tile. Keep the original order for ties.
  // A ray can cross distant edges, so give it its own unpruned row list.
  const size = 64, radius = 32, tiles = [], rows = [];
  function shortlist(i, j) {
    const x = (i + 0.5) * size, z = (j + 0.5) * size;
    const distances = edges.map(({ ax, az, dx, dz, len2 }) => {
      const u = x - ax, v = z - az;
      const t = len2 ? Math.max(0, Math.min(1, (u * dx + v * dz) / len2)) : 0;
      return Math.hypot(u - dx * t, v - dz * t);
    });
    const limit = Math.min(...distances) + size * Math.SQRT2 + 1e-6;
    return edges.filter((_, k) => distances[k] <= limit);
  }
  return (x, z) => {
    const ix = Math.floor(x / size), iz = Math.floor(z / size);
    let near = edges, crossings = edges;
    if (Math.abs(ix) <= radius && Math.abs(iz) <= radius) {
      const key = (iz + radius) * (2 * radius + 1) + ix + radius;
      near = tiles[key] ??= shortlist(ix, iz);
      crossings = rows[iz + radius] ??= edges.filter(({az, bz}) =>
        Math.max(az, bz) >= iz * size && Math.min(az, bz) <= (iz + 1) * size);
    }
    let best2 = Infinity, bestX = 0, bestZ = 0, inside = false;
    for (let i = 0; i < crossings.length; i++) {
      const { ax, az, bz, dx, dz } = crossings[i];
      if ((az > z) !== (bz > z) && x < dx * (z - az) / dz + ax) inside = !inside;
    }
    for (let i = 0; i < near.length; i++) {
      const { ax, az, dx, dz, len2 } = near[i];
      const u = x - ax, v = z - az;
      const t = len2 ? Math.max(0, Math.min(1, (u * dx + v * dz) / len2)) : 0;
      const rx = u - dx * t, rz = v - dz * t, d2 = rx * rx + rz * rz;
      if (d2 < best2) { best2 = d2; bestX = rx; bestZ = rz; }
    }
    const d = Math.hypot(bestX, bestZ);
    return inside ? -d : d;
  };
}
const mainShore = polygonDistance(COAST), harborShore = polygonDistance(CO.APRON);
const outerIslands = [...ISLETS, ...HEADLANDS];
const apronX = CO.APRON.map(p => p[0]), apronZ = CO.APRON.map(p => p[1]);
const apronX0 = Math.min(...apronX), apronX1 = Math.max(...apronX);
const apronZ0 = Math.min(...apronZ), apronZ1 = Math.max(...apronZ);
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
// A streamed tile reuses the same integer corners at every detail level.
// Preserve the exact double-precision samples and the off-map fallback.
const NOISE_RADIUS = 64, NOISE_STRIDE = NOISE_RADIUS * 2 + 1;
const noiseCorners = new Float64Array(NOISE_STRIDE * NOISE_STRIDE);
for (let j = -NOISE_RADIUS, q = 0; j <= NOISE_RADIUS; j++)
  for (let i = -NOISE_RADIUS; i <= NOISE_RADIUS; i++) noiseCorners[q++] = hash(i, j);
function vnoise(x, z) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  if (i >= -NOISE_RADIUS && i < NOISE_RADIUS && j >= -NOISE_RADIUS && j < NOISE_RADIUS) {
    const a = (j + NOISE_RADIUS) * NOISE_STRIDE + i + NOISE_RADIUS, b = a + NOISE_STRIDE;
    return (noiseCorners[a] * (1 - u) + noiseCorners[a+1] * u) * (1 - v) + (noiseCorners[b] * (1 - u) + noiseCorners[b+1] * u) * v;
  }
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
const fbm = (x, z, o = 4) => { let s = 0, a = 0.5, f = 1; for (let k = 0; k < o; k++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return s / (1 - Math.pow(0.5, o)); };
function catmull(pts, closed, step = 3) {
  const out = [], n = pts.length, P = (i) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < (closed ? n : n - 1); i++) { const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2), L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), k = Math.max(2, Math.ceil(L / step));
    for (let s = 0; s < k; s++) { const t = s / k, t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]); } }
  if (closed) out.push(out[0]); else out.push(pts[n - 1]); return out; }
const pathLen = (p) => { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; };
export const TRAILS = { A: crimsonSurvey(catmull,RB_ON), B: catmull(TRAIL_B, true) };
export const CRIMSON_WALK = RB_ON && RBB_ON ? crimsonWalk(TRAILS.A) : TRAILS.A;
// Keep all existing Crimson indices intact for missions, bridges and terrain edits.
const EAST_SPUR = COASTM && remoteOn() ? eastTrail() : [];
const thorn=COASTM && SOUTH_ON && RB_ON && RBB_ON ? thornTrail(catmull) : null;
const thornPaths=thorn ? thorn.areas.map(p=>p.pts) : [];
const thornSide=crimsonField(thornPaths);
// Only the Yellow Trail's Skull Hill -> fishing junction, not the loop
// around the coast or the separate walk into Skull Cave.
const skullLinkStart=TRAILS.B.findIndex(([x,z])=>x===130&&z===150);
export const SKULL_FISH_LINK=TRAILS.B.slice(skullLinkStart);
const skullLinkDist=(x,z)=>{
  if(x < -134||x > 145||z < -55||z > 165)return Infinity;
  let d=Infinity;
  for(let i=1;i<SKULL_FISH_LINK.length;i++)d=Math.min(d,segD(x,z,...SKULL_FISH_LINK[i-1],...SKULL_FISH_LINK[i])[0]);
  return d;
};
const RIVERP = catmull(RIVER, false, 4), RIVER_LEN = pathLen(RIVERP);
const STREETP = [townToWorld(STREET.x, STREET.z0), GATE];

// ---------- the heightmap ----------
export function coastSD(x, z) {
  let d = mainShore(x, z) + 9 * Math.sin(x * 0.021 + z * 0.013) + 5 * Math.sin(x * 0.047 - z * 0.039 + 1.3); // ragged coast
  // An axis distance bounds hypot from below. Only evaluate the actual
  // noise and radius where the feature can change the current distance.
  let radiusScale = 0;
  for (let i = 0; i < outerIslands.length; i++) {
    const p = outerIslands[i], dx = x - p[0], dz = z - p[1];
    if (Math.max(Math.abs(dx), Math.abs(dz)) > d + p[2] * (0.85 + 0.25) + 1e-6) continue;
    if (!radiusScale) radiusScale = 0.85 + 0.25 * vnoise(x * 0.03, z * 0.03);
    d = Math.min(d, Math.hypot(dx, dz) - p[2] * radiusScale);
  }
  // Reject distant tiles before evaluating the spline. Shore variation
  // is bounded by 4 m and fades out before the interior and deep water.
  if (Math.max(bellWest-x,x-bellEast,bellNorth-z,z-bellSouth) <= d+4) {
    const shore = bellShore(x,z);
    const ripple = Math.abs(shore) < 32
      ? (vnoise(x*.055,z*.055)-.5)*8*(1-sm(0,32,Math.abs(shore))) : 0;
    d = Math.min(d,shore+ripple);
  }
  for (let i = 0; i < COVES.length; i++) {
    const p = COVES[i], dx = x - p[0], dz = z - p[1];
    if (Math.max(Math.abs(dx), Math.abs(dz)) <= p[2] - d + 1e-6) d = Math.max(d, p[2] - Math.hypot(dx, dz));
  }
  if (COASTM) {
    const [lx, lz] = CO.w2t(x, z);
    // The apron lies inside its box and the two shoreline waves can
    // displace it by at most 7 + 4 metres.
    if (Math.max(apronX0 - lx, lx - apronX1, apronZ0 - lz, lz - apronZ1) <= d + 11 + 1e-6) {
      const rag = 1 - sm(-330, -300, lx) * (1 - sm(110, 140, lx)) * sm(-60, -20, lz);
      d = Math.min(d, harborShore(lx, lz) + rag * (7 * Math.sin(x * 0.03 + z * 0.017) + 4 * Math.sin(x * 0.07 - z * 0.05)));
    }
    const dx = lx - CO.ISLET.lx, dz = lz - CO.ISLET.lz;
    if (Math.max(Math.abs(dx), Math.abs(dz)) <= d + CO.ISLET.r * (0.8 + 0.4) + 1e-6)
      d = Math.min(d, Math.hypot(dx, dz) - CO.ISLET.r * (0.8 + 0.4 * vnoise(x * 0.05, z * 0.05)));
  }
  return d;
}
function rangeH(x, z) { let h = 0;
  for (const R of RANGES) for (let i = 0; i < R.length - 1; i++) { const a = R[i], b = R[i + 1], [d, t] = segD(x, z, a[0], a[1], b[0], b[1]);
    const H = a[2] + (b[2] - a[2]) * t, w = a[3] + (b[3] - a[3]) * t; h = Math.max(h, H * Math.exp(-(d * d) / (w * w))); }
  return h * (0.72 + 0.5 * Math.abs(fbm(x * 0.012, z * 0.012, 3) - 0.5) * 2); }
const gauss = (x, z, c, s) => Math.exp(-((x - c.x) ** 2 + (z - c.z) ** 2) / s);
// Keep protected shallow diving sites at their original depth. Only the
// open sea beyond the coastal shelf slopes into the larger-animal basin.
// All eight server-recognised wrecks keep a broad, flat local survey pad.
export const OFFSHORE_DEPTH = 64;
function offshoreBed(x,z,sd){
  const original=-2-Math.min(sd,70)*.22;
  if(!COASTM||sd<=120)return original;
  let factor=sm(120,330,sd);
  for(const site of DEEP_TREASURE_SITES){
    if(Math.abs(x-site.x)>108||Math.abs(z-site.z)>108)continue;
    factor=Math.min(factor,sm(48,108,Math.hypot(x-site.x,z-site.z)));
    if(factor<=0)return original;
  }
  return original+(Math.min(original,-OFFSHORE_DEPTH)-original)*factor;
}
const southWreck = DEEP_TREASURE_SITES.find(site=>site.id==='deep_south');
function rawH(x, z, sd) {
  if (sd > 0) {
    // Ease the new east beach down to the existing Southern Graveyard
    // dive platform. Keep the regular shallow band for canoe landings.
    let shelf = Math.min(sd,70);
    if (sd<70 && southWreck && Math.abs(x-southWreck.x)<72 && Math.abs(z-southWreck.z)<72) {
      const r = Math.hypot(x-southWreck.x,z-southWreck.z);
      shelf += (70-shelf)*sm(4,24,sd)*(1-sm(36,72,r));
    }
    return -2 - shelf*.22;
  }
  const t = -sd;
  let h = 0.8 + 2.4 * sm(0, 26, t) + 16 * sm(26, 190, t);                           // beach (~25 m of sand) -> lowland plateau ~19
  if (t > 40) h += (fbm(x * 0.006, z * 0.006) - 0.45) * 26 * sm(40, 150, t);       // rolling jungle hills + valleys
  if (t > 18) h += rangeH(x, z) * sm(18, 120, t);                                  // ranges stop short of most beaches (cliffs on the north rim)
  h += 34 * gauss(x, z, PEAK, 2400) * sm(0, 80, t);                                 // skull peak summit spike
  h += FALLS_CLIFF.h * Math.min(1, 1.4 * gauss(x, z, FALLS_CLIFF, FALLS_CLIFF.s));  // the cliff the falls drop off
  return h;
}

// grid (4 m), filled once: H, plus stamped distance fields for trails / river / street
const G = 4, X0 = COASTM ? -940 : -820, Z0 = -820, NX = COASTM ? 410 : 380, NZ = 400;                               // x -820..700, z -820..780
// Match the walker's native grid edge. Harbor world may permit clear open
// sea beyond the authored terrain, but never treat a dry edge as walkable.
export function insideTerrainWalkGrid(x,z) {
  const i=Math.round((x-X0)/G),j=Math.round((z-Z0)/G);
  return i>=1&&j>=1&&i<NX&&j<NZ;
}

const IDX = (i, j) => j * (NX + 1) + i;
const Hg = new Float32Array((NX + 1) * (NZ + 1)), SDg = new Float32Array(Hg.length);
const courtSoil = new Map();
const TRg = new Float32Array(Hg.length).fill(99), RVg = new Float32Array(Hg.length).fill(99), RVl = new Float32Array(Hg.length), STg = new Float32Array(Hg.length).fill(99);
function stamp(path, R, D, L = null, lv = null, inset = 0) {
  let s = 0; const Ltot = L ? pathLen(path) : 1;
  for (let k = 0; k < path.length - 1; k++) { const [ax, az] = path[k], [bx, bz] = path[k + 1], sl = Math.hypot(bx - ax, bz - az);
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - R - X0) / G)), i1 = Math.min(NX, Math.ceil((Math.max(ax, bx) + R - X0) / G));
    const j0 = Math.max(0, Math.floor((Math.min(az, bz) - R - Z0) / G)), j1 = Math.min(NZ, Math.ceil((Math.max(az, bz) + R - Z0) / G));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const [d, t] = segD(X0 + i * G, Z0 + j * G, ax, az, bx, bz); const q = IDX(i, j);
      if (d + inset < D[q]) { D[q] = d + inset; if (L) L[q] = lv((s + t * sl) / Ltot); } }
    s += sl; }
}
// [Raul] SWIM COVE (BANKSY): carve CO.SWIM_COVE into the west beach: pool floor (shallow west -> deep east), a low sand / rock rim
// that holds the raised still water, blended back into the beach by q = CO.SWIM_COVE.bank (ellipse units)
function coveH(lx, lz, h) { const C = CO.SWIM_COVE, q = CO.coveQ(lx, lz); if (q >= C.bank) return h; const dx = lx - C.lx;
  if (q < 1) return C.y - (0.7 + (C.y - C.bottom - 0.7) * sm(-30, 8, dx)) * (1 - sm(0.7, 1, q));
  const sand = 1 - sm(-20, 0, dx), rim = C.y + 0.6 * sm(1, 1.06 + 0.24 * sand, q), t = sm(1.18, C.bank, q); return rim * (1 - t) + h * t; }
export const SKULL = { x: PEAK.x, z: PEAK.z - 62 }; SKULL.y = rawH(SKULL.x, SKULL.z, coastSD(SKULL.x, SKULL.z)); // treasure-cave floor pad
const SKULL_TUNNELS=typeof CAVE_ART.skullTunnelBuild==='function'&&typeof CAVE_ART.skullTunnelBank==='function'&&
  !(typeof location!=='undefined'&&/[?&]skullTunnels=0(&|$)/.test(location.search));
// Old material debug switches also restore the original interior.
const SKULL_VAULT=typeof CAVE_ART.caveEnvelope==='function'&&
  !(typeof location!=='undefined'&&/[?&](?:skullVault|caveLight|caveStrata)=0(?:&|$)/.test(location.search));
export const SKULL_DESCENT=SKULL_TUNNELS&&COASTM&&
  !(typeof location!=='undefined'&&/[?&]skullDescent=0(?:&|$)/.test(location.search))
  ?createDescent(SKULL,CAVE_ART.skullForkLip,H):null;
if(SKULL_DESCENT)AREA_TERRAIN.paths.push(...lowerApproaches(TRAILS.B));
const yellowRidge=COASTM&&TOWERS.some(t=>t.side==='yellow');
const skullSpur=yellowRidge&&SKULL_TUNNELS;
if(yellowRidge)AREA_TERRAIN.paths.push(...peakPaths);
let LAYER = null;
export const FALLS_PASSAGE=COASTM?createFallsPassage(H):null;
const terrainMouths=[...(SKULL_DESCENT?mouths:[]),...(FALLS_PASSAGE?northMouths:[])];
const skullLocal=(x,z)=>[SKULL.x-x,SKULL.z-z];
// Local weather roof matches the authored hall and tunnel floors; the
// mountain and exterior cap above these ceiling heights stay exposed.
export function skullWeatherRange(x,z){
  if(Math.abs(x)<6.62&&z>-12.49&&z<5.42){
    // The real limestone ceiling rises above 7m toward the middle. Follow
    // its inset arch conservatively: higher than both visual LOD ceilings,
    // still inside the rock below the exterior cap (starts at 7.75m).
    const arch=SKULL_VAULT
      ? Math.cos(Math.PI*.5*Math.min(1,Math.abs(x)/6.5))*Math.sin(Math.PI*Math.min(1,(z+12.5)/17.9))
      : 0;
    return [-.55,SKULL_VAULT?7.10+1.12*arch:7.02];
  }
  if(SKULL_DESCENT&&z< -39){
    const bed=SKULL_DESCENT.floor(x,z)??SKULL_DESCENT.mouth(x,z,0,.19);
    if(bed!==null){
      const [a,,b]=SKULL_DESCENT.hub;
      return [bed-.55,bed+(Math.abs(x-a)<4.2&&Math.abs(z-b)<4.2?5.28:SKULL_DESCENT.mineRoof(x,z)||4.28)];
    }
    if(z< -44.1)return null;
  }
  if(!SKULL_TUNNELS||x>11||!CAVE_ART.skullTunnelInside(x,z))return null;
  const f=CAVE_ART.skullExitFloor?.(x,z)??CAVE_ART.skullTunnelFloor(z);
  return [f-.55,f+3.48];
}

const SKULL_EXIT=SKULL_TUNNELS&&CAVE_ART.SKULL_EXIT_ON;
if(SKULL_EXIT)AREA_TERRAIN.paths.push({id:'skull_east_ledge',pave:false,grade:false,hw:1.6,pts:CAVE_ART.SKULL_EXIT_TRAIL.map(([x,z])=>[SKULL.x-x,SKULL.z-z])});

const lowerClose=(x,z)=>SKULL_DESCENT&&z>226&&z<478&&x>17&&x<166;
const skullClose=(x,z)=>lowerClose(x,z)||x>SKULL.x-22&&x<SKULL.x+(SKULL_EXIT?30:22)&&z>SKULL.z-12&&z<SKULL.z+47;
export function skullJumpCeiling(x,z,y){
  const passage=FALLS_PASSAGE?.level(x,z,y);
  if(passage!=null)return passage+3.55;
  if(!lowerClose(x,z))return null;
  const bed=SKULL_DESCENT.floor(SKULL.x-x,SKULL.z-z);
  if(bed===null||Math.abs(y-SKULL.y-bed)>3.2)return null;
  return SKULL.y+bed+3.55;
}
function skullTunnelGround(x,z,y){
  if(FALLS_PASSAGE&&z> -188&&z< -180&&Math.abs(x+206)<=10)return vaultGround(x,z,H);
  const passage=FALLS_PASSAGE?.level(x,z,y)??FALLS_PASSAGE?.crown(x,z);
  if(passage!=null)return passage;
  if(!SKULL_TUNNELS||!skullClose(x,z))return null;
  if(!Number.isFinite(y))return SKULL_DESCENT?.crown(x,z)??null;
  const [a,b]=skullLocal(x,z);
  const localY=y-SKULL.y;
  if(lowerClose(x,z)){
    const bed=SKULL_DESCENT.floor(a,b);
    if(bed!==null&&localY>=bed-1.18&&localY<=bed+3.2)return SKULL.y+bed;
    const top=SKULL_DESCENT.crown(x,z);
    if(top!==null)return top;
  }
  if(Math.abs(a)<3&&b>=5.30&&b<7.0&&localY<2.4){
    const natural=H(x,z), landing=H(x,SKULL.z-7.0);
    const threshold=SKULL.y+(landing-SKULL.y)*sm(5.30,7.0,b);
    if(localY>=Math.min(-.45,threshold-SKULL.y-.30))return Math.max(natural,threshold);
  }
  if(a>-6.52&&a<6.52&&b>-12.50&&b<5.55&&localY>=-.45&&localY<2.4)
    return CAVE_ART.skullTunnelLayer(a,localY,b)?SKULL.y+(CAVE_ART.skullExitFloor?.(a,b)??CAVE_ART.skullTunnelFloor(b)):SKULL.y;
  return CAVE_ART.skullTunnelLayer(a,localY,b)?SKULL.y+(CAVE_ART.skullExitFloor?.(a,b)??CAVE_ART.skullTunnelFloor(b)):null;
}
function skullDressingBlocks(x,z,px,pz,y){
  if(!SKULL_VAULT||!Number.isFinite(y)||!skullClose(x,z))return false;
  const hit=(u,v)=>vaultBlocked(SKULL.x-u,y-SKULL.y,SKULL.z-v,SKULL_TUNNELS);
  // Allow a character loaded into an old save inside new art to walk free.
  return hit(x,z)&&!(Number.isFinite(px)&&Number.isFinite(pz)&&hit(px,pz));
}
function skullTunnelBlock(x,z,px,pz,y){
  if(!SKULL_TUNNELS||!Number.isFinite(y)||(!skullClose(x,z)&&!skullClose(px,pz)))return null;
  if(SKULL_DESCENT&&SKULL_DESCENT.jamb(x,y,z)&&!SKULL_DESCENT.jamb(px,y,pz))return true;
  const [a,b]=skullLocal(x,z),[c,e]=skullLocal(px,pz);
  return CAVE_ART.skullTunnelMove(a,y-SKULL.y,b,c,e,SKULL_DESCENT);
}
// On the steep outside approaches the two ends of an orbit boom can
// both clear the ground while the middle clips under the rising bank.
// Limit only a camera on the exterior side of these two surveyed mouths;
// the existing interior envelope continues to own the tunnel itself.
function lowerApproachCamera(fx,hy,fz,tx,ty,tz){
  if(!SKULL_DESCENT)return null;
  for(const m of mouths){
    const d=(fx-m.x)*m.into, td=(tx-m.x)*m.into;
    if(d>=0||d< -14||Math.abs(fz-m.z)>6||td>0||hy<H(fx,fz)+.35)continue;
    const n=Math.max(1,Math.min(90,Math.ceil(Math.hypot(tx-fx,ty-hy,tz-fz)/.16)));
    for(let i=1;i<=n;i++){
      const t=i/n,x=fx+(tx-fx)*t,z=fz+(tz-fz)*t,y=hy+(ty-hy)*t;
      if(y<Math.max(H(x,z),Htri(x,z))+.52)return (i-1)/n;
    }
    return 1;
  }
  return null;
}
export function skullTunnelCam(fx,hy,fz,tx,ty,tz){
  const clip=FALLS_PASSAGE?.camera(fx,hy,fz,tx,ty,tz);
  if(clip!=null)return clip;
  if(!SKULL_TUNNELS)return null;
  const approach=lowerApproachCamera(fx,hy,fz,tx,ty,tz);
  if(!skullClose(fx,fz))return approach;
  const ray=[SKULL.x-fx,hy-SKULL.y,SKULL.z-fz,SKULL.x-tx,ty-SKULL.y,SKULL.z-tz];
  const tunnel=CAVE_ART.skullTunnelCamera(...ray,SKULL_DESCENT);
  const limit=SKULL_VAULT?vaultCameraLimit(...ray,tunnel):tunnel;
  return approach===null?limit:limit===null?approach:Math.min(approach,limit);
}
const t0 = performance.now();
stamp(TRAILS.A, 14, TRg); stamp(TRAILS.B, 14, TRg); stamp(STREETP, 30, STg);
// [stairfix] BANKSY 1:37 PM: trail A's closing leg (the old dip path from the waterfalls plateau back to the gate, x -411..-298) is the stretch the
// high rope bridge replaced: with the roundabout on it loses its paint (dirt + cobbles), kerb stones and torches. The walk / heights / foliage
// clearance still use the whole loop (TRg); only the PAINT uses TRp. &roundabout=0 = the old paint exactly.
// [stairs2] + the Pirates' Climb stretch (the old trail line from the plaza rim down to the stair foot, x -432..-413.6, z -123.2..-96.4): the
// curved stairs replace it, so its dirt / cobble paint + kerbs go too (no stray old path beside the new flight; walk + heights unchanged)
const A_DEAD = (p) => RB_ON && ((RBB_ON && retirePlateauTrace(p[0],p[1])) || (p[0] > -411 && p[0] < -298 && p[1] > -96 && p[1] < -56) || (p[0] >= -298 && p[0] < -276.5 && p[1] > -68 && p[1] < -56) ||   // [v220] + the old drop off the plateau cliff beside the bridge landing (x -298 .. -276.5): the landing path joins trail A east of it
   (p[0] > -432 && p[0] < -413.6 && p[1] > -123.2 && p[1] < -96.4));
const TRAIL_A_PAINT = (() => { const out = [], A = TRAILS.A; let cur = []; for (const p of A) { if (A_DEAD(p)) { if (cur.length > 1) out.push(cur); cur = []; } else cur.push(p); } if (cur.length > 1) out.push(cur); return out; })();
// Keep the field on the exposed bed only, never on the retired valley trace.
if (EAST_SPUR.length) {
  TRAIL_A_PAINT.push(EAST_SPUR);
  stamp(EAST_SPUR,14,TRg);
}
// Keep the verge and the terrain LOD clear of adjoining branch roads.
const crimsonSide = crimsonField(LANDING_ON ? [...TRAIL_A_PAINT,
  ...FISH_PATHS.map(p=>catmull(p.pts,false,3))] : TRAIL_A_PAINT);
const doubloonSide=crimsonField([TRAILS.B]);
const lakeSide=crimsonField([summitPath]);
const DEAD_A = []; { let cur = []; for (const p of TRAILS.A) { if (A_DEAD(p)) cur.push(p); else if (cur.length) { DEAD_A.push(cur); cur = []; } } if (cur.length > 1) DEAD_A.push(cur); }
// [bridge-path-fix] BANKSY 6:59 PM "make the path stone paved all the way around island": the red (A) + yellow (B) trail loops get the
// Main Street cobble splat layer (layer 6 + COBBLE colour, the same shader + material: 0 extra geometry / draw calls, no height change).
// Not paved: near the dig spots (they stay sand / dirt), Raul's swim cove, the battle areas (Timothy's dirt floors), Main Street (already cobbled).
export const TRAIL_WIDTH = 6.6;
const PAVE = { full: TRAIL_WIDTH/2-.7, out: TRAIL_WIDTH/2+.7 }; // cobble material is unchanged; none of its edges need a stone mesh
// [ir2] + area paths flagged pave: true (the cells' connecting paths) get the same cobbles + kerbs as the loop
const PAVED_PATHS = AREA_TERRAIN.paths.filter(p => p.pave).map(p => {
  const end=p.paveTo ? p.pts.findIndex(q=>q[0]===p.paveTo[0]&&q[1]===p.paveTo[1]) : -1;
  return catmull(end<0?p.pts:p.pts.slice(0,end+1),false,3);
});
if(thorn) {
  // The two banks are separate. No cobbles on the riverbed.
  PAVED_PATHS.push(thorn.north,thorn.south,thorn.link,thorn.loop,thorn.gate);
  for(const path of thornPaths)stamp(path,14,TRg);
}
const WATERFALL_WALK = AREA_TERRAIN.paths.filter(p=>p.id==='cottage_waterfall_connector'||p.id==='wf_hill_trail').map(p=>{
  const path=catmull(p.pts,false,3);
  const end=p.paveTo?path.findIndex(q=>q[0]===p.paveTo[0]&&q[1]===p.paveTo[1]):-1;
  return end<0?path:path.slice(0,end+1);
});
// The callers use this distance only for <=5.5m and <15m tests. Index
// the original segments in 16m tiles with a full 16m envelope so every
// qualifying distance and all boundary ties use the identical segD math.
// No path samples, terrain, LOD corridor, plant positions or paint move.
const WF_DIST_TILE=16, WF_DIST_REACH=16;
const WF_DIST_BUCKETS=new Map();let wfDistDegenerate=false;
for(const path of WATERFALL_WALK)for(let i=1;i<path.length;i++){
  const [ax,az]=path[i-1],[bx,bz]=path[i],seg=[ax,az,bx,bz];
  if(ax===bx&&az===bz)wfDistDegenerate=true;
  for(let x=Math.floor((Math.min(ax,bx)-WF_DIST_REACH)/WF_DIST_TILE);x<=Math.floor((Math.max(ax,bx)+WF_DIST_REACH)/WF_DIST_TILE);x++)
    for(let z=Math.floor((Math.min(az,bz)-WF_DIST_REACH)/WF_DIST_TILE);z<=Math.floor((Math.max(az,bz)+WF_DIST_REACH)/WF_DIST_TILE);z++){
      const key=x*1024+z;if(!WF_DIST_BUCKETS.has(key))WF_DIST_BUCKETS.set(key,[]);
      WF_DIST_BUCKETS.get(key).push(seg);
    }
}
function waterfallWalkDistance(x,z) {
  if(x<-387||x>-219||z<-222||z>-51)return Infinity;
  if(wfDistDegenerate)return NaN;
  if(!Number.isFinite(x)||!Number.isFinite(z))return WF_DIST_BUCKETS.size?NaN:Infinity;
  const near=WF_DIST_BUCKETS.get(Math.floor(x/WF_DIST_TILE)*1024+Math.floor(z/WF_DIST_TILE));
  if(!near)return Infinity;
  let d=Infinity;
  for(const seg of near)d=Math.min(d,segD(x,z,...seg)[0]);
  return d;
}
const COTTAGE_FORK_PAINT = COTTAGES_ON && RB_ON && RBB_ON ? COTTAGE_FORK_PAVING.map(p => catmull(p,false,1)) : [];
const PVg = new Float32Array(Hg.length).fill(99); for (const P of TRAIL_A_PAINT) stamp(P, 8, PVg); stamp(TRAILS.B, 8, PVg); for (const P of [...PAVED_PATHS,...COTTAGE_FORK_PAINT]) stamp(P, 8, PVg);
// Paint only. Do not grade the green or feed these short walks to the trail editor.
const COURT_PAINT = COTTAGE_WALKS.map(({id,pts,inset}) => {
  // Sweep the garden lane into the waterfall road at its inside bend.
  const lane=id==='balcony_garden' && RB_ON && RBB_ON
    ? [...pts.slice(0,3),[-378,-165.8],[-375.8,-169.8],[-374.4,-172.6]]:pts;
  return {path:catmull(lane,false,1),inset};
});
for (const {path,inset} of COURT_PAINT) stamp(path, 8, PVg, null, null, Math.min(inset,.6));
// The smithy lane skirts dig54. Keep its entire 3 m dig circle and a
// soft shoulder clear, without erasing the curve into the front door.
const PAVE_DIGS = activeDigs().map(d => [d.x,d.z,SOUTH_ON&&d.id==='dig54']);
// [path-hotfix] BANKSY 9:48-9:50 PM (live v175) 'how do i get up here' / 'and this before bridge': the cobbles wrapped up the bridge
// cuttings' near-vertical walls (stretched, read as a climbable stone terrace). Paving is the walk surface only: none past ~35 deg (grade 0.7),
// so cutting walls, slot walls and scarps keep the rock / cliff paint and read as cliff.
const PAVE_FLAT = (g) => 1 - sm(0.55, 0.75, g);
function paveAt(q, x, z, d = PVg[q]) { if (d > PAVE.out) return 0; let w = 1 - (RB_ON && RBB_ON && inPlateauHub(x,z) ? sm(1.7,2.75,d) : sm(PAVE.full,PAVE.out,d));
  for (const [dx, dz, smithy] of PAVE_DIGS) {
    if (Math.abs(x - dx) >= 9 || Math.abs(z - dz) >= 9) continue;
    w *= sm(smithy?3.65:6,smithy?5.15:9,Math.hypot(x-dx,z-dz));
  }
  if (COASTM) { const [lx, lz] = CO.w2t(x, z); // The range's coarse reach box includes the whole village fork. Only
    // the marked throat may share its paving; firing floors are still dirt.
    if (BA.near(lx, lz) && (!COTTAGE_FORK_PAINT.length || !inCottageFork(x,z) || BA.inRange(lx,lz))) return 0;
    w *= sm(CO.SWIM_COVE.bank + 0.1, CO.SWIM_COVE.bank + 0.5, CO.coveQ(lx, lz)); }
  // Keep the receiving bay gravel. The through road stays continuous.
  if(x>25 && x<203 && z>-397 && z< -274){
    const [track]=gallowsSurface(x,z);
    w*=1-.93*track*sm(4.5,7,Math.abs(crimsonSide(x,z)));
  }
  return w;
}
// Draw each walk once, independent of the terrain triangle size. The other
// consumers of TRg / PVg (navigation, foliage culling and charts) stay in metres.
const _roadMaskCache = {};
export function roadMask(low) {
  const step = low ? 1.5 : 1;
  if (_roadMaskCache[step]) return _roadMaskCache[step];
  const field=walkField({x0:X0,z0:Z0,nx:NX,nz:NZ,cell:G,step,paint:visiblePaint,protectRoutes:true});
  const radius=TRAIL_WIDTH/2;
  const widthAt=(x,z,w)=>{
    // Taper into the existing parapets instead of painting over their sides.
    if(Math.abs(x-16)<9 && z>=-155 && z<=-40)
      w-=1.34*sm(-155,-145,z)*(1-sm(-50,-40,z));
    if(thorn && x>244 && x<277 && z>-94 && z< -22)
      w-=.48*sm(-94,-80,z)*(1-sm(-36,-22,z));
    // Ease into the high bridge abutment only. The fork keeps full width.
    if(RB_ON && RBB_ON && inPlateauHub(x,z))
      w-=(w-2.80)*(1-sm(1.2,7,Math.hypot(x+273.03,z+71.11)));
    return w;
  };
  for(const path of [...TRAIL_A_PAINT,TRAILS.B,...PAVED_PATHS,...COTTAGE_FORK_PAINT])
    field.strip(path,radius,true,widthAt);
  if(LANDING_ON){
    field.strip([[-206,-55],[-202,-55.3],[-197,-55.7]],radius);
    // Union both survey lines into one market court on the inland side
    // of Gilly's pier. No long unwalkable sliver between the two roads.
    field.strip([[-239,-57.2],[-226,-57.4],[-217,-56.7],[-211,-56.3],[-206,-55]],radius);
  }
  for(const {path,inset} of COURT_PAINT)field.strip(path,radius-inset);
  // Preserve the dirt continuations beyond paveTo, including Waterfall Hill.
  for(const p of AREA_TERRAIN.paths)if(!p.pave||p.paveTo)
    field.strip(catmull(p.pts,false,3),p.id.startsWith('skull_lower_')||p.id==='skull_east_ledge'?p.hw:radius,false,widthAt);
  // The two trestle aprons meet at the water's edge, never beneath the span.
  if(RB_ON && RBB_ON){
    field.strip(summitPath,radius,true,(x,z,w)=>{
      const d=Math.min(Math.hypot(x-SUMMIT.castle[0],z-SUMMIT.castle[1]),
                       Math.hypot(x-SUMMIT.skull[0],z-SUMMIT.skull[1]));
      return 2.18+(w-2.18)*sm(1,9,d);
    });
    field.strip([SUMMIT.castle,[-223.45,-212.51]],2.18);
    field.strip([[-196.52,-215.50],SUMMIT.skull],2.18);
  } else field.strip(summitPath,radius,false);
  if(COASTM)for(const path of BA.PATHS)field.strip(path.map(p=>CO.t2w(...p)),radius,false);
  if(!(typeof location!=='undefined' && /[?&]ramps=0/.test(location.search)))
    for(const r of RAMPS)field.strip([[r.ax,r.az],[r.bx,r.bz]],Math.min(r.hw,radius),false,widthAt);
  field.preserve((x,z)=>{
    if(RB_ON && RBB_ON && x< -272 && x> -280 && z> -77 && z< -65){
      // End the cul-de-sac square at the last bridge course.
      return Math.min(paveAt(0,x,z,0),sm(-1.7,.2,x+272.84+.099*(z+71.09)));
    }
    return paveAt(0,x,z,0);
  });
  field.strip(STREETP,STREET.half+1.9);
  if(COASTM){
    const apron=(lx,lz,hx,hz,weight)=>{
      const a=townToWorld(lx,lz),b=townToWorld(hx,hz);
      field.apron(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1]),
        (x,z)=>weight(...worldToTown(x,z)));
    };
    apron(96,-24,214,80,BT.pave);
    if(COLI.COLISEUM_ON)apron(62,-84,112,-30,COLI.pave);
  }
  field.clear(GROTTO.x0,GROTTO_REAR_Z,GROTTO.x1,GROTTO.z1,(x,z)=>grottoFloorAt(x,z,H(x,z)));
  return (_roadMaskCache[step]=field.finish());
}
const gridBi = (D, x, z) => { const fx = Math.min(NX - 1e-3, Math.max(0, (x - X0) / G)), fz = Math.min(NZ - 1e-3, Math.max(0, (z - Z0) / G)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  return (D[IDX(i, j)] * (1 - u) + D[IDX(i + 1, j)] * u) * (1 - v) + (D[IDX(i, j + 1)] * (1 - u) + D[IDX(i + 1, j + 1)] * u) * v; };
stamp(RIVERP, 40, RVg, RVl, (u) => LAKE.y * (1 - u) + (-1.2) * u);                  // river surface: lake level -> sea
for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
  const x = X0 + i * G, z = Z0 + j * G, q = IDX(i, j), sd = coastSD(x, z); SDg[q] = sd;
  let h = rawH(x, z, sd);
  // river: carved channel; where it cuts the spine it becomes a gorge (walls stay steep because the land around is high)
  const rd = RVg[q]; if (rd < 40 && sd < 6) { const lvl = RVl[q]; h = Math.min(h, lvl - 2.2 + Math.max(0, rd - 5) * 0.5 + Math.max(0, rd - 11) * 2.6); }   // steep gorge walls
  // lake basin with a raised rim, so the lagoon holds water at LAKE.y
  const ld = Math.hypot(x - LAKE.x, z - LAKE.z);
  if (ld < LAKE.r) {
    h = Math.min(h, LAKE.y - 1.2 - 5 * Math.sqrt(1 - ld / LAKE.r));
    // Deepen only the submerged basin. The 16 m rim and outlet keep their
    // existing floor, while the central shelf tapers smoothly into the bank.
    h -= 7 * (1 - sm(13, LAKE.r - 16, ld));
  }
  // [clean-water] widen river outflow throat: rim used to pinch at rd>9 while the channel is w≈10..11
  else if (ld < LAKE.r + 45) { const rim = sm(11, 18, rd); if (rim > 0.001) h = Math.max(h, (LAKE.y + 1.4 + (ld - LAKE.r) * 0.12) * rim + h * (1 - rim)); }
  // trails: ease the ground towards a smoothed level (walkable switchbacks come with the art pass)
  if (TRg[q] < 5 && h > 0.6) h = h * 0.85 + Math.max(1.4, h) * 0.15;
  // land bridge + main street from the town gate inland (flat cobbles, cut into any hill it meets)
  const [lx, lz] = worldToTown(x, z), sx = Math.abs(lx - STREET.x);
  if (lz < -40 && lz > STREET.z1 - 30) {
    const ys = COASTM ? CO.QUAY.y + 0.4 + Math.max(0, -lz - 50) * 0.11 : 3.6 + Math.max(0, -lz + STREET.z0) * 0.035, w = 1 - sm(STREET.half + 12, STREET.half + 26, sx), along = sm(STREET.z1 - 30, STREET.z1, lz);
    const flat = STREET.half + 14 + Math.min(45, Math.max(0, -lz - 105) * 0.6), bridge = sx < flat ? ys : ys - (sx - flat) * 0.9;     // the land bridge's own shoulders
    h = lz > STREET.z1 ? Math.max(h, bridge) * (1 - w) + ys * w : h * (1 - along * w) + Math.max(h, ys) * along * w;
  }
  // the dock town keeps its own terrain disc: the big terrain sits just under it (no seams, no z-fight)
  if (COASTM) {
    // The town stamps, fort, battle courts and swim cove lie within the
    // apron span. Leave the seaward end open for the dredged channel.
    // The headland's zero-weight land clamp also applies outside town.
    if (lx >= apronX0 && lx <= apronX1 && lz >= apronZ0) {
      coastH(); h = coveH(lx, lz, h);
    } else if (sd < 0) h = Math.max(h, 0);
  } else { const rT = Math.hypot(lx, lz); if (rT < 104) { const gy = groundY(lx, lz) - 0.6; h = rT < 90 ? Math.max(Math.min(h, gy), lz < -50 && sx < STREET.half + 14 ? h : gy) : Math.max(h, gy); } }
  function coastH() { // [coast] stone quay + plaza flat, mole, cliff headland, fort knoll
    const e = sm(-64, -52, lz) * sm(CO.PLAZA.lx0 - 12, CO.PLAZA.lx0, lx) * (1 - sm(CO.PLAZA.lx1, CO.PLAZA.lx1 + 12, lx));
    if (lz <= 0.5) h = h * (1 - e) + CO.QUAY.y * e;
    if (PV2) h = PV.plazaGround(lx, lz, h);   // [Timothy] v2 dock corner apron
    if (lz > 0.5 && lx > -320 && lx < 132 && sd > 0) h = Math.min(h, -3.5 - Math.min(lz, 60) * 0.12);   // dredged harbor: berths + quay stay deep
    // Taper the dry side under the boardwalk into the sea. Keep the
    // dredged bed and all mooring depths unchanged past the first grid cell.
    if(PV2 && lx> -308 && lx< -177 && lz> -8 && lz<4){
      const weight=sm(-308,-297,lx)*(1-sm(-190,-177,lx))*sm(-8,-.35,lz)*(1-sm(1,4,lz));
      const grade=-.68-.38*lz+.19*Math.sin(.27*lx)+.12*Math.cos(.57*lx);
      h+=(Math.min(h,grade)-h)*weight;
    }
    if (!PV2 && ((Math.abs(lx - CO.MOLE.lx) < CO.MOLE.w / 2 + 1 && lz > -2 && lz < CO.MOLE.lz1) || Math.hypot(lx - CO.MOLE.lx, lz - CO.MOLE.lz1) < CO.MOLE.tipR)) h = CO.MOLE.y;
    const hd = Math.hypot(lx - CO.HEADLAND.lx, lz - CO.HEADLAND.lz); if (sd < 0) h = Math.max(h, CO.HEADLAND.top * (1 - sm(CO.HEADLAND.r * 0.6, CO.HEADLAND.r * 1.5, hd)) * sm(-2, 6, -sd));
    const fd = Math.hypot(lx - CO.FORT.lx, lz - CO.FORT.lz); if (fd < CO.FORT.r * 2.8) h = Math.max(h, CO.FORT.top * (1 - sm(CO.FORT.r, CO.FORT.r * 2.8, fd)));
    h = BT.ground(lx, lz, h); // [Timothy] battery ramp + gun deck
    { const ba = BA.stamp(lx, lz, h); h = ba.h; if(ba.pad<4.3)courtSoil.set(q,ba.pad); if (ba.d < TRg[q]) TRg[q] = ba.d; } // [Timothy] battle areas: level pads + dirt floors / paths
    if (COLI.COLISEUM_ON) { const c = COLI.stamp(lx, lz, h); h = c.h; if(c.d<4.3)courtSoil.set(q,Math.min(c.d,courtSoil.get(q)??99)); if (c.d < TRg[q]) TRg[q] = c.d; }
    if (PV.VILLAGE_ON && PV.villageGround) h = PV.villageGround(lx, lz, h, PV.STREET_Y); // [post-village] lot floors + plaza extension
    if (PV.hallGround) h = PV.hallGround(lx, lz, h); // [Timothy v312] the widened Squad Hall's ground stays on the street grade (js/island/hillStreet.js)
    if (PV.casinoGround) h = PV.casinoGround(lx, lz, h); // [Timothy] THE GOLDEN DOUBLOON CASINO: the hall's ground = the street level (js/island/casinoData.js)
    h = paveCover(lx, lz, h); // [ground-lowres] lower any leftover hillside under streets, plazas and building floors
    if (PV2) h = CO.moleShore(lx, lz, h);
    // Keep both grid rows straddling the quay seam under its flat edge.
    // The old terrain crest split the shadow along the first cobble course.
    if (PV2 && sx<=11 && lz>=-56 && lz<=-52) h=Math.min(h,PV.STREET_Y-.04);
  }
  const sk = Math.hypot(x - SKULL.x, z - (SKULL.z + 8)); if (sk < 32) h = h + (SKULL.y - h) * (1 - sm(19, 32, sk));
  if(SKULL_TUNNELS&&Math.abs(x-SKULL.x)<23&&z>SKULL.z-2.25&&z<SKULL.z+35){
    const bank=CAVE_ART.skullTunnelBank(SKULL.x-x,SKULL.z-z);
    if(bank>0)h=Math.max(h,SKULL.y+bank);
  }
  Hg[q] = h;
}
// [v105] rope bridge approaches: the gorge walls ran up past the deck ends (a 4:1 wall = no way on or off). Carve a 5 m ramp cut
// (grade 0.5) into each wall along the bridge axis, so trail A walks straight onto the deck and off the far side.
const BRIDGE_ENDS = [];
{ const c = ROPE_BRIDGE.c, deckY = H(c[0], c[1]) + 24, out = (dz) => { let z = c[1]; while (H(c[0], z) < deckY && Math.abs(z - c[1]) < 90) z += dz; return z; };
  const za = out(-1), zb = out(1);
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const x = X0 + i * G, z = Z0 + j * G, ax = Math.abs(x - c[0]); if (ax > 6) continue;
    const along = z < za ? za - z : z > zb ? z - zb : -1; if (along < 0 || along > 60) continue;
    const q = IDX(i, j), tgt = deckY - 0.1 + along * 0.5, w = 1 - sm(3, 6, ax); if (Hg[q] > tgt) Hg[q] += (tgt - Hg[q]) * w; }
  BRIDGE_ENDS.push([c[0], za], [c[0], zb]); }
// [v105] carved ramps: the reachability check (js/dev/reach.js) found one walkable shelf cut off by steep faces on every side (the
// river bank inside the gorge, ~540 m², 16 m up); this ramp (grade 0.67) leads down onto it from trail A's side. Each is cut / filled to a straight
// grade (≤ 0.7) 5 m wide, 3 m past each end, and painted + kept clear like a trail. [fromX, fromZ, toX, toZ] foot frame.
// [bridge-path-fix] + the two rope-bridge cuttings (8 m wide floor): trail A's plateau east of the south slot -> the slot top, and the
// north slot top -> trail A's west slope (the ridge between was a 20-35 m wall); + a ramp up the 7 m scarp trail A climbs at x -150 (west of the bridge)
// keep = [x0, x1, z0, z1]: cells the ramp must not re-grade (the rope bridge's slot steps: their profile is cut to the deck, ropeBridge.js)
export const RAMPS = [[-116, -108, -104, -100], [46, -148.6, 17, -150.6, 4, [10, 22, -149, -100]], [15, -46, -32, -31.6, 4, [10, 22, -66, -47]], [-138, -42.1, -164, -45.6, 3]]
  .map(([ax, az, bx, bz, hw = 2.5, keep = null]) => { const L0 = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L0, uz = (bz - az) / L0, e = 3;
    const a = [ax - ux * e, az - uz * e], b = [bx + ux * e, bz + uz * e]; return { ax: a[0], az: a[1], bx: b[0], bz: b[1], ay: H(...a), by: H(...b), L: L0 + 2 * e, ux, uz, hw, keep }; });
for (const r of (typeof location !== 'undefined' && /[?&]ramps=0/.test(location.search)) ? [] : RAMPS) { const pts = [[r.ax, r.az], [r.bx, r.bz]];
  const i0 = Math.max(0, Math.floor((Math.min(r.ax, r.bx)  - 8 - X0) / G)), i1 = Math.min(NX, Math.ceil((Math.max(r.ax, r.bx) + 8 - X0) / G));
  const j0 = Math.max(0, Math.floor((Math.min(r.az, r.bz)  - 8 - Z0) / G)), j1 = Math.min(NZ, Math.ceil((Math.max(r.az, r.bz) + 8 - Z0) / G));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const [d, t] = segD(X0 + i * G, Z0 + j * G, r.ax, r.az, r.bx, r.bz), q = IDX(i, j); if (d > r.hw + 2.5) continue;
    const w = 1 - sm(r.hw, r.hw + 2.5, d), cx = X0 + i * G, cz = Z0 + j * G, kp = r.keep && cx > r.keep[0] && cx < r.keep[1] && cz > r.keep[2] && cz < r.keep[3];
    if (!kp) Hg[q] += (r.ay + (r.by - r.ay) * t - Hg[q]) * w; TRg[q] = Math.min(TRg[q], d); } }
// [island-rework] area terrain: flat floors (pads: [x0, x1, z0, z1, y], hard edges = chunky cut walls) + trails (painted + kept clear like trails A / B)
// pads: [x0, x1, z0, z1, y, blend = 0]: blend > 0 eases the ground outside the rect into the floor over `blend` m (only where the floor is ABOVE it = a ramp up)
for (const [x0, x1, z0, z1, y, bl = 0] of AREA_TERRAIN.pads) for (let j = Math.max(0, Math.floor((z0 - bl - Z0) / G)); j <= Math.min(NZ, Math.ceil((z1 + bl - Z0) / G)); j++) for (let i = Math.max(0, Math.floor((x0 - bl - X0) / G)); i <= Math.min(NX, Math.ceil((x1 + bl - X0) / G)); i++) {
  const x = X0 + i * G, z = Z0 + j * G, d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)), q = IDX(i, j);
  if (d === 0) Hg[q] = y; else if (bl > 0 && d < bl && Hg[q] < y) Hg[q] += (y - Hg[q]) * (1 - sm(0, bl, d)); }
// cuts: [ax, az, ay, bx, bz, by, hw]: lower the ground (never raise it) to just under a ramp / stair deck from a (y ay) to b (y by), so a
// deck built over it always sits ON TOP (the area hides the cut with retaining walls). Only grid points within hw + G/2 are touched.
for (const [ax, az, ay, bx, bz, by, hw, soft = 0] of AREA_TERRAIN.cuts || []) { const m = hw + (soft || G * 0.5); // [ir2] soft = the cut's sides ease out over soft m (a cutting, not a slot)
  for (let j = Math.max(0, Math.floor((Math.min(az, bz) - m - Z0) / G)); j <= Math.min(NZ, Math.ceil((Math.max(az, bz) + m - Z0) / G)); j++)
    for (let i = Math.max(0, Math.floor((Math.min(ax, bx) - m - X0) / G)); i <= Math.min(NX, Math.ceil((Math.max(ax, bx) + m - X0) / G)); i++) {
      const [d, t] = segD(X0 + i * G, Z0 + j * G, ax, az, bx, bz); if (d > m) continue; const q = IDX(i, j), yl = ay + (by - ay) * t - 0.45;
      Hg[q] = soft ? Math.min(Hg[q], Hg[q] + (yl - Hg[q]) * (1 - sm(hw, m, d))) : Math.min(Hg[q], yl); } }
for (const p of AREA_TERRAIN.paths) { const path = catmull(p.pts, false, 3); stamp(path, 12, TRg); }
stamp(summitPath, 12, TRg);
// [clean-water] grade area paths to a walkable max rise/run (fishing approach / plateau→ziplines); ZERO added props
for (const p of AREA_TERRAIN.paths) {
  if (p.grade === false) continue;
  const path = catmull(p.gradePts || p.pts, false, 2), hw = p.hw || (p.pave ? 3.2 : 2.6);
  if (path.length < 2) continue;
  const ys = path.map(([x, z]) => H(x, z)), ds = [0];
  for (let i = 1; i < path.length; i++) ds.push(ds[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const L = ds[ds.length - 1] || 1, y0 = ys[0], y1 = ys[ys.length - 1];
  // Finish the climb at the first landing. The boardwalk stays level and
  // the watercourse under the span is carved separately after this pass.
  const west=p.id==='wf_hill_trail'?path.findIndex(([x,z])=>x===SUMMIT.castle[0]&&z===SUMMIT.castle[1]):-1;
  const tgt = ds.map((s) => west>0
    ? y0+(SUMMIT.landingY-y0)*Math.min(1,s/ds[west])
    : y0+(y1-y0)*(s/L));
  if(p.id==='cottage_waterfall_connector'){
    // Keep the first stretch low in the wooded valley. Smooth an existing
    // survey and limit uphill/downhill grade to .34, rather than raising
    // the whole valley to a linear ramp. Fix both existing connections.
    for(let i=1;i<tgt.length-1;i++){
      let y=0,n=0;
      for(let k=Math.max(0,i-3);k<=Math.min(ys.length-1,i+3);k++){y+=ys[k];n++;}
      const a=y0+(ds[i])*.34,b=y1-(L-ds[i])*.24;
      tgt[i]=Math.max(b,Math.min(a,y/n));
    }
    for(let i=1;i<tgt.length-1;i++){
      const change=.34*(ds[i]-ds[i-1]);
      tgt[i]=Math.max(tgt[i-1]-change,Math.min(tgt[i-1]+change,tgt[i]));
    }
    for(let i=tgt.length-2;i>0;i--){
      const change=.34*(ds[i+1]-ds[i]);
      tgt[i]=Math.max(tgt[i+1]-change,Math.min(tgt[i+1]+change,tgt[i]));
    }
  }
  const accY = new Map(), accW = new Map();
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1], ay = tgt[i], by = tgt[i + 1];
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - hw - 3 - X0) / G)), i1 = Math.min(NX, Math.ceil((Math.max(ax, bx) + hw + 3 - X0) / G));
    const j0 = Math.max(0, Math.floor((Math.min(az, bz) - hw - 3 - Z0) / G)), j1 = Math.min(NZ, Math.ceil((Math.max(az, bz) + hw + 3 - Z0) / G));
    for (let j = j0; j <= j1; j++) for (let ii = i0; ii <= i1; ii++) {
      const x = X0 + ii * G, z = Z0 + j * G, [d, t] = segD(x, z, ax, az, bx, bz);
      if (d > hw + 3) continue;
      const q = IDX(ii, j), w = 1 - sm(hw * 0.55, hw + 3, d);
      if (w <= 1e-3) continue;
      const y = ay + (by - ay) * t;
      accY.set(q, (accY.get(q) || 0) + y * w); accW.set(q, (accW.get(q) || 0) + w);
    }
  }
  const ascent=p.id==='cottage_waterfall_connector'?WATERFALL_WALK[0]:null;
  const ascentHeights=ascent?.map(q=>H(...q));
  for (const [q, w] of accW) {
    let ww = Math.min(1, w), target=accY.get(q)/w;
    if(p.id==='cottage_waterfall_connector'){
      const x=X0+q%(NX+1)*G,z=Z0+Math.floor(q/(NX+1))*G;
      let d=Infinity, joinY=target;
      for(let i=1;i<ascent.length;i++){
        const [dist,t]=segD(x,z,...ascent[i-1],...ascent[i]);
        if(dist<d){d=dist;joinY=ascentHeights[i-1]*(1-t)+ascentHeights[i]*t;}
      }
      // Match the longitudinal grade of the main road at the junction.
      // Preserve its centre and broaden the corner instead of a sharp lip.
      target+=(joinY-target)*(1-sm(4,11,d));
      ww*=sm(2.5,5,d);
    }
    Hg[q] = Hg[q] * (1 - ww) + target * ww;
  }
}
// Fit the tower supports into the two existing hilltops. Only the footprint is level.
for(const t of TOWERS)for(let z=t.z-20;z<=t.z+20;z+=G)for(let x=t.x-20;x<=t.x+20;x+=G){
  const q=IDX((x-X0)/G,(z-Z0)/G);
  Hg[q]=towerGrade(t,x,z,Hg[q]);
}
// Fit pads to the survey grid, including the islet centred halfway between grid lines.
for(const s of STATIONS){
  const x0=G*Math.floor((s.x-s.fade)/G),z0=G*Math.floor((s.z-s.fade)/G);
  for(let z=z0;z<=s.z+s.fade;z+=G)for(let x=x0;x<=s.x+s.fade;x+=G){
    const q=IDX((x-X0)/G,(z-Z0)/G);
    Hg[q]=gradeSouth(s,x,z,Hg[q]);
  }
}
// Ease the original Crimson shoulder down to the shop and pier together.
if(LANDING_ON)for(let z=-64;z<=-56;z+=G)for(let x=-220;x<=-180;x+=G){
  const q=IDX((x-X0)/G,(z-Z0)/G);
  Hg[q]=gradeShore(x,z,Hg[q]);
}
for (let z=summitRect.z0;z<=summitRect.z1;z+=G) {
  for (let x=summitRect.x0;x<=summitRect.x1;x+=G) {
    const q=IDX((x-X0)/G,(z-Z0)/G);
    Hg[q]=basinHeight(x,z,Hg[q]);
  }
}
// D3 approach treads use the same grade after generic path stamps: those
// stamps had filled the lower slot back up through the stairs.
for (let x=12;x<=20;x+=4) for(let z=-116;z<=-48;z+=4){
  const q=IDX((x-X0)/G,(z-Z0)/G);
  Hg[q]=ropeLandingGround(x,z,Hg[q]);
}
// [ground-lowres] later stamps (area pads / path grades) can raise cells we already cut. Re-apply the paved
// cut over the town bbox so every street and floor vertex stays under its slab, including the 4 m corners
// just outside a footprint that bilinear H() still samples from inside the room.
{ const bb = PAVE_TOWN_BB; const [wx0, wz0] = townToWorld(bb.lx0, bb.lz1), [wx1, wz1] = townToWorld(bb.lx1, bb.lz0);
  const i0 = Math.max(0, Math.floor((Math.min(wx0, wx1) - 8 - X0) / G)), i1 = Math.min(NX, Math.ceil((Math.max(wx0, wx1) + 8 - X0) / G));
  const j0 = Math.max(0, Math.floor((Math.min(wz0, wz1) - 8 - Z0) / G)), j1 = Math.min(NZ, Math.ceil((Math.max(wz0, wz1) + 8 - Z0) / G));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = X0 + i * G, z = Z0 + j * G, t = worldToTown(x, z), q = IDX(i, j); Hg[q] = paveCover(t[0], t[1], Hg[q]); } }
// The short plaza-facing shoulder just below the Treasure Trader is graded
// to the existing uphill centerline, not leveled. Keep the first two shop
// sills and the road core untouched; the outer verge feathers back into plaza.
const traderShoulder = (lx, lz) => COASTM && lx > -10 && lx < 4 && lz > -68 && lz < -56;
if (COASTM) {
  // Town axes are multiples of the 4 m grid here. Snapshot the unmodified
  // centerline first so the cut is applied symmetrically to both mesh and feet.
  const [x0,z0] = townToWorld(-10,-56), [x1,z1] = townToWorld(4,-68);
  const jCenter=Math.round((townToWorld(STREET.x,-64)[1]-Z0)/G);
  for(let i=Math.floor((x0-X0)/G);i<=Math.ceil((x1-X0)/G);i++) {
    const x=X0+i*G, grade=Hg[IDX(i,jCenter)];
    for(let j=Math.floor((z0-Z0)/G);j<=Math.ceil((z1-Z0)/G);j++){
      const [lx,lz]=worldToTown(x,Z0+j*G); if(!traderShoulder(lx,lz))continue;
      const shoulder=sm(-10,-2,lx)*(1-sm(2,4,lx));
      const mouth=sm(-68,-64,lz)*(1-sm(-60,-56,lz));
      const q=IDX(i,j); Hg[q]+=(grade-Hg[q])*shoulder*mouth;
    }
  }
}
// Gallows grades are applied before saved terrain edits, on the works floor and both approaches.
// The patrol basin and the temple are outside this blend.
for (let j=Math.max(0,Math.floor((-397-Z0)/G));j<=Math.min(NZ,Math.ceil((-274-Z0)/G));j++)
  for(let i=Math.max(0,Math.floor((25-X0)/G));i<=Math.min(NX,Math.ceil((203-X0)/G));i++){
    const q=IDX(i,j); Hg[q]=gallowsGrade(X0+i*G,Z0+j*G,Hg[q]);
  }
// Re-bed the uphill and downhill runs between the gorge and the two
// foothills. Blend the banks over the existing grid so feet, drawn terrain,
// ground paint and terrain edits see one height. Keep the river below.
if (COASTM) {
  const east=[[52,-146,55.7],[66,-140,50.95],[92,-129,40.4],[113,-120,32.65],[130,-114,27.5]];
  const west=[[-28,-33,46.26],[-34,-32,44.95],[-44,-32,41.25],[-64,-33.5,33.1],[-76,-34.8,28.85],[-90,-36.4,25.72]];
  for (const line of [east,west]) {
    const [ax,az]=line[0], [bx,bz]=line.at(-1);
    for (let x=Math.floor(Math.min(ax,bx)/G)*G;x<=Math.max(ax,bx);x+=G)
      for(let z=Math.floor((Math.min(az,bz)-13)/G)*G;z<=Math.max(az,bz)+13;z+=G){
        let distance=Infinity, height=0;
        for(let i=1;i<line.length;i++){
          const [a,b,y]=line[i-1],[u,v,h]=line[i];
          const [d,f]=segD(x,z,a,b,u,v);
          if(d<distance){distance=d;height=y+(h-y)*f;}
        }
        const weight=(1-sm(5,13,distance))*sm(0,10,Math.min(Math.abs(x-ax),Math.abs(x-bx)));
        const q=IDX((x-X0)/G,(z-Z0)/G);
        Hg[q]+=(height-Hg[q])*weight;
      }
  }
  // Take the cross-slope out of the last step on each 90-degree turn.
  for(const z of [-152,-148,-48,-44]){
    const j=(z-Z0)/G, centre=Hg[IDX((16-X0)/G,j)];
    for(const x of [12,20]){
      const q=IDX((x-X0)/G,j);
      Hg[q]+=(centre-Hg[q])*(z< -100?.61:.94);
    }
  }
}
// Ease the last dry shoulder into the 9 m timber causeway. At x=487
// both the terrain triangles and the walker interpolate to deck Y=2.95.
// Leave the existing beach slope and waterline beyond x=488 intact.
if(EAST_SPUR.length) for(const [x,bed] of [[484,3.10],[488,2.90]]) {
  for(let z=-168;z<=-144;z+=G) {
    const q=IDX((x-X0)/G,(z-Z0)/G);
    Hg[q]+=(bed-Hg[q])*(1-sm(8,16,Math.abs(z+156)));
  }
}
const MOUTH_OLD_HEIGHT = new Map();
// Preserve a navigable centre below the local trough envelope. Blend out
// inside the original banks. Saved terrain edits are still applied last.
if(COASTM&&!(typeof location!=='undefined'&&/[?&]sailall=0(?:&|$)/.test(location.search)))for(let x=400;x<=516;x+=G)for(let z=-76;z<=-48;z+=G){
  const q=IDX((x-X0)/G,(z-Z0)/G),d=RVg[q];
  const w=sm(400,426,x)*(1-sm(497,516,x))*(1-sm(4,9.5,d));
  const bed=riverGrade(x,0)-2.08-3.35*tidalWeight(x,z);
  // Keep any pre-existing absolute editor heights referenced to the old shelf.
  const original=Hg[q], oldWeight=sm(436,455,x)*(1-sm(491,512,x))*(1-sm(4,10,d));
  const prior=original+(Math.min(original,-1.22)-original)*oldWeight;
  Hg[q]+=(Math.min(original,bed)-original)*w;
  if(Math.abs(Hg[q]-prior)>1e-5) MOUTH_OLD_HEIGHT.set(q,prior);
}
// The switchback below Skull Hill is painted along the Yellow Trail, but
// formerly followed the untouched mountain's short humps and cross-slope.
// Use a gently filtered station profile on the existing 4m lattice, level
// the tread across its width and ease its banks back into the same hill.
// Preserve the survey and the branch to the cave; saved height edits keep
// their old reference (absolute height) where the authored grade was changed.
const YELLOW_OLD_HEIGHT = new Map();
if(COASTM&&SKULL_FISH_LINK.length>2){
  const path=SKULL_FISH_LINK,ys=path.map(([x,z])=>H(x,z)),ds=[0];
  for(let i=1;i<path.length;i++)ds.push(ds[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
  const L=ds.at(-1),profile=ys.map((y,i)=>{
    let n=0,tot=0;
    for(let j=0;j<ys.length;j++){
      const d=Math.abs(ds[i]-ds[j]);
      if(d>16)continue;
      const w=1-sm(0,16,d);
      n+=w;tot+=ys[j]*w;
    }
    return y+(tot/n-y)*sm(0,10,Math.min(ds[i],L-ds[i]));
  });
  // Avoid following a short 1:1 scarp in the middle of the climb.
  // Preserve each end and the original height at the cave trail junction.
  const join=path.findIndex(([x,z])=>x===SKULL_FOOTPATH.pts[0][0]&&z===SKULL_FOOTPATH.pts[0][1]);
  if(join>=0)profile[join]=ys[join];
  const anchor=Math.max(0,join);
  const slope=.60, surveyed=profile.slice();
  // A symmetric slope envelope keeps the smooth road near the original
  // hillside (don't pile the whole descent into a tall downhill bank).
  // Both existing connection heights are fixed.
  for(let i=anchor+1;i<profile.length-1;i++){
    let lo=Infinity,hi=-Infinity;
    for(let j=anchor;j<profile.length;j++){
      const span=slope*Math.abs(ds[i]-ds[j]);
      lo=Math.min(lo,surveyed[j]+span);hi=Math.max(hi,surveyed[j]-span);
    }
    const start=ds[i]-ds[anchor],end=L-ds[i];
    profile[i]=Math.max(surveyed[anchor]-slope*start,surveyed.at(-1)-slope*end,
      Math.min(surveyed[anchor]+slope*start,surveyed.at(-1)+slope*end,(lo+hi)*.5));
  }
  const best=new Map();
  for(let i=1;i<path.length;i++){
    const [ax,az]=path[i-1],[bx,bz]=path[i],r=12;
    for(let j=Math.max(0,Math.floor((Math.min(az,bz)-r-Z0)/G));j<=Math.min(NZ,Math.ceil((Math.max(az,bz)+r-Z0)/G));j++)
      for(let k=Math.max(0,Math.floor((Math.min(ax,bx)-r-X0)/G));k<=Math.min(NX,Math.ceil((Math.max(ax,bx)+r-X0)/G));k++){
        const q=IDX(k,j),x=X0+k*G,z=Z0+j*G,[d,t]=segD(x,z,ax,az,bx,bz);
        if(d>=r||(best.has(q)&&best.get(q).d<=d))continue;
        best.set(q,{d,s:ds[i-1]+t*(ds[i]-ds[i-1]),y:profile[i-1]+t*(profile[i]-profile[i-1])});
      }
  }
  for(const [q,{d,s,y}] of best){
    const w=(1-sm(5.2,12,d))*sm(0,16,Math.min(s,L-s));
    if(w<=.001)continue;
    const old=Hg[q],next=old+(y-old)*w;
    if(Math.abs(next-old)>1e-4){YELLOW_OLD_HEIGHT.set(q,old);Hg[q]=next;}
  }
}
// Grotto's floor was stamped only on interior grid nodes; the first row behind it rose ~40 m
// inside the chest's last metre. Extend just this existing pad to the immediately adjacent row.
const GROTTO_REAR_J = Math.floor((GROTTO.z0 - Z0) / G), GROTTO_REAR_Z = Z0 + GROTTO_REAR_J * G;
const GROTTO_MIN_I = Math.ceil((GROTTO.x0 - X0) / G), GROTTO_MAX_I = Math.floor((GROTTO.x1 - X0) / G);
const GROTTO_OLD_HEIGHT = new Map();
const grottoFloorAt = (x, z, h) => h <= GROTTO.y + 1 && x >= GROTTO.x0 && x <= GROTTO.x1 && z >= GROTTO_REAR_Z && z <= GROTTO.z1;
for (let i = GROTTO_MIN_I; i <= GROTTO_MAX_I; i++) {
  const q = IDX(i, GROTTO_REAR_J);
  if (Hg[q] > GROTTO.y) { GROTTO_OLD_HEIGHT.set(q, Hg[q]); Hg[q] = GROTTO.y; }
}
// Grade the sand after the other built-in pads, before saved terrain edits.
if (PV2) {
  for (let z=TAVERN_LOT.z0; z<=TAVERN_LOT.z1; z+=G) for (let x=TAVERN_LOT.x0; x<=TAVERN_LOT.x1; x+=G) {
    const q=IDX((x-X0)/G,(z-Z0)/G), [lx,lz]=worldToTown(x,z);
    Hg[q]=TavernSite.ground(lx,lz,Hg[q]);
  }
}
// The walk, the ground mesh, lights and foliage now all sample this bed.
const WALK_ORIGINAL = COASTM && RB_ON && RBB_ON ? gradeWalks({
  crimson:CRIMSON_WALK, doubloon:TRAILS.B, wharf:EAST_SPUR, thorn,
  ascent:WATERFALL_WALK[0], connector:WATERFALL_WALK[1], lake:summitPath,
  grid:Hg,x0:X0,z0:Z0,nx:NX,nz:NZ,cell:G,shore:summitDistance
}) : new Map();
if(COASTM && RB_ON && RBB_ON)fitBridgeLanding(H,(x,z,y)=>{
  const q=IDX((x-X0)/G,(z-Z0)/G);
  if(Hg[q]<=y)return;
  if(!WALK_ORIGINAL.has(q))WALK_ORIGINAL.set(q,Hg[q]);
  Hg[q]=y;
});
// Local survey of Hangman's Bridge. Edit offsets are in centimetres, in
// runs [first x, z, ...offsets east every 4 m]. The old build brush used
// the mountain before the trails were cut. Rebase just those offsets so
// loading the existing world yields the same bed as a fresh island.
// Keep the stored values intact: later strokes still change the surface
// metre for metre, and removing the stroke restores the graded hillside.
const GORGE_BASE=new Map();
if(COASTM && RB_ON && RBB_ON){
  const index=(x,z)=>IDX((x-X0)/G,(z-Z0)/G);
  const survey=[
    [24,-164,-49],
    [24,-160,-178],
    [16,-156,-176,-680,-93],
    [12,-152,-332,-157,-289,-277,-115,11,-78,2],
    [16,-148,-25,-92,-201,-58,26,47,68,109,59],
    [16,-144,-33],
    [24,-144,-1024,-310],
    [24,-140,-908,-289],
    [12,-136,-22],
    [24,-136,-554,-283],
    [12,-132,-314,-129],
    [24,-132,-316,-301],
    [12,-128,-351],
    [4,-124,-1,-176],
    [-4,-120,-3,-8,-58,-331,-5,-1],
    [24,-120,-213],
    [-8,-116,-3,-12,-75,-171,-438,-17,-7],
    [24,-116,-403,-155],
    [-8,-112,-7,-21,-35,-42,298,-28,-14,-3,-11,-302,-28,-19,-5],
    [-12,-108,-1,-10,-26,-41,-49,-46,-34,-17,-23,-53,-83,-90,-72,-321,-7],
    [-12,-104,-1,-9,-23,-38,-45,-43,-31,-113,-52,-105,-151,-166,-141,-88,-32,-2],
    [12,-64,-12,-134,-10],
    [-4,-60,-53,-153,-17],
    [12,-60,-11,-270,-95,-40],
    [-8,-56,-84,-567,-939,-265,-7,203,-251,-42,-12],
    [-12,-52,67,-327,-853,-1134,-1377,-1213,1520,-375,-1],
    [-16,-48,14,65,-367,-779,-1023,192,1621,347,-63,-5,-69,-16],
    [-12,-44,61,963,1647,1285,113,-299,-256,-113,-84,-791,-263,-14],
    [-56,-40,-28,-8,-8,-3,-4,-6,-78,-300,-306,-14,-153,-191,-212,-232,-253,-273,-306,-592,21,-73,-900,-638,-382,-22],
    [-56,-36,-69,-114,-208,-229,-188,-304,-250,-109,-126,-124,-156,-187,-210,-300,-517,-1372,-1754,-360,260,14,-1089,-388,-50,-5],
    [-56,-32,37,-21,-70,-76,-205,-267,-231,-125,-120,-98],
    [-12,-32,-14,-159,-437,-771,-1248,-1857,-286,885,128,-768,-437,-10],
    [-56,-28,45,-46,69,5,-113,-236,-220,-273,-186,-8],
    [-12,-28,-28,-190,-535,-946,-1132,-1440,-286,864,131,-148,-157],
    [-56,-24,157,113,154,149,73,-54,-304,-632,-2],
    [-12,-24,-28,-175,-590,-1102,-1319,-1487,-174,987,294,-228,-238],
    [-56,-20,-15,125,311,295,153,5,-207,-532,-204],
    [-12,-20,-12,-126,-543,-1154,-1373,-1605,-159,937,183,-30,-34],
    [-56,-16,48,76,179,378,312,100,-84,-423,-509,-5],
    [-8,-16,-61,-472,-1205,-1499,-1656,-240,736,-56,-1],
    [-56,-12,-4,17,127,184,347,176,-23,-311,-654,-405,-11],
    [-8,-12,-62,-446,-1675,-2202,-2039,-230,460,-127,-118,-28],
    [-48,-8,23,259,351,295,49,-192,-507,-812,-1121,-452,-83,-1295,-2067,-2372,-2718,-246,630,-217,-1046,-763,-33],
    [-48,-4,1,-1,41,434,233,-107,-377,-737,-1221,-1639,-273,-1134,-2148,-2522,-2878,-475,413,-221,-1932,-856,-157],
    [-48,0,13,3,-106,-89,350,32,-231,-580,-1091,-1666,-2070,-367,-2255,-2632,-2841,-2858,-2864,-2639,-2135,-1337,-316,-13],
    [-48,4,16,21,-96,-99],
    [-28,4,226,-185,-453,-910,-1485,-2063,-2161,-1018,-2051,-2343,-2523,-2580,-2647,-1971,-1454,-435,-106,-7,-1],
    [-48,8,1,10,-19,-15],
    [-24,8,-125,-344,-681,-1192,-1640,-2333,-2619,-1280,-833,-1704,-1843,-2439,-1453,-1379,-673,-263,-81,-27,-2],
    [-24,12,131,-83,-435,-824,-1193,-1608,-2304,-2481,-538,-839,-1668,-1056,-1408,-1410,-754,-402,-196,-107,-42,-4],
    [-24,16,53,-94,-389,-601,-820,-1046,-1350,-1851,-2092,-1727,-496,-784,-1092,-1091,-679,-471,-307,-217,-106,-27],
    [-16,20,-29,-213,-406,-623,-799,-1063,-1524,-1972,-420,-493,-646,-716,-629,-583,-478,-353,-197,-61],
    [-52,24,179,330,8],
    [-36,24,1,7,-36,-2],
    [-12,24,4,-61,-143,-478,-616,-952,-1464,-1751,-711,-421,-565,-748,-809,-698,-484,-276,-104],
    [-56,28,121,1586,2054,1155,787,262,113,-110,-137],
    [-8,28,12,285,114,-303,-544,-969,-1443,-1552,-316,-543,-775,-893,-796,-545,-302,-126],
    [-56,32,183,1841,2443,2138,1820,528,198,-29,-108],
    [-4,32,287,356,144,-54,-494,-874,-1280,-177,-354,-582,-732,-678,-466,-267,-113],
    [-52,36,441,726,1159,1400,444,156,25,-7],
    [-4,36,54,314,269,197,-67,-332,-726,-957,-166,-294,-429,-416,-302,-187,-80],
    [-44,40,38,106,8,5],
    [8,40,158,243,-41,-321,-673,-844,-241,-379,-186,-162,-105,-40],
    [-28,44,-110],
    [12,44,147,296,-59,-405,-717,-836,-202,-76,-66,-35,-6],
    [12,48,2,474,149,-182,-406,-667,-770,-117,-6],
  ];
  const red=crimsonField([CRIMSON_WALK]);
  // Fair the two dry banks only. Keep every sample supporting the stair
  // treads, the two trail beds and the wet ravine in its original place.
  for (const [x0,x1,z0,z1] of [[-36,68,-192,-100],[-64,64,-68,52]]) {
    const nx=(x1-x0)/4+1, nz=(z1-z0)/4+1, count=nx*nz;
    const src=new Float32Array(count), weight=new Float32Array(count);
    const cells=[], fixed=[];
    for(let j=0;j<nz;j++) for(let i=0;i<nx;i++){
      const x=x0+i*4,z=z0+j*4,k=j*nx+i, y=src[k]=Hg[index(x,z)];
      const slot=Math.abs(x-16)<=4 && (z<=-104 && z>=-152 || z>=-64 && z<=-44);
      const road=slot || z!==-100 && z!==-68 && (Math.abs(red(x,z))<=6 || Math.abs(doubloonSide(x,z))<=6);
      if(road){fixed.push([x,z,y]);continue;}
      if(!i||!j||i===nx-1||j===nz-1)continue;
      const edge=Math.min(x-x0,x1-x,z<-100?z-z0:z1-z);
      weight[k]=sm(0,18,edge)*sm(19,32,y);
      cells.push(k);
    }
    const target=src.slice();
    for(const k of cells){
      const x=x0+k%nx*4, z=z0+Math.floor(k/nx)*4;
      // Close the old straight ramp beyond the bend in the Crimson Trail.
      if(z>=-36 && z<0 && Math.abs(x-16)<=4){
        const left=k-(x-8)/4, u=(x-8)/16;
        target[k]=src[left]*(1-u)+src[left+4]*u;
      }
      // Roll into a gentler verge next to the flat bed, then allow a
      // steeper rise into the ridge. Do not raise low river-facing rock.
      for(const [a,b,y] of fixed){
        const dx=a-x,dz=b-z,d=Math.sqrt(dx*dx+dz*dz);
        target[k]=Math.min(target[k], y+1.65*d-3.6*sm(0,6,d));
      }
    }
    // Relax the shoulders with the edges and both road profiles fixed.
    let h=target.slice(),next=src.slice();
    for(let pass=0;pass<24;pass++){
      for(const k of cells){
        const mean=(2*(h[k-1]+h[k+1]+h[k-nx]+h[k+nx])+
          h[k-nx-1]+h[k-nx+1]+h[k+nx-1]+h[k+nx+1])/12;
        const fair=Math.min(target[k]+2, .95*mean+.05*target[k]);
        next[k]=src[k]+(fair-src[k])*weight[k];
      }
      const swap=h; h=next; next=swap;
    }
    for(const k of cells){
      const q=index(x0+k%nx*4,z0+Math.floor(k/nx)*4);
      if(Hg[q]===h[k])continue;
      if(!WALK_ORIGINAL.has(q))WALK_ORIGINAL.set(q,Hg[q]);
      Hg[q]=h[k];
      GORGE_BASE.set(q,h[k]);
    }
  }
  for(const [x,z,...cm] of survey)for(let k=0;k<cm.length;k++){
    const q=index(x+k*G,z);
    GORGE_BASE.set(q,Hg[q]-cm[k]/100);
  }
}
// Keep the terrain editor's original height reference on the two cuts.
function setMouthHeight(x,z,h){
  const q=IDX((x-X0)/G,(z-Z0)/G);
  if(!WALK_ORIGINAL.has(q))WALK_ORIGINAL.set(q,Hg[q]);
  Hg[q]=h;
}
if(yellowRidge)fitPeak(H,setMouthHeight,catmull,G,doubloonSide);
// Sculpt the authored roof before saving the terrain brush's baseline. A
// centimetre edit must still lift the crown by one centimetre.
const skullRoof=new Map();
// Preserve v1106 terrain edit references on the 323 changed Skull Peak cells.
// Values are authored height-field samples, not user terrain edits.
const PEAK_EDIT_BASE=yellowRidge?new Map([[102179,110.55976104736328],[102182,110.84259033203125],[102183,110.0201644897461],[102589,112.54733276367188],[102590,113.49102783203125],[102591,113.18702697753906],[102592,111.57740020751953],[102593,110.01536560058594],[102594,109.12325286865234],[102999,113.14456176757812],[103000,115.00212097167969],[103001,115.44207000732422],[103002,113.21619415283203],[103003,110.50511169433594],[103004,108.99392700195312],[103005,108.67296600341797],[103010,108.67296600341797],[103011,107.71089172363281],[103410,114.1363296508789],[103411,115.86866760253906],[103412,115.08056640625],[103413,111.81616973876953],[103414,109.26979064941406],[103415,108.67296600341797],[103416,108.67296600341797],[103421,108.67296600341797],[103422,108.67296600341797],[103821,113.52507019042969],[103822,114.76160430908203],[103823,113.19255828857422],[103824,110.24034118652344],[103825,109.07259368896484],[103826,110.01081848144531],[103827,110.63358306884766],[103828,110.60453033447266],[103829,110.70742797851562],[103830,110.67076873779297],[103831,110.64083862304688],[103832,110.5983657836914],[103833,110.0338134765625],[104232,112.0438003540039],[104233,112.65794372558594],[104234,111.31548309326172],[104235,109.33526611328125],[104236,110.20902252197266],[104237,114.54313659667969],[104238,117.16264343261719],[104239,117.51119232177734],[104240,117.62106323242188],[104241,117.43389129638672],[104242,117.25574493408203],[104243,117.3848876953125],[104244,114.08206176757812],[104643,110.5124740600586],[104644,110.73474884033203],[104645,110.05342102050781],[104646,108.98252868652344],[104647,110.60087585449219],[104648,115.18382263183594],[104649,118.18634033203125],[104650,118.6579818725586],[104651,118.43992614746094],[104652,118.27001190185547],[104653,118.29822540283203],[104654,118.50965118408203],[104655,114.63340759277344],[105054,109.75458526611328],[105055,109.83287048339844],[105056,109.61579895019531],[105057,108.9543228149414],[105058,111.04463958740234],[105059,115.2602310180664],[105060,118.51042938232422],[105061,118.52102661132812],[105062,118.37513732910156],[105063,118.16352844238281],[105064,118.64863586425781],[105065,118.34397888183594],[105066,115.13475799560547],[105465,110.57518005371094],[105466,110.8365707397461],[105467,110.58966064453125],[105468,109.50206756591797],[105469,111.17648315429688],[105470,115.59847259521484],[105471,118.55436706542969],[105472,118.44490814208984],[105473,118.18983459472656],[105474,118.4352798461914],[105475,118.64130401611328],[105476,118.16719818115234],[105477,115.10132598876953],[105876,111.71033477783203],[105877,112.34325408935547],[105878,112.5758285522461],[105879,111.21221160888672],[105880,110.92723846435547],[105881,115.70465850830078],[105882,118.36661529541016],[105883,118.20905303955078],[105884,118.10834503173828],[105885,118.58439636230469],[105886,118.28819274902344],[105887,117.91600036621094],[105888,114.448486328125],[106287,112.379638671875],[106288,113.47232055664062],[106289,114.90655517578125],[106290,114.50630950927734],[106291,112.19361114501953],[106292,114.35215759277344],[106293,116.1740951538086],[106294,115.93988037109375],[106295,116.27730560302734],[106296,116.2520523071289],[106297,116.08951568603516],[106298,115.5633544921875],[106299,112.55805206298828],[106698,112.61199951171875],[106699,114.26435089111328],[106700,116.70893859863281],[106701,118.92436218261719],[106702,118.15999603271484],[106703,115.09931945800781],[106704,112.5565185546875],[106705,112.60424041748047],[106706,112.736572265625],[106707,112.61939239501953],[106708,112.56511688232422],[106709,112.24995422363281],[106710,111.25845336914062],[107108,110.37676239013672],[107109,112.46139526367188],[107110,114.74987030029297],[107111,118.0140609741211],[107112,122.2193603515625],[107113,125.46556091308594],[107114,124.98816680908203],[107115,121.99274444580078],[107116,118.63363647460938],[107117,116.49011993408203],[107118,115.73194122314453],[107119,115.99492645263672],[107120,116.57525634765625],[107121,116.6634750366211],[107519,109.2672348022461],[107520,111.9812240600586],[107521,114.968505859375],[107522,118.9998550415039],[107523,124.01485443115234],[107524,129.1732177734375],[107525,133.344970703125],[107526,133.9652557373047],[107527,131.94407653808594],[107528,129.66004943847656],[107529,127.92855072021484],[107530,126.68590545654297],[107531,125.30525970458984],[107532,123.1954116821289],[107930,108.25667572021484],[107931,111.98828125],[107932,115.82543182373047],[107933,120.52168273925781],[107934,125.9395980834961],[107935,131.3162841796875],[107936,135.81752014160156],[107937,138.57872009277344],[107938,139.14674377441406],[107939,138.28997802734375],[107940,136.2921142578125],[107941,133.46424865722656],[107942,130.13389587402344],[107943,126.81657409667969],[108341,110.14241790771484],[108342,113.44710540771484],[108343,117.17412567138672],[108344,122.43592834472656],[108345,127.97547912597656],[108346,133.20660400390625],[108347,137.4957733154297],[108348,140.19447326660156],[108349,140.9225311279297],[108350,140.28030395507812],[108351,138.5386199951172],[108352,135.9656219482422],[108353,132.8477020263672],[108354,129.6753387451172],[108752,112.16324615478516],[108753,114.42922973632812],[108754,118.5717544555664],[108755,124.30370330810547],[108756,129.83587646484375],[108757,134.78440856933594],[108758,138.74461364746094],[108759,141.31521606445312],[108760,142.19180297851562],[108761,141.76132202148438],[108762,140.27479553222656],[108763,137.9564666748047],[108764,135.0503387451172],[108765,132.02223205566406],[109164,115.21941375732422],[109165,119.56993103027344],[109166,125.68136596679688],[109167,131.23281860351562],[109168,135.99378967285156],[109169,139.73277282714844],[109170,142.23709106445312],[109171,143.2496795654297],[109172,143.00302124023438],[109173,141.73324584960938],[109174,139.63015747070312],[109175,136.95933532714844],[109176,134.1157684326172],[109575,115.73028564453125],[109576,119.6704330444336],[109577,126.09741973876953],[109578,131.87948608398438],[109579,136.83091735839844],[109580,140.7491912841797],[109581,143.42068481445312],[109582,144.5987091064453],[109584,143.40357971191406],[109585,141.4417266845703],[109586,138.82855224609375],[109587,136.0265350341797],[112048,136.2581024169922],[112049,135.1796417236328],[112050,132.90740966796875],[112051,130.02740478515625],[112052,127.1175537109375],[112458,130.04510498046875],[112459,130.89602661132812],[112460,130.7726593017578],[112461,129.8667449951172],[112462,128.31857299804688],[112463,126.21255493164062],[112464,122.84130096435547],[112868,122.22724914550781],[112869,124.15478515625],[112870,125.19820404052734],[112871,126.14991760253906],[112872,126.7636947631836],[112873,126.68370056152344],[112874,125.43753814697266],[112875,122.0272445678711],[112876,116.33139038085938],[113278,116.53588104248047],[113279,117.06603240966797],[113280,118.65145111083984],[113281,119.84126281738281],[113282,121.64714813232422],[113283,123.47041320800781],[113284,124.56165313720703],[113285,123.99139404296875],[113286,120.58465576171875],[113287,114.63069152832031],[113288,107.03509521484375],[113689,115.068603515625],[113690,115.49593353271484],[113691,115.95037078857422],[113692,115.74954986572266],[113693,117.58039093017578],[113694,119.82367706298828],[113695,121.34969329833984],[113696,121.03937530517578],[113697,117.72130584716797],[113698,111.8246841430664],[113699,104.30941772460938],[114100,111.44892883300781],[114101,111.76781463623047],[114102,112.13685607910156],[114103,112.85850524902344],[114104,114.4510269165039],[114105,116.09749603271484],[114106,117.12328338623047],[114107,116.567626953125],[114108,113.47431182861328],[114109,108.1116943359375],[114110,101.26177215576172],[114511,106.65875244140625],[114512,109.13011932373047],[114513,110.75746154785156],[114514,111.4384994506836],[114515,112.0417709350586],[114516,112.41279602050781],[114517,112.2994155883789],[114518,111.12908935546875],[114519,108.28681182861328],[114520,103.7124252319336],[114521,97.86244201660156],[114922,106.06210327148438],[114923,108.61944580078125],[114924,110.19287109375],[114925,110.50456237792969],[114926,109.94585418701172],[114927,108.80475616455078],[114928,107.31793975830078],[114929,105.38226318359375],[114930,102.74077606201172],[114931,98.96357727050781],[114932,94.15083312988281],[115334,107.89652252197266],[115335,109.4008560180664],[115336,109.37760925292969],[115337,107.82589721679688],[115338,105.40044403076172],[115339,102.7421646118164],[115340,100.14561462402344],[115341,97.62381744384766],[115342,94.45407104492188],[115746,107.47430419921875],[115747,107.26495361328125],[115748,105.280029296875],[115749,102.30879211425781],[115750,99.81675720214844],[115751,98.595703125],[115752,94.6946792602539],[116158,104.86695098876953],[116159,102.95172119140625],[116160,100.09001159667969],[116161,97.00704193115234],[116162,95.86038208007812]]):new Map();
if(skullSpur)fitSkullSpur(SKULL,H,(x,z,y)=>{
  const q=IDX((x-X0)/G,(z-Z0)/G);
  setMouthHeight(x,z,y);
  skullRoof.set(q,Hg[q]);
},G);
// Fair the short eastern edge of the authored brow into the lower hillside.
// Saved cells still use PEAK_EDIT_BASE/skullRoof, so the owner’s existing
// absolutes override these default grades unchanged. Keep the walkable east
// ledge at x>=108 and the jaw/ceiling west of x=100 entirely untouched.
if(skullSpur)for(let z=192;z<=228;z+=G){
  const a=H(96,z),b=H(108,z),w=.80*(1-sm(216,232,z));
  for(const x of [100,104]){
    const q=IDX((x-X0)/G,(z-Z0)/G);
    // Only operate on cliff samples authored by fitSkullSpur. The previous
    // reference in skullRoof remains the saved edit datum.
    if(!skullRoof.has(q))continue;
    const h=H(x,z),linear=a+(b-a)*(x-96)/12;
    const gain=x===100?w*(.23+.77*sm(192,204,z)):w;
    const y=h+(Math.min(h,linear)-h)*gain;
    if(y<h-.015)setMouthHeight(x,z,y);
  }
}
if(SKULL_DESCENT)gradeMouths(H,setMouthHeight);
if(FALLS_PASSAGE)gradeNorth(H,setMouthHeight);
// Fair one shallow, isolated FBM crease on the interior north-rim slope.
// This small unoccupied shoulder (over 130 m from both coast and dig site)
// is not the intentional cliff rim, temple cut, gorge, road or landing.
// The owner’s earlier brush datum remains exact; the original default
// heights still apply everywhere outside the feathered 24 x 40 m patch.
const NORTH_FOLD_BASE=new Map();
if(COASTM){
  const fair=[];
  for(let z=-424;z<=-392;z+=G)for(let x=272;x<=288;x+=G){
    const q=IDX((x-X0)/G,(z-Z0)/G),h=Hg[q];
    if(WALK_ORIGINAL.has(q)||skullRoof.has(q)||PEAK_EDIT_BASE.has(q)||GORGE_BASE.has(q)||MOUTH_OLD_HEIGHT.has(q)||GROTTO_OLD_HEIGHT.has(q)||YELLOW_OLD_HEIGHT.has(q))continue;
    const adjacent=(Hg[q-1]+Hg[q+1]+Hg[q-(NX+1)]+Hg[q+(NX+1)])*.25;
    const w=.72*sm(268,276,x)*(1-sm(284,292,x))*sm(-428,-416,z)*(1-sm(-400,-388,z));
    const y=h+Math.max(-1.15,Math.min(1.15,(adjacent-h)*w));
    if(Math.abs(y-h)>.025)fair.push([q,h,y]);
  }
  for(const [q,h,y] of fair){NORTH_FOLD_BASE.set(q,h);Hg[q]=y;}
}
// Apply only after every authored shoreline and underwater site is fitted.
// Existing saved terrain offsets retain their original height reference.
// Store old depths in a compact typed array; zero means untouched.
const OFFSHORE_EDIT_BASE=new Float32Array(Hg.length);
if(COASTM)for(let j=0;j<=NZ;j++)for(let i=0;i<=NX;i++){
  const q=IDX(i,j),before=Hg[q];
  if(SDg[q]<=120||Math.abs(before+17.4)>.001)continue;
  const y=offshoreBed(X0+i*G,Z0+j*G,SDg[q]);
  if(y<before-.004){OFFSHORE_EDIT_BASE[q]=before;Hg[q]=y;}
}

// Preserve the saved sculpting datum; cap the effective grid beneath the
// independent stone structure on every reload and terrain edit. At 4m
// aligned edges the low/far stitched terrain cannot bridge into the lane.
const BATTERY_EDIT_BASE=new Map();
if(COASTM)for(let z=12;z<=104;z+=G)for(let x=-712;x<=-636;x+=G){
  const q=IDX((x-X0)/G,(z-Z0)/G),[lx,lz]=worldToTown(x,z);
  const h=Hg[q],fit=BT.protectBatteryGround(lx,lz,h);
  // Retain the original base for every protected node, even if its default
  // height did not need cutting, so the owner's stored deltas are not reset.
  if(fit!==h || BT.protectBatteryGround(lx,lz,1e6)!==1e6){
    BATTERY_EDIT_BASE.set(q,h);Hg[q]=fit;
  }
}
function fittedBatteryHeight(q,h){
  if(!BATTERY_EDIT_BASE.has(q))return h;
  const i=q%(NX+1),j=(q-i)/(NX+1);
  return BT.protectBatteryGround(...worldToTown(X0+i*G,Z0+j*G),h);
}

// [stairfix] the paint distance: = TRg, except near the dead leg of trail A, where only the live trails / area paths count
const TRP_G = (() => { if (!DEAD_A.length) return TRg; const DG = new Float32Array(Hg.length).fill(99), OG = new Float32Array(Hg.length).fill(99), T = new Float32Array(TRg); for (const P of DEAD_A) stamp(P, 14, DG);
  for (const P of TRAIL_A_PAINT) stamp(P, 14, OG); stamp(TRAILS.B, 14, OG); for (const p of AREA_TERRAIN.paths) stamp(catmull(p.pts, false, 3), 12, OG);
  for (let q = 0; q < DG.length; q++) if (DG[q] < 14 && DG[q] <= TRg[q] + 1e-3) T[q] = OG[q]; return T; })();
// [v105] on-foot walk rules (navigability pass): uphill grade limit (rise / run), tree + rock colliders. ?slope=1.2 / ?trees=0 for tests
const QS = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
export const SHALLOWS_ON = QS.get('shallows') === '1'; // [v348] t1829u: the old overlapping foot_shallows sea, opt-in only
export const WALK_RULES = { slope: +(QS.get('slope') || 1.25), trees: QS.get('trees') !== '0' };
export const BUILD_MS = Math.round(performance.now() - t0);
// bilinear sample (world metres)
// [terrain-edit] BANKSY's owner terrain editor: a height-delta layer on top of the built grid (cells q -> metres). Every reader (H, Htri,
// waterAt, the chunk meshes) reads Hg, so applying here moves the drawn ground, the walk / collision height and the followers together.
let Hb = null, CHUNKS = null; const DELTA = new Map(), PAINTM = new Map(); // [build-mode] PAINTM: cell -> [splat layer, 0..1]
// [build-mode] a deleted built-in piece takes its walk decks + colliders with it (those whose centre sits inside its footprint); restore = back on
export function pieceBlockers(box, off) { const hit = (x, z) => x >= box.min.x - 0.3 && x <= box.max.x + 0.3 && z >= box.min.z - 0.3 && z <= box.max.z + 0.3; let n = 0;
  for (const d of AREA_DECKS) if (hit(d.x, d.z) && d.y >= box.min.y - 1 && d.y <= box.max.y + 1) {
    // The fountain and its flush inlay overlap the center but neither supports the plaza.
    // Only the structural slab (or the combined structural bake containing it) owns this deck.
    if (d.id === 'rb_plaza' && !(box.min.x <= d.x - d.hw + .05 && box.max.x >= d.x + d.hw - .05
        && box.min.z <= d.z - d.hl + .05 && box.max.z >= d.z + d.hl - .05
        && box.min.y <= d.y - .4 && box.max.y >= d.y - .05)) continue;
    if (d.editFloor) {
      const [x0, x1, z0, z1] = d.editFloor;
      // Small trim or balustrade pieces can overlap a stair landing's center.
      // Only a full-depth edit to its actual floor slab can remove its support.
      if (box.min.x > x0 + .05 || box.max.x < x1 - .05 || box.min.z > z0 + .05
          || box.max.z < z1 - .05 || box.min.y > d.y - .4 || box.max.y < d.y - .05) continue;
    }
    d.off = off; n++;
  }
  for (const o of [...CIRC, ...BOXES]) if (!o.retiredCurb && !o.retiredSkullRear && !o.retiredRouteStair && !o.retiredRouteProp && hit(o.x, o.z)) { o.off = off; n++; } return n; }
const EMPTY_CHUNK_GEO = new THREE.BufferGeometry();
function rebuild(dirty) { if (CHUNKS) for (const c of CHUNKS) if (dirty.has(c.ci + ',' + c.cj)) { for (const g of Object.values(c.geos)) if (g !== c.mesh.geometry) g.dispose(); const old = c.mesh.geometry; c.geos = {}; if (c.lod >= 0) { c.geos[c.lod] = chunkGeo(c.ci, c.cj, c.lod); c.mesh.geometry = c.geos[c.lod]; if (old && old !== EMPTY_CHUNK_GEO) old.dispose(); } } }
const trails=COASTM && RB_ON && RBB_ON
  ? trailSurvey((x,z)=>IDX((x-X0)/G,(z-Z0)/G)) : null;
const TRAIL_SHIFT=trails?.shift ?? new Map();
if(trails)for(const [q,cm] of trails.shelf){
  if(!WALK_ORIGINAL.has(q))WALK_ORIGINAL.set(q,Hg[q]);
  Hg[q]=cm/100;
}
// Final survey after trail smoothing. The 4 m cells under the shop cover
// all four corners and the threshold, including terrain triangle diagonals.
if(SOUTH_ON) {
  const branch=AREA_TERRAIN.paths.find(p=>p.id==='ember_smithy');
  const path=catmull(branch.pts,false,2);
  const [startX,startZ]=path[0],startY=H(startX,startZ);
  for(let x=EMBER.x-8;x<=EMBER.x+8;x+=G)for(let z=EMBER.z-8;z<=EMBER.z+8;z+=G)
    Hg[IDX((x-X0)/G,(z-Z0)/G)]=EMBER.y;
  // Feather the first bend into the sloping main trail, whose bed is
  // surveyed after the generic paved branches are graded.
  for(let x=40;x<=76;x+=G)for(let z=532;z<=564;z+=G){
    let distance=12,along=0;
    for(let i=1;i<path.length&&path[i-1][0]<88;i++){
      const [ax,az]=path[i-1],[bx,bz]=path[i];
      const [d,t]=segD(x,z,ax,az,bx,bz);
      if(d<distance){distance=d;along=ax+t*(bx-ax)-startX;}
    }
    const blend=sm(1,9,along)*(1-sm(17,30,along))*(1-sm(4,10,distance));
    const q=IDX((x-X0)/G,(z-Z0)/G);
    Hg[q]+=(startY-Hg[q])*blend;
  }
}
// Keep the original paint in the editor's undo and network snapshots.
// Only the terrain, path mask, grass and minimap read the visible paint.
const visiblePaint={
  get size(){return PAINTM.size;},
  keys:()=>PAINTM.keys(),
  get(q){
    const v=PAINTM.get(q);
    if(v?.[0]===6 && trails?.oldStone.get(q)===Math.round(v[1]*100))return;
    return v;
  }
};
export const TERRAIN = { G, X0, Z0, NX, NZ, get CH() { return CH; }, IDX,
  // Keep the pre-cut reference for saved edits; zero delta uses the new authored floor.
  // A reset uses the new surface, even where the editor's saved zero
  // reference is offset. Preserve the old brush behaviour outside D3.
  brushHeight(q) { return BATTERY_EDIT_BASE.has(q)||GORGE_BASE.has(q)||OFFSHORE_EDIT_BASE[q]||PEAK_EDIT_BASE.has(q)||NORTH_FOLD_BASE.has(q)||TRAIL_SHIFT.has(q)||trails?.shelf.has(q) ? Hg[q] : this.base(q)+(DELTA.get(q)||0); },
  brushDelta(q, y) {
    const d=y-this.editBase(q);
    if((OFFSHORE_EDIT_BASE[q]||PEAK_EDIT_BASE.has(q)) && Math.abs(d)>30 && !DELTA.has(q)) return 0; // don't turn a deep, unedited floor into a shallow spike
    if(!GORGE_BASE.has(q)&&!OFFSHORE_EDIT_BASE[q]&&!PEAK_EDIT_BASE.has(q)&&!NORTH_FOLD_BASE.has(q)&&!TRAIL_SHIFT.has(q)&&!trails?.shelf.has(q)) return d;
    // terrain_put clips the serialized delta to ±30m. Use the same range
    // before local display and never let a non-reset stroke round to the
    // distinguished zero sentinel on a surveyed cell.
    const clamped=Math.max(-30,Math.min(30,d)), authored=Hb ? Hb[q] : Hg[q];
    if(Math.abs(clamped)<.005 && Math.abs(y-authored)>.015)
      return (clamped || DELTA.get(q) || 1)<0 ? -.01 : .01;
    return clamped;
  },
  // Keep base() as the pre-grade survey for terrain tools and route checks.
  editBase(q) { return this.base(q)+(TRAIL_SHIFT.get(q)||0)/100; },
  base(q) { return NORTH_FOLD_BASE.get(q) ?? PEAK_EDIT_BASE.get(q) ?? GORGE_BASE.get(q) ?? skullRoof.get(q) ?? MOUTH_OLD_HEIGHT.get(q) ?? GROTTO_OLD_HEIGHT.get(q) ?? YELLOW_OLD_HEIGHT.get(q) ?? WALK_ORIGINAL.get(q) ?? BATTERY_EDIT_BASE.get(q) ?? (OFFSHORE_EDIT_BASE[q] || (Hb ? Hb[q] : Hg[q])); }, delta: DELTA, cell(x, z) { return [Math.round((x - X0) / G), Math.round((z - Z0) / G)]; },
  // set some cells' deltas (Map / [[q, m]]): rewrites Hg there and rebuilds only the touched chunks (their LOD meshes regenerate lazily)
  rev: 0, // [minimap-themes] bumped by set / paint: the island map + treasure chart re-bake from the edited ground
  set(entries) { if (!Hb) Hb = Hg.slice(); const dirty = new Set(); this.rev++;
    for (const [q, d] of entries) { const v = Math.abs(d) < 0.005 ? 0 : d; if (v) DELTA.set(q, v); else DELTA.delete(q); Hg[q] = fittedBatteryHeight(q,(v ? this.editBase(q) : Hb[q]) + v);
      const i = q % (NX + 1), j = (q - i) / (NX + 1), ci = Math.floor(i / CH), cj = Math.floor(j / CH);
      dirty.add(ci + ',' + cj); if (i % CH === 0 && ci > 0) dirty.add((ci - 1) + ',' + cj); if (j % CH === 0 && cj > 0) dirty.add(ci + ',' + (cj - 1)); if (i % CH === 0 && j % CH === 0 && ci > 0 && cj > 0) dirty.add((ci - 1) + ',' + (cj - 1)); }
    rebuild(dirty); return dirty.size; },
  paint(entries) {
    const dirty=new Set(),changed=[]; this.rev++;
    for(const [q,v] of entries){
      if(v&&v[1]>.01)PAINTM.set(q,v);else PAINTM.delete(q);
      changed.push(q);
      const i=q%(NX+1),j=(q-i)/(NX+1);
      for(let y=Math.floor(Math.max(0,j-1)/CH);y<=Math.floor(j/CH);y++)
        for(let x=Math.floor(Math.max(0,i-1)/CH);x<=Math.floor(i/CH);x++)dirty.add(x+','+y);
    }
    for(const mask of Object.values(_roadMaskCache))mask.repaint(changed);
    rebuild(dirty); return dirty.size;
  },
  paintMap: PAINTM, LAYERS: { grass: 2, sand: 0, dirt: 1, rock: 4, path: 6 },
  replacePaint(obj) { const next = new Map(Object.entries(obj || {}).map(([q, v]) => [+q, [Math.floor((v | 0) / 1000), ((v | 0) % 1000) / 100]])); const ch = [];
    for (const q of PAINTM.keys()) if (!next.has(q)) ch.push([q, null]); for (const [q, v] of next) { const o = PAINTM.get(q); if (!o || o[0] !== v[0] || o[1] !== v[1]) ch.push([q, v]); } return ch.length ? this.paint(ch) : 0; },
  dumpPaint() { const o = {}; for (const [q, [m, w]] of PAINTM) o[q] = m * 1000 + Math.round(w * 100); return o; },
  replace(obj) { const next = new Map(Object.entries(obj || {}).map(([q, cm]) => [+q, (cm | 0) / 100]).filter(([q]) => q >= 0 && q < Hg.length)); const ch = [];
    for (const q of DELTA.keys()) if (!next.has(q)) ch.push([q, 0]); for (const [q, d] of next) if (DELTA.get(q) !== d) ch.push([q, d]); return ch.length ? this.set(ch) : 0; },
  dump() { const o = {}; for (const [q, d] of DELTA) o[q] = Math.round(d * 100); return o; } };
// The retired stairs and walls still reserve editor identifiers. Use the
// original samples solely for that survey, including saved owner changes.
function surveyHeight(x,z){
  const fx=(x-X0)/G,fz=(z-Z0)/G,i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j;
  const at=q=>DELTA.has(q)?Hg[q]:(WALK_ORIGINAL.get(q)??Hg[q]);
  const row=b=>at(IDX(i,b))*(1-u)+at(IDX(i+1,b))*u;
  return row(j)*(1-v)+row(j+1)*v;
}
export function H(x, z) {
  if(nearTavern(x,z) && z>=9 && z<=51 && !editedGroundAt(x,z)){
    const bed=TavernSite.courtY(...worldToTown(x,z));
    if(bed!==null)return bed;
  }
  // The freestanding stairs retain their own support under edited ground.
  if(COASTM && x>=-644.001 && x<=-635.999 && z>=31.999 && z<=88 && !editedGroundAt(x,z)) return BT.rampY(z+90);
  if(COASTM && x>=-706 && x<=-636 && z>=47.59 && z<=101){
    const deck=BT.batteryDeckY(...worldToTown(x,z));if(deck!==null)return deck;
  }
  const bed=gridHeight(x,z);
  // Open ocean outside the authored grid uses the same collision/render
  // query. Blend from the exact edge rather than flattening a deep sea to
  // a shallow strip. Leave dry edges and all editable grid cells untouched.
  const beyond=Math.max(0,X0-x,x-(X0+NX*G),Z0-z,z-(Z0+NZ*G));
  if(COASTM&&beyond>0&&bed<-9){
    const deep=offshoreBed(x,z,Math.max(0,coastSD(x,z)));
    return Math.min(bed,bed+(deep-bed)*sm(0,128,beyond));
  }
  return bed;
}
function editedGroundAt(x,z){
  const i=Math.floor((x-X0)/G),j=Math.floor((z-Z0)/G);
  return DELTA.has(IDX(i,j))||DELTA.has(IDX(i+1,j))||DELTA.has(IDX(i,j+1))||DELTA.has(IDX(i+1,j+1));
}
function gridHeight(x,z){
  const fx = Math.min(NX - 1e-3, Math.max(0, (x - X0) / G)), fz = Math.min(NZ - 1e-3, Math.max(0, (z - Z0) / G)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  return (Hg[IDX(i, j)] * (1 - u) + Hg[IDX(i + 1, j)] * u) * (1 - v) + (Hg[IDX(i, j + 1)] * (1 - u) + Hg[IDX(i + 1, j + 1)] * u) * v;
}
// Waterfalls are an authored visual curtain: preserve its original cliff profile even where
// the dry rear floor was corrected. Saved edits retain priority in both samplers.
export function waterfallHeight(x, z) {
  if (z < GROTTO_REAR_Z - G || z > GROTTO_REAR_Z + G || x < GROTTO.x0 - G || x > GROTTO.x1 + G) return H(x, z);
  const fx = (x - X0) / G, fz = (z - Z0) / G, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const at = (ii, jj) => { const q = IDX(ii, jj); return (DELTA.has(q) ? undefined : GROTTO_OLD_HEIGHT.get(q)) ?? Hg[q]; };
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
}
// [Raul] water + the swim cove's walkable jetty (foot world). waterAt = the still-water surface over (x, z) or null (dry): the lake,
// the river ribbon, the sea (CO.FOOT_SWIM.seaY). seaLimit = sea you may not swim in (open water, the dredged berths).
export const FOOT_SWIM = CO.FOOT_SWIM;
// [v348] t1833u: WATER_KIND.k = which water the last waterAt() hit ('cove' | 'lake' | 'river' | 'sea' | null), WATER_KIND.h = the ground there.
// Harbor adds live swell downstream in proportion to the exposure of the channel.
export const WATER_KIND = { k: null, h: 0, mouth: false };
const MOLE_BOARD_Y = PV.bwY(CO.MOLE_JOIN.lx0);
const [MOLE_WX0, MOLE_WZ0] = CO.t2w(CO.MOLE_JOIN.lx0, CO.MOLE.lz1 + CO.MOLE.tipR);
const [MOLE_WX1, MOLE_WZ1] = CO.t2w(Math.max(CO.MOLE_JOIN.lx1, CO.MOLE.lx + CO.MOLE.tipR), CO.MOLE_JOIN.lz0);
export function mainMoleDeckAt(x, z) {
  if (!PV2 || x > MOLE_WX1 + 0.001 || x < MOLE_WX0 - 0.001 || z < MOLE_WZ0 - 0.001 || z > MOLE_WZ1 + 0.001) return null;
  return CO.moleWalkY(...CO.w2t(x, z), MOLE_BOARD_Y);
}
export function waterAt(x, z, W = WATER_KIND) {
  const h = (FALLS_PASSAGE?vaultGround(x,z,H):null)??H(x,z); W.h = h; W.k = null; W.mouth = false;
  if(FALLS_PASSAGE?.level(x,z,LAYER)!=null)return null;
  const upper=summitWaterAt(x,z,h);
  if(upper!==null){ W.k='lake'; return upper; }
  if (mainMoleDeckAt(x, z) !== null) return null;
  if (COASTM) { const [lx, lz] = worldToTown(x, z); if (CO.coveQ(lx, lz) < 1.02) { if (h < CO.SWIM_COVE.y) { W.k = 'cove'; return CO.SWIM_COVE.y; } return null; } }   // the swim cove
  const lakeR = Math.hypot(x - LAKE.x, z - LAKE.z);
  if (lakeR < LAKE.r + 2.5) { if (h < LAKE.y + 0.05) { W.k = 'lake'; return LAKE.y + 0.05; } return null; }
  if (RIVER_FX) {
    // RVl is the unblended, linear station profile used to carve the bed, not the surface.
    // Read it continuously, recover path distance, and follow the same curve as the rendered ribbon.
    if (gridBi(RVg, x, z) < 10.5) {
      const raw = gridBi(RVl, x, z);
      const station = RIVER_LEN * (LAKE.y - raw) / (LAKE.y + 1.2);
      const base = riverSurfaceY(station, RIVER_LEN, lakeR, LAKE.y);
      const y = COASTM ? riverGrade(x,base) : base;
      if (raw > FOOT_SWIM.seaY && h < y) { W.k = 'river'; W.mouth = riverMouthAt(station, RIVER_LEN); return y; }
    }
  } else { // The old unblended debug ribbon still uses its matching legacy query.
    const q = IDX(Math.round(Math.min(NX, Math.max(0, (x - X0) / G))), Math.round(Math.min(NZ, Math.max(0, (z - Z0) / G))));
    if (RVg[q] < 10.5 && h < RVl[q] + 0.2 && RVl[q] > FOOT_SWIM.seaY) { W.k = 'river'; return RVl[q] + 0.2; }
  }
  if (h < FOOT_SWIM.seaY) { W.k = 'sea'; return FOOT_SWIM.seaY; } return null; }
const SAIL_ALL_FOOT = !(typeof location !== 'undefined' && /[?&]sailall=0(?:&|$)/.test(location.search || '')); // [Emerly sail-around]
function seaLimit(x, z, h, surf) { if (surf !== FOOT_SWIM.seaY) return false;
  if (SAIL_ALL_FOOT) return false; // free swim to canoe / ship / islets
  if (h < FOOT_SWIM.maxSea) return true;
  if (!COASTM || surf - h <= FOOT_SWIM.depth) return false; const [lx, lz] = worldToTown(x, z); return CO.inPoly(lx, lz, CO.SAFE); }
const WRECK_WHARF={x:298.5,z:263.5,y:1.34,len:38,hw:1.8};
function salvageDeck(x,z){
  const w=WRECK_WHARF,dx=x-w.x,dz=z-w.z;
  if(Math.abs(dx+dz)>w.hw*Math.SQRT2) return null;
  const d=(dz-dx)*Math.SQRT1_2;
  return d>=0 && d<=w.len ? w.y : null;
}
// Skip unrelated terrain cells before testing for vegetation around the west approach.
function coveVerge(x,z){
  return COASTM && x>=-650 && x< -558 && z> -397 && z< -249 && shoreClear(...worldToTown(x,z));
}
// From the boardwalk to the jetty, up the ten risers, then onto the springboard.
export function coveDeckAt(x, z) {
  const pier=salvageDeck(x,z); if(pier!==null&&(LAYER===null||LAYER>=pier-.55))return pier;
  if (!COASTM) return null; const [lx, lz] = worldToTown(x, z), J = CO.SWIM_COVE.jetty, a = J.lx0 - lx, dz = Math.abs(lz - J.lz);
  const aS = J.lx0 - J.lx1, aT0 = J.lx0 - J.tower.lx0, aT1 = J.lx0 - J.tower.lx1;
  if(PV2 && a<0 && !(typeof location!=='undefined'&&/[?&]boardwalkArt=0(?:&|$)/.test(location.search)))return boardwalkAt(lx,lz);
  if (a < 0 || a > J.lx0 - J.board.lx1 || dz > J.tower.hw) return null;
  if (lx <= J.board.heel && dz <= J.board.hw) return J.tower.y + 0.1;
  if (a > aT1) return null;
  if (a >= aT0) return J.tower.y;
  if (dz > J.hw) return null;
  const i=Math.floor((a-aS)/(aT0-aS)*(J.steps.length+1)+1e-8);
  return i<=0?J.y:J.steps[Math.min(J.steps.length,i)-1]; }
const coveTower = (x, z) => coveDeckAt(x, z) === CO.SWIM_COVE.jetty.tower.y;   // the tower deck itself (not the board)
// [Emerly] battle areas: the walk height on the SWORD PIT / MUSKET RANGE dirt paths = the drawn LOD-1 terrain triangles (chunkGeo splits each
// 4 m cell on the (i+1, j)-(i, j+1) diagonal), not the bilinear H(), so feet sit on the slope there to the mm (tools/battle/feet_battle.py)
export function Htri(x, z) {
  const fx = Math.min(NX - 1e-3, Math.max(0, (x - X0) / G)), fz = Math.min(NZ - 1e-3, Math.max(0, (z - Z0) / G)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const h00 = Hg[IDX(i, j)], h10 = Hg[IDX(i + 1, j)], h01 = Hg[IDX(i, j + 1)], h11 = Hg[IDX(i + 1, j + 1)];
  return u + v <= 1 ? h00 + u * (h10 - h00) + v * (h01 - h00) : h11 + (1 - u) * (h01 - h11) + (1 - v) * (h10 - h11);
}
const gridAt = (A, x, z) => A[IDX(Math.round(Math.min(NX, Math.max(0, (x - X0) / G))), Math.round(Math.min(NZ, Math.max(0, (z - Z0) / G))))];
export const trailDist = (x, z) => gridAt(TRg, x, z);
// [v371] BANKSY t1972u: is (x, z) (FOOT frame) on / right beside a walkway? trails, the town street, battle-area paths, and PATH paint from Build Mode
export function onWalkway(x, z, pad = 1.5) {
  if (gridAt(TRg, x, z) < 3.4 + pad || gridAt(STg, x, z) < STREET.half + 1.6 + pad) return true;
  try { if (COASTM && BA.onPath(...CO.w2t(x, z)) > 0.15) return true; } catch {}
  if (PAINTM.size) { const r = Math.ceil((1.5 + pad) / G), i0 = Math.round((x - X0) / G), j0 = Math.round((z - Z0) / G);
    for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) { if (i < 0 || j < 0 || i > NX || j > NZ) continue; const v = visiblePaint.get(IDX(i, j)); if (v && v[0] === 6 && v[1] > 0.3) return true; } }
  return false;
}

// ---------- terrain colours ----------
const C = (h) => new THREE.Color(h);
const GALLOWS_GRAVEL = C(0x928673), GALLOWS_SCREE = C(0x777c70);
const SAND = C(0xffe3a1), WETS = C(0xd9b878), SHALLOW = C(0x52d6d0), GRASS = C(0x6fcf4a), JUNGLE = C(0x2a8a38), JUNGLE2 = C(0x1f7432), ROCK = C(0x8a8f99), ROCK2 = C(0x6d6a72),
  DIRT = C(0xc99a5e), COBBLE = C(0xb7a58c), BANK = C(0x8a7a4a), _c = new THREE.Color();
// Two worn gate approaches meet under the treasury. Soften the edges
// into undisturbed grass and leave the existing beach intact.
function guardPath(x,z){
  const u=Math.abs(x+452),v=Math.abs(z-596);
  const edge=Math.min(Math.max(u-3,v-43),Math.max(v-3,u-76),Math.hypot(u,v)-8);
  return 1-sm(-1,3.7,edge);
}
function colorAt(i, j, out) {
  const q = IDX(i, j), h = Hg[q], x = X0 + i * G, z = Z0 + j * G, sd = SDg[q];
  if (grottoFloorAt(x, z, h)) return out.copy(ROCK);
  const hx = Hg[IDX(Math.min(NX, i + 1), j)] - Hg[IDX(Math.max(0, i - 1), j)], hz = Hg[IDX(i, Math.min(NZ, j + 1))] - Hg[IDX(i, Math.max(0, j - 1))], slope = Math.hypot(hx, hz) / (2 * G);
  if (h < -0.4) { out.copy(SAND).lerp(SHALLOW, sm(-0.4, -3, h)).lerp(C(0x2a8fb0), sm(-4, -12, h)); return out; }
  const jm = fbm(x * 0.01 + 7, z * 0.01, 3);
  out.copy(GRASS).lerp(JUNGLE, sm(0.38, 0.55, jm) * sm(5, 14, h)).lerp(JUNGLE2, sm(0.6, 0.75, jm) * sm(10, 20, h));
  out.lerp(SAND, 1 - sm(2.4, 4.2, h)).lerp(WETS, sm(1.2, 0.2, h) * (sd > -40 ? 1 : 0));
  out.lerp(ROCK, sm(0.85, 1.35, slope)).lerp(ROCK2, sm(85, 120, h) * 0.8);
  if (RVg[q] < 12 && h < RVl[q] + 2) out.lerp(BANK, 0.6);
  out.lerp(ROCK, sm(0.4, 0.7, slope) * (1 - sm(10, 22, TRP_G[q]))); // [path-hotfix] trail cuttings / bridge slots: grey cliff rock (matches splat layer 5 there)
  out.lerp(DIRT, (1 - sm(2.4, 4.4, TRP_G[q])) * (1 - sm(0.75, 1.05, slope))); out.lerp(COBBLE, paveAt(q, x, z) * PAVE_FLAT(slope)); // [path-hotfix] cutting / slot walls keep the rock colour
  if (x>=-532&&x<=-372&&z>=548&&z<=644) out.lerp(DIRT,guardPath(x,z)*.94);
  if (inSummit(x,z)) out.lerp(BANK, .92*(1-sm(.2,3.4,summitDistance(x,z))));
  { const [track, bank] = gallowsSurface(x,z,slope); if (track>0 || bank>0) out.lerp(GALLOWS_SCREE,bank*.83).lerp(GALLOWS_GRAVEL,track*.88); }
  out.lerp(COBBLE, 1 - sm(STREET.half - 0.5, STREET.half + 1, STg[q]));
  if (COASTM) out.lerp(COBBLE, BT.pave(...worldToTown(x, z))); // [Timothy] battery ramp + gun deck
  if (COASTM && COLI.COLISEUM_ON) out.lerp(COBBLE, COLI.pave(...worldToTown(x, z))); // [Timothy v294] coliseum fish-market approach
  return out;
}


// ---------- terrain splat weights (8 layers: sand, wet, grass, dirt | rock, cliff, cobble, jungle floor) ----------
function slopeAt(i, j) { const hx = Hg[IDX(Math.min(NX, i + 1), j)] - Hg[IDX(Math.max(0, i - 1), j)], hz = Hg[IDX(i, Math.min(NZ, j + 1))] - Hg[IDX(i, Math.max(0, j - 1))]; return Math.hypot(hx, hz) / (2 * G); }
// Both stair cuts and their feeders are exposed gorge rock, not giant
// courses of masonry. Keep this paint correction within the D3 site.
function ropeApproachStone(x,z) {
  const sd=Math.min(
    segD(x,z,49,-148,17,-150)[0], segD(x,z,16,-152,16,-101)[0],
    segD(x,z,16,-65,16,-45)[0], segD(x,z,16,-45,-34,-31)[0]);
  return 1-sm(10,18,sd);
}
function applySplat(w, layer, coverage){
  if(coverage<=.001)return;
  coverage=Math.min(1,coverage);
  const keep=1-coverage;
  for(let k=0;k<8;k++)w[k]*=keep;
  w[layer]+=coverage;
}
function splatAt(i, j, w) {
  const q = IDX(i, j), h = Hg[q], x = X0 + i * G, z = Z0 + j * G, sl = slopeAt(i, j);
  w.fill(0);
  if (grottoFloorAt(x, z, h)) { w[4] = 1; return w; }
  w[2] = 1;
  if(h>5){
    const jm = fbm(x * 0.01 + 7, z * 0.01, 3);
    // Keep leaf-vein litter off the steep west hills and river gorge.
    const jn = sm(0.4, 0.58, jm) * sm(5, 12, h);
    const westGorge = x < -120 || RVg[q] < 30;
    applySplat(w, 7, westGorge ? jn * (1 - sm(0.55, 0.95, sl)) : jn);
  }
  applySplat(w, 0, 1 - sm(2.3, 3.9, h));
  applySplat(w, 1, sm(1.4, 0.5, h) * sm(-3, -0.6, h));
  if (RVg[q] < 12 && h < RVl[q] + 2.5) applySplat(w, 1, 0.85 * sm(12, 6, RVg[q]));
  const lx=x-LAKE.x,lz=z-LAKE.z,lr=LAKE.r+8;
  if(Math.abs(lx)<lr&&Math.abs(lz)<lr){
    const ld=Math.hypot(lx,lz);
    if(ld<lr)applySplat(w, 1,.8*sm(lr,LAKE.r,ld));
  }
  applySplat(w, 3, 1 - sm(2.0, 4.3, courtSoil.get(q)??99));
  // [clean-water] w[4]->LAYERS[3] organic grey cracked rock; w[5]->LAYERS[9] tan block strata
  applySplat(w, 4, sm(0.72, 1.08, sl) + sm(82, 112, h) * 0.45);
  if (x < -120 || RVg[q] < 30) {
    applySplat(w, 4, Math.max(sm(0.95, 1.4, sl), sm(0.45, 0.78, sl) * (1 - sm(10, 22, TRP_G[q]))));
    w[5] = 0;
  } else {
    applySplat(w, 5, Math.max(sm(1.05, 1.5, sl), sm(0.4, 0.7, sl) * (1 - sm(10, 22, TRP_G[q]))));
  }
  // Organic cracked rock on these exposed banks, never the tan masonry atlas.
  { const [track, bank] = gallowsSurface(x,z,sl);
    applySplat(w, 4,bank*.99); applySplat(w, 3,track*.94); }
  if (COASTM && FORT_WALKIN) applySplat(w, 4, fortRidgeRock(x,z,h,sl));
  if (x>=-532&&x<=-372&&z>=548&&z<=644) applySplat(w,3,guardPath(x,z));
  // Road edges and their earthen shoulders come from roadMask, never the 4 m vertex grid.
  if (x >= -54 && x <= 70 && z >= -172 && z <= -10) {
    const approach=ropeApproachStone(x,z);
    const bank=approach*sm(.60,1.16,sl);
    const moved=(w[5]+w[6]*bank)*approach;
    w[4]+=moved; w[5]*=1-approach; w[6]*=1-bank*approach;
  }
  return w;
}
// Paint the single, existing hill surface. The different anchors make the
// pale exposed buttresses taper irregularly into the vegetated flanks.
function dressSkullTerrain(x,z,sl,w) {
  if (x<40||x>153||z<118||z>241) return;
  const ux=(x-93)/51, uz=(z-176)/61;
  const zone=1-sm(.55,1,ux*ux+uz*uz);
  if(!zone)return;
  const exposed=sm(.19,.74,sl);
  const seam=.54+.23*Math.sin(x*.23+z*.15)+.21*Math.sin(z*.21-x*.085);
  const nearMouth=1-sm(8,30,Math.hypot(x-90,z-183));
  const limestone=zone*Math.max(exposed*(.46+.44*seam),nearMouth*.89)*(1-w[6]);
  const clay=w[5]*zone;
  w[5]-=clay;w[4]+=clay;
  for(let i=2;i<=7;i+=5){
    const altered=w[i]*limestone;
    w[i]-=altered;w[4]+=altered;
  }
  // Use the same switchback centerline, tessellation and walking floor.
  // Only brighten/repack the tread; no guard or invisible path surface.
  if(x>85&&x<127&&z>138&&z<185&&w[6]<.68){
    const P=SKULL_FOOTPATH.pts;
    let distance=Infinity;
    for(let i=1;i<P.length;i++)distance=Math.min(distance,segD(x,z,...P[i-1],...P[i])[0]);
    const worn=(1-sm(1.35,3.8,distance))*.88*(1-w[6]);
    if(worn>0){
      for(let i=0;i<8;i++)w[i]*=1-worn;
      w[3]+=worn;
    }
  }
}
// Use the existing ground layers for damp shale, pale quartz sand, and the
// packed gravel of the walk. Sample the actual vertex instead of rounding
// back to the 4 m grid at the water's edge. Owner paint applies afterwards.
function dressSummit(x,z,w) {
  const d=summitDistance(x,z);
  const wet=1-sm(-.7,3.3,d);
  const outcrop=sm(-229,-210,z);
  const streak=.5+.28*Math.sin(x*.59+z*.37)+.22*Math.sin(z*.57-x*.35);
  const trail=(1-sm(1.3,4.4,gridBi(TRP_G,x,z)))*(1-wet);
  const rock=.13+.27*streak+.47*outcrop, sand=(1-outcrop)*.19;
  const mix=wet+trail*.48;
  for(let i=0;i<8;i++)w[i]*=1-mix;
  w[0]+=wet*sand;
  w[1]+=wet*(1-rock-sand);
  w[3]+=trail*.36;
  w[4]+=wet*rock+trail*.12;
  return wet;
}
// ---------- chunked terrain (5 x 5 chunks, LOD steps 4 / 8 / 16 m, skirts hide LOD cracks) ----------
const CH = 80; // cells per chunk side (320 m)
// every normal unit length and finite: degenerate / zero / NaN normals fall back to straight up (0,1,0)
export function safeNormals(g) { const a = g.attributes.normal; if (!a) return g; const N = a.array;
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]); if (!(l > 1e-6)) { N[i] = 0; N[i + 1] = 1; N[i + 2] = 0; } else if (Math.abs(l - 1) > 1e-4) { N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } }
  a.needsUpdate = true; return g; }
const _w8 = new Float32Array(8);
// Surface pigments: sun-bleached sand, brown loam, limestone and grasses
// between shaded green and exposed dry thatch. Splat weights are unchanged.
const SPLAT_C = [0xe2ceb2, 0xa08a70, 0x7b9560, 0xa58a71, 0x898a84, 0x8f8678, 0xb7b1a7, 0x607b57].map(C);
const GRASS_V = [0x547049, 0x7b9560, 0xb0a37a].map(C), fieldTint=new THREE.Color();
const coastPalette=COAST_TONES.palette.map(C), coastGrass=COAST_TONES.grass.map(C);
const coastDark=C(COAST_TONES.rockDark), coastSun=C(COAST_TONES.rockSun);
const coastTint=new THREE.Color();
function chunkIsUrban(ci, cj) { const [a, b] = worldToTown(X0 + ci * CH * G, Z0 + cj * CH * G), [c, d] = worldToTown(X0 + Math.min(NX, ci * CH + CH) * G, Z0 + Math.min(NZ, cj * CH + CH) * G);
  return Math.max(a, c) >= PAVE_TOWN_BB.lx0 && Math.min(a, c) <= PAVE_TOWN_BB.lx1 && Math.max(b, d) >= PAVE_TOWN_BB.lz0 && Math.min(b, d) <= PAVE_TOWN_BB.lz1; }
// The trail grade on the waterfall's NW shoulder crosses a row of 25m+ scarps.
// At 8m the visual mesh can skip an entire crest, exaggerating the sawtooth and
// even leaving a ward lantern above the drawn ground. Resolve only this natural
// strip down to 2m, using the SAME height as the walker and the existing mesh.
const FALLS_LIP = { x0:-292, x1:-244, z0:-228, z1:-184 };
const FALLS_LIP_ON = COASTM && QS.get('roundedlip') !== '0';
const SKULL_EXIT_LIP = { x0:100, x1:124, z0:180, z1:212 };
const JUNGLE_TURN_LIP = { x0:4, x1:20, z0:-420, z1:-396 };
// Exposing the old stair floor requires the 8 m mobile grid to resolve
// the grade at native 4 m samples. Only tiles beside the first trail leg
// are split; no new meshes, draw calls, or authoritative terrain writes.
const CRIMSON_GRADE_TILES = new Set();
{
  let along=0;
  for(let i=1;i<TRAILS.A.length;i++){
    const a=TRAILS.A[i-1],b=TRAILS.A[i];
    along+=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(along>580)break;
    if(along<43)continue; // the constructed plaza Climb remains
    const ci=Math.floor((b[0]-X0)/8),cj=Math.floor((b[1]-Z0)/8);
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)
      CRIMSON_GRADE_TILES.add((ci+dx)*100003+cj+dz);
  }
}

// Read exactly the same pigment and strata from regular terrain and the
// underwater-only missing-chunk filler. Build Mode paint is read, never changed.
function sampleTerrainPaint(ii,jj,x,z,y,weights,pigment,strata){
  if(strata)strata.get(ii,jj,weights);else splatAt(ii,jj,weights);
  const wetBank=inSummit(x,z) ? dressSummit(x,z,weights) : 0;
  if(x>=40&&x<=153&&z>=118&&z<=241)dressSkullTerrain(x,z,slopeAt(ii,jj),weights);
  const pv = visiblePaint.get(IDX(ii,jj));
  if(pv&&pv[0]!==6){const a=Math.min(1,pv[1]);for(let k=0;k<8;k++)weights[k]*=1-a;weights[pv[0]]+=a;}
  const mm = 0.9 + 0.2 * fbm(x * 0.017 + 3, z * 0.017, 3), gv = fbm(x * 0.03, z * 0.03 + 5, 2);
  const coast=COASTM&&HARBOR_SURFACE_ON?harborSurfaceBlend(x,z)*(1-(pv?.[1]||0)):0;
  // Continuous pigment mixture removes colour bands at LOD transitions.
  const field=gv<.50?fieldTint.copy(GRASS_V[0]).lerp(GRASS_V[1],sm(.27,.50,gv)):
    fieldTint.copy(GRASS_V[1]).lerp(GRASS_V[2],sm(.50,.77,gv));
  let r=0,g=0,bl=0;
  for(let k=0;k<8;k++){
    const c=k===2?field:SPLAT_C[k], w=weights[k];
    if(coast>0&&w>0){
      // Reuse the already evaluated world noise, fade dry/sheltered color without new maps.
      const n=k===2?coastTint.copy(coastGrass[gv<.51?0:1]).lerp(coastGrass[gv<.51?1:2],
        gv<.51?sm(.31,.51,gv):sm(.51,.79,gv))
        :k===4?coastTint.copy(coastDark).lerp(coastSun,sm(.31,.78,gv)):coastPalette[k];
      r+=(c.r+(n.r-c.r)*coast)*w;g+=(c.g+(n.g-c.g)*coast)*w;bl+=(c.b+(n.b-c.b)*coast)*w;
    }else {r+=c.r*w;g+=c.g*w;bl+=c.b*w;}
  }
  const deep = sm(-0.5, -6, y), wet = wetBank*(1-(pv?.[1]||0));
  pigment[0]=r * mm * (1 - deep * 0.35 - wet * .35);
  pigment[1]=g * mm * (1 - deep * 0.15 - wet * .16);
  pigment[2]=bl * mm * (1 - deep * 0.05 - wet * .07);
}
export function sampleSeabedPaint(x,z,y,weights,pigment){
  const i=Math.max(0,Math.min(NX,Math.round((x-X0)/G)));
  const j=Math.max(0,Math.min(NZ,Math.round((z-Z0)/G)));
  // The collision height already clamps beyond shore survey edges. Keep
  // nearest authored strata there too, with continuous world-space grain.
  sampleTerrainPaint(i,j,x,z,y,weights,pigment);
}
const pigment=[0,0,0];

// Subdivision samples share native-grid strata, while continuous shore,
// pigment and owner paint still run for every actual vertex. Allocate once
// per adaptive build so height/paint edits never carry a stale buffer.
function chunkStrata(i0,j0,nx,nz){
  const ready=new Uint8Array(nx*nz);
  const sample=new Float32Array(nx*nz*8);
  return {get(i,j,w){
    const q=(j-j0)*nx+i-i0,k=q*8;
    if(ready[q]){
      for(let k0=0;k0<8;k0++)w[k0]=sample[k+k0];
      return;
    }
    splatAt(i,j,w);
    sample.set(w,k);ready[q]=1;
  }};
}
export function chunkGeo(ci, cj, step) {
  // [ground-lowres] keep the 4 m urban lattice and its exact 2 m pavement
  // samples, but only refine the actual developed footprint and nonlinear
  // terrain cells. Previously the four 320 m town chunks were entirely 2 m.
  const urban=chunkIsUrban(ci,cj), townAdaptive=step===1&&urban, fine=step;
  const i0 = ci * CH, j0 = cj * CH, i1 = Math.min(NX, i0 + CH), j1 = Math.min(NZ, j0 + CH), nx = Math.ceil((i1 - i0) / fine) + 1, nz = Math.ceil((j1 - j0) / fine) + 1;
  // The steep north Lagoon boundary needs one height profile on both chunks.
  // These endpoints lie on every 4/8/16/32m grid in this chunk.
  const lagoonSeamTop=COASTM&&Z0+j0*G===-180, lagoonSeamBottom=COASTM&&Z0+j1*G===-180;
  const lagoonSeam=(x,z)=>COASTM&&z===-180&&x>=-300&&x<-108;
  const seam4=lagoonSeamTop||lagoonSeamBottom ? new Map() : null;
  const pos = [], col = [], w0 = [], w1 = [], idx = [], at = (a, b) => [Math.min(i1, i0 + a * fine), Math.min(j1, j0 + b * fine)];
  // One extra neighboring tile gives both urban chunks the exact same
  // midpoint wherever the developed footprint crosses a chunk boundary.
  const townMask=townAdaptive?new Uint8Array((nx+1)*(nz+1)):null;
  const townKey=(a,b)=>(b+1)*(nx+1)+a+1;
  if(townMask)for(let b=-1;b<nz;b++)for(let a=-1;a<nx;a++){
    const i=i0+a,j=j0+b;
    if(i<0||j<0||i>=NX||j>=NZ||!chunkIsUrban(Math.floor(i/CH),Math.floor(j/CH)))continue;
    const [lx,lz]=worldToTown(X0+(i+.5)*G,Z0+(j+.5)*G);
    // All paved floors/road margins, plus a full two-cell stitching buffer.
    const protectedFloor=lx>=PAVE_TOWN_BB.lx0-10&&lx<=PAVE_TOWN_BB.lx1+10&&
      lz>=PAVE_TOWN_BB.lz0-10&&lz<=PAVE_TOWN_BB.lz1+10;
    // Bilinear interpolation differs from a triangle at the centre by
    // exactly one quarter of this cross term. Keep complex ground at 2 m.
    const cross=Math.abs(Hg[IDX(i,j)]+Hg[IDX(i+1,j+1)]-Hg[IDX(i+1,j)]-Hg[IDX(i,j+1)]);
    if(protectedFloor||cross>.36)townMask[townKey(a,b)]=1;
  }
  const townRefine=(a,b)=>!!townMask&&a>=-1&&b>=-1&&a<nx&&b<nz&&townMask[townKey(a,b)]===1;
  // Shared native midpoints avoid repeated vertex shading/texture lookup and
  // preserve smooth normals throughout the refined part of the town.
  const urbanVertices=townAdaptive?new Map():null;
  const midpointKey=(i,j)=>Math.round(i*4)*10000+Math.round(j*4);

  const strata=townAdaptive?chunkStrata(i0,j0,i1-i0+1,j1-j0+1):null;
  const appendVertex = (i, j, override) => {
    const key=urbanVertices&&override===undefined?midpointKey(i,j):null;
    if(key!==null&&urbanVertices.has(key))return urbanVertices.get(key);
    const x = X0 + i * G, z = Z0 + j * G, index = pos.length / 3;
    if(key!==null)urbanVertices.set(key,index);
    const ii = Math.round(i), jj = Math.round(j);
    let y = override ?? ((Math.abs(i - ii) < 1e-9 && Math.abs(j - jj) < 1e-9) ? Hg[IDX(ii, jj)] : gridHeight(x, z));
    // The upper half-metre treads stand only 5 cm above their centre
    // sample. Seat the visible bed below their uphill edge. Retain the
    // exact profile used by the steps, handrails and walk collision.
    if(x>=12 && x<=20 && GORGE_BASE.size && override===undefined &&
       (z>=-148 && z<=-116 || z>=-52 && z<=-48)){
      y-=.15+Math.min(.55,Math.max(0,y-gridHeight(16,z)));
    }
    { const t = worldToTown(x, z);
      // Keep subdivision vertices on the same already-graded shoulder as H().
      // A second plaza-floor cut here would recreate the side dip on Low.
      if (!traderShoulder(t[0], t[1])) y = paveCover(t[0], t[1], y);
    }
    if(FALLS_PASSAGE&&x>=-216&&x<=-196&&z>=-204&&z< -180){
      // Keep roof vertices separate from the lower floor at the lip.
      if(z< -200)y=Math.max(32.4,y);
      else if(z!==-200||override!==32.4)y=vaultGround(x,z,H)??y;
    }
    pos.push(x, y, z);
    if(seam4 && lagoonSeam(x,z) && ((x+300)%G)===0)seam4.set(x,index);
    sampleTerrainPaint(ii,jj,x,z,y,_w8,pigment,strata);
    w0.push(_w8[0],_w8[1],_w8[2],_w8[3]);w1.push(_w8[4],_w8[5],_w8[6],_w8[7]);
    col.push(pigment[0],pigment[1],pigment[2]);
    return index;
  };
  for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) { const [i, j] = at(a, b); appendVertex(i, j); }
  const refineGrotto = !FALLS_PASSAGE && fine === 2 && j0 <= GROTTO_REAR_J && j1 >= GROTTO_REAR_J && i0 <= GROTTO_MAX_I && i1 >= GROTTO_MIN_I;
  // Keep the actual drawn ground close to the unchanged Skull Cave walking
  // surface, including the switching saddle at Yellow Trail. Local only.
  const skullLip = { x0:76, x1:132, z0:140, z1:192 };
  const overlaps = r => X0+i0*G < r.x1 && X0+i1*G > r.x0 && Z0+j0*G < r.z1 && Z0+j1*G > r.z0;
  const lips = [];
  // Refine only the little north-rim shoulder (and its untouched verge).
  // Its old 8m Low chord could sit almost 3m above the walking surface;
  // both near tiers now sample the actual height field at 2m spacing.
  const northFoldLip={x0:260,x1:300,z0:-436,z1:-380};
  if(NORTH_FOLD_BASE.size&&fine<=2&&overlaps(northFoldLip))lips.push(northFoldLip);
  // A few tight bends need the same 2 m surface on either tier.
  // In particular the two roads fan out across one diagonal cell at the
  // plateau, where a straight 4 m triangle can float above boot height.
  if(COASTM && fine<=2)for(const bend of [
    {x0:-284,x1:-252,z0:-84,z1:-52}, {x0:-292,x1:-260,z0:-108,z1:-84},
    {x0:-292,x1:-252,z0:-228,z1:-188}, {x0:-68,x1:-36,z0:-44,z1:-12},
    {x0:124,x1:204,z0:132,z1:172}, {x0:4,x1:28,z0:-60,z1:-36},
    {x0:4,x1:28,z0:-164,z1:-140},
  ])if(overlaps(bend))lips.push(bend);
  // The open east ledge beside Skull Cave rides the native walking grade.
  // These few near tiles otherwise skip the crest on Low, letting feet
  // appear metres above the drawn trail. Stitch in 2 m samples without
  // moving the trail, modifying collision, or touching sea-view LODs.
  if (SKULL_EXIT && fine<=2 && overlaps(SKULL_EXIT_LIP)) lips.push(SKULL_EXIT_LIP);
  // The 8 m near mesh skips the native grade at the Jungle Trail turn.
  // Only stitch these six tiles; High, distant LODs and collision stay put.
  if (COASTM && fine === 2 && overlaps(JUNGLE_TURN_LIP)) lips.push(JUNGLE_TURN_LIP);
  // On the Doubloon ascent the near Low diagonals cut triangular dirt notches
  // into the paved edge. Only this slope/shoulder needs the 2 m render lattice.
  const doubloonAscent={x0:-12,x1:44,z0:-4,z1:60};
  if(COASTM&&fine===2&&overlaps(doubloonAscent))lips.push(doubloonAscent);
  // Keep the southwest Gilly bank under the rendered lagoon edge. On the
  // 8 m grid a shore chord exposes a pale wedge of water through the bluff.
  const gillyWestBank={x0:-240,x1:-212,z0:-92,z1:-68};
  if(COASTM&&LANDING_ON&&fine===2&&overlaps(gillyWestBank))lips.push(gillyWestBank);
  // Keep the outlet and the walkable rim on the same 2 m samples on Low
  // and High. Keep the existing grotto-floor correction below the lip.
  if (overlaps(summitRect)) lips.push(summitRect);
  if (FALLS_LIP_ON && overlaps(FALLS_LIP)) lips.push(FALLS_LIP);
  // Beachside west landing: only the native 8m LOD skips the last dry coastal row.
  // Existing H stays authoritative; stitched subtiles keep the sand shoulder under the deck.
  // Refine just the narrow shoreline and two bends, not the whole pool.
  const westLandingLips=[{x0:-652,x1:-620,z0:-276,z1:-244},{x0:-651,x1:-626,z0:-398,z1:-260},
    {x0:-648,x1:-614,z0:-280,z1:-248},{x0:-622,x1:-588,z0:-294,z1:-260}];
  if(COASTM&&PV2&&fine===2)for(const lip of westLandingLips)if(overlaps(lip))lips.push(lip);
  const skullTrace = overlaps(skullLip) ? AREA_TERRAIN.paths.find(p=>p.id === 'skull_public_approach').pts : null;
  const yellowTrace=yellowRidge&&fine<=2&&overlaps({x0:20,x1:168,z0:136,z1:552});
  // The source is smaller than one 32 m far tile. Preserve its native 4 m
  // bed at distance so the still-visible water cannot float above a chord.
  const summitFar=fine>=4 && overlaps(summitRect);
  // Keep the native portal and chamber floor in coarse streams.
  const grottoRect={x0:-224,x1:-188,z0:-212,z1:-180};
  if(FALLS_PASSAGE&&fine<=2&&overlaps(grottoRect))lips.push(grottoRect);
  const grottoFar=FALLS_PASSAGE&&fine>=4&&overlaps(grottoRect);
  // The 16/32m ship-view grid formerly cut away the side of Skull Peak,
  // revealing a detached skull on a much smaller hill. Resolve only the
  // support shoulder around the original carving to the native 4m lattice.
  // Preserve every authoritative height/terrain edit and the near cave cut.
  const skullSupportRect=yellowRidge
    ? {x0:38,x1:130,z0:174,z1:226}
    : {x0:SKULL.x-32,x1:SKULL.x+36,z0:SKULL.z-20,z1:SKULL.z+48};
  const skullFar=fine>=4 && overlaps(skullSupportRect);
  // One sailing tile (two at medium distance) keeps the trunk and stilts
  // planted even where the coarse grid would cut across the crest.
  const rookPad={x0:85,x1:99,z0:280,z1:296};
  const rookFar=yellowRidge&&fine>=4&&overlaps(rookPad);
  // Keep the sand under the shore end of the pier in the two ship-view LODs.
  const eastLanding={x0:476,x1:500,z0:-168,z1:-144};
  const eastFar=EAST_SPUR.length && fine>=4 && overlaps(eastLanding);
  const farTile=(x,z,r)=>x+fine*G>r.x0&&x<r.x1&&z+fine*G>r.z0&&z<r.z1;
  const wfTrace = fine===2 && overlaps({x0:-388,x1:-218,z0:-224,z1:-50});
  // Support the visible waterfall ridge profile on the Low 16 m approach.
  // The coarse diagonals otherwise collapse 5 m of the surveyed slope.
  const fallsRidge={x0:-300,x1:-264,z0:-212,z1:-182};
  const ridgeFar=COASTM&&fine===4&&overlaps(fallsRidge);
  // The steps run beside the x=20 chunk boundary. Even the 32 m
  // sailing LOD needs the same 4 m profile on both sides of that line.
  const gorgeStrip={x0:8,x1:24,z0:-180,z1:-20};
  const gorgeLod=GORGE_BASE.size && fine>=2 && overlaps(gorgeStrip);
  // Both sides of the fishing approach also cross this chunk line. Keep
  // the intermediate edge samples shared where both use 2 m subtiles.
  const gorgeSeam=(i,j)=>X0+i*G===20 && (
    gorgeLod && Z0+j*G>=-180 && Z0+j*G< -20 ||
    COASTM && fine===2 && Z0+j*G>=doubloonAscent.z0 && Z0+j*G<doubloonAscent.z1);
  // Use the native 4 m grade for the whole Crimson corridor on Low,
  // supplemented by the first-leg retirement tile set. Existing other
  // high-resolution shoulder refinements retain their original resolution.
  const crimsonNear=fine===2 && (overlaps({x0:-415,x1:318,z0:-426,z1:-17}) ||
    EAST_SPUR.length && overlaps({x0:288,x1:508,z0:-172,z1:-132}));
  // Keep Doubloon and the linked Thornwatch paths on the native grade on compact devices.
  const yellowNear=COASTM&&fine===2&&(overlaps({x0:-168,x1:250,z0:-58,z1:560})||
    thorn&&overlaps({x0:200,x1:348,z0:-140,z1:200}));
  const yellowTile=(a,b)=>yellowNear&&a>=0&&b>=0&&a<nx-1&&b<nz-1&&
    (Math.abs(doubloonSide(X0+(i0+a*fine)*G+4,Z0+(j0+b*fine)*G+4))<11||
      thorn&&Math.abs(thornSide(X0+(i0+a*fine)*G+4,Z0+(j0+b*fine)*G+4))<11);
  // On compact and ship views a coarse triangle from the steep battery
  // parapet can cut through the tavern. Use the existing stitched tile path.
  const landingTiles=LANDING_ON&&fine>=2&&overlaps(GILLY_BOUNDS);
  const hillTiles=COASTM && fine>=2 && overlaps(BT.HILL_BOUNDS);
  const tavernTiles=PV2 && fine>=2 && overlaps(TAVERN_LOT);
  // Producer Paths and Shipwreck: keep distant trail bends on the native
  // grade with the existing stitch fans, without changing authored heights.
  const gradeFar=fine>=4 && COASTM && overlaps({x0:-460,x1:508,z0:-456,z1:560});
  const lipN = gradeFar || grottoFar || summitFar || skullFar || rookFar || eastFar || ridgeFar || (gorgeLod && fine>=4) || ((hillTiles||tavernTiles||landingTiles) && fine>=4) ? fine : !hillTiles && !landingTiles && !tavernTiles && !lips.length && !skullTrace && !yellowTrace && !wfTrace && !crimsonNear && !yellowNear && !townAdaptive ? 0 : fine === 2 ? 4 : fine === 1 ? 2 : 0;
  // Include the adjoining stitched tiles just outside the 9 m plank lip.
  // Otherwise an 8 m shoulder chord can lift one corner off the sand.
  const crimsonTile=(a,b)=>crimsonNear && a>=0 && b>=0 && a<nx-1 && b<nz-1 &&
    ((EAST_SPUR.length && farTile(X0+(i0+a*fine)*G,Z0+(j0+b*fine)*G,eastLanding)) ||
     CRIMSON_GRADE_TILES.has((i0/2+a)*100003+j0/2+b) ||
     Math.abs(crimsonSide(X0+(i0+a*fine)*G+4,Z0+(j0+b*fine)*G+4))<9.7);
  const legacyLip = (a, b) => {
    if (!lipN || a < 0 || b < 0 || a >= nx - 1 || b >= nz - 1) return false;
    const x = X0 + (i0 + a * fine) * G, z = Z0 + (j0 + b * fine) * G;
    if(hillTiles && farTile(x,z,BT.HILL_BOUNDS))return true;
    if(landingTiles && farTile(x,z,GILLY_BOUNDS))return true;
    if(tavernTiles && farTile(x,z,TAVERN_LOT))return true;
    if(gradeFar){
      const half=G*fine*.5;
      if(gridBi(TRP_G,x+half,z+half)<half*1.42+3.8)return true;
    }
    if(eastFar)return farTile(x,z,eastLanding);
    if(ridgeFar&&farTile(x,z,fallsRidge))return true;
    if(gorgeLod&&farTile(x,z,gorgeStrip))return true;
    if(grottoFar&&farTile(x,z,grottoRect))return true;
    if(rookFar&&farTile(x,z,rookPad))return true;
    if(summitFar||skullFar)return (summitFar&&farTile(x,z,summitRect))||
      (skullFar&&farTile(x,z,skullSupportRect));
    if (lips.some(r => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1)) return true;
    // Keep compact and full terrain within a step of the authoritative
    // trail height. Stitch only the trail corridor into surrounding tiles.
    if(yellowTrace&&x>=20&&x<168&&z>=136&&z<552&&gridBi(TRg,x+fine*2,z+fine*2)<7.25)return true;
    if(wfTrace&&waterfallWalkDistance(x+4,z+4)<9.7)return true;
    if (!skullTrace || x < skullLip.x0 || x >= skullLip.x1 || z < skullLip.z0 || z >= skullLip.z1) return false;
    const half = fine*G/2, margin = Math.SQRT2*half + 6;
    for (let i=1; i<skullTrace.length; i++) {
      if (segD(x+half,z+half,...skullTrace[i-1],...skullTrace[i])[0] < margin) return true;
    }
    return false;
  };
  const inLip=(a,b)=>townRefine(a,b)||legacyLip(a,b)||crimsonTile(a,b)||yellowTile(a,b);
  // Saved sculpting can make the old 2m triangle approximation too coarse
  // along the new ridge trail. Refine only edited nearby native cells.
  const yellowEdited=(a,b)=>{
    if(!yellowTrace||!legacyLip(a,b))return false;
    const tx=X0+(i0+a*fine)*G,tz=Z0+(j0+b*fine)*G;
    if(tx>=24&&tx<=52&&tz>=496&&tz<=544)return true;
    if(!DELTA.size)return false;
    const x=X0+(i0+a*fine)*G,z=Z0+(j0+b*fine)*G,d=fine*G;
    if(x<20||x>=168||z<136||z>=552||gridBi(TRg,x+d*.5,z+d*.5)>=7.25)return false;
    for(let u=0;u<=d;u+=G)for(let v=0;v<=d;v+=G)if(editedGroundAt(x+u,z+v))return true;
    return false;
  };
  const lipSide = lipN + 1, lipVerts = lipN ? new Uint32Array(lipSide * lipSide) : null;
  // Refine only the few native tiles touching the back of the stone jaw.
  const jawRefine=(a,b)=>{
    if(fine>2||a<0||b<0||a>=nx-1||b>=nz-1)return false;
    const [i,j]=at(a,b),x=X0+i*G,z=Z0+j*G,d=fine*G;
    if(FALLS_PASSAGE&&z< -512&&northTile(x,z,d))return true;
    if(!SKULL_TUNNELS)return false;
    return (SKULL_DESCENT&&portalTile(x,z,d)) || (x<97.50&&x+d>82.5&&z<195.50&&z+d>181.5) || (SKULL_EXIT&&x<118&&x+d>109.5&&z<219.5&&z+d>211.8);
  };
  const underJaw=(a,b,c)=>{
    const x=SKULL.x-(pos[a*3]+pos[b*3]+pos[c*3])/3;
    const z=SKULL.z-(pos[a*3+2]+pos[b*3+2]+pos[c*3+2])/3;
    const A=pos[a*3+1]-SKULL.y,B=pos[b*3+1]-SKULL.y,C=pos[c*3+1]-SKULL.y;
    if(SKULL_DESCENT&&portalCut(SKULL.x-x,SKULL.z-z))return true;
    if(FALLS_PASSAGE&&northCut(SKULL.x-x,SKULL.z-z))return true;
    if(SKULL_EXIT&&CAVE_ART.skullExitCutsTerrain(x,z,Math.min(A,B,C),Math.max(A,B,C)))return true;
    if(Math.abs(x)>=7.16||z<=-6.8||z>=5.9)return false;
    return Math.max(A,B,C)>.13&&Math.min(A,B,C)<7.76;
  };
  // Rebuild the missing triangles with the mountain's existing material.
  // Keep each face in its tile so streamed ground probes see the same cap.
  let cliffTiles,cliffGrid,entry;
  const gridPoint=p=>{
    const x=pos[p*3],z=pos[p*3+2],key=x*2048+z;
    if(cliffGrid.has(key))return cliffGrid.get(key);
    cliffGrid.set(key,p);
    const d=entry.north?z-entry.z:(x-entry.x)*entry.into;
    const s=Math.abs(entry.north?x-entry.x:z-entry.z);
    if(d<=0&&d>-3&&s<4){
      const shade=1-.65*(1+d/3)*Math.min(1,(4-s)/1.6);
      for(let k=0;k<3;k++)col[3*p+k]*=shade;
    }
    return p;
  };
  if(fine<=2)for(const m of terrainMouths){
    if(m.x<X0+i0*G||m.x>=X0+i1*G||m.z<Z0+j0*G||m.z>=Z0+j1*G)continue;
    cliffTiles??=new Map();
    cliffGrid=new Map();entry=m;
    (m.north?northPortal:buildPortal)(m,H,(x,y,z,rock,shade)=>{
      const p=appendVertex((x-X0)/G,(z-Z0)/G,y),w=p*4;
      if(!rock)return gridPoint(p);
      for(let k=0;k<4;k++){w0[w+k]*=1-rock;w1[w+k]*=1-rock;}
      w1[w]+=.35*rock;w1[w+1]+=.65*rock;
      const salt=shade*(.94+.06*Math.sin(x*4.5+z*2.8+y*3.1));
      let c=3*p;
      for(const k of ['r','g','b']){
        col[c]=col[c]*(1-rock)+rock*salt*(.35*SPLAT_C[4][k]+.65*SPLAT_C[5][k]);
        c++;
      }
      return p;
    },(p,q,r)=>{
      const tile=(k,o)=>Math.floor(((pos[p*3+k]+pos[q*3+k]+pos[r*3+k])/3-o)/(fine*G));
      const id=tile(0,X0+i0*G)+tile(2,Z0+j0*G)*(nx-1);
      if(!cliffTiles.has(id))cliffTiles.set(id,[]);
      const tris=cliffTiles.get(id);
      if(m.into>0)tris.push(p,q,r);else tris.push(p,r,q);
    });
  }
  // Save each tile's actual contiguous triangle list, including local
  // subdivisions and holes. Exclude the vertical skirts appended below.
  const tileOffsets = new Uint32Array((nx - 1) * (nz - 1) + 1);
  for (let b = 0; b < nz - 1; b++) for (let a = 0; a < nx - 1; a++) {
    const p = b * nx + a;
    tileOffsets[b * (nx - 1) + a] = idx.length;
    const cliff=cliffTiles?.get(b*(nx-1)+a);
    if(cliff)idx.push(...cliff);
    if (refineGrotto && (j0 + 2*b === GROTTO_REAR_J - 1) && i0 + 2*a >= GROTTO_MIN_I && i0 + 2*a <= GROTTO_MAX_I) {
      // Keep the real 4 m sill and shared floor row in Low. Interpolating
      // the chamber edge would raise a wedge of rock across the doorway.
      const i = i0 + 2*a, j = j0 + 2*b, qa = p + 1, qb = p + nx, qc = qb + 1;
      const middle = (aa, bb) => (pos[aa * 3 + 1] + pos[bb * 3 + 1]) * 0.5;
      const m0 = appendVertex(i + 1, j, middle(p, qa));
      const m1 = appendVertex(i + 1, j + 2, middle(qb, qc));
      const sharedLeft = i - 2 >= GROTTO_MIN_I, sharedRight = i + 2 <= GROTTO_MAX_I;
      const m2 = appendVertex(i, j + 1, sharedLeft ? undefined : middle(p, qb));
      const m3 = appendVertex(i + 2, j + 1, sharedRight ? undefined : middle(qa, qc));
      const m4 = appendVertex(i + 1, j + 1);
      idx.push(p,m2,m0,m0,m2,m4, m0,m4,qa,qa,m4,m3, m2,qb,m4,m4,qb,m1, m4,m1,m3,m3,m1,qc);
    } else if (jawRefine(a,b) || lipN && inLip(a,b)) {
      const jaw=jawRefine(a,b),editLip=yellowEdited(a,b),n=jaw||editLip?fine*4:(crimsonTile(a,b)||yellowTile(a,b))&&!legacyLip(a,b)?2:lipN,side=n+1;
      const vertices=jaw||editLip?new Uint32Array(side*side):lipVerts;
      const [i, j] = at(a, b), [ii, jj] = at(a + 1, b + 1);
      // This Low east-ledge edge is shared by the 1m jaw and 2m trail
      // tiles. Both must follow the same native height profile; flattening
      // either side leaves a hairline through the otherwise solid cliff.
      const exitEdge=(j0)=>fine===2&&SKULL_EXIT&&X0+i*G===SKULL_EXIT_LIP.x1-fine*G
        && Z0+j0*G===SKULL_EXIT_LIP.z1-fine*G;
      // Low's 1 m cuts and 4 m trail must agree at the native midpoints.
      const nearPortal=cliffGrid&&(entry.north?northTile:portalTile)(X0+i*G,Z0+j*G,fine*G);
      const joins=(u,v)=>(jaw?jawRefine(u,v):inLip(u,v))||
        (fine===2&&cliffGrid&&(jaw?nearPortal&&inLip(u,v):
          jawRefine(u,v)&&(entry.north?northTile:portalTile)(X0+(i0+u*fine)*G,Z0+(j0+v*fine)*G,fine*G)));
      const top=joins(a,b-1)||exitEdge(j),bottom=joins(a,b+1)||exitEdge(jj);
      const left=joins(a-1,b),right=joins(a+1,b);
      const lerpY = (q, r, u) => pos[q*3+1] * (1-u) + pos[r*3+1] * u;
      for (let v=0; v<=n; v++) for (let u=0; u<=n; u++) {
        let id, y;
        if ((u===0 || u===n) && (v===0 || v===n)) id=p+(u===n?1:0)+(v===n?nx:0);
        else {
          // A straight edge next to an ordinary tile/chunk matches it exactly,
          // so neither a quality switch nor a chunk boundary introduces a seam.
          if (v===0 && !top && !lagoonSeam(X0+i*G,Z0+j*G)) y=lerpY(p,p+1,u/n);
          else if (v===n && !bottom && !lagoonSeam(X0+i*G,Z0+jj*G)) y=lerpY(p+nx,p+nx+1,u/n);
          else if (u===0 && !left && !gorgeSeam(i,j)) y=lerpY(p,p+nx,v/n);
          else if (u===n && !right && !gorgeSeam(ii,j)) y=lerpY(p+1,p+nx+1,v/n);
          id=appendVertex(i+(ii-i)*u/n,j+(jj-j)*v/n,y);
        }
        // Share native vertices and normals around the replacement, but
        // keep the high brow separate from the tread directly below it.
        vertices[v*side+u]=nearPortal?gridPoint(id):id;
      }
      // The exposed ship-view jaw still needs the same tunnel opening.
      // Its native 4 m samples are already in the distant shoulder mesh.
      const cutJaw=jaw||(skullSpur&&skullFar&&farTile(X0+i*G,Z0+j*G,{x0:82,x1:98,z0:180,z1:196}));
      for (let v=0; v<n; v++) for (let u=0; u<n; u++) {
        const k=v*side+u, q=vertices[k], r=vertices[k+1], s=vertices[k+side], t=vertices[k+side+1];
        if(!cutJaw||!underJaw(q,s,r))idx.push(q,s,r);
        if(!cutJaw||!underJaw(r,s,t))idx.push(r,s,t);
      }
    } else {
      const top=lagoonSeamTop && b===0, bottom=lagoonSeamBottom && b===nz-2;
      if (fine>1 && (top||bottom) && lagoonSeam(X0+(i0+a*fine)*G,-180)) {
        const [i,j]=at(a,b), [ii,jj]=at(a+1,b+1);
        // Fan only the boundary row's triangles to the shared 4m edge, leaving
        // the valid interior coarse grid, frustum grouping and skirts elsewhere.
        const start=p+(bottom?nx:0), end=start+1;
        let last=start;
        for(let u=1;u<=ii-i;u++){
          const next=u===ii-i?end:appendVertex(i+u,bottom?jj:j);
          if(top)idx.push(last,p+nx,next);else idx.push(p,last,next);
          last=next;
        }
        if(top)idx.push(end,p+nx,p+nx+1);else idx.push(p,end,p+1);
      } else idx.push(p,p+nx,p+1,p+1,p+nx,p+nx+1);
    }
    if(FALLS_PASSAGE&&pos[3*p]<-196&&pos[3*p]+fine*G>-216&&pos[3*p+2]<-200&&pos[3*p+2]+fine*G>=-200){
      openGrottoCell(idx,tileOffsets[b*(nx-1)+a],pos,(x,y,z)=>appendVertex((x-X0)/G,(z-Z0)/G,y));
    }
  }
  const cp = (arr, p, n) => arr.push(...arr.slice(p * n, p * n + n));
  const surf = idx.length, skirt = []; // skirt verts copy their top vertex normal (double-sided skirt tris cancel to a zero normal -> NaN -> black bloom)
  const edge = (list) => { for (let k = 0; k < list.length - 1; k++) { const p = list[k], r = list[k + 1], n = pos.length / 3; skirt.push(n, p, n + 1, r);
    pos.push(pos[p * 3], pos[p * 3 + 1] - 6, pos[p * 3 + 2], pos[r * 3], pos[r * 3 + 1] - 6, pos[r * 3 + 2]); cp(col, p, 3); cp(col, r, 3); cp(w0, p, 4); cp(w0, r, 4); cp(w1, p, 4); cp(w1, r, 4);
    idx.push(p, r, n, r, n + 1, n, p, n, r, r, n, n + 1); } };
  const row = (b) => Array.from({ length: nx }, (_, a) => b * nx + a), colm = (a) => Array.from({ length: nz }, (_, b) => b * nx + a);
  const townEdge=list=>{
    if(!urbanVertices)return list;
    const result=[];
    for(let k=0;k<list.length;k++){
      const id=list[k];result.push(id);if(k===list.length-1)break;
      const next=list[k+1], i=((pos[id*3]+pos[next*3])*.5-X0)/G,
        j=((pos[id*3+2]+pos[next*3+2])*.5-Z0)/G;
      const mid=urbanVertices.get(midpointKey(i,j));if(mid!==undefined)result.push(mid);
    }
    return result;
  };
  const skirtRow = (b, stitch) => {
    const coarse=row(b);
    if(!stitch||fine<=1)return coarse;
    const result=[];
    for(const id of coarse){
      const x=pos[id*3];result.push(id);
      if(!lagoonSeam(x,-180))continue;
      for(let dx=G;dx<fine*G;dx+=G){
        const mid=seam4.get(x+dx);if(mid!==undefined)result.push(mid);
      }
    }
    return result;
  };
  edge(townEdge(skirtRow(0,lagoonSeamTop)));edge(townEdge(skirtRow(nz-1,lagoonSeamBottom)));edge(townEdge(colm(0)));edge(townEdge(colm(nx-1)));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aMat', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3).fill(13), 1)); // look.js on-foot splat
  g.setAttribute('aW0', new THREE.Float32BufferAttribute(w0, 4)); g.setAttribute('aW1', new THREE.Float32BufferAttribute(w1, 4));
  g.setIndex(idx.slice(0, surf)); g.computeVertexNormals(); const N = g.attributes.normal.array;
  // A rock scarp can cross a chunk or an LOD boundary. Its coincident
  // vertices must share the same normal, regardless of which faces are in
  // this mesh. Use the same full-grid gradient at each natural chunk edge
  // and feather the first inner row; positions/indices/skirt stay intact.
  if (!urban) {
    const unify = (a,b,w) => {
      const [i,j]=at(a,b), il=Math.max(0,i-1), ir=Math.min(NX,i+1);
      const jb=Math.max(0,j-1), jt=Math.min(NZ,j+1);
      const gx=(Hg[IDX(il,j)]-Hg[IDX(ir,j)])/((ir-il)*G);
      const gz=(Hg[IDX(i,jb)]-Hg[IDX(i,jt)])/((jt-jb)*G);
      const scale=w/Math.hypot(gx,1,gz), off=(b*nx+a)*3, own=1-w;
      N[off]=N[off]*own+gx*scale;N[off+1]=N[off+1]*own+scale;N[off+2]=N[off+2]*own+gz*scale;
    };
    for(let a=0;a<nx;a++) { unify(a,0,1);if(nz>1)unify(a,nz-1,1); }
    for(let b=1;b<nz-1;b++) { unify(0,b,1);if(nx>1)unify(nx-1,b,1); }
    if(nx>3&&nz>3) {
      for(let a=1;a<nx-1;a++) { unify(a,1,.48);unify(a,nz-2,.48); }
      for(let b=2;b<nz-2;b++) { unify(1,b,.48);unify(nx-2,b,.48); }
    }
  }
  for (let k = 0; k < skirt.length; k += 2) { const d = skirt[k] * 3, sr = skirt[k + 1] * 3; N[d] = N[sr]; N[d + 1] = N[sr + 1]; N[d + 2] = N[sr + 2]; }
  g.setIndex(idx); safeNormals(g); g.computeBoundingSphere();
  tileOffsets[tileOffsets.length - 1] = surf;
  registerTerrainTiles(g, X0+i0*G, Z0+j0*G, fine*G, nx-1, nz-1, tileOffsets);
  return g;
}

// ---------- shoreline: turquoise shallows + breaking foam over the whole coast (1 call, rides the ocean swell) ----------
export function heightTexture() { const d = new Uint8Array((NX + 1) * (NZ + 1));
  for (let k = 0; k < d.length; k++) d[k] = Math.max(0, Math.min(255, (Hg[k] + 30) / 70 * 255));
  const t = new THREE.DataTexture(d, NX + 1, NZ + 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
const WAVE_GLSL = `uniform vec4 uWaves[4]; float waveY(vec2 p, float t) { float h = 0.0; for (int i = 0; i < 4; i++) { float k = uWaves[i].w; h += uWaves[i].z * sin(k * dot(uWaves[i].xy, p) - sqrt(9.8 * k) * t); } return h; }`;
function shallows(uTime, uWaves, low, hTex) {
  const W = NX * G, D = NZ * G, g = new THREE.PlaneGeometry(W, D, low ? 90 : 128, low ? 95 : 134); g.rotateX(-Math.PI / 2); g.translate(X0 + W / 2, 0, Z0 + D / 2);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uH: { value: hTex }, uWaves: { value: [] }, uTime: { value: 0 }, uTown: { value: COASTM ? new THREE.Vector2(1e5, 1e5) : new THREE.Vector2(TOWN.x, TOWN.z) }, uGrid: { value: new THREE.Vector4(X0, Z0, W, D) } }]),
    vertexShader: `${WAVE_GLSL} uniform float uTime; uniform vec4 uGrid; varying vec2 vUv; varying vec3 vP;
      #include <fog_pars_vertex>
      void main(){ vec3 p = position; p.y = waveY(p.xz, uTime) + 0.45; vP = p; vP.y -= 0.37; vUv = (p.xz - uGrid.xy) / uGrid.zw; vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D uH; uniform float uTime; uniform vec2 uTown; varying vec2 vUv; varying vec3 vP;
      #include <common>
      #include <fog_pars_fragment>
      float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        if (length(vP.xz - uTown) < 106.0) discard;
        float h = texture2D(uH, vUv).r * 70.0 - 30.0, depth = vP.y - h;
        if (depth < -0.05 || h < -18.0) discard;
        float n = vn(vP.xz * 0.15 + uTime * 0.05) * 0.6 + vn(vP.xz * 0.6 - uTime * 0.1) * 0.4;
        vec3 shallow = vec3(0.36, 0.9, 0.86), mid = vec3(0.12, 0.66, 0.74);
        vec3 col = mix(shallow, mid, smoothstep(0.5, 7.0, depth));
        float caus = pow(abs(sin(vP.x * 0.5 + uTime * 0.7 + sin(vP.z * 0.3)) * sin(vP.z * 0.45 - uTime * 0.6 + sin(vP.x * 0.27))), 6.0) * smoothstep(5.0, 0.5, depth);
        col += caus * 0.25;
        float a = smoothstep(18.0, 5.0, -h) * 0.94; // near-opaque over the shelf so the ocean / terrain facets never show through
        // foam: solid lip at the waterline + bands rolling in on the swell
        float lip = smoothstep(0.55, 0.0, depth + (n - 0.5) * 0.35);
        float band = smoothstep(0.65, 1.0, sin(depth * 2.6 - uTime * 1.6 + n * 3.0)) * smoothstep(3.2, 0.4, depth) * (0.4 + 0.6 * n);
        float foam = clamp(lip + band * 0.8, 0.0, 1.0);
        col = mix(col, vec3(1.0), foam); a = max(a, foam * 0.95);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` });
  m.uniforms.uWaves = uWaves; m.uniforms.uTime = uTime;
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 3; mesh.frustumCulled = false; mesh.name = 'foot_shallows'; return mesh;
}

// ---------- fresh water: river ribbon + lake (flowing foam streaks), waterfall sheet, mist ----------
function freshWater(uTime, low) {
  const pos = [], fl = [];
  const L = pathLen(RIVERP); let s = 0;
  for (let i = 0; i < RIVERP.length - 1; i++) { const [ax, az] = RIVERP[i], [bx, bz] = RIVERP[i + 1], sl = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / sl, nz = (bx - ax) / sl, w = 6;
    const ya = LAKE.y * (1 - s / L) - 1.2 * (s / L) + 0.2, yb = LAKE.y * (1 - (s + sl) / L) - 1.2 * ((s + sl) / L) + 0.2;
    const q = [[ax + nx * w, ya, az + nz * w, s, 1], [bx + nx * w, yb, bz + nz * w, s + sl, 1], [ax - nx * w, ya, az - nz * w, s, -1], [bx - nx * w, yb, bz - nz * w, s + sl, -1]];
    for (const k of [0, 1, 2, 2, 1, 3]) { pos.push(q[k][0], q[k][1], q[k][2]); fl.push(q[k][3], q[k][4], 0); } s += sl; }
  for (let i = 0; i < 48; i++) { const a0 = i / 48 * Math.PI * 2, a1 = (i + 1) / 48 * Math.PI * 2, r = LAKE.r + 3;
    pos.push(LAKE.x, LAKE.y + 0.05, LAKE.z, LAKE.x + Math.cos(a1) * r, LAKE.y + 0.05, LAKE.z + Math.sin(a1) * r, LAKE.x + Math.cos(a0) * r, LAKE.y + 0.05, LAKE.z + Math.sin(a0) * r);
    fl.push(0, 0, 1, r, 0, 1, r, 0, 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aFlow', new THREE.Float32BufferAttribute(fl, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uLake: { value: new THREE.Vector3(LAKE.x, LAKE.z, LAKE.r) } }]),
    vertexShader: `attribute vec3 aFlow; varying vec3 vF; varying vec3 vP;
      #include <fog_pars_vertex>
      void main(){ vF = aFlow; vP = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime; uniform vec3 uLake; varying vec3 vF; varying vec3 vP;
      #include <common>
      #include <fog_pars_fragment>
      float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        vec3 deep = vec3(0.1, 0.55, 0.62), lite = vec3(0.32, 0.82, 0.8); vec3 col; float a = 0.88, foam = 0.0;
        if (vF.z < 0.5) { float along = vF.x, across = vF.y; float st = vn(vec2(along * 0.25 - uTime * 2.2, across * 3.0)) * vn(vec2(along * 0.08 - uTime * 0.9, across * 1.3 + 4.0));
          foam = smoothstep(0.32, 0.6, st) * 0.7 + smoothstep(0.7, 1.0, abs(across)) * 0.8; col = mix(deep, lite, 0.4 + 0.3 * abs(across)); }
        else { float r = length(vP.xz - uLake.xy) / uLake.z; float rip = sin(r * 40.0 - uTime * 1.5) * 0.5 + 0.5;
          foam = smoothstep(0.93, 1.0, r) * 0.8 + rip * smoothstep(0.5, 0.0, length(vP.xz - vec2(uLake.x - 2.0, uLake.y - uLake.z + 6.0)) / uLake.z) * 0.7;
          col = mix(lite, deep, smoothstep(0.2, 0.9, 1.0 - r)); col += vn(vP.xz * 0.3 + uTime * 0.1) * 0.06; }
        col = mix(col, vec3(1.0), clamp(foam, 0.0, 1.0)); gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` });
  m.uniforms.uTime = uTime;
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 3; mesh.name = 'foot_freshwater'; return mesh;
}
function waterfall(uTime, top, low) { // curved sheet: lip at the cliff top, falls into the lagoon
  const fx = FALLS_CLIFF.x + 6, fz = LAKE.z - LAKE.r + 2, hgt = top - LAKE.y + 1, g = new THREE.PlaneGeometry(11, hgt, 8, 16), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const v = (P.getY(i) + hgt / 2) / hgt; P.setZ(i, (v > 0.92 ? (v - 0.92) * -20 : 0) + (1 - v) * 3.0); }
  g.translate(0, hgt / 2, 0); g.computeVertexNormals();
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; varying vec2 vUv;
      float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), f.x), f.y); }
      void main(){ float s = vn(vec2(vUv.x * 14.0, vUv.y * 6.0 + uTime * 3.2)) * 0.6 + vn(vec2(vUv.x * 30.0, vUv.y * 12.0 + uTime * 5.0)) * 0.4;
        vec3 col = mix(vec3(0.45, 0.85, 0.9), vec3(1.0), smoothstep(0.35, 0.75, s) + smoothstep(0.2, 0.0, vUv.y) * 0.8);
        float a = (0.6 + 0.4 * s) * smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  m.uniforms.uTime = uTime;
  const sheet = new THREE.Mesh(g, m); sheet.position.set(fx, LAKE.y - 0.5, fz - 4); sheet.renderOrder = 4; sheet.name = 'foot_waterfall';
  // mist + splash (points)
  const N = low ? 40 : 120, pp = new Float32Array(N * 3), sd = new Float32Array(N);
  for (let i = 0; i < N; i++) { pp[i * 3] = (Math.random() - 0.5) * 12; pp[i * 3 + 2] = Math.random() * 6; sd[i] = Math.random(); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  const mist = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: uTime },
    vertexShader: `attribute float aSeed; uniform float uTime; varying float vA; void main(){ float t = fract(uTime * 0.35 + aSeed); vec3 p = position; p.y += t * 7.0; p.x *= 1.0 + t; vA = sin(t * 3.14159) * 0.5;
      vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = (40.0 + 60.0 * aSeed) * (30.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0), smoothstep(0.5, 0.0, d) * vA); }' }));
  mist.position.set(fx, LAKE.y, fz - 2); mist.renderOrder = 5; mist.frustumCulled = false; mist.name = 'foot_waterfall_mist';
  return [sheet, mist];
}

// ---------- foliage: instanced + streamed (nearest N to the camera), wind sway in the vertex shader ----------
// parts: [geometry, hex, look material id, sway(fn y,x,z -> 0..)] -> one non-indexed geometry with color / aMat / aSway
function partsGeo(parts) {
  const pos = [], nrm = [], col = [], mat = [], sw = [], c = new THREE.Color();
  for (const [g0, hex, mid, swf] of parts) { const g = g0.index ? g0.toNonIndexed() : g0; g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); c.set(typeof hex === 'function' ? hex(x, y, z) : hex);
      pos.push(x, y, z); nrm.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(c.r, c.g, c.b); mat.push(mid); sw.push(swf ? swf(x, y, z) : 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(mat, 1)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(sw, 1)); return g;
}
const jitter = (g, k, seed) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = 1 + k * (Math.sin(x * 3.1 + seed) * Math.sin(y * 2.7 + seed * 2) * Math.sin(z * 3.3 + seed)); P.setXYZ(i, x * n, y * n, z * n); } return g; };
function treeGeos(low) {
  // jungle broadleaf: flared, bent trunk + a cluster of lumpy canopy blobs (two greens) + hanging vines on High
  const tp = [], seg = low ? 5 : 7;
  for (let k = 0; k < 3; k++) { const t = new THREE.CylinderGeometry(0.42 - k * 0.1, 0.62 - k * 0.1, 2.6, seg); t.translate(k * 0.18, 1.3 + k * 2.4, 0); tp.push([t, 0x6b4a30, 5, (x, y) => Math.max(0, (y - 2) / 7) * 0.5]); }
  for (let r = 0; r < 4; r++) { const root = new THREE.ConeGeometry(0.35, 1.6, 4); root.rotateZ(Math.PI / 2 - 0.5); root.translate(0.6, 0.35, 0); root.rotateY(r * Math.PI / 2 + 0.4); tp.push([root, 0x5d3f28, 5, null]); }
  const blobs = low ? [[0, 8.6, 0, 3.4], [1.9, 7.6, 0.9, 2.5], [-1.7, 7.8, -0.8, 2.6]] : [[0, 8.8, 0, 3.5], [2.0, 7.7, 0.9, 2.6], [-1.8, 7.9, -1.0, 2.7], [0.4, 10.3, -0.6, 2.4], [-0.6, 7.2, 1.9, 2.2], [1.0, 7.4, -2.0, 2.1]];
  blobs.forEach(([x, y, z, r], i) => { const b = jitter(new THREE.IcosahedronGeometry(r, low ? 1 : 1), 0.16, i * 3.1); b.translate(x, y, z); tp.push([b, (bx, by) => (by > y + r * 0.2 ? 0x5fb84a : i % 2 ? 0x2f8a36 : 0x3c9a3e), 6, (bx, by) => Math.max(0, (by - 5) / 6)]); });
  if (!low) for (let v = 0; v < 3; v++) { const vn = new THREE.CylinderGeometry(0.04, 0.04, 3.2, 3); vn.translate(-1.5 + v * 1.4, 5.7, 1.3 - v * 0.9); tp.push([vn, 0x3d7a2a, 6, (x, y) => Math.max(0, (7.3 - y) / 3) * 1.5]); }
  const tree = partsGeo(tp);
  // palm: curved ringed trunk + drooping two-tone fronds + coconuts (fronds sway hardest)
  const pp = [], H = 10, lean = 1.6, n = low ? 5 : 8, cv = (t) => [lean * t * t * 2.2, t * H];
  for (let i = 0; i < n; i++) { const [ax, ay] = cv(i / n), [bx, by] = cv((i + 1) / n), L = Math.hypot(bx - ax, by - ay), g = new THREE.CylinderGeometry(0.3 - 0.12 * (i + 1) / n, 0.38 - 0.12 * i / n, L * 1.05, seg);
    g.rotateZ(-Math.atan2(bx - ax, by - ay)); g.translate((ax + bx) / 2, (ay + by) / 2, 0); pp.push([g, i % 2 ? 0x9a6b3e : 0x84592f, 5, (x, y) => (y / H) * 0.4]); }
  const [tx, ty] = cv(1), NF = low ? 6 : 9;
  for (let k = 0; k < NF; k++) { const L = 5.6, g = new THREE.PlaneGeometry(L, 1.6, low ? 4 : 7, 2); g.translate(L / 2, 0, 0); g.rotateX(-Math.PI / 2); const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const u = P.getX(i) / L, w = P.getZ(i); P.setZ(i, w * (1.15 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)), 0.6) + 0.05)); P.setY(i, 1.1 * u - 2.6 * u * u - Math.abs(w) * 0.35); }
    g.rotateY(k / NF * Math.PI * 2 + (k % 2) * 0.2); g.translate(tx, ty, 0); pp.push([g, k % 2 ? 0x3fae44 : 0x63c64e, 6, (x, y, z) => 0.4 + Math.min(2.2, Math.hypot(x - tx, z) / 2.5)]); }
  for (let c2 = 0; c2 < 3; c2++) { const s = new THREE.SphereGeometry(0.32, 6, 4); s.translate(tx + Math.cos(c2 * 2.1) * 0.35, ty - 0.4, Math.sin(c2 * 2.1) * 0.35); pp.push([s, 0x6b4a22, 0, () => 0.4]); }
  const palm = partsGeo(pp);
  // jungle undergrowth: fern fan + a big-leaf plant
  const fp = [];
  for (let k = 0; k < (low ? 5 : 8); k++) { const L = 1.9, g = new THREE.PlaneGeometry(L, 0.6, 3, 1); g.translate(L / 2, 0, 0); g.rotateX(-Math.PI / 2); const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const u = P.getX(i) / L; P.setZ(i, P.getZ(i) * Math.sin(Math.PI * Math.min(1, u + 0.1))); P.setY(i, 1.2 * u - 1.3 * u * u + 0.15); }
    g.rotateY(k / (low ? 5 : 8) * Math.PI * 2); fp.push([g, k % 2 ? 0x3a9a3a : 0x2c7d30, 6, (x, y, z) => Math.hypot(x, z) / 1.9]); }
  const fern = partsGeo(fp);
  const rock = partsGeo([[jitter(new THREE.IcosahedronGeometry(1, low ? 0 : 1), 0.22, 4), (x, y) => (y > 0.3 ? 0xa59d92 : 0x7d766e), 3, null]]);
  for (const g of [tree, palm, fern, rock]) safeNormals(g);
  return { tree, palm, fern, rock };
}
// instanced foliage material: look.js surface (textured, bump on High) + per-instance-phase sway (aSway weight)
function foliageMat(low, uTime, cards = null) {
  const m = islandSurface(toon(0xffffff, null, { vertexColors: true }), { low, cards }), base = m.onBeforeCompile;
  if (cards) m.userData.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: cards, alphaTest: 0.5 }); // cut-out shadows
  m.side = THREE.DoubleSide;
  m.onBeforeCompile = (s) => { base(s); s.uniforms.uTime = uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; attribute float aSway;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        { vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]); float ph = ip.x * 0.11 + ip.z * 0.07; float w = aSway * aSway;
          float gust = 0.6 + 0.4 * sin(uTime * 0.35 + ip.x * 0.01);
          transformed.x += (sin(uTime * 1.3 + ph) * 0.22 + sin(uTime * 2.9 + ph * 2.0) * 0.06) * w * gust; transformed.z += cos(uTime * 1.05 + ph * 1.3) * 0.16 * w * gust; transformed.y += sin(uTime * 2.1 + ph) * 0.05 * w; }
        #endif`); };
  m.customProgramCacheKey = () => 'foot_foliage_' + (low ? 'l' : 'h') + (cards ? 'c' : '');
  return m;
}
// Distant / Low broadleaves keep the baked tint and real cutout cards but
// don't need per-pixel bark triplanar sampling, wind, or a shadow pass.
function budgetTreeMaterial(cards) {
  const mat = toon(0xffffff, null, { vertexColors: true, side: cards ? THREE.DoubleSide : THREE.FrontSide });
  if (cards) mat.onBeforeCompile = (s) => {
    s.uniforms.uTreeCards = { value: cards };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMat; attribute vec2 aCardUv; varying vec3 vTreeCard;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTreeCard = vec3(aCardUv, aMat);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uTreeCards; varying vec3 vTreeCard;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vTreeCard.z > 13.5 && vTreeCard.z < 14.5) {
          vec4 card = texture2D(uTreeCards, vTreeCard.xy);
          if (card.a < 0.5) discard;
          diffuseColor.rgb *= card.rgb * 1.35;
        }`);
  };
  mat.customProgramCacheKey = () => cards ? 'tree_budget_cards' : 'tree_budget';
  return mat;
}
function foliageSpots() {
  const trees = [], palms = [], ferns = [], rocks = [];
  // POI vistas stay open: a band along the camera -> POI line, widened into a cone in front of the camera (no canopy in the lens)
  const views = FOOT_POIS.filter(p => p.view).map(p => { const dx = p.x - p.view[0], dz = p.z - p.view[2], L = Math.hypot(dx, dz); return { x: p.view[0], z: p.view[2], ux: dx / L, uz: dz / L, L }; });
  const inView = (x, z) => views.some(v => { const ax = x - v.x, az = z - v.z, al = ax * v.ux + az * v.uz, lat = Math.abs(ax * v.uz - az * v.ux);
    return al > -8 && al < v.L + 10 && (lat < 14 || (al < 60 && lat < 8 + al * 0.8)); });
  // Look only at POI clearances intersecting this tile. Keep each original
  // circular distance test and order, including the strict edge condition.
  const poiTile = v => Math.floor(v / 64), poiTileKey = (x,z) => x * 1024 + z;
  const poiClear = new Map();
  for (const p of FOOT_POIS) {
    const r = p.clear || 22;
    for (let ix = poiTile(p.x - r); ix <= poiTile(p.x + r); ix++)
      for (let iz = poiTile(p.z - r); iz <= poiTile(p.z + r); iz++) {
        const key = poiTileKey(ix, iz);
        if (!poiClear.has(key)) poiClear.set(key, []);
        poiClear.get(key).push(p);
      }
  }
  const nearPoi = (x,z) => {
    const points = poiClear.get(poiTileKey(poiTile(x), poiTile(z)));
    if (points) for (const p of points)
      if (Math.hypot(p.x - x, p.z - z) < (p.clear || 22)) return true;
    return false;
  };
  for (let j = 1; j < NZ; j += 2) for (let i = 1; i < NX; i += 2) {
    const x = X0 + i * G + (hash(i, j) - 0.5) * 7, z = Z0 + j * G + (hash(j, i) - 0.5) * 7, h = H(x, z), q = IDX(i, j), r = hash(i * 3.1, j * 1.7);
    // Skip the old trunk and any saved move of its collider together.
    if (atTower(x,z)||inStronghold(x,z)||clearSouth(x,z)||(SKULL_DESCENT&&portalClear(x,z))||(FALLS_PASSAGE&&northClear(x,z))) { retireRockCirc(x,z); continue; }
    if (nearTavern(x,z) && TavernSite.clear(...worldToTown(x,z),4)) {
      retireRockCirc(x,z);
      continue;
    }
    // Ignore stale saved moves for former trunk and boulder IDs cleared
    // by the branch. Keep the original, unobstructed shore-to-pier width.
    if (EAST_SPUR.length && x>=296 && x<510 && z>-174 && z< -128 &&
        (TRg[q]<10 || Math.abs(crimsonSide(x,z))<5.5 || (x>=480 && Math.abs(z+156)<6))) {
      retireRockCirc(x,z);
      continue;
    }
    if (h < 0.9) continue; const [lx, lz] = worldToTown(x, z); if (Math.hypot(lx, lz) < 110) continue; if (PV.villageClear && PV.villageClear(lx, lz)) continue;
    if (COASTM && shoreClear(lx,lz)) continue;
    if (STg[q] < 26 || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 4 || RVg[q] < 13.5 || gridAt(RVg, x, z) < 12.5) continue;
    if (inSummit(x,z) && summitDistance(x,z)<4) continue;
    const sl = slopeAt(i, j);
    if (nearPoi(x, z)) continue;
    const clr = COASTM ? BT.clearAt(lx, lz) : 0; if (clr > 1) continue; // [Timothy] battery: ramp + gun deck clear, no trees round the guns
    if (COASTM && (BA.clearAt(lx, lz) || (COLI.COLISEUM_ON && COLI.clearAt(lx, lz)))) continue; // [Timothy]/[Emerly] battle pads + colosseum
    if (COTTAGES_ON && cottageClearAt(x, z)) continue; // [post/cottages] no trees/palms/rocks/cliffs in cottages / porches / well
    if (sl > 0.95 && TRg[q] > 9) { if (r < 0.3) rocks.push([x, h, z, r]); continue; }
    if (clr) continue;
    if (inView(x, z)) { if (r < 0.1 && TRg[q] > 6) ferns.push([x, h, z, r]); continue; }
    if (Math.hypot(x - SKULL.x, z - SKULL.z - 6) < 34) continue;
    if (TRg[q] < 10) { const dead = x > -406 && TRP_G[q] > TRg[q] + 1; if ((TRg[q] > 4.5 || dead) && r < (dead ? 0.42 : 0.18)) ferns.push([x, h, z, r]); continue; }   // [v220] the dead leg (under the high bridge): ferns right across the old trail line, blends into the grass
    if (h < 2.6) { if (r < 0.05) rocks.push([x, h, z, r]); continue; }
    if (sl > 0.85 || h > 105) { if (r < 0.1) rocks.push([x, h, z, r]); continue; }
    const jm = fbm(x * 0.01 + 7, z * 0.01, 3);
    if (h < 6.5 && SDg[q] > -70) { if (r < 0.45) palms.push([x, h, z, r]); else if (r < 0.52) rocks.push([x, h, z, r]); }
    else if (r < 0.15 + 0.8 * sm(0.36, 0.56, jm)) { trees.push([x, h, z, r]); if (hash(i, j * 2.3) < 0.8) { const fx = x + 3 * (hash(i, 7) - 0.5) * 2, fz = z + 3; const fq = IDX(Math.round(Math.min(NX, Math.max(0, (fx - X0) / G))), Math.round(Math.min(NZ, Math.max(0, (fz - Z0) / G)))); if (!(COTTAGES_ON && cottageClearAt(fx, fz)) && TRg[fq] > 4 && PVg[fq] > 2.5) ferns.push([fx, H(fx, fz), fz, hash(j, 5)]); } }
    else if (r < 0.5) ferns.push([x, h, z, r]);
  }
  // Detached boulders and cliff props are retired; retain their former positions for stale collision edits.
  // The hill trail crosses jittered vegetation cells: use the actual
  // ground position rather than the coarse cell's distance.
  const clear=(t,margin)=>{
    const [x,y,z]=t,d=waterfallWalkDistance(x,z);
    if(coveVerge(x,z))return false;
    // Ferns can be scattered several metres from their parent tree.
    if (nearTavern(x,z) && TavernSite.clear(...worldToTown(x,z),1)) return false;
    if(EAST_SPUR.length && x>=480 && x<510 && Math.abs(z+156)<6)return false;
    if(Math.abs(crimsonSide(x,z))<margin||Math.abs(doubloonSide(x,z))<margin||
       Math.abs(thornSide(x,z))<margin||Math.abs(lakeSide(x,z))<margin-.6)return false;
    if(d<=margin)return false;
    // Only the trail's immediate rocky verge: don't put trunks on a
    // steep face where a coarser rendered triangle leaves roots in air.
    if(margin>4&&(d<15||GORGE_BASE.has(IDX(Math.round((x-X0)/G),Math.round((z-Z0)/G))))){
      const slope=Math.hypot(H(x+1,z)-H(x-1,z),H(x,z+1)-H(x,z-1))*.5;
      if(slope>1||y-Htri(x,z)>.32)return false;
    }
    return true;
  };
  return { trees:trees.filter(t=>clear(t,5.5)), palms:palms.filter(t=>clear(t,5.5)),
    ferns:ferns.filter(t=>clear(t,3.8)), rocks: [], removedRocks: rocks, cliffs: [] };
}
// Runtime refills move with the camera. Query only cells which meet the
// existing radial bounds, then sort with the original source-order tie
// breaker. Exact placement, radii, collision, and caps remain untouched.
export function makeFoliageIndex() {
  const index = new WeakMap(), cell = 64, tile = x => Math.floor(x / cell);
  const key = (x,z) => x * 65536 + z;
  return { collect(spots,cx,cz,r,out,pair,all=false) {
    if (!(r > 0) || !spots.length) return;
    const r2 = r * r;
    const add = i => {
      const t = spots[i], d = (t[0] - cx) ** 2 + (t[2] - cz) ** 2;
      if (d < r2) out.push(pair(Math.sqrt(d), t, i));
    };
    // Complete-map debug/capture and small sets are cheaper as full scans.
    if (all || spots.length < 128) {
      for (let i=0;i<spots.length;i++) add(i);
    } else {
      let record = index.get(spots);
      if (!record || record.length !== spots.length) {
        const cells = new Map();
        for (let i=0;i<spots.length;i++) {
          const t=spots[i], k=key(tile(t[0]),tile(t[2]));
          let bin=cells.get(k);
          if (!bin) cells.set(k,bin=[]);
          bin.push(i);
        }
        record={length:spots.length,cells}; index.set(spots,record);
      }
      const xmax=tile(cx+r), zmin=tile(cz-r), zmax=tile(cz+r);
      for (let x=tile(cx-r);x<=xmax;x++) {
        const dx=Math.max(x*cell-cx,0,cx-(x+1)*cell);
        for (let z=zmin;z<=zmax;z++) {
          const dz=Math.max(z*cell-cz,0,cz-(z+1)*cell);
          // Strict boundary, final per-point test still uses original math.
          if (dx*dx+dz*dz>=r2) continue;
          const bin=record.cells.get(key(x,z));
          if (bin) for (const i of bin) add(i);
        }
      }
    }
    out.sort((a,b)=>a[0]-b[0]||a[2]-b[2]);
  } };
}
// Terrain grass stays on the surface shader. Only small wildflowers use instancing.
const grassOK = (x, z, pathAnchor=false) => {
  if(SOUTH_ON && Math.abs(z-EMBER.z)<6.5 && x>EMBER.x-7 && x<EMBER.x+12.8)return 0;
  if(coveVerge(x,z))return 0;
  if(inStronghold(x,z))return 0;
  const fx = Math.round((x - X0) / G), fz = Math.round((z - Z0) / G); if (fx < 1 || fz < 1 || fx >= NX || fz >= NZ) return 0; const q = IDX(fx, fz), h = Hg[q];
  if(SKULL_DESCENT&&portalClear(x,z))return 0;
  if(FALLS_PASSAGE&&northClear(x,z))return 0;
  if (nearTavern(x,z) && TavernSite.clear(...worldToTown(x,z),.5)) return 0;
  if (EAST_SPUR.length && x>294 && x<504 && z> -166 && z< -136 && Math.abs(crimsonSide(x,z))<3.7)return 0;
  if (inSummit(x,z) && (summitDistance(x,z)<1.5||Math.abs(lakeSide(x,z))<2.6)) return 0;
  if(!pathAnchor&&TRg[q]<8&&(Math.abs(doubloonSide(x,z))<3.65||Math.abs(crimsonSide(x,z))<3.65||
      Math.abs(thornSide(x,z))<3.65||waterfallWalkDistance(x,z)<3.65))return 0;
  if (h < 3.2 || (!pathAnchor&&TRP_G[q] < 3.2) || STg[q] < STREET.half + 3.5 || slopeAt(fx, fz) > 0.65 || (RVg[q] < 9) || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 2) return 0;
  if (grottoFloorAt(x, z, h)) return 0;
  if (RB_ON && x > -440 && x < -405 && z > -130 && z < -60 && areaDeckAt(x, z) !== null) return 0;   // [v220] no grass tufts through the fountain plaza / Climb paving
  if (COTTAGES_ON && cottagePadAt(x, z)) return 0; // [post/cottages] no grass through cottage floors / porches / aprons / well pad
  if (Math.abs(x-SKULL.x)<6.65 && z>SKULL.z-5.5 && z<SKULL.z+12.6) return 0; // Skull Peak room only, not the surrounding approach
  const [lx, lz] = worldToTown(x, z); if (Math.hypot(lx, lz) < 100) return 0; if (PV.hillClear && PV.hillClear(lx, lz)) return 0; if (PV.villageClear && PV.villageClear(lx, lz)) return 0; if (PV.casinoClear && PV.casinoClear(lx, lz)) return 0; if (COASTM && BT.pave(lx, lz) > 0.2) return 0; if (COASTM && CO.coveQ(lx, lz) < 1.3) return 0; return 1; };

// Opt-in meadow: both detail tiers reuse terrain paint and authored exclusions.
export function meadowGroundAllowed(x,z,weight=new Float32Array(8),probe={}){
  if(!grassOK(x,z)||onWalkway(x,z,.65)||waterAt(x,z,probe)!==null||
    areaDeckAt(x,z)!==null||hitCollider(x,z,.45)||mainMoleDeckAt(x,z)!==null||
    coveDeckAt(x,z)!==null)return false;
  const i=Math.round((x-X0)/G),j=Math.round((z-Z0)/G),q=IDX(i,j);
  const paint=visiblePaint.get(q);
  if(paint&&paint[0]!==2&&paint[1]>.3)return false;
  splatAt(i,j,weight);
  if(inSummit(x,z))dressSummit(x,z,weight);
  if(x>=40&&x<=153&&z>=118&&z<=241)dressSkullTerrain(x,z,slopeAt(i,j),weight);
  const mix=paint?Math.min(1,paint[1]):0;
  return weight[2]*(1-mix)+(paint?.[0]===2?mix:0)>.44;
}

// Keep rendering the adjacent meadow while walking on a verified outdoor
// authored dirt trail. Only the FIELD anchor may be a path, never a blade
// root. Reuse every other grassOK exclusion plus stricter building/roof,
// cave and editable-paint checks; a plaza or newly painted road cannot opt
// the field in merely by satisfying the broad onWalkway helper.
export function meadowOutdoorPathAnchor(x,z,y,probe={}){
  if(!Number.isFinite(x+z+y)||Math.abs(y-H(x,z))>1.25||
    !onWalkway(x,z,.65)||!grassOK(x,z,true)||
    !(Math.abs(doubloonSide(x,z))<=4.35||Math.abs(crimsonSide(x,z))<=4.35||Math.abs(thornSide(x,z))<=4.35||waterfallWalkDistance(x,z)<=4.35)||
    waterAt(x,z,probe)!==null||areaDeckAt(x,z)!==null||hitCollider(x,z,.45)||
    mainMoleDeckAt(x,z)!==null||coveDeckAt(x,z)!==null||inStronghold(x,z)||
    (COTTAGES_ON&&cottageClearAt(x,z))||skullTunnelGround(x,z,y)!==null)return false;
  const i=Math.round((x-X0)/G),j=Math.round((z-Z0)/G),q=IDX(i,j),paint=visiblePaint.get(q);
  return !(paint&&paint[0]!==2&&paint[1]>.3);
}

// [v122] the six dig sites (server lib.ts MAP_SPOTS dig1..dig6; a treasure map names one of them, the legendary one the cave)
// [island-rework] now read from js/island/digSpots.js (active spots only, BAKED coords = today's beachNear() results, so no X moves)
export const DIG_HINTS = activeDigs().map(d => [d.x, d.z, d.n]);
const DIG_BAKED = new Set(DIG_HINTS.map(([x, z]) => x + ',' + z));
// nearest sandy beach cell to a hint (dig sites)
function beachNear(x, z) { if (DIG_BAKED.has(x + ',' + z)) return [x, z]; // [island-rework] baked registry spot: used as-is (terrain edits can't move it)
  let best = [x, z], bd = 1e9;
  for (let j = 0; j <= NZ; j += 2) for (let i = 0; i <= NX; i += 2) { const q = IDX(i, j), h = Hg[q]; if (h < 1.4 || h > 3.0 || SDg[q] > -6) continue;
    const px = X0 + i * G, pz = Z0 + j * G, d = (px - x) ** 2 + (pz - z) ** 2; if (d < bd) { bd = d; best = [px, pz]; } }
  return best; }
function vantage(q, ty, up, d0, d1) { let best = null;
  for (const path of [TRAILS.A, TRAILS.B]) for (const [x, z] of path) { const d = Math.hypot(x - q.x, z - q.z); if (d < d0 || d > d1 || (best && d > best.d)) continue;
    const y0 = H(x, z) + up; let ok = true; for (let k = 1; k < 30 && ok; k++) { const f = k / 30; if (H(x + (q.x - x) * f, z + (q.z - z) * f) > y0 + (ty - y0) * f - 0.5) ok = false; }
    if (ok) best = { d, p: [x, y0, z] }; }
  return best ? best.p : [q.x + d1, H(q.x + d1, q.z) + 20, q.z]; }

// ---------- colliders (world): circles + oriented boxes, spatial hash ----------
const tops=topIndex();
export const climbTopAt=tops.at;
export {topY};
const CIRC = [], BOXES = [], CELL = 16, HASH = new Map();
function hashAdd(o, x, z, r) { for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) { const k = i * 4096 + j; if (!HASH.has(k)) HASH.set(k, []); HASH.get(k).push(o); } }
function addCirc(x, z, r, trunk = 0, height) {
  const o = { t: 0, x, z, r, ...height };
  if (trunk) o.trunk = trunk;
  CIRC.push(o); hashAdd(o, x, z, r + .45); return o;
}
function addBox(x, z, w, d, yaw, height) {
  const o = { t: 1, x, z, hx: w / 2, hz: d / 2, c: Math.cos(yaw), s: Math.sin(yaw), ...height };
  BOXES.push(o);
  if (!o.retiredCurb && !o.retiredSkullRear && !o.retiredRouteStair && !o.retiredRouteProp) {
    // Query with the same footprint on either side of a cell boundary.
    const pad = .45;
    if(o.walkTop)tops.add(o);
    hashAdd(o, x, z, Math.hypot(o.hx+pad, o.hz+pad));
  }
}
export function collidersOff(test) { let n = 0; for (const o of [...CIRC, ...BOXES]) if (!o.off && test(o)) { o.off = true; n++; } return n; } // [roundabout-bridge] a piece another area replaced: its old colliders off (o.t 0 = circle { x, z, r }, 1 = box { x, z, hx, hz })
// [island-rework] walkable area decks (fishing dock, temple floors ...): rect { x, z, hw, hl, yaw, y } or disc { x, z, r, y }
export const AREA_DECKS = [];
// decks: { x, z, r } disc or { x, z, hw, hl, yaw } box at y; a box deck can also be a STAIR / RAMP along its length (local +l = yaw
// direction): prof = tread tops [y0, y1, ...] from the -hl end (equal treads), or y1 = a smooth ramp from y (at -hl) to y1 (at +hl)
// [island-rework] smooth joins (BANKSY 5:50 PM "make it all transition smoothly"): a stair deck's WALK height is the line through its
// tread centres (prof[k] at u = (k + 0.5) / n), pinned to d.ya / d.yb at the two ends (= the ground / deck it joins), so the walker
// glides up the steps with no 0.2 m pops and meets the terrain / the next deck at the same height (walk test: <= 3 cm lips)
function profAt(d, u) { const P = d.prof, n = P.length, t = u * n - 0.5; if (t <= 0) { const a = d.ya ?? P[0]; return a + (P[0] - a) * Math.min(1, Math.max(0, u * n * 2)); }
  if (t >= n - 1) { const b = d.yb ?? P[n - 1]; return P[n - 1] + (b - P[n - 1]) * Math.min(1, Math.max(0, (u * n - (n - 0.5)) * 2)); }
  const i = Math.floor(t), f = t - i; return P[i] + (P[i + 1] - P[i]) * f; }
// [stairs2] a PATH deck (BANKSY 2:26 PM "make it curve"): { path: [[x, z], ...], ps: [arc length at each point], hw, yAt(s), bb: [x0, x1, z0, z1] }:
// the walk height is yAt(s) at the nearest point of the centre line (s = arc length), anywhere within hw of it; nothing past the two ends
function pathDeckY(d, x, z) { const b = d.bb; if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) return null; const P = d.path, n = P.length; let best = 1e18, bs = 0, bo = 0, out = false;
  for (let i = 1; i < n; i++) { const ax = P[i - 1][0], az = P[i - 1][1], ex = P[i][0] - ax, ez = P[i][1] - az, t = ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), tc = t < 0 ? 0 : t > 1 ? 1 : t,
      qx = ax + ex * tc - x, qz = az + ez * tc - z, dd = qx * qx + qz * qz; if (dd < best) { best = dd; bs = d.ps[i - 1] + (d.ps[i] - d.ps[i - 1]) * tc; bo = (-qx * ez + qz * ex) / Math.hypot(ex, ez); out = (i === 1 && t < -1e-3) || (i === n - 1 && t > 1 + 1e-3); } }
  return best <= d.hw * d.hw && !out ? (d.yAtO ? d.yAtO(bs, bo) : d.yAt(bs)) : null; }   // yAtO(s, o): o = signed offset (+ = right of the path's direction)
// [perf-plaza] BANKSY 5:24 PM "walking around plaza is laggy on pc": areaDeckAt ran over all ~140 area decks (5 us) several times per
// walker sub-step, per follower and per peer. A 6 m grid of each deck's bounds (rebuilt when decks are added) hands it only the decks that
// can contain the point: the same decks in the same order, so the same height. &deckgrid=0 = the full scan.
const DECK_GRID_ON = !(typeof location !== 'undefined' && /[?&]deckgrid=0(&|$)/.test(location.search));
export const DG = { on: DECK_GRID_ON, n: -1, cell: 6, map: new Map() };   // exported for the node equality probe
function deckBounds(d) { if (d.path && d.bb) return d.bb; const r = d.r ? d.r : Math.hypot(d.hw || 0, d.hl || 0) + 0.01; return [d.x - r, d.x + r, d.z - r, d.z + r]; }
function decksNear(x, z) { if (!DG.on) return AREA_DECKS;
  if (DG.n !== AREA_DECKS.length) { DG.n = AREA_DECKS.length; DG.map.clear(); const C = DG.cell;
    AREA_DECKS.forEach((d) => { const b = deckBounds(d); for (let i = Math.floor(b[0] / C); i <= Math.floor(b[1] / C); i++) for (let j = Math.floor(b[2] / C); j <= Math.floor(b[3] / C); j++) { const k = i * 100003 + j; let L = DG.map.get(k); if (!L) DG.map.set(k, L = []); L.push(d); } }); }
  return DG.map.get(Math.floor(x / DG.cell) * 100003 + Math.floor(z / DG.cell)) || NO_DECKS; }
const NO_DECKS = [];
export function areaDeckAt(x, z, contact=null) {
  const tower=towerFloor(x,z,LAYER,contact);
  if(tower!==null)return tower;
  let y = nearTavern(x,z) ? TavernSite.walkY(...worldToTown(x,z)) : null;
  let exactProfile=null,exactHeight=null;
  for (const d of decksNear(x, z)) { if (d.off || (d.minLayer !== undefined && (LAYER === null || LAYER < d.minLayer))) continue; const dx = x - d.x, dz = z - d.z;
  if (d.path) { const v = pathDeckY(d, x, z); if (v !== null) y = Math.max(y ?? -1e9, v); continue; }
  if (d.r) { if (dx * dx + dz * dz <= d.r * d.r) y = Math.max(y ?? -1e9, d.y); continue; }
  const l = dx * d.s + dz * d.c; if (Math.abs(dx * d.c - dz * d.s) > d.hw || Math.abs(l) > d.hl) continue;
  // Keep the graded overlap, but don't seat boots on the invisible
  // outer skirt of a higher threshold when they are already on a tread.
  if (contact && d.contactEndInset && l>d.hl-d.contactEndInset+1e-6) continue;
  // pad: the footprint runs pad m past both ends as a skirt that falls away 1:1 from the end height, so where two stair decks overlap
  // (a join, the outside wedge of a turn) the max of the two is the one you are really on: no plateau, no lip when you leave the other
  // skirt: [a end, b end]: 'join' = falls away 3:1 (another stair deck carries on: steeper than any stair, so the max is always the deck you are on), 'ground' = eases from the end height into the terrain
  // over the pad (the stair end on a cross-slope: no 0.3-0.9 m edge step onto the bank), null = stops at the true end
  const hp = d.hl - (d.pad || 0), u0 = (l + hp) / (2 * hp), u = Math.min(1, Math.max(0, u0)), out = d.pad ? Math.abs(u0 - u) * 2 * hp : 0;
  const sk = out > 0 ? (d.skirt ? d.skirt[u0 < 0 ? 0 : 1] : 'join') : null; if (out > 0 && !sk) continue;
  let yy = d.prof ? profAt(d, u) : d.y1 !== undefined ? d.y + (d.y1 - d.y) * u : d.y;
  if (sk === 'join') yy -= out * 3; else if (sk === 'ground') { const t = out / d.pad, e = t * t * (3 - 2 * t); yy += (H(x, z) - yy) * e; }
  if (d.exactContact && contact && out===0 && (exactProfile===null||yy>=exactProfile)) {
    // The old graded support still decides lane and layer selection. For
    // foot contact only, sample the top of the authored stone tread.
    const treads=d.contactTreads??d.prof, n=treads.length, run=2*hp/n, at=Math.min(n-1,Math.floor(u*n+(d.treadOverhang??0)/run));
    const top=h=>h+(d.treadApron!=null&&h>=d.treadApron-1e-5?.025:0);
    exactProfile=yy;exactHeight=top(treads[at]);
    if(d.treadBevel){
      const cap=Math.min(.041,Math.max(0,(exactHeight-top(at?treads[at-1]:d.ya))*.6)),lip=cap*.66;
      const fromNose=(u*n-at)*run;
      if(lip>0&&fromNose<lip)exactHeight-=cap*(1-fromNose/lip);
    }
  }
  y = Math.max(y ?? -1e9, yy); }
  if (exactProfile!==null&&exactProfile===y) { contact.y=exactHeight; return exactHeight; }
  return y; }
const addDeck = (d) => { AREA_DECKS.push({ ...d, c: Math.cos(d.yaw || 0), s: Math.sin(d.yaw || 0) }); };
export const MAP_CIRCS = () => CIRC.filter(o=>!o.retiredRouteProp); // [v300] coli_check: wing props inside the kerb
export const MAP_BOXES = () => BOXES.filter(o=>!o.retiredCurb&&!o.retiredSkullRear&&!o.retiredRouteStair&&!o.retiredRouteProp); // omit retired built-in obstacle IDs
// Cover is derived from the same live wall boxes, never the visual mesh or
// dynamic actors. Adjacent hash cells matter just outside the body padding.
export function wallCoverCandidates(x,z,y) {
  if (ADMIN_COL.nocs.length && nocAt(x,z)) return [];
  const nearby=new Set(ADMIN_COL.cols);
  for(let i=Math.floor((x-2)/CELL);i<=Math.floor((x+2)/CELL);i++)
    for(let j=Math.floor((z-2)/CELL);j<=Math.floor((z+2)/CELL);j++)
      for(const o of HASH.get(i*4096+j)||[])nearby.add(o);
  return wallFaceCandidates(nearby,x,z,y);
}
export function hitCollider(x, z, rad = 0.45, fromX, fromZ) {
  if (ADMIN_COL.nocs.length && nocAt(x, z)) return false; // [v346] BANKSY's PASS ZONE: nothing blocks inside it
  if(FALLS_PASSAGE?.level(x,z,LAYER)!=null)return FALLS_PASSAGE.level(x,z,LAYER,rad)==null||FALLS_PASSAGE.prop(x,z);
  // Moving bodies use the same padded stone boxes as the walls below.
  if(fromX===undefined&&fortMantleMerlon(x,z,LAYER,rad))return true;
  const list = HASH.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL));
  if (list) for (const o of list) { if (o.off || o.sup || (o.y0 !== undefined && !yIn(o, 0, LAYER ?? H(x, z)))) continue; if(o.walkTop&&LAYER!=null&&aboveTop(o,x,z,LAYER,fromX,fromZ))continue;
    if(o.fortWestSill&&LAYER!=null&&LAYER>=fortWestSillY(z))continue; if (o.t === 0) {
      if (o.trunk ? trunkOverlaps(o, x, z, LAYER, H, rad)
        : Math.hypot(x - o.x, z - o.z) < o.r + rad) {
        if(fromX!==undefined){
          const a=fromX-o.x,b=fromZ-o.z;
          if((a*(x-fromX)+b*(z-fromZ)>=0)&&
            (o.trunk?trunkOverlaps(o,fromX,fromZ,LAYER,H,rad):a*a+b*b<(o.r+rad)**2))continue;
        }
        return true;
      }
    }   // o.sup = removed / moved by the owner (!cdel_ / !cmod_)
    else {
      const dx = x - o.x, dz = z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
      if (!(Math.abs(lx) < o.hx + rad && Math.abs(lz) < o.hz + rad)) continue;
      // Stepping down beside a wall can put the edge of the capsule in
      // its margin. Permit sliding along that face or backing away.
      if (fromX !== undefined) {
        const u = fromX - o.x, v = fromZ - o.z;
        const px = u*o.c-v*o.s, pz = u*o.s+v*o.c;
        if(leavingBox(px,pz,lx,lz,o.hx,o.hz,rad))continue;
      }
      return true;
    } }
  if (ADMIN_COL.cols.length) for (const c of ADMIN_COL.cols) if (yIn(c, 0) && shapeHit(c, x, z, rad)) return true;   // [v346] owner blockers + moved built-ins
  return false; }

// Resolve a vertical entry into a wall's side padding. Work in each wall's
// local frame, including both faces at inside corners. Never search through
// masonry for a free spot. The caller rechecks the move in the live world.
export function separateWalls(x,z,y) {
  const startX=x,startZ=z;
  // Verify each short outward stride. Existing overlap may retreat, but
  // encountering a second wall, added prop or admin collider is not a
  // license to tunnel through it to a clear endpoint.
  const sweep=(a,b)=>{
    const n=Math.max(1,Math.ceil(Math.hypot(a-x,b-z)/.075));
    let px=x,pz=z;
    for(let i=1;i<=n;i++){
      const qx=x+(a-x)*i/n,qz=z+(b-z)*i/n;
      if(hitCollider(qx,qz,.45,px,pz))return false;
      px=qx;pz=qz;
    }
    return true;
  };
  if(!Number.isFinite(y)||ADMIN_COL.nocs.length&&nocAt(x,z))return null;
  const bridge=highBridgeAt(x,z,y)??bridgeAt(x,z,y);
  if(bridge&&!bridge.outer){
    if(bridge.inside||bridge.clear)return null;
    const {B,across}=bridge;
    const step=Math.sign(across)*(B.half-.004)-across;
    const a=x+step*Math.cos(B.yaw),b=z-step*Math.sin(B.yaw);
    return sweep(a,b)?{x:a,z:b}:null;
  }
  for(let pass=0;pass<5;pass++){
    const list=HASH.get(Math.floor(x/CELL)*4096+Math.floor(z/CELL));
    let depth=0,nx=0,nz=0;
    if(list)for(const o of list){
      if(o.t!==1||o.off||o.sup||!yIn(o,0,y))continue;
      const a=x-o.x,b=z-o.z,u=a*o.c-b*o.s,v=a*o.s+b*o.c;
      const du=o.hx+.45-Math.abs(u),dv=o.hz+.45-Math.abs(v);
      if(du<=depth||dv<=depth||o.walkTop&&aboveTop(o,x,z,y)||
         o.fortWestSill&&y>=fortWestSillY(z))continue;
      depth=Math.min(du,dv);
      if(du<dv){nx=Math.sign(u)*o.c;nz=-Math.sign(u)*o.s;}
      else {nx=Math.sign(v)*o.s;nz=Math.sign(v)*o.c;}
    }
    if(!depth)return pass?{x,z}:null;
    if(depth>.84||(!nx&&!nz))return null;
    const a=x+nx*(depth+.002),b=z+nz*(depth+.002);
    if(!sweep(a,b))return null;
    x=a;z=b;
    if((x-startX)**2+(z-startZ)**2>.87**2)return null;
  }
  return null;
}
// ---------- [v346] BANKSY t1820u "add remove or move collisions": the owner's collision edits (pvp_terrain.pieces, every player) ----------
// '!col_*' blocker / '!noc_*' pass zone { s: 'box' | 'cyl', x, z, w, d, yaw | r, y0, y1 } · '!cmod_<ob id>' a built-in moved { s, x, z, w, d, yaw | r } ·
// '!cdel_<ob id>' a built-in removed. Built-ins get a stable id from their kind + ORIGINAL position (0.1 m): ob_<c|b>_<x36>_<z36>[_n].
// y range: LAYER = the body's feet (walker / followers / physics set it); no layer (map tools, the ship) = the whole column.
export const ADMIN_COL = { cols: [], nocs: [], mods: new Map(), dels: new Set(), sup: [], ver: 0 };
const yIn = (c, pad, layer = LAYER) => layer === null || c.y0 === undefined || (layer < c.y1 + pad && layer + 1.8 > c.y0 - pad);
export function shapeHit(c, x, z, rad = 0) { const dx = x - c.x, dz = z - c.z;
  if (c.s === 'cyl') return dx * dx + dz * dz < (c.r + rad) * (c.r + rad);
  const co = Math.cos(c.yaw || 0), sn = Math.sin(c.yaw || 0), lx = dx * co - dz * sn, lz = dx * sn + dz * co; return Math.abs(lx) < c.w / 2 + rad && Math.abs(lz) < c.d / 2 + rad; }
export function nocAt(x, z) { for (const c of ADMIN_COL.nocs) if (yIn(c, 0.5) && shapeHit(c, x, z, 0)) return true; return false; }
const q36 = (v) => Math.round(v * 10).toString(36);
let OB = { n: -1, map: new Map() };
const RETIRED_ROCK_OBS = new Set();
const retireProp = (x, z, type) => RETIRED_ROCK_OBS.add(`ob_${type}_${q36(x)}_${q36(z)}`);
const retireRockCirc = (x, z) => retireProp(x,z,'c');
/** every built-in obstacle by its stable id (o.ox / o.oz = where the island built it) */
export function obstacleIds() { const all = CIRC.length + BOXES.length; if (OB.n === all) return OB.map; const map = new Map(), fresh = [];
  for (const o of [...CIRC, ...BOXES]) { if (o.ox === undefined) Object.assign(o, { ox: o.x, oz: o.z }); if (o.id) map.set(o.id, o); else fresh.push(o); }
  for (const o of fresh) { const k = `ob_${o.t ? 'b' : 'c'}_${q36(o.ox)}_${q36(o.oz)}`; let id = k, i = 1; while (map.has(id)) id = `${k}_${++i}`; o.id = id; map.set(id, o); }
  OB = { n: all, map }; return map; }
/** a built-in as an editable shape (its yaw from the box's c / s) */
export function obstacleShape(o) { return o.t === 0 ? { s: 'cyl', x: o.x, z: o.z, r: o.r } : { s: 'box', x: o.x, z: o.z, w: o.hx * 2, d: o.hz * 2, yaw: Math.atan2(-o.s, o.c) }; }
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
function shapeOf(v, withY) { if (!v || typeof v !== 'object' || (v.s !== 'box' && v.s !== 'cyl')) return null; const x = Number(v.x), z = Number(v.z); if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const o = { s: v.s, x, z }; if (v.s === 'cyl') o.r = num(v.r, 0.2, 60, 2); else { o.w = num(v.w, 0.2, 120, 4); o.d = num(v.d, 0.2, 120, 1.2); o.yaw = num(v.yaw, -7, 7, 0); }
  if (withY) { o.y0 = num(v.y0, -60, 400, 0); o.y1 = Math.max(o.y0 + 0.2, num(v.y1, -60, 400, o.y0 + 4)); } return o; }
/** apply the owner's world pieces ({ id: record }): replaces every earlier edit */
export function applyAdminColliders(pieces) { const P = pieces || {}, ids = obstacleIds();
  for (const o of ADMIN_COL.sup) o.sup = false; const cols = [], nocs = [], mods = new Map(), dels = new Set(), sup = [];
  for (const [id, v] of Object.entries(P)) {
    if (id.startsWith('!col_')) { const c = shapeOf(v, true); if (c) cols.push({ ...c, id }); }
    else if (id.startsWith('!noc_')) { const c = shapeOf(v, true); if (c) nocs.push({ ...c, id }); }
    else if (id.startsWith('!cdel_')) { const ob = id.slice(6); if (v && v.d) dels.add(ob); }
    else if (id.startsWith('!cmod_')) { const c = shapeOf(v, false); if (c) mods.set(id.slice(6), c); } }
  for (const ob of dels) { const o = ids.get(ob); if (o) { o.sup = true; sup.push(o); } }
  for (const [ob, c] of mods) { if (dels.has(ob) || COLI.retiredStairBoxId(ob) || [...RETIRED_ROCK_OBS].some(k => ob === k || ob.startsWith(k + '_'))) continue; const o = ids.get(ob); if (o?.retiredCurb || o?.retiredSkullRear || o?.retiredRouteStair || o?.retiredRouteProp || (o?.trunk && o.off)) continue; if (o) { o.sup = true; sup.push(o); } cols.push({ ...c, id: '!cmod_' + ob, ob }); }
  Object.assign(ADMIN_COL, { cols, nocs, mods, dels, sup, ver: ADMIN_COL.ver + 1 }); return ADMIN_COL; }
/** built-ins (with their ids + current shapes) within r m of (x, z), for the owner's 👁 SHOW COLLISIONS */
export function obstaclesNear(x, z, r = 140) { const ids = obstacleIds(), out = [];
  for (const [id, o] of ids) { if (o.retiredCurb || o.retiredSkullRear || o.retiredRouteStair || o.retiredRouteProp) continue; const d = Math.hypot(o.x - x, o.z - z); if (d > r + (o.r || Math.hypot(o.hx || 0, o.hz || 0))) continue; out.push({ id, o, off: !!o.off, del: ADMIN_COL.dels.has(id), mod: ADMIN_COL.mods.has(id), shape: obstacleShape(o) }); }
  return out; }

// ---------- buildings + props (look.js material ids: 2 wood, 3 rock, 4 roof, 5 bark, 6 leaf, 7 plaster, 8 dirt, 10 cobble, 11 stone, 12 rope/cloth) ----------
const { skullRelief, caveStone, caveEnvelope, cavePigment, caveFloorPigment } = CAVE_ART;
const STONE = 0xb9b2a6, STONE_D = 0x8a837a, WOOD = 0xa86a3a, WOOD_D = 0x6b4527, WOOD_L = 0xd9a36b, IRON = 0x2b2f36, GOLD = 0xffc93c, RED = 0xd8322f, CREAM = 0xfff1d2;
const PLASTER = [0xfbf1dc, 0xf3d6a4, 0xeab48e, 0xc6e2e6, 0xf4c9c4, 0xdbe9bd, 0xf7e7a8], SHUTTER = [0x2a6df4, 0x1f8a5a, 0xc0392b, 0x2b8fa3, 0x8a5a2b, 0x6a4fb3], ROOFS = [0xc8552e, 0xb8472a, 0xd2693a, 0xa94428];
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const W = (k, g, c, mid, m, o = true) => k.add(g, c, { m, mat: mid, outline: o });
function lampFlame(list, x, y, z) { list.push({ x, y, z }); }
// colonial timber + plaster house (front = local +z): stone plinth, plaster storeys with timber framing, framed windows with
// open shutters + sills + flower boxes, a plank door in a stone surround, balconies with balusters + brackets, tile roof with
// eaves + ridge, gable ends, chimney, door lantern; optional hanging sign (atlas, faces the street)
function colonial(k, F, x, y, z, yaw, w, d, fl, v, low, sign = null, A = null) {
  if (KP) { const sq = w >= 15, vi = sq ? -1 : pickHouse(w, fl, v), vw = sq ? 16 : HOUSE_VARIANTS[vi][0];
    kp(k, sq ? 'squadhall' : 'house' + vi, M(x, y, z, yaw, 0, 0, [w / vw, 1, sq ? 1 : d / 9]));
    if (sign && A && A[sign] && !sq) k.at(M(x, y, z, yaw), () => { W(k, box(0.1, 0.1, 1.4), IRON, 0, M(-w * 0.3, 3.9, d / 2 + 0.7), false); W(k, box(2.9, 1.15, 0.12), WOOD_D, 2, M(-w * 0.3, 3.3, d / 2 + 1.25), false);
      atlasQuad(k, 2.7, 0.95, A[sign], M(-w * 0.3, 3.3, d / 2 + 1.32)); atlasQuad(k, 2.7, 0.95, A[sign], M(-w * 0.3, 3.3, d / 2 + 1.18, Math.PI)); });
    return; }
  k.at(M(x, y, z, yaw), () => {
    const fh = 3.4, wall = PLASTER[v % PLASTER.length], sh = SHUTTER[v % SHUTTER.length], stoneGround = v % 3 === 0;
    W(k, box(w + 0.5, 1.0, d + 0.5), STONE_D, 11, M(0, 0.1, 0));
    for (let f = 0; f < fl; f++) {
      const yy = 0.6 + f * fh, ww = w + (f ? 0.5 : 0), dd = d + (f ? 0.3 : 0);
      W(k, box(ww, fh, dd), f === 0 && stoneGround ? STONE : wall, f === 0 && stoneGround ? 11 : 7, M(0, yy + fh / 2, 0));
      W(k, box(ww + 0.14, 0.32, dd + 0.14), WOOD_D, 2, M(0, yy + fh - 0.12, 0), false);
      if (f > 0) { for (const sx of [-1, 1]) W(k, box(0.3, fh, 0.3), WOOD_D, 2, M(sx * (ww / 2 - 0.05), yy + fh / 2, dd / 2 + 0.02), false);
        if (!low) for (const sx of [-1, 1]) { W(k, box(0.22, fh * 1.1, 0.12), WOOD_D, 2, M(sx * (ww / 2 + 0.07), yy + fh / 2, 0, Math.PI / 2, sx * 0.6, 0), false); } }
      const nw = Math.max(1, Math.floor(w / 3.0));
      for (let i = 0; i < nw; i++) { const wx = (i - (nw - 1) / 2) * (w / nw), fz = dd / 2;
        if (f === 0 && i === Math.floor(nw / 2)) { // door
          W(k, box(1.9, 3.0, 0.3), STONE_D, 11, M(wx, yy + 1.5, fz + 0.06), false); W(k, box(1.4, 2.5, 0.16), 0x6e4325, 2, M(wx, yy + 1.25, fz + 0.16), false);
          W(k, box(0.12, 0.12, 0.12), GOLD, 0, M(wx + 0.45, yy + 1.2, fz + 0.27), false); W(k, box(2.0, 0.25, 0.9), STONE_D, 11, M(wx, 0.62, fz + 0.45), false);
          W(k, box(0.1, 0.5, 0.3), IRON, 0, M(wx + 1.25, yy + 2.6, fz + 0.3), false); k.add(new THREE.SphereGeometry(0.2, 6, 4), 0xffd36b, { bucket: 'glow', m: M(wx + 1.25, yy + 2.4, fz + 0.45), outline: false }); continue; }
        const lit = hash(i + f * 7, v) > 0.45;
        W(k, box(1.3, 1.7, 0.18), WOOD_D, 2, M(wx, yy + 1.9, fz + 0.04), false);
        k.add(box(1.0, 1.4, 0.1), lit ? 0xffcf6b : 0x2b3d4a, lit ? { bucket: 'glow', m: M(wx, yy + 1.9, fz + 0.1), outline: false } : { m: M(wx, yy + 1.9, fz + 0.1), outline: false, mat: 0 });
        W(k, box(0.08, 1.4, 0.06), WOOD_D, 2, M(wx, yy + 1.9, fz + 0.16), false); W(k, box(1.0, 0.08, 0.06), WOOD_D, 2, M(wx, yy + 1.95, fz + 0.16), false);
        W(k, box(1.6, 0.14, 0.4), STONE_D, 11, M(wx, yy + 1.0, fz + 0.2), false);
        if (!low || i % 2 === 0) for (const s of [-1, 1]) W(k, box(0.62, 1.6, 0.07), sh, 2, M(wx + s * 0.98, yy + 1.9, fz + 0.32, s * 0.5), false);
        if (!low && f > 0 && hash(i, f + v) > 0.5) { W(k, box(1.3, 0.3, 0.35), WOOD, 2, M(wx, yy + 0.85, fz + 0.4), false);
          for (let p = 0; p < 4; p++) k.add(new THREE.IcosahedronGeometry(0.17, 0), [0xff4f6d, 0xffd43b, 0xffffff, 0xb36bff][(p + i + v) % 4], { m: M(wx - 0.45 + p * 0.3, yy + 1.08, fz + 0.4), outline: false, mat: 0 }); }
      }
      if (f > 0) { // balcony
        W(k, box(ww - 0.6, 0.2, 1.3), WOOD, 2, M(0, yy + 0.1, dd / 2 + 0.65));
        W(k, box(ww - 0.6, 0.12, 0.12), WOOD_D, 2, M(0, yy + 1.15, dd / 2 + 1.25), false);
        const step = low ? 1.1 : 0.42; for (let b = -(ww - 0.6) / 2; b <= (ww - 0.6) / 2 + 0.01; b += step) W(k, cyl(0.045, 0.05, 1.0, 5), WOOD_L, 2, M(b, yy + 0.65, dd / 2 + 1.25), false);
        for (const sx of [-1, 0, 1]) W(k, box(0.18, 0.9, 0.18), WOOD_D, 2, M(sx * (ww / 2 - 0.6), yy - 0.3, dd / 2 + 0.55, 0, 0.75), false);
      }
    }
    const top = 0.6 + fl * fh, pitch = 0.6, half = d / 2 + 0.9, slab = half / Math.cos(pitch), rise = Math.tan(pitch) * half;
    for (const s of [-1, 1]) W(k, box(w + 1.4, 0.28, slab), ROOFS[v % 4], 4, M(0, top + rise / 2, s * half / 2, 0, s * pitch));
    W(k, cyl(0.26, 0.26, w + 1.5, 6), ROOFS[(v + 1) % 4], 4, M(0, top + rise + 0.05, 0, 0, 0, Math.PI / 2), false);
    const gable = new THREE.BufferGeometry(); gable.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -d / 2 - 0.1, 0, 0, d / 2 + 0.1, 0, rise - 0.2, 0], 3)); gable.computeVertexNormals();
    for (const sx of [-1, 1]) { const g = gable.clone(); if (sx < 0) g.scale(-1, 1, 1); W(k, g, wall, 7, M(sx * (w / 2 + 0.25), top, 0, sx > 0 ? 0 : Math.PI, 0, 0, 1), false); }
    W(k, box(0.9, 2.4, 0.9), STONE, 11, M(w * 0.3, top + rise * 0.6 + 1.0, -d * 0.18)); W(k, box(1.15, 0.25, 1.15), STONE_D, 11, M(w * 0.3, top + rise * 0.6 + 2.25, -d * 0.18), false);
    if (sign && A && A[sign]) { W(k, box(0.1, 0.1, 1.4), IRON, 0, M(-w * 0.3, 3.9, d / 2 + 0.7), false); W(k, box(2.9, 1.15, 0.12), WOOD_D, 2, M(-w * 0.3, 3.3, d / 2 + 1.25), false);
      atlasQuad(k, 2.7, 0.95, A[sign], M(-w * 0.3, 3.3, d / 2 + 1.32)); atlasQuad(k, 2.7, 0.95, A[sign], M(-w * 0.3, 3.3, d / 2 + 1.18, Math.PI)); } // hanging sign: one face per side, both read right
  });
}
function atlasQuad(kit, w, h, r, m) { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, r.u0 + uv.getX(i) * (r.u1 - r.u0), r.v0 + uv.getY(i) * (r.v1 - r.v0)); kit.add(g, 0, { bucket: 'atlas', m, outline: false }); }
// [kit] when the Blender town kit is loaded (KP set by createFoot), props / houses become kit placements (one merged mesh)
let KP = null, KPG = 'street'; const kp = (k, name, m) => (KP[KPG] = KP[KPG] || []).push([name, k.stack[k.stack.length - 1].clone().multiply(m)]);
// [nature] Blender nature kit placements (static hero pieces: Skull Peak, spires, boulders), merged per group like the town kit
let NK = null, NP = null; const np = (name, m, lod = 0) => (NP[KPG] = NP[KPG] || []).push([name, lod, m]);
const NM = (x, y, z, ry = 0, s = 1, sy = s) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, sy, s));
function barrel(k, m) { if (KP) return kp(k, 'barrel', m); k.at(m, () => { W(k, cyl(0.62, 0.55, 1.5, 12), WOOD_L, 2, M(0, 0.75, 0)); for (const y of [0.3, 1.2]) W(k, cyl(0.66, 0.66, 0.1, 12), IRON, 0, M(0, y, 0), false); }); }
function crate(k, m, s = 1.3) { if (KP) return kp(k, 'crate', m.clone().multiply(new THREE.Matrix4().makeScale(s / 1.2, s / 1.2, s / 1.2))); k.at(m, () => { W(k, box(s, s, s), WOOD_L, 2, M(0, s / 2, 0)); for (const y of [0.12, s - 0.12]) W(k, box(s + 0.06, 0.18, s + 0.06), WOOD_D, 2, M(0, y, 0), false); W(k, box(s + 0.04, s * 1.25, 0.14), WOOD_D, 2, M(0, s / 2, 0, 0, 0, 0.78), false); }); }
function sacks(k, m) { if (KP) return kp(k, 'sacks', m); k.at(m, () => { for (let i = 0; i < 3; i++) W(k, jitter(new THREE.SphereGeometry(0.5, 8, 6), 0.1, i).scale(1, 0.75, 0.8), 0xd9c39a, 12, M(i * 0.7 - 0.7, 0.36 + (i === 1 ? 0.5 : 0), i === 1 ? 0 : 0.2)); }); }
export const KERB_STATS = {}; // legacy inspection shape; decorative trail kerbs are not built
function torchPost(k, F, x, y, z) { if (KP) { kp(k, 'torch', M(x, y, z)); F.push({ x, y: y + 2.75, z }); return; } W(k, cyl(0.1, 0.14, 2.6, 6), WOOD_D, 2, M(x, y + 1.3, z)); W(k, cyl(0.3, 0.18, 0.4, 8), IRON, 0, M(x, y + 2.7, z), false); F.push({ x, y: y + 2.75, z }); }
// Only freestanding posts whose support is actual terrain use this variant.
// Keep the original calls, order, tags, placement objects and flame indices.
function terrainTorch(k,F,x,y,z,terrainTorches,scope='inland'){
  const first=k.pieces.length,flame=F.length;
  torchPost(k,F,x,y,z);
  if(terrainTorches)terrainTorches.push({x,y,z,authoredY:y,scope,flame,
    placement:KP?KP[KPG].at(-1):null,
    pieces:[...new Set(k.pieces.slice(first).map(p=>p.key))]});
}
function cannon(k, m) { k.at(m, () => { W(k, box(1.2, 0.6, 1.8), WOOD_D, 2, M(0, 0.5, 0)); W(k, cyl(0.3, 0.42, 2.6, 10), IRON, 0, M(0, 1.05, 0.5, 0, Math.PI / 2 - 0.12));
  for (const s of [-1, 1]) for (const zz of [-0.6, 0.6]) W(k, cyl(0.3, 0.3, 0.15, 8), WOOD, 2, M(s * 0.65, 0.3, zz, 0, 0, Math.PI / 2), false); }); }
function stall(k, x, y, z, yaw, c) { k.at(M(x, y, z, yaw), () => { W(k, box(3.2, 1.0, 1.4), WOOD, 2, M(0, 0.5, 0)); for (const sx of [-1.5, 1.5]) for (const sz of [-0.6, 0.6]) W(k, cyl(0.07, 0.07, 2.6, 5), WOOD_D, 2, M(sx, 1.3, sz), false);
  W(k, box(3.6, 0.08, 2.0), c, 12, M(0, 2.6, 0.2, 0, 0.18)); for (let i = 0; i < 5; i++) k.add(new THREE.SphereGeometry(0.18, 6, 4), [0xff7a1a, 0xffd43b, 0x8fd352, 0xd8322f][i % 4], { m: M(-1.2 + i * 0.6, 1.15, 0.1), outline: false, mat: 0 }); }); }

// town-side: main street (world coords via the town frame), Squad Hall, gate, square with a well, fort battery
const tw = (lx, lz) => townToWorld(lx, lz), twy = (lyaw) => lyaw + TOWN.yaw;
// [v103] plaza (town-local): live leaderboard frame size, the two shops, the token billboards. js/dock/layout.js puts the interact
// points on them, js/dock/plaza.js lays the live leaderboard screens on PLAZA_BOARD.
// West wall of the 22 × 12 m Ship Shop: use 10.70 m of its 11.04 m
// solid side, staying inside the end pilasters and below the eaves.
export const PLAZA_BOARD = { w:10.62,h:6.38,y:4.24,face:.18 };
export const PLAZA_SHOPS = [{ id: 'shop_clothes', vendor: 'clothes', lx: -50, lz: -32, sign: 'clothesShop', wall: 0xc9a27a, roof: 0xd8322f, label: 'CLOTHES SHOP · PIRATE GEAR' },
  { id: 'shop_ships', vendor: 'ships', lx: -22, lz: -32, sign: 'shipShop', wall: 0x9db7c9, roof: 0x2a6df4, label: 'SHIP SKINS' }]; // [Timothy] skins + upgrades are separate shops (upgrades: the plaza v2 UPGRADE SHOP)
export const PLAZA_TOKENS_TITLE = { SUNK: '$SUNK', AHOY: '$AHOY', PUMP: '$PUMP', HQ: '$HQ', RETARDIO: '$RETARDIO' }; // [v108] billboard titles (config ISLAND_TOKENS)
export const PLAZA_TOKENS = [{ sym: 'SUNK', lx: -42, lz: -36 }, { sym: 'AHOY', lx: -36, lz: -36 }, { sym: 'PUMP', lx: -30, lz: -36 },
  { sym: 'HQ', lx: 45, lz: -36 }, { sym: 'RETARDIO', lx: 51, lz: -36 }];   // [v144] the other side of the plaza (the first three mirrored across the leaderboards)
// [Timothy] ?plaza=2: the shops + billboards the plaza actually shows (js/dock/layout.js uses these too)
export const PLAZA_SHOPS_ON = PV2 ? PV.STOREFRONTS : PLAZA_SHOPS, PLAZA_TOKENS_ON = (PV2 ? PV.remapTokens(PLAZA_TOKENS) : PLAZA_TOKENS).filter(t => !CO.hallTokenHidden(t.sym) && !(PV2 && PV.plazaBoardOff?.(t.sym))); // [v240] $HQ / $RETARDIO hidden (&hallboards=1)
export let PLAZA_V2_SIGNS = null; export const PV_DOCK = PV.DOCK; export { PV };
export const INTERACT = []; // { id, x, z, r, label }
// [v337] BANKSY t1790u: the SAME dock-plaza gravel (color 0xc9bfae, aMat 10 -> look.js libTri(4)) runs continuously up Main Street
// from the Dock Plaza seam (lz = SLAB.lz0 = -54, y = STREET_Y = 2.73) to the Fountain plaza mouth (STREET.z1 / GATE, y ≈ 20.1).
// Terrain-conforming strip (Htri crest-safe, ~4 cm proud of the 4 m facets) + a path deck so feet stand ON the gravel, never into shop interiors.
// Meet the first tread exactly, including in the legacy plaza layouts.
const STREET_GRAVEL = { col: 0xc9bfae, mat: 10, lift: 0.04, step: 1.25, half: STREET.half + 0.9,
  end: RB_ON ? worldToTown(COURT_ENTRY.x,-84)[1] : STREET.z1+1.5, fountainY: RB_ON ? COURT_ENTRY.y : 20.1 };
export function streetGravelY(lx, lz) {
  const [x, z] = townToWorld(lx, lz), Gv = STREET_GRAVEL;
  // Fixtures just uphill of the final street vertex sit on the treads.
  if (RB_ON && lz<Gv.end && RBB_ON) {
    const {run,steps,rise,y}=COURT_ENTRY;
    return y+rise*Math.min(steps,Math.round((Gv.end-lz)*steps/run))/steps;
  }
  let y = Math.max(H(x, z), Htri(x, z)) + Gv.lift;
  if (lz > -58) {
    y = Math.max(Htri(x,z)+.012, y + ((PV.STREET_Y || 2.73) - y) * sm(-58, -54, lz));
    // The urban terrain refines its shoulder to 2 m. Give that short
    // transition clearance without lifting the last seam at the plaza.
    y += .025*sm(-58,-57,lz)*(1-sm(-57,-54,lz));
  }
  if (lz < Gv.end + 4) y += (Gv.fountainY - y) * (1 - sm(Gv.end, Gv.end + 4, lz));
  // The old casino floor cut lowers the four-metre terrain cells at the
  // right wall. Carry the real street's walking surface across that verge
  // instead of following the resulting 1.4 m dip at the uphill corner.
  // Keep the uphill grade, the existing casino floor/collision and saved
  // terrain deltas. The same profile builds the drawn gravel and walk deck.
  if (PV.CLUB_ON && lx > 6 && lz > -90 && lz < -68) {
    const [cx,cz]=townToWorld(STREET.x,lz);
    const level=Math.max(H(cx,cz),Htri(cx,cz))+Gv.lift;
    const weight=sm(6,10,lx)*sm(-90,-86,lz)*(1-sm(-74,-68,lz));
    y+=Math.max(0,level-y)*weight;
  }
  // Shared crossfall at Rum Row and the coliseum arcade.
  if (lx < 3 && lz < -108 && lz > -122) y = 3 + (-lz - 50) * .11 + Gv.lift;
  const gate = COLI.COLISEUM_ON && COLI.MAIN_GATE;
  if (gate && lx > 11 && Math.abs(lz - gate.lz) <= gate.w / 2 + 1e-5) {
    y += (COLI.mainY(gate.lx, lz) + .061 - y) * sm(11, gate.lx, lx);
  }
  return y;
}
function buildStreetGravel(k) {
  try {
    const S = STREET, Gv = STREET_GRAVEL, hw = Gv.half, start = -54, run = start - Gv.end;
    // Exact stations at the gate jambs. The 10 cm return fills the former
    // cutout between the last paving course and the gallery threshold.
    const gate = COLI.COLISEUM_ON && COLI.MAIN_GATE;
    const extra = gate ? Math.max(0, gate.lx - S.x - hw) : 0;
    const lo = gate ? start - gate.lz - gate.w / 2 : run;
    const hi = gate ? start - gate.lz + gate.w / 2 : run;
    // At the casino the street crosses a steep change in the terrain.
    // Put paving vertices on the terrain grid and follow Htri's diagonal.
    // Otherwise thin wedges of ground poke through between samples.
    const [west,south]=townToWorld(S.x-hw,start);
    function cuts(origin,grid,size,extraCuts=[]){
      const ends=new Set([size,...extraCuts]);
      for(let i=Math.floor((origin-grid)/G)+1;grid+i*G<origin+size-1e-6;i++){
        const u=grid+i*G-origin;
        if(u>1e-6)ends.add(u);
      }
      const out=[0];
      for(const end of [...ends].sort((a,b)=>a-b)){
        const a=out[out.length-1], n=Math.ceil((end-a)/Gv.step);
        for(let j=1;j<=n;j++)out.push(a+(end-a)*j/n);
      }
      return out;
    }
    const stations=cuts(west,X0,run,[lo,hi]),cols=cuts(south,Z0,2*hw);
    const nx=cols.length-1,stride=cols.length+(extra>0);
    if(extra)cols.push(2*hw+extra);
    const pos = [], index = [];
    for (let j = 0; j < stations.length; ++j) {
      const s = stations[j], lz = start - s;
      for (let i = 0; i < stride; ++i) {
        const lx = S.x - hw + cols[i], [x,z] = townToWorld(lx, lz);
        pos.push(x, streetGravelY(lx, lz), z);
        if (j && i && (i <= nx || (stations[j-1] >= lo && s <= hi))) {
          const d = j * stride + i, a = d - stride - 1;
          index.push(a, a+1, d-1, d-1, a+1, d);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index); g.computeVertexNormals();
    const heights = Float32Array.from(pos.filter((_, i) => i % 3 === 1));
    W(k, g.toNonIndexed(), Gv.col, Gv.mat, null, false);

    // A straight path needs two endpoints. Interpolate the actual triangles
    // across the full width, including the last short cell and cross slopes.
    function yAtO(s, offset = 0) {
      const u = hw - offset;
      if (u < -1e-6 || (u > 2 * hw + 1e-6 && (!extra || s < lo || s > hi))) return null;
      let j = 0, b = stations.length - 1;
      while (b - j > 1) {
        const m = (b + j) >> 1;
        if (stations[m] <= s) j = m; else b = m;
      }
      let i=0, end=cols.length-1;
      while(end-i>1){
        const mid=(i+end)>>1;
        if(cols[mid]<=u)i=mid;else end=mid;
      }
      const tx=(u-cols[i])/(cols[i+1]-cols[i]),tz=(s-stations[j])/(stations[b]-stations[j]);
      const a=j*stride+i,A=heights[a],B=heights[a+1],C=heights[a+stride],D=heights[a+stride+1];
      return tx+tz<=1 ? A+tx*(B-A)+tz*(C-A) : D+(1-tx)*(C-D)+(1-tz)*(B-D);
    }
    const path = [townToWorld(S.x, start), townToWorld(S.x, Gv.end)], [[x0,z0],[x1,z1]] = path;
    addDeck({ id: 'street_gravel', path, ps: [0,run], hw: hw + extra + 1e-6, yAt: yAtO, yAtO,
      bb: [x0 - 1e-6, x1 + 1e-6, z0 - hw - 1e-6, z1 + hw + extra + 1e-6] });
    return { verts: index.length, decks: 1 };
  } catch (e) { console.warn('[v337] street gravel failed', e); return { verts: 0, decks: 0, err: String(e && e.message || e) }; }
}
export function buildStreet(A, low, F) {
  const k = new Kit(), S = STREET; k.ao = (x, y, z) => 0.58 + 0.42 * sm(0, 2.6, y - H(x, z)); KPG = 'street';
  // gravel mesh is built as its own kit group in createFoot (foot_street_gravel) so it cannot be dropped by street kit merge
  const lots = []; for (let z = S.z0 - 10, n = 0; z > S.z1 + 8; n++) { const w = 7 + hash(n, 3) * 4; lots.push([z - w / 2, w, n]); z -= w + 1.6; }
  const SIGNS = { '-1:1': 'tavern', '1:3': 'shop', '-1:4': 'bounties' };
  for (const side of [-1, 1]) for (const [z, w, n] of lots) {
    if (side === 1 && n === 0) continue;                      // Squad Hall plot
    if (n === 4 && side === 1) continue;                      // the square (well)
    const fl = 2 + (hash(n, side) > 0.55 ? 1 : 0), d = 8 + hash(side, n) * 2, lx = S.x + side * (S.half + 1 + d / 2), [x, wz] = tw(lx, z), yaw = twy(side === -1 ? Math.PI / 2 : -Math.PI / 2);
    if (PV.hillLot && PV.hillLot({ side, n, z, w, d, lx, x, wz, yaw, y: H(x, wz), addBox, addCirc, LOTS_MAP })) continue; // [Timothy] Blender hill street building + its own colliders (js/island/hillStreet.js), else the colonial house
    colonial(k, F, x, H(x, wz), wz, yaw, w, d, fl, n * 2 + (side > 0 ? 1 : 0), low, SIGNS[side + ':' + n] || null, A);
    { const nm = { '1:3': 'SHOP (R3)', '-1:1': 'Tavern (L1)', '-1:4': 'Bounties (L4)' }[side + ':' + n]; LOTS_MAP.push({ lx, z, w, d, side, label: nm || null, col: nm ? '#fbbf24' : 'rgba(240,220,190,0.9)', tc: nm ? '#fde68a' : '#fff', ...({ '1:3': { ldx: 20, ldy: 75 }, '-1:1': { ldx: -10, ldy: -70 }, '-1:4': { ldx: 10, ldy: -70 } }[side + ':' + n] || {}) });
      if (side === 1 && n === 3) { const [sx, sz] = tw(S.x + S.half + 1 - 1.6, z); SHOP_SPOTS.shop = { id: 'shop', x: +sx.toFixed(2), z: +sz.toFixed(2), r: 2.4, label: 'E · SHOP' }; } }
    addBox(x, wz, w + 0.6, d + 0.6, yaw);
  }
  if (!(COASTM && PV.clubPlaced?.())) { // SQUAD HALL: [Timothy v312] the Blender guildhall (js/island/hillStreet.js bigShop: 24 x 14.5 m, walk-in war room, own colliders), else the old town-kit hall
    // With the casino asset unavailable the colonial fallback is 16 m
    // across, with 30 cm of collision padding. Keep it out of the shop.
    const [z]=lots[0], SQH=PV.squadHall?.();
    const shop=GUILD_SITES.find(q=>q.id==='musket_shop' && activeGuild(q));
    const fallbackZ=shop && PV.CLUB_ON ? Math.max(z-3,shop.lz+shop.w/2+8.3) : z-3;
    const lx=SQH ? SQH.lx : S.x+S.half+8, zc=SQH ? SQH.lz : fallbackZ;
    const [x,wz]=tw(lx,zc), yaw=twy(-Math.PI/2), y=H(x,wz);
    const BS = PV.bigShop && PV.bigShop({ x, y, wz, yaw, lx, z: zc, addBox, addCirc });
    if (!BS) colonial(k, F, x, y, wz, yaw, 16, 14, 3, 3, low, 'squad', A), addBox(x, wz, 16.6, 14.6, yaw);
    if (!BS) k.at(M(x, y, wz, yaw), () => { for (const sx of [-5.5, 5.5]) { if (!KP) W(k, box(1.8, 0.12, 4.6), RED, 12, M(sx, 7.5, 7.4, 0, Math.PI / 2), false); if (A.ppflag) atlasQuad(k, 1.7, 1.2, A.ppflag, M(sx, 7.9, KP ? 8.18 : 7.48)); }
      if (KP) atlasQuad(k, 6.6, 1.3, A.squad, M(0, 9.3, 7.5)); // on the Blender hall's facade sign board (2nd floor, reads from the street)
      else { W(k, box(4.2, 0.9, 0.3), WOOD_D, 2, M(0, 4.4, 7.4), false); atlasQuad(k, 4.0, 0.8, A.squad, M(0, 4.4, 7.56)); } });
    // the war table, banners, crew roster board, chandeliers, wing furniture + their colliders are baked into the Blender hall (hill_street_blender.py squad_hall)
    LOTS_MAP.push({ lx, z: zc, w: BS ? SQH.w : 16, d: BS ? SQH.d : 14, side: 1, label: 'SQUAD HALL (R0)', col: '#a855f7', tc: '#e9d5ff', ldx: -30, ldy: 70 });
    const [dx, dz] = BS ? tw(SQH.interact.lx, SQH.interact.lz) : tw(lx - 7 + 3.5, zc); INTERACT.push({ id: 'squadhall', x: dx, z: dz, r: BS ? SQH.interact.r : 3.2, label: 'E · SQUAD HALL' }); // inside the hall, on the runner in front of the war table
  }
  if (COASTM && PV.casinoSite) PV.casinoSite({ addBox, addCirc, addDeck, INTERACT, LOTS_MAP }); // [Timothy] THE GOLDEN DOUBLOON CASINO (#47): walls + tables colliders, floor deck, 4 E points (js/island/casino.js)
  if (!COLI.COLISEUM_ON) { // old square restored ONLY by &coliseum=0 (well + stalls + colliders)
    const [z, w] = lots[4], lx = S.x + S.half + 7, [x, wz] = tw(lx, z), y = H(x, wz);
    W(k, cyl(1.6, 1.7, 1.0, 14), STONE, 11, M(x, y + 0.5, wz)); W(k, cyl(1.25, 1.25, 0.2, 14), 0x2b5d6a, 0, M(x, y + 0.92, wz), false);
    for (const s of [-1, 1]) W(k, box(0.2, 2.6, 0.2), WOOD_D, 2, M(x + s * 1.3, y + 1.8, wz), false); W(k, box(3.0, 0.2, 0.25), WOOD_D, 2, M(x, y + 3.1, wz), false);
    W(k, new THREE.ConeGeometry(2.1, 1.0, 4), ROOFS[0], 4, M(x, y + 3.7, wz, Math.PI / 4));
    addCirc(x, wz, 1.8);
    LOTS_MAP.push({ lx, z, w, d: 12, side: 1, label: 'SQUARE + well, red/blue stalls (R4)', col: 'rgba(201,191,174,0.95)', tc: '#fff', ldx: 50, ldy: 40 });
    if (!COLI.COLISEUM_ON) {
      for (const [id, dz] of [['stall_red', 3.5], ['stall_blue', -3.5]]) { const [sx, sz] = tw(lx + 3.2, z + dz); SHOP_SPOTS[id] = { id, x: +sx.toFixed(2), z: +sz.toFixed(2), r: 2.6, label: 'E · ' + (id === 'stall_red' ? 'RED' : 'BLUE') + ' STALL' }; }
      stall(k, ...tw(lx + 3.2, z + 3.5).flatMap((v, i) => i ? [v] : [v, H(...tw(lx + 3.2, z + 3.5))]), twy(-Math.PI / 2), 0xd8322f); addCirc(...tw(lx + 3.2, z + 3.5), 1.8);
      stall(k, ...tw(lx + 3.2, z - 3.5).flatMap((v, i) => i ? [v] : [v, H(...tw(lx + 3.2, z - 3.5))]), twy(-Math.PI / 2), 0x2a6df4); addCirc(...tw(lx + 3.2, z - 3.5), 1.8);
    } // [Emerly] coli main entrance: stalls removed when COLISEUM_ON
  }
  // Modern Hill Street is a finished urban promenade. The older random cargo
  // scatter predates the authored guild facades and obstructs their sidewalks.
  // Keep public lamps and their original light/solid footprint; settle their
  // bases against the actual paved surface rather than the raw heightfield.
  const finishedStreet=COASTM&&PV2;
  const lampBase=(lx,lz)=>finishedStreet?streetGravelY(lx,lz)-.055:H(...tw(lx,lz));
  for (let z = S.z0 - 6; z > S.z1; z -= 16) for (const s of [-1, 1]) { if (clearGuildDoor(s,z) || (s === 1 && COLI.inMainAlley(S.x + S.half - 0.6,z,1))) continue; const lx=S.x+s*(S.half-.6),[x,wz]=tw(lx,z),y=lampBase(lx,z);
    if (KP) kp(k, 'lamp', M(x, y, wz)); else { W(k, cyl(0.09, 0.12, 3.6, 6), IRON, 0, M(x, y + 1.8, wz)); W(k, box(0.5, 0.6, 0.5), IRON, 0, M(x, y + 3.7, wz), false); k.add(new THREE.SphereGeometry(0.2, 6, 4), 0xffd36b, { bucket: 'glow', m: M(x, y + 3.65, wz), outline: false }); } F.push({ x, y: y + 3.95, z: wz, lamp: true, flameGain: s>0 ? .55 : .48 }); addCirc(x, wz, 0.3); }
  // Keep the original cargo dressing only in the optional legacy town. No
  // invisible blockers remain in the modern street: geometry and matching
  // collision circle are skipped together. Shop interiors and functional
  // stands, authored props, signs, doorways, and the main grade are untouched.
  // Retire every old High anchor on both quality profiles: a High-mode
  // saved collider edit must not resurrect otherwise absent Low-mode cargo.
  // Reserve the actual original numbered fallback Kit IDs without building
  // the pieces, so later saved selections (gate torches) keep their keys.
  const originalCargoCount=low?10:22;
  for (let i = 0; i < (finishedStreet?22:originalCargoCount); i++) { const s = i % 2 ? 1 : -1, z = S.z0 - 8 - i * 6.4, [x, wz] = tw(S.x + s * (S.half - 0.2), z), y = H(x, wz), ry = twy(hash(i, 4) * 6);
    if (clearGuildDoor(s,z)) continue;
    if (s === 1 && (COLI.inMainAlley(S.x + S.half - 0.2,z,1) || (PV.hallFront && PV.hallFront(z)))) continue; // [Timothy v312] + the Squad Hall portal kept clear
    if (s === -1 && z < -110 && z > -125) continue; // [rum-hill-join] the 3 kit 'sacks' (and their 0.8 m collider) that sat on the west kerb in the Rum Row mouth; leave the barrel further up the street
    if(finishedStreet){
      retireRockCirc(x,wz);
      if(!KP&&i<originalCargoCount) k.pn+=i%3===1?4:3; // crate 4 adds; barrel and sacks 3 each
      continue;
    }
    if (i % 3 === 0) barrel(k, M(x, y, wz, ry)); else if (i % 3 === 1) crate(k, M(x, y, wz, ry), 1.1); else sacks(k, M(x, y, wz, ry)); addCirc(x, wz, 0.8); }
  { const z = S.z1 + 4, y = H(...tw(S.x, z)); // town gate
    const torchZ=finishedStreet && RB_ON && RBB_ON ? STREET_GRAVEL.end-.75*COURT_ENTRY.run : z+2.5;
    for (const s of [-1, 1]) { const [x, wz] = tw(S.x + s * (S.half + 1.6), z); if (!GATE_ARCH_OFF) { W(k, box(3.2, 10, 3.2), STONE, 11, M(x, y + 5, wz, twy(0))); for (let c = 0; c < 4; c++) W(k, box(0.8, 0.9, 0.8), STONE, 11, M(x + (c % 2 - 0.5) * 2, y + 10.4, wz + (c > 1 ? 1 : -1) * 1.0, twy(0)), false); addBox(x, wz, 3.4, 3.4, twy(0)); } torchPost(k, F, ...tw(S.x + s * (S.half - 0.4), torchZ).flatMap((v, i) => i ? [lampBase(S.x + s * (S.half - 0.4), torchZ), v] : [v])); }
    const [gx, gz] = tw(S.x, z); if (!GATE_ARCH_OFF) W(k, box(S.half * 2 + 6, 2.2, 3.0), STONE_D, 11, M(gx, y + 9.0, gz, twy(0)));   // [rb-blender] no lintel: the street opens onto the fountain plaza
    if (!GATE_ARCH_OFF) k.at(M(gx, y + 9.8, gz, twy(0)), () => { if (A.ppflag) { W(k, cyl(0.08, 0.08, 4, 5), WOOD_D, 2, M(0, 2, 0), false); atlasQuad(k, 3.0, 2.0, A.ppflag, M(1.55, 3.0, 0.03)); atlasQuad(k, 3.0, 2.0, A.ppflag, M(1.55, 3.0, -0.03, Math.PI)); } }); }
  // fort battery (cannons round the keep) + crates on the land bridge shoulders
  if (!COASTM) for (let i = 0; i < 6; i++) { const a = -0.9 + i * 0.5, r = 12.5, lx = -41 + Math.sin(a + Math.PI * 1.5) * r, lz = -15 + Math.cos(a + Math.PI * 1.5) * r, [x, wz] = tw(lx, lz);
    cannon(k, M(x, groundY(lx, lz) - 0.1, wz, twy(Math.atan2(lx + 41, lz + 15)))); }
  return k;
}

// ---------- [coast] the harbor town built into the west coast (?coast=1, BLOCKOUT) ----------
// Reuses the Blender town kit (pier stem / T-head modules, crates, barrels, lamps, torches) + the street builders;
// the round Dock Town island (art.js buildIsland) is not built at all in this mode.
export const SHOP_SPOTS = {};                                     // Timothy's interact spots, world coords (filled by buildStreet)
export function buildCoast(A, low, F, decorHulls = true, fishMarketStream = false, terrainTorches = null) { // [Emerly] decorHulls = false: the game's live berths stay empty for docking
  KPG = 'coast';
  const k = new Kit(); k.ao = (x, y, z) => 0.6 + 0.4 * sm(0, 2.6, y - H(x, z));
  const T = (lx, lz) => CO.t2w(lx, lz), Y0 = CO.QUAY.y, PY = CO.BOARDWALK.y, yaw0 = CO.t2wYaw(0);
  const at = (lx, lz, ly, fn, y = null) => { const [x, z] = T(lx, lz); k.at(M(x, y === null ? H(x, z) : y, z, CO.t2wYaw(ly)), fn); };
  // The old coast has permanent deck collision; this branch only redraws the
  // beach segment. Noncoastal decks and the v2 harbor deck never enter it.
  const beachBuild = typeof location==='undefined'||!/[?&]boardwalkArt=0(?:&|$)/.test(location.search);
  const brOak=[0xa2937c,0x9b8b73,0xa99a82,0x938368,0xa38f75,0xad9b80];
  const brBeam=0x5f5140,brFace=0x786449,brDark=0x463d34;
  // Existing island material-array indices; fallback is the same stock wood.
  const brTimber=26,brPlanks=27,brPiling=28;
  const boardSurface=(w,d,y,alongX)=>{
    const A=alongX?w:d,B=alongX?d:w, n=Math.max(1,Math.ceil(A/(low?.83:.58)));
    const pos=[],hex=[];
    const put=(u,v,c)=>{pos.push(alongX?u:v,y,alongX?v:u);hex.push(c);};
    const quad=(u0,u1,v0,v1,c)=>{
      for(const [u,v] of (alongX?[[u0,v0],[u0,v1],[u1,v0],[u1,v0],[u0,v1],[u1,v1]]:[[u0,v0],[u1,v0],[u0,v1],[u1,v0],[u1,v1],[u0,v1]]))
        put(u,v,c);
    };
    for(let i=0;i<n;i++){
      const a=(i/n-.5)*A,b=((i+1)/n-.5)*A, e=i===0?0:.013, E=i===n-1?0:.013;
      const s=B>5?(hash(i,22)-.5)*B*.61:null;
      if(s===null||low)quad(a+e,b-E,-B/2,B/2,brOak[(i*7)%6]);
      else {
        quad(a+e,b-E,-B/2,s-.012,brOak[(i*7)%6]);
        quad(a+e,b-E,s+.012,B/2,brOak[(i*11+2)%6]);
      }
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();
    W(k,g,(_p,i)=>hex[i],brPlanks,M(),false);
  };
  // Jointed, salt-worn boards on visible timber sills; reuse the existing
  // planks shader and coast batch. The thin rims do not rise above the deck.
  const workingDeck=(w,d,y,alongX)=>{
    const A=alongX?w:d,B=alongX?d:w, rim=.21, n=Math.ceil(A/(low?.63:.46));
    const pos=[],hex=[],edge=0x887054,dark=0x80674d;
    const tint=[0x927558,0x95795b,0x967b5f,0x907659,0x8f7357,0x987c5f,0x927659];
    const quad=(a,b,c,e,color)=>{
      const order=alongX?[[a,c],[a,e],[b,c],[b,c],[a,e],[b,e]]:[[a,c],[b,c],[a,e],[b,c],[b,e],[a,e]];
      for(const [u,v] of order){pos.push(alongX?u:v,y,alongX?v:u);hex.push(color);}
    };
    // Break the face only at a real seam; a darker outer bind keeps the
    // edge readable against snow without painting a stripe across the path.
    const ea=-B/2+rim, eb=B/2-rim, a0=-A/2, a1=A/2;
    for(const s of [-1,1]){
      const c=s<0?-B/2:eb+.008,e=s<0?ea-.008:B/2;
      const m=Math.ceil(A/5.1);
      for(let j=0;j<m;j++)quad(a0+j*A/m+(j?.006:0),a0+(j+1)*A/m-(j<m-1?.006:0),c,e,j%3===0?dark:edge);
    }
    for(let i=0;i<n;i++){
      const a=a0+i*A/n+(i?.006:0),b=a0+(i+1)*A/n-(i<n-1?.006:0);
      const j=Math.floor(hash(i,37)*tint.length), c=tint[j];
      if(B>=7.8){
        const s=(hash(i,12)-.5)*(B-2)*.43;
        quad(a,b,ea,s-.008,c);quad(a,b,s+.008,eb,tint[(j+2+i%3)%tint.length]);
      }else quad(a,b,ea,eb,c);
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();
    W(k,g,(_p,i)=>hex[i],brPlanks,M(),false);
  };
  const dockPile=(llx,llz,px,pz,top,r,sides=6)=> {
    const bottom=Math.min(top-.35,H(...T(llx+px,llz+pz))-.32);
    W(k,cyl(r,r*1.21,top-bottom,sides),p=>p.y+(top+bottom)/2<.80?brDark:brBeam,brPiling,M(px,(top+bottom)/2,pz),false);
  };
  const deck = (lx, lz, w, d) => { const [x, z] = T(lx, lz); k.at(M(x, 0, z, yaw0), () => { // planks (kit modules) + stilts, local x = lx, z = lz
    if(beachBuild){
      if(!KP)k.pn++; // reserve the fallback slab's saved slot
      k.pn+=(Math.floor(w/5)+1)*2;
      k.detail('beach_deck_'+lx+'_'+lz,()=>{
        W(k,box(w,.27,d),brDark,2,M(0,PY+.007,0),false);
        workingDeck(w,d,PY+.15,true);
        for(const s of [-1,1]){
          W(k,box(w,.23,.15),brFace,brTimber,M(0,PY-.109,s*(d/2-.075)),false);
          W(k,box(.18,.27,d),brBeam,brTimber,M(s*(w/2-.09),PY-.137,0),false);
          W(k,box(w,.29,.27),brBeam,brTimber,M(0,PY-.267,s*(d/2-.43)),false);
        }
        const n=Math.floor(w/5);
        for(let i=0;i<=n;i++){
          const px=-w/2+.3+i*(w-.6)/Math.max(1,n);
          for(const s of [-1,1])dockPile(lx,lz,px,s*(d/2-.34),PY-.20,.27,low?6:8);
          if(!low||i%2===0)W(k,box(.29,.24,d-.16),brBeam,brTimber,M(px,PY-.326,0),false);
        }
      });
      return;
    }
    if (KP) { const nx = Math.max(1, Math.round(w / 6)), nz = Math.max(1, Math.round(d / 4)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) kp(k, 'pierHead', M(-w / 2 + (i + 0.5) * w / nx, PY, -d / 2 + (j + 0.5) * d / nz, 0, 0, 0, [w / nx / 6, 1, d / nz / 4])); }
    else W(k, box(w, 0.3, d), WOOD_L, 2, M(0, PY, 0));
    for (let i = 0; i <= Math.floor(w / 5); i++) for (const sz of [-d / 2 + 0.3, d / 2 - 0.3]) W(k, cyl(0.25, 0.3, 7, 6), WOOD_D, 2, M(-w / 2 + 0.3 + i * (w - 0.6) / Math.max(1, Math.floor(w / 5)), PY - 3.5, sz), false); }); };
  const stem = (lx, lz0, lz1, rails = true) => { const [x, z] = T(lx, lz0); k.at(M(x, 0, z, yaw0), () => { const L = lz1 - lz0, n = Math.ceil(L / 6);
    if(beachBuild){
      if(!KP)k.pn++;
      for(let zz=3;zz<L;zz+=6)k.pn+=2;
      k.detail('beach_stem_'+lx,()=>{
        // The boardwalk already covers the root out to lz=6. Do not
        // stack two coplanar faces there; keep all deck supports in place.
        const root=Math.max(0,Math.min(L,CO.BOARDWALK.lz1-lz0));
        const span=L-root, mid=(L+root)/2;
        k.at(M(0,0,mid),()=>{
          W(k,box(5,.27,span),brDark,2,M(0,PY+.007,0),false);
          workingDeck(5,span,PY+.15,false);
        });
        for(const s of [-1,1]){
          W(k,box(.16,.25,span),brFace,brTimber,M(s*2.42,PY-.109,mid),false);
          W(k,box(.29,.27,L),brBeam,brTimber,M(s*2.28,PY-.264,L/2),false);
        }
        W(k,box(5,.29,.19),brFace,brTimber,M(0,PY-.13,L-.095),false);
        for(let zz=3;zz<L;zz+=6){
          W(k,box(5.22,.27,.34),brBeam,brTimber,M(0,PY-.328,zz),false);
          for(const s of [-1,1])dockPile(lx,lz0,s*2.51,zz,PY-.20,.29,low?6:8);
        }
      });
    } else {
      if (KP) for (let i = 0; i < n; i++) kp(k, 'pierStem', M(0, PY, (i + 0.5) * L / n, 0, 0, 0, [1, 1, L / n / 6])); else W(k, box(5, 0.3, L), WOOD_L, 2, M(0, PY, L / 2));
      for (let zz = 3; zz < L; zz += 6) for (const sx of [-2.6, 2.6]) W(k, cyl(0.28, 0.32, 8, 6), WOOD_D, 2, M(sx, PY - 4, zz), false);
    }
    if (!rails) { k.pn += 2 * (1 + Math.ceil(Math.max(0,L - 1) / 4)); return; } // keep Build Mode slots for two rails and their posts
    for (const sx of [-2.4, 2.4]) { W(k, box(0.12, 0.12, L - 1), 0xe7c08d, 12, M(sx, PY + 1.0, L / 2), false); for (let zz = 1; zz < L; zz += 4) W(k, cyl(0.08, 0.1, 1.1, 5), WOOD_D, 2, M(sx, PY + 0.55, zz), false); } }); };
  const hull = (lx, lz, len, c, sails = true) => at(lx, lz, Math.PI / 2, () => { // toy ship blockout (decor at the berths)
    W(k, box(len * 0.22, 2.2, len * 0.78), c, 2, M(0, 0.6, -len * 0.05)); W(k, new THREE.ConeGeometry(len * 0.12, len * 0.24, 4), c, 2, M(0, 0.6, len * 0.43, Math.PI / 4, Math.PI / 2), false);
    W(k, box(len * 0.2, 0.2, len * 0.75), WOOD_L, 2, M(0, 1.75, -len * 0.05), false);
    if (sails) for (const [mz, mh] of [[len * 0.15, len * 0.75], [-len * 0.2, len * 0.6]]) { W(k, cyl(0.2, 0.25, mh, 6), WOOD_D, 2, M(0, mh / 2, mz), false); W(k, box(len * 0.34, mh * 0.42, 0.15), CREAM, 12, M(0, mh * 0.6, mz + 0.4), false); } }, 0);
  const shack = (lx, lz, ly, w, d, stilt, c) => at(lx, lz, ly, () => { // wooden shack (on stilts at the waterline)
    const [wx,wz]=T(lx,lz), angle=CO.t2wYaw(ly);
    const eave=stilt+3.10,run=d/2+(beachBuild ? .31 : 0);
    addBox(wx,wz,w,d,angle,{y0:stilt-.12,y1:eave});
    addBox(wx,wz,w+1.20,run*2,angle,roofBand(eave+(beachBuild ? .085 : .10)/Math.cos(.55),run,.55));
    // A packing case on the landward side puts the eave within arm's reach.
    // Keep the sea hut, boardwalk and canoe approaches clear.
    if(ly===0){
      const u=w*.23,v=-run-1.04,size=1.38;
      const x=wx+Math.cos(angle)*u+Math.sin(angle)*v;
      const z=wz-Math.sin(angle)*u+Math.cos(angle)*v,bed=H(x,z)-.025;
      k.detail('hut_case_'+lx,()=>crate(k,M(u,bed,v,.08),size));
      addBox(x,z,size,size,angle+.08,{walkTop:true,y0:bed,y1:bed+size});
    }
    if(beachBuild){
      k.pn+=9; // four old piles, deck, cabin walls, door and two roof slabs
      k.detail('beach_hut_'+lx,()=>{
        const b=stilt, half=w/2, nose=d/2, ac=Math.cos(ly),as=Math.sin(ly);
        const yAt=(x,z)=>H(...T(lx+ac*x+as*z,lz-as*x+ac*z));
        const dk=(g,p,m,mat=brTimber)=>W(k,g,p,mat,m,false);
        const trim=0x574a38, eave=0x806b4e, teal=0x385554;
        const index=(Math.floor(-lx/25)+3)%4, wall=lx<-268?0xa95a42:ly!==0?0x397379:lx<-219?0xb08b49:0x39817e,
          skirt=lx<-268?0x884535:ly!==0?0x315c60:lx<-219?0x855d34:0x2d6060,
          roof=lx<-268?0x4d625e:ly!==0?0x79503d:lx<-219?0x365357:0x8c5747;
        const roofTint=roof;
        const pitch=.55,top=b+3.10,rise=Math.tan(pitch)*(nose+.31),cabin0=b+.10;
        const hx=half-.3,hz=nose-.3;
        for(const s of [-1,1])for(const t of [-1,1]){
          const x=s*hx,z=t*hz,bed=Math.min(b-.41,yAt(x,z)-.25),len=b-bed;
          dk(cyl(.19,.24,len,6),p=>p.y+(b+bed)/2<.80?brDark:brBeam,M(x,(b+bed)/2,z),brPiling);
          dk(box(.42,.18,.43),eave,M(x,b-.15,z));
        }
        for(const s of [-1,1]){
          dk(box(w+.8,.24,.19),trim,M(0,b-.20,s*hz));
          dk(box(.19,.24,d+.82),trim,M(s*hx,b-.23,0));
          // Thin load braces high under each porch; none intrude on the apron.
          if(!low||s<0)for(const t of [-1,1]){
            const base=Math.min(.71,Math.max(.28,b-.2-yAt(s*hx,t*hz)));
            dk(box(.13,.99,.13),brBeam,M(s*(hx-.29),b-.27-base*.39,t*hz,0,0,s*.61));
          }
        }
        dk(box(w+1.6,.24,d+1.6),brDark,M(0,b+.004,0));
        boardSurface(w+1.6,d+1.6,b+.125,true);
        dk(box(w,3,d),p=>p.y<-.51?skirt:wall,M(0,b+1.60,0),brPlanks);
        for(const s of [-1,1])for(const t of [-1,1])dk(box(.16,3.12,.16),eave,M(s*(half-.023),b+1.62,t*(nose-.023)));
        for(const s of [-1,1]){
          dk(box(w+.10,.12,.10),eave,M(0,b+.22,s*(nose+.032)));
          const r=new THREE.BufferGeometry(),p=[];
          // Close both end gables; the roof ridge runs from side to side.
          // Window-facing sides are flat vertical clapboard; the actual gables face x.
          const x=s*(half+.005), ridge=top+rise;
          p.push(x,top,nose+.31,x,top,-nose-.31,x,ridge,0);
          if(s<0){const a=p.splice(3,3);p.push(...a);}
          r.setAttribute('position',new THREE.Float32BufferAttribute(p,3));r.computeVertexNormals();
          dk(r,wall,M());
        }
        const doorZ=nose+.065,doorH=1.92;
        dk(box(1.02,doorH,.105),brDark,M(0,cabin0+doorH/2,doorZ));
        dk(box(.83,doorH-.13,.036),index===1?teal:trim,M(0,cabin0+doorH/2,doorZ+.068));
        for(const s of [-1,1])dk(box(.088,2.03,.12),eave,M(s*.543,cabin0+1.015,doorZ+.07));
        dk(box(1.18,.105,.12),eave,M(0,cabin0+2.02,doorZ+.07));
        dk(box(.89,.069,.043),brBeam,M(0,cabin0+.57,doorZ+.096));
        // Swim Cove handoff: retain the closed cabin's original door and
        // add only the visible High joinery within its face.
        if(!low){
          for(let j=-2;j<=2;j++)dk(box(.144,doorH-.19,.023),index===1?teal:trim,M(.162*j,cabin0+doorH/2,doorZ+.097));
          for(const y of [.96,1.67])dk(box(.83,.062,.035),brBeam,M(0,cabin0+y,doorZ+.122));
        }
        dk(box(.064,.095,.074),0xa38760,M(.30,cabin0+1.07,doorZ+.112),0);
        const shutter=(x,z,ry)=>{
          k.at(M(x,cabin0+1.62,z,ry),()=>{
            dk(box(1.12,.91,.088),trim,M());
            dk(box(.87,.67,.047),0xa8895c,M(0,.02,.059),0);
            for(const s of [-1,1]){
              dk(box(.29,.77,.058),index%2?teal:brFace,M(s*.59,.007,.085));
              dk(box(.075,.76,.075),eave,M(s*.451,0,.091));
              if(!low)for(let j=-3;j<=3;j++)
                dk(box(.246,.045,.037),eave,M(s*.59,.101*j,.126,0,-.32),0);
            }
            dk(box(.095,.69,.07),trim,M(0,.02,.096));
            if(!low)dk(box(.887,.055,.076),trim,M(0,.02,.101));
            dk(box(1.11,.10,.17),eave,M(0,-.410,.070));
          });
        };
        shutter(Math.min(w*.29,1.88),nose+.058,0);
        if(!low){
          shutter(-half-.043,-.45,-Math.PI/2);
          shutter(half+.043,-.103,Math.PI/2);
          shutter(-.31,-nose-.049,Math.PI);
        }
        for(const s of [-1,1]){
          const run=nose+.31,sl=run/Math.cos(pitch);
          dk(box(w+1.20,.17,sl+.12),roofTint,M(0,top+rise*.5,s*run*.5,0,s*pitch),4);
          dk(box(w+1.25,.151,.16),trim,M(0,top-.005,s*(run+.061)));
          if(!low)for(const u of [.55,.84])
            dk(box(w+1.12,.043,.055),roofTint,M(0,top+rise*(1-u)+.098,s*run*u,0,s*pitch),4);
        }
        dk(box(w+1.28,.13,.21),trim,M(0,top+rise+.095,0));
        beachPorch(k,low,Htri,addDeck,lx,lz,ly,w,d,b,wall);
      });
      return;
    }
    const b = stilt; for (const sx of [-w / 2 + 0.3, w / 2 - 0.3]) for (const sz of [-d / 2 + 0.3, d / 2 - 0.3]) W(k, cyl(0.2, 0.24, b + 3, 5), WOOD_D, 2, M(sx, b / 2 - 1.5, sz), false);
    W(k, box(w + 1.6, 0.25, d + 1.6), WOOD_L, 2, M(0, b, 0)); W(k, box(w, 3.0, d), c, 2, M(0, b + 1.6, 0));
    W(k, box(1.0, 1.9, 0.1), WOOD_D, 2, M(0, b + 1.05, d / 2 + 0.05), false);
    for (const s of [-1, 1]) W(k, box(w + 1.2, 0.2, d / 2 / Math.cos(0.55) + 0.6), ROOFS[(lx | 0) & 3] === undefined ? WOOD : 0x8a6a45, 4, M(0, b + 3.1 + Math.tan(0.55) * d / 4, s * d / 4, 0, s * 0.55)); }, 0);
  // stone quay: seawall face + coping + a cobbled plaza slab
  { const L = CO.QUAY.lx1 - CO.QUAY.lx0, cx = (CO.QUAY.lx0 + CO.QUAY.lx1) / 2;
    if (PV2) at(cx, -0.2, 0, () => { W(k, box(L, 7.6, 0.4), STONE_D, 11, M(0, Y0 - 3.7, 0)); W(k, box(L + 0.4, 0.3, 0.4), STONE, 11, M(0, PV.STREET_Y - 0.18, 0), false); }, 0); // v2: recessed under the last cobble course.
    else at(cx, 0.6, 0, () => { W(k, box(L, 7.6, 1.6), STONE_D, 11, M(0, Y0 - 3.7, 0)); W(k, box(L + 0.4, 0.4, 2.0), STONE, 11, M(0, Y0 + 0.1, 0), false); }, 0);
    at(cx, -27, 0, () => W(k, box(L - 2, 0.3, 54), 0xc9bfae, 10, M(0, Y0 - 0.02, 0), false), 0);
  }
  // stone mole out to the lighthouse (the lighthouse itself = the inland lighthouse POI, moved onto the mole tip)
  { const m = CO.MOLE;
    if (PV2) {
      const J = CO.MOLE_JOIN, R = CO.MOLE_RUN;
      // A stone slab graded directly from the boardwalk to the existing battery apron.
      // Shear a box rather than rotate it, so its end faces meet flush in plan.
      // One existing Kit entry and its saved pivot/ranges: only upward
      // triangles change material. Wet below-deck sides keep dressed stone.
      const moleFloor=(g,color,m,outline)=>{
        const o=W(k,g,color,11,m,outline);
        const {normal:n,aMat:a}=o.attributes;
        for(let i=0;i<a.count;i++)if(n.getY(i)>.91)a.setX(i,10);
      };
      const slab = (x0, x1, z0, z1, thickness, height, color, material, outline = false) => {
        const w = x1 - x0, d = z1 - z0, lx = (x0 + x1) / 2, lz = (z0 + z1) / 2;
        const g = box(w, thickness, d), p = g.getAttribute('position');
        for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - thickness * 0.5 + height(lx + p.getX(i), lz + p.getZ(i)));
        g.computeVertexNormals();
        at(lx, lz, 0, () => moleFloor(g, p=>p.y>2.32?0xc9bfae:color, M(), outline), 0);
      };
      // Keep the original three coast item slots. Added detailing uses stable named items.
      slab(m.lx - m.w / 2, m.lx + m.w / 2, J.lz1, m.lz1, 7.6, (_x, z) => CO.moleRunY(z) - 0.26, STONE_D, 11, true);
      slab(m.lx - R.hw, m.lx + R.hw, R.lzFlat, R.lzEnd, 0.27, () => m.y, STONE, 11);
      at(m.lx, m.lz1, 0, () => moleFloor(cyl(m.tipR, m.tipR + 0.6, 7.6, CO.MOLE_CAP_SEGMENTS),
        p => p.y < -3 ? 0x77766e : 0xc9bfae, M(0, CO.MOLE_CAP_Y - 3.8, 0), true), 0);
      k.detail('mole_rescue_ladders', () => at(0,0,0,()=>{
        for (const L of CO.MOLE_LADDERS || []) addDockLadder(k,L,CO.FOOT_SWIM.seaY);
      },0));
      k.detail('mole_keeper_forecourt', () => {
        const top = CO.MOLE_KEEPER.y, rim = CO.moleKeeperOutline().map(q=>T(...q)), ctr = T(CO.MOLE_KEEPER.lx,CO.MOLE_KEEPER.lz);
        const pos = [], vert = (p,y)=>pos.push(p[0],y,p[1]), tri=(a,ay,b,by,c,cy)=>{vert(a,ay);vert(b,by);vert(c,cy);};
        for (let i=0;i<rim.length;i++) {
          const a=rim[i],b=rim[(i+1)%rim.length],bottom=top-7.6;
          tri(ctr,top,b,top,a,top);
          tri(a,top,b,top,a,bottom);tri(b,top,b,bottom,a,bottom);
        }
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();
        moleFloor(g,p=>p.y<0.5?STONE_D:0xc9bfae,M(),false);
      });
      k.detail('mole_plaza_stone_junction', () => {
        for (const [a,b] of [[J.lx0,m.lx],[m.lx,J.lx1]]) slab(a,b,J.lz0,J.lz1,5.4, x => CO.moleJoinY(x,MOLE_BOARD_Y), STONE, 11);
        slab(m.lx - R.hw, m.lx + R.hw, J.lz1,R.lzFlat,0.27,(_x,z) => CO.moleRunY(z),STONE,11);
      });
    } else {
      at(m.lx, (m.lz0 + m.lz1) / 2, 0, () => { W(k, box(m.w, 7.6, m.lz1 - m.lz0), STONE_D, 11, M(0, m.y - 3.7, 0)); W(k, box(m.w + 0.4, 0.4, m.lz1 - m.lz0), STONE, 11, M(0, m.y + 0.1, 0), false); }, 0);
      at(m.lx, m.lz1, 0, () => W(k, cyl(m.tipR, m.tipR + 0.6, 7.6, 18), STONE_D, 11, M(0, m.y - 3.7, 0)), 0);
    }
    for (let lz = 10, i = 0; lz < m.lz1 - 8; lz += 14, i++) {
      // Seat lamps on alternating verge stones, leaving the full walking
      // line and the keeper's turnout open. Keep their existing count/glow.
      const side = lz >= CO.MOLE_KEEPER.lz - 6 ? -1 : (i % 2 ? 1 : -1);
      const [x, z] = T(m.lx + (PV2 ? side * (CO.MOLE_RUN.hw - .76) : 0), lz);
      const y = PV2 ? CO.moleRunY(lz) : m.y + .2;
      if (KP) kp(k, 'lamp', M(x, y, z)); F.push({ x, y: y + 4, z, lamp: true });
    } }
  // boardwalk on stilts along the beach + the four T-head piers (8 berths)
  { const B = CO.BOARDWALK, lx1 = PV2 ? PV.DOCK.deckEnd : B.lx1; deck((B.lx0 + lx1) / 2, (B.lz0 + B.lz1) / 2, lx1 - B.lx0, B.lz1 - B.lz0); } // [Timothy] v2: the last 9 m are the dock ramp
  for (const p of CO.PIERS) { if (PV2 && !PV.keepOldPier(p.lx)) continue; stem(p.lx, p.lz0, p.head0); deck(p.lx, (p.head0 + p.head1) / 2, p.half * 2, p.head1 - p.head0);
    for (const sx of [-1, 1]) torchPost(k, F, ...(([x, z]) => [x, PY + 0.15, z])(T(p.lx + sx * (p.half - 1), (p.head0 + p.head1) / 2)));
    { const [x, z] = T(p.lx - 2.2, p.head0 + 1.6); crate(k, M(x, PY + 0.16, z, 0.3 + p.k));
      addBox(x,z,1.3,1.3,.3+p.k,{walkTop:true,y0:PY+.16,y1:PY+1.46}); } { const [x, z] = T(p.lx + 2.4, p.head0 + 1.5); barrel(k, M(x, PY + 0.16, z)); }
    // Clear the two west beach side landings for canoe boarding.
    const canoeJetty = p.k === 2 || p.k === 3;
    stem(p.lx - 30, 4, 22, !canoeJetty);
    if (canoeJetty) k.pn += 2; // retire the decorative boat box, reserve its two saved slots
    else at(p.lx - 26, 16, 0, () => { W(k, box(2.2, 0.8, 5.5), WOOD, 2, M(0, 0.2, 0)); W(k, box(1.8, 0.15, 5.0), WOOD_L, 2, M(0, 0.62, 0), false); }, 0); }
  // decor ships on 7 berths (the 8th, P4R, gets a real baked game ship in main.js)
  if (!PV2) CO.COAST_BERTHS.forEach((b, i) => { if (decorHulls && b.id !== 'P4') hull(b.lx, b.lz, 20, [0x6b4527, 0x3d2a1c, 0x7b3b20, 0x2c3e50][i % 4], i % 3 !== 2); });
  if (PV2) {
    k.pn+=2; // The original beach spur is now part of the connected cove walk.
  }
  // Shacks on stilts at the waterline and on the beach behind the clear boardwalk.
  for (let i = 0; i < 9; i++) { const lx = -70 - i * 26 - hash(i, 2) * 6, onW = i % 3 === 1; if (PV2 && lx > PV.BOARDWALK.lx0 - 14 && lx < PV.BOARDWALK.lx1) continue; shack(lx, onW ? 12 : -8 - hash(i, 5) * 8, onW ? Math.PI / 2 : 0, 5 + hash(i, 1) * 2, 4.5 + hash(i, 3) * 1.5, onW ? PY : H(...T(lx, -8)) + 1.6, [0xa86a3a, 0x8a5a2b, 0xb98a5a, 0x7a5232][i % 4]);
    // The Blender props had no editor slots; reserve the old fallback barrel
    // (three pieces) and crate (four) so other saved selections stay put.
    if (!KP && (!PV2 || lx + 12 <= PV.DOCK.deckEnd)) k.pn += 7; }
  // plaza: the King of the Hill board facing the harbor, token exchange, harbor market, the tall stone harbor tower framing it
  const P = Object.fromEntries(CO.PLAZA_POIS.map(q => [q.id, q]));
  // The whole Ship Shop side is the display. The existing shop wall
  // supplies collision; a thin dark mount never creates a new walkway obstacle.
  at(P.arena.lx,P.arena.lz,P.arena.yaw,()=>{
    const B=PLAZA_BOARD;
    W(k,box(B.w+.20,B.h+.20,.18),0x1b292e,26,M(0,B.y,0),false);
    W(k,box(B.w+.04,B.h+.04,.045),0x141c23,0,M(0,B.y,.104),false);
    for(const side of [-1,1]){
      W(k,box(.069,B.h+.19,.055),0xb79966,0,M(side*(B.w/2+.055),B.y,.152),false);
      W(k,box(B.w+.19,.069,.055),0xb79966,0,M(0,B.y+side*(B.h/2+.055),.152),false);
      // Thin beveled brass inlays and quatrefoil corner pins: keep every
      // ornament outside the picture, and reuse the baked metal batch.
      W(k,box(.022,B.h+.18,.034),0xe1ba76,0,M(side*(B.w/2+.082),B.y,.184),false);
      W(k,box(B.w+.18,.022,.034),0xe1ba76,0,M(0,B.y+side*(B.h/2+.082),.184),false);
      for(const v of [-1,1]){
        const x=side*(B.w/2+.055),y=B.y+v*(B.h/2+.055);
        W(k,box(.091,.091,.038),0xae7442,0,M(x,y,.193,0,0,Math.PI/4),false);
        W(k,box(.049,.049,.019),0xe9c688,0,M(x,y,.216,0,0,Math.PI/4),false);
      }
      if(!P.arena.wall)W(k,box(.27,B.y+B.h/2,.32),WOOD_D,2,
        M(side*(B.w/2-.28),(B.y+B.h/2)/2,0),false);
    }
  },CO.QUAY.y);
  if(!P.arena.wall){
    const [x,z]=T(P.arena.lx,P.arena.lz);addBox(x,z,PLAZA_BOARD.w+.2,.34,CO.t2wYaw(P.arena.yaw));
  }
  if (CO.TOKENX_ON) at(P.exchange.lx, P.exchange.lz, 0, () => { W(k, box(6, 3.4, 4.5), CREAM, 7, M(0, 1.7, 0)); W(k, new THREE.ConeGeometry(5.0, 2.2, 4), GOLD, 4, M(0, 4.5, 0, Math.PI / 4)); W(k, box(4.5, 1.1, 0.8), WOOD, 2, M(0, 0.55, 2.6));
    if (A.exchange) atlasQuad(k, 3.4, 0.9, A.exchange, M(0, 2.9, 2.27)); }, Y0); if (CO.TOKENX_ON) { const [x, z] = T(P.exchange.lx, P.exchange.lz); addBox(x, z, 6.4, 5, yaw0); }   // [v240] the kiosk is hidden unless &tokenx=1 (the FISH MARKET stands there)
  // [v103] the HARBOR MARKET stalls are now two proper shops (BANKSY): CLOTHES SHOP + SHIP SKINS / UPGRADES, and between them
  // three token billboards ($SUNK / $AHOY / $PUMP). All static + atlas signage, merged into the street mesh (0 extra draw calls).
  if (!PV2) for (const sp of PLAZA_SHOPS) at(sp.lx, sp.lz, 0, () => { const w = 7.2, d = 4.4;
    W(k, box(w, 3.4, 0.3), sp.wall, 7, M(0, 1.7, -d / 2));                                                   // back wall
    for (const sx of [-1, 1]) W(k, box(0.3, 3.4, d), sp.wall, 7, M(sx * w / 2, 1.7, 0));                      // side walls
    W(k, box(w - 0.6, 1.1, 1.0), WOOD, 2, M(0, 0.55, d / 2 - 0.6));                                            // counter
    W(k, box(w - 0.4, 0.12, 1.2), WOOD_L, 2, M(0, 1.16, d / 2 - 0.6), false);
    for (const sx of [-1, 1]) W(k, box(0.26, 3.6, 0.26), WOOD_D, 2, M(sx * (w / 2 - 0.1), 1.8, d / 2), false);  // front posts
    W(k, box(w + 1.0, 0.16, d + 1.6), sp.roof, 4, M(0, 3.75, 0.3, 0.16));                                     // sloped roof
    for (let i = 0; i < 6; i++) W(k, box((w + 1.0) / 6 - 0.04, 0.5, 0.06), i % 2 ? 0xf2efe6 : sp.roof, 12, M(-((w + 1.0) / 2) + (i + 0.5) * (w + 1.0) / 6, 3.4, d / 2 + 1.12), false); // striped valance
    W(k, box(5.8, 1.5, 0.16), WOOD_D, 2, M(0, 4.65, d / 2 + 0.75), false);                                    // sign board
    if (A[sp.sign]) atlasQuad(k, 5.5, 1.3, A[sp.sign], M(0, 4.65, d / 2 + 0.84));
    if (sp.id === 'shop_clothes') { for (const sx of [-2.2, 0, 2.2]) { W(k, cyl(0.05, 0.05, 1.6, 5), WOOD_D, 2, M(sx, 1.95, -d / 2 + 0.5), false);  // mannequins: hat + coat
        W(k, box(0.8, 1.0, 0.4), [0xd8322f, 0x161616, 0x2a6df4][(sx / 2.2 + 1) | 0], 12, M(sx, 2.0, -d / 2 + 0.5)); W(k, cyl(0.55, 0.55, 0.12, 10), 0x161616, 0, M(sx, 2.9, -d / 2 + 0.5)); W(k, cyl(0.28, 0.32, 0.36, 10), 0x161616, 0, M(sx, 3.1, -d / 2 + 0.5), false); } }
    else { for (const [sx, c] of [[-2.2, 0xffc93c], [0, 0xfa0d0d], [2.2, 0x2a6df4]]) { W(k, box(1.4, 0.5, 0.7), WOOD_D, 2, M(sx, 1.45, -d / 2 + 0.5), false);   // ship models on stands
        W(k, box(1.1, 0.35, 0.36), c, 12, M(sx, 1.85, -d / 2 + 0.5)); W(k, cyl(0.04, 0.04, 1.0, 4), WOOD_D, 2, M(sx, 2.4, -d / 2 + 0.5), false); W(k, box(0.7, 0.55, 0.04), 0xf2efe6, 12, M(sx, 2.45, -d / 2 + 0.56), false); } }
  }, Y0);
  if (!PV2) for (const sp of PLAZA_SHOPS) { const [x, z] = T(sp.lx, sp.lz); addBox(x, z, 7.6, 4.8, yaw0); }
  for (const tb of PLAZA_TOKENS_ON) at(tb.lx, tb.lz, tb.ly || 0, () => {   // [v5] tb.wall: flush on a wall (no posts, no back flag)
    if (!tb.wall) for (const sx of [-1, 1]) W(k, box(0.26, 5.8, 0.26), WOOD_D, 2, M(sx * 2.05, 2.9, 0));
    W(k, box(4.5, 4.0, 0.24), WOOD_D, 2, M(0, 3.75, 0));
    const faces=()=>{
      if (A['bb' + tb.sym]) atlasQuad(k, 4.2, 3.8, A['bb' + tb.sym], M(0, 3.95, tb.wall?.139:.13));
      if (A['tokLive' + tb.sym]) atlasQuad(k, 3.8, 1.0, A['tokLive' + tb.sym], M(0, 1.55, tb.wall?.139:.13));
    };
    // Only the three mounted Powder Lane quote signs need daylight-independent readability.
    if (tb.wall && k.visualSection) k.visualSection('powderQuotes', faces); else faces();
    W(k, box(4.2, 1.2, 0.2), 0x161616, 0, M(0, 1.55, 0.02), false);
    if (A.ppflag && !tb.wall) atlasQuad(k, 4.2, 3.0, A.ppflag, M(0, 3.75, -0.13, Math.PI));                                  // back: the PUMPFUN PIRATES flag
  }, tb.y ?? Y0);
  for (const tb of PLAZA_TOKENS_ON) if (!tb.wall) { const [x, z] = T(tb.lx, tb.lz); addBox(x, z, 4.6, 0.5, yaw0); }
  if (PV2) PLAZA_V2_SIGNS = PV.buildPlazaV2({ hasTownKit: !!KP, retireProp, addDeck, fishMarketStream, k, W, box, cyl, M, at, colonial, barrel, crate, sacks, torchPost, stall, addBox, addCirc, T, H, F, A, low, Y0, yaw0, deckY: PY + 0.15,
    C: { WOOD, WOOD_D, WOOD_L, IRON, STONE, STONE_D, ROOF: ROOFS[1], ROOFS, SHUTTER, BARK: 0xa96a38, GOLD, CREAM } });   // [Timothy] harbor town blockout
  if (PV2) buildHarborPaving({k,PV,CO,BT,T,H,low,addDeck});
  if (!PV2) for (let i = 0; i < 10; i++) { const [x, z] = T(-50 + i * 11 + hash(i, 9) * 4, -6 - hash(i, 7) * 6); (i % 2 ? crate : barrel)(k, M(x, Y0, z, i), 1.2); addCirc(x, z, 0.8); }
  if (!(PV2 && PV.FISH_HALL)) { // [v247] the harbor tower (#11) made room for the FISH MARKET on the plaza-v2 row
  at(P.tower.lx, P.tower.lz, 0, () => { W(k, box(9, 24, 9), STONE, 11, M(0, 12, 0)); W(k, box(10, 1, 10), STONE_D, 11, M(0, 24.3, 0), false); W(k, new THREE.ConeGeometry(7.4, 7, 4), ROOFS[1], 4, M(0, 28.3, 0, Math.PI / 4));
    for (const y of [8, 15, 20]) W(k, box(1.4, 2.2, 0.3), 0x2b3d4a, 0, M(0, y, 4.6), false); }, Y0); { const [x, z] = T(P.tower.lx, P.tower.lz); addBox(x, z, 9.4, 9.4, yaw0); } }
  if (!PV2) for (const lx of [-50, -20, 10, 40, 70]) { const [x, z] = T(lx, -3); torchPost(k, F, x, Y0, z); } // [Timothy] v2 lights its own jetty roots
  // Former fixed mole spyglass retired; its old kit index slots must not
  // shift downstream named/numbered Build Mode pieces.
  k.pn += 2;
  // fort at the top of Main Street: keep, curtain wall, 4 round towers, pirate flag
  // [island-rework] FORT_WALKIN: js/island/areas/fort.js builds the walk-in fort (gate stair, courtyard, keep war room, ramparts) instead
  if (!FORT_WALKIN) at(CO.FORT.lx, CO.FORT.lz, 0, () => { W(k, box(26, 7, 26), STONE, 11, M(0, 2.5, 0)); W(k, box(14, 18, 14), STONE_D, 11, M(0, 10.5, 0));
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { W(k, cyl(3.2, 3.6, 18, 12), STONE, 11, M(sx * 13, 7, sz * 13)); W(k, new THREE.ConeGeometry(4, 5, 12), ROOFS[0], 4, M(sx * 13, 18.5, sz * 13)); }
    W(k, cyl(0.2, 0.2, 12, 5), WOOD_D, 2, M(0, 25.5, 0), false); if (A.ppflag) { atlasQuad(k, 6, 4, A.ppflag, M(3.05, 29, 0.03)); atlasQuad(k, 6, 4, A.ppflag, M(3.05, 29, -0.03, Math.PI)); }
    for (let i = 0; i < 4; i++) cannon(k, M(-6 + i * 4, 6.1, 13.4, 0)); }, null); if (!FORT_WALKIN) { const [x, z] = T(CO.FORT.lx, CO.FORT.lz); addBox(x, z, 27, 27, yaw0); }
  // battery on the cliff headland: [Timothy] js/island/battery.js (ramp up from the quay, parapets, shot piles, lamps, colliders; the 6 guns are createGuns)
  BT.buildArt({ k, W, box, cyl, T, H, addBox, addCirc, retireRockCirc, torchPost, F, C: { STONE, STONE_D, WOOD, WOOD_D, IRON },
    plazaLink: PV2,
    walkY(x,z) {
      const d = mainMoleDeckAt(x,z);
      if (d !== null) return d;
      const [lx,lz] = worldToTown(x,z);
      if (PV2 && lx >= 90 && lx <= CO.QUAY.lx1 && lz >= 0 && lz <= 4.8) return Math.max(H(x,z),PV.bwY(lx));
      return H(x,z);
    },
  });
  buildSwimCove(k, at, low);                                                                       // [Raul] SWIM COVE (BANKSY)
  guildFloors(addDeck,addBox);
  BA.buildArt({ k, W, box, cyl, T, H, addBox, addCirc, torchPost:(k,F,x,y,z)=>terrainTorch(k,F,x,y,z,terrainTorches,'coast'), barrel, crate, F, C: { STONE, STONE_D, WOOD, WOOD_D, IRON } }); // [Timothy] battle areas: range + pit (static art, colliders)
  COLI.buildArt({ low, rentLot: PV.rentLot, squadOverlap: (a, b, c, d) => !!(PV.squadOverlap?.(a, b, c, d) || PV.casinoOverlap?.(a, b, c, d)), /* [Timothy] + the casino */ k, W, box, cyl, T, H, addBox, addCirc, addDeck, torchPost, barrel, crate, F, C: { STONE, STONE_D, WOOD, WOOD_D, IRON } }); // [Emerly] intact colosseum shell + gates + stores
  if(k.visualSection){
    const previous=k.finishBeds;
    k.finishBeds=group=>{
      previous?.(group);
      for(const mesh of group.children){
        if(mesh.userData.visualSection!=='powderQuotes')continue;
        const src=mesh.material, map=src?.map;
        if(map)mesh.material=new THREE.MeshBasicMaterial({map,side:src.side,transparent:src.transparent,opacity:src.opacity,alphaTest:src.alphaTest,depthWrite:src.depthWrite,toneMapped:false});
      }
    };
  }

  frameExchange(k,at,low,PLAZA_TOKENS_ON);
  return k;
}

// The exchange faces on the west wing belong to the existing Outfit Store.
// Coordinates use the three interaction slots. Left-to-right is increasing lz.

function frameExchange(k,at,low,slots){
  const panels=slots.filter(t=>t.wall);
  if(!panels.length||!k.visualSection)return;
  // Fixed authored wing anchor, even when one token is hidden by settings.
  const {lx,lz,ly}={lx:-59.05,lz:-39,ly:-Math.PI/2};
  if(panels.some(t=>t.lx!==lx||t.ly!==ly||![-45,-39,-33].includes(t.lz)))return;
  const sides=[-1,1],oak=0x804832,dark=0x391d1a,oil=0x231f20,brass=0xc69148,
    gold=0xecc477,red=0x722632,enamel=0x193338,ash=0xb4a18b,lime=0xe5d7b7;
  const shape=(g,c,m,id=0)=>k.add(g,c,{m,mat:id,outline:false});
  const b=(x,y,z,w,h,d,c,id=0)=>shape(new THREE.BoxGeometry(w,h,d),c,M(x,y,z),id);
  const plane=(x,y,z,w,h,c,id=0)=>shape(new THREE.PlaneGeometry(w,h),c,M(x,y,z),id);
  const rim=(x,y,z,w,h,c,r=.052)=>{
    for(const sign of sides){
      plane(x+sign*(w-r)/2,y,z,r,h-2*r,c);
      plane(x,y+sign*(h-r)/2,z,w,r,c);
    }
  };
  const bolt=(x,y,z,r,c)=>shape(new THREE.CircleGeometry(r,r>.5?48:8),c,M(x,y,z));
  function lamp(x,y,z){
    b(x,y+.23,z-.255,.282,.632,.12,oil);
    b(x,y+.57,z-.117,.102,.094,.454,brass);
    const ring=(h,rt,rb,d,c,id=0)=>shape(new THREE.CylinderGeometry(rt,rb,d,6,1,false,.524),c,M(x,y+h,z),id);
    ring(.443,.044,.114,.256,brass);
    ring(.326,.081,.321,.181,oil);ring(.225,.321,.32,.053,gold);
    ring(-.051,.241,.171,.514,0xffd678,4);
    ring(-.337,.229,.211,.064,brass);ring(-.424,.214,.052,.13,oil);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3+.524;
      shape(new THREE.BoxGeometry(.036,.556,.039),oil,M(x+.209*Math.sin(a),y-.064,z+.209*Math.cos(a),a,.127));
    }
  }
  function pilaster(x,lit){
    b(x,7.317,.029,.531,5.926,.49,dark,1);
    b(x,7.044,.289,.368,5.107,.112,oak,1);
    rim(x,7.11,.356,.29,4.771,brass,.028);
    for(const [a,w,h,c] of [[4.457,.76,.29,ash],[4.699,.709,.183,brass],[4.941,.622,.227,dark],
      [9.527,.61,.119,brass],[9.71,.732,.246,oak],[9.907,.864,.13,gold]])b(x,a,.174,w,h,.483,c);
    // The existing walk grade/collision is retained; no projecting base at foot level.
    if(lit)lamp(x,7.446,.676);
  }
  function molding(a,w){
    for(const [y,h,d,c] of [[9.991,.16,.54,dark],[10.132,.147,.606,brass],
      [10.363,.319,.635,red],[10.567,.122,.755,gold],[10.749,.239,.87,dark],[10.921,.119,.915,0x45605b]])
      b(0,y,d*.5-.358,w+a,h,d,c,1);
    const n=low?Math.round(w/.64):Math.round(w/.4);
    for(let j=0;j<n;j++)b(w*((j+.5)/n-.5),10.355,.328,.148,.192,.124,brass);
  }
  k.detail('outfit_exchange',()=>k.visualSection('powderFrame',()=>{
    at(lx,lz,ly,()=>{
      // Move the cladding ahead of the retained wall and its outline, but
      // behind the board faces (.139). This makes the red wall visible
      // without a depth-fighting duplicate or a projecting walk obstacle.
      b(0,6.841,.012,17.779,6.344,.095,red,1);
      // Flush masonry treatment; omit the producer’s projecting base courses.
      for(let j=1;j<3;j++)for(let i=0;i<12;i++){
        const x=-8.25+i*1.5;
        b(x,3.129+j*.449,-.005,1.488,.435,.055,[ash,0xad9b85,0xc7b49b][(i+j+3)%3],2);
      }
      b(0,4.394,.037,17.845,.211,.409,lime,2);
      molding(.28,17.829);
      for(const x of [-8.682,-3,3,8.682])pilaster(x,true);
      for(const t of panels){
        const x=t.lz-lz,y=t.y;
        // Leave a recessed reveal around each of the existing six atlas faces.
        b(x,y+3.433,-.007,4.953,5.447,.218,dark,1);
        for(const z of sides){
          b(x+z*2.32,y+3.43,.187,.241,5.267,.241,oak,1);
          b(x+z*2.177,y+3.413,.159,.074,5.186,.175,brass);
          for(const h of [1.013,2.02,4.823,5.83])bolt(x+z*2.306,h+y,.316,.053,gold);
        }
        b(x,y+6.02,.152,5.043,.237,.534,oak,1);
        b(x,y+5.889,.159,4.49,.077,.239,gold);
        b(x,y+1.996,.154,4.441,.084,.189,brass);
        b(x,y+.911,.151,4.812,.159,.41,brass);
        b(x,y+.77,.145,5.013,.124,.514,dark);
        for(const z of sides)b(x+z*2.024,y+1.47,.195,.226,.921,.082,enamel);
      }
    },0);
    // Return the timber casing into the Clothing frontage and dress the end panel.
    at(-56.463,-30.04,0,()=>{
      molding(.214,4.934);
      b(0,7.014,.016,4.852,6.061,.174,red,1);
      for(const s of sides)pilaster(s*2.148,false);
      // Keep the open Clothing corner and existing paving/collider unchanged.
      b(0,4.369,.107,4.857,.258,.316,lime,2);
      for(let j=0;j<4;j++)b(0,5.589+j*1.013,.144,3.666,.984,.091,0x51272a,1);
      rim(0,7.06,.211,3.27,4.079,brass);
      rim(0,7.06,.217,3.07,3.895,0xc2995b,.018);
      bolt(0,7.207,.222,1.256,brass);bolt(0,7.207,.238,1.194,enamel);
      // Crossed tailor's shears with a pivot rivet.
      for(const sign of sides){
        const g=new THREE.RingGeometry(.187,.263,16);
        shape(g,gold,M(sign*.361,6.666,.269));
        const blade=new THREE.Shape();
        blade.moveTo(-.318*sign,-.392);blade.lineTo(.419*sign,.917);
        blade.lineTo(.185*sign,.762);blade.lineTo(-.43*sign,-.318);blade.closePath();
        shape(new THREE.ShapeGeometry(blade),lime,M(0,7.207,.293+.012*sign));
      }
      bolt(0,7.219,.328,.129,brass);bolt(0,7.219,.345,.062,gold);
      lamp(0,9.222,.569);
      // One continuous quoin and wrapped cornice at the end of the lane.
      const corner=-2.633;
      b(corner,6.975,.009,.613,6.1,.632,dark,1);
      for(const [y,h,d,c] of [[4.374,.196,.817,lime],[4.562,.228,.763,brass],
        [4.768,.222,.711,dark],[9.776,.388,.752,oak],[9.991,.16,.801,dark],[10.132,.147,.838,brass],
        [10.36,.32,.865,red],[10.567,.13,.913,gold],[10.749,.248,.944,dark],[10.923,.127,.975,0x45605b]])
        b(corner,y,.021,d,h,d,c);
      for(const dir of [-1,1])b(corner+dir*.181,7.265,.335,.035,4.831,.031,brass);
      b(corner-.319,7.265,.229,.037,4.831,.034,brass);
    },0);
  }));
  const prev=k.finishBeds;
  k.finishBeds=group=>{
    prev?.(group);
    for(const m of group.children){
      const id=m.userData.visualSection;
      if(id!=='powderFrame')continue;
      const mat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.84});
      mat.onBeforeCompile=s=>{
        const head='varying vec3 woodP; varying float kind;\n';
        s.vertexShader=head+'attribute float aMat;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n woodP=position;kind=aMat;');
        s.fragmentShader=head+s.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          ${STREET_BOUNCE}
          float u=woodP.x+woodP.z,v=woodP.y;
          if(kind>1.5&&kind<2.5){
            float marble=sin(u*5.+v*8.4+sin(v*6.-u*5.))*sin(u*4.5+v*2.3);
            diffuseColor.rgb*=.96+.084*marble;
          }
          float grain=sin(25.*u+sin(13.*v+u*1.3)+sin(48.*v+4.*u));
          float amount=1.-smoothstep(.3,2.7,fwidth(25.*u));
          diffuseColor.rgb*=1.+grain*amount*(kind>1.5?.016:kind>.5?.065:.023);
          totalEmissiveRadiance+=diffuseColor.rgb*(streetFill+vec3(.13,.081,.044));
          // Four lamp positions on the sloping facade and one on the return.
          float s=woodP.x+601.;
          float side=min(abs(abs(s)-3.),abs(abs(s)-8.682));
          vec3 lamp=vec3(side,v-7.446,woodP.z+149.726);
          vec3 back=woodP-vec3(-610.529,9.222,-146.463);
          float pool=1./(.36+min(dot(lamp,lamp),dot(back,back)));
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.12,.56,.212)*pool;
          if(kind>3.5)totalEmissiveRadiance+=vec3(2.32,1.049,.315);
        `);
      };
      m.material=mat;
    }
  };
}

// Walk profile and dressing share the same jetty, landing and board dimensions.
function buildSwimCove(k,at,low){
  const C=CO.SWIM_COVE;
  swimJetty(k,at,Htri,low,PV2&&QS.get('boardwalkArt')!=='0');
  // buoy rope at the chest-deep line (static: the cove is calm)
  const B = C.buoys, pts = []; for (let i = 0; i < B.n; i++) { const u = i / (B.n - 1); pts.push([B.lx - Math.sin(u * Math.PI) * 3, B.lz0 + (B.lz1 - B.lz0) * u]); }
  pts.forEach(([lx, lz], i) => { at(lx, lz, 0, () => W(k, new THREE.SphereGeometry(0.38, low ? 8 : 12, low ? 6 : 8), i % 2 ? 0xffffff : 0xe0302a, 12, M(0, C.y + 0.08, 0, 0, 0, 0, [1, 0.85, 1])), 0);
    if (i) { const [ax, az] = pts[i - 1], dl = Math.hypot(lx - ax, lz - az); at((lx + ax) / 2, (lz + az) / 2, 0, () => W(k, cyl(0.035, 0.035, dl, 4), 0xe8d9a8, 12, M(0, C.y + 0.12, 0, Math.atan2(lx - ax, lz - az), Math.PI / 2), false), 0); } });

}
// Swim Cove: still water over the real carved bed; visual optics only. Same surface, one draw on each tier.
export function coveWater(uTime, low) {
  const C = CO.SWIM_COVE, NR = low ? 12 : 19, NS = low ? 48 : 80, pos = [], dep = [], idx = [];
  pos.push(...(([x, z]) => [x, C.y + 0.009, z])(CO.t2w(C.lx, C.lz))); dep.push(C.y - H(...CO.t2w(C.lx, C.lz)), 0);
  for (let r = 1; r <= NR; r++) for (let s = 0; s < NS; s++) { const u = r / NR * 1.02, a = s / NS * Math.PI * 2, [x, z] = CO.t2w(C.lx + Math.cos(a) * C.ax * u, C.lz + Math.sin(a) * C.az * u); pos.push(x, C.y + 0.009, z); dep.push(C.y - H(x, z), u); }
  for (let s = 0; s < NS; s++) idx.push(0, 1 + (s + 1) % NS, 1 + s);
  for (let r = 1; r < NR; r++) for (let s = 0; s < NS; s++) { const a = 1 + (r - 1) * NS + s, b = 1 + (r - 1) * NS + (s + 1) % NS, c = a + NS, d = b + NS; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(dep, 2)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, defines: low ? {} : { COVE_OPTICS: 1 }, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime:{value:0}, uStorm:{value:0},
      uSun:{value:new THREE.Vector3(.37,.29,-.88).normalize()},
      uSunColor:{value:new THREE.Color(.94,.86,.72)},
      uSkyHorizon:{value:new THREE.Color(.64,.79,.87)},
      uSkyZenith:{value:new THREE.Color(.19,.45,.72)} }]),
    vertexShader: `attribute vec2 aD; varying vec2 vD; varying vec3 vP;
      varying vec3 vWorld;
      #include <fog_pars_vertex>
      void main(){ vD = aD; vP = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      }`,
    fragmentShader: `uniform float uTime; varying vec2 vD; varying vec3 vP;
      varying vec3 vWorld;
      #include <common>
      #include <fog_pars_fragment>
      uniform vec3 uSun,uSunColor,uSkyHorizon,uSkyZenith;
      uniform float uStorm;
      void main(){
        // Short wind ripples break up reflections. Suppress the short
        // frequencies once a pixel covers a sizable fraction of a wave.
        float d=clamp(vD.x,0.,2.4),t=uTime;
        vec2 p=vWorld.xz;
        float px=max(length(dFdx(p)),length(dFdy(p)));
        float nearFade=1.-smoothstep(.058,.48,px);
        float bend=sin(dot(p,vec2(.22,.14))-.28*t)+.46*sin(dot(p,vec2(.34,-.29))+.19*t);
        vec2 warp=sin(vec2(dot(p,vec2(.71,-.84))+.37*t+.81*bend,
                           dot(p,vec2(-.93,-.49))-.41*t+.61*bend));
        p+=.62*warp+.18*warp.yx;
        float a=dot(p,vec2(1.41,.83))+.85*bend-.72*t;
        float b=dot(p,vec2(-.66,2.38))-.72*bend+.99*t;
        float l=dot(p,vec2(3.42,2.36))+.85*sin(b)+.7*bend-1.32*t;
        vec2 slope=vec2(.014,.009)*cos(a)+vec2(-.006,.015)*cos(b);
        slope+=vec2(.012,.009)*cos(l)*nearFade;
        #ifdef COVE_OPTICS
        slope+=nearFade*(vec2(.012,-.007)*cos(dot(p,vec2(7.1,-4.3))+1.1*bend+1.71*t)
                        +vec2(-.005,.013)*sin(10.53*p.y-3.3*p.x+sin(a)-1.93*t));
        #endif
        vec3 N=normalize(vec3(slope.x,1.,slope.y));
        vec3 V=normalize(cameraPosition-vWorld),R=reflect(-V,N);
        float edge=1.-clamp(dot(N,V),0.,1.);
        float fr=.026+.52*edge*edge*edge*edge*edge;
        float sun=clamp(dot(uSkyHorizon,vec3(.21,.65,.14))*1.55,.048,1.13);
        float bright=sun*(1.-.57*uStorm);
        // The low viewing angle picks up the dark band of palms around the
        // pool instead of reflecting a white horizon all the way to the rim.
        vec3 sky=mix(uSkyHorizon,uSkyZenith,smoothstep(.0,.75,R.y));
        float fringe=.153+.053*sin(17.*R.x+9.*R.z)+.021*sin(41.*R.z);
        sky=mix(vec3(.022,.139,.151)*bright,sky*.66,smoothstep(fringe-.22,fringe+.23,R.y));
        float deep=smoothstep(.04,2.3,d);
        vec3 water=mix(vec3(.034,.444,.388),vec3(.005,.154,.189),deep)*bright;
        float light=sin(a+.53*sin(b))*.47+.45*cos(b+.71*sin(l))+.23*sin(l);
        float glint=pow(max(0.,dot(R,uSun)),220.);
        float channel=(1.-smoothstep(.017,.147,abs(light)))*nearFade;
        water+=vec3(.023,.071,.052)*channel*bright*(1.-deep*.65);
        float opacity=1.-exp(-d*(.52+.32*edge));
        float cover=opacity*(1.-fr)+fr;
        vec3 c=(water*opacity*(1.-fr)+sky*fr)/max(.02,cover);
        c+=uSunColor*glint*bright*(.19+.61*nearFade);
        float rim=(1.-smoothstep(.982,1.02,vD.y))*smoothstep(.0,.085,d);
        gl_FragColor=vec4(c,cover*rim);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` });
  m.uniforms.uTime = uTime; const mesh = new THREE.Mesh(g, m); mesh.name = 'cove_water'; mesh.renderOrder = 3; return mesh;
}
// 2D review map of the coast harbor (?coast=1&map=1): battle area, rings, spawns, berths, no-fire zone, town, Main Street lots
export function drawCoastMap(cv) {
  const Wd = cv.width, Hh = cv.height, g = cv.getContext('2d'), [hx0, hz0] = CO.HC, R = 420;
  const x0 = hx0 - 440, x1 = hx0 + 820, z0 = hz0 - 450, z1 = hz0 + 450;
  const proj = (bx0, bx1, bz0, bz1, px, py, pw, ph) => { const sc = Math.min(pw / (bx1 - bx0), ph / (bz1 - bz0)); return { sc, P: (x, z) => [px + (x - bx0) * sc, py + (z - bz0) * sc], inv: (a, b) => [bx0 + (a - px) / sc, bz0 + (b - py) / sc] }; };
  const terrain = (pr, px, py, pw, ph) => { const img = g.createImageData(pw, ph), c = new THREE.Color();
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { const [wx, wz] = pr.inv(px + x, py + y), i = Math.round((wx - X0) / G), j = Math.round((wz - Z0) / G), o = (y * pw + x) * 4;
      if (i < 0 || j < 0 || i > NX || j > NZ) c.set(0x174f70); else { const h = Hg[IDX(i, j)]; if (h < -4) c.set(0x1f6e94).lerp(new THREE.Color(0x174f70), Math.min(1, (-h - 4) / 12)); else if (h < 0.3) c.set(0x3fc6c9); else colorAt(i, j, c);
        if (h >= 0.3) { const s = 1 + (Hg[IDX(Math.min(NX, i + 1), j)] - h) * -0.04; c.multiplyScalar(s); } }
      img.data[o] = Math.min(255, c.r * 255); img.data[o + 1] = Math.min(255, c.g * 255); img.data[o + 2] = Math.min(255, c.b * 255); img.data[o + 3] = 255; }
    g.putImageData(img, px, py); };
  const draw = (pr, zoom) => {
    const { P, sc } = pr, L = (lx, lz) => P(...CO.t2w(lx, lz));
    const poly = (pts, fill, stroke, w = 2, dash = []) => { g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.setLineDash(dash); g.strokeStyle = stroke; g.lineWidth = w; g.stroke(); g.setLineDash([]); } };
    const circ = (r, col, w, dash = []) => { const [a, b] = P(hx0, hz0); g.setLineDash(dash); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(a, b, r * sc, 0, 7); g.stroke(); g.setLineDash([]); };
    const rectL = (lx0, lz0, lx1, lz1, fill, stroke) => poly([[lx0, lz0], [lx1, lz0], [lx1, lz1], [lx0, lz1]].map(p => L(...p)), fill, stroke, 1.5);
    const T = (s, a, b, size = 15, col = '#fff', al = 'left') => { g.font = `bold ${size}px sans-serif`; g.textAlign = al; g.textBaseline = 'middle'; g.lineWidth = Math.max(3, size / 4); g.strokeStyle = '#111'; g.strokeText(s, a, b); g.fillStyle = col; g.fillText(s, a, b); };
    const TL = (s, lx, lz, dx, dy, size, col) => { const [a, b] = L(lx, lz); g.strokeStyle = '#111'; g.lineWidth = 3; g.beginPath(); g.moveTo(a, b); g.lineTo(a + dx, b + dy); g.stroke(); g.strokeStyle = col || '#fff'; g.lineWidth = 1.5; g.stroke(); T(s, a + dx + (dx >= 0 ? 4 : -4), b + dy, size, col, dx >= 0 ? 'left' : 'right'); };
    poly(CO.SAFE.map(p => L(...p)), 'rgba(255,255,255,0.16)', '#ffffff', 2.5, [9, 6]);
    if (!zoom) { circ(R, '#ff2b2b', 4); circ(370, '#ff9a3a', 2, [10, 8]); for (const r of [176, 344]) circ(r, '#fbbf24', 1.8, [5, 7]); for (const r of [40, 85, 130]) circ(r, '#4ade80', 2, [7, 6]);
      for (const s of CO.spawnCheck()) { const [a, b] = P(hx0 + s.hx, hz0 + s.hz); if (s.ok) { g.fillStyle = '#111'; g.beginPath(); g.arc(a, b, 6, 0, 7); g.fill(); g.fillStyle = '#fbbf24'; g.beginPath(); g.arc(a, b, 4.5, 0, 7); g.fill(); }
        else { g.strokeStyle = '#111'; g.lineWidth = 6; g.beginPath(); g.moveTo(a - 7, b - 7); g.lineTo(a + 7, b + 7); g.moveTo(a + 7, b - 7); g.lineTo(a - 7, b + 7); g.stroke(); g.strokeStyle = '#ff3b3b'; g.lineWidth = 3; g.stroke(); } }
      const [sa, sb] = P(hx0, hz0); g.fillStyle = '#60a5fa'; g.strokeStyle = '#111'; g.lineWidth = 2; g.beginPath(); g.moveTo(sa + 12, sb); g.lineTo(sa - 8, sb - 9); g.lineTo(sa - 8, sb + 9); g.closePath(); g.fill(); g.stroke(); }
    // quay, mole, boardwalk, piers, plaza, fort
    rectL(CO.QUAY.lx0, -56, CO.QUAY.lx1, 0, 'rgba(201,191,174,0.85)', '#555'); rectL(CO.QUAY.lx0, -0.5, CO.QUAY.lx1, 1.5, '#6f6a62', null);
    rectL(CO.MOLE.lx - 4, 0, CO.MOLE.lx + 4, CO.MOLE.lz1, '#8a837a', '#333'); { const [a, b] = L(CO.MOLE.lx, CO.MOLE.lz1); g.fillStyle = '#8a837a'; g.beginPath(); g.arc(a, b, 9 * sc, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(a, b, Math.max(3, 3 * sc), 0, 7); g.fill(); }
    rectL(CO.BOARDWALK.lx0, CO.BOARDWALK.lz0, CO.BOARDWALK.lx1, CO.BOARDWALK.lz1, '#c48a50', '#5a3a1e');
    for (const p of CO.PIERS) { rectL(p.lx - 2.5, p.lz0, p.lx + 2.5, p.head0, '#c48a50', '#5a3a1e'); rectL(p.lx - p.half, p.head0, p.lx + p.half, p.head1, '#c48a50', '#5a3a1e'); }
    for (const b of CO.COAST_BERTHS) { rectL(b.lx - b.len / 2, b.lz - 4.5, b.lx + b.len / 2, b.lz + 4.5, 'rgba(103,232,249,0.85)', '#0e7490'); if (zoom) { const [a, c] = L(b.lx, b.lz + 9); T(b.id, a, c, 12, '#67e8f9', 'center'); } }
    { const f = CO.FORT; const [a, b] = L(f.lx, f.lz); g.fillStyle = '#b9b2a6'; g.strokeStyle = '#333'; g.lineWidth = 2; g.fillRect(a - 13 * sc, b - 13 * sc, 26 * sc, 26 * sc); g.strokeRect(a - 13 * sc, b - 13 * sc, 26 * sc, 26 * sc); }
    // main street
    { const [a, b] = L(STREET.x, STREET.z0), [c, d] = L(STREET.x, STREET.z1); g.strokeStyle = '#111'; g.lineWidth = Math.max(5, 15 * sc); g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); g.strokeStyle = '#e7d7b8'; g.lineWidth = Math.max(3, 12 * sc); g.stroke(); }
    if (zoom) { for (const q of LOTS_MAP) rectL(q.lx - q.d / 2, q.z - q.w / 2, q.lx + q.d / 2, q.z + q.w / 2, q.col, '#222');
      for (const q of LOTS_MAP.filter(q => q.label)) TL(q.label, q.lx, q.z, q.ldx, q.ldy, 13, q.tc);
      for (const [id, lab] of [['shop', 'SHOP door (Timothy)'], ['stall_red', 'red stall'], ['stall_blue', 'blue stall']]) { const s = SHOP_SPOTS[id]; if (!s) continue; const [lx, lz] = CO.w2t(s.x, s.z), [a, b] = L(lx, lz);
        g.fillStyle = id === 'shop' ? '#ffc93c' : id === 'stall_red' ? '#ff3b3b' : '#3b82f6'; g.strokeStyle = '#111'; g.lineWidth = 2; g.beginPath(); g.arc(a, b, 6, 0, 7); g.fill(); g.stroke(); }
      for (const q of CO.PLAZA_POIS) { const [a, b] = L(q.lx, q.lz); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 2; g.beginPath(); g.arc(a, b, 5, 0, 7); g.fill(); g.stroke(); }
      const standing=CO.PLAZA_POIS.find(q=>q.id==='arena'),exchange=CO.PLAZA_POIS.find(q=>q.id==='exchange');
      TL('KING OF THE HILL',standing.lx,standing.lz,-40,70,13); TL('Token exchange',exchange.lx,exchange.lz,30,90,13); TL('Harbor market', -36, -32, -60, 30, 13);
      TL('Causeway lighthouse', CO.MOLE.lx, CO.MOLE.lz1, 40, -10, 13); TL('Stone harbor tower', 86, -44, 50, 40, 13); TL('Step ashore (P1)', -90, 42, -20, -40, 13, '#67e8f9');
      TL('Cliff headland: FORT BATTERY (6 guns)', CO.HEADLAND.lx, CO.HEADLAND.lz, 30, 30, 13); TL('FORT (top of Main Street)', CO.FORT.lx, CO.FORT.lz, -20, 70, 13);
      TL('STONE QUAY + PLAZA', 20, -40, -80, 150, 14, '#fde68a'); TL('Wooden piers on stilts, shacks, rowboats', -180, 0, -10, 110, 13); TL('Sandbar islet', CO.ISLET.lx, CO.ISLET.lz, -10, -40, 13);
      TL('Main Street climbs to the gate (Trails A + B start here)', STREET.x, STREET.z1, -10, -115, 13, '#e7d7b8');
    } else {
      T('HARBOR BATTLE AREA', ...P(hx0 - 230, hz0 - 230), 20, '#fff', 'center'); T('sail + fight here', ...P(hx0 - 230, hz0 - 205), 14, '#fff', 'center');
      T('Battle edge 420 m (ships stopped)', ...P(hx0 - 300, hz0 + 330), 14, '#ff6b6b', 'center'); T('AI turn back 370 m', ...P(hx0 - 230, hz0 + 280), 13, '#ff9a3a', 'center');
      T('PLAYER SPAWN', ...(([a, b]) => [a, b - 18])(P(hx0, hz0)), 14, '#93c5fd', 'center'); T('respawn rings 40 / 85 / 130 m', ...P(hx0 - 60, hz0 + 150), 13, '#4ade80', 'center');
      T('AI / boss spawn rings 176 + 344 m', ...P(hx0 - 160, hz0 - 360), 13, '#fbbf24', 'center'); T('✕ = AI spawn that must move (on land / no-fire)', ...P(hx0 - 250, hz0 + 395), 13, '#ff6b6b', 'center');
      T('NO-FIRE SAFE HARBOR', ...L(-100, 100), 15, '#fff', 'center'); T('7 BERTHS (P1-P4 + quay Q1-Q3)', ...L(-180, 62), 13, '#67e8f9', 'center');
      { const [a, b] = L(150, -140); T('DOCK TOWN', a, b, 20, '#fde68a', 'center'); T('(built into the coast)', a, b + 22, 13, '#fde68a', 'center'); } T('MAIN STREET', ...(([a, b]) => [a, b - 14])(L(STREET.x, -150)), 13, '#e7d7b8', 'center');
      T('FORT', ...(([a, b]) => [a + 18, b])(L(CO.FORT.lx, CO.FORT.lz)), 14); T('FORT BATTERY', ...(([a, b]) => [a + 14, b])(L(CO.HEADLAND.lx + 25, CO.HEADLAND.lz + 20)), 14);
      T('LIGHTHOUSE MOLE', ...(([a, b]) => [a + 12, b])(L(CO.MOLE.lx, CO.MOLE.lz1 + 10)), 13); T('SANDBAR', ...L(CO.ISLET.lx, CO.ISLET.lz + 32), 12, '#fff', 'center');
      T('MAIN ISLAND INTERIOR (on foot only)', ...P(-330, -420), 20, '#fff', 'center'); T('jungle, trails A + B, dig sites, Skull Peak →', ...P(-330, -395), 14, '#fff', 'center');
      for(const path of thornPaths)line(pr,path,'#e7d7b8');
      if (EAST_SPUR.length) line(pr, EAST_SPUR, '#fa0d0d');
      line(pr, CRIMSON_WALK, '#fa0d0d'); line(pr, TRAILS.B, '#ffc93c'); T('TRAIL A', ...P(-370, -175), 13, '#fa0d0d'); T('TRAIL B', ...P(-290, 140), 13, '#ffc93c');
      const [sa, sb] = P(hx0 - 400, hz0 + 420); g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(sa, sb); g.lineTo(sa + 200 * sc, sb); g.stroke(); T('200 m', sa + 100 * sc, sb - 12, 13, '#fff', 'center');
    }
  };
  const line = (pr, p, col) => { g.setLineDash([10, 6]); g.strokeStyle = '#161616'; g.lineWidth = 5; g.beginPath(); p.forEach(([x, z], i) => { const [a, b] = pr.P(x, z); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); g.strokeStyle = col; g.lineWidth = 2.5; g.stroke(); g.setLineDash([]); };
  // main panel: whole harbor + the town coast; inset: the town at ~4x
  const mainW = Math.round(Wd * 0.56), pr = proj(x0, x1, z0, z1, 0, 0, mainW, Hh); g.fillStyle = '#1f6e94'; g.fillRect(0, 0, Wd, Hh);
  g.save(); g.beginPath(); g.rect(0, 0, mainW, Hh); g.clip(); terrain(pr, 0, 0, mainW, Hh); draw(pr, false); g.restore();
  const ix = mainW + 8, iw = Wd - ix - 8, [ax, az] = CO.t2w(-300, 92), [bx, bz] = CO.t2w(205, -255);
  const ipr = proj(Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz), ix, 40, iw, Hh - 48);
  g.save(); g.beginPath(); g.rect(ix, 40, iw, Hh - 48); g.clip(); terrain(ipr, ix, 40, iw, Hh - 48); draw(ipr, true); g.restore();
  g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(ix, 40, iw, Hh - 48);
  g.font = 'bold 26px sans-serif'; g.textAlign = 'left'; g.lineWidth = 6; g.strokeStyle = '#111'; g.fillStyle = '#fde68a';
  g.strokeText('PUMPFUN PIRATES · harbor coast (blockout)', 14, 26); g.fillText('PUMPFUN PIRATES · harbor coast (blockout)', 14, 26);
  g.font = 'bold 18px sans-serif'; g.strokeText('TOWN CLOSE-UP: quay, piers, plaza, Main Street lots', ix + 6, 22); g.fillStyle = '#fff'; g.fillText('TOWN CLOSE-UP: quay, piers, plaza, Main Street lots', ix + 6, 22);
}
export const LOTS_MAP = [];

// [v105] island map bake (js/islandMap.js): one map pixel's colour (foot frame), returns 0 land, 1 steep face (walk limit), 2 water
const _mc = new THREE.Color(), _deep = new THREE.Color(0x174f70);
// Exact same wetted inland areas as walking/rendering, but keep the
// gameplay WATER_KIND scratch untouched during map/treasure-sheet bakes.
const mapWaterResult = {};
// The sheltered Swim Cove is still inland water for the public map, even
// though its gameplay water kind remains 'cove'. Reject unrelated samples
// using the transformed bounds of the same authored ellipse.
const mapCoveBounds=COASTM?(()=>{
  const C=CO.SWIM_COVE, points=[];
  for(const a of [-1,1])for(const b of [-1,1])points.push(CO.t2w(C.lx+a*C.ax*1.02,C.lz+b*C.az*1.02));
  return [Math.min(...points.map(p=>p[0])),Math.max(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[1]))];
})():null;
export function mapFreshWaterAt(x,z) {
  if(inSummit(x,z))return summitWaterAt(x,z,H(x,z))===null?0:1;
  if(mapCoveBounds&&x>=mapCoveBounds[0]&&x<=mapCoveBounds[1]&&z>=mapCoveBounds[2]&&z<=mapCoveBounds[3]){
    waterAt(x,z,mapWaterResult);
    if(mapWaterResult.k==='cove')return 1;
  }
  const i=Math.round((x-X0)/G), j=Math.round((z-Z0)/G);
  if(i<0||j<0||i>NX||j>NZ || (RVg[IDX(i,j)]>15 && (x-LAKE.x)**2+(z-LAKE.z)**2>(LAKE.r+2.5)**2))return 0;
  waterAt(x,z,mapWaterResult);
  return mapWaterResult.k==='lake'?1:mapWaterResult.k==='river'?2:0;
}
export function mapPixel(x, z, out) {
  const i = Math.round((x - X0) / G), j = Math.round((z - Z0) / G);
  if (i < 0 || j < 0 || i > NX || j > NZ) { out.copy(_deep); return 2; }
  const q = IDX(i, j), h = Hg[q];
  if (h < -4) { out.set(0x1f6e94).lerp(_deep, Math.min(1, (-h - 4) / 12)); return 2; }
  if (h < 0.3) { out.set(0x3fc6c9).lerp(_mc.set(0x1f8fb0), sm(0.3, -4, h)); return 2; }
  const fresh=mapFreshWaterAt(x,z);
  if (fresh) { out.set(fresh===1?0x278eaa:0x48b5c2); return 2; }
  colorAt(i, j, out); const pm = visiblePaint.get(q); if (pm) out.lerp(SPLAT_C[pm[0]] || out, Math.min(1, pm[1])); // [minimap-themes] build-mode PAINT shows on the maps
  return slopeAt(i, j) > WALK_RULES.slope ? 1 : 0;
}
export const MAP_PATHS = () => ({ A: CRIMSON_WALK, ASegments: RB_ON && RBB_ON ? (EAST_SPUR.length ? [CRIMSON_WALK,EAST_SPUR] : [CRIMSON_WALK]) : TRAIL_A_PAINT, B: TRAILS.B, roundabout: RB_ON, street: STREETP, ramps: RAMPS.map(r => [[r.ax, r.az], [r.bx, r.bz]]), lake: LAKE, river: RIVERP,
  areas: [...AREA_TERRAIN.paths.map(p => ({ id: p.id, pave: !!p.pave, pts: catmull(p.pts, false, 3) })),
    ...(thorn?.areas||[]),
    {id:'wf_lakeside_walk',pave:RB_ON&&RBB_ON,pts:summitPath},
    ...(COASTM && BA.COLISEUM_ON ? [{ id: 'musket_cottage_path', pave: false, pts: BA.PATHS[0].map(p => CO.t2w(...p)) }] : [])] }); // [minimap-themes] the rework cells' paths (Pirates' Climb, jungle trail, bridge approaches ...)
// ---------- inland POIs ----------
export const FOOT_POIS = [];
export const LIGHTHOUSES = []; // [v108] { id, x, y, z, opts } built with the shared lighthouse kit (createFoot adds them to the root)
function poi(id, label, x, z, extra = {}) { const p = { id, label, x, z, y: H(x, z), action: null, ...extra }; FOOT_POIS.push(p); return p; }
export const BRIDGE = {};
// [path-fix2] HIGH bridges (areas/hillRound.js): walkable only for whoever is up at deck height. The caller says how high the body is
// (setLayer(feet y) around its ground / blocked queries: physics, walker, followers); null = not up there = the ground below (the valley
// trail runs on under it). { ax, az, bx, bz, L, yaw, half, yAt(u) }.
export const HIGH_BRIDGES = [];
export function setLayer(y) { LAYER = y === undefined || y === null || !isFinite(y) ? null : y; }
// The rail is a finite obstacle. Only its narrow physical crown can catch a
// jump. The outer collision margin must never act as an extra strip of deck.
function bridgeAt(x,z,ly=LAYER){
  const B=BRIDGE;
  if(!B.L)return null;
  const dx=x-B.ax,dz=z-B.az,sn=Math.sin(B.yaw),cs=Math.cos(B.yaw);
  const along=dx*sn+dz*cs,across=dx*cs-dz*sn;
  if(along < -1||along>B.L+1||Math.abs(across)>B.half+.6)return null;
  const y=B.deckY-Math.sin(Math.min(1,Math.max(0,along/B.L))*Math.PI)*B.sag;
  if(ly!==null&&ly<y-2)return null;
  return bridgeBand(B,across,y,ly,along);
}
function bridgeBand(B,across,y,ly,along){
  const dist=Math.abs(across);
  const thorn=B===THORN_BRIDGE;
  const rail=thorn?2.72:B===BRIDGE?1.5:B.half+.25;
  const height=thorn?(along<.45||along>B.L-.45?2.76:1.21):1.115;
  const clear=ly!==null&&ly>=y+.12+height-.001;
  if(dist<=B.half)return {y,inside:true,clear,across,rail,B};
  const outer=dist>rail+.09;
  const onRail=clear&&!outer&&dist>=rail-.09;
  return {y:y+(onRail?height:0),inside:false,clear,outer,across,rail,B};
}
function bridgeBlocked(b,fx,fz){
  if(b.clear)return false;
  if(fx===undefined)return !b.inside;
  const {B,rail,across}=b;
  const prev=((fx-B.ax)*Math.cos(B.yaw)-(fz-B.az)*Math.sin(B.yaw))*Math.sign(across);
  if(b.inside)return prev>rail+.09;
  // Already in a margin after a descent? Leave on the same side.
  return prev<rail ? Math.abs(across)>prev+1e-9 : Math.abs(across)<prev-1e-9;
}
export function highBridgeAt(x, z, ly = LAYER) { if (ly === null || !HIGH_BRIDGES.length) return null;
  for (const B of HIGH_BRIDGES) { const dx = x - B.ax, dz = z - B.az, sn = Math.sin(B.yaw), cs = Math.cos(B.yaw), along = dx * sn + dz * cs, across = dx * cs - dz * sn;
    if (along < -0.6 || along > B.L + 0.6 || Math.abs(across) > B.half + 0.6) continue; const y = B.yAt(along / B.L); if (ly < y - 2) continue;
    return bridgeBand(B,across,y,ly,along); } return null; }
export const DIGS = [];
// [ruins t2003u] BANKSY: "make it a golden v7 pirate". The real V7 male body, frozen in his idle pose, cast in polished gold, on the altar
function goldPirateStatue(root, low) {
  if (typeof document === 'undefined') return;
  const S0 = SKULL, R = Math.PI, lx = 0, lz = -11.95, x = S0.x + Math.cos(R) * lx + Math.sin(R) * lz, z = S0.z - Math.sin(R) * lx + Math.cos(R) * lz;
  const url = low ? 'assets/pirates/pirate_male_v7_crew.glb' : 'assets/pirates/pirate_male_v7_lo.glb';
  import('../pirateGLB.js').then(({ loadPirateGLB }) => loadPirateGLB(url)).then((gl) => {
    const scn = SkeletonUtils.clone(gl.scene), gold = new THREE.MeshStandardMaterial({ color: 0xffc24a, metalness: 1, roughness: 0.28, emissive: 0x4a2c00, emissiveIntensity: 0.55 });
    const clip = (gl.animations || []).find(a => a.name === 'idle') || gl.animations?.[0];
    if (clip) { const mx = new THREE.AnimationMixer(scn); mx.clipAction(clip).play(); mx.update(0.6); }
    scn.traverse(o => { if (o.isMesh) { o.material = gold; o.castShadow = false; o.frustumCulled = false; } });
    scn.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(scn), hgt = bb.max.y - bb.min.y || 1, s = 1.4 / hgt;
    const g = new THREE.Group(); g.name = 'gold_pirate_statue'; scn.scale.setScalar(s); scn.position.y = -bb.min.y * s; g.add(scn);
    g.position.set(x, S0.y + 1.25, z); g.rotation.y = R;
    // [perf v461] frustumCulled is off on the posed skinned body, so it drew from everywhere (23k tris): an LOD hides it past 70 m / 140 m
    const lod = new THREE.LOD(); lod.name = 'gold_pirate_statue_lod'; lod.position.copy(g.position); g.position.set(0, 0, 0); g.rotation.y = 0; lod.rotation.y = R;
    lod.addLevel(g, 0); lod.addLevel(new THREE.Group(), low ? 70 : 140); root.add(lod);
  }).catch(e => console.warn('[ruins] gold statue', e));
}
// A heeled coastal trader at the original cove marker. Keep the broken
// strakes, ribs and keel on a shared set of hull stations, even on Low.
function coveTrader(k,wx,wz,low){
  const edge=0xb58b5c,oak=0x694736,pitch=0x362825,verdigris=0x38605c,iron=0x343535,flax=0xb49363;
  const wood=[0x986943,0x82563c,0x916446,0x996d4e,0x705040,0x906650];
  const timber=i=>wood[Math.abs(i*7+3)%wood.length];
  // Reuse the already-loaded wood, planks, canvas and stone programs.
  // Bake the waterline into local vertex colour only on low wreck pieces:
  // no new global scene shader branch, shader variant or texture.
  const wetColor=new THREE.Color(),wetP=new THREE.Vector3(),wetBox=new THREE.Box3();
  const put=(geo,c,mat=2,m=null)=>{
    const mid=mat===17?15:mat===18?2:mat===19?12:mat===20?3:mat;
    if(typeof c==='number'&&(mat===2||mat===17||mat===18||mat===20||mat===3)){
      const frame=k.stack[k.stack.length-1].clone();if(m)frame.multiply(m);
      geo.computeBoundingBox();wetBox.copy(geo.boundingBox).applyMatrix4(frame);
      if(wetBox.min.y<1.4){
        const tones=Array.from({length:12},(_,i)=>{
          const t=i/11;return wetColor.setHex(c).multiply(new THREE.Color(.34+.66*t,.48+.52*t,.43+.57*t)).getHex();
        });
        const color=p=>{
          wetP.copy(p).applyMatrix4(frame);
          const t=Math.max(0,Math.min(1,(wetP.y+.16)/1.56));
          const u=t*t*(3-2*t);
          return tones[Math.round(u*11)];
        };
        return W(k,geo,color,mid,m,false);
      }
    }
    return W(k,geo,c,mid,m,false);
  };
  const block=(x,y,z,w,h,d,c,rx=0,rz=0,ry=0,mat=2)=>put(box(w,h,d),c,mat,M(x,y,z,ry,rx,rz));
  function spar(a,b,r,c,r2=r,mat=2){
    const start=new THREE.Vector3(...a),axis=new THREE.Vector3(...b).sub(start);
    const g=cyl(r2,r,axis.length(),r<.08?4:low?5:8);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis.clone().normalize()));
    start.addScaledVector(axis,.5);g.translate(start.x,start.y,start.z);put(g,c,mat===2&&Math.abs(axis.y)>.68?17:mat);
  }
  const mix=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u);
  function rope(a,b,sag,r=.041,c=0x544032){
    const n=low?2:4;
    for(let i=0,p=a;i<n;i++){
      const t=(i+1)/n, q=mix(a,b,t);q[1]-=4*t*(1-t)*sag;
      if(low){
        const pos=[];
        for(const d of [[r,0,0],[0,r,r*.5]]){
          const a1=p.map((x,j)=>x-d[j]),a2=p.map((x,j)=>x+d[j]),b1=q.map((x,j)=>x-d[j]),b2=q.map((x,j)=>x+d[j]);
          pos.push(...a1,...b1,...a2,...a2,...b1,...b2,...a2,...b1,...a1,...b2,...b1,...a2);
        }
        const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();put(g,c,0);
      }else spar(p,q,r,c,r,0);
      p=q;
    }
  }
  // Sections are closed clockwise as seen looking aft.
  function plank(sections,c,mat=2){
    const pos=[];
    function quad(a,b,d,e){pos.push(...a,...b,...d,...a,...d,...e);}
    for(let i=1;i<sections.length;i++){
      const pre=sections[i-1],cur=sections[i];
      for(let j=0;j<4;j++)quad(pre[j],pre[(j+1)%4],cur[(j+1)%4],cur[j]);
    }
    quad(...sections[0].slice().reverse());quad(...sections.at(-1));
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();put(g,c,mat);
  }
  const width=z=>3.88-.009*z*z-.039*Math.max(0,z-5)**2;
  const sheer=z=>.0048*z*z+Math.max(0,-z-5)*.096;
  const beam=(z,y)=>Math.max(.13,width(z)*(.99-.026*(y-3.15)**2-.276*Math.max(0,.2-y)));
  const side=(s,z,y,off=0)=>[s*(beam(z,y)+off),y+sheer(z),z];
  function strake(s,z0,z1,y,h,d,c,off=0,split=0){
    const n=Math.max(1,Math.ceil((z1-z0)/(low?6.9:3.5))),frames=[];
    for(let i=0;i<=n;i++){
      const z=z0+(z1-z0)*i/n, u=i===n?split:0;
      const face=[side(s,z,y,off),side(s,z,y,off+d),side(s,z+u,y+h,off+d),side(s,z+u,y+h,off)];
      frames.push(s===1?face:face.reverse());
    }
    plank(frames,c);
  }
  const work=(id,fn)=>k.detail('smugglers-'+id,fn);
  // Preserve the 18 frame and 14 planking selections in old island saves.
  k.at(M(wx,-2.67,wz,.9,.076,.399),()=>{
    for(let i=0;i<9;i++)for(const s of [-1,1]){
      const z=-10.4+i*2.66,pts=[];
      for(const y of (low?[-1.05,.8,2.8,3.85+(i%3===0?.21:.8)]:[-1.05,-.18,.8,2,3.1,3.85+(i%3===0?.21:.8)])){
        pts.push([side(s,z-.144,y,-.22),side(s,z-.144,y,.05),side(s,z+.144,y,.05),side(s,z+.144,y,-.22)].reverse());
        if(s<0)pts.at(-1).reverse();
      }
      plank(pts,i%3?oak:0x7b5336);
    }
    for(let j=0;j<7;j++)for(const s of [-1,1]){
      const y=j*.456-.94;
      strake(s,-11.44,j<5?12.2:-3.15+hash(j,5)*1.55,y,.441,.156,j<4?0x504734:timber(j),.02,j<5?0:.45);
    }
    block(0,-1.14,0,.47,.5,23,pitch);
    spar([0,-.86,10.67],[0,5.62,12.57],.43,oak,.25);
    block(0,5.97,-10.94,5.31,1.64,.27,verdigris);
    const mast=[0,3.23,.8],top=[.58,18.56,3.45];
    spar(mast,top,.46,0x825539,.266);
    spar([0,4,-6.86],[-1.4,8.34,-9.17],.372,oak,.226);
    const centre=mix(mast,top,.872);
    const yard=t=>[centre[0]+t*4.32,centre[1]-t*1.42,centre[2]-t*4.82+.37];
    spar(yard(-1.09),yard(1.08),.132,oak,.104);
    work('shell',()=>{
      if(low){
        for(const s of [-1,1]){
          for(let j=6;j<=12;j++){
            const y=j*.456-.94,c=j===11?verdigris:j===10?pitch:timber(j);
            strake(s,-11.44,j%2?-3.8:-2.7,y,.441,.13,c,.014,.32);
            strake(s,j%2?3.6:2.8,12.24,y,.441,.13,c,.014,-.24);
          }
          strake(s,-11.5,-2.7,4.58,.21,.24,oak,.06);
          strake(s,3.3,12.24,4.58,.21,.24,oak,.06);
          // Remaining stern walls and distinctive green boarding.
          block(s*2.7,6.2,-9,.18,2.2,4.1,verdigris);
          block(s*2.81,6.3,-9.2,.12,1.08,1.52,0x252e2b);
          block(s*2.87,6.28,-9.2,.09,.12,1.64,edge);
          block(s*2.75,7.36,-9,.22,.19,4.17,edge);
        }
        for(const z of [-8,-5,1,5,9])block(0,3.68+sheer(z),z,width(z)*1.80,.25,.29,oak);
        for(const z of [-7.6,6.1,9.7])block(0,3.95+sheer(z),z,Math.max(1.1,width(z)*1.8),.18,2.6,timber(Math.floor(z)));
        block(0,6.12,-11.16,5.28,2.10,.2,0x263130);
        for(const x of [-2.03,-1.02,0,1.02,2.03])block(x,6.15,-11.29,.12,1.92,.15,edge);
        block(0,7.53,-9.3,5.43,.18,4.1,oak);
        spar([0,-.96,10.52],[0,5.94,12.81],.51,oak,.37);
        const bow=[0,6.84,17.32];
        spar([0,4.33,8.37],bow,.27,oak,.13);
        for(const s of [-1,1])rope(side(s,9,3.28),bow,.55,.054);
        return;
      }
      for(const s of [-1,1]){
        for(let j=5;j<13;j++){
          const y=j*.456-.94,c=j===11?verdigris:j===10?pitch:timber(j+(s+1));
          if(j>6)strake(s,-11.44,-3.97+hash(j,s)*1.75,y,.441,.16,c,.013,.81-hash(s,j)*1.61);
          const a=(j===8||j===11?4.3:1.5)+hash(j,s*4)*2;
          strake(s,a,12.24,y,.441,.151,c,.016);
          if(j>6&&j<11&&s===1&&j!==9)strake(s,-2.6,1.26,y,.39,.14,c,-.02,-.66);
        }
        for(const [y,h,d,c] of [[2.83,.23,.28,pitch],[3.11,.089,.25,edge],[4.58,.235,.26,oak],[4.82,.073,.24,edge]]){
          strake(s,-11.5,-2.71,y,h,d,c,.06,.3);
          strake(s,3.56,12.24,y,h,d,c,.06);
        }
        for(let j=0;j<6;j++){
          const z=-9.1+j*3.59;
          if(Math.abs(z)<2)continue;
          const a=side(s,z,2.7,.25);
          spar(a,side(s,z,4.76,.23),.107,iron,.092,0);
          if(!low)for(const y of [2.99,3.62,4.45]){
            const p=side(s,z,y,.32);spar(p,[p[0]+.055*s,p[1],z],.06,0xaf925a,.054,0);
          }
        }
      }
      // Hood ends buried in the stem, a missing hawse plank and a raked
      // forefoot. The keel continues into the reef instead of ending in air.
      for(const s of [-1,1]){
        for(let i=0;i<7;i++){
          const y=1.69+i*.535;
          const frames=[11.52,12.23,12.43+.041*i].map((z,j)=>{
            const w=j===2?.069:beam(z,y)+.066;
            const a=[[s*.02,y,z],[s*w,y,z],[s*w,y+.526,z],[s*.02,y+.526,z]];
            return s>0?a:a.reverse();
          });
          plank(frames,i===5?verdigris:timber(i+3));
        }
      }
      spar([0,-.96,10.52],[0,5.94,12.81],.51,oak,.37);
      for(let j=0;j<3;j++)block(0,4.88+.186*j,12.5,.78,.094,.69,iron,.28,0,0,0);
      // The deck follows the sheer and opens over the collapsed midships hold.
      for(let i=-4;i<=4;i++){
        const x=i*.79;
        function deck(a,b){
          const span=[];
          for(let z=a;z<=b+.001;z+=low?2:1.5){
            const h=sheer(z)+3.96;
            const edge=t=>Math.min(Math.max(t,-width(z)+.08),width(z)-.08);
            if(edge(x+.378)-edge(x-.378)<.05)continue;
            span.push([[edge(x-.378),h,z],[edge(x+.378),h,z]]);
          }
          if(span.length>1){
            const pos=[];
            for(let j=1;j<span.length;j++){
              const [a,b]=span[j-1],[c,d]=span[j];
              pos.push(...a,...c,...b,...b,...c,...d);
            }
            const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();put(g,timber(i+23));
          }
        }
        if(i>0&&i<4){deck(-11,-3+(i%3));deck(3+(i%2),12);}
        else deck(-11,12);
      }
      for(const z of [-8,-5,-2,1,4,7,9])block(0,3.65+sheer(z),z,width(z)*1.89,.32,.3,oak);
      // Close the underwater stern to the last station and add a rudder.
      const stern=[];
      for(const y of [-.96,-.33,.35,1.1,2.2,3.27,4.1]){
        const h=y+sheer(-11.44),w=beam(-11.44,y)+.086;
        stern.push([[-w,h,-11.25],[w,h,-11.25],[w,h,-11.49],[-w,h,-11.49]]);
      }
      plank(stern,oak);
      for(let i=0;i<6;i++)block(0,1.24+.69*i,-11.51,2*beam(-11.44,.006+i*.69),.674,.242,timber(i));
      spar([0,-.56,-11.76],[0,4.94,-11.76],.16,oak);
      block(0,1.31,-12.23,.24,3.09,.94,oak,-.073);
      for(const y of [.31,2.27,3.42])block(0,y,-11.82,.48,.133,.64,iron,0,0,0,0);
      for(const s of [-1,1]){
        for(let j=0;j<5;j++)block(s*2.63,5.12+j*.37,-8.97,.192,.356,4.17,j>2?0x335751:timber(j));
        for(const z of [-10.92,-9.43,-7])block(2.76*s,6.24,z,.23,2.69,.26,oak);
        block(2.75*s,7.32,-9,.24,.18,4.16,edge);
        block(2.75*s,6.94,-9,.27,.135,4.12,pitch);
        block(1.68*s,6.05,-7,1.96,2.25,.18,0x76604b);
        block(.74*s,5.93,-6.9,.19,2.25,.22,pitch);
        block(2.66*s,6.07,-8.33,.46,1.02,1.5,0x273333);
        for(const u of [-.75,-.29,.24,.76])block(s*2.905,6.1,-8.33+u,.104,1.18,.088,edge);
        for(const y of [5.53,6.65])block(s*2.886,y,-8.33,.18,.12,1.7,oak);
      }
      for(let j=-2;j<=2;j++){
        const x=j*1.022;
        block(x,6.24,-11.14,.96,1.27,.19,0x202827);
        for(const dx of [-.48,0,.48])block(x+dx,6.24,-11.28,.075,1.37,.12,edge);
        block(x,6.28,-11.25,.97,.069,.1,0x997149);
      }
      for(const y of [5.39,7,7.39])block(0,y,-11.19,5.84,.17,.32,y===7?pitch:edge);
      for(let i=-6;i<=6;i++){
        const len=i>2?2.15+hash(i,9)*1.26:4.67;
        block(.446*i,7.52,-11.38+len/2,.433,.17,len,timber(i),i>3?.045:0);
      }
      block(0,7.16,-6.96,5.58,.39,.24,oak);
      for(let i=0;i<3;i++)spar([i*.16-1.5,8.1,-9],[-1.67+i*.33,8.55+hash(i,4)*.86,-9.48],.074,edge,.017);
      const bow=[0,6.84,17.32];
      spar([0,4.33,8.37],bow,.27,oak,.13);
      for(const s of [-1,1])rope(side(s,9,3.28),bow,.55,.054);
      rope([0,2,12],bow,.19,.06);
      if(!low)for(let i=0;i<6;i++){
        const a=side(1,-2.27+hash(i,9),1.9+i*.383,.04);
        spar(a,[a[0]+hash(4,i)*.4,a[1]-.57,a[2]+1.37],.115,timber(i),.024);
      }
    });
    work('cordage',()=>{
      for(const t of (low?[.06,.31,.62,.85,.96]:[.06,.103,.31,.62,.76,.85,.895,.96])){
        const r=.495-.19*t;
        spar(mix(mast,top,t),mix(mast,top,t+.011),r,t>.8?flax:iron,r,0);
      }
      for(let j=0;j<4;j++)spar([.46+j*.069,18.41,3.45],[.47+j*.12,18.82+hash(j,3)*.81,3.67],.073,edge,.012);
      for(const s of [-1,1]){
        const b=mix(mast,top,.768),a=side(s,-4.9,4.84,.1),c=side(s,-2.8,4.87,.14);
        rope(yard(s),mix(mast,top,.994),.35,.042);
        rope(a,b,.19,.046);
        rope(c,b,.17,.052);
        rope(yard(s),side(s,s===1?-8:9,4.64),.91,.04);
        if(!low)for(let j=1;j<=12;j++){
          const t=j*.058,aa=mix(a,b,t),cc=mix(c,b,t);
          aa[1]-=.76*t*(1-t);cc[1]-=.68*t*(1-t);
          spar(aa,cc,.028,0x584531,.026,0);
        }
      }
      rope([0,6.84,17.32],mix(mast,top,.97),1,.048);
      rope([-.26,17,3.42],[-1.4,8.31,-9.17],1.9,.059);
      rope([-1.32,8.28,-9.16],[-3.1,4.9,-11.31],.42);
      spar([-.34,5.2,-3.9],[3.6,4.58,2.26],.22,oak,.13);
      // The old sail hangs with gravity, its foot ripped along the seams.
      // Reverse faces share the surface with opposite winding for back-face culling.
      const pos=[],paint=[],normal=[];
      const N=low?11:19,rows=low?3:4;
      const sail=(u,v,len)=>{
        const p=yard(u),drop=len*v;
        p[0]-=.35*drop+Math.sin(v*2.8)*.94+.13*Math.cos(u*27)*v;
        p[1]-=.97*drop+.1;p[2]-=.118*drop+.18*Math.sin(u*19);return p;
      };
      function face(a,b,c,col){
        // Smooth the cloth over the folded panels, including the back.
        for(const s of [1,-1])for(const v of (s===1?[a,b,c]:[c,b,a])){
          pos.push(...v); paint.push(col);
          const r=(v[2]-centre[2])*.92;
          const n=new THREE.Vector3(.78+.125*Math.sin(r),-.16+.12*Math.cos(v[1]),.62-.082*Math.cos(r)).normalize();
          normal.push(s*n.x,s*n.y,s*n.z);
        }
      }
      const end=j=>3.96+1.61*Math.cos(j*4/N)+1.62*hash(j,11)-((j%7===2||j%11===3)?2.19:0);
      for(let i=0;i<N;i++){
        const a=-.967+1.93*i/N,b=a+1.93/N;
        const cut=i/N>.29&&i/N<.47;
        for(let j=0;j<rows;j++){
          if((cut&&j>0)||(i%9===4&&j>rows*.59)||(!low&&(i===25||i===26)&&j===3))continue;
          const u=j/rows,v=(j+1)/rows;
          const A=sail(a,u,end(i)),B=sail(b,u,end(i+1)),D=sail(a,v,end(i)),C=sail(b,v,end(i+1));
          const tint=j===0?0x967553:j===rows-1?0xaf9773:i%4===0?0xd1b688:0xe1c9a3;
          face(A,D,C,tint);face(C,B,A,tint);
        }
        if(!low&&i%4===0)spar(yard(a),sail(a,.097,end(i)),.036,flax);
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
      put(g,(_,i)=>paint[i],19);
    });
  });
  work('shoal',()=>{
    // A fractured tooth shows exactly where the hull stove in.
    for(const [ox,oz,h,w] of [[3.25,-1.51,1.46,1.76],[4.33,-2.48,.49,1.27],
        [3.81,-3.25,.24,.91],[4.42,-1.62,.14,.84],[-3.77,-.87,.35,1.03]]){
      const x=wx+ox,z=wz+oz, floor=H(x,z)-.72;
      const g=jitter(cyl(w*.7,w*1.54,h-floor,7),.14,Math.floor(ox*41));
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        const u=p.getX(i),v=p.getZ(i);
        if(p.getY(i)>0)p.setY(i,(h-floor)*.5+.25*u-.13*v);
      }
      g.computeVertexNormals();
      put(g,0x787269,20,M(x,(h+floor)/2,z,ox));
    }
    // A grounding reef reaches up from the local seabed to the keel.
    for(let i=0;i<(low?1:4);i++){
      const off=i<7?0:(hash(i,2)-.5)*9,t=(i%7-3)*3.18;
      const x=wx+.783*t+.622*off,z=wz+.622*t-.783*off;
      const floor=H(x,z)-1, high=i<7?-2.31:-3.47+hash(i,3)*1.54;
      put(jitter(new THREE.IcosahedronGeometry(1,low?0:1),.17,17+i),0x625f4f,3,
        M(x,floor,z,hash(i,5),0,0,[3.46,Math.max(1,high-floor),3.73]));
    }
  });
  // Ten old deck bays and eight piles retain their editor order. All new
  // shoreward spans use the same solid deck width and height as foot physics.
  const {x,z,y,len,hw}=WRECK_WHARF;
  k.at(M(x,0,z,-Math.PI/4),()=>{
    const step=len/84;
    function board(i){
      const w=hw*2-.016-.07*hash(i,17);
      block(.024*Math.sin(i),y-.099,step*(i+.5),w,.198,step-.016,timber(i),0,0,.004*Math.sin(i),18);
    }
    function post(s,d){
      const px=s*(hw-.063),bx=x+(px-d)*Math.SQRT1_2,bz=z+(px+d)*Math.SQRT1_2;
      const bottom=H(bx,bz)-1.1,top=y+.735+.13*hash(d,s);
      if(low)block(px,(bottom+top)/2,d,.29,top-bottom,.29,oak);else spar([px,bottom,d],[px,top,d],.178,oak,.16);
    }
    for(let i=0;i<10;i++){
      board(i);
      if(i%3===0)for(const s of [-1,1])post(s,1+i*4);
    }
    work('pier',()=>{
      // Closed structural deck with individual top boards. All 74
      // extension boards retain their real dimensions and height without
      // rendering unseen internal plank faces.
      block(0,y-.125,47*step,hw*2-.06,.13,74*step,pitch);
      for(let i=10;i<84;i++){
        const w=hw*2-.016-.07*hash(i,17);
        put(new THREE.PlaneGeometry(w,step-.013).rotateX(-Math.PI/2),timber(i),18,M(.024*Math.sin(i),y,step*(i+.5),.004*Math.sin(i)));
      }
      for(let j=0;j<=9;j++){
        const d=1+4*j;
        block(0,y-.349,d,3.97,.24,.32,oak);
        for(const s of [-1,1]){
          const px=s*(hw-.063);
          if(j%3!==0)post(s,d);
          for(const off of (low?[]:[.37,.50]))spar([px,y+off,d],[px,y+off+.085,d],.183,flax,.18,0);
          if(j<9){
            rope([px,y+.46,d],[px,y+.46,d+4],.238,.045,flax);
            if(j>1&&!low&&j%2===0)spar([px,y-1.58,d],[px,y-.39,d+1.52],.113,oak);
          }
          if(!low)spar([px,y+.13,d],[px,y+.2,d],.176,iron,.176,0);
        }
      }
      for(const s of [-1,1])block(s*1.28,y-.47,len*.5,.25,.54,len,pitch);
      if(!low)for(let i=0;i<84;i+=12)for(const s of [-1,1])block(s*1.32,y+.006,(i+.5)*step,.062,.016,.062,iron,0,0,0,0);
      for(let j=0;j<(low?1:4);j++)put(new THREE.TorusGeometry(.282+.067*j,.038,4,low?12:16),flax,0,M(-.991,y+.045,len-2.78,0,Math.PI*.5));
      spar([-1.68,y-1.21,len-.57],[-1.23,y-.9,len+1.45],.111,oak);
    });
  });
}

export function buildInland(A, low, F, terrainTorches = null, skullRock = null, vault = null, mappedDigs = false) {
  const k = new Kit(); k.ao = (x, y, z) => 0.6 + 0.4 * sm(0, 2.6, y - H(x, z));
  // Lighthouse: banded tower, gallery, optics, and the open stone forecourt.
  KPG = 'lighthouse';
  { const p = poi('lighthouse', 'Lighthouse', ...(COASTM ? CO.t2w(CO.MOLE.lx, CO.MOLE.lz1) : [-556, -236]));
    // [v108] the shared lighthouse kit (island / rock / sandbar): tower + working light, door facing back along the mole
    if (COASTM && PV2) p.y = CO.MOLE_CAP_Y; // flush to the authored flat stone cap, never rewrite saved seabed edits
    const [bx, bz] = COASTM ? CO.t2w(CO.MOLE.lx, CO.MOLE.lz0) : [p.x + 10, p.z], doorYaw = Math.atan2(-(bz - p.z), bx - p.x);
    LIGHTHOUSES.length = 0; LIGHTHOUSES.push({ id: 'lighthouse', x: p.x, y: p.y, z: p.z, opts: { height: 20, style: 'bands', base: 'none', hut: false, yaw: doorYaw, seed: 3, light: true, climbable: COASTM && PV2 } });
    if (COASTM) {
      const [sx,sz]=CO.t2w(CO.ISLET.lx,CO.ISLET.lz),[qx,qz]=CO.t2w(CO.ISLET.lx,CO.ISLET.lz-40);
      poi('sandbar_lh','Sandbar lighthouse',sx,sz);addCirc(sx,sz,5.2);
      LIGHTHOUSES.push(sandbarSpec('sandbar_lh',sx,sz,Math.atan2(-(qz-sz),qx-sx),H));
    }
    for(const s of COAST_LIGHTS){
      poi(s.id,s.name,s.x,s.z,{clear:s.clear});
      addCirc(s.x,s.z,5.2);
      LIGHTHOUSES.push(southLight(H,s));
    }
    addCirc(p.x, p.z, COASTM && PV2 ? 4.7 : 7.4);
  }
  // rope bridge over the gorge: jittered planks, rope rails + hangers, side netting, anchor posts with rope wraps
  { const c = ROPE_BRIDGE.c, deckY = H(c[0], c[1]) + 24, out = (dz) => { let z = c[1]; while (H(c[0], z) < deckY && Math.abs(z - c[1]) < 90) z += dz; return [c[0], z]; };
    const [ax, az] = ROPE_BRIDGE.a || out(-1), [bx, bz] = ROPE_BRIDGE.b || out(1), L = Math.hypot(bx - ax, bz - az)  /* [island-rework] pinned to the live ends (v156: z -103 / -64) so the D3 approach cuts can't move them */, yaw = Math.atan2(bx - ax, bz - az), sag = Math.min(3.5, L * 0.05);
    Object.assign(BRIDGE, { ax, az, bx, bz, L, yaw, deckY, sag, half: 1.35 });
    const p = poi('bridge', 'Rope bridge over the gorge', (ax + bx) / 2, (az + bz) / 2, { deck: deckY });
    const n = Math.round(L / 0.62), cs = Math.cos(yaw), sn = Math.sin(yaw), Y = (t) => deckY - Math.sin(t * Math.PI) * sag;
    if (KP) { KPG = 'bridge'; // Blender pieces: chunky A-frame towers with lanterns, lashed planks, thick hand ropes + hangers + stays (reads at range)
      const rope = (a, b, r) => { const d = b.clone().sub(a), L2 = d.length(); kp(k, 'ropeSeg', new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()), new THREE.Vector3(r, r, L2 + r))); };
      const at = (t, s, up) => new THREE.Vector3(ax + (bx - ax) * t + cs * s * 1.5, Y(t) + up, az + (bz - az) * t - sn * s * 1.5);
      // Append replacement boards last so old kit placements keep their IDs.
      const repairs=[];
      for (let i = 0; i <= n; i++) {
        const t=i/n, pose=plankPose(t,n,L,sag,Y(t),.13);
        const plank=M(ax+(bx-ax)*t,pose.center,az+(bz-az)*t,yaw,pose.pitch,0,[1,1,pose.depth/.50]);
        if(hash(i,9)>.97 && i>3 && i<n-3) repairs.push(plank);
        else kp(k,'bridgePlank',plank);
      }
      const S = 24; for (const s of [-1, 1]) { for (let i = 0; i < S; i++) { rope(at(i / S, s, 1.15), at((i + 1) / S, s, 1.15), 0.085); rope(at(i / S, s, 0.02), at((i + 1) / S, s, 0.02), 0.06); }
        for (let i = 2; i < n - 1; i += 3) { const t = i / n; rope(at(t, s, 0.02), at(t, s, 1.15), 0.03); } }
      for (const [x, z, dir] of [[ax, az, -1], [bx, bz, 1]]) { const tx = x + Math.sin(yaw) * dir * 1.2, tz = z + Math.cos(yaw) * dir * 1.2, ty = H(tx, tz);
        // Dress the baked square glass at both ends of the suspension bridge.
        if(!low)k.detail('bridge_beacon_'+(dir<0?'arrival':'departure'),()=>k.at(M(tx,ty+4.6,tz,yaw),()=>{
          for(const h of [-.263,.265]){
            W(k,box(.524,.065,.518),0x382826,0,M(0,h,0),false);
            W(k,box(.539,.022,.534),0xb98742,0,M(0,h+.021,0),false);
          }
          // Recess the High-tier panes behind the four posts, with
          // ironwork over the baked glass box. Low keeps its original geometry.
          k.add(box(.491,.452,.469),0xffcc70,{m:M(),bucket:'glow',outline:false});
          for(const a of [-1,1]){
            for(const b of [-1,1])
              W(k,box(.059,.49,.061),0x332726,0,M(.234*a,0,.231*b),false);
            W(k,box(.016,.459,.022),0x583719,0,M(.246*a,0,0),false);
            W(k,box(.022,.46,.016),0x583719,0,M(0,0,.238*a),false);
          }
          W(k,cyl(.042,.041,.413,6),0x211914,0,M(0,.639,0),false);
          W(k,cyl(.11,.05,.097,6),0xaf7f41,0,M(0,-.332,0),false);
          W(k,cyl(.108,.389,.201,4),0x396457,0,M(0,.395,0,Math.PI/4),false);
          W(k,cyl(.043,.084,.18,6),0xbd8746,0,M(0,.531,0),false);
        }));
        kp(k, 'bridgeTower', M(tx, ty, tz, yaw,0,0,[2.14/1.85,1,1])); F.push({ x: tx, y: ty + 4.6, z: tz, lamp: true });
        for (const s of [-1, 1]) { const top = new THREE.Vector3(tx + cs * s * 2.14, ty + 5.3, tz - sn * s * 2.14), t0 = dir < 0 ? 0 : 1, tt = dir < 0 ? 0.12 : 0.88;
          rope(top, at(t0, s, 1.15), 0.085); rope(top, at(tt, s, 1.15), 0.06); Object.assign(addCirc(tx + cs * s * 2.14, tz - sn * s * 2.14, 0.4),{ox:tx+cs*s*1.85,oz:tz-sn*s*1.85});
          const back = new THREE.Vector3(tx + cs * s * 1.9 + Math.sin(yaw) * dir * 4, H(tx + cs * s * 1.9 + Math.sin(yaw) * dir * 4, tz - sn * s * 1.9 + Math.cos(yaw) * dir * 4) + 0.2, tz - sn * s * 1.9 + Math.cos(yaw) * dir * 4);
          rope(top, back, 0.07); kp(k, 'bollard', M(back.x, back.y - 0.3, back.z)); } }
      for(const plank of repairs)kp(k,'bridgePlank',plank);
      KPG = 'lighthouse';
    } else {
    for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const pose=plankPose(t,n,L,sag,Y(t),.12);
      const lay=()=>W(k,box(3,.12,pose.depth),hash(i,2)>.5?WOOD_L:0xc28a55,2,
        M(x,pose.center,z,yaw,pose.pitch),false);
      if(hash(i,9)>.96 && i>2 && i<n-2) k.detail('crimson_repair_'+i,lay);
      else lay();
      if (i % 4 === 0) for (const s of [-1, 1]) W(k, cyl(0.035, 0.035, 1.15, 4), 0xc9a36b, 12, M(x + cs * s * 1.45, Y(t) + 0.6, z - sn * s * 1.45), false); }
    for (const s of [-1, 1]) for (const hgt of [1.15, 0.05]) { const pts = []; for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push(new THREE.Vector3(ax + (bx - ax) * t + cs * s * 1.45, Y(t) + hgt, az + (bz - az) * t - sn * s * 1.45)); }
      W(k, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, hgt > 1 ? 0.07 : 0.05, 5), 0xc9a36b, 12, null, false); }
    if (!low) for (const s of [-1, 1]) for (let i = 0; i < n; i += 3) { const t0 = i / n, t1 = Math.min(1, (i + 3) / n), x0 = ax + (bx - ax) * t0 + cs * s * 1.45, z0 = az + (bz - az) * t0 - sn * s * 1.45, x1 = ax + (bx - ax) * t1 + cs * s * 1.45, z1 = az + (bz - az) * t1 - sn * s * 1.45;
      const g = new THREE.CylinderGeometry(0.02, 0.02, 1.0, 3); const a = new THREE.Vector3(x0, Y(t0) + 0.1, z0), b = new THREE.Vector3(x1, Y(t1) + 1.1, z1), d = b.clone().sub(a);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.scale(1, 1, 1); k.add(g, 0xbf9a62, { m: M((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, 0, 0, 0, [1, d.length(), 1]), outline: false, mat: 12 }); }
    for (const [x, z] of [[ax, az], [bx, bz]]) for (const s of [-1, 1]) { const px = x + cs * s * 1.9, pz = z - sn * s * 1.9, py = H(px, pz);
      W(k, cyl(0.24, 0.3, 3.2, 7), WOOD_D, 2, M(px, py + 1.2, pz)); for (let r = 0; r < 3; r++) W(k, cyl(0.31, 0.31, 0.12, 7), 0xc9a36b, 12, M(px, py + 1.8 + r * 0.22, pz), false); addCirc(px, pz, 0.35);
      // The fallback gorge post is on the verge, not the bridge tower.
      terrainTorch(k,F,px+cs*s*.9,py,pz-sn*s*.9,terrainTorches); } } }
  // Skull Peak: weathered limestone relief, recessed sockets and the original walk-in jaw
  { const S0 = SKULL, y = S0.y, p = poi('skullpeak', 'Skull Peak: treasure cave (walk in)', S0.x, S0.z - 6, { clear: 45 });
    const R = Math.PI, toW = (lx, lz) => [S0.x + Math.cos(R) * lx + Math.sin(R) * lz, S0.z - Math.sin(R) * lx + Math.cos(R) * lz];
    KPG = 'skull';
    // The old ornamental cliff spires had no matching physical bodies.
    k.at(M(S0.x, y, S0.z, R), () => {
      const caveArtReady = typeof caveEnvelope === 'function' && typeof cavePigment === 'function' && typeof caveFloorPigment === 'function';
      const stoneGate=!(typeof location!=='undefined'&&/[?&]skullGate=0(?:&|$)/.test(location.search));
      if(stoneGate&&caveArtReady&&skullRock){
        skullRock.gate=createSkullGate(low,SKULL,{value:0},skullRock);
        if(skullSpur)addSkullShelf(THREE,skullRock.gate,skullRock);
        k.pn+=12; // Previous face, seven retired teeth and four cheek pieces.
      }else{
      const indexed = skullRelief(low); skullRock?.add(indexed,true);
      const face = indexed.toNonIndexed(); indexed.dispose();
      const tint = new THREE.Color(), colors = face.attributes.color;
      W(k, face, (_, i) => tint.fromBufferAttribute(colors, i).getHex(), 3, null, false);
      if (caveArtReady) {
      // Seven old tooth pieces are replaced by the continuous stone brow below.
      k.pn += 7;
      } else {
      // The jaw is still the original six-metre doorway. Broken limestone
      // teeth sit above it; the walkable path and blocker rectangles stay put.
      for (let i = -3; i <= 3; i++) {
        const h = [1.28, 1.73, 1.41, 1.83, 1.48, 1.62, 1.16][i+3];
        W(k, jitter(box(1.04+(i&1)*.18,h,1.38), .09,i+6), i&1 ? 0x958b7d : 0xada194, 3,
          M(i*1.39+(i===1?.14:0),7.65-h*.46,5.95+(i&1)*.25, i*.058,0,i*.033),false);
      }
      }
      const cheek = (g, color, xform, sx) => {
        if (!caveArtReady) return W(k,g,color,3,xform,false);
        g.applyMatrix4(xform);
        // Keep the outer half untouched. The legacy broad boulders used to
        // protrude metres into the playable chamber and hide players.
        const pos=g.attributes.position;
        for(let i=0;i<pos.count;i++){
          const x=sx*pos.getX(i);
          if(x<6.96)pos.setX(i,sx*(6.56+.40*Math.exp((x-6.96)/.40)));
        }
        g.computeVertexNormals();
        skullRock?.add(g,true);
        W(k,g,color,3,null,false);
      };
      for (const sx of [-1,1]) {
        cheek(jitter(new THREE.IcosahedronGeometry(5.0,1),.11,sx+4),0x918675,
          M(sx*8.1,3.2,1.6,0,sx*.12,sx*.25,[.98,1.36,1.03]),sx);
        cheek(jitter(new THREE.IcosahedronGeometry(3.9,1),.08,sx+6),0x858174,
          M(sx*10.4,6.9,-1.0,0,sx*.14,sx*.35,[1.19,1.43,1.14]),sx);
      }
      }
      if (caveArtReady) {
      const bakeCave=typeof CAVE_ART.caveBouncedColor==='function' &&
        !(typeof location!=='undefined' && /[?&]caveLight=0(&|$)/.test(location.search));
      const litPos=new THREE.Vector3(), litNrm=new THREE.Vector3();
      const litCave=(g,base,m=null,parent=null)=>{
        if(!bakeCave)return base;
        const tm=parent?(m?parent.clone().multiply(m):parent):m;
        const normalMatrix=tm?new THREE.Matrix3().getNormalMatrix(tm):null;
        const gn=g.attributes.normal, gi=g.index;
        return (p,i)=>{
          litPos.copy(p);if(tm)litPos.applyMatrix4(tm);
          litNrm.fromBufferAttribute(gn,gi?gi.getX(i):i);
          if(normalMatrix)litNrm.applyNormalMatrix(normalMatrix);
          return CAVE_ART.caveBouncedColor(typeof base==='function'?base(p,i):base,litPos,litNrm);
        };
      };
      const litW=(g,c,mat,m,parent=null)=>W(k,g,litCave(g,c,m,parent),mat,m,false);
      const layerCave=typeof CAVE_ART.caveStoneContact==='function' &&
        !(typeof location!=='undefined' && /[?&]caveStrata=0(&|$)/.test(location.search));
      const floorLocal=new THREE.Vector3();
      const layeredWall=layerCave ? p=>CAVE_ART.caveStoneContact(cavePigment(p),p) : cavePigment;
      const layeredFloor=layerCave ? p=>CAVE_ART.caveStoneContact(caveFloorPigment(p),floorLocal.set(p.x,p.y+.08,p.z-3.5),true) : caveFloorPigment;
      k.detail('skull_cave_limestone', () => {
        for (const {g,mid,inside} of caveEnvelope(low,layerCave,SKULL_TUNNELS)) {
          if(vault&&inside){vault.collect(g,'hall');continue;}
          if(!inside)skullRock?.add(g);
          W(k,g,inside?litCave(g,layeredWall):cavePigment,mid,null,false);
        }
        if(vault)return; // the new flagstone deck and treasure replace this dressing
        const floor = caveStone(13,18,{low,horizontal:true,seed:5});
        floor.rotateX(-Math.PI/2); litW(floor,layeredFloor,layerCave&&!low?3:0,M(0,.08,-3.5));
        // Quartz/calcite crystals are embedded near the wall, not cones on pedestals.
        for (const [si,sx,z] of [[0,-1,2.3],[1,1,-.6],[2,-1,-4.8],[3,1,-6.9],[4,-1,-9.7],[5,1,-10.6]]) {
          const x=sx*6.3;
          litW(jitter(new THREE.IcosahedronGeometry(.77,0),.12,si),0x555d59,0,M(x,.15,z,si,0,0,[.8,.58,1.45]));
          for(let j=0;j<(low?3:6);j++){
            const a=j*2.4+si*.7,h=.29+hash(j,si+12)*.72;
            const q=new THREE.CylinderGeometry(.065+.016*(j%2),.12+.022*(j%2),h,5);
            litW(q,p=>p.y>.17?(j%2?0xadc8b6:0x9bcfc4):0x54736f,0,
              M(x-sx*(.15+hash(j,8)*.37),.14+h*.32,z+Math.sin(a)*.55,a,Math.cos(a)*.36,sx*.44));
          }
        }
        // Two stranded strongboxes and small metallic spills replace the nine
        // bright domes. All dressing remains clear of the main altar aisle.
        for(const sx of [-1,1]){
          const chest=M(sx<0&&SKULL_TUNNELS?-5.08:sx*4.2,0,sx<0&&SKULL_TUNNELS?-8.15:-10.7,sx*-.23);
          k.at(chest,()=>{
            litW(box(1.62,.62,.84),0x6b4b34,2,M(0,.35,0),chest);
            litW(box(1.7,.13,.9),0x594332,2,M(0,.91,-.29,0,-.77),chest);
            for(const ex of [-.6,.6])litW(box(.08,.63,.91),0x4f4840,0,M(ex,.35,0),chest);
            litW(box(.16,.2,.04),0x8f7653,0,M(0,.45,.43),chest);
          });
          for(let i=0;i<(low?11:22);i++){
            const a=i*2.399963+sx*.8,r=.24+Math.sqrt(i+1)*.245;
            const gx=sx*3.9+Math.cos(a)*r,gz=-9.45+Math.sin(a)*r*.63;
            litW(cyl(.045+.026*hash(i,4),.065,.018,low?5:7),i%5===0?0xe1bd76:i%2?0xb7985d:0xa28b66,0,
              M(gx,.158+hash(i,19)*.015,gz,a,.045*Math.sin(a),.035*Math.cos(a)));
          }
        }
      });
      if(SKULL_TUNNELS)k.detail('skull_real_tunnel',()=>{
        const oldAO=k.ao;
        const localAO=(x,y,z)=>.78+.22*sm(0,1.9,y-SKULL.y-(CAVE_ART.skullExitFloor?.(SKULL.x-x,SKULL.z-z)??CAVE_ART.skullTunnelFloor(SKULL.z-z)));
        try {
          for(const {g,kind} of CAVE_ART.skullTunnelBuild(low,SKULL_DESCENT)){
            if(vault&&kind!=='cap'){vault.collect(g,kind);continue;}
            k.ao=kind==='cap'?oldAO:localAO;
            if(kind==='cap')skullRock?.add(g);
            W(k,g,p=>CAVE_ART.skullTunnelPigment(p,kind),kind==='cap'||!low?3:0,null,false);
          }
        } finally { k.ao=oldAO; }
        if(vault)return;
        for(const [x,z] of CAVE_ART.SKULL_TUNNEL_LAMPS){
          const y=CAVE_ART.skullExitFloor?.(x,z)??CAVE_ART.skullTunnelFloor(z);
          W(k,cyl(.19,.28,.22,7),0x4e514c,3,M(x,y+.1,z),false);
          W(k,cyl(.055,.09,1.84,7),0x3b3430,0,M(x,y+1.01,z),false);
          W(k,cyl(.22,.09,.17,7),0x8a6242,0,M(x,y+1.98,z),false);
        }
      });
      // Preserve the downstream Build Mode numbering of the old cave props.
      k.pn += 3 + 1 + (low?6:10) + 3 + 1 + 9*(low?4:8) + 8;
      } else {
      // Mixed-cache boot: retain the prior walk-in envelope until all
      // cave art helpers arrive together. The new dressing is cosmetic.
      const room = (w,h,x,y,z,yaw,n) => W(k,caveStone(w,h,{low,seed:n}),0x786f63,3,M(x,y,z,yaw),false);
      room(13,7,0,3.5,-12.5,0,9);
      room(18,7,-6.5,3.5,-3.5,Math.PI/2,2);
      room(18,7,6.5,3.5,-3.5,-Math.PI/2,4);
      { const g=caveStone(13,18,{low,seed:7}); g.rotateX(Math.PI/2); W(k,g,0x544b40,3,M(0,7,-3.5),false); }
      for(const sx of [-1,1]) room(3.5,7,sx*4.75,3.5,5.4,Math.PI,sx+5);
      room(6,1.5,0,6.25,5.4,Math.PI,11);
      { const g=caveStone(13,18,{low,horizontal:true,seed:5}); g.rotateX(-Math.PI/2); W(k,g,0x81766b,3,M(0,.08,-3.5),false); }
      k.pn += (low?6:10) + 9*(low?4:8) + 8;
      }
      // [ruins] THE IDOL ALTAR (BANKSY t1996u): a carved stone altar against the back wall, an empty idol outline + 21 shard sockets, a gold glow
      const buildAltar=()=>k.at(M(0, 0, -11.75), () => { W(k, box(2.6, 0.35, 1.3), 0x7d7264, 3, M(0, 0.18, 0), !vault); W(k, box(2.2, 0.75, 1.0), 0x958a7a, 3, M(0, 0.72, 0), !vault); W(k, box(2.5, 0.16, 1.2), 0xa99e8c, 3, M(0, 1.17, 0), !vault);
        for (const sx of [-1, 1]) { W(k, box(0.34, 1.9, 0.34), 0x8a7f70, 3, M(sx * 1.05, 1.2, -0.2), !vault); k.add(new THREE.SphereGeometry(0.16, 8, 6), 0xffb347, { bucket: 'glow', m: M(sx * 1.05, 2.25, -0.2), outline: false }); }
        W(k, box(0.9, 1.5, 0.12), 0x3a2e22, 0, M(0, 2.0, -0.42), false);   // the dark idol-shaped niche
        // [ruins t2003u] the idol is now a golden V7 pirate statue (goldPirateStatue, loaded after the kit)
        for (let i = 0; i < 21; i++) k.add(new THREE.OctahedronGeometry(0.07, 0), i % 3 ? 0xd9a531 : 0xffcf4a, { m: M(-0.95 + (i % 7) * 0.32, 1.27, 0.12 + Math.floor(i / 7) * 0.16), outline: false, mat: 0 }); });
      if(vault&&k.visualSection){
        const ao=k.ao;k.ao=null;
        try{k.visualSection('skull_altar',buildAltar);}finally{k.ao=ao;}
      }else buildAltar();
      if (!NP) k.pn += 6; // reserve the retired fallback landmark piece IDs
      if(caveArtReady&&SKULL_TUNNELS&&CAVE_ART.skullHallUnderfloor)k.detail('skull_cave_underfloor',()=>{
        W(k,CAVE_ART.skullHallUnderfloor(),caveFloorPigment,0,null,false);
      });

    });
    for (const [lx, lz, sx] of [[-4, -6, 1], [4, -6, -1], [2.6, -11.8, 1]])   /* [ruins] back torch moved off the idol altar */ { const [x, z] = toW(lx, lz); F.push({ x, y: y + 2.4, z, cave: true, flameGain: .58 });
      if(vault){k.pn++;continue;} // retain the old bowl's piece number
      k.detail('skull_cave_braziers', () => { W(k, cyl(.21,.32,.29,7), 0x605c51, 0, M(x, y + .25, z), false); W(k, cyl(.07,.13,2.18,7), 0x453d34, 0, M(x, y + 1.22, z), false); }); W(k, cyl(.31,.14,.21,8), 0x594834, 0, M(x, y + 2.35, z), false); }
    for (const [cx, cz, w, d] of [[-11.5, -2.5, 9, 22], [11.5, -2.5, 9, 22], [0, -19, 32, 12], [-5, 6.2, 4, 2.2], [5, 6.2, 4, 2.2]]) { const [x, z] = toW(cx, cz);
      addBox(x,z,w,d,R,cz===-19?{off:true,retiredSkullRear:true}:SKULL_TUNNELS?{y0:y-.2,y1:y+7.79}:undefined);
    }
    // Follow the actual back wall, not the former spires' broad strip.
    // The back of the hill is free while the room remains closed.
    { const [x,z]=toW(0,-13.15);
      addBox(x,z,14.12,1.32,R,{y0:y-.20,y1:y+7.79,...(SKULL_TUNNELS?{off:true,retiredSkullRear:true}:{})});
      if(SKULL_TUNNELS){
        for(const [a,b] of [[-7.06,-5.72],[-2.48,7.06]]){
          const [x,z]=toW((a+b)/2,-12.84);
          addBox(x,z,b-a,.68,R,{y0:y-.18,y1:y+7.78});
        }
        for(const [a,b] of CAVE_ART.SKULL_TUNNEL_LAMPS){
          const [x,z]=toW(a,b);
          F.push({x,y:y+(CAVE_ART.skullExitFloor?.(a,b)??CAVE_ART.skullTunnelFloor(b))+1.98,z,cave:true,flameGain:.39});
        }
      }
    }
    const [ex, ez] = toW(0, 8); INTERACT.push({ id: 'cave', x: ex, z: ez, r: 4, label: 'TREASURE CAVE · walk in', info: true });
    { const [ax, az] = toW(0, -11.75); addBox(ax, az, 2.6, 1.3, R,SKULL_TUNNELS?{y0:y-.2,y1:y+2.4}:undefined); const [qx, qz] = toW(0, -10.4); INTERACT.push({ id: 'skull_idol_altar', area: 'jungle_ruins', x: qx, z: qz, r: 2.2, label: 'E · IDOL ALTAR · 21 SHARDS' }); }   // [ruins] 21 Idol Shards -> Golden Idol
  }
  KPG = 'cove';
  // Smugglers' Cove. Keep the quest pin and rotated hull exclusion in place.
  { const c=COVES[0],wx=c[0]-8,wz=c[1]+6;
    poi('cove',"Smugglers' cove + shipwreck",wx,wz);
    k.visualSection("smugglers-wreck",()=>coveTrader(k,wx,wz,low));
    addBox(wx,wz,9,26,.9);
    // Salvage sits on the dry strand beside the jetty.
    for(let i=0;i<5;i++){
      const x=293.7+(i%2)*1.73,z=257.2+Math.floor(i/2)*1.58;
      crate(k,M(x,Htri(x,z)-.066,z,hash(i,5)*.39),1.2);
    }
    for(let i=0;i<3;i++){
      const x=300.94+i*1.34,z=266.37+hash(i,6)*.67;barrel(k,M(x,Htri(x,z)-.074,z));
    }
    const cx=304.23,cz=261.73,cy=Htri(cx,cz);
    if(low){
    for(let i=0;i<6;i++){
      const x=cx+Math.cos(i)*.729,z=cz+Math.sin(i)*.729;
      W(k,jitter(new THREE.IcosahedronGeometry(.38,1),.18,i),0x786d64,3,M(x,Htri(x,z)+.1,z),false);
    }
    k.detail('smugglers-hearth',()=>{for(let i=0;i<4;i++)W(k,cyl(.08,.123,1.02,6),0x402b1f,2,M(cx,cy+.127+i*.067,cz,i*1.88,1.51),false);});
    }else{
    // Six original editable beach stones; vary their dressed faces and keep the
    // original ring anchors, footprint budget and material batch.
    for(let i=0;i<6;i++){
      const x=cx+Math.cos(i)*.729,z=cz+Math.sin(i)*.729;
      const stone=jitter(new THREE.IcosahedronGeometry(.38,1),.22,i*2.61);
      stone.computeVertexNormals();
      W(k,stone,[0x766d64,0x68635e,0x92877b,0x746961,0x817970,0x6d655d][i],3,
        M(x,Htri(x,z)+.095,z,i*.93,0,0,[1.03,.66+.08*(i%3),.83+.05*(i%4)]),false);
    }
    k.detail('smugglers-hearth',()=>{
      // Four pentagonal split logs free sixteen faces for a dark ash bed and
      // the small exposed embers. Same total triangle count and same detail ID.
      const bed=new THREE.CircleGeometry(.62,12).rotateX(-Math.PI/2);
      W(k,bed,0x322725,0,M(cx,cy+.055,cz),false);
      for(let i=0;i<4;i++){
        const log=cyl(.09,.124,1.02,5);
        W(k,log,p=>p.y>.35||p.y<-.35?0x241d1a:([0x4a3024,0x654231,0x342923,0x553b2b][i]),2,
          M(cx,cy+.127+i*.067,cz,i*1.88,1.51),false);
      }
      const coal=new THREE.BufferGeometry();
      coal.setAttribute('position',new THREE.Float32BufferAttribute([
        -.32,0,-.1,-.16,0,.1,-.08,.08,-.16, .12,0,.24,.28,0,.21,.18,.07,.06,
        -.04,0,-.28,.16,0,-.24,.06,.07,-.09, -.24,0,.24,-.06,0,.30,-.12,.07,.11
      ],3));coal.computeVertexNormals();
      W(k,coal,p=>p.y>.02?0x9f4220:0x492c23,0,M(cx,cy+.068,cz),false);
    });
    }
    F.push({x:cx,y:cy+.34,z:cz,fire:true});
    Object.assign(addCirc(294.55,258.66,2.29),{ox:290.5,oz:269});
    Object.assign(addCirc(302.28,266.7,1.78),{ox:286.4,oz:277.5});
  }
  // Stable signal and quest anchor at the market entrance. The area
  // loader streams the distillery separately from the permanent island kit.
  poi('gallows', 'Gallows Rum Works', 110, -320, { clear: 34 });
  // Waterfall landmark (the decorative pool boulders are retired).
  KPG = 'falls';
  { const fx = FALLS_CLIFF.x + 6, fz = LAKE.z - LAKE.r + 2; poi('falls', 'Waterfall + lagoon', fx, fz, { clear: 30 });
  }
  KPG = 'digs';
  // beach dig sites: buried chests (interactive, js/island/main.js); static dressing here
  for (const [x0, z0, n] of DIG_HINTS) { const [x, z] = beachNear(x0, z0), y = H(x, z); poi('dig' + n, 'Dig site ' + n, x, z);
    const id='dig'+n, newPool=spotById(id)?.pool===2;
    DIGS.push({ id, x, z, y }); INTERACT.push({ id, x, z, r: 3, label: 'E · DIG', ...(newPool?{scopeFloor:y+.5,yReach:2}: {}) });
    if (!mappedDigs || n === 28) k.pn+=4; // retain the retired soil patch editor slots
  }
  KPG = 'trail';
  // Preserve the original list/order of lamp slots but put the posts on
  // dry verges, including forks where a fixed offset would block a branch.
  for(const path of Object.values(TRAILS)){
    let acc=0;
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i], dx=x-path[i-1][0], dz=z-path[i-1][1], n=Math.hypot(dx,dz);
      acc+=n;if(acc<=45||!n)continue;
      acc=0;
      const ox=x+dz/n*3.2,oz=z-dx/n*3.2;
      if(surveyHeight(ox,oz)<=1||(ox>90&&ox<132&&oz>-342&&oz<-297)||
          (path===TRAILS.A&&A_DEAD([x,z]))||(Math.abs(ox-16)<5&&oz>-106&&oz<-61))continue;
      let tx=ox,tz=oz;
      for(const offset of [4.04,-4.04,4.65,-4.65,5.2,-5.2]){
        const a=x+dz/n*offset,b=z-dx/n*offset;
        if(H(a,b)<1||Math.abs(H(a,b)-H(x,z))>1.38||
          Math.min(Math.abs(crimsonSide(a,b)),Math.abs(doubloonSide(a,b)),
            Math.abs(thornSide(a,b)),waterfallWalkDistance(a,b))<3.77)continue;
        tx=a;tz=b;break;
      }
      if(EAST_SPUR.length&&path===TRAILS.A&&x===300&&z===-150){tx=305;tz=-156;}
      // Retain the two existing trail-lamp editor targets when grading
      // widens their shoulders. Only seat their feet on the new terrain.
      if(COASTM&&path===TRAILS.B){
        if(Math.abs(x-25.13777777777778)<1e-6&&Math.abs(z-519.1407407407407)<1e-6){tx=21.136113299562172;tz=519.6959716870931;}
        if(Math.abs(x-180.54214268102243)<1e-6&&Math.abs(z-344.9547957590203)<1e-6){tx=184.4172658086885;tz=346.09717080489077;}
      }
      // Keep both lamp slots. Avoid the west spur and the steep east cut.
      const portalLamp=SKULL_DESCENT&&path===TRAILS.B&&portalClear(tx,tz);
      if(portalLamp){
        if(tx<24){tx=13;tz=475.4;}
        else {tx=172;tz=385.5;}
      }
      const y=Math.min(H(tx,tz),Htri(tx,tz))-.075;
      // Every trail verge can change when terrain streams or is edited.
      terrainTorch(k,F,tx,y,tz,terrainTorches);
    }
  }
  if(thorn){
    if(!HIGH_BRIDGES.includes(THORN_BRIDGE))HIGH_BRIDGES.push(THORN_BRIDGE);
    k.detail(THORN_BRIDGE.id,()=>buildThornBridge(k,F,low));
    // Use the same lamps as the main loops, tucked behind the stone edge.
    for(const path of [thorn.south,thorn.link,thorn.loop]){
      let distance=path===thorn.loop?22:9;
      for(let i=1;i<path.length;i++){
        const [x,z]=path[i],dx=x-path[i-1][0],dz=z-path[i-1][1],len=Math.hypot(dx,dz);
        distance+=len;
        if(distance<45||!len)continue;
        const offset=path===thorn.loop? -4.2:4.2;
        const a=x+dz*offset/len,b=z-dx*offset/len;
        if(Math.min(Math.abs(thornSide(a,b)),Math.abs(doubloonSide(a,b)))<3.85||
          inStronghold(a,b)||clearSouth(a,b)||Math.abs(H(a,b)-H(x,z))>1.1)continue;
        k.detail('thorn_lamp_'+F.length,()=>terrainTorch(k,F,a,Math.min(H(a,b),Htri(a,b))-.075,b,terrainTorches));
        distance=0;
      }
    }
  }
  poi('gate', 'Town gate (trailhead A + B)', GATE[0], GATE[1]);
  registerAreas({ H, low, surveyHeight, poi, addCirc, addBox, addDeck, retireRockCirc, addHighBridge: (b) => HIGH_BRIDGES.push(b), AREA_DECKS, collidersOff, INTERACT, TRAILS, GATE, STREET, townToWorld }); // [island-rework] eager part of each area (POIs keep the foliage clear)
  for (const [id, ty, up, d0, d1] of [['skullpeak', 14, 2.2, 45, 120], ['gallows', 4, 1.7, 45, 120], ['falls', LAKE.y + 12 - H(-206, -186), 1.7, 60, 150]]) { const q = FOOT_POIS.find(p => p.id === id); q.view = vantage(q, q.y + ty, up, d0, d1); q.ty = q.y + ty; }
  return k;
}
// ---------- assemble ----------
// After registration, all deck, tree and POI footprints are available.
// Sites do not depend on graphics quality, so the same route is clear for
// everyone. Reuse the terrain and time uniform. No additional light sources.
export function crimsonDressing(low,uTime,flames=[]) {
  const group=new THREE.Group();
  group.name='crimson_trail';
  const clear=(x,z)=>openVerge(x,z)&&waterAt(x,z)===null&&areaDeckAt(x,z)===null&&
    !hitCollider(x,z,.96)&&gridBi(TRP_G,x,z)>3.15&&Math.abs(thornSide(x,z))>3.8&&
    !FOOT_POIS.some(p=>Math.abs(p.x-x)<9&&Math.abs(p.z-z)<9&&Math.hypot(p.x-x,p.z-z)<Math.min(8,p.clear||6));
  const sites=pennantSites(CRIMSON_WALK,H,(x,z)=>clear(x,z)&&Math.abs(crimsonSide(x,z))>3.55&&
    !flames.some(p=>Math.hypot(x-p.x,z-p.z)<6));
  for(const p of sites)addCirc(p.x,p.z,.16);
  group.userData.sites=sites;
  group.add(buildCrimsonPennants({sites,low,uTime}));
  group.add(buildCrimsonVerge({path:CRIMSON_WALK,H,low,uTime,
    allow:(x,z)=>grassOK(x,z)&&clear(x,z)&&Math.abs(H(x,z)-Htri(x,z))<.2}));
  return group;
}

// Low disposes the previous grid immediately, so camera sway at the split
// used to rebuild both grids repeatedly. Upgrade at the original distance
// and hold the finer grid slightly longer only when backing away.
export function terrainStep(levels, current, distance, cache) {
  let step = levels[0][1];
  for (let i = 1; i < levels.length; i++) {
    const [edge, coarser] = levels[i];
    const hold = current > 0 && current < coarser ? Math.min(14, edge * .08) : 0;
    if (cache) cache.margin = Math.min(cache.margin, Math.abs(distance - (edge + hold)));
    if (distance < edge + hold) break;
    step = coarser;
  }
  return step;
}

// A horizontal camera move cannot change any radial distance by more
// than its own length. Reuse the last settled selection until an actual
// grid, visibility, drop or skull boundary is reachable. Always finish
// queued terrain work even if the player stops moving after spawn.
export function createTerrainStream({ chunks, low, paceColdChunks, LODS, VIEW_R, build = chunkGeo }) {
  const cache = { margin: 0 };
  let x, z, lastAll, lastFlight, revision, settled = false;
  return function streamTerrain(cam, all, rev, flight = false) {
    if (settled && flight === lastFlight && all === lastAll && revision === rev &&
        ((cam.x === x && cam.z === z) || (cam.x - x)**2 + (cam.z - z)**2 < cache.margin**2)) {
      // Fog culling can temporarily change visible flags between updates.
      let changed = false;
      for (const c of chunks) if (c.mesh.visible !== c.streamVisible) {
        c.mesh.visible = c.streamVisible;
        changed = true;
      }
      return changed;
    }
    // The same low-poly native terrain stays resident with the skull from
    // ordinary sailing distance; high-detail scenery is still never loaded
    // here. 32m grid plus the local 4m support shoulder, at most five chunks.
    const skullDistance = low && !all ? Math.hypot(cam.x - SKULL.x, cam.z - SKULL.z) : Infinity;
    const keepSkullBackdrop = skullDistance < 920;
    cache.margin = Math.abs(skullDistance - 920);
    let chunkBuilds = 0, foliageChunksChanged = false; // [dock-lag]
    let cold = null;
    if (paceColdChunks && !all) {
      const nearest = [], maxD2 = (VIEW_R + 160) ** 2, coldLimit = gfxFlags.compact ? 2 : 3;
      for (const c of chunks) {
        if (c.lod >= 0) continue;
        const d2 = (c.cx - cam.x) ** 2 + (c.cz - cam.z) ** 2;
        if ((d2 > maxD2 && !(keepSkullBackdrop&&c.skullBackdrop)) || (nearest.length === coldLimit && d2 >= nearest[coldLimit-1].d2)) continue;
        let i=nearest.length; while (i && nearest[i-1].d2>d2) i--;
        nearest.splice(i,0,{c,d2}); if (nearest.length>coldLimit) nearest.pop();
      }
      if (nearest.length) cold = new Set(nearest.map(q=>q.c));
    }
    const dropChunkR = VIEW_R + (low ? 90 : 220);
    // A noclip flight can leave the entire chart behind. Extend the native
    // terrain grid past the streaming cutoff. Spend a separate budget
    // here so a distant tile never takes a cold build from the landing site.
    let horizonBudget = paceColdChunks ? 2 : 3, queued = false;
    const horizonStep = low ? 8 : 4;
    for (const c of chunks) { const d = Math.hypot(c.cx - cam.x, c.cz - cam.z) - 160;
      if (!all) cache.margin = Math.min(cache.margin, Math.abs(d - VIEW_R), Math.abs(d - dropChunkR));
      const extended=keepSkullBackdrop&&c.skullBackdrop&&d>VIEW_R;
      if (flight && !all && d > VIEW_R && !extended) {
        if (!c.geos[horizonStep]) {
          if (horizonBudget <= 0) { queued = true; continue; }
          horizonBudget--;
          c.geos[horizonStep] = build(c.ci, c.cj, horizonStep);
        }
        if (!c.mesh.visible || c.lod !== horizonStep) foliageChunksChanged = true;
        c.mesh.geometry = c.geos[horizonStep];
        c.lod = horizonStep;
        c.streamVisible = c.mesh.visible = true;
        if (d > dropChunkR) for (const k of Object.keys(c.geos)) {
          if (+k !== horizonStep) { c.geos[k].dispose(); delete c.geos[k]; }
        }
        continue;
      }
      if (!all && d > VIEW_R && !extended) {
        if(c.mesh.visible)foliageChunksChanged=true;
        c.streamVisible = c.mesh.visible = false;
        if (c.lod >= 0 && d > dropChunkR) {
          for (const g of Object.values(c.geos)) if (g && g !== EMPTY_CHUNK_GEO) g.dispose();
          c.geos = {}; c.lod = -1; c.mesh.geometry = EMPTY_CHUNK_GEO;
        }
        continue;
      }
      let lv = all ? 4 : terrainStep(LODS, c.lod, d, cache);
      if (extended)lv=8;else if (c.urban && lv > 1) lv = 1; // [ground-lowres] paved streets / floors stay on the 4 m grid at every quality
      if (flight) lv = Math.min(lv, horizonStep);
      if (c.lod !== lv) { if (!c.geos[lv] && !all && (c.lod >= 0 ? (chunkBuilds >= 1 || cold) : (cold && !cold.has(c)))) { c.streamVisible = c.mesh.visible = c.lod >= 0; continue; }   // keep cached terrain visible; cold chunks stay hidden until built
        foliageChunksChanged=true;
        if (!c.geos[lv]) chunkBuilds++; c.geos[lv] = c.geos[lv] || build(c.ci, c.cj, lv); c.mesh.geometry = c.geos[lv]; c.lod = lv;
        if (low && !all) { for (const k of Object.keys(c.geos)) if (+k !== lv) { c.geos[k]?.dispose?.(); delete c.geos[k]; } } }
      if(!c.mesh.visible)foliageChunksChanged=true;
      c.streamVisible = c.mesh.visible = true; }
    x = cam.x; z = cam.z; lastAll = all; lastFlight = flight; revision = rev;
    // A swap also changes the hysteresis edge. Measure again next tick.
    settled = !queued && !cold && !chunkBuilds && !foliageChunksChanged;
    return foliageChunksChanged;
  };
}

export function createFoot({ scene, isle, MATS, OUT, low, atlas, uTime, uWaves, renderer, kit = null, nat = null, decorHulls = true, shoreTerrain = null }) { // [Emerly] decorHulls
  const root = new THREE.Group(); root.name = 'foot'; scene.add(root);
  const F = [];                                                  // torch / lamp / fire flame spots
  const NCX = Math.ceil(NX / CH), NCZ = Math.ceil(NZ / CH), chunks = [];
  const skullCi=Math.floor((SKULL.x-X0)/(G*CH)),skullCj=Math.floor((SKULL.z-Z0)/(G*CH));
  const canopyShade=QS.get('forestshade')==='0'||QS.get('treeart')==='0'||QS.get('nature')==='0'
    ?null:createCanopyShade({x:X0,z:Z0,w:NX*G,h:NZ*G,low});
  const terrainMat = groundMaterial(shoreTerrain || MATS.toon, low, SKULL, canopyShade?.uniforms);
  for (let cj = 0; cj < NCZ; cj++) for (let ci = 0; ci < NCX; ci++) {
    const cx = X0 + (ci * CH + Math.min(CH, NX - ci * CH) / 2) * G, cz = Z0 + (cj * CH + Math.min(CH, NZ - cj * CH) / 2) * G;
    let land = false; for (let j = cj * CH; j <= Math.min(NZ, cj * CH + CH) && !land; j += 4) for (let i = ci * CH; i <= Math.min(NX, ci * CH + CH); i += 4) if (Hg[IDX(i, j)] > -8) { land = true; break; }
    if (!land) continue;
    const mesh = new THREE.Mesh(EMPTY_CHUNK_GEO, terrainMat); mesh.receiveShadow = !low; mesh.name = `chunk_${ci}_${cj}`; mesh.visible = false;
    const [tlx0, tlz0] = worldToTown(X0 + ci * CH * G, Z0 + cj * CH * G), [tlx1, tlz1] = worldToTown(X0 + Math.min(NX, ci * CH + CH) * G, Z0 + Math.min(NZ, cj * CH + CH) * G);
    const urban = Math.max(tlx0, tlx1) >= PAVE_TOWN_BB.lx0 && Math.min(tlx0, tlx1) <= PAVE_TOWN_BB.lx1 && Math.max(tlz0, tlz1) >= PAVE_TOWN_BB.lz0 && Math.min(tlz0, tlz1) <= PAVE_TOWN_BB.lz1; // [ground-lowres] keep town chunks on the 4 m LOD (LOW would otherwise use 8 m even at the camera)
    // A five-tile cross keeps the distant summit attached to the mountain
    // and its adjoining shoulders at compact/Low ship sight range.
    const skullBackdrop=low&&Math.abs(ci-skullCi)+Math.abs(cj-skullCj)<=1;
    chunks.push({ ci, cj, cx, cz, mesh, geos: {}, lod: -1, urban, skullBackdrop }); root.add(mesh);
  }
  CHUNKS = chunks; // [terrain-edit] TERRAIN.set rebuilds the touched ones
  // terrain LOD steps by chunk distance (centre - 160 m): High 4 / 8 / 16 / 32 m grid, Low 8 / 16 / 32 m
  const LODS = low ? [[0, 2], [150, 4], [330, 8]] : [[0, 1], [110, 2], [300, 4], [560, 8]], VIEW_R = low ? 560 : 1100;
  // kits: street (world coords) + inland POIs, each a handful of merged meshes
  KP = kit ? {} : null; NK = nat; NP = nat ? {} : null;
  const fm = foliageMat(low, uTime, nat ? nat.cards : null);
  const guildRow = COASTM && PV2 ? createGuildRow(root,low) : null;
  const street = buildStreet(atlas.R, low, F).build(MATS, OUT); street.name = 'foot_street'; root.add(street);
  let streetGravel = null; if (COASTM) { // [v337] BANKSY t1790u: dock-plaza gravel up Hill Street to Fountain (own group, aMat 10)
    const gk = new Kit();
    gk.ao = (x,y,z) => {
      const shade=sm(0,2.6,y-H(x,z));
      // Same ambient occlusion at the common edge as the town kit.
      return 1-(.3+.1*sm(-58,-54,worldToTown(x,z)[1]))*(1-shade);
    };
    const gInfo = buildStreetGravel(gk); streetGravel = gk.build(MATS, OUT); streetGravel.name = 'foot_street_gravel';
    // Match the adjoining quay receiver. The grade doesn't need to cast.
    streetGravel.traverse(o=>{if(o.isMesh && !o.userData.outline)o.receiveShadow=!low;});
    root.add(streetGravel);
    if (typeof console !== 'undefined') console.info('[v337] street gravel', gInfo); }
  const terrainTorches=[];
  const skullRock = CAVE_ART.makeSkullRockIndex?.();
  const vault = SKULL_VAULT ? createVault(low,SKULL_TUNNELS,uTime,SKULL) : null;
  const mappedDigs = !decorHulls; // live Harbor only; standalone art preview keeps its dig demonstrations
  const inland = buildInland(atlas.R, low, F, terrainTorches, skullRock, vault, mappedDigs).build(MATS, OUT); inland.name = 'foot_pois'; root.add(inland);
  if(vault){vault.finish(inland);root.add(vault.root);}
  const lower=SKULL_DESCENT&&createLowerGallery(SKULL_DESCENT,low,uTime,F);
  if(lower)root.add(lower.root);
  const fallsGallery=FALLS_PASSAGE&&createLowerGallery(FALLS_PASSAGE,low,uTime,F);
  if(fallsGallery)root.add(fallsGallery.root);
  let goldStatueStarted = false;
  if (!low) { goldStatueStarted = true; goldPirateStatue(root, low); } // [opt] on mobile/low, lazy-load when approaching Skull Cave
  const fishStreamOn=!!renderer && PV2 && !TRADE_ROW_ON && fishMarketStreamEnabled();
  const coast = COASTM ? buildCoast(atlas.R, low, F, decorHulls, fishStreamOn, terrainTorches).build(MATS, OUT) : null; if (coast) { coast.name = 'foot_coast'; for(const m of coast.children)if(m.userData.visualSection==='hq_producer_shell')m.visible=false; root.add(coast); }
  const tradeRow=coast && PV2 && TRADE_ROW_ON ? createTradeRow(root,low,PV.STREET_Y) : null;
  const fishStream=coast && fishStreamOn ? createFishMarketStream(coast,low,PV.FISH_MARKET.lx,PV.FISH_MARKET.lz,PV.STREET_Y) : null;
  const battery = coast ? BT.createGuns(root, MATS, OUT, low, FORT_WALKIN ? FORT_BATTERY : [], PILLY_BATTERY) : null;
  if (coast && PLAZA_V2_SIGNS) { const sg = PV.buildPlazaSigns(PLAZA_V2_SIGNS); if (sg) root.add(sg); const sh = PV.buildBerthPreview(); if (sh) root.add(sh); } // [Timothy] v2 sign labels (1 draw call)
  if (coast && PLAZA_V2_SIGNS && PV.buildVillagePools) { const vp = PV.buildVillagePools(); if (vp) root.add(vp); } if (coast && PV.buildVillageArt) { const va = PV.buildVillageArt(MATS, OUT, { low, sync: typeof location !== "undefined" && /[?&]villagesync=1/.test(location.search) }); if (va) { root.add(va.group); va.done.then(g => { globalThis.__villageArt = g.userData.build; }); } }   // [village-opt] village art + near-only interiors, built in time slices after the coast // [post-village v3] painted light pools
  if (coast && PLAZA_V2_SIGNS) { const ps = PV.buildPlazaShops((x,z) => streetGravelY(...worldToTown(x,z)), (x,z)=>Math.min(H(x,z),Htri(x,z))); if (ps) root.add(ps); } // [Timothy] Blender storefront models (plazaShops.js; null = blockout shells)
  // kit groups (one merged mesh each, distance-culled): town kit (street, lighthouse, bridge, cove...) + nature kit (skull, rocks)
  const groups = []; let kitN = 0, kitTris = 0, natN = 0, natTris = 0;
  // High: the coast kit group (the waterfront runs ~700 m) is cut into KIT_TILE m tiles so each tile frustum-culls (main + shadow pass)
  // and swaps to its LOD1 twin on its own distance; one 700 m mesh never left LOD0 and drew all of its 170k tris twice. Low: whole groups.
  const KIT_TILE = 250; if (KP && !low) KP = Object.fromEntries(Object.entries(KP).flatMap(([gname, list]) => { const T = {}, X = list.map(e => e[1].elements[12]), Z = list.map(e => e[1].elements[14]);
    if (gname !== 'coast' || Math.max(Math.max(...X) - Math.min(...X), Math.max(...Z) - Math.min(...Z)) < 1.6 * KIT_TILE) return [[gname, list]]; // the trail's small markers stay one mesh
    for (const e of list) { const key = gname + '_' + Math.floor(e[1].elements[12] / KIT_TILE) + '_' + Math.floor(e[1].elements[14] / KIT_TILE); (T[key] = T[key] || []).push(e); }
    return Object.entries(T); }));
  const torchPlacements=new Map(terrainTorches.filter(q=>q.placement).map(q=>[q.placement,q]));
  // Match kitMesh's actual contiguous vertex order, including mixed coast
  // groups, tiled batches, missing templates and the alternate LOD mesh.
  function bindTorchRanges(mesh,list,templates){
    let start=0;
    for(const placement of list){
      const n=templates?.[placement[0]]?.attributes.position.count||0,q=torchPlacements.get(placement);
      if(q&&n)(q.ranges??=[]).push([mesh,start,n]);
      start+=n;
    }
  }
  if (KP) for (const [gname, list] of Object.entries(KP)) { const m = kitMesh(kit, list, 'foot_townkit_' + gname); if (!m) continue; root.add(m); groups.push(m); kitN += list.length; kitTris += m.userData.tris;
    bindTorchRanges(m,list,kit.geos);
    if (!low) { const f = kitMesh(kit, list, 'foot_townkit_' + gname + '_lod1', true); if (f) { f.castShadow = false; f.visible = false; root.add(f); m.userData.far = f; bindTorchRanges(f,list,kit.geos1); } } } // High: LOD1 twin beyond ~170 m
  if (NP) for (const [gname, list] of Object.entries(NP)) { const parts = list.map(([nm, lod, m]) => { const g = nat.get(nm, low ? 1 : lod); return g ? g.clone().applyMatrix4(m) : null; }).filter(Boolean);
    if (!parts.length) continue; const items = new Map(); { let a = 0; parts.forEach((p, i) => { const c = p.attributes.position.count; p.computeBoundingBox(); items.set('n' + i, { key: 'n' + i, name: (list[i]?.[0] || 'plant'), ranges: [[null, a, c]], box: p.boundingBox.clone() }); a += c; }); } // [build-mode] one item per tree / rock
    const g = safeNormals(mergeGeometries(parts, false)); parts.forEach(p => p.dispose()); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, fm); m.name = 'foot_nature_' + gname; for (const it of items.values()) it.ranges[0][0] = m; m.userData.kitItems = items; m.castShadow = m.receiveShadow = !low; m.customDepthMaterial = fm.userData.depth; root.add(m); groups.push(m);
    natN += list.length; natTris += (g.index ? g.index.count : g.attributes.position.count) / 3; }
  const kitM = groups[0] || null; KP = null; NP = null;
  for (const g of [street, inland, coast].filter(Boolean)) g.traverse(o => { if (o.isMesh && !o.userData.outline && o.userData.bucket !== 'glow') { o.castShadow = !low; o.receiveShadow = !low; } });
  // water: shoreline shallows + foam, river + lake flow, waterfall + mist
  // [v348] BANKSY t1829u "there is 2 water types overlapping": foot_shallows (a second, unlit sea sampled in the rotated foot frame on a
  // ~10 m grid) poked flat cyan blotches up through the real ocean's troughs all round the coast. Off by default (&shallows=1 = old look);
  // the game ocean (js/ocean.js) is the ONE sea. River, lagoon lake, waterfall + mist and the swim cove below stay.
  if (SHALLOWS_ON) root.add(shallows(uTime, uWaves, low, heightTexture()));
  const fresh = freshWater(uTime, low); root.add(fresh);
  if (COASTM) root.add(coveWater(uTime, low));                                                     // [Raul] swim cove water
  let top = waterfallHeight(FALLS_CLIFF.x + 6, LAKE.z - LAKE.r - 10); if (!isFinite(top)) top = LAKE.y + 30; const [fall, mist] = waterfall(uTime, Math.max(top, LAKE.y + 20), low); root.add(fall); if (!low) root.add(mist);
  // foliage (instanced, streamed nearest-N around the camera)
  const spots = foliageSpots();
  canopyShade?.update(spots);
  // Match the collision palette to the rendered trunks, even if the optional
  // nature GLB was unavailable. Keep the existing blockout debug path.
  const woodland = QS.get('treeart') === '0' || QS.get('nature') === '0' ? null
    : islandForest({low,ultra:!!gfxFlags.ultra,uTime});
  // Trees and palms already avoid trails/POIs in foliageSpots. Use each
  // rendered trunk's own footprint, not a fixed circle disconnected from art.
  const treeColliders = new Map(), treeStyle = (nat || woodland) ? TREE_STYLE.natural : TREE_STYLE.fallback;
  if (WALK_RULES.trees) {
    for (const kind of ['trees', 'palms']) for (const t of spots[kind]) {
      const [r, height] = trunkSize(kind, t[3], treeStyle);
      treeColliders.set(t, addCirc(t[0], t[2], r, height));
    }
    const B0 = (x, z) => BRIDGE_ENDS.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 14);
    const okAt = (x, z) => trailDist(x, z) > 5 && gridAt(STg, x, z) > 26 && !B0(x, z);
    // Also ignore saved admin moves of these retired built-in circles (no invisible blockers).
    for (const t of spots.removedRocks) if (okAt(t[0], t[2])) retireRockCirc(t[0], t[2]);
  }
  const colliderBucket = (i, j) => HASH.get(i * 4096 + j);
  const rayTrees = (o,d,min,max) => {
    const tree=WALK_RULES.trees ? firstTrunkHit(o,d,min,max,CELL,colliderBucket,H) : null;
    const nearest=towerHit(o,d,min,tree??max)??tree;
    const stockade=strongholdHit(o,d,min,nearest??max)??nearest;
    const scenery=southHit(o,d,min,stockade??max)??stockade;
    return COASTM && FORT_WALKIN ? (fortHit(o,d,min,scenery??max)??scenery) : scenery;
  };
  if (COASTM) root.add(crimsonDressing(low,uTime,F));
  const removeTrees = predicate => {
    const n = removeTreesIn(spots, treeColliders, predicate);
    if (n) { canopyShade?.update(spots); lastP.set(1e9, 0, 0); allDone = false; }
    return n;
  };
  // foliage buckets: [kind(s), geometry, variant (-1 any), r0, r1 (m from the camera), cap, casts shadow]. High: per-variant LOD0 up close,
  // one LOD1 mesh beyond; Low: one LOD1 mesh per kind (4 calls, as before). Procedural fallback (&nature=0): the old blockout shapes.
  const treeDetail = low ? 0 : gfxFlags.ultra ? 50 : 32;
  const treeReach = low ? 210 : 330;
  const treeCheap = budgetTreeMaterial(nat?.cards);
  let BK;
  if (nat) BK = low ? [[['trees'], 'tree0', -1, 0, treeReach, 520, 0], [['palms'], 'palm1', -1, 0, 210, 200, 0], [['ferns'], 'fern', -1, 0, 70, 300, 0], [['rocks', 'cliffs'], 'cliff0', -1, 0, 300, 360, 0]]
    : [[['trees'], 'tree0', 0, 0, treeDetail, 160, 1], [['trees'], 'tree1', 1, 0, treeDetail, 160, 1], [['trees'], 'tree2', 2, 0, treeDetail, 160, 1], [['trees'], 'tree2_far', -1, treeDetail, treeReach, 1700, 0],
       [['palms'], 'palm0', 0, 0, 70, 90, 1], [['palms'], 'palm1', 1, 0, 70, 90, 1], [['palms'], 'palm2', 2, 0, 70, 90, 1], [['palms'], 'palm1_far', -1, 70, 360, 600, 0],
       [['ferns'], 'fern', -1, 0, 120, 1600, 0], [['rocks'], 'rock0', -1, 0, 110, 400, 1], [['rocks'], 'rock1_far', -1, 110, 320, 500, 0],
       [['cliffs'], 'cliff0', -1, 0, 220, 300, 1], [['cliffs'], 'cliff1_far', -1, 220, 620, 600, 0]];
  else { const geo = treeGeos(low); BK = [[['trees'], geo.tree, -1, 0, low ? 210 : 380, low ? 520 : 2400, !low && gfxFlags.ultra], [['palms'], geo.palm, -1, 0, low ? 210 : 380, low ? 200 : 600, !low],
    [['ferns'], geo.fern, -1, 0, low ? 70 : 140, low ? 300 : 2000, 0], [['rocks', 'cliffs'], geo.rock, -1, 0, low ? 160 : 300, low ? 160 : 700, !low]]; }
  BK = BK.map(([kinds, ...rest]) => [kinds.filter(k => k !== 'rocks' && k !== 'cliffs'), ...rest]).filter(([kinds]) => kinds.length);
  // Keep the fern/ground batches and feed the original spot registry into
  // the layered canopy. Unused native tree meshes are never instantiated.
  if (woodland) {
    BK = BK.filter(([kinds])=>!kinds.includes('trees')&&!kinds.includes('palms'));
    BK.unshift(...woodland.batches.map(b=>[[b.kind],b,b.variant,0,b.max,b.cap,+b.shadow]));
  }
  const IM = {}, BUCKETS = BK.map(([kinds, g, v, r0, r1, cap, sh], i) => {
    if (woodland && g?.kind === kinds[0]) {
      const m=woodland.mesh(g);
      m.count=0; m.frustumCulled=false;
      root.add(m); IM[m.name]=m;
      return {kinds,v,r0,r1,cap,m,n:0};
    }
    let geom = typeof g === 'string' ? nat.get(g.replace('_far', ''), g.endsWith('_far') || low ? 1 : 0) : g;
    if (kinds[0] === 'ferns' && nat?.cards) geom = coastalShrub(low);
    const cheapTree = kinds[0] === 'trees' && (low || r0 > 0 || (!nat && !gfxFlags.ultra));
    if (nat && kinds[0] === 'trees') geom = coastCanopy(geom, cheapTree);
    else if (cheapTree) shadeTreeLod(geom);
    if (geom) safeNormals(geom);
    const m = new THREE.InstancedMesh(geom, cheapTree ? treeCheap : fm, cap);
    m.count = 0; m.frustumCulled = false; m.castShadow = !cheapTree && !low && !!sh; m.receiveShadow = !cheapTree && !low;
    m.name = 'foot_' + kinds[0] + '_' + (typeof g === 'string' ? g : i);
    if (!cheapTree && fm.userData.depth) m.customDepthMaterial = fm.userData.depth; root.add(m); IM[m.name] = m; return { kinds, v, r0, r1, cap, m, n: 0 }; });
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
  if (PV.PALM_SPOTS && PV.PALM_SPOTS.length) { const pv = nat ? [0, 1, 2].map(v => low ? nat.get('palm1', 1) : nat.get('palm' + v, 0)) : null, fb = pv && pv.every(Boolean) ? null : treeGeos(low).palm;   // [Emerly] the plaza palms: the nature kit palms (rope bridge ones)
    for (const v of [0, 1, 2]) { const list = PV.PALM_SPOTS.filter(t => t[4] === v), geom = fb || pv[v]; if (!list.length || !geom) continue; safeNormals(geom);
      const m = new THREE.InstancedMesh(geom, fm, list.length); m.name = 'foot_plaza_palm' + v; m.castShadow = !low; m.receiveShadow = !low; if (fm.userData.depth) m.customDepthMaterial = fm.userData.depth;
      list.forEach((t, i) => { const s = 1.05; _q.setFromAxisAngle(_up, t[3]); _s.set(s, s * 1.1, s); _p.set(t[0], t[1] - 0.3, t[2]); _m.compose(_p, _q, _s); m.setMatrixAt(i, _m); });
      m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); root.add(m); } }
  const SC = nat ? { ...treeStyle, ferns: [0.8, 0.9], rocks: [0.7, 2.4], cliffs: [3.2, 4.2] } : { ...treeStyle, ferns: [0.8, 0.9], rocks: [0.8, 2.8], cliffs: [2.0, 3.0] };
  const KINDS = ['trees', 'palms', 'ferns', 'rocks', 'cliffs'], RMAX = Object.fromEntries(KINDS.map(k => [k, Math.max(0, ...BUCKETS.filter(b => b.kinds.includes(k)).map(b => b.r1))]));
  const FARTREE = !(typeof location !== 'undefined' && /[?&]fartree=0(&|$)/.test(location.search));
  const FILL_NEAR = {}, FILL_POOL = []; let fillPi = 0; // [dock-lag] scratch for fill()
  const FILL_PAIR = (d, t, i) => { let q = FILL_POOL[fillPi]; if (!q) q = FILL_POOL[fillPi] = [0, null, 0]; fillPi++; q[0] = d; q[1] = t; q[2] = i; return q; };
  const foliageIndex = makeFoliageIndex();
  const TILE_RULES = low ? TREE_TILE.low : TREE_TILE.high;
  const BUCKETS_BY_KIND = Object.fromEntries(KINDS.map(k => [k, BUCKETS.filter(b => b.kinds.includes(k))]));
  const FAR_BUCKET = BUCKETS_BY_KIND.trees[BUCKETS_BY_KIND.trees.length - 1];
  const CHUNK_BY_ID = new Map(chunks.map(c => [c.ci * NCZ + c.cj, c]));
  const chunkForTree = (x,z) => CHUNK_BY_ID.get(Math.floor((x-X0)/(CH*G))*NCZ+Math.floor((z-Z0)/(CH*G)));
  let tileSource=null, forestTiles=null;
  // A distinct cheap, no-shadow horizon layer; keep the native exact
  // plaza palms and the original close collision-backed tree allocation.
  const horizon=woodland&&FARTREE?createHorizonForest({low}):null;
  if(horizon)root.add(horizon.mesh);
  const renderedTrees=new Set();
  let horizonReady=false, flight=false, flightHeight=0;
  const fillHorizon=(x,z)=>horizon?.fill(spots.trees,chunkForTree,renderedTrees,x,z,flight,flightHeight);

  // Ferns are scenery-only. Unlike the bilinear gameplay height, the
  // shown triangle can drop substantially on an 8/16 m hillside tile.
  // Seat the bottom of the authored card/model instead of its origin.
  const fernBatches=BUCKETS_BY_KIND.ferns;
  const fernGround=new WeakMap();
  for(const b of fernBatches){
    b.m.geometry.computeBoundingBox();
    b.fernBase=b.m.geometry.boundingBox.min.y;
    b.fernSlots=[];
  }
  function fernY(t,base){
    let cache=fernGround.get(t);
    if(!cache){
      cache={tile:chunkForTree(t[0],t[2]),id:-1,y:null};
      fernGround.set(t,cache);
    }
    const mesh=cache.tile?.mesh,geo=mesh?.visible?mesh.geometry:null;
    if(!geo?.index||!geo.attributes.position)return -1000;
    // Only an id is retained, so Low terrain and edited buffers still free.
    if(cache.id!==geo.id){
      cache.y=renderedTreeGround(geo,t[0],t[2]);cache.id=geo.id;
    }
    return cache.y===null?-1000:cache.y-base-.078;
  }
  function refreshFernGround(){
    for(const b of fernBatches){
      const matrix=b.m.instanceMatrix;let dirty=false;
      for(let i=0;i<b.n;i++){
        const slot=b.fernSlots[i];if(!slot)continue;
        const y=Math.fround(fernY(slot.t,slot.base)),index=i*16+13;
        if(matrix.array[index]!==y){matrix.array[index]=y;dirty=true;}
      }
      if(dirty)uploadVegetationPrefix(matrix,b.n);
    }
  }

  function putFoliage(b,k,t,scale=1,groundFern=false) {
    const s = (SC[k][0] + t[3] * SC[k][1]) * scale;
    const tall = k === 'cliffs' ? 1.0 + t[3] * 0.6 : k === 'trees' ? 0.9 + t[3] * 0.3 : 0.9 + t[3] * 0.4;
    _q.setFromAxisAngle(_up, t[3] * 40); _s.set(s, s * tall, s);
    let y;
    if(groundFern){
      const base=b.fernBase*s*tall,slot=b.fernSlots[b.n] ||= {t:null,base:0};
      slot.t=t;slot.base=base;y=fernY(t,base);
    }else y=H(t[0],t[2]) - (k === 'rocks' ? 0.45 * s : k === 'cliffs' ? 0.9 * s : 0.3);
    _p.set(t[0],y,t[2]);
    _m.compose(_p, _q, _s); b.m.setMatrixAt(b.n++, _m);
  }
  function fill(cx, cz, all = false) {
    // Re-bake only when legacy cable/route removal replaces the tree array.
    // The minimap, cover and Walker continue to consume the same unchanged spots.
    if (!all && FARTREE && (nat || woodland) && tileSource !== spots.trees) {
      tileSource = spots.trees;
      forestTiles = bakeTreeTiles(tileSource,TILE_RULES,chunkForTree);
    }
    const outer = !all && forestTiles ? collectTreeTiles(forestTiles,TILE_RULES,cx,cz) : [];
    const held = !all && forestTiles ? forestTiles.stable : null;
    fillPi = 0; renderedTrees.clear();
    for (const b of BUCKETS) b.n = 0;
    for (const k of KINDS) {
      const R = all ? 5000 : RMAX[k], near = FILL_NEAR[k] || (FILL_NEAR[k] = []); near.length = 0;
      foliageIndex.collect(spots[k], cx, cz, R, near, FILL_PAIR, all);
      const bl = BUCKETS_BY_KIND[k];
      for (const [groundDistance,t] of near) {
        // A camera a kilometre above the forest should not draw the dense
        // walk-radius disk directly underneath it.
        const d = flight && horizon?.ready() && k === 'trees'
          ? Math.hypot(groundDistance,flightHeight-t[1]) : groundDistance;
        const v=Math.floor(t[3]*37)%3;
        const b=all ? bl[bl.length - 1] : bl.find(b => d >= b.r0 && d < b.r1 && (b.v < 0 || b.v === v) && b.n < b.cap);
        if (!b || b.n >= b.cap) continue;
        // Within the complete on-foot combat/camera buffer, normal trunks have
        // priority. Distant anchors fill the same batch, never replace close cover.
        if (b === FAR_BUCKET && d > COVER_TREE_RADIUS && b.n + outer.length >= b.cap) continue;
        const anchor = held?.has(t);
        const thin = FARTREE && !all && k === 'trees' && d > 165 && !anchor;
        if (thin && Math.floor(t[3] * 9973) % 2) continue;
        // The horizon cards now fill sparse stands. Keep the planted scale
        // at both boundaries instead of inflating then shrinking by 20%.
        putFoliage(b,k,t,thin && !horizon?.ready() ? 1.2 : 1,k==='ferns'&&!all);
        if(k==='trees')renderedTrees.add(t);
      }
      if (k === 'trees' && !horizon?.ready()) for (const t of outer) {
        if (FAR_BUCKET.n >= FAR_BUCKET.cap) break;
        // Same native no-shadow LOD and 1x trunk scale on both sides of the handoff.
        putFoliage(FAR_BUCKET,k,t);
        renderedTrees.add(t);
      }
    }
    for (const b of BUCKETS) { b.m.count = b.n; uploadVegetationPrefix(b.m.instanceMatrix,b.n); if(b.fernSlots)b.fernSlots.length=b.n; }
    if(all){if(horizon)horizon.mesh.visible=false;}else fillHorizon(cx,cz);
  }
  // Keep the original High wildflowers; the tall triangular grass layer is gone.
  const FCAP = 900, GR = 55;
  const imFlow = low ? null : new THREE.InstancedMesh(shoreWildflowers(),
    grassMaterial(new THREE.MeshToonMaterial({ vertexColors: true, side: THREE.DoubleSide }), uTime), FCAP);
  if (imFlow) { imFlow.count = 0; imFlow.frustumCulled = false; imFlow.name = 'foot_flowers'; root.add(imFlow); }
  const FLC = [0xeed8d1, 0xebd79f, 0xfffae5, 0xe2d2ef, 0xffdbc4].map(h => new THREE.Color(h));
  const flowerMatrixRange={start:0,count:0},flowerColorRange={start:0,count:0};
  function uploadFlowerPrefix(attr,range,n){
    attr.clearUpdateRanges();
    if(n<attr.count){range.count=n*attr.itemSize;attr.updateRanges.push(range);}
    attr.needsUpdate=true;
  }
  function fillFlowers(cx, cz) {
    let n = 0; const C = 1.7, i0 = Math.floor((cx - GR) / C), i1 = Math.floor((cx + GR) / C),
      j0 = Math.floor((cz - GR) / C), j1 = Math.floor((cz + GR) / C);
    for (let j = j0; j <= j1 && n < FCAP; j++) for (let i = i0; i <= i1 && n < FCAP; i++) {
      const r = hash(i * 1.3, j * 0.7); if (r >= 0.04) continue;
      const x = (i + hash(i, j)) * C, z = (j + hash(j, i)) * C;
      if (Math.hypot(x - cx, z - cz) > GR || !grassOK(x, z) || r > 0.75 - 0.4 * fbm(x * 0.03, z * 0.03, 2)) continue;
      const s = 0.7 + hash(i, j * 3) * 0.7;
      _q.setFromAxisAngle(_up, r * 40); _s.set(s, s, s); _p.set(x, H(x, z) - 0.05, z); _m.compose(_p, _q, _s);
      imFlow.setMatrixAt(n, _m);
      imFlow.setColorAt(n, FLC[Math.floor(hash(Math.floor(i / 6), Math.floor(j / 6)) * FLC.length)]);
      n++;
    }
    imFlow.count = n;
    // Every visible slot is refreshed; unused rows and empty batches never draw.
    if(n){
      uploadFlowerPrefix(imFlow.instanceMatrix,flowerMatrixRange,n);
      uploadFlowerPrefix(imFlow.instanceColor,flowerColorRange,n);
    }
  }
  // This optional field uses the exact same already-rendered material as
  // wildflowers. Never introduce a separate custom shader on land entry.
  let meadowWarm=false,meadowWarmXR=false;
  if(imFlow)imFlow.onAfterRender=()=>{if(renderer?.xr?.isPresenting)meadowWarmXR=true;else meadowWarm=true;};
  let meadow=null,meadowModule=null,meadowLoading=false,meadowRev=0,meadowTerrain=-1,meadowCollider=-1,meadowDecks=-1;
  let meadowTiles=null,meadowWeight=null,meadowProbe=null,meadowEligible=0;
  function hideMeadow(){meadow?.hide();meadowEligible=0;}
  function meadowAllow(x,z){return meadowGroundAllowed(x,z,meadowWeight,meadowProbe);}
  function meadowHeight(x,z){
    const tile=chunkForTree(x,z);if(!tile)return null;
    const geo=tile.streamVisible?tile.mesh.geometry:null;meadowTiles.set(tile,geo?.id);
    return geo?.index?renderedTreeGround(geo,x,z):null;
  }
  function updateMeadow(t,opts){
    const w=opts.walker,xr=!!renderer?.xr?.isPresenting;
    if(!gfxFlags.meadow||low||!w||opts.all||!Number.isFinite(w.x+w.y+w.z)||Math.abs(w.y-H(w.x,w.z))>1.25){hideMeadow();return;}
    if(!meadowTiles){meadowTiles=new Map();meadowWeight=new Float32Array(8);meadowProbe={};}
    if(!meadowAllow(w.x,w.z)&&!meadowOutdoorPathAnchor(w.x,w.z,w.y,meadowProbe)){hideMeadow();return;}
    // Wait for an actual draw of the existing flower program and three
    // eligible foot updates. Do not use game time as a loading gate on a
    // stalled renderer, nor wait for unrelated far terrain chunks to swap.
    // Each root still requires a visible live triangle and is invalidated
    // if the relevant tile changes below.
    if(renderer?.isWebGLRenderer&&!(xr?meadowWarmXR:meadowWarm)){hideMeadow();return;}
    if(meadowEligible<3){meadowEligible++;return;}
    if(!meadow){
      if(!meadowModule){if(!meadowLoading){meadowLoading=true;import('./meadow.js').then(m=>{meadowModule=m;}).catch(()=>{});}return;}
      meadow=meadowModule.createMeadow({root,material:imFlow.material,ultra:gfxFlags.ultra,allow:meadowAllow,height:meadowHeight});
    }
    if(meadowTerrain!==TERRAIN.rev||meadowCollider!==ADMIN_COL.ver||meadowDecks!==AREA_DECKS.length){
      meadowTerrain=TERRAIN.rev;meadowCollider=ADMIN_COL.ver;meadowDecks=AREA_DECKS.length;meadowRev++;meadowTiles.clear();
    }else{
      const meadowReach=meadow.coverageRadius(xr)+2; // slope probes and adjacent streamed roots
      for(const [tile,id] of meadowTiles){
        if(Math.abs(tile.cx-w.x)>CH*G*.5+meadowReach||Math.abs(tile.cz-w.z)>CH*G*.5+meadowReach){meadowTiles.delete(tile);continue;}
        if((tile.streamVisible?tile.mesh.geometry?.id:undefined)!==id){meadowRev++;meadowTiles.clear();break;}
      }
    }
    meadow.update(w,t,opts,meadowRev,xr);
  }
  // flames + flickering point lights (High: the nearest few torches get a real light)
  // The landmark belongs to the mountain's streamed terrain. The skull
  // must never float on its own while a distant ship's support chunk is
  // culled or waiting for the compact-device cold-chunk budget.
  const skullTerrainChunk=chunks.find(c=>c.ci===skullCi&&c.cj===skullCj);
  if(skullRock?.gate){skullRock.gate.group.visible=false;root.add(skullRock.gate.group);}
  if(vault)vault.root.visible=false;
  const flames = buildFlames(F, uTime); root.add(flames);
  // Every terrain-bound post uses its actual visible support triangle.
  // Mounted lamps (quay, ramps/parapets, bridges, caves, interiors) keep
  // their authored elevations. No terrain or saved transforms are changed.
  const torchProbe=new THREE.Mesh(), torchTile=torchProbe.geometry;
  const torchRay=new THREE.Raycaster(), torchOrigin=new THREE.Vector3(), torchDown=new THREE.Vector3(0,-1,0), dirtyTorches=new Set();
  const torchChunkKeys=new Map(chunks.map(c=>[c.ci+','+c.cj,c]));
  for(const q of terrainTorches){
    // Probe each corner in its own chunk, including across LOD tile seams.
    q.probes=[[0,0],[-.12,-.12],[.12,-.12],[-.12,.12],[.12,.12]].map(([dx,dz])=>{
      const x=q.x+dx,z=q.z+dz,ci=Math.floor((x-X0)/(G*CH)),cj=Math.floor((z-Z0)/(G*CH));
      return {x,z,chunk:torchChunkKeys.get(ci+','+cj)};
    });
    q.ranges??=[];q.items=[];q.flameGain=F[q.flame].flameGain??1;
    if(!q.placement)for(const key of q.pieces){
      const item=(q.scope==='coast'?coast:inland)?.userData.kitItems.get(key);
      if(item){q.items.push(item);q.ranges.push(...item.ranges);}
    }
  }
  function seatTrailTorches(){
    const ap=flames.geometry.attributes.aP, gain=flames.geometry.attributes.aGain;
    for(const q of terrainTorches){
      if(!q.ranges.length)continue;
      // A deliberate Build Mode transform takes precedence over automated
      // seating. Keep its numeric offset against the original authored base.
      let changed=!q.terrainGeos,manual=false;
      const geos=q.terrainGeos??=[],overrides=q.overrides??=[];
      for(let i=0;i<q.probes.length;i++){
        const p=q.probes[i],g=p.chunk?.mesh.visible?p.chunk.mesh.geometry:null;
        if(geos[i]!==g){geos[i]=g;changed=true;}
      }
      for(let i=0;i<q.items.length;i++){
        const cur=q.items[i].cur;manual||=!!cur;
        if(overrides[i]!==cur){overrides[i]=cur;changed=true;}
      }
      if(!changed)continue;
      let floor=Infinity;
      if(!manual&&geos[0])for(let i=0;i<geos.length;i++){
        const g=geos[i];if(!g)continue;
        const {x,z}=q.probes[i];
        torchProbe.geometry=terrainProbeGeometry(g,x,z,torchTile);
        torchRay.set(torchOrigin.set(x,1000,z),torchDown);
        const hit=torchRay.intersectObject(torchProbe,false)[0];
        if(hit)floor=Math.min(floor,hit.point.y);
      }
      // Do not render orphan props before their support is streamed. Once
      // present, re-seat both mesh LODs, outline and flame at the same Y.
      const shown=manual||Number.isFinite(floor),next=manual?q.authoredY:shown?floor-.08:-100,dy=next-q.y;
      const flame=F[q.flame],head=q.items.at(-1)?.cur;
      flame.flameGain=shown&&!head?.h?q.flameGain:0;
      gain.setX(q.flame,flame.flameGain);gain.needsUpdate=true;
      if(Math.abs(dy)>=1e-5){
        q.y=next;
        const hiddenRanges=new Set(q.items.filter(item=>item.cur?.h).flatMap(item=>item.ranges));
        for(const range of q.ranges){
          const [body,start,n]=range,p=body.geometry.attributes.position;
          if(!hiddenRanges.has(range)){
            for(let i=start;i<start+n;i++)p.setY(i,p.getY(i)+dy);
            dirtyTorches.add(body.geometry);
          }
          // Keep the editor's memoized untransformed positions in sync, so
          // selecting/resetting a post after a LOD swap cannot restore stale Y.
          if(range.orig)for(let i=1;i<range.orig.length;i+=3)range.orig[i]+=dy;
        }
        for(const item of q.items){item.box.min.y+=dy;item.box.max.y+=dy;}
      }
      flame.x=q.x+(manual?(head?.dx||0):0);
      flame.y=next+2.75+(manual?(head?.dy||0):0);
      flame.z=q.z+(manual?(head?.dz||0):0);
      ap.setXYZ(q.flame,flame.x,flame.y+.1,flame.z);ap.needsUpdate=true;
    }
    for(const geo of dirtyTorches){geo.attributes.position.needsUpdate=true;geo.computeBoundingSphere();if(geo.boundingBox)geo.computeBoundingBox();}
    dirtyTorches.clear();
  }
  // [v108] lighthouses (shared kit): one merged body + lens / glass / beam / flare each; High: the island one adds ONE point light
  const realLights = !low && new URLSearchParams(location.search).get('islandlights') === '1';
  const lhs = LIGHTHOUSES.map((L, i) => { const g = buildLighthouse({ ...L.opts, low, light: L.opts.light && realLights }); g.position.set(L.x, L.y, L.z); g.userData.phase = i * 2.1; g.name = 'lighthouse_' + L.id; root.add(g); return g; });
  const pierMats=DOCKS_KIT?.mats;
  const updatePools=realLights?null:quayLight(root,F,[MATS.toon,terrainMat],low,
    [pierMats?.wood,pierMats?.nearWood,pierMats?.solid,BATTERY_KIT?.mat]);
  const lights = []; if (realLights) for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xffa64a, 0, 16, 1.6); root.add(l); lights.push(l); }
  // Collectible shoreline animals are mounted with the island goods system.
  const flocks=[];
  function flock(distant,x,y,z){
    const group=new THREE.Group(),birds=buildBirds(distant,uTime);
    group.position.set(x,y,z);group.add(birds);root.add(group);flocks.push(birds);
  }
  flock(low,TOWN.x+40,4,TOWN.z-30);
  if(!low)flock(true,SKULL.x,50,SKULL.z);
  // dig sites: mound -> dig -> chest rises + lid opens (local only, no rewards backend)
  // Ordinary caches (including retired historical ones) only exist visually
  // when this player holds a matching map. This avoids eagerly building
  // 54 hidden mounds/chests at Harbor join and leaves old beaches clear.
  const digs = DIGS.map(d => ({ ...d, mapped:mappedDigs && d.id!=='dig28', wanted:!mappedDigs || d.id==='dig28', t:-1 }));
  function mountDig(d){
    if(d.grp)return;
    d.y=H(d.x,d.z);
    const c=createDigSite(d,terrainMat,low,chunks,TERRAIN,H,sampleSeabedPaint);
    root.add(c.grp);Object.assign(d,c);
  }
  for(const d of digs){
    if(d.wanted)mountDig(d);
    if(d.mapped){const q=INTERACT.find(q=>q.id===d.id);if(q)q.hidden=()=>!d.wanted;}
  }
  function setDigMaps(ids){
    const held=new Set(ids);
    for(const d of digs)if(d.mapped){
      d.wanted=held.has(d.id);
      if(d.grp)d.grp.visible=d.wanted||d.t>=0;
    }
  }
  const areas = createAreas({ root, MATS, OUT, low, uTime, H, waterfallHeight }); // [island-rework] lazy area meshes
  let lastP = new THREE.Vector3(1e9, 0, 0), lastG = new THREE.Vector3(1e9, 0, 0), allDone = false; const GROUP_R = low ? 260 : 900;
  const lightPick = new THREE.Vector3();
  // An empty chunk has lod=-1; the normal LOD swap guard does not cover its first build.
  // On Apple touch Low, admit a few nearest cold chunks per render tick.
  const paceColdChunks = low && typeof navigator !== 'undefined'
    && (gfxFlags.compact || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (/\bMacintosh\b/i.test(navigator.userAgent) && (navigator.maxTouchPoints || 0) > 1));
  const streamTerrain = createTerrainStream({ chunks, low, paceColdChunks, LODS, VIEW_R });
  let foliageTerrainRev = TERRAIN.rev;
  function update(cam, t, opts = {}) {
    for(const birds of flocks)birds.userData.tick(t,cam,H);
    guildRow?.update(cam,t,!!opts.all);
    const all = !!opts.all;
    skullRock?.gate?.update(cam,all,uTime.value);
    tradeRow?.update(cam,t,all);
    if (!all && fishStream && opts.viewCamera) fishStream(cam,opts.viewCamera);
    // Ground edits can arrive after construction, or while the camera stands still.
    if (foliageTerrainRev !== TERRAIN.rev) {
      foliageTerrainRev = TERRAIN.rev;
      lastP.set(1e9, 0, 0); lastG.set(1e9, 0, 0); allDone = false;
    }
    const nextFlight = !all && !!opts.noclip;
    const modeChanged = nextFlight !== flight;
    flight = nextFlight;
    flightHeight = flight ? cam.y : 0;
    const foliageChunksChanged = streamTerrain(cam, all, foliageTerrainRev, flight);
    if(skullRock?.gate)skullRock.gate.group.visible=!!skullTerrainChunk?.mesh.visible;
    if(vault)vault.root.visible=!!skullTerrainChunk?.mesh.visible;
    if (all) { if (!allDone) { fill(0, 0, true); for (const b of BUCKETS) if (b.kinds.includes('ferns') || b.kinds.includes('rocks')) b.m.count = 0; if (imFlow) imFlow.count = 0; allDone = true; lastP.set(1e9, 0, 0); } }
    else { allDone = false;
      const ready=!!horizon?.ready(), changed=ready!==horizonReady;
      horizonReady=ready;
      const refill=cam.distanceTo(lastP)>6||changed||modeChanged;
      if (refill) { fill(cam.x, cam.z); lastP.copy(cam); }
      // Cold terrain can finish streaming under a stationary ship.
      else if(foliageChunksChanged&&ready)fillHorizon(cam.x,cam.z);
      if(foliageChunksChanged&&!refill)refreshFernGround();
      if (imFlow && cam.distanceTo(lastG) > 4) { fillFlowers(cam.x, cam.z); lastG.copy(cam); } }
    for (const b of BUCKETS) b.m.visible = b.m.count > 0; if (imFlow) imFlow.visible = imFlow.count > 0; // an empty InstancedMesh still costs a call (+1 per shadow pass)
    if(gfxFlags.meadow||meadow)updateMeadow(t,opts);
    for (const g of groups) { const bs = g.geometry.boundingSphere, d = Math.hypot(bs.center.x - cam.x, bs.center.z - cam.z) - bs.radius, on = all || d < GROUP_R, far = g.userData.far;
      if (far) { const useFar = all || d > (g.visible ? 178 : 170); g.visible = on && !useFar; far.visible = on && useFar; } else g.visible = on; }
    vault?.update(cam,all);
    lower?.update(cam,all);
    fallsGallery?.update(cam,all);
    if (!goldStatueStarted && ((cam.x - SKULL.x) ** 2 + (cam.z - SKULL.z) ** 2 < 140 * 140 || all)) { goldStatueStarted = true; goldPirateStatue(root, low); }
    if (terrainTorches.length) seatTrailTorches();
    if (lights.length) {
      const K = lights.length, maxD2 = 90 * 90;
      if (!lightPick._n || cam.distanceToSquared(lightPick) > 0.25) {
        lightPick.copy(cam); lightPick._n = true;
        const bestD = lightPick._d || (lightPick._d = new Float64Array(K));
        const bestF = lightPick._f || (lightPick._f = new Array(K));
        bestD.fill(maxD2); bestF.fill(null);
        for (let fi = 0; fi < F.length; fi++) {
          const f = F[fi], d2 = (f.x - cam.x) ** 2 + (f.z - cam.z) ** 2;
          if (d2 >= bestD[K - 1]) continue;
          let pos = K - 1;
          while (pos > 0 && d2 < bestD[pos - 1]) { bestD[pos] = bestD[pos - 1]; bestF[pos] = bestF[pos - 1]; pos--; }
          bestD[pos] = d2; bestF[pos] = f;
        }
      }
      const bestF = lightPick._f;
      for (let i = 0; i < K; i++) {
        const l = lights[i], f = bestF[i];
        if (!f) { l.intensity = 0; continue; }
        l.position.set(f.x, f.y + 0.6, f.z);
        l.intensity = (f.fire ? 30 : 18) * (f.flameGain ?? 1) * (0.85 + 0.15 * Math.sin(t * 13 + i * 1.7) + 0.08 * Math.sin(t * 23 + i));
      }
    }
    for (const g of lhs) tickLighthouse(g, t, opts.camW || cam, opts.storm || 0);
    areas.update(cam, t, all, flight);
    updatePools?.(cam,t);
    // Distant castle proxies carry their own simple gun silhouettes.
    if(battery){
      for(const m of battery.roofBatch)m.visible=areas.fortDetailed;
      for(const m of battery.islandBatch)m.visible=areas.islandBatteryVisible;
    }
    for (const d of digs) {
      if(d.wanted&&!d.grp&&Math.hypot(cam.x-d.x,cam.z-d.z)<65)mountDig(d);
      if(d.grp?.visible)d.show(d.t<0?-1:Math.max(0,t-d.t),opts.walker||cam);
    }
  }
  // gameplay hooks (world coords): solid props, water / slope / bridge rules, interact points
  // The same relief function supports the walker through both shovel strokes.
  function moundAt(x,z,h){
    for(const d of digs){
      if(!d.grp?.visible)continue;
      const dx=x-d.x,dz=z-d.z;
      if(Math.abs(dx)>2.37||Math.abs(dz)>2.37)continue;
      h+=digRise(dx,dz,d.sand.seed,d.sand.cut);
    }
    return h;
  }
  function skullRockFloor(x,z,terrain){
    if (!skullRock || !Number.isFinite(LAYER) || !skullClose(x,z)) return terrain;
    const [a,b]=skullLocal(x,z);
    return Math.max(terrain,SKULL.y+skullRock.top(a,b,LAYER-SKULL.y+.48));
  }
  function skullRockBlocks(x,z,fx,fz){
    if (!skullRock || !Number.isFinite(LAYER) || !skullClose(x,z)) return false;
    const y=LAYER-SKULL.y,[a,b]=skullLocal(x,z);
    const intersects=(u,v)=>{
      if(!skullRock.overlaps)return skullRock.contains(u,y+.55,v)||skullRock.contains(u,y+1.18,v);
      // A genuine upper surface inside the existing step limit supports
      // your feet; it is not an obstruction. Otherwise test the full body
      // span, including thin rock between the former two sample heights.
      const floor=Math.max(y,skullRock.top(u,v,y+.48));
      return skullRock.overlaps(u,v,floor+.035,floor+1.60);
    };
    if(!intersects(a,b))return false;
    if(!Number.isFinite(fx)||!Number.isFinite(fz))return true;
    return !intersects(...skullLocal(fx,fz)); // permit recovery if an edit already enclosed the player
  }
  function curvedTreadAt(x,z) {
    if(x<-440||x>-400||z<-132||z>-90)return null;
    const deck=decksNear(x,z).find(d=>d.id==='rb_climb'&&!d.off);
    return deck?.visualTread?.(x,z) ?? null;
  }
  function batteryTreadAt(x,z) {
    if (!COASTM || x < -644.001 || x > -635.999 || z < 31.999 || z > 84.001) return null;
    return BT.stairTreadAt(...worldToTown(x,z));
  }
  const VROAD = !!(COASTM && PV.VILLAGE_ON && PV.villageRoadY);   // [village-opt] false in production (village paused)
  function groundAt(x, z, contact=null) { const cap=fortMantleFloor(x,z,LAYER);if(cap!==null)return cap;const cave=skullTunnelGround(x,z,LAYER);if(cave!==null)return cave;const hb = highBridgeAt(x, z); if (hb && !hb.outer) return hb.y + 0.12; const b = bridgeAt(x, z); if (b && !b.outer) { if (contact&&b.inside) { const apron=ropeApronContact(x,z); if (apron!==null) { contact.y=apron; return apron; } } return b.y + 0.12; } const ad = AREA_DECKS.length ? areaDeckAt(x, z, contact) : null; if (ad !== null) return ad; // [island-rework] area decks (docks, stairs, ramps, ramparts) ARE the floor
    const tread = batteryTreadAt(x,z);
    // Raised or lowered earth never takes away the real stone treads.
    if (tread !== null) return tread;
    const mole = mainMoleDeckAt(x, z); if (mole !== null) return mole;
    const h0 = H(x, z), w = COASTM ? Math.max(BA.onPath(...CO.w2t(x, z)), inSummit(x,z)&&editedGroundAt(x,z)?1:0) : 0; // [Emerly] battle-area paths: walk on the drawn triangles
    let h = moundAt(x, z, w > 0 ? h0 + (Htri(x, z) - h0) * w : h0); const c = coveDeckAt(x, z); if (c !== null && c > h) h = c;
    if (VROAD) { const t = CO.w2t(x, z), ry = PV.villageRoadY(t[0], t[1]); if (ry !== null && ry > h) h = ry; }   // [village-opt] stand ON the graded village roads (QA flag only)
    return skullRockFloor(x,z,h); }
  const DECK_STEP = 0.6; // [island-rework] the biggest step up onto / along an area deck (stair treads are <= 0.25)
  // [Raul] foot physics (BANKSY "fall off cliffs" + "float / swim"): you may now walk OFF any ledge (js/onfoot/physics.js drops you
  // with gravity) and into water (deeper than chest height = swim at the surface). Uphill keeps the v105 grade limit; out of the
  // water you can pull yourself up onto anything up to FOOT_SWIM.climb above the surface (shore rocks, the lake rim, low jetties).
  function blocked(x, z, fx, fz) { if (ADMIN_COL.nocs.length && nocAt(x, z)) return false; /* [v346] owner PASS ZONE carves every check (props, rails, slopes, sea limit) */
    const falls=FALLS_PASSAGE?.block(x,z,fx,fz,LAYER);
    if(falls!=null)return falls;
    if(skullDressingBlocks(x,z,fx,fz,LAYER))return true; const under=skullTunnelBlock(x,z,fx,fz,LAYER);if(under!==null)return under||hitCollider(x,z); if(skullRockBlocks(x,z,fx,fz))return true;
    const bridge=highBridgeAt(x,z)??bridgeAt(x,z);
    if(bridge){
      if(bridgeBlocked(bridge,fx,fz))return true;
      if(!bridge.outer)return false;
    }
    if (hitCollider(x, z, .45, fx, fz)) return true; const h = H(x, z);
    const i = Math.round((x - X0) / G), j = Math.round((z - Z0) / G); if (i < 1 || j < 1 || i >= NX || j >= NZ) return true;
    const surf = waterAt(x, z); if (surf !== null && seaLimit(x, z, h, surf)) return true;       // open sea / the berths stay off limits
    if (fx === undefined) return false;
    if(tops.at(x,z,LAYER))return false; // solid sides and owner edits were checked above
    const d = Math.hypot(x - fx, z - fz); if (d < 1e-4) return false;
    if (coveTower(fx, fz) && coveDeckAt(x, z) === null) return true;                               // the diving tower's rails (dive off the board)
    const to = groundAt(x, z), fromG = groundAt(fx, fz), fs = waterAt(fx, fz), fromS = fs !== null && fs - fromG > FOOT_SWIM.depth ? fs - FOOT_SWIM.float : fromG;
    const toS = surf !== null && surf - to > FOOT_SWIM.depth ? surf - FOOT_SWIM.float : to, rise = toS - fromS;
    if (rise <= 0.02) return false;                                                                  // level / down: walk on, or drop off the edge (gravity)
    // A jump onto a stair or platform can already clear the destination.
    // Never compare the valley under an airborne player to the next tread.
    if (LAYER!==null && LAYER>=toS-.015 && LAYER>fromS+.06 && areaDeckAt(x,z)!==null) return false;
    if (fs !== null && fs - fromG > 0.5 && toS <= fs + FOOT_SWIM.climb) return false;              // climbing out of the water
    if (mainMoleDeckAt(x, z) !== null || mainMoleDeckAt(fx, fz) !== null) {
      // At the timber seam groundAt on the dock side is the seabed.
      // A walker already on the last plank approaches from deck height.
      if(LAYER!==null && Math.abs(LAYER-MOLE_BOARD_Y)<.13){
        const [lx,lz]=worldToTown(fx,fz);
        if(lx>=99 && lx<=100 && lz>=0 && lz<=8)return toS-LAYER>FOOT_SWIM.step;
      }
      return rise>FOOT_SWIM.step;
    }
    if (batteryTreadAt(x,z) !== null || batteryTreadAt(fx,fz) !== null) return rise > FOOT_SWIM.step;
    const cd = coveDeckAt(x, z); if (cd !== null && cd >= h) return rise > FOOT_SWIM.step;          // onto the cove jetty: steps only
    if (AREA_DECKS.length) { if (areaDeckAt(x, z) !== null) return rise > DECK_STEP;                  // [island-rework] onto / along an area deck: steps only
      if (areaDeckAt(fx, fz) !== null && rise <= DECK_STEP) return false; }                         // deck -> ground
    if (coveDeckAt(fx, fz) !== null && rise <= FOOT_SWIM.step) return false;                       // jetty -> sand
    const ux = (x - fx) / d, uz = (z - fz) / d, e = Math.max(d, 0.1), g = (to - groundAt(x - ux * e, z - uz * e)) / e;   // [ground-lowres] grade of the WALK surface (decks / roads / floors), not the raw 4 m terrain which can still interpolate a shared-wall hill through a lower room
    return g > WALK_RULES.slope; }
  function whyBlocked(x, z, fx, fz) { if (ADMIN_COL.nocs.length && nocAt(x, z)) return '';
    const falls=FALLS_PASSAGE?.block(x,z,fx,fz,LAYER);
    if(falls!=null)return falls?'waterfall cave':'';
    if(skullDressingBlocks(x,z,fx,fz,LAYER))return 'skull treasury'; const underground=skullTunnelBlock(x,z,fx,fz,LAYER);if(underground!==null)return underground||hitCollider(x,z)?'cave rock':''; if(skullRockBlocks(x,z,fx,fz))return 'cave rock';
    const bridge=highBridgeAt(x,z)??bridgeAt(x,z);
    if(bridge){
      if(bridgeBlocked(bridge,fx,fz))return 'rail';
      if(!bridge.outer)return '';
    }
    if (hitCollider(x, z, .45, fx, fz)) return 'prop'; const h = H(x, z);
    if (AREA_DECKS.length && areaDeckAt(x, z) !== null) return blocked(x, z, fx, fz) ? 'deck step' : '';
    const i = Math.round((x - X0) / G), j = Math.round((z - Z0) / G); if (i < 1 || j < 1 || i >= NX || j >= NZ) return 'edge';
    const surf = waterAt(x, z); if (surf !== null && seaLimit(x, z, h, surf)) return 'sea'; return blocked(x, z, fx, fz) ? 'slope' : ''; }
  function nearInteract(x, z) { let best = null, bd = 1e9; for (const q of INTERACT) { const d = Math.hypot(q.x - x, q.z - z); if (d < q.r && d < bd && !(q.used) && !q.hidden?.()) { bd = d; best = q; } } return best; }
  function rearm(id) { const d = digs.find(d => d.id === id); if (d?.grp) { d.t = -1; d.show(-1); d.grp.visible=d.wanted; }
    const q = INTERACT.find(q => q.id === id); if (q) q.used = false; } // [v122] a dug site fills back in: another map can point here
  function activate(q, t) { if (q.id.startsWith('dig')) { const d = digs.find(d => d.id === q.id); if (d?.wanted && d.t < 0) { mountDig(d);d.t = t; q.used = true;q.soilColor=d.sand.soilColor; } return 'dig'; } return q.id; }
  const stats = { buildMs: BUILD_MS, chunks: chunks.length, trees: spots.trees.length, palms: spots.palms.length, ferns: spots.ferns.length, rocks: spots.rocks.length, torches: F.length, kitPieces: kitN, kitTris, kitTexBytes: kit ? kit.texBytes : 0, kitKtx2: kit ? kit.ktx2 : false, natPieces: natN, natTris, natTexBytes: nat ? nat.texBytes : 0, natKtx2: nat ? nat.ktx2 : false, cliffs: spots.cliffs.length, groups: groups.map(g => g.name), trailA: Math.round(pathLen(CRIMSON_WALK)), trailB: Math.round(pathLen(TRAILS.B)), street: Math.round(Math.abs(STREET.z1 - STREET.z0)), texBytes: 0 }; // [v348] no foot_shallows height texture by default
  function walkFloor(x,z,contact=null){
    const base=groundAt(x,z,contact);
    const top=tops.at(x,z,LAYER);
    return top ? Math.max(base,topY(top,x,z)) : base;
  }
  function jumpCeiling(x,z,y) {
    const cap=tops.ceiling(x,z,y);
    return cap ?? strongholdCeiling(x,z,y) ?? (COASTM && FORT_WALKIN ? fortJumpCeiling(x,z,y) : null) ?? skullJumpCeiling(x,z,y);
  }
  return { areas, root, update, hideMeadow, battery, lighthouses: lhs, H, groundAt:walkFloor,
    addWharfCrates(){for(const [x,z,w,y] of wharfCrates)addBox(x,z,w,w,0,{walkTop:true,y0:y,y1:y+w});},
    jumpCeiling, batteryTreadAt, curvedTreadAt, waterAt, blocked, whyBlocked, setLayer, addDockPile(x,z,r,y0,y1){addCirc(x,z,r,0,{y0,y1,dockPile:true});}, spots, rayTrees, removeTrees, nearInteract, activate, rearm, setDigMaps, stats, pois: FOOT_POIS, digs, street, inland, IM, flames, lights, groups, areaDeckAt, AREA_DECKS, townToWorld, worldToTown, streetGravel };
}
// ---------- 2D review map (canvas) ----------
export function drawMap(cv, extraPois = []) {
  const W = cv.width, Hh = cv.height, g = cv.getContext('2d'), x0 = -820, x1 = 700, z0 = -820, z1 = 780, sc = Math.min(W / (x1 - x0), Hh / (z1 - z0)), ox = (W - (x1 - x0) * sc) / 2, oz = (Hh - (z1 - z0) * sc) / 2;
  const P = (x, z) => [ox + (x - x0) * sc, oz + (z - z0) * sc];
  const img = g.createImageData(W, Hh), c = new THREE.Color();
  for (let py = 0; py < Hh; py++) for (let px = 0; px < W; px++) { const x = x0 + (px - ox) / sc, z = z0 + (py - oz) / sc, i = Math.round((x - X0) / G), j = Math.round((z - Z0) / G), o = (py * W + px) * 4;
    if (i < 0 || j < 0 || i > NX || j > NZ) { img.data[o] = 30; img.data[o + 1] = 80; img.data[o + 2] = 120; img.data[o + 3] = 255; continue; }
    const h = Hg[IDX(i, j)]; if (h < -4) c.set(0x1f6e94).lerp(new THREE.Color(0x174f70), Math.min(1, (-h - 4) / 12)); else colorAt(i, j, c);
    const lake = Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r || (RVg[IDX(i, j)] < 5 && h < RVl[IDX(i, j)] + 0.5); if (lake) c.set(0x2fb8c9);
    const shade = 1 + (Hg[IDX(Math.min(NX, i + 1), j)] - h) * -0.04; img.data[o] = Math.min(255, c.r * 255 * shade); img.data[o + 1] = Math.min(255, c.g * 255 * shade); img.data[o + 2] = Math.min(255, c.b * 255 * shade); img.data[o + 3] = 255; }
  g.putImageData(img, 0, 0);
  const line = (p, col, w, dash = []) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); p.forEach(([x, z], i) => { const [a, b] = P(x, z); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); g.setLineDash([]); };
  for(const path of thornPaths){line(path,'#161616',6);line(path,'#e7d7b8',3);}
  if (EAST_SPUR.length) { line(EAST_SPUR, '#161616', 6); line(EAST_SPUR, '#fa0d0d', 3, [10, 6]); }
  line(CRIMSON_WALK, '#161616', 6); line(CRIMSON_WALK, '#fa0d0d', 3, [10, 6]); line(TRAILS.B, '#161616', 6); line(TRAILS.B, '#ffc93c', 3, [10, 6]); line(STREETP, '#161616', 7); line(STREETP, '#e7d7b8', 4);
  g.font = 'bold 15px sans-serif'; g.textBaseline = 'middle';
  const label = (x, z, s, col = '#ffffff', dot = '#161616') => { const [a, b] = P(x, z); g.fillStyle = dot; g.beginPath(); g.arc(a, b, 6, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(a, b, 4, 0, 7); g.fill();
    g.lineWidth = 4; g.strokeStyle = '#161616'; g.strokeText(s, a + 9, b); g.fillStyle = '#ffffff'; g.fillText(s, a + 9, b); };
  for (const p of FOOT_POIS) label(p.x, p.z, p.label, '#ffc93c');
  for (const p of extraPois) label(p.x, p.z, p.label, p.col || '#60a5fa');
  const [tx, tz] = P(TOWN.x, TOWN.z); g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.beginPath(); g.arc(tx, tz, 104 * sc, 0, 7); g.stroke();
  g.font = 'bold 22px sans-serif'; g.lineWidth = 5; const T = (s, x, z) => { const [a, b] = P(x, z); g.strokeText(s, a, b); g.fillText(s, a, b); };
  g.fillStyle = '#ffffff'; T('DOCK TOWN (harbor view island)', TOWN.x - 150, TOWN.z + 130); T('TRAIL A', -60, -455); T('TRAIL B', 170, 470);
  g.font = 'bold 26px sans-serif'; T('PUMPFUN PIRATES · on-foot island (blockout)', -800, -790);
  g.font = '15px sans-serif'; g.lineWidth = 4;
  const st = [`Trail A loop ${Math.round(pathLen(TRAILS.A))} m · Trail B loop ${Math.round(pathLen(TRAILS.B))} m · main street ${Math.abs(STREET.z1 - STREET.z0)} m`,
    `N-S ${Math.round(1275)} m (~5 min @4.2 m/s) · W-E ~1030 m (~4 min) · grid 4 m, 5x5 chunks`];
  st.forEach((s, i) => T(s, -800, 720 + i * 24));
  const [sa, sb] = P(420, 740), [sc2] = P(620, 740); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.beginPath(); g.moveTo(sa, sb); g.lineTo(sc2, sb); g.stroke(); g.fillStyle = '#fff'; g.fillText('200 m', sa + 70, sb - 14);
}
// [build-place] owner BUILD (BANKSY: place houses, walls, fences, crates, lamps, trees, docks, bridges): the catalog reuses the island's own
// kit builders as plain geometry (KP off: no GLB lists), terrainEdit.js merges each into ONE template and draws every copy of it INSTANCED
// (one draw call per bucket per type, phones included). col: 'b' box [w, d] | 'c' circle r | 'k' walk deck { hw, hl, y, pad } (+ side rails)
export const PROP_CAT = [
  { id: 'house', label: 'HOUSE', ico: '🏠', col: ['b', 10.4, 9.4] }, { id: 'hut', label: 'HUT', ico: '🛖', col: ['b', 7.4, 6.4] },
  { id: 'wall', label: 'WALL', ico: '🧱', col: ['b', 6, 0.9] }, { id: 'fence', label: 'FENCE', ico: '🚧', col: ['b', 4, 0.3] },
  { id: 'crate', label: 'CRATE', ico: '📦', col: ['c', 0.9] }, { id: 'barrel', label: 'BARREL', ico: '🛢️', col: ['c', 0.7] },
  { id: 'lamp', label: 'LAMP', ico: '🏮', col: ['c', 0.25] }, { id: 'tree', label: 'TREE', ico: '🌳', col: ['c', 0.7] },
  { id: 'palm', label: 'PALM', ico: '🌴', col: ['c', 0.45] }, { id: 'rock', label: 'ROCK', ico: '🪨', col: ['c', 1.3] },
  { id: 'stall', label: 'STALL', ico: '⛺', col: ['b', 3.3, 1.5] },
  { id: 'dock', label: 'DOCK', ico: '⚓', water: true, col: ['k', 3, 4, 0.7, 0] }, { id: 'bridge', label: 'BRIDGE', ico: '🌉', water: true, col: ['k', 1.4, 7, 0.9, 2] },
  // [sims-build t2071u] 2 m pirate building kit (snap grid 2 m): drag a line of walls / a path, drag a rectangle of floor / roof, room presets.
  // drag: 'line' = segments along the drag, 'area' = tiles over the dragged rectangle. Indices are stored in PIECES '+id'.t: append only.
  { id: 'twall', label: 'TIMBER WALL', ico: '🪵', col: ['b', 2, 0.3], drag: 'line', len: 2, shell: 'wall' },
  { id: 'twin', label: 'WINDOW WALL', ico: '🪟', col: ['b', 2, 0.3], drag: 'line', len: 2, shell: 'wall' },
  { id: 'tdoor', label: 'DOORWAY', ico: '🚪', col: null, drag: 'line', len: 2, shell: 'wall' },
  { id: 'swall', label: 'STONE WALL', ico: '🧱', col: ['b', 2, 0.5], drag: 'line', len: 2, shell: 'wall' },
  { id: 'tfloor', label: 'PLANK FLOOR', ico: '🟫', col: null, drag: 'area', len: 2, shell: 'floor' },
  { id: 'troof', label: 'ROOF', ico: '🛖', col: null, drag: 'area', len: 2, shell: 'roof' },
  { id: 'tpath', label: 'COBBLE PATH', ico: '🛤️', col: null, drag: 'line', len: 2 },
  { id: 'table', label: 'TABLE', ico: '🍽️', col: ['c', 0.75] }, { id: 'bench', label: 'BENCH', ico: '🪑', col: ['b', 1.6, 0.45] },
  { id: 'bed', label: 'BUNK', ico: '🛏️', col: ['b', 1.1, 2.1] }, { id: 'chest', label: 'TREASURE CHEST', ico: '🧰', col: ['c', 0.55] },
  { id: 'counter', label: 'COUNTER', ico: '🧾', col: ['b', 2, 0.7] }, { id: 'shelf', label: 'SHELF', ico: '📚', col: ['b', 1.8, 0.45] },
  { id: 'rack', label: 'RUM RACK', ico: '🍾', col: ['b', 2, 0.8] }, { id: 'lantern', label: 'LANTERN', ico: '🕯️', col: ['c', 0.15] },
  { id: 'rug', label: 'RUG', ico: '🟥', col: null }, { id: 'cannon', label: 'CANNON', ico: '💣', col: ['c', 0.8] },
  { id: 'gold', label: 'GOLD PILE', ico: '💰', col: ['c', 0.6] }];
export function propKit(id, low = false) { const k = new Kit(), kp0 = KP, F = []; KP = null;
  try { switch (id) {
    case 'house': colonial(k, F, 0, 0, 0, 0, 10, 9, 2, 3, low); break;
    case 'hut': colonial(k, F, 0, 0, 0, 0, 7, 6, 1, 5, low); break;
    case 'wall': W(k, box(6, 2.4, 0.8), STONE, 11, M(0, 1.2, 0)); W(k, box(6.3, 0.3, 1.0), STONE_D, 11, M(0, 2.5, 0)); for (const x of [-2, 0, 2]) W(k, box(0.9, 0.5, 1.0), STONE_D, 11, M(x, 2.9, 0)); break;
    case 'fence': for (const x of [-2, 0, 2]) W(k, cyl(0.1, 0.12, 1.4, 6), WOOD_D, 2, M(x, 0.7, 0)); for (const y of [0.5, 1.1]) W(k, box(4.1, 0.14, 0.08), WOOD, 2, M(0, y, 0)); break;
    case 'crate': crate(k, M()); break; case 'barrel': barrel(k, M()); break; case 'lamp': torchPost(k, F, 0, 0, 0); break;
    case 'tree': W(k, cyl(0.35, 0.55, 5, low ? 5 : 7), 0x6b4a30, 5, M(0, 2.5, 0)); for (const [x, y, z, r] of [[0, 6.2, 0, 2.6], [1.5, 5.4, 0.6, 1.9], [-1.3, 5.6, -0.6, 2]]) W(k, jitter(new THREE.IcosahedronGeometry(r, 1), 0.16, x + 3), 0x3c9a3e, 6, M(x, y, z)); break;
    case 'palm': for (let i = 0; i < 5; i++) W(k, cyl(0.24, 0.32, 1.9, 6), i % 2 ? 0x9a6b3e : 0x84592f, 5, M(i * i * 0.07, 0.95 + i * 1.8, 0, 0, 0, -i * 0.05), false); for (let f = 0; f < 7; f++) W(k, box(4.2, 0.08, 1.0), f % 2 ? 0x3fae44 : 0x63c64e, 6, M(1.6 + Math.cos(f / 7 * 6.28) * 2, 9, Math.sin(f / 7 * 6.28) * 2, -f / 7 * 6.28, 0, -0.35), false); break;
    case 'rock': W(k, jitter(new THREE.IcosahedronGeometry(1.4, 1), 0.22, 4), 0xa59d92, 3, M(0, 0.5, 0, 0, 0, 0, [1, 0.75, 1])); break;
    case 'stall': stall(k, 0, 0, 0, 0, 0xd8322f); break;
    case 'dock': W(k, box(6, 0.25, 8), WOOD_L, 2, M(0, 0.58, 0)); for (const x of [-2.7, 2.7]) for (const z of [-3.6, 0, 3.6]) W(k, cyl(0.18, 0.18, 3.4, 6), WOOD_D, 2, M(x, -1.1, z)); for (let z = -3.5; z <= 3.5; z += 1) W(k, box(6.05, 0.05, 0.08), WOOD_D, 2, M(0, 0.71, z), false); break;
    // [sims-build] 2 m kit: walls run along local X (x -1..1), 3 m tall; floor / roof tiles 2 x 2 m; furniture faces +Z
    case 'twall': W(k, box(2, 3, 0.22), WOOD, 2, M(0, 1.5, 0)); for (const x of [-0.95, 0.95]) W(k, box(0.2, 3.1, 0.3), WOOD_D, 2, M(x, 1.55, 0)); for (const y of [0.15, 2.95]) W(k, box(2.02, 0.14, 0.28), WOOD_D, 2, M(0, y, 0), false); break;
    case 'twin': for (const [y, h] of [[0.5, 1], [2.6, 0.8]]) W(k, box(2, h, 0.22), WOOD, 2, M(0, y, 0)); for (const x of [-0.75, 0.75]) W(k, box(0.5, 1.2, 0.22), WOOD, 2, M(x, 1.6, 0)); for (const x of [-0.95, 0.95]) W(k, box(0.2, 3.1, 0.3), WOOD_D, 2, M(x, 1.55, 0)); W(k, box(1.0, 0.08, 0.36), WOOD_D, 2, M(0, 1.02, 0.02), false); W(k, box(0.06, 1.2, 0.06), IRON, 0, M(0, 1.6, 0), false); W(k, box(1.0, 0.06, 0.06), IRON, 0, M(0, 1.6, 0), false); break;
    case 'tdoor': for (const x of [-0.85, 0.85]) W(k, box(0.3, 3.1, 0.3), WOOD_D, 2, M(x, 1.55, 0)); W(k, box(2, 0.6, 0.22), WOOD, 2, M(0, 2.7, 0)); W(k, box(1.5, 0.12, 0.34), WOOD_D, 2, M(0, 2.42, 0), false); break;
    case 'swall': W(k, box(2, 3, 0.45), STONE, 11, M(0, 1.5, 0)); W(k, box(2.05, 0.25, 0.55), STONE_D, 11, M(0, 3.05, 0)); W(k, box(2.05, 0.3, 0.55), STONE_D, 11, M(0, 0.15, 0), false); break;
    case 'tfloor': W(k, box(2, 0.12, 2), WOOD_L, 2, M(0, 0.06, 0), false); for (const z of [-0.5, 0, 0.5]) W(k, box(2.0, 0.01, 0.03), WOOD_D, 2, M(0, 0.125, z), false); break;
    case 'troof': W(k, box(2.3, 0.16, 2.3), 0x8a4a2a, 2, M(0, 3.15, 0)); W(k, box(2.32, 0.06, 0.12), WOOD_D, 2, M(0, 3.25, 0), false); break;
    case 'tpath': W(k, box(2, 0.08, 2), STONE_D, 11, M(0, 0.04, 0), false); for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) W(k, box(0.9, 0.06, 0.9), STONE, 11, M(x, 0.09, z, (x * z) * 0.3), false); break;
    case 'table': W(k, cyl(0.75, 0.75, 0.1, low ? 8 : 14), WOOD_L, 2, M(0, 0.85, 0)); W(k, cyl(0.12, 0.18, 0.8, 6), WOOD_D, 2, M(0, 0.4, 0)); W(k, cyl(0.45, 0.5, 0.06, 8), WOOD_D, 2, M(0, 0.03, 0), false); break;
    case 'bench': W(k, box(1.6, 0.1, 0.45), WOOD_L, 2, M(0, 0.5, 0)); for (const x of [-0.65, 0.65]) W(k, box(0.1, 0.45, 0.4), WOOD_D, 2, M(x, 0.23, 0)); break;
    case 'bed': W(k, box(1.1, 0.4, 2.1), WOOD_D, 2, M(0, 0.25, 0)); W(k, box(1.0, 0.18, 1.95), CREAM, 2, M(0, 0.52, 0)); W(k, box(0.8, 0.14, 0.4), 0xffffff, 2, M(0, 0.66, -0.75), false); W(k, box(1.02, 0.06, 1.2), RED, 2, M(0, 0.63, 0.35), false); W(k, box(1.1, 0.8, 0.1), WOOD_D, 2, M(0, 0.6, -1.05)); break;
    case 'chest': W(k, box(1.0, 0.55, 0.65), WOOD, 2, M(0, 0.28, 0)); W(k, cyl(0.33, 0.33, 1.0, 10), WOOD, 2, M(0, 0.55, 0, 0, 0, Math.PI / 2, [1, 1, 1])); for (const x of [-0.38, 0.38]) W(k, box(0.08, 0.9, 0.7), GOLD, 0, M(x, 0.45, 0), false); W(k, box(0.16, 0.16, 0.05), GOLD, 0, M(0, 0.5, 0.34), false); break;
    case 'counter': W(k, box(2, 1.05, 0.7), WOOD_D, 2, M(0, 0.53, 0)); W(k, box(2.1, 0.08, 0.8), WOOD_L, 2, M(0, 1.09, 0)); for (const x of [-0.6, 0.6]) W(k, box(0.5, 0.6, 0.02), WOOD, 2, M(x, 0.55, 0.36), false); break;
    case 'shelf': W(k, box(1.8, 2.2, 0.45), WOOD_D, 2, M(0, 1.1, 0)); for (const y of [0.55, 1.15, 1.75]) { W(k, box(1.7, 0.05, 0.42), WOOD_L, 2, M(0, y, 0.02), false); for (const x of [-0.6, -0.2, 0.25, 0.6]) W(k, cyl(0.07, 0.08, 0.3, 6), [0x2f7a3a, 0x7a2f2f, 0x2f4a7a, 0xa87a2f][(x * 10 + y * 3 | 0) & 3], 2, M(x, y + 0.18, 0.05), false); } break;
    case 'rack': for (const x of [-0.95, 0.95]) W(k, box(0.12, 1.6, 0.8), WOOD_D, 2, M(x, 0.8, 0)); for (const y of [0.45, 1.25]) for (const x of [-0.5, 0.5]) W(k, cyl(0.36, 0.36, 0.75, 10), WOOD_L, 2, M(x, y, 0, 0, Math.PI / 2, 0, [1, 1, 1])); break;
    case 'lantern': W(k, cyl(0.06, 0.08, 2.2, 6), WOOD_D, 2, M(0, 1.1, 0)); W(k, box(0.4, 0.06, 0.06), WOOD_D, 2, M(0.18, 2.15, 0), false); W(k, box(0.22, 0.32, 0.22), GOLD, 0, M(0.34, 1.9, 0), false); break;
    case 'rug': W(k, box(2.4, 0.03, 1.6), RED, 2, M(0, 0.14, 0), false); W(k, box(2.0, 0.035, 1.2), GOLD, 2, M(0, 0.145, 0), false); W(k, box(1.8, 0.04, 1.0), RED, 2, M(0, 0.15, 0), false); break;
    case 'cannon': W(k, cyl(0.2, 0.28, 2.0, 10), IRON, 0, M(0, 0.75, 0.2, 0, Math.PI / 2 - 0.12, 0)); for (const x of [-0.38, 0.38]) W(k, cyl(0.42, 0.42, 0.12, 10), WOOD_D, 2, M(x, 0.42, -0.1, 0, 0, Math.PI / 2)); W(k, box(0.6, 0.35, 1.3), WOOD, 2, M(0, 0.4, -0.1)); break;
    case 'gold': for (const [x, z, r] of [[0, 0, 0.55], [0.4, 0.2, 0.32], [-0.35, 0.25, 0.3]]) W(k, cyl(r * 0.4, r, r * 0.8, 10), GOLD, 0, M(x, r * 0.4, z), false); W(k, box(0.5, 0.35, 0.35), WOOD, 2, M(0.2, 0.18, -0.4)); break;
    case 'bridge': W(k, box(2.8, 0.22, 10), WOOD_L, 2, M(0, 0.8, 0)); for (const x of [-1.35, 1.35]) { W(k, box(0.12, 0.12, 10), WOOD_D, 2, M(x, 1.75, 0)); for (const z of [-4.9, -2.45, 0, 2.45, 4.9]) W(k, cyl(0.09, 0.11, 1.9, 6), WOOD_D, 2, M(x, 0.85, z)); } for (const s of [-1, 1]) W(k, box(2.8, 0.2, 2.2), WOOD, 2, M(0, 0.4, s * 5.9, 0, s * 0.35)); break;
  } } finally { KP = kp0; } return k; }
// placed-prop colliders / decks (foot frame); returns a handle for propUnblock
export function propBlock(id, x, y, z, ry) { const c = PROP_CAT.find(p => p.id === id)?.col, out = []; if (!c) return out; const n0 = CIRC.length, b0 = BOXES.length;
  if(id==='bench'||id==='fence') addBox(x,z,c[1],c[2],ry??0,{walkTop:true,vaultOnly:id==='fence',y0:y,y1:y+(id==='bench'?.55:1.4)});
  else if (id==='crate') addBox(x,z,1.3,1.3,ry??0,{walkTop:true,y0:y,y1:y+1.3});
  else if(id==='hut'||id==='house'){
    ry??=0;
    const w=c[1]-.4,d=c[2]-.4,run=d/2+.9,eave=y+.6+(id==='hut'?1:2)*3.4;
    addBox(x,z,c[1],c[2],ry,{y0:y-.6,y1:eave});
    const band=roofBand(eave+.14/Math.cos(.6),run,.6,.35);
    addBox(x,z,w+1.4,run*2,ry,band);
    const cx=w*.3,cz=-d*.18,base=eave+Math.tan(.6)*run*.6;
    addBox(x+cx*Math.cos(ry)+cz*Math.sin(ry),z-cx*Math.sin(ry)+cz*Math.cos(ry),1,1,ry,{y0:base-.2,y1:base+2.38});
  }
  else if (c[0] === 'c') addCirc(x, z, c[1]); else if (c[0] === 'b') addBox(x, z, c[1], c[2], ry);
  else { const d = { x, z, hw: c[1], hl: c[2] + c[4], yaw: ry, y: y + c[3], pad: c[4] || 0, skirt: c[4] ? ['ground', 'ground'] : null }; addDeck(d); out.push(AREA_DECKS[AREA_DECKS.length - 1]);
    if (id === 'bridge') for (const s of [-1, 1]) addBox(x + Math.cos(ry) * s * 1.5, z - Math.sin(ry) * s * 1.5, 0.2, 10, ry); }
  out.push(...CIRC.slice(n0), ...BOXES.slice(b0)); return out; }
export function propUnblock(h) { for (const o of h || []) o.off = true; }
