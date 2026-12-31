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
  const titleProbeOnly = !!globalThis.__pfpTitleProbeOnly;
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
    // Actual 45-second, 30fps flyover renditions. Use the conservative
    // encode ceiling rather than the former montage's 24fps decode probe.
    const profiles = {
      hd: {width:1600,height:900,bitrate:2400000,codec:'640028'},
      wide: {width:1280,height:720,bitrate:2400000,codec:'64001f'},
      portrait: {width:720,height:1280,bitrate:2400000,codec:'64001f'},
      lite: {width:1024,height:576,bitrate:1600000,codec:'42c01f'}
    };
    const contentType = p => 'video/mp4; codecs="avc1.'+p.codec+'"';
    const supports = name => !!v.canPlayType(contentType(profiles[name]));
    const add = name => { if (supports(name) && !options.includes(name)) options.push(name); };
    const mobile = titleProbeOnly || handheld.matches;
    const framed = typeof v.requestVideoFrameCallback === 'function';
    const pixels = innerWidth * Math.min(devicePixelRatio || 1, 2.5);
    const cap = navigator.mediaCapabilities;
    async function smooth(name) {
      if (!cap?.decodingInfo) return false;
      const {width,height,bitrate}=profiles[name];
      let timer;
      try {
        const info = await Promise.race([
          cap.decodingInfo({type:'file',video:{contentType:contentType(profiles[name]),
            width,height,bitrate,framerate:30}}),
          new Promise(resolve => {timer=setTimeout(()=>resolve(null),100);})
        ]);
        return !!(info?.supported && info.smooth && (!mobile || info.powerEfficient));
      } catch { return false; } finally { clearTimeout(timer); }
    }
    const cancelled = () => film !== v || stage !== 'title' || !allowed();
    const enoughHD = () => !slowLink() && connection?.downlink >= 8;
    const ordinary = portrait.matches ? 'portrait' : 'wide';
    // Slow enough that even Lite cannot sustain its average bitrate: use
    // the already cached still, without a competing media fetch.
    if (slowLink() && connection?.downlink > 0 && connection.downlink < 1.5) {
      blocked=true; return stop();
    }
    if (!mobile && !portrait.matches && framed && pixels>=1500 &&
        navigator.hardwareConcurrency>=6 && (navigator.deviceMemory==null||navigator.deviceMemory>=6) &&
        enoughHD() && supports('hd')) {
      if (await smooth('hd') && enoughHD()) add('hd');
      if (cancelled()) { if(film===v)stop(); return; }
    }
    if (!slowLink() && supports(ordinary)) {
      // Older phones without a positive smooth/power-efficient probe use
      // the small baseline rendition. Ordinary desktops can use HD fallback.
      if (!mobile || (await smooth(ordinary) && !slowLink())) add(ordinary);
      if (cancelled()) { if(film===v)stop(); return; }
    }
    if (slowLink() && connection?.downlink>0 && connection.downlink<1.5) {
      blocked=true; return stop();
    }
    // On iOS with unknown memory, require an efficient decoder for Lite
    // too. Probe only the profile here, never fetch a second movie up front.
    if (!titleProbeOnly || (supports('lite') && await smooth('lite'))) add('lite');
    if (cancelled()) { if(film===v)stop(); return; }
    let candidate = 0, loadSeq = 0;
    const active = () => film === v && playingStage();
    const isHD = () => options[candidate] === 'hd';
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
        if (stage==='title' && !starveTimer) starveTimer = setTimeout(() => {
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
        if (stage!=='title' || !v.getVideoPlaybackQuality) {
          v.ontimeupdate = null; return;
        }
        const q = v.getVideoPlaybackQuality(), frames = q.totalVideoFrames - total;
        if (frames < 30) return;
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
      v.src = 'assets/passage/flyover-'+options[candidate]+'-v1427.mp4';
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
    if (titleProbeOnly && stage !== 'title') return stop();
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
