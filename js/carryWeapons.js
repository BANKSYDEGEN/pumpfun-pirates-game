// [Raul carry] BANKSY 12:02 PM (via Emerly): "if they have a sword item it's carried in their no hook hand & if they have a musket it is on
// their back, make sure didn't overlap with jacket or cape". ON FOOT ONLY (ships draw nothing new: ship perf unchanged), v5 bodies, never crews.
//  - idle sword: leather scabbard on the hip opposite the draw hand; crew keep their original forearm grip.
//  - musket: slung diagonally across the back (muzzle up over the RIGHT shoulder, away from the parrot on the left), rides the spine. Its
//    distance off the back is measured from the displayed body and outfit along the candidate sling
//    line, so every jacket and cape gets its own lift automatically (no table to keep in sync); re-measured when your items change.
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
import { TINTS } from './pirateGLB.js';
import { weaponSections, fitSling, BINS } from './carryFit.js';
import { setScabbard, setSlingKeepers } from './carryScabbard.js';
import { objLook, COMMON_LOOK, wsyncOn } from './onfoot/weaponLook.js';   // [weapon-sync] the pirate's rarity + attachments look
import { decorateSword, decorateMusket, swordTint, musketTint } from './onfoot/weaponDecor.js';

export const CARRY = {
  holster: { x: 0.20, y: 0.47, z: -0.005, tilt: 0.54, out: 0.16 },   // [musket-holster] hip point (of the bind width / height), blade back + out from straight down
  sword: { at: 0.15, scale: 0.8, down: 0.95, out: 0.25 },       // grip along the forearm (world m), blade length scale, blade tilt down (rad) from the forearm's normal, and outwards
  musket: { scale: 0.55, tilt: 0.85, y: 0.63, clear: 0.009, half: 0.028, maxTilt: 0.7 },   // world scale, sling angle from vertical (rad), centre height (of the bind height), clearance + half thickness (bind m)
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
  if (st.sword) { st.sword.removeFromParent(); st.sword = null; st.sheath=null; }
  if (st.musket) { st.keepers?.geometry.dispose();st.keepers=null;st.musket.removeFromParent(); st.musket = null; }
  if (sw) { const fb = boneOf(body, 'forearm' + hand); if (fb) { const m = weaponMesh(swordGeo(sw), low, sw === 'blade_gold'); m.visible = false; m.userData.side = hand; m.userData.id = sw; fb.add(m); st.sword = m; st.swordPlaced = false; st.hand = fb; st.hip = boneOf(body, 'root'); st.holstered = false; st.holsterT = null; st.handT = null; } }
  if (mu) { const sb = boneOf(body, 'spine'); if (sb) { const m = weaponMesh(musketGeo(mu), low, false); m.visible = false; m.userData.id = mu; sb.add(m); st.musket = m; st.sig = null; st.t = 0; } }
  st.swV = -1; st.muV = -1;   // [weapon-sync] fresh meshes: re-dress with the look on the next post
  st.body = body; st.crew = crew; p.addPost?.('carry', carryPost, 4);
}
// [crew-weapons-swap] t2446u: deck / native crew carry like the walking player — sword IN HAND (grip on forearm), musket slung on the BACK
// (same placeMusket holster slot). Was: sword hip-holstered + musket back.
export function placeCarryNow(p) { const st = p?.carry; if (!st?.body) return [];
  if (st.sword) { if (!st.swordPlaced) placeSword(st); setSwordSpot(st, false); st.sword.visible = true; }
  if (st.musket) { placeMusket(st); st.musket.visible = true; }
  return [st.sword, st.musket].filter(Boolean); }

// the sword in the hand: the SWORD PIT's grip frame (forearm -X = towards the hand), the blade turned down + forward
function placeSword(st) {
  const m = st.sword, fb = m.parent; fb.updateWorldMatrix(true, false); fb.getWorldScale(_s); const k = 1 / Math.max(1e-3, _s.x), C = CARRY.sword, L = m.userData.side === 'L';
  const sx = L ? 1 : -1;   // the forearm points at the hand along -X (right) / +X (left: mirrored bone)
  m.scale.setScalar(C.scale * k); m.position.set(sx * C.at * k, 0, 0);
  const blade = new THREE.Vector3(sx * Math.sin(C.down), C.out, Math.cos(C.down)).normalize();
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), blade); st.swordPlaced = true;
}
// [musket-holster] the sword sheathed at the hip opposite its hand: bind space -> root bone space (like placeMusket), hilt up at the belt,
// blade down + back + a little out so the held musket (right side, chest high) and the legs never cut it. Computed once per dress.
function holsterXform(st) {
  const body = st.body, sk = body.skeleton, hb = st.hip, bi = hb && sk.boneInverses[sk.bones.indexOf(hb)]; if (!bi) return null;
  const g = body.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox, H = bb.max.y - bb.min.y, C = CARRY.holster;
  const sx = holsterSide(st.sword.userData.side) === 'L' ? 1 : -1;   // bind space: +x = the pirate's left
  const blade = new THREE.Vector3(sx * Math.sin(C.out), -Math.cos(C.tilt), -Math.sin(C.tilt)).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), blade), s = CARRY.sword.scale * H / 1.75;
  const D = new THREE.Matrix4().compose(new THREE.Vector3(sx * C.x * H / 1.75, bb.min.y + C.y * H, C.z * H / 1.75), q, _v.setScalar(s));
  const M = new THREE.Matrix4().copy(bi).multiply(body.bindMatrix).multiply(D), t = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
  M.decompose(t.p, t.q, t.s); return t;
}
function setSwordSpot(st, hol) {   // only when it changes (no per-frame work / allocation)
  const m = st.sword; st.holstered = hol;
  if (hol) { if (!st.holsterT) st.holsterT = holsterXform(st); const t = st.holsterT; if (!t) { st.holstered = false; return; }
    if (!st.handT) st.handT = { p: m.position.clone(), q: m.quaternion.clone(), s: m.scale.clone() };
    st.hip.add(m); m.position.copy(t.p); m.quaternion.copy(t.q); m.scale.copy(t.s); }
  else if (st.handT) { st.hand.add(m); m.position.copy(st.handT.p); m.quaternion.copy(st.handT.q); m.scale.copy(st.handT.s); }
}
// the musket on the back: bind space (y up, +z front) -> spine bone space (L = boneInverse * bindMatrix * D), lifted off whatever you wear
const HAIR = TINTS.indexOf('hair'), HAIR_SQUASH = 0.45, HAIR_R2 = 0.03 * 0.03;
// [Raul items redo] BANKSY via Emerly: the musket stood a hand off big / long hair (hers: ~20 cm off the back at the butt). Now (1) only hair right
// under the gun counts (3 cm either side of it, was the 5 cm window that caught the middle of a big head of hair), (2) the line is the best fit
// over all tilts (least total gap, never inside anything) instead of a line through two bins, (3) a big head of hair can lower the sling a
// little and lay it flatter (up to 4 heights x 2 angles, the muzzle still over the shoulder) when that hugs the back better
const SLING_DY = [0, -0.05, -0.1, -0.15], SLING_DT = [0, 0.22];
// A wide bell must clear the coat without floating the entire stock off it.
// Measure only the side facing the back, once per shared legendary geometry.
const slingShapes = new WeakMap(), SLING_BINS = 12;
function slingDepth(m) {
  const muzzle = m.userData.forge?.muzzle?.[2] || musketMuzzle(m.userData.id).z;
  const geo = m.getObjectByName('legendaryMusketOrn')?.geometry || (m.userData.display ? m.geometry : null);
  if (!geo) return null;
  let depths = slingShapes.get(geo);
  if (!depths) {
    depths = new Float32Array(SLING_BINS);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const bin = Math.max(0, Math.min(SLING_BINS - 1, (SLING_BINS * p.getZ(i) / muzzle) | 0));
      depths[bin] = Math.max(depths[bin], -p.getX(i));
    }
    slingShapes.set(geo, depths);
  }
  return depths;
}
function placeCrewMusket(st) {
  const body = st.body, m = st.musket, sb = m.parent, sk = body.skeleton, bi = sk.boneInverses[sk.bones.indexOf(sb)]; if (!bi) return;
  const g = body.geometry; if (!g.boundingBox) g.computeBoundingBox(); const H = g.boundingBox.max.y - g.boundingBox.min.y, C = CARRY.musket;
  const s = C.scale * H / 1.75, len = musketMuzzle(m.userData.id).z * s, NB = SLING_BINS, depth = slingDepth(m), meshes = []; body.parent.traverse((o) => { if (o.isSkinnedMesh && !/^pet/.test(o.name) && !o.userData.carry) meshes.push(o); });
  // [capes 2] long / big hair below the shoulders only counts at HAIR_SQUASH of its depth (the gun presses into the hanging hair instead of
  // floating a hand off it); hair above the shoulders (the head) counts in full, so the muzzle never cuts into a head of hair
  const ua = sk.bones.findIndex((b) => /upperarm/i.test(b.name)), ySh = ua >= 0 ? _m.copy(sk.boneInverses[ua]).invert().elements[13] : Infinity;
  const tk = Array.from({ length: NB }, (_, k) => (k + 0.5) / NB);
  // the back's furthest point (min z) in NB bins along a sling line, over the body + every item / gear mesh it wears (not pets, not the parrot)
  const measure = (dir, butt) => { const zb = new Array(NB).fill(0);
    for (const o of meshes) { const P = o.geometry.attributes.position, B = o.geometry.attributes.aBird, T = o === body ? o.geometry.attributes._tint : null; if (!P) continue;
      for (let i = 0; i < P.count; i++) { if (B && B.getX(i) > 0.5) continue; let z = P.getZ(i); const hr = !!T && Math.round(T.getX(i)) === HAIR; if (hr && P.getY(i) < ySh) z *= HAIR_SQUASH; if (z > -0.02) continue;
        const x = P.getX(i) - butt.x, y = P.getY(i) - butt.y, t = (x * dir.x + y * dir.y) / len; if (t < 0 || t > 1) continue;
        const dx = x - dir.x * t * len, dy = y - dir.y * t * len; if (dx * dx + dy * dy > (hr ? HAIR_R2 : 0.0025)) continue; const k = Math.min(NB - 1, (t * NB) | 0); if (z < zb[k]) zb[k] = z; } }
    const need = zb.map((z, k) => z - C.clear - (depth && z < 0 ? Math.max(C.half, depth[k] * s) : C.half)); need.hit = zb.map((z) => z < 0); return need; };
  // the straight line just outside every bin with the least total gap (slopes within maxTilt)
  const fit = (need) => { let best = null; for (let q = 0; q <= 24; q++) { const sl = (q / 12 - 1) * C.maxTilt * len; let z0 = Infinity; for (let k = 0; k < NB; k++) z0 = Math.min(z0, need[k] - sl * tk[k]);
    let gap = 0, n = 0; for (let k = 0; k < NB; k++) if (need.hit[k]) { gap += need[k] - (z0 + sl * tk[k]); n++; } gap /= Math.max(1, n); if (!best || gap < best.gap - 1e-9) best = { z0, slope: sl, gap }; } return best; };   // the gap only where something is under the gun (not the air past the shoulder)
  let pick = null;
  sling: for (const dt of SLING_DT) for (const dy of SLING_DY) {
    const tl = C.tilt + dt, dir = new THREE.Vector3(-Math.sin(tl), Math.cos(tl), 0), cy = g.boundingBox.min.y + (C.y + dy) * H, butt = new THREE.Vector3(0, cy, 0).addScaledVector(dir, -len / 2);
    if ((dt || dy) && cy + dir.y * len / 2 < ySh + 0.06 * H) continue;   // the muzzle stays well over the shoulder
    const f = fit(measure(dir, butt)), cost = f.gap + 0.006 * (dy ? 1 : 0) + 0.006 * (dt ? 1 : 0);   // the base sling wins unless the other clearly hugs better
    if (!pick || cost < pick.cost) pick = { ...f, cost, dir, butt, dy, dt };
    if (!pick.gap || (!dt && !dy && f.gap < 0.03)) break sling; }   // already snug (every bare / short-hair pirate): keep the base sling
  const { dir, butt, slope, z0 } = pick;
  const zMin = z0, dir3 = new THREE.Vector3(dir.x * len, dir.y * len, slope).normalize();
  const Xg = new THREE.Vector3(0, 0, -1).addScaledVector(dir3, dir3.z).normalize(), Zg = dir3, Yg = new THREE.Vector3().crossVectors(Zg, Xg);
  const D = new THREE.Matrix4().makeBasis(Xg, Yg, Zg).scale(_v.setScalar(s)); D.setPosition(butt.x, butt.y, z0);
  _m.copy(bi).multiply(body.bindMatrix).multiply(D); _m.decompose(m.position, m.quaternion, m.scale);
  st.zMin = zMin; st.sling = [+pick.gap.toFixed(3), pick.dy, pick.dt, +slope.toFixed(3)];
}
// Fit along the actual torso line, trying shoulder routes next to bulky
// hair/capes without deliberately pushing through either.
const SLING_TRIES=[[0,0,0],[.12,-.04,-.038],[-.12,-.03,-.034],[.15,-.075,.046],[-.08,-.07,.056],[.29,-.08,.025],[-.20,-.015,-.06],[.14,-.025,-.085],
  [-.34,-.08,-.106],[-.45,-.052,-.135],[-.53,-.058,-.15],[-.50,-.122,-.118],[.14,-.12,-.086],[.36,-.11,-.05],[-.71,-.127,-.167],[-.67,-.080,-.185],[-.70,-.16,-.15],[-.58,-.095,-.202],[-.60,-.06,.14],[-.71,-.08,.17],[.27,.033,.012],[.43,.067,.008],[.48,.055,-.034],[.34,.06,-.052]];
function placeMusket(st) {
  if(st.crew)return placeCrewMusket(st);
  const body=st.body,m=st.musket,sb=m.parent,sk=body.skeleton,bi=sk.boneInverses[sk.bones.indexOf(sb)];if(!bi)return;
  const g=body.geometry;if(!g.boundingBox)g.computeBoundingBox();
  const bb=g.boundingBox,H=bb.max.y-bb.min.y,C=CARRY.musket,s=C.scale*H/1.75;
  const muzzle=m.userData.forge?.muzzle?.[2]||musketMuzzle(m.userData.id).z;
  const len=muzzle*s,shape=weaponSections(m,'gun',0,muzzle),points=[],contact=[];
  // Capture the displayed silhouette in the gun's own reference pose.
  // Long animated hair and fitted clothing no longer act like their bind
  // mesh sits in a different place from the body seen by the player.
  sb.updateWorldMatrix(true,false);
  const ref=new THREE.Matrix4().copy(body.bindMatrix).invert().multiply(new THREE.Matrix4().copy(bi).invert())
    .multiply(new THREE.Matrix4().copy(sb.matrixWorld).invert());
  const model=new THREE.Matrix4(),p0=new THREE.Vector3();
  const ua=sk.bones.findIndex(b=>/upperarm/i.test(b.name)),ySh=ua>=0?_m.copy(sk.boneInverses[ua]).invert().elements[13]:bb.min.y+.65*H;
  body.parent.traverse(o=>{
    if(!o.isSkinnedMesh||o.userData.carry||/^pet/.test(o.name)||(!o.visible&&o!==body&&!o.geometry.syncWardrobe))return;
    if(o===body&&st.overlay?.visible)return;
    const P=o.geometry.attributes.position,B=o.geometry.attributes.aBird,tint=o===body?o.geometry.attributes._tint:null;
    if(!P)return;
    o.updateWorldMatrix(true,false);model.copy(ref).multiply(o.matrixWorld);
    for(let i=0;i<P.count;i++){
      if(P.getY(i)<bb.min.y+.23*H||P.getY(i)>bb.min.y+.98*H||(B&&B.getX(i)>.5))continue;
      (o.skeleton&&o.geometry.attributes.skinIndex&&o.geometry.attributes.skinWeight?o.getVertexPosition(i,p0):p0.fromBufferAttribute(P,i)).applyMatrix4(model);
      if(p0.y<bb.min.y+.27*H||p0.y>bb.min.y+.96*H||p0.z>=-.016)continue;
      points.push(p0.x,p0.y,p0.z);
      if(p0.y<ySh+.025*H&&!(tint&&Math.round(tint.getX(i))===HAIR))contact.push(p0.x,p0.y,p0.z);
    }
  });
  let pick=null;
  for(const [dt,dy,dx] of SLING_TRIES){
    const tl=C.tilt+dt,dir=new THREE.Vector3(-Math.sin(tl),Math.cos(tl),0);
    const cy=bb.min.y+(C.y+dy)*H,butt=new THREE.Vector3(dx*H,cy,0).addScaledVector(dir,-len/2);
    if((dt||dy||dx)&&cy+dir.y*len/2<ySh+.006*H)continue;
    const need=new Array(BINS).fill(Infinity);
    for(let i=0;i<points.length;i+=3){
      const x=points[i]-butt.x,y=points[i+1]-butt.y,t=(x*dir.x+y*dir.y)/len;
      if(t<0||t>=1)continue;
      const k=Math.floor(t*BINS),profile=shape[k],cross=x*dir.y-y*dir.x;
      const width=Math.max(.019,Math.abs(profile.z0===Infinity?0:profile.z0)*s,Math.abs(profile.z1===-Infinity?0:profile.z1)*s);
      if(Math.abs(cross)>width+.024)continue;
      const toward=Math.max(.015,profile.x0===Infinity?0:-profile.x0*s);
      need[k]=Math.min(need[k],points[i+2]-C.clear-toward);
    }
    const f=fitSling(need,len,.24);if(!f)continue;
    // Compare overall standoff as well as the residual gaps. Otherwise
    // a route that grazes only a braid could 'win' while floating off the coat.
    const center=f.z0+.51*f.slope;
    const cost=f.cost+1.36*Math.max(0,-center-.058*H)+.011*Math.abs(dt)+.024*Math.abs(dx)+((dt||dy||dx)? .004:0);
    if(!pick||cost<pick.cost)pick={...f,cost,dir,butt,dy,dt};
    if(!dt&&!dy&&!dx&&f.gap<.023&&center>-.105*H)break;
  }
  if(!pick)pick={dir:new THREE.Vector3(-Math.sin(C.tilt),Math.cos(C.tilt),0),butt:new THREE.Vector3(0,bb.min.y+C.y*H,0),slope:0,z0:-.16*H,gap:0,dy:0,dt:0};
  const {dir,butt,slope,z0}=pick,dir3=new THREE.Vector3(dir.x*len,dir.y*len,slope).normalize();
  const Xg=new THREE.Vector3(0,0,-1).addScaledVector(dir3,dir3.z).normalize(),Yg=new THREE.Vector3().crossVectors(dir3,Xg);
  const D=new THREE.Matrix4().makeBasis(Xg,Yg,dir3).scale(_v.setScalar(s));D.setPosition(butt.x,butt.y,z0);
  _m.copy(bi).multiply(body.bindMatrix).multiply(D);_m.decompose(m.position,m.quaternion,m.scale);
  const keep=[],toGun=D.clone().invert();
  for(const frac of [.24,.58]){
    let best=null;
    for(let i=0;i<contact.length;i+=3){
      const x=contact[i]-butt.x,y=contact[i+1]-butt.y,t=(x*dir.x+y*dir.y)/len;
      const cross=x*dir.y-y*dir.x,depth=(contact[i+2]-z0-slope*t)/s;
      if(Math.abs(t-frac)>.24||Math.abs(cross)>.16*H||depth<.020||depth>.69)continue;
      const score=Math.abs(t-frac)+Math.abs(cross)*2+.14*depth;
      if(!best||score<best.score){
        const anchor=new THREE.Vector3(contact[i],contact[i+1],contact[i+2]).applyMatrix4(toGun);
        if(anchor.x<-.015)best={z:muzzle*t,depth:-anchor.x+.012,cross:anchor.y,az:anchor.z,score};
      }
    }
    if(best)keep.push(best);
  }
  setSlingKeepers(st,keep);
  st.zMin=z0;st.sling=[+pick.gap.toFixed(3),pick.dy,pick.dt,+slope.toFixed(3)];
}
// [weapon-sync] the holstered / carried copies wear the pirate's synced look (Legendary ornaments, rank tint, 3D attachments on the back
// musket). Read from the pirate root each frame (a few parent hops, no allocation); re-dressed only when the int key changes.
function lookCarry(st) {
  const lk = (WSYNC_ON && !st.crew && objLook(st.body)) || COMMON_LOOK;
  if (st.sword && st.swV !== lk.sw) { st.swV = lk.sw; const m = st.sword, id = m.userData.id;
    m.material = id === 'blade_gold' ? mats().g : lookMat(swordTint(lk)); decorateSword(m, id, lk); }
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
    const hol=swordHolstered({on:HOLSTER_ON,armedSword:st.armedSword,crew:st.crew});
    if (hol !== st.holstered) setSwordSpot(st, hol);
    st.sword.visible=show.sword;
    if(show.sword&&!st.crew){
      const source=(st.sword.userData.forge?st.sword.getObjectByName('legendarySwordOrn')?.geometry:st.sword.geometry)?.attributes.position;
      if(source!==st.sheathSource||hol!==st.sheathOn||st.swV!==st.sheathLook){
        st.sheathSource=source;st.sheathOn=hol;st.sheathLook=st.swV;setScabbard(st);
      }
    }
  }
  if (st.musket) {
    // The lightweight art is shared by all players. NPC/crew copies and
    // relics retain their current budgets and art. Do not load a stowed-offscreen gun.
    const mesh = st.musket;
    if (show.musket && !st.crew && !mesh.userData.display && !mesh.userData.forge) {
      const geo = musketDisplay(mesh.userData.id);
      if (geo) {
        mesh.userData.display = true; mesh.geometry = geo;
        const shell = mesh.children.find(node => node.userData.outline);
        if (shell) shell.geometry = geo;
        st.t = 0; st.sig = null;
      }
    }
    if(show.musket&&(st.t-=dt)<=0){
      st.t=.5;let sig='';st.overlay=this.footMesh;
      st.body.parent.traverse(o=>{if(o.isSkinnedMesh&&!o.userData.carry)sig+=o.id+':'+o.visible+':'+o.geometry.attributes.position?.count+':'+o.geometry.attributes.position?.version+',';});
      const art=(mesh.userData.forge?mesh.getObjectByName('legendaryMusketOrn')?.geometry:mesh.geometry)?.attributes.position;
      if(sig!==st.sig||art!==st.musketArt){st.sig=sig;st.musketArt=art;placeMusket(st);}
    }
    st.musket.visible = show.musket;
  }
}
