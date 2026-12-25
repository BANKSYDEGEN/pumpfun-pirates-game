import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
test('moored helm pair gold without changing logical slots or button handlers',()=>{
 const start=src.indexOf('else if (firstDockHelm()) {');
 const branch=src.slice(start,src.indexOf("else if (docking.mode === 'sea' && s.alive",start));
 let actions;
 const setSail=()=>{},exitDockHelm=()=>{};
 Function('binds','keyName','setActs','setSail','exitDockHelm','canDeckWalk','s',branch.slice(branch.indexOf('{')+1).trimEnd().replace(/}\s*$/,''))(()=>['KeyW'],()=> 'W',(...v)=>{actions=v;},setSail,exitDockHelm,()=>true,{});
 assert.equal(actions[0],null);assert.equal(actions[2],null);
 assert.deepEqual(actions[1],{label:'SET SAIL',key:'W',pad:'A',primary:true,fn:setSail});
 assert.deepEqual(actions[3],{label:'EXIT HELM',key:'E',pad:'Y',primary:true,disabled:false,fn:exitDockHelm});
 assert.match(src,/if\(mooredPair && buttons\[3\]\.nextElementSibling!==buttons\[1\]\)acts\.insertBefore\(buttons\[3\],buttons\[1\]\)/);
});
test('at-sea Exit Helm is gold, same Z and Y bindings, other actions unaffected',()=>{
 const line=src.split('\n').find(s=>s.includes("if(!d&&(padActive()||P()?.anchor)"));
 let calls=0;
 const run=Function('d','padActive','P','firstDockHelm','deckWalk','seaDeck','anyModalOpen','startControllerSeaDeck',line+';return d;');
 const existing={label:'OTHER',fn:()=>{}};
 const got=run(null,()=>false,()=>({anchor:true}),()=>false,null,()=>true,()=>false,()=>calls++);
 assert.equal(got.label,'EXIT HELM');assert.equal(got.primary,true);assert.equal(got.key,'Z');assert.equal(got.pad,'Y');got.fn();assert.equal(calls,1);
 assert.equal(run(existing,()=>true,()=>({}),()=>false,null,()=>true,()=>false,()=>{}),existing);
 assert.equal(run(null,()=>false,()=>({anchor:false}),()=>false,null,()=>true,()=>false,()=>{}),null);
});
