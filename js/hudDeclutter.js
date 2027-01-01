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
  const captainVitalsEl=byId('captain-vitals'), captainHp=byId('captain-hp'), armor=byId('captain-armor');
  const captainHpLabel=byId('captain-hp-text'),armorLabel=byId('captain-armor-text');
  let lastVital = '', lastCaptain='', hullAria='', captainAria='', lastSpeed, lastSail, dropped;
  const nameAria=()=>name.setAttribute('aria-label','Open captain profile. '+hullAria+captainAria);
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
    hullAria=text+condition;nameAria();
  }
  function captainVitals(f) {
    if(!captainVitalsEl||!captainHp||!armor||!captainHpLabel||!armorLabel)return;
    if(captainVitalsEl.hidden!==!f)captainVitalsEl.hidden=!f;
    if(!f){if(lastCaptain){lastCaptain='';captainAria='';nameAria();}return;}
    const hpMax=Math.max(1,Math.ceil(f.maxHp)),hp=Math.max(0,Math.min(hpMax,Math.ceil(f.hp)));
    const armorMax=Math.max(1,Math.ceil(f.maxArmor||50)),shield=Math.max(0,Math.min(armorMax,Math.ceil(f.armor||0)));
    const paused=f.armorActive===false, key=[hp,hpMax,shield,armorMax,paused].join(':');
    if(lastCaptain===key)return;
    lastCaptain=key;
    captainHp.style.width=`${100*hp/hpMax}%`;armor.style.width=`${100*shield/armorMax}%`;
    captainHpLabel.textContent=`HP ${hp}/${hpMax}`;
    armorLabel.textContent=`Armor ${shield}/${armorMax}${paused?' · off':''}`;
    captainVitalsEl.dataset.armorPaused=String(paused);
    captainVitalsEl.dataset.hpLow=String(hp<=hpMax*.25);
    captainAria=`; Captain HP ${hp}/${hpMax}; Armor ${shield}/${armorMax}${paused?', inactive here':''}`;
    nameAria();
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
  return { health, helm, captainVitals };
}
