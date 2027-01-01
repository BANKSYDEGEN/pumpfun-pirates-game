import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {continuousLevel,levelFloorXp,XP_TRANSPORT_MAX} from '../js/xpCurve.js';
import {continuousLevel as edgeCurve,levelFloorXp as edgeFloor} from '../supabase/functions/pvp/xpCurve.mjs';
import {xpAction,sanitizeBoardRows} from '../supabase/functions/pvp/xp.ts';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('exact legacy curve and uncapped, increasingly hard levels, client/Edge parity',()=>{
 let sum=0,last=0;
 for(let i=0;i<1000;i++){
  const floor=levelFloorXp(i+1);
  assert.equal(floor,sum);assert.equal(edgeFloor(i+1),sum);
  const cost=25*Math.round((100+45*i+2*i*i)/25);
  assert.ok(cost>last);last=cost;sum+=cost;
  assert.deepEqual(continuousLevel(floor),edgeCurve(floor));
  assert.equal(continuousLevel(floor).level,i+1);
  assert.equal(continuousLevel(sum-1).level,i+1);
 }
 assert.equal(levelFloorXp(50),133875);assert.equal(levelFloorXp(51),140975);
 assert.equal(levelFloorXp(100),865300);
 const upper=continuousLevel(XP_TRANSPORT_MAX);
 assert.equal(upper.level,238163);assert.equal(upper.isMaxLevel,false);assert.ok(upper.nextCost>0);assert.ok(Number.isSafeInteger(upper.toNextLevelXp));
});
test('authoritative XP projection for all types, historical lifetime restores credit; cached prestige refuses without RPC',async()=>{
 const ids=['dev:'+'a'.repeat(24),'dev:'+'b'.repeat(24),'wallet:'+'C'.repeat(32),'dev:'+'d'.repeat(24)];
 for(const [i,pid] of ids.entries()){
  const historic=i===1||i===3,s=historic?{cycle_xp:250,lifetime_xp:134125,prestige:1,skeleton_unlocked:true,silver_aura_eligible:true}:{cycle_xp:140975,lifetime_xp:140975,prestige:0};
  const calls=[];
  const ctx={xpEnabled:true,whoAmI:async b=>b.valid?{pid,raw:pid,owner:i===3,wallet:pid.startsWith('wallet:')?pid.slice(7):null}:null,json:(status,body)=>({status,body}),db:{rpc:async(name,args)=>{calls.push({name,args});return {data:{ok:true,...s,revision:7,kills:3,deaths:1}};}}};
  const progress=await xpAction(ctx,'player_progress',{valid:true,board:false});
  assert.equal(progress.body.level,historic?50:51);assert.equal(progress.body.progressionMode,'continuous');
  assert.equal(progress.body.progressionXp,s.lifetime_xp);assert.equal(progress.body.cycleXp,s.cycle_xp);assert.equal(progress.body.lifetimeXp,s.lifetime_xp);assert.equal(progress.body.revision,7);
  assert.equal(progress.body.skeletonUnlocked,historic);assert.equal(progress.body.silverAuraEligible,historic);
  const old=await xpAction(ctx,'player_prestige',{valid:true,confirm:true,expectedRevision:7});
  assert.deepEqual(old,{status:409,body:{ok:false,error:'prestige_retired'}});assert.equal(calls.length,1);
  const guest=await xpAction(ctx,'player_prestige',{});assert.equal(guest.status,401);
  const row=sanitizeBoardRows([{...s,name:'pirate'}])[0];assert.equal(row.level,progress.body.level);assert.equal(row.lifetimeXp,s.lifetime_xp);
 }
});
test('offline XP receipt ledger crosses prior level 50 cap without account merging or replays',async()=>{
 const src=read('../js/deviceXp.js').replace("import { ON_PORTAL } from './config.js';","const ON_PORTAL=false;").replace("'./xpCurve.js'",JSON.stringify(new URL('../js/xpCurve.js',import.meta.url).href));
 const {createDeviceXp,DEVICE_XP_PREFIX}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 const m=new Map([[DEVICE_XP_PREFIX+'wave:practice_run_01','1500']]); // invalid run id below is ignored
 const storage={get length(){return m.size;},key:i=>[...m.keys()][i]||null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
 const run='practice123456';
 // Actual persisted existing-format wave receipt; local-only data never leaves this store.
 m.set(DEVICE_XP_PREFIX+'wave:'+run,'1500');const ledger=createDeviceXp({enabled:true,storage:()=>storage});
 const before=ledger.status();assert.ok(before.xp>133875);assert.ok(before.level>50);assert.equal(ledger.completeStormWave(run,1500),0);
 assert.equal(ledger.completeStormWave(run,1501),95);assert.equal(ledger.status().xp,before.xp+95);
 assert.equal(ledger.completeStormWave(run,1501),0);assert.equal(createDeviceXp({enabled:true,storage:()=>storage}).status().xp,before.xp+95);
});
test('HUD validates exact authoritative curve; no prestige action or local account reward',async()=>{
 const src=read('../js/accountProgressHud.js').replace("import { readPlayerProgress } from './pvpSave.js';","const readPlayerProgress=async()=>null;").replace("import { prestigeAuraEligible } from './dock/prestigeAura.js';","const prestigeAuraEligible=()=>false;").replace("'./xpCurve.js'",JSON.stringify(new URL('../js/xpCurve.js',import.meta.url).href));
 const {progression,accountLevel}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 const p={ok:true,enabled:true,level:51,lifetimeXp:140975,cycleXp:140975,progressionXp:140975,progressionMode:'continuous',nextLevelXp:levelFloorXp(52),prestige:0};
 assert.equal(accountLevel(p),51);assert.equal(progression(p).goal,levelFloorXp(52)-levelFloorXp(51));assert.equal(progression(p).value,0);
 assert.equal(progression({...p,nextLevelXp:0}).goal,0);assert.equal(progression({...p,progressionMode:undefined}).goal,0);
 const profile=read('../js/uiProfile.js');assert.doesNotMatch(profile,/<button[^>]+data-prestige-(?:open|apply)/);
 assert.match(profile,/Device practice only/);assert.match(read('../js/pvpSave.js'),/return \{ok:false,error:'prestige_retired'\}/);
 assert.doesNotMatch(read('../supabase/functions/pvp/index.ts'),/rpc\("pvp_campaign_prestige"/);
});
