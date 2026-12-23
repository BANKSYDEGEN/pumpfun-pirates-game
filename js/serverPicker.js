// [backpack-pvp] BANKSY t1694u "Also give ability to choose own / new server": the Harbor SERVER SELECTOR.
//   public Harbor copies (pfp-harbor-1..60, migration 021/041/044 pvp_harbor 'copies'), + NEW PUBLIC SERVER (p_want_copy -1 = lowest
//   empty copy), PICK a copy (p_want_copy 1..60: joins when it has room and the Realtime budget allows), OWN / PRIVATE server codes
//   ([A-Za-z0-9]{2,12} -> prefix 'pfp-harbor-<code lower>': an isolated copy set your friends join with the same code), AUTO PUBLIC.
// Pure helpers on top (unit-tested); the modal is built lazily (no DOM at import). Every code / peer string goes through js/safe.js.
import { escHtml } from './safe.js';
import { onLanguageChange, tr } from './i18n.js';

export const SERVER_PICKER_ON = !(typeof location !== 'undefined' && /[?&]srvpick=0(&|$)/.test(location.search || ''));
export const PUBLIC_PREFIX = 'pfp-harbor';
export const MAX_COPY = 60;
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';           // no 0 / O / 1 / I
const RESERVED = new Set(['v1', 'v1sq', 'sq', 'test']);         // test-room / arena names (js/pvp.js ?pvproom)

/** 'k7-p9q!' -> 'K7P9Q'; '' when it can't be a code (2..12 letters / digits). */
export function cleanServerCode(s) {
  const c = String(s ?? '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12).toUpperCase();
  return c.length >= 2 && !RESERVED.has(c.toLowerCase()) ? c : '';
}
export const ownPrefix = (code) => { const c = cleanServerCode(code); return c ? `${PUBLIC_PREFIX}-${c.toLowerCase()}` : null; };
export function codeOfPrefix(prefix) { const m = /^pfp-harbor-([a-z0-9]{2,12})$/.exec(String(prefix || '')); return m ? m[1].toUpperCase() : ''; }
export function newServerCode(rand = Math.random) { let s = ''; for (let i = 0; i < 5; i++) s += CODE_ABC[Math.floor(rand() * CODE_ABC.length) % CODE_ABC.length]; return s; }
export const cleanCopy = (c) => { const n = Math.floor(Number(c)); return Number.isFinite(n) && n >= 1 && n <= MAX_COPY ? n : 0; };

/** The current-server pill text: 'HARBOR #1' | 'OWN · K7P9Q' | 'HARBOR · connecting'. */
export function serverLabel({ prefix = PUBLIC_PREFIX, copy = 0 } = {}) {
  const code = codeOfPrefix(prefix);
  if (code) return `OWN · ${code}`;
  return copy ? `HARBOR #${copy | 0}` : 'HARBOR · AUTO';
}
/** Rows for ACTIVE PUBLIC SERVERS from the RPC's [[copy, pirates], ...]. */
export function publicRows(copies = [], { cap = 8, cur = 0 } = {}) {
  const out = [];
  for (const r of Array.isArray(copies) ? copies : []) {
    const copy = cleanCopy(Array.isArray(r) ? r[0] : r?.copy), n = Math.max(0, Math.floor(Number(Array.isArray(r) ? r[1] : r?.n) || 0));
    if (!copy) continue;
    out.push({ copy, n, cap, full: n >= cap, here: copy === (cur | 0), text: `Harbor #${copy} · ${Math.min(n, 99)}/${cap} Pirates` });
  }
  return out.sort((a, b) => a.copy - b.copy).slice(0, MAX_COPY);
}
/**
 * What a switch asks the harbor for. kind: 'pick' (arg copy) | 'new' | 'own' (arg code) | 'create' | 'auto'.
 * -> { ok, prefix, wantCopy, code, label } | { ok:false, why }
 */
export function planSwitch(kind, arg, rand = Math.random) {
  if (kind === 'pick') { const c = cleanCopy(arg); return c ? { ok: true, prefix: PUBLIC_PREFIX, wantCopy: c, code: '', label: `HARBOR #${c}` } : { ok: false, why: 'pick a harbor 1-60' }; }
  if (kind === 'new') return { ok: true, prefix: PUBLIC_PREFIX, wantCopy: -1, code: '', label: 'NEW PUBLIC SERVER' };
  if (kind === 'auto') return { ok: true, prefix: PUBLIC_PREFIX, wantCopy: 0, code: '', label: 'AUTO PUBLIC' };
  if (kind === 'create' || kind === 'own') {
    const code = kind === 'create' ? newServerCode(rand) : cleanServerCode(arg);
    if (!code) return { ok: false, why: 'codes are 2-12 letters / numbers' };
    return { ok: true, prefix: ownPrefix(code), wantCopy: 1, code, label: `OWN · ${code}` };
  }
  return { ok: false, why: 'unknown' };
}

// Localize only owned UI messages. Raw provider explanations remain plain text.
const SWITCH_FALLBACK = 'Couldn’t switch servers. Try again.';
const COPY_FALLBACK = 'Clipboard unavailable. Copy the current server code manually below.';
const SWITCH_COPY = new Set([
  'codes are 2-12 letters / numbers', 'leave the queue first', 'leave the arena / spectate first',
  'shared harbors are off right now', 'bad server', 'pick a harbor 1-60', SWITCH_FALLBACK, COPY_FALLBACK,
]);
const refusalText = why => SWITCH_COPY.has(why) ? tr(why) : why;

const CSS = `
/* [v328] BANKSY t1736u: #srv-btn matches #pvp-harbor-spec ghost from frame 1 (style injected in mountButton, not only on open) */
#srv-btn{font:17px 'Just Another Hand',cursive;letter-spacing:.05em;padding:5px 12px 3px;border-radius:999px;border:1px solid rgba(255,205,119,0.45);background:rgba(14,14,14,0.72);color:#fff;cursor:pointer;margin:0;line-height:1.1;backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px)}
#srv-btn:hover,#srv-btn:focus-visible{border-color:var(--gold,#ffcd77);color:var(--gold,#ffcd77);background:rgba(26,15,7,0.88);outline:none}
#srv-btn.pad-focus{box-shadow:0 0 0 2px #000,0 0 0 4px var(--gold,#ffcd77)}
#pvp-harbor.ph-compact #srv-btn{display:inline-flex!important}/* [v339] hub modal: never hide Switch Server */
#srv-modal{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;box-sizing:border-box;
  background:#070f18bb;padding:calc(10px + var(--safe-t,0px)) calc(10px + var(--safe-r,0px)) calc(10px + var(--safe-b,0px)) calc(10px + var(--safe-l,0px));font:14px/1.35 var(--action-face)}
#srv-modal.on{display:flex}
html.hb-hub-open #srv-modal.on{z-index:201}
#srv-modal .sv-box{width:min(100%,530px);max-height:100%;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;
  background:var(--chrome-panel);border:1px solid var(--chrome-line);border-radius:16px;box-shadow:0 24px 72px #000b;color:var(--chrome-ink);padding:13px 16px}
#srv-modal h2{margin:0 0 7px;font:700 25px/1.1 var(--chrome-serif);color:var(--chrome-title);display:flex;align-items:center;gap:8px}
#srv-modal h2 button,#srv-modal button.sv{box-sizing:border-box;min-height:44px;border-radius:var(--action-radius);border:1px solid var(--action-line);
  background:var(--action-fill);color:var(--action-ink);font:750 13px/1.25 var(--action-face);padding:6px 10px;cursor:pointer}
#srv-modal h2 button{margin-left:auto;flex:0 0 44px;font-size:18px}
#srv-modal button:focus-visible,#srv-modal input:focus-visible{outline:2px solid var(--action-focus);outline-offset:-3px}
#srv-modal .sv-cur{display:inline-block;padding:4px 8px;border-radius:6px;border:1px solid var(--action-selected-line);color:var(--action-selected-ink);background:var(--action-selected);font-weight:750}
#srv-modal h3{margin:12px 0 5px;color:var(--chrome-caption);font-size:12px;letter-spacing:.08em}
#srv-modal .sv-row{display:flex;align-items:center;gap:8px;padding:5px 8px;margin:4px 0;border:1px solid var(--chrome-divider);border-radius:8px;background:var(--chrome-inset);overflow-wrap:anywhere}
#srv-modal .sv-row.here{border-color:var(--action-selected-line)}
#srv-modal .sv-row span{flex:1;min-width:0}
#srv-modal button.sv.big{width:100%;margin:6px 0}
#srv-modal button.sv:disabled{opacity:.55;cursor:default}
#srv-modal .sv-own{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
#srv-modal input{box-sizing:border-box;min-height:44px;max-width:100%;font:750 16px var(--action-face);text-transform:uppercase;width:136px;
  padding:5px 8px;border-radius:var(--action-radius);border:1px solid var(--action-line);background:var(--chrome-inset);color:var(--chrome-ink)}
#srv-modal .sv-feedback{position:sticky;top:0;z-index:1;margin:0;overflow-wrap:anywhere}
#srv-modal .sv-feedback:not(:empty){margin-bottom:7px;padding:8px;background:var(--chrome-inset);border:1px solid var(--chrome-divider);border-radius:8px;color:var(--chrome-title)}
#srv-modal .sv-note{font:13px/1.35 var(--action-face);color:var(--chrome-muted);margin:8px 0 0}
`;

/**
 * UI + glue. api: { info() -> { prefix, copy, copies, cap, wantCopy }, switchTo(plan) -> Promise<{ok, msg|why}>, toast(m) }
 */
export function createServerPicker(api) {
  let el = null, btn = null, styleEl = null, fr = null; // [v356 friends] fr = { rows() -> [{ n, label, ok, why }], join(name), open() } (set by js/dock/index.js)
  let lastRefusal = '', opener = null;
  let manualCopyCode = '', copyAttempt = 0;
  let directory=null,directoryState='idle',directoryGeneration=0;
  function localizePrivateJoin() {
    const input = el?.querySelector('[data-code]'), join = el?.querySelector('[data-join]');
    if (input) { input.setAttribute('aria-label', tr('Server code')); input.placeholder = tr('CODE'); }
    if (join) { const label = tr('Join code'); join.textContent = label === 'Join code' ? 'JOIN CODE' : label; }
    const status = el?.querySelector('.sv-feedback');
    if (status) status.textContent = refusalText(lastRefusal);
    const copyLabel = el?.querySelector('[data-copy-label]');
    if (copyLabel) copyLabel.textContent = tr('Current private server code');
  }
  function ensureStyle() {
    if (styleEl || typeof document === 'undefined') return;
    styleEl = document.createElement('style'); styleEl.id = 'srv-picker-css'; styleEl.textContent = CSS; document.head.appendChild(styleEl);
  }
  function ensure() {
    if (el || typeof document === 'undefined') return;
    ensureStyle();
    el = document.createElement('div'); el.id = 'srv-modal'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Choose server'); el.setAttribute('aria-modal', 'true');
    document.body.appendChild(el);
    onLanguageChange(localizePrivateJoin);
    for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'wheel']) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: ev !== 'keydown' });
    el.addEventListener('click', (e) => { if (e.target === el) close(); });
    el.addEventListener('keydown', (e) => {
      if (!el.classList.contains('on') || e.defaultPrevented) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab' || e.ctrlKey || e.altKey || e.metaKey) return;
      const items = [...el.querySelectorAll('button:not(:disabled), input:not(:disabled)')].filter(x => x.getClientRects().length);
      const current = items.indexOf(document.activeElement);
      const edge = e.shiftKey ? current <= 0 : current < 0 || current === items.length - 1;
      if (edge) {
        e.preventDefault();
        items[e.shiftKey ? items.length - 1 : 0]?.focus();
      }
    });
  }
  function mountButton() {
    if (!SERVER_PICKER_ON || btn || typeof document === 'undefined') return;
    ensureStyle(); // [v328] style BEFORE first paint — never wait for open()
    const host = document.querySelector('#pvp-harbor .ph-btns') || document.getElementById('pvp-harbor'); if (!host) return;
    btn = document.createElement('button'); btn.id = 'srv-btn'; btn.type = 'button'; btn.className = 'ghost'; btn.textContent = 'Switch / private servers'; btn.title = 'Choose / create a server';
    btn.addEventListener('click', (e) => { e.stopPropagation(); open(e.currentTarget); }); host.appendChild(btn);
  }
  function publicList(i) {
    // Current heartbeat copies belong to the current prefix AND protocol.
    // Never present a private code's copies as public destinations.
    const fallback=i.prefix===PUBLIC_PREFIX?i.copies:[];
    const rows=publicRows(directory?.copies??fallback,{cap:8,cur:i.prefix===PUBLIC_PREFIX?i.copy:0});
    const status=directoryState==='loading'?'Updating public harbors…':directoryState==='unavailable'?'Public harbor list unavailable.':!rows.length?'No other public harbors right now':'';
    return rows.map(r=>'<div class="sv-row'+(r.here?' here':'')+'"><span>'+escHtml(r.text)+(r.here?' · YOU':'')+'</span><button type="button" class="sv" data-pick="'+r.copy+'" '+(r.here||r.full?'disabled':'')+'>'+(r.here?'HERE':r.full?'FULL':'JOIN')+'</button></div>').join('')+(status?'<div class="sv-row"><span>'+escHtml(status)+'</span></div>':'');
  }
  function wirePublicList(host){
    host?.querySelectorAll('[data-pick]').forEach(b=>{b.onclick=()=>go(planSwitch('pick',b.dataset.pick));});
  }
  function repaintPublicList(){
    const host=el?.querySelector('[data-list]');if(!host)return;
    const selected=host.contains(document.activeElement)?document.activeElement?.getAttribute('data-pick'):null;
    host.innerHTML=publicList(api.info());wirePublicList(host);
    if(selected!==null){
      const target=[...host.querySelectorAll('[data-pick]')].find(b=>!b.disabled&&b.getAttribute('data-pick')===selected)||el.querySelector('[data-x]');
      target?.focus({preventScroll:true});
    }
  }
  function refreshPublicDirectory(){
    if(typeof api.readDirectory!=='function')return;
    const generation=++directoryGeneration;
    Promise.resolve().then(()=>api.readDirectory()).then(value=>{
      if(generation!==directoryGeneration||!el?.classList.contains('on'))return;
      directory=value?.ok===true&&Array.isArray(value.copies)?value:null;
      directoryState=directory?'ready':'unavailable';repaintPublicList();
    },()=>{
      if(generation!==directoryGeneration||!el?.classList.contains('on'))return;
      directory=null;directoryState='unavailable';repaintPublicList();
    });
  }
  function render() {
    ensure(); if (!el) return;
    const visible = el.classList.contains('on'), oldBox = visible ? el.querySelector('.sv-box') : null;
    const active = oldBox?.contains(document.activeElement) ? document.activeElement : null;
    const focusKey = ['data-x','data-fjoin','data-fopen','data-pick','data-new','data-create','data-code','data-join','data-copy','data-copy-value','data-auto']
      .find(key => active?.hasAttribute(key));
    const focusValue = focusKey ? active.getAttribute(focusKey) : null;
    const draft = oldBox?.querySelector('[data-code]'), oldManual = oldBox?.querySelector('[data-copy-value]');
    const previousCode = oldBox?.querySelector('[data-cur]')?.textContent;
    const oldScroll = oldBox?.scrollTop || 0;
    const i = api.info(), code = codeOfPrefix(i.prefix);
    if (visible && previousCode !== serverLabel(i)) copyAttempt++;
    if (manualCopyCode !== code) manualCopyCode = '';
    el.innerHTML = `<div class="sv-box"><h2>⚓ CHOOSE SERVER <button type="button" data-x aria-label="Close">✕</button></h2>
      <p class="sv-feedback" role="status" aria-atomic="true"></p>
      <div class="sv-cur" data-cur>${escHtml(serverLabel(i))}</div>
      ${friendsHtml()}
      <h3>ACTIVE PUBLIC SERVERS</h3>
      <div data-list>${publicList(i)}</div>
      <button type="button" class="sv big" data-new>+ NEW PUBLIC SERVER</button>
      <h3>OWN / PRIVATE SERVER</h3>
      <div class="sv-own"><button type="button" class="sv" data-create>CREATE OWN SERVER</button>
        <input data-code maxlength="12" placeholder="CODE" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Server code" value="${escHtml(code)}">
        <button type="button" class="sv" data-join>JOIN CODE</button><button type="button" class="sv" data-copy ${code ? '' : 'disabled'}>COPY CODE</button>
        <button type="button" class="sv" data-auto>AUTO PUBLIC</button></div>
      <div data-copy-fallback ${manualCopyCode ? '' : 'hidden'}><label><span data-copy-label>Current private server code</span> <input data-copy-value readonly data-pad-kb="0" value="${escHtml(code)}"></label></div>
      <p class="sv-note">Own servers are private harbors: share the code and your crew lands in the same copy (up to 8 pirates). Open-water ship PvP is on outside Safe Harbor.</p></div>`;
    lastRefusal = manualCopyCode ? COPY_FALLBACK : '';
    localizePrivateJoin();
    el.querySelector('[data-x]').onclick = close;
    el.querySelectorAll('[data-fjoin]').forEach((b) => { b.onclick = async () => { if (!fr) return; const r = await fr.join(b.dataset.fjoin); if (r?.ok) close(); else render(); }; });
    el.querySelector('[data-fopen]')?.addEventListener('click', () => fr?.open?.(() => el.classList.contains('on') ? el.querySelector('[data-fopen]') : null));
    wirePublicList(el.querySelector('[data-list]'));
    el.querySelector('[data-new]').onclick = () => go(planSwitch('new'));
    el.querySelector('[data-create]').onclick = () => go(planSwitch('create'));
    el.querySelector('[data-join]').onclick = (e) => {
      const input = el.querySelector('[data-code]');
      return go(planSwitch('own', input.value), { input, trigger: e.currentTarget });
    };
    el.querySelector('[data-auto]').onclick = () => go(planSwitch('auto'));
    el.querySelector('[data-copy]').onclick = copyCode;
    if (oldBox) {
      const box = el.querySelector('.sv-box'), input = box.querySelector('[data-code]');
      // Treat a roster redraw differently from an actual switch to another code.
      const sameServer = previousCode === box.querySelector('[data-cur]').textContent;
      if (draft && sameServer) input.value = draft.value;
      box.scrollTop = oldScroll;
      if (focusKey) {
        const same = [...box.querySelectorAll('[' + focusKey + ']')].find(c => !c.disabled && !c.closest('[hidden]') && c.getAttribute(focusKey) === focusValue);
        const target = same || box.querySelector('[data-x]');
        target.focus({ preventScroll: true });
        if (target === input && draft && sameServer) input.setSelectionRange(draft.selectionStart, draft.selectionEnd, draft.selectionDirection);
        if (target.hasAttribute('data-copy-value') && oldManual && sameServer)
          target.setSelectionRange(oldManual.selectionStart, oldManual.selectionEnd, oldManual.selectionDirection);
        const outer = box.getBoundingClientRect(), inner = target.getBoundingClientRect();
        const top = outer.top + box.clientTop, bottom = top + box.clientHeight;
        if (inner.top < top) box.scrollTop += inner.top - top;
        else if (inner.bottom > bottom) box.scrollTop += inner.bottom - bottom;
      }
    }
  }
  async function copyCode() {
    const code = codeOfPrefix(api.info().prefix);
    if (!code) return;
    const attempt = ++copyAttempt;
    let copied = false;
    try {
      const clipboard = navigator.clipboard;
      if (typeof clipboard?.writeText === 'function') { await clipboard.writeText(code); copied = true; }
    } catch {}
    // A completed clipboard request must still belong to this open server.
    if (attempt !== copyAttempt || !el?.classList.contains('on') || codeOfPrefix(api.info().prefix) !== code) return;
    const fallback = el.querySelector('[data-copy-fallback]'), field = el.querySelector('[data-copy-value]');
    if (copied) {
      manualCopyCode = '';
      if (lastRefusal === COPY_FALLBACK) { lastRefusal = ''; localizePrivateJoin(); }
      // Avoid discarding a focused manual selection while a retry completes.
      if (fallback && !fallback.contains(document.activeElement)) fallback.hidden = true;
      api.toast?.(`⚓ Code ${escHtml(code)} copied`); return;
    }
    if (!fallback || !field) return;
    manualCopyCode = code;
    fallback.hidden = false; field.value = code;
    lastRefusal = COPY_FALLBACK;
    localizePrivateJoin();
    // Do not overwrite or interrupt a different Join Code draft while copying.
    if (document.activeElement === el.querySelector('[data-copy]')) {
      field.focus({ preventScroll: true }); field.select();
      field.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }
  function friendsHtml() { // [v356 friends] FRIENDS ONLINE: one-tap JOIN onto a friend's server (+ open the Friends panel)
    if (!fr) return '';
    let rows = []; try { rows = (fr.rows?.() || []).slice(0, 12); } catch { rows = []; }
    return `<h3>👥 FRIENDS ONLINE</h3>${rows.length ? rows.map((r) => `<div class="sv-row${r.here ? ' here' : ''}"><span>${escHtml(r.n)} · ${escHtml(r.label)}</span><button type="button" class="sv" data-fjoin="${escHtml(r.n)}" ${r.ok ? '' : 'disabled'} title="${escHtml(r.why || '')}">${r.ok ? (r.kind === 'arena' ? 'QUEUE' : 'JOIN') : r.here ? 'HERE' : r.full ? 'FULL' : 'JOIN'}</button></div>`).join('') : '<div class="sv-row"><span>No friends online right now</span></div>'}
      <button type="button" class="sv big" data-fopen data-fr-open>👥 FRIENDS</button>`;
  }
  async function go(plan, retry = null) {
    const feedback = el?.classList.contains('on') ? el.querySelector('.sv-feedback') : null;
    if (feedback) { lastRefusal = ''; feedback.textContent = ''; }
    const refuse = (why) => {
      const source = String(why || SWITCH_FALLBACK), text = refusalText(source);
      if (!feedback) { api.toast?.(escHtml(text)); return; }
      if (!feedback.isConnected || !el.classList.contains('on')) return;
      lastRefusal = source; feedback.textContent = text;
      if (retry?.input?.isConnected && (document.activeElement === retry.trigger || document.activeElement === retry.input))
        retry.input.focus({ preventScroll: true });
    };
    if (!plan?.ok) { refuse(plan?.why); return plan; }
    let r;
    try { r = await api.switchTo(plan); }
    catch { r = { ok: false, why: SWITCH_FALLBACK }; }
    if (r?.ok) render();
    else refuse(r?.why);
    return r;
  }
  function open(trigger) {
    ensure(); if (!el || el.classList.contains('on')) return;
    const active = document.activeElement;
    opener = trigger || (active && active !== document.body ? active : btn);
    directory=null;directoryState=typeof api.readDirectory==='function'?'loading':'idle';
    render(); el.classList.add('on');
    el.querySelector('[data-x]')?.focus({ preventScroll: true });
    refreshPublicDirectory();
  }
  function close() {
    if (!el?.classList.contains('on')) return;
    const active = document.activeElement, returnFocus = el.contains(active) || active === document.body;
    el.classList.remove('on');directoryGeneration++;copyAttempt++;manualCopyCode='';
    if (returnFocus && opener?.isConnected && opener.getClientRects().length) opener.focus({ preventScroll: true });
    opener = null;
  }
  return {
    open, close, render, mountButton, go, setFriends: (h) => { fr = h || null; if (el?.classList.contains('on')) render(); },
    get isOpen() { return !!el?.classList.contains('on'); },
    pick: (copy) => go(planSwitch('pick', copy)), newServer: () => go(planSwitch('new')), create: () => go(planSwitch('create')),
    joinCode: (code) => go(planSwitch('own', code)), auto: () => go(planSwitch('auto')), info: () => ({ ...api.info(), label: serverLabel(api.info()) }),
  };
}
