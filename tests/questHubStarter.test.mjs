// [quest-hub] Cap'n Redcoat's plaza card = START QUEST or CANCEL QUEST only (BANKSY t402-t405) + [starter-wpn] the rusty starter kit (t407u)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { hubState, HUB_BUTTONS, HUB_CANCEL_TO, CH1_ACTIVE } from '../js/dock/questHub.js';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const has = (p) => existsSync(new URL('../' + p, import.meta.url));

test('hub: idle = START QUEST only, anything on = CANCEL QUEST only, step 6 = the chapter hand-in', () => {
  for (const step of [0, 3, 7]) assert.equal(hubState({ step }), 'start', 'step ' + step);
  for (const step of [1, 2, 4, 5]) assert.equal(hubState({ step }), 'cancel', 'mid chapter 1 step ' + step);
  for (const step of [0, 3, 7]) { assert.equal(hubState({ step, quest: true }), 'cancel'); assert.equal(hubState({ step, cave: true }), 'cancel'); }
  assert.equal(hubState({ step: 6 }), 'handin');
  assert.deepEqual(HUB_BUTTONS.start, ['START QUEST']); assert.deepEqual(HUB_BUTTONS.cancel, ['CANCEL QUEST']);
  for (const b of Object.values(HUB_BUTTONS).flat()) assert.ok(!/RESUME|LATER|ACCEPT/.test(b));
});
test('hub: cancelling Chapter 1 always lands on a step with nothing on (START QUEST shows again)', () => {
  for (const [from, to] of Object.entries(HUB_CANCEL_TO)) { assert.ok(CH1_ACTIVE.has(+from)); assert.ok(!CH1_ACTIVE.has(to), from + '->' + to); assert.equal(hubState({ step: to }), 'start'); }
  for (const s of CH1_ACTIVE) if (s !== 6) assert.ok(s in HUB_CANCEL_TO, 'no way out of step ' + s);
});
test('storyMissions: hub cards carry exactly one action, no RESUME anywhere, START starts the quest at once', () => {
  const s = read('js/dock/storyMissions.js');
  assert.ok(!/RESUME/.test(s), 'RESUME is gone');
  const hub = s.slice(s.indexOf('function hubCard()'), s.indexOf('function startQuest('));
  assert.match(hub, /no: null, dismiss: true, okKey: false, ok: 'CANCEL QUEST'/);
  assert.match(hub, /alt: null, no: null, dismiss: true, kicker: questKicker\(q\)[^\n]*ok: 'START QUEST', onOk: \(\) => startQuest\(q\)/);
  assert.ok(!/START QUEST[^\n]*CANCEL QUEST|CANCEL QUEST[^\n]*START QUEST/.test(hub), 'never both on one card');
  assert.match(s, /function missionMenu\(\) \{ if \(cardOpen\) return; const h = hubCard\(\); if \(h\) openCard\(\{ \.\.\.h, remote: true \}\); \}/);
  assert.match(s, /if \(c\.id === 'redcoat' && HUB_ON\) \{ const h = hubCard\(\); if \(h\) return openCard\(h\); \}/);
  assert.match(s, /function startQuest\(q\) \{ if \(anyActive\(\)\) return;/, 'still one at a time');
});
test('starter weapons: one migration, once per pirate, never tradeable, never replaces an equipped weapon', () => {
  const dir = new URL('../supabase/migrations/', import.meta.url);
  if (!existsSync(dir)) return;   // sparse checkout without supabase/
  const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
  const f = files.find(n => /inv_starter_weapons/.test(n)); assert.ok(f, 'migration present');
  assert.equal(files.filter(n => /^\d{14}_/.test(n)).pop(), f, 'newest timestamped migration');
  const sql = read('supabase/migrations/' + f);
  assert.match(sql, /'starter_wpn_v1'/); assert.match(sql, /wpn:' \|\| v_slot \|\| ':rusty:common'/);
  assert.match(sql, /pvp_inv_add\(pid, v_key, 1, 'carry_buy', 'starter', 'starter_wpn_v1'\)/, 'carry_buy = not tradeable (pvp_inv_take refuses it)');
  assert.match(sql, /on conflict \(player_id, slot\) do nothing/); assert.ok(!/update\s+(public\.)?pvp_inv_equip/i.test(sql) && !/delete\s+from\s+(public\.)?pvp_inv_equip/i.test(sql));
  assert.match(sql, /pvp_flag\('starter_wpn'\)/); assert.match(sql, /revoke all on function public\.pvp_inv_starter\(text\) from public, anon, authenticated/);
  assert.ok(!/'kit'|pvp_inv_owner\(\)/.test(sql.replace(/^--.*$/mg, '')), 'not the owner kit');
  if (has('supabase/functions/pvp/inventory.ts')) { const ts = read('supabase/functions/pvp/inventory.ts');
    assert.match(ts, /pvp_inv_carry[^\n]*\n[^\n]*try \{ await rpc\("pvp_inv_starter", \{ p_player: pid \}\); \} catch/, 'next to pvp_inv_carry, fails soft'); }
  const ui = read('js/inventory/ui.js'); assert.match(ui, /starterwpn=0/); assert.match(ui, /call\('inv_state', STARTER_WPN \? \{\} : \{ starter: false \}\)/);
  assert.equal((read('js/pirateGear.js').match(/export const CARRY_FREE = (\w+)/) || [])[1], 'false', 'no free rusty faked on the body');
});
