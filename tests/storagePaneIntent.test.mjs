import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src=readFileSync(new URL('../js/inventory/storagePanel.js',import.meta.url),'utf8');
test('storage may open its nonempty chest at first, but search and refresh never flip a chosen transfer direction',()=>{
 const render=src.slice(src.indexOf('function render(reset'),src.indexOf('function select(el)'));
 assert.match(src,/if\(fresh&&!rows\.bag\.length&&rows\.chest\.length\)active='chest'/);
 assert.doesNotMatch(render,/active\s*=/);
 assert.match(render,/selected=list\.find\(x=>x\.identity===was\)\|\|list\.find\(x=>!reason\(x,1\)\)\|\|list\[0\]/);
 assert.match(render,/filtered\[other\]\.length\?\x60<button type="button" data-open-side="\$\{other\}"/);
 assert.match(src,/if\(!selected\)\{[\s\S]{0,240}Select an item[\s\S]{0,100}return;/);
});
test('an intentional switch restores focus and only persistent headers expose pressed state',()=>{
 assert.match(src,/querySelectorAll\('\.hs-pane-head\[data-open-side\]'\)/);
 assert.match(src,/const head=\$\('\.hs-pane-head\[data-open-side='\+side\+'\]'\)/);
 assert.match(src,/if\(!target\.classList\.contains\('hs-pane-head'\)\)\$\(\x60\.hs-pane-head\[data-open-side="\$\{active\}"\]\x60\)\?\.focus/);
});
