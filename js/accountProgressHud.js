// Use authoritative account XP only. Browser-only XP has its own labelled panel.
import { readPlayerProgress } from './pvpSave.js';
const fmt = new Intl.NumberFormat('en-US');
const xp = n => Number.isSafeInteger(n) && n >= 0;
const floor = [0];
for (let i = 0; i < 49; i++) floor.push(floor[i] + 25 * Math.round((100 + 45 * i + 2 * i * i) / 25));

export function accountLevel(p) {
  return p?.ok === true && p.enabled === true && Number.isInteger(p.level)
    && p.level >= 1 && p.level <= floor.length ? p.level : null;
}

export function progression(p) {
  const level = accountLevel(p);
  if (level === null || !xp(p.lifetimeXp)) return null;
  const prestige = Number.isSafeInteger(p.prestige) && p.prestige > 0 ? p.prestige : 0;
  const max = level === floor.length && p.nextLevelXp === null;
  if (max) return { level, lifetime: p.lifetimeXp, prestige, max, value: 1, goal: 1, left: 0 };
  const start = floor[level - 1], end = floor[level];
  // Never draw a guessed fraction if the server is on a different XP curve.
  const valid = p.nextLevelXp === end && xp(p.cycleXp) && p.cycleXp >= start && p.cycleXp < end;
  return { level, lifetime: p.lifetimeXp, prestige, max: false, goal: valid ? end - start : 0,
    value: valid ? p.cycleXp - start : 0, left: valid ? end - p.cycleXp : null };
}

const requests = new WeakMap();
function paintBadge(badge, level) {
  if (!badge) return;
  const label = level === null ? ' · LVL —' : ' · LVL ' + level;
  if (badge.textContent !== label) badge.textContent = label;
  badge.title = level === null ? 'Account level not available' : 'Account level ' + level;
}
export function paintCaptainLevelName(node, name) {
  if (!node) return;
  let label = node.querySelector('.cn-name'), badge = node.querySelector('.cn-level');
  if (!label || !badge) {
    label = document.createElement('span');
    badge = document.createElement('span');
    label.className = 'cn-name';
    badge.className = 'cn-rank cn-level';
    paintBadge(badge, null);
    node.replaceChildren(label, badge);
    node.classList.add('cn-split');
  }
  const shown = String(name || 'Captain').toUpperCase();
  if (label.textContent !== shown) label.textContent = shown;
  void refreshCaptainBadge(badge);
}
async function refreshCaptainBadge(badge) {
  const ticket = {};
  requests.set(badge, ticket);
  const p = await readPlayerProgress();
  if (requests.get(badge) === ticket && badge.isConnected) paintBadge(badge, accountLevel(p));
}
export async function refreshProfileProgress(section, { silent = false } = {}) {
  if (!section) return;
  const ticket = {};
  requests.set(section, ticket);
  const heading = section.querySelector('[data-level]'), total = section.querySelector('[data-total]');
  const prestigeBadge = section.querySelector('[data-prestige]');
  const stats = section.querySelector('[data-account-stats]');
  const bar = section.querySelector('progress'), detail = section.querySelector('[data-detail]');
  if (!silent) {
    invalidateBoard(section);
    heading.textContent = 'Level —'; total.textContent = ''; bar.hidden = true;
    if (prestigeBadge) { prestigeBadge.hidden = true; prestigeBadge.textContent = ''; }
    if (stats) { stats.hidden = true; stats.textContent = ''; }
    detail.textContent = 'Checking account XP…';
  }
  const p = await readPlayerProgress();
  if (requests.get(section) !== ticket || !section.isConnected) return;
  const level = accountLevel(p), m = progression(p);
  heading.textContent = level === null ? 'Level —' : 'Level ' + level;
  total.textContent = m ? fmt.format(m.lifetime) + ' total XP' : '';
  if (prestigeBadge) {
    prestigeBadge.hidden = !(m && m.prestige > 0);
    prestigeBadge.textContent = m && m.prestige > 0 ? 'PRESTIGE ' + m.prestige : '';
  }
  if (stats) {
    const pieces = [];
    if (m && xp(p.kills) && xp(p.deaths) && Number.isFinite(p.kd) && p.kd >= 0) {
      pieces.push(fmt.format(p.kills) + ' K / ' + fmt.format(p.deaths) + ' D (' + p.kd.toFixed(2) + ' K/D)');
    }
    if (m && xp(p.rank) && p.rank > 0) pieces.unshift('Lifetime XP rank #' + fmt.format(p.rank));
    stats.hidden = !pieces.length;
    stats.textContent = pieces.join(' · ');
  }
  const board = section.querySelector('[data-xp-board]');
  if (board) { if (m) board.hidden = false; else invalidateBoard(section); }
  if (!m) { bar.hidden = true; detail.textContent = 'Account XP isn’t available yet.'; return; }
  bar.hidden = !m.goal;
  if (m.goal) {
    bar.max = m.goal; bar.value = m.value;
    bar.setAttribute('aria-label', m.max ? 'Maximum level reached' : 'XP toward Level ' + (m.level + 1));
  }
  detail.textContent = m.max ? 'Maximum level reached' : m.left === null ? 'Next-level progress unavailable'
    : fmt.format(m.left) + ' XP to Level ' + (m.level + 1);
}
const boards = new WeakMap();
function invalidateBoard(section) {
  const board = section?.querySelector('[data-xp-board]');
  if (!board) return;
  board.open = false;
  board.hidden = true;
  boards.get(board)?.clear();
}
export function bindProgressBoard(section) {
  const board = section?.querySelector('[data-xp-board]');
  if (!board || boards.has(board)) return;
  const status = board.querySelector('[data-board-status]'), list = board.querySelector('[data-board-list]');
  let revision = 0;
  const clear = () => { revision++; list.replaceChildren(); status.textContent = ''; };
  boards.set(board, { clear });
  board.addEventListener('toggle', async () => {
    clear();
    if (!board.open || board.hidden) return;
    const ticket = revision;
    status.textContent = 'Checking lifetime XP…';
    const data = await readPlayerProgress({ board: true });
    if (revision !== ticket || !board.open || board.hidden || !board.isConnected) return;
    if (data?.enabled !== true || data.ok !== true || !Array.isArray(data.board)) {
      status.textContent = 'Leaderboard unavailable.'; return;
    }
    const rows = data.board.slice(0, 50).filter(r => r && xp(r.rank) && r.rank > 0 &&
      typeof r.name === 'string' && xp(r.lifetimeXp) && xp(r.kills) && xp(r.deaths) &&
      Number.isFinite(r.kd) && r.kd >= 0);
    status.textContent = rows.length ? 'Ranked by lifetime XP' : 'No ranked captains yet.';
    list.replaceChildren(...rows.map(r => {
      const entry = document.createElement('li'), title = document.createElement('strong');
      title.textContent = '#' + fmt.format(r.rank) + ' ' + r.name.slice(0, 20);
      entry.append(title, document.createElement('br'), fmt.format(r.lifetimeXp) + ' XP · ' +
        fmt.format(r.kills) + ' K / ' + fmt.format(r.deaths) + ' D (' + r.kd.toFixed(2) + ' K/D)');
      return entry;
    }));
  });
}
if (typeof addEventListener === 'function') {
  addEventListener('pfp-xp-identity', () => {
    const badge = typeof document !== 'undefined' && document.querySelector('#captain-name .cn-level');
    if (badge) { paintBadge(badge, null); void refreshCaptainBadge(badge); }
    const profile = typeof document !== 'undefined' && document.querySelector('#profile:not(.hidden) #pf-account-xp');
    if (profile) void refreshProfileProgress(profile);
  });
  addEventListener('pfp-xp-refresh', () => {
    const badge = typeof document !== 'undefined' && document.querySelector('#captain-name .cn-level');
    if (badge) void refreshCaptainBadge(badge);
    const profile = typeof document !== 'undefined' && document.querySelector('#profile:not(.hidden) #pf-account-xp');
    if (profile) void refreshProfileProgress(profile, { silent: true });
  });
}
