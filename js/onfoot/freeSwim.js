// Local exploration, not the salvage ride: no claims, damage, breath clock or changes to water levels.
import { FOOT_SWIM } from '../island/coast.js';
export const DIVE_LOOK_LIMIT=1.35;
const MIN_DEPTH=1.96, EYE_UNDER=1.82, BED_GAP=.14, MAX_DEPTH=22, MAX_SCUBA_DEPTH=70;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const toward=(v,target,delta)=>v+clamp(target-v,-delta,delta);
const key=(k,a,b)=>Number(!!(k[a]||k[b]));
export const FREE_SWIM_ON=!(typeof location!=='undefined'&&/[?&]freeswim=0(?:&|$)/.test(location.search));
export function createFreeSwim({ w, world, camera, low, swimSpeed, swimMultiplier = () => 1, canExplore = () => true, canDeepDive = () => false }) {
  const a={water:0,bed:0}, trial={water:0,bed:0}, path={water:0,bed:0}, current={x:0,z:0};
  let depth=0,target=0,surfacing=false,overhead=false,priorMul=1,manualDeep=false,forcedRise=false;
  const solid=(x,y,z,eye=false)=>!!world.diveBlocked?.(x,y,z,eye);
  function reset() {
    w.freeSwimming=false;depth=0;target=0;surfacing=false;overhead=false;priorMul=1;manualDeep=false;forcedRise=false;
  }
  function waterCell(x,z,out) {
    const water=world.water?.(x,z);
    if(!Number.isFinite(water))return false;
    // The dock sets this only for server-confirmed equipped scuba in sea water.
    const bed=world.ground(x,z);
    if(!Number.isFinite(bed))return false;
    out.water=water;out.bed=bed;out.deep=water-bed>MAX_DEPTH&&canDeepDive(x,z)===true;return true;
  }
  function canEnter() {
    if(!FREE_SWIM_ON||!canExplore(w.x,w.z)||!w.active||!w.body.swim||w.air||w.body.climb||w.ride||w.rest||w.freeSwimming||w.carryK||w.camHook)return false;
    world.layer?.(w.y);
    try { return waterCell(w.x,w.z,a)&&a.water-a.bed>=MIN_DEPTH&&!world.blocked(w.x,w.z); }
    finally{world.layer?.(null);}
  }
  function enter() {
    if(!canEnter())return false;
    depth=clamp(a.water-w.y,FOOT_SWIM.float,Math.min(a.deep?MAX_SCUBA_DEPTH:MAX_DEPTH,a.water-a.bed-BED_GAP));
    target=2.65;surfacing=false;w.freeSwimming=true;w.jumpQ=false;w.surge=0;w.sk=1;
    return true;
  }
  function rise() {
    if(!w.freeSwimming)return false;
    surfacing=true;manualDeep=false;target=FOOT_SWIM.float;return true;
  }
  function diveDeeper() {
    if(!w.freeSwimming||forcedRise||!canExplore(w.x,w.z))return false;
    world.layer?.(w.y);
    try{if(!waterCell(w.x,w.z,a))return false;}finally{world.layer?.(null);}
    surfacing=false;manualDeep=true;target=Math.min(a.deep?MAX_SCUBA_DEPTH:MAX_DEPTH,Math.max(EYE_UNDER,depth)+1.65);return true;
  }
  function swimStep(dt) {
    if(!w.freeSwimming)return false;
    dt=clamp(dt,0,.12);
    world.layer?.(w.y);
    try {
      if(!waterCell(w.x,w.z,a)||a.water-a.bed<MIN_DEPTH||world.blocked(w.x,w.z)){
        reset();return 'surface'; // shore edits / low swell / teleports recover through the usual walker
      }
      const allowed=canExplore(w.x,w.z);
      if(!a.deep&&depth>MAX_DEPTH+.001){forcedRise=true;rise();}
      if(w.jumpQ||!allowed){w.jumpQ=false;rise();}
      const K=w.keys,J=w.joy;
      const joy=J?.on&&Math.hypot(J.x,J.y)>.12;
      const f=joy?-J.y:key(K,'KeyW','ArrowUp')-key(K,'KeyS','ArrowDown');
      const s=joy?J.x:key(K,'KeyD','ArrowRight')-key(K,'KeyA','ArrowLeft');
      const mag=Math.hypot(f,s),cx=Math.sin(w.camYaw),cz=Math.cos(w.camYaw);
      const mul=clamp(Number(swimMultiplier())||1,1,5);
      if(mul<priorMul)w.speed=Math.min(w.speed,swimSpeed*mul);priorMul=mul;
      w.speed=toward(w.speed,mag>.09?Math.min(1,mag)*swimSpeed*mul:0,dt*9*mul);
      const move=mag>.09&&w.speed>.02;
      // Positive camera pitch looks down. Only forward/back adds depth; pure
      // strafing remains level. Manual Surface/Dive Deeper owns vertical motion
      // until its step settles, including when swimming under a pier.
      const pitch=clamp(w.pitch||0,-DIVE_LOOK_LIMIT,DIVE_LOOK_LIMIT);
      const tilt=allowed&&move&&!surfacing&&!manualDeep ? f*Math.sin(pitch)/mag : 0;
      const steer=Math.abs(tilt)>.055;
      const forward=steer?f*Math.cos(pitch):f;
      const tx=move?(cx*forward-cz*s)/mag:0,tz=move?(cz*forward+cx*s)/mag:0;
      current.x=current.z=0;
      if (allowed&&world.current) {
        world.current(w.x,w.z,w.y,current);
        world.layer?.(w.y);
      }
      // Existing river current is an environmental drift, not added stroke speed; sweep the
      // combined motion through the same depth/bed/collider checks, even while treading.
      const dx=allowed?(tx*w.speed+current.x)*dt:0,dz=allowed?(tz*w.speed+current.z)*dt:0;
      const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.2)),sx=dx/n,sz=dz/n;
      if(Math.abs(dx)+Math.abs(dz)>.0001){
        let moves=0;
        const tryMove=(x,z)=>{
          if(!canExplore(x,z)||!waterCell(x,z,trial)||Math.abs(trial.water-a.water)>.42||trial.water-trial.bed<MIN_DEPTH||
             trial.bed+BED_GAP>w.y+.15||world.blocked(x,z)||solid(x,w.y,z))return false;
          w.x=x;w.z=z;a.water=trial.water;a.bed=trial.bed;a.deep=trial.deep;return true;
        };
        for(let i=0;i<n;i++){
          if(tryMove(w.x+sx,w.z+sz)
            ||(Math.abs(sx)>.0001&&tryMove(w.x+sx,w.z))
            ||(Math.abs(sz)>.0001&&tryMove(w.x,w.z+sz)))moves++;
          else break;
        }
        if(move) {
          const yaw=Math.atan2(tx,tz);
          w.yaw+=Math.atan2(Math.sin(yaw-w.yaw),Math.cos(yaw-w.yaw))*Math.min(1,dt*12);
          if(!moves)w.speed*=.55;
        }
      }
      const bottom=a.water-a.bed-BED_GAP;
      if(!a.deep&&depth>MAX_DEPTH+.001){forcedRise=true;rise();}
      // Losing kit at depth must not teleport the diver. Keep the current depth
      // as a temporary upper bound and surface at the existing ascent rate.
      const maxDepth=Math.min(bottom,forcedRise?Math.max(MAX_DEPTH,depth):a.deep?MAX_SCUBA_DEPTH:MAX_DEPTH);
      const minDepth=FOOT_SWIM.float;
      const limit=clamp(target,minDepth,maxDepth);
      depth=steer&&!forcedRise?clamp(depth+tilt*w.speed*dt,minDepth,maxDepth)
        :toward(depth,limit,(surfacing?3.4:2.45)*dt*mul);
      depth=Math.min(maxDepth,depth);
      // The roof is a volume above the diver, never a fake rise in the seabed.
      // Check vertical substeps too, including swell displacement and camera motion.
      const wantY=Math.max(a.bed+BED_GAP,a.water-depth),delta=wantY-w.y;
      const steps=Math.max(1,Math.ceil(Math.abs(delta)/.12));
      let nextY=w.y;overhead=false;
      for(let j=1;j<=steps;j++){
        const y=w.y+delta*j/steps;
        if(solid(w.x,y,w.z)){overhead=delta>0;break}
        nextY=y;
      }
      w.y=nextY;depth=a.water-nextY;w.body.surf=a.water;
      if((steer&&!forcedRise)||manualDeep&&(nextY!==wantY||Math.abs(depth-limit)<.002)){
        // Hold the depth actually reached, not an unfulfilled look/bed target.
        target=depth;manualDeep=false;
      }
      if((surfacing||steer&&tilt<0)&&depth<=FOOT_SWIM.float+.018){ reset();return 'surface'; }
      return 'swim';
    } finally {world.layer?.(null);}
  }
  function view() {
    if(!w.freeSwimming||!camera)return;
    world.layer?.(w.y);
    try {
      if(!waterCell(w.x,w.z,a))return;
      // Keep the complete camera segment inside water, clear of the bed and existing solid props.
      // Shorten the boom at walls / banks rather than lifting the lens above them.
      const ax=w.x,az=w.z, eye=clamp(w.y+.89,a.bed+.26,a.water-.17);
      const heading=w.camYaw, dx=Math.sin(heading),dz=Math.cos(heading), n=low?8:12;
      const pitch=clamp(w.pitch||0,-DIVE_LOOK_LIMIT,DIVE_LOOK_LIMIT), cp=Math.cos(pitch), len=clamp(w.dist*.37,1.55,3.1);
      let bx=ax,bz=az,cy=eye;
      for(let i=1;i<=n;i++){
        const r=len*i/n, x=ax-dx*r*cp,z=az-dz*r*cp,y=eye+Math.sin(pitch)*r;
        if(!canExplore(x,z)||!waterCell(x,z,path)||world.blocked(x,z)||y<path.bed+.20||y>path.water-.13||solid(x,y,z,true))break;
        bx=x;bz=z;cy=y;
      }
      camera.position.set(bx,cy,bz);
      // Point along the same yaw/pitch as the swim command, even if a
      // tight under-deck channel shortens the camera boom.
      camera.lookAt(bx+dx*cp,cy-Math.sin(pitch),bz+dz*cp);
    } finally{world.layer?.(null);}
  }
  function prompts() {
    if (!w.freeSwimming) return null;
    return {a:{label:surfacing?(overhead?'SWIM OUT TO SURFACE':'SURFACING…'):'SURFACE',key:'E',primary:true,fn:rise},
      b:!forcedRise&&canExplore(w.x,w.z)?{label:'DIVE DEEPER',key:'Q',fn:diveDeeper}:null};
  }
  return {canEnter,enter,rise,diveDeeper,reset,swimStep,view,prompts,get active(){return !!w.freeSwimming;},get depth(){return depth;},get rising(){return surfacing;}};
}
