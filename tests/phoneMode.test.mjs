// [phone-mode] BANKSY t2514u: AUTO on phones stays sharp (high-DPI, native textures); adaptive on every device. Visual, not pushed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { graphicsChoices, supportedGraphicsChoice, wantPhoneMode, phonePixelCap, adaptPlan, gfxFlags } from '../js/phoneMode.js';

const src = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('wantPhoneMode: iPhone, iPad, low-memory Android; never consoles or desktop without low mem', () => {
  assert.equal(wantPhoneMode({ ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605', isMobile: true }), true);
  assert.equal(wantPhoneMode({ ua: 'Mozilla/5.0 (iPod touch; CPU iPhone OS 16_0 like Mac OS X)', isMobile: true }), true);
  assert.equal(wantPhoneMode({ ua: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', isMobile: true }), true);
  assert.equal(wantPhoneMode({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', isMobile: true, maxTouchPoints: 5 }), true);
  assert.equal(wantPhoneMode({ ua: 'Mozilla/5.0 (Linux; Android 14)', isMobile: true, deviceMemory: 4 }), true);
  assert.equal(wantPhoneMode({ ua: 'Mozilla/5.0 (Linux; Android 14)', isMobile: true, deviceMemory: 8 }), false);
  assert.equal(wantPhoneMode({ ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', isMobile: false, deviceMemory: 4 }), false);
  assert.equal(wantPhoneMode({ ua: 'Mozilla/5.0 (iPhone)', isMobile: true, isConsole: true }), false);
});

test('phonePixelCap keeps high-DPI (up to 2×), not a 1× framebuffer', () => {
  assert.equal(phonePixelCap(3), 2);
  assert.equal(phonePixelCap(2), 2);
  assert.equal(phonePixelCap(1.5), 1.5);
  assert.equal(phonePixelCap(1), 1);
});

test('adaptPlan is universal: steps down from the device cap, floor 1.25, recover quickly under 50 fps', () => {
  assert.deepEqual(adaptPlan(2).steps, [2, 1.75, 1.5, 1.25]);
  assert.deepEqual(adaptPlan(1.5).steps, [1.5, 1.25]);
  assert.equal(adaptPlan(2).min, 50);
  assert.equal(adaptPlan(2).upWaitMs, 4000);
  assert.equal(adaptPlan(2).upWindows, 3);
  assert.ok('phoneMode' in gfxFlags && 'nativeTex' in gfxFlags && 'lodBias' in gfxFlags);
});

test('AUTO stays sharp, only supported choices can override, with short labels', () => {
  const main = src('js/main.js');
  assert.match(main, /wantPhoneMode, phonePixelCap, adaptPlan, gfxFlags/);
  assert.match(main, /const PHONE_MODE = \(phoneModeAuto \|\| appleAuto\) && !gfxPick;/);
  assert.match(main, /const preference = qp \?\? supportedGraphicsChoice\(gfxSaved, isMobile, graphicsCaps\)/);
  assert.match(main, /preference === 'auto' \? null : preference/);
  assert.match(main, /PHONE_MODE \? Math.min\(1.5, phonePixelCap\(DPR\)\)/);
  assert.match(main, /gfxFlags\.nativeTex/);
  assert.match(main, /adaptPlan\(PR0/);
  assert.match(main, /minFps: 50/);
  assert.match(main, /availableGraphics.map\(id => \[id,id.toUpperCase\(\)\]\)/);
  assert.doesNotMatch(main, /AUTO · PHONE|AUTO uses compact graphics|AUTO uses a phone graphics budget/);
  assert.doesNotMatch(src('css/style.css'), /html\.pfp-phone-mode #title \.gfx-note/);
  assert.doesNotMatch(main, /LOW_PICK = gfxPick === 'low' \|\| PHONE_MODE/);
});

test('quality list and saved/query validation share conservative device caps', () => {
  const cases = [
    [{mobile:true,ua:'iPhone OS 18_0'},['auto','low','high']],
    [{mobile:true,ua:'iPhone OS 15_8'},['auto','low']],
    [{mobile:true,ua:'iPad CPU OS 15_7'},['auto','low']],
    [{mobile:true,ua:'Android',deviceMemory:4},['auto','low']],
    [{mobile:true,ua:'Android',deviceMemory:8},['auto','low','high']],
    [{mobile:false,deviceMemory:2},['auto','low']],
    [{mobile:false,deviceMemory:4},['auto','low','high']],
    [{mobile:false,deviceMemory:8},['auto','low','high','ultra']],
    [{mobile:false,consoleKind:'xbox',ua:'Xbox One'},['auto','low']],
    [{mobile:false,consoleKind:'xbox',ua:'Xbox Series X'},['auto','low','high']],
    [{mobile:false,consoleKind:'ps',ua:'PlayStation 5'},['auto','low','high']],
    [{mobile:false},['auto','low','high','ultra']]
  ];
  for(const [caps,choices] of cases) {
    assert.deepEqual(graphicsChoices(caps),choices,JSON.stringify(caps));
    for(const choice of ['auto','low','high','ultra','bad'])
      assert.equal(supportedGraphicsChoice(choice,caps.mobile,caps),choices.includes(choice)?choice:null);
  }
});

test('unsupported link choices cannot disable compact budget or select an unavailable radio', () => {
  assert.equal(supportedGraphicsChoice('ultra', true), null);
  assert.equal(supportedGraphicsChoice('ultra', false), 'ultra');
  assert.equal(supportedGraphicsChoice('invalid', true), null);
  assert.equal(supportedGraphicsChoice(null, true), null);
  for (const choice of ['auto', 'low', 'high']) {
    assert.equal(supportedGraphicsChoice(choice, true), choice);
    assert.equal(supportedGraphicsChoice(choice, false), choice);
  }
});
