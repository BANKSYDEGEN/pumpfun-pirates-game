// [v349 money-makers] on-foot PvE: Skeleton Raiders (Smugglers' Cove camp by Dead Man's Cave), Blackwake’s scouts (Temple ruins; legacy stalker ID), Skeleton
// Gladiators + Cursed Captains (the Coliseum Skeleton Horde). Procedural low-poly bodies, simple chase / swing AI, leashed to their camp.
// Your sword / musket reach them through globalThis.PFP_PVE (2 one-line hooks in js/onfoot/battle.js swordHit / shoot); their swings hurt
// you through hurt() (index.js: battle.me.hp, never a haul drop). A kill fires 'pfp-pve-kill' { kind } (contracts, horde).
import * as THREE from 'three';
import { mat, label } from './props.js';
import { RAIDER_WINDUP, RAIDER_RECOVERY, RAIDER_FLINCH, RAIDER_KO, raiderPose, raiderFall, inRaiderArc, pillyHitRadius, pillyAimCylinder, swordDisk, diskShot } from '../../raiderMotion.js';
// [pilly-raiders] BANKSY Dec 7 2026 2:26 AM "Make all skeleton raiders pilly": every SKELETON RAIDER (the cove camp + the story's battery fight)
// wears the Pilly body (js/crewAiPilly.js makePillyRaider: skinned + sword socket on HIGH, the ~3k-tri static Pilly on LOW / phones). Lazy
// import on the first raider (never preloaded: the Nov 8 island crash came from static Pilly imports). The shared raider motion clock drives both skins.
// ?pillyraiders=0 = the old bone raiders.
// [coliseum-pilly] BANKSY Dec 7 2026 3:35 PM "Change the skeleton horde fights in coliseum to pilly too": the Coliseum horde's Skeleton
// Gladiators (and the Cursed Captains, Pilly since v622) wear the same Pilly body + sword socket as the raiders, same lazy import,
// same shared template (LOW: the one shared ~3k-tri liteLow mesh + material). Wave composition and payouts are unchanged.
export const PILLY_RAIDERS = !(typeof location !== 'undefined' && /[?&]pillyraiders=0\b/.test(location.search || ''));
let pillyMod = null;
const pillyLoad = () => (pillyMod ||= import('../../crewAiPilly.js'));
const isLow = (ctx) => ctx.low ?? globalThis.PFP_PVE_LOW ?? (typeof location !== 'undefined' && /[?&]quality=low\b/.test(location.search || ''));
function dressPilly(e, ctx) {
  e.pilly = { pending: true };
  pillyLoad().then(m => m.makePillyRaider({ low: !!isLow(ctx), horde: e.tag === 'horde', armed: e.tag === 'local_patrol' && e.marksman === true })).then(P => {
    if (!e.o.parent || e.dead) { P.dispose?.(); return; }   // already gone
    if (e.musket) e.musket.visible = false;
    // Retire the whole fallback branch once the real rig takes over.
    e.o.userData.hips.removeFromParent();
    e.o.userData = {};
    e.o.add(P.root); e.pilly = P; e.o.userData.pilly = P;
  }).catch(err => { e.pilly = null; console.warn('[pilly-raiders] fallback to the bone raider', err); });
}

const BONE = 0xe9e1c8, BONED = 0xb9ae90;
const KINDS = {
  raider:    { hp: 45, dmg: 7,  speed: 3.1, reach: 1.7, cool: 1.3, scale: 1.0, bone: BONE, cloth: 0x7b2a1c, eye: 0xff3b2a, name: 'SKELETON RAIDER' },
  stalker:   { hp: 38, dmg: 6,  speed: 3.4, reach: 1.6, cool: 1.0, scale: 1.0, bone: 0x1f2a1c, cloth: 0x2f4a22, eye: 0xffe24a, name: 'BLACKWAKE SCOUT' },
  gladiator: { hp: 45, dmg: 7,  speed: 3.0, reach: 1.7, cool: 1.25, scale: 1.0, bone: BONE, cloth: 0x8a6a2a, eye: 0x6ad8ff, name: 'PILLY GLADIATOR' },
  captain:   { hp: 140, dmg: 13, speed: 2.7, reach: 2.1, cool: 1.5, scale: 1.35, bone: 0xd8cfb0, cloth: 0x3a0f2a, eye: 0xff2a6a, name: 'CURSED CAPTAIN' },
};
export const PVE_KINDS = KINDS;
const G = {};
const geo = (k, f) => (G[k] ||= f());
function skeleton(K) {
  const g = new THREE.Group(), B = mat(K.bone), C = mat(K.cloth), E = mat(K.eye, { emissive: K.eye, emissiveIntensity: 1 });
  function add(parent, x, y, z, geom, material = B) {
    const obj = geom ? new THREE.Mesh(geom, material) : new THREE.Group();
    obj.position.set(x,y,z); parent.add(obj); return obj;
  }
  const hips = add(g,0,.74,0), torso = add(hips,0,0,0), head = add(torso,0,.7,0);
  const skull = add(head,0,.18,0,geo('skull', () => new THREE.SphereGeometry(.2,10,8))); skull.scale.set(1,1.05,1.1);
  add(head,0,.025,.04,geo('jaw', () => new THREE.BoxGeometry(.22,.09,.2)));
  for (const s of [-1,1]) {
    add(head,s*.075,.19,.183,geo('socket', () => new THREE.SphereGeometry(.069,8,5)),mat(0x251b1a));
    add(head,s*.075,.19,.238,geo('eye', () => new THREE.SphereGeometry(.03,6,4)),E);
  }
  add(torso,0,.34,0,geo('spine', () => new THREE.CylinderGeometry(.05,.05,.71,6)));
  add(torso,0,.58,0,geo('clavicle', () => new THREE.CylinderGeometry(.035,.035,.48,6))).rotation.z = Math.PI/2;
  for (let i = 0; i < 3; i++) add(torso,0,.54-i*.12,.02,geo('rib'+i, () =>
    new THREE.TorusGeometry(.17-i*.02,.025,4,10,Math.PI*1.4))).rotation.set(Math.PI/2,0,Math.PI*.8);
  add(hips,0,.02,0,geo('pelvis', () => new THREE.BoxGeometry(.34,.1,.18)));
  add(hips,0,-.02,0,geo('sash', () => new THREE.BoxGeometry(.4,.22,.22)),C);
  const legs = [], arms = [], knees = [], elbows = [], feet = [];
  for (const s of [-1,1]) {
    const leg = add(hips,s*.11,0,0), knee = add(leg,0,-.35,0);
    const arm = add(torso,s*.24,.58,0), elbow = add(arm,0,-.30,0);
    for (const bone of [leg,knee]) add(bone,0,-.175,0,geo('leg', () => new THREE.CylinderGeometry(.045,.033,.36,6)));
    for (const bone of [arm,elbow]) add(bone,0,-.15,0,geo('arm', () => new THREE.CylinderGeometry(.037,.028,.31,6)));
    const ankle = add(knee,0,-.35,0);
    add(ankle,0,0,.046,geo('foot', () => new THREE.BoxGeometry(.108,.08,.19)),mat(BONED)); feet.push(ankle);
    legs.push(leg); arms.push(arm); knees.push(knee); elbows.push(elbow);
  }
  const wrist = add(elbows[0],0,-.30,0);
  add(wrist,0,.45,0,geo('blade', () => new THREE.BoxGeometry(.045,.75,.08)),mat(0xb8bcc4, {emissive:0x111111}));
  add(wrist,0,.08,0,geo('guard', () => new THREE.BoxGeometry(.06,.05,.23)),mat(0xb58531));
  add(wrist,0,0,0,geo('grip', () => new THREE.CylinderGeometry(.037,.037,.19,6)),mat(0x472418));
  if (K === KINDS.captain) {
    add(head,0,.42,0,geo('hat', () => new THREE.ConeGeometry(.34,.24,3)),mat(0x161616)).rotation.y = Math.PI/6;
    add(torso,0,.26,0,geo('coat', () => new THREE.CylinderGeometry(.22,.34,.75,6,1,true)),mat(K.cloth,{side:THREE.DoubleSide}));
  } else add(head,0,.28,0,geo('band', () => new THREE.CylinderGeometry(.21,.21,.07,8)),C);
  g.scale.setScalar(K.scale);
  g.userData = { hips, torso, head, legs, arms, knees, elbows, feet, wrist, pose: {}, gait: 0 };
  return g;
}

function poseSkeleton(e, moving, chase, dt, t) {
  const rig = e.o.userData;
  const { hips, torso, head, legs, arms, knees, elbows, feet, wrist } = rig;
  const { coil, drive, follow, flinch } = raiderPose(rig.pose, e.swing, e.windup, e.hitT);
  rig.gait += ((moving ? (chase ? 1 : .65) : 0) - rig.gait) * (1 - Math.exp(-dt * 14));
  const sway = Math.sin(e.walk) * rig.gait, rest = Math.sin(t * 2.25 + e.id) * (1 - rig.gait);
  // Plant the longer of the two articulated legs. The swinging knee folds on
  // the forward pass, then opens before the next heel strike.
  let floor = 0;
  for (let i=0; i<2; i++) {
    const side = i ? 1 : -1;
    const bend = .12 + .61 * rig.gait * Math.max(0,side*Math.cos(e.walk)) + .33*coil + .21*flinch;
    const stride = -.55 * side * sway - .5*bend;
    legs[i].rotation.x = stride;
    knees[i].rotation.x = bend;
    feet[i].rotation.x = -stride-bend;
    floor = Math.max(floor,.35 * (Math.cos(stride) + Math.cos(stride+bend)));
  }
  hips.position.y = floor + .04;
  torso.rotation.set(.035 + .09*rig.gait - .13*coil + .16*drive - .29*flinch,
    .12*sway - .52*coil + .22*drive + .36*follow, -.04*sway + .09*flinch, 'YXZ');
  head.rotation.set(-.6*torso.rotation.x + .026*rest, -.76*torso.rotation.y, -.08*flinch);
  arms[0].rotation.x = -.57 - .35*sway - 1.43*coil - .92*drive - .08*follow + .08*rest;
  elbows[0].rotation.x = -.53 - .65*coil + .40*drive;
  arms[1].rotation.x = -.19 + .42*sway - .77*coil + .60*drive;
  elbows[1].rotation.x = -.46 - .48*rig.gait;
  // +Y blade, aimed about the wrist rather than rotating the entire arm
  // through the floor. The tip crosses +Z on the contact frame.
  wrist.rotation.x = .5 - 1.28*coil + .96*drive + .62*follow - arms[0].rotation.x - elbows[0].rotation.x;
  wrist.rotation.z = .17 + .35*coil + .05*drive - .62*follow;
  wrist.visible = !e.musket?.visible;
}
// ctx: { scene/root (THREE.Group to add to), ground(x,z), blocked(x,z), me() -> {x,z,y,alive}, hurt(n, kind), say(msg) }
export function createEnemies(ctx) {
  const root = new THREE.Group(); root.name = 'mm_enemies'; ctx.root.add(root);
  const list = [];
  let uid = 0;
  function spawn(kind, x, z, opt = {}) {
    const K = KINDS[kind]; if (!K) return null;
    const o = skeleton(K); const y = ctx.ground(x, z); o.position.set(x, y, z); root.add(o);
    const hpBar = label('', { w: 128, h: 22, sx: 1.1 }); hpBar.position.y = 2.25 * (K.scale || 1) / (o.scale.x || 1); o.add(hpBar);
    const e = { id: ++uid, kind, K, o, x, z, hx: opt.home?.[0] ?? x, hz: opt.home?.[1] ?? z, leash: opt.leash ?? 16, hp: opt.hp ?? K.hp, max: opt.hp ?? K.hp, cool: 0.6 + Math.random(), yaw: Math.random() * 6.28,
      dead: 0, walk: 0, swing: 0, windup: RAIDER_WINDUP, tag: opt.tag || '', aggro: opt.aggro ?? 13, bar: hpBar, hitT: 0 };
    if (typeof opt.onDefeat === 'function') e.onDefeat = opt.onDefeat;
    drawBar(e); list.push(e); if ((kind === 'stalker' || kind === 'raider' || kind === 'captain' || kind === 'gladiator') && PILLY_RAIDERS && typeof document !== 'undefined' && opt.pilly !== false) dressPilly(e, ctx); return e;
  }
  function drawBar(e) { const c = e.bar.material.map.image, g = c.getContext('2d'); g.clearRect(0, 0, 128, 22); if (e.hp >= e.max || e.dead) { e.bar.visible = false; e.bar.material.map.needsUpdate = true; return; }
    e.bar.visible = true; g.fillStyle = '#161616'; g.fillRect(0, 0, 128, 22); g.fillStyle = e.kind === 'captain' ? '#c2185b' : '#d8322f'; g.fillRect(3, 3, 122 * Math.max(0, e.hp) / e.max, 16); e.bar.material.map.needsUpdate = true; }
  function damage(e, n, from) {
    if (!e || e.dead) return false; e.hp -= n; e.hitT = RAIDER_FLINCH; drawBar(e);
    if (e.hp <= 0) { e.dead = RAIDER_KO; e.swing = e.wind = 0; e.aim = null; e.hp = 0; e.bar.visible = false;
      try { e.onDefeat?.(); } catch {}
      if (ctx.emitKills !== false) try { dispatchEvent(new CustomEvent('pfp-pve-kill', { detail: { kind: e.kind, tag: e.tag, id: e.id, x: e.x, z: e.z, from } })); } catch {} }
    return true;
  }
  function remove(e) { try { e.pilly?.dispose?.(); } catch {}
    e.bar.material.map.dispose(); e.bar.material.dispose(); root.remove(e.o); const i = list.indexOf(e); if (i >= 0) list.splice(i, 1); }
  function clear(tag = null) { for (const e of [...list]) if (tag === null || e.tag === tag) remove(e); }
  const alive = (tag = null) => list.filter(e => !e.dead && (tag === null || e.tag === tag));
  // These guards apply only to the jungle encounter, not scripted arena or story fights.
  const scoutOpen = (x, z) => !ctx.insideSafe?.(x, z);
  const hordeHasFloor=(e)=>e.tag==='horde'&&!!ctx.hordeFloor;
  const canHit = (e, x, z) => {
    if(hordeHasFloor(e)){
      const m=ctx.me?.();
      if(!m?.alive || !ctx.hordeFloor(m.x,m.z,m.y) || !ctx.hordeFloor(x,z,m.y) || !ctx.hordeFloor(e.x,e.z))return false;
    }
    return e.kind !== 'stalker' || (scoutOpen(x, z) && scoutOpen(e.x, e.z));
  };
  // Real Pilly bodies share a forgiving footprint in every land encounter;
  // pending / disabled art and ordinary bone raiders retain their original rules.
  const pillyRadius=pillyHitRadius;
  function aimables(){
    const p=ctx.me?.();
    if(!p?.alive)return [];
    return list.filter(e=>canHit(e,p.x,p.z)).map(e=>pillyAimCylinder(e,ctx.ground)).filter(Boolean);
  }
  // sword arc from the walker (battle.js swordHit): W position, f forward, S { reach, arc, dmg }
  function sword(W, f, S) {
    let any = false; for (const e of list) { if (e.dead || !canHit(e, W.x, W.z)) continue; const dx = e.x - W.x, dz = e.z - W.z, r = pillyRadius(e);
      if (r) {
        if (!swordDisk(dx,dz,f,S.reach || 2.2,S.arc || 1.2,r)) continue;
      } else {
        const d = Math.hypot(dx, dz); if (d > (S.reach || 2.2) + 0.7 * (e.K.scale || 1)) continue;
        const ang = d < 0.05 && e.kind === 'stalker' ? 0 : Math.acos(Math.max(-1, Math.min(1, (dx * f.x + dz * f.z) / Math.max(0.01, d))));
        if (ang > (S.arc || 1.2) + 0.15) continue;
      }
      if (S.clearPath && !S.clearPath(e.x, e.z)) continue;
      damage(e, S.dmg || 25, 'sword'); any = true;
    }
    return any;
  }
  // a musket ball along f from (x, z), first enemy within `best` metres: damage it, return { a } (its distance) or null
  function shot(x, z, f, best, dmg, vOk=null) {
    let hit = null, ha = best; for (const e of list) { if (e.dead || !canHit(e, x, z)) continue; const dx = e.x - x, dz = e.z - z, a = dx * f.x + dz * f.z, r = pillyRadius(e);
      if (r) {
        const body=pillyAimCylinder(e,ctx.ground);
        const contact=diskShot(dx,dz,f,r,ha, vOk&&body ? d=>vOk(d,body[3],body[4]) : null);
        if(contact!==null){ha=contact;hit=e;}
        continue;
      }
      if (a < 0.3 || a > ha) continue;
      if (Math.abs(dx * f.z - dz * f.x) <= 0.55 * (e.K.scale || 1)) { ha = a; hit = e; } }
    if (!hit) return null; damage(hit, dmg || 34, 'musket'); return { a: ha, x: pillyRadius(hit) ? x + ha*f.x : hit.x, z: pillyRadius(hit) ? z + ha*f.z : hit.z, y: ctx.ground(hit.x, hit.z) + 1.2 };
  }
  let clock = 0;
  function tick(dt, t) {
    // The camp/horde caller passes dt alone. Patrol supplies its own clock.
    clock = Number.isFinite(t) ? t : clock + dt;
    t = clock;
    const me = ctx.me(); let near = false;
    const blocked = (x, z, e) => (hordeHasFloor(e) && !ctx.hordeFloor(x,z)) || (e.kind === 'stalker' && !scoutOpen(x, z)) || ctx.blocked?.(x, z, e);
    for (const e of [...list]) {
      const o = e.o, K = e.K;
      if (!o.parent) continue; // a previous strike may have ended and cleared this encounter
      if (e.dead) {
        e.dead -= dt;
        if (e.dead <= 0) remove(e);
        else raiderFall(o, e.dead, ctx.ground(e.x,e.z), K.scale, !!e.pilly?.root);
        continue;
      }
      const prevSwing = e.swing;
      e.swing = Math.max(0, e.swing - dt);
      e.cool = Math.max(0, e.cool - dt); e.hitT = Math.max(0, e.hitT - dt);
      let tx = e.hx, tz = e.hz, chase = false, hold = false;
      if (ctx.directive) {
        ({ x: tx, z: tz, chase, hold = false } = ctx.directive(e, me, dt, t));
        near ||= chase;
      } else if (me && me.alive) { const dm = Math.hypot(me.x - e.x, me.z - e.z), dh = Math.hypot(me.x - e.hx, me.z - e.hz);
        if (dm < e.aggro && dh < e.leash + 6 && canHit(e, me.x, me.z)) { tx = me.x; tz = me.z; chase = true; near = true; } }
      const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz);
      let moving = false;
      if (prevSwing > 0 && !ctx.windup) {
        // Hold facing through the strike. Re-check at the crossing, once,
        // even when a long frame skips the exact contact sample.
        hold = true;
        if (prevSwing > RAIDER_RECOVERY + 1e-9 && e.swing <= RAIDER_RECOVERY + 1e-9) {
          const target = ctx.me();
          if (target?.alive && !e.hitT && chase && canHit(e,target.x,target.z) &&
              inRaiderArc(e,target) && (target.y == null || Math.abs(target.y - ctx.ground(e.x,e.z)) < 1.5) &&
              !blocked((target.x+e.x)*.5,(target.z+e.z)*.5,e))
            ctx.hurt?.(K.dmg,e.kind,e);
        }
      } else if (chase && d <= K.reach) { // swing
        if (d > 0.001) e.yaw = Math.atan2(dx, dz);
        if (e.cool <= 0 && e.hitT <= 0) {
          e.cool = K.cool;
          e.windup = ctx.windup?.(e) || RAIDER_WINDUP;
          e.swing = e.windup + RAIDER_RECOVERY;
        }
      } else if (d > (chase ? K.reach * 0.8 : 0.8)) {
        const sp = (chase ? K.speed : K.speed * 0.45) * dt, nx = e.x + dx / d * sp, nz = e.z + dz / d * sp;
        if (!blocked(nx, nz, e)) { e.x = nx; e.z = nz; moving = true; } else if (!blocked(nx, e.z, e)) { e.x = nx; moving = true; } else if (!blocked(e.x, nz, e)) { e.z = nz; moving = true; }
        e.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - e.yaw), Math.cos(Math.atan2(dx, dz) - e.yaw)) * Math.min(1, dt * 8);
      }
      // separate from the others (no stacking)
      if (!hold) for (const q of list) if (q !== e && !q.dead) { const sx = e.x - q.x, sz = e.z - q.z, sd = Math.hypot(sx, sz); const spacing=ctx.separation??0.9; if (sd > 0.01 && sd < spacing) { const n = (spacing - sd) * 0.5 / sd, nx = e.x + sx * n, nz = e.z + sz * n;
        if ((!ctx.directive && e.kind !== 'stalker' && !hordeHasFloor(e)) || !blocked(nx, nz, e)) { e.x = nx; e.z = nz; } } }
      e.walk += moving ? dt * (chase ? 9 : 5) : 0;
      o.position.set(e.x, ctx.ground(e.x, e.z), e.z); o.rotation.y = e.yaw;
      if (e.pilly?.update) e.pilly.update({ moving, chase, swing: e.swing, windup: e.windup,
        hitT: e.hitT, dt, t, still: !moving && !(e.swing > 0) });
      else poseSkeleton(e, moving, chase, dt, t);
    }
    return near;
  }
  return { root, list, aimables, spawn, damage, remove, clear, alive, sword, shot, tick, KINDS };
}
