// [story-missions] daily map shards (50 spawn points, 5 a day) + the location-quest framework + the Skull Cave quest (BANKSY t398u-t404u, Nov 29)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPAWNS, spawnsForDay, PER_DAY, MAP_SPOT, pickDay, SERVER_SPOTS } from '../js/island/shardSpawns.js';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const SHARD_SPOT_RE = /^jungle_shard_[0-6]$/;   // supabase/functions/pvp/inventory.ts (unchanged)

test('50 spawn points, 5 a day, deterministic per day, they move', () => {
  assert.equal(SPAWNS.length, 50); assert.equal(PER_DAY, 5);
  for (const [n, x, z] of SPAWNS) { assert.ok(typeof n === 'string' && n.length > 2); assert.ok(Number.isFinite(x) && Number.isFinite(z)); }
  const days = ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2027-01-15'];
  const picks = days.map(d => pickDay(d));
  for (const p of picks) { assert.equal(p.length, 5); assert.equal(new Set(p).size, 5); }
  assert.deepEqual(pickDay('2026-11-29'), picks[0], 'same day = same 5 for everyone');
  assert.ok(new Set(picks.map(p => p.join(','))).size === days.length, 'a different 5 each day');
  const [_, x, z] = spawnsForDay(days[0])[picks[0][0]];
  const avoid = [[x,z]];
  assert.ok(!pickDay('2026-11-29', 5, 80, avoid).includes(picks[0][0]), 'no spawn next to a quest search spot');
});
test('map shards keep jungle_shard_0..4; quest shards use a per-mission qst_ spot (no daily cap)', () => {
  for (let i = 0; i < PER_DAY; i++) assert.match(MAP_SPOT(i), SHARD_SPOT_RE);
  assert.equal(SERVER_SPOTS, 7); // map + the two leftover jungle ids; quests no longer share them
  const S = read('js/dock/storyMissions.js');
  assert.match(S, /questShardSpot = \(id\) => \/\^\[a-z0-9_\]\{2,28\}\$\/\.test\(String\(id\)\) \? 'qst_' \+ id/);
  assert.match(S, /questShardSpot\(id\)/);
  assert.ok(!/spots: \['jungle_shard_5'/.test(S), 'no 2-a-day quest spot list');
});
test('altar still 21; old fixed jungle shards flagged off, not deleted', () => {
  assert.match(read('js/inventory/catalog.js'), /export const IDOL_SHARDS = 21;/);
  assert.match(read('js/island/foot.js'), /E · IDOL ALTAR · 21 SHARDS/);
  const J = read('js/island/areas/jungle.js'); assert.match(J, /export const SHARDS_ON = false;/); assert.match(J, /const SHARDS = \[\[24, -423\.5\]/);
  assert.match(J, /if \(SHARDS_ON\) SHARDS\.forEach/);
});
test('quest framework: no example placeholders, 1 shard + 1,000 REAL Booty, cave quest at 21 from the bag, one job at a time', () => {
  const S = read('js/dock/storyMissions.js');
  assert.match(S, /export const QUEST_REWARD = \{ shards: 1, booty: QUEST_BOOTY, bootyPaid: true/);
  assert.match(S, /export const IDOL_NEED = 21;/);
  assert.ok(!/placeholder: true|EXAMPLE QUEST|example_cottages|example_stones/.test(S), 'the Nov 29 example quests are gone (BANKSY Dec 7)');
  assert.match(S, /const anyActive = \(\) =>/); assert.match(S, /function startAlt\(c\) \{ if \(anyActive\(\)\) return null;/);
  assert.match(S, /it\?\.item === 'val:idol_shard'/);
  assert.ok(!/inv\.call\('inv_find'/.test(S) && !/inv_idol_forge/.test(S.replace(/\/\/.*$/gm, '')), 'the story never calls inv_find itself (pfp-find bridge)');
});
