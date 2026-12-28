import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {chapterKey} from '../js/dock/voyageStorage.js';
import {freshVoyage,restoreVoyage,route} from '../js/dock/voyageRules.js';
const read=f=>fs.readFileSync(new URL('../js/'+f,import.meta.url),'utf8');
const source=read('island/moneyMakers/index.js');
const chunk=(lo,hi)=>{
 const a=source.indexOf(lo),b=source.indexOf(hi,a);
 assert.ok(a>=0&&b>a);return source.slice(a,b);
};
test('Fight Night is additive in the same real local save, no new chapter reset',()=>{
 const key=chapterKey('wallet:one'),memo={...freshVoyage(),at:16,scouted:true,visited:true,kit:{work:[3,1,0,0],lens:[0,0,0,0]}};
 assert.equal(key,'pfp.chapterOne.harbor.v1.wallet:one');
 const loaded=restoreVoyage(JSON.parse(JSON.stringify(memo)));
 assert.equal(route[loaded.at][0],'lights');assert.equal(loaded.kit.work[0],3);assert.ok(loaded.visited);
});
test('actual cue source sees only real, fresh positive wave and crate receipts',async()=>{
 const W=()=>({x:2,y:1,z:4}), paid=[], legacy=[];
 let response={};
 const args={W,objectiveRewardMode:()=>false,haulPayment:null,walkerOn:()=>true,houses:null,battle:null,captureVoyage:()=>id=>paid.push(id),
  horde:{run:'existing',paid:0,rewardMode:false},api:{call:()=>response,st:{},save(){},onKill(id){legacy.push(id)}},
  say(){},why:String,gfmt:String,deviceXp:{completeHordeWave(){legacy.push('xp');return 0}},
  carry:{tier:'standard',run:'existing',to:'harbor',rewardMode:false},stopCarry(){},SITES:{buyers:{harbor:W()}},C:{CRATE:{deliverR:3},crateGold:()=>5},G:()=>1};
 const hooks=chunk('async function payWave','function endHorde')+chunk('async function deliver','function tickCrate');
 const [wave,crate]=Function(...Object.keys(args),hooks+'return [payWave,deliver]')(...Object.values(args));
 for(response of [{ok:false},{ok:true,practice:true,delta:8},{ok:true,retry:true,delta:8},{ok:true,delta:0}]){
  await wave(1,true);await crate('harbor');
 }
 assert.deepEqual(paid,[]);
 response={ok:true,delta:8};
 await wave(1,false);assert.deepEqual(paid,[]);
 await wave(1,true);await crate('harbor');assert.deepEqual(paid,['wave','haul']);assert.ok(legacy.includes('xp'));
 assert.doesNotMatch(hooks,/CustomEvent|dispatchEvent/);
});
test('guidance respects horde counts, live crate ownership/expiry, and existing cinematic readiness',()=>{
 const activity=chunk('function voyageActivity()','  return { interact');
 const drops=new Map([['expired',{x:2,z:4,until:50,mine:true}],['not-mine',{x:2,z:5,until:2000,mine:false}],['mine',{x:4,z:4,until:2000,mine:true}]]);
 const horde={on:false};
 const f=(carry)=>Function('horde','carry','W','drops','performance','hordeArena',activity+'return voyageActivity')(
   horde,carry,()=>({x:2,z:4}),drops,{now:()=>100},{centre:[25,26]});
 assert.deepEqual(f(false)(),{drop:{x:4,z:4,seconds:2}});
 assert.deepEqual(f(true)(),{});
 Object.assign(horde,{on:true,wave:1,xpWave:{expected:3,defeated:1}});
 assert.deepEqual(f(false)(),{arena:{x:25,z:26,wave:1,count:3,down:1}});
 const index=read('dock/index.js'), battle=read('onfoot/battle.js');
 assert.match(index,/offLimits:!!\([^\n]*\n[^\n]*mm\?\.voyageBusy/);
 assert.match(index,/quiet:insideSafeZoneH/);
 assert.match(battle,/voyageLine:.*line\+\.65/);
 assert.doesNotMatch(battle,/parkForFilm|voyagePlaying/);
});
