// The trunk volume for walking and musket cover uses the same scale as the
// foliage instances. The lower section represents solid wood, not the canopy.
const WALK_PAD = 0.45;
export const TREE_STYLE = {
  natural: { trees: [0.75, 0.55, 0.62, 4.4], palms: [0.85, 0.4, 0.34, 3.2] },
  fallback: { trees: [0.8, 1.6, 0.50, 4.4], palms: [0.85, 0.5, 0.29, 3.2] },
};
export function trunkSize(kind, seed, palette) {
  const [base, scale, r, high] = palette[kind];
  const s = base + seed * scale;
  return [r * s, high * s * (0.9 + seed * (kind === 'trees' ? 0.3 : 0.4))];
}

export function removeTreesIn(spots, colliders, predicate) {
  let removed = 0;
  for (const kind of ['trees', 'palms']) {
    if (!spots[kind]) continue;
    // Update the shared spot registry: a tree's mesh, walking and
    // cover data must disappear together before the first forest fill.
    spots[kind] = spots[kind].filter(spot => {
      if (!predicate(spot[0], spot[2])) return true;
      const collider = colliders.get(spot);
      if (collider) collider.off = true;
      removed++;
      return false;
    });
  }
  return removed;
}

export function cableTreeBand(A, B, half = 7.5) {
  const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz);
  if (L < 1e-6) return (x,z) => (x-A[0])**2 + (z-A[1])**2 < half**2;
  const ux = dx / L, uz = dz / L;
  return (x, z) => {
    const px = x - A[0], pz = z - A[1], along = px * ux + pz * uz;
    return along > -6 && along < L + 6 && Math.abs(px * uz - pz * ux) < half;
  };
}

export function trunkOverlaps(c, x, z, feet, ground, rad = WALK_PAD) {
  if (c.off || c.sup) return false;
  if ((x - c.x)**2 + (z - c.z)**2 >= (c.r + rad)**2) return false;
  if (feet === null) return true;
  const bottom = ground(c.x,c.z);
  return feet < bottom + c.trunk && feet + 1.8 > bottom - 0.3;
}

// Earliest interval overlap with a finite vertical trunk cylinder, including
// caps and shots starting inside. Direction need not be normalized; t is
// measured in whatever units the incoming ray uses (muzzle/ADS share one API).
export function rayTrunk(o, d, c, bottom, min, max) {
  const x = o[0] - c.x, z = o[2] - c.z;
  const a = d[0]**2 + d[2]**2, b = x * d[0] + z * d[2], cc = x*x + z*z - c.r*c.r;
  let lo = min, hi = max;
  if (a > 1e-14) {
    const disc = b*b - a*cc;
    if (disc < 0) return null;
    const n = Math.sqrt(disc);
    lo = Math.max(lo, (-b - n)/a); hi = Math.min(hi, (-b+n)/a);
  } else if (cc > 0) return null;
  if (Math.abs(d[1]) > 1e-10) {
    const ty0 = (bottom - 0.3 - o[1])/d[1], ty1 = (bottom + c.trunk - o[1])/d[1];
    lo = Math.max(lo, Math.min(ty0,ty1)); hi = Math.min(hi, Math.max(ty0,ty1));
  } else if (o[1] < bottom - 0.3 || o[1] > bottom + c.trunk) return null;
  return lo <= hi ? lo : null;
}

// Visit only crossed buckets; an unobstructed ADS ray doesn't scan the map.
// Buckets contain all cells a trunk radius touches, so stepping across a cell
// boundary or diagonal doesn't miss wood at an edge.
export function firstTrunkHit(o, d, min, max, cell, bucketAt, ground) {
  if (!(max >= min) || !Number.isFinite(max) || !d.every(Number.isFinite) || !o.every(Number.isFinite)) return null;
  const x = o[0] + d[0]*min, z = o[2] + d[2]*min;
  let i = Math.floor(x/cell), j = Math.floor(z/cell), enter = min, best = max, hit = null;
  const sx = Math.sign(d[0]), sz = Math.sign(d[2]);
  const dx = sx ? cell / Math.abs(d[0]) : Infinity, dz = sz ? cell / Math.abs(d[2]) : Infinity;
  let tx = sx ? min + ((i + (sx > 0 ? 1 : 0))*cell - x)/d[0] : Infinity;
  let tz = sz ? min + ((j + (sz > 0 ? 1 : 0))*cell - z)/d[2] : Infinity;
  while (enter <= best) {
    const bucket = bucketAt(i,j);
    if (bucket) for (const c of bucket) {
      if (!c.trunk || c.off || c.sup) continue;
      const t = rayTrunk(o,d,c,ground(c.x,c.z),min,best);
      if (t !== null) { best = t; hit = t; }
    }
    const t = Math.min(tx,tz);
    if (t > best || !Number.isFinite(t)) break;
    if (tx <= t) { tx += dx; i += sx; }
    if (tz <= t) { tz += dz; j += sz; }
    enter = t;
  }
  return hit;
}
