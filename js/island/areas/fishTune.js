// [fish2] PUMPFUN PIRATES fishing numbers (no three.js, so node tests import it): the reel fight per rarity, weights, shown sizes.
export const TIERS = { // the reel fight by rarity: zone = green width (0..1 of the bar), hz = marker sweeps per second, pulls = good presses to land it
  common: { zone: 0.34, hz: 0.85, pulls: 3 }, uncommon: { zone: 0.28, hz: 1.05, pulls: 4 }, rare: { zone: 0.22, hz: 1.3, pulls: 4 },
  epic: { zone: 0.17, hz: 1.55, pulls: 5, drift: 1 }, legendary: { zone: 0.13, hz: 1.8, pulls: 6, drift: 1 } };
export const STRIKES = 3, FIGHT_S = 14, BITE_S = 1.6;
// kg from cm (a length-cubed fit per body shape; eels are thin, the leviathan is a sea serpent)
const KG = { minnow: 1.0e-5, perch: 1.2e-5, snapper: 1.5e-5, eel: 0.25e-5, pike: 0.6e-5, carp: 1.6e-5, koi: 1.4e-5, leviathan: 0.8e-5 };
export const fishKg = (id, cm) => Math.max(0.01, Math.round((KG[id] || 1e-5) * cm * cm * cm * 100) / 100);
export const fmtKg = (kg) => kg < 1 ? Math.round(kg * 1000) + ' g' : (kg < 10 ? kg.toFixed(1) : Math.round(kg)) + ' kg';
// the length the 3D fish is shown at (m): real lengths, lifted for the little ones and capped for the serpent so they read in the hands
export const showLen = (cm) => Math.min(2.3, 0.34 + cm / 100 * 0.78);


// One logical action for click, tap, keyboard and controller. A second event
// for the same press cannot spend a strike or reel twice.
export const PULL_GAP_S = 0.20;
export function nextReelZone(width, marker, rnd = Math.random) {
  const min = width / 2, max = 1 - min, clear = min + 0.06;
  const l = Math.max(0, marker - clear - min), r = Math.max(0, max - marker - clear);
  const t = rnd() * (l + r);
  if (l + r <= 0) return marker < 0.5 ? max : min;
  return t < l ? min + t : max - r + t - l;
}
export function makeReelFight(rarity, t, rnd = Math.random) {
  const tier = TIERS[rarity] || TIERS.common;
  const p = 0, zc = [0.34, 0.50, 0.66][Math.min(2, Math.floor(3 * rnd()))];
  return { ...tier, got: 0, need: tier.pulls, miss: 0, p, dir: 1, zc, t0: t, lastPull: -Infinity };
}
export function stepReel(f, t, dt) {
  const travel = (f.dir > 0 ? f.p : 2 - f.p) + f.hz * 2 * Math.max(0, dt);
  const phase = travel % 2;
  f.dir = phase < 1 ? 1 : -1;
  f.p = phase <= 1 ? phase : 2 - phase;
  if (f.drift) f.zc = Math.min(1 - f.zone / 2, Math.max(f.zone / 2, f.zc + Math.sin(t * 2.3) * dt * 0.35));
}
export function reelPull(f, t, rnd = Math.random) {
  if (t - f.t0 > FIGHT_S) return 'expired';
  if (t - f.lastPull < PULL_GAP_S) return 'wait';
  f.lastPull = t;
  const dist = Math.abs(f.p - f.zc);
  if (dist > f.zone / 2) return ++f.miss >= STRIKES ? 'snap' : 'miss';
  if (++f.got >= f.need) return 'land';
  f.zc = nextReelZone(f.zone, f.p, rnd);
  return dist <= f.zone * 0.18 ? 'perfect' : 'good';
}
// Only the rod station, within the same usable area as its interaction prompt.
export function atRodStation(me, dock, dockY) {
  return !!me && me.fishAllowed !== false && Math.abs(me.y - dockY) <= 0.65 &&
    Math.abs(me.x - dock.x) <= dock.hw + 0.25 && me.z >= dock.z1 - 0.65 &&
    Math.hypot(me.x - dock.x, me.z - (dock.z1 + 1.2)) <= 2.6;
}

// Camera yaw is in the dock's foot frame (+Z is shoreward). Keep the
// reticle in the legal water lane even when the camera faces the shore.
export function rodCastPoint(dock, yaw) {
  const angle = Number.isFinite(yaw) ? Math.atan2(Math.sin(yaw), -Math.cos(yaw)) : 0;
  const aim = Math.abs(angle) <= Math.PI / 2 ? Math.max(-0.55, Math.min(0.55, angle)) : 0;
  const distance = 8.25;
  return { x: dock.x + Math.sin(aim) * distance, z: dock.z1 - Math.cos(aim) * distance };
}

export const CATCH_UNCONFIRMED = 'CATCH NOT CONFIRMED<br><small>check your inventory and connection before trying again</small>';

// The presentation and local journal must never invent an online catch.
export function confirmedFish(reply, known) {
  if (reply?.ok !== true || typeof reply.item !== 'string' || !reply.item.startsWith('fish:') ||
      !Number.isInteger(reply.cm) || reply.cm <= 0) return null;
  const id = reply.item.slice(5);
  return Object.hasOwn(known, id) ? { id, cm: reply.cm, bag: true } : null;
}

export function requestFishing(action, body = {}) {
  return new Promise(resolve => {
    let done = false;
    const timeout = setTimeout(() => finish(null), 5000);
    const finish = value => {
      if (done) return;
      done = true; clearTimeout(timeout); resolve(value);
    };
    try { window.dispatchEvent(new CustomEvent('pfp-fish', { detail: { action, body, done: finish } })); }
    catch { finish(null); }
  });
}
