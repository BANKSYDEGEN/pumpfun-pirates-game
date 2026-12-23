import test from 'node:test';import A from 'node:assert/strict';
import {createShoreCrewCombat as candidate} from '../js/onfoot/shoreCrew.js';
const run=(Ctor,{near=false,blocked=false,canStrike=true,dead=false}={})=>{
 const p={x:-2,y:0,z:0},e={x:7,y:0,z:0},crew=(near?[[-.3,0],[.05,.06],[.4,0]]:[[0,-1],[0,1],[-1,0]]).map(([x,z],i)=>({x,z,y:0,shoreSlot:i,body:{},p:{object:{userData:{}}}}));
 if(dead)crew[0].shoreDead=true;
 const mark=[],trajectory=[],world={ground:()=>0,water:()=>null,blocked:(x,z,fx,fz)=>blocked&&x>2,rayTrees:()=>null},followers={list:crew,hurtShore:()=>false};
 const combat=Ctor({world,followers:()=>followers,player:()=>p,targets:()=>[{actor:e,canStrike,hit:(c,n)=>{mark.push([c.shoreSlot,n]);return true;}}],safe:()=>false,enabled:()=>true});
 A.ok(combat.command('attack'));
 let min=Infinity,cap=Infinity,maxStep=0;
 for(let j=0;j<160;j++){
  const prior=crew.map(c=>({x:c.x,z:c.z}));combat.tick(.05);
  for(let i=0;i<crew.length;i++){
   const c=crew[i];if(c.shoreDead)continue;
   maxStep=Math.max(maxStep,Math.hypot(c.x-prior[i].x,c.z-prior[i].z));cap=Math.min(cap,Math.hypot(c.x-p.x,c.z-p.z));
   for(let k=0;k<i;k++)if(!crew[k].shoreDead)min=Math.min(min,Math.hypot(c.x-crew[k].x,c.z-crew[k].z));
  }
  trajectory.push(crew.map(c=>({x:c.x,z:c.z})));
 }
 return{crew,p,e,mark,min,cap,maxStep,trajectory};
};
test('three companions converge on the same enemy without congregating; all retain actual attack callbacks',()=>{
 const b=run(candidate);
 console.log('nearest crew',b.min,'hits',b.mark.length,'max step',b.maxStep);A.ok(b.min>=.90-.001,'no new overlapping companions');
 A.ok(b.cap>=.86-.001,'never enter captain capsule');A.ok(b.maxStep<=4.7*.05+.000001);
 A.equal(new Set(b.mark.map(x=>x[0])).size,3);A.ok(b.mark.every(x=>x[1]===12));
 A.equal(b.mark.length,9,'same existing melee cadence');
});
test('preexisting overlaps can escape, no snap/teleport',()=>{
 const t=run(candidate,{near:true});
 const last=t.trajectory.at(-1);let min=Infinity;for(let i=0;i<last.length;i++)for(let j=0;j<i;j++)min=Math.min(min,Math.hypot(last[i].x-last[j].x,last[i].z-last[j].z));
 A.ok(min>=.90-.001);A.ok(t.maxStep<=4.7*.05+.000001);
});
test('blocked geometry remains blocked; no receipt-backed hostile damage or dead attacks',()=>{
 const obstacle=run(candidate,{blocked:true});A.ok(obstacle.crew.every(c=>c.x<=2.001));A.equal(obstacle.mark.length,0);
 A.equal(run(candidate,{canStrike:false}).mark.length,0);
 const d=run(candidate,{dead:true});A.ok(d.mark.every(x=>x[0]!==0));
});
