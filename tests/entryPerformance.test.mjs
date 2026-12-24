import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { adaptPlan, compactAdaptPlan } from '../js/phoneMode.js';

test('compact iOS can reduce resolution sooner without changing other presets', () => {
  const compact=compactAdaptPlan(1.25), standard=adaptPlan(1.25);
  assert.deepEqual(compact.steps,[1.25,1,0.875]);
  assert.deepEqual(compactAdaptPlan(0.75).steps,[0.75]);
  assert.ok(compact.warmMs+compact.windowMs*compact.downWindows <
    standard.warmMs+standard.windowMs*standard.downWindows);
  assert.ok(compact.upWaitMs > standard.upWaitMs);
  assert.ok(compact.upFps > compact.min);
});

test('Harbor starts downloading once on click but never enters before admission', async () => {
  const src = readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
  const entry = src.slice(src.indexOf('let enteredAt = null'),src.indexOf('async function startPvpEnter'));
  const events=[];
  let resolveGate, completeImport;
  const button={childNodes:[],replaceChildren(){},setAttribute(){events.push('busy');},removeAttribute(){events.push('idle');}};
  const context={
    pvp:null,game:{state:'title'},arrivalHardFailed:false,updateLaunchBlocked:()=>false,
    failArrival:(_step,error)=>{throw error;},arrivalState(){}, $:()=>button, performance, window:{__pfpLoad:{}}, PLAY_TARGET_MS:3000,
    warmDockEntry:()=>{}, prepareHarborArt:()=>{},
    warm:()=>{events.push('download');return new Promise(r=>completeImport=r);},
    requestJoin:()=>{events.push('gate');return new Promise(r=>resolveGate=r);},
    startPvpEnter:()=>{events.push('enter');},
  };
  vm.createContext(context);
  const start=vm.runInContext(entry.replace("import('./pvp.js')","warm()")+'\nstartPvp',context);
  const first=start();
  await start();
  assert.deepEqual(events,['busy','download','gate']);
  resolveGate('wait');
  await first;
  assert.deepEqual(events,['busy','download','gate','idle']);
  completeImport({});
  const second=start();
  assert.deepEqual(events,['busy','download','gate','idle','busy','gate']);
  resolveGate('enter');
  await second;
  assert.deepEqual(events.slice(-2),['enter','idle']);
});
