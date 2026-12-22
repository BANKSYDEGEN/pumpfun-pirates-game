// Run with node tests/language-smoke.mjs on Node 24.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { languages, setLanguage, resolveLanguage, language, tr, label, savedLanguage } from '../js/i18n.js';
import { CHAPTERS } from '../js/dock/chapters.js';
import { ACTIONS, controlsLine } from '../js/keybinds.js';
assert.equal(resolveLanguage(['pt-PT']), 'pt-BR');
assert.equal(resolveLanguage(['zh-Hans-SG']), 'zh-Hans');
assert.equal(resolveLanguage(['zh-TW','de-DE']), 'de');
assert.equal(resolveLanguage(['ja','es-MX']), 'es');
assert.equal(resolveLanguage(['ja-JP']), 'en');
assert.equal(savedLanguage(),'auto');
const sw = await readFile(new URL('../sw.js',import.meta.url),'utf8');
const shell = await readFile(new URL('../index.html',import.meta.url),'utf8');
let base;
for (const id of Object.keys(languages).slice(1)) {
  const pack = (await import('../js/languages/'+id+'.js')).default;
  const map = new Map(pack);
  assert.equal(map.size,pack.length);
  const keys = [...map.keys()].sort();
  base ??= keys;
  assert.deepEqual(keys,base);
  assert.ok(sw.includes('js/languages/'+id+'.js'));
  for(const [k,v] of pack) {
    assert.ok(v.trim() && k === k.toLowerCase());
    assert.ok(!/[<>]/.test(v.replace(/<\/?b>|<br>/g,'')), k);
    assert.equal((v.match(/<b>/g)||[]).length,(v.match(/<\/b>/g)||[]).length);
  }
  await setLanguage(id);
  assert.equal(language(),id);
  assert.equal(tr('PUMPFUN PIRATES'),'PUMPFUN PIRATES');
  assert.equal(tr('101.125'),'101.125');
  assert.equal(tr('ENTER GAME'),map.get('enter game').toUpperCase());
  assert.equal(label('⚓ HARBOR'),'⚓ '+tr('HARBOR'));
  for(const [,title] of ACTIONS) assert.ok(map.has(title.toLowerCase()),title);
  for(const m of CHAPTERS[0].missions){
    assert.ok(map.has(m.title.toLowerCase()));
    for (const s of m.steps) assert.ok(map.has(s.obj.toLowerCase()),s.obj);
  }
  const first = CHAPTERS[0].missions[0];
  for (const line of [first.brief, first.pass, ...first.steps.map(s=>s.clue.text)]) {
    assert.notEqual(tr(line),line);
  }
  assert.equal(label('BUY · 1,300'),tr('BUY')+' · 1,300');
  assert.equal(label('⚔ 7/14 in arena · ⚓ 1 in queue'),'⚔ 7/14 '+tr('in arena')+' · ⚓ 1 '+tr('in queue'));
  assert.ok(controlsLine().includes('A/D'));
  assert.ok(controlsLine().includes(tr('steer')));
  assert.ok(shell.includes('pfp-lang-home')&&shell.includes('pfp-lang-settings'));
  console.log(id,map.size,'strings,',CHAPTERS[0].missions.length,'missions checked');
}
await Promise.all([setLanguage('es'), setLanguage('en')]);
assert.equal(language(),'en');
assert.equal(tr('SET SAIL'),'SET SAIL');
assert.equal(await setLanguage('__proto__'),false);
assert.equal(await setLanguage('../../elsewhere'),false);
console.log('PASS');
