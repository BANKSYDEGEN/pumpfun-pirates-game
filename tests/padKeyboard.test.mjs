// [pad-keyboard] on-screen keys for pirate name + password: pad only, name rules, no password logging
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { nameAllowed, applyInsert, isPadKbField, isPasswordField, NAME_MAX, PW_MAX } from '../js/ui/padKeyboard.js';

test('name rules: length, allowed chars, blocks markup / quotes that esc() strips', () => {
  assert.equal(NAME_MAX, 20);
  assert.ok(nameAllowed('A') && nameAllowed('n') && nameAllowed("'") && nameAllowed('-') && nameAllowed('.') && nameAllowed(' ') && nameAllowed('3'));
  assert.ok(!nameAllowed('<') && !nameAllowed('>') && !nameAllowed('&') && !nameAllowed('"') && !nameAllowed('`') && !nameAllowed('\\'));
  const a = applyInsert('Cap', 3, 3, "'", { max: NAME_MAX, mode: 'name' });
  assert.equal(a.value, "Cap'"); assert.ok(a.ok);
  const long = applyInsert('x'.repeat(20), 20, 20, 'y', { max: NAME_MAX, mode: 'name' });
  assert.ok(!long.ok); assert.equal(long.value.length, 20);
  const bad = applyInsert('Cap', 3, 3, '<', { mode: 'name' });
  assert.ok(!bad.ok);
});

test('password inserts any typable char up to 72, rejects controls', () => {
  const r = applyInsert('', 0, 0, '&', { max: PW_MAX, mode: 'password' });
  assert.ok(r.ok); assert.equal(r.value, '&');
  const ctl = applyInsert('ab', 2, 2, '\n', { max: PW_MAX, mode: 'password' });
  assert.ok(!ctl.ok);
  const full = applyInsert('p'.repeat(72), 72, 72, 'x', { max: PW_MAX, mode: 'password' });
  assert.ok(!full.ok);
});

test('isPadKbField: name + password only, never wallet / chat / search', () => {
  const el = (o) => Object.assign({ tagName: 'INPUT', type: 'text', disabled: false, dataset: {}, id: '', autocomplete: '' }, o);
  assert.ok(isPadKbField(el({ id: 'go-name' })));
  assert.ok(isPadKbField(el({ id: 'pvp-entry-name' })));
  assert.ok(isPadKbField(el({ id: 'we-name' })));
  assert.ok(isPadKbField(el({ id: 'pvp-name' })));
  assert.ok(isPadKbField(el({ id: 'al-name' })));
  assert.ok(isPadKbField(el({ id: 'al-pw', type: 'password' })));
  assert.ok(isPadKbField(el({ id: 'pa-pw', type: 'password' })));
  assert.ok(isPadKbField(el({ id: 'pa-old', type: 'password' })));
  assert.ok(isPadKbField(el({ id: 'pa-new', type: 'password' })));
  assert.ok(isPadKbField(el({ id: 'pa-confirm', type: 'password' })));
  assert.ok(isPadKbField(el({ type: 'password', id: 'anything' })));
  assert.ok(!isPadKbField(el({ id: 'wallet-input' })));
  assert.ok(!isPadKbField(el({ id: 'we-addr' })));
  assert.ok(!isPadKbField(el({ id: 'pvp-entry-addr' })));
  assert.ok(!isPadKbField(el({ id: 'chat-in' })));
  assert.ok(!isPasswordField(el({ id: 'go-name' })));
  assert.ok(isPasswordField(el({ type: 'password' })));
  assert.ok(!isPadKbField(el({ id: 'go-name', dataset: { padKb: '0' } })));
});

test('source: pad-only gate, hide on touch / real keys, no password logging, wired + precached', () => {
  const kb = fs.readFileSync(new URL('../js/ui/padKeyboard.js', import.meta.url), 'utf8');
  const gp = fs.readFileSync(new URL('../js/gamepad.js', import.meta.url), 'utf8');
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(kb, /if \(!deps\.padActive\?\.\(\)\) return false/);
  assert.match(kb, /hidePadKeyboard\('pad-off'\)/);
  assert.match(kb, /hidePadKeyboard\(e\.type\)/);
  assert.match(kb, /touchstart/);
  assert.match(kb, /isTrusted/);
  assert.match(kb, /inputMode = 'none'/);
  assert.doesNotMatch(kb, /console\.(log|info|debug|warn|error)\([^)]*target\.value/);
  assert.doesNotMatch(kb, /console\.(log|info|debug)\([^)]*password/i);
  assert.match(gp, /from '\.\/ui\/padKeyboard\.js'/);
  assert.match(gp, /initPadKeyboard\(\{ padActive: \(\) => active/);
  assert.match(gp, /'#pad-kb'/);
  assert.match(gp, /padKbIsLayer\(root\)/);
  assert.match(gp, /padKbHint\(g\)/);
  assert.match(sw, /const VERSION = 'pfp-v640'/);
  assert.match(sw, /prev: VERSION = 'pfp-v639'/);
  assert.match(sw, /\.\/js\/ui\/padKeyboard\.js/);
  assert.match(html, /js\/ui\/padKeyboard\.js/);
});
