import test from 'node:test';
import assert from 'node:assert/strict';
import {createScubaOutfitGrace,exteriorRopeWet} from '../js/dock/autoScuba.js';

test('wet rope latch uses physical feet, not the climb locomotion state',()=>{
 const ride={exteriorRope:true};
 assert.equal(exteriorRopeWet(ride,-.75,.15),true);
 assert.equal(exteriorRopeWet(ride,.16,.15),false);
 assert.equal(exteriorRopeWet(ride,-.75,null),false);
 assert.equal(exteriorRopeWet({manualLadder:true},-.75,.15),false);
});

test('dry grace is three seconds from last physical exit and rearms on reentry',()=>{
 let t=0;const grace=createScubaOutfitGrace({now:()=>t});
 const flags={eligible:true,owned:true,equipped:true};const step=wet=>grace.step({...flags,wet});
 assert.equal(step(false),false);assert.equal(step(true),true);
 t=8000;assert.equal(step(true),true); // held below water on any rung, not a mount timeout
 t=12000;assert.equal(step(false),true);
 t=14999;assert.equal(step(false),true);
 t=15000;assert.equal(step(false),false);
 t=22000;assert.equal(step(true),true);
 t=24000;assert.equal(step(false),true);
 t=25000;assert.equal(step(true),true); // reverse into water before expiry
 t=28000;assert.equal(step(false),true);
 t=30999;assert.equal(step(false),true);
 t=31000;assert.equal(step(false),false);
 assert.equal(step(true),true);
 assert.equal(grace.step({...flags,owned:false,wet:true}),false);
 assert.equal(step(false),false); // cannot leak appearance into another identity
 assert.equal(step(true),true);grace.reset();assert.equal(step(false),false);
});
