// [Emerly casino3d] the 3D blackjack / dice / slots tables: every station finds its table, the reels / dice stop on the server's
// result, the decor strip regions exist, the wing roulette tables join the live round, the casino call carries the feed tag safely.
// table3d.js imports three.js: run with the importmap loader (node --import <reg.mjs>); without it those tests skip.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
let M = null; try { M = await import('../js/island/table3d.js'); } catch { M = null; }
let THREE = null; try { THREE = await import('three'); } catch { THREE = null; }
const D = await import('../js/island/casinoData.js');

function hallPlacements() {   // the 'kit' extras of the hall GLB (JSON chunk)
  const b = readFileSync(new URL('../assets/island/casino_hall.glb', import.meta.url)); const len = b.readUInt32LE(12); const J = JSON.parse(b.subarray(20, 20 + len).toString('utf8'));
  for (const n of [...(J.nodes || []), ...(J.scenes || [])]) { const k = n.extras?.kit; if (k) return typeof k === 'string' ? JSON.parse(k) : k; }
  return null;
}

test('every blackjack / dice / slots station finds its own table (and slot machine)', { skip: !M }, () => {
  const pl = hallPlacements(); assert.ok(pl && pl.length > 10, 'kit placements in the hall GLB');
  const want = [...D.CASINO_TABLES, ...D.CASINO_WING_TABLES].filter(s => s.game !== 'roulette');
  const got = M.matchStations(pl); assert.equal(got.length, want.length);
  const keys = new Set(got.map(g => g.p.join(',') + '|' + g.slot)); assert.equal(keys.size, got.length, 'no two stations share a table / machine');
  for (const g of got) assert.equal(g.p[0], g.game);
});

test('the reels stop with the result in the middle of the window', { skip: !M }, () => {
  M.SLOT_SYMS.forEach((s, i) => { const o = M.reelOffset(i), mid = (o + 1.5 / 7) % 1, want = (1 - (i + 0.5) / 7 + 1) % 1; assert.ok(Math.abs(mid - want) < 1e-9, s); });
});

test('each die lands with the rolled face up', { skip: !M || !THREE }, () => {
  const N = { 3: [1, 0, 0], 4: [-1, 0, 0], 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1] };
  for (let v = 1; v <= 6; v++) { const n = new THREE.Vector3(...N[v]).applyQuaternion(M.dieBase(v)); assert.ok(n.y > 0.999, 'face ' + v); }
});

test('decor regions cover the blackjack + dice tables; the hall builds the 3D tables', () => {
  const s = src('js/island/decorChips.js'); assert.match(s, /blackjack:/); assert.match(s, /dice:/); assert.match(s, /export function stripDecorRegions/);
  const c = src('js/island/casino.js'); assert.match(c, /addTables3d\(K\)/); assert.match(c, /stripDecorRegions\(/);
});

test('E at a table remembers the station; the wing roulette tables are live', () => {
  assert.equal(D.casinoInteract({ id: 'casino_dice_2', game: 'dice' }), 'dice'); assert.equal(D.lastCasinoStation(), 'casino_dice_2');
  const wr = D.CASINO_WING_TABLES.filter(t => t.game === 'roulette'); assert.equal(wr.length, 2);
  for (const t of wr) { assert.ok(t.live); assert.equal(D.casinoInteract(t), D.LIVE_ROULETTE_ON ? 'liveroulette' : 'roulette'); assert.equal(D.lastCasinoStation(), t.id); }
});

test('the casino call carries the table + a safe name only', async () => {
  const E = await import('../js/casino/engine.js'); const sent = [];
  const pvp = () => ({ inv: { call: async (a, req) => { sent.push(req); return { ok: true, game: req.game, delta: 0, payout: 0, gold: 100, detail: { dice: [1, 2], sum: 3 } }; } } });
  const c = E.createCasinoClient({ pvp, getGold: () => 100, setGold: () => {}, qa: false });
  await c.play('dice', { bet: 10, choice: 'under7', table: 'casino_dice_2', name: 'Pirate Pete' });
  await c.play('dice', { bet: 10, choice: 'under7', table: 'casino_dice_2', name: 'sol king' });
  await c.play('dice', { bet: 10, choice: 'under7', table: 'not_a_table', name: 'Pete' });
  assert.equal(sent[0].table, 'casino_dice_2'); assert.equal(sent[0].name, 'Pirate Pete');
  assert.equal(sent[1].table, 'casino_dice_2'); assert.equal(sent[1].name, undefined);
  assert.equal(sent[2].table, undefined); assert.equal(sent[2].name, undefined);
});

test('the service worker caches the 3D tables; no crypto wording in the new files', () => {
  assert.match(src('sw.js'), /table3d\.js/);
  for (const f of ['js/island/table3d.js']) assert.doesNotMatch(src(f), /\$|\b(sol|usdc|crypto|token|wallet|phantom)\b/i, f);
});
