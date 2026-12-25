import { LOCAL_VOICE_FACE, registerVoiceFaceSource, makeVoiceFaceMeter, liveAudioTrack } from './voiceFace.js';
// [proxchat] BANKSY t3053u: PROXIMITY VOICE CHAT. WebRTC peer-to-peer audio between nearby pirates in the same harbor / arena room.
// Signalling rides the EXISTING room link (pvp room.send / room.on, batched by js/transport.js) as addressed events:
//   vc_hi {f, to?, on}  presence heartbeat (~3 s, only while proximity chat is on)   vc_bye {f}  leaving / turned off
//   vc_offer {f,to,s}   vc_answer {f,to,s}   (SDP with gathered ICE, like the squad voice in js/social.js)
// Connections are made only with peers whose heartbeat we heard and who are within CONNECT_M, and torn down past DROP_M (hysteresis),
// when they leave, turn proximity off, or go quiet. Volume follows distance: full within FULL_M, smooth rolloff to 0 at SILENT_M.
// Mic starts MUTED every session; the on-screen button (or the configured microphone key) unmutes. Per-player mutes = the map page's ON THIS SERVER mute list (js/social.js).
// Settings -> PROXIMITY CHAT on/off (localStorage). No server / database changes.
import { isMuted } from './social.js';
import { tr, language, onLanguageChange } from './i18n.js';
import { isKey, binds, keyName, onBindsChange, anyModalOpen } from './keybinds.js';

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
#px-mic{position:fixed;left:calc(14px + var(--safe-l,0px));bottom:calc(212px + var(--safe-b,0px));z-index:41;min-width:58px;min-height:48px;box-sizing:border-box;
 border:1px solid #a29eb0;border-radius:11px;background:#18202bf7;color:#ffe6c2;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;
 gap:4px;padding:5px 7px;box-shadow:0 3px 10px #0008;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#px-mic .px-glyph{display:none}
#px-mic[hidden],#px-mic .px-n[hidden],#px-stat[hidden]{display:none}
#px-mic:focus-visible,#btn-prox:focus-visible{outline:2px solid #ffdc93;outline-offset:3px}
#px-mic .px-k{font:650 9px/1 system-ui,sans-serif;letter-spacing:.05em;color:#dbd4e0}
#px-mic .px-t{font:800 11px/1.05 system-ui,sans-serif;color:#ffe3bd;white-space:nowrap}
#px-mic.live{border-color:#89d9a7}#px-mic.live .px-t{color:#aaf0c1}
#px-mic.talk{box-shadow:0 0 0 3px #72dc9c80,0 3px 10px #0008}
#px-mic.busy .px-t,#px-mic.mic-problem .px-t{color:#ffd59b}
#px-mic.mic-problem{border-color:#e5a975}
#px-mic .px-n{position:absolute;top:-6px;right:-6px;min-width:16px;background:#94e7ad;color:#13271c;border-radius:9px;font:800 10px system-ui;padding:1px 4px}
#px-mic .px-a11y{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}
#px-stat{position:fixed;left:calc(92px + var(--safe-l,0px));bottom:calc(226px + var(--safe-b,0px));z-index:41;max-width:min(240px,48vw);background:#18202bf6;border:1px solid #a98b60;
 border-radius:8px;color:#fff0d2;font:650 12px/1.25 system-ui,sans-serif;padding:6px 9px;pointer-events:none}
@media (orientation:portrait){#px-mic{left:calc(12px + var(--safe-l,0px));bottom:calc(196px + var(--safe-b,0px));min-width:56px}#px-stat{bottom:calc(208px + var(--safe-b,0px));left:calc(87px + var(--safe-l,0px))}}
html:is(.hud-hide,.isle-map-open,.pvp-spec) :is(#px-mic,#px-stat),html:has(#pause:not(.hidden)) :is(#px-mic,#px-stat){visibility:hidden!important;pointer-events:none!important}
#btn-prox{min-height:44px}
#btn-prox.prox-off{color:#e2c7a6}

`;

export function createVoiceChat(ctx) {
  const pv = () => { try { return ctx.pvp?.() || null; } catch { return null; } };
  const dk = () => { try { return ctx.dock?.() || null; } catch { return null; } };
  const toast = (m, ms) => { try { ctx.toast?.(m, ms); } catch {} };
  const doc = typeof document !== 'undefined' ? document : null;
  let on = ls.get(KEY, '1') !== '0';
  let micOn = false, stream = null, asking = null, micDenied = false, micProblem = '', micScope = null, micEpoch = 0;
  const links = new Map();   // id -> { pc, audio, gain, src, el, at, polite, makingOffer, ignoreOffer, pending: [], lastG }
  const hello = new Map();   // id -> last heartbeat time (peers with proximity chat on)
  let room = null, wired = null, lastHi = 0, btn = null, stat = null, statT = 0, actx = null, analyser = null, anBuf = null, talkUntil = 0, micSource = null, micFace = null;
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
  // The Harbor intentionally has no shared room while alone. A current
  // confirmed seat may arm a mic without creating a websocket or a peer.
  // Bind consent to the exact server+seat generation, never another Harbor.
  function voiceScope() {
    const p = pv();
    if (!p || p.active === false || p.spectating || globalThis.navigator?.onLine === false) return null;
    if (p.where === 'harbor' && p.hb) {
      const h = p.hb, now = performance.now(), instance = p.harborInstance;
      if (!instance || !(h.copy > 0) || !(h.n > 0) || !Number.isFinite(h.lastSeat) || now-h.lastSeat >= 17500) return null;
      return `harbor:${instance}:${h.gen}`;
    }
    return inRoom() ? p.room : null;
  }
  const micReady = () => !!(micScope && micScope === voiceScope());
  const micTransmitting = () => !!(micOn && micReady() && inRoom() && room === pv()?.room && room?.open !== false);
  function syncMicTrack() { for (const t of stream?.getAudioTracks?.() || []) t.enabled = micTransmitting(); }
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
    if(pv()?.spectating){suspendForSpectator();return;}
    try { if (actx && actx.state !== 'running') actx.resume?.().catch?.(() => {}); } catch {}
    for (const c of links.values()) { try { if (c.audio.paused) c.audio.play?.().catch(() => {}); } catch {} c.lastG = -1; }
    if (links.size) setTimeout(updateGains, 60);
    if (stream && micOn) applyMic();
  }
  function attachAudio(c, streamIn) {
    if(!on||!inRoom()||room!==pv()?.room)return;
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
    c.face?.dispose(); c.face = null;
    if (c.src && acStream(c.src) === streamIn) c.face = makeVoiceFaceMeter(actx, c.src);
    else if (actx && streamIn) { try { const source = actx.createMediaStreamSource(streamIn); c.face = makeVoiceFaceMeter(actx, source, {owned:true}); if(!c.face)source.disconnect(); } catch {} }
    c.lastG = -1;
  }
  function acStream(source) { return source?.mediaStream; }
  function setGain(c, g) {
    g = Math.max(0, Math.min(1, g));
    if (Math.abs(g - c.lastG) < 0.01) return; c.lastG = g;
    const useWeb = c.gain && actx && actx.state === 'running';
    if (useWeb) { try { c.gain.gain.setTargetAtTime(g, actx.currentTime, 0.08); } catch { c.gain.gain.value = g; } c.audio.muted = true; }
    else if (c.gain) { c.audio.muted = true; c.lastG = -1; } // Web Audio path waiting for the first tap to unlock: stay silent rather than play at full volume
    else { c.audio.muted = g <= 0.001; try { c.audio.volume = g; } catch {} }
  }
  function updateGains() {
    if(pv()?.spectating){suspendForSpectator();return;}
    if(!inRoom()||room!==pv()?.room){dropAll();return;}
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
    if (!micSupported()) { micProblem = 'NO MIC'; status('Microphone not available in this browser'); return Promise.resolve(null); }
    const epoch = micEpoch;
    const request = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false })
      .then((s) => {
        // Disable newly granted tracks before wiring. A late consent response
        // after a server switch, mute or departure is discarded, not reused.
        for (const t of s.getAudioTracks()) t.enabled = false;
        if (epoch !== micEpoch || !on || !micReady()) { for (const t of s.getTracks()) t.stop(); return null; }
        stream = s; micDenied = false; micProblem = ''; hookAnalyser(s); addMicToLinks(); return s;
      })
      .catch((e) => { if(epoch !== micEpoch || !micReady())return null; micDenied = true; const nm = String(e?.name || ''); micProblem = nm === 'NotFoundError' ? 'NO MIC' : 'BLOCKED'; status(micProblem === 'NO MIC' ? 'No microphone found' : 'Microphone blocked. Check browser permissions.', 2800); return null; })
      .finally(() => { if(asking === request) { asking = null; drawBtn(); } });
    asking = request; return request;
  }
  function hookAnalyser(s) {
    try { const ac = audioCtx(); if (!ac) return; micSource = ac.createMediaStreamSource(s); analyser = ac.createAnalyser(); analyser.fftSize = 512; micSource.connect(analyser); anBuf = new Uint8Array(analyser.fftSize); micFace = makeVoiceFaceMeter(ac,micSource,{analyser,owned:true}); } catch { analyser = null; }
  }
  function talking() {
    if (!micTransmitting() || !stream || !analyser) return false;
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
  function applyMic() { syncMicTrack(); drawBtn(); }
  function stopMic() { ++micEpoch; micScope=null; asking=null; if (stream) { try { for (const t of stream.getTracks()) { t.enabled=false; t.stop(); } } catch {} } stream = null; micFace?.dispose(); micFace=null; try{micSource?.disconnect();}catch{} micSource=null; analyser = null; anBuf=null; talkUntil=0; micOn = false; }
  async function setMic(v) {
    if (!on) { status('Proximity chat is off (Settings)'); return; }
    if (!supported()) { status('Voice chat is not supported in this browser'); return; }
    unlock();
    if (v) {
      const scope = voiceScope();
      if (!scope) { status('Join a live Harbor or arena to talk with nearby pirates'); return; }
      if (micScope && micScope !== scope) stopMic();
      micScope = scope; const epoch = micEpoch;
      drawBtn(true);
      const s = await getMic();
      if(epoch !== micEpoch)return;
      if (!s || !on || !micReady()) { stopMic(); drawBtn(); return; }
      micOn = true; applyMic(); status(micTransmitting()?'🎙 Mic on: nearby pirates can hear you':'🎙 Mic ready: voice starts when another pirate joins your Harbor', 2200);
    } else { stopMic(); drawBtn(); status('🔇 Mic muted', 1200); }
  }
  const toggleMic = () => setMic(!micOn);

  // ---------- peer connections (perfect negotiation) ----------
  function drop(id, tell = false) {
    const c = links.get(id); if (!c) return; links.delete(id);
    if (tell) send('vc_bye', { f: pv()?.myId, to: id });
    try { c.pc.onicecandidate = c.pc.ontrack = c.pc.onnegotiationneeded = c.pc.onconnectionstatechange = null; c.pc.close(); } catch {}
    c.face?.dispose(); c.face=null;
    try { c.src?.disconnect(); c.gain?.disconnect(); } catch {}
    try { c.audio.muted=true;c.audio.pause?.(); c.audio.srcObject = null; c.audio.remove(); } catch {}
    drawBtn();
  }
  function dropAll(tell = false) { for (const id of [...links.keys()]) drop(id, tell); }
  function suspendForSpectator(){if(links.size)dropAll();hello.clear();room=null;wired=null;if(stream||asking||micOn||micScope)stopMic();drawBtn();drawSet();}
  const voiceRoomCurrent=()=>inRoom()&&room===pv()?.room;
  function make(id, initiator = true) {
    if(!on||!voiceRoomCurrent())return null;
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
      if (!c.ready||!voiceRoomCurrent()) return; // answerer: wait until the first answer is made
      try {
        c.makingOffer = true; await pc.setLocalDescription();
        await gathered(pc); if (links.get(id) !== c||!voiceRoomCurrent()) return;
        send('vc_offer', { f: me, to: id, s: pc.localDescription.sdp.slice(0, SDP_MAX) });
      } catch {} finally { c.makingOffer = false; }
    };
    pc.ontrack = (e) => { if(links.get(id)!==c||!voiceRoomCurrent())return;try { attachAudio(c, e.streams?.[0] || new MediaStream([e.track])); updateGains(); } catch {} };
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
    if (!voiceRoomCurrent()||!on || !p || !okId(id) || id === p.myId || m?.to !== p.myId || typeof m.s !== 'string' || m.s.length > SDP_MAX) return;
    if (!peerLive(id)) return;
    hello.set(id, performance.now());
    let c = links.get(id);
    if (!c) { if (links.size >= MAX_LINKS || peerDist(id) > DROP_M) return; c = make(id, false); }
    if(!c||!voiceRoomCurrent())return;const pc = c.pc;
    try {
      const collision = c.makingOffer || pc.signalingState !== 'stable';
      c.ignoreOffer = !c.polite && collision; if (c.ignoreOffer) return;
      await pc.setRemoteDescription({ type: 'offer', sdp: m.s }); if (links.get(id) !== c||!voiceRoomCurrent()) return;
      const mt = stream?.getAudioTracks?.()[0]; // our mic is on: answer sendrecv so they hear us too
      if (mt) for (const tr of pc.getTransceivers()) { try { if (!tr.sender.track) await tr.sender.replaceTrack(mt); if (tr.direction === 'recvonly') tr.direction = 'sendrecv'; } catch {} }
      await pc.setLocalDescription(); await gathered(pc); if (links.get(id) !== c||!voiceRoomCurrent()) return;
      send('vc_answer', { f: p.myId, to: id, s: pc.localDescription.sdp.slice(0, SDP_MAX) });
      c.ready = true;
    } catch { drop(id); }
  }
  async function onAnswer(m, from) {
    const p = pv(), id = from || m?.f;
    if (!voiceRoomCurrent()||!p || !okId(id) || m?.to !== p.myId || typeof m.s !== 'string' || m.s.length > SDP_MAX) return;
    const c = links.get(id); if (!c || c.pc.signalingState !== 'have-local-offer') return;
    try { await c.pc.setRemoteDescription({ type: 'answer', sdp: m.s }); } catch { drop(id); }
  }
  function wire(r) {
    if (!r || wired === r || typeof r.on !== 'function') return; wired = r;
    const safe = (fn) => (m, from) => { if(!voiceRoomCurrent()||room!==r)return;try { const x = fn(m, from); x?.catch?.(() => {}); } catch {} };
    r.on('vc_hi', safe(onHi)).on('vc_bye', safe(onBye)).on('vc_offer', safe(onOffer)).on('vc_answer', safe(onAnswer));
  }

  // ---------- main loop ----------
  function tick() {
    drawSet();
    const p = pv(), now = performance.now();
    if(p?.spectating){suspendForSpectator();return;}
    const r = inRoom() ? p.room : null;
    if (micScope && !micReady()) stopMic();
    if (r !== room) { // changed / left room: drop everything from the old one
      if (room && on) send('vc_bye', { f: p?.myId }, room);
      dropAll(); hello.clear(); room = r;
    }
    if (room) wire(room);
    syncMicTrack();
    if (!on || !room || !supported()) {
      if (links.size) dropAll();
      if ((!on || !supported() || !micReady()) && (stream || asking)) stopMic();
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
      else if (st === 'failed' && now - c.at > 8000 && now > c.retryAt && String(p.myId) < String(id)) { c.retryAt = now + 10000; try { c.pc.restartIce?.(); c.makingOffer = true; c.pc.setLocalDescription({ iceRestart: true }).then(() => gathered(c.pc)).then(() => { if (links.get(id) === c&&voiceRoomCurrent()) send('vc_offer', { f: p.myId, to: id, s: c.pc.localDescription.sdp.slice(0, SDP_MAX) }); }).catch(() => {}).finally(() => { c.makingOffer = false; }); } catch { c.makingOffer = false; } }
    }
    updateGains(); drawBtn();
  }

  // Lip motion only samples streams that are already authorized and audible.
  // Never transmit mouth data, never listen to a muted or stale peer.
  registerVoiceFaceSource(key => {
    if(!on||!room||!inRoom()||room!==pv()?.room)return null;
    if(key===LOCAL_VOICE_FACE)return micTransmitting()&&liveAudioTrack(stream,true)?micFace?.read()||null:null;
    const c=links.get(key);
    if(!c||c.pc.connectionState!=='connected'||!peerLive(key)||!liveAudioTrack(c.audio.srcObject)||
      isMuted(peerName(key))||squadVoiceWith(key)||c.lastG<=.01)return null;
    return c.face?.read()||null;
  });

  // ---------- UI ----------
  let parts = null, micHUD = '', settingsHUD = null;
  function drawBtn(busy = false) {
    if (!doc) return;
    // Keep the control present in Harbor/arena even when proximity voice is off.
    // A click can deliberately enable voice; a missing room/device cannot capture.
    const p = pv();
    const show = !!p && !p.spectating && (p.where === 'harbor' || p.where === 'arena');
    const available = supported() && !!voiceScope();
    if (!btn && show) {
      css(); btn = doc.createElement('button'); btn.id = 'px-mic'; btn.type = 'button';
      btn.setAttribute('aria-label','Proximity microphone');
      btn.setAttribute('aria-describedby','px-mic-info');
      btn.innerHTML = '<svg viewBox="0 0 24 24" class="px-glyph" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-3 0h6"/><path class="px-mute" d="m3 3 18 18"/></svg><span class="px-k" aria-hidden="true">NEARBY</span><span class="px-t" aria-hidden="true"></span><span class="px-n" aria-hidden="true" hidden></span><span id="px-mic-info" class="px-a11y"></span>';
      parts = { label:btn.querySelector('.px-t'), count:btn.querySelector('.px-n'), desc:btn.querySelector('#px-mic-info') };
      const sound = doc.getElementById('btn-sound');
      if (sound?.parentElement?.id === 'hud-icons') sound.after(btn);
      else doc.body.appendChild(btn);
      for (const ev of ['pointerdown','touchstart','mousedown']) btn.addEventListener(ev,(e)=>e.stopPropagation(),{passive:true});
      btn.addEventListener('keydown', e=>{ if(e.code==='Space'||e.code==='Enter')e.stopPropagation(); }); // preserve native focused Space/Enter
      btn.onclick = (e)=>{e.stopPropagation();e.preventDefault();if (!supported() || !voiceScope() || !micSupported() || asking) return; if (!on) setOn(true); toggleMic();};
    }
    if (!btn) return;
    if (btn.hidden === show) btn.hidden = !show;
    if (!show) return;
    const live = on && available && micOn && !!stream && micReady(), transmitting = live && micTransmitting(), wait = available && on && (!!busy || !!asking);
    const listenOnly = !micSupported();
    const n = [...links.values()].filter(c=>c.pc.connectionState==='connected').length;
    const label = !available ? 'UNAVAILABLE' : listenOnly ? tr('Listen only').toLocaleUpperCase(language()) : !on ? 'OFF' : wait ? 'WAITING' : live ? (transmitting?'MIC ON':'READY') : micProblem || 'MUTED';
    const talk = transmitting && talking(), key = `${label}:${n}:${live}:${talk}:${available}:${on}:${listenOnly?language():''}`;
    if (key === micHUD) return;
    micHUD = key;
    btn.disabled = !available || listenOnly || wait;
    btn.classList.toggle('live',live);btn.classList.toggle('talk',talk);
    btn.classList.toggle('busy',wait);btn.classList.toggle('mic-problem',!wait&&!live&&!!micProblem);
    const desc = !available ? (supported() ? 'Microphone unavailable until connected to a live Harbor or arena.' : 'Voice chat is not supported in this browser.') : listenOnly ? tr('Microphone unavailable in this browser. You can still hear nearby pirates.') : !on ? 'Proximity voice is off. Press to enable voice and unmute your microphone.' : wait ? 'Waiting for the browser microphone prompt.' : live ? (transmitting?'Mic on. Nearby pirates can hear you. Press to mute.':'Mic ready. No shared voice connection yet. Nearby pirates can hear you when they join this Harbor. Press to mute.') :
      micProblem === 'NO MIC' ? 'No microphone detected. Connect one and try again.' :
      micProblem === 'BLOCKED' ? 'Microphone blocked. Check this site’s microphone permission and try again.' :
      'Mic muted. Press to unmute and talk to nearby pirates.';
    if (parts.label.textContent!==label) parts.label.textContent=label;
    if (parts.count.hidden===!!n) parts.count.hidden=!n;
    if (parts.count.textContent!==(n?String(n):'')) parts.count.textContent=n?String(n):'';
    const help = desc + (n ? ` ${n} nearby connection${n===1?'':'s'}.` : '');
    if (parts.desc.textContent!==help) parts.desc.textContent=help;
    if(btn.getAttribute('aria-pressed')!==String(live))btn.setAttribute('aria-pressed',String(live));
    if(btn.getAttribute('aria-busy')!==String(wait))btn.setAttribute('aria-busy',String(wait));
    const shortcut=binds('voice').filter(Boolean).map(keyName).join(' / ');
    const hint = listenOnly || !shortcut ? help : `${help} Shortcut: ${shortcut}.`;
    if(btn.title!==hint)btn.title=hint;
  }
  let setBtn = null;
  function drawSet() {
    if (!setBtn) return;
    const watching=!!pv()?.spectating,available = supported()&&!watching, listenOnly = available && !micSupported(), key = `${watching}:${available}:${on}:${listenOnly}:${listenOnly?language():''}`;
    if(settingsHUD===key)return;
    settingsHUD=key;
    setBtn.disabled = !available;
    setBtn.textContent = watching?'Proximity voice · Spectating':listenOnly && on ? tr('Proximity voice · Listen only') : `Proximity voice · ${!available ? 'Unavailable' : !on ? 'Off' : 'On'}`;
    setBtn.setAttribute('aria-pressed',String(available&&on)); setBtn.classList.toggle('prox-off',!available||!on);
    setBtn.setAttribute('aria-label',!available?'Proximity voice chat unavailable':listenOnly?tr('Proximity voice chat (listen only)'):'Proximity voice chat');
    setBtn.title=watching?'Player voice is disabled while spectating.':!available?'This browser does not support proximity voice.':listenOnly?tr('Microphone unavailable in this browser. You can still hear nearby pirates.'):'Talk with nearby pirates. This is separate from Squad Voice.';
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
    onLanguageChange(()=>{drawSet();if(btn&&!btn.hidden)drawBtn();});
    onBindsChange(()=>{micHUD='';if(btn&&!btn.hidden)drawBtn();});
    mountSettings(); setTimeout(mountSettings, 1500); // squad voice mounts its own settings button lazily
    for (const ev of ['pointerdown', 'touchend', 'keydown']) doc.addEventListener(ev, unlock, { passive: true, capture: true });
    doc.addEventListener('keydown', (e) => {
      if (!isKey('voice', e.code) || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target; if (t && (t.isContentEditable || t.closest?.('[role="textbox"]') || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''))) return;
      if (!voiceScope() || asking || anyModalOpen() || doc.documentElement.classList.contains('pfp-chat-open') || doc.querySelector('#pfp-admin.on, #seas-crowded:not(.hidden)')) return;
      e.preventDefault(); if(!on)setOn(true); toggleMic();
    });
    addEventListener('pagehide', () => { try { if (room && on) send('vc_bye', { f: pv()?.myId }); dropAll(); stopMic(); } catch {} });
    setInterval(tick, 500);
    setInterval(() => { if (links.size) updateGains(); if (btn && !btn.hidden) drawBtn(); }, 120);
  }
  return { setOn, setMic, toggleMic, suspendForSpectator, resetMic:()=>{stopMic();drawBtn();}, get on() { return on; }, get micOn() { return micOn; }, get links() { return links.size; }, _links: links, _hello: hello, tick, peerDist,
    debug: () => [...links.entries()].map(([id, c]) => ({ id, name: peerName(id), state: c.pc.connectionState, gain: c.lastG, dist: Math.round(peerDist(id)) })) };
}
