import test from 'node:test';
import assert from 'node:assert/strict';
import {createShoreCrewCombat} from '../js/onfoot/shoreCrew.js';
function setup({gun=false,wall=()=>false,crew=[{x:0,z:0}],foe={x:4,z:0},p={x:-1,z:0},canStrike=true}={}){
 const body=crew.map((q,i)=>({...q,y:0,shoreSlot:i,body:{},p:{object:{userData:{}}}}));
 const marks=[],path=[];let checks=0;
 const combat=createShoreCrewCombat({world:{ground:()=>0,water:()=>null,blocked:(...args)=>{checks++;return wall(...args)}},followers:()=>({list:body,hurtShore:()=>true}),player:()=>p,targets:()=>[{actor:foe,canStrike,hit:(c,n)=>{marks.push({x:c.x,z:c.z,n});return true},shoot:c=>{if(!canStrike)return false;marks.push({x:c.x,z:c.z,n:12});return true}}],safe:()=>false,enabled:()=>true,weapon:()=>gun?2:1});
 combat.command('attack');
 const run=(n)=>{for(let i=0;i<n;i++){combat.tick(.05);path.push(body.map(c=>({x:c.x,z:c.z})));}};
 return{body,combat,marks,path,p,foe,run,get checks(){return checks}};
}
const shortWall=(x,z)=>x>.65&&x<1.15&&Math.abs(z)<.55;
test('sword crew finds a walkable lateral corner, does not cross cover and only hits after reaching foe',()=>{
 const f=setup({wall:shortWall});f.run(140);
 assert.ok(f.path.some(([c])=>Math.abs(c.z)>.55));
 assert.ok(f.path.every(([c])=>!shortWall(c.x,c.z)));
 assert.ok(f.marks.length>0);assert.ok(f.marks.every(c=>Math.hypot(c.x-4,c.z)<=1.8+1e-6));
});
test('marksman peeks around cover and fires from actual clear angle; no out-of-sight shot',()=>{
 const f=setup({gun:true,wall:shortWall});f.run(120);
 assert.ok(f.marks.length>0);assert.ok(f.marks.every(c=>Math.abs(c.z)>.55));assert.ok(f.path.every(([c])=>!shortWall(c.x,c.z)));
});
test('hit interrupts a melee windup and gun aim, no strike or recoil before recovery',()=>{
 for(const gun of [false,true]){
  const f=setup({gun,foe:{x:1.5,z:0}});f.run(3);
  assert.ok(gun?f.body[0].shoreAim>0:f.body[0].shoreWind>0);
  f.combat.hurt(f.body[0],8);f.run(4);assert.equal(f.marks.length,0);
  assert.equal(f.body[0].shoreWind||0,0);assert.equal(f.body[0].shoreRecoil||0,0);
  f.run(45);assert.ok(f.marks.length);
 }
});
test('long blocked wall cannot be traversed nor damaged through; probe budget remains bounded',()=>{
 const f=setup({wall:x=>x>.65});f.run(120);
 assert.equal(f.marks.length,0);assert.ok(f.path.every(([c])=>c.x<=.65));assert.ok(f.checks<1500);
});
test('receipt-backed patrol remains unmodified, route and ready-state cannot forge hits',()=>{
 const f=setup({wall:shortWall,canStrike:false});f.run(160);assert.equal(f.marks.length,0);
});
import {createCrewFight,CF} from '../js/onfoot/crewFight.js';
test('cosmetic crewmate peeks from cover via existing mover; no ray or shot accepted through barrier',()=>{
 const unit=(x,z)=>({x,z,y:0,p:{object:{visible:true,userData:{}}}});
 const c=unit(0,0),q=unit(4,0),p=unit(-1,0),enemy=unit(6,0);let t=0,rays=0;
 const tf=createCrewFight({crewOf:id=>id==='me'?[c]:[q],captainOf:id=>id==='me'?p:enemy,now:()=>t,nativeStance:true,walkBlocked:shortWall,strikeClear:(a,b)=>{rays++;return Math.abs(a.z)>.1}});
 tf.engage('me','gun','other',t);
 for(let i=0;i<100;i++){t+=.05;tf.tick(.05,t);assert.ok(!shortWall(c.x,c.z));assert.ok(Math.hypot(c.x-p.x,c.z-p.z)<CF.lineMax);}
 assert.ok(tf.log.length>0);assert.ok(rays<20);assert.ok(tf.log.every(e=>e.victim===q));
});
test('CTF carrier escort holds runner formation rather than peeking away from blocked rival',()=>{
 const unit=(x,z)=>({x,z,y:0,p:{object:{visible:true,userData:{}}}});
 const c=unit(0,0),q=unit(4,0),p=unit(-1,0),enemy=unit(6,0);let t=0;
 const tf=createCrewFight({crewOf:id=>id==='me'?[c]:[q],captainOf:id=>id==='me'?p:enemy,now:()=>t,nativeStance:true,walkBlocked:shortWall,strikeClear:()=>false,flagEscort:id=>id==='me'?{rivals:['other']}:null});
 tf.protect('me','gun','other',t);
 for(let i=0;i<100;i++){t+=.05;tf.tick(.05,t);}
 assert.equal(c.x,0);assert.equal(c.z,0);assert.equal(tf.log.length,0);
});
