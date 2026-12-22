// Optional, silent loading films. No new WebGL context or dependency on the game loop.
(() => {
  const boot = document.getElementById('loading');
  if (!boot || !window.matchMedia || !window.MutationObserver) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 1100px), (pointer: coarse), (orientation: portrait)');
  const connection = navigator.connection;
  let film = null, owner = null, pending = 0, blocked = null;

  function stop() {
    if (pending) cancelAnimationFrame(pending);
    pending = 0;
    const v = film;
    film = owner = null;
    if (!v) return;
    v.onplaying = v.onerror = null;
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
    if (!shell || document.hidden || reduced.matches || connection?.saveData ||
        /^(slow-2g|2g|3g)$/.test(connection?.effectiveType) || blocked) return stop();
    if (owner === shell) return;
    stop();
    owner = shell;
    // Let the poster paint first. Very short loads never start a decoder.
    pending = requestAnimationFrame(() => {
      pending = 0;
      const art = shell.querySelector('.passage-art');
      if (!art) return stop();
      const v = film = document.createElement('video');
      const fallback = () => { if (film === v) { blocked = shell; stop(); } };
      try {
        if (!v.canPlayType('video/mp4; codecs="avc1.4D401F"')) return fallback();
        const scene = shell === boot ? 'sails' : 'harbor';
        v.defaultMuted = v.muted = v.playsInline = v.loop = true;
        v.setAttribute('muted', '');
        v.setAttribute('playsinline', '');
        v.setAttribute('aria-hidden', 'true');
        v.disablePictureInPicture = true;
        v.preload = 'none';
        v.onplaying = () => { if (film === v) v.classList.add('playing'); };
        v.onerror = fallback;
        v.src = 'assets/passage/' + scene + (compact.matches ? '-compact' : '-wide') + '.mp4';
        art.appendChild(v);
        v.play()?.catch(fallback);
      } catch { fallback(); }
    });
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
