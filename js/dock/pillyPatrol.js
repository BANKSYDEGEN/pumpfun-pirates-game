// Local hostile Pilly patrol in the open basin east of Gallows Hill. No rewards or network state.
import { inRaiderArc, pillyHitRadius, pillyAimCylinder, swordDisk, diskShot } from '../raiderMotion.js';
import { createEnemies } from '../island/moneyMakers/enemies.js';
import { pointInPoly } from '../island/safeZones.js';
import * as THREE from 'three';
import { musketGeo } from '../onfoot/swords.js';

export const PATROL_SITE = Object.freeze({
  home: Object.freeze([206, -244]), // foot-world coordinates, away from the summit ruin and its quests
  stops: Object.freeze([[198, -247], [211, -251], [216, -237], [203, -232]].map(Object.freeze)),
  leash: 24, wake: 52, sleep: 66, minSpawn: 19, hearing: 39,
});
export const PATROL_SHOT = Object.freeze({ min:5.4, max:19, aim:.82, cooldown:3.8, halfWidth:.48, dmg:8 });
export const PILLY_PATROL_ON = typeof location === 'undefined' || !/[?&]patrol=0(?:&|$)/.test(location.search);
const STIR = 9, WINDUP = .48, TIMEOUT = 6.5;
const distance = (p, x, z) => Math.hypot(p.x - x, p.z - z);

export function createPillyPatrol({ world, layout, actor, hurt, say, shot, low = false, enemies = createEnemies }) {
  if (!PILLY_PATROL_ON) return null;
  const [hx, hz] = layout.footToHarbor(...PATROL_SITE.home);
  const stops = PATROL_SITE.stops.map(p => layout.footToHarbor(...p));
  const radius = PATROL_SITE.leash;
  const ring = (x, z) => Number.isFinite(x) && Number.isFinite(z) && Math.hypot(x-hx,z-hz) <= radius;
  // Fixed world safety mask even with the global PvP debug override enabled.
  const outside = (x, z) => !pointInPoly(...layout.harborToFoot(x,z));
  const walk = (x, z, e) => ring(x,z) && outside(x,z) && world.water(x,z) == null && world.deckAt?.(x,z) == null &&
    !world.blocked(x,z,e?.x,e?.z) && (!e || Math.abs(world.ground(x,z)-world.ground(e.x,e.z)) < 0.65);
  const openActor = (p) => p && p.alive && ring(p.x,p.z) && outside(p.x,p.z) &&
    world.water(p.x,p.z) == null && world.deckAt?.(p.x,p.z) == null;
  let now = 0, spawnIn = 0, nextSpawn = 0, nextWarning = 0, nextSwingNotice = 0, gunMat;
  function clearDistance(x,y,z,dx,dy,dz,max) {
    let stop=world.rayTrees?.([x,y,z],[dx,dy,dz],.15,max-.15) ?? max;
    for (let a=.5;a<stop-.1;a+=1) {
      if (!outside(x+dx*a,z+dz*a) || world.ground(x+dx*a,z+dz*a)>y+dy*a-.08) return a;
    }
    return stop;
  }
  function clearSight(ax,ay,az,bx,by,bz) {
    const span=Math.hypot(bx-ax,bz-az);
    return span<=.3 || clearDistance(ax,ay,az,(bx-ax)/span,(by-ay)/span,(bz-az)/span,span)>=span;
  }
  function see(e,p) { return clearSight(e.x,world.ground(e.x,e.z)+1.3,e.z,p.x,(p.y ?? world.ground(p.x,p.z))+1.2,p.z); }
  function alert(e) {
    if (e.dead) return;
    e.alertUntil=now+TIMEOUT;
    if (now >= nextWarning) { nextWarning=now+10; say?.('PILLY PATROL ALERTED',1700); }
  }
  // One aimed shot at a time; lock the line at the warning, not on release.
  function aimMusket(e,p,d) {
    e.yaw=Math.atan2(p.x-e.x,p.z-e.z);
    const dx=(p.x-e.x)/d,dz=(p.z-e.z)/d, y=world.ground(e.x,e.z)+1.27;
    const dy=((p.y??world.ground(p.x,p.z))+1.15-y)/d;
    e.aim={dx,dz,dy,at:now+PATROL_SHOT.aim};
    e.fireAfter=now+PATROL_SHOT.aim+PATROL_SHOT.cooldown;
    if (!e.pilly?.setWeaponPose && !e.musket) {
      gunMat ||= new THREE.MeshLambertMaterial({vertexColors:true});
      e.musket=new THREE.Mesh(musketGeo(),gunMat);
      e.musket.name='patrol-musket'; e.musket.scale.setScalar(.70); e.o.add(e.musket);
    }
    if (e.musket) { e.musket.position.set(0.06,1.25,0); e.musket.rotation.x=-Math.atan(dy); e.musket.visible=!e.pilly?.setWeaponPose; }
    e.visualPitch=-Math.atan(dy);
    if (e.pilly?.sword) e.pilly.sword.visible=false;
    say?.('PILLY TAKING AIM · MOVE OR TAKE COVER',1200);
  }
  function fireMusket(e,p,aim) {
    if (!openActor(p) || !ring(e.x,e.z) || !outside(e.x,e.z)) return;
    const {dx,dy,dz}=aim, nose=.87;
    const x=e.x+dx*nose,z=e.z+dz*nose,y=world.ground(e.x,e.z)+1.27+dy*nose;
    if (!ring(x,z) || !outside(x,z)) return;
    const rx=x-hx,rz=z-hz, along=rx*dx+rz*dz;
    const wall=-along+Math.sqrt(Math.max(0,along*along+radius*radius-rx*rx-rz*rz));
    const limit=Math.min(wall,PATROL_SHOT.max-nose);
    if (limit<.8) return;
    const travel=clearDistance(x,y,z,dx,dy,dz,limit), px=p.x-x,pz=p.z-z,a=px*dx+pz*dz;
    const feet=p.y ?? world.ground(p.x,p.z), facingY=y+a*dy;
    const hit=a>.2 && a<=travel && Math.abs(px*dz-pz*dx)<=PATROL_SHOT.halfWidth && facingY>=feet+.28 && facingY<=feet+1.92;
    const end=hit?a:travel;
    e.flashUntil=now+.17;
    shot?.(x,y,z,x+dx*end,y+dy*end,z+dz*end);
    if (hit) hurt?.(PATROL_SHOT.dmg);
  }
  const pve = enemies({
    root:world.root, ground:world.ground, low, emitKills:false, me:actor,
    blocked:(x,z,e)=>!walk(x,z,e),
    directive(e,p,dt) {
      const valid = openActor(p) && (p.y == null || Math.abs(world.ground(p.x,p.z)-p.y)<1.5);
      const dd = valid ? distance(p,e.x,e.z) : Infinity;
      if (!valid) { e.alertUntil=0; e.wind=e.swing=0; e.aim=null; e.flashUntil=0; }
      if (e.aim) {
        if (e.hitT>0 || dd<PATROL_SHOT.min*.78) e.aim=null; // hit or close pressure interrupts aim
        else if (now>=e.aim.at) { const aim=e.aim; e.aim=null; fireMusket(e,p,aim); }
      }
      const readying=!!e.aim || e.flashUntil>now;
      if (e.musket) e.musket.visible=readying && !e.pilly?.setWeaponPose;
      if (e.pilly?.sword) e.pilly.sword.visible=!readying;
      if (readying) return { x:e.x, z:e.z, chase:false, hold:true };
      if (e.wind > 0) {
        e.wind -= dt;
        if (e.wind < 1e-9) e.wind = 0;
        if (e.wind <= 0 && valid && inRaiderArc(e,p,.08) && !e.hitT && see(e,p) &&
            !world.blocked((e.x+p.x)*.5,(e.z+p.z)*.5,e.x,e.z)) hurt?.(e.K.dmg);
        return { x:e.x, z:e.z, chase:false, hold:true };
      }
      if (e.swing > 0) return { x:e.x, z:e.z, chase:false, hold:true };
      if (dd <= STIR && now >= (e.nextSee || 0)) { e.nextSee=now+.24; if (see(e,p)) alert(e); }
      if (valid && e.alertUntil > now) {
        if (e.marksman && dd>=PATROL_SHOT.min && dd<=PATROL_SHOT.max && now>=e.fireAfter && !e.hitT && see(e,p)) {
          aimMusket(e,p,dd);
          return { x:e.x, z:e.z, chase:false, hold:true };
        }
        return { x:p.x, z:p.z, chase:true };
      }
      let q=stops[e.route];
      if (distance(e,...q)<1.1 || now >= e.turnAt || !walk(...q)) {
        e.turnAt=now+10;
        for (let i=1;i<=stops.length;i++) {
          const n=(e.route+i)%stops.length;
          if (walk(...stops[n])) { e.route=n; q=stops[n]; break; }
        }
      }
      if (!walk(...q)) q=[e.hx,e.hz];
      return { x:q[0], z:q[1], chase:false };
    },
    windup(e) {
      e.wind=WINDUP;
      if (now >= nextSwingNotice) { nextSwingNotice=now+2; say?.('PILLY WINDING UP · STEP BACK',900); }
      return WINDUP;
    },
  });
  pve.root.name='local_pilly_patrol';
  const clear = () => { if (pve.list.length) pve.clear(); };
  function tick(dt, active) {
    now+=dt;
    const p=active?actor():null;
    if (!p || !p.alive || distance(p,hx,hz)>PATROL_SITE.sleep) { clear(); return; }
    const d=distance(p,hx,hz);
    if (d<PATROL_SITE.wake && d>PATROL_SITE.minSpawn && now>=spawnIn && now>=nextSpawn && pve.list.length<(low?1:2)) {
      nextSpawn=now+1;
      const ids=pve.list.length?[2,3,0,1]:[0,1,2,3];
      for (const i of ids) {
        const q=stops[i];
        if (distance(p,...q)<PATROL_SITE.minSpawn || !walk(...q) || pve.list.some(e=>distance(e,...q)<4)) continue;
        const e=pve.spawn('raider',...q,{home:[hx,hz],leash:radius,tag:'local_patrol'});
        if (e) Object.assign(e, { route:(i+1)%stops.length, turnAt:now+10, alertUntil:0, wind:0, aim:null, fireAfter:now+1.25, marksman:!pve.list.some(n=>n!==e && n.marksman && !n.dead) });
        break;
      }
    }
    if (pve.list.length) pve.tick(Math.min(.05,dt),now);
    for(const e of pve.list) {
      if(e.dead || !e.pilly?.setWeaponPose) continue;
      const until=(e.flashUntil || 0)-now;
      const pose=e.aim ? {mode:'aim',progress:1-(e.aim.at-now)/PATROL_SHOT.aim}
        : until>0 ? {mode:'fire',progress:1-until/.17}
        : until>-.78 && e.flashUntil ? {mode:'reload',progress:-until/.78}
        : {mode:'carry'};
      if(e.wind>0 || e.swing>0)pose.mode='melee';
      pose.pitch=e.visualPitch||0;
      e.pilly.setWeaponPose(pose);
    }
  }
  function hearShot(x,z) {
    const p=actor();
    if (!p?.alive || !outside(x,z) || Math.hypot(x-hx,z-hz)>PATROL_SITE.hearing+radius) return;
    for (const e of pve.list) if (distance(e,x,z)<PATROL_SITE.hearing) alert(e);
  }
  function trace(x,z,f,max, vOk) {
    const p=actor();
    if (!p?.alive || !outside(x,z)) return null;
    let hit=null;
    for (const e of pve.list) {
      if (e.dead || !ring(e.x,e.z) || !outside(e.x,e.z)) continue;
      const dx=e.x-x,dz=e.z-z,r=pillyHitRadius(e);
      const y=world.ground(e.x,e.z), sourceY=(p.y ?? world.ground(x,z))+1.25;
      let a;
      if(r){
        const c=pillyAimCylinder(e,world.ground);
        a=diskShot(dx,dz,f,r,max,vOk&&c ? d=>vOk(d,c[3],c[4]) : null);
        if(a===null)continue;
      } else {
        a=dx*f.x+dz*f.z;
        if(a<.3||a>=max||Math.abs(dx*f.z-dz*f.x)>.62|| (vOk&&!vOk(a,y-.1,y+2.05)))continue;
      }
      if (!clearSight(x,sourceY,z,e.x,y+1.25,e.z)) continue;
      max=a; hit={e,a};
    }
    return hit;
  }
  function hit({e},dmg,from='musket') { if (pve.list.includes(e) && !e.dead) { alert(e); if (pve.damage(e,dmg,from) && e.dead) spawnIn=now+48; } }
  function sword(_walker,f,S) {
    // walker.w has no alive flag. Use the same live, eligible actor snapshot
    // as the musket trace, including the dock's respawn and grace checks.
    const p=actor();
    if (!openActor(p)) return false;
    let any=false;
    for (const e of pve.list) {
      if (e.dead || !outside(e.x,e.z)) continue;
      const dx=e.x-p.x,dz=e.z-p.z,span=Math.hypot(dx,dz);
      const r=pillyHitRadius(e);
      if(r?!swordDisk(dx,dz,f,S.reach||2.2,S.arc||1.2,r):
        (span<.01||span>(S.reach||2.2)+.5||(dx*f.x+dz*f.z)/span<Math.cos(S.arc||1.2)))continue;
      if(!see(e,p))continue;
      if (S.clearPath && !S.clearPath(e.x, e.z)) continue;
      hit({e}, S.dmg||25, 'sword'); any=true;
    }
    return any;
  }
  function aimables(){
    const p=actor();
    if(!openActor(p))return [];
    return pve.list.filter(e=>!e.dead&&ring(e.x,e.z)&&outside(e.x,e.z)&&distance(p,e.x,e.z)<=60)
      .map(e=>pillyAimCylinder(e,world.ground)).filter(Boolean);
  }
  function visibleMarkers() {
    const p=actor();
    if(!openActor(p))return [];
    return pve.list.filter(e=>!e.dead && e.hp>0 && e.pilly?.root && distance(p,e.x,e.z)<=29 && see(e,p))
      .map(e=>({x:e.x,z:e.z}));
  }
  return { tick, clear, hearShot, trace, hit, sword, aimables, visibleMarkers };
}
