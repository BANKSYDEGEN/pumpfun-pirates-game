import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dockBoardLanding,shoreJumpFloor,planShoreJump} from '../js/shipAccess.js';

const ladders=[-1,1].map(side=>({side,L:{x:side*2.2,y:2.525,z:0},R:{x:side*3.1,y:2.6,z:0}}));
function fixture(sample){
 return {frame:{yaw:Math.PI/2},surface:{global:(x,y,z)=>[z+20,y+1,5-x],deck:{layers:sample}},bridge:{ladders}};
}
const plain=(x,z)=>Math.abs(x)<2.32&&Math.abs(z)<.3?[{stage:'deck',y:2.5}]:[];
test('uses nearest rope in world coordinates, a real main deck footprint and inward heading',()=>{
 assert.deepEqual(dockBoardLanding(fixture(plain),{x:20,z:1})?.position,[20,3.5,3]);
 assert.deepEqual(dockBoardLanding(fixture(plain),{x:20,z:9})?.position,[20,3.5,7]);
 assert.equal(dockBoardLanding(fixture(plain),{x:20,z:1})?.yaw,0);
});
test('tries next real slot when a rope is obstructed; never falls back to a hold or helm',()=>{
 const source={x:20,z:1};
 assert.equal(dockBoardLanding(fixture((x,z)=>x>0?[]:plain(x,z)),source)?.position[2],7);
 assert.equal(dockBoardLanding(fixture(()=>[{stage:'hold',y:2.5},{stage:'deck',y:5.5}]),source),null);
 assert.equal(dockBoardLanding({...fixture(plain),bridge:null},source),null);
});
test('physical boarding samples only a reachable actual plank or open main deck layer',()=>{
 const D={frame:{scale:1},mesh:{userData:{walkInfo:{boardingBay:{z:0,half:.60,rim:3.0}}}},surface:{local:(x,z)=>[x,z],global:(x,y,z)=>[x,y+1,z],deck:{layers:(x,z)=>Math.abs(x)>3&&Math.abs(x)<4&&Math.abs(z)<.48?[{stage:'plank',y:2.4}]:Math.abs(x)>1.4&&Math.abs(x)<3?[{stage:'deck',y:2.5}]:[{stage:'hold',y:0}]}}};
 const W={body:{y:3.7,swim:false},swim:false};
 assert.equal(shoreJumpFloor(D,W,3.5,0),3.4);
 assert.equal(shoreJumpFloor(D,W,-2.2,0),3.5);
 assert.equal(shoreJumpFloor(D,W,3.5,.55),null);
 assert.equal(shoreJumpFloor(D,W,1,0),null);
 assert.equal(shoreJumpFloor(D,{body:{y:3.1}},3.5,0),null);
 assert.equal(shoreJumpFloor(D,{body:{y:3.7,swim:true}},3.5,0),null);
});
test('dock prompts never offer teleport boarding; only dry authored dock jumps may receive assistance',()=>{
 const js=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
 assert.doesNotMatch(js,/label:\s*'BOARD SHIP'/);
 assert.doesNotMatch(js,/function boardFromDock/);
 assert.match(js,/updateShoreJump\(shoreJump,target,W,world/);
 const access=readFileSync(new URL('../js/shipAccess.js',import.meta.url),'utf8');
 assert.match(access,/const dry=Number.isFinite\(world.deckAt\(W.x,W.z\)\)/);
 assert.match(access,/dry&&!b.air&&planShoreJump/);
 assert.match(js,/W.jumps>shoreJump.seq&&!W.body.air&&!W.swim/);
 assert.match(js,/Math.abs\(W.y-y\)<.08&&currentBoarding\(D\)/);
 assert.match(js,/goAboard: boardLocal/);
});


test('authored extended planks land on either side beyond the gunwale cut, then keep the open deck',()=>{
 const D={frame:{scale:1},mesh:{userData:{walkInfo:{boardingBay:{z:0,half:.65,rim:3,plank:{start:2.7,end:4,z:.925,hw:.225,y:3}}}}},
  surface:{local:(x,z)=>[x,z],global:(x,y,z)=>[x,y,z],deck:{layers:(x,z)=>{
    if(Math.abs(x)>2.7&&Math.abs(x)<4&&z>=.70&&z<1.15)return [{stage:'plank',y:3}];
    if(Math.abs(x)>=.4&&Math.abs(x)<=2.78)return [{stage:'hold',y:1},{stage:'deck',y:3}];
    return [{stage:'room',y:2.4},{stage:'hold',y:1}];
  }}}};
 const world={deckAt:x=>Math.abs(x)>6.35?2.7:null,blocked:()=>false};
 for(const side of [-1,1]){
   const W={x:side*6.45,z:.92,body:{y:2.7,air:false},swim:false};
   const jump=planShoreJump(D,W,world,[-side,0]);
   assert.equal(jump.side,side);assert.ok(jump.pace.speed>=7.6&&jump.height<=1.9);
   assert.equal(shoreJumpFloor(D,W,side*3.3,.92,jump),null,'feet cannot land from below');
   W.body.y=3.4;
   assert.equal(shoreJumpFloor(D,W,side*3.3,.92,jump),3,'plank need not be inside the rope window');
   assert.equal(shoreJumpFloor(D,W,side*2,.92,jump),null,'cannot enter an uncut side before a plank is crossed');
   jump.entered=true;
   assert.equal(shoreJumpFloor(D,W,side*2,1.25,jump),3,'diagonal landing stays supported after the plank seam');
   assert.equal(shoreJumpFloor(D,W,0,0,jump),null,'no floor in cabin or hold');
   W.body.y=2.7;assert.equal(planShoreJump(D,W,world,[side,0]),null);
   assert.equal(planShoreJump(D,W,{...world,blocked:()=>true},[-side,0]),null);
   assert.equal(planShoreJump({...D,atSea:true},W,world,[-side,0]),null);
   assert.equal(planShoreJump(D,{...W,swim:true},world,[-side,0]),null);
 }
});
