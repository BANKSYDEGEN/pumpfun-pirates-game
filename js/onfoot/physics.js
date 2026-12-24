// [Raul] PUMPFUN PIRATES on-foot physics (BANKSY: "change it so they can fall off of cliffs also rn walk to bottom of lake / water
// you don't float / swim"). One vertical model for YOUR pirate, the crew followers and remote pirates:
//  - ground: feet sit exactly on the ground on slopes (no lag: the old 18/s height smoothing floated you up to ~14 cm off the
//    beach); only a sudden step (deck edge, stair) is eased, through a decaying offset
//  - falls: the floor dropping more than FOOT_SWIM.step below your feet = airborne, real gravity (JUMP.g), landing squash
//  - water: deeper than FOOT_SWIM.depth (chest) = swim: feet FOOT_SWIM.float under the still surface, slow strokes, bob, ripples;
//    shallower = wade (slower the deeper). A big drop into deep water dives under and bobs back up with a splash
// Horizontal rules (where you may go: off ledges, into water, climbing out) live in world.blocked (js/island/foot.js + js/dock/world.js).
import * as THREE from 'three';
import { FOOT_SWIM } from '../island/coast.js';

export const PHYS = { g: 32, stepRate: 1.4, stepEase: 14, bob: 0.05, swim: [5.55, 8.475], rideMax: 0.6, wade: 0.45, fallPose: 0.22, climbT: 0.6, climbV: 1.2, hop: 0.55, ...FOOT_SWIM }; // [Raul swim-anim] climbT = the pull-up out of the water (s), hop = the surface kick height (m)
export const FOOT_JUMP = { h: 1.43, g: PHYS.g, swimY: -0.7, ledgeGrace: .085, buffer: .10 };
const launchSpeed = Math.sqrt(2 * PHYS.g * FOOT_JUMP.h);
// [Emerly] BANKSY: jump while swimming = a dolphin-kick surge (k x swim speed, eased in / out over t s; holding jump keeps it going). live = the
// leader's current factor (walker.js) so the crew can keep up (followers.js). Only in deep water: the hop height is unchanged. &swimjump=0 = old.
// [v348] t1833u: PHYS.swim was [8.5, 13.0] → [7.4, 11.3] (~13% slower). [slower-swim] t2445u: another ~25% → [5.55, 8.475].
// Jump-swim (SWIM_SURGE.speed) stays at the exact old tops (8.5×1.35, 13.0×1.35); k = surge/PHYS.swim so absolute jump-swim speed is unchanged.
// No separate underwater/dive horizontal speed — dive is vertical dip only (same PHYS.swim while stroking).
export const SWIM_SURGE = { on: !(typeof location !== 'undefined' && /[?&]swimjump=0(&|$)/.test(location.search)), speed: [8.5 * 1.35, 13.0 * 1.35], t: 1.1, live: 1,
  get k() { return this.speed[0] / PHYS.swim[0]; }, kOf(run) { return this.speed[run ? 1 : 0] / PHYS.swim[run ? 1 : 0]; } };
const _f = { gy: 0, surf: null, depth: 0, swim: false, floor: 0 };
export function floorAt(world, x, z, out = _f) { const gy = world.ground(x, z), s = world.water ? world.water(x, z) : null, d = s === null ? 0 : s - gy;
  out.gy = gy; out.surf = s; out.depth = d > 0 ? d : 0; out.swim = d > PHYS.depth; out.floor = out.swim ? s - PHYS.float : gy; return out; }
export const newBody = () => ({ y: 0, vy: 0, air: false, airT: 0, ledge: false, jumpBuffer: 0, landAge: 0, peerY: 0, peerT: 0,
  off: 0, last: null, swim: false, wade: 0, surf: null, dip: 0, dipV: 0, landT: -9, ev: null, impact: 0, climb: 0, climbD: 0, hop: false, hopFX: false, wetFX: false, rt: 0 });
export function placeBody(b, world, x, z, ly = null) { world.layer?.(ly); const f = floorAt(world, x, z); world.layer?.(null); // [path-fix2] ly = place at that height's layer (a follower joining you on a high bridge)
  Object.assign(b, { y: f.floor, vy: 0, air: false, airT: 0, ledge: false, jumpBuffer: 0, landAge: 0, peerY: 0, peerT: 0, ev: null, impact: 0, landT: -9,
    off: 0, tread: false, last: f.floor, swim: f.swim, wade: f.swim ? 0 : f.depth, surf: f.surf, dip: 0, dipV: 0, climb: 0, climbD: 0, hop: false, hopFX: false, wetFX: f.swim || f.depth >= 0.23, rt: 0, fxX:x, fxZ:z, fxYaw:0 }); }
// [Raul swim-anim] in deep water a jump is the surface kick: a small PHYS.hop hop (dolphin kick pose), back in with a splash
export function jumpBody(b, h) {
  // Only a genuine walk-off grants one late input. A jump, kick or zipline drop cannot re-arm it.
  if (b.climb || (b.air && !(b.ledge && b.airT <= FOOT_JUMP.ledgeGrace))) return false;
  if (b.swim) { h = PHYS.hop; b.hop = true; b.hopFX = true; b.dip = b.dipV = 0; }
  else if (!Number.isFinite(h) || h <= 0) return false;
  b.ledge = false; b.jumpBuffer = 0; b.landT = -9;
  b.air = true; b.airT = 0; b.vy = Math.sqrt(2 * PHYS.g * h); b.off = 0; b.last = null; return true; }
export const climbing = (b) => b.climb > 0;   // mid pull-up (callers slow the walk to a shuffle meanwhile)
// one frame after the horizontal move; speed = horizontal m/s (how fast a slope may rise in one frame). Sets b.ev: 'land' | 'splash' | 'fall' | null
const EVR = { splash: 3, land: 2, fall: 1 };
export function stepBody(b, world, x, z, dt, speed = 0) { // fixed <= 1/30 s sub-steps: a slow phone frame never turns a fall into slow motion
  let ev = null; dt = Math.min(dt, 0.25); const fdt = dt;
  while (dt > 1e-9) {
    const h = Math.min(dt, 1 / 30); dt -= h; world.layer?.(b.y);
    const e = step1(b, world, x, z, h, speed, fdt);
    if (e === 'land') b.landAge += dt; // time since contact at the END of this rendered frame
    if (e && (!ev || EVR[e] > EVR[ev])) ev = e;
  }
  world.layer?.(null); b.ev = ev; return ev; } // [path-fix2] layer = this body's feet: a high bridge is the floor only for whoever is up on it
function step1(b, world, x, z, dt, speed, fdt) { // fdt = the whole frame (the horizontal move it made: slope vs step)
  const roof = b.hop ? world.swimCeiling?.(x,z,b.y) : null;
  const f = floorAt(world, x, z); b.ev = null; b.surf = f.surf; b.tread = false;
  // [v348] t1833u: was !(b.swim && f.swim) — a receding sea swell that briefly drops chest-deep water into wading (b.swim, !f.swim) falsely cliff-fell.
  // Skip the ledge fall whenever we WERE swimming; cliffs into water still fall (b.swim is false on the rock). Hop landings use the air branch onto the live f.floor.
  if (!b.air && !b.swim && f.floor < b.y - PHYS.step - speed * fdt * 1.25 && !world.stairContinuity?.(x,z,f.floor)) {
    b.ledge = !b.climb; b.air = true; b.airT = 0; b.vy = 0; b.off = 0; b.last = null; b.ev = 'fall';
  }
  if (b.air) {
    // Exact constant-gravity displacement, including the first step over a ledge.
    // The same launch now travels the same arc as the peer's jumpArc at any render rate.
    b.airT += dt;
    if (b.airT > FOOT_JUMP.ledgeGrace) b.ledge = false;
    b.y += (b.vy - .5 * PHYS.g * dt) * dt;
    b.vy -= PHYS.g * dt;
    if (roof != null && b.hop && b.y+.94>roof && b.vy>0) { b.y=roof-.94; b.vy=0; }
    // Jumping down a steep passage must not let a head pass through the vault.
    const ceiling=b.hop?null:world.jumpCeiling?.(x,z,b.y);
    if(ceiling!=null&&b.y+1.76>ceiling){b.y=ceiling-1.76;b.vy=Math.min(0,b.vy);}
    if (b.y <= f.floor) {
      // Resolve speed at contact, before the remainder of this substep. A raised floor
      // catching an ascending foot never produces a negative impact or upward splash.
      b.impact = b.vy < 0 ? Math.sqrt(Math.max(0, b.vy * b.vy + 2 * PHYS.g * (b.y - f.floor))) : 0;
      b.landAge = Math.min(dt, Math.max(0, (-b.vy - b.impact) / PHYS.g));
      b.air = b.ledge = b.hop = false; b.vy = 0; b.off = 0; b.last = f.floor;
      if (f.swim) { b.dipV = -Math.min(5, b.impact * 0.45); b.ev = 'splash'; }
      else { b.landT = performance.now() / 1000; b.ev = f.depth > 0.25 ? 'splash' : 'land'; }
      b.y = f.floor;
    }
  }
  else { if (b.last === null) b.last = f.floor; const d = f.floor - b.last;
    // [Raul swim-anim] out of the water onto a ledge (was swimming, now standing, a real rise): a PHYS.climbT pull-up curve instead of
    // the 0.2 s step ease. Same end height, same place: only the vertical path in between changes
    if (b.swim && !f.swim && d > 0.3) { b.climb = 1e-4; b.climbD = d - b.off; b.off = 0; }
    if (b.climb && f.swim) b.climb = 0;   // backed into deep water mid pull-up: the step ease below takes it down from where it is
    if (b.climb) { b.climb += dt; const k = Math.min(1, b.climb / PHYS.climbT), e = k < 0.15 ? 0 : (k - 0.15) / 0.75, u = Math.min(1, e) ** 2 * (3 - 2 * Math.min(1, e));
      b.off = -b.climbD * (1 - u); if (k >= 1) { b.climb = 0; b.off = 0; } }
    // [v348] t1833u: swimming on the live sea swell (js/dock/world.js water()) the surface moves up to ~3 m/s: ride it exactly (no step ease
    // lagging under a crest / hanging over a trough). Real jumps in the water surface (> PHYS.rideMax, e.g. cove <-> sea) still ease.
    else if (!f.swim && world.stairContact?.(x,z,f.floor)) {
      // Stone stair treads are solid at their own elevation. The generic step
      // animation would leave both player and crew below the next visible nose.
      b.tread = true; b.off = 0;
    }
    else { const ride = b.swim && f.swim && Math.abs(d) < PHYS.rideMax;
      if (!ride && Math.abs(d) > Math.max(0.05, speed * fdt * PHYS.stepRate)) b.off -= d;   // a step, not a slope: ease it
      b.off *= Math.exp(-dt * PHYS.stepEase); if (Math.abs(b.off) < 1e-3) b.off = 0; }
    b.last = f.floor; b.y = f.floor + b.off; }
  b.swim = !b.air && f.swim; b.wade = !b.air && !f.swim ? f.depth : 0;
  // dive dip: a spring that pulls you back up to the surface after a big drop into deep water
  if (b.dip || b.dipV) { b.dipV += (-b.dip * 40 - b.dipV * 7) * dt; b.dip += b.dipV * dt; if (Math.abs(b.dip) < 1e-3 && Math.abs(b.dipV) < 1e-2) b.dip = b.dipV = 0; }
  return b.ev; }
// horizontal speed factor for water: 1 on land, slower wading, swim speed is absolute (PHYS.swim)
export const wadeFactor = (b) => (b.wade > 0.15 ? 1 - PHYS.wade * Math.min(1, b.wade / PHYS.depth) : 1);
// visual: swim lean (pivot at the chest), treading bob, falling lean; the clip state for loadPirate().update
const _o = new THREE.Vector3();
export function poseBody(obj, b, x, z, yaw, speed, t, jh = 0) {
  let tilt = 0, y = b.y + jh, st = null, back = 0; // back = visual only: the pull-up starts with the chest at the ledge face, not inside it
  if (b.swim) {
    const data = obj.userData, drive = data.swimDrive ?? Math.min(1, speed / 3.4);
    const depth = Math.min(1, Math.max(0, ((data.diveDepth || 0) - PHYS.float) / .80));
    const under = depth * depth * (3 - 2 * depth), vy = data.diveVy || 0;
    const surface = .25 + 1.04 * drive;
    // Rotate around the chest. The head leads on descent, the hands on ascent.
    // A neutral hover stays inclined enough to keep the boots clear of the bed.
    const glide = 1.22 + .27 * drive - (vy > 0 ? .19 : .235) * vy;
    tilt = surface + under * (glide - surface);
    y += b.dip + (Math.sin(t * 2.4 + x * .3) * PHYS.bob + .14 * drive) * (1 - under);
    st = speed > .225 ? 'swim' : 'tread';
  }
  else if (b.hop) { const T = 2 * Math.sqrt(2 * PHYS.hop / PHYS.g), k = Math.min(1, b.airT / T); tilt = 0.35 + 0.95 * Math.min(1, speed / 1.5) * 0.6 + 0.5 * k; st = 'hop'; obj.userData.swimK = k; }   // [Raul swim-anim] surface kick
  else if (b.climb) { const k = Math.min(1, b.climb / PHYS.climbT); tilt = 0.35 * Math.sin(Math.PI * Math.min(1, k * 1.15)); st = 'climb'; obj.userData.swimK = k; back = 0.4 * (b.climbD > 0 ? -b.off / b.climbD : 0); }   // [Raul swim-anim] pull-up
  else if (b.air && b.vy < -4 && b.airT > PHYS.fallPose) {
    const k = Math.min(1, (b.airT - PHYS.fallPose) / .16, (-4 - b.vy) / 6);
    tilt = -.10 * k * k * (3 - 2 * k); st = 'fall';
  }
  // Feed the same procedural pose to local and remote rigs. Peer jumps arrive as
  // an additive height, so recover their velocity from successive arc samples.
  const u = obj.userData, peer = jh > 0 && !b.air && !b.swim && !b.climb;
  u.air = b.air || peer;
  u.airTime = b.air ? b.airT : 0; u.airVy = b.air ? b.vy : 0;
  u.landImpact = !u.air && !b.swim && !b.climb && b.wade <= .15
    ? (b.ev === 'land' ? b.impact : b.peerY > 0 ? launchSpeed : 0) : 0;
  if (peer) {
    const dt = t - b.peerT;
    u.airVy = b.peerY > 0 && dt > 0 && dt <= .25
      ? Math.max(-launchSpeed, Math.min(launchSpeed, (jh - b.peerY) / dt - PHYS.g * dt / 2))
      : Math.sqrt(Math.max(0, launchSpeed * launchSpeed - 2 * PHYS.g * jh));
    u.airTime = (launchSpeed - u.airVy) / PHYS.g;
  }
  b.peerY = peer ? jh : 0; b.peerT = t;
  obj.rotation.order = 'YXZ'; obj.rotation.set(tilt, yaw, 0);   // [v320] zero roll: a stale rotation.z (canoe ride) left you walking sideways
  const hc = 1.05, s = Math.sin(yaw), c = Math.cos(yaw), oy = hc * (1 - Math.cos(tilt)), oz = -hc * Math.sin(tilt) * 0.7; // keep the chest where it was
  _o.set(x + s * (oz - back), y + oy, z + c * (oz - back)); obj.position.copy(_o); return st; }

// ---- player water FX: thin fragmented wake + soft droplets, one shared pool ----
const FX = new WeakMap();

// Each scrap is a small tapering strip. Longitudinal gaps are geometry, not
// alpha holes in a full screen-sized ring; same or fewer triangles per patch.
function trailFoam(low) {
  const fragments = [
    [-1,.05,.36,.28], [1,.16,.51,.34], [-1,.47,.78,.62],
    [1,.63,.95,.67], [-1,.89,1.16,.82], [1,1.06,1.27,.84], [-1,.29,.44,.62],
  ];
  const pos=[], alpha=[], index=[];
  for (const [side, near, far, gutter] of fragments.slice(0,low?5:7)) {
    const n=pos.length/3;
    for (let i=0;i<3;i++) {
      const k=i*.5, z=-(near+(far-near)*k), x=side*(gutter+.22*k);
      const w=i===1?.065:.025;
      pos.push(x-w,0,z,x,0,z,x+w,0,z);
      alpha.push(0,i===1?(side===1?.82:.94):0,0);
      if(i)for(let j=0;j<2;j++){const a=n+(i-1)*3+j;index.push(a,a+3,a+1,a+1,a+3,a+4);}
    }
  }
  const g=new THREE.BufferGeometry();g.setIndex(index);
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('aFoam',new THREE.Float32BufferAttribute(alpha,1));
  g.computeVertexNormals();return g;
}

export function waterFX(scene, low) {
  if (!scene) return null; if (FX.has(scene)) return FX.get(scene);
  const N = low ? 6 : 12, rg = trailFoam(low);
  const rings = []; for (let i = 0; i < N; i++) {
    const material=new THREE.MeshBasicMaterial({ color: 0xdaf1f4, transparent: true, opacity: 0, depthWrite: false, fog: true, side: THREE.DoubleSide, forceSinglePass:true });
    material.onBeforeCompile=s=>{
      s.vertexShader='attribute float aFoam; varying float vFoam;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFoam=aFoam;');
      s.fragmentShader='varying float vFoam;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=smoothstep(0.,1.,vFoam);');
    };
    material.customProgramCacheKey=()=> 'swim-foam-taper';
    const m = new THREE.Mesh(rg,material);
    m.visible = false; m.renderOrder = 4; m.frustumCulled = false; m.name = 'foot_ripple'; scene.add(m);
    rings.push({ m, t: 9, life: 1, s0: 1, s1: 3, water:null, sample:0, y:0, dx:0,dz:0, moving:false, pitch:0 });
  }
  const SLOT_N = 2, P = low ? 24 : 48, per = P / SLOT_N;
  const age=[9,9], surface=[0,0], DEAD=-1e6;
  const pos = new Float32Array(P * 3), vel = new Float32Array(P * 3), pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const drops=new THREE.PointsMaterial({color:0xdfedf3,size:low?.22:.19,transparent:true,opacity:.78,depthWrite:false});
  const sprayAge={value:age};
  drops.onBeforeCompile=s=>{
    s.uniforms.uSprayAge=sprayAge;
    s.vertexShader='uniform vec2 uSprayAge; varying vec3 vDrop;\n'+s.vertexShader.replace('gl_PointSize = size;',`
      float id=float(gl_VertexID), r=fract((id+0.5)*0.61803398875);
      float age=id<${per}.0?uSprayAge.x:uSprayAge.y;
      vDrop=vec3(r,fract((id+0.25)*.38197),1.-smoothstep(.04,.94,age));
      gl_PointSize = size * (.58 + r * .86);`);
    s.fragmentShader='varying vec3 vDrop;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`
      vec2 p=gl_PointCoord-0.5;
      float a=(vDrop.y-.5)*1.15, c=cos(a), sn=sin(a);
      vec2 uv=vec2(p.x*c-p.y*sn,p.x*sn+p.y*c);
      float q=length(uv*vec2(3.25+1.1*vDrop.x,2.23));
      diffuseColor.a*=vDrop.z*(1.-smoothstep(.17,1.,q));
      if(diffuseColor.a<.012)discard;
      #include <alphatest_fragment>`);
  };
  drops.customProgramCacheKey=()=> 'swim-soft-droplet-'+per;
  const pts = new THREE.Points(pg,drops);
  pts.visible = false; pts.frustumCulled = false; pts.renderOrder = 5; pts.name = 'foot_splash'; scene.add(pts);
  for (let i = 0; i < P; i++) pos[i * 3 + 1] = DEAD;
  let ri = 0, si = 0, last = performance.now();
  const fx = {
    // Every ring shares the same program. Preparing one covers the pool.
    entryViews:[rings[0].m,pts],
    ripple(x, y, z, big = 1, yaw = 0, water = null, moving = false) {
      const r=rings[ri++ % N];
      r.t=0;r.life=.52+.26*big;r.s0=.68*big;r.s1=1+.62*big;
      r.dx=-Math.sin(yaw);r.dz=-Math.cos(yaw);r.moving=moving;
      r.water=water;r.sample=0;r.y=y;r.pitch=0;
      r.m.position.set(x,y+.073,z);r.m.rotation.set(0,yaw,0,'YXZ');
      r.m.scale.set(r.s0,1,r.s0);r.m.material.opacity=.38;r.m.visible=true;
    },
    splash(x, y, z, power = 1, yaw = 0, water = null, moving = false) {
      power = Math.min(2.2, Math.max(0.5, power)); const slot = si++ % SLOT_N, end = (slot + 1) * per;
      age[slot] = 0; surface[slot] = y; pts.visible = true;
      for (let i = slot * per; i < end; i++) { const a = Math.random() * Math.PI * 2, r = Math.random() * 0.6; pos[i * 3] = x + Math.cos(a) * r; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z + Math.sin(a) * r;
        const h = (1.2 + Math.random() * 2.0) * power; vel[i * 3] = Math.cos(a) * (0.8 + Math.random() * 1.6) * power; vel[i * 3 + 1] = 2.25 + h; vel[i * 3 + 2] = Math.sin(a) * (0.8 + Math.random() * 1.6) * power; }
      pg.attributes.position.needsUpdate = true;
      fx.ripple(x,y,z,Math.min(1.34,1.05*power),yaw,water,moving);
      if(power>=.9) fx.ripple(x,y,z,.68*power,yaw+1.8,water,false);
    },
    update(now = performance.now()) { const dt = Math.min(0.1, (now - last) / 1000); if (dt < 0.002) return; last = now;
      for (const r of rings) {
        if (!r.m.visible) continue;
        r.t+=dt;const k=r.t/r.life;
        if(k>=1){r.m.visible=false;continue;}
        const at=r.m.position;
        if(r.moving){at.x+=r.dx*dt*.35;at.z+=r.dz*dt*.35;}
        // Track the same water as body physics (including the live sea swell
        // and inland grade), without resampling every fragment vertex.
        if(r.water && r.t>=r.sample){
          r.sample=r.t+.11;
          const h=r.water(at.x,at.z), back=r.water(at.x+r.dx*.82,at.z+r.dz*.82);
          if(h!==null && Number.isFinite(h)){
            r.y=h;
            r.pitch=back!==null && Number.isFinite(back) ? Math.atan2(Math.max(-.5,Math.min(.5,back-h)),.82) : 0;
          }
        }
        at.y+=(r.y+.073-at.y)*Math.min(1,dt*24);
        r.m.rotation.x+=(r.pitch-r.m.rotation.x)*Math.min(1,dt*18);
        const extent=r.s0+(r.s1-r.s0)*(1-(1-k)*(1-k));
        r.m.scale.set(extent*(r.moving?.79:1.05),1,extent*(r.moving?1.20:.84));
        r.m.material.opacity=.38*(1-k)*(1-k);
      }
      if (pts.visible) {
        let alive = 0;
        for (let slot = 0; slot < SLOT_N; slot++) {
          if (age[slot] >= 1.05) continue;
          age[slot] += dt;
          for (let i = slot * per, end = i + per; i < end; i++) {
            const j = i * 3;
            if (pos[j + 1] === DEAD) continue;
            if (age[slot] >= 1.05 || pos[j + 1] < surface[slot] - 0.2) { pos[j + 1] = DEAD; continue; }
            alive++; vel[j + 1] -= 18 * dt;
            pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
          }
        }
        pg.attributes.position.needsUpdate = true; pts.visible = !!alive;
      } },
  };
  FX.set(scene, fx); return fx;
}
// per-body ripple trail + entry splash (call once per frame after stepBody); b.rt is the body's own ripple timer
export function bodyFX(fx, b, x, z, speed, dt, water = null) {
  if (!fx) return;
  const dx=x-(b.fxX??x),dz=z-(b.fxZ??z);
  b.fxX=x;b.fxZ=z;
  if(dx*dx+dz*dz>.00003 && dx*dx+dz*dz<16)b.fxYaw=Math.atan2(dx,dz);
  const yaw=b.fxYaw??0;
  const mv = speed > 0.4;
  const trailing = mv || (b.swim && dx*dx+dz*dz > (.15*dt)**2);
  // Use separate visual-only enter/exit depths: a small swell on the beach can't retrigger every frame.
  const wet = b.surf !== null && !b.air && (b.swim || b.wade >= (b.wetFX ? 0.13 : 0.23));
  const landing = b.ev === 'splash' && b.surf !== null;
  const entering = wet && !b.wetFX && mv;
  if (!b.air) b.wetFX = wet;
  let burst = false;
  if (landing || ((b.hopFX || entering) && b.surf !== null)) {
    fx.splash(x, b.surf, z, landing ? (b.swim ? b.impact / 7 : 0.6) : 0.55,yaw,water,trailing);
    burst = true;
  }
  b.hopFX = false;
  if (!wet || (!b.swim && !mv)) { b.rt = 0; return; }
  const interval = b.swim ? (mv ? 0.32 : 0.9) : 0.42;
  // A burst already includes its own rings. Wait before drawing a new wake behind it.
  if (burst) { b.rt = interval; return; }
  b.rt = (b.rt ?? 0) - dt; if (b.rt > 0) return;
  b.rt = interval; fx.ripple(x, b.surf, z, b.swim ? (mv ? 0.9 : 0.6) : 0.55,yaw,water,trailing);
}
