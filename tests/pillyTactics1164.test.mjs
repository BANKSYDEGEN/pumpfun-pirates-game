import './helpers/threeRegister.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import * as T from 'three';
import {createEnemies,pillyCombatGoal,pillySteer,pillyClearLeg} from '../js/island/moneyMakers/enemies.js';
import {LAND_PILLY_HIT_R} from '../js/raiderMotion.js';
const canvas=()=>({getContext:()=>({clearRect(){},fillRect(){}})});
test('opposite melee lanes, cover checks and bounded detour',()=>{
 const e={id:1,x:0,z:0,K:{reach:1.7}},q={...e,id:2},p={x:0,z:8};
 const a=pillyCombatGoal(e,p,[e],()=>true),b=pillyCombatGoal(q,p,[q],()=>true);
 assert.ok(a.x*b.x<0);assert.ok(Math.hypot(a.x,a.z-8)<1.7);
 const lane=pillySteer(e,0,4,.2,(_x,z)=>z<.17);
 assert.ok(lane&&Math.abs(lane.x)>.1&&lane.z<.17);
 assert.equal(pillySteer(e,0,4,.2,()=>false),null);
 assert.equal(pillyClearLeg(e,p,(_x,z)=>z>1.5&&z<2.5),false);
});
function fixture(t,tag,kind,blocked=()=>false){
 const old=globalThis.document;globalThis.document={createElement:canvas};const p={x:0,z:0,y:0,alive:true};
 const hits=[];const core=createEnemies({root:new T.Group(),ground:()=>0,blocked,hordeFloor:(x,z)=>Math.abs(x)<12&&Math.abs(z)<12,me:()=>p,emitKills:false,hurt:(n,k,e)=>hits.push({n,k,e})});
 const spawn=(x,z)=>{const e=core.spawn(kind,x,z,{tag,pilly:false});e.pilly={root:new T.Group(),hitRadius:LAND_PILLY_HIT_R};e.cool=0;return e;};
 t.after(()=>{core.clear();globalThis.document=old;});return {p,hits,core,spawn,step:(n)=>{for(let i=0;i<n;i++)core.tick(.033);}};
}
for(const [tag,kind] of [['story','raider'],['horde','gladiator'],['camp','raider'],['scout','stalker']])test(tag+' Pilly maneuver and use existing attack reach, damage and spacing',t=>{
 const {p,hits,spawn,step}=fixture(t,tag,kind);
 const es=[spawn(-4,-5),spawn(4,-5),spawn(0,6)];
 step(180);assert.ok(hits.length>0);assert.ok(hits.every(h=>h.n===h.e.K.dmg));
 assert.ok(es.every(e=>e.hp===e.max&&Math.hypot(e.x,e.z)<8));
 const gap=Math.min(...es.flatMap((e,i)=>es.slice(i+1).map(q=>Math.hypot(q.x-e.x,q.z-e.z))));
 assert.ok(gap>1.4,gap);assert.ok(es.some(e=>e.x<0)&&es.some(e=>e.x>0));
});
test('confirmed hit interrupts loaded local Pilly swing; no hit after moving behind cover',t=>{
 let cover=false;const {p,core,spawn,hits,step}=fixture(t,'story','raider',(x,z)=>cover&&z>-.8&&z<-.3);
 const e=spawn(0,-1.3);step(1);assert.ok(e.swing>0);
 core.damage(e,5,'musket');assert.equal(e.swing,0);assert.equal(e.hp,e.max-5);
 const start=[e.x,e.z];step(3);assert.deepEqual([e.x,e.z],start);assert.equal(hits.length,0);
 p.alive=false;step(45);p.alive=true;e.cool=0;step(1);assert.ok(e.swing>0);cover=true;step(15);assert.equal(hits.length,0);
});

import {createPillyPatrol,PATROL_SITE,PATROL_SHOT} from '../js/dock/pillyPatrol.js';
test('marksman keeps firing lane during reload, wall inserted during windup prevents damage, close sword fallback',t=>{
 const old=globalThis.document;globalThis.document={createElement:canvas};
 const [x,z]=PATROL_SITE.home,p={x:x+10,z,y:0,alive:true};
 let core,wall=false;const hits=[],shots=[];
 const world={root:new T.Group(),ground:()=>0,water:()=>null,blocked:(a,b)=>wall&&a>x+4&&a<x+5};
 const patrol=createPillyPatrol({sites:[PATROL_SITE],world,layout:{footToHarbor:(...v)=>v,harborToFoot:(...v)=>v},actor:()=>p,hurt:n=>hits.push(n),shot:(...v)=>shots.push(v),low:true,enemies:ctx=>(core=createEnemies(ctx))});
 const e=core.spawn('raider',x,z,{tag:'local_patrol',pilly:false});
 Object.assign(e,{pilly:{root:new T.Group(),hitRadius:LAND_PILLY_HIT_R},marksman:true,slot:0,route:0,turnAt:99,alertUntil:99,wind:0,fireAfter:0});
 t.after(()=>{patrol.clear();globalThis.document=old;});
 const step=n=>{for(let i=0;i<n;i++)patrol.tick(.05,true);};
 step(1);assert.ok(e.aim);wall=true;step(17);assert.equal(shots.length,1);assert.equal(hits.length,0);
 wall=false;step(15);assert.ok(Math.hypot(e.x-x,e.z-z)<.01,'does not charge while reloading');
 e.fireAfter=0;step(1);assert.ok(e.aim);step(17);assert.deepEqual(hits,[PATROL_SHOT.dmg]);
 p.x=e.x+1;p.z=e.z;e.cool=0;step(5);assert.ok(e.wind>0||e.swing>0,'close pressure still uses melee');
});
test('actual melee actor detours around a finite obstacle without entering it',t=>{
 const wall=(x,z)=>Math.abs(x)<.72&&z>-3&&z<-2;
 const {spawn,core,hits}=fixture(t,'story','raider',wall);const e=spawn(0,-5);
 let lateral=0;
 for(let i=0;i<240;i++){core.tick(.033);assert.equal(wall(e.x,e.z),false);lateral=Math.max(lateral,Math.abs(e.x));}
 assert.ok(lateral>.72);assert.ok(hits.length>0);
});
