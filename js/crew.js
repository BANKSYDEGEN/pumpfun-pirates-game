import { exactGunRow,beginGunPose,stampGunPose,linkLowerGunClocks,expireGunPose } from './crewGunPose.js';
import {DECK_PATROL_GLSL} from './crewPatrolMotion.js';
import { rosterLookChanges, deckhandSeed } from './shipCrewRoster.js';
import { gfxFlags } from './phoneMode.js';
import { PIRATE_STANDING_HEIGHT, deckInverseAxes, trackDeckFigure } from './crewScale.js';
import { attachNativeCrew, prewarmHiddenNativeCrew, moveCrewSeat } from './crewNativeV7.js';
import { attachAiPillyCrew } from './crewAiPilly.js';
import { recordCrewPropSpans, appendCrewPropSpan } from './crewProps.js';
import { AI_PILLY_CREW } from './features.js';
// [Raul] PUMPFUN PIRATES deck crew: small NFT-style pirates (big black / brown tricorn with the white skull, beards,
// eyewear traits, red coat / tank / tee / shirtless, the odd hook arm) manning the guns and walking the deck.
// Distant crew: one merged draw. Nearby crewNativeV7 uses shared full player meshes / instanced skeletal palettes.
// The fallback remains low-poly, vertex colours, with animation in the vertex
// shader on the shared wind clock (no per-frame JS, no skinning). Gunners recoil + ram/load when THEIR side fires
// (crewFire), walkers pace the waist with a leg/arm swing. A THREE.LOD hides the crew beyond a distance.
// Budget by quality: walkable player hulls reuse the three shore companion slots as roaming deck crew on every quality.
// Existing compact hulls and other ship tiers retain original lane/crew caps. Low uses the same merged draw budget.
import * as THREE from 'three';
import { pirateFigure } from './pirates.js';
import { crewGear, CREW_LOOK } from './crewLoadout.js';
import { applyGear, SKIN_SWATCHES, HAIR_SWATCHES, EYE_SWATCHES } from './pirateGear.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { wind } from './ships.js';
import { V4, CREW_H, crewPirateV4, crewPirateV4Dressed, crewFemale, indexSeatShape } from './crewV4.js'; // [v101] Raul's v4 pirates as the crew (baked poses, same single draw call)

let Q = 'high', PHONE = false;
export function setCrewQuality(q, phone = false) { Q = q; PHONE = phone; }
export const crewLow = () => Q === 'low' || PHONE;   // [Raul shop2 fixes] phone / Low crews wear fewer of the captain's extras (js/crewV4.js captainExtras)

const C = (h) => new THREE.Color(h);
const SKIN = [C(0xf2c9a0), C(0xe0ac7e), C(0x8a5a3c), C(0xf5f0ea)], BEARD = [C(0x1a1410), C(0xd9b25a), C(0x39ff6a), C(0x7a4a22)];
const COAT = [C(0xc4161c), C(0x2a2f3a), C(0xf2f2f2), null], HAT = [C(0x131313), C(0x5a3a22)];
// [v87] separate keys for the hat parts; on classic they look the same as before (1-step hex offsets, invisible)
const HAT_BRIM = [C(0x131314), C(0x5a3a23)], HAT_BAND = [C(0x141313), C(0x5b3a22)], SKULL = C(0xfefefe);
const PANTS = C(0x2b2018), WHITE = C(0xffffff), IRON = C(0xc9ccd2), WOOD = C(0x6a4026);
const hash = (i) => ((Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1;

// [v101] uv.x < 0 = vertex colour only (procedural parts); >= 0 = a v4 texture slot (js/crewV4.js)
const noUv = (g) => g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(-1), 2));
// [v101] a crew seat: Raul's v4 pirate (stable look per seat) once loaded, else the procedural NFT deckhand
const seat = (v, pose = 'idle') => V4 ? crewPirateV4(v, pose, { compact: true }) : pirate(v % 12, v);
// one pirate (faces +Z, feet at y=0, ~1.25 tall), parts: 0 body/head, 1/2 legs (hip pivot), 3/4 arms (shoulder pivot)
const _pc = new Map();
function pirate(v, seatId = null) {
  const r = (k) => hash(v * 7.31 + k), skin = SKIN[Math.floor(r(1) * 4)];
  let bi = Math.floor(r(2) * 4);
  if (seatId !== null && bi === 2 && hash(seatId * 8.19 + 7) >= 0.10) bi = [0, 1, 3][Math.floor(hash(seatId * 5.23 + 11) * 3)];
  const key = v * BEARD.length + bi;
  if (_pc.has(key)) return _pc.get(key);
  const beard = BEARD[bi];
  const ci = Math.floor(r(4) * 4), coat = COAT[ci] || skin, eye = Math.floor(r(5) * 6), hook = r(6) < 0.3;
  const out = [];
  const add = (g, col, part, p = [0, 0, 0], rot = [0, 0, 0], s = [1, 1, 1]) => {
    g = g.index ? g.toNonIndexed() : g;
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s)));
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const n = g.attributes.position.count, c = new Float32Array(n * 3), pa = new Float32Array(n).fill(part);
    for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aPart', new THREE.BufferAttribute(pa, 1)); noUv(g); out.push(g);
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), sph = (rad, a = 8, b = 6) => new THREE.SphereGeometry(rad, a, b), cyl = (a, b, h, s = 8, hs = 1, open = false) => new THREE.CylinderGeometry(a, b, h, s, hs, open);
  for (const sx of [1, -1]) add(box(0.13, 0.36, 0.15), skin, sx > 0 ? 1 : 2, [sx * 0.085, 0.18, 0]);
  add(box(0.36, 0.4, 0.24), skin, 0, [0, 0.55, 0]);
  add(box(0.37, 0.13, 0.25), WHITE, 0, [0, 0.39, 0]); // modest shorts, never explicit
  for (const sx of [1, -1]) add(box(0.135, 0.1, 0.16), WHITE, sx > 0 ? 1 : 2, [sx * .085, .31, 0]);
  if (crewFemale(v)) add(box(0.37, 0.13, 0.25), WHITE, 0, [0, 0.64, 0]); // female top + bottom
  for (const sx of [1, -1]) {
    const part = sx > 0 ? 3 : 4, isHook = hook && sx < 0;
    add(box(0.11, 0.3, 0.11), skin, part, [sx * 0.24, 0.58, 0]);
    if (isHook) { add(cyl(0.05, 0.06, 0.12, 6), WOOD, part, [sx * 0.24, 0.38, 0]); add(new THREE.TorusGeometry(0.06, 0.018, 4, 8, Math.PI * 1.3), IRON, part, [sx * 0.24, 0.27, 0.02], [0, Math.PI / 2, 0]); }
    else add(sph(0.065, 6, 4), skin, part, [sx * 0.24, 0.4, 0]);
  }
  add(sph(0.21, 10, 8), skin, 0, [0, 0.93, 0]); // big chibi head
  add(new THREE.SphereGeometry(0.17, 8, 6, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), beard, 0, [0, 0.92, 0.06], [0, 0, 0], [1.05, 1.1, 0.95]); // beard (lower face)
  // eyewear: 0 none, 1 3d glasses, 2 eyepatch, 3 laser, 4 sunglasses, 5 vr
  const ey = 0.97, ez = 0.19;
  if (eye === 1) { add(box(0.1, 0.07, 0.03), C(0xe8261e), 0, [-0.07, ey, ez]); add(box(0.1, 0.07, 0.03), C(0x2a6aff), 0, [0.07, ey, ez]); add(box(0.3, 0.025, 0.03), WHITE, 0, [0, ey + 0.045, ez]); }
  else if (eye === 2) { add(box(0.09, 0.08, 0.03), C(0x0b0b0b), 0, [0.07, ey, ez]); add(box(0.42, 0.02, 0.02), C(0x0b0b0b), 0, [0, ey + 0.03, 0.12], [0.4, 0, 0]); }
  else if (eye === 3) { for (const sx of [1, -1]) add(box(0.06, 0.03, 0.03), C(0xff1010), 0, [sx * 0.07, ey, ez]); add(box(0.02, 0.02, 0.5), C(0xff2a2a), 0, [0.07, ey, ez + 0.26]); }
  else if (eye === 4) add(box(0.3, 0.07, 0.03), C(0x0b0b0b), 0, [0, ey, ez]);
  else if (eye === 5) add(box(0.3, 0.12, 0.1), C(0x1d1f26), 0, [0, ey, ez - 0.02]);
  else for (const sx of [1, -1]) add(sph(0.03, 5, 4), C(r(8) < 0.5 ? 0x2a6acc : 0x5a3a1a), 0, [sx * 0.07, ey, ez - 0.01]);
  // Free/default crew are bareheaded, including the procedural fallback before bodies load.
  const g = mergeGeometries(out, false);
  out.forEach(o => o.dispose());
  // The captain's body remains unindexed until the wheel has been added.
  if (seatId !== null) indexSeatShape(g);
  _pc.set(key, g); return g;
}

const VERT = `attribute vec3 color; attribute float aPart; attribute vec3 aOrigin; attribute vec4 aInfo;
uniform vec4 uWalkFollow[3]; uniform vec4 uWalkFollowMeta;
uniform vec3 uHuman; uniform float uBodyS; uniform float uNativeCrew; uniform float uShoreAway; uniform float uT; uniform float uFireP; uniform float uFireS; uniform float uS; uniform float uHit; uniform float uHitK; uniform float uSteer; uniform float uGap; uniform float uCapOff; uniform vec4 uDk; uniform vec4 uDk2;
varying vec3 vC; varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying float vK;
#include <fog_pars_vertex>
vec3 rotX(vec3 p, vec3 pv, float a){ p -= pv; float c = cos(a), s = sin(a); return pv + vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
vec3 rotZ(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z); }
${DECK_PATROL_GLSL}
void main(){
  vK = uv.x < -0.5 ? -1.0 : floor(uv.x * 0.5); vUv = vec2(uv.x - max(vK, 0.0) * 2.0, uv.y);
  vec3 p = position, n = normal; float role = aInfo.x, sx = aInfo.y, ph = aInfo.z, span = aInfo.w;
  vec3 o = aOrigin; float yaw, leg = 0.0, arm = 0.0, lean = 0.0, bob = 0.0, look = 0.0, armB = 0.0;
  if (aPart > 5.5) { // [v95] the ship's wheel (6) + its pedestal (7), in the captain's frame: no lean / bob; the wheel turns with the helm
    // Surface and grain coordinates stay in the wood's own frame as it turns.
    vK = uv.x;
    vUv = vK < -2.5 ? vec2(p.x, p.y-.95) : vec2(uv.y, p.y+.27*p.x+.6*p.z);
    if (aPart < 6.5) { float wa = -uSteer * 2.4; vec3 pv = vec3(0.0, 0.95, 0.40); p = pv + rotZ(p - pv, wa); n = rotZ(n, wa); }
    p *= uS; vec4 mvPosition = modelViewMatrix * vec4(p + o, 1.0); vC = color; vN = normalize(normalMatrix * n); vV = -mvPosition.xyz; gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
    return;
  }
  if (role > .5 && role < 1.5 && (uShoreAway > .5 || span < 0.0)) { gl_Position = vec4(2.,2.,2.,1.); return; }
  if (uNativeCrew > .5 && aPart < 4.5) { gl_Position = vec4(2.,2.,2.,1.); return; }
  if (role > 2.5) { // [v95] CAPTAIN at the wheel, facing the bow: hands on the rim, one up / one down with the helm, body leans into the turn
    yaw = 0.0; arm = -1.28 + 0.38 * uSteer; armB = -1.28 - 0.38 * uSteer; lean = 0.06 + 0.02 * sin(uT * 1.3 + ph);
    bob = 0.012 * sin(uT * 1.9 + ph);
  } else if (role < 0.5) { // gunner beside its cannon, facing outboard
    yaw = sx * 1.5708;
    float tf = uT - (sx > 0.0 ? uFireP : uFireS) - aInfo.w * uGap; // [v97] each gunner reacts when HIS gun goes off in the ripple
    float rec = (tf >= 0.0 && tf < 0.55) ? sin(tf / 0.55 * 3.14159) : 0.0;
    float load = (tf >= 0.45 && tf < 2.6) ? sin((tf - 0.45) * 7.0) * smoothstep(2.6, 1.9, tf) : 0.0;
    lean = -0.38 * rec + 0.03 * sin(uT * 1.7 + ph);
    arm = -1.3 * rec - 0.9 * abs(load) - 0.15;
    bob = 0.015 * sin(uT * 2.1 + ph);
  } else if (role > 1.5 && role < 2.5) { // [v84] spy tower lookout: walks the platform rim, stops, faces the sea, raises the telescope and sweeps it
    float T = 10.0, tt = uT + ph * T, u = mod(tt, T), cyc = floor(tt / T);
    float th = ph * 6.2832 + (cyc + smoothstep(0.0, 4.0, u)) * 1.75; // around the rim, a different stretch every stop
    o.x += cos(th) * sx; o.z += sin(th) * sx;
    float face = smoothstep(3.9, 4.6, u) * (1.0 - smoothstep(9.2, 9.9, u));
    look = smoothstep(4.5, 5.3, u) * (1.0 - smoothstep(8.5, 9.3, u));
    yaw = mix(-th, 1.5708 - th, face) + look * 0.7 * sin((u - 5.3) * 0.95);
    float walking = smoothstep(0.0, 0.35, u) * (1.0 - smoothstep(3.6, 4.0, u)), w = sin(uT * 6.0 + ph * 6.28);
    leg = w * 0.5 * walking; arm = -w * 0.4 * walking; bob = abs(w) * 0.03 * walking;
  } else { // walker pacing fore and aft
    vec3 patrol=deckPatrol(uT,ph,span);
    o.z += patrol.x; yaw = patrol.y;
    if (uDk2.z > 0.5 && span >= 0.0) { float t = o.z < uDk.y ? 0.25 + (o.z - uDk.x) / uDk.z : 0.72 + (o.z - uDk.y) / uDk.w, q = (t - 0.47) * 2.0; o.y = uDk2.x * (0.5 + 0.5 * q * q) - uDk2.y; } // [Raul] feet on the deck sheer (ships.js hullShape top - deckDrop)
    float gaitK=span>.05?1.:0.;
    if(uWalkFollowMeta.x>.5 && sx>.5){
      vec4 follow=sx<1.5?uWalkFollow[0]:sx<2.5?uWalkFollow[1]:uWalkFollow[2];
      o=follow.xyz; yaw=follow.w; patrol.z=0.;
      gaitK=sx<1.5?uWalkFollowMeta.y:sx<2.5?uWalkFollowMeta.z:uWalkFollowMeta.w;
    }
    float w = sin((uT+patrol.z) * 7.5 + ph * 6.28)*gaitK;
    leg = w * 0.55; arm = -w * 0.5; bob = abs(w) * 0.035;
  }
  // [v87] REACTIONS. Hit: every pirate staggers (crouch, wobble, arms over the head; the lookout grabs the rail), staggered per
  // pirate, scaled by the hit size (uHitK). Fire: walkers + the lookout sometimes cheer / fist-pump after a broadside.
  float roll = 0.0, hop = 0.0;
  if (role < 0.5) { float tf0 = uT - (sx > 0.0 ? uFireP : uFireS) - aInfo.w * uGap; hop = (tf0 >= 0.0 && tf0 < 0.7) ? sin(tf0 / 0.7 * 3.14159) * 0.16 : 0.0; } // gunner hops back from the recoil
  else if (role > 2.5) { float tc = uT - max(uFireP, uFireS) - 0.25; // [v95] captain: one fist up after a broadside, the other hand stays on the wheel
    float ch = smoothstep(0.0, 0.2, tc) * (1.0 - smoothstep(1.0, 1.4, tc)); armB = mix(armB, -2.7 + 0.3 * sin(uT * 14.0), ch); bob += ch * 0.04 * abs(sin(uT * 9.0)); }
  else { float tc = uT - max(uFireP, uFireS) - 0.35 - ph * 0.3, cheer = step(0.45, fract(sin(ph * 91.7 + floor(max(uFireP, uFireS)) * 3.1) * 437.5));
    float ch = cheer * smoothstep(0.0, 0.2, tc) * (1.0 - smoothstep(1.2, 1.6, tc));
    arm = mix(arm, -2.7 + 0.35 * sin(uT * 14.0 + ph * 5.0), ch); leg *= 1.0 - ch; look *= 1.0 - ch; bob += ch * abs(sin(uT * 9.0 + ph)) * 0.08; }
  float th = uT - uHit - ph * 0.25;
  float hr = (th >= 0.0 && th < 1.4) ? uHitK * smoothstep(0.0, 0.12, th) * (1.0 - smoothstep(0.4, 1.4, th)) : 0.0;
  if (hr > 0.001) {
    roll = hr * 0.32 * sin(th * 13.0 + ph * 6.28); lean += hr * 0.3 * sin(th * 9.0 + ph * 3.0) - hr * 0.15; bob -= hr * 0.16;
    if (role > 2.5) { arm = mix(arm, -1.35, min(1.0, hr * 2.0)); armB = mix(armB, -1.35, min(1.0, hr * 2.0)); leg *= 1.0 - hr; } // [v95] captain hangs on to the wheel
    else if (role > 1.5) { look *= 1.0 - min(1.0, hr * 2.0); arm = mix(arm, -1.45, min(1.0, hr * 2.0)); leg *= 1.0 - hr; } // lookout grabs the rail
    else { arm = mix(arm, -2.9, min(1.0, hr * 1.6)); leg = mix(leg, 0.35 * sin(th * 12.0 + ph * 4.0), min(1.0, hr * 1.6)); } // arms over the head, stumbling feet
  }
  /* [v129] BANKSY "holes when walking": each limb used to swing as one rigid piece, so the hip / shoulder seam opened mid-stride.
     The swing now fades in over the joint (none at the hip / shoulder line, full a few cm below): the seam bends instead of tearing. */
  float kL = smoothstep(-0.03, 0.09, vec3(0.0, 0.36, 0.0).y - p.y), kA = smoothstep(-0.02, 0.11, vec3(0.0, 0.72, 0.0).y - p.y);
  if (aPart > 0.5 && aPart < 1.5) { p = rotX(p, vec3(0.0, 0.36, 0.0), leg * kL); n = rotX(n, vec3(0.0), leg * kL); }
  else if (aPart > 1.5 && aPart < 2.5) { p = rotX(p, vec3(0.0, 0.36, 0.0), -leg * kL); n = rotX(n, vec3(0.0), -leg * kL); }
  else if (aPart > 2.5 && aPart < 3.5) { float a = mix(arm, -2.25, look) * mix(kA, 1.0, look); p = rotX(p, vec3(0.0, 0.72, 0.0), a); n = rotX(n, vec3(0.0), a); }
  else if (aPart > 3.5 && aPart < 4.5) { float a = (role > 2.5 ? armB : mix(role < 0.5 ? arm : -arm, -1.35, look)) * mix(kA, 1.0, max(look, step(2.5, role))); p = rotX(p, vec3(0.0, 0.72, 0.0), a); n = rotX(n, vec3(0.0), a); }
  else if (aPart > 4.5) { // telescope: modelled at the eye; held in the right hand (tilted down-forward) until raised
    float ra = mix(arm, -2.25, look) + 2.25, ta = -1.47 * (1.0 - look);
    p = rotX(rotX(p, vec3(0.0, 0.92, 0.25), ta), vec3(0.0, 0.72, 0.0), ra); n = rotX(rotX(n, vec3(0.0), ta), vec3(0.0), ra); }
  if (role > 2.5) roll += -0.12 * uSteer; // [v95] the captain leans into the turn
  p.z -= hop; p = rotZ(rotX(p, vec3(0.0), lean), roll) * uBodyS * (role > 2.5 ? 1.0 : .975+.05*ph); n = rotZ(rotX(n, vec3(0.0), lean), roll);
  if (role > 2.5 && aPart < 5.5 && uCapOff > 0.5) p = vec3(0.0); // [Timothy v2] a captain-creator figure stands here: hide the placeholder body, keep the wheel
  float c = cos(yaw), si = sin(yaw);
  p = vec3(p.x * c + p.z * si, p.y + bob, -p.x * si + p.z * c) * uHuman + o; n = vec3(n.x * c + n.z * si, n.y, -n.x * si + n.z * c) / uHuman;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  vC = color; vN = normalize(normalMatrix * n); vV = -mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
// Timber coordinates are captured in bind space so the pores and inlays
// turn with the wheel. All surfaces still share the existing crew draw.
const HELM_LIGHTING = `float helmDapple(vec2 uv) {
  vec3 p = fract(uv.xyx * vec3(.1031,.11369,.13787));
  p += dot(p,p.yzx + 19.19);
  return fract((p.x+p.y)*p.z);
}
uniform sampler2D uHelmDeckMap, uHelmTrimMap;
uniform vec3 uHelmTimber, uHelmMetal;
uniform vec2 uHelmFinish;
vec3 helmAlbedo(vec3 color,vec2 grain,float surface){
  if(surface < -2.5){
    if(uHelmFinish.y<.5)return color;
    vec3 patina=texture2D(uHelmTrimMap,vec2(.52+.31*grain.x,.45+.39*grain.y)).rgb;
    float k=dot(patina,vec3(.2126,.7152,.0722));
    float trimWear=clamp(dot(color,vec3(.2126,.7152,.0722))*1.45,.40,1.02);
    return uHelmMetal*trimWear*(.71+.62*k);
  }
  if(uHelmFinish.x<.5)return color;
  // Reuse the current deck's real oak map, sampling through a plank's grain
  // instead of pasting a floorboard butt joint on the curved felloe.
  vec2 source=vec2(.33+.17*sin(2.9*grain.y),.249+.063*sin(3.4*grain.x));
  vec3 oak=texture2D(uHelmDeckMap,source).rgb;
  float v=clamp(dot(color,vec3(.2126,.7152,.0722))*3.7,.39,1.14);
  return (oak*.58+uHelmTimber*.64)*v;
}
vec3 helmLighting(vec3 albedo, vec3 N, vec3 V, vec3 L, vec2 grain, float surface) {
  bool metal = surface < -2.5;
  float coarse = length(fwidth(grain));
  float closeUp = 1.0 - smoothstep(.0018,.006,coarse);
  vec3 R=reflect(-V,N);
  float up=dot(R,viewMatrix[1].xyz);
  float sky=smoothstep(-.27,.35,up);
  float d=max(0.,dot(N,L)), nv=clamp(dot(N,V),0.,1.);
  float edge=pow(1.-nv,4.);
  float highlight=max(0.,dot(R,L));
  float glint=smoothstep(.14,.23,up)*(1.-smoothstep(.25,.42,up));
  vec3 horizon=mix(vec3(.32,.19,.11),vec3(.89,.95,1.03),sky);
  if(metal){
    // Brushed brass and aged iron. Etch eight compass points around the
    // boss in the wheel's unrotated frame, away from the recessed axle.
    float r=length(grain);
    float scratches=sin(1760.*r+sin(grain.x*84.)*.82);
    float mottling=helmDapple(floor(grain*205.));
    float old=closeUp*(.12*scratches+.19*(mottling-.5));
    float cut=0.;
    if(r<.07 && r>.022 && closeUp>0.){
      float a=atan(grain.y,grain.x);
      float star=abs(sin(4.*a));
      float w=max(.00065,coarse*.65);
      float groove=min(abs(r-.0595),abs(r-.029));
      cut=closeUp*(.69*(1.-smoothstep(.0006,.0006+w,groove))+
         .65*(1.-smoothstep(.051,.051+w,r+.031*star))*smoothstep(.030,.033,r));
    }
    vec3 brass=albedo*(1.+old)*(1.-cut);
    float shine=pow(highlight,68.)*d;
    return brass*(.34+.41*d)+brass*horizon*(.81+.47*glint)
      + (.05+.30*edge+.19*glint+1.5*shine)*mix(brass,vec3(1.),.48);
  }
  // Curved annual rings, open pores, tiny splits and hand-burnished ridges.
  float u=grain.x,v=grain.y;
  float warp=sin(9.8*v+u*5.)+.31*sin(33.*v+1.4*sin(11.*v));
  float t=534.*u+warp*2.32+.49*sin(71.*u+22.*v);
  float lines=1.-smoothstep(.95,2.7,fwidth(t));
  float early=sin(t*.31+warp*.63);
  float veins=smoothstep(.70,.99,sin(t+.42*sin(1.97*t)));
  float pores=helmDapple(floor(vec2(1330.*u+3.7*warp,61.*v)));
  float fleck=helmDapple(floor(grain*1040.));
  float value=1.+.145*early*lines+.052*lines*sin(t*1.9)
        +closeUp*(.15*(fleck-.5)+.20*(pores-.5)-.26*veins);
  vec3 wood=albedo*value*mix(vec3(1.0,.93,.84),vec3(1.07,1.12,1.16),early*.5+.5);
  float oil=.017+.022*sky+.017*glint+.08*edge+.065*pow(highlight,34.)*d;
  return wood*(.48+.79*d)+oil*horizon*(.94+.1*lines*sin(t));
}`;
const crewDyeGLSL=(name,swatches)=>`vec3 ${name}(float i){const vec3 p[${swatches.length}]=vec3[${swatches.length}](${swatches.map(s=>`vec3(${C(s[1]).toArray().map(v=>v.toFixed(9)).join(',')})`).join(',')});return p[int(clamp(floor(i*${(swatches.length-1).toFixed(1)}+.5),0.,${(swatches.length-1).toFixed(1)}))];}`;
const CREW_DYES = [crewDyeGLSL('crewSkinDye',SKIN_SWATCHES),crewDyeGLSL('crewHairDye',HAIR_SWATCHES),crewDyeGLSL('crewIrisDye',EYE_SWATCHES)].join('\n');
const FRAG = `uniform vec3 uSunV;
uniform float uCrewTint;
${CREW_DYES}
vec4 crewStripe(vec2 uv){return vec4(uv.x < .5 && fract(uv.y) >= .5 ? vec3(${C(0x222c4e).toArray().map(v=>v.toFixed(9)).join(',')}) : vec3(1.),1.);}
uniform float uDeckLight;
uniform vec3 uDeckKeyDir, uDeckKey, uDeckUp, uDeckSky, uDeckGround; varying vec3 vC; varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying float vK;
${HELM_LIGHTING}
uniform sampler2D tA0; uniform sampler2D tA1; uniform sampler2D tF0; uniform sampler2D tF1; uniform sampler2D tS; uniform sampler2D tE0; uniform sampler2D tE1;
#include <fog_pars_fragment>
void main(){ vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; /* [v122] double-sided: v5 bodies show no holes */ float d = dot(N, normalize(uSunV));
  float band = d > 0.35 ? 1.0 : (d > -0.1 ? 0.78 : 0.58);
  float rim = 1.0 - clamp(dot(N, normalize(vV)), 0.0, 1.0);
  vec3 base = vC;
  if (vK > -0.5) { // [v101] v4 body/wardrobe/alpha decals
    bool maskedBody=uCrewTint>.5 && vK>7.5 && vK<11.5;
    bool femaleBody=vK>8.5&&vK<9.5;
    bool pureMaleHair=vK>9.5&&vK<10.5;
    bool mixedMale=vK>10.5;
    bool solidBodyHair=uCrewTint>.5 && vK>6.5 && vK<7.5;
    // The old female-face sampler was redundant with the skull badge on
    // canonical V9. The stripe is exactly its prior 2x2 nearest lookup.
    // Reuse both sampler bindings for existing canonical tint textures.
    vec4 tx = solidBodyHair ? vec4(1.) : maskedBody ? (femaleBody?texture2D(tA1,vUv):texture2D(tA0,vUv))
      : vK < 0.5 ? texture2D(tA0, vUv) : vK < 1.5 ? texture2D(tA1, vUv) : vK < 2.5 ? texture2D(tF0, vUv)
      : vK < 3.5 ? (uCrewTint>.5?texture2D(tF0,vUv):texture2D(tF1,vUv))
      : vK < 4.5 ? (uCrewTint>.5?crewStripe(vUv):texture2D(tS,vUv)) : vK < 5.5 ? texture2D(tE0, vUv) : texture2D(tE1, vUv);
    if(maskedBody){
      // Same original atlas RGB, texture masks and dye equations used by
      // the native compact V9. No baked orange/red base multiplied into
      // the crew's individual complexion; eyebrows/tattoo/iris edges keep
      // their authored masks. Female solid hair is handled by its triangles.
      vec3 mask7=femaleBody?texture2D(tS,vUv).rgb:texture2D(tF1,vUv).rgb;
      float sourceLuma=dot(tx.rgb,vec3(.2126,.7152,.0722));
      if(pureMaleHair){
        // Authored pure-hair triangles cannot show a skin-coloured tear
        // or iris from a coarsened UV seam. Keep original luminance detail.
        base=crewHairDye(vC.g)*(sourceLuma/.38);
      }else{
        base=mix(tx.rgb,crewSkinDye(vC.r)*(sourceLuma/.43),mask7.r);
        if(mixedMale)base=mix(base,crewHairDye(vC.g)*(sourceLuma/.38),mask7.g);
        base=mix(base,crewIrisDye(vC.b)*max(.16,tx.b/.6),mask7.b);
      }
    }else if(solidBodyHair){base=vC;}
    else if ((vK > 1.5 && vK < 3.5) || vK > 4.5) { if (tx.a < 0.5) discard; base = tx.rgb; rim = 0.0; }
    else base = vC * tx.rgb;
    band = mix(1.0, band, 0.55); }
  vec3 col = base * band * (rim > 0.78 ? 0.25 : 1.0); // inked silhouette edge (bold-outline NFT look) without an outline mesh
  if (vK < -1.5) col = helmLighting(helmAlbedo(vC,vUv,vK), N, normalize(vV),
    normalize(uDeckLight > 0.5 ? uDeckKeyDir : uSunV), vUv, vK);
  else if (uDeckLight > 0.5) {
    // Match the near Lambert crew's irradiance and exposure. Helm hardware
    // shares this batch but retains its independent art lighting.
    vec3 fill = mix(uDeckGround, uDeckSky, dot(N, uDeckUp) * 0.5 + 0.5);
    col = base * (fill + uDeckKey * max(0.0, dot(N, uDeckKeyDir))) * 0.318309886;
    col *= rim > 0.78 ? 0.25 : 1.0;
    #ifdef TONE_MAPPING
      col = toneMapping(col);
    #endif
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
const _sun = new THREE.Vector3(0.45, 0.8, 0.35).normalize(), _sv = new THREE.Vector3();
// Main-world lights are shared by live and spectated ships. Other scenes
// (such as ship previews) keep their established independent lighting.
const deckLights = new WeakMap(), deckTarget = new THREE.Vector3();
export function bindCrewDeckLights(scene, sun, hemi) { deckLights.set(scene, { sun, hemi }); }
function updateCrewLight(uniforms, scene, camera) {
  uniforms.uSunV.value.copy(_sv.copy(_sun).transformDirection(camera.matrixWorldInverse));
  const lights = deckLights.get(scene);
  uniforms.uDeckLight.value = lights ? 1 : 0;
  if (!lights) return;
  const { sun, hemi } = lights;
  uniforms.uDeckKeyDir.value.setFromMatrixPosition(sun.matrixWorld)
    .sub(deckTarget.setFromMatrixPosition(sun.target.matrixWorld)).transformDirection(camera.matrixWorldInverse);
  uniforms.uDeckUp.value.setFromMatrixPosition(hemi.matrixWorld).transformDirection(camera.matrixWorldInverse);
  uniforms.uDeckKey.value.copy(sun.color).multiplyScalar(sun.visible ? sun.intensity : 0);
  const intensity = hemi.visible ? hemi.intensity : 0;
  uniforms.uDeckSky.value.copy(hemi.color).multiplyScalar(intensity);
  uniforms.uDeckGround.value.copy(hemi.groundColor).multiplyScalar(intensity);
}
let _stripe = null; // [v106] same 2 x 2 as js/pirateGear.js: u < .5 = sailor stripes along v, u > .5 = plain (vertex colour)
function stripeTex() { if (_stripe) return _stripe;
  _stripe = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255, 255, 255, 255, 255, 34, 44, 78, 255, 255, 255, 255, 255]), 2, 2);
  _stripe.magFilter = _stripe.minFilter = THREE.NearestFilter; _stripe.wrapT = THREE.RepeatWrapping; _stripe.colorSpace = THREE.SRGBColorSpace; _stripe.needsUpdate = true; return _stripe; }
function crewMaterial() {
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uHuman: { value: new THREE.Vector3(1,1,1) }, uBodyS: { value: PIRATE_STANDING_HEIGHT/(V4?CREW_H:1.14) }, uNativeCrew: { value: 0 }, uShoreAway: { value: 0 }, uWalkFollow:{value:Array.from({length:3},()=>new THREE.Vector4())},uWalkFollowMeta:{value:new THREE.Vector4()}, uFireP: { value: -99 }, uFireS: { value: -99 }, uHit: { value: -99 }, uHitK: { value: 0 }, uSteer: { value: 0 }, uGap: { value: 0.07 }, uCapOff: { value: 0 }, uDk: { value: new THREE.Vector4(0, 0, 1, 1) }, uDk2: { value: new THREE.Vector4(0, 0, 0, 0) }, uS: { value: 1 }, uSunV: { value: new THREE.Vector3() }, uDeckLight: { value: 0 }, uCrewTint:{ value: V4?.tintMasks?1:0 },
      uDeckKeyDir: { value: new THREE.Vector3() }, uDeckUp: { value: new THREE.Vector3() },
      uDeckKey: { value: new THREE.Color() }, uDeckSky: { value: new THREE.Color() }, uDeckGround: { value: new THREE.Color() },
      uHelmDeckMap: { value: null }, uHelmTrimMap: { value: null }, uHelmTimber: { value: new THREE.Color() },
      uHelmMetal: { value: new THREE.Color() }, uHelmFinish: { value: new THREE.Vector2() } }]),
    vertexShader: V4 ? VERT.replaceAll('vec3(0.0, 0.36, 0.0)', `vec3(0.0, ${V4.hipY.toFixed(3)}, 0.0)`).replaceAll('vec3(0.0, 0.72, 0.0)', `vec3(0.0, ${V4.shY.toFixed(3)}, 0.0)`)
      .replaceAll('vec3(0.0, 0.92, 0.25)', `vec3(0.0, ${(V4.eyeY - 0.05).toFixed(3)}, 0.25)`) : VERT, fragmentShader: FRAG, fog: true, side: THREE.DoubleSide,
  });
  if (V4) { const [a0, a1, f0, f1, e0, e1] = V4.tex;const masks=V4.tintMasks; Object.assign(m.uniforms, { tA0: { value: a0 }, tA1: { value: a1 }, tF0: { value: f0 }, tF1: { value: masks?.[0]||f1 }, tS: { value: masks?.[1]||stripeTex() }, tE0: { value: e0 || a0 }, tE1: { value: e1 || a1 } }); }
  m.uniforms.uT = wind.uTime; // shared clock: every client animates the same way
  return m;
}

// [v95] the CAPTAIN (red-coat variant 17: eyepatch, black tricorn -> recoloured per skin by dressCrew like the crew) with a
// long coat, epaulettes and a wider three-cornered brim, plus the ship's wheel (part 6, turns in the shader) on its pedestal (7).
let _cap = null;
let _capLite = null;
function captainGeo(lite = false) {
  const cached = lite ? _capLite : _cap;
  if (cached) return cached;
  const out = [V4 ? crewPirateV4(17, 'idle', { female: false, helm: true }) : pirate(17).clone()];
  const add = (g, col, part, p = [0, 0, 0], rot = [0, 0, 0], s = [1, 1, 1]) => {
    g = g.index ? g.toNonIndexed() : g;
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s)));
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1)); noUv(g); out.push(g);
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  if (!V4) { // procedural captain's coat + tricorn (the v4 captain wears Raul's outfit, like the player's)
  add(box(0.38, 0.34, 0.05), COAT[0], 0, [0, 0.26, -0.13], [0.12, 0, 0]);                       // long coat tails
  for (const sx of [1, -1]) { add(box(0.12, 0.05, 0.14), BELT, 0, [sx * 0.2, 0.76, 0]); add(box(0.04, 0.4, 0.02), BELT, 0, [sx * 0.1, 0.56, 0.125]); } // epaulettes + lapels
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + Math.PI / 3; add(box(0.3, 0.05, 0.16), HAT_BRIM[0], 0, [Math.sin(a) * 0.24, 1.13, Math.cos(a) * 0.24], [0.35, a, 0]); } } // tricorn corners, turned up
  // Radial dimensions are in the captain's frame. Keep the aft face at
  // z >= 0.35 and the handle tips within 0.54 of the existing steering pivot.
  const wy = 0.95, wz = 0.40, hub = [0, wy, wz], axle = [Math.PI/2, 0, 0];
  const oak = C(0x60311d), grip = C(0x8e502c), rim = C(0x783917);
  const bronze = C(0xbe914b), iron = C(0x68645a), heart = C(0x482718);
  const turn = (profile, n) => new THREE.LatheGeometry(profile.map(([r,y]) => new THREE.Vector2(r,y)), n);
  function fit(g, tint, part, p, rot, grain) {
    add(g, tint, part, p, rot);
    const { position, uv, color } = out[out.length-1].attributes;
    for (let i = 0; i < uv.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      const u = grain ? grain(x, y-wy, z-wz) : 0;
      uv.setXY(i, grain ? -2 : -3, u);
      // Lighter rubbed edges on the felloe and grips, darker at the joints.
      if (grain && part === 6) {
        const r = Math.hypot(x,y-wy);
        const wear = r > 0.46 ? 1.12 : r > 0.441 || (r > 0.39 && r < 0.40) ? 1.24 : r < 0.11 ? 0.78 : 1;
        color.setXYZ(i, tint.r*wear, tint.g*wear, tint.b*wear);
      }
    }
  }
  // Chamfered hardwood felloe, let-in brass fillet and through pins.
  const n = lite ? 28 : 64, sides = lite ? 6 : 12;
  const hoop = [[.39,-.018],[.398,-.026],[.442,-.026],[.45,-.018],
    [.45,.018],[.442,.026],[.398,.026],[.39,.018],[.39,-.018]];
  fit(turn(hoop,n), rim, 6, hub, axle, (x,y,z) => Math.hypot(x,y) + .38*z);
  if (!lite) fit(turn([[.428,-.025],[.431,-.028],[.436,-.028],[.438,-.025]],n), bronze, 6, hub, axle);
  // Recessed inner edge and a second thin band inside the brass fillet.
  // Insets sit above the wood, keeping the adjacent surfaces from flickering.
  if(!lite){
    fit(turn([[.396,-.024],[.398,-.0272],[.401,-.0272],[.403,-.025]],n), heart,6,hub,axle,(x,y)=>Math.hypot(x,y));
    fit(turn([[.403,-.025],[.404,-.0271],[.406,-.0271],[.407,-.025]],n), bronze,6,hub,axle);
  }
  // A single turned spindle per spoke, with a narrow waist below each grip.
  // The top handle's bright ferrule marks the midships position by touch.
  const spoke = lite ? [[.026,.06],[.016,.2],[.022,.39]] :
    [[.028,.06],[.028,.115],[.022,.12],[.02,.14],[.015,.24],[.018,.318],
     [.025,.33],[.025,.346],[.021,.352],[.021,.397]];
  const handle = [[.019,.444],[.015,.47],[.022,.501],[.02,.526],[.014,.536],[.001,.539]];
  for (let i=0; i<8; i++) {
    const a = i*Math.PI/4, s = Math.sin(a), c = Math.cos(a), rot = [0,0,a];
    const grain = (x,y,z) => x*c + y*s + z*.62 + i*.049;
    fit(turn(spoke,sides), i%2 ? oak : rim, 6, hub, rot, grain);
    fit(turn(handle,sides), grip, 6, hub, rot, grain);
    if (!lite || !i) {
      const band = i ? [[.023,.446],[.022,.458],[.016,.46]] : [[.024,.446],[.024,.474],[.016,.477]];
      fit(turn(band,sides), i ? bronze : BRASS, 6, hub, rot);
    }
    if(!lite){
      const shoulder=[[.020,.316],[.022,.319],[.022,.323],[.020,.324]];
      fit(turn(shoulder,sides),bronze,6,hub,rot);
      fit(turn([[.018,.466],[.018,.470],[.015,.472]],sides),heart,6,hub,rot,grain);
      if(!i)fit(turn([[.022,.494],[.023,.502],[.022,.509]],sides),C(0x6f2517),6,hub,rot,grain);
    }
    fit(new THREE.CylinderGeometry(.009,.007,.058,6), bronze, 6, [-.414*s, wy+.414*c, wz], axle);
  }
  // Hub, recessed iron nut and the shaft into the fixed bearing. No rotating
  // part shares the support's depth outside the spindle.
  const facets = lite ? 10 : 28;
  fit(turn([[.001,-.039],[.074,-.039],[.086,-.03],[.086,.031],[.075,.04],[.001,.04]],facets),
      oak, 6, hub, axle, (x,y) => x + y*.3);
  fit(turn([[.018,-.042],[.023,-.045],[.063,-.045],[.071,-.038]],facets), bronze, 6, hub, axle);
  fit(new THREE.CylinderGeometry(.024,.024,.019,6), iron, 6, [0, wy, wz-.04], axle);
  fit(new THREE.CylinderGeometry(.034,.034,.09,facets), iron, 6, [0, wy, wz+.075], axle);
  const block = [0,0,wz+.13], grain = (x,y,z) => x + z*.55;
  fit(box(.256,.065,.19), heart, 7, [0,.033,block[2]], undefined, grain);
  fit(turn([[.094,.062],[.087,.127],[.07,.163],[.056,.741],[.073,.786],[.074,.96]],8),
    oak, 7, block, undefined, grain);
  for (const y of [.111,.8]) {
    const r = y < .5 ? .096 : .078;
    fit(new THREE.CylinderGeometry(r,r,.022,8), bronze, 7, [0,y,block[2]]);
  }
  fit(new THREE.CylinderGeometry(.082,.082,.142,facets), iron, 7, [0,wy,block[2]], axle);
  fit(new THREE.CylinderGeometry(.055,.055,.016,facets), bronze, 7, [0,wy,wz+.059], axle);
  const merged = mergeGeometries(out, false);
  out.forEach(o => o.dispose());
  indexSeatShape(merged);
  if (lite) _capLite = merged; else _cap = merged;
  return merged;
}
// ship: buildShip group. gunSlots: [{x, y, z, sx}] gun positions on the deck (body space). deck: {z0, z1, y, x}
export function addCrew(ship, { lower = [], guns = [], walk = null, boss = false, helm = null, anchors = null, aiPilly = false, helmKit = null, transferDeckhands = false } = {}) {
  if (anchors) { // [Timothy v2] placed from the ship's crew anchors (same spots as before: gunner 0.95 inboard + 0.42 aft of its gun, captain behind the wheel)
    const s0 = boss ? 1.6 : 1.35, cap = anchors.find(a => a.role === 'captain');
    guns = anchors.filter(a => a.role === 'gunner').map(a => { const sx = a.side === 'port' ? 1 : -1; return { x: a.pos.x + sx * 0.95, y: a.pos.y, z: a.pos.z - 0.42, sx, i: a.index }; });
    helm = cap ? { x: cap.pos.x, y: cap.pos.y, z: cap.pos.z + 0.40 * s0 } : null;
  }
  // [v82] phones + LOW keep a gunner at EVERY cannon (BANKSY). Low AI Pilly
  // also gets the three clear patrol lanes via its existing compact instance batch.
  const lite = Q === 'low', med = PHONE || Q === 'medium';
  const crew = []; let k = 0;
  // [v97] one gunner at EVERY gun on every quality: each CANNONS upgrade adds a gun + its gunner on both sides (still one draw call)
  for (const g of guns) crew.push({ v: k++, o: [g.x - g.sx * 0.95, g.y, g.z + 0.42], info: [0, g.sx, hash(k * 3.3), g.i | 0] });
  const lowPillyPatrol=lite&&aiPilly&&AI_PILLY_CREW&&!transferDeckhands;
  if (walk && (!lite || transferDeckhands || lowPillyPatrol)) { const n = transferDeckhands||lowPillyPatrol ? 3 : med ? 2 : 3; for (let i = 0; i < n; i++) {
    const L = walk.lanes ? walk.lanes[i] : null; if (walk.lanes && !L) continue; // [Raul] a clear lane per walker (ships.js walkLanes): no walking through walls, masts, guns or gunners
    const v=transferDeckhands?deckhandSeed(i):k; k++;
    crew.push(L ? { v, o: [L.x, walk.y, (L.a + L.b) / 2], info: [1, transferDeckhands?i+1:0, hash(i * 5.1 + 2), L.b - L.a] }
      : { v, o: [(i % 2 ? -0.75 : 0.75), walk.y, walk.z0 + (walk.z1 - walk.z0) * 0.5], info: [1, transferDeckhands?i+1:0, hash(i * 5.1 + 2), Math.max(1, walk.z1 - walk.z0) * (0.85 - i * 0.12)] });
    if(lowPillyPatrol)crew.at(-1).nativeOnly=true;
  } }
  if (helm) crew.push({ v: 17, cap: true, o: [helm.x, helm.y, helm.z - 0.40 * (boss ? 1.6 : 1.35)], info: [3, 0, hash(helm.z * 3.7), 0] }); // [v95] captain at the wheel
  // Share the deck crew's native V8 rig, outfits, broadside clip, light,
  // and fallback batch. Append stations after the existing roster so
  // upper gunners and walkers keep their appearance and replacement IDs.
  const lowerSeats=[];
  for(const g of lower)for(const sx of [1,-1]){
    const v=64+g.i*2+(sx<0?1:0);
    lowerSeats.push({v,lower:true,pose:'cannon',o:[sx*g.gx,g.y,g.z],info:[0,sx,hash(v*3.3),g.i]});
  }
  if (!crew.length) return null;
  for (const c of crew) c.pose = c.info[0] === 0 ? 'cannon' : 'idle';
  const geo = crewGeo(crew, null, '');
  const s = boss ? 1.6 : 1.35; // chibi pirates read above the bulwark (deck to rail top is ~1.1)
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 30);
  const mat = crewMaterial(), mesh = new THREE.Mesh(geo, mat); mat.uniforms.uS.value = s;
  if (walk?.deck) { const d = walk.deck; mat.uniforms.uDk.value.set(d.zA, d.zB, d.lf, d.l); mat.uniforms.uDk2.value.set(d.depth, d.drop, 1, 0); } mesh.frustumCulled = true; mesh.userData.crewMesh = true;
  mesh.onBeforeRender = (r, sc, cam) => {
    deckInverseAxes(mesh.matrixWorld,mat.uniforms.uHuman.value);
    updateCrewLight(mat.uniforms, sc, cam);
  };
  const lod = new THREE.LOD(); lod.addLevel(mesh, 0); lod.addLevel(new THREE.Object3D(), lite || PHONE ? 80 : med ? 55 : 95); lod.userData.seats = crew; lod.userData.transferDeckhands=transferDeckhands; lod.userData.v4 = !!V4?.ready; // phones zoom out to ~120: keep your own gunners in view lod.userData.crew = true;
  // AI ships: Pilly pirate SKIN at V7 height (same seats). Player ships keep canonical V7.
  lod.userData.nativeV7 = (aiPilly && AI_PILLY_CREW) ? attachAiPillyCrew(lod,mesh,crew,crewLow()) : attachNativeCrew(lod,mesh,crew,crewLow());
  if(helmKit){helmKits.set(lod,helmKit);applyHelmFinish(lod);}
  ship.userData.crew = mat.uniforms;
  if(lowerSeats.length){
    lod.userData.lowerSeats=lowerSeats;
    lod.userData.lowerPrep={pieces:[],cursor:0,tag:null};
    // Prepared format borrows immutable cache entries; never dispose shared seat sources.
    lod.userData.dispose=()=>{lod.userData.lowerPrep.pieces.length=0;};
  }
  return lod;
}
// One V7 pirate, dressed through the same refitted gear pipeline as player pirates.
// Keep the painted hair, tattoo and eye shape; only wardrobe slots are changed.
export function createCrewRoomDisplay(spots) {
  const group = new THREE.Group(); group.name = 'hull_crew_room';
  const p = spots[0];
  const figure = pirateFigure({ height: PIRATE_STANDING_HEIGHT, low: !((gfxFlags.ultra||gfxFlags.nativeTex)&&!gfxFlags.phoneMode&&!gfxFlags.compact), bodyFromGear: true, worldLitWardrobe: true,
    gear: { ...CREW_LOOK, ...crewGear() }, clip: 'idle' });
  figure.position.set(p.x, p.y || 0, p.z); figure.rotation.y = p.yaw ?? 0; group.add(figure);trackDeckFigure(figure);
  group.userData.dressCrew = (gear, colors) => {
    if (!group.userData.disposed) return applyGear(figure, { ...CREW_LOOK, ...gear }, colors);
  };
  group.userData.dispose = () => {
    group.userData.disposed = true; figure.userData.dispose?.(); figure.removeFromParent();
  };
  return group;
}

// [v109b] the ship's crew LOD: a child of the body, or one level down when a premium PvP skin moved everything into its
// 'pvpLift' group (assets/ships/pvp/pvpKit.js liftRig). Missing it there made those skins drop your crew's clothes.
const isCrewLod = (o) => o.isLOD && o.children[0]?.userData?.crewMesh;
export function crewLodOf(body) {
  const ch = body?.children; if (!ch) return null;
  for (const o of ch) if (isCrewLod(o)) return o;
  for (const g of ch) if (!g.isLOD && g.children?.length) for (const o of g.children) if (isCrewLod(o)) return o;
  return null;
}
// Collision reads the same canonical station motion and shared clock as
// native palette instances and the merged GLSL crew. No per-seat rig, raycast,
// geometry traversal, or bounds allocation in the walking substeps.
export function deckCrewContacts(body,cabin=()=>null){
  const actor={seat:null,motion:{}}, result=[];
  let stamp,lodLast,lowLast,roomLast,upperNativeLast,lowerNativeLast,upperSeatsLast,lowerSeatsLast,capLast,awayLast,revisionLast;
  function append(seats,u,native){
    for(const seat of seats||[]){
      actor.seat=seat;
      const p=moveCrewSeat(actor,u,u.uT.value,true,native);
      if(p.hidden)continue;
      const role=seat.info[0];
      // For the merged guns, the same GLSL recoil translation moves the
      // feet back along the outboard yaw (native root stays planted).
      const age=role===0?p.at:0, hop=!native&&role===0&&age>0&&age<.7?Math.sin(age/.7*Math.PI)*.16*u.uBodyS.value*p.size:0;
      result.push({x:p.x,y:p.y,z:p.z,hopX:-Math.sin(p.yaw)*hop,hopZ:-Math.cos(p.yaw)*hop,size:p.size,role,seat});
    }
  }
  return ()=>{
    const lod=crewLodOf(body),mesh=lod?.children[0],u=mesh?.material?.uniforms;
    const lower=lod?.userData.lowerPrep?.lower,room=cabin()?.children[0];
    const lowVisible=!!lower?.visible,upperNative=!!lod?.userData.nativeV7?.group?.visible,lowerNative=!!lower?.userData.nativeV7?.group?.visible;
    const roomVisible=room?.visible&&!!room.userData.v4?room:null,cap=u?.uCapOff?.value,away=u?.uShoreAway?.value;
    const t=u?.uT?.value,us=lod?.userData.seats,ls=lod?.userData.lowerSeats;
    if(t===stamp&&lod===lodLast&&lowVisible===lowLast&&roomVisible===roomLast&&upperNative===upperNativeLast&&lowerNative===lowerNativeLast&&us===upperSeatsLast&&ls===lowerSeatsLast&&cap===capLast&&away===awayLast&&revisionLast===lod?.userData.walkRevision)return result;
    stamp=t;lodLast=lod;lowLast=lowVisible;roomLast=roomVisible;upperNativeLast=upperNative;lowerNativeLast=lowerNative;upperSeatsLast=us;lowerSeatsLast=ls;capLast=cap;awayLast=away;revisionLast=lod?.userData.walkRevision;
    result.length=0;
    if(lod?.visible&&u)append(us,u,upperNative);
    if(lowVisible){const lu=lower.children[0]?.material?.uniforms;if(lu)append(ls,lu,lowerNative);}
    if(roomVisible){const p=room.position;result.push({x:p.x,y:p.y,z:p.z,hopX:0,hopZ:0,size:1,role:'cabin',seat:null});}
    return result;
  };
}
// The kit is mounted with its current ship, not the equipped-skin global.
// Crew rebuilds and skinned ship swaps do not create extra textures/draws.
const helmKits=new WeakMap();
function applyHelmFinish(lod, skin){
  const k=helmKits.get(lod),u=lod?.children[0]?.material?.uniforms;
  if(!k||!u?.uHelmFinish)return;
  const parts=skin?.parts;
  u.uHelmDeckMap.value=k.deck;u.uHelmTrimMap.value=k.gold;
  u.uHelmTimber.value.set(parts?.deck??parts?.oak??skin?.palette?.wood??k.wood);
  u.uHelmMetal.value.set(parts?.gold??skin?.palette?.artTrim??skin?.palette?.trim??k.trim);
  u.uHelmFinish.value.set(+!!k.deck,+!!k.gold);
}
export function dressHelm(body,skin){applyHelmFinish(crewLodOf(body),skin);}
// [v106] every seat (+ lookouts) -> ONE merged geometry; chunks = the captain's baked gear (js/crewV4.js crewGearV4) or null
// Cache an indexed copy of each baked seat. Exact shared vertices, including UV/part/colour,
// use one buffer entry; triangle positions and locked traits stay unchanged. No per-frame work.
const _compactSeats = new WeakMap();
export function compactCrewSeat(source) {
  let g = _compactSeats.get(source);
  if (!g) { g = mergeVertices(source, 1e-6); _compactSeats.set(source, g); }
  return g;
}
function seatGeo(c, chunks, tag) {
  const v=c.lookV ?? c.v;
  const body = c.cap ? captainGeo(crewLow()) : chunks && V4 ? crewPirateV4Dressed(v, c.pose, chunks, tag, true) : seat(v, c.pose);
  if (c.scope) return compactLookout(body, !chunks && defaultLookout(c));
  return body.index ? body : compactCrewSeat(body);
}
// Repeat one immutable Float32 record with native bulk copies.
function repeatSeatRecord(out, record) {
  if (!out.length) return;
  out.set(record);
  for (let end = record.length; end < out.length; end *= 2) out.copyWithin(end, 0, Math.min(end, out.length - end));
}
function crewGeo(seats, chunks, tag, prepared = null) {
  const owned = [];
  try {
    // Merge only the shared vertex streams with Three. Fill the final index,
    // origins and roles directly, avoiding per-seat copies and a growable
    // JS array of every triangle index at the peak of a ship rebuild.
    let vertices = 0, corners = 0;
    // Low Pilly-only patrols render through the compact native instance batch,
    // never duplicate atlas bodies in this fallback. Preserve prepared seat indexes.
    const fallback=seats.map((c,i)=>({c,i})).filter(({c})=>!c.nativeOnly);
    const parts = fallback.map(({c,i}) => {
      const g = prepared?.[i] || seatGeo(c, chunks, tag);
      if (c.scope && g !== lookoutBase?.geometry) owned.push(g);
      vertices += g.attributes.position.count;
      corners += g.index.count;
      return { index: null, sourceIndex: g.index.array, attributes: g.attributes,
        morphAttributes: g.morphAttributes, morphTargetsRelative: g.morphTargetsRelative };
    });
    const geo = mergeGeometries(parts, false);
    const index = vertices < 65535 ? new Uint16Array(corners) : new Uint32Array(corners);
    const origins = new Float32Array(vertices * 3), roles = new Float32Array(vertices * 4);
    let start = 0, offset = 0;
    const propSpans=[];
    for (let i = 0; i < parts.length; i++) {
      const src = parts[i].sourceIndex, end = start + parts[i].attributes.position.count;
      // Only the captain wheel and lookout telescope author parts >= 4.5.
      // Seat triangles are contiguous in this concatenated index, so save
      // their spans here with no second index/vertex pass.
      const c=fallback[i].c;
      if (c.cap || c.scope) propSpans.push([offset, offset+src.length]);
      for (let j = 0; j < src.length; j++) index[offset++] = start + src[j];
      repeatSeatRecord(origins.subarray(start * 3, end * 3), c.o);
      repeatSeatRecord(roles.subarray(start * 4, end * 4), c.info);
      start = end;
    }
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    geo.setAttribute('aOrigin', new THREE.BufferAttribute(origins, 3));
    geo.setAttribute('aInfo', new THREE.BufferAttribute(roles, 4));
    recordCrewPropSpans(geo, propSpans);
    geo.userData.crewPaintSlots=(chunks?.m?.paintTex?1:0)|(chunks?.f?.paintTex?2:0);geo.userData.crewTintMask=!!V4?.tintMasks;
    return geo;
  } finally {
    // Only the just-merged lookout temporary is ours to dispose.
    owned.forEach(g => g.dispose());
  }
}
// [v106] dress one ship's crew in its captain's gear (chunks from crewGearV4; null = back to the default outfit). Rebuilds that
// ship's merged crew geometry: same material, same single draw call. Skin colours (dressCrew) are re-applied on top.
// On compact V9 the eye atlases are baked into the body texture. Reuse
// otherwise unused eye samplers for the actual alpha-masked face paint.
function bindCrewFacePaint(mat,chunks){
 if(!V4||!mat.uniforms.tE0)return;
 mat.uniforms.tE0.value=chunks?.m?.paintTex||V4.tex[4]||V4.tex[0];
 mat.uniforms.tE1.value=chunks?.f?.paintTex||V4.tex[5]||V4.tex[1];
}
export function setCrewGear(body, chunks, tag = '', prepared = null) {
  const lod = crewLodOf(body); if (!lod?.userData.seats) return false;
  if ((lod.userData.gearTag || '') === (chunks ? tag : '')) return true;
  const mesh = lod.children[0], old = mesh.geometry, geo = crewGeo(lod.userData.seats, chunks, tag, prepared);
  geo.boundingSphere = old.boundingSphere ? old.boundingSphere.clone() : new THREE.Sphere(new THREE.Vector3(0, 1, 0), 30);
  bindCrewFacePaint(mesh.material,chunks);
  mesh.geometry = geo; old.dispose(); lod.userData.gearTag = chunks ? tag : ''; lod.userData.rosterChunks=chunks;
  lod.userData.nativeV7?.setGear(chunks?.gear || null,chunks?.colors || null).catch(e=>console.warn('[crew] native wardrobe',e));
  if (lod.userData.outfit) dressCrew(body, lod.userData.outfit);
  return true;
}
// The owner wardrobe can change several times while a full ship is visible.
 // Prepare one immutable dressed seat per frame, keeping the old complete
 // uniform until the latest generation is ready. No partial geometry swap.
export async function setLocalCrewGearWhenReady(body,chunks,tag,stillCurrent=()=>true,nextFrame=()=>new Promise(r=>requestAnimationFrame(r))){
  const lod=crewLodOf(body),seats=lod?.userData.seats,mesh=lod?.children[0],parent=body?.parent;
  if(!seats||!mesh)return false;
  const snapshot=seats.map(c=>({ref:c,look:c.lookV,seed:c.v,pose:c.pose,scope:c.scope,cap:c.cap}));
  const original=mesh.geometry,parts=[];
  const valid=()=>stillCurrent()&&!body.userData?.disposed&&body.parent===parent&&crewLodOf(body)===lod&&mesh.geometry===original&&
    lod.userData.seats===seats&&seats.length===snapshot.length&&snapshot.every((x,i)=>seats[i]===x.ref&&seats[i].lookV===x.look&&seats[i].v===x.seed&&seats[i].pose===x.pose&&seats[i].scope===x.scope&&seats[i].cap===x.cap);
  let handedOff=false;
  try{
    for(let i=0;i<seats.length;i++){
      await nextFrame();if(!valid())return false;
      parts.push(seatGeo(seats[i],chunks,tag));
    }
    await nextFrame();if(!valid()||(lod.userData.gearTag||'')===(chunks?tag:''))return false;
    handedOff=true; // crewGeo owns temporary scope pieces once committing.
    return setCrewGear(body,chunks,tag,parts);
  }finally{
    if(!handedOff)for(let i=0;i<parts.length;i++)if(snapshot[i].scope&&parts[i]!==lookoutBase?.geometry)parts[i].dispose();
  }
}
export function applyShipCrewRoster(body, roster) {
  const lod=crewLodOf(body), seats=lod?.userData.seats;
  if(!seats)return false;
  const changes=rosterLookChanges(seats,roster);
  if(!changes.length)return true;
  for(const {seat,seed} of changes){if(seed===undefined)delete seat.lookV;else seat.lookV=seed;}
  const mesh=lod.children[0],old=mesh.geometry;
  const next=crewGeo(seats,lod.userData.rosterChunks,lod.userData.gearTag||'');
  next.boundingSphere=old.boundingSphere?.clone()||new THREE.Sphere(new THREE.Vector3(0,1,0),30);
  mesh.geometry=next;old.dispose();
  if(lod.userData.outfit)dressCrew(body,lod.userData.outfit);
  const native=lod.userData.nativeV7;
  native?.setGear(native.gear,native.colors).catch(e=>console.warn('[crew] roster rebuild',e));
  return true;
}
// Presentation only: the same crew slot is either ashore or on its deck.
export function setDeckCrewAway(body,away){
  const lod=crewLodOf(body);
  if(!lod?.userData.transferDeckhands)return false;
  const flag=lod.children[0]?.material?.uniforms?.uShoreAway;
  if(!flag)return false;
  flag.value=away==='patrol'?2:away?1:0;
  return true;
}
// One motion record per transfer deckhand. The fallback merged shader,
 // native palette and contact probes consume the same position and gait.
export function setDeckhandMotion(body,poses){
  const lod=crewLodOf(body),u=lod?.children[0]?.material?.uniforms;
  if(!lod?.userData.transferDeckhands||!u?.uWalkFollowMeta)return false;
  const seats=lod.userData.seats.filter(c=>c.info[0]===1&&c.info[3]>=0);
  if(seats.length!==3)return false;
  const old=u.uWalkFollowMeta.value;
  if(!poses){if(!old.x)return true;old.set(0,0,0,0);for(const c of seats)delete c.followPose;}
  else{
    for(let i=0;i<3;i++){const p=poses[i];const f=seats[i].followPose??={};f.x=p.x;f.y=p.y;f.z=p.z;f.yaw=p.yaw;f.speed=p.speed;u.uWalkFollow.value[i].set(p.x,p.y,p.z,p.yaw);}
    old.set(1, ...poses.map(p=>Math.min(1,p.speed/1.5)));
  }
  lod.userData.walkRevision=(lod.userData.walkRevision||0)+1;
  return true;
}
// The local, reusable shore rigs take over these same three patrol stations.
 // Read canonical transforms even when the batched presentation is hidden.
export function deckhandPatrols(body,out){
  const lod=crewLodOf(body),u=lod?.children[0]?.material?.uniforms;
  if(!lod?.userData.transferDeckhands||!u)return false;
  const seats=lod.userData.seats;
  const walkers=seats.filter(c=>c.info[0]===1&&c.info[3]>=0);
  if(walkers.length!==3)return false;
  for(let i=0;i<3;i++){
    const actor=out[i];actor.seat=walkers[i];
    const p=moveCrewSeat(actor,u,u.uT.value,true);
    if(p.hidden)return false;
    actor.position.set(p.x,p.y,p.z);lod.localToWorld(actor.position);
    actor.seed=actor.seat.lookV??actor.seat.v;
    actor.speed=actor.seat.followPose?.speed??(p.clip==='walk'?1.8:0);actor.size=p.size;
    actor.yaw=p.yaw+Math.atan2(lod.matrixWorld.elements[8],lod.matrixWorld.elements[10]);
  }
  return true;
}
// [Raul] move this ship's deck walkers onto new lanes ({ x, a, b } from ships.js walkLanes) in place: same geometry, same draw call.
// Seats are updated too, so later rebuilds (setCrewGear) keep the lanes. A walker without a lane is parked out of sight in the hull.
export function setWalkLanes(body, lanes) {
  const lod = crewLodOf(body); if (!lod?.userData.seats) return 0; // (also inside a premium skin's pvpLift group)
  const W = lod.userData.seats.filter(c => c.info[0] === 1); if (!W.length) return 0;
  W.forEach((c, i) => { const L = lanes[i]; c.o = L ? [L.x, c.o[1], (L.a + L.b) / 2] : [0, c.o[1] - 4, c.o[2]]; c.info[3] = L ? L.b - L.a : -1; }); // span -1: parked (no deck follow)
  const geo = lod.children[0].geometry, O = geo.attributes.aOrigin, I = geo.attributes.aInfo;
  for (let v = 0; v < I.count; v++) { if (I.getX(v) !== 1) continue; const ph = I.getZ(v), c = W.find(w => Math.abs(w.info[2] - ph) < 1e-5); if (c) { O.setXYZ(v, c.o[0], c.o[1], c.o[2]); I.setW(v, c.info[3]); } }
  O.needsUpdate = I.needsUpdate = true; return W.length;
}
// [v112] Raul: main.js gives the v4 crew bake 8 s; on a slow phone the first ships are built before it lands and kept the procedural
// crew forever. When initCrewV4 resolves late, every crew mesh built without it is rebuilt here: new v4 geometry + a v4-pivot shader
// (same uniforms object, so ship.userData.crew / fire / hit anims keep working), still one draw call. Gear re-dress follows (crewGear.js).
export function rebakeCrewV4(root) {
  if (!V4 || !root) return 0; const lods = [];
  root.traverse((o) => { if (o.isLOD && o.userData.seats && !o.userData.v4) lods.push(o); });
  if (!lods.length) return 0;
  _scope = null; lookoutBase = null;
  // A ship can exist before V7 finishes loading. Do not retain its cached procedural helm pirate.
  _cap?.dispose(); _cap = null;
  _capLite?.dispose(); _capLite = null;
  for (const lod of lods) {
    const mesh = lod.children[0]; if (!mesh?.isMesh) continue; const om = mesh.material, nm = crewMaterial();
    // Retain live pose/light bindings and add the atlas samplers that the
    // early procedural material did not have. Keep the object identity too.
    for (const [key, uniform] of Object.entries(nm.uniforms)) om.uniforms[key] ??= uniform;
    om.uniforms.uBodyS.value = nm.uniforms.uBodyS.value;om.uniforms.uCrewTint.value=nm.uniforms.uCrewTint.value;
    om.vertexShader = nm.vertexShader; om.needsUpdate = true;
    nm.dispose();
    const old = mesh.geometry, geo = crewGeo(lod.userData.seats, null, ''); geo.boundingSphere = old.boundingSphere ? old.boundingSphere.clone() : new THREE.Sphere(new THREE.Vector3(0, 1, 0), 30);
    mesh.geometry = geo; old.dispose(); lod.userData.gearTag = ''; lod.userData.v4 = true;
    if (lod.userData.outfit) dressCrew(lod.parent, lod.userData.outfit);
  }
  return lods.length;
}
export const crewGearTag = (body) => { const lod = crewLodOf(body); return lod?.userData.seats ? (lod.userData.gearTag || '') : null; };
// [v84] the SPY TOWER lookout: one more pirate with a brass telescope, merged into the ship's existing crew mesh (no extra
// draw call; same LOD cull distance as the deck crew, on every quality incl. Low). `at` = { x, y, z } platform centre on the
// floor (body space), r = patrol radius, size = pirate height scale (crew are 1.35).
const BRASS = C(0xd9b25a), DARK = C(0x2a1a0e);
let _scope = null;
function scopeGeo() {
  if (_scope) return _scope;
  const out = [], seg = 6, add = (g, col, pos) => {
    g = g.toNonIndexed(); g.rotateX(Math.PI / 2); g.translate(...pos);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(5), 1)); noUv(g); out.push(g);
  };
  const x = 0.13, y = V4 ? V4.eyeY : 0.97; // at the right eye, pointing out along +Z
  add(new THREE.CylinderGeometry(0.035, 0.035, 0.08, seg), DARK, [x, y, 0.22]);   // eyepiece
  add(new THREE.CylinderGeometry(0.045, 0.045, 0.2, seg), BRASS, [x, y, 0.36]);   // draw tube
  add(new THREE.CylinderGeometry(0.06, 0.055, 0.24, seg), BRASS, [x, y, 0.57]);  // barrel
  add(new THREE.CylinderGeometry(0.07, 0.07, 0.05, seg), DARK, [x, y, 0.7]);     // objective ring
  _scope = mergeGeometries(out, false); out.forEach(o => o.dispose()); return _scope;
}
// Default lookouts share an immutable body/scope pair, not their mounted mesh.
let lookoutBase = null;
function defaultLookout(c) { return c.v === 5 && c.lookV === undefined && c.pose === 'idle'; }
function compactLookout(body, reuse) {
  const scope = scopeGeo();
  // V7 seats share the pose index, while the default lookout always has
  // the same paint seed. The scope has a distinct part ID, so no seam weld.
  const key = body.index || body;
  if (reuse && lookoutBase?.key === key && lookoutBase.scope === scope) return lookoutBase.geometry;
  const geometry = mergeGeometries([body.index ? body : compactCrewSeat(body), compactCrewSeat(scope)], false);
  if (reuse) lookoutBase = { key, scope, geometry };
  return geometry;
}
// Append a lookout to an already merged deck without rebuilding its
// existing index through a growable JS Number array. Keep Three's exact
// attribute/morph merge and original index-width rule; nonstandard index
// representations use the unmodified generic path.
export function mergeCrewLookout(old, seatGeometry) {
  const a=old.index,b=seatGeometry.index,base=old.attributes.position?.count;
  const regular=i=>i?.isBufferAttribute&&!i.normalized&&i.itemSize===1&&
    i.getX===THREE.BufferAttribute.prototype.getX&&i.array&&i.count===i.array.length&&
    (i.array.constructor===Uint16Array||i.array.constructor===Uint32Array);
  // Small starter append timing was mixed; retain the original route
  // below 500k combined indices while the large ships avoid JS array churn.
  if(!regular(a)||!regular(b)||!Number.isSafeInteger(base)||base<0||a.count+b.count<500000)
    return mergeGeometries([old,seatGeometry],false);
  const withoutIndex=g=>({index:null,attributes:g.attributes,morphAttributes:g.morphAttributes,morphTargetsRelative:g.morphTargetsRelative});
  const geo=mergeGeometries([withoutIndex(old),withoutIndex(seatGeometry)],false);
  if(!geo)return geo;
  // Three arrayNeedsUint32 reserves index 65535, not just values above it.
  const src=a.array,append=b.array;
  let wide=base>=65535&&append.length>0;
  for(let i=append.length-1;!wide&&i>=0;i--)wide=base+append[i]>=65535;
  for(let i=src.length-1;!wide&&i>=0;i--)wide=src[i]>=65535;
  // Typed BufferAttribute constructors accept the required length.
  // Allocate the final index exactly once, preserving its subclass.
  const index=new (wide?THREE.Uint32BufferAttribute:THREE.Uint16BufferAttribute)(src.length+append.length,1);
  index.array.set(src);
  for(let i=0;i<append.length;i++)index.array[src.length+i]=base+append[i];
  geo.setIndex(index);
  return geo;
}
export function addLookout(ship, body, { at, r = 0.8, size = 0.9, v = 5, aiPilly = false } = {}) {
  let lod = crewLodOf(body);
  const base=compactLookout(seat(v),v===5), n=base.attributes.position.count;
  const shared=base===lookoutBase?.geometry;
  const g=shared && !lod ? base.clone() : base;
  const O = new Float32Array(n * 3), I = new Float32Array(n * 4), info = [2, r, hash(v * 9.7 + at.z), size / (lod ? lod.children[0].material.uniforms.uS.value : 1.35)];
  const origin=[at.x,at.y,at.z];
  for (let i = 0; i < n; i++) { O.set(origin, i * 3); I.set(info, i * 4); }
  const aOrigin=new THREE.BufferAttribute(O,3), aInfo=new THREE.BufferAttribute(I,4);
  const seatGeom=shared && lod
    ? {index:g.index,morphAttributes:g.morphAttributes,morphTargetsRelative:g.morphTargetsRelative,attributes:{...g.attributes,aOrigin,aInfo}}
    : g.setAttribute('aOrigin',aOrigin).setAttribute('aInfo',aInfo);
  const reach = Math.hypot(at.y, at.z) + 3, seatRec = { v, pose: 'idle', scope: true, o: origin, info };
  if (lod) { lod.userData.seats?.push(seatRec); lod.userData.nativeV7?.setGear(lod.userData.nativeV7.gear,lod.userData.nativeV7.colors).catch(e=>console.warn('[crew] native lookout',e));
    const mesh = lod.children[0], old = mesh.geometry, geo = mergeCrewLookout(old, seatGeom); if(!shared)g.dispose();
    appendCrewPropSpan(old, geo, seatGeom.index.count);
    geo.userData.crewPaintSlots=old.userData.crewPaintSlots||0;geo.userData.crewTintMask=old.userData.crewTintMask||!!V4?.tintMasks;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), Math.max(old.boundingSphere?.radius || 30, reach));
    mesh.geometry = geo; old.dispose(); return lod;
  }
  const mat = crewMaterial(), mesh = new THREE.Mesh(g, mat); mat.uniforms.uS.value = 1.35; info[3] = size / 1.35;
  g.attributes.aInfo.array.forEach((_, i, a) => { if (i % 4 === 3) a[i] = info[3]; });
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), Math.max(30, reach));g.userData.crewTintMask=!!V4?.tintMasks; mesh.userData.crewMesh = true;
  recordCrewPropSpans(g, [[0, g.index.count]]);
  mesh.onBeforeRender = (rr, sc, cam) => {
    deckInverseAxes(mesh.matrixWorld,mat.uniforms.uHuman.value);
    updateCrewLight(mat.uniforms, sc, cam);
  };
  lod = new THREE.LOD(); lod.addLevel(mesh, 0); lod.addLevel(new THREE.Object3D(), Q === 'low' || PHONE ? 80 : Q === 'medium' ? 55 : 95); lod.userData.seats = [seatRec]; lod.userData.v4 = !!V4?.ready;
  lod.userData.nativeV7 = (aiPilly && AI_PILLY_CREW) ? attachAiPillyCrew(lod,mesh,[seatRec],crewLow()) : attachNativeCrew(lod,mesh,[seatRec],crewLow()); ship.userData.crew = ship.userData.crew || mat.uniforms; body.add(lod); return lod;
}
// [v85] OUTFITS: the crew (deck gunners, walkers, spy tower lookout) dress in their ship's skin colours. The crew mesh keeps
// vertex colours, so this only rewrites that ship's colour buffer (same material, same single draw call, Low + phones too).
// Per skin: coat = [red-coat, striped-tee, white-shirt] variants, hat = [black, brown] variants, pants, accent (belt + tee band).
// 'classic' (and any skin not listed) keeps the original red coats.
const BELT = C(0x1a1208), BAND = C(0xeeeeee);
const OUTFIT = {
  parchment: { coat: [0xc9a25a, 0x7a4a22, 0xe8d3a2], hat: [0x8a5a32, 0x5a3a22], pants: 0x6a4424, accent: 0xffcd77 },
  blood:     { coat: [0x9e0c0c, 0x161616, 0xd21a1a], hat: [0x9e0c0c, 0x161616], pants: 0x2a0606, accent: 0xfa0d0d },
  midnight:  { coat: [0x1a1d22, 0x0d0d12, 0x8a96a4], hat: [0x0b0b0b, 0x2a2f3a], pants: 0x0b0806, accent: 0xb8c2cc },
  navy:      { coat: [0x1b2f6b, 0x101c44, 0xefe6cf], hat: [0x1b2f6b, 0x101c44], pants: 0xdcd2b8, accent: 0xffcd77 },
  degen:     { coat: [0x1f6b37, 0x0f2a18, 0x4ee37a], hat: [0x1f8a44, 0x0f2a18], pants: 0x0b120d, accent: 0x4ee37a },
  ghost:     { coat: [0xbfe3d2, 0x8fbfaa, 0xeef8f2], hat: [0xa8d8c4, 0x6f9488], pants: 0x6f9488, accent: 0x7dffa8 },
  golden:    { coat: [0xffc94a, 0xc9a25a, 0xffe6a8], hat: [0xe0a81e, 0xb8860b], pants: 0x7a5a1a, accent: 0xfff1b8 },
  seagreen:  { coat: [0x2ec4a0, 0x0f3a2c, 0x9ff0d8], hat: [0x22a888, 0x0f3a2c], pants: 0x123326, accent: 0x5cf2c4 },
  kraken:    { coat: [0x5a2a8a, 0x1a0f2a, 0x3fb59a], hat: [0x6a2fa0, 0x1a0f2a], pants: 0x14302a, accent: 0x3fb59a },
  storm:     { coat: [0x5a6470, 0x2a3038, 0xe8eef5], hat: [0x4a5868, 0x2a3038], pants: 0x2a3a52, accent: 0x8fd4ff },
  coral:     { coat: [0xff7a5c, 0x1f6b5a, 0xffc2a8], hat: [0xe8604a, 0x1f4a40], pants: 0x1f4a40, accent: 0xffd2a0 },
  admiral:   { coat: [0x14234f, 0xf4f4f4, 0xffffff], hat: [0x14234f, 0xf4f4f4], pants: 0xf2f2f2, accent: 0xffcd77 },
  flaming:   { coat: [0xff5a14, 0x2a0a04, 0xffb03a], hat: [0xd8360a, 0x1a0804], pants: 0x3a1206, accent: 0xffd23a },
  diamond:   { coat: [0xbfe8ff, 0x6ab8e0, 0xeefaff], hat: [0x8fd0f2, 0x4a7a9a], pants: 0x3a5a7a, accent: 0xffffff },
  // [Emerly prestige outfits] the five prestige hulls (P3..P7), colours from their own materials (assets/ships/pvp/newShips/*.js)
  opal:      { coat: [0xd8d2ee, 0x6a6490, 0xf4f0ff], hat: [0x9a6ad8, 0x3a2a6a], pants: 0x6a6490, accent: 0xffd27a },
  leviathan: { coat: [0x1f8a7c, 0x0f2a28, 0x8ac8b0], hat: [0x0f4a42, 0x0a1c1a], pants: 0x0f2a28, accent: 0x6affd8 },
  celestial: { coat: [0x3a2a8a, 0x10123a, 0xe8eeff], hat: [0x2a2a6a, 0x0a0c2a], pants: 0x10123a, accent: 0xffcd77 },
  sunking:   { coat: [0xfaf2de, 0xd89a20, 0xfff8ea], hat: [0xffc23a, 0x8a4a08], pants: 0x8a6a2a, accent: 0xffa010 },
  poseidon:  { coat: [0x1a6aa8, 0x0a2a4a, 0xbff4ff], hat: [0x0f3a6a, 0x06182a], pants: 0x0a2a4a, accent: 0xffc23a },
};
// [v87] HATS per skin: [crown, brim, band] for the black-hat and brown-hat variants + the skull badge colour.
// (The crew shader now ends with <colorspace_fragment>: without it, phones / Low / Medium (no post-processing OutputPass)
// showed the linear vertex colours raw, so every palette colour came out far darker: coral hats read red, gold brown,
// navy black. Desktop High was already right; now every quality shows the same colours.)
const HATS = {
  parchment: { a: [0xd8b47a, 0xb8925a, 0x5a3a22], b: [0x8a5e36, 0x6e4a2a, 0xe8d3a2], skull: 0xfff4dc },
  blood:     { a: [0xa81414, 0x7a0c0c, 0x111111], b: [0x1e1e1e, 0x141414, 0xe01e1e], skull: 0xffffff },
  midnight:  { a: [0x3a4258, 0x2a3044, 0xc8d2dc], b: [0x23283a, 0x181c2a, 0x8a9ab0], skull: 0xdfe6ee },
  navy:      { a: [0x2c4ca8, 0x1f3a86, 0xffcd77], b: [0x1d3270, 0x15265a, 0xefe6cf], skull: 0xffffff },
  degen:     { a: [0x36d468, 0x22a04c, 0x0b120d], b: [0x186a32, 0x104a22, 0x4ee37a], skull: 0xffffff },
  ghost:     { a: [0xe6f8ee, 0xc8eadb, 0x5ad88a], b: [0xbfe0d2, 0xa2cbba, 0xeef8f2], skull: 0x2a4a3e },
  golden:    { a: [0xffc414, 0xe09a00, 0x6a3c08], b: [0xf0b000, 0xc88a00, 0xfff1b8], skull: 0x3a2408 },
  seagreen:  { a: [0x44e6bf, 0x26b892, 0x0f3a2c], b: [0x1d7a60, 0x145a46, 0x9ff0d8], skull: 0xffffff },
  kraken:    { a: [0x3fc4a2, 0x2a967a, 0x7a3ab8], b: [0x22806a, 0x175a4a, 0xa66ae0], skull: 0xffffff },
  storm:     { a: [0x9aa8b8, 0x7a8898, 0x8fd4ff], b: [0x56667a, 0x404c5c, 0xe8eef5], skull: 0xffffff },
  coral:     { a: [0xffa98a, 0xff9070, 0x1f7a68], b: [0xffc8b0, 0xffb294, 0x2a9a84], skull: 0x1f4a40 },
  admiral:   { a: [0x22387e, 0x182a62, 0xffcc33], b: [0x1a2c66, 0x122050, 0xffd700], skull: 0xffffff },
  flaming:   { a: [0xff6a1a, 0xffb020, 0x8a1a04], b: [0xff4410, 0xff8c14, 0xffd23a], skull: 0xfff2c0 },
  diamond:   { a: [0xdaf6ff, 0xaee4ff, 0x4aa8e0], b: [0xa2dcfa, 0x82c8f0, 0xffffff], skull: 0x2a5a7a },
  opal:      { a: [0xe6e0ff, 0xc8bfe8, 0xffd27a], b: [0x9a6ad8, 0x7a4ab8, 0x8ae6ff], skull: 0x3a2a6a },
  leviathan: { a: [0x1f6a60, 0x0f4a42, 0x3fe0c0], b: [0x0f2a28, 0x0a1c1a, 0x6aa898], skull: 0x9affe8 },
  celestial: { a: [0x4a3a9a, 0x34347a, 0xffcd77], b: [0x1a1a5a, 0x10123a, 0xffe8b0], skull: 0xfff0b0 },
  sunking:   { a: [0xfff2c0, 0xe8dcc0, 0xffc23a], b: [0xffc23a, 0xd89a20, 0xfff2c0], skull: 0x8a4a08 },
  poseidon:  { a: [0x2a6aa8, 0x1a5a9a, 0xffc23a], b: [0x0f3a6a, 0x0a2a4a, 0x30c8ff], skull: 0xffffff },
};
// Match the original 12-bit rounded colour triplets exactly. The packed
// 36-bit integer is collision-free in the usual colour range; unusual
// HDR/out-of-range values keep their original string key.
const _key = (r, g, b) => {
  r=Math.round(r*4095);g=Math.round(g*4095);b=Math.round(b*4095);
  return r>=0&&r<=4095&&g>=0&&g<=4095&&b>=0&&b<=4095 ? (r*4096+g)*4096+b : `${r},${g},${b}`;
};
const _maps = new Map();
function outfitMap(id) {
  if (_maps.has(id)) return _maps.get(id);
  const o = OUTFIT[id]; let m = null;
  if (o) { m = new Map(); const put = (from, hex) => { if (from) m.set(_key(from.r, from.g, from.b), C(hex)); };
    COAT.forEach((c, i) => put(c, o.coat[i])); HAT.forEach((c, i) => put(c, o.hat[i])); put(PANTS, o.pants); put(BELT, o.accent); put(BAND, o.accent);
    const h = HATS[id]; if (h) { const hp = (from, hex) => m.set(_key(from.r, from.g, from.b), C(hex));
      [h.a, h.b].forEach((v, i) => { hp(HAT[i], v[0]); hp(HAT_BRIM[i], v[1]); hp(HAT_BAND[i], v[2]); }); hp(SKULL, h.skull); } }
  _maps.set(id, m); return m;
}
export const outfitIds = () => Object.keys(OUTFIT);
// recolour the crew of one built ship (body = ship.userData.body or the ship). Always maps from the ORIGINAL colours, so it is safe to re-run.
export function dressCrew(body, skinId) {
  const lod = crewLodOf(body); if (!lod) return false;
  const geo = lod.children[0].geometry, col = geo.attributes.color; if (!col) return false;
  const a = col.array, base = geo.userData.baseColor || (geo.userData.baseColor = a.slice()), m = outfitMap(skinId);
  const tintUV=geo.userData.crewTintMask?geo.attributes.uv?.array:null;
  if (!m) a.set(base);
  else for (let i = 0; i < a.length; i += 3) { const u=tintUV?tintUV[i/3*2]:-1;const t=u>=16&&u<24?null:m.get(_key(base[i], base[i + 1], base[i + 2]));
    if (t) { a[i] = t.r; a[i + 1] = t.g; a[i + 2] = t.b; } else { a[i] = base[i]; a[i + 1] = base[i + 1]; a[i + 2] = base[i + 2]; } }
  col.needsUpdate = true; lod.userData.outfit = skinId; return true;
}
// a broadside from `side` ('port' | 'star'): that side's gun crews recoil, then ram and reload
// [v87] the ship took a hit: the crew stagger (k 0..1, bigger hit = bigger reaction; a fresh hit never shrinks a running one)
// the crew uniforms of a ship (buildShip replaces ship.userData after addCrew, so look the crew mesh up on the body)
function crewU(mesh) { const ud = mesh?.userData; if (!ud) return null; if (ud.crew?.uHit) return ud.crew;
  let cm = null; (ud.body || mesh).traverse?.(o => { if (!cm && o.userData?.crewMesh) cm = o; }); const U = cm?.material?.uniforms || null;
  if (U) ud.crew = U; return U; }
export function crewHit(mesh, k = 0.5) { const U = crewU(mesh); if (!U?.uHit) return; const t = wind.uTime.value, run = t - U.uHit.value < 0.5 ? U.uHitK.value : 0;
  U.uHit.value = t; U.uHitK.value = Math.min(1, Math.max(0.35, k, run)); }
// [v95] helm input (-1..1, ship.turn) -> the wheel + captain, smoothed (every ship: yours, AI, remote pirates)
export { crewU };
export function crewSteer(mesh, turn, dt) { const U = crewU(mesh); if (!U?.uSteer) return; expireGunPose(U,wind.uTime.value); const t = Math.max(-1, Math.min(1, -(turn || 0)));
  U.uSteer.value += (t - U.uSteer.value) * Math.min(1, dt * 6); }
export function crewFire(mesh, side, row=null) {
  const exact=exactGunRow(row),U=crewU(mesh);
  if(U){U[side==='port'?'uFireP':'uFireS'].value=wind.uTime.value;beginGunPose(U,side,exact);}
  return exact;
}
export function crewGunLaunch(mesh,side,muzzle) {
  const U=crewU(mesh);if(U)stampGunPose(U,side,muzzle,wind.uTime.value);
}

// One lower fallback station per call while the owner walks the weather deck.
export function prepareLowerGunners(body) {
  const lod=crewLodOf(body),pending=lod?.userData.lowerPrep,seats=lod?.userData.lowerSeats;
  if(!pending||!seats)return false;
  const upper=lod.userData.nativeV7,tag=lod.userData.gearTag||'',chunks=lod.userData.rosterChunks;
  if(pending.tag!==tag||pending.chunks!==chunks){
    pending.tag=tag;pending.chunks=chunks;
    pending.pieces.length=0;pending.cursor=0;
    if(pending.lower){const stage=pending.lower;stage.traverse(o=>{o.userData.dispose?.();if(o.geometry&&!o.userData.sharedGeo)o.geometry.dispose();});stage.removeFromParent();pending.lower=null;if(upper)upper.coveredBy=null;}
  }
  if(pending.lower){
    prewarmHiddenNativeCrew(pending.lower.userData.nativeV7,upper?.scene);
    return true;
  }
  if(pending.cursor<seats.length){
    // Prepare one immutable source; don't copy a vertex/index stream per seat.
    pending.pieces.push(seatGeo(seats[pending.cursor++],chunks,tag));return false;
  }
  // Use v1070's direct typed-index assembly also for the lower batch.
  const geo=crewGeo(seats,chunks,tag,pending.pieces);pending.pieces.length=0;
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1,0),30);
  const mat=crewMaterial(),upperMat=lod.children[0].material;bindCrewFacePaint(mat,chunks);
  for(const key of ['uT','uFireP','uFireS','uHit','uHitK','uGap','uS'])mat.uniforms[key]=upperMat.uniforms[key];
  linkLowerGunClocks(mat.uniforms,upperMat.uniforms);
  const mesh=new THREE.Mesh(geo,mat);
  mesh.name='owned-lower-gunners-fallback';
  mesh.onBeforeRender=(r,sc,cam)=>{deckInverseAxes(mesh.matrixWorld,mat.uniforms.uHuman.value);updateCrewLight(mat.uniforms,sc,cam);};
  const lower=new THREE.LOD();lower.name='owned-lower-gunners';lower.addLevel(mesh,0);lower.addLevel(new THREE.Object3D(),80);
  lower.visible=false;pending.lower=lower;lod.parent.add(lower);
  const pilly=upper?.kind==='ai-pilly';
  const state=pilly?attachAiPillyCrew(lower,mesh,seats,crewLow()):attachNativeCrew(lower,mesh,seats,crewLow());
  lower.userData.nativeV7=state;
  if(pilly&&state)state.fleetMotion=!!upper.fleetMotion;
  mesh.userData.dispose=()=>mat.dispose();
  if(!pilly&&upper&&state){
    upper.coveredBy=lower;
    state.setGear(upper.gear,upper.colors);
    prewarmHiddenNativeCrew(state,upper.scene);
  }
  return true;
}
export function setLowerGunnersVisible(body,visible) {
  const lower=crewLodOf(body)?.userData.lowerPrep?.lower;
  if(!lower)return false;
  lower.visible=visible;
  return true;
}
