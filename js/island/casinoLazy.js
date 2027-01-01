// Stage decor and world-space tables along the real foot approach; actual
// interior feet or an explicit table view still gate live game polling.
import * as THREE from 'three';
import { w2t } from './coast.js';
import {casinoTownToOld} from './casinoParcel.js';
import { OLD_CLUB_ROOMS as CLUB_ROOMS, clubHeight } from './casinoClub.js';
import { CLUB_ON, OLD_CASINO_HALL as CASINO_HALL, OLD_CASINO_WING as CASINO_WING, CASINO_Y } from './casinoData.js';

export const CASINO_LAZY_ON = !(typeof location !== 'undefined' && /[?&]caslazy=0(&|$)/.test(location.search));
const IN_M = 3.0, OUT_M = 9.0, PAUSE_MS = 20000;
// Harbor supplies feet in island coordinates. A camera around the corner,
// tutorial flyover, or rooftop cannot start interior-only mobile work.
let footProbe = null;
export const setCasinoFootProbe = probe => { footProbe = probe; };
export function casinoFootInside(margin = 0) {
  if (!footProbe) return null; // legacy standalone preview has no Harbor walker
  const p=footProbe();
  // Both authored decks share CASINO_Y. Keep natural steps and the table
  // thresholds while ignoring the roof, upper walls and positions under the hall.
  if (!p || p.length<3 || !p.every(Number.isFinite) ) return false;
  const [lx,lz]=casinoTownToOld(...w2t(p[0],p[1]));
  if(CLUB_ON && (Math.abs(lx-35.15)<1.2||Math.abs(lx-22.67)<1.22) && lz>=-58.83 && lz<=-57.51 && Math.abs(p[2]-CASINO_Y)<1.6)return true;
  if(CLUB_ON && CLUB_ROOMS.some(({rect})=>inRect(rect,lx,lz,margin)) &&
    Math.abs(p[2]-clubHeight(lz-CASINO_HALL.lz,CASINO_HALL.lx-lx))<1.65)return true;
  if(Math.abs(p[2]-CASINO_Y)>1.6)return false;
  return inRect(CASINO_HALL.inner,lx,lz,margin) ||
    inRect(CASINO_WING.inner,lx,lz,margin) ||
    // The existing opening between the hall and wing spans this half-metre gap.
    (lx>CASINO_HALL.inner.lx1 && lx<CASINO_WING.inner.lx0 && Math.abs(lz-CASINO_HALL.lz)<2.2);
}
// Display availability is horizontal room membership, not interaction reach.
// On-foot jumps (including admin boosted jumps) may be much higher than the
// 1.6m strict table threshold. Keep the interior and dealer art present without
// allowing polling at altitude. The walker probe still excludes boats,
// flyovers, house/zipline views and tutorials; reject subsurface positions.
export function casinoFootRenderable() {
  if (!footProbe) return null;
  const p=footProbe();
  if(!p||p.length<3||!p.every(Number.isFinite))return false;
  const [lx,lz]=casinoTownToOld(...w2t(p[0],p[1]));
  if(p[2]<CASINO_Y-1.6)return false;
  if(CLUB_ON && (Math.abs(lx-35.15)<1.2||Math.abs(lx-22.67)<1.22) && lz>=-58.83 && lz<=-57.51)return true;
  if(CLUB_ON && CLUB_ROOMS.some(({rect})=>inRect(rect,lx,lz,0)))return true;
  return inRect(CASINO_HALL.inner,lx,lz,0) ||
    inRect(CASINO_WING.inner,lx,lz,0) ||
    (lx>CASINO_HALL.inner.lx1 && lx<CASINO_WING.inner.lx0 && Math.abs(lz-CASINO_HALL.lz)<2.2);
}
// Presentation-only porch corridor. The strict interior probe above still
// exclusively gates the live tables/seat polling and gameplay interiors.
export const CASINO_STAFF_APPROACH = Object.freeze({low:18,high:28});
export function casinoStaffApproach(low = false, distance = CASINO_STAFF_APPROACH[low ? 'low' : 'high']) {
  const p = footProbe?.();
  if (!p || p.length < 3 || !p.every(Number.isFinite) || Math.abs(p[2]-CASINO_Y)>1.8) return false;
  const [lx,lz] = casinoTownToOld(...w2t(p[0],p[1])), {lx:door, lz:center, open} = CASINO_HALL.arch;
  const ahead = door-lx, radius = distance;
  // A widening cone reaches people heading along Main Street, but excludes
  // the back of the building, upper rooms, boats, free camera and rooftops.
  return ahead >= -.9 && ahead <= radius && Math.abs(lz-center) <= open*.5+Math.max(0,ahead)*.55;
}
const inRect = (r, lx, lz, m) => lx >= r.lx0 - m && lx <= r.lx1 + m && lz >= r.lz0 - m && lz <= r.lz1 + m;
export function casinoZone(x, z, inside) {
  const [lx, lz] = casinoTownToOld(...w2t(x,z)), m = inside ? OUT_M : IN_M;   // hysteresis: a wider margin to count as "left"
  return inRect(CASINO_HALL.inner, lx, lz, m) || (!!CASINO_WING?.inner && inRect(CASINO_WING.inner, lx, lz, m));
}

let LAZY = null;
// a table is being opened: make sure the working tables exist now (built synchronously if the chunked build hasn't finished)
export function ensureCasinoTables() { try { return LAZY?.ensure() || Promise.resolve(false); } catch (e) { console.warn('[casino] ensure tables', e); return Promise.resolve(false); } }   // [v667] returns a promise: resolves true once every table exists
export const lazyCasinoState = () => LAZY && { inside: LAZY.inside, approaching: LAZY.approaching, built: LAZY.built, building: LAZY.building, paused: LAZY.paused, builtCount: LAZY.builtCount, queued: LAZY.jobs.length };

if (typeof globalThis !== 'undefined') { globalThis.__ensureCasinoTables = ensureCasinoTables; globalThis.__ensureCasinoTablesAsync = ensureCasinoTables; }
export function lazyCasinoTables(K, hall, prefetchDecor) {
  const S = { inside: false, rendering: false, approaching: false, built: false, building: false, jobs: [], leftAt: 0, paused: false, builtCount: 0, mods: null };
  hall.userData.lazyCasino = S; LAZY = S;
  K.allowLiveTables = () => S.inside;
  const setVisible = (on) => { S.mods?.W?.setLiveTablesVisible(on); S.mods?.T?.setTables3dVisible(on); S.paused = !on; };
  const runOne = (forced = false) => { S.scheduled = false; if (!forced && !S.inside && !S.rendering && !S.approaching && (K.low || footProbe)) return; const j = S.jobs.shift(); if (!j) { S.building = false; S.built = true; return; } try { j(); S.builtCount++; } catch (e) { console.warn('[casino] lazy table', e); } if (!S.jobs.length) { S.building = false; S.built = true; } else if (!forced) schedule(); };
  const schedule = () => { if (S.scheduled) return; S.scheduled = true; if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(() => runOne(), 0)); else setTimeout(() => runOne(), 16); };
  // [v667] the modules are loaded on demand (an async import), so a table opened right after walking in found NO table yet and fell back to the flat 2D panel.
  // makeJobs() / drain() now run as soon as the modules are there, and ensure() hands back a promise the table UIs wait on.
  const loadMods = () => (S.modsP ||= Promise.all([import('./liveWheel.js'), import('./table3d.js')]).then(([W, T]) => { S.mods = { W, T }; return S.mods; }));
  // Roulette derives its surface from K.kit.felts. Never build a partial
  // job list while the phone is still waiting for its static table kit.
  const tableAssets = () => prefetchDecor ? Promise.all([prefetchDecor(), loadMods()]) : loadMods();
  const makeJobs = () => { if (S.jobsMade || !S.mods) return; S.jobsMade = true; S.jobs = [...S.mods.W.liveWheelJobs(K), ...S.mods.T.tables3dJobs(K)]; };
  // Bounded automatic retries while standing in the room. Manual
  // requests can still try again, and returning starts a fresh attempt.
  let attempts=0,retryAt=0;
  const failed=e=>{
    S.building=false;
    if(!S.mods)S.modsP=null;
    attempts++;
    retryAt=attempts<3?performance.now()+attempts*1250:Infinity;
    console.warn('[casino] waiting for table assets',e);
    return false;
  };
  const start = () => {
    if (S.building || S.built) { if (S.building && S.jobs.length) schedule(); if (S.paused) setVisible(true); return; }
    S.building = true;
    tableAssets().then(() => { retryAt=0;makeJobs();schedule(); }).catch(failed);
  };
  const drain = () => { makeJobs(); while (S.jobs.length) runOne(true); if (S.paused) setVisible(true); S.built = true; S.building = false; return true; };
  S.ensure = () => { S.inside = true; if (S.mods && !prefetchDecor) { try { return Promise.resolve(drain()); } catch (e) { console.warn('[casino] lazy tables: build failed', e); return Promise.resolve(false); } }
    S.building = true; return tableAssets().then(() => drain()).catch(failed); };
  const viewing = () => { try { return (S.mods?.W?.liveTables?.() || []).some(T => T.view) || (S.mods?.T?.tables3d?.() || []).some(T => T.view); } catch { return false; } };   // [v668] never hide a table someone is playing at
  // Three r165 calls an auto-updated LOD's update(camera) while
  // projecting visible scene nodes on the camera's layers. Unlike the
  // former opacity-zero triangle, this empty LOD needs no GPU program,
  // vertex buffer or transparent draw, even far from the casino.
  const hook = new THREE.LOD();
  hook.name = 'casino_lazy_hook';
  let last = 0;
  hook.update = (cam) => {
    // Optional warmup also restores LODs by manually calling update().
    // Keep that path and hidden ancestors/layers from advancing the timer.
    if (!hook.autoUpdate || !cam?.position || (cam.layers && !hook.layers.test(cam.layers))) return;
    for (let o=hook; o; o=o.parent) if (!o.visible) return;
    const now = performance.now(); if (now - last < 250) return; last = now;
    if (globalThis.__pfpTutOpen && !viewing()) return;   // [mobilecrash] the harbor tutorial camera passing the hall is not the player walking in
    // [v668] the zone test also uses the hall's real world box: casinoZone() said "outside" while standing at the tables, so 20 s after a table
    // was opened every live table was hidden (the plain kit felt showed, the chips vanished and the wheel stopped being drawn).
    if (!S.box) { try {
      S.box = new THREE.Box3().setFromObject(hall);
      // Preserve the legacy preview's camera-box fallback, including the
      // tiny former hook's bounding rectangle when the hall has no geometry.
      S.box.union(new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(.001,.001,0)).applyMatrix4(hook.matrixWorld));
    } catch { S.box = null; } }
    const p = cam.position, m = S.inside ? OUT_M : IN_M, B = S.box, inBox = !!B && !B.isEmpty() && p.x >= B.min.x - m && p.x <= B.max.x + m && p.z >= B.min.z - m && p.z <= B.max.z + m;
    const feet = casinoFootInside();
    const inside = (feet ?? (inBox || casinoZone(p.x, p.z, S.inside))) || viewing();
    const rendering = inside || casinoFootRenderable()===true;
    const approaching = !rendering && feet !== null && casinoStaffApproach(K.low, K.low ? 12 : 18);
    const changed = approaching !== S.approaching || rendering !== S.rendering || inside !== S.inside;
    S.approaching = approaching;
    S.inside = inside; // K.allowLiveTables continues to use the strict probe.
    S.rendering = rendering;
    if(prefetchDecor && !K.decorReady && !rendering && !approaching && feet!==null && casinoStaffApproach(K.low))
      K.warmDecor?.();
    if (rendering || approaching) {
      S.leftAt = 0;
      if (changed || (retryAt ? now>=retryAt : S.paused)) start();
    } else if (changed) {
      attempts=0;retryAt=0;
      S.leftAt = now;
      if (feet !== null) setVisible(false);
    } else if (S.leftAt && !S.paused && S.built && now - S.leftAt > PAUSE_MS) setVisible(false);
  };
  hall.add(hook);
  return S;
}
