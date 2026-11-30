import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const dir = new URL('../supabase/migrations/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort((a, b) => (/^\d{14}/.test(a) - /^\d{14}/.test(b)) || a.localeCompare(b));
const sql = files.map((f) => readFileSync(new URL(f, dir), 'utf8'));

test('latest pvp_inv_source_check allows the loot claim source', () => {
  const checks = sql.flatMap((s) => [...s.matchAll(/add constraint pvp_inv_source_check\s+check\s*\(source = any \(array\[([^\]]+)\]/gi)].map((m) => m[1]));
  const last = checks.at(-1);
  assert.ok(last, 'source check found');
  const allowed = [...last.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
  const claim = sql.join('\n').match(/pvp_inv_add\(p_pid,it->>'item',got,'([a-z_]+)'/);
  assert.ok(claim, 'claim pvp_inv_add found');
  assert.ok(allowed.includes(claim[1]), `claim source '${claim[1]}' allowed by ${allowed}`);
});
