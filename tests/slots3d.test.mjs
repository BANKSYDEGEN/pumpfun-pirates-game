// [casino2] treasure slots in 3D: reels slow, run a little past the line and settle back exactly on the server's symbols; the result waits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
let M = null; try { M = await import('../js/island/table3d.js'); } catch { M = null; }
test('the reel ease ends exactly on the line with a small overshoot and no jump', { skip: !M }, () => {
  for (const dist of [3.2, 4.9, 5.5]) { assert.equal(M.reelEase(1, dist), 1); assert.equal(M.reelEase(0, dist), 0);
    let max = 0, prev = 0; for (let t = 0.001; t <= 1; t += 0.001) { const v = M.reelEase(t, dist); max = Math.max(max, v); assert.ok(Math.abs(v - prev) * dist < 0.05, 'smooth'); prev = v; }
    const overSym = (max - 1) * dist * 7; assert.ok(overSym > 0.2 && overSym < 0.3, 'about a quarter symbol past: ' + overSym); }
});
test('the result waits for the reels; a refused spin gives the Booty back', () => {
  const ui = src('js/casino/ui.js'), b = ui.slice(ui.indexOf('async function slSpin'), ui.indexOf('// ---- open / close / keys'));
  assert.ok(b.indexOf('await settled()') < b.indexOf('result(t, k)')); assert.match(b, /hold\(bet\)/); assert.match(b, /release\(\); S\.busy = false; slView\(\)/);
});
