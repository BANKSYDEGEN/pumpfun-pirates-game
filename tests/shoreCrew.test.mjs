import test from 'node:test';
import A from 'node:assert/strict';
import {createShoreRoster,createShoreCrewCombat} from '../js/onfoot/shoreCrew.js';
import {createEncounter,DUEL} from '../js/npc/encounter.js';
const store=()=>{const s=new Map();return{getItem:k=>s.get(k),setItem:(k,v)=>s.set(k,v)}};
test('three companion slots persist across reload, independent identities, only explicit replenishment restores them',()=>{
 const st=store();let who='one',n=[];
 let r=createShoreRoster({scope:()=>who,store:st,notice:m=>n.push(m)});
 A.equal(r.health(0),100);r.hurt(0,25);r.hurt(1,101);A.equal(r.health(0),75);A.equal(r.health(1),0);A.equal(r.health(2),100);A.equal(n.length,1);
 r=createShoreRoster({scope:()=>who,store:st});A.equal(r.health(1),0);A.equal(r.health(0),75);
 who='two';A.equal(r.health(1),100);who='one';A.equal(r.health(1),0);A.equal(r.hurt(1,2),false);A.equal(r.recover(),true);A.equal(r.health(1),100);A.equal(r.recover(),false);
});
function setup(){
 let blocked=false,water=false,safe=-99,enabled=true;const p={x:0,y:0,z:0,alive:true};
 const world={ground:()=>0,water:()=>water?1:null,blocked:()=>blocked,rayTrees:()=>null};
 const c=[{x:2,z:0},{x:2,z:3},{x:4,z:-3}].map((x,i)=>({...x,y:0,shoreSlot:i,body:{},p:{object:{userData:{}}}}));
 const enemy=[{x:4,z:0},{x:4,z:4},{x:5,z:-4}];let marks=[];
 const f={list:c,hurtShore:(q,n)=>{q.shoreDead=true;return true;}};
 const combat=createShoreCrewCombat({world,followers:()=>f,player:()=>p,enabled:()=>enabled,safe:x=>x<safe,targets:()=>enemy.map(actor=>({actor,hit:(crew,n)=>{marks.push([crew,actor,n]);return true;}}))});
 const run=(n)=>{for(let i=0;i<n;i++)combat.tick(.05);};
 return {p,c,enemy,marks,combat,run,blocked:v=>blocked=v,water:v=>water=v,safe:v=>safe=v,enabled:v=>enabled=v};
}
test('independent living crew allocate different foes and strike following windup',()=>{
 const t=setup();t.run(1);A.equal(t.marks.length,0);A.ok(t.c.every(c=>c.shoreFight));t.run(30);
 A.equal(new Set(t.marks.map(x=>x[0])).size,3);A.equal(new Set(t.marks.map(x=>x[1])).size,3);
 t.combat.hurt(t.c[0],100);t.marks.length=0;t.run(85);A.ok(t.marks.every(x=>x[0]!==t.c[0]));
});
test('crew stop on protected/safe/water/obstacle and never leave captain leash',()=>{
 for(const change of [t=>t.blocked(true),t=>t.water(true),t=>t.safe(1),t=>t.enabled(false),t=>t.p.x=-40]){
  const t=setup();t.run(1);change(t);t.run(60);A.equal(t.marks.length,0);
 }
});
test('already hostile freebooter can take real crew damage; neutral, safe and dead are excluded; no reward or forged player action',()=>{
 const p={x:0,y:0,z:0,alive:true};
 const world={ground:()=>0,water:()=>null,blocked:()=>false};let target=null,crewDamage=0,playerDamage=0,journal=0;
 const f=createEncounter({world,safe:()=>false,player:()=>p,crewDefender:()=>target,crewHurt:(c,n)=>{crewDamage+=n;},hurt:n=>playerDamage+=n,remember:()=>journal++});
 const a=f.spawn({id:'neutral'},{x:1.5,z:0},{x:6,z:0});a.ready=true;
 target={x:1.2,y:0,z:.1,shoreDead:false,p:{}};
 A.equal(f.crewTargets().length,0);
 A.equal(f.sword(p,{x:1,z:0},{reach:2.2,arc:1.2,dmg:1}),true);
 for(let i=0;i<60;i++)f.step(a,.05);
 A.ok(crewDamage>0);A.equal(playerDamage,0);
 let q=f.crewTargets()[0];A.ok(q);
 for(let i=0;i<6;i++)q.hit(target,12);
 A.equal(a.hp,0);A.equal(f.crewTargets().length,0);A.equal(journal,1);
});
test('enemy target locks during windup: a downed companion cannot redirect strike to captain',()=>{
 const p={x:0,y:0,z:0,alive:true};let hit=0,ph=0;
 const c={x:1.3,y:0,z:.1,p:{}};
 const f=createEncounter({world:{ground:()=>0,water:()=>null,blocked:()=>false},safe:()=>false,player:()=>p,
 crewDefender:()=>c,crewHurt:()=>hit++,hurt:()=>ph++});
 const a=f.spawn({id:'x'},{x:1.5,z:0},{x:6,z:0});a.ready=true;
 f.sword(p,{x:1,z:0},{reach:2.2,arc:1.2,dmg:1});
 for(let i=0;i<20&&!a.wind;i++)f.step(a,.05);A.ok(a.wind);c.shoreDead=true;
 for(let i=0;i<12;i++)f.step(a,.05);A.equal(hit,0);A.equal(ph,0);
});
test('orders are real state: regroup stops attacks, attack resumes, protect limits acquisition range',()=>{
 const t=setup();A.equal(t.combat.command('regroup'),true);t.run(60);A.equal(t.marks.length,0);
 A.equal(t.combat.command('attack'),true);t.run(40);A.ok(t.marks.length>0);
 const before=t.marks.length;A.equal(t.combat.command('regroup'),true);t.run(60);A.equal(t.marks.length,before);
 A.equal(t.combat.command('defendBase'),false);A.equal(t.combat.command('protect'),true);A.equal(t.combat.order,'protect');
});
test('crew mortality and commands do not route through reward or PvP wire; only own physical boarding hooks replenish',async()=>{
 const {readFileSync}=await import('node:fs');const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
 const dock=read('js/dock/index.js'),follower=read('js/onfoot/followers.js'),patrol=read('js/dock/pillyPatrol.js'),ui=read('js/emotes.js');
 A.match(dock,/ropeRoute\(D,ladder,landing\),-ladder.side\*Math.PI\/2,\(\)=>\{if\(!D.physicalGuest\)replenishOwnCrew\(D.mesh\)/);
 A.match(dock,/rebaseShoreContact\(D,W,hit,camera\);[\s\S]{0,250}if\(D.guestId\)attachPhysicalGuest\(D\);else replenishOwnCrew\(D.mesh\)/);
 A.match(dock,/own.mesh!==mesh\|\|deckWalk\?\.visit\)return false/);
 A.doesNotMatch(follower.slice(follower.indexOf('function enter('),follower.indexOf('function startFollower')),/recover/);
 A.match(patrol,/canStrike:!reward/);A.match(patrol,/if\(reward&&!e\.practice\)return false;/);
 A.match(ui,/K\?\.crewOrder\?\.\(o.dataset.order\)/);A.doesNotMatch(ui.slice(ui.indexOf('const CREW_ORDERS'),ui.indexOf('export function showEmote')),/Defend Base/);
});
test('real Pilly patrol bounds a crew-targeted strike, crew cannot modify receipt HP or submit kill',async()=>{
 const T=await import('three'),{createPillyPatrol,PATROL_SITE}=await import('../js/dock/pillyPatrol.js'),{createEnemies}=await import('../js/island/moneyMakers/enemies.js');
 const old=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},fillRect(){}})})};
 try{
  const [hx,hz]=PATROL_SITE.home,p={x:hx-45,y:0,z:hz,alive:true};
  const world={root:new T.Group(),ground:()=>0,water:()=>null,blocked:()=>false};
  let core,crew=null,damage=0,playerDamage=0,calls=0;
  const patrol=createPillyPatrol({sites:[PATROL_SITE],world,layout:{footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z]},
    actor:()=>p,hurt:n=>playerDamage+=n,crewDefender:(e,cap)=>crew||cap,crewHurt:(c,n)=>damage+=n,reward:{hit:()=>{calls++;return Promise.resolve({ok:false});}},low:true,
    enemies:ctx=>{core=createEnemies(ctx);const spawn=core.spawn;core.spawn=(...args)=>spawn(args[0],args[1],args[2],{...args[3],pilly:false});return core;}});
  const step=n=>{for(let i=0;i<n;i++)patrol.tick(.05,true);};step(2);const e=core.list[0];
  p.x=e.x-6;p.z=e.z;crew={x:e.x-.7,y:0,z:e.z,p:{},shoreDead:false};patrol.hearShot(p.x,p.z);e.cool=0;
  step(15);A.ok(damage>0);A.equal(playerDamage,0);
  const target=patrol.crewTargets()[0],hp=e.hp;A.ok(target);A.equal(target.canStrike,false);A.equal(target.hit(crew,100),false);A.equal(e.hp,hp);A.equal(calls,0);
 }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old;}
});

test('population OFF cancels a real Pilly strike mid-windup without phantom crew damage or receipt',async()=>{
 const T=await import('three'),{createPillyPatrol,PATROL_SITE}=await import('../js/dock/pillyPatrol.js'),{createEnemies}=await import('../js/island/moneyMakers/enemies.js');
 const {applyPopulationWorld,populationEnabled,POPULATION}=await import('../js/worldPopulation.js');
 const {readFileSync}=await import('node:fs');
 const dock=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
 A.match(dock,/targets:\(\)=>\[\.\.\.\(populationEnabled\('land'\)\?\(patrol\?\.crewTargets/);
 A.match(dock,/patrol\?\.tick\(dt, onFoot && harborOn\(\) && populationEnabled\('land'\)\)/);
 const old=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},fillRect(){}})})};
 try{
  const [hx,hz]=PATROL_SITE.home,p={x:hx-45,y:0,z:hz,alive:true};
  const world={root:new T.Group(),ground:()=>0,water:()=>null,blocked:()=>false};
  let core,crew=null,damage=0,playerDamage=0,calls=0;
  const patrol=createPillyPatrol({sites:[PATROL_SITE],world,layout:{footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z]},
    actor:()=>p,hurt:n=>playerDamage+=n,crewDefender:(e,cap)=>crew||cap,crewHurt:(c,n)=>damage+=n,reward:{hit:()=>{calls++;return Promise.resolve({ok:false});}},low:true,
    enemies:ctx=>{core=createEnemies(ctx);const spawn=core.spawn;core.spawn=(...args)=>spawn(args[0],args[1],args[2],{...args[3],pilly:false});return core;}});
  const step=n=>{for(let i=0;i<n;i++)patrol.tick(.05,populationEnabled('land'));};step(2);const e=core.list[0];A.ok(e);
  p.x=e.x-6;p.z=e.z;crew={x:e.x-.7,y:0,z:e.z,p:{},shoreDead:false};patrol.hearShot(p.x,p.z);e.cool=0;
  for(let i=0;i<6&&!e.wind;i++)step(1);
  A.ok(e.wind>0,"the live enemy is in the middle of a strike");
  A.ok(patrol.crewTargets().length);A.equal(damage,0);
  applyPopulationWorld({[POPULATION.land.key]:{enabled:false}});step(24);
  A.equal(patrol.crewTargets().length,0);A.equal(core.list.length,0);A.equal(patrol.visibleMarkers().length,0);
  A.equal(damage,0);A.equal(playerDamage,0);A.equal(calls,0);
 }finally{applyPopulationWorld({});if(old===undefined)delete globalThis.document;else globalThis.document=old;}
});
