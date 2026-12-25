import test from 'node:test';
import assert from 'node:assert/strict';
import {createOwnerAuraPreview} from '../js/collectionAuthority.js';
import {cleanPersonalAdmin,readPersonalAdmin,writePersonalAdmin} from '../js/adminState.js';

test('only exact personal toggles and permitted speeds persist per local identity',()=>{
 const map=new Map();globalThis.localStorage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const sample={god:true,noclip:true,invisible:true,esp:true,aura:true,run:3,jump:5,swim:2,fly:2.5,frozen:true,booty:999,owner:true,weather:'snow'};
 assert.equal(writePersonalAdmin('ownerA',sample),true);
 assert.deepEqual(readPersonalAdmin('ownerA'),{god:true,noclip:true,invisible:true,esp:true,aura:true,run:3,jump:5,swim:2,fly:2.5});
 assert.deepEqual(readPersonalAdmin('ownerB'),cleanPersonalAdmin(null));
 const invalid=cleanPersonalAdmin({god:1,noclip:'true',run:99,jump:'3',swim:-1,fly:3,owner:true});
 assert.deepEqual(invalid,cleanPersonalAdmin(null));
 writePersonalAdmin('ownerA',{...sample,god:false,aura:false});assert.equal(readPersonalAdmin('ownerA').god,false);assert.equal(readPersonalAdmin('ownerA').aura,false);
 delete globalThis.localStorage;
});

test('no-wallet preview ON restores only after same-identity owner proof; failed refresh retains intent and retries at bounded cadence',async()=>{
 let t=10,identity=1,wallet=false,reply={ok:true,owner:true},calls=0;
 const save=()=>{const i=identity;return ()=>identity===i;};
 const verify=async()=>{calls++;return reply;};
 const a=createOwnerAuraPreview({capture:save,verify,hasWallet:()=>wallet,now:()=>t});
 assert.equal(a.visible(),false);assert.equal(await a.toggle(),true);assert.equal(a.visible(),true);assert.equal(a.wanted(),true);
 const b=createOwnerAuraPreview({capture:save,verify,hasWallet:()=>wallet,now:()=>t});
 assert.equal(b.visible(),false);assert.equal(await b.restore(true),true);
 assert.equal(b.visible(),true);assert.equal(calls,2);
 t+=60000;reply={ok:false};b.tick();await new Promise(r=>setImmediate(r));
 assert.equal(b.visible(),false);assert.equal(b.wanted(),true);assert.equal(calls,3);
 for(let i=0;i<50;i++)b.tick();assert.equal(calls,3);
 t+=60000;reply={ok:true,owner:true};b.tick();await new Promise(r=>setImmediate(r));assert.equal(b.visible(),true);assert.equal(calls,4);
 wallet=true;b.tick();assert.equal(b.visible(),false);assert.equal(b.wanted(),false);
 assert.equal(await b.restore(true),false);assert.equal(calls,4);
 wallet=false;await b.restore(false);assert.equal(calls,4);assert.equal(b.visible(),false);
 identity++;assert.equal(a.visible(),false);
});

test('cannot restore from stored intent via denied, mock or stale owner reply',async()=>{
 let id=1,resolve;
 const ctrl=createOwnerAuraPreview({capture:()=>{const x=id;return()=>id===x;},hasWallet:()=>false,verify:()=>new Promise(r=>resolve=r)});
 for(const r of [{ok:false,status:403},{ok:true,owner:false},{ok:true,owner:true,mock:true}]){
  const p=ctrl.restore(true);resolve(r);assert.equal(await p,false);assert.equal(ctrl.visible(),false);
 }
 const late=ctrl.restore(true);id++;ctrl.clear();resolve({ok:true,owner:true});assert.equal(await late,false);assert.equal(ctrl.visible(),false);
 assert.equal(ctrl.wanted(),false);
});
