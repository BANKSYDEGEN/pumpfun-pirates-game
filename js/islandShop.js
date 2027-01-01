import {currentTreasureAccessories,readTreasureAccessories} from './treasureAccessories.js';
import {openTreasureAccessoryDialog,closeTreasureAccessoryDialog} from './treasureAccessoryDialog.js';
import {retailCheckout} from './retailRegistry.js';
import { npcLine, endNpcLine } from './npcSpeech.js';
import { tr, onLanguageChange } from './i18n.js';
import {collectionRows,collectionItem,collectionEligible,parseCollection,canShowPersonalAura,AURA_COLORS,auraPreference,auraProof,setAuraPreference} from './collectionAuthority.js';
import { walletSession } from './pvpSave.js';
import { PILLY_ENABLED } from './features.js';
import { createPetCounter } from './parrotView.js';
import { parrotPreviewEl, isFlyingParrot, releaseParrotPreviews } from './parrotFlight.js';
// [Timothy] PUMPFUN PIRATES · ISLAND SHOP panel. [v102 live, Emerly] the REAL provider comes from js/pvp.js (setShopProvider): every
// buy goes to the `pvp` Edge Function (shop_buy), which checks price, goal, gold and ownership server-side. The mock stays for tests.
// Self-contained 2D panel. Hooks for Raul's on-foot island (js/island/main.js footPrompt -> foot.activate(q) returns q.id):
//   openShop({ vendor: 'shop' | 'stall_red' | 'stall_blue', tab: 'skins' | 'gear', slot?, item? }) -> true if it opened
//   closeShop()            isShopOpen()  (the island's prompt stays hidden while this is true, like its panel.sym)
//   setShopProvider(p)     data source: p.load() / p.buy(kind, id) / p.equip(kind, id) -> Promise<state>. Milestone 1 ships
//                          the MOCK provider only; the real one calls the `pvp` Edge Function (shop_state / shop_buy / shop_equip)
//                          and the SERVER decides every purchase (price, goal, gold, owned): see shop/PLAN.md.
// Events: 'pfp-shop' { open: true|false, vendor } on window. Off on the crypto-free portal builds (itch.io / Newgrounds).
import { gearStoreForSlot, SKIN_ITEMS, GEAR_ITEMS, GEAR_SLOTS, VENDORS, STORE_HIDDEN, CAPTAIN_DEFAULTS, gearKey, goalProgress, fmtGoal, fmtGold, liveGoal, CREW_ITEMS, CREW_SLOT_LABELS, PET_RARITY, WEAPON_ITEMS, SWORD_FREE, MUSKET_FREE, sortByPrice, sortShipSkins, ottoSkinStock, dressChipsFor, accessoryChipsFor, accessorySubchipsFor, isTrimSlot, kitMatchesTrim, trimCategory } from './shopCatalog.js';
import { CREW_LOOK, CREW_DEFAULT, setCrewLoadout, getCrewLoadout, crewGear, crewWearAllowed, crewVisualId, crewDressOwned, playerWornOwned, normalizeGearOwned } from './crewLoadout.js'; // [Timothy] CREW SHOP: the crew's own loadout (gear.crewhat / gear.crewoutfit)
import { goalStats, onGoalStats, goalCardHtml, goalRowsHtml } from './shopGoals.js'; // [Timothy] goal progress (cards, detail, profile)
import { ON_PORTAL } from './config.js';
import { gearThumbEl, gearLive, releaseGearPreviews } from './gearThumbs.js'; // [Timothy] real 3D card art (the v4 pirate wearing the item)
import { chooseHat, getLocalGear, setLocalGear, getLocalColors } from './pirateGear.js';
import { openGearColorPicker, openWardrobePalette, wardrobePalette, wardrobeToneName } from './gearColorPicker.js';

import { FITTING_ART } from './musketFittingArt.js';
import { scopeLensZoom } from './onfoot/tpsMath.js';
import { itemImg } from './inventory/itemArt.js';
import {GUNSMITH_TIER_PARTS,GUNSMITH_ATTACHMENT_PARTS,gunsmithLevelParts} from './gunsmithContract.js';
import { MUSK_TRACKS, MUSK_SKIN, muskKey, muskLevels, setMuskLevels, muskUpgOn, gunAccOn, GUN_ACC, RANK_CAP } from './musketUpgrades.js'; // The walk-in pet counter has exactly two purchases. Management stays in the hull.
function renderPetStore() {
  stopPreview();
  root.classList.add('pets'); root.classList.remove('wardrobe','crewshop');
  const it = GEAR_ITEMS.find(it => it.slot === 'parrot' && it.id === 'parrot_green');
  petCounter ||= createPetCounter(root, { close: closeShop, retry: loadPetBalance, purchase: async () => {
    const visit=shopVisit, source=provider, r=await retailCheckout({shop:'pets',id:'gear:'+gearKey(it),price:it.price,confirm:true},{gear:q=>source.buy('gear',q.item.key,{price:q.unitPrice})});
    if (open && visit===shopVisit && source===provider && view.vendor==='pets') { state=r?.state||state; if (r?.ok) keeperReceipt(visit,source,'pets'); }
    return r;
  }});
  petCounter.update(state,petFailed,it.price);
}
// [Emerly musket-upgrades + gunacc]
import { GUN_ITEMS } from './inventory/catalog.js';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const shopFlag = () => !ON_PORTAL; // [v102] live everywhere except the crypto-free portal builds (itch.io / Newgrounds)

// ---------- MOCK provider (applies the same rules the server will: not owned, goal met, enough gold) ----------
export function mockProvider(seed = {}) {
  const st = {
    source: 'mock', owner: false, gold: 3400,
    stats: { kills: 38, deaths: 6, botKills: 120, harborKills: 412, bossKills: 64, goldEarned: 23450, sqWins: 3, bestStreak: 4 },
    owned: { skins: ['classic', 'blood', 'seagreen', 'midnight'], gear: ['hat:none', 'outfit:shirtless', 'eyes:plain', 'parrot:none', 'hook:none', 'hat:bandana', 'outfit:tank'] },
    equipped: { skin: 'midnight', gear: { ...CAPTAIN_DEFAULTS, hat: 'bandana', eyes: 'plain', ...CREW_DEFAULT } },
    ...seed,
  };
  const clone = () => JSON.parse(JSON.stringify(st));
  const find = (kind, id) => kind === 'skin' ? SKIN_ITEMS.find(i => i.id === id) : [...GEAR_ITEMS, ...CREW_ITEMS, ...WEAPON_ITEMS].find(i => gearKey(i) === id);
  return {
    state: st,
    load: async () => clone(),
    async crewCapeColor(i, k = 'crewcapeColor') { st.equipped.gear[k] = i | 0; return clone(); },   // [v6-store-clothes]
    async buy(kind, id) {
      const it = find(kind, id), list = kind === 'skin' ? st.owned.skins : st.owned.gear;
      if (!it) return { ok: false, error: 'unknown item', state: clone() };
      if (st.owner || list.includes(id)) return { ok: false, error: 'already owned', state: clone() };
      const g = goalProgress(liveGoal(it), st.stats); if (g && !g.done) return { ok: false, error: 'goal not reached', state: clone() };
      if (st.gold < it.price) return { ok: false, error: 'not enough gold', state: clone() };
      st.gold -= it.price; list.push(id); await new Promise(r => setTimeout(r, 250));
      return { ok: true, state: clone() };
    },
    async equip(kind, id) {
      if (kind === 'skin') { if (st.owner || st.owned.skins.includes(id)) st.equipped.skin = id; }
      else {
        const it = find(kind, id), [slot, gid] = id.split(':');
        const ok = st.owner || it?.price === 0 || normalizeGearOwned(st.owned.gear).includes(id) || (it?.crew && crewWearAllowed(crewDressOwned(st), slot, gid, st.owner));
        if (ok) st.equipped.gear[slot] = gid;
      }
      return clone();
    },
  };
}

let provider = null, state = null, open = false, view = { vendor: 'shop', tab: 'skins', slot: 'hat', sel: null }, root = null, skinMod = null;
let confirmReturnFocus = null, shopReturnFocus = null;
let wardrobeToneClose=null, previewStop = null, gridKey = '', filterText = '', filterMode = 'all', newPreview = null;
const stopPreview = () => { previewStop?.(); previewStop = null; };
let physicalCounter = false;
function keeperReceipt(visit, source, vendor) {
  if (physicalCounter && open && visit === shopVisit && source === provider && vendor === view.vendor && state?.source !== 'mock')
    npcLine('keeper', vendor, () => physicalCounter && open && visit === shopVisit && source === provider && view.vendor === vendor && state?.source !== 'mock');
}
let shopVisit = 0, petFailed = false, petBalance = null, petCounter = null;
const disposePetCounter = () => { petCounter?.remove(); petCounter = null; };
export const setShopProvider = (p) => {
  endNpcLine('keeper'); physicalCounter=false; provider = p; state = null; shopVisit++; petBalance = null;
  if (open && view.vendor === 'pets') { disposePetCounter(); petFailed = false; render(); loadPetBalance(); }
};
function loadPetBalance() {
  if (petBalance || !open || view.vendor !== 'pets') return;
  const ticket = shopVisit, src = provider, retry = petFailed;
  petFailed = false;
  if (retry) render();
  const task = Promise.resolve().then(() => src?.load()).catch(() => null).then(st => {
    if (!open || ticket !== shopVisit || view.vendor !== 'pets' || src !== provider) return;
    // Catalog art and price are local. Only an actual provider balance enables Buy.
    state = st && typeof st.gold === 'number' && Number.isFinite(st.gold) && st.gold >= 0 ? st : null;
    petFailed = !state; render();
  }).finally(() => { if (petBalance === task) petBalance = null; });
  petBalance = task;
}
export const getShopProvider = () => provider; // [dock-skin] the berth skin picker equips through the same provider
export const isShopOpen = () => open;
// [Timothy] the Solo / Squads split for DIAMOND: the provider's state.modes if it has one, else js/shopGoals.js (the server's
// shop view once it carries `modes`, else this device's display-only counter). Re-draw when a server view lands while open.
const modesNow = () => state?.modes || goalStats().modes;
onGoalStats(() => { if (open && state) render(); });

// ---------- previews ----------
const SKIN_FALLBACK = { classic: ['#2b1d14', '#161616', '#ffcd77'], blood: ['#3a1a14', '#c4161c', '#ffcd77'], seagreen: ['#3a2a1c', '#0d1610', '#4ee37a'], midnight: ['#141414', '#0b0b0b', '#c9d4e0'],
  coral: ['#2f5a52', '#ff8c75', '#ffb3a3'], storm: ['#4a5058', '#dfe6ee', '#9fdcff'], kraken: ['#3a2440', '#1c1028', '#b07cff'], commodore: ['#3b2a1a', '#e8e2d4', '#ffcd77'],
  golden: ['#b8862b', '#ffd46b', '#fff1b0'], ghost: ['#24302a', 'rgba(140,255,190,.55)', '#5cff8f'], admiral: ['#f2f2f2', '#ffffff', '#ffcd77'], flaming: ['#231612', '#c23a0e', '#ff8a2a'], diamond: ['#22309a', '#3d5cd0', '#8fc8ff'] };
function skinThumb(id) {
  try { if (skinMod) { const c = skinMod.skinSwatch(skinMod.pvpSkin(id), 150, 76); c.classList.add('ishop-sw'); return c; } } catch {}
  const [h, s, t] = SKIN_FALLBACK[id] || SKIN_FALLBACK.classic, d = document.createElement('div'); d.className = 'ishop-sw';
  d.innerHTML = `<svg viewBox="0 0 150 76"><rect width="150" height="76" fill="#0e1a20"/><rect x="45" y="4" width="60" height="42" fill="${s}"/><rect x="45" y="2" width="60" height="3" fill="${t}"/><path d="M9 47H141L120 72H30Z" fill="${h}" stroke="#161616" stroke-width="2"/><rect x="9" y="45" width="132" height="3" fill="${t}"/></svg>`;
  return d;
}
const COLS = { coat: '#c4161c', accent: '#ffcd77' };
function svgThumb(it) { // the painted fallback (only shown until the real render / pre-baked PNG is in)
  const t = it.tint || {}, c1 = t.body || t.metal || (t.cloth ? COLS.coat : '#161616'), a = '#ffcd77';
  const art = {
    hat: { none: `<circle cx="50" cy="44" r="18" fill="#d9a074"/><text x="50" y="82" text-anchor="middle" font-size="12" fill="#fff8">bare head</text>`,
      elf_hat: `<circle cx="50" cy="55" r="18" fill="#d9a074"/><path d="M29 46Q39 22 75 16L66 29Q56 38 72 47Z" fill="#307c43" stroke="#e1c173" stroke-width="2"/><path d="M28 47L36 52L45 46L52 53L62 46L71 51L74 44" fill="#b62c26"/><circle cx="75" cy="16" r="4" fill="#eac46e"/>`,
      santa_hat: `<circle cx="50" cy="55" r="18" fill="#d9a074"/><path d="M27 46Q31 8 69 27Q64 37 74 38L76 44L31 51Z" fill="#b52a29"/><rect x="27" y="44" width="47" height="8" rx="4" fill="#e8ebdf"/><circle cx="75" cy="43" r="5" fill="#e8ebdf"/>`,
      bandana: `<circle cx="50" cy="48" r="18" fill="#d9a074"/><path d="M30 44Q50 18 70 44Z" fill="${COLS.coat}"/><path d="M68 40l14 6-12 4z" fill="${COLS.coat}"/>`,
      tricorn: `<circle cx="50" cy="52" r="17" fill="#d9a074"/><path d="M18 40L50 22 82 40 50 46Z" fill="#161616"/><path d="M22 40L50 44 78 40" stroke="${a}" stroke-width="3" fill="none"/>`,
      bicorne: `<circle cx="50" cy="54" r="16" fill="#d9a074"/><path d="M14 42Q50 0 86 42Q50 34 14 42Z" fill="#161616"/><path d="M16 41Q50 33 84 41" stroke="${a}" stroke-width="3" fill="none"/><circle cx="50" cy="28" r="5" fill="#fff"/>` },
    outfit: { shirtless: `<path d="M30 30h40v48H30z" fill="#d9a074"/><rect x="30" y="66" width="40" height="5" fill="${a}"/>`,
      tank: `<path d="M30 30h40v48H30z" fill="#d9a074"/><path d="M36 30h28v48H36z" fill="${COLS.coat}"/>`,
      tshirt: `<path d="M22 32l12-6h32l12 6-6 14-6-3v35H34V43l-6 3z" fill="${COLS.coat}"/><circle cx="50" cy="50" r="7" fill="#fff"/>`,
      coat: `<path d="M24 28h52l4 52H20z" fill="${COLS.coat}"/><path d="M50 28v52" stroke="${a}" stroke-width="4"/><path d="M24 28h52" stroke="${a}" stroke-width="4"/>` },
    eyes: { plain: `<circle cx="50" cy="48" r="26" fill="#d9a074"/><circle cx="41" cy="45" r="3.5" fill="#161616"/><circle cx="59" cy="45" r="3.5" fill="#161616"/>`,
      eyepatch: `<circle cx="50" cy="48" r="26" fill="#d9a074"/><circle cx="41" cy="45" r="3.5" fill="#161616"/><path d="M24 34L76 52" stroke="#161616" stroke-width="2.5"/><ellipse cx="60" cy="46" rx="9" ry="8" fill="#161616"/>`,
      sunglasses: `<circle cx="50" cy="48" r="26" fill="#d9a074"/><rect x="31" y="40" width="16" height="10" rx="3" fill="#161616"/><rect x="53" y="40" width="16" height="10" rx="3" fill="#161616"/><rect x="47" y="42" width="6" height="2.5" fill="${a}"/>`,
      laser: `<circle cx="50" cy="50" r="26" fill="#d9a074"/><path d="M18 46h64" stroke="#1b1b1f" stroke-width="6"/><rect x="26" y="36" width="48" height="22" rx="5" fill="#2b2e36"/><rect x="30" y="40" width="40" height="14" rx="3" fill="#0d0f14"/><rect x="36" y="50" width="28" height="2.5" fill="#38e1ff"/>` },
    parrot: { none: `<path d="M20 70h60" stroke="#8a5a2b" stroke-width="5"/><text x="50" y="50" text-anchor="middle" font-size="12" fill="#fff8">empty perch</text>`,
      _: `<path d="M20 74h60" stroke="#8a5a2b" stroke-width="5"/><ellipse cx="50" cy="50" rx="14" ry="20" fill="${c1}"/><circle cx="50" cy="28" r="11" fill="${c1}"/><path d="M58 26l9 4-9 4z" fill="#ffcd77"/><circle cx="53" cy="25" r="2" fill="#161616"/><path d="M44 66l-6 12M52 66l4 12" stroke="${c1}" stroke-width="5"/>` },
    hook: { none: `<path d="M38 24h24v30H38z" fill="#d9a074"/><text x="50" y="80" text-anchor="middle" font-size="12" fill="#fff8">both hands</text>`,
      _: `<rect x="38" y="16" width="24" height="18" rx="3" fill="#6b4527"/><path d="M50 34v18a14 14 0 1 1-14 14" stroke="${c1}" stroke-width="6" fill="none" stroke-linecap="round"/>` },
    map: { _: `<path d="M18 22l20-6 24 6 20-6v62l-20 6-24-6-20 6z" fill="#e8d6a8" stroke="#6b4527" stroke-width="2"/><path d="M30 60q12-20 24-6t14-22" stroke="#6b4527" stroke-dasharray="4 3" fill="none" stroke-width="2"/><path d="M62 26l8 8M70 26l-8 8" stroke="#c4161c" stroke-width="3"/>` },
  }[it.slot] || {};
  const d = document.createElement('div'); d.className = 'ishop-sw gear';
  d.innerHTML = `<svg viewBox="0 0 100 90">${art[it.id] || art._ || '<text x="50" y="45" text-anchor="middle" font-size="10" fill="#e8d5ad">PREVIEW</text>'}</svg>`; return d;
}
// [Timothy] BANKSY: "Make sure in clothes shop all items render as real items": every gear card is the REAL item on Raul's v4
// pirate (js/gearThumbs.js: offscreen render, cached, one per frame), hats in your hat colour, clothes in your ship skin's colours.
// The pre-baked PNG shows while it renders; the painted SVG only if both fail. The detail pane turns it slowly (live preview).
const thumbOpts = () => { const g = getLocalGear(); return { skin: state?.equipped?.skin || 'classic', colors: getLocalColors(), hatColor: (state?.equipped?.gear?.hatColor ?? g.hatColor) | 0, hookSide: g.hookSide, legSide: g.legSide, skinColor: g.skinColor | 0, hairColor: g.hairColor | 0, outfitColor: g.outfitColor | 0, body: g.body | 0, eyeColor: g.eyeColor | 0, capeColor: g.capeColor | 0, pantsColor: g.pantsColor | 0, bootsColor: g.bootsColor | 0 }; };
// [Timothy] CREW SHOP items draw with the player item of the same id (it.base) on a CREW MEMBER (CREW_LOOK), hat in its own colour
// a crew HAT is shown over the underwear uniform, crew CLOTHES on the bareheaded uniform (a crew member in the default uniform)
const optsFor = (it) => it.crew ? { ...thumbOpts(), ...CREW_LOOK, hatColor: it.slot === 'crewhat' && it.tint?.hatColor ? state?.equipped?.gear?.crewhatColor | 0 : 0, eyeColor: 0, outfitColor: state?.equipped?.gear?.crewoutfitColor | 0, capeColor: state?.equipped?.gear?.crewcapeColor | 0, pantsColor: state?.equipped?.gear?.crewpantsColor | 0, bootsColor: state?.equipped?.gear?.crewbootsColor | 0,   // [Raul gear colours] crew hats in the crew's hat colour
  wear: { outfit: 'shirtless', hat: 'none', pants: 'none' }, png: it.slot === 'crewhat' && it.id === 'none' ? 'hat_none' : it.slot === 'crewoutfit' && it.id === 'shirtless' ? 'outfit_shirtless' : it.slot === 'crewoutfit' && (it.id === 'tank' || it.id === 'singlet') ? `outfit_${it.id}` : `${it.slot}_${it.id}` } : it.maleOnly ? { ...thumbOpts(), body: 0 } : thumbOpts();   // [Raul shop2 fixes] beards: shown on a male pirate (female bodies don't draw them)
function gearThumb(it, live = false, extra = null) {
  if (isTrimSlot(it.slot) && it.id === 'none') {
    const d = document.createElement('div'); d.className = 'ishop-sw gear ishop-trim-none'; d.textContent = 'No accessory'; return d;
  }
  if(it.slot==='rod'){const d=document.createElement('div');d.className='ishop-sw gear';d.innerHTML=it.id==='fishing_pole'?'<svg viewBox="0 0 150 100" role="img" aria-label="Fishing pole"><path d="M25 87 Q88 29 132 8" fill="none" stroke="#ac8050" stroke-width="5" stroke-linecap="round"/><path d="M25 87 L47 65" stroke="#543620" stroke-width="10" stroke-linecap="round"/><circle cx="48" cy="66" r="8" fill="#cdb579" stroke="#61481e" stroke-width="3"/><path d="M132 8 Q145 49 110 75" stroke="#dfd3ac" fill="none"/><circle cx="110" cy="75" r="4" fill="#d94b43"/></svg>':'<span>NONE</span>';return d;}
  if(it.collection && !it.free){const d=document.createElement('div');d.className='ishop-sw gear real3d';const img=new Image();img.alt=it.label;img.className='gear-thumb';img.decoding='async';img.loading=live?'eager':'lazy';const sex=!it.crew&&getLocalGear().body?'female':'male';img.src=new URL('../assets/pirates/thumbs/new-collection/'+(it.id==='scuba_kit'?'scuba-front':it.id+'-'+sex)+'.webp',import.meta.url).href;d.append(img);return d;}
  if (it.crew && it.slot === 'crewhat' && it.id === CREW_DEFAULT.crewhat) it = { ...it, id: 'none' };
  if (it.crew && it.slot === 'crewoutfit') it = { ...it, id: it.view || crewVisualId(it.slot, it.id) }; // free 'tank' = shirtless; tanktop = the real tank

  if (it.slot === 'parrot' && isFlyingParrot(it.id)) return parrotPreviewEl(it.id);
  if (it.weapon) { // WEAPON STORE: real V9 pirate holding the authored weapon, baked using native preview pose.
    const d = document.createElement('div'); d.className = 'ishop-sw gear real3d weapon'; const img = new Image(); img.alt = ''; img.decoding = 'async';
    img.className = 'gear-thumb'; img.onerror = () => { img.remove(); d.classList.add('preview-unavailable'); d.textContent = it.label; }; img.src = new URL(`../assets/pirates/thumbs/weapon_${it.slot}_${it.id}.png`, import.meta.url).href; d.append(img); return d; }
  const base = it.base ? { ...it, slot: it.base } : it, sl = base.slot;
  const d = svgThumb(base); d.classList.add('real3d'); if (it.crew) d.classList.add('crew'); const svg = d.firstElementChild;
  if (live) { const cv = document.createElement('canvas'); cv.className = 'gear-live'; cv.style.visibility = 'hidden'; d.append(cv);
    const opts = { ...optsFor(it), ...(extra || {}), onFrame: () => { cv.style.visibility = ''; if (svg) svg.setAttribute("hidden",""); } };
    if (extra?.frame === 'full') { opts.w = 260; opts.h = 270; d.classList.add('full-preview'); }
    previewStop = gearLive(cv, sl, it.id, opts); return d; }
  const img = gearThumbEl(sl, it.id, { ...optsFor(it), lazy: true });
  const show = () => { if (img.naturalWidth) { if (svg) svg.setAttribute("hidden",""); img.hidden = false; } };
  img.hidden = true; img.addEventListener('load', show); d.append(img); if (img.complete) show(); return d;
}
addEventListener('pfp-wardrobe-livery',()=>{if(open&&!wardrobeToneClose)render();});
// Never leave a crew palette or an in-flight wardrobe open under another
// captain's cached gear after a wallet/device/password identity switch.
addEventListener('pfp-xp-identity',()=>{
  closeTreasureAccessoryDialog();
  if(!['crew','shipwright','accessories','wardrobe'].includes(view.vendor))return;
  if(open)closeShop();else shopVisit++;
});
addEventListener('pfp-gear-local', () => { if (open && (view?.tab === 'gear' || view?.tab === 'shoes') && !document.querySelector('.pfp-hatcolor')) render(); }); // a new hat colour / side / skin / hair: redraw the cards (cached)

// the card's real render (skinPreview) once it exists, else the painted swatch
function realOr(id) {
  const src = root && root.querySelector(`.ishop-card[data-id="${id}"] canvas.sk-real`); if (!src) return skinThumb(id);
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.className = 'sk-real'; c.getContext('2d').drawImage(src, 0, 0);
  const w = document.createElement('div'); w.className = 'ishop-sw real'; w.append(c); return w;
}
setInterval(() => { if (!open || view.tab !== 'skins' || !view.sel) return; const d = root.querySelector('.ishop-detail > .ishop-sw');
  if (d && !d.classList.contains('real') && root.querySelector(`.ishop-card[data-id="${view.sel}"] canvas.sk-real`)) d.replaceWith(realOr(view.sel)); }, 600);



// ---------- item model ----------
const TAB_SLOT = { swords: 'sword', muskets: 'musket' };
const MUSK_BANDS = '<span style="color:#c9c9c9">COMMON 1-5</span> · <span style="color:#4fa8ff">RARE 6-10</span> · <span style="color:#c070ff">EPIC 11-15</span> · <span style="color:#ffcd3c">LEGENDARY 16-20</span>'; // [musket-levels] = catalog.js RARITY_COLOR
export const tabSlots = (V, tab) => tab === 'shoes' ? (V.shoeSlots || []) : tab === 'gear' || tab === 'wardrobe' ? V.slots : [];   // [v6-store-clothes] CHANGING ROOM = the same chips   // [V6 store] the SHOES & PANTS tab's chips
export const tabForSlot = (V, slot) => V.shoeSlots?.includes(slot) && V.tabs.includes('shoes') ? 'shoes' : null; // [Timothy] WEAPON STORE tabs: one gear slot each
const displayName = (name) => (view.vendor === 'crew' && typeof name === 'string') ? name.replace(/^CREW /, '') : name;
const WINTER_HATS = [
  { slot: 'hat', id: 'santa_hat', label: 'SANTA HAT', price: 0, winter: true },
  { slot: 'hat', id: 'elf_hat', label: 'ELF HAT', price: 0, winter: true }
];
const ottoSkins = () => view.vendor==='shipwright' && view.tab==='skins';
const itemsFor = () => view.tab === 'skins' ? (ottoSkins()?ottoSkinStock(state):sortShipSkins(SKIN_ITEMS.filter(it=>!it.milestone||state?.milestoneSkins?.rows?.some(r=>r.id===it.id)))).map(it => ({ kind: 'skin', key: it.id, it, name: it.name }))
  : sortByPrice(TAB_SLOT[view.tab] ? WEAPON_ITEMS.filter(it => it.slot === TAB_SLOT[view.tab]).map(it => ({ kind: 'gear', key: gearKey(it), it, name: it.label }))
  : [...GEAR_ITEMS, ...CREW_ITEMS, ...WINTER_HATS,...collectionRows(state,view.vendor==='crew')].filter(it => it.slot === view.slot && kitMatchesTrim(it, view.trimCategory) && !(['scuba','rod'].includes(it.slot)&&it.id==='none') && (it.slot !== 'parrot' || (view.tab === 'wardrobe' ? true : it.id === 'parrot_green')) && !(view.vendor === 'clothes' && STORE_HIDDEN.has(gearKey(it)))   /* [V6 store] clothes BOOTS tab = the V6 shoes only */).map(it => ({ kind: 'gear', key: gearKey(it), it, name: it.label })), x => x.it.price); // [v157] cheapest first; [hide-shoes] Clothes Store hides boots · skins: sortShipSkins (prestige at the bottom)
const eqGear = (slot) => slot === 'hat' && WINTER_HATS.some(it => it.id === getLocalGear().hat) ? getLocalGear().hat : state.equipped.gear?.[slot] ?? (slot === 'sword' ? SWORD_FREE : slot === 'musket' ? MUSKET_FREE : CREW_DEFAULT[slot]); // [Timothy] a state without the crew slots (older server) = the crew uniform
function statusOf(x) {
  if(x.it.collection){const owned=x.it.free===true||collectionEligible(state,x.it.slot,x.it.id),eq=state.collection?.equipped?.[x.it.slot]===x.it.id;if(eq&&owned)return {k:'equipped',owned,g:null};if(owned)return {k:'owned',owned,g:null};return {k:x.it.crew?'needbuy':state.gold<x.it.price?'poor':'buy',owned:false,g:null};}

  const g = goalProgress(liveGoal(x.it), state.stats);
  if (x.it.slot === 'parrot' && x.it.id === 'parrot_green' && view.tab !== 'wardrobe') return { k: state.owner || state.gold >= x.it.price ? 'buy' : 'poor', owned: false, g: null };
  // [prestige] a prestige grant (GOLDEN P1 / DIAMOND P2) is owned once that prestige is reached; other price-0 items are always free
  const dressOwned = [...crewDressOwned(state), ...playerWornOwned(getLocalGear())];
  const owned = state.owner || (x.it.price === 0 && (x.it.grant !== 'prestige' || !!g?.done)) || (x.kind === 'skin' ? state.owned.skins : dressOwned).includes(x.key)
    || (x.it.crew && x.it.base && VENDORS.crew.dress && crewWearAllowed(dressOwned, x.it.slot, x.it.id, state.owner));   // [v6-store-clothes] CREW ROOM: every owned (or worn) player shirt/top, inc. tanktop <- outfit:tank / gear:outfit:tank
  const eq = x.kind === 'skin' ? state.equipped.skin === x.key : eqGear(x.it.slot) === x.it.id;
  if (x.it.soon && !state.owner) return { k: 'soon', owned: false, g: null }; // [v102] not on sale yet: never sold, never equipped ([Timothy] the owner owns + equips everything)
  if (eq) return { k: 'equipped', owned, g }; if (owned) return { k: 'owned', owned, g };
  if (x.it.findOnly) return { k: 'found', owned: false, g: null }; // [musket-levels] chest find: never sold
  if (x.it.crew && VENDORS.crew.dress) return { k: 'needbuy', owned: false, g: null };   // [v6-store-clothes] never sold twice: buy it once in the Clothes Shop
  if (g && !g.done) return { k: 'locked', g }; if (state.gold < x.it.price) return { k: 'poor', g }; return { k: 'buy', g };
}
const goalLine = (x, g) => `${g.tag && !g.rows.every(r => r.fmt === 'prestige') ? g.tag + ': ' : ''}${fmtGoal(g)}`; // [prestige] 'PRESTIGE 0/1', not 'PRESTIGE 1: PRESTIGE 0/1'

// ---------- render ----------
function build() {
  if (!document.querySelector('link[href$="islandShop.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/islandShop.css', import.meta.url).href; document.head.appendChild(l); }
  root = document.createElement('div'); root.id = 'island-shop'; root.className = 'ishop hidden'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Shop'); root.setAttribute('aria-modal', 'true');
  root.addEventListener('error',workshopImageError,true);
  root.innerHTML = `<div class="ishop-panel">
    <div class="ishop-awning" aria-hidden="true"></div>
    <header class="ishop-head"><div class="ishop-title"><b></b><small id="ishop-counter-info"></small></div><div class="ishop-purse" aria-live="polite"></div><button class="ishop-x faq-x" type="button" aria-label="Close shop">✕</button></header>
    <div class="ishop-self-aura" hidden>
      <button type="button" class="ishop-act ghost" aria-pressed="true">MY AURA: ON</button>
      <label class="ishop-aura-color" hidden>AURA COLOR <select aria-label="Aura color"></select></label>
      <small role="status"></small>
    </div>
    <nav class="ishop-tabs" role="tablist"></nav><div class="ishop-chips" role="tablist" aria-label="Gear"></div><div class="ishop-subchips" role="tablist" aria-label="Accessories" hidden></div>
    <div class="ishop-body"><aside class="ishop-detail" aria-live="polite"></aside><div class="ishop-browse"><div class="ishop-toolbar"><div class="ishop-count" role="status"></div><input class="ishop-search" type="search" placeholder="Find in category…" aria-label="Search this category"><select class="ishop-filter" aria-label="Show items"><option value="all">All</option><option value="owned">Owned</option><option value="available">Can buy</option><option value="locked">Locked</option></select><button type="button" class="ishop-new" hidden>NEW COLLECTION · PREVIEW</button></div><div class="ishop-grid"></div><p class="ishop-empty" role="status" hidden></p></div></div>
    <div class="ishop-actbar" aria-live="polite"></div>
    <footer class="ishop-foot"></footer>
    <div class="ishop-confirm hidden" role="alertdialog" aria-modal="true" aria-labelledby="ishop-confirm-title"><div class="ishop-cbox"></div></div></div>`;
  document.body.appendChild(root);
  root.addEventListener('pointerdown', (e) => { if (e.target === root) closeShop(); });
  for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'wheel']) root.addEventListener(ev, (e) => e.stopPropagation(), { passive: true }); // like #pvp-menu: taps on the shop never steer / fire
  for (const row of root.querySelectorAll('.ishop-chips, .ishop-subchips')) {
    row.addEventListener('keydown', e => {
      if (!root.classList.contains('wardrobe') || !['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
      const buttons = [...row.querySelectorAll('button:not(:disabled)')], i = buttons.indexOf(e.target);
      if (i < 0) return;
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length-1 : (i + buttons.length + (e.key === 'ArrowRight' ? 1 : -1)) % buttons.length;
      e.preventDefault(); e.stopPropagation(); buttons[next].focus();
    });
  }
  const confirm = $('.ishop-confirm', root);
  confirm.addEventListener('keydown', e => {
    if (e.key !== 'Tab' || e.defaultPrevented) return;
    const buttons = [...confirm.querySelectorAll('button:not(:disabled)')];
    const first = buttons[0], last = buttons.at(-1);
    if (!first || document.activeElement === (e.shiftKey ? first : last)) {
      e.preventDefault();
      (e.shiftKey ? last : first)?.focus({ preventScroll: true });
    }
    e.stopPropagation();
  });
  root.addEventListener('keydown', e => {
    if (!open || e.key !== 'Tab' || e.defaultPrevented) return;
    const controls = [...root.querySelectorAll('button, input, select, textarea, a[href], summary, [tabindex]')]
      .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert],[hidden],[aria-hidden="true"]')
        && el.getClientRects().length && getComputedStyle(el).visibility === 'visible');
    const first = controls[0], last = controls.at(-1);
    if (!first) { e.preventDefault(); return; }
    if (document.activeElement !== (e.shiftKey ? first : last)) return;
    e.preventDefault();
    (e.shiftKey ? last : first).focus({ preventScroll: true });
  });
  $('.ishop-x', root).onclick = closeShop;
  $('.ishop-search', root).addEventListener('input', e => { filterText = e.target.value; filterCards(); });
  addEventListener('pfp-aura-proof',()=>{if(open)renderPersonalAura();});
  $('.ishop-filter', root).onchange = e => { filterMode = e.target.value; filterCards(); };
  $('.ishop-new',root).onclick = async () => {
    const visit = shopVisit;
    try {
      const mod = await import('./newWardrobePreview.js');
      if (!open || visit !== shopVisit) return;
      newPreview = mod;
      await mod.openNewWardrobePreview({parent:root, context: ['wardrobe','crew'].includes(view.vendor) ? view.vendor : view.tab === 'wardrobe' ? 'wardrobe' : view.vendor});
    } catch { if (open && visit === shopVisit) toast('Collection previews are not ready yet'); }
  };
  addEventListener('keydown', (e) => { if (open && e.key === 'Escape' && !document.querySelector('.pfp-hatcolor, #new-wardrobe-preview, .ship-paint[open], #pfp-treasure-jewelry')) { // [Timothy] a colour picker on top closes itself first
    e.stopPropagation();
    if (view.vendor==='pets' && petCounter?.cancelReview()){ e.preventDefault(); return; }
    if (!$('.ishop-confirm', root).classList.contains('hidden')) hideConfirm(); else closeShop(); } }, true);
}
// Personal visual opt-out only, independent of the global admin World panel.
function renderPersonalAura(){
 const row=$('.ishop-self-aura',root), b=$('button',row);
 const wallet=walletSession()?.wallet||'', status=auraProof(wallet), verified=status==='held';
 const owner=state?.source==='live'&&state.owner===true;
 row.hidden=!canShowPersonalAura(view.vendor,state,verified);
 const select=$('select',row), label=$('label',row), note=$('small',row);
 if(row.hidden){b.onclick=select.onchange=null;return;}
 const pref=auraPreference(wallet,{owner});
 b.textContent='MY AURA: '+(pref.on?'ON':'OFF');
 b.setAttribute('aria-pressed',String(pref.on));b.disabled=!verified&&(!owner||!wallet);
 label.hidden=!verified;
 if(!select.options.length) for(const [id,p] of Object.entries(AURA_COLORS)){
   select.add(new Option(p.label,id));
 }
 select.value=pref.color;
 const apply=patch=>{
   if((walletSession()?.wallet||'')!==wallet)return;
   if(setAuraPreference(wallet,patch,{owner:state?.source==='live'&&state.owner===true,verified:auraProof(wallet)==='held'}))renderPersonalAura();
 };
 b.onclick=()=>apply({on:!pref.on});
 select.onchange=()=>apply({color:select.value});
 note.textContent=verified?'Color is saved on this device. Other players see default gold.'
   :status==='unlinked'?owner?'For your private preview, use Admin Menu → Powers → My Local Aura.':'Link a wallet with a Pirate NFT to show your aura.'
   :status==='none'?'No Pirate NFT found in your linked wallet. Rescan Wallet after adding one.'
   :status==='unavailable'?'NFT check unavailable. Try Rescan Wallet from your profile.'
   :'Checking your linked wallet for a Pirate NFT…';
}
// A direct category change rebuilds its strip. Keep keyboard/touch focus
// on that exact category, not a different card or purchase action.
function renderCategory(row, field, key) {
  render();
  [...row.querySelectorAll('button')].find(b=>b.dataset[field]===key)?.focus({preventScroll:true});
}
function renderTreasureButton(){
  const title=$('.ishop-title',root);
  let b=title?.querySelector('[data-treasure-jewelry]');
  if(!b&&title){b=document.createElement('button');b.type='button';b.dataset.treasureJewelry='';b.textContent='TREASURE JEWELRY';b.className='ishop-act ghost';b.style.minHeight='44px';b.onclick=()=>openTreasureAccessoryDialog(root);title.append(b);}
  if(b)b.hidden=!['accessories','wardrobe'].includes(view.vendor)||!currentTreasureAccessories()?.enabled;
}
function render() {
  shopResults = null;
  const V = VENDORS[view.vendor] || VENDORS.shop;
  root.dataset.vendor = view.vendor; root.dataset.tab = view.tab; root.classList.remove('otto-empty');
  if (view.vendor === 'shipwright') root.setAttribute('aria-describedby','ishop-counter-info');
  else root.removeAttribute('aria-describedby');
  renderPersonalAura();renderTreasureButton();
  root.style.setProperty('--ishop-awning', V.awning || 'transparent'); root.classList.toggle('stall', !!V.awning);
  $('.ishop-title b', root).textContent = view.title || V.name; $('.ishop-title small', root).textContent = V.pets ? 'Parrot companions · manage your birds in the ship hull' : V.sub;
  const closet = view.tab === 'wardrobe';
  const purse = $('.ishop-purse', root);
  purse.hidden = closet;
  purse.innerHTML = closet ? '' : `<i class="coin"></i>${state ? (state.owner ? 'OWNER · ' : '') + fmtGold(state.gold) : '—'}`;
  for (const sel of ['.ishop-detail', '.ishop-actbar', '.ishop-foot']) $(sel, root).hidden = false;
  $('.ishop-toolbar',root).hidden = !!V.pets || view.tab === 'muskupg';
  $('.ishop-empty',root).hidden = true;
  if (V.pets) return renderPetStore();
  disposePetCounter();
  // Legacy vendors may open their upgrade panel. Otto sells skins only; berth owns ship upgrades.
  // [t1714u] never mix menus: muskupg only appears for legacy vendor 'weapons' (combined) OR vendor musket_upgrades (tabs already ['muskupg']).
  const upg = !!(V.upgrades && window.PFP_OPEN_UPGRADES), tabList0 = upg ? [...V.tabs, 'upgrades'] : [...V.tabs];
  const tabList = (V.weapons && view.vendor === 'weapons' && (muskUpgOn() || gunAccOn()) && !tabList0.includes('muskupg'))
    ? [...tabList0, 'muskupg'] : tabList0;
  const tabName = (t) => t === 'muskupg' ? 'MUSKET UPGRADES' : t === 'wardrobe' ? 'CHANGING ROOM' : t === 'gear' && V.tabs.includes('wardrobe') ? (V.crew ? 'BUY CREW GEAR' : 'BUY GEAR') : t === 'upgrades' ? 'UPGRADES' : t === 'skins' ? 'SHIP SKINS' : V.crew ? 'CREW OUTFITS' : V.pets ? 'PETS' : t === 'swords' ? 'SWORDS' : t === 'muskets' ? 'MUSKETS' : t === 'shoes' ? 'SHOES & PANTS' : 'PIRATE GEAR';   // [V6 store] SHOES & PANTS tab (V.shoeSlots)
  const tabs = $('.ishop-tabs', root); tabs.hidden = tabList.length < 2 || (!V.alwaysTabs && !/[?&]shoptabs=1(&|$)/.test(location.search)); /* [v377] BANKSY t1983u: each store opens only its own counter, no tabs to the others (?shoptabs=1 = old tabs) */ tabs.setAttribute('aria-label', upg ? 'Ship shop' : 'Shop');
  tabs.innerHTML = tabList.map(t => `<button type="button" role="tab" data-tab="${t}" class="${t === view.tab ? 'on' : ''}" aria-selected="${t === view.tab}">${tabName(t)}</button>`).join('');
  tabs.querySelectorAll('button').forEach(b => b.onclick = () => { if (b.dataset.tab === 'upgrades') return openUpgrades(); view.tab = b.dataset.tab; try { localStorage.setItem('pfp_shop_tab_' + view.vendor, view.tab); } catch {} if (TAB_SLOT[view.tab]) view.slot = TAB_SLOT[view.tab]; const ss = tabSlots(V, view.tab); if (ss.length && !ss.includes(view.slot)) view.slot = ss[0]; view.sel = null; renderCategory(tabs,'tab',view.tab); });
  const chips = $('.ishop-chips', root), sub = $('.ishop-subchips', root); root.classList.toggle('wardrobe', view.tab === 'wardrobe');
  const extra=collectionRows(state,view.vendor==='crew').map(r=>r.slot).filter(slot=>view.vendor==='crew'?slot==='crewtrim':view.vendor==='accessories'?slot==='trim':view.vendor==='clothes'?slot==='scuba':view.vendor==='wardrobe'?slot==='trim':false);
  const slotList = [...new Set([...tabSlots(V, view.tab),...(['gear','wardrobe'].includes(view.tab)?extra:[])])], groups = view.vendor === 'accessories' ? accessoryChipsFor(slotList) : dressChipsFor(slotList);
  const oneAccessoryGroup = groups.length === 1 && groups[0].key === 'accessories';
  const labels = {hat:'Hats',shirt:'Tops',pants:'Pants',shoes:'Shoes',accessories:'Accessories'};
  $('.ishop-new',root).textContent = parseCollection(state.collection)?'NEW COLLECTION · TRY ON':'NEW COLLECTION · PREVIEW (NOT ON SALE)';
  $('.ishop-new',root).hidden = closet || !['clothes','accessories','crew'].includes(view.vendor);
  chips.hidden = (view.tab !== 'gear' && view.tab !== 'shoes' && view.tab !== 'wardrobe') || (groups.length < 2 && !V.slots.includes('outfit') && oneAccessoryGroup); root.classList.toggle('pets', !!V.pets); root.classList.toggle('crewshop', !!V.crew);
  if (slotList.length && !slotList.includes(view.slot)) view.slot = slotList[0];
  if (isTrimSlot(view.slot) && !view.trimCategory) view.trimCategory = 'belts';
  const activeGroup = groups.find(g => g.slots.includes(view.slot)
    && (view.vendor !== 'accessories' || !isTrimSlot(view.slot) || g.key === view.trimCategory)) || groups[0];
  chips.innerHTML = groups.map((g) => `<button type="button" role="tab" data-chip="${g.key}" data-slot="${g.slots.includes(view.slot) ? view.slot : g.slots[0]}" class="${activeGroup && g.key === activeGroup.key ? 'on' : ''}" aria-selected="${activeGroup?.key === g.key}">${labels[g.key] || g.label}</button>`).join('');
  { const on = chips.querySelector('button.on'); if (on && !chips.hidden) requestAnimationFrame(() => { const l = on.offsetLeft - chips.offsetLeft, w = on.offsetWidth; if (l < chips.scrollLeft || l + w > chips.scrollLeft + chips.clientWidth) chips.scrollLeft = Math.max(0, l - (chips.clientWidth - w) / 2); }); }   // [v6-store-clothes] phone: the picked chip (SHOES / PANTS) scrolled into view
  if (V.slots.includes('outfit') && (closet || !V.tabs.includes('wardrobe'))) {
    chips.insertAdjacentHTML(closet ? 'afterbegin' : 'beforeend', '<button type="button" class="ishop-look" aria-haspopup="dialog" title="Body, skin tone, hair and eyes">Character</button>');
  }
  chips.querySelectorAll('button[data-chip]').forEach(b => b.onclick = () => { const g = groups.find((x) => x.key === b.dataset.chip); view.slot = g.slots.includes(view.slot) ? view.slot : g.slots[0]; if (view.vendor === 'accessories' && isTrimSlot(view.slot)) view.trimCategory = g.key; view.sel = null; renderCategory(chips,'chip',g.key); });
  { const lb = $('.ishop-look', chips); if (lb) lb.onclick = () => {
    const visit=shopVisit;
    openGearColorPicker({kind:'look',parent:root,onClose:()=>{
      if(!open)return;render();if(visit===shopVisit)($('.ishop-look',root)||$('.ishop-x',root))?.focus();
    }});
  }; }
  const subSlots = activeGroup?.key === 'accessories' ? accessorySubchipsFor(activeGroup.slots).sort((a,b) => Number(isTrimSlot(b.slot)) - Number(isTrimSlot(a.slot))) : [];
  sub.hidden = subSlots.length < 2;
  const subOn = isTrimSlot(view.slot) ? view.trimCategory : view.slot;
  sub.innerHTML = subSlots.map(({key,label,slot}) => `<button type="button" role="tab" data-slot="${slot}" data-subchip="${key}" class="${key === subOn ? 'on' : ''}" aria-selected="${key === subOn}">${label}</button>`).join('');
  sub.querySelectorAll('button[data-slot]').forEach(b => b.onclick = () => {
    view.slot = b.dataset.slot;
    if (isTrimSlot(view.slot)) view.trimCategory = b.dataset.subchip;
    view.sel = null; renderCategory(sub,'subchip',b.dataset.subchip);
  });
  if (view.tab === 'muskupg') return renderMuskUpg(); // [Emerly musket-upgrades]
  const items = view.tab === 'wardrobe' ? itemsFor().filter(x => statusOf(x).owned) : itemsFor(); if (!items.some(x => x.key === view.sel)) view.sel = (items.find(x => statusOf(x).k === 'equipped') || items[0])?.key;
  root.classList.toggle('otto-empty',ottoSkins()&&items.length===0);
  const grid = $('.ishop-grid', root), currentKey = [view.vendor,view.tab,view.slot,isTrimSlot(view.slot)?view.trimCategory:''].join(':');
  const keepScroll = gridKey === currentKey, savedScroll = keepScroll ? grid.scrollTop : 0;
  if (!keepScroll) { filterText = ''; filterMode = 'all'; }
  gridKey = currentKey;
  $('.ishop-search',root).value = filterText;
  if(ottoSkins())filterMode='all';
  $('.ishop-filter',root).value = filterMode;
  $('.ishop-filter',root).hidden = view.tab === 'wardrobe' || ottoSkins();
  grid.innerHTML = '';
  for (const x of items) {
    const s = statusOf(x), c = document.createElement('button'); c.type = 'button'; c.className = `ishop-card ${s.k}${x.key === view.sel ? ' sel' : ''}`; c.dataset.id = x.key; c.dataset.name = displayName(x.name); c.dataset.status = s.k; c.setAttribute('aria-pressed', String(x.key === view.sel)); if (x.kind === 'skin') c.dataset.skin = x.key;
    c.append(x.kind === 'skin' ? skinThumb(x.key) : gearThumb(x.it));
    // [Timothy] locked: each goal row as text + bar ('Harbor boss kills 37/100'); goal met: the card turns to BUY · price
    const met = s.g && s.g.done && (s.k === 'buy' || s.k === 'poor');
    const badge = { equipped: x.it.slot==='scuba'?'OWNED · AUTO':'EQUIPPED ✓', owned: x.it.slot==='scuba'?'OWNED · AUTO':'OWNED', locked: '🔒 GOAL', poor: fmtGold(x.it.price), buy: met ? `BUY · ${fmtGold(x.it.price)}` : fmtGold(x.it.price), soon: 'COMING SOON', found: '🗺️ CHEST FIND', needbuy: '🔒 BUY IN ' + VENDORS[gearStoreForSlot(x.it.base || x.it.slot)].name }[s.k];
    if (met) c.classList.add('goal-met'); if (s.k === 'locked') c.classList.add('has-goal');
    if (V.pets && PET_RARITY[x.it.id]) c.insertAdjacentHTML('beforeend', `<i class="ishop-rar r-${PET_RARITY[x.it.id].toLowerCase()}">${PET_RARITY[x.it.id]}</i>`);
    if (x.it.levels) c.insertAdjacentHTML('beforeend', '<i class="ishop-rar r-common" title="Base model · rarity rises every 5 levels">LV 1 · COMMON</i>'); // [musket-levels]
    c.insertAdjacentHTML('beforeend', `<b class="ishop-name">${esc(displayName(x.name))}</b>${s.k === 'locked' ? goalCardHtml(s.g, modesNow()) : `<span class="ishop-badge">${x.it.price === 0 && s.k === 'owned' ? (x.it.grant === 'prestige' ? 'UNLOCKED · FREE' : 'FREE') : badge}</span>`}${s.k === 'locked' && x.kind === 'skin' && (x.key === 'commodore'||x.it.milestone) ? `<span class="ishop-badge">THEN ${fmtGold(x.it.price)}</span>` : ''}${met ? `<span class="ishop-metl">✓ GOAL MET${s.k === 'poor' ? ` · need ${fmtGold(x.it.price - state.gold)}` : ''}</span>` : ''}`);
    c.onclick = () => { selectCard(x); }; // [skin-swap-perf] selected = built + compiled before EQUIP
    grid.appendChild(c);
  }
  filterCards(false);
  grid.scrollTop = savedScroll;
  detail(items.find(x => x.key === view.sel));
  $('.ishop-foot', root).textContent = state.source === 'mock' ? `PREVIEW · mock data, nothing is spent${view.tab === 'skins' ? ' · cosmetic only' : ''}` : `Paid from your Battle Royale Booty${view.tab === 'skins' ? ' · ship skins are cosmetic only' : ''}${state.behind ? ' · some Booty is still syncing' : ''}`;
  if (ottoSkins()) $('.ishop-foot',root).textContent=state.source==='mock'?'PREVIEW · mock data, nothing is spent':'Paid from your Booty · purchased skins are available in your berth workshop.';
  if (closet) $('.ishop-foot', root).hidden = true;
  if (view.vendor === 'gilly') {
    $('.ishop-foot', root).textContent = 'Find your Scuba Kit and Fishing Pole in Inventory → Pockets. The kit is worn automatically in water; equip the pole before fishing.';
  }
  if (skinMod && view.tab === 'skins') try { skinMod.previewCards(grid, items.map(({it:i}) => ({ id: i.id, skin: skinMod.pvpSkin(i.id) })), {}, { pvp: true }); } catch {}
}
// Card selection does not rebuild the catalog or requeue every thumbnail.
function selectCard(x) {
  view.sel = x.key;
  for (const c of root.querySelectorAll('.ishop-grid .ishop-card')) {
    const on = c.dataset.id === x.key;
    c.classList.toggle('sel', on); c.setAttribute('aria-pressed', String(on));
  }
  if (x.kind === 'skin') provider?.prewarm?.('skin', x.key);
  detail(x);
}
function filterCards(refreshDetail = true) {
  const cards = [...root.querySelectorAll('.ishop-grid .ishop-card')];
  const q = filterText.trim().toLocaleLowerCase();
  let n = 0;
  for (const c of cards) {
    const k = c.dataset.status;
    const mode = filterMode === 'all' || filterMode === 'owned' && ['owned','equipped'].includes(k) || filterMode === 'available' && k === 'buy' || filterMode === 'locked' && ['locked','poor','found','soon','needbuy'].includes(k);
    c.hidden = !(mode && (!q || (c.dataset.name || '').toLocaleLowerCase().includes(q)));
    if (!c.hidden) n++;
  }
  const matching = cards.filter(c => !c.hidden);
  if (!matching.some(c=>c.dataset.id===view.sel)) {
    view.sel = matching[0]?.dataset.id || null;
    for (const c of cards) { c.classList.toggle('sel', c.dataset.id === view.sel); c.setAttribute('aria-pressed', String(c.dataset.id === view.sel)); }
    if (refreshDetail) detail(itemsFor().find(x=>x.key===view.sel));
  }
  shopResults = { shown: n, total: cards.length, vendor: view.vendor };
  paintShopResults();
}
let shopResults = null;
function paintShopResults() {
  if (!open || !shopResults) return;
  const { shown, total, vendor } = shopResults;
  const count = $('.ishop-count',root), empty = $('.ishop-empty',root);
  const countText = tr('{shown} of {total} items').replace('{shown}', String(shown)).replace('{total}', String(total));
  if (count.textContent !== countText) count.textContent = countText;
  const emptyText = tr(total ? 'No matching items. Try a different search or filter.'
    : vendor === 'shipwright' ? 'No skins available to buy right now. Owned and earned skins are in your berth workshop.' : vendor === 'gilly' ? 'This gear is unavailable. Try again when connected.' : 'No items in this category yet.');
  empty.hidden = shown > 0;
  if (empty.textContent !== emptyText) empty.textContent = emptyText;
}
onLanguageChange(paintShopResults);

// [Emerly musket-upgrades + gunacc] the WEAPON STORE's MUSKET UPGRADES tab: 3 tracks x 3 tiers (gold, in order), the GILDED skin once all 9
// are bought, then the 4 GUN ACCESSORIES (bought into your inventory, fitted from the EQUIPPED musket there). Everything cheapest first.
// Read-only gunsmith presentation. The illustrated cards use the existing
// game item art; all purchases, tiers, and fitted effects stay on the old paths.
const workshopArtBase=new URL('../assets/gunsmith/',import.meta.url).href;
const workshopMarks = Object.freeze({
  reload:'M4 13A9 9 0 1 1 11 21M4 6v7h6M13 7v6l4 2',
  range:'M2 19 21 4M10 4h11v10M2 14v5h5',
  acc:'M12 1v5m0 12v5M1 12h5m12 0h5M4 12a8 8 0 1 0 16 0 8 8 0 1 0 -16 0M11 12h2',
  gild:'M12 1l3.2 7.8L23 12l-7.8 3.2L12 23l-3.2-7.8L1 12l7.8-3.2zM12 8l1 3 3 1-3 1-1 3-1-3-3-1 3-1z'
});
function workshopMark(id) {
  return '<svg class="musk-work-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+workshopMarks[id]+'"/></svg>';
}
function workshopTiers(level) {
  return '<span class="musk-work-tier" aria-hidden="true">'+[1,2,3].map(n=>'<i class="'+(n<=level?'earned':'')+'"></i>').join('')+'</span>';
}
function workshopCardArt(x, eager=false) {
  return x.kind==='acc'
    ? '<img class="musk-work-item" alt="" data-work-icon="'+esc(x.it.icon||'❔')+'" loading="'+(eager?'eager':'lazy')+'" decoding="async" src="'+esc(itemImg(x.key,x.it))+'">'
    : workshopMark(x.t.id);
}
// Image errors do not bubble. The root capture listener is CSP-safe and
// processes only live artwork in this shop. On a failed example remove its
// picture source; the browser then selects the canonical img src once.
function workshopImageError(event) {
  const image=event.target;
  if(image?.tagName!=='IMG'||!image.isConnected||!root?.contains(image)||!image.hasAttribute('data-work-icon'))return;
  const picture=image.closest('.musk-work-picture');
  if(picture){
    if(picture.dataset.item!==view.sel)return;
    const source=picture.querySelector('source');
    picture.closest('.musk-work-feature')?.querySelector('.musk-work-example')?.setAttribute('hidden','');
    if(source){
      const exampleFailed=image.currentSrc===source.srcset||(!image.currentSrc&&matchMedia(source.media).matches);
      source.remove();
      // Native picture selection retries the canonical fallback automatically.
      // If the standalone icon was already selected, go straight to its text fallback.
      if(exampleFailed)return;
    }
  }
  image.replaceWith(image.ownerDocument.createTextNode(image.getAttribute('data-work-icon')||'❔'));
}
function renderMuskUpg() {
  stopPreview();
  const lv = muskLevels(state.owned.gear || [], !!state.owner); setMuskLevels(lv);
  const grid = $('.ishop-grid', root), det = $('.ishop-detail', root), prevScroll=grid.scrollTop; grid.innerHTML = ''; $('.ishop-actbar',root).innerHTML='';
  if(state.source!=='mock'&&!state.gunsmith){
    const visit=shopVisit,src=provider,current=state;
    state.gunsmith={mode:'loading',parts:0};
    Promise.resolve(src.loadGunsmith?.()).then(gs=>{if(open&&visit===shopVisit&&src===provider&&state===current){state.gunsmith=gs||{mode:'unavailable',parts:0};if(view.tab==='muskupg')renderMuskUpg();}},()=>{if(open&&visit===shopVisit&&state===current){state.gunsmith={mode:'unavailable',parts:0};if(view.tab==='muskupg')renderMuskUpg();}});
  }
  const mode=state.source==='mock'?'off':state.gunsmith?.mode,active=mode==='active',available=mode==='off'||active;
  const money=active?state.gunsmith.parts:state.gold;const owner=active?state.gunsmith.owner:state.owner;
  // Show spendable Parts directly in the header, particularly on mobile
  // where the footnote is hidden. Never present unavailable as a zero balance.
  if(state.source!=='mock'&&mode!=='off')$('.ishop-purse',root).textContent=active?(owner?'OWNER · ':'')+String(money)+' PARTS':mode==='loading'?'PARTS …':'PARTS —';
  const fmtPrice=n=>active?`${n} Musket Parts`:fmtGold(n);
  const cards = [];
  if (muskUpgOn()) for (const t of MUSK_TRACKS) t.cost.forEach((c, i) => cards.push({ kind: 'upg', t, n: i + 1, price: active?GUNSMITH_TIER_PARTS[i]:c, key: muskKey(t.id, i + 1) }));
  if (gunAccOn()) for (const [id, it] of Object.entries(GUN_ITEMS)) if (it.kind === 'gunacc') cards.push({ kind: 'acc', id, it, price: active?GUNSMITH_ATTACHMENT_PARTS['val:'+id]:it.price, key: 'val:' + id });
  cards.sort((a, b) => a.price - b.price || (a.n || 0) - (b.n || 0)); // cheapest first (BANKSY's shop rule)
  if(!cards.some(c=>c.key===view.sel)) view.sel = cards[0]?.key;
  const st = (x) => !available?'paused':x.kind === 'acc' ? (money >= x.price || owner ? 'buy' : 'poor') : (lv[x.t.id] >= x.n ? 'owned' : lv[x.t.id] === x.n - 1 ? (owner || money >= x.price ? 'buy' : 'poor') : 'locked');
  for (const x of cards) { const k = st(x), c = document.createElement('button'); c.type = 'button'; c.className = `ishop-card ${k}${view.sel === x.key ? ' sel' : ''}`; c.dataset.id = x.key; c.setAttribute('aria-pressed', String(view.sel === x.key));
    const nm = x.kind === 'acc' ? x.it.name : `${x.t.name} ${'I'.repeat(x.n)}`, sub = x.kind === 'acc' ? GUN_ACC.find(a => a.slot === x.it.acc)?.fx : x.t.fmt(x.t.mul[x.n - 1]);
    c.innerHTML = `<div class="ishop-thumb musk-work-art">${workshopCardArt(x)}${x.kind==='upg'?'<span class="musk-work-number">TIER '+x.n+'</span>':''}</div><b class="ishop-name">${esc(nm)}</b><span class="ishop-badge">${k === 'owned' ? 'OWNED ✓' : k === 'locked' ? `🔒 TIER ${x.n - 1} FIRST` : k==='paused'?'UNAVAILABLE':owner ? 'FREE · OWNER' : fmtPrice(x.price)}</span><span class="ishop-bst">${esc(sub || '')}</span>`;
    c.onclick = () => { view.sel = x.key; renderMuskUpg(); }; grid.appendChild(c); }
  const skinOn = muskUpgOn() && lv.skin;
  if (muskUpgOn()) { const c = document.createElement('div'); c.className = `ishop-card ${skinOn ? 'owned' : 'locked'}`; c.innerHTML = `<div class="ishop-thumb musk-work-art musk-work-gild ${skinOn?'unlocked':''}">${workshopMark('gild')}</div><b class="ishop-name">${MUSK_SKIN.name}</b><span class="ishop-badge">${skinOn ? 'UNLOCKED ✓' : 'BUY ALL 9 TIERS'}</span>`; grid.appendChild(c); }
  const x = cards.find(c => c.key === view.sel);
  grid.scrollTop=prevScroll;
  const selectedArt=x?'<div class="musk-work-feature musk-work-art">'+(x.kind==='acc'
    ? '<picture class="musk-work-picture" data-item="'+esc(x.key)+'"><source media="(min-width:760px) and (min-height:521px) and (orientation:landscape)" srcset="'+workshopArtBase+'gunsmith-fit-v1-'+x.it.acc+'.webp'+'">'+workshopCardArt(x,true)+'</picture><small class="musk-work-example">Shown fitted on the Navy musket</small>'
    : workshopCardArt(x,true))+'</div>':'';
  const heading=x?esc(x.kind==='acc'?x.it.name:x.t.name+' '+'I'.repeat(x.n)):'';
  const finishGuide=x?.kind==='acc'&&FITTING_ART[x.it.acc]?
    '<div class="musk-work-finishes"><small>'+(x.it.acc==='scope'?'Scope lenses · unlocked by musket level':'Cosmetic finishes · musket level')+'</small>'+
    FITTING_ART[x.it.acc].map(([id,name,level])=>'<span>'+esc(name)+(x.it.acc==='scope'?' · '+scopeLensZoom(id)+'×':'')+'<b>Lv '+level+'</b></span>').join('')+'</div>':'';
  const status=x?{owned:'Owned',locked:'Previous tier required',paused:'Gunsmith unavailable',buy:owner?'Free · Owner':fmtPrice(x.price),poor:fmtPrice(x.price)+(active?' · Insufficient Musket Parts':' · Insufficient Booty')}[st(x)]:'';
  const levelTotal=Array.from({length:19},(_,i)=>gunsmithLevelParts(i+1)).reduce((n,v)=>n+v,0);
  const workshopGuide=state.source==='mock'?'':`<section class="musk-work-ledger musk-work-route" aria-label="Musket workbench"><small>YOUR MUSKET · LEVELS &amp; FITTINGS</small><p>${active?(owner?'Owner upgrades are free.':esc(money)+' Musket Parts available · '+levelTotal+' Parts from Lv 1 to Lv 20.'):mode==='off'?'Check your exact musket for current upgrade costs.':mode==='loading'?'Checking gunsmith availability.':'Gunsmith unavailable; retry by reopening the counter.'}</p><button type="button" class="ishop-act big" data-work-own>UPGRADE / FIT MY MUSKET</button>${active?'<p>Find Parts in treasure chests, fishing, salvage and eligible field rewards. Base muskets still cost Booty.</p>':''}</section>`;
  det.innerHTML = '<div class="musk-work-detail">'+
    (x?`<div class="musk-work-focus">${selectedArt}<div class="musk-work-copy"><small>${x.kind==='acc'?'ATTACHMENT':'ACCOUNT UPGRADE'}</small><h3>${heading}</h3><span class="musk-work-status">${status}</span><p>${esc(x.kind==='acc'?(GUN_ACC.find(a=>a.slot===x.it.acc)?.fx||''):x.t.fmt(x.t.mul[x.n-1]))}</p></div></div>${st(x)==='buy'? `<button type="button" class="ishop-act big" data-mb>${owner?'GET · FREE':'BUY · '+fmtPrice(x.price)}</button>` : ''}${x.kind==='acc'?'<p>Fit on the equipped musket from Inventory. Scope lenses change view zoom only; other finishes are cosmetic.</p>':''}${finishGuide}`:'<p class="muted">Pick an upgrade or accessory.</p>')+
    workshopGuide+
    `<section class="musk-work-ledger" aria-label="Owned account upgrades"><small>Account upgrades</small>${MUSK_TRACKS.map(t=>'<div class="musk-work-ledger-row">'+workshopMark(t.id)+'<span>'+esc(t.name)+'</span>'+workshopTiers(lv[t.id])+'<b>'+lv[t.id]+'/3</b></div>').join('')}${skinOn?'<small>Gilded finish unlocked</small>':''}</section><p class="muted">Shop tiers don’t add damage. Rank caps the tiers that apply: common ${RANK_CAP.common} · rare ${RANK_CAP.rare} · epic+ ${RANK_CAP.epic}.</p></div>`;
  const ownButton=$('[data-work-own]',det);if(ownButton)ownButton.onclick=()=>{
    if(!open||view.tab!=='muskupg'||!ownButton.isConnected)return;
    closeShop();window.dispatchEvent(new CustomEvent('pfp-gunsmith-inventory'));
  };
  const b = $('[data-mb]', det); if (b) b.onclick = async () => { b.disabled = true; b.textContent = '…';
    const visit=shopVisit, source=provider, vendor=view.vendor;
    const r=active?await provider.buyParts?.(x.kind==='acc'?x.key:'gear:'+x.key,state.gunsmith.scope):await (x.kind==='acc'?provider.buyAcc?.(x.key):provider.buy('gear',x.key)); if(visit!==shopVisit||source!==provider||vendor!==view.vendor)return;if (r?.state) state = r.state;
    if (r?.ok) keeperReceipt(visit,source,vendor);
    if (!r?.ok) toast(String(({ 'not enough gold': 'not enough Booty', 'not enough Booty': 'not enough Booty' }[r?.error] || r?.error || 'could not buy')).toUpperCase()); else toast(x.kind === 'acc' ? `${x.it.name} · IN YOUR INVENTORY` : 'UPGRADED'); renderMuskUpg(); };
  $('.ishop-foot', root).textContent = state.source === 'mock' ? 'PREVIEW · mock data, nothing is spent' : active?'Paid with earned Musket Parts · '+money+' available':mode==='off'?'Paid from your Battle Royale Booty · musket upgrades work in the MUSKET RANGE':'Gunsmith unavailable · no purchase submitted';
}
function openUpgrades() { // [Timothy] UPGRADES tab: hand over to the ship upgrades panel (js/shop.js, opened in island mode)
  let ok = false; try { ok = !!window.PFP_OPEN_UPGRADES(); } catch (e) { console.warn('[shop] upgrades', e); }
  if (ok) closeShop(); else toast('Ship upgrades are at your own berth workshop.');
}
// [v6-store-clothes] CHANGING ROOM preview: the whole pirate (or crew member) in everything equipped now, this item on top
function fullBodyOpts(it) {
  if (it.crew) { const g=eqState(),w=crewGear({...getCrewLoadout(),...g});return {frame:'full',wear:{...w,[it.base]:undefined}}; }
  const w = { ...getLocalGear() }; delete w[it.slot]; return { frame: 'full', wear: w };
}
function detail(x) {
  stopPreview();
  const d = $('.ishop-detail', root); d.innerHTML = ''; if (ottoSkins()&&!ottoSkinStock(state).some(it=>it.id===x?.key))x=null; if (!x) { $('.ishop-actbar', root).innerHTML = ''; return; }
  const s = statusOf(x);
  d.append(x.kind === 'skin' ? realOr(x.key) : gearThumb(x.it, true, view.tab === 'wardrobe' ? fullBodyOpts(x.it) : null));   // [v6-store-clothes] CHANGING ROOM: full body in everything worn
  const rows = s.g ? goalRowsHtml(s.g, modesNow()) : '';
  const btn = x.it.slot==='scuba'&&s.owned?'<button type="button" class="ishop-act ghost" disabled>AUTO WORN IN WATER</button>':{ equipped: '<button type="button" class="ishop-act ghost" disabled>EQUIPPED ✓</button>', owned: '<button type="button" class="ishop-act big" data-a="equip">EQUIP</button>',
    locked: `<button type="button" class="ishop-act" disabled>${x.it.grant === 'prestige' ? 'PRESTIGE TO UNLOCK · FREE' : 'REACH THE GOAL FIRST'}</button>`, poor: `<button type="button" class="ishop-act" disabled>NEED ${fmtGold(x.it.price - state.gold)} MORE</button>`,
    buy: `<button type="button" class="ishop-act big" data-a="buy">BUY · ${fmtGold(x.it.price)}</button>`, soon: '<button type="button" class="ishop-act" disabled>COMING SOON</button>', found: '<button type="button" class="ishop-act" disabled>FOUND IN TREASURE CHESTS ONLY</button>', needbuy: `<button type="button" class="ishop-act" data-a="goto">🔒 BUY IN ${VENDORS[gearStoreForSlot(x.it.base || x.it.slot)].name}</button>` }[s.k];
  const utilityText=x.it.slot==='rod'&&x.it.id==='fishing_pole'&&s.owned;
  d.insertAdjacentHTML('beforeend', `<div class="ishop-info"><h4>${esc(displayName(x.name))}</h4>
    <div class="ishop-pr">${x.it.price ? fmtGold(x.it.price) : 'FREE'}${s.owned ? ' · <b>OWNED</b>' : ''}${s.k === 'soon' ? ' · <b>COMING SOON</b>' : ''}</div>
    ${s.k === 'soon' ? '<div class="ishop-gl">Goes on sale when it shows on your pirate.</div>' : ''}
    ${s.g ? `<div class="ishop-gl">${x.it.grant === 'prestige' ? (s.g.done ? '<b>UNLOCKED · FREE</b>: your prestige reward' : `Prestige reward · <b>FREE</b> at <b>${esc(goalLine(x, s.g))}</b>`) : s.g.done ? (s.owned ? 'Goal reached' : 'Goal reached: you can buy it') : s.g.nostats ? `Goal unlocks buying · <b>${esc(s.g.rows.map(r => r.fmt === 'prestige' ? `PRESTIGE ${r.need}` : r.fmt === 'kd' ? `K/D ${r.need}` : `${r.need.toLocaleString('en-US')} ${r.label}`).join(' + '))}</b>` : `Goal unlocks buying · <b>${esc(goalLine(x, s.g))}</b>`}${s.g.proposed ? ' <em class="ishop-prop">proposed goal</em>' : ''}</div>${rows}` : ''}
    ${x.kind === 'skin' && x.key === 'commodore' && !s.owned && s.k !== 'equipped' ? '<div class="ishop-gl"><b>Harbor only.</b> Land the final hit on the Commodore. Assists and Storm Hunt do not count.</div>' : ''}
    ${x.it.use === 'once' && s.k !== 'soon' ? `<div class="ishop-gl">One use: marks ${esc(x.it.dig)} on your island map</div>` : ''}
    ${utilityText?'<button type="button" class="ishop-act ghost" disabled>MANAGE IN INVENTORY</button>':btn}</div>`);
  if (x.it.slot!=='rod'&&view.tab === 'wardrobe' && s.k === 'equipped' && x.kind === 'gear' && x.it.slot!=='scuba') { const off = itemsFor().find(y => y.it.slot === x.it.slot && y.it.price === 0 && y.it.free && y.key !== x.key);   // [v6-store-clothes] take it off = the slot's free default
    if (off) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ishop-act ghost'; b.textContent = 'TAKE OFF'; b.onclick = () => doEquip(off); $('.ishop-info', d)?.append(b); } }
  const a = $('[data-a]', d); if (a) a.onclick = e => a.dataset.a === 'goto' ? openShop({ vendor: gearStoreForSlot(x.it.base), tab: 'gear', slot: x.it.base, item: `${x.it.base}:${x.it.id}` }) : a.dataset.a === 'buy' ? confirmBuy(x, e.currentTarget) : doEquip(x);
  { const bar = $('.ishop-actbar', root), main = $('.ishop-info > .ishop-act', d); bar.innerHTML = ''; // [Emerly] phones: the same EQUIP / BUY button pinned under the detail, always on screen (CSS shows it on phones only)
    if (main) { const c = main.cloneNode(true); c.insertAdjacentHTML('afterbegin', `<span class="ishop-actn">${esc(displayName(x.name))}</span>`); if (a) c.onclick = a.onclick; bar.append(c); }
    const off = [...d.querySelectorAll('.ishop-info > .ishop-act')].find(b => b.textContent === 'TAKE OFF');
    if (off) { const b = off.cloneNode(true); b.onclick = off.onclick; bar.append(b); } }
  if (x.kind === 'gear' && x.it.weapon) $('.ishop-pr', d)?.insertAdjacentHTML('afterend', x.it.slot === 'sword' // [Timothy] WEAPON STORE
    ? '<div class="ishop-gl">Drawn in the <b>SWORD PIT</b>. Pit KOs pay nothing and never count towards goals.</div>'
    : '<div class="ishop-gl">Shouldered at the <b>MUSKET RANGE</b>. Range KOs pay nothing and never count towards goals.</div>');
  if (x.kind === 'gear' && x.it.levels) $('.ishop-pr', d)?.insertAdjacentHTML('afterend', `<div class="ishop-gl"><i class="ishop-rar r-common">LV 1 · COMMON</i>${x.it.findOnly ? 'Find the base model in <b>treasure chests</b>.' : 'Sold at <b>LV 1</b>.'} A legendary treasure map can yield a unique <b>LV 16 collectible relic</b>; ordinary upgraded guns keep their own appearance. Upgrade this exact gun in your <b>INVENTORY</b>. The current required parts and any other cost are shown before spending. Rarity rises every 5 levels. ${MUSK_BANDS}.</div>`); // [musket-levels]
  if (x.kind === 'gear' && x.it.id === 'scuba_kit' && x.it.slot === 'scuba') {
    $('.ishop-pr', d)?.insertAdjacentHTML('afterend', '<div class="ishop-gl"><b>Diving outfit</b> · automatically worn in water by you and your crew when owned. Up to 2 minutes of underwater air for the captain. Surface to refill.</div>');
  } else if (x.it.slot==='rod') { if(x.it.id==='fishing_pole') $('.ishop-pr', d)?.insertAdjacentHTML('afterend','<div class="ishop-gl">Equip this pole in Inventory to fish from shore, a stationary canoe or an anchored ship. Cast into visible water; reel in when a fish bites.</div>'); }
  if (x.it.crew) { // [Timothy] CREW SHOP
    $('.ishop-pr', d)?.insertAdjacentHTML('afterend', `<div class="ishop-gl">For your <b>whole crew</b> · deck crew, gunners + the crew ashore. Your own pirate is not changed.${VENDORS.crew.dress ? ' Free in the CREW ROOM for any gear you own.' : x.it.price ? '' : ' Part of the free crew uniform.'}</div><div class="ishop-gl">Crew now wear: <b>${esc((CREW_ITEMS.find(i => i.slot === 'crewhat' && i.id === eqGear('crewhat')) || {}).label || '')}</b> + <b>${esc((CREW_ITEMS.find(i => i.slot === 'crewoutfit' && i.id === eqGear('crewoutfit')) || {}).label || '')}</b></div>`); }
  if (x.kind === 'gear' && x.it.maleOnly) $('.ishop-pr', d)?.insertAdjacentHTML('afterend', `<div class="ishop-gl">Male pirates only${getLocalGear().body ? ' · <b>not shown on your female pirate</b>' : ''}</div>`); // [Raul shop2 fixes]
  if (x.kind === 'gear' && x.it.slot === 'parrot' && PET_RARITY[x.it.id]) $('.ishop-pr', d)?.insertAdjacentHTML('afterend', `<div class="ishop-gl"><i class="ishop-rar r-${PET_RARITY[x.it.id].toLowerCase()}">${PET_RARITY[x.it.id]}</i> Flies beside your pirate · never perches</div>`); // [Timothy] PET STORE
  if (x.it.slot === 'parrot' && x.it.id === 'parrot_green' && view.tab !== 'wardrobe') d.insertAdjacentHTML('beforeend', '<div class="ishop-gl">Each purchase is its own inventory parrot. Name it, give treats & unlock colors at your ship hull cage. Trade birds at the Marketplace.</div>');
  if (x.kind==='gear'&&s.owned) {
    const it=x.it, crew=it.crew===true, slot=it.base||it.slot;
    const visual=crew?(it.slot==='crewhat'&&it.id===CREW_DEFAULT.crewhat?'none':crewVisualId(it.slot,it.id)):it.id;
    const spec=wardrobePalette(slot,visual);
    if(spec){
      const [key,,category]=spec, saveKey=crew?'crew'+key:key;
      const change=crew?(key==='hatColor'?provider.crewHatColor?.bind(provider):key==='outfitColor'?provider.crewOutfitColor?.bind(provider):provider.crewCapeColor?.bind(provider)):null;
      if(!crew||(change&&(key!=='outfitColor'||state?.crewOutfitTone===true))){
        const color=()=>crew?(state.equipped?.gear?.[saveKey]|0):(getLocalGear()[key]|0);
        const row=document.createElement('button');row.type='button';
        row.className='ishop-act ghost ishop-clothcol';row.dataset.wardrobeTone=slot;
        row.disabled=eqGear(it.slot)!==it.id;
        row.textContent=row.disabled?'Equip to change color':category+' color: '+wardrobeToneName(slot,visual,color());
        d.append(row);
        row.onclick=()=>{
          if(!open||view.sel!==x.key||eqGear(it.slot)!==it.id)return;
          const visit=shopVisit,source=provider;
          // Stop the detail animation while the bounded still preview owns attention.
          stopPreview();
          wardrobeToneClose=openWardrobePalette({parent:root,slot,item:visual,label:displayName(x.name),crew,start:color(),
            wear:crew?crewGear({...getCrewLoadout(),...eqState()}):getLocalGear(),
            look:crew?CREW_LOOK:{},
            async onApply(i){
              if(!open||visit!==shopVisit||source!==provider||eqGear(it.slot)!==it.id)return false;
              if(!crew){setLocalGear({[key]:i});return (getLocalGear()[key]|0)===i;}
              const reply=await change(i,saveKey);
              if(!open||visit!==shopVisit||source!==provider||reply?.source!=='live'||(key==='outfitColor' ? reply.crewOutfitTone!==true||reply.equipped?.gear?.[saveKey]!==i : (reply.equipped?.gear?.[saveKey]|0)!==i))return false;
              state=reply;return true;
            },
            onClose(){
              wardrobeToneClose=null;
              if(open&&visit===shopVisit){render();((view.sel===x.key&&$('.ishop-clothcol',root))||$('.ishop-x',root))?.focus({preventScroll:true});}
            }});
        };
      }
    }
  }
  if (x.kind === 'gear' && x.it.side) { // [Timothy] hook / peg leg: LEFT or RIGHT arm / leg (free, any time; saved + sent to other players)
    const cur = getLocalGear()[x.it.side] === 'L' ? 'L' : 'R', w = document.createElement('div'); w.className = 'ishop-side'; w.setAttribute('role', 'radiogroup'); w.setAttribute('aria-label', 'Side');
    w.innerHTML = ['L', 'R'].map(k => `<button type="button" role="radio" data-side="${k}" aria-checked="${k === cur}" class="${k === cur ? 'on' : ''}">${k === 'L' ? '◀ LEFT' : 'RIGHT ▶'}</button>`).join('');
    w.querySelectorAll('button').forEach(b => b.onclick = () => setLocalGear({ [x.it.side]: b.dataset.side }));
    $('.ishop-info', d)?.append(w); }
}
// Equipped crew look for the full-body wardrobe preview.
const eqState = () => { const g = { ...(state?.equipped?.gear || {}) }; for (const k of Object.keys(CREW_DEFAULT)) g[k] = eqGear(k); for (const k of ['crewcapeColor', 'crewpantsColor', 'crewbootsColor']) if (state?.equipped?.gear?.[k]) g[k] = state.equipped.gear[k]; return g; };
function confirmBuy(x, trigger) {
  const otto=ottoSkins(), ticket=shopVisit, source0=provider;
  const current=()=>open&&ticket===shopVisit&&source0===provider&&(!otto||ottoSkins());
  const available=()=>!otto||ottoSkinStock(state).some(it=>it.id===x.key&&state.gold>=it.price&&(!it.milestone||goalProgress(liveGoal(it),state.stats)?.done===true));
  if(!current()||!available())return;
  confirmReturnFocus = trigger;
  const box = $('.ishop-confirm', root), cb = $('.ishop-cbox', box);
  cb.innerHTML = ''; cb.append(x.kind === 'skin' ? realOr(x.key) : gearThumb(x.it));
  cb.insertAdjacentHTML('beforeend', `<h4 id="ishop-confirm-title">BUY ${esc(displayName(x.name))}?</h4><p class="ishop-math"><span>${fmtGold(state.gold)}</span> − <b>${fmtGold(x.it.price)}</b> = <span>${fmtGold(state.gold - x.it.price)}</span></p>
    <p class="muted">Paid from your Battle Royale Booty. ${x.kind === 'skin' ? 'Cosmetic only.' : (x.it.crew ? 'For your crew (not your own pirate) on every device with this save.' : 'Yours on every device with this save.')}</p>
    <div class="ishop-cbtns"><button type="button" class="ghost" data-c="no" autofocus>CANCEL</button><button type="button" class="big" data-c="yes">CONFIRM</button></div><p class="ishop-err" aria-live="assertive"></p>`);
  box.classList.remove('hidden'); $('[data-c="no"]', cb).focus({ preventScroll: true });
  $('[data-c="no"]', cb).onclick = () => hideConfirm();
  $('[data-c="yes"]', cb).onclick = async (e) => { if(!current()||!available()){hideConfirm(false);if(open)render();return;}e.target.disabled = true; e.target.textContent = '…';
    const visit=shopVisit, source=provider, vendor=view.vendor;
    let r;try{const dynamicRow=itemsFor().find(y=>y.key===x.key&&y.kind===x.kind&&y.it.price===x.it.price);r=await retailCheckout({shop:vendor,id:x.kind+':'+x.key,qty:1,price:x.it.price,confirm:true,dynamicRow},{gear:q=>source.buy('gear',q.item.key,{price:q.unitPrice}),skin:q=>source.buy('skin',q.item.key,{price:q.unitPrice,vendor})});}catch(e){r={ok:false,error:e.message};}if(!current())return;state=r.state||state;
    if (!r.ok) { $('.ishop-err', cb).textContent = String(r.error || 'could not buy').toUpperCase(); e.target.disabled = false; e.target.textContent = 'CONFIRM'; return; }
    keeperReceipt(visit,source,vendor);
    hideConfirm(false); render(); toast(otto?`${x.name} added to your berth workshop`:x.it?.crew ? `Your crew can wear ${x.name} (CREW ROOM)` : `${x.name} is yours`); };
}
function hideConfirm(restore = true) {
  $('.ishop-confirm', root).classList.add('hidden');
  const trigger = confirmReturnFocus;
  confirmReturnFocus = null;
  if (restore && trigger?.isConnected && trigger.getClientRects().length) trigger.focus({ preventScroll: true });
}
async function doEquip(x) {
  if(x.it?.slot==='rod'){toast('Equip or unequip your fishing pole in Inventory.');return;}
  const before=state, source=provider, visit=shopVisit, vendor=view.vendor;
  let reply;
  try{reply=await source.equip(x.kind,x.it?.winter?'hat:none':x.key);}catch(e){
    if(open&&source===provider&&visit===shopVisit&&vendor===view.vendor)toast('Could not change clothes. Try again.');
    return;
  }
  // The live provider has already adopted confirmed gear. A closed/replaced
  // shop must not rebuild hidden previews, overwrite a newer visit, or apply
  // a second local uniform. No replay of the server write.
  if(!open||source!==provider||visit!==shopVisit||vendor!==view.vendor)return;
  state=reply||before;
  if ((x.it?.collection || collectionItem(before.collection?.equipped?.[x.it?.slot])) && state.collection?.equipped?.[x.it.slot]!==x.it.id){toast('The server did not confirm that outfit.');render();return;}
  if (x.it?.slot === 'hat' && !x.it.collection) chooseHat(x.it.id);
  if (x.it?.crew) setCrewLoadout(state.equipped?.gear || {}); render(); }
function toast(t) { const el = document.createElement('div'); el.className = 'ishop-toast'; el.textContent = t; $('.ishop-panel', root).appendChild(el); setTimeout(() => el.remove(), 2200); }

// ---------- API ----------
export async function openShop(opts = {}) {
  if (PILLY_ENABLED && opts.vendor === 'pets') window.PFP_PILLY?.refresh();
  if (ON_PORTAL || !provider) return false; // crypto-free portal builds: no Battle Royale, no shared gold, so no shop
  if (opts.vendor === 'pets' && open && view.vendor === 'pets') return true;
  if (!root) build();
  const trigger = open ? null : document.activeElement;
  const v = VENDORS[opts.vendor] ? opts.vendor : 'shop', V = VENDORS[v];
  const sTab = tabForSlot(V, opts.slot);   // [V6 store] a boots / pants link opens the SHOES & PANTS tab
  let lastTab = null; try { lastTab = localStorage.getItem('pfp_shop_tab_' + v); } catch {}   // [v6-store-clothes] remember BUY GEAR / CHANGING ROOM
  // [t1714u] ignore a stale saved tab that is not in this vendor's tabList (e.g. opening MUSKET UPGRADES after visiting WEAPON STORE)
  if (lastTab && !V.tabs.includes(lastTab)) lastTab = null;
  let tab = sTab || null;
  if (!tab && opts.tab && V.tabs.includes(opts.tab) && !(opts.tab === 'gear' && lastTab === 'wardrobe')) tab = opts.tab;
  else if (!tab && opts.tab === 'muskupg' && (V.tabs.includes('muskupg') || (V.weapons && v === 'weapons'))) tab = 'muskupg';
  if (!tab) tab = V.tabs.includes(lastTab) ? lastTab : V.tabs[0];
  const slot0 = (V.slots && V.slots.length) ? V.slots[0] : null;
  const extraSlots = v === 'wardrobe' || v === 'accessories' ? ['trim'] : v === 'crew' ? ['crewtrim'] : v === 'clothes' ? ['scuba'] : [];
  const slot = sTab || ((V.slots.includes(opts.slot) || extraSlots.includes(opts.slot)) ? opts.slot : slot0);
  view = { vendor: v, tab, slot, trimCategory: isTrimSlot(slot) ? trimCategory(String(opts.item || '').split(':').pop()) : null, sel: opts.item || null, title: typeof opts.title === 'string' ? opts.title : null };
  gridKey = ''; filterText = ''; filterMode = 'all';
  endNpcLine('keeper'); physicalCounter=opts.from==='island';
  const visit = ++shopVisit;
  if (V.pets) {
    state = null; petFailed = false; petBalance = null;
    if (!open) shopReturnFocus = trigger;
    open = true; root.classList.remove('hidden'); document.documentElement.classList.add('shop-open'); render();
    root.querySelector('.av-close')?.focus({preventScroll:true});
    try { dispatchEvent(new CustomEvent('pfp-shop', { detail: { open: true, vendor: v } })); } catch {}
    loadPetBalance();
    return true;
  }
  if (!skinMod) try { const [a, b, c] = await Promise.all([import('./skins.js'), import('./pvpSkins.js'), import('./skinPreview.js')]); skinMod = { skinSwatch: a.skinSwatch, pvpSkin: b.pvpSkin, previewCards: c.previewCards }; } catch { skinMod = null; }
  if (visit !== shopVisit) return false;
  const loaded = await provider.load({vendor:v,recover:true}); if (visit !== shopVisit || !loaded) return false; // offline: the caller shows a toast
  state = loaded;
  if (!open) shopReturnFocus = trigger;
  open = true; root.classList.remove('hidden'); document.documentElement.classList.add('shop-open'); render();
  if(['accessories','wardrobe'].includes(v))readTreasureAccessories().then(()=>{if(open&&visit===shopVisit)renderTreasureButton();});
  $(view.tab === 'wardrobe' && $('.ishop-look',root) ? '.ishop-look' : '.ishop-x', root)?.focus({preventScroll:true});
  try { dispatchEvent(new CustomEvent('pfp-shop', { detail: { open: true, vendor: v } })); } catch {}
  return true;
}
export function closeShop() {
  if (!open) return; closeTreasureAccessoryDialog(); endNpcLine('keeper'); physicalCounter=false;shopVisit++;
  // Revoke the preview jobs synchronously before releasing the game input
  // lock. Deferred GPU disposal must not block the close click itself.
  releaseGearPreviews();
  wardrobeToneClose?.();wardrobeToneClose=null; petBalance = null; disposePetCounter(); newPreview?.closeNewWardrobePreview?.(); newPreview = null; stopPreview(); open = false; root.classList.add('hidden'); hideConfirm(false); document.documentElement.classList.remove('shop-open');
  releaseParrotPreviews(root);
  if (skinMod) try { import('./skinPreview.js').then(m => m.pausePreviews?.()); } catch {}
  try { dispatchEvent(new CustomEvent('pfp-shop', { detail: { open: false } })); } catch {}
  const trigger = shopReturnFocus; shopReturnFocus = null;
  const focus = document.activeElement;
  if ((focus === document.body || root.contains(focus)) && trigger?.isConnected &&
      !trigger.closest('[inert],[hidden],[aria-hidden="true"]') && trigger.getClientRects().length) {
    trigger.focus({ preventScroll: true });
  }
}

// temporary harbor-menu entry (flag only): a button in the BATTLE ROYALE menu, above its SKINS list
function entry() {
  if (!shopFlag()) return;
  const put = () => { const card = $('#pvp-menu .pvp-card'), sub = card && [...card.querySelectorAll('.pvp-sub')].find(e => /SKINS/.test(e.textContent)); if (!sub || $('#pvp-shop-open')) return !!sub;
    const b = document.createElement('button'); b.id = 'pvp-shop-open'; b.type = 'button'; b.className = 'ghost'; b.innerHTML = '🏝 SHOP <small class="muted">ship skins for Booty</small>';
    b.onclick = () => openShop({ vendor: 'shop', tab: 'skins' }); sub.before(b); return true; };
  if (!put()) { const t = setInterval(() => put() && clearInterval(t), 500); setTimeout(() => clearInterval(t), 20000); }
}
// [Timothy] BANKSY: skins are bought / equipped only at the island ship shop, so the menu button is gone (entry() kept for reference, not called)
window.PFP_SHOP = { openShop, closeShop, isShopOpen, setShopProvider, mockProvider };
window.PFP_ISLAND_SHOP = { openShop, closeShop, isShopOpen, setShopProvider, mockProvider }; // [Timothy] js/shop.js also sets window.PFP_SHOP (upgrade shop); whichever loads last wins, so tests use this one
if (!ON_PORTAL) { window.openShop = openShop; window.closeShop = closeShop; window.isShopOpen = isShopOpen; }
export const refreshShop = () => {
  if (!open || !provider) return;
  if (view.vendor === 'pets') { loadPetBalance(); return; }
  const visit = shopVisit;
  provider.load().then(st => { if (st && open && visit === shopVisit) { state = st; render(); } });
};

// Use the original island CREW ROOM panel, including its fonts, colours and previews.
let hullCrewGeneration = 0;
export async function openHullCrewRoom(member = 0) {
  const generation = ++hullCrewGeneration;
  VENDORS.crew.dress = true; VENDORS.crew.tabs = ['wardrobe'];
  const opened = await openShop({ vendor: 'crew', tab: 'wardrobe', title: 'CREW ROOM · DRESS YOUR CREW' });
  if (generation !== hullCrewGeneration) { if (opened && view.vendor === 'crew') closeShop(); return; }
  if (opened) setCrewLoadout(state.equipped?.gear || {});
}
export function closeHullCrewRoom() { hullCrewGeneration++; if (open && view.vendor === 'crew') closeShop(); }
