// Visual layer for on-foot V7/V8 rigs. One set of scratch quaternions per
// actor. Position, collision and jump events are owned by the walker.
import * as THREE from 'three';
import { rig, BONES, leg, arm, eul } from './swimPose.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = x => (x = clamp(x), x*x*(3-2*x));
const wrap = t => Math.atan2(Math.sin(t), Math.cos(t));
const table = () => Object.fromEntries(BONES.map(n => [n, new THREE.Quaternion()]));
const free = new Set([null, undefined, 'idle', 'walk', 'run', 'fall', 'jump']);

export function makeFootMotion(p) {
  const r = rig(p);
  if (!r || !p.v7) return null;
  const { B, R, dir } = r, Q = table(), base = table();
  const temp = new THREE.Quaternion(), e = new THREE.Euler();
  let y0 = 0, captured = false, valid = false, yaw = 0, v = 0, roll = 0, pitch = 0;
  let air = 0, lift = 0, land = 1, force = 0, lead = 'L', wasAir = false, time = 0;
  let crouch = 0, slide = 0, stride = 0;
  let mode = 'pirate', active = false;
  function sample(dt, root, speed, state, otherPose = false) {
    const data = root.userData, nextYaw = root.rotation.y;
    dt = clamp(dt || 0, 0, .125);
    speed = clamp(speed || 0, 0, 12);
    active = free.has(state) && !otherPose && !data.emote && !data.canoeSeat && !(p._zip?.w > 0);
    mode = p.footSkin || 'pirate';
    if (!active || !valid) {
      yaw = nextYaw; v = speed; pitch = roll = air = crouch = slide = 0; land = 1; wasAir = false;
    }
    valid = active;
    if (!active || dt <= 0) return;
    time += dt;
    const up = !!data.air || state === 'fall' || state === 'jump';
    const low = !up && (data.crouch || data.slide);
    crouch = clamp(crouch + dt * (low ? 7.5 : -8));
    slide = clamp(slide + dt * (!up && data.slide ? 7.5 : -8));
    stride = (stride + speed * dt * 5.1) % (2*Math.PI);
    if (up && !wasAir) {
      // Lift the leading knee according to the current gait, never randomize a replay.
      lead = B['thigh.L'].quaternion.x <= B['thigh.R'].quaternion.x ? 'L' : 'R';
      land = 1;
    }
    if (!up && (wasAir || data.landImpact > 0)) {
      force = clamp((data.landImpact || 7) / 10, .25, 1);
      land = 0;
    }
    if (up) lift = smooth(((data.airVy ?? (state === 'fall' ? -8 : 0)) + 6) / 13);
    air = clamp(air + dt * (up ? 10 : -12));
    land = Math.min(1, land + dt / (mode === 'pilly' ? .32 : .27));
    wasAir = up;
    const rate = wrap(nextYaw - yaw) / dt, accel = (speed - v) / dt;
    const follow = 1 - Math.exp(-dt * 12);
    roll += ((up ? 0 : -clamp(rate * .037, -.185, .185) * clamp(speed / 5)) - roll) * follow;
    pitch += ((up ? 0 : clamp(accel * .004, -.10, .115) + .052 * clamp(speed / 9.6)) - pitch) * follow;
    yaw = nextYaw; v = speed;
  }
  function rotate(n, x, y, z) {
    temp.setFromEuler(e.set(x,y,z));
    B[n].quaternion.premultiply(temp);
  }
  function restore() {
    if (!captured) return;
    for (const n of BONES) B[n].quaternion.copy(base[n]);
    B.root.position.y = y0;
    captured = false;
  }
  function apply() {
    // Cache the *mixer* pose. Constant tracks can skip writes in Three even
    // during a crossfade. Always restore these before the following mixer step.
    for (const n of BONES) base[n].copy(B[n].quaternion);
    y0 = B.root.position.y; captured = true;
    if (!active) return;
    const capsule = mode === 'pilly', bone = mode === 'skeleton';
    const a = smooth(air), c = smooth(crouch), s = smooth(slide);
    // Sample the real stride rather than running a second animation clock.
    // At sprint speed the forward knee lifts, the opposing arm drives and the
    // shoulders counter-rotate, including on the first stride after landing.
    const run = smooth((v - 4.2) / 4.6) * (1-a) * (1-c);
    if (run > .001) {
      const beat = clamp((base['thigh.R'].x - base['thigh.L'].x) * 1.42,-1,1);
      const pulse = beat * run;
      rotate('spine',.075*run,.074*pulse,0);
      rotate('head',-.047*run,-.06*pulse,0);
      rotate('thigh.L',-.09*Math.max(0,pulse),0,0);
      rotate('thigh.R',.09*Math.min(0,pulse),0,0);
      rotate('upperarm.L',.12*pulse,0,.048*run);
      rotate('upperarm.R',-.12*pulse,0,-.048*run);
      rotate('forearm.L',0,-.18*run,0);
      rotate('forearm.R',0,.18*run,0);
    }
    if (c > 0) {
      // Knees forward and heels under the hips in a crouch. Unfold the lead
      // leg and sit back into the slide. Moving crouch steps follow distance.
      const w = clamp(v/1.65), step = Math.sin(stride)*w;
      const mix = (low,glide) => low + (glide-low) * (s/c);
      const left = Math.max(0,Math.cos(stride))*w, right = Math.max(0,-Math.cos(stride))*w;
      leg(Q,R,'L',mix(-.86+.30*step-.32*left,-1.64),mix(1.49+.38*left,.34),mix(.15,.14));
      leg(Q,R,'R',mix(-.86-.30*step-.32*right,-1.79),mix(1.49+.38*right,1.25),mix(.15,.37));
      arm(Q,R,dir,'L',mix(.4,.86),mix(-.69,-.56),mix(.54+.18*step,-.26),.65);
      arm(Q,R,dir,'R',.40,-.64,.6-.19*step,.70);
      for (const n of BONES) if (n!=='root' && n!=='spine' && n!=='head') B[n].quaternion.slerp(Q[n],c);
      const low = p.female ? .20 : .157;
      const drop = mix(low-(.015*w*Math.abs(Math.cos(stride))), p.female ? .405 : .32);
      B.root.position.y -= drop*c / Math.max(.5,p.root.scale.y);
      rotate('spine',mix(.35,-.39)*c,-.21*s,-.10*s);
      rotate('head',mix(-.23,.32)*c,.17*s,.06*s);
    }
    if (a > 0) {
      const back = lead === 'L' ? 'R' : 'L', tuck = capsule ? 1.09 : 1;
      eul(Q,R,'root',0,0,0);
      eul(Q,R,'spine',.065+.12*lift,lead === 'L' ? -.095 : .095,0);
      eul(Q,R,'head',.10-.23*lift,0,0);
      leg(Q,R,lead,(-.28-.78*lift)*tuck,.47+.70*lift,.082);
      leg(Q,R,back,.1+.20*lift,.34+.57*lift,.11);
      arm(Q,R,dir,back,.88-.48*lift,-.10-.15*lift,.42+.53*lift,.33+.54*lift);
      arm(Q,R,dir,lead,.97-.47*lift,-.06-.48*lift,-.19-.46*lift,.18+.12*lift);
      for (const n of BONES) B[n].quaternion.slerp(Q[n],a);
    }
    // Fast eccentric compression, slower return to stand. The pelvis is
    // lowered in rig units, not by shrinking the character or moving its collider.
    const squash = land < .25 ? smooth(land/.25) : 1-smooth((land-.25)/.75);
    const k = force * squash * (1-c) * (capsule ? 1.12 : bone ? .88 : 1);
    if (k > .001) {
      const bend = k * .39;
      for (const side of ['L','R']) {
        rotate('thigh.'+side,-bend,0,0);
        rotate('shin.'+side,bend*1.90,0,0);
      }
      B.root.position.y -= (.038*k*k + (p.female ? .014*k : 0)) / Math.max(.5,p.root.scale.y);
    }
    const still = 1-clamp(v / 1.8), rock = Math.sin(time*2.6) * still * (1-a);
    const follow = bone ? Math.sin(land*11)*(1-land)*force*.068 : 0;
    const lean = pitch + k*.22 + rock * (capsule ? .027 : .009);
    rotate('spine',lean,0,roll + (capsule ? .022*rock : 0));
    rotate('head',-.62*lean + follow, -.46*roll, -.45*roll + (bone ? .016*rock : 0));
  }
  return { sample, restore, apply };
}
