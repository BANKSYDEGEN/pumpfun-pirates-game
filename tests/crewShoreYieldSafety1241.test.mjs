import test from 'node:test';
import A from 'node:assert/strict';
import {dryCrewYield,followStep,makeTrail,makeMover} from '../js/onfoot/followPath.js';
const unit=(x,z,slot=0)=>({x,y:0,z,yaw:0,speed:0,stuck:0,idleT:0,look:0,shoreSlot:slot,body:{},p:{object:{visible:true,userData:{}}}});
const flat={ground:()=>0,water:()=>null,deckAt:()=>null,blocked:()=>false};
test('ordinary actual body sweep selects a nearby walkable point, and constrained routes preserve exact old trail',()=>{
 const c=unit(0,0),cap=unit(2,0),other=unit(.9,0,1);c.speed=4;
 const goal=dryCrewYield(flat,c,cap,[c,other],3,0,.05);
 A.ok(goal&&!goal.hold&&Math.abs(goal.z)>.01);
 A.ok(Math.hypot(goal.x-c.x,goal.z-c.z)<=.42+1e-8);
 for(const w of [
   {...flat,blocked:(x,z)=>Math.abs(z)>.44}, // narrow door/trail
   {...flat,deckAt:()=>0}, // docks, planks and bridge
   {...flat,water:()=>.2}, // wade/swim
   {...flat,ground:(x,z)=>Math.abs(z)>.6?-3:0}, // edge
 ])A.equal(dryCrewYield(w,c,cap,[c,other],3,0,.05),null);
 for(const b of [{deckTransfer:{}},{zip:{}},{p:{object:{visible:false,userData:{}}}},{body:{air:true}},{body:{swim:true}},{p:{object:{visible:true,userData:{ladderStep:0}}}}]){
  Object.assign(other,b);A.equal(dryCrewYield(flat,c,cap,[c,other],3,0,.05),null);Object.assign(other,unit(.9,0,1));delete other.deckTransfer;delete other.zip;
 }
 for(const b of [{ride:{}},{body:{swim:true}},{body:{air:true}},{rest:true}]){
  A.equal(dryCrewYield(flat,c,{...cap,...b},[c,other],3,0,.05),null);
 }
});
test('boxed-in companions hold without advancing old stuck fallback; leaving separates without teleport',()=>{
 const c=unit(0,0),cap=unit(0,.15),a=unit(.13,-.075,1),b=unit(-.13,-.075,2),mates=[c,a,b],trail=makeTrail();trail.push(0,3);
 c.speed=4;c.stuck=1.49;
 const yieldGoal=(q,p,x,z,dt)=>dryCrewYield(flat,q,p,mates,x,z,dt);
 A.ok(yieldGoal(c,cap,0,3,.05)?.hold);
 const env={trail,move:makeMover(()=>false),back:0,side:0,i:0,stableSide:true,fixedStart:[0,3],yieldGoal};
 for(let i=0;i<120;i++){
   const prev=[c.x,c.z];A.equal(followStep(c,cap,.05,env),'');A.deepEqual([c.x,c.z],prev);A.equal(c.stuck,0);
 }
 cap.z=-2;a.x=2;b.x=-2;
 let advanced=0;
 for(let i=0;i<70;i++){const px=c.x,pz=c.z;followStep(c,cap,.05,env);const step=Math.hypot(c.x-px,c.z-pz);A.ok(step<.50);advanced+=step;}
 A.ok(advanced>1);
});
