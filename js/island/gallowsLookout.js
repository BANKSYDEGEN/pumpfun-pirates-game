// Blackwake's old signal post on the dry southeast shoulder of Gallows Hill.
// Independent of mission POIs: the searchable lantern, cache and cipher stay at the gallows.
export const GALLOWS_LOOKOUT = Object.freeze({ x: 119.2, stairIn: -316.5, stairOut: -312.3, end: -307.1, half: 2.5, stairHalf: 1.35 });
export function addGallowsLookout({ H, addBox, addDeck, W, box, cyl, M, k, low }) {
  const { x, stairIn, stairOut, end, half, stairHalf } = GALLOWS_LOOKOUT;
  const base = H(x, stairIn), top = base + 1.68;
  const steps = 8, len = (stairOut - stairIn) / steps;
  const stone = 0x8a847a, trim = 0xb4a597, shadow = 0x6b655d, moss = 0x646a51;
  const timber = 0x735843, bronze = 0x785237, amber = 0xdaaf73;
  const block = (px, y, z, w, h, d, color = stone, mat = 11, yaw = 0) => W(k, box(w, h, d), color, mat, M(px, y, z, yaw), false);
  const round = (y, z, rt, rb, h, color, mat) => W(k, cyl(rt, rb, h, 8), color, mat, M(x, y, z), false);

  const prof = Array.from({ length: steps }, (_, i) => base + (top - base) * (i + 1) / steps);
  addDeck({ id: 'gallows_signal_stairs', x, z: (stairIn + stairOut) / 2, hw: stairHalf, hl: (stairOut - stairIn) / 2, y: base, ya: base, yb: top, prof });
  addDeck({ id: 'gallows_signal_platform', x, z: (stairOut + end) / 2, hw: half, hl: (end - stairOut) / 2, y: top });

  for (let i = 0; i < steps; i++) {
    const z = stairIn + (i + 0.5) * len, bottom = base - 0.35, h = prof[i] - bottom;
    block(x, bottom + h / 2, z, 2 * stairHalf, h, len + 0.012, i % 3 ? stone : trim);
  }
  // The walls are backing/rail, not an invisible collision volume over the walkable floor.
  const mid = (stairOut + end) / 2, depth = end - stairOut;
  block(x, base + 0.58, mid, 2 * half, top - (base - 0.52) - 0.2, depth, shadow);
  block(x, top - 0.14, mid, 2 * half, 0.28, depth, trim);
  for (const s of [-1, 1]) {
    const sx = x + s * (half - 0.16), tx = x + s * (stairHalf + 0.12);
    block(sx, top + 0.38, mid, 0.32, 0.76, depth, stone);
    addBox(sx, mid, 0.34, depth, 0);
    block(sx, top + 0.82, end - 0.65, 0.48, 0.18, 1.3, trim);
    for (const [z, y] of [[stairIn + 0.35, prof[0]], [stairOut - 0.25, top]]) {
      block(tx, y - 0.12, z, 0.34, 1.9, 0.42, s === 1 ? stone : moss);
    }
    addBox(tx, (stairIn + stairOut) / 2, 0.32, stairOut - stairIn, 0);
    // Flanking stones protect the narrow ascent; the broad landing is open in its center.
    block(tx, base + 0.46, stairIn + 1.55, 0.32, 1.4, 2.65, stone);
    block(tx, base + 0.79, stairOut - 0.65, 0.32, 1.92, 1.3, stone);
    const shoulder = x + s * (half + stairHalf) / 2;
    block(shoulder, top - 0.02, stairOut + 0.16, half - stairHalf, 1.63, 0.34, stone);
    addBox(shoulder, stairOut + 0.16, half - stairHalf, 0.34, 0);
  }
  block(x, top + 0.38, end - 0.16, 2 * half, 0.76, 0.32, stone);
  addBox(x, end - 0.16, 2 * half, 0.36, 0);
  const lampZ = end - 0.63;
  // Closed, unlit shutter lantern perched on the ruined south parapet: no flame or extra light.
  block(x, top + 0.92, lampZ, 0.98, 0.45, 0.96, shadow);
  round(top + 1.22, lampZ, 0.34, 0.40, 0.16, bronze, 2);
  block(x, top + 1.56, lampZ, 0.52, 0.52, 0.52, timber, 2);
  block(x, top + 1.62, lampZ - 0.269, 0.29, 0.16, 0.025, amber, 12);
  round(top + 1.93, lampZ, 0.06, 0.44, 0.31, bronze, 2);
  addBox(x, lampZ, 0.98, 0.96, 0);

  if (!low) {
    for (const s of [-1, 1]) for (let j = 0; j < 4; j++) {
      const z = stairOut + 0.8 + 1.06 * j, sx = x + s * (half - 0.18);
      block(sx, top + 0.51 + (j % 2) * 0.11, z, 0.35, 0.16, 0.8, j % 3 ? moss : trim);
    }
    // Recessed iron shutter slats, visible on the approach.
    for (let i = 0; i < 3; i++) block(x - 0.12 + i * 0.12, top + 1.62, lampZ - 0.286, 0.035, 0.25, 0.025, bronze, 2);
  }
}
