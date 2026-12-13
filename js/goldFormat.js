// Display only: never put formatted text in saves, requests, prices or input values.
const goldNumbers = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const formatted = new Map();
const painted = new WeakMap();
export function formatGoldAmount(value) {
  const n = Number(value);
  const v = Number.isFinite(n) ? Math.trunc(n) : 0;
  if (formatted.has(v)) return formatted.get(v);
  const text = goldNumbers.format(v);
  if (formatted.size >= 256) formatted.clear();
  formatted.set(v, text); return text;
}

// [v668] Booty on a live roulette felt (placed, not yet confirmed by the server) is shown as already gone in the top-left HUD
export function heldGold(value) { const h = Math.max(0, Number(globalThis.__pfpGoldHold) || 0), n = Number(value) || 0; return Math.max(0, n - h); }
export function setGoldText(node, value) {
  if (!node) return false;
  const text = formatGoldAmount(value);
  if (painted.get(node) === text) return false;
  node.textContent = text; painted.set(node, text); return true;
}
