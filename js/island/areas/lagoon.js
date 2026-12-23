import { COAST_ON } from '../coast.js';
import { confirmedRod } from '../../collectionAuthority.js';
import { LANDING_ON, LANDING_Y, VENDOR, LADDER, FISH_PATHS } from './gillySite.js';
import { registerFishery, buildFishery } from './gillyLanding.js';
// [island-rework] AREA 4: FRESHWATER LAGOON (central lake under the falls). Plan: docs/island_rework/PLAN.md §1.4
//   - fishing dock on the south shore: cast, wait for the bite, REEL IN in the window; 8 species -> fish journal (cosmetic, local)
//   - Grandpa Gill (NPC) at the dock: your journal + biggest catch; the fish market (gold) waits on BANKSY (flags.js)
//   - stepping stones round the west rim, through the waterfall into a hidden grotto: once-a-day chest + the first River Pearl
//   - River Pearls (6): one in the grotto, five rare catches. Lily pads instanced; dock / grotto / NPC lazy-built (index.js)
import * as THREE from 'three';
import { registerSummit } from './summitDetails.js';
import { Kit, M, box, cyl, ball, hash, jitter, W, C, npc, openChest, store, today, instanced, sm } from './common.js';
import { AREA_GOLD_ON, PENDING } from './flags.js';
import { LAGOON_ART, buildLagoonArt, buildGrottoRock, dockDressing } from './lagoonArt.js'; // [lagoon-rework] hill strata, cooler falls, path + dock dressing (&lagoonart=0 = off)
import { GILL_DOCK_ON, gillTimber, gillSign, gillyPirate } from './lagoonDock.js';
import { FISH2, createFishing2 } from './fishing2.js'; // [fish2] the new cast / bite / reel fight / catch show (&fish2=0 = the old prompt)
import { confirmedFish, requestFishing, CATCH_UNCONFIRMED } from './fishTune.js';
const LAKE = { x: -205, z: -130, r: 58, y: 20 };                          // = foot.js LAKE (the area reads it, never edits it)
const DOCK = { x: -205, z0: -63, z1: -97, hw: 1.6 };                       // south shore, out over the water (north = -z)
const GILL = { x: -199.5, z: -61.5 };
export const GROTTO = { x0: -214, x1: -198, z0: -199, z1: -188, y: 21.0 };        // a notch cut into the falls cliff, behind the water sheet
const ENTRY = [-258, -158];                                                // west shore, where the stones start
export const FISH = [ // [id, name, weight, cm range, colour]
  ['minnow', 'Lagoon Minnow', 30, [6, 14], 0xc9d6df], ['perch', 'Mossy Perch', 24, [15, 32], 0x6f9a3a], ['snapper', 'Rainbow Snapper', 16, [20, 45], 0xff6b6b],
  ['eel', 'Spotted Eel', 12, [40, 110], 0x5a5a3a], ['pike', 'Pirate Pike', 9, [45, 95], 0x3a7a6a], ['carp', 'Golden Carp', 5, [30, 70], 0xffc93c],
  ['koi', 'Ghost Koi', 3, [35, 80], 0xf4f4ff], ['leviathan', 'Lagoon Leviathan', 1, [150, 260], 0x2a3a8a]];
const PEARLS = ['p_grotto', 'p1', 'p2', 'p3', 'p4', 'p5'];
let grottoInFlight=false, grottoConfirmedDay='', grottoReceiptScope=null;
const grottoOpened=(api)=>grottoConfirmedDay===today()&&(!api||grottoReceiptScope===api.findReceiptIdentity?.());
function syncGrottoReceipt(api,b){
  // An opened chest is a server receipt for this account and UTC day, not a shared local flag.
  if(grottoConfirmedDay&&!grottoOpened(api)){grottoConfirmedDay='';grottoReceiptScope=null;b?.chest?.reset?.();}
}
async function claimGrottoPearl(api, b, t){
  syncGrottoReceipt(api,b);
  const me=api?.me?.();
  if(!Number.isFinite(me?.y)||Math.abs(me.y-GROTTO.y)>1.20)return 'STEP BEHIND THE WATERFALL TO OPEN THIS CHEST';
  if(grottoInFlight)return 'CHECKING THE CHEST…';
  if(grottoOpened(api))return 'THE CHEST IS EMPTY<br><small>it refills tomorrow</small>';
  if(typeof api?.claimGrottoPearl!=='function')return 'THE CHEST IS SEALED<br><small>sign in to the pirate network and try again</small>';
  grottoInFlight=true;
  const scope=api.findReceiptIdentity?.();
  let r=null;
  try { r=await api.claimGrottoPearl(); }catch{}finally{grottoInFlight=false;}
  const found=r?.why==='found today'||r?.error==='found today';
  if(!r?.ok&&!found)return r?.error==='slow down'?'WAIT A MOMENT BEFORE OPENING THE CHEST AGAIN':'THE CHEST COULD NOT BE CLAIMED<br><small>check your connection and try again</small>';
  if(scope!==api.findReceiptIdentity?.())return null;
  grottoReceiptScope=scope;grottoConfirmedDay=today();b?.chest?.open(t);
  if(!found)store.upd(o=>{
    o.pearls ||= [];
    if(!o.pearls.includes('p_grotto'))o.pearls.push('p_grotto');
  }); // journal only; the confirmed server receipt controls inventory/deduplication
  return found?'THE CHEST IS EMPTY<br><small>it refills tomorrow</small>'
    :'RIVER PEARL CLAIMED<br><small>1 × River Pearl in your inventory · sell at Treasure Trader</small>';
}

let STONES = [], DOCK_Y = 21.6, GROTTO_STONE_Y = 20.7;
const st = { mode: 'idle', t0: 0, tb: 0, token: 0, bob: null };                       // fishing state (one rod: yours)

export default {
  id: 'lagoon', name: 'Freshwater Lagoon', rect: [-295, -115, -280, -55],
  terrain: { pads: [[GROTTO.x0, GROTTO.x1, GROTTO.z0, GROTTO.z1, GROTTO.y]],
    paths: LANDING_ON ? FISH_PATHS : [{ id: 'fish_approach', pave: true, maxGrade: 0.32, hw: 3.4, pts: [
      [-260, -58.6], [-245, -59.5], [-230, -60.8], [-216, -62.0], [-205, -62.5],
    ]}] },
  register(h) {
    const { H } = h; DOCK_Y = LANDING_ON ? LANDING_Y : Math.max(H(DOCK.x, DOCK.z0), LAKE.y + 1.3);
    h.addDeck({ id: 'lagoon_dock', x: DOCK.x, z: (DOCK.z0 + DOCK.z1) / 2, hw: DOCK.hw, hl: Math.abs(DOCK.z1 - DOCK.z0) / 2 + 0.5, yaw: 0, y: DOCK_Y });
    // stepping stones: shore -> radius 50 arc round the west / north rim -> through the falls -> the grotto
    const a0 = Math.atan2(ENTRY[1] - LAKE.z, ENTRY[0] - LAKE.x), a1 = Math.atan2(GROTTO.z1 - 1 - LAKE.z, (GROTTO.x0 + GROTTO.x1) / 2 - LAKE.x), R = 51.5, pts = [];
    const p0 = [LAKE.x + Math.cos(a0) * R, LAKE.z + Math.sin(a0) * R]; for (let d = 0; d < Math.hypot(p0[0] - ENTRY[0], p0[1] - ENTRY[1]); d += 2.2) { const u = d / Math.hypot(p0[0] - ENTRY[0], p0[1] - ENTRY[1]); pts.push([ENTRY[0] + (p0[0] - ENTRY[0]) * u, ENTRY[1] + (p0[1] - ENTRY[1]) * u]); }
    const n = Math.ceil(Math.abs(a1 - a0) * R / 2.2); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([LAKE.x + Math.cos(a) * R, LAKE.z + Math.sin(a) * R]); }
    const last = pts[pts.length - 1], gz = GROTTO.z1 - 1; for (let z = last[1] - 2.2; z > gz; z -= 2.2) pts.push([last[0], z]);
    const y0 = H(ENTRY[0], ENTRY[1]); STONES = pts.map(([x, z], i) => ({ x, z, r: 1.35, y: Math.max(GROTTO_STONE_Y, y0 - i * 0.3) }));
    for (let i = STONES.length - 4; i < STONES.length; i++) STONES[i].y = Math.min(GROTTO.y, STONES[i].y + (GROTTO.y - GROTTO_STONE_Y) * (i - STONES.length + 4) / 3);
    STONES.forEach((s, i) => h.addDeck({ id: 'lagoon_stone_' + i, x: s.x, z: s.z, r: s.r, y: s.y }));
    h.poi('lagoon_dock', "Gilly’s Fishing Supply & Pier", DOCK.x, DOCK.z0, { clear: 14 });
    h.poi('lagoon_grotto', 'Grotto behind the falls', (GROTTO.x0 + GROTTO.x1) / 2, GROTTO.z0 + 4, { clear: 12 });
    h.poi('lagoon_stones', 'Stepping stones', ENTRY[0], ENTRY[1], { clear: 10 });
    h.addCirc(GILL.x, GILL.z, 0.6); // the journal stays in front of the same fisherman
    if (LANDING_ON) registerFishery(h);
    else h.addCirc(DOCK.x + 3.2, DOCK.z0 + 2.2, 0.7);
    // The rear and side walls of the grotto vault are solid, but the mouth
    // behind the curtain is the intended stepping-stone route. Bound the
    // wall footprints in height so they do not block the hill above.
    const back = GROTTO.z0 + 0.04, side = 0.35, mouth = GROTTO.z1 - 0.19;
    const span = { y0: GROTTO.y - 0.15, y1: GROTTO.y + 6.0 };
    if (COAST_ON) {
      // Split the back wall around the four-metre passage beside the chest.
      for (const [a,b] of [[GROTTO.x0+side-.12,-204],[-200,GROTTO.x1-side+.12]])
        h.addBox((a+b)/2,back,b-a,.24,0,span);
    } else h.addBox((GROTTO.x0 + GROTTO.x1) / 2, back, GROTTO.x1 - GROTTO.x0 - 2 * side + 0.24, 0.24, 0, span);
    for (const x of [GROTTO.x0 + side, GROTTO.x1 - side])
      h.addBox(x, (back + mouth) / 2, 0.24, mouth - back + 0.12, 0, span);
    h.addCirc(-206, GROTTO.z0 + 2.2, 0.75);                                    // the grotto chest
    h.INTERACT.push({ id: 'lagoon_fish', area: 'lagoon', x: DOCK.x, z: DOCK.z1 + 1.2, r: 2.6, label: 'E · CAST' });
    h.INTERACT.push({ id: 'lagoon_gill', area: 'lagoon', x: GILL.x, z: GILL.z + 1.4, r: 2.6, label: 'E · GRANDPA GILL' });
    // Separate store counter from Gill’s story/journal waypoint.
    h.INTERACT.push({ id: 'lagoon_gilly_shop', area: 'lagoon', x: LANDING_ON ? VENDOR[0] : DOCK.x, z: LANDING_ON ? VENDOR[1] : DOCK.z0 + 3, r: 1.8, label: 'E · GILLY’S FISHING SHOP' });
    h.INTERACT.push({ id: 'lagoon_grotto', area: 'lagoon', x: -206, z: GROTTO.z0 + 4, r: 2.6, y: GROTTO.y, yReach: 1.20, label: 'E · OPEN THE CHEST' });
    registerSummit(h);
  },
  build({ MATS, OUT, low, H, waterfallHeight = H, uTime, ocean }) {
    const k = new Kit(), near = new THREE.Group(), far = new THREE.Group(); near.name = 'area_lagoon'; far.name = 'area_lagoon_far';
    // dock: planks on posts, rails on one side, a ladder, barrels + rod rack at the root
    const L = Math.abs(DOCK.z1 - DOCK.z0), zc = (DOCK.z0 + DOCK.z1) / 2;
    // Old selectable dock ranges retain their section and IDs for existing local editor records.
    const legacy=()=>{
    for (let i = 0; i < Math.round(L / 0.9); i++) W(k, box(DOCK.hw * 2 + 0.2, 0.16, 0.82), i % 3 ? C.WOOD_L : C.WOOD, M(DOCK.x + (hash(i, 3) - 0.5) * 0.08, DOCK_Y - 0.08, DOCK.z0 - 0.45 - i * 0.9, (hash(i, 5) - 0.5) * 0.03), i % 4 === 0);
    for (let z = DOCK.z0 - 2; z >= DOCK.z1; z -= 4) for (const s of [-1, 1]) W(k, cyl(0.16, 0.18, DOCK_Y - LAKE.y + 3.5, 6), C.WOOD_D, M(DOCK.x + s * (DOCK.hw + 0.05), LAKE.y - 1.6 + (DOCK_Y - LAKE.y + 3.5) / 2 - 0.1, z));
    for (const s of [-1, 1]) W(k, box(0.12, 0.12, L - 3), C.WOOD_D, M(DOCK.x + s * (DOCK.hw + 0.05), DOCK_Y + 0.85, zc - 1.5)); // rails
    for (let z = DOCK.z0 - 2; z >= DOCK.z1 + 3; z -= 4) for (const s of [-1, 1]) W(k, box(0.14, 0.9, 0.14), C.WOOD_D, M(DOCK.x + s * (DOCK.hw + 0.05), DOCK_Y + 0.4, z));
    for (let i = 0; i < 4; i++) W(k, box(0.7, 0.08, 0.1), C.WOOD_D, M(DOCK.x + DOCK.hw + 0.4, DOCK_Y - 0.4 - i * 0.45, DOCK.z1 + 0.6), false);
    for (const [dx, dz, s] of [[3.2, 2.2, 1], [3.9, 1.0, 0.85], [-3.0, 1.6, 0.9]]) { const x = DOCK.x + dx, z = DOCK.z0 + dz, y = H(x, z); W(k, cyl(0.55 * s, 0.5 * s, 1.2 * s, 10), C.WOOD_L, M(x, y + 0.6 * s, z)); for (const yy of [0.25, 0.95]) W(k, cyl(0.57 * s, 0.57 * s, 0.08, 10), C.IRON, M(x, y + yy * s, z), false); }
    { const x = DOCK.x - 3.4, z = DOCK.z0 - 0.6, y = H(x, z); W(k, box(0.14, 2.2, 0.14), C.WOOD_D, M(x - 0.8, y + 1.1, z)); W(k, box(0.14, 2.2, 0.14), C.WOOD_D, M(x + 0.8, y + 1.1, z)); W(k, box(1.9, 0.12, 0.14), C.WOOD_D, M(x, y + 1.9, z));
      for (let i = 0; i < 3; i++) W(k, cyl(0.025, 0.035, 2.6, 4), C.WOOD_L, M(x - 0.5 + i * 0.5, y + 1.3, z + 0.15, 0, 0.15), false); }
    { const x = DOCK.x + 2.8, z = DOCK.z0 - 0.4, y = H(x, z); W(k, box(0.16, 2.6, 0.16), C.WOOD_D, M(x, y + 1.3, z)); W(k, box(1.7, 0.9, 0.12), C.WOOD_L, M(x, y + 2.3, z));            // FISHING sign: a fish on a board
      W(k, ball(0.32, 8, 5), 0x2a8ac0, M(x - 0.1, y + 2.3, z + 0.1, 0, 0, 0, [1.4, 0.7, 0.4]), false); W(k, cyl(0.0, 0.26, 0.4, 3), 0x2a8ac0, M(x + 0.48, y + 2.3, z + 0.1, 0, 0, Math.PI / 2), false); }
    // a little rowboat tied to the dock
    { const x = DOCK.x - 3.4, z = DOCK.z1 + 6, y = LAKE.y; W(k, box(1.4, 0.5, 3.6), C.WOOD, M(x, y + 0.1, z)); W(k, box(1.1, 0.1, 3.2), C.WOOD_D, M(x, y + 0.32, z), false); W(k, box(1.4, 0.12, 0.3), C.WOOD_L, M(x, y + 0.45, z), false);
      W(k, cyl(0.22, 0.7, 0.5, 4), C.WOOD, M(x, y + 0.1, z - 2.0, Math.PI / 4, -Math.PI / 2), false); }
    // Grandpa Gill: straw hat, white beard, rod
    k.at(M(GILL.x, H(GILL.x, GILL.z), GILL.z, Math.PI * 0.15), () => {
      if (!GILL_DOCK_ON) npc(k, { shirt: 0x3a7ab8, pants: 0x4a3a2a, beard: C.WHITE, hat: 'straw', prop: 'rod' });
      else k.pn += 17; // reserve the retired map figure's original Kit piece IDs, never emit its meshes
      W(k, box(0.6, 0.45, 0.6), C.WOOD, M(-0.9, 0.22, -0.4));
    });
    };
    if(GILL_DOCK_ON)k.visualSection('gill_legacy_dock',legacy);else legacy();
    const dk=new Kit();const design=LANDING_ON?{lamps:[]}:GILL_DOCK_ON?gillTimber(dk,{DOCK,DOCK_Y,GILL,H,LAKE,low}):null;
    // stepping stones (flat-topped chunky rocks)
    STONES.forEach((s, i) => { const g = jitter(cyl(s.r, s.r * 1.15, 1, 7), 0.12, i); W(k, g, i % 2 ? C.STONE : 0xa8a196, M(s.x, s.y - 0.5, s.z, hash(i, 2) * 6), true);
      W(k, cyl(s.r * 1.2, s.r * 1.35, s.y - LAKE.y + 2.0, 7), C.STONE_D, M(s.x, LAKE.y - 2 + (s.y - LAKE.y + 2) / 2 - 1, s.z), false); if (i % 3 === 0) W(k, box(s.r * 0.9, 0.06, s.r * 0.7), C.MOSS, M(s.x + 0.2, s.y + 0.02, s.z, i), false); });
    // grotto: dark back wall + roof lip, crystals, a lantern, glow mushrooms, the pearl clam
    { const gx = (GROTTO.x0 + GROTTO.x1) / 2, y = GROTTO.y;
      if (LAGOON_ART || COAST_ON) k.detail('grotto_rock_vault', () => buildGrottoRock(k, GROTTO, low, COAST_ON));
      else {
        W(k, box(GROTTO.x1 - GROTTO.x0 + 1, 7, 1.2), 0x3a3631, M(gx, y + 3.4, GROTTO.z0 - 0.4)); W(k, box(GROTTO.x1 - GROTTO.x0 + 2, 1.4, GROTTO.z1 - GROTTO.z0 + 1), 0x6d665c, M(gx, y + 6.6, (GROTTO.z0 + GROTTO.z1) / 2 - 0.5));
        for (const s of [-1, 1]) W(k, box(1.2, 7, GROTTO.z1 - GROTTO.z0 + 1), 0x57514a, M(s < 0 ? GROTTO.x0 - 0.2 : GROTTO.x1 + 0.2, y + 3.4, (GROTTO.z0 + GROTTO.z1) / 2));
      }
      for (let i = 0; i < 7; i++) { const x = GROTTO.x0 + 1.5 + hash(i, 9) * (COAST_ON ? 6.85 : GROTTO.x1 - GROTTO.x0 - 3), z = GROTTO.z0 + 0.6 + hash(i, 4) * 1.5; W(k, cyl(0, 0.28 + hash(i, 1) * 0.2, 0.9 + hash(i, 2) * 0.9, 5), i % 2 ? 0x7ee0ff : 0xb98cff, M(x, y + 0.4, z, i, (hash(i, 3) - 0.5) * 0.5), false); }
      W(k, cyl(0.05, 0.05, 1.2, 4), C.IRON, M(gx + (COAST_ON ? .68 : 3.6), y + 1.8, GROTTO.z0 + 0.4), false); W(k, box(0.36, 0.5, 0.36), 0xffd27a, M(gx + (COAST_ON ? .68 : 3.6), y + 1.05, GROTTO.z0 + 0.5), false);
      for (let i = 0; i < 5; i++) { const x = gx - 5 + i * 1.1, z = GROTTO.z0 + 1.2 + hash(i, 6); W(k, cyl(0.04, 0.05, 0.25, 4), C.WHITE, M(x, y + 0.12, z), false); W(k, ball(0.16, 6, 3), 0x9bffb0, M(x, y + 0.28, z, 0, 0, 0, [1, 0.5, 1]), false); }
      W(k, ball(0.5, 8, 4), 0xd9c2a8, M(gx - 3.2, y + 0.2, GROTTO.z0 + 1.6, 0, 0, 0, [1, 0.45, 0.8])); }
    let lanterns = design?.lamps || []; if (LAGOON_ART&&!design) { lanterns = dockDressing({ k, DOCK, DOCK_Y, LAKE, H }); // [lagoon-rework] gateway, rail lanterns, tackle station
      for (const [x, y, z] of lanterns) { W(k, box(0.26, 0.05, 0.26), C.IRON, M(x, y + 0.2, z), false); W(k, box(0.2, 0.3, 0.2), 0xffe7a0, M(x, y, z), false); W(k, cyl(0.0, 0.17, 0.14, 4), C.IRON, M(x, y + 0.29, z, Math.PI / 4), false); W(k, box(0.24, 0.04, 0.24), C.IRON, M(x, y - 0.16, z), false); } }
    const g = k.build(MATS, OUT); near.add(g);
    let gilly=null,fishery=null;
    if(design){
      for(const m of g.children)if(m.userData.visualSection==='gill_legacy_dock')m.visible=false;
      if(LANDING_ON)fishery=buildFishery({near,far,low,H});
      else {
        const dockArt=dk.build(MATS,OUT);dockArt.name='gill_working_pier';near.add(dockArt);
        const sign=gillSign(design.sign);if(sign)near.add(sign);
      }
      gilly=gillyPirate({near,low,H:LANDING_ON?()=>DOCK_Y:H,GILL,MATS,OUT});
    }
    // chest (animated lid) in the grotto; opened today -> open
    const ch = openChest(MATS, OUT, { c: 0x3a6a8a, band: C.GOLD }); ch.grp.position.set(-206, GROTTO.y, GROTTO.z0 + 2.2); near.add(ch.grp); if (grottoOpened()) ch.open(0);
    // Lily pads on the water (instanced, near set only)
    const pads = []; const avoid = (x, z) => Math.hypot(x - DOCK.x, z - DOCK.z0) < 7 || Math.hypot(x - ENTRY[0], z - ENTRY[1]) < 6 || STONES.some(s => Math.hypot(x - s.x, z - s.z) < 2.6);
    for (let i = 0; i < (low ? 24 : 48); i++) { const a = hash(i, 21) * Math.PI * 2, r = 12 + hash(i, 22) * 34, x = LAKE.x + Math.cos(a) * r, z = LAKE.z + Math.sin(a) * r; if (avoid(x, z) || (Math.abs(x - DOCK.x) < 5 && z > DOCK.z1 - 10)) continue;
      const s = 0.7 + hash(i, 23) * 0.7; pads.push(new THREE.Matrix4().compose(new THREE.Vector3(x, LAKE.y + 0.06, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a * 3), new THREE.Vector3(s, 1, s))); }
    if (!LAGOON_ART) near.add(instanced(MATS, OUT, (q) => { W(q, cyl(0.6, 0.6, 0.04, 8, 1), 0x3f9a3a, M(0, 0, 0), false); W(q, cyl(0.12, 0.12, 0.06, 6), 0xff9ad0, M(0.25, 0.04, 0.1), false); }, pads, 'lagoon_pads')); // [lagoon-rework] notched pads + lotus in lagoonArt.js
    // the bobber (shown while fishing)
    const bob = new THREE.Group(); { const kb = new Kit(); W(kb, ball(0.16, 8, 5), C.RED, M(0, 0.1, 0), false); W(kb, ball(0.15, 8, 5), C.WHITE, M(0, -0.04, 0), false); W(kb, cyl(0.02, 0.02, 0.3, 3), C.IRON, M(0, 0.32, 0), false); bob.add(kb.build(MATS, OUT)); }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, depthWrite: false })); ring.rotation.x = -Math.PI / 2; bob.add(ring);
    bob.visible = false; near.add(bob); st.bob = bob; st.ring = ring;
    let fs2 = null, lastFishFrame = null;
    if (FISH2) fs2 = createFishing2({ MATS, OUT, near, lakeY: LAKE.y, dockY: DOCK_Y, dock: DOCK, journal: JOURNAL, low }); // [fish2]
    // far impostor: dock deck strip + Gill box + the stones row (one small merged mesh)
    const kf = new Kit(); if(!LANDING_ON&&design)gillTimber(kf,{DOCK,DOCK_Y,GILL,H,LAKE,low:true,far:true});else if(!LANDING_ON) W(kf, box(DOCK.hw * 2, 0.3, L), C.WOOD, M(DOCK.x, DOCK_Y - 0.15, zc), false); STONES.forEach((s, i) => { if (i % 2 === 0) W(kf, cyl(s.r, s.r, 0.8, 5), C.STONE, M(s.x, s.y - 0.4, s.z), false); });
    if (COAST_ON) buildGrottoRock(kf, GROTTO, true, true);
    else W(kf, box(GROTTO.x1 - GROTTO.x0, 7, 1.2), 0x3a3631, M((GROTTO.x0 + GROTTO.x1) / 2, GROTTO.y + 3.4, GROTTO.z0 - 0.4), false);
    far.add(kf.build(MATS, OUT));
    let art = null; if (LAGOON_ART) try { art = buildLagoonArt({ MATS, OUT, low, H, waterfallHeight, uTime, ocean, near, far, LAKE, DOCK, DOCK_Y, GROTTO, STONES, lanterns, landing:LANDING_ON, dockHasSign:!!design, PATH: this.terrain.paths[0].pts }); } catch (e) { console.warn('[lagoon-art]', e); } // [lagoon-rework]
    return { near, far, chest: ch, art, fishing: fs2, onDispose() { st.token++; st.mode = 'idle'; art?.dispose();gilly?.dispose();fishery?.dispose();fs2?.dispose(); }, tick(t, cam) { fishery?.tick(t,cam);gilly?.tick(cam);ch.tick(t); art?.tick(t,cam); if (fs2) { fs2.tick(t, Math.min(0.1, Math.max(0, t - (lastFishFrame ?? t)))); lastFishFrame = t; } else fishTick(t); } };
  },
  label(q, b) { if (q.id === 'lagoon_fish' && FISH2) return b?.fishing?.label() || 'GETTING THE ROD…'; if (q.id === 'lagoon_fish') return st.mode === 'bite' ? 'REEL IN!' : st.mode === 'wait' ? 'WAIT FOR THE BITE…' : st.mode === 'land' ? 'LANDING IT…' : 'CAST YOUR LINE'; if (q.id === 'lagoon_grotto') return grottoInFlight?'CHECKING THE CHEST…':grottoOpened()?'GROTTO CHEST · OPENED TODAY':'OPEN THE GROTTO CHEST'; return null; },
  activate(q, t, api, b) {
    if (q.id === 'lagoon_fish') return confirmedRod()&&api?.me?.()?.fishAllowed ? (FISH2 ? (b?.fishing?.press(t) ?? null) : fish(t, api)) : null;
    if (q.id === 'lagoon_gilly_shop') {
      return Promise.resolve(globalThis.openShop?.({vendor:'gilly',tab:'gear',slot:'scuba',item:'scuba:scuba_kit',from:'island'}))
        .then(ok=>ok?null:'GILLY’S SHOP IS UNAVAILABLE<br><small>Check your connection and try again</small>');
    }
    if (q.id === 'lagoon_gill') { const s = store.get(), j = s.fish || {}, n = Object.keys(j).length, big = Object.entries(j).sort((a, b) => b[1].cm - a[1].cm)[0], pearls = (s.pearls || []).length;
      return `GRANDPA GILL<br><small>"${n ? 'Not bad, young pirate!' : 'Get a pole at my shop and equip it in Inventory before casting!'}"<br>FISH JOURNAL ${n}/${FISH.length} · RIVER PEARLS ${pearls}/${PEARLS.length}${big ? `<br>biggest: ${FISH.find(f => f[0] === big[0])[1]} ${big[1].cm} cm` : ''}<br>${AREA_GOLD_ON ? '' : 'the fish market opens soon'}</small>`; }
    if (q.id === 'lagoon_grotto') return claimGrottoPearl(api,b,t);
    return null;
  },
  onPlayer(p, t, api, b) { syncGrottoReceipt(api,b); if (FISH2) { const me = api?.me?.(); b?.fishing?.player(me ? { ...me, x: p[0], z: p[1] } : null, api); return; }
    if (st.mode !== 'idle' && (!api?.me?.()?.fishAllowed || Math.hypot(p[0] - DOCK.x, p[1] - DOCK.z1) > 6)) cancelOldCast(); },
};
let _now = 0;
function cancelOldCast(){st.token++;st.mode='idle';if(st.bob)st.bob.visible=false;if(st.ring)st.ring.material.opacity=0;}
function fishTick(t) { _now = t; const b = st.bob; if (!b) return;
  if(!confirmedRod()&&st.mode!=='idle')cancelOldCast();
  if (st.mode === 'idle') { b.visible = false; return; }
  b.visible = true; const u = t - st.t0, x = DOCK.x + Math.sin(st.t0 * 3.1) * 2.5, z = DOCK.z1 - 7 - Math.cos(st.t0 * 1.7) * 2, fly = Math.min(1, u / 0.7);
  b.position.set(DOCK.x + (x - DOCK.x) * fly, LAKE.y + 0.05 + Math.sin(fly * Math.PI) * 3 + (st.mode === 'bite' ? -0.18 - 0.1 * Math.sin(t * 30) : 0.04 * Math.sin(t * 2.4)), DOCK.z1 + (z - DOCK.z1) * fly);
  if (st.mode === 'wait' && t >= st.tb) st.mode = 'bite';
  if (st.mode === 'bite' && t > st.tb + 1.9) { st.mode = 'wait'; st.tb = t + 2 + hash(t, 4) * 4; st.miss = (st.miss || 0) + 1; }
  st.ring.material.opacity = st.mode === 'bite' ? 0.8 * (1 - ((t * 2) % 1)) : 0; st.ring.scale.setScalar(st.mode === 'bite' ? 1 + ((t * 2) % 1) * 2.5 : 1); }
function fish(t, api) {
  if (st.mode === 'land') return null;
  if (st.mode === 'idle') { st.mode = 'wait'; st.t0 = t; st.tb = t + 2.5 + Math.random() * 3.5; st.miss = 0; return 'SPLASH!<br><small>watch the float · REEL IN when it dips</small>'; }
  if (st.mode === 'wait') { if (t - st.t0 < 0.8) return null; st.mode = 'idle'; return (st.miss ? 'IT GOT AWAY' : 'TOO EARLY') + '<br><small>wait for the float to dip, then reel in</small>'; }
  // Old prompt, same server-authoritative catch as the current rod.
  st.mode = 'land';
  const token = ++st.token, scope = api?.findReceiptIdentity?.();
  return requestFishing('inv_fish').then(reply => {
    if (st.mode !== 'land' || token !== st.token) return null;
    st.mode = 'idle';
    if (scope !== api?.findReceiptIdentity?.() || (api?.me && !api.me()?.fishAllowed)) return null;
    const catchR = confirmedFish(reply, OLD_FISH_NAMES);
    if (!catchR) return CATCH_UNCONFIRMED;
    const j = JOURNAL.add(catchR);
    return `${OLD_FISH_NAMES[catchR.id].toUpperCase()} · ${catchR.cm} cm<br><small>in your bag · ${j.isNew ? 'NEW in your fish journal · ' : j.rec ? 'a new record! · ' : ''}journal ${j.n}/${j.of}${j.pearl ? '<br>…and a RIVER PEARL!' : ''}</small>`;
  });
}
const OLD_FISH_NAMES = Object.fromEntries(FISH.map(([id,name]) => [id,name]));
// Unchanged cosmetic journal/pearl progression, but only on a confirmed catch.
const JOURNAL = {
  add(c) { let isNew = false, rec = false, pearl = null; store.upd(o => { o.fish = o.fish || {}; const e = o.fish[c.id]; isNew = !e; rec = !!e && c.cm > e.cm; if (!e || c.cm > e.cm) o.fish[c.id] = { cm: c.cm, at: today() }; o.caught = (o.caught || 0) + 1;
      o.pearls = o.pearls || []; if (Math.random() < 0.04) { const p = PEARLS.slice(1).find(id => !o.pearls.includes(id)); if (p) { o.pearls.push(p); pearl = p; } } });
    if (pearl) window.dispatchEvent?.(new CustomEvent('pfp-find', { detail: { item: 'val:river_pearl', spot: 'lagoon_' + pearl } }));
    const s = store.get(); return { isNew, rec, pearl, n: Object.keys(s.fish || {}).length, of: FISH.length }; },

};
export const _fishState = st; // tests
export const _fish2 = () => fs2; // tests / shots
// [dock-ladders] Grandpa Gill's dock + its swim ladder for js/dock/ladders.js (DOCK_Y is set when the area registers: the dock top)
export const LAGOON_DOCK = DOCK; export const lagoonDockY = () => DOCK_Y;
export const LAGOON_LADDER = LANDING_ON ? LADDER : { x: DOCK.x + DOCK.hw + 0.4, z: DOCK.z1 + 0.6, out: [1, 0] }; // = the rungs drawn in build() (x DOCK.x + hw + 0.4, z DOCK.z1 + 0.6)
