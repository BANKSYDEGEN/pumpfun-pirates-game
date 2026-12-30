import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('actual invApi sends existing owner proof for all strict world settings; never sends proof with wallet or unrelated calls',async()=>{
 const save=src('js/pvpSave.js'),fn=save.slice(save.indexOf('export async function invApi('),save.indexOf('\n}',save.indexOf('export async function invApi('))+2).replace('export async','async');
 let sessionState=null,account={owner:true,token:'synthetic-account-token-not-real'},wire=[],current=true;
 const factory=Function('PVP_FN_URL','captureInventoryOwner','ownerReady','session','acct','deviceKey','api','directObjectiveEligible','signalProgressRefresh','return '+fn);
 const api=factory('test',()=>()=>current,Promise.resolve(),()=>sessionState,()=>account,()=> 'fixture-dk',async(action,body)=>{wire.push({action,body});return{ok:true};},()=>true,()=>{});
 for(const key of ['!crew_ashore','!pop_density_land','!pop_density_residents','!pop_density_marine','!hud_minimap']){
  await api('admin_world_put',{expectedAt:'fixture',set:{[key]:{enabled:false}}});assert.equal(wire.at(-1).body.acct,account.token);assert.equal(wire.at(-1).body.dk,'fixture-dk');assert.equal(wire.at(-1).body.expectedAt,'fixture');
 }
 await api('admin_world_put',{set:{'!env':{mode:'auto'}}});assert.equal(wire.at(-1).body.acct,undefined);
 sessionState={token:'synthetic-wallet-token-not-real'};
 await api('admin_world_put',{set:{'!crew_ashore':{enabled:false}}});assert.equal(wire.at(-1).body.token,sessionState.token);assert.equal(wire.at(-1).body.acct,undefined);assert.equal(wire.at(-1).body.dk,undefined);
 sessionState=null;account=null;await api('admin_world_put',{set:{'!crew_ashore':{enabled:false}}});assert.equal(wire.at(-1).body.acct,undefined);
 current=false;const count=wire.length;assert.equal((await api('admin_world_put',{set:{'!crew_ashore':{enabled:false}}})).error,'identity_changed');assert.equal(wire.length,count);
});
test('actual toggle refreshes CAS before write, keeps clicked value and gives meaningful feedback',async()=>{
 const s=src('js/adminWorld.js');const fn=s.slice(s.indexOf('  async function toggleCrewAshore()'),s.indexOf('  async function togglePopulation('));
 const g={worldCrewAshore:true},st={at:'old',world:{}},state={busy:false,msg:''};let calls=[],fetches=0,mode='ok';
 const api=Function('game','st','CREW_ASHORE_ID','isOwner','fetchWorld','call','newer','send','state','let crewAshoreReady=true,crewAshoreBusy=false,crewAshoreMessage="";function paintCrewAshore(){state.busy=crewAshoreBusy;state.msg=crewAshoreMessage;}'+fn+';return toggleCrewAshore;')(
 g,st,'!crew_ashore',()=>true,async()=>{fetches++;st.at='fresh';return{ok:true,crewAshoreV1:true};},async(action,body)=>{calls.push(body);return mode==='ok'?{ok:true,world:{'!crew_ashore':{enabled:body.set['!crew_ashore'].enabled}},at:'written'}:{ok:false,status:403};},()=>true,()=>{},state);
 await api();assert.equal(calls[0].expectedAt,'fresh');assert.equal(calls[0].set['!crew_ashore'].enabled,false);assert.equal(g.worldCrewAshore,false);assert.equal(state.busy,false);
 mode='fail';await api();assert.match(state.msg,/Owner session required/);assert.equal(g.worldCrewAshore,false);assert.equal(state.busy,false);assert.equal(fetches,3);
});
