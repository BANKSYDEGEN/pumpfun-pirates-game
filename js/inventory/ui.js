import {foodHp,rumArmor,ARMOR_MAX,displayGain} from './foodUse.js';
import { restorePadFocus } from '../gamepad.js';
import { confirmedRod, confirmedRodOwned, confirmedScuba, confirmedScubaOwned, confirmedCollection } from '../collectionAuthority.js';
import { chooseFittingArt, confirmFittingArt } from '../musketFittingArt.js';
import { fittingPanel } from './fittingPanel.js';
import {captureVoyage} from '../dock/voyageEvents.js';
import { createTradePanel } from './tradePanel.js';
import { tradeStyle } from './tradeStyle.js';
import { marketLimits, normalizeListings } from './trade.js';
import { getPackPreferences, setPackPreferences } from './packPreferences.js';
import { escHtml } from '../safe.js';
import { itemGuide } from './itemGuide.js';
import {gunsmithLevelParts} from '../gunsmithContract.js';
import { packStyle } from './packStyle.js';
import { icon, panelHtml, paintHeader, tabsHtml, itemCard, numberControls, validateFields } from './packPanel.js';
import { cleanText, shownSlots, bindCopies, stackCopies, intInRange, available } from './pack.js';
import { formatGoldAmount } from '../goldFormat.js';
import { domConfirm } from '../domConfirm.js'; // [pad-parity] in-page confirm (a pad can drive it)
import { itemIconHtml, itemIconFallbackAttrs } from './itemIcon.js';
import { parrotUpgradeState, parrotUpgradeFeedback } from './parrotUpgrade.js';
// [inventory] THE INVENTORY GRID (BANKSY 11:01-11:03 AM): the HUD MAPS button is now INVENTORY and opens a scrolling grid of item slots
// (icon + count, identical items stack, no slot / stack cap). Tap a slot: OPEN (a treasure map -> the MAPS chart, as before), EQUIP (a
// weapon), GIVE (a player + a quantity), and at a plaza shop SELL (Fish Stand / Antiques) or LIST (Marketplace). The server does every
// move (migration 036); this only shows what it says. Used items leave the grid (a dug / sold / given map, a sold fish...).
import { getSort, setSort } from './raritySort.js'; // [rarity-sort]
import { itemInfo, RARITY_COLOR, FLAGS, MARKET, KEY_RE, RARITIES, muskLevelCost, muskTierOf } from './catalog.js'; // [musket-levels]
import { wstackOn, muskRankOn, RANK_UP, RANKS, SALVAGE_PARTS, PARTS_KEY, RANK_CAP, GUN_ACC, gunAccOn, loadGunAcc, setGunAcc, gunAcc, pruneGunAcc, setGunInstances, gunInstances, applyLocalAcc } from '../musketUpgrades.js'; // [Emerly wstack / eqslots / musket-rank / gunacc / v332 per-gun]
import './islandGoods.js'; // [v375] island goods as bag items (BANKSY t1978u)
import { createGivePick } from './givePick.js'; // [give-dropdown] GIVE: pick an online pirate (or type a name), then confirm
import { countBackpackSlots, slotMeterText, isUnlimitedBag, BAGCAP_ON } from './backpackCap.js'; // [backpack-pvp]
// [item-icons] real pictures for every item (assets/items/*.webp, 256 px, lazy); a spare cosmetic uses its baked shop render. The emoji stays as the fallback.
const IMG_DIR = new URL('../../assets/items/', import.meta.url).href;
import { MUSKETS, musketForKey } from '../legendary/firearms.js';
import { LEGENDS, relicForKey } from '../legendary/collection.js';
import { itemImg, treatArt } from './itemArt.js';
export { itemImg } from './itemArt.js';
// grid label: weapons drop the rarity word (the border colour shows it), so "Legendary rusty musket" reads "Rusty Musket"
const cap = (w) => w.replace(/\b[a-z]/g, c => c.toUpperCase());
export function shortName(info) {
  if (info.kind !== 'weapon') return info.name;
  if (info.rarity === 'legendary') {
    if (info.slot === 'sword' && info.name) return info.name;
    const gun = info.slot === 'musket' && MUSKETS.find(g => g.base === info.base);
    if (gun) return gun.name; // The L16–20 badge carries the level on bag slots.
  }
  return info.base === 'blunder' ? 'Blunderbuss' : cap(`${info.base} ${info.slot}`);
}
// Count the current inventory, including its equipped rows. An upgrade changes
// the key, never the collection total. Prefer the equipped copy for its badge.
export function collectionRows({ items, equipped }, slot) {
  const isGun = slot === 'musket';
  const designs = isGun ? MUSKETS : LEGENDS;
  const find = isGun ? musketForKey : relicForKey;
  const copies = new Map();
  for (const { item, qty } of items) {
    if (!(qty > 0)) continue;
    const piece = find(item);
    if (!piece) continue;
    const old = copies.get(piece.key);
    const active = equipped?.[slot] === item;
    const level = isGun ? itemInfo(item)?.level : 0;
    if (!old || active || (!old.active && level > old.level)) copies.set(piece.key, { active, level });
  }
  return designs.map(piece => ({ piece, copy: copies.get(piece.key) }));
}
const icoHtml = (key, info, eager=false) => {
  const u = itemImg(key, info); if (!u) return `<i>${escHtml(info.icon || '❔')}</i>`;
  const fb = info.kind === 'weapon' ? `${IMG_DIR}wpn_${info.slot}_${info.base}.webp` : '';
  const emoji = info.icon || '❔';
  return `<i><img src="${escHtml(u)}" alt="" loading="${eager?'eager':'lazy'}" decoding="async" ${itemIconFallbackAttrs(emoji,fb&&info.rarity==='legendary'?fb:'')} ></i>`;
};
const CSS = `
#inv-panel{position:fixed;inset:0;z-index:62;display:none;background:rgba(10,7,4,.72);font-family:'Just Another Hand',cursive;color:#f4e2bb;touch-action:manipulation}
#inv-panel.on{display:flex;align-items:center;justify-content:center}
#inv-panel .iv-box{width:min(620px,92vw);height:auto;max-height:min(80vh,700px);max-height:min(80dvh,700px,calc(100dvh - 16px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px)));overflow:hidden;display:flex;flex-direction:column;background:#2a1a0c;border:3px solid #ffcd77;border-radius:16px;box-shadow:0 10px 40px #000}
#inv-panel .iv-head{flex:none;display:flex;align-items:center;gap:10px;padding:10px 14px 6px;font-size:30px;letter-spacing:.05em;color:#ffcd77}
#inv-panel .iv-head small{font-size:18px;color:#cdb68c;flex:1}
#inv-panel .iv-slots{font:bold 16px system-ui,sans-serif;padding:2px 10px;border-radius:999px;border:2px solid #ffcd77;background:#1a0f07;color:#ffcd77;letter-spacing:.04em}
#inv-panel .iv-slots.warn{border-color:#ffb020;color:#ffb020;background:#2a1a06}
#inv-panel .iv-slots.full{border-color:#ff4a3d;color:#ffd0c8;background:#2a0c0a}
#inv-panel .iv-slots.owner{border-color:#ffd700;color:#ffd700;background:#2a2208}
#inv-panel .iv-x{width:44px;height:44px;border-radius:50%;border:2px solid #ffcd77;background:#1a0f07;color:#ffcd77;font-size:22px;cursor:pointer}
#inv-panel .iv-tabs{flex:none;display:flex;gap:6px;padding:0 14px 6px}
#inv-panel .iv-tabs button{font:20px 'Just Another Hand',cursive;padding:4px 12px 2px;border-radius:10px;border:2px solid rgba(255,205,119,.4);background:#1a0f07;color:#f4e2bb;cursor:pointer}
#inv-panel .iv-tabs button.on{border-color:#ffcd77;background:#5a3410;color:#fff}
#inv-panel .iv-grid{flex:1 1 auto;min-height:120px;overflow-y:auto;-webkit-overflow-scrolling:touch;display:grid;grid-template-columns:repeat(auto-fill,minmax(70px,1fr));grid-auto-rows:minmax(72px,auto);gap:8px;padding:8px 14px 12px;align-content:start}

#inv-panel .iv-slot.iv-leg{box-shadow:0 0 0 2px #ffd24a,0 0 14px rgba(255,205,60,.65),inset 0 0 18px rgba(255,200,80,.18);border-color:#ffd24a!important}
#inv-panel .iv-slot .iv-accpip{position:absolute;left:4px;bottom:4px;font:bold 11px system-ui,sans-serif;color:#ffcd77;background:rgba(0,0,0,.55);border-radius:6px;padding:0 4px;letter-spacing:.02em}
#inv-panel .iv-acc i img{width:100%;height:100%;object-fit:contain}
#inv-panel .iv-slot{position:relative;width:100%;height:100%;min-height:0;aspect-ratio:auto;box-sizing:border-box;border-radius:12px;border:3px solid #6b4a24;background:radial-gradient(#4a3018,#24160a);display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;padding:2px;overflow:hidden}
#inv-panel .iv-slot.sel{outline:3px solid #fff;outline-offset:1px}
#inv-panel .iv-slot.iv-open{border-style:dashed;border-color:#4a3420;background:rgba(36,22,10,.55)}#inv-panel .iv-slot.iv-from{opacity:.35}#inv-panel .iv-slot.iv-over{outline:3px dashed #ffcd3c;outline-offset:1px}#inv-panel.iv-moving .iv-slot{cursor:copy}#inv-panel .iv-slot u{position:absolute;left:5px;top:2px;font:bold 11px system-ui,sans-serif;text-decoration:none;color:rgba(232,211,166,.55)}
.iv-menu{position:fixed;z-index:99999;min-width:150px;background:#24160a;border:2px solid #d9a441;border-radius:10px;padding:6px;display:flex;flex-direction:column;gap:4px;box-shadow:0 8px 24px rgba(0,0,0,.6)}.iv-menu .iv-mt{font-size:13px;color:#ffcd3c;padding:2px 4px 4px}.iv-menu button{background:#3d2a1c;color:#fff1d2;border:1px solid #6b4a24;border-radius:7px;padding:7px 10px;text-align:left;font:inherit;cursor:pointer}.iv-menu button:disabled{opacity:.45}.iv-menu button:focus-visible{outline:2px solid #ffe3a0;outline-offset:1px}
.iv-ghost{position:fixed;z-index:99999;pointer-events:none;width:72px;height:72px;transform:translate(-50%,-60%) scale(1.08);opacity:.9;box-shadow:0 8px 20px rgba(0,0,0,.6)}.iv-ghost{border-radius:12px;border:3px solid #6b4a24;background:radial-gradient(#4a3018,#24160a);display:flex;align-items:center;justify-content:center;overflow:hidden}.iv-ghost i{font-style:normal;font-size:30px;width:70%;aspect-ratio:1;display:flex;align-items:center;justify-content:center}.iv-ghost img{width:100%;height:100%;object-fit:contain}.iv-ghost span,.iv-ghost u{display:none}.iv-ghost b{position:absolute;right:4px;bottom:2px;font:bold 13px system-ui,sans-serif;color:#fff}
#inv-panel .iv-slot i{font-style:normal;font-size:32px;line-height:1;display:flex;align-items:center;justify-content:center;width:60%;aspect-ratio:1;flex:none}
#inv-panel .iv-slot i img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 2px 2px rgba(0,0,0,.55));pointer-events:none}
#inv-panel .iv-slot span{font-size:13px;line-height:.95;color:#e8d3a6;text-align:center;max-width:100%;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word;min-height:1.9em}
#inv-panel .iv-slot b{position:absolute;right:4px;bottom:2px;font:bold 15px system-ui,sans-serif;color:#fff;text-shadow:0 1px 2px #000}
#inv-panel .iv-slot em{position:absolute;left:4px;top:2px;font:bold 12px system-ui,sans-serif;font-style:normal;color:#ffcd3c}
#inv-panel .iv-eq{position:absolute;top:2px;left:4px;font-style:normal;font-size:14px;color:#1b1206;background:#7be37b;border-radius:8px;padding:0 4px;z-index:1}
#inv-panel .iv-eqs{grid-column:1/-1;display:flex;flex-direction:column;gap:4px;align-self:start;min-height:max-content;padding:2px 0 8px;border-bottom:2px solid rgba(255,205,119,.3)}/* [pad-shore] label + a NO-WRAP row: a flex-wrap row in an auto grid track was measured as one line, so the track came out short and the slots spilled over the item grid at some sizes / zooms */#inv-panel .iv-eqrow{display:flex;flex-wrap:nowrap;gap:8px;align-items:center;flex:none;overflow-x:auto;padding:2px 2px 4px}#inv-panel .iv-eqs>small{flex:none;font-size:18px;color:#ffcd77;letter-spacing:.05em}#inv-panel .iv-eqs .iv-slot{width:76px;height:76px;min-height:76px;flex:none}#inv-panel .iv-eqs .iv-acc{width:60px;min-height:52px}#inv-panel .iv-eqs .iv-acc i{font-size:22px}#inv-panel .iv-eqs .iv-acc span{font-size:10px;min-height:0}#inv-panel .iv-slot.iv-eqslot{background:radial-gradient(#3a4a28,#18200c)}#inv-panel .iv-slot.iv-eqslot u{color:#bfe39a;font-size:10px}#inv-panel .iv-accs{display:flex;flex:none;gap:6px;padding-left:6px;border-left:2px dashed rgba(191,227,154,.4)}#inv-panel .iv-slot i.iv-rk{position:absolute;right:4px;top:3px;width:auto;aspect-ratio:auto;display:block;font:bold 10px/1.3 system-ui,sans-serif;font-style:normal;color:#1b1206;border-radius:6px;padding:0 4px}
#inv-panel .iv-grid.iv-has-eqs{grid-template-rows:max-content} /* [pad-shore] the EQUIPPED strip owns row 1 at its real height (never the 76 px auto-row minimum) */
#inv-panel .iv-empty{grid-column:1/-1;text-align:center;font-size:24px;color:#cdb68c;padding:30px 0}
#inv-panel .iv-act{flex:none;max-height:min(36dvh,36vh,220px);overflow-y:auto;border-top:2px solid rgba(255,205,119,.35);padding:7px 14px 10px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:21px;min-height:0}
#inv-panel .iv-act .t{flex:1 1 100%;font-size:20px}
#inv-panel .iv-act button{font:20px 'Just Another Hand',cursive;min-height:38px;padding:3px 13px 1px;border-radius:12px;border:2px solid #ffcd77;background:#7a4a10;color:#fff;cursor:pointer}
#inv-panel .iv-act small.iv-note.iv-relic-note{font:13px/1.35 Georgia,serif;color:#e3c998}
#inv-panel .iv-guide{flex:1 1 100%;min-width:0;font:14px Georgia,serif;color:#ffdfa0;border-top:1px solid #b584446b}
#inv-panel .iv-guide summary span{float:right;font:600 12px/1.4 system-ui;color:#ebd1a8}
#inv-panel .iv-guide summary span.full{color:#adf0ba}
#inv-panel .iv-guide summary{cursor:pointer;padding:11px 3px;letter-spacing:.02em}
#inv-panel .iv-guide summary:focus-visible{outline:2px solid #ffcd77}
#inv-panel .iv-relics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:5px}
#inv-panel .iv-relics article{display:flex;align-items:center;gap:7px;padding:5px 8px;border:1px solid #b584446b;border-radius:6px;line-height:1.24;background:radial-gradient(circle at 25px 47%,#273846,#0b141e)}
#inv-panel .iv-relics article.owned{border-color:#c59a60}
#inv-panel .iv-relics article.owned span:last-child{color:#a9e9c6}
#inv-panel .iv-relics img{width:64px;height:64px;object-fit:contain;flex:none}
#inv-panel .iv-relics article:not(.owned) img{filter:saturate(.45);opacity:.75}
#inv-panel .iv-relics span{display:block;font:11px/1.4 system-ui;color:#ecd5ac}
#inv-panel .iv-act button[disabled]{opacity:.45}
#inv-panel .iv-act input{font:18px system-ui,sans-serif;min-height:36px;width:120px;border-radius:10px;border:2px solid #ffcd77;background:#1a0f07;color:#fff;padding:0 8px}
#inv-panel .iv-act input.n{width:68px}
#inv-panel .iv-act small.iv-note{flex:1 1 100%;font-size:15px;color:#cdb68c;line-height:1.15;margin:0}
/* [v350 t1840u] controller focus */
html.pfp-pad #inv-panel .iv-slot.pad-focus,html.pfp-pad #inv-panel .iv-act button.pad-focus,html.pfp-pad #inv-panel .iv-tabs button.pad-focus,
#inv-panel .iv-slot:focus-visible,#inv-panel .iv-act button:focus-visible,#inv-panel .iv-tabs button:focus-visible{
  outline:3px solid #ffcd77 !important;outline-offset:2px !important;box-shadow:0 0 0 5px rgba(22,22,22,.75),0 0 16px 3px rgba(255,205,119,.7) !important;z-index:2}
#inv-panel .iv-slot{outline:none}#inv-panel .iv-act button,#inv-panel .iv-tabs button{outline:none}
@media (min-width:900px){#inv-panel .iv-grid{grid-template-columns:repeat(7,minmax(0,1fr));grid-auto-rows:minmax(76px,auto)}}
/* [v350 t1840u] phone portrait */
@media (max-width:640px){
  #inv-panel .iv-box{width:min(100vw - 12px,96vw);border-radius:14px}
  #inv-panel .iv-head{font-size:26px;padding:8px 10px 4px;gap:8px}
  #inv-panel .iv-head small{display:none}   /* [t2001u] the slot pill already says it; the squeezed line wrapped into a tall column */
  #inv-panel .iv-x{width:40px;height:40px}
  #inv-panel .iv-tabs{padding:0 10px 4px;gap:4px;overflow-x:auto;-webkit-overflow-scrolling:touch}
  #inv-panel .iv-tabs button{font-size:18px;padding:3px 10px 1px;flex:none}
  #inv-panel .iv-grid{grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:minmax(74px,auto);gap:6px;padding:6px 10px 8px}
  #inv-panel .iv-slot{border-width:2px}
  /* [t2001u] EQUIPPED on one line on phones: a wrapped second line was not sized by the grid and slid under the items */
  #inv-panel .iv-eqrow{gap:6px;-webkit-overflow-scrolling:touch}#inv-panel .iv-eqs>small{display:none}
  #inv-panel .iv-eqs .iv-slot{width:62px;height:62px;min-height:62px}#inv-panel .iv-eqs .iv-acc{width:46px;height:62px;min-height:62px}#inv-panel .iv-accs{gap:4px;padding-left:4px;flex:none}
  #inv-panel .iv-slot i{font-size:26px}
  #inv-panel .iv-slot span{font-size:11px}
  #inv-panel .iv-act{max-height:min(38dvh,38vh,240px);padding:6px 10px 8px;gap:5px}
  #inv-panel .iv-act .t{font-size:18px}
  #inv-panel .iv-act button{min-height:36px;padding:3px 11px 1px;font-size:18px}
  #inv-panel .iv-act small.iv-note{font-size:13px}
}
/* [v350 t1840u] phone landscape / short screens */
@media (max-height:520px){
  #inv-panel.on{align-items:stretch;padding:env(safe-area-inset-top,0px) 6px env(safe-area-inset-bottom,0px)}
  #inv-panel .iv-box{width:min(100vw - 10px,760px);height:calc(100dvh - 10px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));max-height:calc(100dvh - 10px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));border-radius:12px}
  #inv-panel .iv-head{font-size:22px;padding:6px 10px 2px;margin-bottom:0;gap:6px}
  #inv-panel .iv-head small{font-size:13px}
  #inv-panel .iv-x{width:36px;height:36px;font-size:18px}
  #inv-panel .iv-tabs{padding:0 10px 2px;margin-bottom:0;gap:4px;overflow-x:auto}
  #inv-panel .iv-tabs button{font-size:16px;padding:2px 9px 0;flex:none}
  #inv-panel .iv-eqs{gap:2px;padding:0 0 4px}#inv-panel .iv-eqrow{gap:4px;padding:0 2px 2px;-webkit-overflow-scrolling:touch}
  #inv-panel .iv-eqs>small{font-size:13px;padding:0;margin:0;line-height:1.1;flex:0 0 auto;white-space:nowrap}
  #inv-panel .iv-eqs .iv-slot{width:48px;height:48px;min-height:48px}
  #inv-panel .iv-eqs .iv-acc{width:40px;height:40px;min-height:40px}
  #inv-panel .iv-eqs .iv-acc i{font-size:16px}
  #inv-panel .iv-eqs .iv-slot u{font-size:8px}
  #inv-panel .iv-eqs .iv-slot span{font-size:9px;-webkit-line-clamp:1;min-height:0}
  #inv-panel .iv-accs{gap:4px;padding-left:4px}
  #inv-panel .iv-grid{flex:1 1 0;min-height:96px;overflow-y:auto;grid-template-columns:repeat(10,minmax(0,1fr));grid-auto-rows:minmax(52px,auto);gap:4px;padding:4px 10px 6px}
  #inv-panel .iv-slot{border-width:2px;border-radius:8px;padding:1px}
  #inv-panel .iv-slot i{font-size:18px;width:50%}
  #inv-panel .iv-slot span{font-size:9px;min-height:1.1em;-webkit-line-clamp:1}
  #inv-panel .iv-act{flex:none;max-height:38dvh;overflow-y:auto;padding:4px 10px 6px;gap:4px}
  #inv-panel .iv-act .t{font-size:16px}
  #inv-panel .iv-act button{min-height:32px;padding:2px 9px 0;font-size:16px;border-radius:9px}
  #inv-panel .iv-act small.iv-note{font-size:12px}
  #inv-panel .iv-act input{min-height:30px;font-size:15px}
}
/* Keep the diagonal musket clear of its level badge, even on small slots. */
#inv-panel .iv-slot.iv-leg[data-k^="wpn:musket:"] i img{transform:translateY(10%) rotate(23deg) scale(1.06)}
#inv-panel .iv-slot.iv-leg[data-k^="wpn:musket:"] .iv-accpip{right:auto;bottom:auto;left:3px;top:16px;padding:0 3px;font:700 9px/1.2 system-ui}
#inv-panel .iv-slot.iv-leg[data-k^="wpn:musket:"] .iv-rk{z-index:1;right:2px;padding:0 3px}
@media(max-width:640px),(max-height:520px){
  #inv-panel .iv-slot.iv-leg.iv-eqslot[data-k^="wpn:musket:"] u{clip-path:inset(50%)}
  #inv-panel .iv-slot.iv-leg[data-k^="wpn:musket:"] .iv-accpip{top:3px}
  #inv-panel .iv-slot.iv-leg[data-k^="wpn:musket:"]:has(.iv-accpip) u{clip-path:inset(50%)}
}

`;
// [inventory] equip = carry: Raul's raul/items-redo exports setCarriedWeapons({sword, musket}, src) from js/pirateGear.js (he owns the gr sync).
// Feature-checked: before his branch merges the export is missing and the old gear wear path runs instead. The id is the BASE (a SWORD_IDS /
// MUSKET_IDS id), the rarity is a stat layer only, so no new mesh ids are needed.
// [starter-wpn] BANKSY t407u "basic starter sword and gun": the SERVER grants a rusty cutlass + flintlock once (migration 20261129190000, NOT
// applied yet) and equips them into an empty slot; the restore below then carries them. Nothing is invented here for a logged-out / no-bag
// pirate. ?starterwpn=0 asks inv_state to skip the grant (testing only; the server's own switch is pvp_flags 'starter_wpn').
const STARTER_WPN = !(typeof location !== 'undefined' && /[?&]starterwpn=0\b/.test(location.search || ''));
async function carry(slot, base, pv) {
  try { const G = await import('../pirateGear.js'); if (typeof G.setCarriedWeapons === 'function') { const cur = (typeof G.carriedWeapons === 'function' && G.carriedWeapons()) || {}; G.setCarriedWeapons({ sword: cur.sword ?? null, musket: cur.musket ?? null, [slot]: base }, 'inventory'); return; } } catch {}
  try { pv?.maps?.wear?.(`${slot}:${base}`); } catch {}
}
async function uncarry(slot, eq) { // [rare-equip] back to your WEAPON STORE pick (or the free default) for this slot
  try { const G = await import('../pirateGear.js'); if (typeof G.setCarriedWeapons !== 'function') return; const cur = G.carriedWeapons?.() || {}, st = G.storeWeapons?.() || {}, other = slot === 'sword' ? 'musket' : 'sword';
    if (!eq[other] && G.restoreStoreWeapons) G.restoreStoreWeapons();
    else G.setCarriedWeapons({ ...cur, [slot]: st[slot] ?? null }, eq[other] ? 'inventory' : 'profile'); } catch {} }
export function createInventory({ pvp, toast, manualDrop = () => null, treasure = null, nearbyPlayers = () => [], captureOwner = null, food = () => null }) {
  const st = document.createElement('style'); st.textContent = CSS + packStyle + tradeStyle + `
#inv-panel .iv-gear-nav{display:contents}
#inv-panel.iv-has-equipment-result .iv-gear-nav{display:flex;flex-direction:column;grid-area:3/1/4/2;min-width:0}
#inv-panel .iv-equipment{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:6px;flex:0 0 auto;margin:8px 22px 2px;color:#ffe4a6}
#inv-panel .iv-equipment[hidden],#inv-panel .iv-equipment-card[hidden]{display:none!important}
#inv-panel .iv-equipment h3{margin:0;grid-column:1/-1;font:700 11px/1.2 system-ui,sans-serif;letter-spacing:.11em;text-transform:uppercase;color:#d3b580}
#inv-panel .iv-equipment-card{display:flex;align-items:center;justify-content:space-between;gap:9px;min-width:0;padding:6px 8px;background:linear-gradient(145deg,#20394b,#12202d);border:1px solid #806845;border-radius:8px;font:700 14px/1.2 system-ui,sans-serif}
#inv-panel .iv-equipment-card[data-ready=true]{box-shadow:inset 2px 0 #90dbaa}
#inv-panel .iv-equipment-card small{display:block;margin-top:2px;color:#e0d2b2;font:12px/1.3 system-ui,sans-serif}
#inv-panel .iv-equipment-card button,#inv-panel .iv-equipment-card .iv-automatic{flex:none;padding:6px 8px;color:#ffe4a6;border:1px solid #a38757;border-radius:7px;font:650 12px/1.2 system-ui,sans-serif}
#inv-panel .iv-equipment-card button{min-height:44px;background:#172934;cursor:pointer}
#inv-panel .iv-equipment-card .iv-automatic{font-size:10px;color:#acd9e7;border-color:#42667a;text-transform:uppercase;letter-spacing:.06em}
#inv-panel .iv-equipment-card button[aria-disabled="true"]{opacity:.65;cursor:wait}
#inv-panel .iv-equipment-card button:is(:focus-visible,.pad-focus){outline:2px solid #ffe3a0;outline-offset:2px}
#inv-panel.iv-has-equipment-result .iv-empty [data-pack-no-matches],#inv-panel.iv-has-equipment-result .iv-act .ip-blank{display:none!important}
@media(max-width:580px){#inv-panel .iv-equipment{grid-template-columns:1fr;margin-inline:10px;gap:4px}#inv-panel .iv-equipment-card{padding-block:3px}}
`; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'inv-panel'; el.innerHTML = panelHtml();
  document.body.appendChild(el); for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'keydown']) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: ev !== 'keydown' });
  const $ = (s) => el.querySelector(s); let data = { items: [], maps: [], flags: {}, equipped: {} }, mode = 'bag', sel = null, selI = -1, listings = [], busy = false, limits = marketLimits();
  // Utility ownership lives in the authenticated gear catalog, not the
  // stackable/giftable item list. Never fabricate a bag item or local equip.
  const equipment=document.createElement('section');equipment.className='iv-equipment';equipment.hidden=true;
  equipment.setAttribute('aria-labelledby','iv-equipment-label');
  equipment.innerHTML=`<h3 id="iv-equipment-label">Gear in Pockets</h3>
    <div class="iv-equipment-card iv-rod-card" hidden><div><strong id="iv-rod-label">Fishing Pole</strong><small role="status"></small></div><button type="button" aria-describedby="iv-rod-label"></button></div>
    <div class="iv-equipment-card iv-scuba-card" hidden><div><strong>Scuba Kit</strong><small role="status"></small></div><span class="iv-automatic">Auto</span></div>`;
  const tabs = $('.iv-tabs'), gearNav = document.createElement('div');
  gearNav.className = 'iv-gear-nav';
  tabs.before(gearNav); gearNav.append(tabs,equipment);
  const poleCard=equipment.querySelector('.iv-rod-card'),scubaCard=equipment.querySelector('.iv-scuba-card');
  const poleStatus=poleCard.querySelector('small'),poleButton=poleCard.querySelector('button'),scubaStatus=scubaCard.querySelector('small');
  let poleBusy=false,poleEpoch=0,poleError='';
  function renderEquipment(){
    const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const fits=mode==='bag'&&(group==='all'||group==='arms');
    poleCard.hidden=!fits||!confirmedRodOwned()||!words.every(word=>'fishing pole rod gear'.includes(word));
    scubaCard.hidden=!fits||!confirmedScubaOwned()||!words.every(word=>'scuba kit diving diver oxygen gear'.includes(word));
    equipment.hidden=poleCard.hidden&&scubaCard.hidden;
    el.classList.toggle('iv-has-equipment-result',!equipment.hidden);
    if(!scubaCard.hidden){
      const ready=confirmedScuba();
      scubaCard.dataset.ready=String(ready);
      scubaStatus.textContent=ready?'Ready · worn automatically in water':'Owned · auto-equips during play';
    }
    if(poleCard.hidden)return;
    const equipped=confirmedRod();
    poleCard.dataset.ready=String(equipped);
    poleStatus.textContent=poleBusy?'Waiting for server confirmation…':poleError|| (equipped?'Equipped · ready to fish':'In pockets · equip to fish');
    // Keep the same focus target while awaiting a receipt. The click guard
    // below still blocks duplicate activation without moving focus.
    poleButton.setAttribute('aria-disabled',String(poleBusy));
    poleButton.setAttribute('aria-label',equipped?'Unequip Fishing Pole':'Equip Fishing Pole');
    poleButton.textContent=poleBusy?'Confirming…':equipped?'Unequip':'Equip';
  }
  const shopProvider=()=>import('../islandShop.js').then(m=>m.getShopProvider());
  poleButton.onclick=async()=>{
    if(poleBusy||!confirmedRodOwned()||!el.classList.contains('on')||mode!=='bag')return;
    const epoch=poleEpoch,player=who(),id=confirmedRod()?'none':'fishing_pole';
    poleBusy=true;poleError='';renderEquipment();
    try{
      const provider=await shopProvider();
      if(epoch!==poleEpoch||player!==who()||!el.classList.contains('on'))return;
      const receipt=await provider?.equip?.('gear','rod:'+id);
      if(epoch!==poleEpoch||player!==who())return;
      if(receipt?.collection?.equipped?.rod!==id||confirmedCollection()?.equipped.rod!==id)
        poleError='The server did not confirm the change. Try again.';
    }catch{if(epoch===poleEpoch)poleError='Could not confirm the fishing pole. Try again.';}
    finally{if(epoch===poleEpoch){poleBusy=false;renderEquipment();}}
  };
  addEventListener('pfp-shop-sync',renderEquipment);
  const invalidatePole=()=>{poleEpoch++;poleBusy=false;poleError='';renderEquipment();};
  addEventListener('pfp-acct',invalidatePole);
  addEventListener('pfp-xp-identity',()=>{
    invalidatePole();
    if(!confirmedCollection()&&el.classList.contains('on')&&mode==='bag')
      shopProvider().then(p=>p?.loadUtility?.()).catch(()=>{});
  });
  addEventListener('storage',e=>{if(!e.key||/^pfp_(pvp_.*|acct_|session_)/.test(e.key))invalidatePole();});
  function infoOf(key) {
    const info = itemInfo(key); if (info?.kind !== 'parrot') return info;
    const p = (data.parrots || []).find(p => 'par:' + p.id === key) || listings.find(l => l.item === key)?.parrot;
    const lv = Math.min(10, Math.floor(Math.sqrt(Math.max(0, +p?.xp || 0) / 100)));
    // Inventory templates use innerHTML: escape the custom name before interpolation.
    const name = String(p?.name || 'Parrot').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    return { ...info, name: `${name} · LV ${lv}`, rarity: lv >= 8 ? 'legendary' : lv >= 6 ? 'epic' : lv >= 4 ? 'rare' : lv >= 1 ? 'uncommon' : 'common', lv, xp: Math.max(0, +p?.xp || 0), color: p?.color, colors: p?.colors };
  }
  el.addEventListener('pointerdown', (e) => { if (e.target === el) close(); }); $('.iv-x').onclick = () => close();
  const picker = createGivePick({ pvp, nearby: nearbyPlayers, toast }); // [give-dropdown]
  const validMap = m => m && typeof m.id === 'string' && /^[a-z0-9_-]{1,80}$/i.test(m.id) && RARITIES.includes(m.tier);
  const slots = () => [...data.items.filter(s => s && KEY_RE.test(s.item) && Number.isSafeInteger(s.qty) && s.qty>0).map(s => ({ key: s.item, qty: s.qty, kit: s.kit, tradeable: s.tradeable, info: infoOf(s.item) })).filter(s => s.info),
    ...data.maps.filter(validMap).map(m => ({ chart: treasure?.describeTreasure?.(m), key: 'map:' + m.id, qty: 1, tradeable: 1, map: m, info: { ...infoOf('map:' + m.id), rarity: m.tier, name: `${m.tier.toUpperCase()} MAP` } }))];
  let group='all', query='', sort=getSort('inv'), pins=new Set(), locks=new Set(), prefFor='';
  let seq=0, revision=0, dataFor='', dataOwner=null, loading=false, failed=false, previousFocus=null, gunsmithSelect=null;
  const arranging=()=>moveFrom!==-1||splitAsk;
  function resetAction(){
    sel=null;selI=-1;selE='';moveFrom=-1;moveAmt=0;splitAsk=false;splitTo=-1;cancel();menuClose();
  }
  function loadPrefs(){
    if(prefFor===who())return;
    prefFor=who();
    ({pins,locks,sort}=getPackPreferences(prefFor));
  }
  function savePrefs(){
    if(!setPackPreferences(who(),{pins,locks,sort}))toast('PREFERENCES WILL LAST THIS SESSION ONLY',1600);
  }
  function resetFilter(){
    group='all';query='';$('.ip-find input').value='';
  }
  const canAct=()=>!busy&&!failed&&!loading&&(!dataFor||dataFor===who()&&dataOwner?.());
  function filter(groupName,term,sorting){
    if(arranging())return;
    gunsmithSelect=null;
    group=groupName;query=term;sort=sorting;
    resetAction();render();$('.iv-grid').scrollTop=0;
  }
  $('.ip-find input').oninput=e=>filter(group,e.target.value,sort);
  $('.ip-sort select').onchange=e=>{
    filter(group,query,e.target.value);
    setSort('inv',sort);savePrefs();
  };
  $('[data-pack="merge"]').onclick=()=>{
    if(!canAct()||arranging())return;
    const {out,merged}=stackCopies(order||[]);
    if(merged){order=out;saveOrder();resetAction();render();toast('STACKS MERGED · HAUL CAPACITY UNCHANGED',1800);}
  };
  el.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      e.preventDefault();
      if(mode!=='bag'&&trade.escape())return;
      if(menu)menuClose(true);
      else if(arranging()){resetAction();render();}
      else if(mode==='bag'&&(query||group!=='all')){resetFilter();resetAction();render();}
      else close();
      return;
    }
    if(e.key==='Tab'){
      const focus=[...el.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]')].filter(n=>n.getClientRects().length);
      if(focus.length&&e.target===focus[e.shiftKey?0:focus.length-1]){e.preventDefault();focus[e.shiftKey?focus.length-1:0].focus();}
    }
    if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;
    if(mode!=='bag'&&e.key==='/'){e.preventDefault();$('.tr-tools input')?.focus();}
    if(mode==='bag'&&e.key==='/'&&!arranging()){e.preventDefault();$('.ip-find input').focus();}
    const node=e.target.closest?.('.iv-slot[data-i],.iv-slot[data-e],.iv-slot[data-acc],.tr-tile');
    if(mode==='bag'&&node?.matches('[data-k][data-i]')&&
       (e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))){
      e.preventDefault();const box=node.getBoundingClientRect();itemMenu(+node.dataset.i,box.right,box.top);return;
    }
    if(node&&(e.key==='Enter'||e.key===' ')){e.preventDefault();node.click();return;}
    if(!/^Arrow(Left|Right|Up|Down)$/.test(e.key))return;
    const tab=e.target.closest?.('[data-group]');
    if(tab){
      const next=/Right|Down/.test(e.key)?tab.nextElementSibling:tab.previousElementSibling;
      if(next){e.preventDefault();next.click();}
      return;
    }
    if(!node)return;
    const center=n=>{const b=n.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2];};
    const [x,y]=center(node), axis=/Left|Right/.test(e.key)?0:1;
    let pick=null,best=Infinity;
    for(const n of el.querySelectorAll('.iv-grid [tabindex="0"]')){
      const [a,b]=center(n),delta=[a-x,b-y];
      if(delta[axis]*(/Left|Up/.test(e.key)?-1:1)<3)continue;
      const weight=Math.abs(delta[axis])+3*Math.abs(delta[1-axis]);
      if(weight<best){pick=n;best=weight;}
    }
    e.preventDefault();pick?.focus();
  });
  const count = () => slots().reduce((a, s) => a + s.qty, 0);
  // [inv-arrange] BANKSY 9:40 PM "on inventory let them rearrange spots", modelled on QBCore qb-inventory (9:41 PM): fixed numbered
  // slots, drag onto an empty slot = move, onto another item = swap, onto the same item = stack, SHIFT-drag / the item menu's SPLIT =
  // split a stack into an empty slot, right-click / long-press = item menu (USE / EQUIP, SPLIT, GIVE: only actions the game already has).
  // No weight (BANKSY 9:42 PM: slots only). The server still owns every count: the slot layout is a per-pirate view saved on this
  // device (localStorage) that only splits the server's total of each item across slots, so no move can create or lose an item.
  // Selling / giving / equipping still go through the same server calls with the item key. HOTBAR hook: invSlots() / onSlotsChange().
  const ORDER_V = 'pfp_inv_slots_v1:', MIN_SLOTS = 20; let order = null, orderFor = '', moveFrom = -1, moveAmt = 0, dragged = false, splitAsk = false, splitTo = -1;
  const _slotFns = [];
  // [Emerly wstack] BANKSY 2:53 PM "make it so weapons can't stack in inventory": every sword / musket = its own slot (n 1). An old saved layout
  // with 'wpn:...' n>1 is split here into single slots (free slots first, else new slots at the end): only the VIEW changes, the server's
  // counts are the same, so nothing is ever lost. Non-weapons stack as before. &wstack=0 = the old stacking.
  const Q = typeof location === 'undefined' ? '' : location.search, WSTACK = wstackOn(Q), isW = (k) => typeof k === 'string' && k.startsWith('wpn:');
  const single = (k) => WSTACK && isW(k);
  // [Emerly eqslots] BANKSY 2:58 PM: the equipped sword + musket sit in their own EQUIPPED slots above the bag (drag out = unequip into that
  // bag slot, drag a matching weapon in = equip / swap, tap-then-tap on phone + pad). One copy of the equipped key leaves the bag view.
  // The EQUIPPED sword = the Sword Pit primary (same inv_equip / carry path as before). &eqslots=0 = the old ✓ badge in the bag.
  const EQS = !/[?&]eqslots=0(&|$)/.test(Q), ACC_ON = EQS && gunAccOn(Q), RANK_ON = muskRankOn(Q);
  const eqKey = (slot) => { const k = data.equipped?.[slot]; return k && slots().some(s => s.key === k) ? k : null; };
  let selE = '', accFor = ''; // the picked EQUIPPED slot ('sword' / 'musket' / 'acc:<sub>')
  const accWho = () => { const w = who(); if (accFor !== w) { accFor = w; confirmFittingArt(null); loadGunAcc(w); } return w; };

  const accPip = (acc) => { if (!acc) return ''; const n = ['scope','bayonet','stock','horn'].filter((s) => acc[s]).length; return n ? `<b class="iv-accpip">${n}/4</b>` : ''; };
  const gunOfBag = (i) => { // match bag slot musket copy → gun instance (bag place, same item, by order among bag muskets)
    const k = order?.[i]?.k; if (!k || !k.startsWith('wpn:musket:')) return null;
    const bags = gunInstances().filter((g) => g.place === 'bag' && g.item === k);
    const prior = (order || []).slice(0, i).filter((e) => e?.k === k).length;
    return order[i].gid ? bags.find(g=>g.gid===order[i].gid)||null : bags[prior]||null;
  };
  const eqGun = () => gunInstances().find((g) => g.place === 'equip') || null;

  const RK_BG = { rare: '#4fa8ff', epic: '#c070ff', legendary: '#ffcd3c' };
  const LV_ON = () => !!data.flags?.musket_levels; // [musket-levels] migration 061 (until it runs: the old rank badge + RANK UP)
  const rk = (info) => info?.kind === 'parrot' ? `<i class="iv-rk" title="Parrot level ${info.lv}" style="background:${RARITY_COLOR[info.rarity] || '#3fd16a'}">L${info.lv}</i>` : info?.kind === 'weapon' && info.slot === 'musket' && info.level && LV_ON() ? `<i class="iv-rk" title="${info.rarity} · level ${info.level}" style="background:${RARITY_COLOR[info.rarity] || '#c9c9c9'}">L${info.level}</i>`
    : RANK_ON && info?.kind === 'weapon' && info.slot === 'musket' && RK_BG[info.rarity] ? `<i class="iv-rk" style="background:${RK_BG[info.rarity]}">${info.rarity[0].toUpperCase()}</i>` : '';
  function lvUi(info) { // [musket-levels] the LEVEL UP button + the level line for one musket (bag slot or the EQUIPPED slot)
    const lv=info.level, mode=data.gunsmith?.mode, active=mode==='active';
    const c=active?(gunsmithLevelParts(lv)==null?null:{gold:0,parts:gunsmithLevelParts(lv)}):muskLevelCost(lv);
    const gold=pvp()?.gold??pvp()?.profile?.gold, parts=active?data.gunsmith.parts:qtyOf(PARTS_KEY), own=active?data.gunsmith.owner:!!data.owner,nx=lv+1,nt=c&&muskTierOf(nx);
    if(!['active','off'].includes(mode))return {btn:'<button disabled>GUNSMITH UNAVAILABLE</button>',note:''};
    if(active&&!((selI>=0?gunOfBag(selI):selI===-2?eqGun():null)?.gid))return {btn:'<button disabled>REFRESH YOUR MUSKET COPY</button>',note:''};
    return { btn: c ? `<button data-a="level"${own || (parts>=c.parts&&(active||!Number.isFinite(gold)||gold>=c.gold)) ? '' : ' disabled'}>LEVEL UP → LV ${nx}${nt !== info.rarity ? ` · ${nt.toUpperCase()}` : ''} · ${own ? 'FREE' : `${active?`${c.parts} Musket Parts`:`${formatGoldAmount(c.gold)} Booty${c.parts ? ` + ${c.parts} 🔩` : ''}`}`}</button>` : '<button disabled>MAX LEVEL</button>',
      note: '' }; }
  const qtyOf = (k) => slots().find(x => x.key === k)?.qty | 0;
  const freeBag = () => (order || []).findIndex(e => !e);
  const who = () => String(pvp()?.name || 'me').toLowerCase();
  function receiptIsCurrent(){
    const name=who(),same=captureOwner?.();
    return ()=>name===who()&&(!same||same());
  }
  const loadOrder = () => { const w = who(); if (order && orderFor === w) return order; orderFor = w;
    try { const v = JSON.parse(localStorage.getItem(ORDER_V + w) || '[]'); order = Array.isArray(v) ? v.map(e => e && typeof e.k === 'string' ? { k: e.k, n: Math.max(1, e.n | 0), ...(typeof e.gid==='string'?{gid:e.gid}:{}) } : null) : []; } catch { order = []; } return order; };
  const saveOrder = () => { try { let n = order.length; while (n && !order[n - 1]) n--; localStorage.setItem(ORDER_V + orderFor, JSON.stringify(order.slice(0, n))); } catch { /* private mode */ } for (const f of _slotFns) try { f(order.slice()); } catch {} };
  let view = []; // the last layout: slot index -> { s (slot item), n (qty shown in this slot) } | null
  function layout(list) { // the server's totals spread over the saved slots; leftovers go to that item's first slot, else the first empty one
    // Wait for inv_state before reconciling a saved layout with the server's totals.
    if(!dataFor&&!list.length){view=Array(MIN_SLOTS).fill(null);return view;}
    const o = loadOrder(), by = new Map(list.map(x => [x.key, x])), left = new Map(list.map(x => [x.key, x.qty]));
    if (EQS) for (const sl of ['sword', 'musket']) { const k = eqKey(sl); if (k && left.has(k)) left.set(k, left.get(k) - 1); } // [eqslots] it sits in EQUIPPED
    if (ACC_ON && !eqGun() && !gunInstances().length) { accWho(); for (const k of Object.values(gunAcc())) if (left.has(k)) left.set(k, left.get(k) - 1); } // [gunacc] fitted on the musket
    const out = o.map(e => { if (!e || !by.has(e.k)) return null; const r = left.get(e.k), n = Math.min(single(e.k) ? 1 : e.n, r); if (n <= 0) return null; left.set(e.k, r - n); return { s: by.get(e.k), n }; });
    for (const x of list) { let r = left.get(x.key); if (r <= 0) continue;
      if (single(x.key)) { for (; r > 0; r--) { const e = out.indexOf(null); if (e >= 0) out[e] = { s: x, n: 1 }; else out.push({ s: x, n: 1 }); } continue; } // [wstack] one slot each
      const f = out.findIndex(v => v && v.s.key === x.key); if (f >= 0) out[f].n += r; else { const e = out.indexOf(null); if (e >= 0) out[e] = { s: x, n: r }; else out.push({ s: x, n: r }); } }
    const n = Math.max(MIN_SLOTS, Math.ceil((out.filter(Boolean).length + 5) / 5) * 5, out.length); while (out.length < n) out.push(null);
    order = bindCopies(out.map((v,i) => v ? { k: v.s.key, n: v.n, ...(o[i]?.k===v.s.key&&o[i].gid?{gid:o[i].gid}:{}) } : null),gunInstances()); view = out; return out;
  }
  // from slot a to slot b: empty = move (amt = split part), same item = stack, other item = swap (whole stacks only)
  function moveSlot(a, b, amt = 0) { if (a === b || !order?.[a]) return false; while (order.length <= b) order.push(null); const A = order[a], B = order[b], part = amt > 0 && amt < A.n ? amt : A.n;
    if (!B) { order[b] = { ...A, n: part }; if (part < A.n) A.n -= part; else order[a] = null; }
    else if (B.k === A.k && !single(A.k)) { B.n += part; if (part < A.n) A.n -= part; else order[a] = null; }
    else { if (part < A.n) return false; order[a] = B; order[b] = A; }
    if(sort!=='default'){sort=setSort('inv','default');savePrefs();} resetFilter(); saveOrder(); return true; }
  const isIsl = (s) => s?.info?.kind === 'island';
  const sellOn = () => mode === 'fish' ? !!data.flags.fish_sell : mode === 'antiques' ? !!data.flags.antiques_sell : false;
  function collectionPanel(slot) {
    const rows=collectionRows(data,slot),n=rows.filter(row=>row.copy).length;
    const cards=rows.map(({piece,copy})=>`<article class="${copy?'owned':''}"><img loading="lazy" decoding="async" alt="" src="${piece.art}"><div><b style="color:${piece.color}">${piece.name}</b><span>${piece.type}</span><span>${!copy?'Missing from bag':copy.active?'Equipped':'In bag'}${copy?.level&&LV_ON()?' · Lv '+copy.level:''}</span></div></article>`).join('');
    return `<details class="iv-guide" data-collection="${slot}" name="iv-collection"><summary>${cap(slot)} collection <span class="${n===rows.length?'full':''}">${n} of ${rows.length} in bag</span></summary><div class="iv-relics">${cards}</div></details>`;
  }
  function weaponGuide(s){
    const piece=musketForKey(s.key)||relicForKey(s.key);
    if(piece)return `<small class="iv-note iv-relic-note">${piece.type} · ${piece.tale}</small>`+collectionPanel(s.info.slot);
    if(s.map?.tier!=='legendary'||data.flags?.rare_weapon_drops===false)return '';
    return '<small class="iv-note iv-relic-note">Dig at the red X for a chance at a legendary sword or musket.</small>'+collectionPanel('musket')+collectionPanel('sword');
  }
  const actionPanel=$('.iv-act');
  actionPanel.addEventListener('toggle',({target})=>{
    if(target.open&&target.matches('.iv-guide'))actionPanel.scrollTop+=target.getBoundingClientRect().top-actionPanel.getBoundingClientRect().top-3;
  },true);
  // [inventory v209] battle.js reads these: the DB flags + the equipped weapons' rarity (after a reload too, once inv_state is read)
  function syncW(r) { if (typeof window === 'undefined') return; window.PFP_INV_FLAGS = r.flags || {}; const w = { ...(window.PFP_WEAPON_RARITY || {}) }; if (r.equipped) w.sword=w.musket='common'; for (const [slot, k] of Object.entries(r.equipped || {})) { const i = infoOf(k); if (i && (slot === 'sword' || slot === 'musket')) w[slot] = i.rarity || 'common'; } window.PFP_WEAPON_RARITY = w;
    { const mi = r.equipped?.musket && infoOf(r.equipped.musket); window.PFP_WEAPON_LEVEL = { musket: r.flags?.musket_levels && mi?.level ? mi.level : 0 }; try { dispatchEvent(new CustomEvent('pfp-weapon-level')); } catch {} } // [musket-levels] battle.js stats + HUD
    if (!restored && r.ok) { restored = true; for (const [slot, k] of Object.entries(r.equipped || {})) { const i = infoOf(k); if (i?.base && (slot === 'sword' || slot === 'musket')) carry(slot, i.base, pvp()); } } } // [rare-equip] after a reload your found weapon is back in hand / on your back, not only its stats
  let restored = false, legacyMigrated = false;
  async function migrateLegacyAcc() { // [v332] one-shot localStorage → server for equipped gun
    if (legacyMigrated || !ACC_ON) return; legacyMigrated = true;
    const eq = eqGun(); if (!eq || Object.keys(eq.acc || {}).length) return;
    const local = loadGunAcc(accWho()); const slots = Object.keys(local || {});
    if (!slots.length) return;
    for (const slot of slots) {
      const key = local[slot]; if (!key || qtyOf(key) <= 0) continue;
      try { const r = await pvp()?.inv?.call('gun_acc_set', { gid: eq.gid, slot, key }); if (r?.ok) applyLocalAcc(eq.gid, slot, key); } catch {}
    }
    try { localStorage.removeItem('pfp_gunacc_v1:' + accWho()); } catch {}
  }
  function showStatus(){
    const note=$('.ip-notice');
    const pendingFood=food()?.pending();
    note.hidden=!failed&&!loading&&!busy&&!pendingFood;
    note.innerHTML=failed?'Inventory unavailable. <button type="button">Retry</button>':busy?'Saving changes…':loading?'Checking your haul…':'';
    if(failed)note.querySelector('button').onclick=e=>refresh(e.currentTarget===document.activeElement);
    else if(pendingFood&&!busy&&!loading){note.innerHTML='Consumable awaiting confirmation. <button type="button">Retry same item</button>';note.querySelector('button').onclick=()=>eatFood();}

    el.setAttribute('aria-busy',String(loading||busy));
  }
  async function refresh(restoreRetryFocus=false){
    const request=++seq, identity=who(), same=receiptIsCurrent(), market=mode==='market';
    const stale=()=>request!==seq||!same();
    loading=true; failed=false;showStatus();
    try {
      await manualDrop()?.syncManual?.();
      if(stale())return null;
      const [r,gs]=await Promise.all([pvp()?.inv?.call('inv_state',STARTER_WPN?{}:{starter:false}),pvp()?.inv?.call('gunsmith_state_v2',{contract:2})]);
      if(stale())return null;
      if(!r?.ok||!Array.isArray(r.items)||!Array.isArray(r.maps)) {failed=true;return r;}
      let rows=[];
      if(market){
        const m=await pvp()?.inv?.call('mkt_browse');
        if(stale())return null;
        if(!m?.ok||!Array.isArray(m.listings)){failed=true;return r;}
        limits=marketLimits(m.limits);
        rows=sortListings(normalizeListings(m.listings,itemInfo));
      }
      if(dataFor!==identity||dataOwner&&!dataOwner()){restored=false;legacyMigrated=false;setGunInstances([]);confirmFittingArt(null);resetAction();}
      else if(arranging()||dr||menu)resetAction();
      dataFor=identity;dataOwner=same;revision++;
      data={...r,flags:r.flags||{},equipped:r.equipped||{},gunsmith:gs?.mode?gs:{mode:'unavailable',parts:0}};
      listings=rows;
      window.dispatchEvent(new CustomEvent('pfp-parrot-state',{detail:{parrots:r.parrots||[],equipped:r.parrotEquipped||null}}));
      syncW(data);
      if(ACC_ON){
        const prior=eqGun();accWho();setGunInstances(r.guns||[]);
        const eq=eqGun();
        confirmFittingArt(eq?.item===r.equipped?.musket?eq:null,LV_ON());
        if(eq||r.guns?.length||(prior&&!r.equipped?.musket)){
          // Server-issued fittings already left the loose inventory in migration 047.
          for(const a of GUN_ACC)setGunAcc(accWho(),a.slot,eq?.acc?.[a.slot]||null);
        }else pruneGunAcc(accWho(),k=>qtyOf(k)>0);
        migrateLegacyAcc();
      }
      // One-time UI focus only, after the current identity's actual inventory
      // arrives. Never choose a synthetic or other account's gun instance.
      if(gunsmithSelect&&gunsmithSelect()&&mode==='bag'&&group==='arms'&&query==='musket'&&el.classList.contains('on')){
        const g=eqGun(),key=eqKey('musket');
        if(EQS&&g?.gid&&g.item===key){selE='musket';selI=-2;sel=key;}
        gunsmithSelect=null;
      }
      return r;
    }catch{if(!stale())failed=true;return null;}
    finally{
      if(request===seq){
        loading=false;
        if(!same()){failed=true;close();}
        render();
        // Removing the focused Retry button while checking the haul sends
        // focus to the page. Restore only for this explicit retry, never a
        // passive refresh, changed account, closed panel or newer focus.
        if(restoreRetryFocus===true&&same()&&el.classList.contains('on')&&document.activeElement===document.body){
          (failed?$('.ip-notice button'):$('.iv-box'))?.focus({preventScroll:true});
        }
      }
    }
  }
  function picked(){
    if(selI===-2&&selE.startsWith('acc:')&&gunAcc()[selE.slice(4)]===sel)
      return {key:sel,qty:1,tradeable:0,info:infoOf(sel)};
    return slots().find(x=>x.key===sel);
  }
  function render() {
    loadPrefs();showStatus();renderEquipment();
    const focus=document.activeElement, within=el.contains?.(focus), active=within?focus.dataset:{};
    const lastTop=$('.iv-grid').scrollTop;
    el.dataset.shopMode = mode;
    el.dataset.showCompanion = String((group==='all'||group==='crew')&&(!query||'pilly companion'.includes(query.toLowerCase())));
    const bagState = { owner: !!data.owner, name: pvp()?.name };
    const haulUsed = countBackpackSlots(data.items || [], data.equipped || {});
    const meter = slotMeterText(haulUsed, bagState);
    const meterEl = $('.iv-slots');
    if (BAGCAP_ON && mode === 'bag') { meterEl.hidden = false; meterEl.textContent = meter.text; meterEl.className = 'iv-slots ' + meter.level; }
    else meterEl.hidden = true;
    const g = $('.iv-grid');
    if(mode!=='bag'){
      trade.render({mode,revision,who:who(),data,slots:slots(),listings,limits,pins,locks,
        meter,showMeter:BAGCAP_ON,ready:!failed&&!loading&&dataFor===who()&&!!dataOwner?.(),sellOn:sellOn()});
      if(within&&!focus.isConnected&&document.activeElement===document.body)g.querySelector('.sel')?.focus?.({preventScroll:true});
      return;
    }
    $('.iv-title').textContent='Inventory';
    $('.ip-brand').innerHTML=icon('bag');
    $('.iv-x').setAttribute('aria-label','Close inventory');
    $('.iv-act').setAttribute('aria-label','Item details');
    g.setAttribute('aria-label','Inventory slots');
    paintHeader(el,meter,pvp()?.gold??pvp()?.profile?.gold);
    $('.iv-head small').textContent=`${count()} items`;
    {
      const moving=arranging();
      if(moving)resetFilter();
      $('.iv-tabs').setAttribute('role','tablist');
      $('.iv-tabs').innerHTML=tabsHtml(group,moving);
      $('.ip-sort select').value=moving?'default':sort;
      for(const field of el.querySelectorAll('.ip-tools input,.ip-tools select'))field.disabled=moving;
      $('.ip-find input').value=query;
    }
    $('.iv-tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>filter(b.dataset.group,query,sort));
    {
        const list=slots();
        el.classList.toggle('iv-moving', moveFrom !== -1);
        const all=layout(list), byKey=new Map(list.map(s=>[s.key,s]));
        const rows=shownSlots(all,{group,query,sort:arranging()?'default':sort,pins,guide:itemGuide});
        const selected=rows.find(({v,i})=>v&&i===selI&&v.s.key===sel);
        const filtered=!!query.trim()||group!=='all';
        const eqMatches=new Map();
        if(EQS){
          const fit=gunAcc();
          const eqEntries=[['sword',eqKey('sword')],['musket',eqKey('musket')]];
          if(ACC_ON)for(const a of GUN_ACC)eqEntries.push(['acc:'+a.slot,fit[a.slot]]);
          for(const [id,key] of eqEntries){
            const info=key&&infoOf(key);
            if(!info)continue;
            const v={s:{key,info,qty:1},n:1};
            if(!filtered||shownSlots([v],{group,query,pins,guide:itemGuide}).length)eqMatches.set(id,key);
          }
        }
        if(!selected&&!(selI===-2&&eqMatches.has(selE)&&eqMatches.get(selE)===sel)){
          const first=rows.find(row=>row.v);
          if(!first&&eqMatches.size){[selE,sel]=eqMatches.entries().next().value;selI=-2;}
          else{selI=first?.i??-1;sel=first?.v.s.key||null;selE='';}
        }
        const merged=stackCopies(order||[]).merged;
        const stack=$('[data-pack="merge"]');
        stack.disabled=!merged||arranging()||!!query||group!=='all';
        stack.title=!merged?'No split stacks to merge':'Merge all split stacks';
 // [inv-arrange]
        const eqCell = (sl) => { if(filtered&&!eqMatches.has(sl))return '';const k = eqKey(sl), s = k && byKey.get(k); const eg = sl === 'musket' ? eqGun() : null; const leg = s?.info?.rarity === 'legendary' ? ' iv-leg' : '';
          return `<div class="iv-slot iv-eqslot${s ? '' : ' iv-open'}${selE === sl ? ' sel' : ''}${leg}" data-e="${sl}"${s ? ` data-k="${k}"` : ''}${eg ? ` data-gid="${eg.gid}"` : ''} style="${s ? `border-color:${RARITY_COLOR[s.info.rarity] || '#6b4a24'}` : ''}"><u>${sl.toUpperCase()}</u>${s ? `${rk(s.info)}${icoHtml(k, s.info,true)}<span>${shortName(s.info)}</span>${accPip(eg?.acc || (sl==='musket'?gunAcc():null))}` : `<i>${sl === 'sword' ? '🗡️' : '🔫'}</i><span>store ${sl}</span>`}</div>`; };
        const accCell = (a) => { if(filtered&&!eqMatches.has('acc:'+a.slot))return '';const k = gunAcc()[a.slot], i = k && infoOf(k);
          return `<div class="iv-slot iv-eqslot iv-acc${i ? '' : ' iv-open'}${selE === 'acc:' + a.slot ? ' sel' : ''}" data-acc="${a.slot}"${i ? ` data-k="${k}"` : ''} title="${a.label}: ${a.fx}"><u>${a.label}</u>${i ? icoHtml(k, i) : '<i style="opacity:.35">＋</i>'}</div>`; };
        const eqRow = EQS && (!filtered||eqMatches.size) ? `<div class="iv-eqs"><small>Equipped</small><div class="iv-eqrow">${eqCell('sword')}${eqCell('musket')}${ACC_ON ? `<div class="iv-accs">${GUN_ACC.map(accCell).join('')}</div>` : ''}</div></div>` : '';
        g.classList.toggle('iv-has-eqs', !!eqRow);
        const cells=rows.map(({v,i}) => { const s = v?.s; const gInst = s?.info?.slot === 'musket' ? gunOfBag(i) : null; const leg = s?.info?.rarity === 'legendary' ? ' iv-leg' : '';
          return `<div class="iv-slot${s ? '' : ' iv-open'}${s && sel === s.key && selI === i ? ' sel' : ''}${moveFrom === i ? ' iv-from' : ''}${leg}"${s ? ` data-k="${s.key}"` : ''}${gInst ? ` data-gid="${gInst.gid}"` : ''} data-i="${i}" style="${s ? `--tier:${RARITY_COLOR[s.info.rarity]};border-color:${RARITY_COLOR[s.info.rarity] || '#6b4a24'}` : ''}"><u>${i + 1}</u>${s ? `${!EQS && s.info.kind === 'weapon' && data.equipped?.[s.info.slot] === s.key ? '<i class="iv-eq" title="primary">✓</i>' : ''}${rk(s.info)}${icoHtml(s.key, s.info)}<span>${s.chart?escHtml(s.chart.title):shortName(s.info)}</span>${accPip(gInst?.acc)}<aside>${pins.has(s.key)?icon('star'):''}${locks.has(s.key)?icon('lock'):''}</aside><b>${v.n > 1 ? '×' + v.n : ''}</b>` : ''}</div>`; }).join('');
        g.innerHTML=eqRow+ (cells||(eqMatches.size?'':'<div class="iv-empty"><span data-pack-no-matches>No matches · </span><button type="button" data-pack="clear">Show all items</button></div>'));
        const clear=g.querySelector('[data-pack="clear"]');
        if(clear)clear.onclick=()=>{resetFilter();resetAction();render();};
        for(const d of g.querySelectorAll('[data-i],[data-e],[data-acc]')){
          const k=d.dataset.k, item=k&&byKey.get(k);
          const name=cleanText(item?.info?.name||itemInfo(k)?.name||'Empty');
          const label=item?.chart?`${name}, ${cleanText(item.chart.title)}, ${cleanText(item.chart.code)}`:name;
          d.tabIndex=k||arranging()||d.dataset.i==null?0:-1;d.setAttribute('role','button');
          d.setAttribute('aria-pressed',String(d.classList.contains('sel')));
          d.setAttribute('aria-label',d.dataset.i!=null?`Slot ${+d.dataset.i+1}, ${label}${k?', quantity '+view[+d.dataset.i].n:''}`:`Equipped ${d.dataset.e||d.dataset.acc}, ${name}`);
        }
        g.querySelectorAll('[data-i]').forEach(d => d.onclick = () => { if (!canAct())return; if (dragged) { dragged = false; return; } const i = +d.dataset.i;
          if (moveFrom === -2) { moveFrom = -1; const src = selE; dropOn({ e: src }, { i }); return; } // [eqslots] EQUIPPED -> this bag slot
          if (moveFrom >= 0) { const ok = moveSlot(moveFrom, i, moveAmt); if (!ok && order[i]) toast('SPLIT INTO AN EMPTY SLOT<br><small>or onto the same item</small>', 1800); moveFrom = -1; moveAmt = 0; if (ok) { sel = order[i]?.k || null; selI = i; } render(); return; }
          if (d.dataset.k) { splitAsk=false;splitTo=-1;sel = d.dataset.k; selI = i; selE = ''; render(); } });
        g.querySelectorAll('[data-e],[data-acc]').forEach(d => d.onclick = () => { if (!canAct())return; if (dragged) { dragged = false; return; } const tg = d.dataset.e ? { e: d.dataset.e } : { e: 'acc:' + d.dataset.acc };
          if (moveFrom >= 0) { const from = moveFrom; moveFrom = -1; moveAmt = 0; dropOn({ i: from }, tg); return; } // tap-then-tap: bag item -> this EQUIPPED slot
          if(!d.dataset.k&&!arranging()){
            const target=d.dataset.e||d.dataset.acc;
            filter('arms',target==='horn'?'powder horn':target,sort);
            return;
          }
          if (d.dataset.k) { splitAsk=false;moveFrom=-1;sel = d.dataset.k; selI = -2; selE = tg.e; render(); } });
        g.oncontextmenu = (e) => { const d = e.target.closest?.('[data-k][data-i]'); if (!d) return; e.preventDefault(); itemMenu(+d.dataset.i, e.clientX, e.clientY); };
        dragSetup(g);
    }
    actions();enhanceActions();
    g.scrollTop=lastTop;
    if(within&&!focus.isConnected&&!splitAsk){
      const chart=active.chartId&&$('.iv-act [data-a="open"]');
      // A refreshed chart action may target a different map. Only restore
      // action focus for the same chart; otherwise return to the slot list.
      const slot=active.i!=null?g.querySelector('[data-i="'+active.i+'"]'):null;
      // A reused slot number is not the same item (or the same fitted copy).
      const slotFocus=active.k&&(slot?.dataset.k!==active.k||slot?.dataset.gid!==active.gid)?$('.iv-box'):slot;
      const next=chart&&chart.dataset.chartId===active.chartId?chart:
        active.chartId?(g.querySelector('.sel')||$('.iv-box')):active.i!=null?slotFocus:
        active.group?$('.iv-tabs .on'):g.querySelector('.sel');
      if(!(active.chartId||active.i!=null)||!restorePadFocus(focus,next))next?.focus?.({preventScroll:true});
    }
    try { dispatchEvent(new CustomEvent('pfp-inv-render', { detail: { el, mode } })); } catch {} // [v349 money-makers] ISLAND GOODS strip + SELL
  }
  // [v335] BANKSY t1780u / t1783u / t1784u: GIVE TO A PIRATE for any item, weapons included (one copy; a musket's gid carries its fitted
  // attachments across, migration 049). Giving the last copy of your equipped weapon puts your store weapon back in your hands.
  // A transfer is taken from the chosen split. inv_state still reconciles the result.
  function consumeSlot(i,key,n){
    const entry=order?.[i];
    if(mode!=='bag'||!entry||entry.k!==key||n<=0)return;
    order[i]=entry.n>n?{...entry,n:entry.n-n}:null;
    saveOrder();
  }
  async function confirmCurrent(message,s){
    const rev=revision, slot=selI;
    if(!canAct()||locks.has(s.key))return false;
    const yes=await domConfirm(message);
    return yes&&canAct()&&revision===rev&&sel===s.key&&slot===selI&&!locks.has(s.key)&&el.classList.contains('on');
  }
  function giveTo(s, k, gInst = null) {
    if(!k||locks.has(s.key))return;
    const rev=revision, at=selI;
    const wpn = s.info.kind === 'weapon';
    picker.open({ name: cleanText(s.info.name), qty: k, ico: icoHtml(s.key, s.info), color: RARITY_COLOR[s.info.rarity] || '#6b4a24',
      give: (to) => rev!==revision||locks.has(s.key)?'YOUR HAUL CHANGED · PICK THE ITEM AGAIN':run('inv_gift', { item: s.key, qty: k, to, ...(gInst?.gid ? { gid: gInst.gid } : {}) }, (r) => {
        consumeSlot(at,s.key,k);
        if (wpn && (r.left | 0) === 0 && data.equipped?.[s.info.slot] === s.key) { const eq = { ...data.equipped }; delete eq[s.info.slot]; uncarry(s.info.slot, eq); window.PFP_WEAPON_RARITY = { ...(window.PFP_WEAPON_RARITY || {}), [s.info.slot]: 'common' }; }
        const mods = gInst?.acc ? Object.values(gInst.acc).filter(Boolean).length : 0;
        return `SENT ${k > 1 ? k + ' × ' : ''}${s.info.name}${mods ? ` (+${mods} MOD${mods > 1 ? 'S' : ''})` : ''} TO ${escHtml(to.toUpperCase())}`; }) }); }
  function enhanceActions(){
    const a=$('.iv-act');
    a.scrollTop=0;
    const s=picked(),guarded=locks.has(sel);
    if(mode==='bag'&&!s){
      a.innerHTML='<div class="ip-blank">'+icon('bag')+'<p>'+(query||group!=='all'?'Try a different category or search term.':'Fish, explore ruins or open a treasure chart to fill your pack.')+'</p></div>';return;
    }
    if(guarded)for(const b of a.querySelectorAll('[data-a]')){
      if(['give','sell','list','salvage','drop','isell'].includes(b.dataset.a))b.disabled=true;
    }
    if(mode==='bag'&&s&&!arranging()){
      const n=selI>=0?view[selI]?.n||1:1, eq=selI===-2;
      const gun=s.info.slot==='musket'?(eq?eqGun():gunOfBag(selI)):null, acc=gun?.acc;
      const art=icoHtml(s.key,s.info,true);
      const primary=itemInfo(data.equipped?.[s.info.slot]);
      const card=itemCard({s,n,pinned:pins.has(sel),locked:guarded,eq,art,flags:data.flags,acc,primary,worn:gunAcc(),all:slots()});
      a.querySelector('.t')?.remove();
      const buttons=document.createElement('div');buttons.className='ip-actions';
      while(a.firstChild)buttons.appendChild(a.firstChild);
      a.innerHTML=card;a.appendChild(buttons);
      if(s.info.slot==='musket'&&s.info.level&&LV_ON()){
        const box=document.createElement('div');
        box.innerHTML=fittingPanel({gun,info:s.info,parts:qtyOf(PARTS_KEY),gold:pvp()?.gold??pvp()?.profile?.gold,
          owner:!!data.owner,gunsmith:data.gunsmith,accessories:ACC_ON,loose:key=>view.reduce((n,v)=>n+(v?.s?.key===key?v.n:0),0),ready:canAct()&&dataFor===who(),fitControls:EQS&&eq&&selE==='musket'});
        const panel=box.firstElementChild;
        a.insertBefore(panel,buttons);
        const level=buttons.querySelector('[data-a="level"]');
        if(level)panel.insertBefore(level,panel.querySelector('.fit-rows'));
        panel.onchange=event=>{
          const control=event.target,slot=control.dataset.fitArt,current=eq?eqGun():gunOfBag(selI);
          if(!slot||!canAct()||dataFor!==who()||!gun?.gid||current?.gid!==gun.gid||current.item!==s.key||picked()?.key!==s.key)return;
          if(chooseFittingArt(current,slot,control.value)&&slot==='scope'){render();$('.iv-act [data-fit-art="scope"]')?.focus({preventScroll:true});}
        };
        // Use existing receipt-backed fitting action from this exact equipped
        // musket panel. No virtual fitting or optimistic grant.
        panel.onclick=event=>{
          const b=event.target.closest?.('button[data-fit-add],button[data-fit-drop]'), slot=b?.dataset.fitAdd||b?.dataset.fitDrop;
          if(!b||!b.isConnected||!eq||selI!==-2||selE!=='musket'||!ACC_ON||!canAct()||dataFor!==who()||!gun?.gid||!GUN_ACC.some(a=>a.slot===slot))return;
          const current=eqGun(),key='val:acc_'+slot;
          if(current?.gid!==gun.gid||current.item!==s.key||picked()?.key!==s.key)return;
          if(b.dataset.fitAdd&&!current.acc?.[slot]){
            const i=view.findIndex((v,j)=>v?.s?.key===key&&v.n>0&&order?.[j]?.k===key);
            if(i>=0)dropOn({i},{e:'acc:'+slot});
          }else if(b.dataset.fitDrop&&current.acc?.[slot]===key)dropOn({e:'acc:'+slot},{i:freeBag()});
        };
      }
      const tip=document.createElement('p');tip.className='ip-tip';tip.textContent=itemGuide(s).tip;
      if(tip.textContent&&!relicForKey(s.key)&&!musketForKey(s.key))a.appendChild(tip);
      for(const b of a.querySelectorAll('[data-pack]'))b.onclick=()=>{
        const set=b.dataset.pack==='pin'?pins:locks;
        if(set.has(sel))set.delete(sel);else set.add(sel);
        savePrefs();render();
      };
      for(const extra of buttons.querySelectorAll('details'))a.appendChild(extra);
      if(s.info.kind==='weapon'&&buttons.querySelector('[data-a="drop"]'))buttons.classList.add('ip-weapon');
      const main=buttons.querySelector('[data-a="eat"],[data-a="equip"],[data-a="open"],[data-a="fit"],[data-a="equnq"],[data-a="parrotequip"]');
      if(main){main.classList.add('ip-primary');buttons.prepend(main);}
      const labels={move:'Move',split:'Split',give:'Give',drop:'Drop…',salvage:'Salvage',eqout:'Move to slot',equnq:s.info.kind==='gunacc'?'Detach':'Unequip',equip:'Equip '+s.info.slot,open:'Open chart'};
      for(const b of buttons.querySelectorAll('[data-a]')){
        const k=b.dataset.a;

        if(k==='salvage')labels[k]='Salvage · +'+SALVAGE_PARTS[s.info.rarity]+' parts';
        if(labels[k])b.textContent=labels[k];
      }
    }
    if(!s)return;
    numberControls(a);
    validateFields(a);
  }
  function actions() {
    const a = $('.iv-act');
    if (a.querySelector('.iv-guide')) a.scrollTop = 0;
    const s = picked(); if (!s) { a.innerHTML = mode === 'bag' ? '<div class="t">tap an item</div>' : ''; return; }
    if(mode==='bag'&&moveFrom===-2){
      a.innerHTML='<div class="t">Choose an open slot for '+s.info.name+'</div><button data-a="cancelmove">Cancel</button>';
      bind(a,{cancelmove:()=>{moveFrom=-1;render();}});return;
    }
    if (mode === 'bag' && EQS && selI === -2 && selE) { // [eqslots] an EQUIPPED slot is picked: move it out (tap a bag slot) or unequip to the first free one
      const wq = selE === 'sword' || selE === 'musket'; // [v335] t1783u: an equipped sword / musket can be given straight from here
      const L = s.info.kind === 'parrot' ? parrotLvUi(s.info) : selE === 'musket' && LV_ON() && s.info.level ? lvUi(s.info) : null; // [musket-levels] level the equipped musket in place
      a.innerHTML = `<div class="t">${s.info.name} <small>· equipped ${selE.startsWith('acc:') ? 'on your musket' : selE}</small></div><button data-a="eqout">MOVE TO BAG ⇄</button><button data-a="equnq">UNEQUIP</button>${L ? L.btn : ''}${wq ? `<button data-a="give"${!data.flags.gift ? ' disabled' : ''}>GIVE TO A PIRATE ▾</button>` : ''}${L ? L.note : ''}${weaponGuide(s)}`;
      bind(a, { parrotupgrade: () => upgradeParrot(s), level: () => levelUp(s), eqout: () => { moveFrom = -2; render(); }, equnq: () => { const src = selE; dropOn({ e: src }, { i: freeBag() }); }, give: () => giveTo(s, 1, selE === 'musket' ? eqGun() : null) }); return; }
    const slotN=mode==='bag'&&selI>=0&&view[selI]?.s?.key===s.key?view[selI].n:s.qty;
    const limit=available(s,slotN,mode);
    const n = limit > 1 ? `<input class="n" type="number" min="1" max="${limit}" value="1" aria-label="quantity">` : '', locked = !limit;
    // Tap-to-equip must select the same instance as dragging, especially
    // when two weapons share a legendary name and level but different mods.
    const selectedGun = s.info.slot === 'musket' && selI >= 0 && order?.[selI]?.k === s.key && gunOfBag(selI);
    let h = `<div class="t">${s.info.name}${s.qty > 1 ? ' ×' + s.qty : ''} <small>· ${s.info.rarity}${locked ? (s.info.kind === 'weapon' ? ' · bought with Booty · can give to pirates (not for market / salvage)' : ' · bought with Booty: keep it, it can\'t be resold') : ''}</small></div>`;
    if (mode === 'bag' && moveFrom >= 0) { a.innerHTML = `<div class="t">${moveAmt ? `SPLITTING ${moveAmt} × ` : 'MOVING '}${s.info.name} · tap ${moveAmt ? 'an empty slot (or the same item)' : 'a slot: empty = move, item = swap, same item = stack'}</div><button data-a="cancelmove">CANCEL</button>`; bind(a, { cancelmove: () => { moveFrom = -1; moveAmt = 0; render(); } }); return; }
    if (mode === 'bag' && splitAsk) { a.innerHTML = `<div class="t">SPLIT ${s.info.name} · how many of ${slotN}?</div><input class="sp" type="number" min="1" max="${slotN - 1}" value="${Math.max(1, slotN >> 1)}" aria-label="split amount"><button data-a="splitgo">SPLIT · PICK A SLOT</button><button data-a="cancelmove">CANCEL</button>`;
      bind(a, { splitgo: () => { const k = intInRange(a.querySelector('.sp').value,1,slotN-1);if(!k)return; splitAsk = false; if (splitTo >= 0) { moveSlot(selI, splitTo, k); splitTo = -1; render(); return; } moveFrom = selI; moveAmt = k; render(); }, cancelmove: () => { splitAsk = false; splitTo = -1; render(); } }); a.querySelector('.sp')?.focus(); return; }
    if (mode === 'bag') { let note = ''; // [v350 t1839u] keep weapon buttons on one compact row; notes trail after GIVE
      // The still and vendors read the server backpack; the house-store RPC
      // does not admit isl: keys. This is only a hint, not a transfer action.
      if (isIsl(s) && (s.info.src === 'plot' || s.info.src === 'still')) {
        const use = s.info.src === 'plot'
          ? 'Bring 2 Island Cane and 1 Island Spices to Gallows Rum Works, or sell extras at the Treasure Trader.'
          : 'Drink for captain armor, or sell at the Harbor Rum Imports or the Treasure Trader.';
        note += `<small class="iv-note">Keep this in your backpack for now. Cottage and ship chests don’t accept it. ${use}</small>`;
      }
      if(foodHp(s.key)||rumArmor(s.key)){
        const controller=food(),pending=controller?.pending(),preview=controller?.preview?.(s.key),ready=!!controller?.canEat(s.key)&&s.tradeable>0&&!pending;
        const rum=rumArmor(s.key),maxGain=rum||foodHp(s.key),unit=rum?'ARMOR':'HP';
        const gain=ready&&preview?.ready?displayGain(preview.gain):maxGain;
        const reason=pending?'Recover the pending consumable first.':!s.tradeable?'No usable copy in your backpack.':!ready?(preview?.reason||'Use on land outside events when below maximum.'):'';
        const disabledLabel=pending?'RECOVER ITEM FIRST':!s.tradeable?'NO USABLE ITEM':({
          'Health is already full.':'HEALTH FULL','Armor is already full.':'ARMOR FULL',
          'Step onto land before using this item.':'LAND ONLY','Armor is inactive in this area.':'ARMOR INACTIVE',
          'Unavailable during events or restricted modes.':'UNAVAILABLE IN EVENT','Available to a living captain in Harbor.':'HARBOR ONLY'
        }[reason]||'UNAVAILABLE');
        h+=`<button data-a="eat"${ready?'':' disabled'}>${ready?(rum?'DRINK':'EAT')+' · +'+gain+' '+unit:disabledLabel}</button>`;
        if(reason)note=`<small class="iv-note" role="status">${escHtml(reason)}</small>`+note;
        if(ready&&preview?.ready&&preview.gain<maxGain)note=`<small class="iv-note">Only ${displayGain(preview.gain)} ${rum?'armor':'HP'} missing; one item still consumed.</small>`+note;
        note+=rum?`<small class="iv-note">Drink one for up to ${maxGain} captain armor (cap ${ARMOR_MAX}). Absorbs ordinary damage, not drowning or competitive hits.</small>`:`<small class="iv-note">Eat one for up to ${maxGain} HP. Available when injured on land outside competitive events.</small>`;
      }
      h += `<button data-a="move">MOVE ⇄</button>${slotN > 1 && !single(s.key) ? '<button data-a="split">SPLIT</button>' : ''}`;
      if (ACC_ON && s.info.kind === 'gunacc') { h += `<button data-a="fit"${!eqKey('musket')||gunAcc()[s.info.acc]?' disabled':''}>FIT ${GUN_ACC.find(x => x.slot === s.info.acc)?.label || ''} ON MUSKET</button>`; if(!eqKey('musket')||gunAcc()[s.info.acc])note+='<small class="iv-note">'+(!eqKey('musket')?'Equip a musket to fit this.':'A fitting is already in this slot.')+'</small>';note += `<small class="iv-note">${GUN_ACC.find(x => x.slot === s.info.acc)?.fx || ''}</small>`; }
      if (LV_ON() && s.info.kind === 'weapon' && s.info.slot === 'musket' && s.info.level) { const L = lvUi(s.info); h += L.btn; // [musket-levels]
        if (RANK_ON) h += `<button data-a="salvage"${s.tradeable ? '' : ' disabled'}>SALVAGE · +${SALVAGE_PARTS[s.info.rarity] | 0} 🔩</button>`;
        note += L.note; }
      else if (RANK_ON && s.info.kind === 'weapon' && s.info.slot === 'musket') { const up = RANK_UP[s.info.rarity], nx = RANKS[RANKS.indexOf(s.info.rarity) + 1], parts = qtyOf(PARTS_KEY), own = !!data.owner;
        h += up ? `<button data-a="rank"${data.gunsmith?.mode==='off' && (own || parts >= up.parts) && s.tradeable ? '' : ' disabled'}>RANK UP → ${nx.toUpperCase()} · ${own ? 'FREE' : `${formatGoldAmount(up.gold)} Booty + ${up.parts} 🔩`}</button>` : '<button disabled>MAX RANK</button>';
        h += `<button data-a="salvage"${s.tradeable ? '' : ' disabled'}>SALVAGE · +${SALVAGE_PARTS[s.info.rarity] | 0} 🔩</button>`;
        note += `<small class="iv-note">rank ${s.info.rarity} · upgrade tiers up to ${RANK_CAP[s.info.rarity]} apply · you have ${parts} musket parts</small>`; }
      if (s.info.kind === 'parrot') { const P = parrotLvUi(s.info); h += P.btn; note += P.note; h += `<button data-a="parrotequip">${data.parrotEquipped === s.key.slice(4) ? '✓ EQUIPPED PARROT' : 'EQUIP PARROT'}</button>`; note += '<small class="iv-note">Name & choose unlocked colors at the cage inside your ship hull. List this bird at the Marketplace; its name, XP & colors travel with it.</small>'; }
      note += weaponGuide(s);
      if (s.map) h += `<button data-a="open" data-chart-id="${escHtml(s.map.id)}">OPEN MAP</button>`;
      if (s.info.kind === 'weapon') h += !selectedGun?.gid && data.equipped[s.info.slot] === s.key ? `<button disabled>✓ PRIMARY ${s.info.slot.toUpperCase()}</button><button data-a="unequip">USE STORE ${s.info.slot.toUpperCase()}</button>` : `<button data-a="equip">USE AS PRIMARY ${s.info.slot.toUpperCase()}</button>`; // [rare-equip]
      h += `${single(s.key) || s.info.kind === 'weapon' ? '' : n}<button data-a="give"${!data.flags.gift ? ' disabled' : ''}>GIVE TO A PIRATE ▾</button>${manualDrop()?.canDrop?.() && !s.map && s.info.kind !== 'parrot' && s.tradeable && !Object.values(data.equipped || {}).includes(s.key) ? '<button data-a="drop">DROP…</button><small class="iv-note">Anyone can pick it up · gone forever after 5 minutes</small>' : ''}${note}`; } // [v335] t1783u + [v350 t1839u] notes after GIVE so buttons share one row
    a.innerHTML = h; const q = () => intInRange(a.querySelector('.n')?.value??1,1,limit);
    bind(a, { move: () => { moveFrom = selI >= 0 && order?.[selI]?.k === s.key ? selI : (order || []).findIndex(e => e?.k === s.key); moveAmt = 0; render(); }, // [inv-arrange] tap-then-tap (phones, controller A)
      eat:()=>eatFood(s.key),
      split: () => { splitAsk = true; splitTo = -1; render(); },
      fit: () => dropOn({ i: selI }, { e: 'acc:' + s.info.acc }), // [gunacc] tap-to-equip (phone / pad)
      rank: () => data.gunsmith?.mode==='off'&&run('inv_musk_rank', { item: s.key }, (r) => `RANKED UP · ${String(r.item || '').split(':')[3]?.toUpperCase() || ''} MUSKET`), // [musket-rank] server: gold + parts -> the next rarity (this one copy)
      salvage: async () => {
        const warning=s.qty>1?' The server chooses a matching unequipped copy. Its fittings return to your bag.':' This cannot be undone.';
        if(await confirmCurrent(`Salvage one ${cleanText(s.info.name)} for ${SALVAGE_PARTS[s.info.rarity]} parts?${warning}`,s))
          return run('inv_musk_salvage',{item:s.key},r=>`SALVAGED · +${r.parts|0} MUSKET PARTS`);
      },
      level: () => levelUp(s),
      open: () => { close(); treasure?.openMap?.(s.map.id); },
      parrotupgrade: () => upgradeParrot(s),
      parrotequip: () => { window.dispatchEvent(new CustomEvent('pfp-parrot-equip', { detail: s.key.slice(4) })); },
      equip: () => EQS && selI>=0 ? dropOn({i:selI},{e:s.info.slot}) : run('inv_equip',{item:s.key},r=>{carry(r.slot,r.base,pvp());window.PFP_WEAPON_RARITY={...(window.PFP_WEAPON_RARITY||{}),[r.slot]:r.rarity};return 'EQUIPPED '+s.info.name;}),
      unequip: () => run('inv_unequip', { slot: s.info.slot }, (r) => { const eq = { ...data.equipped }; delete eq[r.slot]; uncarry(r.slot, eq); window.PFP_WEAPON_RARITY = { ...(window.PFP_WEAPON_RARITY || {}), [r.slot]: 'common' }; return 'BACK TO YOUR STORE ' + r.slot.toUpperCase(); }), // [rare-equip]
      drop: async () => {
        if (busy || !manualDrop()?.canDrop?.()) return;
        const amount = s.info.kind === 'weapon' ? 1 : Math.min(slotN, q(), 999);
        if(!amount)return;
        const plainName = s.info.name.replace(/<[^>]*>/g, '');
        if (!(await confirmCurrent(`Drop ${amount} × ${plainName}${['rare', 'epic', 'legendary'].includes(s.info.rarity) ? ' (RARE+ ITEM)' : ''}? Anyone can pick it up. After 5 minutes unclaimed items are gone forever.`,s))) return;
        const at=selI;busy = true;showStatus();
        try { const r = await manualDrop().dropItem({ item: s.key, qty: amount, gid: s.info.slot === 'musket' && selI >= 0 ? gunOfBag(selI)?.gid : null }); if (r?.ok) { consumeSlot(at,s.key,amount);sel = null; close(); } }
        catch{toast('DROP NOT CONFIRMED · CHECK YOUR HAUL',2200);}finally {await refresh();busy=false;showStatus();}
      },
      give: () => { const wpn = s.info.kind === 'weapon'; giveTo(s, wpn ? 1 : q(), wpn && s.info.slot === 'musket' ? (selI >= 0 ? gunOfBag(selI) : null) : null); },
    });
  }
  const trade=createTradePanel(el,{
    infoOf,art:icoHtml,shortName,refresh,canAct,
    readGold:()=>pvp()?.gold??pvp()?.profile?.gold,
    current:(name,version)=>el.classList.contains('on')&&mode!=='bag'&&who()===name&&revision===version,
    submit:async(action,s,q)=>{
      if(!canAct())return false;
      if(action==='isell'){
        const player=who();
        busy=true;showStatus();
        try{
          const result=await globalThis.PFP_MM?.isl?.sell?.(s.info.id,q.count,mode);
          if(player!==who())return false;
          if(result?.ok)trade.committed();
          else if(!result)toast('SALE NOT CONFIRMED · CHECK YOUR HAUL',2200);
          return !!result?.ok;
        }catch{toast('SALE NOT CONFIRMED · CHECK YOUR HAUL',2200);return false;}
        finally{if(player===who())await refresh();busy=false;showStatus();}
      }
      const shop=mode;
      const voyage=captureVoyage();
      const commands={
        sell:['inv_sell',{item:s.key,qty:q.count,shop},r=>{
          voyage('sale');
          window.dispatchEvent(new CustomEvent('pfp-sold',{detail:{item:s.key,shop,gold:r.gold|0}}));
          return `SOLD · +${formatGoldAmount(r.gold)} Booty${r.mult>1?`<br><small>pet bonus ×${(+r.mult).toFixed(2)}</small>`:''}`;
        }],
        list:['mkt_list',{item:s.key,qty:q.count,price:q.amount},'LISTED ON THE MARKETPLACE'],
        buy:['mkt_buy',{listing:s.listing?.id},'BOUGHT '+escHtml(s.name)],
        cancel:['mkt_cancel',{listing:s.listing?.id},'BACK IN YOUR INVENTORY']
      };
      return run(...commands[action]);
    }
  });
  function parrotLvUi(info) {
    const gold = pvp()?.gold ?? pvp()?.profile?.gold, u = parrotUpgradeState(info.xp, gold);
    return { btn: u.max ? '<button disabled>MAX LEVEL · LV 10</button>' : `<button data-a="parrotupgrade"${u.can && !busy ? '' : ' disabled'}>${itemIconHtml({ icon: '🍎', iconImage: treatArt })} UPGRADE · TREAT +100 XP · ${formatGoldAmount(u.cost)} Booty</button>`,
      note: `<small class="iv-note">LV ${u.lv} · ${u.xp.toLocaleString()} XP${u.max ? ' · all colors unlocked' : ` · ${u.remaining.toLocaleString()} XP to LV ${u.lv + 1} · ${Number.isFinite(gold) ? formatGoldAmount(gold) + ' Booty available' : 'Booty unavailable'}`}</small>` };
  }
  async function upgradeParrot(s) {
    if (busy || !parrotUpgradeState(s.info.xp, pvp()?.gold ?? pvp()?.profile?.gold).can) return;
    const same=receiptIsCurrent();
    busy = true; render();
    try {
      await pvp()?.flushNow?.(); // same save-first, authoritative-gold flow as the hull cage
      if(!same())return;
      const r = await pvp()?.inv?.call('parrot_treat', { id: s.key.slice(4) });
      if(!same())return;
      if (r?.ok) {
        if (r.gold != null) pvp()?.serverGold?.(r.gold, { rev: r.rev, owner: !!r.owner });
        toast(parrotUpgradeFeedback(s.info.xp, r), 3500);
      } else toast(WHY[r?.why || r?.error] || 'COULD NOT UPGRADE PARROT · TRY AGAIN', 2400);
      await refresh(); // retains selection, refreshes badges and broadcasts cage / companion state
    } catch { if(same())toast('COULD NOT UPGRADE PARROT · CHECK YOUR CONNECTION', 2400); }
    finally { busy = false; render(); }
  }
  // [musket-levels] LEVEL UP this exact copy (bag slot or EQUIPPED): its attachments + equipped place follow it; it keeps its bag slot
  function levelUp(s) { const eqd = selI === -2 && selE === 'musket', at = selI, g = at >= 0 ? gunOfBag(at) : eqd ? eqGun() : null;
    const mode=data.gunsmith?.mode;
    if(mode!=='off'&&(mode!=='active'||!g?.gid))return false;
    const feedback=(r) => { const i = infoOf(r.item); if (at >= 0 && order?.[at]?.k === s.key) { order[at] = { ...order[at], k: r.item, n: 1 }; saveOrder(); }
      return `LEVEL UP · ${shortName(i || s.info).toUpperCase()}<br><b style="color:${RARITY_COLOR[r.rarity] || '#fff'}">LV ${r.level | 0}${r.rarity !== s.info.rarity ? ` · NOW ${String(r.rarity).toUpperCase()}!` : ''}</b>`; };
    if(mode==='off')return run('inv_musk_level',{item:s.key,...(g?.gid?{gid:g.gid}:{})},feedback);
    return run('gunsmith_order_v2',{item:s.key,gid:g.gid,op:'level',scope:data.gunsmith.scope},feedback); }
  // [eqslots + gunacc] one place for every EQUIPPED move. src/tgt: { i } bag slot | { e: 'sword' | 'musket' | 'acc:<sub>' }
  function dropOn(src, tgt) {
    if(!canAct())return;
    const fromBag = src.i != null && src.i >= 0, k = fromBag ? order?.[src.i]?.k : (src.e?.startsWith('acc:') ? gunAcc()[src.e.slice(4)] : eqKey(src.e)), info = k && infoOf(k);
    if (!info) { render(); return; }
    if (fromBag && tgt.e) { // bag -> an EQUIPPED slot: only the matching type
      if (tgt.e.startsWith('acc:')) { const sub = tgt.e.slice(4); if (info.kind !== 'gunacc' || info.acc !== sub) { toast(`ONLY A ${(GUN_ACC.find(x => x.slot === sub)?.label || 'MATCHING PART')} FITS THERE`, 1600); render(); return; }
        const eg = eqGun();
        if(!eqKey('musket')||gunAcc()[sub]){toast('EQUIP A MUSKET WITH AN OPEN FITTING',1600);render();return;}
        const fitted=()=>{if(order[src.i]?.k===k&&order[src.i].n>1)order[src.i].n--;else order[src.i]=null;saveOrder();resetAction();};
        if (eg?.gid) { run('gun_acc_set', { gid: eg.gid, slot: sub, key: k }, () => { fitted();applyLocalAcc(eg.gid, sub, k); setGunAcc(accWho(), sub, k); return `${info.name.toUpperCase()} FITTED`; }); return; }
        fitted();setGunAcc(accWho(), sub, k); toast(`${info.name.toUpperCase()} FITTED`, 1400); render(); return; }
      if (info.kind !== 'weapon' || info.slot !== tgt.e) { toast(`ONLY A ${tgt.e.toUpperCase()} FITS THERE`, 1600); render(); return; }
      const gInst = tgt.e === 'musket' ? gunOfBag(src.i) : null;
      if(tgt.e==='musket'&&!gInst?.gid&&gunInstances().some(g=>g.item===k)){
        toast('MUSKET CHANGED · CHECKING YOUR BAG',1800);refresh();return;
      }
      const old=eqKey(tgt.e), oldGid=tgt.e==='musket'?eqGun()?.gid:null;
      const swapped=()=>{if(order?.[src.i]?.k!==k)return;order[src.i]=old?{k:old,n:1,...(oldGid?{gid:oldGid}:{})}:null;saveOrder();};
      if (gInst?.gid) { run('gun_equip', { gid: gInst.gid }, (r) => { swapped();carry(r.slot || 'musket', info.base, pvp()); window.PFP_WEAPON_RARITY = { ...(window.PFP_WEAPON_RARITY || {}), musket: info.rarity }; const acc = r.acc || gInst.acc || {}; for (const a of GUN_ACC) setGunAcc(accWho(), a.slot, acc[a.slot] || null); return 'EQUIPPED ' + info.name; }); return; }
      run('inv_equip', { item: k }, (r) => { swapped();carry(r.slot, r.base, pvp()); window.PFP_WEAPON_RARITY = { ...(window.PFP_WEAPON_RARITY || {}), [r.slot]: r.rarity }; return 'EQUIPPED ' + info.name; }); return; }
    if (!fromBag && tgt.i != null) { // EQUIPPED -> the bag: needs a free bag slot
      const i = tgt.i >= 0 && !order?.[tgt.i] ? tgt.i : freeBag(); if (i < 0) { toast('BAG FULL<br><small>free a slot first</small>', 1800); render(); return; }
      const gid=src.e==='musket'?eqGun()?.gid:null;
      const moved=()=>{order[i]={k,n:1,...(gid?{gid}:{})};saveOrder();};
      if (src.e.startsWith('acc:')) { const sub = src.e.slice(4); const eg = eqGun(); if (eg?.gid) { run('gun_acc_set', { gid: eg.gid, slot: sub, key: null }, () => { moved();applyLocalAcc(eg.gid, sub, null); setGunAcc(accWho(), sub, null); return 'DETACHED'; }); return; } moved();setGunAcc(accWho(), sub, null); resetAction();render(); return; }
      run('inv_unequip', { slot: src.e }, (r) => { moved();const eq = { ...data.equipped }; delete eq[r.slot]; uncarry(r.slot, eq); window.PFP_WEAPON_RARITY = { ...(window.PFP_WEAPON_RARITY || {}), [r.slot]: 'common' }; return 'BACK TO YOUR STORE ' + r.slot.toUpperCase(); }); return; }
    render(); }
  const bind = (a, fns) => a.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {if(b.isConnected!==false&&!b.disabled&&(canAct()||b.dataset.a==='cancelmove'))return fns[b.dataset.a]?.();});
  const WHY = { 'balance cap': 'BOOTY LIMIT · ITEM KEPT', 'save unavailable': 'SAVE UNAVAILABLE · ITEM KEPT', 'one weapon at a time': 'GIVE ONE WEAPON AT A TIME', 'shop closed': 'THE SHOP ISN\'T BUYING YET', 'not enough': 'YOU DON\'T HAVE THAT MANY', 'slow down': 'SLOW DOWN A MOMENT', 'not to yourself': 'YOU CAN\'T GIVE YOURSELF THINGS', 'no such pirate': 'NO PIRATE BY THAT NAME',
    'name not unique': 'SEVERAL PIRATES HAVE THAT NAME', 'not enough parts': 'NOT ENOUGH MUSKET PARTS<br><small>chests, fishing + salvage drop them</small>', 'max level': 'ALREADY MAX LEVEL', 'use level up': 'USE LEVEL UP', 'levels closed': 'MUSKET LEVELS OPEN SOON', 'not enough gold': 'NOT ENOUGH BOOTY', 'not enough Booty': 'NOT ENOUGH BOOTY', 'gone': 'ALREADY SOLD', 'your own listing': 'THAT\'S YOUR OWN LISTING', 'bad price': `PRICE ${MARKET.minPrice}-${formatGoldAmount(MARKET.maxPrice)} Booty`, 'too many listings': `MAX ${MARKET.maxActive} LISTINGS`, 'market closed': 'THE MARKETPLACE OPENS SOON', 'gifts closed': 'GIFTS ARE OFF' };
  async function eatFood(key){
    if(!canAct()||!food())return;
    const same=receiptIsCurrent();busy=true;showStatus();
    try{
      const r=await food().use(key);
      if(!same())return;
      if(r?.ok){toast(r.armored>0?`DRANK RUM · +${displayGain(r.armored)} ARMOR`:r.healed>0?`ATE FOOD · +${displayGain(r.healed)} HP`:'CONSUMABLE CONFIRMED',2000);resetAction();await refresh();}
      else {const out=r?.error||r?.why;toast(out==='not enough'?'NO ITEM LEFT':out==='return to land to recover meal'?'RETURN TO LAND TO RECOVER ITEM':food()?.pending()?'CONSUMABLE UNCONFIRMED · RETRY SAME ITEM':'USE ON LAND WHEN HP OR ARMOR IS BELOW MAX',2200);if(out==='not enough')await refresh();}
    }finally{busy=false;showStatus();if(same()&&el.classList.contains('on'))render();}
  }
  async function run(action,body,okMsg){
    if(!canAct())return false;
    const same=receiptIsCurrent();
    busy=true;showStatus();
    let accepted=false;
    try{
      const r=await pvp()?.inv?.call(action,body);
      if(!same())return false;
      if(!r?.ok){
        const why=WHY[r?.why||r?.error]||'CHANGE NOT CONFIRMED · CHECK YOUR HAUL';
        toast(why,2200);
        if(!r||action.startsWith('mkt_')||['offline','gone','not enough','not yours'].includes(r.why||r.error))await refresh();
        return action==='inv_gift'?why:false;
      }
      accepted=true;
      if(action==='inv_sell'||action.startsWith('mkt_'))trade.committed();
      toast(typeof okMsg==='function'?okMsg(r):okMsg,2400);
      resetAction();await refresh();
      if(action!=='inv_equip')Promise.resolve(treasure?.refresh?.()).catch(()=>{});
      return true;
    }catch{
      if(same()){toast(accepted?'SAVED · REFRESHING YOUR HAUL':'CHANGE NOT CONFIRMED · CHECK YOUR HAUL',2300);await refresh();}
      return accepted;
    }finally{busy=false;showStatus();}
  }
  // [inv-arrange] drag: mouse after 6 px (SHIFT held = split into an empty slot), touch after a 300 ms hold (a quick swipe still scrolls);
  // a touch hold released without moving = the item menu (the phone's right-click)
  let dr = null, menu = null, menuSlot = -1;
  function dragSetup(g) { if (g._dragOn) return; g._dragOn = true;
    g.addEventListener('pointerdown', (e) => { const d = e.target.closest?.('[data-k][data-i], [data-k][data-e], [data-k][data-acc]'); if (!d || !canAct() || mode !== 'bag' || arranging() || e.button > 0 || dr) return; menuClose();
      const gesture = dr = { id: e.pointerId, d, i: d.dataset.i != null ? +d.dataset.i : -2, e: d.dataset.e || (d.dataset.acc ? 'acc:' + d.dataset.acc : ''), x: e.clientX, y: e.clientY, on: false, held: false, shift: e.shiftKey, touch: e.pointerType !== 'mouse', t: 0, over: null };
      if (gesture.touch) gesture.t = setTimeout(() => {
        if (dr !== gesture) return;
        gesture.held = true; d.classList.add('iv-over'); navigator.vibrate?.(15);
      }, 300); });
    addEventListener('pointermove', (e) => { if (!dr || e.pointerId !== dr.id) return; const m = Math.hypot(e.clientX - dr.x, e.clientY - dr.y);
      if (!dr.on) { if (dr.touch && !dr.held) { if (m > 10) cancel(); return; } if (m < (dr.touch ? 12 : 6)) return; dr.d.classList.remove('iv-over'); start(e.clientX, e.clientY); }
      move(e.clientX, e.clientY); });
    addEventListener('pointerup', (e) => { if (!dr || e.pointerId !== dr.id) return;
      if (dr.on) { const ov = dr.over, to = ov?.dataset.i != null ? +ov.dataset.i : -1, from = dr.i, sh = dr.shift, srcE = dr.e, tgE = ov?.dataset.e || (ov?.dataset.acc ? 'acc:' + ov.dataset.acc : ''); dragged = true; setTimeout(() => { dragged = false; }, 0); cancel();
        if (srcE || tgE) { if (srcE && to >= 0) dropOn({ e: srcE }, { i: to }); else if (!srcE && tgE) dropOn({ i: from }, { e: tgE }); else render(); return; } // [eqslots]
        if (to >= 0 && to !== from) { if (sh && (order[from]?.n || 0) > 1 && (!order[to] || order[to].k === order[from].k)) { sel = order[from].k; selI = from; splitAsk = true; splitTo = to; } // SHIFT-drag: ask how many
          else if (moveSlot(from, to)) { sel = order[to]?.k || null; selI = to; } }
        render(); }
      else if (dr.held && dr.e) { cancel(); } // [eqslots] a hold on an EQUIPPED slot = nothing (tap picks it)
      else if (dr.held) { const i = dr.i, x = e.clientX, y = e.clientY; dragged = true; setTimeout(() => { dragged = false; }, 0); cancel(); itemMenu(i, x, y); }
      else cancel(); });
    addEventListener('pointercancel', (e) => { if (dr && e.pointerId === dr.id) { cancel(); render(); } });
    g.addEventListener('touchmove', (e) => { if (dr?.held || dr?.on) e.preventDefault(); }, { passive: false }); // no grid scroll while holding / dragging
  }
  function start(x, y) { dr.on = true; const gh = dr.d.cloneNode(true); gh.classList.add('iv-ghost'); gh.classList.remove('sel', 'iv-over'); document.body.appendChild(gh); dr.gh = gh; dr.d.classList.add('iv-from'); move(x, y); }
  function move(x, y) { dr.gh.style.left = x + 'px'; dr.gh.style.top = y + 'px'; const t = document.elementFromPoint(x, y)?.closest?.('#inv-panel [data-i], #inv-panel [data-e], #inv-panel [data-acc]') || null;
    if (t !== dr.over) { dr.over?.classList.remove('iv-over'); dr.over = t; t?.classList.add('iv-over'); } }
  function cancel() { if (!dr) return; clearTimeout(dr.t); dr.gh?.remove(); dr.over?.classList.remove('iv-over'); dr.d.classList.remove('iv-from', 'iv-over'); dr = null; }
  // the item menu: the same buttons the action bar already has for this item (no new actions)
  function itemMenu(i, x, y) { if(!canAct()||arranging())return;selE='';const v = view[i]; if (!v) return; sel = v.s.key; selI = i; splitAsk = false; render(); menuClose();
    const acts = [...$('.iv-act').querySelectorAll('button[data-a]')].filter(b => b.dataset.a !== 'move'); if (!acts.length) return;
    const LBL = { open: 'USE · OPEN MAP', equip: 'EQUIP', unequip: 'UNEQUIP', split: 'SPLIT', drop: 'DROP…', give: 'GIVE…' };
    menu = document.createElement('div'); menu.className = 'iv-menu'; menuSlot=i;
    menu.setAttribute('role','dialog');menu.setAttribute('aria-label','Item actions');
    menu.tabIndex=-1;
    menu.innerHTML = `<div class="iv-mt">${v.s.info.name}${v.n > 1 ? ' ×' + v.n : ''}</div>` + acts.map((b, k) => `<button type="button" data-m="${k}"${b.disabled ? ' disabled' : ''}>${LBL[b.dataset.a] || b.textContent}</button>`).join('');
    document.body.appendChild(menu); const r = menu.getBoundingClientRect(); menu.style.left = Math.max(6, Math.min(innerWidth - r.width - 6, x)) + 'px'; menu.style.top = Math.max(6, Math.min(innerHeight - r.height - 6, y)) + 'px';
    const enabled=()=>[...menu.querySelectorAll('button:not(:disabled)')];
    menu.querySelectorAll('[data-m]').forEach(b => b.onclick = (e) => { e.stopPropagation(); const t = acts[+b.dataset.m]; menuClose(true); t?.click(); });
    menu.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();menuClose(true);return;}
      if(!['ArrowUp','ArrowDown','Home','End','Tab'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      const buttons=enabled(),at=buttons.indexOf(document.activeElement);
      const step=e.key==='ArrowUp'||(e.key==='Tab'&&e.shiftKey)?-1:1;
      const i=e.key==='Home'?0:e.key==='End'?buttons.length-1:at<0?(step<0?buttons.length-1:0):(at+step+buttons.length)%buttons.length;
      buttons[i]?.focus({preventScroll:true});
    });
    menu.addEventListener('pfp-dismiss-item-menu',()=>menuClose(true));
    menu.addEventListener('pointerdown', (e) => e.stopPropagation());
    addEventListener('pointerdown',hideOutside);
    (enabled()[0]||menu).focus({preventScroll:true});
  }
  function hideOutside(){menuClose();}
  function menuClose(restore=false) {
    if(!menu)return false;
    const i=menuSlot;
    menu.remove();menu=null;menuSlot=-1;removeEventListener('pointerdown',hideOutside);
    if(restore&&el.classList.contains('on')){
      const slot=$(`.iv-slot[data-i="${i}"][data-k]`);
      (slot||$('.iv-box')).focus({preventScroll:true});
    }
    return true;
  }
  function open(m='bag',musketFocus=false){
    mode=m;prefFor='';trade.reset();poleError='';
    resetFilter();resetAction();loadPrefs();
    gunsmithSelect=musketFocus?receiptIsCurrent():null;
    if(musketFocus){group='arms';query='musket';}
    if(dataFor&&(dataFor!==who()||dataOwner&&!dataOwner())){
      data={items:[],maps:[],flags:{},equipped:{}};listings=[];view=[];order=null;dataFor='';dataOwner=null;
      restored=false;legacyMigrated=false;setGunInstances([]);accWho();
    }
    if(!el.classList.contains('on'))previousFocus=document.activeElement;
    el.classList.add('on');render();$('.iv-grid').scrollTop=0;
    $('.iv-box').setAttribute('tabindex','-1');$('.iv-box').focus({preventScroll:true});refresh();
    if(mode==='bag')shopProvider().then(p=>p?.load?.()).then(()=>{if(el.classList.contains('on'))renderEquipment();}).catch(()=>{});
  }
  function close(){
    gunsmithSelect=null;
    trade.closed();picker.close();resetAction();el.classList.remove('on');
    if(previousFocus?.isConnected)previousFocus.focus?.({preventScroll:true});
    previousFocus=null;
  }
  // [shop-crash] 'pfp-shop' is shared: js/islandShop.js (Pet Store / Crew Shop / gear / weapon shops) fires it with { open, vendor } on EVERY
  // open AND close. Only the plaza shop triggers (js/island/areas/invShops.js) send { shop }; anything else used to pop the INVENTORY over the shop.
  window.addEventListener('pfp-gunsmith-inventory',()=>open('bag',true));
  window.addEventListener('pfp-parrot-equipped', () => { if (el.classList.contains('on')) refresh(); });
  window.addEventListener('pfp-shop', (e) => { const m = e.detail?.shop; if (m === 'fish' || m === 'antiques' || m === 'market') open(m); });
  // island earnings -> the server (it decides what lands in the bag): a reeled-in fish (server-rolled species), an idol shard / river pearl
  window.addEventListener('pfp-catch', async () => { if(!confirmedRod())return; const r = await pvp()?.inv?.call('inv_fish'); if (r?.ok&&confirmedRod()) { const i = infoOf(r.item); setTimeout(() => toast(`${itemIconHtml(i, '❔', r.item)} ${i.name.toUpperCase()} · IN YOUR INVENTORY`, 2000), 2600); refresh(); } });
  // [fish2] the fishing dock's server calls (js/island/areas/fishing2.js): it shows the fish the SERVER put in the bag (its own catch card, no toast here)
  window.addEventListener('pfp-fish', async (e) => { const d = e.detail || {}; if (!confirmedRod()||!['inv_fish', 'inv_fish_bite', 'inv_fish_land'].includes(d.action)) return d.done?.(null);
    let r = null; try { r = await pvp()?.inv?.call(d.action, d.body || {}); } catch { r = null; } d.done?.(confirmedRod()?r||null:null); if (r?.ok && d.action !== 'inv_fish_bite') refresh(); });
  window.addEventListener('pfp-find', async (e) => {
    const same=receiptIsCurrent(), body={...(e.detail||{})};
    let r = null; try { r = await pvp()?.inv?.call('inv_find', body); } catch {}
    if(!same())return;
    if(r?.ok)refresh();
    window.dispatchEvent(new CustomEvent('pfp-find-done', { detail: { ...body, r: r || null } }));
  });   // [story-missions] read-only echo of the SERVER's answer (quests show the truth: in the bag / found today / not signed in)
  // [ruins] jungle ruin chests: the SERVER rolls the valuable (once per chest per day); idol altar: 21 shards -> Golden Idol
  const lootOf = (k, title, extras=[]) => { const i = infoOf(k); if (!i) return; const items=[{ name:i.name,icon:i.icon,iconImage:itemImg(k,i),qty:1 },...extras.filter(x=>Number.isInteger(x.qty)&&x.qty>0&&x.qty<=6&&infoOf(x.item)?.kind==='part').map(x=>{const n=infoOf(x.item);return {name:n.name,icon:n.icon,iconImage:itemImg(x.item,n),qty:x.qty};})]; import('../lootCard.js').then(L => L.showLootCard({ title, items, note: items.length>1?'Valuables at Treasure Trader · Supplies at Workshop / Parts at Gunsmith':'sell it at the Treasure Trader' })).catch(() => toast(`${itemIconHtml(i, '❔', k)} ${i.name.toUpperCase()} · IN YOUR INVENTORY`, 2200)); };
  window.addEventListener('pfp-ruin', async (e) => {
    const same=receiptIsCurrent(), d=e.detail||{};
    d.start?.(same);
    let r=null;try{r=await pvp()?.inv?.call('inv_ruin_chest',{spot:d.spot});}catch{}
    const current=same(),status=d.done?.(current?r:null);
    if(!current)return;
    if(status==='collected'){refresh();lootOf(r.item,'RUIN CHEST',r.retailItems||[]);}
    else if(status==='recovered')toast('TREASURE RECOVERED TODAY<br><small>this chest refills tomorrow</small>',1800);
    else toast('TREASURE NOT RECOVERED<br><small>try opening the chest again</small>',2000);
  });
  window.addEventListener('pfp-idol', async () => {
    const same=receiptIsCurrent();
    let r = null; try { r = await pvp()?.inv?.call('inv_idol_forge', {}); } catch {}
    if(!same())return;
    window.dispatchEvent(new CustomEvent('pfp-idol-done', { detail: { r: r || null } }));   // [story-missions] read-only echo (the Skull Cave quest)
    if (r?.ok) { refresh(); lootOf('val:golden_idol', 'THE GOLDEN IDOL IS WHOLE!'); }
    else toast(r?.why === 'need shards' ? `THE ALTAR WANTS ${r.need} IDOL SHARDS<br><small>you have ${r.have | 0} · 5 turn up around the island every day + 1 per quest</small>` : 'THE ALTAR IS SILENT<br><small>sign in to the pirate network first</small>', 2600); });
  return { invSlots: () => (view || []).map(v => v ? { key: v.s.key, qty: v.n } : null), onSlotsChange: (f) => { _slotFns.push(f); }, // [inv-arrange] HOTBAR hook (not built): slot i -> item; fires on every move
    open, close, refresh, dismissItemMenu:()=>menuClose(true), get bagState(){return loading||busy?'loading':dataFor&&canAct()?'ready':'unconfirmed';}, get isOpen() { return el.classList.contains('on'); }, get count() { return count(); }, get data() { return data; }, slots, haulUsed: () => countBackpackSlots(data.items || [], data.equipped || {}), isOwnerBag: () => isUnlimitedBag({ owner: !!data.owner, name: pvp()?.name }), render, _setData(d) { data = { ...data, ...d }; render(); }, _setListings(l) { listings = sortListings(l); render(); } };
}
export const INV_FLAGS = FLAGS;
// [v240] every shop list cheapest first: the Marketplace FOR SALE grid by price, then oldest listing first (the server sent newest first)
export const sortListings = (l) => [...l].sort((a, b) => ((+a.price || 0) - (+b.price || 0)) || ((+a.id || 0) - (+b.id || 0)));
