// [quest-pay] the REAL 1,000 Booty: the client against a mock of the LIVE edge contract (pvp v99 island.ts isl_quest -> pvp_isl_quest ->
// pvp_isl_move). Never calls prod. If the downloaded live source is on this box (/workspace/scratch-quests), the mock's rules are checked against it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createQuestPay, payMessage, QUEST_BOOTY, PENDING_KEY } from '../js/dock/questPay.js';
const LIVE = '/workspace/scratch-quests/supabase/functions/pvp/island.ts';

// the edge + SQL, as the live source does it: whoAmI -> 401 no identity; quest regex -> 400 bad quest; reqOf regex -> 400 bad request;
// flag off -> 409 closed; no save -> 409 'no save yet'; replay of the same req -> first reply + retry: true; pays 1000, gold = the new balance
function mockEdge({ identity = true, flag = true, save = true, owner = false, gold = 500 } = {}) {
  const ledger = new Map(), calls = []; let bal = gold, rev = 7;
  const edge = { saved: save, async call(action, body) { calls.push([action, body]);
    if (action !== 'isl_quest') return { ok: false, error: 'bad action' };
    if (!identity) return { ok: false, error: 'no identity' };
    const q = String(body.quest || ''); if (!/^[a-z0-9_]{2,40}$/.test(q)) return { ok: false, error: 'bad quest' };
    const req = typeof body.reqId === 'string' && /^[A-Za-z0-9_:-]{8,64}$/.test(body.reqId) ? body.reqId : ''; if (!req) return { ok: false, error: 'bad request' };
    if (!flag) return { ok: false, error: 'closed' };
    if (ledger.has(req)) { const r = ledger.get(req); return r.quest === q ? { ...r.reply, retry: true } : { ok: false, error: 'request id reused' }; }
    if (!edge.saved && !owner) return { ok: false, error: 'no save yet' };
    bal = Math.min(10000000, bal + 1000); rev++; const reply = { ok: true, gold: bal, delta: 1000, rev, owner, quest: q, paid: 1000 }; ledger.set(req, { quest: q, reply }); return reply; } };
  return { edge, calls, ledger, bal: () => bal };
}
const memLS = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };
function client(E, extra = {}) { const shown = []; const pvp = { inv: { call: (a, b) => E.edge.call(a, b) }, serverGold: (g, o) => { shown.push([g, o]); return g; } };
  const ls = memLS(); let flushes = 0;
  const qp = createQuestPay({ pvp: () => pvp, ls, flush: async () => { flushes++; E.edge.saved = true; }, sleep: async () => {}, ...extra });
  return { qp, shown, ls, flushes: () => flushes }; }

test('the mock matches the live edge source (when it is on this box)', { skip: !existsSync(LIVE) }, () => {
  const ts = readFileSync(LIVE, 'utf8');
  assert.match(ts, /export const QUEST_BOOTY = 1000;/); assert.equal(QUEST_BOOTY, 1000);
  assert.match(ts, /case "isl_quest": \{ [^\n]*\n\s*const q = String\(b\.quest \|\| ""\); if \(!\/\^\[a-z0-9_\]\{2,40\}\$\/\.test\(q\)\) return c\.json\(400, \{ error: "bad quest" \}\); if \(!req\) return needReq\(\)!;/);
  assert.match(ts, /return goldReply\(c, who, await rpc\(c, "pvp_isl_quest", \{ p_player: pid, p_quest: q, p_req: req \}\)\);/);
  assert.match(ts, /const reqOf = \(r: unknown\) => typeof r === "string" && \/\^\[A-Za-z0-9_:-\]\{8,64\}\$\/\.test\(r\) \? r : "";/);
  assert.match(ts, /"isl_sell", "isl_quest"\] as const/);
});
test('pays 1,000 once: right payload, the server balance re-bases the HUD (serverGold), the save is flushed first', async () => {
  const E = mockEdge({ gold: 2500 }), C = client(E);
  const r = await C.qp.pay('ch1_m1', 'qst_test_0001');
  assert.equal(r.ok, true); assert.equal(E.bal(), 3500); assert.deepEqual(E.calls, [['isl_quest', { quest: 'ch1_m1', reqId: 'qst_test_0001' }]]);
  assert.deepEqual(C.shown, [[3500, { rev: 8, owner: false }]]); assert.ok(C.flushes() >= 1);
  assert.equal(payMessage(r).text, '1,000 Booty PAID'); assert.deepEqual(C.qp.pending(), []);
});
test('no double pay: a double tap / retry of the same completion answers the first reply', async () => {
  const E = mockEdge(), C = client(E);
  const [a, b] = await Promise.all([C.qp.pay('ch1_m2', 'qst_same_0001'), C.qp.pay('ch1_m2', 'qst_same_0001')]);
  assert.equal(a, b); assert.equal(E.calls.length, 1);
  const again = await C.qp.pay('ch1_m2', 'qst_same_0001'); assert.equal(again.retry, true); assert.equal(E.bal(), 1500, 'paid exactly once');
  assert.equal(payMessage(again).text, 'Already paid');
});
test('farmable on purpose: a NEW completion of the same mission pays again', async () => {
  const E = mockEdge(), C = client(E); await C.qp.pay('ch1_m3'); await C.qp.pay('ch1_m3'); assert.equal(E.bal(), 2500);
});
test('a new device with no save yet: flush, then the SAME reqId again', async () => {
  const E = mockEdge({ save: false }), C = client(E, {});
  E.edge.saved = false; const calls = []; const pvp = { inv: { call: async (a, b) => { calls.push(b.reqId); if (calls.length === 1) return { ok: false, error: 'no save yet' }; return E.edge.call(a, b); } }, serverGold: () => {} };
  const qp = createQuestPay({ pvp: () => pvp, ls: memLS(), flush: async () => { E.edge.saved = true; }, sleep: async () => {} });
  const r = await qp.pay('ch1_m4', 'qst_nosave_01'); assert.equal(r.ok, true); assert.deepEqual(calls, ['qst_nosave_01', 'qst_nosave_01']);
});
test('offline: kept as pending and resumed later with the same reqId (paid once)', async () => {
  const E = mockEdge(); let down = true; const ls = memLS();
  const pvp = { inv: { call: async (a, b) => down ? { ok: false, error: 'offline' } : E.edge.call(a, b) }, serverGold: () => {} };
  const qp = createQuestPay({ pvp: () => pvp, ls, flush: async () => {}, sleep: async () => {} });
  const r = await qp.pay('ch1_m5', 'qst_offline_1'); assert.equal(r.ok, false); assert.equal(payMessage(r).retry, true);
  assert.equal(JSON.parse(ls.getItem(PENDING_KEY))[0].reqId, 'qst_offline_1');
  down = false; const out = await qp.resume(); assert.equal(out[0].ok, true); assert.equal(E.bal(), 1500); assert.deepEqual(qp.pending(), []);
  await qp.resume(); assert.equal(E.bal(), 1500, 'nothing left to pay');
});
test('clear messages: failures stay short and non-technical; nothing kept pending for a hard fail', async () => {
  for (const [opt, re] of [[{ identity: false }, /Couldn't pay out, try again/], [{ flag: false }, /Couldn't pay out, try again/]]) {
    const E = mockEdge(opt), C = client(E); const r = await C.qp.pay('ch1_m6', 'qst_msg_00001'); assert.equal(r.ok, false); assert.match(payMessage(r).text, re); assert.deepEqual(C.qp.pending(), []); assert.equal(E.bal(), 500); }
  const C = client(mockEdge()); assert.equal((await C.qp.pay('Bad Quest!')).error, 'bad quest');
});
test('the owner: the pot balance comes back with owner: true and re-bases through serverGold the same way', async () => {
  const E = mockEdge({ owner: true, gold: 9000 }), C = client(E); const r = await C.qp.pay('ch1_m1', 'qst_owner_001'); assert.equal(r.owner, true); assert.deepEqual(C.shown[0], [10000, { rev: 8, owner: true }]);
});

test('guests are paid like signed-in players, and no daily limit blocks the Booty (BANKSY Dec 7 11:22 AM)', async () => {
  const { readFileSync } = await import('node:fs');
  const S = readFileSync(new URL('../js/dock/storyMissions.js', import.meta.url), 'utf8'), P = readFileSync(new URL('../js/dock/questPay.js', import.meta.url), 'utf8');
  assert.ok(!/sign in to get it/i.test(S), 'no sign-in wording on the reward line'); assert.ok(!/sign in to the pirate network/i.test(P.split('\n').filter(l => !l.startsWith('//')).join('\n')), 'no sign-in demand in the pay message');
  const pay = S.slice(S.indexOf('function payout(id)'), S.indexOf('const bootyStat'));
  assert.match(pay, /pay\.pay\(id, reqId\)/); assert.ok(!/if \(spot\)[^;]*pay\.pay|spot &&[^;]*pay\.pay/.test(pay), 'the Booty never depends on a shard spot / the daily count');
  assert.ok(!/session\(\)|token/.test(P), 'questPay never asks for a session');
  const m = await import('../js/dock/questPay.js'); const calls = []; const q = m.createQuestPay({ pvp: () => ({ inv: { call: async (a, b) => { calls.push(b.reqId); return { ok: true, gold: 1000 + calls.length * 1000, delta: 1000, rev: 1, owner: false }; } }, serverGold() {} }), ls: { getItem: () => '[]', setItem() {} }, sleep: async () => {} });
  for (let i = 0; i < 32; i++) assert.equal((await q.pay('ch1_m1', `qst_grind_${i}_abcdef`)).ok, true);   // 32 back to back, none refused client-side
  assert.equal(new Set(calls).size, 32);
});

test('no fine print on the reward line or payout cards (BANKSY Dec 7 12:32 PM)', async () => {
  const { readFileSync } = await import('node:fs');
  const S = readFileSync(new URL('../js/dock/storyMissions.js', import.meta.url), 'utf8');
  const i = S.indexOf('function rewardLine'), line = S.slice(i, i + 240);
  assert.ok(line.includes('REWARD <b>${fmtB(QUEST_REWARD.booty)} Booty</b>'), line);
  assert.ok(line.includes('IDOL SHARD'), line);
  assert.ok(!/<small>/.test(line), 'no small print under REWARD');
  assert.ok(!/today|daily|sign in|no daily limit|left today/i.test(line));
  const pass = S.slice(S.indexOf('function missionPassed'), S.indexOf('function readyReturn'));
  assert.ok(!/<small>/.test(pass) && !/no shard left|checking your bag|Skull Cave quest|2 quest shards/i.test(pass), 'payout card has no fine print');
  assert.ok(!/offerNext\(/.test(pass) && /readyReturn/.test(pass), 'payout does not auto-start the next quest');
  const P = readFileSync(new URL('../js/dock/questPay.js', import.meta.url), 'utf8');
  const body = P.slice(P.indexOf('export function payMessage'), P.indexOf('export const fmt'));
  assert.ok(!/sign in|switched off|pirate network|server said|connection trouble/i.test(body));
});
