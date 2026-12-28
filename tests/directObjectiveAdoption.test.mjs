import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const src=f=>readFileSync(new URL('../js/'+f,import.meta.url),'utf8');
const receipt={ok:true,protocol:'island_objective_direct_v1',syncMode:'direct',gold:600,rev:8,owner:false};
test('actual direct eligibility preserves ordinary logged-in account and unknown identity legacy mode',()=>{
 const s=src('pvpSave.js'),a=s.indexOf('export function directObjectiveEligible('),b=s.indexOf('// An explicit authenticated',a);let user=null,wallet=null,stored=null,owner=false,group=null,frozen=false;
 const mode=()=>Function('session','acct','ls','ACCT_KEY','ownerAll','group','acctFrozen',s.slice(a,b).replace('export ','')+';return directObjectiveEligible()')(()=>wallet,()=>user,{get:()=>stored},'acct',owner,group,frozen);
 assert.equal(mode(),true);user={owner:false};stored='login';assert.equal(mode(),false);wallet={token:'wallet'};assert.equal(mode(),true);wallet=null;user=null;assert.equal(mode(),false);stored=null;owner=true;assert.equal(mode(),false);group={};assert.equal(mode(),true);frozen=true;assert.equal(mode(),null);
});
test('actual direct adoption never overwrites unrelated local gold or newer revision; owner uses group reconciliation',async()=>{
 const s=src('pvp.js'),a=s.indexOf('  async function adoptDirectObjective('),b=s.indexOf('  function serverGold(',a);const profile={rev:7},game={gold:500};let direct=0,flushed=0,mode=true;const adopt=Function('directObjectiveEligible','captureInventoryOwner','flushNow','profile','game','serverGold',s.slice(a,b)+';return adoptDirectObjective')(()=>mode,()=>()=>true,async()=>{flushed++;game.gold=650;return {ok:true,group:true}},profile,game,(g,m)=>{direct++;game.gold=g;profile.rev=m.rev});
 game.gold=520;assert.equal(await adopt(receipt,500),false);assert.equal(game.gold,520);assert.equal(direct,0);
 game.gold=500;assert.equal(await adopt(receipt,500),true);assert.equal(game.gold,600);assert.equal(direct,1);
 profile.rev=9;game.gold=700;assert.equal(await adopt(receipt,500),true);assert.equal(game.gold,700);assert.equal(direct,1);
 assert.equal(await adopt({...receipt,owner:true},500),true);assert.equal(flushed,1);assert.equal(game.gold,650);
 mode=false;assert.equal(await adopt(receipt,500),false);
});

test('actual state preflight fails closed for unknown, coalesces and requires explicit current identity OFF before legacy',async()=>{
 const s=src('pvpSave.js'),a=s.indexOf('let directState=null'),b=s.indexOf('export const accountInfo',a);let eligible=true,identity='a',now=1000,calls=0,resolve;
 const f=Function('directObjectiveEligible','equipIdentity','Date','captureInventoryOwner','session','api','deviceKey',s.slice(a,b).replaceAll('export ','')+';return {directObjectiveMode,refreshDirectObjectiveState}')(()=>eligible,()=>identity,{now:()=>now},()=>{const i=identity;return()=>i===identity},()=>null,()=>{calls++;return new Promise(r=>resolve=r)},()=>identity);
 assert.equal(f.directObjectiveMode(),null);assert.equal(f.directObjectiveMode(),null);assert.equal(calls,1);
 const p=f.refreshDirectObjectiveState();resolve({ok:true,protocol:'island_objective_direct_v1',enabled:false});assert.equal(await p,false);assert.equal(f.directObjectiveMode(),false);
 now+=60001;assert.equal(f.directObjectiveMode(),null);const q=f.refreshDirectObjectiveState();identity='b';resolve({ok:true,protocol:'island_objective_direct_v1',enabled:true});assert.equal(await q,null);assert.equal(f.directObjectiveMode(),null);const r=f.refreshDirectObjectiveState();resolve({ok:true,enabled:false});assert.equal(await r,null);assert.equal(f.directObjectiveMode(),null);const t=f.refreshDirectObjectiveState();resolve({ok:true,protocol:'island_objective_direct_v1',enabled:true});assert.equal(await t,true);assert.equal(f.directObjectiveMode(),true);eligible=false;assert.equal(f.directObjectiveMode(),false);
});
