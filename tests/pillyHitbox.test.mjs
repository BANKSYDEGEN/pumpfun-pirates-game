import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {LAND_PILLY_HIT_R,pillyHitRadius,swordDisk,diskShot,pillyAimCylinder} from '../js/raiderMotion.js';
import {createEnemies} from '../js/island/moneyMakers/enemies.js';
import {createPillyPatrol,PATROL_SITE} from '../js/dock/pillyPatrol.js';
const F={x:0,z:1},radius=LAND_PILLY_HIT_R;
const canvas=()=>({getContext:()=>({clearRect(){},fillRect(){}})});
test('Pilly target is a disk, not a center point; outside silhouettes and covered rays miss',()=>{
 assert.equal(radius,.86);
 assert.ok(swordDisk(.72,2.1,F,1.7,.8,radius));
 assert.ok(swordDisk(.2,.1,F,1.7,.8,radius));
 assert.equal(swordDisk(0,-1.3,F,1.7,.8,radius),false);
 assert.equal(swordDisk(0,3.0,F,1.7,.8,radius),false);
 const contact=diskShot(.82,4,F,radius,8);
 assert.ok(contact>3.6&&contact<4);
 assert.equal(diskShot(.90,4,F,radius,8),null);
 assert.equal(diskShot(.7,4,F,radius,3.4),null);
 assert.equal(diskShot(.7,4,F,radius,8,()=>false),null);
});
test('all loaded land Pilly encounters use forgiving footprint, aim cylinder, vertical and cover limits',t=>{
 const old=globalThis.document;globalThis.document={createElement:canvas};t.after(()=>{globalThis.document=old;});
 const me={x:0,z:0,y:0,alive:true},root=new T.Group();
 const pve=createEnemies({root,ground:()=>0,me:()=>me,emitKills:false});
 for(const [kind,tag] of [['gladiator','horde'],['raider','story'],['stalker','scout'],['captain','horde']]){
  const e=pve.spawn(kind,.70,2,{tag,pilly:false});e.pilly={root:new T.Group(),hitRadius:radius};
  assert.equal(pillyHitRadius(e),radius*e.K.scale);
  assert.ok(pve.aimables().some(c=>c[0]===e.x&&c[2]===radius*e.K.scale));
  const hp=e.hp;
  assert.equal(pve.sword(me,F,{reach:1.7,arc:.8,dmg:1,clearPath:()=>false}),false);
  assert.equal(pve.sword(me,F,{reach:1.7,arc:.8,dmg:1,clearPath:()=>true}),true);
  assert.equal(e.hp,hp-1);
  assert.equal(pve.shot(0,0,F,1,2),null);
  assert.equal(pve.shot(0,0,F,8,2,()=>false),null);
  const hit=pve.shot(0,0,F,8,2,()=>true);assert.ok(hit&&hit.a<2);
  assert.equal(e.hp,hp-3);
  pve.clear();
 }
 // A pending/fallback non-Pilly gets its original narrow targeting rules.
 const bone=pve.spawn('raider',.70,2,{pilly:false});
 assert.equal(pve.aimables().length,0);
 assert.equal(pve.shot(0,0,F,8,2),null);
 assert.equal(bone.hp,bone.max);
});
test('land patrol accepts edge shots and blade contact yet still checks safety, trees, and impact distance',()=>{
 const [x,z]=PATROL_SITE.home;
 const p={x,y:0,z,alive:true};
 const e={x:x+.7,z:z+2,hp:45,dead:0,K:{scale:1},pilly:{root:new T.Group(),hitRadius:radius}};
 let cover=false;
 const world={ground:()=>0,water:()=>null,blocked:()=>false,rayTrees:()=>cover?1:null};
 const patrol=createPillyPatrol({sites:[PATROL_SITE],world,actor:()=>p,layout:{footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z]},enemies:()=>({root:new T.Group(),list:[e],damage:(q,n)=>{q.hp-=n;return true;}})});
 assert.equal(patrol.aimables().length,1);
 assert.equal(patrol.trace(x,z,F,1),null);
 assert.equal(patrol.trace(x,z,F,8,()=>false),null);
 cover=true;
 assert.equal(patrol.trace(x,z,F,8,()=>true),null);
 assert.equal(patrol.sword(p,F,{reach:1.7,arc:.8,dmg:3}),false);
 cover=false;
 const hit=patrol.trace(x,z,F,8,()=>true);
 assert.ok(hit&&hit.a<2);
 patrol.hit(hit,2);assert.equal(e.hp,43);
 assert.equal(patrol.sword(p,F,{reach:1.7,arc:.8,dmg:3,clearPath:()=>false}),false);
 assert.equal(patrol.sword(p,F,{reach:1.7,arc:.8,dmg:3,clearPath:()=>true}),true);assert.equal(e.hp,40);
 p.alive=false;assert.equal(patrol.aimables().length,0);assert.equal(patrol.trace(x,z,F,8),null);
});
