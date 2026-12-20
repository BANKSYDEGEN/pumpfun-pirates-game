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

// A continuous run of arched lights around the stern. Each surface maps its
// own 2D carving onto the transom or the curved, inward leaning castle walls.
export function hullCarvings(K, { zAt, tAt, wallX, top, tw, Q, tB, lite }) {
  const batches = new Map();
  // Each column runs from bottom to top. Outward winding flips on the starboard wall.
  function strip(mat, face, columns) {
    if (!batches.has(mat)) batches.set(mat, { pos: [], uv: [], idx: [] });
    const { pos, uv, idx } = batches.get(mat);
    const stride = (columns[0].length - 1) / 2;
    for (let i = 0; i < columns.length; i++) {
      const col = columns[i], u = col[0];
      for (let j = 0; j < stride; j++) {
        const y = col[2*j+1], offset = col[2*j+2], a = pos.length / 3;
        if (face) {
          const t = tAt(u);
          pos.push(face * (wallX(t, y) + offset), y, u);
        } else pos.push(u, y, zAt(0) - offset);
        uv.push(u * 0.5, y);
        if (i && j) {
          const b = a - stride;
          if (face < 0) idx.push(b-1, a-1, b, b, a-1, a);
          else idx.push(b-1, b, a-1, b, a, a-1);
        }
      }
    }
  }
  function light(face, x, y, w, h) {
    const cols = lite ? [-1, 0, 1] : [-1, -0.78, -0.42, 0, 0.42, 0.78, 1];
    const bottom = y - h / 2, rise = Math.min(0.19, w * 0.38);
    const arch = u => y + h / 2 - rise * (1 - Math.sqrt(1 - u*u));
    strip(K.dark, face, cols.map(u => [x + u * (w/2 + 0.075), bottom - 0.07, 0.061, arch(u) + 0.08, 0.061]));
    strip(K.winArt, face, cols.map(u => [x + u * w/2, bottom, 0.075, arch(u), 0.075]));
    strip(K.dark, face, [-1,1].map(s => [x + s * 0.024, bottom, 0.095, arch(0), 0.095]));
    if (lite) return;
    const cross = y + h * 0.13;
    strip(K.dark, face, [-1,1].map(s => [x + s*w/2, cross - 0.022, 0.092, cross + 0.022, 0.092]));
    strip(K.gold, face, cols.map(u => [x + u * (w/2 + 0.083),
      arch(u) + 0.01, 0.086, arch(u) + 0.046, 0.124, arch(u) + 0.09, 0.072]));
    strip(K.gold, face, [-1,1].map(s => [x + s * (w/2 + 0.088),
      bottom - 0.081, 0.068, bottom - 0.036, 0.132, bottom, 0.089]));
  }
  for (const [y, h, n, width] of [[Q - 0.85, 0.7, 5, 0.52], [Q - 1.95, 0.5, 4, 0.46]]) {
    const spacing = tw(y) * 1.6 / n;
    for (let i = 0; i < n; i++) light(0, (i - (n - 1)/2) * spacing, y, Math.min(spacing * 0.62, width), h);
  }
  // Stay forward of the upgrade galleries and aft of the companion ladders.
  const start = zAt(0.155), span = zAt(tB - 0.026) - start;
  const n = Math.min(5, Math.max(3, Math.round(span / 1.02)));
  for (const face of [-1, 1]) {
    for (let i = 0; i < n; i++) light(face, start + span * (i + 0.5) / n, Q - 0.85, Math.min(0.54, span/n * 0.55), 0.7);
    // Swept, bevelled feather inlays on the two cheeks above the bow wales.
    for (const [a, b, height, sweep, width] of [[0.85, 0.984, 0.74, 0.22, 0.135], [0.875, 0.977, 0.53, 0.16, 0.067]]) {
      const count = lite ? 7 : 14;
      const points = Array.from({length: count+1}, (_, i) => {
        const f = i/count, t = a + (b-a)*f, y = top(t) + height - sweep * Math.sin(1.6 * Math.PI * f);
        const w = width * (0.06 + Math.sin(Math.PI * f) ** 0.7);
        return [zAt(t), y - w, 0.026, y, 0.028 + w * 0.64, y + w, 0.026];
      });
      strip(K.gold, face, points);
    }
  }
  return batches;
}
