import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('no rotate banner or redundant ashore popup; viewport and action inputs remain',()=>{
 const html=src('index.html'),main=src('js/main.js'),css=src('css/style.css');
 assert.doesNotMatch(html,/id="rotate(?:-x)?"/);
 assert.doesNotMatch(main,/updateRotateHint|rotateDismissed|rotateTimer/);
 assert.doesNotMatch(css,/#rotate(?:\.show| button)?\s*\{/);
 assert.match(main,/addEventListener\('orientationchange', \(\) => \{ queueResize\(\); setTimeout\(onResize, 250\)/);
 assert.match(main,/window\.visualViewport\?\.addEventListener\('resize', queueResize\)/);
});
test('actual first harbor arrival marks tutorial seen silently; sea and spectator remain unmarked',()=>{
 const s=src('js/harborTutorial.js'),body=s.slice(s.indexOf('export function maybeShowHarborTutorial()'),s.indexOf('/** Drive the camera this frame.')).replace('export function','function');
 let marked=0,toasts=0;const ctx={game:{state:'playing'},on:()=>true,hidden:()=>false,onFoot:()=>false,pvp:()=>({where:'harbor',spectating:false}),docking:{mode:'docked'},shipHull:{inHull:false},toast:()=>toasts++};
 const run=new Function('ctx','open','isHarborTutOff','markSeen',body+';return maybeShowHarborTutorial')(ctx,false,()=>false,()=>marked++);
 run();assert.equal(marked,1);assert.equal(toasts,0);
 ctx.docking.mode='sailing';run();assert.equal(marked,1);
 ctx.docking.mode='docked';ctx.shipHull.inHull=true;run();assert.equal(marked,1);
 ctx.shipHull.inHull=false;ctx.pvp=()=>({where:'harbor',spectating:true});run();assert.equal(marked,1);
 ctx.pvp=()=>({where:'harbor',spectating:false});ctx.onFoot=()=>true;run();assert.equal(marked,2);assert.equal(toasts,0);
});
