// Distances from the mast heel and centreline in the unscaled ship frame.
// The yard is slightly forward of the mast. The cloth head is sewn through
// its centre so the attachment stays fixed at every reef setting.
export const YARD_Z = 0.29;
export const WIND_ALLOWANCE = 0.65; // drive + signed turn + two ripple harmonics

export function squarePlan({ height, beam, factor, trim = {}, art = true, boss = false,
  aft = false, deckRise = 0, forward = Infinity, fourth = false }) {
  const width = beam * factor * (boss ? 1.08 : 1) * (trim.w || 1);
  const course = height * (fourth ? 0.72 : 0.74);
  const top = height * (fourth ? 0.96 : 0.98);
  const length = height * (trim.h || 1);
  // Leave the masthead platform, its rim and the yard below the topsail clear.
  const gap = Math.min(height * 0.08, art && !fourth ? 0.74 : 0.32);
  const drop = Math.min(length * (fourth ? 0.36 : aft ? 0.28 : art ? 0.365 : 0.4),
    course - Math.min(course * 0.84, deckRise + 2.32));
  const rows = [];
  function row(y, w, h) {
    const billow = Math.min(h * 0.46, w * 0.26, forward - YARD_Z - WIND_ALLOWANCE);
    rows.push({ y, width: w, height: h, billow: Math.max(0, billow) });
  }
  row(course, width * (fourth ? 1.3 : 1.5), drop);
  row(top, width * (fourth ? 0.95 : 1.08), Math.min(length * 0.24, top - course - gap));
  if (trim.top && !aft && !fourth) {
    const ext = height * trim.top;
    const gallant = height + ext * (trim.royal ? 0.52 : 0.90);
    row(gallant, width * 0.96, gallant - top - 0.32);
    if (trim.royal) {
      const royal = height + ext * 0.95;
      row(royal, width * 0.68, royal - gallant - 0.22);
    }
  }
  return rows;
}

// A broad belly, curved foot and slightly tapered leeches. The entire top
// edge stays on its yard, even when the cloth is fully set.
export function sailPoint(x, drop, width, height, billow) {
  const span = Math.max(0, 1 - x*x);
  return [x * width * 0.5 * (1 - 0.08 * drop),
    -drop * height * (1 - 0.06 * span),
    billow * span * Math.sin(drop * Math.PI * 0.91)];
}
