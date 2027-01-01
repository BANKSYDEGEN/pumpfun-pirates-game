import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {route,prompt,freshVoyage,missionGivers} from '../js/dock/voyageRules.js';
import {jobs,locate} from '../js/dock/fifthLightRoute.js';
import {scenes} from '../js/dock/fifthLightScenes.js';
import {filmText} from '../js/dock/harborFilms.js';
import {EMBER,WATCH} from '../js/island/areas/southSites.js';

test('both voyage stages use the current Blacksmith name and retain the original interaction id',()=>{
  for (const id of ['signal','report']) {
    const at=route.findIndex(row=>row[0]===id);
    assert.equal(route[at][3], 'cape_ember');
    const [title,desc]=prompt({...freshVoyage(),at});
    assert.equal(title,'Silas Wick · Blacksmith');
    assert.match(desc,/outside|outdoor/);
    assert.match(desc,/east side of the Blacksmith/);
  }
  assert.equal(missionGivers.lights[1],'cape_ember');
  assert.match(scenes.find(x=>x.id==='rum').lines[1],/Blacksmith.*Doubloon Trail/);
  assert.match(filmText.gillB[1],/Blacksmith.*Doubloon Trail/);
});

test('Fifth Light goal follows the registered outdoor prompt and glow follows the actual Silas',()=>{
  const toHarbor=(x,z)=>[x+890,z+150];
  const qxy=toHarbor(EMBER.x+EMBER.entry[0],EMBER.z+EMBER.entry[1]);
  const goal={id:EMBER.id,x:qxy[0],z:qxy[1],y:EMBER.y,r:1.82};
  const w={x:goal.x,y:goal.y,z:goal.z,active:true,body:{}};
  const ctx={world:{footInteract:[goal],ground:()=>EMBER.y},layout:{interact:[],footToHarbor:toHarbor,CO:{t2w:()=>[0,0]}},walker:{w},hero:()=>w,foot:()=>true,battle:{me:{}},mooredBerth:()=>null,crate:()=>null,activity:()=>({})};
  const stage=jobs.findIndex(j=>j.id==='lights');
  const loc=locate(ctx,{stage,accepted:false});
  assert.equal(loc.job.at,'cape_ember');assert.equal(loc.job.place,'Blacksmith · signal station');assert.equal(loc.goal,goal);assert.equal(loc.close,true);
  const [x,z]=toHarbor(EMBER.x+WATCH.x,EMBER.z+WATCH.z);
  assert.deepEqual(loc.glow,{x,z});
  w.x=1022;w.z=666;assert.equal(locate(ctx,{stage,accepted:false}).close,false);
});

test('forge and signal labels match the map, not the former camp',()=>{
  for(const p of ['js/inventory/forgeDialog.js','js/island/areas/coastPanel.js']){
    const src=readFileSync(new URL('../'+p,import.meta.url),'utf8');
    assert.match(src,/Blacksmith/);
    assert.doesNotMatch(src,/Cape Ember|Camp Ember|CAPE EMBER/);
  }
});

test('all twelve existing localizations retain the prior labels and add the new ones',async()=>{
  for(const lang of ['de','es','fr','id','it','ja','ko','pt-BR','ru','tr','zh-Hans','zh-Hant']){
    const {default:words}=await import('../js/languages/'+lang+'.js');
    const dict=new Map(words);
    for(const key of ['silas wick · cape ember','silas wick · blacksmith','blacksmith · signal station'])assert.ok(dict.get(key),lang+': '+key);
  }
});
