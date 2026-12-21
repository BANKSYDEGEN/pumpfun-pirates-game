// Tavern state travels in the existing Harbor snapshots (also ?harborbc).
// Every pirate sees the poses. Game actions are addressed to one tablemate,
// repeated until acknowledged, and carry no economy or combat authority.
const POSES = ['off', 'idle', 'sit', 'drink', 'dance', 'play'];
const GAMES = ['dice', 'echo', 'pool', 'darts'];
const ACTIONS = ['invite', 'ok', 'turn', 'bye', 'refuse'];
const validId = id => typeof id === 'string' && /^[a-z0-9]{6,20}$/.test(id);
const isSeat = seat => Number.isInteger(seat) && seat >= 0 && seat < 512;
const validMove = (g, match, n, act, steps) =>
  GAMES.includes(g) && ACTIONS.includes(act) &&
  typeof match === 'string' && /^[0-9]{1,16}$/.test(match) &&
  Number.isInteger(n) && n >= 0 && n <= 65535 &&
  Array.isArray(steps) && steps.length <= 64 &&
  steps.every(x => Number.isInteger(x) && (g === 'dice' || g === 'echo'
    ? x >= 0 && x <= 6 : Math.abs(x) <= 32767));
const TIMEOUT = 7500;

export function createSocial({ myId, nearby, onLoseSeat, onGame, validSeat,
  now = () => performance.now() }) {
  const me = typeof myId === 'function' ? myId : () => myId;
  const room = new Map(), receipts = new Map(), inbox = new Map();
  let kind = 'off', seat = -1, clearUntil = 0, queue = [], lastTick = -Infinity;
  // Increasing across reconnects in this tab. Ordering is per sender.
  let serial = Date.now() * 1000 + Math.floor(Math.random() * 100);

  function drop(id) {
    if (!room.delete(id)) return;
    receipts.delete(id);
    queue = queue.filter(q => q.data[0] !== id);
  }
  function tick() {
    const t = now();
    if (t - lastTick < 150) return;
    lastTick = t;
    for (const [id,p] of room) if (t-p.at >= TIMEOUT) drop(id);
    for (const [id,r] of receipts) if (t >= r.until) receipts.delete(id);
    for (const [id,r] of inbox) if (t-r.at > 30000) inbox.delete(id);
    while (queue.length && queue[0].until <= t) queue.shift();
  }
  function get(id) {
    const p = room.get(id);
    return p && now()-p.at < TIMEOUT ? p : null;
  }
  function peers() { tick(); return Array.from(room.values()); }
  function taken(index) {
    if (!isSeat(index)) return false;
    for (const p of room.values()) if (p.seat === index && get(p.id)) return true;
    return false;
  }
  function pose(next = 'off', index = -1) {
    if (!POSES.includes(next)) return false;
    if (next === 'off') index = -1;
    if (next === kind && index === seat) return true;
    if (index !== -1 && (!isSeat(index) || taken(index))) return false;
    if (next === 'off') {
      clearUntil = now() + TIMEOUT;
      queue.length = 0;
      receipts.clear();
    }
    kind = next;
    seat = index;
    return true;
  }
  function reset() {
    pose('off');
    room.clear();
    inbox.clear();
    lastTick = -Infinity;
  }

  function send(id, packet) {
    tick();
    if (kind === 'off' || !validId(me()) || !get(id)) return false;
    const {g, match, n, act, steps = []} = packet || {};
    if (!validMove(g, match, n, act, steps)) return false;
    const game = GAMES.indexOf(g), action = ACTIONS.indexOf(act);
    if (queue.some(({data:d}) => d[0] === id && d[2] === game &&
      d[3] === match && d[4] === n && d[5] === action)) return true;
    if (queue.length >= 8) return false;
    queue.push({data:[id, ++serial, game, match, n, action, steps.slice()], until:now()+15000});
    return true;
  }
  function netState() {
    tick();
    if (kind === 'off') return now() < clearUntil ? {tv:null} : {};
    const tv = [POSES.indexOf(kind), seat];
    if (queue.length || receipts.size) {
      const q = queue[0];
      tv.push(q?.data || null, Array.from(receipts, ([id,r]) => [id,r.sn]));
      // A bounded retransmission pulse for rooms suppressing idle snapshots.
      if (q) tv.push(Math.floor((q.until-now()) / 1200));
    }
    return {tv};
  }

  function receive(id, data, acks, t) {
    const to = me();
    if (!validId(to) || kind === 'off') return;
    const head = queue[0]?.data;
    if (head?.[0] === id && Array.isArray(acks) && acks.length <= 4 &&
      acks.some(a => Array.isArray(a) && a[0] === to && a[1] === head[1])) queue.shift();
    if (!Array.isArray(data) || data.length !== 7 || data[0] !== to) return;
    const [,sn,game,match,n,action,steps] = data;
    if (!Number.isSafeInteger(sn) || sn < 1 || !Number.isInteger(game) || !Number.isInteger(action)) return;
    const g = GAMES[game], act = ACTIONS[action];
    if (!validMove(g, match, n, act, steps)) return;
    let r = inbox.get(id);
    if (!r) {
      if (inbox.size >= 128) return;
      r = {sn:0, at:t, credit:8};
      inbox.set(id,r);
    }
    if (sn < r.sn) return;
    // Limit fresh messages to 5/s per guest. Duplicate frames only renew the ACK.
    const fresh = sn > r.sn;
    if (fresh) {
      const credit = Math.min(8, r.credit + (t-r.at)/200);
      if (credit < 1) return;
      r.credit = credit - 1;
      r.sn = sn;
      r.at = t;
    }
    if (receipts.size === 4 && !receipts.has(id)) receipts.delete(receipts.keys().next().value);
    receipts.set(id,{sn, until:t+4500});
    if (fresh) onGame?.(id, {g,match,n,act,steps:steps.slice()});
  }

  function onPeer(m) {
    const id = m?.i;
    if (!validId(id) || id === me()) return;
    const {ft, tv} = m;
    if (!Array.isArray(tv) || tv.length < 2 || tv.length > 5 ||
      !Number.isInteger(tv[0]) || tv[0] <= 0 || tv[0] >= POSES.length ||
      !Array.isArray(ft) || ft.length !== 4 || !ft.every(Number.isFinite) ||
      m.a === 0 || m.cn || m.fy || (nearby && !nearby(ft[0],ft[1],id))) return drop(id);
    const [x,z] = ft, at = now();
    if (!room.has(id) && room.size >= 64) return;
    let remote = POSES[tv[0]], index = tv[1];
    if (index !== -1 && (!isSeat(index) || (validSeat && !validSeat(index,x,z,id)))) {
      index = -1;
      remote = 'idle';
    }
    // Only simultaneous claims can collide. Every observer resolves them alike.
    if (index >= 0) {
      let winner = seat === index && me() < id ? me() : id;
      for (const p of room.values()) {
        if (p.seat === index && p.id < winner && at-p.at < TIMEOUT) winner = p.id;
      }
      if (winner !== id) { index = -1; remote = 'idle'; }
      else {
        for (const p of room.values()) {
          if (p.id !== id && p.seat === index) { p.seat = -1; p.kind = 'idle'; }
        }
        if (seat === index) { pose('idle'); onLoseSeat?.(index); }
      }
    }
    const name = typeof m.n === 'string' ? m.n.slice(0,22).replace(/[\x00-\x1f<>&"'\x60\\]/g,'').trim() : '';
    room.set(id,{id,name:name || 'Pirate',kind:remote,seat:index,x,z,at});
    receive(id, tv[2], tv[3], at);
  }

  return {myId:me, onPeer, tick, netState, send, pose, peers, get, taken, reset};
}
