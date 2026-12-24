import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHarborReveal} from '../js/dock/gpuWarmup.js';
import {dryRopeReach,beginDryPlankDraw,plankExitDraw} from '../js/shipAccess.js';

test('short pier hops borrow the real deck height for the camera only',()=>{
  const W={x:0,y:3.65,z:0,body:{air:true,airT:0}},lip={};
  const world={deckAt:x=>x>1.3?2.91:null,blocked:()=>false};
  assert.equal(dryRopeReach(W,world,1,0,.45,W.y,1.30,lip),null);
  assert.equal(lip.y,2.91);
  const J={jumpHeight:1.1,drawDryY:lip.y,crossed:true};
  J.draw=beginDryPlankDraw(J,W,{x:.04,y:3.9,z:-.08});
  const out={set(...v){this.v=v;}};
  assert.ok(plankExitDraw(out,J,W));
  assert.deepEqual(out.v,[.04,3.9,-.08]);
  W.body.airT=J.draw.horizon+.01;
  assert.ok(plankExitDraw(out,J,W));
  assert.deepEqual(out.v,[0,3.65,0]);
  const wet={};
  assert.equal(dryRopeReach(W,{...world,deckAt:()=>null},1,0,.45,W.y,1.30,wet),null);
  assert.equal(wet.y,undefined);
});

function prep(){
  const scene={},camera={},a={parent:scene},b={parent:scene},jobs=[];
  let hot=false,hold=false;
  const renderer={xr:{isPresenting:false},
    compile(root,c,s){jobs.push(root);assert.equal(s,scene);assert.equal(c,camera);return new Set([root]);},
    properties:{get:()=>({currentProgram:{isReady:()=>hot}})}};
  const api=createHarborReveal(renderer,scene,camera,()=>hold);
  return {a,b,jobs,...api,renderer,hold(v){hold=v;},hot(){hot=true;}};
}
test('first draws are staggered, active art stays visible through later jumps and requests never survive detachment',()=>{
  const {a,b,allow,afterDraw,hold,hot,jobs}=prep();
  const shared={};
  hold(true);assert.equal(allow(a,shared),false);afterDraw();assert.equal(jobs.length,0);
  hold(false);assert.equal(allow(a,shared),false);assert.equal(allow(b),false);
  assert.equal(jobs.length,0);
  afterDraw();assert.deepEqual(jobs,[a]);
  assert.equal(allow(a,shared),false);afterDraw();
  assert.equal(jobs.length,1);
  hot();assert.ok(allow(b,shared));
  hold(true);assert.ok(allow(a,shared));
  hold(false);assert.equal(allow(b),false);b.parent=null;afterDraw();
  assert.equal(jobs.length,1);
});
test('new gear batches, cancelled preparation, lost context, VR, failed and non-reporting drivers remain recoverable',()=>{
  const {a,allow,afterDraw,hold,jobs,renderer}=prep();
  const old=[],fresh=[];
  assert.equal(allow(a,old),false);hold(true);afterDraw();assert.equal(jobs.length,0);
  hold(false);renderer.getContext=()=>({isContextLost:()=>true});
  allow(a,old);afterDraw();assert.equal(jobs.length,0);
  renderer.getContext=()=>({isContextLost:()=>false});
  renderer.xr.isPresenting=true;
  assert.ok(allow(a,old));renderer.xr.isPresenting=false;
  allow(a,old);afterDraw();assert.equal(jobs.length,1);
  for(let i=0;i<60;i++)assert.equal(allow(a,old),false);
  assert.ok(allow(a,old));
  renderer.compile=()=>{throw Error('driver');};
  assert.equal(allow(a,fresh),false);afterDraw();assert.ok(allow(a,fresh));
  assert.equal(createHarborReveal(null,{},null,()=>false).allow(a),true);
});

const read=file=>readFileSync(new URL('../js/'+file,import.meta.url),'utf8');
const dock=read('dock/index.js');
function block(src,start,end){
  const a=src.indexOf(start),b=src.indexOf(end,a);
  assert.ok(a!==-1&&b>a);return src.slice(a,b);
}
function dockCase({atSea=false,wet=false,safe=true,apple=false,visit=false}={}){
  const calls=[];
  const W={x:210,z:-94,y:2.9,speed:4,swim:wet,body:{air:false},jumpQ:false};
  const D={visit,atSea,dockJump:{crossed:true},mesh:{userData:{}},offset:{set(){}},surface:{deck:{route:{}}}};
  const fixture={on:true,walker:{w:W},onFoot:false,controls:{},world:{deckAt:()=>wet?null:2.9},
    renderer:null,scene:{},camera:{},createHarborReveal,insideSafeZoneH:()=>safe,paceShoreCrew:apple,
    deckWaterOcclusion:{restore(){}},shipRest:{end(){}},clearHoldWater(){},ocean:null,
    removeCabinCrew(){},setLowerGunnersVisible(){},leaveDeckScope(){},setActs(){},document:{documentElement:{classList:{remove(){}}}},
    petF:{enter:w=>calls.push(w)},crewF:{enter:pace=>calls.push(pace)},D};
  const api=vm.runInNewContext(
    block(dock,'let deckWalk=null,','  const deckWaterOcclusion=')+
    block(dock,'function endDeckWalk(ashore)','  function leaveDeckScope()')+
    'deckWalk=D;({endDeckWalk,pierBusy,afterHarborDraw,get foot(){return onFoot;}})',fixture);
  return {api,calls,W};
}
test('a moored jump protects the landing and following draw, without reentering or stopping the walker',()=>{
  const {api,W,calls}=dockCase();
  assert.ok(api.pierBusy());api.afterHarborDraw();assert.ok(api.pierBusy());
  assert.ok(api.endDeckWalk(true));assert.ok(api.foot);
  assert.equal(W.speed,4);assert.deepEqual(calls,[true,W]);
  assert.equal(api.endDeckWalk(true),false);
  assert.ok(api.pierBusy());api.afterHarborDraw();assert.ok(api.pierBusy());
  api.afterHarborDraw();assert.equal(api.pierBusy(),false);
});
test('water and sea exits reserve draws but only safe crews or Low Apple use paced visibility',()=>{
  for(const [opts,pace] of [[{wet:true},true],[{atSea:true},true],[{safe:false},false],[{atSea:true,safe:false},false],[{wet:true,apple:true},true]]){
    const {api,calls}=dockCase(opts);api.endDeckWalk(true);
    assert.equal(calls[0],pace);
    assert.ok(api.pierBusy());api.afterHarborDraw();assert.ok(api.pierBusy());api.afterHarborDraw();assert.ok(!api.pierBusy());
  }
  assert.equal(dockCase({visit:true}).api.pierBusy(),false);
});

test('the radar yields after one slow row, respects its cap and stops as soon as a chart is ready',()=>{
  let rows=0,clock=0,cost=5;
  const fn=vm.runInNewContext('('+block(read('islandMap.js'),'function bakeRadar(n)','  function bakeRows(n)')+')',
    {performance:{now:()=>clock},get done(){return rows>=24;},again:false,bakeRows(n){rows+=n;clock+=cost;}});
  fn(14);assert.equal(rows,1);
  cost=0;fn(18);assert.equal(rows,19);
  assert.ok(fn(18));assert.equal(rows,24);
});

test('a slow GPU without parallel status gets only one submitted batch and is polled with zero timeout',()=>{
  const {renderer,a,b,allow,afterDraw,jobs,hot}=prep();hot();
  let count=0,deleted=0,waits=[];
  const gl={SYNC_GPU_COMMANDS_COMPLETE:1,TIMEOUT_EXPIRED:4,isContextLost:()=>false,
    fenceSync:()=>({}),deleteSync(){deleted++;},
    clientWaitSync(sync,flags,timeout){waits.push([flags,timeout]);return ++count<3?4:5;}};
  renderer.getContext=()=>gl;
  assert.equal(allow(a),false);afterDraw();
  for(let i=0;i<3;i++){
    assert.equal(allow(a),false);assert.equal(allow(b),false);
    assert.equal(jobs.length,1);afterDraw();
  }
  assert.deepEqual(waits,[[0,0],[0,0],[0,0]]);
  assert.ok(allow(a));assert.equal(jobs.length,2);assert.equal(deleted,1);
  afterDraw();assert.ok(allow(b));assert.equal(deleted,2);
});

test('an unresponsive fence cannot keep the next group off the pier indefinitely',()=>{
  const {renderer,a,b,allow,afterDraw,jobs,hot}=prep();hot();
  let flushes=0,deletes=0;
  const gl={TIMEOUT_EXPIRED:4,fenceSync:()=>({}),flush(){flushes++},
    clientWaitSync:()=>4,deleteSync(){deletes++}};
  renderer.getContext=()=>gl;
  allow(a);afterDraw();
  for(let i=0;i<5;i++){allow(a);allow(b);afterDraw();}
  assert.ok(allow(a));assert.deepEqual(jobs,[a,b]);
  assert.equal(deletes,1);assert.equal(flushes,2);
});

test('idle harbor draws can prepare unseen pier views without hiding them or touching a hot material',()=>{
  const scene={},camera={},jobs=[],hot={},cold={};
  const a={parent:scene,material:hot},b={parent:scene,material:cold,visible:true},removed={};
  const views=[removed,a,b];
  const renderer={properties:{get(m){return m===hot?{currentProgram:{}}:{};}},
    compile(root,c,s){assert.equal(c,camera);assert.equal(s,scene);jobs.push(root);return [];}};
  let held=true;
  const api=createHarborReveal(renderer,scene,camera,()=>held,views);
  api.afterDraw();assert.equal(views.length,3);
  held=false;
  const tree={parent:scene};
  api.allow(tree);api.afterDraw();assert.deepEqual(jobs,[tree]);assert.equal(views.length,3);
  api.afterDraw();assert.deepEqual(jobs,[tree,b]);assert.equal(views.length,2);assert.ok(b.visible);
  api.afterDraw();api.afterDraw();api.afterDraw();
  assert.deepEqual(jobs,[tree,b]);assert.equal(views.length,0);
});

test('leaving ship space at sea protects the whole flight and two actual contact draws',()=>{
  for(const swim of [true,false]){
    const {api,W}=dockCase({atSea:true});
    W.body.air=true;
    assert.ok(api.pierBusy());
    api.endDeckWalk(true);
    for(let i=0;i<24;i++){api.afterHarborDraw();assert.ok(api.pierBusy());}
    W.body.air=false;W.swim=swim;
    api.afterHarborDraw();assert.ok(api.pierBusy());
    api.afterHarborDraw();assert.ok(!api.pierBusy());
  }
});

test('parallel shader reflection waits for a free frame and a ready foam or splash program',()=>{
  const scene={},a={material:{},parent:scene},b={material:{},parent:scene};
  let ready=false,held=false,compiled=0,queries=0,uniforms=0,attrs=0;
  const map=new Map(),renderer={properties:{get:m=>map.get(m)},extensions:{has:()=>true},
    compile(o){compiled++;map.set(o.material,{currentProgram:{
      isReady(){queries++;return ready;},getUniforms(){uniforms++;},getAttributes(){attrs++;}
    }});}};
  const api=createHarborReveal(renderer,scene,{},()=>held,[[a,b]]);
  api.afterDraw();assert.equal(compiled,2);
  api.afterDraw();assert.equal(queries,1);assert.equal(uniforms,0);
  held=ready=true;
  api.afterDraw();assert.equal(queries,1);
  held=false;
  api.afterDraw();assert.equal(uniforms,1);assert.equal(attrs,1);
  api.afterDraw();api.afterDraw();assert.equal(uniforms,2);assert.equal(attrs,2);
});

test('a live jump accepts a reachable island beach and water but refuses cliffs, blockers and low dock approaches',()=>{
  const probe=block(dock,'const seaClear=W.jumpQ','          const J=W.jumpQ&&canExit');
  let dry=1,blocked=false,water=null,dockY=null;
  const D={atSea:true},ctx={W:{jumpQ:true},canExit:true,overboardFrame:D,
    liveShipPoint(frame,x,y,z){assert.equal(frame,D);return {x:x+5,y:y+.4,z:z-3};},
    world:{deckAt:()=>dockY,blocked:()=>blocked,water:()=>water,
      groundAtHeight(x,z,y){assert.equal(x,9);assert.equal(z,5);assert.equal(y,2.4);return dry;}}};
  const clear=vm.runInNewContext(probe+'seaClear',ctx);
  assert.ok(clear(4,2,8));dry=3;assert.ok(!clear(4,2,8));
  water=0;assert.ok(clear(4,2,8));blocked=true;assert.ok(!clear(4,2,8));
  blocked=false;dockY=3;assert.ok(!clear(4,2,8));dockY=2;assert.ok(clear(4,2,8));
});

test('without parallel status the driver must signal before looking up foam uniforms',()=>{
  const scene={},a={parent:scene,material:{}},b={parent:scene,material:{}};
  let held=false,signaled=false,deleted=0,reflected=0,waits=0;
  const gl={SYNC_GPU_COMMANDS_COMPLETE:1,TIMEOUT_EXPIRED:2,WAIT_FAILED:3,
    fenceSync:()=>({}),deleteSync(){deleted++;},clientWaitSync(sync,flags,timeout){
      assert.equal(flags,0);assert.equal(timeout,0);waits++;return signaled?4:2;}};
  const map=new Map(),renderer={getContext:()=>gl,properties:{get:m=>map.get(m)},
    compile(o){map.set(o.material,{currentProgram:{isReady(){throw Error('no KHR');},
      getUniforms(){reflected++;}}});}};
  const api=createHarborReveal(renderer,scene,{},()=>held,[[a,b]]);
  api.afterDraw();api.afterDraw();
  assert.equal(waits,1);assert.equal(deleted,0);assert.equal(reflected,0);
  held=signaled=true;
  api.afterDraw();assert.equal(waits,1);assert.equal(reflected,0);
  held=false;
  map.delete(b.material); // a disposed material drops its marker too
  api.afterDraw();api.afterDraw();
  assert.equal(reflected,1);assert.equal(deleted,2);assert.equal(waits,2);
});
