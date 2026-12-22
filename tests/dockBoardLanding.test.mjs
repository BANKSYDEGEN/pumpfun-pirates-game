import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dockBoardLanding,shoreJumpFloor} from '../js/shipAccess.js';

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
 const D={frame:{scale:1},mesh:{userData:{walkInfo:{boardingBay:{z:0,half:.60,rim:3.0}}}},surface:{local:(x,z)=>[x,z],global:(x,y,z)=>[x,y+1,z],deck:{layers:(x,z)=>Math.abs(x)>3&&Math.abs(x)<4?[{stage:'plank',y:2.4}]:Math.abs(x)>1.4&&Math.abs(x)<3?[{stage:'deck',y:2.5}]:[{stage:'hold',y:0}]}}};
 const W={body:{y:3.7,swim:false},swim:false};
 assert.equal(shoreJumpFloor(D,W,3.5,0),3.4);
 assert.equal(shoreJumpFloor(D,W,-2.2,0),3.5);
 assert.equal(shoreJumpFloor(D,W,3.5,.55),null);
 assert.equal(shoreJumpFloor(D,W,1,0),null);
 assert.equal(shoreJumpFloor(D,{body:{y:3.1}},3.5,0),null);
 assert.equal(shoreJumpFloor(D,{body:{y:3.7,swim:true}},3.5,0),null);
});
test('dock prompts never offer teleport boarding; jump must originate on a dry authored dock',()=>{
 const js=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
 assert.doesNotMatch(js,/label:\s*'BOARD SHIP'/);
 assert.doesNotMatch(js,/function boardFromDock/);
 assert.match(js,/W.jumpQ[^;]*Number.isFinite\(world.deckAt\(W.x,W.z\)\)/);
 assert.match(js,/W.jumps>shoreJump.seq&&!W.body.air&&!W.swim/);
 assert.match(js,/Math.abs\(W.y-y\)<.08&&D===moored/);
 assert.match(js,/goAboard: boardLocal/);
});
