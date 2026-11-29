// [story-missions] BANKSY t388u/t389u (Nov 29): "How can we add more of a story line to pirate game? Missions like gta online" ->
// "Start those, for now make the npc pirate characters". ONE module, flag: STORY_ON (?story=0 = off, nothing built, no prompts).
// GTA Online-style contact missions in the harbor, CHAPTER 1 · THE RUGGED LEDGER (3 chained missions):
//   CONTACTS = three PUMPFUN PIRATES NFT characters (the V7 player body through pirateFigure + gear + setBodyLook, exactly the way the casino
//   dealers are dressed: js/island/casino.js). Hair shape, tattoo and eye shape are the V7 body's own (never touched); only clothes,
//   accessories and skin / hair / eye COLOURS are set, picked from the NFT's traits (#325, #74, #100: the briefing card shows the real NFT).
//   No hook on any of them (none of the three NFTs has the hook arm). Lazy-built when the camera first comes near (LOD), idle clip,
//   a small collider, a nameplate, and a TALK prompt through the dock's own prompt list (world.footInteract, like the money-makers).
//   M1 X MARKS THE SPOT  talk to CAP'N REDCOAT (Harbor Plaza) -> DIG at DIG SITE 6 by the south berths (the island's own dig chest, LOCAL
//                        only: no map, no server dig, no gold) -> MISSION PASSED
//   M2 SPECIAL DELIVERY  Redcoat's message -> carry the ledger to NEON NED (Hill Street) -> TALK -> MISSION PASSED
//   M3 RUG RAT AMBUSH    Ned's briefing -> meet GOLDIE on the Cannon Headland battery -> 3 SKELETON RAIDERS (the money-makers' own PvE enemy, its own
//                        sword / musket hooks) -> back to Redcoat -> CHAPTER COMPLETE. KO'd or running off = MISSION FAILED · RETRY / QUIT.
// GTA feel: briefing card (parchment, the NFT portrait), a gold route on the minimap + big map (js/islandMap.js st.mission), a world beacon,
// a live objective line under the top-left HUD stack (never in the phone top-centre stack), MISSION PASSED / FAILED banners, a chapter card.
// Progress: localStorage 'pfp_story_v1' only. NO Booty, NO server call, NO inventory item, NO DB / edge function: purely client-side.
import { HUB_ON, CH1_ACTIVE, HUB_CANCEL_TO, hubState } from './questHub.js';
import * as THREE from 'three';
import { createEnemies } from '../island/moneyMakers/enemies.js';
import { padActive, padGlyph, topLayer } from '../gamepad.js';

const Q = typeof location !== 'undefined' ? location.search : '';
export const STORY_ON = !/[?&]story=0(&|$)/.test(Q);
const KEY = 'pfp_story_v1';
const DIG_ID = 'dig6';                     // the mainland dig site right by the south berths (js/island/digSpots.js; position unchanged)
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

// ---- LOCATION QUESTS: the FRAMEWORK (BANKSY t398u/t401u Nov 29: "they get a shard after each quest and 1000 booty" · "Once you get that we need
// to brainstorm quests"). The real roster is NOT written yet: register quests here later. One active at a time, offered by an existing contact
// (giver = a CONTACTS id), cycled forever (not capped). Each entry:
//   { id, place (a REAL island place name), fx, fz (FOOT frame, js/island/foot.js) or hx, hz (harbor frame), r (arrive radius m), giver,
//     title, briefing (giver's offer line), objective (HUD line, html), pass (giver's line on the MISSION PASSED card), placeholder? }
// Complete = reach the place and press E on the search spot -> MISSION PASSED -> QUEST_REWARD.
export const QUESTS = [
  // PLACEHOLDER (example only, replace after the brainstorm): proves the flow end to end; the place + coords are real.
  { id: 'example_cottages', placeholder: true, place: 'Cottage neighborhood', fx: -376, fz: -135, r: 3.2, giver: 'redcoat', title: 'EXAMPLE QUEST · THE COTTAGES',
    briefing: '(Example quest, the real ones are coming.) Head up to the <b>Cottage neighborhood</b> and search the spot I marked on your map.', objective: 'Search the marked spot in the <b>Cottage neighborhood</b>', pass: '(Example) Found it. Now you know the way to the cottages.' },
  // PLACEHOLDER 2 (example only)
  { id: 'example_stones', placeholder: true, place: 'Stepping stones', fx: -262, fz: -154.5, r: 3.2, giver: 'redcoat', title: 'EXAMPLE QUEST · STEPPING STONES',
    briefing: '(Example quest, the real ones are coming.) Go down to the <b>Stepping stones</b> by the lagoon and search the marked spot.', objective: 'Search the marked spot at the <b>Stepping stones</b>', pass: '(Example) Found it. The lagoon is yours now.' },
];
// per quest complete: 1 idol shard + 1000 Booty. The shard goes through the existing pfp-find -> inv_find path; the edge only takes the spot ids
// jungle_shard_0..6 once per id per day: the daily map shards use 0..4 (js/dock/idolShards.js), so quests get _5 and _6 = 2 real shards a day.
// Booty: there is NO server payout for quests (the edge only pays capped money-maker contracts / waves / casino), so 1000 is a PREVIEW, never added.
export const QUEST_REWARD = { shards: 1, booty: 1000, bootyPaid: false, spots: ['jungle_shard_5', 'jungle_shard_6'] };
export const IDOL_NEED = 21;                  // the altar (supabase/functions/pvp/invCatalog.ts IDOL_SHARDS = 21): the Skull Cave quest starts at 21 in the bag
const dayUTC = () => new Date().toISOString().slice(0, 10);   // the server's day (inv_find once-a-day keys)

// ---- chapter script (step = where you are; a mission = a run of steps) ----
const MISSIONS = [
  { n: 1, title: 'X MARKS THE SPOT', from: 'redcoat' },
  { n: 2, title: 'SPECIAL DELIVERY', from: 'redcoat' },
  { n: 3, title: 'RUG RAT AMBUSH', from: 'ned' },
];
const CHAPTER = 'CHAPTER 1 · THE RUGGED LEDGER';
// step: 0 talk Redcoat · 1 dig · 2 deliver to Ned · 3 Ned's M3 briefing · 4 meet Goldie · 5 fight · 6 back to Redcoat · 7 done
const MISSION_OF = [0, 0, 1, 2, 2, 2, 2, -1];
const OBJ = [
  () => 'Talk to <b>Cap\'n Redcoat</b> at Harbor Plaza',
  () => 'Dig up the ledger at the <b>X</b> by the south berths',
  () => 'Take the ledger to <b>Neon Ned</b> on Hill Street',
  () => 'Talk to <b>Neon Ned</b> on Hill Street',
  () => 'Meet <b>Goldie</b> at the Cannon Headland battery',
  (s) => `Defeat the <b>skeleton raiders</b> in the pit <i>${s.kills | 0}/${NEED}</i>`,
  () => 'Return to <b>Cap\'n Redcoat</b> at Harbor Plaza',
  () => '',
];
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const CSS = `
#story-obj{position:fixed;z-index:9;left:calc(var(--safe-l,0px) + 8px);top:100px;max-width:min(300px,58vw);display:none;pointer-events:auto;cursor:pointer;
  background:rgba(22,22,22,.86);border:1.5px solid #ffcd77;border-radius:12px;padding:4px 11px 5px 10px;color:#fff;font-family:'Just Another Hand',cursive;
  box-shadow:0 3px 12px rgba(0,0,0,.35);line-height:1.02;-webkit-tap-highlight-color:transparent;transition:opacity .25s}
#story-obj.on{display:block}
#story-obj .so-h{font-size:15px;letter-spacing:.06em;color:#ffcd77;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#story-obj .so-o{font-size:20px;letter-spacing:.02em;margin-top:1px}
#story-obj .so-o b{color:#ffcd3c;font-weight:400}#story-obj .so-o i{font-style:normal;color:#fff;background:#7b1515;border-radius:6px;padding:0 5px;margin-left:3px}
#story-obj .so-d{color:#ffcd77;font-size:16px;margin-left:4px;white-space:nowrap}
#story-obj.pulse{animation:soPulse 1s ease-in-out 3}@keyframes soPulse{50%{box-shadow:0 0 16px #ffcd3c;border-color:#fff}}
html.hud-hide #story-obj,html.pfp-inhull #story-obj{display:none!important}
@media (max-width:600px),(max-height:520px){#story-obj .so-h{font-size:13px}#story-obj .so-o{font-size:17px}#story-obj .so-d{font-size:14px}}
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
`;

export function createStory({ scene, camera = null, world, layout, walker, pirate, battle, toast, inventory = () => null, shards = () => null, sfx = null, low = false, now = () => performance.now() / 1000, isOn = () => true, onFoot = () => true, treasure = null }) {
  if (!STORY_ON) return null;
  const st = load();
  const root = new THREE.Group(); root.name = 'story_missions'; scene.add(root);
  const _v = new THREE.Vector3();

  // ---------------- contacts ----------------
  const LOD_FAR = low ? 70 : 95;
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
    return Promise.all([import('../pirates.js'), import('../pirateGear.js')]).then(([{ pirateFigure }, { setBodyLook }]) => {
      const fig = pirateFigure({ low, height: 1.8, female: false, clip: 'idle', gear: { ...c.gear },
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
    // centre: crossed cutlasses under a skull, in old red paint
    g.save(); g.translate(R, R); g.globalAlpha = 0.5; g.strokeStyle = '#8a2118'; g.fillStyle = '#8a2118'; const u = S / 512;
    for (const sg of [-1, 1]) { g.save(); g.rotate(sg * 0.72); g.lineWidth = 9 * u; g.beginPath(); g.moveTo(0, 74 * u); g.quadraticCurveTo(sg * 10 * u, -10 * u, 0, -84 * u); g.stroke(); g.lineWidth = 16 * u; g.beginPath(); g.moveTo(-18 * u, 62 * u); g.lineTo(18 * u, 62 * u); g.stroke(); g.restore(); }
    g.beginPath(); g.arc(0, -6 * u, 30 * u, 0, 6.283); g.fill(); g.fillRect(-16 * u, 14 * u, 32 * u, 18 * u); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1;
    for (const sx of [-1, 1]) { g.beginPath(); g.arc(sx * 11 * u, -8 * u, 7.5 * u, 0, 6.283); g.fill(); } g.beginPath(); g.moveTo(0, 2 * u); g.lineTo(-5 * u, 10 * u); g.lineTo(5 * u, 10 * u); g.fill(); g.restore();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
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

  // ---------------- PvE (M3): the money-makers' enemy kit, our own instance + tag ----------------
  const pve = createEnemies({ root, ground: (x, z) => world.ground(x, z), blocked: (x, z) => world.blocked(x, z),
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
    globalThis.PFP_STORY_PIT = (x, z) => st.step === 5 && Math.hypot(x - PIT.x, z - PIT.z) < PIT.r + 0.4; }
  function unwrapPve() { if (globalThis.PFP_PVE === pveWrap && pveWrap) globalThis.PFP_PVE = pveWrap.base; pveWrap = null; try { delete globalThis.PFP_STORY_PIT; } catch {} }
  function hurt(n) { const me = battle?.me; if (!me || st.step !== 5 || me.down > 0 || (me.guard || 0) > 0) return;
    me.hp = Math.max(0, (me.hp ?? 100) - n); me.lastHitT = performance.now() / 1000; try { sfx?.playerHit?.(0.6); } catch {}
    if (me.hp <= 0) { me.hp = 100; me.guard = 3; fail('THE RAIDERS OVERWHELMED YOU'); } }
  addEventListener('pfp-pve-kill', (e) => { if (e.detail?.tag !== 'story' || st.step !== 5) return; st.kills = (st.kills | 0) + 1; st.kos = (st.kos | 0) + 1; save(); hudSig = '';
    if (st.kills >= NEED) { setTimeout(() => { if (st.step === 5) { unwrapPve(); go(6); banner('AMBUSH CLEARED', 'now get that ledger back to Cap\'n Redcoat', 2600); } }, 900); }
    else toast(`💀 RAIDER DOWN · ${st.kills}/${NEED}`, 1200); });
  // the kit animates the walk, the swing, the hit squash and the death topple; on top of that a guard stance (elbows out, blade up) and
  // breathing while they stand, so a waiting raider never reads as a stiff mannequin (our own instance only; enemies.js untouched)
  function raiderPose() { const tt = performance.now() / 1000;
    for (const e of pve.list) { if (e.dead || !e.o?.userData?.arms?.length) continue; const U = e.o.userData, ph = tt * 2.3 + e.id * 1.7;
      const moving = e._px !== undefined && Math.hypot(e.x - e._px, e.z - e._pz) > 1e-4; e._px = e.x; e._pz = e.z; const still = !moving && !(e.swing > 0);
      U.arms[0].rotation.z = -0.24 - (still ? 0.05 * Math.sin(ph) : 0); U.arms[1].rotation.z = 0.2;
      if (still) { U.arms[1].rotation.x += -0.45 + 0.07 * Math.sin(ph); U.arms[0].rotation.x += -0.15; if (!(e.hitT > 0)) e.o.position.y += 0.022 * Math.sin(ph); } } }
  function startFight() {
    pve.clear('story'); st.kills = 0; st.fightT = performance.now();
    for (const [x, z] of RAIDERS) { const e = pve.spawn('raider', x, z, { tag: 'story', home: [PIT.x, PIT.z], leash: PIT.r - 4, aggro: 30, hp: 40 }); if (e) e.cool = 1.2 + Math.random() * 0.8; }
    wrapPve(); go(5); toast('⚔️ RAIDERS IN THE PIT!<br><small>step inside the ropes · your blade comes out · ' + (matchMedia('(pointer:coarse)').matches ? 'tap SWING' : 'R or click to swing') + '</small>', 2600);
  }

  // ---------------- state ----------------
  function load() { let s = null; try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {} s = s && s.v === 1 ? s : { v: 1, step: 0, retries: 0, kos: 0, t0: 0, greeted: false };
    if (s.step === 5) s.step = 4; s.step = Math.max(0, Math.min(7, s.step | 0));
    s.lq = { cur: null, i: 0, day: '', paid: 0, n: 0, ...(s.lq || {}) }; s.cave = { on: false, phase: 'cave', ...(s.cave || {}) }; return s; }   // a fight never resumes half-way: back to meeting Goldie
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, step: st.step, retries: st.retries | 0, kos: st.kos | 0, t0: st.t0 || 0, t1: st.t1 || 0, greeted: !!st.greeted, kills: st.kills | 0, lq: st.lq, cave: st.cave })); } catch {} }
  function go(step) { st.step = step; save(); hudSig = ''; pulse(); }

  // ---------------- UI: objective HUD, briefing card, banners ----------------
  const css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css);
  const obj = document.createElement('div'); obj.id = 'story-obj'; obj.setAttribute('role', 'status'); obj.innerHTML = '<div class="so-h"></div><div class="so-o"></div>'; document.body.appendChild(obj);
  for (const ev of ['pointerdown', 'touchstart', 'mousedown']) obj.addEventListener(ev, (x) => x.stopPropagation(), { passive: true });
  obj.addEventListener('click', (e) => { e.stopPropagation(); missionMenu(); });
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
    const c = C[o.who]; cardOpen = o; const alt = o.alt !== undefined ? o.alt : (!o.remote ? startAlt(c) : null); o._alt = alt; document.documentElement.classList.add('story-talk'); const ok = keyHint('ok'), no = keyHint('no');   // o.remote = a message / call (no camera swing)
    card.innerHTML = `<div class="sc-in${o.dismiss ? ' has-x' : ''}" role="dialog" aria-label="${esc(o.title || c.name)}">
      <div class="sc-pf"><img alt="${esc(c.name)}" src="assets/nft/${c.nft}.jpg"><div class="sc-nft">PUMPFUN PIRATE #${c.nft}</div></div>
      <div class="sc-tx"><div class="sc-k">${esc(o.kicker || CHAPTER)}</div><div class="sc-n">${esc(c.name)}<small>${esc(c.role)}</small></div>
        ${o.title ? `<div class="sc-t">${esc(o.title)}</div>` : ''}<div class="sc-q">“${o.quote}”</div>
        ${o.stats ? `<div class="sc-st">${o.stats.map(s => `<span>${s}</span>`).join('')}</div>` : ''}${o.reward ? `<div class="sc-rw">${o.reward}</div>` : ''}
        ${o.objective ? `<div class="sc-ob">🎯 ${o.objective}</div>` : ''}
        ${o.dismiss ? '<button type="button" class="sc-x" data-a="x" aria-label="Close">✕</button>' : ''}<div class="sc-bt">${alt ? `<button type="button" data-a="alt">${esc(alt.label)}</button>` : ''}${o.no ? `<button type="button" data-a="no">${esc(o.no)}${no ? `<kbd>${no}</kbd>` : ''}</button>` : ''}<button type="button" class="primary" data-a="ok" autofocus>${esc(o.ok || 'OK')}${ok && o.okKey !== false ? `<kbd>${ok}</kbd>` : ''}</button></div></div></div>`;
    card.querySelectorAll('button').forEach(b => b.addEventListener('click', (e) => { e.stopPropagation(); closeCard(b.dataset.a === 'ok' ? true : b.dataset.a === 'alt' ? 'alt' : b.dataset.a === 'x' ? 'x' : false); }));
    card.classList.add('on'); freeze(); if (!o.remote) talkCam(c); if (!o.remote) try { c.p?.talk?.(Math.min(6, 1.5 + String(o.quote).length / 40)); } catch {} try { sfx?.coin?.(); } catch {}
  }
  function closeCard(ok) { const o = cardOpen; if (!o) return; cardOpen = null; document.documentElement.classList.remove('story-talk'); card.classList.remove('on'); card.innerHTML = ''; releaseCam(); if (ok === 'x') return; if (ok === 'alt') return setTimeout(() => o._alt?.on?.(), 60); (ok ? o.onOk : o.onNo)?.(); }
  addEventListener('keydown', (e) => { if (!cardOpen) return;
    if (e.code === 'Enter' || e.code === 'KeyE' || e.code === 'Space') { closeCard(cardOpen.okKey === false ? 'x' : true); e.preventDefault(); e.stopImmediatePropagation(); }
    else if (e.code === 'Escape' || e.code === 'Backspace') { closeCard(cardOpen.dismiss ? 'x' : !cardOpen.no); e.preventDefault(); e.stopImmediatePropagation(); }
    else if (/^(Key[WASD]|Arrow|Shift)/.test(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  function freeze() { const w = walker.w; for (const k in w.keys) w.keys[k] = false; w.joy.on = false; w.joy.x = w.joy.y = 0; w.speed = 0; w.drags?.clear?.(); }
  // the GTA two-shot: the camera swings round to a 3/4 over your shoulder onto the contact's face while they talk (restored after)
  function talkCam(c) { const w = walker.w; if (!w.active) return; if (!camHold) camHold = { pitch: w.pitch, dist: w.dist };
    const to = Math.atan2(c.x - w.x, c.z - w.z); w.yaw = to; camHold.target = { camYaw: to + 0.62 * (c.camSide || 1), pitch: 0.16, dist: Math.max(3.2, Math.min(4.4, Math.hypot(c.x - w.x, c.z - w.z) + 1.6)) }; }
  function releaseCam() { if (!camHold) return; const w = walker.w; camHold.back = { pitch: camHold.pitch, dist: camHold.dist }; camHold.target = null; }
  function camTick(dt) { if (!camHold) return; const w = walker.w, k = Math.min(1, dt * 4);
    if (camHold.target) { const T = camHold.target; let d = T.camYaw - w.camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); w.camYaw += d * k; w.pitch += (T.pitch - w.pitch) * k; w.dist += (T.dist - w.dist) * k; w.look = performance.now(); }
    else if (camHold.back) { const B = camHold.back; w.pitch += (B.pitch - w.pitch) * k; w.dist += (B.dist - w.dist) * k; if (Math.abs(B.dist - w.dist) < 0.05) { w.pitch = B.pitch; w.dist = B.dist; camHold = null; } } }

  function missionMenu() { if (cardOpen) return; const h = hubCard(); if (h) openCard({ ...h, remote: true }); }
  function hintLine() { return ['Find me on the plaza, matey.', 'The X is by the south berths. Dig right on it.', 'Ned\'s on Hill Street. Don\'t stop for a drink.', 'Ned has more work for you.', 'Goldie\'s on the Cannon Headland. Keep your blade handy.', 'Clear the battery. All of them.', 'Bring it home, I\'ll be on the plaza.'][st.step] || ''; }
  const QUIT_TO = { 1: 0, 4: 3, 5: 4 };   // quit = back to that mission's briefing (M2 is a walk: nothing to quit)
  function quit() { const back = QUIT_TO[st.step]; if (back === undefined) return; if (st.step === 5) { pve.clear('story'); unwrapPve(); } go(back); banner('MISSION QUIT', 'talk to the contact to try again', 1800, true); }

  // ---------------- the script ----------------
  function talk(c) {
    const s = st.step;
    if (c.id !== 'redcoat' && questTalk(c)) return;   // a location quest offer / hand-in for this giver (chapter 1 work for them always goes first)
    if (c.id === 'redcoat' && HUB_ON) { const h = hubCard(); if (h) return openCard(h); }
    if (c.id === 'redcoat') {
      if (s === 0 && !anyActive()) return openCard({ who: 'redcoat', kicker: `${CHAPTER} · MISSION 1`, title: 'X MARKS THE SPOT',
        quote: 'Ahoy, fresh blood. Rug pullers cleaned out my stash last night, but they missed the one thing that matters: my <b>ledger</b>. Every wallet they used is in it. I buried it by the south berths before they boarded. Go dig it up before they come back.',
        objective: OBJ[1](), ok: 'ACCEPT', no: 'LATER', onOk: () => { if (!st.t0) st.t0 = Date.now(); go(1); banner('MISSION 1', 'X MARKS THE SPOT', 2000); } });
      if (s === 6) return openCard({ who: 'redcoat', kicker: CHAPTER, title: 'CHAPTER COMPLETE', quote: 'Ha! The ledger AND the raiders sent back to the deep. Ned has every rug puller\'s wallet now. This is only the start, matey. Next tide, we go after the ones who sent them.',
        stats: chapterStats(), reward: 'CHAPTER REWARD <b>2,500 Booty</b><small>preview build · not paid yet (no gold changes in this test)</small>', ok: 'CONTINUE', onOk: () => { st.t1 = Date.now(); go(7); banner('CHAPTER 1 COMPLETE', 'THE RUGGED LEDGER · chapter 2 coming soon', 3600); } });
      if (s === 7) return openCard({ who: 'redcoat', kicker: CHAPTER, quote: 'You did good. Keep your ears open, chapter 2 is coming with the next tide.', ok: 'AYE' });
      if (s === 0) return openCard({ who: 'redcoat', kicker: CHAPTER, quote: 'Ahoy. Good to see a friendly face on the plaza.', ok: 'AYE' });   // a board / cave quest is on: no Chapter 1 ACCEPT shown
      return openCard({ who: 'redcoat', kicker: CHAPTER, quote: hintLine(), objective: OBJ[s](st), ok: 'AYE' });
    }
    if (c.id === 'ned') {
      if (s === 2) return openCard({ who: 'ned', kicker: `${CHAPTER} · MISSION 2`, title: 'DELIVERED', quote: 'Redcoat\'s ledger? Let me see... oh, this is beautiful. Every rug puller\'s wallet, in ink. You just made a lot of very bad people very nervous.',
        ok: 'NICE', onOk: () => { go(3); banner('MISSION PASSED', 'SPECIAL DELIVERY', 2400); setTimeout(() => briefM3(), 2300); } });
      if (s === 3 && !anyActive()) return briefM3();
      return openCard({ who: 'ned', kicker: CHAPTER, quote: s < 2 || (s === 3 && anyActive()) ? 'Neon Ned, finest fence on the hill. Come back when you\'ve got something worth my time.' : s >= 7 ? 'Pleasure doing business, legend.' : hintLine(), objective: s < 7 && s >= 2 && !(s === 3 && anyActive()) ? OBJ[s](st) : '', ok: 'AYE' });
    }
    if (c.id === 'goldie') {
      if (s === 4) return openCard({ who: 'goldie', kicker: `${CHAPTER} · MISSION 3`, title: 'RUG RAT AMBUSH', quote: 'Shh. See them? Skeleton raiders, sent for the ledger. They\'re coming up the cliff right... now. Blades out!',
        ok: 'FIGHT', onOk: () => startFight() });
      return openCard({ who: 'goldie', kicker: CHAPTER, quote: s < 4 ? 'Best view on the island. Nothing sails past Goldie.' : s >= 6 ? 'Clean work. Redcoat owes you a drink.' : 'Eyes on the cliffs!', ok: 'AYE' });
    }
  }
  function briefM3() { if (st.step !== 3 || anyActive()) return; if (cardOpen) return setTimeout(briefM3, 400);
    openCard({ who: 'ned', kicker: `${CHAPTER} · MISSION 3`, title: 'RUG RAT AMBUSH', quote: 'Bad news: you were followed. Skeleton raiders, the rug pullers\' muscle. Goldie spotted them landing below the <b>Cannon Headland</b> battery. Get down there and send them back to the deep.',
      objective: OBJ[4](), ok: 'ACCEPT', no: 'LATER', onOk: () => { go(4); banner('MISSION 3', 'RUG RAT AMBUSH', 2000); } }); }
  function chapterStats() { const ms = st.t0 ? Date.now() - st.t0 : 0, m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60;
    return [`⏱ ${m}:${String(s).padStart(2, '0')}`, `💀 ${st.kos | 0} raiders`, `🔁 ${st.retries | 0} retries`]; }
  function digDone(q) {
    toast('📜 REDCOAT\'S LEDGER FOUND!', 2000);
    setTimeout(() => { go(2); banner('MISSION PASSED', 'X MARKS THE SPOT', 2400);
      setTimeout(() => openCard({ who: 'redcoat', kicker: `${CHAPTER} · MISSION 2 · MESSAGE`, title: 'SPECIAL DELIVERY', quote: 'You found it! Don\'t bring it here, they\'re watching the plaza. Take it straight to <b>Neon Ned</b> on Hill Street. He\'ll know who bought what.',
        objective: OBJ[2](), ok: 'ON MY WAY' }), 2300); }, 1900);
    void q;
  }
  let digging = false;
  function dig(q) { if (digging) return; digging = true; toast('DIGGING…', 1400);
    try { if (typeof treasure?.playLocal === 'function') treasure.playLocal(q); else { world.activate(q, now()); q.used = true; setTimeout(() => world.rearm(q), 9000); } } catch (e) { console.warn('[story] dig', e); }
    const W = walker.w; W.yaw = Math.atan2(q.x - W.x, q.z - W.z); freeze();
    setTimeout(() => { digging = false; digDone(q); }, 2400); }
  function fail(why) { if (st.step !== 5) return; pve.clear('story'); unwrapPve(); st.retries = (st.retries | 0) + 1; go(4);
    banner('MISSION FAILED', why, 2400, true);
    setTimeout(() => openCard({ who: 'goldie', kicker: `${CHAPTER} · MISSION 3`, title: 'MISSION FAILED', quote: why === 'YOU LEFT THE BATTERY' ? 'Where\'d you go?! They\'re still up here. Get back to the battery!' : 'They got you! Shake it off, they\'re regrouping. Again?',
      ok: 'RETRY', no: 'QUIT', onOk: () => { const c = C.goldie, x = c.q.x - 1.2, z = c.q.z; walker.enter(x, z, Math.atan2(ARENA.x - x, ARENA.z - z)); if (battle?.me) battle.me.hp = 100; startFight(); }, onNo: () => {} }), 1500);
  }

  // ---------------- dock hooks ----------------
  function talkLabel(c) { const s = st.step, on = (c.id === 'redcoat' && (s === 0 || s === 6)) || (c.id === 'ned' && (s === 2 || s === 3)) || (c.id === 'goldie' && s === 4);
    return `${on || questHot(c) ? '❗ ' : ''}TALK · ${c.name}`; }
  function label(q) { if (q?.id === DIG_ID && st.step === 1) return 'DIG · REDCOAT\'S LEDGER'; return null; }
  function interact(q) {
    if (q?.story && C[q.story]) { if (!cardOpen && !digging && st.step !== 5) talk(C[q.story]); return true; }
    if (q?.id === DIG_ID && st.step === 1) { dig(q); return true; }
    if (q?.kind === 'story_quest') { if (!cardOpen) questDone(); return true; }
    return false;
  }
  function targetOf() { const s = st.step;
    if (s === 1) { const q = world.footInteract.find(q => q.id === DIG_ID); return q ? { x: q.x, z: q.z, r: 3, kind: 'dig' } : null; }
    const c = s === 0 || s === 6 ? C.redcoat : s === 2 || s === 3 ? C.ned : s === 4 ? C.goldie : null;
    if (c) return { x: c.x, z: c.z, r: 2, kind: 'contact', id: c.id };
    if (s === 5) return { x: PIT.x, z: PIT.z, r: 8, kind: 'fight' };
    return null; }
  // map: st.mission = the route target (only once you've taken a job), st.contacts = the contact blips (always, until the chapter is done)
  const target = () => { const m = mode(); return m === 'ch1' ? targetOf() : m === 'lq' ? questTarget() : m === 'cave' ? caveTarget() : null; };
  const blips = () => CONTACTS.map(c => ({ x: c.x, z: c.z, letter: c.letter, hot: !!talkLabel(c).startsWith('❗') }));

  // ---------------- location quests + the Skull Cave quest ----------------
  const toH = layout?.footToHarbor || ((x, z) => [x, z]);
  const qPos = (q) => { if (q._h) return q._h; const [x, z] = q.hx !== undefined ? [q.hx, q.hz] : toH(q.fx, q.fz); return (q._h = { x, z }); };
  const curQuest = () => QUESTS.find(q => q.id === st.lq.cur) || null;
  const nextQuest = () => QUESTS.length ? QUESTS[(st.lq.i | 0) % QUESTS.length] : null;
  // which job the HUD / map pin / beacon follow: the cave (once you hold 21) > the fight > the one you took last
  // ONE JOB AT A TIME (BANKSY t403u/t404u: "Only one at a time" · "Don't lock it, just don't show it"): while a Chapter 1 mission, a board quest
  // or the Skull Cave quest is on, START QUEST (and Chapter 1's ACCEPT) is simply not on any card; only CANCEL QUEST for a board / cave quest.
  const anyActive = () => CH1_ACTIVE.has(st.step) || !!curQuest() || !!st.cave.on;
  function mode() { if (CH1_ACTIVE.has(st.step)) return 'ch1'; if (st.cave.on) return 'cave'; if (curQuest()) return 'lq'; return st.step === 3 ? 'ch1' : null; }
  const ch1Needs = (c) => (c.id === 'redcoat' && (st.step === 0 || st.step === 6)) || (c.id === 'ned' && (st.step === 2 || st.step === 3)) || (c.id === 'goldie' && (st.step === 4 || st.step === 5));
  const caveReady = () => !anyActive() && st.cave.off && (invShards() | 0) >= IDOL_NEED;   // cancelled earlier, still holding 21
  // the START QUEST button a contact's card gets when NOTHING is on (null = not shown at all)
  function startAlt(c) { if (anyActive()) return null;
    if (c.id === 'ned' && caveReady()) return { label: 'START QUEST', on: () => { st.cave.off = false; beginCave(invShards() | 0); } };
    const nx = nextQuest(); return nx && nx.giver === c.id ? { label: 'START QUEST', on: () => startQuest(nx) } : null; }
  function questHot(c) { return !ch1Needs(c) && !!startAlt(c); }
  // ---------------- the plaza QUEST HUB (Cap'n Redcoat): START QUEST when nothing is on, CANCEL QUEST when anything is (js/dock/questHub.js) ----------------
  // remote (objective tap / phone menu) = the same card without the camera swing. The ✕ / ESC just closes; on the CANCEL card E / Enter only closes too
  // (CANCEL needs a tap, a click or the pad's A), so the E you talk with can't throw a quest away.
  function hubCard() { const s = st.step, hs = hubState({ step: s, quest: !!curQuest(), cave: !!st.cave.on });
    if (hs === 'handin') return { who: 'redcoat', alt: null, kicker: CHAPTER, title: 'CHAPTER COMPLETE', quote: 'Ha! The ledger AND the raiders sent back to the deep. Ned has every rug puller\'s wallet now. This is only the start, matey. Next tide, we go after the ones who sent them.',
      stats: chapterStats(), reward: 'CHAPTER REWARD <b>2,500 Booty</b><small>preview build · not paid yet (no gold changes in this test)</small>', ok: 'CONTINUE', onOk: () => { st.t1 = Date.now(); go(7); banner('CHAPTER 1 COMPLETE', 'THE RUGGED LEDGER · chapter 2 coming soon', 3600); } };
    if (hs === 'cancel') { const base = { who: 'redcoat', alt: null, no: null, dismiss: true, okKey: false, ok: 'CANCEL QUEST' };
      if (curQuest()) { const q = curQuest(); return { ...base, kicker: questKicker(q), title: q.title, quote: 'You\'re on a job, matey. Finish it, or call it off.', objective: q.objective, reward: rewardLine(true), onOk: () => cancelQuest() }; }
      if (st.cave.on) return { ...base, kicker: 'QUEST · SKULL CAVE', title: 'THE GOLDEN IDOL', quote: 'Ned\'s idol job comes first. The altar\'s at the back of the Skull Cave.', objective: `Use the <b>Idol Altar</b> in the <b>Skull Cave</b> (${IDOL_NEED} shards)${st.cave.msg ? ' · ' + esc(st.cave.msg) : ''}`, onOk: () => cancelCave() };
      const m = MISSION_OF[s], M = MISSIONS[m];
      return { ...base, kicker: `${CHAPTER} · MISSION ${M?.n ?? ''}`, title: M?.title || CHAPTER, quote: hintLine(), objective: OBJ[s]?.(st) || '', onOk: () => cancelCh1() }; }
    const q = nextQuest(); if (!q) return { who: 'redcoat', alt: null, kicker: 'QUESTS', quote: 'No jobs on the board right now, matey.', ok: 'OK' };
    return { who: 'redcoat', alt: null, no: null, dismiss: true, kicker: questKicker(q), title: q.title, quote: q.briefing, objective: q.objective, reward: rewardLine(true), ok: 'START QUEST', onOk: () => startQuest(q) }; }
  function startQuest(q) { if (anyActive()) return; st.lq.cur = q.id; save(); hudSig = ''; pulse(); banner(q.placeholder ? 'EXAMPLE QUEST' : 'QUEST', q.place.toUpperCase(), 2000); }
  function cancelCave() { st.cave.on = false; st.cave.off = true; st.cave.msg = ''; save(); hudSig = ''; banner('QUEST CANCELLED', 'THE GOLDEN IDOL · Neon Ned can start it again', 2000, true); }
  function cancelCh1() { const back = HUB_CANCEL_TO[st.step]; if (back === undefined) return; if (st.step === 5) { pve.clear('story'); unwrapPve(); } go(back); hudSig = ''; banner('QUEST CANCELLED', `${CHAPTER} · talk to Cap'n Redcoat for a new one`, 2000, true); }
  // a board quest's own giver (a non-hub contact, none yet): CANCEL QUEST only, like the hub
  function questTalk(c) { const cur = curQuest(); if (!cur || cur.giver !== c.id || st.step === 6) return false;
    openCard({ who: c.id, alt: null, kicker: questKicker(cur), title: cur.title, quote: cur.briefing, objective: cur.objective, no: null, dismiss: true, okKey: false, ok: 'CANCEL QUEST', onOk: () => cancelQuest() }); return true; }
  function cancelQuest() { const q = curQuest(); if (!q) return; st.lq.cur = null; save(); hudSig = ''; banner('QUEST CANCELLED', esc(q.title), 1800, true); }
  const questKicker = (q) => (q.placeholder ? 'PLACEHOLDER · REAL QUESTS COMING' : 'QUEST · ' + q.place.toUpperCase());
  function offerQuest(q, remote = false) { openCard({ who: q.giver, remote, alt: null, kicker: questKicker(q), title: q.title, quote: q.briefing, objective: q.objective,
    reward: rewardLine(true), ok: 'ACCEPT', no: 'LATER', onOk: () => startQuest(q) }); }
  function rollDay() { const d = dayUTC(); if (st.lq.day !== d) { st.lq.day = d; st.lq.paid = 0; } }
  function rewardLine(preview) { rollDay(); const left = QUEST_REWARD.spots.length - (st.lq.paid | 0);
    return `REWARD <b>🔶 ${QUEST_REWARD.shards} IDOL SHARD</b> + <b>${QUEST_REWARD.booty.toLocaleString('en-US')} Booty</b><small>${left > 0 ? `shard: a real one from the server (sign in to keep it) · ${left} quest shard${left > 1 ? 's' : ''} left today` : 'shard: none left today (the server takes 7 shard finds a day: 5 on the map + 2 from quests)'} · Booty: preview, not paid yet (no quest payout on the server)</small>`; }
  const questTarget = () => { const q = curQuest(); if (!q) return null; const p = qPos(q); return { x: p.x, z: p.z, r: q.r || 3, kind: 'quest', name: q.place }; };
  // the E spot at the quest's place (one shared prompt, moved to the active quest)
  const qSpot = { id: 'story_quest', kind: 'story_quest', x: 0, z: 0, r: 2.6, mapHidden: true, used: false, src: { hidden: () => !curQuest() || !!cardOpen }, get label() { const q = curQuest(); return q ? `SEARCH · ${q.place.toUpperCase()}` : ''; } };
  world.footInteract.push(qSpot);
  function questDone() { const q = curQuest(); if (!q) return; rollDay(); const spot = QUEST_REWARD.spots[st.lq.paid | 0] || null;
    st.lq.cur = null; st.lq.i = (st.lq.i | 0) + 1; st.lq.n = (st.lq.n | 0) + 1; if (spot) st.lq.paid = (st.lq.paid | 0) + 1; st.lq.last = { id: q.id, spot, t: Date.now() }; save(); hudSig = '';
    if (spot) window.dispatchEvent?.(new CustomEvent('pfp-find', { detail: { item: 'val:idol_shard', spot, quest: q.id } }));   // the SERVER decides (once per spot id per day)
    banner('MISSION PASSED', esc(q.title), 2400);
    setTimeout(() => openCard({ who: q.giver, remote: true, kicker: questKicker(q), title: 'MISSION PASSED', quote: q.pass,
      stats: [`🔶 ${spot ? '+1 idol shard (checking your bag…)' : 'no shard left today'}`, `💰 +1,000 Booty <i>preview</i>`, `📜 quests done ${st.lq.n}`],
      reward: rewardDoneLine(spot), ok: 'NICE' }), 2200); }
  function rewardDoneLine(spot) { const n = invShards();
    return `IDOL SHARDS IN YOUR BAG <b>${n === null ? '?' : n}/${IDOL_NEED}</b><small>${spot ? 'the new shard shows once the server confirms it' : 'the server already gave today\'s 2 quest shards'} · 1,000 Booty is a preview: not paid yet · ${IDOL_NEED} shards = the Skull Cave quest</small>`; }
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
      if (n >= IDOL_NEED && !st.cave.on && !st.cave.off && !anyActive() && !cardOpen && foot && Date.now() - (st.cave.okT || 0) > 30000) beginCave(n);   // waits (silently) until no other job is on
      if (n < IDOL_NEED && st.cave.off) { st.cave.off = false; save(); }
      if (n < IDOL_NEED && st.cave.on) { st.cave.on = false; save(); hudSig = ''; toast(`SKULL CAVE QUEST PAUSED<br><small>you have ${n}/${IDOL_NEED} idol shards in your bag · it starts again at ${IDOL_NEED}</small>`, 3200); } }
    if (st.cave.on && st.cave.phase === 'cave') { const q = caveQ(), a = altarQ(); if ((q && Math.hypot(W.x - q.x, W.z - q.z) < 9) || (a && Math.hypot(W.x - a.x, W.z - a.z) < 8)) { st.cave.phase = 'altar'; save(); hudSig = ''; pulse(); toast('💀 THE SKULL CAVE<br><small>the Idol Altar is at the back of the cave</small>', 2600); } }
    if (!caveCalled && foot && !cardOpen && !anyActive() && st.step === 7 && nextQuest()) { caveCalled = true; const g = C[nextQuest().giver];
      setTimeout(() => toast(`📱 ${g.name} HAS A JOB<br><small>talk to them (${g.role.toLowerCase()}) · look for the <b style="color:#ffcd3c">${g.letter}</b> on your map</small>`, 3600), 9000); } }
  function beginCave(n) { st.cave = { on: true, phase: 'cave', t: Date.now(), forged: st.cave.forged | 0 }; save(); hudSig = ''; pulse(); startCave(n); }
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
    setTimeout(() => toast(r?.ok ? '🔶 QUEST SHARD · IN YOUR INVENTORY' : r?.why === 'found today' ? 'QUEST SHARD ALREADY CLAIMED TODAY<br><small>not added again</small>' : 'QUEST SHARD NOT SAVED<br><small>sign in to the pirate network to keep shards</small>', 2600), 4800); });

  // ---------------- per frame ----------------
  let t0 = performance.now(), hudAcc = 0, wasOn = false;
  function tick(dt) {
    const on = !!isOn(), foot = on && onFoot(); const W = walker.w;
    if (on && !wasOn && !st.greeted && foot) { st.greeted = true; save(); setTimeout(() => toast('📜 NEW CONTACT<br><small>CAP\'N REDCOAT is waiting on Harbor Plaza · look for the <b style="color:#ffcd3c">R</b> on your map</small>', 3600), 2600); }
    wasOn = on && foot;
    camTick(dt);
    // contacts: face you when you're close, nameplate when near
    for (const c of CONTACTS) { const d = Math.hypot(W.x - c.x, W.z - c.z);
      c.plate.visible = foot && d < 22 && !!c.fig && !(camera && camera.position.distanceToSquared(_v.set(c.x, c.y + 2.42, c.z)) < 6.25); if (c.plate.visible) c.plate.material.opacity = Math.min(1, (22 - d) / 5);
      if (c.fx && c.p) fxTick(c);
      const want = foot && d < 6.5 ? Math.atan2(W.x - c.x, W.z - c.z) : c.rest; let dd = want - c.yaw; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); c.yaw += dd * Math.min(1, dt * 2.6); c.g.rotation.y = c.yaw; }
    // the beacon
    const T = on ? target() : null;
    if (T) { bc.visible = true; const y = T.kind === 'contact' ? C[T.id].y : world.ground(T.x, T.z); bc.position.set(T.x, y, T.z);
      const d = Math.hypot(W.x - T.x, W.z - T.z), tt = (performance.now() - t0) / 1000;
      ringM.visible = T.kind !== 'contact' && T.kind !== 'fight'; beam.visible = d > 9; beam.material.opacity = Math.min(1, (d - 9) / 12);
      chev.position.y = (T.kind === 'contact' ? 3.05 : 2.4) + Math.sin(tt * 2.4) * 0.12; chev.rotation.y = tt * 1.5; chev.visible = T.kind === 'contact' ? d > 7 : T.kind !== 'fight'; }
    else bc.visible = false;
    // the fight
    if (st.step === 5 || pve.list.length) { pve.tick(dt, now()); raiderPose(); }
    // the pit: shown from the M3 briefing on, torches flicker
    { const show = on && (st.step === 4 || st.step === 5) && Math.hypot(W.x - PIT.x, W.z - PIT.z) < 140; if (pit.visible !== show) pit.visible = show;
      if (show) { const tt = performance.now() / 1000;
        if (camera) for (const q of posts) { const v = Math.hypot(camera.position.x - PIT.x - q.position.x, camera.position.z - PIT.z - q.position.z) > 1.9; if (q.visible !== v) q.visible = v; } torches.forEach((f, i) => { const k = 1 + 0.09 * Math.sin(tt * 11 + i * 2.1) + 0.05 * Math.sin(tt * 23 + i); f.scale.set(0.5 * k, 0.62 * k * (1 + 0.05 * Math.sin(tt * 17 + i)), 1); }); } }
    if (st.step === 5) { if (!on || !foot) { pve.clear('story'); unwrapPve(); go(4); } else if (Math.hypot(W.x - ARENA.x, W.z - ARENA.z) > ARENA.r) fail('YOU LEFT THE BATTERY'); }
    // HUD (4 Hz)
    if ((hudAcc += dt) < 0.25) return; hudAcc = 0;
    { const q = curQuest(); if (q) { const p = qPos(q); qSpot.x = p.x; qSpot.z = p.z; } }
    if (on) questTick(foot);
    hud(on, foot, T);
  }
  function hud(on, foot, T) {
    const m = mode(), show = on && !!m && !cardOpen && !topLayer() && !document.documentElement.classList.contains('hud-hide');
    if (!show) { if (obj.classList.contains('on')) obj.classList.remove('on'); return; }
    const W = walker.w;
    const d = T && foot ? Math.round(Math.hypot(W.x - T.x, W.z - T.z)) : null;
    const sig = [m, st.step, st.kills, st.lq.cur, st.cave.phase, st.cave.msg, d === null ? '' : d > 99 ? Math.round(d / 10) : d].join('|');
    if (sig !== hudSig) { hudSig = sig; let h = '', o = '';
      if (m === 'ch1') { const M = MISSIONS[MISSION_OF[st.step]]; h = `MISSION ${M.n} · ${M.title}`; o = OBJ[st.step](st); }
      else if (m === 'lq') { const q = curQuest(); h = `${q.placeholder ? 'EXAMPLE QUEST' : 'QUEST'} · ${q.place.toUpperCase()}`; o = q.objective; }
      else { h = 'THE GOLDEN IDOL · SKULL CAVE'; o = st.cave.phase === 'altar' ? `Use the <b>Idol Altar</b> at the back of the cave` : `Take your <b>${IDOL_NEED} idol shards</b> to the <b>Skull Cave</b>`; if (st.cave.msg) o += ` <span class="so-d">· ${esc(st.cave.msg)}</span>`; }
      obj.querySelector('.so-h').textContent = h;
      obj.querySelector('.so-o').innerHTML = `${o}${d !== null && d > 4 && st.step !== 5 ? `<span class="so-d">· ${d} m</span>` : ''}${!foot ? '<span class="so-d">· go ashore</span>' : ''}`; }
    // sit right under the top-left HUD stack (captain card + INVENTORY / ⚙ row), whatever its height on this screen
    const tl = document.getElementById('hud-inv-row') || document.getElementById('hud-tl'); const r = tl?.getBoundingClientRect?.();
    const top = r && r.bottom > 0 ? Math.round(r.bottom + 8) : 100, left = r && r.width ? Math.round(r.left) : 8;
    if (obj._t !== top || obj._l !== left) { obj._t = top; obj._l = left; obj.style.top = top + 'px'; obj.style.left = left + 'px'; }
    obj.classList.add('on');
  }

  const api = { tick, interact, label, target, blips, contacts: CONTACTS, get step() { return st.step; }, get cardOpen() { return !!cardOpen; },
    // dev / screenshot hooks (local only: nothing here touches the server)
    _dev: { hub: () => hubState({ step: st.step, quest: !!curQuest(), cave: !!st.cave.on }), go: (n) => go(n), invShards: (n) => { invOverride = n === undefined || n === null ? null : +n; hudSig = ''; return invShards(); }, quests: QUESTS, offer: (i = 0) => offerQuest(QUESTS[i], true), accept: (i = 0) => { if (anyActive()) return false; st.lq.cur = QUESTS[i].id; save(); hudSig = ''; return true; }, active: () => anyActive(), questDone: () => questDone(), mode: () => mode(), lq: () => st.lq, cave: () => st.cave, me: () => battle?.me || null, regear: (id, patch) => { const c = C[id]; Object.assign(c.gear, patch); try { c.fig?.userData.dispose?.(); } catch {} c.fig?.removeFromParent(); c.fig = c.p = c._patch = null; return build(c); }, go, st, startFight, banner, openCard, talk: (id) => talk(C[id]), closeCard, pve, reset: () => { pve.clear('story'); unwrapPve(); Object.assign(st, { step: 0, retries: 0, kos: 0, t0: 0, kills: 0 }); save(); hudSig = ''; } } };
  return api;
}
