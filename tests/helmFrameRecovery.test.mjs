import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
const dock=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
const snippet=main.slice(main.indexOf('let helmFrameErrors=0;'),main.indexOf('// PWA: offline cache'));
function fixture(errors,overrides={}){
 let calls=0,recoveries=0,arrivals=0,cb,notice=0;
 const c={renderer:{setAnimationLoop(fn){cb=fn}},frame(){calls++;if(errors.shift())throw Error('controlled frame exception')},
  game:{state:'playing'},localPerf:null,perfCaptureWas:false,document:{hidden:false},dock:{recoveringHelmCut:true,recoverHelmCut(){recoveries++;this.recoveringHelmCut=false;return true}},
  glLost:false,arrivalHardFailed:false,entryPending:()=>false,failArrival(){arrivals++},banner(){notice++},console:{warn(){}},...overrides};
 vm.runInNewContext(snippet,c);
 return {draw:()=>cb(),stats:()=>({calls,recoveries,arrivals,notice}),c};
}
test('first interrupted helm frame schedules next draw, no immediate replay or recovery',()=>{
 const h=fixture([true,false]);h.draw();assert.equal(h.stats().calls,1);h.draw();
 assert.deepEqual(h.stats(),{calls:2,recoveries:0,arrivals:0,notice:0});
});
test('three consecutive cut errors return to wheel once; no repeated failed frame loop',()=>{
 const h=fixture([true,true,true,false]);h.draw();h.draw();h.draw();h.draw();
 assert.deepEqual(h.stats(),{calls:4,recoveries:1,arrivals:0,notice:1});
});
test('errors outside the own wheel transition or during context loss do not take the recovery path',()=>{
 for(const config of [{dock:{recoveringHelmCut:false}},{glLost:true},{game:{state:'paused'}}]){
  const h=fixture([true],config);assert.throws(h.draw,/controlled frame exception/);assert.equal(h.stats().recoveries,0);
 }
 const h=fixture([true],{entryPending:()=>true});h.draw();assert.equal(h.stats().arrivals,1);
});
test('actual dock recovery is limited to a recent owned moored helm, not a visitor or moved walker',()=>{
 assert.match(dock,/get recoveringHelmCut\(\)[^]*?deckWalk\?\.fromHelm&&!deckWalk\.visit&&!deckWalk\.atSea&&[^]*?deckWalk\.surface\.nearHelm\(\)&&canDeckWalk\(\)/);
 assert.match(dock,/recoverHelmCut\(\)\{if\(!api\.recoveringHelmCut\)return false;helmCutAt=-Infinity;return stopDeckWalk\(\);\}/);
});
