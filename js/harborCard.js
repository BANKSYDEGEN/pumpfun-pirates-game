import { tr, onLanguageChange } from './i18n.js';
// [v339] PLAY & SERVERS hub (BANKSY t1793u/t1795u): one sleek top HUD pill launches the full #pvp-harbor
// card as a popup modal (Battle Royale / Storm Hunt / Spectate / Switch Server). The sprawling multi-row
// card is no longer always on screen. Desktop + mobile share the same hub.
export function initHarborCard() {
  const card = document.getElementById('pvp-harbor'); if (!card) return;
  card.classList.add('hb-hub');
  // launcher pill
  let hub = document.getElementById('hb-hub-btn');
  if (!hub) {
    hub = document.createElement('button'); hub.id = 'hb-hub-btn'; hub.type = 'button';
    hub.className = 'hb-hub-btn'; hub.setAttribute('aria-label', 'Play and servers');
    hub.innerHTML = '<span class="hb-ico">⚔</span><span class="hb-lab">PLAY · HARBOR</span><span class="hb-chip" hidden></span>';
    (document.getElementById('hud') || document.body).appendChild(hub);
  }
  // Keep the launcher in the radar column so it follows every radar size.
  const radar = document.getElementById('radar');
  if (radar) radar.insertAdjacentElement('afterend', hub);
  // Mount real controls in a single scrollable, named dialog. Keep their
  // original nodes/IDs so PvP, touch and controller bindings stay intact.
  if (!card.querySelector('.hb-dialog')) {
    const dialog = document.createElement('section');
    dialog.className = 'hb-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'hb-hub-title');
    dialog.innerHTML = `<header class="hb-hub-head">
      <div><span class="hb-kicker">HARBOR CHARTER</span><h2 id="hb-hub-title">Play &amp; Servers</h2></div>
      <button type="button" class="hb-hub-x" aria-label="Close Play and Servers">×</button>
    </header>
    <div class="hb-dialog-body">
      <div class="hb-srv"><div><span class="hb-srv-lab">CURRENT SERVER</span>
        <strong class="hb-srv-name" id="hb-srv-name">HARBOR</strong></div>
        <span class="hb-srv-count" id="hb-srv-count" hidden></span></div>
    </div>`;
    const body = dialog.querySelector('.hb-dialog-body');
    // Game choices first, then queue/holder status and the current action.
    for (const id of ['pvp-tab', 'pvp-harbor-t', 'pvp-mode', 'pvp-party', 'pvp-waves']) {
      const el = card.querySelector('#' + id);
      if (el) body.appendChild(el);
    }
    const btns = card.querySelector('.ph-btns');
    if (btns) body.appendChild(btns);
    card.appendChild(dialog);
  }
  const fold = card.querySelector('.ph-fold'); if (fold) fold.hidden = true;
  card.classList.remove('ph-compact');
  hub.setAttribute('aria-controls', 'pvp-harbor');
  hub.setAttribute('aria-haspopup', 'dialog');
  hub.setAttribute('aria-expanded', String(card.classList.contains('hb-modal-open')));
  const open = () => {
    card.classList.add('hb-modal-open'); card.classList.remove('hidden');
    document.documentElement.classList.add('hb-hub-open');
    hub.setAttribute('aria-expanded', 'true');
  };
  const close = () => {
    const restore = card.contains(document.activeElement);
    card.classList.remove('hb-modal-open'); document.documentElement.classList.remove('hb-hub-open');
    hub.setAttribute('aria-expanded', 'false');
    if (restore) hub.focus({ preventScroll: true });
  };
  const toggle = () => { if (card.classList.contains('hb-modal-open')) close(); else open(); };

  hub.onclick = (e) => { e.preventDefault(); e.stopPropagation(); toggle(); };
  card.querySelector('.hb-hub-x')?.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); close(); });
  card.addEventListener('keydown', (e) => { if (e.key === 'Escape' && card.classList.contains('hb-modal-open')) { e.preventDefault(); e.stopPropagation(); close(); } });
  // Click the backdrop to close.
  card.addEventListener('pointerdown', (e) => { if (e.target === card && card.classList.contains('hb-modal-open')) close(); });

  // live label: "HARBOR #1" / "QUEUED" / player count; keep initial/auto state distinct
  const lab = hub.querySelector('.hb-lab'), chip = hub.querySelector('.hb-chip'), nameEl = () => document.getElementById('hb-srv-name');
  let latest = {};
  const paint = (info = {}) => {
    latest = info;
    const label = info.label || info.serverLabel || 'HARBOR';
    const n = Math.max(0, (info.n ?? info.pirates) | 0), queued = !!info.queued;
    const activeServer = /^(?:HARBOR #\d+|OWN · [A-Z0-9]+)$/.test(label);
    const knownCount = info.n != null || info.pirates != null;
    if (lab) lab.textContent = queued ? tr('QUEUED') : activeServer ? tr(label) : `${tr('PLAY')} · ${tr(label)}`;
    if (chip) { if (queued) { chip.hidden = false; chip.textContent = info.pos ? `#${info.pos}` : '…'; } else if ((activeServer && knownCount) || n > 0) { chip.hidden = false; chip.textContent = `${n}`; } else chip.hidden = true; }
    const ico = hub.querySelector('.hb-ico'); if (ico) ico.hidden = activeServer && !queued;
    const nm = nameEl(); if (nm) nm.textContent = tr(label);
    const count = document.getElementById('hb-srv-count');
    if (count) { count.hidden = info.n == null && info.pirates == null; count.textContent = `${n} ${tr(n === 1 ? 'pirate' : 'pirates')}`; }
    hub.classList.toggle('queued', queued);
    const countText = `${n} ${tr(n === 1 ? 'pirate' : 'pirates')}`;
    const statusText = queued ? `${tr('QUEUED')}${info.pos ? ` #${info.pos}` : ''}` : `${tr(label)}${knownCount && activeServer ? ` · ${countText}` : ''}`;
    hub.setAttribute('aria-label', `${tr('Play and servers')} · ${statusText}`);
    hub.title = queued ? tr('QUEUED') : `${tr('Play & Servers')} · ${tr(label)}`;
  };
  // [v340] BANKSY t1804u: on mobile the pill is a ship-only control — hide it (and close the modal) the moment you go on foot
  onLanguageChange(() => paint(latest));
  const isMobile = () => document.documentElement.classList.contains('dk-touch') || matchMedia('(pointer: coarse), (hover: none)').matches;
  const FOOT = ['pfp-onfoot', 'pfp-inhull', 'pfp-inhouse', 'pfp-canoe'];
  let wasFoot = false;
  const syncFoot = () => { const h = document.documentElement, foot = isMobile() && FOOT.some(c => h.classList.contains(c));
    h.classList.toggle('hb-mobile-foot', foot);
    if (foot && !wasFoot && card.classList.contains('hb-modal-open') && !h.classList.contains('dk-board')) close();
    wasFoot = foot; };
  syncFoot();
  try { new MutationObserver(syncFoot).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); } catch {}
  paint();
  addEventListener('pfp-harbor-hub', (e) => paint(e.detail || {}));
  // expose for pvp.js
  try { window.__pfpHarborHub = { open, close, toggle, paint }; } catch {}
}
