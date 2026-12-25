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
