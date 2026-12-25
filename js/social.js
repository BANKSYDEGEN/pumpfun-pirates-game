import { LOCAL_VOICE_FACE, registerVoiceFaceSource, meterStream, liveAudioTrack } from './voiceFace.js';
import { restorePadFocus } from './gamepad.js';
// [Friends R2] BANKSY t2025u: on the island map, a right-side list of everyone on this server with MUTE / ADD FRIEND / SQUAD,
// squad invites over the harbor room (the squad = the existing party code: green on the map, no friendly fire, its own channel),
// and voice chat with your squad (WebRTC mesh, signalled over the squad's own party channel), OFF until you switch it on in settings.
const MUTE_KEY = 'pfp_muted_v1', VOICE_KEY = 'pfp_voice_v1', MIC_KEY = 'pfp_voice_mic_v1';
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
const esc = (s) => String(s ?? '').replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);
export const cleanN = (n) => String(n ?? '').replace(/[<>&"'`\\\u0000-\u001f]/g, '').trim().slice(0, 20);
const okId = (s) => typeof s === 'string' && /^[0-9a-z]{6,16}$/.test(s);
const okCode = (s) => typeof s === 'string' && /^[A-Za-z0-9]{5}$/.test(s);
const ls = { get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

// ---------- mute list (by name: net ids change every session) ----------
let muted = null;
function loadMuted() { if (muted) return muted; try { muted = new Set(JSON.parse(ls.get(MUTE_KEY, '[]')).map(cleanN).filter(Boolean).slice(0, 300)); } catch { muted = new Set(); } return muted; }
export function isMuted(name) { const n = cleanN(name).toLowerCase(); return !!n && [...loadMuted()].some((m) => m.toLowerCase() === n); }
export function setMuted(name, on) { const n = cleanN(name); if (!n) return; loadMuted(); for (const m of [...muted]) if (m.toLowerCase() === n.toLowerCase()) muted.delete(m); if (on) muted.add(n); ls.set(MUTE_KEY, JSON.stringify([...muted])); }

const CSS = `
#soc-panel{position:fixed;right:calc(8px + var(--safe-r,0px));top:calc(54px + var(--safe-t,0px));bottom:calc(64px + var(--safe-b,0px));width:236px;z-index:61;display:flex;flex-direction:column;background:rgba(12,20,28,.92);border:2px solid #c9a24a;border-radius:10px;color:#fff;font:600 13px/1.25 system-ui,sans-serif;box-shadow:0 6px 18px #0009}
#soc-panel[hidden]{display:none}
#soc-panel .sp-h{display:flex;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid #c9a24a66;color:#ffcd77;letter-spacing:.04em}
#soc-panel .sp-h b{flex:1}
#soc-panel .sp-fold{background:none;border:0;color:#ffcd77;font:inherit;cursor:pointer;padding:2px 4px}
#soc-panel .sp-list{overflow-y:auto;flex:1;padding:4px 6px}
#soc-panel .sp-row{display:flex;flex-direction:column;gap:4px;padding:7px 4px;border-bottom:1px solid #ffffff14}
#soc-panel .sp-n{display:flex;align-items:center;gap:5px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#soc-panel .sp-n.mate{color:#2fd866}#soc-panel .sp-n.fr{color:#ffd76a}#soc-panel .sp-n.mut{color:#c7b9ad}
#soc-panel .sp-tag{font-size:10px;padding:1px 5px;border-radius:6px;background:#2fd86633;color:#2fd866;flex:none}
#soc-panel .sp-tag.fr{background:#ffd76a33;color:#ffd76a}
#soc-panel .sp-tag.muted{background:#8c3e3e55;color:#ffd0c9}
#soc-panel .sp-name{min-width:0;overflow:hidden;text-overflow:ellipsis}
#soc-panel .sp-section{margin:7px 5px 1px;display:flex;align-items:center;justify-content:space-between;color:#d9b878;font:750 10px/1.35 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase}
#soc-panel .sp-section.sp-squad{color:#83e1a7}
#soc-panel .sp-b button:focus-visible,#vc-mic:focus-visible{outline:2px solid #f0cf8d;outline-offset:2px}
#soc-panel .sp-b{display:flex;gap:4px}
#soc-panel .sp-b button{flex:1;min-height:28px;border-radius:6px;border:1px solid #c9a24a99;background:#1d2b38;color:#fff;font:700 11px system-ui,sans-serif;cursor:pointer;padding:3px 2px}
#soc-panel .sp-b button:disabled{opacity:.45;cursor:default}
#soc-panel .sp-b button.on{background:#7a2323;border-color:#e05555}
#soc-panel .sp-empty{opacity:.65;padding:14px 6px;text-align:center}
#soc-panel .sp-foot{padding:6px 10px;border-top:1px solid #c9a24a66;font-size:11px;opacity:.85}
#soc-panel.fold{bottom:auto;width:auto}#soc-panel.fold .sp-list,#soc-panel.fold .sp-foot{display:none}
#soc-inv{position:fixed;left:50%;top:calc(70px + var(--safe-t,0px));transform:translateX(-50%);z-index:80;background:rgba(12,20,28,.95);border:2px solid #2fd866;border-radius:10px;padding:10px 14px;color:#fff;font:600 14px system-ui,sans-serif;display:flex;gap:10px;align-items:center;box-shadow:0 6px 18px #0009}
#soc-inv[hidden]{display:none}
#soc-inv button{min-height:32px;padding:4px 12px;border-radius:7px;border:1px solid #c9a24a;background:#1d2b38;color:#fff;font:700 12px system-ui,sans-serif;cursor:pointer}
#soc-inv button.go{background:#1f6b3a;border-color:#2fd866}
#vc-mic{position:fixed;left:calc(10px + var(--safe-l,0px));bottom:calc(150px + var(--safe-b,0px));z-index:40;width:62px;height:46px;border-radius:13px;border:1.5px solid #2fd866;background:rgba(12,20,28,.94);color:#fff;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
#vc-mic[hidden]{display:none}#vc-mic.off{border-color:#e05555;opacity:.8}#vc-mic.talk{box-shadow:0 0 0 4px #2fd86688}
#vc-mic .vc-k{font:750 9px/1 system-ui,sans-serif;letter-spacing:.09em;color:#dbcaa7}
#vc-mic .vc-t{font:800 9px/1 system-ui,sans-serif;color:#a0f1b8}#vc-mic.off .vc-t{color:#ffc4ba}
#vc-mic .vc-n{position:absolute;top:-6px;right:-6px;background:#2fd866;color:#000;border-radius:9px;font:700 10px system-ui;padding:1px 5px}
@media (max-width:700px){#soc-panel{width:188px;font-size:12px;top:calc(46px + var(--safe-t,0px))}#soc-panel .sp-b button{font-size:10px}}
`;

export function createSocial(ctx) {
  // ctx: { pvp() -> internal pvp api, friends: { request(n), relationOf(n) }, toast(m, ms) }
  const pv = () => { try { return ctx.pvp?.() || null; } catch { return null; } };
  const toast = (m, ms) => { try { ctx.toast?.(m, ms); } catch {} };
  let panel = null, inv = null, mic = null, fold = ls.get('pfp_soc_fold', '0') === '1', sig = '', invAt = new Map(), sentAt = new Map(), invT = 0, joinSeq = 0;
  const doc = typeof document !== 'undefined' ? document : null;
  function css() { if (doc && !doc.getElementById('soc-css')) { const s = doc.createElement('style'); s.id = 'soc-css'; s.textContent = CSS; doc.head.appendChild(s); } }
  const stop = (n) => { for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'wheel', 'keydown']) n.addEventListener(ev, (e) => e.stopPropagation(), { passive: true }); };

  // ---------- who is on this server ----------
  function players() {
    const p = pv(); if (!p || p.where !== 'harbor' || !p.room) return [];
    const now = performance.now(), out = [];
    for (const q of p.peers?.values?.() || []) { if (!okId(q.id) || now - (q.heard || 0) > 6000) continue; const n = cleanN(q.name); if (!n) continue; out.push({ id: q.id, n, mate: !!p.isHarborSquadMate?.(q) }); }
    return out.sort((a, b) => (b.mate - a.mate) || a.n.localeCompare(b.n));
  }
  const rel = (n) => { try { return ctx.friends?.relationOf?.(n) || ''; } catch { return ''; } };

  // ---------- map side panel ----------
  function ensurePanel() {
    if (panel || !doc) return; css();
    panel = doc.createElement('div'); panel.id = 'soc-panel'; panel.hidden = true; panel.classList.toggle('fold', fold);
    panel.innerHTML = `<div class="sp-h"><b>👥 ON THIS SERVER <span class="sp-c"></span></b><button type="button" class="sp-fold" aria-label="Open player list" aria-expanded="false" aria-controls="soc-roster">▾</button></div><div class="sp-list" id="soc-roster"></div><div class="sp-foot">Invite pirates to your squad. Muting hides their chat &amp; voice.</div>`;
    doc.body.appendChild(panel); stop(panel);
    const isPhoneMap = () => typeof matchMedia === 'function' && matchMedia('(max-width: 700px)').matches;
    const syncFoldUi = () => {
      if (!panel) return;
      panel.classList.toggle('fold', fold);
      const b = panel.querySelector('.sp-fold');
      if (b) { b.textContent = fold ? '▾' : '▴'; b.setAttribute('aria-expanded', String(!fold)); b.setAttribute('aria-label', fold ? 'Open player list' : 'Collapse player list'); }
    };
    const setFold = (v, persist = true) => { fold = !!v; syncFoldUi(); if (persist) ls.set('pfp_soc_fold', fold ? '1' : '0'); sig = ''; draw(); };
    let beforePad;
    panel._openPadRoster = () => {
      if(panel.hidden)return false;
      beforePad=fold;panel.dataset.padRoster='';setFold(false,false);return true;
    };
    panel._closePadRoster = () => {
      if(!Object.hasOwn(panel.dataset,'padRoster'))return;
      delete panel.dataset.padRoster;setFold(beforePad,false);
    };
    panel._setFold = setFold; panel._isPhoneMap = isPhoneMap; // used when the map first opens
    panel.querySelector('.sp-h').addEventListener('click', (e) => { e.stopPropagation(); setFold(!fold); });
    syncFoldUi();
    panel.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-a]'); if (!b || b.disabled) return; e.stopPropagation();
      const a = b.dataset.a, id = b.dataset.id, n = cleanN(b.dataset.n);
      if (a === 'mute') { setMuted(n, !isMuted(n)); voice.applyMutes(); toast(isMuted(n) ? `🔇 <b>${esc(n)}</b> muted` : `🔊 <b>${esc(n)}</b> unmuted`, 1600); }
      else if (a === 'add') { b.disabled = true; Promise.resolve(ctx.friends?.request?.(n)).finally(() => { sig = ''; draw(); }); }
      else if (a === 'sq') invite(id, n);
      sig = ''; draw();
    });
  }
  function draw() {
    if (!panel || panel.hidden) return;
    const list = players(), my = pv()?.party?.code || '', harbor = pv()?.where === 'harbor' && !!pv()?.room;
    const s = JSON.stringify([fold, my, harbor, list.map(p => [p.id, p.n, p.mate, isMuted(p.n), rel(p.n), sentAt.has(p.id)])]);
    if (s === sig) return; sig = s;
    panel.querySelector('.sp-c').textContent = harbor ? `(${list.length + 1})` : '';
    if (fold) return;
    const L = panel.querySelector('.sp-list');
    const active = doc.activeElement, focused = L.contains(active) ? active.dataset : null, scroll = L.scrollTop;
    const row = (p) => {
      const r = rel(p.n), mu = isMuted(p.n), fr = r === 'friend';
      const tag = mu ? '<span class="sp-tag muted">MUTED</span>' : fr ? '<span class="sp-tag fr">FRIEND</span>' : '';
      const addTxt = fr ? '✓ FRIEND' : r === 'sent' ? 'SENT' : r === 'incoming' ? '✓ ACCEPT' : '+ FRIEND';
      return `<div class="sp-row"><div class="sp-n${p.mate ? ' mate' : fr ? ' fr' : ''}${mu ? ' mut' : ''}"><span class="sp-name">${esc(p.n)}</span>${tag}</div><div class="sp-b">` +
        `<button type="button" data-a="mute" data-id="${p.id}" data-n="${esc(p.n)}" class="${mu ? 'on' : ''}" aria-label="Mute chat and voice for ${esc(p.n)}" aria-pressed="${mu}">${mu ? 'UNMUTE' : 'MUTE'}</button>` +
        `<button type="button" data-a="add" data-id="${p.id}" data-n="${esc(p.n)}"${fr || r === 'sent' ? ' disabled' : ''}>${addTxt}</button>` +
        (p.mate ? '' : `<button type="button" data-a="sq" data-id="${p.id}" data-n="${esc(p.n)}"${sentAt.has(p.id) ? ' disabled' : ''}>${sentAt.has(p.id) ? 'INVITED' : 'INVITE'}</button>`) + '</div></div>';
    };
    const section = (name, rows, squad = false) => rows.length ? `<section aria-label="${name}"><h3 class="sp-section${squad ? ' sp-squad' : ''}">${name}<span>${rows.length}</span></h3>${rows.map(row).join('')}</section>` : '';
    L.innerHTML = list.length ? section('Your squad', list.filter(p => p.mate), true) + section('Other pirates', list.filter(p => !p.mate))
      : `<div class="sp-empty">${harbor ? 'Just you on this server right now.' : 'Set sail to the Harbor to see who is on your server.'}</div>`;
    L.scrollTop = scroll;
    if (focused) {
      const controls = [...L.querySelectorAll('button[data-a]')];
      const same = controls.find(b => b.dataset.id === focused.id && b.dataset.a === focused.a && !b.disabled);
      const peer = controls.find(b => b.dataset.id === focused.id && !b.disabled);
      const back=panel.querySelector('.sp-fold'), next=same||peer||back;
      if(!restorePadFocus(active,next)){
        next?.focus({ preventScroll: true });
        // Refreshing the roster can move the selected pirate to another
        // section. Preserve the old viewport unless the focused row moved
        // outside it; never pan or scroll the parent chart.
        if(next&&L.contains(next)){
          const a=next.getBoundingClientRect(), b=L.getBoundingClientRect();
          const top=b.top+L.clientTop, bottom=top+L.clientHeight;
          if(a.top<top)L.scrollTop+=a.top-top;
          else if(a.bottom>bottom)L.scrollTop+=a.bottom-bottom;
        }
      }
    }
  }

  // ---------- squad invites (harbor room 'soc') ----------
  async function invite(id, n) {
    const p = pv(); if (!p?.room || !okId(id)) return;
    let code = p.party?.code || ''; if (!code) { code = p.partyMake?.() || ''; await new Promise((r) => setTimeout(r, 300)); }
    if (!okCode(code)) { toast('could not make a squad, try again', 1800); return; }
    p.room.send('soc', { t: 'si', to: id, i: p.myId, n: cleanN(p.name), c: code }, { now: true });
    sentAt.set(id, performance.now()); toast(`⚓ Squad invite sent to <b>${esc(n)}</b>`, 1800);
  }
  function onNet(m, from) {
    const p = pv(); if (!p || !m || m.to !== p.myId || !okId(m.i) || (from && from !== m.i)) return;
    const n = cleanN(m.n) || 'PIRATE';
    if (m.t === 'si' && okCode(m.c)) {
      if (isMuted(n)) return;
      const now = performance.now(); if (invAt.has(m.i) && now - invAt.get(m.i) < 10000) return; invAt.set(m.i, now);
      if (p.party?.code && p.party.code.toUpperCase() === m.c.toUpperCase()) return;
      showInvite(m.i, n, m.c);
    } else if (m.t === 'sn') { sentAt.delete(m.i); toast(`<b>${esc(n)}</b> passed on the squad`, 1600); sig = ''; }
  }
  function showInvite(id, n, code) {
    if (!doc) return; css();
    if (!inv) { inv = doc.createElement('div'); inv.id = 'soc-inv'; inv.hidden = true; doc.body.appendChild(inv); stop(inv); }
    inv.innerHTML = `<span>⚓ <b>${esc(n)}</b> wants you in their squad</span><button type="button" class="go">JOIN</button><button type="button">NO</button>`;
    inv.hidden = false; clearTimeout(invT); invT = setTimeout(() => { inv.hidden = true; }, 20000);
    const [go, no] = inv.querySelectorAll('button');
    go.onclick = async (e) => {
      e.stopPropagation(); inv.hidden = true;
      const seq = ++joinSeq, p = pv();
      let outcome;
      try { outcome = await p?.partyJoin?.(code); } catch { outcome = false; }
      if (seq !== joinSeq || p !== pv() || outcome === null) return;
      toast(outcome === true ? '⚓ Joined the squad channel' : 'Couldn’t join the squad. Try again if you get another invite.', outcome === true ? 1800 : 2600);
    };
    no.onclick = (e) => { e.stopPropagation(); inv.hidden = true; const p = pv(); p?.room?.send?.('soc', { t: 'sn', to: id, i: p.myId, n: cleanN(p.name) }, { now: true }); };
  }

  // ---------- voice chat with your squad ----------
  const voice = (() => {
    let on = ls.get(VOICE_KEY, '0') === '1', micOn = ls.get(MIC_KEY, '1') !== '0', stream = null, asking = false;
    let faceContext=null, micFace=null,voiceEpoch=0;
    function faceAudioContext(){
      if(faceContext)return faceContext;
      try{const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(AC)faceContext=new AC();}catch{}
      return faceContext;
    }
    function unlockFace(){try{if(faceContext?.state==='suspended')faceContext.resume()?.catch(()=>{});}catch{}}
    if(doc)for(const ev of ['pointerdown','touchend','keydown'])doc.addEventListener(ev,unlockFace,{passive:true,capture:true});
    const pcs = new Map(), heard = new Map();
    const can = () => typeof RTCPeerConnection !== 'undefined' && !!navigator?.mediaDevices?.getUserMedia;
    const room = () => {const p=pv();return p&&!p.spectating&&p.active!==false?p.party?.room||null:null;};
    const mateName = (id) => cleanN(pv()?.party?.mates?.get?.(id)?.n) || '';
    async function getMic() {
      const scope=room(),epoch=voiceEpoch;
      if(!on||!scope||!pv()?.party?.code)return null;
      if (stream || asking) return stream; asking = true;
      try { const next = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); if(!on||room()!==scope||voiceEpoch!==epoch||!pv()?.party?.code){for(const t of next.getTracks()){t.enabled=false;t.stop();}asking=false;return null;} stream=next;micFace?.dispose();micFace=meterStream(faceAudioContext(),stream);unlockFace();applyMic(); }
      catch { if(room()===scope&&voiceEpoch===epoch)toast('🎙 Microphone blocked, so you can listen but not talk', 2600); stream = null; }
      asking = false; return stream;
    }
    function applyMic() { for (const t of stream?.getAudioTracks?.() || []) t.enabled = micOn&&!!room(); drawMic(); }
    function drop(id) { const c = pcs.get(id); if (!c) return; c.face?.dispose();try { c.pc.ontrack=null;c.pc.onconnectionstatechange=null;c.pc.close(); } catch {} try { c.audio.muted=true;c.audio.pause?.();c.audio.srcObject = null; c.audio.remove(); } catch {} pcs.delete(id); drawMic(); }
    function dropAll() { voiceEpoch++;for (const id of [...pcs.keys()]) drop(id); heard.clear(); if (stream) { for (const t of stream.getTracks()){t.enabled=false;t.stop();} stream = null; } micFace?.dispose();micFace=null;try{faceContext?.close()?.catch(()=>{});}catch{}faceContext=null;drawMic(); }
    const gathered = (pc) => new Promise((r) => { if (pc.iceGatheringState === 'complete') return r(); const t = setTimeout(r, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); });
    function make(id) {
      const scope=room();if(!on||!scope)return null;drop(id);
      const pc = new RTCPeerConnection({ iceServers: ICE }), audio = new Audio(); audio.autoplay = true; audio.muted = isMuted(mateName(id));
      if (doc) { audio.style.display = 'none'; doc.body.appendChild(audio); }
      for (const t of stream?.getAudioTracks?.() || []) pc.addTrack(t, stream);
      if (!stream) pc.addTransceiver('audio', { direction: 'recvonly' });
      pc.ontrack = (e) => { if(pcs.get(id)?.pc!==pc||room()!==scope)return;audio.srcObject = e.streams[0] || new MediaStream([e.track]); audio.play?.().catch(() => {});c.face?.dispose();c.face=meterStream(faceAudioContext(),audio.srcObject);unlockFace(); };
      pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) drop(id); drawMic(); };
      const c = { pc, audio, at: performance.now(), face:null }; pcs.set(id, c); drawMic(); return c;
    }
    async function call(id) {
      const scope=room(),c = make(id), me = pv()?.myId;if(!c)return;
      try { await c.pc.setLocalDescription(await c.pc.createOffer()); await gathered(c.pc); if (pcs.get(id) !== c||room()!==scope) return;
        scope.send('vc', { k: 'o', f: me, to: id, s: c.pc.localDescription.sdp.slice(0, 12000) }); } catch { drop(id); }
    }
    async function onSig(m) {
      const p = pv(),scope=room(),epoch=voiceEpoch;if (!scope||!on || !p || !m || !okId(m.f) || m.f === p.myId) return;
      if (m.to && m.to !== p.myId) return;
      if (!p.party?.mates?.has?.(m.f)) return; // only your live squad
      if (m.k === 'h') { heard.set(m.f, performance.now()); return; }
      if (typeof m.s !== 'string' || m.s.length > 12000) return;
      if (m.k === 'o') {
        heard.set(m.f, performance.now()); await getMic();if(room()!==scope||voiceEpoch!==epoch||!on)return;const c = make(m.f);if(!c)return;
        try { await c.pc.setRemoteDescription({ type: 'offer', sdp: m.s }); await c.pc.setLocalDescription(await c.pc.createAnswer()); await gathered(c.pc); if (pcs.get(m.f) !== c||room()!==scope) return;
          scope.send('vc', { k: 'a', f: p.myId, to: m.f, s: c.pc.localDescription.sdp.slice(0, 12000) }); } catch { drop(m.f); }
      } else if (m.k === 'a') { const c = pcs.get(m.f); if (c && c.pc.signalingState === 'have-local-offer') { try { await c.pc.setRemoteDescription({ type: 'answer', sdp: m.s }); } catch { drop(m.f); } } }
    }
    let lastHello = 0;
    function tick() {
      const p = pv(), r = room(), now = performance.now();drawBtn();
      if (!on || !p || !r || !p.party?.code) { if (pcs.size || stream) dropAll(); drawMic(); return; }
      if (!stream && !asking) getMic();
      if (now - lastHello > 4000) { lastHello = now; r.send('vc', { k: 'h', f: p.myId }); }
      for (const [id, at] of heard) { if (now - at > 14000 || !p.party.mates.has(id)) { heard.delete(id); drop(id); } }
      for (const id of heard.keys()) { const c = pcs.get(id); if (!c && p.myId < id) call(id); else if (c && c.pc.connectionState !== 'connected' && now - c.at > 15000 && p.myId < id) call(id); }
      drawMic();
    }
    function applyMutes() { for (const [id, c] of pcs) c.audio.muted = !room()||isMuted(mateName(id)); }
    // Only active squad participants and already-playing, non-muted audio.
    const unregisterFace=registerVoiceFaceSource(key=>{
      const p=pv();if(!on||!p?.party?.code||!room()||p.spectating)return null;
      if(key===LOCAL_VOICE_FACE)return micOn&&liveAudioTrack(stream,true)?micFace?.read()||null:null;
      const c=pcs.get(key);if(!c||c.pc.connectionState!=='connected'||!p.party.mates?.has?.(key)||
        isMuted(mateName(key))||c.audio.muted||c.audio.paused||!liveAudioTrack(c.audio.srcObject))return null;
      return c.face?.read()||null;
    });
    function destroyFace(){unregisterFace();dropAll();if(doc){for(const ev of ['pointerdown','touchend','keydown'])doc.removeEventListener(ev,unlockFace,true);globalThis.removeEventListener?.('pagehide',dropAll);}}
    if(doc)globalThis.addEventListener?.('pagehide',dropAll);
    let micLabel = '';
    function drawMic() {
      if (!doc) return;
      const show = on && !!room() && !!pv()?.party?.code;
      if (!mic && show) { css(); mic = doc.createElement('button'); mic.id = 'vc-mic'; mic.type = 'button'; doc.body.appendChild(mic); stop(mic); mic.onclick = (e) => { e.stopPropagation(); setMic(!micOn); }; }
      if (!mic) return; mic.hidden = !show; if (!show) return;
      const live = [...pcs.values()].filter((c) => c.pc.connectionState === 'connected').length;
      const sending = micOn && !!stream, label = sending ? 'MIC ON' : asking ? 'WAITING' : micOn ? 'LISTEN' : 'MUTED';
      const key = label + ':' + live; if (key === micLabel) return; micLabel = key;
      mic.classList.toggle('off', !sending);
      mic.setAttribute('aria-pressed', String(sending));
      mic.setAttribute('aria-busy', String(asking));
      mic.setAttribute('aria-label', 'Squad microphone');
      mic.title = `Squad voice · ${label} · ${live} connected · click to ${micOn ? 'mute' : 'unmute'}`;
      mic.innerHTML = `<span class="vc-k" aria-hidden="true">SQUAD</span><span class="vc-t" aria-hidden="true">${label}</span>${live ? `<span class="vc-n" aria-hidden="true">${live}</span>` : ''}`;
    }
    function setMic(v) { if(pv()?.spectating)return;micOn = !!v; ls.set(MIC_KEY, micOn ? '1' : '0'); applyMic(); toast(micOn ? '🎙 Mic on' : '🔇 Mic muted', 1200); }
    function setOn(v) {
      if (v && !can()) { toast('Voice chat is not supported in this browser', 2200); v = false; }
      on = !!v; ls.set(VOICE_KEY, on ? '1' : '0'); if (!on) dropAll(); else { if (!pv()?.party?.code) toast('🎙 Voice is on: join a squad to talk with them', 2400); tick(); }
      drawBtn();
    }
    let btn = null,btnKey='';
    function drawBtn() {
      if (!btn) return;
      const watching=!!pv()?.spectating,available = can()&&!watching, live = available && on;const key=[watching,available,on].join(':');if(key===btnKey)return;btnKey=key;
      btn.disabled = !available;
      btn.textContent = `${live ? '🎙' : '🔇'} SQUAD VOICE ${watching?'SPECTATING':!available ? 'UNAVAILABLE' : on ? 'ON' : 'OFF'}`;
      btn.setAttribute('aria-pressed', String(live));
      btn.setAttribute('aria-label', `Squad voice chat ${!available ? 'unavailable' : on ? 'on' : 'off'}`);
      btn.title = watching?'Player voice is disabled while spectating.':available ? `Squad voice chat ${on ? 'ON' : 'OFF'} · tap to toggle` : 'Squad voice requires browser voice and microphone support.';
      btn.classList.toggle('voice-off', !live);
    }
    function mountButton() {
      if (!doc || btn) return; const after = doc.getElementById('pause-sound'); if (!after) return;
      btn = doc.createElement('button'); btn.id = 'btn-voice'; btn.type = 'button'; btn.className = 'ghost';
      btn.onclick = (e) => { e.stopPropagation(); setOn(!on); }; after.insertAdjacentElement('afterend', btn); drawBtn();
    }
    return { onSig, tick, setOn, setMic, applyMutes, mountButton, destroyFace,suspendForSpectator:dropAll, get on() { return on; }, get links() { return pcs.size; }, _pcs: pcs };
  })();

  // ---------- loop ----------
  let vt = 0;
  function loop() {
    const open = !!doc?.documentElement.classList.contains('isle-map-open');
    if (open) { ensurePanel(); if (panel.hidden) { panel.hidden = false; sig = ''; if (panel._isPhoneMap?.()) panel._setFold?.(true, false); else panel._setFold?.(fold, false); } draw(); }
    else if (panel && !panel.hidden) { panel._closePadRoster?.();panel.hidden = true; }
    const now = performance.now(); for (const [id, t] of sentAt) if (now - t > 30000) sentAt.delete(id);
    if (now - vt > 1000) { vt = now; voice.tick(); }
  }
  let iv = 0;
  if (doc) { voice.mountButton(); iv = setInterval(loop, 400); }
  return { onNet, onSig: (m) => voice.onSig(m), isMuted, setMuted, players, voice, invite, destroy: () => { clearInterval(iv); voice.destroyFace(); } };
}
