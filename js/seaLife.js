import {marineDensityForHarbor,populationBudget} from './worldPopulation.js';
import {contactField,coastView} from './wildlifeContact.js';
// Local wildlife only. Real swimmers use the same positions for surface
// transmission, bubbles and spray. Body lengths in metres, nose faces +Z.
import * as T from 'three';
import { seaWildlifeEnvelope } from './ocean.js';
import {MARINE_SCALE,LARGE_MARINE_SCALE,marineScale,LENGTH,groupSize,ageScale,podLag,glide,strikeState,strikeMotion,baitSchool} from './marineV9.js';
import { swimMesh } from './swimRig.js';
import { waterSampler } from './breachSpray.js';
import { sharkKinds } from './marineForms.js';
import { coastalSwimmers } from './coastalSwim.js';
import {DEEP_TREASURE_SITES,chestXZ} from './dock/deepTreasure.js';

// The display eye's signed water depth, not the swimmer's body or a
// camera-height heuristic. On the sea use the actual rendered triangle
// sampler; a calm swim cove uses its own still surface. A solid dry shore
// or freshwater site is not an immersed saltwater view.
export function marineEyeDepth(cam,FM,footToHarbor,surface,t,probe={}) {
  if(!cam||!Number.isFinite(cam.x+cam.y+cam.z))return -1;
  const y=FM.waterAt(cam.x,cam.z,probe);
  if(!Number.isFinite(y)||!(probe.k==='sea'||probe.k==='cove'))return -1;
  if(probe.k==='cove')return y-cam.y;
  const [wx,wz]=footToHarbor(cam.x,cam.z);
  return y+surface(wx,wz,t)-cam.y;
}

export function freshwaterFishMesh(clock,count,eyeDepth={value:0},kind='fish',low=false) {
  const mesh=swimMesh(kind,low,count,clock,{eyeDepth,balanced:!low&&kind!=='leviathan'});
  mesh.name='foot_freshwater_'+kind;
  mesh.renderOrder=3.1; // after local water, before the waterfall
  mesh.count=0;
  return mesh;
}

// Currents/pitch change the body silhouette, not the pod's circle. Cover
// the whole circle (including the largest per-animal radius and nose/tail)
// to keep the pod over deep water, even during a breach. The extra grid cell covers the
// gap between shelf samples. No new geometry or per-animal shore queries.
export function dolphinOrbitDeep(land, x, z, radius, length) {
  const edge=radius+4+length*.64+4, step=4, n=Math.ceil(edge/step);
  for(let dz=-n;dz<=n;dz++)for(let dx=-n;dx<=n;dx++){
    if(dx*dx+dz*dz>(n+.5)**2)continue;
    if(land(x+dx*step,z+dz*step))return false;
  }
  return true;
}

// Average interval, first peak, ballistic height, tail frequency (rad/s).
// Spaced peaks plus a small deterministic variation keep the school together
// and avoid a per-frame dice roll that changes with the frame rate.
const SWIM = {
  fish:    [143, 54,     .34,  12.2],
  dolphin: [68,  27.675,1.62,   5.62],
  shark:   [227,132,    1.04,   3.28],
  hammerhead:[281,179,  .52,   3.7],
  tiger:   [303,146,     .61,   2.8],
  blacktip:[159, 46,     .88,   5.1],
  whale:   [105, 89.4,  2.15,   1.64],
  blueWhale:[257,114,    .14,   1.1],
  orca:    [173, 72,    2.02,   3.2],
};
function peakTime(kind,t) {
  const [interval,first]=SWIM[kind];
  const turn=Math.max(0,Math.round((t-first)/interval));
  return first+turn*interval+Math.sin(turn*7.37)*interval*.063;
}

// Let the larger surface events finish before another animal jumps. Test
// the scheduled peaks so the result is independent of update rate and camera.
const precedence=['dolphin','whale','blueWhale','orca',...sharkKinds,'fish'];
function separatedPeak(kind,peak) {
  for(const other of precedence){
    if(other===kind)break;
    if(Math.abs(peak-peakTime(other,peak))<(other==='blueWhale'||kind==='blueWhale'?7:4))return false;
  }
  return true;
}

// World-space schools, not camera-relative spawns. Cache a moving 7x7
// tile window; only the nearest few schools ever consume instance slots.
const FISH_TILE = 20;
const SCHOOL_REACH = 8;
const TAU = 2 * Math.PI;
const SCHOOL_DEPTH = [ .7, 3.8, 10.0 ], SCHOOL_DEPTH_SPREAD = [ 1.05, 1.9, 4.3 ];
function fishHash(x,z,salt) {
  let h=Math.imul(x,0x1f123bb5)^Math.imul(z,0x5f356495)^Math.imul(salt,0x6c50b47c);
  h=Math.imul(h^(h>>>16),0x45d9f3b);
  return ((h^(h>>>16))>>>0)/4294967296;
}
export function openOceanSchools(islands,tier) {
  const slots=tier==='low'?5:tier==='ultra'?10:8;
  const members=tier==='low'?8:tier==='ultra'?10:9;
  const maxSlots=tier==='low'?slots:tier==='ultra'?12:10;
  const cells=new Map(),near=[],chosen=[];
  let lastZone,lastX=NaN,lastZ=NaN;
  function select(x,z) {
    const zone=islands.harborZone;
    const cx=Math.floor(x/FISH_TILE),cz=Math.floor(z/FISH_TILE);
    if(zone!==lastZone){cells.clear();lastX=NaN;lastZone=zone;}
    if(cx!==lastX||cz!==lastZ) {
      lastX=cx;lastZ=cz;
      for(const [key,c] of cells)if(Math.abs(c.ix-cx)>3||Math.abs(c.iz-cz)>3)cells.delete(key);
      const shelf=zone?.wildlifeLand||zone?.land;
      for(let iz=cz-3;iz<=cz+3;iz++)for(let ix=cx-3;ix<=cx+3;ix++) {
        const key=ix+','+iz;
        if(cells.has(key))continue;
        const sx=(ix+.23+.54*fishHash(ix,iz,1))*FISH_TILE;
        const sz=(iz+.23+.54*fishHash(ix,iz,2))*FISH_TILE;
        let clear=islands.isFree(sx,sz,SCHOOL_REACH);
        if(clear&&shelf) {
          // Protect the entire swept route, not just its center.
          for(let dz=-2;clear&&dz<=2;dz++)for(let dx=-2;clear&&dx<=2;dx++)
            if(shelf(sx+dx*4,sz+dz*4))clear=false;
        }
        cells.set(key,{ix,iz,x:sx,z:sz,clear,seed:fishHash(ix,iz,3),
          yaw:fishHash(ix,iz,4)*TAU,rate:.27+fishHash(ix,iz,5)*.32,
          band:((ix+2*iz)%3+3)%3,
          depthSeed:fishHash(ix,iz,6),dist:0,bedAt:-Infinity,bedGround:null,bedFloor:NaN});
      }
    }
    near.length=0;
    for(const c of cells.values())if(c.clear) {
      c.dist=(c.x-x)**2+(c.z-z)**2;
      if(c.dist<49**2)near.push(c);
    }
    near.sort((a,b)=>a.dist-b.dist||a.iz-b.iz||a.ix-b.ix);
    // Preserve at least one school in each depth lane when the nearby
    // water has room; fill the remaining slots by distance. The positions
    // are still seeded world anchors, independent of the camera's depth.
    chosen.length=0;
    const limit=populationBudget(slots,maxSlots,marineDensityForHarbor(!!zone));
    for(let band=0;band<3&&chosen.length<limit;band++){
      const c=near.find(c=>c.band===band);
      if(c)chosen.push(c);
    }
    for(const c of near){
      if(chosen.length>=limit)break;
      if(!chosen.includes(c))chosen.push(c);
    }
    chosen.sort((a,b)=>a.dist-b.dist||a.iz-b.iz||a.ix-b.ix);
    return chosen;
  }
  return {members,capacity:slots*members,maxCapacity:maxSlots*members,select};
}

// A school is allowed to cruise deep only when the native Harbor floor
// admits its entire swept ribbon. Outside a sampled map, use open water;
// the original toy-island shelf without an actual floor stays conservative.
// An amortized 5x5 route check avoids querying the walking stack for each
// individual fish every frame. A new/changed ground provider invalidates it.
function schoolFloor(s,zone,ground,t){
  if(!zone)return -Infinity;
  if(!ground)return -5.45;
  if(s.bedGround!==ground||t<s.bedAt||t-s.bedAt>1.2){
    s.bedGround=ground;s.bedAt=t;
    let bed=-Infinity;
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
      const h=ground(s.x+i*4,s.z+j*4);
      if(!Number.isFinite(h)){bed=Infinity;break;}
      bed=Math.max(bed,h);
    }
    s.bedFloor=bed+.78*MARINE_SCALE;
  }
  return s.bedFloor;
}

// A local, bounded environmental encounter. It consumes one of the existing
// shark slots, never creates a peer, loot, or a reward, and has no authority
// over health: the caller validates its optional hit/warning callbacks.
// The caller supplies only an actually swimming, alive captain in open sea.
export const SHARK_ENCOUNTER=Object.freeze({
  length:LENGTH.shark, firstDelay:13, cooldown:28, acquire:29, warn:6.7+.49*(LENGTH.shark-6.8),
  windup:1.1, lungeTime:1.4, biteDamage:12, retreatTime:6.5, punchReach:4.0, punchHeight:2.6, recoilTime:.45
});
export function createSharkEncounter(){
  const c=SHARK_ENCOUNTER, surfaceClearance=2.3*LARGE_MARINE_SCALE/MARINE_SCALE,st={active:false,phase:'idle',x:0,y:0,z:0,yaw:0,pitch:0,phaseAt:0};
  let last=-Infinity,eligibleAt=Infinity,nextAt=-Infinity,serial=0,away=0;
  const stop=t=>{st.active=false;st.phase='idle';eligibleAt=Infinity;nextAt=t+c.cooldown;};
  const turn=(goal,dt,speed)=>st.yaw+=T.MathUtils.clamp(Math.atan2(Math.sin(goal-st.yaw),Math.cos(goal-st.yaw)),-dt*speed,dt*speed);
  function retreat(t){if(st.phase==='retreat')return;away=st.yaw+Math.PI;st.phase='retreat';st.phaseAt=t;}
  function spawn(t,target,clear,safe,surface){
    const seed=fishHash(Math.floor(target.x/23),Math.floor(target.z/23),++serial+9)*TAU;
    for(let k=0;k<8;k++){
      const a=seed+k*TAU/8,d=c.acquire+(k%2)*3;
      const x=target.x+Math.sin(a)*d,z=target.z+Math.cos(a)*d;
      const yaw=a+Math.PI, y=Math.min(target.y-1.1,surface(x,z,t)-surfaceClearance);
      if(safe(x,z)||!clear(x,y,z,yaw))continue;
      let route=true;
      for(let j=1;j<=3;j++){
        const f=j/4,tx=T.MathUtils.lerp(x,target.x,f),tz=T.MathUtils.lerp(z,target.z,f);
        if(safe(tx,tz)||!clear(tx,Math.min(target.y-1.1,surface(tx,tz,t)-surfaceClearance),tz,yaw)){route=false;break;}
      }
      if(!route)continue;
      Object.assign(st,{active:true,phase:'approach',phaseAt:t,x,y,z,yaw,pitch:0,punchedAt:-Infinity});
      return true;
    }
    return false;
  }
  function punchInfo(t,target,safe){
    if(!st.active||!['approach','windup','lunge'].includes(st.phase)||!Number.isFinite(t)||!Number.isFinite(last)||t-last>.4||t<last-.1||
       !target||![target.x,target.y,target.z].every(Number.isFinite)||typeof safe!=='function'||safe(target.x,target.z)||safe(st.x,st.z))return null;
    const reach=c.length*.49,planar=reach*Math.cos(st.pitch);
    const nx=st.x+Math.sin(st.yaw)*planar,nz=st.z+Math.cos(st.yaw)*planar,ny=st.y-Math.sin(st.pitch)*reach;
    if(Math.hypot(nx-target.x,nz-target.z)>c.punchReach||Math.abs(ny-target.y)>c.punchHeight)return null;
    return {yaw:Math.atan2(nx-target.x,nz-target.z)};
  }
  function step(t,{target=null,safe,clear,surface,hit,warn}={}){
    if(!Number.isFinite(t))return st;
    if(t<last){st.active=false;st.phase='idle';eligibleAt=Infinity;nextAt=-Infinity;}
    const dt=Number.isFinite(last)?T.MathUtils.clamp(t-last,0,.085):0;
    last=t;
    const enabled=typeof safe==='function'&&typeof clear==='function'&&typeof surface==='function'&&typeof hit==='function';
    const good=enabled&&target&&Number.isFinite(target.x)&&Number.isFinite(target.y)&&Number.isFinite(target.z)&&!safe(target.x,target.z);
    if(!st.active){
      if(!good){eligibleAt=Infinity;return st;}
      if(!Number.isFinite(eligibleAt))eligibleAt=t;
      if(t<nextAt||t-eligibleAt<c.firstDelay)return st;
      if(spawn(t,target,clear,safe,surface)){
        warn?.('⚠ SHARK APPROACHING');return st;
      }
      // No legal route here. Don't resample every frame around a reef/shore.
      nextAt=t+6;return st;
    }
    if(!enabled){stop(t);return st;}
    if(!good)retreat(t);
    const elapsed=t-st.phaseAt;
    if(st.phase==='retreat'){
      const recoiling=t-st.punchedAt<c.recoilTime;
      turn(away,dt,recoiling?3.2:1.1);
      const travel=recoiling?away:st.yaw, speed=recoiling?7.4:5.6;
      const x=st.x+Math.sin(travel)*dt*speed,z=st.z+Math.cos(travel)*dt*speed;
      const y=Math.min(st.y-dt*.45,surface(x,z,t)-surfaceClearance);
      if(clear(x,y,z,st.yaw)&&!safe(x,z)){st.x=x;st.z=z;st.y=y;}
      else away+=dt*1.7;
      st.pitch=.06;
      if(elapsed>c.retreatTime)stop(t);
      return st;
    }
    if(!good)return st;
    const dx=target.x-st.x,dz=target.z-st.z,d=Math.hypot(dx,dz),goal=Math.atan2(dx,dz);
    if(d>45||elapsed>18){retreat(t);return st;}
    const approach=st.phase==='approach';
    if(approach&&d<=c.warn){
      st.phase='windup';st.phaseAt=t;warn?.('⚠ SHARK ATTACK · SWIM AWAY');
      return st;
    }
    if(st.phase==='windup'&&elapsed>=c.windup){
      st.phase='lunge';st.phaseAt=t;return st;
    }
    const lunging=st.phase==='lunge';
    turn(goal,dt,lunging?1.7:approach?2.2:1.1);
    const speed=lunging?9.8:approach?5.4:.35;
    const x=st.x+Math.sin(st.yaw)*dt*speed,z=st.z+Math.cos(st.yaw)*dt*speed;
    const desiredY=target.y-(lunging?.48:1.1), top=surface(x,z,t)-surfaceClearance;
    const endY=Math.min(desiredY,top);
    const stepY=T.MathUtils.clamp(endY-st.y,-dt*2,dt*2);
    const y=st.y+stepY;
    if(safe(x,z)||!clear(x,y,z,st.yaw)){retreat(t);return st;}
    st.x=x;st.y=y;st.z=z;
    const cruisePitch=T.MathUtils.clamp(-Math.atan2(stepY,Math.max(.15,speed*dt)),-.33,.33);
    // When the enlarged body is held beneath the surface, the head still
    // aims up toward the swimmer. Pitch the actual mesh rather than moving
    // its centre up or extending either contact window. At .20 radians the
    // rostrum rises, but the broad shoulders stay beneath the depth limit.
    const aimPitch=desiredY>top&&target.y>y
      ? -Math.min(.20,Math.atan2(target.y-y,Math.max(c.length*.49,d))) : cruisePitch;
    st.pitch=Math.min(cruisePitch,aimPitch);
    if(lunging){
      // Test the mouth, not a large spherical hitbox or a camera coordinate.
      const reach=c.length*.49,planar=reach*Math.cos(st.pitch);
      const nx=x+Math.sin(st.yaw)*planar,nz=z+Math.cos(st.yaw)*planar,ny=y-Math.sin(st.pitch)*reach;
      if(!safe(target.x,target.z)&&Math.hypot(nx-target.x,nz-target.z)<=1.55&&Math.abs(ny-target.y)<=2.3){
        hit(c.biteDamage);retreat(t);
      }else if(elapsed>=c.lungeTime)retreat(t);
    }
    return st;
  }
  step.canPunch=(t,target,safe)=>!!punchInfo(t,target,safe);
  step.punch=(t,target,safe)=>{
    const result=punchInfo(t,target,safe);if(!result)return null;
    retreat(t);away=Math.atan2(st.x-target.x,st.z-target.z);st.punchedAt=t;
    return result; // no damage, rewards, or changes to player/crew authority
  };
  return step;
}

export function seaLife(scene,islands,wave,tier,splash,swimmer=null,dolphinOptics=null,spray=null,{defer=false,balanced=false}={}) {
  const low=tier==='low', ultra=tier==='ultra',clock={value:0},immersed={value:0},surfaceEye={value:-1};
  const surge={},strike=strikeState(),cloud=baitSchool(),hunter=new T.Vector3();
  let cloudMesh=null,cloudHome=null,lastYaw=0;
  const dummy=new T.Object3D(),groups=[],water={slope:0,grid:0};
  const schools=openOceanSchools(islands,tier),sharkEncounter=createSharkEncounter();
  // Reuse the encounter view and functions; don't allocate closures every
  // ordinary sailing/render tick. Only a live encounter probes these points.
  let sharkGround=null,sharkZone=null;
  const sharkView={target:null,safe:null,hit:null,warn:null,
    clear(x,y,z,yaw){
      const l=SHARK_ENCOUNTER.length*.64,hx=Math.sin(yaw)*l,hz=Math.cos(yaw)*l;
      const sx=Math.cos(yaw)*1.94*LARGE_MARINE_SCALE,sz=-Math.sin(yaw)*1.94*LARGE_MARINE_SCALE;
      if(coastView.hullCount){
        const clear=contacts.steer(x,y,z,yaw,SHARK_ENCOUNTER.length,'shark',hullOnly);
        if(clear.x!==x||clear.z!==z)return false;
      }
      if(!islands.isFree(x,z,l)||sharkZone?.land?.(x,z)||sharkZone?.wildlifeLand?.(x,z))return false;
      const ground=sharkGround,bed=Math.max(ground(x,z),ground(x+hx,z+hz),ground(x-hx,z-hz),ground(x+sx,z+sz),ground(x-sx,z-sz));
      return Number.isFinite(bed)&&y>bed+2.1*LARGE_MARINE_SCALE;
    },
    surface(x,z,t){
      const span=SHARK_ENCOUNTER.length*.64,d=span*Math.SQRT1_2;
      return Math.min(wave(x,z,t),wave(x+span,z,t),wave(x-span,z,t),wave(x,z+span,t),wave(x,z-span,t),
        wave(x+d,z+d,t),wave(x+d,z-d,t),wave(x-d,z+d,t),wave(x-d,z-d,t))-.15;
    }
  };
  let nextSound=0,previous=-Infinity;
  // Share spawning cells among related species. Splash strength stays
  // independent of the reference lengths and family sizes in marineV9.
  for(const [kind,sprayMass,radius,speed,period,phase,bodyTop] of [
    ['fish',1.04,11,4.1,4.5,0,.22],
    ['dolphin',3.3,26,8,6,1.71,.21],
    ['shark',6.1,31,4,13,3.42,.225],
    ['hammerhead',4.55,31,3.45,12,3.42,.27],
    ['tiger',5.45,31,3.05,15,3.42,.225],
    ['blacktip',2.3,31,4.6,6,3.42,.22],
    ['whale',20,52,4.5,23,5.13,.21],
    ['blueWhale',30,52,3.4,33,5.13,.20],
    ['orca',8.1,35,6.4,9,6.84,.34],
  ]){
    const sharkIndex=sharkKinds.indexOf(kind);
    const count=kind==='fish'?(low?5:ultra?22:12):groupSize(kind,tier);
    const length=kind==='fish'?1.04*MARINE_SCALE:LENGTH[kind];
    const pod={mesh:null,kind,count,length,sprayMass,radius,speed,period,phase,sharkIndex,
      bodyTop,wasUp:false,clear:false,check:-1};
    groups.push(pod);
    if(!defer) makePod(pod);
  }
  function makePod(pod) {
    const {kind,count,sharkIndex}=pod;
    const mesh=swimMesh(kind,low,count+(kind==='fish'?schools.maxCapacity:0),clock,{immersed,balanced:balanced||kind==='fish',surfaceEye:kind==='fish'?surfaceEye:null});
    mesh.name='sea_'+(sharkIndex>0?'shark_':'')+kind;
    mesh.visible=false;mesh.count=0;scene.add(mesh);
    return pod.mesh=mesh;
  }
  const contacts=contactField(),hullOnly=Object.create(coastView);hullOnly.diver=null;
  function update(t,focus,active,view=null){
    contacts.begin(active?view:null);
    Object.assign(coastView,{diver:active?view?.diver:null,hulls:view?.hulls,hullCaps:view?.hullCaps,hullCount:active?view?.hullCount:0,canoe:view?.canoe});
    seaWildlifeEnvelope(tier,water);
    const eye=active&&view?.submerged ? view.camera : null;
    const cut=t<previous||t-previous>.5,dt=cut?0:t-previous;
    if(t<previous)nextSound=0;
    previous=t;immersed.value=eye?1:0;clock.value=t;
    // The confirmed underwater view takes priority at the dive threshold;
    // otherwise use the existing triangle wave sampler at the displayed eye.
    const cam=view?.camera;
    surfaceEye.value=eye?1:active&&cam&&Number.isFinite(cam.x+cam.y+cam.z)?wave(cam.x,cam.z,t)-cam.y:-1;
    let attack=null;
    if(active&&islands.harborZone&&view?.sharkSafe&&view?.shoreGround&&typeof view.sharkHit==='function'){
      sharkGround=view.shoreGround;sharkZone=islands.harborZone;
      sharkView.target=view.sharkTarget;sharkView.safe=view.sharkSafe;
      sharkView.hit=view.sharkHit;sharkView.warn=view.sharkWarn;
      attack=sharkEncounter(t,sharkView);
    }else sharkEncounter(t);
    let built=false,shoalSite=null,shoalY=0,threat=attack?.active?attack:null;
    let nearest=Infinity;
    for(const pod of groups){
      const {kind,count,length,radius,speed,period,phase,bodyTop,sharkIndex}=pod;
      let {mesh}=pod;
      if(!active){if(mesh){mesh.visible=false;mesh.count=0;}pod.check=-1;pod.wasUp=false;continue;}
      // One attacking shark takes over the existing great-white slot.
      // The other shark variants wait, keeping the original total shark cap.
      if(attack?.active&&sharkIndex>=0){
        pod.wasUp=false;pod.check=-1;pod.ix=NaN;
        if(sharkIndex!==0){if(mesh){mesh.count=0;mesh.visible=false;}continue;}
        if(!mesh){if(built)continue;mesh=makePod(pod);built=true;}
        mesh.frustumCulled=false;
        contacts.record(attack.x,attack.y,attack.z,attack.yaw,attack.pitch,SHARK_ENCOUNTER.length,'shark');
        dummy.position.set(attack.x,attack.y,attack.z);
        const yawDelta=attack.yaw-lastYaw;lastYaw=attack.yaw;
        const turn=dt>0&&t>attack.phaseAt?Math.atan2(Math.sin(yawDelta),Math.cos(yawDelta))/dt:0;
        strikeMotion(strike,dt,attack.phase,t-attack.phaseAt,turn);
        dummy.rotation.set(attack.pitch,attack.yaw,-strike.bank+.047*Math.sin(strike.phase),'YXZ');
        dummy.scale.setScalar(SHARK_ENCOUNTER.length);dummy.updateMatrix();
        mesh.userData.pose(0,phase,0,strike.effort,-strike.bank*1.85,strike.gape,strike.phase);
        mesh.setMatrixAt(0,dummy.matrix);mesh.count=1;mesh.visible=true;mesh.userData.flush();
        continue;
      }
      const span=radius*2.6+60;
      const ix=Math.round(focus.x/span-phase),iz=Math.round(focus.z/span+phase);
      const cx=(ix+phase)*span,cz=(iz-phase)*span;
      const fish=kind==='fish',dolphin=kind==='dolphin',whale=kind==='whale';
      const blue=kind==='blueWhale',orca=kind==='orca';
      const slot=sharkIndex<0?0:(sharkIndex-ix-iz)&3;
      if(slot>=(low?1:2)||((whale||blue)&&Boolean((ix+iz)&1)!==blue)){
        if(mesh){mesh.count=0;mesh.visible=false;}pod.wasUp=false;pod.check=-1;continue;
      }
      const zone=islands.harborZone,changed=ix!==pod.ix||iz!==pod.iz||zone!==pod.zone;
      const peak=peakTime(kind,t),tau=t-peak,half=Math.sqrt(2*SWIM[kind][2]/9.81);
      const wantsBreach=!slot&&Math.abs(tau)<(blue?14:whale?12:10)&&separatedPeak(kind,peak);
      if(changed||cut||wantsBreach!==pod.wantsBreach||t>=pod.check){
        const shelf=zone?.wildlifeLand||zone?.land;
        pod.clear=islands.isFree(cx,cz,radius+length+5);
        // The harbor height field is static within a zone. Cache a whole
        // route test, rather than probing hundreds of points on every frame.
        if(changed||pod.deep===undefined||pod.shelf!==shelf||(wantsBreach&&!pod.wantsBreach)){
          pod.shelf=shelf;
          pod.deep=!shelf||dolphinOrbitDeep(shelf,cx,cz,radius,length);
        }
        if(dolphin||zone?.wildlifeLand)pod.clear=pod.clear&&pod.deep;
        pod.breach=wantsBreach&&pod.clear&&pod.deep;
        pod.wantsBreach=wantsBreach;pod.check=t+.75;pod.ix=ix;pod.iz=iz;pod.zone=zone;
        if(changed||cut||!pod.clear)pod.wasUp=false;
      }
      const shoals=fish?schools.select(focus.x,focus.z):null;
      if(!mesh) {
        // Avoid building every possible fish before the title is playable, and
        // don't compile an entire pod lineup on a single frame after casting off.
        if(built||(!pod.clear&&!shoals?.length&&!(eye&&fish&&view.shoreCount&&view.shoreGround)))continue;
        mesh=makePod(pod);
        built=true;
      }
      mesh.visible=false;
      // The underwater shelf can share fish slots across distant anchors.
      // Otherwise the entire pod fits in a fixed, conservative cell sphere.
      mesh.frustumCulled=!fish;
      if(changed||!mesh.boundingSphere){
        mesh.boundingSphere ??= new T.Sphere();
        mesh.boundingSphere.center.set(cx,0,cz);
        mesh.boundingSphere.radius=radius+length+12;
      }
      let used=0;
      // The Ultra shore shelf school already animated as opacity from above.
      // Reserve slots in the same fish mesh for those exact poses below, not
      // a second pod or another draw. Protect nose/tail against abrupt terrain.
      if(eye&&kind==='fish'&&view.shoreGround){
        const n=Math.min(count,view.shoreCount??0);
        for(let i=0;i<n;i++){
          const f=view.shoreFish?.[i];if(!f)break;
          const size=.83*MARINE_SCALE,dx=Math.sin(f.w)*size*.55,dz=Math.cos(f.w)*size*.55;
          const loc=contacts.steer(f.x,f.y,f.z,f.w,size,'fish');
          const bed=Math.max(view.shoreGround(loc.x,loc.z),view.shoreGround(loc.x+dx,loc.z+dz),view.shoreGround(loc.x-dx,loc.z-dz));
          if(!Number.isFinite(bed)||f.y-bed<.19*MARINE_SCALE||(f.x-eye.x)**2+(f.y-eye.y)**2+(f.z-eye.z)**2<.25**2)continue;
          dummy.position.set(loc.x,f.y,loc.z);dummy.rotation.set(0,f.w,0);dummy.scale.setScalar(size);dummy.updateMatrix();
          // This reserved Ultra shelf lane is underwater-only, where the
          // transmission gate is explicitly zero. No extra surface probe.
          mesh.userData.pose(used,i*2.4,11.2,1,0,0,null,f.y);mesh.setMatrixAt(used++,dummy.matrix);
        }
      }
      if(!pod.clear&&!used&&!shoals?.length){mesh.count=0;continue;}
      const live=fish?count:groupSize(kind,tier,fishHash(ix,iz,38+Math.round(phase*4)));
      for(let i=0;pod.clear&&i<live&&used<count;i++){
        const seed=phase+i*2.4;
        const scale=length*(fish?1-.065*(i%3):ageScale(kind,i));
        glide(kind,t,phase,i,surge);
        const u=(t/period+phase+i*.082)*2*Math.PI;
        // Fish draft in loose ranks, sharks patrol separately, dolphins
        // stagger side by side. Face the derivative of the moving lane.
        const lane=fish?(i%4-1.5)*.76*MARINE_SCALE:(slot?-8:0)+(i?(i%2?1:-1)*marineScale(kind)*(whale?4.8:orca?2.76:1.78):0);
        const offset=fish?(Math.floor(i/4)*.108+.041*(i%4))*MARINE_SCALE:slot*1.8+(dolphin?.56:0)-podLag(kind,i)/radius;
        const beat=t*(fish?.91:.33)+seed;
        const a=phase+(t+surge.distance)*speed/radius+offset+(fish?.055:.013)*Math.sin(beat);
        const r=radius+lane+(fish?.44:1.25)*Math.sin(u*.37+seed);
        const dr=(fish?.44:1.25)*.37*2*Math.PI/period*Math.cos(u*.37+seed);
        const forward=r*(speed*surge.speed/radius+(fish?.055*.91:.013*.33)*Math.cos(beat));
        let x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r,heading=-a+Math.atan2(dr,forward);
        const dist=Math.hypot(focus.x-x,focus.z-z);
        if(!eye&&!view?.hulls&&dist<scale*.6+3){if(!i)pod.wasUp=false;continue;}
        const rate=SWIM[kind][3]*(1+.058*Math.sin(seed));
        let roll=surge.bank+Math.atan2(forward*forward,9.81*r)*.62+.028*Math.sin(a), pitch=.065*Math.cos(u);
        if(kind==='hammerhead')roll+=.10*Math.sin(1.07*t+seed);
        if(kind==='tiger')pitch+=.036*Math.sin(.64*t+seed);
        // The maximum drop across a very long whale cannot exceed
        // the crest-to-trough height of the complete wave field.
        const drop=Math.min(water.maxDrop,.59*scale*water.slope+water.grid);
        const clearance=scale*(bodyTop+.59*(Math.abs(Math.sin(pitch))+Math.abs(Math.sin(roll))))+drop+.18;
        const drift=(fish?.16:dolphin?.5:whale?1.8:blue?3.5:1.1)*(.5+.5*Math.sin(u));
        const deeper=kind==='tiger'?1.4:kind==='hammerhead'?.66:0;
        const depth=clearance+drift+deeper;
        let lift=-depth,effort=surge.effort;
        let breaching=false;
        if(i===0&&pod.breach&&blue){
          // The long back rolls through the surface while most of the body
          // remains in the water. Ease in and out over twenty-eight seconds.
          const turn=tau*Math.PI/14, surface=(.5+.5*Math.cos(turn))**2;
          breaching=true;
          lift=T.MathUtils.lerp(-depth,SWIM[kind][2],surface);
          pitch=T.MathUtils.lerp(pitch,.18*Math.sin(turn),surface);
          roll+=.30*surface;
          effort*=1-.65*surface;
        }else if(i===0&&pod.breach){
          // Match velocity at both water crossings. Underwater thrust eases
          // in from cruising depth, then the body coasts under gravity.
          const v=9.81*half,edge=Math.abs(tau)-half,ramp=2*depth/v;
          if(edge<ramp){
            breaching=true;
            const blend=T.MathUtils.clamp(1-edge/ramp,0,1);
            const vy=edge<=0?-9.81*tau:-Math.sign(tau)*v*blend;
            lift=edge<=0?4.905*(half*half-tau*tau):depth*(blend*blend-1);
            pitch=T.MathUtils.lerp(pitch,-Math.atan2(vy,forward),Math.sqrt(blend));
            roll+=blend*(whale?.63:orca?.42:dolphin?.21:.085)*Math.cos(Math.PI*tau/(half*2));
            effort=edge<0?.19+.83*(tau/half)**2:T.MathUtils.lerp(effort,1.02,blend);
          }
        }
        const originalY=wave(x,z,t)+lift;
        const resolved=contacts.steer(x,originalY,z,heading,scale,kind);
        x=resolved.x;z=resolved.z;
        const y=wave(x,z,t)+lift;
        // Model lengths now exceed their old pod sizes. Protect the complete
        // nose/tail/flipper footprint when the active Harbor has a floor.
        // This is at most a few large swimmers, not every school member.
        if(zone&&view?.shoreGround&&!fish){
          const hx=Math.sin(heading)*scale*.64,hz=Math.cos(heading)*scale*.64;
          const side=scale*.38, sx=Math.cos(heading)*side,sz=-Math.sin(heading)*side;
          const ground=view.shoreGround, bed=Math.max(ground(x,z),ground(x+hx,z+hz),ground(x-hx,z-hz),ground(x+sx,z+sz),ground(x-sx,z-sz));
          if(!Number.isFinite(bed)||y-bed<scale*(bodyTop+.59*(Math.abs(Math.sin(pitch))+Math.abs(Math.sin(roll))))+.4)continue;
        }
        if(!view?.diver&&eye&&(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2<(.25+scale*.17)**2)continue;
        if(!fish)contacts.record(x,y,z,heading,pitch,scale,kind);
        if(i===0){
          const up=breaching&&lift>0;
          if(up!==pod.wasUp&&breaching&&!cut&&!changed&&dist<85){
            spray?.(x,z,heading,blue?4:pod.sprayMass,t,!up);
            if(!up&&t>=nextSound&&dist<(fish?26:orca?55:dolphin?64:85)){splash?.(x,z,blue?4:pod.sprayMass,dist);nextSound=t+1.3;}
          }
          pod.wasUp=up;
        }
        if(swimmer&&fish&&i<6&&dist<48&&!breaching)swimmer(x,y,z,heading);
        if(dolphinOptics&&dolphin&&!breaching&&lift<-.35&&lift>-4.7*LARGE_MARINE_SCALE&&dist<52*LARGE_MARINE_SCALE)
          dolphinOptics(x,y,z,heading,scale);
        dummy.position.set(x,y,z);dummy.rotation.set(pitch,heading,roll,'YXZ');
        dummy.scale.setScalar(scale);dummy.updateMatrix();
        if(sharkIndex>=0&&shoalSite&&!attack?.active){
          const d=(x-shoalSite.x)**2+(y-shoalY)**2+(z-shoalSite.z)**2;
          if(d<nearest){nearest=d;threat=hunter.set(x,y,z)}
        }
        const bend=fish?-.23:sharkIndex>=0?-.21-.31*roll:roll;
        const gape=sharkIndex<0?0:.11+.073*Math.sin(t*1.9+seed)+(breaching?.27:0);
        mesh.userData.pose(used,seed,rate,effort,bend,gape,null,fish?y-lift:undefined);
        mesh.setMatrixAt(used++,dummy.matrix);
      }
      if(shoals)for(const school of shoals) {
        const floor=schoolFloor(school,zone,view?.shoreGround,t);
        const cs=Math.cos(school.yaw),sn=Math.sin(school.yaw);
        const drift=t*school.rate+school.yaw;
        // A silver bait ball shares this world anchor across camera movement.
        if(eye&&Math.abs(eye.y)<30&&school.dist<36**2&&school.band!==2){
          const y=Math.min(-3.85,wave(school.x,school.z,t)-water.grid-1.61*MARINE_SCALE-7.8*water.slope);
          if(y>floor+1.4*MARINE_SCALE&&(!shoalSite||school===cloudHome)){shoalSite=school;shoalY=y;}
        }
        // Vary ranks by anchor, retaining the same total upload budget.
        const schoolSize=groupSize('fish',tier,school.seed);
        for(let i=0;i<schoolSize&&used<mesh.instanceMatrix.count;i++) {
          // Loose staggered ranks bank together on an elliptical ribbon.
          const a=drift-Math.floor(i/3)*.70+.14*(i%3)+.032*Math.sin(t*.86+school.yaw+i*.57);
          const r=4.6+.70*(i%3)+.12*Math.cos(i*2.4+drift);
          const sx=Math.cos(a)*r,sz=Math.sin(a)*r*.67;
          const x=school.x+sx*cs-sz*sn,z=school.z+sx*sn+sz*cs;
          const dx=-Math.sin(a)*cs-.67*Math.cos(a)*sn;
          const dz=-Math.sin(a)*sn+.67*Math.cos(a)*cs;
          const alarm=eye?1-T.MathUtils.smoothstep((x-eye.x)**2+(z-eye.z)**2+(-SCHOOL_DEPTH[school.band]-eye.y)**2,.25,15):0;
          const heading=Math.atan2(dx,dz);
          const scale=MARINE_SCALE*(.91+school.seed*.49)*(1-.055*(i%4));
          const margin=water.grid+scale*(.37+.59*water.slope);
          const surface=wave(x,z,t),top=surface-margin;
          // Shallow baitfish, a mid-water lane, and deep offshore schools.
          // Bend the full school upward if the real seabed rises beneath it.
          if(top<floor||!Number.isFinite(top))continue;
          const depth=.55*alarm+SCHOOL_DEPTH[school.band]+school.depthSeed*SCHOOL_DEPTH_SPREAD[school.band]
            +.21*(i%3)+.36*(.5+.5*Math.sin(a*2));
          const y=Math.max(floor,top-depth);
          if(eye&&(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2<.42**2)continue;
          if(!eye&&(x-focus.x)**2+(z-focus.z)**2<4.6**2)continue;
          const loc=contacts.steer(x,y,z,heading,scale,'fish');
          if((x!==loc.x||z!==loc.z)&&zone&&view?.shoreGround&&view.shoreGround(loc.x,loc.z)>y-.43*MARINE_SCALE)continue;
          dummy.position.set(loc.x,y,loc.z);dummy.rotation.set(.052*Math.cos(a*2),heading,-.12,'YXZ');
          dummy.scale.setScalar(scale);dummy.updateMatrix();
          const opticalSurface=x!==loc.x||z!==loc.z?wave(loc.x,loc.z,t):surface;
          mesh.userData.pose(used,school.yaw+i*.87,10.6+school.seed*2.4,.77+school.rate*.39+.21*alarm,-.21,0,null,opticalSurface);
          mesh.setMatrixAt(used++,dummy.matrix);
        }
      }
      mesh.count=used;mesh.visible=used>0;
      if(used){
        // This school rewrites every drawn slot as a compact prefix.
        // Do not upload unused slots; hidden frames may leave a pending
        // range, so replace it with the prefix for the latest pose.
        if(fish){
          const matrix=mesh.instanceMatrix;
          matrix.clearUpdateRanges();
          if(used<matrix.count){
            const range=pod.matrixRange??={start:0,count:0};
            range.count=used*matrix.itemSize;
            matrix.updateRanges.push(range);
          }
        }
        mesh.userData.flush();
      }
    }
    if(cloudMesh){cloudMesh.visible=false;cloudMesh.count=0;}
    if(shoalSite&&(!built||cloudMesh)){
      if(!cloudMesh){
        cloudMesh=swimMesh('bait',low,groupSize('bait',tier),clock,{immersed,balanced:true});
        cloudMesh.name='sea_baitfish';scene.add(cloudMesh);
      }
      if(cut||cloudHome!==shoalSite)cloud.reset();
      cloudHome=shoalSite;
      const h=shoalSite,a=h.yaw+t*.21;
      const cx=h.x+Math.cos(a)*1.83,cz=h.z+Math.sin(a)*1.83;
      const diverDistance=Math.hypot(eye.x-cx,eye.z-cz,eye.y-shoalY);
      if(!threat||diverDistance<Math.hypot(threat.x-cx,threat.z-cz,threat.y-shoalY))threat=eye;
      cloud.tick(cloudMesh,t,dt,groupSize('bait',tier,h.seed),cx,shoalY,cz,-a,threat,h.yaw);
    }else cloudHome=null;

  }
  update.canPunchShark=(t,target,safe)=>!!islands.harborZone&&sharkEncounter.canPunch(t,target,safe);
  update.punchShark=(t,target,safe)=>islands.harborZone?sharkEncounter.punch(t,target,safe):null;
  update.contacts=contacts;
  return update;
}

// Two coastal sites offshore from the NW boardwalk / Coral Swim Cove.
// Coordinates are island/foot metres; do not reuse these in ocean world space.
export const HARBOR_REEFS = Object.freeze([
  Object.freeze({ id: 'cove_outer_reef', x: -655, z: -353, radius: 8.4, seed: 3817 }),
  Object.freeze({ id: 'north_boardwalk_reef', x: -655, z: -395, radius: 8.7, seed: 5969 }),
  Object.freeze({ id: 'cove_dive_garden', x: -663, z: -316, radius: 8.5, seed: 6839, garden: true }),
]);

// Sample the active terrain chunk's actual triangles rather than the physics
// sampler's bilinear height. Both sites are on regular, untrimmed grid cells.
// A cold/missing mesh is not a valid sample and never grows floating coral.
function reefBed(geometry, terrain, ci) {
  const p = geometry?.attributes.position;
  if (!p || p.count < 4) return null;
  const x0 = p.getX(0), z0 = p.getZ(0), step = p.getX(1) - x0;
  const rows = Math.round((Math.min(terrain.NX, (ci + 1) * terrain.CH) * terrain.G + terrain.X0 - x0) / step) + 1;
  if (!(step > 0) || rows < 2 || p.getZ(rows) - z0 !== step) return null;
  return (x, z) => {
    const fx = (x - x0) / step, fz = (z - z0) / step;
    const i = Math.floor(fx), j = Math.floor(fz), a = j * rows + i, b = a + rows;
    if (i < 0 || i >= rows - 1 || j < 0 || b + 1 >= p.count ||
        p.getX(a) !== x0 + i * step || p.getZ(a) !== z0 + j * step ||
        p.getZ(b) - p.getZ(a) !== step) return NaN;
    const u = fx - i, v = fz - j;
    return u + v <= 1 ? p.getY(a) * (1 - u - v) + p.getY(a + 1) * u + p.getY(b) * v
      : p.getY(b + 1) * (u + v - 1) + p.getY(a + 1) * (1 - v) + p.getY(b) * (1 - u);
  };
}

function reefColonyMesh(q, bed, FM, seaY, low) {
  let state = q.seed;
  const rand = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  const pos = [], colors = [], idx = [], palette = [
    [0x594a34, 0xb7aa70, 0xdad3a9], // antler coral, shaded base and pale growing tips
    [0x48394e, 0x926b83, 0xb0908c], // folded sea fan
    [0x66442f, 0xae714a, 0xd1a368], // fluted tube sponge
    [0x414b34, 0x748759, 0xaab482], // layered lettuce coral
  ].map(c => c.map(v => new T.Color(v)));
  const garden = q.garden ? [
    [0x58483d, 0xb19b70, 0xd8cfa1], // limestone antler
    [0x513747, 0xb48980, 0xd0ac97], // rose sea fans
    [0x5b4638, 0xab7554, 0xd5a673], // ochre sponges
    [0x414f3e, 0x83966d, 0xbdc48f], // broad cup coral
  ].map(c => c.map(v => new T.Color(v))) : null;
  const W = {}, color = new T.Color();
  // Even the independent Tempest field's worst possible trough is > -3.3 m.
  // Leave a generous 0.45 m environmental margin, including the rocky rim.
  const limit = seaY - 3.78;
  function tri(a, b, c) { idx.push(a,b,c); }
  const vec = (x, y, z) => new T.Vector3(x, y, z);
  const stack = [];
  function vertex(v, c0, c1, shade, grain = 1) {
    const k = pos.length / 3;
    pos.push(v.x, Math.min(v.y, limit), v.z);
    color.copy(c0).lerp(c1, shade).multiplyScalar(grain);
    colors.push(color.r,color.g,color.b); return k;
  }
  function axis(a, b, r0, r1, tones, end = .78, hollow = false) {
    const sides = low ? 5 : 7;
    const dir = b.clone().sub(a).normalize();
    const r = vec(0,0,1).cross(dir).normalize(), k = dir.clone().cross(r);
    const bend = r.clone().multiplyScalar(r0 * .38), rings = hollow ? 4 : 2;
    const bottom = pos.length / 3;
    for (let layer = 0; layer < rings; layer++) for (let j = 0; j < sides; j++) {
      const theta = j * 2 * Math.PI / sides, lip = layer === rings-1;
      const R0 = hollow ? [r0, r0*.87, r1, r1*.61][layer] : (layer === 0 ? r0 : r1);
      const R = R0 * (1+.13*Math.sin(theta*3 + layer*.75));
      const d = r.clone().multiplyScalar(Math.cos(theta) * R).addScaledVector(k, Math.sin(theta) * R);
      const p = layer===0 ? a.clone() : hollow&&layer===1 ? a.clone().lerp(b,.49).add(bend) : b.clone();
      p.add(d);
      if (hollow && lip) p.addScaledVector(dir, -.052 - r1*.46);
      else if (layer) p.y += Math.sin(theta*2.2)*R*.23;
      const wear=.77+.22*Math.sin(theta+layer*.19)**2, inside=hollow&&lip;
      vertex(p,tones[inside||!layer?0:1],tones[inside?0:2],inside?.02:!layer?.12:hollow&&layer===1?.18:end,wear);
    }
    for(let layer=0;layer<rings-1;layer++)for(let j=0;j<sides;j++){
      const i=bottom+layer*sides+j,n=bottom+layer*sides+(j+1)%sides;
      tri(i,n,i+sides);tri(n,n+sides,i+sides);
    }
    const cap=bottom+(rings-1)*sides;
    for(let j=1;j<sides-1;j++)tri(cap,cap+j,cap+j+1);
  }
  function plate(center, width, phase, tones, fan) {
    const sides = low ? 9 : 15, n = pos.length / 3, rings = fan || low ? [.55,1] : [.42,.69,1];
    vertex(center,tones[0],tones[1],.18);
    for(const radial of rings)for(let i=0;i<=sides;i++){
      const a=fan?((i/sides)-.5)*2.72:phase+i*Math.PI*2/sides;
      const edge=1+.15*Math.cos(i*2.4)+.07*Math.sin(i*4.2), l=width*radial*edge;
      const furl=.075*width*Math.cos(i*2.22+radial*3)*radial;
      const p=fan
        ? vec(center.x+Math.cos(phase)*Math.sin(a)*l-Math.sin(phase)*furl,center.y+Math.cos(a)*l,center.z+Math.sin(phase)*Math.sin(a)*l+Math.cos(phase)*furl)
        : vec(center.x+Math.cos(a)*l,center.y+width*(.12*Math.cos(a)+.21*radial**2*Math.sin(i*2.16+.7)+.12*Math.sin(radial*3.9)),center.z+Math.sin(a)*l);
      vertex(p,tones[radial<.48?0:1],tones[2],radial*(.55+.26*Math.cos(i*2.53)),.68+.27*Math.sin(i*1.9+radial)**2);
    }
    for(let i=0;i<sides;i++)tri(n,n+1+i,n+2+i);
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<sides;i++){
      const a=n+1+k*(sides+1)+i,b=a+sides+1;tri(a,b,a+1);tri(b,b+1,a+1);
    }
  }
  for (let i=0; i < (low ? 17 : 26); i++) {
    const theta = .19 + 2.399963 * i, radius = Math.sqrt((i+.6) / 26) * q.radius;
    // The garden has two staggered outcrops and a corridor between them.
    // Each stem is still sampled against the current terrain triangle.
    const bank = i%2 ? 1 : -1;
    const x = q.x + (garden ? bank*(3.42+Math.cos(theta)*radius*.43) : Math.cos(theta)*radius);
    const z = q.z + (garden ? Math.sin(theta)*radius*.94+bank*.77 : Math.sin(theta)*radius*.76);
    const bottom=bed(x,z), nominal=FM.waterAt(x,z,W);
    const phase=rand()*6.28, design=garden?(i+Math.floor(i/4))%4:i%4;
    const size=(.65+rand()*.65)*(garden?(i%7===0?1.33:.90):1);
    const tones=(garden||palette)[design];
    if (W.k!=='sea' || !Number.isFinite(nominal) || !Number.isFinite(bottom) || bottom>limit-.25) continue;
    const h = Math.min(size, (limit-bottom)*.83), y=bottom-.07;
    stack.push({x,z,base:bottom,top:Math.min(limit,y+h*1.24),radius:h*.88});
    if (design===0) {
      const trunk=vec(x+.075,y+h*.54,z-.09), root=vec(x,y,z);
      axis(root,trunk,h*.11,h*.058,tones,.38);
      for(let branch = 0; branch < (low ? 3 : 4); branch++){
        const a=phase+branch*2.15, dx=Math.cos(a), dz=Math.sin(a);
        const fork=root.clone().lerp(trunk,.30+branch*.18);
        const tip=vec(x+dx*h*.52-dz*h*.12,y+h*(.68+rand()*.18),z+dz*h*.54+dx*h*.15);
        const joint=vec(x+dx*h*.29+dz*h*.07,y+h*(.43+branch*.029),z+dz*h*.31-dx*h*.10);
        axis(fork,joint,h*.068,h*.046,tones,.36);
        axis(joint,tip,h*.05,h*.023,tones,.62);
        axis(tip,vec(tip.x-dz*h*.18,tip.y+h*.17,tip.z+dx*h*.17),h*.024,h*.013,tones,1);
        if(!low&&branch%2===0)axis(joint,vec(joint.x+dz*h*.15,joint.y+h*.34,joint.z-dx*h*.18),h*.029,h*.011,tones,.93);
      }
    } else if (design===1) {
      const a=vec(x,y,z), b=vec(x,y+h*.49,z);
      axis(a,b,h*.079,h*.033,tones,.24);
      plate(b,h*.62,phase,tones,true);
      if(!low)plate(vec(x-.13*h,y+h*.33,z+.11*h),h*.39,phase+.43,tones,true);
    } else if (design===2) {
      for(let n=0;n<(low?3:5);n++){
        const a=phase+n*2.24, r=n===0?0:.24*h, Y=h*(.55+.37*rand());
        axis(vec(x+Math.cos(a)*r,y,z+Math.sin(a)*r),
          vec(x+Math.cos(a)*(r+h*.12),y+Y,z+Math.sin(a)*(r+h*.12)),h*.102,h*.132,tones,.70,true);
      }
    } else {
      axis(vec(x,y,z),vec(x,y+h*.55,z),h*.109,h*.04,tones,.25);
      for(let n=0;n<3;n++)plate(vec(x+Math.cos(phase+n)*h*.17,y+h*(.25+n*.17),z+Math.sin(phase+n)*h*.17),
        h*(.57+.10*n),phase+n*1.4,tones,false);
    }
  }
  if (!idx.length) return null;
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(idx);g.computeBoundingSphere();
  return { g, anchors: stack };
}

// Static seafloor discoveries, not the offshore timed salvage wrecks.
// Coordinates are in foot-world metres and deliberately miss the reef gardens/berths.
export const COASTAL_WRECKS = Object.freeze([
  Object.freeze({ id:'cove_schooner_wreck', x:-693, z:-396, yaw:2.0, seed:117, type:0 }),
  Object.freeze({ id:'outer_harbor_cutter_wreck', x:-671, z:-267, yaw:0, seed:493, type:1 }),
  Object.freeze({ id:'battery_south_cargo_wreck', x:-724, z:121, yaw:1.22, seed:829, type:2 }),
]);

export function buildCoastalWreck(q, bed, FM, low) {
  const pos=[], colors=[], ids=[], heightCells=new Map();
  const C=Math.cos(q.yaw), S=Math.sin(q.yaw), waterTag={}, color=new T.Color();
  const woods = (q.type===0 ? [0x38362f,0x555347,0x65574b,0x4e5d55]
    : q.type===1 ? [0x3b342d,0x665039,0x75614c,0x4d5c55]
    : [0x443932,0x675340,0x786755,0x59645a]).map(c=>new T.Color(c));
  const iron=new T.Color(0x3b4139), sediment=new T.Color(0x706e58);
  const zScale=q.type===1?.82:1, width=q.type===2?1.00:q.type===1?.78:.91;
  const limit=FM.FOOT_SWIM.seaY-3.8;
  let seed=q.seed;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const cell=(i,j)=>i*64+j;
  function V(lx,h,lz,fill,wear) {
    const x=q.x+lx*C+lz*S, z=q.z-lx*S+lz*C, floor=bed(x,z), water=FM.waterAt(x,z,waterTag);
    if(!Number.isFinite(floor)||!Number.isFinite(water)||waterTag.k!=='sea'||floor>limit-.16)return -1;
    const y=Math.min(floor+h,limit),i=pos.length/3;
    pos.push(Math.fround(x),Math.fround(y),Math.fround(z));
    color.copy(fill).lerp(sediment,Math.max(0,.13-h*.15)).multiplyScalar(wear);
    colors.push(color.r,color.g,color.b);return i;
  }
  function face(i,j,k) {
    if(i<0||j<0||k<0)return;
    ids.push(i,j,k);
    // Use the very same upper triangles for free-swim/foot bounds. Vertical
    // faces or gaps contribute no floor; interiors are not filled by a box.
    const a=i*3,b=j*3,c=k*3, x=pos[a],z=pos[a+2], bx=pos[b]-x,bz=pos[b+2]-z,cx=pos[c]-x,cz=pos[c+2]-z;
    const det=bx*cz-bz*cx;
    if(Math.abs(det)<1e-5)return;
    const row=[x,z,pos[a+1],bx,bz,pos[b+1]-pos[a+1],cx,cz,pos[c+1]-pos[a+1],1/det];
    for(let l=Math.floor(.5*(Math.min(x,pos[b],pos[c])-q.x));l<=Math.floor(.5*(Math.max(x,pos[b],pos[c])-q.x));l++)
      for(let m=Math.floor(.5*(Math.min(z,pos[b+2],pos[c+2])-q.z));m<=Math.floor(.5*(Math.max(z,pos[b+2],pos[c+2])-q.z));m++){
        const key=cell(l,m);let bucket=heightCells.get(key);if(!bucket)heightCells.set(key,bucket=[]);bucket.push(row);
      }
  }
  function panel(points,fill,dim=1) {
    const n=points.map((p,i)=>V(...p,fill,dim*(.88+(i%3)*.065+rand()*.07)));
    if(n.some(i=>i<0))return;
    face(n[0],n[1],n[2]);face(n[0],n[2],n[3]);
  }
  function timber(a,b,span,fill,thick=.12) {
    const dx=b[0]-a[0], dz=b[2]-a[2], L=Math.hypot(dx,dz)||1;
    const x=-dz/L*span, z=dx/L*span;
    const A=[a[0]+x,a[1],a[2]+z], B=[b[0]+x,b[1],b[2]+z];
    const C=[b[0]-x,b[1],b[2]-z], D=[a[0]-x,a[1],a[2]-z];
    const down=p=>[p[0],p[1]-thick,p[2]];
    panel([A,B,C,D],fill);
    panel([D,C,down(C),down(D)],fill,.70);
    panel([B,A,down(A),down(B)],fill,.79);
    panel([A,D,down(D),down(A)],fill,.91);
    panel([C,B,down(B),down(C)],fill,.79);
  }
  const stations=[[-6.25,.50,1.08],[-4.7,1.53,1.43],[-2.80,2.10,1.54],[-.75,2.21,1.57],[1.44,2.16,1.46],[3.66,1.69,1.31],[5.23,.93,1.29],[6.63,.19,1.35]];
  const timberAt=(k,s,h)=>{const row=stations[k];return [row[1]*width*s*(.49+.51*h),.095+(row[2]+s*.17)*h,row[0]*zScale];};
  // Rib cage and bow stem read as a hull even where sides have broken away.
  for(let k=0;k<stations.length-1;k++){
    const a=stations[k][0]*zScale,b=stations[k+1][0]*zScale;
    timber([0,.19,a],[0,.21,b],.115,woods[0],.26);
  }
  for(let j=0;j<stations.length;j++){
    if(low&&j===2)continue;
    for(const side of [-1,1]){
      const mid=timberAt(j,side,.42);
      timber([0,.23,mid[2]],mid,low?.075:.093,woods[j%3],.16);
      if(!(j===4&&side<0))timber(mid,timberAt(j,side,1.),low?.077:.1,woods[j%3],.135);
    }
  }
  const breaks=q.type===0?[new Set([1,2,5]),new Set([0,3,4])]:q.type===1
    ? [new Set([1,4,5]),new Set([0,1,5])]:[new Set([0,3,5]),new Set([0,2,3])];
  for(let j=0;j<stations.length-1;j++)for(const s of [-1,1]){
    const absent=breaks[s>0?1:0].has(j);
    for(let k=0;k<(low?2:3);k++){
      if(absent&&k>0)continue;
      const levels=low?[.19,.54,.96]:[.17,.43,.68,.96], h0=levels[k], h1=levels[k+1]-.042;
      const p=timberAt(j,s,h0),q0=timberAt(j+1,s,h0+.015),r=timberAt(j+1,s,h1),t=timberAt(j,s,h1-.016);
      if(absent){q0[2] -= .26; r[2] -= .45; r[1] -= .06;}
      panel([p,q0,r,t],woods[(j+k)%woods.length],.87+.13*rand());
      if(!low&&k===2){const ap=timberAt(j,s,1),bp=timberAt(j+1,s,1);timber(ap,bp,.072,woods[0],.10);}
    }
  }
  // Fallen beams and a half deck; there is intentionally no high, intact mast.
  const deckN=low?4:7;
  for(let j=0;j<deckN;j++){
    const z=-4.70+j*.39, width=.8+j*.14;
    timber([-width,.54+.14*j, z*zScale],[width-.19-(j%3)*.15,.50+.14*j,(z+.085*(j%2))*zScale],.162,woods[(j+1)%4],.105);
  }
  timber([-.32,.38,-1.52],[1.28,.33,2.74],.132,woods[2],.22); // snapped mast
  timber([-.6,.32,.9],[-1.69,.29,2.3],.09,woods[1],.14);
  timber([.26,.52,-2.95],[.53,.49,-2.21],.075,iron,.16); // strap bound to remaining timber
  if(!low){
    timber([-.7,.26,3.65],[-1.62,.29,5.44],.087,woods[3],.12);
    timber([1.01,.26,2.8],[2.87,.30,2.18],.087,woods[3],.12);
    timber([-.31,.26,-2.31],[-1.82,.27,-2.88],.073,woods[1],.12);
  }
  let treasure=null;
  if(q.deepTreasure){
    const [tx,tz]=chestXZ(q), bottom=bed(tx,tz), water=FM.waterAt(tx,tz,waterTag);
    if(Number.isFinite(bottom)&&Number.isFinite(water)&&waterTag.k==='sea'&&water-bottom>=15&&water-bottom<=21){
      // Barnacle-aged planked box, arched lid, two real brass straps; all
      // geometry shares the existing wreck draw call and terrain anchor.
      const ox=3.5, wood=new T.Color(0x68513b), brass=new T.Color(0xa08a4a);
      const box=(x0,x1,y0,y1,z0,z1,c)=>{
        const a=[ox+x0,y0,z0],b=[ox+x1,y0,z0],d=[ox+x0,y0,z1],e=[ox+x1,y0,z1];
        const u=p=>[p[0],y1,p[2]];
        panel([a,b,u(b),u(a)],c);panel([b,e,u(e),u(b)],c);
        panel([e,d,u(d),u(e)],c);panel([d,a,u(a),u(d)],c);panel([u(a),u(b),u(e),u(d)],c);
      };
      box(-.62,.62,.02,.64,-.42,.42,wood);
      const outline=[[-.42,.64],[-.32,.80],[0,.91],[.32,.80],[.42,.64]];
      for(let i=0;i<outline.length-1;i++){
        const [z0,y0]=outline[i],[z1,y1]=outline[i+1];
        panel([[ox-.62,y0,z0],[ox+.62,y0,z0],[ox+.62,y1,z1],[ox-.62,y1,z1]],wood);
        for(const k of [-.43,.43])panel([[ox+k-.065,y0+.014,z0],[ox+k+.065,y0+.014,z0],[ox+k+.065,y1+.014,z1],[ox+k-.065,y1+.014,z1]],brass);
        for(const side of [-1,1])panel([[ox+side*.62,.64,z0],[ox+side*.62,.64,z1],[ox+side*.62,y1,z1],[ox+side*.62,y0,z0]],wood);
      }
      for(const k of [-.43,.43])for(const side of [-1,1])box(k-.065,k+.065,.04,.65,side*.42-.014,side*.42+.014,brass);
      box(-.12,.12,.47,.69,-.46,-.415,brass);
      treasure={id:q.id,x:tx,z:tz,y:bottom+.55};
    }else return null; // terrain edited too shallow/deep: never advertise a false claim location
  }
  if(!ids.length)return null;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(ids);geo.computeVertexNormals();geo.computeBoundingSphere();
  function floor(x,z){
    const near=heightCells.get(cell(Math.floor((x-q.x)*.5),Math.floor((z-q.z)*.5)));
    if(!near)return -Infinity;
    let y=-Infinity;
    for(const a of near){
      const dx=x-a[0],dz=z-a[1],i=(dx*a[7]-dz*a[6])*a[9],j=(dz*a[3]-dx*a[4])*a[9];
      if(i>=-1e-6&&j>=-1e-6&&i+j<=1.000001)y=Math.max(y,a[2]+i*a[5]+j*a[8]);
    }
    return y;
  }
  return {geo,floor,treasure};
}

export function createCoastalWrecks({footRoot,FM,quality}){
  if(!footRoot||!FM?.waterAt||!FM?.TERRAIN||!FM.CO?.COAST_ON||
     (typeof location!=='undefined'&&new URLSearchParams(location.search).get('coastalwrecks')==='0'))return null;
  const terrain=FM.TERRAIN,low=quality==='low', sites=[...COASTAL_WRECKS,...DEEP_TREASURE_SITES].map(q=>{
    const i=Math.floor((q.x-terrain.X0)/(terrain.G*terrain.CH)),j=Math.floor((q.z-terrain.Z0)/(terrain.G*terrain.CH));
    return {...q,i,name:'chunk_'+i+'_'+j};
  });
  let active=null, last=-Infinity, mesh=null, built=null, cached=null,geometry=null,revision=-1;
  // Keep shallow wrecks as-is. Prebuild only the closest surveyed treasure site.
  let visit=null,loading=false,waiting=null,claimed=()=>false;
  const enhanced=typeof location!=='undefined'&&!/[?&](divegardens|freeswim|sailall)=0(?:&|$)/.test(location.search);
  function prepare(q){
    waiting=q;
    if(visit){if(q)visit.prepare(q);else visit.clear();return}
    if(!q||loading)return;
    loading=true;
    import('./dive/visit.js').then(mod=>{
      visit=mod.createVisit(footRoot,low);if(waiting)visit.prepare(waiting);
    }).catch(e=>console.warn('Using standard coastal wrecks',e));
  }
  function animate(cam,t){
    if(!visit)return;
    if(!active?.deepTreasure||!built?.treasure){visit.hide();return;}
    mesh.visible=!visit.show(active,built.treasure,cam,t,claimed(active.id));
  }
  function update(cam,t){
    if(!cam||!Number.isFinite(t))return;
    if(t>=last&&t-last<.065){animate(cam,t);return}

    last=t;
    let near=null,d2=Infinity;
    if(cam.y<=24&&cam.y>-30)for(const q of sites){
      const d=(q.x-cam.x)**2+(q.z-cam.z)**2;
      if(d<d2&&d<(enhanced&&q.deepTreasure?(q===active?53:45):(q===active?34:28))**2){near=q;d2=d;}
    }
    if(enhanced){
      let closest=null;
      if(cam.y<13 && cam.y>-30)for(const q of sites){
        if(!q.deepTreasure)continue;
        if((q.x-cam.x)**2+(q.z-cam.z)**2<(q===waiting?94:72)**2){closest=q;break}
      }
      if(closest!==waiting)prepare(closest);
    }
    if(!near){active=null;visit?.hide();if(mesh)mesh.visible=false;return;}
    const chunk=footRoot.getObjectByName(near.name), g=chunk?.geometry;
    if(!chunk?.visible||!g?.attributes.position){active=null;visit?.hide();if(mesh)mesh.visible=false;return;}
    if(!built||cached!==near||geometry!==g||revision!==terrain.rev){
      const bed=reefBed(g,terrain,near.i);
      const next=bed?buildCoastalWreck(near,bed,FM,low):null;
      if(!next){active=null;visit?.hide();if(mesh)mesh.visible=false;return;}
      if(!mesh){
        mesh=new T.Mesh(next.geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
        mesh.name='coastal_sunken_wreck';footRoot.add(mesh);
      }else{mesh.geometry.dispose();mesh.geometry=next.geo;}
      mesh.userData.site=near.id;
      built=next;cached=near;geometry=g;revision=terrain.rev;
    }
    active=near;
    mesh.visible=cam.y<26;animate(cam,t);
  }
  function floor(x,z){
    if(visit?.live)return visit.floor(x,z);
    if(!active||!built||(x-active.x)**2+(z-active.z)**2>55)return -Infinity;
    return built.floor(x,z);
  }
  return {update,floor,
    diveBlocked:(x,y,z,camera)=>visit?.blocked(x,y,z,camera)??false,
    setRecovered:fn=>{claimed=fn},
    treasure:()=>active&&(mesh?.visible||visit?.live)?built?.treasure||null:null};
}

export function createHarborReefs({ footRoot, FM, quality, footToHarbor, waveHeight, clock, setReefSchool }) {
  if (!footRoot || !FM?.waterAt || !FM?.TERRAIN || !FM.CO?.COAST_ON ||
      (typeof location !== 'undefined' && new URLSearchParams(location.search).get('reefs') === '0')) return null;
  const low = quality === 'low', terrain = FM.TERRAIN, seaY = FM.FOOT_SWIM.seaY;
  const gardenOff = typeof location !== 'undefined' && new URLSearchParams(location.search).get('divegarden') === '0';
  const sites = HARBOR_REEFS.filter(q => !q.garden || !gardenOff).map(q => {
    const ci=Math.floor((q.x-terrain.X0)/(terrain.G*terrain.CH)), cj=Math.floor((q.z-terrain.Z0)/(terrain.G*terrain.CH));
    return { ...q, ci, name: 'chunk_'+ci+'_'+cj };
  });
  let use = null, chunkGeom = null, last = -Infinity, bed = null, reef = null, fish = null, info = null, rev = -1;
  const W = {}, viewerProbe={},water = {slope:0,grid:0}, dummy = new T.Object3D(), fishClock={value:0.0},surfaceEye={value:-1};
  seaWildlifeEnvelope(quality,water);
  const viewerSurface=waterSampler(waveHeight,water.cell);
  const optics = !low && typeof setReefSchool === 'function';
  const data = optics ? new Float32Array(8*5) : null;
  const edge = optics ? [[.64,0],[-.64,0],[0,.64],[0,-.64]] : null;
  let rotationY=0;
  if (optics) {
    const [x,z]=footToHarbor(0,0), [ex,ez]=footToHarbor(1,0);
    rotationY=Math.atan2(z-ez,ex-x);
  }
  function empty() {
    if (reef) reef.visible=false; if (fish) fish.visible=false;
    if (optics) setReefSchool(null,0);
  }
  return function update(cam, t) {
    if (!cam || !Number.isFinite(t) || (t>=last && t-last<1/30)) return;
    last=t;
    let nearest = (use ? 37 : 31) ** 2, q = null;
    for(const s of sites){
      const d=(s.x-cam.x)**2+(s.z-cam.z)**2;
      // Tight default range and brief hysteresis keep a single buffered site.
      if(d<nearest && (s===use || d<31**2)){nearest=d;q=s;}
    }
    if(!q || cam.y>(optics?28:18) || cam.y<-15){empty();return;}
    const chunk=footRoot.getObjectByName(q.name), g=chunk?.geometry;
    if (!chunk?.visible || !g?.attributes.position) {empty();return;}
    if(q!==use || g!==chunkGeom || rev!==terrain.rev){
      use=q;chunkGeom=g;rev=terrain.rev;bed=reefBed(g,terrain,q.ci);
      if(reef){reef.geometry.dispose();reef.visible=false;}
      info=bed ? reefColonyMesh(q,bed,FM,seaY,low) : null;
      if(!info){empty();return;}
      if(!reef){
        reef=new T.Mesh(info.g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
        reef.name='foot_coral_reef';footRoot.add(reef);
      }else reef.geometry=info.g;
      reef.userData.site=q.id; reef.userData.anchors=info.anchors;
    }
    if(!reef||!info||!bed){empty();return;}
    // At surface-camera height only the refraction signal is needed;
    // skip real reef draws occluded by the opaque ocean above this height.
    const underwaterDraw = cam.y<28;
    reef.visible=underwaterDraw;
    const count=low?4:8;
    if(!fish){
      fish=swimMesh('fish',low,count,fishClock,{surfaceEye});
      fish.name='foot_coral_reef_fish';fish.frustumCulled=false;
      fish.instanceMatrix.setUsage(T.DynamicDrawUsage);footRoot.add(fish);
    }
    const waveT=clock?.value ?? t;
    fishClock.value=waveT;seaWildlifeEnvelope(quality,water);
    surfaceEye.value=marineEyeDepth(cam,FM,footToHarbor,viewerSurface,waveT,viewerProbe);
    let n=0;
    for(let i=0;i<count;i++){
      // Two staggered lanes bank together around the reef, with a breathing
      // collective orbit rather than a line of identical rigid circles.
      const a = q.garden
        ? waveT*.31 - Math.floor(i/2)*.155*MARINE_SCALE + (i%2)*.11*MARINE_SCALE + q.seed*.017 + .035*Math.sin(.83*waveT+i*.49)
        : optics
          ? waveT*.44 - Math.floor(i/2)*.245*MARINE_SCALE + (i%2)*.135*MARINE_SCALE + q.seed*.017 + .047*Math.sin(.94*waveT+i*.74)
          : waveT*.49+i*.214*MARINE_SCALE+q.seed*.017;
      const r = q.garden ? 3.58+(i%2)*.58+.18*Math.sin(waveT*.53+i*.61)
        : optics ? 3.75+(i%2)*.64+.32*Math.sin(waveT*.53+i*.81) : 4.2+(i%3)*.54;
      const stride = q.garden ? 1.21 : .79;
      // Low's coarser ocean grid needs the deeper flank of the same route,
      // especially at a Tempest trough. Slope clearance is still verified below.
      const x = q.x+Math.cos(a)*r-(q.garden && low ? 2.2 : 0), z = q.z+Math.sin(a)*r*stride;
      const b=bed(x,z), f=FM.waterAt(x,z,W);
      if(W.k!=='sea'||!Number.isFinite(f)||!Number.isFinite(b))continue;
      const [wx,wz]=footToHarbor(x,z), size=MARINE_SCALE*((optics ? .57 : .48)+(i%4)*.06);
      const surface=seaY+waveHeight(wx,wz,waveT),top=surface-water.grid-water.slope*size*.64-.23-size*.19;
      let floor=Math.max(b,W.h);
      if (optics) {
        let valid=true;
        for(const [dx,dz] of edge) {
          const X=x+dx*size,Z=z+dz*size,Y=bed(X,Z);
          const wet=FM.waterAt(X,Z,W);
          if (!Number.isFinite(wet) || W.k!=='sea' || !Number.isFinite(Y)) {valid=false;break;}
          floor=Math.max(floor,Y,W.h);
        }
        if (!valid) continue;
      }
      for(const stem of info.anchors)if((stem.x-x)**2+(stem.z-z)**2<(stem.radius+size*.64)**2) floor=Math.max(floor,stem.top);
      floor+=.22+size*.14;
      if(top<floor)continue;
      const schoolDepth = q.garden ? .92 + .20*Math.sin(a*.5+waveT*.24) + (i%2)*.23
        : .71+.13*Math.sin(waveT*.8+i);
      const y=Math.max(floor,top-schoolDepth);
      const heading=Math.atan2(-Math.sin(a),Math.cos(a)*stride);
      dummy.position.set(x,y,z);
      dummy.rotation.set(0,heading,q.garden ? .10*Math.cos(a*2.0) : 0);
      dummy.scale.setScalar(size);dummy.updateMatrix();
      fish.userData.pose(n,i*1.9,8.3,.83,-.43,0,null,surface);
      fish.setMatrixAt(n,dummy.matrix);
      if (optics) {
        data[n*5]=wx;data[n*5+1]=y;data[n*5+2]=wz;
        data[n*5+3]=heading+rotationY;data[n*5+4]=size;
      }
      n++;
    }
    fish.count=n;fish.visible=n>0&&underwaterDraw;
    if(n)fish.userData.flush();
    if (optics) {
      const [hx,hz]=footToHarbor(q.x,q.z);
      setReefSchool(data,n,hx,hz);
    }
  };
}

// ---------- coastal clear-water marine life (visible through crystal-clear shallows) ----------
// Fixed swim lanes beside the quay, boardwalk and recovery ladders. Gill's
// designs are scenery here; fishing and catch rewards remain at the lagoon.
export const GILL_HARBOR_LANES = Object.freeze([
  [-150,66,3.2], [-98,66,3.2], [-46,66,3.2], [6,66,3.2], [58,66,3.2],
  [-255,22,4.0], [-195,22,4.0], [-135,23,4.0], [-78,22,4.0],
  [-118,40,3.2], [-180,52,3.2], [-7.5,17,3.2], [39.5,19,3.2],
  [98,45,3.4], [98,87,3.4], [117,87,3.4],
  [-224,-44,3.0,'cove'],
]);
export function createHarborGillShoals({footRoot,FM,low,footToHarbor,waveHeight,timeU,sharedSurfaceEye=null}) {
  if (!FM.CO?.t2w) return null;
  const lanes = GILL_HARBOR_LANES.map(([lx,lz,r,kind='sea'],i) => {
    const [x,z]=FM.CO.t2w(lx,lz);
    return {x,z,r,kind,i};
  });
  const maxFish=low?8:14, W={},viewerProbe={},dummy=new T.Object3D(),surfaceEye=sharedSurfaceEye||{value:-1};
  const water={};seaWildlifeEnvelope(low?'low':'high',water);
  const viewerSurface=waterSampler(waveHeight,water.cell);
  let mesh=null;
  function waterSite(x,z,kind) {
    const y=FM.waterAt(x,z,W);
    return W.k===kind&&Number.isFinite(y)&&Number.isFinite(W.h) ? y : null;
  }
  return function tick(cam,t,grid) {
    if(mesh){mesh.count=0;mesh.visible=false;}
    // The nearest *authored* lane is stable until the next dock section.
    // Nothing swims toward the camera and there is never more than one draw.
    let lane=null,best=24*24;
    for(const q of lanes){
      const d=(cam.x-q.x)**2+(cam.z-q.z)**2;
      if(d<best){lane=q;best=d;}
    }
    if(!lane||cam.y>18||cam.y< -10)return;
    if(!sharedSurfaceEye)surfaceEye.value=marineEyeDepth(cam,FM,footToHarbor,viewerSurface,t,viewerProbe);
    const {x:cx,z:cz,r,kind,i:site}=lane;
    let n=0;
    const shoalCount=maxFish-(site%4);
    for(let i=0;i<shoalCount;i++){
      const a=t*.43+site*.61-i*.23*MARINE_SCALE, radius=r+(i%3-1)*.34;
      const x=cx+Math.cos(a)*radius,z=cz+Math.sin(a)*radius*.69;
      let surface=waterSite(x,z,kind);
      if(surface===null)continue;
      const h=W.h, heading=Math.atan2(-Math.sin(a),Math.cos(a)*.69);
      let opticalSurface=surface;
      if(kind==='sea'){
        const [wx,wz]=footToHarbor(x,z);
        const swell=waveHeight(wx,wz,t);
        opticalSurface=surface+swell;
        surface+=swell-grid;
      }
      const desired=(kind==='cove'?.64:1.05)+(i%3)*.38+.12*Math.sin(t*1.4+i);
      const y=Math.max(h+.45,surface-desired);
      if(y>surface-.28||y<h+.31||Math.abs(cam.y-y)>13)continue;
      // Check nose and tail, so a saved bank edit cannot put fish in stone.
      const size=MARINE_SCALE*(.56+(i%4)*.082), dx=Math.sin(heading)*size*.6, dz=Math.cos(heading)*size*.6;
      if(waterSite(x+dx,z+dz,kind)===null||y<W.h+.25||
         waterSite(x-dx,z-dz,kind)===null||y<W.h+.25)continue;
      if(!mesh){
        mesh=swimMesh('snapper',low,maxFish,timeU,{balanced:!low,surfaceEye});
        mesh.name='harbor_gill_shoals';
        footRoot.add(mesh);
      }
      dummy.position.set(x,y,z);
      dummy.rotation.set(.05*Math.sin(t+i),heading,.07*Math.cos(a),'YXZ');
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      mesh.userData.pose(n,i*1.9,11.5,.77,.13,0,null,opticalSurface);
      mesh.setMatrixAt(n++,dummy.matrix);
    }
    if(mesh&&n){mesh.count=n;mesh.visible=true;mesh.userData.flush();}
  };
}

export function createCoastalMarineLife({ footRoot, FM, quality, footToHarbor, waveHeight, clock }) {
  if (!footRoot || !FM?.waterAt || !FM?.TERRAIN || !FM.CO?.COAST_ON ||
      (typeof location !== 'undefined' && new URLSearchParams(location.search).get('marinelife') === '0')) return null;
  const low = quality === 'low', ultra = quality === 'ultra';
  const seaY = FM.FOOT_SWIM.seaY;
  const fishCount = low ? 18 : ultra ? 58 : 40;
  const rayCount = low ? 2 : ultra ? 8 : 5;
  const turtleCount = low ? 1 : ultra ? 5 : 3;
  const schoolCount = low ? 3 : ultra ? 6 : 5;
  const shadowCap = low ? 0 : rayCount + turtleCount + schoolCount * 2;
  const timeU = { value: 0 },surfaceEye={value:-1};
  const tickGill = createHarborGillShoals({footRoot,FM,low,footToHarbor,waveHeight,timeU,sharedSurfaceEye:surfaceEye});

  const fishMesh = swimMesh('fish',low,fishCount,timeU,{balanced:true,surfaceEye});
  fishMesh.name = 'coastal_tropical_fish'; fishMesh.frustumCulled = false; fishMesh.visible = false;
  fishMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);

  let shadowMesh = null;
  if (shadowCap > 0) {
    const sg = new T.CircleGeometry(0.55, 8);
    sg.rotateX(-Math.PI / 2);
    const sm = new T.MeshBasicMaterial({ color: 0x041a22, transparent: true, opacity: 0.34, depthWrite: false });
    shadowMesh = new T.InstancedMesh(sg, sm, shadowCap);
    shadowMesh.name = 'coastal_marine_shadows'; shadowMesh.frustumCulled = false; shadowMesh.visible = false;
    shadowMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    shadowMesh.renderOrder = 1;
    footRoot.add(shadowMesh);
  }
  footRoot.add(fishMesh);

  // Pre-allocated anchor slots (no per-frame allocations)
  const MAX_ANCHORS = 14;
  const anchorsX = new Float32Array(MAX_ANCHORS);
  const anchorsZ = new Float32Array(MAX_ANCHORS);
  let anchorCount = 0, lastScanX = Infinity, lastScanZ = Infinity, nextScan = -Infinity, lastTick = -Infinity;
  const W = {},viewerProbe={},water = { slope: 0, grid: 0 }, dummy = new T.Object3D();

  seaWildlifeEnvelope(quality, water);
  const viewerSurface=waterSampler(waveHeight,water.cell);
  const wildlife=coastalSwimmers({ footRoot, FM, footToHarbor, waveHeight, water, low, balanced:!low&&!ultra,
    rayCount, turtleCount, anchorsX, anchorsZ, shadowMesh });

  function hideAll() {
    wildlife.hide();
    fishMesh.visible = false; fishMesh.count = 0;
    if (shadowMesh) shadowMesh.visible = false;
  }

  // Start with the visible shelf, then fill from the perimeter. Cache this
  // order so a player at the edge of the reef still sees animals up close.
  const offsets=[],step=9,range=low?36:45;
  for(let dz=-range;dz<=range;dz+=step)for(let dx=-range;dx<=range;dx+=step){
    const d=dx*dx+dz*dz;
    if(d>=36&&d<=range*range)offsets.push({dx,dz,d});
  }
  offsets.sort((a,b)=>a.d-b.d);
  function scanAnchors(cx, cz) {
    anchorCount = 0;
    for (const {dx,dz} of offsets) {
      const x = Math.round((cx + dx) / step) * step;
      const z = Math.round((cz + dz) / step) * step;
      const f = FM.waterAt(x, z, W);
      if (W.k !== 'sea' || !Number.isFinite(f)) continue;
      const depth = seaY - W.h;
      if (depth < 1.15 || depth > 8.6) continue;
      let tooClose = false;
      for (let k = 0; k < anchorCount; k++) {
        const ex = anchorsX[k] - x, ez = anchorsZ[k] - z;
        if (ex * ex + ez * ez < 121) { tooClose = true; break; }
      }
      if (tooClose) continue;
      anchorsX[anchorCount] = x; anchorsZ[anchorCount] = z;
      if (++anchorCount === MAX_ANCHORS) break;
    }
  }

  return function update(cam, t) {
    if (!cam || !Number.isFinite(t) || (t >= lastTick && t - lastTick < 1 / 30 - 1e-6)) return;
    lastTick = t;
    const waveT = clock?.value ?? t;
    timeU.value = waveT;
    seaWildlifeEnvelope(quality, water);
    surfaceEye.value=marineEyeDepth(cam,FM,footToHarbor,viewerSurface,waveT,viewerProbe);
    tickGill?.(cam, waveT, water.grid);
    if (cam.y > 32 || cam.y < -18) { hideAll(); return; }
    const moved2 = (cam.x - lastScanX) ** 2 + (cam.z - lastScanZ) ** 2;
    if (moved2 > 360 || t >= nextScan || t < nextScan - 5) {
      lastScanX = cam.x; lastScanZ = cam.z; nextScan = t + 1.8;
      scanAnchors(cam.x, cam.z);
    }
    if (anchorCount === 0) { hideAll(); return; }

    let shN = 0;

    // 1. Tropical fish schools cruising in organic figure-8 / elliptical ribbons
    let fN = 0;
    const activeSchools = Math.min(schoolCount, anchorCount);
    const perSchool = Math.max(1, Math.floor(fishCount / Math.max(1, activeSchools)));
    for (let s = 0; s < activeSchools && fN < fishCount; s++) {
      const ax = anchorsX[s], az = anchorsZ[s];
      const leadAngle = waveT * (0.34 + (s % 3) * 0.06) + s * 1.9;
      const rad = 3.2 + (s % 3) * 1.1;
      for (let j = 0; j < perSchool + (s%3-1)*2 && fN < fishCount; j++) {
        const lag = j * 0.14 * MARINE_SCALE;
        const a = leadAngle - lag;
        const lane = ((j % 3) - 1) * 0.55;
        const r = rad + lane + 0.35 * Math.sin(waveT * 0.7 + j * 1.3 + s);
        const x = ax + Math.cos(a) * r;
        const z = az + Math.sin(a) * r * 0.72;
        const f = FM.waterAt(x, z, W);
        if (W.k !== 'sea' || !Number.isFinite(f)) continue;
        const [wx, wz] = footToHarbor(x, z);
        const size = MARINE_SCALE * (0.69 + (j % 4) * 0.095);
        const heading = Math.atan2(-Math.sin(a), Math.cos(a) * 0.72);
        const dx=Math.sin(heading)*size*.65,dz=Math.cos(heading)*size*.65;
        // Validate body ends for larger fish and skip if they leave the water.
        const centerBed=W.h;let bed=centerBed;
        if(!Number.isFinite(FM.waterAt(x+dx,z+dz,W))||W.k!=='sea'||!Number.isFinite(W.h))continue;
        bed=Math.max(bed,W.h);
        if(!Number.isFinite(FM.waterAt(x-dx,z-dz,W))||W.k!=='sea'||!Number.isFinite(W.h))continue;
        bed=Math.max(bed,W.h);
        const surface = seaY + waveHeight(wx, wz, waveT),top = surface - water.grid - size*.43;
        const floor = bed + size*.42+.12;
        if (top <= floor) continue;
        const midY = floor + (top - floor) * ((s%3===0?.77:s%3===1?.46:.17) + 0.09 * Math.sin(waveT * 0.9 + j * 0.8 + s));
        const y = Math.max(floor, Math.min(top, midY));
        dummy.position.set(x, y, z);
        dummy.rotation.set(0.06 * Math.cos(waveT * 1.1 + j), heading, 0.08 * Math.sin(a));
        dummy.scale.setScalar(size);
        dummy.updateMatrix();
        fishMesh.userData.pose(fN, s * 1.42 + j * 1.7, 9.5, .85, -.37,0,null,surface);
        fishMesh.setMatrixAt(fN++, dummy.matrix);
        // Drop a soft seabed shadow under the lead fish of each school
        if (shadowMesh && j < 2 && shN < shadowCap) {
          const hAbove = Math.max(0.2, y - centerBed);
          dummy.position.set(x + 0.12 * hAbove, centerBed + 0.08, z + 0.10 * hAbove);
          dummy.rotation.set(0, heading, 0);
          dummy.scale.set(0.75 * MARINE_SCALE + hAbove * 0.08, 1, 1.35 * MARINE_SCALE + hAbove * 0.10);
          dummy.updateMatrix();
          shadowMesh.setMatrixAt(shN++, dummy.matrix);
        }
      }
    }
    fishMesh.count = fN; fishMesh.visible = fN > 0;
    if (fN) fishMesh.userData.flush();

    shN = wildlife.tick(cam, waveT, anchorCount, shN);

    if (shadowMesh) {
      shadowMesh.count = shN; shadowMesh.visible = shN > 0;
      if (shN) shadowMesh.instanceMatrix.needsUpdate = true;
    }
  };
}
