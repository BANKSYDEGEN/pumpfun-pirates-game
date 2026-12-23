// PUMPFUN PIRATES · KING OF THE HILL now ranks accounts by lifetime XP.
import { IS_PROD_HOST, devHook } from './env.js'; // [security] ?pvproom only off the live domains; console hooks only on dev servers
import { readPlayerProgress } from './pvpSave.js';
import { captainBoard, CAPTAIN_BOARD_OFFLINE, CAPTAIN_BOARD_EMPTY, CAPTAIN_BOARD_SORT } from './captainBoard.js';
import { PVP_ENABLED, SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { netGate } from './netGate.js'; // [cache-queue]
import { readPublicHarborDirectory } from './harborDirectory.js';
import { HOME_LIVE_MS } from './pollScale.js'; // [scale] Fix 2: title head-count every 60 s
import { TITLE_FIRST_MS, TITLE_BURST_MS, burstMs } from './joinBurst.js'; // [scale-burst] desync 5k first peeks

const boards = new Set(), tokens = new WeakMap();
const visible = w => w.offsetParent !== null;
// Keep exported names used by the PvP menu and combat refresh hooks; no kill logic lives here.
export function mountKillsBoard(wrap) { if (wrap) boards.add(wrap); }
setInterval(() => { if (document.visibilityState === 'visible') refreshKillsBoards(); }, 60000);
for (const event of ['pfp-renamed', 'pfp-xp-identity', 'pfp-xp-refresh']) {
  addEventListener(event, refreshKillsBoards);
}
export function refreshKillsBoards() { for (const w of boards) if (visible(w)) void renderKills(w); }
export async function renderKills(wrap) {
  const ol = wrap.querySelector('.pk-board'), mode = wrap.querySelector('.pk-mode'), token = {};
  if (!ol) return;
  tokens.set(wrap, token);
  const empty = (message) => {
    const li = document.createElement('li'); li.className = 'empty'; li.textContent = message;
    ol.replaceChildren(li);
  };
  // Public rows are safe to retain on background refresh, but never substitute kill ranks for XP.
  if (!ol.children.length) empty('Loading lifetime XP…');
  const rows = captainBoard(await readPlayerProgress({ board: true }).catch(() => null));
  if (tokens.get(wrap) !== token) return;
  if (mode) mode.textContent = rows === null ? 'Unavailable' : CAPTAIN_BOARD_SORT;
  const top = ol.scrollTop;
  if (!rows?.length) empty(rows === null ? CAPTAIN_BOARD_OFFLINE : CAPTAIN_BOARD_EMPTY);
  else ol.replaceChildren(...rows.map(r => {
    const li = document.createElement('li'); li.className = 'pk-captain';
    const rank = document.createElement('i'); rank.textContent = r.rank + '.';
    const identity = document.createElement('span'); identity.className = 'pk-identity';
    const name = document.createElement('span'); name.textContent = r.name; name.className = 'pk-name';
    const level = document.createElement('small'); level.textContent = r.level;
    identity.append(name, level);
    const stats = document.createElement('span'); stats.className = 'pk-stats';
    const xp = document.createElement('b'); xp.textContent = r.xp;
    const combat = document.createElement('small'); combat.textContent = r.kills + ' · ' + r.kd;
    if (r.deaths !== null) combat.title = r.deaths + ' deaths';
    stats.append(xp, combat); li.append(rank, identity, stats); return li;
  }));
  ol.scrollTop = top;
}

// Home screen: independent Storm Hunt and lifetime XP standings.
let homeApply = null, homeRenderStorm = null;
export function initHomeBoard(renderStorm) {
  if (typeof renderStorm === 'function') homeRenderStorm = renderStorm;
  if (homeApply) return homeApply(); // already wired: refresh only the selected board
  const home = document.getElementById('home-board'); if (!home) return;
  const sw = home.querySelector('.lb-modes'), waves = home.querySelector('.lb-waves'), br = home.querySelector('.lb-br');
  if (!PVP_ENABLED) {
    sw?.remove(); br?.remove(); waves?.classList.remove('hidden');
    waves?.removeAttribute('role'); waves?.removeAttribute('aria-labelledby');
    homeApply = () => homeRenderStorm?.(); return homeApply();
  }
  mountKillsBoard(br);
  let mode = 'br'; // always open King of the Hill; tab choices last only for this page
  const tabs = [...sw.querySelectorAll('button')];
  const rove = (target) => tabs.forEach(b => { b.tabIndex = b === target ? 0 : -1; });
  const selected = () => tabs.find(b => b.dataset.mode === mode);
  const apply = () => {
    tabs.forEach(b => { const on = b.dataset.mode === mode; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    rove(selected());
    waves.classList.toggle('hidden', mode !== 'waves'); br.classList.toggle('hidden', mode !== 'br');
    if (mode === 'br') return renderKills(br);
    return homeRenderStorm?.();
  };
  tabs.forEach(b => b.onclick = () => { mode = b.dataset.mode; apply(); });
  // Manual activation: arrow keys move focus; Enter/Space use native button click.
  sw.addEventListener('keydown', e => {
    const i = tabs.indexOf(e.target);
    if (i < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    e.preventDefault(); e.stopPropagation(); rove(tabs[next]); tabs[next].focus({ preventScroll: true });
  });
  sw.addEventListener('focusout', e => { if (!sw.contains(e.relatedTarget)) rove(selected()); });
  homeApply = apply; return apply();
}
devHook('PFP_PVP_BOARD', { renderKills, refreshKillsBoards, initHomeBoard });

// [v76] home: live '⚔ n/4 in arena · ⚓ q in queue' under SPECTATE BATTLE ROYALE (read-only lobby poll, holds no seat).
// Every HOME_LIVE_MS (60 s) while the home screen is visible; any error hides the line. A tab-show still refreshes at once.
{
  const solo = 'pfp-pvp-' + ((IS_PROD_HOST ? null : new URLSearchParams(location.search).get('pvproom')) || 'v1').replace(/[^a-z0-9]/gi, '').slice(0, 16);
  const selectedMode=()=>{try{const m=localStorage.getItem('pfp_spec_mode');return m==='harbor'||m==='squads'?m:'solo';}catch{return 'solo';}};
  const prefixNow = () => { let m=selectedMode(); return m === 'squads' ? 'pfp-pvp-' + solo.slice(8, 22) + 'sq' : solo; }; // [v98] follows the SOLO / SQUADS spectate switch
  const seat = 'home-' + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 8);
  let busy = false, repeatSelection=false;
  const tick = async () => {
    const el = document.getElementById('home-live'), title = document.getElementById('title');
    if (!el || !PVP_ENABLED || !SUPABASE_URL || busy || document.hidden || !title || title.classList.contains('hidden')) return;
    if (netGate.wait('home') > 0) return; // [cache-queue] busy servers: the title head-count backs off (6 s -> 60 s) instead of every 10 s
    busy = true;const mode=selectedMode(),stillSelected=()=>mode===selectedMode()&&!document.hidden&&!title.classList.contains('hidden');
    try {
      if (mode==='harbor') { // [v99] HARBOR: pirates sailing the shared harbor copies (read-only peek, holds no seat)
        const hp = 'pfp-harbor' + ((IS_PROD_HOST ? null : new URLSearchParams(location.search).get('pvproom')) ? '-' + solo.slice(8) : '');
        let j;
        if(hp==='pfp-harbor')j=await readPublicHarborDirectory();
        else { // existing explicitly selected development namespaces only
          const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/pvp_harbor`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
            body: JSON.stringify({ p_seat: seat, p_prefix: hp, p_op: 'peek' }) });
          j = r.ok ? await r.json() : null; if (!j || j.state === 'error') throw Object.assign(new Error('harbor'), { status: r.ok ? 200 : r.status });
        }
        if(!stillSelected())return;
        const shared = (j.copies || []).filter(c => c[1] >= 2).length;
        el.textContent = `⚓ ${j.pirates | 0} in the harbor${shared ? ` · ${shared} shared ${shared === 1 ? 'copy' : 'copies'}` : ''}`; el.classList.remove('hidden'); netGate.ok('home'); return;
      }
      const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/pvp_lobby`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
        body: JSON.stringify({ p_seat: seat, p_prefix: prefixNow(), p_op: 'poll' }) });
      const j = r.ok ? await r.json() : null;
      if (!j || j.state === 'error' || j.players == null) throw Object.assign(new Error('lobby'), { status: r.ok ? 200 : r.status });
      if(!stillSelected())return;
      el.textContent = `⚔ ${j.players | 0}/${j.cap || 4} in arena · ⚓ ${j.queue | 0} in queue${j.spectators ? ` · 👁 ${j.spectators}` : ''}`; el.classList.remove('hidden'); netGate.ok('home');
    } catch (e) { if(stillSelected()){el.classList.add('hidden'); netGate.fail('home', { quiet: true, status: e?.status || 0 });} }
    finally { busy = false;if(repeatSelection){repeatSelection=false;void tick();} }
  };
  window.PFP_HOME_LIVE = () => {if(busy){repeatSelection=true;return;}return tick();}; // explicit mode switch, never an extra background poll
  // [scale-burst] first peek at 1.5 s + 0..8 s jitter; each later tick is HOME_LIVE_MS after the previous one, so a
  // synchronized page-load does not realign every 60 s the way a shared interval starting at page load did.
  const schedule = (first) => setTimeout(async () => { await tick(); schedule(false); }, first ? TITLE_FIRST_MS + burstMs(TITLE_BURST_MS) : HOME_LIVE_MS);
  schedule(true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); }); // still refreshes the moment the tab is shown
}
