// One optional, silent montage for the DOM title and real arrival cover.
// No video request on boot; media availability never controls game readiness.
(() => {
  const root = document.documentElement;
  const shell = document.getElementById('arrival-montage');
  const art = shell?.querySelector('.arrival-reel');
  if (!art || !window.matchMedia || !window.MutationObserver) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const handheld = matchMedia('(pointer: coarse), (orientation: portrait)');
  const portrait = matchMedia('(orientation: portrait)');
  const connection = navigator.connection;
  let film = null, blocked = false, pending = 0, stage = '';
  let stallTimer = 0, waiting = false;
  const JOIN_STALL_MS = 1500;
  const slowLink=()=>connection?.effectiveType==='3g'||(connection?.downlink>0&&connection.downlink<2.5);
  function compact() {
    return handheld.matches || innerWidth * Math.min(devicePixelRatio || 1, 2) <= 1100 ||
      slowLink();
  }
  function cancelPending() {
    if (pending) clearTimeout(pending);
    pending = 0;
  }
  function cancelStall() {
    if (stallTimer) clearTimeout(stallTimer);
    stallTimer = 0;
  }
  function checkJoinStall() {
    const v = film;
    // A connection change alone never interrupts a playing commercial. On a
    // degraded connection only, a sustained actual buffer wait during entry
    // yields to the existing poster (no competing rendition/download).
    const shouldYield = () => film === v && v?.isConnected &&
      (stage === 'joining' || stage === 'harbor') && slowLink() &&
      (waiting || v.readyState < 3);
    if (!shouldYield()) { cancelStall(); return; }
    if (stallTimer) return;
    stallTimer = setTimeout(() => {
      stallTimer = 0;
      if (shouldYield()) { blocked = true; stop(); }
    }, JOIN_STALL_MS);
  }
  function stop() {
    cancelPending(); cancelStall(); waiting = false;
    const v = film; film = null;
    if (!v) return;
    v.onplaying = v.onwaiting = v.onstalled = v.onpause = v.onerror = v.onloadeddata = null;
    v.pause();
    v.removeAttribute('src');
    v.load();
    v.remove();
  }
  const allowed = () => !document.hidden && !globalThis.__pfpPosterOnly &&
    !reduced.matches && !connection?.saveData && !/^(slow-2g|2g)$/.test(connection?.effectiveType || '');
  const playingStage = () => stage === 'title' || stage === 'joining' || stage === 'harbor';
  async function start() {
    if (!playingStage() || !allowed() || film || blocked) return;
    const v = film = document.createElement('video');
    const options = [];
    const small = compact(), vp9 = v.canPlayType('video/webm; codecs="vp9"');
    // Query the actual H.264 level, not just the MP4 container: a browser
    // may play the old compact reel without supporting our sharp profile.
    const h264=level=>!!v.canPlayType('video/mp4; codecs="avc1.6400'+level+'"');
    const variant=small?(portrait.matches?'portrait':'compact'):'wide';
    // Native H.264 is the normal hardware-decoded path. The remaster uses
    // the same 24fps timeline, with more source detail rather than 4K decode.
    // A slower link keeps the original byte-light rendition, and older/low
    // memory phones were already rejected by the boot guard.
    const slow=slowLink();
    let sharp=h264('1f')&&!slow;
    if(sharp&&handheld.matches){
      // A phone's network speed alone says nothing about decoder throughput.
      // Only select the sharper phone profile when the browser confirms this
      // exact H.264 resolution is supported, smooth and power efficient.
      sharp=false;
      const cap=navigator.mediaCapabilities;
      if(cap?.decodingInfo){
        let timer;
        try {
          const [width,height,bitrate]=variant==='portrait'?[480,854,736379]:[960,480,860012];
          const info=await Promise.race([
            cap.decodingInfo({type:'file',video:{contentType:'video/mp4; codecs="avc1.64001f"',width,height,bitrate,framerate:24}}),
            new Promise(resolve=>{timer=setTimeout(()=>resolve(null),100);})
          ]);
          // The network may downgrade while the decoder probe is pending.
          // Respect the *current* slow-link rule before opening any source.
          sharp=!!(info?.supported&&info.smooth&&info.powerEfficient&&!slowLink());
        } catch {} finally {clearTimeout(timer);}
      }
      // A quick Enter while probing must not launch a new decoder.
      if(film!==v||stage!=='title'||!allowed()){if(film===v)stop();return;}
    }
    if(sharp) options.push('assets/passage/montage-sharp-'+variant+'.mp4');
    if(h264(variant==='wide'?'1f':variant==='portrait'?'15':'16')) options.push('assets/passage/montage-'+variant+'.mp4');
    if((variant==='portrait'||(variant==='wide'&&!h264('1f'))) && h264('16')) options.push('assets/passage/montage-compact.mp4');
    // Efficient VP9 remains the no-H264 fallback, never a speculative parallel
    // decoder. The phone-only bounded probe above runs on the title only.
    if(vp9) options.push('assets/passage/montage-compact.webm');
    let candidate = 0, loadSeq = 0;
    const active = () => film === v && playingStage();
    const fallback = (seq, err) => {
      if (!active() || seq !== loadSeq) return;
      if (err?.name === 'NotAllowedError' || stage !== 'title') { blocked = true; return stop(); }
      v.classList.remove('playing');
      if (++candidate < options.length) return load();
      blocked = true; stop();
    };
    function load() {
      if (!active()) return;
      waiting = false; cancelStall();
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
      v.onplaying = () => { if (active()) { waiting = false; cancelStall(); v.classList.add('playing'); } };
      // Once a real frame has painted, keep that frame during buffering instead
      // of flashing back to the still; playback resumes with the same source.
      v.onwaiting = () => { if (active()) { waiting = true; checkJoinStall(); } };
      // A stalled network fetch is not necessarily a stalled playback: the
      // video may still be rendering already-buffered frames.
      v.onstalled = () => { if (active()) checkJoinStall(); };
      v.onpause = () => {};
      art.appendChild(v);
      load();
    } catch (err) { fallback(loadSeq, err); }
  }
  function sync() {
    stage = root.dataset.arrival || 'off';
    if (!allowed() || stage === 'off' || stage === 'boot' || stage === 'failed') return stop();
    // A single commercial continues from title through admission and Harbor
    // preparation. Never make the game wait for decoding or buffering.
    // Keep the last frame through the short dissolve; release at actual entry.
    if (stage === 'warp') { cancelPending(); cancelStall(); film?.pause(); return; }
    if (!playingStage()) return stop();
    if (film) { checkJoinStall(); if (film.isConnected && film.paused) film.play()?.catch(() => {}); return; }
    // A fast Enter click should not spin up a new decoder over Harbor's first frame.
    // Keep an already playing commercial; otherwise retain the existing poster.
    if(stage!=='title'){cancelPending();return;}
    if (pending || blocked) return;
    shell.dataset.passageQuality = compact() ? 'compact' : 'wide';
    // Give immediate Enter clicks and the main document first priority.
    pending = setTimeout(() => { pending = 0; if(stage==='title')start(); }, 450);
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
