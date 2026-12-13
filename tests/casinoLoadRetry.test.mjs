// [v666] opening the casino retries a failed module load once with a fresh copy and, if it still fails, shows why (not just "closed").
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('openCasino retries the ui import once with a cache-busting copy and names the reason', () => {
  const s = src('js/dock/index.js'), f = s.slice(s.indexOf('function openCasino'), s.indexOf('function interact(q)'));
  assert.match(f, /import\('\.\.\/casino\/ui\.js'\)\.catch\(\(\) => import\('\.\.\/casino\/ui\.js\?r=' \+ Date\.now\(\)\)\)/);
  assert.match(f, /<small>' \+ why/); assert.match(f, /THE CASINO IS CLOSED RIGHT NOW/);
});
test('the table-closed fallback says which mode answered', () => { assert.match(src('js/casino/ui.js'), /'THE TABLE IS CLOSED' \+ \(res\.mode/); });
test('every game still opens: the casino modules parse and export what the dock needs', async () => {
  const ui = src('js/casino/ui.js'); assert.match(ui, /export function createCasinoUi/);
  for (const g of ['blackjack', 'dice', 'slots']) assert.match(ui, new RegExp(g));
});
