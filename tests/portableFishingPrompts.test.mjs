import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {portableFishingPromptVisible} from '../js/dock/portableFishingHud.js';

test('reel panel replaces duplicated interaction caption during every active phase',()=>{
 const fishing={tag:'portableFish',key:'E'};
 for(const phase of ['casting','wait','bite','fight','landing']) {
   assert.equal(portableFishingPromptVisible(fishing,{phase},phase),false);
   assert.equal(portableFishingPromptVisible({tag:'boarding'},{phase},phase),true);
 }
 for(const phase of ['idle','equipping'])assert.equal(portableFishingPromptVisible(fishing,{phase},phase),true);
 assert.equal(portableFishingPromptVisible(fishing,null,'fight'),true);
 assert.equal(fishing.key,'E');
});
test('visual de-duplication never removes a live action or changes the server-authoritative reeling state',()=>{
 const src=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
 const block=src.slice(src.indexOf('function setActs(a, b'),src.indexOf('function placeActs()'));
 assert.ok(block.indexOf('actA = a; actB = b; actC = c; actD = d')<block.indexOf('portableFishingPromptVisible(s,fishingFrame'));
 assert.match(block,/if\(portableRod.phase!=='idle'\)\{if\(!d\)d=a;a=\{\.\.\.rod,key:'E'\};\}/);
 assert.match(src,/KeyF'&&portableRod\?\.label\(\)&&portableContext\(\)/);
 assert.match(src,/fishingActive:\(\)=>!deckWalk\?\.scope&&!!portableRod/);
});
