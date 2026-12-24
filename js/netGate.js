// [cache-queue] BANKSY t2486u "Do 4 and 5 rn" (capacity review fix 5): the JOIN GATE.
// When the shared servers answer "full", 429, 5xx or nothing at all, clients wait their turn with exponential backoff + jitter
// (about 6 s -> 12 -> 24 -> 48 -> 60 s, never more than 60 s unless the server's own Retry-After says longer, capped at 120 s)
// instead of retrying every few seconds, and the player sees a "SEAS ARE CROWDED" card with the next try time.
// The game never blocks on it: SAIL SOLO WHILE YOU WAIT folds the card into a small chip and the private harbor keeps playing.
// Nothing here invents data: the card only shows what the server said (full / busy / offline) and our own retry clock.
// [join-queue] BANKSY t2505u: the same card also shows a server-backed place in line when ENTER GAME is held on the title
// (source 'join', solo button hidden). The cap itself lives in one DB row (pvp_scale_config.world_cap).
import { devHook } from './env.js';
import { onLanguageChange, tr } from './i18n.js';
export const GATE = { base: 6000, max: 60000, jitter: 0.25, retryAfterMax: 120000, apiStreak: 3 };
export const isOverload = (status) => !status || status === 429 || status >= 500; // 0 / undefined = network error or CORS-less 5xx
// attempt 1 = 6 s ±25 %, doubling, clamped to [base/2, max]; a server Retry-After (seconds) wins when it is longer (<= 120 s)
export function backoffMs(attempt, { retryAfter = 0, rnd = Math.random, cfg = GATE } = {}) {
  const n = Math.max(1, attempt | 0), raw = Math.min(cfg.max, cfg.base * 2 ** (n - 1)), j = raw * cfg.jitter;
  let ms = Math.round(Math.min(cfg.max, Math.max(cfg.base / 2, raw - j + rnd() * 2 * j)));
  const ra = Number(retryAfter); if (Number.isFinite(ra) && ra > 0) ms = Math.max(ms, Math.min(cfg.retryAfterMax, Math.round(ra * 1000)));
  return ms;
}
export const retryAfterOf = (r) => { try { const v = r?.headers?.get?.('retry-after'); const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; } catch { return 0; } };
// What the card says, by reason. 'full' = every shared harbor copy / queue is taken (the server said so); 'busy' = 429 / 5xx;
// 'offline' = no answer at all.
export const GATE_TEXT = {
  full: { title: 'SEAS ARE CROWDED', body: "Every shared harbor is packed right now. You're sailing your own private harbor, and we'll seat you with other pirates as soon as a spot opens." },
  busy: { title: 'SEAS ARE CROWDED', body: "The servers are swamped with pirates. Your game keeps going, and we'll try again for you automatically." },
  offline: { title: 'SEAS ARE CROWDED', body: "We can't reach the servers right now. Your game keeps going, and we'll try again for you automatically." },
};
// place-in-line line for the card, only from what the server said (never an invented wait time)
const fill = (s, values, translate = tr) => translate(s).replace(/\{(\w+)\}/g, (_, k) => String(values[k]));
export function lineOf(v, translate = s => s) {
  const pos = v?.pos | 0, cap = v?.cap | 0, now = v?.in_world | 0;
  if (pos < 1 || !cap) return '';
  const slot = now ? fill(' ({current}/{cap} sailors in the world)', { current:now, cap }, translate) : '';
  return (pos === 1 ? translate("You're next in line") : fill("You're #{position} in line", { position:pos }, translate)) + slot;
}
// sources: 'harbor' (seat beat), 'lobby' (arena queue), 'api' (pvp edge function), 'join' (title-screen world cap).
// Only 'harbor' / 'lobby' / 'join' and an api failure streak of GATE.apiStreak show the card; a single failed call just backs off quietly.
export function createGate({ clock = () => Date.now(), rnd = Math.random, ui = null, cfg = GATE } = {}) {
  const src = new Map(); let shown = null, folded = null; // null follows the source default; explicit player choice wins
  const vis = () => { let best = null; for (const [k, s] of src) { if (!s.show) continue; if (!best || Number(s.compact) < Number(best.compact) || (s.compact === best.compact && s.until > best.until)) best = { k, ...s }; } return best; };
  const view = (v) => v && ({ reason: v.reason, until: v.until, attempt: v.n, source: v.k, folded: folded ?? v.compact, pos: v.pos | 0, cap: v.cap | 0, in_world: v.in_world | 0, ahead: v.ahead | 0, queue: v.queue | 0, solo: v.solo !== false });
  const sync = () => { const v = vis(); if (v) { ui?.show(view(v)); shown = v; } else if (shown) { ui?.hide(); shown = null; folded = null; } };
  return {
    // a failed / full answer: returns the wait (ms) before this source may ask again
    fail(k, { status = 0, full = false, retryAfter = 0, quiet = false, startup = false, duringPlay = false, pos = 0, cap = 0, in_world = 0, ahead = 0, queue = 0, solo } = {}) {
      const s = src.get(k) || { n: 0, until: 0 }; s.n++; const ms = backoffMs(s.n, { retryAfter, rnd, cfg });
      s.until = clock() + ms; s.reason = full ? 'full' : status ? 'busy' : 'offline'; s.show = !quiet && (k !== 'api' || s.n >= cfg.apiStreak);
      // The world was already admitted: a single transient first heartbeat should not take input away.
      // Retry timing and all explicit server responses stay the same.
      s.compact = k === 'harbor' && s.reason === 'offline' && (duringPlay || (startup && s.n === 1));
      s.pos = pos | 0; s.cap = cap | 0; s.in_world = in_world | 0; s.ahead = ahead | 0; s.queue = queue | 0; s.solo = solo !== false;
      src.set(k, s); sync(); return ms;
    },
    ok(k) { if (!src.has(k)) return; src.delete(k); sync(); },
    mute(k) { const s = src.get(k); if (s?.show) { s.show = false; sync(); } }, // stopped asking (left the harbor / hidden tab): hide the card, KEEP the backoff

    wait(k) { const s = src.get(k); return s ? Math.max(0, s.until - clock()) : 0; },
    attempts(k) { return src.get(k)?.n | 0; },
    retryNow(k) { const s = src.get(k); if (s) { s.until = Math.min(s.until, clock()); } }, // the TRY NOW button (the caller rate-limits it)
    fold(v = true) { folded = !!v; sync(); },
    get folded() { return folded ?? !!vis()?.compact; },
    get visible() { return vis(); },
  };
}

// one HTTP call through the gate: a background POLL asked while source k waits fails at once without a request (e.status 503,
// e.gated); anything else still goes out. 429 / 5xx / no answer -> fail(k) (backoff); any other answer -> ok(k).
export async function gateCall(gate, k, poll, doFetch, { keepalive = false, signal } = {}) {
  if (poll && gate.wait(k) > 0) { const e = new Error('seas are crowded · try again soon'); e.status = 503; e.gated = true; throw e; }
  let r; try { r = await doFetch(); } catch (e) { if (!keepalive&&!signal?.aborted) gate.fail(k); throw e; }
  if(signal?.aborted)throw new DOMException('Request stopped','AbortError');
  if (isOverload(r.status)) gate.fail(k, { status: r.status, retryAfter: retryAfterOf(r) }); else gate.ok(k);
  return r;
}

// ---------------- the card (DOM only; all delays and requests live in the gate/callers) ----------------
function makeUi(doc, remaining) {
  let el = null, chip = null, timer = 0, cur = null, prior = null, refs, last = '';
  const listeners = new Set();
  const focus = (node) => node?.isConnected && node.focus({ preventScroll: true });
  const actions = () => [refs.solo,refs.now,refs.cancel].filter(button=>!button.hidden);
  const put = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  const paint = () => {
    if (!cur) return;
    const s = Math.ceil(remaining(cur.source) / 1000);
    const time = s ? fill('{seconds}s', { seconds:s }) : tr('Retry due');
    put(refs.next, time);
    put(refs.chipTime, time);
    const status = [refs.reason.textContent + '.', tr('Attempt') + ': ' + cur.attempt + '.', refs.pos.hidden ? '' : refs.pos.textContent, s ? '' : tr('Ready to retry.')].filter(Boolean).join(' ');
    if (status !== last) { last = status; put(refs.live, status); }
  };
  const emit = (action) => { for (const f of listeners) f(action); paint(); };
  const build = () => {
    if (el) return;
    el = doc.createElement('div'); el.id = 'seas-crowded'; el.className = 'hidden';
    el.setAttribute('translate', 'no');
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'sc-title'); el.setAttribute('aria-describedby', 'sc-description');
    el.innerHTML = `<div class="sc-card">
      <header class="sc-header"><span class="sc-mark"><img class="sc-skull" src="assets/skull_transparent.png" alt="" draggable="false"></span><div>
        <span class="sc-kicker" data-gate-copy="Harbor connection">Harbor connection</span><h2 id="sc-title" class="sc-title" data-gate-copy="Seas are crowded">Seas are crowded</h2>
      </div></header>
      <div class="sc-status"><span aria-hidden="true"></span><span class="sc-reason"></span></div>
      <p id="sc-description" class="sc-body"></p><p class="sc-pos" hidden></p>
      <dl class="sc-metrics"><div class="sc-wait"><dt data-gate-copy="Next retry">Next retry</dt><dd class="sc-next"></dd></div>
        <div class="sc-attempt"><dt data-gate-copy="Attempt">Attempt</dt><dd class="sc-try"></dd></div></dl>
      <p class="sc-help" data-gate-copy="Retrying automatically.">Retrying automatically.</p><p class="sc-live" role="status" aria-atomic="true"></p>
      <div class="sc-btns"><button type="button" class="sc-solo" data-gate-copy="Sail Solo While You Wait">Sail Solo While You Wait</button><button type="button" class="sc-now" data-gate-copy="Try Now">Try Now</button><button type="button" class="sc-cancel" hidden data-gate-copy="Cancel">Cancel</button></div>
    </div>`;
    chip = doc.createElement('button'); chip.type = 'button'; chip.id = 'seas-crowded-chip'; chip.className = 'hidden';
    chip.setAttribute('translate', 'no');
    chip.setAttribute('aria-label', 'Show Harbor retry status'); chip.setAttribute('aria-haspopup', 'dialog');
    chip.setAttribute('aria-controls', el.id);
    chip.innerHTML = '<span>Harbor retry</span><b></b>';
    refs = Object.fromEntries(['reason','body','pos','next','try','live','solo','now','cancel'].map(k => [k, el.querySelector('.sc-' + k)]));
    refs.chipTime = chip.querySelector('b');
    refs.solo.onclick = () => emit('fold');
    refs.now.onclick = () => emit('now');
    refs.cancel.onclick = () => emit('cancelJoin');
    chip.onclick = () => emit('unfold');
    // Stay in the visible dialog. Do not let a Tab scroll/pointer target fall through to the game.
    el.addEventListener('keydown', (e) => {
      if(e.key==='Escape'&&!refs.cancel.hidden){e.preventDefault();e.stopPropagation();emit('cancelJoin');return;}
      if (e.key !== 'Tab') return;
      const list = actions(), i = list.indexOf(doc.activeElement);
      e.preventDefault();
      focus(list[(i < 0 ? (e.shiftKey ? list.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + list.length) % list.length)]);
    });
    (doc.body || doc.documentElement).append(el, chip);
    onLanguageChange(() => { if (cur) { copy(cur); paint(); } });
  };
  const copy = (v) => {
    for (const node of el.querySelectorAll('[data-gate-copy]')) put(node, tr(node.dataset.gateCopy));
    put(chip.querySelector('span'), tr('Harbor retry'));
    chip.setAttribute('aria-label', tr('Show Harbor retry status'));
    const tx = GATE_TEXT[v.reason] || GATE_TEXT.busy;
    const harborOffline = v.source === 'harbor' && v.reason === 'offline';
    put(el.querySelector('.sc-title'), tr(harborOffline ? 'Connection unavailable' : 'Seas are crowded'));
    put(refs.reason, tr(v.reason === 'full' ? (v.source === 'join' ? 'World at capacity' : 'Shared harbors full') :
      v.reason === 'offline' ? 'Connection unavailable' : 'Servers busy'));
    put(refs.body,tr(v.source==='join'
      ? v.reason==='full'?"The world is at capacity right now. Hold your place here and you’ll enter automatically when a spot opens."
        : v.reason==='offline'?"The Harbor didn’t answer. Stay here to retry automatically, or cancel."
        :"The Harbor is busy. Stay here to retry automatically, or cancel."
      : tx.body));
    const line = lineOf(v, tr);
    refs.pos.hidden = !line;
    put(refs.pos, line);
    put(refs.try, String(v.attempt));
  };
  return {
    show(v) {
      build();
      const wasOpen = cur && !cur.folded, previous = doc.activeElement;
      if (!cur) prior = previous;
      cur = v;
      copy(v);
      refs.solo.hidden = v.solo === false;
      refs.cancel.hidden=v.source!=='join';
      el.classList.toggle('hidden', !!v.folded); chip.classList.toggle('hidden', !v.folded);
      if (!v.folded && (!wasOpen || (previous === refs.solo && refs.solo.hidden))) focus(actions()[0]);
      if (!v.folded && previous===refs.cancel && refs.cancel.hidden)focus(actions()[0]);
      if (v.folded && wasOpen && el.contains(previous)) focus(chip);
      paint();
      if (!timer) timer = setInterval(paint, 500);
    },
    hide() {
      const hadFocus = el?.contains(doc.activeElement) || doc.activeElement === chip;
      cur = null; last = '';
      el?.classList.add('hidden'); chip?.classList.add('hidden'); clearInterval(timer); timer = 0;
      if (hadFocus) focus(prior);
      prior = null;
    },
    on(f) { listeners.add(f); },
  };
}
const doc = globalThis.document;
const ui = doc ? makeUi(doc, (source) => netGate.wait(source)) : null;
export const netGate = createGate({ ui });
const gateHooks = new Set();
export const onGate = (f) => { gateHooks.add(f); return () => gateHooks.delete(f); };
// TRY NOW: at most once every 5 s, and only for the sources that are waiting; callers poll netGate.wait() each tick anyway.
let tryNowAt = 0;
ui?.on((what) => {
  if (what === 'fold') netGate.fold(true); else if (what === 'unfold') netGate.fold(false);
  else if (what === 'now') { if(Date.now()-tryNowAt<=5000)return;tryNowAt = Date.now(); for (const k of ['harbor', 'lobby', 'api', 'join']) netGate.retryNow(k); }
  for (const f of gateHooks) try { f(what); } catch {}
});
devHook('PFP_NET_GATE', netGate); // dev servers only (QA / screenshots): PFP_NET_GATE.fail('harbor', { full: true })
