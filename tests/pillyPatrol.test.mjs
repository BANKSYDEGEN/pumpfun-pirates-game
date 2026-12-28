import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import * as F from '../js/island/foot.js';
import * as CO from '../js/island/coast.js';
import { pointInPoly } from '../js/island/safeZones.js';
import { zipLines } from '../js/dock/zipline.js';
import { createEnemies } from '../js/island/moneyMakers/enemies.js';
import { PATROL_SITE, PATROL_SHOT, createPillyPatrol } from '../js/dock/pillyPatrol.js';

test('patrol is in dry unsafe Gallows hinterland, clear of travel and story points', () => {
  const fakeAtlas = new Proxy({}, { get: () => [0,0,1,1] });
  F.buildInland(fakeAtlas,true,[]);
  const [x,z]=PATROL_SITE.home;
  for (const [a,b] of PATROL_SITE.stops) {
    assert.ok(Math.hypot(a-x,b-z)<PATROL_SITE.leash);
    assert.ok(F.H(a,b)>5);
    assert.equal(F.waterAt(a,b),null);
    assert.equal(pointInPoly(a,b),false);
    assert.equal(F.hitCollider(a,b,.65),false);
  }
  for (let r=0;r<=PATROL_SITE.leash;r+=4) for (let a=0;a<Math.PI*2;a+=Math.PI/12) {
    const fx=x+Math.cos(a)*r,fz=z+Math.sin(a)*r;
    assert.equal(pointInPoly(fx,fz),false);
    assert.equal(F.waterAt(fx,fz),null);
  }
  const {skullLine,castleLine}=zipLines(F);
  const berths=CO.COAST_BERTHS.map(b=>[b.x,b.z]);
  for (const p of [...berths,skullLine.A,skullLine.B,castleLine.A,castleLine.B,
    ...F.FOOT_POIS.filter(q=>['gallows','bridge','gallows_steps_e','jungle_trailhead'].includes(q.id)).map(q=>[q.x,q.z])])
    assert.ok(Math.hypot(x-p[0],z-p[1])>PATROL_SITE.leash+12);
});

test('one mobile patrol wanders, hears missed shots, attacks after a warning, leashes, and never posts a reward event', () => {
  const events=[], warnings=[], taken=[];
  const oldDoc=globalThis.document, oldDispatch=globalThis.dispatchEvent;
  globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},fillRect(){}})})};
  globalThis.dispatchEvent=(ev)=>{events.push(ev.type);return true;};
  try {
    const [hx,hz]=PATROL_SITE.home;
    const p={x:hx-45,y:0,z:hz,alive:true};
    const world={root:new THREE.Group(), ground:()=>0, water:()=>null, blocked:()=>false};
    let core, oBlocked=false;
    world.rayTrees=()=>oBlocked?1:null;
    const patrol=createPillyPatrol({sites:[PATROL_SITE],world,layout:{footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z]},
      actor:()=>p,hurt:n=>taken.push(n),say:m=>warnings.push(m),low:true,
      enemies:ctx=>{core=createEnemies(ctx); const spawn=core.spawn; core.spawn=(...args)=>spawn(args[0],args[1],args[2],{...args[3],pilly:false});return core;}});
    const step=(n)=>{for(let i=0;i<n;i++)patrol.tick(.05,true);};
    step(2);
    assert.equal(core.list.length,1);
    const e=core.list[0], old=e.x;step(50);
    assert.equal(core.list.length,1);
    assert.notEqual(e.x,old,'wanders along authored waypoints');
    p.x=e.x-13;p.z=e.z;
    patrol.hearShot(p.x,p.z);assert.ok(e.alertUntil>0);
    assert.ok(warnings.includes('PILLY PATROL ALERTED'));
    p.x=e.x-4; const before=e.x;step(6);assert.ok(e.x<before,'closes the gap for melee');
    oBlocked=true;
    const muzzle={x:e.x-13,z:e.z};Object.assign(p,muzzle);
    assert.equal(patrol.trace(p.x,p.z,{x:1,z:0},35),null,'tree cover blocks patrol damage');
    oBlocked=false;
    assert.equal(patrol.trace(p.x,p.z,{x:1,z:0},5),null,'closer cover truncates ray');
    assert.equal(patrol.trace(p.x,p.z,{x:1,z:0},35,()=>false),null,'vertical miss');
    const shot=patrol.trace(p.x,p.z,{x:1,z:0},35);
    assert.ok(shot); patrol.hit(shot,19); assert.equal(e.hp,26);
    step(5);
    p.x=e.x-.55;p.z=e.z;
    e.cool=0;step(1);
    assert.equal(taken.length,0);
    assert.ok(e.wind>0,'attacks have wind-up');
    p.x=hx-26; p.z=hz;step(14);
    assert.equal(taken.length,0,'moving out of the leash evades a telegraphed hit');
    assert.ok(Math.hypot(e.x-hx,e.z-hz)<=PATROL_SITE.leash);
    p.x=e.x-.6;p.z=e.z;e.cool=0;step(12);
    assert.equal(taken.length,1);
    p.x=e.x-2;p.z=e.z;
    const final=patrol.trace(p.x,p.z,{x:1,z:0},35);
    patrol.hit(final,100);
    assert.equal(e.hp,0);
    assert.deepEqual(events,[]);
    patrol.tick(.05,false);
    assert.equal(core.list.length,0);
  } finally {
    if (oldDoc===undefined) delete globalThis.document; else globalThis.document=oldDoc;
    if (oldDispatch===undefined) delete globalThis.dispatchEvent; else globalThis.dispatchEvent=oldDispatch;
  }
});

test('musket notice, capped trace and cosmetic KO are isolated from story and PvP paths', () => {
  const read=(f)=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
  const battle=read('js/onfoot/battle.js'), dock=read('js/dock/index.js');
  assert.match(battle,/localPatrol\?\.hearShot\(x,z\);/);
  assert.match(battle,/localPatrol\?\.trace\(x,z,f,Math\.min\(best,S\.range\),vOk\)/);
  const start=battle.indexOf('function takePatrolHit');
  const end=battle.indexOf('\n  const esc =',start);
  assert.ok(start>=0 && end>start,'isolate takePatrolHit body after ship respawn refactor');
  const ko=battle.slice(start,end);
  assert.doesNotMatch(ko,/dispatchEvent|dropHaul|\bkd\b|fetch/);
  assert.match(dock,/w\.swim \|\| zip\?\.riding \|\| ladders\?\.climbing/);
});


test('Pilly marksman fires a telegraphed bounded shot; sidestep, cover and safe boundary prevent hits', () => {
  const restore=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},fillRect(){}})})};
  try {
    const [hx,hz]=PATROL_SITE.home;
    const p={x:hx+42,y:0,z:hz,alive:true};
    const shots=[], hp=[], muzzles=[], warnings=[];
    let core, trees=false, terrain=false, safe=false;
    const world={root:new THREE.Group(), ground:(x,z)=>terrain && Math.abs(x-hx-3)<.65 ? 4 : 0,
      water:()=>null, blocked:()=>false, rayTrees:()=>trees?1.8:null};
    const patrol=createPillyPatrol({sites:[PATROL_SITE],world,layout:{footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>safe&&x===p.x&&z===p.z?[-650,-250]:[x,z]},
      actor:()=>p,hurt:(n,source)=>{hp.push(n);muzzles.push(source);},shot:(...v)=>shots.push(v),say:m=>warnings.push(m),low:true,
      enemies:ctx=>{core=createEnemies(ctx);const spawn=core.spawn;core.spawn=(k,x,z,o)=>spawn(k,x,z,{...o,pilly:false});return core;}});
    const step=(n)=>{for(let i=0;i<n;i++)patrol.tick(.05,true);};
    step(2);
    const e=core.list[0];
    assert.ok(e.marksman);
    const prime=(range=12)=>{Object.assign(e,{x:hx,z:hz,fireAfter:0,flashUntil:0,hitT:0});Object.assign(p,{x:hx+range,z:hz});patrol.hearShot(p.x,p.z);step(1);};
    prime();
    assert.ok(e.aim && e.musket.visible && warnings.some(m=>m.includes('TAKING AIM')));
    step(10);assert.equal(shots.length,0);
    step(7);assert.equal(shots.length,1);
    assert.deepEqual(hp,[PATROL_SHOT.dmg]);
    assert.deepEqual(muzzles,[{x:hx+.87,z:hz}],'damage direction retains the established logical origin');
    assert.ok(Math.hypot(shots[0][0]-(hx+.87),shots[0][2]-hz)>.05,'visual starts at fitted muzzle, not logical origin');
    assert.ok(shots[0][3]-shots[0][0]<=PATROL_SHOT.max);
    step(10);assert.equal(shots.length,1,'cannot spam on the next frame');

    prime(); p.z+=2;step(18);
    assert.equal(shots.length,2);assert.deepEqual(hp,[PATROL_SHOT.dmg],'sidestep beats a locked line');
    prime();trees=true;step(18);trees=false;
    assert.equal(shots.length,3);assert.ok(shots[2][3] <= hx+.87+1.8+1e-5);assert.equal(hp.length,1);
    prime();terrain=true;step(18);terrain=false;
    assert.equal(shots.length,4);assert.ok(shots[3][3]-shots[3][0]<5);assert.equal(hp.length,1);

    prime();safe=true;step(18);safe=false;
    assert.equal(shots.length,4,'entering Sanctuary cancels the whole shot');
    prime();p.x=hx+26;step(18);
    assert.equal(shots.length,4,'leaving the leash cancels a pending shot');
    prime(21);assert.equal(e.aim,null,'cannot lock beyond musket range');
    assert.equal(hp.length,1);
  } finally {
    if (restore===undefined) delete globalThis.document; else globalThis.document=restore;
  }
});
