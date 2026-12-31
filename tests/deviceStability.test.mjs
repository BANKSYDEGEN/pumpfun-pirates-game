import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { renderPixelRatio, phoneBufferBudget, resolutionSteps, adaptiveDownThreshold } from '../js/graphicsBudget.js';
import { compactIOS, adaptPlan, compactAdaptPlan } from '../js/phoneMode.js';

const read = file => readFileSync(new URL('../js/' + file, import.meta.url), 'utf8');
const main = read('main.js');
const section = (s, a, b) => {
  const i = s.indexOf(a), j = s.indexOf(b, i);
  assert.ok(i >= 0 && j > i);
  return s.slice(i, j);
};

test('older iPhones, low RAM phones and graphics recovery cap the very first allocation', () => {
  const old = compactIOS('Mozilla/5.0 (iPhone; CPU iPhone OS 15_8 like Mac OS X)');
  assert.ok(old);
  const first = budget => renderPixelRatio(667, 375, 1.5, false, phoneBufferBudget(budget));
  assert.equal(first({legacy: old}), 1);
  assert.equal(first({memory: 2}), 1);
  assert.equal(first({memory: 4}), 1.25);
  assert.equal(first({recovery: true}), .875);
  assert.equal(first({memory: 8}), 1.5);
  for (const options of [{legacy: true}, {compact: true}, {memory: 4}, {memory: 8}, {recovery: true}]) {
    const budget = phoneBufferBudget(options);
    for (const [w,h] of [[414,896],[1366,1024],[1024,1366],[2560,1600],[390,844]]) {
      const r = renderPixelRatio(w,h,2,false,budget);
      assert.ok(Math.floor(w*r)*Math.floor(h*r) <= budget.pixels);
      assert.ok(r <= budget.ratio);
      assert.equal(renderPixelRatio(h,w,2,false,budget), r);
    }
  }
  assert.equal(renderPixelRatio(1920,1080,2,true),2);
});

test('4K High retains two lower steps for slow frames and recovers after resizing', () => {
  const cap = renderPixelRatio(3840,2160,1);
  assert.deepEqual(resolutionSteps(cap, adaptPlan(cap).steps),[cap, cap*.875, .5]);
  assert.deepEqual(resolutionSteps(cap, adaptPlan(cap).steps, false),[cap]);
  assert.deepEqual(resolutionSteps(1.25, compactAdaptPlan(1.25).steps),[1.25,1.125,1,.875,.75]);
  const state = { cap:1, steps:[] };
  let width=1920, height=1080, size=[width,height], ratio=1;
  const canvas={style:{}}, surfaces=[], targets=[];
  const ctx = {
    viewSize:()=>[width,height], screenCap:(w,h)=>renderPixelRatio(w,h,1),
    compact:false, compactAdaptPlan, adaptPlan, resolutionSteps, adaptSubNative:true, ADAPT:state,
    renderer:{xr:{},getPixelRatio:()=>ratio, getSize:o=>{[o.x,o.y]=size;},
      setDrawingBufferSize(w,h,r) {
        size=[w,h];ratio=r;canvas.width=Math.floor(w*r);canvas.height=Math.floor(h*r);
        surfaces.push([w,h,r]);
      }},
    document:{documentElement:{style:{setProperty(){}}}}, window:{scrollTo(){}},
    composer:{userData:{},setSize:(...s)=>targets.push(s)}, canvas,
    THREE:{Vector2:class {},MathUtils:{degToRad:a=>a*Math.PI/180}},
    fx:{setScale(){}}, fitCamera(){},camera:{fov:55},camLow:false, updateRotateHint(){}
  };
  const resize=vm.runInNewContext(section(main,'function resizeSurface(', 'resizeSurface(innerWidth')+
    section(main,'const viewportSize = new THREE.Vector2();','let resizeQueued =')+'\nonResize', ctx);
  width=3840; height=2160; resize(); resize();
  assert.deepEqual(surfaces,[[3840,2160,cap]]);
  assert.deepEqual(targets,[[2560,1440]]);
  assert.equal(canvas.style.width,'3840px');
  resize(state.steps[2]); resize();
  assert.deepEqual(targets[1],[1920,1080]);
  assert.equal(surfaces.length,2);
  resize(cap);
  width=1920; height=1080; resize();
  assert.equal(state.cap,1);
  assert.equal(ratio,1);
  ctx.renderer.xr.isPresenting=true;
  resize(.75);
  assert.equal(ratio,1);
});

test('loading uses a poster on memory-sensitive devices and leaves regular playback available', () => {
  const code = section(read('boot.js'), '(function preloadShipKit()', '// Recover from real startup errors');
  for (const [ua, ram, recovery, poster] of [
    ['iPhone OS 15_7',undefined,false,true],['iPhone OS 17_1',undefined,false,false],
    ['Android',4,false,true],['Android',8,false,false],['Win',4,false,false],['Win',16,true,true]
  ]) {
    const ctx={navigator:{userAgent:ua,deviceMemory:ram,hardwareConcurrency:6},location:{search:''},URLSearchParams,
      document:{head:{appendChild(){}},createElement:()=>({})},matchMedia:()=>({matches:false}),
      sessionStorage:{getItem:()=>recovery?JSON.stringify({n:1,ts:Date.now()}):null}};
    vm.runInNewContext(code,ctx);
    assert.equal(ctx.__pfpPosterOnly,poster,ua);
  }
});

test('4K auto resolution ignores a single dip, sheds load, then waits for stable recovery', () => {
  const cap = 2/3, plan=adaptPlan(cap);
  let current=cap, clock=10000;
  const ADAPT={...plan,steps:resolutionSteps(cap,plan.steps),cap,t0:0,slow:0,fast:0,warm:1,downAt:0};
  const ctx={ADAPT, ADAPT_OFF:false, game:{state:'playing'}, document:{hidden:false},
    glLost:false, dockCover:null, isMobile:false,compact:false, adaptiveDownThreshold, adaptSubNative:true,
    performance:{now:()=>clock},renderer:{getPixelRatio:()=>current},onResize:ratio=>{current=ratio;}};
  const tick=vm.runInNewContext(section(main,'function adaptResolution()', 'const viewSeaOffset')+'\nadaptResolution',ctx);
  function sample(fps){
    tick();
    for(let i=1;i<=2*fps;i++){if(i===2*fps)clock+=2000;tick();}
    return current;
  }
  assert.equal(sample(40),cap);
  assert.equal(sample(60),cap);
  assert.equal(sample(40),cap);
  assert.equal(sample(40),cap*.875);
  assert.equal(sample(40),cap*.875);
  assert.equal(sample(19),.5);
  assert.equal(sample(60),.5);
  assert.equal(sample(60),.5);
  assert.equal(sample(60),cap*.875);
  for(let i=0;i<5;i++)sample(60);
  assert.equal(current,cap);
  ctx.document.hidden=true;
  sample(8);
  assert.equal(current,cap);
});
