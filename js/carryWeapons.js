// [Raul carry] BANKSY 12:02 PM (via Emerly): "if they have a sword item it's carried in their no hook hand & if they have a musket it is on
// their back, clear of the jacket and cape. Fitted for walking figures and the existing baked crew loadout.
//  - idle sword: display the complete blade at the hip opposite the draw hand (players and crew).
//  - musket: slung diagonally across the back (muzzle up over the RIGHT shoulder, away from the parrot on the left), rides the spine. Its
//    distance off the back is measured from the displayed body and outfit along the candidate sling
//    line. Refit after gear changes, with a small local clearance pass for moving capes.
//  - in the SWORD PIT / MUSKET RANGE the arena dresses its own weapon in your hands: js/onfoot/battle.js calls carryArmed() and the carried
//    copy hides (the musket "moves to the hands" while you aim / fire). No aim code is touched.
//  - what you carry: gear.carrySword / gear.carryMusket (ids from js/onfoot/swords.js SWORD_IDS / MUSKET_IDS), synced to other players as
//    two more digits of 'gr' (js/pirateGear.js gearToWire). Fed by YOUR profile's WEAPON STORE pick, or by an inventory through
//    setCarriedWeapons() (js/pirateGear.js: Post's post/inventory-fish can call it with the ids it shows).
// Cost: one mesh per weapon (shared geometry, the game's hi / lo weapon GLB), + an ink shell on desktop only; no shadows on phone.
import * as THREE from 'three';
import { swordGeo, musketGeo, musketMuzzle, loadWeaponModels, SWORD_IDS, MUSKET_IDS } from './onfoot/swords.js';
import { musketDisplay } from './onfoot/musketDisplay.js';
import { toon } from './toon.js';
import { carryHand, carryShows, holsterOn, holsterSide, swordHolstered } from './carryRules.js';
import { weaponSections, displayedGunSpan, fitSling, BINS } from './carryFit.js';
import { objLook, COMMON_LOOK, wsyncOn } from './onfoot/weaponLook.js';   // [weapon-sync] the pirate's rarity + attachments look
import { decorateSword, decorateMusket, swordTint, musketTint } from './onfoot/weaponDecor.js';

const STATION_HOLSTER = Object.freeze({ x: 0.255, y: 0.43, z: 0.12, tilt: 0.40, out: 0.045, clear: 0.014 });
export const CARRY = {
  holster: { x: 0.225, y: 0.443, z: 0.16, tilt: 0.63, out: 0.006, clear: 0.009 },   // Close belt fit, blade follows the hip rather than flaring outward.
  sword: { at: 0.15, scale: 0.8, down: 0.95, out: 0.25 },       // grip along the forearm (world m), blade length scale, blade tilt down (rad) from the forearm's normal, and outwards
  musket: { scale: 0.55, tilt: 0.85, y: 0.63, clear: 0.009 },   // world scale, sling angle from vertical (rad), centre height (of the bind height), base clearance (bind m)
};
const HOLSTER_ON = holsterOn(typeof location !== 'undefined' ? location.search : '');   // &holster=0 = kill switch
export const carryIds = { sword: SWORD_IDS, musket: MUSKET_IDS };
const _mat = { m: null, g: null, s: null };
function mats() {
  if (!_mat.m) {
    _mat.m = toon(0xffffff, null, { vertexColors: true, key: 'carry-weapons' });
    _mat.g = toon(0xffffff, null, { vertexColors: true, emissive: 0x6b4a00, emissiveIntensity: 0.55, key: 'carry-gold' });
    // Grazing light on gilded equipment without extra meshes or maps.
    _mat.g.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
        float glint = clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
        outgoingLight += vec3(.38,.23,.05)*pow(1.0-glint,3.0);
        #include <opaque_fragment>`);
    };
    _mat.s = new THREE.MeshBasicMaterial({ color: 0x161616, side: THREE.BackSide });
    _mat.s.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normalize(normal) * 0.016;'); };
  }
  return _mat;
}
// [weapon-sync] rank-tinted copies of the carry material (shared per tint id, like battle.js lookMat)
const _lookM = new Map();
function lookMat(lk) { if (!lk) return mats().m; let m = _lookM.get(lk.id); if (!m) { m = toon(lk.c, null, { vertexColors: true, emissive: lk.e, emissiveIntensity: lk.ei, key: 'carry-look-' + lk.id }); _lookM.set(lk.id, m); } return m; }
const WSYNC_ON = wsyncOn();
const bladeShineCache = new WeakMap();
function stowedBladeMaterial(base) {
  // Gold and forged blades already carry their game-authored lighting.
  if (base === mats().g) return base;
  let m=bladeShineCache.get(base);
  if(m)return m;
  m=base.clone();
  m.onBeforeCompile=sh=>{
    sh.vertexShader='varying float vCarryBladeHeight;\n'+sh.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvCarryBladeHeight = position.y;');
    sh.fragmentShader='varying float vCarryBladeHeight;\n'+sh.fragmentShader
      .replace('#include <opaque_fragment>',`
        float bladeOnly = smoothstep(.115,.19,vCarryBladeHeight);
        float facing = clamp(dot(normal, normalize(vViewPosition)),0.0,1.0);
        outgoingLight += (vec3(.046,.052,.057)+vec3(.19,.21,.235)*pow(1.0-facing,3.0))*bladeOnly;
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>base.customProgramCacheKey()+'-exposed-hip-blade';
  bladeShineCache.set(base,m);
  return m;
}
function syncSwordMaterial(st) {
  const base=st.swordBaseMat;
  if(base)st.sword.material=st.holstered?stowedBladeMaterial(base):base;
}

function weaponMesh(geo, low, gold) { const M = mats(), m = new THREE.Mesh(geo, gold ? M.g : M.m); m.name = 'carry-weapon'; m.castShadow = !low; m.userData.carry = true;
  if (!low) { const o = new THREE.Mesh(geo, M.s); o.userData.outline = true; m.add(o); } return m; }
const boneOf = (body, n) => body.skeleton.bones.find((b) => b.name === n) || null;
const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _s = new THREE.Vector3();

// battle.js hook: the arena has its own weapon in your hands (pit: sword, range: musket) -> hide the carried copy. obj = any object of the pirate.
export function carryArmed(obj, sword, musket) {
  let o = obj; while (o && !o.userData?.carryState) o = o.parent;
  if (!o) { obj?.traverse?.((c) => { if (!o && c.userData?.carryState) o = c; }); }
  const st = o?.userData.carryState; if (st) { st.armedSword = !!sword; st.armedMusket = !!musket; }
}

// called by js/pirateGear.js dress() for every dress of a PirateGLB p (cheap when nothing changed)
export function syncCarry(p, gear, body) {
  if (!p?.v5 || (p.forCrew && gear?.carryCrew !== 1) || !body?.skeleton) return;   // [crew-weapons] the deck bake pirate carries only crew weapons
  const sw = SWORD_IDS.includes(gear?.carrySword) ? gear.carrySword : null, mu = MUSKET_IDS.includes(gear?.carryMusket) ? gear.carryMusket : null;
  const hand = gear?.carryCrew === 1 && (gear.carryHand === 'L' || gear.carryHand === 'R') ? gear.carryHand : carryHand(gear);   // the hand WITHOUT the hook (no hook: right); crew: the CAPTAIN's
  const crew = gear?.carryCrew === 1, key = [sw, mu, hand, crew].join('|'); const st = p.carry || (p.carry = { key: '', sword: null, musket: null, armedSword: false, armedMusket: false, sig: '', t: 0, swV: -1, muV: -1 });
  body.userData.carryState = st; if (p.scene) p.scene.userData.carryState = st;
  if (st.key === key) return; st.key = key; const low = p.lod === 'lo';
  if (sw || mu) loadWeaponModels(low, { sword: sw, musket: mu });
  if (st.sword) { st.sword.removeFromParent(); st.sword = null; st.swordBaseMat=null; }
  if (st.musket) { st.musket.removeFromParent(); st.musket = null; st.cape=null; st.capeSling=null; }
  if (sw) { const fb = boneOf(body, 'forearm' + hand); if (fb) { const m = weaponMesh(swordGeo(sw), low, sw === 'blade_gold'); m.visible = false; m.userData.side = hand; m.userData.id = sw; fb.add(m); st.sword = m; st.swordBaseMat=m.material; st.swordPlaced = false; st.hand = fb; st.hip = boneOf(body, 'root'); st.holstered = false; st.holsterT = null; st.stowLowT = null; st.stowSlideT = null; st.stowPose = 0; st.stowBlend = false; st.handT = null; st.hipFitSig=null; st.hipFitTick=0; } }
  if (mu) { const sb = boneOf(body, 'spine'); if (sb) { const m = weaponMesh(musketGeo(mu), low, false); m.visible = false; m.userData.id = mu; sb.add(m); st.musket = m; st.sig = null; st.t = 0; } }
  st.swV = -1; st.muV = -1;   // [weapon-sync] fresh meshes: re-dress with the look on the next post
  st.body = body; st.crew = crew; p.addPost?.('carry', carryPost, 4);
}
function useDisplay(mesh,geo){
  mesh.userData.display=true;mesh.geometry=geo;
  const shell=mesh.children.find(node=>node.userData.outline);
  if(shell)shell.geometry=geo;
}
// Ship stations do not use ashore weapon stances: bake the full stowed kit.
export function placeCarryNow(p) { const st = p?.carry; if (!st?.body) return [];
  // Fixed station geometry retains its existing fit and common art.
  // This helper is used only by crewV4 and native template bakes.
  st.stationBake=true;
  if (st.sword) { if (!st.swordPlaced) placeSword(st); refreshHolsterFit(st); setSwordSpot(st, true); st.sword.visible = true; }
  if (st.musket) { placeMusket(st); st.musket.visible = true; }
  return [st.sword, st.musket].filter(o=>o?.visible); }


// the sword in the hand: the SWORD PIT's grip frame (forearm -X = towards the hand), the blade turned down + forward
function placeSword(st) {
  const m = st.sword, fb = m.parent; fb.updateWorldMatrix(true, false); fb.getWorldScale(_s); const k = 1 / Math.max(1e-3, _s.x), C = CARRY.sword, L = m.userData.side === 'L';
  const sx = L ? 1 : -1;   // the forearm points at the hand along -X (right) / +X (left: mirrored bone)
  m.scale.setScalar(C.scale * k); m.position.set(sx * C.at * k, 0, 0);
  const blade = new THREE.Vector3(sx * Math.sin(C.down), C.out, Math.cos(C.down)).normalize();
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), blade); st.swordPlaced = true;
}
// Actual bind-space hip/outfit profile (one shared cache per displayed
// position buffer). Arms are animated independently; don't use the raised
// bind-pose hands as a fake waist measurement. Include trousers, coat, cape
// and all other visible skinned wardrobe carried by the same skeleton.
const hipProfiles=new WeakMap(),HIP_GRID=48;
// GLTFLoader uses both BufferAttribute and InterleavedBufferAttribute;
// the latter carries its revision on the shared backing data.
const attrRevision=a=>a?.isInterleavedBufferAttribute?a.data.version:a?.version;
const hipCell=(y,z,bb,H)=>[Math.floor((y-bb.min.y)*HIP_GRID/H),Math.floor((z/H+.5)*HIP_GRID)];
function hipProfile(o,bb,H){
  const g=o.geometry,P=g.attributes.position,J=g.attributes.skinIndex,W=g.attributes.skinWeight;
  const cached=hipProfiles.get(P);
  const version=attrRevision(P),jVersion=attrRevision(J),wVersion=attrRevision(W);
  if(cached&&cached.version===version&&cached.H===H&&cached.minY===bb.min.y&&cached.J===J&&cached.W===W&&cached.jVersion===jVersion&&cached.wVersion===wVersion)return cached;
  const left=new Float32Array(HIP_GRID*HIP_GRID),right=new Float32Array(left.length);
  left.fill(-Infinity);right.fill(-Infinity);
  const bones=o.skeleton.bones;
  const arm=bones.map(b=>/arm|hand/i.test(b.name));
  for(let i=0;i<P.count;i++){
    const y=Math.floor((P.getY(i)-bb.min.y)*HIP_GRID/H),z=Math.floor((P.getZ(i)/H+.5)*HIP_GRID);
    if(y<0||y>Math.floor(.72*HIP_GRID)||z<0||z>=HIP_GRID)continue;
    let k=0;
    if(J&&W){for(let n=1;n<4;n++)if(W.getComponent(i,n)>W.getComponent(i,k))k=n;if(arm[J.getComponent(i,k)])continue;}
    const x=P.getX(i),j=y*HIP_GRID+z;
    left[j]=Math.max(left[j],x);right[j]=Math.max(right[j],-x);
  }
  const profile={version,H,minY:bb.min.y,J,W,jVersion,wVersion,left,right};
  hipProfiles.set(P,profile);return profile;
}
function hipWardrobe(st){
  const out=[],body=st.body;
  body.parent.traverse(o=>{
    if(o.isSkinnedMesh&&o.skeleton===body.skeleton&&o.geometry?.attributes.position&&
       (o===body||o.visible)&&!o.userData.carry&&!/^pet/.test(o.name))out.push(o);
  });
  return out;
}
// Solve the smallest outward offset needed by the actual blade envelope.
// Quarter-roll the guard so its wide crossbar lies along the belt, not into
// the torso. Neighbouring profile cells provide tolerance for coarse meshes.
function fitHipX(st,q,s,gripY,gripZ,sx,bb,H){
  const C=st.stationBake?STATION_HOLSTER:CARRY.holster,m=st.sword,profiles=hipWardrobe(st).map(o=>hipProfile(o,bb,H));
  m.geometry.computeBoundingBox();
  const B=m.geometry.boundingBox,lo=Math.min(-.36,B.min.y),hi=Math.max(1.18,B.max.y);
  const sections=st.stationBake?weaponSections(m,'sword',lo,hi):weaponSections(m,'sword',lo,hi,28);
  let fit=C.x*H/1.75;
  const v=new THREE.Vector3(),clear=C.clear*H/1.75;
  for(let i=0;i<sections.length;i++){
    const p=sections[i];if(!Number.isFinite(p.x0))continue;
    for(const x of [p.x0,p.x1])for(const z of [p.z0,p.z1])for(const t of [0,.5,1]){
      v.set(x,lo+(hi-lo)*(i+t)/sections.length,z).applyQuaternion(q).multiplyScalar(s);
      const [y,zCell]=hipCell(gripY+v.y,gripZ+v.z,bb,H);
      if(y<0||y>=HIP_GRID||zCell<0||zCell>=HIP_GRID)continue;
      let edge=-Infinity;
      for(const profile of profiles){
        const g=sx>0?profile.left:profile.right;
        for(let a=Math.max(0,y-1);a<=Math.min(HIP_GRID-1,y+1);a++)for(let b=Math.max(0,zCell-1);b<=Math.min(HIP_GRID-1,zCell+1);b++)edge=Math.max(edge,g[a*HIP_GRID+b]);
      }
      if(Number.isFinite(edge))fit=Math.max(fit,edge+clear-sx*v.x);
    }
  }
  return fit;
}
// Exposed full sword, hip opposite the draw hand. Local roll changes only
// stowed geometry; the drawn forearm grip, scale and active weapon survive.
function holsterXform(st, pose = 0) {
  const body = st.body, sk = body.skeleton, hb = st.hip, bi = hb && sk.boneInverses[sk.bones.indexOf(hb)]; if (!bi) return null;
  const g = body.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox, H = bb.max.y - bb.min.y, C = st.stationBake?STATION_HOLSTER:CARRY.holster;
  const sx = holsterSide(st.sword.userData.side) === 'L' ? 1 : -1;   // bind space: +x = the pirate's left
  let tilt=C.tilt+(pose===2?.43:pose===1?.24:0);
  const lift=pose===2?.073:pose===1?.037:0,s=CARRY.sword.scale*H/1.75;
  const gripY=bb.min.y+(C.y+lift)*H,gripZ=C.z*H/1.75;
  // A long streamed sword or placeholder still clears the weather deck:
  // raise its rearward tilt, never scale the authored full-length blade.
  const B=st.sword.geometry;B.computeBoundingBox();
  const reach=Math.max(.01,(st.stationBake?B.boundingBox.max.y:(st.sword.userData.forge?.tip?.[1]??B.boundingBox.max.y))*s);
  tilt=Math.max(tilt,Math.acos(THREE.MathUtils.clamp((gripY-bb.min.y-.055*H/1.75)/reach,0,1)));
  const blade = new THREE.Vector3(sx * Math.sin(C.out), -Math.cos(tilt), -Math.sin(tilt)).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), blade);
  q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),sx*Math.PI/2));
  let x=fitHipX(st,q,s,gripY,gripZ,sx,bb,H);
  if(st.stationBake&&x>.32*H/1.75){
    const angle=.32,roll=.40;
    const candidate=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),
      new THREE.Vector3(sx*Math.sin(angle),-Math.cos(tilt),-Math.sin(tilt)).normalize());
    candidate.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),sx*(Math.PI/2+roll)));
    const closer=fitHipX(st,candidate,s,gripY,gripZ,sx,bb,H);
    if(closer+.035*H/1.75<x){x=closer;q.copy(candidate);}
  }
  // Roll a broad guard around the blade axis. Swinging the whole blade
  // sideways to clear a quillon left the tip far outside the captain's leg.
  // Always use the coat-aware minimum, including mirrored and crouched fits.
  else if(!st.stationBake&&x>.275*H/1.75){
    const candidate=q.clone(),roll=new THREE.Quaternion(),axis=new THREE.Vector3(0,1,0);
    let best=0;
    for(const angle of [-.48,.48,-1.05,1.05,1.57]){
      candidate.copy(q).multiply(roll.setFromAxisAngle(axis,sx*angle));
      const closer=fitHipX(st,candidate,s,gripY,gripZ,sx,bb,H);
      if(closer<x){x=closer;best=angle;}
    }
    if(best)q.multiply(roll.setFromAxisAngle(axis,sx*best));
  }
  const D = new THREE.Matrix4().compose(new THREE.Vector3(sx*x,gripY,gripZ),q,_v.setScalar(s));
  const M = new THREE.Matrix4().copy(bi).multiply(body.bindMatrix).multiply(D), t = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
  M.decompose(t.p, t.q, t.s);
  return t;
}
// Wardrobe, skin and streamed sword art can finish after the first dress.
// Check only while visible and on the existing half-second presentation beat,
// using object/attribute identity, never traversing the scene per draw.
function refreshHolsterFit(st){
  if(!st.sword||!st.hip)return false;
  const sig=[st.sword.geometry.attributes.position,attrRevision(st.sword.geometry.attributes.position),st.swV,!!st.stationBake];
  for(const o of hipWardrobe(st)){const {position:P,skinIndex:J,skinWeight:W}=o.geometry.attributes;sig.push(o,P,attrRevision(P),J,attrRevision(J),W,attrRevision(W));}
  if(st.hipFitSig?.length===sig.length&&sig.every((v,i)=>v===st.hipFitSig[i]))return false;
  st.hipFitSig=sig;st.holsterT=holsterXform(st);st.stowLowT=null;st.stowSlideT=null;
  if(st.holstered&&st.holsterT)st.stowBlend=true;
  return true;
}
function setSwordSpot(st, hol) {   // only when it changes (no per-frame work / allocation)
  const m = st.sword; st.holstered = hol;
  if (hol) { refreshHolsterFit(st); if (!st.holsterT) st.holsterT = holsterXform(st); const t = st.holsterT; if (!t) { st.holstered = false; return; }
    if (!st.handT) st.handT = { p: m.position.clone(), q: m.quaternion.clone(), s: m.scale.clone() };
    st.hip.add(m); m.position.copy(t.p); m.quaternion.copy(t.q); m.scale.copy(t.s); st.stowPose=0; st.stowBlend=false; }
  else if (st.handT) { st.hand.add(m); m.position.copy(st.handT.p); m.quaternion.copy(st.handT.q); m.scale.copy(st.handT.s); }
  syncSwordMaterial(st);
}
// While the hips lower, roll the same full-length sword out of the floor.
// Blend the physical belt pose; never shrink the blade, change the hand
// weapon, or modify animation or collisions.
function blendHipSword(st,p,dt) {
  if(!st.holsterT||!st.holstered)return;
  let stance=0;
  for(let a=p.root?.parent,i=0;a&&i<4;a=a.parent,i++){
    const u=a.userData;
    if(u?.slide||u?.crouch){stance=u.slide?2:1;break;}
    if(u?.slide===false||u?.crouch===false)break;
  }
  if(stance!==st.stowPose){st.stowPose=stance;st.stowBlend=true;}
  if(!st.stowBlend)return;
  const t=stance===2?(st.stowSlideT ||= holsterXform(st,2)):
    stance===1?(st.stowLowT ||= holsterXform(st,1)):st.holsterT;
  if(!t)return;
  const m=st.sword, f=1-Math.exp(-25*dt);
  m.position.lerp(t.p,f);m.quaternion.slerp(t.q,f);
  if(m.position.distanceToSquared(t.p)<.000001&&1-Math.abs(m.quaternion.dot(t.q))<.000002){
    m.position.copy(t.p);m.quaternion.copy(t.q);st.stowBlend=false;
  }
}
// Fit along the actual torso line, trying shoulder routes next to bulky
// hair/capes without deliberately pushing through either.
const SLING_TRIES=[[0,0,0],[.12,-.04,-.038],[-.12,-.03,-.034],[.15,-.075,.046],[-.08,-.07,.056],[.29,-.08,.025],[-.20,-.015,-.06],[.14,-.025,-.085],
  [-.34,-.08,-.106],[-.45,-.052,-.135],[-.53,-.058,-.15],[-.50,-.122,-.118],[.14,-.12,-.086],[.36,-.11,-.05],[-.71,-.127,-.167],[-.67,-.080,-.185],[-.70,-.16,-.15],[.60,-.08,0],[.65,-.14,0],[.66,-.17,0],[.67,-.195,0],[.58,-.16,.05],[.63,-.15,-.04],[.56,-.175,-.055],[.66,-.11,0],[.68,-.13,.035],[.64,-.10,-.04],[.53,-.06,.095],[.62,-.12,.065],[.65,-.08,-.045],[.67,-.13,-.075],[.52,-.1,.13],[.18,-.12,.095],[-.58,-.095,-.202],[-.60,-.06,.14],[-.71,-.08,.17],[.27,.033,.012],[.43,.067,.008],[.48,.055,-.034],[.34,.06,-.052]];
// One anatomy-relative line for all crew, including baked stations. Keep the
// full equipped model: lower the center and lay the muzzle toward the right
// shoulder, outside the head silhouette. Only the rear clearance may adapt.
export function crewSlingRoute(bb,H,len){
  const tilt=1.17,dir=new THREE.Vector3(-Math.sin(tilt),Math.cos(tilt),0);
  const cy=bb.min.y+.50*H;
  return {dir,butt:new THREE.Vector3(0,cy,0).addScaledVector(dir,-len/2)};
}
function placeMusket(st) {
  // Match the same strapless, coat-aware fit for player and crew, only on initial dress/art changes.
  const body=st.body,m=st.musket,sb=m.parent,sk=body.skeleton,bi=sk.boneInverses[sk.bones.indexOf(sb)];if(!bi)return;
  const g=body.geometry;if(!g.boundingBox)g.computeBoundingBox();
  const bb=g.boundingBox,H=bb.max.y-bb.min.y,C=CARRY.musket,s=C.scale*H/1.75;
  const muzzle=m.userData.forge?.muzzle?.[2]||musketMuzzle(m.userData.id).z;
  const [lo,hi]=displayedGunSpan(m,muzzle),len=(hi-lo)*s,shape=weaponSections(m,'gun',lo,hi),points=[];
  const cape=st.cape=body.parent.children.find(o=>o.visible&&o.isSkinnedMesh&&(o.userData.layer?.kind==='CAPE'||/^item_cape_/.test(o.name)));
  // Capture the displayed silhouette in the gun's own reference pose.
  // Long animated hair and fitted clothing no longer act like their bind
  // mesh sits in a different place from the body seen by the player.
  // A shore follower may have moved or turned since its last rendered
  // frame (initial spawn, regroup, or wardrobe change). Its posed envelope
  // samples every limb, not just the spine. Refresh that skeleton once
  // before fitting, otherwise stale limb world matrices may displace the
  // entire mount by the distance travelled. Keep the station bake and
  // captain's existing path unchanged.
  if(cape||(st.crew&&!st.stationBake))body.skeleton.bones[0]?.updateWorldMatrix(true,true);else sb.updateWorldMatrix(true,false);
  const ref=new THREE.Matrix4().copy(body.bindMatrix).invert().multiply(new THREE.Matrix4().copy(bi).invert())
    .multiply(new THREE.Matrix4().copy(sb.matrixWorld).invert());
  const model=new THREE.Matrix4(),p0=new THREE.Vector3(),bindModel=new THREE.Matrix4();
  body.parent.traverse(o=>{
    if(!o.isSkinnedMesh||o.userData.carry||/^pet/.test(o.name)||(!o.visible&&o!==body&&!o.geometry.syncWardrobe))return;
    if(o===body&&st.overlay?.visible)return;
    const P=o.geometry.attributes.position,B=o.geometry.attributes.aBird;
    if(!P)return;
    o.updateMatrixWorld(true);model.copy(ref).multiply(o.matrixWorld);
    if(st.crew)bindModel.copy(body.bindMatrix).invert().multiply(o.bindMatrix);
    for(let i=0;i<P.count;i++){
      if(B&&B.getX(i)>.5)continue;
      if(st.crew){
        // Full bind silhouette as well as posed vertices. The stable line is
        // not allowed to chase the braid, hat, head tilt or arm motion.
        p0.fromBufferAttribute(P,i).applyMatrix4(bindModel);
        if(p0.y>=bb.min.y+.15*H&&o!==cape)points.push(p0.x,p0.y,p0.z);
        (o.skeleton&&o.geometry.attributes.skinIndex&&o.geometry.attributes.skinWeight?o.getVertexPosition(i,p0):p0.fromBufferAttribute(P,i)).applyMatrix4(model);
        if(p0.y>=bb.min.y+.15*H)points.push(p0.x,p0.y,p0.z);
      }else{
        if(o!==cape&&(P.getY(i)<bb.min.y+.23*H||P.getY(i)>bb.min.y+.995*H))continue;
        (o.skeleton&&o.geometry.attributes.skinIndex&&o.geometry.attributes.skinWeight?o.getVertexPosition(i,p0):p0.fromBufferAttribute(P,i)).applyMatrix4(model);
        if((o!==cape&&(p0.y<bb.min.y+.27*H||p0.y>bb.min.y+.99*H))||p0.z>=-.016)continue;
        points.push(p0.x,p0.y,p0.z);
      }
    }
  });
  let pick=null;
  for(const [dt,dy,dx] of st.crew?[[0,0,0]]:SLING_TRIES){
    const tl=Math.min(1.19,C.tilt+dt),cy=bb.min.y+(C.y+dy)*H;
    const route=st.crew?crewSlingRoute(bb,H,len):null;
    const dir=route?.dir||new THREE.Vector3(-Math.sin(tl),Math.cos(tl),0),butt=route?.butt||new THREE.Vector3(dx*H,cy,0).addScaledVector(dir,-len/2);
    if(!st.crew&&cy+dir.y*len/2<bb.min.y+.47*H)continue; // below-shoulder routes can avoid the head and braid
    const need=new Array(BINS).fill(Infinity);
    for(let i=0;i<points.length;i+=3){
      const x=points[i]-butt.x,y=points[i+1]-butt.y,t=(x*dir.x+y*dir.y)/len;
      if(t<0||t>=1)continue;
      const k=Math.floor(t*BINS),profile=shape[k],cross=x*dir.y-y*dir.x;
      const width=sectionWidth(profile,s);
      if(Math.abs(cross)>width+(st.crew?.037:.024))continue;
      const toward=sectionFront(profile,s);
      need[k]=Math.min(need[k],points[i+2]-C.clear-toward-(st.crew?.037:0));
    }
    const f=fitSling(need,len,.24);if(!f)continue;
    // Compare overall standoff as well as the residual gaps. Otherwise
    // a route that grazes only a braid could 'win' while floating off the coat.
    const center=f.z0+.51*f.slope;
    const muzzleY=cy+dir.y*len/2;
    const cost=f.cost+1.60*Math.max(0,-center-.058*H)+.010*Math.abs(dt)+1.15*Math.abs(dx)
      +1.48*Math.max(0,(muzzleY-bb.min.y)/H-.63)+((dt||dy||dx)? .004:0);
    if(!pick||cost<pick.cost)pick={...f,cost,dir,butt,dy,dt};
    if(!dt&&!dy&&!dx&&f.gap<.015&&center>-.088*H&&muzzleY<bb.min.y+.675*H)break;
  }
  if(!pick){
    const route=st.crew?crewSlingRoute(bb,H,len):null,dir=route?.dir||new THREE.Vector3(-Math.sin(C.tilt),Math.cos(C.tilt),0);
    pick={dir,butt:route?.butt||new THREE.Vector3(0,bb.min.y+C.y*H,0).addScaledVector(dir,-len/2),slope:0,z0:-.16*H,gap:0,dy:0,dt:0};
  }
  const {dir,butt,slope,z0}=pick,dir3=new THREE.Vector3(dir.x*len,dir.y*len,slope).normalize();
  const Xg=new THREE.Vector3(0,0,-1).addScaledVector(dir3,dir3.z).normalize(),Yg=new THREE.Vector3().crossVectors(dir3,Xg);
  const D=new THREE.Matrix4().makeBasis(Xg,Yg,dir3).scale(_v.setScalar(s));
  D.setPosition(butt.x,butt.y,z0).multiply(new THREE.Matrix4().makeTranslation(0,0,-lo));
  const bindToSpine=new THREE.Matrix4().copy(bi).multiply(body.bindMatrix);
  _m.copy(bindToSpine).multiply(D);_m.decompose(m.position,m.quaternion,m.scale);
  st.zMin=z0;st.sling=[+pick.gap.toFixed(3),pick.dy,pick.dt,+slope.toFixed(3)];
  st.capeSling=cape?{s,len,shape,dir,butt,z0,slope,base:m.position.clone(),ref:bindToSpine.clone().invert(),
    rear:new THREE.Vector3(0,0,-1).applyMatrix4(bindToSpine).sub(new THREE.Vector3().setFromMatrixPosition(bindToSpine)),
    mat:new THREE.Matrix4(),p:new THREE.Vector3(),shift:0,want:0,until:0,pose:'',lift:-1}:null;
  if(st.capeSling)clearCape(st,0,'bake',true);
}
const sectionWidth=(sec,s)=>Math.max(.019,Math.abs(sec.z0===Infinity?0:sec.z0)*s,Math.abs(sec.z1===-Infinity?0:sec.z1)*s);
const sectionFront=(sec,s)=>Math.max(.015,sec.x0===Infinity?0:-sec.x0*s);
const ss=THREE.MathUtils.smoothstep;
// Lower cape rows follow the thigh bones and receive a shader-side lift.
// Recheck only caped, visible weapons while animated, not the rest of the
// crowd/art. Bind rear direction keeps the gun's orientation and hand-off intact.
function clearCape(st,dt,pose,force=false){
  const o=st.cape,b=st.capeSling,m=st.musket;
  if(!b||!o?.visible||!o.parent)return;
  const layer=o.userData.layer?.U,lift=layer?.uLyT.value||0,collar=layer?.uLyB.value.y??0;
  if(force||pose!==b.pose||Math.abs(lift-b.lift)>.009||(b.until-=dt)<=0){
    b.pose=pose;b.lift=lift;
    b.until=(pose==='idle'||pose==='cannon')?.20:st.crew?.11:.072;
    o.skeleton.bones[0]?.updateWorldMatrix(true,true);
    o.updateMatrixWorld(true);
    b.mat.copy(b.ref).multiply(_m.copy(m.parent.matrixWorld).invert()).multiply(o.matrixWorld);
    const P=o.geometry.attributes.position,p=b.p,{butt,dir,len,shape,z0,slope,s}=b;
    const step=force?1:Math.max(1,Math.floor(P.count/250));let offset=0;
    for(let i=0;i<P.count;i+=step){
      p.fromBufferAttribute(P,i);
      if(p.z>=-.012)continue;
      if(lift){const w=(1-ss(p.y,collar-.18,collar))*(1-ss(p.z,-.08,-.015))*lift;p.z-=w;p.x*=1+.6*w;}
      o.applyBoneTransform(i,p).applyMatrix4(b.mat);
      const x=p.x-butt.x,y=p.y-butt.y,t=(x*dir.x+y*dir.y)/len;
      if(t<-.04||t>1.04)continue;
      const sec=shape[Math.max(0,Math.min(BINS-1,Math.floor(t*BINS)))];
      if(Math.abs(x*dir.y-y*dir.x)>sectionWidth(sec,s)+.038)continue;
      offset=Math.max(offset,z0+slope*t+sectionFront(sec,s)+.029-p.z);
    }
    b.want=offset;
  }
  // Always clear immediately; settle inward smoothly rather than oscillating
  // frame-to-frame as the opposite thigh moves.
  b.shift=Math.max(b.want,b.shift-1.65*dt);
  m.position.copy(b.base).addScaledVector(b.rear,b.shift);
}
// [weapon-sync] the holstered / carried copies wear the pirate's synced look (Legendary ornaments, rank tint, 3D attachments on the back
// musket). Read from the pirate root each frame (a few parent hops, no allocation); re-dressed only when the int key changes.
function lookCarry(st) {
  const lk = (WSYNC_ON && objLook(st.body)) || COMMON_LOOK;
  if (st.sword && st.swV !== lk.sw) { st.swV = lk.sw; const m = st.sword, id = m.userData.id;
    st.swordBaseMat = id === 'blade_gold' ? mats().g : lookMat(swordTint(lk));
    syncSwordMaterial(st); decorateSword(m, id, lk); }
  if (st.musket && st.muV !== lk.mu) {
    const m = st.musket; st.muV = lk.mu;
    m.material = lookMat(musketTint(lk)); decorateMusket(m, m.userData.id, lk);
    st.t = 0; st.sig = null;
  }
}
export const _lookCarry = lookCarry;   // tests
function carryPost(dt) {
  const st = this.carry; if (!st || !st.body) return;
  lookCarry(st);
  const show = carryShows({ onFoot: this.footSpeed !== undefined, state: this.footState, armedSword: st.armedSword, armedMusket: st.armedMusket });   // footSpeed: set by js/onfoot/pirate.js each frame (ships never)
  if(st.sword){
    if(!st.swordPlaced)placeSword(st);
    const hol=swordHolstered({on:HOLSTER_ON,armedSword:st.armedSword});
    if (hol !== st.holstered) setSwordSpot(st, hol);
    st.sword.visible=show.sword;
    if(show.sword){if(st.holstered&&(st.hipFitTick-=dt)<=0){st.hipFitTick=.5;refreshHolsterFit(st);}blendHipSword(st,this,dt);}
  }
  if (st.musket) {
    // Live companions share the same cached display model as their captain.
    // A forged replacement owns its geometry and never needs a stock shell.
    const mesh = st.musket;
    if (show.musket && (!st.crew || objLook(st.body)) && !mesh.userData.display && !mesh.userData.forge) {
      const geo = musketDisplay(mesh.userData.id);
      if (geo) {
        useDisplay(mesh,geo);
        st.t = 0; st.sig = null;
      }
    }
    if(show.musket&&(st.t-=dt)<=0){
      st.t=.5;let sig='';st.overlay=this.footMesh;
      st.body.parent.traverse(o=>{if(o.isSkinnedMesh&&!o.userData.carry)sig+=o.id+':'+o.visible+':'+o.geometry.attributes.position?.count+':'+o.geometry.attributes.position?.version+',';});
      const art=(mesh.userData.forge?mesh.getObjectByName('legendaryMusketOrn')?.geometry:mesh.geometry)?.attributes.position;
      if(sig!==st.sig||art!==st.musketArt){st.sig=sig;st.musketArt=art;placeMusket(st);}
    }
    if(show.musket&&st.capeSling)clearCape(st,dt,this.footState);
    st.musket.visible = show.musket;
  }
}
