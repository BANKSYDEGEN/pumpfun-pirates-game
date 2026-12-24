import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createHarborReveal} from '../js/dock/gpuWarmup.js';
import {readFileSync} from 'node:fs';
const read = file => readFileSync(new URL('../js/'+file,import.meta.url),'utf8');
const dock=read('dock/index.js'), body=read('onfoot/pirate.js'), main=read('main.js');
function part(src,start,end) {
  const a=src.indexOf(start), b=src.indexOf(end,a);
  assert.ok(a>=0 && b>a,start);
  return src.slice(a,b);
}

function bench(){
  const actions=[], idle=[], frames=[], tasks=[], ship={mesh:{},yaw:1.5};
  const ctx={acts:{style:{display:'flex'},classList:new Set(['berth-four'])},actA:null,actB:'SET SAIL',actC:null,actD:'EXIT HELM',uiSig:'helm',
    ctx:{},performance:{now:()=>1000},on:true,markCanoeSites(){},world:{},scene:{},renderer:null,camera:{},createHarborReveal,mobileDev:true,navigator:{},document:{hidden:false,documentElement:{classList:{add(){}}}},
    window:{requestIdleCallback:fn=>idle.push(fn)},requestAnimationFrame:fn=>frames.push(fn),
    setTimeout:fn=>tasks.push(fn),controls:{enabled:true},closeBoard(){},toast(){},
    firstDockHelm:()=>true,canDeckWalk:()=>true,seaDeck:()=>true,P:()=>ship,anyModalOpen:()=>false,
    maintainPlank(){}, docking:{berth:{id:'B1'}},root:{visible:false},fig:null,disposed:false,
    prepare(){if(!ctx.fig){ctx.fig={}; actions.push('build');}},
    walker:{w:{},enter(x,z,yaw){actions.push([x,this.w.y,z,yaw,this.w.dist]);ctx.root.visible=true;}},
    moored:{mesh:ship.mesh,berth:'B1',surface:{deck:{route:{stand:{x:4,y:2,z:3}}},global:(...p)=>p}}};
  ctx.acts.classList.remove=ctx.acts.classList.delete;
  ctx.accessFrame=()=>ctx.moored;
  const api=vm.runInNewContext(
    part(body,'let waitingForDraw=','  let ph = 0, blend')+
    'const pirate={prepare,prepareAfterDraw};'+
    part(dock,'let deckWalk=null,','  function afterHarborDraw()')+
    part(dock,'  function afterHarborDraw()','\n  }')+'\n  }'+
    part(dock,'function startDeckWalk(', 'function liveShipPoint(')+
    '({startDeckWalk,afterHarborDraw,get pending(){return helmFrames}})',ctx);
  return {api,ctx,actions,idle,frames,tasks};
}

test('cold press exits at the wheel immediately, a duplicate is ignored and cached rig work waits for a draw',()=>{
  const {api,ctx,actions,idle,frames,tasks}=bench();
  api.afterHarborDraw();
  assert.ok(api.startDeckWalk(false,true));
  assert.equal(ctx.controls.enabled,false);
  assert.equal(ctx.acts.style.display,'none');
  assert.equal(ctx.acts.classList.has('berth-four'),false);
  assert.equal(ctx.actB,null);
  assert.equal(ctx.actD,null);
  assert.equal(api.startDeckWalk(false,true),false);
  assert.equal(idle.length,0); // no additional resident mobile rig
  assert.deepEqual(actions,[[4,2,3,1.5,2.3]]);
  assert.equal(api.pending,2);
  frames.shift()();
  api.afterHarborDraw();
  assert.equal(actions.length,1);
  assert.equal(api.pending,1);
  tasks.shift()();
  assert.equal(actions[1],'build');
  api.afterHarborDraw();
  assert.equal(api.pending,0);
});

test('invalid entry does not start work and a rapid return before first draw skips the hidden rig',()=>{
  const {api,ctx,frames,tasks,actions}=bench();
  ctx.anyModalOpen=()=>true;
  assert.equal(api.startDeckWalk(false,true),false);
  assert.equal(api.pending,0);
  assert.equal(frames.length,0);
  ctx.anyModalOpen=()=>false;
  assert.ok(api.startDeckWalk(true,true));
  ctx.root.visible=false;
  frames.shift()();tasks.shift()();
  assert.equal(actions.length,1);
});

test('a pending automatic resolution change cannot resize either protected draw, then sampling resumes',()=>{
  const {api}=bench();
  const samples=[];
  const ctx={dock:{get helmTransition(){return api.pending>0;}}, ADAPT:{t0:12},
    playerView:{presenting:false},localPerf:null,adaptResolution:()=>samples.push(ctx.ADAPT.t0)};
  const run=vm.runInNewContext('()=>{'+part(main,'if(dock?.helmTransition||dock?.pierTransition) ADAPT.t0=0;', '  const running = game.state')+'}',ctx);
  assert.ok(api.startDeckWalk(false,true));
  run();api.afterHarborDraw();
  run();api.afterHarborDraw();
  assert.deepEqual(samples,[]);
  assert.equal(ctx.ADAPT.t0,0);
  run();
  assert.deepEqual(samples,[0]);
  ctx.playerView.presenting=true;
  run();
  assert.deepEqual(samples,[0]);
});
