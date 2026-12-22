// Optional, silent loading films. No new WebGL context or dependency on the game loop.
(() => {
  const boot = document.getElementById('loading');
  if (!boot || !window.matchMedia || !window.MutationObserver) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const handheld = matchMedia('(pointer: coarse), (orientation: portrait)');
  const connection = navigator.connection;
  let film = null, owner = null, blocked = null;

  function stop() {
    const v = film;
    film = owner = null;
    if (!v) return;
    v.onplaying = v.onwaiting = v.onpause = v.onerror = v.onloadeddata = null;
    v.pause();
    v.removeAttribute('src');
    v.load();
    v.remove();
  }
  function sync() {
    const dock = document.getElementById('dk-cover');
    const shell = !boot.classList.contains('hidden') && !boot.querySelector('.panel:not(:empty)') ? boot
      : dock && !dock.classList.contains('hidden') && dock.getAttribute('aria-hidden') === 'false' &&
        !dock.querySelector('button:not([hidden])') ? dock : null;
    if (blocked !== shell) blocked = null;
    const compact = handheld.matches || innerWidth * Math.min(devicePixelRatio || 1, 2) <= 1100 ||
      /^3g$/.test(connection?.effectiveType);
    if (shell) shell.dataset.passageQuality = compact ? 'compact' : 'wide';
    // Reduced-motion and data-saving preferences still win. 3G can play the
    // compact film; a moving CSS poster remains even on 2G or failed autoplay.
    if (!shell || document.hidden || globalThis.__pfpPosterOnly || reduced.matches || connection?.saveData ||
        /^(slow-2g|2g)$/.test(connection?.effectiveType) || blocked) return stop();
    if (owner === shell) return;
    stop();
    const art = shell.querySelector('.passage-art');
    if (!art) return;
    owner = shell;
    const v = film = document.createElement('video');
    const scene = shell === boot ? 'sails' : 'harbor';
    const options = [];
    if (v.canPlayType('video/mp4')) options.push('assets/passage/' + scene + (compact ? '-compact' : '-wide') + '.mp4');
    if (v.canPlayType('video/webm; codecs="vp9"')) options.push('assets/passage/' + scene + '-compact.webm');
    let candidate = 0, retried = false;
    const active = () => film === v;
    const fallback = () => {
      if (!active()) return;
      v.classList.remove('playing');
      if (++candidate < options.length) return start();
      blocked = shell; stop();
    };
    const play = () => {
      if (!active()) return;
      try {
        const p = v.play();
        p?.catch(() => {
          if (!active()) return;
          // A transient early play rejection may recover once media data arrives.
          if (v.readyState >= 2 && !retried) {
            retried = true;
            setTimeout(play, 0);
          } else if (retried || v.error) fallback();
        });
      } catch { fallback(); }
    };
    function start() {
      if (!active()) return;
      retried = false;
      v.src = options[candidate];
      play();
    }
    try {
      if (!options.length) { blocked = shell; return stop(); }
      v.defaultMuted = v.muted = v.playsInline = v.loop = v.autoplay = true;
      v.setAttribute('muted', '');
      v.setAttribute('playsinline', '');
      v.setAttribute('aria-hidden', 'true');
      v.disablePictureInPicture = true;
      v.preload = 'auto';
      v.onplaying = () => { if (active()) v.classList.add('playing'); };
      v.onwaiting = v.onpause = () => { if (active()) v.classList.remove('playing'); };
      v.onloadeddata = () => { if (active() && v.paused && !retried) { retried = true; play(); } };
      v.onerror = fallback;
      art.appendChild(v);
      start();
    } catch { fallback(); }
  }
  const observer = new MutationObserver(sync);
  observer.observe(boot, {attributes:true, attributeFilter:['class']});
  const panel = boot.querySelector('.panel');
  if (panel) observer.observe(panel, {childList:true});
  document.addEventListener('pfp:passage', sync);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', sync);
  if (reduced.addEventListener) reduced.addEventListener('change', sync);
  else reduced.addListener?.(sync);
  connection?.addEventListener?.('change', sync);
  sync();
})();
