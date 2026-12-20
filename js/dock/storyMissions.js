// [story-missions] BANKSY t388u/t389u (Nov 29): "How can we add more of a story line to pirate game? Missions like gta online" ->
// "Start those, for now make the npc pirate characters". ONE module, flag: STORY_ON (?story=0 = off, nothing built, no prompts).
// [chapters] Dec 7 2026 (BANKSY 2:21-2:32 AM "Top priority is getting quests ready" · "We will release more chapters over time" · "Make all
// skeleton raiders pilly" · "make sure the quests actually pay out"): the story is DATA in js/dock/chapters.js (chapters -> missions -> steps).
// This file is the engine: contacts, clue notes, step types (talk / dig / wager / deliver / sell / fight / search), the battery fight pit,
// the objective HUD, the optional map hint after 90 s stuck, the chapter log (future chapters read-only "coming soon"), and the payout.
//   CONTACTS = three PUMPFUN PIRATES NFT characters (the V7 player body through pirateFigure + gear + setBodyLook, exactly the way the casino
//   dealers are dressed: js/island/casino.js). Hair shape, tattoo and eye shape are the V7 body's own (never touched); only clothes,
//   accessories and skin / hair / eye COLOURS are set, picked from the NFT's traits (#325, #74, #100: the briefing card shows the real NFT).
//   No hook on any of them (none of the three NFTs has the hook arm). Lazy-built when the camera first comes near (LOD), idle clip,
//   a small collider, a nameplate, and a TALK prompt through the dock's own prompt list (world.footInteract, like the money-makers).
// Pay: every finished mission / board quest = 1,000 REAL Booty from the server (js/dock/questPay.js -> pvp isl_quest, live edge v99) + 1 idol
// shard through pfp-find -> inv_find with a per-mission spot. The voyage save is local to this device; the previous campaign snapshot is read-only.
import { COURSES, courseGate, courseBearing, createStoryCourse } from './storyCourse.js';
import { deviceXp } from '../deviceXp.js';
import { journalClues } from './storyJournal.js';
import { MOLE, t2w } from '../island/coast.js';
import { HUB_ON, hubState } from './questHub.js';
import { CHAPTERS, MISSIONS, nextMission, currentStep, advance, chapterLog, hintReady, HINT_AFTER_S, NPCS, stepOk, firstStep, missionTravelHint, stageLabel, restoreVoyage, createVoyageStorage } from './chapters.js';
import { createQuestPay, newReqId, payMessage, QUEST_BOOTY } from './questPay.js';
import { flushSave } from '../casino/engine.js';
import * as THREE from 'three';
import { createEnemies } from '../island/moneyMakers/enemies.js';
import { padActive, padGlyph, topLayer } from '../gamepad.js';

const Q = typeof location !== 'undefined' ? location.search : '';
export const STORY_ON = !/[?&]story=0(&|$)/.test(Q);
const DIG_ID = 'dig6';                     // the town shore dig site by the plaza (js/island/digSpots.js; position unchanged)
const ARENA = { x: 222, z: 226.5, r: 34 };   // the CANNON HEADLAND battery platform (harbor frame, flat dirt y 21): the ambush + the "don't run off" radius
const PIT = { x: 222, z: 226.5, r: 6.5 };  // the roped fight pit on the open east half of the platform (clear of the signal mast at 208,220, the magazine and the guns); the battery's own torch post (222,220) stands in its gap, like a gate torch
const RAIDERS = [[219, 230], [226, 229.5], [224.5, 223.5]];   // inside the pit (y 21)
const NEED = RAIDERS.length;

// harbor frame (x, z); face = the way they look when nobody is talking to them. Gear ids: js/pirateGear.js GEAR_RENDERS; colours are the
// 1-based SKIN / HAIR / EYE / CLOTH swatches there. NFT traits: /workspace/brand/listings.json (#325 dark skin, red coat, black beard, blue
// eyes, black hat · #74 white skin, tank, neon beard, eyepatch, blue eyes, black hat · #100 white skin, shirtless, blond beard, VR, black hat). No gear beards (BANKSY 4:45 PM): the V7 body's own painted beard (tinted by hairColor) is all they wear.
export const CONTACTS = [
  { id: 'redcoat', name: "CAP'N REDCOAT", role: 'HARBOR PLAZA', nft: 325, x: 270.5, z: 66.5, face: [-1, 0.12], letter: 'R',
    gear: { hat: 'tricorn', outfit: 'coat', outfitColor: 1, hairColor: 1, pants: 'classic_pants', boots: 'boots_cavalier', ears: 'earring_hoop' },
    look: { skinColor: 7, hairColor: 1, eyeColor: 4 } },   // NO gear beard on any contact (BANKSY 4:45 PM Nov 29: "Take off those extra beards"); his NFT laser beams are not drawn (no laser-eye item since v121; no VR on him): V7 blue eyes
  { id: 'ned', name: 'NEON NED', role: 'THE FENCE · HILL STREET', nft: 74, camSide: -1, x: 317.5, z: 61.6, face: [-1, 0.5], letter: 'N',
    gear: { hat: 'tricorn', outfit: 'tank', outfitColor: 11, eyes: 'eyepatch', hairColor: 8, pants: 'canvas_pants', boots: 'boots_classic' },
    look: { skinColor: 0, hairColor: 8, eyeColor: 4 },   // skin 0 = the V7 body's own painted (NFT white_skin) tone: a skin swatch also washed the teal pill tattoo on his right arm to skin colour
    // #74's patch is on HIS RIGHT eye (the viewer's left on the NFT; Raul's eyepatch item sits on the left eye): the same mesh, mirrored across the
    // head's centre line.
    fx: { patchMirror: true } },
  { id: 'goldie', name: 'GOLDIE', role: 'LOOKOUT · CANNON HEADLAND', nft: 100, x: 219.5, z: 212, face: [1, -0.25], letter: 'G',
    gear: { hat: 'tricorn', outfit: 'shirtless', eyes: 'laser', hairColor: 6, pants: 'sailor_trousers', boots: 'boots_sea' },   // eyes 'laser' = the VR GOGGLES (eyes_vr, v121)
    look: { skinColor: 0, hairColor: 6, eyeColor: 4 } },   // skin 0: as Ned (keeps the teal pill tattoo on his right arm)
];
const C = Object.fromEntries(CONTACTS.map(c => [c.id, c]));
for (const n of Object.values(NPCS)) if (!C[n.id]) C[n.id] = { ...n, x: 0, z: 0, virtual: true };   // [ch3+] card-only NPCs

// ---- BOARD QUESTS (repeatable location jobs, BANKSY t398u/t401u Nov 29: "they get a shard after each quest and 1000 booty"): data, one at a
// time, cycled forever. The two Nov 29 EXAMPLE placeholders are gone (Dec 7: "all I see ingame is example quest"); the story chapters come first.
// Entry: { id, place, fx, fz (FOOT frame) | hx, hz (harbor frame), r, giver, title, briefing, objective, pass }
export const QUESTS = [];
// per completion: 1 idol shard + 1,000 Booty. The shard goes through pfp-find -> inv_find with a per-mission spot (qst_<id>), no daily cap
// (BANKSY Dec 7 12:32 PM). Map shards still use jungle_shard_0..4 once a day (js/dock/idolShards.js). Booty: pvp isl_quest, js/dock/questPay.js.
export const QUEST_REWARD = { shards: 1, booty: QUEST_BOOTY, bootyPaid: true };
export const questShardSpot = (id) => /^[a-z0-9_]{2,28}$/.test(String(id)) ? 'qst_' + id : null;
export const IDOL_NEED = 21;                  // the altar (supabase/functions/pvp/invCatalog.ts IDOL_SHARDS = 21): the Skull Cave quest starts at 21 in the bag
const dayUTC = () => new Date().toISOString().slice(0, 10);   // the server's day (inv_find once-a-day keys)
const chLabel = (m) => m ? `CHAPTER ${m.chapterN} · ${m.chapterTitle}` : 'QUEST';
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtB = (n) => Math.round(+n || 0).toLocaleString('en-US');

const CSS = `
#story-obj{position:fixed;z-index:9;left:calc(var(--safe-l,0px) + 8px);top:100px;max-width:min(300px,58vw);display:none;pointer-events:auto;cursor:pointer;
  background:rgba(22,22,22,.86);border:1.5px solid #ffcd77;border-radius:12px;padding:4px 11px 5px 10px;color:#fff;font-family:'Just Another Hand',cursive;
  box-shadow:0 3px 12px rgba(0,0,0,.35);line-height:1.02;-webkit-tap-highlight-color:transparent;transition:opacity .25s}
#story-obj.on{display:block}
#story-obj .so-h{display:block;width:100%;background:none;border:0;padding:0;text-align:left;font:inherit;cursor:pointer;font-size:15px;letter-spacing:.06em;color:#ffcd77;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#story-obj button:focus-visible{outline:2px solid #fff;outline-offset:2px}
#story-obj .so-o{font-size:20px;letter-spacing:.02em;margin-top:1px}
#story-obj .so-o b{color:#ffcd3c;font-weight:400}#story-obj .so-o i{font-style:normal;color:#fff;background:#7b1515;border-radius:6px;padding:0 5px;margin-left:3px}
#story-obj .so-d{color:#ffcd77;font-size:16px;margin-left:4px;white-space:nowrap}
#story-obj.pulse{animation:soPulse 1s ease-in-out 3}@keyframes soPulse{50%{box-shadow:0 0 16px #ffcd3c;border-color:#fff}}
html.hud-hide #story-obj,html.pfp-inhull #story-obj{display:none!important}
@media (max-width:600px),(max-height:520px){#story-obj .so-h{font-size:13px}#story-obj .so-o{font-size:17px}#story-obj .so-d{font-size:14px}}
/* [shrink-missions] BANKSY t3087u/t3088u: − on the box shrinks it to a one-line MISSIONS ▸ pill; tap the pill to expand */
#story-obj:not(.shrunk){padding-right:38px}
#story-obj .so-min{position:absolute;top:1px;right:1px;width:34px;height:34px;padding:0;margin:0;border:0;border-radius:9px;background:transparent;color:#ffcd77;
  font:700 20px/1 system-ui,-apple-system,sans-serif;cursor:pointer;display:flex;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
#story-obj .so-min:hover,#story-obj .so-min:active{background:rgba(255,205,119,.18);color:#fff}
#story-obj .so-pill{display:none;font-size:16px;letter-spacing:.06em;color:#ffcd77;white-space:nowrap;line-height:1.15}
#story-obj .so-pill .so-px{color:#fff;margin-left:2px}
#story-obj.on.shrunk{padding:4px 12px 4px 11px;border-radius:999px;min-height:32px;box-sizing:border-box;display:flex;align-items:center}
#story-obj.shrunk .so-h,#story-obj.shrunk .so-o,#story-obj.shrunk .so-min{display:none}
#story-obj.shrunk .so-pill{display:block}
@media (max-width:600px),(max-height:520px){#story-obj .so-pill{font-size:14px}#story-obj:not(.shrunk){padding-right:36px}}
html.story-talk #seas-crowded-chip,html.story-talk #rotate-hint{visibility:hidden!important}
#story-card{position:fixed;inset:0;z-index:66;display:none;align-items:flex-end;justify-content:center;pointer-events:none;font-family:'Just Another Hand',cursive}
#story-card.on{display:flex}
#story-card .sc-in{pointer-events:auto;position:relative;display:flex;gap:14px;width:min(640px,96vw);margin:0 0 calc(var(--safe-b,0px) + 18px);background:#f1e2bd;
  background-image:radial-gradient(ellipse at 50% 0%,rgba(255,255,255,.35),transparent 60%),radial-gradient(ellipse at 50% 120%,rgba(90,50,25,.28),transparent 60%);
  border:4px solid #5a3219;border-radius:16px;box-shadow:0 10px 40px rgba(0,0,0,.6),inset 0 0 0 3px #c9a66b;color:#3a1c08;padding:12px 14px 12px;animation:scIn .35s cubic-bezier(.2,1.3,.4,1)}
@keyframes scIn{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
#story-card .sc-pf{flex:none;width:128px;text-align:center}
#story-card .sc-pf img{display:block;width:128px;height:128px;border-radius:12px;border:3px solid #5a3219;box-shadow:0 0 0 2px #c9a66b;object-fit:cover;background:#2a1a10}
#story-card .sc-pf .sc-nft{font-size:16px;color:#6b4a24;margin-top:3px;letter-spacing:.04em}
#story-card .sc-tx{flex:1 1 auto;min-width:0}
#story-card .sc-k{font-size:18px;color:#7b1515;letter-spacing:.08em}
#story-card .sc-n{font-size:34px;line-height:.95;color:#3a1c08}
#story-card .sc-n small{font-size:19px;color:#6b4a24;margin-left:6px}
#story-card .sc-t{margin:2px 0 0;font:400 30px/1 'Just Another Hand',cursive;color:#7b1515}
#story-card .sc-q{font-size:22px;line-height:1.08;margin:6px 0 6px;color:#3a1c08}
#story-card .sc-ob{font-size:20px;color:#3a1c08;background:rgba(255,250,235,.6);border:2px solid #b8935a;border-radius:10px;padding:3px 9px;margin:4px 0}
#story-card .sc-ob b{color:#7b1515;font-weight:400}
#story-card .sc-x{position:absolute;top:6px;right:8px;width:34px;height:34px;border:2px solid #b8935a;border-radius:50%;background:rgba(255,250,235,.7);color:#5a3219;font:20px/1 system-ui,sans-serif;cursor:pointer;padding:0}
#story-card .has-x .sc-k,#story-card .has-x .sc-n{padding-right:40px}
#story-card .sc-bt{display:flex;gap:8px;justify-content:flex-end;margin-top:8px;flex-wrap:wrap}
#story-card .sc-bt button{min-height:44px;min-width:110px;font:24px 'Just Another Hand',cursive;border:3px solid #161616;border-radius:10px;background:#ffcd77;color:#161616;cursor:pointer;padding:4px 14px 0}
#story-card .sc-bt button.primary{background:#7b1515;color:#ffcd77;border-color:#3a0808}
#story-card .sc-bt button kbd{font:inherit;font-size:17px;opacity:.75;margin-left:6px}
#story-card .sc-st{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0}#story-card .sc-st span{background:rgba(255,250,235,.6);border:2px solid #b8935a;border-radius:10px;padding:2px 10px;font-size:20px}
#story-card .sc-rw{font-size:21px;color:#3a1c08}#story-card .sc-rw b{color:#8a5a00;font-weight:400;font-size:26px}#story-card .sc-rw small{display:block;font-size:16px;color:#6b4a24}
@media (max-width:600px){#story-card .sc-in{gap:10px;padding:10px}#story-card .sc-pf{width:84px}#story-card .sc-pf img{width:84px;height:84px}#story-card .sc-n{font-size:28px}#story-card .sc-t{font-size:25px}#story-card .sc-q{font-size:19px}#story-card .sc-ob{font-size:17px}#story-card .sc-bt button{min-width:96px;font-size:22px}#story-card .sc-pf .sc-nft{font-size:14px}}
@media (max-height:520px) and (min-width:601px){#story-card{align-items:flex-end;justify-content:flex-end}#story-card .sc-in{width:min(600px,64vw);margin:0 calc(var(--safe-r,0px) + 10px) calc(var(--safe-b,0px) + 8px) 0;max-height:62vh;overflow:auto;padding:8px 12px;gap:10px}#story-card .sc-pf{width:64px}#story-card .sc-pf img{width:64px;height:64px}#story-card .sc-nft{font-size:12px}#story-card .sc-n{font-size:26px}#story-card .sc-t{font-size:23px}#story-card .sc-q{font-size:17px;margin:2px 0;line-height:1.05}#story-card .sc-ob{font-size:16px}#story-card .sc-bt{margin-top:2px}#story-card .sc-bt button{min-height:36px;font-size:20px}#story-card .sc-rw{font-size:18px}#story-card .sc-rw b{font-size:21px}#story-card .sc-rw small{font-size:13px}#story-card .sc-k{font-size:15px}}
#story-ban{position:fixed;left:50%;top:30%;transform:translate(-50%,-50%);z-index:71;pointer-events:none;text-align:center;font-family:'Just Another Hand',cursive;opacity:0;transition:opacity .35s;white-space:nowrap}
#story-ban.on{opacity:1}
#story-ban .sb-t{font-size:clamp(46px,9vw,92px);line-height:.9;color:#ffcd3c;text-shadow:0 3px 0 #5a3219,0 0 24px rgba(0,0,0,.7);letter-spacing:.03em}
#story-ban.fail .sb-t{color:#ff4a3a;text-shadow:0 3px 0 #3a0808,0 0 24px rgba(0,0,0,.7)}
#story-ban .sb-s{font-size:clamp(20px,3.6vw,30px);color:#fff;text-shadow:0 2px 4px #000;margin-top:2px}
#story-ban .sb-r{display:inline-block;height:3px;width:min(440px,70vw);background:linear-gradient(90deg,transparent,#ffcd77,transparent);margin:6px 0 4px}
#story-card .sc-note{position:relative;margin:6px 0;padding:10px 14px 12px;background:#e9d6a8;background-image:radial-gradient(ellipse at 30% 20%,rgba(255,255,255,.35),transparent 55%),radial-gradient(ellipse at 80% 90%,rgba(90,50,25,.25),transparent 60%);
  border:2px dashed #8a6a3a;border-radius:4px 10px 6px 12px;box-shadow:inset 0 0 18px rgba(90,50,25,.35);transform:rotate(-.6deg);font-size:23px;line-height:1.12;color:#2a1406}
#story-card .sc-note.map{border-style:solid;clip-path:polygon(0 4%,7% 0,22% 3%,40% 0,61% 4%,80% 1%,100% 5%,98% 30%,100% 62%,97% 100%,70% 96%,45% 100%,20% 97%,0 100%,2% 70%,0 40%)}
#story-card .sc-note .nk{display:block;font-size:16px;letter-spacing:.1em;color:#7b1515;margin-bottom:2px}
#story-card .sc-note b{color:#7b1515;font-weight:400}
#story-card .sc-log{margin:6px 0 2px;border-top:2px solid #b8935a;padding-top:4px;font-size:18px;color:#3a1c08}
#story-card .sc-journal{margin:8px 0;color:#3a1c08;border:1px solid #b8935a;border-radius:6px;padding:5px 8px}
#story-card .sc-journal summary{cursor:pointer;font-size:18px;color:#652e13}
#story-card .sc-journal ol{max-height:24vh;overflow:auto;margin:6px 0;padding:0 10px 0 22px}
#story-card .sc-journal li{margin:0 0 8px}#story-card .sc-journal small{display:block}
#story-card .sc-log div{display:flex;gap:6px;align-items:baseline;line-height:1.1}#story-card .sc-log .soon{opacity:.62}#story-card .sc-log small{font-size:15px;color:#6b4a24}
@media (max-width:600px){#story-card .sc-note{font-size:19px;padding:8px 10px}#story-card .sc-log{font-size:15px}}
#story-card .sc-in{box-sizing:border-box;max-height:calc(100dvh - var(--safe-b,0px) - var(--safe-t,0px) - 28px);overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y}
#story-card .sc-bt{position:sticky;bottom:0;padding-block:5px 2px;background:#eddeb9;z-index:1}
#story-card .sc-log summary{cursor:pointer;color:#652e13}
#story-card .sc-log div{flex-wrap:wrap}
#story-card .sc-bt button:focus-visible,#story-card summary:focus-visible{outline:3px solid #09737a;outline-offset:2px}
#story-card .sc-bt .sc-cancel{background:transparent;border:0;color:#7b1515;font-size:18px;min-width:0;margin-right:auto}
#story-card .sc-stage{display:flex;align-items:center;gap:6px;color:#62381c;font:700 12px/1.4 system-ui,sans-serif;letter-spacing:.06em;margin-block:5px}
#story-card .sc-stage span{height:5px;flex:1;border-radius:4px;background:#5a32192c}
#story-card .sc-stage span.past{background:#226555}#story-card .sc-stage span.now{background:#9e3418}
#story-ban{width:min(92vw,800px);white-space:normal}#story-ban .sb-s{line-height:1}
@media(max-width:480px){#story-card .sc-in{display:block}#story-card .sc-pf{float:left;width:52px;margin-right:10px}#story-card .sc-pf img{width:48px;height:48px}#story-card .sc-nft{display:none}#story-card .sc-n small{display:block}#story-card .sc-t{clear:both;padding-top:6px}#story-card .sc-bt{gap:4px}#story-card .sc-bt button{padding-inline:8px;min-height:44px}#story-card .sc-bt button:not(.sc-cancel){flex:1 1 auto}}
`;

export function createStory({ scene, camera = null, world, layout, walker, pirate, battle, toast, inventory = () => null, shards = () => null, pvp = () => null, sfx = null, low = false, now = () => performance.now() / 1000, ship = () => null, isOn = () => true, onFoot = () => true, treasure = null, isWinter = () => false }) {
  if (!STORY_ON) return null;
  const storage = createVoyageStorage();
  const st = load();
  let revision = 0, clueTimer = 0;
  // Invalidate old dig animations, choice callbacks and fight timers even if
  // the player cancels and immediately restarts the same mission.
  function afterStep(ms, fn) {
    const id = revision;
    return setTimeout(() => { if (id === revision) fn(); }, ms);
  }
  function invalidateStep() {
    revision++;
    clearTimeout(clueTimer);
    digging = false;
  }
  const root = new THREE.Group(); root.name = 'story_missions'; scene.add(root);
  const courseRun = createStoryCourse(THREE, root, (x, z) => world.water?.(x, z));
  const _v = new THREE.Vector3();
  // Mission-only wreck buoy, no collider/loot. Keep the existing lighthouse beam
  // and real weather alone; the red lantern stays identifiable in fog and daylight.
  let wreckBuoy = null, signalBoard = null;
  const wreckPos = layout?.footToHarbor?.(...t2w(MOLE.lx + 18, MOLE.lz1 + 54));
  function drawWreckBuoy(show, W, seconds) {
    const lit = show && wreckPos && Math.hypot(W.x - wreckPos[0], W.z - wreckPos[1]) < 106;
    if (!lit) { if (wreckBuoy) wreckBuoy.visible = false; return; }
    const y = world.water?.(...wreckPos);
    if (y == null) { if (wreckBuoy) wreckBuoy.visible = false; return; }
    if (!wreckBuoy) {
      wreckBuoy = new THREE.Group(); wreckBuoy.name = 'armada_wreck_buoy'; root.add(wreckBuoy);
      const buoy = new THREE.Mesh(new THREE.CylinderGeometry(.51, .7, .7, 8), new THREE.MeshLambertMaterial({ color: 0xa32e24 }));
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, 2.15, 6), new THREE.MeshLambertMaterial({ color: 0x66412b }));
      const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(.52), new THREE.MeshBasicMaterial({ color: 0xff6945, fog: false, toneMapped: false }));
      buoy.position.y = .22; pole.position.y = 1.25; lamp.position.y = 2.45;
      wreckBuoy.add(buoy, pole, lamp);
    }
    wreckBuoy.position.set(wreckPos[0], y, wreckPos[1]);
    wreckBuoy.rotation.z = 0.09 * Math.sin(seconds * 1.8);
    wreckBuoy.visible = true;
  }
  const causewayLight = world.lighthouse?.byId?.('lighthouse') ?? null;
  function drawSignalBoard(sp) {
    if (!sp?.gallery) { if (signalBoard) signalBoard.visible = false; return; }
    if (!signalBoard) {
      // A shallow plate mounted inward of the landing, never a new obstruction.
      signalBoard = new THREE.Group(); signalBoard.name = 'armada_signal_board'; root.add(signalBoard);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(.88, .56, .14), new THREE.MeshLambertMaterial({ color: 0x6c462c }));
      const order = new THREE.Mesh(new THREE.PlaneGeometry(.65, .43), new THREE.MeshLambertMaterial({ color: 0xdfc597 }));
      const seal = new THREE.Mesh(new THREE.CircleGeometry(.067, 8), new THREE.MeshBasicMaterial({ color: 0x9b211e }));
      order.position.z = .073; seal.position.set(.19, -.12, .075);
      signalBoard.add(plate, order, seal);
      const b = causewayLight.base, dx = b.x - sp.x, dz = b.z - sp.z, n = Math.hypot(dx, dz) || 1;
      signalBoard.position.set(sp.x - .75 * dx / n, sp.y + 1.15, sp.z - .75 * dz / n);
      signalBoard.rotation.y = Math.atan2(dx, dz);
    }
    signalBoard.visible = true;
  }
  const onGallery = W => causewayLight?.surface(W.x, W.z, W.y)?.kind === 'gallery';

  // ---------------- contacts ----------------
  const LOD_FAR = low ? 70 : 95;
  // Redcoat keeps his existing coat, identity, talk anchor and animation.
  // Dress only this native figure; the weather switch never edits player gear.
  let redcoatWinter, redcoatDress;
  function redcoatWardrobe(c, winter) {
    return { ...c.gear, ...c.look, hat: winter ? 'santa_hat' : c.gear.hat };
  }
  for (const c of CONTACTS) {
    const g = new THREE.Group(); g.name = 'story_contact_' + c.id; const y = world.ground(c.x, c.z); g.position.set(c.x, y, c.z);
    c.rest = Math.atan2(c.face[0], c.face[1]); c.yaw = c.rest; g.rotation.y = c.rest; c.y = y; c.g = g; root.add(g);
    const lod = new THREE.LOD(); lod.name = 'story_contact_lod'; const near = new THREE.Group(); lod.addLevel(near, 0); lod.addLevel(new THREE.Group(), LOD_FAR); g.add(lod);
    c.near = near; let started = false; const upd = lod.update.bind(lod);
    lod.update = (cam) => { upd(cam); if (!started && lod.getCurrentLevel() === 0) { started = true; build(c); } };
    const plate = nameplate(c); plate.position.y = 2.42; plate.visible = false; g.add(plate); c.plate = plate;
    const fx = Math.sin(c.rest), fz = Math.cos(c.rest);
    c.q = { id: 'story_' + c.id, kind: 'story', story: c.id, x: c.x + fx * 1.05, z: c.z + fz * 1.05, r: 2.7, mapHidden: true, used: false, src: { hidden: () => !!cardOpen }, get label() { return talkLabel(c); } };
    world.footInteract.push(c.q);
  }
  function build(c) {
    return Promise.all([import('../pirates.js'), import('../pirateGear.js')]).then(([{ pirateFigure }, { setBodyLook, applyGear }]) => {
      const redcoat = c.id === 'redcoat';
      if (redcoat) { redcoatWinter = !!isWinter(); redcoatDress = applyGear; }
      const gear = redcoat && redcoatWinter ? redcoatWardrobe(c, true) : { ...c.gear };
      const fig = pirateFigure({ low, height: 1.8, female: false, clip: 'idle', gear,
        onReady: (p) => { c.p = p; try { setBodyLook(p, c.look); } catch (e) { console.warn('[story] look', e); } } });
      fig.name = 'story_contact_v7'; c.near.add(fig); c.fig = fig;
    }).catch(e => console.warn('[story] contact', c.id, e));
  }
  // post-dress fix on an EQUIPPED item mesh (its shape is never changed: a mirror copy on a per-contact clone)
  function fxTick(c) { const it = c.p?.items; if (!it || !c.fx) return;
    const pe = it.eyes?.obj; if (c.fx.patchMirror && pe && pe !== c._patch) { c._patch = pe; try { mirrorX(pe); } catch (e) { console.warn('[story] patch', e); } }
  }
  function mirrorX(obj) { obj.traverse((o) => { if (!o.isMesh) return; const g = o.geometry.clone(), P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) { P.setX(i, -P.getX(i)); if (N) N.setX(i, -N.getX(i)); } P.needsUpdate = true; if (N) N.needsUpdate = true;
    if (g.index) { const I = g.index.array.slice(); for (let i = 0; i + 2 < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } g.setIndex(new THREE.BufferAttribute(I, 1)); }
    else for (const k in g.attributes) { const A = g.attributes[k], n = A.itemSize; for (let i = 0; i + 2 < A.count; i += 3) for (let j = 0; j < n; j++) { const a = A.array[(i + 1) * n + j]; A.array[(i + 1) * n + j] = A.array[(i + 2) * n + j]; A.array[(i + 2) * n + j] = a; } A.needsUpdate = true; }
    g.computeBoundingSphere(); g.computeBoundingBox(); o.geometry = g; }); }
  // small round colliders so you walk up to them, not through them (world.blocked is read live by the walker + the PvE AI)
  const baseBlocked = world.blocked;
  world.blocked = (x, z, px, pz) => { for (const c of CONTACTS) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < 0.36) return true; } return baseBlocked(x, z, px, pz); };

  function nameplate(c) {
    const w = 512, h = 128, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(1.45, 1.45 * h / w, 1); s.renderOrder = 8;
    const draw = () => { const g = cv.getContext('2d'); g.clearRect(0, 0, w, h);
      g.fillStyle = 'rgba(22,22,22,.84)'; g.beginPath(); g.roundRect ? g.roundRect(6, 8, w - 12, h - 16, 26) : g.rect(6, 8, w - 12, h - 16); g.fill(); g.lineWidth = 4; g.strokeStyle = '#ffcd77'; g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffcd77'; g.font = '62px "Just Another Hand", cursive'; g.fillText(c.name, w / 2, 50);
      g.fillStyle = '#e8d8b0'; g.font = '34px "Just Another Hand", cursive'; g.fillText(c.role, w / 2, 94); t.needsUpdate = true; };
    draw(); document.fonts?.load?.('40px "Just Another Hand"').then(draw).catch(() => {}); return s;
  }

  // ---------------- world beacon (the current objective) ----------------
  const bc = new THREE.Group(); bc.name = 'story_beacon'; bc.visible = false; root.add(bc);
  const gold = new THREE.MeshBasicMaterial({ color: 0xffcd3c, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
  const ringM = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.9, 40), gold); ringM.rotation.x = -Math.PI / 2; ringM.position.y = 0.08; ringM.renderOrder = 2; bc.add(ringM);
  const beamTex = (() => { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128; const g = cv.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,205,60,0)'); gr.addColorStop(0.6, 'rgba(255,205,60,.35)'); gr.addColorStop(1, 'rgba(255,205,60,.75)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.2, 22, 20, 1, true), new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  beam.position.y = 11; bc.add(beam);
  const chev = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.48, 4), new THREE.MeshBasicMaterial({ color: 0xffcd3c })); chev.rotation.x = Math.PI; chev.position.y = 3.1; bc.add(chev);
  const chevEdge = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.56, 4), new THREE.MeshBasicMaterial({ color: 0x161616, side: THREE.BackSide })); chev.add(chevEdge);

  // ---------------- the fight pit (M3): a roped pirate pit, painted + scuffed into the battery floor ----------------
  const pit = new THREE.Group(); pit.name = 'story_pit'; pit.visible = false; root.add(pit); const torches = [], posts = [];
  { const y0 = world.ground(PIT.x, PIT.z); pit.position.set(PIT.x, y0, PIT.z);
    const S = low ? 256 : 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), R = S / 2, k = S / (PIT.r * 2 + 1.6);   // px per metre
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const dirt = g.createRadialGradient(R, R, 0, R, R, R); dirt.addColorStop(0, 'rgba(38,26,16,.42)'); dirt.addColorStop(0.78, 'rgba(38,26,16,.30)'); dirt.addColorStop(0.92, 'rgba(38,26,16,.12)'); dirt.addColorStop(1, 'rgba(38,26,16,0)');
    g.fillStyle = dirt; g.fillRect(0, 0, S, S);
    g.lineCap = 'round'; for (let i = 0; i < 70; i++) { const a = rnd() * 6.283, r0 = rnd() * PIT.r * k * 0.9, l = (0.4 + rnd() * 1.4) * k; g.strokeStyle = `rgba(${rnd() < 0.5 ? '22,14,8' : '120,96,70'},${0.12 + rnd() * 0.18})`; g.lineWidth = 1 + rnd() * 2.5 * (S / 512);
      g.beginPath(); g.arc(R, R, r0, a, a + l / Math.max(8, r0)); g.stroke(); }   // boot scuffs, round the ring
    const ringR = (PIT.r - 0.35) * k; for (const [rr, lw] of [[ringR, 9], [ringR - 16 * S / 512, 3.5]]) { g.lineWidth = lw * S / 512; for (let a = 0; a < 6.283; a += 0.05) { const al = 0.55 + rnd() * 0.35; if (rnd() < 0.12) continue;   // worn paint
      g.strokeStyle = `rgba(236,224,190,${al})`; g.beginPath(); g.arc(R, R, rr + (rnd() - 0.5) * 2, a, a + 0.055); g.stroke(); } }
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, r1 = ringR + 8 * S / 512, r2 = ringR + 20 * S / 512; g.strokeStyle = 'rgba(236,224,190,.6)'; g.lineWidth = 3 * S / 512; g.beginPath(); g.moveTo(R + Math.cos(a) * r1, R + Math.sin(a) * r1); g.lineTo(R + Math.cos(a) * r2, R + Math.sin(a) * r2); g.stroke(); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const crest = new Image();
    crest.onload = () => {
      g.save(); g.globalAlpha = .76;
      g.drawImage(crest,R-S*.165,R-S*.165,S*.33,S*.33);
      g.restore(); tex.needsUpdate = true;
    };
    crest.src = 'assets/skull_transparent.png';
    const dec = new THREE.Mesh(new THREE.PlaneGeometry(PIT.r * 2 + 1.6, PIT.r * 2 + 1.6), new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    dec.rotation.x = -Math.PI / 2; dec.position.y = 0.03; dec.renderOrder = 1; pit.add(dec);
    // 12 posts with a sagging double rope; the gap faces Goldie (the way you walk in); 4 torch posts
    const wood = new THREE.MeshLambertMaterial({ color: 0x6b4a2b }), iron = new THREE.MeshLambertMaterial({ color: 0x2a2622 }), rope = new THREE.MeshLambertMaterial({ color: 0xb89a62 });
    const N = 12, toG = Math.atan2(C.goldie.x - PIT.x, C.goldie.z - PIT.z), a0 = toG - Math.PI / N, pr = PIT.r, postG = new THREE.CylinderGeometry(0.07, 0.095, 1.1, 6), bandG = new THREE.CylinderGeometry(0.1, 0.1, 0.06, 6);
    const fl = (() => { const c2 = document.createElement('canvas'); c2.width = c2.height = 64; const q = c2.getContext('2d'), gr = q.createRadialGradient(32, 38, 2, 32, 34, 30); gr.addColorStop(0, 'rgba(255,240,180,1)'); gr.addColorStop(0.35, 'rgba(255,160,40,.9)'); gr.addColorStop(1, 'rgba(255,80,0,0)'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c2); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const P = []; for (let i = 0; i < N; i++) { const a = a0 + i / N * 6.283, x = Math.sin(a) * pr, z = Math.cos(a) * pr, y = world.ground(PIT.x + x, PIT.z + z) - y0; P.push(new THREE.Vector3(x, y, z));
      const pg = new THREE.Group(); pg.position.set(x, y, z); pit.add(pg); posts.push(pg);   // one post (+ its torch): hidden while the camera is right on it
      const post = new THREE.Mesh(postG, wood); post.position.y = 0.5; post.rotation.z = (i % 2 ? 0.04 : -0.03); pg.add(post); const band = new THREE.Mesh(bandG, iron); band.position.y = 0.86; pg.add(band);
      if (i % 3 === 1) { const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.07, 0.14, 7), iron); bowl.position.y = 1.12; pg.add(bowl);
        const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: fl, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); f.position.y = 1.38; f.scale.set(0.5, 0.62, 1); pg.add(f); torches.push(f); } }
    for (let i = 1; i < N; i++) { const A = P[i], B = P[(i + 1) % N]; if ((i + 1) % N === 0) continue;   // segment 0 (post 0 -> 1) = the gap toward Goldie
      for (const [h, sag] of [[0.84, 0.16], [0.46, 0.1]]) { const p1 = A.clone(), p2 = B.clone(); p1.y += h; p2.y += h; const m = p1.clone().lerp(p2, 0.5); m.y -= sag;
        const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p1, m, p2), 8, 0.032, 5, false), rope); pit.add(t); } }
    pit.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } }); }

  // ---------------- PvE (the battery fight): the money-makers' enemy kit, our own instance + tag. Raiders = Pilly raiders (enemies.js) ----------------
  const pve = createEnemies({ root, low, ground: (x, z) => world.ground(x, z), blocked: (x, z) => world.blocked(x, z),
    me: () => { const W = walker.w; return { x: W.x, z: W.z, alive: onFoot() && W.active && !(battle?.me?.down > 0) }; }, hurt: (n) => hurt(n) });
  let pveWrap = null;
  function wrapPve() { const base = globalThis.PFP_PVE; if (base?.__story) return;
    pveWrap = { __story: true, base,
      sword: (W, f, S) => { let a = false; try { a = !!base?.sword?.(W, f, S); } catch {} return pve.sword(W, f, S) || a; },
      shot: (x, z, f, best, dmg) => { const m = pve.shot(x, z, f, best, dmg); if (m) return m; try { return base?.shot?.(x, z, f, best, dmg) || null; } catch { return null; } },
      get list() { return [...(base?.list || []), ...pve.list]; } };
    globalThis.PFP_PVE = pveWrap;
    // the whole harbor is the Island Safe Zone (weapons auto-holster): while the fight runs, the pit counts as a sword pad (js/onfoot/battle.js
    // zoneAt hook) so your blade comes out inside the ropes and swings reach the raiders; PvP damage stays off there (Safe Zone rules)
    globalThis.PFP_STORY_PIT = (x, z) => !!st.fight && Math.hypot(x - PIT.x, z - PIT.z) < PIT.r + 0.4; }
  function unwrapPve() { if (globalThis.PFP_PVE === pveWrap && pveWrap) globalThis.PFP_PVE = pveWrap.base; pveWrap = null; try { delete globalThis.PFP_STORY_PIT; } catch {} }
  function hurt(n) { const me = battle?.me; if (!me || !st.fight || me.down > 0 || (me.guard || 0) > 0) return;
    me.hp = Math.max(0, (me.hp ?? 100) - n); me.lastHitT = performance.now() / 1000; try { sfx?.playerHit?.(0.6); } catch {}
    if (me.hp <= 0) { me.hp = 100; me.guard = 3; fail('THE RAIDERS OVERWHELMED YOU'); } }
  addEventListener('pfp-pve-kill', (e) => { if (e.detail?.tag !== 'story' || !st.fight) return; const S = currentStep(st.ch); const need = S?.s?.n || NEED;
    st.ch.kills = (st.ch.kills | 0) + 1; st.kos = (st.kos | 0) + 1; save(); hudSig = '';
    const SS = S?.s; if (Array.isArray(SS?.waves)) { if (st.ch.kills < SS.waves[st.ch.wave | 0]) return toast(`⚔️ DOWN · ${st.ch.kills}/${SS.waves[st.ch.wave | 0]}`, 1100);
      if ((st.ch.wave | 0) < SS.waves.length - 1) { const nw = (st.ch.wave | 0) + 1; return afterStep(1400, () => { if (st.fight) spawnWave(nw); }); } st.ch.kills = need; }
    if (st.ch.kills >= need) { afterStep(900, () => { if (!st.fight) return; st.fight = false; unwrapPve(); banner('BATTERY HELD', 'the Blackwake raiders are running', 2400); stepDone(); }); }
    else toast(`⚔️ RAIDER DOWN · ${st.ch.kills}/${need}`, 1200); });
  // [ch3+] phases: waves [n, …] (raiders), the last wave may be a boss (one big-HP Pilly captain). Always the battery pit (known-good ground).
  function fightNeed(s) { return Array.isArray(s?.waves) ? s.waves[st.ch.wave | 0] : s?.n || NEED; }
  function spawnWave(w) { const S = step(), s = S?.s || {}; st.ch.wave = w; st.ch.kills = 0; const n = Array.isArray(s.waves) ? s.waves[w] : RAIDERS.length;
    const boss = s.boss && Array.isArray(s.waves) && w === s.waves.length - 1;
    for (let i = 0; i < n; i++) { const [x0, z0] = RAIDERS[i % RAIDERS.length], j = Math.floor(i / RAIDERS.length) * 1.2; const e = pve.spawn('raider', x0 + j, z0 - j, { tag: 'story', home: [PIT.x, PIT.z], leash: PIT.r - 4, aggro: 30, hp: boss ? (s.boss.hp || 160) : (s.hp || 40) }); if (e) e.cool = 1.2 + Math.random() * 0.8; }
    if (w > 0) { banner(boss ? (s.boss.name || 'THE CAPTAIN') : `PHASE ${w + 1}`, boss ? 'he draws his cutlass' : 'more of them over the wall', 2000); pulse(); } }
  function startFight() {
    pve.clear('story'); st.ch.kills = 0; st.fight = true; st.fightT = performance.now();
    spawnWave(0);
    wrapPve(); save(); hudSig = ''; pulse(); toast('⚔️ BLACKWAKE RAIDERS IN THE PIT!<br><small>step inside the ropes · your blade comes out · ' + (matchMedia('(pointer:coarse)').matches ? 'tap SWING' : 'R or click to swing') + '</small>', 2600);
  }

  // ---------------- state ----------------
  function load() { const s = storage.read() || { v: 1, retries: 0, kos: 0, greeted: false };
    const ch = s.ch && typeof s.ch === 'object' ? s.ch : {};   // the Nov 29 step machine (s.step) is retired: its chapter text was rewritten
    s.ch = restoreVoyage({ voyage: ch.voyage, gates: Math.max(0, ch.gates | 0), done: Array.isArray(ch.done) ? ch.done.filter(id => MISSIONS.some(m => m.id === id)) : [], cur: MISSIONS.some(m => m.id === ch.cur) ? ch.cur : null, s: ch.s | 0,
      since: ch.since || 0, hint: !!ch.hint, carry: !!ch.carry, drop: ch.drop || null, wager: ch.wager | 0, kills: ch.kills | 0, t0: ch.t0 || 0, hinted: !!ch.hinted,
      flags: ch.flags && typeof ch.flags === 'object' ? ch.flags : {}, got: Array.isArray(ch.got) ? ch.got : [], mg: ch.mg | 0,
      ret: !!ch.ret, close: CHAPTERS.some(c => c.id === ch.close) ? ch.close : null,
      prestige: Number.isFinite(+ch.prestige) ? Math.max(0, Math.min(100, +ch.prestige)) : null });
    const active = currentStep(s.ch)?.s;
    if (!courseGate(active?.course, s.ch.gates)) s.ch.gates = 0;
    if (s.ch.cur && !currentStep(s.ch)) { s.ch.cur = null; s.ch.s = 0; }
    s.fight = false;   // a fight never resumes half-way: talk to the lookout again
    s.lq = { cur: null, i: 0, day: '', paid: 0, n: 0, ...(s.lq || {}) }; s.cave = { on: false, phase: 'cave', ...(s.cave || {}) }; return s; }
  function save(progress = true) { storage.write({ ch: st.ch, retries: st.retries | 0, kos: st.kos | 0, greeted: !!st.greeted, lq: st.lq, cave: st.cave }, progress); }

  // ---------------- UI: objective HUD, briefing card, banners ----------------
  const css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css);
  const obj = document.createElement('div'); obj.id = 'story-obj'; obj.setAttribute('role', 'status'); obj.innerHTML = '<button type="button" class="so-h" title="Open mission log"></button><div class="so-o"></div><button type="button" class="so-min" aria-label="Shrink missions" aria-expanded="true" title="Shrink missions">▾</button><div class="so-pill">📜 MISSIONS <span class="so-px">▸</span></div>'; document.body.appendChild(obj);
  // [shrink-missions] BANKSY t3087u/t3088u: shrink the top-left mission box to a one-line MISSIONS ▸ pill; remembered in localStorage
  const SHRINK_KEY = 'pfp_missions_shrunk_v1', minBtn = obj.querySelector('.so-min');
  let shrunk = false; try { shrunk = localStorage.getItem(SHRINK_KEY) === '1'; } catch {}
  function applyShrink() { obj.classList.toggle('shrunk', shrunk); minBtn.setAttribute('aria-expanded', String(!shrunk));
    obj.setAttribute('aria-label', shrunk ? 'Missions shrunk: tap to expand' : 'Missions');
    if (shrunk) { obj.setAttribute('role', 'button'); obj.tabIndex = 0; } else { obj.setAttribute('role', 'status'); obj.removeAttribute('tabindex'); } }
  function setShrink(v) { shrunk = !!v; try { localStorage.setItem(SHRINK_KEY, shrunk ? '1' : '0'); } catch {} applyShrink(); }
  applyShrink();
  for (const ev of ['pointerdown', 'touchstart', 'mousedown']) minBtn.addEventListener(ev, (x) => x.stopPropagation(), { passive: true });
  minBtn.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); setShrink(true); });
  for (const ev of ['pointerdown', 'touchstart', 'mousedown']) obj.addEventListener(ev, (x) => x.stopPropagation(), { passive: true });
  obj.addEventListener('click', (e) => { e.stopPropagation(); if (shrunk) { setShrink(false); return; } missionMenu(); }); // [shrink-missions] a shrunk pill tap expands it
  obj.addEventListener('keydown', (e) => { if (shrunk && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); setShrink(false); } });
  // [pad-parity] ⚙ SETTINGS > 📜 QUESTS: the quest log / hint card for a pad (the objective box is a tap target); shown only while something is on
  let qBtn = null; { const pz = document.querySelector('#pause .panel'), res = document.getElementById('btn-resume');
    if (pz && !document.getElementById('btn-quest-log')) { qBtn = document.createElement('button'); qBtn.id = 'btn-quest-log'; qBtn.type = 'button'; qBtn.className = 'ghost'; qBtn.textContent = '📜 QUESTS'; qBtn.hidden = true; pz.insertBefore(qBtn, res || null);
      qBtn.addEventListener('click', () => { const pause = document.getElementById('pause'); if (pause && !pause.classList.contains('hidden')) { res?.click(); pause.classList.add('hidden'); } setTimeout(() => missionMenu(), 50); }); } }
  const card = document.createElement('div'); card.id = 'story-card'; document.body.appendChild(card);
  for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'wheel']) card.addEventListener(ev, (x) => x.stopPropagation(), { passive: true });
  const ban = document.createElement('div'); ban.id = 'story-ban'; document.body.appendChild(ban);
  let cardOpen = null, banT = 0, hudSig = '', camHold = null;
  function pulse() { obj.classList.remove('pulse'); void obj.offsetWidth; obj.classList.add('pulse'); }
  function banner(t, sub = '', ms = 2600, failed = false) { ban.className = failed ? 'fail' : ''; ban.innerHTML = `<div class="sb-t">${esc(t)}</div><div class="sb-r"></div><div class="sb-s">${sub}</div>`; void ban.offsetWidth; ban.classList.add('on');
    clearTimeout(banT); banT = setTimeout(() => ban.classList.remove('on'), ms); try { failed ? sfx?.playerHit?.(0.4) : sfx?.coin?.(); } catch {} }
  const keyHint = (k) => (padActive() ? padGlyph(k === 'ok' ? 'A' : 'B') : ('ontouchstart' in window ? '' : (k === 'ok' ? 'E' : 'ESC')));
  // card: { who (contact id), kicker, title, quote, objective, ok, no, onOk, onNo, stats, reward }
  function openCard(o) {
    if (mgBusy) return;
    const c = C[o.who]; cardOpen = o; const alt = o.alt !== undefined ? o.alt : (!o.remote ? startAlt(c) : null); o._alt = alt; document.documentElement.classList.add('story-talk'); const ok = keyHint('ok'), no = keyHint('no');   // o.remote = a message / call (no camera swing)
    card.innerHTML = `<div class="sc-in${o.dismiss ? ' has-x' : ''}" role="dialog" aria-label="${esc(o.title || c.name)}">
      <div class="sc-pf"><img alt="${esc(c.name)}" src="assets/nft/${c.nft}.jpg"><div class="sc-nft">PUMPFUN PIRATE #${c.nft}</div></div>
      <div class="sc-tx"><div class="sc-k">${esc(o.kicker || 'QUEST')}</div><div class="sc-n">${esc(c.name)}<small>${esc(c.role)}</small></div>
        ${o.title ? `<div class="sc-t">${esc(o.title)}</div>` : ''}${o.stage || ''}${o.quote ? `<div class="sc-q">“${o.quote}”</div>` : ''}${o.note ? `<div class="sc-note${o.note.kind === 'map' ? ' map' : ''}"><span class="nk">${esc(o.note.title || 'CLUE')}</span>${o.note.text}</div>` : ''}
        ${o.stats ? `<div class="sc-st">${o.stats.map(s => `<span>${s}</span>`).join('')}</div>` : ''}${o.reward ? `<div class="sc-rw">${o.reward}</div>` : ''}
        ${o.objective ? `<div class="sc-ob">🎯 ${o.objective}</div>` : ''}${o.log || ''}
        ${o.dismiss ? '<button type="button" class="sc-x" data-a="x" aria-label="Close">✕</button>' : ''}<div class="sc-bt">${o.cancel ? '<button type="button" class="sc-cancel" data-a="cancel">CANCEL QUEST</button>' : ''}${alt ? `<button type="button" data-a="alt">${esc(alt.label)}</button>` : ''}${o.no ? `<button type="button" data-a="no">${esc(o.no)}${no ? `<kbd>${no}</kbd>` : ''}</button>` : ''}<button type="button" class="primary" data-a="ok" autofocus>${esc(o.ok || 'OK')}${ok && o.okKey !== false ? `<kbd>${ok}</kbd>` : ''}</button></div></div></div>`;
    card.querySelectorAll('button').forEach(b => b.addEventListener('click', (e) => { e.stopPropagation(); if (b.dataset.a === 'cancel') { closeCard('x'); o.cancel?.(); return; } closeCard(b.dataset.a === 'ok' ? true : b.dataset.a === 'alt' ? 'alt' : b.dataset.a === 'x' ? 'x' : false); }));
    card.classList.add('on'); freeze(); if (!o.remote) talkCam(c); if (!o.remote) try { c.p?.talk?.(Math.min(6, 1.5 + String(o.quote).length / 40)); } catch {} try { sfx?.coin?.(); } catch {}
  }
  function closeCard(ok) { const o = cardOpen; if (!o) return; cardOpen = null; document.documentElement.classList.remove('story-talk'); card.classList.remove('on'); card.innerHTML = ''; releaseCam(); if (ok === 'x') return; if (ok === 'alt') return afterStep(60, () => o._alt?.on?.()); (ok ? o.onOk : o.onNo)?.(); }
  addEventListener('keydown', (e) => { if (!cardOpen) return;
    if (e.repeat && ['Enter','KeyE','Space','Escape','Backspace'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if ((e.code === 'Enter' || e.code === 'Space') && e.target?.closest?.('#story-card summary, #story-card button')) return;
    if (e.code === 'Enter' || e.code === 'KeyE' || e.code === 'Space') { closeCard(cardOpen.okKey === false ? 'x' : true); e.preventDefault(); e.stopImmediatePropagation(); }
    else if (e.code === 'Escape' || e.code === 'Backspace') { closeCard(cardOpen.dismiss ? 'x' : !cardOpen.no); e.preventDefault(); e.stopImmediatePropagation(); }
    else if (/^(Key[WASD]|Arrow|Shift)/.test(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); }
    else if (e.code !== 'Tab') e.stopPropagation();
  }, true);
  // Space on a focused card button must reach the browser before the dock's
  // game-wide bubble handler can cancel the click or change the anchor.
  card.addEventListener('keydown', e => e.stopPropagation());
  function freeze() { const w = walker.w; for (const k in w.keys) w.keys[k] = false; w.joy.on = false; w.joy.x = w.joy.y = 0; w.speed = 0; w.drags?.clear?.(); }
  // the GTA two-shot: the camera swings round to a 3/4 over your shoulder onto the contact's face while they talk (restored after)
  function talkCam(c) { const w = walker.w; if (!w.active) return; if (!camHold) camHold = { pitch: w.pitch, dist: w.dist };
    const to = Math.atan2(c.x - w.x, c.z - w.z); w.yaw = to; camHold.target = { camYaw: to + 0.62 * (c.camSide || 1), pitch: 0.16, dist: Math.max(3.2, Math.min(4.4, Math.hypot(c.x - w.x, c.z - w.z) + 1.6)) }; }
  function releaseCam() { if (!camHold) return; const w = walker.w; camHold.back = { pitch: camHold.pitch, dist: camHold.dist }; camHold.target = null; }
  function camTick(dt) { if (!camHold) return; const w = walker.w, k = Math.min(1, dt * 4);
    if (camHold.target) { const T = camHold.target; let d = T.camYaw - w.camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); w.camYaw += d * k; w.pitch += (T.pitch - w.pitch) * k; w.dist += (T.dist - w.dist) * k; w.look = performance.now(); }
    else if (camHold.back) { const B = camHold.back; w.pitch += (B.pitch - w.pitch) * k; w.dist += (B.dist - w.dist) * k; if (Math.abs(B.dist - w.dist) < 0.05) { w.pitch = B.pitch; w.dist = B.dist; camHold = null; } } }

  // ---------------- the chapter engine (js/dock/chapters.js data) ----------------
  const step = () => currentStep(st.ch);            // { m, s, i } | null
  const missionOn = () => !!st.ch.cur;
  const anyActive = () => missionOn() || !!curQuest() || !!st.cave.on;
  function mode() { if (missionOn()) return 'ch'; if (st.cave.on) return 'cave'; if (curQuest()) return 'lq'; if (nextGiver()) return 'ret'; return null; }
  const pay = createQuestPay({ pvp: () => pvp?.(), flush: () => flushSave(() => pvp?.()) });
  setTimeout(() => { if (pay.pending().length) pay.resume().catch(() => {}); }, 15000);   // a payout whose reply never came: same reqId again (never paid twice)
  function logHtml() { return `<details class="sc-log"><summary>CHAPTERS · ${st.ch.done.length}/${MISSIONS.length} MISSIONS</summary>${chapterLog(st.ch).map(c => `<div class="${c.state === 'soon' ? 'soon' : ''}">${c.state === 'done' ? '✔' : c.state === 'soon' ? '🔒' : '📜'} CH ${c.n} · ${esc(c.title)} <small>${c.state === 'soon' ? 'Coming soon · ' + esc(c.teaser) : `${c.doneN}/${c.total} missions`}</small></div>`).join('')}</details>`; }
  function stageHtml(S) {
    const title = stageLabel(S, st.ch);
    const bars = title.includes('/') ? S.m.steps.map((s, i) => stepOk(s, st.ch)
      ? `<span class="${i < S.i ? 'past' : i === S.i ? 'now' : ''}"></span>` : '').join('') : '';
    return `<div class="sc-stage">${title}${bars}</div>`;
  }
  function journalHtml() {
    const notes = journalClues(MISSIONS, st.ch, stepOk);
    if (!notes.length) return '';
    const active = step()?.s;
    const shoreClue = active?.gallery && !causewayLight?.top ? stepClue(active)?.text : null;
    return `<details class="sc-journal"><summary tabindex="0">CAPTAIN'S JOURNAL · ${notes.length} clue${notes.length === 1 ? '' : 's'}</summary>
      <ol>${notes.map(n => `<li><small>${esc(n.mission)}${n.active ? ' · CURRENT' : ''}</small><strong>${esc(n.title)}</strong><br>${n.active && shoreClue ? shoreClue : n.text}</li>`).join('')}</ol></details>`;
  }
  const stepClue = s => s.gallery && !causewayLight?.top ? {
    ...s.clue, text: 'Follow the stone causeway to the striped lighthouse. Read the keeper’s tide copy at the foot of the tower. The red marker on it shows the wreckers’ drop.'
  } : s.clue;
  function noteOf(cl) { return cl ? { kind: cl.kind, title: cl.title, text: cl.text } : null; }
  const firstDig = (S) => S?.m.id === 'ch1_m1' && S.s.type === 'dig' && S.s.spot === DIG_ID;
  function hintAvailable(S) {
    if (!S || st.ch.hint || st.fight || S.s.type === 'course' || S.s.type === 'choice' || (S.s.type === 'game' && !S.s.at)) return false;
    // First clue: let the player choose help immediately, without spoiling the riddle.
    return firstDig(S) ? !!stepTarget(true) : hintReady(st.ch.since, Date.now());
  }
  function hintAlt() { const S = step(); if (!hintAvailable(S)) return null;
    if (!stepTarget(true) && !S.s.tip) return null;
    if (!stepTarget(true) && S.s.tip) return { label: 'GET A HINT', on: () => { st.ch.hinted = true; save(); hudSig = ''; toast(`🧭 ${esc(S.s.tip)}`, 4200); } }; // [ch2] sea steps: no fixed spot, a spoken tip
    return { label: 'SHOW ON MAP', on: () => {
      if (step()?.s !== S.s || st.ch.hint) return;
      st.ch.hint = true; save(); hudSig = ''; toast('🧭 HINT ON YOUR MAP<br><small>a gold route now points the way</small>', 2400); } }; }
  function missionMenu() { if (cardOpen || mgBusy) return; clearTimeout(clueTimer); const h = hubCard(); if (h) openCard({ ...h, remote: true }); }
  function missionCard(m, extra = {}) { return { who: m.giver, remote: true, kicker: `${chLabel(m)} · MISSION ${m.i + 1}`, title: m.title, quote: m.brief, reward: rewardLine(), log: logHtml(), ...extra }; }
  function startMission(m) { if (!m || anyActive() || st.ch.done.includes(m.id)) return; st.ch.cur = m.id; st.ch.s = firstStep(m, st.ch); st.ch.ret = false; st.ch.close = null; if (!st.ch.t0) st.ch.t0 = Date.now(); banner(`MISSION ${m.i + 1}`, esc(m.title), 2000); enterStep(true); }
  function enterStep(first = false, progress = true) { const S = step(); if (!S) return; const s = S.s;
    invalidateStep();
    Object.assign(st.ch, { gates: 0, since: Date.now(), hint: false, hinted: false, wager: 0, kills: 0, drop: null, carry: s.type === 'deliver' || s.type === 'cask', got: [], mg: 0, wave: 0 });
    save(progress); hudSig = ''; pulse();
    clueTimer = afterStep(first ? 2100 : 900, showClue); }
  function showClue() { const S = step(); if (!S || cardOpen || mgBusy || digging || st.fight) return;
    clearTimeout(clueTimer);
    const { m, s } = S;
    const base = { stage: stageHtml(S), who: s.clue?.who || m.giver, remote: true, kicker: `${chLabel(m)} · MISSION ${m.i + 1} · ${s.clue?.kind === 'riddle' ? 'RIDDLE' : s.clue?.kind === 'map' ? 'MAP PIECE' : s.type === 'choice' ? 'YOUR CALL' : 'CLUE'}`, title: m.title, note: noteOf(stepClue(s)), objective: objLine(), alt: firstDig(S) ? hintAlt() : null, ok: 'GOT IT' };
    if (s.type === 'choice') { const [A, B] = s.options || []; return openCard({ ...base, dismiss: true, ok: A?.label || 'AYE', alt: B ? { label: B.label, on: () => choose(B) } : null, onOk: () => choose(A) }); }
    if (s.type === 'game' && !s.at) return openCard({ ...base, ok: 'PLAY', no: 'LATER', onOk: () => playGame(), onNo: () => {} });
    openCard(base); }
  function choose(o) { const S = step(); if (!S || S.s.type !== 'choice' || !o) return; st.ch.flags = { ...(st.ch.flags || {}), [S.s.flag]: o.value }; save();
    if (o.say) openCard({ who: S.s.clue?.who || S.m.giver, remote: true, kicker: chLabel(S.m), title: o.label, quote: o.say, ok: 'AYE', onOk: () => stepDone() }); else stepDone(); }
  // ---- [minigames] lazy: js/dock/miniGames.js loads the first time a step opens one. No gold here: a win only finishes the step ----
  let mgBusy = false;
  function playGame() { const S = step(); if (!S || S.s.type !== 'game' || mgBusy || cardOpen) return; const id = revision;
    clearTimeout(clueTimer); mgBusy = true; freeze();
    import('./miniGames.js').then(M => revision === id && M.playMiniGame(S.s.game, { ...S.s, fails: st.ch.mg, kicker: `${chLabel(S.m)} · MISSION ${S.m.i + 1}`, title: S.s.title, onFail: (n) => { if (revision === id) { st.ch.mg = n; save(); } } }))
      .then((r) => { mgBusy = false; const T = step(); if (revision !== id || !T || T.m.id !== S.m.id || T.i !== S.i) return;
        if (r === 'win') stepDone();
        else if (r === 'skip') { st.ch.t0 = (st.ch.t0 || Date.now()) - 60000; st.skips = (st.skips | 0) + 1; save(); stepDone(); toast('SKIPPED · +1:00 on the chapter clock', 2200); }
        else toast('🎲 COME BACK WHEN YOU\'RE READY<br><small>' + (S.s.at ? 'press E at the same spot' : 'tap your objective to play') + '</small>', 2200); })
      .catch((e) => { mgBusy = false; console.warn('[story] mini-game', e);
        toast('MINIGAME COULD NOT LOAD<br><small>your objective is unchanged; try again</small>', 2900); }); }
  // ---- [ch3+] anchors: [x, z] · 'poi:<id>' (island POIs) · an id regex (an existing E spot), harbor frame ----
  const ancCache = new Map();
  function anchorOf(at) { if (!at) return null; if (Array.isArray(at) && typeof at[0] === 'string') { for (const a of at) { const r = anchorOf(a); if (r) return r; } return null; } if (Array.isArray(at)) return { x: at[0], z: at[1] }; if (ancCache.has(at)) return ancCache.get(at); let r = null;
    try { if (String(at).startsWith('poi:')) { const id = at.slice(4), P = (layout?.FM?.FOOT_POIS || []).find(q => q.id === id) || (layout?.FM?.LIGHTHOUSES || []).find(q => q.id === id); if (P && layout.footToHarbor) { const [x, z] = layout.footToHarbor(P.x, P.z); r = { x, z }; } }
      else { const re = new RegExp(at); const q = [...(layout?.interact || []), ...(world.footInteract || [])].find(q => re.test(String(q.id || ''))); if (q) r = { x: q.x, z: q.z, id: q.id }; } } catch {}
    if (r) ancCache.set(at, r); return r; }
  const isSpotAnchor = (at) => Array.isArray(at) || String(at || '').startsWith('poi:');   // a list of strings = fallbacks (first one found)
  const reOf = (at) => { try { return new RegExp(at); } catch { return /^$^/; } };
  function stepDone() {
    if (!step()) return;
    invalidateStep();
    if (cardOpen) closeCard('x');
    const r = advance(st.ch); st.ch = r.p;
    // Commit the chapter handoff before a reward request or a possible reload.
    if (r.missionDone) {
      st.ch.ret = true;
      st.ch.close = r.chapterDone ? r.mission.chapter : null;
      st.ch.gates = 0;
      save();
    }
    hudSig = '';
    if (r.missionDone) missionPassed(r.mission); else { banner('CLUE SOLVED', esc(step()?.m.title || ''), 1600); enterStep(); } }
  function cancelMission() { const S = step(); if (!S) return;
    invalidateStep();
    for (const s of S.m.steps) if (s.type === 'choice') delete st.ch.flags[s.flag]; if (st.fight) { st.fight = false; pve.clear('story'); unwrapPve(); }
    st.ch.cur = null; st.ch.s = 0; st.ch.carry = false; st.ch.drop = null; st.ch.got = []; save(); hudSig = ''; banner('QUEST CANCELLED', `${esc(S.m.title)} · talk to ${esc(C[S.m.giver]?.name || 'the quest giver')} to start it again`, 2000, true); }
  // ---- the payout (the server's 1,000 + a shard) for one finished mission / board quest ----
  function payout(id) { const spot = questShardSpot(id), reqId = newReqId();
    st.lq.n = (st.lq.n | 0) + 1; st.lq.last = { id, spot, req: reqId, t: Date.now() }; save();
    if (spot) window.dispatchEvent?.(new CustomEvent('pfp-find', { detail: { item: 'val:idol_shard', spot, quest: id } }));   // the SERVER decides (once per mission, no daily cap)
    const paid = pay.pay(id, reqId);
    return { spot, paid: Promise.race([paid, new Promise(res => setTimeout(() => res({ ok: false, error: 'offline' }), 12000))]) }; }
  const bootyStat = (r) => r?.ok ? `💰 +${fmtB(+r.delta || QUEST_BOOTY)} Booty <b>PAID</b>` : `💰 ${fmtB(QUEST_BOOTY)} Booty <b>NOT PAID</b>`;
  function missionPassed(m) { const id = revision; const { paid } = payout(m.id), t0 = Date.now();
    const xp = deviceXp.completeStoryMission(m);
    const xpLine = xp ? `+${xp} device XP` : '';
    banner('MISSION PASSED', esc(m.title) + (xpLine ? ` · ${xpLine}` : ''), 2400);
    paid.then((r) => setTimeout(() => {
      if (revision !== id || cardOpen || mgBusy || anyActive() || !st.ch.ret) {
        if (!r?.ok) toast(payMessage(r).text, 3500);
        return;
      }
      const stats = [bootyStat(r), ...(xpLine ? [xpLine] : [])];
      const rw = payMessage(r).text;
      openCard({ who: m.giver, remote: true, kicker: `${chLabel(m)} · MISSION ${m.i + 1}`, title: 'MISSION PASSED', quote: m.pass, stats, reward: rw, log: logHtml(), ok: 'NICE',
        onOk: () => readyReturn(m) });
    }, Math.max(0, 2200 - (Date.now() - t0)))); }
  // BANKSY Dec 7 12:36 PM: after a mission, go back to the giver (or find the next one) to start or to close the chapter. Never auto-advance.
  function readyReturn(m) { st.ch.ret = true; if (m?.last) st.ch.close = m.chapter; save(); hudSig = '';
    const g = nextGiver(); if (g) toast(`${returnVerb(g)} <b>${esc(g.name)}</b>`, 2400); }
  function giverPos(id) { const c = C[id]; if (!c) return null;
    if (!c.virtual && Number.isFinite(c.x) && Number.isFinite(c.z)) return { x: c.x, z: c.z };
    if (c.at) return anchorOf(c.at); return null; }
  function nextGiver() { if (missionOn() || st.cave.on || curQuest()) return null;
    if (st.ch.close) { const ch = CHAPTERS.find(c => c.id === st.ch.close); const id = ch?.end?.who || ch?.missions?.at?.(-1)?.giver; const c = id && C[id]; const pos = c && giverPos(id);
      return c && pos ? { ...c, id, pos, close: true, mission: null } : null; }
    const nm = nextMission(st.ch); if (!nm) return null; const c = C[nm.giver], pos = c && giverPos(nm.giver);
    return c && pos ? { ...c, id: nm.giver, pos, close: false, mission: nm } : null; }
  function returnVerb(g) { const last = MISSIONS.find(x => x.id === (st.ch.done || []).at(-1));
    return (st.ch.close || (last && last.giver === g.id)) ? 'Return to' : 'Find'; }
  function returnLine() { const g = nextGiver(); return g ? `${returnVerb(g)} <b>${esc(g.name)}</b>` : ''; }
  function closeChapter() { invalidateStep(); const ch = CHAPTERS.find(c => c.id === st.ch.close); st.ch.close = null; st.ch.ret = false; st.ch.t1 = Date.now(); st.ch.t0 = 0; st.kos = 0; st.retries = 0; save(); hudSig = '';
    banner(ch ? `CHAPTER ${ch.n} COMPLETE` : 'CHAPTER COMPLETE', esc(ch?.end?.banner || ''), 4200); }
  function offerStart(g, remote = false) { const nm = g.mission || nextMission(st.ch); if (!nm) return;
    openCard({ ...missionCard(nm), who: nm.giver, remote, alt: null, no: null, dismiss: true, ok: 'START QUEST', onOk: () => startMission(nm) }); }
  function offerClose(g, remote = false) { const ch = CHAPTERS.find(c => c.id === st.ch.close); if (!ch?.end) return closeChapter();
    const E = ch.end; openCard({ who: E.who || g.id, remote, kicker: `CHAPTER ${ch.n} · ${esc(ch.title)}`, title: E.title, quote: E.quote, stats: chapterStats(), log: logHtml(), ok: 'CONTINUE', onOk: () => closeChapter() }); }
  function chapterStats() { const ms = st.ch.t0 ? Date.now() - st.ch.t0 : 0, mm = Math.floor(ms / 60000), ss = Math.floor(ms / 1000) % 60;
    return [`⏱ ${mm}:${String(ss).padStart(2, '0')}`, `⚔️ ${st.kos | 0} raiders`, `🔁 ${st.retries | 0} retries`]; }
  // ---- step listeners (the hooks) ----
  addEventListener('pfp-casino-wager', (e) => { const S = step(); if (!S || S.s.type !== 'wager') return; const d = e.detail || {};
    if (d.mode !== 'live' && !/[?&]questqa=1\b/.test(Q)) return;   // the server tables only (the practice table costs nothing)
    st.ch.wager = (st.ch.wager | 0) + Math.max(0, d.bet | 0); save(); hudSig = '';
    if (st.ch.wager >= S.s.need) stepDone(); else toast(`🎲 WAGERED ${fmtB(st.ch.wager)} / ${fmtB(S.s.need)} Booty`, 1400); });
  addEventListener('pfp-sold', (e) => { const S = step(); if (!S || S.s.type !== 'sell' || (S.s.shop && e.detail?.shop !== S.s.shop)) return; stepDone(); });
  addEventListener('pfp-foot-ko', (e) => { const S = step(); if (!S || S.s.type !== 'deliver' || S.s.noKo || !st.ch.carry) return; const d = e.detail || {};
    st.ch.carry = false; st.ch.drop = { x: +d.x || walker.w.x, z: +d.z || walker.w.z }; save(); hudSig = '';
    banner('YOU DROPPED IT', `${esc(S.s.item || 'the package')} is in the dirt where you fell · go back and pick it up`, 2800, true); });
  // ---- [ch2] at-sea hooks (pvp.js): your AI kills, your sea-gold pickups, your ship lost. Nothing here makes gold or changes the AI. ----
  addEventListener('pfp-ship-sunk', (e) => { const S = step(); if (!S) return; const boss = !!e.detail?.boss;
    if (S.s.type === 'boss' && boss) { banner('THE BLACK FLAG IS DOWN', 'the Commodore is on the seabed', 2400); return stepDone(); }
    if (S.s.type !== 'sink') return; st.ch.kills = (st.ch.kills | 0) + 1; save(); hudSig = '';
    if (st.ch.kills >= (S.s.n || 1)) stepDone(); else toast(`⚓ BLACKWAKE SHIPS SUNK ${st.ch.kills} / ${S.s.n}`, 1600); });
  addEventListener('pfp-sea-gold', (e) => { const S = step(); if (!S || S.s.type !== 'seagold' || e.detail?.land) return;
    st.ch.kills = (st.ch.kills | 0) + 1; save(); hudSig = '';
    if (st.ch.kills >= (S.s.n || 1)) stepDone(); else toast(`💰 CHESTS SCOOPED ${st.ch.kills} / ${S.s.n}`, 1600); });
  addEventListener('pfp-ship-lost', () => { const S = step(); if (!S || S.s.type !== 'cask' || !st.ch.carry) return; st.ch.carry = false; save(); hudSig = '';
    banner('THE CASK WENT DOWN', `your ship sank with ${esc(String(S.s.item || 'the cask').toLowerCase())} · ${esc(C[S.s.from]?.name || 'the fence')} has another`, 3000, true); });
  // ---- [ch3+] generic feature events (data: step.ev / step.match), one listener per event name used by the chapters ----
  const EVS = [...new Set(CHAPTERS.flatMap(c => (c.missions || []).flatMap(m => m.steps.filter(s => s.type === 'event').map(s => s.ev))))];
  for (const ev of EVS) addEventListener(ev, (e) => { const S = step(); if (!S || S.s.type !== 'event' || S.s.ev !== ev) return; const d = e.detail || {};
    for (const [k, v] of Object.entries(S.s.match || {})) if (!reOf(v).test(String(d[k] ?? ''))) return;
    st.ch.kills = (st.ch.kills | 0) + 1; save(); hudSig = ''; const n = S.s.n || 1;
    if (st.ch.kills >= n) stepDone(); else toast(`📜 ${esc(S.s.count || 'PROGRESS')} ${st.ch.kills} / ${n}`, 1500); });
  // timed / no-KO steps: fail = the same step again (clue stays, nothing lost)
  function restartStep(why, progress = true) { const S = step(); if (!S) return; if (cardOpen) closeCard('x'); if (st.fight) { st.fight = false; pve.clear('story'); unwrapPve(); }
    banner('TRY AGAIN', esc(why), 2200, true); st.retries = (st.retries | 0) + 1;
    if (Number.isInteger(S.s.retryFrom)) st.ch.s = S.s.retryFrom;
    enterStep(false, progress); }
  addEventListener('pfp-foot-ko', () => { const S = step(); if (S?.s?.noKo) restartStep('you were knocked down'); });
  let lhPos = null; // the cask's lighthouse, harbor frame (FM.LIGHTHOUSES are in the island frame)
  function lighthouse(id) { if (lhPos?.id === id) return lhPos; const l = (layout?.FM?.LIGHTHOUSES || []).find(q => q.id === id); if (!l || !layout.footToHarbor) return null;
    const [x, z] = layout.footToHarbor(l.x, l.z); return (lhPos = { id, x, z }); }
  function caskTick() { const S = step(); if (!S || S.s.type !== 'cask' || !st.ch.carry || cardOpen) return; const L = lighthouse(S.s.to); if (!L) return;
    const sh = onFoot() ? walker.w : ship(); if (!sh || !Number.isFinite(sh.x) || sh.alive === false) return;
    if (Math.hypot(sh.x - L.x, sh.z - L.z) <= (S.s.r || 30)) { st.ch.carry = false; save(); banner('THE KEEPER WAVES', 'the cask is ashore', 2000); stepDone(); } }
  globalThis.PFP_STORY_BLACKWAKE = () => step()?.s?.type === 'boss'; // pvp.js: the Commodore hoists a black flag (flavour only)
  // ---------------- the script ----------------
  function talk(c) {
    if (st.fight) return;
    const S = step();
    if (S) { const { m, s } = S;
      if ((s.type === 'talk' && s.who === c.id)) return openCard({ who: c.id, kicker: chLabel(m), title: m.title, quote: s.say || m.pass, ok: 'AYE', onOk: () => stepDone() });
      if (s.type === 'deliver' && s.to === c.id) { if (!st.ch.carry) return openCard({ who: c.id, kicker: chLabel(m), quote: `Where's ${esc((s.item || 'it').toLowerCase())}? Go back for it before someone else picks it up.`, objective: 'Pick it back up where you fell', ok: 'AYE' });
        return openCard({ who: c.id, kicker: `${chLabel(m)} · MISSION ${m.i + 1}`, title: 'DELIVERED', quote: s.say || (s.item === 'THE DESERTER' ? 'You made it. Come in and bolt the door.' : 'Let me see that…'), ok: s.item === 'THE DESERTER' ? 'COME IN' : 'HAND IT OVER', onOk: () => stepDone() }); }
      if (s.type === 'cask' && s.from === c.id && !st.ch.carry) return openCard({ who: c.id, kicker: chLabel(m), title: m.title, quote: 'Lost the first one to the fish, eh? Here. Try to keep this one above water.', ok: 'AYE', onOk: () => { st.ch.carry = true; save(); hudSig = ''; } });
      if (s.type === 'fight' && s.who === c.id) return openCard({ who: c.id, kicker: `${chLabel(m)} · MISSION ${m.i + 1}`, title: m.title, quote: s.say || 'Shh. See them? Blackwake raiders, come for the manifest. They\'re over the cliff edge right... now. Blades out, in the pit!', ok: 'FIGHT', onOk: () => startFight() });
    }
    if (c.id !== 'redcoat' && questTalk(c)) return;   // a board quest's own giver
    if (!anyActive()) { const g = nextGiver(); if (g && g.id === c.id) return g.close ? offerClose(g) : offerStart(g); }
    if (c.id === 'redcoat' && HUB_ON) { const h = hubCard(); if (h) return openCard(h); }
    const idle = { redcoat: 'Ahoy. Good to see a friendly face on the plaza.', ned: 'Neon Ned, finest fence on the hill. Come back when you\'ve got something worth my time.', goldie: 'Best view on the island. Nothing sails past Goldie.' }[c.id];
    return openCard({ who: c.id, kicker: S ? chLabel(S.m) : 'PUMPFUN PIRATES', quote: S ? 'You\'ve got a job on, matey. Read your clue.' : idle, objective: S ? S.s.obj : '', ok: 'AYE' });
  }
  let digging = false;
  function dig(q) { if (digging) return; digging = true; toast('DIGGING…', 1400);
    try { if (typeof treasure?.playLocal === 'function') treasure.playLocal(q); else { world.activate(q, now()); q.used = true; setTimeout(() => world.rearm(q), 9000); } } catch (e) { console.warn('[story] dig', e); }
    const W = walker.w; W.yaw = Math.atan2(q.x - W.x, q.z - W.z); freeze();
    afterStep(2400, () => { toast('📜 SOMETHING IN THE SAND!', 1800); afterStep(1500, stepDone); }); }
  function fail(why) { if (!st.fight) return; invalidateStep(); st.fight = false; pve.clear('story'); unwrapPve(); st.retries = (st.retries | 0) + 1; save(); hudSig = '';
    banner('MISSION FAILED', why, 2400, true); const S = step(); const who = S?.s?.who || 'goldie';
    afterStep(1500, () => !cardOpen && !st.fight && openCard({ who, remote: true, kicker: S ? chLabel(S.m) : 'QUEST', title: 'MISSION FAILED', quote: why === 'YOU LEFT THE BATTERY' ? 'Where\'d you go?! They\'re still up here. Get back to the battery!' : 'They got you! Shake it off, they\'re regrouping. Again?',
      ok: 'RETRY', no: 'LATER', onOk: () => { const c = C[who], x = c.q.x - 1.2, z = c.q.z; walker.enter(x, z, Math.atan2(ARENA.x - x, ARENA.z - z)); if (battle?.me) battle.me.hp = 100; startFight(); }, onNo: () => {} })); }

  // ---------------- dock hooks ----------------
  const wantsTalk = (c) => { const S = step(); if (S) { const s = S.s; return (s.type === 'talk' && s.who === c.id) || (s.type === 'cask' && s.from === c.id && !st.ch.carry) || (s.type === 'deliver' && s.to === c.id && st.ch.carry) || (s.type === 'fight' && s.who === c.id && !st.fight); }
    if (anyActive()) return false; const g = nextGiver(); return !!g && g.id === c.id; };
  function talkLabel(c) { return `${wantsTalk(c) || questHot(c) ? '❗ ' : ''}TALK · ${c.name}`; }
  function label(q) { const S = step();
    if (S?.s.type === 'game' && S.s.at && !isSpotAnchor(S.s.at) && reOf(S.s.at).test(q?.id)) return S.s.label || S.s.title;
    if (S?.s.type === 'use' && reOf(S.s.at).test(q?.id)) return S.s.npc ? 'TALK · ' + C[S.s.npc].name : 'INSPECT · ALTAR';
     if (S && S.s.type === 'dig' && q?.id === S.s.spot) return S.s.label || 'DIG'; return null; }
  function interact(q) {
    if (mgBusy || cardOpen) return true;
    if (!onFoot()) return false;
    // Never use a world prompt captured before boarding, moving or changing jobs.
    if (q && (q.story || q.kind === 'story_giver' || label(q)) &&
        !(Math.hypot(walker.w.x - q.x, walker.w.z - q.z) < (q.r || 3))) return true;
    if (q?.story && C[q.story]) { if (!cardOpen && !digging && !st.fight) talk(C[q.story]); return true; }
    const S = step();
    if (S && S.s.type === 'dig' && q?.id === S.s.spot) { dig(q); return true; }
    if (!S && !anyActive() && !cardOpen) { const g = nextGiver();
      if (g && ((g.at && q?.id && (String(g.at).startsWith('poi:') ? q.id === g.at.slice(4) : reOf(g.at).test(String(q.id)))) || q?.kind === 'story_giver')) {
        g.close ? offerClose(g) : offerStart(g); return true; } }
    if (S && (S.s.type === 'use' || (S.s.type === 'game' && S.s.at && !isSpotAnchor(S.s.at))) && q?.id && q.kind !== 'story_step' && reOf(S.s.at).test(String(q.id))) {
      if (cardOpen) return true; const s = S.s;
      if (s.type === 'game') { playGame(); return true; }
      if (s.say) { openCard({ who: s.npc || S.m.giver, remote: true, kicker: `${chLabel(S.m)} · MISSION ${S.m.i + 1}`, title: S.m.title, quote: s.say, ok: 'AYE', onOk: () => stepDone() }); return true; }
      afterStep(1600, stepDone); return false; }
    if (q?.kind === 'story_step') { if (cardOpen) return true; const sp = stepSpot(), W = walker.w;
      // The displayed interaction can still be from the previous frame/step.
      if (!sp || Math.hypot(W.x - sp.x, W.z - sp.z) >= sp.r) return true;
      if (sp.gallery && (!onFoot() || !onGallery(W))) return true;
      if (sp.pick) { st.ch.carry = true; st.ch.drop = null; save(); hudSig = ''; toast(`📜 PICKED UP · ${esc(S.s.item)}`, 1800); }
      else if (sp?.game) playGame();
      else if (sp?.part != null) { st.ch.got = [...new Set([...(st.ch.got || []), sp.part])]; save(); hudSig = ''; const P = S.s.parts, left = Math.max(0, (S.s.need || P.length) - st.ch.got.length);
        toast(`🔎 FOUND · ${esc(P[sp.part].find || 'A PIECE')}${left ? `<br><small>${left} more to find</small>` : ''}`, 2000); if (!left) stepDone(); }
      else if (sp && S.s.finding) {
        st.ch.flags = { ...(st.ch.flags || {}), [S.s.finding.flag]: sp.gallery ? 'gallery' : 'shore' };
        toast(`🔎 FOUND · ${esc(S.s.find)}<br><small>Wreck marker noted in your journal.</small>`, 2200);
        stepDone();
      }
      else if (sp) { toast(`🔎 FOUND · ${esc(S.s.find || 'IT')}`, 2000); stepDone(); }
      return true; }
    if (q?.kind === 'story_quest') { if (!cardOpen) questDone(); return true; }
    return false;
  }
  // the hidden object / dropped item E spot (one shared prompt, moved to the active step)
  function stepSpot() { const S = step(); if (!S) return null;
    if (S.s.type === 'deliver' && !st.ch.carry && st.ch.drop) return { x: st.ch.drop.x, z: st.ch.drop.z, r: 2.4, pick: true, label: `PICK UP · ${S.s.item}` };
    if (S.s.type === 'search' && S.s.gallery && causewayLight?.top) {
      const { x, y, z } = causewayLight.top;
      return { x, y, z, r: 7, label: 'READ · KEEPER’S SIGNAL TABLE', gallery: true };
    }
    if (S.s.type === 'search') { const a = anchorOf(S.s.at); return a ? { x: a.x + (S.s.off?.[0] || 0), z: a.z + (S.s.off?.[1] || 0), r: S.s.gallery ? 9.5 : (S.s.r || 2.4), label: S.s.label || 'SEARCH' } : null; }
    if (S.s.type === 'game' && S.s.at && isSpotAnchor(S.s.at)) { const a = anchorOf(S.s.at); return a ? { x: a.x + (S.s.off?.[0] || 0), z: a.z + (S.s.off?.[1] || 0), r: S.s.r || 2.6, label: S.s.label || 'TRY IT', game: true } : null; }
    if (S.s.type === 'frags') { const W = walker.w, got = new Set(st.ch.got || []); let best = null, bd = 1e9;
      (S.s.parts || []).forEach((p, i) => { if (got.has(i)) return; const a = anchorOf(p.at); if (!a) return; const x = a.x + (p.off?.[0] || 0), z = a.z + (p.off?.[1] || 0), d = Math.hypot(W.x - x, W.z - z); if (d < bd) { bd = d; best = { x, z, r: p.r || 2.4, label: p.label || 'SEARCH', part: i }; } });
      return best; }
    return null; }
  const sSpot = { id: 'story_step', kind: 'story_step', x: 0, z: 0, r: 2.4, mapHidden: true, used: false, src: { hidden: () => { const sp = stepSpot(); return !sp || !!cardOpen || st.fight || (sp.gallery && !onGallery(walker.w)); } }, get label() { return stepSpot()?.label || ''; } };
  world.footInteract.push(sSpot);
  const gSpot = { id: 'story_giver', kind: 'story_giver', x: 0, z: 0, r: 2.7, mapHidden: true, used: false,
    src: { hidden: () => { const g = nextGiver(); return !g || !!cardOpen || !!g.virtual === false; } },
    get label() { const g = nextGiver(); return g ? `❗ TALK · ${g.name}` : ''; } };
  world.footInteract.push(gSpot);
  // a gold '!' over the next-quest giver (world contacts get one on their group; virtual givers get this one)
  const bangCv = document.createElement('canvas'); bangCv.width = 128; bangCv.height = 128; const bg = bangCv.getContext('2d');
  const drawBang = (on) => { bg.clearRect(0, 0, 128, 128); bg.beginPath(); bg.arc(64, 64, 50, 0, 7); bg.fillStyle = '#161616'; bg.fill(); bg.beginPath(); bg.arc(64, 64, 44, 0, 7); bg.fillStyle = on ? '#ffcd3c' : '#e8d8b0'; bg.fill();
    bg.fillStyle = '#161616'; bg.font = 'bold 72px system-ui, sans-serif'; bg.textAlign = 'center'; bg.textBaseline = 'middle'; bg.fillText('!', 64, 70); };
  drawBang(true); const bangTex = new THREE.CanvasTexture(bangCv); bangTex.colorSpace = THREE.SRGBColorSpace;
  const bang = new THREE.Sprite(new THREE.SpriteMaterial({ map: bangTex, transparent: true, depthWrite: false })); bang.scale.set(0.85, 0.85, 1); bang.position.y = 2.85; bang.visible = false; bang.renderOrder = 9; root.add(bang);
  for (const c of CONTACTS) { const s = bang.clone(); s.material = bang.material.clone(); s.visible = false; c.g.add(s); c.bang = s; }
  // a small glint on the hidden object (only within 25 m: you still have to look)
  const glint = new THREE.Group(); glint.name = 'story_glint'; glint.visible = false; root.add(glint);
  { const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.24), new THREE.MeshLambertMaterial({ color: 0x1a1512, side: THREE.DoubleSide })); paper.rotation.x = -Math.PI / 2; paper.rotation.z = 0.5; paper.position.y = 0.03; glint.add(paper);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 1, 32, 32, 30); gr.addColorStop(0, 'rgba(255,240,190,1)'); gr.addColorStop(0.3, 'rgba(255,205,60,.55)'); gr.addColorStop(1, 'rgba(255,205,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.y = 0.3; sp.scale.set(0.6, 0.6, 1); glint.add(sp); glint.userData.sp = sp; }
  // where the OPTIONAL hint points (only after "SHOW ON MAP"); the fight always shows the pit
  function stepTarget(force = false) { const S = step(); if (!S) return null; const s = S.s;
    if (s.type === 'course') {
      const gate = courseGate(s.course, st.ch.gates);
      return gate && { ...gate, kind: 'course' };
    }
    if (st.fight) return { x: PIT.x, z: PIT.z, r: 8, kind: 'fight' };
    if (!force && !st.ch.hint) return null;
    const sp = stepSpot();
    if (sp?.gallery && causewayLight?.base) {
      const p = causewayLight.base; return { x: p.x, z: p.z, r: 2.5, kind: 'quest', name: 'CAUSEWAY LIGHT STAIRS' };
    }
    if (sp) return { x: sp.x, z: sp.z, r: 2.5, kind: 'quest', name: sp.label };
    if (s.type === 'use' || s.type === 'game') { const a = anchorOf(s.at); if (a) return { x: a.x, z: a.z, r: 3, kind: 'quest', name: s.obj }; }
    if (s.type === 'cask') { if (!st.ch.carry) return C[s.from] ? { x: C[s.from].x, z: C[s.from].z, r: 2, kind: 'contact', id: s.from } : null;
      const L = lighthouse(s.to); return L ? { x: L.x, z: L.z, r: 6, kind: 'quest', name: 'THE KEEPER\'S LAMP' } : null; }
    const who = s.type === 'talk' || s.type === 'fight' ? s.who : s.type === 'deliver' ? s.to : null;
    if (who && C[who]) return { x: C[who].x, z: C[who].z, r: 2, kind: 'contact', id: who };
    if (s.type === 'dig') { const q = world.footInteract.find(q => q.id === s.spot); return q ? { x: q.x, z: q.z, r: 3, kind: 'dig' } : null; }
    if (s.hint?.find) { const re = new RegExp(s.hint.find); const q = [...(layout?.interact || []), ...world.footInteract].find(q => re.test(String(q.id || ''))); return q ? { x: q.x, z: q.z, r: 3, kind: 'quest', name: s.obj } : null; }
    return null; }
  // map: st.mission = the route target, st.contacts = the contact blips
  const retTarget = () => { const g = nextGiver(); return g?.pos ? { x: g.pos.x, z: g.pos.z, r: 3, kind: 'contact', id: g.id, name: g.name } : null; };
  const target = () => { const m = mode(); return m === 'ch' ? stepTarget() : m === 'ret' ? retTarget() : m === 'lq' ? questTarget() : m === 'cave' ? caveTarget() : null; };
  const blips = () => { const g = nextGiver(); return g?.pos ? [{ x: g.pos.x, z: g.pos.z, letter: g.letter || '!', hot: true, name: g.name }] : []; };
  const questStart = () => { const g = nextGiver(); return g?.pos ? { x: g.pos.x, z: g.pos.z, letter: '!', name: g.name } : null; };

  // ---------------- board quests + the Skull Cave quest ----------------
  const toH = layout?.footToHarbor || ((x, z) => [x, z]);
  const qPos = (q) => { if (q._h) return q._h; const [x, z] = q.hx !== undefined ? [q.hx, q.hz] : toH(q.fx, q.fz); return (q._h = { x, z }); };
  const curQuest = () => QUESTS.find(q => q.id === st.lq.cur) || null;
  const nextQuest = () => QUESTS.length ? QUESTS[(st.lq.i | 0) % QUESTS.length] : null;
  // ONE JOB AT A TIME (BANKSY t403u/t404u: "Only one at a time" · "Don't lock it, just don't show it")
  const caveReady = () => !anyActive() && st.cave.off && (invShards() | 0) >= IDOL_NEED;   // cancelled earlier, still holding 21
  // the START QUEST button a contact's card gets when NOTHING is on (null = not shown at all)
  function startAlt(c) { if (anyActive()) return null;
    if (c.id === 'ned' && caveReady()) return { label: 'START QUEST', on: () => { st.cave.off = false; beginCave(invShards() | 0); } };
    if (nextMission(st.ch)) return null;   // the story comes first
    const nx = nextQuest(); return nx && nx.giver === c.id ? { label: 'START QUEST', on: () => startQuest(nx) } : null; }
  function questHot(c) { return !!startAlt(c); }
  // ---------------- the plaza QUEST HUB (Cap'n Redcoat): START QUEST when nothing is on, CANCEL QUEST when anything is (js/dock/questHub.js) ----------------
  // remote (objective tap / phone menu) = the same card without the camera swing. The ✕ / ESC just closes; on the CANCEL card E / Enter only closes too.
  // The chapter log (read-only; future chapters "Coming soon") rides on these cards: never a locked button.
  function hubCard() { const hs = hubState({ mission: missionOn(), quest: !!curQuest(), cave: !!st.cave.on });
    if (hs === 'cancel') { const base = { who: 'redcoat', alt: hintAlt(), no: null, dismiss: true, okKey: false, ok: 'CANCEL QUEST', log: logHtml() + journalHtml() };
      const S = step();
      if (S) {
        const portable = S.s.type === 'game' && !S.s.at, choice = S.s.type === 'choice';
        return { ...base, who: S.s.clue?.who || S.m.giver, kicker: `${chLabel(S.m)} · MISSION ${S.m.i + 1}`,
          title: S.m.title, stage: stageHtml(S), note: noteOf(stepClue(S.s)), objective: objLine(),
          ok: portable ? 'PLAY' : choice ? 'CHOOSE ROUTE' : 'CONTINUE', okKey: true, cancel: cancelMission,
          onOk: portable ? playGame : choice ? showClue : undefined };
      }
      if (curQuest()) { const q = curQuest(); return { ...base, alt: null, kicker: questKicker(q), title: q.title, quote: 'You\'re on a job, matey. Finish it, or call it off.', objective: q.objective, reward: rewardLine(), onOk: () => cancelQuest() }; }
      return { ...base, alt: null, kicker: 'QUEST · SKULL CAVE', title: 'THE GOLDEN IDOL', quote: 'Ned\'s idol job comes first. The altar\'s at the back of the Skull Cave.', objective: `Use the <b>Idol Altar</b> in the <b>Skull Cave</b> (${IDOL_NEED} shards)${st.cave.msg ? ' · ' + esc(st.cave.msg) : ''}`, onOk: () => cancelCave() }; }
    const g = nextGiver();
    if (g) return { who: g.id, remote: true, alt: null, no: null, dismiss: true, kicker: 'QUEST', title: g.close ? 'CHAPTER COMPLETE' : (g.mission?.title || 'NEXT QUEST'),
      quote: g.close ? 'Come and see me when you can, matey.' : 'Come and find me when you\'re ready for the next job.',
      objective: returnLine(), log: logHtml() + journalHtml(), ok: 'AYE' };
    const q = nextQuest(); if (!q) return { who: 'redcoat', alt: null, kicker: 'QUESTS', quote: 'That\'s the whole tale so far, matey. The next chapter comes in with the tide.', log: logHtml() + journalHtml(), ok: 'AYE' };
    return { who: 'redcoat', alt: null, no: null, dismiss: true, kicker: questKicker(q), title: q.title, quote: q.briefing, objective: q.objective, reward: rewardLine(), ok: 'START QUEST', onOk: () => startQuest(q) }; }
  function startQuest(q) { if (anyActive()) return; st.lq.cur = q.id; save(); hudSig = ''; pulse(); banner('QUEST', esc(q.place.toUpperCase()), 2000); }
  function cancelCave() { st.cave.on = false; st.cave.off = true; st.cave.msg = ''; save(); hudSig = ''; banner('QUEST CANCELLED', 'THE GOLDEN IDOL · Neon Ned can start it again', 2000, true); }
  // a board quest's own giver (a non-hub contact): CANCEL QUEST only, like the hub
  function questTalk(c) { const cur = curQuest(); if (!cur || cur.giver !== c.id) return false;
    openCard({ who: c.id, alt: null, kicker: questKicker(cur), title: cur.title, quote: cur.briefing, objective: cur.objective, no: null, dismiss: true, okKey: false, ok: 'CANCEL QUEST', onOk: () => cancelQuest() }); return true; }
  function cancelQuest() { const q = curQuest(); if (!q) return; st.lq.cur = null; save(); hudSig = ''; banner('QUEST CANCELLED', esc(q.title), 1800, true); }
  const questKicker = (q) => 'QUEST · ' + q.place.toUpperCase();
  function rollDay() { const d = dayUTC(); if (st.lq.day !== d) { st.lq.day = d; st.lq.paid = 0; } }
  function rewardLine() { return `REWARD <b>${fmtB(QUEST_REWARD.booty)} Booty</b> + <b>🔶 ${QUEST_REWARD.shards} IDOL SHARD</b>`; }
  const questTarget = () => { const q = curQuest(); if (!q) return null; const p = qPos(q); return { x: p.x, z: p.z, r: q.r || 3, kind: 'quest', name: q.place }; };
  const qSpot = { id: 'story_quest', kind: 'story_quest', x: 0, z: 0, r: 2.6, mapHidden: true, used: false, src: { hidden: () => !curQuest() || !!cardOpen }, get label() { const q = curQuest(); return q ? `SEARCH · ${q.place.toUpperCase()}` : ''; } };
  world.footInteract.push(qSpot);
  function questDone() { const q = curQuest(); if (!q) return; st.lq.cur = null; st.lq.i = (st.lq.i | 0) + 1; save(); hudSig = '';
    const { spot, paid } = payout(q.id), t0 = Date.now(); banner('MISSION PASSED', esc(q.title), 2400);
    paid.then((r) => setTimeout(() => openCard({ who: q.giver, remote: true, kicker: questKicker(q), title: 'MISSION PASSED', quote: q.pass,
      stats: [bootyStat(r)], reward: payMessage(r).text, ok: 'NICE' }), Math.max(0, 2200 - (Date.now() - t0)))); }
  // the real bag (js/inventory/ui.js data from inv_state): null = not loaded / not signed in
  let invOverride = null;   // dev / screenshot hook only (_dev.invShards): the local build has no signed-in bag
  function invShards() { if (invOverride !== null) return invOverride; const d = inventory()?.data; if (!d || !Array.isArray(d.items)) return null;
    let n = 0; for (const it of d.items) if (it?.item === 'val:idol_shard' && it.source !== 'carry_buy') n += +it.qty || 0; return n; }
  // the Skull Cave quest: starts whenever the BAG holds 21+ shards (also if you already had them), pauses honestly below 21
  const caveQ = () => world.footInteract.find(q => q.id === 'cave'), altarQ = () => world.footInteract.find(q => q.id === 'skull_idol_altar');
  const caveTarget = () => { const q = st.cave.phase === 'altar' ? altarQ() : caveQ(); return q ? { x: q.x, z: q.z, r: st.cave.phase === 'altar' ? 2.2 : 4, kind: 'cave', name: st.cave.phase === 'altar' ? 'IDOL ALTAR' : 'SKULL CAVE' } : null; };
  let caveCalled = false, invAsked = false;
  function questTick(foot) { const W = walker.w, n = invShards();
    if (n === null && foot && !invAsked) { invAsked = true; try { inventory()?.refresh?.()?.catch?.(() => {}); } catch {} }   // one read (inv_state), the same call opening the bag makes
    if (n !== null) {
      if (n >= IDOL_NEED && !st.ch.close && !st.cave.on && !st.cave.off && !anyActive() && !cardOpen && foot && Date.now() - (st.cave.okT || 0) > 30000) beginCave(n, false);   // waits (silently) until no other job is on
      if (n < IDOL_NEED && st.cave.off) { st.cave.off = false; save(false); }
      if (n < IDOL_NEED && st.cave.on) { st.cave.on = false; save(false); hudSig = ''; toast(`SKULL CAVE QUEST PAUSED<br><small>you have ${n}/${IDOL_NEED} idol shards in your bag · it starts again at ${IDOL_NEED}</small>`, 3200); } }
    if (st.cave.on && st.cave.phase === 'cave') { const q = caveQ(), a = altarQ(); if ((q && Math.hypot(W.x - q.x, W.z - q.z) < 9) || (a && Math.hypot(W.x - a.x, W.z - a.z) < 8)) { st.cave.phase = 'altar'; save(); hudSig = ''; pulse(); toast('💀 THE SKULL CAVE<br><small>the Idol Altar is at the back of the cave</small>', 2600); } }
    if (!caveCalled && foot && !cardOpen && !anyActive() && st.ch.done.length && nextGiver()) { caveCalled = true; const g = nextGiver();
      setTimeout(() => { if (cardOpen || anyActive() || !nextGiver()) return; toast(`${g.name} HAS THE NEXT QUEST`, 2800); }, 9000); } }
  function beginCave(n, progress = true) { st.cave = { on: true, phase: 'cave', t: Date.now(), forged: st.cave.forged | 0 }; save(progress); hudSig = ''; pulse(); startCave(n); }
  function startCave(n) { banner('NEW QUEST', 'THE GOLDEN IDOL', 2400);
    setTimeout(() => openCard({ who: 'ned', remote: true, kicker: 'QUEST · SKULL CAVE', title: 'THE GOLDEN IDOL', quote: `${n} idol shards? That's enough to make the idol whole. Take them up to the <b>Skull Cave</b> and lay them on the <b>Idol Altar</b> at the back. Don't sell it to anyone but me.`,
      objective: `Use the <b>Idol Altar</b> in the <b>Skull Cave</b> (${IDOL_NEED} shards)`, ok: 'ON MY WAY' }), 2200); }
  // the altar's real answer (js/inventory/ui.js echo of inv_idol_forge)
  addEventListener('pfp-idol-done', (e) => { if (!st.cave.on) return; const r = e.detail?.r;
    if (r?.ok) { st.cave = { on: false, phase: 'cave', okT: Date.now(), forged: (st.cave.forged | 0) + 1 }; save(); hudSig = ''; setTimeout(() => banner('QUEST COMPLETE', 'THE GOLDEN IDOL IS WHOLE', 3200), 1200); return; }
    if (r?.why === 'need shards') { const have = r.have | 0; st.cave.msg = `the altar wants ${r.need}, you have ${have}`; if (have < IDOL_NEED) { st.cave.on = false; st.cave.okT = Date.now(); try { inventory()?.refresh?.()?.catch?.(() => {}); } catch {} toast(`YOU MADE IT TO THE SKULL CAVE<br><small>but the idol needs ${r.need} shards · you have ${have} · the quest comes back at ${IDOL_NEED}</small>`, 3600); } save(); hudSig = ''; return; }
    st.cave.msg = 'sign in to the pirate network first'; save(); hudSig = ''; });
  // a quest shard's real answer (echo of inv_find)
  addEventListener('pfp-find-done', (e) => { const d = e.detail || {}; if (!d.quest) return; const r = d.r;
    setTimeout(() => { if (r?.ok) toast('🔶 IDOL SHARD', 1600); else if (r && r.why !== 'already paid' && r.why !== 'found today') toast("Couldn't add the shard, try again", 2000); }, 4800); });

  // ---------------- per frame ----------------
  let t0 = performance.now(), hudAcc = 0, wasOn = false;
  function tick(dt) {
    const on = !!isOn(), foot = on && onFoot(); const W = walker.w;
    if (on && !wasOn && !st.greeted && foot) { st.greeted = true; save(false); setTimeout(() => toast('📜 NEW CONTACT<br><small>CAP\'N REDCOAT is waiting on Harbor Plaza · look for the <b style="color:#ffcd3c">R</b> on your map</small>', 3600), 2600); }
    wasOn = on && foot;
    camTick(dt);
    const winter = !!isWinter();
    if (redcoatDress && redcoatWinter !== winter) {
      redcoatWinter = winter;
      redcoatDress(C.redcoat.fig, redcoatWardrobe(C.redcoat, winter));
    }
    // contacts: face you when you're close, nameplate when near
    for (const c of CONTACTS) { const d = Math.hypot(W.x - c.x, W.z - c.z);
      c.plate.visible = foot && d < 22 && !!c.fig && !(camera && camera.position.distanceToSquared(_v.set(c.x, c.y + 2.42, c.z)) < 6.25); if (c.plate.visible) c.plate.material.opacity = Math.min(1, (22 - d) / 5);
      if (c.fx && c.p) fxTick(c);
      const want = foot && d < 6.5 ? Math.atan2(W.x - c.x, W.z - c.z) : c.rest; let dd = want - c.yaw; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); c.yaw += dd * Math.min(1, dt * 2.6); c.g.rotation.y = c.yaw; }
    // the beacon
    if (on && !W.freeSwimming) caskTick();
    const job = step()?.s;
    const sailing = on && !foot && !cardOpen && !mgBusy && job?.type === 'course';
    if (courseRun.tick(sailing ? job.course : null, st.ch.gates, sailing ? ship() : null, dt)) {
      st.ch.gates++;
      const next = courseGate(job.course, st.ch.gates);
      if (!next) stepDone();
      else {
        save(); hudSig = '';
        toast(`⚓ GATE ${st.ch.gates}/${COURSES[job.course].length} · ${esc(next.name)} ahead`, 1600);
        try { sfx?.coin?.(); } catch {}
      }
    }
    { const S = step(); if (S?.s?.limit && st.ch.since && !cardOpen && !mgBusy && (Date.now() - st.ch.since) / 1000 > S.s.limit) restartStep('out of time', false); else if (S?.s?.limit) { const left = Math.ceil(S.s.limit - (Date.now() - st.ch.since) / 1000); if (left !== st.ch._tl) { st.ch._tl = left; hudSig = ''; } } }
    const gNext = on ? nextGiver() : null;
    if (gNext?.pos) { gSpot.x = gNext.pos.x; gSpot.z = gNext.pos.z; }
    const gy = gNext?.pos ? world.ground(gNext.pos.x, gNext.pos.z) : 0;
    const pulse = 0.85 + 0.12 * Math.sin(performance.now() / 280);
    for (const c of CONTACTS) if (c.bang) { const show = on && !!gNext && gNext.id === c.id; c.bang.visible = show; if (show) c.bang.scale.set(pulse, pulse, 1); }
    if (gNext && gNext.virtual && gNext.pos) { bang.visible = on; bang.position.set(gNext.pos.x, gy + 2.85, gNext.pos.z); const pulse = 0.85 + 0.12 * Math.sin(performance.now() / 280); bang.scale.set(pulse, pulse, 1); }
    else bang.visible = false;
    const T = on ? target() : null;
    if (T && T.kind !== 'course') { bc.visible = true; const y = (T.kind === 'contact' && C[T.id]?.y != null) ? C[T.id].y : world.ground(T.x, T.z); bc.position.set(T.x, y, T.z);
      const d = Math.hypot(W.x - T.x, W.z - T.z), tt = (performance.now() - t0) / 1000;
      ringM.visible = T.kind !== 'contact' && T.kind !== 'fight'; beam.visible = d > 9; beam.material.opacity = Math.min(1, (d - 9) / 12);
      chev.position.y = (T.kind === 'contact' ? 3.05 : 2.4) + Math.sin(tt * 2.4) * 0.12; chev.rotation.y = tt * 1.5; chev.visible = T.kind === 'contact' ? d > 7 : T.kind !== 'fight'; }
    else bc.visible = false;
    // the fight
    if (st.fight || pve.list.length) pve.tick(dt, now());
    // the pit: shown from the M3 briefing on, torches flicker
    { const show = on && pitOn() && Math.hypot(W.x - PIT.x, W.z - PIT.z) < 140; if (pit.visible !== show) pit.visible = show;
      if (show) { const tt = performance.now() / 1000;
        if (camera) for (const q of posts) { const v = Math.hypot(camera.position.x - PIT.x - q.position.x, camera.position.z - PIT.z - q.position.z) > 1.9; if (q.visible !== v) q.visible = v; } torches.forEach((f, i) => { const k = 1 + 0.09 * Math.sin(tt * 11 + i * 2.1) + 0.05 * Math.sin(tt * 23 + i); f.scale.set(0.5 * k, 0.62 * k * (1 + 0.05 * Math.sin(tt * 17 + i)), 1); }); } }
    if (st.fight) { if (!on || !foot) { st.fight = false; pve.clear('story'); unwrapPve(); hudSig = ''; } else if (Math.hypot(W.x - ARENA.x, W.z - ARENA.z) > ARENA.r) fail('YOU LEFT THE BATTERY'); }
    // HUD (4 Hz)
    if ((hudAcc += dt) < 0.25) return; hudAcc = 0;
    { const q = curQuest(); if (q) { const p = qPos(q); qSpot.x = p.x; qSpot.z = p.z; } }
    { const sp = on ? stepSpot() : null; if (sp) { sSpot.x = sp.x; sSpot.z = sp.z; sSpot.r = sp.r; }
      drawSignalBoard(foot && sp?.gallery && Math.hypot(W.x - sp.x, W.z - sp.z) < 32 ? sp : null);
      const gv = !!sp && !st.fight && !sp.gallery && Math.hypot(W.x - (sp?.x || 0), W.z - (sp?.z || 0)) < 25; glint.visible = gv; if (gv) { glint.position.set(sp.x, world.ground(sp.x, sp.z), sp.z); const k = 0.45 + 0.25 * Math.sin(performance.now() / 260); glint.userData.sp.scale.set(k, k, 1); } }
    { const S = step(); if (S && foot && !cardOpen && !mgBusy && !st.ch.hinted && hintAvailable(S) && hintReady(st.ch.since, Date.now())) { st.ch.hinted = true; save(false); hudSig = ''; toast(`🧭 STUCK?<br><small>open your objective for a map hint (${HINT_AFTER_S} s on this clue)</small>`, 3200); } }
    if (on && !W.freeSwimming) questTick(foot);
    drawWreckBuoy(foot && !!step()?.s.gallery, W, now());
    hud(on, foot, T);
  }
  function hud(on, foot, T) {
    if (qBtn) { const v = !!on && anyActive(); if (qBtn.hidden === v) qBtn.hidden = !v; }
    const m = mode(), show = on && !!m && !cardOpen && !mgBusy && !topLayer() && !document.documentElement.classList.contains('hud-hide');
    if (!show) { if (obj.classList.contains('on')) obj.classList.remove('on'); return; }
    const W = walker.w;
    const pos = foot ? W : ship();
    const heading = !foot && T?.kind === 'course' ? courseBearing(T, pos) : '';
    const raw = T && pos && (foot || heading || step()?.s.type === 'cask') ? Math.round(Math.hypot(pos.x - T.x, pos.z - T.z)) : null;
    const d = raw > 99 ? Math.round(raw / 10) * 10 : raw;
    const galleryJob = m === 'ch' && step()?.s.gallery && causewayLight?.top;
    const portable = m === 'ch' && (step()?.s.type === 'choice' || (step()?.s.type === 'game' && !step()?.s.at));
    const travel = portable ? '' : galleryJob && foot ? (onGallery(W) ? 'Read the keeper’s signal table' : 'Follow the Causeway Light’s outside stairs') :
      missionTravelHint(m === 'ch' ? step()?.s.type : null, foot, st.ch.carry);
    const sig = [m, st.ch.cur, st.ch.s, st.ch.ret, st.ch.close, (st.ch.got || []).length, st.ch.wave | 0, st.ch._tl | 0, st.ch.kills, st.ch.wager, st.ch.carry, st.ch.hint, st.ch.hinted, st.fight, st.lq.cur, st.cave.phase, st.cave.msg, st.ch.gates, heading, travel, d ?? ''].join('|');
    if (sig !== hudSig) { hudSig = sig; let h = '', o = '';
      if (m === 'ch') { const S = step(); h = `${S.m.title} · ${stageLabel(S, st.ch)}`; o = objLine(true); }
      else if (m === 'ret') { h = 'QUEST'; o = returnLine(); }
      else if (m === 'lq') { const q = curQuest(); h = `QUEST · ${q.place.toUpperCase()}`; o = q.objective; }
      else { h = 'THE GOLDEN IDOL · SKULL CAVE'; o = st.cave.phase === 'altar' ? `Use the <b>Idol Altar</b> at the back of the cave` : `Take your <b>${IDOL_NEED} idol shards</b> to the <b>Skull Cave</b>`; if (st.cave.msg) o += ` <span class="so-d">· ${esc(st.cave.msg)}</span>`; }
      obj.querySelector('.so-h').textContent = h;
      obj.querySelector('.so-o').innerHTML = `${o}${d !== null && d > 4 && !st.fight ? `<span class="so-d">· ${heading ? heading + ' ' : ''}${d} m</span>` : ''}${travel ? `<span class="so-d">· ${travel}</span>` : ''}`; }
    // sit right under the top-left HUD stack (captain card + INVENTORY / ⚙ row), whatever its height on this screen
    const tl = document.getElementById('hud-inv-row') || document.getElementById('hud-tl'); const r = tl?.getBoundingClientRect?.();
    const top = r && r.bottom > 0 ? Math.round(r.bottom + 8) : 100, left = r && r.width ? Math.round(r.left) : 8;
    if (obj._t !== top || obj._l !== left) { obj._t = top; obj._l = left; obj.style.top = top + 'px'; obj.style.left = left + 'px'; }
    obj.classList.add('on');
  }

  function objLine(tracker = false) { const S = step(); if (!S) return ''; const s = S.s; let o = s.gallery && !causewayLight?.top ? 'Read <b>the keeper’s orders</b> at the foot of Causeway Light' : s.obj;
    if (s.type === 'course') {
      const gate = courseGate(s.course, st.ch.gates);
      if (gate) o = `Steer between the buoys · <b>${esc(gate.name)}</b> <i>${st.ch.gates+1}/${COURSES[s.course].length}</i>`;
    }
    if (tracker && ((s.type === 'game' && !s.at) || s.type === 'choice'))
      o += ` <span class="so-d">· tap to ${s.type === 'choice' ? 'choose' : 'play'}</span>`;
    if (s.type === 'wager') o += ` <i>${fmtB(st.ch.wager)}/${fmtB(s.need)}</i>`;
    if (s.type === 'fight' && st.fight) o = `Beat the <b>Blackwake raiders</b> in the pit <i>${st.ch.kills | 0}/${s.n || NEED}</i>`;
    if ((s.type === 'sink' || s.type === 'seagold') && (s.n || 1) > 1) o += ` <i>${st.ch.kills | 0}/${s.n}</i>`;
    if (s.type === 'event' && (s.n || 1) > 1) o += ` <i>${st.ch.kills | 0}/${s.n}</i>`;
    if (s.type === 'frags') o += ` <i>${(st.ch.got || []).length}/${s.need || (s.parts || []).length}</i>`;
    if (s.limit) o += ` <i>⏱ ${Math.max(0, Math.ceil(s.limit - (Date.now() - st.ch.since) / 1000))}s</i>`;
    if (st.fight && s.type === 'fight' && Array.isArray(s.waves) && s.waves.length > 1) o = `PHASE ${(st.ch.wave | 0) + 1}/${s.waves.length} · beat the <b>${esc(s.foe || 'Blackwake raiders')}</b> <i>${st.ch.kills | 0}/${fightNeed(s)}</i>`;
    if (s.type === 'cask' && !st.ch.carry) o = `The cask went down with your ship: get another from <b>${esc(C[s.from]?.name || 'the fence')}</b>`;
    if (s.type === 'deliver' && !st.ch.carry) o = `You dropped <b>${esc(String(s.item || 'it').toLowerCase())}</b>: pick it back up where you fell`;
    if ((tracker || !firstDig(S)) && hintAvailable(S)) o += ' <span class="so-d">· tap for a hint</span>';
    return o; }
  function pitOn() { const S = step(); if (!S) return false; const s = S.s; return s.type === 'fight' || (s.type === 'search' && Array.isArray(s.at) && Math.hypot(s.at[0] - PIT.x, s.at[1] - PIT.z) < PIT.r + 2); }
  if (pay.pending().length) setTimeout(() => toast('💰 FINISHING AN UNPAID QUEST REWARD…', 2000), 15500);
  // BANKSY Dec 7: prestige resets quests to Chapter 1. Only when the server prestige level rises past the level
  // this quest save was stamped with. The first time we learn a level, stamp it and do not reset (no retro wipe).
  function freshChapter() { return { done: [], cur: null, s: 0, since: 0, hint: false, carry: false, drop: null, wager: 0, kills: 0, t0: 0, hinted: false, flags: {}, got: [], mg: 0, ret: false, close: null, prestige: st.ch.prestige ?? null }; }
  function applyQuestPrestige(lv, accepted) {
    lv = Math.max(0, Math.min(100, lv | 0));
    const stored = st.ch.prestige;
    if (stored == null && !accepted) { st.ch.prestige = lv; save(false); return; }
    if (accepted || lv > (stored ?? -1)) {
      const keep = lv;
      invalidateStep(); if (cardOpen) closeCard('x');
      st.ch = freshChapter(); st.ch.prestige = keep;
      st.lq = { cur: null, i: 0, day: st.lq?.day || '', paid: 0, n: 0 };
      if (st.fight) { st.fight = false; try { pve.clear('story'); unwrapPve(); } catch {} }
      save(); hudSig = '';
    }
  }
  addEventListener('pfp-prestige', (e) => { const lv = e.detail?.level; if (Number.isFinite(+lv)) applyQuestPrestige(+lv, false); });
  addEventListener('pfp-prestige-accepted', (e) => { const lv = e.detail?.level; if (Number.isFinite(+lv)) applyQuestPrestige(+lv, true); });

  const api = { tick, interact, label, target, blips, questStart, contacts: CONTACTS, menu: () => missionMenu(), active: () => anyActive(), /* [pad-parity] quest log from a pad (LB on foot / pause menu) */ get mission() { return st.ch.cur; }, get cardOpen() { return !!cardOpen; },
    // dev / screenshot hooks (local only: nothing here touches the server except _dev.pay, which goes through the normal client)
    _dev: { hub: () => hubState({ mission: missionOn(), quest: !!curQuest(), cave: !!st.cave.on }), st, step, start: (id) => startMission(MISSIONS.find(m => m.id === id) || nextMission(st.ch)), done: () => stepDone(), clue: () => showClue(),
      hint: () => { st.ch.hint = true; hudSig = ''; }, stuck: () => { st.ch.since = Date.now() - HINT_AFTER_S * 1000 - 1; hudSig = ''; }, invShards: (n) => { invOverride = n === undefined || n === null ? null : +n; hudSig = ''; return invShards(); },
      log: () => chapterLog(st.ch), menu: () => missionMenu(), hubCard, openCard, closeCard, banner, startFight, talk: (id) => talk(C[id]), pve, pay, active: () => anyActive(), mode: () => mode(),
      nextGiver, offerStart, offerClose, questStart, returnLine,
      reset: () => { invalidateStep(); st.fight = false; pve.clear('story'); unwrapPve(); st.ch = { done: [], cur: null, s: 0, since: 0, hint: false, carry: false, drop: null, wager: 0, kills: 0, t0: 0, ret: false, close: null }; save(); hudSig = ''; } } };
  return api;
}
