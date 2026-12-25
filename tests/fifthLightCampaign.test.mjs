import test from 'node:test';
import assert from 'node:assert/strict';
import {jobs,chapterFor,locate} from '../js/dock/fifthLightCampaign.js';
import {restoreFifthLight,reduceFifthLight,storyKey,storySkipKey} from '../js/dock/fifthLightLocal.js';
import {earned,cue} from '../js/dock/drownedBellScenes.js';
test('a current journal crosses Chapter One boundary without rewrites',()=>{
 const old={v:1,stage:8,accepted:true,shirt:null,cask:false,lamps:[],fort:[40,41,42]};
 const s=restoreFifthLight(old);assert.deepEqual({...s,step:undefined},{...old,step:undefined});
 const next=reduceFifthLight(s,{stage:8,op:'patrol',paid:true,spawn:43});
 assert.equal(next.stage,9);assert.equal(next.step,0);assert.equal(next.accepted,false);
 const done=restoreFifthLight({v:1,stage:9,accepted:false,shirt:null,cask:false,lamps:[],fort:[]});
 assert.deepEqual(done,next);assert.equal(earned(done).length,6);assert.equal(chapterFor(done.stage).n,'TWO');assert.equal(jobs[done.stage].id,'dispatch');
 assert.equal(storyKey('account:test'),'pfp.chapterOne.fifthLight.playable.v2.account:test');
});
test('all 21 continuation missions, wrong steps and replayed patrols remain local-only, complete reaches 30',()=>{
 let s=restoreFifthLight({v:1,stage:9,accepted:false}),steps=0;
 const scenes=[];
 const act=e=>{const prev=s;s=reduceFifthLight(s,{stage:s.stage,step:s.step,near:true,...e});const c=cue({...prev,cycle:0},{...s,cycle:0});if(c)scenes.push(c.id);return s!==prev;};
 for(let i=9;i<30;i++){
  assert.equal(s.stage,i);const job=jobs[i];assert(!s.accepted);assert(act({op:'accept'}));
  for(let n=0;n<job.steps.length;n++){
   steps++;assert.equal(s.step,n);assert(!act({op:'stamp',value:job.steps[n][3],step:n+1}));
   const value=job.steps[n][3];
   if(value==='guards'){
    assert(!act({op:'patrol',paid:true,spawn:35}));
    for(const spawn of [36,37,38]){assert(act({op:'patrol',paid:true,spawn}));if(s.stage===i)assert(!act({op:'patrol',paid:true,spawn}));}
   }else{
    assert(!act({op:'stamp',value:'__wrong__'}));assert(act({op:'stamp',value}));
   }
  }
  s=restoreFifthLight(JSON.parse(JSON.stringify(s)));
 }
 assert.equal(s.stage,30);assert.equal(s.accepted,false);assert.equal(steps,43);assert.equal(earned(s).length,25);
 assert.equal(scenes.length,19);assert.equal(chapterFor(30).n,'THREE');assert.deepEqual(Object.keys(s).sort(),['v','stage','accepted','shirt','cask','lamps','fort','step'].sort());
});
test('malformed continued saves cannot bypass step bounds or carry a previous fort count',()=>{
 assert.equal(restoreFifthLight({v:1,stage:21,accepted:true,step:99}).step,0);
 assert.deepEqual(restoreFifthLight({v:1,stage:16,accepted:true,step:0,fort:[40,36,36,37,38]}).fort,[36,37]);
 assert.deepEqual(restoreFifthLight({v:1,stage:17,accepted:true,step:0,fort:[36,37]}).fort,[]);
 assert.equal(restoreFifthLight({v:1,stage:12,accepted:false,step:2}).step,0);
 assert.deepEqual(locate({},restoreFifthLight({v:1,stage:30,accepted:false})),{});
});

test('one-time reset leaves old journals and preferences untouched, and new progress reloads',()=>{
 const scope='account:captain',oldKey='pfp.chapterOne.fifthLight.playable.v1.'+scope,legacy='pfp.chapterOne.harbor.v1.'+scope;
 const store=new Map([[oldKey,JSON.stringify({v:1,stage:3,accepted:true})],[legacy,'old mission 3'],[storySkipKey(scope),'1'],['profile','{"xp":5000,"gold":3000,"inventory":["cutlass"],"hull":2}']]);
 assert.equal(restoreFifthLight(JSON.parse(store.get(storyKey(scope))??'null')).stage,0);
 assert.equal(storySkipKey(scope),oldKey+'.skip');assert.equal(store.get(storySkipKey(scope)),'1');
 const newer={v:1,stage:1,accepted:false};store.set(storyKey(scope),JSON.stringify(newer));
 assert.equal(restoreFifthLight(JSON.parse(store.get(storyKey(scope)))).stage,1);
 assert.equal(JSON.parse(store.get(oldKey)).stage,3);assert.equal(store.get(legacy),'old mission 3');
 assert.equal(store.get('profile'),'{"xp":5000,"gold":3000,"inventory":["cutlass"],"hull":2}');
});
