import { formatGoldAmount } from './goldFormat.js';
// Lazy owner-only fleet intelligence. No telemetry subscription or polling while closed.
// Every data call is owner-gated by pvp/admin.ts; SQL RPCs are service-role only.
import { escHtml as esc } from './safe.js';
import { itemInfo } from './inventory/catalog.js';

export const LIVE_POLL_MS = 5000, STATS_POLL_MS = 60000;
export const fmt = n => n == null ? '—' : Number(n).toLocaleString('en-US');
export function areaOf(p) {
  if (p.mode === 'hull') return 'Hull';
  if (p.mode === 'cottage') return 'House';
  if (p.w === 'arena' || /arena/i.test(p.room || '')) return 'Arena';
  if (p.mode === 'foot' || p.foot) return 'Island';
  if (p.mode === 'sea' || p.mode === 'canoe') return 'Sea';
  return /harbor/i.test(p.room || '') ? 'Harbor' : 'Unknown';
}
export function sessionLabel(p, now = Date.now()) {
  const at = Date.parse(p.session_started_at);
  if (!Number.isFinite(at) || at > now) return '—';
  const m = Math.floor((now - at) / 60000);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
}
const roomOf = p => String(p.room || '');
export function filterPlayers(players, query, area, room = '') {
  const terms = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  return players.filter(p => (!area || areaOf(p) === area) && (!room || roomOf(p) === room)
    && terms.every(q => `${p.name || 'Pirate'} ${roomOf(p)} ${areaOf(p)}`.toLowerCase().includes(q)));
}
// Mirrors the native island chart's known outdoor Harbor coordinate frame.
export const chartable = p => /^Harbor/.test(roomOf(p)) && !['hull','cottage'].includes(p.mode)
  && Number.isFinite(p.x) && Number.isFinite(p.z);
const sessionKey = p => typeof p.net === 'string' && p.net ? p.net : null;
const CSS = `
#pfp-admin-portal{position:fixed;inset:0;z-index:240;background:radial-gradient(ellipse at 25% 0,#173b42,#0a1218 65%);color:#ecdfbe;font:14px system-ui,sans-serif;display:none;overflow:auto;overscroll-behavior:contain;color-scheme:dark;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
#pfp-admin-portal.on{display:block}#pfp-admin-portal *{box-sizing:border-box}#pfp-admin-portal .ap-wrap{max-width:1600px;margin:auto;padding:20px}
#pfp-admin-portal header{display:flex;align-items:center;gap:12px;flex-wrap:wrap;border-bottom:1px solid #c29b4c66;padding-bottom:16px;margin-bottom:16px}#pfp-admin-portal h1{font-size:clamp(20px,3vw,32px);letter-spacing:.09em;margin:0;color:#ffe1a0}#pfp-admin-portal .ap-brand{flex:1}#pfp-admin-portal .ap-eyebrow{font-size:10px;letter-spacing:.23em;color:#d0ac62;margin-bottom:5px}#pfp-admin-portal button,#pfp-admin-portal input,#pfp-admin-portal select{font:inherit;min-height:42px;padding:9px 12px;border:1px solid #b68e4e77;background:#14232b;color:#f8e8c5;border-radius:8px}#pfp-admin-portal button{cursor:pointer}#pfp-admin-portal :focus-visible{outline:2px solid #65eac6;outline-offset:3px}
#pfp-admin-portal .ap-status{padding:10px 14px;border:1px solid #d9a93c44;border-radius:8px;background:#d9a93c0d;color:#d4c198;margin:12px 0}#pfp-admin-portal .ap-grid{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(320px,1fr);gap:16px}#pfp-admin-portal section{min-width:0;border:1px solid #b9965044;border-radius:12px;background:#0c1c25dd;overflow:hidden}#pfp-admin-portal h2{font-size:13px;letter-spacing:.12em;color:#f7d58d;margin:0;padding:16px;border-bottom:1px solid #ffffff12}#pfp-admin-portal .ap-chart{width:100%;height:420px;display:block;background:#123541}#pfp-admin-portal .ap-note{font-size:12px;color:#a7b9b8;line-height:1.6;margin:0;padding:12px 16px}#pfp-admin-portal .ap-tools{padding:10px;display:flex;gap:6px}#pfp-admin-portal input{width:100%;min-width:0}#pfp-admin-portal select{max-width:120px}#pfp-admin-portal .ap-roster{max-height:420px;overflow:auto;padding:0 12px 12px}#pfp-admin-portal .ap-player{display:grid;grid-template-columns:1fr auto;gap:5px;padding:12px 2px;border-bottom:1px solid #ffffff12}#pfp-admin-portal .ap-player b{color:#9df2d6}#pfp-admin-portal .ap-player small{display:block;color:#a7b9b8;line-height:1.7}#pfp-admin-portal .ap-gold{text-align:right;color:#f7d58d}
#pfp-admin-portal .ap-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:16px 0}#pfp-admin-portal .ap-card{background:#142630;border:1px solid #b9965044;border-radius:10px;padding:16px}#pfp-admin-portal .ap-card b{display:block;font-size:27px;color:#ffe2a1;margin:5px 0}#pfp-admin-portal .ap-card span{font-size:11px;letter-spacing:.06em;color:#b8cdca}#pfp-admin-portal .ap-card small{font-size:11px;color:#a4b4b0}#pfp-admin-portal .ap-tops{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px}#pfp-admin-portal .ap-top{display:flex;justify-content:space-between;gap:16px;padding:10px 16px;border-bottom:1px solid #ffffff0d}#pfp-admin-portal .ap-top b{color:#f7d58d;white-space:nowrap}#pfp-admin-portal .ap-unsupported{padding:16px;border:1px dashed #b9965055;border-radius:10px;color:#a7b9b8;line-height:1.7;font-size:12px}

#pfp-admin-portal .ap-head-shell{position:sticky;top:0;z-index:2;margin:-20px -20px 20px;padding:12px 20px 8px;background:#101f27;border-bottom:1px solid #586131}
#pfp-admin-portal .ap-head-shell header{margin:0;padding:0;border:0}
#pfp-admin-portal .ap-head-shell h1{font-size:clamp(20px,3vw,28px);letter-spacing:.035em}
#pfp-admin-portal .ap-nav{display:flex;gap:8px;flex-wrap:wrap;margin-top:4px}
#pfp-admin-portal .ap-nav a{color:#c9e6de;font-weight:650;display:inline-flex;align-items:center;min-height:44px;padding:6px 10px;text-decoration:underline;text-underline-offset:4px}
#pfp-admin-portal .ap-nav a:hover{background:#1b353c}
#pfp-admin-portal [data-close]{color:#ffe4a6;border-color:#c29b4c}
#pfp-admin-portal [data-refresh][aria-disabled="true"]{color:#a6c0bd;cursor:default}
#pfp-admin-portal .ap-section-heading{display:flex;align-items:baseline;gap:8px;justify-content:space-between;flex-wrap:wrap;margin:24px 0 6px}
#pfp-admin-portal .ap-section-heading h2{padding:0;border:0;font-size:20px;letter-spacing:.02em}
#pfp-admin-portal .ap-section-heading small{color:#a7b9b8}
#pfp-admin-portal .ap-status{margin-top:8px}
#pfp-admin-portal .ap-status[data-tone="ready"]{background:#102c2b;border-color:#537f71;color:#d0f4e6}
#pfp-admin-portal .ap-status[data-tone="warn"]{background:#36281c;border-color:#9a7849;color:#ffe4b2}
#pfp-admin-portal .ap-tools label{display:grid;gap:5px;color:#cadbd9;font-size:12px}
#pfp-admin-portal .ap-tools label:first-child{flex:1;min-width:0}
#pfp-admin-portal .ap-tools select{max-width:none}
#pfp-admin-portal .ap-status,#pfp-admin-portal .ap-player,#pfp-admin-portal .ap-top{overflow-wrap:anywhere}
#pfp-admin-portal .ap-note{max-width:75ch}
#pfp-admin-portal .ap-roster{scrollbar-width:thin;scrollbar-color:#718a83 #142630}
#pfp-admin-portal .ap-player{grid-template-columns:minmax(0,1fr) minmax(0,42%)}
#pfp-admin-portal .ap-head-shell button,#pfp-admin-portal .ap-tools input,#pfp-admin-portal .ap-tools select{min-height:44px}
@media(max-width:800px){#pfp-admin-portal .ap-roster-panel{order:-1}#pfp-admin-portal .ap-head-shell{margin:-12px -12px 14px;padding:8px 12px 4px}}
@media(max-width:480px){#pfp-admin-portal .ap-head-shell .ap-brand{flex:1 0 100%}#pfp-admin-portal .ap-head-shell header{row-gap:4px}}
@media(max-height:440px) and (orientation:landscape){#pfp-admin-portal .ap-head-shell{position:relative}}
#pfp-admin-portal .ap-overview{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:10px 0 14px}
#pfp-admin-portal .ap-overview div{padding:9px 12px;border:1px solid #b9965044;border-radius:8px;background:#10242c;display:grid;gap:3px;color:#b8cdca;font-size:11px}
#pfp-admin-portal .ap-overview b{color:#f7d58d;font:650 20px/1.1 system-ui,sans-serif}
#pfp-admin-portal .ap-tools{display:grid;grid-template-columns:minmax(120px,1.25fr) minmax(80px,.75fr) minmax(105px,1fr);align-items:end}
#pfp-admin-portal .ap-find,#pfp-admin-portal .ap-chart-toolbar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 12px;color:#c8ddd6}
#pfp-admin-portal .ap-chart-toolbar{border-bottom:1px solid #ffffff12;min-height:52px}
#pfp-admin-portal .ap-chart-toolbar p{margin:0;overflow-wrap:anywhere}
#pfp-admin-portal button[aria-disabled=true],#pfp-admin-portal button:disabled{opacity:.56;cursor:default}
#pfp-admin-portal [data-map-row]{margin-top:5px;min-height:44px;padding:4px 8px}
#pfp-admin-portal .ap-player[data-selected=true]{background:#153739;border-radius:6px;padding-inline:8px}
#pfp-admin-portal .ap-player:not([data-selected=true]){padding-inline:8px}
#pfp-admin-portal .ap-player small+small{margin-top:4px}
#pfp-admin-portal .ap-find button,#pfp-admin-portal .ap-chart-toolbar button{min-height:44px;white-space:nowrap}
#pfp-admin-portal .ap-find [data-results]{font-size:12px}
@media(max-width:450px){#pfp-admin-portal .ap-overview{grid-template-columns:repeat(2,minmax(0,1fr))}#pfp-admin-portal .ap-tools{grid-template-columns:repeat(2,minmax(0,1fr))}#pfp-admin-portal .ap-tools label:first-child{grid-column:1/-1}#pfp-admin-portal .ap-find,#pfp-admin-portal .ap-chart-toolbar{padding-inline:9px}}
#pfp-admin-portal .ap-dir-panel{margin:16px 0}
#pfp-admin-portal .ap-dir-controls{display:grid;grid-template-columns:minmax(160px,1.5fr) minmax(130px,.9fr) minmax(130px,.9fr) auto auto;gap:8px;padding:12px 16px;align-items:end;border-bottom:1px solid #ffffff12}
#pfp-admin-portal .ap-dir-controls label{display:grid;gap:4px;font-size:11px;color:#b8cdca;min-width:0}
#pfp-admin-portal .ap-dir-controls input,#pfp-admin-portal .ap-dir-controls select,#pfp-admin-portal .ap-dir-controls button{min-height:44px;max-width:none}
#pfp-admin-portal .ap-dir-meta{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 16px;font-size:12px;color:#b8cdca;border-bottom:1px solid #ffffff12}
#pfp-admin-portal .ap-dir-table-wrap{width:100%;overflow-x:auto}
#pfp-admin-portal .ap-dir-table{width:100%;border-collapse:collapse;font-size:13px}
#pfp-admin-portal .ap-dir-table th{text-align:left;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#d0ac62;padding:10px 12px;border-bottom:1px solid #b9965044;white-space:nowrap}
#pfp-admin-portal .ap-dir-table td{padding:10px 12px;border-bottom:1px solid #ffffff10;vertical-align:top;overflow-wrap:anywhere}
#pfp-admin-portal .ap-dir-table td b{color:#ffe2a1;font-weight:600}
#pfp-admin-portal .ap-dir-table td small{display:block;font-size:11px;color:#9ab0ad;margin-top:2px}
#pfp-admin-portal .ap-dir-live{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:999px;background:#194d42;color:#8cf5d4;font-size:10px;letter-spacing:.08em;vertical-align:middle}
#pfp-admin-portal .ap-dir-cards{display:none;padding:12px;gap:10px}
#pfp-admin-portal .ap-dir-card{background:#122530;border:1px solid #b9965044;border-radius:10px;padding:12px;min-width:0;overflow-wrap:anywhere}
#pfp-admin-portal .ap-dir-card-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:8px;margin-bottom:8px;border-bottom:1px solid #ffffff12}
#pfp-admin-portal .ap-dir-card-head b{color:#ffe2a1;font-size:15px;overflow-wrap:anywhere}
#pfp-admin-portal .ap-dir-dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 10px;margin:0}
#pfp-admin-portal .ap-dir-dl>div{min-width:0}
#pfp-admin-portal .ap-dir-dl-wide{grid-column:1/-1}
#pfp-admin-portal .ap-dir-dl dt{font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#9eb5b2;margin-bottom:2px}
#pfp-admin-portal .ap-dir-dl dd{margin:0;font-size:12px;color:#ecdfbe;overflow-wrap:anywhere}
#pfp-admin-portal .ap-dir-empty{padding:20px 16px;display:flex;flex-direction:column;align-items:flex-start;gap:10px}
#pfp-admin-portal .ap-dir-empty .ap-note{padding:0}
#pfp-admin-portal .ap-dir-pager{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 16px;border-top:1px solid #ffffff12}
#pfp-admin-portal .ap-dir-pager-btns{display:flex;gap:8px}
@media(max-width:800px){
  #pfp-admin-portal .ap-dir-controls{grid-template-columns:repeat(2,minmax(0,1fr));padding:10px 12px}
  #pfp-admin-portal .ap-dir-controls label:first-child{grid-column:1/-1}
  #pfp-admin-portal .ap-dir-table-wrap{display:none}
  #pfp-admin-portal .ap-dir-cards{display:grid}
  #pfp-admin-portal .ap-dir-meta,#pfp-admin-portal .ap-dir-pager{padding:10px 12px}
}
@media(max-width:800px){#pfp-admin-portal .ap-wrap{padding:12px}#pfp-admin-portal .ap-grid{grid-template-columns:1fr}#pfp-admin-portal .ap-chart{height:320px}#pfp-admin-portal .ap-roster{max-height:320px}#pfp-admin-portal .ap-cards{grid-template-columns:repeat(2,minmax(0,1fr))}#pfp-admin-portal .ap-tops{grid-template-columns:1fr}#pfp-admin-portal header{gap:8px}#pfp-admin-portal header button{padding:8px}#pfp-admin-portal .ap-card{padding:12px}#pfp-admin-portal .ap-card b{font-size:23px}}
`;
const card = (label, value, note) => `<div class="ap-card"><span>${esc(label)}</span><b>${fmt(value)}</b><small>${esc(note)}</small></div>`;
export function statsMarkup(s) {
  return [
    ['LAST SEEN TODAY', s?.seen_today, 'Latest server timestamp · Indianapolis'],
    ['LAST SEEN · 7 DAYS', s?.seen_7d, 'Unique linked save identities'],
    ['LAST SEEN · 30 DAYS', s?.seen_30d, 'Activity proxy, not a login history'],
    ['NEW SAVES TODAY', s?.new_today, `${fmt(s?.new_7d)} in 7d · ${fmt(s?.new_30d)} in 30d`],
    ['SAVED BOOTY', s?.saved_gold, `Linked saves deduped · ${fmt(s?.pending_gold)} pending`],
    ['PVP KILLS · 30 DAYS', s?.kills_30d, `${fmt(s?.kills_total)} recorded all-time`],
    ['SHOP PURCHASES · 30 DAYS', s?.purchases_30d, `${s?.shop_gold_30d == null ? '—' : formatGoldAmount(s.shop_gold_30d)} Booty spent · excludes casino`],
    ['CASINO STAKES · 30 DAYS', s?.casino_staked_30d, `${fmt(s?.casino_bets_30d)} recorded bets · not net profit`],
  ].map(v => card(...v)).join('');
}

export const DIRECTORY_SORTS = [
  ['last_activity', 'Last activity'],
  ['booty', 'Saved Booty'],
  ['kills', 'PvP kills'],
  ['xp', 'Account XP'],
  ['first_saved', 'First saved'],
  ['name', 'Name A–Z'],
];
export const DIRECTORY_FILTERS = [
  ['all', 'All retained'],
  ['online', 'Online now'],
  ['has_pvp', 'Has PvP'],
  ['has_xp', 'Has XP'],
];
export function formatElapsed(session) {
  if (!session || session.elapsedSeconds == null) return '—';
  const s = Number(session.elapsedSeconds);
  if (!Number.isFinite(s) || s < 0) return '—';
  const m = Math.floor(s / 60);
  const label = m < 1 ? '<1m' : m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
  return session.reported ? `${label} (reported)` : label;
}
export function formatTimestamp(iso) {
  if (typeof iso !== 'string' || !iso) return '—';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '—';
  return new Date(t).toLocaleString('en-US', {
    timeZone: 'America/Indiana/Indianapolis',
    month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  });
}
export function formatDirectoryStats(stats) {
  if (!stats || (stats.kills == null && stats.deaths == null)) return '—';
  const k = fmt(stats.kills ?? 0), d = fmt(stats.deaths ?? 0);
  const kd = stats.kd == null ? '—' : Number(stats.kd).toLocaleString('en-US', { maximumFractionDigits: 2 });
  return `${k} / ${d} (${kd})`;
}
export function formatDirectoryXp(progress) {
  if (!progress || progress.lifetimeXp == null || progress.level == null) return '—';
  return `Lv ${fmt(progress.level)} · ${fmt(progress.lifetimeXp)} XP`;
}
export function formatDirectoryBooty(row) {
  if (!row || row.savedBooty == null) return '—';
  const main = `${formatGoldAmount(row.savedBooty)} Booty`;
  if (row.pendingBooty != null && Number(row.pendingBooty) !== 0) {
    const sign = Number(row.pendingBooty) > 0 ? '+' : '';
    return `${main} (${sign}${formatGoldAmount(row.pendingBooty)} pending)`;
  }
  return main;
}
export function directoryCoverageText(coverage) {
  const xp = coverage?.xp ? 'enabled' : 'unavailable';
  const playtime = coverage?.lifetimePlaytime ? 'enabled' : 'unavailable';
  const geo = coverage?.geography ? 'enabled' : 'unavailable';
  return `Coverage · Account XP: ${xp} · Lifetime playtime: ${playtime} · Country / region: ${geo}`;
}
export function directoryTableMarkup(rows) {
  if (!Array.isArray(rows) || !rows.length) return '';
  return `<div class="ap-dir-table-wrap"><table class="ap-dir-table"><thead><tr>
    <th>Player</th><th>First save</th><th>Last activity</th><th>Country / region</th><th>Session / lifetime</th><th>Confirmed PvP</th><th>Account XP</th><th>Saved Booty</th>
  </tr></thead><tbody>${rows.map(r => `<tr>
    <td><b>${esc(r.displayName || 'PIRATE')}</b>${r.currentSession ? '<span class="ap-dir-live">LIVE</span>' : ''}</td>
    <td>${esc(formatTimestamp(r.firstSavedAt))}</td>
    <td>${esc(formatTimestamp(r.lastRecordedActivityAt))}</td>
    <td>${esc(r.countryOrRegion || '—')}</td>
    <td>${esc(formatElapsed(r.currentSession))}<small>Lifetime: —</small></td>
    <td>${esc(formatDirectoryStats(r.confirmedStats))}</td>
    <td>${esc(formatDirectoryXp(r.accountProgress))}</td>
    <td><b>${esc(formatDirectoryBooty(r))}</b><small>${r.balanceAsOf ? `As of ${esc(formatTimestamp(r.balanceAsOf))}` : '—'}</small></td>
  </tr>`).join('')}</tbody></table></div>`;
}
export function directoryCardsMarkup(rows) {
  if (!Array.isArray(rows) || !rows.length) return '';
  return `<div class="ap-dir-cards">${rows.map(r => `<article class="ap-dir-card">
    <div class="ap-dir-card-head"><b>${esc(r.displayName || 'PIRATE')}</b>${r.currentSession ? '<span class="ap-dir-live">LIVE</span>' : ''}</div>
    <dl class="ap-dir-dl">
      <div><dt>First save</dt><dd>${esc(formatTimestamp(r.firstSavedAt))}</dd></div>
      <div><dt>Last activity</dt><dd>${esc(formatTimestamp(r.lastRecordedActivityAt))}</dd></div>
      <div><dt>Country / region</dt><dd>${esc(r.countryOrRegion || '—')}</dd></div>
      <div><dt>Session / lifetime</dt><dd>${esc(formatElapsed(r.currentSession))} · Lifetime: —</dd></div>
      <div><dt>Confirmed PvP</dt><dd>${esc(formatDirectoryStats(r.confirmedStats))}</dd></div>
      <div><dt>Account XP</dt><dd>${esc(formatDirectoryXp(r.accountProgress))}</dd></div>
      <div class="ap-dir-dl-wide"><dt>Saved Booty</dt><dd>${esc(formatDirectoryBooty(r))}${r.balanceAsOf ? ` · As of ${esc(formatTimestamp(r.balanceAsOf))}` : ''}</dd></div>
    </dl>
  </article>`).join('')}</div>`;
}
export function directoryBodyMarkup(state) {
  if (!state || state.kind === 'idle') {
    return '<div class="ap-dir-empty"><p class="ap-note">Historical directory loads only on demand — never during live fleet polling.</p><button type="button" data-dir-load>Load player directory</button></div>';
  }
  if (state.kind === 'loading') {
    return '<div class="ap-dir-empty"><p class="ap-note" role="status">Loading retained player directory…</p></div>';
  }
  if (state.kind === 'pending') {
    return '<div class="ap-dir-empty"><p class="ap-note" role="status">Server update pending — the historical player directory RPC is not deployed yet.</p><button type="button" data-dir-retry>↻ Retry</button></div>';
  }
  if (state.kind === 'error') {
    return `<div class="ap-dir-empty"><p class="ap-note" role="status">${esc(state.message || 'Unable to load player directory.')}</p><button type="button" data-dir-retry>↻ Retry</button></div>`;
  }
  if (!state.rows?.length) {
    return '<div class="ap-dir-empty"><p class="ap-note" role="status">No matching retained player profiles.</p></div>';
  }
  return directoryTableMarkup(state.rows) + directoryCardsMarkup(state.rows);
}

let active = null;
export async function openAdminPortal({ call, chart, self = () => null, onClose = null, current, onDenied = null }) {
  // The invoking console captures a live identity+proof closure BEFORE lazy
  // import. An old modal may never survive or reopen after account changes.
  if (typeof current !== 'function' || current() !== true) return;
  const focusExisting = () => {
    if (!active) return false;
    if (!active.current()) { active.close(); return false; }
    active.focus(); return true;
  };
  if (focusExisting()) return;
  let invalidated=false, closeThis=null;
  const invalidate=()=>{invalidated=true;closeThis?.();};
  const valid=()=>!invalidated&&current()===true;
  const removeGuards=()=>{
    globalThis.removeEventListener?.('pfp-xp-identity',invalidate);
    globalThis.removeEventListener?.('pfp-admin-proof-lost',invalidate);
  };
  globalThis.addEventListener?.('pfp-xp-identity',invalidate);
  globalThis.addEventListener?.('pfp-admin-proof-lost',invalidate);
  // Recheck owner on EVERY actual open. No URL bypass, stale or mock proof.
  const auth = await call('admin_status').catch(() => null);
  if (!valid() || auth?.ok!==true || auth.owner!==true || auth.mock===true) {
    removeGuards();
    if(valid()&&(auth?.status===401||auth?.status===403||auth?.owner===false||auth?.mock===true))onDenied?.(auth);
    return;
  }
  if (focusExisting()) { removeGuards(); return; }
  const previousFocus = document.activeElement;
  // Release any held steering / movement keys before the modal takes focus.
  globalThis.dispatchEvent?.(new Event('blur'));
  const root = document.createElement('div'); root.id = 'pfp-admin-portal'; root.className = 'on'; root.tabIndex = -1;
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'ap-title');
  const style = document.createElement('style'); style.textContent = CSS; root.append(style);
  const wrap = document.createElement('div'); wrap.className = 'ap-wrap';
  wrap.innerHTML = `<div class="ap-head-shell"><header><div class="ap-brand"><div class="ap-eyebrow">PUMPFUN PIRATES · OWNER ONLY</div><h1 id="ap-title">Fleet Intelligence</h1></div><button type="button" data-refresh>↻ Refresh</button><button type="button" data-close aria-label="Close admin portal">✕ Close</button></header>
    <nav class="ap-nav" aria-label="Portal sections"><a href="#ap-live">Live fleet</a><a href="#ap-directory" data-dir-nav>Player directory</a><a href="#ap-analytics">Analytics</a><a href="#ap-notes">Data notes</a></nav></div>
    <div id="ap-live" class="ap-section-heading" tabindex="-1"><h2>Live fleet</h2><small>Updates every 5 seconds</small></div>
    <div class="ap-status"><span data-status role="status">Connecting to the fleet…</span><span data-live-age aria-hidden="true"></span></div>
    <div class="ap-overview" aria-label="Latest fleet snapshot"><div>Unique pirates<b data-summary="pirates">—</b></div><div>Live sessions<b data-summary="sessions">—</b></div><div>Harbor copies<b data-summary="harbors">—</b></div><div>Mappable sessions<b data-summary="mapped">—</b></div></div>
    <div class="ap-grid"><section id="ap-chart-panel" tabindex="-1"><h2>Island & sea chart</h2><div class="ap-chart-toolbar"><p data-chart-state>Waiting for live positions.</p><button type="button" data-chart-clear hidden>Show filtered</button></div><canvas class="ap-chart" role="img" aria-label="Live player positions on the island and sea map"></canvas><p class="ap-note">Mint dots match roster numbers. All Harbor copies share this chart. Arena and indoor positions are listed, not plotted. Positions may lag by up to 15 seconds. Offline sessions expire after 45 seconds.</p></section>
    <section class="ap-roster-panel"><h2 data-count>Live pirates</h2><div class="ap-tools"><label>Search players<input data-search type="search" placeholder="Pirate or room" autocomplete="off"></label><label>Area<select data-area><option value="">All areas</option>${['Island','Harbor','Sea','Arena','Hull','House'].map(a=>`<option>${a}</option>`).join('')}</select></label><label>Harbor copy<select data-room><option value="">All rooms</option></select></label></div>
    <div class="ap-find"><span data-results aria-live="polite"></span><button type="button" data-clear-filters disabled>Clear filters</button></div>
    <div class="ap-roster" role="region" aria-label="Live pirate roster" tabindex="0"></div><p class="ap-note">Use Show on chart to isolate a session. Indoor or Arena sessions have no outdoor marker. Devices, session times and positions are reported by the client. Booty is server-saved; level is not tracked.</p></section></div>
    <div id="ap-directory" class="ap-section-heading" tabindex="-1"><h2>Player directory</h2><small>Retained profiles · loads on demand</small></div>
    <section class="ap-dir-panel" aria-label="Historical player directory">
      <form class="ap-dir-controls" data-dir-form>
        <label>Search display name<input data-dir-query type="search" placeholder="Display name only" maxlength="40" autocomplete="off"></label>
        <label>Sort by<select data-dir-sort>${DIRECTORY_SORTS.map(([v,l])=>`<option value="${v}">${esc(l)}</option>`).join('')}</select></label>
        <label>Filter<select data-dir-filter>${DIRECTORY_FILTERS.map(([v,l])=>`<option value="${v}">${esc(l)}</option>`).join('')}</select></label>
        <button type="submit" data-dir-submit>Search</button>
        <button type="button" data-dir-clear disabled>Reset</button>
      </form>
      <div class="ap-dir-meta"><span data-dir-coverage>Coverage · Account XP: unavailable · Lifetime playtime: unavailable · Country / region: unavailable</span><span data-dir-snapshot>Not loaded</span></div>
      <div data-dir-body>${directoryBodyMarkup({ kind: 'idle' })}</div>
      <div class="ap-dir-pager"><span data-dir-page>Page 1</span><div class="ap-dir-pager-btns"><button type="button" data-dir-prev disabled>← Previous</button><button type="button" data-dir-next disabled>Next →</button></div></div>
    </section>
    <div id="ap-analytics" class="ap-section-heading" tabindex="-1"><h2>Analytics</h2><small>Updates every minute</small></div>
    <div class="ap-status" data-stats-status role="status">Loading analytics…</div><div class="ap-cards">${statsMarkup(null)}</div>
    <div class="ap-tops"><section><h2>Top purchases · 30 days</h2><div data-top="purchases"></div></section><section><h2>Most held items · current</h2><div data-top="held"></div></section></div>
    <div id="ap-notes" class="ap-section-heading" tabindex="-1"><h2>Data notes</h2></div>
    <div class="ap-unsupported">Last-seen counts use each linked identity's latest profile or leaderboard timestamp, not a historical session log. New saves are first profile creations, not necessarily new players. Booty excludes unsynced device balances. Casino payouts are not recorded, so wins, losses and house profit are unavailable. Historical peak concurrency, retention and item-use frequency are not tracked. Most held does not mean most used.</div>`;
  root.append(wrap); document.body.append(root);
  let selected = null, shown = [], roomSig = '';
  let timer, closed = false, roster = [], liveAt = 0, statsAt = 0, liveOK = false, liveBusy = false, statsBusy = false, stats = null;
  const $ = q => root.querySelector(q), canvas = $('.ap-chart');
  const close = (intentional = false) => {
    if (closed) return; closed = true;
    removeGuards();window.removeEventListener('resize',paintLive);clearInterval(timer);
    roster=[];shown=[];stats=null;selected=null;roomSig='';dirState={kind:'idle',rows:[]};dirCursors=[]; // drop the old owner's cached data
    canvas.width=canvas.height=1;wrap.replaceChildren();root.replaceChildren();root.remove();active=null;
    if (intentional && valid()) { previousFocus?.focus?.();onClose?.(); }
  };
  const guard=()=>{if(closed)return false;if(!valid()){close();return false;}return true;};
  closeThis=close;
  active={current:valid,close,focus:()=>root.focus()};
  $('[data-close]').onclick = () => close(true);
  function jump(target) {
    const header = $('.ap-head-shell');
    const offset = getComputedStyle(header).position === 'sticky' ? header.offsetHeight + 8 : 8;
    target.focus({ preventScroll: true });
    root.scrollTop += target.getBoundingClientRect().top - root.getBoundingClientRect().top - offset;
  }
  let dirState = { kind: 'idle', rows: [], nextCursor: null, coverage: null, asOf: null, message: '' };
  let dirBusy = false, dirCursors = [null], dirPageIdx = 0;
  function paintDirectory() {
    const q = $('[data-dir-query]').value.trim(), s = $('[data-dir-sort]').value, f = $('[data-dir-filter]').value;
    $('[data-dir-clear]').disabled = dirBusy || (!q && s === 'last_activity' && f === 'all');
    $('[data-dir-submit]').disabled = dirBusy;
    $('[data-dir-coverage]').textContent = directoryCoverageText(dirState.coverage);
    $('[data-dir-snapshot]').textContent = dirState.kind === 'loading' ? 'Loading…'
      : dirState.asOf ? `Snapshot ${formatTimestamp(dirState.asOf)} · ${fmt(dirState.rows?.length || 0)} shown`
      : dirState.kind === 'pending' ? 'Server update pending'
      : dirState.kind === 'error' ? 'Unavailable' : 'Not loaded';
    $('[data-dir-body]').innerHTML = directoryBodyMarkup(dirState);
    $('[data-dir-page]').textContent = `Page ${dirPageIdx + 1}`;
    $('[data-dir-prev]').disabled = dirBusy || dirPageIdx <= 0;
    $('[data-dir-next]').disabled = dirBusy || !dirState.nextCursor;
  }
  async function loadDirectory({ reset = false, pageIndex = null } = {}) {
    if (!guard() || dirBusy) return;
    if (reset) { dirCursors = [null]; dirPageIdx = 0; }
    else if (pageIndex !== null) { dirPageIdx = Math.max(0, pageIndex); }
    const cursor = dirCursors[dirPageIdx] ?? undefined;
    const query = $('[data-dir-query]').value.trim();
    const sort = $('[data-dir-sort]').value || 'last_activity';
    const filter = $('[data-dir-filter]').value || 'all';
    dirBusy = true;
    dirState = { ...dirState, kind: 'loading', message: '' };
    paintDirectory();
    try {
      const payload = { limit: 40, sort, filter };
      if (query) payload.query = query;
      if (cursor) payload.cursor = cursor;
      const r = await call('admin_player_directory', payload);
      if (!guard()) return;
      if (r?.status===401||r?.status===403) { close(); return; }
      if (r?.pending === true || r?.status === 503 || r?.error === 'directory_pending') {
        dirState = { kind: 'pending', rows: [], nextCursor: null, coverage: null, asOf: null, message: '' };
      } else if (r?.ok && Array.isArray(r.rows)) {
        dirState = {
          kind: r.rows.length ? 'ready' : 'empty',
          rows: r.rows,
          nextCursor: typeof r.nextCursor === 'string' ? r.nextCursor : null,
          coverage: r.coverage || null,
          asOf: r.asOf || null,
          message: '',
        };
        if (dirState.nextCursor) dirCursors[dirPageIdx + 1] = dirState.nextCursor;
        else dirCursors.length = dirPageIdx + 1;
      } else {
        dirState = { kind: 'error', rows: [], nextCursor: null, coverage: dirState.coverage, asOf: null, message: r?.error || 'Unable to load player directory.' };
      }
    } catch {
      if (guard()) dirState = { kind: 'error', rows: [], nextCursor: null, coverage: dirState.coverage, asOf: null, message: 'Directory request failed. Check your connection and retry.' };
    } finally {
      dirBusy = false;
      if (guard()) paintDirectory();
    }
  }
  $('[data-dir-form]').addEventListener('submit', e => { e.preventDefault(); loadDirectory({ reset: true }); });
  $('[data-dir-sort]').onchange = () => loadDirectory({ reset: true });
  $('[data-dir-filter]').onchange = () => loadDirectory({ reset: true });
  $('[data-dir-clear]').onclick = () => {
    $('[data-dir-query]').value = '';
    $('[data-dir-sort]').value = 'last_activity';
    $('[data-dir-filter]').value = 'all';
    loadDirectory({ reset: true });
  };
  $('[data-dir-prev]').onclick = () => { if (dirPageIdx > 0) loadDirectory({ pageIndex: dirPageIdx - 1 }); };
  $('[data-dir-next]').onclick = () => { if (dirState.nextCursor) loadDirectory({ pageIndex: dirPageIdx + 1 }); };
  $('[data-dir-body]').addEventListener('click', e => {
    if (e.target.closest('[data-dir-load]')) loadDirectory({ reset: true });
    else if (e.target.closest('[data-dir-retry]')) loadDirectory({ pageIndex: dirPageIdx });
  });
  root.querySelectorAll('.ap-nav a').forEach(link => link.addEventListener('click', e => {
    e.preventDefault();
    const href = link.getAttribute('href');
    jump($(href));
    if (href === '#ap-directory' && dirState.kind === 'idle') loadDirectory({ reset: true });
  }));
  function status(el, value, tone) {
    if (el.textContent !== value) el.textContent = value;
    (el.matches('[data-status]') ? el.parentElement : el).dataset.tone = tone;
  }
  let hadLiveAttempt = false, shownStale = false;
  function paintLiveStatus() {
    const stale = !!liveAt && Date.now() - liveAt > 45000;
    status($('[data-status]'), !liveAt ? hadLiveAttempt ? 'Live fleet unavailable. Check your connection and try Refresh.' : 'Connecting to the fleet…'
      : stale ? 'Live data expired. The roster and map markers are hidden until the connection returns.'
      : liveOK ? 'Live connection' : 'Connection interrupted. Showing the last snapshot.', liveAt && !stale && liveOK ? 'ready' : hadLiveAttempt ? 'warn' : 'neutral');
    $('[data-live-age]').textContent = liveAt && !stale ? ` · Updated ${Math.floor((Date.now() - liveAt) / 1000)}s ago` : '';
    return stale;
  }
  function paintLive() {
    if(!guard())return;
    const stale = shownStale = paintLiveStatus();
    const list = liveAt && !stale ? roster : [];
    const hasSnapshot = !!liveAt && !stale;
    const unique = new Set(list.map(p => p.pid || p.net).filter(Boolean));
    const rooms = [...new Set(list.map(roomOf).filter(x=>/^Harbor/.test(x)))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
    const bits = {pirates:unique.size,sessions:list.length,harbors:rooms.length,mapped:list.filter(chartable).length};
    for (const [key,num] of Object.entries(bits)) {
      const el = $(`[data-summary="${key}"]`), value=fmt(hasSnapshot ? num : null);
      if (el.textContent !== value) el.textContent=value;
    }
    const input = $('[data-search]'), area = $('[data-area]'), room = $('[data-room]');
    const sig=JSON.stringify(rooms), prior=room.value;
    if (hasSnapshot && sig!==roomSig) {
      roomSig=sig;
      room.replaceChildren(new Option('All rooms',''),...rooms.map(n=>new Option(n,n)));
      if (prior && !rooms.includes(prior)) room.append(new Option(prior+' (not live)',prior));
      room.value=prior;
    }
    const filtered = shown = filterPlayers(list,input.value,area.value,room.value);
    const focused = selected && filtered.find(p=>sessionKey(p)===selected && chartable(p));
    if (hasSnapshot && !focused) selected=null;
    const source = focused ? [focused] : filtered.filter(chartable);
    const rosterEl = $('.ap-roster'), scroll = rosterEl.scrollTop;
    const focusedButton = document.activeElement?.closest('[data-map-row]');
    const focusedSession = focusedButton && focusedButton._apSession;
    $('[data-clear-filters]').disabled = !input.value && !area.value && !room.value;
    $('[data-chart-clear]').hidden = !focused;
    const result=hasSnapshot ? `Showing ${fmt(filtered.length)} of ${fmt(list.length)} sessions` : '';
    if ($('[data-results]').textContent!==result) $('[data-results]').textContent=result;
    rosterEl.innerHTML = filtered.length ? filtered.map((p,i) => {
      const canMap=chartable(p), key=sessionKey(p), picked=!!key && key===selected && canMap;
      return `<div class="ap-player" data-selected="${picked}"><div><b>${p.label}. ${esc(p.name || 'PIRATE')}</b><small>${esc(areaOf(p))} · ${esc(p.room || 'Room unknown')}<br>${esc(p.device || 'Device unknown')} · session ${esc(sessionLabel(p))}</small>${canMap&&key?`<button type="button" data-map-row="${i}" aria-pressed="${picked}">${picked?'On chart':'Show on chart'}</button>`:''}</div><div class="ap-gold">${p.gold==null?'Booty unknown':formatGoldAmount(p.gold)+' Booty'}<small>${canMap?`${Math.round(p.x)}, ${Math.round(p.z)}`:'No outdoor position'}</small></div></div>`;
    }).join('') : `<p class="ap-note">${!liveAt ? 'No live snapshot yet.' : stale ? 'Waiting for fresh live data.' : list.length ? 'No pirates match those filters. Use Clear filters to see all sessions.' : 'No live pirates in the latest snapshot.'}</p>`;
    rosterEl.scrollTop = scroll;
    rosterEl.querySelectorAll('[data-map-row]').forEach(b=>{
      const p=shown[Number(b.dataset.mapRow)];
      b._apSession=sessionKey(p);
      if (focusedSession && b._apSession===focusedSession) b.focus({preventScroll:true});
    });
    const pointStatus=$('[data-chart-state]'), mapped=source.length;
    pointStatus.textContent = !hasSnapshot ? 'Waiting for live positions.' : focused ? `Tracking ${focused.label}. ${focused.name || 'Pirate'} · ${roomOf(focused)}`
      : `${fmt(mapped)} outdoor marker${mapped===1?'':'s'} in this view`;
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth*dpr)); canvas.height = Math.max(1, Math.round(canvas.clientHeight*dpr));
    const map = chart?.();
    if (map?.drawAdminChart) {
      if (map.drawAdminChart(canvas,source) === false) pointStatus.textContent='Loading the island & sea chart…';
    } else {
      pointStatus.textContent='Enter Harbor to load the island & sea chart.';
      const c=canvas.getContext('2d'); c.fillStyle='#123541';c.fillRect(0,0,canvas.width,canvas.height);
      c.fillStyle='#b8cdca';c.font=`${14*dpr}px system-ui`;c.fillText('Chart not loaded',16*dpr,32*dpr);
    }
  }
  async function loadLive() {
    if (!guard() || liveBusy || document.hidden) return; liveBusy = true; refreshState();
    try {
      const r = await call('admin_players', { portal: true }); if (!guard()) return;
      if (r?.status===401||r?.status===403) { close(); return; }
      liveOK = !!(r?.ok && Array.isArray(r.players));
      if (r?.ok && Array.isArray(r.players)) {
        roster = r.players.slice(0,500); const me = self();
        if (me?.net && !roster.some(p => p.net === me.net)) roster.push(me);
        roster.sort((a,b)=>String(a.name).localeCompare(String(b.name))); roster = roster.map((p,i)=>({...p,label:i+1})); liveAt=Date.now();
      }
    } catch { liveOK = false; } finally { liveBusy = false; hadLiveAttempt = true; if (guard()) { paintLive(); refreshState(); } }
  }
  async function loadStats() {
    if (!guard() || statsBusy || document.hidden) return; statsBusy = true; refreshState();
    try {
      const r = await call('admin_stats'); if (!guard()) return;
      const pending = r?.pending || r?.status === 400 || r?.status === 503;
      if (r?.status===401||r?.status===403) { close(); return; }
      if (r?.ok) { stats=r; statsAt=Date.now(); }
      status($('[data-stats-status]'), r?.ok ? `Updated ${new Date(statsAt).toLocaleTimeString('en-US',{timeZone:'America/Indiana/Indianapolis'})} Indianapolis`
        : stats ? 'Analytics connection interrupted. Showing the last snapshot.'
        : pending ? 'Server update pending for analytics. The live fleet is separate.'
        : 'Analytics unavailable. Check your connection and try Refresh.', r?.ok ? 'ready' : 'warn');
      $('.ap-cards').innerHTML=statsMarkup(stats);
      for (const [key, rows, countKey] of [['purchases',stats?.top_purchases,'purchases'],['held',stats?.top_held,'quantity']]) {
        $(`[data-top="${key}"]`).innerHTML=rows?.length ? rows.map(p=>`<div class="ap-top"><span>${esc(itemInfo(p.item)?.name || p.item)}</span><b>${fmt(p[countKey])}</b></div>`).join('') : `<p class="ap-note">${stats ? 'No recorded items.' : 'No analytics snapshot yet.'}</p>`;
      }
    } catch { if (guard()) status($('[data-stats-status]'), stats ? 'Analytics connection interrupted. Showing the last snapshot.' : 'Analytics unavailable. Check your connection and try Refresh.', 'warn'); } finally { statsBusy = false; if (guard()) refreshState(); }
  }
  $('[data-search]').oninput = paintLive; $('[data-area]').onchange = paintLive; $('[data-room]').onchange = paintLive;
  $('[data-clear-filters]').onclick = () => {
    $('[data-search]').value=$('[data-area]').value=$('[data-room]').value='';
    selected=null; paintLive(); $('[data-search]').focus({preventScroll:true});
  };
  $('[data-chart-clear]').onclick = () => { selected=null; paintLive(); $('#ap-chart-panel').focus({preventScroll:true}); };
  $('.ap-roster').addEventListener('click',e=>{
    const b=e.target.closest('[data-map-row]'), p=b && shown[Number(b.dataset.mapRow)];
    if (!p || !chartable(p) || !sessionKey(p)) return;
    selected=sessionKey(p); paintLive(); jump($('#ap-chart-panel'));
  });
  function refreshState() {
    const button = $('[data-refresh]');
    // Focus stays on the button while both requests are already in flight.
    button.setAttribute('aria-disabled', String(liveBusy && statsBusy));
    button.textContent = liveBusy && statsBusy ? 'Refreshing…' : '↻ Refresh';
  }
  $('[data-refresh]').onclick = () => {
    if (!guard() || document.hidden) return;
    const now = Date.now();
    if (!liveBusy) { liveAttempt = now; loadLive(); }
    if (!statsBusy) { statsAttempt = now; loadStats(); }
  };
  // Capture before gameplay; keep keyboard focus inside the dialog.
  root.addEventListener('keydown', e => {
    if (e.code === 'Escape') { e.preventDefault(); close(true); }
    if (e.code === 'Tab') { const all=[...root.querySelectorAll('button,a[href],input,select,[tabindex="0"]')].filter(el=>!el.disabled&&!el.hidden&&el.getClientRects().length); const i=all.indexOf(document.activeElement); if (e.shiftKey && (i===0 || document.activeElement===root)) { e.preventDefault(); all.at(-1)?.focus(); } else if (!e.shiftKey && i===all.length-1) { e.preventDefault(); all[0]?.focus(); } }
    e.stopPropagation();
  });
  root.addEventListener('keyup', e=>e.stopPropagation());
  // Attempt clocks keep a pending server update at one stats request per minute.
  let liveAttempt=Date.now(),statsAttempt=Date.now();
  timer = setInterval(() => {
    if (!guard() || document.hidden) return;
    if (paintLiveStatus() !== shownStale) paintLive();
    const now=Date.now();
    if(now-liveAttempt>=LIVE_POLL_MS){liveAttempt=now;loadLive();}
    if(now-statsAttempt>=STATS_POLL_MS){statsAttempt=now;loadStats();}
  },1000);
  window.addEventListener('resize', paintLive);
  root.focus(); paintLive(); liveAttempt=statsAttempt=Date.now(); loadLive(); loadStats();
}
