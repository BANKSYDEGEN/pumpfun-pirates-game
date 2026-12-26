// Eight fixed quick-chat IDs. The speech bubble and pose are visual only.
// Live microphone audio and facial movement are managed separately by voice chat.
import { devHook } from './env.js'; // [security L] console/test hook: local dev servers only
import * as THREE from 'three';
import { isKey } from './keybinds.js';

export const EMOTES = [
  { t: 'Arr!', i: '🏴‍☠️' }, { t: 'Follow me!', i: '🧭' }, { t: 'Boss incoming!', i: '💀' }, { t: 'Need help!', i: '🆘' },
  { t: 'Attack!', i: '⚔️' }, { t: 'Retreat!', i: '🏳️' }, { t: 'GG', i: '🤝' }, { t: 'Yo ho ho!', i: '🍻' },
];
export const EMOTE_GAP = 2000; // ms between your own callouts (1 per 2 s)
export const validEmote = (e) => Number.isInteger(e) && e >= 0 && e < EMOTES.length;

const $ = (id) => document.getElementById(id);
const bubbles = new Map(); // ship -> { el, until }
const _v = new THREE.Vector3();
let K = null, last = -1e9, open = false, wheelOpener = null, crewPage=false;
const CREW_ORDERS=[{t:"Attack",i:"⚔",order:"attack"},{t:"Protect captain",i:"🛡",order:"protect"},{t:"Regroup",i:"⚓",order:"regroup"}];

export function showEmote(ship, e, { anchor = null } = {}) {
  if (!ship || !validEmote(e)) return false;
  let b = bubbles.get(ship);
  if (!b) { const el = document.createElement('div'); el.className = 'emote-bubble'; $('emote-bubbles')?.appendChild(el); b = { el }; bubbles.set(ship, b); }
  b.el.textContent = `${EMOTES[e].i} ${EMOTES[e].t}`; b.until = performance.now() + 3000; b.anchor = anchor;
  b.el.classList.remove('pop'); void b.el.offsetWidth; b.el.classList.add('pop');
  return true;
}
// your own pick: rate limit, pose, bubble, then K.send (pvp broadcast when in a room)
export function sendEmote(e) {
  if (!K || !validEmote(e)) return false;
  const pl = K.getPlayer(), now = performance.now();
  if (!K.canEmote() || !pl?.alive) return false;
  if (now - last < EMOTE_GAP) { flashWait(); return false; }
  last = now; const anchor = K.foot?.(e) || null; showEmote(pl, e, { anchor }); K.send?.(e); setWheel(false); return true;
}
function flashWait() { const b = $('btn-emote'); if (!b) return; b.classList.remove('wait'); void b.offsetWidth; b.classList.add('wait'); }

function setWheel(on) {
  const w = $('emote-wheel'), launcher = $('btn-emote');
  const wasOpen = open;
  open = !!on && !!K?.canEmote();
  if (!w) return;
  const ownedFocus = w.contains(document.activeElement);
  if (open && !wasOpen) wheelOpener = document.activeElement;
  w.classList.toggle('hidden', !open);
  launcher?.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open && !wasOpen) {crewPage=false;drawWheel(w);focusWheelItem(w, 0);}
  if (!open && wasOpen) {
    if (ownedFocus) {
      const back = wheelOpener?.isConnected && wheelOpener !== document.body ? wheelOpener : launcher;
      back?.focus({ preventScroll: true });
    }
    wheelOpener = null;
  }
}
function drawWheel(w){
 const crewAvailable=!!K?.crewAvailable?.(),items=crewPage?(K?.crewMenu?.()||CREW_ORDERS):EMOTES;
 w.innerHTML='<div class="ew-back"></div><div class="ew-ring">'+items.map((m,i)=>{
  const a=i/items.length*Math.PI*2-Math.PI/2;
  return '<button type="button" role="menuitem" class="ew-opt" data-padpos '+(crewPage?'data-order="'+m.order+'"':'data-e="'+i+'"')+' style="--x:'+Math.cos(a).toFixed(3)+';--y:'+Math.sin(a).toFixed(3)+'"><b>'+m.i+'</b><span>'+m.t+'</span><i>'+(i+1)+'</i></button>';
 }).join('')+(crewAvailable||crewPage?'<button type="button" class="ew-hub ew-page" data-padpos data-crew-tab role="menuitem" aria-label="'+(crewPage?'Quick chat':'Crew orders')+'">'+(crewPage?'QUICK<br>CHAT':'CREW<br>ORDERS')+'<small>C / △</small></button>':'<div class="ew-hub">QUICK<br>CHAT</div>')+'</div>';
}
function toggleCrewPage(w){
 if(!open||!crewPage&&!K?.crewAvailable?.())return false;
 crewPage=!crewPage;drawWheel(w);focusWheelItem(w,0);return true;
}
function activateWheel(o){
 if(o?.dataset.order){if(K?.crewOrder?.(o.dataset.order)){setWheel(false);return true;}return false;}
 return sendEmote(+o?.dataset.e);
}
function focusWheelItem(w, index) {
  const items = w.querySelectorAll('.ew-opt');
  items[(index + items.length) % items.length]?.focus({ preventScroll: true });
}
export const wheelOpen = () => open;

export function emoteTick() { // bubbles follow their ships (screen-space, above the mast tops)
  if (!bubbles.size || !K) return;
  const now = performance.now(), cam = K.camera;
  for (const [ship, b] of bubbles) {
    const a = b.anchor?.parent && b.anchor.visible !== false ? b.anchor : null; // [Raul emotes] on foot: over the pirate's head
    if (now > b.until || (!a && !ship.mesh?.parent) || ship.alive === false) { b.el.remove(); bubbles.delete(ship); continue; }
    if (a) { a.getWorldPosition(_v); _v.y += 2.45 * (a.scale?.y || 1); _v.project(cam); }
    else _v.set(ship.x ?? ship.mesh.position.x, (ship.mesh.position.y || 0) + 15 * (ship.mesh.scale?.y || 1), ship.z ?? ship.mesh.position.z).project(cam);
    const vis = _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1;
    b.el.style.display = vis ? 'block' : 'none'; if (!vis) continue;
    b.el.style.left = `${(_v.x * 0.5 + 0.5) * innerWidth}px`; b.el.style.top = `${(-_v.y * 0.5 + 0.5) * innerHeight}px`;
  }
}
export function clearEmotes() { for (const [, b] of bubbles) b.el.remove(); bubbles.clear(); setWheel(false); }

// K = { camera, getPlayer, canEmote: () => bool (playing, not spectating), send: (e) => void, foot?: (e) => on-foot pirate | null ([Raul emotes]) }
export function initEmotes(k) {
  K = k;
  const hud = $('hud') || document.body;
  if (!$('emote-bubbles')) { const d = document.createElement('div'); d.id = 'emote-bubbles'; document.body.appendChild(d); }
  const btn = document.createElement('button'); btn.id = 'btn-emote'; btn.type = 'button'; btn.title = 'Quick chat (T)'; btn.setAttribute('aria-label', 'Quick chat');
  btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-haspopup','menu'); btn.setAttribute('aria-controls','emote-wheel'); btn.innerHTML = '<span>💬</span>'; hud.appendChild(btn);
  const w = document.createElement('div'); w.id = 'emote-wheel'; w.className = 'hidden'; w.setAttribute('role', 'menu'); w.setAttribute('aria-label','Quick chat and crew orders');
  drawWheel(w);
  hud.appendChild(w);
  // the wheel eats its own pointer events so the phone camera spin / drag never sees them
  const stop = (ev) => { ev.stopPropagation(); };
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'wheel', 'contextmenu']) { w.addEventListener(t, stop); btn.addEventListener(t, stop); }
  btn.addEventListener('click', (ev) => { ev.preventDefault(); setWheel(!open); });
  w.addEventListener('click', (ev) => { const o = ev.target.closest('.ew-opt'); if (o) activateWheel(o); else if(ev.target.closest('[data-crew-tab]'))toggleCrewPage(w); else if (ev.target.classList.contains('ew-back')) setWheel(false); });
  addEventListener('keydown', (e) => {
    const tag = e.target?.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable || e.repeat) return;
    if (e.code === 'KeyT' && !isBound('KeyT')) { if (K.canEmote()) { e.preventDefault(); setWheel(!open); } return; }
    if (!open) return;
    if(e.code==='KeyC'&&toggleCrewPage(w)){e.preventDefault();e.stopImmediatePropagation();return;}
    const nav = { ArrowLeft:-1, ArrowUp:-1, ArrowRight:1, ArrowDown:1 };
    if (e.code === 'Tab' || e.code === 'Home' || e.code === 'End' || e.code in nav) {
      e.preventDefault(); e.stopImmediatePropagation();
      const items = [...w.querySelectorAll('.ew-opt')], current = items.indexOf(document.activeElement);
      const dir = e.code === 'Tab' ? (e.shiftKey ? -1 : 1) : nav[e.code];
      focusWheelItem(w, e.code === 'Home' ? 0 : e.code === 'End' ? items.length - 1 : current < 0 ? (dir > 0 ? 0 : items.length - 1) : current + dir);
      return;
    }
    const d = /^(Digit|Numpad)([1-8])$/.exec(e.code); if (d) { e.preventDefault(); e.stopImmediatePropagation(); activateWheel(w.querySelectorAll('.ew-opt')[+d[2]-1]); return; }
    if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); setWheel(false); }
  }, true);
}
const isBound = (code) => { try { return ['left', 'right', 'sailUp', 'sailDown', 'firePort', 'fireStar', 'anchor', 'camera', 'shop', 'menu', 'pause', 'sound', 'full', 'map', 'jump'].some(a => isKey(a, code)); } catch { return false; } };

devHook('PFP_EMOTE', { EMOTES, sendEmote, showEmote, setWheel, wheelOpen, get last() { return last; }, set last(v) { last = v; } }); // test hook
