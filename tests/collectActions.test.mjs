import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BTN,footPromptBindings,padAction,resolve} from '../js/gamepad.js';
import {createDeepTreasure,deepTreasureActions,DEEP_TREASURE_VERSION} from '../js/dock/deepTreasure.js';
const src=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const route=(b,ctx)=>resolve(padAction('foot',BTN[b],{},ctx),ctx);
const contextFor=a=>({prompt:a.map(x=>!!(x&&!x.disabled&&x.fn)),alternateFoot:true,collectSlot:a.findIndex(x=>x?.tag==='collect'),surfaceSlot:a.findIndex(x=>x?.tag==='surface')});
const surface={label:'SURFACE',key:'E',primary:true,fn:()=>{}}, dive={label:'DIVE DEEPER',key:'Q',fn:()=>{}};
const swimming={a:surface,b:dive};
test('underwater pickup reserves E/Triangle, Cross surfaces, D-pad dives',()=>{
 const actions=deepTreasureActions(swimming,{label:'RECOVER TREASURE',key:'E',fn:()=>{}}),ctx=contextFor(actions);
 assert.deepEqual(actions.map(x=>x.key),['E','Q','H']);
 assert.deepEqual(footPromptBindings(ctx),['Y','RIGHT','A']);
 assert.equal(route('Y',ctx),'promptA');assert.equal(route('A',ctx),'promptC');assert.equal(route('RIGHT',ctx),'promptB');assert.equal(route('X',ctx),'weapon');
 assert.equal(surface.key,'E','source surface action not mutated');
});
test('pending or unverified treasure never falls through to surface/dive on repeated Triangle',()=>{
 for(const label of ['VERIFYING DIVE POSITION…','RECOVERING TREASURE…','TREASURE RECOVERED']){
   const a=deepTreasureActions(swimming,{label,disabled:true}),ctx=contextFor(a);
   assert.deepEqual(footPromptBindings(ctx),['Y','RIGHT','A']);assert.equal(route('Y',ctx),null);
   assert.equal(route('A',ctx),'promptC');assert.equal(route('RIGHT',ctx),'promptB');
 }
 const a=deepTreasureActions(swimming,null),ctx=contextFor(a);assert.equal(a[0].key,'E');assert.equal(route('A',ctx),'promptA');assert.equal(route('Y',ctx),'promptB');
});
test('land and surface physical pickups own Triangle, ordinary alternate actions unchanged',()=>{
 const bag={prompt:[true],alternateFoot:true,collectSlot:0};assert.equal(route('Y',bag),'promptA');assert.equal(route('A',bag),'jump');
 const land={prompt:[true,true],collectSlot:0};assert.equal(route('Y',land),'promptA');assert.equal(route('RIGHT',land),'promptB');
 const legacy={prompt:[true,true],alternateFoot:true,collectSlot:0,surfaceSlot:1};assert.deepEqual(footPromptBindings(legacy),['Y','A']);
 const ordinary={prompt:[true,true],alternateFoot:true};assert.deepEqual(footPromptBindings(ordinary),['A','Y']);
 assert.equal(padAction('sea',BTN.Y,{},{}),'goAshore|promptC');
});
test('deep salvage action invokes only its existing receipt path; duplicate tap during pending does not call again',async()=>{
 const w={active:true,freeSwimming:true,x:20,y:-16.2,z:30},site={id:'deep_blackwake',x:20,y:-16.85,z:30};
 const oxygen={entitled:true,submerged:true,airLeft:80,mode:'free_swim',divePosVerified:true,deepTreasureVersion:DEEP_TREASURE_VERSION};
 const instance='pfp-harbor-1',ctx={active:true,w,site,water:0,oxygen,instance,evidence:{...w,instance,depth:16.2}};
 let resolveClaim,calls=[],refreshed=0,surfaced=0;const d=createDeepTreasure({sample:()=>ctx,call:(...a)=>{calls.push(a);return new Promise(r=>resolveClaim=r)},notify:()=>{},refresh:()=>refreshed++,requestId:()=> 'local-fixture',now:()=>1000});
 const a=deepTreasureActions({a:{...surface,fn:()=>surfaced++},b:dive},d.prompt()),c=contextFor(a);assert.equal(route('Y',c),'promptA');
 const pending=a[0].fn();assert.equal(await a[0].fn(),false);assert.equal(calls.length,1);assert.equal(surfaced,0);
 const busy=deepTreasureActions(swimming,d.prompt());assert.equal(route('Y',contextFor(busy)),null);
 resolveClaim({ok:false,error:'offline'});assert.equal(await pending,false);assert.equal(refreshed,0);
 assert.deepEqual(calls,[['deep_treasure_claim',{site:site.id,reqId:'local-fixture'}]]);
});
test('ground piles require the explicit existing claim path and sea scooping stays untouched',()=>{
 const p=src('js/pvp.js'),d=src('js/dock/index.js');
 assert.match(p,/if\(l\.gy!=null\)\{if\(!landRequested\|\|!landLootReach\(l\)\)return;\}/);
 assert.match(p,/fn:\(\)=>lootStep\(best,true\)/);assert.match(p,/if \(!touchesGold\(pl, l.x, l.z\)\) return;/);
 assert.match(p,/if \(l.local\) \{ applyGot/);assert.match(p,/if \(isHost\) grant\(l.pid, myId\); else room\?\.send\('claim'/);
 assert.match(d,/if\(!best\)best=ctx\.pvp\(\)\?\.landLootPrompt\?\.\(\)/);
 assert.match(d,/e\.code === 'KeyE'\) \{ if \(!e.repeat && actA && actA.key === 'E'\) \{ press\(actA\)/);
});
