import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createPillyPatrol,PATROL_SITE} from '../js/dock/pillyPatrol.js';
import {createEnemies} from '../js/island/moneyMakers/enemies.js';
import {pillyFeedback} from '../js/onfoot/combatFeedback.js';
import {createShoreCrewCombat} from '../js/onfoot/shoreCrew.js';

globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},fillRect(){},fillText(){}})})};
const ground=()=>0;
function fixture(local=false){
  const [x,z]=PATROL_SITE.home,p={x,y:0,z,alive:true};
  let core,obstacle=false;
  const calls=[],settle=[];
  const world={root:new T.Group(),ground,water:()=>null,blocked:()=>obstacle};
  const patrol=createPillyPatrol({sites:[PATROL_SITE],layout:{footToHarbor:(...a)=>a,harborToFoot:(...a)=>a},
    world,actor:()=>p,reward:local?null:{hit:(e,s)=>{calls.push(s);return new Promise(r=>settle.push(r));}},
    enemies:ctx=>(core=createEnemies(ctx))});
  const e=core.spawn('raider',x,z+1.5,{tag:'local_patrol',pilly:false});
  Object.assign(e,{pilly:{root:new T.Group(),hitRadius:.86},slot:0,route:0,turnAt:20,spawnId:0,alertUntil:50,wind:0});
  const messages=[],sound=[];
  const feedback=pillyFeedback({show:(...a)=>messages.push(a),clear(){}},(...a)=>sound.push(a));
  return {core,world,p,e,patrol,calls,settle,feedback,messages,sound,wall:v=>obstacle=v};
}
test('paid-patrol sword support diverts next attack without changing HP, committed attack or receipt',()=>{
 const {e,p,patrol,calls,wall}=fixture();const c={x:p.x+1.1,z:e.z,y:0,shoreSlot:0,p:{object:{userData:{}}},body:{},shoreFight:true};e.wind=.48;e.swing=.69;e.yaw=Math.PI;const t=patrol.crewTargets()[0];assert.equal(t.canStrike,false);assert.equal(t.intercept(c),true);assert.equal(e.challenger,c);assert.equal(e.wind,.48);assert.equal(e.hp,45);assert.equal(calls.length,0);assert.equal(t.hit(c,12),false);wall(true);assert.equal(t.intercept(c),false);wall(false);c.shoreDead=true;assert.equal(t.intercept(c),false);
});
function squad(local=false){
  const v=fixture(local),{p,world,e,patrol}=v;
  const c={p:{object:new T.Group()},body:{},shoreSlot:0,x:p.x,z:p.z+.9,y:0};
  const f={list:[c],hurtShore:()=>true};
  const shots=[];let weapon=2;
  e.z=p.z+8;
  const ai=createShoreCrewCombat({world,player:()=>p,followers:()=>f,targets:()=>patrol.crewTargets(),
    enabled:()=>true,safe:()=>false,weapon:()=>weapon,shot:(...coords)=>shots.push(coords)});
  return {...v,c,f,ai,shots,equip:k=>weapon=k,steps:n=>{for(let i=0;i<n;i++)ai.tick(.025);}};
}
test('crew copy drawn weapons, cancel either windup when switching, holster and respect regroup',()=>{
  const {c,e,ai,shots,equip,steps}=squad();
  steps(9);assert.equal(c.fight,'gun');assert.ok(c.shoreAim>0);
  equip(1);e.z=c.z+1.45;steps(6);assert.equal(c.fight,'sword');assert.ok(c.shoreWind>0);
  equip(2);steps(6);assert.equal(c.shoreWind,0);assert.equal(c.fight,'gun');
  equip(0);steps(40);assert.equal(c.fight,null);assert.equal(shots.length,0);
  equip(2);steps(6);ai.command('regroup');steps(32);assert.equal(shots.length,0);
  assert.equal(c.fight,null);assert.equal(e.hp,45);
});
test('crew musket diverts a live Pilly after its committed shot without a captain hit, XP or damage receipt',()=>{
  const {c,e,calls,shots,steps}=squad();e.aim={at:10};
  steps(18);assert.equal(shots.length,1);assert.equal(e.aim.at,10);assert.equal(e.challenger,c);assert.equal(e.hp,45);
  assert.ok(c.shoreRecoil>0&&c.shoreReload>0);assert.equal(calls.length,0);
  steps(60);assert.equal(shots.length,1);
});
test('a crew shot on a practice Pilly costs HP, retains reload across quick swaps and can finish',()=>{
  const {e,calls,shots,steps,equip}=squad(true);
  steps(20);assert.equal(e.hp,33);equip(1);steps(4);equip(2);steps(27);assert.equal(shots.length,1);
  steps(260);assert.equal(e.hp,0);assert.equal(shots.length,4);assert.equal(calls.length,0);
});
test('a late wall, flinch, tree, captain crossing or teammate crossing stops a pending shot',()=>{
  for(const kind of ['wall','flinch','tree','captain','mate','death']){
    const {world,wall,ai,shots,c,f,p,steps}=squad();steps(14);
    if(kind==='wall')wall(true);
    if(kind==='flinch')ai.hurt(c,7);
    if(kind==='tree')world.rayTrees=()=>1;
    if(kind==='captain')p.z=c.z+2;
    if(kind==='mate')f.list.push({...c,p:{object:new T.Group()},z:c.z+2,shoreSlot:1});
    if(kind==='death')c.shoreDead=true;
    steps(6);assert.equal(shots.length,0,kind);
  }
});
