// [v103] ported from Timothy c3c09f1 (timothy/ui-overhaul): BANKSY "the top-left player card is not clickable".
// PUMPFUN PIRATES · [ui overhaul] PROFILE panel (BANKSY: "Move the read only sign in the profile page" + "Get to that by clicking
// on your info top left"). Opened by a TAP / CLICK on the captain card (top left: name, avatar, HP). A drag that starts on the
// card still orbits the camera (the card keeps pointer-events: none; this module only watches the pointer, never blocks it).
// Holds what used to sit in the home screen's WAVES pop-up:
//   WALLET LABEL  the typed Solana address (read-only: a label for airdrops + your Waves scores; never signs, never boosts)
//   SAVE PROGRESS the read-only wallet sign-in (signs a free message) that saves Waves progress to the wallet
//   LINK WALLET   Battle Royale: the signed link (BR save + the holder 2× boost), the same button as the 🏴 menu's
//   ACCOUNT       [v106] SET PASSWORD for your name / LOG IN on another device / CHANGE PASSWORD / LOG OUT (js/accountUi.js)
// The nodes are MOVED, not copied: main.js / pvp.js keep their element references, listeners and flows. Crypto-free portal builds
// (itch.io / Newgrounds): main.js has already removed the wallet nodes there, and the crypto sections stay hidden.
import { devHook } from './env.js'; // [security L] console/test hook: local dev servers only
import { ON_PORTAL } from './config.js';
import { bindProgressBoard, refreshProfileProgress } from './accountProgressHud.js';
import {deviceXp} from './deviceXp.js';
import { readPlayerProgress,invApi,captureInventoryOwner } from './pvpSave.js';
import {sharedLevelAura,bindLevelAuraProfile} from './dock/levelAura.js';
import { bindSkinChoice } from './onfoot/skinChoice.js';
import { isValidSolanaAddress, shortWallet, getSavedWallet, saveWallet } from './wallet.js';

const $ = (id) => document.getElementById(id), html = document.documentElement;
let root = null, pausedByUs = false, returnFocus = null;
let refreshSkins,refreshAuras;
const focusable = (el) => [...el.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], summary, [tabindex="0"]')]
  .filter(n => n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden');
function trapTab(e, el) {
  if (e.defaultPrevented || e.key !== 'Tab') return;
  const controls = focusable(el), first = controls[0], last = controls.at(-1);
  if (!first) { e.preventDefault(); return; }
  if ((!controls.includes(document.activeElement)) || (e.shiftKey ? document.activeElement === first : document.activeElement === last)) {
    e.preventDefault(); (e.shiftKey ? last : first).focus();
  }
}
const G = () => window.PFP?.game;
const isBR = () => G()?.mode === 'pvp' && !!window.PFP?.pvp;

function build() {
  root = document.createElement('div'); root.id = 'profile'; root.className = 'hidden'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-labelledby', 'pf-title'); root.setAttribute('aria-modal', 'true');
  root.innerHTML = `<div class="pf-card">
    <header class="pf-top">
      <div class="pf-head"><img id="pf-img" alt=""><div class="pf-who"><h2 id="pf-title">Captain profile</h2><b id="pf-name"></b><small id="pf-mode"></small></div></div>
      <button id="pf-x" class="faq-x profile-x" type="button" aria-label="Close profile">✕</button>
    </header>
    <dl id="pf-stats" aria-label="Captain stats"></dl>
    ${!ON_PORTAL ? `<section class="pf-xp" id="pf-account-xp" aria-labelledby="pf-account-xp-title">
      <div class="pf-xp-head"><h3 id="pf-account-xp-title" tabindex="-1">Account progression</h3></div>
      <div class="pf-xp-score"><strong data-level>Level —</strong><small data-total></small></div>
      <progress class="pf-progress" aria-label="Account XP toward next level" max="100" value="0" hidden></progress>
      <div class="pf-xp-detail" data-account-stats hidden></div>
      <div class="pf-xp-detail" data-prestige-bonus hidden>Silver aura unlocked</div>
      <div class="pf-xp-detail" data-detail role="status">Checking account XP…</div>
      <div class="pf-xp-detail" data-practice-xp hidden></div>
      <details data-xp-board hidden><summary>Lifetime XP leaderboard</summary><p data-board-status role="status"></p><ol data-board-list></ol></details>
    </section>
    <section class="pf-xp" id="pf-level-auras" aria-labelledby="pf-level-aura-title">
      <div class="pf-xp-head"><h3 id="pf-level-aura-title">Level auras · every 50 levels</h3><small>Cosmetic</small></div>
      <p class="pf-xp-detail" data-level-aura-note role="status">Checking signed account level…</p>
      <label class="pf-aura-choice">Aura level <input type="number" inputmode="numeric" min="50" max="50" step="50" value="50" data-level-aura-input disabled></label>
      <span class="pf-aura-preview" data-level-aura-preview>Choose an unlocked tier</span>
      <small class="pf-xp-detail">A private admin aura preview stays separate. Turn it off to see the equipped level aura.</small>
      <div class="pf-aura-actions"><button type="button" class="pvp-btn" data-level-aura-equip disabled>Equip level aura</button>
      <button type="button" class="pvp-btn" data-level-aura-auto disabled>Automatic / legacy</button></div>
    </section>
    <section class="pf-xp" id="pf-foot-skins" aria-labelledby="pf-skins-title">
      <div class="pf-xp-head"><h3 id="pf-skins-title">On-foot skin</h3><small>This session</small></div>
      <div class="pf-skin-row" role="group" aria-labelledby="pf-skins-title">
        <button type="button" data-foot-skin="pirate" aria-pressed="true">Pirate<small>Equipped</small></button>
        <button type="button" data-foot-skin="skeleton" aria-pressed="false" disabled>Skeleton<small>Prestige 1</small></button>
        <button type="button" data-foot-skin="pilly" aria-pressed="false" disabled>Pilly<small>500 Pilly kills</small></button>
      </div>
      <div class="pf-xp-detail" data-skin-note role="status" hidden></div>
    </section>` : ''}
    <section class="pf-sec pf-br" id="pf-brmenu"><button id="pf-brmenu-btn" type="button" class="pvp-btn">SCOREBOARD &amp; SKINS</button></section>
    <div id="pf-private" aria-label="Optional profile settings">
      <section class="pf-group">
        <button type="button" class="pf-disclosure" id="pf-account-toggle" aria-expanded="false" aria-controls="pf-account-panel">
          <span>Account &amp; security</span><small id="pf-account-status"></small></button>
        <div id="pf-account-panel" class="pf-private-body" hidden>
          <section class="pf-sec" id="pf-acct"></section></div>
      </section>
      <section class="pf-group pf-crypto" id="pf-wallet-group">
        <button type="button" class="pf-disclosure" id="pf-wallet-toggle" aria-expanded="false" aria-controls="pf-wallet-panel">
          <span>Wallet options</span><small id="pf-wallet-status"></small></button>
        <div id="pf-wallet-panel" class="pf-private-body" hidden>
          <section class="pf-sec" id="pf-label"><p class="pf-note">The public address is a leaderboard label. It does not sign or give a boost.</p></section>
          <section class="pf-sec pf-waves" id="pf-save"><h4>Sign in to save Storm Hunt progress</h4>
            <p class="pf-note">Signs a message, not a transaction.</p></section>
          <section class="pf-sec pf-br" id="pf-boost"><h4>Link wallet to Battle Royale</h4>
            <p class="pf-note">Saves progress with a signed message. Eligible $SUNK / $AHOY holders get 2× Booty.</p>
            <button id="pf-link" type="button" class="pvp-btn">LINK WALLET</button><small id="pf-link-state" class="pf-note"></small></section>
        </div>
      </section>
    </div>
    <div id="pf-goal-anchor" hidden></div>
  </div>`;
  document.body.appendChild(root);
  if (!ON_PORTAL) {
    refreshSkins = bindSkinChoice($('pf-foot-skins'), readPlayerProgress, isProfileOpen);
    const levelAura=sharedLevelAura({read:readPlayerProgress,capture:captureInventoryOwner,call:b=>invApi('level_aura_preference_v1',b)});
    refreshAuras=bindLevelAuraProfile($('pf-level-auras'),levelAura,isProfileOpen);
    const style = document.createElement('style');
    style.textContent = `#profile .pf-xp{display:grid;gap:6px;text-align:left;padding:11px 13px;margin:9px 0 4px;border:1px solid #8a6a39;border-radius:12px;background:linear-gradient(132deg,rgba(143,101,42,.25),rgba(19,21,25,.72));color:#fff0d2}
#profile .pf-aura-choice{display:flex;align-items:center;gap:10px;font:600 13px/1.3 system-ui,sans-serif;color:#ffe8b7}
#profile .pf-aura-choice input{min-height:44px;min-width:0;max-width:140px;width:100%;font:700 16px/1.2 system-ui,sans-serif;color:#fff2d2;background:#261e14;border:1px solid #a98452;border-radius:7px;padding:7px}
#profile .pf-aura-preview{font:700 13px/1.4 system-ui,sans-serif;overflow-wrap:anywhere}
#profile .pf-aura-actions{display:flex;gap:7px;flex-wrap:wrap}
#profile .pf-aura-actions button{min-height:44px;font:600 12px/1.3 system-ui,sans-serif;letter-spacing:0;flex:1}
#profile .pf-skin-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
#profile .pf-skin-row button{margin:0;min-height:50px;min-width:0;padding:6px 2px;cursor:pointer;letter-spacing:normal;text-transform:none;border:1px solid #9c7950;border-radius:8px;box-shadow:none;background:#32271b;color:#fff0ca;font:700 13px/1.3 system-ui,sans-serif;overflow-wrap:anywhere}
#profile .pf-skin-row button[aria-pressed=true]{background:#ffd17a;border-color:#ffd17a;color:#281a0a}
#profile .pf-skin-row button:disabled{opacity:1;cursor:default;color:#dac8ad;border-color:#65513a;background:#221c17}
#profile .pf-skin-row small,#profile #pf-foot-skins .pf-xp-head small{display:block;font:500 11px/1.4 system-ui,sans-serif}
#profile .pf-xp-head,#profile .pf-xp-score{display:flex;align-items:baseline;justify-content:space-between;gap:6px;flex-wrap:wrap}
#profile .pf-xp h3{font:600 13px/1.25 system-ui,sans-serif;color:#ffe8b7;margin:0}
#profile .pf-xp-head>span{font:700 10px/1.2 system-ui,sans-serif;letter-spacing:.08em;background:#49371f;border-radius:4px;padding:3px 5px;color:#ffdc9e}
#profile [data-prestige-offer] .pvp-btn{min-height:44px;margin:4px 5px 0 0}
#profile [data-prestige-confirm]{padding:8px 0 1px}
#profile [data-prestige-confirm] p{margin:2px 0 7px;font:500 13px/1.45 system-ui,sans-serif}
#profile .pf-xp-score strong{font:700 24px/1.05 system-ui,sans-serif;color:#fff0ca}
#profile .pf-xp-score small,#profile .pf-xp-detail{font:400 12px/1.35 system-ui,sans-serif;color:#e3cda3}
 #profile .pf-progress{width:100%;height:7px;border:0;border-radius:9px;overflow:hidden;appearance:none;-webkit-appearance:none;background:#3d3427;accent-color:#ffd17a}
#profile [data-xp-board] summary{box-sizing:border-box;padding:13px 0;min-height:44px;font:600 12px/1.4 system-ui,sans-serif;cursor:pointer}
#profile [data-xp-board] p,#profile [data-xp-board] li{font:400 12px/1.4 system-ui,sans-serif;margin:4px 0;overflow-wrap:anywhere}
#profile [data-xp-board] ol{list-style:none;padding:0;margin:0}
#profile .pf-progress[hidden]{display:none} #profile .pf-progress::-webkit-progress-bar{background:#3d3427} #profile .pf-progress::-webkit-progress-value{background:#ffd17a} #profile .pf-progress::-moz-progress-bar{background:#ffd17a}`;
    document.head.appendChild(style);
  }
  // the moved nodes (home WAVES pop-up -> profile)
  const lab = $('we-addr')?.closest('label'), msg = $('we-addr-msg'), row = document.querySelector('#waves-entry .wallet-row'), note = $('wallet-note');
  if (lab) {
    const label = lab.querySelector('span'); if (label) label.textContent = 'Public Solana address (optional)';
    $('pf-label').append(lab, msg || '');
  } if (row) $('pf-save').append(row); if (note) $('pf-save').append(note);
  if (!lab) $('pf-label').remove(); if (!row) $('pf-save').remove();
  if (ON_PORTAL) root.querySelectorAll('.pf-crypto').forEach(n => n.remove());
  for (const kind of ['account', 'wallet']) {
    const button = $('pf-' + kind + '-toggle'), panel = $('pf-' + kind + '-panel');
    if (!button || !panel) continue;
    button.addEventListener('click', () => {
      panel.hidden = !panel.hidden;
      button.setAttribute('aria-expanded', String(!panel.hidden));
      paintPrivateStatus();
    });
  }
  addEventListener('pfp-acct', () => { if (isProfileOpen()) paintPrivateStatus(); });
  const chip = $('wallet-chip');
  if (chip && typeof MutationObserver === 'function') new MutationObserver(() => {
    if (isProfileOpen() && !isBR()) paintPrivateStatus();
  }).observe(chip, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true, characterData: true });
  // the WAVES pop-up points here instead (website only)
  // [v115] BANKSY: mode entry screens ask for a name only; the wallet is added in this profile (no hint line on the entry)
  const a = $('we-addr');
  if (a) a.addEventListener('change', () => { // the label is saved here too (the WAVES pop-up used to save it on SET SAIL)
    const v = a.value.trim(); if (v && !isValidSolanaAddress(v)) return;
    saveWallet(v); const g = G(); if (g) g.wallet = v; if ($('wallet-short')) $('wallet-short').textContent = shortWallet(v);
    if (v) try { window.PFP_PVP_WALLET?.(v); } catch (e) { console.warn('[wallet]', e); } }); // [v115] the BR server copy (was the harbor entry's field)
  $('pf-x').onclick = closeProfile;
  root.addEventListener('pointerdown', (e) => { if (e.target === root) closeProfile(); });
  for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'wheel']) root.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  root.addEventListener('keydown', (e) => { trapTab(e, root); e.stopPropagation(); }); // typing an address never steers / fires
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && isProfileOpen() && !['acct-login', 'acct-setpw'].some(id => $(id) && !$(id).classList.contains('hidden'))) {
    e.stopImmediatePropagation(); e.preventDefault(); closeProfile();
  } }, true);
  if ($('pf-brmenu-btn')) $('pf-brmenu-btn').onclick = () => { if (!isBR()) return; closeProfile(); if ($('pause') && !$('pause').classList.contains('hidden')) $('btn-resume')?.click(); setTimeout(() => window.PFP.pvp.toggleMenu?.(true), 0); }; // [v112] the BR menu (name, scoreboard, skins) left ⚙ settings
  if ($('pf-link')) $('pf-link').onclick = () => { if (!isBR()) return; window.PFP.pvp.renderMenu?.(); $('pvp-wallet')?.click();
    clearInterval(renderBR.t); let n = 0; renderBR.t = setInterval(() => { renderBR(); if (++n > 240 || !isProfileOpen()) clearInterval(renderBR.t); }, 500); };
}
function paintPrivateStatus() {
  const account = $('pf-account-status'), wallet = $('pf-wallet-status');
  if (account) account.textContent = window.PFP_ACCT?.info?.() ? 'Signed in' : 'Device save';
  if (!wallet) return;
  const linked = isBR() ? window.PFP_PVP_SAVE?.walletSession?.()?.wallet : !$('wallet-chip')?.classList.contains('hidden') && $('wc-addr')?.textContent?.trim();
  wallet.textContent = linked ? (isBR() ? shortWallet(linked) : linked) : 'Optional';
}
function renderBR() {
  const s = window.PFP_PVP_SAVE?.walletSession?.(), w = s?.wallet; paintPrivateStatus();
  $('pf-link').textContent = w ? 'DISCONNECT' : 'LINK WALLET';
  $('pf-link-state').textContent = w ? `Linked: ${shortWallet(w)}` : window.PFP_ACCT?.info() ? 'Not linked · progress saved to your account' : (document.getElementById('pvp-wallet-state')?.textContent || 'Not linked · progress saved on this device'); // [v106]
}
export const isProfileOpen = () => !!root && !root.classList.contains('hidden');
export function openProfile() {
  if (isProfileOpen()) return;
  if (!root) build();
  returnFocus = document.activeElement;
  const g = G(); root.classList.toggle('br', isBR()); root.classList.toggle('waves', !isBR());
  const photo = $('captain-img')?.getAttribute('src');
  if (photo) $('pf-img').src = photo; else $('pf-img').removeAttribute('src');
  $('pf-name').textContent = $('captain-name')?.querySelector('.cn-name')?.textContent || $('captain-name')?.textContent || 'Captain';
  $('pf-mode').textContent = isBR() ? 'Battle Royale' : 'Storm Hunt';
  const stats = isBR() ? [['gold', 'Booty']] : [['score', 'Score'], ['wave', 'Wave'], ['gold', 'Booty'], ['sunk', 'Ships sunk']];
  $('pf-stats').replaceChildren(...stats.flatMap(([id, label]) => {
    const value = $(id)?.textContent?.trim(); if (!value) return [];
    const tile = document.createElement('div'), term = document.createElement('dt'), number = document.createElement('dd');
    term.textContent = label; number.textContent = value; tile.append(term, number); return [tile];
  }));
  $('pf-prest')?.remove(); // no prestige badge; historical gear/aura remain owned
  const a = $('we-addr'); if (a) { a.value = getSavedWallet() || g?.wallet || ''; a.dispatchEvent(new Event('input')); }
  for (const button of root.querySelectorAll('.pf-disclosure')) {
    button.setAttribute('aria-expanded', 'false');
    const panel = $(button.getAttribute('aria-controls')); if (panel) panel.hidden = true;
  }
  paintPrivateStatus();
  if (isBR() && $('pf-link')) renderBR();
  try { window.PFP_ACCT_UI?.renderProfile($('pf-acct')); } catch (e) { console.warn('[account] profile', e); }
  if (g && g.mode !== 'pvp' && g.state === 'playing') { g.state = 'paused'; pausedByUs = true; } // Waves pauses underneath (like ⚙); Battle Royale keeps going
  root.classList.remove('hidden'); html.classList.add('ui-profile');
  bindProgressBoard($('pf-account-xp'));
  const practice=root.querySelector('[data-practice-xp]'),local=deviceXp.status();
  if(practice){practice.hidden=!(local.available&&local.xp>0);practice.textContent=practice.hidden?'':'Device practice only · Level '+local.level.toLocaleString('en-US')+' · '+local.xp.toLocaleString('en-US')+' XP · '+local.remaining.toLocaleString('en-US')+' to next level (not account XP)';}
  void refreshProfileProgress($('pf-account-xp'));
  void refreshSkins?.();void refreshAuras?.();
  root.querySelector('.pf-card').scrollTop = 0;
  $('pf-x').focus({ preventScroll: true });
  try { dispatchEvent(new CustomEvent('pfp-profile', { detail: { open: true } })); } catch {}
}
export function closeProfile() {
  if (!isProfileOpen()) return; root.classList.add('hidden'); html.classList.remove('ui-profile');
  clearInterval(renderBR.t);
  root.querySelector('[data-prestige-confirm]')?.setAttribute('hidden', '');
  const g = G(); if (pausedByUs && g && g.state === 'paused' && $('pause')?.classList.contains('hidden')) g.state = 'playing'; pausedByUs = false;
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true }); returnFocus = null;
  try { dispatchEvent(new CustomEvent('pfp-profile', { detail: { open: false } })); } catch {}
}

// ---------- the captain card as the entry point: tap / click opens, drag still orbits ----------
const capRect = () => { const c = $('captain'); if (!c || $('hud')?.classList.contains('hidden') || html.classList.contains('pvp-spec') || html.classList.contains('ctl-edit')) return null;
  const r = c.getBoundingClientRect(); return r.width ? r : null; };
const inside = (r, x, y) => r && x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4;
let down = null, hover = false;
function setHover(on) { if (on === hover) return; hover = on; html.classList.toggle('ui-cap-hover', on); const cv = $('game'); if (cv) cv.style.cursor = on ? 'pointer' : ''; }
addEventListener('pointerdown', (e) => {
  if (isProfileOpen() || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) { down = null; return; }
  const top = document.elementFromPoint(e.clientX, e.clientY); if (top && top.closest('button, input, a, .overlay:not(.hidden), #pvp-menu, #shop, #emote-wheel, #hud-top, #hud-gold')) { down = null; return; }
  down = inside(capRect(), e.clientX, e.clientY) ? { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId } : null;
  if (down) { html.classList.add('ui-cap-press'); setTimeout(() => html.classList.remove('ui-cap-press'), 180); }
}, { capture: true, passive: true });
addEventListener('pointermove', (e) => {
  if (down && e.pointerId === down.id && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) down = null; // a drag: the camera has it
  if (e.pointerType === 'mouse') setHover(!isProfileOpen() && inside(capRect(), e.clientX, e.clientY));
}, { capture: true, passive: true });
addEventListener('pointerup', (e) => {
  const d = down; down = null; if (!d || e.pointerId !== d.id) return;
  if (performance.now() - d.t < 600 && Math.hypot(e.clientX - d.x, e.clientY - d.y) <= 10 && inside(capRect(), e.clientX, e.clientY)) { setHover(false); openProfile(); }
}, { capture: true, passive: true });
addEventListener('pointercancel', () => { down = null; }, { capture: true, passive: true });

// build once the page (main.js, portal.js) has set itself up, so the moved nodes and the portal removals are final
const boot = () => setTimeout(() => {
  if (!root) build();
  $('captain')?.addEventListener('keydown', e => {
    if (e.target !== $('captain') || (e.key !== 'Enter' && e.code !== 'Space')) return;
    e.preventDefault(); e.stopPropagation(); if (!e.repeat) openProfile();
  });
  $('btn-set-profile')?.addEventListener('click', openProfile);
  $('pause')?.addEventListener('keydown', e => trapTab(e, $('pause')));
}, 0);
if (document.readyState === 'complete') boot(); else addEventListener('load', boot, { once: true });
devHook('PFP_PROFILE', { openProfile, closeProfile, isProfileOpen });
