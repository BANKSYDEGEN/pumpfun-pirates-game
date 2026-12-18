// PUMPFUN PIRATES · [easy-account] BANKSY t3081u-t3085u: zero-barrier saving.
// ENTER GAME never asks for a name or password (js/pvp.js gives a brand-new pirate a unique default name from the pirate list).
// PROFILE (tap the captain card) gets: CHANGE PIRATE NAME (server uniqueness check + claim), and the ACCOUNT password forms.
// Guests without a password: a small "NOT SAVED" pill on the captain card + a "Save your progress" callout at the top of PROFILE,
// and ONE small dismissible "Save your progress" pill, only after a milestone (1,000+ Booty, a shop purchase, a finished Storm Hunt
// or Battle Royale run) and only while in the Harbor / on the island / on an end screen, never on arrival or in a fight.
import { getSavedName, saveName } from './wallet.js';

const $ = (id) => document.getElementById(id), html = document.documentElement;
const A = () => window.PFP_ACCT, S = () => window.PFP_PVP_SAVE;
const OFF_KEY = 'pfp_save_nudge_off', MILE_KEY = 'pfp_save_milestone';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const vis = (el) => !!el && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none';
const guest = () => !!A() && !A().info();
const dismissed = () => lsGet(OFF_KEY) === '1';
const milestone = () => lsGet(MILE_KEY) === '1';
function toast(msg) {
  let t = $('copy-toast'); if (!t) { t = document.createElement('div'); t.id = 'copy-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 3600);
}
const guard = (el) => { for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'wheel', 'keydown', 'keyup']) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: ev !== 'keydown' }); };
const cleanTyped = (s) => Array.from(String(s ?? '')).filter((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) !== 127 && !('<>&"' + '`' + '\\').includes(c)).join('').trim().slice(0, 20);

// ---------- milestones ----------
let bought = false;
addEventListener('pfp-sold', () => { bought = true; });
function booty() { const raw = $('gold')?.textContent || '0'; const n = parseFloat(raw.replace(/[^0-9.]/g, '')) || 0; return /k/i.test(raw) ? n * 1000 : /m/i.test(raw) ? n * 1e6 : n; }
function hasProgress() {
  if (booty() > 0 || bought) return true;
  try { const d = JSON.parse(lsGet('pfp_pvp_save_v1') || 'null'); const p = d?.profiles?.device; if (p && ((p.gold | 0) > 0 || (p.skins?.owned?.length || 0) > 1)) return true; } catch {}
  return false;
}
function checkMilestone() {
  if (milestone()) return;
  if (booty() >= 1000 || bought || vis($('gameover')) || vis($('pvp-dead'))) lsSet(MILE_KEY, '1');
}

// ---------- captain card: NOT SAVED pill ----------
function badge() {
  const cap = $('captain'); if (!cap) return;
  const b = $('cap-notsaved');
  const on = guest() && !dismissed() && hasProgress() && vis($('hud')) && !html.classList.contains('pvp-spec');
  if (!on) { b?.remove(); return; }
  if (!b) { const n = document.createElement('span'); n.id = 'cap-notsaved'; n.textContent = 'NOT SAVED'; n.title = 'No password yet: tap your captain card (PROFILE) to save your progress'; cap.appendChild(n); }
}

// ---------- one small "Save your progress" pill ----------
let nudge = null, nudgeDone = false;
function safeSpot() { // Harbor / island / end screens only
  if (vis($('title'))) return false;
  if (vis($('gameover')) || vis($('pvp-dead'))) return true;
  if (!html.classList.contains('pvp-harbor')) return false; // arena / Storm Hunt at sea
  if ($('harbor-tut')?.classList.contains('on')) return false;
  if ($('profile') && !$('profile').classList.contains('hidden')) return false;
  for (const id of ['pvp-menu', 'shop', 'inv-panel', 'pause', 'acct-login', 'acct-setpw', 'island-shop']) if (vis($(id))) return false;
  return vis($('hud'));
}
function hideNudge() { nudge?.classList.remove('on'); }
function showNudge() {
  if (!nudge) {
    nudge = document.createElement('div'); nudge.id = 'save-nudge'; nudge.setAttribute('role', 'status');
    nudge.innerHTML = '<span class="sn-txt">💾 Save your progress</span><button type="button" class="sn-set">SET PASSWORD</button><button type="button" class="sn-x" aria-label="Dismiss">✕</button>';
    document.body.appendChild(nudge); guard(nudge);
    nudge.querySelector('.sn-set').onclick = () => { nudgeDone = true; hideNudge(); openSetPw(); };
    nudge.querySelector('.sn-x').onclick = () => { nudgeDone = true; lsSet(OFF_KEY, '1'); hideNudge(); badge(); };
  }
  nudge.classList.add('on');
}

// ---------- SET PASSWORD pop-up (single field, name pre-filled as username) ----------
let spw = null;
function openSetPw() {
  const name = getSavedName();
  if (!guest()) { toast('Your progress is already saved to your account.'); return; }
  if (!name) { toast('Your pirate name is still being picked. Try again in a moment.'); return; }
  if (!spw) {
    spw = document.createElement('div'); spw.id = 'acct-setpw'; spw.className = 'hidden'; spw.setAttribute('role', 'dialog'); spw.setAttribute('aria-modal', 'true');
    document.body.appendChild(spw); guard(spw);
    spw.addEventListener('pointerdown', (e) => { if (e.target === spw) closeSetPw(); });
    spw.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); closeSetPw(); } });
  }
  spw.innerHTML = '<form class="acct-card" novalidate><button type="button" class="faq-x sp-x" aria-label="Close">✕</button><h2>SAVE YOUR PROGRESS</h2>'
    + '<p class="acct-note">Set a password for <b class="acct-name">' + esc(name) + '</b>. Then LOG IN with it on any device.</p>'
    + '<input name="username" type="text" value="' + esc(name) + '" autocomplete="username" readonly tabindex="-1" aria-hidden="true" class="acct-user-hidden" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;border:0;padding:0">'
    + '<label class="acct-field"><span>PASSWORD (10+ characters)</span><span class="acct-pw"><input id="sp-pw" name="new-password" type="password" minlength="10" maxlength="72" autocomplete="new-password" spellcheck="false" autocapitalize="off" autocorrect="off"><button type="button" class="acct-eye" aria-label="Show password">SHOW</button></span></label>'
    + '<small class="acct-msg" id="sp-msg" role="alert"></small><button type="submit" class="pvp-btn big" id="sp-go">SAVE</button>'
    + "<p class=\"acct-note small\">No email, no recovery: if you forget it, it can't be reset.</p></form>";
  spw.querySelector('.sp-x').onclick = closeSetPw;
  spw.querySelector('.acct-eye').onclick = (e) => { e.preventDefault(); const i = $('sp-pw'); i.type = i.type === 'password' ? 'text' : 'password'; e.currentTarget.textContent = i.type === 'password' ? 'SHOW' : 'HIDE'; };
  spw.querySelector('form').onsubmit = async (e) => {
    e.preventDefault(); const b = $('sp-go'), m = $('sp-msg'), pw = $('sp-pw').value; if (b.disabled) return;
    if (pw.length < 10) { m.textContent = 'At least 10 characters.'; $('sp-pw').focus(); return; }
    b.disabled = true; b.textContent = 'SAVING…'; m.textContent = '';
    const r = await A().setPassword(pw, getSavedName());
    if (r?.ok) { m.style.color = '#9dffb0'; m.textContent = 'Saved ✓ Your password manager can keep it.'; b.textContent = 'SAVED ✓'; badge(); setTimeout(closeSetPw, 1400);
      try { const s = $('pf-acct'); if (s && $('profile') && !$('profile').classList.contains('hidden')) window.PFP_ACCT_UI?.renderProfile(s); renderProfileTop(); } catch {} }
    else { b.disabled = false; b.textContent = 'SAVE'; m.textContent = r?.taken ? 'That name belongs to another pirate. Change your name in PROFILE first.' : (r?.error || 'Could not reach the server.'); }
  };
  spw.classList.remove('hidden'); html.classList.add('acct-open');
  setTimeout(() => $('sp-pw')?.focus(), 60);
}
function closeSetPw() { if (!spw) return; spw.classList.add('hidden'); html.classList.remove('acct-open'); const i = $('sp-pw'); if (i) i.value = ''; }

// ---------- PROFILE: save callout + CHANGE PIRATE NAME ----------
function renderProfileTop(keepMsg = '') {
  const card = document.querySelector('#profile .pf-card'); if (!card) return;
  let co = $('pf-savecall');
  const on = guest() && !dismissed() && hasProgress();
  if (!on) co?.remove();
  else {
    if (!co) { co = document.createElement('div'); co.id = 'pf-savecall'; card.querySelector('.pf-head')?.after(co); }
    co.innerHTML = '<b>💾 Save your progress</b><span>No password yet: this pirate lives on this device only. Set one to keep it and play on any device.</span><div class="pf-row"><button type="button" class="pvp-btn" id="pf-savecall-go">SET PASSWORD</button><button type="button" class="ghost" id="pf-savecall-x">NOT NOW</button></div>';
    $('pf-savecall-go').onclick = () => openSetPw();
    $('pf-savecall-x').onclick = () => { lsSet(OFF_KEY, '1'); co.remove(); badge(); };
    co = $('pf-savecall');
  }
  let ns = $('pf-name-sec');
  const anchor = (on && co) || card.querySelector('.pf-head');
  if (!ns) { ns = document.createElement('section'); ns.className = 'pf-sec'; ns.id = 'pf-name-sec'; anchor?.after(ns); }
  else if (anchor && anchor.nextElementSibling !== ns) anchor.after(ns);
  const cur = getSavedName();
  ns.innerHTML = '<h4>PIRATE NAME</h4><form id="pf-name-f" class="pf-name-f" autocomplete="off"><input id="pf-name-in" name="pirate-name" type="text" maxlength="20" spellcheck="false" autocapitalize="words" enterkeyhint="done" value="' + esc(cur) + '" aria-label="Pirate name"><button type="submit" class="pvp-btn" id="pf-name-go">SAVE NAME</button></form><small id="pf-name-msg" class="pf-note" role="status"></small>';
  if (keepMsg) { $('pf-name-msg').textContent = keepMsg; $('pf-name-msg').classList.add('ok'); }
  $('pf-name-f').onsubmit = (e) => { e.preventDefault(); changeName(); };
}
async function changeName() {
  const inp = $('pf-name-in'), b = $('pf-name-go'), m = $('pf-name-msg'); if (!inp || b.disabled) return;
  const v = cleanTyped(inp.value), cur = getSavedName();
  const say = (t, ok) => { m.textContent = t; m.classList.toggle('ok', !!ok); };
  if (!v) { say('Type a pirate name.'); return; }
  if (v === cur) { say('That is already your name.', true); return; }
  b.disabled = true; b.textContent = 'CHECKING…'; say('');
  try {
    const free = S()?.checkName ? await S().checkName(v) : null;
    if (free === false) { say(A()?.takenByAccount?.(v) ? '"' + v + '" has a password and belongs to another pirate.' : '"' + v + '" is taken. Pick another.'); return; }
    const r = await S().renameEverywhere(v);
    if (r?.br && r.br.ok === false) { say(r.br.status === 409 ? '"' + v + '" is taken. Pick another.' : 'Could not reach the server. Try again.'); return; }
    const got = String(r?.br?.name || v).slice(0, 20);
    if (got.toLowerCase() !== v.toLowerCase()) { say('"' + v + '" is taken. Pick another.'); return; }
    saveName(got);
    try { const p = window.PFP?.pvp; if (p && 'name' in p) p.name = got; } catch {}
    const hud = $('captain-name')?.querySelector('.cn-name'); if (hud) hud.textContent = got.toUpperCase();
    if ($('pf-name')) $('pf-name').textContent = $('captain-name')?.textContent || got;
    const mn = $('pvp-name'); if (mn) mn.value = got;
    const s = $('pf-acct'); if (s) window.PFP_ACCT_UI?.renderProfile(s); // password forms pick up the new username
    renderProfileTop('Name changed to ' + got + ' ✓');
    toast('Name changed to ' + got);
  } catch (e) { say('Could not change the name. Try again.'); }
  finally { const bb = $('pf-name-go'); if (bb) { bb.disabled = false; bb.textContent = 'SAVE NAME'; } }
}

addEventListener('pfp-profile', (e) => { if (e.detail?.open) { try { renderProfileTop(); } catch (err) { console.warn('[easy-account] profile', err); } hideNudge(); } });
addEventListener('pfp-acct', () => { badge(); if (!guest()) hideNudge(); });

setInterval(() => {
  try {
    checkMilestone(); badge();
    if (nudgeDone || !guest() || dismissed() || !milestone()) { hideNudge(); return; }
    if (!safeSpot()) { hideNudge(); return; }
    showNudge();
  } catch {}
}, 1500);
window.PFP_EASY_ACCT = { openSetPw, changeName };
