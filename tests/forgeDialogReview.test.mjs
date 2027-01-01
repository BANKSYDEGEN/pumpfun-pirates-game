import test from 'node:test';
import assert from 'node:assert/strict';
import {createForgeDialog} from '../js/inventory/forgeDialog.js';
import {FORGE_RECIPES,FORGE_INPUTS} from '../js/inventory/forgeRecipes.js';
function fixture(){
 const doc={activeElement:null};
 class Node{
  constructor(tag,ns){this.tagName=tag;this.namespaceURI=ns;this.children=[];this.dataset={};this.style={};this.attrs={};this.disabled=false;this._text='';}
  set textContent(t){this._text=String(t);this.children=[];} get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
  append(...items){this.children.push(...items);} replaceChildren(...items){this.children=items;this._text='';}
  addEventListener(){} setAttribute(k,v){this.attrs[k]=v;} focus(){doc.activeElement=this;}
  all(){return [this,...this.children.flatMap(c=>c.all())];}
  querySelector(sel){return this.all().find(x=>sel==='select'?x.tagName==='select':sel==='[data-forge-list]'?'forgeList' in x.dataset:sel==='[data-idol-cancel]'?'idolCancel' in x.dataset:sel==='[aria-pressed=true]'?x.attrs['aria-pressed']==='true':false);}
  click(){if(!this.disabled)this.onclick?.();}
 }
 doc.body=new Node('body');doc.createElement=t=>new Node(t);doc.createElementNS=(n,t)=>new Node(t,n);
 let reach=true,pending=null,stockState={owner:false,stock:Object.fromEntries(Object.keys(FORGE_INPUTS).map(k=>[k,k==='val:golden_idol'?1:30])),held:Object.fromEntries(FORGE_RECIPES.filter(r=>r.kind==='stock').map(r=>[r.output,0])),gear:{}};
 const calls=[];let finish;
 const controller={view:()=>({state:stockState,recipes:stockState?FORGE_RECIPES:[],pending,reach}),craft:(id,n)=>{calls.push([id,n]);return new Promise(r=>{finish=r;});},refresh:async()=>!!stockState,recover:async()=>{calls.push(['recover']);pending=null;return {status:'finished',receipt:{kind:'stock'}};}};
 const dialog=createForgeDialog({controller,document:doc});
 const root=()=>doc.body.children[0]; const find=(sel)=>root().querySelector(sel);const buttons=()=>root().all().filter(n=>n.tagName==='button');const button=t=>buttons().find(n=>n.textContent===t);const choose=k=>{const s=find('select');s.value=k;s.onchange()};const pattern=t=>buttons().find(n=>n.className==='pattern'&&n.textContent.includes(t));
 return {dialog,root,find,buttons,button,choose,pattern,calls,get state(){return stockState},set state(s){stockState=s},set pending(p){pending=p},set reach(r){reach=r},resolve(){finish({status:'finished',receipt:{kind:'stock'}})}};
}
const flush=()=>new Promise(r=>setImmediate(r));
test('Idol pendant comes first, alternate Crown recipe is explained, cancel never submits',()=>{
 const f=fixture();assert.ok(f.dialog.open());f.choose('val:golden_idol');assert.match(f.buttons().filter(n=>n.className==='pattern')[0].textContent,/Golden Idol Pendant/);assert.match(f.root().textContent,/5 Royal Crown Jewels/);f.button('Review unlock').click();assert.equal(f.calls.length,0);assert.match(f.root().textContent,/unlock Golden Idol Pendant/);f.button('Cancel').click();assert.equal(f.calls.length,0);assert.ok(f.button('Review unlock'));
});
test('explicit confirmed Idol order submits exactly once, owned gear stays disabled and five-jewel alternative remains',async()=>{
 const f=fixture();f.dialog.open();f.choose('val:golden_idol');f.pattern('Imperial Crown').click();f.button('Review unlock').click();assert.match(f.root().textContent,/unlock Imperial Crown/);const confirm=f.button('Spend 1 Golden Idol');confirm.click();confirm.click();assert.deepEqual(f.calls,[['idol_imperial',1]]);f.resolve();await flush();f.state.gear['gear:hat:crown_imperial']=true;f.dialog.close();f.dialog.open();f.pattern('Imperial Crown').click();assert.ok(f.button('Owned').disabled);f.choose('val:crown_jewel');assert.ok(f.pattern('Imperial Crown'));assert.ok(f.button('Owned').disabled);
});
test('ordinary batches do not require extra confirmation; pending recovery, offline refresh, leaving range remain available',async()=>{
 const f=fixture();f.dialog.open();f.choose('isl:iron_ore');f.pattern('Rivets').click();f.buttons().find(b=>b.attrs['aria-label']==='One more batch').click();f.button('Craft 12 rivets').click();assert.deepEqual(f.calls,[['iron_rivets',2]]);f.resolve();await flush();f.pending={requestId:'fake'};f.dialog.close();f.dialog.open();f.button('Recover pending job').click();await flush();assert.deepEqual(f.calls,[['iron_rivets',2],['recover']]);f.state=null;f.dialog.close();f.dialog.open();assert.match(f.root().textContent,/Inventory unavailable/);f.reach=false;f.dialog.closeIfAway();assert.equal(f.dialog.isOpen,false);
});
