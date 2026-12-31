// [v343] BANKSY t1812u–t1814u: shared-clock Caribbean day/night sky cycle.
// Every pirate in Harbor sees the same sunrise / sunny day / sunset / starry night (Date.now() UTC, no net messages).
// Override: ?sky=sunny|sunrise|sunset|night|storm|auto  OR  sky.setPhase(...) / window.__pfpSkyPhase

// Spread clear air over the long sight line during free flight. Keep
// the storm term intact and enough night haze to separate ridge layers.
export function flightFog(density, range, storm = 0) {
  if (range <= 350) return density;
  const night = Math.max(0, density - .0007 - .002 * storm);
  const climb = ((range - 350) / 570) ** 2;
  const excess = Math.max(0, range - 800);
  const spread = .0007 * (excess / range) * (excess / (excess + 330));
  const horizon = Math.max(0, Math.min(1, (range - 3600) / 2500));
  return density - (Math.min(.00046, spread) + night * (climb / (1 + climb))) * (1 - horizon * horizon * (3 - 2 * horizon));
}

// In the direct renderer Three applies FogExp2 *after* tone mapping.
// Match the linear fog used by the sky and water at the horizon, using
// the same ACES fit as the vendored Three shader. HDR composer views
// already mix in linear space and must not get this a second time.
function acesFit(x) {
  return (x*(x+.0245786)-.000090537) / (x*(.983729*x+.432951)+.238081);
}
export function directFlightFog(color, exposure, range) {
  if (range <= 800) return;
  const {r,g,b}=color, k=exposure/.6, u=Math.min(1,(range-800)/1100);
  const red=acesFit((.59719*r+.35458*g+.04823*b)*k);
  const green=acesFit((.076*r+.90834*g+.01566*b)*k);
  const blue=acesFit((.0284*r+.13383*g+.83777*b)*k);
  const f=u*u*(3-2*u);
  const mix=(v,x)=>v+f*(Math.max(0,Math.min(1,x))-v);
  color.r=mix(r,1.60475*red-.53108*green-.07367*blue);
  color.g=mix(g,-.10208*red+1.10813*green-.00605*blue);
  color.b=mix(b,-.00327*red-.07276*green+1.07602*blue);
}

export const SKY_CYCLE_S = 1200; // 20-minute full day

const PHASE_ALIAS = {
  auto: null, sunny: 0.50, noon: 0.50, day: 0.50,
  sunrise: 0.26, dawn: 0.20, sunset: 0.74, dusk: 0.80,
  night: 0.92, midnight: 0.0, storm: 'storm', // [v345] 0.92 keeps moon mid-sky (not zenith-only)
};

let forcedPhase = null; // number 0..1 OR 'storm' OR null (auto clock)
let forcedStorm = null; // number 0..1 OR null
let forcedRun = null; // [v346] admin RUN CLOCK: { phase, t } = the clock runs at the 20-min rate from `phase` at epoch ms `t`

let parsedSearch, parsedSky;
function querySky() {
  if (typeof location === 'undefined') return null;
  const search = location.search;
  // Shared callers ask once or more per frame. Only replace the snapshot
  // when the actual URL changes (including in-page history navigation).
  if (search !== parsedSearch) {
    parsedSky = new URLSearchParams(search).get('sky');
    parsedSearch = search;
  }
  return parsedSky ?? null;
}
function readQuery() {
  try {
    const q = querySky();
    if (!q) return null;
    const key = String(q).toLowerCase();
    if (key in PHASE_ALIAS) return PHASE_ALIAS[key];
    const n = Number(q);
    return Number.isFinite(n) ? ((n % 1) + 1) % 1 : null;
  } catch { return null; }
}

function readWindow() {
  try {
    if (typeof window === 'undefined') return null;
    const w = window.__pfpSkyPhase;
    if (w == null || w === '' || w === 'auto') return null;
    if (typeof w === 'number' && Number.isFinite(w)) return ((w % 1) + 1) % 1;
    const key = String(w).toLowerCase();
    if (key in PHASE_ALIAS) return PHASE_ALIAS[key];
    const n = Number(w);
    return Number.isFinite(n) ? ((n % 1) + 1) % 1 : null;
  } catch { return null; }
}

/** Deterministic shared-clock phase in [0,1). phase 0 = midnight, 0.25 ≈ sunrise, 0.5 = noon, 0.75 ≈ sunset. */
export function skyPhase(nowMs = Date.now()) {
  if (forcedPhase == null && forcedRun) return ((forcedRun.phase + (nowMs - forcedRun.t) / 1000 / SKY_CYCLE_S) % 1 + 1) % 1; // [v346] admin RUN CLOCK from a chosen time
  const ov = forcedPhase != null ? forcedPhase : (readWindow() ?? readQuery());
  if (ov === 'storm') return 0.5; // noon colors under storm override; storm factor handled separately
  if (typeof ov === 'number' && Number.isFinite(ov)) return ((ov % 1) + 1) % 1;
  return (((nowMs / 1000) / SKY_CYCLE_S) % 1 + 1) % 1;
}

export function setPhase(p) {
  forcedRun = null;
  if (p == null || p === 'auto') { forcedPhase = null; forcedStorm = null; return; }
  if (typeof p === 'string') {
    const key = p.toLowerCase();
    if (key === 'storm') { forcedPhase = 'storm'; forcedStorm = 1; return; }
    if (key in PHASE_ALIAS) { forcedPhase = PHASE_ALIAS[key]; forcedStorm = null; return; }
  }
  const n = Number(p);
  if (Number.isFinite(n)) { forcedPhase = ((n % 1) + 1) % 1; forcedStorm = null; }
}

export function clearPhase() { forcedPhase = null; forcedStorm = null; forcedRun = null; }
/** [v346] admin RUN CLOCK: the sky runs at the normal 20-min rate starting from `phase` at epoch ms `t` (every client with the same {phase, t} agrees). */
export function runFrom(phase, t = Date.now()) { const n = Number(phase); if (!Number.isFinite(n)) return; forcedPhase = null; forcedRun = { phase: ((n % 1) + 1) % 1, t: Number(t) || Date.now() }; }
/** [v346] 0..1 phase -> 'HH:MM' (phase 0 = 00:00, 0.25 = 06:00, 0.5 = 12:00, 0.75 = 18:00) */
export function phaseClock(phase) { const m = Math.round((((Number(phase) || 0) % 1) + 1) % 1 * 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
export const skyOverride = () => (forcedPhase != null ? { mode: 'hold', phase: forcedPhase } : forcedRun ? { mode: 'run', ...forcedRun } : { mode: 'auto' });

export function isStormForced() {
  if (forcedStorm != null) return forcedStorm;
  try {
    const q = querySky();
    if (String(q || '').toLowerCase() === 'storm') return 1;
    if (typeof window !== 'undefined' && String(window.__pfpSkyPhase || '').toLowerCase() === 'storm') return 1;
  } catch {}
  return null;
}

/** Named visual bucket for tests / UI. */
export function phaseName(phase) {
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.12 || p >= 0.88) return 'night';
  if (p < 0.30) return 'sunrise';
  if (p < 0.62) return 'sunny';
  if (p < 0.88) return 'sunset';
  return 'night';
}

function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
function lerp(a, b, t) { return a + (b - a) * t; }
function smoothstep(e0, e1, x) { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); }

/** Sun elevation in [-1,1]: 0 at sunrise/sunset, +1 noon, -1 midnight. */
export function sunElevation(phase) {
  return Math.sin((phase - 0.25) * Math.PI * 2);
}

/** Unit sun direction (y up). [v384] Rises EAST (+x), arcs through the SOUTH (+z, ~25° tilt) and sets WEST (-x) in the foot frame (north = -z). */
const SUN_TILT = 25 * Math.PI / 180;
export function sunDir(phase, out = { x: 0, y: 1, z: 0 }) {
  const az = (phase - 0.25) * Math.PI * 2; // 0 sunrise (east), PI/2 noon, PI sunset (west)
  const up = Math.sin(az);
  out.x = Math.cos(az);
  out.y = up * Math.cos(SUN_TILT);
  out.z = up * Math.sin(SUN_TILT);
  const len = Math.hypot(out.x, out.y, out.z) || 1;
  out.x /= len; out.y /= len; out.z /= len;
  return out;
}

/** Moon opposite the sun arc (visible when sun is below horizon). */
export function moonDir(phase, out = { x: 0, y: 1, z: 0 }) {
  sunDir((phase + 0.5) % 1, out);
  // Compress the visible arc continuously. The previous piecewise lift
  // jumped at the horizon and again at heights .28 and .55.
  const up=out.y, blend=smoothstep(-.23,.06,up);
  const altitude=lerp(up,.32+.18*Math.max(0,up),blend);
  const scale=Math.sqrt(Math.max(0,1-altitude*altitude))/Math.max(1e-6,Math.hypot(out.x,out.z));
  out.x*=scale; out.z*=scale; out.y=altitude;
  const len = Math.hypot(out.x, out.y, out.z) || 1;
  out.x /= len; out.y /= len; out.z /= len;
  return out;
}

function col(r, g, b) { return { r, g, b }; }
function mixC(a, b, t) { return col(lerp(a.r, b.r, t), lerp(a.g, b.g, t), lerp(a.b, b.b, t)); }

// Private palette inputs: mixed outputs remain independent mutable samples.
// --- sky palette (linear-ish working space; renderer ACES + sRGB handles display)
const zenithDay = col(0.22, 0.52, 0.95);      // rich azure-cobalt (ACES-bright)
const midDay = col(0.42, 0.68, 0.98);         // cerulean
const horizDay = col(0.48, 0.74, 0.96);       // tropical turquoise-blue haze (not washed white)

const zenithRise = col(0.10, 0.12, 0.38);     // twilight indigo
const midRise = col(0.42, 0.22, 0.48);        // violet / plum
const horizRise = col(1.0, 0.52, 0.28);       // coral / tangerine

const zenithSet = col(0.08, 0.08, 0.28);
const midSet = col(0.48, 0.18, 0.42);         // magenta
const horizSet = col(1.0, 0.42, 0.14);        // molten amber

const zenithNight = col(0.008, 0.018, 0.055);  // midnight indigo / abyssal sapphire
const midNight = col(0.03, 0.055, 0.12);
const horizNight = col(0.06, 0.09, 0.16);

const stormZen = col(0.012, 0.016, 0.03);
const stormMid = col(0.05, 0.07, 0.09);
const stormHoriz = col(0.07, 0.10, 0.13);
const sunColDay = col(1.0, 0.92, 0.78);
const sunColGold = col(1.0, 0.62, 0.28);
const hemiSkyN = col(0.18, 0.28, 0.48);
const hemiSkyDim = col(0.35, 0.45, 0.7), hemiSkyBright = col(0.55, 0.72, 0.95);
const hemiGroundDim = col(0.08, 0.12, 0.14), hemiGroundBright = col(0.22, 0.28, 0.22);
const hemiStorm = col(0.25, 0.32, 0.4);

/**
 * Evaluate full lighting / sky state for a phase + storm factor.
 * storm 0 = fair weather day/night; storm 1 = full tempest (stars off, dark sky).
 */
export function evalSky(phase, storm = 0, nowMs = Date.now()) {
  const p = ((phase % 1) + 1) % 1;
  const st = clamp01(storm);
  const elev = sunElevation(p);
  const name = phaseName(p);
  const sd = sunDir(p);
  const md = moonDir(p);

  // dayAmount: 1 at noon, 0 deep night; twilight softens edges
  const dayAmt = smoothstep(-0.12, 0.35, elev);
  const nightAmt = 1 - smoothstep(-0.05, 0.25, elev);
  const golden = smoothstep(0.05, 0.0, Math.abs(elev) - 0.08) * smoothstep(-0.15, 0.05, elev); // near horizon, sun up
  // Phase names belong to the UI. Their hard thresholds used to
  // switch the entire sky palette in one frame.
  const sunriseW = smoothstep(.119,.214,p)*smoothstep(.344,.271,p);
  const sunsetW = smoothstep(.589,.714,p)*smoothstep(.888,.786,p);
  const goldenW = Math.max(sunriseW, sunsetW, golden * 0.85);

  let zenith = mixC(zenithNight, zenithDay, dayAmt);
  let mid = mixC(midNight, midDay, dayAmt);
  let horiz = mixC(horizNight, horizDay, dayAmt);
  zenith = mixC(zenith, mixC(zenithRise, zenithSet, sunsetW / Math.max(1e-6, sunriseW + sunsetW || 1)), goldenW * 0.85);
  mid = mixC(mid, mixC(midRise, midSet, sunsetW / Math.max(1e-6, sunriseW + sunsetW || 1)), goldenW);
  horiz = mixC(horiz, mixC(horizRise, horizSet, sunsetW / Math.max(1e-6, sunriseW + sunsetW || 1)), Math.min(1, goldenW * 1.15));

  // storm darkens everything toward STORM_FOG-ish
  zenith = mixC(zenith, stormZen, st);
  mid = mixC(mid, stormMid, st);
  horiz = mixC(horiz, stormHoriz, st);

  // sun / moon visibility
  const sunVis = clamp01(smoothstep(-0.18, 0.06, elev)) * (1 - st * 0.92);
  const moonVis = clamp01(smoothstep(0.08, -0.05, elev)) * (1 - st);
  const starVis = clamp01(nightAmt * nightAmt) * (1 - st) * (1 - dayAmt * 0.15);

  // light colors
  const sunCol = mixC(sunColDay, sunColGold, goldenW);
  const moonCol = col(0.72, 0.82, 0.98);

  // scene lights (readable night!)
  const sunIntensity = lerp(0.0, 1.85, clamp01(elev * 0.55 + 0.55)) * (1 - 0.55 * st) * smoothstep(.0,.39,sunVis);
  // moonlight fill when sun is down — keep playable
  const moonIntensity = lerp(0, 0.72, moonVis) * (1 - st);
  // Crossfade along a short arc over the horizon. Direct interpolation
  // of opposite solar and lunar vectors can pass through zero.
  const w=smoothstep(-.143,.057,elev);
  const keyIntensity = Math.max(.15,sunIntensity,moonIntensity*.85);
  const keyColor = w===0?moonCol:w===1?sunCol:mixC(moonCol,sunCol,w);
  const x=lerp(md.x,sd.x,w),y=lerp(md.y,sd.y,w)+2.4*w*(1-w),z=lerp(md.z,sd.z,w);
  const len=Math.hypot(x,y,z)||1;
  const keyDir = {x:x/len,y:y/len,z:z/len};

  const hemiSky = mixC(hemiSkyDim, hemiSkyBright, dayAmt);
  const hemiGnd = mixC(hemiGroundDim, hemiGroundBright, dayAmt);
  const hemiSkyF = mixC(mixC(hemiSkyN, hemiSky, dayAmt), hemiStorm, st);
  const hemiIntensity = lerp(0.55, 1.35, dayAmt) * (1 - 0.2 * goldenW) * (1 - 0.35 * st) + moonVis * 0.35;

  // fog / horizon match sky horizon
  const fogDens = (0.0007 + 0.0014 * (1 - dayAmt) + 0.0020 * st); // [v344] very light day fog so blue sky reads

  // cloud warmth (sunlit undersides at golden hour)
  const cloudWarm = goldenW * (1 - st);

  // rain only when storming
  const rainAlpha = .05*smoothstep(.25,.34,st) + .40*smoothstep(.25,1,st);

  return {
    phase: p, name, storm: st, elev, dayAmt, nightAmt, goldenW, sunriseW, sunsetW,
    sunDir: { ...sd }, moonDir: { ...md },
    sunVis, moonVis, starVis, cloudWarm, rainAlpha,
    zenith, mid, horiz,
    sunColor: sunCol, moonColor: moonCol,
    keyDir: { ...keyDir }, keyColor, keyIntensity,
    hemiSky: hemiSkyF, hemiGround: hemiGnd, hemiIntensity,
    fogColor: horiz, fogDensity: fogDens,
    exposure: lerp(0.92, 1.05, dayAmt) * (1 - 0.12 * goldenW) * (1 - 0.08 * st), // [v384] was 0.92..1.28 (washed out)
    nowMs,
  };
}

/** Convenience: evaluate from clock (+ optional storm). */
export function evalSkyNow(storm = 0, nowMs = Date.now()) {
  const forced = isStormForced();
  const st = forced != null ? forced : storm;
  return evalSky(skyPhase(nowMs), st, nowMs);
}

export const skyCycle = {
  SKY_CYCLE_S, skyPhase, setPhase, clearPhase, runFrom, phaseClock, skyOverride, phaseName, sunElevation, sunDir, moonDir,
  evalSky, evalSkyNow, isStormForced,
};

export default skyCycle;
