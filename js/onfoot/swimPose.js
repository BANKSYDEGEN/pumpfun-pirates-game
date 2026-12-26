// [Raul] PUMPFUN PIRATES swim animation (BANKSY queue: "swim animation polish"). Procedural bone poses on the shared v4 armature
// (v4 + v5 bodies, hi + lo: root, spine, head, upperarm/forearm/thigh/shin .L/.R; rest = T-pose, every bone ~identity, facing +Z):
//  - tread : upright, arms sculling out to the sides, egg-beater legs (the pirate is still in deep water)
//  - swim  : front crawl, speed-sensitive arm cycle with a cadence limit, flutter kick, body roll
//            + alternating breaths every third stroke, submerged sculling, glide and ascent kicks
//  - climb : the 0.6 s pull-up out of the water (js/onfoot/physics.js PHYS.climbT): reach onto the ledge, press up, knee up, stand
//  - hop   : the surface kick (jump in deep water): streamline arms over the head, dolphin kick, nose-down re-entry
//  - ladder: [dock-ladders] up a dock ladder (js/dock/ladders.js ride): hands reach up the rails in turn, feet step up the rungs, then
//            a press over the top hoop onto the deck (upright: the body itself never tilts)
// Applied after the mixer (PirateGLB.post) and blended in / out over ~0.2 s so it never pops against the idle / walk / run clips.
// Cost: ~12 quaternion writes per visible pirate per frame, no allocation (phone-safe).
import * as THREE from 'three';

export const SWIM_STRIDE = 2.2; // legacy import
// Gameplay speeds range up to ~17.5 m/s on a surge. Let the extra speed extend
// the glide rather than spinning both arms through eight cycles per second.
export const crawlCadence = speed => Math.min(1.36, .47 + .098 * Math.max(0, speed));
const SIDES = ['L', 'R'];
export const BONES = ['root', 'spine', 'head', 'upperarm.L', 'forearm.L', 'upperarm.R', 'forearm.R', 'thigh.L', 'shin.L', 'thigh.R', 'shin.R'];
const BY = Object.fromEntries(BONES.flatMap((n) => [[n, n], [n.replace(/[^a-zA-Z]/g, ''), n]]));
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _d = new THREE.Vector3();
export const TAU = Math.PI * 2; export const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function rig(p) { // bone handles + rest quaternions + each arm's rest direction (to its child), once per body
  if (p._swRig !== undefined) return p._swRig; const B = {}; let ok = true;
  p.scene?.traverse((o) => { if (!o.isBone) return; const n = BY[o.name] || BY[o.name.replace(/[^a-zA-Z]/g, '')]; if (n && !B[n]) B[n] = o; }); // GLTFLoader drops the '.' (upperarm.L -> upperarmL)
  for (const n of BONES) if (!B[n]) ok = false;
  if (!ok) return (p._swRig = null);
  const R = {}; for (const n of BONES) R[n] = B[n].userData.swRest || (B[n].userData.swRest = B[n].quaternion.clone()); // the bind pose (captured before any clip ran: see PirateGLB._init)
  const dir = {}; for (const s of ['L', 'R']) { const fa = B['forearm.' + s]; dir[s] = fa.position.clone().applyQuaternion(R['upperarm.' + s]).normalize(); }
  return (p._swRig = { B, R, dir }); }

// per-bone targets (local, written into S then slerped over the mixer's pose by weight w)
export function eul(S, R, n, x, y, z) { _e.set(x, y, z, 'XYZ'); S[n].setFromEuler(_e).multiply(R[n]); }
export function arm(S, R, dir, s, tx, ty, tz, bend) { // s = 'L' | 'R': point the upper arm along (tx, ty, tz) (spine frame, mirrored for R), bend the elbow
  const m = s === 'L' ? 1 : -1; _d.set(tx * m, ty, tz).normalize(); _q.setFromUnitVectors(dir[s], _d); S['upperarm.' + s].copy(_q).multiply(R['upperarm.' + s]);
  _e.set(0, -bend * m, 0); S['forearm.' + s].setFromEuler(_e).multiply(R['forearm.' + s]); }
export function leg(S, R, s, thigh, knee, out = 0) { const m = s === 'L' ? 1 : -1; eul(S, R, 'thigh.' + s, thigh, 0, out * m); eul(S, R, 'shin.' + s, knee, 0, 0); }

function tread(S, R, dir, t) {
  const a = t * 3.1, sc = Math.sin(a);
  eul(S, R, 'root', 0, 0, 0); eul(S, R, 'spine', 0.05, Math.sin(a * 0.5) * 0.05, 0); eul(S, R, 'head', -0.18, Math.sin(t * 0.7) * 0.25, 0);
  arm(S, R, dir, 'L', 1, -0.3, 0.35 + 0.35 * sc, 0.35 + 0.15 * sc); arm(S, R, dir, 'R', 1, -0.3, 0.35 - 0.35 * sc, 0.35 - 0.15 * sc); // sculling sweeps just under the surface
  const e = t * 4.2; leg(S, R, 'L', -0.75 + 0.25 * Math.sin(e), 1.05 + 0.35 * Math.cos(e), 0.35); leg(S, R, 'R', -0.75 + 0.25 * Math.sin(e + Math.PI), 1.05 + 0.35 * Math.cos(e + Math.PI), 0.35); }
function crawl(S, R, dir, ph) {
  // Positive local yaw lifts the left shoulder once the body is prone.
  const roll = -.39 * Math.sin(ph);
  const side = Math.cos((ph - 1.44 * Math.PI) / 3);
  const breath = sm(.94,.997,side) - sm(.94,.997,-side);
  eul(S,R,'root',0,roll * .17,0);
  eul(S,R,'spine',.038 * Math.cos(ph * 2),roll * .83,0);
  eul(S,R,'head',-.54 - .09 * Math.abs(breath),-.56 * roll + breath * .98,.07 * breath);
  for (const s of SIDES) {
    const angle = ph + (s === 'L' ? 0 : Math.PI);
    // Slow the reach into the catch, accelerate past the hip, recover elbow-first.
    const q = angle - .28 * Math.sin(angle) - .08 * Math.sin(2 * angle);
    const n = Math.sin(q), c = Math.cos(q), pull = Math.max(0,n), lift = Math.max(0,-n);
    arm(S,R,dir,s,.32 + .11 * c + .55 * lift,c,.93 * n,.11 + .66 * pull + 1.06 * lift);
    const beat = ph * 3 + (s === 'L' ? 0 : Math.PI);
    leg(S,R,s,-.08 + .235 * Math.sin(beat),.115 + .265 * Math.max(0,Math.sin(beat - .95)),.06);
  }
}

function submerged(S,R,dir,sw) {
  const rise = Math.min(1,Math.max(0,sw.vy / 3.4));
  const down = Math.min(1,Math.max(0,-sw.vy / 2.45));
  const moving = Math.max(sw.drive,down,rise);
  // A quiet hover sculls. At speed, pause in streamline between broad pulls.
  // During a change in depth the arms reach into the new direction of travel.
  const pull = sm(.16,.95,Math.sin(sw.pull));
  const reach = moving * (1 - .92 * pull * (1 - .84 * (rise + down)));
  const scull = Math.sin(2 * sw.pull);
  const roll = .075 * Math.sin(sw.pull * 2);
  eul(S,R,'root',.038 * Math.sin(sw.kick),0,0);
  eul(S,R,'spine',-.085 * rise + .07 * down,roll,0);
  eul(S,R,'head',-.46 - .22 * rise + .23 * down,-.5 * roll,.03 * scull);
  for (const s of SIDES) {
    const m = s === 'L' ? 1 : -1;
    const width = .90 - .48 * reach + .25 * moving * pull;
    arm(S,R,dir,s,width,-.28 + 1.26 * reach,.28 + .16 * m * scull * (1 - reach) + .22 * pull,
      .49 - .38 * reach + .26 * pull);
    // Hip-led flutter. The lower leg trails the thigh. Vertical ascent recruits
    // a wider, deeper kick, while the glide keeps a relaxed knee.
    const q = sw.kick + (s === 'L' ? 0 : Math.PI);
    const amp = .10 + .19 * moving + .08 * rise;
    leg(S,R,s,-.29 + .17 * moving + amp * Math.sin(q),
      .49 - .32 * moving + (amp + .10) * Math.max(0,Math.sin(q - .85)),.17 - .105 * moving + .08 * rise);
  }
}
function blendBones(target,other,w) {
  for (const n of BONES) target[n].slerp(other[n],w);
}
function climb(S, R, dir, k) { // k 0..1 over the pull-up
  const reach = 1 - sm(0.2, 0.55, k), press = sm(0.2, 0.55, k) * (1 - sm(0.7, 1, k)), stand = sm(0.7, 1, k), knee = sm(0.3, 0.6, k) * (1 - sm(0.8, 1, k));
  eul(S, R, 'root', 0, 0, 0); eul(S, R, 'spine', 0.35 * press + 0.15 * reach, 0, 0); eul(S, R, 'head', -0.3 * reach + 0.1 * press, 0, 0);
  for (const s of ['L', 'R']) arm(S, R, dir, s, 0.3 * reach + 0.35 * press + 0.25 * stand, 0.75 * reach - 0.55 * press - 1 * stand, 0.85 * reach + 0.6 * press + 0.08 * stand, 0.15 * reach + 1.25 * press + 0.2 * stand);
  leg(S, R, 'L', -1.5 * knee, 1.6 * knee + 0.15 * reach, 0.05); leg(S, R, 'R', 0.25 * (reach + press) * (1 - stand), 0.35 * press, 0.03); }
// Distance runs in signed rung intervals. During the support half of a
// stroke, the changing shoulder height is cancelled one-for-one by the arm.
// During transfer the hand clears the rung and moves to the next one on
// its side. No clock to restart on a reversal, a pause or a low-FPS frame.
export function rungOffset(q) {
  const u = q + .5 - 2 * Math.floor((q + .5) / 2);
  return .5 - u + 2 * sm(1,2,u);
}
const _reach = new THREE.Vector3(), _elbow = new THREE.Vector3();
function ladder(S, r, sw, scale) {
  const { B, R, dir } = r;
  const top = sm(0,1,sw.over), press = Math.sin(Math.PI * top);
  const step = sw.rung, spacing = sw.spacing;
  const pitch = sw.grip?.53:.125 * (1-top) + .23 * press;
  const sn = Math.sin(pitch), cs = Math.cos(pitch);
  eul(S,R,'root',0,0,0);
  eul(S,R,'spine',pitch,0,0);
  eul(S,R,'head',sw.grip&&sw.gripMale?.18:-.29*(1-top)+.08*press,.048*Math.sin(step*Math.PI)*(1-top),0);
  for (const s of SIDES) {
    const left = s==='L', side = left ? 1 : -1;
    const upper = 'upperarm.'+s, fore = 'forearm.'+s;
    const shoulder = B[upper].position, armLength = Math.max(.025,B[fore].position.length()*scale);
    const base = B.root.position.y + B.spine.position.y;
    const shoulderH = (base + cs*shoulder.y - sn*shoulder.z)*scale;
    const q = step + shoulderH/spacing + (left ? 0 : 1);
    const u = q+.5 - 2*Math.floor((q+.5)/2), sweep = Math.sin(Math.PI*Math.max(0,u-1))**2;
    const lift = sw.grip?(sw.lipHeight??1.47)+(sw.gripMale?.06:0)-shoulderH:rungOffset(q)*spacing*(1-top) - .20*top - .08*press;
    const forward = ((sw.grip?(sw.lipReach??.41)-(sw.gripMale?.035:0):sw.rungReach??.279) - (sn*shoulder.y+cs*shoulder.z)*scale - (sw.grip?0:.066*sweep))*(1-top) + .08*top;
    _reach.set(side*(.009 + .034*sweep),cs*lift+sn*forward,cs*forward-sn*lift);
    const distance = Math.max(Math.abs(armLength-.15)+.001,Math.min(armLength+.149,_reach.length()));
    _reach.normalize();
    // Solve the elbow in the shoulder frame. The pole points out and down.
    _elbow.set(.72*side,-1,0);
    _elbow.addScaledVector(_reach,-_reach.dot(_elbow)).normalize();
    const along = (armLength*armLength+distance*distance-.15*.15)/(2*distance);
    _elbow.multiplyScalar(Math.sqrt(Math.max(0,armLength*armLength-along*along))).addScaledVector(_reach,along);
    _reach.multiplyScalar(distance).sub(_elbow).normalize();
    S[upper].setFromUnitVectors(dir[s],_elbow.normalize()).multiply(R[upper]);
    _reach.applyQuaternion(_q.copy(S[upper]).invert());
    S[fore].setFromUnitVectors(_v.set(side,0,0),_reach);

    // Opposite leg raises during the reach. The knee takes the load, then
    // extends as the hips rise. At the lip the lead boot steps over first.
    const legHeight = (B.root.position.y+B['thigh.'+s].position.y)*scale;
    const foot = .62+rungOffset(step+.62+(left?1:0));
    const flex = Math.acos(Math.max(.06,1-foot*spacing/Math.max(.32,legHeight)));
    const high = (left ? 1.28 : .31)*press;
    leg(S,R,s,-(.29+flex)*(1-top)-high,(.08+1.77*flex)*(1-top)+high*1.06,.063*(1-top));
  }
}
// [bed-desk] js/dock/bedDesk.js: the body is laid flat (lie) or set on the chair (sit) by the room; these are the limbs over it
function lie(S, R, dir, t, bunkCalves = false) { // recline against the mattress; slight head support, arms relaxed beside the torso
  const br = Math.sin(t * 1.5) * 0.01;
  eul(S, R, 'root', 0, 0, 0); eul(S, R, 'spine', 0.12 + br, 0, 0); eul(S, R, 'head', 0.12, 0.03, 0);
  arm(S, R, dir, 'L', 0.14, -1, 0.12, 0.28); arm(S, R, dir, 'R', 0.14, -1, 0.12, 0.28);
  // The female rig's thighs already meet the cabin blanket; relax only her
  // calves against the bunk, without tilting or lowering her pelvis.
  const knee = bunkCalves ? .42 : 0;
  leg(S, R, 'L', 0.0, knee, 0.03); leg(S, R, 'R', 0.0, knee + 0.03, 0.03); }
function sit(S, R, dir, t, stool = false) { // on the chair facing the desk: thighs level, shins down, a little lean in, both hands resting on the desk top
  const br = Math.sin(t * 1.8) * 0.012;
  eul(S, R, 'root', 0, 0, 0); eul(S, R, 'spine', 0.12 + br, 0, 0); eul(S, R, 'head', 0.16, Math.sin(t * 0.4) * 0.08, 0);
  arm(S, R, dir, 'L', 0.22, -0.32, 0.92, 0.5); arm(S, R, dir, 'R', 0.22, -0.32, 0.92, 0.5);
  const thigh=stool?-1.14:-1.5,knee=stool?1.01:1.45;
  leg(S, R, 'L', thigh, knee, 0.06); leg(S, R, 'R', thigh, knee, 0.06); }
export const REST_POSES = Object.freeze(['lie', 'sit']);
function hop(S, R, dir, k) { // k 0..1 over the surface kick
  const up = 1 - sm(0.75, 1, k), kick = Math.sin(k * TAU * 1.5) * (1 - k);
  eul(S, R, 'root', 0, 0, 0); eul(S, R, 'spine', -0.3 * Math.sin(k * Math.PI), 0, 0); eul(S, R, 'head', -0.2 + 0.35 * k, 0, 0);
  for (const s of ['L', 'R']) arm(S, R, dir, s, 0.12, 0.6 + 0.4 * up, 0.55 * (1 - up) + 0.2, 0.1);
  for (const s of ['L', 'R']) leg(S, R, s, 0.25 + 0.45 * kick, 0.2 + 0.6 * Math.max(0, -kick), 0); }

// called from js/onfoot/pirate.js every frame with the physics state (poseBody): 'swim' | 'tread' | 'climb' | 'hop' | anything else (= fade out)
// k = climb / hop progress (0..1). Returns true while the procedural pose owns the body (the caller keeps the idle clip underneath).
const table = () => Object.fromEntries(BONES.map(n => [n,new THREE.Quaternion()]));
export function swimPose(p, state, dt, speed = 0, k = 0, data = null) {
  const r = rig(p); if (!r) return false;
  const sw = p._sw || (p._sw = { w: 0, ph: 0, t: Math.random() * 9, st: null, S: table(), mix: null,
    drive: 0, under: 0, vy: 0, kick: 0, pull: 0 });
  dt = Math.min(.25, Math.max(0,dt));
  const wasStool=sw.cabinStool;
  sw.cabinStool=data?.cabinRest==='sit';
  sw.bunkCalves=!!(p.v7&&p.female&&data?.cabinRest==='lie');
  if(data?.plunge&&data.air)state='plunge';
  const on = state==='plunge'||state === 'swim' || state === 'tread' || state === 'climb' || state === 'hop' || state === 'ladder' || state === 'lie' || state === 'sit' || state === 'canoe'; // [bed-desk] + lie / sit
  // Bed entry/get-up teleports the root between horizontal and vertical.
  // On either edge, do not leave a standing body in the reclined limb pose.
  sw.w = (state === 'lie'||(state==='sit'&&sw.cabinStool)) ? 1 : (sw.st === 'lie'||wasStool) && !on ? 0 : Math.min(1, Math.max(0, sw.w + (on ? 1 : -1) * dt / (state === 'climb' || sw.st === 'climb' || state === 'ladder' || sw.st === 'ladder' ? 0.12 : 0.22)));
  if (on) { sw.st = state; sw.kk = k;sw.grip=state==='climb'&&data?.hanging;
    if(sw.grip){sw.gripMale=!p.female;sw.over=sw.rung=0;sw.spacing=.29;sw.lipHeight=data.lipHeight;sw.lipReach=data.lipReach;} }
  if(state==='plunge')sw.w=1;
  else if(!on&&sw.st==='plunge')sw.w=0; sw.t += dt;
  if (state === 'ladder') {
    const fit=data?.ladderRungFit;
    sw.rung = fit?.step ?? (Number.isFinite(data?.ladderStep) ? data.ladderStep : 6*sm(0,.72,k));
    sw.spacing = Math.min(.48,Math.max(.15,fit?.spacing ?? (data?.ladderSpacing || .30)));
    sw.rungReach=fit?.reach ?? null;
    sw.over = data?.ladderOver ?? (k-.72)/.28;
  }
  if (sw.w > 0 && (sw.st === 'swim' || sw.st === 'tread')) {
    const drive = state === 'swim' ? sm(.16,2.65,speed) : 0;
    sw.drive += (drive - sw.drive) * (1 - Math.exp(-dt * 13));
    if (Math.abs(drive - sw.drive) < .002) sw.drive = drive;
    sw.under = sm(1.12,1.92,data?.diveDepth || 0);
    sw.vy = data?.diveVy || 0;
    sw.ph = (sw.ph + dt * TAU * crawlCadence(speed)) % (3 * TAU);
    const effort = Math.max(sw.drive,Math.min(1,Math.abs(sw.vy) / 2.45));
    sw.pull = (sw.pull + dt * TAU * (.28 + .24 * effort)) % TAU;
    sw.kick = (sw.kick + dt * TAU * (.63 + .99 * effort)) % TAU;
  } else sw.drive = sw.under = sw.vy = 0;
  if (p.addPost) p.addPost('swim', postPose, 0); else if (!p.post) p.post = postPose; // [Raul emotes] shared post hook (PirateGLB.addPost)
  return sw.w > 0; }
function postPose() { // after mixer.update: pose the bones (PirateGLB.update)
  const sw = this._sw, r = this._swRig; if (!sw || !r || sw.w <= 0) return; const { B, R, dir } = r, S = sw.S;
  if (sw.st === 'tread' || sw.st === 'swim') {
    if (sw.under === 1) submerged(S,R,dir,sw);
    else {
      if (sw.drive === 1) crawl(S,R,dir,sw.ph);
      else {
        tread(S,R,dir,sw.t);
        if (sw.drive > 0) {
          sw.mix ||= table(); crawl(sw.mix,R,dir,sw.ph); blendBones(S,sw.mix,sw.drive);
        }
      }
      if (sw.under > 0) {
        sw.mix ||= table(); submerged(sw.mix,R,dir,sw); blendBones(S,sw.mix,sw.under);
      }
    }
  } else if(sw.st==='climb'&&sw.grip){
    ladder(S,r,sw,this.root?.scale?.x||1);
  } else if(sw.st==='plunge'){
    eul(S,R,'root',0,0,0);eul(S,R,'spine',0,0,0);eul(S,R,'head',-.13,0,0);
    for(const side of ['L','R']){
      arm(S,R,dir,side,.12,1,.24,.15);
      leg(S,R,side,0,.08,0);
    }
  } else if (sw.st === 'climb') climb(S, R, dir, sw.kk); else if (sw.st === 'hop') hop(S, R, dir, sw.kk); else if (sw.st === 'ladder') ladder(S, r, sw, this.root?.scale?.x || 1); else if (sw.st === 'lie') lie(S, R, dir, sw.t, sw.bunkCalves); else if (sw.st === 'sit' || sw.st === 'canoe') sit(S, R, dir, sw.t, sw.st==='sit'&&sw.cabinStool); else return;
  const w = sw.w * sw.w * (3 - 2 * sw.w); for (const n of BONES) B[n].quaternion.slerp(S[n], w); }
