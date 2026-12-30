import {gunPoseAge} from './crewGunPose.js';
import {deckPatrolMotion} from './crewPatrolMotion.js';
import { crewPropGeometry } from './crewProps.js';
import { PIRATE_STANDING_HEIGHT, deckStature, deckInverseAxes, compensateDeckBasis } from './crewScale.js';
// AI-ship near deck crew: Pilly as a pirate SKIN at V7 height.
// Same stations / seat move() logic as crewNativeV7 (gunners, walkers, captain, lookout).
// Evidence against true V7 skeletal retarget: V7 pirate = 13 joints (root/spine/head/arms/legs…);
// pet_pilly.glb = 6 joints (root/body/arm_R/arm_L/foot_R/foot_L) with Idle/Walk/Run/Wave only.
// So we drive a shared Pilly lookalike with Pilly's own clips, mapped from crew roles
// (idle/cannon/steer → Idle, walk → Walk). Not a pet: no follow/wander/badge/face/ownership.
// Lazy load only — never imported from onfoot/pilly.js, never in preloadList.
import * as THREE from 'three';
import {pillyUltra,makePillyV9,pillyCompactColor,applyPillyCompact} from './pillyV9.js';
import { raiderPose, LAND_PILLY_HIT_R } from './raiderMotion.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const AI_PILLY_URL = 'assets/pirates/items/v7/pet_pilly.glb';
export const AI_PILLY_H_MODEL = 1.08; // authored height (matches onfoot/pilly.js H_MODEL)
export const AI_PILLY_H_TARGET = PIRATE_STANDING_HEIGHT; // same normalize target as crewNativeV7 template()
// Extend only AI Pilly decks: retain the old cutoff for the full
// prop/crew shader, then use one compact instanced silhouette per ship.
export const pillyDeckRange = (old) => old <= 55 ? 140 : old <= 80 ? 160 : 200;
const CLIP_MAP = { idle: 'Idle', walk: 'Walk', run: 'Run', cannon: 'Idle', steer: 'Idle' };

const states = new Set(), scenes = new WeakSet();
const cameraP = new THREE.Vector3(), worldP = new THREE.Vector3();
const candidates = [], lite = [], frustum = new THREE.Frustum();
const viewMatrix = new THREE.Matrix4(), sphere = new THREE.Sphere(new THREE.Vector3(), 35);
const smooth = (a, b, v) => { const t = THREE.MathUtils.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

let _loader = null, _template = null;
function loader() {
  if (_loader) return _loader;
  _loader = new GLTFLoader();
  _loader.setMeshoptDecoder(MeshoptDecoder);
  return _loader;
}

function template() {
  if (_template) return _template;
  const progress = { phase: 'load' };
  const promise = (async () => {
    const gl = await loader().loadAsync(new URL(AI_PILLY_URL, document.baseURI).href);
    progress.phase = 'rig';
    const root = gl.scene;
    root.name = 'ai-pilly-template';
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const h = Math.max(1e-3, box.max.y - box.min.y);
    const k = AI_PILLY_H_TARGET / h;
    const clips = Object.create(null);
    for (const a of gl.animations || []) clips[a.name] = a;
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = false;
      o.frustumCulled = false;
      if (o.material) {
        o.material = o.material.clone();
        o.material.side = THREE.FrontSide;
      }
    });
    progress.phase = 'done';
    return { root, clips, k, y0: box.min.y, source: AI_PILLY_URL, triangles: estimateTris(root), lite: bakeLite(root), liteLow: bakeLite(root, 16) };
  })().catch((e) => { _template = null; throw e; });
  promise.progress = progress;
  _template = promise;
  return promise;
}

// [all tiers] BANKSY 11/30 "enemy ships have pilly crew at every graphic level": every AI ship that is not one of the
// 1-2 nearest skinned ships shows Pilly too, as ONE static InstancedMesh per ship (rest pose baked once, vertex colours,
// one shared Lambert material, no skinning / mixers / textures / shadows). Same seats + move() as the skinned crew.
let LITE_MAT = null;
function bakeLite(root, cells = 0, bound = true) {
  const pos = [], nrm = [], col = [], idx = [];
  // cells > 0: vertex-clustering decimation (one O(n) pass, per material so eyes/mouth survive) for LOW / phones
  const box = new THREE.Box3().setFromObject(root), cell = cells ? Math.max(1e-4, (box.max.y - box.min.y) / cells) : 0, map = new Map();
  let mi = 0;
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(), dye = new THREE.Color();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal;
    const material = Array.isArray(o.material) ? o.material[0] : o.material, c = material?.color || new THREE.Color(1, 1, 1);
    nm.getNormalMatrix(o.matrixWorld); mi++;
    const remap = new Array(P.count);
    for (let i = 0; i < P.count; i++) {
      // The packed GLB's raw position accessor is in quantized bind coordinates.
      // getVertexPosition applies the skin's bind transform (including dequantization)
      // before we copy into a mesh that will never run the skinning shader.
      if (bound && o.isSkinnedMesh) o.getVertexPosition(i, v);
      else v.fromBufferAttribute(P, i);
      v.applyMatrix4(o.matrixWorld);
      if (cell) {
        const key = mi + ':' + Math.round(v.x / cell) + ',' + Math.round(v.y / cell) + ',' + Math.round(v.z / cell);
        const hit = map.get(key);
        if (hit !== undefined) { remap[i] = hit; continue; }
        map.set(key, remap[i] = pos.length / 3);
      } else remap[i] = pos.length / 3;
      pos.push(v.x, v.y, v.z);
      pillyCompactColor(material?.name, (v.y-box.min.y)/Math.max(.0001,box.max.y-box.min.y),dye.copy(c));
      if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nrm.push(v.x, v.y, v.z); } else nrm.push(0, 1, 0);
      col.push(dye.r, dye.g, dye.b);
    }
    const n = g.index ? g.index.count : P.count, at = (i) => remap[g.index ? g.index.getX(i) : i];
    for (let i = 0; i + 2 < n; i += 3) {
      const a = at(i), b = at(i + 1), c2 = at(i + 2);
      if (a !== b && b !== c2 && a !== c2) idx.push(a, b, c2);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.userData.pillyVisual='compact-palette';
  geo.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  return { geo, mat: LITE_MAT || (LITE_MAT = new THREE.MeshLambertMaterial({ vertexColors: true })), tris: idx.length / 3 };
}

export { bakeLite as bakeAiPillyRestPose };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const deckInverse=new THREE.Vector3();
const liteLean=new THREE.Euler();
function updateLite(state, t, patrolOnly=false) {
  const far = state.far, T = state.T, u = state.mesh.material.uniforms;
  deckInverseAxes(far.matrixWorld,deckInverse);
  let j=0;
  for (let i = 0; i < state.seats.length; i++) {
    if(patrolOnly&&!state.seats[i].nativeOnly)continue;
    const p = move({ seat: state.seats[i], motion: state.liteMotion[i] || (state.liteMotion[i] = {}) }, u, t, state.fleetMotion);
    const k = p.hidden ? 1e-7 : T.k * p.size;
    const bob = p.clip === 'walk' ? Math.abs(Math.sin((t+(p.patrolClock||0)) * 7 + i)) * 0.08 : Math.sin(t * 2 + i) * 0.015;
    _p.set(p.x, p.y + (bob - T.y0 * k)*deckInverse.y, p.z); _q.setFromAxisAngle(_up, p.yaw); _s.setScalar(k);
    if(p.lean||p.roll)_q.setFromEuler(liteLean.set(p.lean,p.yaw,p.roll,'YXZ'));
    far.setMatrixAt(j++, compensateDeckBasis(_m.compose(_p, _q, _s),deckInverse));
  }
  if(far.count!==j)far.count=j;
  far.instanceMatrix.needsUpdate = true;
}

function estimateTris(root) {
  let n = 0;
  root.traverse((o) => { if (o.isMesh) n += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3; });
  return n;
}

function cloneRig(root) {
  const saved = [];
  root.traverse((o) => { saved.push([o, o.userData]); o.userData = {}; });
  try { return SkeletonUtils.clone(root); }
  finally { for (const [o, data] of saved) o.userData = data; }
}

function clearNear(state) {
  for (const a of state.actors) {
    a.v9?.dispose();
    a.mixer.stopAllAction();
    a.mixer.uncacheRoot(a.root);
    a.root.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); });
    a.root.removeFromParent();
  }
  state.actors = [];
}
function createNear(state, T) {
  if (state.actors.length) return;
  state.actors = state.seats.filter(seat=>!seat.nativeOnly).map((seat) => {
    const root = cloneRig(T.root);
    root.name = 'ai-pilly-crew';
    const mixer = new THREE.AnimationMixer(root);
    state.group.add(root);
    let v9=null;
    if(pillyUltra(state.low))try{v9=makePillyV9(root,T.root,{seed:seat.info[2]});}catch(e){console.warn('[Pilly V9] retained original crew',e);}
    if(!v9)applyPillyCompact(root);
    return { seat, root, mixer, clip: '', action: null, motion: {},v9 };
  });
}
function clear(state) {
  state.mesh.visible = true;
  if (state.far) { state.far.removeFromParent(); state.far.dispose(); state.far = null; }
  if (state.props) { state.props.geometry.dispose(); state.props = null; }
  clearNear(state);
  state.group.clear();
  state.ready = false;
}

async function populate(state) {
  const ticket = ++state.ticket;
  state.error = null;
  let T;
  try { T = await template(); }
  catch (e) { state.error = String(e.stack || e); return; }
  if (state.disposed || ticket !== state.ticket) return;
  clear(state);
  // All tiers preload just the shared instanced body. Full rig clones are
  // only needed for the one/two closest visible crews, not every AI ship.
  state.T = T; state.midCrew=false;
  state.compactPatrolCount=state.low?state.seats.filter(seat=>seat.nativeOnly).length:0;
  const L = state.low ? T.liteLow : T.lite; // LOW / phones: decimated rest pose
  if (L && state.seats.length) {
    state.far = new THREE.InstancedMesh(L.geo, L.mat, state.seats.length);
    state.far.name = 'ai-pilly-lite-crew'; state.far.frustumCulled = false; state.far.visible = false;
    state.far.castShadow = state.far.receiveShadow = false; state.far.userData.sharedGeo = true;
    state.liteMotion = [];
    state.mesh.add(state.far); // child of the LOD's near level: hidden with the crew past the LOD cull distance
  }
  state.ready = true;
}

// Mirror crewNativeV7.move — same stations, yaw, clip roles; only the body look differs.
function move(actor, u, t, fleetMotion=false) {
  const c = actor.seat, [role, sx, ph, span] = c.info;
  actor.motion.patrolClock=0;
  let x = c.o[0], y = c.o[1], z = c.o[2], yaw = 0, clip = 'idle', at = t + ph * 3;
  if (role > 2.5) clip = 'steer';
  else if (role < 0.5) {
    yaw = sx * Math.PI / 2;
    const age = gunPoseAge(u,t,sx,span);
    clip = 'cannon';
    at = age >= 0 && age < 2.6 ? age : 0;
  } else if (role > 1.5) {
    const tt = t + ph * 10, v = tt % 10, cyc = Math.floor(tt / 10);
    const th = ph * Math.PI * 2 + (cyc + smooth(0, 4, v)) * 1.75;
    const face = smooth(3.9, 4.6, v) * (1 - smooth(9.2, 9.9, v));
    x += Math.cos(th) * sx; z += Math.sin(th) * sx;
    yaw = THREE.MathUtils.lerp(-th, Math.PI / 2 - th, face);
    clip = v < 4 ? 'walk' : 'idle';
  } else {
    const patrol=deckPatrolMotion(actor.motion,t,ph,span,z);
    z=patrol.z;yaw=patrol.yaw;
    if(span>.05){clip='walk';at+=patrol.patrolClock;}
    const A = u.uDk.value, B = u.uDk2.value;
    if (B.z > 0.5 && span >= 0) {
      const f = z < A.y ? 0.25 + (z - A.x) / A.z : 0.72 + (z - A.y) / A.w;
      const q = (f - 0.47) * 2;
      y = B.x * (0.5 + 0.5 * q * q) - B.y;
    }
  }
  const p = actor.motion;
  p.x = x; p.y = y; p.z = z; p.yaw = yaw; p.clip = clip; p.at = at;
  p.hidden = (c.cap && u.uCapOff.value > 0.5)||(role===1&&(span<0||u.uShoreAway?.value>.5));
  p.lean=0;p.roll=0;
  if(fleetMotion){
  // The capsule rig has no naval clips. Apply the shared ship's actual
  // recoil, ramrod, steering and hit clocks on top of its sampled idle.
  const hit=t-(u.uHit?.value??-100)-ph*.11;
  const flinch=hit>=0&&hit<.54?Math.sin(Math.PI*hit/.54)*(u.uHitK?.value||0):0;
  p.lean=-.19*flinch;p.roll=0;
  p.y-=.12*flinch;
  if(role===0){
    const kick=at<.48?Math.sin(at*Math.PI/.48):0;
    const load=at>.48&&at<2.32?Math.sin((at-.48)*Math.PI/1.84):0;
    p.x-=sx*.14*kick;p.y-=.13*load;
    p.lean+=.36*load-.23*kick;
  }else if(c.cap){
    p.roll=-.12*(u.uSteer?.value||0);
  }else if(role===2)p.lean+=.08*Math.sin(t*1.7+ph);
  }

  p.size = deckStature(role,ph);
  return p;
}

export {move as movePillyCrewSeat};

function pickClip(T, name) {
  const want = CLIP_MAP[name] || 'Idle';
  return T.clips[want] || T.clips.Idle || Object.values(T.clips)[0] || null;
}

function update(state, t, dt) {
  if (!state.ready || !state.T) return;
  const u = state.mesh.material.uniforms;
  deckInverseAxes(state.group.matrixWorld,deckInverse);
  for (const a of state.actors) {
    const p = move(a, u, t,state.fleetMotion);
    const clip = pickClip(state.T, p.clip);
    if (clip && a.clip !== p.clip) {
      a.mixer.stopAllAction();
      a.action = a.mixer.clipAction(clip);
      a.action.play();
      a.clip = p.clip;
      a.poseTime = undefined; // stopAllAction resets even when two roles share a clip
    }
    if (a.action && clip) {
      const time = p.clip === 'cannon' ? THREE.MathUtils.clamp(p.at, 0, Math.max(0, clip.duration - 0.001))
        : THREE.MathUtils.euclideanModulo(p.at, Math.max(0.001, clip.duration));
      if (a.poseTime !== time || a.poseClip !== clip) {
        a.action.time = time;
        a.mixer.update(0);
        a.poseTime = time; a.poseClip = clip;
      }
    }
    a.v9?.post(dt,p.clip);
    const k = p.hidden ? 1e-7 : state.T.k * p.size;
    a.root.position.set(p.x, p.y - state.T.y0 * k * deckInverse.y, p.z);
    a.root.rotation.set(p.lean, p.yaw, p.roll, 'YXZ');
    a.root.scale.setScalar(k);
    a.root.matrixAutoUpdate=false;
    compensateDeckBasis(a.root.matrix.compose(a.root.position,a.root.quaternion,a.root.scale),deckInverse);
    a.root.matrixWorldNeedsUpdate=true;
    a.root.visible = !p.hidden;
  }
}

function showProps(state) {
  const source = state.mesh.geometry;
  if (state.propsSource !== source || !state.props) {
    state.props?.geometry.dispose();
    state.props?.removeFromParent();
    const g = crewPropGeometry(source);
    state.props = new THREE.Mesh(g, state.mesh.material);
    state.props.name = 'crew-wheel-and-telescope';
    state.props.onBeforeRender = (...args) => state.mesh.onBeforeRender.apply(state.mesh, args);
    state.props.frustumCulled = false;
    state.propsSource = source;
    state.group.add(state.props);
  }
  state.mesh.visible = false;
}

// Three r165 propagates forced world updates even through hidden groups.
// The renderer selects the near crews and samples their poses in onBeforeRender.
// Keep the ship-relative group current for culling, then visit rig children
// exactly once, after that selection, including on the first frame back in view.
class PillyDeckGroup extends THREE.Group {
  updateMatrixWorld() { this.updateWorldMatrix(false, false); }
  updatePosedCrew() { super.updateMatrixWorld(true); }
}

function register(scene) {
  if (scenes.has(scene)) return;
  scenes.add(scene);
  const previous = scene.onBeforeRender;
  let last = 0;
  scene.onBeforeRender = function (renderer, sc, camera, ...args) {
    previous?.call(this, renderer, sc, camera, ...args);
    camera.getWorldPosition(cameraP);
    frustum.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    candidates.length = 0; lite.length = 0;
    for (const s of states) {
      if (s.disposed || s.scene !== scene) continue;
      let root = s.lod, seen = true;
      for (; root.parent; root = root.parent) if (!root.visible) seen = false;
      if (root !== scene || !seen) continue;
      s.lod.update(camera);
      s.group.getWorldPosition(worldP);
      s.distance = worldP.distanceToSquared(cameraP);
      sphere.center.copy(worldP);
      if (s.ready && s.distance < (s.low ? 24 : 36) ** 2 && frustum.intersectsSphere(sphere)) candidates.push(s);
      s.group.visible = false;
      s.mesh.material.uniforms.uNativeCrew.value = 0;
      if (s.far) s.far.visible = false;
      if (s.ready && s.far && s.mesh.visible) lite.push(s);
    }
    candidates.sort((a, b) => a.distance - b.distance);
    const now = performance.now() / 1000, dt = Math.min(0.05, Math.max(0, now - last));
    last = now;
    const limit = candidates[0]?.low ? 1 : 2;
    const selected = new Set(candidates.slice(0,limit));
    // Keep the most recent previous crews warm, including High. All other
    // full rigs can be released: absolute clip time is restored on re-entry.
    const keepWarm = {low:[],high:[]};
    for (const s of states) {
      if(s.scene!==scene||selected.has(s)||!s.actors.length)continue;
      keepWarm[s.low?'low':'high'].push(s);
    }
    for(const key of ['low','high']){
      const list=keepWarm[key];list.sort((a,b)=>(b.lastNear||0)-(a.lastNear||0));
      for(let i=key==='low'?1:2;i<list.length;i++)clearNear(list[i]);
    }
    // Same near-ship budget as canonical V7: 1 on low/phone, 2 otherwise.
    for (let i = 0; i < Math.min(candidates.length, candidates[0]?.low ? 1 : 2); i++) {
      const s = candidates[i];
      createNear(s,s.T);s.lastNear=now;
      s.group.visible = true;
      s.mesh.material.uniforms.uNativeCrew.value = 1;
      showProps(s);
      update(s, s.mesh.material.uniforms.uT.value, dt);
      // Restored Low patrols stay cheap at close range too. Reuse the existing
      // far batch for just those walkers; full gunner and captain rigs are unchanged.
      if(s.compactPatrolCount&&s.far){
        if(s.far.parent!==s.group){s.group.add(s.far);s.far.updateMatrixWorld(true);}
        s.far.geometry=s.T.liteLow.geo;s.far.visible=true;
        updateLite(s,s.mesh.material.uniforms.uT.value,true);
      }
      s.group.updatePosedCrew();
    }
    // Every other AI ship in crew range (all qualities): cheap instanced Pilly instead of the generic chibi bodies.
    for (const s of lite) {
      if (s.group.visible) continue;
      sphere.center.setFromMatrixPosition(s.lod.matrixWorld);
      if (!frustum.intersectsSphere(sphere)) continue;
      s.mesh.material.uniforms.uNativeCrew.value = 1; // hide chibi bodies; wheel / telescope props stay
      s.far.visible = true;
      // Past the previous cull distance the wheel/spyglass are subpixel.
      // Skip the original merged crew draw entirely, rather than merely
      // clipping its vertices in the shader. Keep all Pilly stations.
      const outer = s.distance >= (s.originalRange * camera.zoom) ** 2;
      if (outer) {
        if (s.far.parent !== s.outer) { s.outer.add(s.far); s.far.updateMatrixWorld(true); }
        s.mesh.visible = false;
        s.far.geometry = s.distance < (110 * camera.zoom) ** 2 ? s.T.liteLow.geo : (s.T.liteLong ||= bakeLite(s.T.root, 10)).geo;
        s.midCrew = false;
      } else {
        if (s.far.parent !== s.mesh) { s.mesh.add(s.far); s.far.updateMatrixWorld(true); }
        if (s.low) s.far.geometry = s.T.liteLow.geo;
        else {
          const farEnough = s.midCrew ? s.distance > 68**2 : s.distance > 72**2;
          s.midCrew = farEnough;
          s.far.geometry = farEnough ? (s.T.liteMid ||= bakeLite(s.T.root,40)).geo : s.T.lite.geo;
        }
      }
      updateLite(s, s.mesh.material.uniforms.uT.value);
    }
  };
}

export function attachAiPillyCrew(lod, mesh, seats, low) {
  if (typeof document === 'undefined') return null;
  const group = new PillyDeckGroup();
  group.name = 'ai-pilly-deck-crew';
  group.visible = false;
  lod.add(group);
  // Stable sibling container: moving the far batch here never changes the
  // LOD level list or mutates the ship's children during disposal.
  const outer = new THREE.Group();
  outer.name = 'ai-pilly-long-crew';
  lod.add(outer);
  const state = {
    group, outer, mesh, seats, low, actors: [], ticket: 0, ready: false, disposed: false, scene: null, T: null, error: null, kind: 'ai-pilly',
  };
  state.lod = lod;
  state.originalRange = lod.levels[1].distance;
  lod.levels[1].distance = pillyDeckRange(state.originalRange);
  lod.autoUpdate = false;
  states.add(state);
  group.userData.aiPillyState = state;
  group.userData.sharedGeo = true;
  group.userData.dispose = () => { state.disposed = true; state.ticket++; clear(state); states.delete(state); };
  const old = mesh.onBeforeRender;
  mesh.onBeforeRender = function (r, s, c, ...args) {
    old?.call(this, r, s, c, ...args);
    state.scene = s;
    register(s);
  };
  // Compatible with dressCrew / addLookout: wardrobe is a no-op look, but seats may have grown.
  state.setGear = (_gear, _colors) => {
    state.gear = _gear; state.colors = _colors;
    return populate(state).catch((e) => { state.error = String(e.stack || e); throw e; });
  };
  state.setGear().catch((e) => console.warn('[crew] AI Pilly preload failed — distant crew fallback', e));
  return state;
}

export const aiPillyCrewDiagnostics = () => ({
  template: _template ? { phase: _template.progress?.phase } : null,
  states: [...states].map((s) => ({
    error: s.error, ready: s.ready, ticket: s.ticket, disposed: s.disposed, actors: s.actors.length, kind: s.kind,
  })),
});

// [pilly-raiders] BANKSY Dec 7 2:26 AM "Make all skeleton raiders pilly" + "pilly might need rigged to sword". pet_pilly.glb has a 6-joint rig
// (root / body / arm_R / arm_L / foot_R / foot_L) and Idle / Walk / Run / Wave clips: an arm_R bone but no hand bone and no attack clip. So:
// a SWORD SOCKET on arm_R (the hand end of the stubby arm, measured from the arm's own vertices), axis-aligned to the body at rest, and the
// melee swing is a procedural chop on that socket on top of Pilly's own Walk / Run / Idle. LOW / phones: the decimated static Pilly (liteLow,
// ~3k tris, one draw) with the same sword baked on a socket group. Lazy: only loaded when a raider spawns (never preloaded, never imported
// by onfoot/pilly.js: the player Pilly companion stays off).
const SWORD_G = {};
function swordMesh(len = 0.86) {   // a cutlass in metres: blade + guard + grip, pommel at the origin, blade along +Y
  const g = new THREE.Group(); g.name = 'pilly-raider-cutlass';
  const steel = SWORD_G.steel ||= new THREE.MeshLambertMaterial({ color: 0xc9ccd2, emissive: 0x161616 });
  const brass = SWORD_G.brass ||= new THREE.MeshLambertMaterial({ color: 0xb8862b });
  const wood = SWORD_G.wood ||= new THREE.MeshLambertMaterial({ color: 0x3a2414 });
  const blade = new THREE.Mesh(SWORD_G.blade ||= new THREE.BoxGeometry(0.045, len * 0.74, 0.11), steel); blade.position.y = 0.17 + len * 0.37;
  const tip = new THREE.Mesh(SWORD_G.tip ||= new THREE.ConeGeometry(0.06, 0.14, 4), steel); tip.scale.z = 0.4; tip.position.y = 0.17 + len * 0.74 + 0.06;
  const guard = new THREE.Mesh(SWORD_G.guard ||= new THREE.BoxGeometry(0.06, 0.035, 0.24), brass); guard.position.y = 0.16;
  const grip = new THREE.Mesh(SWORD_G.grip ||= new THREE.CylinderGeometry(0.026, 0.03, 0.15, 6), wood); grip.position.y = 0.075;
  g.add(blade, tip, guard, grip); g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; } }); return g;
}
// where the sword goes: the arm_R bone (the stubby arm IS the hand: no hand bone in this rig), measured on the SKINNED rest pose; LOW maps it onto
// the static liteLow mesh by its place inside the body's box (the lite bake is the bind pose: its own box, its own scale)
function raiderFit(T) {
  if (T.raider) return T.raider;
  const root = T.root; root.updateMatrixWorld(true);
  const sb = new THREE.Box3().setFromObject(root, true);
  // Preserve the independent land-raider asset's existing bake and fit exactly.
  const lg = (T.raiderLiteLow ??= bakeLite(root, 16, false)).geo;
  if (!lg.boundingBox) lg.computeBoundingBox();
  const lb = lg.boundingBox;
  const liteHand = PATROL_HAND_R.clone().sub(sb.min).divide(sb.getSize(new THREE.Vector3()))
    .multiply(lb.getSize(new THREE.Vector3())).add(lb.min);
  return (T.raider = { sb, sh: Math.max(1e-3, sb.max.y-sb.min.y), liteHand });
}
const _hand = new THREE.Vector3();
// Measured inside the hand cap of the packed Pilly asset, beyond the arm_R
// shoulder pivot. Body points below are converted into bone-local bind space.
const PATROL_HAND_R = new THREE.Vector3(-.458,.444,.043);
const PATROL_HAND_LIFT = new THREE.Vector3(0,0,1), PATROL_HAND_FORWARD = new THREE.Vector3(0,1,0);
export const PILLY_PATROL_PROP_SCALE = .66;
export async function makePillyRaider({ low = false, height = AI_PILLY_H_TARGET, armed = false, horde = false, phase = 0, arrivalRig = false } = {}) {
  // Locomotion phase only. Actual melee swing, flinch, aim and hit clocks
  // are supplied by the encounter and must never be offset by this seed.
  const cyclePhase=Number.isFinite(phase)?((phase%1)+1)%1:0, phaseAngle=cyclePhase*Math.PI*2;
  const T = await template(), F = raiderFit(T), g = new THREE.Group(); g.name = 'pilly-raider';
  // The measured hand is the grip centre and the pivot for the cutlass.
  const socket = new THREE.Group(); socket.name = 'pilly-raider-sword-socket';
  const fitted = horde && !armed;
  const chop = new THREE.Group(); socket.add(chop);
  const sw = swordMesh(.86); sw.position.y = -.075; chop.add(sw);
  let mixer = null, actions = {}, cur = '', body = null, fit = null, swordBind = null;
  // The patrol already caps mobile to one marksman. Only that armed actor
  // uses the existing 8.6k-triangle native rig on Low so its grip can move;
  // the unarmed patrol, horde, and ship presets keep their prior budgets.
  const staticBody = low && !armed && !arrivalRig;
  if (staticBody) {
    const L = fitted ? T.liteLow : T.raiderLiteLow; if (!L.geo.boundingBox) L.geo.computeBoundingBox();
    const box = L.geo.boundingBox, k = height / Math.max(1e-3, box.max.y - box.min.y);
    const m = new THREE.Mesh(L.geo, L.mat); m.name = 'pilly-raider-lite'; m.scale.setScalar(k); m.position.y = -box.min.y * k; m.castShadow = m.receiveShadow = false; g.add(m); body = m;
    g.add(socket); body.userData.y0 = m.position.y;
    // The non-horde mobile mesh uses a different bake. Transfer the same
    // hand point by normalized box coordinates and follow its body sway.
    swordBind = fitted ? PATROL_HAND_R : F.liteHand;
  } else {
    const k = height / F.sh, root = cloneRig(T.root); root.name = 'pilly-raider-rig'; root.scale.setScalar(k); root.position.y = -F.sb.min.y * k; g.add(root); body = root; body.userData.y0 = root.position.y;
    let bone = null; root.traverse(o => { if (o.isBone && o.name === 'arm_R') bone = o; });
    mixer = new THREE.AnimationMixer(root); for (const n of ['Idle', 'Walk', 'Run']) if (T.clips[n]) actions[n] = mixer.clipAction(T.clips[n]);
    // the socket follows the arm bone's POSITION every frame (body-aligned, metres): the clips' bone rotation / scale never bend or shrink the sword
    g.add(socket); if (bone) {
      g.userData.armBone = bone;
      swordBind = (T.hordeSwordBind ||= T.root.getObjectByName('arm_R').worldToLocal(T.root.localToWorld(PATROL_HAND_R.clone())));
    } else socket.position.set(0, height * 0.42, 0);
    if (armed && bone) {
      const { musketGeo, weaponEmpty } = await import('./onfoot/swords.js');
      const prop = new THREE.Mesh(musketGeo(), SWORD_G.musket ||= new THREE.MeshLambertMaterial({ vertexColors:true }));
      prop.name = 'pilly-patrol-musket'; prop.scale.setScalar(PILLY_PATROL_PROP_SCALE); prop.castShadow = prop.receiveShadow = false;
      const hand = new THREE.Group(); hand.name = 'pilly-patrol-right-hand'; g.add(hand,prop);
      const bind = swordBind;
      fit={ hand, prop, bind, weaponEmpty, bone, base:new THREE.Quaternion(), pose:new THREE.Quaternion(),
        lift:new THREE.Quaternion(), forward:new THREE.Quaternion(), point:new THREE.Vector3(),
        fallback:new THREE.Vector3(0,-.014,.365) };
      fit.base.copy(bone.quaternion);
    }

  }
  let v9=null;
  if(mixer&&pillyUltra(low))try{v9=makePillyV9(body,T.root,{seed:(g.id%37)/37});}catch(e){console.warn('[Pilly V9] retained original raider',e);}
  if(mixer&&!v9)applyPillyCompact(body);
  g.userData.pillyRaider = true;
  const clipActions=Object.values(actions);
  let smoothTravel=null;
  const endTravelBlend=()=>{
    if(!smoothTravel)return;
    smoothTravel.a.setEffectiveWeight(1);
    smoothTravel.b.enabled=false;smoothTravel.b.setEffectiveWeight(1);
    smoothTravel=null;
  };
  const play = (n,travel) => {
    // Same-clip attack/hit takeover counts too: finish the noncombat
    // envelope before the early return so it cannot keep driving combat.
    if(!travel)endTravelBlend();
    if (!mixer || cur === n || !actions[n]) return;
    const a = actions[n], b = actions[cur];
    // A short obstruction can reverse an unfinished idle/walk blend.
    // Three's normal crossFadeFrom restarts weights from 0 and 1 even
    // when both clips are still active. Keep their actual current weights
    // and running phase only for the uninterrupted noncombat pair.
    const pair=travel&&b&&((cur==='Idle'&&n==='Walk')||(cur==='Walk'&&n==='Idle'));
    const aw=a.getEffectiveWeight(),bw=b?.getEffectiveWeight()||0;
    if(pair&&a.isScheduled()&&a.enabled&&aw>1e-5&&bw>1e-5&&Math.abs(aw+bw-1)<1e-5){
      a.stopFading();b.stopFading();
      smoothTravel={a,b,aw,bw,time:0};
      a.setEffectiveWeight(aw);b.setEffectiveWeight(bw);
      cur=n;
      return;
    }
    if(smoothTravel){
      // Leave any previous manual envelope before a different clip/state;
      // the original normal transition owns combat and other locomotion.
      endTravelBlend();
    }
    a.reset().play();
    // Each actor starts its own idle/first stride, preserving the original
    // normalized gait phase when crossfading between moving clips.
    if(b&&cur!=='Idle'&&n!=='Idle')a.time=b.time/b.getClip().duration*a.getClip().duration;
    else if(cyclePhase)a.time=cyclePhase*a.getClip().duration;
    if(b)a.crossFadeFrom(b,.14,false);
    cur = n;
  };
  // Always undo our previous frame before sampling. A Three mixer may skip
  // constant tracks, which would otherwise accumulate the procedural turn.
  const joint = (name) => {
    const bone = mixer && body.getObjectByName(name);
    return bone && { bone, base:bone.quaternion.clone() };
  };
  const arm = joint('arm_R'), free = joint('arm_L'), torso = joint('body');
  const footR=arrivalRig?joint('foot_R'):null,footL=arrivalRig?joint('foot_L'):null;
  const joints = [arm,free,torso,footR,footL].filter(Boolean), motion = {};
  const delta = new THREE.Quaternion(), angles = new THREE.Euler();
  const rotate = (part,x,y,z) => {
    if (part) part.bone.quaternion.premultiply(delta.setFromEuler(angles.set(x,y,z,'YXZ')));
  };
  let gait = 0, bodyGait = 0, stride = phaseAngle, bank = 0;
  function update(st) {
    const dt = st.dt || 0, t = st.t || 0;
    const transit=arrivalRig&&['ladder','swim'].includes(st.arrivalMotion)?st.arrivalMotion:null;
    const { coil,drive,follow,flinch } = raiderPose(motion,st.swing,st.windup,st.hitT,st.hitDuration);
    // Keep the feet on their travel rhythm while the upper body tracks
    // the victim. Weapon and arms stay attached to the measured hand.
    bank+=((st.side||0)-bank)*(1-Math.exp(-dt*12));
    const direction=st.hitSide??1, forward=st.hitForward??-1, pace=st.pace??1;
    const yaw = -.43*coil + .38*drive + .24*follow + .23*flinch*direction - .16*bank;
    const recoil=st.high?1.92:st.hitFrom==='musket'?1.55:1;
    const pitch = -.105*coil + .13*drive + .19*flinch*recoil*forward;
    const roll=.14*flinch*recoil*direction-.04*drive-.105*bank;
    if (mixer) {
      for (const j of joints) j.bone.quaternion.copy(j.base);
      play(st.moving&&!transit ? (st.chase ? 'Run' : 'Walk') : 'Idle',
        !armed&&!st.chase&&!st.swing&&!st.hitT);
      if(smoothTravel){
        const f=Math.min(1,(smoothTravel.time+=dt)/.14);
        smoothTravel.a.setEffectiveWeight(smoothTravel.aw+(1-smoothTravel.aw)*f);
        smoothTravel.b.setEffectiveWeight(smoothTravel.bw*(1-f));
        if(f===1)endTravelBlend();
      }
      // Locomotion pace changes the stride, not the blend envelope: a
      // half-step during a shoulder yield should not freeze the idle→walk
      // crossfade. Keep the mixer clock in actual frame time, but advance
      // both incoming and outgoing clip clocks at the same travel-derived
      // rate as before. Combat clocks and weapon overlays are supplied by
      // the encounter and remain independent of this blend.
      const rate=st.moving?pace:1;
      for(const a of clipActions)a.timeScale=rate;
      mixer.update(dt);
      for (const j of joints) j.base.copy(j.bone.quaternion);
      rotate(torso,pitch,yaw,roll);
      // Carry the weapon out from the body and roll the free arm back as
      // the leading shoulder drives the blade through the target.
      rotate(arm,0,.09-.36*coil+.83*drive+.27*follow,-.12-1.02*coil-.23*drive+.39*follow+.22*flinch);
      rotate(free,0,-.56*coil+.54*drive,.33*coil-.18*drive-.29*flinch);
      if(transit){
        // This authored Pilly has stub-arm and foot joints rather than
        // human elbows/knees. Add a restrained alternating transit pose
        // over its own idle clip and restore all joints on the next frame.
        const q=t*(transit==='ladder'?6:7)+phaseAngle, a=Math.sin(q),b=Math.cos(q);
        if(transit==='ladder'){
          rotate(arm,-.83+.34*a,0,-.4);rotate(free,-.83-.34*a,0,.4);
          rotate(footR,.38*b,0,0);rotate(footL,-.38*b,0,0);
        }else{
          rotate(arm,-.65+.55*a,.11,-.40);rotate(free,-.65-.55*a,-.11,.40);
          rotate(footR,.45*b,0,0);rotate(footL,-.45*b,0,0);
        }
      }
      if (fit) fit.base.copy(fit.bone.quaternion);
      if (arm) arm.bone.localToWorld(_hand.copy(swordBind));
      v9?.post(dt,st.moving?(st.chase?'run':'walk'):'idle',flinch>.12?'hurt':drive>.28?'shout':coil>.22||st.chase?'focus':'auto');
    } else {
      const blend=1-Math.exp(-dt*14),moving=st.moving?1:0;
      gait += (moving-gait)*blend;
      stride += dt*(st.chase ? 9 : 5)*gait*pace;
      // Tiny noncombat shoulder yields/obstacle slides must not lift a
      // static body as far as a full stride. Ease amplitude with the
      // actual travel pace while retaining the existing gait phase.
      const slow=moving&&!st.chase&&!st.swing&&!st.hitT;
      bodyGait += ((slow?Math.min(1,Math.max(0,pace)):moving)-bodyGait)*blend;
      const step = Math.sin(stride) * bodyGait;
      body.rotation.set(pitch+.055*bodyGait,yaw+.05*step,.058*step+roll,'YXZ');
      // Rotate about the soles in either bake, whose local origins differ.
      body.position.set(0,body.userData.y0,0).applyQuaternion(body.quaternion);
      body.position.y += .058*Math.abs(step) + .008*(1-bodyGait)*Math.sin(t*2.2+phaseAngle);
      body.localToWorld(_hand.copy(swordBind));
    }
    if (swordBind) socket.position.copy(g.worldToLocal(_hand));
    if(arrivalRig)socket.visible=!transit;
    const breath = st.still ? .04*Math.sin(t*2.3+phaseAngle) : 0;
    // +Y blade, +Z facing. Local yaw converges toward centre as the pitch
    // crosses horizontal, then the edge carries low across the body.
    chop.rotation.set(.36 + breath - 1.06*coil + 1.02*drive + .62*follow - .32*flinch,
      .11 - .58*coil + .28*drive + .49*follow, .14 + .43*coil - .12*drive - .32*follow,'YXZ');
  }
  // The encounter owns timing. It finishes the barrel alignment after this
  // pose, then samples the fitted musket's muzzle on the release frame.
  function setWeaponPose({ mode='carry', progress=0, pitch=0 } = {}) {
    if(!fit)return;
    const { hand,prop,bind,weaponEmpty,bone,base,pose,lift,forward,point,fallback }=fit;
    const p=THREE.MathUtils.clamp(progress,0,1), aim=mode==='aim', fire=mode==='fire', reload=mode==='reload', melee=mode==='melee';
    const recoil=fire ? smooth(0,.18,p)*(1-smooth(.18,1,p)) : 0;
    const shoulder=aim ? smooth(0,.53,p) : fire ? 1 : reload ? 1-smooth(0,.28,p) : 0;
    const load=reload ? Math.sin(p*Math.PI) : 0;
    const raise=.08+.98*shoulder+.24*recoil+.50*load;
    const across=.17+.65*shoulder+.39*load;
    pose.copy(base);
    if(!melee) pose.premultiply(forward.setFromAxisAngle(PATROL_HAND_FORWARD,across)).premultiply(lift.setFromAxisAngle(PATROL_HAND_LIFT,-raise));
    bone.quaternion.copy(pose);
    bone.localToWorld(point.copy(bind)); g.worldToLocal(point); hand.position.copy(point);
    prop.rotation.set(.42*(1-shoulder) + Math.max(-.28,Math.min(.28,pitch))*shoulder - .31*recoil + .50*load,
      -.44*load, -.10*(1-shoulder), 'YXZ');
    const grip=weaponEmpty('musket','rusty','grip_r') || fallback;
    prop.position.copy(hand.position).sub(point.copy(grip).multiplyScalar(PILLY_PATROL_PROP_SCALE).applyQuaternion(prop.quaternion));
    prop.visible=!melee; sw.visible=melee;
  }
  update({ still: true });
  if(fit) setWeaponPose();
  // The packed model's central head/torso spans ~±0.53 m at 1.75 m, excluding tiny limbs.
  const hitRadius = LAND_PILLY_HIT_R * height / AI_PILLY_H_TARGET;
  const hordeRadius = fitted && swordBind ? hitRadius : undefined;
  return { root: g, v9, update, socket, sword: sw, low, hitRadius, hordeRadius, tris: staticBody ? (fitted ? T.liteLow : T.raiderLiteLow).tris : T.triangles, ...(fit?{setWeaponPose,musket:fit.prop}:{}), dispose: () => {
    if (mixer) {
      v9?.dispose();
      mixer.stopAllAction(); mixer.uncacheRoot(body);
      body.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); });
    }
  } };
}
