import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as THREE from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs', import.meta.url);
const { PHYS, bodyFX, newBody, placeBody, waterFX } = await import('../js/onfoot/physics.js');
const { createWalker } = await import('../js/onfoot/walker.js');

function build(low) {
  const scene = new THREE.Scene(), pirate = { object: new THREE.Group(), update() {} };
  scene.add(pirate.object);
  const fx = waterFX(scene, low), log = [];
  for (const key of ['ripple', 'splash']) {
    const act = fx[key];
    fx[key] = (...args) => { log.push([key, ...args]); act(...args); };
  }
  const gy = (_x,z) => z < 4 ? 0.28 - z * .18 : z < 12 ? -.44 : Math.max(-3, -.44 - (z-12)*.45);
  const world = { ground:gy, water:()=>0, blocked:()=>false };
  const old = globalThis.addEventListener; globalThis.addEventListener = () => {};
  let walker;
  try { walker = createWalker({ world, pirate, low, touch:low, canvas:new EventTarget(), camera:new THREE.PerspectiveCamera(55,1,.1,100) }); }
  finally { if (old === undefined) delete globalThis.addEventListener; else globalThis.addEventListener=old; }
  const {w} = walker;
  const move = on => { if (low) Object.assign(w.joy,{on,x:0,y:on ? -.65 : 0}); else w.keys.KeyW = on; };
  const until = fn => { for (let i=0;!fn()&&i<600;i++)walker.update(1/60); assert.ok(fn(),'walker reached target'); };
  walker.enter(0,0,0); w.look = Infinity;
  return {walker,w,fx,log,move,until};
}

for (const low of [false,true]) test(`actual ${low ? 'Low joystick' : 'desktop keyboard'} walker splashes once on shore, resumes a wake immediately and keeps the swim kick`, () => {
  const {walker,w,log,move,until} = build(low);
  move(true); until(()=>w.z>=6);
  assert.equal(log.filter(e=>e[0]==='splash').length,1,'one gradual-entry splash');
  assert.equal(log.find(e=>e[0]==='splash')[2],0,'emits at water surface');
  move(false); for(let i=0;i<90;i++)walker.update(1/60);
  assert.ok(!w.swim && w.wade>0.23);
  log.length=0;
  move(true); for(let i=0;i<10;i++)walker.update(1/60);
  assert.ok(log.some(e=>e[0]==='ripple'),'wake resumes while already wading');
  until(()=>w.z>=16.1);
  assert.ok(w.swim && !w.air && !w.body.climb);
  assert.ok(Math.abs(w.y + PHYS.float)<.04);
  log.length=0; const jumps=w.jumps;
  walker.jump(); walker.update(1/60);
  assert.equal(w.jumps,jumps+1);
  assert.ok(w.air && w.body.hop);
  until(()=>!w.air);
  assert.ok(w.swim);
  assert.equal(log.filter(e=>e[0]==='splash').length,2,'one takeoff, one successful re-entry');
  assert.ok(log.every(e=>e[2]===0));
});

test('placed wet bodies do not make a stale splash, and tiny shore swells do not spam transitions', () => {
  const b=newBody(), calls=[], fx={splash(...a){calls.push(a)},ripple(){}};
  placeBody(b,{ground:()=>-.24,water:()=>0},0,0);
  for(const h of [.24,.2,.22,.16,.24,.21]){ b.wade=h; bodyFX(fx,b,0,0,2,.016); }
  assert.equal(calls.length,0);
  b.surf=null; b.wade=0; bodyFX(fx,b,0,0,2,.016);
  b.surf=0; b.wade=.24; bodyFX(fx,b,0,0,2,.016);
  assert.equal(calls.length,1);
  b.hopFX=true;
  placeBody(b,{ground:()=>1,water:()=>null},0,0);
  bodyFX(fx,b,0,0,2,.016);
  assert.equal(calls.length,1);
});

test('two simultaneous crew splashes preserve both origins with the same particle buffer and draw count', () => {
  for(const [low,total] of [[true,24],[false,48]]){
    const scene=new THREE.Scene(), fx=waterFX(scene,low);
    fx.splash(4,0,2,.6); fx.splash(34,20,50,1.2);
    const meshes=scene.children.filter(m=>m.name==='foot_splash');
    assert.equal(meshes.length,1);
    const p=meshes[0].geometry.attributes.position;
    assert.equal(p.count,total);
    for(let i=0;i<total/2;i++){ assert.ok(Math.abs(p.getX(i)-4)<=.6); assert.equal(p.getY(i),0); }
    for(let i=total/2;i<total;i++){ assert.ok(Math.abs(p.getX(i)-34)<=.6); assert.equal(p.getY(i),20); }
  }
});
