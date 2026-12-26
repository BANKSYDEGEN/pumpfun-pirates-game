// Presentation only. Peer contact is a local trace, not a target's damage receipt.
const COPY = Object.freeze({
  bullseye: { label: 'BULLSEYE', symbol: '◎', cue: 'hit' },
  target: { label: 'TARGET HIT', symbol: '✓', cue: 'hit' },
  damage: {label:'HIT',symbol:'✕',cue:'damage'},
  high: {label:'HEADSHOT',symbol:'✦',cue:'high'},
  defeat: {label:'PILLY DOWN',symbol:'✦',cue:'defeat'},
  hit: { label: 'HIT', symbol: '✓', cue: 'hit' },
  ship: { label: 'HULL HIT', symbol: '✓', cue: 'hit' },
  captain: { label: 'CAPTAIN HIT', symbol: '✓', cue: 'hit' },
  contact: { label: 'LOCAL CONTACT', symbol: '◇', cue: 'contact' },
  // World-cover impacts are intentionally silent; keep backstop practice feedback.
  backstop: { label: 'BACKSTOP', symbol: '▥', cue: 'cover' },
  miss: { label: 'MISS', symbol: '○', cue: 'miss' },
});
export const isConfirmedFeedback = key => ['hit','damage','high','defeat'].includes(COPY[key]?.cue);

export function rifleFeedback(hit, { damage = 0, localShip = false, practiceOnly = false } = {}) {
  if (!hit) return practiceOnly ? 'miss' : null;
  if (hit.kind === 'cover') return hit.backstop ? 'backstop' : 'cover';
  if (hit.kind === 'target') return hit.off < 0.18 ? 'bullseye' : 'target';
  if (hit.kind === 'pve') return 'hit';
  if (hit.kind === 'pirate') return 'contact';
  if (hit.kind === 'captain' || hit.kind === 'ship') {
    if (!(damage > 0)) return null; // protected/unknown: do not advertise damage or mislabel as a miss
    return localShip ? hit.kind : 'contact';
  }
  return null;
}

export function meleeFeedback({ localHit, peerContact }) {
  return localHit ? 'hit' : peerContact ? 'contact' : null;
}

export function createCombatFeedback(doc, { schedule = setTimeout, cancel = clearTimeout } = {}) {
  let view, icon, label, timer;
  function clear() {
    if (timer !== undefined) cancel(timer);
    timer = undefined;
    if (view) { view.hidden = true; label.textContent = ''; }
  }
  function show(key,detail='') {
    clear();
    const copy = Object.hasOwn(COPY, key) ? COPY[key] : null;
    if (!copy) return;
    if (!view) {
      view = doc.createElement('div'); view.id = 'bt-impact';
      icon = doc.createElement('span'); icon.setAttribute('aria-hidden', 'true');
      label = doc.createElement('span'); label.setAttribute('role', 'status'); label.setAttribute('aria-atomic', 'true');
      view.append(icon, label); doc.body.append(view);
    }
    view.dataset.cue = copy.cue;
    icon.textContent = copy.symbol; view.hidden = false; label.textContent = copy.label+detail;
    timer = schedule(clear, copy.cue === 'contact' ? 650 : 850);
  }
  return { show, clear };
}

// Scope the receipt to the attack that caused it. World-space damage still
// lands on each victim when an older response arrives behind a newer shot.
export function pillyFeedback(view,confirm){
  let epoch=0;
  function begin(weapon){
    const token=++epoch;
    let count=0,downs=0;
    function report(event){
      if(token!==epoch)return;
      report.handled=true;
      if(event.pending){
        if(!count)view.clear();
        return;
      }
      if(!(event.amount>0))return;
      count++;
      if(event.dead)downs++;
      const key=downs?'defeat':event.high?'high':'damage';
      view.show(key,downs&&event.high?' · HEADSHOT':'');
      if(count===1||event.dead)confirm?.(weapon,event);
    }
    return report;
  }
  return {begin,reset:()=>{epoch++;view.clear();}};
}

// Compass angles run from world +Z toward +X. Store a shot's reverse ray,
// never a reference to a moving attacker or a screen-space clock position.
export function shotBearing(dx, dz) {
  if (!Number.isFinite(dx) || !Number.isFinite(dz) || !(dx || dz)) return null;
  return (Math.round(Math.atan2(dx, dz) * 180 / Math.PI) + 360) % 360;
}

export function receivedBearing(value, gun, from, target) {
  // A legacy peer has no bearing field. Its last attack kind is more
  // reliable than its current stance if it holstered right after firing.
  // A direction field alone cannot reclassify a sword hit as a gun hit.
  if (!gun) return null;
  if (value === undefined) return shotBearing(from.x - target.x, from.z - target.z);
  return Number.isInteger(value) && value >= 0 && value < 360 ? value : null;
}

const HOLD_MS = 320, FADE_MS = 780, MAX_ARCS = 4;
const arc = id => `<svg viewBox="-100 -100 200 200" width="100%" height="100%" focusable="false">
  <defs>
    <radialGradient id="bt-wash-${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="82">
      <stop offset=".64" stop-color="#ff1800" stop-opacity="0"/>
      <stop offset=".88" stop-color="#ff1800" stop-opacity=".32"/>
      <stop offset="1" stop-color="#ff1800" stop-opacity=".74"/>
    </radialGradient>
  </defs>
  <path fill="url(#bt-wash-${id})" d="M-45-67Q0-96 45-67Q0-29-45-67"/>
  <path fill="#550c09" fill-opacity=".65" stroke="#440600" stroke-opacity=".52" stroke-width="1.2" stroke-linejoin="round"
        d="M-45-67Q-28-81-7-82L0-91 7-82Q28-81 45-67Q0-76-45-67"/>
  <path fill="#ff281b" d="M-45-67Q-25-81-6-81L0-89 6-81Q25-81 45-67Q0-78-45-67"/>
  <path fill="#ff7050" d="M-34-73Q0-89 34-73Q0-83-34-73"/>
  <path fill="#fff4dc" d="M-19-78L-4-81 0-86 4-81 19-78Q0-81-19-78"/>
</svg>`;

// One small pool per battle. Allocate on the first accepted bullet only.
// Fade against the wall clock so a pause or a slow phone cannot prolong a hit.
export function createIncomingFire(doc) {
  const slots = [];
  let layer, active = false;
  function allocate() {
    if (!layer) {
      layer = doc.createElement('div');
      layer.id = 'bt-incoming';
      layer.setAttribute('aria-hidden', 'true');
      layer.style.cssText = 'position:fixed;left:50%;top:50%;width:clamp(194px,32vmin,368px);height:clamp(194px,32vmin,368px);transform:translate(-50%,-50%);z-index:9;pointer-events:none;user-select:none';
      doc.body.append(layer);
    }
    const el = doc.createElement('div');
    el.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    el.innerHTML = arc(slots.length);
    el.hidden = true;
    layer.append(el);
    const slot = { el, bearing: 0, at: -Infinity };
    slots.push(slot);
    return slot;
  }
  function hit(bearing, now = performance.now()) {
    if (!Number.isFinite(bearing) || bearing < 0 || bearing >= 360) return;
    let closest, oldest, gap = 32;
    for (const s of slots) {
      const apart = Math.abs(bearing - s.bearing);
      const distance = Math.min(apart, 360 - apart);
      if (now - s.at < HOLD_MS + FADE_MS && distance < gap) {
        closest = s;
        gap = distance;
      }
      if (!oldest || s.at < oldest.at) oldest = s;
    }
    const reuse = slots.length === MAX_ARCS || (oldest && now - oldest.at >= HOLD_MS + FADE_MS);
    const slot = closest || (reuse ? oldest : allocate());
    slot.bearing = bearing;
    slot.at = now;
    active = true;
  }
  function clear() {
    if (!active) return;
    for (const s of slots) { s.at = -Infinity; s.el.hidden = true; }
    active = false;
  }
  function present(forward, visible = true, now) {
    if (!active) return;
    if (!visible) return clear();
    now ??= performance.now();
    // Three.js looks down local -Z. For a world +Z view, -X is screen right.
    const yaw = Math.atan2(forward.x, forward.z) * 180 / Math.PI;
    active = false;
    for (const s of slots) {
      const age = now - s.at;
      if (age >= HOLD_MS + FADE_MS) {
        if (!s.el.hidden) s.el.hidden = true;
        continue;
      }
      const t = Math.max(0, (age - HOLD_MS) / FADE_MS);
      s.el.style.transform = 'rotate(' + (yaw - s.bearing) + 'deg)';
      s.el.style.opacity = 1 - t * t * (3 - 2 * t);
      if (s.el.hidden) s.el.hidden = false;
      active = true;
    }
  }
  return { hit, present, clear };
}
