import './helpers/threeRegister.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import * as T from 'three';
import {createEnemies} from '../js/island/moneyMakers/enemies.js';
import {pillyHitRadius,LAND_PILLY_HIT_R} from '../js/raiderMotion.js';
import {patrolFormation} from '../js/dock/pillyPatrol.js';
const canvas=()=>({getContext:()=>({clearRect(){},fillRect(){}})});
function run(t,{tag='',kind='raider',bounds=3,pending=false,legacy=false}={}){
 const old=globalThis.document;globalThis.document={createElement:canvas};const root=new T.Group();
 const legal=(x,z)=>Math.abs(x)<=bounds&&Math.abs(z)<=bounds;
 let strikes=0;const core=createEnemies({root,ground:()=>0,blocked:(x,z)=>!legal(x,z),hordeFloor:legal,me:()=>null,emitKills:false,hurt:()=>{strikes++}});
 const es=Array.from({length:4},()=>core.spawn(kind,0,0,{tag,pilly:false}));
 for(const e of es){e.cool=99;if(!legacy)e.pilly=pending?{pending:true}:{root:new T.Group(),hitRadius:LAND_PILLY_HIT_R};}
 t.after(()=>{core.clear();globalThis.document=old;});
 for(let i=0;i<180;i++)core.tick(.033);
 const min=Math.min(...es.flatMap((e,i)=>es.slice(i+1).map(q=>Math.hypot(q.x-e.x,q.z-e.z))));
 for(const e of es){assert.ok(legal(e.x,e.z),'no separation through wall/floor');assert.equal(e.hp,e.max);assert.equal(e.dead,0);assert.equal(e.swing,0);}
 assert.equal(strikes,0);return {es,min};
}
for(const [tag,kind] of [['story','raider'],['horde','gladiator'],['','raider'],['scout','stalker']])test(`${tag||'camp'} loaded Pilly unstack exact coincident spawn without striking/moving outside legal floor`,t=>{
 const {es,min}=run(t,{tag,kind});console.log(tag||'camp','min gap',min);assert.ok(min>1.60,min);assert.ok(es.every(e=>pillyHitRadius(e)===LAND_PILLY_HIT_R));
});
test('pending intended Pilly do not cluster while lazy visuals load; hit eligibility unchanged',t=>{const {es,min}=run(t,{tag:'story',pending:true});assert.ok(min>1.60,min);assert.ok(es.every(e=>pillyHitRadius(e)===0));});
test('legacy Bone fallback retains original behavior when Pilly is explicitly disabled',t=>{const {es,min}=run(t,{legacy:true});assert.equal(min,0);assert.ok(es.every(e=>pillyHitRadius(e)===0));});
test('blocked formation keeps safe existing position rather than funneling all defenders into victim center',()=>{
 const p={x:10,z:10},e={x:8,z:7,hx:5,hz:5,slot:0};assert.deepEqual(patrolFormation(e,p,()=>false,[e]),{x:e.x,z:e.z});
});

test('near corner/blocked lane, large captain and smaller Pilly respect floor, exact role-specific attack stats and no damage on spacing',t=>{
 const old=globalThis.document;globalThis.document={createElement:canvas};const root=new T.Group();const legal=(x,z)=>x>=0&&z>=0&&x<=4&&z<=4;
 const core=createEnemies({root,ground:()=>0,blocked:(x,z)=>!legal(x,z),hordeFloor:legal,me:()=>null,emitKills:false,hurt:()=>assert.fail('separation must not attack')});t.after(()=>{core.clear();globalThis.document=old;});
 const es=['captain','gladiator','gladiator','raider'].map(k=>core.spawn(k,.05,.05,{pilly:false,tag:'horde'}));
 es.forEach(e=>e.pilly={root:new T.Group(),hitRadius:LAND_PILLY_HIT_R});
 for(let i=0;i<240;i++)core.tick(.033);
 const min=Math.min(...es.flatMap((e,i)=>es.slice(i+1).map(q=>Math.hypot(e.x-q.x,e.z-q.z))));console.log('corner mixed size min',min,es.map(e=>[e.x,e.z]));
 assert.ok(min>1.2,min);assert.ok(es.every(e=>legal(e.x,e.z)&&e.hp===e.max&&e.swing===0));
 assert.equal(es[0].K.reach,2.1);assert.equal(es[0].K.dmg,13);assert.equal(es[0].K.cool,1.5);assert.equal(es[1].K.reach,1.7);assert.equal(es[1].K.dmg,7);assert.equal(es[1].K.cool,1.25);
});
