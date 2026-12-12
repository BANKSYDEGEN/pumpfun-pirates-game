// [Emerly v655] BANKSY t2922u "Remove the random chips on table": the table kit's roulette mesh carries decorative chip stacks baked in
// (tools/casino_blender/build_casino.py chip_stack: radius 0.045, 0.016 per chip; 5 stacks on the layout + 6 croupier stacks, desktop LOD0 only).
// Only real bets should show, so those triangles are dropped from the roulette geometry once, before it is instanced. Returns how many stacks went.
import * as THREE from 'three';

// table-local centres (x along the table, z across) of the decorative stacks, from the GLB
export const DECOR_STACKS = [[-1.2, 0.3], [-0.8, -0.12], [-0.35, 0.05], [-0.05, 0.42], [-0.6, 0.45], [-0.9, -0.5], [-0.78, -0.5], [-0.66, -0.5], [-0.54, -0.5], [-0.42, -0.5], [-0.3, -0.5]];
export const DECOR_CHIP = { radius: 0.045, thickness: 0.016 };   // measured: stacks are 0.090-0.092 wide, 0.0318 / 0.0479 / 0.0639 / 0.0959 tall for 2 / 3 / 4 / 6 chips

export function stripDecorChips(geo, loc) {
  try {
    const pos = geo.attributes.position, idx = geo.index; if (!pos) return 0;
    const n = idx ? idx.count : pos.count, at = (i) => (idx ? idx.getX(i) : i), v = new THREE.Vector3();
    const P = []; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(loc); P.push(v.clone()); }
    const keep = [], hit = new Set();
    for (let t = 0; t < n; t += 3) {
      const a = P[at(t)], b = P[at(t + 1)], c = P[at(t + 2)], cx = (a.x + b.x + c.x) / 3, cy = (a.y + b.y + c.y) / 3, cz = (a.z + b.z + c.z) / 3;
      let decor = -1;
      if (cy > 0.8765 && Math.min(a.y, b.y, c.y) > 0.8762) for (let k = 0; k < DECOR_STACKS.length; k++) { const [sx, sz] = DECOR_STACKS[k]; if (Math.hypot(cx - sx, cz - sz) < 0.056 && [a, b, c].every(p => Math.hypot(p.x - sx, p.z - sz) < 0.06)) { decor = k; break; } }
      if (decor >= 0) { hit.add(decor); continue; }
      keep.push(at(t), at(t + 1), at(t + 2));
    }
    if (!hit.size) return 0;
    geo.setIndex(keep); geo.computeBoundingSphere();
    return hit.size;
  } catch (e) { console.warn('[casino] decor chips', e); return 0; }
}
