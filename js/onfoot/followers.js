// [Emerly v106] CREW FOLLOWERS ashore (BANKSY): 3 of your crew (2 on Low quality) step off the ship with you and follow you round
// the island. Local only (nobody else sees them, no network). Each keeps their own body / skin / hair and wears YOUR hat + clothes
// (the same crew rule as the deck crew: no hooks / pegs / parrots, those stay on the captain).
//  - they walk YOUR path: a breadcrumb trail of where you actually walked (always walkable), each a little further back, so they
//    go round walls, trees and rocks the way you did instead of cutting through them; small side offsets only where free
//  - walk / run blend matches their speed (they sprint to catch up), hop when you jump (staggered), wade / swim where you do
//  - idle: they stop a short way off, face you, glance around now and then
//  - lost (> 40 m behind, e.g. after a long run or a fast jump): they quietly regroup behind you
//  - cheap: one v4 Low pirate each (2 draw calls + their gear), hidden beyond 70 m, no per-frame allocation
import { createShoreOrders } from './shoreOrders.js';
import { loadPirate } from './pirate.js';
import { arm, rig } from './swimPose.js';
import { attachBlade } from './shoreCrewBlade.js';
import { syncCrewHp, tickCrewHp, releaseCrewHp } from '../island/moneyMakers/pillyHud.js';
import * as THREE from 'three';
import { dryDockContext,dryDockSupport,dryDockFollowerStart } from './dockFollowerFooting.js';
import { recoveryLanding,recoveryTrail,recoveryTarget,recoveryContact,recoveryRide,stepRecoveryRide,recoveryProgressClear,setRecoveryRideLanding,harborRecoveryLadder } from './crewRecovery.js';
import { WALK } from './walker.js';
import { PHYS, newBody, placeBody, jumpBody, stepBody, wadeFactor, poseBody, waterFX, bodyFX, climbing, SWIM_SURGE } from './physics.js'; // [Raul] they fall, wade + swim like you
import { applyGear, getLocalGear, getLocalColors, normalizeGear } from '../pirateGear.js';
import { shoreCrewGear, crewWeaponsOf, crewAppearance } from '../crewV4.js';
import { crewGear } from '../crewLoadout.js';
import { deckhandSeed } from '../shipCrewRoster.js';
import { localWeaponLook } from './weaponLook.js';
import { makeTrail, makeMover, followStep, CREW_SPEED, crewStartSpot, createCrewHops, dryCrewYield, wharfCrewMotionGuard } from './followPath.js'; // [Raul items redo 2] the pathing below, shared with the ground pets (js/onfoot/pets.js)
import { seatCrew, CREW_PER_BENCH } from './coliseumSpectators.js';
import { trimAccessoryShadows } from '../opt.js'; // [Emerly perf-v304]

const FOLLOWER_HOP = 1.1; // The captain's new jump tuning doesn't enlarge cosmetic crew hops.
const LOOKS = [{ skin: 2, hair: 1 }, { skin: 4, hair: 2, female: true }, { skin: 0, hair: 4 }];
// Personality belongs to the existing local follower slot, not their outfit,
// quality preset, display name, or network/saved state.
const CREW_VOICES = Object.freeze([
  { name: 'Rook', dive: ['Glad you made it back up, Captain.', 'Easy breaths, Captain.'], pots: ['Mind the claws, Captain.', 'That haul was worth the wait.'] },
  { name: 'Tamsin', dive: ['Let that haul dry out before we stow it.', 'Good haul. We can sort it ashore.'], pots: ['Good haul. Let’s get it to market.', 'That’ll make a fine market haul.'] },
  { name: 'Flint', dive: ['You went down for salvage and brought back half the sea.', 'The sea can keep the water. We’ll keep the haul.'], pots: ['They’re invited to supper. They won’t like why.', 'That pot pulled its weight.'] },
]);
const VOICE_GAP_MS = 22000, CUE_GAP_MS = 36000, SPEAKER_RANGE2 = 64;

export function createCrewChatter() {
  let last = -Infinity, nextSlot = 0;
  const lastCue = { dive: -Infinity, pots: -Infinity }, utterances = CREW_VOICES.map(() => ({ dive: 0, pots: 0 }));
  return (cue, { crew, captain, now }) => {
    if ((cue !== 'dive' && cue !== 'pots') || !captain || !Number.isFinite(now) ||
        now - last < VOICE_GAP_MS || now - lastCue[cue] < CUE_GAP_MS) return null;
    for (let k = 0; k < CREW_VOICES.length; k++) {
      const i = (nextSlot + k) % CREW_VOICES.length, c = crew?.[i];
      if (!c?.p?.object?.visible || c.spectating || c.fight || c.zip || c.body?.air) continue;
      const dx = c.x - captain.x, dz = c.z - captain.z, dy = c.y - captain.y;
      if (!(dx * dx + dz * dz + dy * dy <= SPEAKER_RANGE2)) continue;
      const speaker = CREW_VOICES[i], options = speaker[cue];
      const text = options[utterances[i][cue]++ % options.length];
      nextSlot = (i + 1) % CREW_VOICES.length; last = lastCue[cue] = now;
      return { speaker: speaker.name, text };
    }
    return null;
  };
}

// Reuse the existing reward toast; only crew dialogue reaches the polite
// live region, and the visible line never receives pointer/focus input.
export function appendCrewCaption(toast, status, note) {
  if (!note) { if (status.textContent) status.textContent = ''; return; }
  const doc = toast.ownerDocument, line = doc.createElement('small'), name = doc.createElement('b');
  line.className = 'crew-line'; line.setAttribute('aria-hidden', 'true');
  name.textContent = note.speaker + ': ';
  line.append(name, note.text); toast.appendChild(line);
  status.textContent = note.speaker + ': ' + note.text;
}

const BACK = [2.4, 4.0, 5.6], SIDE = [-1.1, 1.1, 0], STEP = 0.8, TRAIL_N = 64;
// Two close rear-flank guards, one rear guard; never run in front of the
// carrier. Follow the same collision-aware breadcrumb path and wet/zip routes.
export const FLAG_ESCORT_BACK=[2.0,2.0,3.6],FLAG_ESCORT_SIDE=[-1.60,1.60,0];

const DEFLECT = typeof location !== 'undefined' && /[?&]deflect=0/.test(location.search) ? null : [0.6, -0.6, 1.2, -1.2];   // [Timothy collisions] ?deflect=0 = old
// [Emerly] keepOut(x, z, i) -> null | [x, z]: places the crew must not walk into (the SWORD PIT / MUSKET RANGE, js/onfoot/battle.js);
// a target inside one becomes that place's waiting spot for follower i (outside the gate), and they never step across its edge.
// [remote-crew] count / gearOf / colorsOf: another pirate's shore crew (js/onfoot/net.js): their Crew Shop loadout from the wire, fewer of them
export function createFollowers({ scene, world, walker, low, keepOut = null, count = null, gearOf = null, colorsOf = null, weaponLookOf = gearOf ? null : localWeaponLook, stageLocal = false, mirror = null, crewSafe = null, shoreRoster = null, flagEscort = null, lookSeedOf = deckhandSeed, onActive = null, holdArt = null, onMovementNotice = null, shoreAllowed = ()=>true }) {
  // Three actual combat slots on every local quality; remote/cosmetic legacy budgets remain intact.
  const n = count ?? (shoreRoster ? 3 : low ? 2 : 3), base = [], crew = [];
  const treadCrew=!gearOf&&!!world.batteryFooting;
  let seats = null, scubaOutfit=false, shoreBladeMat=null;
  const TR = makeTrail(STEP, TRAIL_N), trail = TR.trail,orderTrail=makeTrail(.18,320); // [x, z] newest first, ~STEP m apart
  // [v109b] the crew wears YOUR resolved clothes colours: your picked clothes colour (outfitColor) or your ship skin's when it's 0 / SHIP,
  // + your hat colour. Always read from pirateGear (getLocalGear + getLocalColors), never from the event detail (the BR profile's copy
  // has no free colours), and re-dress when the gear, the colour or the ship skin changes.
  const NAKED = { hat: 'none', outfit: 'shirtless', eyes: 'plain', parrot: 'none', hook: 'none' };
  // [Timothy] the crew's OWN loadout (Crew Shop, js/crewLoadout.js), not your hat + clothes
  const want = () => { const g = (gearOf ? gearOf() : shoreCrewGear({ ...crewGear(), ...crewWeaponsOf(getLocalGear()) })) || NAKED, c = colorsOf ? colorsOf() : getLocalColors(); return { g, c, k: JSON.stringify([g, c]) }; }; // [v280] shoreCrewGear = crew + classic pants cover
  let cur = want(), gear = cur.g, chkT = 0;
  function dressFollower(p,g,colors) {
    // A staged crew member has a fixed body. Its GLB reads the figure's
    // wardrobe on arrival, while combat reads the outer walker's gear.
    // Seed both now so the first landing doesn't equip three rigs at once.
    const root=p.object, figure=staging && p.figure;
    const target=figure && (g!==NAKED || figure.userData.gear) ? figure : root;
    applyGear(target,g,colors);
    if(target!==root){
      root.userData.gear=target.userData.gear;
      root.userData.gearColors=colors;
    }
    trimAccessoryShadows(root);
  }
  // The same stable roster seed paints both the deck shader/native model
  // and this land rig, including a captain-selected deckhand replacement.
  const identity=(i)=>i<3?lookSeedOf(i):null;
  function slotGear(g,i){const seed=identity(i);if(seed==null)return g;const a=crewAppearance(seed);return {...g,skinColor:a.skinColor,hairColor:a.hairColor,eyeColor:a.eyeColor,body:a.female?1:0};}
  function addCrew(i) {
    // [v128] BANKSY "THE GIRLS too": the Low body (flat unlit skin chunks, jagged hair) right next to you on desktop; Low only on Low quality
    // [v130] BANKSY "no crew walking with me": v128 put that note at the end of this line and commented out applyGear / scene.add
    // NPC followers receive scene light on Low; the player's own gear
    // and existing High materials keep the original render path.
    const seed=identity(i),look=seed==null?LOOKS[i%LOOKS.length]:{skin:crewAppearance(seed).skinColor-1,hair:crewAppearance(seed).hairColor-1,female:crewAppearance(seed).female};
    const p = loadPirate({ look, low, outline: false, worldLitWardrobe: true, bodyFromGear:seed!=null, weaponLookOf }); p.setScubaOutfit(scubaOutfit); dressFollower(p,slotGear(gear,i),cur.c); p.object.visible = false; scene.add(p.object);
    const c = { shoreSlot:i, lookSeed:seed, shoreDead:!!shoreRoster&&!shoreRoster.health(i), p, body: newBody(), x: 0, z: 0, y: 0, yaw: 0, speed: 0, jt: 0, idleT: 0, look: 0, stuck: 0 };
    crew.push(c); if (i<n) base.push(c);
  }
  // The dock already has an equipped captain and a complete ship crew. Do
  // not clone their on-foot companions while the first mooring is blocked.
  // Remote peers and non-harbor callers keep their normal immediate seats.
  let staging = stageLocal && !gearOf;
  if (!staging) for (let i=0;i<n;i++) addCrew(i);
  // [v112] BANKSY "why are my crew members shirtless": a dress that failed once (gear library / item load error, or a dress started
  // before the pirate GLB arrived and lost) was never retried, because the wanted gear key hadn't changed. Now every check also looks
  // at what each follower ACTUALLY wears and re-dresses the ones that are off (failed = gearKey null, or holding other gear).
  const gk = (g) => JSON.stringify(g && [g.hat, g.outfit, g.hatColor | 0, g.outfitColor | 0, g.carrySword || 'none', g.carryMusket || 'none', g.carryHand || '',g.skinColor|0,g.hairColor|0,g.eyeColor|0,g.body|0]);   // [crew-weapons]
  function redress(force = false) { if(holdArt?.())return;const w = want(), changed = w.k !== cur.k; cur = w; gear = w.g;
    for (const c of crew) { const r = c.p.object, fig = c.p.viewLook.v4,g=slotGear(w.g,c.shoreSlot),seed=identity(c.shoreSlot);
      const expected=gk(normalizeGear(g)),off = gk(r.userData?.gear) !== expected || (fig && !fig.gearKey && w.g !== NAKED);
      if (changed || force || off || c.lookSeed!==seed) { c.warmed=false;c.warmKey={}; c.lookSeed=seed;if (fig && off) fig.gearKey = null; dressFollower(c.p,g,w.c); } } }
  if (!gearOf) { addEventListener('pfp-gear-local', () => setTimeout(redress, 0)); /* [crew-weapons] a weapon swap */ addEventListener('pfp-gear', () => setTimeout(redress, 0)); addEventListener('pfp-crew', () => setTimeout(redress, 0)); addEventListener('pfp-wardrobe-livery',()=>redress()); } // [Timothy] a Crew Shop equip // after pirateGear has merged it (its own 'pfp-gear' listener)
  let active = false, inCanoe = false, lastJumps = 0, shorePaintTick = null;
  let deckPatrolling=false,departure=null,recovery=null,recoveryDry=null;
  function clearRecoveryPose(c){
    const u=c.p.object.userData;delete u.ladderStep;delete u.ladderSpacing;delete u.ladderOver;delete u.swimK;
  }
  function clearRecovery(){
    if(recovery?.rider)clearRecoveryPose(recovery.rider);
    recovery=null;recoveryDry=null;
  }
  function queueRecoveryLadder(L,pose){
    if(!shoreRoster||gearOf||!active||inCanoe||seats||!harborRecoveryLadder(L))return false;
    // A second ladder while another actor is on the first must not snap that
    // actor. Let the current authored climb finish before taking a new route.
    if(recovery?.rider)return true;
    clearRecovery();
    recovery={L,pose,path:recoveryTrail(world,L,trail),landed:false,rider:null,waitingActor:null,searching:false,actors:new Map(base.filter(c=>!c.shoreDead).map(c=>[c,{cursor:-1,ride:null,retry:0,search:{next:0},lipSearch:{next:0}}]))};
    return true;
  }
  function cancelRecoveryLadder(L){if(recovery?.L===L&&!recovery.landed)clearRecovery();}
  function finishRecoveryLadder(L){
    if(recovery?.L!==L)return;
    recovery.landed=true;recoveryDry=L;
    // The old wet tail led newly landed crew straight back into the sea.
    // Queued swimmers retain their own captured wet route; ordinary slots
    // now follow only captain footsteps actually made on the dry deck.
    const W=walker.w;TR.clear();TR.push(W.x,W.z);
  }
  function endPatrol(){
    if(!deckPatrolling)return;
    deckPatrolling=false;
    for(const c of base){c.p.object.visible=false;c.p.object.scale.setScalar(1);}
  }
  // Sample a dressed rig before its first visible frame, even if the
  // distance-based mixer skips that frame. Reuse the rig's actual arm axes
  // (the male and female shoulders have different rest angles).
  function boardPose(c){
    const o=c.p.object,u=o.userData,r=c.p.readyRig;
    mirror?.(o,0,true);
    if(c.shoreBladePose){
      c.shoreBladePose.anger=0;
      if(c.shoreBladePose.blade)c.shoreBladePose.blade.visible=false;
    }
    u.air=false;u.airVy=u.airTime=u.landImpact=0;
    delete u.canoeSeat;clearRecoveryPose(c);
    if(r._sw)r._sw.w=0;
    if(r._zip)r._zip.w=0;
    r._em=null;u.emote=null;
    if(c.patrolRig!==r){
      const {B,R,dir}=rig(r);
      const q={};
      for(const side of ['L','R']){
        q['upperarm.'+side]=new THREE.Quaternion();
        q['forearm.'+side]=new THREE.Quaternion();
      }
      // Use the opposite leg's stride, not a second animation clock. Keep
      // elbows soft and hands clear of the coat and stowed cutlass.
      c.patrolArms=()=>{
        if(!deckPatrolling||u.emote)return;
        const stride=THREE.MathUtils.clamp((B['thigh.L'].quaternion.x-B['thigh.R'].quaternion.x)*2,-1,1);
        const swing=.34*stride;
        arm(q,R,dir,'L',.32,-1,-.11+swing,.34+.15*swing);
        arm(q,R,dir,'R',.32,-1,-.11-swing,.34-.15*swing);
        for(const key in q)B[key].quaternion.copy(q[key]);
      };
      r.addPost('deckhandArms',c.patrolArms,3);
      c.patrolRig=r;
    }
  }
  // Only the local owner's fully assembled, GPU-warmed actors replace the
  // batched deck presentation. They retain their clothes and identity
  // through the transfer in either direction.
  function patrol(poses,dt){
    if(active||!poses||poses.length!==n||base.length!==n||
       base.some((c,i)=>!readyWarm(c)||!c.p.readyRig.gearKey||!rig(c.p.readyRig)||
         c.lookSeed!==poses[i].seed||c.shoreDead)){
      endPatrol();return false;
    }
    const boarding=!deckPatrolling;
    deckPatrolling=true;
    for(let i=0;i<n;i++){
      const c=base[i],p=poses[i],o=c.p.object,r=c.p.readyRig;
      const entering=boarding||c.patrolRig!==r,walking=r.clip==='walk';
      if(entering)boardPose(c);
      o.position.copy(p.position);o.rotation.set(0,p.yaw,0);
      o.scale.setScalar(p.size);
      c.p.update(dt,p.speed,p.speed?'walk':'idle');
      // Match each native seat's stride when the near rig takes over.
      if((entering||!walking)&&r.clip==='walk'&&Number.isFinite(p.motion?.at)){
        r.action.time=THREE.MathUtils.euclideanModulo(p.motion.at,r.action.getClip().duration);
      }
      if(entering){r.mixer.update(0);c.patrolArms();}
      o.visible=true;
    }
    return true;
  }
  const hops=createCrewHops();
  function enterCanoe(){
    if(!shoreAllowed())return false;
    orders.clear();orderTrail.clear();
    // The boat owns every seat transform. No shore formation search or ground probes.
    endPatrol();departure=null;clearRecovery();
    inCanoe=active=true;shorePaintTick=null;seats=null;hops.clear();TR.clear();
    for(const c of base){
      c.p.object.visible=false;c.deckTransfer=null;c.warmTransfer=false;
      if(shoreRoster)c.shoreDead=!shoreRoster.health(c.shoreSlot);
      if(c.healthHud)c.healthHud.bar.visible=false;
    }
    onActive?.(true);
  }
  function enter(paceFirstPaint = false, fromDeck=null) {
    if(!shoreAllowed())return false;
    orders.clear();orderTrail.clear();
    const fromPatrol=deckPatrolling;endPatrol();departure=fromDeck;clearRecovery();
    inCanoe=false;
    // The captain and the new on-foot view get a frame before the first crew GPU upload.
    // Use update ticks, not delayed callbacks that might run after reboarding.
    shorePaintTick = !fromPatrol && (paceFirstPaint === true||!!fromDeck) && !gearOf ? 0 : null;
    if(!fromPatrol&&!fromDeck)redress(); // Keep unchanged gear: forced re-equips cloned GPU meshes on every shore visit. Failed / changed gear still retries.
    if (staging) chkT = .5; // Already checked this tick. Gear events still apply immediately.
    const W = walker.w; TR.clear(); hops.clear(); lastJumps = W.jumps;
    base.forEach((c,i)=>startFollower(c,i));
    active = true;onActive?.(true);
  }
  function startFollower(c, i) {
    const W = walker.w, distance = 1.2 + i * 0.9;
    if(shoreRoster){c.shoreDead=!shoreRoster.health(i);c.shoreFall=0;syncCrewHp(c,shoreRoster.health(i),100);if(c.shoreDead){c.p.object.visible=false;return;}}
    c.deckTransfer=departure;c.warmTransfer=!!departure&&staging&&!readyWarm(c);
    if(departure){
      const a=departure.sample(i);
      Object.assign(c,{x:a.x,z:a.z,y:a.y,yaw:a.yaw,speed:a.speed,jt:0,idleT:0,stuck:0,holdStart:null});
      Object.assign(c.body,newBody(),{y:a.y,last:a.y});
      c.p.object.scale.setScalar(a.size??1);
      c.p.object.visible=shorePaintTick===null&&canPaint(c);place(c);return;
    }
    let x = W.x - Math.sin(W.yaw) * distance, z = W.z - Math.cos(W.yaw) * distance;
    const dockDry=!gearOf&&dryDockContext(world,W);
    // Only local shore followers receive local formation spacing; preserve
    // remote budgets and the existing wet/air transfer positioning.
    const canForm=shoreRoster&&!W.swim&&!W.air&&!W.ride&&!W.body?.swim&&!W.body?.air;
    let slot=null;
    if(canForm){
      world.layer?.(W.y);
      try { slot=crewStartSpot(W,i,base.slice(0,i).filter(q=>!q.shoreDead),(nx,nz,px,pz)=>{
        if(world.blocked(nx,nz,px,pz))return false;
        if(dockDry)return dryDockSupport(world,nx,nz,W.y);
        const g=world.ground(nx,nz),s=world.water?.(nx,nz);
        return Number.isFinite(g)&&Math.abs(g-W.y)<.7&&(!Number.isFinite(s)||s-g<.13);
      }); } finally { world.layer?.(null); }
    }
    if(slot)[x,z]=slot;
    else if(dockDry)[x,z]=dryDockFollowerStart(world,W,distance,i);
    else if (world.blocked(x, z, W.x, W.z)) { x = W.x; z = W.z; }
    c.holdStart=slot;
    Object.assign(c, { x, z, yaw: W.yaw, speed: 0, jt: 0, idleT: 0, stuck: 0 });
    placeBody(c.body, world, x, z, W.y); // use the captain's current bridge/deck layer
    c.y = c.body.y;
    c.p.object.visible = shorePaintTick === null;
    place(c);
  }
  // Called by an active harbor tick, never a persistent RAF or timer.
  // An immediate landing must still add the remaining crew at the latest pose.
  let restFrame = false;
  const readyWarm=c=>!!c.warmed&&!!c.p.readyRig&&c.warmedRig===c.p.readyRig&&c.warmedTicket===c.p.readyRig.gearTicket;
  // A cold departure may move a lightweight slot immediately, but never
  // force several just-arrived native rigs onto the first visible shore
  // frame. Keep the placeholder eligible while its real rig loads.
  function canPaint(c){
    if(!c.warmTransfer)return true;
    if(readyWarm(c)){c.warmTransfer=false;return true;}
    return !c.p.viewLook.v4&&!!c.fallbackWarm;
  }
  function prepareNext(allowArt) {
    if (!staging) return;
    // Warm all three persistent local rigs. Try their actual
    // loaded materials one batch at a time while they are still off screen.
    // A fast landing never waits for this hint or for a missing asset.
    if (allowArt && (!active || shorePaintTick !== null||base.some(c=>c.warmTransfer))) {
      for (let i=0; i<base.length; i++) {
        const c=base[i], fig=c.p.figure;
        const rig=c.p.readyRig;
        if(c.warmedRig!==rig||c.warmedTicket!==rig?.gearTicket){c.warmed=false;c.warmedRig=rig;c.warmedTicket=rig?.gearTicket;c.warmKey={};}
        if (!c.warmed && !c.p.object.visible && rig?.gearKey) {
          c.warmed=allowArt(fig,c.warmKey);
          break;
        }
        if(c.warmTransfer&&!c.p.viewLook.v4&&!c.fallbackWarm&&!c.p.object.visible){
          c.fallbackWarm=allowArt(c.p.object,c.fallbackWarmKey??={});
          break;
        }
      }
    }
    if (base.length >= n) return;
    if (restFrame) { restFrame = false; return; }
    const i = base.length;
    addCrew(i);
    if (active&&!inCanoe) startFollower(base[i], i);
    restFrame = true;
  }
  function setScubaOutfit(on){on=!!on;if(scubaOutfit===on)return;scubaOutfit=on;for(const c of crew)c.p.setScubaOutfit(on);}
  function exit() { orders.clear();orderTrail.clear();endPatrol();departure=null;clearRecovery();hops.clear(); setScubaOutfit(false); if(treadCrew)for(const c of crew)c.p.groundFrame?.(null,null,true); active = inCanoe = false; shorePaintTick = null; seats=null; for (const c of crew) { c.spectating=false;c.deckTransfer=null;c.warmTransfer=false; c.p.object.visible=false; } onActive?.(false); }
  // Server recall is distinct from an ordinary boarding exit: detach any
  // in-flight cosmetic transfer handles and hide the independent health HUD.
  // The actual shore roster and its injury/death records remain untouched.
  function recall() {
    for(const c of crew){
      c.zip?.handle?.removeFromParent();c.zip=c.zipVx=c.zipVz=null;
      clearRecoveryPose(c);delete c.p.object.userData.canoeSeat;
      c.p.object.rotation.set(0,0,0);c.p.object.scale.setScalar(1);
      const zp=c.p.readyRig?._zip;if(zp){zp.w=0;zp.free=null;}
      if(c.healthHud)c.healthHud.bar.visible=false;
    }
    exit();
  }
  function setSeats(next) {
    if (!active || seats===next) return;
    const was=seats; seats=next;orders.clear();clearRecovery();hops.clear();
    if(treadCrew)for(const c of crew)c.p.groundFrame?.(null,null,true);
    if (next) { for (let i=crew.length;i<CREW_PER_BENCH;i++) addCrew(i); return; }
    if (was) {
      for (const c of crew) {
        c.spectating=false; c.fight=null; c.pose='idle';
        c.zip=c.zipVx=c.zipVz=null;
        c.p.object.rotation.set(0,0,0);
        delete c.p.object.userData.canoeSeat;
        c.p.object.visible=false;
      }
      enter(); // Clear the old arena breadcrumb path and regroup behind the current exit.
    }
  }
  function place(c) { c.pose = poseBody(c.p.object, c.body, c.x, c.z, c.yaw, c.speed, performance.now() / 1000 + c.yaw); }
  const trailAt = (d) => TR.at(d, walker.w.x, walker.w.z);
  const ko = (x, z, i) => { try { return keepOut ? keepOut(x, z, i) : null; } catch { return null; } };
  let dryDock=false,keepDryMove=false,wharfSweep=null;
  const wetAt=(x,z)=>{const s=world.water?.(x,z);return Number.isFinite(s)&&s-world.ground(x,z)>=.13;};
  const blocked = (x, z, fx, fz) => (wharfSweep?.(x,z,fx,fz)) || (keepDryMove&&wetAt(x,z))||world.blocked(x, z, fx, fz) || (!!keepOut && !ko(fx, fz, 0) && !!ko(x, z, 0)); // [Emerly] never step into an arena
  const mv0 = makeMover(blocked, DEFLECT), move = (c, dx, dz) => { world.layer?.(c.y); keepDryMove=dryDock&&!c.body.swim&&!c.body.air;try{return mv0(c,dx,dz);}finally{keepDryMove=false;world.layer?.(null);} }; // [path-fix2] high bridges: this follower's height; slide along walls like the walker, ≤0.3 m sub-steps; [Timothy collisions] walk round a post / barrel / lamp
  const followMove=(c,dx,dz)=>{
    c.wharfContactBlocked=false;
    let guard=null;
    if(dryDock&&env.stableSide&&!recovery?.actors.size&&!recoveryDry){
      world.layer?.(c.y);
      try{guard=wharfCrewMotionGuard(world,c,walker.w,base);}finally{world.layer?.(null);}
    }
    if(guard)wharfSweep=(x,z,px,pz)=>{const hit=guard(x,z,px,pz);if(hit)c.wharfContactBlocked=true;return hit;};
    try{return move(c,dx,dz);}finally{wharfSweep=null;}
  };
  const free = (x, z, fx, fz) => !world.blocked(x, z, fx, fz)&&(!dryDock||dryDockSupport(world,x,z,walker.w.y));
  const snap = (c) => { const W=walker.w;if(dryDock&&!dryDockSupport(world,c.x,c.z,W.y)){[c.x,c.z]=dryDockFollowerStart(world,W,1.2,Math.max(0,base.indexOf(c)));} placeBody(c.body, world, c.x, c.z, W.y); c.y = c.body.y; }; // [path-fix2] regroup onto a high bridge when you're on it
  const cap = (c, want) => {
    const b=c.body,W=walker.w;
    if(b.swim) return Math.min(want,(want>4.2?PHYS.swim[1]*1.1:PHYS.swim[0])*Math.max(1,SWIM_SURGE.live));
    if(climbing(b))return Math.min(want*wadeFactor(b),PHYS.climbV);
    // Keep dry followers from gradually falling out of the breadcrumb trail
    // at the new normal sprint. The leader's admin/carry state never grants a
    // follower more than the normal ceiling. Wet and ordinary gait stay old.
    if(!b.wade&&!b.hop&&want===CREW_SPEED.run&&W.running&&W.speed>CREW_SPEED.run)
      return Math.min(WALK.run,W.speed);
    return want*wadeFactor(b);
  };
  const env = { trail: TR, move:followMove, ko, free, cap, place: snap, deflect: !!DEFLECT, back: 0, side: 0, i: 0, yieldGoal:(c,o,x,z,dt)=>!recovery?.actors.size&&!recoveryDry?dryCrewYield(world,c,o,base,x,z,dt,dryDock):null };
  let lastOrderNotice=-Infinity;
  const orders=createShoreOrders({world,actors:()=>base,leader:()=>walker.w,crumbs:()=>orderTrail.trail,behind:()=>orderTrail.at(3,walker.w.x,walker.w.z),
    allowed:(x,z,px,pz)=>!(keepOut&&!ko(px,pz,0)&&ko(x,z,0)),
    onBlocked:reason=>{const n=performance.now();if(n-lastOrderNotice>1800){lastOrderNotice=n;onMovementNotice?.(reason);}}});
  function movementOrder(mode,target){return !!(shoreRoster&&active&&!inCanoe&&!seats&&!recovery?.actors.size&&orders.issue(mode,target));}
  const fx = waterFX(scene, low);
  function tickRecovery(c,dt,camera,paint){
    const R=recovery,st=R?.actors.get(c);if(!st)return false;
    const L=R.L,W=walker.w,o=c.p.object;
    if(c.shoreDead||c.zip||c.fight||c.spectating){if(R.rider===c){R.rider=null;clearRecoveryPose(c);}if(R.waitingActor===c)R.waitingActor=null;R.actors.delete(c);return false;}
    if(st.ride){
      const others=[W,...base.filter(q=>q!==c&&!q.deckTransfer&&!q.shoreDead)];
      const oldT=st.ride.t,lip=st.ride.upT;
      // Recheck the supported side landing immediately before crossing the
      // lip. A player who moved into the original slot never gets crossed.
      if(!st.lipReady&&oldT+Math.min(.1,dt)>=lip){
        st.retry=Math.max(0,st.retry-dt);
        if(st.retry<=0){
          st.retry=.25;
          const spot=recoveryLanding(world,L,W,others.slice(1),st.lipSearch,st.ride.spot);
          if(spot){setRecoveryRideLanding(st.ride,spot);st.lipReady=true;}
        }
      }
      const limit=!st.lipReady?Math.max(0,lip-oldT-.00001):dt;
      let p=stepRecoveryRide(st.ride,Math.min(dt,limit));
      if(!recoveryProgressClear(c,p,L,others)){st.ride.t=oldT;p=stepRecoveryRide(st.ride,0);}
      c.x=p.x;c.y=p.y;c.z=p.z;c.yaw=L.climbYaw;c.speed=0;
      Object.assign(c.body,{y:p.y,last:p.y,air:false,airT:0,vy:0,swim:false,wade:0,hop:false,climb:0,off:0,ev:null});
      if(p.k>=1){
        // Same authored top support, verified at contact. No new rig/warp.
        placeBody(c.body,world,c.x,c.z,L.yTop);c.y=c.body.y;c.stuck=0;c.holdStart=[c.x,c.z];
        clearRecoveryPose(c);R.rider=null;R.actors.delete(c);place(c);
      }else{
        const u=o.userData;u.swimK=p.k;u.ladderSpacing=R.pose.spacing;u.ladderStep=(Math.min(p.y,L.yTop)-R.pose.datum)/R.pose.spacing;u.ladderOver=Math.max(0,(p.k-.72)/.28);
        place(c);c.pose='ladder';
      }
    }else if(!c.body.air&&!c.body.swim&&c.y>=L.yTop-.5&&dryDockSupport(world,c.x,c.z,L.yTop)){
      c.holdStart=[c.x,c.z];if(R.waitingActor===c)R.waitingActor=null;R.actors.delete(c);return false;
    }else{
      let target=recoveryTarget(R.path,st,c,L);
      const contact=recoveryContact(world,L,c);
      // If the captain blocks the dry top, only the first swimmer waits on
      // the actual grab; the others use separated offshore waiting slots.
      if(contact&&R.landed&&!R.rider&&!R.waitingActor)R.waitingActor=c;
      st.retry=Math.max(0,st.retry-dt);
      if(contact&&R.landed&&!R.rider&&R.waitingActor===c&&!W.ride&&!W.body?.air&&!W.body?.swim&&st.retry<=0&&!R.searching){
        st.retry=.25;R.searching=true;
        const spot=recoveryLanding(world,L,W,base.filter(q=>q!==c&&!q.deckTransfer&&!q.shoreDead),st.search);
        if(spot){R.rider=c;R.waitingActor=null;st.ride=recoveryRide(L,c,spot);st.retry=0;c.speed=0;}
      }
      // Only one body enters the rungs at a time. Other swimmers wait outside
      // the contact, separated to either side, without blocking the captain.
      const waiting=!R.landed||!!R.rider&&R.rider!==c||!!R.waitingActor&&R.waitingActor!==c;
      if(!st.ride&&st.cursor>=R.path.length&&waiting){
        const side=(base.indexOf(c)-1)*.85;
        target=[L.grabX+L.outX*1.1+L.outZ*side,L.grabZ+L.outZ*1.1-L.outX*side];
      }
      const dx=target[0]-c.x,dz=target[1]-c.z,d=Math.hypot(dx,dz);
      const remaining=Math.hypot(c.x-L.grabX,c.z-L.grabZ);
      const want=st.ride||contact&&!waiting||c.body.air?0:d>.45?cap(c,remaining>4?CREW_SPEED.run:Math.min(CREW_SPEED.walk,1.2+d*1.6)):0;
      c.speed+=(want-c.speed)*Math.min(1,dt*6);
      if(want>0&&d>.05){const step=Math.min(d,c.speed*dt);move(c,dx/d*step,dz/d*step);const a=Math.atan2(dx,dz)-c.yaw;c.yaw+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*10);}
      if(!st.ride){stepBody(c.body,world,c.x,c.z,dt,c.speed);c.y=c.body.y;bodyFX(fx,c.body,c.x,c.z,c.speed,dt,world.water);}
      place(c);
    }
    if(treadCrew)c.p.groundFrame?.(null,null,true);
    o.visible=paint&&canPaint(c)&&(!camera||camera.position.distanceToSquared(o.position)<=4900);
    if(o.visible){mirror?.(o,dt,true);c.p.update(dt,c.speed,c.pose);}
    return true;
  }
  function update(dt, camera) {
    if (!active||inCanoe) return;
    if ((chkT -= dt) <= 0) { chkT = 0.5; redress(); } // ship skin / colour changes (cheap string compare, re-dress only on a change)
    if (seats) { shorePaintTick = null; for (let i=0;i<crew.length;i++) if (seats[i] && !crew[i].shoreDead) {mirror?.(crew[i].p.object,dt,true);seatCrew(crew[i],seats[i],camera,dt);} return; }
    const W = walker.w, now = performance.now(); dryDock=!gearOf&&dryDockContext(world,W);
    if(recoveryDry){
      if(W.body?.swim||Math.hypot(W.x-recoveryDry.landX,W.z-recoveryDry.landZ)>15)recoveryDry=null;
      else if(!W.body?.air)dryDock||=dryDockSupport(world,W.x,W.z,W.y);
    }
    const escort=!!(shoreRoster&&flagEscort?.()&&!W.swim&&!W.ride&&!W.air&&!W.body?.swim&&!W.body?.air);
    // breadcrumbs
    TR.push(W.x, W.z);if(shoreRoster)orderTrail.push(W.x,W.z);
    if (W.jumps !== lastJumps) { lastJumps = W.jumps; hops.schedule(base); }
    hops.update(dt,c=>!orders.has(c)&&!c.deckTransfer&&!recovery?.actors.has(c)&&!c.shoreDead&&!c.fight&&!c.zip&&!c.spectating&&!c.p.object.userData.canoeSeat,c=>jumpBody(c.body,FOLLOWER_HOP));
    // Keep positions, body physics and combat current. Only pace the
    // expensive first visible pose, every other tick on Low, every tick on High.
    const shown = shorePaintTick === null ? n : Math.floor(++shorePaintTick / (low ? 2 : 1));
    if (shown >= n) shorePaintTick = null;
    if(recovery)recovery.searching=false;
    base.forEach((c, i) => {
      if(c.shoreDead){
        if(recovery?.rider===c){clearRecoveryPose(c);recovery.rider=null;}if(recovery?.waitingActor===c)recovery.waitingActor=null;recovery?.actors.delete(c);
        c.shoreFall=Math.max(0,(c.shoreFall||0)-dt);c.p.object.visible=c.shoreFall>0&&i<shown;
        if(c.shoreFall>0)c.p.object.rotation.x=-1.45*Math.min(1,(1.15-c.shoreFall)*5);
        return;
      }
      if(c.deckTransfer){
        const a=c.deckTransfer.step(i,dt);
        if(a){
          Object.assign(c,{x:a.x,y:a.y,z:a.z,yaw:a.yaw,speed:a.speed});
          Object.assign(c.body,{y:a.y,last:a.y,air:!!a.air,airT:a.airT||0,vy:a.vy||0,swim:false,wade:0});
          if(a.done){c.deckTransfer=null;placeBody(c.body,world,c.x,c.z,c.y);c.y=c.body.y;}
        }else c.deckTransfer=null;
        if(treadCrew)c.p.groundFrame?.(null,null,true);
        const far=camera?camera.position.distanceToSquared(c.p.object.position)>4900:false;
        c.p.object.visible=!far&&i<shown&&canPaint(c);
        place(c);if(c.p.object.visible)c.p.update(dt,c.speed,c.pose);return;
      }
      if(tickRecovery(c,dt,camera,i<shown))return;
      env.back = escort?FLAG_ESCORT_BACK[i]:BACK[i]; env.side = escort?FLAG_ESCORT_SIDE[i]:SIDE[i]; env.i = i;
      // Own dry shore followers only. Pets, remote crews, swimming and
      // climbing retain their existing path and animation semantics.
      env.stableSide=!!shoreRoster&&!c.body.swim&&!c.body.air&&!c.body.climb&&!c.body.hop&&!(c.body.wade>.15)&&!W.swim&&!W.air&&!W.ride&&!W.body?.swim&&!W.body?.air&&!W.body?.climb&&!W.body?.hop&&!(W.body?.wade>.15);
      if(trail.length>1||c.fight||c.zip||c.body.swim||c.body.air)c.holdStart=null;
      env.fixedStart=c.holdStart;
      let armed=false;
      if(i<shown&&canPaint(c)||c.fight||c.zip||c.shoreFight){
        const suppress=c.zip||c.body.swim||c.p.object.userData.canoeSeat||crewSafe?.(c.x,c.z);
        armed=mirror?.(c.p.object,dt,!!suppress,c.fight==='sword'?1:c.fight==='gun'?2:0,c.shoreFight?c:c.skirmishPose||null);
      }else c.p.object.visible=false;
      if(c.shoreBladePose&&(!c.shoreFight||armed||c.fight==='gun')){c.shoreBladePose.anger=0;if(c.shoreBladePose.blade)c.shoreBladePose.blade.visible=false;}
      if (c.zip) { if(treadCrew)c.p.groundFrame?.(null,null,true); // [Emerly zipline-v2] riding the cable: zipline.js owns x/y/z + grip; no trail / no 40 m teleport
        const far = camera ? camera.position.distanceToSquared(c.p.object.position) > 4900 : false; c.p.object.visible = !far;
        place(c); if (!far) c.p.update(dt, 0, c.pose); return;
      }
      if (c.zipVx != null) { // mid-ride drop: glide with leftover zipline velocity while airborne
        c.x += c.zipVx * dt; c.z += c.zipVz * dt; c.zipVx *= Math.exp(-dt * 0.55); c.zipVz *= Math.exp(-dt * 0.55);
        if (!c.body.air || Math.hypot(c.zipVx, c.zipVz) < 0.4) { c.zipVx = c.zipVz = null; }
      }
      if (c.fight) {
        if(c.shoreFight&&!armed&&c.fight==='sword'){
          const rig=c.p.viewLook.v4;
          if(rig&&c.shoreBladeRig!==rig){
            const pose=c.shoreBladePose={anger:0,wind:0,cool:0,flinch:0};
            shoreBladeMat??=new THREE.MeshLambertMaterial({vertexColors:true});
            attachBlade(pose,rig,rig.root,shoreBladeMat);c.shoreBladeRig=rig;
          }
          if(c.shoreBladePose)Object.assign(c.shoreBladePose,{anger:1,wind:c.shoreWind||0,cool:c.shoreStrike>0?.79+.31*Math.sin(Math.PI*c.shoreStrike/.31):0,flinch:c.shoreFlinch||0});
        }
        if(treadCrew)c.p.groundFrame?.(null,null,true); stepBody(c.body, world, c.x, c.z, dt, c.speed); c.y = c.body.y; const far0 = camera ? camera.position.distanceToSquared(c.p.object.position) > 4900 : false; c.p.object.visible = !far0; place(c); if (!far0) c.p.update(dt, c.speed, c.pose); return; } // [backpack-pvp] crewFight.js owns x / z / yaw while they fight
      const ordered=orders.tick(c,dt);
      if (!ordered&&followStep(c, W, dt, env) === 'tp') { if(treadCrew)c.p.groundFrame?.(null,null,true); return place(c); } // lost (> 40 m behind): regroup on your trail
      stepBody(c.body, world, c.x, c.z, dt, c.speed); c.y = c.body.y; bodyFX(fx, c.body, c.x, c.z, c.speed, dt, world.water); fx?.update();
      const far = camera ? camera.position.distanceToSquared(c.p.object.position) > 4900 : false; c.p.object.visible = !far && i<shown&&canPaint(c);
      place(c);
      if (c.p.object.visible) {
        // Followers share the one authored stair correction, not the
        // captain's general visual ground probe on every surface.
        if(treadCrew)c.p.groundFrame?.(world,c,true);
        const dryGait=env.stableSide&&!c.body.swim&&!c.body.air&&!c.body.climb&&!c.body.hop&&!(c.body.wade>.15);
        c.p.update(dt,(dryGait||ordered)?(c.followTravelSpeed??0):c.speed,c.pose);
      }
    });
    if(shoreRoster)for(const c of base)tickCrewHp(c,dt,walker.w,!!seats);
  }
  function dispose() { orders.clear();endPatrol();departure=null;clearRecovery();hops.clear(); staging = false; active = inCanoe = false; for (const c of crew) { releaseCrewHp(c); c.p.object.removeFromParent(); try { c.p.dispose?.(); } catch {} } crew.length = 0; base.length = 0; seats=null; onActive?.(false); } // [remote-crew] a remote pirate left / went aboard
  function hurtShore(c,n){if(!shoreAllowed()||!shoreRoster||!base.includes(c)||c.shoreDead)return false;const before=shoreRoster.health(c.shoreSlot);if(!shoreRoster.hurt(c.shoreSlot,n))return false;
    syncCrewHp(c,shoreRoster.health(c.shoreSlot),100,before);
    if(!shoreRoster.health(c.shoreSlot)){c.shoreDead=true;c.shoreFall=1.15;if(c.shoreBladePose){c.shoreBladePose.anger=0;if(c.shoreBladePose.blade)c.shoreBladePose.blade.visible=false;}c.shoreFight=false;c.fight=null;c.speed=0;c.zip=null;c.p.object.userData.shoreCrewStrike=0;}
    return true;
  }
  function syncShoreIdentity(){if(!shoreRoster)return;orders.clear();hops.clear();for(const c of base){const dead=!shoreRoster.health(c.shoreSlot);syncCrewHp(c,shoreRoster.health(c.shoreSlot),100);c.shoreDead=dead;c.shoreFall=0;c.shoreFight=false;c.fight=null;if(dead)c.p.object.visible=false;else c.p.object.rotation.x=0;}}
  function recoverShore(){if(!shoreRoster)return false;const recovered=shoreRoster.recover();for(const c of base){syncCrewHp(c,100,100);c.shoreDead=false;c.shoreFall=0;c.p.object.rotation.x=0;}return recovered;}
  return { enter, enterCanoe, exit, recall, patrol,endPatrol,movementOrder,queueRecoveryLadder,cancelRecoveryLadder,finishRecoveryLadder,get deckPatrolling(){return deckPatrolling;}, update, dispose, prepareNext, setSeats, setScubaOutfit, hurtShore,recoverShore,syncShoreIdentity,get list() { if(!shoreAllowed()&&!active&&!deckPatrolling)return [];return shoreRoster?(seats ? crew : base).filter(c=>!c.shoreDead):(seats ? crew : base); }, get active() { return active; } };
}
