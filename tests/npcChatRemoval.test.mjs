import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('generic conversation is not imported, cached, prompted, or registered as a modal',()=>{
  const pirates=read('js/npc/islandPirates.js'),dock=read('js/dock/index.js');
  assert.doesNotMatch(pirates,/createConversation|from '\.\/talk\.js'|speech\./);
  assert.doesNotMatch(dock,/islandPirates\??\.(?:prompt|open)|canTalk:|CHAT ·|TALK ·/);
  assert.doesNotMatch(read('sw.js'),/npc\/talk\.js/);
  assert.doesNotMatch(read('js/island/main.js'),/createConversation|npc\/talk/);
});
test('normal story, freebooters, harbor work, shop, fishing and casino paths still own their original actions',()=>{
  const dock=read('js/dock/index.js'),pirates=read('js/npc/islandPirates.js');
  assert.match(dock,/const storyLabel=story\?\.label\(q\)/);
  assert.match(dock,/best=\{label,quietCast:quiet\?'dock':null,fn:\(\)=>interact\(q\)\}/);
  assert.match(dock,/residents: \(\) => islandPirates\?\.fights/);
  assert.match(dock,/openCasino\(casinoGame\)/);
  assert.match(dock,/portableRod\?\./);
  assert.match(dock,/window\.openShop\(/);
  assert.match(pirates,/for\(const a of life.residents\)a.shelter=storm/);
});
