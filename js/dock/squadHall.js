import { SQUAD_INVITE_MS, tabHidden } from '../pollScale.js'; // [scale] Fix 2: invite pill 15 s, hidden tab quiet
import { getPulse } from '../pulse.js'; // [scale-free] invite poll rides the shared pulse
// [squad-hall] BANKSY 9:35 PM: Squad Hall panel — every online pirate across harbor copies + arenas, INVITE TO SQUAD + JOIN WORLD.
// [invite-discreet] BANKSY 10:06/10:07 PM: invites = a small pill under INVENTORY (expand for Accept/Decline), pad VIEW when invites pending.
// Reuses the existing party system (js/pvp.js partyJoin / partyLeave) and the give-dropdown's inv_online presence list (enriched with world).
const CSS = `
#sq-hall{position:fixed;inset:0;z-index:63;display:flex;align-items:center;justify-content:center;background:#100c08ac;
 padding:max(10px,var(--safe-t,0px)) max(12px,var(--safe-r,0px)) max(10px,var(--safe-b,0px)) max(12px,var(--safe-l,0px));box-sizing:border-box;
 font:14px/1.35 system-ui,sans-serif;color:#f7e9d1;visibility:hidden;opacity:0;transition:opacity .18s ease,visibility 0s linear .18s}
#sq-hall.on{visibility:visible;opacity:1;transition:opacity .18s ease}
#sq-hall .sq-box{box-sizing:border-box;width:min(574px,100%);height:min(650px,100%);min-height:0;display:flex;flex-direction:column;background:#211a24;
 border:1px solid #94734e;border-radius:16px;box-shadow:0 16px 48px #000b;transform:translateY(6px);transition:transform .18s ease;overflow:hidden}
#sq-hall.on>.sq-box{transform:none}
#sq-hall .sq-head{display:flex;align-items:center;gap:12px;padding:12px 14px 8px;flex:none}
#sq-hall .sq-head h2{flex:1;margin:0;font:700 25px/1.15 system-ui,sans-serif;color:#ffdb9c}
#sq-hall button{min-height:44px;border-radius:8px;border:1px solid #806848;background:#372c31;color:#ffe8c2;font:650 13px/1.2 system-ui,sans-serif;cursor:pointer;padding:0 11px;touch-action:manipulation}
#sq-hall button:hover:not(:disabled){background:#514039}
#sq-hall button:disabled{opacity:.64;cursor:default}
#sq-hall button:focus-visible,#sq-note button:focus-visible{outline:2px solid #ffdc91;outline-offset:2px}
#sq-hall .sq-head .sq-x{width:44px;flex:none;padding:0;font-size:20px}
#sq-hall .sq-party{margin:0 14px 8px;padding:8px 10px;border-radius:10px;background:#2f2630;font-size:13px;flex:none;display:flex;gap:8px;align-items:center;justify-content:space-between}
#sq-hall .sq-party>span{min-width:0;overflow-wrap:anywhere}
#sq-hall .sq-party b{color:#ffdb9c;letter-spacing:.04em}
#sq-hall .sq-party button{flex:none}
#sq-hall .sq-sub{margin:0;padding:4px 14px 9px;font-size:13px;color:#d3bfa4;border-bottom:1px solid #544453;flex:none}
#sq-hall .sq-list{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;
 -webkit-overflow-scrolling:touch;padding:4px 12px 14px;scrollbar-width:thin;scrollbar-color:#a48662 #251e28;scrollbar-gutter:stable;scroll-padding-block:12px}
#sq-hall .sq-list:focus-visible{outline:2px solid #ffdc91;outline-offset:-2px}
#sq-hall .sq-list::-webkit-scrollbar{width:8px}
#sq-hall .sq-list::-webkit-scrollbar-track{background:#251e28}
#sq-hall .sq-list::-webkit-scrollbar-thumb{background:#a48662;border-radius:8px;border:1px solid #251e28}
#sq-hall .sq-rows{margin:0;padding:0;list-style:none}
#sq-hall .sq-row{box-sizing:border-box;display:grid;grid-template-columns:34px minmax(0,1fr) auto;align-items:center;gap:8px;
 min-height:57px;padding:6px 8px;border-radius:9px;background:#312632;margin-bottom:5px}
#sq-hall .sq-row .av{width:34px;height:34px;border-radius:50%;background:#503b52;color:#ffe1a8;display:grid;place-items:center;font-weight:700}
#sq-hall .sq-row .who{min-width:0;display:flex;flex-direction:column;gap:3px}
#sq-hall .sq-row .who b{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#sq-hall .sq-row .who em{font-style:normal;font-size:12px;color:#d3bfa4}
#sq-hall .sq-row .acts{display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end}
#sq-hall .sq-row [data-inv],#sq-hall .sq-party [data-a="new"]{background:#f0cb92;border-color:#f0cb92;color:#2a211d}
#sq-hall .sq-row [data-inv]:hover:not(:disabled),#sq-hall .sq-party [data-a="new"]:hover{background:#ffe3b4}
#sq-hall .sq-sec{margin:0;font-size:12px;font-weight:750;color:#ebc78d;letter-spacing:.07em;padding:10px 4px 6px}
#sq-hall .sq-empty{text-align:center;padding:26px 10px;font-weight:600;color:#f4e6d0}
#sq-hall .sq-empty small{display:block;font-size:13px;color:#d3bfa4;margin-top:6px}
#sq-hall .sq-sk{height:44px;border-radius:9px;background:#302633;margin:5px 0}
@media (max-width:540px){
 #sq-hall .sq-row{grid-template-columns:34px minmax(0,1fr)}
 #sq-hall .sq-row .acts{grid-column:1/-1;justify-content:stretch}
 #sq-hall .sq-row .acts button{flex:1 1 auto;padding-inline:7px}
 #sq-hall .sq-party{font-size:12px}
}
@media (max-height:410px){
 #sq-hall .sq-head{padding-block:3px}
 #sq-hall .sq-party{padding-block:3px;margin-bottom:3px}
 #sq-hall .sq-sub{padding-block:3px}
}
@media (prefers-reduced-motion:reduce){#sq-hall,#sq-hall .sq-box{transition:none}}
@media (forced-colors:active){#sq-hall .sq-list{scrollbar-color:auto}}
/* [invite-discreet] BANKSY 10:06 PM: small non-blocking pill under INVENTORY (not a centred toast) */
#sq-note{display:none;align-self:flex-end;margin-top:4px;pointer-events:auto;z-index:9;position:relative;font-family:'Just Another Hand',cursive}
#sq-note.on{display:block}
#sq-note .sq-pill{display:flex;align-items:center;gap:6px;max-width:min(220px,46vw);padding:4px 10px 2px;border-radius:999px;border:2px solid #ffcd77;background:rgba(42,24,64,.92);color:#ffcd77;cursor:pointer;font-size:18px;letter-spacing:.03em;white-space:nowrap;box-shadow:0 2px 8px #000;touch-action:manipulation}
#sq-note .sq-pill .ic{font-size:16px;line-height:1}
#sq-note .sq-pill .nm{overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1;color:#f4e2bb}
#sq-note .sq-pill .n{min-width:1.2em;padding:0 5px;border-radius:999px;background:#fa0d0d;color:#fff;font:bold 13px system-ui,sans-serif;text-align:center}
#sq-note .sq-pill .gly{display:none;font:12px system-ui,sans-serif;opacity:.85;border:1px solid rgba(255,205,119,.55);border-radius:6px;padding:0 4px;color:#ffcd77}
html.pfp-padc #sq-note .sq-pill .gly{display:inline-block}
#sq-note.pulse .sq-pill{animation:sqPulse 1s ease-in-out 3}
@keyframes sqPulse{50%{background:#6a4fb3;box-shadow:0 0 12px #ffcd77}}
#sq-note-panel{display:none;position:absolute;right:0;top:calc(100% + 6px);width:min(260px,72vw);padding:8px;border-radius:12px;border:2px solid #ffcd77;background:linear-gradient(#2a1840,#1a0f28);box-shadow:0 8px 22px #000;z-index:10;touch-action:manipulation}
#sq-note.open #sq-note-panel{display:block}
#sq-note-panel .sq-ir{display:flex;align-items:center;gap:6px;padding:5px 6px;border-radius:10px;border:2px solid #6a4fb3;background:#1e1230;margin-bottom:5px;font-size:18px;color:#f4e2bb}
#sq-note-panel .sq-ir:last-child{margin-bottom:0}
#sq-note-panel .sq-ir b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:normal}
#sq-note-panel .sq-ir small{display:block;font-size:13px;color:#cdb68c;line-height:1}
#sq-note-panel .sq-ir button{font:15px 'Just Another Hand',cursive;padding:3px 8px 1px;border-radius:8px;border:2px solid #ffcd77;cursor:pointer;flex:none}
#sq-note-panel .sq-ir .ok{background:#fa0d0d;color:#fff}#sq-note-panel .sq-ir .no{background:#1a0f07;color:#ffcd77}
@media (max-height:520px){#hud-tr #sq-note{position:absolute;right:calc(100% + 8px);top:90px;margin:0}#sq-note-panel{right:0;left:auto;top:calc(100% + 4px)}}
@media (max-width:600px){#sq-note .sq-pill{font-size:16px;padding:3px 8px 1px;max-width:min(180px,42vw)}}
`;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cleanName = (n) => String(n ?? '').replace(/[<>&"'`\\\u0000-\u001f]/g, '').trim().slice(0, 20);

function worldLabel(p) {
  if (!p) return 'ONLINE';
  if (p.w === 'arena') return p.mode === 'squads' ? 'SQUADS ARENA' : 'SOLO ARENA';
  if (p.w === 'queue') return p.mode === 'squads' ? 'SQUADS QUEUE' : 'SOLO QUEUE';
  if (p.w === 'spec') return 'SPECTATING';
  if (p.w === 'harbor') return p.copy > 1 ? `HARBOR ${p.copy}` : 'HARBOR';
  return 'ONLINE';
}

export function createSquadHall({ pvp, toast, nearby = () => [] }) {
  if (!document.getElementById('sq-hall-css')) {
    const s = document.createElement('style'); s.id = 'sq-hall-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  const el = document.createElement('div'); el.id = 'sq-hall'; el.inert = true; el.setAttribute('aria-hidden','true'); el.innerHTML = `<div class="sq-box" role="dialog" aria-modal="true" aria-labelledby="sq-heading">
    <div class="sq-head"><h2 id="sq-heading">Squad Hall</h2><button type="button" class="sq-x" aria-label="Close">✕</button></div>
    <div class="sq-party" data-party></div>
    <div class="sq-sub" role="status" aria-live="polite" aria-atomic="true">Pirates across every world</div>
    <div class="sq-list" role="region" aria-label="Online pirates" tabindex="0"></div>
  </div>`;
  document.body.appendChild(el);
  // [invite-discreet] pill under #tm-btn (INVENTORY) in the top-right HUD column
  const note = document.createElement('div'); note.id = 'sq-note'; note.innerHTML = `<button type="button" class="sq-pill" aria-label="Squad invites" aria-controls="sq-note-panel" aria-expanded="false"><span class="ic" aria-hidden="true">🔔</span><span class="nm"></span><span class="n" hidden>1</span><kbd class="gly" data-gly></kbd></button><div id="sq-note-panel" role="region" aria-label="Squad invites"></div>`;
  const host = document.getElementById('hud-tr') || document.body; host.appendChild(note);
  const pill = note.querySelector('.sq-pill'), panel = note.querySelector('#sq-note-panel');
  for (const ev of ['pointerdown', 'touchstart', 'mousedown']) note.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });

  let online = null, loading = false, reqId = 0, busy = '', pollT = 0, inviteT = 0, invites = [], noteOpen = false, lastPulse = '', joinSeq = 0;
  const $ = (sel, root = el) => root.querySelector(sel);
  const me = () => { try { return cleanName(pvp()?.name || ''); } catch { return ''; } };
  const party = () => { try { return pvp()?.partyInfo?.() || { code: '', mate: null, msg: '' }; } catch { return { code: '', mate: null, msg: '' }; } };

  let returnFocus = null;
  const dialogOn = () => el.classList.contains('on');
  const focus = (x) => { if (!x?.isConnected || x.disabled) return false; x.focus({ preventScroll: true }); return document.activeElement === x; };
  // Never destroy a focused action on an unchanged poll. When a peer joins
  // or changes worlds, restore the same actionable control by its stable key.
  const ACTION = ['inv','join','fr','a'];
  function updateHtml(root, html, fallback) {
    if (root._sqHtml === html) return false;
    const active = document.activeElement, inScope = root.contains(active);
    const attr = inScope && ACTION.find(k => active?.dataset?.[k] != null);
    const key = attr && active.dataset[attr];
    const owner = (b) => b?.closest('.sq-row,.sq-ir')?.dataset.person;
    const person = inScope && owner(active), scroll = root.scrollTop;
    root.innerHTML = html; root._sqHtml = html; root.scrollTop = scroll;
    if (inScope && active !== root && (dialogOn() || (root===panel && noteOpen))) {
      const buttons = [...root.querySelectorAll('button:not(:disabled)')];
      const same = attr && buttons.find(b => b.dataset[attr] === key && (!person || owner(b)===person));
      const next = person && buttons.find(b => owner(b)===person);
      if(focus(same)||focus(next))document.activeElement.scrollIntoView({block:'nearest'});
      else focus(fallback);
    }
    return true;
  }
  function partyBar() {
    const p = party(), box = $('[data-party]');
    const mates = Array.isArray(p.mates) ? p.mates : (p.mate ? [p.mate] : []);
    const html = p.code ?
      `<span>Squad <b>${esc(p.code)}</b> · ${mates.length ? esc(mates.map(m=>m.n).join(', ')) : esc(p.msg || 'Waiting for crew')}</span><button type="button" data-a="leave">Leave squad</button>` :
      '<span>No squad yet<br>Harbor co-op (up to 16) or Arena 2v2</span><button type="button" data-a="new">New squad</button>';
    updateHtml(box,html,box.firstElementChild ? $('.sq-x') : null);
  }
  $('[data-party]').addEventListener('click',(e)=>{
    const b=e.target.closest('button[data-a]'); if(!b)return;
    if(b.dataset.a==='leave'){pvp()?.partyLeave?.();draw();focus($('[data-party] button'));}
    if(b.dataset.a==='new'){pvp()?.partyMake?.();draw();focus($('[data-party] button'));toast?.('SQUAD READY<br><small>share the code · Harbor friendly fire OFF</small>',2400);}
  });

  function rows() {
    const mine = me().toLowerCase(), seen = new Map(), out = [];
    for (const n of nearby() || []) { const c = cleanName(n); if (!c || c.toLowerCase() === mine) continue; const k = c.toLowerCase(); if (!seen.has(k)) { seen.set(k, 1); out.push({ n: c, w: 'harbor', copy: 0, here: true, mode: '' }); } }
    for (const p of online || []) {
      const c = cleanName(p?.n); if (!c || c.toLowerCase() === mine) continue; const k = c.toLowerCase();
      if (seen.has(k)) { const row = out.find(x => x.n.toLowerCase() === k); if (row && !row.copy && p.copy) Object.assign(row, { copy: p.copy | 0, mode: p.mode || '', w: p.w || row.w }); continue; }
      seen.set(k, 1); out.push({ n: c, w: p.w === 'arena' || p.w === 'queue' || p.w === 'spec' ? p.w : 'harbor', copy: p.copy | 0, mode: p.mode || '', here: false });
    }
    out.sort((a, b) => (b.here - a.here) || a.n.localeCompare(b.n, 'en', { sensitivity: 'base' }));
    return out;
  }

  const roster = $('.sq-list'), summary = $('.sq-sub');
  function draw() {
    partyBar();
    const all=rows(), here=all.filter(p=>p.here), rest=all.filter(p=>!p.here);
    const section=(key,title,group)=>!group.length?'':`<section aria-labelledby="sq-${key}"><h3 id="sq-${key}" class="sq-sec">${title} · ${group.length}</h3><ul class="sq-rows" role="list">${group.map(rowHtml).join('')}</ul></section>`;
    const waiting=loading&&!online;
    let h=section('here','Your world',here)+section('other','Other worlds',rest);
    if(waiting)h+='<div class="sq-sk" aria-hidden="true"></div><div class="sq-sk" aria-hidden="true"></div>';
    else if(!all.length)h+='<div class="sq-empty">No other pirates online<small>This list refreshes while the hall is open.</small></div>';
    updateHtml(roster,h,roster);
    const copy=waiting?'Checking harbors and arenas…':`${all.length} pirate${all.length===1?'':'s'} online`;
    if(summary.textContent!==copy)summary.textContent=copy;
    if(roster.getAttribute('aria-busy')!==String(waiting))roster.setAttribute('aria-busy',String(waiting));
  }
  roster.addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    const d=b.dataset;
    if(d.inv)invite(d.inv);
    if(d.fr){
      b.disabled=true;
      try{await window.PFP_FRIENDS?.request?.(d.fr);}catch{}finally{
        if(b.isConnected)b.disabled=false;
        draw();
      }
    }
    if(d.join)joinWorld(d.join,d.w,d.copy,d.mode);
  });

  // [v356 friends] "+ FRIEND" on every pirate in the hall (your world first): sends a friend request (js/friends.js)
  function frBtn(n, dis) { const F = window.PFP_FRIENDS; if (!F) return ''; const r = F.relationOf?.(n) || '';
    return r === 'friend' ? '' : `<button type="button" class="join" data-fr="${esc(n)}" aria-label="${r==='incoming'?'Accept friend request from':r==='sent'?'Friend request sent to':'Add friend'} ${esc(n)}"${dis}${r === 'sent' ? ' disabled' : ''}>${r === 'sent' ? 'REQUESTED' : r === 'incoming' ? '+ ACCEPT' : '+ FRIEND'}</button>`; }
  function rowHtml(p) {
    const lab = p.here ? 'YOUR HARBOR' : worldLabel(p);
    const dis = busy === p.n ? ' disabled' : '';
    return `<li class="sq-row" data-person="${esc(p.n.toLowerCase())}"><span class="av" aria-hidden="true">${esc(p.n[0].toUpperCase())}</span><div class="who"><b>${esc(p.n)}</b><em>${esc(lab)}${p.mode === 'squads' && p.w === 'harbor' ? ' · SQUADS MODE' : ''}</em></div>
      <div class="acts">${frBtn(p.n, dis)}<button type="button" data-inv="${esc(p.n)}" aria-label="Invite ${esc(p.n)} to squad"${dis}>Invite</button><button type="button" class="join" data-join="${esc(p.n)}" data-w="${esc(p.w)}" data-copy="${p.copy | 0}" data-mode="${esc(p.mode || '')}" aria-label="Join ${esc(p.n)} in their world"${dis}>Join world</button></div></li>`;
  }

  async function load() {
    const id = ++reqId; loading = true; draw();
    let r = null;
    try { r = await Promise.race([pvp()?.inv?.call('inv_online', { detail: true }), new Promise(res => setTimeout(() => res(null), 6000))]); } catch { r = null; }
    if (id !== reqId) return; loading = false;
    online = r?.ok && Array.isArray(r.players) ? r.players : online;
    draw();
  }

  async function invite(name) {
    name = cleanName(name); if (!name || busy) return; busy = name; draw();
    try {
      let code = party().code;
      if (!code) { code = pvp()?.partyMake?.() || ''; }
      if (!code) { toast?.('COULD NOT OPEN A PARTY', 2000); return; }
      const world = (() => { try { const pv = pvp(); if (!pv) return ''; if (pv.where === 'arena') return pv.mode === 'squads' ? 'Squads arena' : 'Solo arena'; const c = pv.roomIdx | 0; return c > 1 ? `Harbor ${c}` : 'Harbor'; } catch { return ''; } })();
      const r = await pvp()?.inv?.call('squad_invite', { to: name, code, world });
      if (r?.ok) toast?.(`INVITE SENT TO ${esc(name)}<br><small>party ${esc(code)}</small>`, 2400);
      else toast?.(r?.why || r?.error || 'INVITE FAILED', 2200);
    } finally { busy = ''; draw(); }
  }

  async function joinWorld(name, w, copy, mode) {
    name = cleanName(name); if (!name || busy) return; busy = name; draw();
    try {
      const r = await pvp()?.joinWorld?.({ name, w, copy: copy | 0, mode: mode || '' });
      if (r?.ok) { close(); toast?.(r.msg || `JOINING ${esc(name)}'S WORLD…`, 2400); }
      else toast?.(r?.why || r?.error || 'CANNOT JOIN THAT WORLD', 2400);
    } finally { busy = ''; draw(); }
  }

  function setNoteOpen(v) { noteOpen = !!v; note.classList.toggle('open', noteOpen); pill.setAttribute('aria-expanded',String(noteOpen)); if (noteOpen) drawNotePanel(); }
  function drawNote() {
    if (!invites.length) { if (note.classList.contains('on')) { note.classList.remove('on', 'pulse'); setNoteOpen(false); panel.innerHTML = ''; panel._sqHtml = ''; } lastPulse = ''; return; }
    const key = invites.map(i => i.from + '|' + i.code).join(',');
    const first = invites[0], nm = first.from || 'INVITE', count = invites.length > 1 ? String(invites.length) : '';
    if (!note.classList.contains('on')) note.classList.add('on');
    const nmEl = pill.querySelector('.nm'), n = pill.querySelector('.n');
    if (nmEl.textContent !== nm) nmEl.textContent = nm;
    if (count) { if (n.hidden || n.textContent !== count) { n.hidden = false; n.textContent = count; } }
    else if (!n.hidden) n.hidden = true;
    if (key !== lastPulse) { lastPulse = key; note.classList.remove('pulse'); void note.offsetWidth; note.classList.add('pulse'); if (noteOpen) drawNotePanel(); }
    else if (noteOpen && !panel.childElementCount) drawNotePanel();
    syncGlyph();
  }
  function drawNotePanel() {
    const html = invites.map((i, idx) => `<div class="sq-ir" data-i="${idx}" data-person="${esc(i.from+'|'+i.code)}"><span><b>${esc(i.from)}</b>${i.world ? `<small>${esc(i.world)}</small>` : `<small>party ${esc(i.code)}</small>`}</span>
      <button type="button" class="ok" data-a="1">ACCEPT</button><button type="button" class="no" data-a="0">DECLINE</button></div>`).join('');
    if(!updateHtml(panel,html,pill))return;
    panel.querySelectorAll('button').forEach(b => b.onclick = (e) => { e.stopPropagation(); const row = b.closest('.sq-ir'); ack(invites[+row.dataset.i], b.dataset.a === '1'); });
  }
  async function ack(i, ok) {
    if (!i) return;
    const seq = ok ? ++joinSeq : 0;
    invites = invites.filter(x => !(x.from === i.from && x.code === i.code));
    drawNote();
    try { await pvp()?.inv?.call('squad_invite_ack', { from: i.from, code: i.code, ok: !!ok }); } catch {}
    const p = ok ? pvp() : null;
    let pending;
    if (ok) {
      try { pending = p?.partyJoin?.(i.code); } catch { pending = false; }
      if (el.classList.contains('on')) draw();
    }
    if (!invites.length) setNoteOpen(false);
    if (ok) {
      let outcome;
      try { outcome = await pending; } catch { outcome = false; }
      if (seq !== joinSeq || p !== pvp() || outcome === null) return;
      toast?.(outcome === true ? '⚓ Joined the squad channel' : 'Couldn’t join the squad. Try again if you get another invite.', outcome === true ? 1800 : 2600);
    }
  }
  // [invite-discreet] glyph + pill DOM only on invite / pad-mode changes — never from the per-frame dock tick
  let glyTxt = null, partySig = '';
  function syncGlyph() {
    const g = pill.querySelector('[data-gly]');
    let next = '';
    try {
      if (document.documentElement.classList.contains('pfp-padc'))
        next = document.documentElement.classList.contains('pfp-pad-ps') ? 'CREATE' : 'VIEW';
    } catch { next = 'VIEW'; }
    if (next === glyTxt) return; glyTxt = next; g.textContent = next;
  }
  // pad brand / connect flips html.pfp-padc (js/gamepad.js) — one observer, not a per-frame check
  try { new MutationObserver(() => syncGlyph()).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); } catch {}
  pill.onclick = (e) => { e.stopPropagation(); if (!invites.length) return; setNoteOpen(!noteOpen); };
  addEventListener('pointerdown', (e) => { if (noteOpen && !note.contains(e.target)) setNoteOpen(false); }, true);

  function applyInvites(r) {
    const list = r?.ok && Array.isArray(r.invites) ? r.invites.filter(i => i && i.from && i.code).slice(0, 8) : [];
    invites = list; // server already drops expired (TTL); empty = clear the pill
    drawNote();
  }
  function hookPulse() {
    const pulse = getPulse(); if (!pulse || hookPulse.on) return pulse;
    hookPulse.on = true;
    pulse.setOpen('hall', () => el.classList.contains('on'));
    pulse.on((r) => { if (r?.invites) { inviteT = (typeof performance !== 'undefined' ? performance.now() : Date.now()); applyInvites(r.invites); } });
    return pulse;
  }
  async function pollInvites() {
    let r = null;
    try { r = await pvp()?.inv?.call('squad_invites'); } catch { r = null; }
    applyInvites(r);
  }

  function tick(now) {
    const pulse = hookPulse();
    // invites: pulse every 30 s (8 s while the hall is open); fallback is SQUAD_INVITE_MS; hidden tab stays quiet
    if (!pulse && !tabHidden() && now - inviteT > SQUAD_INVITE_MS) { inviteT = now; pollInvites(); }
    if (el.classList.contains('on')) {
      if (now - pollT > 8000) { pollT = now; load(); }
      else if (now - pollT > 500) { // party bar only when the hall is open, and only if the party text changed
        const p = party(), mates = Array.isArray(p.mates) ? p.mates : (p.mate ? [p.mate] : []), sig = (p.code || '') + '|' + mates.map(m => m.n).join(',') + '|' + (p.msg || '');
        if (sig !== partySig) { partySig = sig; partyBar(); }
      }
    }
  }

  const onKey = (e) => {
    if(e.key==='Tab' && dialogOn()){
      const options=[...el.querySelectorAll('button:not(:disabled),.sq-list')];
      const i=options.indexOf(document.activeElement), edge=e.shiftKey?0:options.length-1;
      if(i<0||i===edge){e.preventDefault();e.stopImmediatePropagation();focus(options[e.shiftKey?options.length-1:0]);}
      return;
    }
    if (e.key !== 'Escape' && e.code !== 'Escape') return;
    if (noteOpen && !dialogOn()) { e.preventDefault(); e.stopImmediatePropagation(); setNoteOpen(false); focus(pill); return; }
    if (!el.classList.contains('on')) return;
    e.preventDefault(); e.stopImmediatePropagation(); close();
  };
  el.addEventListener('pointerdown', (e) => { if (e.target === el) close(); });
  $('.sq-x').onclick = () => close();
  document.addEventListener('keydown', onKey, true);
  // The game's bubble-phase Space/Tab controls must not consume native
  // button activation and roster scrolling while these controls own focus.
  el.addEventListener('keydown', e=>e.stopPropagation());
  note.addEventListener('keydown', e=>{if(noteOpen)e.stopPropagation();});

  function open() {
    if(!dialogOn()){
      returnFocus=document.activeElement;
      setNoteOpen(false);
      el.inert=false;el.setAttribute('aria-hidden','false');el.classList.add('on');
      focus($('.sq-x'));
    }
    pollT = 0; inviteT = 0; load(); pollInvites();
  }
  function close() {
    reqId++; loading = false;
    if(!dialogOn())return;
    if(!focus(returnFocus)&&el.contains(document.activeElement))document.activeElement.blur();
    returnFocus=null;
    el.inert=true;el.setAttribute('aria-hidden','true');el.classList.remove('on');
  }
  function openInvites() { if (!invites.length) { pollInvites().then(() => { if (invites.length) setNoteOpen(true); }); return; } setNoteOpen(true); }
  function hasInvites() { return invites.length > 0; }

  // background invite pill (harbor tick calls tick); openInvites / hasInvites for the pad VIEW binding
  return { open, close, tick, pollInvites, openInvites, hasInvites, get isOpen() { return el.classList.contains('on'); }, get noteOpen() { return noteOpen; }, _setOnline(o) { online = o; loading = false; draw(); }, _draw: draw, _setInvites(list) { invites = list || []; drawNote(); } };
}
