import test from 'node:test';
import assert from 'node:assert/strict';
import {createEncounter,DUEL,pillyApproach} from '../js/npc/encounter.js';
import {PEOPLE,FREEBOOTERS,answer,bulletin,journal,relationship,topicOf} from '../js/npc/people.js';
globalThis.location={search:"?coast=1",href:"http://localhost/?coast=1"};
const {pointInPoly}=await import("../js/island/safeZones.js");
const coast=await import("../js/island/coast.js");

function arena(){
  let wall=false,tree=false,water=false,safeLine=-30;
  const p={x:0,y:0,z:0,alive:true};
  const fixture={ground:()=>0,water:()=>water?1:null,blocked:()=>wall,rayTrees:()=>tree?1:null};
  const damage=[],reminders=[],notices=[];
  const f=createEncounter({world:fixture,player:()=>p,safe:(x,z)=>x<safeLine,
    hurt:n=>damage.push(n),notice:(a,k)=>notices.push(k),remember:(id,ev)=>reminders.push([id,ev])});
  const a=f.spawn(FREEBOOTERS[0],{x:1.5,z:0},{x:8,z:0});a.ready=true;a.wait=10;
  const dir={x:1,z:0},s={reach:2,arc:1.1,dmg:22,clearPath:()=>true};
  const swing=(d=dir)=>f.sword(p,d,s);
  const shot=(d=dir,max=30,vert=()=>true)=>f.trace(p.x,p.z,d,max,vert);
  const advance=n=>{for(let i=0;i<n;i++)f.step(a,.05);};
  return {p,a,f,damage,reminders,notices,swing,shot,advance,
    wall:b=>wall=b,tree:b=>tree=b,wet:b=>water=b,safe:x=>safeLine=x};
}
test('a freebooter never initiates combat on sight, proximity, a missed sword or missed musket',()=>{
  const t=arena();t.advance(140);
  assert.equal(t.swing({x:-1,z:0}),false);assert.equal(t.shot({x:0,z:1}),null);
  assert.equal(t.a.hp,DUEL.hp);assert.equal(t.a.anger,0);assert.deepEqual(t.notices,[]);
  assert.equal(t.damage.length,0);assert.equal(t.reminders.length,0);
});
test('a confirmed sword strike angers only its victim, telegraphs and damages on contact',()=>{
  const t=arena(),b=t.f.spawn(FREEBOOTERS[1],{x:-1,z:0},{x:-6,z:0});b.ready=true;
  assert(t.swing());assert.equal(b.anger,0);assert.deepEqual(t.reminders,[['flint','attack']]);
  t.advance(9);assert(t.a.wind>0);assert.equal(t.damage.length,0);
  t.advance(13);assert.deepEqual(t.damage,[DUEL.damage]);assert.equal(t.notices[0],'retaliate');
});
test('shots respect first impact, occlusion, height, loaded body and exact target',()=>{
  const t=arena();t.a.x=8;
  const b=t.f.spawn(FREEBOOTERS[1],{x:4,z:0},{x:6,z:0});b.ready=true;
  assert.equal(t.shot(undefined,3),null);assert.equal(t.shot(undefined,20,()=>false),null);
  t.tree(true);assert.equal(t.shot(),null);t.tree(false);
  t.wall(true);assert.equal(t.shot(),null);t.wall(false);
  const q=t.shot();assert.equal(q.pirate,b);assert.equal(b.anger,0);
  b.ready=false;assert(!t.f.hit(q,21));assert.equal(t.f.aimables().length,1);
  assert(t.f.hit(t.shot(),24));assert.equal(t.a.hp,DUEL.hp-24);t.advance(30);
  assert(t.a.x<3);assert.equal(b.hp,DUEL.hp);
});
test('crossing a safe boundary during a cutlass windup cancels it permanently',()=>{
  const t=arena();t.swing();t.advance(10);assert(t.a.wind);
  t.safe(.25);t.advance(1);assert.equal(t.a.wind,0);assert.equal(t.a.anger,0);
  assert(!t.swing());assert.equal(t.shot(),null);t.safe(-30);t.advance(40);assert.equal(t.damage.length,0);
});
test('safe source, protected target, exit grace, swimming, occlusion and stale impacts are rejected',()=>{
  const t=arena();let q=t.shot();
  t.safe(1);assert(!t.swing());assert(!t.f.hit(q,20));assert.equal(t.shot(),null);
  t.safe(-.1);t.a.x=-1;assert(!t.swing({x:-1,z:0}));assert.equal(t.shot({x:-1,z:0}),null);t.a.x=1.5;
  for(const k of ['protected','dead','water','wall','tree']){
    t.p.protected=k==='protected';t.p.alive=k!=='dead';t.wet(k==='water');t.wall(k==='wall');t.tree(k==='tree');
    assert(!t.swing(),k);assert.equal(t.shot(),null,k);
  }
  assert.equal(t.a.hp,DUEL.hp);assert.equal(t.reminders.length,0);
});
test('sidestepping, a new obstacle or moving behind a committed attack works',()=>{
  for(const move of [t=>t.p.z=3,t=>t.wall(true),t=>t.p.x=2.5,t=>t.p.protected=true,t=>t.p.alive=false]){
    const t=arena();t.swing();t.advance(9);assert(t.a.wind>0);move(t);t.advance(14);
    assert.equal(t.damage.length,0);
  }
});
test('a knockout disables targeting, then the pirate respawns peacefully',()=>{
  const t=arena();for(let i=0;i<4;i++)t.swing();
  assert(t.a.down>0);assert.equal(t.shot(),null);assert(!t.swing());
  t.advance(1202);assert.equal(t.a.hp,DUEL.hp);assert.equal(t.a.anger,0);assert.deepEqual(t.damage,[]);
});
test('Pilly belong to a separate faction, split their approach and converge near melee',()=>{
  assert(!PEOPLE.has('pilly'));assert(!FREEBOOTERS.some(a=>/guard/i.test(a.role)));
  const e={x:0,z:0,slot:1},p={x:8,z:0};
  assert(pillyApproach(e,p,8,()=>true).z*pillyApproach({...e,slot:2},p,8,()=>true).z<0);
  assert.equal(pillyApproach(e,p,3,()=>true),p);assert.equal(pillyApproach(e,p,8,()=>false),p);
});
test('player-specific, bounded social memory and favors persist without raw chat',()=>{
  const map=new Map(),store={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
  const j=journal(store,'a');j.record('kit','visit');j.record('kit','attack');
  assert.equal(relationship(journal(store,'a').get('kit')),'Wary');
  assert.equal(relationship(journal(store,'b').get('kit')),'New face');
  j.record('kit','peace');assert(!j.get('kit').grudge);
  const b=j.take('kit',10,true);assert.equal(b.to,'goldie');assert.equal(j.take('ned',11,false),null);
  assert(!j.hand('ned',12));assert(journal(store,'a').hand('goldie',13));
  const k=journal(store,'a');assert.equal(k.get('kit').favors,1);assert.equal(k.get('goldie').favors,1);
  assert(!k.hand('goldie',14));assert.equal(k.take('ned',15,false),null);assert(k.take('ned',300002,false));
  assert(!map.get('a').includes('question'));assert.throws(()=>j.get('pilly'));
});
test('all characters have contextual dialogue with no self-deliveries',()=>{
  const j=journal(null,'a');assert.equal(PEOPLE.size,27);
  assert.equal(topicOf('Where can I find treasure?'),'treasure');
  assert.equal(topicOf('Who are you?'),'identity');
  for(const c of PEOPLE.values())for(let i=0;i<4;i++){
    const news=bulletin(i*300000,i===3,c.id);
    assert.notEqual(news.to,c.id);
    for(const t of ['greet','job','treasure','memory','identity','pilly','fight','weather','fish','rumor','other']){
      const txt=answer(c.id,t,j.get(c.id),{news,hour:4});assert(txt.length>6&&!/undefined/.test(txt));
    }
  }
});

const T=await import('three'),F=await import('../js/island/foot.js');
const {createIslandPirates,routePose}=await import('../js/npc/islandPirates.js');
const {createPillyPatrol,PATROL_SITE}=await import('../js/dock/pillyPatrol.js');
const {createEnemies}=await import('../js/island/moneyMakers/enemies.js');
const {makeResident,stepResident,routeFrom}=await import('../js/island/harborLife.js');
test('new routes are dry, outside the safe polygon and clear of actual terrain colliders',()=>{
  const atlas=new Proxy({},{get:()=>[0,0,1,1]});F.buildInland(atlas,true,[]);F.buildCoast(atlas,true,[],false);
  for(const {id,start,end} of FREEBOOTERS){
    for(let n=0;n<=120;n++){
      const x=start[0]+(end[0]-start[0])*n/120,z=start[1]+(end[1]-start[1])*n/120;
      assert(!pointInPoly(x,z),id);assert(!F.hitCollider(x,z,.6),id);assert.equal(F.waterAt(x,z),null,id);
    }
  }
});
test('real Pilly patrol initiates a fight on sight with no shot or sword input',()=>{
  const old=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},fillRect(){}})})};
  try{
    const p={x:163,z:-244,y:0,alive:true},warnings=[];
    let core;
    const c=createPillyPatrol({sites:[PATROL_SITE],low:true,world:{ground:()=>0,blocked:()=>false,water:()=>null,root:new T.Group()},
      layout:{footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z]},actor:()=>p,say:m=>warnings.push(m),
      enemies:ctx=>{core=createEnemies(ctx);const spawn=core.spawn;core.spawn=(k,x,z,opt)=>spawn(k,x,z,{...opt,pilly:false});return core;}});
    c.tick(.05,true);
    const e=core.list[0];p.x=e.x+7;p.z=e.z;
    for(let i=0;i<35;i++){p.x=e.x+7;p.z=e.z;c.tick(.05,true);}
    assert(e.alertUntil>0);assert(warnings.includes('PILLY PATROL ALERTED'));
    assert(warnings.some(s=>s.includes('TAKING AIM')));c.clear();
  }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old;}
});
test('actual runtime streams and releases models, pauses to talk and cancels stale prompts',()=>{
  const layout={footToHarbor:coast.toHarbor,harborToFoot:coast.fromHarbor};
  const world={ground:()=>1,blocked:()=>false,water:()=>null,root:new T.Group()};
  let ms=0,disposed=0,speaker=null,shown=0;
  const [x,z]=coast.toHarbor(-5,-95),p={x,z,y:1,alive:true};
  const npc=createIslandPirates({world,layout,low:true,actor:()=>p,canTalk:()=>true,story:()=>null,
    weather:()=>({}),scope:()=>'t',hurt:()=>{},say:()=>{},now:()=>ms,
    makeFigure:()=>{const f=new T.Group();f.userData.dispose=()=>disposed++;return f;},
    makeDialog:({onClose,book})=>({open:false,show(id,ref){book();speaker=ref;shown++;this.id=id;this.ref=ref;this.open=true;},close(){if(this.open)onClose(speaker);this.open=false;}})});
  npc.tick(.05,true);assert.equal(npc.fights.actors.size,1);assert(!npc.prompt());
  const a=npc.sites[0].a;a.dressed=true;npc.tick(.05,true);const hold=a.x;
  const action=npc.prompt();assert.match(action.label,/FLINT/);action.fn();assert(a.talking);
  npc.tick(.05,true);assert.equal(a.x,hold);npc.close();assert(!a.talking);
  p.x+=15;action.fn();assert.equal(shown,1);ms=400;p.x+=150;npc.tick(.05,true);assert.equal(disposed,1);
  npc.dispose();assert.equal(world.root.children.length,0);
  assert.deepEqual(routePose(2,10101),routePose(2,10101));
});
test('harbor anglers seek shelter in a storm and resume their normal routine',()=>{
  const r=makeResident({role:'fish'},routeFrom([[0,0],[10,0]]),1,10);r.shelter=true;
  stepResident(r,10,.1);assert(r.d<10);assert.equal(r.action,'walk');
  r.shelter=false;stepResident(r,10,.1);stepResident(r,10,.1);assert.equal(r.action,'fish');
});
