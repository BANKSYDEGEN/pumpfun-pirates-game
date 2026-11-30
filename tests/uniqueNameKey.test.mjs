// [uniqname] client name key mirrors the DB pvp_name_key; the BANKSY family is reserved
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const s = readFileSync(new URL('../js/pvpSave.js', import.meta.url), 'utf8');
const { nameKey, reservedName } = new Function(s.slice(s.indexOf('const FOLD'), s.indexOf('export async function checkName')).replace(/export /g, '') + ';return { nameKey, reservedName }')();
test('name key folds case, spaces, punctuation and look-alikes', () => {
  for (const n of ['Banksy', 'BANKSY ', 'B.a.n.k.s.y', 'B\u0410NKSY', 'B4NK5Y']) assert.equal(nameKey(n), 'banksy');
  assert.equal(nameKey('Banksy 2'), 'banksy2');
});
test('banksy family reserved, other names not', () => {
  for (const n of ['Banksy 2', 'BanksyDegen', 'xX_banksy_Xx']) assert.equal(reservedName(n), true);
  for (const n of ['Bankside', 'Jack Sparrow']) assert.equal(reservedName(n), false);
});
test('saved name is checked at SET SAIL', () => {
  assert.match(readFileSync(new URL('../js/pvp.js', import.meta.url), 'utf8'), /if \(v\) \{ go\.disabled = true; const free = await checkName\(v\);/);
});
