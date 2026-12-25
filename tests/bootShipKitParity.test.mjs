import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync,statSync} from 'node:fs';
import {graphicsChoices,supportedGraphicsChoice,wantPhoneMode} from '../js/phoneMode.js';
const read = p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const section=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)+a.length));
const boot=section(read('js/boot.js'),'(function preloadShipKit()', '// Recover from real startup errors');
const policy=section(read('js/main.js'),'const appleTouchStartup','// High/Ultra desktop only');
const kitExpr=read('js/main.js').match(/const shipKitReady = initKit\(([^;]+)\);/)[1];
const quality=read('js/config.js').match(/export const QUALITY = '([^']+)'/)[1];
const kind=vm.runInNewContext(section(read('js/gamepad.js'),'export function consoleKind','const NAV').replace('export ','')+'\nconsoleKind');
const inputs=[['Windows',false,0],['Linux',true,0],['iPhone OS 15_7',false,5],['iPad OS 17_1',true,5],['Macintosh',false,5],['Android',false,5],['Xbox Series X',true,0],['Xbox One',true,0],['PlayStation 5',false,0],['PLAYSTATION 4',false,0],['Nintendo Switch',true,0]];
function run(ua,coarse,touch,ram,cores,saved,query,safe,denied=false){
  const hints=[], storage=()=>{if(denied)throw Error('denied');return saved;};
  const ctx={navigator:{userAgent:ua,hardwareConcurrency:cores,maxTouchPoints:touch,deviceMemory:ram},matchMedia:()=>({matches:coarse}),location:{search:query},URLSearchParams,
    document:{createElement:()=>({}),head:{appendChild:h=>hints.push(h)},documentElement:{classList:{toggle(){}}}},
    localStorage:{getItem:storage,removeItem(){}}, sessionStorage:{getItem:()=>safe?JSON.stringify({n:1,ts:Date.now()}):null}};
  vm.runInNewContext(boot,ctx);
  assert.equal(hints.length,7);
  const expected=vm.runInNewContext(policy+`\n(${kitExpr})`,{...ctx,graphicsChoices,supportedGraphicsChoice,wantPhoneMode,QUALITY:quality,CONSOLE: /[?&]pad=0(&|$)/.test(query)?'':kind(ua),gfxFlags:{}});
  return {hints,expected};
}
test('every early hint matches the actual main.js shipping renderer kit choice',()=>{
 let n=0;
 for(const [ua,coarse,touch] of inputs)for(const ram of [undefined,2,4,8])for(const cores of [4,8])for(const saved of [null,'low','high','ultra','auto','invalid'])for(const q of ['', '?quality=low','?quality=high','?quality=ultra','?quality=auto','?quality=garbage','?quality=ultra&pad=0'])for(const safe of [false,true]){
   const {hints,expected}=run(ua,coarse,touch,ram,cores,saved,q,safe);
   for(const h of hints) assert.equal(/_lo\./.test(h.href),expected,JSON.stringify({ua,coarse,touch,ram,cores,saved,q,safe,h:h.href}));
   n++;
 }
 assert.equal(n,7392);
});
test('unavailable High and unsupported query Ultra cannot waste the other exact kit',()=>{
  for(const args of [['Windows',false,0,2,8,'high','',false],['Windows',false,0,4,8,'low','?quality=ultra',false],['Xbox One',true,0,8,8,'high','',false]]) {
    const {hints,expected}=run(...args);assert.equal(expected,true);assert.ok(hints.every(h=>/_lo\./.test(h.href)));
    assert.equal(hints.reduce((sum,h)=>sum+statSync(new URL('../'+h.href,import.meta.url)).size,0),239682);
  }
  for(const ua of ['Windows','Xbox Series X','Android']){
    const {hints,expected}=run(ua,false,0,8,8,'ultra','?quality=invalid',false,true);assert.equal(hints.every(h=>/_lo\./.test(h.href)),expected);
  }
});
