import { LOCAL_VOICE_FACE } from '../voiceFace.js';
import { PIRATE_STANDING_HEIGHT } from '../crewScale.js';
import {confirmedScuba} from '../collectionAuthority.js';
// [Emerly] PUMPFUN PIRATES on-foot pirate: ONE loader (loadPirate) so the body can be swapped for Raul's Blender pirates
// (assets/pirates/*_lo.glb, not on this branch yet: set PIRATE_GLB when they land) without touching the controller.
// Placeholder = a shirtless chibi deckhand (BANKSY: new pirates start shirtless; clothes, hats, patches, parrots and hooks come
// from the shop later, so there is NO gear here). Procedural idle / walk / run: hip + shoulder swing, bob, lean.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon } from '../toon.js';

export { PIRATE_GLB } from '../pirateGLB.js'; // [v100] Raul's Blender pirates v4 (js/pirates.js); the procedural deckhand below is the fallback while it loads
import { pirateFigure } from '../pirates.js';
import { makeGroundContact } from './groundContact.js';
import { makeFootMotion } from './footMotion.js';
import { makeFootSkin } from './footSkin.js';
import { currentFootSkin } from './skinChoice.js';
import { localWeaponLook, setObjLook, wsyncOn } from './weaponLook.js';
import { playLocomotion, gait } from './locomotion.js';
import { makeSharkPunchPose } from './sharkPunchPose.js';
import { swimPose } from './swimPose.js'; // [Raul swim-anim] tread / crawl / pull-up / surface kick
import { emotePose, startEmote } from './emotePose.js'; // [Raul emotes] quick-chat body motions on land

const LOCAL_WEAPON_LOOK_ON = wsyncOn();
const SKINS = [0xd99b6c, 0xf2c9a0, 0xe0a97c, 0xc68a5e, 0x9a6440, 0x6e4528];
const HAIR = [0x2b1b12, 0x4a2c17, 0x161616, 0x8a5a2b, 0xc9a25a];
const TROUSERS = 0x5b4636, BOOT = 0x1d1b1a, BELT = 0x2a1a10, BUCKLE = 0xffc93c;
let MAT = null; const mat = () => (MAT ||= toon(0xffffff, null, { vertexColors: true, key: 'onfoot-pirate' }));
let OUTM = null; const outMat = () => (OUTM ||= new THREE.MeshBasicMaterial({ color: 0x161616, side: THREE.BackSide }));
const _c = new THREE.Color();
function part(list) { // [[geometry, colour, Matrix4]] -> one vertex-coloured geometry
  const gs = list.map(([g, col, m]) => { let q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); if (m) q.applyMatrix4(m); _c.set(col);
    const n = q.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = _c.r; c[i * 3 + 1] = _c.g; c[i * 3 + 2] = _c.b; } q.setAttribute('color', new THREE.BufferAttribute(c, 3)); return q; });
  const g = mergeGeometries(gs, false); gs.forEach(x => x.dispose()); g.computeVertexNormals(); return g; }
const T = (x, y, z, rx = 0, ry = 0, rz = 0, s = [1, 1, 1]) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(...s));

// geometry cache per look (skin, hair): every pirate with the same look shares the buffers
const GEO = new Map();
function geos(look, low) {
  const key = `${look.skin}|${look.hair}|${low ? 1 : 0}`; if (GEO.has(key)) return GEO.get(key);
  const sk = SKINS[look.skin % SKINS.length], hr = HAIR[look.hair % HAIR.length], seg = low ? 8 : 14;
  const sphere = (r, a = seg, b = Math.max(6, seg - 4)) => new THREE.SphereGeometry(r, a, b), cyl = (a, b, h, n = seg) => new THREE.CylinderGeometry(a, b, h, n), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const g = {
    // torso + head (pivot = hips, y 0.78): bare chest, belly, belt + buckle, chibi head with hair, eyes, brows, nose
    body: part([
      [cyl(0.25, 0.22, 0.5), sk, T(0, 0.27, 0)], [sphere(0.27), sk, T(0, 0.5, 0, 0, 0, 0, [1.05, 0.62, 0.85])],                // chest + shoulders
      [sphere(0.23), sk, T(0, 0.1, 0.02, 0, 0, 0, [1, 0.8, 0.9])],                                                           // belly
      [cyl(0.245, 0.245, 0.11), BELT, T(0, -0.03, 0)], [box(0.13, 0.1, 0.04), BUCKLE, T(0, -0.03, 0.235)],
      [cyl(0.24, 0.23, 0.2), TROUSERS, T(0, -0.15, 0)],                                                                    // hips
      [cyl(0.09, 0.1, 0.16), sk, T(0, 0.66, 0)],                                                                            // neck
      [sphere(0.4), sk, T(0, 1.02, 0.02, 0, 0, 0, [1, 0.95, 0.95])],                                                       // head (chibi)
      [sphere(0.42), hr, T(0, 1.12, -0.06, -0.25, 0, 0, [1.02, 0.78, 1.0])],                                                // hair cap
      [cyl(0.07, 0.03, 0.42, 6), hr, T(0, 0.86, -0.38, 0.5)],                                                               // ponytail
      [sphere(0.075, 8, 6), 0x161616, T(-0.14, 1.02, 0.36, 0, 0, 0, [1, 1.35, 0.6])], [sphere(0.075, 8, 6), 0x161616, T(0.14, 1.02, 0.36, 0, 0, 0, [1, 1.35, 0.6])],
      [sphere(0.025, 6, 4), 0xffffff, T(-0.12, 1.06, 0.405)], [sphere(0.025, 6, 4), 0xffffff, T(0.16, 1.06, 0.405)],
      [box(0.13, 0.03, 0.03), hr, T(-0.14, 1.15, 0.37, 0, 0, 0.15)], [box(0.13, 0.03, 0.03), hr, T(0.14, 1.15, 0.37, 0, 0, -0.15)],
      [sphere(0.05, 6, 4), sk, T(0, 0.96, 0.4)], [box(0.12, 0.025, 0.02), 0x8a3b2a, T(0, 0.87, 0.375)],
    ]),
    arm: part([[cyl(0.085, 0.075, 0.5), sk, T(0, -0.25, 0)], [sphere(0.09), sk, T(0, -0.52, 0.01)], [sphere(0.1), sk, T(0, 0, 0)]]), // pivot = shoulder
    leg: part([[cyl(0.11, 0.095, 0.5), TROUSERS, T(0, -0.25, 0)], [cyl(0.105, 0.11, 0.16), BOOT, T(0, -0.52, 0)], [box(0.19, 0.11, 0.3), BOOT, T(0, -0.6, 0.06)]]), // pivot = hip
  };
  GEO.set(key, g); return g;
}

// Spread first-time kit construction across render frames rather than building
// the captain and all crew meshes during a single shoreline transition.
const scubaBuildQueue=[];
let scubaBuildScheduled=false;
function drainScubaBuild(){
  scubaBuildScheduled=false;
  const task=scubaBuildQueue.shift();task?.();
  if(scubaBuildQueue.length)scheduleScubaBuild();
}
function scheduleScubaBuild(){if(scubaBuildScheduled)return;scubaBuildScheduled=true;(typeof requestAnimationFrame==='function'?requestAnimationFrame:fn=>setTimeout(fn,0))(drainScubaBuild);}
function queueScubaBuild(fn){return new Promise((resolve,reject)=>{scubaBuildQueue.push(()=>{try{resolve(fn());}catch(e){reject(e);}});scheduleScubaBuild();});}

// returns { object, update(dt, speed, state), dispose, height }
// The forward reach at the captain's stool opens the male shirt across the
// shoulder blades. Give only that pose a fitted back panel. Shared bind arrays,
// skin weights, collar, and all other locomotion stay untouched.
const seatedShirts = new WeakMap();
function releaseCabinSeatShirt(rig) {
  const geo = rig?.items?.outfit?.obj?.geometry;
  if (geo) seatedShirts.get(geo)?.release();
}
function fitCabinSeatShirt(rig, seated) {
  const outfit = rig.items?.outfit, shirt = outfit?.obj;
  if (!rig.v7 || rig.female || outfit?.id !== 'shirt' || !shirt?.isSkinnedMesh) return;
  const geo = shirt.geometry;
  let fit = seatedShirts.get(geo);
  if (!fit && seated) {
    // The bind attribute is shared by same-shirt actors even on Low. Only
    // the first cabin sit needs one private position buffer for this wearer.
    const bind = geo.attributes.position;
    const pos = bind.clone().setUsage(THREE.DynamicDrawUsage);
    const sit = pos.clone();
    const ease = (a,b,x) => { const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); };
    for (let i=0;i<bind.count;i++) {
      const x=bind.getX(i), y=bind.getY(i), z=bind.getZ(i);
      const w=ease(.605,.68,y)*(1-ease(.785,.837,y))*ease(.025,.096,-z)*(1-ease(.22,.34,Math.abs(x)));
      sit.setZ(i,z-.080*w);
    }
    const release = () => {
      if (!seatedShirts.delete(geo)) return;
      delete shirt.userData.releaseCabinSeatCloth;
      // The departing mesh owns its animated position, not the cached UV,
      // skin, normal or index buffers also used by other shirts.
      for (const name of Object.keys(geo.attributes)) if (name !== 'position') geo.deleteAttribute(name);
      geo.setIndex(null);
      geo.dispose();
    };
    geo.setAttribute('position',pos);
    shirt.userData.releaseCabinSeatCloth = release;
    seatedShirts.set(geo,fit={pos,bind:bind.array.slice(),sit:sit.array,seated:false,release});
  }
  if (fit && fit.seated !== seated) {
    fit.pos.array.set(seated ? fit.sit : fit.bind);
    fit.pos.needsUpdate = true;
    fit.seated = seated;
  }
}
export function loadPirate({ look = { skin: 0, hair: 0 }, low = false, outline = !low, gear = null, local = false, bodyFromGear = local, deferredGear = null, weaponLookOf = null, worldLitWardrobe = true, voiceKey = null } = {}) {
  // Raul's GLB path goes here (load once, clone per pirate, drive its idle / walk / run clips); placeholder below meanwhile
  const g = geos(look, low), m = mat(), root = new THREE.Group(); root.name = 'pirate';
  const hips = new THREE.Group(); hips.position.y = 0.78; root.add(hips);
  const add = (geo, parent, pos) => { const o = new THREE.Mesh(geo, m); o.position.copy(pos); o.castShadow = !low; parent.add(o);
    if (outline) { const s = new THREE.Mesh(geo, outMat()); s.scale.setScalar(1.06); o.add(s); } return o; };
  const body = add(g.body, hips, new THREE.Vector3(0, 0, 0));
  const armL = add(g.arm, body, new THREE.Vector3(-0.32, 0.52, 0)), armR = add(g.arm, body, new THREE.Vector3(0.32, 0.52, 0));
  const legL = add(g.leg, hips, new THREE.Vector3(-0.12, -0.16, 0)), legR = add(g.leg, hips, new THREE.Vector3(0.12, -0.16, 0));
  armL.rotation.z = 0.12; armR.rotation.z = -0.12;
  // [v100] Raul's v4 GLB body: swaps in when loaded (hides the placeholder), clips idle / walk / run by speed
  let scuba=null,scubaPending=false,scubaFailed=false,salvageScuba=false,scubaOutfit=false;
  let readyRig=null, v4 = null, costume = null, sharkPunchPose=null, groundContact = null, groundedRig = null, fig = null, disposed = false;
  const viewLook={gear:null,gearColors:null,scubaVisual:false,pirateSkin:null};
  // The same local walker owns the deck and shore avatar. Shore combat's
  // tick intentionally stays off aboard, so it must not be the only source
  // of our cosmetic weapon look. Stamp the real avatar BEFORE the outfit's
  // carry post appears, and keep its cached look fresh even outside combat.
  function refreshWeaponLook() {
    if (local && LOCAL_WEAPON_LOOK_ON) setObjLook(root, localWeaponLook());
    // Companions use their own captain’s appearance even with combat suppressed.
    else if (weaponLookOf && LOCAL_WEAPON_LOOK_ON) setObjLook(root, weaponLookOf());
  }
  function prepare() {
    if (fig || disposed) return;
    refreshWeaponLook();
    fig = pirateFigure({ look, low, height: PIRATE_STANDING_HEIGHT, gear: deferredGear ? deferredGear() : gear,
      local, bodyFromGear, worldLitWardrobe, voiceKey: local ? LOCAL_VOICE_FACE : voiceKey, onReady: (p,dressed) => {
        readyRig=null;Promise.resolve(dressed).then(()=>{if(!disposed&&v4===p&&p.gearKey)readyRig=p;}).catch(()=>{});
        scuba?.dispose();scuba=null;scubaFailed=false;costume?.dispose();releaseCabinSeatShirt(v4);
        v4 = p;
        // Once the real rig is active, Three would still visit the hidden
        // procedural fallback on every scene matrix walk.
        hips.visible = false; hips.removeFromParent();
        p.footMotion = makeFootMotion(p);
        sharkPunchPose=local?makeSharkPunchPose(p):null;
        costume = local || bodyFromGear ? makeFootSkin(p) : null;
      } });
    root.add(fig);
  }
  if (!deferredGear) prepare();
  let waitingForDraw=false;
  function prepareAfterDraw(){
    if(fig || disposed || waitingForDraw)return;
    waitingForDraw=true;
    // Leave a rendering opportunity before a cached rig's build microtasks.
    requestAnimationFrame(()=>setTimeout(()=>{
      waitingForDraw=false;
      if(root.visible)prepare();
    },0));
  }
  let ph = 0, blend = 0, t = 0;
  function update(dt, speed = 0, state = 'idle') {
    refreshWeaponLook();
    if (!fig && !waitingForDraw && root.visible) prepare();
    if (root.userData.canoeSeat) { state = 'canoe'; speed = 0; }
    if (v4) {
      const wantScuba=!root.userData.canoeSeat&&(local?confirmedScuba()&&(scubaOutfit||salvageScuba):scubaOutfit);
      v4.scubaSubmerged=local&&((root.userData.diveDepth||0)>1.65||salvageScuba);
      if(wantScuba&&!scuba&&!scubaPending&&!scubaFailed){const rig=v4;scubaPending=true;import('./scubaKit.js').then(({createScubaKit})=>queueScubaBuild(()=>{if(!disposed&&v4===rig&&!root.userData.canoeSeat&&(local?confirmedScuba()&&(scubaOutfit||salvageScuba):scubaOutfit)){scuba=createScubaKit(v4);if(!scuba)scubaFailed=true;}})).catch(()=>{scubaFailed=true;}).finally(()=>{scubaPending=false;});}
      scuba?.set(wantScuba);
      costume?.set(local ? currentFootSkin() : root.userData.footSkin);
      // Swim, tread, climb and hop use their own procedural
      // bone poses (js/onfoot/swimPose.js) over the idle clip, blended in and out
      if(v4.motionV8){v4.motionV8.data=root.userData;if(!root.userData.emote)v4._em=null;}
      v4.birdFly = true; v4.footSpeed = speed; v4.footState = state;   // [Raul items redo 2] on foot the parrot may take off (js/pirateGear.js birdPost)
      // Only grounded locomotion records a land trail. Keep the bird's original
      // flight over water, while seated, in the rigging and on the ship's moving deck.
      v4.parrotTrail = (state == null || state === 'idle') && !root.userData.air && !(v4._zip?.w > .05) &&
        (typeof document === 'undefined' || !document.documentElement?.classList.contains('pfp-ondeck'));
      const wet = state === 'swim' || state === 'tread' || state === 'climb' || state === 'hop';
      fitCabinSeatShirt(v4, state === 'sit' && root.userData.cabinRest === 'sit');
      const own = swimPose(v4, state, dt, speed, root.userData.swimK || 0, root.userData);
      if (root.userData.emote) emotePose(v4, root, state, dt, speed);   // [Raul emotes] land only, over the clip (after the swim layer)
      v4.footMotion?.sample(dt,root,speed,state,own);
      const c = wet || own || root.userData.slide || root.userData.air || state === 'fall' ? 'idle'
        : gait(speed, v4.clip);
      playLocomotion(v4, c, speed); return; }
    t += dt; const run = Math.min(1, Math.max(0, (speed - 4.4) / 2)), walk = Math.min(1, speed / 1.2);
    blend += (walk - blend) * Math.min(1, dt * 10);
    ph += dt * (speed > 0.1 ? 2.2 + speed * 1.15 : 0);
    const sw = Math.sin(ph), amp = blend * (0.55 + 0.35 * run);
    legL.rotation.x = sw * amp; legR.rotation.x = -sw * amp;
    armL.rotation.x = -sw * amp * 0.9; armR.rotation.x = sw * amp * 0.9;
    armL.rotation.z = 0.12 + run * 0.15; armR.rotation.z = -0.12 - run * 0.15;
    const breathe = (1 - blend) * Math.sin(t * 2.1) * 0.012;
    hips.position.y = 0.78 + Math.abs(Math.cos(ph)) * 0.07 * blend * (1 + run) + breathe;
    body.rotation.x = 0.08 * blend + 0.14 * run; body.rotation.y = -sw * 0.08 * blend;
    body.scale.set(1, 1 + breathe * 1.5, 1);
  }
  function groundFrame(world, w, stairsOnly=false) {
    if (!v4 || (!world && !groundContact)) return;
    const planted=w && !w.pose && !w.air && !w.body?.air &&
      !w.body?.swim && !w.body?.wade && !w.body?.climb && !w.slide && !w.crouch &&
      !w.rest && !w.ride && !w.fight && !w.zip && !w.camHook;
    const battery=planted ? world?.batteryFooting?.(w.x,w.z) ?? null : null;
    const motionCurved=planted&&((w.running&&w.speed>=4.45)||(v4.motionV8?.eligible()&&w.speed>.2))&&battery===null ? world?.curvedStairFooting?.(w.x,w.z) ?? null : null;
    // Restore the original stair contact trigger. The Ultra visual layer may
    // still detect a stair to avoid applying its added gait over the old pose.
    const curved=w?.running&&w.speed>=4.45 ? motionCurved : null;
    const tread=battery!==null&&Math.abs(battery-w.y)<.045 ? true :
      curved!==null&&Math.abs(curved-w.y)<.14 ? world.curvedStairFooting : false;
    const motionTread=!!w?.body?.tread||tread||motionCurved!==null&&Math.abs(motionCurved-w.y)<.14;
    v4.motionV8?.terrain(w,planted,motionTread);
    // The requested classic staircase walk has no additional IK/sole
    // correction on a solid tread; the walker's single easing owns the pose.
    if(w?.body?.tread||Math.abs(w?.stairOffset||0)>.005){
      groundContact?.sample(null,null,false,true);return;
    }
    if(stairsOnly&&!tread&&!groundContact)return;
    groundContact ||= makeGroundContact();
    if (groundedRig !== v4) { groundedRig = v4; v4.addPost('localGroundContact', groundContact.update, 3); }
    groundContact.sample(stairsOnly&&!tread?null:world,w,tread,stairsOnly);
  }
  return { object: root, update, prepare, prepareAfterDraw, groundFrame,
    // The figure owns pending wardrobe data even while its GLB is loading.
    get figure(){ return fig; },
    get readyRig(){return readyRig===v4?readyRig:null;},
    get viewLook(){
      viewLook.v4=fig?.userData.v4||null;
      viewLook.gear=fig?.userData.gear||root.userData.gear||deferredGear?.()||gear;
      viewLook.gearColors=fig?.userData.gearColors||null;
      viewLook.scubaVisual=!!scuba&&!root.userData.canoeSeat&&local&&confirmedScuba()&&(scubaOutfit||salvageScuba);
      viewLook.pirateSkin=local?currentFootSkin():root.userData.footSkin;
      return viewLook;
    },punchShark(){sharkPunchPose?.();}, setScuba(on){salvageScuba=!!on;}, setScubaOutfit(on){scubaOutfit=!!on;if(!scubaOutfit&&!salvageScuba)scuba?.set(false);}, height: PIRATE_STANDING_HEIGHT, emote: (e, delay = 0) => startEmote(root, e, delay), dispose() { disposed = true; scuba?.dispose();costume?.dispose();releaseCabinSeatShirt(v4); fig?.userData.dispose?.(); root.removeFromParent(); } };
}
