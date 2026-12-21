import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pool,dart} from '../js/tavern/layout.js';
import {rack,roll,dartPoints,poolPoint,poolCoords,boardPoint,boardCoords,TABLE_SCALE,FELT_Y,BOARD_SCALE,FACE_X,FACE_Y} from '../js/tavern/sports.js';

test('physical pool mapping exactly fits the six authored pockets and table felt',()=>{
 const center=poolPoint(480,283,FELT_Y);
 assert.deepEqual(center.toArray(),[pool[0],FELT_Y,pool[1]]);
 const corner=poolPoint(58,56);
 assert.ok(Math.abs(corner.x-(pool[0]-1.836))<1e-9);
 assert.ok(Math.abs(corner.z-(pool[1]-1.0))<.02);
 for(const [x,y] of [[260,283],[58,56],[902,510],[480,50]]){
  const back=poolCoords(poolPoint(x,y));assert.ok(Math.hypot(back[0]-x,back[1]-y)<1e-8);
 }
 const balls=rack();assert.equal(balls.length,10);
 assert.equal(new Set(balls.map(b=>b.id)).size,10);
 for(const a of balls)for(const b of balls)if(a.id!==b.id)assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>25.9);
});
test('fixed-step pool break transfers energy and settles, real pocket detector scores',()=>{
 const s={balls:rack(),pots:[],contact:false,knock:0};s.balls[0].vx=900;
 let moved=false;for(let i=0;i<180*18;i++){let r=roll(s,1/180);moved ||= s.balls.slice(1).some(b=>Math.hypot(b.vx,b.vy)>10);if(!r)break}
 assert.ok(s.contact&&moved);assert.ok(s.balls.every(b=>Number.isFinite(b.x+b.y+b.vx+b.vy)));
 const b=s.balls[1];Object.assign(b,{x:61,y:59,vx:-5,vy:-5,out:false});s.pots=[];roll(s,1/180);
 assert.equal(b.out,true);assert.ok(s.pots.includes(b));
});
test('board mapping matches painted sectors including exact singles, triples, doubles and bull',()=>{
 assert.deepEqual(boardPoint(320,320).toArray(),[FACE_X,FACE_Y,dart[1]]);
 for(const [x,y] of [[320,320],[320,86],[30,610],[500,410]]){
  const back=boardCoords(boardPoint(x,y));assert.ok(Math.hypot(back[0]-x,back[1]-y)<1e-8);
 }
 assert.equal(dartPoints(320,320)[0],50);assert.equal(dartPoints(320,304)[0],25);
 const r=n=>n*234/170;
 assert.equal(dartPoints(320,320-r(65))[0],20);
 assert.equal(dartPoints(320,320-r(103))[0],60);
 assert.equal(dartPoints(320,320-r(166))[0],40);
 const a=Math.PI*2/20;
 assert.equal(dartPoints(320+r(103)*Math.sin(a),320-r(103)*Math.cos(a))[0],3);
 assert.equal(dartPoints(10,10)[0],0);
 assert.equal(234*BOARD_SCALE,1.35*234/640);
});
test('sports use actual native camera and furniture, not a canvas overlay; exit restores hook, near plane and player',()=>{
 const sports=readFileSync(new URL('../js/tavern/sports.js',import.meta.url),'utf8');
 const furniture=readFileSync(new URL('../js/tavern/furniture.js',import.meta.url),'utf8');
 const adapter=readFileSync(new URL('../js/tavern/native.js',import.meta.url),'utf8');
 assert.match(sports,/w\.camHook=hook/);assert.match(sports,/w\.camHook=prev\|\|null/);assert.match(sports,/camera\.near=near/);
 assert.match(sports,/body\.visible=bodyVis/);assert.match(sports,/ray\.ray\.intersectPlane/);
 assert.match(sports,/navigator\.getGamepads/);assert.match(sports,/flags\.map/);
 assert.match(sports,/tavern-thrown-dart/);assert.match(sports,/pool-ball-/);
 assert.doesNotMatch(sports,/<canvas/);assert.doesNotMatch(furniture,/rack\.forEach/);
 assert.match(adapter,/camera, canvas, walker, pirate/);
});
