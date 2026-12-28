import assert from 'node:assert/strict';
import {fakeDom} from './helpers/fakeDom.mjs';
const D=fakeDom({host:'game.pumpfunpirates.com',search:'?banksy=1'});
let allow=true,raf,confirmation=false;const calls=[],storage=new Map();
globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
globalThis.requestAnimationFrame=f=>{raf=f;return 1;};globalThis.__ownerHint=true;globalThis.__adminIdentity='A';globalThis.__adminScope='A';
const pid='dev:'+'a'.repeat(24),me='dev:'+'b'.repeat(24),net='abcde1234567',epoch='2026-12-28T00:00:00Z';
let active=false,revision=0;
globalThis.confirm=t=>{assert.match(t,/Canonical Captain/);return confirmation;};
globalThis.__invApi=async(a,b)=>{
 calls.push([a,b]);
 if(a==='admin_status')return {ok:true,owner:allow};
 if(a==='admin_players')return {ok:true,me,players:[{net,pid,name:'Peer-claimed name',room:'Harbor #1',mode:'sea'}]};
 if(a==='admin_account_online_moderation_v1'){
  if(!allow)return {ok:false,status:403};
  if(b.op==='list')return {ok:true,bans:active?[{target:pid,name:'Canonical Captain',revision,accountEpoch:epoch}]:[]};
  if(b.op==='inspect_roster'||b.op==='inspect')return {ok:true,target:pid,selected:b.target,name:'Canonical Captain',active,revision,accountEpoch:epoch};
  if(b.op==='set'){assert.equal(b.target,pid);assert.equal(b.expected,revision);assert.equal(b.accountEpoch,epoch);active=b.active;revision++;return{ok:true,target:pid,active,revision,accountEpoch:epoch};}
 }
 return {ok:false};
};
const {initAdminMenu}=await import('../js/adminMenu.js');
const game={state:'playing'};const menu=initAdminMenu({dock:()=>({on:true}),pvp:()=>({where:'harbor',spectating:false}),game});
const wait=()=>new Promise(r=>setImmediate(r));const settle=async()=>{await wait();await wait();await wait();};
await settle();raf();await settle();assert.equal(menu.owner,true);menu.setOpen(true);await menu.refreshServer();await settle();
const p=D.doc.getElementById('pfp-admin');const list=p.querySelector('[data-ban-list]');
const click=(a,account)=>p.dispatch('click',{target:{closest:s=>s==='button'?{dataset:{a,account},closest:(sel)=>sel==='.pl'?{dataset:{net}}:null}:null}});
assert.match(p.innerHTML,/Banned accounts/);
click('ban-inspect');await settle();assert.equal(active,false);assert.equal(calls.filter(x=>x[1]?.op==='set').length,0);
confirmation=true;click('ban-inspect');await settle();assert.equal(active,true);assert.equal(calls.filter(x=>x[1]?.op==='set').length,1);
click('ban-remove',pid);await settle();assert.equal(active,false);assert.equal(revision,2);
allow=false;globalThis.__adminIdentity='B';globalThis.__adminScope='B';for(const fn of D.win.ls['pfp-xp-identity'])fn({});raf();await settle();assert.equal(menu.owner,false);
click('ban-inspect');await settle();assert.equal(active,false);assert.equal(calls.filter(x=>x[1]?.op==='set').length,2);
console.log('Real initAdminMenu + fake DOM owner click through actual inspect, cancel, explicit account ban, unban, identity loss no mutation. Synthetic only.');process.exit(0);
