import test from 'node:test';
import assert from 'node:assert/strict';
import {shoreHullSweep,shoreAirDeflection,shoreJumpContact,shoreBoardReach} from '../js/shipAccess.js';
const fixture=()=>({frame:{scale:1,scaleY:1,scaleZ:1,y:0},mesh:{userData:{walkInfo:{z0:-6,z1:6,half:()=>2.8,deckY:()=>2.5,boardingBay:{z:0,half:.65,rim:3,plank:{z:0,hw:.3,start:2.8,end:4.2,y:2.5}},overboard:{stern:-6,bow:6,sample:()=>({x:3,y:3.45})}}}},surface:{local:(x,z)=>[x,z],global:(x,y,z)=>[x,y,z],deck:{layers:(x,z)=>{const a=[];if(Math.abs(x)>=2.8&&Math.abs(x)<=4.2&&Math.abs(z)<=.30)a.push({stage:'plank',y:2.5});if(Math.abs(x)<2.56&&Math.abs(x)>.45&&Math.abs(z)<5.5)a.push({stage:'deck',y:2.5});if(Math.abs(x)<.45)a.push({stage:'hold',y:.5});return a;}}}});
const actor=(y,x=4,z=1.5)=>({x,z,body:{y,vy:-4,air:true}});
test('side collision requires actual rail top clearance, not simply a foot above deck',()=>{
 const d=fixture();for(const side of [-1,1])for(const z of [-1.5,1.5]){
 const J={side,entered:false,railCleared:false};
 assert.equal(shoreHullSweep(d,actor(3,side*3.7,z),side*2.3,z,side*3.7,z,J,null).blocked,true,'below closed cap cannot enter');
 const high=shoreHullSweep(d,actor(3.8,side*3.7,z),side*2.3,z,side*3.7,z,J,null);
 assert.equal(high.blocked,false);assert.equal(high.railCleared,true);
 assert.equal(shoreJumpContact(d,actor(3.1),side*2.3,z,{...J,railCleared:high.railCleared})?.stage,'deck');}
});
test('open aperture/planks remain traversable; an unsupported hold is never a landing',()=>{
 const d=fixture(),J={side:1,entered:false};
 assert.equal(shoreHullSweep(d,actor(2.8,4.4,0),2.35,0,4.4,0,J,null).blocked,false);
 assert.equal(shoreJumpContact(d,actor(2.7),3.5,0,J)?.stage,'plank');
 assert.equal(shoreHullSweep(d,actor(4,2.4,0),0,0,2.4,0,{...J,entered:true},null).blocked,true);
 assert.equal(shoreJumpContact(d,actor(4),0,0,{...J,entered:true}),null);
 assert.equal(shoreJumpContact(d,actor(2.3),2.2,0,{...J,entered:true}),null);
});
test('descending foot over unsupported edge moves a small distance outward, never upward',()=>{
 const d=fixture();for(const side of [-1,1]){
 const w=actor(3.50,side*2.92,1.5),J={side,railCleared:true};const bump=shoreAirDeflection(d,w,J,null,.033);
 assert.ok(bump);assert.ok(side*bump.x>3.18);assert.ok(Math.abs(bump.x-w.x)<.4);assert.equal(bump.z,w.z);
 assert.equal(shoreAirDeflection(d,actor(4,side*2.92,1.5),J,null,.033),null);
 assert.equal(shoreAirDeflection(d,actor(3,side*2.3,1.5),J,null,.033),null);}
});
test('real-hull proximity can arm sprint tracking before combat-box reach without a fake floor',()=>{
 const d=fixture();assert.equal(shoreBoardReach(d,{x:12.5,z:0,speed:9}),true);assert.equal(shoreBoardReach(d,{x:35,z:0,speed:0}),false);
 assert.equal(shoreBoardReach({...d,atSea:true},{x:5,z:0}),false);assert.equal(shoreBoardReach({...d,visit:true},{x:5,z:0}),false);
 assert.equal(shoreJumpContact(d,actor(4),12.5,0,{side:1}),null);
});
test('rising real plank catches previously descending foot only with a proven previous contact',()=>{
 const d=fixture(),W=actor(2.32,3.5,0),J={side:1,entered:true};
 assert.equal(shoreJumpContact(d,W,3.5,0,J),null);
 assert.equal(shoreJumpContact(d,W,3.5,0,{...J,lastSupport:{x:3.5,z:0,y:2.32,stage:'plank'}})?.y,2.5);
 assert.equal(shoreJumpContact(d,W,3.5,0,{...J,lastSupport:{x:4.5,z:0,y:2.32,stage:'plank'}}),null);
});

test('late and buffered inputs keep collision without a midair boost or a fabricated deck',async()=>{
 const {updateShoreJump}=await import('../js/shipAccess.js');
 const D=fixture(),W={...actor(2.6,4.4,0),jumpQ:true,jumps:6};
 W.body.ledge=true;
 const world={deckAt:()=>null};
 const j=updateShoreJump(null,D,W,world,[-1,0]);
 assert.equal(j.seq,6);assert.equal(j.plan.entered,false);assert.equal(j.plan.height,undefined);
 W.jumps++;W.jumpQ=false;W.body.ledge=false;W.body.vy=5;
 assert.equal(updateShoreJump(j,D,W,world,null),j);
 W.body.jumpBuffer=.08;W.body.vy=-4;
 assert.equal(updateShoreJump(null,D,W,world,null).seq,7);
 assert.equal(updateShoreJump(null,{...D,visit:{}},W,world,null),null);
 W.body.swim=true;assert.equal(updateShoreJump(j,D,W,world,null),null);
});
