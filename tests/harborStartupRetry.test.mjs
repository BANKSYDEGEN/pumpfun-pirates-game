import test from 'node:test';
import assert from 'node:assert/strict';
import { createGate } from '../js/netGate.js';
import { readFileSync } from 'node:fs';

const fixture = () => {
  let state, t = 0;
  const gate = createGate({ clock: () => t, rnd: () => .5, ui: { show(v) { state = v; }, hide() { state = null; } } });
  return { gate, view: () => state, advance: ms => { t += ms; } };
};

test('one startup network failure is compact while preserving the existing retry clock', () => {
  const { gate, view, advance } = fixture();
  assert.equal(gate.fail('harbor', { startup: true }), 6000);
  assert.deepEqual({ source: view().source, reason: view().reason, attempt: view().attempt, folded: view().folded },
    { source: 'harbor', reason: 'offline', attempt: 1, folded: true });
  advance(6000);
  assert.equal(gate.wait('harbor'), 0);
  gate.ok('harbor');
  assert.equal(view(), null);
  gate.fail('harbor');
  assert.equal(view().folded, false, 'later connection failures retain the existing modal');
});

test('a second startup failure escalates to the modal without speeding up requests', () => {
  const { gate, view, advance } = fixture();
  gate.fail('harbor', { startup: true });
  advance(6000);
  assert.equal(gate.fail('harbor'), 12000);
  assert.equal(view().folded, false);
  assert.equal(view().attempt, 2);
});

test('details can be opened manually, and the player can keep retry folded', () => {
  const { gate, view } = fixture();
  gate.fail('harbor', { startup: true });
  gate.fold(false);
  assert.equal(view().folded, false);
  gate.fold(true);
  gate.fail('harbor');
  assert.equal(view().folded, true);
  gate.ok('harbor');
  assert.equal(gate.folded, false);
});

test('server full, rate limit, and title queue retain immediate modal and real queue data', () => {
  const { gate, view } = fixture();
  gate.fail('harbor', { startup: true, full: true });
  assert.equal(view().reason, 'full'); assert.equal(view().folded, false);
  gate.ok('harbor');
  assert.equal(gate.fail('harbor', { startup: true, status: 429, retryAfter: 15 }), 15000);
  assert.equal(view().reason, 'busy'); assert.equal(view().folded, false);
  gate.ok('harbor');
  gate.fail('harbor', { startup: true });
  gate.fail('join', { full: true, status: 200, solo: false, pos: 2, cap: 120 });
  assert.equal(view().source, 'join'); assert.equal(view().folded, false);
  assert.equal(view().pos, 2); assert.equal(view().solo, false);
});

test('only the actual post-admission initial beat opts into startup compact mode', () => {
  const code = readFileSync(new URL('../js/pvp.js', import.meta.url), 'utf8');
  assert.equal((code.match(/hb.firstStartupBeat = true/g) || []).length, 1);
  assert.match(code, /if \(spec\.want\).*return specBegin\(\); \}[^]*hb\.firstStartupBeat = true;/);
  assert.match(code, /const startup = hb\.firstStartupBeat && globalThis\.navigator\?\.onLine !== false;\s+hb\.firstStartupBeat = false;/);
  assert.match(code, /function hbLeave\(keepalive\s*=\s*false\)\s*\{[^\n]*hb\.grace\s*=\s*false;\s*hb\.firstStartupBeat\s*=\s*false;/);
});
