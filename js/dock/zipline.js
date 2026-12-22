// [Emerly zipline / v332] BANKSY t1763u–t1764u: cliff-edge short stands + Skull outer brow restored.
//   "make zipline from this corner of castle to the waterfall zipline" (in-game NE turret [-395,-57])
//   "Move the 2 waterfall hill zip lines to top of hill"
//   "Give them room that can get off and on, also make it so they can change direction while on zip line if want to return"
// CLIENT ONLY; &zipline=0 = none. Builds TWO lines: waterfall↔skull + castle↔waterfall.
// [zipline-shoot] BANKSY t491u: aim + shoot mid-ride (one hand on the trolley, free-look ADS, GUN stance).
import { SUMMIT } from '../island/summit.js';
import { buildLaunch } from '../island/areas/summitDetails.js';
import { cableTreeBand } from '../island/treeCollision.js';
import * as THREE from 'three';
import { pfpFlagMaterial } from '../island/areas/fort.js';
import { toon } from '../toon.js';
import { rig, arm, leg, eul, sm, BONES } from '../onfoot/swimPose.js';
import { OPT_ON, freezeStatic, mergeStaticGroup } from '../opt.js';

export const ZIP_ON = !(typeof location !== 'undefined' && /[?&]zipline=0(&|$)/.test(location.search));
export const ZIP = {
  // Ground clearance is measured to the rider's feet. The trolley has two short side grips.
  treeClear: 9, sag: 0.011, vMin: 13, vMax: 44, vUp: 20.5, g: 9.8, drag: 0.008, lift: 0.7, lower: 0.7,
  hang: 2.12, bob: 0.06, gantry: 2.35, crewGap: 0.3, crewDist: 4.2, grace: 0.25, cool: 0.6, dropVy: 1.2,
  revCool: 0.40,
};

// Castle NE turret (island map: -z = N, +x = E) — BANKSY screenshot corner, no spyglass.
export const CASTLE_ZIP = { x: -395, z: -57, y: 42, r: 3.6, gantryR: 4.35, gantryH: 2.35, embrasure: 0.55 }; // [v332] short turret gantry

function rimToward(H, from, toward, { maxR = 90, step = 2, look = 8, minDrop = 5, minH = 35 } = {}) {
  const dx = toward[0] - from[0], dz = toward[1] - from[1], n = Math.hypot(dx, dz) || 1;
  let best = null, score = -1e9;
  for (let d = 4; d <= maxR; d += step) {
    const x = from[0] + dx / n * d, z = from[1] + dz / n * d, h = H(x, z);
    if (h < minH) continue;
    const h2 = H(x + dx / n * look, z + dz / n * look), drop = h - h2;
    if (drop < minDrop) continue;
    const flat = Math.abs(H(x + 1.2, z) - H(x - 1.2, z)) + Math.abs(H(x, z + 1.2) - H(x, z - 1.2));
    const sc = drop * 2.4 + h * 0.04 - flat * 1.8 - d * 0.02;
    if (sc > score) { score = sc; best = [x, z]; }
  }
  return best;
}

function makeCy(gA, gB, hA, hB, sag) {
  return (t) => (gA + hA) * (1 - t) + (gB + hB) * t - sag * 4 * t * (1 - t);
}

function minClearance(H, A, B, cy, n = 250) {
  let minClr = 1e9;
  for (let i = 1; i < n; i++) {
    const t = i / n; if (t < 0.03 || t > 0.97) continue;
    const x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t;
    minClr = Math.min(minClr, cy(t) - H(x, z));
  }
  return minClr;
}

/** Summit peak of Waterfall Hill (same seed as v2). */
export function waterfallPeak(FM) {
  const H = (x, z) => FM.H(x, z);
  const cx = -206, cz = FM.LAKE.z - FM.LAKE.r - 28;
  let hill = [cx, cz], ha = -1e9;
  for (let x = cx - 55; x <= cx + 55; x += 3) for (let z = cz - 55; z <= cz + 55; z += 3) {
    const h = H(x, z); if (h > ha) { ha = h; hill = [x, z]; }
  }
  return { hill, ha };
}

/**
 * Two lines: Waterfall Hill cliff-edge stands + Skull outer brow (~52 m) + Castle NE turret.
 * [v332] BANKSY t1763u/t1764u: stands on the cliff lips (not summit centre), Skull restored to the
 * outer-brow search from 2f4b049, ALL gantries short (<= 2.75 m) so cables clear without towers.
 */
export function zipLines(FM) {
  const H = (x, z) => FM.H(x, z);
  const { hill, ha } = waterfallPeak(FM);
  const S = FM.SKULL;
  // Cliff-edge stands (probed): WF castle = W/SW lip facing CASTLE_ZIP; WF skull = N/NE lip facing Skull.
  // Fixed surveyed threshold centres. A new peak or an owner sculpt must never detach
  // a gantry from its graded approach, bridge or landing strip.
  const wfCastle = [...SUMMIT.castle], wfSkull = [...SUMMIT.skull];
  // [v332] restore 2f4b049 outer-brow Skull stand (~52 m from mouth). v309 rimToward(maxR:55)
  // was snapping onto the inner hump (~22 m) so the cable scraped the stone-path brow.
  let skull = (() => {
    const dx = wfSkull[0] - S.x, dz = wfSkull[1] - S.z, n = Math.hypot(dx, dz) || 1;
    let best = null, bs = -1e9;
    for (let d = 44; d <= 60; d += 1) {
      const x = S.x + dx / n * d, z = S.z + dz / n * d, h = H(x, z);
      if (h < 98) continue;
      const ahead = H(x + dx / n * 10, z + dz / n * 10), drop = h - ahead;
      if (drop < 4.0) continue;
      const flat = Math.abs(H(x + 1.2, z) - H(x - 1.2, z)) + Math.abs(H(x, z + 1.2) - H(x, z - 1.2));
      const sc = drop * 3.0 + h * 0.04 - flat * 1.2 - Math.abs(d - 52) * 0.35;
      if (sc > bs) { bs = sc; best = [x, z]; }
    }
    return best || [S.x + dx / n * 52, S.z + dz / n * 52];
  })();

  // ---- waterfall ↔ skull (short gantries, hard-capped <= 2.75) ----
  let hWfS = ZIP.gantry, hSk = Math.min(ZIP.gantry + 0.1, 2.45), sagSk = ZIP.sag;
  {
    const L = Math.hypot(skull[0] - wfSkull[0], skull[1] - wfSkull[1]);
    let sag = L * sagSk, cy = makeCy(H(...wfSkull), H(...skull), hWfS, hSk, sag);
    for (let it = 0; it < 8 && minClearance(H, wfSkull, skull, cy) < 2.6; it++) {
      hWfS = Math.min(2.75, hWfS + 0.1); hSk = Math.min(2.75, hSk + 0.08);
      sag = L * sagSk; cy = makeCy(H(...wfSkull), H(...skull), hWfS, hSk, sag);
    }
  }
  const gWfS = H(...wfSkull), gSk = H(...skull);
  const Lsk = Math.hypot(skull[0] - wfSkull[0], skull[1] - wfSkull[1]);
  const sagSkM = Lsk * sagSk;
  const cySk = makeCy(gWfS, gSk, hWfS, hSk, sagSkM);
  const skullLine = {
    id: 'waterfall_skull',
    A: wfSkull, B: skull, gA: gWfS, gB: gSk, hA: hWfS, hB: hSk, L: Lsk, sag: sagSkM,
    y: cySk, minClr: minClearance(H, wfSkull, skull, cySk),
    labelA: 'SKULL PEAK', labelB: 'WATERFALL HILL',
    spotA: 'RIDE ZIPLINE · TO SKULL PEAK', spotB: 'RIDE ZIPLINE · TO WATERFALL HILL',
    landA: 'behind', landB: 'behind',
  };

  // ---- castle NE turret ↔ waterfall west lip (short: no west-shoulder tower) ----
  const CT = CASTLE_ZIP;
  const zipA = Math.atan2(wfCastle[1] - CT.z, wfCastle[0] - CT.x);
  const cLaunch = [CT.x + Math.cos(zipA) * CT.gantryR, CT.z + Math.sin(zipA) * CT.gantryR];
  // The deck stands 16 cm above grade. Allow the full 6 cm bob plus a
  // 2.12 m hang on the downward span above its 2.26 m front threshold.
  let hCast = CT.gantryH, hWfC = 2.75, sagCw = 0.011;
  {
    const L = Math.hypot(wfCastle[0] - cLaunch[0], wfCastle[1] - cLaunch[1]);
    let sag = L * sagCw, cy = makeCy(CT.y, H(...wfCastle), hCast, hWfC, sag);
    for (let it = 0; it < 8 && minClearance(H, cLaunch, wfCastle, cy) < 2.6; it++) {
      hWfC = Math.min(2.75, hWfC + 0.1);
      hCast = Math.min(2.75, hCast + 0.05);
      sag = L * sagCw; cy = makeCy(CT.y, H(...wfCastle), hCast, hWfC, sag);
    }
  }
  const gWfC = H(...wfCastle);
  const Lcw = Math.hypot(wfCastle[0] - cLaunch[0], wfCastle[1] - cLaunch[1]);
  const sagCwM = Lcw * sagCw;
  const cyCw = makeCy(CT.y, gWfC, hCast, hWfC, sagCwM);
  const castleLine = {
    id: 'castle_waterfall',
    A: cLaunch, B: wfCastle, gA: CT.y, gB: gWfC, hA: hCast, hB: hWfC, L: Lcw, sag: sagCwM,
    y: cyCw, minClr: minClearance(H, cLaunch, wfCastle, cyCw),
    labelA: 'WATERFALL HILL', labelB: 'HILLTOP FORT',
    spotA: 'RIDE ZIPLINE · TO WATERFALL HILL', spotB: 'RIDE ZIPLINE · TO HILLTOP FORT',
    landA: 'turret', landB: 'behind',
    zipA, turret: CT, wfCastle,
  };

  return { skullLine, castleLine, hill, ha, zipA };
}

/** @deprecated single-line helper kept for probes — returns skull line shaped like old zipLine(). */
export function zipLine(FM) {
  const { skullLine: Z } = zipLines(FM);
  return { ...Z, both: true, from: Z.gA >= Z.gB ? 'A' : 'B' };
}

// ---- Cable suspension, after the clip and before the weapon pose ----
function figOf(pirate) {
  if (!pirate) return null;
  if (pirate.addPost) return pirate;
  const root = pirate.object || pirate;
  // A body swap replaces v4 on the same figure.
  return root.userData?.v4 || root.children?.find(o => o.userData?.v4)?.userData.v4;
}
const sides = ['L','R'];
const gripX = .365, gripY = -.98, gripZ = .08;
const reach = new THREE.Vector3(), elbow = new THREE.Vector3(), axis = new THREE.Vector3();
const inv = new THREE.Quaternion();

// Work in the spine frame. The two body types have different shoulder
// heights and arm lengths. The fist socket is .15 m along the forearm.
function grasp(fig, r, S, side, bob) {
  const m = side === 'L' ? 1 : -1, u = 'upperarm.' + side, f = 'forearm.' + side;
  const { B, R, dir } = r, scale = fig.root?.scale.y || 1;
  reach.set(m * gripX, ZIP.hang + gripY - bob - (fig.root?.position.y || 0), gripZ)
    .divideScalar(scale).sub(B.root.position).applyQuaternion(inv.copy(S.root).invert())
    .sub(B.spine.position).applyQuaternion(inv.copy(S.spine).invert()).sub(B[u].position);
  const a = B[f].position.length(), b = .15 / scale;
  const d = Math.max(.001, Math.min(a + b, reach.length()));
  const along = (a*a - b*b + d*d) / (2*d);
  reach.normalize();
  elbow.set(m, -.25, -.6);
  elbow.addScaledVector(reach, -elbow.dot(reach)).setLength(Math.sqrt(Math.max(0,a*a - along*along)))
    .addScaledVector(reach, along);
  reach.multiplyScalar(d).sub(elbow).normalize();
  S[u].setFromUnitVectors(dir[side], elbow.normalize()).multiply(R[u]);
  reach.applyQuaternion(inv.copy(S[u]).invert());
  S[f].setFromUnitVectors(axis.set(m,0,0).applyQuaternion(R[f]), reach).multiply(R[f]);
}

function zipPost(dt) {
  const zp = this._zip;
  if (!zp || zp.w <= 0) return;
  const r = rig(this); if (!r) return;
  const { B, R, dir } = r, { S, free, phase, progress:k, turn, swing } = zp;
  const pill = this.footSkin === 'pilly', skull = this.footSkin === 'skeleton';
  const fast = sm(5,32,zp.speed), lift = phase === 'lift' ? 1-sm(.35,1,k) : 0;
  const land = phase === 'lower' ? sm(0,.7,k) : 0;
  // A drop detaches the walker immediately. Its last pose releases over a
  // few mixer ticks while the underlying airborne clip takes over.
  if (phase === 'drop') zp.w = Math.max(0,zp.w - dt/.19);
  const release = phase === 'drop' ? 1-zp.w : land;
  const cycle = zp.cycle, sway = Math.sin(cycle) * (.5 + fast*.5);
  const kick = Math.sin(cycle - .8) * (pill ? .19 : .105);
  const shiver = skull ? .05*Math.sin(cycle*3.2)*(.42 + turn + Math.abs(swing)) : 0;
  const bank = (pill ? .068 : .034)*sway + turn*.13 + (free ? (free==='R' ? .055 : -.055) : 0);
  const lean = -.05 - fast*.045 + swing*.14 + lift*.2 + land*.26;
  eul(S,R,'root',-.055 + swing*.17, -.33*turn, bank);
  eul(S,R,'spine',lean, .23*turn, -.76*bank);
  eul(S,R,'head',-.66*lean + lift*(-.44) + land*.12 + shiver, .56*turn + sway*.038, -.51*bank + shiver);
  // One knee leads. The heels trail on acceleration and swing forward
  // under braking. Pilly tucks tighter, the skeleton has a looser lower leg.
  const tuck = (pill ? 1.22 : 1) * (1-lift) * (1-.67*land);
  leg(S,R,'L',(-.88-.18*fast+kick)*tuck + swing - .34*turn, .13 + tuck*(.78 + kick*.42 + shiver), .12 + turn*.22);
  leg(S,R,'R',(-.22-kick)*tuck + swing + .26*turn, .12 + tuck*(.61-.32*kick-shiver + .37*turn), .1 + .04*sway);
  for (const side of sides) {
    if (side === free) continue;
    grasp(this,r,S,side,zp.bob);
    if (release > 0) {
      const u = 'upperarm.'+side, f = 'forearm.'+side;
      arm(zp.open,R,dir,side,.9,-.33,.19,.44);
      S[u].slerp(zp.open[u],release); S[f].slerp(zp.open[f],release);
    }
  }
  const w = sm(0,1,zp.w); for (const n of BONES) {
    if (free && (n === 'upperarm.' + free || n === 'forearm.' + free)) continue; // leave weapon arm for battle pose
    B[n].quaternion.slerp(S[n], w);
  }
}
/** dt=0 updates only the weapon hand. Positive dt samples the rider once.
 * @param {{ free?: 'L'|'R'|null, phase?: 'lift'|'slide'|'lower'|'drop',
 *   progress?: number, speed?: number, turn?: number, bob?: number }} [opts] */
export function zipGrip(pirate, on, dt, opts) {
  const fig = figOf(pirate); if (!fig) return;
  let zp = fig._zip;
  if (!zp) {
    if (!on) return;
    zp = fig._zip = { w:0, free:null, S:Object.fromEntries(BONES.map(n=>[n,new THREE.Quaternion()])),
      open:Object.fromEntries(BONES.filter(n=>n.includes('arm')).map(n=>[n,new THREE.Quaternion()])) };
    if (fig.addPost) fig.addPost('zip', zipPost, 2); else if (!fig.post) fig.post = zipPost;
  }
  if (opts && 'free' in opts) zp.free = opts.free || null;
  if (!on && opts?.phase === 'drop') { zp.phase = 'drop'; return; }
  if (!(dt > 0)) return;
  if (!on) { zp.free = null; zp.w = Math.max(0,zp.w-dt/.18); return; }
  const speed = opts?.speed ?? ZIP.vUp;
  if (zp.w === 0) { zp.speed = speed; zp.cycle = zp.swing = zp.turn = 0; }
  zp.phase = opts?.phase || 'slide';
  zp.progress = opts?.progress || 0;
  zp.bob = opts?.bob || 0;
  zp.w = zp.phase === 'lift' ? sm(.06,.84,zp.progress) : zp.phase === 'lower'
    ? 1-sm(.42,1,zp.progress) : Math.min(1,zp.w+dt/.14);
  zp.cycle += dt * (3.9 + .105*speed);
  zp.turn = opts?.turn ? 1 : zp.turn * Math.exp(-dt*5.6);
  // Integrate the velocity delta as a short impulse with exponential decay.
  // Reversing makes the feet trail the new direction even at unchanged speed.
  const impulse = opts?.turn ? .48 : .023*(speed-zp.speed);
  zp.swing = THREE.MathUtils.clamp(zp.swing*Math.exp(-dt*4.5) + impulse,-.46,.48);
  zp.speed = speed;
}

// Both cable endpoints below are in the island's foot frame, just like
// the streamed foliage spots. A clearing removes movement and cover together.
function clearTreesUnder(world, A, B) { return world.foot?.removeTrees?.(cableTreeBand(A, B)) ?? 0; }
function clearTreesRadius(world, cx, cz, r = 18) {
  return world.foot?.removeTrees?.((x, z) => (x - cx)**2 + (z - cz)**2 < r*r) ?? 0;
}

// The crossbar clears the tricorn. Paired drop handles bring the grips
// within reach without lengthening the V7 arms or moving the collider.
export function makeZipTrolley({steel,brass,iron,rope},low=false) {
  const h = new THREE.Group();
  function cylinder(x,y,z,r,length,material,horizontal=false) {
    const geo = new THREE.CylinderGeometry(r,r,length,low ? 6 : 10);
    if (horizontal) geo.rotateZ(Math.PI/2);
    const part = new THREE.Mesh(geo,material);
    part.position.set(x,y,z); h.add(part);
    return part;
  }
  cylinder(0,0,0,.14,.12,brass,true);
  const housing = new THREE.Mesh(new THREE.BoxGeometry(.28,.18,.22), iron);
  housing.position.y = -.07; h.add(housing);
  cylinder(0,-.17,gripZ,.03,.16,steel);
  cylinder(0,-.24,gripZ,.029,.97,steel,true);
  for (const m of [-1,1]) {
    cylinder(.46*m,(gripY-.24)/2,gripZ,.017,-gripY-.24,steel);
    cylinder(m*gripX,gripY,gripZ,.033,.21,rope,true);
    if (!low) {
      cylinder(.46*m,-.24,gripZ,.043,.054,brass,true);
      cylinder(.46*m,gripY,gripZ,.044,.044,brass,true);
      cylinder(.27*m,gripY,gripZ,.042,.027,brass,true);
    }
  }
  return h;
}

// Use the tangent of the same parabola that renders the cable. Small
// substeps keep drag, terminal braking and the crew gap stable on slow frames.
function travel(z, Z, dt, age, follow = null) {
  const crew = follow != null;
  for (let left = dt; left > 1e-8; left -= 1/60) {
    const h = Math.min(left,1/60);
    const slope = z.dir * (Z.gA + Z.hA - Z.gB - Z.hB + 4*Z.sag*(1-2*z.t)) / Z.L;
    if (slope <= 0) z.v += (ZIP.vUp-z.v) * (1-Math.exp(-h*(crew ? 1.6 : 1.8)));
    else z.v = Math.max(ZIP.vMin,z.v + h*(ZIP.g*slope*(crew ? .90 : .95) - ZIP.drag*z.v*z.v));
    z.v = THREE.MathUtils.clamp(z.v, .85*ZIP.vMin, ZIP.vMax);
    if (!crew && age < 1.1) z.v = Math.max(z.v,ZIP.vMin + (ZIP.vMax-ZIP.vMin)*.55*Math.min(1,age/.85));
    const remain = (z.dir > 0 ? 1-z.t : z.t)*Z.L;
    if (remain < (crew ? 35 : 40)) z.v = Math.min(z.v, crew ? 4 + .7*remain : 4.5 + .75*remain);
    if (crew) {
      const gap = (follow-z.t)*z.dir;
      if (gap < -.002) z.v *= Math.pow(.92,h*60);
      else if (gap > .01) z.v = Math.min(ZIP.vMax,z.v+8*h);
    }
    z.t += z.dir*z.v*h/Z.L;
    if (z.t <= 0 || z.t >= 1) break;
  }
}

function ridePose(pirate,z,line,handle,yaw,dt,bob=0) {
  // Keep the pulley on the cable even while boarding or stepping away.
  line.P(z.t,handle.position);
  handle.rotation.y = yaw;
  const pose = z.pose ||= {};
  pose.phase = z.ph; pose.progress = z.k; pose.bob = bob;
  pose.speed = z.ph === 'slide' ? z.v : 0;
  pose.turn = z.reversed;
  zipGrip(pirate,true,dt,pose);
  z.reversed = false;
}

function turnYaw(z,dt,target) {
  if (!(z.turnTime > 0)) return target;
  z.turnTime = Math.max(0,z.turnTime-dt);
  return target + z.dir*Math.PI*sm(0,.32,z.turnTime);
}

export function createZipline({ scene, world, layout, walker, pirate = null, crew = null, toast = () => {}, low = false }) {
  if (!ZIP_ON) return null;
  const FM = layout.FM, pack = zipLines(FM), toH = layout.footToHarbor;
  const linesSpec = [pack.skullLine, pack.castleLine];

  const g = new THREE.Group(); g.name = 'zipline';
  const wood = toon(0x8a5a32, null, { key: 'zip-wood' }), dark = toon(0x4a3220, null, { key: 'zip-dark' });
  const plank = toon(0x9a6a3e, null, { key: 'zip-plank' }), rope = toon(0x2b2622, null, { key: 'zip-rope' });
  const steel = toon(0xb8bec6, null, { key: 'zip-steel' }), brass = toon(0xc9a227, null, { key: 'zip-brass' });
  const iron = toon(0x3a3a40, null, { key: 'zip-iron' }), glow = toon(0xffc14a, null, { key: 'zip-glow' });

  const makeTrolley = () => makeZipTrolley({steel,brass,iron,rope},low);


  // All paint-on-deck cues stay within the already-authored rectangles. Static
  // merge combines them with the iron/brass station meshes; no collision entries.
  function stationMark(g,x,z,y,dir,mat,scale=1) {
    const w=.175*scale,l=.81*scale;
    for(const side of [-1,1]){
      const mark=new THREE.Mesh(new THREE.BoxGeometry(w,.014,l),mat);
      mark.position.set(x+side*.22*scale,y,z);mark.rotation.y=-dir*side*.81;g.add(mark);
    }
  }

  function station(x, z, gy, h, yaw, { wide = false, summit=false } = {}) {
    const t = new THREE.Group(); t.name=summit?'zip_station_summit':'zip_station_landing';t.position.set(x, gy, z); t.rotation.y = yaw;
    const span = wide ? 3 : 2;
    for (let i = -span; i <= span; i++) {
      const pl = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, wide ? 4.4 : 3.6), plank); pl.position.set(i * 0.78, 0.18, 0); t.add(pl);
    }
    const tw = wide ? 5.2 : 4.4, tl = wide ? 2.25 : 1.85;
    for(const dz of [-1.23,-.52])stationMark(t,0,dz,.247,1,brass);
    for(const side of [-1,1]){
      const strip=new THREE.Mesh(new THREE.BoxGeometry(.1,.018,wide?3.56:2.95),iron);
      strip.position.set(side*(wide?2.1:1.58),.25,0);t.add(strip);
      const foot=new THREE.Mesh(new THREE.BoxGeometry(.38,.31,.32),iron);
      foot.position.set(side*1.55,.36,0);t.add(foot);
    }
    const trim = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.16, 0.22), dark); trim.position.set(0, 0.28, tl); t.add(trim);
    const trimB = trim.clone(); trimB.position.z = -tl; t.add(trimB);
    for (const [px, pz] of [[-1.5, -1.2], [1.5, -1.2], [-1.5, 1.1], [1.5, 1.1], [0, -1.5], [0, 1.3], ...(wide ? [[-2.2, 0], [2.2, 0]] : [])]) {
      const wx = x + Math.sin(yaw) * pz + Math.cos(yaw) * px, wz = z + Math.cos(yaw) * pz - Math.sin(yaw) * px;
      const gHere = world.ground ? world.ground(wx, wz) : gy;
      const len = Math.max(1.2, gy + 0.2 - (gHere - 0.8));
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, len, 6), dark);
      post.position.set(px, 0.2 - len / 2, pz); t.add(post);
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, Math.min(len * 0.7, 2.4), 0.1), wood);
      strut.position.set(px * 0.7, 0.05 - Math.min(len * 0.35, 1.0), pz * 0.5);
      strut.rotation.x = pz > 0 ? 0.45 : -0.45; t.add(strut);
    }
    for (let s = 0; s < 4; s++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(wide ? 2.8 : 2.2, 0.14, 0.55), wood);
      st.position.set(0, 0.08 + s * 0.12, -2.15 - s * 0.48); t.add(st);
    }
    const railX = wide ? 2.4 : 1.95;
    for (const sx of [-railX, railX]) {
      for (const zz of [-1.4, 0.2, 1.4]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.95, 5), dark); post.position.set(sx, 0.7, zz); t.add(post);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, wide ? 3.2 : 2.6), wood); rail.position.set(sx, 1.05, 0); t.add(rail);
    }
    for (const sx of [-1.55, 1.55]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, h + 0.16, 0.22), dark);
      leg.position.set(sx, (h + 0.16) / 2 + 0.15, 0); t.add(leg);
      const knee = new THREE.Mesh(new THREE.BoxGeometry(0.12, Math.min(h * 0.55, 1.5), 0.12), wood);
      knee.position.set(sx * 0.55, 0.9, 0.35); knee.rotation.z = sx > 0 ? 0.55 : -0.55; t.add(knee);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.24, 0.24), dark); beam.position.y = h + 0.16; t.add(beam);
    const xbrace = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 0.1), wood); xbrace.position.set(0, h * 0.55, 0); xbrace.rotation.z = 0.4; t.add(xbrace);
    const xbrace2 = xbrace.clone(); xbrace2.rotation.z = -0.4; t.add(xbrace2);
    const pul = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12).rotateZ(Math.PI / 2), brass);
    pul.position.set(0, h + 0.2, 0.15); t.add(pul);
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, 0.22), iron); clamp.position.set(0, h + 0.18, 0); t.add(clamp);
    const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.55, 8), iron); bol.position.set(-1.3, 0.55, -1.5); t.add(bol);
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 6, 12), rope); coil.rotation.x = Math.PI / 2; coil.position.set(-1.3, 0.35, -1.5); t.add(coil);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.05, 5), dark); pole.position.set(1.6, 0.82, -1.4); t.add(pole);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), glow); lamp.position.set(1.6, 1.32, -1.4); t.add(lamp);
    const pen = new THREE.Mesh(new THREE.PlaneGeometry(.55,.365),pfpFlagMaterial());
    pen.position.set(1.875, 1.34, -1.4); t.add(pen);
    g.add(t); return t;
  }

  /** Cantilevered timber balcony off the NE turret — flush y=42, gantry outside the red cone roof. */
  function turretStation(CT, zipA, hGantry) {
    const t = new THREE.Group();
    t.name='zip_station_castle';t.position.set(CT.x, CT.y, CT.z); t.rotation.y = zipA; // local +Z = outward along cable
    // planks from r≈1.6 (inside rim) out to r≈4.9
    for (let i = 0; i < 5; i++) {
      const z0 = 1.7 + i * 0.72;
      const pl = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.12, 0.7), plank);
      pl.position.set(0, 0.06, z0); t.add(pl);
    }
    for(const dz of [2.25,3.1])stationMark(t,0,dz,.129,1,brass);
    // side guardrails + box colliders via decks below
    for (const sx of [-1.45, 1.45]) {
      for (let i = 0; i < 4; i++) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.95, 5), dark);
        post.position.set(sx, 0.55, 2.0 + i * 0.7); t.add(post);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.8), wood);
      rail.position.set(sx, 0.95, 3.2); t.add(rail);
    }
    // knee braces into the stone cylinder
    for (const sx of [-1.1, 1.1]) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, 0.16), dark);
      brace.position.set(sx, -1.1, 2.6); brace.rotation.x = 0.55; t.add(brace);
      const kick = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 1.6), wood);
      kick.position.set(sx * 0.3, -1.6, 2.0); t.add(kick);
    }
    // A-frame gantry at gantryR (local z = gantryR)
    const gz = CT.gantryR;
    for (const sx of [-1.45, 1.45]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, hGantry + 0.16, 0.22), dark);
      leg.position.set(sx, (hGantry + 0.16) / 2 + 0.1, gz); t.add(leg);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.24, 0.24), dark); beam.position.set(0, hGantry + 0.14, gz); t.add(beam);
    const pul = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12).rotateZ(Math.PI / 2), brass);
    pul.position.set(0, hGantry + 0.02, gz + 0.12); t.add(pul);
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, 0.22), iron); clamp.position.set(0, hGantry + 0.16, gz); t.add(clamp);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), glow); lamp.position.set(1.5, 1.4, gz - 0.8); t.add(lamp);
    g.add(t); return t;
  }

  // Renderer-native LOD: preserve the authored gantry/collision at close
  // range and submit the inexpensive silhouette only across the lagoon.
  function summitStation(opts){
    const lod=new THREE.LOD();lod.name='zip_station_summit_lod';
    lod.position.set(opts.x,opts.y,opts.z);
    const local={...opts,x:0,y:0,z:0};
    const near=buildLaunch(local),far=buildLaunch({...local,low:true,far:true});
    if(OPT_ON){mergeStaticGroup(near);mergeStaticGroup(far);}
    lod.addLevel(near,0);lod.addLevel(far,low?48:75,.12);far.visible=false;
    return lod;
  }
  const built = [];
  const spots = [];
  const v3 = new THREE.Vector3();

  for (const Z of linesSpec) {
    const [ax, az] = toH(...Z.A), [bx, bz] = toH(...Z.B);
    const yawAB = Math.atan2(bx - ax, bz - az);
    const P = (t, out = new THREE.Vector3()) => out.set(ax + (bx - ax) * t, Z.y(t), az + (bz - az) * t);
    clearTreesUnder(world, Z.A, Z.B);

    if (Z.id === 'castle_waterfall') {
      const CT = Z.turret;
      const [tx, tz] = toH(CT.x, CT.z);
      // zipA is atan2(dz,dx) in foot xz; harbor yaw for +Z-forward stations uses atan2(dx,dz) via yawAB already
      turretStation({ x: tx, z: tz, y: CT.y, gantryR: CT.gantryR }, yawAB, Z.hA);
      g.add(summitStation({ x:bx, z:bz, y:Z.gB, h:Z.hB, yaw:yawAB + Math.PI, low, flagMaterial:pfpFlagMaterial() }));
      if (layout.decks) {
        const ox = Math.cos(Z.zipA), oz = Math.sin(Z.zipA);
        const [cx, cz] = toH(CT.x + ox * 3.2, CT.z + oz * 3.2);
        layout.decks.push(
          { id: 'zip_castle_balc', x: cx, z: cz, yaw: yawAB, hw: 1.55, hl: 1.85, y: CT.y + 0.06 },
          { id: 'zip_castle_wf', x: bx, z: bz, yaw: yawAB + Math.PI, hw: 2.6, hl: 2.26, y: Z.gB + 0.16 },
        );
      }
    } else {
      g.add(summitStation({ x:ax, z:az, y:Z.gA, h:Z.hA, yaw:yawAB, low, skull:true, flagMaterial:pfpFlagMaterial() }));
      station(bx, bz, Z.gB, Z.hB, yawAB + Math.PI);
      if (layout.decks) {
        // Center planks run to ±1.8m, with the timber thresholds ending
        // at ±1.96m. No support extends over the loose outer stairs.
        const skullDeck={ id: 'zip_' + Z.id + '_B', x: bx, z: bz, yaw: yawAB + Math.PI, hw: 2.1, hl: 1.96, y: Z.gB + 0.24 };
        layout.decks.push(
          { id: 'zip_' + Z.id + '_A', x: ax, z: az, yaw: yawAB, hw: 2.6, hl: 2.8, y: Z.gA + 0.16 },
          skullDeck,
        );
        world.registerSkullZipLanding?.(skullDeck);
      }
    }

    const pts = []; for (let i = 0; i <= 72; i++) pts.push(P(i / 72).clone());
    const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), low ? 72 : 180, 0.055, low ? 4 : 6, false), rope);
    cable.name = 'zip-cable-' + Z.id; g.add(cable);

    const handle = makeTrolley(); handle.rotation.y = yawAB; handle.position.copy(P(0)); handle.userData.live = true; handle.matrixAutoUpdate = true; g.add(handle);
    const crewHandles = [];

    function landAt(dir, crewScatter = false) {
      if (Z.landA === 'turret' && dir < 0) {
        // land inside round stone turret (harbor frame) with room to walk to N/E wall-walks
        const CT = Z.turret, ang = Z.zipA + Math.PI + (Math.random() - 0.5) * 0.4;
        const rr = 0.6 + Math.random() * 0.7;
        const [fx, fz] = toH(CT.x + Math.cos(ang) * rr, CT.z + Math.sin(ang) * rr);
        return { x: fx, z: fz, y: CT.y, yaw: yawAB + Math.PI };
      }
      const [lx, lz] = dir > 0 ? [bx, bz] : [ax, az], yaw = dir > 0 ? yawAB : yawAB + Math.PI;
      // The Skull brow's back stairs are taller than their outer terrain.
      // Put the rider down on the side aisle of the actual supported planks,
      // beside the stairs instead of lowering through them.
      const skullBrow = Z.id === 'waterfall_skull' && dir > 0 && !crewScatter;
      const back = skullBrow ? 1.60 : Z.id === 'castle_waterfall' && dir > 0 ? 4.2 : 3.6;
      const side = skullBrow ? -1.26 : 0;
      const fx = lx + Math.sin(yaw) * back + Math.cos(yaw) * side;
      const fz = lz + Math.cos(yaw) * back - Math.sin(yaw) * side;
      return { x: fx, z: fz, y: world.stand ? world.stand(fx, fz) : world.ground(fx, fz), yaw };
    }

    const line = { id: Z.id, Z, ax, az, bx, bz, yawAB, P, handle, crewHandles, landAt, labelA: Z.labelA, labelB: Z.labelB };
    built.push(line);

    // boarding spots — smaller radius on summit so the two WF prompts never overlap
    const rSpot = Z.id === 'waterfall_skull' || Z.id === 'castle_waterfall' ? 3.7 : 4.2;
    if (Z.id === 'castle_waterfall') {
      // castle: trigger on balcony (launch), not deep in turret — harbor frame
      const CT = Z.turret, ox = Math.cos(Z.zipA), oz = Math.sin(Z.zipA);
      const [sx, sz] = toH(CT.x + ox * 4.1, CT.z + oz * 4.1);
      spots.push({ id: 'zip_castle', kind: 'zipline', lineId: Z.id, end: 'A', x: sx, z: sz, r: 3.2, label: Z.spotA });
      spots.push({ id: 'zip_castle_wf', kind: 'zipline', lineId: Z.id, end: 'B', x: bx, z: bz, r: rSpot, label: Z.spotB });
    } else {
      spots.push({ id: 'zip_skull_wf', kind: 'zipline', lineId: Z.id, end: 'A', x: ax, z: az, r: rSpot, label: Z.spotA });
      spots.push({ id: 'zip_skull', kind: 'zipline', lineId: Z.id, end: 'B', x: bx, z: bz, r: 4.0, label: Z.spotB });
    }
  }

  // The trestle and its walk surface are part of the island, even when the ride is off.
  clearTreesRadius(world, ...pack.skullLine.A, 7.5);
  clearTreesRadius(world, ...pack.castleLine.B, 7.5);
  scene.add(g);
  if (OPT_ON) {
    for (const ch of g.children) {
      if (ch.isGroup && !ch.userData?.live) { mergeStaticGroup(ch); freezeStatic(ch); }
    }
    freezeStatic(g);
    for (const L of built) { L.handle.matrixAutoUpdate = true; L.handle.userData.live = true; }
  }

  let R = null, coolUntil = 0, revUntil = 0;
  let revEdge = { s: true, q: true, joy: true }; // require release before next reverse

  function findLine(id) { return built.find((L) => L.id === id) || built[0]; }

  function spawnCrew(line, dir, t0) {
    const list = crew?.list || [];
    for (const h of line.crewHandles) { h.removeFromParent(); }
    line.crewHandles.length = 0;
    list.forEach((c, i) => {
      if (!c.p?.object?.visible) return;
      const h = makeTrolley(); h.rotation.y = line.yawAB; h.visible = false; h.matrixAutoUpdate = true; g.add(h); line.crewHandles.push(h);
      c.zip = { lineId: line.id, dir, t: t0, v: 0, ph: 'wait', k: 0, delay: ZIP.crewGap + i * (ZIP.crewGap + 0.05), handle: h, x0: c.x, y0: c.y, z0: c.z };
    });
  }

  function dropCrew(line, vx, vz) {
    for (const c of crew?.list || []) {
      if (!c.zip || c.zip.lineId !== line.id) continue;
      const h = c.zip.handle; if (h) { h.visible = false; h.removeFromParent(); }
      zipGrip(c.p, false, 0, {phase:'drop'});
      const B = c.body, floor = world.stand ? world.stand(c.x, c.z) : world.ground(c.x, c.z);
      c.y = Math.max(c.y, floor + 0.05); B.y = c.y; B.air = true; B.airT = 0; B.vy = ZIP.dropVy * 0.6; B.swim = false;
      c.zipVx = vx * 0.85; c.zipVz = vz * 0.85; c.zip = null;
    }
    line.crewHandles.length = 0;
  }

  function finishCrew(line, dir) {
    const Lnd = line.landAt(dir,true);
    (crew?.list || []).forEach((c, i) => {
      if (!c.zip || c.zip.lineId !== line.id) return;
      const h = c.zip.handle; if (h) { h.visible = false; h.removeFromParent(); }
      zipGrip(c.p, false, 1);
      const ang = Lnd.yaw + (i - 1) * 0.35, d = 1.4 + i * 0.7;
      c.x = Lnd.x + Math.sin(ang) * d; c.z = Lnd.z + Math.cos(ang) * d;
      c.y = world.stand ? world.stand(c.x, c.z) : world.ground(c.x, c.z); c.yaw = Lnd.yaw;
      if (c.body) { c.body.y = c.y; c.body.air = false; c.body.vy = 0; }
      c.zip = null;
    });
    line.crewHandles.length = 0;
  }

  function start(q) {
    if (R || !walker.w.active) return false;
    if (walker.w.noZipline) { toast?.('Too heavy for the zipline! Haul the crate on foot.', 1800); return false; } // [v349 money-makers] smuggler crate
    if (performance.now() / 1000 < coolUntil) return false;
    const line = findLine(q.lineId);
    const dir = q.end === 'A' ? 1 : -1, t0 = dir > 0 ? 0 : 1, W = walker.w;
    R = { line, dir, t: t0, v: ZIP.vMin * 1.15, ph: 'lift', k: 0, x0: W.x, y0: W.y, z0: W.z, bob: 0, t0: performance.now() / 1000 };
    revEdge = { s: !(W.keys.KeyS || W.keys.ArrowDown), q: true, joy: true };
    ride.isZipline = true;
    W.ride = ride; W.jumpQ = false; spawnCrew(line, dir, t0); toast('HOLD ON!', 1000); return true;
  }

  function drop() {
    if (!R) return false;
    const line = R.line, W = walker.w, yaw = R.dir > 0 ? line.yawAB : line.yawAB + Math.PI, v = Math.max(4, R.v * 0.9);
    const vx = Math.sin(yaw) * v, vz = Math.cos(yaw) * v;
    dropCrew(line, vx, vz);
    zipGrip(pirate, false, 0, {phase:'drop'});
    const B = W.body, floor = world.stand ? world.stand(W.x, W.z) : world.ground(W.x, W.z);
    W.y = Math.max(W.y, floor + 0.08); B.y = W.y; B.air = true; B.airT = 0; B.vy = ZIP.dropVy; B.swim = false; B.hop = false; B.climb = 0;
    W.zipVx = vx; W.zipVz = vz; W.ride = null; W.speed = v; W.jumpQ = false;
    line.handle.position.copy(line.P(R.dir > 0 ? 0 : 1)); coolUntil = performance.now() / 1000 + ZIP.cool;
    R = null; toast('LET GO!', 900); return 'drop';
  }

  function reverse() {
    if (!R) return false;
    if (R.ph !== 'slide' && !(R.ph === 'lift' && R.k > 0.55)) return false;
    const now = performance.now() / 1000;
    if (now < revUntil) return false;
    R.dir = -R.dir; R.v = ZIP.vMin * 1.1; R.ph = 'slide'; R.k = 1;
    revUntil = now + ZIP.revCool;
    R.reversed = true; R.turnTime = .32;
    // re-index crew train behind player in new direction
    for (const c of crew?.list || []) {
      const z = c.zip; if (!z || z.lineId !== R.line.id) continue;
      if (z.ph === 'wait') { z.dir = R.dir; continue; }
      if (z.ph === 'lower') continue;
      z.dir = R.dir;
      z.reversed = true; z.turnTime = .32;
      if (z.ph === 'lift') { z.ph = 'slide'; z.k = 1; z.v = ZIP.vMin; }
    }
    toast('TURNING BACK!', 900);
    return true;
  }

  function rideCrew(dt) {
    const line = R.line, Z = line.Z, yawAB = line.yawAB, P = line.P;
    for (const c of crew?.list || []) {
      const z = c.zip; if (!z || z.lineId !== line.id) continue;
      if (z.ph === 'wait') {
        z.delay -= dt; if (z.delay > 0) continue;
        z.ph = 'lift'; z.k = 0; if (z.handle) z.handle.visible = true;
      }
      const yaw = turnYaw(z,dt,z.dir > 0 ? yawAB : yawAB + Math.PI);
      if (z.ph === 'lift') {
        z.k = Math.min(1, z.k + dt / ZIP.lift); const p = P(z.t, v3), e = z.k * z.k * (3 - 2 * z.k);
        c.x = z.x0 + (p.x - z.x0) * e; c.z = z.z0 + (p.z - z.z0) * e;
        c.y = z.y0 + (p.y - ZIP.hang - z.y0) * e; if (z.k >= 1) { z.ph = 'slide'; z.v = ZIP.vMin; }
      } else if (z.ph === 'slide') {
        const lead = R ? R.t : (z.dir > 0 ? 1 : 0);
        const want = lead - z.dir * (ZIP.crewDist / Z.L) * ((line.crewHandles.indexOf(z.handle) + 1) || 1);
        travel(z,Z,dt,0,want);
        if ((z.dir > 0 && z.t >= 1) || (z.dir < 0 && z.t <= 0)) { z.t = z.dir > 0 ? 1 : 0; z.ph = 'lower'; z.k = 0; z.to = line.landAt(z.dir); }
        const p = P(z.t, v3); c.x = p.x; c.z = p.z; c.y = p.y - ZIP.hang;
      } else {
        z.k = Math.min(1, z.k + dt / ZIP.lower); const p = P(z.t, v3), e = z.k * z.k * (3 - 2 * z.k), T = z.to;
        c.x = p.x + (T.x - p.x) * e; c.z = p.z + (T.z - p.z) * e; c.y = (p.y - ZIP.hang) + (T.y - (p.y - ZIP.hang)) * e;
        if (z.k >= 1) {
          c.x = T.x; c.z = T.z; c.y = T.y; if (c.body) { c.body.y = c.y; c.body.air = false; c.body.vy = 0; }
          zipGrip(c.p, false, 1); if (z.handle) { z.handle.visible = false; z.handle.removeFromParent(); }
          c.zip = null; continue;
        }
      }
      c.yaw = yaw; c.speed = 0; if (c.body) { c.body.y = c.y; c.body.air = false; c.body.vy = 0; c.body.swim = false; }
      ridePose(c.p,z,line,z.handle,yaw,dt);
    }
  }

  function ride(dt) {
    const line = R.line, Z = line.Z, P = line.P, yawAB = line.yawAB, W = walker.w;
    dt = Math.min(dt, 0.1);
    let bob = 0;
    const age = performance.now() / 1000 - R.t0;
    if (age >= ZIP.grace && R.ph !== 'lower') {
      if (W.jumpQ || W.zipDrop) { W.jumpQ = false; W.zipDrop = false; return drop(); }
      // edge-triggered reverse: V (dock keydown -> W.zipRev) / S / ArrowDown / pull stick back; Q stays the weapon switch ([pad-parity])
      const wantS = !!(W.keys.KeyS || W.keys.ArrowDown);
      const wantQ = !!W.zipRev;
      const joyBack = W.joy?.on && W.joy.y > 0.65;
      if (wantS) { if (revEdge.s) { revEdge.s = false; reverse(); } } else revEdge.s = true;
      if (wantQ) { if (revEdge.q) { revEdge.q = false; W.zipRev = false; reverse(); } } else revEdge.q = true;
      if (joyBack) { if (revEdge.joy) { revEdge.joy = false; reverse(); } } else revEdge.joy = true;
    } else { W.jumpQ = false; W.zipDrop = false; W.zipRev = false; }

    const yaw = turnYaw(R,dt,R.dir > 0 ? yawAB : yawAB + Math.PI);
    if (R.ph === 'lift') {
      R.k = Math.min(1, R.k + dt / ZIP.lift); const p = P(R.t, v3), e = R.k * R.k * (3 - 2 * R.k);
      W.x = R.x0 + (p.x - R.x0) * e; W.z = R.z0 + (p.z - R.z0) * e;
      W.y = R.y0 + (p.y - ZIP.hang - R.y0) * e; if (R.k >= 1) R.ph = 'slide';
    } else if (R.ph === 'slide') {
      travel(R,Z,dt,age);
      R.bob += dt * (4 + R.v * 0.12);
      if ((R.dir > 0 && R.t >= 1) || (R.dir < 0 && R.t <= 0)) { R.t = R.dir > 0 ? 1 : 0; R.ph = 'lower'; R.k = 0; R.to = line.landAt(R.dir); try { dispatchEvent(new CustomEvent('pfp-zip-land', { detail: { dir: R.dir } })); } catch {} } // [ch3] story hook (a ride finished)
      const p = P(R.t, v3); W.x = p.x; W.z = p.z;
      bob = Math.sin(R.bob)*ZIP.bob*sm(4.5,16,R.v);
      W.y = p.y - ZIP.hang + bob;
    } else {
      R.k = Math.min(1, R.k + dt / ZIP.lower); const p = P(R.t, v3), e = R.k * R.k * (3 - 2 * R.k), T = R.to;
      W.x = p.x + (T.x - p.x) * e; W.z = p.z + (T.z - p.z) * e;
      W.y = (p.y - ZIP.hang) + (T.y - (p.y - ZIP.hang)) * e;
      if (R.k >= 1) {
        W.x = T.x; W.z = T.z; W.y = T.y; W.ride = null; zipGrip(pirate, false, 1);
        finishCrew(line, R.dir); const done = R; R = null;
        line.handle.position.copy(P(done.dir > 0 ? 0 : 1));
        toast(done.dir > 0 ? line.labelA : line.labelB, 1400); return 'done';
      }
    }
    // [zipline-shoot] free-look + aim: keep cable yaw only when not aiming / not looking around
    W.speed = 0;
    const aiming = W.faceYaw != null || W.zipAim;
    if (aiming && W.faceYaw != null) W.yaw = W.faceYaw;
    else if (!aiming) W.yaw = yaw;
    {
      const lookRecent = W.drags.size || (performance.now() - (W.look || 0) < 1200);
      if (!aiming && !lookRecent) {
        let c = yaw - W.camYaw; c = Math.atan2(Math.sin(c), Math.cos(c)); W.camYaw += c * Math.min(1, dt * 1.35);
      }
    }
    ridePose(pirate,R,line,line.handle,W.yaw,dt,bob);
    rideCrew(dt);
    return 'ride';
  }

  return {
    spots, start, drop, reverse,
    lines: built, pack,
    line: pack.skullLine, // back-compat for probes
    ends: { A: built[0] && [built[0].ax, built[0].az], B: built[0] && [built[0].bx, built[0].bz] },
    group: g, ZIP,
    get riding() { return !!R; },
    // Convert the same two grips used by the full-body rig into world space.
    viewGrip(i,point) {
      const trolley=R?.line?.handle;
      if(!trolley)return false;
      trolley.localToWorld(point.set(i?-gripX:gripX,gripY,gripZ));
      return true;
    },
    get state() { return R ? { ph: R.ph, t: R.t, v: R.v, age: performance.now() / 1000 - R.t0, lineId: R.line.id, dir: R.dir } : null; },
  };
}
