import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chartBearing,chartZoomAt,chartFit} from '../js/dock/treasureMap.js';
import {describeTreasure,huntStage} from '../js/dock/treasure.js';
import {DIG_SPOTS} from '../js/island/digSpots.js';
test('compass chart uses true north -Z and exact distances',()=>{
 const o={x:0,z:0};
 for(const [x,z,dir,deg] of [[0,-5,'N',0],[5,0,'E',90],[0,5,'S',180],[-5,0,'W',270]]) {
  assert.deepEqual(chartBearing(o,{x,z}),{distance:5,dir,deg});
 }
 assert.equal(chartBearing(null,o),null);
});
test('pan-zoom keeps the world coordinate under the cursor stable',()=>{
 const v={x:100,z:-20}, next=chartZoomAt(v,2,5,300,-50);
 assert.equal(v.x+300/2,next.x+300/5);
 assert.equal(v.z-50/2,next.z-50/5);
 assert.equal(chartFit(1016,516,{w:1000,h:500,k:2}),2);
});
test('every live server map has a readable area and clue; islets use actual marked position',()=>{
 const live=DIG_SPOTS.filter(s=>s.active);
 assert.equal(live.length,20);
 for(const s of live) {
  const d=describeTreasure({spot:s.id,tier:s.id==='cave'?'legendary':'rare',source:'boss'},s);
  assert.ok(d.title!=='Island cache'&&d.clue.length>30);
  if(s.needs){assert.ok(d.landmark&&d.clue.includes(Math.round(chartBearing(d.landmark,s).distance)+' m'));}
 }
});
test('hunt stage is presentation only and never calls a dig from the map',()=>{
 assert.equal(huntStage({foot:false},{r:4},{distance:0}).step,0);
 assert.equal(huntStage({foot:true},{r:4},{distance:75}).step,0);
 assert.equal(huntStage({foot:true},{r:4},{distance:40}).step,1);
 assert.equal(huntStage({foot:true},{r:4},{distance:40}).text,'2 · Search nearby at the chart mark');
 assert.equal(huntStage({foot:true},{r:4},{distance:4}).step,2);
});
