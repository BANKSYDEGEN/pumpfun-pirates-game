// One textured, Meshopt skinned macaw per companion. No pirate bone attachment.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { loadPirateGLB } from './pirateGLB.js';
import { makeTrail } from './onfoot/followPath.js';
export const PARROT_MODEL = 'assets/pirates/items/v7/parrot_flight.glb';
export const PARROT_COLORS = { parrot_green: '#3fd16a', parrot_red: '#e8231d', parrot_blue: '#1e74e8', parrot_cockatoo: '#f6f4ee', parrot_black: '#26262c', parrot_gold: '#ffc21f', parrot_diamond: '#bfe8ff' };
export const isFlyingParrot = id => Object.hasOwn(PARROT_COLORS, id);
// Chest/body, wing coverts, dark flight tips, crown: tuned independently for light and dark birds.
const FLIGHT_PALETTES = {
 parrot_green: ['#a4dc46','#0a995f','#173d7c','#04b47c','#f2bc28',.49],
 parrot_blue: ['#f9b023','#148bd7','#102863','#04ac9b','#56dfdd',.59],
 parrot_red: ['#f03424','#cc1425','#134cae','#ff4827','#ffca2a',.54],
 parrot_cockatoo: ['#f5eee3','#e8e4dd','#a3adb6','#fff1d4','#edc752',.35],
 parrot_black: ['#414457','#202738','#0f182a','#533342','#d95131',.55],
 parrot_gold: ['#ffdb60','#ff9619','#994008','#ffb633','#fff0a4',.56],
 parrot_diamond: ['#e0f7ff','#5fcee9','#4554b8','#9eeaff','#fcfaff',.56]
};
let featherMask = null, featherMaskReady = null;
function sharedFeatherMask() {
  if (!featherMask) {
    let done;
    featherMaskReady = new Promise(resolve => { done = resolve; });
    const url = new URL('../assets/pirates/items/v7/parrot_flight_mask.webp', import.meta.url).href;
    featherMask = new THREE.TextureLoader().load(url, () => done(), undefined, () => done());
    featherMask.flipY = false;
  }
  return featherMask;
}
const deltaRotation = new THREE.Quaternion();
function rotateBone(bird, name, axis, angle) {
  const bone = bird.userData.flightBones[name], rest = bird.userData.flightRest[name]; if (!bone || !rest) return;
  const direction = bird.userData.flightAxes[name][axis];
  bone.quaternion.copy(rest).premultiply(deltaRotation.setFromAxisAngle(direction, angle));
}
let world = null;
export function setParrotWorld(value) { world = value; }
// All positions are fractions of pirate height. Never pass through the head/body.
export function flightPose(t, phase = 0) {
  const a = t * .82 + phase, r = .52 + .055 * Math.sin(t * .47 + phase);
  return { x: Math.cos(a) * r, y: 1.0 + .055 * Math.sin(t * 1.4 + phase), z: Math.sin(a) * r * .74,
    yaw: -a, bank: -.22 - .10 * Math.sin(t * .47 + phase), pitch: .06 * Math.cos(t * 1.4 + phase) };
}
export function animateParrot(bird, t, { cage=false, glide:g=null, phase=t*21, effort=1, bank=0, drive=.85, brake=0 }={}) {
  if(cage) return perchParrot(bird,t);
  const bones=bird.userData.flightBones;
  if(bird.userData.toes) bird.userData.toes.value=drive*(1-brake);
  bones.body?.scale.setScalar(1);
  const glide=g ?? Math.pow(Math.max(0,Math.sin(t*.63)),8);
  const power=(1-.94*glide)*effort;
  // A quicker loaded downstroke, then a flexed, trailing wrist on recovery.
  const cycle=phase+.19*Math.cos(phase);
  const stroke=Math.sin(cycle), recover=(1+Math.cos(cycle))*.5;
  const coast=glide*(.024*Math.cos(t*3.4)+.018*Math.sin(t*1.83));
  const camber=power*(.055*Math.sin(cycle*2-.63)-.031*Math.cos(cycle));
  const lean=.28+.78*drive-.22*brake;
  rotateBone(bird,'body','x',lean+.023*power*Math.sin(cycle-.9));
  for (const s of [-1,1]) {
    const lift=-.28+.65*power*stroke+.06*glide+.10*brake;
    foldBone(bird,s<0?'wing_L':'wing_R',s*(.055+.20*recover*power),
      s*(lift+coast)-.12*bank, -.14*power*stroke+camber);
    foldBone(bird,s<0?'tip_L':'tip_R',s*(.08+.26*power*recover),
      s*(-.18+.35*power*Math.sin(cycle-.91)-.29*power*recover+camber-.045*s*bank));
  }
  foldBone(bird,'tail',-.30*bank,.13*bank,.12+.075*Math.sin(cycle-1.06)*power-.25*brake+coast);
  foldBone(bird,'head',-.38*bank+.08*Math.sin(t*1.8),-.7*bank,-.67*lean+.045*Math.cos(t*2.1));
}
// The GLB is already Y-up and upright in its rest pose. A large root pitch and
// Y-axis wing sweep tipped it backwards and fanned the feathers instead of folding them.
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
function foldBone(bird, name, ay, az, ax = 0) {
  const bone = bird.userData.flightBones[name], rest = bird.userData.flightRest[name]; if (!bone || !rest) return;
  const axes = bird.userData.flightAxes[name]; qa.setFromAxisAngle(axes.y, ay); qb.setFromAxisAngle(axes.z, az);
  bone.quaternion.copy(rest).premultiply(qa).premultiply(qb);
  if (ax) bone.quaternion.premultiply(qa.setFromAxisAngle(axes.x, ax));
}
export const PERCH_PITCH = .12;
export function perchParrot(bird, t, seed = 0) {
  rotateBone(bird,'body','x',0); if(bird.userData.toes) bird.userData.toes.value=0;
  // Smooth, varied five-second beats; all movement remains anchored to the upper perch.
  const beat = Math.floor((t + seed) / 5), u = ((t + seed) % 5) / 5;
  const action = Math.floor((Math.sin(beat * 127.1 + seed * 311.7) * 43758.5453 % 1 + 1) % 1 * 6);
  const envelope = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - .15) / .65))) ** 2;
  const flick = action === 0 ? envelope * Math.sin(u * 70) * .20 : 0;
  const stretch = action === 1 ? envelope * .70 : 0;
  const preen = action === 4 ? envelope : 0;
  const shake = action === 3 ? envelope * Math.sin(u * 95) : 0;
  bird.rotation.order = 'YXZ';
  bird.rotation.set(PERCH_PITCH + .025 * shake, Math.PI / 2 + .14 * Math.sin(t * .43 + seed) + (action === 2 ? .35 * envelope : 0), .025 * shake);
  bird.userData.perchShuffle = action === 2 ? .065 * envelope : 0;
  for (const s of [-1, 1]) {
    const open = stretch + flick + (s === -1 ? preen * .45 : 0);
    foldBone(bird, s < 0 ? 'wing_L' : 'wing_R', s * .23, s * (-1.96 + open + .045 * shake), .22);
    foldBone(bird, s < 0 ? 'tip_L' : 'tip_R', s * .03, s * -.29 * (1 - stretch));
  }
  foldBone(bird, 'head', .24 * Math.tanh(3*Math.sin(t*.66+seed)) - preen * .85,
    .10 * Math.sin(t * 1.7) + preen * .45, .05 * Math.sin(t * 2.3) + preen * .55);
  rotateBone(bird, 'tail', 'x', -.10 + (action === 5 ? envelope * .22 * Math.sin(u * 42) : 0));
  const breathe = 1 + .006 * Math.sin(t * 2.6); bird.userData.flightBones.body?.scale.setScalar(breathe);
}
export function colorParrot(bird, id) {
  const tint = new THREE.Color(PARROT_COLORS[id] || PARROT_COLORS.parrot_green), c = new THREE.Color(), hsl = {};
  bird.traverse(o => {
    if (o.userData.flightTint) {
      const U=o.userData.flightTint, pair=FLIGHT_PALETTES[id] || FLIGHT_PALETTES.parrot_green;
      U.parrotBlue.value.set(pair[1]); U.parrotYellow.value.set(pair[0]); U.parrotTips.value.set(pair[2]); U.parrotCrown.value.set(pair[3]); U.parrotBar.value.set(pair[4]); U.parrotBarAt.value = pair[5]; U.parrotTintOn.value = 1;
      return;
    }
    const a = o.geometry?.attributes.color, base = o.userData.flightColors; if (!a || !base) return;
    for (let i = 0; i < a.count; i++) {
      c.setRGB(base[i*3], base[i*3+1], base[i*3+2]); c.getHSL(hsl);
      if (hsl.s > .22 && hsl.h > .23 && hsl.h < .76) c.copy(tint).multiplyScalar(hsl.h > .5 ? .65 : 1);
      a.setXYZ(i, c.r, c.g, c.b);
    }
    a.needsUpdate = true;
  });
}
export async function createFlightParrot(id = 'parrot_green') {
  const bird = instantiateFlightParrot(await loadPirateGLB(PARROT_MODEL), id);
  // Preserve swatches from the first visible frame, rather than briefly
  // rendering every fresh bird in the underlying blue/yellow paint.
  if (featherMaskReady) await featherMaskReady;
  return bird;
}
// The source scan is upright. Restore head and tail weights on the entire
// feather groups, keeping feet and tail out of the wing stroke. Work in bind
// units (the packed positions are quantized), once per source geometry.
const reweighted = new WeakMap();
function flightWeights(mesh, source) {
  const sk = mesh.skeleton, geom = mesh.geometry;
  if (!sk || !geom.attributes.skinWeight || !geom.attributes.skinIndex) return;
  const hit = reweighted.get(source);
  if (hit) {
    geom.setAttribute('skinIndex',hit[0].clone());
    geom.setAttribute('skinWeight',hit[1].clone());
    return;
  }
  const index = name => sk.bones.findIndex(b => b.name === name);
  const [body,head,tail,left,right,tipL,tipR] = ['body','head','tail','wing_L','wing_R','tip_L','tip_R'].map(index);
  if (Math.min(body,head,tail,left,right,tipL,tipR)<0) return;
  const {position,skinIndex:i,skinWeight:w}=geom.attributes;
  const v=new THREE.Vector3(), smooth=THREE.MathUtils.smoothstep;
  for(let n=0;n<position.count;n++) {
    v.fromBufferAttribute(position,n).applyMatrix4(mesh.bindMatrix).applyMatrix4(sk.boneInverses[body]);
    const x=Math.abs(v.x), y=v.y, z=v.z;
    const crown=smooth(y,.065,.144)*(1-smooth(x,.065,.108))*smooth(z,-.046,.008);
    const fan=(1-smooth(y,-.16,-.074))*(1-smooth(z,-.043,.008));
    const wing=smooth(x,.063,.126)*smooth(y,-.124,-.054);
    const tip=smooth(x,.19,.32);
    const neck=crown*(1-wing), t=fan*(1-wing);
    i.setXYZW(n,body,v.x<0?left:right,v.x<0?tipL:tipR,neck>0?head:tail);
    w.setXYZW(n,Math.max(0,1-wing-neck-t),wing*(1-tip),wing*tip,neck+t);
  }
  mesh.normalizeSkinWeights();
  reweighted.set(source,[i,w]);
}
export function instantiateFlightParrot(gltf, id = 'parrot_green') {
  const bird = clone(gltf.scene), bones = {};
  bird.traverse(o => {
    if (o.isBone) bones[o.name] = o;
    if (!o.isMesh) return;
    const sourceGeometry = o.geometry;
    o.geometry = o.geometry.clone(); o.geometry.userData = {};
    flightWeights(o,sourceGeometry);
    const source = Array.isArray(o.material) ? o.material[0] : o.material;
    o.material = new THREE.MeshLambertMaterial({ map: source.map || null, vertexColors: !source.map && !!o.geometry.attributes.color, side: THREE.DoubleSide });
    if (source.map) {
      const U = { parrotTuck: { value: 0 }, parrotMask: { value: sharedFeatherMask() }, parrotBlue: { value: new THREE.Color() }, parrotYellow: { value: new THREE.Color() }, parrotTips: { value: new THREE.Color() }, parrotCrown: { value: new THREE.Color() }, parrotBar: { value: new THREE.Color() }, parrotBarAt: { value: .5 }, parrotTintOn: { value: 1 } };
      o.userData.flightTint = U; bird.userData.toes = U.parrotTuck;
      o.material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, U);
        shader.vertexShader = 'uniform float parrotTuck; varying vec3 vParrotRest;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vParrotRest = position;\n float toes = (1.-smoothstep(-.27,-.105,position.y))*smoothstep(-.025,.05,position.z)*(1.-smoothstep(.14,.24,abs(position.x))); transformed.yz += vec2(.05,-.145)*parrotTuck*toes;');
        shader.fragmentShader = 'varying vec3 vParrotRest; uniform sampler2D parrotMask; uniform vec3 parrotBlue, parrotYellow, parrotTips, parrotCrown, parrotBar; uniform float parrotTintOn, parrotBarAt;\n' + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          vec3 featherRegion = texture2D(parrotMask, vMapUv).rgb * parrotTintOn;
          // Keep texture micro-detail; mask softness blends regions instead of painting flat blocks.
          vec3 original = diffuseColor.rgb;
          float featherLight = dot(original, vec3(.2126,.7152,.0722));
          float saturation = (max(max(original.r,original.g),original.b)-min(min(original.r,original.g),original.b))/max(.001,max(max(original.r,original.g),original.b));
          featherRegion *= smoothstep(.22,.48,saturation); // face, eyes, beak and feet stay natural
          // Keep the texture and soft painted masks. A band of coverts follows the
          // skinned wings in bind space; each palette has its own placement and contrast.
          float crossWing = abs(vParrotRest.x) + .26 * vParrotRest.z + .055 * vParrotRest.y;
          float outerWing = smoothstep(.52,.90,crossWing);
          float tail = smoothstep(.27,.60,-vParrotRest.y) * (1.-smoothstep(.28,.55,abs(vParrotRest.x)));
          vec3 featherTone = mix(parrotBlue,parrotTips,max(outerWing,tail));
          float band = 1.-smoothstep(.045,.13,abs(crossWing-parrotBarAt));
          band *= smoothstep(.19,.33,abs(vParrotRest.x));
          featherTone = mix(featherTone,parrotBar,band*.86);
          vec3 target = featherTone * featherRegion.r + parrotYellow * featherRegion.g + parrotCrown * featherRegion.b;
          float coverage = min(1.,dot(featherRegion,vec3(1.)));
          float referenceLight = max(.035, dot(featherRegion,vec3(.12,.50,.11)) / max(.001,coverage));
          float detail = clamp(pow(featherLight/referenceLight,.86),.23,1.65);
          float wingMask = smoothstep(.16,.29,abs(vParrotRest.x))*smoothstep(-.20,-.02,vParrotRest.y);
          float fanMask = smoothstep(.32,.54,-vParrotRest.y);
          vec3 fanTone = mix(parrotBlue,parrotTips,smoothstep(.34,.65,-vParrotRest.y));
          vec3 paint = mix(target/max(.001,dot(featherRegion,vec3(1.))),featherTone,wingMask);
          paint = mix(paint,fanTone,fanMask);
          paint = mix(paint,parrotCrown,smoothstep(.48,.58,vParrotRest.y)*(1.-wingMask));
          diffuseColor.rgb = mix(original,paint * detail,coverage);
`);
      };
      o.material.customProgramCacheKey = () => 'macaw-feather-coverts-v4';
    }
    o.castShadow = false; o.frustumCulled = false;
    const a = o.geometry.attributes.color; if (!a) return; const base = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) { base[i*3] = a.getX(i); base[i*3+1] = a.getY(i); base[i*3+2] = a.getZ(i); }
    o.userData.flightColors = base;
  });
  bird.userData.flightBones = bones; bird.userData.flightRest = {}; bird.userData.flightAxes = {};
  bird.updateMatrixWorld(true);
  for (const [name,bone] of Object.entries(bones)) {
    bird.userData.flightRest[name] = bone.quaternion.clone();
    const inv = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    bird.userData.flightAxes[name] = { x:new THREE.Vector3(1,0,0).applyQuaternion(inv), y:new THREE.Vector3(0,1,0).applyQuaternion(inv), z:new THREE.Vector3(0,0,1).applyQuaternion(inv) };
  }
  bird.userData.dispose = () => { bird.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); o.skeleton?.dispose?.(); } }); bird.removeFromParent(); };
  colorParrot(bird, id); animateParrot(bird, 0); return bird;
}
export function disposeFlyingParrot(p) {
  p._flightTicket = (p._flightTicket || 0) + 1;
  p._flight?.bird.userData.dispose(); p._flight = null; p._flightId = null;
}
export function syncFlyingParrot(p, id, create = createFlightParrot) {
  if (isFlyingParrot(id) && p._flight?.bird && id!==p._flightId) {
    colorParrot(p._flight.bird,id); p._flightId=id;
    return Promise.resolve();
  }
  if (p._flightId === id) return p._flightReady || Promise.resolve();
  disposeFlyingParrot(p);
  if (!isFlyingParrot(id)) return Promise.resolve();
  p._flightId = id; const ticket = p._flightTicket;
  // Raw pirate-space bounds, measured before adding the bird (not deformed by shoulder bones).
  p.root.updateWorldMatrix(true, true);
  const inv = p.root.matrixWorld.clone().invert(), box = new THREE.Box3().setFromObject(p.root).applyMatrix4(inv);
  const h = Math.max(.5, box.max.y - box.min.y);
  p._flightReady = create(id).then(bird => {
    if (ticket !== p._flightTicket) { bird.userData.dispose(); return; }
    p.root.add(bird); bird.scale.setScalar(h * .672); // [t2106u] another 1.4x larger, still kept close by the companion AI
    p._flight = { bird, h, base: box.min.y, t: 0, phase: Math.random() * 6.28, avoidIn: 0, target: new THREE.Vector3(), position: new THREE.Vector3(), initialized: false };
    updateFlyingParrot(p, 0, null, true);
  }).catch(e => { if (ticket === p._flightTicket) p._flightId = null; console.warn('[parrot] model unavailable', e); });
  return p._flightReady;
}
const projected = new THREE.Vector3(), _me = new THREE.Vector3(), _fwd = new THREE.Vector3(), _to = new THREE.Vector3(), _want = new THREE.Vector3(), _nx = new THREE.Vector3();
const _pq = new THREE.Quaternion(), _bq = new THREE.Quaternion(), _e = new THREE.Euler();
// Cosmetic world-space flight; on shore, reuse the crew's distance-sampled trail.
export const PARROT_AI = { near: 1.5, far: 4, leash: 7, snap: 60, cruise: 6.5, sprint: 15, minUp: 1.6, maxUp: 3.2, clear: 1.2, turn: 2.4 };
// Belly and articulation clearance over the actual visible local water.
const WATER_CLEAR = 1.35;
const LAND_TRAIL = { step:.62, points:20, minPace:.72, hold:2.55 };
const waterHeight = (x,z) => {
  const y = world?.water?.(x,z);
  return Number.isFinite(y) ? y : null;
};
// Existing terrain/deck heights only; arbitrary crate tops have no shared
// support representation. Search a few level spots only after a real pause.
const PERCH_ANGLES = [1.0,-1.0,1.7,-1.7,2.45,-2.45];
const PERCH_SUPPORT = [[.32,0],[-.32,0],[0,.32],[0,-.32]];
function safePerch(x,z,y) {
  if (waterHeight(x,z) !== null || blocked(x,z,x,z,y+.82)) return false;
  return PERCH_SUPPORT.every(([dx,dz]) => Math.abs(ground(x+dx,z+dz,Infinity)-y)<.12);
}
function pickPerch(b,me,yaw) {
  if (!world?.ground || !world?.water || waterHeight(me.x,me.z) !== null) return null;
  const y0=ground(me.x,me.z,Infinity);
  if (Math.abs(y0-me.y)>.65) return null; // not shipboard, jumping, or diving
  for (const a of PERCH_ANGLES) {
    const x=me.x+Math.sin(yaw+a)*2.85, z=me.z+Math.cos(yaw+a)*2.85;
    const y=ground(x,z,Infinity);
    if (Math.abs(y-y0)<.55 && safePerch(x,z,y) && !blocked(x,z,b.wpos.x,b.wpos.z,Math.max(b.wpos.y,y+1.22))) {
      return { x,y,z,ownerX:me.x,ownerY:me.y,ownerZ:me.z,stage:'approach',age:0,check:0 };
    }
  }
  return null;
}
const rnd = b => (b.seed = (b.seed * 16807) % 2147483647) / 2147483647;
function ground(x, z, fallback) { try { const g = world?.ground?.(x, z); return Number.isFinite(g) ? g : fallback; } catch { return fallback; } }
function pickGoal(b, me, yaw) {
  const r = rnd(b);
  b.mode = r < .14 ? 'hover' : r < .26 ? 'loop' : r < .42 ? 'swoop' : r < .52 ? 'explore' : 'cruise';
  b.modeT = b.mode === 'hover' ? 1 + rnd(b) * 1.4 : b.mode === 'loop' ? 4 + rnd(b) * 3 : 3 + rnd(b) * 4;
  const A = PARROT_AI, dist = b.mode === 'explore' ? A.far + rnd(b) * 3 : A.near + rnd(b) * (A.far - A.near);
  const ang = yaw + (rnd(b) - .5) * (b.mode === 'explore' ? 4.2 : 2.6); // bias ahead of the pirate
  b.goal.set(me.x + Math.sin(ang) * dist, 0, me.z + Math.cos(ang) * dist);
  const gy = Math.max(ground(b.goal.x, b.goal.z, me.y), me.y - 3);
  b.goal.y = gy + A.minUp + rnd(b) * (b.mode === 'swoop' ? 1 : A.maxUp - A.minUp);
  b.loopC.copy(b.goal); b.loopDir = rnd(b) < .5 ? -1 : 1; b.loopA = Math.atan2(b.wpos.x - b.goal.x, b.wpos.z - b.goal.z);
  if (b.mode === 'hover') b.goal.copy(b.wpos);
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ease = (dt, rate) => 1 - Math.exp(-dt * rate);
const angleBetween = (a,b) => Math.atan2(Math.sin(a-b), Math.cos(a-b));
function blocked(x,z,px,pz,y) {
  try { return !!(world?.flightBlocked || world?.blocked)?.(x,z,px,pz,y); } catch { return true; }
}

function trailGoal(b,me,ownerSpeed,dt,yaw,camera) {
  const run = clamp((ownerSpeed-4.2)/5.4,0,1);
  const back = 2.10 + run*.36;
  const p0 = b.trail.at(back-.40,me.x,me.z), x0=p0[0], z0=p0[1];
  const p1 = b.trail.at(back+.40,me.x,me.z);
  const dx=x0-p1[0], dz=z0-p1[1], d=Math.hypot(dx,dz);
  // The old section of the path determines the shoulder, not the camera or
  // the owner's newest facing. A gentle blend carries the bank through a U-turn.
  const a=d>.08 ? Math.atan2(dx,dz) : b.trailYaw ?? yaw;
  b.trailYaw=(b.trailYaw ?? a)+angleBetween(a,b.trailYaw ?? a)*ease(dt,6);
  // Portrait has a narrower horizontal view even at its expanded vertical FOV.
  // Tuck the flight lane in without changing the crew-like trailing distance.
  const wide=clamp(((camera?.aspect ?? 1)-.43)/.43,0,1);
  const side=.74 + .68*wide + (.04+.16*wide)*run + (.08+.07*wide)*Math.sin(b.t*1.65+b.phase);
  _want.set((x0+p1[0])*.5+Math.cos(b.trailYaw)*side,
    me.y+2.72+.16*run+.15*Math.sin(b.t*2.6+b.phase),
    (z0+p1[1])*.5-Math.sin(b.trailYaw)*side);
}
// Suppress only the owner's live ship/foot duplicates; shop previews bypass
// this state and a remote pirate's ship is never marked by the local dock.
export function isParrotStowed(root){
  for(let o=root;o;o=o.parent)if(o.userData?.parrotStowed)return true;
  return false;
}
export function updateFlyingParrot(p, dt, camera = null, preview = false) {
  const b = p._flight; if (!b) return;
  if (typeof document !== 'undefined' && !preview) {
    if (document.hidden) return;
    // The ship's authored cage still owns the perched model. Neither companion
    // flies through the hull or a walk-in house; exiting restarts its launch.
    const cls = document.documentElement?.classList;
    if (isParrotStowed(p.root) || cls?.contains('pfp-inhull') || cls?.contains('pfp-inhouse')) {
      b.bird.visible = false; b.initialized = false; return;
    }
  }
  const A = PARROT_AI; dt = clamp(Number.isFinite(dt) ? dt : 0,0,.05); b.t += dt;
  p.root.updateWorldMatrix(true, false); p.root.getWorldPosition(_me);
  _fwd.set(0,0,1).transformDirection(p.root.matrixWorld); const yaw = Math.atan2(_fwd.x,_fwd.z);
  if (!b.wpos) {
    b.wpos = new THREE.Vector3(); b.vel = new THREE.Vector3(); b.goal = new THREE.Vector3();
    b.loopC = new THREE.Vector3(); b.lastOwner = new THREE.Vector3(); b.ownerV = new THREE.Vector3();
    b.approvedV = new THREE.Vector3(); b.seed = 1 + Math.floor(b.phase * 1e6) % 2147483646;
  }
  if (!b.initialized || (b.wasPreview && !preview) || b.wpos.distanceToSquared(_me) > A.snap*A.snap) {
    const out = yaw + 1.25, dx = Math.sin(out)*1.85, dz = Math.cos(out)*1.85;
    let y = _me.y + clamp(b.h * p.root.getWorldScale(_nx).y * 1.45, 2.38, 3.05);
    b.waterY = preview ? null : waterHeight(_me.x+dx,_me.z+dz);
    if (b.waterY !== null) y = Math.max(y,b.waterY+WATER_CLEAR);
    const obstructed = !preview && blocked(_me.x+dx,_me.z+dz,_me.x,_me.z,y);
    b.wpos.set(_me.x+(obstructed ? 0 : dx), y+(obstructed ? .52 : 0), _me.z+(obstructed ? 0 : dz));
    b.vel.set(0,0,0); b.approvedV.set(0,0,0); b.ownerV.set(0,0,0); b.lastOwner.copy(_me);
    b.fold=0; b.drive=.58; b.brake=0; b.heading = out; b.bank = b.pitch = b.glide = b.flapPhase = b.avoidIn = b.avoidT = 0;
    b.avoidSide = b.seed % 2 ? 1 : -1; b.launch = .85; b.catchup = false; b.initialized = true;
    b.gy = b.wpos.y - 1.1; b.perch = null; b.idleFor = b.perchRetry = 0;
    b.trail?.clear(); b.trailHold = 0; b.trailYaw = null;
    pickGoal(b,_me,yaw);
  }
  b.wasPreview = preview;
  if (dt > 0) {
    _to.subVectors(_me,b.lastOwner).multiplyScalar(1/dt); _to.y=0; _to.clampLength(0,A.sprint);
    b.ownerV.lerp(_to,ease(dt,5));
  }
  b.lastOwner.copy(_me);
  const ownerSpeed = Math.hypot(b.ownerV.x,b.ownerV.z);
  let followTrail = false;
  if (!preview && p.parrotTrail) {
    // Very large single-frame displacements (respawn / station exit) must not
    // leave a phantom breadcrumb even if the old flight leash did not snap.
    if (!b.trail) b.trail = makeTrail(LAND_TRAIL.step,LAND_TRAIL.points);
    const head=b.trail.trail[0];
    if (head && Math.hypot(_me.x-head[0],_me.z-head[1])>6) {
      b.trail.clear(); b.trailHold=0; b.trailYaw=null;
    }
    b.trail.push(_me.x,_me.z);
    b.trailHold=ownerSpeed>LAND_TRAIL.minPace ? LAND_TRAIL.hold : Math.max(0,b.trailHold-dt);
    followTrail=b.trailHold>0 && b.trail.trail.length>1;
  } else if (b.trail?.trail.length) {
    b.trail.clear(); b.trailHold=0; b.trailYaw=null;
  }
  if (!preview) {
    b.idleFor = ownerSpeed < .28 ? b.idleFor+dt : 0;
    b.perchRetry = Math.max(0,b.perchRetry-dt);
    if (!b.perch && !b.perchRetry && !b.launch && b.idleFor>2.75+.75*Math.sin(b.phase)) {
      b.perch=pickPerch(b,_me,yaw);
      b.perchRetry=3.2;
    }
    const perch=b.perch; // wait for safe, level ground before folding
    if (perch) {
      perch.age+=dt; perch.check-=dt;
      const moved=ownerSpeed>.68 || Math.hypot(_me.x-perch.ownerX,_me.z-perch.ownerZ)>.58
        || Math.abs(_me.y-perch.ownerY)>.42;
      let unsafe=false;
      if (perch.check<=0 && perch.stage!=='takeoff') {
        perch.check=.32;
        unsafe=!safePerch(perch.x,perch.z,perch.y) || Math.abs(ground(perch.x,perch.z,Infinity)-perch.y)>.12;
      }
      if (perch.stage==='approach' && (moved || unsafe || perch.age>7)) b.perch=null;
      else if (perch.stage!=='approach') {
        if (moved || unsafe) perch.stage='takeoff';
        else if (perch.stage==='rest' && perch.age>perch.depart) {
          perch.stage='takeoff'; b.perchRetry=6+4*rnd(b);
          pickGoal(b,_me,yaw);
        }
        if (perch.stage==='rest') {
          const gaze = Math.atan2(_me.x-perch.x,_me.z-perch.z);
          b.heading += angleBetween(gaze,b.heading)*ease(dt,2.4);
        }
        const above=perch.y+1.18;
        // Lowest toes on the reweighted rig, measured in unscaled macaw space.
        const contact=perch.y+.188*b.h*p.root.getWorldScale(_nx).y*.672+.004;
        if (perch.stage==='takeoff') {
          b.fold=Math.max(0,b.fold-dt*4.8);
          b.wpos.y=Math.min(above,b.wpos.y+dt*(1-b.fold)*3.25);
          if (b.wpos.y>=above-1e-5) {
            b.perch=null; b.gy=perch.y; b.vel.set(0,0,0); b.approvedV.set(0,0,0); b.avoidIn=0;
            b.launch=.52;
          }
        } else if (perch.stage==='settle') {
          b.wpos.x+=(perch.x-b.wpos.x)*ease(dt,14);
          b.wpos.z+=(perch.z-b.wpos.z)*ease(dt,14);
          b.wpos.y=Math.max(contact,b.wpos.y-dt*clamp((b.wpos.y-contact)*4.8,.32,1.85));
          b.fold=clamp(1-(b.wpos.y-contact)/.34,0,1);
          if (b.wpos.y<=contact+1e-5) {
            b.wpos.x=perch.x; b.wpos.z=perch.z; perch.stage='rest'; perch.depart=perch.age+18+14*rnd(b);
          }
        }
        b.drive*=1-ease(dt,8); b.brake=perch.stage==='settle'?1:0;
        b.glide*=1-ease(dt,10);
        b.bank*=1-ease(dt,6); b.pitch*=1-ease(dt,6);
        b.flapPhase+=dt*20; b.waterY=waterHeight(b.wpos.x,b.wpos.z);
        if (b.waterY!==null) b.wpos.y=Math.max(b.wpos.y,b.waterY+WATER_CLEAR);
        presentParrot(p,b,camera,preview,b.fold);
        return;
      }
    }
  }
  const far = Math.hypot(b.wpos.x-_me.x,b.wpos.z-_me.z);
  const catchup = far > A.leash || (b.catchup && far > A.leash-1.65);
  b.modeT -= dt; b.launch = Math.max(0,b.launch-dt); b.avoidT = Math.max(0,b.avoidT-dt);
  if (!followTrail && !catchup && ((p.parrotTrail && b.followTrail) || b.catchup || b.modeT <= 0 || (b.mode !== 'hover' && b.mode !== 'loop' && b.wpos.distanceToSquared(b.goal) < .95))) pickGoal(b,_me,yaw);
  b.followTrail = followTrail;
  b.catchup = catchup;
  let speed = A.cruise;
  if (followTrail) {
    trailGoal(b,_me,ownerSpeed,dt,yaw,camera);
    _want.y += .72*b.launch/.85;
    speed = Math.min(A.sprint, Math.max(3.0,ownerSpeed+4.2+(catchup ? 2.4 : 0)));
  } else if (b.launch > 0) {
    const out = yaw + 1.04;
    _want.set(_me.x + Math.sin(out)*3.8,_me.y+3.85,_me.z + Math.cos(out)*3.8);
    speed = 4.7 + ownerSpeed*.4;
  } else if (catchup || ownerSpeed > 1.15) {
    // Keep the original tracking flight for swimming, ships and seated riders.
    // Use motion rather than a twitchy facing angle during a sudden turn.
    const course = ownerSpeed > .75 ? Math.atan2(b.ownerV.x,b.ownerV.z) : yaw;
    const angle = course + b.avoidSide*(catchup ? .65 : 1.05);
    _want.set(_me.x+Math.sin(angle)*2.3+b.ownerV.x*.43,_me.y+2.8,
      _me.z+Math.cos(angle)*2.3+b.ownerV.z*.43);
    speed = Math.min(A.sprint, A.cruise+ownerSpeed*.65+(catchup ? 3.2 : 0));
  } else if (b.mode === 'loop') {
    b.loopA += b.loopDir * dt * .92;
    _want.set(b.loopC.x + Math.sin(b.loopA)*3.6,b.loopC.y + .55*Math.sin(b.loopA*2),b.loopC.z + Math.cos(b.loopA)*3.6);
  } else if (b.mode === 'swoop') {
    _want.copy(b.goal); _want.y -= Math.sin(clamp(b.modeT/4,0,1)*Math.PI)*.72; speed *= 1.12;
  } else _want.copy(b.goal);
  if (b.avoidT > 0) {
    const a = b.heading + b.avoidSide*1.03;
    _want.set(b.wpos.x+Math.sin(a)*2.1,b.wpos.y+.64,b.wpos.z+Math.cos(a)*2.1);
    speed = 3.3;
  }
  if (!preview && b.perch?.stage==='approach') {
    const q=b.perch;
    _want.set(q.x,q.y+1.17,q.z); speed=3.5;
    if (Math.hypot(b.wpos.x-q.x,b.wpos.z-q.z)<.20 && b.wpos.y<q.y+1.35
      && !blocked(q.x,q.z,b.wpos.x,b.wpos.z,q.y+.82)) {
      q.stage='settle'; b.vel.set(0,0,0); b.approvedV.set(0,0,0);
    }
  }
  // Track the swimmer horizontally, but target the air, not the diver.
  if (!preview && b.waterY != null) _want.y = Math.max(_want.y,b.waterY+WATER_CLEAR+.55);
  _to.subVectors(_want,b.wpos);
  const d = _to.length();
  const trailDrive = followTrail && !b.avoidT && !b.perch;
  _to.multiplyScalar(Math.min(speed,d*(trailDrive ? 5.0 : 1.55))/Math.max(.001,d));
  if (!followTrail && !catchup && b.launch===0 && b.avoidT===0 && ownerSpeed<1.15 && b.mode==='hover') {
    _to.x += Math.sin(b.t*2)*.25; _to.z += Math.cos(b.t*1.7)*.25; _to.y += Math.sin(b.t*3)*.32;
  }
  const dx = b.wpos.x-_me.x, dz = b.wpos.z-_me.z, dh = Math.hypot(dx,dz);
  if (dh < A.clear+1.06 && b.wpos.y < _me.y+3.25) {
    // Move out and up, not through the head. At the center prioritize climb.
    const repel = clamp((A.clear+1.06-dh)*2.3,0,4);
    _to.x += dx/Math.max(.01,dh)*repel; _to.z += dz/Math.max(.01,dh)*repel;
    _to.y = Math.max(_to.y,repel*.85);
  }
  _to.y = clamp(_to.y,-2.5,3.75); _to.clampLength(0,A.sprint);
  b.vel.lerp(_to,ease(dt,trailDrive ? 4.4 : A.turn));
  // Finish the previous approved segment before sampling the next one.
  // At uneven frame rates discarding the remainder causes a regular hitch.
  let travel=dt;
  if(!preview && b.avoidIn>0){
    const used=Math.min(travel,b.avoidIn);
    b.wpos.addScaledVector(b.approvedV,used);
    b.avoidIn-=used;travel-=used;
  }
  if (preview || travel>1e-7) {
    const step = preview ? dt : .1, nx=b.wpos.x+b.vel.x*step, nz=b.wpos.z+b.vel.z*step;
    b.avoidIn = step;
    if (!preview) {
      const hit = blocked(nx,nz,b.wpos.x,b.wpos.z,b.wpos.y);
      // Never integrate the velocity for a rejected step, even on the frame
      // detecting it. Only traverse the last approved vector for this interval.
      if (hit) {
        b.approvedV.set(0,0,0); b.vel.x *= .30; b.vel.z *= .30;
        b.vel.y = Math.max(.8,b.vel.y);
        if (b.avoidT <= .15) { b.avoidSide *= -1; b.avoidT = .64; }
      } else {
        b.approvedV.set(b.vel.x,0,b.vel.z);
        b.gy = ground(nx,nz,Math.min(_me.y,b.gy));
      }
    } else b.approvedV.set(b.vel.x,0,b.vel.z);
  }
  const h = Math.hypot(b.approvedV.x,b.approvedV.z);
  if(travel>1e-7){b.wpos.addScaledVector(b.approvedV,travel);b.avoidIn=Math.max(0,b.avoidIn-travel);}
  b.wpos.y = Math.max(b.wpos.y + b.vel.y*dt,(b.gy ?? _me.y-1)+1.1,_me.y+.80);
  if (Math.hypot(b.wpos.x-_me.x,b.wpos.z-_me.z)<A.clear) {
    b.wpos.y = Math.max(b.wpos.y,_me.y+clamp(b.h*1.65,2.8,3.8));
  }
  // Probe the reached point rather than owner altitude or look-ahead.
  b.waterY = preview ? null : waterHeight(b.wpos.x,b.wpos.z);
  if (b.waterY !== null && b.wpos.y < b.waterY+WATER_CLEAR) {
    b.wpos.y = b.waterY+WATER_CLEAR;
    b.vel.y = Math.max(0,b.vel.y);
  }
  const desiredYaw = h > .20 ? Math.atan2(b.approvedV.x,b.approvedV.z) : (ownerSpeed<.6 && b.mode==='hover' ? Math.atan2(-dx,-dz) : b.heading);
  const turn = clamp(angleBetween(desiredYaw,b.heading)*ease(dt,5.2),-dt*2.85,dt*2.85);
  b.heading += turn;
  b.bank += (clamp(-turn/Math.max(dt,.001)*.42,-.65,.65) - b.bank)*ease(dt,6.2);
  const pitch = clamp(-Math.atan2(b.vel.y,Math.max(.85,h))*.62,-.44,.36);
  b.pitch += (pitch-b.pitch)*ease(dt,6);
  b.drive += (clamp(h/4.4,0,1)-b.drive)*ease(dt,5.3);
  b.brake += ((b.perch?.stage==='approach' ? clamp(1-d/2,0,1):0)-b.brake)*ease(dt,5);
  // Re-engage the primaries between glides even during an uninterrupted sprint.
  const coast = Math.sin(b.t*2.08+b.phase)+.35*Math.sin(b.t*.87+b.phase) > -.36;
  const steady = coast && b.brake<.05 && (b.vel.y < -.48 || (Math.abs(turn)<dt*.35 && h>3.25)) && !b.launch && !b.avoidT && (followTrail || b.mode!=='hover');
  b.glide += ((steady ? 1:0)-b.glide)*ease(dt,steady ? 2.2:4.8);
  b.flapPhase = (b.flapPhase + dt*(17+6*clamp(b.vel.y/3.2,0,1)+4*clamp(.8-h,0,1)+1.2*Math.sin(b.t*2.4+b.phase)+b.launch*4)) % (Math.PI*2);
  presentParrot(p,b,camera,preview,false);
}
function presentParrot(p,b,camera,preview,fold) {
  const parent = b.bird.parent || p.root; parent.updateWorldMatrix(true,false);
  b.position.copy(b.wpos); parent.worldToLocal(b.position);
  if (camera && !preview) {
    if (b.wpos.distanceToSquared(camera.position)<.64) { b.bird.visible=false; return; }
    projected.copy(b.wpos).project(camera);
    if (projected.z>1 || projected.z<-1 || Math.abs(projected.x)>1.15 || Math.abs(projected.y)>1.15) { b.bird.visible=false; return; }
  }
  b.bird.visible=true; b.bird.position.copy(b.position); b.target.copy(b.position);
  const rest = fold*fold*(3-2*fold);
  const bones=b.bird.userData.flightBones;
  if (rest<1) animateParrot(b.bird,b.t,{glide:b.glide,phase:b.flapPhase,bank:b.bank,drive:b.drive,brake:b.brake,effort:.95+.18*b.launch/.85});
  if (rest>0) {
    // Blend in joint space on landing and departure. Never pop the wing tips
    // between a full stroke and a folded pose when the toes touch down.
    const from=b.from ||= Object.fromEntries(Object.keys(bones).map(k=>[k,new THREE.Quaternion()]));
    if(rest<1) for(const k in bones) from[k].copy(bones[k].quaternion);
    perchParrot(b.bird,b.t,b.phase);
    rotateBone(b.bird,'tail','x',1.27);
    for(const k of ['wing_L','wing_R'])
      if (bones[k]) bones[k].quaternion.premultiply(qa.setFromAxisAngle(b.bird.userData.flightAxes[k].x,.91));
    if(rest<1)for(const k in bones)bones[k].quaternion.slerp(from[k],1-rest);
  }
  _bq.setFromEuler(_e.set((1-rest)*b.pitch,b.heading,(1-rest)*b.bank,'YXZ'));
  parent.getWorldQuaternion(_pq).invert();
  b.bird.quaternion.copy(_pq.multiply(_bq));
}

export function parrotPreviewEl(id) {
  if (!document.getElementById('parrot-flight-style')) {
    const style = document.createElement('style'); style.id = 'parrot-flight-style';
    const frames = Array.from({ length: 12 }, (_, i) => `${i/12*100}%{background-position:${i%4/3*100}% ${Math.floor(i/4)/2*100}%}`).join('');
    style.textContent = `.pfp-parrot-preview{background-repeat:no-repeat!important;background-size:400% 300%!important;animation:parrot-atlas .30s steps(1,end) infinite}.pfp-parrot-preview.paused{animation-play-state:paused}@keyframes parrot-atlas{${frames}100%{background-position:0% 0%}}@media(prefers-reduced-motion:reduce){.pfp-parrot-preview{animation:none}}`;
    document.head.append(style);
  }
  const el = document.createElement('div'); el.className = 'ishop-sw gear real3d pfp-parrot-preview';
  const color = isFlyingParrot(id) ? id.slice(7) : 'green';
  el.style.backgroundImage = `url("${new URL('../assets/pirates/items/v7/parrot_flight_'+color+'.webp', import.meta.url).href}")`;
  el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Parrot flying with articulated wings');
  // One shared observer; removed cards are unobserved on the next render batch.
  if (typeof IntersectionObserver !== 'undefined') {
    if (!previewObserver) previewObserver = new IntersectionObserver(entries => entries.forEach(e => e.target.classList.toggle('paused', !e.isIntersecting)));
    for (const old of previewElements) if (!old.isConnected) { previewObserver.unobserve(old); previewElements.delete(old); }
    previewElements.add(el); previewObserver.observe(el);
  }
  return el;
}
let previewObserver = null;
const previewElements = new Set();

export function releaseParrotPreviews(root) {
  for (const el of previewElements) if (!el.isConnected || root?.contains(el)) {
    el.classList.add('paused'); previewObserver?.unobserve(el); previewElements.delete(el);
  }
  if (!previewElements.size) { previewObserver?.disconnect(); previewObserver = null; }
}
