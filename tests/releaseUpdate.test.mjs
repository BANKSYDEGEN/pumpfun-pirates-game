import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const root='https://game.test/',current='v1097';
function harness(lists){
 let skipped=0,hook,idx=0,notes=[];
 const src={id:'title',type:'window',url:root},other={id:'other',type:'window',url:root+'?match=1'};
 const self={location:new URL(root+'sw.js'),registration:{scope:root,waiting:{}},addEventListener(k,fn){if(k==='message')hook=fn;},clients:{matchAll:async()=>lists[Math.min(idx++,lists.length-1)].map(s=>s==='title'?src:other)},skipWaiting:async()=>{skipped++;}};
 vm.runInContext(source,vm.createContext({URL,self}));
 const send=async(extra={})=>{let p;hook({data:{type:'PFP_RELEASE_UPDATE',current,deadline:Date.now()+5000,...extra},source:src,ports:[{postMessage:m=>notes.push(m)}],waitUntil:w=>{p=w;}});await p;return {notes,skipped};};
 return {send};
}
test('explicit update cannot activate with another active/old browser window',async()=>{
 const a=await harness([['title','other']]).send();
 assert.equal(a.skipped,0);assert.equal(a.notes[0].reason,'other_windows');
});
test('second scope check denies when a new window appears',async()=>{
 const a=await harness([['title'],['title','other']]).send();
 assert.equal(a.skipped,0);assert.equal(a.notes[0].reason,'other_windows');
});
test('expired request cannot activate; single current locked title is accepted', async()=>{
 const expired=await harness([['title']]).send({deadline:Date.now()-1});
 assert.equal(expired.skipped,0);
 const a=await harness([['title'],['title']]).send();
 assert.equal(a.skipped,1);assert.equal(a.notes[0].ok,true);
});
test('app code graph literal relative module imports are in the pinned SW shell',()=>{
 const list=source.slice(source.indexOf('const SHELL'),source.indexOf('];',source.indexOf('const SHELL')));
 const shell=new Set([...list.matchAll(/["']\.\/([^"']+)["']/g)].map(m=>m[1]));
 assert.ok(shell.has('js/onfoot/dockFollowerFooting.js'));
 assert.ok(shell.has('js/updateNotice.js'));
 const missing=[];
 for(const name of shell){
   if(!name.startsWith('js/')||!name.endsWith('.js'))continue;
   const file=new URL('../'+name,import.meta.url);
   const text=readFileSync(file,'utf8').replace(/^\s*\/\/[^\n]*$/gm,'');
   for(const match of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)["'](\.{1,2}\/[^"']+\.js)["']/g)){
     const p=new URL(match[1],new URL(root+name)).pathname.slice(1);
     if(p.startsWith('js/')&&!shell.has(p))missing.push(name+' → '+p);
   }
 }
 assert.deepEqual(missing,[]);
});
