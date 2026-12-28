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
  let stallTimer = 0, waiting = false, priming = false;
  let primeTimer = 0, starveTimer = 0, still = null;
  function clearMediaTimers() {
    clearTimeout(primeTimer); clearTimeout(starveTimer);
    primeTimer = starveTimer = 0;
    priming = false;
  }
  function releaseStill() { still?.remove(); still = null; }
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
    cancelPending(); cancelStall(); clearMediaTimers(); releaseStill(); waiting = false;
    const v = film; film = null;
    if (!v) return;
    v.onplaying = v.onwaiting = v.onstalled = v.onerror = v.onloadeddata = null;
    v.onprogress = v.oncanplay = v.onloadedmetadata = v.ontimeupdate = null;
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
    let variant=small?(portrait.matches?'portrait':'compact'):'wide';
    // Measure cover size in physical pixels. Keep a single decoder and the
    // existing small profiles on constrained connections and older hardware.
    const mobile = handheld.matches;
    const framed = typeof v.requestVideoFrameCallback === 'function';
    const pixels = Math.max(innerWidth, (window.innerHeight || 0) * (portrait.matches ? 9/16 : 2))
      * Math.min(devicePixelRatio || 1, 2.5);
    const profile = portrait.matches ? 'portrait' : !mobile && pixels >= 1500 ? 'wide' : 'compact';
    const [width,height,bitrate,level,minMbps] = {
      wide: [1920,960,2200000,'28',10],
      compact: [1280,640,2200000,'1f',7],
      portrait: [720,1280,1700000,'1f',6]
    }[profile];
    const enoughLink = () => !slowLink() &&
      connection?.downlink >= minMbps;
    const cap = navigator.mediaCapabilities;
    async function smooth(w,h,bps,lev) {
      if (!cap?.decodingInfo) return false;
      let timer;
      try {
        const info = await Promise.race([
          cap.decodingInfo({type:'file',video:{contentType:'video/mp4; codecs="avc1.6400'+lev+'"',
            width:w,height:h,bitrate:bps,framerate:24}}),
          new Promise(resolve => {timer=setTimeout(()=>resolve(null),100);})
        ]);
        return !!(info?.supported && info.smooth && (!mobile || info.powerEfficient));
      } catch { return false; } finally { clearTimeout(timer); }
    }
    const cancelled = () => film !== v || stage !== 'title' || !allowed();
    let sharp = h264('1f') && !slowLink(), hd = false;
    if (sharp && framed && enoughLink() && h264(level) && navigator.hardwareConcurrency >= 6 &&
        (navigator.deviceMemory == null || navigator.deviceMemory >= 6) &&
        pixels >= (profile === 'portrait' ? 540 : 1000)) {
      hd = await smooth(width,height,bitrate,level) && enoughLink();
      if (cancelled()) { if (film===v) stop(); return; }
      sharp = sharp && !slowLink();
    }
    if (sharp && mobile && !hd) {
      const previous = variant==='portrait' ? [480,854,736379] : [960,480,860012];
      sharp = !!cap?.decodingInfo && await smooth(...previous,'1f') && !slowLink();
      if (cancelled()) { if (film===v) stop(); return; }
    }
    if (slowLink() && variant==='wide') {
      variant='compact';
      shell.dataset.passageQuality='compact';
    }
    if (hd) options.push('assets/passage/montage-hd-'+profile+'.mp4');
    if(sharp) options.push('assets/passage/montage-sharp-'+variant+'.mp4');
    if(h264(variant==='wide'?'1f':variant==='portrait'?'15':'16')) options.push('assets/passage/montage-'+variant+'.mp4');
    if((variant==='portrait'||(variant==='wide'&&!h264('1f'))) && h264('16')) options.push('assets/passage/montage-compact.mp4');
    // The existing VP9 file is the last fallback. No parallel decoder.
    if(vp9) options.push('assets/passage/montage-compact.webm');
    let candidate = 0, loadSeq = 0;
    const active = () => film === v && playingStage();
    const isHD = () => hd && candidate === 0;
    // A downgrade uses the same element. Keep a single still until the new
    // source paints so the player doesn't flash black or replay the opener.
    function holdFrame() {
      if (still || !v.videoWidth || !v.classList.contains('playing')) return;
      try {
        const c = document.createElement('canvas');
        c.width = Math.min(960,v.videoWidth);
        c.height = Math.round(c.width*v.videoHeight/v.videoWidth);
        c.getContext('2d').drawImage(v,0,0,c.width,c.height);
        c.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover';
        art.insertBefore(c,v); still=c;
      } catch {}
    }
    const fallback = (seq, err) => {
      if (!active() || seq !== loadSeq) return;
      if (err?.name === 'NotAllowedError' || stage !== 'title' || candidate+1 >= options.length) {
        blocked = true; return stop();
      }
      const resume = v.currentTime || 0;
      holdFrame();
      v.classList.remove('playing');
      candidate++;
      load(resume);
    };
    function load(resume=0) {
      if (!active()) return;
      waiting = false; cancelStall(); clearMediaTimers();
      const seq = ++loadSeq;
      const current = () => seq === loadSeq && active();
      let shown = false;
      function reveal() {
        if (!current() || shown || v.paused || v.readyState < 2) return;
        shown = true; releaseStill(); v.classList.add('playing');
      }
      v.onplaying = () => {
        if (!current()) return;
        waiting = false; cancelStall(); clearTimeout(starveTimer); starveTimer = 0;
        if (!shown && framed) v.requestVideoFrameCallback(reveal);
        else reveal();
      };
      // An actual empty buffer is distinct from a stalled network fetch.
      // Keep buffered playback alive. Never start a second source on entry.
      v.onwaiting = () => {
        if (!current() || priming) return;
        waiting = true; checkJoinStall();
        if (isHD() && stage==='title' && !starveTimer) starveTimer = setTimeout(() => {
          starveTimer = 0;
          if (current() && stage==='title' && waiting && v.readyState < 3) fallback(seq);
        },shown ? 750 : 1800);
      };
      v.onstalled = () => { if (current()) checkJoinStall(); };
      v.onerror = () => fallback(seq);
      // Use the browser's counters at timeupdate frequency, never a JS
      // animation loop. One isolated hitch is not a reason to swap files.
      let total = 0, dropped = 0, bad = 0;
      v.ontimeupdate = () => {
        if (!current() || !shown) return;
        if (stage!=='title' || !isHD() || !v.getVideoPlaybackQuality) {
          v.ontimeupdate = null; return;
        }
        const q = v.getVideoPlaybackQuality(), frames = q.totalVideoFrames - total;
        if (frames < 24) return;
        bad = q.droppedVideoFrames-dropped >= frames*.12 ? bad+1 : 0;
        total = q.totalVideoFrames; dropped = q.droppedVideoFrames;
        if (bad >= 2) fallback(seq);
      };
      function begin() {
        if (!current() || !priming) return;
        clearTimeout(primeTimer); primeTimer=0; priming=false;
        v.onprogress = v.oncanplay = v.onloadeddata = null;
        try { v.play()?.catch(err=>fallback(seq,err)); } catch (err) { fallback(seq,err); }
      }
      function buffered() {
        if (!current() || v.readyState < 2 || v.seeking) return;
        const ranges=v.buffered, t=v.currentTime;
        for (let i=0; i<ranges.length; i++) {
          if (ranges.start(i)<=t+.02 && ranges.end(i)-t >= (isHD() ? 0.72 : 0.40)) return begin();
        }
      }
      v.onloadedmetadata = resume ? () => {
        if (current() && resume < v.duration) v.currentTime = resume;
      } : null;
      priming=true;
      v.preload = isHD() ? 'auto' : 'metadata';
      v.src = options[candidate];
      if (!isHD() || !framed || !v.buffered) return begin();
      // Let a short runway build behind the poster. This timer controls only
      // the optional video, never the Enter button or the scene's readiness.
      v.onprogress = v.oncanplay = v.onloadeddata = buffered;
      primeTimer = setTimeout(begin, isHD()?800:550);
    }
    try {
      if (!options.length) { blocked = true; return stop(); }
      v.defaultMuted = v.muted = v.playsInline = v.loop = true;
      v.setAttribute('muted', '');
      v.setAttribute('playsinline', '');
      v.setAttribute('aria-hidden', 'true');
      v.setAttribute('fetchpriority', 'low');
      v.disablePictureInPicture = true;
      v.preload = 'metadata';
      if (framed && v.style) v.style.transition = 'none';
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
    if (stage === 'warp') { cancelPending(); cancelStall(); clearMediaTimers(); film?.pause(); return; }
    if (!playingStage()) return stop();
    if (film) {
      // Enter cancels an unfinished decoder probe. If the source already
      // opened, honor its buffer gate without restarting or switching it.
      if (!film.isConnected) { if (stage !== 'title') stop(); return; }
      checkJoinStall();
      if (!priming && film.paused) film.play()?.catch(() => {});
      return;
    }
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
