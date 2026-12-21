import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL('../'+f, import.meta.url), 'utf8');
test('settings retains existing control IDs and launch insertion points while exposing an accessible captain shortcut', () => {
  const html=read('index.html'), settings=html.slice(html.indexOf('<div id="pause"'), html.indexOf('<!-- ============ GAME OVER'));
  assert.match(settings, /role="dialog" aria-modal="true" aria-labelledby="pause-h"/);
  for (const id of ['pause-quick-btns','pause-sound','pause-camera','pause-fullscreen','btn-ctl-pause','btn-friends','gfx-pause','map-style-pause','hud-hide-pause','btn-resume','btn-quit','btn-set-harbor']) {
    assert.equal(settings.split('id="'+id+'"').length, 2, id);
  }
  for (const k of ['master','sfx','music']) {
    assert.match(settings, new RegExp(`<input type="range" id="vol-${k}" min="0" max="100" step="1"`));
    assert.match(settings, new RegExp(`<output id="vol-${k}-value" for="vol-${k}"`));
  }
  assert.match(html, /id="captain" role="button" tabindex="0"/);
  assert.match(settings, /id="btn-set-profile".*aria-haspopup="dialog"/);
  assert.match(read('js/uiProfile.js'), /\$\('btn-set-profile'\)\?\.addEventListener\('click', openProfile\)/);
});

test('captain close path is wired to actual close button without changing wallet/account routing', () => {
  const ui=read('js/uiProfile.js'), keys=read('js/keybinds.js');
  assert.match(ui, /\$\('pf-x'\)\.onclick = closeProfile/);
  assert.match(keys, /#profile #pf-x/);
  assert.match(ui, /renderProfile\(\$\('pf-acct'\)\)/);
  assert.match(ui, /getSavedWallet\(\) \|\| g\?\.wallet/);
  assert.match(ui, /if \(ON_PORTAL\) root\.querySelectorAll\('\.pf-crypto'\)/);
  assert.match(ui, /returnFocus\?\.isConnected/);
});

test('profile omits skill boosts while optional account and wallet controls begin collapsed', () => {
  const ui = read('js/uiProfile.js'), css = read('css/style.css');
  for (const group of ['account', 'wallet']) {
    assert.match(ui, new RegExp(`id="pf-${group}-toggle" aria-expanded="false" aria-controls="pf-${group}-panel"`));
    assert.match(ui, new RegExp(`id="pf-${group}-panel" class="pf-private-body" hidden`));
  }
  assert.match(ui, /Public Solana address \(optional\)/);
  assert.match(ui, /Link wallet to Battle Royale/);
  assert.match(ui, /\$\('pvp-wallet'\)\?\.click\(\)/);
  assert.doesNotMatch(read('js/boosts.js'), /profileBoostsHtml|pf-boosts|pfb-rows/);
  assert.match(read('js/shopGoals.js'), /getElementById\('pf-goal-anchor'\)/);
  assert.match(css, /scrollbar-width:\s*thin;\s*scrollbar-color:\s*#a78960 #221a14/);
  assert.match(css, /#profile \.pf-top \{ position: sticky/);
});
