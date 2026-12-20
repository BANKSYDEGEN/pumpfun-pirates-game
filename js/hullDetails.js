// Breadth at a given distance below the rim, shared by the hull and fitted trim.
export function shellX(shape, t, d) {
  const depth = shape.top(t) - shape.keel(t);
  const u = Math.min(1, Math.pow(Math.max(0, d) / Math.max(0.01, depth), 1 / 1.1));
  return shape.halfW(t) * Math.pow(1 - u * u, 0.21) * (1 - 0.08 * (1 - u) ** 3);
}

// Local coordinates throughout. No new materials, scene nodes or animation work.

// Follow the painted plank rows by distance along the curved shell. Raise the
// lower lips of selected strakes and taper them away as they meet the stem.
export function plankSection(ring, arc) {
  const half = arc.length - 1, side = [], v = [];
  const end = arc[half], lip = Math.min(0.036, ring[0][0] * 0.026);
  let j = 1;
  function sample(f, offset = 0) {
    while (j < half && arc[j] < f * end) j++;
    const a = ring[j - 1], b = ring[j], t = (f * end - arc[j - 1]) / (arc[j] - arc[j - 1]);
    side.push([a[0] + t * (b[0] - a[0]) + offset, a[1] + t * (b[1] - a[1]), a[2]]);
    v.push(1 - f); // CanvasTexture starts at the top, UVs at the bottom
  }
  sample(0);
  for (const row of [1, 3, 5, 6, 7, 9, 11]) {
    sample(row / 20 - 0.009, lip);
    sample(row / 20);
  }
  for (const f of [0.62, 0.69, 0.76, 0.84, 0.92, 1]) sample(f);
  side[side.length - 1][0] = 0;
  for (let k = side.length - 2; k >= 0; k--) {
    const [x, y, z] = side[k];
    side.push([-x, y, z]);
    v.push(v[k]);
  }
  return { ring: side, v };
}

// Relief only. The cabin module owns every window opening and interior frame.
export function hullCarvings(K, { zAt, wallX, top, lite }) {
  const batches = new Map();
  function strip(mat, face, columns) {
    if (!batches.has(mat)) batches.set(mat, { pos: [], uv: [], idx: [] });
    const { pos, uv, idx } = batches.get(mat);
    const stride = (columns[0].length - 1) / 2;
    for (let i = 0; i < columns.length; i++) {
      const col = columns[i], t = col[0];
      for (let j = 0; j < stride; j++) {
        const y = col[2*j+1], offset = col[2*j+2], a = pos.length / 3;
        pos.push(face * (wallX(t, y) + offset), y, zAt(t));
        uv.push(zAt(t) * 0.5, y);
        if (i && j) {
          const b = a - stride;
          if (face < 0) idx.push(b-1, a-1, b, b, a-1, a);
          else idx.push(b-1, b, a-1, b, a, a-1);
        }
      }
    }
  }
  for (const face of [-1, 1]) {
    // Swept, bevelled feather inlays on the two cheeks above the bow wales.
    for (const [a, b, height, sweep, width] of [[0.85, 0.984, 0.74, 0.22, 0.135], [0.875, 0.977, 0.53, 0.16, 0.067]]) {
      const count = lite ? 7 : 14;
      const points = Array.from({length: count+1}, (_, i) => {
        const f = i/count, t = a + (b-a)*f, y = top(t) + height - sweep * Math.sin(1.6 * Math.PI * f);
        const w = width * (0.06 + Math.sin(Math.PI * f) ** 0.7);
        return [t, y - w, 0.026, y, 0.028 + w * 0.64, y + w, 0.026];
      });
      strip(K.gold, face, points);
    }
  }
  return batches;
}
