import {ACCESSORY_ROWS} from './treasureAccessories.js';
import {ultraOutfitter, finishUltraWardrobe,v9BadgeSurface} from './wardrobeUltra.js';
import {COLLECTION_ROWS,collectionItem} from './collectionAuthority.js';
import { finishCape } from './capeEmbroidery.js';
import { eyeGeometry } from './eyewearFit.js';
import { setShoulderFit, fitMovingBeard } from './pirateV8Ultra.js';
import { fitFace } from './faceFit.js';
import { fitHeadwear } from './headwearFit.js';
import { fitLimbs } from './limbFit.js';
import { fitCape } from './capeFit.js';
import { tailoredTop } from './pirateTailoring.js';
import { tailorTrousers, trouserBootFit, seatBootBuckles, refitDeckSandals } from './trouserFit.js';
import { CREW_ITEM_LODS } from './crewItemLods.js';
import { V7M_FITS, V7M_SKIP } from './v7mFitData.js';
import { V7F_FITS, V7F_PANTS_DYE_Y } from './v7fFitData.js';   // [v7f gear] BANKSY t436u: V7 female refits (footwear + peg legs) + her pants dye height
export const V7F_PAINT = { facepaint_retardio: { hi: 'assets/pirates/items/v7f_paint/facepaint_retardio_female_hi.glb', lo: 'assets/pirates/items/v7f_paint/facepaint_retardio_female_lo.glb' } };   // [v7f paint] V7 female face paints (tools/v7f_paint/), built from her own face
export const V7M_PAINT = { facepaint_retardio: 'assets/pirates/items/v7m_paint/facepaint_retardio_male.glb' };   // [v7m paint] restored V7 male face paints (tools/v7m_paint/) // [v381] restored V7 male gear refits
// [Raul] PUMPFUN PIRATES shop cosmetics for the v4 Blender pirates (js/pirateGLB.js). Built by tools/blender/build_items.py into
// assets/pirates/items/item_<id>[_<base>]_{hi,lo}.glb. Each item = ONE mesh + ONE material (+1 draw call at High and Low):
//  - skinned items (hat, crown, hooks, pegs, shirt, suit) are authored in the pirate's T-pose bind space on the same armature and are
//    rebound here to the pirate's own skeleton by bone name, so they follow every clip (idle / walk / run / cannon / steer);
//  - the parrot has its own mini rig + 'parrot_idle' loop and rides the spine bone at the left shoulder.
// Covered base parts (hair under a hat, the hand under a hook, the boot under a peg, the female wrap top under an outfit) are hidden by
// rebuilding the base mesh index from bind-space rules (per pirate, attributes stay shared) -> no extra draw calls, no base rebuild.
// Usage (Timothy's shop):  import { ITEMS, equip, unequip, equipped } from './pirateItems.js';
//   const p = await PirateGLB.create({ female, lod }); await equip(p, 'crown'); await equip(p, 'suit', { colors: { coat: '#1d2a52' } });
//   unequip(p, 'head') // or unequip(p, 'crown');  equipped(p) -> { head: 'crown', outfit: 'suit' };  p.update(dt) also ticks the parrot.
import * as THREE from 'three';
import { PET_RIG } from './petRig.js';   // [Raul items redo 2] the ground pets' rig + motion
import { petPose, newPetState, PET_SIT, PET_KIND_ID } from './petMotion.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { worldWardrobeReadFloor, finishGear, v5Fwd, v5Inv, v5Hat, loadPirateGLB, gradient, TINTS } from './pirateGLB.js';
import { recolorPixels } from './gearRecolor.js';
import { gfxFlags } from './phoneMode.js';
import { BOOT_CUT, BOOT5, bootKeep, bootHides, fitV7MaleSole, fitCavalierBootBinding } from './bootPeg.js';   // [Raul items redo] boots x peg legs   // [Raul gear colours] helmet + mask hat colours

const DIR = 'assets/pirates/items/', HY = 1.12;
export const ITEM_SLOTS = ['head', 'handL', 'handR', 'legL', 'legR', 'outfit', 'shoulder', 'eyes', 'face', 'base', 'beard', 'ears', 'teeth', 'boots', 'cape','trim','treasureRing','treasureNecklace'];   // [Raul shop items 2] + beard / ears / teeth / boots / cape
// [v123] Raul's per-body v5 fits (raul_polish): assets/pirates/items/v5/<id>_<male|female>_<hi|lo>.glb, pre-fitted in the v5 bind space
// (no v5Fwd / v5Hat), skinned or rigid on bone 'head'; v5hide = his hide rules (v4 space, evaluated through v5Inv like the rest)
const V5DIR = DIR + 'v5/', v5files = (id) => Object.fromEntries(['male', 'female'].map((b) => [b, { hi: `${V5DIR}${id}_${b}_hi.glb`, lo: `${V5DIR}${id}_${b}_lo.glb` }]));
const files = (id, perBase) => Object.fromEntries(['male', 'female'].map((b) => [b, Object.fromEntries(['hi', 'lo'].map((l) => [l, `${DIR}item_${id}${perBase ? '_' + b : ''}_${l}.glb`]))]));
const item = (id, label, slot, price, tint, hide, o = {}) => ({ id, label, slot, price, currency: 'gold', glb: (o.perBase ? files(id, 1) : files(id)).male.hi,
  icon: `${DIR}icons/${id}.png`, tint, files: files(id, o.perBase), hide, ...o });
// [Raul pegleg] v5 peg fit (tools: brand/v5_models/raul_pegleg): the pant leg + boot on the peg side hide below the knee sleeve's CUT
// (v5 bind space, raw: knee joint - 1.2 cm, per body), everything round the knee stays and the fitted sleeve covers the cut edge
export const PEG_CUT = { male: 0.2022, female: 0.2122 };
const PEG5 = (s) => [{ leg5: s, y: PEG_CUT.male, male: 1 }, { leg5: s, y: PEG_CUT.female, female: 1 }];
// [Raul items redo] BANKSY (10:02 AM 2026-11-04) "the boots are real bad" + "boots don't work with peg leg": rebuilt one boot per foot;
// the hide rule + the peg-side drop live in js/bootPeg.js (pure, node-tested)
export { BOOT_CUT };
// hide rules (bind space, three units): region (cyl | arm | leg | torso | sph | all) AND optional tint keys ('fixed' = untinted parts)
export const ITEMS = [
  item('hat_tricorn', 'Pirate Hat', 'head', 250, { hat: '#18181b' }, [{ cyl: [0, -0.005, 0.27], y: [HY + 0.085, 9], tilt: 0.1, tints: ['hair'] }], { v5hide: [], skull: false }),   // [v128] BANKSY "Add this hat back in": the original compact v4 Pirate Hat (gold trim, big skull + crossbones) warped onto v5 (v5Fwd / v5Hat) instead of the wide v5 refit
  item('crown', 'Pirate King Crown', 'head', 1200, { accent: '#8e1b2a' }, [{ cyl: [0, 0, 0.228], y: [HY + 0.15, 9], tilt: 0.06, tints: ['hair'] }], { v5new: v5files('crown'), v5hide: [] }),   // v5new: Raul's Imperial State Crown, ships after BANKSY OKs the fit shots   // v5: Raul's Imperial State Crown (fixed colours)
  // [v143] BANKSY "Fix and ship the Imperial crown as well": Raul's Imperial State Crown as its own item (the Pirate King Crown above is untouched).
  // v5 bodies: his per-body fits re-seated by fitCrown, the hair inside hidden and the hair round the ermine rim tucked in under it (crownTuck)
  item('crown_imperial', 'Imperial Crown', 'head', 2500, null, [{ cyl: [0, 0, 0.228], y: [HY + 0.15, 9], tilt: 0.06, tints: ['hair'] }], { v5: v5files('crown'), v5hide: [], crownFit: true, files: files('crown'), glb: files('crown').male.hi, icon: `${DIR}icons/crown.png` }),
  // [v144] BANKSY "Add a green hq helmet": Raul's olive M1 helmet (HQ stencil, skull + crossbones on the left side, leather strap + brass buckle),
  // pre-fitted per body, rigid on 'head'. v4: hair under the dome hidden; v5: hatFlatten squashes the hair above the front rim (one-shell head)
  item('helmet_hq', 'HQ Helmet', 'head', 800, null, [{ cyl: [0, 0.01, 0.29], y: [HY + 0.06, 9], tilt: 0.08, tints: ['hair'] }], { v5: v5files('helmet_hq'), v5hide: [], skull: false, v5dy: { female: 0.015 }, recolor: 'helmet' }),   // [Raul gear colours] recolor: colors.recolor repaints its map   // [v144] the female brim off her eyes
  // [v145] BANKSY: Retardio face paint v2 (Raul): warm white face base, blue diamonds round the eyes, red Joker smile; a thin shell off the
  // face under all facial hair, eye holes open. v5 only (v4 bodies draw nothing), own slot 'face' so it is worn with shades / an eye patch
  item('facepaint_retardio', 'Retardio Face Paint', 'face', 350, null, [], { v5: v5files('facepaint_retardio'), v5hide: [], v5only: true, paint: true }),
  // [Raul wrestler] LUCHADOR MASK: full-head fabric hood (gold, red flame eye surrounds + mouth trim outlined white, PUMPFUN PIRATES
  // skull on the forehead, laced back), pre-fitted per body round the head + hair, rigid on 'head'. Hat slot (no hat over it); the
  // v2 (BANKSY "giant gold egg"): a snug hood a few mm off the face + skull; the LUCHA rule hides the head under it (hair, bangs, ears,
  // her long back hair), keeps the eye-hole + open-chin zones (his beard) and her braid (out the back). No flattening (noFlatten)
  item('mask_luchador', 'Luchador Mask', 'head', 0, null, [], { v5: v5files('mask_luchador'), v5hide: [{ lucha: 1 }], v5only: true, noFlatten: true, recolor: 'lucha' }),
  item('hook_l', 'Hook Arm (Left)', 'handL', 400, null, [{ arm: 'L', s: 0.29 }], { v5: v5files('hook_l'), v5hide: [{ arm: 'L', s: 0.31, male: 1 }, { arm: 'L', s: 0.27, female: 1 }] }),
  item('hook_r', 'Hook Arm (Right)', 'handR', 400, null, [{ arm: 'R', s: 0.29 }], { v5: v5files('hook_r'), v5hide: [{ arm: 'R', s: 0.31, male: 1 }, { arm: 'R', s: 0.276, female: 1 }] }),
  item('peg_l', 'Peg Leg (Left)', 'legL', 400, { boots: '#221a16' }, [{ leg: 'L', y: 0.225, tints: ['pants'] }, { leg: 'L', y: 0.3, tints: ['boots', 'fixed'] }], { v5: v5files('peg_l'), v5hide: PEG5('L') }),
  item('peg_r', 'Peg Leg (Right)', 'legR', 400, { boots: '#221a16' }, [{ leg: 'R', y: 0.225, tints: ['pants'] }, { leg: 'R', y: 0.3, tints: ['boots', 'fixed'] }], { v5: v5files('peg_r'), v5hide: PEG5('R') }),
  // [v123] v5-only: Raul's per-body fits of Timothy's merged-gear pieces (js/pirateGear.js RAUL5); v4 bodies keep the merged pieces
  item('hat_bicorne', 'Bicorne', 'head', 0, null, [], { v5: v5files('hat_bicorne'), v5hide: [], v5only: true, keyed: true, skull: true, skullOpt: { gold: true, scale: 1.1 }, v5dy: 0.035 }),   // [v125] sat low: up 3.5 cm
  item('hat_bandana', 'Bandana', 'head', 0, null, [], { v5: v5files('hat_bandana'), v5hide: [], v5only: true, keyed: true, skull: true, skullOpt: { geometric: true, at: 0.76, scale: 0.85 }, cream: '#f3efe6' }),   // [Raul clothes v5] rebuilt: smooth cap, rolled hem, back knot + tails; cream = the polka dots (texture alpha)
  item('eyes_eyepatch', 'Eye Patch', 'eyes', 0, null, [], { v5: v5files('eyes_eyepatch'), v5hide: [], v5only: true, keyed: true }),
  item('eyes_vr', 'VR Goggles', 'eyes', 0, null, [], { v5: v5files('eyes_vr'), v5hide: [], v5only: true, keyed: true }),
  // [Raul clothes v5] BANKSY "redo all the v5 clothes (not the coats)": each garment is its own single-layer skinned mesh per body + LOD
  // with its own texture (items/v5/cloth_<id>_<body>_<lod>.glb), tinted through _TINT 'shirt' exactly as before. The body under the
  // cloth is hidden by a cover mask (no poke-through in any clip); the hems keep the skin under them so no hollow ever shows.
  item('cloth_tank', 'Tank', 'outfit', 0, { shirt: '#f1ede2' }, [], { v5: v5files('cloth_tank'), v5hide: [], v5only: true, v5cloth: true }),
  item('cloth_tshirt', 'T-Shirt', 'outfit', 0, { shirt: '#222c4e' }, [], { v5: v5files('cloth_tshirt'), v5hide: [], v5only: true, v5cloth: true, cream: '#f3efe6' }),   // cream body (fixed) + stripes in the cloth colour
  item('cloth_base', 'Base outfit', 'base', 0, null, [], { v5: v5files('cloth_base'), v5hide: [], v5only: true, v5cloth: true, base: true }),   // [Raul clothes v5] the body's painted pants / belt / boots / sash (her wrap top) as their own cloth
  // [Raul wrestler] BANKSY "Make a wrestling singlet and libre mask": one-piece singlet (deep scoop straps, racer arm holes, legs to the
  // boot tops: the chibi thigh is ~5 cm) per body + LOD, tinted 'shirt' (ship skin / clothes colour, default red); cream = the gold side stripes
  item('cloth_singlet', 'Wrestling Singlet', 'outfit', 0, { shirt: '#c8302c' }, [], { v5: v5files('cloth_singlet'), v5hide: [], v5only: true, v5cloth: true, cream: '#e9b949' }),
  item('shirt', 'Pirate Shirt', 'outfit', 300, { shirt: '#f4efe3' }, [{ all: 1, tints: ['shirt'], lod: 'hi' }, { torso: [0.47, 0.62], tints: ['skin'], female: 1 }, { torso: [0.47, 0.54], tints: ['skin'], male: 1 }, { torso: [0.47, 0.86], back: 1, tints: ['skin'] },
    { arm: 'L', s: [0.04, 0.18], tints: ['skin'] }, { arm: 'R', s: [0.04, 0.18], tints: ['skin'] },
    { v5: 1, v5torso: [0.36, 0.95, 0.16], vneck: 0.62, tints: ['skin', 'shirt'] }], { perBase: true, v5: v5files('cloth_shirt'), v5hide: [], v5cloth: true, cream: '#3a2414' }),   // [Raul clothes v5] v5: own single-layer laced shirt (cream = the laces)   // [v121] v5: the body under the shirt
  item('suit', "Captain's Coat", 'outfit', 900, { coat: '#b3201f', accent: '#1d2a52' }, [{ all: 1, tints: ['shirt'] }, { torso: [0.47, 0.75], tints: ['skin'], female: 1 }, { torso: [0.47, 0.59], tints: ['skin'], male: 1 }, { torso: [0.47, 0.86], back: 1, tints: ['skin'] },
    { arm: 'L', s: [0.04, 0.3], tints: ['skin'] }, { arm: 'R', s: [0.04, 0.3], tints: ['skin'] },
    { v5: 1, v5torso: [0.36, 0.95, 0.28], vneck: 0.66, tints: ['skin', 'shirt'] }], { perBase: true, v5: v5files('cloth_suit'), v5hide: [], v5cloth: true, backTint: 'coat', longCoat: true }),   // [Raul coats v5] v5: own long coat (gold trim + epaulettes, waistcoat = accent, knee skirt on spine -> thighs); v4 keeps the old files
  // [Raul coats v5] BANKSY "Also need the jackets": the COAT (Timothy's grown shell on v4) is Raul's own per-body garment on v5: open front over
  // a striped shirt (cream + stripe colour via the texture alpha), trim = accent, tails from the belt to mid thigh (spine -> thigh weights)
  item('cloth_coat', 'Coat', 'outfit', 0, { coat: '#c8302c', accent: '#e9b949', shirt: '#222c4e' }, [], { v5: v5files('cloth_coat'), v5hide: [], v5only: true, v5cloth: true, cream: '#f3efe6', backTint: 'coat', longCoat: true }),
  // [Raul shop items 2] BANKSY "Do new shop items": v5-only per-body fits (brand/v5_models/raul_shop_items_2/tools/build.py), one mesh each,
  // own ink outline shell (single-sided: single). Beards + the captain's cape = marker colours (keyed: hair / clothes colour); rigid on 'head'
  // (beards, earrings, teeth), shins (boots, special pegs) or spine (capes, shoulder pets). No hide rules: each sits outside what it covers.
  item('beard_moustache', "Captain's Moustache", 'beard', 0, null, [], { v5: v5files('beard_moustache'), v5hide: [], v5only: true, keyed: true, single: true }),
  item('beard_forked', 'Forked Beard', 'beard', 0, null, [], { v5: v5files('beard_forked'), v5hide: [], v5only: true, keyed: true, single: true }),
  item('beard_black', 'Blackbeard', 'beard', 0, null, [], { v5: v5files('beard_black'), v5hide: [], v5only: true, single: true }),
  item('earring_hoop', 'Gold Hoops', 'ears', 0, null, [], { v5: v5files('earring_hoop'), v5hide: [], v5only: true, single: true }),
  item('earring_double', 'Double Hoops', 'ears', 0, null, [], { v5: v5files('earring_double'), v5hide: [], v5only: true, single: true }),
  item('earring_skull', 'Skull Earrings', 'ears', 0, null, [], { v5: v5files('earring_skull'), v5hide: [], v5only: true, single: true }),
  item('tooth_gold', 'Gold Tooth', 'teeth', 0, null, [], { v5: v5files('tooth_gold'), v5hide: [], v5only: true, single: true, decal: true }),
  item('grill_gold', 'Gold Grill', 'teeth', 0, null, [], { v5: v5files('grill_gold'), v5hide: [], v5only: true, single: true, decal: true }),
  item('grill_diamond', 'Diamond Grill', 'teeth', 0, null, [], { v5: v5files('grill_diamond'), v5hide: [], v5only: true, single: true, decal: true }),
  item('boots_buckle', 'Buckle Boots', 'boots', 0, null, [], { v5: v5files('boots_buckle'), v5hide: BOOT5('boots_buckle'), v5only: true, single: true, boots: true }),
  item('boots_cavalier', 'Cavalier Boots', 'boots', 0, null, [], { v5: v5files('boots_cavalier'), v5hide: BOOT5('boots_cavalier'), v5only: true, single: true, boots: true }),
  item('boots_gold', 'Gold-Toe Boots', 'boots', 0, null, [], { v5: v5files('boots_gold'), v5hide: BOOT5('boots_gold'), v5only: true, single: true, boots: true }),
  // [V6 store] Clothing Store shoes (boots slot) + pants ('base' item: the body's underwear under it goes, the boots cut it at the shaft)
  item('boots_classic', 'Classic Boots', 'boots', 0, null, [], { v5: v5files('boots_classic'), v5hide: BOOT5('boots_classic'), v5only: true, single: true, boots: true }),
  item('sandals', 'Sandals', 'boots', 0, null, [], { v5: v5files('sandals'), v5hide: BOOT5('sandals'), v5only: true, single: true, boots: true }),
  item('shoes_buckle', 'Low Buckle Shoes', 'boots', 0, null, [], { v5: v5files('shoes_buckle'), v5hide: BOOT5('shoes_buckle'), v5only: true, single: true, boots: true }),
  item('boots_sea', 'Sea Boots', 'boots', 0, null, [], { v5: v5files('boots_sea'), v5hide: BOOT5('boots_sea'), v5only: true, single: true, boots: true }),
  ...['classic_pants', 'canvas_pants', 'sailor_trousers', 'leather_breeches'].map((id) => item(id, id.replace(/_/g, ' '), 'base', 0, null, [], { v5: v5files(id), v5hide: [], v5only: true, v5cloth: true, base: true, pants: true })),
  item('cape_tattered', 'Tattered Cape', 'cape', 0, null, [], { v5: v5files('cape_tattered'), v5hide: [], v5only: true, single: true }),
  item('cape_captain', "Captain's Cape", 'cape', 0, null, [], { v5: v5files('cape_captain'), v5hide: [], v5only: true, single: true, keyed: true }),
  item('cape_royal', 'Royal Cape', 'cape', 0, null, [], { v5: v5files('cape_royal'), v5hide: [], v5only: true, single: true }),
  item('pet_monkey', 'Shoulder Monkey', 'shoulder', 0, null, [], { v5: v5files('pet_monkey'), v5hide: [], v5only: true, single: true }),
  item('pet_cat', "Ship's Cat", 'shoulder', 0, null, [], { v5: v5files('pet_cat'), v5hide: [], v5only: true, single: true }),
  item('pet_cat_black', 'Black Cat', 'shoulder', 0, null, [], { v5: v5files('pet_cat_black'), v5hide: [], v5only: true, single: true }),
  item('pet_chimp', 'Chimp', 'shoulder', 0, null, [], { v5: v5files('pet_chimp'), v5hide: [], v5only: true, single: true }),   // [Raul items redo 2]
  item('pet_gorilla', 'Gorilla', 'shoulder', 0, null, [], { v5: v5files('pet_gorilla'), v5hide: [], v5only: true, single: true, meshy: 'assets/pirates/items/v7/pet_gorilla_kn.glb' }),
  item('pet_tiger', 'Tiger', 'shoulder', 0, null, [], { v5: v5files('pet_tiger'), v5hide: [], v5only: true, single: true }),   // [Raul items redo 2] BANKSY 11:39 AM
  item('pet_gorilla_white', 'White Gorilla', 'shoulder', 0, null, [], { v5: v5files('pet_gorilla_white'), v5hide: [], v5only: true, single: true, meshy: 'assets/pirates/items/v7/pet_gorilla_white_kn.glb' }),
  // [Raul shop items 2] BANKSY (10:16 PM): SPECIAL peg legs, the peg slot's left / right fit; [Raul pegleg] re-seated on the v5 peg fit (knee sleeve, PEG5 hide)
  item('peg_gold_l', 'Gilded Peg (Left)', 'legL', 0, null, [], { v5: v5files('peg_gold_l'), v5hide: PEG5('L'), v5only: true }),
  item('peg_gold_r', 'Gilded Peg (Right)', 'legR', 0, null, [], { v5: v5files('peg_gold_r'), v5hide: PEG5('R'), v5only: true }),
  item('peg_kraken_l', 'Kraken Bone Peg (Left)', 'legL', 0, null, [], { v5: v5files('peg_kraken_l'), v5hide: PEG5('L'), v5only: true }),
  item('peg_kraken_r', 'Kraken Bone Peg (Right)', 'legR', 0, null, [], { v5: v5files('peg_kraken_r'), v5hide: PEG5('R'), v5only: true }),
  // [Raul pegs 2] BANKSY (11:47 PM via Emerly): the premium SPECIAL PEG, built natively on the knee-sleeve fit (tools/blender/pegleg/build_special.py); its ghost-green trim glows (glow: GLOW5)
  item('peg_ghost_l', 'Ghost Bone Peg (Left)', 'legL', 0, null, [], { v5: v5files('peg_ghost_l'), v5hide: PEG5('L'), v5only: true, glow: true }),
  item('peg_ghost_r', 'Ghost Bone Peg (Right)', 'legR', 0, null, [], { v5: v5files('peg_ghost_r'), v5hide: PEG5('R'), v5only: true, glow: true }),
  item('parrot', 'Parrot', 'shoulder', 1500, null, [],
    { attach: { bone: 'spine', feet: [0.242, 0.916, -0.016], offset: { male: [0, 0, 0], female: [0.05, -0.034, 0.0] }, lean: { male: 0, female: -0.42 } }, clip: 'parrot_idle' }),
];
export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((d) => [d.id, d]));
for(const r of COLLECTION_ROWS)if(r.slot!=='scuba')ITEM_BY_ID[r.id]={id:r.id,name:r.label,slot:r.slot==='hat'?'head':r.slot,hide:[],v5:true,v5hide:[],longCoat:r.slot==='outfit',privateer:r,v5cloth:r.slot==='outfit'};
for(const a of ACCESSORY_ROWS)ITEM_BY_ID[a.id]={id:a.id,name:a.label,slot:a.slot==='ring'?'treasureRing':'treasureNecklace',hide:[],v5:true,v5hide:[],privateer:{id:a.id,label:a.label,slot:'trim',trim:a.piece}};
export const itemsForSlot = (slot) => ITEMS.filter((d) => d.slot === slot && !d.v5only);

// [Raul clothes v5] cover mask: body (or base-outfit) verts lying just behind a worn v5 garment, at least CLOTH.in from its hems (_HEM).
// Faces with all 3 verts covered drop out, so no skin / wrap top can poke through the cloth in any pose; the hem rows stay.
export const CLOTH = { r: 0.024, in: 0.016, back: 0.004, cut: { male: 0.615, female: 0.66 } };
const _cover = new WeakMap(), _hkey = (x, y, z) => (x * 73856093) ^ (y * 19349663) ^ (z * 83492791);
// [clothes v629/v630] skin really under a garment at bind: the outward ray along the skin normal meets a garment triangle within
// BAND_COVER.reach. Skin beside a strap / armhole / under an open coat front or a cropped hem has no cloth on that ray, so it stays drawn.
export const BAND_COVER = { reach: 0.09, hem: 0.01, under: 0.005 };
const _bandC = new WeakMap();
function bandCover(g, P, cloth) {
  const shared = cloth.userData.cutPattern || cloth;
  let m = _bandC.get(shared); if (!m) _bandC.set(shared, (m = new WeakMap())); if (m.has(P)) return m.get(P);
  const C = cloth.attributes.position, I = cloth.index, N = g.attributes.normal, R = BAND_COVER.reach, cs = R / 2, grid = new Map(), nt = I ? I.count / 3 : C.count / 3, V = (f, k) => (I ? I.getX(f * 3 + k) : f * 3 + k);
  for (let f = 0; f < nt; f++) { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let k = 0; k < 3; k++) { const v = V(f, k), x = C.getX(v), y = C.getY(v), z = C.getZ(v); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let gx = Math.floor(x0 / cs); gx <= Math.floor(x1 / cs); gx++) for (let gy = Math.floor(y0 / cs); gy <= Math.floor(y1 / cs); gy++) for (let gz = Math.floor(z0 / cs); gz <= Math.floor(z1 / cs); gz++) { const k = _hkey(gx, gy, gz); let c = grid.get(k); if (!c) grid.set(k, (c = [])); c.push(f); } }
  const n = P.count, out = new Uint8Array(n), seen = new Set();
  if (N) for (let i = 0; i < n; i++) { const ox = P.getX(i), oy = P.getY(i), oz = P.getZ(i), dx = N.getX(i), dy = N.getY(i), dz = N.getZ(i); seen.clear();
    walk: for (let s = 0; s <= 1.0001; s += 0.25) { const qx = ox + dx * s * R, qy = oy + dy * s * R, qz = oz + dz * s * R, L = grid.get(_hkey(Math.floor(qx / cs), Math.floor(qy / cs), Math.floor(qz / cs))); if (!L) continue;
      for (const f of L) { if (seen.has(f)) continue; seen.add(f); const a = V(f, 0), b = V(f, 1), c = V(f, 2);
        const ax = C.getX(a), ay = C.getY(a), az = C.getZ(a), e1x = C.getX(b) - ax, e1y = C.getY(b) - ay, e1z = C.getZ(b) - az, e2x = C.getX(c) - ax, e2y = C.getY(c) - ay, e2z = C.getZ(c) - az;
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue;
        const iv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * iv; if (u < 0 || u > 1) continue;
        const qx2 = ty * e1z - tz * e1y, qy2 = tz * e1x - tx * e1z, qz2 = tx * e1y - ty * e1x, w = (dx * qx2 + dy * qy2 + dz * qz2) * iv; if (w < 0 || u + w > 1) continue;
        const t = (e2x * qx2 + e2y * qy2 + e2z * qz2) * iv; if (t > -BAND_COVER.under && t < R) { out[i] = 1; break walk; } } } }
  m.set(P, out); return out;
}
const fitShape=g=>g?.userData?.fitPattern||g;
function coverMask(P, T, cloth) {
  cloth=fitShape(cloth);
  const shared = cloth.userData.cutPattern || cloth;
  let m = _cover.get(shared); if (!m) _cover.set(shared, (m = new WeakMap())); if (m.has(P)) return m.get(P);
  const C = cloth.attributes.position, CN = cloth.attributes.normal, H = cloth.attributes._hem, cs = CLOTH.r, grid = new Map(), n = P.count, out = new Uint8Array(n), iH = TINTS.indexOf('hair');
  for (let i = 0; i < C.count; i++) { const k = _hkey(Math.floor(C.getX(i) / cs), Math.floor(C.getY(i) / cs), Math.floor(C.getZ(i) / cs)); let c = grid.get(k); if (!c) grid.set(k, (c = [])); c.push(i); }
  for (let i = 0; i < n; i++) { if (T && Math.round(T.getX(i)) === iH) continue;
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), gx = Math.floor(x / cs), gy = Math.floor(y / cs), gz = Math.floor(z / cs); let best = cs * cs, bj = -1;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const L = grid.get(_hkey(gx + a, gy + b, gz + c)); if (!L) continue;
      for (const j of L) { const d = (C.getX(j) - x) ** 2 + (C.getY(j) - y) ** 2 + (C.getZ(j) - z) ** 2; if (d < best) { best = d; bj = j; } } }
    if (bj < 0 || (H && H.getX(bj) < CLOTH.in)) continue;
    if (H || (C.getX(bj) - x) * CN.getX(bj) + (C.getY(bj) - y) * CN.getY(bj) + (C.getZ(bj) - z) * CN.getZ(bj) > -CLOTH.back) out[i] = 1; }   // well inside the garment: gone even if a bump of it pokes out
  m.set(P, out); return out;
}
// [Raul clothes v5] the base outfit (pants, belt, sash, boots, her wrap top) is its own mesh now: the body's painted outfit under it goes
// (Outfit verts below the belt line + her 'shirt' top; never the braid ties, bracelets or face bits above)
const _baseM = new WeakMap();
function baseMask(o, P, T, female) {
  if (_baseM.has(P)) return _baseM.get(P);
  const g = o.geometry, J = g.attributes.skinIndex, W = g.attributes.skinWeight, bones = o.skeleton?.bones.map((b) => b.name.replace(/[^A-Za-z0-9]/g, '').toLowerCase()) || [];
  const n = P.count, out = new Uint8Array(n), iSh = TINTS.indexOf('shirt'), cut = CLOTH.cut[female ? 'female' : 'male'];
  for (let i = 0; i < n; i++) { const t = Math.round(T.getX(i)); if (t !== -1 && t !== iSh) continue; if (t === -1 && P.getY(i) > cut) continue;
    if (J && W) { let b = 0, w = -1; for (let k = 0; k < 4; k++) { const x = W.getComponent(i, k); if (x > w) { w = x; b = J.getComponent(i, k); } } if (bones[b] === 'braid') continue; }
    out[i] = 1; }
  _baseM.set(P, out); return out;
}
// [v7f pants b2] BANKSY t462u / t490u girl pants: her refit trousers / breeches are one closed opaque cloth from the waistband to the leg
// hems (only boundaries: waist top + the two hems), so her skin + baked white shorts inside that band can never be seen; drawing them
// only let shorts slivers / skin shards poke through the cloth in stride. Bind-space band, never hair or the braid (braid bone, or the
// braid ties hanging behind the seat). Rule { v7fUnder: [y0, y1], female: 1 } (js/v7fFitData.js); body only, never the pants.
function v7fUnderHit(r, x, y, z, t, br) { return y > r.v7fUnder[0] && y < r.v7fUnder[1] && t !== TINTS.indexOf('hair') && br !== 1 && !(z < -0.1 && Math.abs(x) < 0.07); }
// [Raul wrestler] under the luchador mask (three bind space, per body; tools/mask.py prints these): every head vertex above the mask's
// bottom (cut) goes, except the front eye-hole zones + the open chin (x, y centre, x, y radii; front = z > zf); below the cut only the
// hair (the male beard in front stays). Her braid (top bone 'braid') always stays.
export const LUCHA = {
  male: { cut: 0.855, zf: 0.1, eyes: [[0.0961, 1.0275, 0.1161, 0.1317], [-0.0887, 1.0245, 0.1141, 0.1256]], chin: [0, 0.735, 0.18, 0.189] },
  female: { cut: 0.925, zf: 0.1, eyes: [[0.0942, 1.0804, 0.1045, 0.0982], [-0.0919, 1.0905, 0.1129, 0.1227]], chin: [0, 0.805, 0.15, 0.202] },
};
const _braid = new WeakMap();
function braidOf(o) {   // per body geometry: the vertex's strongest bone, 1 = 'braid', 2 = 'head'
  const g = o.geometry, P = g.userData.basePos || g.attributes.position; if (_braid.has(P)) return _braid.get(P);
  const J = g.attributes.skinIndex, W = g.attributes.skinWeight, bones = o.skeleton?.bones.map((b) => b.name.replace(/[^A-Za-z0-9]/g, '').toLowerCase()) || [], out = new Uint8Array(P.count);
  if (J && W) for (let i = 0; i < P.count; i++) { let b = 0, w = -1; for (let k = 0; k < 4; k++) { const x = W.getComponent(i, k); if (x > w) { w = x; b = J.getComponent(i, k); } } out[i] = bones[b] === 'braid' ? 1 : bones[b] === 'head' ? 2 : 0; }
  _braid.set(P, out); return out;
}
const _ell = (e, x, y) => ((x - e[0]) / e[2]) ** 2 + ((y - e[1]) / e[3]) ** 2 < 1;
// [wrestler v2] BANKSY "singlet legs read like a dress": the baggy base pants under the singlet are pulled in round each leg's axis
// (same transform as the singlet's fitting proxy, singlet.py), so the singlet hugs the hips + thighs and opens a crotch line
export const LEGPULL = { male: { cx: 0.10, cz: 0.06, a: 0.22, belt: 0.58 }, female: { cx: 0.10, cz: 0.05, a: 0.18, belt: 0.64 } };
const _ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const _pull = new WeakMap();
function legPull(P, L) {
  let m = _pull.get(P); if (!m) _pull.set(P, (m = new Map())); if (m.has(L)) return m.get(L);
  const Q = P.clone();
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), w = _ss(0.30, 0.36, y) * (1 - _ss(L.belt - 0.14, L.belt - 0.04, y)); if (!w) continue;
    const k = L.a * w, cx = L.cx * Math.tanh(x / 0.06); Q.setX(i, x - (x - cx) * k); Q.setZ(i, z - (z - L.cz) * k); }
  m.set(L, Q); return Q;
}
function luchaHit(L, x, y, z, t, bone) {   // braid / side strands hidden too (no clean re-attach out of the hood)
  if (bone === 1) return true;
  if (!L.male && bone === 2 && y < L.cut && (y < L.cut - 0.1 || Math.hypot(x, z) > 0.12)) return true;   // her loose strands round the neck (head-weighted, any tint); the neck itself stays
  const front = z > L.zf, hair = t === TINTS.indexOf('hair');
  if (y > L.cut) return !(front && ((_ell(L.chin, x, y) && (L.male || !hair)) || (!hair && L.eyes.some((e) => _ell(e, x, y)))));
  return hair && !(L.male && front);
}
const TI = (k) => (k === 'fixed' ? -1 : TINTS.indexOf(k));
const sArm = (x, y, sx) => (x - sx * 0.215) * sx * Math.sin(1.48) + (y - 0.86) * -Math.cos(1.48);   // distance along the T-pose arm from the shoulder
function ruleHit(r, x, y, z, t, female, lod, v5 = false) {
  if (r.v5 && !v5) return false;   // [v121] rules for the v5 bodies only
  if (r.female && !female) return false;
  if (r.male && female) return false;
  if (r.lod && r.lod !== lod && !v5) return false;   // v5: the base top hides under the shirt / coat on BOTH LODs
  if (r.v5torso) { const [y0, y1, s1] = r.v5torso; if (y < y0 || y > y1) return false;   // v5 torso (+ upper arms to s1) under a garment, front V-neck kept
    if (r.vneck && z > 0 && Math.abs(x) < 0.075 && y > r.vneck) return false;
    if (Math.abs(x) < 0.2) return true; if (!s1) return false; const s = sArm(x, y, x > 0 ? 1 : -1); return s < s1; }   // Low keeps the wrap top under the shirt (its chest skin is baked dark under it)
  if (r.tints && !r.tints.some((k) => TI(k) === t)) return false;
  if (r.all) return true;
  if (r.cyl) { const [cx, cz, rr] = r.cyl, dx = x - cx, dz = z - cz; return dx * dx + dz * dz < rr * rr && y > r.y[0] + (r.tilt || 0) * z && y < r.y[1]; }
  if (r.sph) { const [cx, cy, cz, rr] = r.sph; return (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 < rr * rr; }
  if (r.arm) { const sx = r.arm === 'L' ? 1 : -1; if (sx * x < 0.1) return false; const s = sArm(x, y, sx); return Array.isArray(r.s) ? s > r.s[0] && s < r.s[1] : s > r.s; }
  if (r.torso) return y > r.torso[0] && y < r.torso[1] && Math.abs(x) < 0.24 && (Math.abs(x) < 0.1 || sArm(x, y, x > 0 ? 1 : -1) < -0.01) && (!r.back || z < -0.02);
  if (r.leg) { const sx = r.leg === 'L' ? 1 : -1; return sx * x > 0 && Math.abs(x - sx * 0.09) < 0.16 && y < r.y; }
  return false;
}
function ownGeometry(o) {  // per-pirate geometry sharing the attributes (SkeletonUtils clones share geometry across pirates)
  if (o.userData.ownGeo) return o.geometry;
  const src = o.geometry, g = new THREE.BufferGeometry();
  for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
  g.setIndex(src.index); for (const gr of src.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  g.boundingSphere = src.boundingSphere; g.boundingBox = src.boundingBox; g.userData.baseIndex = src.index; o.geometry = g; o.userData.ownGeo = true; return g;
}
// Preserve boundary triangles at necklines, cuffs and waist openings. One
// unrelated cover-band hit must not make other masks delete partial faces.
export function keepClothingBodyTriangle(a, b, c, hidden) {
  return !(hidden[a] && hidden[b] && hidden[c]);
}
function applyHide(p) {
  // A one-piece replaces the trouser layer. Keep the stored selection ready
  // to restore, but never use its hem or coverage on the uncovered calves.
  const baseItem = p.v5 ? p.items.base : null;
  const onePiece = p.items.outfit?.nativeCut && p.items.outfit.id === 'cloth_singlet';
  if (baseItem?.nativeCut) baseItem.obj.visible = !onePiece;
  // Change the local body wrapper before sizing the cape/coverage mask.
  // These sleeve and collar meshes were built on the authored base shape.
  const shoulders=p._maleProfile||p._femaleProfile;
  if(shoulders)for(const o of p.atlasMeshes||[]){
    if(o.userData.v8Shoulder)setShoulderFit(shoulders,ownGeometry(o),!p.v9&&!!p.items.outfit);
  }
  const cape = p.items.cape;
  if (cape?.obj?.userData.capeFit !== undefined) fitCape(p, cape.id, cape.obj, p.atlasMeshes[0]);
  const bIt = onePiece && baseItem?.nativeCut ? null : baseItem;
  const layers = Object.values(p.items).filter(it => it !== baseItem || bIt);
  const rules = layers.flatMap(it => [...((p.v5 && it.v5hide ? it.v5hide : it.hide) || []), ...(it.extraHide || [])]);
  const tops = p.v5 ? layers.filter(it => it.cloth && it !== bIt && it.obj?.geometry) : [];
  if (bIt?.nativeCut && p.items.boots?.id?.startsWith('boots_')) {
    // Don't remove the visible ankle behind the shorter classic boot.
    const shortClassic = p.female && p.items.boots.id === 'boots_classic';
    rules.push({ v7Under: p.female ? [.14,shortClassic ? .235 : .366] : [.11,.323], female: Number(p.female) });
  }
  for (const o of [...(p.atlasMeshes || []), ...(bIt?.obj ? [bIt.obj] : [])]) {
    const g = ownGeometry(o), base = g.userData.baseIndex, isCloth = o === bIt?.obj;
    g.userData.basePos ||= g.attributes.position; g.userData.shrink = null;
    g.userData.under = null;
    if (!rules.length && !tops.length && !(bIt && !isCloth)) { if (isCloth && g.attributes.position !== g.userData.basePos) g.setAttribute('position', g.userData.basePos); g.setIndex(base); continue; }
    let P = g.userData.basePos; const Tt = g.attributes._tint, n = P.count, hid = new Uint8Array(n); let shr = null;
    if (isCloth) { const PP = p.items.outfit?.id === 'cloth_singlet' ? legPull(P, LEGPULL[p.female ? 'female' : 'male']) : bIt.nativeCut ? trouserBootFit(P, p.female, bIt.id, p.items.boots?.id) : P; if (g.attributes.position !== PP) g.setAttribute('position', PP); P = PP; }
    if (isCloth && bIt.nativeCut && (['suit','cloth_coat'].includes(p.items.outfit?.id)||ITEM_BY_ID[p.items.outfit?.id]?.privateer?.slot==='outfit'))
      hid.fill(1,g.userData.underCoat);
    if (bIt && !isCloth && Tt) hid.set(baseMask(o, P, Tt, p.female));
    for (const tp of tops) {
      if (isCloth && tp.nativeCut && bIt.nativeCut) continue;
      const cm = coverMask(P, Tt, tp.obj.geometry); for (let i = 0; i < n; i++) if (cm[i] && (!tp.armhole || P.getY(i) < tp.armhole)) hid[i] = 1; }
    if (p.v6 && bIt?.obj?.geometry && !isCloth) { const cm = coverMask(P, Tt, bIt.obj.geometry); for (let i = 0; i < n; i++) if (cm[i]) hid[i] = 1; }   // [V6 store] the legs' skin under the pants
    if (isCloth && !bIt.nativeCut && (p.items.outfit?.id === 'suit' || p.items.outfit?.id === 'cloth_singlet' || ITEM_BY_ID[p.items.outfit?.id]?.longCoat) && Tt) for (let i = 0; i < n; i++) if (Math.round(Tt.getX(i)) === TI('accent')) hid[i] = 1;   // sash tails under the long coats / the singlet
    const LU = p.v5 && !isCloth && rules.some((r) => r.lucha) ? { ...LUCHA[p.female ? 'female' : 'male'], male: !p.female } : null, BR = LU ? braidOf(o) : null;   // [Raul wrestler]
    let UB = null;   // [v7f pants b2] braidOf(o), only when a v7fUnder rule asks
    const SG = p.v5 && !isCloth && p.items.outfit?.id === 'cloth_singlet' ? CLOTH.cut[p.female ? 'female' : 'male'] : 0, SB = SG ? braidOf(o) : null;
    for (let i = 0; i < n; i++) { if (hid[i]) continue; const t = Tt ? Math.round(Tt.getX(i)) : -1, rX = P.getX(i), rY = P.getY(i), rZ = P.getZ(i); let X = rX, Y = rY, Z = rZ; if (p.warp) { const q = v5Inv(p.warp, X, Y, Z); X = q[0]; Y = q[1]; Z = q[2]; }   // [v121] rules are in v4 bind space
      if (LU && luchaHit(LU, rX, rY, rZ, t, BR[i])) { hid[i] = 1; continue; }
      if (SG && t === TINTS.indexOf('hair') && rY < SG && (p.female || Math.abs(rX) < 0.14) && SB[i] !== 1) { hid[i] = 1; continue; }   // [wrestler v2] hair-tinted pants detail (fly / sash folds) under the fitted singlet legs (never the braid)
      for (const r of rules) { if (r.lucha) continue;
        if (r.v7Under) { if (!isCloth && !!p.female === !!r.female && rY > r.v7Under[0] && rY < r.v7Under[1] && (r.cover || Math.abs(rX) < 0.24) && t !== TINTS.indexOf('hair') && (r.cover ? bandCover(g, P, r.cover)[i] : !(rZ < -0.1 && Math.abs(rX) < 0.07))) { hid[i] = 1; break; } continue; }   // [clothes v627] skin inside a closed garment band
        if (r.v7mUnder) { if (!isCloth && !p.female && rY > r.v7mUnder[0] && rY < r.v7mUnder[1] && Math.abs(rX) < 0.25 && t !== TINTS.indexOf('hair')) { hid[i] = 1; break; } continue; }   // [clothes v626] his skin inside the closed pants band
        if (r.v7fUnder) { if (!isCloth && p.female && v7fUnderHit(r, rX, rY, rZ, t, (UB ||= braidOf(o))[i])) { hid[i] = 1; break; } continue; }   // [v7f pants b2]
        if (r.boot5) { if (bootHides(r, rX, rY, p.female, p.items.legL, p.items.legR)) { hid[i] = 1; break; } continue; }   // [Raul items redo] both legs under the boots (not a peg leg: PEG5 owns that one)
        if (r.leg5) { if ((r.female && !p.female) || (r.male && p.female)) continue; const sx = r.leg5 === 'L' ? 1 : -1; if (sx * rX > 0.002 && sx * rX < 0.3 && rY < r.y) { hid[i] = 1; break; } continue; }   // [Raul pegleg] v5 raw: that leg below the cut (body + base outfit)
        if (r.raw) { if (r.tints && !r.tints.some((k) => TI(k) === t)) continue; const [ex, ez, ax, az] = r.ell; if (rY > r.y0 && ((rX - ex) / ax) ** 2 + ((rZ - ez) / az) ** 2 < 1) { hid[i] = 1; break; } continue; }   // [v123] v5 bind-space ellipse (crown)
        if (p.v5 && r.tints?.includes('hair') && !r.raw) continue;
        if (isCloth && (r.raw || r.v5torso)) continue;   // the base outfit only takes the plain region rules (peg leg)   // [v123] Raul: never hide v5 hair under a hat (the AI head is hollow: holes)
        if (p.v5 && r.v5torso) {   // [v124] BANKSY "jacket has holes": hiding the v5 torso opened the hollow body in the coat's open front.
          if (r.tints && !r.tints.some((k) => TI(k) === t)) continue;   // Now the torso is pulled in under the garment instead (shrink); only the upper arms inside the sleeves hide
          const [y0, y1, s1] = r.v5torso; if (Y < y0 || Y > y1) continue;
          if (Math.abs(X) < 0.2) { (shr ||= new Uint8Array(n))[i] = 1; continue; }
          if (s1 && sArm(X, Y, X > 0 ? 1 : -1) < s1 - 0.04) { hid[i] = 1; break; } continue; }
        if (ruleHit(r, X, Y, Z, t, p.female, p.lod, !!p.v5)) { hid[i] = 1; break; } } }
    const src = base.array, out = [];
    if (p.female && p.v7 && !isCloth && Tt && HAIR_FIX.push) { const BK = braidKeep(g, g.userData.basePos, Tt); for (let i = 0; i < n; i++) if (BK[i]) hid[i] = 0; }   // [clothes v638] the braid is never cut by a garment band
    for (let i = 0; i < src.length; i += 3) if (keepClothingBodyTriangle(src[i], src[i + 1], src[i + 2], hid)) out.push(src[i], src[i + 1], src[i + 2]);
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1)); g.userData.shrink = shr; g.userData.under = null;
    if (isCloth) continue;
    const top = p.v5 && p.warp ? Object.values(p.items).find((it) => underOn(p, it.id) && it.obj?.geometry) : null;
    if (top && o.geometry.attributes.normal) { const cg = fitShape(top.obj.geometry); let m = _under.get(cg); if (!m) _under.set(cg, (m = new WeakMap()));
      if (!m.has(P)) m.set(P, underCloth(P, o.geometry.attributes.normal, cg, p.lod === 'lo' ? 0.055 : 0.032, o.geometry.attributes._tint)); const D = m.get(P); if (D) { g.userData.under = D; g.userData.shrink = null; } }
    // [v137] BANKSY "speckled hair / black speckles by the braid": the braid + long hair lie ON the coat / shirt and z-fought it: hair
    // over a worn top is lifted just outside the cloth (the female: the male's hair stays tucked in his collar)
    const tp = p.v5 && p.warp && !(p.female && p.v7 && HAIR_FIX.push) ? Object.values(p.items).find((it) => (it.id === 'suit' || it.id === 'shirt' || (it.cloth && it !== bIt)) && it.obj?.geometry) : null;
    if (tp && g.attributes._tint) { const cg = fitShape(tp.obj.geometry); let m = _hair.get(cg); if (!m) _hair.set(cg, (m = new WeakMap()));
      if (!m.has(P)) m.set(P, hairOver(P, g.attributes._tint, cg, !p.female, tp.cloth && tp.id !== 'cloth_singlet' ? 0.17 : 0)); const H = m.get(P);
      if (H) { const U0 = g.userData.under; if (U0) { const S2 = new Float32Array(U0.length); for (let i = 0; i < S2.length; i++) S2[i] = U0[i] + H[i]; g.userData.under = S2; } else g.userData.under = H; } }
    // [v136] body faces the cloth-coloured underlayer replaces go (Low's coarse chest poked through the lapels in big skin shards)
    if (top && T0(o)) { const { keep } = underKeep(p, o, UNDER[top.id]), I = g.index.array, o2 = [];
      for (let i = 0; i < I.length; i += 3) if (!(keep[I[i]] && keep[I[i + 1]] && keep[I[i + 2]])) o2.push(I[i], I[i + 1], I[i + 2]);
      g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(o2) : new Uint16Array(o2), 1)); }
    // [v136] the v5 body's red sash tails flap with the legs and poked through the long coat at the hips: hidden under it
    // (red in the body texture, waist down, off the centre line where the coat always covers)
    const tl = top && top.id === 'suit' ? sashTails(o, P) : null;
    if (tl) { const I = g.index.array, o2 = []; for (let i = 0; i < I.length; i += 3) if (!(tl[I[i]] || tl[I[i + 1]] || tl[I[i + 2]])) o2.push(I[i], I[i + 1], I[i + 2]);
      g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(o2) : new Uint16Array(o2), 1)); }
  }
  flattenHair(p); baseTop(p); bootsUnderPeg(p);
  // [v381] Raul: the restored V7 male's source head geometry stays locked; ordinary hats cannot hide it.
  // Exception: an explicitly authored V7 male mask may hide hair-only triangles above its hem. No position/skin/eye/beard edits; unequip restores the original index.
  if (p.v7 && !p.female) for (const o of p.atlasMeshes || []) {
    if (!o.userData.sourceLocked) continue;
    const g=o.geometry,B=g.userData.baseIndex,P=g.userData.basePos||g.attributes.position;
    if (g.attributes.position!==P) g.setAttribute('position',P);
    const SI=g.attributes.skinIndex,SW=g.attributes.skinWeight,hi=o.skeleton.bones.findIndex(b=>b.name==='head'),H=new Uint8Array(P.count);
    for(let i=0;i<P.count;i++)for(let k=0;k<4;k++)if(SI.getComponent(i,k)===hi&&SW.getComponent(i,k)>.99)H[i]=1;
    const hairCut = Object.values(p.items).reduce((c,it) => Math.max(c,it.maskHairCut || 0),0), T = g.attributes._tint;
    const hair = TINTS.indexOf('hair');
    const aboveMaskHem = v => Math.round(T.getX(v)) === hair && P.getY(v) > hairCut && !(P.getZ(v) > 0.1 && P.getY(v) < 0.962);
    const out = [];
    // The locked source consists of indexed triangles. Avoid making a typed
    // subarray, callback iterator and spread call for every body/head triangle.
    // Keep the original non-head pass followed by the original head pass.
    const copy = (ix, head) => {
      const src = ix.array;
      if (ix.count % 3 || src.length !== ix.count) {
        // Retain the prior behavior for a nonstandard/partial index stream.
        for (let i = 0; i < ix.count; i += 3) { const a = src.subarray(i,i+3); if (!!a.some(v => H[v]) === head && !(hairCut && T && a.every(aboveMaskHem))) out.push(...a); }
        return;
      }
      for (let i = 0; i < ix.count; i += 3) {
        const a = src[i], b = src[i + 1], c = src[i + 2];
        if (!!(H[a] || H[b] || H[c]) !== head) continue;
        if (hairCut && T && aboveMaskHem(a) && aboveMaskHem(b) && aboveMaskHem(c)) continue;
        out.push(a,b,c);
      }
    };
    copy(g.index,false);
    copy(B,true);
    g.setIndex(new THREE.BufferAttribute(P.count>65535?new Uint32Array(out):new Uint16Array(out),1));
  }
}
// [Raul shop items 2] boots + a peg leg: the boot on the peg's side goes. [Raul items redo] BANKSY "boots don't work with peg leg":
// each boot is its own closed shell on its own side (bind-space x sign of the whole triangle), so the peg-side boot is dropped whole
// (nothing left over the peg or its knee sleeve). The full index is kept per geometry in a WeakMap (BufferGeometry.clone() SHARES
// userData between pirates), the peg key per worn item
const BOOTIX = new WeakMap(), CAVALIER_SIDES = new WeakMap();
function bootsUnderPeg(p) {
  const b = p.items?.boots, g = b?.obj?.geometry; if (!g) return; if (!BOOTIX.has(g)) BOOTIX.set(g, g.index);
  const L = !!p.items.legL, R = !!p.items.legR, key = (L ? 'L' : '') + (R ? 'R' : ''); if (b.pegKey === key) return; b.pegKey = key;
  const I0 = BOOTIX.get(g); if (!key) { g.setIndex(I0); return; }
  const P = g.attributes.position, out = bootKeep(P, I0.array, L, R, CAVALIER_SIDES.get(g));
  g.setIndex(new THREE.BufferAttribute(P.count > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1));
}
// [Raul clothes v5] (v141 tankTop, on the base outfit now) under a worn v5 top her wrap top takes the top's colour: no red rims at the
// arm holes / neckline; restored when it comes off (or under the coat)
function baseTop(p) {
  const b = p.items?.base, g = b?.obj?.geometry; if (!g || !b.col0) return; const top = p.items.outfit, hex = top?.cloth ? top.hex : null, key = hex || '';
  if (b.topKey === key) return; b.topKey = key; const T = g.attributes._tint, C = g.attributes.color, iSh = TINTS.indexOf('shirt'), col = new THREE.Color(hex || '#000');
  for (let i = 0; i < T.count; i++) { if (Math.round(T.getX(i)) !== iSh) continue; if (hex) C.setXYZ(i, col.r, col.g, col.b); else C.setXYZ(i, b.col0[i * 3], b.col0[i * 3 + 1], b.col0[i * 3 + 2]); }
  C.needsUpdate = true;
}
// [clothes v638] BANKSY "Fix her hair": the female braid + side locks sat INSIDE coats / suits / capes (jagged poke-through) and the braid's lower half was
// skinned to the thighs (it swung through the body in walk / swim / cannon). Look is untouched (same mesh, colours, length): only (1) the braid is re-skinned
// to the spine (top blends into the head, hips into the root) and (2) when a garment is worn, hair that sits inside it is pushed OUT along its own radial
// direction to just outside the garment (per vertex ray, dilated + smoothed so the braid keeps its shape). Bare-backed: no push, the rest pose is the art.
export const HAIR_FIX = { reskin: 1, push: 1, margin: 0.014, reach: 0.15, maxY: 1.02, dilate: 4, smooth: 5, braidX: 0.09, rings: 3, keepN: 2, hemExtra: 0.05, tailHold: 0.5, topFrom: 0.74, topTo: 0.99, ringX: 0.13, ringZ: -0.085, headFrom: 0.74, headTo: 0.86, rootFrom: 0.4, rootTo: 0.6, tailThigh: 0, tailFrom: 0.3, tailTo: 0.5 };
// Some painted faces inside the Low braid are not tagged as hair. Follow
// the welded plait from its tip, staying inside its rear envelope. This
// keeps the shell on one fit while leaving the body's skin and head alone.
const LOW_PLAIT_CACHE = new WeakMap();
function lowPlaitFit(g, P, T) {
  if (P.count !== 27268 || !T) return null;
  const cached = LOW_PLAIT_CACHE.get(P);
  if (cached) return cached;
  const {rep}=weldedBody(g,P), all=hairAdjAll(g,P), hair=TINTS.indexOf('hair');
  const group=new Uint8Array(P.count), weights=new Uint8Array(P.count);
  const near=i=>{
    const x=Math.abs(P.getX(i)),y=P.getY(i),z=P.getZ(i);
    const xLimit=.111+.030*_ss(.65,.88,y);
    const zLimit=-.085-.024*_ss(.42,.61,y)+.025*_ss(.73,.94,y);
    return y>.267&&y<.935&&x<xLimit&&z<zLimit;
  };
  let tip=-1;
  for(let i=0;i<P.count;i++)if(near(i)&&Math.round(T.getX(i))===hair&&(tip<0||P.getY(i)<P.getY(tip)))tip=rep[i];
  if(tip>=0){
    const open=[tip];group[tip]=1;
    for(let k=0;k<open.length;k++)for(const j of all.get(open[k])||[])if(!group[j]&&near(j)){group[j]=1;open.push(j);}
    for(let i=0;i<P.count;i++)if(group[rep[i]]){
      const y=P.getY(i), x=Math.abs(P.getX(i)), z=P.getZ(i);
      const root=1-_ss(.774,.924,y);
      const side=(1-_ss(.083,.140,x))*(1-_ss(-.112,-.074,z));
      const rear=1-_ss(-.138-.015*_ss(.42,.61,y),-.085-.024*_ss(.42,.61,y)+.025*_ss(.73,.94,y),z);
      weights[i]=Math.round(255*(1-_ss(.87,.934,y))*(root+(1-root)*side)*rear);
    }
  }
  LOW_PLAIT_CACHE.set(P,weights);
  return weights;
}
// Her long cheek curl has an arm-weighted tip. Follow only its connected
// shell, including the unpainted UV copies, so a raised arm cannot pull it.
function frontCurl(g, P, T) {
  if (!v8FrontLockFit || !g.attributes._v8Plait) return null;
  const { rep } = weldedBody(g, P), adj = hairAdjAll(g, P);
  const inside = i => P.getY(i) > .74 && P.getY(i) < .94 && P.getX(i) > .09 &&
    P.getX(i) < .22 && P.getZ(i) > .035;
  let tip = -1;
  for (let i = 0; i < P.count; i++) {
    if (inside(i) && Math.round(T.getX(i)) === TINTS.indexOf('hair') && (tip < 0 || P.getY(i) < P.getY(tip))) tip = i;
  }
  if (tip < 0) return null;
  const strand = new Set([rep[tip]]);
  for (const i of strand) for (const j of adj.get(i) || []) if (inside(j)) strand.add(j);
  const ids = [];
  for (let i = 0; i < P.count; i++) if (strand.has(rep[i])) ids.push(i);
  return ids;
}
// Cache only immutable bind weights and membership. Each wearer retains
// its own fitted positions, index, clothing clearance and swing state.
const plaitWeights = new WeakMap();
export function initializeFemaleHair(p) {
  p.items ||= {};
  flattenHair(p);
}
function braidReskin(o, g, lowFit = false) {   // once per own geometry; clones the skin attributes (the originals are shared between pirates)
  if (g.userData.braidSkin || !HAIR_FIX.reskin) return; g.userData.braidSkin = 1;
  const J0 = g.attributes.skinIndex, W0 = g.attributes.skinWeight, T = g.attributes._tint, P = g.userData.basePos || g.attributes.position; if (!J0 || !W0 || !T) return;
  const key = g.attributes._v8Plait;
  const common = key && plaitWeights.get(key);
  if (common) {
    g.setAttribute('skinIndex',common.J); g.setAttribute('skinWeight',common.W);
    g.userData.frontCurl = common.curl;
    g.userData.braidKeep = common.keep;
    return;
  }
  const bn = o.skeleton.bones.map((b) => b.name.replace(/[^A-Za-z0-9]/g, '').toLowerCase()), ix = (n) => bn.indexOf(n), iS = ix('spine'), iH = ix('head'), iR = ix('root'), iTL = ix('thighl'), iTR = ix('thighr'); if (iS < 0 || iH < 0 || iR < 0 || iTL < 0 || iTR < 0) return;
  const lower = new Set([ix('thighl'), ix('thighr'), iR, iS]), J = J0.clone(), W = W0.clone(), hair = TINTS.indexOf('hair'); let n = 0;
  const BK = braidKeep(g, P, T), LF = lowFit ? lowPlaitFit(g,P,T) : g.attributes._v8Plait?.array;
  const mixWeights = LF ? new Map() : null;
  for (let i = 0; i < P.count; i++) { const low=(LF?.[i]||0)/255; if (!low && !BK[i] && (Math.round(T.getX(i)) !== hair || P.getZ(i) > -0.04)) continue;
    let b = 0, w = -1; for (let k = 0; k < 4; k++) { const x = W0.getComponent(i, k); if (x > w) { w = x; b = J0.getComponent(i, k); } } if (!low && !lower.has(b)) continue;
    const y = P.getY(i), wh = _ss(HAIR_FIX.headFrom, HAIR_FIX.headTo, y), wl = (1 - wh) * (1 - _ss(HAIR_FIX.rootFrom, HAIR_FIX.rootTo, y));
    if(low){
      if(low>=.999){J.setXYZW(i,iH,iR,iS,0);W.setXYZW(i,wh,wl,1-wh-wl,0);}
      else{
        mixWeights.clear();
        const add=(b,w)=>{if(w>0)mixWeights.set(b,(mixWeights.get(b)||0)+w);};
        for(let q=0;q<4;q++)add(J0.getComponent(i,q),(1-low)*W0.getComponent(i,q));
        add(iH,low*wh);add(iR,low*wl);add(iS,low*(1-wh-wl));
        const top=[...mixWeights].sort((a,b)=>b[1]-a[1]).slice(0,4), sum=top.reduce((v,p)=>v+p[1],0)||1;
        for(let q=0;q<4;q++){J.setComponent(i,q,top[q]?.[0]||0);W.setComponent(i,q,(top[q]?.[1]||0)/sum);}
      }
      n++;continue;
    }
    const wt = HAIR_FIX.tailThigh * (1 - _ss(HAIR_FIX.tailFrom, HAIR_FIX.tailTo, y)), k = 1 - wt;   // wt > 0 only low on the braid, where the head weight is 0, so the 4th slot is free for the thighs
    if (wt > 0.001) { J.setXYZW(i, iTR, iR, iS, iTL); W.setXYZW(i, wt / 2, wl * k, (1 - wl) * k, wt / 2); } else { J.setXYZW(i, iH, iR, iS, 0); W.setXYZW(i, wh, wl, 1 - wh - wl, 0); } n++; }
  if (!lowFit) {
    const curl = g.userData.frontCurl = frontCurl(g, P, T);
    for (const i of curl || []) {
      J.setXYZW(i, iH, 0, 0, 0); W.setXYZW(i, 1, 0, 0, 0); n++;
    }
  }
  if (n) {
    g.setAttribute('skinIndex', J); g.setAttribute('skinWeight', W);
    if (key) plaitWeights.set(key,{J,W,curl:g.userData.frontCurl,keep:BK});
  }
}
// The braid, front curl and coat fit all use the same original body vertices.
// Weld once in bind space, including seam copies. Use the same rounding as
// the original string keys. Three 17-bit components fit exactly in a Number.
const hairTopology = new WeakMap();
function weldedBody(g, P) {
  const I = g.userData.baseIndex || g.index;
  let graph = hairTopology.get(P);
  if (graph && graph.index === I && graph.pv === P.version && graph.iv === I.version) return graph;
  const key = new Map(), rep = new Int32Array(P.count);
  for (let i = 0; i < P.count; i++) {
    const x = Math.round(P.getX(i)*2e4), y = Math.round(P.getY(i)*2e4), z = Math.round(P.getZ(i)*2e4);
    const k = x >= -65536 && x < 65536 && y >= -65536 && y < 65536 && z >= -65536 && z < 65536
      ? (x*131072 + y)*131072 + z : x+','+y+','+z;
    let first = key.get(k);
    if (first === undefined) key.set(k, first = i);
    rep[i] = first;
  }
  graph = { index:I, pv:P.version, iv:I.version, rep };
  hairTopology.set(P, graph);
  return graph;
}
function hairAdj(g, P, T) {   // position-welded neighbours between hair-tinted vertices
  if (g.userData.hairAdj) return g.userData.hairAdj;
  const {index:I, rep} = weldedBody(g, P), hair = TINTS.indexOf('hair');
  const nb = new Map(), add = (a, b) => { a = rep[a]; b = rep[b]; if (a === b) return; let s1 = nb.get(a); if (!s1) nb.set(a, (s1 = new Set())); s1.add(b); }, H = (v) => Math.round(T.getX(v)) === hair;
  for (let t = 0; t < I.count; t += 3) { const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2); if (!(H(a) && H(b) && H(c))) continue; add(a, b); add(b, a); add(b, c); add(c, b); add(c, a); add(a, c); }
  return (g.userData.hairAdj = { rep, nb });
}
// Compressed adjacency lists avoid keeping a Map of Sets for every vertex.
// Order within each list matches insertion order in the original Sets.
function hairAdjAll(g, P) {
  const graph = weldedBody(g, P);
  if (graph.all) return graph.all;
  const {index:I, rep} = graph, n = P.count;
  const starts = new Uint32Array(n + 1), cursor = new Uint32Array(n);
  for (let i=0; i<I.count; ++i) starts[rep[I.getX(i)]+1] += 2;
  for (let i=0; i<n; ++i) { starts[i+1] += starts[i]; cursor[i] = starts[i]; }
  const neighbors = n <= 65536 ? new Uint16Array(starts[n]) : new Uint32Array(starts[n]);
  for (let t=0; t<I.count; t+=3) {
    const a=rep[I.getX(t)], b=rep[I.getX(t+1)], c=rep[I.getX(t+2)];
    neighbors[cursor[a]++]=b; neighbors[cursor[b]++]=a;
    neighbors[cursor[b]++]=c; neighbors[cursor[c]++]=b;
    neighbors[cursor[c]++]=a; neighbors[cursor[a]++]=c;
  }
  // Compact duplicate triangle edges in place. Reuse the scratch array for
  // the last row in which each neighbor occurred, with zero meaning unseen.
  cursor.fill(0);
  let write=0;
  for (let i=0; i<n; ++i) {
    let j=starts[i];
    starts[i]=write;
    for (; j<starts[i+1]; ++j) {
      const q=neighbors[j];
      if (q===i || cursor[q]===i+1) continue;
      cursor[q]=i+1;
      neighbors[write++]=q;
    }
  }
  starts[n]=write;
  return (graph.all={get: i => neighbors.subarray(starts[i], starts[i+1])});
}
function braidKeep(g, P, T) {   // braid mesh verts (hair-tinted behind her + the skin-tinted inner strands next to them): never hidden, they ride with the braid push
  if (g.userData.braidKeep) return g.userData.braidKeep;
  const n = P.count, hair = TINTS.indexOf('hair'), adj = hairAdjAll(g, P), {rep} = weldedBody(g, P), K = HAIR_FIX, out = new Uint8Array(n);
  const isH = (i) => Math.round(T.getX(i)) === hair, zone = (i) => isH(i) && Math.abs(P.getX(i)) < K.braidX && P.getZ(i) < -0.05 && P.getY(i) < K.maxY, set = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (zone(i)) set[rep[i]] = 1;
  for (let i=0; i<n; ++i) { if (rep[i]!==i || set[i] || isH(i)) continue; const y = P.getY(i); if (y < 0.25 || y > 1.0 || Math.abs(P.getX(i)) > K.ringX || P.getZ(i) > K.ringZ) continue; let c = 0; for (const q of adj.get(i)) if (set[q] === 1 && isH(q)) c++; if (c >= K.keepN) set[i] = 2; }
  for (let i = 0; i < n; i++) out[i] = set[rep[i]] ? 1 : 0;
  const plait = g.attributes._v8Plait;
  if (plait) for (let i = 0; i < n; i++) if (plait.getX(i) > .5) out[i] = 1;
  return (g.userData.braidKeep = out);
}
export function sampleBraidClearance(rings, y, spacing = 0.015) {
  const u = Math.max(0, Math.min(rings.length - 1, y / spacing)), a = Math.floor(u), f = u - a;
  return (rings[a] || 0) * (1-f) + (rings[Math.min(rings.length-1,a+1)] || 0) * f;
}
// The braid has its own clearance envelope. Do not feed undefined braid
// neighbours into the side-lock graph: a single NaN erased the lock's push.
export function v8SideLockStep(current, neighbours, smooth) {
  const output = new Map();
  for (const [id, value] of current) {
    let v = value, count = 1;
    for (const q of neighbours.get(id) || []) {
      if (!current.has(q)) continue;
      if (smooth) { v += current.get(q); count++; }
      else v = Math.max(v, current.get(q));
    }
    output.set(id, v / count);
  }
  return output;
}
// The fitted lock and its painted edge share triangles on the same mesh.
// Keep the original skin edge fixed without stretching hair triangles across it.
const v8FrontLockFit = typeof location === 'undefined' || new URLSearchParams(location.search).get('pirateFrontLock') !== '0';
function limitV8FrontLock(g, P, T, rep, nb, cur, zb) {
  const all = hairAdjAll(g, P), hair = TINTS.indexOf('hair'), skin = new Uint8Array(P.count);
  const outward = i => P.getY(i) >= .70 && P.getY(i) <= 1.02 && P.getZ(i) > .013 && Math.abs(P.getX(i)) > .085;
  const distance = (a,b) => Math.hypot(P.getX(a)-P.getX(b),P.getY(a)-P.getY(b),P.getZ(a)-P.getZ(b));
  for (let i = 0; i < P.count; i++) if (Math.round(T.getX(i)) !== hair) skin[rep[i]] = 1;
  const capByVertex = new Map();
  for (const [i,v] of cur) {
    if (!outward(i) || zb[i] || !v) continue;
    let cap = skin[i] ? 0 : v;
    for (const q of all.get(i) || []) if (skin[q]) cap = Math.min(cap, distance(i,q) * .6);
    capByVertex.set(i,cap);
  }
  for (let it = 0; it < 5; it++) {
    for (const [i,v] of capByVertex) {
      let cap = v;
      for (const q of nb.get(i) || []) {
        if (capByVertex.has(q)) cap = Math.min(cap,capByVertex.get(q)+distance(i,q)*.6);
        else if (!zb[q]) cap = Math.min(cap,(cur.get(q)||0)+distance(i,q)*.6);
      }
      capByVertex.set(i,cap);
    }
  }
  for (const [i,v] of capByVertex) cur.set(i,v);
}

export function hairPush(p, o, g, P, T) {   // -> Float32Array(n * 3) of displacements, or null
  // A native braid uses the shared connected shell. Skip the legacy
  // triangle grid and per-ray fit, which split its painted faces apart.
  if (p.female && (!p.forCrew || p._plaitRefit) && g.attributes._v8Plait && HAIR_FIX.push) {
    return drapePlait(p, g, P);
  }
  const K = HAIR_FIX, gar = ['outfit', 'cape', 'base'].map((s) => fitShape(p.items[s]?.obj?.geometry)).filter(Boolean); if (!K.push || !gar.length || !T) return null;
  const cape = p.v8 && !!p.items.cape?.obj;
  const cs = 0.05, grid = new Map(), key = (x, y, z) => x + ',' + y + ',' + z, tris = [];
  for (const G of gar) { const Q = G.attributes.position, I = G.index, cnt = I ? I.count : Q.count; for (let t = 0; t < cnt; t += 3) { const ia = I ? I.getX(t) : t, ib = I ? I.getX(t + 1) : t + 1, ic = I ? I.getX(t + 2) : t + 2, id = tris.length;
    const ax = Q.getX(ia), ay = Q.getY(ia), az = Q.getZ(ia), bx = Q.getX(ib), by = Q.getY(ib), bz = Q.getZ(ib), cx = Q.getX(ic), cy = Q.getY(ic), cz = Q.getZ(ic); tris.push([ax, ay, az, bx - ax, by - ay, bz - az, cx - ax, cy - ay, cz - az]);
    for (let x = Math.floor(Math.min(ax, bx, cx) / cs); x <= Math.floor(Math.max(ax, bx, cx) / cs); x++) for (let y = Math.floor(Math.min(ay, by, cy) / cs); y <= Math.floor(Math.max(ay, by, cy) / cs); y++) for (let z = Math.floor(Math.min(az, bz, cz) / cs); z <= Math.floor(Math.max(az, bz, cz) / cs); z++) { const k = key(x, y, z); let L = grid.get(k); if (!L) grid.set(k, (L = [])); L.push(id); } } }
  const n = P.count, hair = TINTS.indexOf('hair'), d = new Float32Array(n), zb = new Uint8Array(n), dir = new Float32Array(n * 2), { rep, nb } = hairAdj(g, P, T); let any = 0;
  for (let i = 0; i < n; i++) { if (Math.round(T.getX(i)) !== hair || P.getY(i) > K.maxY) continue; const px = P.getX(i), py = P.getY(i), pz = P.getZ(i), br = Math.abs(px) < K.braidX && pz < -0.05; zb[i] = br ? 1 : 0; const l = Math.hypot(px, pz) || 1, dx = br ? 0 : px / l, dz = br ? -1 : pz / l; dir[i * 2] = dx; dir[i * 2 + 1] = dz;
    // The V8 braid and cape follow different bones, and the cape also lifts 7 cm in
    // water. Reserve room at fitting time for the center plait only; the nape,
    // loose side locks, cape geometry and legacy/Low fitting retain their profiles.
    const capeBraid = cape && br, R = capeBraid ? K.reach + 0.10 : K.reach;
    let best = 0; const seen = new Set();
    for (let s = 0; s <= R + 1e-6; s += cs * 0.5) { const qx = px + dx * s, qz = pz + dz * s, cx = Math.floor(qx / cs), cy = Math.floor(py / cs), cz = Math.floor(qz / cs);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = grid.get(key(cx + a, cy, cz + b)); if (!L) continue; for (const id of L) { if (seen.has(id)) continue; seen.add(id); const q = tris[id];
        const e1x = q[3], e1y = q[4], e1z = q[5], e2x = q[6], e2y = q[7], e2z = q[8];
        const px1 = (0) * e2z - dz * e2y, py1 = dz * e2x - dx * e2z, pz1 = dx * e2y - 0 * e2x, det = e1x * px1 + e1y * py1 + e1z * pz1; if (Math.abs(det) < 1e-12) continue; const iv = 1 / det, tx = px - q[0], ty = py - q[1], tz = pz - q[2];
        const u = (tx * px1 + ty * py1 + tz * pz1) * iv; if (u < 0 || u > 1) continue; const qx1 = ty * e1z - tz * e1y, qy1 = tz * e1x - tx * e1z, qz1 = tx * e1y - ty * e1x, v = (dx * qx1 + 0 * qy1 + dz * qz1) * iv; if (v < 0 || u + v > 1) continue;
        const t = (e2x * qx1 + e2y * qy1 + e2z * qz1) * iv; if (t > 0 && t < R && t > best) best = t; } } }
    if (best > 0) { d[i] = best + K.margin + (capeBraid ? (CAPE_LIFT + 0.015) * (1 - _ss(0.73, 0.99, py)) : 0) + K.hemExtra * (1 - _ss(0.46, 0.64, py)); any = 1; } }   // + a skirt-swing allowance below the waist (the hem rides the thighs in walk / run / swim)
  if (!any) return null;
  // the braid moves as one rigid slice per height (its front and back verts get the same push, so its thickness / shape stay exactly the art)
  const NB = 140, bin = (y) => Math.max(0, Math.min(NB - 1, Math.round(y / 0.015))), bm = new Float32Array(NB);
  for (let i = 0; i < n; i++) if (zb[i] && d[i] > 0) bm[bin(P.getY(i))] = Math.max(bm[bin(P.getY(i))], d[i]);
  let bd = bm; for (let it = 0; it < K.dilate + 1; it++) { const nx = new Float32Array(NB); for (let b = 0; b < NB; b++) nx[b] = Math.max(bd[b], bd[b - 1] || 0, bd[b + 1] || 0); bd = nx; }
  for (let it = 0; it < K.smooth - 2; it++) { const nx = new Float32Array(NB); for (let b = 0; b < NB; b++) nx[b] = ((bd[b - 1] ?? bd[b]) + bd[b] + (bd[b + 1] ?? bd[b])) / 3; bd = nx; }
  { let b0 = -1; for (let b = 0; b < NB; b++) if (bd[b] > 0.004 && b * 0.015 < K.topFrom) { b0 = b; break; } if (b0 > 0) for (let b = b0 - 1; b >= 0; b--) bd[b] = Math.max(bd[b], bd[b0] * Math.max(0, 1 - (b0 - b) * 0.015 / K.tailHold)); }   // the tail below a hem keeps hanging behind it (no sheared disc at the hem)
  for (let b = 0; b < NB; b++) bd[b] *= 1 - _ss(K.topFrom, K.topTo, b * 0.015);   // the push fades out into the head hair (no stretched planks at the nape)
  for (let i = 0; i < n; i++) if (zb[i]) d[i] = 0;
  const ids = [...nb.keys()].filter((i) => !zb[i]); let cur = new Map(ids.map((i) => [i, d[i]]));   // dilate (max) then smooth (mean) over the welded hair graph
  if (p.v8) {
    for (let it = 0; it < K.dilate; it++) cur = v8SideLockStep(cur, nb, false);
    for (let it = 0; it < K.smooth; it++) cur = v8SideLockStep(cur, nb, true);
  } else {
    for (let it = 0; it < K.dilate; it++) { const nx = new Map(); for (const i of ids) { let m = cur.get(i); for (const q of nb.get(i)) m = Math.max(m, cur.get(q)); nx.set(i, m); } for (const [i, v] of nx) cur.set(i, v); }
    for (let it = 0; it < K.smooth; it++) { const nx = new Map(); for (const i of ids) { let sum = cur.get(i), c = 1; for (const q of nb.get(i)) { sum += cur.get(q); c++; } nx.set(i, sum / c); } for (const [i, v] of nx) cur.set(i, v); }
  }
  if (v8FrontLockFit && p.female && p.v8 && p.lod === 'hi') limitV8FrontLock(g, P, T, rep, nb, cur, zb);
  const braidClearance = p.v8 ? (y) => sampleBraidClearance(bd,y) : (y) => bd[bin(y)];
  const out = new Float32Array(n * 3); out.bd = bd; out.bm = bm; out.zb = zb; out.d0 = d;
  // everything that is part of the braid mesh but not hair-tinted (its painted inner strands / shading) rides along: a few rings out from the braid hair verts, behind her
  const keepM = braidKeep(g, P, T);
  for (let i = 0; i < n; i++) { if (zb[i]) { out[i * 3 + 2] = -braidClearance(P.getY(i)); continue; } const w = keepM[i];
    if (w && Math.round(T.getX(i)) !== hair) { out[i * 3 + 2] = -braidClearance(P.getY(i)); continue; }
    const v = cur.get(rep[i]); if (!v || Math.round(T.getX(i)) !== hair) continue; if (dir[i * 2] === 0 && dir[i * 2 + 1] === 0) { const l = Math.hypot(P.getX(i), P.getZ(i)) || 1; dir[i * 2] = P.getX(i) / l; dir[i * 2 + 1] = P.getZ(i) / l; } out[i * 3] = dir[i * 2] * v; out[i * 3 + 2] = dir[i * 2 + 1] * v; }
  // Drive the existing per-height clearance across both sides of the Low
  // strand, continuously between bins. Do not add a new outward offset.
  if (p.female && !p.v8 && p.lod === 'lo' && !p.forCrew) {
    const low=lowPlaitFit(g,P,T);
    if(low)for(let i=0;i<n;i++)if(low[i]){
      const w=low[i]/255,y=P.getY(i);
      out[i*3]*=1-w;
      out[i*3+2]=out[i*3+2]*(1-w)-w*sampleBraidClearance(bd,y);
    }
  }
  return out;
}

// A slice of the woven braid moves together, including the tie and the
// inner shell. Fit to the actual center-back profile so a light shirt
// doesn't push the hair out as far as an officer coat or a flowing cape.
function drapePlait(p, g, P) {
  const strand = g.attributes._v8Plait;
  const step = .015, depth = new Float32Array(72);
  for (const slot of ['outfit', 'cape', 'base', 'pants']) {
    const obj = p.items?.[slot]?.obj;
    if (obj?.visible === false) continue;
    const pos = fitShape(obj?.geometry)?.attributes.position;
    if (!pos) continue;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i), z = pos.getZ(i);
      if (z >= -.065 || Math.abs(pos.getX(i)) > .084 || y < .25 || y > .95) continue;
      const cell = Math.round(y/step);
      const clearance = -z - .104 + HAIR_FIX.margin;
      depth[cell] = Math.max(depth[cell], clearance);
    }
  }
  // Carry the drape past seams and over the hem. Bound the slope before
  // smoothing so a narrow collar cannot turn the whole tail into a spike.
  for (let i = 1; i < depth.length; i++) depth[i] = Math.max(depth[i], depth[i-1] - step*.85);
  for (let i = depth.length - 2; i >= 0; i--) depth[i] = Math.max(depth[i], depth[i+1] - step*.34);
  const path = new Float32Array(depth.length);
  for (let i = 0; i < depth.length; i++) {
    let sum = 0, count = 0;
    for (let j = Math.max(0,i-3); j <= Math.min(depth.length-1,i+3); j++) {
      const k = 4 - Math.abs(i-j);
      sum += depth[j]*k; count += k;
    }
    path[i] = sum/count;
  }
  const out = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const w = strand.getX(i);
    if (w) out[3*i+2] = -w * sampleBraidClearance(path, P.getY(i), step);
  }
  const heavy = ['suit','cloth_coat'].includes(p.items?.outfit?.id);
  for (const i of g.userData.frontCurl || []) {
    const w = (1 - _ss(.806, .938, P.getY(i))) * _ss(.035, .074, P.getZ(i));
    out[3*i] = -.018 * w;
    out[3*i+1] = (heavy ? .017 : .005) * w;
    out[3*i+2] = (heavy ? .080 : .036) * w;
  }
  return out;
}
function flattenHair(p) {   // [v124] hair under the worn hat (v5 only)
  if (p.v7 && !p.female && p.atlasMeshes?.some(o => o.userData.sourceLocked)) return; // [v381] locked source: fit the gear, never squash / tuck / shrink him
  const F = p.v5 ? Object.values(p.items || {}).map((it) => it.flatten).find(Boolean) : null, iH = TINTS.indexOf('hair');
  const PT = p.v5 && p.lod === 'lo' ? Object.values(p.items || {}).find((it) => it.paint && it.obj?.geometry) : null;
  for (const o of p.atlasMeshes || []) {
    const g = ownGeometry(o); g.userData.basePos ||= o.geometry.attributes.position;
    const S = g.userData.shrink;
    if (p.female && p.v7) braidReskin(o, g, !g.attributes._v8Plait && p.lod === 'lo' && !p.v8 && !p.forCrew);   // [clothes v638]
    const U = g.userData.under, D = PT && g.attributes.normal ? paintBack(g.userData.basePos, g.attributes.normal, g.attributes._tint, PT.obj.geometry) : null;
    const HP = p.female && p.v7 ? hairPush(p, o, g, g.userData.basePos, g.attributes._tint) : null;   // [clothes v638]
    if (!F && !S && !U && !D && !HP) { if (g.attributes.position !== g.userData.basePos) g.setAttribute('position', g.userData.basePos); continue; }
    const B = g.userData.basePos, P = B.clone(), T = g.attributes._tint;
    if (U) for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + U[i * 3], P.getY(i) + U[i * 3 + 1], P.getZ(i) + U[i * 3 + 2]);
    if (HP) for (let i = 0; i < P.count; i++) if (HP[i * 3] || HP[i * 3 + 1] || HP[i * 3 + 2]) P.setXYZ(i, P.getX(i) + HP[i * 3], P.getY(i) + HP[i * 3 + 1], P.getZ(i) + HP[i * 3 + 2]);   // [clothes v638] hair out of the garments
    if (D) for (let i = 0; i < P.count; i++) if (D[i]) P.setXYZ(i, P.getX(i) - g.attributes.normal.getX(i) * D[i], P.getY(i) - g.attributes.normal.getY(i) * D[i], P.getZ(i) - g.attributes.normal.getZ(i) * D[i]);
    if (S) { let cz = 0, c = 0; for (let i = 0; i < P.count; i++) if (S[i]) { cz += P.getZ(i); c++; } cz /= c || 1;
      for (let i = 0; i < P.count; i++) if (S[i]) { P.setX(i, P.getX(i) * 0.9); P.setZ(i, cz + (P.getZ(i) - cz) * 0.9); } }   // torso 10 % in under the coat / shirt
    if (!F) { g.setAttribute('position', P); continue; }
    if (F.tuck) { tuckHair(P, T, F, iH); g.setAttribute('position', P); continue; }
    for (let i = 0; i < P.count; i++) { if (!T || Math.round(T.getX(i)) !== iH) continue; const y = P.getY(i); if (y <= F.y) continue;
      const dx = (P.getX(i) - F.cx) / F.ex, dz = (P.getZ(i) - F.cz) / F.ez; if (dx * dx + dz * dz > 1) continue; P.setY(i, F.y + (y - F.y) * F.k); }
    g.setAttribute('position', P);
  }
}
// [Raul pegs 2] glow trims: vertices painted GLOW5 (pegfit.GLOW #39ff9c) stay full bright on desktop (toon light can't darken them; + a soft
// emissive lift). Phone (MeshBasic, unlit) already shows them full bright (the build skips the baked light on them). One shader variant, no extra draw.
export const GLOW5 = [0.0409, 1.0, 0.3325];   // linear #39ff9c
function glowMat(m) {
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#if defined( USE_COLOR )\n  if (distance(vColor.rgb, vec3(0.0409, 1.0, 0.3325)) < 0.06) totalEmissiveRadiance += vColor.rgb * 0.6;\n#endif'); };
  m.customProgramCacheKey = () => 'glow5'; return m;
}
// Existing prosthetic fits are kept intact. Their authored vertex colours
// separate cuff, metal, bone and Ghost inlay without a texture or extra pass.
// Same visible hook choice and skeleton, new desktop cut with the native
// wrist retained. Low V7, crews and special hook variants keep their fits.
function v8MarinerHook(p,id) {
  if (p.v8 !== true || p.forCrew || !/^hook_[lr]$/.test(id) || (p.lod !== 'hi' && p.lod !== 'lo')) return null;
  return `assets/pirates/items/v8_mariner_hook_r1/${id}_${p.female ? 'female' : 'male'}_${p.lod}.glb`;
}
export function prostheticStyle(p, id) {
  if (p.v8 !== true || p.forCrew) return '';
  return /^hook_[lr]$/.test(id) ? 'hook' : /^peg_ghost_[lr]$/.test(id) ? 'ghost'
    : /^peg_[lr]$/.test(id) ? 'oak' : '';
}
export function finishProsthetic(m, kind, low) {
  const prev=m.onBeforeCompile, key=m.customProgramCacheKey();
  m.onBeforeCompile=(s,r)=>{
    prev.call(m,s,r);
    if (!low && kind !== 'hook') {
      s.vertexShader='varying vec3 vProstheticBind;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvProstheticBind=position;');
      s.fragmentShader='varying vec3 vProstheticBind;\n'+s.fragmentShader;
    }
    const tint=kind==='ghost'? `
      float phantom = smoothstep(.32,.76,vColor.g) * (1.0-smoothstep(.12,.25,vColor.r));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.090,.283,.181),phantom);
      float ferrule=(1.0-phantom)*(1.0-smoothstep(.032,.16,dot(vColor.rgb,vec3(.30,.59,.11))));
      diffuseColor.rgb += ferrule*vec3(.025,.027,.027);
      float iron=0.33*ferrule;
    ` : kind==='oak'? `
      float warm = smoothstep(.018,.075,vColor.r-vColor.b);
      float ferrule = (1.0-warm)*smoothstep(.05,.16,vColor.b);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.05,1.13,1.24)+vec3(.021,.011,.004),warm);
      float iron = ferrule*.6;
    `: `
      float chroma=max(vColor.r,max(vColor.g,vColor.b))-min(vColor.r,min(vColor.g,vColor.b));
      float steel=smoothstep(.24,.41,vColor.b)*(1.0-smoothstep(.15,.27,chroma));
      float brass=smoothstep(.31,.43,vColor.r)*(1.0-smoothstep(.28,.49,vColor.b/max(vColor.r,.1)));
      float iron=max(steel,brass);
      diffuseColor.rgb *= mix(vec3(1.02,1.02,1.01),vec3(.91,.94,1.0),steel);
    `;
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      ${tint}
      ${!low&&kind!=='hook'?`
        // Bind-space longitudinal grain; suppress it when smaller than a pixel.
        vec3 q=vProstheticBind;
        float phase=(q.x*.69+q.z*.83)*272.0+sin(q.y*35.0+q.z*91.0)*.92;
        float anti=1.0-smoothstep(.48,2.6,fwidth(phase));
        float streak=sin(phase)*sin(phase*.47+q.y*22.0);
        diffuseColor.rgb*=1.0+streak*anti*${kind==='oak'?'.14':'.095'}*(1.0-iron);
      `:''}
    `);
    if(!low)s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>', `
      #if NUM_DIR_LIGHTS > 0
        vec3 view=normalize(vViewPosition), k=directionalLights[0].direction;
        vec3 halfProsthetic=normalize(k+view+vec3(.00001));
        float c=max(dot(halfProsthetic,normal),0.0);
        float narrow=c*c; narrow*=narrow;narrow*=narrow;
        float keyAmount=clamp(dot(reflectedLight.directDiffuse,vec3(.2126,.7152,.0722))*5.0,0.0,1.0);
        vec3 shine=mix(vec3(.19,.22,.26),vec3(.24,.19,.12),smoothstep(.02,.18,diffuseColor.r-diffuseColor.b));
        outgoingLight += shine*narrow*narrow*max(dot(normal,k),0.0)*keyAmount*iron;
      #endif
      ${kind==='ghost'?'outgoingLight += phantom*vec3(.011,.044,.027);':''}
      #include <opaque_fragment>
    `);
  };
  m.customProgramCacheKey=()=>key+'_v8_prosthetic_'+kind+(low?'_lo':'');
  return m;
}

function itemMaterial(src, low, two = false, lit = false) { const m = itemMaterial0(src, low, lit); if (two) m.side = THREE.DoubleSide; return m; }   // [v124] v5 hats / eyewear / hooks: solid from inside too (tops have their own lining)
// [v139] BANKSY "black bits on the male phone shoulder line": the warped coat folds a few cloth triangles over at the shoulder / collar,
// so their inside (dark lining texels) faced out as black shards. Inside faces of the male tops now draw in the cloth colour, shaded.
function backCloth(m, hex, low) {
  if (hex == null) return m; const c = new THREE.Color(hex).multiplyScalar(low ? 0.7 : 0.85), u = { value: c };
  m.onBeforeCompile = (sh) => { sh.uniforms.uBack = u; sh.fragmentShader = 'uniform vec3 uBack;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  if (!gl_FrontFacing) diffuseColor.rgb = uBack;'); };
  m.customProgramCacheKey = () => 'backCloth'; return m;
}
// [Raul clothes v5] his garments: both faces drawn, the inside in the cloth colour (shaded); two-tone tops (the t-shirt) keep the
// tint (vertex colour) where the texture alpha says so and a fixed cream elsewhere -> crisp stripes in any ship colour, no extra triangles
function clothMat(m, hex, low, cream) {
  const back = { value: new THREE.Color(hex || '#dddddd').multiplyScalar(low ? 0.7 : 0.85) }, cr = { value: new THREE.Color(cream || '#ffffff') }, two = !!cream && !!m.map;
  m.side = THREE.DoubleSide; m.transparent = false;
  m.onBeforeCompile = (sh) => { sh.uniforms.uBack = back; sh.uniforms.uCream = cr;
    sh.fragmentShader = 'uniform vec3 uBack;\nuniform vec3 uCream;\n' + sh.fragmentShader.replace('#include <color_fragment>', (two
      ? '#if defined( USE_COLOR )\n  diffuseColor.rgb *= mix(uCream, vec3(vColor), sampledDiffuseColor.a);\n#endif\n  diffuseColor.a = opacity;'
      : '#include <color_fragment>') + '\n  if (!gl_FrontFacing) diffuseColor.rgb = uBack;'); };
  m.customProgramCacheKey = () => 'cloth5' + (two ? '2' : '1'); return m;
}
// The female striped tee's RGB atlas has unbaked black texels at its
// shoulders. Its alpha is the stripe-dye mask, NOT transparency; repair
// only the missing RGB in the cloth shader and keep the original alpha.
const TEE_ATLAS_OFF = typeof location !== 'undefined' && /[?&]teeAtlas=0(&|$)/.test(location.search);
function repairFemaleStripeBake(m, low) {
  if (TEE_ATLAS_OFF || !m.map) return;
  const apply=m.onBeforeCompile, key=m.customProgramCacheKey.bind(m);
  m.onBeforeCompile=(sh,renderer)=>{
    apply.call(m,sh,renderer);
    const dye='diffuseColor.rgb *= mix(uCream, vec3(vColor), sampledDiffuseColor.a);';
    if(!sh.fragmentShader.includes(dye))return;
    // The RGB bake is neutral grayscale; preserved edges/stripe colors
    // come from the original alpha channel via the unchanged line below.
    const fill='diffuseColor.rgb = mix(vec3(.76), diffuseColor.rgb, teeBaked);\n  ';
    sh.fragmentShader=sh.fragmentShader.replace(dye,fill+dye)
      .replace('#include <map_fragment>', '#include <map_fragment>\n  float teeBaked = smoothstep(.023, .245, max(sampledDiffuseColor.r,max(sampledDiffuseColor.g,sampledDiffuseColor.b)));');
    if(!low && m.normalMap){
      sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',
        'vec3 teeCleanNormal = normal;\n  #include <normal_fragment_maps>\n  normal = normalize(mix(teeCleanNormal, normal, teeBaked));');
    }
  };
  m.customProgramCacheKey=()=>key()+'|female-tee-atlas-v1';
}
// One policy for fitted, procedural and privateer wardrobe paths. Keep
// intentional Ghost inlay full-bright on Low and pet rigs/baked crew in
// their original material path; ordinary world clothing reacts to light.
export const worldWardrobeLit = (p, def) => !!p.worldLitWardrobe&&!p.forCrew&&!def.meshy&&!def.glow&&!def.id.includes('_ghost_');
// The real mapped compact crowns have the same ordinary world Lambert shader
// except for culling: male DoubleSide, female FrontSide. Preserve the female
// crown's front-only fragments while sharing the already-drawn male program.
// Other standard mapped DoubleSide items must keep that same shared key.
// The real Sea Boots use RGBA vertex colors, but both authored Low assets
// have alpha exactly one. Only the ordinary opaque stock path can drop that
// redundant channel and use the existing mapped wardrobe program.
const opaqueBootRGB=new WeakMap();
export function compactMappedHeadProgram(p,def,m,mesh=null){
  if(p.lod!=='lo'||!p._compactV9||!worldWardrobeLit(p,def)||!m?.isMeshLambertMaterial||
     m.name!=='item_lo'||!m.map||m.transparent||m.opacity!==1||m.alphaTest>0||m.alphaHash||
     m.userData.compactMappedHeadProgram||!m.userData.worldWardrobeReadFloor||
     m.customProgramCacheKey()!==THREE.Material.prototype.onBeforeCompile.toString()+'|wardrobe-read2')return false;
  const front=m.side===THREE.FrontSide;
  const seaBoot=front&&def.id==='boots_sea';
  if(m.side!==THREE.DoubleSide&&!(front&&def.id==='crown')&&!seaBoot)return false;
  if(seaBoot){
    const c=mesh?.geometry?.attributes?.color;
    if(!c?.isBufferAttribute||c.itemSize!==4||c.normalized||!(c.array instanceof Float32Array))return false;
    const cached=opaqueBootRGB.get(c);let rgb=cached?.version===c.version?cached.rgb:null;
    if(!rgb){
      // Check every authored value before editing. Preserve any cutout or
      // future tint that encodes meaningful vertex alpha.
      for(let i=3;i<c.array.length;i+=4)if(c.array[i]!==1)return false;
      const values=new Float32Array(c.count*3);
      for(let i=0,j=0;i<c.array.length;i+=4,j+=3){values[j]=c.array[i];values[j+1]=c.array[i+1];values[j+2]=c.array[i+2];}
      rgb=new THREE.BufferAttribute(values,3);opaqueBootRGB.set(c,{rgb,version:c.version});
    }
    mesh.geometry.setAttribute('color',rgb);
  }
  const old=m.onBeforeCompile,key=m.customProgramCacheKey.bind(m),frontOnly={value:front?1:0};
  m.side=THREE.DoubleSide;
  m.onBeforeCompile=(s,r)=>{
    old.call(m,s,r);
    s.uniforms.compactHeadFrontOnly=frontOnly;
    s.fragmentShader='uniform float compactHeadFrontOnly;\n'+s.fragmentShader.replace(
      '#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(compactHeadFrontOnly>.5&&!gl_FrontFacing)discard;');
  };
  m.customProgramCacheKey=()=>key()+'|compact-mapped-side1';
  m.userData.compactMappedHeadProgram=true;
  m.needsUpdate=true;
  return true;
}
function itemMaterial0(src, low, lit) {
  if (low) return new (lit ? THREE.MeshLambertMaterial : THREE.MeshBasicMaterial)({ name: 'item_lo', map: src.map || null, vertexColors: true });
  return new THREE.MeshToonMaterial({ name: 'item_hi', map: src.map || null, normalMap: src.normalMap || null, vertexColors: true, gradientMap: gradient() });
}
function retint(geo, colors) {
  const t = geo.attributes._tint; if (!t || !colors) return; const c = geo.attributes.color.clone(), col = new THREE.Color(); geo.setAttribute('color', c);
  for (let i = 0; i < t.count; i++) { const k = TINTS[Math.round(t.getX(i))]; if (k && colors[k] != null) { col.set(colors[k]); c.setXYZ(i, col.r, col.g, col.b); } }
}
// [Raul gear colours] the HQ helmet + luchador mask are painted maps: the hat colour repaints a cached COPY of the map
// (js/gearRecolor.js recolorPixels), never the shared original. m.userData.texVerts: ship crews bake vertex colours only, so
// js/crewV4.js samples this map per vertex for them (their helmet / mask in the same colour).
const _rcTex = new Map();
const RC_MAX = (() => { try { return matchMedia('(pointer: coarse)').matches ? 512 : 4096; } catch { return 4096; } })(); // [mobile-perf] phones: each colour copy at most 512 px (was the full map, up to 26 copies)
function recolorTex(tex, kind, hex) {
  const img = tex?.image; if (!img?.width || !img.height || typeof document === 'undefined') return tex;
  const key = tex.uuid + kind + hex; if (_rcTex.has(key)) return _rcTex.get(key);
  let out = tex;
  try {
    const k = Math.min(1, RC_MAX / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); const cx = c.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0, c.width, c.height); const d = cx.getImageData(0, 0, c.width, c.height); recolorPixels(d.data, kind, hex, c.width); cx.putImageData(d, 0, 0);
    out = tex.clone(); out.source = new THREE.Source(c); out.needsUpdate = true;
  } catch (e) { console.warn('[gear] recolour', kind, e); }
  _rcTex.set(key, out); return out;
}
// Native fitted pants/shoes/plain capes carry fixed painted colours, not a pants/boots _TINT channel.
// Tint only their fabric/leather family in the shader; retain painted folds, ink, gold, cream and red sash.
function fittedGearRecolor(m, def, hex) {
  const kind = def.pants ? 'pants' : def.boots ? 'boots' : /^(cape_tattered|cape_royal)$/.test(def.id) ? 'cape' : null;
  if (!kind || !hex) return false;
  const mat = m.material, previous = mat.onBeforeCompile, cache = mat.customProgramCacheKey?.bind(mat);
  const U = { gearDye: { value: new THREE.Color(hex) }, gearDyeOn: { value: 1 } };
  const nativeDye = def.nativeCut && def.pants;
  const reference = nativeDye ? ({ classic_pants:.064, canvas_pants:.56, leather_breeches:.096, sailor_trousers:.075 })[def.id]
    : ({ classic_pants:.16, canvas_pants:.32, sailor_trousers:.32, leather_breeches:.12, cape_tattered:.035, cape_royal:.16 })[def.id] || .09;
  const hasTint = !!m.geometry.attributes._tint, hasBootDye = !!m.geometry.attributes._bootdye;
  mat.onBeforeCompile = (shader, renderer) => {
    previous?.call(mat, shader, renderer); Object.assign(shader.uniforms, U);
    shader.vertexShader = 'varying float vGearY; varying float vGearTag; varying float vGearBootDye;\n' + (hasBootDye ? 'attribute float _bootdye;\n' : '') + (hasTint ? 'attribute float _tint;\n' : '') + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGearY = position.y; vGearTag = ' + (hasTint ? '_tint' : '-1.0') + '; vGearBootDye = ' + (hasBootDye ? '_bootdye' : '-1.0') + ';');
    shader.fragmentShader = 'uniform vec3 gearDye; uniform float gearDyeOn; varying float vGearY; varying float vGearTag; varying float vGearBootDye;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      // Classification in sRGB; recolouring in linear light. Default (no dye) never installs this hook.
      vec3 dyeBase = diffuseColor.rgb;
      vec3 dc = mix(12.92 * dyeBase, 1.055 * pow(max(dyeBase, vec3(0.0)), vec3(1.0/2.4)) - .055, step(vec3(.0031308), dyeBase));
      float mx = max(dc.r,max(dc.g,dc.b)), mn = min(dc.r,min(dc.g,dc.b)), delta = mx-mn;
      float sat = delta/max(mx,.00001), hue = 0.0;
      if (delta > .00001) {
        if (mx == dc.r) hue = 60.0 * mod((dc.g-dc.b)/delta+6.0,6.0);
        else if (mx == dc.g) hue = 60.0*((dc.b-dc.r)/delta+2.0);
        else hue = 60.0*((dc.r-dc.g)/delta+4.0);
      }
      float red = float((hue<18.0 || hue>345.0) && sat>.30);
      float gold = float(hue>35.0 && hue<65.0 && sat>.55 && mx>.5);
      float neutralDark = float(sat<.20 && mx>.055 && mx<.75);
      float inkKeep = smoothstep(.018,.06,mx);
      float dyeMask = ${nativeDye ? '(1.0-step(2.5,vGearTag))' : kind==='pants'?(def.dyeY?`(1.0-smoothstep(${def.dyeY[0].toFixed(3)},${def.dyeY[1].toFixed(3)},vGearY))`:'(1.0-smoothstep(.565,.595,vGearY))')+' * (1.0-red) * (1.0-gold) * (1.0-step(2.5,vGearTag)*step(vGearTag,3.5))':kind==='boots'?(hasBootDye?'clamp(vGearBootDye,0.0,1.0)':'float((hue>10.0 && hue<75.0 && sat>.12) || neutralDark>.5) * (1.0-gold)'):'max(red,neutralDark) * (1.0-gold)'} * inkKeep;
      float dyeShade = clamp(dot(dyeBase,vec3(.2126,.7152,.0722))/${reference.toFixed(5)},.035,2.0);
      diffuseColor.rgb = mix(dyeBase,gearDye*dyeShade,clamp(dyeMask*gearDyeOn,0.0,1.0));
    `);
  };
  mat.customProgramCacheKey = () => (cache?.() || '') + '|fitted-gear-dye-v2|' + (nativeDye ? 'cut-' : '') + kind + '|' + def.id + '|' + Number(hasTint) + (def.dyeY ? '|dy' + def.dyeY.join(',') : '');
  if (hasBootDye) { const k0 = mat.customProgramCacheKey; mat.customProgramCacheKey = () => k0() + '|bootmask'; }
  m.userData.gearRecolor = { kind, hex, uniforms: U, reference, hasTint, hasBootDye, ...(def.dyeY ? { dyeY: def.dyeY } : {}) };
  m.userData.texVerts = true; mat.needsUpdate = true; return true;
}

function recolorItem(m, def, colors) {
  if (fittedGearRecolor(m, def, colors?.recolor)) return;
  if (!def.recolor) return; m.userData.texVerts = true; const hex = colors?.recolor; if (!hex || !m.material?.map) return;
  m.material.map = recolorTex(m.material.map, def.recolor, hex); m.material.needsUpdate = true;
}
const _remap = new Map();
function remapped(url, src, names) {  // item skinIndex -> pirate skeleton bone order (cached per GLB)
  if (_remap.has(url)) return _remap.get(url);
  const map = src.skeleton.bones.map((b) => names.indexOf(b.name)), si = src.geometry.attributes.skinIndex, a = new Uint16Array(si.count * 4);
  for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) a[i * 4 + k] = Math.max(0, map[si.getComponent(i, k)]);
  const g = new THREE.BufferGeometry(); for (const k in src.geometry.attributes) g.setAttribute(k, src.geometry.attributes[k]);
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(a, 4)); g.setIndex(src.geometry.index); g.computeBoundingSphere(); _remap.set(url, g); return g;
}
async function build(p, def, opts) {
  const wardrobeMaterial = (src, low, two) => itemMaterial(src, low, two, worldWardrobeLit(p,def));
  // Use the three original hats with the official emblem already baked in.
  // Female and male wearers bind their own geometry, sharing the asset cache.
  const hat=def.slot==='head' && p.v7 && V7M_FITS[def.id];
  if(hat?.bakedSkull && !V7M_SKIP.has(def.id)){
    const body=p.atlasMeshes[0], skel=body.skeleton, names=skel.bones.map(b=>b.name);
    // Low and crew share a compact derivative of the same original male hat:
    // preserve every authored emblem triangle, texture and palette, without
    // multiplying the heavy source topology across a crowded ship.
    const fit=p.lod==='lo'?{...hat,lo:'assets/pirates/items/v9_shared_hats/'+def.id+'_shared_lo.glb'}:hat;
    const spec={...def,v5:{female:fit,male:fit},skull:false,crownFit:false,noFlatten:true,v5dy:0};
    const it=await buildV5(p,spec,opts,p.lod==='lo',body,skel,names);
    // v5Geometry caches rigid indices by URL. A crew skeleton can use a
    // different bone order. Only correct the wearer's independent copy.
    const j=names.findIndex(n=>n.replace(/[^a-z0-9]/gi,'').toLowerCase()==='head');
    const indices=it.obj.geometry.getAttribute('skinIndex');
    if(j>=0 && indices.getX(0)!==j){
      for(let i=0;i<indices.count;i++)indices.setX(i,j);
      indices.needsUpdate=true;
    }
    it.obj.userData.sharedSkullHat=true;
    it.v5hide=[];
    // Tuck the high hair beneath the inner rim, preserving the side locks,
    // face and braid. Unequipping restores the source positions.
    if(p.female)it.flatten={tuck:true,cx:0,cz:.003,rx:.265,rz:.238,
      y0:def.id==='hat_bandana'?1.148:1.161,fall:.042};
    return it;
  }

  if(def.privateer){
    const r=def.privateer, body=p.atlasMeshes[0], names=body.skeleton.bones.map(b=>b.name),low=p.lod==='lo'||!!p.forCrew;
    if(!p.v7)throw Error('Privateers require native rig');
    const art=await import('./privateerMixPreview.js');
    const geo=r.slot==='outfit'?art.tailoredTop(p.female,names,'suit',low,{style:13+r.cut*5,hideHat:true,atelier:ultraOutfitter(p),v9:!!p.v9})
      :art.collectionPiece(p.female,names,'suit',low,opts.colors?.cut||0,r.slot==='hat'?'hat':'trim',r.hat??r.trim,ultraOutfitter(p)||v9BadgeSurface(p,def.id),opts.colors?.hand||'R');
    if(!geo)throw Error('Privateer item fit unavailable');
    const mat=wardrobeMaterial({},low,true); if(!low)finishGear(mat,r.slot+' '+r.id);
    const m=new THREE.SkinnedMesh(geo,mat);m.name='item_'+r.id;m.frustumCulled=false;m.castShadow=!low&&body.castShadow;m.receiveShadow=!low&&body.receiveShadow;m.userData.ownGeo=true;
    geo.userData.baseIndex=geo.index;body.parent.add(m);m.bind(body.skeleton,body.bindMatrix);
    if(r.slot==='outfit'){const it={obj:m,cloth:true,nativeCut:true};tankBand(it,p.female?.852:.800,Number(p.female));return it;}
    return {obj:m,nativeCut:true};
  }
  // [v133] BANKSY "That male jacket is still bad": decimated Low tops tear (thin double-layer cloth); players on Low wear the High top
  // (one per pirate, Low material). Ship crews (crewV4 sets p.forCrew) still bake the light Low file.
  const base = p.female ? 'female' : 'male', low = p.lod === 'lo', url = def.files[base][low && def.slot === 'outfit' && !p.forCrew ? 'hi' : p.lod];
  const body = p.atlasMeshes[0], skel = body.skeleton, names = skel.bones.map((b) => b.name);
  if (p.v7 && !p.forCrew && def.slot === 'cape' &&
      ['spine','thighL','thighR'].every(b => names.some(name => name.replace(/[^a-zA-Z0-9]/g,'') === b))) {
    const m = new THREE.SkinnedMesh(new THREE.BufferGeometry(), wardrobeMaterial({}, low, true));
    m.name = 'item_' + def.id;
    m.frustumCulled = false;
    m.userData.capePalette = opts.colors;
    fitCape(p, def.id, m, body);
    itemLayer(m, m.geometry, def);
    p.addPost?.('items', itemsPost, 2);
    if (!low) finishGear(m.material, 'cape ' + def.id);
    finishCape(m.material, def.id, low);
    m.castShadow = !low && body.castShadow;
    m.receiveShadow = !low && body.receiveShadow;
    body.parent.add(m);
    m.bind(skel, body.bindMatrix);
    return { obj: m };
  }
  if (p.v7 && def.slot === 'eyes' && (def.id === 'eyes_vr' || def.id === 'eyes_eyepatch')) {
    const geo = eyeGeometry(p, def.id, body);
    if (geo) {
      const m = new THREE.SkinnedMesh(geo, wardrobeMaterial({}, low, true));
      m.name = 'item_' + def.id;
      m.frustumCulled = false;
      if (!low) finishGear(m.material, 'eyes ' + def.id);
      body.parent.add(m);
      m.bind(skel, body.bindMatrix);
      return { obj: m };
    }
  }
  if (p.v7 && !p.forCrew && /^peg(?:_gold|_ghost|_kraken)?_[lr]$/.test(def.id)) {
    // The turned socket and stem are cut on the shin. Skip the old GLB
    // entirely on supported rigs, including the lightweight phone rig.
    const mat = wardrobeMaterial({}, low);
    const m = new THREE.SkinnedMesh(new THREE.BufferGeometry(), mat);
    const cuts = fitLimbs(p, def.id, m, body);
    if (cuts) {
      const style = prostheticStyle(p, def.id);
      if (style) finishProsthetic(mat, style, low);
      else if (!low) {
        if (def.glow) glowMat(mat);
        finishGear(mat, def.slot + ' ' + def.id);
      }
      m.name = 'item_' + def.id;
      m.frustumCulled = false;
      m.castShadow = !low && body.castShadow;
      m.receiveShadow = !low && body.receiveShadow;
      body.parent.add(m);
      m.bind(skel, body.bindMatrix);
      return { obj: m, v5hide: cuts };
    }
    m.geometry.dispose();
    mat.dispose();
  }
  // Cut on the player rig before touching the old texture/mesh loaders.
  // Crew baking and older bodies continue to use their authored atlases.
  if (p.v7 && !p.forCrew && (def.slot === 'outfit' || def.pants)) {
    const palette = { ...def.tint, ...opts.colors, atelier:ultraOutfitter(p),v9:!!p.v9 };
    const geo = def.pants ? new THREE.BufferGeometry() : tailoredTop(p.female,names,def.id,low,palette);
    const ready = def.pants ? tailorTrousers(geo, p.female, names, def.id, low) : !!geo;
    if (ready) {
      const mat=wardrobeMaterial({}, low, true);
      const m = new THREE.SkinnedMesh(geo, mat);
      m.name = 'item_' + def.id;
      m.frustumCulled = false;
      m.castShadow = !low && body.castShadow;
      m.receiveShadow = !low && body.receiveShadow;
      m.userData.ownGeo = true;
      geo.userData.baseIndex = geo.index;
      const itemDef = def.pants ? {...def, nativeCut:true} : def;
      recolorItem(m,itemDef,opts.colors);
      if (!low) finishGear(mat,(def.pants ? 'pants' : 'outfit')+' '+def.id);
      body.parent.add(m); m.bind(skel,body.bindMatrix);
      const it = { obj:m, cloth:true, nativeCut:true, hex:palette[def.backTint || 'shirt'] };
      if (def.pants) {
        pantsBand(it,Number(p.female));
        const y = p.female ? .645 : .570;
        geo.computeBoundingBox();
        const hem = geo.boundingBox;
        it.v5hide = p.female ? [{ v7fUnder:[hem.min.y+.019,y-.013],female:1 }]
          : [{ v7mUnder:[hem.min.y+.023,y-.013],male:1 }];
      } else {
        const sleeveless = def.id === 'cloth_tank' || def.id === 'cloth_singlet';
        const topY = sleeveless ? (p.female ? .762 : .691) : (p.female ? .852 : .800);
        tankBand(it,topY,Number(p.female));
        if (sleeveless) {
          it.armhole = topY;
          // The shoulders stay bare. Only skin behind the strap or chest
          // panel can be removed, including when the upper arm swings in.
          it.v5hide[0].v7Under[1] = p.female ? .855 : .803;
        }
        if (def.id === 'cloth_singlet') it.v5hide.push({ v7Under:[p.female ? .337 : .282, p.female ? .692 : .610], female:Number(p.female) });
      }
      return it;
    }
  }
  // [v381] the restored V7 male wears his native-space refit (no second v4->v5 warp); V7M_SKIP items keep the old path for now
  // [v7m paint] BANKSY "Redo the retardio face paint on v7 characters" (male): his own skin-mapped shell (body topology + weights, painted map,
  // alpha-masked to his skin texels: hair / beard / brows / eyes stay his) instead of the refit v5 mask. Male V7 only; female + v5 unchanged.
  // [v7f paint] BANKSY t433u "Do v7 girl face paint too": her own skin-mapped shell (hi / lo each from that body), same Retardio design
  if (p.female && p.v7 && V7F_PAINT[def.id]) return buildV5(p, {...def, v5:{female:V7F_PAINT[def.id]}, crownFit:false, noFlatten:true, v5dy:0}, opts, low, body, skel, names);
  // [v7f gear] BANKSY t436u "Fix all v7 girl clothes and accessories": her own refits (js/v7fFitData.js) + her cut heights for the body hide;
  // her v5 pants keep their mesh but dye up to their top (V7F_PANTS_DYE_Y). Female V7 only.
  if (p.female && p.v7 && V7F_FITS[def.id]) { const F = V7F_FITS[def.id];
    if (F.authoredCapeSkin) def = { ...def, authoredCapeSkin: true };   // [clothes capes] her capes refit from his V7 capes keep his authored cape skin
    const it = await buildV5(p, {...def, v5:{female:{hi:F.hi,lo:F.lo}}, ...(def.pants ? {dyeY:V7F_PANTS_DYE_Y} : {}), crownFit:false, noFlatten:true, v5dy:0}, opts, low, body, skel, names);
    // [clothes v628] her tank: the side of her chest poked out under a raised arm (jump / cannon); torso inside the closed band hides
    if (def.id === 'cloth_tank') tankBand(it, V7F_TANK.top, 1);
    if (def.pants) pantsBand(it, 1);
    if (F.hide) it.v5hide = F.hide; return it; }
  if (p.female && p.v7 && def.pants && p.v5 && def.v5) return buildV5(p, {...def, dyeY: V7F_PANTS_DYE_Y}, opts, low, body, skel, names);
  // V9's sculpted nose rises above the legacy flat paint shell. Use its fitted skin patch, keeping the same authored alpha mask.
  if (!p.female && p.v7 && body.userData.sourceLocked && V7M_PAINT[def.id]) { const u = p.v9 ? 'assets/pirates/items/v7m_paint/facepaint_retardio_male_v9_' + (gfxFlags.nativeTex && !gfxFlags.phoneMode ? 'hi' : 'lo') + '.glb' : V7M_PAINT[def.id];
    return buildV5(p, {...def, v5:{male:{hi:u,lo:u}}, crownFit:false, noFlatten:true, v5dy:0}, opts, low, body, skel, names); }
  if (!p.female && p.v7 && body.userData.sourceLocked && V7M_FITS[def.id] && !V7M_SKIP.has(def.id)) {
    const F=V7M_FITS[def.id];
    // [v7m hats] bakedSkull: the hat carries the REAL PUMPFUN PIRATES skull (brand/skull_transparent.png) as its own geometry; no runtime decal on top
    const it = await buildV5(p, {...def, v5:{male:{hi:F.hi,lo:F.lo}}, crownFit:false, noFlatten:true, v5dy:0, authoredCapeSkin:!!F.authoredCapeSkin, ...(F.bakedSkull ? { skull: false } : {})}, opts, low, body, skel, names);
    if (F.hide) it.v5hide = F.hide; if (F.maskHairCut) it.maskHairCut = F.maskHairCut;
    // [clothes v626] BANKSY "make sure no holes": his skin poked through the waistband / seat in stride + jump. The pants are one closed
    // cloth from hems to waist top, so the body inside that band (not arms / hair) is hidden: from 4 cm above the lowest hem to 2.5 cm under the top
    if (def.pants && !F.hide) { const P = it.obj.geometry.attributes.position; let y0 = 1e9, y1 = -1e9; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; }
      it.v5hide = [{ v7mUnder: [y0 + 0.04, y1 - 0.025], male: 1 }]; }
    if (def.pants && !F.hide) bandFollowsSkin(it.obj, body, PANTS_BAND);
    if (def.pants) pantsBand(it, 0);
    // [clothes v628] BANKSY "tank tops look sloppy / no holes": his shoulder blades / back poked out the tank in swim + cannon (arms up).
    // The tank is closed from its hem to the armholes, so his torso inside that band (not arms: |x| < .24 sits inside the side seams) hides
    if (V7M_BAND[def.id] > 0) tankBand(it, V7M_BAND[def.id], 0);
    return it;
  }
  // [clothes v627] her wrestling singlet is one closed leotard from the leg cuffs to the hips: her thighs / shorts inside that band poked
  // out the front of the legs in stride. Body inside it hidden (4 cm above the cuffs to the hip line), as for the refit pants.
  if (p.female && p.v7 && def.id === 'cloth_singlet' && p.v5 && def.v5) { const it = await buildV5(p, def, opts, low, body, skel, names), P = it.obj.geometry.attributes.position; let y0 = 1e9; for (let i = 0; i < P.count; i++) y0 = Math.min(y0, P.getY(i));
    it.v5hide = [...(it.v5hide || def.v5hide || []), { v7Under: [y0 + 0.04, 0.60], female: 1 }, { v7Under: [y0 + 0.015, V7F_SINGLET_TOP], female: 1, cover: it.obj.geometry }]; return it; }   // [clothes v635] + cover-gated band (seat by the braid ties, up to her chest)
  // [clothes v630] her closed tops: skin really under the cloth (coverage-gated band, as his) hides, so her back / sides / arms in the sleeves stop poking out
  if (p.female && p.v7 && p.v5 && def.v5 && V7F_BAND[def.id] > 0) { const it = await buildV5(p, def, opts, low, body, skel, names); tankBand(it, V7F_BAND[def.id], 1); return it; }
  if (p.v5 && def.v5) return buildV5(p, def, opts, low, body, skel, names);
  const gltf = await loadPirateGLB(url);
  if (def.attach) {  // parrot: own rig + clip, rides a pirate bone (bind space -> bone space via that bone's inverse bind matrix)
    const sc = SkeletonUtils.clone(gltf.scene); sc.traverse((o) => { if (o.isMesh) { const g = o.geometry.clone(); retint(g, opts.colors); o.geometry = g; o.material = wardrobeMaterial(o.material, low); o.frustumCulled = false; } });
    const A = def.attach, bi = names.indexOf(A.bone), off0 = A.offset?.[base] || [0, 0, 0], off = p.warp ? (() => { const f0 = A.feet || [0, 0, 0], q = v5Fwd(p.warp, f0[0] + off0[0], f0[1] + off0[1], f0[2] + off0[2]); return [q[0] - f0[0], q[1] - f0[1], q[2] - f0[2]]; })() : off0, f = A.feet || [0, 0, 0], holder = new THREE.Group(); holder.name = 'item_' + def.id; holder.matrixAutoUpdate = false;
    const M = new THREE.Matrix4(), lean = new THREE.Matrix4().makeTranslation(f[0], f[1], f[2]).multiply(M.makeRotationZ(A.lean?.[base] || 0)).multiply(new THREE.Matrix4().makeTranslation(-f[0], -f[1], -f[2]));
    holder.matrix.copy(skel.boneInverses[bi]).multiply(new THREE.Matrix4().makeTranslation(off[0], off[1], off[2])).multiply(lean).multiply(body.bindMatrix); holder.add(sc); skel.bones[bi].add(holder);
    const mixer = new THREE.AnimationMixer(sc), clip = gltf.animations.find((a) => a.name === def.clip) || gltf.animations[0];
    if (clip) mixer.clipAction(clip).play();
    return { obj: holder, mixer };
  }
  let src = null; gltf.scene.traverse((o) => { if (!src && o.isSkinnedMesh) src = o; });
  let geo = remapped(url, src, names); if (opts.colors || p.warp) { geo = geo.clone(); if (opts.colors) retint(geo, opts.colors); }
  if (p.warp) {   // [v121] v4-authored item -> the v5 body (heights, shorter arms, face plane, hat seat)
    const P0 = geo.attributes.position, P = P0.clone(), q = [0, 0, 0], hat = def.slot === 'head', hid = def.id === 'hat_tricorn' ? 'tricorn' : def.id;
    for (let i = 0; i < P.count; i++) { v5Fwd(p.warp, P.getX(i), P.getY(i), P.getZ(i), hat, q); if (hat) v5Hat(p.warp, hid, q); P.setXYZ(i, q[0], q[1], q[2]); }
    geo.setAttribute('position', P);
    if (underOn(p, def.id)) { taubin(geo, 8, (x, y) => y > 0.64 && Math.abs(x) < 0.3, P0); skirtOffArms(geo, P0, names); }   // [v136] v4-space mask: collar, lapels, shoulders (not buttons / cuffs)
    geo.computeBoundingSphere();
  }
  if (def.skull && !p.warp && geo === remapped(url, src, names)) geo = geo.clone();   // the decal repaints the old skull: own colours
  const UC = underOn(p, def.id) ? UNDER[def.id] : null, m = new THREE.SkinnedMesh(geo, UC ? backCloth(wardrobeMaterial(src.material, low, true), opts.colors?.[UC.tint] || def.tint?.[UC.tint], low) : wardrobeMaterial(src.material, low)); m.name = 'item_' + def.id; m.frustumCulled = false;   // [v136] tops: single cloth layer (lining stripped), both sides
  recolorItem(m, def, opts.colors);
  if (!low && !def.decal && !def.paint && !PET_IDLE[def.id]) finishGear(m.material,(def.pants ? 'pants' : def.slot)+' '+def.id);
  body.parent.add(m); m.bind(skel, body.bindMatrix);
  const under = p.warp && underOn(p, def.id) ? underShell(p, body, UNDER[def.id], opts.colors?.[UNDER[def.id].tint] || def.tint?.[UNDER[def.id].tint], low) : null;   // [v136]
  if (under) { const u = new THREE.SkinnedMesh(under, wardrobeMaterial({}, low)); u.name = 'item_' + def.id + '_under'; u.frustumCulled = false; m.add(u); u.bind(skel, body.bindMatrix); }
  return { obj: m, decal: def.skull ? skullDecal(geo, skel, body, low,{worldLit:worldWardrobeLit(p,def)}) : null };
}
// [v136] BANKSY "That male jacket is still bad": the v5 body (broader male chest / shoulders) poked through the v4 coat warped onto
// it (skin shards on the lapels, collar and shoulders, specks on the back). The coat stays as authored; the BODY under it is pulled in:
// every body vertex the cloth covers is moved to >= CLEAR inside the nearest outward-facing cloth surface (smooth, no hard band steps).
const _sash = new WeakMap();
function sashTails(o, P) {
  if (_sash.has(P)) return _sash.get(P);
  let m = null;
  try { const map = o.material?.map, img = map?.image, U = o.geometry.attributes.uv, T = o.geometry.attributes._tint; if (img && U && T) {
    const S = 256, cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(S, S) : Object.assign(document.createElement('canvas'), { width: S, height: S }), cx = cv.getContext('2d');
    cx.drawImage(img, 0, 0, S, S); const d = cx.getImageData(0, 0, S, S).data, n = P.count; m = new Uint8Array(n); let any = 0;
    for (let i = 0; i < n; i++) { if (Math.round(T.getX(i)) !== -1) continue; const y = P.getY(i); if (y < 0.25 || y > 0.62 || Math.abs(P.getX(i)) < 0.09) continue;
      let u = U.getX(i) % 1, v = U.getY(i) % 1; if (u < 0) u += 1; if (v < 0) v += 1; if (map.flipY) v = 1 - v;
      const k = (Math.min(S - 1, Math.floor(v * S)) * S + Math.min(S - 1, Math.floor(u * S))) * 4, R = d[k], G = d[k + 1], B = d[k + 2];
      if (R > 35 && R > G * 1.45 && R > B * 1.45) { m[i] = 1; any = 1; } }
    if (any) { const I = (o.geometry.userData.baseIndex || o.geometry.index).array;   // grow over the tails' dark fringe (a few rings, same zone)
      for (let ring = 0; ring < +(2); ring++) { const add = []; for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2]; if (m[a] || m[b] || m[c]) add.push(a, b, c); }
        for (const q of add) { const y = P.getY(q); if (y >= 0.22 && y <= 0.6 && Math.abs(P.getX(q)) >= 0.1 && Math.round(T.getX(q)) === -1) m[q] = 1; } } }
    if (!any) m = null; } } catch (e) { m = null; }
  _sash.set(P, m); return m;
}
// [v137] hair verts below the head that sit inside / within 1.5 cm of a worn top are pushed radially out to just over its outer surface
// (angle x height bins of the cloth's outermost radius around the torso axis)
// [v145] the phone bodies' coarse face skin pokes through the 4 mm face paint shell in tan patches: skin under the paint (a paint
// vertex within 1.2 cm; tinted or painted skin) sinks 6 mm along its normal. Eye-hole rims and the hair keep their place. Bind space, cached per body + paint
const _paint = new WeakMap();
function paintBack(B, N, T, paint) {
  let m = _paint.get(paint); if (!m) _paint.set(paint, (m = new WeakMap())); if (m.has(B)) return m.get(B);
  const Q = paint.attributes.position, iS = TINTS.indexOf('skin'), grid = new Map(), c = 0.012, k = (x, y, z) => `${Math.floor(x / c)},${Math.floor(y / c)},${Math.floor(z / c)}`;
  let y0 = Infinity; for (let j = 0; j < Q.count; j++) { const x = Q.getX(j), y = Q.getY(j), z = Q.getZ(j), kk = k(x, y, z); y0 = Math.min(y0, y); (grid.get(kk) || grid.set(kk, []).get(kk)).push(x, y, z); }
  let D = null;
  for (let i = 0; i < B.count; i++) { const t = T ? Math.round(T.getX(i)) : -1; if (t !== iS && t !== -1) continue; const x = B.getX(i), y = B.getY(i), z = B.getZ(i); if (y < y0 - c) continue;
    const gx = Math.floor(x / c), gy = Math.floor(y / c), gz = Math.floor(z / c); let best = c * c;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let e = -1; e <= 1; e++) { const L = grid.get(`${gx + a},${gy + b},${gz + e}`); if (L) for (let j = 0; j < L.length; j += 3) best = Math.min(best, (L[j] - x) ** 2 + (L[j + 1] - y) ** 2 + (L[j + 2] - z) ** 2); }
    if (best < c * c) (D ||= new Float32Array(B.count))[i] = 0.006; }
  m.set(B, D); return D;
}
const _hair = new WeakMap();
function hairOver(B, T, cloth, tuck = false, xmax = 0) {   // xmax: [Raul clothes v5] torso only (sleeves would push the side strands out along the arms)
  const iH = TINTS.indexOf('hair'), C = cloth.attributes.position, n = B.count; if (!C) return null;
  let cx = 0, cz = 0, y0 = Infinity, y1 = -Infinity; for (let i = 0; i < C.count; i++) { cx += C.getX(i); cz += C.getZ(i); const y = C.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; } cx /= C.count; cz /= C.count;
  const AS = 0.07, YS = 0.025, bins = new Map(), key = (a, h) => a * 4096 + h;
  for (let i = 0; i < C.count; i++) { const dx = C.getX(i) - cx, dz = C.getZ(i) - cz; if (xmax && Math.abs(dx) > xmax) continue; const r = Math.hypot(dx, dz), a = Math.round(Math.atan2(dx, dz) / AS), h = Math.round(C.getY(i) / YS), k = key(a, h);
    if (!(bins.get(k) >= r)) bins.set(k, r); }
  const na = Math.round(Math.PI / AS), D = new Float32Array(n * 3); let moved = 0;
  for (let i = 0; i < n; i++) { if (Math.round(T.getX(i)) !== iH) continue; const y = B.getY(i); if (y < y0 || y > y1) continue;
    const dx = B.getX(i) - cx, dz = B.getZ(i) - cz, r = Math.hypot(dx, dz); if (r < 1e-4) continue; const a = Math.round(Math.atan2(dx, dz) / AS), h = Math.round(y / YS);
    let rc = -1; for (let da = -1; da <= 1; da++) for (let dh = -1; dh <= 1; dh++) { let aa = a + da; if (aa > na) aa -= 2 * na; if (aa < -na) aa += 2 * na; const v = bins.get(key(aa, h + dh)); if (v > rc) rc = v; }
    if (rc < 0 || r > rc + 0.015 || r < rc - 0.08) continue;   // clear of it already / deep inside the body (not lying on the cloth)
    if (tuck) { if (r < rc + 0.02 && r > rc - 0.03) { const k = (rc - 0.03 - r) / r; D[i * 3] = dx * k; D[i * 3 + 2] = dz * k; moved++; } continue; }   // [v139] the male: his hair tips stay inside the collar / shoulders
    if (dz > 0 && r > rc - 0.03 && r < rc + 0.004) { const k = (rc - 0.03 - r) / r; D[i * 3] = dx * k; D[i * 3 + 2] = dz * k; moved++; continue; }   // front strands: tucked under the lapels instead
    if (dz > 0 && r < rc) continue;
    const k = (rc + 0.015 - r) / r; D[i * 3] = dx * k; D[i * 3 + 2] = dz * k; moved++; }
  return moved ? D : null;
}
const _under = new WeakMap();
function underCloth(B, BN, cloth, CLEAR, T) {
  const iH = TINTS.indexOf('hair');   // [v137] never the hair / beard (Low's beard got dragged into long shards along the collar)
  const R = 0.11, cs = 0.04, grid = new Map(), key = (x, y, z) => (x * 73856093) ^ (y * 19349663) ^ (z * 83492791);
  const C = cloth.attributes.position, CN = cloth.attributes.normal; if (!CN) return null;
  for (let i = 0; i < C.count; i++) { const k = key(Math.floor(C.getX(i) / cs), Math.floor(C.getY(i) / cs), Math.floor(C.getZ(i) / cs)); let c = grid.get(k); if (!c) grid.set(k, (c = [])); c.push(i); }
  const n = B.count, D = new Float32Array(n * 3); let moved = 0;
  for (let i = 0; i < n; i++) { if (T && Math.round(T.getX(i)) === iH) continue;
    const x = B.getX(i), y = B.getY(i), z = B.getZ(i), bx = BN.getX(i), by = BN.getY(i), bz = BN.getZ(i), gx = Math.floor(x / cs), gy = Math.floor(y / cs), gz = Math.floor(z / cs); let best = -1, bd = R * R;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = -2; c <= 2; c++) { const L = grid.get(key(gx + a, gy + b, gz + c)); if (!L) continue;
      for (const j of L) { if (Math.abs(CN.getX(j) * bx + CN.getY(j) * by + CN.getZ(j) * bz) < 0.3) continue;   // [v136] single-layer cloth: either winding
        const dx = x - C.getX(j), dy = y - C.getY(j), dz = z - C.getZ(j), d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; best = j; } } }
    if (best < 0) continue;
    const nx = bx, ny = by, nz = bz, h = (x - C.getX(best)) * nx + (y - C.getY(best)) * ny + (z - C.getZ(best)) * nz;   // [v136] along the body normal
    const CL = CLEAR;
    if (h > -CL) { const k = Math.min(0.09, h + CL) * Math.min(1, (R - Math.sqrt(bd)) / (R * 0.4)); D[i * 3] = -nx * k; D[i * 3 + 1] = -ny * k; D[i * 3 + 2] = -nz * k; moved++; } }
  return moved ? D : null;
}
// [v136] coat skirt / shirt hem verts carrying arm / hand weights got dragged out by the swinging hands (red shards at the hips while
// walking): below the waist (v4 space) hand the arm share to the vertex's strongest torso / leg bone
function skirtOffArms(geo, P0, names) {
  const arm = names.map((nm) => /arm|hand|elbow|wrist|shoulder|clav|finger|thumb/i.test(nm)), SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight;
  const si = SI.array.slice(), sw = SW.array.slice();
  for (let i = 0; i < SI.count; i++) { const y = P0.getY(i); if (y > 0.62) continue;
    let a = 0, best = -1, bw = 0; for (let k = 0; k < 4; k++) { const j = si[i * 4 + k], w = sw[i * 4 + k]; if (!w) continue; if (arm[j]) a += w; else if (w > bw) { bw = w; best = k; } }
    if (!a || best < 0) continue; const t = Math.min(1, (0.62 - y) / 0.06);
    for (let k = 0; k < 4; k++) if (arm[si[i * 4 + k]]) sw[i * 4 + k] *= 1 - t; sw[i * 4 + best] += a * t; }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
}
// [v136] the v4 -> v5 warp folds thin cloth (lapel revers / collar) into saw-tooth spikes: Taubin smoothing (volume-keeping) on the
// welded cloth irons them out without shrinking the garment
function taubin(geo, iters, mask, P0) {
  const P = geo.attributes.position, n = P.count, I = geo.index ? geo.index.array : null; if (!I) return;
  const wid = new Int32Array(n), wm = new Map(); let nw = 0;
  for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 2e4) + ',' + Math.round(P.getY(i) * 2e4) + ',' + Math.round(P.getZ(i) * 2e4); let w = wm.get(k); if (w === undefined) { w = nw++; wm.set(k, w); } wid[i] = w; }
  const X = new Float32Array(nw * 3), on = new Float32Array(nw); for (let i = 0; i < n; i++) { X.set([P.getX(i), P.getY(i), P.getZ(i)], wid[i] * 3); if (!mask || mask(Math.abs(P0.getX(i)), P0.getY(i))) on[wid[i]] = 1; }
  const nb = Array.from({ length: nw }, () => new Set()); for (let t = 0; t < I.length; t += 3) { const a = wid[I[t]], b = wid[I[t + 1]], c = wid[I[t + 2]]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
  const step = (k) => { const Y = X.slice(); for (let w = 0; w < nw; w++) { const L = nb[w]; if (L.size < 3 || !on[w]) continue; let sx = 0, sy = 0, sz = 0; for (const q of L) { sx += X[q * 3]; sy += X[q * 3 + 1]; sz += X[q * 3 + 2]; }
      const m = L.size; Y[w * 3] += k * (sx / m - X[w * 3]); Y[w * 3 + 1] += k * (sy / m - X[w * 3 + 1]); Y[w * 3 + 2] += k * (sz / m - X[w * 3 + 2]); } X.set(Y); };
  for (let it = 0; it < iters; it++) { step(0.5); step(-0.53); }
  for (let i = 0; i < n; i++) P.setXYZ(i, X[wid[i] * 3], X[wid[i] * 3 + 1], X[wid[i] * 3 + 2]);
  P.needsUpdate = true; geo.computeVertexNormals();
}
// [v136] BANKSY "That male jacket is still bad": the v4 coat / shirt warped onto the v5 bodies leaves slivers where the broader v5
// chest and shoulders show through between its panels. A thin cloth-coloured layer grown from the body's own torso + arm skin sits just
// under the garment (open V at the chest like the garment, sleeves stop inside the cuffs), so any gap shows cloth, never skin.
const UNDER = { suit: { tint: 'coat', vneck: 0.62, vk: 0.22, vkLo: 0.1, collar: 0.075, arms: 0.47, waist: [0.5, 0.62, 0.1, '#1d2a52'] }, shirt: { tint: 'shirt', vneck: 0.6, vkLo: 0.2, arms: 0.2, shade: 0.94 } };
// [v136] the male v4 tops only: the female coat / shirt sit right on the v5 female as authored (BANKSY's quality bar), untouched
const underOn = (p, id) => !!UNDER[id] && !p.female && !(p.v5 && ITEM_BY_ID[id]?.v5cloth);   // [Raul clothes v5] his new tops: cover mask instead
const T0 = (o) => !!(o.geometry.attributes._tint && o.geometry.attributes.normal && o.geometry.attributes.skinIndex);
const _uq = [0, 0, 0];
// [v136] which body verts the cloth-coloured underlayer replaces (cached per body geometry + top): torso / sleeve skin, minus the open V
const _keep = new WeakMap();
function underKeep(p, body, U) {
  const g = body.geometry, P = g.userData.basePos || g.attributes.position, T = g.attributes._tint; let c = _keep.get(P); if (!c) _keep.set(P, (c = new Map()));
  if (c.has(U)) return c.get(U);
  const iS = TINTS.indexOf('skin'), iSh = TINTS.indexOf('shirt'), n = P.count, keep = new Uint8Array(n), zone = new Uint8Array(n), acc = !!U.waist;
  for (let i = 0; i < n; i++) { const t = Math.round(T.getX(i)); if (t !== iS && t !== iSh && t !== -1) continue;
    const q = v5Inv(p.warp, P.getX(i), P.getY(i), P.getZ(i), _uq), qx = Math.abs(q[0]), qy = q[1], qz = q[2];
    if (qy < 0.46 || qy > 0.93 || (t === -1 && qy < 0.64)) continue;   // Low bakes the chest skin into the texture (fixed colour): above the belt only
    if (qx > 0.2 && qy > 0.7) { if (qx < U.arms) keep[i] = 1; continue; }   // sleeves (inside the garment's cuffs)
    if (qz > 0 && qy > U.vneck && qx < 0.03 + (qy - U.vneck) * ((p.lod === 'lo' ? U.vkLo : 0) || U.vk || 0.4)) continue;   // open V at the chest (narrower on Low's coarse body)
    if (qz > 0 && qy > 0.84 && qx < (U.collar || 0.11)) continue;   // collar / neck
    keep[i] = 1; if (acc && qz > 0 && qy > U.waist[0] && qy < U.waist[1] && qx < U.waist[2]) zone[i] = 1; }
  const r = { keep, zone }; c.set(U, r); return r;
}
function underShell(p, body, U, hex, low) {
  const g = body.geometry, P = g.userData.basePos || g.attributes.position, N = g.attributes.normal, T = g.attributes._tint, J = g.attributes.skinIndex, Wt = g.attributes.skinWeight;
  if (!N || !T || !J || !Wt) return null;
  const n = P.count, cloth = new THREE.Color(hex || '#b3201f'), acc = U.waist ? new THREE.Color(U.waist[3]) : null;
  const { keep, zone } = underKeep(p, body, U);
  const bi = g.userData.baseIndex || g.index; if (!bi) return null; const I = bi.array, remap = new Int32Array(n).fill(-1), list = [], out = [];
  for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2]; if (!(keep[a] && keep[b] && keep[c])) continue;
    for (const v of [a, b, c]) { if (remap[v] < 0) { remap[v] = list.length; list.push(v); } out.push(remap[v]); } }
  if (!out.length) return null;
  const m = list.length, pos = new Float32Array(m * 3), nrm = new Float32Array(m * 3), col = new Float32Array(m * 3), uv = new Float32Array(m * 2), si = new Uint16Array(m * 4), sw = new Float32Array(m * 4), c = new THREE.Color();
  list.forEach((v, i) => { const nx = N.getX(v), ny = N.getY(v), nz = N.getZ(v), off = 0.004;
    pos.set([P.getX(v) + nx * off, P.getY(v) + ny * off, P.getZ(v) + nz * off], i * 3); nrm.set([nx, ny, nz], i * 3);
    for (let k = 0; k < 4; k++) { si[i * 4 + k] = J.getComponent(v, k); sw[i * 4 + k] = Wt.getComponent(v, k); }
    c.copy(zone[v] ? acc : cloth).multiplyScalar(U.shade || 0.8); col.set([c.r, c.g, c.b], i * 3); });   // a shade darker: reads as the inside / a fold
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  geo.setIndex(out); geo.computeBoundingSphere(); return geo;
}
// [v123] Raul's pre-fitted v5 piece: skinned (his v5 armature, remapped by bone name) or rigid on 'head'; marker colours (keyed) like js/pirateGear.js
const _v5geo = new Map(), _kc = new THREE.Color();
async function v5Geometry(url, names) {
  if (_v5geo.has(url)) return _v5geo.get(url);
  const gltf = await loadPirateGLB(url); gltf.scene.updateMatrixWorld(true);
  let src = null; gltf.scene.traverse((o) => { if (o.isMesh && !/^ico/i.test(o.name) && (!src || o.geometry.attributes.position.count > src.geometry.attributes.position.count)) src = o; });
  let g;
  if (src.isSkinnedMesh) g = remapped(url, src, names);
  else { g = src.geometry.clone(); g.applyMatrix4(src.matrixWorld); const n = g.attributes.position.count, hi = Math.max(0, names.findIndex((b) => b.replace(/[^A-Za-z0-9]/g, '').toLowerCase() === 'head'));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4).map((_, k) => (k % 4 ? 0 : hi)), 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, k) => (k % 4 ? 0 : 1)), 4)); }
  if (!g.attributes.color) g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  g.computeBoundingSphere(); const r = { geo: g, mat: src.material }; _v5geo.set(url, r); return r;
}
function keyColors(geo, pal, low) {   // magenta 1 / cyan 2 / yellow 3 / blue 4 marker colours -> the palette (as Timothy's merged gear), Low: baked light
  const C = geo.attributes.color, N = geo.attributes.normal, c = C.clone();
  for (let i = 0; i < c.count; i++) { const r = c.getX(i), g = c.getY(i), b = c.getZ(i);
    const k = r > 0.9 && g < 0.1 && b > 0.9 ? 1 : r < 0.1 && g > 0.9 && b > 0.9 ? 2 : r > 0.9 && g > 0.9 && b < 0.1 ? 3 : r < 0.1 && g < 0.1 && b > 0.9 ? 4 : 0;
    if (k) { _kc.set(pal?.[k] || pal?.[1] || '#c8302c'); c.setXYZ(i, _kc.r, _kc.g, _kc.b); }
    if (low && N) { const s = 0.58 + 0.42 * Math.max(0, N.getX(i) * 0.37 + N.getY(i) * 0.84 + N.getZ(i) * 0.4) + 0.08 * Math.max(0, N.getY(i)); c.setXYZ(i, c.getX(i) * s, c.getY(i) * s, c.getZ(i) * s); } }
  geo.setAttribute('color', c);
}
const colors3 = (C) => { const a = new Float32Array(C.count * 3); for (let i = 0; i < C.count; i++) { a[i * 3] = C.getX(i); a[i * 3 + 1] = C.getY(i); a[i * 3 + 2] = C.getZ(i); } return a; };   // (COLOR_0 may be normalized uint16 x4)
// [v145] the phone face paint's baked light is flat per triangle (a blocky grey checker on the white). Snap each corner to its paint colour and
// average the light over the corners that share a spot, so it shades smoothly. Bind space, per pirate copy (the geometry is a clone)
const PAINT = [[0.8, 0.69, 0.53], [0.01, 0.04, 0.41], [0.43, 0, 0], [0, 0, 0.03]];
function paintLo(geo) {
  if (!geo.attributes.color) return; const C = geo.attributes.color.clone(), P = geo.attributes.position; geo.setAttribute('color', C);
  const lit = new Float32Array(C.count), pick = new Uint8Array(C.count), sum = new Map(), key = (i) => `${Math.round(P.getX(i) * 2000)},${Math.round(P.getY(i) * 2000)},${Math.round(P.getZ(i) * 2000)}`;
  for (let i = 0; i < C.count; i++) {
    const c = [C.getX(i), C.getY(i), C.getZ(i)], m = Math.max(...c, 1e-4); let best = 0, bd = 9;
    PAINT.forEach((q, j) => { const qm = Math.max(...q, 1e-4), d = (m < 0.06 ? 1 : 0) !== (j === 3 ? 1 : 0) ? 9 : q.reduce((a, v, k) => a + (v / qm - c[k] / m) ** 2, 0); if (d < bd) { bd = d; best = j; } });
    pick[i] = best; lit[i] = best === 3 ? 1 : Math.min(1, m / Math.max(...PAINT[best])); const k = key(i), e = sum.get(k) || [0, 0]; e[0] += lit[i]; e[1]++; sum.set(k, e);
  }
  for (let i = 0; i < C.count; i++) { const e = sum.get(key(i)), l = 0.25 + 0.75 * (e[0] / e[1]), q = PAINT[pick[i]]; C.setXYZ(i, q[0] * l, q[1] * l, q[2] * l); }
  C.needsUpdate = true;
}

// [Raul shop2 fixes] tiny vertex-shader layers on Raul's rigid items (bind space, before skinning, so they ride the bones as before):
//  - the shoulder PETS idle (BANKSY via Emerly "give the pets an idle animation"): breathing, the head looking about, the tail swishing
//  - the CAPE's swim lift: in the water (swim / tread / climb / hop) the cape floats a few cm off the back, so the crawl's shoulders and
//    the coat under it no longer push through
// Driven by ONE PirateGLB post hook ('items', order 2: after the swim (0) and emote (1) layers; battle.js weapons still land last).
// No bones, no mixer, no allocation per frame: one uniform write per item.
// [Raul items redo 2] the GROUND PETS (cat, black cat, monkey, chimp, gorillas) stand on the floor (bind copy: beside your left foot, rides
// 'root'; on foot js/onfoot/pets.js draws a free copy that follows you). Their motion is the PET layer below: the GLB's uv = the rig
// (u = part: 0 body, 1 head, 2 tail, 3 / 4 front limbs, 5 / 6 back legs; v = along the limb), pivots = js/petRig.js, numbers =
// js/petMotion.js petPose (walk / run gait, sit, groom, hop, knuckle-walk, chest-beat). The old shoulder pets' PET_IDLE is gone.
export const PET_IDLE = Object.fromEntries(Object.keys(PET_RIG).map((id) => [id, { kind: 'PET' }]));
export const CAPE_LIFT = 0.07;   // m off the back at full swim weight
const LAYER_FN = `
vec3 lyRotY(vec3 p, vec3 o, float a) { p -= o; float c = cos(a), s = sin(a); return o + vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
vec3 lyRotX(vec3 p, vec3 o, float a) { p -= o; float c = cos(a), s = sin(a); return o + vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
vec3 lyRotZ(vec3 p, vec3 o, float a) { p -= o; float c = cos(a), s = sin(a); return o + vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }`;
const PET_GLSL = `{ vec3 q = transformed - uLyB; float part = floor(uv.x + 0.5), lv = uv.y, ph = uLyG.x, wk = uLyG.y, rn = uLyG.z, st = uLyG.w, t = uLyT;
    float S = uLyK.x, kind = uLyK.y, ape = step(1.5, kind), mky = step(0.5, kind) * (1.0 - ape), cat = 1.0 - step(0.5, kind), tg = step(0.5, uLyK.z), beat = uLyA.x * ape, groom = uLyA.x * cat * (1.0 - tg), stc = uLyA.x * tg, pnc = uLyA.y * tg;   // tg: the tiger (cat gait + stretch / pounce)
    float th = st * mix(0.55, 0.32, step(0.5, kind)), amp = (wk * 0.5 + rn * 0.35) * (1.0 - st);
    // limbs: diagonal pairs at a walk, a bound at a run (fronts together, backs together); the monkey hops (legs together, arms swing)
    if (part > 2.5) { float li = part - 3.0; vec3 pv = li < 0.5 ? uPv[3] : li < 1.5 ? uPv[4] : li < 2.5 ? uPv[5] : uPv[6];
      float diag = (li < 0.5 || li > 2.5) ? 0.0 : 3.14159, bnd = li < 1.5 ? 0.0 : 2.2, o = mix(diag, bnd + mod(li, 2.0) * 0.3, rn);
      if (mky > 0.5) o = li < 1.5 ? (li < 0.5 ? 0.0 : 3.14159) : 1.57;
      float a = amp * sin(ph + o) * (mky > 0.5 && li > 1.5 ? 0.45 : 1.0) * (uLyK.w > 0.0 ? uLyK.w : 1.0);   // [v367] uLyK.w: per-model stride scale (the knuckle gorilla)
      if (li > 1.5) { q = pv + (q - pv) * vec3(1.0, 1.0 - 0.5 * st * cat * lv, 1.0); }   // sit: the hind legs fold under the haunch
      q = lyRotX(q, pv, a); q.y += max(0.0, cos(ph + o)) * (wk * 0.025 + rn * 0.035) * S * lv;
      if (li < 1.5) {   // front limbs: counter the sit pitch (paws stay down), groom (cat: the left paw up to the mouth), chest-beat (gorillas)
        q = lyRotX(q, pv, th); q.y -= st * 0.06 * S * lv * cat;
        q = lyRotX(q, pv, -0.95 * stc - 0.85 * pnc);   // tiger: front paws reach out in the stretch / the pounce
        float up = li < 0.5 ? groom : 0.0; q = lyRotX(q, pv, -1.5 * up + 0.12 * up * sin(t * 9.0));
        float sl = -1.35 * beat - 0.5 * beat * (li < 0.5 ? sin(t * 13.0) : -sin(t * 13.0)); q = lyRotY(lyRotX(q, pv, sl), pv, (li < 0.5 ? -0.7 : 0.7) * beat);
      } }
    // head: look about, nod; groom = head down to the paw; it counters the sit / beat pitch so the face stays level
    if (part > 0.5 && part < 1.5) { vec3 nk = uPv[0]; q = lyRotX(lyRotY(q, nk, uLyA.z + 0.25 * groom * sin(t * 4.5)), nk, uLyA.w + th * 0.8 + 0.3 * beat - 0.04 * sin(t * 1.3)); }
    // tail: lazy swish, faster at a walk, curls up when sitting
    if (part > 1.5 && part < 2.5) { vec3 tr = uPv[2]; q = lyRotY(q, tr, (0.32 * sin(t * 1.6) + 0.25 * wk * sin(ph)) * lv); q = lyRotX(q, tr, (-0.25 * st - 0.15 * rn) * lv); }
    // body: breathe, bob with the gait, hop, settle into the sit, rear up to beat the chest
    float br = 0.025 * sin(t * 2.4) * (1.0 - step(0.5, part)); q = vec3(q.x * (1.0 + br), q.y * (1.0 + br * 0.6), q.z);
    q.y += (wk * 0.012 + rn * 0.03) * S * abs(sin(ph)) * (1.0 - mky) + mky * (wk * 0.06 + rn * 0.09) * S * abs(sin(ph * 0.5)) + uLyA.y * 0.13 * S;
    vec3 sp = uPv[1]; q = lyRotX(q, sp, -th - 0.42 * beat + 0.3 * stc - 0.2 * pnc); q.y -= st * 0.035 * S * cat; q.z += pnc * 0.16 * S;   // tiger: chest down + rump up to stretch, leans into the pounce
    transformed = q + uLyB; }`;
const LAYER_GLSL = {
  PET: PET_GLSL,
  CAPE: `{ float w = (1.0 - smoothstep(uLyB.y - 0.18, uLyB.y, transformed.y)) * (1.0 - smoothstep(-0.08, -0.015, position.z)) * uLyT; transformed.z -= w; transformed.x *= 1.0 + 0.6 * w; }`,
};
function itemLayer(m, g0, def, B0 = null, Z = null) {   // B0: a free pet copy (its own origin) instead of the bind-space anchor
  const pet = def.slot !== 'cape', kind = pet ? 'PET' : 'CAPE', bb = g0.boundingBox || (g0.computeBoundingBox(), g0.boundingBox), R = pet ? PET_RIG[def.id] : null;
  const B = !pet ? new THREE.Vector3(0, bb.max.y - 0.03, 0) : B0 || new THREE.Vector3(...R.anchor);
  const U = { uLyT: { value: 0 }, uLyB: { value: B } };
  if (pet) Object.assign(U, { uLyG: { value: new THREE.Vector4(0, 0, 0, PET_SIT[R.kind] || 0) }, uLyA: { value: new THREE.Vector4() },
    uLyK: { value: new THREE.Vector4((Z ? Z.h : R.h) / 0.3, PET_KIND_ID[R.kind], R.kind === 'tiger' ? 1 : 0, Z?.amp || 0) }, uPv: { value: ['neck', 'sit', 'tail', 'fl', 'fr', 'bl', 'br'].map((k) => new THREE.Vector3(...((Z ? Z.pv[k] || Z.pv.sit : R[k] || R.sit)))) } });
  const mat = m.material, prev = mat.onBeforeCompile, ck = mat.customProgramCacheKey?.bind(mat);
  mat.onBeforeCompile = (sh, r) => { prev?.call(mat, sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLyT; uniform vec3 uLyB;' + (pet ? ' uniform vec4 uLyG, uLyA, uLyK; uniform vec3 uPv[7];' : '') + (Z ? ' attribute vec2 petPart;' : '') + LAYER_FN).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (Z ? LAYER_GLSL[kind].replace('floor(uv.x + 0.5), lv = uv.y', 'floor(petPart.x + 0.5), lv = petPart.y') : LAYER_GLSL[kind])); };
  mat.customProgramCacheKey = () => (ck ? ck() : '') + '|ly' + kind + (Z ? 'm' : '');
  m.userData.layer = { kind, U, t: Math.random() * 20, st: pet ? newPetState(R.kind, Math.random()) : null };
  return m.userData.layer;
}
// drive one pet layer: speed = how fast it moves (0 = the bound copy: sits by your feet / on deck, does its idle acts)
export function petLayerTick(L, dt, speed = 0) {
  if (!L?.st) return; L.t += Math.min(0.1, dt || 0); L.U.uLyT.value = L.t; petPose(L.st, speed, dt);
  L.U.uLyG.value.fromArray(L.st.G); L.U.uLyA.value.fromArray(L.st.A);
}
function itemsPost(dt) {   // PirateGLB post hook (this = the pirate)
  for (const k of ['shoulder', 'cape']) { const L = this.items?.[k]?.obj?.userData?.layer; if (!L) continue;
    if (L.kind === 'CAPE') { const w = this._sw?.w || 0; L.U.uLyT.value = CAPE_LIFT * w * w * (3 - 2 * w); }
    else if (this.items[k].obj.visible) petLayerTick(L, dt, 0); }
}
// [Raul shop2 fixes] BANKSY via Emerly "fix the cape and coat clipping": the capes were rigid on the spine, so the back leg (walk / run),
// the flutter kick (swim) and the jig kicked through the hem. Below the hips the cape now blends from the spine onto the thighs, like the
// coat tails it hangs over (they move together: no tails poking through either): each side mostly its own thigh, a little of the other
// (no split down the middle). Bind-space weights only, computed once per GLB (same cost to draw, no new bones).
export const CAPE_FOLLOW = { top: 0.06, bottom: 0.3, max: 0.78, own: 0.8, side: 0.07 };
function capeFollowLegs(g0, geo, skel, names) {
  const ix = (n) => names.findIndex((b) => b.replace(/[^A-Za-z0-9]/g, '').toLowerCase() === n), iL = ix('thighl'), iR = ix('thighr'), iS = ix('spine');
  if (iL < 0 || iR < 0 || iS < 0) return;
  let W = g0.userData.capeW;
  if (!W) {
    const BL = new THREE.Matrix4().copy(skel.boneInverses[iL]).invert().elements, hy = BL[13], sx = Math.sign(BL[12]) || 1, P = g0.attributes.position, n = P.count, F = CAPE_FOLLOW;
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < n; i++) { const w = F.max * ss(hy + F.top, hy - F.bottom, P.getY(i)), l = ss(-F.side, F.side, P.getX(i) * sx), wl = w * (l * F.own + (1 - l) * (1 - F.own)), wr = w - wl;
      si.set([iS, iL, iR, 0], i * 4); sw.set([1 - w, wl, wr, 0], i * 4); }
    W = g0.userData.capeW = { si, sw };
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(W.si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W.sw, 4));
}
// [Raul items redo 2] a FREE copy of a ground pet (js/onfoot/pets.js: it follows you on foot): a plain mesh, origin = the floor under it,
// facing +z, its own PET layer (drive it with petLayerTick(mesh.userData.layer, dt, speed)). Shares the GLB's buffers with the bound copy.
const _petGeo = new Map();
// [v360 BANKSY t1917u] the Meshy gorillas: static textured meshes (no PET layer), ground-centred, facing +z, real size
// [v363 BANKSY t1921u-t1925u] Meshy pets walk again: each vertex gets a PET part (head / arm / leg, + how far down the limb) from a per-model
// zone map (bind space of the Meshy mesh: y up, +z front, +x = its left), read by the same PET layer shader as the old pets via a petPart
// attribute. scale = drawn size: the gorilla stands so a pirate's head reaches its chest (BANKSY "pirate would be up to his nipple").
// [v367 BANKSY t1930u/t1946u] KNUCKLE-WALK like the old gorilla: the Meshy body is re-posed once in Blender (tools: /workspace/gorilla_rig/knuckle2.py,
// a 12-bone skeleton + distance-blended weights): torso pitched ~55° forward over the hips, arms straight down onto the knuckles, head up to look
// ahead, knees bent. Each vertex carries its PET part from that rig (_PETPART: head / arm / leg + how far down the limb); the PET shader swings the
// four limbs in diagonal pairs from the posed shoulder / hip pivots below (glTF space: y up, +z front).
export const MESHY_RIG = {
  pet_gorilla: { scale: 1.6, h: 1.23, baked: true, amp: 0.5,
    pv: { neck: [0, 0.83, 0.24], sit: [0, 0.43, -0.28], fl: [0.36, 0.81, 0.21], fr: [-0.36, 0.81, 0.21], bl: [0.15, 0.43, -0.28], br: [-0.15, 0.43, -0.28] } },
};
MESHY_RIG.pet_gorilla_white = { ...MESHY_RIG.pet_gorilla, scale: 1.47 };   // same build + the crown; same body height as the black one
function meshyParts(g, Z) {
  if (g.attributes.petPart) return; if (g.attributes._petpart) { g.setAttribute('petPart', g.attributes._petpart); return; }   // [v367] baked by the knuckle rig
  const P = g.attributes.position, A = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), ax = Math.abs(x); let part = 0, lv = 0;
    if (y > Z.head && ax < Z.headX) { part = 1; lv = 1; }
    else if (y > Z.arm.y0 && y < Z.arm.y1 && ax > Z.arm.x(y)) { part = x > 0 ? 3 : 4; lv = Math.min(1, Math.max(0, (Z.arm.y1 - y) / (Z.arm.y1 - Z.arm.y0))); }
    else if (y < Z.leg.y1 && ax < Z.leg.x) { part = x > 0 ? 5 : 6; lv = Math.min(1, Math.max(0, (Z.leg.y1 - y) / Z.leg.y1)); }
    A[i * 2] = part; A[i * 2 + 1] = lv; }
  g.setAttribute('petPart', new THREE.BufferAttribute(A, 2));
}
const _meshy = new Map();
// Free followers own exactly the material created for their animated primary mesh.
function ownFollowerMaterial(pet, material) {
  pet.userData.disposeFollowerMaterial = () => {
    delete pet.userData.disposeFollowerMaterial;
    material.dispose();
  };
}
async function meshyScene(url, id, follower = false) {
  if (!_meshy.has(url)) _meshy.set(url, loadPirateGLB(url)); const g = await _meshy.get(url), Z = MESHY_RIG[id];
  const o = new THREE.Group(), inner = g.scene.clone(true); o.add(inner); if (Z) inner.scale.setScalar(Z.scale); let mesh = null;
  inner.traverse((m) => { if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; if (Z && !mesh) { mesh = m; meshyParts(m.geometry, Z); m.material = m.material.clone(); } });
  if (Z && mesh) {
    o.userData.layer = itemLayer(mesh, mesh.geometry, ITEM_BY_ID[id], new THREE.Vector3(), Z);
    if (follower) ownFollowerMaterial(o, mesh.material);
  }
  return o;
}
export async function petMesh(id, female, low) {
  const def = ITEM_BY_ID[id], R = PET_RIG[id]; if (!def?.v5 || !R) return null;
  if (def.meshy) { const o = await meshyScene(def.meshy, id, true); o.name = 'pet-' + id; return o; }
  const url = def.v5[female ? 'female' : 'male'][low ? 'lo' : 'hi'];
  let e = _petGeo.get(url);
  if (!e) { const gltf = await loadPirateGLB(url); let src = null; gltf.scene.traverse((o) => { if (o.isMesh && (!src || o.geometry.attributes.position.count > src.geometry.attributes.position.count)) src = o; });
    const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color', 'uv']) if (src.geometry.attributes[k]) g.setAttribute(k, k === 'position' ? src.geometry.attributes[k].clone() : src.geometry.attributes[k]);
    g.setIndex(src.geometry.index); g.translate(-R.anchor[0], -R.anchor[1], -R.anchor[2]); g.computeBoundingSphere(); e = { g, mat: src.material }; _petGeo.set(url, e); }
  const m = new THREE.Mesh(e.g, itemMaterial(e.mat || {}, low)); m.name = 'pet-' + id; m.frustumCulled = true;
  itemLayer(m, e.g, def, new THREE.Vector3()); ownFollowerMaterial(m, m.material); return m;
}
// [clothes v626] pants sash: every pants GLB carries the red hip sash tails as accent-tinted (_tint 3) triangles; drop them from the index
// and the red sash wrap painted round the waist / hips is repainted in the pants' own fabric (luminance kept), and unbaked black
// texel holes (her v7f refits: ~9% black, read as holes on the hips) are filled from their nearest painted neighbours. Per texture, cached.
const _pantsTex = new WeakMap(), _holeTex = new WeakMap();
// A build-local snapshot can serve both the read-only triangle classifier
// and the subsequent texture cleanup. The last caller may edit ImageData.
function pantsPixels(map, snapshot) {
  const im = map?.image;
  if (!im || typeof document === 'undefined') return null;
  const w = im.width, h = im.height;
  const saved = snapshot?.pixels;
  if (saved?.map === map && saved.im === im && saved.w === w && saved.h === h) return saved;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0);
  const pixels = { map, im, w, h, cv, cx, id: cx.getImageData(0, 0, w, h) };
  if (snapshot) snapshot.pixels = pixels;
  return pixels;
}
function cleanPantsTex(map, sash = true, snapshot = null) {
  if (!map?.image || typeof document === 'undefined') return map; const key = sash ? _pantsTex : _holeTex; if (key.has(map)) return key.get(map);
  const { w, h, cv, cx, id } = pantsPixels(map, snapshot), D = id.data, N = w * h;
  if (sash) {
  // Hole-only tops need no fabric reference; these values are sash-only.
  const isRed = (k) => { const r = D[k], g = D[k + 1], b = D[k + 2]; return r > 85 && g < r * 0.5 && b < r * 0.55; };
  const isGold = (k) => { const r = D[k], g = D[k + 1], b = D[k + 2]; return r > 150 && g > 110 && b < g * 0.6; };
  // fabric reference: median of the non-red / non-gold / non-black texels
  const counts = new Uint32Array(256 * 3); let samples = 0;
  for (let i = 0; i < N; i += 7) {
    const k = i * 4; if (isRed(k) || isGold(k) || Math.max(D[k], D[k + 1], D[k + 2]) < 20) continue;
    counts[D[k]]++; counts[256 + D[k + 1]]++; counts[512 + D[k + 2]]++; samples++;
  }
  const med = (offset) => {
    let rank = samples >> 1;
    for (let v = 0; v < 256; v++) { rank -= counts[offset + v]; if (rank < 0) return v || 90; }
    return 90;
  };
  const fr = med(0), fg = med(256), fb = med(512);
  // sash mask = red texels, grown 5 px over the sash's own highlights / dark edges (white or dark-red texels next to it)
  const sm = new Uint8Array(N); for (let i = 0; i < N; i++) if (isRed(i * 4)) sm[i] = 1;
  const sashy = (k) => { const r = D[k], g = D[k + 1], b = D[k + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); return (r > 45 && g < r * 0.7 && b < r * 0.7) || (mx > 160 && mx - mn < 60) || mx < 40; };
  // Eligibility depends on the original, unchanged pixels. Grow the same
  // five Manhattan-distance layers, but later layers only need the previous
  // layer's new pixels, not another scan over the entire texture.
  let frontier = [];
  for (let i = 0; i < N; i++) {
    if (sm[i]) continue;
    const x = i % w;
    if (((x > 0 && sm[i - 1]) || (x < w - 1 && sm[i + 1]) || (i >= w && sm[i - w]) || (i + w < N && sm[i + w])) && sashy(i * 4)) frontier.push(i);
  }
  for (const i of frontier) sm[i] = 1;
  for (let it = 1; it < 5 && frontier.length; it++) {
    const next = [];
    const add = j => { if (!sm[j] && sashy(j * 4)) { sm[j] = 1; next.push(j); } };
    for (const i of frontier) {
      const x = i % w;
      if (x > 0) add(i - 1);
      if (x + 1 < w) add(i + 1);
      if (i >= w) add(i - w);
      if (i + w < N) add(i + w);
    }
    frontier = next;
  }
  for (let i = 0; i < N; i++) { if (!sm[i]) continue; const k = i * 4, l = (0.299 * D[k] + 0.587 * D[k + 1] + 0.114 * D[k + 2]) / 255, s = 0.78 + Math.min(0.3, l * 0.45);
    D[k] = Math.min(255, fr * s); D[k + 1] = Math.min(255, fg * s); D[k + 2] = Math.min(255, fb * s); }
  }
  // black holes: breadth-first fill from painted neighbours
  const hole = new Uint8Array(N); let q = [];
  for (let i = 0; i < N; i++) { const k = i * 4; if (Math.max(D[k], D[k + 1], D[k + 2]) < 12) hole[i] = 1; }
  for (let i = 0; i < N; i++) if (!hole[i]) { const x = i % w, y = (i / w) | 0; if ((x > 0 && hole[i - 1]) || (x < w - 1 && hole[i + 1]) || (y > 0 && hole[i - w]) || (y < h - 1 && hole[i + w])) q.push(i); }
  while (q.length) { const nq = []; for (const i of q) { const x = i % w, y = (i / w) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) { if (j < 0 || !hole[j]) continue; hole[j] = 0; D[j * 4] = D[i * 4]; D[j * 4 + 1] = D[i * 4 + 1]; D[j * 4 + 2] = D[i * 4 + 2]; nq.push(j); } } q = nq; }
  cx.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(cv);
  for (const k of ['flipY', 'colorSpace', 'wrapS', 'wrapT', 'magFilter', 'minFilter', 'anisotropy', 'channel']) if (k in map) t[k] = map[k];
  t.needsUpdate = true; key.set(map, t); return t;
}
// Red sash flaps that sit ON the pants (their texture is sash red and other pants cloth lies within FLAP_D under or over them) go too;
// red that IS the pants surface (nothing behind it) stays and only gets repainted. Bind space, cached per source geometry.
export const FLAP_D = 0.07;
const _flap = new WeakMap();
function texPix(map, snapshot) {
  const px = pantsPixels(map, snapshot);
  return px && { D: px.id.data, w: px.w, h: px.h, flipY: map.flipY };
}
export function sashTris(g0, map, snapshot = null) {
  if (_flap.has(g0)) return _flap.get(g0);
  const T = g0.attributes._tint, I = g0.index, P = g0.attributes.position, UV = g0.attributes.uv, A = TINTS.indexOf('accent'), nt = I.count / 3, drop = new Uint8Array(nt);
  const px = UV && texPix(map, snapshot);
  const pix = (u, v) => { const x = Math.min(px.w - 1, Math.max(0, Math.floor(u * px.w))), y = Math.min(px.h - 1, Math.max(0, Math.floor((px.flipY ? 1 - v : v) * px.h))), k = (y * px.w + x) * 4; return k; };
  const isRed = (k) => { const r = px.D[k], g = px.D[k + 1], b = px.D[k + 2]; return r > 85 && g < r * 0.5 && b < r * 0.55; }, isSashy = (k) => { const r = px.D[k], g = px.D[k + 1], b = px.D[k + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); return (r > 60 && g < r * 0.62 && b < r * 0.62) || (mx > 175 && mx - mn < 45); };
  // per triangle: 2 = sash red (centre + >= 2 corners), 1 = sash-ish (dark red shading / white fringe highlight), 0 = cloth
  const kind = new Uint8Array(nt), tagged = new Uint8Array(nt), C = new Float32Array(nt * 3), Nn = new Float32Array(nt * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  let yTop = -1e9; for (let i = 0; i < P.count; i++) yTop = Math.max(yTop, P.getY(i));
  for (let t = 0; t < nt; t++) { const i0 = I.getX(3 * t), i1 = I.getX(3 * t + 1), i2 = I.getX(3 * t + 2);
    if (T && Math.round(T.getX(i0)) === A && Math.round(T.getX(i1)) === A && Math.round(T.getX(i2)) === A) tagged[t] = 1;
    a.fromBufferAttribute(P, i0); b.fromBufferAttribute(P, i1); c.fromBufferAttribute(P, i2); C[3 * t] = (a.x + b.x + c.x) / 3; C[3 * t + 1] = (a.y + b.y + c.y) / 3; C[3 * t + 2] = (a.z + b.z + c.z) / 3;
    e1.subVectors(b, a); e2.subVectors(c, a); e1.cross(e2).normalize(); Nn[3 * t] = e1.x; Nn[3 * t + 1] = e1.y; Nn[3 * t + 2] = e1.z;
    if (px) { const q0 = pix(UV.getX(i0), UV.getY(i0)), q1 = pix(UV.getX(i1), UV.getY(i1)), q2 = pix(UV.getX(i2), UV.getY(i2)), m = pix((UV.getX(i0) + UV.getX(i1) + UV.getX(i2)) / 3, (UV.getY(i0) + UV.getY(i1) + UV.getY(i2)) / 3);
      const nr = isRed(q0) + isRed(q1) + isRed(q2) + isRed(m), ns = isSashy(q0) + isSashy(q1) + isSashy(q2) + isSashy(m);
      kind[t] = nr >= 3 ? 2 : ns >= 3 && C[3 * t + 1] < yTop - 0.07 && Math.abs(C[3 * t]) > 0.06 ? 1 : 0; } }
  // grid of the plain cloth triangles that will stay: a sash triangle only goes if plain cloth lies within FLAP_D under / over it,
  // so the pants never open up where the sash was painted straight onto the shell
  // Packed integer keys are exact and collision-free in range (including -0).
  // Unusual or nonfinite coordinates retain the original string-key behavior.
  const cs = FLAP_D, grid = new Map(), key = (x, y, z) => x >= -512 && x < 512 && y >= -512 && y < 512 && z >= -512 && z < 512 ? ((x + 512) * 1024 + y + 512) * 1024 + z + 512 : x + ',' + y + ',' + z;
  for (let t = 0; t < nt; t++) { if (kind[t] || tagged[t]) continue; const k = key(Math.floor(C[3 * t] / cs), Math.floor(C[3 * t + 1] / cs), Math.floor(C[3 * t + 2] / cs)); let L = grid.get(k); if (!L) grid.set(k, L = []); L.push(t); }
  const o = new THREE.Vector3(), d = new THREE.Vector3(), ray = new THREE.Ray(), hit = new THREE.Vector3();
  const v = new THREE.Vector3();
  const covered = (t) => {
    const i = t * 3, x = C[i], y = C[i + 1], z = C[i + 2];
    // A single centre hit cannot prove that the triangle edge is backed.
    // Check the centre plus samples halfway toward each corner. Tagged cloth
    // without a second sheet is retained, even without a readable texture.
    for (let sample = -1; sample < 3; sample++) {
      o.set(x, y, z);
      if (sample >= 0) o.lerp(v.fromBufferAttribute(P, I.getX(i + sample)), 0.50);
      const gx = Math.floor(o.x / cs), gy = Math.floor(o.y / cs), gz = Math.floor(o.z / cs);
      let found = false;
      // A hit closer than FLAP_D must lie in this swept cube. Its small
      // margin conservatively retains boundary triangles before exact ray tests.
      const extent = FLAP_D + 1e-6;
      const xmin = o.x - extent, xmax = o.x + extent, ymin = o.y - extent, ymax = o.y + extent, zmin = o.z - extent, zmax = o.z + extent;
      hitSample: for (const sg of [-1, 1]) { d.set(Nn[i] * sg, Nn[i + 1] * sg, Nn[i + 2] * sg); ray.set(o, d);
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const L = grid.get(key(gx + dx, gy + dy, gz + dz)); if (!L) continue;
          for (const u of L) { a.fromBufferAttribute(P, I.getX(3 * u)); b.fromBufferAttribute(P, I.getX(3 * u + 1)); c.fromBufferAttribute(P, I.getX(3 * u + 2));
            if ((a.x < xmin && b.x < xmin && c.x < xmin) || (a.x > xmax && b.x > xmax && c.x > xmax)
              || (a.y < ymin && b.y < ymin && c.y < ymin) || (a.y > ymax && b.y > ymax && c.y > ymax)
              || (a.z < zmin && b.z < zmin && c.z < zmin) || (a.z > zmax && b.z > zmax && c.z > zmax)) continue;
            if (ray.intersectTriangle(a, b, c, false, hit)) { const h = hit.distanceTo(o); if (h > 0.002 && h < FLAP_D) { found = true; break hitSample; } } } } }
      if (!found) return false;
    }
    return true;
  };
  const cov = new Int8Array(nt).fill(-1), isCov = (t) => (cov[t] < 0 ? (cov[t] = covered(t) ? 1 : 0) : cov[t]) === 1;
  for (let t = 0; t < nt; t++) if ((tagged[t] || kind[t] === 2) && C[3 * t + 1] < yTop - 0.07 && isCov(t)) drop[t] = 1;
  // sash-ish neighbours (shading / fringe) of the dropped sash, a few rings, same coverage rule
  const wkey = (i) => {
    const x = Math.round(P.getX(i) * 4000), y = Math.round(P.getY(i) * 4000), z = Math.round(P.getZ(i) * 4000);
    return x >= -32768 && x < 32768 && y >= -32768 && y < 32768 && z >= -32768 && z < 32768 ? ((x + 32768) * 65536 + y + 32768) * 65536 + z + 32768 : x + ',' + y + ',' + z;
  }, wm = new Map(), w = new Int32Array(P.count);
  for (let i = 0; i < P.count; i++) { const k = wkey(i); let v = wm.get(k); if (v === undefined) wm.set(k, v = wm.size); w[i] = v; }
  const touch = new Uint8Array(wm.size), mark = (t) => { for (let k = 0; k < 3; k++) touch[w[I.getX(3 * t + k)]] = 1; }; for (let t = 0; t < nt; t++) if (drop[t]) mark(t);
  for (let ring = 0; ring < 8; ring++) { const add = []; for (let t = 0; t < nt; t++) { if (drop[t] || !kind[t]) continue; let tt = false; for (let k = 0; k < 3; k++) if (touch[w[I.getX(3 * t + k)]]) tt = true; if (tt && isCov(t)) add.push(t); }
    if (!add.length) break; for (const t of add) { drop[t] = 1; mark(t); } }
  _flap.set(g0, drop); return drop;
}
function dropPantsSash(geo, g0, map, snapshot) {
  const I = geo.index; if (!I || !g0.index) return; const drop = sashTris(g0, map, snapshot), o = [];
  for (let t = 0; t < I.count / 3; t++) if (!drop[t]) o.push(I.getX(3 * t), I.getX(3 * t + 1), I.getX(3 * t + 2));
  if (o.length !== I.count) geo.setIndex(new THREE.BufferAttribute(geo.attributes.position.count > 65535 ? new Uint32Array(o) : new Uint16Array(o), 1));
}
export const V7M_HOOK_SHIFT = 0.03;
// Physical cuff entrances in native V7 bind space, with the cut tucked
// inside the cuff rim. Older bodies still use their authored hide rules.
const NATIVE_HOOK_CUT = Object.freeze({
  L:{male:.202,female:.160},R:{male:.200,female:.165},
});
function nativeHookHide(p,id) {
  if(!p.v7||!/^hook_[lr]$/.test(id))return null;
  const side=id.endsWith('_l')?'L':'R',fit=NATIVE_HOOK_CUT[side];
  return [{arm:side,s:p.female?fit.female:fit.male}];
}
function nativeHookSurface(geo,id,low,p){
  const side=id.endsWith('_l')?1:-1;
  const oldP=geo.attributes.position,C=geo.attributes.color,N=geo.attributes.normal,I=geo.index;
  if(!oldP||!C||!I||!N)return;
  const P=oldP.clone(),col=C.clone(),ink=new Uint8Array(P.count);
  let inner=Infinity,outer=-Infinity,cy=0,cz=0,n=0;
  for(let i=0;i<P.count;i++){const x=side*P.getX(i);inner=Math.min(inner,x);outer=Math.max(outer,x);}
  const span=outer-inner;
  if(!Number.isFinite(span)||span<.055)return;
  for(let i=0;i<P.count;i++){
    const x=side*P.getX(i);
    if(x<inner+span*.19){cy+=P.getY(i);cz+=P.getZ(i);n++;}
  }
  cy/=Math.max(1,n);cz/=Math.max(1,n);
  // Bridge the ring to the arm before trimming its hand index. The native
  // body has long triangles at the wrist and cannot be split at the cuff.
  const reach=p.female?.038:.048,wrist=inner-reach+.013;
  const fore=p.atlasMeshes?.[0]?.geometry?.attributes?.position;
  let ay=0,az=0,an=0;
  if(fore)for(let i=0;i<fore.count;i++){
    if(Math.abs(side*fore.getX(i)-wrist)>.015||Math.abs(fore.getY(i)-cy)>.12||Math.abs(fore.getZ(i)-cz)>.10)continue;
    ay+=fore.getY(i);az+=fore.getZ(i);an++;
  }
  const clampOffset=(q)=>Math.max(-.038,Math.min(.038,q));
  const dy=an?clampOffset(ay/an-cy):.016,dz=an?clampOffset(az/an-cz):0;
  for(let i=0;i<P.count;i++){
    const r=C.getX(i),g=C.getY(i),b=C.getZ(i),hi=Math.max(r,g,b),lo=Math.min(r,g,b);
    const x=side*P.getX(i),u=(x-inner)/span;
    const edge=THREE.MathUtils.smoothstep(u,.57,.99);
    // Slightly longer outer sweep. The cuff and its attachment stay put.
    const socket=1-THREE.MathUtils.smoothstep(u,0,.42);
    const flare=1+socket*.13;
    P.setXYZ(i,side*(x+.008*edge*edge-reach*socket),cy+(P.getY(i)-cy)*flare+dy*socket,cz+(P.getZ(i)-cz)*flare+dz*socket);
    if(hi<.004){if(u>.56)ink[i]=1;continue;}
    if(hi>.22&&hi-lo<.13){
      // Neutral steel stays in the existing gold-hook recolor range.
      const fac=THREE.MathUtils.clamp(.62+.52*hi+.14*Math.max(0,N.getY(i)),.70,1.18);
      col.setXYZ(i,.345*fac,.37*fac,.404*fac);
    } else if(r>b+.039){
      const angle=Math.atan2(P.getZ(i)-cz,P.getY(i)-cy);
      const fibre=(1+.075*Math.sin(angle*16+u*15))*(.69+.23*Math.min(1,r/.21));
      // Burnished cordovan sleeve with thin rolled seams. Keep the warm
      // leather separate from the steel so the gold hook recolor never dyes it.
      const seam=THREE.MathUtils.smoothstep(u,.12,.16)*(1-THREE.MathUtils.smoothstep(u,.18,.203));
      col.setXYZ(i,(.110+.037*seam)*fibre,(.056+.024*seam)*fibre,(.029+.010*seam)*fibre);
    }
  }
  geo.setAttribute('position',P.clone());
  geo.setAttribute('color',col);
  if(low){
    // Drop the thick outline on the blade; keep the cuff’s dark edging and
    // all of the underlying metal/leather surfaces and their native weights.
    const src=I.array, visible=[];
    for(let j=0;j<src.length;j+=3){const a=src[j],b=src[j+1],c=src[j+2];if(!ink[a]||!ink[b]||!ink[c])visible.push(a,b,c);}
    if(visible.length>src.length*.32&&visible.length<src.length)geo.setIndex(new THREE.BufferAttribute(new src.constructor(visible),1));
  }
  geo.computeBoundingSphere();
}
export const V7F_SINGLET_TOP = 0.92;   // [clothes v635] cover-gated now, so the whole leotard (was .60, hips only)
export const V7M_BAND = { cloth_tank: 0.80, shirt: 0.80, suit: 0.80, cloth_coat: 0.80, cloth_singlet: 0.80, cloth_tshirt: 0.80 };   // [clothes v628/v629] his closed-top band tops (under the armholes / collar)
export const V7F_TANK = { top: 0.78 };
export const V7F_BAND = { shirt: 0.92, suit: 0.92, cloth_coat: 0.92, cloth_tshirt: 0.92 };   // [clothes v630] her closed-top band tops   // [clothes v628] her tank band top (under the armholes)
// [clothes v628] the tank is closed cloth from 3 cm above its hem to the armholes: the torso inside that band hides (v7Under keeps |x| < .24, no arms / hair)
function tankBand(it, top, female) { const shape=fitShape(it.obj.geometry), P = shape.attributes.position; let y0 = 1e9; for (let i = 0; i < P.count; i++) y0 = Math.min(y0, P.getY(i));
  it.v5hide = [...(it.v5hide || []), { v7Under: [y0 + BAND_COVER.hem, top], cover: shape, ...(female ? { female: 1 } : {}) }]; }
// [clothes v636] pants: skin really under the cloth hides from 1 cm above the hems to 1 cm under the waist top (back of the knee / hem pokes)
function pantsBand(it, female) { const P = it.obj.geometry.attributes.position; let y0 = 1e9, y1 = -1e9; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; }
  it.extraHide = [{ v7Under: [y0 + 0.01, y1 - 0.01], cover: it.obj.geometry, ...(female ? { female: 1 } : {}) }]; }   // [clothes v628] his tank band top (under the armholes)
// [clothes v627] BANKSY "the jacket looks sloppy" / "make sure no holes": her long coat skirts rode the hips while her thighs swung, so the
// seat + thighs poked out the back of the coat in stride / jump. Below the hip joint the skirt blends toward the thigh bones (own side
// mostly, like the cape hem), keeping the authored weights above it. Bind space, per source geometry.
export const SKIRT_FOLLOW = { top: 0.05, bottom: 0.18, max: 0.95, own: 0.92, side: 0.05 };
const _skirtW = new WeakMap();
// clearance push: garment verts below yMax that sit inside / within CLEAR of the body (along the garment normal) move out to CLEAR;
// only the trunk + legs (|x| < 0.24 bind), never arms / hands. Bind space; per-pirate copy of the positions.
export const CLEAR = { gap: 0.03, yMax: 0.66, reach: 0.07 };
// This native cut had the sleeve's rear elbow mostly on the upper arm while
// the same point on the body followed the forearm. Give the fabric its own
// smooth elbow bend and a shallow rear gusset, keeping cuffs and epaulettes.
function shapeV8CaptainSleeve(geo, names) {
  const P0 = geo.attributes.position, J0 = geo.attributes.skinIndex, W0 = geo.attributes.skinWeight;
  if (!P0 || !J0 || !W0) return;
  const arm = (a, s) => names.findIndex(n => n.replace(/[^A-Za-z0-9]/g, '').toLowerCase() === a + s);
  const l = [arm('upperarm','l'), arm('forearm','l')], r = [arm('upperarm','r'), arm('forearm','r')];
  if ([...l,...r].some(i => i < 0)) return;
  const P=P0.clone(),J=J0.clone(),W=W0.clone(),weights=new Map();
  for (let i=0;i<P.count;i++) {
    const x=P.getX(i),y=P.getY(i),z=P.getZ(i),ax=Math.abs(x), [u,f]=x>=0?l:r;
    let upper=0,lower=0;
    for(let k=0;k<4;k++){
      const j=J0.getComponent(i,k),w=W0.getComponent(i,k);
      if(j===u)upper+=w; else if(j===f)lower+=w;
    }
    const armMix=upper+lower;
    const band=_ss(.165,.219,ax)*(1-_ss(.341,.396,ax))*_ss(.745,.784,y)*(1-_ss(.865,.902,y))*_ss(.28,.72,armMix);
    if(band>0){
      const limbMix=1-(1-band)*(1-band);
      const target=_ss(.206,.313,ax), adjustment=(target*armMix-lower)*limbMix;
      if(adjustment>.00001){
        weights.clear();
        for(let k=0;k<4;k++) { const j = J0.getComponent(i,k),w=W0.getComponent(i,k); if(w>0) weights.set(j,(weights.get(j)||0)+w); }
        weights.set(u, Math.max(0,upper-adjustment)); weights.set(f,lower+adjustment);
        const four=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4), total=four.reduce((a,b)=>a+b[1],0)||1;
        for(let k=0;k<4;k++){J.setComponent(i,k,four[k]?.[0]||0);W.setComponent(i,k,(four[k]?.[1]||0)/total);}
      }
      const back=1-_ss(-.04,.018,z);
      P.setXYZ(i,x,y+.014*band*back,z-.029*band*back);
    }
    // Tailor the waist, but don't shrink the skirt or collapse its opening.
    const waist=_ss(.535,.617,y)*(1-_ss(.676,.735,y))*(1-_ss(.185,.247,ax));
    const front=_ss(.12,.22,z)*_ss(.026,.08,ax);
    if(waist>0) P.setXYZ(i,P.getX(i)*(1-.055*waist),P.getY(i),P.getZ(i)-.033*waist*front);
  }
  geo.setAttribute('position',P);geo.setAttribute('skinIndex',J);geo.setAttribute('skinWeight',W);
  geo.computeBoundingSphere();
}
// Recut the existing officer coat in its authored bind space. UV paint,
// weights, trim topology and dye indices all remain on their original seams.
// One mesh/draw; Low, crew and V7 keep their original native assets.
const officerTailorCache = new WeakMap();
function tailorOfficerCoat(geo, source, female, names) {
  const B = geo.attributes.position, N = geo.attributes.normal, J = geo.attributes.skinIndex, W = geo.attributes.skinWeight;
  if (B?.count !== (female ? 15324 : 23339) || !N || !J || !W || !geo.attributes._hem) return false;
  const P = B.clone(), Normal = N.clone(), cached = officerTailorCache.get(source);
  if (cached) {
    geo.setAttribute('position', cached.position);
    geo.setAttribute('normal', cached.normal);
    geo.setAttribute('_officerPanel',cached.panel);
    geo.computeBoundingSphere();
    return true;
  }
  const arms = new Set(names.map((name,i)=>/^(upperarm|forearm)/i.test(name)?i:-1).filter(i=>i>=0));
  const dye = geo.attributes._tint, panel = new Uint8Array(B.count * 4);
  const q = [0,0,0], axp = [0,0,0], ayp = [0,0,0], azp = [0,0,0], region = [0,0,0];
  const S = female;
  const shape = (x,y,z, arm, innerVest, out, details) => {
    const ax = Math.abs(x), sign = Math.sign(x);
    let dx=0,dy=0,dz=0;
    // Cut the lower apron into closer, separate pointed tails with a rear
    // riding vent and a swept-open front. Leave the seat the room it needs.
    const skirt = (1-_ss(S ? .51 : .49, S ? .617 : .599, y))*(1-_ss(.272,.36,ax));
    const rear = 1-_ss(-.072,.04,z), tip = 1-_ss(S ? .317 : .346,S ? .441 : .48,y);
    const notch=(1-_ss(.030,.102,ax))*rear;
    const blade=_ss(.065,.125,ax)*(1-_ss(.192,.247,ax))*rear;
    const side=_ss(.115,.224,ax);
    dy+=skirt*tip*(.104*notch-(S ? .045 : .061)*blade+.020*side*(1-rear));
    dx+=(-.093*skirt*side + .105*skirt*tip*notch)*x;
    if(z<0) dz-=z*.10*skirt*(1-tip*.58);  // draw in the bag without flattening the vent
    else dz-=z*(S ? .057 : .105)*skirt*_ss(.047,.132,z); // shorter sweeping front tails, distinct from the vest
    if (S) {
      // Refit the high dorsal cloth below the braid, not the riding panels.
      // Tuck only spare material behind the seat envelope.
      const dorsal = _ss(.558,.629,y)*(1-_ss(.733,.824,y))
        *(1-_ss(.124,.251,ax))*(1-_ss(.12,.42,arm));
      const spare = _ss(.162,.225,-z);
      dz += .067*dorsal*spare;
    }
    const waist=_ss(S ? .51 : .48,S ? .604 : .552,y)*(1-_ss(S ? .647 : .597,S ? .732 : .673,y))*(1-_ss(.158,.260,ax));
    const frontWaist=_ss(.055,.11,z);
    dx-=x*(S ? .110 : .140)*waist*(1-.70*frontWaist);
    dz-=(S ? .009 : .016)*waist*_ss(.135,.206,z)*_ss(.041,.094,ax);
    // Open the jacket over its existing dyed waistcoat. Apply one continuous
    // displacement across shell, trim and vest so their edges stay seated.
    const openY=_ss(S ? .595 : .57,S ? .658 : .626,y)*(1-_ss(S ? .848 : .775,S ? .907 : .849,y));
    const openZ=_ss(S ? .098 : .076,S ? .157 : .117,z);
    const opening=_ss(.000,.037,ax)*(1-_ss(S ? .076 : .068,S ? .171 : .146,ax))*openY*openZ;
    dx+=sign*(S ? .032 : .034)*opening;
    const upperChest=_ss(S ? .681 : .657,S ? .747 : .717,y)*(1-_ss(S ? .788 : .747,S ? .852 : .806,y))*_ss(S ? .061 : .055,S ? .108 : .090,ax)*(1-_ss(S ? .142 : .124,S ? .208 : .176,ax))*openZ;
    dz-=S ? .032*upperChest*_ss(.108,.150,ax) + .026*innerVest*_ss(.046,.080,ax)*openY : .026*upperChest;


    // A narrow fitted forearm grows into a short turned cuff. The female
    // rear elbow gusset is kept; take bulk primarily off the front/upper side.
    const sleeve=_ss(.32,.82,arm)*_ss(S ? .167 : .223,S ? .233 : .285,ax);
    const centreY=(S ? .834 : .766)-(S ? .185 : .18)*Math.max(0,ax-(S ? .14 : .20));
    const centreZ=S ? .005 : .009;
    const cuffOuter=_ss(S ? .342 : .365,S ? .389 : .398,ax);
    const taper=sleeve*(1-.69*cuffOuter);
    const upper=_ss(-.026,.040,y-centreY);
    const front=_ss(-.049,.020,z);
    dx-=sign*sleeve*.012*(1-cuffOuter);
    dy-=(y-centreY)*taper*((S ? .185 : .31)*upper+.026*(1-upper));
    dz-=(z-centreZ)*taper*((S ? .145 : .275)*front+.009*(1-front));
    const cuff=sleeve*_ss(S ? .333 : .351,S ? .376 : .386,ax)*(1-_ss(S ? .417 : .417,S ? .463 : .446,ax));
    dy-=(y-centreY)*cuff*.054;
    dz-=(z-centreZ)*cuff*.040;

    // Peaked fronts fold over the chest instead of reading as painted lines.
    // Both peak angle and return into the waistcoat are modeled in 3D.
    const u=_ss(S ? .675 : .628,S ? .852 : .799,y);
    const stripCenter=(S ? .087 : .066)+u*(S ? .029 : .048);
    const lapY=_ss(S ? .654 : .608,S ? .688 : .651,y)*(1-_ss(S ? .865 : .821,S ? .912 : .869,y));
    const lapWidth=.052+.029*u;
    const frontWeight=_ss(S ? .093 : .067,S ? .145 : .117,z);
    const lap=(1-_ss(lapWidth*.54,lapWidth,Math.abs(ax-stripCenter)))*lapY*frontWeight*(1-_ss(.10,.40,arm));
    const ridge=(1-_ss(.009,.025,Math.abs(ax-stripCenter+lapWidth*.59)))*lapY*frontWeight*(1-_ss(.10,.40,arm));
    dx+=sign*.006*lap*u;
    dz+=(S ? .022 : .029)*lap+.005*ridge;
    if(details) { details[0]=lap; details[1]=ridge; details[2]=cuff; }
    out[0]=x+dx;out[1]=y+dy;out[2]=z+dz;
  };
  const group = new Uint32Array(B.count), sum = [], count = [], vest = [], vertices = new Map();
  for (let i=0;i<B.count;i++) {
    const key=[B.getX(i),B.getY(i),B.getZ(i)].map(v=>Math.round(v*20000)).join(',');
    let id=vertices.get(key); if(id===undefined){id=vertices.size;vertices.set(key,id);sum[id]=0;count[id]=0;vest[id]=0;}
    group[i]=id;count[id]++; if(Math.round(dye?.getX(i) ?? -1)===3)vest[id]=1;
    for(let k=0;k<4;k++)if(arms.has(J.getComponent(i,k)))sum[id]+=W.getComponent(i,k);
  }
  for (let i = 0; i < B.count; i++) {
    const arm=sum[group[i]]/count[group[i]], innerVest=vest[group[i]];
    const x=B.getX(i),y=B.getY(i),z=B.getZ(i),e=.0008;
    shape(x,y,z,arm,innerVest,q,region);
    P.setXYZ(i,...q);
    // Use the local deformation Jacobian instead of recomputing disconnected
    // seam normals, which would bring back the old stained/flat facets.
    shape(x+e,y,z,arm,innerVest,axp);shape(x,y+e,z,arm,innerVest,ayp);shape(x,y,z+e,arm,innerVest,azp);
    for(let k=0;k<3;k++){axp[k]-=q[k];ayp[k]-=q[k];azp[k]-=q[k];}
    const nx=N.getX(i),ny=N.getY(i),nz=N.getZ(i);
    const rx=nx*(ayp[1]*azp[2]-ayp[2]*azp[1])+ny*(azp[1]*axp[2]-azp[2]*axp[1])+nz*(axp[1]*ayp[2]-axp[2]*ayp[1]);
    const ry=nx*(ayp[2]*azp[0]-ayp[0]*azp[2])+ny*(azp[2]*axp[0]-azp[0]*axp[2])+nz*(axp[2]*ayp[0]-axp[0]*ayp[2]);
    const rz=nx*(ayp[0]*azp[1]-ayp[1]*azp[0])+ny*(azp[0]*axp[1]-azp[1]*axp[0])+nz*(axp[0]*ayp[1]-axp[1]*ayp[0]);
    const nL=Math.hypot(rx,ry,rz);
    if(nL>1e-12)Normal.setXYZ(i,rx/nL,ry/nL,rz/nL);
    const cloth = Math.round(dye?.getX(i) ?? -1) === 2;
    panel[i*4]=Math.round(255*region[0]*(cloth?1:.62));
    panel[i*4+1]=Math.round(255*region[1]*(S||cloth?1:.60));
    panel[i*4+2]=Math.round(255*region[2]*(cloth?1:0));
    panel[i*4+3]=cloth?255:0;
  }
  // Preserve winding and area on densely folded trims. Back off only the
  // welded vertices of faces that would invert; neighboring seam copies
  // follow the same correction rather than opening pinholes.
  const I=geo.index, base=B.array, dst=P.array, full=dst.slice(), nn=Normal.array;
  const blend=new Float32Array(vertices.size).fill(1), fix=new Uint8Array(vertices.size);
  if(I)for(let pass=0;pass<8;pass++){
    fix.fill(0);let invalid=0;
    for(let j=0;j<I.count;j+=3){
      const ia=I.getX(j),ib=I.getX(j+1),ic=I.getX(j+2),a=ia*3,b=ib*3,c=ic*3;
      const bx=base[b]-base[a],by=base[b+1]-base[a+1],bz=base[b+2]-base[a+2];
      const cx=base[c]-base[a],cy=base[c+1]-base[a+1],cz=base[c+2]-base[a+2];
      const nx=by*cz-bz*cy,ny=bz*cx-bx*cz,nz=bx*cy-by*cx, area=nx*nx+ny*ny+nz*nz;
      if(area<1e-15)continue;
      const Bx=dst[b]-dst[a],By=dst[b+1]-dst[a+1],Bz=dst[b+2]-dst[a+2];
      const Cx=dst[c]-dst[a],Cy=dst[c+1]-dst[a+1],Cz=dst[c+2]-dst[a+2];
      const dot=nx*(By*Cz-Bz*Cy)+ny*(Bz*Cx-Bx*Cz)+nz*(Bx*Cy-By*Cx);
      if(dot>area*.095)continue;
      fix[group[ia]]=fix[group[ib]]=fix[group[ic]]=1;invalid++;
    }
    if(!invalid)break;
    for(let i=0;i<blend.length;i++)if(fix[i])blend[i]=pass>=6?0:blend[i]*.58;
    for(let i=0;i<B.count;i++)if(fix[group[i]])for(let a=i*3,k=a;k<a+3;k++)dst[k]=base[k]+(full[k]-base[k])*blend[group[i]];
  }
  for(let i=0;i<B.count;i++){
    const t=blend[group[i]];
    if(t===1)continue;
    const k=i*3,nx=N.getX(i)*(1-t)+nn[k]*t,ny=N.getY(i)*(1-t)+nn[k+1]*t,nz=N.getZ(i)*(1-t)+nn[k+2]*t,n=Math.hypot(nx,ny,nz);
    if(n>0)Normal.setXYZ(i,nx/n,ny/n,nz/n);
  }
  const A = new THREE.BufferAttribute(panel,4,true);
  geo.setAttribute('position',P);geo.setAttribute('normal',Normal);geo.setAttribute('_officerPanel',A);
  officerTailorCache.set(source,{position:P,normal:Normal,panel:A});
  geo.computeBoundingSphere();
  return true;
}
function finishOfficerTailoring(m) {
  const prev=m.onBeforeCompile, key=m.customProgramCacheKey.bind(m);
  m.onBeforeCompile=(s,r)=>{
    prev.call(m,s,r);
    s.vertexShader='attribute vec4 _officerPanel; varying vec4 vOfficerPanel;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOfficerPanel = _officerPanel;');
    s.fragmentShader='varying vec4 vOfficerPanel;\n'+s.fragmentShader.replace('#include <map_fragment>', `
      vec3 officerBase = diffuseColor.rgb;
      #include <map_fragment>
      #ifdef USE_MAP
      float panelLuma = dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722));
      float soften = (1.0-smoothstep(.05,.27,panelLuma)) * smoothstep(.86,1.0,vOfficerPanel.w);
      diffuseColor.rgb = mix(diffuseColor.rgb,officerBase*max(panelLuma,.17),soften*.76);
      #endif`).replace('#include <opaque_fragment>', `
      vec3 tailored = vOfficerPanel.rgb;
      float fold = tailored.x * .40 + tailored.z * .16;
      outgoingLight *= 1.0 - fold;
      float edge = smoothstep(.40,.93,tailored.y);
      outgoingLight += diffuseColor.rgb * tailored.y * .18 + vec3(.105,.056,.018)*edge;
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>key()+'|officer-cut-3';
}

// The V8 male boot's rear inner calf was narrower than the animated shin.
// Add clearance in the leather shaft only, tapering to the unchanged cuff,
// toe, and sole. No body masking or changes to boot dye attributes.
function fitV8GoldShaft(geo) {
  const P0 = geo.attributes.position;
  if (P0?.count !== 1966 || !geo.attributes._bootdye) return;
  const P = P0.clone();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const cx = Math.sign(x) * .09, dx = x - cx, dz = z + .012;
    const inner = _ss(-.030, .017, dx * -Math.sign(x));
    const rear = 1 - _ss(-.030, .008, z);
    const band = _ss(.106, .157, y) * (1 - _ss(.202, .237, y));
    const r = Math.hypot(dx, dz);
    if (r < .001 || !inner || !rear || !band) continue;
    const d = .011 * inner * rear * band / r;
    P.setXYZ(i, x + d * dx, y, z + d * dz);
  }
  geo.setAttribute('position', P);
  geo.computeBoundingSphere();
}
function clearBody(geo, body, C = CLEAR) {
  const P = geo.attributes.position.clone(), N = geo.attributes.normal, B = body.geometry.userData.basePos || body.geometry.attributes.position; if (!N) return 0;
  const cs = C.reach, grid = new Map(), K = (x, y, z) => x + ',' + y + ',' + z;
  for (let i = 0; i < B.count; i++) { const x = B.getX(i), y = B.getY(i); if (Math.abs(x) > 0.24 || y > C.yMax + cs) continue; const k = K(Math.floor(x / cs), Math.floor(y / cs), Math.floor(B.getZ(i) / cs)); let L = grid.get(k); if (!L) grid.set(k, L = []); L.push(i); }
  let moved = 0;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (y > C.yMax) continue; let nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i); const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    // outward = away from the body axis (single-layer cloth normals can face either way)
    if (nx * x + nz * z < 0) { nx = -nx; ny = -ny; nz = -nz; }
    let need = 0; const gx = Math.floor(x / cs), gy = Math.floor(y / cs), gz = Math.floor(z / cs);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const L = grid.get(K(gx + dx, gy + dy, gz + dz)); if (!L) continue;
      for (const j of L) { const bx = B.getX(j) - x, by = B.getY(j) - y, bz = B.getZ(j) - z, along = bx * nx + by * ny + bz * nz, lat2 = bx * bx + by * by + bz * bz - along * along; if (lat2 > 0.018 * 0.018) continue; need = Math.max(need, along + C.gap); } }
    if (need > 0) { P.setXYZ(i, x + nx * need, y + ny * need, z + nz * need); moved++; } }
  if (moved) { geo.setAttribute('position', P); geo.computeBoundingSphere(); } return moved;
}
function skirtFollowLegs(g0, geo, skel, names, F = SKIRT_FOLLOW) {
  const ix = (n) => names.findIndex((b) => b.replace(/[^A-Za-z0-9]/g, '').toLowerCase() === n), iL = ix('thighl'), iR = ix('thighr');
  if (iL < 0 || iR < 0 || !geo.attributes.skinIndex) return; let W = _skirtW.get(g0);
  if (!W) { const BL = new THREE.Matrix4().copy(skel.boneInverses[iL]).invert().elements, hy = BL[13], sx = Math.sign(BL[12]) || 1, P = g0.attributes.position, J = geo.attributes.skinIndex, S = geo.attributes.skinWeight, n = P.count;
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, acc = new Map();
    for (let i = 0; i < n; i++) { const w = F.max * ss(hy + F.top, hy - F.bottom, P.getY(i)), l = ss(-F.side, F.side, P.getX(i) * sx), wl = w * (l * F.own + (1 - l) * (1 - F.own)), wr = w - wl; acc.clear();
      for (let k = 0; k < 4; k++) { const x = S.getComponent(i, k) * (1 - w); if (x > 0) acc.set(J.getComponent(i, k), (acc.get(J.getComponent(i, k)) || 0) + x); }
      if (wl > 0) acc.set(iL, (acc.get(iL) || 0) + wl); if (wr > 0) acc.set(iR, (acc.get(iR) || 0) + wr);
      const top = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, e) => s + e[1], 0) || 1;
      for (let k = 0; k < 4; k++) { si[i * 4 + k] = top[k] ? top[k][0] : 0; sw[i * 4 + k] = top[k] ? top[k][1] / sum : 0; } }
    W = { si, sw }; _skirtW.set(g0, W); }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(W.si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W.sw, 4));
}
// [clothes v626] his waistband rode the hips while the skin above it rode the spine, so the back of the waist poked out over the band
// when he arched (jump / swim). The top PANTS_BAND of the pants takes the skin weights of the nearest body vertex (ramped in), so band and skin bend together.
export const PANTS_BAND = 0.07;
function bandFollowsSkin(m, body, band) {
  const g = m.geometry, P = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight, B = body.geometry.userData.basePos || body.geometry.attributes.position, BJ = body.geometry.attributes.skinIndex, BW = body.geometry.attributes.skinWeight;
  if (!J || !W || !BJ || !BW) return; let yT = -1e9; for (let i = 0; i < P.count; i++) yT = Math.max(yT, P.getY(i));
  const cs = 0.04, grid = new Map(), K = (x, y, z) => x + ',' + y + ',' + z;
  for (let i = 0; i < B.count; i++) { const y = B.getY(i); if (y < yT - band - 0.08 || y > yT + 0.08 || Math.abs(B.getX(i)) > 0.3) continue; const k = K(Math.floor(B.getX(i) / cs), Math.floor(y / cs), Math.floor(B.getZ(i) / cs)); let L = grid.get(k); if (!L) grid.set(k, L = []); L.push(i); }
  const J2 = J.clone(), W2 = W.clone(), acc = new Map();
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), f = Math.min(1, Math.max(0, (y - (yT - band)) / (band * 0.6))); if (f <= 0) continue;
    let best = -1, bd = 1e9; const gx = Math.floor(x / cs), gy = Math.floor(y / cs), gz = Math.floor(z / cs);
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) { const L = grid.get(K(gx + dx, gy + dy, gz + dz)); if (!L) continue; for (const j of L) { const d = (B.getX(j) - x) ** 2 + (B.getY(j) - y) ** 2 + (B.getZ(j) - z) ** 2; if (d < bd) { bd = d; best = j; } } }
    if (best < 0) continue; acc.clear();
    for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k) * (1 - f); if (w > 0) acc.set(J.getComponent(i, k), (acc.get(J.getComponent(i, k)) || 0) + w); }
    for (let k = 0; k < 4; k++) { const w = BW.getComponent(best, k) * f; if (w > 0) acc.set(BJ.getComponent(best, k), (acc.get(BJ.getComponent(best, k)) || 0) + w); }
    const top = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, e) => s + e[1], 0) || 1;
    for (let k = 0; k < 4; k++) { J2.setComponent(i, k, top[k] ? top[k][0] : 0); W2.setComponent(i, k, top[k] ? top[k][1] / sum : 0); } }
  g.setAttribute('skinIndex', J2); g.setAttribute('skinWeight', W2);
}
// Desktop V8 coat finish. Immutable alternate asset, requested only for this
// equipped item; Low/crew/legacy retain their existing GLBs and cache keys.
const V8_COAT_R1 = Object.freeze({
  male: 'assets/pirates/items/v8_coat_r1/cloth_coat_male_hi.glb',
  female: 'assets/pirates/items/v8_coat_r1/cloth_coat_female_hi.glb',
});
export function v8CoatAsset(p, id, low) {
  // Reuse this established export so worn and shop caches both track
  // the Captain's Coat silhouette without a cross-version named import.
  if (id === 'suit' && p.v8 === true && !p.forCrew && (p.lod === 'hi' || p.lod === 'lo'))
    return `assets/pirates/items/v8_officer_cut_r2/suit_${p.female ? 'female' : 'male'}_${p.lod}.glb`;
  return id === 'cloth_coat' && p.v8 === true && p.lod === 'hi' && !low && !p.forCrew
    ? V8_COAT_R1[p.female ? 'female' : 'male'] : null;
}
// First V8 deck outfit: one complete look, applied to the existing item IDs.
const V8_DECK_DIR = 'assets/pirates/items/v8_deck_outfit_r1/';
export function v8DeckAsset(p, id, low) {
  if (p.v8 !== true || p.forCrew) return null;
  // Opted-in desktop V8 merchants and mannequin casts use the lean rig.
  // Show the same tailored shirt there without replacing the Low/V7 file.
  if (id === 'shirt' && p.lod === 'lo' && low)
    return V8_DECK_DIR + (p.female ? 'shirt_female_lo.glb' : 'shirt_male_lo.glb');
  if (p.lod !== 'hi' || low) return null;
  if (id === 'boots_classic') return `assets/pirates/items/v8_classic_boots_r3/boots_classic_${p.female ? 'female' : 'male'}_hi.glb`;
  const item = id === 'shirt' ? 'shirt' : id === 'canvas_pants' ? 'canvas_pants'
    : id === 'boots_classic' ? 'boots_classic' : null;
  return item ? V8_DECK_DIR + item + (p.female ? '_female_hi.glb' : '_male_hi.glb') : null;
}
// V8 classic trousers for the two native fits. The 'lo' art is only
// requested by an opted-in desktop V8 display; actual Low/V7 keeps old files.
export function v8ClassicPantsAsset(p, id) {
  if (id !== 'classic_pants' || p.v8 !== true || p.forCrew || (p.lod !== 'hi' && p.lod !== 'lo')) return null;
  return `assets/pirates/items/v8_classic_pants_r1/classic_pants_${p.female ? 'female' : 'male'}_${p.lod}.glb`;
}
// Native V8 officer outfit (existing Captain's Coat and Gold-Toe IDs).
// The lean coat pair is only for opted-in desktop V8 displays.
export function v8OfficerAsset(p, id, low) {
  if (p.v8 !== true || p.forCrew || (p.lod !== 'hi' && p.lod !== 'lo')) return null;
  const sex = p.female ? 'female' : 'male';
  if (id === 'suit') return `assets/pirates/items/v8_officer_r1/suit_${sex}_${p.lod}.glb`;
  if (id === 'boots_gold' && !low && p.lod === 'hi')
    return `assets/pirates/items/v8_officer_r1/boots_gold_${sex}_hi.glb`;
  return null;
}
// Reshape the three store shirt silhouettes in their existing bind space.
// UVs, skin weights/indices, masks and texture/LOD routes remain authored.
const SHIRT_FITS = Object.freeze({
  shirt:       { drape:.105, side:.053, chest:.086, sleeve:.36 },
  cloth_tshirt:{ drape:.052, side:.088, chest:.068, sleeve:.19 },
  cloth_tank:  { drape:.062, side:.045, chest:.048, sleeve:0 },
});
const SHIRT_FIT_OFF = typeof location !== 'undefined' && /[?&]shirtFit=0(&|$)/.test(location.search);
const shirtFitsByGeo=new WeakMap();
function reshapeStoreShirt(geo, source, id, female, v8Posterior = false) {
  const f=SHIRT_FITS[id], P=geo.attributes.position, N=geo.attributes.normal;
  if(!f || SHIRT_FIT_OFF || !P?.count || !N || P.isInterleavedBufferAttribute || N.isInterleavedBufferAttribute || P.normalized || N.normalized) return;
  const cached=shirtFitsByGeo.get(source);
  if(cached && cached.id===id && cached.female===female && cached.v8Posterior===v8Posterior){P.array.set(cached.p);N.array.set(cached.n);geo.computeBoundingSphere();return;}
  const soft=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  let lo=Infinity,hi=-Infinity,cz0=Infinity,cz1=-Infinity;
  const arms=[{max:0,s:[0,0,0],e:[0,0,0]},{max:0,s:[0,0,0],e:[0,0,0]}];
  for(let i=0;i<P.count;i++){
    const x=P.getX(i),y=P.getY(i),z=P.getZ(i);
    if(Math.abs(x)<.18){lo=Math.min(lo,y);hi=Math.max(hi,y);if(Math.abs(x)<.11){cz0=Math.min(cz0,z);cz1=Math.max(cz1,z);}}
    const a=arms[+(x>=0)];a.max=Math.max(a.max,Math.abs(x));
  }
  if(!(hi-lo>.12 && hi-lo<.48 && lo>.43 && hi<1.04 && cz1>cz0 && cz1-cz0<.44))return;
  const cz=(cz0+cz1)/2;
  if(f.sleeve)for(let i=0;i<P.count;i++){
    const x=P.getX(i),y=P.getY(i),z=P.getZ(i),a=arms[+(x>=0)],m=Math.abs(x);
    const q=m>.18&&m<.18+(a.max-.18)*.48 ? a.s : m>.18+(a.max-.18)*.60 ? a.e : null;
    if(q){q[0]+=y;q[1]+=z;q[2]++;}
  }
  for(const a of arms){
    for(const q of [a.s,a.e]){const n=q[2];q[0]=n?q[0]/n:hi-.09;q[1]=n?q[1]/n:cz;}
  }
  const nativeTee=id==='cloth_tshirt' && !female && lo>.575 && hi<.86 && Math.max(arms[0].max,arms[1].max)<.286;
  const q0=[0,0,0],q1=[0,0,0],q2=[0,0,0],q3=[0,0,0];
  function shape(x,y,z,q){
    const ax=Math.abs(x),t=(y-lo)/(hi-lo),az=z-cz;
    const inset=nativeTee ? soft(.045,.16,t)*(1-soft(.45,.68,t))*(1-soft(.105,.155,ax))
      : soft(.055,.18,t)*(1-soft(.62,.81,t))*(1-soft(.14,.207,ax));
    // Linen keeps a gathered lower body and rounder forearms. The tee has
    // straighter side seams and a slight chest/shoulder break. The sleeveless
    // tank keeps its fitted silhouette and the whole armhole/strap untouched.
    const hem=Math.sin(Math.PI*soft(.07,.46,t));
    const band=soft(.29,.49,t)*(1-soft(.62,.79,t));
    const fold=f.drape*hem*(id==='shirt'?.63+.37*Math.cos(x*64+t*5):.86+.14*Math.cos(x*35-t*5));
    const chest=f.chest*band;
    const front=soft(-.012,.046,az);
    let ox=x*(1+(f.side+fold*.75)*inset),oy=y,oz=z+az*(fold+chest)*inset*(front+(1-front)*(female?.25:.47));
    if(f.sleeve && ax>.18 && !nativeTee){
      const a=arms[+(x>=0)],u=(ax-.18)/Math.max(.028,a.max-.18),start=id==='shirt'?.08:.09,end=id==='shirt'?.94:.81;
      const bulb=f.sleeve*soft(start,.37,u)*(1-soft(.58,end,u));
      const p=Math.max(0,Math.min(1,(u-.19)/.59)),cy=a.s[0]+(a.e[0]-a.s[0])*p,sz=a.s[1]+(a.e[1]-a.s[1])*p;
      oy+=Math.max(-.06,Math.min(.06,y-cy))*bulb;
      oz+=Math.max(-.055,Math.min(.055,z-sz))*bulb;
    }
    // In her running pose the native forearm sweeps back through the tee's
    // posterior shoulder. Build local room into the cloth without widening
    // the collar, hem, or outer cuff. The scarf/ink, Low and V7 fits stay put.
    if (v8Posterior && female && id === 'cloth_tshirt') {
      const posterior=soft(.135,.209,ax)*(1-soft(.272,.304,ax))*
        soft(.725,.764,y)*(1-soft(.865,.905,y))*(1-soft(-.015,.042,z));
      oz-=.028*posterior;
    }
    q[0]=ox;q[1]=oy;q[2]=oz;
  }
  for(let i=0;i<P.count;i++){
    const x=P.getX(i),y=P.getY(i),z=P.getZ(i);shape(x,y,z,q0);
    if(Math.abs(q0[0]-x)+Math.abs(q0[1]-y)+Math.abs(q0[2]-z)<5e-7)continue;
    P.setXYZ(i,...q0);
    // Transform the authored normal by the local Jacobian, rather than
    // rebuilding normals across UV splits or changing smoothing groups.
    const e=.0002;shape(x+e,y,z,q1);shape(x,y+e,z,q2);shape(x,y,z+e,q3);
    const a=q1[0]-q0[0],b=q1[1]-q0[1],c=q1[2]-q0[2],d=q2[0]-q0[0],u=q2[1]-q0[1],f0=q2[2]-q0[2],g=q3[0]-q0[0],h=q3[1]-q0[1],j=q3[2]-q0[2];
    const nx=N.getX(i),ny=N.getY(i),nz=N.getZ(i);
    const U=nx*(u*j-f0*h)+ny*(h*c-j*b)+nz*(b*f0-c*u);
    const V=nx*(f0*g-d*j)+ny*(j*a-g*c)+nz*(c*d-a*f0);
    const W=nx*(d*h-u*g)+ny*(g*b-h*a)+nz*(a*u-b*d);
    const mag=Math.hypot(U,V,W);
    if(mag>1e-14)N.setXYZ(i,U/mag,V/mag,W/mag);
  }

  // Some older shirts contain very thin trim triangles and split UVs.
  // Attenuate locally on those original faces instead of turning their
  // winding over or letting two copies of a seam move apart.
  const srcP=source.attributes.position.array, srcN=source.attributes.normal.array;
  const index=geo.index?.array, moved=P.array, normals=N.array;
  if(index?.length){
    let blend=null,touched=null,full=null,group=null;
    function collect(){
      let count=0;
      for(let t=0;t<index.length;t+=3){
        const a=3*index[t],b=3*index[t+1],c=3*index[t+2];
        const bx=srcP[b]-srcP[a],by=srcP[b+1]-srcP[a+1],bz=srcP[b+2]-srcP[a+2];
        const cx=srcP[c]-srcP[a],cy=srcP[c+1]-srcP[a+1],cz=srcP[c+2]-srcP[a+2];
        const nx=by*cz-bz*cy,ny=bz*cx-bx*cz,nz=bx*cy-by*cx,n2=nx*nx+ny*ny+nz*nz;
        // Ignore the exporter's microscopic, near-degenerate seam slivers.
        if(n2<4e-10)continue;
        const ux=moved[b]-moved[a],uy=moved[b+1]-moved[a+1],uz=moved[b+2]-moved[a+2];
        const vx=moved[c]-moved[a],vy=moved[c+1]-moved[a+1],vz=moved[c+2]-moved[a+2];
        const dot=nx*(uy*vz-uz*vy)+ny*(uz*vx-ux*vz)+nz*(ux*vy-uy*vx);
        if(dot>.07*n2)continue;
        if(!touched)touched=new Uint8Array(P.count);
        touched[index[t]]=touched[index[t+1]]=touched[index[t+2]]=1;count++;
      }
      return count;
    }
    for(let pass=0;pass<13;pass++){
      if(!collect())break;
      if(!blend){
        full=moved.slice();blend=new Float32Array(P.count).fill(1);
        group=new Uint32Array(P.count);const offsets=new Map();
        for(let i=0;i<P.count;i++){
          const k=3*i,key=srcP[k]+','+srcP[k+1]+','+srcP[k+2];
          if(!offsets.has(key))offsets.set(key,i);
          group[i]=offsets.get(key);
        }
      }
      if(pass===12){moved.set(srcP);normals.set(srcN);break;}
      const marked=new Uint8Array(P.count);
      for(let i=0;i<P.count;i++)if(touched[i])marked[group[i]]=1;
      for(let i=0;i<P.count;i++)if(marked[group[i]])blend[i]=pass>8?0:blend[i]*.52;
      touched.fill(0);
      for(let i=0;i<P.count;i++)if(blend[i]<1)for(let j=3*i;j<3*i+3;j++)moved[j]=srcP[j]+blend[i]*(full[j]-srcP[j]);
    }
    if(blend)for(let i=0;i<P.count;i++)if(blend[i]<1){
      const k=3*i,u=blend[i];
      if(u===0){normals[k]=srcN[k];normals[k+1]=srcN[k+1];normals[k+2]=srcN[k+2];continue;}
      const x=srcN[k]+u*(normals[k]-srcN[k]),y=srcN[k+1]+u*(normals[k+1]-srcN[k+1]),z=srcN[k+2]+u*(normals[k+2]-srcN[k+2]);
      const n=Math.hypot(x,y,z);if(n>.00001){normals[k]=x/n;normals[k+1]=y/n;normals[k+2]=z/n;}
    }
  }
  shirtFitsByGeo.set(source,{id,female,v8Posterior,p:P.array.slice(),n:N.array.slice()});
  geo.computeBoundingSphere();
}
const linenRefits = new WeakMap();
function refitV8Linen(geo, source, body, female, names) {
  const count=geo.attributes.position?.count;
  if(count!==(female?5681:8442)||!geo.attributes._tint||!geo.index)return false;
  const cached=linenRefits.get(source);
  if(cached){
    for(const [name,a] of Object.entries(cached.attributes))geo.setAttribute(name,a);
    geo.setIndex(cached.index); geo.computeBoundingSphere();
    return true;
  }
  const B=body.geometry.userData.basePos||body.geometry.attributes.position;
  const J=body.geometry.attributes.skinIndex,W=body.geometry.attributes.skinWeight,T=body.geometry.attributes._tint;
  if(!B||!J||!W||!T)return false;
  const ident=n=>names.findIndex(b=>b.replace(/[^a-z]/gi,'').toLowerCase()===n);
  const spine=ident('spine'),root=ident('root'),L=[ident('upperarml'),ident('forearml')],R=[ident('upperarmr'),ident('forearmr')];
  if([spine,root,...L,...R].some(i=>i<0))return false;
  const TAU=2*Math.PI, A=36, Y=32, STEP=.016, HEAD=female?.898:.814, HEM=female?.584:.551;
  const samples=Array.from({length:Y},()=>new Float32Array(A)), armPoints=[[],[]], hair=TINTS.indexOf('hair');
  const yIndex=y=>Math.max(0,Math.min(Y-1,Math.round((y-.47)/STEP)));
  const angle=(a,b)=>Math.round((Math.atan2(b,a)+Math.PI)*A/TAU)%A;
  const wrap=i=>((i%A)+A)%A;
  const cy=x=>female?.835-.253*Math.max(0,x-.146):.773-.185*Math.max(0,x-.19);
  const cz=()=>female?-.010:.006;
  for(let i=0;i<B.count;i++){
    const x=B.getX(i),y=B.getY(i),z=B.getZ(i),ax=Math.abs(x);
    if(y<.47||y>HEAD+.04||Math.round(T.getX(i))===hair)continue;
    const side=x>=0?0:1, a=side?R:L;
    let s=0,u=0,f=0;
    for(let k=0;k<4;k++){
      const j=J.getComponent(i,k),w=W.getComponent(i,k);
      if(j===spine||j===root)s+=w;
      else if(j===a[0])u+=w;
      else if(j===a[1])f+=w;
    }
    if(u+f>.65&&ax>.112&&ax<.54)armPoints[side].push([ax,y-cy(ax),z-cz(),f/(u+f)]);
    if(s<.66||ax>(female?.223:.247))continue;
    const r=Math.hypot(x,z),v=angle(x,z), yi=yIndex(y);
    for(let j=-1;j<=1;j++)if(yi+j>=0&&yi+j<Y)for(let k=-1;k<=1;k++){
      const row=samples[yi+j],a=wrap(v+k);
      row[a]=Math.max(row[a],r);
    }
  }
  const nativeR=(y,a)=>{
    const e=Math.max(0,Math.min(Y-1,(y-.47)/STEP)), j=Math.floor(e), yFrac=e-j;
    const z=(a+Math.PI)*A/TAU, v=Math.floor(z), aFrac=z-v;
    const D=Math.cos(a), F=Math.sin(a), mid=y>.79?.113:.151;
    const envelope=Math.hypot(D*mid,F*(female?.140:.135));
    const probe=(dy,da)=>{
      let sum=0,ws=0;
      for(let k=-1;k<=1;k++)for(let q=-1;q<=1;q++){
        const raw=samples[Math.max(0,Math.min(Y-1,dy+k))][wrap(da+q)], weight=(2-Math.abs(k))*(2-Math.abs(q));
        sum+=(raw||envelope)*weight;ws+=weight;
      }
      return Math.max((samples[Math.max(0,Math.min(Y-1,dy))][wrap(da)]||0)-.009,sum/ws);
    };
    const r0=probe(j,v)*(1-aFrac)+probe(j,v+1)*aFrac;
    const r1=probe(j+1,v)*(1-aFrac)+probe(j+1,v+1)*aFrac;
    return r0*(1-yFrac)+r1*yFrac;
  };
  const P=[],N=[],C=[],tint=[],SI=[],SW=[],UV=[],panels=[],IND=[];
  const template=geo.attributes.color;
  const oColor=template&&template.count?[template.getX(0),template.getY(0),template.getZ(0),1]:[.9,.87,.77,1];
  const add=(x,y,z,nx,ny,nz,j,w,v,tag=7,c=oColor)=>{
    const id=P.length/3;P.push(x,y,z);
    const n=Math.hypot(nx,ny,nz)||1;N.push(nx/n,ny/n,nz/n);
    C.push(...c);tint.push(tag);SI.push(...j);SW.push(...w);
    UV.push(.5,.5);panels.push(...v);
    return id;
  };
  const rows=[];
  for(let k=0;k<=20;k++){
    const t=k/20, top=_ss(.70,1,t),low=1-_ss(0,.22,t);
    const row=[];
    for(let j=0;j<=A;j++){
      const a=TAU*j/A, X=Math.cos(a),Z=Math.sin(a),ax=Math.abs(X),front=_ss(.14,.92,Z);
      const frontV=front*(.53+.47*(1-_ss(0,.59,ax)));
      const cutY=HEAD-(female?.083:.062)*frontV;
      const y=HEM+(cutY-HEM)*t + (female?.035:.036)*low*front*(1-_ss(.0,.70,ax));
      const bodyR=nativeR(y,a), collarR=Math.hypot(X*(female?.088:.101),Z*(female?.103:.112));
      const seam=.010+ .007*low + .006*Math.sin(2*a+.5)*Math.sin(t*Math.PI)**2;
      const r=(bodyR+.024+seam)*(1-top) + (collarR+.008*Math.sin(Math.PI*top)) * top;
      const split=front*(1-_ss(.04,.19,ax))*_ss(.47,.92,t);
      let z=Z*r+.011*split;
      if(female&&z<0) {
        const channel=(1-_ss(.055,.117,Math.abs(X*r)));
        const safe=.101-.033*_ss(.64,.79,y) + .013*top;
        z+=Math.max(0,-z-safe)*channel;
      }
      const yoke=front*_ss(.67,.92,t)*(1-_ss(.17,.66,ax));
      const frontCrease=Z>0?.008*Math.sin(t*5.5)*ax:0;
      const x=X*(r+frontCrease);
      const rW=(1-t)*.52, rootW=.32*rW+(.39*low);
      row.push(add(x,y,z,X,.24*top-.06*low,Z,[spine,root,0,0],[1-rootW,rootW,0,0],[split*.57,yoke*.65,0,low*.38]));
    }
    rows.push(row);
  }
  for(let k=0;k<20;k++)for(let j=0;j<A;j++){
    const a=rows[k][j],b=rows[k][j+1],c=rows[k+1][j],d=rows[k+1][j+1];
    IND.push(a,c,b,b,c,d);
  }
  const center=A/4;
  const cord=[.16,.084,.035,1], piping=[.095,.047,.026,1];
  const point=(k,j)=>{const i=rows[k][j],p=i*3;return [P[p],P[p+1],P[p+2],SW[i*4+1]];};
  const welt=(a,b,width,color)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
    const nx=-dy*width/len,ny=dx*width/len;
    const push=(q,sg)=>add(q[0]+nx*sg,q[1]+ny*sg,q[2]+.006,0,0,1,[spine,root,0,0],
      [1-q[3],q[3],0,0],[0,0,0,0],-1,color);
    const A=push(a,1), B=push(a,-1), C=push(b,1), D=push(b,-1);
    IND.push(A,B,C,B,D,C);
  };
  for(let k=12;k<18;k++)for(const s of [-1,1])welt(point(k,center+s),point(k+1,center+s),.0040,piping);
  for(let k=13;k<=17;k+=2){
    welt(point(k,center-1),point(k+1,center+1),.0045,cord);
    welt(point(k,center+1),point(k+1,center-1),.0039,cord);
  }
  const H=28;
  for(let side=0;side<2;side++){
    const sign=side?-1:1, [upper,fore]=side?R:L, srcArm=armPoints[side], ring=[];
    const start=female?.098:.138, stop=female?.386:.407, elbow=female?.260:.324;
    for(let k=0;k<=14;k++){
      const t=Math.min(1,k/13),x=start+(stop-start)*t-(k===14?.010:0);
      let avg=0,su=0;
      for(const p of srcArm){
        const s=1-_ss(.010,.053,Math.abs(p[0]-x));
        avg+=p[3]*s;su+=s;
      }
      const arc=_ss(elbow-.047,elbow+.077,x);
      const foreW=su>0?.66*avg/su+.34*arc:arc;
      const spineW=.89*(1-_ss(.05,.44,t));
      const avgR=[];
      for(let j=0;j<H;j++){
        const a=TAU*j/H,C=Math.cos(a),D=Math.sin(a);
        let r=0;
        for(const p of srcArm){
          if(Math.abs(p[0]-x)>.034)continue;
          const rr=Math.hypot(p[1],p[2]);if(rr===0||(p[1]*C+p[2]*D)/rr<.87)continue;
          r=Math.max(r,rr);
        }
        avgR.push(r||(female?.049:.055));
      }
      const row=[];
      for(let j=0;j<=H;j++){
        const a=TAU*j/H,C=Math.cos(a),D=Math.sin(a),q=j%H;
        const samples=avgR[q]*.36+(avgR[(q+1)%H]+avgR[(q+H-1)%H])*.22+(avgR[(q+2)%H]+avgR[(q+H-2)%H])*.10;
        const shoulder=(female?.022:.026)*(1-_ss(.08,.46,t));
        const cuff = k===11?.004:k===12?.010:k===13?.009:0;
        const rad=Math.max(samples,avgR[q]-.008)+.018+shoulder+cuff-(k===14?.014:0);
        const x0=sign*x,y0=cy(x)+C*rad,z0=cz()+D*rad;
        row.push(add(x0,y0,z0,sign*(.24*C+(k>=13?.22:0)),C,D,[upper,fore,spine,0],[(1-spineW)*(1-foreW),(1-spineW)*foreW,spineW,0],[k<=1?.54:0,k===12?.84:0,k>=11?1:0,1]));
      }
      ring.push(row);
    }
    for(let k=0;k<14;k++)for(let j=0;j<H;j++){
      const a=ring[k][j],b=ring[k][j+1],c=ring[k+1][j],d=ring[k+1][j+1];
      if(sign>0)IND.push(a,b,c,b,d,c);else IND.push(a,c,b,b,c,d);
    }
  }
  const attributes={
    position:new THREE.Float32BufferAttribute(P,3),normal:new THREE.Float32BufferAttribute(N,3),
    color:new THREE.Float32BufferAttribute(C,4),uv:new THREE.Float32BufferAttribute(UV,2),
    _tint:new THREE.Float32BufferAttribute(tint,1),
    skinIndex:new THREE.Uint16BufferAttribute(SI,4),skinWeight:new THREE.Float32BufferAttribute(SW,4),
    _linenPanels:new THREE.Float32BufferAttribute(panels,4),
  };
  const index=new THREE.Uint16BufferAttribute(IND,1);
  for(const [name,a] of Object.entries(attributes))geo.setAttribute(name,a);
  geo.setIndex(index);
  linenRefits.set(source,{attributes,index});
  geo.computeBoundingSphere();
  return true;
}
function finishV8Linen(mat) {
  const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile=(s,r)=>{
    prev.call(mat,s,r);
    s.vertexShader='attribute vec4 _linenPanels; varying vec4 vLinenPanel; varying vec3 vLinenBind;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLinenPanel = _linenPanels; vLinenBind = position;');
    s.fragmentShader='varying vec4 vLinenPanel; varying vec3 vLinenBind;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec3 linenBase = diffuseColor.rgb;
      #include <map_fragment>
      #ifdef USE_MAP
      sampledDiffuseColor.a = 1.0;
      #endif
      diffuseColor.rgb = linenBase * .86;`).replace('#include <normal_fragment_maps>',`
      vec3 linenMeshNormal = normal;
      #include <normal_fragment_maps>
      normal = linenMeshNormal;`).replace('#include <opaque_fragment>',`
      float seams = vLinenPanel.x*.38 + vLinenPanel.z*.33 + min(.45,vLinenPanel.w)*.085;
      vec2 linen = vec2(vLinenBind.y + .27*vLinenBind.z, vLinenBind.x + .42*vLinenBind.z);
      float wide = sin(dot(linen,vec2(18.,-61.))) * sin(dot(linen,vec2(46.,17.)));
      float linenAA = 1.-smoothstep(.075,.19,max(fwidth(linen.x),fwidth(linen.y)));
      outgoingLight *= 1.0 - seams + .036*wide*linenAA;
      outgoingLight += diffuseColor.rgb*(.24*vLinenPanel.y + .062*vLinenPanel.z);
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=>key()+'|linen-deckhand-cut2';
}

// Sheathed hardwood shaft and collar on the existing left/right IDs.
function v8MarinerPeg(p,id) {
  if (p.v8 !== true || p.forCrew || !/^peg_[lr]$/.test(id) || (p.lod !== 'hi' && p.lod !== 'lo')) return null;
  return `assets/pirates/items/v8_mariner_peg_r1/${id}_${p.female ? 'female' : 'male'}_${p.lod}.glb`;
}
async function buildV5(p, def, opts, low, body, skel, names) {
  const wardrobeMaterial = (src, low, two) => itemMaterial(src, low, two, worldWardrobeLit(p,def));
  if (def.meshy) { const o = await meshyScene(def.meshy, def.id); o.name = 'item_' + def.id; o.position.fromArray(PET_RIG[def.id].anchor); body.parent.add(o); if (o.userData.layer) p.addPost?.('items', itemsPost, 2); return { obj: o }; }   // [v360] beside your foot (bind space)
  const base = p.female ? 'female' : 'male', sourceURL = def.v5[base][p.lod];
  const url = p.forCrew && p.v7 ? CREW_ITEM_LODS[sourceURL] || sourceURL : sourceURL;
  const finishURL = v8CoatAsset(p, def.id, low) || v8DeckAsset(p, def.id, low) || v8ClassicPantsAsset(p, def.id) || v8OfficerAsset(p, def.id, low) || v8MarinerPeg(p, def.id);
  const artURL = finishURL || v8MarinerHook(p, def.id);
  const { geo: g0, mat } = artURL
    ? await v5Geometry(artURL, names).catch(() => def.id === 'boots_classic' && artURL.includes('/v8_classic_boots_r3/')
      ? v5Geometry(V8_DECK_DIR + 'boots_classic_' + base + '_hi.glb', names).catch(() => v5Geometry(url, names))
      : def.id === 'suit' && p.v8 === true && !p.forCrew
      ? v5Geometry(v8OfficerAsset(p, def.id, low) || url, names).catch(() => v5Geometry(url, names))
      : v5Geometry(url, names))
    : await v5Geometry(url, names);
  const dy = typeof def.v5dy === 'object' ? def.v5dy[base] || 0 : def.v5dy || 0;   // [v144] per body (the female helmet sits 1.5 cm higher)
  const geo = g0.clone(); if (def.crownFit || dy) geo.setAttribute('position', geo.attributes.position.clone());
  if (SHIRT_FITS[def.id]) reshapeStoreShirt(geo, g0, def.id, p.female, p.v8 === true && !p.forCrew && !low);
  const linen = p.v8 && !p.forCrew && !low && p.lod === 'hi' && def.id === 'shirt' && _v5geo.get(artURL)?.geo === g0 &&
    refitV8Linen(geo,g0,body,p.female,names);
  if (p.v7 && !p.female && !p.forCrew && body.userData.sourceLocked && def.boots && def.id !== 'sandals' && fitV7MaleSole(geo.attributes.position)) {
    // Skinned pose/peg index, authored dye/UVs, and upper shaft are unchanged.
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }
  if (!p.female && p.v8 && !p.forCrew && !low && p.lod === 'hi' && def.id === 'boots_gold' && _v5geo.get(artURL)?.geo === g0) fitV8GoldShaft(geo);
  if (p.v7 && !p.forCrew && def.boots) seatBootBuckles(geo,def.id);
  const sandalCut = p.v7 && p.v9 && !p.forCrew && !low && p.lod==='hi' && def.id==='sandals' && gfxFlags.nativeTex && !gfxFlags.phoneMode && !gfxFlags.compact && refitDeckSandals(geo,names,p.female,g0);
  if (p.v7 && !p.forCrew && !low && p.lod==='hi' && def.id==='boots_cavalier' && gfxFlags.nativeTex && !gfxFlags.phoneMode && !gfxFlags.compact) {
    const sides=fitCavalierBootBinding(geo,names,g0);
    if(sides)CAVALIER_SIDES.set(geo,sides);
  }
  if (def.slot === 'cape' && !def.authoredCapeSkin) capeFollowLegs(g0, geo, skel, names);
  if (p.female && p.v8 && !p.forCrew && !low && def.id === 'suit' && _v5geo.get(artURL)?.geo === g0) shapeV8CaptainSleeve(geo, names);
  if (p.female && p.v7 && def.slot === 'outfit' && (def.longCoat || def.id === 'cloth_coat')) skirtFollowLegs(g0, geo, skel, names);   // [clothes v627] her coat skirts follow the thighs
  if (p.female && p.v7 && def.slot === 'outfit' && (def.longCoat || def.id === 'cloth_coat')) clearBody(geo, body);   // [clothes v627] and clear her hips / seat // fitted capes carry shoulder-safe authored weights   // [Raul shop2 fixes] the hem rides the thighs (walk / run / swim / emotes: no legs through it)
  const tailored = p.v8 && !p.forCrew && !low && p.lod === 'hi' && def.id === 'suit' && _v5geo.get(artURL)?.geo === g0 &&
    tailorOfficerCoat(geo, g0, p.female, names);
  if (def.keyed) keyColors(geo, opts.colors, low); else if (opts.colors && !def.base) retint(geo, opts.colors);
  const pantsSnapshot = def.pants ? {} : null;
  if (def.pants) dropPantsSash(geo, g0, mat?.map, pantsSnapshot);   // [clothes v626] BANKSY t2825u "all the pants don't need that red ribbon": the hip sash tails (accent-tinted) go
  if (def.paint && p.lod === 'lo' && !(p.v7 && mat?.map)) paintLo(geo);
  const bt = def.backTint || 'shirt', hex = def.v5cloth ? opts.colors?.[bt] ?? def.tint?.[bt] : null;   // [Raul coats v5] coats: the inside in the coat colour   // [Raul clothes v5] single-layer cloth: both sides drawn, the inside in the cloth colour (shaded)
  const m = new THREE.SkinnedMesh(geo, def.v5cloth && !def.base ? clothMat(wardrobeMaterial(mat || {}, low, true), hex, low, def.cream) : def.keyed && def.cream ? clothMat(wardrobeMaterial(mat || {}, low, true), opts.colors?.[1] || '#c8302c', low, def.cream) : wardrobeMaterial(mat || {}, low, (def.slot !== 'outfit' || !!def.v5cloth) && !/^(hook|peg)_/.test(def.id) && !def.single)); m.name = 'item_' + def.id; m.frustumCulled = false;   // [Timothy] hooks + pegs single-sided: their black ink outline shell drew over the whole item when double-sided (black hook / peg)
  if (sandalCut) { m.material.map=null; m.material.normalMap=null; m.material.side=THREE.DoubleSide; m.userData.deckSandalCut=true; }
  if (p.female && def.id === 'cloth_tshirt') repairFemaleStripeBake(m.material, low);
  if (def.pants && m.material.map) { m.material = m.material.clone(); m.material.map = cleanPantsTex(m.material.map, true, pantsSnapshot); }
  else if (p.female && p.v7 && def.slot === 'outfit' && !def.keyed && !def.recolor && def.id !== 'cloth_tshirt' && m.material.map) { m.material = m.material.clone(); m.material.map = cleanPantsTex(m.material.map, false); }   // [clothes v627] her tops: unbaked black texel holes filled   // [clothes v626] no red sash, no black texel holes
  if (pantsSnapshot) pantsSnapshot.pixels = null; // never retain the temporary pixel buffer during later fitting
  recolorItem(m, def, opts.colors);
  const prosthetic = prostheticStyle(p,def.id);
  if (prosthetic) finishProsthetic(m.material,prosthetic,low);
  else if (def.glow && !low) glowMat(m.material);   // [Raul pegs 2]
  if (PET_IDLE[def.id] || def.slot === 'cape') { itemLayer(m, g0, def); p.addPost?.('items', itemsPost, 2); }   // [Raul shop2 fixes] pet idle + the cape's swim lift
  if (def.decal) Object.assign(m.material, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });   // [Raul shop items 2] the grin sticker wins over the lips / beard under it
  if (def.paint) { m.material = m.material.clone(); Object.assign(m.material, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }); if (m.material.map) m.material.alphaTest = 0.5; }   // [v145] the paint wins over the skin under it (phone bodies poked through the 4 mm shell)
  if (!prosthetic && !low && !def.decal && !def.paint && !PET_IDLE[def.id]) finishGear(m.material,(def.pants ? 'pants' : def.slot)+' '+def.id);
  if (tailored) finishOfficerTailoring(m.material);
  if (linen) finishV8Linen(m.material);
  body.parent.add(m); m.bind(skel, body.bindMatrix);
  if (dy) { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + dy); P.needsUpdate = true; geo.computeBoundingSphere(); }
  // [clothes v626] BANKSY "space between the hook and arm": the V7 male hook cuff sat ~3 cm past his forearm stub. Rigid re-seat along the
  // forearm (bind x) toward the elbow so the stub ends inside the cuff (cut s 0.31); rigid forearm weights, so it holds in every pose. Female: flush already.
  if (/^hook_[lr]$/.test(def.id) && p.v7 && p.forCrew && !p.female) { const sx = def.id === 'hook_l' ? 1 : -1, P = geo.attributes.position = geo.attributes.position.clone(); for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) - sx * V7M_HOOK_SHIFT); P.needsUpdate = true; geo.computeBoundingSphere(); }
  const hookFit = p.forCrew && nativeHookHide(p,def.id);
  if (hookFit) nativeHookSurface(geo,def.id,low,p);
  const decal = def.skull ? skullDecal(geo, skel, body, low, {...(def.skullOpt||{}),worldLit:worldWardrobeLit(p,def)}) : null;
  const v5hide = hookFit || (def.crownFit ? fitCrown(geo, p) : null);
  const flatten = def.crownFit ? (v5hide && crownTuck(v5hide, p)) : def.slot === 'head' && !def.noFlatten ? hatFlatten(geo) : null;
  const cl = def.v5cloth ? { cloth: true, hex, col0: def.base ? colors3(geo.attributes.color) : null } : null;
  return { obj: m, decal, v5hide, flatten, ...cl };
}
// [v362] V7 female: widen the crown's rim (x / z about its centre, + a matching lift) to her hair's cross-section at the rim height
// plus a margin, so the Meshy hair sits inside it instead of poking out the sides. Only ever grows; bind space, per-pirate copy.
export const V7_HAT_GROW = { margin: 1.08, band: 0.02 };
function v7GrowHat(geo, p) {
  const P = geo.attributes.position; let ymin = 1e9; for (let i = 0; i < P.count; i++) ymin = Math.min(ymin, P.getY(i));
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let i = 0; i < P.count; i++) { if (P.getY(i) > ymin + 0.03) continue; a0 = Math.min(a0, P.getX(i)); a1 = Math.max(a1, P.getX(i)); b0 = Math.min(b0, P.getZ(i)); b1 = Math.max(b1, P.getZ(i)); }
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const o of p.atlasMeshes || []) { const B = o.geometry.attributes.position; for (let i = 0; i < B.count; i++) { const y = B.getY(i); if (y < ymin - V7_HAT_GROW.band || y > ymin + 0.06) continue;
    const x = B.getX(i), z = B.getZ(i); if (Math.abs(x) > 0.5 || Math.abs(z) > 0.5) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } }
  if (!(x1 > x0) || !(a1 > a0)) return;
  const sx = Math.max(1, (x1 - x0) * V7_HAT_GROW.margin / (a1 - a0)), sz = Math.max(1, (z1 - z0) * V7_HAT_GROW.margin / (b1 - b0)); if (sx === 1 && sz === 1) return;
  const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2, sy = (sx + sz) / 2;
  for (let i = 0; i < P.count; i++) P.setXYZ(i, ca + (P.getX(i) - ca) * sx, ymin + (P.getY(i) - ymin) * sy, cb + (P.getZ(i) - cb) * sz);
  P.needsUpdate = true; geo.computeBoundingSphere();
}
// [v123] BANKSY on Raul's crown: "Looks good, doesn't fit on head". Same design, re-seated per body: the ermine rim is scaled to the
// head + hair cross-section at brow / ear height (bind space) and dropped there; the hair inside the crown is hidden (the velvet cap closes it).
export const CROWN_FIT = { brow: 0.075, snug: 1.02, drop: 0.012 };
function fitCrown(geo, p) {
  const body = p.atlasMeshes[0].geometry.attributes.position, eyeY = p.warp?.a5?.[2] ?? 1.05, Y = eyeY + CROWN_FIT.brow;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < body.count; i++) { const y = body.getY(i); if (y < Y - 0.012 || y > Y + 0.012) continue; const x = body.getX(i), z = body.getZ(i);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  if (!(x1 > x0)) return null;
  const P = geo.attributes.position; let ymin = 1e9; for (let i = 0; i < P.count; i++) ymin = Math.min(ymin, P.getY(i));
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let i = 0; i < P.count; i++) { if (P.getY(i) > ymin + 0.03) continue; a0 = Math.min(a0, P.getX(i)); a1 = Math.max(a1, P.getX(i)); b0 = Math.min(b0, P.getZ(i)); b1 = Math.max(b1, P.getZ(i)); }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rx = (x1 - x0) / 2, rz = (z1 - z0) / 2, ca = (a0 + a1) / 2, cb = (b0 + b1) / 2;
  const sx = rx * CROWN_FIT.snug / ((a1 - a0) / 2), sz = rz * CROWN_FIT.snug / ((b1 - b0) / 2), sy = (sx + sz) / 2;
  for (let i = 0; i < P.count; i++) P.setXYZ(i, cx + (P.getX(i) - ca) * sx, Y - CROWN_FIT.drop + (P.getY(i) - ymin) * sy, cz + (P.getZ(i) - cb) * sz);
  P.needsUpdate = true; geo.computeBoundingSphere();
  return [{ raw: 1, ell: [cx, cz, rx * 0.97, rz * 0.97], y0: Y + 0.02, tints: ['hair'], rim: Y - CROWN_FIT.drop }];
}
// [v143] the hair round the crown's ermine rim (phone: black strands through the white fur, the female's long hair over it at the side /
// back; High: dark specks on the fur): every hair vertex from the rim's bottom up is drawn in inside the rim and pressed down into the band,
// and just below the rim the hair is eased in to the rim's line, so the fur sits on the hair instead of in it. Bind space, per pirate copy.
export const CROWN_TUCK = { r: 0.86, squash: 0.3, fall: { hi: 0.045, lo: 0.12 } };
function crownTuck(h, p) {
  const [cx, cz, rx, rz] = h[0].ell; return { tuck: 1, cx, cz, rx: rx / 0.97, rz: rz / 0.97, y0: h[0].rim, fall: CROWN_TUCK.fall[p.lod === 'lo' ? 'lo' : 'hi'] };
}
function tuckHair(P, T, F, iH) {
  for (let i = 0; i < P.count; i++) { const t = T ? Math.round(T.getX(i)) : 0, y = P.getY(i); if (t !== iH && t !== -1 && !(t === 0 && y > F.y0)) continue; if (y < F.y0 - F.fall) continue;   // hair + painted strands / ties round it (+ scalp skin above the rim: Low's forehead spikes)
    const dx = P.getX(i) - F.cx, dz = P.getZ(i) - F.cz, r = Math.sqrt((dx / F.rx) ** 2 + (dz / F.rz) ** 2);
    const a = Math.min(1, (y - (F.y0 - F.fall)) / F.fall), lim = CROWN_TUCK.r + (1 - a * a * (3 - 2 * a)) * 0.6;   // the limit closes in smoothly to the rim
    if (t === -1 && r > 1.6) continue; if (r > lim) { const k = lim / r; P.setX(i, F.cx + dx * k); P.setZ(i, F.cz + dz * k); }
    if (y > F.y0) P.setY(i, F.y0 + (y - F.y0) * CROWN_TUCK.squash); }
}
// [v123] BANKSY: every skull hat carries the REAL PUMPFUN PIRATES skull (assets/pirates/skull_decal.png, alpha decal). The modelled
// white skull on the hat is found by colour, painted over with the hat felt, and the decal sits on that spot (curved to the surface).
let _skullTex = null,_skullReady;
export function skullTexture() {
  if(_skullTex)return _skullTex;
  _skullReady=new Promise(resolve=>{_skullTex=new THREE.TextureLoader().load('assets/pirates/skull_decal.png',resolve,undefined,()=>resolve(null));});
  _skullTex.colorSpace=THREE.SRGBColorSpace;_skullTex.anisotropy=4;
  return _skullTex;
}
function privateerEmblem(p){
  const body=p.atlasMeshes[0],skeleton=body.skeleton;
  const head=skeleton.bones.findIndex(b=>b.name.replace(/[^a-z0-9]/gi,'').toLowerCase()==='head');
  if(head<0)return null;
  const size=p.female?.92:1, width=.115*size;
  const g=new THREE.PlaneGeometry(width,width);
  g.translate(0,(p.female?1.198:1.157)+.144*size,(p.female?.003:-.018)+.380*size);
  const count=g.attributes.position.count;
  const ids=new Uint16Array(count*4),weights=new Float32Array(count*4);
  for(let i=0;i<count;i++){ids[4*i]=head;weights[4*i]=1;}
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));
  g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  // Same lighting policy as the existing skullDecal path: do not introduce
  // a full-bright new crest on a real nighttime world avatar.
  const low=p.lod==='lo'||!!p.forCrew, lit=worldWardrobeLit(p,ITEM_BY_ID.privateer_skull);
  const Mat=low?(lit?THREE.MeshLambertMaterial:THREE.MeshBasicMaterial):THREE.MeshToonMaterial;
  const mat=new Mat({name:'skull_decal',map:skullTexture(),alphaTest:.4,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,...(low?{}:{gradientMap:gradient()})});
  // Ordinary crest must use the same world-light hook as existing Low deck clothing.
  // The tag is local to this real logo; independent studio/borrowed previews stay unchanged.
  mat.userData.deckLitCrest=true;
  const mesh=new THREE.SkinnedMesh(g,mat);
  mesh.name='skull_decal';mesh.frustumCulled=false;
  mesh.userData.skullDecal=mesh.userData.privateerEmblem=true;
  body.parent.add(mesh);mesh.bind(skeleton,body.bindMatrix);
  return mesh;
}

export function skullTextureReady(){skullTexture();return _skullReady;}
export const SKULL = { size: 0.075, lift: 0.004 };   // ~9-10 cm in game (the figure is drawn 1.25x the bind size)
export function skullDecal(geo, skel, body, low, opt = {}) {
  const P = geo.attributes.position, C = geo.attributes.color, N = geo.attributes.normal, n = P.count;
  const white = (i) => C && C.getX(i) > 0.78 && C.getY(i) > 0.72 && C.getZ(i) > 0.6 && C.getX(i) - C.getZ(i) < 0.25;   // cream / white (not gold trim)
  let y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { y0 = Math.min(y0, P.getY(i)); y1 = Math.max(y1, P.getY(i)); }
  // the spot: the modelled skull (cream cluster on the front centre line), else the front-most centre point at 55% of the hat height
  const ctr = new THREE.Vector3(); let zmax = -1e9, cnt = 0;
  for (let i = 0; i < n; i++) if (white(i) && !opt.geometric && Math.abs(P.getX(i)) < 0.05 && P.getZ(i) > 0) zmax = Math.max(zmax, P.getZ(i));
  if (zmax > -1e9) { for (let i = 0; i < n; i++) if (white(i) && Math.abs(P.getX(i)) < 0.05 && P.getZ(i) > zmax - 0.03) { ctr.x += P.getX(i); ctr.y += P.getY(i); ctr.z += P.getZ(i); cnt++; } ctr.divideScalar(cnt); }
  else { const yt = y0 + (y1 - y0) * (opt.at ?? 0.55); let best = -1; for (let i = 0; i < n; i++) if (Math.abs(P.getX(i)) < 0.02 && Math.abs(P.getY(i) - yt) < 0.03 && (best < 0 || P.getZ(i) > P.getZ(best))) best = i;
    if (best < 0) return null; ctr.set(0, P.getY(best), P.getZ(best)); }
  ctr.x = 0;
  const size = SKULL.size * (opt.scale || 1), R = size * 0.9;
  // facing: the surface normal round the spot, kept mostly forward
  const nn = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { v.set(P.getX(i), P.getY(i), P.getZ(i)); if (v.distanceTo(ctr) < R && N && N.getZ(i) > 0.2) nn.add(new THREE.Vector3(N.getX(i), N.getY(i), N.getZ(i))); }
  if (nn.lengthSq() < 1e-6) nn.set(0, 0, 1); nn.normalize(); nn.y = Math.max(-0.35, Math.min(0.35, nn.y)); nn.x = 0; nn.normalize();
  // paint the old modelled skull with the felt round it, so only the real logo shows
  if (C && zmax > -1e9) { const near = [], S = []; for (let i = 0; i < n; i++) { v.set(P.getX(i), P.getY(i), P.getZ(i)); const d = v.distanceTo(ctr); if (d > 0.16 || P.getZ(i) < ctr.z - 0.12) continue; const lit = C.getX(i) + C.getY(i) + C.getZ(i) > 0.6; if (white(i) || (opt.gold && lit && d < 0.11 && P.getZ(i) > ctr.z - 0.06)) S.push(i); else if (!opt.gold || !lit) near.push(i); }
    if (near.length) { const ch = [0, 1, 2].map((k) => near.map((i) => C.getComponent(i, k)).sort((x, y) => x - y)[near.length >> 1]); const c2 = C.clone(); for (const i of S) c2.setXYZ(i, ch[0], ch[1], ch[2]); geo.setAttribute('color', c2); } }
  // 6 x 6 grid on the plane, each point lifted just above the hat surface under it (never sunk, never floating far)
  const up = new THREE.Vector3(0, 1, 0).addScaledVector(nn, -nn.y).normalize(), rt = new THREE.Vector3().crossVectors(up, nn).normalize(), G = 6, pos = [], uv = [], idx = [], si = [], sw = [];
  const cand = []; for (let i = 0; i < n; i++) { v.set(P.getX(i), P.getY(i), P.getZ(i)); if (v.distanceTo(ctr) < size * 1.2) cand.push(i); }
  const SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight, q = new THREE.Vector3(); let anchor = cand[0] ?? 0;
  for (let a = 0; a <= G; a++) for (let b = 0; b <= G; b++) {
    const u = a / G, w = b / G; q.copy(ctr).addScaledVector(rt, (u - 0.5) * size).addScaledVector(up, (w - 0.5) * size);
    let d = -1e9; for (const i of cand) { v.set(P.getX(i), P.getY(i), P.getZ(i)).sub(q); const lat = v.clone().addScaledVector(nn, -v.dot(nn)).length(); if (lat < (low ? 0.03 : 0.012)) d = Math.max(d, v.dot(nn)); }
    if (d > -1e9 && d < 0.06) q.addScaledVector(nn, d);
    q.addScaledVector(nn, low ? SKULL.lift * 4 : SKULL.lift); pos.push(q.x, q.y, q.z); uv.push(u, w);
  }
  for (let i = 0; i < (G + 1) * (G + 1); i++) for (let k = 0; k < 4; k++) { si.push(SI.getComponent(anchor, k)); sw.push(SW.getComponent(anchor, k)); }
  for (let a = 0; a < G; a++) for (let b = 0; b < G; b++) { const i0 = a * (G + 1) + b, i1 = i0 + G + 1; idx.push(i0, i1, i0 + 1, i0 + 1, i1, i1 + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx); g.computeVertexNormals();
  const mat = low ? new (opt.worldLit?THREE.MeshLambertMaterial:THREE.MeshBasicMaterial)({ name: 'skull_decal', map: skullTexture(), alphaTest: 0.5, side: THREE.DoubleSide })
    : new THREE.MeshToonMaterial({ name: 'skull_decal', map: skullTexture(), alphaTest: 0.5, side: THREE.DoubleSide, gradientMap: gradient() });
  const m = new THREE.SkinnedMesh(g, mat); m.name = 'skull_decal'; m.frustumCulled = false; m.userData.skullDecal = true;
  body.parent.add(m); m.bind(skel, body.bindMatrix); return m;
}
// [v124] BANKSY: hair spikes poked through the bicorne / bandana. The v5 head is one shell (no hiding), so under a hat the hair above
// the hat's inner seat is squashed down into it (per pirate copy of the positions; the base mesh is untouched)
function hatFlatten(geo) {
  const P = geo.attributes.position; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y0 = 1e9;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ex = (x1 - x0) / 2, ez = (z1 - z0) / 2;
  for (let i = 0; i < P.count; i++) if (P.getZ(i) > cz + ez * 0.3 && Math.abs(P.getX(i) - cx) < ex * 0.3) y0 = Math.min(y0, P.getY(i));   // the seat: the hat's front rim (forehead)
  return { cx, cz, ex: ex * 0.95, ez: ez * 0.95, y: y0 + 0.03, k: 0.2 };
}

// [v645] BANKSY t2878u: the gold crown's inside should be the pirate's REAL hair, not a flat hair-coloured velvet cap.
// Drop the velvet cap (accent tris) so the skull-top hair shows through; on her older crown also drop the cap's black ink
// (the toon outline of the cap, including the inner lip inside the opening). If a gap remains under the rim, a shallow
// hair-textured pad (the body's own hair material + hair-region UVs, so dye and locked NFT hair follow, the hair mesh
// itself is untouched) is parented to the head bone and sits just above the bun, filling out to the inner gold band.
// [v646] A bare skin wedge at his front hairline (the part between the front crown points, just above the band) gets a
// small hair-textured patch, same material / UVs / head-bone parent, only while the gold crown is on. The NFT hair mesh is not edited.
function openGoldCrown(p, it) {
  const o = it.obj; if (!o?.isMesh) return; const g = o.geometry, T = g.attributes._tint, C = g.attributes.color, P = g.attributes.position, I = g.index; if (!P || !I) return;
  const acc = (i) => T && Math.round(T.getX(i)) === 3, dark = (i) => C && (C.getX(i) + C.getY(i) + C.getZ(i) < 0.2);
  const gold = (i) => C && C.getX(i) > 0.45 && C.getY(i) > 0.2 && !dark(i) && !acc(i);
  const rs = [];
  for (let i = 0; i < P.count; i++) { if (!gold(i)) continue; const r = Math.hypot(P.getX(i), P.getZ(i)); if (r >= 0.08) rs.push(r); }
  rs.sort((a, b) => a - b);
  const rIn = rs.length ? rs[Math.min(rs.length - 1, Math.floor(rs.length * 0.08))] : 1e9;
  const src = I.array || I, out = [];
  for (let i = 0; i < src.length; i += 3) {
    const a = src[i], b = src[i + 1], c = src[i + 2];
    if ((acc(a) ? 1 : 0) + (acc(b) ? 1 : 0) + (acc(c) ? 1 : 0) >= 2) continue;
    if ((dark(a) ? 1 : 0) + (dark(b) ? 1 : 0) + (dark(c) ? 1 : 0) >= 2) {
      const r = (Math.hypot(P.getX(a), P.getZ(a)) + Math.hypot(P.getX(b), P.getZ(b)) + Math.hypot(P.getX(c), P.getZ(c))) / 3, y = (P.getY(a) + P.getY(b) + P.getY(c)) / 3;
      if (r < 0.18 && y > 1.33) continue;
      if (rIn < 0.5 && r < rIn + 0.012 && y > 1.22) continue;
    }
    out.push(a, b, c);
  }
  g.setIndex(out); g.computeBoundingSphere();
  const pad = crownHairPad(p, o), cap = crownHairCap(p, o);
  if (pad || cap) it.hairPad = pad || cap;
}
function crownHairAttach(p, geo, name) {
  const body = p.atlasMeshes?.[0], skel = body?.skeleton; if (!body || !skel) return null;
  const names = skel.bones.map((b) => b.name.replace(/[^A-Za-z0-9]/g, '').toLowerCase()), iH = names.indexOf('head'); if (iH < 0) return null;
  const mat = body.material.clone(); mat.side = THREE.FrontSide; mat.onBeforeCompile = body.material.onBeforeCompile; mat.customProgramCacheKey = body.material.customProgramCacheKey;
  Object.assign(mat, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  if (p._solidHair) {
    // Its triangles face down. Also show the lit surface when seen from above.
    mat.side = THREE.DoubleSide;
    // The crown pad is entirely hair. Its projected UVs cross unrelated atlas islands.
    const n = geo.getAttribute('position').count;
    geo.setAttribute('_hairCover', new THREE.BufferAttribute(new Uint8Array(n).fill(255), 1, true));
    if (p._plaitFlow) geo.setAttribute('_v8Plait', new THREE.BufferAttribute(new Uint8Array(n), 1, true));
  }
  const mesh = new THREE.Mesh(geo, mat); mesh.name = name; mesh.frustumCulled = false;
  let holder = skel.bones[iH].children.find((c) => c.name === 'crown_hair_pad');
  if (!holder) {
    holder = new THREE.Group(); holder.name = 'crown_hair_pad'; holder.matrixAutoUpdate = false;
    holder.matrix.copy(skel.boneInverses[iH]).multiply(body.bindMatrix);
    skel.bones[iH].add(holder);
  }
  holder.add(mesh); return holder;
}
function crownHairPad(p, crown) {
  // The V7 female scalp is already closed and fills the fitted band.
  // Its older flat annulus draws above the hair between the gold points.
  if (p.v7 && p.female) return null;
  if (!p.female) return null;   // his skull-top hair already fills the opened cap
  const body = p.atlasMeshes?.[0], skel = body?.skeleton, P = crown.geometry.attributes.position, C = crown.geometry.attributes.color, T = crown.geometry.attributes._tint; if (!body || !skel || !P) return null;
  const acc = (i) => T && Math.round(T.getX(i)) === 3, dark = (i) => C && (C.getX(i) + C.getY(i) + C.getZ(i) < 0.2);
  const gold = (i) => C && C.getX(i) > 0.45 && C.getY(i) > 0.2 && !dark(i) && !acc(i);
  const rs = []; let cx = 0, cz = 0, nC = 0;
  for (let i = 0; i < P.count; i++) {
    if (C && !gold(i)) continue;
    const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z); if (r < 0.08) continue;
    cx += x; cz += z; nC++; rs.push(r);
  }
  if (!nC) return null; cx /= nC; cz /= nC; rs.sort((a, b) => a - b);
  const rIn = rs[Math.min(rs.length - 1, Math.floor(rs.length * 0.08))];
  if (!(rIn < 0.5)) return null;
  const iHair = TINTS.indexOf('hair');
  let hairY = -1e9, u0 = 1, u1 = 0, v0 = 1, v1 = 0, nU = 0;
  for (const m of p.atlasMeshes) {
    const G = m.geometry, Tt = G.attributes._tint, U = G.attributes.uv, Q = G.attributes.position; if (!Tt || !Q) continue;
    for (let i = 0; i < Tt.count; i++) {
      if (Math.round(Tt.getX(i)) !== iHair) continue;
      const y = Q.getY(i), r = Math.hypot(Q.getX(i) - cx, Q.getZ(i) - cz); if (y < 1.15) continue;
      if (r < rIn) hairY = Math.max(hairY, y);
      if (U && r < rIn) { const u = U.getX(i), v = U.getY(i); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); nU++; }
    }
  }
  let hairR = 0;
  for (const m of p.atlasMeshes) {
    const G = m.geometry, Tt = G.attributes._tint, Q = G.attributes.position; if (!Tt || !Q) continue;
    for (let i = 0; i < Tt.count; i++) {
      if (Math.round(Tt.getX(i)) !== iHair) continue;
      const y = Q.getY(i), r = Math.hypot(Q.getX(i) - cx, Q.getZ(i) - cz);
      if (r < rIn && y > hairY - 0.04) hairR = Math.max(hairR, r);
    }
  }
  if (!(hairY > 1) || !nU || rIn - hairR < 0.02) return null;
  // Flat pad at bun-top height (not up at the crown points) so it fills the annulus around the bun and occludes the inner band lip from above.
  const rOut = rIn * 0.995, rInn = Math.max(0.04, Math.min(hairR * 0.7, rOut - 0.03)), y0 = hairY + 0.002, y1 = hairY + 0.01;
  const uu0 = u0 + (u1 - u0) * 0.15, uu1 = u1 - (u1 - u0) * 0.15, vv0 = v0 + (v1 - v0) * 0.15, vv1 = v1 - (v1 - v0) * 0.15;
  const segs = 28, pos = [], uv = [], idx = [];
  const vert = (x, y, z, u, v) => { pos.push(x, y, z); uv.push(u, v); };
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, a = t * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    const u = uu0 + (uu1 - uu0) * (0.5 + 0.5 * ca), v = vv0 + (vv1 - vv0) * (0.5 + 0.5 * sa);
    vert(cx + rInn * ca, y0, cz + rInn * sa, u, v);
    vert(cx + rOut * ca, y1, cz + rOut * sa, u, v);
  }
  for (let i = 0; i < segs; i++) { const i0 = i * 2, i1 = i0 + 2; idx.push(i0, i0 + 1, i1, i1, i0 + 1, i1 + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  return crownHairAttach(p, geo, 'crown_hair_pad');
}
// Exact densest square in the crown's sampled hair UVs. The old nested
// scan compared every source hair vertex with every other one on each
// equip (including identical UVs). Sweep by U and count active V values
// with a Fenwick tree. Preserve strict original .02 comparisons and the
// earliest source vertex on ties, including repeated UVs.
export function densestHairUV(uvs) {
  if(!uvs.length)return null;
  const eps=.02;
  if(uvs.some(q=>!Number.isFinite(q[0])||!Number.isFinite(q[1]))){
    let best=uvs[0],bestN=-1;
    for(const q of uvs){let n=0;for(const w of uvs)if(Math.abs(w[0]-q[0])<eps&&Math.abs(w[1]-q[1])<eps)n++;
      if(n>bestN){bestN=n;best=q;}}
    return best;
  }
  const ys=[...new Set(uvs.map(q=>q[1]))].sort((a,b)=>a-b);
  const ranks=new Map(ys.map((v,i)=>[v,i+1]));
  const ordered=uvs.map((q,i)=>({q,i,r:ranks.get(q[1])})).sort((a,b)=>a.q[0]-b.q[0]);
  const tree=new Int32Array(ys.length+1);
  const add=(i,v)=>{for(;i<tree.length;i+=i&-i)tree[i]+=v;};
  const prefix=i=>{let n=0;for(;i>0;i-=i&-i)n+=tree[i];return n;};
  const first=pred=>{let lo=0,hi=ys.length;while(lo<hi){const mid=(lo+hi)>>>1;if(pred(ys[mid]))hi=mid;else lo=mid+1;}return lo;};
  let left=0,right=0,best=0,bestN=-1;
  for(const item of ordered){
    const [u,v]=item.q;
    while(right<ordered.length&&ordered[right].q[0]-u<eps)add(ordered[right++].r,1);
    while(left<right&&u-ordered[left].q[0]>=eps)add(ordered[left++].r,-1);
    const low=first(y=>v-y<eps),high=first(y=>y-v>=eps);
    const n=prefix(high)-prefix(low);
    if(n>bestN||(n===bestN&&item.i<best)){bestN=n;best=item.i;}
  }
  return uvs[best];
}
function crownHairCap(p, crown) {
  // Women already have a bun pad under the rim; a lid would flatten the bun from above.
  if (p.female) return null;
  // Hair-textured lid that fills the whole interior of the gold crown: just inside the
  // band, from the band top up under the skull-top hair. Covers the skin V (forehead
  // seen over the band) and every gap between points, without painting the face below the band.
  const body = p.atlasMeshes?.[0], skel = body?.skeleton, P = crown.geometry.attributes.position, C = crown.geometry.attributes.color, T = crown.geometry.attributes._tint; if (!body || !skel || !P) return null;
  const acc = (i) => T && Math.round(T.getX(i)) === 3, dark = (i) => C && (C.getX(i) + C.getY(i) + C.getZ(i) < 0.2);
  const gold = (i) => C && C.getX(i) > 0.45 && C.getY(i) > 0.2 && !dark(i) && !acc(i);
  const goldV = [];
  for (let i = 0; i < P.count; i++) {
    if (C && !gold(i)) continue;
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = Math.hypot(x, z);
    if (r >= 0.08) goldV.push({ x, y, z, r });
  }
  if (goldV.length < 8) return null;
  const rsAll = goldV.map((v) => v.r).sort((a, b) => a - b), rIn = rsAll[Math.min(rsAll.length - 1, Math.floor(rsAll.length * 0.08))];
  if (!(rIn < 0.5)) return null;
  // Top of the horizontal band (not the points): front gold below the point tips, high percentile of that cluster.
  const front = goldV.filter((v) => v.z > 0.06 && v.r >= rIn * 0.85 && Math.abs(v.x) < rIn * 0.55);
  const yFront = front.map((v) => v.y).sort((a, b) => a - b);
  if (yFront.length < 8) return null;
  const yMed = yFront[Math.floor(yFront.length * 0.50)];
  const band = front.filter((v) => v.y < yMed + 0.07).map((v) => v.y).sort((a, b) => a - b);
  const yBand = (band.length >= 8 ? band : yFront)[Math.min((band.length >= 8 ? band : yFront).length - 1, Math.floor((band.length >= 8 ? band : yFront).length * 0.88))];
  const iHair = TINTS.indexOf('hair');
  let yHairTop = -1e9, u0 = 1, u1 = 0, v0 = 1, v1 = 0, nU = 0;
  const uvs = [];
  for (const m of p.atlasMeshes) {
    const G = m.geometry, Tt = G.attributes._tint, U = G.attributes.uv, Q = G.attributes.position; if (!Tt || !Q) continue;
    for (let i = 0; i < Tt.count; i++) {
      if (Math.round(Tt.getX(i)) !== iHair) continue;
      const y = Q.getY(i), r = Math.hypot(Q.getX(i), Q.getZ(i));
      if (y > yBand && r < rIn) yHairTop = Math.max(yHairTop, y);
      if (U && y > yBand - 0.02 && r < rIn * 1.1) uvs.push([U.getX(i), U.getY(i)]);
    }
  }
  if (uvs.length) {
    // Tight window in one hair-UV island so the v7 tint mask stays green (a large bbox crosses skin).
    const best = densestHairUV(uvs);
    const use = uvs.filter((q) => Math.abs(q[0] - best[0]) < 0.015 && Math.abs(q[1] - best[1]) < 0.015);
    const pool = use.length >= 4 ? use : uvs;
    for (const q of pool) { u0 = Math.min(u0, q[0]); u1 = Math.max(u1, q[0]); v0 = Math.min(v0, q[1]); v1 = Math.max(v1, q[1]); nU++; }
    if (u1 - u0 > 0.03) { const mid = (u0 + u1) / 2; u0 = mid - 0.015; u1 = mid + 0.015; }
    if (v1 - v0 > 0.03) { const mid = (v0 + v1) / 2; v0 = mid - 0.015; v1 = mid + 0.015; }
  }
  if (!nU) return null;
  // Rim sits slightly below the band's top lip (hidden by the gold, low enough to catch
  // high-front rays that otherwise slip under the lid and hit the forehead in the V).
  // A flat apron near the rim fills the V; the surface only rises under the hair in the center.
  const rRim = rIn * 1.00, yRim = yBand - 0.034;
  const yTop = Math.max(yRim + 0.05, Math.min(yHairTop > 1 ? yHairTop - 0.055 : yRim + 0.09, yRim + 0.10));
  const uu0 = u0, uu1 = u1, vv0 = v0, vv1 = v1;
  const rings = 14, segs = 36, pos = [], uv = [], idx = [];
  for (let j = 0; j <= rings; j++) {
    const tr = j / rings, r = rRim * (1 - tr), t = r / rRim, apron = t < 0.42 ? 0 : (t - 0.42) / 0.58;
    const y = yRim + (yTop - yRim) * (1 - apron) * (1 - apron);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, a = t * Math.PI * 2;
      const x = r * Math.cos(a), z = r * Math.sin(a);
      let yy = y;
      if (r > rRim * 0.30 && z > 0) {
        const fwd = z / Math.max(r, 1e-6);
        const rim = Math.min(1, (r - rRim * 0.30) / (rRim * 0.70));
        yy -= 0.014 * fwd * fwd * rim;
      }
      // Tile a hair-only island so the lid reads as strands, not one smeared blotch.
      const tu = (Math.atan2(x, z) / (Math.PI * 2) + 1) % 1, tv = tr;
      pos.push(x, yy, z);
      uv.push(uu0 + (uu1 - uu0) * ((tu * 8) % 1), vv0 + (vv1 - vv0) * ((tv * 5) % 1));
    }
  }
  const row = segs + 1;
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const holder = crownHairAttach(p, geo, 'crown_hair_cap');
  const mesh = holder && holder.children.find((o) => o.name === 'crown_hair_cap');
  if (mesh) {
    mesh.material.side = THREE.DoubleSide;
    mesh.material.polygonOffset = true;
    mesh.material.polygonOffsetFactor = -2;
    mesh.material.polygonOffsetUnits = -2;
  }
  return holder;
}
function crownHairlinePad(p, crown) { return crownHairCap(p, crown); }

function drop(it) {
  const owned = it.obj?.userData;
  owned?.releaseCabinSeatCloth?.();
  if (owned?.nativeHookWrist || owned?.fittedLimb || owned?.fittedHeadwear || owned?.fittedFace || owned?.deckSandalCut) {
    it.obj.geometry.dispose();
    it.decal?.geometry?.dispose();
  }
  if (it.nativeCut || it.obj?.userData.capeFit !== undefined) {
    if(it.decal?.userData.privateerEmblem)it.decal.geometry.dispose();
    const geo = it.obj.geometry;
    // The dyed colour belongs to this top, the rest lives in the pattern cache.
    if (!geo.userData.sharedTop && it.obj.userData.capeFit === undefined) {
      if (geo.userData.basePos) geo.setAttribute('position',geo.userData.basePos);
    } else {
      for (const name of Object.keys(geo.attributes)) if (name !== 'color') geo.deleteAttribute(name);
      geo.setIndex(null);
    }
    geo.dispose();
  }
  it.hairPad?.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
  for (const ob of [it.obj, it.decal, it.hairPad]) { if (!ob) continue; ob.parent?.remove(ob); ob.traverse((o) => { if (o.isMesh) { if (!o.userData.keepMat) o.material.dispose(); } }); } it.mixer?.stopAllAction(); }
// A newly built crew template stays off scene until its whole outfit is
// ready. Rebuild body coverage once for the final set of clothes. Each
// wearer has an independent batch. Live wardrobe changes remain immediate.
const crewFits = new WeakMap();
export async function fitCrewTemplate(p, dress) {
  if (crewFits.has(p)) return dress();
  const fit = {dirty:false};
  crewFits.set(p,fit);
  try { return await dress(); }
  finally {
    crewFits.delete(p);
    if (fit.dirty) applyHide(p);
  }
}
// These head-bound pieces have no clothing masks or hair displacement.
// Changing them must not rebuild the body, braid, pants and boot indices.
function updateCoverage(p, slot) {
  if (p.v7 && ['eyes','ears','teeth','beard','treasureRing','treasureNecklace'].includes(slot)) return;
  const fit = crewFits.get(p);
  if (fit) fit.dirty = true;
  else applyHide(p);
}
export async function equip(p, id, opts = {}) {
  const def = ITEM_BY_ID[id]; if (!def) throw new Error('unknown item ' + id);
  p._eqTok ||= {};
  const tok = (p._eqTok[def.slot] = {});
  await p.ready;
  if (p._eqTok[def.slot] !== tok) return null;
  p.items ||= {};
  const it = await build(p, def, opts);
  if (p._eqTok[def.slot] !== tok) { drop(it); return null; }   // a newer selection won while loading
  if (p.v7 && p.female && def.id === 'crown') it.obj?.traverse?.((o) => { if (o.isMesh && o.geometry?.attributes.position) { o.geometry = o.geometry.clone(); v7GrowHat(o.geometry, p); } });   // [v362] BANKSY t1920u: her hair poked out the crown's sides
  if (p.v7 && def.slot === 'head' && !def.privateer) fitHeadwear(p, id, it.obj, p.atlasMeshes[0], it.decal);
  if (def.id === 'crown') openGoldCrown(p, it);
  if (p.v7 && !p.forCrew && !it.obj?.userData.fittedLimb && /^(hand|leg)/.test(def.slot)) {
    const cuts = fitLimbs(p, id, it.obj, p.atlasMeshes[0]);
    if (cuts) it.v5hide = cuts;
  }
  if (p.v7 && ['ears', 'teeth', 'beard'].includes(def.slot)) fitFace(p, id, it.obj, p.atlasMeshes[0]);
  if (def.slot==='beard' && p._maleMotion) fitMovingBeard(it.obj,id,p._maleMotion);
  if(p.v9&&it.obj)it.obj.userData.characterVersion=9;
  finishUltraWardrobe(p,def,it.obj?.material,skullTexture);
  // Full detail uses the existing cloth shader. Reduced rigs and baked crew
  // draw the very same artwork through the existing crew decal slot.
  if (id==='privateer_skull' && !it.obj.material.userData.wardrobeUltra)
    it.decal=privateerEmblem(p);
  if(worldWardrobeLit(p,def)){
    it.obj?.traverse(o=>{if(o.isMesh){worldWardrobeReadFloor(o.material);compactMappedHeadProgram(p,def,o.material,o);}});
    if(it.decal?.material)worldWardrobeReadFloor(it.decal.material);
  }
  if (p.items[def.slot]) drop(p.items[def.slot]);
  p.items[def.slot] = { id, hide: def.hide, paint: def.paint, ...it, v5hide: def.v5 ? (it.v5hide || def.v5hide) : null };
  updateCoverage(p, def.slot);
  return it.obj;
}
export function unequip(p, slotOrId) {
  const slot = ITEM_SLOTS.includes(slotOrId) ? slotOrId : ITEM_BY_ID[slotOrId]?.slot; if (!slot) return;
  if (p._eqTok) delete p._eqTok[slot];
  if (!p.items?.[slot]) return;
  drop(p.items[slot]); delete p.items[slot]; updateCoverage(p, slot);
}
export const equipped = (p) => Object.fromEntries(Object.entries(p.items || {}).map(([s, it]) => [s, it.id]));
export const equipAll = (p, ids, opts) => Promise.all(ids.map((id) => equip(p, id, opts)));
