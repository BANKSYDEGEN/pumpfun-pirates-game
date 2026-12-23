// Run with node tests/language-smoke.mjs on Node 24.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { languages, setLanguage, resolveLanguage, language, tr, label, savedLanguage } from '../js/i18n.js';
import { CHAPTERS } from '../js/dock/chapters.js';
import { ACTIONS, controlsLine } from '../js/keybinds.js';
import { harborTutInvHint, harborTutSteps } from '../js/harborTutorialSteps.js';
const slots = text => (text.match(/\{[\w-]+\}/g) || []).sort();
assert.equal(resolveLanguage(['pt-PT']), 'pt-BR');
assert.equal(resolveLanguage(['zh-Hans-SG']), 'zh-Hans');
assert.equal(resolveLanguage(['zh-TW','de-DE']), 'zh-Hant');
assert.equal(resolveLanguage(['zh-Hans-TW']), 'zh-Hans');
assert.equal(resolveLanguage(['zh-Hant-CN']), 'zh-Hant');
assert.equal(resolveLanguage(['zh-CN-u-rg-twzzzz']), 'zh-Hans');
assert.equal(resolveLanguage(['zh_HK']), 'zh-Hant');
assert.equal(resolveLanguage(['zh-MO']), 'zh-Hant');
assert.equal(resolveLanguage(['in-ID']), 'id');
for (const tag of ['it-IT','ja-JP','ko-KR','tr-TR','id-ID']) assert.equal(resolveLanguage([tag]),tag.slice(0,2));
assert.equal(resolveLanguage(['sv-SE','es-MX']), 'es');
assert.equal(resolveLanguage(['sv-SE']), 'en');
assert.equal(Object.keys(languages).length,13);
assert.equal(savedLanguage(),'auto');
const sw = await readFile(new URL('../sw.js',import.meta.url),'utf8');
const shell = await readFile(new URL('../index.html',import.meta.url),'utf8');
let base;
for (const id of Object.keys(languages).slice(1)) {
  const pack = (await import('../js/languages/'+id+'.js')).default;
  assert.ok(pack.some(([key,value])=>key==='king of the hill'&&value),id+' King of the Hill title');
  const map = new Map(pack);
  assert.equal(map.size,pack.length);
  const keys = [...map.keys()].sort();
  base ??= keys;
  assert.deepEqual(keys,base);
  assert.ok(sw.includes('js/languages/'+id+'.js'));
  for(const [k,v] of pack) {
    assert.ok(v.trim() && k === k.toLowerCase());
    // Preserve the NPC name or any later substitution exactly once per slot.
    assert.deepEqual(slots(v), slots(k), id + ' / ' + k);
    assert.ok(!/[<>]/.test(v.replace(/<\/?b>|<br>/g,'')), k);
    assert.equal((v.match(/<b>/g)||[]).length,(v.match(/<\/b>/g)||[]).length);
  }
  await setLanguage(id);
  assert.equal(language(),id);
  assert.equal(tr('PUMPFUN PIRATES'),'PUMPFUN PIRATES');
  assert.equal(tr('101.125'),'101.125');
  for (const status of ['{shown} of {total} items','No matching items. Try a different search or filter.',
    'This gear is unavailable. Try again when connected.','No items in this category yet.']) {
    assert.notEqual(tr(status), status, id + ' / ' + status);
  }
  for (const message of ["Flat view for this menu. Close it to return to VR.", "Return to VR", "Left stick moves, right stick snap-turns. A interacts and Y opens actions or exits. Inventory, shops and the island map open in flat view. Close the menu, then select Return to VR.", "Could not enter VR. Try again or check headset permissions."]) {
    assert.notEqual(tr(message),message,id+' / '+message);
  }
  for (const key of ['talk to {name}','accept mission','a shirt for the voyage','chapter complete · the false light','ship parts aren’t for sale yet.','in your inventory · sell at the fish stand','help me sort the cargo on the pier, or make a paid island sale. either moves your voyage forward.','right stick pan','join match','match live','match live · open slots','match live · full']) {
    assert.ok(map.has(key), id + ' / ' + key);
  }
  assert.equal(tr('ENTER GAME'),map.get('enter game').toLocaleUpperCase(id));
  if (id === 'tr') assert.equal(tr('ENTER GAME'), 'OYUNA GİR');
  if (id === 'zh-Hant') assert.equal(tr('ENTER GAME'), '進入遊戲');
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
  for (const mode of ['pc', 'pad', 'touch']) {
    const hint = harborTutSteps(mode).find(step => step.id === 'inventory').body;
    const { key, phrase } = harborTutInvHint(mode);
    assert.ok(hint.includes(phrase) && hint.includes(tr('to equip.')));
    if (mode !== 'touch') {
      assert.ok(hint.includes(key));
      if (['ja','ko','tr'].includes(id)) assert.ok(hint.startsWith(key));
    }
  }
  assert.ok(shell.includes('pfp-lang-home')&&shell.includes('pfp-lang-settings'));
  console.log(id,map.size,'strings,',CHAPTERS[0].missions.length,'missions checked');
}
await Promise.all([setLanguage('es'), setLanguage('en')]);
assert.equal(language(),'en');
assert.equal(tr('SET SAIL'),'SET SAIL');
assert.equal(await setLanguage('__proto__'),false);
assert.equal(await setLanguage('../../elsewhere'),false);
console.log('PASS');
