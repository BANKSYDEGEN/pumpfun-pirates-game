import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {pillyRay,pillyAimCylinder,pillyBodyShot,pillyHighHit} from '../js/raiderMotion.js';
import {createPillyPatrol,PATROL_SITE} from '../js/dock/pillyPatrol.js';
import {createEnemies} from '../js/island/moneyMakers/enemies.js';
import {pillyFeedback} from '../js/onfoot/combatFeedback.js';
import {createShoreCrewCombat} from '../js/onfoot/shoreCrew.js';

globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},fillRect(){},fillText(){}})})};
const ground=()=>0, forward={x:0,z:1}, flush=()=>new Promise(resolve=>setImmediate(resolve));
const body={x:0,z:4,K:{scale:1},pilly:{hitRadius:.86},hp:45};
test('camera and muzzle agree on vertical caps, slopes, corners and first obstruction',()=>{
  const c=pillyAimCylinder(body,ground);
  assert.ok(Math.abs(pillyRay(c,[0,5,4],[0,-1,0],12)-3.12)<1e-6);
  assert.equal(pillyRay(c,[.76,1.83,0],[0,0,1],8),null);
  assert.equal(pillyRay(c,[0,1.15,0],[0,0,1],3),null);
  for(const h of [0,.5,1.3,1.6,1.84,2,8])for(const x of [0,.34,.67,.83,.88])for(const slope of [-1.52,-.22,0,.09,.31]){
    const o=[x,h,0],d=[0,slope,1],n=Math.hypot(...d);
    const cam=pillyRay(c,o,d.map(q=>q/n),6*n,.3*n);
    const v=Object.assign(()=>{throw Error('sampled instead of clipped');},{ray:{o,d}});
    const t=pillyBodyShot(body,ground,x,0,forward,6,v);
    if(cam==null)assert.equal(t,null);
    else assert.ok(t!=null&&Math.abs(cam/n-t)<1e-6);
  }
  assert.ok(pillyHighHit(body,ground,3.3,{o:[0,1.42,0],d:[0,0,1]}));
  assert.ok(!pillyHighHit(body,ground,3.3,{o:[.7,1.42,0],d:[0,0,1]}));
});
function fixture(){
  const [x,z]=PATROL_SITE.home,p={x,y:0,z,alive:true};
  let core,obstacle=false;
  const calls=[],settle=[];
  const world={root:new T.Group(),ground,water:()=>null,blocked:()=>obstacle};
  const patrol=createPillyPatrol({sites:[PATROL_SITE],layout:{footToHarbor:(...a)=>a,harborToFoot:(...a)=>a},
    world,actor:()=>p,reward:{hit:(e,s)=>{calls.push(s);return new Promise(r=>settle.push(r));}},
    enemies:ctx=>(core=createEnemies(ctx))});
  const e=core.spawn('raider',x,z+1.5,{tag:'local_patrol',pilly:false});
  Object.assign(e,{pilly:{root:new T.Group(),hitRadius:.86},slot:0,route:0,turnAt:20,spawnId:0,alertUntil:50,wind:0});
  const messages=[],sound=[];
  const feedback=pillyFeedback({show:(...a)=>messages.push(a),clear(){}},(...a)=>sound.push(a));
  return {core,world,p,e,patrol,calls,settle,feedback,messages,sound,wall:v=>obstacle=v};
}
test('pending, duplicate and denied blows never confirm damage, credit or sound',async()=>{
  const {e,patrol,feedback,calls,settle,messages,sound}=fixture();
  const report=feedback.begin('musket');
  assert.equal(patrol.hit({e,report},19),true);
  assert.equal(patrol.hit({e,report},19),false);
  assert.ok(report.handled);assert.equal(calls.length,1);assert.equal(e.hp,45);
  assert.equal(e.bar.visible,false);assert.equal(messages.length,0);
  settle.shift()({ok:false,hp:45});await flush();
  assert.equal(e.hp,45);assert.equal(messages.length+sound.length,0);
});
test('a reloaded encounter reports actual loss with unchanged legacy hit stun',async()=>{
  const {e,core,patrol,feedback,settle,messages,sound}=fixture();
  patrol.hit({e,high:true,report:feedback.begin('musket')},21);
  assert.equal(e.hitDuration,.32);
  e.hitT=0;e.wind=.3;
  settle.shift()({ok:true,startHp:26,hp:7});await flush();
  assert.equal(e.hp,7);assert.equal(e.hitT,.32);assert.equal(e.wind,0);
  assert.deepEqual(messages,[['high','']]);assert.equal(sound.length,1);
  assert.ok(!e.callout?.visible);assert.equal(e.bar.material.depthWrite,false);
  patrol.hit({e,report:feedback.begin('sword')},21,'sword');
  settle.shift()({ok:true,hp:0,dead:true,delta:50});await flush();
  assert.deepEqual(messages.at(-1),['defeat','']);
  assert.equal(e.bar.visible,false);assert.ok(!e.callout?.visible);
  assert.equal(core.root.children.filter(o=>o.name==='pilly_reward_coin').length,3);
  core.tick(.84);assert.ok(!e.callout?.visible);
  patrol.clear();assert.equal(core.root.children.length,0);
});
test('old receipt updates only the old victim, multi-target sword totals stay on one cue',async()=>{
  const {e,patrol,feedback,settle,messages}=fixture();
  patrol.hit({e,report:feedback.begin('musket')},19);
  const current=feedback.begin('sword');
  current({amount:20});current({amount:3,dead:true});
  settle.shift()({ok:true,hp:26});await flush();
  assert.equal(e.hp,26);assert.equal(messages.length,2);assert.deepEqual(messages.at(-1),['defeat','']);
  feedback.reset();current({amount:10});assert.equal(messages.length,2);
});
test('despawn between strike and receipt cannot leave a marker, defeat, or coin',async()=>{
  const {patrol,e,core,messages,feedback,settle}=fixture();
  patrol.hit({e,report:feedback.begin('musket')},19);
  patrol.clear();settle.shift()({ok:true,hp:0,dead:true,delta:50});await flush();
  assert.equal(messages.length,0);assert.equal(core.root.children.length,0);
});

test('patrol trace reports a high shot only when the server confirms, then returns to guard',async()=>{
  const {e,p,patrol,feedback,settle,messages,sound,core}=fixture();
  const v=Object.assign((t,a,b)=>a<=1.45&&b>=1.45,{ray:{o:[p.x,1.45,p.z],d:[0,0,1]},onPilly:feedback.begin('musket')});
  e.cool=0;
  const hit=patrol.trace(p.x,p.z,forward,20,v);
  assert.ok(hit.high);patrol.hit(hit,19);assert.equal(e.cool,.45);
  assert.equal(sound.length,0);assert.equal(messages.length,0);
  settle.shift()({ok:true,hp:26,dead:false});await flush();
  assert.deepEqual(messages,[['high','']]);
  assert.equal(e.hp,26);assert.equal(e.trailFrom,45);
  for(let i=0;i<17;i++)core.tick(.05);
  assert.equal(e.trail,0);assert.equal(e.hitT,0);assert.ok(!e.callout?.userData.text||!/^−\d/.test(e.callout.userData.text));
  assert.equal(sound.length,1);
});

test('existing receipt crew cannot damage or stun guard and shared crew health bar has no text',async()=>{const {e,p,patrol,calls,settle}=fixture();const c={x:p.x+1,z:e.z,y:0,p:{object:new T.Group()}};const t=patrol.crewTargets()[0];assert.equal(t.canStrike,false);assert.equal(t.pressure,undefined);assert.equal(t.hit(c,12),false);assert.equal(e.hp,45);assert.equal(calls.length,0);const {syncCrewHp,releaseCrewHp}=await import('../js/island/moneyMakers/pillyHud.js');let text=0,old=document.createElement;document.createElement=()=>({getContext:()=>({clearRect(){},fillRect(){},fillText(){text++;}})});syncCrewHp(c,100,100);assert.equal(c.healthHud,undefined);syncCrewHp(c,65,100,100);assert.ok(c.healthHud.bar.visible&&c.healthHud.bar.material.depthTest);assert.equal(text,0);syncCrewHp(c,0,100);assert.equal(c.healthHud.bar.visible,false);syncCrewHp(c,100,100);assert.equal(c.healthHud.bar.visible,false);releaseCrewHp(c);assert.equal(c.p.object.children.length,0);document.createElement=old;});
