import {test} from 'node:test';
import assert from 'node:assert/strict';
import {supportedCrewPocket,dryCrewYield,wharfCrewMotionGuard} from '../js/onfoot/followPath.js';
import {shoreCrewBlocks} from '../js/dock/deckWalk.js';

const obstruct=(...angles)=>(x,z)=>angles.some(a=>Math.hypot(x-1.05*Math.cos(a),z-1.05*Math.sin(a))<.03);
const land={ground:()=>0,water:()=>null,deckAt:()=>null,blocked:obstruct(Math.PI*1.25)};
const unit=(x,z,slot=0)=>({x,y:0,z,yaw:0,speed:4,active:true,shoreSlot:slot,body:{},p:{object:{visible:true,userData:{}}}});
const dock=()=>0;dock.crewDockAt=()=>0;
const wharf={...land,deckAt:dock};

test('one obstruction in a fully supported authored wharf retains contact/yield; ordinary land and narrow routes stay old',()=>{
 assert.equal(supportedCrewPocket(wharf,0,0,()=>true),true);
 assert.equal(supportedCrewPocket({...wharf,blocked:obstruct(0,Math.PI)},0,0,()=>true),false);
 assert.equal(supportedCrewPocket(wharf,0,0,(x,z)=>x<1),false);
 const c=unit(0,0),leader=unit(2,0),other=unit(.9,0,1);
 const goal=dryCrewYield(wharf,c,leader,[c,other],3,0,.05,true);
 assert.ok(goal&&!goal.hold&&Math.abs(goal.z)>.01);
 assert.equal(dryCrewYield(land,c,leader,[c,other],3,0,.05),null);
 assert.equal(dryCrewYield({...wharf,blocked:obstruct(0,Math.PI)},c,leader,[c,other],3,0,.05,true),null);
 const w=unit(-.8,0);const cross=raw=>shoreCrewBlocks(raw,w,[c],-.4,0,-.8,0);
 assert.equal(cross(wharf),true);
 assert.equal(cross({...wharf,blocked:obstruct(0,Math.PI)}),false);
 assert.equal(cross(land),false);
 assert.equal(cross({...wharf,deckAt:()=>0}),false); // not an authored wharf
 assert.equal(cross({...wharf,water:()=>.3}),false);
 w.body.air=true;assert.equal(cross(wharf),false);
});
test('actual follower step sweeps avoid captain and companions on the wharf, allowing retreat and preserving unsupported exit',()=>{
 const captain=unit(0,0),c=unit(-.8,0),mate=unit(-.8,1.1);
 const guard=wharfCrewMotionGuard(wharf,c,captain,[c,mate]);
 assert.ok(guard);
 assert.equal(guard(-.4,0,-.8,0),true);
 // A whole chord crossing either occupied body cannot be accepted.
 assert.equal(guard(.8,0,-.8,0),true);
 assert.equal(guard(-.8,.75,-.8,0),true);
 assert.equal(guard(-1.1,0,-.8,0),false);
 // Initial overlap may only escape monotonically, not pass through.
 const near=unit(-.4,0),inside=wharfCrewMotionGuard(wharf,near,captain,[near]);
 assert.equal(inside(-.8,0,-.4,0),false);assert.equal(inside(.7,0,-.4,0),true);
 const edge=()=>0;edge.crewDockAt=(x,z)=>x<.5?0:null;
 assert.equal(wharfCrewMotionGuard({...wharf,deckAt:edge},c,captain,[c])(.8,0,-.8,0),false);
 assert.equal(wharfCrewMotionGuard({...wharf,deckAt:()=>0},c,captain,[c]),null);
 assert.equal(wharfCrewMotionGuard({...wharf,water:()=>.3},c,captain,[c]),null);
 c.p.object.userData.ladderStep=0;assert.equal(wharfCrewMotionGuard(wharf,c,captain,[c]),null);
});
