import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const T=await import('three');
import {fakeDom} from './helpers/fakeDom.mjs';
const {createFollowers}=await import('../js/onfoot/followers.js');
import {createCrewFight,CF} from '../js/onfoot/crewFight.js';
const {PirateGLB}=await import('../js/pirateGLB.js');
const unit=(x,z)=>({x,y:0,z,speed:0,p:{object:{visible:true,userData:{},rotation:{x:0}}},yaw:0});
for(const low of [true,false])test(`actual ${low?'Low':'High'} followers retain moving escort gait and resume cosmetic fire`,t=>{
 const {doc}=fakeDom();const create=doc.createElement;
 doc.createElement=tag=>{const el=create(tag);if(tag==='canvas')el.getContext=()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?(_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});return el;};
 t.mock.method(PirateGLB,'create',()=>new Promise(()=>{}));
 const W={x:0,y:0,z:0,yaw:0,jumps:0,speed:0,running:false},walker={w:W};
 const world={deckAt:()=>null,ground:()=>0,water:()=>null,blocked:()=>false};
 const team=createFollowers({scene:new T.Scene(),world,walker,low,stageLocal:true,shoreRoster:{health:()=>100},flagEscort:()=>({rivals:['enemy']})});
 t.after(()=>team.dispose());for(let i=0;i<5;i++)team.prepareNext();team.enter();
 const crew=team.list,roots=crew.map(c=>c.p.object);const enemy=unit(0,4),foes=[unit(-3,4),unit(3,4),unit(0,5)];
 let guard=true,clock=0;const fight=createCrewFight({crewOf:id=>id==='me'?crew:foes,captainOf:id=>id==='me'?W:enemy,flagEscort:id=>guard&&id==='me'?{rivals:['enemy']}:null,nativeStance:true,walkBlocked:()=>false,now:()=>clock});
 const step=()=>{clock+=1/60;team.update(1/60);if(guard)fight.protect('me','gun','enemy');else fight.stopProtection('me');fight.tick(1/60,clock);};
 for(let i=0;i<120;i++)step();assert.ok(fight.log.length>0,'stationary defense');const before=fight.log.length;
 let maxGap=0,maxMove=0,prior=crew.map(c=>c.z);
 W.speed=4.2;for(let i=0;i<360;i++){W.z+=W.speed/60;enemy.z+=W.speed/60;for(const q of foes)q.z+=W.speed/60;step();assert.ok(crew.every(c=>c.fight===null),'breadcrumb owns moving guards');for(let j=0;j<3;j++){const c=crew[j];maxGap=Math.max(maxGap,Math.hypot(c.x-W.x,c.z-W.z));maxMove=Math.max(maxMove,Math.abs(c.z-prior[j]));prior[j]=c.z;}}
 assert.equal(fight.log.length,before,'no planted shots while moving');assert.ok(maxGap<10,`max gap ${maxGap}`);assert.ok(maxMove<.22,`bounded step ${maxMove}`);assert.ok(crew.every((c,i)=>c.p.object===roots[i]));
 W.speed=0;for(let i=0;i<180;i++)step();assert.ok(fight.log.length>before,'stationary guard resumes after regroup');assert.ok(fight.log.every(e=>foes.includes(e.victim)));guard=false;step();assert.equal(fight.wire().cm,0);
 console.log(`FOLLOW ${low?'Low':'High'} maxGap=${maxGap.toFixed(3)} maxStep=${maxMove.toFixed(3)} attacks=${fight.log.length}`);
});
test('same guard keeps existing cooldown on brief move, resumed stationary defense does not fire early',()=>{
 const cap=unit(0,0),enemy=unit(4,0),c=unit(1,0),d=unit(2,0);let t=0;
 const f=createCrewFight({crewOf:id=>id==='me'?[c]:[d],captainOf:id=>id==='me'?cap:enemy,flagEscort:id=>id==='me'?{rivals:['enemy']}:null,now:()=>t});
 const step=dt=>{t+=dt;f.protect('me','gun','enemy');f.tick(dt,t);};step(.05);assert.equal(f.log.length,1);cap.speed=4.2;step(.2);assert.equal(c.fight,null);cap.speed=0;step(.2);assert.equal(f.log.length,1);step(CF.gunEvery);assert.equal(f.log.length,2);
});
