// One early press can request the next cut. Keep the weapon's cooldown and
// attack clock separate from this input buffer. Time is monotonic milliseconds.
export const SWORD_BUFFER_S = .12;
export function createSwordBuffer() {
  let next = null;
  const clear = () => { next = null; };
  return {
    get pending() { return next !== null; },
    clear,
    press(me, story, sword, now) {
      if (!(me.cool > 0 && me.cool <= SWORD_BUFFER_S)) return false;
      // Give a slow device one extra frame to consume the press. Never replay
      // an old click after a pause, tab switch or lengthy frame stall.
      next = { life: me.life, arena: me.arena, story, sword, until: now + 1000 * me.cool + 85 };
      return true;
    },
    take(me, story, sword, now) {
      if (!next) return false;
      if (me.down > 0 || me.life !== next.life || me.arena !== next.arena ||
          story !== next.story || sword !== next.sword || now > next.until) {
        clear();
        return false;
      }
      if (me.cool > 0) return false;
      clear();
      return true;
    },
  };
}

// The caller has already tested horizontal reach and arc. Check the span
// between combatants at contact, including a jump or a different floor. The
// allowance covers a normal 1.1 m jump on stairs, but not a second story.
export function clearSwordPath(world, from, x, z, targetY) {
  const dx = x - from.x, dz = z - from.z, d = Math.hypot(dx, dz);
  if (!Number.isFinite(d)) return false;
  const y = from.y ?? world.ground(from.x, from.z);
  const dy = (targetY ?? world.ground(x, z)) - y;
  if (!Number.isFinite(dy) || Math.abs(dy) > 1.4) return false;
  if (d < .01) return true;
  if (d > .2 && world.rayTrees?.([from.x, y + 1.05, from.z], [dx/d, dy/d, dz/d], .08, d - .08) != null) return false;
  // The two-argument collision probe ignores uphill walking restrictions.
  // Stay inside the current bridge / tunnel layer for these short queries.
  world.layer?.(y);
  try {
    const n = Math.max(2, Math.ceil(d / .35));
    for (let i = 1; i < n; ++i) {
      const u = i/n, px = from.x + dx*u, pz = from.z + dz*u;
      if (world.blocked?.(px, pz) || world.ground(px, pz) > y + 1.05 + dy*u) return false;
    }
    return true;
  } finally { world.layer?.(null); }
}

// Deny-only check within the existing victim-client trust model. The new
// presentation hint is never a damage position. Require it to agree with
// the existing simulated body when the target overlaps the waterfall
// route, so a surface hit can't be relayed through solid rock. Missing,
// forged or ambiguous layer data cannot open an otherwise denied hit.
export function fallsLayerAllowsHit(world,local,peer){
  if(typeof world?.peerFallsFloor!=='function')return true;
  if(!local||!peer)return false;
  const query=(x,z,y)=>Number.isFinite(world.peerFallsFloor(x,z,y));
  const localInside=query(local.x,local.z);
  const peerInside=query(peer.x,peer.z);
  if(!localInside&&!peerInside&&!peer.fallsHint)return true;
  if(localInside&&!Number.isFinite(local.y))return false;
  const localLow=localInside&&query(local.x,local.z,local.y);
  if(!peerInside)return !localLow&&!peer.fallsHint;
  // A canoe or zipline has its own separate height/presentation wire.
  if(peer.cn||peer.fy!=null){const y=peer.cn?.[0]??peer.fy;return !localLow&&!peer.fallsHint&&Number.isFinite(y)&&!query(peer.x,peer.z,y);}
  if(!peer.fallsHintKnown||!Number.isFinite(peer.body?.y))return false;
  const peerLow=query(peer.x,peer.z,peer.body.y);
  if(peerLow!==!!peer.fallsHint)return false;
  return localLow===peerLow;
}
