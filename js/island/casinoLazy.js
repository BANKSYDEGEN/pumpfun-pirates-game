// [v659] The working 3D casino tables (the 3 live roulette tables, blackjack / dice / slots 3D tables, their chips,
// felt textures and the live polling) are NOT built when the world loads: they are built only once the player is inside the
// casino (hall or High Seas room, with a margin), one table per frame so entering doesn't hitch, and paused (hidden) well
// after the player has left. Outside, the static table kit + printed felts stay as the cheap placeholders.
// ?caslazy=0 = the old behaviour (everything built with the hall).
import * as THREE from 'three';
import { w2t } from './coast.js';
import { CASINO_HALL, CASINO_WING } from './casinoData.js';

export const CASINO_LAZY_ON = !(typeof location !== 'undefined' && /[?&]caslazy=0(&|$)/.test(location.search));
const IN_M = 3.0, OUT_M = 9.0, PAUSE_MS = 20000;
const inRect = (r, lx, lz, m) => lx >= r.lx0 - m && lx <= r.lx1 + m && lz >= r.lz0 - m && lz <= r.lz1 + m;
export function casinoZone(x, z, inside) {
  const [lx, lz] = w2t(x, z), m = inside ? OUT_M : IN_M;   // hysteresis: a wider margin to count as "left"
  return inRect(CASINO_HALL.inner, lx, lz, m) || (!!CASINO_WING?.inner && inRect(CASINO_WING.inner, lx, lz, m));
}

let LAZY = null;
// a table is being opened: make sure the working tables exist now (built synchronously if the chunked build hasn't finished)
export function ensureCasinoTables() { try { LAZY?.ensure(); } catch (e) { console.warn('[casino] ensure tables', e); } }
export const lazyCasinoState = () => LAZY && { inside: LAZY.inside, built: LAZY.built, building: LAZY.building, paused: LAZY.paused, builtCount: LAZY.builtCount, queued: LAZY.jobs.length };

if (typeof globalThis !== 'undefined') globalThis.__ensureCasinoTables = ensureCasinoTables;
export function lazyCasinoTables(K, hall) {
  const S = { inside: false, built: false, building: false, jobs: [], leftAt: 0, paused: false, builtCount: 0, mods: null };
  hall.userData.lazyCasino = S; LAZY = S;
  const setVisible = (on) => { S.mods?.W?.setLiveTablesVisible(on); S.mods?.T?.setTables3dVisible(on); S.paused = !on; };
  const runOne = () => { const j = S.jobs.shift(); if (!j) { S.building = false; S.built = true; return; } try { j(); S.builtCount++; } catch (e) { console.warn('[casino] lazy table', e); } if (!S.jobs.length) { S.building = false; S.built = true; } else schedule(); };
  const schedule = () => { if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(runOne, 0)); else setTimeout(runOne, 16); };
  const start = () => {
    if (S.building || S.built) { if (S.paused) setVisible(true); return; }
    S.building = true;
    Promise.all([import('./liveWheel.js'), import('./table3d.js')]).then(([W, T]) => { S.mods = { W, T }; S.jobs = [...W.liveWheelJobs(K), ...T.tables3dJobs(K)]; schedule(); })
      .catch(e => { console.warn('[casino] lazy tables', e); S.building = false; });
  };
  S.ensure = () => { S.inside = true; start(); if (S.jobs.length || S.building) { /* finish now if a table is opened */ while (S.jobs.length) runOne(); } };
  const hook = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.001, 0, 0, 0, 0.001, 0], 3)), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  hook.name = 'casino_lazy_hook'; hook.frustumCulled = false;
  let last = 0;
  hook.onBeforeRender = (r, sc, cam) => {
    const now = performance.now(); if (now - last < 250) return; last = now;
    const p = cam.position, inside = casinoZone(p.x, p.z, S.inside);
    if (inside) { S.leftAt = 0; if (!S.inside || S.paused) { S.inside = true; start(); } }
    else if (S.inside) { S.inside = false; S.leftAt = now; }
    else if (S.leftAt && !S.paused && S.built && now - S.leftAt > PAUSE_MS) setVisible(false);
  };
  hall.add(hook);
  return S;
}
