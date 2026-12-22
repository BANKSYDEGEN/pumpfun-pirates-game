// One optional, silent montage for the DOM title and real arrival cover.
// No video request on boot; media availability never controls game readiness.
(() => {
  const root = document.documentElement;
  const shell = document.getElementById('arrival-montage');
  const art = shell?.querySelector('.arrival-reel');
  if (!art || !window.matchMedia || !window.MutationObserver) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const handheld = matchMedia('(pointer: coarse), (orientation: portrait)');
  const connection = navigator.connection;
  let film = null, blocked = false, pending = 0, stage = '';
  function compact() {
    return handheld.matches || innerWidth * Math.min(devicePixelRatio || 1, 2) <= 1100 ||
      connection?.effectiveType === '3g';
  }
  function cancelPending() {
    if (pending) clearTimeout(pending);
    pending = 0;
  }
  function stop() {
    cancelPending();
    const v = film; film = null;
    if (!v) return;
    v.onplaying = v.onwaiting = v.onpause = v.onerror = v.onloadeddata = null;
    v.pause();
    v.removeAttribute('src');
    v.load();
    v.remove();
  }
  const allowed = () => !document.hidden && !globalThis.__pfpPosterOnly &&
    !reduced.matches && !connection?.saveData && !/^(slow-2g|2g)$/.test(connection?.effectiveType || '');
  function start() {
    if (stage !== 'title' || !allowed() || film || blocked) return;
    const v = film = document.createElement('video');
    const options = [];
    if (v.canPlayType('video/mp4')) options.push('assets/passage/montage-' + (compact() ? 'compact' : 'wide') + '.mp4');
    if (v.canPlayType('video/webm; codecs="vp9"')) options.push('assets/passage/montage-compact.webm');
    let candidate = 0, loadSeq = 0;
    const active = () => film === v && stage !== 'warp';
    const fallback = (seq, err) => {
      if (!active() || seq !== loadSeq) return;
      if (err?.name === 'NotAllowedError') { blocked = true; return stop(); }
      v.classList.remove('playing');
      if (++candidate < options.length) return load();
      blocked = true; stop();
    };
    function load() {
      if (!active()) return;
      const seq = ++loadSeq;
      v.onerror = () => fallback(seq);
      v.src = options[candidate];
      try { v.play()?.catch(err => fallback(seq, err)); } catch (err) { fallback(seq, err); }
    }
    try {
      if (!options.length) { blocked = true; return stop(); }
      v.defaultMuted = v.muted = v.playsInline = v.loop = v.autoplay = true;
      v.setAttribute('muted', '');
      v.setAttribute('playsinline', '');
      v.setAttribute('aria-hidden', 'true');
      v.setAttribute('fetchpriority', 'low');
      v.disablePictureInPicture = true;
      v.preload = 'metadata';
      v.onplaying = () => { if (active()) v.classList.add('playing'); };
      v.onwaiting = v.onpause = () => { if (active()) v.classList.remove('playing'); };
      art.appendChild(v);
      load();
    } catch (err) { fallback(loadSeq, err); }
  }
  function sync() {
    stage = root.dataset.arrival || 'off';
    if (!allowed() || stage === 'off' || stage === 'boot' || stage === 'failed') return stop();
    if (stage === 'warp') {
      cancelPending();
      // Freeze the last decoded frame through the 260 ms dissolve; 'off'
      // removes the decoder and source immediately after. No restart here.
      film?.pause();
      return;
    }
    if (stage !== 'title') {
      cancelPending();
      // Compact/phone decoding must not compete with the initial world upload.
      // Leave the same poster visible. Desktop may keep its one running reel.
      if (compact()) stop();
      return;
    }
    if (film || pending || blocked) return;
    shell.dataset.passageQuality = compact() ? 'compact' : 'wide';
    // Give immediate Enter clicks and the main document first priority.
    pending = setTimeout(() => { pending = 0; start(); }, 450);
  }
  new MutationObserver(sync).observe(root, {attributes:true, attributeFilter:['data-arrival']});
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', sync);
  if (reduced.addEventListener) reduced.addEventListener('change', sync);
  else reduced.addListener?.(sync);
  connection?.addEventListener?.('change', sync);
  sync();
})();
