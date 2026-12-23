import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createSharkEncounter,SHARK_ENCOUNTER,seaLife} from '../js/seaLife.js';
import {makeSharkPunchPose} from '../js/onfoot/sharkPunchPose.js';
import {BONES} from '../js/onfoot/swimPose.js';
import * as T from 'three';

const target={x:0,y:-1.8,z:0};
function fixture(){
 const step=createSharkEncounter(),hits=[];
 return {step,hits,view:{target,safe:()=>false,clear:()=>true,surface:()=>0,hit:n=>hits.push(n)}};
}
test('close punch repels attacking shark before contact, once only with cooldown and no harm',()=>{
 const {step,hits,view}=fixture();let punchedAt=-1,retired=-1,dist;
 for(let i=0;i<60*40;i++){
  const t=i/60,s=step(t,view);
  if(punchedAt<0&&step.canPunch(t,target,view.safe)){
   assert(['approach','windup','lunge'].includes(s.phase));dist=Math.hypot(s.x-target.x,s.z-target.z);
   const result=step.punch(t,target,view.safe);assert(Number.isFinite(result?.yaw));assert.equal(s.phase,'retreat');punchedAt=t;
   assert.equal(step.punch(t,target,view.safe),null);
  }else if(punchedAt>=0&&t<punchedAt+.35&&t>punchedAt+.25)assert.ok(Math.hypot(s.x-target.x,s.z-target.z)>dist);
  if(punchedAt>=0&&!s.active&&retired<0)retired=t;
  if(retired>=0&&t<retired+SHARK_ENCOUNTER.cooldown)assert(!s.active);
 }
 assert(punchedAt>SHARK_ENCOUNTER.firstDelay);assert(retired>punchedAt);assert.deepEqual(hits,[]);
});
test('punch does not hit distant, stale, dry, safe, or vertically separated target',()=>{
 const {step,view}=fixture();let t=0;
 for(;t<35;t+=1/60){step(t,view);if(step.canPunch(t,target,view.safe))break;}
 assert(t<35);assert.equal(step.punch(t,{...target,x:80},view.safe),null);
 assert.equal(step.punch(t,{...target,y:20},view.safe),null);
 assert.equal(step.punch(t,null,view.safe),null);
 assert.equal(step.punch(t,target,()=>true),null);
 assert.equal(step.punch(t+1,target,view.safe),null);
 assert(step.canPunch(t,target,view.safe));
});
test('actual marine update exposes punch against visible shark without extra instance or bite',()=>{
 const scene=new T.Scene(),hits=[],update=seaLife(scene,{isFree:()=>true,harborZone:{land:()=>false}},()=>0,'low');
 const view={submerged:true,camera:{x:0,y:-2,z:0},shoreGround:()=>-18,sharkTarget:target,sharkSafe:()=>false,sharkHit:n=>hits.push(n)};
 let punched=false;
 for(let i=0;i<32*30;i++){
  const t=i/30;update(t,{x:0,z:0},true,view);
  if(!punched&&update.canPunchShark(t,target,view.sharkSafe)){
   assert(update.punchShark(t,target,view.sharkSafe));punched=true;
   assert.equal(update.punchShark(t,target,view.sharkSafe),null);
  }
  assert(scene.children.filter(x=>x.name.startsWith('sea_shark')).reduce((s,x)=>s+x.count,0)<=1);
 }
 assert(punched);assert.deepEqual(hits,[]);
});
test('actual armature post adds a punch to swimming only, after scuba pose',()=>{
 const scene=new T.Group(),B={};
 for(const n of BONES){const b=new T.Bone();b.name=n;B[n]=b;scene.add(b);}
 B['forearm.L'].position.x=-.3;B['forearm.R'].position.x=.3;
 let post,order;const p={scene,footState:'swim',addPost:(key,fn,n)=>{assert.equal(key,'sharkPunch');post=fn;order=n;}};
 const punch=makeSharkPunchPose(p);assert.equal(order,8);
 punch();post(.1);post(.1);assert(B['upperarm.R'].quaternion.angleTo(new T.Quaternion())>.15);
 p.footState='idle';B['upperarm.R'].quaternion.identity();post(.1);assert.equal(B['upperarm.R'].quaternion.angleTo(new T.Quaternion()),0);
});
test('dock key and touch/controller action use revalidated swimmer hazard, preserving surfacing and dive prompts',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const dock=read('js/dock/index.js');
 assert.match(dock,/PUNCH SHARK.*key:'F'.*tag:'sharkPunch'/);
 assert.match(dock,/ctx\.punchShark\?\.\(target,isSharkSafe\)/);
 assert.match(dock,/walker.w.yaw=result.yaw;pirate.punchShark/);
 assert.match(dock,/KeyF'\|\|e.code==='KeyR'/);
 assert.match(dock,/else if \(swimming\) setActs\(\.\.\.deepTreasureActions\(swimming,deepTreasure\.prompt\(\)\)\)/);
});
