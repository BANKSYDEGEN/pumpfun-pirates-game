import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chapter2Jobs,chapter2Stations,locateChapter2,reduceChapter2} from '../js/dock/powderTrailPlayable.js';
import {PATROL_SITES} from '../js/dock/pillySites.js';
import {captureVoyage,receiveVoyage} from '../js/dock/voyageEvents.js';
const empty=stage=>({v:1,stage,accepted:false,shirt:null,cask:false,lamps:[],fort:[],step:0});
const context=()=>({world:{footInteract:[],ground:()=>25},walker:{w:{active:true,x:0,y:0,z:0}},layout:{FM:{SKULL:{y:110.15}}},foot:()=>true,battle:{me:{}}});
function stand(ctx,key){const [,x,z,y]=chapter2Stations[key];Object.assign(ctx.walker.w,{x,z,y:y??ctx.world.ground(x,z)});}
test('authored Chapter II sequence extends 9–20, with the exact 12 contacts, 25 objectives and no monetary/gear claims',()=>{
 assert.deepEqual(chapter2Jobs.map(j=>j.id),['dispatch','ring','battery','watch','falls','relay','descent','intercept','thorn','wing','sight','chart']);
 assert.deepEqual(chapter2Jobs.map(j=>j.at),['pier','exchange','hill','castle','blue','red','yellow','exit','stairs','roof','armory','trader']);
 assert.deepEqual(chapter2Jobs.map(j=>j.steps.length),[1,2,3,2,3,2,3,1,3,1,2,2]);
 assert.equal(chapter2Jobs.reduce((n,j)=>n+j.steps.length,0),25);
 assert.equal(chapter2Jobs.reduce((n,j)=>n+j.xp,0),25000);
 assert.equal(chapter2Jobs.reduce((n,j)=>n+j.booty,0),1800);
 for(const j of chapter2Jobs){
  assert.equal(j.place,chapter2Stations[j.at][0]);
  for(const [key,action,task,value,answers] of j.steps){
   assert.ok(chapter2Stations[key]); assert.ok(action&&task&&value);
   if(answers)assert.equal(answers.filter(([v])=>v===value).length,1);
  }
 }
 assert.match(chapter2Jobs[1].steps[1][2],/search needs no wave or payment/);
 assert.match(chapter2Jobs[9].steps[0][2],/free voucher is pending/);
 assert.match(chapter2Jobs[10].steps[1][2],/No purchase or item grant/);
});
test('every authored contact and objective is altitude gated, only on supported foot contact, never through another floor',()=>{
 const ctx=context(),w=ctx.walker.w;
 for(const [i,j] of chapter2Jobs.entries()){
  for(const [step,key] of [[-1,j.at],...j.steps.map(([key],i)=>[i,key])]){
   const s={...empty(9+i),accepted:step>=0,step:Math.max(0,step)}
   stand(ctx,key);const at=locateChapter2(ctx,s);
   assert.equal(at.key,key);assert.ok(at.close,key);assert.ok(at.label&&at.task);
   const old=w.y;w.y+=5;assert.equal(locateChapter2(ctx,s).close,false,key+' above');w.y=old-5;assert.equal(locateChapter2(ctx,s).close,false,key+' below');w.y=old;
   for(const k of ['air','swim','ride','rest','down']){w[k]=true;assert.equal(locateChapter2(ctx,s).close,false,key+' '+k);delete w[k]}
   for(const k of ['air','swim']){w.body={[k]:true};assert.equal(locateChapter2(ctx,s).close,false,key+' body '+k);delete w.body}
   assert.equal(locateChapter2({...ctx,foot:()=>false},s).close,false);
   ctx.battle.me.down=true;assert.equal(locateChapter2(ctx,s).close,false);delete ctx.battle.me.down;
   w.x+=at.radius+.01;assert.equal(locateChapter2(ctx,s).close,false,key+' out of range');
  }
 }
 assert.deepEqual(locateChapter2(ctx,empty(8)),{});assert.deepEqual(locateChapter2(ctx,empty(21)),{});
 assert.deepEqual(locateChapter2(ctx,{...empty(9),accepted:true,step:9}),{});
});
test('walkthrough of all 12 jobs, wrong/missing/offsite/stale actions rejected; only distinct paid Thornwatch receipts count',()=>{
 let s=empty(9),advanceCalls=0;
 const ctx=context();
 const reduce=(e)=>reduceChapter2(s,{stage:s.stage,...e},()=>{advanceCalls++;return empty(s.stage+1)});
 for(const j of chapter2Jobs){
  stand(ctx,j.at);let at=locateChapter2(ctx,s);assert.equal(at.op,'accept');assert.ok(at.close);
  assert.equal(reduce({op:'accept',near:false}),s);assert.equal(reduce({op:'accept',near:true,stage:s.stage-1}),s);
  s=reduce({op:'accept',near:true});assert.ok(s.accepted);assert.equal(s.step,0);
  for(const [i,[key,,,value]] of j.steps.entries()){
   assert.equal(s.step,i);stand(ctx,key);at=locateChapter2(ctx,s);
   assert.equal(at.value,value);assert.ok(at.close,key);assert.equal(reduce({op:'accept',near:true}),s);
   assert.equal(reduce({op:'stamp',near:true,value:'wrong'}),s);
   assert.equal(reduce({op:'stamp',near:false,value}),s);
   assert.equal(reduce({op:'stamp',near:true,value,stage:s.stage-1}),s);
   if(value==='guards'){
    assert.equal(s.stage,16);assert.equal(at.op,null);assert.equal(reduce({op:'stamp',near:true,value:'guards',paid:true}),s);
    const camp=PATROL_SITES.find(p=>p.label==='Thornwatch Approach');assert.equal(camp.firstId,36);
    assert.deepEqual(camp.home,[215,125]);assert.deepEqual(chapter2Stations.camp.slice(1,3),[1105,275]);
    for(const spawn of [null,'36',35,40,41])assert.equal(reduce({op:'patrol',paid:true,spawn}),s);
    assert.equal(reduce({op:'patrol',paid:false,spawn:36}),s);
    s=reduce({op:'patrol',paid:true,spawn:39});assert.deepEqual(s.fort,[39]);assert.equal(reduce({op:'patrol',paid:true,spawn:39}),s);
    s=reduce({op:'patrol',paid:true,spawn:36});assert.deepEqual(s.fort,[39,36]);assert.equal(s.stage,16);
    s=reduce({op:'patrol',paid:true,spawn:38});assert.equal(s.stage,17);assert.deepEqual(s.fort,[]);
   }else{
    assert.equal(at.op,'stamp');const oldStage=s.stage;s=reduce({op:'stamp',near:true,value});
    assert.equal(s.stage,oldStage+(i===j.steps.length-1?1:0));
   }
  }
  assert.equal(s.accepted,false);assert.equal(s.step,0);
 }
 assert.equal(s.stage,21);assert.equal(advanceCalls,12);assert.deepEqual(s,empty(21));
 assert.equal(reduce({op:'accept',near:true}),s);
});
test('existing voyage paid callback capture cannot replay across owner, stage or acceptance; confirmed distinct hooks used',()=>{
 let s={...empty(16),accepted:true},owner='first',updates=0;
 const unsub=receiveVoyage((action,detail)=>{
  const old=s;s=reduceChapter2(s,{stage:s.stage,op:action,paid:true,spawn:detail.spawn},()=>empty(s.stage+1));if(old!==s)updates++;
 },()=>owner+'|'+s.stage+'|'+s.accepted);
 try{
  const stale=captureVoyage();owner='second';stale('patrol',{spawn:36});assert.equal(updates,0);
  const late=captureVoyage();s={...empty(16),accepted:false};late('patrol',{spawn:36});assert.equal(updates,0);
  s={...empty(16),accepted:true}; const paid=captureVoyage();paid('patrol',{spawn:36});paid('patrol',{spawn:36});paid('patrol',{spawn:37});assert.equal(updates,2);assert.equal(s.stage,16);
  paid('patrol',{spawn:38});assert.equal(s.stage,17);paid('patrol',{spawn:39});assert.equal(updates,3);
 }finally{unsub()}
});

test('Coliseum accepts either the correct on-foot stamp or one actual paid Horde wave after ticket, not earlier/stale/duplicate',()=>{
 const initial={...empty(10),accepted:true,step:0};
 let s=initial, advances=0;
 const apply=e=>reduceChapter2(s,{stage:s.stage,...e},()=>{advances++;return empty(s.stage+1)});
 const paid={op:'wave',paid:true,step:1};
 assert.equal(apply(paid),s);
 s=apply({op:'stamp',near:true,value:'ticket'});assert.equal(s.step,1);
 assert.equal(apply({...paid,stage:9}),s);assert.equal(apply({...paid,stage:11}),s);
 for(const step of [undefined,0,2,'1'])assert.equal(apply({...paid,step}),s);
 assert.equal(apply({...paid,paid:false}),s);assert.equal(apply({...paid,paid:1}),s);
 const before=s;s=apply(paid);assert.equal(s.stage,11);assert.equal(advances,1);
 assert.equal(apply({...paid,stage:10}),s);assert.equal(apply(paid),s);assert.equal(advances,1);
 s=before;assert.equal(apply({op:'stamp',near:true,value:'wrong'}),s);
 s=apply({op:'stamp',near:true,value:'oars'});assert.equal(s.stage,11);assert.equal(advances,2);
});
