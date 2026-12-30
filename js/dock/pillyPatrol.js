// Forty mainland Pilly and twelve logical Bell & Bone defenders, streamed within device budgets.
import { inRaiderArc, pillyHitRadius, pillyAimCylinder, swordDisk, diskShot, pillyHighHit, pillyBodyShot, pillyImpactDirection } from '../raiderMotion.js';
import { pillyApproach } from '../npc/encounter.js';
import { createEnemies } from '../island/moneyMakers/enemies.js';
import { pointInPoly } from '../island/safeZones.js';
import * as THREE from 'three';
import { musketGeo, musketMuzzle, weaponEmpty } from '../onfoot/swords.js';
import { SHORE_MUSKET } from '../onfoot/shoreCrew.js';

import {populationDensity,populationBudget} from '../worldPopulation.js';
import { PATROL_SITES, ALL_PATROL_SITES } from './pillySites.js';
export { PATROL_SITES };
export const PATROL_SITE = PATROL_SITES[0];
export const PATROL_TOTAL = ALL_PATROL_SITES.reduce((n,s)=>n+s.stops.length,0);
export const PATROL_SHOT = Object.freeze({ min:5.4, max:19, aim:.82, cooldown:3.8, halfWidth:.48, dmg:8 });
const FLASH = .17, RELOAD = .78;
const defaultGrip = new THREE.Vector3(0,-.014,.365);
const hand = new THREE.Vector3(), toMark = new THREE.Vector3(), offset = new THREE.Vector3();

// Rotate about the grip. The hand is off the centre line
// and the bore sits above the grip. Both meshes use the rusty flintlock.
function pointMusket(gun, anchor, mark, weight) {
  if (!gun.parent) return;
  const grip=weaponEmpty('musket','rusty','grip_r') || defaultGrip;
  if (anchor) gun.parent.worldToLocal(anchor.getWorldPosition(hand));
  else hand.copy(grip).multiply(gun.scale).applyQuaternion(gun.quaternion).add(gun.position);
  if (weight>0 && mark) {
    gun.parent.worldToLocal(toMark.copy(mark)).sub(hand);
    const above=((weaponEmpty('musket','rusty','muzzle')?.y ?? .06)-grip.y)*gun.scale.y;
    const pitch=Math.asin(THREE.MathUtils.clamp(above/Math.max(.01,toMark.length()),-1,1))
      -Math.atan2(toMark.y,Math.hypot(toMark.x,toMark.z));
    gun.rotation.set(gun.rotation.x+pitch*weight,gun.rotation.y+Math.atan2(toMark.x,toMark.z)*weight,gun.rotation.z,'YXZ');
  }
  gun.position.copy(hand).sub(offset.copy(grip).multiply(gun.scale).applyQuaternion(gun.quaternion));
}
export const PILLY_PATROL_ON = typeof location === 'undefined' || !/[?&]patrol=0(?:&|$)/.test(location.search);
// Wider visual awareness, but no increase in weapon reach, server reward
// radius, or catchment beyond the existing eligible Harbor foot sample.
export const PATROL_AGGRO = Object.freeze({mainland:24,stronghold:32,retain:110});
const WINDUP = .48, TIMEOUT = 6.5;
export const PATROL_STREAM = Object.freeze({wake:88,sleep:104,lowWake:70,lowSleep:86,highMax:6,lowMax:4});
export const PATROL_SEPARATION = 1.88;
// Give each stable slot its own patrol lane; never funnel four actors through
// the same waypoint. Terrain/collision is checked against the live world.
export function patrolLane(home,anchor,leash=24) {
  const dx=anchor[0]-home[0],dz=anchor[1]-home[1],d=Math.hypot(dx,dz)||1;
  const ux=dx/d,uz=dz/d,out=Math.max(0,Math.min(4,leash-d-1));
  return [anchor,[anchor[0]-uz*4,anchor[1]+ux*4],
    [anchor[0]+ux*out,anchor[1]+uz*out],
    [anchor[0]+uz*4,anchor[1]-ux*4]];
}
const distance = (p, x, z) => Math.hypot(p.x - x, p.z - z);
// Pursue an attacker who is outside the camp as far as the existing
// receipt-authorized patrol ring. Short legal legs allow slopes and avoid
// asking for a point on the other side of a blocked slope or a mate.
export function patrolPursuitGoal(e,p,walk,mates){
  const dx=p.x-e.hx,dz=p.z-e.hz,span=Math.hypot(dx,dz);
  const r=Math.min(span,Math.max(0,e.leash-.5));
  const gx=e.hx+dx/Math.max(span,.01)*r,gz=e.hz+dz/Math.max(span,.01)*r;
  const rx=gx-e.x,rz=gz-e.z,d=Math.hypot(rx,rz);
  if(d<.3)return null;
  const yaw=Math.atan2(rx,rz);
  for(const len of [Math.min(2.4,d),Math.min(.75,d)])for(const turn of [0,.38,-.38,.78,-.78]){
    const x=e.x+Math.sin(yaw+turn)*len,z=e.z+Math.cos(yaw+turn)*len;
    if(walk(x,z,e)&&mates.every(q=>q===e||q.dead||distance(q,x,z)>=Math.min(1.48,distance(q,e.x,e.z))))return{x,z};
  }
  return null;
}
// Each member gets an approach slot around the actual victim.
export function patrolFormation(e,p,walk,mates){
 const r=e.marksman?6.8:1.52,angle=Math.atan2(e.hx-p.x,e.hz-p.z)+(e.slot||0)*Math.PI*.5;
 for(const offset of [0,.68,-.68,1.32,-1.32,Math.PI]){
  const x=p.x+Math.sin(angle+offset)*r,z=p.z+Math.cos(angle+offset)*r;
  if(walk(x,z,e)&&mates.every(q=>q===e||q.dead||distance(q,x,z)>1.48))return{x,z};
 }
 // A blocked approach is not permission to pile on the captain's center.
 // Re-evaluate a legal independent lane next tick. Combat reach still uses p.
 return Number.isFinite(e.x)&&Number.isFinite(e.z)?{x:e.x,z:e.z}:p;
}

// Recheck the short remaining leg against live foot path and mates before
// committing each step; the existing Pilly movement solver checks the actual
// step as well. A new blocker cancels the lane, never seeks an endless detour.
function reloadLegOpen(e,goal,walk,mates){
  const parts=Math.max(1,Math.ceil(distance(e,goal.x,goal.z)/.4));
  let prev=e;
  for(let i=1;i<=parts;i++){
    const q={x:e.x+(goal.x-e.x)*i/parts,z:e.z+(goal.z-e.z)*i/parts};
    if(!walk(q.x,q.z,prev)||mates.some(m=>m!==e&&!m.dead&&distance(m,q.x,q.z)<1.9))return false;
    prev=q;
  }
  return true;
}
// A marksman can leave the firing line once its visible reload is complete.
// Choose one short lateral leg per shot (not a fresh orbit every frame).
// Keep victim-facing, and never extend the normal attack range or cooldown.
export function marksmanReloadLeg(e,p,walk,mates,clear=()=>true){
  const dx=e.x-p.x,dz=e.z-p.z,d=Math.hypot(dx,dz);
  if(d<6.4||d>12)return null;
  // Stable alternate sides across shots; don't ping-pong when blocked.
  const sign=((e.slot||0)+(e.reloadSerial||0))%2?1:-1;
  for(const side of [sign,-sign]){
    const x=e.x+dz/d*side*1.45,z=e.z-dx/d*side*1.45;
    const targetDistance=distance(p,x,z);
    if(targetDistance<6.4||targetDistance>12)continue;
    if(reloadLegOpen(e,{x,z},walk,mates)&&clear({x,z}))return{x,z};
  }
  return null;
}

function createCamp({ world, layout, actor, hurt, say, shot, low = false, enemies = createEnemies, site, reward, expanded, streamActor=null, godView=null, crewDefender=null, crewHurt=null }) {
  if (!PILLY_PATROL_ON) return null;
  // All twelve ordinary fort guards are authored on the 6.5 m courtyard.
  // The new wall galleries share x/z with their 13.7 m roof. Never sample
  // the captain's global collision layer when placing/moving a guard.
  const fortLayer=site.stronghold&&typeof world.groundAtHeight==='function'&&typeof world.waterAtHeight==='function'&&typeof world.blockedAtHeight==='function';
  const fortFloor=6.5;
  if(fortLayer){
    const base=world;
    world={root:base.root,
      ground:(x,z)=>base.groundAtHeight(x,z,fortFloor),
      water:(x,z)=>base.waterAtHeight(x,z,fortFloor),
      blocked:(x,z,px,pz)=>base.blockedAtHeight(x,z,fortFloor,px,pz),
      deckAt:(x,z)=>base.deckAt?.(x,z),
      rayTrees:(...args)=>base.rayTrees?.(...args)};
  }
  const [hx, hz] = layout.footToHarbor(...site.home);
  const stops = site.stops.map(p => layout.footToHarbor(...p));
  const radius = site.leash;
  const wake=site.stronghold?128:expanded?(low?PATROL_STREAM.lowWake:PATROL_STREAM.wake):site.wake;
  const sleep=site.stronghold?148:expanded?(low?PATROL_STREAM.lowSleep:PATROL_STREAM.sleep):site.sleep;
  const lanes=stops.map(q=>patrolLane([hx,hz],q,radius));
  const ring = (x, z) => Number.isFinite(x) && Number.isFinite(z) && Math.hypot(x-hx,z-hz) <= radius;
  // Fixed world safety mask even with the global PvP debug override enabled.
  const outside = (x, z) => !pointInPoly(...layout.harborToFoot(x,z));
  const walk = (x, z, e) => ring(x,z) && outside(x,z) && world.water(x,z) == null && world.deckAt?.(x,z) == null &&
    // Keep the ordinary garrison on the actual ground gallery, not the
    // upper stair flight. Their existing independent patrol lanes stay put.
    (!fortLayer||Math.abs(world.ground(x,z)-fortFloor)<.65) &&
    !world.blocked(x,z,e?.x,e?.z) && (!e || Math.abs(world.ground(x,z)-world.ground(e.x,e.z)) < 0.65);
  // Track the same living, eligible captain beyond the local ring, but
  // retain the original openActor gate for every actual attack and crew hit.
  const pursueActor = (p) => p && (p.alive||p.p&&!p.shoreDead) && Number.isFinite(p.x)&&Number.isFinite(p.z) && outside(p.x,p.z) &&
    world.water(p.x,p.z) == null && world.deckAt?.(p.x,p.z) == null;
  const onLayer = p => !fortLayer||p.y==null||(Math.abs(p.y-fortFloor)<1.5&&Math.abs(world.ground(p.x,p.z)-p.y)<1.5);
  const openActor = p=>pursueActor(p)&&ring(p.x,p.z)&&onLayer(p);
  // The whole island raises a defensive alarm. Only the original ring,
  // safe-zone, actual floor and clear-sight checks permit actual damage.
  // The owner may observe the same movements in godmode, but that never
  // enters the ordinary actor() path for incoming damage or paid hits.
  const islandAlarm=p=>site.stronghold&&p?.onPillyIsland===true&&pursueActor(p);
  const target=()=>actor()||(site.stronghold?godView?.():null);
  // The slot list is local to this eligible land visit. Streamed actors
  // still recover normal authoritative HP on their next existing receipt.
  const engagedSlots=new Set();
  const respawnBySlot = new Map();
  let now = 0, spawnIn = 0, nextSpawn = 0, nextWarning = 0, nextSwingNotice = 0, gunMat;
  function clearDistance(x,y,z,dx,dy,dz,max) {
    let stop=world.rayTrees?.([x,y,z],[dx,dy,dz],.15,max-.15) ?? max;
    for (let a=.35;a<stop-.1;a+=.35) {
      if (!outside(x+dx*a,z+dz*a) || world.blocked(x+dx*a,z+dz*a,x+dx*Math.max(0,a-.35),z+dz*Math.max(0,a-.35)) || world.ground(x+dx*a,z+dz*a)>y+dy*a-.08) return a;
    }
    return stop;
  }
  function clearSight(ax,ay,az,bx,by,bz) {
    const span=Math.hypot(bx-ax,bz-az);
    return span<=.3 || clearDistance(ax,ay,az,(bx-ax)/span,(by-ay)/span,(bz-az)/span,span)>=span;
  }
  function see(e,p) { return clearSight(e.x,world.ground(e.x,e.z)+1.3,e.z,p.x,(p.y ?? world.ground(p.x,p.z))+1.2,p.z); }
  // Ranged positioning does not need a ray against the entire terrain
  // collision mask every animation frame. Aim/impact still use live LOS.
  function repositionSight(e,p) {
    const r=e.repositionSight;
    if(r&&now<r.until&&Math.hypot(e.x-r.ex,e.z-r.ez)<.55&&Math.hypot(p.x-r.px,p.z-r.pz)<.55)return r.clear;
    const clear=see(e,p);e.repositionSight={until:now+.24,ex:e.x,ez:e.z,px:p.x,pz:p.z,clear};return clear;
  }
  function alert(e,persistent=false) {
    if (e.dead) return;
    if(persistent){
      e.engagedCaptain=true;
      if(!e.practice)engagedSlots.add(e.slot);
    }
    e.alertUntil=e.engagedCaptain?Infinity:now+TIMEOUT;
    if (now >= nextWarning) { nextWarning=now+10; say?.('PILLY PATROL ALERTED',1700); }
  }
  // Snapshot the target at the warning so a later sidestep still works.
  function aimMusket(e,p,d) {
    e.reloadMove=null;
    e.yaw=Math.atan2(p.x-e.x,p.z-e.z);
    const dx=(p.x-e.x)/d,dz=(p.z-e.z)/d, y=world.ground(e.x,e.z)+1.27;
    const dy=((p.y??world.ground(p.x,p.z))+1.15-y)/d;
    e.aim={dx,dz,dy,x:e.x,z:e.z,at:now+PATROL_SHOT.aim,target:p.p?p:null};
    e.flashUntil=0;
    (e.aimPoint ??= new THREE.Vector3()).set(p.x,(p.y??world.ground(p.x,p.z))+1.15,p.z);
    e.fireAfter=now+PATROL_SHOT.aim+PATROL_SHOT.cooldown;
    say?.('PILLY TAKING AIM · MOVE OR TAKE COVER',1200);
  }
  // One weapon choice after movement for both the rig and its temporary
  // replacement. A model finishing a load uses this same state immediately.
  function poseWeapon(e) {
    if (!e.marksman || e.dead) return;
    const rig=e.pilly, until=(e.flashUntil||0)-now;
    const releasing=!!e.shotVisual;
    let mode='melee', progress=0, weight=0;
    if (!e.wind && !e.swing && !e.hitT) {
      if (releasing || until>0) {
        mode='fire'; progress=releasing?0:1-until/FLASH; weight=1;
      } else if (e.aim) {
        mode='aim'; progress=1-(e.aim.at-now)/PATROL_SHOT.aim;
        weight=THREE.MathUtils.smoothstep(progress,0,.53);
      } else if (e.flashUntil && until>-RELOAD) {
        mode='reload'; progress=-until/RELOAD;
        weight=1-THREE.MathUtils.smoothstep(progress,0,.28);
      } else if (e.flashUntil && e.alertUntil>now) mode='carry';
    }
    if (rig?.setWeaponPose && rig.musket) {
      if (e.musket) e.musket.visible=false;
      if (e.o.userData.wrist) e.o.userData.wrist.visible=false;
      rig.setWeaponPose({mode,progress});
      if (weight>0) pointMusket(rig.musket,null,e.shotVisual||e.aimPoint,weight);
      return rig.musket;
    }
    const anchor=rig?.socket || e.o.userData.wrist;
    const draw=mode!=='melee' && !!anchor;
    if (rig?.sword) rig.sword.visible=!draw;
    if (e.o.userData.wrist) e.o.userData.wrist.visible=!draw;
    if (!draw) { if (e.musket) e.musket.visible=false; return; }
    if (!e.musket) {
      gunMat ||= new THREE.MeshLambertMaterial({vertexColors:true});
      e.musket=new THREE.Mesh(musketGeo(),gunMat);
      e.musket.name='patrol-musket'; e.musket.scale.setScalar(.70); e.o.add(e.musket);
    }
    e.musket.visible=true;
    e.musket.rotation.set(.42*(1-weight),0,0);
    pointMusket(e.musket,anchor,e.shotVisual||e.aimPoint,weight);
    return e.musket;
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
    e.reloadSerial=(e.reloadSerial||0)+1;
    e.reloadMove={from:now+1.0,until:Math.min(now+2.25,e.fireAfter-.2),target:p.p||null,px:p.x,pz:p.z,attempted:false,goal:null};
    // Keep the established simulation line and damage origin unchanged.
    // Effects sample the fitted gun at the end of this same render tick.
    (e.shotVisual ??= new THREE.Vector3()).set(x+dx*end,y+dy*end,z+dz*end);
    if (hit&&!e.practice&&!p.godView) {if(p.p)crewHurt?.(p,PATROL_SHOT.dmg);else hurt?.(PATROL_SHOT.dmg, {x,z});}
  }
  const pve = enemies({
    root:world.root, ground:world.ground, low, emitKills:false, me:target,
    poseWeapon,
    blocked:(x,z,e)=>!walk(x,z,e),
    separation: expanded ? PATROL_SEPARATION : undefined,
    directive(e,cap,dt) {
      // Only a living eligible captain activates a camp. A nearby living crew
      // member can draw attacks. Windup/aim stays locked to the original victim.
      const diversion=!cap?.godView&&e.challengeUntil>now&&openActor(e.challenger)&&!e.challenger.shoreDead&&e.challenger.shoreFight&&distance(e.challenger,e.x,e.z)<=SHORE_MUSKET.reach&&see(e,e.challenger)?e.challenger:null;
      const captainEligible=pursueActor(cap);
      if(islandAlarm(cap)&&!e.engagedCaptain)alert(e,true);
      // Spot a captain at the wider range even when they approach from just
      // outside our ring. LOS is mandatory; only this spotter stays engaged.
      if(!e.engagedCaptain&&captainEligible&&onLayer(cap)&&distance(cap,e.x,e.z)<=(site.stronghold?PATROL_AGGRO.stronghold:PATROL_AGGRO.mainland)&&now>=(e.nextSee||0)){
        e.nextSee=now+.24;
        if(see(e,cap)){
          alert(e,true);
          for(const mate of pve.list)if(!mate.dead&&mate!==e&&!!mate.practice===!!e.practice&&distance(mate,e.x,e.z)<13)alert(mate);
        }
      }
      if(!captainEligible&&e.engagedCaptain){
        e.engagedCaptain=false;engagedSlots.delete(e.slot);e.alertUntil=0;
      }
      const p=openActor(cap)?(e.aim?e.aim.target||cap:e.wind>0?e.windTarget||cap:diversion||(!cap?.godView&&!e.engagedCaptain&&crewDefender?.(e,cap,c=>openActor(c)&&see(e,c)))||cap):
        captainEligible&&e.engagedCaptain?cap:null;
      e.nextVictim=p;
      const valid = openActor(p) && (p.y == null || Math.abs(world.ground(p.x,p.z)-p.y)<1.5);
      const dd = valid ? distance(p,e.x,e.z) : Infinity;
      if(e.reloadMove&&(dd<6.4||dd>12||e.hitT>0||now>=e.reloadMove.until))e.reloadMove=null;
      if (!valid) {
        if(!e.engagedCaptain)e.alertUntil=0;
        e.wind=e.swing=0; e.aim=null; e.flashUntil=0; e.reloadMove=null;
      }
      if (e.aim) {
        if (e.hitT>0 || dd<PATROL_SHOT.min*.78 || Math.hypot(e.x-e.aim.x,e.z-e.aim.z)>.3) e.aim=null; // hit or close pressure interrupts aim
        else if (now>=e.aim.at) { const aim=e.aim; e.aim=null; fireMusket(e,p,aim); }
      }
      if(e.pilly?.root&&e.hitT>0){e.aim=null;e.wind=e.swing=0;e.flashUntil=0;e.reloadMove=null;return {x:e.x,z:e.z,chase:false,hold:true};}
      const readying=!!e.aim || e.flashUntil>now;
      if (readying) return { x:e.x, z:e.z, chase:false, hold:true };
      if (e.wind > 0) {
        e.wind -= dt;
        if (e.wind < 1e-9) e.wind = 0;
        if (e.wind <= 0 && valid && inRaiderArc(e,p,.08) && !e.hitT && see(e,p) &&
            !world.blocked((e.x+p.x)*.5,(e.z+p.z)*.5,e.x,e.z)) {if(!e.practice&&!p.godView){if(p.p)crewHurt?.(p,e.K.dmg);else hurt?.(e.K.dmg);}}
        return { x:e.x, z:e.z, chase:false, hold:true };
      }
      if (e.swing > 0) return { x:e.x, z:e.z, chase:false, hold:true };
      if(!valid&&captainEligible&&e.engagedCaptain){
        // Continue toward the edge (never outside the authorized NPC ring
        // or through water, walls, or an upper/lower floor). When the
        // captain returns to attackable ground, resume the existing combat.
        const goal=(onLayer(cap)||islandAlarm(cap))&&!ring(cap.x,cap.z)&&distance(cap,e.x,e.z)>e.K.reach
          ?patrolPursuitGoal(e,cap,walk,pve.list):null;
        if(goal)return{x:goal.x,z:goal.z,chase:true,attackTarget:site.stronghold?null:cap};
        return{x:e.x,z:e.z,chase:false,hold:true};
      }
      if(valid&&p?.p&&!e.engagedCaptain&&dd<=(site.stronghold?PATROL_AGGRO.stronghold:PATROL_AGGRO.mainland)&&now>=(e.nextSee||0)){
        e.nextSee=now+.24;if(see(e,p))alert(e);
      }
      if (valid && e.alertUntil > now) {
        if (e.marksman && dd>=PATROL_SHOT.min && dd<=PATROL_SHOT.max && now>=e.fireAfter && !e.hitT && see(e,p)) {
          aimMusket(e,p,dd);
          return { x:e.x, z:e.z, chase:false, hold:true };
        }
        // Reloading marksmen keep a ranged lane if safe, rather than
        // sprinting into the sword group. Close pressure still permits the
        // existing sword defense. No changes to fire rate or damage.
        if(e.marksman&&dd>=PATROL_SHOT.min*.78&&dd<=PATROL_SHOT.max&&repositionSight(e,p)){
          if(dd>=6.4&&dd<=12){
            const move=e.reloadMove;
            if(move&&now>=move.from&&now<move.until&&now<e.fireAfter&&!e.hitT){
              if(move.target!==(p.p||null)||Math.hypot(p.x-move.px,p.z-move.pz)>1.2)e.reloadMove=null;
              else{
                if(!move.attempted){move.attempted=true;move.goal=marksmanReloadLeg(e,p,walk,pve.list,q=>see(q,p));}
                if(move.goal){
                  if(distance(e,move.goal.x,move.goal.z)>.15&&distance(e,move.goal.x,move.goal.z)<=1.6&&reloadLegOpen(e,move.goal,walk,pve.list))
                    return{x:move.goal.x,z:move.goal.z,chase:true,attackTarget:p};
                  move.goal=null;
                }
              }
            }
            e.yaw=Math.atan2(p.x-e.x,p.z-e.z);return{x:e.x,z:e.z,chase:false,hold:true};
          }
          const lane=patrolFormation(e,p,walk,pve.list);
          return{x:lane.x,z:lane.z,chase:true,attackTarget:p};
        }
        e.reloadMove=null;
        let aim=expanded?patrolFormation(e,p,walk,pve.list):pillyApproach(e,p,dd,walk);
        if(site.stronghold&&dd>e.K.reach&&distance(e,aim.x,aim.z)<.15)
          aim=patrolPursuitGoal(e,p,walk,pve.list)||aim;
        return { x:aim.x, z:aim.z, chase:true,attackTarget:p };
      }
      e.reloadMove=null;
      // Each Pilly wanders independently around its own anchor. Choose
      // only reachable local legs; skip obstructed terrain, never a mate's lane.
      const route=expanded?lanes[e.slot]:stops;
      const openLeg=q=>{
        const span=distance(e,...q),n=Math.max(1,Math.ceil(span/.8));
        let prev=e;
        for(let i=1;i<=n;i++){
          const x=e.x+(q[0]-e.x)*i/n,z=e.z+(q[1]-e.z)*i/n;
          if(!walk(x,z,prev))return false;
          prev={x,z};
        }
        return true;
      };
      let q=route[e.route];
      if (distance(e,...q)<1.1 || now >= e.turnAt || !walk(...q)) {
        e.turnAt=now+7+(e.slot||0)*1.1;
        for (let i=1;i<=route.length;i++) {
          const n=(e.route+i)%route.length;
          if (expanded?openLeg(route[n]):walk(...route[n])) { e.route=n; q=route[n]; break; }
        }
      }
      if (!walk(...q)) q=expanded?stops[e.slot]:[e.hx,e.hz];
      if(expanded && !walk(...q)) q=[e.x,e.z];
      return { x:q[0], z:q[1], chase:false };
    },
    windup(e) {
      e.flashUntil=0; // Keep the sword between swings until the next ranged attack.
      e.wind=WINDUP;e.windTarget=e.nextVictim?.p?e.nextVictim:null;
      if (now >= nextSwingNotice) { nextSwingNotice=now+2; say?.('PILLY WINDING UP · STEP BACK',900); }
      return WINDUP;
    },
  });
  pve.root.name='local_pilly_patrol';
  const drops=[];
  let coinGeo,coinMat;
  function rewardDrop(e){
    // Purely visual payout burst; the receipt has already credited Booty.
    coinGeo ||= new THREE.CylinderGeometry(.15,.15,.047,10);
    coinMat ||= new THREE.MeshStandardMaterial({color:0xf5b72f,metalness:.68,roughness:.38,emissive:0x493208});
    const y=world.ground(e.x,e.z)+.6;
    for(let i=0;i<3;i++){
      const mesh=new THREE.Mesh(coinGeo,coinMat),a=i*2.4;
      mesh.position.set(e.x,y,e.z);mesh.rotation.z=Math.PI*.5;mesh.name='pilly_reward_coin';
      pve.root.add(mesh);drops.push({mesh,x:e.x,y,z:e.z,dx:Math.cos(a)*.7,dz:Math.sin(a)*.7,t:0});
    }
  }
  function tickDrops(dt){
    for(let i=drops.length-1;i>=0;i--){
      const d=drops[i];d.t+=dt;
      if(d.t>=1.15){d.mesh.removeFromParent();drops.splice(i,1);continue;}
      const t=d.t/1.15;d.mesh.position.set(d.x+d.dx*t,d.y+Math.sin(t*Math.PI)*.9,d.z+d.dz*t);
      d.mesh.rotation.y+=dt*7;d.mesh.scale.setScalar(1-Math.max(0,(t-.7)/.3));
    }
  }
  function dropThreats(){
    engagedSlots.clear();
    for(const e of pve.list)if(e.engagedCaptain){e.engagedCaptain=false;e.alertUntil=0;e.aim=null;e.wind=e.swing=0;e.flashUntil=0;e.reloadMove=null;}
  }
  const clear = (retain=false) => { if(!retain)dropThreats();if (pve.list.length) pve.clear();for(const d of drops)d.mesh.removeFromParent();drops.length=0; };
  const hasThreat=()=>engagedSlots.size>0;
  function spawnSlot(p,capacity,practice=false,threatOnly=false){
    if(!p?.alive||pve.list.length>=capacity)return false;
    const ids=expanded?stops.map((_,i)=>i).sort((a,b)=>distance(p,...stops[b])-distance(p,...stops[a])):pve.list.length?[2,3,0,1]:[0,1,2,3];
    if(!practice)ids.sort((a,b)=>Number(engagedSlots.has(b))-Number(engagedSlots.has(a)));
    for (const i of ids) {
      const q=stops[i];
      if(threatOnly&&!engagedSlots.has(i))continue;
      if (distance(p,...q)<(expanded?8:site.minSpawn) || (respawnBySlot.get(i)||0)>now || !walk(...q) || pve.list.some(e=>e.slot===i||distance(e,...q)<4)) continue;
      const marksman=!pve.list.some(n=>n.marksman && !n.dead);
      const e=pve.spawn('raider',...q,{home:[hx,hz],leash:radius,tag:'local_patrol',marksman});
      if(!e)return false;
      Object.assign(e, { slot:i, spawnId:practice?null:site.firstId+i, practice, route:expanded?1:(i+1)%stops.length, turnAt:now+7+i*1.1, engagedCaptain:!practice&&engagedSlots.has(i), alertUntil:!practice&&engagedSlots.has(i)?Infinity:0, wind:0, aim:null, fireAfter:now+1.25, marksman });
      if(practice){e.o.name='pilly_practice_local';e.o.userData.practice=true;}
      return true;
    }
    return false;
  }
  function spawnPractice(capacity){
    const p=actor();
    return !!(openActor(p)&&Math.abs((p.y??world.ground(p.x,p.z))-world.ground(p.x,p.z))<1.5&&spawnSlot(p,capacity,true));
  }
  let streamOnly=false;
  function tick(dt, active, capacity=expanded?4:low?1:2,retain=false) {
    now+=dt;
    if(!active){clear(retain);return;}
    const eligible=active?actor():null;
    const visual=active&&site.stronghold&&!eligible?godView?.():null;
    const p=eligible||visual||(active&&site.stronghold?streamActor?.():null);
    // The old protected transition despawned every encounter. Preserve that
    // boundary: visual-only guards must not carry a queued paid encounter
    // into (or back out of) protection. Refill immediately within the cap.
    const viewing=!!(p&&!eligible);
    if(site.stronghold&&streamActor&&viewing!==streamOnly){
      clear();nextSpawn=now;streamOnly=viewing;
    }
    if(!(eligible||visual)||!pursueActor(eligible||visual))dropThreats();
    const pursuing=!!(eligible||visual)&&pursueActor(eligible||visual)&&hasThreat();
    const limit=pursuing?Math.max(sleep,PATROL_AGGRO.retain):sleep;
    if(!p||!p.alive){clear();return;}
    const alarm=!!(eligible||visual)&&islandAlarm(p);
    if(!alarm&&distance(p,hx,hz)>limit){clear(pursuing);return;}
    const d=distance(p,hx,hz);
    // Trim only untouched, idle actors when density drops. Never erase a
    // paid encounter mid-fight or a pending server receipt.
    if(pve.list.length>capacity)for(const e of [...pve.list].filter(e=>!e.dead&&!e.rewardBusy&&e.hp===e.max&&e.alertUntil<=now).sort((a,b)=>distance(p,b.x,b.z)-distance(p,a.x,a.z))){
      if(pve.list.length<=capacity)break;pve.remove(e);
    }
    if ((alarm||d<wake||pursuing&&d<=PATROL_AGGRO.retain) && (expanded || d>site.minSpawn) && (expanded || now>=spawnIn) && now>=nextSpawn && pve.list.length<capacity) {
      nextSpawn=now+1;
      spawnSlot(p,capacity,false,!alarm&&d>=wake);
    }
    if (pve.list.length) pve.tick(Math.min(.05,dt),now);
    if(drops.length)tickDrops(dt);
    for(const e of pve.list) {
      if(e.dead || !e.marksman) continue;
      // Sample only the effect after the current frame's arm and gun are final.
      const gun=poseWeapon(e);
      if(e.shotVisual){
        const end=e.shotVisual;
        let visible=!!gun;
        if(gun) for(let part=gun;part;part=part.parent) {
          if(!part.visible){visible=false;break;}
          if(part===e.o)break;
          if(!part.parent)visible=false;
        }
        if(visible && e.o.parent){
          const {x,y,z}=gun.localToWorld(musketMuzzle());
          if(Number.isFinite(x+y+z)) shot?.(x,y,z,end.x,end.y,end.z);
        }
        e.shotVisual=null;
      }
    }
  }
  function hearShot(x,z) {
    const p=actor();
    if (!p?.alive || !outside(x,z) || Math.hypot(x-hx,z-hz)>site.hearing+radius) return;
    for (const e of pve.list) if (distance(e,x,z)<site.hearing) alert(e);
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
        a=pillyBodyShot(e,world.ground,x,z,f,max,vOk);
        if(a===null)continue;
      } else {
        a=dx*f.x+dz*f.z;
        if(a<.3||a>=max||Math.abs(dx*f.z-dz*f.x)>.62|| (vOk&&!vOk(a,y-.1,y+2.05)))continue;
      }
      if (!clearSight(x,sourceY,z,e.x,y+1.25,e.z)) continue;
      max=a; hit={e,a,high:pillyHighHit(e,world.ground,a,vOk?.ray),side:Math.sign(dx*f.z-dz*f.x),...pillyImpactDirection(e,x,z),report:vOk?.onPilly};
    }
    return hit;
  }
  function defeated(e){if(!e.practice)engagedSlots.delete(e.slot);e.engagedCaptain=false;spawnIn=now+48;respawnBySlot.set(e.slot,now+48);}
  function hit({e,high=false,side=1,recoilSide,recoilForward,report},dmg,from='musket') {
    const p=actor();
    if(!pve.list.includes(e)||e.dead||!p?.alive||!pursueActor(p)||!outside(e.x,e.z)||!(dmg>0))return false;
    // The actual hit path, including a traced ranged hit from beyond the
    // visual detection radius, locks this defender to the attacker. Never
    // treat a stray sound or a failed local trace as a permanent hit.
    alert(e,true);
    const impact={high,side,recoilSide,recoilForward,report};
    if(!reward||e.practice){if(pve.damage(e,dmg,from,impact)&&e.dead)defeated(e);return true;}
    if(e.rewardBusy){report?.({pending:true});return false;}
    e.rewardBusy=true;
    // Immediate animation only; exact HP waits for the server receipt.
    pve.react?.(e,from,impact);report?.({pending:true});
    const sample={spawn:e.spawnId,x:p.x,z:p.z,enemyX:e.x,enemyZ:e.z,weapon:from==='sword'?'sword':'musket',damage:Math.max(19,Math.min(21,Math.floor(dmg)))};
    reward.hit(e,sample).then(r=>{
      if(!pve.list.includes(e)||e.dead)return;
      if(r?.ok===true && Number.isFinite(+r.hp)){
        const hp=Math.max(r.dead===true?0:1,Math.min(e.max,+r.hp));
        if(Number.isFinite(r.startHp)&&r.startHp>0&&r.startHp<=e.max&&r.startHp!==e.hp){if(pve.syncHp)pve.syncHp(e,r.startHp);else e.hp=r.startHp;}
        if(hp<e.hp){pve.damage(e,e.hp-hp,from,impact);if(e.dead){defeated(e);if(r.dead===true&&Number(r.delta)===50)rewardDrop(e);}}
        else if(hp>e.hp){if(pve.syncHp)pve.syncHp(e,hp);else e.hp=hp;}
      }else if(r?.cooldown){
        respawnBySlot.set(e.slot,now+Math.max(1,Math.min(48,+r.cooldown||48)));
        if(!e.practice)engagedSlots.delete(e.slot);
        pve.remove(e);
      }else if(r?.practice){
        if(pve.damage(e,dmg,from,impact)&&e.dead)defeated(e);
      }
    }).catch(()=>{}).finally(()=>{e.rewardBusy=false;});
    return true;
  }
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
      if(hit({e,side:Math.sign(dx*f.z-dz*f.x),...pillyImpactDirection(e,p.x,p.z),report:S.onPilly},S.dmg||25,'sword'))any=true;
    }
    return any;
  }
  // On a paid patrol only a captain receipt can remove HP. A supporting
  // shot or cut draws the next attack and never cancels one in progress.
  function challenge(e,c){
    if(!pve.list.includes(e)||e.dead||!openActor(actor())||!c?.p||c.shoreDead||
       !openActor(c)||!see(e,c)||e.alertUntil<=now)return false;
    e.challenger=c;e.challengeUntil=now+1.9;
    return true;
  }
  function crewShot(e,c){
    if(!c?.p||c.shoreDead||!openActor(c)||!openActor(actor())||!pve.list.includes(e)||
       e.dead||e.rewardBusy||e.alertUntil<=now||!ring(e.x,e.z)||!outside(e.x,e.z))return false;
    const span=distance(c,e.x,e.z);
    if(span<.75||span>SHORE_MUSKET.reach)return false;
    const y=world.ground(c.x,c.z)+1.34,f={x:(e.x-c.x)/span,z:(e.z-c.z)/span};
    const slope=(world.ground(e.x,e.z)+1.06-y)/span;
    const ray={o:[c.x,y,c.z],d:[f.x,slope,f.z]};
    const first=pillyBodyShot(e,world.ground,c.x,c.z,f,span,{ray});
    if(first==null||clearDistance(c.x,y,c.z,f.x,slope,f.z,first)<first)return false;
    for(const other of pve.list)if(e!==other&&!other.dead&&
      pillyBodyShot(other,world.ground,c.x,c.z,f,first,{ray})!=null)return false;
    if(reward&&!e.practice)return challenge(e,c);
    return crewDamage(e,SHORE_MUSKET.damage,c);
  }
  function crewTargets(){
    if(!openActor(actor()))return [];
    return pve.list.filter(e=>!e.dead&&e.alertUntil>now&&ring(e.x,e.z)&&outside(e.x,e.z))
      .map(e=>({actor:e,shoot:c=>crewShot(e,c),canStrike:!reward||e.practice,
      intercept:reward&&!e.practice?c=>distance(c,e.x,e.z)<=1.81&&
        !world.blocked((c.x+e.x)*.5,(c.z+e.z)*.5,c.x,c.z)&&challenge(e,c):null,hit:(c,n)=>{
        if(!pve.list.includes(e)||e.dead||!openActor(c)||distance(c,e.x,e.z)>2.05||!see(e,c)||!(n>0))return false;
        // Production patrol HP is receipt-backed. Companion strikes cannot
        // impersonate captain hits, claim kills, emit XP or mint Booty.
        if(reward&&!e.practice)return false;
        return crewDamage(e,n,c);
      }}));
  }
  function crewDamage(e,n,c){
    if(!pve.damage(e,n,'crew',pillyImpactDirection(e,c.x,c.z)))return false;
    if(e.dead)defeated(e);
    return true;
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
  return { tick, clear, dropThreats, hasThreat, spawnPractice, hearShot, trace, hit, sword, crewTargets, aimables, visibleMarkers, count:()=>pve.list.length, owns:e=>pve.list.includes(e) };
}

// Mainland keeps four actors on Low/phones and six on desktop. The primary
// encounter fills up to four; a nearby second encounter can fill spare budget.
// Never evict individual wounded actors just to make a distant group denser.
export function createPillyPatrol(opts) {
  if(!PILLY_PATROL_ON)return null;
  const sites=opts.sites||ALL_PATROL_SITES, expanded=sites.length>1;
  if(!expanded)return createCamp({...opts,site:sites[0],expanded:false});
  const centers=sites.map(site=>opts.layout.footToHarbor(...site.home)), camps=new Map();
  const wake=opts.low?PATROL_STREAM.lowWake:PATROL_STREAM.wake;
  const sleep=opts.low?PATROL_STREAM.lowSleep:PATROL_STREAM.sleep;
  const getMax=fort=>populationBudget(fort?(opts.low?4:8):(opts.low?PATROL_STREAM.lowMax:PATROL_STREAM.highMax),opts.low?4:8,populationDensity('land'));
  let active=[],current=-1,lastPractice=-Infinity;
  const capacity=(id,fort)=>Math.min(fort||id===current||populationDensity('land')>100?4:2,Math.max(0,getMax(fort)-active.reduce((n,i)=>n+(i===id?0:camps.get(i)?.count()||0),0)));
  function spawnPractice(){
    const now=performance.now();
    if(now-lastPractice<5000)return {ok:false,why:'Wait a few seconds between practice spawns.'};
    if(current<0||!active.length)return {ok:false,why:'Move closer to an unsafe Pilly patrol.'};
    const fort=sites[current].stronghold;
    for(const id of active)if(camps.get(id)?.spawnPractice(capacity(id,fort))){
      lastPractice=now;return {ok:true};
    }
    return {ok:false,why:'No clear free patrol slot within your device budget.'};
  }
  function clear(){for(const c of camps.values())c.clear();active=[];current=-1;}
  function tick(dt,on){
    const a=on?opts.actor():null;
    const visual=on&&!a?opts.godView?.():null;
    const p=a||visual||(on?opts.streamActor?.():null);
    if(!p?.alive){clear();return;}
    const d=centers.map(([x,z])=>distance(p,x,z));
    const target=a||visual;
    const retain=!!target?.alive&&!pointInPoly(...opts.layout.harborToFoot(target.x,target.z))&&opts.world.water(target.x,target.z)==null&&opts.world.deckAt?.(target.x,target.z)==null;
    if(!retain)for(const c of camps.values())c.dropThreats();
    // A protected viewer may only stream the fort; preserve mainland patrol
    // eligibility. The camp's combat target remains actor(), never this view.
    const ranked=d.map((_,i)=>i).filter(i=>sites[i].stronghold?opts.strongholdEnabled?.()!==false:!!a?.alive).sort((a,b)=>d[a]-d[b]);
    let nearest=ranked[0];
    if(nearest===undefined){clear();return;}
    // Do not evict a live fight merely because another camp is nearer.
    // A distant ring is suspended, not forgotten, preserving the existing
    // device actor budget while the captain travels across the island.
    const pinned=retain?ranked.find(i=>camps.get(i)?.hasThreat()&&d[i]<=PATROL_AGGRO.retain&&(!sites[i].stronghold||!p.onPillyIsland||d[i]<=sites[i].leash+7||d[i]<=d[nearest]+7)):undefined;
    if(pinned!==undefined)nearest=pinned;
    else if(current>=0&&ranked.includes(current)&&d[current]<sleep&&
       (sites[current].stronghold ? d[nearest]+7>=d[current] : d[current]<60||d[nearest]+12>=d[current]))nearest=current;
    const fort=sites[nearest].stronghold;
    if(d[nearest]>=(fort?148:sleep)&&pinned===undefined&&!(fort&&p.onPillyIsland&&(a||visual))){
      for(const c of camps.values())c.tick(dt,false,0,retain);
      active=[];current=-1;return;
    }
    current=nearest;
    // Keep twelve logical guard slots; only nearby squads render.
    // Four on phones, eight at most on desktop, staggered spawns.
    const ids=fort?[current,...ranked.filter(i=>i!==current&&sites[i].stronghold&&d[i]<(active.includes(i)?148:128)).slice(0,opts.low?0:1)]:[current];
    if(!fort&&!opts.low){
      const next=ranked.find(i=>i!==current&&d[i]<(active.includes(i)?sleep:wake));
      if(next!==undefined)ids.push(next);
    }
    for(const id of active)if(!ids.includes(id))camps.get(id)?.clear(retain);
    active=ids;
    for(const id of active)if(!camps.has(id))camps.set(id,createCamp({...opts,site:sites[id],expanded:true}));
    for(const [id,c] of camps)if(!active.includes(id))c.tick(dt,false,0,retain);
    for(const id of active){
      const c=camps.get(id);
      c.tick(dt,true,capacity(id,fort));
    }
  }
  const invoke=(name,...args)=>active.map(id=>camps.get(id)?.[name]?.(...args));
  return {tick,clear,spawnPractice,hearShot:(...a)=>invoke('hearShot',...a),trace:(...a)=>invoke('trace',...a).filter(Boolean).sort((a,b)=>a.a-b.a)[0]||null,
    hit:(h,...a)=>active.map(id=>camps.get(id)).find(c=>c.owns(h.e))?.hit(h,...a),
    sword:(...a)=>invoke('sword',...a).some(Boolean),crewTargets:()=>invoke('crewTargets').flat(),aimables:()=>invoke('aimables').flat(),visibleMarkers:()=>invoke('visibleMarkers').flat()};
}
