import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Load accountProgressHud.js with a controllable readPlayerProgress stub (avoids browser importmap 'three' from pvpSave.js)
let stubProgress = null;
globalThis.__TEST_READ_PROGRESS__ = async () => stubProgress;
const hudSrc = fs.readFileSync(path.join(root, 'js/accountProgressHud.js'), 'utf8')
  .replace("import { readPlayerProgress } from './pvpSave.js';", 'const readPlayerProgress = (...a) => globalThis.__TEST_READ_PROGRESS__(...a);');
const { accountLevel, progression, refreshProfileProgress } = await import('data:text/javascript;base64,' + Buffer.from(hudSrc).toString('base64'));

function makeEl() {
  const attrs = new Map();
  return {
    textContent: '',
    hidden: false,
    max: 100,
    value: 0,
    isConnected: true,
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.get(k) ?? null; },
  };
}

function makeProfileSection() {
  const els = {
    '[data-level]': makeEl(),
    '[data-total]': makeEl(),
    '[data-prestige]': makeEl(),
    'progress': makeEl(),
    '[data-detail]': makeEl(),
  };
  return {
    isConnected: true,
    els,
    querySelector(sel) { return els[sel] ?? null; },
  };
}

test('accountLevel accepts enabled valid responses and rejects disabled/invalid ones', () => {
  assert.equal(accountLevel({ ok: true, enabled: true, level: 1 }), 1);
  assert.equal(accountLevel({ ok: true, enabled: true, level: 50 }), 50);
  assert.equal(accountLevel({ ok: true, enabled: false, level: 1 }), null);
  assert.equal(accountLevel({ ok: false, enabled: true, level: 1 }), null);
  assert.equal(accountLevel({ ok: true, enabled: true, level: 0 }), null);
  assert.equal(accountLevel({ ok: true, enabled: true, level: 51 }), null);
  assert.equal(accountLevel(null), null);
});

test('progression computes bar values, XP left, max level, and Prestige cleanly', () => {
  const l1 = progression({ ok: true, enabled: true, level: 1, cycleXp: 75, lifetimeXp: 75, nextLevelXp: 100, prestige: 0 });
  assert.deepEqual(l1, { level: 1, lifetime: 75, prestige: 0, max: false, goal: 100, value: 75, left: 25 });

  const l2p1 = progression({ ok: true, enabled: true, level: 2, cycleXp: 175, lifetimeXp: 134050, nextLevelXp: 250, prestige: 1 });
  assert.deepEqual(l2p1, { level: 2, lifetime: 134050, prestige: 1, max: false, goal: 150, value: 75, left: 75 });

  const max = progression({ ok: true, enabled: true, level: 50, cycleXp: 133875, lifetimeXp: 267750, nextLevelXp: null, prestige: 2 });
  assert.deepEqual(max, { level: 50, lifetime: 267750, prestige: 2, max: true, goal: 1, value: 1, left: 0 });
});

test('refreshProfileProgress paints Level, total XP, progress bar, and Prestige badge', async () => {
  const sec = makeProfileSection();
  stubProgress = { ok: true, enabled: true, level: 2, cycleXp: 175, lifetimeXp: 134050, nextLevelXp: 250, prestige: 1 };
  await refreshProfileProgress(sec);
  assert.equal(sec.els['[data-level]'].textContent, 'Level 2');
  assert.equal(sec.els['[data-total]'].textContent, '134,050 total XP');
  assert.equal(sec.els['[data-prestige]'].hidden, false);
  assert.equal(sec.els['[data-prestige]'].textContent, 'PRESTIGE 1');
  assert.equal(sec.els['progress'].hidden, false);
  assert.equal(sec.els['progress'].max, 150);
  assert.equal(sec.els['progress'].value, 75);
  assert.equal(sec.els['[data-detail]'].textContent, '75 XP to Level 3');

  stubProgress = { ok: true, enabled: true, level: 1, cycleXp: 0, lifetimeXp: 0, nextLevelXp: 100, prestige: 0 };
  await refreshProfileProgress(sec, { silent: true });
  assert.equal(sec.els['[data-level]'].textContent, 'Level 1');
  assert.equal(sec.els['[data-prestige]'].hidden, true);
  assert.equal(sec.els['[data-prestige]'].textContent, '');
  assert.equal(sec.els['[data-detail]'].textContent, '100 XP to Level 2');
});

test('pvpSave refreshes account XP on recorded PvP kill, treasure dig, and initial device key', () => {
  const src = fs.readFileSync(path.join(root, 'js/pvpSave.js'), 'utf8');
  assert.match(src, /if \(j\.result === 'recorded'\) signalProgressRefresh\(\);/);
  assert.match(src, /if \(j && j\.ok !== false && !j\.error\) signalProgressRefresh\(\);/);
  assert.match(src, /ls\.set\(DK_KEY, k\); signalProgressIdentityChange\(\);/);
});

test('uiProfile renders Account progression card with Prestige badge slot', () => {
  const src = fs.readFileSync(path.join(root, 'js/uiProfile.js'), 'utf8');
  assert.match(src, /id="pf-account-xp"/);
  assert.ok(src.includes('<span data-prestige hidden></span>'));
});
