import test from 'node:test';
import assert from 'node:assert/strict';
import {pool,dart,hit} from '../js/tavern/layout.js';
import {rack,dartPoints,poolPoint,boardPoint,tableAim,THROW_LINE,FACE_X} from '../js/tavern/sports.js';

function sight(origin, destination) {
 const d=destination.toArray().map((v,i)=>v-origin[i]),l=Math.hypot(...d);
 return d.map(v=>v/l);
}
const poolAt=(feet,target,cue=rack()[0])=>tableAim('pool',feet,sight(feet,poolPoint(...target)),cue);
const dartAt=(feet,target)=>tableAim('darts',feet,sight(feet,boardPoint(...target)));
test('first-person cue line requires standing on the actual shooting side of the ball',()=>{
 const left=[pool[0]-2.62,1.55,pool[1]],right=[pool[0]+2.62,1.55,pool[1]];
 assert.ok(Math.abs(poolAt(left,[610,283]).angle)<1e-8);
 assert.equal(poolAt(right,[610,283]).hint,'Walk behind the shot line');
 assert.ok(Math.abs(poolAt(right,[88,283]).angle-Math.PI)<1e-8);
 const front=[pool[0],1.55,pool[1]+1.72];
 assert.ok(Math.abs(poolAt(front,[240,116]).angle+1.69)<.01);
 assert.equal(poolAt(left,[260,283]).hint,'Aim past the cue ball');
 assert.equal(poolAt(left,[610,283],{...rack()[0],out:true}).hint,'Wait for the cue ball');
 assert.equal(tableAim('pool',left,[0,1,0],rack()[0]).hint,'Look down at the felt');
});
test('native layout has solid rails and a walkable circuit around the four sides',()=>{
 for(const [dx,dz] of [[0,0],[-2.25,0],[0,-1.4],[2.25,0],[0,1.4]])assert.equal(hit(pool[0]+dx,pool[1]+dz),true);
 const route=[[-2.62,-1.67],[2.62,-1.67],[2.62,1.67],[-2.62,1.67],[-2.62,-1.67]];
 for(let j=1;j<route.length;j++)for(let i=0;i<=40;i++){
  const [a,b]=route[j-1],[c,d]=route[j],t=i/40;
  assert.equal(hit(pool[0]+a+(c-a)*t,pool[1]+b+(d-b)*t),false,`route ${j}/${i}`);
 }
});
test('first-person darts align the physical scorer to the center gaze behind the oche',()=>{
 const start=[THROW_LINE+.3,1.55,dart[1]];
 const bull=dartAt(start,[320,320]);assert.equal(dartPoints(bull.x,bull.y)[0],50);
 const top=dartAt(start,[320,320-103*234/170]);assert.equal(dartPoints(top.x,top.y)[0],60);
 assert.ok(bull.origin[0]>FACE_X&&bull.origin[0]<start[0]);
 assert.equal(dartAt([THROW_LINE-.12,1.55,dart[1]],[320,320]).hint,'Stand just behind the brass throw line');
 assert.equal(dartAt([THROW_LINE+.3,1.55,dart[1]+1.25],[320,320]).hint,'Stand just behind the brass throw line');
 assert.equal(tableAim('darts',start,[1,0,0]).hint,'Face the dartboard');
 assert.equal(dartAt(start,[320,20]).hint,'Aim at the dartboard');
});
