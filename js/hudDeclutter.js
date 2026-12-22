// [v350] A hint belongs to the start of a voyage, not the entire voyage.
// Independent of the renderer so timing and input dismissal can be tested.
export function createGameplayHint(root, now = () => performance.now()) {
  let startedAt = null, dismissed = false;
  function fade() { dismissed = true; root.classList.add('pfp-hint-faded'); }
  return {
    update(state) {
      if (state === 'title' || state === 'over') {
        startedAt = null; dismissed = false; root.classList.remove('pfp-hint-faded');
      } else if (state === 'playing') {
        if (startedAt === null) startedAt = now();
        if (!dismissed && now() - startedAt >= 4500) fade();
      }
    },
    input(state) { if (state === 'playing') fade(); },
  };
}

// Bind once. No timers or new frame loop. Update only when a displayed value
// changes, including while the game is paused or a ship is being repaired.
export function createVoyageHud(byId) {
  const anchor = byId('anchor'), speed = byId('knots'), sail = byId('sail-level');
  const vital = byId('vital'), meter = byId('player-hp').parentElement;
  const name = byId('captain');
  let lastVital = '', lastSpeed, lastSail, dropped;
  function health(hp, maxHp, onFoot, repairing) {
    const max = Math.max(1, Math.ceil(maxHp));
    const now = Math.max(0, Math.min(max, Math.ceil(hp)));
    const text = (onFoot ? 'HP ' : 'Hull ') + now + '/' + max;
    const state = repairing ? 'repair' : hp <= maxHp * .25 ? 'low' : 'ok';
    if (lastVital === text + state) return;
    lastVital = text + state;
    vital.textContent = text;
    meter.dataset.state = state;
    const condition = state === 'low' ? ', critical' : repairing ? (onFoot ? ', healing' : ', repairing') : '';
    name.setAttribute('aria-label', 'Open captain profile. ' + text + condition);
  }
  function cannon(side) {
    const button = byId('fire-' + side);
    const bar = button.querySelector('.cd'), label = button.querySelector('.load-state');
    let lastTime = -1, lastWidth = -1;
    return (seconds, duration, locked) => {
      const remaining = locked ? -2 : Math.ceil(Math.max(0, seconds) * 10);
      const width = locked || !(duration > 0) ? 0 : Math.round(Math.max(0, Math.min(1, seconds / duration)) * 100);
      if (width !== lastWidth) {
        bar.style.width = width + '%';
        lastWidth = width;
      }
      if (remaining === lastTime) return;
      const status = locked ? 'Locked' : remaining ? (remaining / 10).toFixed(1) + 's' : 'Ready';
      label.textContent = status;
      button.classList.toggle('ready', remaining === 0);
      button.classList.toggle('secured', locked);
      button.setAttribute('aria-disabled', String(remaining !== 0));
      button.setAttribute('aria-label', 'Fire ' + (side === 'port' ? 'port' : 'starboard') + ' broadside, ' + status);
      lastTime = remaining;
    };
  }
  const port = cannon('port'), star = cannon('star');
  function helm(ship, locked) {
    if (dropped !== !!ship.anchor) {
      dropped = !!ship.anchor;
      anchor.classList.toggle('on', dropped);
      anchor.setAttribute('aria-pressed', String(dropped));
      anchor.setAttribute('aria-label', dropped ? 'Raise anchor' : 'Drop anchor');
    }
    if (lastSail !== ship.sail) {
      lastSail = ship.sail;
      sail.textContent = String(ship.sail);
    }
    const tenths = Math.round(ship.speed * 12);
    if (lastSpeed !== tenths) {
      lastSpeed = tenths;
      speed.textContent = (tenths / 10).toFixed(1) + ' kn';
    }
    port(ship.cd.port, ship.reload, locked);
    star(ship.cd.star, ship.reload, locked);
  }
  return { health, helm };
}
