// PUMPFUN PIRATES · PvP transport layer. pvp.js only talks to this interface, so the wire can be swapped:
//   createNet({ prefix, myId }) -> net
//     net.kind ('supabase' | 'relay'), net.cfg (PVP_NET[kind]: hz, maxArena, ...)
//     net.lobby(op, { name, cap, offer }) -> Promise<seat>   op: play | spec | poll | accept | decline | died | leave
//        seat = { state: 'harbor'|'queue'|'offer'|'play'|'spec'|'full'|'error', pos, queue, players, cap, offer_in, ... }
//     net.openRoom(idx) -> Promise<Link>
//   Link: on(ev, fn), send(ev, payload, { now }), setState(fn), open, close(), onStatus, stats(), heard (peers seen < 6 s)
// Everything a client says in one tick (its ship state + any events) goes out as ONE message, so an arena of N players
// at r Hz costs N·r·(N+S) Realtime msgs/s on Supabase (see PVP_NET in config.js), and N·r frames/s on the relay server.
// Static fields (name, levels, skin, K/D…) are only re-sent when they change or every 3 s (delta); an unchanged, quiet
// ship is suppressed down to a keepalive. Receivers merge deltas back into a full state before pvp.js sees it.
import { legacyStanceCode } from './onfoot/stanceMotion.js';
import { Room } from './net.js';
import { retryAfterOf } from './netGate.js'; // [cache-queue] Retry-After on 429 / 5xx
import { isNetId, safeMerge } from './safe.js'; // [security] peer ids are whitelisted, peer JSON is merged without __proto__ keys
import { SUPABASE_URL, SUPABASE_ANON_KEY, PVP_NET, PVP_RELAY_URL, HARBOR_NET } from './config.js';

const STATIC = ['n', 'lv', 'sk', 'K', 'D', 'm', 'k', 'd', 'g', 'pc', 'hj', 'gr', 'ec', 'cr', 'cc', 'fs', 'wl','nc','ncc','sc','co','tj']; // fs = on-foot cosmetic only. // [Raul weapon-sync] wl = weapon rarity + musket attachments (js/onfoot/weaponLook.js) // [Raul gear colours] cc = the crew's hat colour (js/crewLoadout.js crewColorToWire) // [Timothy] cr = the crew's own loadout (js/crewLoadout.js crewToWire) // [v98] pc = squads party tag; [v99] hj = when you joined this harbor copy (host order) // [Timothy] gr = equipped shop gear (js/pirateGear.js gearToWire)
const HARBOR_FIELDS = ['x','z','y','v','t','l','h','a','p','bt','bK','bD','dk','ds','fp','um','ft','ai'];
const DYN_EPS = { x: 0.25, z: 0.25, y: 0.015, v: 0.15, t: 0.05 };

export class Batcher { // exported for tests
  constructor(myId, cfg, rawSend) {
    this.harbor = cfg === HARBOR_NET; this.checkedAt = -Infinity;
    this.myId = myId; this.cfg = cfg; this.rawSend = rawSend; this.handlers = new Map(); this.q = []; this.provider = null;
    this.last = 0; this.lastDyn = null; this.lastStatic = ''; this.lastStaticT = 0; this.full = new Map(); this.heardAt = new Map();
    this.sent = 0; this.recv = 0; this.bytes = 0; this.byEv = {}; this.t0 = performance.now(); this.forceStatic = true; this.specs = 0; // [v339] spectator count (synced from lob.specs)
    this.timer = setInterval(() => this.tick(), 50);
  }
  on(ev, fn) { this.handlers.set(ev, fn); return this; }
  setState(fn) { this.provider = fn; }
  heard() { const now = performance.now(); let n = 0; for (const [id, t] of this.heardAt) { if (now - t < 6000) n++; else { this.heardAt.delete(id); this.full.delete(id); } } return n; }
  hz() { const heard = this.heard(); if (!heard) return this.cfg.soloHz; // [Emerly] boost: an optional () => Hz (harbor rooms: the battle areas' fight rate, 0 = off)
    // [v339] t1800u Solo Arena auto-scale: N·r·(N+S) <= scaleBudget (76.8); 2-4p stay at 4 Hz, 8p drops to 1.2 Hz. Cannon volleys still flush via { now: true }.
    let r;
    if (this.cfg.scaleBudget) {
      const n = Math.max(2, heard + 1), m = n + Math.max(0, this.specs | 0);
      r = Math.max(this.cfg.minHz || 1, Math.min(this.cfg.hz, +(this.cfg.scaleBudget / (n * m)).toFixed(3)));
    } else {
      let b = 0; if (this.boost) try { b = Math.min(this.cfg.fight?.max || 10, Math.max(0, +this.boost() || 0)); } catch { b = 0; }
      r = Math.max(this.cfg.hz, b);
    }
    return this.distanceHz(r, heard); }
  // [scale-dist] BANKSY t2512u "Do 2 3 4": nearby peers (within nearM metres) keep the room's full rate so close fights
  // stay smooth; if every heard peer is farther, drop to farHz. Broadcast is still all-to-all, so this cuts
  // Realtime msgs/s (N·r·(N+S)) whenever the room is spread out. Unknown / missing positions stay at full rate
  // (first packets, and the v339 scaleBudget tests). Shots / hits still flush immediately via { now: true }.
  nearestM() {
    const me = this.lastDyn;
    if (!Number.isFinite(+me?.x) || !Number.isFinite(+me?.z)) return 0;
    let seen = 0, best = Infinity;
    for (const f of this.full.values()) {
      if (!Number.isFinite(+f.x) || !Number.isFinite(+f.z)) continue;
      seen++;
      // Two pirates can be shoulder to shoulder even with ships at opposite ports.
      let d = Math.hypot((+f.x) - me.x, (+f.z) - me.z);
      if (this.harbor && Array.isArray(me.ft) && Array.isArray(f.ft)) {
        const walking = Math.hypot(f.ft[0] - me.ft[0], f.ft[1] - me.ft[1]);
        if (Number.isFinite(walking)) d = Math.min(d, walking);
      }
      if (d < best) best = d;
    }
    return seen ? best : 0;
  }
  distanceHz(r, heard = this.heard()) {
    const nearM = +this.cfg.nearM || 0;
    if (!nearM || !heard) return r;
    const floor = Math.max(this.cfg.minHz || 0, this.cfg.farHz ?? this.cfg.soloHz ?? 1);
    return this.nearestM() > nearM ? Math.min(r, floor) : r;
  }
  queueAiFlush() {
    if(!this.aiFlushPending){
      const token=this.aiFlushPending={};
      queueMicrotask(()=>{if(this.aiFlushPending!==token)return;this.aiFlushPending=null;this.q=this.q.filter(row=>this.aiCurrent(row));if(this.q.some(row=>this.aiMeta?.has(row)))this.flush(true);});
    }
  }
  aiCurrent(row) {
    const meta=this.aiMeta?.get(row);
    return !meta || (performance.now()<=meta.until&&meta.valid());
  }
  send(ev, payload, o = {}) {
    const row=[ev,payload];this.q.push(row);
    // Host AI may fire several actual broadside events in one animation
    // task. Put them in the existing batch, not separate all-room packets.
    // Ordinary/immediate player and control events still flush synchronously.
    if(this.harbor&&ev==='shot'&&o.now&&o.coalesceAi===true&&typeof o.validAi==='function'){
      (this.aiMeta||=new WeakMap()).set(row,{valid:o.validAi,until:performance.now()+100,retried:false});
      if(this.q.length<40)this.queueAiFlush();else this.flush(true);
    }else if(o.now)this.flush(true);
    return true;
  }
  tick() {
    const now = performance.now();
    // Once an idle send is suppressed, don't rebuild the entire state at 20 Hz.
    if (this.harbor && !this.q.length && !this.forceStatic && now - this.checkedAt < 95) return;
    if (now - this.last >= 1000 / this.hz() - 8) this.flush(false);
  }
  flush(force) {
    this.aiFlushPending=null;
    if(this.aiMeta)this.q=this.q.filter(row=>this.aiCurrent(row));
    const now = performance.now(), st = this.provider ? this.provider() : null;
    this.checkedAt = now;
    let s, sig, dyn, full;
    if (st) {
      const stat = {};
      for (const k of STATIC) if (k in st) stat[k] = st[k];
      sig = JSON.stringify(stat);
      dyn = { ...st };
      for (const k of STATIC) delete dyn[k];
      const prev = this.lastDyn;
      // A shore ledge changes only the visual stance on already-due motion/heartbeat.
      // Project it back to legacy fp=0 for cadence while retaining raw fp in deltas.
      const moved = !prev || Object.keys(dyn).some(k => k==='fp' && this.harbor && legacyStanceCode(dyn.fp)===0 && legacyStanceCode(prev.fp)===0 ? false : DYN_EPS[k]
        ? Math.abs((dyn[k] ?? 0) - (prev[k] ?? 0)) > DYN_EPS[k]
        : dyn[k] !== prev[k] && (typeof dyn[k] !== 'object' || JSON.stringify(dyn[k]) !== JSON.stringify(prev[k])));
      // Combine the idle heartbeat with the periodic full snapshot. Two intervals
      // still fit inside the 6s peer and berth expiry. Active fights retain their Hz.
      const idle = this.harbor && !moved && !force && !this.q.length;
      full = this.forceStatic || sig !== this.lastStatic || now - this.lastStaticT > 3000;
      if (idle && !this.forceStatic && sig === this.lastStatic) {
        if (now - this.last < 2750) return;
        full = true;
      }
      if (!force && !this.q.length && !moved && !full && now - this.last < this.cfg.keepalive * 1000) return;
      s = { ...(full ? st : dyn), i: this.myId };
      if (this.harbor && !full && prev) {
        // Existing receivers merge by id. Only omit unchanged, persistent fields.
        // Clear transitions (0, false, empty berth/pose) always travel.
        for (const k of HARBOR_FIELDS) if (s[k] === prev[k]) delete s[k];
      }
    } else if (!this.q.length) return;
    const msg = { i: this.myId };
    if (s) msg.s = s;
    if (this.q.length) msg.e = this.q.splice(0, 40);
    this.last = now;
    if (!this.rawSend(msg)) {
      this.forceStatic=true;
      // Only retry AI rows after a definitive local 'not sent' result, once
      // in this same task, with the exact old authority and short expiry.
      // No retries after actually sending, no cross-room/host replay; the
      // established failure semantics for non-AI events remain unchanged.
      const retry=(msg.e||[]).filter(row=>{
        const meta=this.aiMeta?.get(row);
        if(!meta||meta.retried||!this.aiCurrent(row))return false;
        meta.retried=true;return true;
      });
      if(retry.length)this.q.unshift(...retry);
      if(this.q.some(row=>this.aiMeta?.has(row)&&this.aiCurrent(row)))this.queueAiFlush();
      return;
    }
    if (s) {
      if (full) { this.lastStatic = sig; this.lastStaticT = now; this.forceStatic = false; }
      this.lastDyn = dyn;
      this.byEv['s:s'] = (this.byEv['s:s'] || 0) + 1;
    }
    this.sent++;
    for (const [ev] of msg.e || []) this.byEv['s:' + ev] = (this.byEv['s:' + ev] || 0) + 1;
    // A queued AI row may sit behind >40 ordinary events. Drain the
    // existing ordered backlog in same-task batches until it is sent.
    if(this.q.some(row=>this.aiMeta?.has(row)&&this.aiCurrent(row)))this.queueAiFlush();
  }
  receive(m) { // one batched message from another client
    if (!m || !isNetId(m.i) || m.i === this.myId) return; // [security H5] only base36 ids (6-20): an id is never markup
    this.recv++; this.heardAt.set(m.i, performance.now());
    if (this.harbor && Array.isArray(m.e) && m.e.slice(0,40).some(e => e?.[0] === 'hello')) this.forceStatic = true;
    if (m.s && typeof m.s === 'object' && !Array.isArray(m.s)) {
      const f = safeMerge(this.full.get(m.i) || Object.create(null), m.s); f.i = m.i; this.full.set(m.i, f); // [security] null prototype, no __proto__ keys
      if ('n' in f) this.dispatch('s', { ...f }, m.i); // wait for the first full state (≤ 3 s) before showing a ship
    }
    if (Array.isArray(m.e)) for (const ev of m.e.slice(0, 40)) if (Array.isArray(ev) && typeof ev[0] === 'string' && (ev[1] == null || (typeof ev[1] === 'object' && !Array.isArray(ev[1])))) this.dispatch(ev[0], ev[1] || {}, m.i);
  }
  // fn(payload, from): `from` = the (whitelisted) id of the batch the event arrived in, so handlers can check a payload's own id against it
  dispatch(ev, p, from) { this.byEv['r:' + ev] = (this.byEv['r:' + ev] || 0) + 1; const fn = this.handlers.get(ev); if (fn) { try { fn(p, from); } catch (e) { console.warn('[pvp] handler', ev, e); } } }
  stats() { const secs = (performance.now() - this.t0) / 1000; return { secs, sent: this.sent, recv: this.recv, sentPerSec: this.sent / secs, recvPerSec: this.recv / secs, byEv: { ...this.byEv }, hz: this.hz() }; }
  resetStats() { this.sent = this.recv = 0; this.byEv = {}; this.t0 = performance.now(); }
  stop() { this.aiFlushPending=null;if(this.aiMeta)this.q=this.q.filter(row=>!this.aiMeta.has(row));clearInterval(this.timer); }
}

// ---------------- Supabase Realtime (free-plan fallback) ----------------
function supabaseNet({ prefix, myId, ticket }) {
  const cfg = PVP_NET.supabase;
  async function lobby(op, o = {}) {
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/pvp_lobby`, { method: 'POST', keepalive: !!o.keepalive,
        headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
        body: JSON.stringify({ p_seat: o.seat, p_prefix: o.prefix || prefix, p_op: op, p_name: o.name || null, p_cap: o.cap ?? null, p_offer: o.offer ?? null }) });
      if (!r.ok) return { state: 'error', status: r.status, retryAfter: retryAfterOf(r) }; // [cache-queue] callers back off (js/netGate.js)
      return await r.json();
    } catch { return { state: 'error' }; }
  }
  const openRoom = (idx) => openBatched(`${prefix}-${idx}`, myId, cfg, ticket);
  return { kind: 'supabase', cfg, lobby, openRoom };
}
async function openBatched(name, myId, cfg, ticket, requirePrivate=false) { // one Realtime channel + the one-message-per-tick batcher
  const room = new Room(name, { ticket, requirePrivate }); // [security M1] ticket(name) -> { jwt } (private channel), else the public join
  const link = new Batcher(myId, cfg, (msg) => room.send('b', msg));
  room.on('b', (m) => link.receive(m));
  link.open = false; link.onStatus = () => {};
  room.onStatus = (s) => { link.open = room.open; if (room.open) link.forceStatic = true; link.onStatus(s); };
  link.close = () => { link.stop(); room.close(); link.open = false; };
  try { await room.connect(); } catch (e) { link.stop(); room.close(); throw e; }
  link.open = true; link.room = room;
  Object.defineProperty(link, 'open', { get: () => room.open, set() {} });
  return link;
}

// ---------------- [v99] SHARED HARBOR copies (Supabase Realtime only; the relay build keeps private harbors) ----------------
//   createHarborNet({ prefix, myId }) -> null | { cfg, call(op, { seat, name, cap, keepalive }), openRoom(copy) }
//   call ops (pvp_harbor RPC, migration 021): beat (get / keep a copy seat) | spec (watch the busiest copy) | peek | leave
//   A copy of n pirates + s spectators costs n·1.5·(n+s) msgs/s (1 Hz state + volleys); the RPC keeps the harbor total
//   inside the free plan without ever touching the Solo / Squads arena budget.
export const HARBOR_PREFIX_RE = /^pfp-harbor(-[a-z0-9]{1,16})?$/; // = migration 021 / 041 p_prefix check (lower-case codes only)
export function createHarborNet({ prefix, myId, ticket }) {
  if (PVP_RELAY_URL || !SUPABASE_URL || !HARBOR_NET.on) return null;
  const cfg = HARBOR_NET; const base = prefix; let pfx = prefix; // [backpack-pvp server picker] pfx = 'pfp-harbor' (public) | 'pfp-harbor-<code>' (OWN server)
  let berthV2 = true;
  async function call(op, o = {}) {
    const useV2 = berthV2 && (op === 'beat' || op === 'claim') && o.revision != null;
    if (op === 'claim' && !useV2) return {state:'legacy'};
    try {
      const common={p_seat:o.seat,p_prefix:o.prefix||pfx,p_op:op,p_name:o.name||null,p_cap:o.cap??null,p_want_copy:o.wantCopy??null};
      const r=await fetch(`${SUPABASE_URL}/rest/v1/rpc/${useV2?'pvp_harbor_v2':'pvp_harbor'}`,{method:'POST',keepalive:!!o.keepalive,
        ...((op==='beat'||op==='claim')&&typeof AbortSignal!=='undefined'&&AbortSignal.timeout?{signal:AbortSignal.timeout(o.timeout||5000)}:{}),
        headers:{'Content-Type':'application/json',apikey:SUPABASE_ANON_KEY,Authorization:`Bearer ${SUPABASE_ANON_KEY}`},
        body:JSON.stringify(useV2?{...common,p_intent:o.intent||'sync',p_berth:o.berth??null,p_revision:o.revision}:common)});
      if(useV2&&r.status===404){berthV2=false;return op==='claim'?{state:'legacy'}:call(op,o);}
      if(!r.ok)return {state:'error',status:r.status,retryAfter:retryAfterOf(r)};
      return await r.json();
    }catch{return {state:'error',status:0};}
  }
  const setPrefix = (p) => { pfx = HARBOR_PREFIX_RE.test(String(p || '')) ? String(p) : base; return pfx; };
  return { kind: 'harbor', cfg, get prefix() { return pfx; }, base, setPrefix, call, openRoom: (copy) => openBatched(`${pfx}-${copy}`, myId, cfg, ticket) };
}


// Staging-only cohort: neither a stale or absent response nor an invalid
// private assertion can fall through to the unversioned public room.
export const FLEET_QA_PREFIX='pfp-harbor-Fleet1';
export function fleetTopic(copy,epoch){
 const e=String(epoch||'');
 return Number.isInteger(copy)&&copy>=1&&copy<=60&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(e)?'pfp-fleet1-'+copy+'-'+e:null;
}
export function createFleetHarborNet({myId,callFleet,openFleet=openBatched,prefix='pfp-harbor'}){
 if(PVP_RELAY_URL||!SUPABASE_URL||!HARBOR_NET.on)return null;
 let admission=null,lastSeat=null,pendingSeat=null,requestSeq=0,pfx=prefix,ledgerRoom=null;
 const cfg=HARBOR_NET;
 async function call(op,o={}){
  if(op==='peek')return callFleet('fleet_lookup_v4',{prefix:o.prefix||pfx,copy:o.wantCopy||null});
  if(!['beat','claim','leave'].includes(op))return {state:'error',why:'fleet QA does not admit spectators'};
  let seq=requestSeq;
  if(op==='beat'){seq=++requestSeq;pendingSeat=o.seat;}
  if(op==='leave'&&(o.seat===lastSeat||o.seat===pendingSeat)){++requestSeq;admission=null;lastSeat=null;pendingSeat=null;ledgerRoom=null;}
  try{
   const r=await callFleet('fleet_admit_v4',{prefix:o.prefix||pfx,net:myId,seat:o.seat,op,name:o.name||'PIRATE',wantCopy:o.wantCopy??null,intent:o.intent||'sync',berth:o.berth??null,revision:o.revision??0},{keepalive:!!o.keepalive,timeout:o.timeout||5000});
   if(op==='beat'){
    if(seq!==requestSeq)return {state:'error',why:'stale beat'};
    pendingSeat=null;
    const a=r?.fleet_admission;
    admission=r?.state==='play'&&a?.protocol===1&&a.copy===r.copy&&a.admission_locked_until_empty===true&&a.requires_all_clients===true&&a.legacy_spectators_excluded===true&&a.prefix===(o.prefix||pfx)&&fleetTopic(a.copy,a.epoch)?{copy:a.copy,epoch:a.epoch,prefix:a.prefix,at:performance.now()}:null;
    lastSeat=admission?o.seat:null;
    if(!admission)ledgerRoom=null;
    if(!admission){
     // Never turn explicit denial into a network outage, or retain a stale
     // internal admission. The caller may use its existing bounded grace for
     // actual network/5xx results only. Explicit full/compatibility is kept.
     if(r?.requires_protocol!==undefined||r?.state==='full')return r;
     if(r?.state==='error'&&Number.isInteger(r.status))return {state:'error',status:r.status,retryAfter:r.retryAfter||0};
     return {state:'error',status:409,why:'versioned admission required'};
    }
   }
   return r||{state:'error'};
  }catch{if(op==='beat'&&seq===requestSeq){admission=null;lastSeat=null;pendingSeat=null;ledgerRoom=null;}return {state:'error'};}
 }
 return {kind:'harbor',cfg,get prefix(){return pfx;},get ledgerRoom(){return ledgerRoom;},base:prefix,setPrefix:p=>{if(!HARBOR_PREFIX_RE.test(p))return pfx; if(p!==pfx){++requestSeq;admission=null;lastSeat=null;pendingSeat=null;ledgerRoom=null;pfx=p;}return pfx;},call,
  async openRoom(copy){
    const a=admission,seat=lastSeat,privateTopic=fleetTopic(copy,a?.epoch);
    if(!a||a.copy!==copy||!privateTopic||!seat||performance.now()-a.at>12000)throw new Error('fleet admission required');
    const current=()=>admission?.epoch===a.epoch&&admission?.copy===copy&&lastSeat===seat;
    const query=async(topic)=>{if(!current())return null;return callFleet('fleet_ticket_v4',{prefix:a.prefix,net:myId,seat,topic,copy,epoch:a.epoch});};
    // The server explicitly chooses a channel mode before we open a socket.
    // Never retry private refusal using a public channel.
    const first=await query(privateTopic);
    if(!current())throw new Error('stale fleet generation');
    const capability=first?.transport==='capability-public'&&first.private===false&&first.epoch===a.epoch&&/^pfp-fleet-cap-[a-f0-9]{64}$/.test(first.topic);
    const isPrivate=first?.private===true&&first.topic===privateTopic&&typeof first.jwt==='string';
    if(!capability&&!isPrivate)throw new Error('fleet transport denied');
    const topic=capability?first.topic:privateTopic;
    let initial=first;
    const checked=(r)=>r?.private===true&&r?.topic===topic&&typeof r.jwt==='string';
    const ticket=async(name)=>{
      if(!current()||name!==topic)return null;
      const r=initial||await query(topic);initial=null;
      if(checked(r)){ledgerRoom=r.ledgerRoom===('f1:'+copy+':'+a.epoch.replaceAll('-',''))?r.ledgerRoom:null;return r;}
      ledgerRoom=null;return null;
    };
    ledgerRoom=null;
    const link=await openFleet(topic,myId,cfg,capability?null:ticket,!capability);
    if(!current()){link.close();throw new Error('fleet generation changed');}
    if(capability){
      // The public WebSocket has no admission-token refresh. Recheck the
      // server-side capability lease ourselves and fail closed locally.
      let refreshBusy=false;const close=link.close.bind(link);
      const timer=setInterval(async()=>{
        if(refreshBusy)return;refreshBusy=true;
        try{const r=await query(topic);if(!current()||r?.transport!=='capability-public'||r.private!==false||r.topic!==topic||r.epoch!==a.epoch){link.close();link.onStatus?.('limit');}}
        catch{link.close();link.onStatus?.('limit');}finally{refreshBusy=false;}
      },8000);timer?.unref?.();link.close=()=>{clearInterval(timer);close();};
    }
    link.fleetEpoch=a.epoch;link.fleetTransport=capability?'capability-public':'private';return link;
  }
 };
}

// Opt-in versioned client can explicitly select an existing legacy friend room.
// Failure to acquire a modern ticket NEVER changes protocol.
export function createFleetAwareHarborNet({prefix,myId,ticket,callFleet}){
 const legacy=createHarborNet({prefix,myId,ticket}),modern=createFleetHarborNet({prefix,myId,callFleet});
 if(!legacy||!modern)return null;
 let selected=1,pfx=prefix;
 const current=()=>selected===1?modern:legacy;
 return {kind:'harbor',cfg:HARBOR_NET,base:prefix,get prefix(){return pfx;},get protocol(){return selected;},get ledgerRoom(){return selected===1?modern.ledgerRoom:null;},
  setPrefix(p){pfx=modern.setPrefix(p);legacy.setPrefix(pfx);return pfx;},
  setProtocol(v){if(v!==0&&v!==1)throw Error('invalid protocol');selected=v;},
  async status(){return callFleet('fleet_status_v4',{},{timeout:1200});},
  async lookup(p,copy){const r=await callFleet('fleet_lookup_v4',{prefix:p,copy});return r?.ok===true?r:null;},
  // Legacy receive-only spectator operations never mutate the selected
  // player route. In-flight cleanup stays legacy even after Play Harbor.
  spectator:Object.freeze({get prefix(){return pfx;},call(op,o){return ['spec','leave'].includes(op)?legacy.call(op,o):Promise.resolve({state:'error'});},openRoom(copy){return legacy.openRoom(copy);}}),
  call(op,o){return current().call(op,o);},openRoom(copy){return current().openRoom(copy);}
 };
}
// ---------------- relay server (server/relay.js): one socket, lobby + room, server batches one frame per tick ----------------
function relayNet({ prefix, myId, ticket }) {
  const cfg = PVP_NET.relay;
  let ws = null, ready = null, ref = 0, link = null; const wait = new Map(); let pushSeat = null;
  function conn() {
    if (ready) return ready;
    ready = (async () => (ticket ? (await ticket(`${prefix}-1`, { relay: true }).catch(() => null))?.relay : null))().then((tk) => new Promise((res, rej) => {
      // [security M1] a hosted relay with RELAY_TICKET_SECRET only accepts sockets that carry a ticket from the pvp function
      ws = new WebSocket(`${PVP_RELAY_URL}?prefix=${encodeURIComponent(prefix)}&id=${encodeURIComponent(myId)}${tk ? `&ticket=${encodeURIComponent(tk)}` : ''}`);
      const to = setTimeout(() => rej(new Error('relay timeout')), 8000);
      ws.onopen = () => { clearTimeout(to); res(ws); };
      ws.onerror = () => rej(new Error('relay error'));
      ws.onclose = () => { ready = null; for (const f of wait.values()) f({ state: 'error' }); wait.clear(); if (link) { link._open = false; link.onStatus('reconnecting'); } };
      ws.onmessage = (ev) => {
        let d; try { d = JSON.parse(ev.data); } catch { return; }
        if (d.t === 'seat') { const f = wait.get(d.ref); if (f) { wait.delete(d.ref); f(d.seat); } else pushSeat?.(d.seat); }
        else if (d.t === 'f' && link) for (const m of d.m || []) link.receive(m);
        else if (d.t === 'full') { if (link) link.onStatus('limit'); }
      };
    }));
    ready.catch(() => { ready = null; });
    return ready;
  }
  async function lobby(op, o = {}) {
    try { await conn(); } catch { return { state: 'error' }; }
    const r = ++ref; return new Promise((res) => { wait.set(r, res); ws.send(JSON.stringify({ t: 'lobby', ref: r, op, name: o.name, cap: o.cap, offer: o.offer })); setTimeout(() => { if (wait.delete(r)) res({ state: 'error' }); }, 6000); });
  }
  async function openRoom() {
    await conn();
    link = new Batcher(myId, cfg, (msg) => { if (ws?.readyState === 1) { ws.send(JSON.stringify({ t: 'b', s: msg.s, e: msg.e })); return true; } return false; });
    link._open = true; link.onStatus = () => {};
    Object.defineProperty(link, 'open', { get: () => link._open && ws?.readyState === 1, set() {} });
    ws.send(JSON.stringify({ t: 'enter' }));
    link.close = () => { link.stop(); try { ws?.readyState === 1 && ws.send(JSON.stringify({ t: 'exit' })); } catch {} link._open = false; link = null; };
    return link;
  }
  return { kind: 'relay', cfg, lobby, openRoom, set onSeat(f) { pushSeat = f; } };
}

export function createNet(o) { return PVP_RELAY_URL ? relayNet(o) : supabaseNet(o); }
