import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const story=readFileSync(new URL('../js/dock/storyMissions.js',import.meta.url),'utf8');
const head=story.indexOf('  function invShards()'),tail=story.indexOf('  // the Skull Cave quest',head);
const code=story.slice(head,tail);
test('unknown and depleted bags are separate and only confirmed shard counts qualify',()=>{
 const inv={bagState:'unconfirmed',data:{items:[{item:'val:idol_shard',qty:21},{item:'val:idol_shard',source:'carry_buy',qty:100}]}};
 const count=Function('invOverride','inventory',code+'; return invShards;')(null,()=>inv);
 assert.equal(count(),null);inv.bagState='loading';assert.equal(count(),null);
 inv.bagState='ready';assert.equal(count(),21);
 inv.data.items=[];assert.equal(count(),0);
});
test('the side quest does not call the bag reconciliation RPC itself',()=>{
 const from=story.indexOf('  function questTick('),to=story.indexOf('  function beginCave(',from),tick=story.slice(from,to);
 assert.match(tick,/Open Inventory to check your idol shards/);
 assert.doesNotMatch(tick.replace(/^ *[/][/].*$/gm,''),/\.refresh\(|inv_state|ensureCaveBag/);
});
test('delayed Golden Idol intro cannot hijack another modal, a moved/boarding pirate, or an obsolete step',()=>{
 const flow=story.slice(story.indexOf('  function startCave(n)'),story.indexOf('  // the altar\'s real answer'));
 assert.match(flow,/afterStep\(2200/);
 assert.match(flow,/st\.cave!==started\|\|!started\.on\|\|started\.phase!=='cave'\|\|!onDryLand\(\)\|\|cardOpen\|\|topLayer\(\)/);
});
