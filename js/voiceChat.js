// [proxchat] BANKSY t3053u: PROXIMITY VOICE CHAT. WebRTC peer-to-peer audio between nearby pirates in the same harbor / arena room.
// Signalling rides the EXISTING room link (pvp room.send / room.on, batched by js/transport.js) as addressed events:
//   vc_hi {f, to?, on}  presence heartbeat (~3 s, only while proximity chat is on)   vc_bye {f}  leaving / turned off
//   vc_offer {f,to,s}   vc_answer {f,to,s}   (SDP with gathered ICE, like the squad voice in js/social.js)
// Connections are made only with peers whose heartbeat we heard and who are within CONNECT_M, and torn down past DROP_M (hysteresis),
// when they leave, turn proximity off, or go quiet. Volume follows distance: full within FULL_M, smooth rolloff to 0 at SILENT_M.
// Mic starts MUTED every session; the on-screen button (or V) unmutes. Per-player mutes = the map page's ON THIS SERVER mute list (js/social.js).
// Settings -> PROXIMITY CHAT on/off (localStorage). No server / database changes.
import { isMuted } from './social.js';

const KEY = 'pfp_proxchat_v1';
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
export const FULL_M = 14, SILENT_M = 50, CONNECT_M = 55, DROP_M = 68;
const HI_MS = 3000, HI_STALE = 11000, MAX_LINKS = 6, SDP_MAX = 16000;
const okId = (s) => typeof s === 'string' && /^[0-9a-z]{6,20}$/.test(s);
const ls = { get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
const cleanN = (n) => String(n ?? '').replace(/[<>&"'`\\\u0000-\u001f]/g, '').trim().slice(0, 20);

export function distanceGain(d) { // 1 within FULL_M, smoothstep down to 0 at SILENT_M
  if (!Number.isFinite(d)) return 0;
  if (d <= FULL_M) return 1; if (d >= SILENT_M) return 0;
  const t = (d - FULL_M) / (SILENT_M - FULL_M); return 1 - t * t * (3 - 2 * t);
}

const CSS = `
#px-mic{position:fixed;left:calc(14px + var(--safe-l,0px));bottom:calc(212px + var(--safe-b,0px));z-index:41;width:50px;height:50px;border-radius:50%;border:2.5px solid #e05555;background:rgba(12,20,28,.88);color:#fff;font-size:22px;line-height:1;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:0;box-shadow:0 3px 10px #0008;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#px-mic[hidden]{display:none}
#px-mic .px-i{font-size:21px}
#px-mic .px-t{font:800 8.5px/1 system-ui,sans-serif;letter-spacing:.06em;color:#ffb3b3}
#px-mic.live{border-color:#2fd866}#px-mic.live .px-t{color:#7cf0a5}
#px-mic.talk{box-shadow:0 0 0 5px #2fd86677,0 3px 10px #0008}
#px-mic.busy{opacity:.7}
#px-mic .px-n{position:absolute;top:-6px;right:-6px;min-width:16px;background:#2fd866;color:#04140a;border-radius:9px;font:800 10px system-ui;padding:1px 4px}
#px-stat{position:fixed;left:calc(72px + var(--safe-l,0px));bottom:calc(226px + var(--safe-b,0px));z-index:41;max-width:46vw;background:rgba(12,20,28,.9);border:1px solid #c9a24a99;border-radius:8px;color:#fff4d3;font:700 11px/1.2 system-ui,sans-serif;padding:5px 8px;pointer-events:none}
#px-stat[hidden]{display:none}
@media (orientation: portrait){#px-mic{left:calc(12px + var(--safe-l,0px));bottom:calc(196px + var(--safe-b,0px));width:48px;height:48px}#px-stat{bottom:calc(208px + var(--safe-b,0px));left:calc(66px + var(--safe-l,0px))}}
html.hud-hide #px-mic,html.hud-hide #px-stat,html.isle-map-open #px-mic,html:has(#pause:not(.hidden)) #px-mic,html:has(#pause:not(.hidden)) #px-stat,html.pvp-spec #px-mic{visibility:hidden!important;pointer-events:none!important}
#btn-prox.prox-off{opacity:.75}
`;

export function createVoiceChat(ctx) {
  const pv = () => { try { return ctx.pvp?.() || null; } catch { return null; } };
  const dk = () => { try { return ctx.dock?.() || null; } catch { return null; } };
  const toast = (m, ms) => { try { ctx.toast?.(m, ms); } catch {} };
  const doc = typeof document !== 'undefined' ? document : null;
  let on = ls.get(KEY, '1') !== '0';
  let micOn = false, stream = null, asking = null, micDenied = false;
  const links = new Map();   // id -> { pc, audio, gain, src, el, at, polite, makingOffer, ignoreOffer, pending: [], lastG }
  const hello = new Map();   // id -> last heartbeat time (peers with proximity chat on)
  let room = null, wired = null, lastHi = 0, btn = null, stat = null, statT = 0, actx = null, analyser = null, anBuf = null, talkUntil = 0;
  const supported = () => typeof RTCPeerConnection !== 'undefined';
  const micSupported = () => !!navigator?.mediaDevices?.getUserMedia;

  function css() { if (doc && !doc.getElementById('px-css')) { const s = doc.createElement('style'); s.id = 'px-css'; s.textContent = CSS; doc.head.appendChild(s); } }
  function status(msg, ms = 2200) {
    if (!doc) return; css();
    if (!stat) { stat = doc.createElement('div'); stat.id = 'px-stat'; stat.hidden = true; stat.setAttribute('role', 'status'); doc.body.appendChild(stat); }
    stat.textContent = msg; stat.hidden = false; clearTimeout(statT); statT = setTimeout(() => { if (stat) stat.hidden = true; }, ms);
  }

  // ---------- room + positions ----------
  const inRoom = () => { const p = pv(); return !!(p && p.room && p.active !== false && (p.where === 'harbor' || p.where === 'arena') && !p.spectating); };
  function send(ev, payload, r = room) { try { if (r && typeof r.send === 'function') r.send(ev, payload, { now: true }); } catch {} }
  function peerName(id) { const p = pv(); return cleanN(p?.peers?.get?.(id)?.name || dk()?.fnet?.peers?.get?.(id)?.name || ''); }
  function localPos() {
    const d = dk();
    try {
      if (d?.on) {
        if (d.onFoot && d.walker?.w) return { x: d.walker.w.x, z: d.walker.w.z };
        if (d.canoeing && d.canoe?.state && Number.isFinite(d.canoe.state.cx)) return { x: d.canoe.state.cx, z: d.canoe.state.cz };
      }
    } catch {}
    try { const r = d?.resumeState?.(); if (r && Number.isFinite(r.x) && Number.isFinite(r.z)) return { x: r.x, z: r.z }; } catch {}
    const s = typeof window !== 'undefined' ? window.PFP?.player : null; // dev only
    return s && Number.isFinite(s.x) ? { x: s.x, z: s.z } : null;
  }
  function peerPos(id) {
    const now = performance.now(), fp = dk()?.fnet?.peers?.get?.(id);
    if (fp && Number.isFinite(fp.x) && now - (fp.heard || 0) < 8000) return { x: fp.x, z: fp.z }; // on foot: their walking pirate
    const p = pv()?.peers?.get?.(id); if (!p) return null;
    const s = p.ship, x = s && Number.isFinite(s.x) ? s.x : p.st?.x, z = s && Number.isFinite(s.z) ? s.z : p.st?.z;
    return Number.isFinite(x) && Number.isFinite(z) ? { x, z } : null;
  }
  function peerDist(id) { const a = localPos(), b = peerPos(id); return a && b ? Math.hypot(a.x - b.x, a.z - b.z) : Infinity; }
  function peerLive(id) {
    const p = pv(), q = p?.peers?.get?.(id); if (!q) return false;
    if (performance.now() - (q.heard || 0) > 8000) return false;
    const mine = cleanN(p.name).toLowerCase(), theirs = cleanN(q.name).toLowerCase();
    if (mine && theirs && mine === theirs && theirs !== 'pirate') return false; // [v677] another session of your own pirate
    return true;
  }
  const squadVoiceWith = (id) => { try { const s = typeof window !== 'undefined' ? window.PFP_SOCIAL_NET : null; return !!s?.squadVoiceLinked?.(id); } catch { return false; } };

  // ---------- audio ----------
  function audioCtx() {
    if (actx) return actx;
    try { const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext); if (AC) actx = new AC(); } catch { actx = null; }
    return actx;
  }
  function unlock() {
    try { if (actx && actx.state !== 'running') actx.resume?.().catch?.(() => {}); } catch {}
    for (const c of links.values()) { try { if (c.audio.paused) c.audio.play?.().catch(() => {}); } catch {} c.lastG = -1; }
    if (links.size) setTimeout(updateGains, 60);
    if (stream && micOn) applyMic();
  }
  function attachAudio(c, streamIn) {
    const a = c.audio; a.srcObject = streamIn;
    try { a.play?.().catch(() => {}); } catch {}
    if (!c.gain) {
      const ac = audioCtx();
      try {
        if (ac && ac.createMediaStreamSource) {
          c.src = ac.createMediaStreamSource(streamIn); c.gain = ac.createGain(); c.gain.gain.value = 0;
          c.src.connect(c.gain); c.gain.connect(ac.destination);
        }
      } catch { c.gain = null; }
    }
    c.lastG = -1;
  }
  function setGain(c, g) {
    g = Math.max(0, Math.min(1, g));
    if (Math.abs(g - c.lastG) < 0.01) return; c.lastG = g;
    const useWeb = c.gain && actx && actx.state === 'running';
    if (useWeb) { try { c.gain.gain.setTargetAtTime(g, actx.currentTime, 0.08); } catch { c.gain.gain.value = g; } c.audio.muted = true; }
    else if (c.gain) { c.audio.muted = true; c.lastG = -1; } // Web Audio path waiting for the first tap to unlock: stay silent rather than play at full volume
    else { c.audio.muted = g <= 0.001; try { c.audio.volume = g; } catch {} }
  }
  function updateGains() {
    for (const [id, c] of links) {
      let g = on ? distanceGain(peerDist(id)) : 0;
      const n = peerName(id); if (n && isMuted(n)) g = 0;       // map page per-player mute
      if (squadVoiceWith(id)) g = 0;                            // squad voice already plays this mate at full volume
      setGain(c, g);
    }
  }

  // ---------- mic ----------
  function getMic() {
    if (stream) return Promise.resolve(stream);
    if (asking) return asking;
    if (!micSupported()) { status('🎙 Microphone not available in this browser'); return Promise.resolve(null); }
    asking = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false })
      .then((s) => { stream = s; micDenied = false; for (const t of s.getAudioTracks()) t.enabled = micOn; hookAnalyser(s); addMicToLinks(); return s; })
      .catch((e) => { micDenied = true; const nm = String(e?.name || ''); status(nm === 'NotFoundError' ? '🎙 No microphone found' : '🎙 Microphone blocked: allow mic access to talk', 2800); return null; })
      .finally(() => { asking = null; drawBtn(); });
    return asking;
  }
  function hookAnalyser(s) {
    try { const ac = audioCtx(); if (!ac) return; const src = ac.createMediaStreamSource(s); analyser = ac.createAnalyser(); analyser.fftSize = 512; src.connect(analyser); anBuf = new Uint8Array(analyser.fftSize); } catch { analyser = null; }
  }
  function talking() {
    if (!micOn || !stream || !analyser) return false;
    try { analyser.getByteTimeDomainData(anBuf); let sum = 0; for (let i = 0; i < anBuf.length; i++) { const v = (anBuf[i] - 128) / 128; sum += v * v; } if (Math.sqrt(sum / anBuf.length) > 0.045) talkUntil = performance.now() + 350; } catch {}
    return performance.now() < talkUntil;
  }
  function addMicToLinks() {
    const track = stream?.getAudioTracks?.()[0]; if (!track) return;
    for (const c of links.values()) {
      try {
        const tr = c.pc.getTransceivers?.().find((t) => t.receiver?.track?.kind === 'audio' || t.sender?.track?.kind === 'audio');
        if (tr) { tr.sender.replaceTrack(track).catch(() => {}); if (tr.direction === 'recvonly') tr.direction = 'sendrecv'; }
        else c.pc.addTrack(track, stream);
      } catch {}
    }
  }
  function applyMic() { for (const t of stream?.getAudioTracks?.() || []) t.enabled = micOn; drawBtn(); }
  function stopMic() { if (stream) { try { for (const t of stream.getTracks()) t.stop(); } catch {} } stream = null; analyser = null; micOn = false; }
  async function setMic(v) {
    if (!on) { status('Proximity chat is off (Settings)'); return; }
    if (!supported()) { status('Voice chat is not supported in this browser'); return; }
    unlock();
    if (v) {
      if (!inRoom()) { status('Join the Harbor to talk with nearby pirates'); return; }
      drawBtn(true);
      const s = await getMic();
      if (!s) { micOn = false; drawBtn(); return; }
      micOn = true; applyMic(); status('🎙 Mic on: nearby pirates can hear you', 1600);
    } else { micOn = false; applyMic(); status('🔇 Mic muted', 1200); }
  }
  const toggleMic = () => setMic(!micOn);

  // ---------- peer connections (perfect negotiation) ----------
  function drop(id, tell = false) {
    const c = links.get(id); if (!c) return; links.delete(id);
    if (tell) send('vc_bye', { f: pv()?.myId, to: id });
    try { c.pc.onicecandidate = c.pc.ontrack = c.pc.onnegotiationneeded = c.pc.onconnectionstatechange = null; c.pc.close(); } catch {}
    try { c.src?.disconnect(); c.gain?.disconnect(); } catch {}
    try { c.audio.pause?.(); c.audio.srcObject = null; c.audio.remove(); } catch {}
    drawBtn();
  }
  function dropAll(tell = false) { for (const id of [...links.keys()]) drop(id, tell); }
  function make(id, initiator = true) {
    drop(id);
    const me = pv()?.myId;
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const audio = doc ? doc.createElement('audio') : new Audio();
    audio.autoplay = true; audio.muted = true; audio.setAttribute('playsinline', ''); audio.playsInline = true; audio.style.display = 'none';
    if (doc) doc.body.appendChild(audio);
    const c = { pc, audio, gain: null, src: null, at: performance.now(), ready: initiator, polite: String(me) > String(id), makingOffer: false, ignoreOffer: false, pending: [], lastG: -1, retryAt: 0 };
    links.set(id, c);
    const track = stream?.getAudioTracks?.()[0] || null;
    // only the caller adds the audio line; the answerer takes the one in the offer (adding its own made a 2nd m-line + a glare offer)
    if (initiator) try { if (track) pc.addTransceiver(track, { direction: 'sendrecv', streams: [stream] }); else pc.addTransceiver('audio', { direction: 'recvonly' }); } catch { if (track) try { pc.addTrack(track, stream); } catch {} }
    pc.onnegotiationneeded = async () => {
      if (!c.ready) return; // answerer: wait until the first answer is made
      try {
        c.makingOffer = true; await pc.setLocalDescription();
        await gathered(pc); if (links.get(id) !== c) return;
        send('vc_offer', { f: me, to: id, s: pc.localDescription.sdp.slice(0, SDP_MAX) });
      } catch {} finally { c.makingOffer = false; }
    };
    pc.ontrack = (e) => { try { attachAudio(c, e.streams?.[0] || new MediaStream([e.track])); updateGains(); } catch {} };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') { if (c.polite) { try { pc.restartIce?.(); } catch {} } }
      drawBtn();
    };
    drawBtn(); return c;
  }
  const gathered = (pc) => new Promise((r) => { if (pc.iceGatheringState === 'complete') return r(); const t = setTimeout(r, 2000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); });

  function onHi(m, from) {
    const id = from || m?.f; if (!okId(id) || id === pv()?.myId) return;
    if (m?.on === 0) { hello.delete(id); drop(id); return; }
    const had = hello.has(id); hello.set(id, performance.now());
    if (!had && !m?.to && on && inRoom()) send('vc_hi', { f: pv()?.myId, to: id, on: 1 }); // answer a newcomer right away so both sides agree quickly
  }
  function onBye(m, from) { const id = from || m?.f; if (!okId(id)) return; if (m?.to && m.to !== pv()?.myId) return; hello.delete(id); drop(id); }
  async function onOffer(m, from) {
    const p = pv(), id = from || m?.f;
    if (!on || !p || !okId(id) || id === p.myId || m?.to !== p.myId || typeof m.s !== 'string' || m.s.length > SDP_MAX) return;
    if (!peerLive(id)) return;
    hello.set(id, performance.now());
    let c = links.get(id);
    if (!c) { if (links.size >= MAX_LINKS || peerDist(id) > DROP_M) return; c = make(id, false); }
    const pc = c.pc;
    try {
      const collision = c.makingOffer || pc.signalingState !== 'stable';
      c.ignoreOffer = !c.polite && collision; if (c.ignoreOffer) return;
      await pc.setRemoteDescription({ type: 'offer', sdp: m.s }); if (links.get(id) !== c) return;
      const mt = stream?.getAudioTracks?.()[0]; // our mic is on: answer sendrecv so they hear us too
      if (mt) for (const tr of pc.getTransceivers()) { try { if (!tr.sender.track) await tr.sender.replaceTrack(mt); if (tr.direction === 'recvonly') tr.direction = 'sendrecv'; } catch {} }
      await pc.setLocalDescription(); await gathered(pc); if (links.get(id) !== c) return;
      send('vc_answer', { f: p.myId, to: id, s: pc.localDescription.sdp.slice(0, SDP_MAX) });
      c.ready = true;
    } catch { drop(id); }
  }
  async function onAnswer(m, from) {
    const p = pv(), id = from || m?.f;
    if (!p || !okId(id) || m?.to !== p.myId || typeof m.s !== 'string' || m.s.length > SDP_MAX) return;
    const c = links.get(id); if (!c || c.pc.signalingState !== 'have-local-offer') return;
    try { await c.pc.setRemoteDescription({ type: 'answer', sdp: m.s }); } catch { drop(id); }
  }
  function wire(r) {
    if (!r || wired === r || typeof r.on !== 'function') return; wired = r;
    const safe = (fn) => (m, from) => { try { const x = fn(m, from); x?.catch?.(() => {}); } catch {} };
    r.on('vc_hi', safe(onHi)).on('vc_bye', safe(onBye)).on('vc_offer', safe(onOffer)).on('vc_answer', safe(onAnswer));
  }

  // ---------- main loop ----------
  function tick() {
    const p = pv(), now = performance.now();
    const r = inRoom() ? p.room : null;
    if (r !== room) { // changed / left room: drop everything from the old one
      if (room && on) send('vc_bye', { f: p?.myId }, room);
      dropAll(); hello.clear(); room = r;
    }
    if (room) wire(room);
    if (!on || !room || !supported()) {
      if (links.size) dropAll();
      if (!on && stream) stopMic();
      drawBtn(); return;
    }
    if (now - lastHi > HI_MS) { lastHi = now; send('vc_hi', { f: p.myId, on: 1 }); }
    for (const [id, t] of hello) if (now - t > HI_STALE) { hello.delete(id); drop(id); }
    // tear down: left, gone quiet, or walked out of range
    for (const id of [...links.keys()]) { const d = peerDist(id); if (!peerLive(id) || !hello.has(id) || d > DROP_M) drop(id); }
    // connect to nearby peers with proximity on; the impolite side (smaller id) starts the call
    const near = [];
    for (const id of hello.keys()) { if (links.has(id) || !peerLive(id)) continue; const d = peerDist(id); if (d <= CONNECT_M) near.push([d, id]); }
    near.sort((a, b) => a[0] - b[0]);
    for (const [, id] of near) { if (links.size >= MAX_LINKS) break; if (String(p.myId) < String(id)) make(id); }
    // retry stuck connections (impolite side re-creates after 15 s)
    for (const [id, c] of links) {
      const st = c.pc.connectionState;
      if (st !== 'connected' && now - c.at > 15000 && String(p.myId) < String(id)) make(id);
      else if (st === 'failed' && now - c.at > 8000 && now > c.retryAt && String(p.myId) < String(id)) { c.retryAt = now + 10000; try { c.pc.restartIce?.(); c.makingOffer = true; c.pc.setLocalDescription({ iceRestart: true }).then(() => gathered(c.pc)).then(() => { if (links.get(id) === c) send('vc_offer', { f: p.myId, to: id, s: c.pc.localDescription.sdp.slice(0, SDP_MAX) }); }).catch(() => {}).finally(() => { c.makingOffer = false; }); } catch { c.makingOffer = false; } }
    }
    updateGains(); drawBtn();
  }

  // ---------- UI ----------
  function drawBtn(busy = false) {
    if (!doc) return;
    const show = on && supported() && inRoom();
    if (!btn && show) {
      css(); btn = doc.createElement('button'); btn.id = 'px-mic'; btn.type = 'button'; doc.body.appendChild(btn);
      for (const ev of ['pointerdown', 'touchstart', 'mousedown']) btn.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
      btn.onclick = (e) => { e.stopPropagation(); e.preventDefault(); toggleMic(); };
    }
    if (!btn) return;
    btn.hidden = !show; if (!show) return;
    const live = micOn && !!stream;
    const n = [...links.values()].filter((c) => c.pc.connectionState === 'connected').length;
    btn.classList.toggle('live', live); btn.classList.toggle('talk', live && talking()); btn.classList.toggle('busy', !!busy || !!asking);
    btn.innerHTML = `<span class="px-i">${live ? '🎙' : '🔇'}</span><span class="px-t">${live ? 'MIC ON' : 'MUTED'}</span>${n ? `<span class="px-n">${n}</span>` : ''}`;
    btn.setAttribute('aria-pressed', String(live));
    btn.setAttribute('aria-label', live ? 'Proximity mic on: tap to mute' : 'Proximity mic muted: tap to unmute');
    btn.title = `${live ? 'Mic ON' : 'Mic MUTED'} · tap to ${live ? 'mute' : 'talk to nearby pirates'} (V)`;
  }
  let setBtn = null;
  function drawSet() {
    if (!setBtn) return;
    setBtn.textContent = `📍 PROXIMITY CHAT ${on ? 'ON' : 'OFF'}`;
    setBtn.setAttribute('aria-pressed', String(on)); setBtn.classList.toggle('prox-off', !on);
    setBtn.title = `Proximity voice chat with nearby pirates: ${on ? 'ON' : 'OFF'} · tap to turn ${on ? 'off' : 'on'}`;
  }
  function mountSettings() {
    if (!doc || setBtn) return; const after = doc.getElementById('btn-voice') || doc.getElementById('pause-sound'); if (!after) return;
    css(); setBtn = doc.createElement('button'); setBtn.id = 'btn-prox'; setBtn.type = 'button'; setBtn.className = 'ghost';
    setBtn.onclick = (e) => { e.stopPropagation(); setOn(!on); }; after.insertAdjacentElement('afterend', setBtn); drawSet();
  }
  function setOn(v) {
    v = !!v; if (v && !supported()) { toast('Voice chat is not supported in this browser', 2200); v = false; }
    if (v === on) { drawSet(); return; }
    on = v; ls.set(KEY, on ? '1' : '0');
    if (!on) { send('vc_hi', { f: pv()?.myId, on: 0 }); dropAll(true); hello.clear(); stopMic(); toast('📍 Proximity chat OFF', 1600); }
    else { lastHi = 0; unlock(); toast('📍 Proximity chat ON · tap the mic button to talk', 2200); }
    drawSet(); drawBtn(); tick();
  }

  if (doc) {
    mountSettings(); setTimeout(mountSettings, 1500); // squad voice mounts its own settings button lazily
    for (const ev of ['pointerdown', 'touchend', 'keydown']) doc.addEventListener(ev, unlock, { passive: true, capture: true });
    doc.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyV' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''))) return;
      if (!on || !inRoom()) return;
      const d = dk(); if (d?.onFoot && d.zipline?.riding) return; // V = zipline TURN BACK while riding
      e.preventDefault(); toggleMic();
    });
    addEventListener('pagehide', () => { try { if (room && on) send('vc_bye', { f: pv()?.myId }); dropAll(); stopMic(); } catch {} });
    setInterval(tick, 500);
    setInterval(() => { if (links.size) updateGains(); if (btn && !btn.hidden) drawBtn(); }, 120);
  }
  return { setOn, setMic, toggleMic, get on() { return on; }, get micOn() { return micOn; }, get links() { return links.size; }, _links: links, _hello: hello, tick, peerDist,
    debug: () => [...links.entries()].map(([id, c]) => ({ id, name: peerName(id), state: c.pc.connectionState, gain: c.lastG, dist: Math.round(peerDist(id)) })) };
}
