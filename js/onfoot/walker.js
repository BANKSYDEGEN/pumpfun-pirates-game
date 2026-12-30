import {travelPose} from './fieldMotion.js';
import { createFreeSwim, DIVE_LOOK_LIMIT } from './freeSwim.js';
import { stanceDrop } from './stanceMotion.js';
import { PILLY_ENABLED } from '../features.js';
import { ADM, adminMovementMul } from '../adminState.js';
// [Emerly] PUMPFUN PIRATES on-foot controller: third-person pirate on the harbor world (layout walk API).
// PC: WASD / arrows move (camera-relative), Shift runs, drag the mouse to look (same left-drag as the ship camera), wheel zooms.
// Phone / tablet: virtual joystick (left thumb: push far = run), drag anywhere else to look, pinch zooms. Interact = E / the
// action button (js/onfoot/interact.js). Keys are swallowed while on foot so the ship never steers or fires underneath.
import * as THREE from 'three';
import { padActive } from '../gamepad.js';
import { held, isKey } from '../keybinds.js'; // [v102] sprint = the rebindable 'sprint' key (default hold Shift)
import { PHYS, FOOT_JUMP, newBody, placeBody, jumpBody, stepBody, wadeFactor, poseBody, waterFX, bodyFX, climbing, SWIM_SURGE } from './physics.js'; // [Raul] falls + swimming

// Keep the old speed budget for water-edge transitions, the slide entry cap,
// and the authorized admin ceiling. Only open dry sprint gets the new pace.
const LEGACY_RUN = 9.6;
export const WALK = { walk: 4.2, run: 11.88, fovPush: 6, radius: 0.45, camD: [3.2, 7, 14], pitch: [-0.35, 1.1] };
export const LOW_MOVE = { crouch: 2.2, slideMin: 5.4, slideMaxTime: 1.25, drag: 6.8, steer: 2.1 };
// [v106] JUMP (BANKSY): Space (rebindable 'jump') / the phone JUMP button. Snappy ~1.43 m arc (high gravity, ~0.60 s in the air),
// Keep the launch and the peer arc in sync. Water kicks have a separate height.
export const JUMP = FOOT_JUMP;
export const jumpArc = (t) => { const v = Math.sqrt(2 * JUMP.g * JUMP.h), y = v * t - JUMP.g * t * t / 2; return y > 0 ? y : 0; }; // height t s after take-off (peers)
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);

export function createWalker({ camera, canvas, world, pirate, touch, low = false, canExplore, canDeepDive }) {
  let fx = null;
  const w = { body: newBody(), x: 0, z: 0, y: 0, yaw: 0, speed: 0, camYaw: 0, pitch: 0.28, dist: WALK.camD[1], keys: {}, joy: { x: 0, y: 0, on: false }, active: false, drags: new Map(), look: 0, jh: 0, vy: 0, air: false, jumps: 0, landT: -9, jumpQ: false, falls: 0, swim: false, wade: 0, pose: null };
  const cam = new THREE.Vector3(), tgt = new THREE.Vector3(), drift = { x: 0, z: 0, spill: false }, freeSwim = createFreeSwim({ w,world,camera,low,swimSpeed:PHYS.swim[0],swimMultiplier:()=>adminMovementMul('swim'),canExplore,canDeepDive });
  // Steering velocity belongs to this walker. Clear it whenever another controller
  // takes ownership, and after a teleport, a stopped stick or a blocked move.
  let spillX=0,spillZ=0,spillTime=0,mantleLaunch=null,pendingGrab=null;
  let vx = 0, vz = 0, slideYaw = 0, slideLeft = 0, sprintHeld = false, priorAdminMul = 1;
  let shoreTrace=null;
  w.down = false; w.cameraDrop = 0;
  function stance(crouch, slide = false) {
    const data = pirate.object.userData;
    w.crouch = data.crouch = crouch;
    w.slide = data.slide = slide;
    if (!slide) slideLeft = 0;
    if (crouch) w.running = false;
  }
  let cover=null;
  function cancelCover(){if(cover){cover=null;stance(false);}}
  function cancelCrouch() { cover=null; stance(false); }
  cancelCrouch();
  function canCrouch() {
    const b = w.body;
    return w.active && !w.down && !w.rest && !w.ride && w.zipVx == null && !w.freeSwimming &&
      !pirate.object.userData.canoeSeat && !b.air && !b.hop && !b.climb && !b.swim && !b.wade;
  }
  function canSlide() {
    return canCrouch() && !w.crouch && !w.moveK && !w.carryK && !!w.running &&
      Math.min(w.speed, Math.hypot(vx, vz)) >= LOW_MOVE.slideMin;
  }
  let probe=0;
  const shoreMotion=()=>world.shoreMotionAllowed?.(w)===true;
  const canTuck=()=>shoreMotion()&&!!(w.active&&!w.down&&!w.rest&&!w.carryK&&!w.moveK&&w.zipVx==null&&!w.freeSwimming&&w.ride?.grip);
  function canCover(){return canCrouch()&&shoreMotion()&&!w.carryK&&!w.slide&&!w.jumpQ;}
  function toggleCover(){
    if(cover){cancelCover();return true;}
    if(!canCover())return false;
    for(const q of world.wallCoverCandidates?.(w.x,w.z,w.y)||[]){
      const dx=q.x-w.x,dz=q.z-w.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.075));
      let ok=true,px=w.x,pz=w.z;
      // Validate every short step with the ordinary movement collider first.
      // A slope, floor drop, water or another body cannot be crossed.
      world.layer?.(w.y);
      try{
        for(let i=1;i<=n;i++){
          const x=w.x+dx*i/n,z=w.z+dz*i/n;
          const g=world.ground(x,z),water=world.water(x,z);
          if(!Number.isFinite(g)||Math.abs(g-w.y)>.14||water!==null&&water-g>.12||world.blocked(x,z,px,pz)){ok=false;break;}
          px=x;pz=z;
        }
        if(ok&&!world.blockedAtHeight?.(q.x-q.nx*.22,q.z-q.nz*.22,w.y))ok=false;
      }finally{world.layer?.(null);}
      if(!ok)continue;
      // The regular swept translation (no wall deflection) owns the actual
      // approach. We never teleport through a door or change ground height.
      if(step(dx,dz,true)!==1)return false;
      cover=q;vx=vz=w.speed=0;
      stance(true);w.yaw=Math.atan2(q.nx,q.nz);
      return true;
    }
    return false;
  }
  function toggleCrouch() {
    if(cover){cancelCover();return true;}
    if(canTuck()){w.ride.grip();return true;}
    if (!canCrouch()) { cancelCrouch(); return false; }
    if (w.crouch) cancelCrouch();
    else if (canSlide()) {
      // Inherit the actual travel direction, even while a weapon locks the facing.
      slideYaw = Math.atan2(vx, vz);
      slideLeft = LOW_MOVE.slideMaxTime;
      w.speed = Math.min(LEGACY_RUN, w.speed, Math.hypot(vx, vz));
      stance(true, true);
    } else stance(true);
    return true;
  }
  function resetMotion() {
    probe=0;w.plunge=false;
    spillX=spillZ=spillTime=0;mantleLaunch=pendingGrab=null;
    vx = vz = 0;
    cancelCrouch(); sprintHeld = false; w.cameraDrop = 0; w.stairOffset = 0;
    w.body.jumpBuffer = 0; w.body.ledge = false; w.body.ev = null;
    w.landT = -9;
  }
  // [v102] sprint camera push: a few degrees of extra FOV while running, eased in / out. main.js owns camera.fov (resize), so we only
  // ever add / remove our own offset (fovSet = the value we last wrote; a different value means main.js just resized).
  let fovAdd = 0, fovSet = 0;
  function fovPush(dt, k) { if (!fovSet || camera.fov !== fovSet) { fovSet = 0; } const base = fovSet ? camera.fov - fovAdd : camera.fov;
    const next = fovAdd + (k * WALK.fovPush - fovAdd) * Math.min(1, dt * 5); if (Math.abs(next - fovAdd) < 1e-3 && fovSet) return;
    fovAdd = Math.abs(next) < 0.01 ? 0 : next; camera.fov = base + fovAdd; fovSet = camera.fov; camera.updateProjectionMatrix(); }
  function fovReset() { if (fovSet && camera.fov === fovSet && fovAdd) { camera.fov -= fovAdd; camera.updateProjectionMatrix(); } fovAdd = 0; fovSet = 0; }
  // ---- keyboard (capture phase: runs before the ship's handler; we swallow movement / fire / sail keys) ----
  const onKey = (e, down) => {
    if (!w.active || e.target?.tagName === 'INPUT') return false;
    if (isKey('jump', e.code)) { if (down && !e.repeat) w.jumpQ = true; w.keys[e.code] = down; e.preventDefault?.(); return true; }
    if (MOVE_KEYS.has(e.code) || isKey('sprint', e.code) || ['Space', 'KeyC'].includes(e.code)) { w.keys[e.code] = down; e.preventDefault?.(); return true; }
    return false;
  };
  // ---- pointer look (canvas) + pinch ----
  canvas.addEventListener('pointerdown', (e) => { if (!w.active || w.eyeView) return; w.drags.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
  addEventListener('pointermove', (e) => { if (!w.active) return; const d = w.drags.get(e.pointerId); if (!d) return;
    if (w.drags.size >= 2) { const [a, b] = [...w.drags.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y); d.x = e.clientX; d.y = e.clientY; const d1 = Math.hypot(a.x - b.x, a.y - b.y);
      w.dist = Math.min(WALK.camD[2], Math.max(WALK.camD[0], w.dist * (d0 / Math.max(1, d1)))); return; }
    const k = (touch ? 0.0075 : 0.0055) * (w.lookK ?? 1); w.camYaw -= (e.clientX - d.x) * k; const freeLook=w.freeSwimming||ADM.noclip&&!ADM.frozen&&!w.ride&&!w.rest; const [lo,hi]=freeLook?[-DIVE_LOOK_LIMIT,DIVE_LOOK_LIMIT]:WALK.pitch; w.pitch = Math.min(hi, Math.max(lo, w.pitch + (e.clientY - d.y) * k * 0.8)); // [v351] lookK from tps ADS / scope
    d.x = e.clientX; d.y = e.clientY; w.look = performance.now(); });
  const up = (e) => w.drags.delete(e.pointerId); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { if (!w.active) return; w.dist = Math.min(WALK.camD[2], Math.max(WALK.camD[0], w.dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: true });
  addEventListener('blur', () => { for (const k in w.keys) w.keys[k] = false; w.jumpQ = false; resetMotion(); });

  function clearClimb(){ w.ride?.cancelMapLadder?.(); if(w.ride?.mantle){w.ride=null;w.ridePose=null;w.mantle=0;w.hanging=false;delete pirate.object.userData.lipHeight;delete pirate.object.userData.lipReach;} }
  function enter(x, z, yaw) { clearClimb(); pirate.groundFrame?.(null, null); freeSwim.reset(); resetMotion(); Object.assign(w, { x, z, yaw, camYaw: yaw, speed: 0, running: false, active: true, pitch: 0.28, jh: 0, vy: 0, air: false, jumpQ: false }); placeBody(w.body, world, x, z); w.y = w.body.y; w.swim = w.body.swim; w.wade = w.body.wade; for (const k in w.keys) w.keys[k] = false; w.drags.clear(); pirate.object.visible = true; pirate.object.rotation.order = 'YXZ'; pirate.object.rotation.set(0, yaw, 0); place(); snapCam(); }
  function exit() { clearClimb(); pirate.groundFrame?.(null, null); freeSwim.reset(); resetMotion(); fovReset(); w.active = false; pirate.object.visible = false; w.drags.clear(); w.joy.on = false; w.joy.x = w.joy.y = 0; }
  function place(dt = 0, priorDepth = 0) {
    const data = pirate.object.userData;
    data.hanging=!!w.hanging;data.plunge=!!w.plunge;
    // Depth relative to the moving surface excludes wave heave. Keep the speed
    // of the actual depth change separate from jump velocity and room state.
    if (freeSwim.active) {
      const h = Math.min(.12, dt), vy = h > 0 ? (priorDepth - freeSwim.depth) / h : 0;
      data.diveDepth = freeSwim.depth;
      data.diveVy = (data.diveVy || 0) + (Math.max(-2.45, Math.min(3.4, vy)) - (data.diveVy || 0)) * (1 - Math.exp(-h * 12));
    } else data.diveDepth = data.diveVy = 0;
    data.swimDrive = w.body.swim ? (data.swimDrive || 0) +
      (Math.min(1, w.speed / 3.4) - (data.swimDrive || 0)) * (1 - Math.exp(-dt * 11)) : 0;
    w.ladderOver = w.ridePose === 'ladder' ? data.ladderOver || 0 : 0;
    w.pose = poseBody(pirate.object, w.body, w.x, w.z, w.yaw, w.speed, performance.now() / 1000);
    // Restore the old smooth rise between solid treads without changing the
    // actual feet height used for collision, networking or jump launches.
    pirate.object.position.y += w.stairOffset || 0;
    // The knees absorb the landing. Keep the silhouette and gear close to their
    // real proportions, with at most 2.5% compression on a hard impact.
    const tl = performance.now() / 1000 - w.landT;
    const sq = !w.air && !w.body.swim && tl >= 0 && tl < .16
      ? .025 * Math.min(1, w.body.impact / 13) * Math.sin(tl / .16 * Math.PI) : 0;
    pirate.object.scale.set(1 + sq / 2, 1 - sq, 1 + sq / 2); }
  function jump() {
    const b=w.body,groundJump=!b.air&&!b.swim&&!b.hop&&!b.climb&&b.wade<.12;
    if(b.swim&&SWIM_SURGE.on)w.surge=SWIM_SURGE.t;
    const authoredHeight=world.jumpHeight?.();
    const preferred=adminMovementMul('jump');
    const boost=preferred>1&&authoredHeight==null&&groundJump&&!w.crouch&&!w.slide&&!w.carryK&&world.adminJumpAllowed?.(w)!==false?preferred:1;
    if(!jumpBody(b,authoredHeight??JUMP.h*boost))return false;
    pendingGrab=null;mantleLaunch=groundJump?w.y:null;
    w.jumps++;w.landT=-9;return true;
  }
  function beginClimb(f,s,mag) {
    const b=w.body;
    const air=b.air,queued=pendingGrab,launch=queued?.launch??mantleLaunch;
    pendingGrab=null;
    if(air)mantleLaunch=null; // one input window per actual jump
    if(queued&&(!air||b.airT>queued.until))return false;
    if(w.carryK||w.moveK||w.crouch||w.slide||w.down||w.ride||w.rest||b.swim||b.hop||b.climb||b.wade>.12||
       w.zipVx!=null||w.freeSwimming||
       (air?(!world.mantle||launch===null||b.airT>.85||(mag>.12&&(f<.22||f/Math.hypot(f,s)<.50))):!world.climb))return false;
    const moving=mag>.12, yaw=moving||w.eyeView?w.camYaw:w.yaw;
    const sin=Math.sin(yaw),cos=Math.cos(yaw),n=moving?Math.hypot(f,s):1;
    // A released stick/key at the wall is still a deliberate second jump.
    // Keep the original direction while a buffered grab is waiting.
    const dx=moving?(sin*f-cos*s)/n:queued?.dx??sin,dz=moving?(cos*f+sin*s)/n:queued?.dz??cos;
    if(queued){
      if(dx*queued.dx+dz*queued.dz<.72)return false;
      if(b.airT<queued.next){pendingGrab=queued;return false;}
    }
    const plan=air?world.mantle(w.x,w.z,w.y,launch,dx,dz,!!queued):world.climb(w.x,w.z,w.y,dx,dz);
    if(!plan){
      // An early tap is still one attempt. Recheck surveyed tops and bounded physical wall sweeps,
      // at most 30 times/s, without changing impulse or jump sequence.
      if(air&&world.mantleBuffer>0){
        pendingGrab=queued||{launch,dx,dz,until:b.airT+world.mantleBuffer};
        pendingGrab.next=b.airT+1/30-1e-7;
      }
      return false;
    }
    return ridePlan(plan,dx,dz,air);
  }
  function ridePlan(plan,dx,dz,air,lower=false){
    const b=w.body;
    let x=lower?plan.origin.x:w.x,z=lower?plan.origin.z:w.z,y=lower?plan.origin.y:w.y;
    const ease=k=>{ k=Math.min(1,Math.max(0,k));return k*k*(3-2*k); };
    let t=lower?1:0,hold=lower,drop=false,anchor=lower?plan.hangAnchor?.():null;
    const special=shoreMotion()&&!!plan.edge;
    w.hanging=false;
    function release(fall){
      clearClimb();b.y=w.y;b.vy=0;b.air=fall;b.ledge=false;b.airT=0;b.last=null;
      b.jumpBuffer=0;w.air=fall;w.jumpQ=false;
      return fall?'drop':'done';
    }
    function sweep(a,h,c){
      if(!plan.clear)return true;
      const n=Math.max(1,Math.ceil(Math.hypot(a-w.x,h-w.y,c-w.z)/.075));
      for(let j=1;j<=n;j++){
        const k=j/n;
        if(!plan.clear(w.x+(a-w.x)*k,w.y+(h-w.y)*k,w.z+(c-w.z)*k))return false;
      }
      return true;
    }
    function showGrip(){
      pirate.object.userData.lipHeight=plan.lip-w.y;
      pirate.object.userData.lipReach=Math.hypot(plan.lipX-w.x,plan.lipZ-w.z);
      return 'climb';
    }
    const climb=(dt)=>{
      if(w.down){if(!air){w.x=x;w.z=z;w.y=y;}return release(air);}
      if(drop||plan.edge?.off||plan.edge?.sup||((hold||w.hanging||plan.vault)&&!shoreMotion()))return release(true);
      if(w.hanging){
        if(w.jumpQ){w.hanging=hold=lower=false;w.jumpQ=false;}
        else{
          const k=w.keys,side=w.joy.on?w.joy.x:+!!(k.KeyD||k.ArrowRight)-!!(k.KeyA||k.ArrowLeft);
          const q=Math.abs(side)>.15&&plan.shift(side*Math.min(dt,.05)*1.85,w.y);
          if(q){
            const old=plan,next=q.hangAnchor?.();plan=q;
            if(next&&sweep(next.x,next.y,next.z)){({x,z,y}=anchor=next);w.x=x;w.y=y;w.z=z;}
            else plan=old;
          }
          if(!plan.clear(x,y,z))return release(true);
          return showGrip();
        }
      }
      if(hold){
        if(!anchor)return release(true);
        const h=anchor.y;
        if(lower&&t>.03)t=Math.max(0,t-Math.min(dt,.05)/.48);
        else{
          t=0;
          const distance=Math.hypot(anchor.x-w.x,anchor.y-w.y,anchor.z-w.z);
          const f=distance>1e-6?Math.min(1,dt*5/distance):1;
          const a=w.x+(anchor.x-w.x)*f,b=w.y+(anchor.y-w.y)*f,c=w.z+(anchor.z-w.z)*f;
          if(!sweep(a,b,c))return release(true);
          w.x=a;w.z=c;w.y=b;
          if(distance*(1-f)>.018)return 'climb';
          ({x,y,z}=anchor);w.x=x;w.y=y;w.z=z;
          w.hanging=true;w.mantle=.12;w.jumpQ=false;return showGrip();
        }
      }else t=Math.min(1,t+Math.min(dt,.05)/(plan.duration??.62));
      w.mantle=t;w.jumpQ=false;
      const pull=!!plan.duration;
      const advance=pull?ease((t-.45)/.39):ease((t-.31)/.47);
      const a=x+(plan.x-x)*advance,c=z+(plan.z-z)*advance;
      const lift=pull?ease((t-.025)/.45):ease(t/.34);
      const settle=pull?ease((t-.84)/.16):ease((t-.78)/.22);
      const h=y+(plan.top-y)*lift+(plan.land===null?0:(plan.land-plan.top)*settle);
      if(!sweep(a,h,c))return release(true);
      w.x=a;w.y=h;w.z=c;
      return t<1?'climb':release(plan.land===null);
    };
    climb.mantle=true;
    if(special)climb.grip=()=>{
      if(!shoreMotion())return;
      if(w.hanging)drop=true;
      else if(t<.4&&!lower&&plan.lip-y>.6){anchor=plan.hangAnchor?.();hold=!!anchor;}
    };
    w.ride=climb;w.ridePose='climb';w.mantle=0;
    w.yaw=Math.atan2(dx,dz);vx=vz=0;w.speed=0;b.jumpBuffer=0;
    return true;
  }
  function camPos(out,free=false) { const cp = Math.cos(w.pitch); out.set(w.x - Math.sin(w.camYaw) * w.dist * cp, w.y + (w.stairOffset || 0) + 1.7 - w.cameraDrop + Math.sin(w.pitch) * w.dist, w.z - Math.cos(w.camYaw) * w.dist * cp);
    if(free)return out; // The owner-only noclip hook uses the unoccluded orbit.
    // [bridge-path-fix] (ported from post/island-rework-2) walls / cliff faces / slot walls (the walk ground jumps > 1.2 m between two samples)
    // between your head and the camera pull it in in front of them instead of popping it up over the top (the rope-bridge slots); smooth slopes still lift it
    world.layer?.(w.y); { const hx = w.x, hy = w.y + 1.5 - w.cameraDrop, hz = w.z, N = 10; let pg = world.ground(hx, hz), cut = 1;
      for (let i = 1; i <= N; i++) { const t = i / N, x = hx + (out.x - hx) * t, z = hz + (out.z - hz) * t, g = world.ground(x, z);
        if (g - pg > 1.2 && g + 0.3 > hy + (out.y - hy) * t) { cut = Math.max(0.1, t - 1 / N - 0.3 / w.dist); break; } pg = g; }
      if (cut < 1) out.set(hx + (out.x - hx) * cut, hy + (out.y - hy) * cut, hz + (out.z - hz) * cut); }
    const gy = world.ground(out.x, out.z), ws = world.water ? world.water(out.x, out.z) : null, lo = Math.max(gy, ws === null ? -1e9 : ws + 0.3); if (out.y < lo + 0.8) out.y = lo + 0.8; world.camClamp?.(out, w.x, w.y + 1.5 - w.cameraDrop, w.z); /* [clothes-aaa] walk-in shop rooms keep the camera inside */ world.layer?.(null); return out; }
  function lookFromOrbit() {
    tgt.set(w.x, w.y + (w.stairOffset || 0) + 1.5 - w.cameraDrop, w.z);
    // In the last few centimetres of a doorway, pinning the boom can
    // make the camera and pivot coincide. Preserve the requested look.
    if (camera.position.distanceToSquared(tgt) < 0.0025) {
      const cp = Math.cos(w.pitch);
      tgt.set(camera.position.x + Math.sin(w.camYaw) * cp, camera.position.y - Math.sin(w.pitch), camera.position.z + Math.cos(w.camYaw) * cp);
    }
    camera.lookAt(tgt);
  }
  function snapCam() { if (freeSwim.active) { freeSwim.view(); return; } camera.position.copy(camPos(cam)); lookFromOrbit(); }
  function followCam(dt, speed) {
    const blend = Math.min(1, dt * speed);
    camPos(cam);
    camera.position.lerp(cam, blend);
    // A safe destination isn't enough when the previous frame was outdoors.
    // Recheck the displayed pose after easing; inside one room this is a no-op.
    if (blend < 1) world.camClamp?.(camera.position, w.x, w.y + 1.5 - w.cameraDrop, w.z);
    lookFromOrbit();
  }
  const DEFLECT = typeof location !== 'undefined' && /[?&]deflect=0/.test(location.search) ? null : [0.6, -0.6, 1.2, -1.2];   // ?deflect=0 = the old axis-only slide
  function step(dx, dz, stopAtWall = false) { // move with sliding + a few sub-steps so a fast run never tunnels through a wall
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.3)); let moved = 0; world.layer?.(w.y);
    const trace=shoreTrace;
    if(trace&&++trace.calls===1)trace.points.push([w.x,w.z]); // [path-fix2] high bridges: you are at w.y // [v103] ≤0.3 m sub-steps (< the 0.45 m body radius) at the faster sprint
    for (let i = 0; i < n; i++) { const sx = dx / n, sz = dz / n;
      if (!world.blocked(w.x + sx, w.z + sz, w.x, w.z)) { w.x += sx; w.z += sz; moved++; }
      else if (stopAtWall) break;
      else if (Math.abs(sx) > 1e-4 && !world.blocked(w.x + sx, w.z, w.x, w.z)) { w.x += sx; moved += 0.5; }
      else if (Math.abs(sz) > 1e-4 && !world.blocked(w.x, w.z + sz, w.x, w.z)) { w.z += sz; moved += 0.5; }
      else if (DEFLECT) for (const r of DEFLECT) { const c = Math.cos(r), s = Math.sin(r), rx = sx * c - sz * s, rz = sx * s + sz * c; // [Timothy collisions] head-on into a post / round prop, or a V-notch
        if (!world.blocked(w.x + rx, w.z + rz, w.x, w.z)) { w.x += rx; w.z += rz; moved += 0.25; break; } }        // between two props: slide round it instead of sticking
      if(trace?.calls===1)trace.points.push([w.x,w.z]);
    }
    world.layer?.(null); return moved / n;
  }
  function slideMove(dt, forward, side, mag) {
    // Bounded steering. Pulling back brakes instead of spinning the whole body around.
    const angle = mag > .01 ? w.camYaw - Math.atan2(side, forward) - slideYaw : 0;
    const turn = Math.sin(angle) * mag * LOW_MOVE.steer;
    const brake = Math.max(0, -Math.cos(angle)) * mag * 8;
    let left = Math.min(dt, slideLeft, .25), ground = w.body.last ?? w.y;
    while (left > 1e-8 && w.speed > LOW_MOVE.crouch) {
      const h = Math.min(left, .28 / w.speed);
      const yaw = slideYaw + turn * h * .5, dx = Math.sin(yaw), dz = Math.cos(yaw);
      // Sample the active walk layer. Descents reduce friction but cannot accelerate
      // past entry speed. Check each swept segment with the regular world blocker.
      world.layer?.(w.y);
      const ahead = world.ground(w.x + dx * .28, w.z + dz * .28);
      world.layer?.(null);
      if (!Number.isFinite(ahead)) { vx = vz = w.speed = 0; stance(true); return; }
      const grade = Math.max(-.30, Math.min(.45, (ahead - ground) / .28));
      const drag = LOW_MOVE.drag + grade * 14 + brake;
      const t = Math.min(h, (w.speed - LOW_MOVE.crouch) / drag);
      const distance = (w.speed - drag * t / 2) * t;
      if (step(dx * distance, dz * distance, true) < 1) {
        vx = vz = w.speed = 0; stance(true); return;
      }
      slideYaw += turn * t;
      w.speed = Math.max(LOW_MOVE.crouch, w.speed - drag * t);
      left -= t; slideLeft -= t;
      if (t < h) break;
      if (left > 1e-8) {
        // An unusually long frame may span several terrain cells. Hand a ledge
        // or shoreline back to stepBody before another horizontal segment.
        world.layer?.(w.y);
        const y = world.ground(w.x, w.z), surface = world.water?.(w.x, w.z);
        world.layer?.(null);
        if (y < ground - PHYS.step || (surface != null && surface > y)) { cancelCrouch(); break; }
        ground = y;
      }
    }
    vx = Math.sin(slideYaw) * w.speed; vz = Math.cos(slideYaw) * w.speed;
    const delta = slideYaw - w.yaw;
    w.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-16 * dt));
    if (w.slide && (w.speed <= LOW_MOVE.crouch + 1e-6 || slideLeft < 1e-6)) {
      w.speed = Math.min(w.speed, LOW_MOVE.crouch);
      stance(true);
    }
  }
  function update(dt) {
    shoreTrace=null;
    if (!w.active) return;
    probe-=dt;
    if(!shoreMotion())w.plunge=false;
    if (freeSwim.active && (w.rest || w.ride || w.camHook)) freeSwim.reset();
    if(w.rest&&w.ride?.mantle)clearClimb();
    if (w.rest || w.ride || freeSwim.active) { resetMotion(); pirate.groundFrame?.(null, null); }
    if (w.rest) { // [bed-desk] lying in a bunk / seated at a desk (js/dock/bedDesk.js owns the body + reads the keys / stick / jump to get up): no walking, jumping or falling
      const B = w.body; w.speed = 0; w.vy = 0; w.air = false; B.y = w.y; B.vy = 0; B.air = false; B.swim = false; B.hop = false; B.climb = 0;
      const u = pirate.object.userData; u.air = false; u.airTime = u.airVy = u.landImpact = 0;
      w.pose = w.rest; pirate.update(dt, 0, w.rest); fovPush(dt, 0);
      if (w.camHook) w.camHook(dt); return; }
    if (w.ride) {
      // Optional tracked pull pauses on grip and never exceeds normal ladder speed.
      const climb=!w.ride.manualLadder && w.eyeView && w.ridePose==='ladder' && Number.isFinite(w.xrClimb);
      const r = w.ride(climb?dt*Math.max(0,Math.min(1,w.xrClimb)):dt), B = w.body; // [Emerly zipline-v2] owns x/y/z while riding; 'drop' falls into air physics below
      if (r === 'done') { placeBody(B, world, w.x, w.z, w.y); w.y = B.y; w.swim = B.swim; w.wade = B.wade; w.air = false; w.vy = 0; w.speed = 0; w.jumpQ = false; place(); pirate.update(dt, 0, w.pose); fovPush(dt, 0);
        if (w.faceYaw != null) w.yaw = w.faceYaw; // [zipline-shoot] keep aim facing through dismount
        if (w.camHook) { w.camHook(dt); return; } // [zipline-shoot] ADS camera survives the landing frame
        followCam(dt, 6); return; }
      if (r !== 'drop') { B.y = w.y; B.vy = 0; B.air = false; B.swim = false; B.hop = false; B.climb = 0; w.air = false; w.swim = false; w.wade = 0; w.vy = 0; w.speed = 0; B.off = B.wade = 0; B.ev = null; place(); if (w.ridePose) w.pose = w.ridePose; if(w.ride?.mantle)pirate.object.userData.swimK=w.mantle; pirate.update(dt, 0, w.pose); /* [dock-ladders] w.ridePose = 'ladder' while climbing (js/onfoot/swimPose.js) */ fovPush(dt, 0);
        if (w.faceYaw != null) w.yaw = w.faceYaw; // [zipline-shoot] face the crosshair while sliding
        if (w.camHook) { w.camHook(dt); return; } // [zipline-shoot] musket ADS / over-the-shoulder while on the cable
        followCam(dt, 6); return; }
      /* r === 'drop': keep going into normal air / fall with zipVx */ }
    if (w.adminHook && w.adminHook(dt, { place, camPos, cam, tgt, pirate, camera, fovPush })) { resetMotion(); pirate.groundFrame?.(null, null); freeSwim.reset(); return; } // [admin-menu] js/adminMenu.js: NOCLIP fly / server FREEZE own this frame
    if (freeSwim.active) {
      const priorDepth = freeSwim.depth;
      const r=freeSwim.swimStep(dt), B=w.body;
      if(r==='surface'){
        placeBody(B,world,w.x,w.z,w.y); w.y=B.y;w.speed=0;w.swim=B.swim;w.wade=B.wade;
        place(dt); pirate.update(dt,0,w.pose); fovPush(dt,0);
        snapCam();return; // don't interpolate a near-surface camera through a shore wall
      }
      B.y=w.y;B.vy=0;B.swim=true;B.air=false;B.hop=false;B.climb=0;B.dip=0;B.dipV=0;
      w.swim=true;w.air=false;w.vy=0;w.wade=0;
      place(dt, priorDepth);pirate.update(dt,w.speed,w.pose);fovPush(dt,0);freeSwim.view();return;
    }
    if(world.shoreTraceActive?.(w,dt))shoreTrace={y:w.body.y,vy:w.body.vy,calls:0,points:[],cleared:true};
    const K = w.keys; let f = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), s = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0);
    let mag = Math.min(1, Math.hypot(f, s)), run = held('sprint', K);
    if (w.joy.on && Math.hypot(w.joy.x, w.joy.y) > 0.12) { f = -w.joy.y; s = w.joy.x; mag = Math.min(1, Math.hypot(f, s)); run = mag > 0.88; }
    if(cover&&(!canCover()||mag>.12||w.jumpQ||Math.hypot(w.x-cover.x,w.z-cover.z)>.15||
      !world.blockedAtHeight?.(cover.x-cover.nx*.22,cover.z-cover.nz*.22,w.y)))cancelCover();
    if (w.down) { resetMotion(); w.jumpQ = false; w.speed = mag = 0; }
    if (w.crouch && !canCrouch()) cancelCrouch();
    if (w.slide && w.carryK) stance(true);
    const sprint = run && mag > .01 && !w.moveK;
    // A fresh sprint exits crouch. Continuing to hold sprint during the slide
    // should not immediately stand the player up when friction takes over.
    if (w.crouch && !w.slide && sprint && !sprintHeld) cancelCrouch();
    sprintHeld = sprint;
    if (w.crouch) run = false;
    if((w.jumpQ||pendingGrab)&&beginClimb(f,s,mag)){w.jumpQ=false;return;}
    { const B0 = w.body, on = SWIM_SURGE.on && B0.swim; if (on && held('jump', K)) w.surge = Math.max(w.surge || 0, 0.3); w.surge = Math.max(0, (w.surge || 0) - dt);   // [Emerly] swim surge (held jump on keys keeps it)
      const tk = on && w.surge > 0 ? SWIM_SURGE.kOf(run && !w.moveK) : 1; /* [v348] exact old jump-swim speeds */ w.sk = (w.sk || 1) + (tk - (w.sk || 1)) * Math.min(1, dt * (tk > (w.sk || 1) ? 5 : 2.5)); SWIM_SURGE.live = B0.swim ? w.sk : 1; }
    if (w.moveK) run = false; // [Timothy tps] aiming down the sights (js/onfoot/tps.js): no sprint
    // The stream is world velocity, not input or facing. Both drifting and
    // resisting it still go through the same walk collision/substep path.
    drift.x = drift.z = 0;drift.spill=false;
    if (!w.body.air && !w.body.climb && w.zipVx == null) {
      if(w.body.swim)world.current?.(w.x,w.z,w.y,drift);
      else if(w.body.wade>.15)world.current?.(w.x,w.z,w.y,drift,true);
    }
    let want = 0;
    if (w.slide) slideMove(dt, f, s, mag);
    else if (mag > 0.01) {
      const n = Math.hypot(f, s), fx = Math.sin(w.camYaw), fz = Math.cos(w.camYaw), dx = (fx * f - fz * s) / n, dz = (fz * f + fx * s) / n;
      if(shoreMotion()&&probe<=0&&!w.jumpQ&&canCrouch()&&!w.carryK&&!w.moveK&&f>.45&&f/Math.hypot(f,s)>.86){
        probe=.045;
        if(w.crouch&&world.lower){
          const q=world.lower(w.x,w.z,w.y,dx,dz);
          if(q){ridePlan(q,-dx,-dz,true,true);return;}
        }else if(run&&w.speed>4&&world.vault){
          const q=world.vault(w.x,w.z,w.y,dx,dz);
          if(q){ridePlan(q,dx,dz,true);return;}
        }
      }
      const drySprint = !w.body.wade && !w.body.hop && !w.body.climb && w.zipVx == null;
      want = (w.body.swim ? PHYS.swim[run ? 1 : 0] : (run ? (drySprint ? WALK.run : LEGACY_RUN) : WALK.walk) * wadeFactor(w.body)) * (w.joy.on ? Math.max(0.35, mag) : 1) * (w.body.swim ? (w.sk || 1) * (PILLY_ENABLED ? globalThis.__pfpPillySwim || 1 : 1) : 1); /* [Pilly] companion level = swim speed */ // [Raul] swim / wade slower [Emerly] x the swim surge
      // Only the owner's live walker gets this multiplier: sprint on land, stroke in water.
      // Preserve normal camera, carry, sights, climb and swept-collision rules.
      const mul = w.body.swim ? adminMovementMul('swim') : run && !w.body.wade && !w.body.climb && w.zipVx == null ? adminMovementMul('run') : 1;
      if (mul > 1) want = Math.min(want * mul, LEGACY_RUN * 5);
      // A deliberate dock-gap jump adds a running takeoff only while the
      // player continues to push in its launch direction. No drift/teleport.
      const gapPace=world.jumpPace?.();
      if (gapPace && dx*gapPace.dx+dz*gapPace.dz>.87) want=Math.max(want,gapPace.speed);
      if (w.crouch) want = LOW_MOVE.crouch * (w.joy.on ? Math.max(.35, mag) : 1);
      if (w.moveK) want *= w.moveK; // [Timothy tps] ADS: half speed
      if (w.carryK) want *= w.carryK; // [v349 money-makers] hauling a smuggler crate: 80% speed
      if (climbing(w.body)) want = Math.min(want, PHYS.climbV);
      if (mul < priorAdminMul) w.speed = Math.min(w.speed, want);
      priorAdminMul = mul; // [Raul swim-anim] shuffle forward during the 0.6 s pull-up out of the water
      const yawT = Math.atan2(dx, dz); let dy = yawT - w.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      let got;
      if (w.body.swim || w.body.hop || w.body.climb || w.body.wade || w.zipVx != null) {
        vx = vz = 0; w.yaw += dy * Math.min(1, dt * 12);
        w.speed += (want - w.speed) * Math.min(1, dt * 10);
        got = step((dx * w.speed + drift.x) * dt, (dz * w.speed + drift.z) * dt);
        // Preserve only the player's own motion as they cross onto dry ground.
        if (got === 1 && w.zipVx == null) { vx = dx * w.speed; vz = dz * w.speed; }
      } else {
        // Integrate the velocity response analytically. A turn retains some sideways
        // motion, but a reversal immediately brakes the component opposing input.
        w.yaw += dy * (1 - Math.exp(-14 * dt));
        const rate = w.body.air ? 9 : 13, blend = 1 - Math.exp(-rate * dt);
        const oppose = Math.min(0, vx * dx + vz * dz);
        vx -= dx * oppose; vz -= dz * oppose;
        const prior = Math.hypot(vx, vz), cap = Math.min(w.speed, want);
        if (prior > cap && prior > 0) { vx *= cap / prior; vz *= cap / prior; }
        const tx = dx * want, tz = dz * want;
        const sx = tx * dt + (vx - tx) * blend / rate, sz = tz * dt + (vz - tz) * blend / rate;
        vx += (tx - vx) * blend; vz += (tz - vz) * blend;
        const x0 = w.x, z0 = w.z;
        got = step(sx, sz);
        if (got < 1) {
          // Keep the velocity parallel to the resolved slide. Clearing both axes
          // would restart acceleration every frame along a long wall.
          const mx = w.x - x0, mz = w.z - z0, d2 = mx * mx + mz * mz;
          const k = d2 > 1e-12 ? Math.max(0, (vx * mx + vz * mz) / d2) : 0;
          vx = mx * k; vz = mz * k;
        }
        w.speed = Math.hypot(vx, vz);
      }
      if (got < 0.3) w.speed *= 0.5;
      // the camera drifts behind you while you walk (not while you are dragging / just dragged it)
      if (!w.eyeView && !padActive() && !w.drags.size && performance.now() - w.look > 1200) { let c = w.yaw - w.camYaw; c = Math.atan2(Math.sin(c), Math.cos(c)); w.camYaw += c * Math.min(1, dt * 1.4 * mag); }
    } else {
      vx = vz = 0;
      w.speed += (0 - w.speed) * Math.min(1, dt * 12);
      if (drift.x || drift.z) step(drift.x * dt, drift.z * dt);
    }
    if (cover&&!w.eyeView&&w.faceYaw==null) w.yaw=Math.atan2(cover.nx,cover.nz);
    else if (w.eyeView && !w.slide && !w.body.swim) w.yaw = w.camYaw;
    else if (w.faceYaw !== undefined && w.faceYaw !== null) w.yaw = w.faceYaw; // [Timothy tps] aiming / just fired: face the crosshair
    // [Raul] vertical: exact ground on slopes (no smoothing lag), eased steps, gravity off ledges + jumps, swim at the surface
    const B = w.body;
    if (w.jumpQ) {
      w.jumpQ = false;
      if(shoreMotion()&&!B.air&&run&&w.speed>5&&!w.carryK&&!w.crouch&&!B.swim&&world.waterAtHeight&&world.groundAtHeight){
        const x=w.x+Math.sin(w.yaw)*4,z=w.z+Math.cos(w.yaw)*4;
        const surface=world.waterAtHeight(x,z,w.y),bed=Number.isFinite(surface)?world.groundAtHeight(x,z,surface):null;
        w.plunge=Number.isFinite(surface)&&Number.isFinite(bed)&&w.y-surface>2.4&&bed<surface-1.1;
      }
      if (!jump() && B.air && B.vy < 0 && !B.hop && !B.climb && w.zipVx == null) B.jumpBuffer = JUMP.buffer;
    }
    if (w.zipVx != null) { // [Emerly zipline-v2] leftover horizontal after a mid-ride drop
      step(w.zipVx * dt, w.zipVz * dt); w.zipVx *= Math.exp(-dt * 0.5); w.zipVz *= Math.exp(-dt * 0.5);
      if (!w.body.air || Math.hypot(w.zipVx, w.zipVz) < 0.5) w.zipVx = w.zipVz = null; }
    if(drift.spill&&!B.air&&world.summitSpillEdge?.(w.x,w.z)) {
      // Water carried us over the actual wet lip. Follow the normal fall
      // arc instead of planting feet on the near-vertical next grid cell.
      B.air=true;B.airT=0;B.ledge=false;B.off=0;B.last=null;B.vy=0;
      // The sheet lands 21 m beyond the lip. Over the body's 1.7 s drop
      // (including drag) carry the swimmer clear of the vaulted overhang.
      const carry=14.92/Math.hypot(drift.x,drift.z);
      spillX=drift.x*carry;spillZ=drift.z*carry;spillTime=1.8;
    }else if(B.air&&spillTime>0){
      const h=Math.min(dt,spillTime);step(spillX*h,spillZ*h);spillTime-=h;
      const fade=Math.exp(-.22*h);spillX*=fade;spillZ*=fade;
    }
    const shoreBump=world.shoreAirContact?.(w,dt,shoreTrace);
    shoreTrace=null;
    if(shoreBump){w.x=shoreBump.x;w.z=shoreBump.z;vx=vz=0;w.speed=0;}
    const previousY=B.y, previousTread=B.tread;
    stepBody(B, world, w.x, w.z, dt, w.speed);
    if(world.separateLanding && !B.swim && !B.climb && !B.hop &&
       (B.ev==='land'||B.y<previousY-.001) && shoreMotion()){
      const p=world.separateLanding(w.x,w.z,B.y,B.air);
      if(p){
        w.x=p.x;w.z=p.z;
        if(!B.air){B.y=B.last=p.floor;B.off=0;}
      }
    }
    if(!B.air){spillX=spillZ=spillTime=0;mantleLaunch=pendingGrab=null;}
    if (B.ev === 'land' || B.ev === 'splash') { w.landT = B.landT; w.falls += B.impact > 9 ? 1 : 0; }
    const diveOnEntry=shoreMotion()&&w.plunge&&B.swim&&B.ev==='splash';
    if(!B.air||B.swim)w.plunge=false;
    if (B.jumpBuffer > 0) {
      // Compare against the actual contact time, including on a slow phone frame.
      // Only the regular jump path increments the peer-visible jump sequence.
      if (B.ev === 'land' && !B.wade && dt - B.landAge <= B.jumpBuffer + 1e-8) jump();
      B.jumpBuffer = B.air && !B.hop ? Math.max(0, B.jumpBuffer - dt) : 0;
    }
    // As before the exact-height stair pass, ease the rendered character and
    // eye between treads. The physical body stays on the selected solid floor.
    // Never carry an old stair correction into a jump, swim, ride or teleport.
    if(B.air||B.swim||B.climb||w.ride||w.rest)w.stairOffset=0;
    else {
      let off=w.stairOffset||0;
      if(B.tread||previousTread){const rise=B.y-previousY;if(Math.abs(rise)<.55)off-=rise;else off=0;}
      w.stairOffset=Math.max(-.30,Math.min(.30,off))*Math.exp(-Math.min(dt,.25)*PHYS.stepEase);
      if(Math.abs(w.stairOffset)<.0005)w.stairOffset=0;
    }
    w.y = B.y; w.air = B.air; w.vy = B.vy; w.swim = B.swim; w.wade = B.wade; w.jh = 0;
    if(diveOnEntry&&freeSwim.enter())w.pitch=.48;
    if(cover&&!canCover())cancelCover();
    if (w.crouch && !canCrouch()) cancelCrouch();
    w.cameraDrop += (stanceDrop(w) - w.cameraDrop) * (1 - Math.exp(-15 * dt));
    fx ||= waterFX(pirate.object.parent, low); bodyFX(fx, B, w.x, w.z, w.speed, dt, world.water); if (fx) fx.update();
    place(dt); if(shoreMotion())travelPose(pirate.object,w,dt);pirate.groundFrame?.(world, w); pirate.update(dt, w.speed, w.pose);
    fovPush(dt, Math.min(1, Math.max(0, (w.speed - WALK.walk) / (WALK.run - WALK.walk)))); w.running = !w.crouch && w.speed > WALK.walk + 0.5;
    if (w.camHook) { w.camHook(dt); return; } // [Timothy tps] the musket's over-the-shoulder camera (js/onfoot/tps.js)
    followCam(dt, 10);
  }
  // Shared raid owns transforms. Do not step local collision, jump, water,
  // or movement; use the native rig/camera solely to display a server frame.
  function raidFrame(frame,dt){
    if(!w.active||!frame||!Number.isFinite(frame.x+frame.y+frame.z+frame.yaw))return;
    const beforeX=w.x,beforeZ=w.z;
    const speed=Math.min(8,Math.hypot(frame.x-beforeX,frame.z-beforeZ)/Math.max(.016,dt));
    Object.assign(w,{x:frame.x,y:frame.y,z:frame.z,yaw:frame.yaw,speed:frame.hp>0?speed:0,air:false,swim:false,wade:0,vy:0,jh:0,jumpQ:false,ride:null,rest:null,stairOffset:0,cameraDrop:0,running:speed>4.5});
    Object.assign(w.body,{y:frame.y,last:frame.y,air:false,swim:false,wade:0,vy:0,climb:0,hop:false,jumpBuffer:0,ev:null});
    cancelCrouch();place(dt);pirate.groundFrame?.(world,w);pirate.update(dt,w.speed,w.pose);
    if(w.camHook){w.camHook(dt);return;}followCam(dt,10);
  }
  return { w, world, freeSwim, enter, exit, raidFrame, clearPlanarMotion:()=>{vx=vz=0;},update, onKey, snapCam, canCrouch, canTuck, canSlide, toggleCrouch, cancelCrouch, canCover, toggleCover, cancelCover, jump: () => { w.jumpQ = true; }, get active() { return w.active; } };
}
