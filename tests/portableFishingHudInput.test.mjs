import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isPrimaryFishingPress} from '../js/dock/portableFishingHud.js';

test('the fishing timing button accepts only primary contact, not camera clicks or secondary fingers',()=>{
 const input=(button,pointerType,isPrimary=true,ctrlKey=false)=>({button,pointerType,isPrimary,ctrlKey});
 for(const e of [input(0,'mouse'),input(0,'touch'),input(0,'pen')])assert.equal(isPrimaryFishingPress(e),true);
 for(const e of [input(2,'mouse'),input(1,'mouse'),input(0,'mouse',true,true),input(0,'touch',false),input(2,'pen'),input(5,'pen')])assert.equal(isPrimaryFishingPress(e),false);
});

test('the HUD preserves keyboard/assistive activation and does not invoke the action twice for pointer clicks',()=>{
 const src=readFileSync(new URL('../js/dock/portableFishingHud.js',import.meta.url),'utf8');
 assert.match(src,/if\(!btn\.hidden&&isPrimaryFishingPress\(e\)\)press\(\)/);
 assert.match(src,/addEventListener\('contextmenu',e=>\{e\.preventDefault\(\);e\.stopPropagation\(\);\}\)/);
 assert.match(src,/if\(!btn\.hidden&&e\.detail===0\)press\(\)/);
});
