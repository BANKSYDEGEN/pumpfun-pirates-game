// [pad-keyboard] In-game keyboard for a gamepad: pirate name + password fields only.
// Opens only while the pad is the active input (last input came from the pad). A touch or a real
// keyboard hides it so the phone's native keyboard is never blocked. Typed characters go into the
// focused <input> and nowhere else (no logs, no copies of a password).

const NAME_IDS = new Set(['go-name', 'we-name', 'pvp-entry-name', 'pvp-name', 'al-name']);
const PW_IDS = new Set(['al-pw', 'pa-pw', 'pa-old', 'pa-new', 'al-pw-confirm', 'pa-confirm', 'pa-new-2']);
// Name rules: 20 chars (the fields' maxlength), no markup / quote / backtick / control chars
// (same set pvp.js esc() and friends.js cleanName strip). Apostrophe + hyphen + period stay (Cap'n).
export const NAME_MAX = 20;
export const PW_MAX = 72;
export const NAME_OK = /[A-Za-z0-9 '\-.]/;
export const NAME_BAD = /[<>&"'`\\\u0000-\u001f]/; // `"'` : double-quote / backtick only; apostrophe is allowed via NAME_OK

const ALPHA = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['SHIFT', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'DEL'],
  ['123', 'SPACE', 'DONE'],
];
const DIGITS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['-', '/', ':', ';', '(', ')', '$', '&', '@', '"'],
  ['#+=', '.', ',', '?', '!', "'", 'DEL'],
  ['ABC', 'SPACE', 'DONE'],
];
const SYMBOLS = [
  ['[', ']', '{', '}', '#', '%', '^', '*', '+', '='],
  ['_', '\\', '|', '~', '<', '>', '€', '£', '¥', '•'],
  ['123', '.', ',', '?', '!', "'", 'DEL'],
  ['ABC', 'SPACE', 'DONE'],
];

export const PAGES = { abc: ALPHA, '123': DIGITS, sym: SYMBOLS };

const CSS = `#pad-kb{position:fixed;left:0;right:0;bottom:0;z-index:100002;display:none;pointer-events:auto;padding:10px 12px calc(56px + env(safe-area-inset-bottom,0px));background:linear-gradient(180deg,rgba(20,14,8,.97),rgba(10,8,5,.98));border-top:2px solid #ffcd77;color:#ffe9b8;font:700 16px system-ui,sans-serif;box-shadow:0 -12px 32px rgba(0,0,0,.55)}
#pad-kb.on{display:block}
#pad-kb .pk-preview{display:flex;align-items:center;gap:10px;margin:0 0 8px;padding:8px 12px;border:2px solid #ffcd77;border-radius:10px;background:rgba(14,10,6,.92);min-height:42px}
#pad-kb .pk-preview b{flex:1;font:700 20px ui-monospace,Menlo,Consolas,monospace;color:#fff4d0;min-height:1.1em;white-space:pre-wrap;overflow-wrap:anywhere}
#pad-kb .pk-preview i{font:700 12px system-ui,sans-serif;color:#ffcd77;letter-spacing:.08em;font-style:normal;white-space:nowrap}
#pad-kb .pk-row{display:flex;justify-content:center;gap:5px;margin:5px 0}
#pad-kb .pk-k{appearance:none;border:2px solid #8a6a3a;background:#2a1e12;color:#ffe9b8;border-radius:8px;min-width:42px;height:44px;padding:0 8px;font:700 17px system-ui,sans-serif;letter-spacing:.03em;cursor:pointer;flex:0 1 auto}
#pad-kb .pk-k[data-k="SPACE"]{flex:1 1 180px;max-width:360px}
#pad-kb .pk-k[data-k="DONE"],#pad-kb .pk-k[data-k="SHIFT"],#pad-kb .pk-k[data-k="DEL"],#pad-kb .pk-k[data-k="123"],#pad-kb .pk-k[data-k="#+="],#pad-kb .pk-k[data-k="ABC"],#pad-kb .pk-k[data-k="SHOW"]{min-width:72px;font-size:13px;letter-spacing:.06em;color:#ffcd77}
#pad-kb .pk-k.on{background:#ffcd77;color:#1a1208;border-color:#ffe9b8}
#pad-kb .pk-k:focus,#pad-kb .pk-k.pad-focus{outline:3px solid #ffcd77;outline-offset:2px;box-shadow:0 0 0 6px rgba(22,22,22,.8),0 0 18px 4px rgba(255,205,119,.75);z-index:1;position:relative}
html.pfp-console #pad-kb .pk-k{min-width:52px;height:52px;font-size:20px}`;

let deps = { padActive: () => false, onPadMode: () => () => {}, padGlyph: (b) => b };
let root = null, preview = null, target = null, page = 'abc', shift = false, caps = false, reveal = false, savedReadOnly = false, savedMode = '', savedType = '', unsub = null, inited = false;

export function isPadKbField(el) {
  if (!el || el.tagName !== 'INPUT' || el.disabled) return false;
  if (el.dataset?.padKb === '0') return false;
  if (el.dataset?.padKb === '1') return true;
  const t = (el.type || 'text').toLowerCase();
  if (t === 'password') return true;
  const id = el.id || '';
  if (NAME_IDS.has(id) || PW_IDS.has(id)) return true;
  const ac = (el.autocomplete || '').toLowerCase();
  if (ac === 'username' || ac === 'nickname' || ac === 'new-password' || ac === 'current-password') return true;
  return false;
}

export function isPasswordField(el) {
  if (!el) return false;
  const t = (el.type || '').toLowerCase();
  if (t === 'password') return true;
  const ac = (el.autocomplete || '').toLowerCase();
  return ac === 'new-password' || ac === 'current-password' || PW_IDS.has(el.id || '');
}

export function isOpen() { return !!(root && root.classList.contains('on') && target); }

export function nameAllowed(ch) {
  if (!ch) return false;
  if (ch === "'") return true;
  if (NAME_BAD.test(ch)) return false;
  return NAME_OK.test(ch);
}

export function applyInsert(value, start, end, ch, { max = NAME_MAX, mode = 'name' } = {}) {
  const v = String(value ?? ''), a = Math.max(0, start ?? v.length), b = Math.max(a, end ?? a);
  if (mode === 'name' && !nameAllowed(ch)) return { value: v, caret: a, ok: false };
  if (mode === 'password' && /[\u0000-\u001f]/.test(ch)) return { value: v, caret: a, ok: false };
  const next = v.slice(0, a) + ch + v.slice(b);
  if (next.length > max) return { value: v, caret: a, ok: false };
  return { value: next, caret: a + ch.length, ok: true };
}

export function padKbHint(g) {
  const gly = typeof g === 'function' ? g : (deps.padGlyph || ((b) => b));
  let t = `${gly('A')} TYPE · ${gly('B')} DELETE · ${gly('X')} SPACE · ${gly('Y')} / ${gly('START')} DONE · ${gly('LB')} SHIFT · ${gly('RB')} CAPS`;
  if (target && isPasswordField(target)) t += ` · ${gly('VIEW')} SHOW`;
  return t;
}

export function initPadKeyboard(d = {}) {
  deps = { ...deps, ...d };
  if (inited) return;
  inited = true;
  const doc = typeof document !== 'undefined' ? document : null;
  if (!doc?.addEventListener) return;
  unsub = deps.onPadMode?.((v) => { if (!v) hidePadKeyboard('pad-off'); });
  doc.addEventListener('focusin', (e) => {
    const el = e.target;
    if (!isPadKbField(el)) return;
    if (deps.padActive?.()) openPadKeyboard(el);
  });
  // Real touch / typing hides the pad keyboard (do not preventDefault: the phone keyboard must still open).
  const human = (e) => {
    if (!isOpen() || !e.isTrusted) return;
    if (e.type === 'keydown') {
      const k = e.key || '';
      if (k === 'Shift' || k === 'Control' || k === 'Alt' || k === 'Meta' || k === 'CapsLock') return;
    }
    if (e.type === 'pointerdown' && e.pointerType && e.pointerType !== 'touch' && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    hidePadKeyboard(e.type);
  };
  doc.addEventListener('keydown', human, true);
  doc.addEventListener('pointerdown', human, true);
  doc.addEventListener('touchstart', human, { capture: true, passive: true });
}

function ensure() {
  if (root && root.isConnected) return root;
  const doc = document;
  if (!doc?.createElement || !doc.body?.appendChild) return null;
  if (!doc.getElementById('pad-kb-css')) {
    const st = doc.createElement('style'); st.id = 'pad-kb-css'; st.textContent = CSS; (doc.head || doc.body).appendChild(st);
  }
  root = doc.getElementById('pad-kb');
  if (!root) {
    root = doc.createElement('div');
    root.id = 'pad-kb';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Controller keyboard');
    root.innerHTML = '<div class="pk-preview"><i id="pk-lab"></i><b id="pk-val"></b></div><div class="pk-keys" id="pk-keys"></div>';
    doc.body.appendChild(root);
    root.addEventListener('pointerdown', (e) => e.stopPropagation());
    root.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    root.addEventListener('click', onClick);
  }
  preview = root.querySelector('#pk-val');
  return root;
}

function onClick(e) {
  const k = e.target?.closest?.('[data-k]');
  if (!k) return;
  e.preventDefault();
  press(k.getAttribute('data-k'));
}

function layout() {
  if (page === '123') return DIGITS;
  if (page === 'sym') return SYMBOLS;
  return ALPHA;
}

function paint() {
  if (!root) return;
  const keys = root.querySelector('#pk-keys');
  if (!keys) return;
  const rows = layout();
  const pw = target && isPasswordField(target);
  const extra = pw ? '<button type="button" class="pk-k" data-k="SHOW" aria-label="Show or hide password">' + (reveal ? 'HIDE' : 'SHOW') + '</button>' : '';
  keys.innerHTML = rows.map((row, ri) => '<div class="pk-row">' + row.map((k) => {
    const lab = label(k);
    const on = (k === 'SHIFT' && (shift || caps)) || (k === 'SHOW' && reveal) ? ' on' : '';
    const wide = /^(SPACE|DONE|SHIFT|DEL|123|#\+=|ABC|SHOW)$/.test(k) ? '' : '';
    const af = (ri === 0 && k.length === 1 && k === rows[0][0]) ? ' autofocus' : '';
    return `<button type="button" class="pk-k${on}" data-k="${escAttr(k)}" aria-label="${escAttr(ariaFor(k, lab))}"${af}>${esc(lab)}</button>`;
  }).join('') + (ri === rows.length - 1 ? extra : '') + '</div>').join('');
  refreshPreview();
}

function label(k) {
  if (k === 'SPACE') return 'SPACE';
  if (k === 'DEL') return 'DEL';
  if (k === 'SHIFT') return caps ? 'CAPS' : 'SHIFT';
  if (k === 'DONE') return 'DONE';
  if (k.length === 1 && /[A-Za-z]/.test(k)) return (shift || caps) ? k.toUpperCase() : k.toLowerCase();
  return k;
}
function ariaFor(k, lab) { return k === 'SPACE' ? 'Space' : k === 'DEL' ? 'Delete' : k === 'DONE' ? 'Done' : lab; }
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const escAttr = (s) => esc(s).replace(/"/g, '&quot;');

function refreshPreview() {
  if (!preview || !target) return;
  const v = target.value || '';
  const pw = isPasswordField(target);
  preview.textContent = pw && !reveal ? '•'.repeat(v.length) : v;
  const lab = root?.querySelector('#pk-lab');
  if (lab) lab.textContent = pw ? (reveal ? 'PASSWORD' : 'PASSWORD •') : 'PIRATE NAME';
}

function lockNative(on) {
  if (!target) return;
  if (on) {
    savedReadOnly = !!target.readOnly;
    savedMode = target.inputMode || '';
    savedType = target.type || '';
    target.readOnly = true;
    try { target.inputMode = 'none'; } catch {}
  } else {
    target.readOnly = savedReadOnly;
    try { target.inputMode = savedMode; } catch {}
    if (savedType && target.type !== savedType) {
      try { target.type = savedType; } catch {}
    }
  }
}

export function openPadKeyboard(el) {
  if (!el || !isPadKbField(el)) return false;
  if (!deps.padActive?.()) return false;
  if (typeof document === 'undefined') return false;
  if (!ensure()) return false;
  // Focusing a field and activating it with the pad can both open this layer.
  // Keep the original native-input snapshot until this session really closes.
  if (target === el && isOpen()) return true;
  if (target && target !== el) lockNative(false);
  target = el;
  page = 'abc';
  shift = !isPasswordField(el) && !(el.value || '');
  caps = false;
  reveal = (el.type || '') !== 'password' && isPasswordField(el) ? true : false;
  if (isPasswordField(el) && (el.type || '') === 'text') reveal = true;
  lockNative(true);
  root.setAttribute('aria-label', isPasswordField(el) ? 'Controller password keyboard' : 'Controller name keyboard');
  paint();
  root.classList.add('on');
  return true;
}

export function hidePadKeyboard(_why = '') {
  if (!root && !target) return;
  lockNative(false);
  root?.classList.remove('on');
  // Never retain a revealed password in the inactive preview.
  if (preview) preview.textContent = '';
  target = null;
  reveal = false;
  shift = false;
  caps = false;
}

function maxFor() {
  if (!target) return NAME_MAX;
  const m = +target.maxLength;
  if (m > 0) return m;
  return isPasswordField(target) ? PW_MAX : NAME_MAX;
}

function insert(ch) {
  if (!target || !ch) return;
  const mode = isPasswordField(target) ? 'password' : 'name';
  const start = target.selectionStart ?? target.value.length, end = target.selectionEnd ?? start;
  const r = applyInsert(target.value, start, end, ch, { max: maxFor(), mode });
  if (!r.ok) return;
  target.value = r.value;
  try { target.setSelectionRange(r.caret, r.caret); } catch {}
  target.dispatchEvent(new Event('input', { bubbles: true }));
  refreshPreview();
}

function backspace() {
  if (!target) return false;
  const v = target.value || '';
  let start = target.selectionStart ?? v.length, end = target.selectionEnd ?? start;
  if (start === end) {
    if (start <= 0) return false;
    start -= 1;
  }
  target.value = v.slice(0, start) + v.slice(end);
  try { target.setSelectionRange(start, start); } catch {}
  target.dispatchEvent(new Event('input', { bubbles: true }));
  refreshPreview();
  return true;
}

function confirm() {
  const el = target;
  if (el) el.dispatchEvent(new Event('change', { bubbles: true }));
  hidePadKeyboard('done');
  if (!el) return;
  const box = el.closest('#pvp-entry, #waves-entry, #acct-login, #profile, #gameover, #pvp-menu, .pe-card, form, .panel') || el.parentElement;
  const go = box?.querySelector?.('#pvp-entry-go, #we-go, #al-go, #pa-set, #pa-chg-go, #btn-save, #btn-again, button.pvp-btn, button.primary, button.big');
  try { go?.focus?.({ preventScroll: true }); } catch {}
}

function toggleReveal() {
  if (!target || !isPasswordField(target)) return;
  reveal = !reveal;
  const was = target.type;
  try { target.type = reveal ? 'text' : 'password'; } catch { target.type = was; }
  const eye = document.querySelector(`.acct-eye[data-for="${CSS.escape?.(target.id) || target.id}"]`);
  if (eye) { eye.textContent = reveal ? 'HIDE' : 'SHOW'; eye.setAttribute('aria-pressed', String(reveal)); }
  paint();
}

function press(k) {
  if (k === 'SHIFT') { if (caps) { caps = false; shift = false; } else { shift = !shift; } paint(); return; }
  if (k === '123') { page = '123'; paint(); return; }
  if (k === '#+=') { page = 'sym'; paint(); return; }
  if (k === 'ABC') { page = 'abc'; paint(); return; }
  if (k === 'DEL') { backspace(); return; }
  if (k === 'SPACE') { insert(' '); if (shift && !caps) { shift = false; paint(); } else refreshPreview(); return; }
  if (k === 'DONE') { confirm(); return; }
  if (k === 'SHOW') { toggleReveal(); return; }
  if (k.length === 1) {
    let ch = k;
    if (/[A-Za-z]/.test(ch)) ch = (shift || caps) ? ch.toUpperCase() : ch.toLowerCase();
    insert(ch);
    if (shift && !caps && /[A-Za-z]/.test(ch)) { shift = false; paint(); }
    else refreshPreview();
  }
}

export function padKbConsume(action) {
  if (!isOpen()) return false;
  if (action === 'B') { if (!backspace()) hidePadKeyboard('b'); return true; }
  if (action === 'X') { press('SPACE'); return true; }
  if (action === 'DONE' || action === 'Y' || action === 'START') { confirm(); return true; }
  if (action === 'LB') { press('SHIFT'); return true; }
  if (action === 'RB') { caps = !caps; if (caps) shift = false; paint(); return true; }
  if (action === 'VIEW') { toggleReveal(); return true; }
  if (action === 'A') return false;
  return false;
}

export function padKbIsLayer(el) { return !!(el && el.id === 'pad-kb' && isOpen()); }

// Test hook: drive keys without a pad (never used for passwords in logs).
export function padKbPress(k) { press(k); }
export function padKbTarget() { return target; }
