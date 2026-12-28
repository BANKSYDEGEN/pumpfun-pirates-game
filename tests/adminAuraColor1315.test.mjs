import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createOwnerAuraPreview,AURA_COLORS} from '../js/collectionAuthority.js';
import {cleanPersonalAdmin,readPersonalAdmin,writePersonalAdmin} from '../js/adminState.js';
const cwd=fileURLToPath(new URL('..',import.meta.url));
test('every preset is scoped personal intent, invalid colors never persist or grant proof',async()=>{
 const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 let id='A',wallet=false,reply={ok:true,owner:true};
 const a=createOwnerAuraPreview({capture:()=>{const i=id;return()=>id===i;},verify:async()=>reply,hasWallet:()=>wallet});
 for(const key of Object.keys(AURA_COLORS)){
  assert.equal(a.setColor(key),true); assert.equal(a.color(),key);
  assert.equal(a.visible(),false);
  assert.equal(writePersonalAdmin('A',{aura:true,auraColor:key,god:true}),true);
  assert.equal(readPersonalAdmin('A').auraColor,key);assert.equal(readPersonalAdmin('A').god,true);
  assert.equal(readPersonalAdmin('B').auraColor,undefined);
 }
 for(const bad of ['__proto__','constructor','red',null,5]){
  assert.equal(a.setColor(bad),false);assert.equal(cleanPersonalAdmin({auraColor:bad}).auraColor,undefined);
 }
 assert.equal(await a.restore(true),true);assert.equal(a.color(),'pearl');assert.equal(a.visible(),true);
 id='B';assert.equal(a.visible(),false);a.clear();assert.equal(a.color(),'gold');reply={ok:false,status:403};
 a.setColor('ember');assert.equal(await a.restore(true),false);assert.equal(a.visible(),false);
 wallet=true;assert.equal(a.setColor('tide'),false);assert.equal(await a.restore(true),false);
 delete globalThis.localStorage;
});
test('real admin color button handles owner verification and scoped preference, including verified wallet holder',()=>{
 const code=String.raw`
 import assert from 'node:assert/strict';
 import {fakeDom} from './tests/helpers/fakeDom.mjs';
 const D=fakeDom({host:'game.pumpfunpirates.com',search:'?banksy=1'});
 const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 let allow=false,raf;globalThis.requestAnimationFrame=f=>{raf=f;return 1;};
 globalThis.__ownerHint=true;globalThis.__adminIdentity='A';globalThis.__adminScope='A';
 globalThis.__invApi=async a=>a==='admin_status'?{ok:true,owner:allow}:{ok:false};
 const {createOwnerAuraPreview,AURA_COLORS,auraPreference,auraProof,rememberSignedAura,clearAuraProof}=await import('./js/collectionAuthority.js');
 const {readPersonalAdmin}=await import('./js/adminState.js');
 const a=globalThis.__testAura=createOwnerAuraPreview({capture:()=>{const i=globalThis.__adminIdentity;return()=>i===globalThis.__adminIdentity;},hasWallet:()=>!!globalThis.__testWallet,allowLinkedPreview:()=>!!globalThis.__testWallet&&auraProof(globalThis.__testWallet)!=='held',verify:()=>globalThis.__invApi('admin_status')});
 const {initAdminMenu}=await import('./js/adminMenu.js');
 const game={state:'playing'};
 const menu=initAdminMenu({dock:()=>({on:true}),pvp:()=>({where:'harbor',spectating:false}),game});
 const wait=()=>new Promise(r=>setImmediate(r));const settle=async()=>{await wait();await wait();};
 const identity=async(id,scope,ok,wallet='')=>{globalThis.__adminIdentity=id;globalThis.__adminScope=scope;globalThis.__testWallet=wallet;allow=ok;a.clear();for(const fn of D.win.ls['pfp-xp-identity'])fn({});await settle();};
 await settle();assert.equal(menu.owner,false);D.key('F8');assert.equal(menu.open,false);assert.equal(D.doc.getElementById('pfp-admin'),null);
 await identity('A2','A',true);raf();await settle();assert.equal(menu.owner,true);menu.setOpen(true);
 const p=D.doc.getElementById('pfp-admin');assert.ok(p.innerHTML.includes('AURA COLOR'));
 for(const key of Object.keys(AURA_COLORS))assert.ok(p.innerHTML.includes('data-color="'+key+'"'));
 const click=(action,color)=>p.dispatch('click',{target:{closest:s=>s==='button'?{dataset:{a:action,color},closest:()=>null}:null}});
 click('self-aura-color','violet');await settle();assert.equal(readPersonalAdmin('A').auraColor,'violet');assert.equal(a.visible(),false);
 click('self-aura-color','__proto__');await settle();assert.equal(readPersonalAdmin('A').auraColor,'violet');
 click('self-aura');await settle();assert.equal(readPersonalAdmin('A').aura,true);assert.equal(a.visible(),true);assert.equal(a.color(),'violet');
 click('self-aura-color','tide');await settle();assert.equal(a.color(),'tide');
 click('self-aura');await settle();assert.equal(a.visible(),false);assert.equal(readPersonalAdmin('A').auraColor,'tide');
 click('self-aura');await settle();assert.equal(a.visible(),true);assert.equal(a.color(),'tide');
 await identity('B','B',false);raf();await settle();assert.equal(menu.owner,false);assert.equal(a.visible(),false);click('self-aura-color','ember');assert.equal(readPersonalAdmin('B').auraColor,undefined);
 await identity('A3','A',true);raf();await settle();assert.equal(a.visible(),true);assert.equal(a.color(),'tide');
 const wallet='A'.repeat(32);await identity('A4','A_wallet',true,wallet);raf();await settle();menu.setOpen(true);
 click('self-aura-color','violet');assert.equal(auraPreference(wallet,{owner:true}).color,'gold');assert.equal(a.visible(),false);assert.equal(readPersonalAdmin('A_wallet').auraColor,'violet');
 click('self-aura');await settle();assert.equal(a.visible(),true);assert.equal(a.color(),'violet');
 rememberSignedAura(wallet,{nftChecked:true,nftHolder:true});a.tick();click('self-aura-color','pearl');
 assert.equal(auraPreference(wallet,{owner:true}).color,'pearl');assert.equal(a.visible(),false);assert.equal(readPersonalAdmin('A').auraColor,'tide');
 clearAuraProof();click('self-aura-color','ember');assert.equal(auraPreference(wallet,{owner:true}).color,'pearl');assert.equal(readPersonalAdmin('A_wallet').auraColor,'ember');
 console.log('real admin menu owner-gated color, persistence, stale identity and wallet proof verified');process.exit(0);
 `;
 const out=execFileSync(process.execPath,['--import','./tests/helpers/adminRegister.mjs','--input-type=module','-e',code],{cwd,encoding:'utf8'});
 assert.match(out,/real admin menu owner-gated color/);
});
