import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const R=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('fresh home defaults to King of the Hill even when old Storm Hunt preference exists; tabs still respond',()=>{
 const html=R('index.html'),src=R('js/pvpBoard.js');
 assert.match(html,/data-mode="br" class="on" aria-selected="true">KING OF THE HILL/);
 assert.match(html,/data-mode="waves" aria-selected="false">STORM HUNT/);
 assert.match(html,/class="lb-pane lb-waves hidden"/);assert.match(html,/class="lb-pane lb-br"><!--/);
 const makeClass=(initial=[])=>{const data=new Set(initial);return{toggle(k,on){on?data.add(k):data.delete(k)},remove(k){data.delete(k)},contains:k=>data.has(k)}};
 const tab=mode=>({dataset:{mode},classList:makeClass(),setAttribute(k,v){this[k]=String(v)}});const br=tab('br'),waves=tab('waves'),brPane={classList:makeClass()},wavePane={classList:makeClass(['hidden'])},sw={querySelectorAll:()=>[br,waves]},home={querySelector:s=>({'.lb-modes':sw,'.lb-waves':wavePane,'.lb-br':brPane}[s])};let renders=0;
 const body=src.slice(src.indexOf('let homeApply = null;'),src.indexOf("devHook('PFP_PVP_BOARD'"));const init=Function('document','PVP_ENABLED','mountKillsBoard','renderKills','localStorage',body.replace('export function','function')+'\nreturn initHomeBoard;')({getElementById:()=>home},true,()=>{},()=>{renders++},{getItem:()=> 'waves'});init();assert.equal(br['aria-selected'],'true');assert.equal(waves['aria-selected'],'false');assert.equal(brPane.classList.contains('hidden'),false);assert.equal(wavePane.classList.contains('hidden'),true);assert.equal(renders,1);waves.onclick();assert.equal(waves['aria-selected'],'true');assert.equal(brPane.classList.contains('hidden'),true);init();assert.equal(waves['aria-selected'],'true');br.onclick();assert.equal(renders,2);
});
