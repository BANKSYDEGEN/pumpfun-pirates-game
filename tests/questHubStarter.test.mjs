// [quest-hub] Cap'n Redcoat's plaza card = START QUEST or CANCEL QUEST only (BANKSY t402-t405) + [starter-wpn] the rusty starter kit (t407u)
// [chapters] Dec 7: START QUEST begins the next story mission (js/dock/chapters.js); a mission / board quest / cave quest = CANCEL QUEST only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { hubState, HUB_BUTTONS } from '../js/dock/questHub.js';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const has = (p) => existsSync(new URL('../' + p, import.meta.url));

test('hub: idle = START QUEST only, anything on = CANCEL QUEST only', () => {
  assert.equal(hubState({}), 'start');
  for (const k of ['mission', 'quest', 'cave']) assert.equal(hubState({ [k]: true }), 'cancel', k);
  assert.deepEqual(HUB_BUTTONS.start, ['START QUEST']); assert.deepEqual(HUB_BUTTONS.cancel, ['CANCEL QUEST']);
  for (const b of Object.values(HUB_BUTTONS).flat()) assert.ok(!/RESUME|LATER|ACCEPT/.test(b));
});
test('storyMissions: hub cards carry exactly one action, START QUEST begins the next chapter mission, one job at a time', () => {
  const s = read('js/dock/storyMissions.js');
  assert.ok(!/RESUME/.test(s), 'RESUME is gone');
  const hub = s.slice(s.indexOf('function hubCard()'), s.indexOf('function startQuest('));
  assert.match(hub, /no: null, dismiss: true, okKey: false, ok: 'CANCEL QUEST'/);
  assert.match(hub, /const nm = nextMission\(st\.ch\);\s*if \(nm\) return \{ \.\.\.missionCard\(nm\)[^\n]*ok: 'START QUEST', onOk: \(\) => startMission\(nm\)/, 'START QUEST = the story first');
  assert.ok(!/START QUEST[^\n]*CANCEL QUEST|CANCEL QUEST[^\n]*START QUEST/.test(hub), 'never both on one card');
  assert.ok(!/locked|LOCKED/.test(hub), 'no locked button (future chapters only in the read-only log)');
  assert.match(s, /function missionMenu\(\) \{ if \(cardOpen\) return; const h = hubCard\(\); if \(h\) openCard\(\{ \.\.\.h, remote: true \}\); \}/);
  assert.match(s, /if \(c\.id === 'redcoat' && HUB_ON\) \{ const h = hubCard\(\); if \(h\) return openCard\(h\); \}/);
  assert.match(s, /function startQuest\(q\) \{ if \(anyActive\(\)\) return;/, 'still one at a time');
  assert.match(s, /function startMission\(m\) \{ if \(!m \|\| anyActive\(\)\) return;/, 'missions too');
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
