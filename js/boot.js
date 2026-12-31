// [security M4] was an inline <script> in index.html; external so the page CSP can forbid inline scripts.
// Classic (non-module) script: runs before the modules, exactly as before.
// game portals (itch.io / Newgrounds iframes): offline, crypto-free build, see js/portal.js
if (/(^|\.)(itch\.zone|ungrounded\.net|crazygames\.com)$/.test(location.hostname)) document.documentElement.classList.add('portal');
// iOS 27 home-screen web apps draw a system blur over the top of the page unless a solid fixed bar sits at the very top.
// Start just the selected art kit while the browser parses the module graph.
// This classic script precedes the import map, so it cannot import main.js.
// Keep the tier selection covered by tests alongside the renderer settings.
(function preloadShipKit() {
  if (!document.head || !document.head.appendChild) return;
  var ua = navigator.userAgent, search = location.search;
  var consoleDevice = !/[?&]pad=0(&|$)/.test(search) && (/\bXbox\b/i.test(ua) || /PlayStation|PLAYSTATION/.test(ua) || /Nintendo (Switch|WiiU)/i.test(ua));
  var phone = !consoleDevice && (matchMedia('(pointer: coarse)').matches || /iPhone|iPad|iPod|Android/i.test(ua) ||
    (/\bMacintosh\b/i.test(ua) && navigator.maxTouchPoints > 1));
  // The media guard uses the same supported-query-then-saved precedence
  // as the phone graphics menu. A desktop Ultra link cannot override a
  // saved Low phone preference just for the optional decoder.
  var mediaMem = Number(navigator.deviceMemory);
  var mediaLimitedPhone = phone && (/(?:iPhone|iPod|iPad).*?OS (?:[1-9]|1[0-5])[_.]/i.test(ua) ||
    (Number.isFinite(mediaMem) && mediaMem > 0 && mediaMem <= 4));
  function mediaSupported(k) {
    if (!phone) return /^(auto|low|high|ultra)$/.test(k);
    return k === 'auto' || k === 'low' || (!mediaLimitedPhone && k === 'high');
  }
  var choice = new URLSearchParams(search).get('quality'), safe = false;
  if (!mediaSupported(choice)) {
    try { choice = localStorage.getItem('pfp_gfx'); } catch (e) { choice = null; }
    if (!mediaSupported(choice)) choice = null;
  }
  try {
    var recovery = JSON.parse(sessionStorage.getItem('pfp_ctx_recovery') || 'null');
    safe = recovery && recovery.n >= 1 && Date.now() - recovery.ts < 300000;
  } catch (e) {}
  // The optional video decoder competes with ship and terrain uploads.
  // Use the static commercial poster throughout startup on
  // older iOS, phones with limited memory and a graphics recovery boot.
  var os = /(?:iPhone|iPad|iPod).*?OS (\d+)[_.]/i.exec(ua);
  var memory = navigator.deviceMemory;
  // Safari omits deviceMemory. On recent iOS allow a title-only decode
  // probe. passage.js must confirm efficient hardware playback before
  // fetching anything and release it before the Harbor uploads start.
  var ipad = /\bMacintosh\b/i.test(ua) && navigator.maxTouchPoints > 1;
  var iosVersion = os || (ipad && /Version\/(\d+)\./i.exec(ua));
  var eligible = !safe && choice !== 'low' && (navigator.hardwareConcurrency || 0) >= 6;
  var videoCapable = eligible && memory >= 8 && (!os || Number(os[1]) >= 17);
  var titleProbe = phone && eligible && memory == null && iosVersion && Number(iosVersion[1]) >= 17;
  globalThis.__pfpTitleProbeOnly = !!titleProbe;
  globalThis.__pfpPosterOnly = !!(safe || (phone && !videoCapable && !titleProbe));
  // The renderer rejects unavailable quality settings before considering the
  // saved preference (phoneMode.js + main.js). Do the same for these early
  // hints: downloading the other kit would compete with the real kit's files.
  // Phones always use compact art, even when their render quality is High.
  var mem = Number(memory), knownMemory = Number.isFinite(mem) && mem > 0;
  var canHigh = !(knownMemory && mem <= 2) && !(consoleDevice && !/Xbox Series|PlayStation 5/i.test(ua));
  var canUltra = !consoleDevice && (!knownMemory || mem > 4);
  function supported(k) {
    return k === 'auto' || k === 'low' || (canHigh && k === 'high') || (canUltra && k === 'ultra');
  }
  var kitChoice = new URLSearchParams(search).get('quality');
  if (!supported(kitChoice)) {
    try { kitChoice = localStorage.getItem('pfp_gfx'); } catch (e) {}
    if (!supported(kitChoice)) kitChoice = null;
  }
  var autoLow = !canHigh || (navigator.hardwareConcurrency || 8) <= 4 || (consoleDevice && !/Xbox Series/i.test(ua));
  var suffix = phone || safe || kitChoice === 'low' || (autoLow && kitChoice !== 'high' && kitChoice !== 'ultra') ? '_lo' : '';
  function hint(name, kind) {
    var link = document.createElement('link');
    link.rel = 'preload'; link.as = kind;
    if (kind === 'fetch') link.crossOrigin = 'anonymous';
    link.href = 'assets/ships/kit/' + name + suffix + (kind === 'fetch' ? '.glb' : '.jpg');
    document.head.appendChild(link);
  }
  hint('player_kit', 'fetch');
  ['hull_d','hull_n','deck_d','deck_n','sail_d','sail_n'].forEach(function (k) { hint(k, 'image'); });
})();

// Recover from real startup errors. Slow downloads keep their progress.
(function () {
  var KEY = 'pfp_boot_retry', booted = function () { try { return document.documentElement.classList.contains('pfp-booted'); } catch (e) { return false; } };
  var fail = function () {
    if (booted() || window.__pfpBootFail) return; window.__pfpBootFail = 1;
    var n = 0; try { n = +(sessionStorage.getItem(KEY) || 0); sessionStorage.setItem(KEY, n + 1); } catch (e) {}
    var go = function () { location.reload(); };
    if (n < 2) { var w = window.caches ? caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return /^pfp-v\d+$/.test(x); }).map(function (x) { return caches.delete(x); })); }) : Promise.resolve(); w.then(go, go); return; }
    var p = document.querySelector('#loading .panel'); if (p) { document.getElementById('loading').classList.remove('hidden'); p.innerHTML = '<h1>Ship needs a refresh</h1><p>Could not load the latest version.</p><button class="big" type="button" id="boot-reload">RELOAD</button>';
      var b = document.getElementById('boot-reload'); if (b) b.addEventListener('click', function () { try { sessionStorage.removeItem(KEY); } catch (e) {} location.reload(); }); }
  };
  // [Emerly gamepad] no WebGL at all (the PlayStation 5's hidden browser, some TV / kiosk browsers): say so instead of the reload loop.
  // [webgl-card] BANKSY 4:52 PM saw this card on a desktop PC. On a PC, getContext() also returns null for a moment while the GPU process
  // restarts, and Chrome blocks 3D for a site for the rest of the session after a GPU reset it blames on it. So: try webgl2 then webgl1
  // (default attributes, never failIfMajorPerformanceCaveat), log the browser's own reason, retry for ~3 s before giving up, and on a
  // PC offer RELOAD + "restart the browser" instead of a dead card. Only consoles get the console text.
  var glWhy = '', glTry = function () { var c = document.createElement('canvas'), g = null;
    c.addEventListener('webglcontextcreationerror', function (e) { glWhy = (e && e.statusMessage) || glWhy; }, false);
    try { g = c.getContext('webgl2'); } catch (e) { glWhy = String(e && e.message || e); }
    if (!g) try { g = c.getContext('webgl') || c.getContext('experimental-webgl'); } catch (e) { glWhy = String(e && e.message || e); }
    if (!g) return false; var x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return true; };
  var glCard = function () { window.__pfpBootFail = 1; var show = function () {
    var p = document.querySelector('#loading .panel'), ua = navigator.userAgent, ps = /PlayStation/.test(ua), xb = /\bXbox\b/.test(ua);
    console.error('[boot] WebGL could not be created (webgl2 + webgl1 tried, ~3 s of retries):', glWhy || '(the browser gave no reason)', '| UA:', ua);
    if (!p) return;
    p.innerHTML = '<h1>This browser can\'t run the 3D sea</h1><p>' + (ps ? 'The PlayStation browser has no WebGL (3D graphics), so PUMPFUN PIRATES can\'t start here. Play on a PC, Mac, phone or the Xbox Edge browser: your DualSense works there (USB or Bluetooth).'
      : xb ? 'Turn on hardware acceleration in Edge settings, then reload.'
      : 'The browser would not start 3D graphics (WebGL). If the game ran here before, the graphics driver probably reset and the browser paused 3D for this site: close every browser window and reopen it, then reload. Otherwise turn on hardware acceleration (Chrome / Edge: Settings, System).')
      + (glWhy ? '</p><p><small>' + String(glWhy).replace(/[<>&]/g, '') + '</small>' : '') + '</p>' + (ps ? '' : '<button class="big" type="button" id="boot-reload">RELOAD</button>');
    var b = document.getElementById('boot-reload'); if (b) b.addEventListener('click', function () { location.reload(); }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show(); };
  if (!/[?&]pad=0(&|$)/.test(location.search) && !glTry()) { window.__pfpBootFail = 1;   // hold the reload failsafe while we retry
    var tries = 0, again = function () { if (glTry()) { console.warn('[boot] WebGL came back after', tries, 'retries (GPU process restart):', glWhy); try { sessionStorage.removeItem(KEY); } catch (e) {} location.reload(); return; }
      if (++tries < 6) setTimeout(again, 500); else glCard(); };
    setTimeout(again, 500); }
  addEventListener('error', function (e) { if (e instanceof ErrorEvent && !booted()) setTimeout(fail, 400); }, true);
  // [v339 mobile-stability] BANKSY t1792u: benign promise rejections (audio autoplay blocked, a wallet-extension probe, a network blip, an aborted
  // fetch) never trigger the cache-clear + reload; and nothing here ever reloads once the title / game is up (booted()).
  var benign = function (r) { var n = (r && r.name) || '', m = String((r && r.message) || r || '');
    return /^(NotAllowedError|AbortError|NotSupportedError|SecurityError)$/.test(n) || /autoplay|play\(\)|user gesture|wallet|phantom|solana|ethereum|metamask|Failed to fetch|NetworkError|Load failed|network|timeout|supabase|realtime/i.test(m); };
  addEventListener('unhandledrejection', function (e) { if (booted() || benign(e && e.reason)) return; setTimeout(fail, 400); });
  // A timeout alone used to throw away the whole download twice. Let a slow
  // device keep working. The normal ready path hides this panel on success.
  setTimeout(function slowBoot() {
    if (booted() || window.__pfpBootFail) return;
    var panel = document.querySelector('#loading .panel');
    if (!panel || !panel.appendChild) return;
    document.getElementById('loading').classList.remove('hidden');
    var status = document.createElement('p'), retry = document.createElement('button');
    status.textContent = 'Still loading. You can keep waiting or try again.';
    retry.className = 'big'; retry.type = 'button'; retry.textContent = 'RELOAD';
    retry.addEventListener('click', function () { if (!booted()) location.reload(); });
    panel.appendChild(status); panel.appendChild(retry);
  }, 30000);
})();
if (navigator.standalone === true || (/iPhone|iPad|iPod/.test(navigator.userAgent) && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches)) document.documentElement.classList.add('ios-pwa');
