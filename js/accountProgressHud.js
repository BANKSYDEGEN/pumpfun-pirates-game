// Use authoritative account XP only. Browser-only XP has its own labelled panel.
import { readPlayerProgress } from './pvpSave.js';
import { prestigeAuraEligible } from './dock/prestigeAura.js';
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
function paintBadge(badge, level, prestige = 0, progress = null) {
  if (!badge) return;
  const xpBar = badge.closest?.('#captain')?.querySelector('#captain-xp');
  if (xpBar) {
    xpBar.hidden = !progress?.goal;
    if (progress?.goal) {
      xpBar.max = progress.goal;
      xpBar.value = progress.value;
      xpBar.title = progress.max ? 'Maximum level' : fmt.format(progress.left) + ' XP to Level ' + (level + 1);
      xpBar.setAttribute('aria-label', xpBar.title);
    }
  }
  const label = level === null ? ' · LVL —' : ' · LVL ' + level + (prestige > 0 ? ' · P' + prestige : '');
  if (badge.textContent !== label) badge.textContent = label;
  badge.title = level === null ? 'Account level not available' : 'Account level ' + level + (prestige > 0 ? ', Prestige ' + prestige : '');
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
  if (requests.get(badge) === ticket && badge.isConnected) paintBadge(badge, accountLevel(p), progression(p)?.prestige ?? 0, progression(p));
}
export async function refreshProfileProgress(section, { silent = false } = {}) {
  if (!section) return;
  const ticket = {};
  requests.set(section, ticket);
  const heading = section.querySelector('[data-level]'), total = section.querySelector('[data-total]');
  const prestigeBadge = section.querySelector('[data-prestige]'),prestigeBonus=section.querySelector('[data-prestige-bonus]');
  const stats = section.querySelector('[data-account-stats]');
  const bar = section.querySelector('progress'), detail = section.querySelector('[data-detail]');
  if (!silent) {
    invalidateBoard(section);
    paintPrestigeOffer(section, null, true);
    heading.textContent = 'Level —'; total.textContent = ''; bar.hidden = true;
    if (prestigeBadge) { prestigeBadge.hidden = true; prestigeBadge.textContent = ''; }
    if(prestigeBonus)prestigeBonus.hidden=true;
    if (stats) { stats.hidden = true; stats.textContent = ''; }
    detail.textContent = 'Checking account XP…';
  }
  const p = await readPlayerProgress();
  if (requests.get(section) !== ticket || !section.isConnected) return;
  const level = accountLevel(p), m = progression(p);
  paintPrestigeOffer(section, p);
  heading.textContent = level === null ? 'Level —' : 'Level ' + level;
  total.textContent = m ? fmt.format(m.lifetime) + ' total XP' : '';
  if (prestigeBadge) {
    prestigeBadge.hidden = !(m && m.prestige > 0);
    prestigeBadge.textContent = m && m.prestige > 0 ? 'PRESTIGE ' + m.prestige : '';
    prestigeBadge.title=prestigeAuraEligible(p)?'Silver aura unlocked':'';
  }
  if(prestigeBonus)prestigeBonus.hidden=!prestigeAuraEligible(p);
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
  if (board) {
    if (m) {
      board.hidden = false;
      if (silent && board.open) void boards.get(board)?.refresh();
    } else invalidateBoard(section);
  }
  if (!m) { bar.hidden = true; detail.textContent = 'Account XP isn’t available yet.'; return; }
  bar.hidden = !m.goal;
  if (m.goal) {
    bar.max = m.goal; bar.value = m.value;
    bar.setAttribute('aria-label', m.max ? 'Maximum level reached' : 'XP toward Level ' + (m.level + 1));
  }
  detail.textContent = m.max ? 'Maximum level reached' : m.left === null ? 'Next-level progress unavailable'
    : fmt.format(m.left) + ' XP to Level ' + (m.level + 1);
}
const prestigeStates = new WeakMap();
function paintPrestigeOffer(section, p, reset = false) {
  const offer = section.querySelector('[data-prestige-offer]');
  if (!offer) return;
  const button = offer.querySelector('[data-prestige-open]');
  const confirm = offer.querySelector('[data-prestige-confirm]');
  const cancel = offer.querySelector('[data-prestige-cancel]');
  const apply = offer.querySelector('[data-prestige-apply]');
  const result = section.querySelector('[data-prestige-result]');
  let state = prestigeStates.get(section);
  if (!state) {
    state = { p: null, busy: false, generation: 0 };
    prestigeStates.set(section, state);
    button.onclick = () => {
      if (offer.hidden || state.busy) return;
      result.hidden = true;
      confirm.hidden = false; cancel.focus();
    };
    cancel.onclick = () => { confirm.hidden = true; button.focus(); };
    apply.onclick = async () => {
      const expected = state.p?.revision;
      if (offer.hidden || confirm.hidden || state.busy || !Number.isSafeInteger(expected)) return;
      const generation = state.generation;
      state.busy = true; apply.disabled = cancel.disabled = true; result.hidden = false;
      result.textContent = 'Starting the next voyage…';
      let reply;
      try { reply = await globalThis.PFP_PRESTIGE?.run(expected); }
      catch { reply = null; }
      state.busy = false; apply.disabled = cancel.disabled = false; confirm.hidden = true;
      if (generation !== state.generation || !section.isConnected) return;
      if (reply?.ok) {
        offer.hidden = true;
        result.textContent = 'Level 1 · Prestige ' + reply.prestige + '. Your Booty and items are safe.';
      } else {
        result.textContent = ({ harbor_required: 'Return to Harbor to Prestige.', not_max_level: 'Reach Level 50 to Prestige.',
          stale_revision: 'Your progress changed. Check your level and try again.', save_not_ready: 'Your save is still syncing. Try again shortly.',
          top_prestige: 'Maximum Prestige reached.' })[reply?.error] || 'Prestige could not be confirmed. Check your profile before trying again.';
      }
      void refreshProfileProgress(section, { silent: true });
    };
  }
  if (reset) {
    state.generation++; confirm.hidden = true; result.hidden = true; result.textContent = '';
  }
  state.p = p;
  const eligible = progression(p)?.max === true && p.cycleXp >= floor.at(-1)
    && Number.isSafeInteger(p.revision) && p.revision >= 0 && (p.prestige || 0) < 100
    && globalThis.PFP_PRESTIGE?.canPrestige?.() === true;
  offer.hidden = !eligible;
  if (!eligible) confirm.hidden = true;
  if (eligible) button.textContent = 'Prestige ' + ((p.prestige || 0) + 1);
}

const boards = new WeakMap();
function invalidateBoard(section) {
  const board = section?.querySelector('[data-xp-board]');
  if (!board) return;
  const hadFocus = typeof document !== 'undefined' && board.contains(document.activeElement);
  board.open = false;
  board.hidden = true;
  boards.get(board)?.clear();
  // A refresh or account change can hide the focused leaderboard summary.
  // Keep focus in the same section, without opening another control.
  if (hadFocus) section.querySelector('#pf-account-xp-title')?.focus();
}
export function bindProgressBoard(section) {
  const board = section?.querySelector('[data-xp-board]');
  if (!board || boards.has(board)) return;
  const status = board.querySelector('[data-board-status]'), list = board.querySelector('[data-board-list]');
  let revision = 0;
  const clear = () => { revision++; list.replaceChildren(); status.textContent = ''; };
  const refresh = async () => {
    if (!board.open || board.hidden) return;
    const ticket = ++revision;
    if (!list.childElementCount) status.textContent = 'Checking lifetime XP…';
    const data = await readPlayerProgress({ board: true });
    if (revision !== ticket || !board.open || board.hidden || !board.isConnected) return;
    if (data?.enabled !== true || data.ok !== true || !Array.isArray(data.board)) {
      list.replaceChildren();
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
  };
  boards.set(board, { clear, refresh });
  board.addEventListener('toggle', () => { clear(); void refresh(); });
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
