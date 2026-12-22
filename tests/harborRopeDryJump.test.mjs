import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dryRopeReach} from '../js/shipAccess.js';

const walker={x:0,z:0}, actualLip=3.98, takeoff=1.10;
const realDry=(x,z)=>x>=actualLip&&x<=8&&Math.abs(z)<3?2.75:null;
const dry=(deckAt=realDry,blocked=()=>false)=>({deckAt,blocked});
test('bounded running takeoff reaches a berth lip based on its actual dry footprint',()=>{
 const J=dryRopeReach(walker,dry(),1,0,takeoff,3.02);
 assert.ok(J&&J.speed>6.4&&J.speed<=9.6&&J.height<=1.72);
 assert.ok(dryRopeReach(walker,dry(),1,0,takeoff,3.22));
});
test('wet only, very close, distant, over-high and blocked dock lips retain normal jump',()=>{
 assert.equal(dryRopeReach(walker,dry(()=>null),1,0,takeoff,3.22),null);
 assert.equal(dryRopeReach(walker,dry(x=>x>2.4?2.7:null),1,0,takeoff,3.22),null);
 assert.equal(dryRopeReach(walker,dry(x=>x>8?2.7:null),1,0,takeoff,3.22),null);
 assert.equal(dryRopeReach(walker,dry(x=>x>4?5:null),1,0,takeoff,3.22),null);
 assert.equal(dryRopeReach(walker,dry(realDry,x=>x>2.4&&x<2.8),1,0,takeoff,3.22),null);
 assert.equal(dryRopeReach(walker,dry((x,z)=>Math.abs(z)<.12?realDry(x,z):null),1,0,takeoff,3.22),null);
});
