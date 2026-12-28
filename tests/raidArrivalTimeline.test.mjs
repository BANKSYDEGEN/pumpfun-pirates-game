import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compileArrivalLane,compileRoute,parseArrivalPlan,sampleArrival,sampleRoute} from '../js/dock/raidArrivalTimeline.js';
const manifest={routeRev:'a'.repeat(64),lanes:[1,2,3].map(i=>({lane:i,shipClass:0,ship:[[i*40,0],[i*40,48]],deckExit:[0,3.5],deckY:1.2,ropeRim:2.2,swim:[[i*40,49],[i*40,60]],march:[[i*40,60],[i*40,86],[i*40+10,100]]}))};
const scheduledAt=1000000,lanes=manifest.lanes.map(compileArrivalLane),battleNotBefore=scheduledAt+Math.max(...lanes.map(l=>l.readyMs))+5000,raw={version:1,routeRev:manifest.routeRev,scheduledAt,battleNotBefore};
const plan=parseArrivalPlan(raw,manifest,scheduledAt+1);
test('manifest route integrity and exact immutable server clock',()=>{
 assert.ok(plan);assert.equal(parseArrivalPlan({...raw,routeRev:'b'.repeat(64)},manifest,scheduledAt+1),null);
 assert.equal(parseArrivalPlan({...raw,battleNotBefore:battleNotBefore-1},manifest,scheduledAt+1),null);
 assert.equal(parseArrivalPlan({...raw,scheduledAt:scheduledAt+10000},manifest,scheduledAt+1),null);
 assert.equal(compileRoute([[1,1],[1,1]]),null);assert.equal(compileArrivalLane({...manifest.lanes[0],march:[[1,1],[20,20]]}),null);
});
test('same absolute server time produces same shared vessel and crew positions',()=>{
 const a=sampleArrival(plan,scheduledAt+1000),b=sampleArrival(plan,scheduledAt+1000);
 assert.deepEqual(a,b);assert.equal(a[0].ship.z,4);assert.equal(a[0].state,'aboard');
 assert.equal(sampleArrival(plan,scheduledAt+12000)[0].state,'disembark');
 assert.equal(sampleArrival(plan,scheduledAt+15500)[0].state,'swim');
 const edge=scheduledAt+15500+lanes[0].swimMs;
 assert.equal(sampleArrival(plan,edge)[0].state,'march');assert.deepEqual(sampleArrival(plan,edge)[0].crew,{x:40,z:60,yaw:0});
 const done=sampleArrival(plan,battleNotBefore)[0];assert.equal(done.state,'ready');assert.equal(done.crew.x,50);assert.equal(done.crew.z,100);
});
test('route progress is arc length and does not overshoot',()=>{
 const r=compileRoute([[0,0],[0,3],[4,3]]);assert.deepEqual(sampleRoute(r,5),{x:2,z:3,yaw:Math.PI/2});assert.equal(sampleRoute(r,999).x,4);assert.equal(sampleRoute(r,-10).z,0);
});
