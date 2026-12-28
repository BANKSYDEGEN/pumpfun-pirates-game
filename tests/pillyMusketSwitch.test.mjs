import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import './helpers/threeRegister.mjs';
const T=await import('three');
const {createEnemies}=await import('../js/island/moneyMakers/enemies.js');
const {createPillyPatrol,PATROL_SITE,PATROL_SHOT}=await import('../js/dock/pillyPatrol.js');
const {STRONGHOLD_SITES}=await import('../js/dock/pillySites.js');
const {loadWeaponModels,weaponEmpty,musketMuzzle}=await import('../js/onfoot/swords.js');

const root=new URL('../',import.meta.url);
const old={document:globalThis.document,fetch:globalThis.fetch,ProgressEvent:globalThis.ProgressEvent};
test.before(()=>{
  globalThis.document={baseURI:root.href,createElement:()=>({getContext:()=>({clearRect(){},fillRect(){},fillText(){}})})};
  globalThis.ProgressEvent??=class extends Event {constructor(name,opt){super(name);Object.assign(this,opt);}};
  globalThis.fetch=async req=>{
    const url=new URL(req.url||String(req));
    assert.ok(url.href.startsWith(new URL('assets/',root).href));
    const bytes=await readFile(url);
    return new Response(bytes,{headers:{'content-length':String(bytes.length)}});
  };
});
test.after(()=>Object.assign(globalThis,old));

function setup(t,{low=true,site=PATROL_SITE,fallback=false,crew=false}={}){
  const [x,z]=site.home, p={x:x+40,z,y:3,alive:true}, shots=[],hits=[],crewHits=[];
  const mate={x:x-6,z:z+7,y:3,p:{object:new T.Group()},shoreFight:true};
  const world={root:new T.Group(),ground:()=>3,water:()=>null,blocked:()=>false};
  let core,e;
  function weapon(){
    const gun=e.pilly?.musket||e.musket;
    assert.ok(gun?.visible,'musket must be drawn');
    assert.equal((e.pilly?.sword||e.o.userData.wrist).visible,false,'blade must be hidden');
    const drawn=[];
    e.o.traverseVisible(o=>{if(/patrol-musket$/.test(o.name))drawn.push(o);});
    assert.deepEqual(drawn.map(o=>o.id),[gun.id]);
    return gun;
  }
  const patrol=createPillyPatrol({sites:[site],low,world,
    layout:{footToHarbor:(...v)=>v,harborToFoot:(...v)=>v},actor:()=>p,
    crewDefender:()=>crew?mate:null,crewHurt:(c,n)=>crewHits.push([c,n]),
    hurt:(n,source)=>hits.push({n,source}),
    shot:(...v)=>{
      const gun=weapon(), muzzle=gun.localToWorld(musketMuzzle());
      const start=new T.Vector3(...v), end=new T.Vector3(...v.slice(3));
      assert.ok(start.distanceTo(muzzle)<1e-6,'on release, trace begins at this frame’s barrel tip');
      assert.ok(gun.getWorldDirection(new T.Vector3()).dot(end.clone().sub(start).normalize())>.999999,'bullet follows barrel');
      shots.push({start,end});
    },
    enemies:ctx=>{
      core=createEnemies(ctx);
      if(fallback){
        const spawn=core.spawn;
        core.spawn=(k,x,z,o)=>spawn(k,x,z,{...o,pilly:false});
      }
      return core;
    }});
  t.after(()=>patrol.clear());
  function step(n=1){for(let i=0;i<n;i++)patrol.tick(.05,true,1);}
  step();
  e=core.list[0];
  assert.equal(e.marksman,true);
  function prime(dx=8,dz=-6,dy=.6){
    world.ground=(a,b)=>3+dy*T.MathUtils.clamp(((a-x)*dx+(b-z)*dz)/(dx*dx+dz*dz),0,1);
    Object.assign(e,{x,z,fireAfter:0,alertUntil:90,cool:0});
    Object.assign(p,{x:x+dx,z:z+dz,y:3+dy});
    step();
    assert.ok(e.aim);
    weapon();
  }
  async function loaded(){
    for(let i=0;i<500 && !e.pilly?.root;i++)await wait(5);
    assert.ok(e.pilly?.musket,'actual armed GLB attached');
  }
  return {e,core,p,x,z,step,loaded,prime,weapon,world,shots,hits,crewHits,mate};
}

test('temporary model fires from its hand, with no centre fallback when a weapon is missing',t=>{
  const f=setup(t,{fallback:true});
  f.prime(); f.step(16);assert.equal(f.shots.length,0);f.step();
  assert.equal(f.shots.length,1);assert.equal(f.hits.length,1);
  const gun=f.weapon(),wrist=f.e.o.userData.wrist;
  const grip=gun.localToWorld(new T.Vector3(0,-.014,.365));
  assert.ok(grip.distanceTo(wrist.getWorldPosition(new T.Vector3()))<1e-6);
  f.step(20); f.prime(); f.e.musket.removeFromParent(); f.step(17);
  assert.equal(f.shots.length,1,'no chest-origin visual fallback'); assert.equal(f.hits.length,2,'detaching a visual cannot cancel logical damage');
});

test('a native rig arriving during aim replaces the temporary gun without a sword flash or extra shot',async t=>{
  const f=setup(t);
  f.prime(-9,1);f.step(8);
  const temp=f.weapon();
  await f.loaded();
  assert.equal(temp.parent,null);assert.equal(f.weapon(),f.e.pilly.musket);
  f.step(9);assert.equal(f.shots.length,1);assert.equal(f.hits.length,1);
});

test('a sword-only Pilly assigned to shoot uses the existing hand socket and hides the cutlass',async t=>{
  const f=setup(t,{fallback:true});
  const {makePillyRaider}=await import('../js/crewAiPilly.js');
  const rig=await makePillyRaider({low:true,armed:false});
  f.e.o.userData.hips.removeFromParent();
  f.e.o.userData={pilly:rig};
  f.e.o.add(rig.root); f.e.pilly=rig;
  assert.ok(rig.sword.visible && !rig.musket);
  f.prime(-7,-7);f.step(17);
  assert.equal(f.shots.length,1);assert.equal(f.hits.length,1);
  const gun=f.weapon();
  const grip=gun.localToWorld(new T.Vector3(0,-.014,.365));
  assert.ok(grip.distanceTo(rig.socket.getWorldPosition(new T.Vector3()))<1e-6);
  Object.assign(f.p,{x:f.x,z:f.z+1,y:3});
  f.step(6);assert.ok(rig.sword.visible && !gun.visible);
});

for(const low of [true,false])test((low?'Low mainland':'High stronghold')+' switches from sword to musket, fires, reloads and returns to melee',async t=>{
  await loadWeaponModels(process.env.PILLY_LOD==='lo',{musket:'rusty'});
  assert.ok(weaponEmpty('musket','rusty','muzzle'));
  const f=setup(t,{low,site:low?PATROL_SITE:STRONGHOLD_SITES[0]});
  await f.loaded();
  const r=f.e.pilly;
  assert.ok(r.sword.visible && !r.musket.visible);
  f.prime(low?8:-6,low?-6:8,low?1.1:-1.1);
  for(let i=0;i<16;i++){f.step();f.weapon();assert.equal(f.shots.length,0);}
  f.step();
  assert.equal(f.shots.length,1);
  const {start,end}=f.shots[0];
  assert.ok(end.distanceTo(new T.Vector3(f.p.x,f.p.y+1.15,f.p.z))<1e-6);
  const dx=low?.8:-.6,dz=low?-.6:.8;
  assert.deepEqual(f.hits,[{n:PATROL_SHOT.dmg,source:{x:f.x+dx*.87,z:f.z+dz*.87}}]);
  assert.ok(start.distanceTo(f.weapon().localToWorld(musketMuzzle()))<1e-6);
  const grip=r.musket.localToWorld(weaponEmpty('musket','rusty','grip_r').clone());
  assert.ok(grip.distanceTo(r.root.getObjectByName('pilly-patrol-right-hand').getWorldPosition(new T.Vector3()))<1e-6);
  for(let i=0;i<11;i++){f.step();f.weapon();}
  Object.assign(f.p,{x:f.x+1,z:f.z,y:3});f.step();
  assert.ok(f.e.wind>0 && r.sword.visible && !r.musket.visible);
  f.step(17);
  assert.ok(!f.e.swing && !f.e.wind && r.sword.visible && !r.musket.visible);
  assert.equal(f.shots.length,1);
  f.prime(1,-8);f.step(17);
  assert.equal(f.shots.length,2,'switches back to the musket on the next ranged attack');
});

test('a sidestep evades the locked shot, a flinch cancels, and fresh cover stops damage',async t=>{
  const f=setup(t);await f.loaded();f.prime(0,10,0);f.p.x+=2;f.step(17);
  assert.equal(f.shots.length,1);assert.equal(f.hits.length,0);
  f.step(20);f.prime(0,10,0);f.step(8);f.core.react(f.e,'musket');f.step(12);
  assert.equal(f.shots.length,1);assert.equal(f.hits.length,0);
  f.prime(0,10,0);f.world.blocked=(_x,z)=>z>f.z+4&&z<f.z+5;f.step(17);
  assert.equal(f.shots.length,2);assert.equal(f.hits.length,0);
  assert.ok(f.shots[1].end.z<f.z+5);
});

test('crew-directed shots use the same muzzle and never transfer damage to the captain',async t=>{
  const f=setup(t,{crew:true});await f.loaded();f.prime();f.step(17);
  assert.equal(f.shots.length,1);assert.equal(f.hits.length,0);
  assert.deepEqual(f.crewHits,[[f.mate,PATROL_SHOT.dmg]]);
});

test('closing in cancels aim and cosmetic changes do not change the established near-origin cover rule',async t=>{
  const f=setup(t);await f.loaded();
  f.prime(0,10,0);f.step(10);
  f.p.z=f.z+1; f.step(7);
  assert.ok(f.e.pilly.sword.visible && !f.e.pilly.musket.visible);
  assert.equal(f.shots.length,0);
  f.p.z=f.z+9; f.step(20);
  f.prime(0,10,0);f.step(10);
  f.world.blocked=(_x,z)=>z>f.z+.2 && z<f.z+.8;
  f.step(7);
  assert.equal(f.shots.length,1);
  assert.equal(f.hits.length,1,'legacy logical ray begins .87 m ahead, so this wall does not cancel the shot');
});
