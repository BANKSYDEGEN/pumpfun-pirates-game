import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN, MAP, padAction, resolve, footPromptBindings, padHelpHtml } from '../js/gamepad.js';
const action=(b,ctx={},snapshot={})=>resolve(padAction('foot',BTN[b],snapshot,ctx),ctx);
const prompt=[true,true,true,true];
test('face controls leave primary on Triangle and weapon selection on Square, even at helm prompt',()=>{
 const ctx={prompt,deckMotion:true,canCrouch:true};
 assert.equal(action('Y',ctx),'promptA');assert.equal(action('X',ctx),'weapon');assert.equal(action('A',ctx),'jump');assert.equal(action('R3',ctx),'crouch');
 assert.deepEqual(footPromptBindings(ctx),['Y','RIGHT','LEFT','UP']);
 assert.equal(action('RIGHT',ctx),'promptB');assert.equal(action('LEFT',ctx),'promptC');assert.equal(action('UP',ctx),'promptD');
});
test('one and two prompt states use displayed mappings and leave no dead secondary',()=>{
 for(const p of [[true],[false,true],[false,false,true],[true,false,true],[true,true,true]]){
   const ctx={prompt:p};const route=footPromptBindings(ctx);
   p.forEach((v,i)=>{if(v)assert.equal(action(route[i],ctx),['promptA','promptB','promptC','promptD'][i]);});
 }
 assert.equal(action('Y',{}),null);assert.equal(action('RB',{}),null);
 assert.equal(action('RB',{tps:true},{b:{[BTN.LT]:true}}),'swap');
 assert.equal(action('RB',{tps:true},{b:{[BTN.LT]:false}}),null);
});
test('watercraft, ladder/zipline and fishing keep contextual actions',()=>{
 const alt={prompt:[true,true,true],alternateFoot:true};assert.deepEqual(footPromptBindings(alt),['A','Y','RIGHT']);
 assert.equal(action('A',alt),'promptA');assert.equal(action('Y',alt),'promptB');assert.equal(action('X',alt),'weapon');
 const fish={prompt:[true,true,true],fishing:true};assert.deepEqual(footPromptBindings(fish),['Y','LEFT','UP']);
 assert.equal(action('RIGHT',fish),'fish');assert.equal(action('LEFT',fish),'promptB');assert.equal(action('UP',fish),'promptC');
 const ride={prompt:[true,true],riding:true};assert.equal(action('A',ride),'promptA');assert.equal(action('Y',ride),'zipTurn');
 assert.equal(action('Y',{prompt:[true],canLeaveHullDoor:true}),'leaveHullDoor');
});
test('L3 view in both modes, existing non-gameplay maps unchanged, sea R3 canoe fallback',()=>{
 assert.equal(action('L3'),'viewPreset');assert.equal(MAP.sea[BTN.L3],'viewPreset');
 assert.equal(resolve(MAP.sea[BTN.R3],{canGoAshore:true}),'goAshore');assert.equal(resolve(MAP.sea[BTN.R3],{}),'emote');
 assert.equal(MAP.ui[BTN.X],'click3');assert.equal(MAP.map[BTN.X],'mapChartPin');
 assert.equal(MAP.sea[BTN.A],'enterHull|promptA');assert.equal(padAction('sea',BTN.A,{}, {mooredHelm:true}),'setSailMoored');
 assert.match(padHelpHtml('ps'),/cycle weapon/);assert.match(padHelpHtml('ps'),/L3/);
});

test('explicit controller sea deck intent prevents only the view-driven return to helm',async()=>{
 const {readFileSync}=await import('node:fs'); const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const view=source('js/playerView.js'),dock=source('js/dock/index.js');
 const line=view.match(/if\(!desired&&d\?\.deckAtSea.*?\)d\.viewWalkDeck\(\);/)[0];
 const run=new Function('desired','d',line);
 let returns=0;const d={deckAtSea:true,deckWake:false,deckSeaManual:false,viewWalkDeck:()=>returns++};
 run(false,d);assert.equal(returns,1,'legacy non-controller third-person return');
 d.deckSeaManual=true;run(false,d);assert.equal(returns,1,'explicit controller intent remains walking in third person');
 d.deckSeaManual=false;d.deckWake=true;run(false,d);assert.equal(returns,1,'death wake still preserved');
 d.deckWake=false;run(true,d);assert.equal(returns,1,'first-person and XR unaffected');
 assert.match(dock,/function startControllerSeaDeck\(\)\{[\s\S]*?startDeckWalk\(true,true\)[\s\S]*?deckWalk\.controllerSea=true/);
 assert.match(dock,/get deckSeaManual\(\)\{return !!\(deckWalk\?\.atSea&&deckWalk\?\.controllerSea\)/);
 assert.match(dock,/function endDeckWalk\(ashore\)[\s\S]*?deckWalk=null/);
});
