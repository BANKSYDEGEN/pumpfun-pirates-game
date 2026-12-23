import {eastApproach,eastGlide} from './eastPort.js';
import { berthDisplayNumber } from './berthLabels.js';
import { parkedPose } from './parkPose.js';
// [Emerly] PUMPFUN PIRATES docking: sail slowly near a berth -> DOCK eases the ship in and moors it (parked + invulnerable
// inside SAFE HARBOR); SET SAIL eases it forward out of the slip and hands the helm back. Berths come from the layout
// (nearest stall owns its approach lane). Other pirates in the harbor room claim berths through their synced state (dk = berth id);
// two pirates picking the same berth at once: the lower id keeps it, the other is moved to the next free berth.
const sm = (k) => k * k * (3 - 2 * k), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const DOCK = { range: 60, slow: 6.6, inMin: 2.2, inMax: 4.2, outLen: 34, outT: 3.4 };

export function createDocking({ berths, myId }) {
  const meId = () => String(typeof myId === 'function' ? myId() : myId); // [v152] a getter (the room id arrives after the harbor is built)
  const byId = new Map(berths.map(b => [b.id, b]));
  const spawnOrder = berths.filter(b=>!b.remote).sort((a,b) => berthDisplayNumber(a) - berthDisplayNumber(b));
  const peers = new Map(); // peerId -> { berth, t, fresh }
  const st = { mode: 'sea', berth: null, t: 0, dur: 0, from: null, ctl: null, spawnAt: 0, moveFrom: null, leased:false };   // [v152] spawnAt = moored by the join spawn (a few s of grace to settle a clash)
  const takenBy = (id) => { for (const [pid, p] of peers) if (p.berth === id && performance.now() - p.t < 6000) return pid; return null; };
  const isFree = (b) => !takenBy(b.id) && (st.berth !== b);
  function nearest(x, z, maxD = DOCK.range, free = true, samePort = null) {
    let best = null, bd = maxD; for (const b of berths) { if ((samePort !== null && !!b.remote !== samePort) || (free && !isFree(b))) continue; const d = Math.hypot(b.x - x, b.z - z); if (d < bd) { bd = d; best = b; } } return best; }
  // what the DOCK prompt should say for this ship: { berth } | { reason: 'fast' | 'full' } | null (no berth near)
  function query(s) {
    if (st.mode !== 'sea') return null;
    const any = nearest(s.x, s.z, 144, false); if (!any) return null;
    if(!any.remote && Math.hypot(s.x-any.x,s.z-any.z)>=DOCK.range)return null;
    if(any.remote){
      const lane=eastApproach(s,any);
      if(!lane||lane.reason)return lane;
    }
    // One nearest-stall catchment, not overlapping free-stall circles: never auto-glide
    // across an occupied ship / intervening jetty to a farther free stall.
    const b = any;
    if (!isFree(b)) return { reason: berths.every(q => !!q.remote !== !!b.remote || !isFree(q)) ? 'full' : 'taken' };
    if (Math.abs(s.speed) > DOCK.slow) return { reason: 'fast', berth: b };
    return { berth: b };
  }
  function begin(s, b) {
    if (!b || byId.get(b.id)!==b || st.mode!=='sea' || !isFree(b)) return false;
    if(b.remote){
      const lane=query(s);
      if(!lane || lane.reason || lane.berth!==b)return false;
    }
    const d = Math.hypot(b.x - s.x, b.z - s.z);
    Object.assign(st, { spawnAt: 0, moveFrom: null, mode: 'in', berth: b, t: 0, dur: Math.min(DOCK.inMax, Math.max(DOCK.inMin, d / 6)), from: { x: s.x, z: s.z, yaw: s.yaw, speed: s.speed } });
    if(b.remote){
      st.dur=s.x-b.x<92&&Math.cos(s.yaw-b.yaw)>.99?Math.max(2.2,d/13):9;
      return true;
    }
    // bezier control: carry on along the current heading a little, so the ship swings in rather than sliding sideways
    const k = Math.min(12, d * 0.45); st.ctl = { x: s.x + Math.sin(s.yaw) * k, z: s.z + Math.cos(s.yaw) * k }; return true;
  }
  // SET SAIL: ease forward out of the slip and swing toward open water (berth.out), ending under way on the curve's heading
  function setSail(s) { if (st.mode !== 'docked') return false; const b = { ...st.berth, ...parkedPose(s, st.berth) }, fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), o = b.out || { x: fx, z: fz }, L = b.outLen || DOCK.outLen; // [v117] quay berths: a short swing
    Object.assign(st, { spawnAt: 0, moveFrom: null, mode: 'out', t: 0, dur: b.remote?6.8:DOCK.outT, from: { x: b.x, z: b.z, yaw: b.yaw }, ctl: { x: b.x + fx * L * 0.5, z: b.z + fz * L * 0.5 }, to: { x: b.x + fx * L * 0.85 + o.x * L * 0.75, z: b.z + fz * L * 0.85 + o.z * L * 0.75 } }); return true; }
  function pose(s, x, z, yaw, speed) { s.x = x; s.z = z; s.yaw = yaw; s.speed = speed; s.turn = 0; }
  // call every frame AFTER the normal ship move: overrides the pose while docking / docked / leaving
  function tick(s, dt) {
    if (st.mode === 'sea') return false;
    const berth = st.berth, b = berth && { ...berth, ...parkedPose(s, berth) }; if (!b && st.mode !== 'out') { st.mode = 'sea'; return false; } st.t += dt; const k = Math.min(1, st.t / st.dur), e = sm(k);   // [v131] never throw on a lost berth
    if(st.mode==='in' && b.remote){
      const p=eastGlide(st.from,b,k);
      pose(s,p.x,p.z,p.yaw,0);
      if(k>=1){moor(s,berth);return 'docked';}
    } else if (st.mode === 'in') {
      const u = 1 - e, x = u * u * st.from.x + 2 * u * e * st.ctl.x + e * e * b.x, z = u * u * st.from.z + 2 * u * e * st.ctl.z + e * e * b.z;
      pose(s, x, z, st.from.yaw + wrap(b.yaw - st.from.yaw) * e, (1 - e) * Math.max(1.5, Math.abs(st.from.speed)));
      if (k >= 1) { moor(s,berth); return 'docked'; }
    } else if (st.mode === 'docked') pose(s, b.x, b.z, b.yaw, 0);
    else if (st.mode === 'out') {
      const u = k * k * 0.5 + 0.5 * e, v = 1 - u, f = st.from, c = st.ctl, q = st.to; // starts gently, leaves at ~4 m/s
      const x = v * v * f.x + 2 * v * u * c.x + u * u * q.x, z = v * v * f.z + 2 * v * u * c.z + u * u * q.z;
      const tx = 2 * v * (c.x - f.x) + 2 * u * (q.x - c.x), tz = 2 * v * (c.z - f.z) + 2 * u * (q.z - c.z); // bezier tangent = heading
      pose(s, x, z, Math.atan2(tx, tz), 1 + 3.5 * k);
      if (k >= 1) { release(); return 'free'; }
    }
    s.anchor = true; s.sail = 0;
    return true;
  }
  function release() { st.mode = 'sea'; st.berth = null; st.spawnAt = 0; st.moveFrom = null; st.leased=false; }
  // [v152] BANKSY "When they join harbor spawn them at an empty berth unless they are full then spawn them at sea":
  // lowest displayed open berth for auto-arrivals only; never shuffle established/manual ships.
  // Simultaneous claims retain the existing fresh-claim/id tie-break below (not a server-side reservation).
  const SPAWN_GRACE = 6000, fresh = () => st.mode === 'docked' && st.spawnAt > 0 && performance.now() - st.spawnAt < SPAWN_GRACE;
  function spawnPick(skip = null, accept = () => true) {
    for (const b of spawnOrder) if (b !== skip && !takenBy(b.id) && st.berth !== b && accept(b)) return b; return null;
  }
  function moor(s,b,leased=st.leased&&st.berth===b) { Object.assign(st, { mode: 'docked', berth: b, t: 0, dur: 0, from: null, ctl: null, leased:!!leased,spawnAt:leased?0:performance.now(), moveFrom: null }); const p = parkedPose(s, b); pose(s, p.x, p.z, b.yaw, 0); s.anchor = true; s.sail = 0; }
  // [berth-move] BANKSY t2329u "if berth is open can move ship to different one": your moored ship re-moors at another OPEN berth.
  // Berths are claimed through the room's synced state (dk), so the move is a fresh moor: ds = 1 for SPAWN_GRACE, and the v152 clash rule
  // settles two pirates picking the same open berth at once (an already-moored pirate keeps it; two fresh claims = the lower id keeps it).
  // The loser goes back to the berth it left (or the next free one), never out to sea.
  const canMoveTo = (b) => !!b && st.mode === 'docked' && !!st.berth && b !== st.berth && byId.get(b.id) === b && isFree(b);
  function moveTo(s,b,leased=false) { if (!canMoveTo(b)) return false; const from = st.berth; moor(s,b,leased); st.moveFrom = from; return true; }
  // a peer's state: dk = berth id ('' = none)
  const peerBerth = (dk) => byId.has(dk) ? dk : (/^P[1-9][LR]$/.test(dk || '') && byId.has(dk.slice(0, 2)) ? dk.slice(0, 2) : dk); // [v117] old builds' P1L / P1R = pier 1's one berth
  function onPeer(id, dk, ds = 0) {
    if (String(id) === meId() || typeof dk !== 'string') return null;
    dk = peerBerth(dk);
    if (dk && byId.has(dk)) peers.set(id, { berth: dk, t: performance.now(), fresh: !!ds }); else peers.delete(id);
    // Resolve only an actual duplicate lease, not a reordered berth list. Established
    // beats fresh; equal-status claims (including both aged during packet loss)
    // must still converge using the same stable room-ID tie-break on both peers.
    if(st.leased&&st.berth&&dk===st.berth.id)return null;
    const localFresh = fresh();
    if (st.mode === 'docked' && st.berth && dk === st.berth.id && (localFresh !== !!ds ? localFresh : String(id) < meId())) {
      if (st.moveFrom) { const back = st.moveFrom, lost = st.berth; st.moveFrom = null; return { moveLost: (!takenBy(back.id) ? back : nearest(back.x,back.z,400,true) || spawnPick(lost) || berths.find(isFree)) || null, lost }; }   // [berth-move]
      const alt = st.berth.remote ? nearest(st.berth.x,st.berth.z,400,true,true) : spawnPick(st.berth); return { spawnMoved: alt }; }
    // A ship still gliding in yields to a ship already reporting the berth.
    if (st.berth && dk === st.berth.id && st.mode === 'in') { // they win: move over
      if(st.berth.remote){
        // No sideways auto-moor through the neighbouring finger.
        const lost=st.berth; release();
        return {eastBusy:lost};
      }
      const alt = nearest(st.berth.x, st.berth.z, 400, true);
      if (alt) { const old = st.berth; release(); return { moved: alt, from: old }; }
      return { moved: null };
    }
    return null;
  }
  const dropPeer = (id) => peers.delete(id);
  const peerMoored = (id, now) => { const p = peers.get(id); return !!p && now - p.t < 6000; };
  return { st, berths, query, begin, setSail, tick, release, onPeer, spawnPick, moor, moveTo, canMoveTo, fresh, dropPeer, peerMoored, clearPeers: () => peers.clear(), takenBy, isFree, nearest, get berth() { return st.berth; }, get mode() { return st.mode; } };
}
