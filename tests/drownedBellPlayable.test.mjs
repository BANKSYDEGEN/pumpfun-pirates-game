import test from 'node:test';
import A from 'node:assert/strict';
import {chapter3Jobs,stations,locateChapter3,reduceChapter3} from '../js/dock/drownedBellPlayable.js';
import {createJungleRun,JUNGLE_RUN} from '../js/island/areas/jungleRun.js';
import {DEEP_TREASURE_SITES,chestXZ} from '../js/dock/deepTreasure.js';
const state=(stage=21,accepted=false,step=0)=>({v:1,stage,accepted,shirt:null,cask:false,lamps:[],fort:[],step});
const context=()=>{const w={active:true,x:0,y:0,z:0,body:{}},ship={x:0,z:0,alive:true,sinking:false};let sea=false,ready=false;return {w,ship,ctx:{world:{footInteract:[],ground:()=>10},walker:{w},hero:()=>ship,foot:()=>!sea,atSea:()=>sea,ruinsReady:()=>ready,battle:{me:{}},mooredBerth:()=>({id:'B10'})},setSea:s=>sea=s,setReady:x=>ready=x}};
const keys=s=>Object.keys(s).sort();
const seaKeys=new Set(['falseWest','falseNorth','haven']);
function place(f,key){const [,x,z,y]=stations[key];f.setSea(seaKeys.has(key));Object.assign(f.w,{x,y:y??10,z});Object.assign(f.ship,{x,z});}
test('all nine authored Chapter Three stages, exact local events and no economy state',()=>{
 A.deepEqual(chapter3Jobs.map(j=>j.id),['heirloom','temple','kit','line','echo','leak','screen','rescue','family']);
 A.deepEqual(chapter3Jobs.map(j=>j.stage),[21,22,23,24,25,26,27,28,29]);A.equal(chapter3Jobs.reduce((a,j)=>a+j.xp,0),26950);A.equal(chapter3Jobs.reduce((a,j)=>a+j.booty,0),1925);
 let s=state(),advanceCalls=0;const f=context();f.setReady(true);
 const go=e=>reduceChapter3(s,e,()=>{advanceCalls++;return state(s.stage+1)});
 for(const j of chapter3Jobs){
  place(f,j.at);const p=locateChapter3(f.ctx,s);A.equal(p.op,'accept');A.equal(p.label,j.name);A.equal(p.job,j);A.ok(p.close);
  A.equal(go({stage:s.stage,op:'stamp',near:true,value:j.steps[0][3]}),s);A.equal(go({stage:s.stage,op:'accept',near:false}),s);A.equal(go({stage:s.stage+1,op:'accept',near:true}),s);
  s=go({stage:s.stage,op:'accept',near:true});A.equal(s.accepted,true);A.equal(go({stage:s.stage,op:'accept',near:true}),s);
  for(const [n,[key,_,__,correct,options]] of j.steps.entries()){
   place(f,key);A.equal(s.step,n);const p=locateChapter3(f.ctx,s);A.ok(p.close,key);A.equal(p.value,correct);A.equal(p.op,'stamp');A.equal(p.key,key);A.equal(p.sea,seaKeys.has(key));
   if(options)for(const [wrong] of options.filter(([v])=>v!==correct))A.equal(go({stage:s.stage,op:p.op,near:true,value:wrong}),s);
   for(const e of [{stage:s.stage+1,op:p.op,near:true,value:correct},{stage:s.stage,op:p.op,near:false,value:correct},{stage:s.stage,op:p.op,near:true,value:'foreign'},{stage:s.stage,op:'patrol',near:true,paid:true,spawn:42},{stage:s.stage,op:'fish',near:true,paid:true},{stage:s.stage,op:'sunk',near:true,paid:true}])A.equal(go(e),s);
   const old=s;s=go({stage:s.stage,op:p.op,near:true,value:correct});A.notEqual(s,old);A.deepEqual(keys(s),keys(state()));A.equal(go({stage:old.stage,op:p.op,near:true,value:correct}),s,'old replay exact same step cannot advance');
   s=JSON.parse(JSON.stringify(s));
  }
 }
 A.equal(s.stage,30);A.equal(advanceCalls,9);A.deepEqual(locateChapter3(f.ctx,s),{});
 A.equal(reduceChapter3(s,{stage:30,op:'stamp',near:true,value:'answer'},()=>A.fail()),s);
});
test('physical location, altitude, ship mode, trap gate, bar, and malformed story rejection',()=>{
 const f=context();f.setReady(true);
 for(const j of chapter3Jobs)for(const [i,[key]] of [[j.at],...j.steps].entries()){
  const s=state(j.stage,i>0,Math.max(0,i-1));place(f,key);A.ok(locateChapter3(f.ctx,s).close,key);
  f.ctx.battle.me.down=1;A.equal(locateChapter3(f.ctx,s).close,false);f.ctx.battle.me.down=0;
  if(seaKeys.has(key)){
   f.setSea(false);A.equal(locateChapter3(f.ctx,s).close,false);f.setSea(true);
   f.ship.alive=false;A.equal(locateChapter3(f.ctx,s).close,false);f.ship.alive=true;f.ship.sinking=true;A.equal(locateChapter3(f.ctx,s).close,false);f.ship.sinking=false;
   f.ship.x+=44.1;A.equal(locateChapter3(f.ctx,s).close,false);
  }else{
   for(const k of ['air','swim','ride','rest']){f.w[k]=true;A.equal(locateChapter3(f.ctx,s).close,false);f.w[k]=false;}
   for(const k of ['air','swim']){f.w.body[k]=true;A.equal(locateChapter3(f.ctx,s).close,false);f.w.body[k]=false;}
   f.w.active=false;A.equal(locateChapter3(f.ctx,s).close,false);f.w.active=true;f.setSea(true);A.equal(locateChapter3(f.ctx,s).close,false);f.setSea(false);
   f.w.y+=2;A.equal(locateChapter3(f.ctx,s).close,false);f.w.y-=2;f.w.x+=3.2;A.equal(locateChapter3(f.ctx,s).close,false);
  }
 }
 place(f,'inn');const last=state(29,true,1);f.w.z=185.9;A.equal(locateChapter3(f.ctx,last).close,false);place(f,'inn');A.ok(locateChapter3(f.ctx,last).close);
 place(f,'post');const ashore=state(28,true,2);f.ctx.mooredBerth=()=>null;A.equal(locateChapter3(f.ctx,ashore).close,false);A.match(locateChapter3(f.ctx,ashore).task,/Berth your ship/);f.ctx.mooredBerth=()=>({id:'E2',remote:true});A.equal(locateChapter3(f.ctx,ashore).close,false);f.ctx.mooredBerth=()=>({id:'B10',remote:false});A.ok(locateChapter3(f.ctx,ashore).close);
 place(f,'shrine');const shrine=state(22,true,1);f.setReady(false);const missed=locateChapter3(f.ctx,shrine);A.equal(missed.close,false);A.match(missed.task,/band is still dark/);
 const run=createJungleRun(),r=JUNGLE_RUN;let t=1;const at=z=>run.tick({x:r.x,z,y:r.y,grounded:true},t+=.1);at(r.altar);f.ctx.ruinsReady=()=>run.canOpen(t);A.equal(locateChapter3(f.ctx,shrine).close,false);for(let z=r.entry;z>=r.altar;z-=.5)at(z);at(r.altar);A.equal(run.progress,4);A.ok(locateChapter3(f.ctx,shrine).close);t+=3;A.equal(locateChapter3(f.ctx,shrine).close,false);
 for(const s of [state(20),state(31),state(21,true,-1),state(21,false,1),state(21,true,99)]){A.deepEqual(locateChapter3(f.ctx,s),{});A.equal(reduceChapter3(s,{stage:s.stage,op:'stamp',near:true,value:'dig'},()=>A.fail()),s);}
});
// Actual authored terrain/geometry data, no renderer. Ship signal coordinates
// are the real surveyed wreck chest x/z at sea, not a reward claim.
test('live coordinate survey: story anchor neighborhoods have grounded clear positions and the three real offshore sites are navigable seawater',async()=>{
 globalThis.location=new URL('http://localhost/?coast=1');
 const F=await import('../js/island/foot.js');
 const {coastLayout}=await import('../js/dock/layout.js');
 const {createHarborDeckLookup}=await import('../js/dock/world.js');
 const layout=await coastLayout();const deckAt=createHarborDeckLookup(layout.decks);
 F.buildInland(new Proxy({}, {get:()=>[0,0,1,1]}),true,[]);
 const world={footInteract:F.INTERACT.map(q=>{const [x,z]=layout.footToHarbor(q.x,q.z);return {...q,x,z}}),ground:(x,z)=>{const p=layout.harborToFoot(x,z);return Math.max(deckAt(x,z)??-Infinity,F.areaDeckAt(...p)??-Infinity,F.H(...p))}};
 for(const [key,id] of [['falseWest','deep_blackwake'],['falseNorth','deep_northstar'],['haven','deep_siren']]){
  const q=DEEP_TREASURE_SITES.find(q=>q.id===id),[x,z]=layout.footToHarbor(...chestXZ(q)),[,ax,az]=stations[key],p=layout.harborToFoot(ax,az),tag={};
  A.ok(Math.hypot(x-ax,z-az)<.05,key+' surveyed wreck anchor');A.ok(Number.isFinite(F.waterAt(...p,tag)));A.equal(tag.k,'sea');A.ok(F.H(...p)<-10);console.log(key,'surveyed wreck',Math.hypot(x-ax,z-az).toFixed(4),'metres depth',F.H(...p).toFixed(2));
 }
 const f=context();f.ctx.world=world;f.setReady(true);const checked=new Set();
 for(const j of chapter3Jobs)for(const [i,[key]] of [[j.at],...j.steps].entries()){
  if(seaKeys.has(key)||checked.has(key))continue;checked.add(key);const s=state(j.stage,i>0,Math.max(0,i-1));const goal=locateChapter3(f.ctx,s).goal;let valid=null;
  for(let r=0;r<=2.8&&!valid;r+=.15)for(let a=0;a<32&&!valid;a++){
   const x=goal.x+r*Math.cos(a*Math.PI/16),z=goal.z+r*Math.sin(a*Math.PI/16),p=layout.harborToFoot(x,z),y=world.ground(x,z),water=F.waterAt(...p),d=deckAt(x,z)??F.areaDeckAt(...p);F.setLayer(y);
   if(!Number.isFinite(y)||Math.abs(y-goal.y)>=1.72||F.hitCollider(...p,.45)||(water!==null&&(d===null||d<=water)))continue;
   Object.assign(f.w,{x,y,z,active:true});if(locateChapter3(f.ctx,s).close)valid={x,y,z,r};
  }
  F.setLayer(null);A.ok(valid,key+' no dry collision-clear point in actual interaction radius '+JSON.stringify(goal));console.log(key,JSON.stringify(valid));
 }
 A.equal(checked.size,14);
});
