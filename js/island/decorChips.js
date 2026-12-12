// [Emerly v655] BANKSY t2922u "Remove the random chips on table": the table kit's roulette mesh carries decorative chip stacks baked in
// (tools/casino_blender/build_casino.py chip_stack: radius 0.045, 0.016 per chip; 5 stacks on the layout + 6 croupier stacks, desktop LOD0 only).
// Only real bets should show, so those triangles are dropped from the roulette geometry once, before it is instanced. Returns how many stacks went.
import * as THREE from 'three';

// table-local centres (x along the table, z across) of the decorative stacks, from the GLB
export const DECOR_STACKS = [[-1.2, 0.3], [-0.8, -0.12], [-0.35, 0.05], [-0.05, 0.42], [-0.6, 0.45], [-0.9, -0.5], [-0.78, -0.5], [-0.66, -0.5], [-0.54, -0.5], [-0.42, -0.5], [-0.3, -0.5]];
// [v659] BANKSY pt2938u: the kit's roulette LOD0 also carries a gilded crown baked on the 10
// (build_casino.py: crown(bd, -0.92, -0.02, ...), desktop LOD0 only). It goes with the decorative chips.
export const DECOR_CROWN = [-0.919, 0.02];   // table-local centre measured from the GLB (0.071 wide, 0.048 tall)
export const DECOR_CHIP = { radius: 0.045, thickness: 0.016 };   // measured: stacks are 0.090-0.092 wide, 0.0318 / 0.0479 / 0.0639 / 0.0959 tall for 2 / 3 / 4 / 6 chips

export function stripDecorChips(geo, loc) {
  try {
    const pos = geo.attributes.position, idx = geo.index; if (!pos) return 0;
    const n = idx ? idx.count : pos.count, at = (i) => (idx ? idx.getX(i) : i), v = new THREE.Vector3();
    const P = []; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(loc); P.push(v.clone()); }
    const keep = [], hit = new Set(); let crownHit = false;
    for (let t = 0; t < n; t += 3) {
      const a = P[at(t)], b = P[at(t + 1)], c = P[at(t + 2)], cx = (a.x + b.x + c.x) / 3, cy = (a.y + b.y + c.y) / 3, cz = (a.z + b.z + c.z) / 3;
      let decor = -1;
      if (cy > 0.8765 && Math.min(a.y, b.y, c.y) > 0.8762) { for (let k = 0; k < DECOR_STACKS.length; k++) { const [sx, sz] = DECOR_STACKS[k]; if (Math.hypot(cx - sx, cz - sz) < 0.056 && [a, b, c].every(p => Math.hypot(p.x - sx, p.z - sz) < 0.06)) { decor = k; break; } }
        if (decor < 0 && Math.hypot(cx - DECOR_CROWN[0], cz - DECOR_CROWN[1]) < 0.045 && [a, b, c].every(p => Math.hypot(p.x - DECOR_CROWN[0], p.z - DECOR_CROWN[1]) < 0.05)) { crownHit = true; continue; } }   // [v659] the gilded crown on the 10
      if (decor >= 0) { hit.add(decor); continue; }
      keep.push(at(t), at(t + 1), at(t + 2));
    }
    if (!hit.size && !crownHit) return 0;
    geo.setIndex(keep); geo.computeBoundingSphere();
    return hit.size + (crownHit ? 1 : 0);
  } catch (e) { console.warn('[casino] decor chips', e); return 0; }
}

// [Emerly casino3d] the same for the blackjack + dice tables: the decorative cards, chips and dice baked into the mesh go, the real
// cards / dice (js/island/table3d.js) take their place. Regions are table-local circles (x, z, radius) between two heights.
const BJ_A = [0, 1, 2, 3, 4].map(k => Math.PI + Math.PI * (k + 0.5) / 5);
export const DECOR_REGIONS = {
  blackjack: [...BJ_A.map(a => ({ x: Math.cos(a), z: -Math.sin(a), r: 0.06, y0: 0.8875, y1: 0.96 })),
    ...BJ_A.map(a => ({ x: Math.cos(a) + 0.03 * Math.cos(a), z: -Math.sin(a) - 0.22, r: 0.1, y0: 0.8865, y1: 0.91 })),
    ...BJ_A.map(a => ({ x: Math.cos(a) + 0.07, z: -Math.sin(a) - 0.24, r: 0.1, y0: 0.8865, y1: 0.91 })),
    { x: -0.06, z: 0.52, r: 0.1, y0: 0.8865, y1: 0.91 }, { x: 0.06, z: 0.52, r: 0.1, y0: 0.8865, y1: 0.91 }],
  dice: [{ x: -0.35, z: -0.1, r: 0.125, y0: 0.6, y1: 0.83 }, { x: 0.05, z: 0.15, r: 0.125, y0: 0.6, y1: 0.83 },
    { x: -0.9, z: 0.62, r: 0.06, y0: 1.0795, y1: 1.16 }, { x: 0.8, z: 0.66, r: 0.06, y0: 1.0795, y1: 1.16 }, { x: 0.3, z: 0.66, r: 0.06, y0: 1.0795, y1: 1.16 }],
};
export function stripDecorRegions(geo, loc, regions) {
  try {
    if (!regions?.length) return 0; const pos = geo.attributes.position, idx = geo.index; if (!pos) return 0;
    const n = idx ? idx.count : pos.count, at = (i) => (idx ? idx.getX(i) : i), v = new THREE.Vector3();
    const P = []; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(loc); P.push(v.clone()); }
    const keep = []; let cut = 0;
    for (let t = 0; t < n; t += 3) {
      const tri = [P[at(t)], P[at(t + 1)], P[at(t + 2)]];
      const hit = regions.some(R => tri.every(p => p.y > R.y0 && p.y < R.y1 && Math.hypot(p.x - R.x, p.z - R.z) < R.r));
      if (hit) { cut++; continue; } keep.push(at(t), at(t + 1), at(t + 2));
    }
    if (!cut) return 0; geo.setIndex(keep); geo.computeBoundingSphere(); return cut;
  } catch (e) { console.warn('[casino] decor', e); return 0; }
}
