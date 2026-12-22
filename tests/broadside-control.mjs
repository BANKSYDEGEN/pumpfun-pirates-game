import assert from 'node:assert/strict';
import test from 'node:test';
import { AIM, BROADSIDE, broadsideShot, hullAimY, stepShot, rippleGap, inHullBand } from '../js/broadsideAim.js';
import { BASE_SHIP, SAIL_SPEED, modeStats } from '../js/upgrades.js';

const deg = Math.PI / 180;
const ship = { x: 0, z: 0, yaw: 0, ...BASE_SHIP, speed: 0 };
const port = { x: 1, z: 0 }, gun = { x: 3.5, y: 2.4, z: 0 };
const target = (d = 62, angle = 0, speed = 0) => ({
  x: d * Math.cos(angle * deg), z: d * Math.sin(angle * deg), y: 0, yaw: 0, speed,
  alive: true, mesh: { visible: true, userData: { beam: 5.2, hitLen: 16, deckY: 2.6, depth: 3 } }
});
const fire = (...ships) => broadsideShot(ship, port, gun, 4, ships);
const close = (a, b, eps = 1e-8) => assert.ok(Math.abs(a - b) < eps, a+' vs '+b);
const bearing = v => Math.atan2(v.z, v.x) / deg;

test('empty water, off-side, out of range, protected and friendly ships give no correction', () => {
  const plain = fire();
  for (const t of [target(50,18),target(50,-20),target(50,139),target(50,180),target(91),
    ...[{ally:true},{alive:false},{prot:true},{_safe:true},{_unmanned:true},{sinking:.1},
        {footY:0},{mesh:{visible:false}}].map(o=>({...target(78,7),...o}))]) assert.deepEqual(fire(t),plain);
  assert.deepEqual(broadsideShot(ship,port,gun,4,[target()],()=>false),plain);
});
test('alignment outranks proximity, blocked ship skipped, no previous target carried', () => {
  const a = target(28,-10), b = target(75,2);
  assert.deepEqual(fire(a,b),fire(b));
  assert.deepEqual(fire(b,a),fire(b));
  assert.deepEqual(broadsideShot(ship,port,gun,4,[a,b],s=>s!==b),fire(a));
  assert.ok(bearing(fire(a))<0);
  assert.equal(bearing(fire()),0);
});
test('partial lead and a soft edge, no snapping to the intercept', () => {
  const v = fire(target(72,0,12));
  assert.ok(v.z > 0 && v.z < 12*.6);
  const e = fire(target(72,17.99));
  assert.ok(Math.abs(e.y-fire().y)<.0001 && Math.abs(e.z)<.0001);
  assert.ok(bearing(fire(target(72,8)))>2 && bearing(fire(target(72,8)))<5);
  for (let a=-18; a<=18; a+=.25) for (const speed of [-22,0,8,22]) {
    const b = bearing(fire(target(80,a,speed)));
    assert.ok(Math.abs(b)<=5.50001);
  }
});
test('mirrored sides, same firing speed and a single ripple', () => {
  const a = target(65,8,5);
  const s = {...ship, speed:3*SAIL_SPEED};
  const p = broadsideShot(s,port,gun,8,[a]);
  const r = broadsideShot(s,{x:-1,z:0},{...gun,x:-gun.x},8,[{...a,x:-a.x}]);
  close(p.x,-r.x);close(p.z,r.z);close(p.y,r.y);
  close(Math.hypot(p.x,p.z-BROADSIDE.drift*s.speed),BROADSIDE.speed);
  close(rippleGap(4),.07); assert.ok(rippleGap(12)*11<.5);
});
test('guide and exact gravity agree at multiple frame rates, even after target turns', () => {
  const a = target(86,3,7);
  const expected = hullAimY(a), v=fire(a);
  a.x = -300; a.yaw = 1.5;
  for (const hz of [20,30,60,90,120,144]) {
    const p = {...gun}, u = {...v};
    for(let t=0;t<v.t;t+=1/hz) stepShot(p,u,Math.min(1/hz,v.t-t));
    close(p.y,expected);close(p.x,gun.x+v.x*v.t);close(p.z,v.z*v.t);
    close(u.x,v.x);close(u.z,v.z);close(u.y,v.y-AIM.G*v.t);
  }
});
test('range upgrade still matters, elevation stays within network bounds', () => {
  const s = modeStats({levels:{range:6}},{base:380,mul:1.5,boost:true});
  assert.ok(s.range>140);
  for(const d of [9,18,60,112,140,s.range]){
    const v=broadsideShot({...ship,range:s.range},port,gun,4,[target(d)]);
    assert.ok(v.t>0 && v.t<6 && v.y>=-40 && v.y<60 && Number.isFinite(v.x+v.y+v.z));
  }
  assert.ok(broadsideShot({...ship,range:s.range},port,gun,4,[target(115)]).t>2);
  assert.deepEqual(fire(target(115)),fire());
});

// Real hull/deck dimensions, four separated muzzles, ripple delay, no RNG.
function hits(d, degrees, speed, way=0) {
  const t=target(d,degrees,speed), u = t.mesh.userData;
  const v=broadsideShot({...ship,speed:way},port,gun,4,[t]);
  let n=0;
  for(let i=0;i<4;i++){
    const delay=i*rippleGap(4), p={...gun,z:(i-1.5)*3+way*delay}, vel={...v};
    for(let f=1;f<=360;f++){
      stepShot(p,vel,1/60);
      if(p.y<0) break;
      if(Math.abs(p.x-t.x)<u.beam/2+.7 && Math.abs(p.z-(t.z+speed*(f/60+delay)))<u.hitLen/2+.6 && inHullBand(t,p.y)){n++;break;}
    }
  }
  return n;
}
test('forgiving when aligned, a crossing ship still rewards manual lead', () => {
  for(const d of [25,50,85]) {
    assert.ok(hits(d,0,0)>=3);
    assert.ok(hits(d,4,0)>=2);
    assert.ok(hits(d,0,0,SAIL_SPEED*3)>=2);
  }
  assert.equal(hits(80,23,0),0);
  assert.ok(hits(78,-10,12)>hits(78,0,12));
  assert.ok(hits(65,0,6)>=2);
  assert.ok(hits(70,12,12)<hits(70,-8,12));
});
