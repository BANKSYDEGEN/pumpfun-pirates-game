import {routineActionNotice,mountGameNotice} from './actionNotices.js';
import {commodoreCloth} from './commodoreCloth.js';
import {fleetDetail,distantPilly,fleetOptions} from './pillyFleet.js';
import { applyCabinTheme, applyCabinDecor, cabinDecorStyle, clearCabinDecorSession } from './quartersFinish.js';
import { tr, language, onLanguageChange } from './i18n.js';
import { createPlayerView } from './playerView.js';
import { onBindsChange } from './keybinds.js';
let playerView;
import {writeRoofs} from './weatherRoofs.js';
import { createUnderwaterLook } from './dock/underwaterLook.js';
import { BUILD_VERSION } from './buildVersion.js';
import {watchReleaseUpdate,updateLaunchBlocked} from './updateNotice.js';
import { seaLife } from "./seaLife.js";
import { breachSpray, waterSampler } from './breachSpray.js';
import { formatGoldAmount, setGoldText, heldGold } from './goldFormat.js';
import { renderPixelRatio, sceneSamples, adaptiveDownThreshold, phoneBufferBudget, resolutionSteps, gameViewportSize } from './graphicsBudget.js';
import { createGameplayHint, createVoyageHud } from './hudDeclutter.js';
// PUMPFUN PIRATES · Storm Hunt — main game
import { mergeIslandKits, installShadowProxies, trimSmallCasters } from './staticMerge.js';
import { OPT_ON, freezeStaticWorlds } from './opt.js'; // [Emerly perf-v304] &opt=0 — only foot/hill_street/battle_areas
import { DEV, devHook } from './env.js'; // [security L] console/test hooks exist on local dev servers only
import { setAvatar } from './avatar.js';
import * as THREE from 'three';
import * as BA from './broadsideAim.js'; // [v347] t1824u broadside aim (no homing)
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createOcean, createSky, createRain, createSnow, createBolt, waveHeight, stepSeaWeather, FOG_COLOR, STORM_FOG, MAX_HULLS } from './ocean.js';
import { evalSkyNow, flightFog, directFlightFog, setPhase as setSkyPhase, clearPhase as clearSkyPhase, skyPhase, phaseName, isStormForced, skyCycle } from './skyCycle.js'; // [v343] day/night sky
import { createWakes } from './wake.js'; // [aaa water] Kelvin wake trails
import { initKit } from './shipKit.js'; // [Timothy] Blender ship art kit
import { attachCaptain, localCaptain, registerCaptainBuilder, setLocalCaptain } from './captainSlot.js'; // [Timothy v2] your captain pirate at the wheel
import { setLocalSkin, setWardrobeRenderer } from './pirateGear.js'; // [Timothy] shop clothes follow your ship skin
import { applyStandardShipPaint, clearStandardShipPaint, activeShipPalette } from './shipPaintLocal.js';
import { applyShipGear } from './shipGear.js'; // [Raul shop items 2] your shop FLAG + FIGUREHEAD on your ship
import { buildCaptainV4, tickPirates } from './pirates.js'; // [v100] Raul's v4 pirates: you are the captain at your wheel + the on-foot pirate
import { initCrewV4, V4 } from './crewV4.js'; import { pirateBodyLod } from './pirateGLB.js';
import { syncCrewGear } from './crewGear.js';
import { crewGear } from './crewLoadout.js'; // [Timothy] CREW SHOP: the crew's own loadout
import { initHarborCard } from './harborCard.js'; // [v106] compact phone harbor card // [v106] your crew wears your hat + clothes
import { getLocalGear, getLocalColors } from './pirateGear.js'; // [v101] v4 pirates as the ship crew
import { warmProceduralDeck } from './shipFinish.js';
import { buildShip, animateShip, makeSkullTexture, makePillTexture, wind, disposeShip, ENEMY_SCHEMES, stretchFor, setShipDetail, updateShipRudder } from './ships.js';
import { makeChest, chestTime, createIslands } from './props.js';
import { toon } from './toon.js'; // [enemy variety] ram spike
import { FX, shipRoundShotSkin } from './fx.js';
import { bindCrewDeckLights, setCrewQuality, crewFire, crewGunLaunch, crewHit, crewSteer, rebakeCrewV4 } from './crew.js';
import { initEmotes, emoteTick, clearEmotes } from './emotes.js'; // [v96] quick-chat wheel // [Raul] deck crew · [v87] crew react to hits
import { ARMORED_ENEMIES as ARMORED } from './soundProfile.js'; // [Raul] damage sounds
import { initAudio, sfx, setMuted, muted, setLevel, setMusic, updateAmbient, onAudioState, setLoadout, setAudioQuality } from './audio.js'; // [Raul] sound upgrades
import { leaderboard, LB_SIZE } from './leaderboard.js';
import { stormCaptainName } from './captainBoard.js';
import { dailySeed, waveRng } from './daily.js'; // [daily] seeded run per UTC day
import { isValidSolanaAddress, shortWallet, getSavedWallet, saveWallet, getSavedName, saveName, syncName } from './wallet.js';
import { WALLET_VERIFY_ENABLED, WALLET_SAVE_ENABLED, ON_PORTAL, PVP_ENABLED } from './config.js'; // [wallet verify] off = walletVerify.js is never loaded
import { requestJoin, cancelJoin, joinEpoch } from './joinQueue.js'; // [join-queue] title-screen world cap (same SEAS ARE CROWDED card)
import { QUALITY, WORLD_AFK_S } from './config.js';
import { compactIOS, graphicsChoices, supportedGraphicsChoice, compactAdaptPlan, wantPhoneMode, phonePixelCap, adaptPlan, gfxFlags } from './phoneMode.js'; // [phone-mode] t2514u: AUTO stays sharp; cheaper FX + adaptive res
import { createWorldAfk, inMenuOrShop, showWorldAfkNote, clearWorldAfkNote, AFK_NOTE } from './worldAfk.js'; // [scale-afk] t2512u
import { ownerAllSkins, shopCache, readDevice, loadEntryProfile, walletSession } from './pvpSave.js';
import './tokenChip.js'; // title screen $SUNK CA chip + socials
import './uiProfile.js'; import './accountUi.js'; import './easyAccount.js'; // [easy-account] PROFILE name + save-progress nudge // [v106] player accounts: name + password (PROFILE > ACCOUNT, home LOG IN) // [v103] PROFILE panel: tap / click the captain card (top left) (Timothy c3c09f1)
// Score-card rendering is needed only at game over, not while loading the title/harbor.
let shareModule = null;
const loadShare = () => shareModule ||= import('./shareCard.js');
const prepareShare = (stats) => loadShare().then(m => m.prepareShare(stats));
const shareScore = (stats, opts) => loadShare().then(m => m.shareScore(stats, opts));
import { isKey, held as heldKey, installMouseBinds, binds, keyName, anyModalOpen, installModalKeyIsolation } from './keybinds.js'; // [keybinds] desktop rebindable keys (+ mouse buttons)
import { initControlsUi, openControls } from './controlsUi.js';
import { initGamepad, CONSOLE, isPadAutoRepeat, padActive, padGlyph } from './gamepad.js'; // [Emerly gamepad] controllers (Gamepad API) + console browsers (Xbox Edge / PlayStation); &pad=0 = off
import { equippedSkin, ownsSkin, equipSkin, getSkin, skinSwatch } from './skins.js';
import { pvpSkin, shipTick } from './pvpSkins.js'; // [t1716u] Harbor skins (Flaming/Diamond/Kraken/…) in Waves + Daily
import { previewCards } from './skinPreview.js'; // [v75] real renders in the skins pickers
import { initHomeBoard } from './pvpBoard.js'; // [pvp] PvP KILLS board (home WAVES / BATTLE ROYALE switch)
import { COAST_ON } from './island/coast.js';
import { wavesStart, wavesClaim, harborEquippedSkinId } from './pvpSave.js'; // [v103] Waves banks gold · [t1716u] harborEquippedSkinId

// [Raul] ship upgrades
import { gunList, BALL_DMG, SAIL_SPEED } from './upgrades.js';
import {pillyBroadsidePlan,pillyVolley} from './pillyBroadside.js';
import {playerBroadsidePlan,resolvePlayerVisualMuzzle} from './playerBroadside.js';
import { waveRoster, applyEnemyType, ENEMY_TYPES, ENEMY_BUILDS, updateSpecialEnemy, RUN, updateRepair, lateWave, spawnBossEscorts } from './enemyTypes.js'; // [enemy variety] builds + AI
import { initShop, resetShop, waveSkinUnlock, wavesUnlocks, close as closeShop, getRunLevels } from './shop.js';
import { createHealthDrops } from './healthDrops.js'; // [health drops]
import { initTutorial, maybeShowTutorial, close as closeTutorial } from './tutorial.js'; // [tutorial]
import { getMapStyle, setMapStyle, THEMES } from './mapIcons.js'; // [v153] MINIMAP STYLE setting // [minimap-themes] + NIGHT / GOLD / BLUEPRINT
import { wireHudHide } from './hudHide.js'; // [gold-hud] stats under captain + Hide HUD (H) · &goldhud=0
import { compileShip, compileSkinSteps, skinBuildKey, setRenderContext, prebuildNext } from './upgradeVisuals.js';
import { compileShipForScene, runShipSkinSwap } from './shipCompile.js'; // [skin-lag] compile a not-yet-shown ship with the scene's real light count
// [t1716u] Waves uses shipTick from pvpSkins.js (Harbor animated skins); wavesShipTick no longer needed
import { touchesGold } from './hullReach.js'; // [big-hitbox]
import * as ShipCollide from './shipCollide.js'; // [ship-collide] t2435u hull bounce
import { harborTraffic } from './harborTraffic.js';

import { escHtml } from './safe.js'; // [security H5]
import { HARBOR_MODULES } from './preloadList.js'; // [v330 perf] harbor module graph (generated)
import { deviceXp } from './deviceXp.js';
import { paintCaptainLevelName } from './accountProgressHud.js';
import { ADM } from './adminState.js'; // [admin-menu] owner GOD / NOCLIP at sea, server FREEZE (js/adminMenu.js)
import { createEscorts, ESCORT, escortStep } from './escorts.js'; // [escorts] hired ally ships // [Raul] upgrade visuals: player ship compiled from upgrade traits + skin

const $ = (id) => document.getElementById(id);
const voyageHud = createVoyageHud($);
let rand = Math.random; // [daily] swapped for a seeded stream while a DAILY wave spawns / drops chests
const rnd = (a, b) => a + rand() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angWrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const CAPTAINS = [1, 10, 11, 12, 13, 15, 16, 33, 74, 100, 106, 172, 224, 250, 253, 307, 310, 321, 325, 333];
const ENEMY_NAMES = ['RUG PULLER', 'JEETER', 'PAPER HANDS', 'DUMPER', 'BAG DUMPER', 'FUD SPREADER', 'EXIT LIQUIDITY', 'SNIPER BOT', 'DEV SOLD'];

// ---------- quality ----------
const appleTouchStartup = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (/\bMacintosh\b/i.test(navigator.userAgent) && (navigator.maxTouchPoints || 0) > 1);
const isMobile = !CONSOLE && (matchMedia('(pointer: coarse)').matches || appleTouchStartup || /Android/i.test(navigator.userAgent)); // [Emerly gamepad] a console (its browser may report a coarse pointer) is never a phone: no touch sticks, the TV layout
const graphicsCaps = { mobile:isMobile, deviceMemory:navigator.deviceMemory, ua:navigator.userAgent, consoleKind:CONSOLE };
const availableGraphics = graphicsChoices(graphicsCaps);
const qp = supportedGraphicsChoice(new URLSearchParams(location.search).get('quality'), isMobile, graphicsCaps);
const phoneModeAuto = wantPhoneMode({ ua: navigator.userAgent, deviceMemory: navigator.deviceMemory, isMobile, isConsole: !!CONSOLE, maxTouchPoints: navigator.maxTouchPoints || 0 });
document.documentElement.classList.toggle('pfp-desktop', !isMobile);
// Apple touch devices also defer speculative title graphics (see below).
// [ultra] graphics choice (pause menu / start page), persisted: auto | low | high | ultra. ?quality=… still wins for one visit.
// ULTRA is opt-in only (never auto-picked, not offered on phones) and renders on top of the HIGH tier: quality stays 'high'
// for every gameplay / ship / hitbox path, the extras below are gated on ULTRA, so LOW and HIGH render exactly as before.
const GFX_KEY = 'pfp_gfx';
const gfxSaved = (() => { try { return localStorage.getItem(GFX_KEY); } catch { return null; } })();
// [v408] BANKSY 'outside of casino / stone exteriors look different': a past context loss no longer pins LOW for 24 h or overwrites the
// player's saved choice. Only the reload right after a loss (same tab, within 5 min) renders LOW once; the saved setting is untouched.
try { localStorage.removeItem('pfp_ctx_last_loss'); } catch {}
const ctxSafe = (() => { try { const r = JSON.parse(sessionStorage.getItem('pfp_ctx_recovery') || 'null'); return !!(r && r.n >= 1 && Date.now() - r.ts < 300000); } catch { return false; } })();
const preference = qp ?? supportedGraphicsChoice(gfxSaved, isMobile, graphicsCaps);
const gfxPick = ctxSafe ? 'low' : preference === 'auto' ? null : preference;
const autoQ = !availableGraphics.includes('high') ? 'low' : QUALITY !== 'auto' ? QUALITY : (phoneModeAuto || isMobile || (navigator.hardwareConcurrency || 8) <= 4 || (CONSOLE && !/Xbox Series/i.test(navigator.userAgent)) ? 'low' : 'high'); // [Emerly gamepad] Xbox One / PlayStation browsers: LOW (Series X|S: HIGH) // [phone-mode] iPhone / low-mem AUTO = low
const ULTRA = gfxPick === 'ultra' && !isMobile;
// Apple Auto uses the shared compact graphics budget; older compact test links still behave the same in Auto.
const appleAuto = appleTouchStartup && isMobile && !gfxPick;
const nativePhone = isMobile && (appleTouchStartup || /Android/i.test(navigator.userAgent));
const phoneLow = nativePhone && gfxPick === 'low';
const quality = appleAuto ? 'low' : ULTRA ? 'high' : (gfxPick === 'low' || gfxPick === 'high') ? gfxPick : autoQ;
const PHONE_MODE = (phoneModeAuto || appleAuto) && !gfxPick; // AUTO only; a valid manual quality override wins
document.documentElement.classList.toggle('pfp-phone-mode', !!PHONE_MODE);
// Recovery must never make older phones *heavier* than the AUTO preset that just
// lost its context. The session-only fallback also uses the compact budget.
const lowMemPhone = isMobile && navigator.deviceMemory != null && Number(navigator.deviceMemory) > 0 && Number(navigator.deviceMemory) <= 4;
const compact = appleAuto || phoneLow || (isMobile && ctxSafe) || (lowMemPhone && !gfxPick);
gfxFlags.compact = compact;
gfxFlags.ultra = ULTRA;
gfxFlags.previewQuality = isMobile ? 'low' : quality; // shop cards match the resolved player item LOD
gfxFlags.phoneMode = !!PHONE_MODE;
gfxFlags.nativeTex = !isMobile && quality !== 'low'; // [opt] phones always use _lo KTX2/GLB tier to stay inside WebKit VRAM ceiling
gfxFlags.lodBias = PHONE_MODE || phoneLow || (isMobile && ctxSafe) ? 1.2 : 1; // [sharp] far areas load a bit later / drop sooner on phone AUTO
// High/Ultra desktop only, Off by default. Settings change locally and
// immediately; neither preference nor preview query changes saved players.
const meadowSupported=!isMobile&&quality!=='low'&&!gfxFlags.compact&&!/[?&]nature=0(?:&|$)/.test(location.search);
const MEADOW_KEY='pfp_meadow_opt_in';
try{gfxFlags.meadow=meadowSupported&&(new URLSearchParams(location.search).get('meadow')==='1'||localStorage.getItem(MEADOW_KEY)==='1');}catch{}

const FXQ = ULTRA ? 'ultra' : (PHONE_MODE || isMobile ? 'low' : quality); // [opt] phones always use low water / wakes / FX even if HIGH is saved
setCrewQuality(quality, isMobile); setAudioQuality({ phone: isMobile, lite: gfxPick === 'low' }); // [v101] crew voice caps (phone 3, LOW 2) // [Raul] crew budget: high / phone (medium) / low = off
setShipDetail(quality === 'low' || isMobile); // [v97][opt] LOW / phones: lighter cannon + carriage geometry
// Fetch the mandatory hull, flag and optional crew together. Build the
// renderer, sea and camera during those requests instead of waiting first.
// The loading screen observes existing work; its media never gates startup.
const bootStep = $('boot-stage');
if (bootStep) bootStep.textContent = 'Preparing the game';
const bootArt = Promise.all([loadImage('assets/skull_transparent.png'), document.fonts.load('40px "Just Another Hand"')]); bootArt.catch(() => {});
const crewV4P = initCrewV4({ lod: pirateBodyLod({ low: quality === 'low' || isMobile, many: true, quality }) });
const HIGH = quality === 'high' && !isMobile; // Phones never allocate shadow maps or the HDR/bloom pipeline, even with HIGH selected.
// Desktop can fetch the post stack while the crew and ship kit load.
// Keep evaluation independent of the renderer and the direct-render fallback.
const useFXAA = !ULTRA && /[?&]fxaa=1/.test(location.search);
const postModules = HIGH ? Promise.all([
  import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'),
  import('three/addons/postprocessing/UnrealBloomPass.js'), import('three/addons/postprocessing/ShaderPass.js'),
  import('three/addons/postprocessing/OutputPass.js'),
  ULTRA ? import('three/addons/postprocessing/SMAAPass.js') : useFXAA ? import('three/addons/shaders/FXAAShader.js') : null,
]) : null;
postModules?.catch(() => {}); // handled below, even when a module fails before the kit finishes
const shipKitReady = initKit((quality === 'low' || isMobile) && !gfxFlags.nativeTex);
if (bootStep) bootStep.textContent = 'Gathering the crew';
registerCaptainBuilder(buildCaptainV4(quality === 'low' || isMobile)); setLocalCaptain({ v: 1, look: { skin: 0, hair: 0 }, local: true }); // [Timothy] local: true = wears your shop gear (js/pirateGear.js) // [v100] your pirate (v4 GLB) steers your ship
// [v106] your equipped gear for the crew (setLocalGear fires 'pfp-gear'); colours follow your pirate's rules (Timothy's getLocalColors when present)
let localGear = getLocalGear(), crewGearT = 1, PGmod = null;
import('./pirateGear.js').then(m => { PGmod = m; });
import('./bondfx.js').then(m => m.startBondFx()).catch(() => {}); // [heliuswh] island-wide $SUNK BONDED celebration (chain-confirmed only)
const localGearColors = () => getLocalColors();
addEventListener('pfp-crew', () => { crewGearT = 0; }); addEventListener('pfp-wardrobe-livery',()=>{crewGearT=0;}); addEventListener('pfp-gear', () => { crewGearT = 0; }); // [v109b] the crew reads getLocalGear() (your resolved gear + free colours), not the event's (the BR profile copy has no clothes colour)

if (bootStep) bootStep.textContent = 'Preparing the sea';
// ---------- renderer / scene ----------
const canvas = $('game');
// [perf2] BANKSY "hd sharp and fast": MSAA on every tier except an explicit LOW pick (phones were aliased at 1.0x); phones start at
// 1.5x on 2x+ screens (was 1.25, often stepped to 1.0 = blurry on a 3x phone), desktop 2x cap. Adaptive steps down only on slow FPS.
const DPR = window.devicePixelRatio || 1, LOW_PICK = gfxPick === 'low';
// Leave an explicit High choice at the old phone DPR. Recovery already
// resolves to temporary Low without overwriting the saved preference.
const phoneBudget = gfxPick !== 'high' && (nativePhone || compact) ? phoneBufferBudget({
  legacy: compactIOS(navigator.userAgent), memory: navigator.deviceMemory, compact, recovery: ctxSafe,
}) : null;
const PR_WANTED = compact ? phonePixelCap(DPR, 1.25)
  : PHONE_MODE ? Math.min(1.5, phonePixelCap(DPR))
  : Math.min(CONSOLE ? 1.25 : isMobile ? 1.5 : 2,
    ULTRA ? Math.min(2, Math.max(DPR, 1.5))
      : quality === 'low' ? Math.min(DPR, LOW_PICK ? 1.25 : DPR >= 2 ? 1.5 : 1.25)
      : Math.min(DPR, 2));
// Bound framebuffer memory before the island's first shader/geometry upload, not 12 seconds later.
const screenCap = (w, h) => renderPixelRatio(w, h, PR_WANTED, ULTRA, phoneBudget);
const [viewW0,viewH0]=viewSize();
const PR0 = screenCap(viewW0, viewH0);
const HI_DPR = PR0 >= 1.5; // [sharp] at high-DPI, drop MSAA (FXAA optional via ?fxaa=1; default is none, which stays sharper)
// HIGH renders into its own multisampled scene target: a second MSAA canvas is unused.
const renderer = new THREE.WebGLRenderer({ canvas, stencil: true, antialias: !phoneBudget && !HIGH && !LOW_PICK && !HI_DPR, powerPreference: 'high-performance' });
setWardrobeRenderer(renderer);
// Set the size and ratio together. Separate setters resize twice when a
// large display rotates or the viewport moves between monitors.
function resizeSurface(w, h, ratio) {
  renderer.setDrawingBufferSize(w, h, ratio);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
}
resizeSurface(viewW0, viewH0, PR0);
// [perf2] three.js reads every shader's info log after compiling (forces a synchronous wait per program: ~4.8 s of a 15 s desktop
// harbor entry). Off in production; ?shaderdebug=1 turns the checks back on.
renderer.debug.checkShaderErrors = /[?&]shaderdebug=1/.test(location.search);
// [perf2] sharper ground / decks at grazing angles: default anisotropy for every texture made from here on (explicit values stay)
THREE.Texture.DEFAULT_ANISOTROPY = Math.min(renderer.capabilities.getMaxAnisotropy() || 1, gfxFlags.nativeTex ? 8 : (isMobile || quality === 'low' ? 4 : 8)); // [sharp] native textures keep 8× anisotropy
// A context loss must not leave an invisible / frozen game. Preserve the Harbor
// resume snapshot, allow three.js to restore, then restart with a bounded budget.
let glLost = false, glLostT = 0, glReloading = false;
function graphicsRecovery() {
  if (glReloading) return;
  clearTimeout(glLostT);
  const banner = document.getElementById('pfp-ctx-reload');
  try {
    const now = Date.now();
    let r = JSON.parse(sessionStorage.getItem('pfp_ctx_recovery') || 'null');
    if (!r || !Number.isFinite(r.ts) || !Number.isFinite(r.n) || now - r.ts >= 300000) r = { ts: now, n: 0 };
    if (r.n >= 2) throw new Error('reload budget reached');
    r.n++;
    sessionStorage.setItem('pfp_ctx_recovery', JSON.stringify(r));
    try { harborResumeSave(true); } catch {}
    glReloading = true;
    location.reload();
  } catch {
    // Storage unavailable or two resets in five minutes: never enter a reload loop.
    if (banner) banner.textContent = glLost ? 'GRAPHICS PAUSED · CLOSE THIS TAB AND REOPEN THE GAME' : 'GRAPHICS RESTORED · LOW QUALITY RECOMMENDED';
    if (!glLost) setTimeout(() => banner?.remove(), 6000);
  }
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault(); glLost = true;
  graphicsSample('context-lost');
  try { harborResumeSave(true); } catch {}
  if (!document.getElementById('pfp-ctx-reload')) {
    const b = document.createElement('div'); b.id = 'pfp-ctx-reload'; b.setAttribute('role', 'status');
    b.textContent = 'Graphics reset, reloading…';
    b.style.cssText = 'position:fixed;left:50%;top:40%;transform:translate(-50%,-50%);z-index:99999;padding:14px 22px;font:700 18px system-ui;background:#1a0f07;color:#ffcd77;border:2px solid #fbbf24;border-radius:14px;max-width:90vw';
    document.body.appendChild(b);
  }
  clearTimeout(glLostT); glLostT = setTimeout(graphicsRecovery, 1000);
}, false);
canvas.addEventListener('webglcontextrestored', () => { glLost = false; graphicsRecovery(); }, false);
// Keep numeric-only bounded diagnostics: no player identity or network payloads.
let graphicsLastFrame = performance.now(), graphicsVisibleAt = performance.now(), graphicsState = '', graphicsFrameSeen = false;
const graphicsHistory = [];
function graphicsSample(reason) {
  const m = renderer.info.memory;
  const sample = { reason, ms: Math.round(performance.now()), geometries: m.geometries,
    textures: m.textures, programs: renderer.info.programs?.length || 0,
    pixelRatio: renderer.getPixelRatio?.(), pixels: canvas.width * canvas.height,
    heap: performance.memory?.usedJSHeapSize || 0 };
  graphicsHistory.push(sample); if (graphicsHistory.length > 48) graphicsHistory.shift();
  window.__pfpGraphics = { history: graphicsHistory, quality, lost: glLost };
}
document.addEventListener('visibilitychange', () => { graphicsVisibleAt = graphicsLastFrame = performance.now(); });
setInterval(() => {
  if (document.hidden || glReloading) return;
  // Only a real lost context may trigger recovery. Island construction / shader compilation
  // can block frames for >6 s with a healthy context; fabricating a loss then reloads a
  // working game, and the reload itself can repeat the expensive island construction.
  if (!glLost && renderer.getContext().isContextLost()) {
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
  }
}, 1000);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.outputColorSpace = THREE.SRGBColorSpace;
if (HIGH) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; } installShadowProxies(renderer); // [perf4] merged shadow-only meshes (js/staticMerge.js)

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(FOG_COLOR.getHex(), 0.0042);
const FOG_K = ULTRA ? 0.74 : (PHONE_MODE || phoneLow) ? 1.12 : 1; // [ultra] lighter fog, longer draw distance // [sharp] phone AUTO: slightly shorter draw, cheaper than cutting resolution
scene.background = FOG_COLOR.clone();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.5, 9000); // [v348] t1828u: 2500 -> 9000 (sea to the horizon, sky dome 6500)
camera.position.set(0, 16, -34);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.enablePan = false; controls.minDistance = 16; controls.maxDistance = 95;
controls.maxPolarAngle = 1.48; controls.minPolarAngle = 0.25;
controls.target.set(0, 4, 0);
const SHOT = /[?&]shot=1/.test(location.search); // [sharp-shots] t2514u: locked-camera captures only (not a release flag)
if (SHOT) window.__pfpShot = { camera, renderer, controls, locked: false,
  setCam(pos, tgt) { this.locked = true; controls.enabled = false;
    camera.position.set(pos[0], pos[1], pos[2]); controls.target.set(tgt[0], tgt[1], tgt[2]);
    camera.lookAt(controls.target); controls.update(); camera.updateMatrixWorld(); } };

// storm lighting: cool sky fill, a low warm-silver key from the sunset seam, soft shadows on high
const hemi = new THREE.HemisphereLight(0x9fc2d4, 0x14262c, 1.9); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe2c4, 2.1); sun.position.set(-40, 50, 80); scene.add(sun, sun.target);
bindCrewDeckLights(scene, sun, hemi);
const SUN_OFF = new THREE.Vector3(-40, 50, 80);
if (HIGH) {
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera; sc.left = sc.bottom = -38; sc.right = sc.top = 38; sc.near = 10; sc.far = ULTRA ? 260 : 180; // [sharp] slightly tighter shadow distance on HIGH (ULTRA still 260 below)
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
  if (ULTRA) { sun.shadow.mapSize.set(2048, 2048); sc.left = sc.bottom = -64; sc.right = sc.top = 64; sc.far = 260; sun.shadow.radius = 4; sun.shadow.normalBias = 0.03; } // [opt] 2048 shadow map: 4x faster shadow pass + 4x less VRAM
}

const stormLook = FXQ !== 'low' && !isMobile && new URLSearchParams(location.search).get('stormlook') === '1';
const ocean = createOcean(FXQ, stormLook); ocean.mesh.renderOrder = 2; scene.add(ocean.mesh); // after ships' water masks (see ships.js)
const wakes = createWakes(FXQ, ocean.uniforms.uWaves); scene.add(wakes.mesh);
const wakeSurface = ocean.mesh.material;
const wakeStencil = renderer.getContext().getContextAttributes()?.stencil === true; // [aaa water] after the ocean
const sky = createSky(stormLook);
if (stormLook) ocean.uniforms.uTempestLight = sky.uniforms.uTempestLight;
scene.add(sky.mesh);
const underwaterLook = createUnderwaterLook({scene,sky:sky.mesh,ocean:ocean.mesh,hemi,sun,renderer,quality:FXQ});
const rain = createRain(compact ? 900 : (PHONE_MODE || isMobile) ? 2000 : quality === 'low' ? 1800 : ULTRA ? 9000 : 5000); scene.add(rain.mesh);
let snow = null;
const hauntedFog=new THREE.Color(0x725986), hauntedZenith=new THREE.Color(0x381d58);
const winterFog = new THREE.Color(0xc5dcec);
const fx = new FX(scene, FXQ);
const bolt = createBolt(); scene.add(bolt.mesh);
const islands = createIslands(quality); scene.add(islands.group);
const wildlifeWater = waterSampler(waveHeight, ocean.mesh.userData.step);
const spray = breachSpray(scene, FXQ, wildlifeWater);
const displayForward = new THREE.Vector3();
const wildlifeView={submerged:false,camera:camera.position,shoreFish:null,shoreCount:0,shoreGround:null};
const updateWildlife = seaLife(scene, islands, wildlifeWater, FXQ, (x,z,size,distance) => {
  ocean.addSplash(x,z,Math.min(5,size*0.7),game.t);
  sfx.splash(Math.min(0.34,size*0.055)*(1-distance/85));
}, ULTRA ? ocean.addSwimmer : null, (x,y,z,heading,scale) => {
  const dx=x-camera.position.x,dy=y-camera.position.y,dz=z-camera.position.z;
  const d2=dx*dx+dy*dy+dz*dz;
  if(d2>38*38 || dy>-.35 || dx*displayForward.x+dy*displayForward.y+dz*displayForward.z<.65*Math.sqrt(d2))return;
  ocean.addDolphin(x,y,z,heading,scale,d2);
}, spray.burst, { defer: true, balanced: FXQ === 'high' });
// Load the island on the first PvP harbor visit. Solo, Waves and arena use the open-sea layout.
const HARBOR_ISLAND_ON = new URLSearchParams(location.search).get('harborIsland') !== '0';
const harborIsle = { obj: null, loading: false, on: false };
// [Emerly] docking + on foot (js/dock/*, js/onfoot/*): the layout-driven waterfront on Raul's coast (js/island/coast.js), replaces Dock Town. ?dock=0 = off
const DOCK_ON = HARBOR_ISLAND_ON && COAST_ON && new URLSearchParams(location.search).get('dock') !== '0'; // gated on Raul's coast flag (on by default; ?coast=0 = old harbor)
// A quick Enter click can beat the idle batches. Warm only the main import
// branches while the profile syncs. Modulepreload does not execute island
// code and no world or player is created until normal entry completes.
const harborHints = new Set();
function hintHarborModule(path) {
  if (harborHints.has(path)) return;
  const link = document.createElement('link');
  link.rel = 'modulepreload'; link.fetchPriority = 'low';
  link.href = new URL('../' + path, import.meta.url).href;
  document.head.appendChild(link);
  harborHints.add(path);
}
function warmDockEntry() {
  const net = navigator.connection || {};
  if (!DOCK_ON || dock || dockLoading || document.hidden || net.saveData ||
      /(^|-)2g$|^3g$/.test(net.effectiveType || '') || /[?&]prefetch=0/.test(location.search)) return;
  for (const path of ['js/dock/index.js', 'js/dock/world.js', 'js/island/foot.js', 'js/island/areas/index.js',
    'js/island/plazaTown.js', 'js/island/townkit.js']) hintHarborModule(path);
}
let dock = null, dockLoading = false, dockFailed = false;
// Use real single-flight loaders for eligible desktops. On constrained
// devices wait for the click and preserve serial loading on Apple touch.
function warmDesktop() {
  return !isMobile && !CONSOLE && !ctxSafe && !(navigator.deviceMemory <= 2);
}
const harborArtHints = new Set();
function hintHarborArt(low, params) {
  // Issue these from the click or first desktop idle slice, not after the
  // GLTF loader graph. Match Three FileLoader's anonymous CORS request so
  // the browser can pass the same response directly to the loader.
  const names = ['town_kit'];
  if (params.get('nature') !== '0') names.push('nature_kit');
  if (!/^[01]$/.test(params.get('plaza')) && params.get('docksglb') !== '0') names.push('docks');
  if (params.get('batteryglb') !== '0') names.push('battery');
  for (const name of names) {
    const path = 'assets/island/' + name + (low ? '_low' : '') + '.glb';
    if (harborArtHints.has(path)) continue;
    const link = document.createElement('link');
    link.rel = 'preload'; link.as = 'fetch'; link.crossOrigin = 'anonymous';
    link.fetchPriority = 'low'; link.href = path;
    document.head.appendChild(link);
    harborArtHints.add(path);
  }
}
function prepareHarborArt() {
  if (!DOCK_ON || dock || dockLoading || document.hidden) return;
  const params = new URLSearchParams(location.search);
  const net = navigator.connection || {};
  if (params.get('prefetch') === '0' || params.get('warmart') === '0' ||
      params.get('parworld') === '0' || (appleTouchStartup && params.get('parworld') !== '1') ||
      net.saveData || /(^|-)2g$|^3g$/.test(net.effectiveType || '')) return;
  const low = quality === 'low' || isMobile;
  if (warmDesktop()) hintHarborArt(low, params);
  // The same single-flight loaders are used by createDock and buildWorld.
  import('./island/townkit.js').then(m => {
    m.loadTownKit(low, renderer).catch(() => {});
    if (params.get('nature') !== '0') m.loadNatureKit(low, renderer).catch(() => {});
  }).catch(() => {});
  if (warmDesktop()) import('./island/plazaShops.js').then(m => m.plazaShopsReady(low, renderer)).catch(() => {});
  return true;
}
// Start the terrain survey during profile sync. Admission has succeeded,
// but the dock, crew, controls and player stay unmounted until after sync.
function prepareHarborLayout() {
  if (!DOCK_ON || dock || dockLoading || dockFailed || document.hidden ||
      appleTouchStartup || lowMemPhone || ctxSafe || navigator.connection?.saveData ||
      /(?:2g|3g)$/.test(navigator.connection?.effectiveType || '') ||
      /[?&](prefetch|parworld)=0(&|$)/.test(location.search)) return;
  // Start the 13-layer terrain atlas alongside the import graph. The same
  // numerical generator remains available if this browser blocks workers.
  if (!gfxFlags.compact && typeof Worker !== 'undefined') {
    const size = quality === 'low' || isMobile ? 256 : 512;
    import('./island/terrainDetail.js').then(m=>m.prepareDetail(size)).catch(()=>{});
  }
  // Fetch the small survey module directly. The dock's UI graph can load
  // in parallel and shares the same ES module instances.
  import('./dock/layout.js').then(m => {
    if (!dock && !dockLoading) return m.prepareDockLayout();
  }).catch(() => {});
  import('./dock/index.js').catch(() => {});
}
function dockLoad() { if (dock || dockLoading || dockFailed) return; dockLoading = true;
  import('./dock/index.js').then(m => m.createDock({ onLoadStage: dockStage, scene, camera, controls, renderer, ocean, islands, game, quality, canvas, skullImg, getPlayer: () => player, pvp: () => pvp, sfx, fx, waveHeight, pillyFlagMap:()=>pillTex, /* [v314] the canoe rides the real swell */ /* [Timothy] battery muzzle / smoke / splash */
    marineContacts: updateWildlife.contacts,
    canPunchShark: (target,safe) => updateWildlife.canPunchShark(game.t,target,safe),
    punchShark: (target,safe) => updateWildlife.punchShark(game.t,target,safe),
    openWaves: () => openWavesEntry(), camReset: () => { resetCamera(); lastTarget.set(player.x, player.y + 4 * camScale(player.mesh.userData) + 2.2 * ((player.mesh.userData.frameK || 1) - 1), player.z); } }))
    .then(async d => {
      arrivalMark('worldMs');
      const pv=pvp,run=game.runId,generation=joinEpoch();
      const arriving=()=>entryPending()&&pvp===pv&&game.mode==='pvp'&&game.runId===run&&joinEpoch()===generation&&
        pv?.active&&pv.where==='harbor'&&!pv.spectating;
      if(arriving()){
        arrivalStep('Mooring your ship');
        const planned=await pv.refreshArrivalBerth?.();
        // Consume in the same callback, before a first visible shader
        // compile can age even the freshly confirmed seat again.
        if(planned&&arriving())d.arriveBerth?.();
      }
      dock = d; arrivalStep('Mooring your ship');
    }).catch(e => { dockFailed = true; console.warn('[dock] failed', e); if(entryPending())failArrival('Preparing the docks',e); }).finally(() => { dockLoading = false; }); }
// [v157] BANKSY "Start them at dock": while the harbor world is still loading, a dark cover hides the sea spawn (under the name card),
// so the first ship frame you see is already moored at your berth (js/dock/index.js spawnNow)
// Presentation state only. Admission and the spawn cover retain their existing authority.
let arrivalTimer = 0, arrivalWatchTimer = 0, arrivalAttemptAt = 0, arrivalHardFailed = false;
let arrivalStepText = 'Connecting to the Harbor';
function arrivalStep(text) {
  if(!entryPending()||arrivalHardFailed||!text)return;
  arrivalStepText=text;
  const t=document.getElementById('arrival-step'),label=text+'…';
  if(t&&t.textContent!==label)t.textContent=label;
  const note=document.getElementById('arrival-recovery');
  if(note&&note.children[1])note.children[1].textContent=text+'. You can keep waiting or reload to try again.';
}
const entryStages = new Set(['joining','harbor']);
const entryPending = () => entryStages.has(document.documentElement.dataset.arrival);
const entryDeadline = (work, label, ms = 25000, current = () => true) => {
  arrivalStep(label);
  const controller=new AbortController();let timer,poll;
  const cancelled=()=>Object.assign(new DOMException('Arrival cancelled','AbortError'),{arrivalStep:label});
  const deadline=new Promise((_,reject)=>{
    timer=setTimeout(()=>{reject(Object.assign(new Error('Arrival deadline'),{name:'TimeoutError',arrivalStep:label}));controller.abort();},ms);
    poll=setInterval(()=>{if(!current()){reject(cancelled());controller.abort();}},250);
  });
  const task=Promise.resolve().then(()=>typeof work==='function'?work({signal:controller.signal,current}):work);
  return Promise.race([task,deadline]).catch(error=>{try{if(!error.arrivalStep)error.arrivalStep=label;}catch{}throw error;}).finally(()=>{clearTimeout(timer);clearInterval(poll);});
};
function clearArrivalRecovery() {
  clearTimeout(arrivalWatchTimer);arrivalWatchTimer=0;
  document.getElementById('arrival-recovery')?.remove();
  const clock=document.getElementById('arrival-elapsed');
  if(clock)clock.textContent='0:00';
}
function mountArrivalRecovery(hard, step) {
  let card=document.getElementById('arrival-recovery');
  if(!card){
    card=document.createElement('section');card.id='arrival-recovery';card.setAttribute('role','status');
    // A standalone DOM fallback, independent of title, renderer, dock cover
    // and their CSS. It remains visible if any first-frame code throws.
    Object.assign(card.style,{position:'fixed',left:'50%',top:'50%',transform:'translate(-50%,-50%)',zIndex:'2147483000',
      width:'min(88vw,390px)',maxHeight:'86dvh',overflow:'auto',boxSizing:'border-box',padding:'20px',
      background:'#152631',color:'#fff1cf',border:'1px solid #e6be74',borderRadius:'14px',
      boxShadow:'0 16px 44px #000a',textAlign:'center',fontFamily:'system-ui,sans-serif'});
    const title=document.createElement('h2');title.style.fontSize='20px';title.style.margin='0 0 10px';card.append(title);
    const note=document.createElement('p');note.style.fontSize='14px';note.style.margin='0 0 16px';card.append(note);
    const retry=document.createElement('button');retry.type='button';retry.className='big';retry.textContent='Reload & try again';
    Object.assign(retry.style,{minHeight:'44px',width:'100%',background:'#19313d',color:'#ffdb9d',border:'1px solid #e7be7b',borderRadius:'999px',font:'700 14px/1.2 system-ui,sans-serif',boxShadow:'0 3px 8px #0005',textShadow:'none'});
    retry.onclick=()=>{if(retry.disabled)return;retry.disabled=true;
      // A retry reloads the document and releases only the pending join.
      // Never clear account storage, reset profile, or start a second sync.
      try{cancelJoin();}catch{}
      const next=new URL(location.href);next.searchParams.set('noresume','1');location.replace(next.href);
    };
    card.append(retry);document.body.append(card);
  }
  card.firstElementChild.textContent=hard?'The Harbor did not finish loading':'The Harbor is still loading';
  card.children[1].textContent=(step?step+'. ':'')+(hard?'Reload to try again. Your saved progress is unchanged.':'You can keep waiting or reload to try again.');
}
function arrivalWatchdog() {
  arrivalWatchTimer=0;
  if(!entryPending()||arrivalHardFailed)return;
  // The visible stage is advanced by actual awaited operations and world
  // callbacks, never by the timer or a guessed percentage.
  const elapsed=Math.max(0,Math.floor((performance.now()-arrivalAttemptAt)/1000));
  const timer=document.getElementById('arrival-elapsed');
  const formatted=Math.floor(elapsed/60)+':'+String(elapsed%60).padStart(2,'0');
  if(timer&&timer.textContent!==formatted)timer.textContent=formatted;
  if(elapsed>=30)mountArrivalRecovery(false,arrivalStepText);
  arrivalWatchTimer=setTimeout(arrivalWatchdog,1000);
}
function failArrival(step,error) {
  if(arrivalHardFailed)return;
  arrivalHardFailed=true;
  try{cancelJoin();}catch{}
  try{pvp?.abortArrival?.();}catch{}
  if(window.__pfpLoad)window.__pfpLoad.failure={step,kind:error?.name||'Error',elapsed:Math.max(0,Math.round(performance.now()-arrivalAttemptAt))};
  console.warn('[arrival] '+step,error);
  arrivalState('failed');mountArrivalRecovery(true,step);
}
function arrivalState(state) {
  if(arrivalHardFailed&&entryStages.has(state))return;
  const previous=document.documentElement.dataset.arrival;
  if(previous===state)return;
  clearTimeout(arrivalTimer);
  document.documentElement.dataset.arrival=state;
  if(entryStages.has(state)){
    if(!entryStages.has(previous)){arrivalAttemptAt=performance.now();arrivalHardFailed=false;arrivalStep('Connecting to the Harbor');}
    if(!arrivalWatchTimer)arrivalWatchTimer=setTimeout(arrivalWatchdog,0);
  }else{
    clearArrivalRecovery();
    if(state==='title'||state==='off')arrivalHardFailed=false;
  }
  if (state === 'warp') arrivalTimer = setTimeout(() => {
    if (document.documentElement.dataset.arrival === 'warp') arrivalState('off');
  }, 270);
}
function arrivalFirstFrame() {
  const stage = document.documentElement.dataset.arrival;
  if (stage === 'joining' || stage === 'harbor') arrivalState('warp');
}
let dockCover = null, dockCoverStatus = null, dockRetry = null, dockRetryShown = false;
let dockStep = null, dockStepText = 'Charting the coastline';
function dockStage(text) {
  dockStepText = text;
  if (dockStep) dockStep.textContent = text;
  arrivalStep(text);
}
function dockCoverTick() {
  const want = DOCK_ON && game.mode === 'pvp' && !!pvp && pvp.active && pvp.where === 'harbor' && !pvp.spectating && game.state !== 'title' && !dock?.on;
  if (want) arrivalState(dockFailed ? 'failed' : 'harbor');
  if (want && !dockCover) {
    dockCover = document.createElement('div');
    dockCover.id = 'dk-cover';
    dockCover.className = 'passage';
    dockCoverStatus = document.createElement('span');
    dockCoverStatus.className = 'passage-title';
    dockCoverStatus.textContent = 'Entering the Harbor';
    dockCoverStatus.setAttribute('aria-hidden','true');
    dockRetry = document.createElement('button');
    dockRetry.type = 'button';
    dockRetry.textContent = 'Reload & try again';
    dockRetry.hidden = true;
    // Browsers remember a failed module dependency until the document reloads.
    dockRetry.onclick = () => { if (dockRetry.disabled) return; dockRetry.disabled = true; cancelJoin(); location.reload(); };
    dockCover.append(dockCoverStatus, dockRetry);
    // Reuse the same ornament, never the boot decoder.
    const trim = document.getElementById('loading')?.querySelector('.passage-trim');
    if (trim) {
      const copy = trim.cloneNode(true);
      copy.querySelector?.('video')?.remove();
      dockCover.append(copy);
    }
    dockStep = document.createElement('span');
    dockStep.className = 'passage-stage';
    dockStep.setAttribute('aria-hidden','true');
    dockStep.textContent = dockStepText;
    dockCover.append(dockStep);
    const en = document.getElementById('pvp-entry');
    if (en?.parentNode) en.parentNode.insertBefore(dockCover, en);
    else document.body.appendChild(dockCover);
  }
  if (dockCover) {
    // The draw and resolution guards below use this exact display state.
    const display = want ? 'flex' : 'none';
    const changed = dockCover.style.display !== display;
    if (changed) {
      dockCover.style.display = display;
      dockCover.setAttribute('aria-hidden', String(!want));
      if(!want)arrivalStep('Drawing your first Harbor frame');
    }
    const failed = want && dockFailed;
    const retryChanged = failed !== dockRetryShown;
    if (retryChanged) {
      dockRetryShown = failed;
      dockCover.style.pointerEvents = failed ? 'auto' : '';
      dockCover.style.zIndex = failed ? '31' : '29'; // above the name card only for retry
      dockCoverStatus.textContent = failed ? 'THE HARBOR DID NOT LOAD' : 'Entering the Harbor';
      dockRetry.hidden = !failed;
      if (failed) dockRetry.focus({ preventScroll: true });
    }
    if (changed || retryChanged) document.dispatchEvent?.(new Event('pfp:passage'));
  }
  // [spawn-snap] BANKSY 4:18 PM "Why do they spawn at sea then jump to dock": while this cover is up you still sit at the sea spawn,
  // so js/pvp.js holds your harbor state until the dock has moored you (peers never see the sea spawn). &spawnsnap=0 = old.
  if (SPAWN_SNAP) document.documentElement.classList.toggle('pfp-spawn-pending', want);
}
const SPAWN_SNAP = !/[?&]spawnsnap=0(?:&|$)/.test(location.search);
function harborIslandTick(t) {
  if (DOCK_ON) { if (game.mode === 'pvp' && !!pvp && (pvp.where === 'harbor' || pvp.specHarbor)) dockLoad(); return; } // [v105] + harbor spectate (the whole coast island, no holes) // [Emerly] the dock world replaces Dock Town
  const want = HARBOR_ISLAND_ON && game.mode === 'pvp' && !!pvp && pvp.where === 'harbor';
  if (want && !harborIsle.obj && !harborIsle.loading) {
    harborIsle.loading = true;
    import('./island/harbor.js').then(m => m.createHarborIsland({ quality, ocean })).then(o => { harborIsle.obj = o; o.setVisible(false); scene.add(o.group); })
      .catch(e => console.warn('[island] harbor island failed', e)).finally(() => { harborIsle.loading = false; });
  }
  const o = harborIsle.obj, on = want && !!o;
  if (on !== harborIsle.on) { harborIsle.on = on; if (o) o.setVisible(on); islands.setHarbor(on ? { clearR: 470, island: { circles: o.circles, bound: o.bound, avoidDisc: o.bound }, wildlifeLand: o.wildlifeLand } : null); }
  if (on) o.update(t, camera.position);
}

// post-processing (high tier only; phones never download these modules)
let composer = null;
if (HIGH) {
  try {
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }, aa] = await postModules;
    // Ultra preserves HDR, bloom and SMAA; do not resolve a multisampled target between fullscreen passes.
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(canvas.width, canvas.height, { type: THREE.HalfFloatType, stencilBuffer: wakeStencil, samples: (HI_DPR && !ULTRA) ? 0 : sceneSamples(ULTRA) })); // On High only, 2x MSAA replaces SMAA unless high DPR already provides extra samples.
    // Pass physical sizes to the composer. Rotation and ratio changes then
    // resize each HDR target at most once, with no oversized intermediate.
    composer.setPixelRatio(1);
    // Only the scene target needs MSAA/depth. Fullscreen post passes need neither.
    // Pin read/write roles at frame start (none of these passes has temporal history).
    composer.renderTarget1.samples = 0; composer.renderTarget1.depthBuffer = false; composer.renderTarget1.stencilBuffer = false;
    composer.addPass(new RenderPass(scene, camera));
    // [v112] NaN / Inf guard (BANKSY: Ultra went black when a ship sank): one bad pixel in the half-float scene target (a NaN normal, a
    // huge additive burst) gets smeared over the whole frame by the bloom blur mips -> black screen. Clamp every channel to a finite
    // HDR range before bloom; non-finite -> 0. Ternaries, not mix(): NaN * 0 is still NaN.
    composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; float f(float x){ return (x > -1.0 && x < 60000.0) ? clamp(x, 0.0, 64.0) : 0.0; } void main(){ vec4 c = texture2D(tDiffuse, vUv); gl_FragColor = vec4(f(c.r), f(c.g), f(c.b), (c.a >= 0.0 && c.a <= 1.0) ? c.a : 1.0); }' }));
    const bloom = ULTRA ? new UnrealBloomPass(new THREE.Vector2(Math.max(1, innerWidth >> 1), Math.max(1, innerHeight >> 1)), 0.6, 0.45, 0.9) : new UnrealBloomPass(new THREE.Vector2(Math.max(1, innerWidth >> 1), Math.max(1, innerHeight >> 1)), 0.5, 0.4, 0.95);
    const _bloomResize = bloom.setSize.bind(bloom);
    bloom.setSize = (w, h) => _bloomResize(Math.max(1, Math.round(w * 0.5)), Math.max(1, Math.round(h * 0.5)));
    composer.addPass(bloom);
    // Run the vignette after the OutputPass tone map and sRGB conversion.
    // This avoids writing and re-sampling a full HDR frame just for the grade.
    const output = new OutputPass();
    Object.assign(output.uniforms, { uStrength: { value: 0.42 }, uGrade: { value: ULTRA } });
    output.material.fragmentShader = output.material.fragmentShader.replace('void main()', 'void outputColor()') + `
      uniform float uStrength;
      uniform bool uGrade;
      void main() {
        outputColor();
        vec4 c = gl_FragColor;
        vec2 d = vUv - 0.5;
        float v = 1.0 - smoothstep(0.25, 0.85, length(d * vec2(1.0, 0.9)));
        c.rgb *= mix(1.0 - uStrength, 1.0, v);
        if (uGrade) { float l = dot(c.rgb, vec3(0.299,0.587,0.114)); c.rgb = mix(vec3(l), c.rgb, 1.07); c.rgb = (c.rgb - 0.5) * 1.04 + 0.5; c.rgb += mix(vec3(-0.004,0.0,0.012), vec3(0.012,0.006,-0.006), smoothstep(0.2,0.8,l)); c.rgb = clamp(c.rgb,0.0,1.0); }
        gl_FragColor = c;
      }`;
    composer.addPass(output);
    if (ULTRA) {
      const { SMAAPass } = aa;
      composer.addPass(new SMAAPass(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio()));
      composer.userData = { fxaa: null, bloom };
    } else {
      composer.userData = { fxaa: null, bloom }; // [perf2] MSAA replaces FXAA on HIGH (FXAA blurred the whole frame); FXAAShader still loads for ?fxaa=1
      if (useFXAA) { const fxaa = new ShaderPass(aa.FXAAShader); composer.addPass(fxaa); composer.userData.fxaa = fxaa; }
    }
  } catch (e) { console.warn('[gfx] post-processing unavailable, rendering directly', e); composer = null; }
}

// ---------- assets ----------
function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
// Compact title art has no dependency on the detailed kit. PvP still
// requires the kit or its normal procedural fallback before constructing.
const [skullImg] = await bootArt;
const flagTex = makeSkullTexture(skullImg, { w: 512, h: 340, pad: 0.1 });
const sailTex = makeSkullTexture(skullImg, { w: 512, h: 400, bg: '#121212', pad: 0.14 });
const pillTex = makePillTexture();

// ---------- state ----------
const game = {
  state: 'title', t: 0, score: 0, gold: 0, wave: 0, sunk: 0, startTime: 0,
  wallet: getSavedWallet(), name: getSavedName(), captain: CAPTAINS[0], saved: false, waveTimer: 0, shake: 0, flash: 0, nextLightning: 5,
};

// [Raul] upgrade visuals: level-0 traits compile to exactly the original player ship (len 17, beam 5.4, 4 guns, 3 masts)
const PLAYER_SHIP = { mainSailMap: sailTex, flagMap: flagTex, light: true, shadows: HIGH, quality };
let pvp = null; // [pvp] PvP ARENA controller (js/pvp.js), loaded on first PVP tap; null = solo only
// [t1716u] Waves/Daily wear whatever skin was chosen in Harbor (same partsOverride / look as BR). Never fall back to Waves-only pfp_skins_v1.
const harborSkinObj = () => (pvp ? pvp.skinObj() : pvpSkin(harborEquippedSkinId()));
function applyMyShipPaint(mesh) { const wallet=walletSession()?.wallet;const painted=applyStandardShipPaint(mesh,wallet,quality==='low');applyCabinTheme(mesh,pvpSkin(mesh?.userData.skinId),activeShipPalette(mesh));applyCabinDecor(mesh,cabinDecorStyle(wallet));return painted; }
const shipOpts = (storm=game.mode===null&&game.state!=='title') => ({ ...PLAYER_SHIP, skin: harborSkinObj(), pvp: true, storm,
  // The same local hull is built before Enter, and retained through profile sync.
  // Remote and shop-preview callers never receive the owned-interior flag.
  ownerGunDeck: true });
function makePlayer(storm=false) {
  const mesh = compileShip({}, shipOpts(storm));
  attachCaptain(mesh, localCaptain()); applyShipGear(mesh, getLocalGear()); // [Raul shop items 2]
  applyMyShipPaint(mesh);
  mesh.userData.pfpLocalShip = true; scene.add(mesh);
  return freshPlayer(mesh);
}
function freshPlayer(mesh) {
  return { mesh, x: 0, z: 0, yaw: 0, speed: 0, sail: 2, anchor: false, hp: 100, maxHp: 100, cd: { port: 0, star: 0 }, reload: 2.2, roll: 0, pitch: 0, y: 0, sinking: 0, alive: true, turn: 0 };
}
// Prepare the selected-tier player hull for the first playable frame.
// The DOM title presents the commercial reel, never the 3D hull.
// Downloads still start early and overlap sea, renderer and font setup.
const titleLevels = readDevice().levels;
await shipKitReady;
function makeTitlePlayer() {
  const mesh = compileShip(titleLevels, shipOpts());
  attachCaptain(mesh, localCaptain()); applyShipGear(mesh, getLocalGear());
  applyMyShipPaint(mesh);
  mesh.userData.pfpLocalShip = true;
  scene.add(mesh);
  return freshPlayer(mesh);
}
let player = makeTitlePlayer();
const titleHullBuiltAt = performance.now();
// The first deck can use its normal procedural crew. Generic garments may
// arrive long after the ship is ready. Refresh only decks still in the scene.
if (!V4?.ready) crewV4P.then(crew => {
  if (!crew?.ready) return;
  const finish = () => {
    try { rebakeCrewV4(scene); crewGearT = 0; }
    catch (err) { console.warn('[crew] delayed deck appearance', err); }
  };
  if (window.requestIdleCallback) window.requestIdleCallback(finish, { timeout: 900 });
  else requestAnimationFrame(finish);
});
let shipDressRev=0;
addEventListener('pfp-gear', () => { shipDressRev++;try {
  if (!player?.mesh?.userData.harborModel) {
    // Profile sync may repeat the title's existing flag/figure. Keep its
    // painted maps unless the normalized ship gear binding actually changes.
    applyShipGear(player?.mesh, getLocalGear(), clearStandardShipPaint); applyMyShipPaint(player?.mesh);
  }
} catch {} });
addEventListener('pfp-ship-paint',e => { shipDressRev++;const applied=applyMyShipPaint(player?.mesh);if(e.detail&&typeof e.detail==='object')e.detail.applied=applied; });
addEventListener('pfp-xp-identity',() => {clearCabinDecorSession();shipDressRev++;applyMyShipPaint(player?.mesh);}); // [Raul shop items 2] a flag / figurehead bought or swapped: at once
// [Raul] upgrade visuals: swap in a freshly compiled ship for new upgrade levels (same pose, old one freed)
const PHONE_MQ = matchMedia('(max-width: 600px) and (orientation: portrait), (max-height: 520px) and (orientation: landscape)');
const PHONE_MQ_LAND = matchMedia('(orientation: landscape)');
let camLow = false;
function dressPlayerShip(mesh) { attachCaptain(mesh, localCaptain()); applyShipGear(mesh, getLocalGear()); applyMyShipPaint(mesh); return mesh; }
function buildPlayerShip(levels) { return dressPlayerShip(compileShip(levels, shipOpts())); } // [Raul shop items 2]
// [v677] BANKSY "glitch where my ship loads twice": one local ship in the scene, ever. Any other mesh tagged as the
// local player's ship (a rebuild / skin swap / restart that lost track of the previous mesh) is removed + freed.
function dropStrayLocalShips(keep) {
  for (const c of [...scene.children]) if (c !== keep && c.userData?.pfpLocalShip) { scene.remove(c); try { disposeShip(c); } catch {} }
}
function swapPlayerShip(mesh) {
  const old = player.mesh;
  mesh.position.copy(old.position); mesh.rotation.copy(old.rotation); mesh.userData.body.rotation.copy(old.userData.body.rotation);
  mesh.userData.sails.forEach((sl, i) => { const o = old.userData.sails[i]; if (o) { sl.scale.y = o.scale.y; sl.scale.z = o.scale.z; } });
  scene.remove(old); disposeShip(old); mesh.userData.pfpLocalShip = true; scene.add(mesh); player.mesh = mesh;
  dropStrayLocalShips(mesh); // [v677] never leave an older copy of YOUR ship in the scene
  return mesh;
}
// The shop applies stats even when the saved profile already matches the
// title model. Rebuild only for a different hull, upgrade or equipped skin.
// Explicit skin swaps and repairs retain their normal rebuild path.
function syncRunShip(levels) {
  const key = skinBuildKey(levels, shipOpts());
  if (player.mesh.userData.key === key) return player.mesh;
  return rebuildPlayerShip(levels);
}
function rebuildPlayerShip(levels) { _swapTok++; pendingSkin=null; return swapPlayerShip(buildPlayerShip(levels)); }
// Keep the current hull playable while the replacement's CPU build, new
// texture uploads and shader compilation are spread over multiple frames.
const SKIN_ASYNC = !/[?&]skinasync=0(&|$)/.test(location.search);
let _swapTok=0, pendingSkin=null;
function rebuildPlayerShipSkin(levels) {
  if (!SKIN_ASYNC || typeof renderer.compileAsync !== 'function') return rebuildPlayerShip(levels);
  const owner=player, old=owner.mesh, opts=shipOpts(), key=skinBuildKey(levels,opts);
  if (key===old.userData.key) { _swapTok++;pendingSkin=null;return old; }
  if (pendingSkin?.key===key&&pendingSkin.old===old) return old;
  const tok=++_swapTok, t0=performance.now(), captured={...levels};
  const request=pendingSkin={key,old};let dressedRev=-1;
  // A fresh player (restart/title), an ordinary rebuild, a different skin
  // or another published hull wins over every detached build.
  const current=()=>tok===_swapTok&&player===owner&&player.mesh===old;
  void runShipSkinSwap({
    build: work=>compileSkinSteps(captured,opts,work), current,
    prepare(mesh) { dressPlayerShip(mesh);dressedRev=shipDressRev; },
    commit(mesh) {
      // The settings/shop can change flag, figure or paint during warm-up.
      if(dressedRev!==shipDressRev){clearStandardShipPaint(mesh);applyShipGear(mesh,getLocalGear());applyMyShipPaint(mesh);}
      swapPlayerShip(mesh);rebuildPlayerShipSkin.lastMs=performance.now()-t0;
    },
    dispose:disposeShip, renderer,camera,scene,
    budget:PHONE_MQ.matches?2.5:4
  }).catch(error=>console.warn('[ship] skin swap',error)).finally(()=>{
    if(pendingSkin===request)pendingSkin=null;
  });
  return old;
}
// Let the shop request upgrades when the player opens it. Building two to
// four speculative ships on the title competes with a quick Enter click.
setRenderContext({ renderer, scene, camera, warmOnSet: false, canWork: () => game.state !== 'playing' });
const prebuildShips = (levels, gold) => prebuildNext(levels, { gold });
const enemies = [], balls = [], loot = [];
// Presentation scale only; collision does not read the pooled sphere radius.
const ballGeo = new THREE.SphereGeometry(0.22, 14, 10);
const ballMat = fx.roundShotMaterial(.22, 1.45);
const ballPool = []; // [escorts] pooled cannonballs: meshes stay in the scene, hidden when idle
const ballMaterials = new Map([['classic',ballMat]]);
function getBall(owner) {
  const key=shipRoundShotSkin(owner);
  if(!ballMaterials.has(key))ballMaterials.set(key,fx.roundShotMaterial(.22,1.45,key));
  const m = ballPool.pop() || (() => { const b = new THREE.Mesh(ballGeo, ballMat); scene.add(b); return b; })();
  // Each pooled mesh snapshots the firing ship's displayed skin. Active shots
  // keep their own material through other volleys or a later skin swap.
  m.material=ballMaterials.get(key);m.visible = false; return m;
}
function freeBall(m) { m.visible = false; ballPool.push(m); }

// ---------- enemies ----------
// [v97] enemy hulls are built like yours: the waist stretches to fit their guns (same long-gun carriages, gunners, captain);
// the hit box stays the design length so Waves / harbor gameplay is unchanged
const enemyOpts = (o) => ({ ...o, stretch: stretchFor(o.cannonsPerSide || 0, o.len, 1.5), hitLen: o.len, lookout: true, aiPilly: true }); // AI-only Pilly crew; player/skin_* never
function refitGuns(e) { // re-build an enemy hull for a new gun count (harbor boss: 5-7 guns), keeping its size / place
  if(e.pilly)return; // existing volley count selects among the real fleet mounts; never rebuild a class into legacy hull
  const ud = e.mesh.userData, o = ud.buildOpts; if (!o || !(e.cannons > 0) || o.cannonsPerSide === e.cannons) return;
  const sc = e.mesh.scale.x, mesh = buildShip(enemyOpts({ ...o, cannonsPerSide: e.cannons })), u = mesh.userData;
  mesh.scale.setScalar(sc); u.len *= sc; u.hitLen *= sc; u.baseLen *= sc; u.beam *= sc; u.depth *= sc;
  mesh.position.copy(e.mesh.position); mesh.rotation.copy(e.mesh.rotation);
  scene.remove(e.mesh); disposeShip(e.mesh); scene.add(mesh); e.mesh = mesh;
}
const pillyDetail=fleetDetail(),pillyScopeDirection=new THREE.Vector3();
function spawnEnemy(x, z, tier = 1, type = null, pilly = null) {
  // Class-tagged Harbor patrol spawn was prevalidated for its full room-sized hull.
  if(!pilly)[x, z] = islands.freeSpot(x, z, tier >= 2 ? 18 : 13); // [solid rocks] never spawn inside a rock
  const big = tier >= 2;
  const harborCommodore=big&&type==='boss'&&game.mode==='pvp';
  const build = ENEMY_BUILDS[type]; // [enemy variety] rammer / runner hulls, rigs and colours
  const guns = ENEMY_TYPES[type]?.cannons || (big ? 4 : 2); // [v97] one barrel per gun the ship really fires (visual only; same RNG calls as before)
  const fleetOpts=pilly?fleetOptions({flagMap:pillTex,quality,shadows:HIGH,boss:big}):null;
  const mesh = pilly?distantPilly(pilly,fleetOpts):buildShip(enemyOpts(build ? { ...build, flagMap: pillTex, flagScale: 1.2, shadows: HIGH } : {
    len: big ? 19 : rnd(13, 15.5), beam: big ? 6 : rnd(4.4, 5), depth: 2.8,
    scheme: harborCommodore?'commodore':big ? 'boss' : ENEMY_SCHEMES[Math.floor(rand() * ENEMY_SCHEMES.length)], boss: big,
    mainSailMap:harborCommodore?commodoreCloth():null,flagMap:harborCommodore?commodoreCloth(true):pillTex, flagScale: 1.45, cannonsPerSide: guns, masts: big ? 3 : 2, shadows: HIGH,
  }));
  if (build) decorateBuild(mesh, type);
  scene.add(mesh);
  const hp = Math.round((big ? 160 : 70) * (1 + game.wave * 0.12));
  const bar = document.createElement('div'); bar.className = 'ehp';
  const name = big ? 'THE COMMODORE' : ENEMY_NAMES[Math.floor(Math.random() * ENEMY_NAMES.length)];
  bar.innerHTML = `<div class="name">${name}</div><div class="bar"><div class="fill"></div></div>`;
  $('bars').appendChild(bar);
  const e = {
    mesh, ...(pilly?{pilly,fleetOpts,cannons:big?5:2}:{}), x, z, yaw: rand() * 6.28, speed: 3, turn: 0, hp, maxHp: hp, state: 'roam', wp: null, cd: rnd(2, 4), roll: 0, pitch: 0, y: 0,
    sinking: 0, alive: true, bar, fill: bar.querySelector('.fill'), big, maxSpeed: (big ? 6.5 : rnd(7, 9)) * (1 + Math.min(game.wave, 10) * 0.02),
    reload: Math.max(2.2, 5 - game.wave * 0.25), accuracy: clamp(0.55 + game.wave * 0.05, 0.5, 0.9), smokeT: 0,
  };
  if (type) {
    // Preserve every existing boss stat and attack; the old enemy typer also
    // normalized legacy mesh length to 22m, which is not appropriate for a
    // Man-o'-War. Restore just the real precompiled fleet dimensions.
    const fleetScale=pilly?mesh.scale.clone():null,keys=['len','hitLen','baseLen','beam','depth'];
    const dims=pilly?keys.map(key=>mesh.userData[key]):null;
    applyEnemyType(e,type,game.wave);
    if(pilly){mesh.scale.copy(fleetScale);keys.forEach((key,i)=>mesh.userData[key]=dims[i]);}
  } // [Raul] ship upgrades: enemy types
  { const L = lateWave(game.wave); if (L.hp !== 1) { e.hp = e.maxHp = Math.round(e.maxHp * L.hp); e.dmgMul = (e.dmgMul || 1) * L.dmg; e.lateDmg = L.dmg; } } // [late waves] tougher past wave 8
  if (type === 'runner') { e.yaw = Math.atan2(x - player.x, z - player.z); e.speed = 6; } // [enemy variety] already running when it appears
  enemies.push(e);
  return e;
}

// [enemy variety] silhouette extras: an iron ram on the rammer's bow, treasure chests on the runner's deck
const ramGeo = new THREE.ConeGeometry(0.75, 4.2, 8); ramGeo.rotateX(Math.PI / 2); ramGeo.userData = {};
const ramMat = toon(0x3a3f47, null, { key: 'ev-ram' }), ramBand = toon(0xfa0d0d, null, { key: 'ev-ram-band' });
const ramBandGeo = new THREE.TorusGeometry(0.78, 0.16, 6, 14);
function decorateBuild(mesh, type) {
  const ud = mesh.userData;
  if (type === 'rammer') {
    const ram = new THREE.Mesh(ramGeo, ramMat); ram.position.set(0, 0.9, ud.len / 2 + 1.4); ram.userData.sharedGeo = true; ud.body.add(ram);
    const band = new THREE.Mesh(ramBandGeo, ramBand); band.position.set(0, 0.9, ud.len / 2 - 0.4); band.userData.sharedGeo = true; ud.body.add(band);
  } else if (type === 'runner') {
    for (const [x, z, r] of [[-0.7, -1.2, 0.3], [0.8, 0.4, -0.5], [0, 2.2, 0.1]]) { const c = makeChest(); c.scale.setScalar(1.05); c.position.set(x, ud.deckY + 0.05, z); c.rotation.y = r; c.traverse(o => { o.userData.sharedGeo = true; if (o.material && o.material.isShaderMaterial) o.visible = false; }); ud.body.add(c); } // no loot beam while it's still on deck
  }
}
// [enemy variety] remove a ship that got away (no sink, no loot, no score)
function despawnEnemy(e) {
  e.alive = false; e.escaped = true; e.sinking = 99; e.mesh.visible = false; e.bar.style.display = 'none'; // the sunk-ship sweep in the loop removes + disposes it (no splice mid-iteration)
  popup(new THREE.Vector3(player.x, 8, player.z), 'IT GOT AWAY!', 'hit'); updateHud();
}
let specialTarget = null; // [escorts] who the special AI (rammer / boss barrage) is after this frame
// [escorts] enemies go for the nearest of you / your escorts, but an escort only wins if it's clearly closer (ESCORT.aggro); re-picked every ~1.5 s
function enemyTarget(e, dt) {
  if (game.mode === 'pvp') { e.tgtT = (e.tgtT || 0) - dt; if (e.tgtT > 0 && e.tgt && e.tgt.alive) return e.tgt; e.tgtT = 1.5; let T = pvp.botTarget(e); if (T.alive && dock?.isSafe(T)) T = dock.NO_TARGET; const S = pvp.shoreTarget?.(e); if (S && (!T.alive || Math.hypot(S.x - e.x, S.z - e.z) < Math.hypot(T.x - e.x, T.z - e.z))) { e.tgtT = 0.4; T = S; } return (e.tgt = T); } // [v347] t1821u: + a pirate exposed on the coast (shot at this ship / spotted) // [pvp] nearest ship of anyone's // [Emerly] SAFE HARBOR ships are never targeted
  e.tgtT = (e.tgtT || 0) - dt;
  if (e.tgtT > 0 && e.tgt && e.tgt.alive) return e.tgt;
  e.tgtT = 1.5;
  let best = player, bd = player.alive ? Math.hypot(player.x - e.x, player.z - e.z) : 1e9;
  for (const a of escorts.list) { if (!a.alive) continue; const d = Math.hypot(a.x - e.x, a.z - e.z) * ESCORT.aggro; if (d < bd) { bd = d; best = a; } }
  return (e.tgt = best);
}
const specialCtx = { get player() { return specialTarget || player; }, enemies, game, moveShip: (...a) => moveShip(...a), floatShip: (...a) => floatShip(...a), fire: (...a) => fire(...a), damage: (...a) => damage(...a), spawnEnemy: (...a) => spawnEnemy(...a), despawn: (e) => despawnEnemy(e), fx, popup: (...a) => popup(...a), sfx, V3: THREE.Vector3 };

// [spawn ring] waves appear 195-300 m out (was 130-210): deep in the fog, inside the ocean mesh (350 m half-size on low)
const SPAWN_MIN = 195, SPAWN_MAX = 300, SPOT_RANGE = SPAWN_MAX + 20;
function startWave() {
  game.wave++;
  waveSkinUnlock(game.wave); // [wave skins] waves 5, 10, 15...: free skin unlock toast (normal + DAILY)
  escorts.onWave(); // [escorts] full hull, stats follow the wave
  if (player.alive) player.hp = player.maxHp; // full hull at the start of every wave (maxHp includes hull upgrades)
  const daily = game.mode === 'daily'; // [daily] same mix, bearings, ranges, hulls and chest scatter for everyone today
  const roster = waveRoster(game.wave, daily ? waveRng(game.seed, game.wave, 'mix') : Math.random), n = roster.length; // [Raul] ship upgrades: sloops / frigates / galleons / boss
  if (daily) { rand = waveRng(game.seed, game.wave, 'spawn'); game.lootRng = waveRng(game.seed, game.wave, 'loot'); game.dropRng = waveRng(game.seed, game.wave, 'drops'); }
  let bossNow = null;
  try {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), d = rnd(SPAWN_MIN, SPAWN_MAX); // [spawn ring] farther out (was 130-210 m); same rng draws so DAILY stays seeded
      const e = spawnEnemy(player.x + Math.cos(a) * d, player.z + Math.sin(a) * d, roster[i] === 'boss' ? 2 : 1, roster[i]);
      if (roster[i] === 'boss') bossNow = e;
    }
    // [boss escorts] the DEV WALLET sails in with his 2 escorts flanking him (after the roster: fixed DAILY draw order)
    if (bossNow) { bossNow.yaw = Math.atan2(player.x - bossNow.x, player.z - bossNow.z); bossNow.escortList = spawnBossEscorts(bossNow, spawnEnemy); bossNow.escortList.forEach((s, i) => { s.leader = bossNow; s.slotN = i; s.state = 'follow'; s.tgt = null; s.tgtT = 0; }); }
  } finally { rand = Math.random; }
  banner(`WAVE ${game.wave}`, game.wave % 4 === 0 ? 'THE COMMODORE APPROACHES' : `${n} rug ships on the horizon`);
  if (roster.includes('boss')) sfx.boss(); else sfx.waveStart(); sfx.spawnBell(); // [Raul] sound upgrades (bell: SPYGLASS III)
  updateHud();
}

// ---------- cannon fire ----------
function sideDir(s, side) { const sx = side === 'port' ? 1 : -1; return new THREE.Vector3(Math.cos(s.yaw) * sx, 0, -Math.sin(s.yaw) * sx); }
function toLocal(s, x, z) { const dx = x - s.x, dz = z - s.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw); return [dx * c - dz * n, dx * n + dz * c]; }

// A short, depth-tested sight appears only along the broadside in view.
// Sight and trigger sample exactly the same row, never a stored target.
const gunCentre = new THREE.Vector3(), gunPoint = new THREE.Vector3();
const checkPoint = new THREE.Vector3(), sightView = new THREE.Vector3();
let lastSight = -Infinity, sightSide = '';
function solidAt(p) {
  const ground = dock?.on && p.y < 70 ? dock.world.ground(p.x, p.z) : -1e9;
  return (ground > .05 && p.y <= ground) || islands.hitBall(p, ground > -1e8);
}
function visibleShip(s) {
  if (game.mode === 'pvp' && !pvp.canRangeShip(s)) return false;
  const dx = s.x - gunCentre.x, dz = s.z - gunCentre.z;
  const steps = Math.ceil(Math.hypot(dx, dz) / 6);
  const dy = BA.hullAimY(s) - gunCentre.y;
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    if (solidAt(checkPoint.set(gunCentre.x + dx * f, gunCentre.y + dy * f, gunCentre.z + dz * f))) return false;
  }
  return true;
}
function aimRow(dir, row, positions) {
  gunCentre.set(0, 0, 0);
  for (let i = 0; i < row.length; i++) gunCentre.add(positions ? positions[i] : row[i].getWorldPosition(gunPoint));
  gunCentre.multiplyScalar(1 / Math.max(1, row.length));
  return BA.broadsideShot(player, dir, gunCentre, row.length, enemies, visibleShip);
}
function sightBlocked(p) { return p.y <= waveHeight(p.x, p.z, game.t) || solidAt(p); }
function updateCannonSight() {
  if (game.state !== 'playing' || !player?.alive || pvp?.spectating ||
      document.documentElement.classList.contains('hud-hide')) {
    fx.hideSight(); return;
  }
  // The camera-operated shore gun supplies its actual pitch and muzzle.
  if (dock?.onFoot) {
    sightSide = '';
    const gun = dock.battery;
    if (!gun || gun.manned < 0 || anyModalOpen() || !gun.showSight()) fx.hideSight();
    return;
  }
  if (shipLocked()) { fx.hideSight(); return; }
  sightView.set(0, 0, -1).applyQuaternion(camera.quaternion);
  const abeam = Math.cos(player.yaw) * sightView.x - Math.sin(player.yaw) * sightView.z;
  const side = abeam > 0 ? 'port' : 'star';
  if (Math.abs(abeam) < .55 || player.cd[side] > 0) { fx.hideSight(); return; }
  if (dock?.gunsLocked?.(player) || anyModalOpen()) { fx.hideSight(); sightSide = ''; return; }
  if (sightSide === side && fx.sight.visible && game.t >= lastSight && game.t - lastSight < .05) return;
  lastSight = game.t; sightSide = side;
  const row = (game.mode==='pvp'?playerBroadsidePlan(player,side)?.live.map(g=>g.muzzle):null)||gunList(player,side);
  if (!row.length) { fx.hideSight(); return; }
  const v = aimRow(sideDir(player, side), row);
  fx.showSight(gunCentre, v, BA.AIM.G, v.t * .91, sightBlocked);
}

function fire(shooter, side, target = null, accuracy = 1) {
  if (dock && !dock.canFire(shooter)) return; // [Emerly] SAFE HARBOR: nobody fires inside it (or for a few s after leaving)
  const plan=game.mode==='pvp'&&shooter.net?.kind==='bot'&&!shooter.remote?pillyBroadsidePlan(shooter,side):null;
  const playerPlan=game.mode==='pvp'&&shooter===player?playerBroadsidePlan(shooter,side):null;
  const muzzles = plan?.row || playerPlan?.live.map(g=>g.muzzle) || gunList(shooter, side); // physical modern fleet, otherwise existing combat count
  const crewExact=crewFire(shooter.mesh, side, playerPlan?.row||muzzles); // actual socketed launches drive individual gunners
  const shot = game.mode === 'pvp' ? [] : null; // [pvp] volley broadcast
  const dir = sideDir(shooter, side);
  // [cannon-snake] forward-ONLY ship way (sin/cos * speed). Do NOT add yaw-rate × muzzle-radius sideways —
  // that was spraying balls aft when snaking / just after a turn.
  const fv = BA.forwardVel(shooter.yaw, shooter.speed);
  const vel0 = new THREE.Vector3(fv.x, 0, fv.z);
  const H = BA.AIM.H;
  const range = (shooter.range || 90) / 2;
  const isPlayer = shooter === player;
  let vol = null, aimPt = null, aimY = 2;
  // AI and hired ships retain their own accuracy, lead and muzzle speed.
  if (target && !isPlayer) {
    const lp = BA.leadPoint(shooter.x, shooter.z, target, BA.AIM.aiLead);
    aimPt = new THREE.Vector3(lp.x, 0, lp.z);
    const err = (1 - accuracy) * 14;
    aimPt.x += rnd(-err, err); aimPt.z += rnd(-err, err);
    aimY = BA.hullAimY(target); // hull / deck height (never sails); shore targets: footY + 0.6
  }
  const gap = BA.rippleGap(muzzles.length);
  shooter.mesh?.updateMatrixWorld(true); // [v348] t1827u: a keydown between frames reads the barrels where they are NOW
  const ps = muzzles.map(m => { const p = new THREE.Vector3(); m.getWorldPosition(p); return p; });
  if (isPlayer) vol = aimRow(dir, muzzles, ps);
  else if (aimPt) {
    const aimPs=plan?plan.legacy.map(m=>ps[plan.row.indexOf(m)]):ps;
    const gunY = aimPs.length ? aimPs.reduce((a, p) => a + p.y, 0) / aimPs.length : 2;
    const tf = Math.hypot(aimPt.x - shooter.x, aimPt.z - shooter.z) / H;
    const g = BA.origVolley(shooter.x, shooter.z, gunY, dir, aimPt.x - vel0.x * tf, aimPt.z - vel0.z * tf, aimY, H);
    if (g) vol = { x: g.x + vel0.x, y: g.y, z: g.z + vel0.z };
  }
  if (!vol) vol = BA.plainVolley(dir, vel0, range, H);
  const fleetVolley=plan?pillyVolley(plan):null;
  muzzles.forEach((m, i) => {
    const p = ps[i];
    const v = new THREE.Vector3(vol.x, vol.y, vol.z);
    // [v95] the ball is LAUNCHED from its muzzle when its turn in the ripple comes (updateBalls, after this frame's ship moves):
    // spawning it here left delayed balls hanging where the gun WAS (up to ~8 m behind a ship at full speed) and a frame stale
    const mesh = getBall(shooter); mesh.position.copy(p); mesh.visible = false;
    balls.push({ mesh, v, owner: shooter, life: 6, delay: i * gap, muzzle: m, crewExact, gi: playerPlan?.live[i]?.legacyIndex??i, side, p0: p.clone(), ...(plan?{fleetVolley,fleetShoreLethal:plan.shore.has(i)}:{}) });
    if (shot && !plan) shot.push({ p: p.clone(), v: v.clone(), delay: i * gap, side, i:playerPlan?.live[i]?.legacyIndex??i }); // [pvp]
  });
  if(playerPlan?.extra.length){
    for(const {muzzle,index,key} of playerPlan.extra){
      const p=muzzle.getWorldPosition(new THREE.Vector3()),mesh=getBall(shooter);
      mesh.position.copy(p);mesh.visible=false;
      balls.push({mesh,v:new THREE.Vector3(vol.x,vol.y,vol.z),owner:shooter,life:6,delay:index*BA.rippleGap(playerPlan.row.length),
        muzzle,crewExact,gi:index,side,p0:p.clone(),visual:true,playerVisualExtra:true,playerSocket:key});
    }
  }
  if(shot&&plan)plan.legacy.forEach((m,i)=>shot.push({p:ps[plan.row.indexOf(m)].clone(),v:new THREE.Vector3(vol.x,vol.y,vol.z),delay:i*BA.rippleGap(plan.legacy.length),side,i}));
  const dist = Math.hypot(shooter.x - player.x, shooter.z - player.z);
  if (shot) pvp.onFire(shooter, shot, !!plan, !!playerPlan?.extra.length); // [pvp]
  if (shooter === player) sfx.broadside(Math.min(8, muzzles.length)); // [Raul] sound upgrades: one boom per gun that fires, CANNONS tier sets the sound
  else sfx.enemyBroadside(muzzles.length, clamp(1 - dist / 220, 0, 1), !!shooter.big);
}

function playerFire(side) {
  if (game.state !== 'playing' || !player.alive || player.cd[side] > 0) return;
  if (shipLocked()) return; // [v314] no broadsides from the canoe / the beach
  if (dock && !dock.canFire(player)) return; // [Emerly] SAFE HARBOR (no reload spent)
  player.cd[side] = player.reload;
  if (game.mode === 'pvp') pvp.onLocalFire(); // [pvp] firing ends spawn protection
  fire(player, side);
  playerView?.shot(side);
  game.shake = Math.max(game.shake, 0.35);
  $('hint').style.opacity = 0;
}

function damage(s, amt, p, src = null) {
  if (!s.alive) return;
  if (dock?.invuln(s)) return; // [Emerly] SAFE HARBOR: moored / parked ships can't be hurt
  if (s === player && ADM.god) { s.hp = s.maxHp; return; } // [admin-menu] GOD MODE: AI boats, the Commodore, cliff guns, players
  s.hp -= amt;
  crewHit(s.mesh, amt / Math.max(1, s.maxHp || 100) * 6); // [v87] the crew stagger (visual only)
  fx.hit(p); sfx.impact({ dmg: amt, maxHp: s.maxHp, kill: s.hp <= 0, onPlayer: s === player, boss: s.type === 'boss' || src?.type === 'boss', armor: s === player ? 0 : (ARMORED[s.type] || 0), v: s === player ? 1 : clamp(1 - Math.hypot(s.x - player.x, s.z - player.z) / 200, 0.15, 1) }); // [Raul] damage sounds: tier from damage dealt (soundProfile.js)
  if (s === player) { s.calm = 0; s.repT = 0; game.shake = Math.max(game.shake, 0.8); popup(p, `-${amt}`, 'dmg'); } // [repair] a hit resets the 20 s wait
  else if (s.ally) { s.calm = 0; s.repT = 0; } // [escorts] no score for hits on your own escorts
  else { s.calm = 0; s.repT = 0; addScore(src?.ally ? 3 : 5); popup(p, `-${amt}`, 'hit'); if (s.hp < s.maxHp * 0.3 && s.state !== 'flee' && !s.noFlee) s.state = 'flee'; }
  if (s.hp <= 0) { s.hp = 0; s.alive = false; s.sinking = 0.001; sfx.sink(!!s.big); fx.ring(new THREE.Vector3(s.x, 0, s.z), 3, 16, 2.2); fx.hit(new THREE.Vector3(s.x, s.y + 3, s.z));
    if (s === player) { if (game.mode === 'pvp') pvp.onLocalSunk(src); else setTimeout(gameOver, 3200); } // [pvp] respawn instead of game over
    else if (game.mode === 'pvp') pvp.onBotSunk(s, src); // [pvp] AI ship: gold pile + kill feed
    else if (s.ally) escorts.onSunk(s); // [escorts] no loot, no crate roll
    else { if (src?.ally) game.escortSunk = (game.escortSunk || 0) + 1; const pts = Math.round((100 * (s.big ? 3 : 1) + 10 * game.wave) * (src?.ally ? ESCORT.killScore : 1)); game.sunk++; addScore(pts); popup(new THREE.Vector3(s.x, 10, s.z), `SUNK! +${pts}`); dropLoot(s); healthDrops.onSink(s, game.mode === 'daily' && game.dropRng ? game.dropRng : Math.random); } // [health drops] ~33% per sink (pity after 5 dry) + bosses; DAILY uses its own seeded drop stream
  }
  updateHud();
}

// ---------- loot ----------
const healthDrops = createHealthDrops({ scene, fx, sfx, popup, updateHud }); // [health drops]
const escorts = createEscorts({ scene, fx, sfx, game, enemies, getPlayer: () => player, moveShip: (...a) => moveShip(...a), floatShip: (...a) => floatShip(...a), fire: (...a) => fire(...a), popup: (...a) => popup(...a),
  loot, getCrates: () => healthDrops.drops, buildOpts: { mainSailMap: sailTex, flagMap: flagTex, shadows: HIGH, quality }, onChange: () => updateHud() }); // [escorts]
function dropLoot(s) { // [daily] chest scatter comes from the wave's loot stream on a DAILY run
  if (game.mode === 'daily' && game.lootRng) rand = game.lootRng;
  try { dropLootAt(s); } finally { rand = Math.random; }
}
function dropLootAt(s) {
  if (s.type === 'runner') return dropChests(s, RUN.goldChests, Math.round(RUN.goldBase + game.wave * RUN.goldPerWave)); // [enemy variety] big gold
  const n = s.big ? 3 : 1;
  for (let i = 0; i < n; i++) {
    const g = makeChest();
    g.scale.setScalar(1.3);
    scene.add(g);
    const l = { mesh: g, x: s.x + rnd(-4, 4), z: s.z + rnd(-4, 4), value: Math.round((s.big ? 60 : 25) + game.wave * 5), life: 45, ph: Math.random() * 6 };
    loot.push(l);
    fx.ring(new THREE.Vector3(l.x, 0, l.z), 1, 7, 1.4);
  }
}
function dropChests(s, n, value) { // [enemy variety]
  for (let i = 0; i < n; i++) {
    const g = makeChest(); g.scale.setScalar(1.5); scene.add(g);
    const l = { mesh: g, x: s.x + rnd(-5, 5), z: s.z + rnd(-5, 5), value, life: 45, ph: Math.random() * 6 };
    loot.push(l); fx.ring(new THREE.Vector3(l.x, 0, l.z), 1, 9, 1.6);
  }
  popup(new THREE.Vector3(s.x, 9, s.z), `+${formatGoldAmount(n * value)} Booty spilled`, 'hit');
}

// [v84] water never inside a hull: the ocean shader caps the sea under each afloat ship just below the plane of that
// ship's water-mask lid (its gunwale), read off the real lid every frame, so pitch, roll, PvP lifted rigs, hull levels
// and ship scale all count. Sinking ships (and ships without a lid) get no cap, so they still go under.
const _hc = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
function hullCap(s, out) {
  const ud = s.mesh.userData;
  if (ud.capLid === undefined) { ud.capLid = null; s.mesh.traverse(o => { if (!ud.capLid && o.userData.waterMask && o.geometry) ud.capLid = o; });
    if (ud.capLid) { const P = ud.capLid.geometry.attributes.position; let mn = Infinity; for (let i = 0; i < P.count; i++) mn = Math.min(mn, P.getY(i));
      // [v114] the cap plane sat 0.3 m under the GUNWALE lid, but enemy / escort / boss decks are ~0.7 m under it: crests reached 0.4 m
      // over their deck ("water inside the hull" in Waves). Cap from the lower of the lid and the waist deck (same body frame), so the
      // shader's -0.3 lands under every deck. Visual only: physics / buoyancy never read this.
      if (Number.isFinite(ud.deckY) && ud.capLid.parent === ud.body) mn = Math.min(mn, ud.deckY - 0.25); // 0.25: low waist spots (hatches) too
      ud.capLid.userData.capY = mn; } }
  const lid = ud.capLid;
  if (!lid || s.sinking > 0 || s.alive === false || !s.mesh.parent || !s.mesh.visible) { out.set(0, 0, 0, 0); return; }
  lid.updateWorldMatrix(true, false);
  const y = lid.userData.capY, [p0, pf, px] = _hc;
  p0.set(0, y, 0).applyMatrix4(lid.matrixWorld); pf.set(0, y, 1).applyMatrix4(lid.matrixWorld); px.set(1, y, 0).applyMatrix4(lid.matrixWorld);
  const fx_ = Math.sin(s.yaw), fz = Math.cos(s.yaw), xx = Math.cos(s.yaw), xz = -Math.sin(s.yaw);
  const dF = (pf.x - p0.x) * fx_ + (pf.z - p0.z) * fz, dX = (px.x - p0.x) * xx + (px.z - p0.z) * xz;
  const sF = Math.abs(dF) > 1e-4 ? (pf.y - p0.y) / dF : 0, sX = Math.abs(dX) > 1e-4 ? (px.y - p0.y) / dX : 0;
  const oF = (p0.x - s.x) * fx_ + (p0.z - s.z) * fz, oX = (p0.x - s.x) * xx + (p0.z - s.z) * xz;
  if (!lid.geometry.boundingBox) lid.geometry.computeBoundingBox();
  const hb = Math.max(ud.beam * 0.5, Math.hypot(px.x - p0.x, px.z - p0.z) * lid.geometry.boundingBox.max.x); // PvP lifted / enlarged rigs too
  out.set(p0.y - sF * oF - sX * oX, sF, sX, hb);
}

// ---------- ship physics ----------
const HULL_LIFT = 0.17; // [v97] × hull depth: lifts every ship's mesh ~0.5 m so it no longer looks half sunk
function floatShip(s, dt) {
  const t = game.t, L = (s.mesh.userData.hitLen || s.mesh.userData.len) * 0.4, B = s.mesh.userData.beam * 0.5; // [v97] sample the waves over the design length (gameplay y unchanged by the longer hulls)
  const fx_ = Math.sin(s.yaw), fz = Math.cos(s.yaw), px = Math.cos(s.yaw), pz = -Math.sin(s.yaw);
  const hC = waveHeight(s.x, s.z, t);
  const hF = waveHeight(s.x + fx_ * L, s.z + fz * L, t), hA = waveHeight(s.x - fx_ * L, s.z - fz * L, t);
  const hP = waveHeight(s.x + px * B, s.z + pz * B, t), hS = waveHeight(s.x - px * B, s.z - pz * B, t);
  // [v348] t1833u: was dt*4 (τ≈0.25 s) — steep 27 m / 15 m crests left small boats + galleons up to ~0.5 m under / over the waterline.
  // dt*8 (τ≈0.125 s) + a crest floor (same idea as the canoe) keeps every hull (starter sloop, upgraded galleon, prestige liftRig) on the swell.
  const k = 1 - Math.exp(-dt * 8);
  const moored = s.anchor && s._safe && !(s.speed > 0.3); // [dock-waterline] moored in SAFE HARBOR: ride the full swell at its highest sample + 0.25 m, half the pitch / roll
  // (v176 halved the swell, so crests rose past the low sloop gunwale; the water moves fully, so the hull has to as well). Sailing unchanged.
  const hM = (hC + hF + hA) / 3, rk = moored ? 0.5 : 1;
  const ty = (moored ? Math.max(hM, hC, (hP + hS) / 2) + 0.25 : hM) - 0.6;
  s.y += (ty - s.y) * k; if (s.y < ty - 0.08) s.y = ty - 0.08; // never lag under a rising crest
  s.pitch += (-Math.atan2(hF - hA, 2 * L) * rk - s.pitch) * k;
  s.roll += (Math.atan2(hP - hS, 2 * B) * 0.8 * rk + (s.turn || 0) * s.speed * 0.012 - s.roll) * k;
  let sinkY = 0, sinkRoll = 0, sinkPitch = 0;
  if (s.sinking > 0) {
    s.sinking += dt;
    sinkY = -s.sinking * s.sinking * 0.5; sinkRoll = Math.min(0.9, s.sinking * 0.25); sinkPitch = Math.min(0.4, s.sinking * 0.08);
    if (Math.random() < 0.6) fx.bubbles(new THREE.Vector3(s.x, s.y, s.z));
  }
  s.mesh.position.set(s.x, s.y + sinkY + HULL_LIFT * (s.mesh.userData.depth || 3), s.z); // [v97] hulls ride higher (more freeboard); visual only, s.y (gameplay) unchanged
  s.mesh.rotation.set(0, s.yaw, 0);
  s.mesh.userData.body.rotation.set(s.pitch + sinkPitch, 0, s.roll + sinkRoll);
  updateShipRudder(s,dt);
}

function moveShip(s, dt, targetSpeed, turnInput) {
  if (s !== player && !s.remote) { const av = islands.avoid(s); if (av !== null) { turnInput = av; targetSpeed *= 0.75; } } // [solid rocks] every AI ship steers around rocks
  const acc = targetSpeed > s.speed ? 2.2 : (s.anchor ? 7 : 3);
  s.speed += clamp(targetSpeed - s.speed, -acc * dt, acc * dt);
  const turnRate = 0.62 * (s.turnMul || 1) * (0.35 + 0.65 * Math.min(s.speed / 6, 1)); // [Raul] ship upgrades: rudder
  s.turn += (turnInput - s.turn) * Math.min(1, dt * 5);
  s.yaw += s.turn * turnRate * dt;
  s.x += Math.sin(s.yaw) * s.speed * dt; s.z += Math.cos(s.yaw) * s.speed * dt;
  if (!(s === player && ADM.noclip)) islands.collide(s, dt); // [admin-menu] NOCLIP glides through rocks / islands // [solid rocks] same solid rocks for the player, every enemy type, bosses, escorts and PvP AI
  // [aaa water] bow spray (the wake itself is the trail ribbon in wake.js): grows with speed, bursts when the bow plunges
  const sN = s.speed / 13;
  if (sN > 0.08 && s.alive !== false) {
    const len = s.mesh.userData.len, n = Math.sin(s.yaw), c = Math.cos(s.yaw), bx = s.x + n * len * 0.5, bz = s.z + c * len * 0.5;
    const sub = waveHeight(bx, bz, game.t) - (s.y + 0.3);
    s.sprayAcc = (s.sprayAcc || 0) + (sN * sN * 22 + Math.max(0, sub) * sN * 30) * fx.q * (s === player ? 1 : 0.5) * dt;
    if (fx.bowDetail && s.sprayAcc >= 1) {
      // Place the spray at the water touching the stem, not at the hull's mean height.
      // A crest on one bow throws the stronger sheet on that side.
      const d = Math.min(1.4, (s.mesh.userData.beam || len * 0.3) * 0.30);
      const on = waveHeight(bx + c * d, bz - n * d, game.t), off = waveHeight(bx - c * d, bz + n * d, game.t);
      const contact = s.y + 0.38 + sub, across = clamp((on - off) * 1.45, -1, 1);
      while (s.sprayAcc >= 1) { s.sprayAcc -= 1; fx.bowSpray(bx, contact, bz, n, c, sN, sub > 0.2, across); }
    } else {
      while (s.sprayAcc >= 1) { s.sprayAcc -= 1; fx.bowSpray(bx, s.y + 0.7, bz, n, c, sN, sub > 0.2); }
    }
  }
}

// ---------- enemy AI ----------
// [boss escorts] mirrored escort AI: formation beside the boss, engage the nearest of you / your escorts at broadside range
// (spread over targets), fall back to the boss below 30% hull. Enemy stats (speed, reload, accuracy, damage) unchanged.
const BOSS_SLOTS = [[-20, 4], [20, 4]];
function updateBossEscort(e, dt) {
  const foes = escorts.list.length ? [player, ...escorts.list] : [player];
  escortStep(e, dt, { k: { moveShip, floatShip, fire, game }, leader: e.leader, player, active: player.alive, foes,
    mates: e.leader.escortList, avoid: escorts.list.length ? [player, ...escorts.list, ...enemies] : [player, ...enemies], slot: BOSS_SLOTS[e.slotN % 2],
    P: { speed: e.maxSpeed * 0.8, catchUp: e.maxSpeed * 1.15, engageDist: 120, leash: 170, retreatAt: 0.3, rejoinAt: 0.55, range: 70 } });
  if (e.hp < e.maxHp * 0.6) { e.smokeT -= dt; if (e.smokeT <= 0) { e.smokeT = 0.12; fx.smoke(new THREE.Vector3(e.x + rnd(-2, 2), e.y + 3, e.z + rnd(-3, 3)), e.hp < e.maxHp * 0.35); } }
}
function updateEnemy(e, dt) {
  if (e.remote) { pvp.updateRemote(e, dt); return; } // [pvp] another client's ship / the host's AI: interpolated
  if (!e.alive) { floatShip(e, dt); return; }
  if (e.escort) { updateBossEscort(e, dt); return; } // [boss escorts] same AI as your hired escorts, mirrored
  updateRepair(e, dt); // [repair] fleeing ships patch up after 20 s untouched
  const T = enemyTarget(e, dt); specialTarget = e.type === 'runner' ? player : T; // [escorts] the runner only ever flees from you
  if (updateSpecialEnemy(e, dt, specialCtx)) { // [enemy variety] rammer / runner AI (boss attacks also run here, then fall through)
    if (e.alive && e.hp < e.maxHp * 0.6) { e.smokeT -= dt; if (e.smokeT <= 0) { e.smokeT = 0.12; fx.smoke(new THREE.Vector3(e.x + rnd(-2, 2), e.y + 3, e.z + rnd(-3, 3)), e.hp < e.maxHp * 0.35); } }
    return;
  }
  const dx = T.x - e.x, dz = T.z - e.z, d = Math.hypot(dx, dz); // [escorts] T = you, or an escort that's clearly closer
  const toP = Math.atan2(dx, dz);
  const PV = game.mode === 'pvp', Y = PV ? T : player; // [pvp] AI ships hunt whoever is nearest, not just you
  const dYou = T === Y ? d : Math.hypot(Y.x - e.x, Y.z - e.z);
  let desired = e.yaw, spd = e.maxSpeed * 0.55;
  const lootH = PV ? (pvp.botLoot?.(e, dt) ?? null) : null; // [ai-loot] pickups run in any state; the heading is only used while roaming
  if (e.state === 'flee') {
    desired = Math.atan2(Y.x - e.x, Y.z - e.z) + Math.PI; spd = e.maxSpeed;
    if (dYou > 260) { e.state = 'roam'; e.hp = Math.min(e.maxHp * 0.45, e.hp + 5); }
  } else if (d < 150 && T.alive) {
    e.state = 'engage';
    // circle at ~38 m presenting a broadside
    const ideal = 38;
    const tangent = toP + (Math.sin(e.yaw - toP) > 0 ? 1 : -1) * Math.PI / 2;
    const corr = clamp((d - ideal) / 30, -1, 1) * 0.9;
    desired = tangent - Math.sign(Math.sin(tangent - toP)) * corr;
    spd = e.maxSpeed * 0.8;
  } else {
    e.state = 'roam';
    const ring = PV && !T.alive && e.islandPatrol && e.patrolC; // [v314] no target (you are moored / ashore): patrol the outer island ring, never (0, 0) off the dock
    if (!e.wp || Math.hypot(e.wp[0] - e.x, e.wp[1] - e.z) < 15 || !!ring !== !!e.wpRing) {
      if (ring) { const [pcx, pcz] = e.patrolC, a = Math.atan2(e.z - pcz, e.x - pcx) + (e.patrolDir || 1) * 0.45, R = e.patrolR || 760; e.wp = [pcx + Math.cos(a) * R, pcz + Math.sin(a) * R]; e.wpRing = true; }
      else { e.wp = [Y.x + rnd(-120, 120), Y.z + rnd(-120, 120)]; e.wpRing = false; } }
    desired = Math.atan2(e.wp[0] - e.x, e.wp[1] - e.z);
    if (lootH != null) desired = lootH; // [ai-loot] roaming harbor AI heads for floating gold near it
    if (dYou < SPOT_RANGE && (!PV || T.alive)) desired = Math.atan2(Y.x - e.x, Y.z - e.z); // spotted you, close in ([spawn ring] was 230 m: covers the whole spawn ring so fresh waves still head straight in)
  }
  if(PV && pvp.where==='harbor'){
    const traffic=a=>{const [heading,scale]=harborTraffic(e,a,spd,[player,...escorts.list,...enemies]);spd*=scale;return heading;};
    desired=pvp.botSteer(e,desired,traffic);
  }else {
  // keep apart from other ships
  for (const o of [player, ...escorts.list, ...enemies]) {
    if (o === e || !o.alive) continue;
    const ox = e.x - o.x, oz = e.z - o.z, od = Math.hypot(ox, oz);
    if (od < 14 && od > 0.01) { const push = (14 - od) * 0.9 * dt; e.x += ox / od * push; e.z += oz / od * push; if (od < 22) desired = Math.atan2(ox, oz) * 0.5 + desired * 0.5; }
  }
  if (game.mode === 'pvp') desired = pvp.botSteer(e, desired); // [pvp] stay inside the arena
  }
  if (dock) desired = dock.aiSteer(e, desired); // [Emerly] AI keeps out of SAFE HARBOR
  const diff = angWrap(desired - e.yaw);
  moveShip(e, dt, spd, clamp(diff * 2, -1, 1));
  floatShip(e, dt);
  // fire when player sits on a broadside
  e.cd -= dt;
  if (e.cd <= 0 && T.alive && d < (e.fireR || 70) && e.state !== 'flee' || (e.cd <= 0 && e.state === 'flee' && d < 40)) {
    const [lx, lz] = toLocal(e, T.x, T.z);
    const ang = Math.abs(Math.atan2(lz, Math.abs(lx)));
    if (ang < 0.5) { fire(e, lx > 0 ? 'port' : 'star', T, e.accuracy); e.cd = e.reload * rnd(0.85, 1.25); }
  }
  // damage smoke
  if (e.hp < e.maxHp * 0.6) { e.smokeT -= dt; if (e.smokeT <= 0) { e.smokeT = 0.12; fx.smoke(new THREE.Vector3(e.x + rnd(-2, 2), e.y + 3, e.z + rnd(-3, 3)), e.hp < e.maxHp * 0.35); } }
}

// ---------- cannonballs ----------
const G = BA.AIM.G;
const _mp = new THREE.Vector3();
// Keep old/unsocketed spawns clear of the hull, and launch every shot outward.
function clearOfOwnHull(b, atBarrel) {
  const o = b.owner, p = b.mesh.position; if (!o || !Number.isFinite(o.x)) return;
  const dir = sideDir(o, b.side || 'port');
  const u = o.mesh?.userData || {}; // userData.beam already includes the ship scale
  const halfBeam = (Number.isFinite(u.beam) ? u.beam : 6) / 2;
  const out = (p.x - o.x) * dir.x + (p.z - o.z) * dir.z, need = halfBeam + 0.9;
  if (!atBarrel && out < need) { p.x += dir.x * (need - out); p.z += dir.z * (need - out); }
  const hs = Math.hypot(b.v.x, b.v.z), vo = b.v.x * dir.x + b.v.z * dir.z;
  if (!Number.isFinite(hs) || hs < 1) { b.v.x = dir.x * 42; b.v.z = dir.z * 42; }
  else if (vo < hs * 0.25) { const sp = Math.max(hs, 30); b.v.x = dir.x * sp; b.v.z = dir.z * sp; }
}
function launchBall(b) {
  let m = b.muzzle; b.muzzle = null;
  const ship = b.owner?.mesh, side = b.side || 'port';
  const mounted = (socket) => {
    if (!socket?.parent || !ship?.parent) return false;
    let root = ship; while (root.parent) root = root.parent;
    if (root !== scene) return false;
    while (socket && socket !== ship) socket = socket.parent;
    return socket === ship;
  };
  // A delayed volley can outlive a skin or hull rebuild. Resolve its index
  // against the current ship, not a socket left in the scene by its old mesh.
  if (!mounted(m) && ship?.userData?.muzzles?.[side]) {
    if(b.playerVisualExtra)m=resolvePlayerVisualMuzzle(b.owner,side,b.playerSocket);
    else {const row = (b.fleetVolley?pillyBroadsidePlan(b.owner,side)?.row:null)||gunList(b.owner, side);
      m = row.length ? row[(b.gi | 0) % row.length] : null;}
  }
  const atBarrel = mounted(m);
  if(b.playerVisualExtra&&!atBarrel)return false; // never emit a cosmetic round from an absent barrel
  if (atBarrel) {
    ship.updateMatrixWorld(true);
    m.getWorldPosition(_mp);
    b.mesh.position.copy(_mp);
  }
  // The fitted socket is already outside its own gunport. The old global
  // beam clearance teleported narrow fore and aft shots past their barrels.
  // Keep it only as a fallback when there is no live barrel.
  clearOfOwnHull(b, atBarrel);
  b.mesh.visible = true; b.spawnAt = b.mesh.position.clone();
  b.tp = null; b.ex = null; b.ft = 0;
  window.PFP_BALL_TAP?.(b);
  if (ship) fx.muzzle(b.spawnAt, sideDir(b.owner, side));
  if(atBarrel){m.userData.kick?.();if(b.crewExact)crewGunLaunch(ship,side,m);}
}
function updateBalls(dt) {
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    if (b.delay > 0) { b.delay -= dt; if (b.delay > 0) { b.mesh.visible = false; continue; } }
    if (b.muzzle) { if(launchBall(b)===false){freeBall(b.mesh);balls.splice(i,1);} continue; } // [v95] appears exactly at the barrel tip this frame, flies from the next
    b.mesh.visible = true;
    const p = b.mesh.position;
    BA.stepShot(p, b.v, dt, G); b.life -= dt;
    fx.shotTrail(b, p, dt, G);
    let done = false;
    const ownAlly = b.owner === player || b.owner.ally;
    if (game.mode === 'pvp') done = pvp.ballStep(b, p); // [pvp] free-for-all hits, shooter decides / victim applies
    else for (const s of [player, ...escorts.list, ...enemies]) {
      if (s === b.owner || !s.alive) continue;
      if (ownAlly === (s === player || !!s.ally)) continue; // [escorts] no friendly fire: enemies don't hurt each other, you + escorts don't either
      const [lx, lz] = toLocal(s, p.x, p.z);
      const u = s.mesh.userData;
      const hl = u.hitLen || u.len; // [v97] long hulls: horizontal hit box = design length
      // [cannon-snake t2437u]: vertical = hull + deck only (BA.hullHitY*); pass through sails / masts / spyglass
      if (Math.abs(lx) < u.beam / 2 + 0.7 && Math.abs(lz) < hl / 2 + 0.6 && BA.inHullBand(s, p.y)) {
        if(b.playerVisualExtra){fx.hit(p.clone());done=true;break;}
        damage(s, b.owner === player ? Math.round(rnd(BALL_DMG[0], BALL_DMG[1]) * (player.gunDmg || 1)) : b.owner.ally ? escorts.ballDmg(b.owner) : Math.max(1, Math.round(rnd(6, 10) * (1 + game.wave * 0.04) * (b.owner.dmgMul || 1) * (1 - (s.armor || 0)))), p.clone(), b.owner); // [escorts] escort balls; armor of whoever got hit // [Raul] ship upgrades: enemy type damage, armor; upgrade buffs: CANNONS gunDmg
        done = true; break;
      }
    }
    const wh = done ? 0 : waveHeight(p.x, p.z, game.t), gnd = !done && dock?.on && p.y < 70 ? dock.world.ground(p.x, p.z) : -1e9; // [v347] the walkable island under the ball
    // [v347] in the harbor the island's coarse 'rock' circles + nav land mask used to eat balls metres above the beach / shallows (they vanished): the real ground decides
    if (!done && islands.hitBall(p, gnd > -1e8)) { fx.hit(p.clone()); done = true; if (game.mode === 'pvp') pvp.shoreImpact?.(b, p); } // [solid rocks] balls stop on rocks
    // [v347] t1821u: a ball reaching the coast (beach, quay, pier, hill) lands ON it: blast + dust + thud (never through the island / under the sand)
    if (!done && gnd > -1e8) { const g = gnd; if (g > wh + 0.05 && p.y <= g) { p.y = g + 0.15; fx.hit(p.clone()); fx.smoke(p.clone(), false); fx.smoke(p.clone().setY(g + 0.8), false);
      sfx.impact?.({ dmg: 12, maxHp: 100, kill: false, onPlayer: false, armor: 0, v: clamp(1 - p.distanceTo(camera.position) / 160, 0.05, 0.7) }); done = true; if (game.mode === 'pvp') pvp.shoreImpact?.(b, p); } }
    if (!done && p.y < wh) { fx.splash(p); ocean.addSplash(p.x, p.z, 2.8, game.t); // [aaa water] lingering foam
      sfx.splash(clamp(1 - p.distanceTo(player.mesh.position) / 150, 0.05, 0.8)); done = true; if (game.mode === 'pvp' && dock?.onFoot) pvp.shoreImpact?.(b, p); } // [v347] a splash at the waterline still catches a pirate wading
    if (done || !(b.life > 0) || !Number.isFinite(p.x + p.y + p.z)) { freeBall(b.mesh); balls.splice(i, 1); } // [v652] + NaN / expired cleanup
  }
}

// ---------- input ----------
const keys = {};
const held = { left: false, right: false };
const shipLocked = () => !!(dock?.onFoot || dock?.deckWalking || dock?.canoeing || dock?.inHull || ADM.frozen); // [admin-menu] + frozen by the owner // [v314]/[v333] canoe / walker / hull own the input
const seaMapOpen = () => typeof document !== 'undefined' && document.documentElement.classList.contains('isle-map-open'); // [sea-map] full map open at sea: no steer / sail / anchor / fire from the keyboard
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  keys[e.code] = true;
  if (game.state === 'playing') {
    const helmOff = shipLocked() || seaMapOpen(); // [v314] in the canoe / ashore: no stray sail / fire / anchor input to the big ship // [sea-map] nor while the full map is open
    if (!helmOff && isKey('sailUp', e.code)) setSail(player.sail + 1);
    if (!helmOff && isKey('sailDown', e.code)) setSail(player.sail - 1);
    if (!helmOff && !anyModalOpen?.() && !document.documentElement.classList.contains('pfp-tedit') && isKey('firePort', e.code)) playerFire('port');
    if (!helmOff && !anyModalOpen?.() && !document.documentElement.classList.contains('pfp-tedit') && isKey('fireStar', e.code)) playerFire('star');
    if (!helmOff && isKey('anchor', e.code)) { toggleAnchor(); e.preventDefault(); }
    if (isKey('camera', e.code)) resetCamera();
  }
  if (e.code === 'Space' && game.state === 'playing') e.preventDefault(); // never scroll / press a focused button
  // [v339] Escape closes the topmost modal (capture installer) — never opens Settings over it; gameplay keys ignored while a modal is open
  if (e.code === 'Escape' && anyModalOpen?.()) { e.preventDefault(); return; }
  if (anyModalOpen?.() && !isKey('pause', e.code)) return;
  if (isKey('pause', e.code) || e.code === 'Escape') togglePause();
  if (isKey('sound', e.code)) toggleSound();
  if (isKey('full', e.code) && !ON_PORTAL) toggleFull(); // portals bring their own fullscreen (CrazyGames forbids custom fullscreen)
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; held.left = held.right = false; });

// Safari can still invoke native double-tap zoom after a prevented pointerdown.
// Cancel only native gesture defaults on these pointerdown-driven gameplay
// controls: never consume the actual pointerdown (every Jump tap still reaches
// walker.jump), never intercept modal/menu clicks or normal page magnification.
const gameTapTargets='#dk-jump,#dk-joy,#dk-crouch,#dk-acts button,#bt-atk,#tps-ads,#tps-sw,#steer-left,#steer-right,#sail-up,#sail-down,#anchor,#fire-port,#fire-star';
function cancelNativeGameTap(e){
  if(e.cancelable&&e.target?.closest?.(gameTapTargets))e.preventDefault();
}
if(isMobile)for(const type of ['touchend','gesturestart','gesturechange','dblclick'])
  document.addEventListener(type,cancelNativeGameTap,{capture:true,passive:false});
function holdButton(el, onDown, onUp) {
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); try { el.setPointerCapture?.(e.pointerId); } catch { /* pointer already gone (iOS can cancel it mid-tap): still register the press */ } el.classList.add('helm-pressed'); onDown(); });
  const up = (e) => { el.classList.remove('helm-pressed'); onUp && onUp(); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
}
holdButton($('steer-left'), () => held.left = true, () => held.left = false);
holdButton($('steer-right'), () => held.right = true, () => held.right = false);
holdButton($('sail-up'), () => setSail(player.sail + 1));
holdButton($('sail-down'), () => setSail(player.sail - 1));
holdButton($('anchor'), toggleAnchor);
holdButton($('fire-port'), () => playerFire('port'));
holdButton($('fire-star'), () => playerFire('star'));

function setSail(n) { if (shipLocked()) return; player.sail = clamp(n, 0, 3); if (player.sail > 0) player.anchor = false; updateHud(); }
function toggleAnchor() { if (shipLocked()) return; player.anchor = !player.anchor; if (player.anchor) player.sail = 0; else if (player.sail === 0) player.sail = 1; updateHud(); }
function resetCamera() {
  playerView?.reset();
  const portrait = camera.aspect < 1, k = camScale(player.mesh.userData), dist = (portrait ? 46 : 34) * k, up = (portrait ? 24 : 16) * k; // [Raul] upgrade visuals: framing scales with hull
  const back = new THREE.Vector3(-Math.sin(player.yaw) * dist, up, -Math.cos(player.yaw) * dist);
  camera.position.copy(player.mesh.position).add(back);
}
function toggleSound() { initAudio(); setMuted(!muted); } // [Raul] sound upgrades: button state follows onAudioState below
function toggleFull() { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); else document.exitFullscreen?.(); }
// [Raul] sound upgrades: clear sound button state + volume sliders in the pause menu
function paintSoundButton(off) {
  const quick = $('pause-sound');
  if (!quick) return;
  const label = off ? '🔇 ' + tr('MUTED') : '🔊 ' + tr('SOUND ON');
  if (quick.textContent !== label) quick.textContent = label;
  quick.setAttribute('aria-pressed', String(off));
}
onLanguageChange(() => paintSoundButton(muted));
function paintTitleSound(off) {
  const t = $('btn-sound-title');
  if (!t) return;
  // Keep the same SVG and tap target through audio unlock and rebinds.
  t.classList.toggle('off', off);
  t.setAttribute('aria-pressed', String(off));
  t.setAttribute('aria-label', off ? 'Unmute sound' : 'Mute sound');
  const code = binds('sound').find(Boolean);
  const hint = code ? ', ' + keyName(code) : '';
  t.title = off ? `Sound OFF (tap to turn on${hint})` : `Sound ON (tap to mute${hint})`;
}
onBindsChange(() => paintTitleSound(muted));
onAudioState((a) => {
  paintSoundButton(a.muted);
  const b = $('btn-sound'); { const ic = a.muted ? '🔇' : '🔊'; if (b.textContent !== ic) b.textContent = ic; }
  b.classList.toggle('off', a.muted); b.classList.toggle('locked', !a.muted && !a.running);
  b.title = a.muted ? `Sound OFF (tap to turn on, ${keyName(binds('sound')[0])})` : a.running ? `Sound ON (tap to mute, ${keyName(binds('sound')[0])})` : 'Tap anywhere to enable sound';
  b.setAttribute('aria-pressed', a.muted ? 'true' : 'false');
  b.setAttribute('aria-label', a.muted ? 'Unmute game sound' : 'Mute game sound');
  paintTitleSound(a.muted);
  for (const k of ['master', 'sfx', 'music']) { const el = $('vol-' + k); if (!el) continue; if (document.activeElement !== el) el.value = Math.round(a[k] * 100);
    const out = $('vol-' + k + '-value'); if (out) out.value = el.value + '%'; }
});
for (const k of ['master', 'sfx', 'music']) { const el = $('vol-' + k); if (el) el.addEventListener('input', () => { const v = el.value / 100; initAudio(); if (muted && v > 0) setMuted(false); setLevel(k, v); }); } // read the value before initAudio(): its state notify re-syncs unfocused sliders (iOS doesn't focus range inputs on touch)
devHook('PFP_AUDIO', { sfx, setLoadout });
$('btn-sound').onclick = toggleSound; $('btn-sound-title').onclick = toggleSound; $('btn-cam').onclick = resetCamera; $('btn-full').onclick = toggleFull;
$('pause-sound').onclick = () => $('btn-sound').click();
$('pause-camera').onclick = () => { $('btn-cam').click(); if (!$('pause').classList.contains('hidden')) togglePause(); };
$('pause-fullscreen').onclick = () => $('btn-full').click();
$('btn-pause').onclick = togglePause; $('btn-resume').onclick = togglePause;
let settingsFocus = null;
function setSettingsOpen(open) {
  const pane = $('pause'); if (!pane || open === !pane.classList.contains('hidden')) return;
  if (open) settingsFocus = document.activeElement;
  pane.classList.toggle('hidden', !open);
  if (open) $('pause-h')?.focus({ preventScroll: true });
  else { settingsFocus?.focus?.({ preventScroll: true }); settingsFocus = null; }
}
initControlsUi();
// [v76] ⚙ settings: low-key save status + CONNECT WALLET (the same signed flows as the save-progress pop-ups:
// Battle Royale = the 🏴 menu's wallet button (merges device progress), Waves / home = the Waves save-progress button)
function setSaveUi() {
  const row = $('set-save'); if (!row) return; if (ON_PORTAL) { row.remove(); return; }
  const br = game.mode === 'pvp' && !!pvp;
  let w = '';
  if (br) w = window.PFP_PVP_SAVE?.walletSession?.()?.wallet || '';
  else { try { const s = JSON.parse(localStorage.getItem('pfp_session_v1') || 'null'); if (s?.token && Date.parse(s.expires_at) > Date.now()) w = s.wallet || ''; } catch {} }
  $('set-save-t').textContent = w ? `Progress saved to wallet ${shortWallet(w)}` : 'Progress saved on this device';
  $('set-save-btn').dataset.connected = String(!!w);
  $('set-save-btn').textContent = w ? 'DISCONNECT' : 'CONNECT WALLET';
  const src = br ? $('pvp-wallet-state') : $('wallet-note'); $('set-save-msg').textContent = src && setSaveUi.watch ? src.textContent : '';
}
{ const b = $('set-save-btn'); if (b) b.onclick = () => {
  const br = game.mode === 'pvp' && !!pvp, connected = b.dataset.connected === 'true';
  if (br) { pvp.renderMenu?.(); $('pvp-wallet')?.click(); } else (connected ? $('wc-out') : $('btn-wallet'))?.click();
  setSaveUi.watch = true; clearInterval(setSaveUi.t); let n = 0; setSaveUi.t = setInterval(() => { setSaveUi(); if (++n > 240) { clearInterval(setSaveUi.t); setSaveUi.watch = false; } }, 500);
}; }
// [v71] ⚙ settings holds the Battle Royale entries (BANKSY): 🏴 menu (skins / scoreboard / name / save) + ⚓ return to harbor
const _bsp = $('btn-set-pvpmenu'); if (_bsp) _bsp.onclick = () => { togglePause(); if (!$('pause').classList.contains('hidden')) $('pause').classList.add('hidden'); pvp?.toggleMenu(true); };
const _bsh = $('btn-set-harbor'); if (_bsh) _bsh.onclick = () => { if (_bsh.disabled) return; togglePause(); $('pause').classList.add('hidden'); $('pvp-menu-return')?.click(); };
installModalKeyIsolation(); installMouseBinds({ canvas, inGame: () => game.state === 'playing' || !!pvp?.spectating });
const pad = initGamepad({ suspended:()=>playerView?.immersive, toggleView:()=>playerView?.cycleView(), leaveHelm:()=>playerView?.padLeaveHelm(), viewLook:(x,y)=>playerView?.look(x,y), game: () => game, controls, camera, binds, spectating: () => !!pvp?.spectating, onActivity: () => worldAfk.touch() }); // [Emerly gamepad] js/gamepad.js
{ const b = $('btn-ctl-title'); if (b) b.onclick = () => openControls(null, b); }
{ const b = $('btn-ctl-pause'); if (b) b.onclick = () => openControls(null, b); }
$('btn-quit').onclick = () => { $('pause').classList.add('hidden'); if (WAVES_HOME && game.mode !== 'pvp') { wavesBank(); return returnToHarbor(); } toTitle(); }; // [v330] t1753u: quitting Storm Hunt banks 10% of the score so far and sails home

function togglePause() { // [v71] ⚙ settings: Waves pauses underneath; Battle Royale + spectate keep the shared sea running (just a menu)
  if (game.mode === 'pvp' && game.state === 'playing' && $('pvp-menu') && !$('pvp-menu').classList.contains('hidden')) { pvp.toggleMenu(false); return; } // [pvp] Esc closes the PvP menu first
  const pv = game.mode === 'pvp' || !!pvp?.spectating;
  if ($('pause-sub')) $('pause-sub').textContent = pv ? 'the battle keeps going' : 'game paused';
  setSaveUi();
  { const hb = $('btn-set-harbor'); if (hb) { const ok = pvp?.where === 'arena' && !pvp?.me?.dead; hb.disabled = !ok; hb.title = ok ? '' : 'You are already in the harbor'; } }
  if (pvp?.spectating && game.state !== 'playing' && game.state !== 'paused') { setSettingsOpen($('pause').classList.contains('hidden')); return; }
  if (game.state === 'playing') { game.state = 'paused'; setSettingsOpen(true); { const q = $('btn-quit'); if (q) q.textContent = WAVES_HOME && game.mode !== 'pvp' ? '⚓ RETURN TO HARBOR' : 'MAIN MENU'; } } // [v330] t1753u
  else if (game.state === 'paused') { game.state = 'playing'; setSettingsOpen(false); }
}

// ---------- HUD ----------
// [repair] player: 20 s without taking damage -> +5% max HP every 4 s, up to full (green pulse on the captain-card bar)
const PLAYER_REPAIR = { wait: 20, every: 4, pct: 0.05 };
function updatePlayerRepair(dt) {
  player.calm = (player.calm || 0) + dt;
  const on = player.calm >= (player.regenWait ?? PLAYER_REPAIR.wait) && // [Raul] upgrade buffs: HULL PLANKS shorten the wait
    player.hp < player.maxHp;
  player._repOn = on; syncHpBar(); // [t1724u] on foot the bar shows your pirate, never this ship tick
  if (!on) { player.repT = 0; return; }
  player.repT = (player.repT || 0) + dt;
  if (player.repT < PLAYER_REPAIR.every) return;
  player.repT -= PLAYER_REPAIR.every;
  player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * (player.regenPct ?? PLAYER_REPAIR.pct))); updateHud();
}
// [t1724u] BANKSY "For PvP use same health bar": ONE HP bar (the captain card #player-hp). On foot (ashore / in a cottage) it shows
// your pirate's on-foot PvP HP + the green .repairing pulse from js/onfoot/battle.js; the moment you board it is your ship again.
function footHp() { const d = dock; if (!d?.on || !d.onFoot) return null; const f = d.battle?.hpState?.(); return f && f.maxHp > 0 ? f : null; }
function syncHpBar() {
  const bar = $('player-hp'); if (!bar) return; const f = footHp();
  const pct = f ? f.hp / f.maxHp : player.hp / Math.max(1, player.maxHp), w = `${Math.max(0, Math.min(100, pct * 100))}%`;
  if (bar.style.width !== w) bar.style.width = w;
  const repairing = f ? !!f.repairing : !!player._repOn;
  bar.parentElement.classList.toggle('repairing', repairing);
  voyageHud.health(f ? f.hp : player.hp, f ? f.maxHp : player.maxHp, !!f, repairing);
  document.documentElement.classList.toggle('pfp-foothp', !!f);
}
function updateHud() {
  $('score').textContent = game.score; $('wave').textContent = game.wave; setGoldText($('gold'), heldGold(game.gold)); $('sunk').textContent = game.sunk;
  syncHpBar(); // [t1724u] ship HP at sea, your pirate's HP on foot
  updateFireButtons();
  const alive = enemies.filter(e => e.alive).length;
  $('enemies-left').textContent = alive ? (language() === 'en' ? `${alive} rug ship${alive > 1 ? 's' : ''} left` : `${tr('Enemies left')} · ${alive}`) : '';
  if (game.mode === 'pvp') pvp?.hud(); // [pvp] KILLS / DEATHS / GOLD / K/D
}
function addScore(n) { game.score += n; }
let bannerTimer = 0;
function banner(text, sub = '') {
  const routine=routineActionNotice(text);
  if(routine&&!sub)return;
  const b = mountGameNotice($('banner'));
  b.innerHTML = routine ? escHtml(sub) : `${escHtml(tr(text))}${sub ? `<div class="game-notice-sub">${escHtml(sub)}</div>` : ''}`; // [security H5] banners can carry pirate names: always plain text
  b.classList.remove('hidden');
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.add('hidden'), 2600);
}
const _v = new THREE.Vector3();
function screenPos(p) { _v.copy(p).project(camera); return { x: (_v.x * 0.5 + 0.5) * innerWidth, y: (-_v.y * 0.5 + 0.5) * innerHeight, vis: _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1 }; }
function popup(p, text, cls = '') {
  const s = screenPos(p); if (!s.vis) return;
  const el = document.createElement('div'); el.className = `popup ${cls}`; el.textContent = text;
  el.style.left = `${s.x}px`; el.style.top = `${s.y}px`; $('popups').appendChild(el); setTimeout(() => el.remove(), 1400);
}
const _barPos = new THREE.Vector3();
function updateBars() {
  for (const e of enemies) {
    const show = e.alive && game.state !== 'title';
    if (!show) { if (e._barVis !== false) { e.bar.style.display = 'none'; e._barVis = false; } continue; }
    const d = Math.hypot(e.x - player.x, e.z - player.z);
    if (d > 260) { if (e._barVis !== false) { e.bar.style.display = 'none'; e._barVis = false; } continue; }
    const s = screenPos(_barPos.set(e.x, e.y + (e.mesh.userData.hitLen || e.mesh.userData.len) * 1.05, e.z));
    if (!s.vis) { if (e._barVis !== false) { e.bar.style.display = 'none'; e._barVis = false; } continue; }
    if (e._barVis !== true) { e.bar.style.display = 'block'; e._barVis = true; }
    const lx = Math.round(s.x * 2) * 0.5, ly = Math.round(s.y * 2) * 0.5;
    if (e._barX !== lx) { e._barX = lx; e.bar.style.left = `${lx}px`; }
    if (e._barY !== ly) { e._barY = ly; e.bar.style.top = `${ly}px`; }
    const op = Math.round(clamp(1.4 - d / 220, 0.35, 1) * 50) / 50;
    if (e._barOp !== op) { e._barOp = op; e.bar.style.opacity = op; }
    const wp = Math.round((e.hp / e.maxHp) * 200) * 0.5;
    if (e._barW !== wp) { e._barW = wp; e.fill.style.width = `${wp}%`; }
    e.bar.classList.toggle('flee', e.state === 'flee');
    if (e.repTick > 0) e.repTick -= 1 / 60;
    e.bar.classList.toggle('repairing', !!e.repairing); e.bar.classList.toggle('repair-tick', e.repTick > 0); // [repair] green pulse on the bar only
  }
}
function updateEscortBars() { // [escorts] green bars over your escorts
  for (const e of escorts.list) {
    const s = e.alive && game.state !== 'title' ? screenPos(_barPos.set(e.x, e.y + (e.mesh.userData.hitLen || e.mesh.userData.len) * 1.05, e.z)) : null;
    if (!s || !s.vis) { if (e._barVis !== false) { e.bar.style.display = 'none'; e._barVis = false; } continue; }
    if (e._barVis !== true) { e.bar.style.display = 'block'; e._barVis = true; }
    const lx = Math.round(s.x * 2) * 0.5, ly = Math.round(s.y * 2) * 0.5;
    if (e._barX !== lx) { e._barX = lx; e.bar.style.left = `${lx}px`; }
    if (e._barY !== ly) { e._barY = ly; e.bar.style.top = `${ly}px`; }
    const wp = Math.round((e.hp / e.maxHp) * 200) * 0.5;
    if (e._barW !== wp) { e._barW = wp; e.fill.style.width = `${wp}%`; }
    e.bar.classList.toggle('low', e.state === 'retreat');
  }
}
const radar = $('radar'), rctx = radar.getContext('2d');
const fullHarborChart = $('btn-full-harbor-chart');
fullHarborChart?.addEventListener('click',()=>dock?.openIsleMap());
let _radarAt = 0;
const RADAR_MS = (isMobile || compact) ? 66 : 50; // [opt] 15-20 Hz minimap canvas redraws instead of 60 Hz
function drawRadar() {
  const now = performance.now(); if (now - _radarAt < RADAR_MS) return; _radarAt = now;
  const hideMinimap=!!dock?.on&&game.worldMinimapHidden===true;
  if(radar.hidden!==hideMinimap)radar.hidden=hideMinimap;
  if(fullHarborChart&&fullHarborChart.hidden!==!hideMinimap)fullHarborChart.hidden=!hideMinimap;
  const W = radar.width, R = W / 2, range = 260;
  if (dock?.on) { // [v106] in the harbor (at sea + on foot): the whole-island map (js/islandMap.js), north up
    const peers = [], ai = [];
    // [v340] split by net kind (NOT radarColor): non-squad players are black, not AI red
    for (const e of enemies) if (e.alive) (e.net?.kind === 'player' ? peers : ai).push({ x: e.x, z: e.z, boss: !!e.harborBoss, squad: !!e._hbSquad, name: e.peerName, id: e.net?.id }); // [v678] + name for the minimap nametag
    if (dock.drawMinimap(rctx, W, { ship: { x: player.x, z: player.z, yaw: player.yaw }, peers, ai, loot }, hideMinimap)) return;
  }
  rctx.clearRect(0, 0, W, W);
  rctx.strokeStyle = 'rgba(255,205,119,0.25)'; rctx.lineWidth = 1;
  [0.33, 0.66].forEach(f => { rctx.beginPath(); rctx.arc(R, R, R * f, 0, 7); rctx.stroke(); });
  // [t1726u] no Safe Zone overlay / pill on the ship radar
  const dot = (x, z, color, r) => {
    const [lx, lz] = toLocal(player, x, z);
    let px = -lx / range * R, py = -lz / range * R; // heading up, port on the left
    const m = Math.hypot(px, py); if (m > R - 5) { px *= (R - 5) / m; py *= (R - 5) / m; }
    rctx.fillStyle = color; rctx.beginPath(); rctx.arc(R + px, R + py, r, 0, 7); rctx.fill();
  };
  loot.forEach(l => dot(l.x, l.z, '#ffcd77', 3));
  healthDrops.radar(dot); // [health drops] green dots
  enemies.forEach(e => { if (!e.alive) return; // [v98] Arena squads: blue teammates · [v94] harbor boss · [v340] Harbor other players BLACK, squadmates GREEN
    if (e.harborBoss) { dot(e.x, e.z, '#ffcd00', 7.5); dot(e.x, e.z, '#fa0d0d', 5); return; }
    const r = e.big ? 5 : 3.8;
    if (e._hbSquad || e.radarColor === '#2fd866') { dot(e.x, e.z, '#f5efe0', r + 1.3); dot(e.x, e.z, '#2fd866', r); return; }
    if (e._hbOther || e.radarColor === '#0d0d10') { dot(e.x, e.z, '#f5efe0', r + 1.4); dot(e.x, e.z, '#0d0d10', e.big ? 5 : 3.8); return; }
    dot(e.x, e.z, e.radarColor || (e.state === 'flee' ? '#ff9b9b' : '#fa0d0d'), e.big ? 5 : 3.5);
  });
  escorts.list.forEach(e => e.alive && (dot(e.x, e.z, '#ffffff', 4), dot(e.x, e.z, '#4ee37a', 2.8))); // [escorts] green dot, white ring
  // [v678] BANKSY t3055u: nametags on other real players' dots on the at-sea radar (harbor sailing + arena). Same look as the island minimap:
  // bold cream (squad = light green) with a dark outline + soft dark pill, trimmed, kept inside the ring, moved above / beside the dot if it would overlap.
  {
    const tags = [];
    enemies.forEach(e => { if (!e.alive || e.net?.kind !== 'player' || !e.peerName) return;
      const [lx, lz] = toLocal(player, e.x, e.z); let px = -lx / range * R, py = -lz / range * R; const m = Math.hypot(px, py); if (m > R - 5) { px *= (R - 5) / m; py *= (R - 5) / m; }
      let t = String(e.peerName).replace(/[<>&"'`\\]/g, '').trim(); if (!t) return; if (t.length > 11) t = t.slice(0, 10).trimEnd() + '…';
      tags.push({ a: R + px, b: R + py, t, sq: !!(e._hbSquad || e.radarColor === '#2fd866'), r: (e.big ? 5 : 3.8) + 1.4 }); });
    if (tags.length) { const fs = 12; rctx.save(); rctx.beginPath(); rctx.arc(R, R, R - 1, 0, 7); rctx.clip();
      rctx.font = `bold ${fs}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; rctx.textAlign = 'center'; rctx.textBaseline = 'middle'; rctx.lineJoin = 'round';
      const placed = [], px2 = 3, bh = fs + 3;
      const inside = (q) => { for (const X of [q.x0, q.x1]) for (const Y of [q.y0, q.y1]) if (Math.hypot(X - R, Y - R) > R - 2) return false; return true; };
      const hits = (q) => placed.some(o => q.x0 < o.x1 && q.x1 > o.x0 && q.y0 < o.y1 && q.y1 > o.y0);
      for (const g of tags) { const bw = rctx.measureText(g.t).width + px2 * 2, half = bw / 2; let box = null;
        const spots = [[g.a, g.b + g.r + 2 + bh / 2], [g.a, g.b - g.r - 2 - bh / 2], [g.a + g.r + 2 + half, g.b], [g.a - g.r - 2 - half, g.b]];
        for (const [sx, cy] of spots) { const cx = Math.max(2 + half, Math.min(2 * R - 2 - half, sx));
          const q = { x0: cx - half, x1: cx + half, y0: cy - bh / 2, y1: cy + bh / 2, cx, cy }; if (inside(q) && !hits(q)) { box = q; break; } }
        if (!box) continue; placed.push(box);
        rctx.fillStyle = 'rgba(4, 10, 14, 0.62)'; rctx.beginPath(); if (rctx.roundRect) rctx.roundRect(box.x0, box.y0, bw, bh, bh / 2); else rctx.rect(box.x0, box.y0, bw, bh); rctx.fill();
        rctx.lineWidth = 3.6; rctx.strokeStyle = '#05080a'; rctx.strokeText(g.t, box.cx, box.cy + 0.5);
        rctx.fillStyle = g.sq ? '#9dffbe' : '#fff4d6'; rctx.fillText(g.t, box.cx, box.cy + 0.5); }
      rctx.restore(); }
  }
  rctx.fillStyle = '#fff'; rctx.beginPath(); rctx.moveTo(R, R - 7); rctx.lineTo(R - 5, R + 5); rctx.lineTo(R + 5, R + 5); rctx.fill();
}
function updateFireButtons() {
  voyageHud.helm(player, !player.alive || shipLocked() || !!dock?.gunsLocked?.(player));
}

// ---------- title / wallet ----------
// [set sail first] SET SAIL needs nothing. Name + wallet are asked on the game over screen (prefilled from last time).
const walletInput = $('wallet-input'), nameInput = $('go-name');
walletInput.value = game.wallet; nameInput.value = game.name;
function validateWallet() {
  const v = walletInput.value.trim(), ok = isValidSolanaAddress(v);
  walletInput.classList.toggle('good', ok); walletInput.classList.toggle('bad', !!v && !ok);
  $('wallet-msg').textContent = !v ? (WALLET_VERIFY_ENABLED ? 'Add it to save this run to the leaderboard. Never asks for keys; verifying is an optional view-only signature.' : 'Add it to save this run to the leaderboard. Never asks for keys or signatures.') : ok ? `Ahoy ${shortWallet(v)}! Ready to save.` : 'That doesn’t look like a Solana address (base58, 32–44 characters).';
  if (!game.saved) $('btn-save').disabled = !ok;
  return ok;
}
walletInput.addEventListener('input', validateWallet);
walletInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (validateWallet()) { walletInput.blur(); saveScore(); } } });
nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); walletInput.focus(); } });
// phones: keep the focused field above the on-screen keyboard (the overlay follows visualViewport, so it can scroll)
for (const inp of [nameInput, walletInput]) inp.addEventListener('focus', () => { for (const ms of [120, 350, 700]) setTimeout(() => { if (document.activeElement === inp) inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, ms); });
nameInput.addEventListener('change', () => saveName(nameInput.value)); // keep what they typed even if they skip saving
walletInput.addEventListener('change', () => { if (isValidSolanaAddress(walletInput.value.trim())) saveWallet(walletInput.value); });
validateWallet();
// [wallet verify] built but disabled. With the flag on: CONNECT PHANTOM (connect + signMessage only, view-only),
// fills the wallet field, and score saves carry the signature to the verify-score Edge Function.
let walletVerify = null;
if (WALLET_VERIFY_ENABLED) import('./walletVerify.js').then(m => {
  walletVerify = m;
  m.initWalletVerify({
    button: $('btn-rewards'), walletInput,
    onWallet: (addr) => { walletInput.value = addr; walletInput.dispatchEvent(new Event('input')); },
    setMsg: (t) => { $('wallet-msg').textContent = t; },
  });
}).catch(e => console.warn('[wallet verify] unavailable', e));
// [wallet save] read-only wallet sign-in: skins + best run saved on the server for that wallet (js/pirateAccount.js)
let pirate = null;
const runStats = () => (game.runId && game.state !== 'title') ? { id: game.runId, score: game.score, wave: game.wave, sunk: game.sunk, duration_s: Math.round((performance.now() - game.startTime) / 1000), gold_base: game.gold + (game.goldSpent || 0), gold_total: game.gold + (game.goldSpent || 0), over: game.state === 'over' } : null;
if (WALLET_SAVE_ENABLED) import('./pirateAccount.js').then(m => {
  pirate = m;
  return m.initAccount({ button: $('btn-wallet'), chip: $('wallet-chip'), addr: $('wc-addr'), out: $('wc-out'), note: $('wallet-note') }, {
    getRun: runStats,
    getName: () => (game.state === 'over' ? nameInput.value.trim().slice(0, 20) : '') || game.name || getSavedName(),
    onChange: () => { if (m.account.wallet && m.account.connected) { game.wallet = m.account.wallet; if (game.state !== 'over') walletInput.value = m.account.wallet; } },
    onSkins: () => { if (game.state === 'title') { scene.remove(player.mesh); disposeShip(player.mesh); player = makePlayer(); player.sail = 1; } },
  });
}).catch(e => { console.warn('[wallet save] unavailable', e); $('btn-wallet').classList.add('hidden'); $('wallet-note').textContent = ''; });
else { $('btn-wallet').classList.add('hidden'); $('wallet-note').textContent = ''; }
// [waves entry] WAVES opens the same entry pop-up as BATTLE ROYALE (name, optional airdrop wallet, save progress). Same saved name +
// wallet as before; the run, score submission, gold and skins are unchanged. Portal builds: straight to sea (crypto-free).
if (ON_PORTAL) document.querySelectorAll('#waves-entry .we-crypto').forEach(el => el.remove()); // crypto-free builds: name + skins only, no wallet UI
const we = $('waves-entry'), weName = $('we-name'), weAddr = $('we-addr');
function weCheck() {
  if (!weAddr) return false;
  const v = weAddr.value.trim(), ok = isValidSolanaAddress(v);
  weAddr.classList.toggle('good', ok); weAddr.classList.toggle('bad', !!v && !ok);
  $('we-addr-msg').textContent = !v ? '' : ok ? `Address label: ${shortWallet(v)}` : 'Enter a valid Solana public address (32–44 characters).';
  return ok;
}
function renderWavesSkins() { // same cards as the BATTLE ROYALE picker; locked ones show their unlock wave
  const grid = $('we-skins'); if (!grid) return; grid.innerHTML = '';
  const cur = equippedSkin().id;
  for (const { skin, wave } of [{ skin: getSkin('classic'), wave: 0 }, ...wavesUnlocks()]) {
    const ok = ownsSkin(skin.id), c = document.createElement('button'); c.type = 'button'; c.className = `pvp-skin${ok ? '' : ' locked'}${skin.id === cur ? ' on' : ''}`; c.dataset.skin = skin.id;
    c.appendChild(skinSwatch(skin, 96, 48));
    const lab = document.createElement('span'); lab.innerHTML = `<b>${skin.name}</b>${ok ? (skin.id === cur ? 'SELECTED' : 'TAP TO USE') : `reach wave ${wave}`}`; c.appendChild(lab);
    c.disabled = !ok; c.onclick = () => { equipSkin(skin.id); try { rebuildPlayerShip(game.state === 'paused' || game.state === 'playing' ? getRunLevels() : {}); /* [v83] keep this run's upgrades */ } catch (e) { console.warn(e); } sfx.equip?.(); renderWavesSkins(); };
    grid.appendChild(c);
  }
  previewCards(grid, [getSkin('classic'), ...wavesUnlocks().map(u => u.skin)].map(sk => ({ id: sk.id, skin: sk })), {}); // [v75] real renders
}
// [t1716u] Waves cannot change skins mid-run — wear Harbor choice. Keep #waves-skins permanently hidden.
function openWavesSkins() { $('waves-skins')?.classList.add('hidden'); }
function closeWavesSkins() { $('waves-skins')?.classList.add('hidden'); if (game.state === 'paused') $('pause')?.classList.remove('hidden'); }
{ const b = $('btn-set-wskins'); if (b) { b.setAttribute('hidden', ''); b.classList.add('hidden'); b.onclick = (e) => { e.stopPropagation(); openWavesSkins(); }; }
  for (const id of ['ws-close', 'ws-done']) { const x = $(id); if (x) x.onclick = (e) => { e.stopPropagation(); closeWavesSkins(); }; }
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && !$('waves-skins')?.classList.contains('hidden')) { e.stopImmediatePropagation(); e.preventDefault(); closeWavesSkins(); } }, true); }
// [v330] BANKSY t1752u "choosing storm hunt doesn't start the storm hunt mini game anymore": #waves-entry lived inside #title, which is
// display:none in-game, so the harbor card's START STORM HUNT and the island board's ▶ START STORM HUNT opened an invisible card.
// The card is a top-level overlay now, and from INSIDE the game (Harbor / Island) a pirate who already has a name sails straight
// into Storm Hunt: step aboard if on foot, then startGame() (pvp.leave() drops the harbor / island world). &wavesdirect=0 = always the card.
function openWavesEntry() {
  if (!we) return startGame();
  const inGame = game.mode === 'pvp' && game.state !== 'title', nm = getSavedName() || (pvp && pvp.name) || '';
  if (inGame && nm && !/[?&]wavesdirect=0(&|$)/.test(location.search)) {
    if (!getSavedName()) { try { saveName(String(nm).slice(0, 20)); } catch {} }
    try { if (dock?.onFoot) dock.goAboard?.(true); } catch (e) { console.warn('[waves] go aboard', e); }
    try { pvp?.toggleMenu?.(false); } catch {}
    for (const id of ['pvp-entry', 'waves-entry']) $(id)?.classList.add('hidden');
    startGame(); return;
  }
  weName.value = getSavedName(); if (weAddr) { weAddr.value = (pirate?.account.connected && pirate.account.wallet) || getSavedWallet(); weCheck(); }
  we.classList.remove('hidden'); setTimeout(() => (weName.value ? $('we-go') : weName).focus(), 50);
}
async function wavesGo() {
  const n = weName.value.trim().slice(0, 20), go = $('we-go'), msg = $('we-name-msg'); if (go?.disabled) return;
  if (n && n.toLowerCase() !== getSavedName().toLowerCase() && window.PFP_PVP_SAVE?.checkName) { // [v76] one name = one pirate
    if (go) go.disabled = true; const a0 = weAddr ? weAddr.value.trim() : '';
    const free = await window.PFP_PVP_SAVE.checkName(n, { mode: 'waves', wallet: isValidSolanaAddress(a0) ? a0 : '' }); if (go) go.disabled = false;
    if (free === false) { window.PFP_ACCT_UI?.nameTaken(msg, n); msg?.classList.remove('hidden'); weName.focus(); return; } } // [v106] + LOG IN
  msg?.classList.add('hidden');
  if (n) { saveName(n); syncName(n); }
  const a = weAddr ? weAddr.value.trim() : ''; if (isValidSolanaAddress(a)) saveWallet(a); // optional: anything else is ignored, never blocks
  we.classList.add('hidden'); startGame();
}
if (we) {
  weName.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    if (!weAddr) { wavesGo(); return; }
    // Public builds retain the optional address field but may hide its whole row.
    if (weAddr.getClientRects().length) weAddr.focus();
    else $('we-go')?.focus();
  });
  if (weAddr) {
    weAddr.addEventListener('input', weCheck);
    weAddr.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (!weAddr.value.trim() || weCheck()) wavesGo(); } });
  }
  $('we-go').onclick = wavesGo; $('we-close').onclick = () => we.classList.add('hidden');
  we.addEventListener('click', (e) => { if (e.target === we) we.classList.add('hidden'); });
}
$('btn-start').onclick = () => openWavesEntry();
window.PFP_OPEN_WAVES = () => openWavesEntry(); // [v103] the harbor card's WAVES tab + the island WAVES board open the same Waves entry
{ // [v98] home SPECTATE: SOLO / SQUADS / [v99] HARBOR switch (what to watch), remembered on this device
  const sw = $('spec-mode-sw');
  if (sw && !PVP_ENABLED) sw.remove();
  else if (sw) { const get = () => { try { const m = localStorage.getItem('pfp_spec_mode'); return m === 'squads' || m === 'harbor' ? m : 'solo'; } catch { return 'solo'; } }; // [v99] + HARBOR (the busiest shared harbor copy)
    const paint = () => sw.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.m === get()); b.setAttribute('aria-pressed', b.dataset.m === get()); });
    sw.addEventListener('click', (e) => { const b = e.target.closest('button[data-m]'); if (!b) return; e.stopPropagation(); try { localStorage.setItem('pfp_spec_mode', b.dataset.m); } catch {} paint(); window.PFP_HOME_LIVE?.(); });
    paint(); } }
if (PVP_ENABLED) { // [v103] BANKSY: the home screen just ENTERS THE GAME (the harbor + island). Waves = the WAVES board on the island,
  // Battle Royale = the harbor card (JOIN BATTLE / SPECTATE, SOLO / SQUADS) + the ARENA board. The portal builds keep WAVES (no PvP there).
  const bp = $('btn-pvp'); bp.textContent = 'ENTER GAME'; bp.title = 'Enter the harbor + island: Storm Hunt and Battle Royale are both in there'; $('btn-start')?.remove(); }
if (PVP_ENABLED) { $('btn-pvp').onclick = () => startPvp(); $('btn-spectate').onclick = () => startPvp(true); } else { $('btn-pvp')?.remove(); $('btn-spectate')?.remove(); } // [pvp] not on game portals
{ // [start help] "?" panel: close button, tap outside, Escape
  const faq = $('faq'), show = (on) => { faq.classList.toggle('hidden', !on); if (on) $('faq-close').focus(); else $('btn-faq').focus(); };
  $('btn-faq').onclick = () => show(true); $('faq-close').onclick = () => show(false);
  faq.addEventListener('click', e => { if (e.target === faq) show(false); });
  faq.addEventListener('keydown', e => {
    if (e.key !== 'Tab' || e.ctrlKey || e.altKey || e.metaKey) return;
    const controls = [...faq.querySelectorAll('button:not(:disabled),a[href]')].filter(el=>el.getClientRects().length);
    if (!controls.length) return;
    const edge = e.shiftKey ? controls[0] : controls.at(-1);
    if (document.activeElement !== edge) return;
    e.preventDefault(); (e.shiftKey ? controls.at(-1) : controls[0]).focus({ preventScroll: true });
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !faq.classList.contains('hidden')) { e.stopImmediatePropagation(); show(false); } }, true);
}
// [daily] DAILY mode is hidden from the UI (no button, no board tab). The seeded-run code below stays dormant.
const DAILY_LS = 'pfp_daily_played';
function dailyPlayed(wallet, seed = dailySeed()) { try { const d = JSON.parse(localStorage.getItem(DAILY_LS)); return !!d && d.seed === seed && d.wallets.includes(wallet); } catch { return false; } }
function markDailyPlayed(wallet, seed) {
  let d; try { d = JSON.parse(localStorage.getItem(DAILY_LS)); } catch { d = null; }
  if (!d || d.seed !== seed) d = { seed, wallets: [] };
  if (!d.wallets.includes(wallet)) d.wallets.push(wallet);
  try { localStorage.setItem(DAILY_LS, JSON.stringify(d)); } catch {}
}
function syncDailyBtn() {}
document.querySelectorAll('.lb-mode').forEach(el => el.textContent = leaderboard.mode === 'online' ? '' : '(this device only)');

// Storm Hunt presents only all-time standings (older per-device period selections are ignored).
const boardTokens = new WeakMap();
function refreshTitleStorm() {
  const el = $('board-title');
  if (el && !$('title').classList.contains('hidden') && !el.closest('.lb-waves')?.classList.contains('hidden')) return renderBoard(el);
}
function refreshBoards() {
  refreshTitleStorm();
  if (!$('gameover').classList.contains('hidden')) renderBoard($('board-over'));
}
async function renderBoard(el) {
  const token = {}; boardTokens.set(el, token);
  el.setAttribute('aria-busy', 'true');
  if (!el.children.length) el.innerHTML = '<li class="empty">Loading Storm Hunt…</li>';
  let rows = [];
  try { rows = await leaderboard.getTop(LB_SIZE, 'all'); } catch (e) { console.warn(e); }
  if (boardTokens.get(el) !== token) return;
  el.setAttribute('aria-busy', 'false');
  const label = leaderboard.lastWhere === 'online' ? '' : (leaderboard.remote ? '(this device · online board offline)' : '(this device only)');
  el.closest('.board-wrap')?.querySelectorAll('.lb-mode').forEach(m => m.textContent = label);
  el.innerHTML = ''; el.scrollTop = 0;
  if (!rows.length) { el.innerHTML = '<li class="empty">No scores yet. Be the first legend of the storm.</li>'; boardHint(el); return; }
  let mine = null;
  rows.forEach((r, i) => {
    const li = document.createElement('li');
    if (r.wallet === game.wallet) { li.className = 'me'; mine ??= li; }
    const rk = document.createElement('i'); rk.textContent = `${i + 1}.`;
    const nm = document.createElement('span');
    const b = document.createElement('b'); b.textContent = r.score;
    nm.textContent = stormCaptainName(r,i+1);
    li.append(rk, nm, b);
    el.appendChild(li);
  });
  // game over: if your row is below the first 5, scroll the list (only the list) so it's in view
  if (mine && el.id === 'board-over' && mine.offsetTop + mine.offsetHeight > el.clientHeight) el.scrollTop = mine.offsetTop - (el.clientHeight - mine.offsetHeight) / 2;
  boardHint(el);
}
// fade + "scroll for more" under a board that holds more than 5 rows; hidden once scrolled to the end
function boardHint(el) {
  let h = el.nextElementSibling;
  if (!h || !h.classList.contains('lb-more')) {
    h = document.createElement('div'); h.className = 'lb-more'; h.setAttribute('aria-hidden', 'true'); h.textContent = '▼ scroll for more';
    el.after(h); el.addEventListener('scroll', () => boardHint(el), { passive: true });
  }
  const more = el.scrollHeight - el.clientHeight - el.scrollTop > 2;
  el.classList.toggle('more', more); h.classList.toggle('on', more);
}

// [wave break] 13 s between waves to collect gold, with a NEXT WAVE IN countdown (game time, so pause/shop don't count; DAILY same)
const WAVE_BREAK = 13;
let nextWaveEl = null, nextWaveN = -1;
function showNextWave(t) {
  const n = t > 0 ? Math.ceil(t) : -1;
  if (n === nextWaveN) return; nextWaveN = n;
  if (!nextWaveEl) { nextWaveEl = document.createElement('div'); nextWaveEl.id = 'next-wave'; document.body.appendChild(nextWaveEl); }
  nextWaveEl.style.display = n > 0 ? '' : 'none';
  if (n > 0) nextWaveEl.textContent = `${tr('NEXT WAVE IN')} ${n}...`;
}
function clearWorld() {
  pillyDetail.clear();
  showNextWave(-1);
  for (const e of enemies) { scene.remove(e.mesh); disposeShip(e.mesh); e.bar.remove(); }
  enemies.length = 0;
  for (const b of balls) freeBall(b.mesh); balls.length = 0;
  escorts.clear(); // [escorts] a new run starts with none
  for (const l of loot) scene.remove(l.mesh); loot.length = 0;
  healthDrops.clear(); // [health drops]
  fx.clear(); wakes.clear(); ocean.clearSplashes(); // [aaa water]
}

function startGame(mode = null) {
  if(updateLaunchBlocked())return;updatePageEntered=true;
  clearWorldAfkNote(); worldAfk.start();
  clearEmotes(); // [v96]
  const leftPvp = game.mode === 'pvp' && mode !== 'pvp'; // [v330] Harbor / Island -> Storm Hunt (t1752u)
  if (leftPvp) pvp?.leave(); // [pvp]
  if (mode !== 'pvp') { enteredAt = null; harborResumeClear(); } // [v339] Storm Hunt: never resume into the Harbor
  player.calm = 0; player.repT = 0; // [repair]
  // [set sail first] no name / wallet needed to sail; use whatever was saved last time (may be empty)
  game.wallet = (pirate?.account.connected && pirate.account.wallet) || getSavedWallet(); game.name = getSavedName();
  game.runId = Math.random().toString(36).slice(2, 12) + Date.now().toString(36); game.claimP = null; // [wallet save] // [v330] one payout per run
  if (mode !== 'pvp') wavesStart(game.runId); // [v103] server notes the run start (for the score payout)
  // [daily] hidden from the UI: every run is a normal run
  game.mode = mode === 'pvp' ? 'pvp' : null; game.seed = null; game.lootRng = null; game.dropRng = null; // [pvp] PvP is its own mode
  if (game.mode === 'pvp') stepSeaWeather(0, null); // before allocation, spawning, buoyancy or joining a room
  initAudio(); setMusic(true); // [Raul] sound upgrades: shanty loop (Music slider in pause menu)
  if (game.state === 'title') {arrivalState('joining');if(mode!=='pvp')arrivalStep('Preparing Storm Hunt');}
  clearWorld();
  // Reuse the prepared mesh through profile application. Fresh gameplay state
  // prevents menu movement, health or cooldowns leaking into the room.
  if (game.mode === 'pvp' && game.state === 'title') {
    player = freshPlayer(player.mesh);
    player.mesh.position.set(0, 0, 0);
    player.mesh.rotation.set(0, 0, 0);
    player.mesh.userData.body.rotation.set(0, 0, 0);
    crewGearT = 0;
  } else {
    scene.remove(player.mesh); disposeShip(player.mesh); player = makePlayer(game.mode===null);
  }
  ++_swapTok; dropStrayLocalShips(player.mesh);
  Object.assign(game, { escortSunk: 0, storm: 0, state: 'playing', score: 0, gold: 0, wave: 0, sunk: 0, saved: false, startTime: performance.now(), waveTimer: 1.2, clearAck: false });
  game.captain = CAPTAINS[Math.floor(Math.random() * CAPTAINS.length)];
  setAvatar($('captain-img'), `assets/captains/${game.captain}.jpg`); // [v78] falls back to the skull if it fails to load
  paintCaptainLevelName($('captain-name'), game.name);
  $('wallet-short').textContent = shortWallet(game.wallet);
  ['title', 'gameover', 'pause'].forEach(id => $(id).classList.add('hidden'));
  $('hud').classList.remove('hidden'); $('hint').style.opacity = 1;
  resetShop(); // [Raul] ship upgrades: fresh run, base stats
  if (game.mode === 'pvp') { game.wave = 3; pvp.applyProfile(); pvp.showRank(); } // '#' = Battle Royale kills rank // [pvp] saved upgrades + gold; AI ships at wave-3 strength
  if (game.mode === 'pvp') playerView?.startAtHelm();
  resetCamera();
  updateHud();
  if (game.mode === 'pvp') { return pvp.begin(); } // [pvp] no waves, no tutorial: drop straight in
  // [v330] t1752u: from the Harbor / Island straight into Storm Hunt: switch the dock world off NOW (its own per-frame check only runs while
  // the game is 'playing', so the island / harbor stayed drawn behind the how-to-play card) -> open sea for wave 1.
  if (leftPvp && dock) { try { dock.ship(0); } catch (e) { console.warn('[waves] dock off', e); } }
  banner(game.mode === 'daily' ? 'DAILY CHALLENGE' : 'SET SAIL!', game.mode === 'daily' ? `same seas for every pirate · ${game.seed}` : 'hunt the rug ships');
  maybeShowTutorial(); // [tutorial] how-to-play card, game paused until closed
}
// [pvp] PVP (BETA) button: load the PvP module + save, then sail straight into a room
// Local timing only. Stop after the first visible harbor frame, including
// time spent in admission, profile loading and the mooring cover.
let enteredAt = null;
const PLAY_TARGET_MS = 3000;
function arrivalMark(name) {
  if (enteredAt != null) window.__pfpLoad[name] = Math.round(performance.now() - enteredAt);
}
let pvpModulePromise = null, pvpJoinPending = false, updatePageEntered=false;
// Chapter cinematics play through the active story, not the loading/title menu.
function loadPvpModule() {
  if (!pvpModulePromise) {
    pvpModulePromise = import('./pvp.js').catch(error => { pvpModulePromise = null; throw error; });
  }
  return pvpModulePromise;
}
async function startPvp(watch = false) { // [pvp] watch = SPECTATE (receive-only, no ship)
  if (pvpJoinPending||arrivalHardFailed||updateLaunchBlocked()) return;
  updatePageEntered=true;pvpJoinPending = true;
  if (!watch) {
    enteredAt = performance.now();
    window.__pfpLoad = { titleMs: window.__pfpLoad.titleMs, titleShipMs: window.__pfpLoad.titleShipMs, targetMs: PLAY_TARGET_MS };
  }
  const b = $(watch ? 'btn-spectate' : 'btn-pvp');
  const label=b?Array.from(b.childNodes):[];
  let checking=!!b;
  const restore=()=>{if(checking){checking=false;b.replaceChildren(...label);}};
  if(b){b.setAttribute('aria-busy','true');b.textContent='CHECKING HARBOR…';}
  if (game.state === 'title') arrivalState('joining');
  try {
    // Start fetching code on the user's click and overlap it with admission;
    // world/account initialization still waits for the existing join gate.
    if (!pvp) loadPvpModule().catch(() => {});
    const admission = requestJoin({ spectate: watch, enter: (w) => startPvpEnter(w), blocked:()=>showWorldAfkNote(ACCOUNT_ONLINE_NOTE) });
    if (!watch) { warmDockEntry(); prepareHarborArt(); }
    const admitted = await admission;
    restore();
    if (admitted === 'enter') await startPvpEnter(watch);
  } catch(e){failArrival('Connecting to the Harbor',e);} finally {
    restore();pvpJoinPending = false;
    b?.removeAttribute('aria-busy');
    if (game.state === 'title'&&!arrivalHardFailed) arrivalState('title');
  }
}
async function startPvpEnter(watch = false) {
  if(updateLaunchBlocked())return;updatePageEntered=true;
  const generation=joinEpoch();
  const b = $(watch ? 'btn-spectate' : 'btn-pvp'); if (b?.disabled) return; const label = b ? Array.from(b.childNodes) : []; if (b) { b.disabled = true; b.textContent = 'LOADING…'; }
  if (game.state === 'title') arrivalState('joining');
  try {
    if (!watch) { arrivalMark('admittedMs'); prepareHarborLayout(); }
    if (!pvp) {
      const ready = loadPvpModule().then(m => (pvp = m.createPvp(pvpCtx)));
      const [, entry] = await entryDeadline(Promise.all([ready, loadEntryProfile(ready)]),'Preparing the Harbor controller',25000,()=>joinEpoch()===generation);
      await entryDeadline(ctx=>pvp.prepare(entry,ctx),'Checking your captain save',25000,()=>joinEpoch()===generation);
    } else await entryDeadline(ctx=>pvp.prepare(undefined,ctx),'Checking your captain save',25000,()=>joinEpoch()===generation);
    arrivalMark('profileMs');
    await entryDeadline(shipKitReady,'Preparing your ship');
    if(joinEpoch()!==generation)return;
    pvp.spectate(watch);
    if(!watch&&DOCK_ON){dockStage('Securing your berth');await entryDeadline(pvp.prepareBerth?.(resumeBusy?harborResumeRead():null),'Securing a berth',10000);if(joinEpoch()!==generation){pvp.cancelBerthPreparation?.();return;}}
    await entryDeadline(()=>startGame('pvp'),'Preparing the first Harbor frame');
    arrivalMark('shipMs');
    if (!watch && DOCK_ON) {
      if (dock) arrivalMark('worldMs');
      else dockLoad();
    }
  } catch (e) { if(joinEpoch()===generation)failArrival(e?.arrivalStep||'Starting the Harbor',e); }
  finally { if (b) { b.disabled = false; b.replaceChildren(...label); } if (game.state === 'title'&&!arrivalHardFailed) arrivalState('title'); }
}

const ACCOUNT_ONLINE_NOTE="This account is suspended from online play. Your saved account is unchanged. Contact the game administrator about access.";
function moderationToTitle(){if(game.state!=="title")toTitle();else cancelJoin();showWorldAfkNote(ACCOUNT_ONLINE_NOTE);}
addEventListener("pfp-account-online-ban",()=>{if(pvp?.exitForModeration)pvp.exitForModeration();else moderationToTitle();});
function toTitle() {
  worldAfk.stop();
  enteredAt = null;
  harborResumeClear(); // [v339] MAIN MENU = a deliberate exit: no auto-resume
  clearEmotes(); // [v96]
  closeTutorial(); // [tutorial]
  cancelJoin(); // [join-queue] drop a title-screen place or an in-world lease
  if (game.mode === 'pvp') { pvp?.leave(); closeShop(); $('shop')?.classList.add('hidden'); game.mode = null; } // [pvp]
  game.state = 'title';
  arrivalState('title');
  setMusic(false); // [v102] audio: no shanty left running on the title screen (startGame turns it back on)
  clearWorld();
  $('hud').classList.add('hidden'); $('gameover').classList.add('hidden'); $('title').classList.remove('hidden');
  scene.remove(player.mesh); disposeShip(player.mesh); player = makePlayer(); player.sail = 1;
  syncDailyBtn();
  initHomeBoard(refreshTitleStorm); // refresh only the visible title board
}

// [scale-afk] BANKSY t2512u: ~5 min idle (WORLD_AFK_S, one value) returns you to the title and frees the join-queue slot.
const worldAfk = createWorldAfk({
  idleS: WORLD_AFK_S,
  isOwner: () => { try { return !!(ownerAllSkins() || shopCache().owner); } catch { return false; } },
  inUi: () => game.state !== 'playing' || inMenuOrShop(),
  onKick: () => { toTitle(); showWorldAfkNote(AFK_NOTE); },
});
for (const ev of ['pointerdown', 'keydown', 'touchstart', 'mousedown', 'wheel']) addEventListener(ev, e => {
  if (!isPadAutoRepeat(e)) worldAfk.touch();
}, { passive: true });
setInterval(() => worldAfk.tick(), 1000);
addEventListener('visibilitychange', () => { if (!document.hidden) worldAfk.tick(); });


async function gameOver() {
  if (game.state === 'over') return;
  showNextWave(-1); // [wave break]
  game.state = 'over';
  setMusic(false); sfx.defeat?.(); // [v102] audio: the shanty stops when the run ends + Waves defeat stinger
  $('go-score').textContent = game.score; $('go-wave').textContent = game.wave; $('go-sunk').textContent = game.sunk; $('go-gold').textContent = formatGoldAmount(game.gold + (game.goldSpent || 0)); // [Raul] gold looted, incl. spent
  // [set sail first] ask for name + wallet here; a returning pirate sees them prefilled and can still edit
  nameInput.value = getSavedName(); walletInput.value = (pirate?.account.connected && pirate.account.wallet) || getSavedWallet(); // [wallet save] connected wallet fills itself in
  pirate?.save({ now: true }); // [wallet save] end of run
  const known = isValidSolanaAddress(walletInput.value.trim());
  $('go-wallet').textContent = pirate?.account.connected ? 'Connected wallet filled in. Your progress is saved to it.' : known ? 'Your name and wallet from last time are filled in. Edit them if you like.' : 'Add your wallet to put this run on the leaderboard.';
  $('save-msg').textContent = 'Save your score to the leaderboard (best score per wallet counts).';
  validateWallet();
  $('gameover').classList.remove('hidden');
  if (game.mode !== 'pvp') { const pay = $('go-pay'); if (pay) { pay.hidden = false; pay.textContent = `Banking ${formatGoldAmount(Math.floor(Math.max(0, game.score) * 0.10))} Booty (10% of your ${formatGoldAmount(game.score)} score)…`; } // [v103] // [stormhunt 10%] BANKSY t3064u (was 100 per wave)
    wavesBank(); }
  wavesExitLabel(); // [v330] t1753u: Storm Hunt from the Harbor -> ⚓ RETURN TO HARBOR (your real upgrades + the 100 / wave payout)
  renderBoard($('board-over'));
  prepareShare(shareStats()); // pre-render the card so SHARE opens the share sheet inside the tap
}
function shareStats() { let skin = ''; try { skin = harborSkinObj()?.name || 'Classic'; } catch { skin = 'Classic'; } return { score: game.score, wave: game.wave, sunk: game.sunk, gold: game.gold + (game.goldSpent || 0), name: $('go-name').value.trim().slice(0, 20) || game.name, wallet: isValidSolanaAddress(walletInput.value.trim()) ? walletInput.value.trim() : game.wallet, captain: game.captain, skin }; }
$('btn-share').onclick = () => { const s = shareStats(); if (s.name !== game.name || s.wallet !== game.wallet) prepareShare(s); shareScore(s, { onStatus: (st) => { if (st === 'downloaded') $('save-msg').textContent = 'Score card downloaded. Attach it to your X post!'; } }); };
async function saveScore() {
  if (game.saved) return;
  if (!validateWallet()) { $('save-msg').textContent = 'Add a Solana wallet to save this run to the leaderboard.'; return; } // no wallet = no leaderboard entry
  game.saved = true; $('btn-save').disabled = true;
  game.name = nameInput.value.trim().slice(0, 20); saveName(game.name);
  game.wallet = walletInput.value.trim(); saveWallet(game.wallet);
  if (pirate?.account.connected) pirate.save({ now: true }); // [wallet save] keep the name in sync
  const r = await leaderboard.submit({ run: game.runId, wallet: game.wallet, name: game.name, score: game.score, wave: game.wave, sunk: game.sunk, duration_s: Math.round((performance.now() - game.startTime) / 1000), ...(game.mode === 'daily' ? { mode: 'daily', seed: game.seed } : {}) }, { proof: walletVerify?.getProof(game.wallet) || null }); // [wallet verify] proof only exists when the flag is on
  $('save-msg').textContent = game.mode === 'daily'
    ? (r.where === 'online' ? 'Saved to the online DAILY board!' : leaderboard.remote ? 'Saved on this device. Online daily board coming soon.' : 'Saved on this device.')
    : (r.where === 'online' ? (r.verified ? 'Saved to the online leaderboard ✅ verified!' : 'Saved to the online leaderboard!') : 'Saved on this device.');
  await renderBoard($('board-over'));
}
$('btn-save').onclick = saveScore;
// leaving the game over screen saves automatically when a valid wallet is filled in (returning pirates aren't nagged); otherwise the run is skipped
const saveIfReady = async () => { if (!game.saved && isValidSolanaAddress(walletInput.value.trim())) await saveScore(); };
// [v330] BANKSY t1753u: "It should move them to another room and start small and do the waves and upgrades then when they die they come back
// to real upgrades and not gain the gold had at end of waves but give them 100 per wave". Storm Hunt is its own solo sea (pvp.leave() frees the
// Harbor seat), starts on the base hull with 0 run gold (resetShop), and that run gold only buys run upgrades. When it ends, the server banks a
// flat 100 gold per wave reached (supabase pvp waves_claim) into your real save; RETURN TO HARBOR waits for that payout, then reloads your real
// profile (pvp.prepare) so you're back at your berth with your saved upgrades + the new gold. The run's own game.gold is never banked.
const WAVES_HOME = PVP_ENABLED && !ON_PORTAL; // the home screen enters the Harbor: Storm Hunt always returns there
function wavesBank() { // one payout per run (wavesClaim forgets the run id after the first call)
  if (game.claimP || game.mode === 'pvp' || !game.runId) return game.claimP || Promise.resolve(null);
  const w = game.wave | 0, sc = Math.max(0, Math.floor(game.score || 0)); // [stormhunt 10%] the score this run is paid on
  game.claimP = wavesClaim({ run: game.runId, score: game.score, wave: w, sunk: game.sunk }).then(r => { const el = $('go-pay');
    if (r && typeof r === 'object') r.stormScore = sc;
    if (el) { if (r?.ok && r.creditProtocol === 'waves-actual-credit-v1' && r.capLimited === true) { el.hidden = false; el.innerHTML = `<b>+${formatGoldAmount(Math.max(0,+r.gold|0))} Booty banked</b><br><small class="muted">BOOTY LIMIT · ${formatGoldAmount(Math.max(0,(+r.nominalGold|0)-(+r.gold|0)))} could not fit. Storm score and earned Parts remain recorded.</small>`; }
      else if (r?.ok && r.gold > 0) { const gf = +r.goldFind || 0;
        el.innerHTML = `${formatGoldAmount(sc)} score × 10% → <b>+${formatGoldAmount((+r.gold | 0))} Booty banked</b>${r.holder ? ` <span class="muted">(${r.owner ? 'owner' : 'holder'} 2×: ${formatGoldAmount(+r.base | 0)} × 2)</span>` : ''}${gf > 0 ? ` <span class="muted">(pet Gold Find +${Math.round(gf * 100)}%)</span>` : ''}<br><small class="muted">10% of your score · holder 2× and pet Gold Find still apply · run Booty stays in the storm</small>`; }
      else if (r && r.ok === false && r.error) el.textContent = `No Booty banked: ${r.error}`; else if (Math.floor(sc * 0.10) < 1) el.textContent = 'Score under 10: no Booty banked'; else el.hidden = true; }
    return r; }, () => null);
  return game.claimP;
}
function wavesExitLabel() { const b = $('btn-menu'); if (!b) return; const home = WAVES_HOME && game.mode !== 'pvp'; b.textContent = home ? '⚓ RETURN TO HARBOR' : 'MAIN MENU'; b.classList.toggle('big', home); }
let wavesHomeBusy = false;
async function returnToHarbor() { // Storm Hunt over -> the Harbor with your real upgrades
  if (wavesHomeBusy) return; wavesHomeBusy = true; const b = $('btn-menu'); if (b) b.disabled = true;
  try {
    const early = $('gameover').classList.contains('hidden'); // [stormhunt 10%] BANKSY t3065u: left early (pause -> quit) = paid 10% of the score so far
    const pay = await wavesBank(); // the 10%-of-score payout lands in your save BEFORE the Harbor profile is loaded (claimP: never twice)
    $('gameover').classList.add('hidden'); $('pause').classList.add('hidden'); closeShop?.(); $('shop')?.classList.add('hidden');
    await startPvp(false);
    if (game.mode !== 'pvp') toTitle(); // the Harbor could not load: the title, as before
    if (early && pay?.ok && pay.gold > 0) setTimeout(() => banner(`+${formatGoldAmount(+pay.gold | 0)} BOOTY`, `Storm Hunt: 10% of your ${formatGoldAmount(pay.stormScore || 0)} score${pay.holder ? ` · ${pay.owner ? 'owner' : 'holder'} 2×` : ''}${+pay.goldFind > 0 ? ' · pet Gold Find' : ''}`), 600);
  } finally { wavesHomeBusy = false; if (b) b.disabled = false; }
}
$('btn-again').onclick = async () => { await saveIfReady(); startGame(); };
$('btn-menu').onclick = async () => { await saveIfReady(); if (WAVES_HOME && game.mode !== 'pvp') return returnToHarbor(); toTitle(); };

// ---------- main loop ----------
const clock = new THREE.Clock();
const moodColor = new THREE.Color(); // [aaa water]
let lastTarget = new THREE.Vector3();
let camShipK = 1; // [Raul] upgrade visuals
// camera pull-back for a bigger ship: less than the hull growth (so upgrades read BIGGER on screen), but enough for the tallest mast
function camScale(ud) { return Math.max(1, Math.pow(ud.shipScale || 1, 0.8), 0.8 * (ud.frameK || 1)); }
// Back off under sustained load, then recover to the current screen's cap.
const _adapt = compact ? compactAdaptPlan(PR0) : { ...adaptPlan(PR0, { minFps: 50 }), warmMs: 4000 };
// Explicit High/Ultra keep their existing adaptive thresholds and floors;
// only Auto/Low may gain the extra rungs below a sub-native screen cap.
const adaptSubNative = gfxPick !== 'high' && gfxPick !== 'ultra';
const ADAPT = { ..._adapt, cap: PR0, steps: resolutionSteps(PR0, _adapt.steps, adaptSubNative),
  t0: 0, n: 0, slow: 0, fast: 0, warm: 0, downAt: 0 };
// [mobile-perf-2] phones: island pieces lost in the fog are not drawn. FogExp2 is >99.5 % fog colour past 2.3 / density (~550 m), so a
// static island mesh whose whole bounding sphere sits beyond that is invisible anyway: skip it (draw calls + triangles), no visual change.
// Only the static island art (terrain chunks, trees / palms / rocks / nature, docks, shops, hill street, coast kit), never a LOD's own
// levels, never anything another system hid (we only re-show what WE hid). Re-checked ~4x a second; candidates re-collected every 3 s.
const FC = { list: [], t: 0, n: 0, re: /^(chunk_|foot_(trees|palms|rocks|nature|townkit)|dock_|shop_|hill_|plaza_|battery_|island_(toon|outline|glow))/, _s: new THREE.Sphere() };
function fogCull() {
  const now = performance.now(); if (now - FC.t < 250) return; FC.t = now;
  if (!FC.c || now - FC.c > 20000) { FC.c = now; const L = []; scene.traverse((o) => {
    // Terrain owns these streamed batches. Their *single-tree* geometry sphere
    // is near the island origin, not where currently visible instances stand.
    const streamedTrunks = o.isInstancedMesh && /^foot_(trees|palms)_/.test(o.name || '');
    if (o.isMesh && !streamedTrunks && FC.re.test(o.name || '') && !o.parent?.isLOD && o.geometry) L.push(o);
  });
    const remaining = new Set(L);
    for (const o of FC.list) if (o.userData.fogHid && !remaining.has(o)) { o.visible = true; o.userData.fogHid = false; } FC.list = L; }
  const d = scene.fog?.density; if (!d) { for (const o of FC.list) if (o.userData.fogHid) { o.visible = true; o.userData.fogHid = false; } return; }
  const far = 2.3 / d, cp = camera.position;
  for (const o of FC.list) { if (!o.visible && !o.userData.fogHid) continue; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    FC._s.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); const out = FC._s.center.distanceTo(cp) - FC._s.radius > far;
    if (out && o.visible) { o.visible = false; o.userData.fogHid = true; } else if (!out && o.userData.fogHid) { o.visible = true; o.userData.fogHid = false; } }
}
const ADAPT_OFF = /[?&]adapt=0/.test(location.search); // [v330 perf] read once (was a regex every frame)
function adaptResolution() {
  if (!ADAPT.on || game.state !== 'playing' || document.hidden || glLost || dockCover?.style.display === 'flex' || ADAPT_OFF) { ADAPT.t0 = 0; ADAPT.warm = 0; ADAPT.slow = 0; ADAPT.fast = 0; return; }
  const now = performance.now(); if (!ADAPT.warm) ADAPT.warm = now; if (now - ADAPT.warm < ADAPT.warmMs) return; // [perf2] loading / shader-compile hitches right after entering never count
  if (!ADAPT.t0) { ADAPT.t0 = now; ADAPT.n = 0; return; }
  ADAPT.n++;
  if (now - ADAPT.t0 < ADAPT.windowMs) return;
  const fps = ADAPT.n * 1000 / (now - ADAPT.t0); ADAPT.t0 = 0;
  const pr = renderer.getPixelRatio();
  const next = ADAPT.steps.find(r => r < pr - 0.01 && (fps >= 24 || r <= pr*0.8 || r === ADAPT.steps[ADAPT.steps.length-1]));
  // At the maximum budget, a 4K screen capped below 1× should also get
  // the desktop's first 45 FPS backoff. Keep the lower threshold after that.
  const thresholdRatio = adaptSubNative && !isMobile && pr === ADAPT.cap ? Math.max(1, pr) : pr;
  ADAPT.slow = fps < adaptiveDownThreshold(thresholdRatio, ADAPT.min, compact) ? ADAPT.slow + 1 : 0;
  ADAPT.fast = fps > ADAPT.upFps ? ADAPT.fast + 1 : 0;
  if (ADAPT.slow >= (fps < 24 ? 1 : ADAPT.downWindows) && next) {
    ADAPT.slow = 0;
    ADAPT.downAt = now;
    onResize(next);
    return;
  }
  if (ADAPT.fast >= ADAPT.upWindows && now - ADAPT.downAt > ADAPT.upWaitMs) {
    for (let i = ADAPT.steps.length - 1; i >= 0; i--) {
      const up = ADAPT.steps[i];
      if (up > pr + 0.01) {
        ADAPT.fast = 0;
        onResize(up);
        break;
      }
    }
  }
}
const viewSeaOffset=new THREE.Vector3();
function viewSeaDistance(factor) {
  const k=camScale(player.mesh.userData),portrait=camera.aspect<1;
  const neutral=Math.hypot(portrait?46:34,(portrait?24:16)-4)*k;
  controls.maxDistance=(portrait?120:95)*k;
  camShipK=k;
  viewSeaOffset.copy(camera.position).sub(controls.target);
  if(viewSeaOffset.lengthSq()<1e-6)viewSeaOffset.set(-Math.sin(player.yaw),.44,-Math.cos(player.yaw));
  camera.position.copy(controls.target).add(viewSeaOffset.setLength(clamp(neutral*factor,controls.minDistance,controls.maxDistance)));
}
playerView=createPlayerView({
  scene, camera, canvas, game, renderer, player:()=>player, dock:()=>dock, seaDistance:viewSeaDistance,
  drawnSeaSurface:wildlifeWater,
  blocked:()=>anyModalOpen({ allowTableView: true }), cursorBlocked:()=>!!document.querySelector('#seas-crowded:not(.hidden), #pfp-admin.on, #pfp-dom-confirm, #story-card.on, #first-voyage-journal[data-offer-open="1"], #first-voyage-journal[data-puzzle-pad="1"]')||
    document.documentElement.dataset.krakenGame==='open'||
    document.documentElement.classList.contains('pfp-chat-open')||
    (!!$('emote-wheel')&&!$('emote-wheel').classList.contains('hidden'))||
    ['casino-ui','live-roulette-ui','doubloon-table-ui'].some(id=>$(id)?.classList.contains('on')), desktopMouse:()=>!isMobile&&!CONSOLE&&!padActive(), spectating:()=>!!pvp?.spectating,
  disabled:()=>glLost || (SHOT && window.__pfpShot?.locked) || ADM.noclip || dockCover?.style.display==='flex',
  isToggle:code=>isKey('perspective',code), key:()=>binds('perspective').filter(Boolean).map(keyName).join(' / '),
  activity:()=>worldAfk.touch(), releasePad:()=>pad.release?.(), padDeckGlyph:()=>padActive()?padGlyph('Y'):'', resize:()=>queueResize(), resume:togglePause,
  fire:playerFire, sail:setSail, anchor:toggleAnchor
});
onBindsChange(playerView.labels);
const gameplayHint = createGameplayHint(document.documentElement);
addEventListener('keydown', (e) => {
  if (['left', 'right', 'sailUp', 'sailDown', 'firePort', 'fireStar', 'anchor', 'jump', 'sprint', 'weapon'].some(a => isKey(a, e.code)) || ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) gameplayHint.input(game.state);
}, true);
addEventListener('pointerdown', (e) => { if (e.target === canvas || e.target.closest?.('#controls, #dk-joy, #dk-jump, #dk-acts')) gameplayHint.input(game.state); }, true);
const _camTgt = new THREE.Vector3(), _camD = new THREE.Vector3(), _UP = new THREE.Vector3(0, 1, 0), _smokePos = new THREE.Vector3(), _hullList = []; // [v330 perf] frame() scratch
// Remote player hulls have no local light. Reject an entire moored group
// (rigging, sail, crew and shadow draws) when even a generous sphere misses
// the camera. Never change a warming hull or the gameplay/minimap state.
const dockFrustum = new THREE.Frustum(), dockVP = new THREE.Matrix4();
const dockSphere = new THREE.Sphere(), skippedHulls = [];
function skipOffscreenMoorings() {
  if (enemies.length < 3 || !camera.isPerspectiveCamera) return;
  let ready = false;
  for (const e of enemies) {
    if (!e.remote || e.net?.kind !== 'player' || !e.alive || !e._safe || !e.anchor ||
        e.sinking || !e.mesh?.visible || e.speed > .05) continue;
    const m = e.mesh, reach = Math.max(95, (m.userData.len || 40) * 2.5 * Math.max(1, m.scale.y));
    // Keep nearby hulls and their shadow casters even if the camera turns away.
    if (m.position.distanceToSquared(camera.position) <= (reach + 42) ** 2) continue;
    if (!ready) {
      camera.updateMatrixWorld();
      dockFrustum.setFromProjectionMatrix(dockVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      ready = true;
    }
    dockSphere.center.copy(m.position); dockSphere.radius = reach;
    const fogRange = scene.fog?.isFogExp2 && scene.fog.density > 0 ? 2.5 / scene.fog.density : Infinity;
    if (!dockFrustum.intersectsSphere(dockSphere) ||
        m.position.distanceToSquared(camera.position) > (fogRange + reach) ** 2) {
      m.visible = false; skippedHulls.push(m);
    }
  }
}
function drawGameFrame() {
  reconcileViewport();
  wakes.projectOn(wakeSurface, wakeStencil && ocean.mesh.visible && ocean.mesh.material === wakeSurface);
  if (playerView.presenting) {
    if(playerView.immersive)renderer.render(scene,playerView.xrCamera);
    return;
  }
  try {
    skipOffscreenMoorings();
    if (composer) { composer.readBuffer = composer.renderTarget2; composer.writeBuffer = composer.renderTarget1; composer.render(); } else renderer.render(scene, camera);
  } finally {
    for (const m of skippedHulls) m.visible = true;
    skippedHulls.length = 0;
  }
}
let localPerf=null;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  localPerf?.mark('input');
  try { if(!dock?.voyageFilm)pad.tick(dt); } catch (e) { console.warn('[pad]', e); } // [Emerly gamepad] poll the pads first: keys / sticks land before the ship + walker read them this frame
  // The DOM reel is the entire title scene. Keep gamepad polling above,
  // but avoid all hidden 3D title simulation, shader uploads, and drawing.
  if (game.state === 'title' && !renderer.xr.isPresenting) return;
  playerView.begin(dt,renderer.xr.getFrame());
  gameplayHint.update(game.state);
  localPerf?.mark('adaptive');
  // Reallocating the drawing buffer can wait for every queued GPU command.
  // Start a fresh sample after a helm change. Do not charge transition stalls
  // to sustained frame rate or resize on the first deck/helm draw.
  // Native ship crew allocation shares the protected helm / pier window.
  scene.userData.helmTransition=!!(dock?.helmTransition||dock?.pierTransition);
  if(dock?.helmTransition||dock?.pierTransition) ADAPT.t0=0;
  else if(!playerView.presenting) adaptResolution();
  localPerf?.mark('simulation');
  const running = game.state === 'playing' || game.state === 'over' || game.state === 'title' || (game.mode === 'pvp' && (game.state === 'shop' || game.state === 'paused')); // [pvp] the shared sea never pauses
  if (running) game.t += dt;
  const t = game.t;
  // Resolve the same existing weather before simulation samples the sea, not
  // after buoyancy/cannon impact. Keep network rooms and daily seeds unaltered.
  const targetStorm = isStormForced() ?? (game.state !== 'title' && game.mode !== 'pvp' ? 1 : 0);
  stepSeaWeather(running ? dt : 0, game.mode === 'pvp' || game.mode === 'daily' ? null : game.stormOverride ?? targetStorm);

  if (dock?.on && (dock.onFoot || document.documentElement.classList.contains('pfp-foothp'))) syncHpBar(); // [t1724u] on-foot HP every frame + snap back to the ship on boarding
  if (running) {
    // player
    if (game.state === 'playing' && player.alive) {
      const helmOff = shipLocked(); // [v314] never steer / sail the big ship from the canoe or the beach
      const turn = helmOff || seaMapOpen() ? 0 : playerView.immersive ? playerView.steering : ((heldKey('left', keys) || held.left) ? 1 : 0) - ((heldKey('right', keys) || held.right) ? 1 : 0);
      moveShip(player, dt, player.anchor || (helmOff && (!dock?.deckAtSea || ADM.frozen)) ? 0 : player.sail * SAIL_SPEED * (player.speedMul || 1) * (ADM.noclip ? 1.6 * ADM.noclipMul : 1), turn); // [admin-menu] NOCLIP: boosted glide // [Raul] ship upgrades: sails
      const cdWas = player.cd.port + player.cd.star; // [Raul] sound upgrades: reload-ready ratchet (GUN CREW)
      for (const sd of ['port', 'star']) { const was = player.cd[sd]; player.cd[sd] = Math.max(0, was - dt); if (was > 0 && player.cd[sd] === 0 && cdWas > 0) sfx.reloadReady(); }
      updatePlayerRepair(dt); // [repair] game time only: pause / shop / tutorial don't count
      if (player.hp < player.maxHp * 0.4 && Math.random() < 0.15) fx.smoke(_smokePos.set(player.x + rnd(-2, 2), player.y + 3, player.z + rnd(-3, 3)), player.hp < player.maxHp * 0.25);
      // waves
      if (game.mode !== 'pvp' && !enemies.some(e => e.alive)) { // [pvp] no waves
        if (!game.clearAck) {
          game.clearAck = true; game.waveTimer = game.wave === 0 ? 1.2 : WAVE_BREAK; // [wave break] was 4 s
          if (game.wave > 0) for (const l of loot) l.life = Math.max(l.life, WAVE_BREAK + 3); // gold never expires mid-break
          if (game.wave > 0) {
            const xp = game.mode === null && !SHOT && !ADM.god && !ADM.noclip ? deviceXp.completeStormWave(game.runId, game.wave) : 0;
            banner('WAVE CLEARED!', `+${50 * game.wave} · hull repaired${xp ? ` · +${xp} device XP` : ''}`); player.hp = Math.min(player.maxHp, player.hp + 25); addScore(50 * game.wave); for (const e of escorts.alive()) e.hp = e.maxHp; /* [escort pickups] escorts patched to full */ updateHud(); }
        }
        game.waveTimer -= dt;
        if (game.wave > 0 && !loot.length && game.waveTimer > 3) game.waveTimer = 3; // all gold collected: skip ahead
        if (game.wave > 0) showNextWave(game.waveTimer);
        if (game.waveTimer <= 0) { game.clearAck = false; showNextWave(-1); startWave(); }
      }
    } else if (game.state === 'title') {
      moveShip(player, dt, 4, Math.sin(t * 0.1) * 0.25);
    } else if (game.state === 'playing' || game.state === 'over' || game.mode === 'pvp') {
      player.speed *= 0.98;
    }
    localPerf?.mark('pvp');
    if (game.mode === 'pvp') pvp.update(dt); // [pvp] netcode, host duties, respawn
    localPerf?.mark('dock');
    dock?.ship(dt); // [Emerly] docking ease / moored pose, SAFE HARBOR, on-foot pirate + prompts
    dockCoverTick(); // [v157] hide the sea spawn until the dock is on (it moors you on that frame)
    floatShip(player, dt);
    setLocalSkin(player.mesh?.userData?.skinId,activeShipPalette(player.mesh)); // [Timothy] your shop clothes follow your ship skin (no-op unless it changed)
    if (game.mode !== 'pvp' && !player.mesh.userData.harborModel) shipTick(player.mesh, { speed: player.speed || 0, alive: player.alive, dt, t: game.t }); // [t1716u] Harbor skins (Flaming/Diamond/Ghost/Golden/Kraken/tierLooks)
    localPerf?.mark('pilly');
    if(game.mode==='pvp'){const arrival=dock?.raidVessels?.();pillyDetail.tick(arrival?.length?enemies.concat(arrival):enemies,camera.position,quality==='low'||PHONE_MQ.matches,dock?.walker?.w?.spyglass?{fov:camera.fov,direction:camera.getWorldDirection(pillyScopeDirection)}:null);}
    for (const e of enemies) updateEnemy(e, dt);
    escorts.update(dt); // [escorts]
    // [ship-collide] t2435u: bounce local ships off each other / remotes / moored hulls (no damage). Skip under NOCLIP.
    if (game.state === 'playing' || (game.mode === 'pvp' && game.state !== 'title')) {
      const hulls = [];
      if (!ADM.noclip) hulls.push(player);
      for (const e of escorts.list) if (e && !ShipCollide.isWreck(e)) hulls.push(e);
      for (const e of enemies) if (e && !ShipCollide.isWreck(e)) hulls.push(e);
      ShipCollide.resolveAll(hulls, dt, {
        isStatic: (s) => ShipCollide.defaultIsStatic(s, { docked: (x) => x === player && dock?.docking?.mode === 'docked' }),
        onHit: (a, b, imp) => {
          if (a !== player && b !== player) return;
          const other = a === player ? b : a;
          const closing = Math.abs(player.speed || 0) + Math.abs(other.speed || 0);
          if (closing < ShipCollide.COLLIDE.thudMin && !(imp > 2)) return;
          game.shake = Math.max(game.shake || 0, Math.min(0.85, ShipCollide.COLLIDE.shakeMin + closing * ShipCollide.COLLIDE.shakePer));
          try { sfx.hit?.(0.4 + Math.min(0.45, closing * 0.025)); } catch {}
        },
      });
      // canoe vs other ships (never shove the player's own anchored hull — boarding reach needs to stay close)
      const cst = dock?.canoe?.mode === 'canoe' ? dock.canoe.state : null;
      if (cst && Number.isFinite(cst.cx)) {
        const canoe = { x: cst.cx, z: cst.cz, yaw: cst.cyaw, speed: cst.cspd, halfBeam: 0.78, len: 5.6 };
        const others = enemies.filter((e) => e && !ShipCollide.isWreck(e));
        if (ShipCollide.resolveCanoeVsShips(canoe, others, dt)) {
          cst.cx = canoe.x; cst.cz = canoe.z; cst.cyaw = canoe.yaw; cst.cspd = canoe.speed;
        }
      }
    }
    // remove fully sunk ships
    for (let i = enemies.length - 1; i >= 0; i--) if (!enemies[i].alive && enemies[i].sinking > 7 && enemies[i].net?.kind !== 'player') { /* [pvp] other players' ships respawn: keep them */ scene.remove(enemies[i].mesh); disposeShip(enemies[i].mesh); enemies[i].bar.remove(); enemies.splice(i, 1); updateHud(); }
    updateBalls(dt);
    // loot
    for (let i = loot.length - 1; i >= 0; i--) {
      const l = loot[i]; l.life -= dt;
      l.mesh.position.set(l.x, (l.gy != null ? l.gy + 0.35 : waveHeight(l.x, l.z, t) + 0.1) + Math.sin(t * 2 + l.ph) * 0.1, l.z); // [v370] land piles sit on the ground l.mesh.rotation.y += dt * 0.8;
      if (Math.random() < 0.3) fx.sparkle(l.mesh.position);
      if (l.pid) { pvp?.lootStep(l); if (l.life <= 0) { scene.remove(l.mesh); loot.splice(i, 1); pvp?.piles.delete(l.pid); } continue; } // [pvp] gold piles: host decides who gets each
      if ((player.alive && touchesGold(player, l.x, l.z)) || escorts.list.some(e => e.alive && touchesGold(e, l.x, l.z))) { // [big-hitbox] any part of the hull · [escort pickups] escorts fish gold for you
        game.gold += l.value; addScore(l.value); sfx.coin(); popup(l.mesh.position.clone().setY(4), `+${formatGoldAmount(l.value)} Booty`); scene.remove(l.mesh); loot.splice(i, 1); updateHud(); continue;
      }
      if (l.life <= 0) { scene.remove(l.mesh); loot.splice(i, 1); }
    }
    healthDrops.update(dt, t, player, escorts.list); // [health drops] bob, blink, pickup
    animateShip(player.mesh, t, player.anchor ? 0 : player.sail / 3);
    // The same distant mooring cadence drives the sails. Animation uses absolute time.
    for (const e of enemies) if (!e._visualDt) animateShip(e.mesh, t + 1.3, e.alive ? 0.8 : 0.3);
    crewSteer(player.mesh, player.alive ? player.turn : 0, dt); for (const e of enemies) if (e.alive) crewSteer(e.mesh, e.turn, dt); for (const e of escorts.list) if (e.alive) crewSteer(e.mesh, e.turn, dt); // [v95] wheel + captain
    escorts.animate(t, animateShip); // [escorts]
    fx.update(dt, t);

    // lightning — only while storming (Storm Hunt / tempest); fair Harbor weather stays clear
    if ((game.storm || 0) > 0.4) {
      game.nextLightning -= dt;
      if (game.nextLightning <= 0) { game.flash = 1; game.nextLightning = rnd(6, 16); sfx.thunder(rnd(0.3, 1.5)); sky.uniforms.uBolt.value.copy(bolt.strike(camera.position, Math.atan2(camera.position.x - player.x, camera.position.z - player.z) + Math.PI + rnd(-0.9, 0.9))); }
    } else { game.nextLightning = Math.max(game.nextLightning, 4); bolt.mesh.visible = false; }
  }
  if (game.adminBolt) { game.adminBolt = 0; game.flash = 1; try { sfx.thunder(rnd(0.15, 0.5)); } catch {} const px = player?.x ?? 0, pz = player?.z ?? 0; sky.uniforms.uBolt.value.copy(bolt.strike(camera.position, Math.atan2(camera.position.x - px, camera.position.z - pz) + Math.PI + rnd(-0.9, 0.9))); } // [v346] the owner's ⚡ LIGHTNING (admin menu; synced through the server's '!env')
  game.flash = Math.max(0, game.flash - dt * 2.8);
  const fl = game.flash > 0 ? game.flash * (0.6 + 0.4 * Math.sin(game.flash * 40)) : 0;
  ocean.uniforms.uFlash.value = sky.uniforms.uFlash.value = rain.uniforms.uFlash.value = wakes.uniforms.uFlash.value = fl;
  // [v343] BANKSY t1812u–t1814u: shared-clock sunny day / sunrise / sunset / starry night; storm blends in from wave 6+ (Storm Hunt)
  { // Harbor / title: fair weather. Storm Hunt stays stormy unless explicitly overridden.
    game.storm = game.stormOverride ?? (game.storm || 0) + (targetStorm - (game.storm || 0)) * (1 - Math.exp(-dt * 0.6));
    const sm = game.storm;
    const skySt = evalSkyNow(sm);
    const autumn=game.holiday==='halloween'&&dock?.on;
    const haze=autumn&&dock.world?.holidayHaze&&!dock.indoorWeatherBlocked&&camera.position.y>.08;
    sky.uniforms.uHarvest.value=autumn?1:0;
    const flightOrigin = ADM.noclip && dock?.on && dock.world?.footGroup?.position;
    const flightRange = flightOrigin ? camera.position.distanceTo(flightOrigin) : 0;
    const air = flightRange ? flightFog(skySt.fogDensity, flightRange, sm) : skySt.fogDensity;
    const weatherDensity = Math.max(haze ? .0039 : 0, air * FOG_K);
    ocean.uniforms.uFlight.value = sky.uniforms.uFlight.value = flightOrigin ? 1 : 0;
    // Optics extend the readable fair-weather skyline; storm fog still
    // grows with the actual weather. No occluder or multiplayer state changes.
    const dens = dock?.walker?.w?.spyglass
      ? Math.min(weatherDensity,.00090+.0020*sm) : weatherDensity;
    moodColor.setRGB(skySt.fogColor.r, skySt.fogColor.g, skySt.fogColor.b);
    if (sm > 0.01) moodColor.lerp(STORM_FOG, sm * 0.85);
    if (game.snow) moodColor.lerp(winterFog, 0.18);
    if(haze)moodColor.lerp(hauntedFog,.39-.18*sm);
    scene.fog.color.copy(moodColor); scene.fog.density = dens;
    if (flightRange && !composer) directFlightFog(scene.fog.color, skySt.exposure, flightRange);
    // [v344] background tracks zenith (not pale horizon) so any dome edge stays Caribbean blue / night indigo
    scene.background.setRGB(skySt.zenith.r, skySt.zenith.g, skySt.zenith.b);
    if (sm > 0.01) scene.background.lerp(STORM_FOG, sm * 0.9);
    ocean.uniforms.uFogColor.value.copy(moodColor); sky.uniforms.uFogColor.value.copy(moodColor); wakes.uniforms.uFogColor.value.copy(moodColor);
    ocean.uniforms.uFogDensity.value = wakes.uniforms.uFogDensity.value = dens;
    ocean.uniforms.uStorm.value = sky.uniforms.uStorm.value = wakes.uniforms.uStorm.value = sm;
    // rain OFF in fair weather (was always streaking at alpha 0.28 — caused Harbor grey rain)
    rain.uniforms.uAlpha.value = skySt.rainAlpha;
    // Room/roof visibility is resolved after the frame places the camera.
    // sky dome live state
    sky.uniforms.uSunDir.value.set(skySt.sunDir.x, skySt.sunDir.y, skySt.sunDir.z);
    sky.uniforms.uMoonDir.value.set(skySt.moonDir.x, skySt.moonDir.y, skySt.moonDir.z);
    sky.uniforms.uZenith.value.setRGB(skySt.zenith.r, skySt.zenith.g, skySt.zenith.b);
    sky.uniforms.uMid.value.setRGB(skySt.mid.r, skySt.mid.g, skySt.mid.b);
    sky.uniforms.uHorizon.value.setRGB(skySt.horiz.r, skySt.horiz.g, skySt.horiz.b);
    sky.uniforms.uSunColor.value.setRGB(skySt.sunColor.r, skySt.sunColor.g, skySt.sunColor.b);
    sky.uniforms.uSunVis.value = skySt.sunVis; sky.uniforms.uMoonVis.value = skySt.moonVis; sky.uniforms.uStarVis.value = skySt.starVis;
    sky.uniforms.uCloudWarm.value = skySt.cloudWarm; sky.uniforms.uGolden.value = skySt.goldenW;
    // ocean mirrors sky
    ocean.uniforms.uSun.value.set(skySt.keyDir.x, Math.max(0.05, skySt.keyDir.y), skySt.keyDir.z).normalize();
    ocean.uniforms.uSunColor.value.setRGB(skySt.keyColor.r, skySt.keyColor.g, skySt.keyColor.b);
    ocean.uniforms.uSkyZenith.value.setRGB(skySt.zenith.r, skySt.zenith.g, skySt.zenith.b);
    ocean.uniforms.uSkyHorizon.value.setRGB(skySt.horiz.r, skySt.horiz.g, skySt.horiz.b);
    if(autumn){
      const wash=.32*(1-sm);
      sky.uniforms.uZenith.value.lerp(hauntedZenith,wash);
      sky.uniforms.uMid.value.lerp(hauntedFog,wash*.8);
      sky.uniforms.uHorizon.value.lerp(hauntedFog,wash);
      ocean.uniforms.uSkyZenith.value.copy(sky.uniforms.uZenith.value);
      ocean.uniforms.uSkyHorizon.value.copy(sky.uniforms.uHorizon.value);
      scene.background.lerp(hauntedZenith,wash);
    }
    // scene lights
    sun.color.setRGB(skySt.keyColor.r, skySt.keyColor.g, skySt.keyColor.b);
    sun.intensity = skySt.keyIntensity * (1 - 0.15 * fl) + fl * 1.2;
    hemi.color.setRGB(skySt.hemiSky.r, skySt.hemiSky.g, skySt.hemiSky.b);
    hemi.groundColor.setRGB(skySt.hemiGround.r, skySt.hemiGround.g, skySt.hemiGround.b);
    hemi.intensity = skySt.hemiIntensity + fl * 3;
    renderer.toneMappingExposure = skySt.exposure;
    // keep a unit offset for the shadow light follow (scaled from keyDir)
    SUN_OFF.set(skySt.keyDir.x, Math.max(0.15, skySt.keyDir.y), skySt.keyDir.z).multiplyScalar(90);
    game._sky = skySt; // tests / debug
  }
  // Cabin reuses these same lights; weather must not overwrite its warm fill.
  if (scene.userData._cqOutLights?.length) {
    hemi.color.set(0xffe6ba); hemi.groundColor.set(0x604020); hemi.intensity = 2.0;
    sun.color.set(0xffd28a); sun.intensity = 0.82;
    renderer.toneMappingExposure = 1.2;
  }
  bolt.mesh.visible = game.flash > 0.3; bolt.mesh.material.opacity = clamp(fl * 1.6, 0, 1);
  wind.uTime.value = t; chestTime(t);
  // hull foam collars for the water shader (nearest ships first)
  { const H = ocean.uniforms.uHulls.value; let k = 0, mooredFoam = 0;
    const docking = dock?.on ? dock.docking : null, frameNow = docking ? performance.now() : 0;
    ocean.uniforms.uCanoeHull.value = -1;
    const ships = escorts.list.length ? [...escorts.list, ...enemies] : enemies; // [escorts] foam collars + wakes too
    const list = ships.length < MAX_HULLS ? ships : ships.slice().sort((a, b) => ((a.x - player.x) ** 2 + (a.z - player.z) ** 2) - ((b.x - player.x) ** 2 + (b.z - player.z) ** 2)); // [late waves] up to 15+ ships: foam for the nearest
    const ch = dock?.canoeHull?.(); // [v314] the canoe's own water cap: always right after the player (its slot is reserved)
    _hullList.length = 0; _hullList.push(player); for (const s of list) _hullList.push(s); // [v330 perf] one reused array, not a fresh spread every frame
    for (const s of _hullList) { if (k >= MAX_HULLS - (ch && k > 0 ? 1 : 0)) break; if (s.sinking > 3) continue;
      // A tied ship should not carry a painted-looking wake around the berth.
      // Still send its live cap and speed; offshore anchors and gliding ships keep existing foam.
      if (docking && s.alive && !s.sinking && Math.abs(s.speed) <= .05 && (s === player
        ? docking.mode === 'docked' && !!docking.berth
        : s.net?.kind === 'player' && s.anchor && s._safe && docking.peerMoored?.(s.net.id, frameNow))) mooredFoam |= 1 << k;
      ocean.uniforms.uHullV.value[k] = s.speed; hullCap(s, ocean.uniforms.uHullY.value[k]); H[k++].set(s.x, s.z, s.yaw, s.mesh.userData.len);
      if (ch && s === player && k < MAX_HULLS) { ocean.uniforms.uCanoeHull.value = k; ocean.uniforms.uHullV.value[k] = ch.speed; ocean.uniforms.uHullY.value[k].set(ch.capY, ch.slopeZ, ch.slopeX, ch.halfBeam); H[k++].set(ch.x, ch.z, ch.yaw, ch.len); } }
    ocean.uniforms.uMooredFoam.value = mooredFoam;
    ocean.uniforms.uHullCount.value = k;
    wakes.update(player, list, t); } // [aaa water] wake trails: player first, then the nearest ships

  // ocean follows the player, snapped to the grid so waves don't swim
  const step = ocean.mesh.userData.step;
  const oc = dock?.focus() || player; // [Emerly] on foot the sea follows the camera (you can walk a long way inland)
  ocean.mesh.position.set(Math.round(oc.x / step) * step, 0, Math.round(oc.z / step) * step);
  ocean.uniforms.uTime.value = sky.uniforms.uTime.value = rain.uniforms.uTime.value = t;
  if (stormLook) sky.updateTempestLight(t);

  // camera follows the ship, orbit offset preserved
  if (SHOT && window.__pfpShot?.locked) { /* [sharp-shots] keep the scripted camera */ }
  else if (!dock?.camera(dt)) { // [Emerly] on foot: the third-person pirate camera (js/onfoot/walker.js) instead
  const ud0 = player.mesh.userData, shipK = camScale(ud0); // [Raul] upgrade visuals: bigger hulls / taller rigs pull the camera back to stay framed
  const tgt = _camTgt.set(player.x, pvp?.specHarbor&&Number.isFinite(pvp.spec.focusY)?pvp.spec.focusY:player.y + 4 * shipK + 2.2 * ((ud0.frameK || 1) - 1), player.z); // [v330 perf] reused vectors (no per-frame garbage)
  camera.position.add(_camD.copy(tgt).sub(lastTarget)); lastTarget.copy(tgt);
  if (Math.abs(shipK - camShipK) > 1e-4) { const f = shipK / camShipK; camera.position.sub(tgt).multiplyScalar(f).add(tgt); controls.maxDistance = (camera.aspect < 1 ? 120 : 95) * Math.max(1, shipK); camShipK = shipK; }
  controls.target.copy(tgt);
  if (game.state === 'title') { const off = _camD.copy(camera.position).sub(tgt).applyAxisAngle(_UP, dt * 0.06); camera.position.copy(tgt).add(off); }
  controls.update();

  { const low = game.state === 'title' && PHONE_MQ.matches; // [mobile title] phones: frame the ship lower on screen, under the logo
    if (low !== camLow) { camLow = low; applyCamLow(); } }
  let minY = waveHeight(camera.position.x, camera.position.z, t) + 2.5;if(pvp?.specHarbor&&dock?.world){const q=pvp.spec,cameraTime=performance.now(),pos=camera.position;let h=q.cameraGround;if(!h||cameraTime-h.at>100||Math.hypot(pos.x-h.x,pos.z-h.z)>4){h=q.cameraGround={x:pos.x,z:pos.z,at:cameraTime,y:dock.world.groundAtHeight?.(pos.x,pos.z,1e4)};}if(Number.isFinite(h.y))minY=Math.max(minY,h.y+2.5);}
  if (camera.position.y < minY) camera.position.y = minY;
  if (game.shake > 0) { camera.position.x += rnd(-1, 1) * game.shake * 0.4; camera.position.y += rnd(-1, 1) * game.shake * 0.4; game.shake = Math.max(0, game.shake - dt * 2.5); }
  } // [Emerly]
  // The simulation and orbit camera keep their own state. Only the local
  // display pass reads the player's eyes. Restore even on a failed draw.
  try {
  playerView.apply();
  if(game.state==='playing'&&player.alive&&!pvp?.spectating){
    const watch=scene.userData.deckAttention||(scene.userData.deckAttention={pos:new THREE.Vector3()});
    const mode=dock?.crewAttentionMode?.();
    watch.mode=mode||(!dock?.onFoot&&!dock?.deckWalking&&!dock?.canoeing&&!dock?.inHull?'helm':'');
    if(mode&&dock?.pirate?.object){
      dock.pirate.object.getWorldPosition(watch.pos);watch.pos.y+=1.12;
      watch.activity=Math.min(1,(dock.walker?.w?.speed||0)/6);
    }else{
      watch.stand=player.mesh.userData.captainRoute?.stand;
      watch.activity=Math.min(1,Math.abs(player.turn||0)+player.speed/12);
      if(!watch.mode)scene.userData.deckAttention=null;
    }
  }else scene.userData.deckAttention=null;
  updateCannonSight();
  sky.mesh.position.copy(camera.position);
  localPerf?.mark('world');
  harborIslandTick(t);
  islands.update(t, camera.position, game.storm || 0);
  if (ULTRA) {
    ocean.clearSwimmers();
    if (game.state === "playing") ocean.updateShoreSwimmers(t, oc);
  }
  ocean.clearDolphin();
  displayForward.set(0,0,-1).applyQuaternion(camera.quaternion);
  // Use the display camera after free look, scope and first-person overrides.
  dock?.battle?.incoming?.present(displayForward, game.state === 'playing' && player.alive && !pvp?.spectating && !playerView.presenting);
  const underView=dock?.getUnderwaterView?.();
  wildlifeView.submerged=underView?.kind==='sea'&&underView.depth>.085;
  wildlifeView.shoreFish=ocean.uniforms.uFish?.value||null;
  wildlifeView.shoreCount=ocean.uniforms.uFishCount?.value||0; // before real-pod optical submissions
  wildlifeView.shoreGround=dock?.world?.ground||null;
  wildlifeView.sharkTarget=dock?.getSharkTarget?.()||null;
  wildlifeView.sharkSafe=dock?.isSharkSafe||null;
  wildlifeView.sharkHit=dock?.sharkHit||null;
  wildlifeView.sharkWarn=dock?.sharkWarn||null;
  wildlifeView.diver=dock?.marineSwimmer?.();
  wildlifeView.hulls=ocean.uniforms.uHulls.value;
  wildlifeView.hullCount=ocean.uniforms.uHullCount.value;
  wildlifeView.hullCaps=ocean.uniforms.uHullY.value;
  wildlifeView.canoe=ocean.uniforms.uCanoeHull.value;
  localPerf?.mark('wildlife');
  updateWildlife(t, oc, game.state === "playing", wildlifeView);
  spray.tick(t, game.state === "playing");
  if (HIGH) { sun.target.position.set(oc.x, 0, oc.z); sun.position.copy(sun.target.position).add(SUN_OFF); } // [Emerly] oc = ship, or the walker on foot
  rain.uniforms.uCam.value.copy(camera.position);
  const separateRoom=!!dock?.indoorWeatherBlocked;
  dock?.world?.hideHolidayMist?.(separateRoom||!dock.on||camera.position.y<=.08||underView?.depth>.085);
  rain.mesh.visible=!separateRoom&&!game.snow&&rain.uniforms.uAlpha.value>.02;
  // Surface weather remains outdoors when the camera itself enters a room.
  dock?.setSurfaceWeather?.(rain.uniforms.uAlpha.value,!!game.snow,dt);
  if (game.snow && !separateRoom && !snow) {
    snow = createSnow(compact ? 400 : PHONE_MODE || isMobile || quality === 'low' ? 800 : ULTRA ? 4800 : 2400);
    scene.add(snow.mesh);
  }
  if (snow) {
    snow.mesh.visible = !!game.snow&&!separateRoom;
    snow.uniforms.uCam.value.copy(camera.position);
    snow.uniforms.uTime.value = t;
  }

  // Nothing to check outdoors in fair weather. Each particle batch gets at most four nearby
  // roof envelopes, retaining outdoor flakes visible through windows in shared rooms.
  if(rain.mesh.visible||snow?.mesh.visible){
    const cover=dock?.weatherShelter?.(camera.position);
    if(rain.mesh.visible)writeRoofs(rain.uniforms,cover);
    if(snow?.mesh.visible)writeRoofs(snow.uniforms,cover);
  }
  localPerf?.mark('hud');
  if (game.state !== 'title') { updateBars(); updateEscortBars(); try { if (!dock?.helmTransition&&!dock?.pierTransition) drawRadar(); } catch (e) { if (!drawRadar.warned) { drawRadar.warned = true; console.warn('[radar] minimap draw failed (rendering continues)', e); } } updateFireButtons(); emoteTick(); }   // [village-opt] a minimap error must never stop the frame (it froze the game with the v3 village)
  updateAmbient({ title: game.state === 'title', speed: player.speed, sail: player.anchor ? 0 : player.sail, playing: game.state === 'playing' && player.alive, hpFrac: player.hp / player.maxHp, roll: player.roll || 0, location: dock?.ambience, storm: game.storm || 0, dt }); // sea / wind / creaks / low-hp + local Harbor mix
  { const cm = player.mesh.userData.captainMesh; if (cm) cm.visible = !dock?.onFoot && !dock?.deckWalking && !dock?.canoeing && !dock?.inHull; } // [Emerly sail-around]/[v333] hide captain while paddling / in hull
  { crewGearT -= dt; if (crewGearT <= 0 && !player.mesh.userData.harborModel) { crewGearT = 0.5; syncCrewGear(player.mesh, crewGear(), localGearColors(), getLocalGear(), true); } } // [Timothy] the crew's OWN loadout (Crew Shop), not your clothes (was getLocalGear(), v106); colours = your ship skin; [Raul shop2 fixes] + your beard / earrings / teeth / boots / cape
  tickPirates(dt, camera); // [v100] v4 pirate clips (captain steer, on-foot idle / walk / run)
  fogCull(); // [opt] skip >99.5% fogged static island meshes on both phone and PC (saves main + shadow draw calls)
  // Harbor is fully hidden behind the opaque cover until its mooring tick.
  if (!glLost && dockCover?.style.display !== 'flex') {
    dock?.presentAura?.(camera,playerView.firstPerson||playerView.presenting,playerView.caveFallback);
    playerView.beforeDraw();
    localPerf?.mark('draw');
    underwaterLook.draw(underView, camera, dt, drawGameFrame);
    if(!playerView.presenting) underwaterLook.warm(dock?.getUnderwaterWarmup?.(), camera);
    graphicsLastFrame = performance.now(); graphicsFrameSeen = true;
    // Only a completed real world draw can start the short visual warp.
    arrivalFirstFrame();
    const state = dock?.inHull ? 'hull' : dock?.onFoot ? 'ashore' : 'ship';
    if (state !== graphicsState) { graphicsState = state; graphicsSample(state); }
  } // [v339] no draws while the GPU context is lost
  } finally { playerView.restore(); }
  // No background merge scans or playable signals during the opaque cover.
  if (!glLost && !document.hidden && game.state === 'playing' && dockCover?.style.display !== 'flex') {
    if (!window.__pfpPlayable) announcePlayable();
    localPerf?.mark('afterDraw');
    dock?.afterHarborDraw?.();
    if (enteredAt != null && dock?.on && pvp?.where === 'harbor' && !pvp.spectating) recordDockArrival();
  }
  harborResumeTick();
}

function announcePlayable() {
  window.__pfpPlayable = true;
  dispatchEvent(new Event('pfp-playable'));
  const delays = [2000, 5000, 10000, 18000, 30000];
  let idx = 0, idle = 0;
  const runOpt = () => {
    const m = mergeIslandKits(scene), c = HIGH ? trimSmallCasters(scene) : 0, f = OPT_ON ? freezeStaticWorlds(scene) : 0;
    window.__pfpKitMerged = (window.__pfpKitMerged || 0) + m;
    if (HIGH) window.__pfpCastTrim = (window.__pfpCastTrim || 0) + c;
    if (OPT_ON) window.__pfpFrozen = (window.__pfpFrozen || 0) + f;
    idle = (m + c + f === 0) ? idle + 1 : 0;
    if (++idx < delays.length && !(dock && idle >= 2)) setTimeout(runOpt, delays[idx]);
  };
  setTimeout(runOpt, delays[0]);
}

function recordDockArrival() {
  const now = performance.now();
  window.__pfpLoad.dockMs = Math.round(now);
  window.__pfpLoad.enterToDockMs = Math.round(now - enteredAt);
  window.__pfpLoad.metTarget = now - enteredAt <= PLAY_TARGET_MS;
  window.__pfpLoad.pageToDockMetTarget = now <= PLAY_TARGET_MS;
  enteredAt = null;
}

// ---------- viewport (Safari / in-app browsers: size to the *visible* area) ----------
function viewSize() {
  const edit=document.activeElement;
  const keyboard=!!edit?.matches?.('textarea,[contenteditable]:not([contenteditable="false"]),input:not([type=button]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=submit]):not([type=reset]):not([type=file]):not([type=color]):not([type=image]):not([type=hidden])');
  const root=document.documentElement;
  const layout=isMobile?{width:root.clientWidth,height:root.clientHeight}:null;
  return gameViewportSize(innerWidth, innerHeight, window.visualViewport, isMobile, keyboard, layout);
}
function fitCamera(w, h) {
  const aspect = w / h;
  camera.aspect = aspect;
  // keep ~60° of horizontal view in portrait: widen vertical FOV, capped to avoid fisheye
  const vfov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(30)) / aspect));
  camera.fov = clamp(vfov, 55, 78);
  controls.maxDistance = (aspect < 1 ? 120 : 95) * Math.max(1, player?.mesh?.userData?.shipScale || 1); // [Raul] upgrade visuals
  camera.updateProjectionMatrix();
}
// [v79] phones on the title: frame the ship lower via a view offset. setViewOffset(fullW, fullH, ...) also sets
// camera.aspect = fullW / fullH, so it MUST use the real viewport size (the old (1, 1, ...) forced aspect 1 = everything
// stretched tall and narrow in portrait, on every quality). Re-applied on every resize; aspect always = CSS aspect.
let camLowOff = 0;
function applyCamLow() {
  const [w, h] = viewSize();
  camLowOff = camLow ? (PHONE_MQ_LAND.matches ? -0.18 : -0.26) : 0;
  if (camLow) camera.setViewOffset(w, h, 0, camLowOff * h, w, h); else camera.clearViewOffset();
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
const viewportSize = new THREE.Vector2();
let postWidth = 0, postHeight = 0;
function onResize(requestedRatio) {
  if (renderer.xr.isPresenting) return;
  const [w, h] = viewSize();
  const root = document.documentElement.style;
  root.setProperty('--app-w', `${w}px`); root.setProperty('--app-h', `${h}px`);
  fitCamera(w, h); if (camLow) applyCamLow();
  const cap = screenCap(w, h), current = renderer.getPixelRatio();
  const pr = Math.min(cap, requestedRatio ?? (current === ADAPT.cap ? cap : current));
  if (cap !== ADAPT.cap) {
    const plan = compact ? compactAdaptPlan(cap) : adaptPlan(cap);
    ADAPT.cap = cap;
    ADAPT.steps = resolutionSteps(cap, plan.steps, adaptSubNative);
    ADAPT.slow = ADAPT.fast = ADAPT.t0 = 0;
  }
  renderer.getSize(viewportSize);
  if (viewportSize.x !== w || viewportSize.y !== h || current !== pr ||
      canvas.width !== Math.floor(w*pr) || canvas.height !== Math.floor(h*pr)) resizeSurface(w, h, pr);
  else if (canvas.style.width !== w+'px' || canvas.style.height !== h+'px') {
    // Repair a stale CSS surface without reallocating a healthy buffer.
    canvas.style.width=w+'px';canvas.style.height=h+'px';
  }
  if (composer && (postWidth !== canvas.width || postHeight !== canvas.height)) {
    postWidth = canvas.width; postHeight = canvas.height;
    composer.setSize(postWidth, postHeight);
    composer.userData.fxaa?.material.uniforms.resolution.value.set(1 / postWidth, 1 / postHeight);
  }
  // point sprites scale with screen height AND field of view, so portrait (wide FOV) doesn't bloat particles
  fx.setScale(h * renderer.getPixelRatio() * 0.286 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), h, pr);
  // iOS sometimes scrolls the layout viewport (toolbars / keyboard); pin it back unless typing
  if (document.activeElement?.tagName !== 'INPUT') window.scrollTo(0, 0);
}
let resizeQueued = false, nextViewportCheck=0;
// Some mobile viewport recoveries omit the final resize event. Check
// only numeric sizes periodically during play, with no computed-layout
// read and no resize or graphics-quality change when already coherent.
function reconcileViewport(){
  if(!isMobile||resizeQueued||document.hidden||renderer.xr.isPresenting)return;
  const now=performance.now();if(now<nextViewportCheck)return;nextViewportCheck=now+250;
  const [w,h]=viewSize(),pr=renderer.getPixelRatio();renderer.getSize(viewportSize);
  if(viewportSize.x!==w||viewportSize.y!==h||
    canvas.style.width!==w+'px'||canvas.style.height!==h+'px'||
    canvas.width!==Math.floor(w*pr)||canvas.height!==Math.floor(h*pr))queueResize();
}
function queueResize() { if (resizeQueued) return; resizeQueued = true; requestAnimationFrame(() => { resizeQueued = false; onResize(); }); }
addEventListener('resize', queueResize);
addEventListener('orientationchange', () => { queueResize(); setTimeout(onResize, 250); setTimeout(onResize, 700); });
window.visualViewport?.addEventListener('resize', queueResize);
window.visualViewport?.addEventListener('scroll', queueResize);
document.addEventListener('focusout', () => setTimeout(onResize, 120));
onResize();
lastTarget.set(player.x, player.y + 4, player.z);
initHomeBoard(refreshTitleStorm);
addEventListener('pfp-renamed', refreshTitleStorm); // [v74] refresh Storm Hunt only while visible
// Keep title-shell and prepared-hull timings separate from the first real Harbor frame.
window.__pfpLoad = { titleShipMs: Math.round(titleHullBuiltAt) };
// Desktop can evaluate the PvP module on idle. Its controller, profile and
// room still wait for admission. ?prefetch=0 disables title prefetch.
// Warm the harbor graph in small batches. Desktops start the actual town
// and plaza decoders when idle on the title. Phones only warm the HTTP
// cache, at low priority, before Enter to limit peak graphics memory.
// Art is skipped on Save-Data / 2G-3G connections and stops the moment you leave the title (the loaders fetch whatever is left).
if (DOCK_ON && !appleTouchStartup && !/[?&]prefetch=0/.test(location.search)) setTimeout(() => (window.requestIdleCallback || ((f) => setTimeout(f, 1)))(() => {
  const net = navigator.connection || {}, slow = net.saveData || /(^|-)2g$|^3g$/.test(net.effectiveType || '');
  if (slow || document.hidden || game.state !== 'title' || pvpJoinPending || dock || dockLoading) return;
  if (warmDesktop()) { warmProceduralDeck(navigator.connection); loadPvpModule().catch(() => {}); }
  else hintHarborModule('js/pvp.js');
  // [v339 mobile-stability] phones: the ~140 modulepreloads go in batches of 12 per idle slice (one burst spiked fetch + compile memory on iOS)
  const previousHints = harborHints.size;
  warmDockEntry();
  let batch = 12 - (harborHints.size - previousHints);
  const todo = [];
  for (const m of HARBOR_MODULES) if (!harborHints.has(m)) todo.push(m);
  const step = () => {
    if (game.state !== 'title' || pvpJoinPending || dock || dockLoading || document.hidden) return;
    todo.splice(0, batch).forEach(hintHarborModule);
    batch = 12;
    if (todo.length) (window.requestIdleCallback || ((f) => setTimeout(f, 60)))(step, { timeout: 1500 });
  };
  step();
  if (slow || /[?&]warmart=0/.test(location.search)) return;
  if (warmDesktop() && prepareHarborArt()) return;
  const lo = quality === 'low' || isMobile, sfx2 = lo ? '_low' : '';
  const art = [`assets/island/town_kit${sfx2}.glb`, ...(/[?&]nature=0(&|$)/.test(location.search) ? [] : [`assets/island/nature_kit${sfx2}.glb`]), `assets/island/tex/lib${lo ? '_lo' : ''}.ktx2`, `assets/island/docks${sfx2}.glb`, `assets/island/battery${sfx2}.glb`];
  (async () => { for (const u of art) { if (game.state !== 'title' || pvpJoinPending || enteredAt != null || dock || dockLoading) return;
    try {
      const r = await fetch(u, { priority: 'low', credentials: 'same-origin' });
      // Fill the HTTP cache without copying the entire GLB to a JS buffer.
      if (r.ok && r.body?.pipeTo && typeof WritableStream !== 'undefined') await r.body.pipeTo(new WritableStream());
      else if (r.ok) await r.arrayBuffer();
    } catch {}
  } })();
}, { timeout: 600 }), warmDesktop() ? 0 : 450);
// r165 schedules its next animation callback *after* the callback returns.
// An uncaught transient deck exception therefore used to stop simulation and
// heartbeat permanently even though normal DOM events continued to work.
// Keep this retry bounded, only for a just-entered own wheel/deck.
{
  // Local diagnostic only when explicitly selected in the URL. Read mode
  // retrieves a previous capture after a reload, without instrumenting.
  const mode=new URLSearchParams(location.search).get('perfdiag')||'';
  if(mode==='1'||mode==='read')try{
    const {createPerfDiagnostic,installPerfDiagnostic}=await import('./perfDiagnostic.js');
    let storage;try{storage=localStorage;}catch{}
    const view=new THREE.Vector3();
    localPerf=createPerfDiagnostic({mode,storage,snapshot:()=>{
      camera.getWorldDirection(view);
      return {quality,mode:dock?.docking?.mode,gameT:game.t,kn:player?.speed*1.2,sail:player?.sail,
        snow:game.snow,parallel:renderer.extensions.has('KHR_parallel_shader_compile'),pr:renderer.getPixelRatio(),
        width:canvas.width,height:canvas.height,yaw:Math.atan2(view.x,view.z)*180/Math.PI,
        pitch:Math.asin(THREE.MathUtils.clamp(view.y,-1,1))*180/Math.PI,
        programs:renderer.info.programs?.length,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
        textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries};
    }});
    installPerfDiagnostic(renderer,localPerf);
    canvas.addEventListener('webglcontextlost',()=>localPerf.lost());
    addEventListener('pagehide',()=>localPerf.suspend());
    document.addEventListener('visibilitychange',()=>localPerf.suspend());
    const exportPerf=()=>{
      const blob=new Blob([JSON.stringify(localPerf.report(),null,2)],{type:'application/json'});
      const url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download='pirates-performance-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
    const button=()=>{const b=document.createElement('button');b.className='ghost';b.type='button';
      b.textContent='Export local performance report';b.title='Saves only bounded graphics and timing diagnostics; no upload';
      b.addEventListener('click',exportPerf);return b;};
    $('gfx-pause')?.after(button());
    $('btn-pvp')?.after(button());
  }catch(e){console.warn('[diagnostics] local capture unavailable',e);}
}
let perfCaptureWas=false;
let helmFrameErrors=0;
renderer.setAnimationLoop(() => {
  if(arrivalHardFailed)return;
  const capture=localPerf?.capturing&&game.state==='playing'&&!document.hidden;
  if(!capture&&perfCaptureWas)localPerf?.suspend();
  perfCaptureWas=!!capture;
  if(capture)localPerf.begin();
  try{frame();helmFrameErrors=0;}catch(error){
    if(capture)localPerf.failed(error?.name);
    if(entryPending()){failArrival('Drawing the first Harbor frame',error);return;}
    if(!glLost&&game.state==='playing'&&dock?.recoveringHelmCut&&helmFrameErrors<3){
      helmFrameErrors++;
      console.warn('[helm] deck frame interrupted',helmFrameErrors,error);
      if(helmFrameErrors===3){
        // Don't blindly retry failing code forever. Return to the same wheel;
        // no saved progress, movement receipt or graphics setting is altered.
        try{if(dock.recoverHelmCut()){banner('Deck view recovered','Try Exit Helm again.');return;}}catch(recovery){console.warn('[helm] recovery failed',recovery);}
        throw error;
      }
      return; // next animation callback, never replay this frame
    }
    throw error;
  }finally{if(capture)localPerf.end();}
});

// PWA: offline cache
// (skipped on portal CDNs: itch.io's html*.itch.zone (folder URLs 403, itch serves its own copy) and Newgrounds'
// uploads.ungrounded.net (one origin shared by every NG game), so no offline cache inside those iframes)
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !/(^|\.)(itch\.zone|ungrounded\.net|crazygames\.com)$/.test(location.hostname)) {
  // [v276 load-perf] BANKSY 12:01 PM "took forever to open": the worker's install (~4.4 MB shell) + art fill used to start mid-boot and fight the
  // game's own downloads; register only after the page has loaded and gone idle. &loadperf=0 = the old register-at-boot (and the old sw timing).
  const LP = !/[?&]loadperf=0(&|$)/.test(location.search), swUrl = (isMobile ? './sw.js?m=1' : './sw.js') + (LP ? '' : (isMobile ? '&' : '?') + 'lp=0');
  const swReg = () => navigator.serviceWorker.register(swUrl) /* [mobile-perf] ?m=1: the sw precaches only the light art */
    .then(r => { if (!r) return; console.log('[pwa] service worker ready, scope', r.scope);
      watchReleaseUpdate(r,{canUpdate:()=>!updatePageEntered&&game.state==='title'&&!pvpJoinPending&&!resumeBusy&&!anyModalOpen()&&
        !document.activeElement?.matches?.('input,textarea,select,[contenteditable=true]')&&
        document.documentElement.dataset.arrival==='title'&&document.documentElement.classList.contains('pfp-booted')&&!document.hidden});
      if (navigator.serviceWorker.controller && !r.installing && !r.waiting) r.update().catch(() => {}); return r; })
    .catch(e => console.warn('[pwa] sw failed', e));
  // A waiting worker stays dormant until all old game pages close or a
  // sole, fresh-title page explicitly requests a safe update.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) navigator.serviceWorker.getRegistration().then(r => r?.update()).catch(() => {});
  });
  if (!LP || navigator.serviceWorker.controller) swReg(); // returning visitors: the update check is cheap and keeps phones current
  else {
    // A first install downloads and verifies the whole app shell. A fixed
    // page-load timer could start that work while a new captain was still
    // waiting on admission, terrain, texture uploads and the first real draw.
    // Keep returning/update behavior above unchanged. A fresh page can install
    // on a long idle title or six seconds after its first completed play draw.
    let freshTimer=0,freshIdle=null,freshStarted=false,freshPlayableAt=null,freshEpoch=0,freshPaused=false;
    const nativeIdle=typeof window.requestIdleCallback==='function';
    function cancelFresh(){
      ++freshEpoch;
      clearTimeout(freshTimer);freshTimer=0;
      if(freshIdle!=null){
        if(nativeIdle)window.cancelIdleCallback?.(freshIdle);else clearTimeout(freshIdle);
        freshIdle=null;
      }
    }
    const scheduleFresh=(delay)=>{
      if(freshStarted||freshPaused)return;
      cancelFresh();
      const epoch=freshEpoch;
      freshTimer=setTimeout(()=>{
        if(epoch!==freshEpoch||freshStarted||freshPaused)return;
        freshTimer=0;
        const run=()=>{if(epoch===freshEpoch){freshIdle=null;tryFresh();}};
        freshIdle=nativeIdle?window.requestIdleCallback(run,{timeout:8000}):setTimeout(run,1);
      },Math.max(0,delay));
    };
    function tryFresh(){
      if(freshStarted||freshPaused||document.hidden)return;
      if(pvpJoinPending||dockLoading||entryPending()||arrivalHardFailed||
         document.documentElement.dataset.arrival==='failed'||
         (game.state!=='title'&&!window.__pfpPlayable)){scheduleFresh(2000);return;}
      const remaining=freshPlayableAt==null?0:6000-(performance.now()-freshPlayableAt);
      if(remaining>0){scheduleFresh(remaining);return;}
      freshStarted=true;cancelFresh();detachFresh();swReg();
    }
    function onFreshPlayable(){freshPlayableAt=performance.now();scheduleFresh(6000);}
    function onFreshVisibility(){
      if(document.hidden)cancelFresh();
      else if(!freshStarted)scheduleFresh(freshPlayableAt==null?20000:6000);
    }
    function onFreshHide(){freshPaused=true;cancelFresh();}
    function onFreshShow(e){
      if(!freshPaused&&!e.persisted)return;
      freshPaused=false;if(!freshStarted)scheduleFresh(freshPlayableAt==null?20000:6000);
    }
    function later(){if(freshPlayableAt==null)scheduleFresh(20000);}
    function detachFresh(){
      removeEventListener('pfp-playable',onFreshPlayable);
      document.removeEventListener('visibilitychange',onFreshVisibility);
      removeEventListener('pagehide',onFreshHide);
      removeEventListener('pageshow',onFreshShow);
      removeEventListener('load',later);
    }
    addEventListener('pfp-playable',onFreshPlayable,{once:true});
    document.addEventListener('visibilitychange',onFreshVisibility);
    addEventListener('pagehide',onFreshHide);
    addEventListener('pageshow',onFreshShow);
    if(document.readyState==='complete')later();else addEventListener('load',later,{once:true});
  }
}

// [Raul] ship upgrades: SHOP button (top HUD row) + shipwright overlay
initShop({ game, escorts, getPlayer: () => player, updateHud, sfx, camera, rebuildShip: syncRunShip, prebuildShips, previewBase: { mainSailMap: sailTex, flagMap: flagTex, quality } }); // [Raul] skin previews: classic sail/flag + quality // [Raul] upgrade visuals: camera + ship rebuild

// Debug / test hooks (harmless; the leaderboard can't trust the client anyway, see README)
initTutorial({ game }); // [tutorial] after initShop so the shop '?' button can be added
devHook('PFP_HEALTH', healthDrops); // [health drops] test hook
// [v96] quick-chat wheel: T / the 💬 button; arena callouts go over the realtime room (js/pvp.js), Waves + harbor stay local
initEmotes({ camera, getPlayer: () => player, canEmote: () => game.state === 'playing' && !document.documentElement.classList.contains('pvp-spec'),
  crewAvailable:()=>!!dock?.crewOrderAvailable?.(), crewMenu:()=>dock?.crewMenu?.(), crewOrder:order=>dock?.issueCrewOrder?.(order),
  send: (e) => { if (game.mode === 'pvp') pvp?.emote?.(e); }, foot: (e) => dock?.footEmote?.(e) || null }); // [Raul emotes] on land: body motion + bubble over the head
// [pvp] what js/pvp.js may touch in the game
const pvpCtx = { skullImg, scene, game, enemies, balls, loot, fx, sfx, get dock() { return dock; }, getPlayer: () => player, spawnEnemy, refitGuns, damage, floatShip, moveShip, getBall, freeBall, disposeShip, toLocal, popup, banner, updateHud,
  resetCamera, camera, controls, islands, joinBattle: () => { toTitle(); startPvp(); }, toTitle: () => toTitle(), moderatedToTitle: moderationToTitle, rebuildShip: (lv) => rebuildPlayerShip(lv), rebuildShipSkin: (lv) => rebuildPlayerShipSkin(lv), prebuildSkin: (lv, skin) => prebuildSkin(lv, { ...shipOpts(), skin }, skin), warmShip: (o) => (typeof renderer.compileAsync === 'function' ? compileShipForScene(renderer, o, camera, scene).catch(() => {}) : Promise.resolve()), get shipOpts() { return PLAYER_SHIP; } };
// [ultra] graphics menu (start page + pause): AUTO / LOW / HIGH / ULTRA (desktop only), saved on this device; a reload applies it
{
  const cur = gfxPick ? gfxPick : 'auto';
  const rawBuild = BUILD_VERSION || document.querySelector('meta[name="pfp-build"]')?.content || '';
  const buildLabel = /^v\d+$/.test(rawBuild) ? rawBuild + ' · ' : '';
  const opts = availableGraphics.map(id => [id,id.toUpperCase()]);
  for (const box of [$('gfx-title'), $('gfx-pause')]) {
    if (!box) continue;
    box.innerHTML = `<span class="label">GRAPHICS <small>${buildLabel}${FXQ.toUpperCase()}</small></span><span class="gfx-seg" role="radiogroup" aria-label="Graphics quality"></span><small class="gfx-note muted"></small>`;
    const seg = box.querySelector('.gfx-seg'), note = box.querySelector('.gfx-note');
    for (const [id, label] of opts) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.q = id; b.setAttribute('role', 'radio');
      b.title = id === 'ultra' ? 'ULTRA: highest detail, higher graphics load. Try HIGH or LOW if play feels choppy.' : (nativePhone || phoneModeAuto) ? (id === 'auto' ? (appleTouchStartup ? 'AUTO: compact iPhone/iPad graphics, up to 1.25× resolution.' : 'AUTO: selects a budget for your phone.') : id === 'low' ? 'LOW: reduces graphics load.' : 'HIGH: more detail; uses more memory.') : id === 'auto' ? `AUTO (now ${autoQ.toUpperCase()}; resolution stays maxed and only dips if FPS drops below 50)` : id.toUpperCase();
      b.classList.toggle('on', id === cur); b.setAttribute('aria-checked', id === cur);
      b.onclick = () => {
        try { id === 'auto' ? localStorage.removeItem(GFX_KEY) : localStorage.setItem(GFX_KEY, id); } catch {}
        box.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
        if (game.state === 'title') { note.textContent = 'applying…'; setTimeout(() => location.reload(), 150); }
        else { note.innerHTML = 'applies after a reload <button type="button" class="gfx-reload">RELOAD NOW</button>'; note.querySelector('.gfx-reload').onclick = () => location.reload(); }
      };
      seg.appendChild(b);
    }
    // Ordinary title and settings views show only the quality pills. Keep
    // a short explanation for actual recovery or an explicit URL override.
    if (box.id === 'gfx-pause' && ctxSafe) note.textContent = 'Temporary Low after graphics reset.';
    else if (box.id === 'gfx-pause' && qp) note.textContent = `Link overrides: ${qp.toUpperCase()}`;
  }
  {const box=$('meadow-pause');if(box){
    box.innerHTML='<span class="label">DYNAMIC GRASS</span><span class="gfx-seg" role="radiogroup" aria-label="Dynamic grass"></span><small class="gfx-note muted"></small>';
    const seg=box.querySelector('.gfx-seg'),note=box.querySelector('.gfx-note');
    const sync=()=>{for(const b of seg.querySelectorAll('button')){const selected=(b.dataset.grass==='on')===gfxFlags.meadow;b.classList.toggle('on',selected);b.setAttribute('aria-checked',String(selected));}};
    for(const id of ['off','on']){const b=document.createElement('button');b.type='button';b.dataset.grass=id;b.textContent=id.toUpperCase();b.setAttribute('role','radio');b.disabled=id==='on'&&!meadowSupported;
      b.onclick=()=>{gfxFlags.meadow=meadowSupported&&id==='on';try{gfxFlags.meadow?localStorage.setItem(MEADOW_KEY,'1'):localStorage.removeItem(MEADOW_KEY);}catch{}if(!gfxFlags.meadow)dock?.world?.foot?.hideMeadow?.();sync();};seg.appendChild(b);}
    note.textContent=meadowSupported?'Optional detailed grass nearby with softer distant coverage on dry land. Off reduces rendering load.':'Available on desktop High and Ultra only.';sync();
  }}
  // [v153] BANKSY: MINIMAP STYLE in settings: COLORED (default) or PAPER (the MAPS parchment look), saved on this device, applies at once
  { const box = $('map-style-pause'); if (box) { const cur = getMapStyle();
    box.innerHTML = '<span class="label">MINIMAP</span><span class="gfx-seg" role="radiogroup" aria-label="Minimap style"></span>';
    const seg = box.querySelector('.gfx-seg');
    for (const [id, { label }] of Object.entries(THEMES)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.ms = id; b.setAttribute('role', 'radio');
      b.classList.toggle('on', id === cur); b.setAttribute('aria-checked', id === cur);
      b.onclick = () => { setMapStyle(id); seg.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); };
      seg.appendChild(b); } } }
  try { wireHudHide({ isSpectating: () => !!pvp?.spectating, isTyping: () => document.documentElement.classList.contains('pfp-chat-open') }); } catch (e) { console.warn('[hud]', e); } // [gold-hud]
}
try { initHarborCard(); } catch (e) { console.warn('[harbor card]', e); }
// [security L] the full debug object only on a local dev server; the live game exposes a tiny facade (what uiProfile.js / portal.js / pvp.js read)
const pfpFacade = () => Object.freeze({ get dock() { return dock; }, get pvp() { return pvp ? pvp.publicApi || null : null; },
  game: Object.freeze({ get mode() { return game.mode; }, get state() { return game.state; }, set state(v) { if (v === 'playing' && game.state === 'paused') game.state = v; }, get wallet() { return game.wallet; }, set wallet(v) { if (typeof v === 'string' && v.length <= 44) game.wallet = v; } }) });
window.PFP = DEV ? { get dock() { return dock; }, islands, harborIsle, ULTRA, GFX_KEY, get pvp() { return pvp; }, game, get player() { return player; }, enemies, balls, loot, spawnEnemy, escorts, fire: playerFire, damage, startGame, gameOver, toTitle: () => toTitle(), quality, camera, controls, renderer, scene, wakes, ocean, sky, rain, rebuildShip: (lv) => rebuildPlayerShip(lv),
  skyCycle, setSkyPhase, clearSkyPhase, get skyPhase() { return skyPhase(); }, get skyName() { return phaseName(skyPhase()); } } : pfpFacade(); // [v112] + rebuildShip // [v343] + sky day/night API
// [v343] always expose a tiny sky override for Playwright / ?sky= (safe; no gameplay secrets)
window.__pfpSky = Object.freeze({ setPhase: setSkyPhase, clearPhase: clearSkyPhase, phase: () => skyPhase(), name: () => phaseName(skyPhase()), eval: (st) => evalSkyNow(st ?? (game.storm || 0)), cycle: skyCycle });
// [admin-menu] the owner Admin Menu (⚙ SETTINGS > 👑 ADMIN MENU, F8). Every player loads the tiny client half (server FREEZE / pocket refresh pokes);
// the panel itself only mounts when the SERVER says owner (admin_status). &admin=0 = off.
if (!/[?&]admin=0(&|$)/.test(location.search)) import('./adminMenu.js').then(m => m.initAdminMenu({ dock: () => dock, pvp: () => pvp, player: () => player, game, scene, camera, canvas: renderer.domElement })).catch(e => console.warn('[admin-menu]', e));

// ---------- [v339 mobile-stability] Harbor session auto-resume ----------
// BANKSY t1792u: iOS / Android reload a tab after a memory kill or a long trip to another app, and a WebGL loss used to reload too. sessionStorage
// survives exactly those reloads (one tab, same session) and is EMPTY on a fresh visit / new tab / every automated page.goto(), so this only ever
// brings back the tab that was already in the Harbor. Saved every ~2 s and on pagehide / hidden while you're in the Harbor; cleared by MAIN MENU,
// Storm Hunt, the arena / spectating, and logging out. ?noresume=1 = off.
var RESUME_KEY = 'pfp_harbor_resume_v1', RESUME_MAX_MS = 15 * 60 * 1000, RESUME_ON = !/[?&]noresume=1(?:&|$)/.test(location.search);
var resumeBusy = false, resumeT = 0, resumeOff = false; // var: hoisted (toTitle / the frame loop may touch these before this line runs)
function harborResumeClear() { try { sessionStorage.removeItem(RESUME_KEY); } catch {} }
function harborResumeRead() { try { const r = JSON.parse(sessionStorage.getItem(RESUME_KEY) || 'null'); return r && r.v === 1 && Date.now() - (r.ts || 0) < RESUME_MAX_MS ? r : null; } catch { return null; } }
function harborResumeSnap() {
  if (!RESUME_ON || !DOCK_ON || resumeBusy || game.mode !== 'pvp' || !pvp || !dock?.on) return null;
  if (pvp.where !== 'harbor' || pvp.spectating || !['playing', 'paused', 'shop'].includes(game.state)) return null;
  const inf = pvp.harborInfo?.() || {}, W = dock.walker?.w, onFoot = !!dock.onFoot && !dock.inHull && !dock.canoeing;
  const s = player;
  return { v: 1, ts: Date.now(), prefix: inf.prefix || '', copy: inf.copy | 0, code: inf.code || '', pirateName: (pvp.name || '').slice(0, 24), onFoot, inHull: !!dock.inHull,
    moored: dock.docking?.mode === 'docked', x: +(onFoot ? W?.x : s?.x) || 0, z: +(onFoot ? W?.z : s?.z) || 0, yaw: +(onFoot ? W?.yaw : s?.yaw) || 0 };
}
function harborResumeSave(force = false) {
  if (resumeBusy || resumeOff) return;
  try { if (sessionStorage.getItem('pfp_acct_bye')) { resumeOff = true; harborResumeClear(); return; } } catch {} // LOG OUT reload: start fresh
  const r = harborResumeSnap();
  if (r) { try { sessionStorage.setItem(RESUME_KEY, JSON.stringify(r)); } catch {} return; }
  // left the Harbor for the arena / spectate / Storm Hunt / title: forget it (but never while a boot-time resume is still running)
  if (!force && game.state !== 'title' && pvp && (pvp.where !== 'harbor' || pvp.spectating)) harborResumeClear();
}
function harborResumeTick() { const now = performance.now(); if (now - resumeT < 2000) return; resumeT = now; harborResumeSave(); }
addEventListener('pagehide', () => harborResumeSave(true));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') harborResumeSave(true); });
addEventListener('pfp-acct', (e) => { if (e.detail?.out) { resumeOff = true; harborResumeClear(); } }, true);
// [lowcrash] BANKSY Dec 7 11:28 AM "why does game auto start when go to website now" / "Don't have time to copy ca or log in or choose graphics
// the load just starts" (mobile): an iOS memory-kill reload brought the tab straight back into the Harbor, so a crash looped. Phones now keep the
// title (CA, log in, graphics) and the saved spot is used only when the player taps ENTER GAME themself. PC keeps the instant resume.
function harborResumeArm() {
  const r = RESUME_ON && PVP_ENABLED && DOCK_ON ? harborResumeRead() : null; if (!r) { harborResumeClear(); return; }
  const b = $('btn-pvp'); if (!b) return; const go = b.onclick; window.__pfpResume = { state: 'armed', r };
  b.onclick = (e) => { b.onclick = go; if (harborResumeRead()) harborResumeBoot(); else go?.call(b, e); };
}
async function harborResumeBoot() {
  const r = RESUME_ON && PVP_ENABLED && DOCK_ON ? harborResumeRead() : null;
  if (!r) { harborResumeClear(); return; }
  resumeBusy = true; window.__pfpResume = { state: 'start', r };
  const wait = async (f, ms) => { const t0 = performance.now(); while (performance.now() - t0 < ms) { try { if (f()) return true; } catch {} await new Promise(q => setTimeout(q, 120)); } return false; };
  try {
    await startPvp();
    if (!await wait(() => dock?.on, 90000)) throw new Error('harbor did not load');
    const go = $('pvp-entry-go'); if (go && !$('pvp-entry')?.classList.contains('hidden')) go.click(); // the name card: same name as before the reload
    await wait(() => $('pvp-entry')?.classList.contains('hidden'), 4000); $('pvp-entry')?.classList.add('hidden');
    try { const p = pvp.resumeServer?.(r); if (p?.then) await p; } catch (e) { console.warn('[resume] server', e); }
    await wait(() => dock.docking?.mode === 'docked', 6000);
    // [v347] t1826u: same Harbor server, but ALWAYS back aboard your ship at its berth (never the stuck spot ashore / in the hull)
    dock.applyResume?.(r); await wait(() => !dock.onFoot && !dock.inHull && dock.docking?.mode === 'docked', 4000);
    window.__pfpResume = { state: 'done', r, onFoot: !!dock.onFoot, inHull: !!dock.inHull };
    console.info('[resume] back in the harbor', r);
  } catch (e) { console.warn('[resume] failed', e); window.__pfpResume = { state: 'failed', r, err: String(e) }; harborResumeClear(); }
  finally { resumeBusy = false; }
}

// The title is a fully interactive DOM interface; its media is never awaited.
// Registration and the real Harbor admission / mooring flow are unchanged.
window.__pfpLoad.titleMs = Math.round(performance.now());
document.documentElement.classList.add('pfp-booted');
$('loading').classList.add('hidden');
arrivalState('title');
try { sessionStorage.removeItem('pfp_boot_retry'); } catch {}
setTimeout(() => harborResumeArm(), 0);
