// [backpack-pvp] BANKSY t1706u "If I shoot a player my crew shoots their crew" (+ the sword version):
//   you SHOOT a pirate (musket hit)  -> crew mode 'gun':   your shore crew hold a firing line near you, face THEIR crew and fire staggered
//                                       musket volleys (muzzle flash + smoke puff + tracer + hit spark, rival crew skirmish HP)
//   you SWING at a pirate (sword hit) -> crew mode 'sword': your crew draw cutlasses, rush THEIR crew and clash blades
//   switching weapons switches the crew mode live. Targets are ONLY enemyCrew[i % enemyCrew.length]: never the enemy captain, and an
//   enemy with 0 crew means your crew holds fire. Never inside an Island Safe Zone (attacker captain, crew member or target).
//   COSMETIC like the arena itself: crew skirmish HP is local to each screen (no gold, no K/D, no saves). Synced by two small fields in
//   the battle state you already send: cm (1 gun | 2 sword) + ct (target pirate id), so the other pirates see your crew attack too.
// No three.js import: THREE is injected (dock/index.js) so the logic + event log is unit-testable in node.
import { makeMover } from './followPath.js';
import { nextCrewSwing } from './shoreCrew.js';
export const CREW_FIGHT_ON = !(typeof location !== 'undefined' && /[?&]crewfight=0(&|$)/.test(location.search || ''));
// Cosmetic health uses the same text-free native strip, kept in a
// separate presentation slot from the real PVE shore roster's health.
export function createCrewSkirmishHud({healthStrip,updateHp,tickCrewHp,releaseCrewHp}){
  const hud=new WeakMap();
  return {
    hit(c,hp,max,previous,ally){if(!c.p?.object)return;let v=hud.get(c);if(!v){v={p:c.p,healthHud:{ally,bar:healthStrip(c.p.object)}};hud.set(c,v);}Object.assign(v.healthHud,{hp,max,ally});updateHp(v.healthHud,previous);if(c.healthHud?.bar?.visible)v.healthHud.bar.visible=false;},
    tick(c,dt,me){const v=hud.get(c);if(!v)return;Object.assign(v,{x:c.x,z:c.z,shoreDead:c.shoreDead,spectating:c.spectating,zip:c.zip,body:c.body});tickCrewHp(v,dt,me);if(c.healthHud?.bar?.visible)v.healthHud.bar.visible=false;},
    release(c){const v=hud.get(c);if(v){releaseCrewHp(v);hud.delete(c);}}
  };
}
export const CREW_MODE = Object.freeze({ gun: 1, sword: 2 });
export const CF = Object.freeze({ holdS: 8, gunEvery: 1.5, gunStagger: 0.35, gunDmg: 25, swordEvery: 0.8, swordDmg: 20, reach: 1.25, rush: 5.2,
  range: 45, lineMax: 6.5, hp: 100, koS: 2.5 });

/** battle attack kind -> crew mode: 1 swing = sword, 2 fire = gun. */
export const crewModeFor = (kind) => (kind === 2 || kind === 'gun' || kind === 'shoot' || kind === 'musket' ? 'gun' : kind === 1 || kind === 'sword' || kind === 'melee' || kind === 'cutlass' ? 'sword' : null);
export const modeCode = (m) => CREW_MODE[m] || 0;
export const modeOfCode = (c) => (c === 1 ? 'gun' : c === 2 ? 'sword' : null);
/** attacker i -> defenders[i % n]; [] when the enemy has no crew (never the captain). */
export function crewTargets(attackers = [], defenders = []) {
  const D = (defenders || []).filter(Boolean); if (!D.length) return (attackers || []).map(() => null);
  return (attackers || []).map((_, i) => D[i % D.length]);
}

/**
 * @param o.crewOf(id)   -> crew list ('me' = yours) of { x, z, yaw, speed, p: { object } }
 * @param o.captainOf(id)-> { x, z } | null
 * @param o.inSafe(x, z) -> bool (HARBOR frame)
 * @param o.ground(x, z) -> y   o.rayTrees(origin, direction, min, max) -> hit t or null
 * o.THREE / o.scene optional (fx)   o.now() seconds
 */
export function createCrewFight({ crewOf, captainOf, inSafe = () => false, ground = () => 0, rayTrees = null, THREE = null, scene = null, sfx = null, now = () => performance.now() / 1000, isSquadMate = () => false, flagEscort = () => null, sameTeam = () => false, walkBlocked = null, strikeClear = () => true, nativeStance = false, healthHud = null, weaponReady = () => true, muzzleOf = null } = {}) {
  const fights = new Map();                 // attackerId -> { mode, target, until, t0 }
  let hp = new WeakMap(), cool = new WeakMap(), peeks=new WeakMap();const wounds = new Map();
  const available=c=>!!c&&Number.isFinite(c.x+c.z)&&c.p?.object?.visible!==false&&!c.shoreDead&&!c.spectating&&!c.zip&&!c.body?.swim&&!c.body?.air&&!c.body?.climb&&!c.p?.object?.userData?.canoeSeat;
  let moving=null,movingMelee=false,contacts=[],opposition=[];const bypasses=new WeakMap();
  // Rival bodies are solid for local cosmetic movement too, but rival
  // actors are not friendly barrel blockers or new damage targets.
  const contactBlocked=(list,x,z,px,pz)=>list.some(q=>q!==moving&&((q.x-x)**2+(q.z-z)**2)<.81&&((q.x-x)**2+(q.z-z)**2)<((q.x-px)**2+(q.z-pz)**2)-1e-6&&Math.abs((q.y??ground(q.x,q.z))-ground(x,z))<1.2);
  const mover=walkBlocked?makeMover((x,z,px,pz)=>walkBlocked(x,z,px,pz)||inSafe(x,z)||contactBlocked(contacts,x,z,px,pz)||(movingMelee&&contactBlocked(opposition,x,z,px,pz)),[.45,-.45,.9,-.9,1.35,-1.35]):null;
  function moveCrew(c,dx,dz,dt,meleeTarget=null){
    const x=c.x,z=c.z,span=Math.hypot(dx,dz);moving=c;movingMelee=!!meleeTarget;
    try{
      if(mover){
        // One short, fixed passing point beside a nearby rival model.
        // Finish that leg before returning to the intended melee target.
        // This avoids oscillating between straight rush and a sidestep.
        let plan=meleeTarget?bypasses.get(c):null;
        if(plan&&(plan.target!==meleeTarget||!opposition.includes(plan.blocker)||
          Math.hypot(plan.blocker.x-plan.bx,plan.blocker.z-plan.bz)>.45||Math.hypot(plan.x-x,plan.z-z)<.22||Math.hypot(plan.x-x,plan.z-z)>2.2))plan=null;
        if(!plan&&meleeTarget&&span>.025){
          const ux=dx/span,uz=dz/span;let closest=Infinity,blocker=null;
          for(const q of opposition){
            if(q===meleeTarget)continue;
            const ox=q.x-x,oz=q.z-z,a=ox*ux+oz*uz,d=Math.hypot(ox,oz);
            if(a<.05||d>=1.65||Math.abs(ox*uz-oz*ux)>1.02||d>=closest||Math.abs((q.y??ground(q.x,q.z))-ground(x,z))>=1.2)continue;
            blocker=q;closest=d;
          }
          if(blocker){
            const cross=(blocker.x-x)*uz-(blocker.z-z)*ux;
            const side=Math.abs(cross)>.08?-Math.sign(cross):(c.shoreSlot??0)%2?1:-1;
            plan={blocker,target:meleeTarget,bx:blocker.x,bz:blocker.z,ux,uz,side,stuck:0};
            plan.x=plan.bx-ux*.45+uz*side*1.2;plan.z=plan.bz-uz*.45-ux*side*1.2;
          }
        }
        if(plan){
          bypasses.set(c,plan);
          const ax=plan.x-x,az=plan.z-z,n=Math.hypot(ax,az)||1e-6,step=Math.min(span,n);
          mover(c,ax/n*step,az/n*step);
          plan.stuck=Math.hypot(c.x-x,c.z-z)<.015?plan.stuck+dt:0;
          if(plan.stuck>.3){plan.side*=-1;plan.stuck=0;
            plan.x=plan.bx-plan.ux*.45+plan.uz*plan.side*1.2;plan.z=plan.bz-plan.uz*.45-plan.ux*plan.side*1.2;}
        }else{bypasses.delete(c);mover(c,dx,dz);}
      }else{c.x+=dx;c.z+=dz;}
    }finally{moving=null;movingMelee=false;}
    c.speed=Math.hypot(c.x-x,c.z-z)/Math.max(.001,dt);
  }
  function blockedBarrel(c,d){if(!walkBlocked)return false;const dx=d.x-c.x,dz=d.z-c.z,span=Math.hypot(dx,dz);if(span<.55)return false;const ux=dx/span,uz=dz/span;return contacts.some(q=>{if(q===c||q===d)return false;const x=q.x-c.x,z=q.z-c.z,t=x*ux+z*uz;return t>.15&&t<span-.15&&Math.abs(x*uz-z*ux)<.62&&Math.abs((q.y??ground(q.x,q.z))-(ground(c.x,c.z)*(1-t/span)+ground(d.x,d.z)*t/span))<1.45;});}
  const ko = new Map(); // pending cosmetic recoveries, independent of active fights
  const log = [];                           // { t, kind: 'shot' | 'slash', by, i, target, victim }
  const fx = [];
  // All puffs have the same immutable sphere. Scale and opacity remain
  // individual; share only geometry across overlapping effects.
  let puffGeo=null,puffRefs=0;
  function releaseEffect(e){
    scene?.remove(e.m);
    if(e.sharedPuff){if(--puffRefs===0){puffGeo.dispose();puffGeo=null;}}
    else e.m.geometry?.dispose?.();
    e.m.material?.dispose?.();
  }
  function engage(attacker, mode, target, t = now()) {
    if (!CREW_FIGHT_ON || !attacker || !target || attacker === target || !modeCode(mode) || sameTeam(attacker,target)) return false;
    // [v328] Harbor squad: crew never fight squadmates (or their captain)
    if ((attacker === 'me' && isSquadMate(target)) || (target === 'me' && isSquadMate(attacker))) { stop(attacker); return false; }
    const f = fights.get(attacker);
    if (f && f.mode === mode && f.target === target) { f.until = t + CF.holdS; return true; }
    if(f)stop(attacker);
    fights.set(attacker, { mode, target, until: t + CF.holdS, t0: t, actors:new Set() });   // a new mode / target: switch at once
    for (const c of crewOf(attacker) || []) cool.set(c, (crewOf(attacker).indexOf(c)) * CF.gunStagger);
    return true;
  }
  // Automatic escort engagements use the same crew-vs-crew cosmetic
  // fight as manual swings/shots, never captain damage or new reward receipts.
  function protect(attacker,mode,target,t=now()){
    const guard=flagEscort(attacker);
    if(!guard?.rivals?.includes(target)||!engage(attacker,mode,target,t))return false;
    fights.get(attacker).escort=true;return true;
  }
  function stopProtection(attacker){if(fights.get(attacker)?.escort)stop(attacker);}
  function stop(attacker) { const f = fights.get(attacker); if (!f) return; fights.delete(attacker); for (const c of new Set([...f.actors,...(crewOf(attacker)||[])])) { if(!c.shoreFight)c.fight = null; peeks.delete(c);bypasses.delete(c);showWeapon(c, null); } }
  function setMode(attacker,mode){const f=fights.get(attacker);if(!f||f.escort)return false;if(!modeCode(mode)){stop(attacker);return false;}if(f.mode===mode)return true;f.mode=mode;for(const c of f.actors){bypasses.delete(c);showWeapon(c,null);cool.set(c,Math.max(cool.get(c)||0,(c.shoreSlot||0)*CF.gunStagger));}return true;}
  const safeAt = (p) => !!p && inSafe(p.x, p.z);
  // ---- fx (only with THREE) ----
  function weaponOf(c, mode) {
    if (!THREE || !c?.p?.object) return null; const o = c.p.object, u = o.userData; if (!u._cfW) {
      const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a1c, roughness: 0.8 }), steel = new THREE.MeshStandardMaterial({ color: 0xd8dde3, metalness: 0.85, roughness: 0.3 }), brass = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.35 });
      const gun = new THREE.Group(); const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.55), wood); stock.position.z = 0.05; gun.add(stock);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.85, 6), steel); bar.rotation.x = Math.PI / 2; bar.position.set(0, 0.04, 0.6); gun.add(bar);
      gun.position.set(0.22, 1.32, 0.32); gun.name = 'crew_musket';
      const sword = new THREE.Group(); const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.85, 0.012), steel); blade.position.y = 0.5; sword.add(blade);
      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 4, 8, Math.PI), brass); guard.position.y = 0.08; sword.add(guard);
      sword.position.set(0.32, 1.05, 0.28); sword.rotation.x = 0.9; sword.name = 'crew_cutlass';
      gun.visible = sword.visible = false; o.add(gun, sword); u._cfW = { gun, sword };
    }
    return u._cfW;
  }
  function showWeapon(c, mode, attacker=null) { if(nativeStance){if(!mode){c.skirmishPose=null;return;}c.skirmishPose??={skirmish:true,shoreStrike:0,shoreRecoil:0,shoreReload:0,shoreFlinch:0,shorePitch:0};c.skirmishPose.remote=attacker!=='me';return;}const w = c?.p?.object?.userData?._cfW || (mode ? weaponOf(c, mode) : null); if (!w) return; w.gun.visible = mode === 'gun'; w.sword.visible = mode === 'sword'; }
  function puff(pos, color, size, life, rise = 0) {
    if (!THREE || !scene || fx.length>=96) return; puffGeo ||= new THREE.SphereGeometry(1, 8, 6); const m = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
    m.position.copy(pos); m.scale.setScalar(size); scene.add(m); puffRefs++; fx.push({ m, life, t: 0, size, rise, sharedPuff:true });
  }
  function tracer(a, b) {
    if (!THREE || !scene || fx.length>=96) return; const g = new THREE.BufferGeometry().setFromPoints([a, b]);
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.95 })); scene.add(l); fx.push({ m: l, life: 0.25, t: 0, line: true });
  }
  // A passive crew victim has no attacking pose or battle rig. Give its
  // already-loaded visual figure a short hit lean without constructing a
  // weapon, attaching bones, or touching the collision root. Restore the
  // original figure before any active stance or its legal muzzle query.
  function clearPassiveHit(w){if(!w?.hitFig)return;w.hitFig.rotation.x=w.hitRx;w.hitFig.rotation.z=w.hitRz;w.hitFig=null;w.hitUntil=0;}
  function passiveHit(c,w,t){
    if(!w.hitFig)return;
    if(t>=w.hitUntil||c.fight||c.shoreFight||c.skirmishPose){clearPassiveHit(w);return;}
    const h=Math.max(0,Math.min(1,(w.hitUntil-t)/.2)),shock=h*(1-h*h*h)*1.9;
    w.hitFig.rotation.x=w.hitRx-.13*shock;w.hitFig.rotation.z=w.hitRz+.075*shock;
  }
  function hitCrew(victim, dmg,owner,t) {
    const before=hp.get(victim)??CF.hp,h=before-dmg;
    clearPassiveHit(wounds.get(victim));
    if(h<=0){hp.set(victim,CF.hp);ko.set(victim,CF.koS);wounds.delete(victim);healthHud?.release?.(victim);}else{
      hp.set(victim,h);const w={owner,until:t+12};wounds.set(victim,w);healthHud?.hit?.(victim,h,CF.hp,before,owner==='me');
      if(nativeStance&&!victim.skirmishPose&&!victim.fight&&!victim.shoreFight){
        const fig=victim.p?.object?.children?.find(q=>q.name==='pirate-v4'&&q.userData?.v4);
        if(fig){w.hitFig=fig;w.hitRx=fig.rotation.x;w.hitRz=fig.rotation.z;w.hitUntil=t+.2;}
      }
    }
    if(victim.skirmishPose)victim.skirmishPose.shoreFlinch=.2;
  }
  const V = (x, y, z) => (THREE ? new THREE.Vector3(x, y, z) : { x, y, z });
  function tick(dt, t = now()) {
    for (const [a, f] of [...fights]) {
      // [v328] if a Harbor squad forms mid-fight, stop immediately
      if (sameTeam(a,f.target)||(a === 'me' && isSquadMate(f.target)) || (f.target === 'me' && isSquadMate(a))) { stop(a); continue; }
      const mine = (crewOf(a)||[]).filter(available), theirs = (crewOf(f.target)||[]).filter(available), cap = captainOf(a), foe = captainOf(f.target);
      contacts=[...mine,...(cap?[cap]:[])];
      for(const c of f.actors)if(!mine.includes(c)){
        bypasses.delete(c);
        // A local native crewman can leave this skirmish's existing
        // eligibility while the others keep fighting. Retire only this
        // stale cosmetic stance; ordinary following/pose owners can then
        // take over. Do not alter cooldowns, damage or independent PVE.
        if(a==='me'&&nativeStance){
          if(!c.shoreFight)c.fight=null;
          showWeapon(c,null);
        }
      }
      const escort=flagEscort(a);
      if((f.escort&&!escort)||(escort&&(!escort.rivals.includes(f.target)||!cap||!foe||Math.hypot(cap.x-foe.x,cap.z-foe.z)>10))){stop(a);continue;}

      if (t > f.until || !mine.length || !cap || !foe || safeAt(cap) || safeAt(foe)) { stop(a); continue; }
      const standingRivals=theirs.filter(d=>!(ko.get(d)>0));
      opposition=f.mode==='sword'?[...standingRivals,foe]:[];
      const tg = crewTargets(mine, standingRivals);
      mine.forEach((c, i) => {
        f.actors.add(c);const d = tg[i];
        if (!d || c===d || safeAt(c) || safeAt(d) || ko.get(c) > 0 || Math.abs((c.y??ground(c.x,c.z))-(d.y??ground(d.x,d.z)))>1.7) { bypasses.delete(c);c.fight = null; showWeapon(c, null); return; } // 0 enemy crew: hold fire (never the captain)
        // Do not abandon the runner or sprint after a rival through scenery.
        // Once out of reach, normal terrain-aware following retakes control.
        // The follower owns the breadcrumb gait while the flag runner moves.
        // Even an in-range gun guard must not plant its feet every frame until
        // the runner drags it beyond the leash. Let cooldown elapse normally;
        // stopping briefly can resume defense without a free shot or reset.
        if(escort&&Math.abs(cap.speed||0)>.65){
          bypasses.delete(c);c.fight=null;showWeapon(c,null);
          cool.set(c,Math.max(0,(cool.get(c)||0)-dt));return;
        }
        if(escort&&(Math.hypot(c.x-cap.x,c.z-cap.z)>4.4||Math.hypot(d.x-cap.x,d.z-cap.z)>8||
          Math.abs((c.y??ground(c.x,c.z))-(d.y??ground(d.x,d.z)))>1.7||
          (f.mode==='sword'&&Math.hypot(d.x-c.x,d.z-c.z)>CF.reach))){bypasses.delete(c);c.fight=null;showWeapon(c,null);return;}

        clearPassiveHit(wounds.get(c));
        c.fight = f.mode; showWeapon(c, f.mode,a);const pose=c.skirmishPose;if(pose){pose.shoreStrike=Math.max(0,pose.shoreStrike-dt);pose.shoreFlinch=Math.max(0,pose.shoreFlinch-dt);pose.shoreRecoil=Math.max(0,pose.shoreRecoil-dt*5);pose.shoreReload=Math.max(0,pose.shoreReload-dt);}
        const dx = d.x - c.x, dz = d.z - c.z, dist = Math.hypot(dx, dz) || 1e-3, wantYaw=Math.atan2(dx,dz);if(mover){const a=wantYaw-(c.yaw||0);c.yaw=(c.yaw||0)+Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*12);}else c.yaw=wantYaw;
        let cd = (cool.get(c) ?? 0) - dt;
        if (f.mode === 'gun') {
          // firing line: stay within lineMax of your captain (step out a little for a clear shot), never sprint into melee
          const cx = c.x - cap.x, cz = c.z - cap.z, cdst = Math.hypot(cx, cz); c.speed = 0;
          if (!escort && cdst > CF.lineMax) { const k = Math.min(1, (cdst - CF.lineMax) / cdst); moveCrew(c,-cx*k*Math.min(1,dt*3),-cz*k*Math.min(1,dt*3),dt); }
          const barrel=blockedBarrel(c,d);
          if(barrel&&mover&&!escort&&cd<=0){const side=i%2?1:-1,step=Math.min(dt,.1)*2.4;moveCrew(c,dz/dist*side*step,-dx/dist*side*step,dt);}
          const ready=cd<=0&&dist<=CF.range&&!barrel&&weaponReady(c,'gun'), clear=ready&&strikeClear(c,d,'gun');
          if(ready&&!clear){
            cd=.25; // bounded occlusion retry; no long terrain ray every frame
            if(mover&&!escort){
              const old=peeks.get(c),p=old?.target===d?old:{target:d,side:i%2?1:-1,x:c.x,z:c.z};
              peeks.set(c,p);
              // Move incrementally while the firing line is obstructed.
              // Never leave the captain's formation or chase a retreating foe.
              if(Math.hypot(c.x-p.x,c.z-p.z)>1.25)p.side*=-1;
              const step=Math.min(dt,.1)*2.8;
              const px=c.x+dz/dist*p.side*step,pz=c.z-dx/dist*p.side*step;
              if(Math.hypot(px-cap.x,pz-cap.z)<CF.lineMax){
                moveCrew(c,px-c.x,pz-c.z,dt);
                if(c.speed<.2)p.side*=-1;
              }else p.side*=-1;
            }
          }
          if (clear) { peeks.delete(c);cd = CF.gunEvery;
            const yaw = c.yaw, hand=c.p?.object?.userData?.gear?.carryHand==='L'?-1:1, nativeMuzzle=muzzleOf?.(c), mz=nativeMuzzle&&Number.isFinite(nativeMuzzle.x+nativeMuzzle.y+nativeMuzzle.z)?V(nativeMuzzle.x,nativeMuzzle.y,nativeMuzzle.z):V(c.x+Math.sin(yaw)*1.05+Math.cos(yaw)*.22*hand,ground(c.x,c.z)+1.36,c.z+Math.cos(yaw)*1.05-Math.sin(yaw)*.22*hand), end = V(d.x, ground(d.x, d.z) + 1.1, d.z);
            const delta = [end.x-mz.x, end.y-mz.y, end.z-mz.z];
            const wood = rayTrees?.([mz.x, mz.y, mz.z], delta, 0, 1);
            const tip = wood == null ? end : V(mz.x+delta[0]*wood, mz.y+delta[1]*wood, mz.z+delta[2]*wood);
            tracer(mz, tip); puff(mz, 0xffd27a, 0.16, 0.12); puff(mz, 0xe8e2d4, 0.28, 1.0, 0.6);
            puff(tip, wood == null ? 0xfff1b0 : 0xb89a6a, 0.14, 0.2);
            sfx?.cannon?.(0.06);
            if(pose){pose.shoreRecoil=1;pose.shoreReload=CF.gunEvery;pose.shoreReloadLength=CF.gunEvery;pose.shorePitch=-Math.atan2((d.y??ground(d.x,d.z))+1.1-((c.y??ground(c.x,c.z))+1.36),dist);}
            if (wood == null) { hitCrew(d, CF.gunDmg,f.target,t); log.push({ t, kind: 'shot', by: a, i, target: f.target, victim: d }); } }
        } else {
          if (dist > CF.reach) { let ax=dx,az=dz;if(mover&&tg.filter(x=>x===d).length>1){const vx=d.x-cap.x,vz=d.z-cap.z,n=Math.hypot(vx,vz)||1,theta=(i%2===0?-1:1)*.75,cs=Math.cos(theta),sn=Math.sin(theta);ax=d.x-(CF.reach-.18)*(vx*cs-vz*sn)/n-c.x;az=d.z-(CF.reach-.18)*(vz*cs+vx*sn)/n-c.z;}const span=Math.hypot(ax,az)||1e-3,step=Math.min(span,dist-(CF.reach-.08),CF.rush*(mover?Math.min(dt,.1):dt));moveCrew(c,ax/span*step,az/span*step,dt,d); }
          else { bypasses.delete(c);c.speed = 0; if (cd <= 0 && weaponReady(c,'sword') && strikeClear(c,d,'sword')) { cd = CF.swordEvery; const w = c.p?.object?.userData?._cfW; if (w) w.sword.userData.sw = 1; puff(V((c.x + d.x) / 2, ground(d.x, d.z) + 1.2, (c.z + d.z) / 2), 0xfff1b0, 0.12, 0.18);
            if(pose){pose.shoreStrike=.31;nextCrewSwing(pose,c.shoreSlot??i);}sfx?.hit?.(0.25); hitCrew(d, CF.swordDmg,f.target,t); log.push({ t, kind: 'slash', by: a, i, target: f.target, victim: d }); } }
        }
        cool.set(c, cd);
        const w = c.p?.object?.userData?._cfW; if (w?.sword?.userData?.sw) { w.sword.userData.sw = Math.max(0, w.sword.userData.sw - dt * 4); w.sword.rotation.x = 0.9 - Math.sin(w.sword.userData.sw * Math.PI) * 1.8; }
      });
    }
    // A flag drop/capture can end the last fight before a rival gets up.
    // Visit each pending recovery only once, even if several crews fight it.
    for (const [c,k] of ko) {
      const nk = Math.max(0,k-dt);
      if (nk > 0) ko.set(c,nk);
      else ko.delete(c);
      if (c.p?.object?.rotation) c.p.object.rotation.x = nk > 0 ? -1.35 * Math.min(1, (CF.koS - nk) * 4) : 0;
    }
    for(const [c,w] of wounds){if(t>w.until||!available(c)||!(crewOf(w.owner)||[]).includes(c)){clearPassiveHit(w);wounds.delete(c);hp.delete(c);healthHud?.release?.(c);}else{passiveHit(c,w,t);healthHud?.tick?.(c,dt,captainOf('me'));}}
    contacts=[];opposition=[];
    for (let i = fx.length - 1; i >= 0; i--) { const e = fx[i]; e.t += dt; const u = e.t / e.life;
      if (u >= 1) { releaseEffect(e); fx.splice(i, 1); continue; }
      e.m.material.opacity = 0.9 * (1 - u); if (!e.line) { e.m.scale.setScalar(e.size * (1 + u * 1.6)); e.m.position.y += (e.rise || 0) * dt; } }
    if (log.length > 200) log.splice(0, log.length - 200);
  }
  /** what my battle state sends: { cm, ct } (0 / '' = no crew fight) */
  function wire(me = 'me') { const f = fights.get(me); return f ? { cm: modeCode(f.mode), ct: f.target } : { cm: 0, ct: '' }; }
  /** a peer's cm / ct (their crew vs ct's crew; ct === myId = MY crew). */
  function remote(id, cm, ct, myId) {
    // [v328] Harbor squad: never let a squadmate's crew engage mine (or vice versa)
    const peerId = id, targetId = (ct === myId) ? 'me' : ct;
    if (sameTeam(peerId,targetId)||isSquadMate(peerId) || (targetId && targetId !== 'me' && isSquadMate(targetId)) || (targetId === 'me' && isSquadMate(peerId))) { stop(peerId); return false; }
    const mode = modeOfCode(cm | 0); if (!mode || typeof ct !== 'string' || !ct) { if (fights.has(id)) stop(id); return; }
    engage(id, mode, targetId);
  }
  function clear() {
    for (const a of [...fights.keys()]) stop(a);
    for (const c of ko.keys()) if (c.p?.object?.rotation) c.p.object.rotation.x = 0;
    ko.clear();
    for(const [c,w] of wounds){clearPassiveHit(w);healthHud?.release?.(c);}wounds.clear();hp=new WeakMap();cool=new WeakMap();peeks=new WeakMap();
    for (const e of fx) releaseEffect(e); fx.length = 0;
  }
  return { engage, protect, stopProtection, stop, setMode, tick, wire, remote, clear, log, fights, hpOf: (c) => hp.get(c) ?? CF.hp, koOf: (c) => ko.get(c) || 0, get active() { return fights.size > 0; }, get recovering() { return ko.size > 0||wounds.size>0||fx.length>0; } };
}
