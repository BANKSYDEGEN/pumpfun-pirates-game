import { onLanguageChange, tr } from './i18n.js';
import { escHtml } from './safe.js';
// [controls] the CONTROLS overlay (home ⌨, in-game ⌨, pause): keyboard list with click-then-press rebinding on desktop, touch list on phones.
// Every controls line on the page ([data-ctl]) follows the current binds.
import { ACTIONS, binds, setBind, fixedBind, resetBinds, keyName, controlsLine, onBindsChange } from './keybinds.js';
import { padGlyph, CONSOLE, padConnected, padHelpHtml, padActive, padLine, onPadMode } from './gamepad.js'; // [Emerly gamepad] the controller map (a pad plugged in, or a console)
const $ = (id) => document.getElementById(id);
const KEYBOARD = matchMedia('(hover: hover) and (pointer: fine)');
let waiting = null, onClose = null, launcher = null;
// registered at import time, before any game key listener: while waiting for a key nothing else sees it
addEventListener('keydown', (e) => {
  const ov = $('ctl-ov'); if (!ov || ov.classList.contains('hidden')) return;
  if (waiting) {
    e.preventDefault(); e.stopImmediatePropagation();
    const target = waiting;
    if (e.code !== 'Escape') setBind(target.id, target.slot, e.code);
    waiting = null; render(target); return;
  }
  if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeControls(); return; }
  if (e.code === 'Tab') {
    const buttons = [...ov.querySelectorAll('button:not(:disabled)')].filter(b => b.tabIndex >= 0 && b.getClientRects().length);
    const first = buttons[0], last = buttons.at(-1), active = document.activeElement;
    if (first && (!buttons.includes(active) || active === (e.shiftKey ? first : last))) {
      e.preventDefault(); e.stopImmediatePropagation(); (e.shiftKey ? last : first).focus();
    }
  }
}, true);
function syncPadHelp() {
  const area = $('ctl-body')?.querySelector('[data-pad-help]');
  if (!area) return;
  const help = CONSOLE || padConnected() ? padHelpHtml() : '';
  if (area._padHelp !== help) { area._padHelp = help; area.innerHTML = help; }
}
function render(target = null) {
  const body = $('ctl-body'); if (!body) return;
  const focused = document.activeElement;
  const prior = target || (body.contains(focused) && focused.matches('.ctl-key') ? { id: focused.dataset.id, slot: +focused.dataset.slot } : null);
  const resetFocused = focused?.id === 'ctl-reset';
  const touch = `<p class="ctl-touch"><b>◀ FIRE / FIRE ▶</b> broadsides · <b>◀ ▶</b> steer · <b>▲ ▼</b> sails · <b>⚓</b> anchor · drag the sea to look around · <b>🧰</b> shop · <b>🏴</b> Battle Royale menu · <b>II</b> pause</p>`;
  const padHelpSlot = '<div data-pad-help></div>';
  if (!KEYBOARD.matches || CONSOLE) { body.innerHTML = (CONSOLE ? '' : touch) + padHelpSlot; syncPadHelp(); return; }
  let h = '<table class="ctl-table"><tbody>';
  for (const [id, label] of ACTIONS) {
    h += `<tr><td>${escHtml(tr(label))}</td>` + [0, 1].map(i => {
      const w = waiting && waiting.id === id && waiting.slot === i, key = w ? tr('press a key…') : keyName(binds(id)[i]);
      const labelForSlot = `${tr(label)} · ${i + 1}/2 · ${key}`;
      return `<td><button type="button" class="ctl-key${w ? ' wait' : ''}" data-id="${id}" data-slot="${i}" ${fixedBind(id,i) ? 'disabled title="V is reserved for camera"' : ''} aria-label="${escHtml(labelForSlot)}" aria-pressed="${Boolean(w)}">${escHtml(key)}</button></td>`;
    }).join('') + '</tr>';
  }
  h += '</tbody></table><p class="ctl-note muted">Click a key, then press the new one. A key already in use swaps over. Esc is reserved (pause / close); V is reserved for camera. Drag the mouse to look around.</p><button id="ctl-reset" type="button" class="ghost">RESET TO DEFAULTS</button>';
  body.innerHTML = h + padHelpSlot;
  syncPadHelp();
  body.querySelectorAll('.ctl-key').forEach(b => b.onclick = () => { waiting = { id: b.dataset.id, slot: +b.dataset.slot }; render(waiting); });
  $('ctl-reset').onclick = () => { waiting = null; resetBinds(); render(); };
  const nextFocus = prior ? [...body.querySelectorAll('.ctl-key')].find(b => b.dataset.id === prior.id && +b.dataset.slot === prior.slot) : resetFocused ? $('ctl-reset') : null;
  nextFocus?.focus({ preventScroll: true });
}
export function syncControlsText() {
  const pad = padActive() || CONSOLE;
  const triggers = { firePort: 'LT', fireStar: 'RT', anchor: 'X' };
  for (const cap of document.querySelectorAll('[data-helm]')) {
    const key = cap.dataset.helm;
    const code = binds(key).find(Boolean);
    const label = pad ? padGlyph(triggers[key]) : code ? keyName(code) : '';
    cap.textContent = label;
    const button = cap.closest('button');
    if (button) {
      const name = key === 'anchor' ? 'Toggle anchor' : key === 'firePort' ? 'Fire port broadside' : 'Fire starboard broadside';
      button.title = label ? tr(name) + ' (' + label + ')' : tr(name);
    }
  }
  document.querySelectorAll('[data-ctl]').forEach(el => { el.textContent = pad ? padLine(el.dataset.ctl === 'short') : controlsLine(el.dataset.ctl === 'short'); }); } // [Emerly gamepad] pad buttons while a pad is in use (consoles: always)
onPadMode(() => { syncControlsText(); syncPadHelp(); });
// The driver updates its controller list during these events. Defer until
// listeners finish, and leave keyboard rebinding controls/focus intact.
for (const event of ['gamepadconnected', 'gamepaddisconnected'])
  addEventListener(event, () => queueMicrotask(syncPadHelp));
onLanguageChange(() => {
  syncControlsText();
  if ($('ctl-ov') && !$('ctl-ov').classList.contains('hidden')) render();
});
export function openControls(close, trigger = document.activeElement) {
  const ov = $('ctl-ov');
  if (ov.classList.contains('hidden')) launcher = trigger;
  onClose = close || null; waiting = null; render(); ov.classList.remove('hidden'); $('ctl-close').focus();
}
export function closeControls() {
  const target = launcher, f = onClose;
  waiting = null; launcher = null; onClose = null;
  $('ctl-ov').classList.add('hidden'); f?.();
  if (target?.isConnected && target.tabIndex >= 0 && !target.disabled && target.getClientRects().length) target.focus({ preventScroll: true });
}
export function initControlsUi() {
  const ov = $('ctl-ov'); if (!ov) return;
  $('ctl-close').onclick = closeControls;
  ov.addEventListener('click', (e) => { if (e.target === ov) closeControls(); });
  for (const ev of ['pointerdown', 'touchstart', 'mousedown']) ov.addEventListener(ev, e => e.stopPropagation());
  onBindsChange(syncControlsText); syncControlsText();
}
