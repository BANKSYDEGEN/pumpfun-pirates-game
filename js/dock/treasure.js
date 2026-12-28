import { formatGoldAmount } from '../goldFormat.js';
import { itemIconHtml } from '../inventory/itemIcon.js';
// [v122] TREASURE MAPS in the harbor (server: supabase/migrations/026 + pvp maps_state / map_dig). Maps drop server-side from boss kills
// (common) and confirmed BR kills (rare; legendary = cave or treasury). The matching dig site (or the cave) asks the server, which checks the
// spot + rate limits and credits the gold (pvp.js adds the same gold to your save in the same tick; logged-in devices send mirror: true).
// [v145] BANKSY: "make it more of a moment when they get a treasure map, also when they open it a treasure map needs to pop up with
// island map on it with the treasure hunt" (js/dock/treasureMap.js draws both):
//   - a NEW map = a big reveal (scroll unrolls with the chart + X, rays, sparkles, fanfare). It is QUEUED until it is calm: it only
//     plays in the harbor, in 'playing', with no menu / map open, and never mid-fight (index.js calm(): on foot, moored, inside SAFE
//     HARBOR, or 6 s with no hits taken / shots fired and no AI ship close). A boss sinking asks the server again 6 s later, so the
//     reveal lands right after the fight instead of on the next 90 s poll. Several drops in a row = one reveal ("3 NEW MAPS").
//   - MAPS = the full-screen parchment chart of the real island + harbor: dotted trail from you to the red X, chips to pick a map.
//   - the X is the REAL dig spot: v122's radar circle was centred 6-20 m off it on purpose (a fuzzy area seeded by the map id), and
//     the X painted on the sand sat 4.3 m off the mound (js/island/foot.js); both now sit on the spot the DIG prompt + server use.
import { createTreasureMap, chartBearing } from './treasureMap.js';
import { validIds, spotById, AREAS } from '../island/digSpots.js'; // [island-rework] the shared dig-spot registry (server lists are generated from it)
import { BELL } from '../island/areas/southSites.js';
import { createChestReveal, chestItemInfo, receiptHasReward, receiptItems, rewardNames } from './chestReveal.js'; // [v152] chest items (server-picked)
import { relicForKey } from '../legendary/collection.js';
import { musketForKey } from '../legendary/firearms.js';
import { anyModalOpen } from '../keybinds.js';
import { itemInfo } from '../inventory/catalog.js'; // [inventory]
import { padActive, padGlyph } from '../gamepad.js'; // [Emerly gamepad] the dig hint names the pad button
const TIER = { common: ['COMMON MAP', '#e8cf95'], rare: ['RARE MAP', '#7fd0ff'], legendary: ['LEGENDARY MAP', '#ffcd3c'] };
const RANK = { common: 0, rare: 1, legendary: 2 };
const canFindLegendary = tier => tier === 'legendary';
const WHY = {
  'too soon': 'THE INK IS STILL WET<br><small>a new map can be dug 30 s after it drops</small>',
  'slow down': 'CATCH YOUR BREATH<br><small>20 s between digs</small>',
  'daily dig limit': '25 DIGS TODAY<br><small>the sand is yours again tomorrow</small>',
  'wrong spot': 'NOTHING HERE<br><small>this map points somewhere else · tap INVENTORY</small>',
  'loot unavailable': 'TREASURE NOT READY<br><small>your map is safe · try again</small>',
  'already dug': 'ALREADY DUG UP', 'not your map': 'THAT MAP IS GONE',
};
const SRC = { stronghold: 'from the Pilly Island garrison', boss: 'from the Commodore', kill: 'from a battle kill', streak: 'from a 3-kill streak' };
import { escHtml } from '../safe.js';
const AREAS_TEXT = {
  west_inlet:['West Inlet','Follow the western inlet to the sand where land meets sea.'],
  south_beach:['South Beach','Head to the long southern shoreline below Skull Peak.'],
  north_east_beach:['North-East Beach','Seek the north-eastern shoreline, away from the harbor.'],
  pirate_camp:['Wreck Beach','Search the coast north of the pirate camp.'],
  east_bay:['East Bay','Follow the eastern bay to the marked stretch of coast.'],
  town_shore:['Harbor Shore','Search the shore west of the harbor town.'],
  skull_cave:['Skull Cave','A legendary secret lies at the cave beneath Skull Peak.'],
  pilly_stronghold:['Pilly Fort','On Pilly Island, enter the fort and look for the treasury beneath the green pennants.'],
  islet_6b:['Pilly Island','Find the salvage yard on the east end of Pilly Island.'],
  islet_6c:['Southeast Islet','Head offshore toward the south-eastern islet.'],
  islet_6d:['Northeast Islet','Head offshore toward the north-eastern islet.'],
  islet_6e:['Northern Islet','Go beyond the northern coast to the isolated small islet.']
};
// The yard is a visible bearing reference even from the far western beach.
const [,southEast,northEast,north]=AREAS.find(a=>a.id==='islets').circles;
const isletCentres={pilly_stronghold:[-452,564],pilly_outer:[-452,564],islet_6b:[BELL.x,BELL.z],islet_6c:southEast,islet_6d:northEast,islet_6e:north};
export function describeTreasure(m,t){
  const spot=spotById(m?.spot), base=spot?.name?[spot.name,spot.clue]:AREAS_TEXT[spot?.area]||['Island cache','Match the stamped X to your surroundings.'];
  const [tier,color]=TIER[m?.tier]||TIER.common, code=spot?.n?'Site '+String(spot.n).padStart(2,'0'):'Cave';
  let clue=base[1], landmark=null;
  if(spot?.needs&&t){
    const c=isletCentres[spot.area];
    if(c){
      landmark={x:c[0],z:c[1]};
      const b=chartBearing(landmark,t),from=(spot.area==='pilly_stronghold'||spot.area==='pilly_outer')?'the north gate':spot.area==='islet_6b'?'the yard':'its centre';
      clue+=' The mark lies '+Math.round(b.distance)+' m '+b.dir+' of '+from+'.';
    }
  }
  return {tier,color,code,title:base[0],clue,source:'Recovered '+(SRC[m?.source]||'at sea'),landmark};
}
const spotName=s=>describeTreasure({spot:s}).title;
export function huntStage(me,q,nav) {
  if(!me||!nav)return {step:0,text:'1 · Read the chart'};
  if(!me.foot)return {step:0,text:'1 · Sail toward the mark; find safe access ashore'};
  if(nav.distance<=(q?.r||3))return {step:2,text:'3 · X located · use the DIG prompt'};
  if(nav.distance<=50)return {step:1,text:'2 · Search nearby at the chart mark'};
  return {step:0,text:'1 · Navigate toward the marked region'};
}
const CSS = `
/* [v135] BANKSY "Fix the location of maps": the MAPS button sits IN the top-right HUD column, under the radar + harbor line (holder 2x badge), so it can never overlap them */
#tm-btn{position:static;white-space:nowrap;align-self:flex-start;margin-top:4px;pointer-events:auto;z-index:8;display:none;font:16px 'Just Another Hand',cursive;letter-spacing:.04em;padding:2px 10px 1px;border-radius:999px;border:1.5px solid #ffcd77;background:rgba(22,22,22,.86);color:#ffcd77;cursor:pointer}
#tm-compass-hud{pointer-events:auto;align-self:flex-start;max-width:170px;margin:3px 0 0;padding:4px 8px;border:1px solid #d4ae6d;border-radius:7px;background:rgba(20,18,14,.9);color:#ffe4a3;font:700 11px/1.3 system-ui;cursor:pointer;text-align:left}
#tm-compass-hud[hidden]{display:none!important}#tm-compass-hud span{display:block;color:#fff;font-size:12px;letter-spacing:.02em}#tm-compass-hud b{font-size:10px;color:#dcc593;letter-spacing:.07em}#tm-compass-hud i{display:inline-block;font-style:normal;margin:0 4px 0 1px;color:#ffc66d}
#tm-btn b{color:#fff;margin-left:4px}
#tm-btn.new{animation:tmBtn 1s ease-in-out 4}
@keyframes tmBtn{50%{background:#7a4a10;box-shadow:0 0 14px #ffcd3c}}
/* [v340] BANKSY t1807u: INVENTORY sits directly under GOLD (#hud-gold) in the top-left HUD column */
#hud-tl #tm-btn{position:static;align-self:flex-start;margin:4px 0 0;flex:none}
@media (max-height:520px),(max-width:600px){#hud-tl #tm-btn{font-size:16px;padding:2px 10px 1px;border-radius:999px;border-width:1.5px}}
`;
export function createTreasure({ world, layout, toast, pvp, isOn, calm = () => true, getPos = () => null, sfx = null, low = false, inventory = () => null, onDigVisual = null }) { // [inventory] inventory() = the INVENTORY grid (js/inventory/ui.js)
  const spots = new Map(world.footInteract.filter(q => q.kind === 'dig' || q.id === 'cave').map(q => [q.id, q]));
  // [island-rework] every id the server accepts must have its X here (tools/check_digspots.py checks the positions too)
  { const miss = validIds().filter(id => !spots.has(id)); if (miss.length) console.warn('[treasure] dig spots missing on this island:', miss.join(', ')); }
  let warnedNew = false, guided=false, lastGuide=0;
  let maps = [], recent = [], sel = null, busy = false, lastAt = 0, wasOn = false, loading = false, pending = null;
  const toF = layout.harborToFoot;
  const tmap = createTreasureMap({ FM: layout.FM, toF, decks: layout.decks || [], spots: world.foot?.spots, low, sfx, layout });
  const chest = createChestReveal({ sfx, low, onWear: (key) => pvp()?.maps?.wear?.(key), canWear: (key) => !!pvp()?.maps?.canWear?.(key) }); // [v152] what the chest held
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const btn = document.createElement('button'); btn.id = 'tm-btn'; btn.type = 'button'; { const row = document.getElementById('hud-inv-row'); const captain = document.getElementById('captain'); if (row) row.insertBefore(btn, row.firstChild); else if (captain?.parentNode) captain.after(btn); else (document.querySelector('.hud-tl-stack') || document.getElementById('hud-tl') || document.body).appendChild(btn); } // [gear-inv] INVENTORY sits in the row with the ⚙; still outside the Captain+Gold card
  btn.innerHTML = '<span class="tm-hud-name" aria-hidden="true"></span><b aria-hidden="true"></b>';
  const hudName = btn.querySelector('.tm-hud-name'), hudCount = btn.querySelector('b');
  function paintBadge(iv) {
    const name = iv ? 'Inventory' : 'Maps', count = String(iv ? Math.max(iv.count, maps.length) : maps.length);
    if (hudName.textContent !== name) hudName.textContent = name;
    if (hudCount.textContent !== count) hudCount.textContent = count;
    const label = iv ? `Open Inventory (${count} items)` : `Open Treasure Maps (${count} maps)`;
    if (btn.getAttribute('aria-label') !== label) btn.setAttribute('aria-label', label);
    if (btn.title !== label) btn.title = label;
  }
  for (const ev of ['pointerdown', 'touchstart', 'mousedown']) btn.addEventListener(ev, (x) => x.stopPropagation(), { passive: true });
  btn.addEventListener('click', (e) => { e.stopPropagation(); const iv = inventory(); if (iv) { tmap.isOpen && close(); iv.isOpen ? iv.close() : iv.open('bag'); return; } tmap.isOpen ? close() : open(); }); // [inventory] BANKSY 11:02: the MAPS button is INVENTORY
  const guide=document.createElement('button');guide.type='button';guide.id='tm-compass-hud';guide.hidden=true;guide.setAttribute('aria-label','Open treasure chart');guide.innerHTML='<b>✦ TREASURE BEARING</b><span><i>↑</i><strong></strong></span>';
  (document.querySelector('.hud-tl-stack') || document.getElementById('hud-tl') || btn.parentNode).appendChild(guide);
  for(const ev of ['pointerdown','touchstart','mousedown'])guide.addEventListener(ev,e=>e.stopPropagation(),{passive:true});
  guide.addEventListener('click',e=>{e.stopPropagation();open();});
  // the dig target = the spot itself (harbor coords, for the radar): r = the DIG prompt radius
  function target() { if (!sel) return null; const q = spots.get(sel.spot); if (!q) return null; return { x: q.x, z: q.z, r: q.r || 3 }; }
  const footOf = (q) => { const [x, z] = toF(q.x, q.z); return { x, z }; };
  function mapState() { // what the chart draws (foot frame)
    const p = getPos(), q = sel && spots.get(sel.spot), me = p ? { ...footOf(p), yaw: p.yaw, foot: !!p.foot } : null, t = q ? { ...footOf(q), id: sel.id } : null;
    if(me&&Number.isFinite(p.yaw)){
      const ahead=footOf({x:p.x+Math.sin(p.yaw),z:p.z+Math.cos(p.yaw)});
      me.yaw=Math.atan2(ahead.x-me.x,ahead.z-me.z);
    }
    const others = maps.filter(m => m !== sel && m.spot !== sel?.spot).map(m => spots.get(m.spot)).filter(Boolean).map(footOf);
    const nav=chartBearing(me,t),details=sel&&q?describeTreasure(sel,t):null;
    return {me,target:t,others,nav,details,guided,landmark:details?.landmark,stage:huntStage(me,q,nav),label:q?spotName(sel.spot):null};
  }
  function renderUi() {
    const iv = inventory(); paintBadge(iv);
    const chips=maps.map(m=>{const d=describeTreasure(m),active=sel?.id===m.id;return `<button type="button" class="tm-chip${active?' sel':''}" aria-pressed="${active}" data-id="${escHtml(m.id)}"><span style="color:${d.color}">✕ ${d.tier}</span><small>${d.title} · ${d.code}</small></button>`;}).join('');
    const finds=recent.slice(0,3).map(r=>{const parts=[];if(r.gold>0)parts.push('+'+formatGoldAmount(r.gold|0)+' Booty');if(r.loot?.item&&!r.loot.dup)parts.push(chestItemInfo(r.loot.item,r.loot.crew).label);for(const name of rewardNames(r))parts.push(name);return parts.map(escHtml).join(' · ')||'Chest recovered';});
    const hint=(!sel?'No maps yet. Sink the Commodore or win battle kills to find one.':'The stamped X marks the actual dig site. Use the in-world DIG prompt when you reach it.')+(finds.length?'<br><b>Recent finds:</b><br>'+finds.join('<br>'):'');
    const weaponHint=window.PFP_INV_FLAGS?.rare_weapon_drops!==false && canFindLegendary(sel?.tier) ? '<b style="color:#ffd880">Possible legendary sword or musket</b><br>' : '';
    tmap.setUi(chips,weaponHint+hint);renderGuide();
  }
  function renderGuide(){
    if(!guided||!isOn()||!sel||tmap.isOpen){guide.hidden=true;return;}
    const p=getPos(),q=spots.get(sel.spot),nav=p&&q?chartBearing(footOf(p),footOf(q)):null;
    guide.hidden=!nav;
    if(guide.hidden)return;
    guide.querySelector('strong').textContent=nav.distance<=(q.r||3)?'X located':nav.dir+' · '+Math.round(nav.distance)+' m';
    guide.querySelector('i').style.transform='rotate('+nav.deg+'deg)';
  }
  function pick(id) { sel = maps.find(m => m.id === id) || sel; renderUi(); }
  const open = () => { renderUi(); tmap.open(mapState,pick,renderGuide,()=>{guided=!guided;renderUi();});renderGuide(); }, close = () => tmap.close();
  function queueReveal(fresh) { // fresh: the newly dropped maps (newest last)
    if (!fresh.length) return; const best = fresh.reduce((a, m) => (RANK[m.tier] | 0) > (RANK[a.tier] | 0) ? m : a, fresh[fresh.length - 1]);
    pending = pending ? { n: pending.n + fresh.length, best: (RANK[best.tier] | 0) >= (RANK[pending.best.tier] | 0) ? best : pending.best } : { n: fresh.length, best };
  }
  function playReveal() {
    const { n, best } = pending; pending = null; const m = maps.find(x => x.id === best.id) || maps[maps.length - 1]; if (!m) return; // dug / gone meanwhile
    sel = m; const [tn, tc] = TIER[m.tier] || TIER.common, q = spots.get(m.spot);
    btn.classList.remove('new'); void btn.offsetWidth; btn.classList.add('new'); renderUi();
    tmap.reveal({ title: n > 1 ? `${n} NEW TREASURE MAPS!` : 'TREASURE MAP!', tier: tn, color: tc, sub: `${spotName(m.spot)} · ${SRC[m.source] || 'found'} · tap to open`,
      target: q ? { ...footOf(q), id: m.id } : null, others: maps.filter(x => x !== m && x.spot !== m.spot).map(x => spots.get(x.spot)).filter(Boolean).map(footOf), onView: () => { sel = m; open(); } });
  }
  function showRecovered(receipts){
    const names=receipts.map(r=>{
      const found=rewardNames(r);
      if(r.historicalLoot?.item&&!r.historicalLoot.dup)found.push(chestItemInfo(r.historicalLoot.item,r.historicalLoot.crew).label);
      return found.map(escHtml).join(' · ');
    });
    if(names.length)toast((names.length===1?'TREASURE RECOVERED!':names.length+' TREASURES RECOVERED!')+'<br>'+names.join('<br>')+'<br><small>Confirmed chest receipt · check inventory for any additional finds</small>',4600);
  }
  async function refresh() {
    const pv = pvp(); if (!pv?.maps || loading) return; loading = true;
    try { const r = await pv.maps.state(); if (!r || !r.ok) return;
      const had = new Set(maps.map(m => m.id));
      maps = (r.maps || []).filter(m => spots.has(m.spot)); recent = r.recent || [];
      world.foot?.setDigMaps?.(maps.map(m=>m.spot));
      if (!warnedNew && (r.maps || []).some(m => !spots.has(m.spot))) { warnedNew = true; toast('A MAP POINTS TO A NEW PART OF THE ISLAND<br><small>reload to update the game</small>', 3200); } // [island-rework] old cached client
      if(sel)sel=maps.find(m=>m.id===sel.id)||null; if (!sel && maps.length) sel = maps[0];
      if ((r.new | 0) > 0) { const fresh = maps.filter(m => !had.has(m.id)).slice(-(r.new | 0)); queueReveal(fresh.length ? fresh : maps.slice(-(r.new | 0))); }
      renderUi(); if(Array.isArray(r.recovered)&&r.recovered.length)showRecovered(r.recovered); inventory()?.refresh?.().then?.(renderUi); } finally { loading = false; } }
  // Only the server receipt can trigger this. Keep normal toasts and
  // cosmetic cards intact, then briefly show the weapon between HUD events.
  let prize = null;
  function clearPrize() {
    prize?.remove?.();
    prize = null;
  }
  function queuePrize(items, tier, toastDelay) {
    if (!canFindLegendary(tier) || !Array.isArray(items)) return;
    for (const x of items) {
      if (typeof x?.item !== 'string' || x.qty !== 1) continue;
      const relic = relicForKey(x.item) || musketForKey(x.item);
      // Level 17–20 copies count toward the collection, but the chest
      // always grants the canonical level 16 key.
      if (!relic || relic.key !== x.item) continue;
      clearPrize();
      const now = performance.now();
      const token = prize = { relic, after: now + toastDelay, until: now + 30000 };
      import('../legendary/reveal.js').then(m => { token.show = m.showLegendary; }).catch(() => {
        // The existing toast already named every item if this optional art fails.
        if (prize === token) clearPrize();
      });
      break; // The server rolls at most one weapon per map.
    }
  }
  const prizeAllowed = () => isOn() && !document.hidden && !chest.isOn && !tmap.isOpen && !tmap.revealing &&
    !inventory()?.isOpen && !anyModalOpen() && calm() && document.getElementById('bt-hud')?.style.display !== 'block';
  function tickPrize(o, now) {
    if (!o || now > prize.until) return clearPrize();
    if (!prize.show || now < prize.after) return;
    if (!prizeAllowed()) {
      if (prize.remove) clearPrize();
      return;
    }
    if (!prize.remove && document.getElementById('dk-toast')?.style.opacity !== '1') {
      prize.remove = prize.show({ relic: prize.relic, inventory, clear: clearPrize, allowed: prizeAllowed, sfx });
    }
  }
  function tick() { const o = !!isOn(), now = performance.now();
    if (o && (!wasOn || now - lastAt > 90000)) { lastAt = now; refresh(); }
    if(now-lastGuide>=250||o!==wasOn){lastGuide=now;renderGuide();} wasOn = o; btn.style.display = o && (maps.length || inventory()) ? 'flex' : 'none'; if (!o) { close(); tmap.dismiss(true); chest.hide(true); }
    if (prize) tickPrize(o, now);
    if (pending && !prize?.remove && o && !tmap.isOpen && !tmap.revealing && calm()) playReveal(); }
  const soon = (ms = 6000) => { lastAt = Math.min(lastAt, performance.now() - 90000 + ms); }; // ask the server again in ~ms (after a boss sinks)
  const mapFor = (id) => (sel && sel.spot === id) ? sel : maps.find(m => m.spot === id);
  const label = (q) => mapFor(q.id) ? (q.id === 'dig28' ? 'DIG FOR THE STRONGHOLD TREASURE' : q.id === 'cave' ? 'DIG FOR THE LEGENDARY CHEST' : 'DIG · TREASURE MAP') : null;
  function activateDig(q, t) {
    const fresh = !q.used && !q.src?.used;
    world.activate(q, t);
    if (fresh) try { onDigVisual?.(q, t); } catch (e) { console.warn('[dig visual]', e); }
  }
  async function dig(q, t) { // true = handled (else the caller falls back to its old prompt)
    const pv = pvp(); if (!pv?.maps) { toast('TREASURE UNAVAILABLE<br><small>reconnect to recover your loot</small>',2400); return true; }
    const m = mapFor(q.id);
    if (!m) { if (q.id === 'cave') return false;
      toast(maps.length ? 'NO MAP FOR THIS SITE<br><small>your map points somewhere else · tap INVENTORY</small>' : 'NO TREASURE MAP<br><small>maps drop from Commodore kills + battle kills</small>', 2400); return true; }
    if (busy) return true; busy = true; toast('DIGGING…', 1400);
    try { const r = await pv.maps.dig(m.id, q.id);
      if (receiptHasReward(r)) {
        if (q.kind === 'dig') { activateDig(q, t); q.used = true; setTimeout(() => world.rearm(q), 9000); }
        maps = maps.filter(x => x.id !== m.id); world.foot?.setDigMaps?.(maps.map(m=>m.spot)); recent = [{ tier: r.tier, gold: r.gold }, ...recent]; if (sel && sel.id === m.id) sel = maps[0] || null;
        recent[0].loot = r.recovered===true ? r.historicalLoot||null : r.loot||null; recent[0].items=r.items||[]; renderUi();
        if(r.recovered===true)showRecovered([r]);
        else if (r.loot && r.loot.item) chest.show(r); // [v152] the chest held an item: its card (for you / your crew / already yours)
        else if (receiptItems(r).length) toast(`TREASURE!<br>${receiptItems(r).map(x => { const i = itemInfo(x.item); return i ? `${itemIconHtml(i, '❔', x.item)} ${escHtml(i.name)}${x.qty > 1 ? ' ×' + x.qty : ''}` : escHtml(x.item); }).join(' · ')}<br><small>in your INVENTORY · sell at the TREASURE TRADER${r.holder ? ' · x2 HOLDER' : ''}</small>`, 3600); // [inventory] items, no chest gold
        else toast(`TREASURE! +${formatGoldAmount((r.gold | 0))} Booty<br><small>${(TIER[r.tier] || TIER.common)[0]}${r.holder ? ' · x2 HOLDER' : ''}</small>`, 3200);
        if (r.recovered!==true && r.tier === "legendary") queuePrize(r.items,r.tier,r.loot?.item?3400:0);
        inventory()?.refresh?.();
      } else if(r?.ok===true){ toast('TREASURE RECEIPT NOT READY<br><small>checking your inventory and map</small>',2600); inventory()?.refresh?.(); refresh(); }
      else { toast(WHY[r?.error] || 'THE DIG FAILED<br><small>check your connection and try again</small>', 2600); if (r?.error === 'already dug' || r?.error === 'not your map') refresh(); }
    } finally { busy = false; }
    return true; }
  paintBadge(inventory());
  const openMap = (id) => { pick(id); open(); }; // [inventory] OPEN MAP on a grid slot
  return { render: () => renderUi(), describeTreasure, openMap, btn, spotIds: () => [...spots.keys()], spotAt: (id) => { const q = spots.get(id); return q ? { x: q.x, z: q.z, r: q.r } : null; }, tick, refresh, soon, dig, label, target, get maps() { return maps; }, get sel() { return sel; }, get pending() { return pending; }, get isOpen() { return tmap.isOpen; }, get revealing() { return tmap.revealing; }, open, close, map: tmap , chest };
}
