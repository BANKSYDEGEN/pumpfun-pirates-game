import { formatGoldAmount, setGoldText } from './goldFormat.js';
import { devHook } from './env.js'; // [security L] console/test hook: local dev servers only
import { isKey } from './keybinds.js';
// [Raul] ship upgrades — SHOP button (top HUD row) + shipwright overlay.
// Tap SHOP (or press U / B) to pause and open the shop; close (or U / B / Esc) to resume.
// In-game gold only. Nothing here touches a wallet, token, NFT or the leaderboard.
import { UPGRADES, REPAIR, newRun, modeStats, stormStats, applyStats, ROMAN } from './upgrades.js';
import {stormCannonAllowed,stormGunPlan} from './fleetClasses.js';
import { shipProgression } from './shipProgression.js';
import { sortByPrice } from './shopCatalog.js'; // [v157] shops sorted by price
import { applyBoosts, activeBoosts, setStatsSource } from './boosts.js'; // [Emerly] ITEM SKILL BOOSTS: worn gear adds a capped % after the upgrade tiers
import { celebrateUpgrade } from './upgradeVisuals.js'; // [Raul] upgrade visuals
import { setLoadout } from './audio.js'; // [Raul] sound upgrades: sounds follow the upgrade levels
import { SKINS, ownsSkin, equippedSkin, unlockSkin, equipSkin, skinSwatch } from './skins.js'; // [Raul] ship skins
import { initSkinPreview, requestPreviews, pausePreviews } from './skinPreview.js'; // [Raul] skin previews
import { pvpBootyUpgradeCost, PVP_REPAIR_COST, PVP_BASE_HP, PVP_HULL_MUL, PVP_REPAIR_MUL } from './config.js'; // [pvp] same items/stats, PvP cost curve (by tier index)
const PVP = () => ctx?.game.mode === 'pvp';
const TIER_IDX = new Map(); for (const u of UPGRADES) u.tiers.forEach((t, i) => TIER_IDX.set(t, i));
const costOf = (t) => PVP() ? pvpBootyUpgradeCost(TIER_IDX.get(t) ?? 0) : t.cost; // direct Booty only; material recipes and legacy save valuation stay unchanged
const PVP_HULL = { base: PVP_BASE_HP, mul: PVP_HULL_MUL, boost: true }, shipStats = (r) => applyBoosts(PVP()?modeStats(r,PVP_HULL):stormStats(r), activeBoosts(ctx?.game.mode)), repairHp = () => REPAIR.hp * (PVP() ? PVP_REPAIR_MUL : 1); // [pvp hp] 300 HP base in Battle Royale

const repairCost = () => PVP() ? PVP_REPAIR_COST : REPAIR.cost; // [pvp]
const SUB_UPG = () => PVP() ? 'Spend PvP Booty on your ship. Upgrades are kept after you sink (and saved if you chose a save).' : 'Spend looted Booty on your ship. Upgrades last this voyage only.';

let ctx = null, run = newRun(), lastBuy = null, fromIsland = false, selectedTrack='hull', progression=null; // [Timothy] fromIsland: opened from the island UPGRADE SHOP (BR) // [Raul] lastBuy replays the purchase moment on the ship when the shop closes
const $ = (id) => document.getElementById(id);

const CHEST_SVG = `<svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true">
  <path d="M4 14 Q4 6 16 6 Q28 6 28 14 Z" fill="#6b3e1e" stroke="#ffcd77" stroke-width="2" stroke-linejoin="round"/>
  <rect x="4" y="14" width="24" height="12" rx="1.5" fill="#6b3e1e" stroke="#ffcd77" stroke-width="2"/>
  <rect x="4" y="13" width="24" height="3" fill="#ffcd77"/>
  <rect x="13.5" y="12" width="5" height="7" rx="1" fill="#ffcd77" stroke="#161616" stroke-width="1"/>
  <circle cx="16" cy="15.6" r="1" fill="#161616"/></svg>`;

function injectCss() {
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/shop.css'; document.head.appendChild(l);
}

function buildDom() {
  const btn = document.createElement('button');
  btn.id = 'btn-shop'; btn.className = 'icon'; btn.title = 'Shipwright shop (U / B)'; btn.setAttribute('aria-label', 'Open shop');
  btn.innerHTML = `${CHEST_SVG}<span class="shop-dot"></span>`;
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); toggle(); });
  const row = $('hud-icons'); if (row) row.prepend(btn); else $('hud').appendChild(btn); // [v71] first in the top icon row

  const ov = document.createElement('div');
  ov.id = 'shop'; ov.className = 'overlay hidden';
  ov.innerHTML = `<div class="panel shop-panel">
    <div class="shop-head">
      <h1>SHIPWRIGHT</h1>
      <div class="shop-purse">${CHEST_SVG}<b id="shop-gold">0</b><span class="label">BOOTY</span></div>
    </div>
    <nav class="shop-isle-tabs" role="tablist" aria-label="Ship shop"><button type="button" role="tab" data-isle="skins" aria-selected="false">SKINS</button><button type="button" role="tab" data-isle="upg" class="on" aria-selected="true">UPGRADES</button></nav>
    <div class="shop-sub muted">Spend looted Booty on your ship. Upgrades last this voyage only.</div>
    <div id="shop-hp" class="shop-hp"><span class="label">HULL</span><div class="bar"><div class="fill red"></div></div><span class="hp-txt"></span>
      <button id="shop-repair" class="buy">REPAIR HULL +${REPAIR.hp} HP · ${formatGoldAmount(REPAIR.cost)} Booty</button></div>
    <div id="shop-escort" class="shop-hp shop-escort" title="An allied ship that sails with you and fights until it sinks. Up to 5 at once."><span class="esc-ico" aria-hidden="true">⚓</span><span class="label">ESCORTS</span><span id="esc-count" class="esc-count">0/5</span>
      <button id="shop-hire" class="buy">HIRE ESCORT · ${formatGoldAmount(1500)} Booty</button></div>
    <div class="shop-tabs" role="tablist"><button id="tab-upg" class="shop-tab on" role="tab">UPGRADES</button><button id="tab-skins" class="shop-tab" role="tab">SKINS</button></div>
    <div class="ship-plan" aria-label="Ship upgrade planner">
      <div id="shop-progress" class="ship-plan-status" aria-live="polite"></div>
      <div id="shop-grid" class="shop-grid"></div>
      <section id="shop-details" class="ship-detail" aria-label="Selected upgrade">
        <header><div class="ship-detail-label"></div><h2></h2><p class="ship-detail-tip"></p></header>
        <div class="ship-metrics"></div>
        <div class="ship-buy-row"><span class="ship-buy-status" id="shop-buy-readiness"></span><button id="shop-install" type="button" class="buy" aria-describedby="shop-buy-readiness"></button></div>
        <details class="ship-roadmap"><summary>All tiers and costs</summary><div class="ship-tier-rows"></div><p class="ship-tier-total"></p></details>
      </section>
    </div>
    <div id="skin-grid" class="shop-grid skin-grid hidden"></div>
    <button id="shop-close" class="big">BACK TO BATTLE</button>
    <div class="shop-keys muted">U / B / Esc to close</div>
  </div>`;
  document.body.appendChild(ov);
  ov.addEventListener('pointerdown', (e) => { if (e.target === ov) close(); });
  $('shop-close').onclick = close;
  // [Timothy] the island SKINS | UPGRADES toggle is gone (separate shops; css hides .shop-isle-tabs); the handler stays harmless.
  ov.querySelector('[data-isle="skins"]').onclick = () => { close(); try { (window.PFP_ISLAND_SHOP || window).openShop?.({ vendor: 'ships', tab: 'skins', from: 'island' }); } catch (e) { console.warn(e); } };
  $('shop-repair').onclick = repair;
  $('shop-hire').onclick = hire; // [escorts]
  const grid = $('shop-grid');
  for (const id of ['hull','armor','cannons','reload','range','sails','rudder']) {
    const u=UPGRADES.find(c=>c.id===id);
    const c = document.createElement('button'); c.type='button';c.className = 'shop-card ship-track'; c.dataset.id = u.id;
    c.setAttribute('aria-pressed','false');
    c.innerHTML = `<div class="sc-top"><span class="sc-ico txt" aria-hidden="true">${u.icon}</span><span class="sc-name">${u.name}</span></div>
      <div class="ship-track-level"></div><div class="sc-pips" aria-hidden="true">${u.tiers.map(() => '<i></i>').join('')}</div>
      <div class="ship-track-next"></div>`;
    c.onclick=()=>{selectedTrack=u.id;renderUpgradeDetail();};
    grid.appendChild(c);
  }
  $('shop-install').onclick=()=>buy(selectedTrack);
  // [Raul] ship skins: permanent cosmetic unlocks bought with in-game gold
  $('tab-upg').onclick = () => setTab('upg'); $('tab-skins').onclick = () => setTab('skins');
  const sg = $('skin-grid');
  for (const s of sortByPrice(SKINS)) { // [v157] cheapest first
    const c = document.createElement('div'); c.className = 'shop-card skin-card'; c.dataset.skin = s.id;
    c.innerHTML = `<div class="sk-sw"><canvas class="sk-prev" aria-hidden="true"></canvas><span class="sk-lock" title="Locked">🔒</span></div><div class="sc-name">${s.name}</div><div class="sk-blurb muted">${s.blurb}</div><button class="buy"></button>`;
    const sw = skinSwatch(s); sw.classList.add('sk-swatch'); c.querySelector('.sk-sw').prepend(sw); // fallback until / unless the 3D preview renders
    c.querySelector('.buy').onclick = () => skinAction(s.id);
    sg.appendChild(c);
  }
}
let tab = 'upg';
// [Raul] skin previews: real side-view renders of the current build in each skin (cached, rendered in idle time)
function showPreview(s, src) {
  const c = $('skin-grid')?.querySelector(`[data-skin="${s.id}"]`); if (!c) return;
  const cv = c.querySelector('.sk-prev'); cv.width = src.width; cv.height = src.height;
  const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(src, 0, 0);
  c.classList.add('has-prev');
}
function refreshPreviews() { if (ctx && ctx.game.state === 'shop' && tab === 'skins') requestPreviews(SKINS, { ...run.levels }, showPreview); } // [shop-exit-crash] only while the SKINS tab shows (the island SHIPWRIGHT has none: it rebuilt every skin's ship in a 2nd WebGL context on open + after every buy)
function setTab(t) {
  // [t1716u] Waves SHIPWRIGHT = upgrades only (no mid-run skin buying / swapping)
  tab = 'upg';
  $('tab-upg')?.classList.add('on'); $('tab-skins')?.classList.remove('on');
  $('tab-skins')?.classList.add('pvp-hide'); $('tab-skins')?.setAttribute('hidden', '');
  document.querySelector('.shop-tabs')?.classList.add('waves-upg-only');
  $('shop-grid')?.classList.remove('hidden'); $('skin-grid')?.classList.add('hidden');
  $('shop-hp')?.classList.remove('hidden'); $('shop-escort')?.classList.remove('hidden');
  document.querySelector('#shop .shop-sub').textContent = SUB_UPG();
  render();
}
function renderSkins() {
  const g = ctx.game.gold, eq = equippedSkin().id;
  for (const s of SKINS) {
    const c = $('skin-grid').querySelector(`[data-skin="${s.id}"]`), b = c.querySelector('.buy'), own = ownsSkin(s.id);
    c.classList.toggle('equipped', s.id === eq); c.classList.toggle('owned', own); c.classList.toggle('locked', !own);
    if (s.id === eq) { b.textContent = 'EQUIPPED'; b.disabled = true; }
    else if (own) { b.textContent = 'EQUIP'; b.disabled = false; }
    else { b.textContent = `${formatGoldAmount(s.price)} Booty`; b.disabled = g < s.price; }
  }
}
// [wave skins] every 5th wave: free unlock of the cheapest unowned skin + a non-blocking toast with EQUIP
// [waves skins] fixed schedule: the n-th skin (price order, CLASSIC free) unlocks when a run reaches wave 5·n. Skins you already own
// stay owned. Waves only ('pfp_skins_v1'); Battle Royale skins unlock by PvP kills. Picked in the WAVES entry pop-up (no shop tab).
export const wavesUnlocks = () => SKINS.filter(x => x.id !== 'classic').sort((a, b) => a.price - b.price).map((s, i) => ({ skin: s, wave: 5 * (i + 1) }));
// [t1716u] Waves is score-only: no skin unlocks mid-run (wear the Harbor skin you chose). Signature kept for callers.
export function waveSkinUnlock(_wave) { return null; }
function skinAction(_id) { /* [t1716u] Waves cannot buy / swap skins mid-run */ }

function render() {
  if (!ctx) return;
  const { game } = ctx, p = ctx.getPlayer();
  setGoldText($('shop-gold'), game.gold);
  $('shop-hp').querySelector('.fill').style.width = `${(p.hp / p.maxHp) * 100}%`;
  $('shop-hp').querySelector('.hp-txt').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
  const rb = $('shop-repair'); rb.disabled = p.hp >= p.maxHp || game.gold < repairCost();
  rb.textContent = p.hp >= p.maxHp ? 'HULL IS SOUND' : `REPAIR HULL +${repairHp()} HP · ${formatGoldAmount(repairCost())} Booty`;
  $('shop-escort').classList.toggle('pvp-hide', PVP()); $('tab-skins')?.classList.add('pvp-hide'); $('tab-skins')?.setAttribute('hidden', ''); document.querySelector('.shop-tabs')?.classList.add('waves-upg-only'); // [t1716u] Waves: upgrades only
  progression=shipProgression(run,game.gold,{pvp:PVP(),statsOf:shipStats,costOf,storm:!PVP()});
  $('shop-progress').textContent=`${progression.installed} / ${progression.cap} tiers installed · ${progression.affordable} affordable now`;
  for(const t of progression.tracks){
    const c=$('shop-grid').querySelector(`[data-id="${t.id}"]`);
    c.classList.toggle('max',t.next===null);
    c.classList.toggle('can-buy',!t.blocked&&t.short===0);
    c.querySelectorAll('.sc-pips i').forEach((el,i)=>el.classList.toggle('on',i<t.level));
    c.querySelector('.ship-track-level').textContent=`${t.label} · ${t.owned} / ${ROMAN[t.cap-1]}`;
    c.querySelector('.ship-track-next').textContent=t.blocked?`Requires ${t.blocked}`:t.next?`Next ${t.nextLabel} · ${formatGoldAmount(t.cost)} Booty`:'Track complete';
  }
  renderUpgradeDetail();
  renderEscorts();
  renderSkins();
}
function renderUpgradeDetail(){
  if(!progression)return;
  const t=progression.byId[selectedTrack], box=$('shop-details');
  if(!t||!box)return;
  for(const c of $('shop-grid').querySelectorAll('.ship-track'))c.setAttribute('aria-pressed',String(c.dataset.id===selectedTrack));
  box.querySelector('h2').textContent=t.name;
  box.querySelector('.ship-detail-label').textContent=t.next?`${t.label} · ${t.owned} → Tier ${t.nextLabel}`:`${t.label} · Tier ${t.owned} · Complete`;
  box.querySelector('.ship-detail-tip').textContent=t.tip;
  const metric=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
  box.querySelector('.ship-metrics').replaceChildren(...t.base.map((cur,i)=>{
    const row=metric('div','ship-metric','');
    row.append(metric('span','ship-metric-name',cur.name),metric('span','ship-metric-value',cur.value));
    if(t.next)row.append(metric('span','ship-metric-arrow','→'),metric('b','ship-metric-next',t.next[i].value));
    return row;
  }));
  const b=$('shop-install');b.disabled=!!t.blocked||t.short!==0;
  b.textContent=t.next?`Install ${t.nextLabel} · ${formatGoldAmount(t.cost)} Booty`:'Fully upgraded';
  $('shop-buy-readiness').textContent=!t.next?'This track is complete.':t.blocked?`Upgrade hull to ${t.blocked} first.`:t.short?`Need ${formatGoldAmount(t.short)} more Booty`:'Ready to install the next tier';
  const roadmap=box.querySelector('.ship-tier-rows');
  roadmap.replaceChildren(...t.steps.map(step=>{
    const row=metric('div',`ship-tier-row${step.level===t.level+1?' is-next':''}`,'');
    const state=step.level<=t.level?'Installed':step.requiresHull?`Requires ${step.requiresHull}`:step.level===t.level+1?'Next':`Requires ${ROMAN[step.level-2]}`;
    row.append(metric('b','ship-tier-number',step.label),metric('span','ship-tier-result',step.value),
      metric('span','ship-tier-price',`${formatGoldAmount(step.cost)} Booty`),metric('small','ship-tier-lock',state));
    return row;
  }));
  box.querySelector('.ship-tier-total').textContent=t.remaining?`${formatGoldAmount(t.remaining)} Booty to finish this track. Tiers install in order.`:'All tiers installed.';
}
// [escorts] HIRE ESCORT: 1500g, up to 5 afloat; they stay until sunk (rest of the run)
function renderEscorts() {
  const E = ctx.escorts; if (!E) return;
  const n = E.count(), max = E.max, cost = E.cost, b = $('shop-hire');
  $('esc-count').textContent = `${n}/${max}`;
  b.textContent = n >= max ? 'FLEET FULL' : `HIRE ESCORT · ${formatGoldAmount(cost)} Booty`;
  b.disabled = n >= max || ctx.game.gold < cost;
}
function hire() {
  const E = ctx.escorts; if (!E) return;
  if (!E.hire()) return;
  ctx.sfx?.upgrade?.(false); ctx.updateHud(); render();
  const r = $('shop-escort'); r.classList.remove('tierup'); void r.offsetWidth; r.classList.add('tierup'); setTimeout(() => r.classList.remove('tierup'), 800);
}

function canAfford() {
  if (!ctx || PVP()) return false; // [Timothy] BR: upgrades are bought at the island ship shop, so the chest never glows there
  const g = ctx.game.gold;
  if (!PVP() && ctx.escorts && ctx.escorts.count() < ctx.escorts.max && g >= ctx.escorts.cost) return true; // [escorts]
  return UPGRADES.some(u => { const t = u.tiers[run.levels[u.id]]; return t && g >= costOf(t) && (u.id!=='cannons'||stormCannonAllowed(run.levels.hull,run.levels.cannons+1)); });
}

function buy(id, {inline=false} = {}) {
  // A Harbor purchase may only come from the validated berth installer.
  if (PVP()&&!inline) return false;
  const u = UPGRADES.find(x => x.id === id), lv = run.levels[id], t = u && u.tiers[lv];
  if (!t || ctx.game.gold < costOf(t) || (!PVP()&&id==='cannons'&&!stormCannonAllowed(run.levels.hull,lv+1))) { if(ctx.game.state==='shop')render(); return false; }
  const cost = costOf(t); ctx.game.gold -= cost; ctx.game.goldSpent = (ctx.game.goldSpent || 0) + cost; run.spent += cost;
  run.levels[id]++; setLoadout(run.levels);
  applyStats(ctx.getPlayer(), shipStats(run));
  // [Raul] upgrade visuals: recompile the ship from the new trait levels, then the purchase moment
  const lvl = run.levels[id], legendary = lvl === u.tiers.length;
  const mesh = ctx.rebuildShip?.(run.levels);
  const label = `+${u.name} ${ROMAN[lvl - 1]}${legendary ? ' · LEGENDARY' : ''}`;
  celebrateUpgrade(mesh, id, { camera: ctx.camera, label, legendary });
  if(!inline)lastBuy = { id, label, legendary };
  if (ctx.sfx?.upgrade) ctx.sfx.upgrade(legendary); else ctx.sfx?.coin?.();
  ctx.updateHud(); if(!inline){render();tierUp(id,lvl,legendary);} ctx.onRunChange?.(run); // [pvp] save upgrades
  ctx.prebuildShips?.(run.levels, ctx.game.gold); // [Raul] next likely purchases, built while the shop is open
  if(!inline)refreshPreviews(); // [Raul] skin previews: the build changed
  return true;
}
function repair() {
  const p = ctx.getPlayer();
  if (p.hp >= p.maxHp || ctx.game.gold < repairCost()) return;
  const rc = repairCost(); ctx.game.gold -= rc; ctx.game.goldSpent = (ctx.game.goldSpent || 0) + rc;
  p.hp = Math.min(p.maxHp, p.hp + repairHp());
  ctx.sfx?.coin?.(); ctx.updateHud(); render(); ctx.onRunChange?.(run);
}

// Harbor upgrades are offered at the player's own berth workshop. Otto sells skins.
// Storm/run upgrades are separate.
const ISLE_MSG = '⛵ Buy ship supply bundles at your berth workshop → Supplies. Visit Otto for ship skins.';
export function islandPointer(msg = ISLE_MSG) {
  let t = $('shop-pointer'); if (!t) { t = document.createElement('div'); t.id = 'shop-pointer'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 3200);
}
export function open(opts = {}) {
  if (!ctx || ctx.game.state !== 'playing' || !ctx.getPlayer().alive) return false;
  if (PVP()) { islandPointer(); return false; }
  fromIsland = PVP() && !!opts.island;
  $('shop').classList.toggle('from-island', fromIsland);
  $('shop-pointer')?.classList.remove('show');
  selectedTrack=UPGRADES.find(u=>run.levels[u.id]<u.tiers.length)?.id||'hull';
  $('shop-close').textContent = fromIsland ? 'BACK TO THE ISLAND' : 'BACK TO BATTLE';
  ctx.game.state = 'shop';
  if (PVP()) setTab('upg'); else if (tab === 'upg') document.querySelector('#shop .shop-sub').textContent = SUB_UPG(); // [pvp]
  render(); $('shop').classList.remove('hidden'); $('shop').querySelector('.shop-panel').scrollTop=0; ctx.sfx?.shopOpen?.(); // [Raul] sound upgrades
  refreshPreviews(); // [Raul] skin previews: idle-rendered, only builds missing ones
  ctx.prebuildShips?.(run.levels, ctx.game.gold); // [Raul] pre-compile next purchases so buying is instant
  return true;
}
export function close() {
  if (!ctx || ctx.game.state !== 'shop') return;
  fromIsland = false; $('shop').classList.remove('from-island');
  ctx.game.state = 'playing'; $('shop').classList.add('hidden'); pausePreviews(); // [Raul] skin previews
  if (lastBuy) { celebrateUpgrade(ctx.getPlayer().mesh, lastBuy.id, { camera: ctx.camera, label: lastBuy.label, legendary: lastBuy.legendary }); lastBuy = null; }
}
// [Raul] upgrade visuals: tier-up flourish on the shop card (CSS bounce + stamp, ~0.7 s)
function tierUp(id, lvl, legendary) {
  const c = $('shop-grid').querySelector(`[data-id="${id}"]`); if (!c) return;
  c.classList.remove('tierup'); void c.offsetWidth; c.classList.add('tierup');
  const st = document.createElement('span'); st.className = 'sc-stamp' + (legendary ? ' legendary' : ''); st.textContent = legendary ? 'LEGENDARY!' : `TIER ${ROMAN[lvl - 1]}!`;
  c.appendChild(st); setTimeout(() => { st.remove(); c.classList.remove('tierup'); }, 800);
}
export function toggle() { if (ctx?.game.state === 'shop') close(); else open(); }

// New run: wipe upgrades and give the fresh player ship the base stats.
export function resetShop() {
  run = newRun(); setLoadout(run.levels);
  if (ctx) { ctx.game.goldSpent = 0; const p = ctx.getPlayer(); p.maxHp = 0; applyStats(p, shipStats(run)); p.hp = p.maxHp; lastBuy = null; }
  $('shop')?.classList.add('hidden');
}

// [pvp] load / read the upgrade levels (PvP keeps them across lives and saves them)
export function setRunLevels(lv = {}) {
  for (const u of UPGRADES) run.levels[u.id] = Math.max(0, Math.min(u.tiers.length, Math.floor(lv[u.id] || 0)));
  if(!PVP())run.levels.cannons=stormGunPlan(run.levels).level;
  setLoadout(run.levels); if (ctx) { const p = ctx.getPlayer(); p.maxHp = 0; applyStats(p, shipStats(run)); p.hp = p.maxHp; ctx.rebuildShip?.(run.levels); if(ctx.game.state==='shop')render(); }
}
export const getRunLevels = () => ({ ...run.levels });
export function applyRetailTierReceipt(levels){
 if(!ctx||!PVP()||!levels)return false;
 const next=Object.fromEntries(UPGRADES.map(u=>[u.id,levels[u.id]??0]));
 if(UPGRADES.some(u=>!Number.isInteger(next[u.id])||next[u.id]<0||next[u.id]>u.tiers.length))return false;
 const p=ctx.getPlayer();if(!p)return false;
 const hp=p.hp,dead=p.alive===false||hp<=0;
 for(const u of UPGRADES)run.levels[u.id]=next[u.id];
 setLoadout(run.levels);applyStats(p,shipStats(run));ctx.rebuildShip?.(run.levels);
 // Hull class increases max HP but this adapter cannot heal the player.
 p.hp=dead?0:Math.min(hp,p.maxHp);ctx.updateHud();if(ctx.game.state==='shop')render();
 return true;
}
// The same live planner and purchase path are used by the berth cards.
export const berthUpgradeStamp=()=>ctx?JSON.stringify([ctx.game.gold,run.levels,activeBoosts(ctx.game.mode)]):'';
export function installBerthUpgrade(id,expectedLevel,allowed){
  if(!ctx||!PVP()||ctx.game.state!=='playing'||!ctx.getPlayer()?.alive||!allowed?.()||!Number.isInteger(expectedLevel)||run.levels[id]!==expectedLevel)return false;
  const u=UPGRADES.find(x=>x.id===id),tier=u?.tiers[expectedLevel];
  if(!tier||ctx.game.gold<costOf(tier))return false;
  return buy(id,{inline:true});
}
export function berthUpgradePreview(){
  if(!ctx)return null;
  return {...shipProgression(run,ctx.game.gold,{pvp:PVP(),statsOf:shipStats,costOf,storm:!PVP()}),gold:ctx.game.gold};
}
// [Emerly] boosts changed (gear equipped / bought, harbor <-> Battle Royale, the SWORD PIT): re-apply the stats, keep the hull's damage
addEventListener('pfp-boosts', () => { if (!ctx) return; const p = ctx.getPlayer(); if (!p) return; const dead = !(p.hp > 0) || p.alive === false, lost = Math.max(0, (p.maxHp || 0) - (p.hp || 0)); applyStats(p, shipStats(run)); p.hp = dead ? 0 : Math.max(1, Math.min(p.maxHp, p.maxHp - lost)); if (ctx.game.state === 'shop') render(); });

export function initShop(c) {
  ctx = c; setStatsSource((b) => applyBoosts(PVP()?modeStats(run,PVP_HULL):stormStats(run), b)); injectCss(); buildDom(); initSkinPreview(c.previewBase || {}); // [Emerly] boosts: the island shop's '2.20 s → 2.07 s' preview. [v164] FIX: v161 had put injectCss / buildDom / initSkinPreview inside this comment (no UPGRADE SHOP DOM)
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || document.querySelector('.ship-paint[open]')) return;
    if (isKey('shop', e.code)) toggle();
    else if (e.code === 'Escape' && ctx.game.state === 'shop') { e.stopImmediatePropagation(); close(); }
  }, true);
  setInterval(() => { const b = $('btn-shop'); if (b) b.classList.toggle('afford', canAfford()); }, 400);
  devHook('PFP_UPGRADES', { openFromIsland: () => open({ island: true }), close, isOpen: () => ctx?.game.state === 'shop', islandPointer }); // [Timothy] island ship shop UPGRADES tab
  devHook('PFP_SHOP', { celebrateUpgrade, open, close, buy, repair, hire, get run() { return run; },
    // test/preview hook: set tiers directly (stats + model), e.g. PFP_SHOP.setLevels({ hull: 1, cannons: 2, armor: 2 })
    setLevels(lv) { for (const u of UPGRADES) run.levels[u.id] = Math.max(0, Math.min(u.tiers.length, lv[u.id] || 0)); if(!PVP())run.levels.cannons=stormGunPlan(run.levels).level; setLoadout(run.levels); const p = ctx.getPlayer(); applyStats(p, shipStats(run)); ctx.rebuildShip?.(run.levels); refreshPreviews(); } });
}
