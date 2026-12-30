// PUMPFUN PIRATES · [v346] BANKSY's owner ADMIN MENU world tools (js/adminMenu.js mounts them inside #pfp-admin):
//   ☀️ TIME & WEATHER (t1819u "Give me time and weather control in admin menu"): time presets + 24 h slider (phase 0 = 00:00 ... 0.75 = 18:00),
//     ⏸ FREEZE TIME / ▶ RUN CLOCK, storm presets + intensity slider (game.stormOverride), ⚡ LIGHTNING, 🌐 SYNC ALL (every pirate) or LOCAL.
//   🧱 COLLISIONS (t1820u "add remove or move collisions"): 👁 SHOW (3D debug volumes within 140 m) + ✏️ EDIT (click to select, drag to move),
//     + BOX WALL / + CYLINDER (blockers '!col_*'), + PASS ZONE ('!noc_*' carves every check), move / resize / turn built-ins ('!cmod_<ob>'),
//     🗑 REMOVE ('!cdel_<ob>' for a built-in) + ↩ RESTORE.
// ZERO TRUST: the owner writes through the server (admin_world_put: owner-only, sanitized, pvp_terrain.pieces). The Realtime 'adm' poke
// { k: 'env' | 'col' } carries NO values: every pirate re-reads admin_world_get from the SERVER and applies only what it says.
import * as THREE from 'three';
import { HOLIDAYS, holidayChoice, resolveHoliday, holidayHint } from './holidayCalendar.js';
import { phaseClock, phaseName } from './skyCycle.js';
import { escHtml } from './safe.js';
import { POPULATION, POP_DENSITY, DENSITY_STEPS, applyPopulationWorld, applyStrongholdStatus, populationEnabled, populationDensity, localMarineDensity, setLocalMarineDensity } from './worldPopulation.js';

// ---------------- pure helpers (tests/v346AdminSkyAndCollisions.test.mjs) ----------------
export const TIME_PRESETS = [['auto', '🔄 AUTO', null], ['sunrise', '🌅 SUNRISE', 0.2604], ['noon', '☀️ NOON', 0.5], ['sunset', '🌇 SUNSET', 0.7396], ['night', '🌌 NIGHT', 0.9167], ['midnight', '🌑 MIDNIGHT', 0]];
// The shared weather protocol retains 3 decimals. The manual slider only
// sends whole percentages. Reserve one exact override for winter events.
const SNOW_PRESET = 0.275;
// Annual winter calendar is the same for every player: Dec 1 through Dec 26
// inclusive in the game's Eastern time zone (always UTC−05 in December).
// Do not store the automatic winter default as a manual world override.
export function seasonalSnowAt(now = Date.now()) {
  const d = new Date(now - 5 * 60 * 60 * 1000);
  return d.getUTCMonth() === 11 && d.getUTCDate() >= 1 && d.getUTCDate() <= 26;
}
export function applyWeather(env, game, now = Date.now()) {
  const e = env || DEFAULT_ENV, automatic = e.storm == null;
  const choice = holidayChoice(e.holiday), theme = resolveHoliday(choice, now);
  const winter = automatic && (choice === 'auto' ? seasonalSnowAt(now) : theme === 'christmas');
  const storm = automatic ? (winter && game?.mode === 'pvp' ? SNOW_PRESET : null)
    : clamp(+e.storm, 0, 1);
  if (game) {
    game.holiday = theme;
    game.snow = winter || e.storm === SNOW_PRESET;
    game.stormOverride = storm;
    if (storm !== null) game.storm = storm;
  }
  // Storm Hunt / Daily retain their normal storm curve when weather is Auto.
  return { snow: winter || e.storm === SNOW_PRESET, storm, seasonal: winter };
}
export const STORM_PRESETS = [['auto', '🌤 AUTO', null], ['clear', '☀️ CLEAR', 0], ['squall', '🌦 SQUALL', 0.42], ['tempest', '⛈ TEMPEST', 1]];
export const SKY_CYCLE_MS = 1200 * 1000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (p) => (((Number(p) || 0) % 1) + 1) % 1;
export const sliderToPhase = (v) => clamp(Math.round(Number(v) || 0), 0, 1000) / 1000;
export const phaseToSlider = (p) => Math.round(wrap(p) * 1000) % 1000;
export const phaseBadge = (p) => `${phaseClock(p)} · ${phaseName(p).toUpperCase()}`;
export const DEFAULT_ENV = Object.freeze({ holiday: 'auto', mode: 'auto', phase: 0.5, t: 0, storm: null, bolt: 0, bt: 0 });
/** where the sky is under an env at `now` (auto = the shared UTC clock) */
export function envPhase(env, now = Date.now()) { const e = env || DEFAULT_ENV;
  if (e.mode === 'hold') return wrap(e.phase);
  if (e.mode === 'run') return wrap(e.phase + (now - (e.t || now)) / SKY_CYCLE_MS);
  return wrap(now / SKY_CYCLE_MS); }
/** the owner's next env after one control: { k: 'time', id } | { k: 'slider', v } | { k: 'freeze' } | { k: 'storm', v } | { k: 'bolt' } */
export function envStep(cur, act, now = Date.now()) { const e = { ...DEFAULT_ENV, ...(cur || {}) };
  if (act.k === 'holiday') return { ...e, holiday: holidayChoice(act.id) };
  if (act.k === 'time') { const p = TIME_PRESETS.find(x => x[0] === act.id); if (!p) return e; if (p[2] === null) return { ...e, mode: 'auto', phase: envPhase(e, now), t: now };
    return { ...e, mode: e.mode === 'run' ? 'run' : 'hold', phase: p[2], t: now }; }
  if (act.k === 'slider') return { ...e, mode: e.mode === 'run' ? 'run' : 'hold', phase: sliderToPhase(act.v), t: now };
  if (act.k === 'freeze') { const ph = envPhase(e, now); return e.mode === 'hold' ? { ...e, mode: 'run', phase: ph, t: now } : { ...e, mode: 'hold', phase: ph, t: now }; }
  if (act.k === 'storm') return { ...e, storm: act.v === null || act.v === undefined ? null : clamp(Number(act.v) || 0, 0, 1) };
  if (act.k === 'stormPreset' && act.id === 'snow') return { ...e, storm: SNOW_PRESET };
  if (act.k === 'stormPreset') { const p = STORM_PRESETS.find(x => x[0] === act.id); return p ? { ...e, storm: p[2] } : e; }
  if (act.k === 'bolt') return { ...e, bolt: (e.bolt | 0) + 1, bt: now };
  return e; }
/** make this client's sky + weather follow an env (sky = js/skyCycle.js API, game = main.js game) */
export function applyEnv(env, sky, game, now = Date.now()) { const e = env || DEFAULT_ENV;
  if (sky) { if (e.mode === 'hold') sky.setPhase(wrap(e.phase)); else if (e.mode === 'run') sky.runFrom(wrap(e.phase), e.t || now); else sky.clearPhase(); }
  applyWeather(e, game, now + (game?.holidayOffset || 0));
  return e; }
export const freezeLabel = (env) => (env?.mode === 'hold' ? '▶ RUN CLOCK' : '⏸ FREEZE TIME');
export const timeActive = (env) => { const e = env || DEFAULT_ENV; if (e.mode === 'auto') return 'auto'; const p = TIME_PRESETS.find(x => x[2] !== null && Math.abs(wrap(e.phase) - x[2]) < 0.0015); return e.mode === 'hold' && p ? p[0] : null; };
export const stormActive = (env) => { const s = env?.storm; if (s === SNOW_PRESET) return 'snow'; if (s === null || s === undefined) return 'auto'; return (STORM_PRESETS.find(x => x[2] !== null && Math.abs(x[2] - s) < 0.006) || [null])[0]; };
// ---- collisions ----
export const COL_DEFAULT = { box: { s: 'box', w: 4, d: 1.2, h: 4 }, cyl: { s: 'cyl', r: 2, h: 4 }, noc: { s: 'box', w: 4, d: 4, h: 6 } };
export function newColId(kind, now = Date.now(), rnd = Math.random) { return `!${kind === 'noc' ? 'noc' : 'col'}_${now.toString(36)}${Math.floor(rnd() * 1679616).toString(36).padStart(4, '0')}`.slice(0, 29); }
/** a new blocker / pass zone 4 m in front of (x, z, yaw) standing on ground y */
export function spawnShape(kind, x, z, yaw, y) { const D = COL_DEFAULT[kind] || COL_DEFAULT.box, f = 4.5, cx = x + Math.sin(yaw) * f, cz = z + Math.cos(yaw) * f;
  const o = { s: D.s, x: +cx.toFixed(2), z: +cz.toFixed(2), y0: +(y - (kind === 'noc' ? 1.5 : 0.3)).toFixed(2), y1: +(y - (kind === 'noc' ? 1.5 : 0.3) + D.h).toFixed(2) };
  if (D.s === 'cyl') o.r = D.r; else { o.w = D.w; o.d = D.d; o.yaw = +(-yaw).toFixed(3); } return o; }
/** one field edit from the panel (rot in degrees); returns a new record */
export function editShape(rec, field, value) { const o = { ...rec }, v = Number(value); if (!Number.isFinite(v)) return o;
  if (field === 'x' || field === 'z') o[field] = clamp(v, -1500, 1500);
  else if (field === 'y0') { o.y0 = clamp(v, -60, 400); if (o.y1 !== undefined && o.y1 < o.y0 + 0.2) o.y1 = o.y0 + 0.2; }
  else if (field === 'y1') { o.y1 = clamp(v, -60, 400); if (o.y0 !== undefined && o.y1 < o.y0 + 0.2) o.y0 = o.y1 - 0.2; }
  else if (field === 'w') { if (o.s === 'cyl') o.r = clamp(v / 2, 0.2, 60); else o.w = clamp(v, 0.2, 120); }
  else if (field === 'r') o.r = clamp(v, 0.2, 60);
  else if (field === 'd') o.d = clamp(v, 0.2, 120);
  else if (field === 'rot') o.yaw = clamp(v * Math.PI / 180, -7, 7);
  return o; }

// ---------------- runtime ----------------
export const WORLD_CSS = `
#pfp-admin .tw,#pfp-admin .cl{border:1px solid #d9a93c44;border-radius:12px;padding:7px;background:#0c0b09;margin-bottom:4px}
#pfp-admin .pop-world{display:grid;gap:5px}
#pfp-admin .pop-world button{width:100%;min-height:44px;white-space:normal;text-align:left;padding-inline:10px}
#pfp-admin .pop-world button:disabled{opacity:.62;cursor:default}
#pfp-admin .pop-world p,#pfp-admin .pop-world [role=status]{font:500 12px/1.35 system-ui;margin:2px;color:#e1d7c4}
#pfp-admin .g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
#pfp-admin .g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
#pfp-admin .tw button,#pfp-admin .cl button{font:600 11px system-ui,sans-serif;padding:6px 4px;border-radius:9px;border:1px solid #d9a93c66;background:#1b1712;color:#f3e3b5;cursor:pointer;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#pfp-admin .tw button.on,#pfp-admin .cl button.on{background:linear-gradient(#ffd36b,#c78d1c);color:#161007;border-color:#fff1c4}
#pfp-admin .tw button.bolt{border-color:#9fd8ff;color:#d8f1ff}
#pfp-admin .sl{display:flex;align-items:center;gap:8px;margin:7px 0 5px}
#pfp-admin .sl input[type=range]{flex:1;min-width:0;accent-color:#ffd36b}
#pfp-admin .badge{font:700 11px system-ui;min-width:104px;text-align:center;padding:3px 6px;border-radius:999px;background:#2a1f0c;border:1px solid #d9a93c88;color:#ffe3a0}
#pfp-admin .tw .wide{width:100%;margin-bottom:6px}
#pfp-admin button.minimap-setting{min-height:44px}
#pfp-admin .holiday-row{display:flex;align-items:center;gap:12px;margin-top:8px;color:#ffdc8d;font:700 12px system-ui}
#pfp-admin .holiday-row select{flex:1;min-width:0;max-width:100%;border-radius:8px;border:1px solid #c79449;background:#142633;color:#fff3db;font:600 14px system-ui;padding:8px 10px;cursor:pointer}
#pfp-admin .holiday-row select:focus-visible{outline:2px solid #90f8ed}
#pfp-admin .tw .holiday-note{margin:5px 0 9px;color:#c8e3e7;font:12px/1.45 system-ui}
#pfp-admin .tw [hidden]{display:none}
#pfp-admin h4 .sync{font-size:10px}
#pfp-admin h4 .sync.on{border-color:#63e6f0;color:#a8f6ff}
#pfp-admin .sv{font:600 10px system-ui;color:#8fe3a0;letter-spacing:.04em}
#pfp-admin .sv.busy{color:#ffd36b}
#pfp-admin .sv.err{color:#ff8a8a}
#pfp-admin .cl .g3{margin-top:5px}
#pfp-admin .cl .cancel-drag{width:100%;margin-top:5px;border-color:#85cbe7;color:#b9e9fa}
#pfp-admin .cl .cancel-drag[hidden]{display:none}
#pfp-admin .cl .add-noc{border-color:#25e878;color:#9df5c0}
#pfp-admin .cl .sel{margin-top:6px;padding:6px;border-radius:10px;border:1px solid #ffffff18;background:#ffffff06}
#pfp-admin .cl .sel .t{font-weight:700;color:#fff3d0;font-size:12px;margin-bottom:5px;display:flex;align-items:center;gap:6px}
#pfp-admin .cl .sel .t i{width:10px;height:10px;border-radius:3px;display:inline-block;flex:none}
#pfp-admin .cl .f{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}
#pfp-admin .cl .f label{display:flex;flex-direction:column;font:600 9px system-ui;letter-spacing:.06em;color:#bba77a;min-width:0}
#pfp-admin .cl .f input{background:#15120e;color:#f3e3b5;border:1px solid #d9a93c55;border-radius:7px;padding:4px;font:12px system-ui;min-width:0;width:100%;box-sizing:border-box}
#pfp-admin .cl .ng{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;margin-top:5px}
#pfp-admin .cl .del{border-color:#ff5b6e;color:#ffb3bd}
#pfp-admin .cl .rest{margin-top:6px;font-size:11px;color:#bba77a}
#pfp-admin .cl .rest .r{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:3px 0;border-bottom:1px solid #ffffff0d}
#pfp-admin .cl .hint{font-size:11px;color:#cbb88e;margin:5px 0;line-height:1.35}
#pfp-admin .cl .review{padding:7px;border:1px solid #ff7280;border-radius:8px;margin-top:7px;color:#ffd8dc}
#pfp-admin .cl .review p{margin:3px 0 7px;line-height:1.3}
#pfp-admin .cl button:focus-visible{outline:2px solid #ffe08f;outline-offset:2px}
#pfp-admin .cl button:disabled,#pfp-admin .cl fieldset:disabled{opacity:.62;cursor:default}
#pfp-admin .cl fieldset{border:0;padding:0;margin:0;min-width:0}
#pfp-admin .cl .review button,#pfp-admin .cl button[data-w="remove"],#pfp-admin .cl button[data-w="edit"]{white-space:normal;text-overflow:clip;min-height:34px}
@media (pointer:coarse){#pfp-admin .cl button[data-w="show"],#pfp-admin .cl button[data-w="edit"],#pfp-admin .cl button[data-w="add"],#pfp-admin .cl button[data-w="remove"],#pfp-admin .cl .review button{min-height:44px;white-space:normal;text-overflow:clip}}
`;
const C_OB = 0xffb340, C_COL = 0xff3b5c, C_NOC = 0x25e878, C_MOD = 0x3ce8ff, C_DEL = 0x9a8f80;
const HEX = { ob: '#ffb340', col: '#ff3b5c', noc: '#25e878', mod: '#3ce8ff', del: '#9a8f80' };

export function createWorldAdmin(o) {
  const { dock, game, camera, canvas, call, send, toast, isOwner, invRead } = o;
  const st = { env: { ...DEFAULT_ENV }, sync: true, world: {}, show: false, edit: false, sel: null, saving: 0, saved: true, err: '', restOpen: false, lastFetch: 0, fetchT: 0, lastBolt: -1, firstFetch: true, obN: -1, at: null };
  applyWeather(st.env, game); // start the annual default before network world settings arrive
  const FMod = () => dock()?.layout?.FM || null;
  const sky = () => globalThis.__pfpSky ? { setPhase: globalThis.__pfpSky.setPhase, clearPhase: globalThis.__pfpSky.clearPhase, runFrom: globalThis.__pfpSky.cycle?.runFrom } : null;
  const skyApi = () => { const s = sky(); return s && s.runFrom ? s : null; };
  // ---- the SERVER's world -> this client (everyone) ----
  const MINIMAP_ID = "!hud_minimap", CREW_ASHORE_ID = "!crew_ashore";
  let crewAshoreReady=false,crewAshoreBusy=false,crewAshoreMessage="";
  let minimapReady=false,minimapBusy=false,minimapMessage="",worldRoom=null;
  let populationReady=false, densityReady=false, marineDensityReady=false, holidayReady=false, populationBusy=false, practiceBusy=false, populationMessage='';
  function applyWorld(world, fromServer = true) {
    // A newer authoritative snapshot invalidates any uncommitted local drag.
    drag = null; rec2 = null;
    st.world = { ...(world || {}) };
    if(fromServer){applyPopulationWorld(st.world,densityReady,marineDensityReady);game.worldMinimapHidden=minimapReady&&st.world[MINIMAP_ID]?.enabled===false;game.worldCrewAshore=!(crewAshoreReady&&st.world[CREW_ASHORE_ID]?.enabled===false);}
    const env = st.world['!env'];
    if (!(isOwner() && !st.sync && fromServer)) { // the owner in LOCAL keeps his own sky
      const e = env ? { ...DEFAULT_ENV, ...env } : { ...DEFAULT_ENV };
      if (!(isOwner() && fromServer && st.envDirty)) { st.env = e; if(fromServer)st.envErr=false; applyEnv(e, skyApi(), game); }
      const b = env ? env.bolt | 0 : 0; // ⚡ a NEW bolt the server saved in the last 15 s strikes here too (never on the first read, never twice)
      if (st.lastBolt >= 0 && b > st.lastBolt && Date.now() - (env?.bt || 0) < 15000 && st.myBolt !== b) game.adminBolt = 1;
      st.lastBolt = Math.max(st.lastBolt, b); }
    applyCols(); paint(); }
  function applyCols() { const FM = FMod(); if (!FM?.applyAdminColliders) return false; FM.applyAdminColliders(st.world); st.obN = FM.MAP_CIRCS().length + FM.MAP_BOXES().length; st.vizDirty = true; return true; }
  const newer=at=>!st.at||(typeof at==='string'&&Date.parse(at)>=Date.parse(st.at));
  async function fetchWorld() { const began=Date.now(); st.lastFetch = performance.now(); const r = await invRead('admin_world_get').catch(() => null);
    if (r?.ok && r.world && typeof r.world === 'object' && newer(r.at)) {
      // Estimate server epoch at the midpoint of this request. Skip stalled responses.
      const end=Date.now();
      if(Number.isFinite(r.serverNow) && end-began>=0 && end-began<4000)
        game.holidayOffset=Math.round(r.serverNow-(began+end)/2);
      applyStrongholdStatus(r.strongholdV1,r.serverNow,performance.now(),r.strongholdGoldV1);
      game.raidRoleProbeV1=r.raidRoleProbeV1===true;game.raidRoleCertifiedV1=r.raidRoleCertifiedV1===true;game.raidRewardV1=r.raidRewardV1===true;game.raidV1=r.raidV1===true;game.raidV1Until=performance.now()+90000;
      game.raidEventRoom=typeof r.raidEventRoom==="string"?r.raidEventRoom:null;
      crewAshoreReady=r.crewAshoreV1===true;minimapReady=r.minimapV1===true;populationReady=r.populationV1===true;densityReady=r.populationDensityV1===true;marineDensityReady=densityReady&&r.marineDensityV1===true;holidayReady=r.holidayV1===true;st.at=r.at;applyWorld(r.world,true);
    } return r; }
  function poke(m) { if (!m || typeof m !== 'object' || !['env','col','population','navigation','raid'].includes(m.k)) return false;
    const wait = Math.max(0, 600 - (performance.now() - st.lastFetch)); clearTimeout(st.fetchT); st.fetchT = setTimeout(() => fetchWorld(), wait + Math.random() * 250); return true; }
  async function toggleMinimap(){
    if(!isOwner()||!minimapReady||minimapBusy)return;
    const enabled=game.worldMinimapHidden===true;
    minimapBusy=true;minimapMessage='Saving Harbor minimap setting…';paintMinimap();
    const r=await call('admin_world_put',{set:{[MINIMAP_ID]:{enabled}}}).catch(()=>null);
    minimapBusy=false;
    if(r?.ok&&r.world?.[MINIMAP_ID]?.enabled===enabled){
      if(newer(r.at)){st.at=r.at;Object.assign(st.world,r.world);game.worldMinimapHidden=!enabled;}
      minimapMessage='Saved for all Harbor servers.';send('adm',{k:'navigation'});
    }else minimapMessage='Could not save. Setting unchanged.';
    paintMinimap();
  }
  async function toggleCrewAshore(){
    if(!isOwner()||!crewAshoreReady||crewAshoreBusy)return;
    const enabled=game.worldCrewAshore===false;
    crewAshoreBusy=true;crewAshoreMessage='Saving shared crew setting…';paintCrewAshore();
    // A user can click after unrelated world edits. Refresh the actual CAS
    // timestamp first, while retaining the user's explicitly clicked intent.
    const fresh=await fetchWorld().catch(()=>null);
    if(!fresh?.ok||fresh.crewAshoreV1!==true){
      crewAshoreBusy=false;crewAshoreMessage='Unable to read current server setting. Try again.';paintCrewAshore();return;
    }
    if((game.worldCrewAshore!==false)===enabled){
      crewAshoreBusy=false;crewAshoreMessage='Already saved for all Harbor servers.';paintCrewAshore();return;
    }
    const r=await call('admin_world_put',{set:{[CREW_ASHORE_ID]:{enabled}},expectedAt:st.at??null}).catch(()=>null);
    if(r?.ok&&r.world?.[CREW_ASHORE_ID]?.enabled===enabled){
      if(newer(r.at)){st.at=r.at;Object.assign(st.world,r.world);game.worldCrewAshore=enabled;}
      crewAshoreMessage='Saved for all Harbor servers.';send('adm',{k:'navigation'});
    }else {
      await fetchWorld().catch(()=>null);
      crewAshoreMessage=(game.worldCrewAshore!==false)===enabled?'Already saved for all Harbor servers.':
        r?.status===403?'Owner session required. Sign in again and retry.':
        r?.status===409?'Server setting changed. Try again.':
        'Could not save server setting. Try again.';
    }
    crewAshoreBusy=false;paintCrewAshore();
  }
  async function togglePopulation(id){
    if(!isOwner()||!populationReady||populationBusy||!Object.hasOwn(POPULATION,id))return;
    const key=POPULATION[id].key, enabled=!populationEnabled(id);
    populationBusy=true;populationMessage='Saving shared setting…';paintPopulation();
    const r=await call('admin_world_put',{set:{[key]:{enabled}}}).catch(()=>null);
    populationBusy=false;
    if(r?.ok&&r.world?.[key]?.enabled===enabled){
      if(newer(r.at)){st.at=r.at;Object.assign(st.world,r.world);applyPopulationWorld(r.world,densityReady,marineDensityReady);}
      populationMessage='Shared setting saved.';send('adm',{k:'population'});
    }else populationMessage='Could not save. Setting unchanged.';
    paintPopulation();
  }
  async function setDensity(id,percent){
    if(!isOwner()||!densityReady||populationBusy||!Object.hasOwn(POP_DENSITY,id)||(id==='marine'&&!marineDensityReady)||!DENSITY_STEPS.includes(percent))return;
    const key=POP_DENSITY[id].key;
    populationBusy=true;populationMessage='Saving shared density…';paintPopulation();
    const r=await call('admin_world_put',{set:{[key]:{percent}}}).catch(()=>null);
    populationBusy=false;
    if(r?.ok&&r.world?.[key]?.percent===percent){
      if(newer(r.at)){st.at=r.at;Object.assign(st.world,r.world);applyPopulationWorld(r.world,densityReady,marineDensityReady);}
      populationMessage='Shared density saved (device budgets apply).';send('adm',{k:'population'});
    }else populationMessage='Could not save density. Setting unchanged.';
    paintPopulation();
  }
  async function spawnPracticePilly(){
    if(!isOwner()||practiceBusy||typeof dock()?.spawnPracticePilly!=='function')return;
    practiceBusy=true;paintPopulation();
    const r=await dock().spawnPracticePilly().catch(()=>({ok:false,why:'Practice spawn unavailable.'}));
    practiceBusy=false;populationMessage=r.ok?'Practice Pilly spawned locally · no loot or XP.':r.why||'Could not spawn a practice Pilly.';
    toast(populationMessage);paintPopulation();
  }
  // ---- owner writes ----
  let envT=0, pending=null, writing=null;
  function setEnv(next, now=false) {
    st.env=next;
    if(st.sync){
      // Hold the actual shared snapshot. A local preview may start before debounce expires.
      pending={...next};
      if(!holidayReady)delete pending.holiday;
      st.envDirty=true;st.envErr=false;
      clearTimeout(envT);
      envT=setTimeout(flushEnv,now?0:250);
    }
    applyEnv(next,skyApi(),game);
    if(game.holidayRehearsal && game.holiday!==st.rehearsalTheme)game.holidayRehearsal=0;
    paintEnv();
  }
  // The server always returns its sanitized !env, never just a success boolean.
  function envReceipt(value){
    return value && typeof value==='object' && !Array.isArray(value) &&
      ['auto','hold','run'].includes(value.mode) && Number.isFinite(value.phase) &&
      Number.isFinite(value.t) && (value.storm===null || Number.isFinite(value.storm)) &&
      Number.isInteger(value.bolt) && Number.isFinite(value.bt) &&
      (!Object.hasOwn(value,'holiday') || holidayChoice(value.holiday)===value.holiday);
  }
  function reconcileEnv(){
    if(!st.sync || pending)return; // Never overwrite a queued newer edit or LOCAL preview.
    st.env={...DEFAULT_ENV,...st.world['!env']};
    applyEnv(st.env,skyApi(),game);paintEnv(true);
  }
  async function flushEnv(){
    if(writing) return writing;
    writing=(async()=>{
      while(pending){
        const sent=pending; pending=null;
        let r=null;try{r=await call('admin_world_put',{set:{'!env':sent}});}catch{}
        const saved=r?.ok===true && r.world?.['!env'];
        if(envReceipt(saved)){
          if(newer(r.at)){st.world['!env']=saved; if(r.at)st.at=r.at;}
          st.envErr=false;
          if(Object.hasOwn(sent,'holiday') && holidayChoice(saved.holiday)!==holidayChoice(sent.holiday))
            toast('Holiday sync unavailable on this server.');
          // Apply the latest authoritative snapshot, including server normalization.
          // A newer poll may already have replaced this response; never rewind it.
          reconcileEnv();
          send('adm',{k:'env'});
        }else{
          st.envErr=true;
          // Optimistic lightning was local only if the authoritative counter did not advance.
          if(st.myBolt===sent.bolt && (st.world['!env']?.bolt||0)<sent.bolt){
            if(st.lastBolt===sent.bolt)st.lastBolt=st.world['!env']?.bolt||0;
            st.myBolt=undefined;
          }
          reconcileEnv();
          toast(`Sky sync unconfirmed · ${r?.error||'no server confirmation'}`);
        }
      }
    })();
    try { await writing; } finally { writing=null;st.envDirty=!!pending;paintEnv(); }
  }
  function bolt() { const next = envStep(st.env, { k: 'bolt' }); game.adminBolt = 1; if (st.sync) { st.myBolt = next.bolt; st.lastBolt = next.bolt; setEnv(next, true); } else st.env = next; }
  // ---- collisions: records + save ----
  const pend = new Map(); let colT = 0;
  function put(id, rec) { if (rec) st.world[id] = rec; else delete st.world[id]; pend.set(id, rec || null); applyCols(); st.saved = false; paintSave(); clearTimeout(colT); colT = setTimeout(flushCols, 400); }
  async function flushCols() { if (!pend.size) return; const set = Object.fromEntries(pend); pend.clear(); st.saving++; paintSave();
    const r = await call('admin_world_put', { set }); st.saving--; if (r?.ok) { st.err = ''; if (!pend.size) st.saved = true; send('adm', { k: 'col' }); } else { st.err = r?.error || 'offline'; for (const [k, v] of Object.entries(set)) if (!pend.has(k)) pend.set(k, v); }
    paintSave(); }
  // selection = { kind: 'col' | 'noc' | 'ob', id: piece id ('!col_*' / '!noc_*') or the built-in's ob id }
  function selRec() { const s = st.sel; if (!s) return null; if (s.kind !== 'ob') return st.world[s.id] || null; const FM = FMod(); if (!FM) return null;
    const mod = st.world['!cmod_' + s.id]; if (mod) return mod; const ob = FM.obstacleIds().get(s.id); return ob ? FM.obstacleShape({ ...ob, x: ob.ox ?? ob.x, z: ob.oz ?? ob.z }) : null; }
  function setSel(rec) { const s = st.sel; if (!s || !rec) return; if (s.kind === 'ob') { const { s: sh, x, z, w, d, yaw, r } = rec; put('!cmod_' + s.id, sh === 'cyl' ? { s: sh, x, z, r } : { s: sh, x, z, w, d, yaw }); } else put(s.id, rec); paintSel(); }
  function meFoot() { const d = dock(), FM = FMod(), L = d?.layout; if (!d || !FM || !L) return null; const w = d.onFoot ? d.walker?.w : null, s = o.player?.();
    const hx = w ? w.x : (s?.x || 0), hz = w ? w.z : (s?.z || 0), [x, z] = L.harborToFoot(hx, hz), yaw = w ? w.yaw : (s?.yaw || 0);
    const g = d.world?.stand ? d.world.stand(hx, hz) : FM.H(x, z); return { x, z, yaw, y: Number.isFinite(g) ? g : 0, hx, hz, fy: w ? w.y : g }; }
  function add(kind) { const me = meFoot(); if (!me) return toast('go ashore / sail into the Harbor first'); const id = newColId(kind), rec = spawnShape(kind === 'cyl' ? 'cyl' : kind, me.x, me.z, me.yaw, me.y);
    put(id, rec); st.sel = { kind: kind === 'noc' ? 'noc' : 'col', id }; if (!st.show) st.show = true; if (!st.edit) st.edit = true; toast(kind === 'noc' ? '🟩 PASS ZONE ADDED · nothing blocks inside it' : kind === 'cyl' ? '🔴 CYLINDER ADDED' : '🔴 BOX WALL ADDED'); paint(); }
  // Custom volumes were permanent on first press. Review the exact selection
  // before we even enqueue a write; a stale review cannot remove another box.
  let removal = null;
  const canEdit = () => isOwner() && st.show && st.edit;
  const reviewShape = (rec) => JSON.stringify(rec);
  function cancelRemoval(focus = true) {
    if (!removal) return false;
    removal = null; paintSel();
    if (focus) q('[data-w="remove"]')?.focus({ preventScroll: true });
    return true;
  }
  function remove() {
    const s = st.sel, rec = selRec();
    if (!canEdit() || !s || !rec) return false;
    if (s.kind === 'ob') {
      if (st.world['!cdel_' + s.id]) return false;
      put('!cmod_' + s.id, null); put('!cdel_' + s.id, { d: 1 });
      toast('BUILT-IN COLLIDER REMOVED · RESTORE anytime'); paint(); return true;
    }
    if (!s.id.startsWith(s.kind === 'noc' ? '!noc_' : '!col_')) return false;
    removal = { id: s.id, kind: s.kind, shape: reviewShape(rec) }; paintSel();
    q('[data-w="cancel-remove"]')?.focus({ preventScroll: true });
    return true;
  }
  function confirmRemoval() {
    const r = removal, s = st.sel, rec = selRec();
    if (!r || !canEdit() || !s || !rec || r.id !== s.id || r.kind !== s.kind || r.shape !== reviewShape(rec)) {
      cancelRemoval(false); return false;
    }
    removal = null;
    put(s.id, null); st.sel = null; toast('CUSTOM COLLISION VOLUME REMOVED'); paint();
    q('[data-w="edit"]')?.focus({ preventScroll: true }); return true;
  }
  function restore(ob) { put('!cdel_' + ob, null); toast('↩ COLLIDER RESTORED'); paint(); }
  const removedList = () => Object.keys(st.world).filter(k => k.startsWith('!cdel_')).map(k => k.slice(6));
  // ---- 👁 the 3D debug volumes (foot frame, under the island's footGroup) ----
  const G = { root: null, box: null, cyl: null, eb: null, ec: null, mats: {}, list: [], at: null };
  function mats(col, ghost) { const k = col + (ghost ? 'g' : ''); return G.mats[k] ||= { fill: new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: ghost ? 0.04 : 0.2, depthWrite: false, side: THREE.DoubleSide }),
    line: new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: ghost ? 0.35 : 0.95, depthTest: false }), hi: new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: ghost ? .09 : .36, depthWrite: false, side: THREE.DoubleSide }),
    edge: new THREE.LineBasicMaterial({ color: 0xffedba, transparent: true, opacity: ghost ? .65 : 1, depthTest: false }),
    dash: new THREE.LineDashedMaterial({ color: col, opacity: .96, transparent:true, depthTest:false, dashSize:.15,gapSize:.095 }) }; }
  function ensureRoot() { const fg = dock()?.world?.footGroup; if (!fg) return null; if (G.root && G.root.parent === fg) return G.root;
    G.root = new THREE.Group(); G.root.name = 'admin_colliders'; G.root.renderOrder = 998; fg.add(G.root);
    G.box ||= new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); G.cyl ||= new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0);
    G.eb ||= new THREE.EdgesGeometry(G.box); G.ec ||= new THREE.EdgesGeometry(new THREE.CylinderGeometry(1, 1, 1, 24, 1).translate(0, 0.5, 0)); return G.root; }
  function vol(shape, y0, y1, col, kind, id, ghost) { const cyl = shape.s === 'cyl', m = mats(col, ghost), sel = st.sel && st.sel.kind === kind && st.sel.id === id;
    const g = new THREE.Group(), fill = new THREE.Mesh(cyl ? G.cyl : G.box, sel ? m.hi : m.fill), wire = new THREE.LineSegments(cyl ? G.ec : G.eb, kind === 'noc' && !sel ? m.dash : sel ? m.edge : m.line);
    if(kind==='noc'&&!sel)wire.computeLineDistances();
    fill.userData.pick = { kind, id }; fill.renderOrder = 998; wire.renderOrder = 999; g.add(fill, wire); const h = Math.max(0.2, y1 - y0);
    g.position.set(shape.x, y0, shape.z); if (cyl) g.scale.set(shape.r, h, shape.r); else { g.scale.set(shape.w, h, shape.d); g.rotation.y = shape.yaw || 0; } return g; }
  function rebuildViz(me) { const root = ensureRoot(), FM = FMod(); if (!root || !FM) return; for (const c of [...root.children]) root.remove(c); if (!st.show) { root.visible = false; return; } root.visible = true;
    const R = 140, near = (x, z) => Math.hypot(x - me.x, z - me.z) < R + 30, gy = (x, z) => { const a = FM.areaDeckAt ? FM.areaDeckAt(x, z) : null; return Math.max(FM.H(x, z), a ?? -1e9); };
    for (const b of FM.obstaclesNear(me.x, me.z, R)) { if (b.off) continue; if (b.mod) continue; if (b.del && !st.edit) continue; const y = gy(b.shape.x, b.shape.z) - 0.2;
      root.add(vol(b.shape, y, y + 3.2, b.del ? C_DEL : C_OB, 'ob', b.id, b.del)); }
    for (const [id, v] of Object.entries(st.world)) { if (!v || typeof v !== 'object') continue;
      if (id.startsWith('!col_') || id.startsWith('!noc_')) { if (!near(v.x, v.z)) continue; root.add(vol(v, v.y0, v.y1, id[1] === 'n' ? C_NOC : C_COL, id[1] === 'n' ? 'noc' : 'col', id)); }
      else if (id.startsWith('!cmod_')) { if (!near(v.x, v.z) || st.world['!cdel_' + id.slice(6)]) continue; const y = gy(v.x, v.z) - 0.2; root.add(vol(v, y, y + 3.2, C_MOD, 'ob', id.slice(6))); } }
    G.at = { x: me.x, z: me.z }; st.vizDirty = false; G.n = root.children.length; }
  // ---- ✏️ click to select, drag to move (capture phase: the walker / camera never see a press that lands on a collider) ----
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  let drag = null;
  function pickAt(e) { const cv = canvas || document.querySelector('canvas'); if (!cv || !G.root?.visible || !camera) return null; const r = cv.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
    const fills = []; G.root.traverse(x => { if (x.userData.pick) fills.push(x); }); const h = ray.intersectObjects(fills, false)[0]; return h ? { ...h.object.userData.pick, point: h.point } : null; }
  function footPoint(e, y) { const cv = canvas || document.querySelector('canvas'), r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); plane.constant = -y; if (!ray.ray.intersectPlane(plane, hit)) return null; const p = G.root.parent.worldToLocal(hit.clone()); return { x: p.x, z: p.z }; }
  function onDown(e) { if (!isOwner() || !st.edit || !st.show || e.button > 0) return; if (e.target !== (canvas || document.querySelector('canvas')) &&
      !(e.target?.id === 'te-ov' && document.documentElement.classList.contains('pfp-tedit'))) return;
    if (drag || removal) return;
    const p = pickAt(e); if (!p) { if(st.sel){st.sel=null;st.vizDirty=true;paint();}return; }
    e.stopImmediatePropagation(); e.preventDefault();
    try { e.target.setPointerCapture?.(e.pointerId); } catch {}
    st.sel = { kind: p.kind, id: p.id }; const rec = selRec(); st.vizDirty = true; paint();
    if (rec && !(p.kind === 'ob' && st.world['!cdel_' + p.id])) { const y = p.point.y, f = footPoint(e, y); if (f) {
      const key=p.kind==='ob'?'!cmod_'+p.id:p.id;
      drag = { y, dx: rec.x - f.x, dz: rec.z - f.z, id: e.pointerId, moved: false, key, before:st.world[key] };
    } } }
  function onMove(e) { if (!drag || e.pointerId !== drag.id) return; if(!isOwner()){cancelDrag(false);return;} e.stopImmediatePropagation(); e.preventDefault(); const f = footPoint(e, drag.y); if (!f) return; const rec = selRec(); if (!rec) return;
    rec2 = { ...rec, x: +(f.x + drag.dx).toFixed(2), z: +(f.z + drag.dz).toFixed(2) }; if(!drag.moved&&rec2.x===rec.x&&rec2.z===rec.z)return;
    drag.moved = true; liveSet(rec2); paintDrag(); }
  let rec2 = null;
  function liveSet(rec) { const s = st.sel; if (!s) return; const id = s.kind === 'ob' ? '!cmod_' + s.id : s.id; const v = s.kind === 'ob' ? (rec.s === 'cyl' ? { s: rec.s, x: rec.x, z: rec.z, r: rec.r } : { s: rec.s, x: rec.x, z: rec.z, w: rec.w, d: rec.d, yaw: rec.yaw }) : rec;
    st.world[id] = v; applyCols(); paintSelVals(); }
  function cancelDrag(notify=true) {
    if(!drag)return false;
    const d=drag;drag=null;rec2=null;
    if(d.moved){if(d.before===undefined)delete st.world[d.key];else st.world[d.key]=d.before;applyCols();}
    paint();if(notify&&d.moved)toast('COLLISION MOVE CANCELLED');return true;
  }
  function leaveCollisionEdit(){cancelDrag(false);cancelRemoval(false);st.edit=false;st.sel=null;st.vizDirty=true;paint();}
  function paintDrag(){const b=q('[data-w="cancel-drag"]');if(b)b.hidden=!drag?.moved;}
  function onUp(e) { if (!drag || e.pointerId !== drag.id) return; e.stopImmediatePropagation();
    if(!isOwner()){cancelDrag(false);return;}
    const moved = drag.moved; drag = null; if (moved && rec2) { setSel(rec2); toast('✋ COLLIDER MOVED'); } rec2 = null; paintDrag(); }
  function onCancel(e){if(drag&&e.pointerId===drag.id){e.stopImmediatePropagation();cancelDrag();}}
  if (typeof addEventListener === 'function') { addEventListener('pointerdown', onDown, true); addEventListener('pointermove', onMove, true); addEventListener('pointerup', onUp, true); addEventListener('pointercancel', onCancel, true);
    addEventListener('blur', () => cancelDrag(false));
    addEventListener('keydown', (e) => {
      if (!canEdit() || !st.sel || e.target?.closest?.('input, select, textarea, [contenteditable="true"]')) return;
      if (e.key === 'Escape' && (cancelRemoval() || cancelDrag())) { e.preventDefault(); e.stopImmediatePropagation(); return; }
      if (e.code === 'Delete' && !e.repeat && !removal && st.sel.kind !== 'ob') {
        e.preventDefault(); e.stopImmediatePropagation(); cancelDrag(false); remove();
      }
    }, true); }
  // ---- the panel ----
  let box = null;
  function html() { return `<h4>Navigation</h4><div class="tw" aria-label="Shared Harbor navigation">
    <button type="button" class="wide minimap-setting" data-w="minimap" aria-pressed="true" disabled>Harbor minimap · ON</button>
    <p>All Harbor servers. Hides the ship and shore minimap, not the full chart or spyglass.</p><span role="status" data-wb="minimap"></span>
    <button type="button" class="wide minimap-setting" data-w="crew-ashore" aria-pressed="true" disabled>Crew follows ashore · ON</button>
    <p>All Harbor servers. OFF keeps your crew aboard when you leave the ship, including swimming and canoe trips.</p>
    <span role="status" data-wb="crew-ashore"></span></div><h4>Harbor population</h4><div class="tw pop-world" aria-label="Global Harbor population">
    ${Object.entries(POPULATION).map(([id,o])=>`<button type="button" data-w="population" data-id="${id}" disabled>${o.label}</button>`).join('')}
    <p>All Harbor servers. Shops, story NPCs, pets and the Commodore are unchanged.</p>
    <label class="holiday-row">Nearby Pilly patrol density <span class="badge" data-density-value="land">100%</span></label>
    <div class="sl"><input type="range" min="50" max="150" step="25" value="100" data-wi="density" data-id="land" aria-label="Nearby Pilly patrol density" disabled></div>
    <label class="holiday-row">Harbor and roaming NPC density <span class="badge" data-density-value="residents">100%</span></label>
    <div class="sl"><input type="range" min="50" max="150" step="25" value="100" data-wi="density" data-id="residents" aria-label="Harbor and roaming NPC density" disabled></div>
    <p data-wb="density-note">Shared sliders require server support. Nearby authored slots and device budgets apply; no extra rewards.</p>
    <label class="holiday-row"><span data-marine-scope>Fish schools · LOCAL</span> <span class="badge" data-density-value="marine">100%</span></label>
    <div class="sl"><input type="range" min="50" max="150" step="25" value="100" data-wi="marine-density" aria-label="Local decorative fish schools"></div>
    <p>Open-ocean decorative fish only, not sharks, collision, fishing or loot. Each graphics tier retains its normal ceiling.</p>
    <button type="button" class="wide" data-w="practice-pilly" disabled>SPAWN PRACTICE PILLY · LOCAL</button>
    <p>Walk near an existing unsafe Pilly patrol. Uses a clear available slot; no loot, XP or global spawn.</p><span role="status" data-wb="population"></span></div>
    <h4>☀️ TIME & WEATHER <button data-w="sync" class="sync">🌐 SYNC ALL: ON</button></h4>
    <div class="tw"><p class="weather-scope" data-wb="scope"></p>
      <label class="holiday-row">HOLIDAY<select data-wi="holiday" aria-label="Island holiday">
        ${Object.entries(HOLIDAYS).map(([id,name])=>`<option value="${id}">${name}</option>`).join('')}
      </select></label>
      <p class="holiday-note" data-wb="holiday" aria-live="polite"></p>
      <button type="button" class="wide" data-w="rehearse" hidden>Preview ball drop · 60s</button>
      <button type="button" class="wide" data-w="discard" hidden>Discard preview and rejoin shared weather</button>
      <div class="season"><button class="bolt" data-w="bolt">⚡ LIGHTNING</button><button data-w="storm" data-id="snow">❄ WINTER SNOW</button></div><div class="g3">${TIME_PRESETS.map(p => `<button data-w="time" data-id="${p[0]}">${p[1]}</button>`).join('')}</div>
      <div class="sl"><input type="range" min="0" max="999" step="1" data-wi="time" aria-label="time of day"><span class="badge" data-wb="time">12:00 · SUNNY</span></div>
      <button class="wide" data-w="freeze">⏸ FREEZE TIME</button>
      <div class="g3">${STORM_PRESETS.map(p => `<button data-w="storm" data-id="${p[0]}">${p[1]}</button>`).join('')}</div>
      <div class="sl"><input type="range" min="0" max="100" step="1" data-wi="storm" aria-label="storm intensity"><span class="badge" data-wb="storm">STORM AUTO</span></div></div>
`; }
  function htmlCols() { return `<h4>🧱 COLLISIONS <span class="sv" data-wb="save">💾 SAVED</span></h4>
    <div class="cl"><div class="g2"><button data-w="show">👁 SHOW COLLISIONS</button><button data-w="edit">✏️ EDIT COLLISIONS</button></div>
      <div class="hint">Blockers stop sideways movement. They do not create a floor or fix a hole.</div>
      <div class="g3"><button data-w="add" data-id="box">+ BOX BLOCKER</button><button data-w="add" data-id="cyl">+ ROUND BLOCKER</button><button class="add-noc" data-w="add" data-id="noc" title="+ PASS ZONE (UNBLOCK AREA)">+ PASS ZONE</button></div>
      <button class="cancel-drag" data-w="cancel-drag" hidden>Cancel preview · Esc</button><div class="sel" data-wb="sel" hidden></div><div class="rest" data-wb="rest"></div>
      <div class="hint" data-wb="mode" role="status"></div><div class="hint">Red blocks movement. Green lets players pass. Gold outlines your selection.</div></div>`; }
  function mount(container) { box = container; box.innerHTML = html(); paint(); }
  // [v365 BANKSY t1942u] the 🧱 COLLISIONS tools live in the 🛠️ BUILD menu now (js/island/terrainEdit.js mounts them), not the Admin Menu
  let box2 = null;
  function mountCols(container) { box2 = container; box2.innerHTML = htmlCols(); paint(); }
  const q = (s) => box?.querySelector(s) || box2?.querySelector(s);
  function paintEnv(forceControls=false) { if (!box) return; const e = st.env, now = Date.now(), ph = e.mode === 'auto' ? envPhase({ mode: 'auto' }, now) : envPhase(e, now), ta = timeActive(e), sa = stormActive(e);
    box.querySelectorAll('[data-w="time"]').forEach(b => b.classList.toggle('on', b.dataset.id === ta)); box.querySelectorAll('[data-w="storm"]').forEach(b => b.classList.toggle('on', b.dataset.id === sa));
    const ts = q('[data-wi="time"]'); if (ts && (forceControls || document.activeElement !== ts)) ts.value = String(phaseToSlider(ph)); const tb = q('[data-wb="time"]'); if (tb) tb.textContent = phaseBadge(ph) + (e.mode === 'run' ? ' ▶' : e.mode === 'hold' ? ' ⏸' : '');
    const fz = q('[data-w="freeze"]'); if (fz) { fz.textContent = freezeLabel(e); fz.classList.toggle('on', e.mode === 'hold'); }
    const ss = q('[data-wi="storm"]'), cur = e.storm ?? (game.storm || 0); if (ss && (forceControls || document.activeElement !== ss)) ss.value = String(Math.round(cur * 100)); const sb = q('[data-wb="storm"]'); if (sb) sb.textContent = sa === 'snow' ? '❄ WINTER SNOW' : e.storm === null || e.storm === undefined ? (game.snow ? '❄ WINTER AUTO' : `STORM AUTO · ${Math.round(cur * 100)}%`) : `STORM ${Math.round(e.storm * 100)}%`;
    const sy = q('[data-w="sync"]'); if (sy) { sy.textContent = st.sync ? '🌐 SYNC ALL: ON' : '📍 LOCAL ONLY'; sy.classList.toggle('on', st.sync); sy.setAttribute('aria-pressed',String(st.sync)); }
    const scope=q('[data-wb="scope"]'), text=st.sync ? (st.envDirty?'Saving shared setting…':st.envErr?'Shared change not confirmed. Showing last known server settings.':holidayReady?'Changes are shared with players.':'Weather is shared. Holiday override is local until the server supports it.') : (holidayReady?'Local preview. Turning Sync All back on shares your selection.':'Local holiday preview. Turning Sync All back on discards the preview and shares weather only.');
    const choice=holidayChoice(e.holiday), when=now+(game.holidayOffset||0), active=resolveHoliday(choice,when);
    const select=q('[data-wi="holiday"]'), note=q('[data-wb="holiday"]');
    if(select && select.value!==choice)select.value=choice;
    const hint=(choice==='auto'?'Automatic · ':'Override · ')+HOLIDAYS[active]+' · '+holidayHint(active,when);
    if(note && note.textContent!==hint)note.textContent=hint;
    const demo=q('[data-w="rehearse"]'), discard=q('[data-w="discard"]');
    if(demo){
      demo.hidden=st.sync || !['newyear','july'].includes(active);
      const label=active==='july'?'Preview fireworks · 25s':'Preview ball drop and fireworks · 60s + 25s';
      if(demo.textContent!==label)demo.textContent=label;
    }
    if(discard)discard.hidden=st.sync;
    if(scope&&scope.textContent!==text)scope.textContent=text;
    const snow=q('[data-w="storm"][data-id="snow"]');if(snow)snow.setAttribute('aria-pressed',String(sa==='snow'));
  }
  function paintSave() { const s = q('[data-wb="save"]'); if (!s) return; s.classList.toggle('busy', !!st.saving || !st.saved); s.classList.toggle('err', !!st.err);
    s.textContent = st.err ? `⚠ NOT SAVED · ${st.err}` : st.saving || !st.saved ? '⏳ SAVING…' : '💾 SAVED'; }
  function kindOf(s) { if (!s) return null; if (s.kind === 'ob') return st.world['!cdel_' + s.id] ? 'del' : st.world['!cmod_' + s.id] ? 'mod' : 'ob'; return s.kind; }
  let selKey = '';
  function paintSel() { const el = q('[data-wb="sel"]'); if (!el) return; const rec = selRec(), k = kindOf(st.sel), locked = !canEdit();
    if (removal && (!rec || locked || removal.id !== st.sel?.id || removal.kind !== st.sel?.kind || removal.shape !== reviewShape(rec))) removal = null;
    el.hidden = !rec; if (!rec) { selKey = ''; el.replaceChildren(); return; }
    const key = JSON.stringify([st.sel.id, k, rec.s, locked, !!removal]);
    if (key === selKey && el.firstElementChild) return paintSelVals();
    selKey = key;
    const name = { ob: 'BUILT-IN COLLIDER', mod: 'BUILT-IN · MOVED', del: 'BUILT-IN · REMOVED', col: rec.s === 'cyl' ? 'CUSTOM ROUND BLOCKER' : 'CUSTOM BOX BLOCKER', noc: 'CUSTOM PASS ZONE' }[k];
    const yv = k === 'col' || k === 'noc', cyl = rec.s === 'cyl', F = (f, l, v, stp = 0.1) => `<label>${l}<input type="number" step="${stp}" data-wf="${f}" value="${(+v).toFixed(f === 'rot' ? 0 : 2)}"></label>`;
    el.innerHTML = `<div class="t"><i style="background:${HEX[k]}"></i>${escHtml(name)} <small style="color:#c6b68b;font-weight:500;overflow-wrap:anywhere">${escHtml(String(st.sel.id).replace(/^!/, ''))}</small></div>
      ${removal ? `<div class="review" role="group" aria-label="Review removal">
        <p>Remove this custom volume? Unlike a built-in collision, it cannot be restored here after removal.</p>
        <div class="g2"><button data-w="cancel-remove">Keep volume</button><button class="del" data-w="confirm-remove">Remove this volume</button></div></div>`
        : `<fieldset ${locked ? 'disabled' : ''} aria-label="Selected collision settings">${k === 'del' ? `<button data-w="restore" data-id="${escHtml(st.sel.id)}" style="width:100%">↩ RESTORE THIS COLLIDER</button>` : `<div class="f">${F('x', 'X', rec.x)}${F('z', 'Z', rec.z)}${yv ? F('y0', 'Y BOTTOM', rec.y0) + F('y1', 'Y TOP', rec.y1) : ''}${cyl ? F('r', 'RADIUS', rec.r) : F('w', 'WIDTH', rec.w) + F('d', 'DEPTH', rec.d) + F('rot', 'ROTATE°', (rec.yaw || 0) * 180 / Math.PI, 5)}</div>
      <div class="ng"><button data-w="nudge" data-id="-x" title="west 0.5 m">◀</button><button data-w="nudge" data-id="+z" title="south 0.5 m">▼</button><button data-w="nudge" data-id="-z" title="north 0.5 m">▲</button><button data-w="nudge" data-id="+x" title="east 0.5 m">▶</button>${yv ? '<button data-w="nudge" data-id="+y" title="up 0.5 m">⤒</button><button data-w="nudge" data-id="-y" title="down 0.5 m">⤓</button>' : '<span></span><span></span>'}</div>
      <div class="g2" style="margin-top:5px"><button data-w="tome">📍 MOVE TO ME</button><button class="del" data-w="remove">${st.sel.kind === 'ob' ? 'Remove built-in' : 'Review removal'}</button></div>`}</fieldset>`}`; }
  function paintSelVals() { const rec = selRec(); if (!rec || !(box || box2)) return; for (const i of [...(box?.querySelectorAll('[data-wf]') || []), ...(box2?.querySelectorAll('[data-wf]') || [])]) { if (document.activeElement === i) continue; const f = i.dataset.wf; const v = f === 'rot' ? (rec.yaw || 0) * 180 / Math.PI : rec[f]; if (v !== undefined) i.value = (+v).toFixed(f === 'rot' ? 0 : 2); } }
  function paintRest() { const el = q('[data-wb="rest"]'); if (!el) return; const L = removedList();
    el.innerHTML = `<button data-w="rest" style="width:100%">↩ RESTORE REMOVED (${L.length})</button>${st.restOpen ? (L.length ? L.map(id => `<div class="r"><span>${escHtml(id)}</span><button data-w="restore" data-id="${escHtml(id)}">↩ RESTORE</button></div>`).join('') : '<div class="r">nothing removed</div>') : ''}`; }
  function paintMinimap(){
    const b=q('[data-w="minimap"]');if(!b)return;
    const on=game.worldMinimapHidden!==true;
    b.textContent='Harbor minimap · '+(on?'ON':'OFF');b.setAttribute('aria-pressed',String(on));
    b.disabled=!isOwner()||!minimapReady||minimapBusy;b.classList.toggle('on',on);
    const n=q('[data-wb="minimap"]');n.textContent=minimapMessage||(!minimapReady?'Waiting for server support.':'');
  }
  function paintCrewAshore(){
    const b=q('[data-w="crew-ashore"]');if(!b)return;
    const on=game.worldCrewAshore!==false;
    b.textContent='Crew follows ashore · '+(on?'ON':'OFF');b.setAttribute('aria-pressed',String(on));
    b.disabled=!isOwner()||!crewAshoreReady||crewAshoreBusy;b.classList.toggle('on',on);
    const n=q('[data-wb="crew-ashore"]');n.textContent=crewAshoreMessage||(!crewAshoreReady?'Waiting for server support.':'');
  }
  function paintPopulation(){
    if(!box)return;
    for(const b of box.querySelectorAll('[data-w="population"]')){
      const id=b.dataset.id,on=populationEnabled(id);
      b.textContent=POPULATION[id].label+' · '+(on?'ON':'OFF');
      b.setAttribute('aria-pressed',String(on));b.disabled=!isOwner()||!populationReady||populationBusy;
      b.classList.toggle('on',on);
    }
    for(const input of box.querySelectorAll('[data-wi="density"],[data-wi="marine-density"]')){
      const marine=input.dataset.wi==='marine-density',id=marine?'marine':input.dataset.id;
      const percent=marine&&!marineDensityReady?localMarineDensity():populationDensity(id);
      input.disabled=!isOwner()||(marine?marineDensityReady&&populationBusy:!densityReady||populationBusy);
      if(marine){input.setAttribute('aria-label',marineDensityReady?'Shared Harbor decorative fish schools':'Local decorative fish schools');const scope=q('[data-marine-scope]');if(scope)scope.textContent='Fish schools · '+(marineDensityReady?'SHARED HARBOR':'LOCAL');}
      if(document.activeElement!==input||input.disabled)input.value=String(percent);
      const label=q('[data-density-value="'+id+'"]');
      if(label)label.textContent=(document.activeElement===input&&!input.disabled?input.value:percent)+'%';
    }
    const densityNote=q('[data-wb="density-note"]');
    if(densityNote)densityNote.textContent=densityReady?'Shared density · existing authored slots and device budgets apply.':'Shared density controls unavailable until server support is enabled.';
    const practice=q('[data-w="practice-pilly"]');
    if(practice)practice.disabled=!isOwner()||practiceBusy||!dock()?.on;
    const note=q('[data-wb="population"]');
    if(note)note.textContent=populationMessage||(!populationReady?'Waiting for the server settings.':'');
  }
  function paint() { if (!box && !box2) return; paintMinimap(); paintCrewAshore(); paintPopulation(); paintEnv(); paintSave(); const sh = q('[data-w="show"]'), ed = q('[data-w="edit"]');
    if (sh) { sh.classList.toggle('on', st.show); sh.setAttribute('aria-pressed', String(st.show)); sh.textContent = st.show ? 'Hide outlines' : 'Show outlines'; }
    if (ed) { ed.classList.toggle('on', st.edit); ed.setAttribute('aria-pressed', String(st.edit)); ed.textContent = st.edit ? 'Exit edit mode' : 'Edit volumes'; }
    const tip = q('[data-wb="mode"]');
    if (tip) {
      const msg = st.edit ? (st.sel ? 'Drag to preview, release to save. Esc cancels the preview.' : 'Tap or click a colored volume to inspect it.')
        : 'View only. Look around without changing volumes. Choose Edit volumes to select or change one.';
      if (tip.textContent !== msg) tip.textContent = msg;
    }
    paintSel(); paintRest(); paintDrag(); }
  function click(b) { const w = b.dataset.w, id = b.dataset.id;
    if (w === 'minimap') return toggleMinimap();
    if (w === 'crew-ashore') return toggleCrewAshore();
    if (w === 'population') return togglePopulation(id);
    if(w==='practice-pilly')return spawnPracticePilly();
    if(w==='rehearse' && !st.sync && ['newyear','july'].includes(game.holiday)){
      const drop=game.holiday==='newyear';
      st.rehearsalTheme=game.holiday;
      game.holidayRehearsal=Date.now()+(game.holidayOffset||0)+(drop?60000:0);
      return toast(drop?'Harbor Plaza · Local countdown started':'Local fireworks started');
    }
    if(w==='discard' && !st.sync){
      game.holidayRehearsal=0;
      st.sync=true;
      st.env={...DEFAULT_ENV,...(pending||st.world['!env'])};
      applyEnv(st.env,skyApi(),game);paintEnv();
      return fetchWorld();
    }
    if (w === 'sync') { game.holidayRehearsal=0; st.sync = !st.sync; if(st.sync&&!holidayReady)st.env={...st.env,holiday:holidayChoice(st.world['!env']?.holiday)}; toast(st.sync ? '🌐 SYNC ALL · every pirate sees your sky' : '📍 LOCAL · only your screen'); if (st.sync) setEnv(st.env, true); else paintEnv(); return; }
    if (w === 'time') return setEnv(envStep(st.env, { k: 'time', id }));
    if (w === 'freeze') return setEnv(envStep(st.env, { k: 'freeze' }));
    if (w === 'storm') return setEnv(envStep(st.env, { k: 'stormPreset', id }));
    if (w === 'bolt') return bolt();
    if (w === 'cancel-drag') return cancelDrag();
    if (w === 'cancel-remove') return cancelRemoval();
    if (w === 'confirm-remove') return confirmRemoval();
    if (removal) {
      if (w === 'show' || w === 'edit') cancelRemoval(false); else return;
    }
    if (['add','restore'].includes(w) && !isOwner()) return;
    if (['remove','tome','nudge'].includes(w) && !canEdit()) return;
    if (['show','edit','add','remove','restore','nudge','tome'].includes(w)) cancelDrag(false);
    if (w === 'show') { st.show = !st.show; if (!st.show) st.edit = false; st.vizDirty = true; return paint(); }
    if (w === 'edit') { st.edit = !st.edit; if (st.edit) st.show = true; st.vizDirty = true; return paint(); }
    if (w === 'add') return add(id);
    if (w === 'remove') return remove();
    if (w === 'restore') return restore(id);
    if (w === 'rest') { st.restOpen = !st.restOpen; return paintRest(); }
    if (w === 'tome') { const me = meFoot(), rec = selRec(); if (!me || !rec) return; const n = { ...rec, x: +(me.x + Math.sin(me.yaw) * 3).toFixed(2), z: +(me.z + Math.cos(me.yaw) * 3).toFixed(2) };
      if (n.y0 !== undefined) { const h = n.y1 - n.y0; n.y0 = +(me.y - 0.3).toFixed(2); n.y1 = +(n.y0 + h).toFixed(2); } return setSel(n); }
    if (w === 'nudge') { const rec = selRec(); if (!rec) return; const n = { ...rec }, s = id[0] === '+' ? 0.5 : -0.5, a = id[1]; if (a === 'y') { if (n.y0 === undefined) return; n.y0 += s; n.y1 += s; } else n[a] = +(n[a] + s).toFixed(2); return setSel(n); } }
  function input(el, final) { const k = el.dataset.wi, f = el.dataset.wf;
    if(k==='density'||k==='marine-density'){
      if(!isOwner())return;
      const id=k==='marine-density'?'marine':el.dataset.id,v=Number(el.value);
      if(!DENSITY_STEPS.includes(v))return;
      if(k==='marine-density'&&!marineDensityReady){setLocalMarineDensity(v,true);paintPopulation();return;}
      if(!densityReady||populationBusy)return;
      const badge=q('[data-density-value="'+id+'"]');if(badge)badge.textContent=v+'%';
      if(final)return setDensity(id,v);
      return;
    }
    if (k === 'holiday'){
      if(el.value!==holidayChoice(st.env.holiday)){
        if(st.sync&&!holidayReady){st.sync=false;toast('Holiday override preview · server not ready');}
        setEnv(envStep(st.env,{k:'holiday',id:el.value}),true);
      }
      return;
    }
    if (k === 'time') return setEnv(envStep(st.env, { k: 'slider', v: el.value }));
    if (k === 'storm') return setEnv(envStep(st.env, { k: 'storm', v: (Number(el.value) || 0) / 100 }));
    if (f) { if (removal || !canEdit()) return; const rec = selRec(); if (!rec) return; const n = editShape(rec, f, el.value); if (final) setSel(n); else liveSet(n); } }
  // ---- per frame ----
  let lastObCheck = 0, lastViz = 0, lastWeatherCheck = 0, weatherMode = game.mode;
  function frame(now) {
    // Check calendar rollover while already playing, even if the world fetch
    // is offline. Never rewrite the owner's saved env or reset the sky clock.
    if (game.mode !== weatherMode || now - lastWeatherCheck >= 1000) {
      lastWeatherCheck = now; weatherMode = game.mode; const epoch=Date.now()+(game.holidayOffset||0);
      applyWeather(st.env, game, epoch);
      if(game.holidayRehearsal && (game.holiday!==st.rehearsalTheme || epoch>game.holidayRehearsal+25000))game.holidayRehearsal=0;
    }
    const room=o.room?.()||null;
    if(room!==worldRoom){worldRoom=room;if(room)poke({k:'navigation'});}
    if (now - st.lastFetch > 60000 && (dock()?.on || (game.mode === 'pvp' && game.state === 'playing'))) fetchWorld();
    const FM = FMod(); if (!FM) return;
    if (now - lastObCheck > 2000) { lastObCheck = now; const n = FM.MAP_CIRCS().length + FM.MAP_BOXES().length; if (n !== st.obN && Object.keys(st.world).length) applyCols(); }   // area kits add colliders late
    if (isOwner()) { if (st.show || G.root?.visible) { const me = meFoot(); if (me && (st.vizDirty || !G.at || Math.hypot(me.x - G.at.x, me.z - G.at.z) > 10 || now - lastViz > 1500)) { lastViz = now; rebuildViz(me); } }
      if (box && now - (frame._p || 0) > 500) { frame._p = now; paintEnv();paintPopulation();paintMinimap();paintCrewAshore(); } } }
  return { st, cancelDrag, cancelRemoval, leaveCollisionEdit, fetchWorld, applyWorld, poke, mount, mountCols, paint, click, input, frame, add, remove, restore, setEnv, envStep: (a) => setEnv(envStep(st.env, a)), bolt, selRec, select: (s) => { st.sel = s; st.vizDirty = true; paint(); }, flush: () => Promise.all([flushEnv(), flushCols()]), viz: G, pickAt };
}
