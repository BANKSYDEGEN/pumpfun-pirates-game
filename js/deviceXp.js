// Browser-only XP. Receipts are never synced, imported into account XP or used to award anything.
import { ON_PORTAL } from './config.js';

export const DEVICE_XP_ENABLED = !ON_PORTAL && !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('deviceXp') === '0');
export const DEVICE_XP_PREFIX = 'pfp_device_xp_v1:';
export const MAX_LEVEL = 50;
const THRESHOLDS = [0]; // index 0 = Level 1, index 49 = Level 50
for (let next = 2; next <= MAX_LEVEL; next++) {
  const i = next - 2;
  THRESHOLDS.push(THRESHOLDS[THRESHOLDS.length - 1] + 25 * Math.round((100 + 45*i + 2*i*i)/25));
}
export const MAX_XP = THRESHOLDS[THRESHOLDS.length - 1];
const NUMBER = x => Number.isSafeInteger(x) && x > 0;
export const stormWaveXp = w => NUMBER(w) ? Math.min(95, 15 + 10*w) : 0;
const waveSum = w => { const n = Math.min(8,w); return 15*n + 5*n*(n+1) + Math.max(0,w-8)*95; };
const RUN_ID = /^[a-z0-9]{8,48}$/i, MISSION_ID = /^[a-z0-9_-]{1,64}$/;
const WAVE_KEY = DEVICE_XP_PREFIX + 'wave:', STORY_KEY = DEVICE_XP_PREFIX + 'story:', HORDE_KEY = DEVICE_XP_PREFIX + 'horde:';
const HORDE_RUN = /^horde_[a-z0-9]{8,48}$/i, HORDE_XP = [40, 55, 70, 85, 110], HORDE_ALL = (1 << HORDE_XP.length) - 1;
const validHorde = bits => NUMBER(bits) && bits <= HORDE_ALL;
const hordeSum = bits => HORDE_XP.reduce((sum, xp, i) => sum + (bits & (1 << i) ? xp : 0), bits === HORDE_ALL ? 140 : 0);
const VALID_WAVE = v => NUMBER(v) && v <= Math.ceil(MAX_XP / 95) + 8;

export function deviceLevel(total = 0) {
  const xp = NUMBER(total) ? Math.min(total, MAX_XP) : 0;
  let level = 1; while (level < MAX_LEVEL && THRESHOLDS[level] <= xp) level++;
  const floor = THRESHOLDS[level - 1], ceiling = THRESHOLDS[level] ?? floor;
  return { xp, level, inLevel: xp - floor, nextCost: ceiling - floor, remaining: ceiling - xp };
}

export function createDeviceXp({ storage = () => globalThis.localStorage, enabled = DEVICE_XP_ENABLED } = {}) {
  let writeFailed = false;
  function total(s) {
    let sum = 0;
    // Each run and each mission gets a separate receipt. Simultaneous awards in two tabs
    // can't overwrite each other, and reading the ledger never reads other save values.
    for (let i = 0, n = s.length; i < n; i++) {
      const key = s.key(i);
      if (key?.startsWith(WAVE_KEY) && RUN_ID.test(key.slice(WAVE_KEY.length))) {
        const v = Number(s.getItem(key)); if (VALID_WAVE(v)) sum += waveSum(v);
      } else if (key?.startsWith(STORY_KEY) && MISSION_ID.test(key.slice(STORY_KEY.length))) {
        const v = Number(s.getItem(key)); if (v === 250 || v === 400) sum += v;
      } else if (key?.startsWith(HORDE_KEY) && HORDE_RUN.test(key.slice(HORDE_KEY.length))) {
        const bits = Number(s.getItem(key)); if (validHorde(bits)) sum += hordeSum(bits);
      }
      if (sum >= MAX_XP) return MAX_XP;
    }
    return sum;
  }
  function status() {
    if (!enabled) return { ...deviceLevel(), available: false, enabled };
    try { return { ...deviceLevel(total(storage())), available: !writeFailed, enabled }; }
    catch { return { ...deviceLevel(), available: false, enabled }; }
  }
  function award(key, update) {
    if (!enabled) return 0;
    try {
      const s = storage();
      const patch = update(s.getItem(key)); if (!patch) return 0;
      const [value, xp] = patch;
      const before = total(s);
      if (before >= MAX_XP) return 0;
      s.setItem(key, String(value));
      if (s.getItem(key) !== String(value)) { writeFailed = true; return 0; }
      writeFailed = false;
      return Math.min(xp, MAX_XP - before);
    } catch { writeFailed = true; return 0; }
  }
  return {
    status,
    completeStormWave(run, wave) {
      if (typeof run !== 'string' || !RUN_ID.test(run) || !VALID_WAVE(wave)) return 0;
      return award(WAVE_KEY + run, previous =>
        (previous === null ? wave === 1 : VALID_WAVE(Number(previous)) && wave === Number(previous) + 1)
          ? [wave, stormWaveXp(wave)] : null);
    },
    completeHordeWave(run, wave) {
      if (typeof run !== 'string' || !HORDE_RUN.test(run) || !NUMBER(wave) || wave > HORDE_XP.length) return 0;
      const bit = 1 << (wave - 1);
      return award(HORDE_KEY + run, previous => {
        const bits = previous === null ? 0 : Number(previous);
        if ((previous !== null && !validHorde(bits)) || (bits & bit)) return null;
        const next = bits | bit;
        return [next, HORDE_XP[wave - 1] + (next === HORDE_ALL ? 140 : 0)];
      });
    },
    completeStoryMission(m) {
      // A story pass is independent of its existing Booty payout. Never encourage wagering
      // or a gambling-themed optional route by awarding device XP for those missions.
      if (!m || typeof m.id !== 'string' || !MISSION_ID.test(m.id) || !Array.isArray(m.steps) || !m.steps.length ||
          m.steps.some(step => !step || step.type === 'wager' || (step.type === 'game' && step.game === 'dice'))) return 0;
      const xp = m.last === true ? 400 : 250;
      return award(STORY_KEY + m.id, previous => previous === null ? [xp, xp] : null);
    },
  };
}

export const deviceXp = createDeviceXp();
