import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {POOL_FELT,POOL_HEIGHT,POOL_TOP,pool,hit} from '../js/tavern/layout.js';
import {furnishings} from '../js/tavern/furniture.js';
import {FELT_Y,poolPoint,poolShotEye,rack} from '../js/tavern/sports.js';

test('actual box and turned leg dimensions share the lowered physics profile and keep the old footprint',()=>{
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);
 for(const low of [false,true]){
  const boxes=[],cyls=[];
  furnishings({low,rand:()=>.7,box:(...p)=>boxes.push(p),cyl:(...p)=>cyls.push(p),beam(){},ball(){},mesh(){}});
  const [x,z]=pool;
  const bed=boxes.find(p=>p[0]===x&&p[2]===z&&p[3]===3.672);
  assert.ok(bed);near(bed[1]+bed[4]/2,POOL_FELT);
  const rim=boxes.find(p=>p[0]===x&&Math.abs(p[2]-z)>1.17&&Math.abs(p[2]-z)<1.185&&p[3]===4.005);
  assert.ok(rim);near(rim[1]+rim[4]/2,POOL_TOP);
  const foot=cyls.find(p=>p[0]===x+1.64&&p[2]===z+.873&&p[3]===.179);
  assert.ok(foot);near(foot[1]-foot[5]/2,.001*POOL_HEIGHT);
  const cue=rack()[0];
  assert.equal(FELT_Y,POOL_FELT);
  assert.ok(poolPoint(cue.x,cue.y).y>FELT_Y);
  assert.ok(poolPoint(cue.x,cue.y).y<.9);
  assert.ok(hit(x,z,.05,POOL_TOP));
  assert.ok(!hit(x,z,.05,POOL_TOP+.1));
 }
});
test('eye request exists only for an aiming or winding-up local pool turn',()=>{
 const active={poolAssist:true,rival:false,over:false,rolling:false};
 assert.equal(poolShotEye(active),true);
 for(const k of ['rival','over','rolling'])assert.equal(poolShotEye({...active,[k]:true}),false,k);
 assert.equal(poolShotEye({...active,poolAssist:false}),false);
});
test('temporary shot view is supplied to the signed-in player view without replacing persistent profile',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 assert.match(read('js/playerView.js'),/desired=opts.first\|\|xr\(\)\|\|poolEye/);
 assert.match(read('js/dock/index.js'),/tavern\?\.pub\?\.poolShotEye/);
 assert.match(read('js/tavern/sports.js'),/restoreOrbit\(\);shotEye=poolAssist=worldMode=false/);
});
