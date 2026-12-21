import './helpers/threeRegister.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const T = await import('three');
const { ZIP, createZipline, makeZipTrolley, zipGrip } = await import('../js/dock/zipline.js');
const { makeFootMotion } = await import('../js/onfoot/footMotion.js');

function actor(female = false, footSkin = 'pirate') {
  const bytes = readFileSync(new URL('../assets/pirates/pirate_' + (female?'female':'male') + '_v7_hi.glb', import.meta.url));
  const gl = JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  const bones = gl.nodes.map(n => {
    const b = new T.Bone();
    b.name = n.name.replaceAll('.','');
    if (n.translation) b.position.fromArray(n.translation);
    if (n.rotation) b.quaternion.fromArray(n.rotation);
    return b;
  });
  gl.nodes.forEach((n,i)=>n.children?.forEach(j=>bones[i].add(bones[j])));
  const root = new T.Group(), scene = new T.Group(), object = new T.Group(), holder = new T.Group();
  scene.add(...bones.filter(b=>!b.parent)); root.add(scene); holder.add(root); object.add(holder);
  root.scale.setScalar(1.25);
  const p = { object,root,scene,v7:true,female,footSkin,
    addPost(key,fn) { assert.equal(key,'zip'); assert.ok(!this.post); this.post = fn; },
    tick(dt = 1/60) {
      this.footMotion.sample(dt,object,0,'idle');
      this.footMotion.restore(); this.footMotion.apply();
      this.post?.(dt);
    } };
  p.footMotion = makeFootMotion(p); holder.userData.v4 = p;
  return p;
}

for (const female of [false,true]) for (const skin of ['pirate','skeleton','pilly']) {
  test(skin+' '+(female?'female':'male')+' keeps both grips within reach while heels swing and the body bobs',()=>{
    const p = actor(female,skin), B = p._swRig.B;
    const rope = new T.MeshBasicMaterial(), steel = new T.MeshBasicMaterial();
    const trolley = makeZipTrolley({rope,steel,iron:steel,brass:steel});
    const grips = trolley.children.filter(c=>c.material===rope);
    assert.equal(grips.length,2);
    const samples=[];
    for (let i=0;i<160;i++) {
      const bob = ZIP.bob*Math.sin(i/12);
      p.object.position.y = bob;
      zipGrip(p,true,1/60,{speed:26,bob,turn:i===55?1:0});
      p.tick();
      if (i<10) continue;
      for (const grip of grips) {
        const side = grip.position.x>0?'L':'R';
        const pos = B['forearm.'+side].localToWorld(new T.Vector3(Math.sign(grip.position.x)*.15/p.root.scale.y,0,0));
        const err = pos.distanceTo(grip.position.clone().add(new T.Vector3(0,ZIP.hang,0)));
        assert.ok(err < .035,side+' misses the grip by '+err+' m at '+i);
      }
      samples.push(B['thigh.L'].rotation.x);
      for (const b of Object.values(B)) assert.ok(Math.abs(b.quaternion.length()-1)<1e-5);
    }
    assert.ok(Math.max(...samples)-Math.min(...samples)>.16);
    assert.ok(B['thigh.L'].rotation.x<-.65 && B['shin.R'].rotation.x>.5);
    assert.ok(Math.abs(B['thigh.L'].rotation.x-B['thigh.R'].rotation.x)>.35);
  });
}

test('one-handed aim changes no clocks, drop releases into the air, and replacing the body redirects the grip',()=>{
  const p = actor(), B = p._swRig.B, pirate = {object:p.object};
  const rest = B['upperarm.R'].quaternion.clone();
  zipGrip(pirate,true,.15,{speed:23,turn:1});
  const zp = p._zip, before = {...zp};
  zipGrip(pirate,true,0,{free:'R'}); p.tick();
  assert.deepEqual(zp,{...before,free:'R'});
  assert.ok(B['upperarm.R'].quaternion.equals(rest));
  assert.ok(B['upperarm.L'].quaternion.angleTo(p._swRig.R['upperarm.L'])>.3);
  zipGrip(pirate,false,0,{phase:'drop'}); p.tick();
  assert.ok(zp.w>0 && zp.w<1);
  for (let i=0;i<16;i++) p.tick();
  assert.equal(zp.w,0);
  assert.ok(B['thigh.L'].quaternion.equals(p._swRig.R['thigh.L']));
  const fresh = actor(true,'pilly');
  p.object.children[0].userData.v4 = fresh;
  zipGrip(pirate,true,.10);
  assert.equal(zp.w,0); assert.ok(fresh._zip.w>0);
});

function simulation(t) {
  let ms = 5000;
  t.mock.method(performance,'now',()=>ms);
  const p = actor(), member = {x:0,y:42,z:0,body:{},p:actor()};
  const w = {active:true,keys:{},drags:new Set(),camYaw:0,body:{}};
  const world = {ground:()=>42}, scene = new T.Group();
  const layout = {FM:{H:world.ground,SKULL:{x:0,z:-404},LAKE:{r:22,z:-40}},footToHarbor:(x,z)=>[x,z]};
  const zip = createZipline({scene,world,walker:{w},layout,pirate:p,crew:{list:[member]},low:true});
  const line = zip.lines[0], start = zip.spots[0];
  Object.assign(w,{x:start.x,y:42,z:start.z});
  function step(dt=1/60) {
    ms += dt*1000; const result = w.ride(dt); p.tick(dt); member.p.tick(dt);
    if (zip.riding) assert.ok(line.P(zip.state.t).distanceTo(line.handle.position)<1e-6);
    return result;
  }
  return {p,w,zip,start,step,member};
}

test('lift, turn, one-handed aim and mid-line drop preserve the crew, camera controls and launch momentum',t=>{
  const {p,w,zip,start,step,member} = simulation(t);
  w.noZipline = true; assert.equal(zip.start(start),false); w.noZipline = false;
  assert.ok(zip.start(start)); assert.equal(w.ride.isZipline,true);
  assert.equal(zip.reverse(),false);
  for(let i=0;i<20;i++) step();
  assert.ok(p._zip.w>0 && p._zip.w<1);
  for(let i=0;i<175;i++) step();
  assert.equal(p._zip.w,1); assert.equal(member.p._zip.w,1);
  const yaw = w.yaw, distance = zip.state.t;
  w.keys.KeyS = true; step();
  assert.equal(zip.state.dir,-1);
  assert.ok(Math.abs(w.yaw-yaw)<.1 && zip.state.t<distance);
  assert.ok(p._zip.turn>.9 && p._zip.swing>.25);
  for(let i=0;i<28;i++) step();
  assert.ok(Math.abs(w.yaw-yaw-Math.PI)<.001 && p._zip.turn<.1);
  w.faceYaw = .32; step(); assert.equal(w.yaw,.32);
  const speed = zip.state.v;
  w.jumpQ = true; assert.equal(step(),'drop');
  assert.ok(!w.ride && w.body.air && w.body.vy===ZIP.dropVy);
  assert.ok(Math.abs(Math.hypot(w.zipVx,w.zipVz)-speed*.9)<1e-5);
  assert.ok(member.body.air && !member.zip && p._zip.phase==='drop');
  assert.equal(zip.start(start),false);
});

test('terminal brake and release finish on the ground with exactly one landing event',t=>{
  const {p,w,zip,start,step,member} = simulation(t);
  const original = globalThis.dispatchEvent, received = [];
  globalThis.dispatchEvent = ev => received.push(ev.type);
  try {
    zip.start(start);
    for(let i=0;i<800 && zip.state.ph!=='lower';i++) step(.05);
    assert.equal(zip.state.ph,'lower'); assert.ok(zip.state.v<5);
    assert.equal(zip.reverse(),false);
    for(let i=0;i<10;i++) step(.05);
    assert.ok(p._zip.w>0 && p._zip.w<1);
    while (zip.riding) step(.05);
    assert.equal(w.y,42); assert.equal(w.ride,null); assert.equal(p._zip.w,0);
    assert.equal(member.zip,null); assert.equal(member.p._zip.w,0);
    assert.deepEqual(received,['pfp-zip-land']);
  } finally {
    if (!original) delete globalThis.dispatchEvent;
    else globalThis.dispatchEvent = original;
  }
});
