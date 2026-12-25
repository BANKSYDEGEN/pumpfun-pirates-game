// Local cosmetic shore roster: keep each existing actor on the captain's
// actual wet trail and authored recovery ladder. No spawn, warp or path search.
import { LADDER, climbPath, rideTime, inWaterAt } from '../dock/ladders.js';
import { dryDockSupport } from './dockFollowerFooting.js';

// Initial broader rollout is restricted to surveyed and natively replayed
// Harbor Quay town-frame authored plaza kinds. Crimson East reuses jetty
// kind names in the foot frame; do not admit those. Crimson berth/cove/lagoon/manual/dry
// ladders, including outside-harbor combat routes, retain old behavior.
const HARBOR_RECOVERY_KINDS=new Set(['mole','boardwalk','jetty_end','jetty_side']);
const HARBOR_BERTHS=new Set(['B1','B2','B3','B4','B5','B6','B7','B8','B9','B10']);
export function harborRecoveryLadder(L){
  if(!L?.upOnly||!L.climbable)return false;
  if(L.frame==='town')return HARBOR_RECOVERY_KINDS.has(L.kind);
  // Harbor and remote Crimson berth-recovery records share kind/frame.
  // Admit only surveyed Harbor B1–B10, matching both berth and exact ID.
  return L.frame==='harbor'&&L.kind==='berth_recovery'&&HARBOR_BERTHS.has(L.berth)&&L.id==='berth_recovery_'+L.berth;
}
const gap=(x,z,a,b)=>Math.hypot(x-a,z-b);
const pointGap=(x,z,ax,az,bx,bz)=>{
  const dx=bx-ax,dz=bz-az,d=dx*dx+dz*dz,t=d?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/d)):0;
  return gap(x,z,ax+dx*t,az+dz*t);
};

// Only real, supported deck-side slots. Never choose the captain's body or
// another landed actor's body, nor force an unsupported/blocked lip route.
export function recoveryLanding(world,L,captain,other=[],search=null,preferred=null){
  const ix=-L.outX,iz=-L.outZ,sx=L.outZ,sz=-L.outX;
  const avoid=[captain,...other].filter(c=>c&&Math.abs(c.y-L.yTop)<1.2);
  const supported=(x,z)=>{
    const d=world.deckAt?.(x,z);
    if(Number.isFinite(d)&&Math.abs(d-L.yTop)<.16)return true;
    const g=world.groundAtHeight?.(x,z,L.yTop),h=world.waterAtHeight?.(x,z,L.yTop);
    return Number.isFinite(g)&&Math.abs(g-L.yTop)<.16&&(!Number.isFinite(h)||h-g<.13);
  };
  // First travel only along the actual authored player lip (face→land).
  // Turning early could cross a jetty rail/boardwalk post. A lateral turn
  // is permitted only at a clear point already supported on the dry deck.
  const fractions=[.45,.53,.61,.69,.77,.85,.93,1];
  const offsets=[[1.35,1.35],[1.35,-1.35],[.75,.95],[.75,-.95],[2.1,1.2],[2.1,-1.2],[2.4,2.0],[2.4,-2.0],[1.65,0],[.45,1.8],[.45,-1.8],[3,0],[2.6,1.4],[2.6,-1.4],[0,2.6],[0,-2.6]];
  const pivotClear=(x,z)=>supported(x,z)&&!world.blocked(x,z)&&!avoid.some(c=>pointGap(c.x,c.z,L.faceX,L.faceZ,x,z)<.64);
  const routeClear=(px,pz,x,z)=>{
    if(avoid.some(c=>pointGap(c.x,c.z,px,pz,x,z)<.66||gap(c.x,c.z,x,z)<.82))return false;
    let fx=px,fz=pz;
    const n=Math.max(1,Math.ceil(gap(x,z,px,pz)/.08));
    for(let k=1;k<=n;k++){const qx=px+(x-px)*k/n,qz=pz+(z-pz)*k/n;
      if(world.blocked(qx,qz,fx,fz)||!supported(qx,qz))return false;
      fx=qx;fz=qz;
    }
    return true;
  };
  // At runtime try only two sweep candidates per update, retaining position
  // in a fixed 8×16 list. A crowd cannot trigger a nav search or scene walk.
  // Survey/test callers can inspect the entire bounded list synchronously.
  const budget=search?2:Infinity;let probes=0;
  const finish=q=>{if(search)search.next=0;return q;};
  world.layer?.(L.yTop);
  try{
    if(preferred){
      const {x,z,pivotX:px,pivotZ:pz}=preferred;
      if(pivotClear(px,pz)){probes++;if(routeClear(px,pz,x,z))return finish(preferred);}
    }
    let last=-1,px=0,pz=0,ok=false;
    for(let n=search?.next??0;n<fractions.length*offsets.length;n++){
      const i=Math.floor(n/offsets.length),j=n%offsets.length;
      if(i!==last){
        last=i;const f=fractions[i];px=L.faceX+(L.landX-L.faceX)*f;pz=L.faceZ+(L.landZ-L.faceZ)*f;ok=pivotClear(px,pz);
      }
      if(!ok){n=(i+1)*offsets.length-1;continue;}
      const [a,b]=offsets[j],x=L.landX+ix*a+sx*b,z=L.landZ+iz*a+sz*b;
      if(avoid.some(c=>pointGap(c.x,c.z,px,pz,x,z)<.66||gap(c.x,c.z,x,z)<.82))continue;
      if(probes>=budget){if(search)search.next=n;return null;}
      probes++;
      if(routeClear(px,pz,x,z))return finish({x,z,pivotX:px,pivotZ:pz});
    }
  }finally{world.layer?.(null);}
  return finish(null);
}

// Captured once at the captain's real ladder contact. Bounded original trail,
// ordered in travel direction. Only water/low support points are relevant.
export function recoveryTrail(world,L,trail){
  const y=L.yTop-1.5,wet=[];
  for(let i=trail.length-1;i>=0;i--){
    const [x,z]=trail[i],g=world.groundAtHeight?.(x,z,y),h=world.waterAtHeight?.(x,z,y);
    if(Number.isFinite(g)&&Number.isFinite(h)&&h-g>.13)wet.push([x,z]);
  }
  return wet;
}
export function recoveryTarget(path,state,c,L){
  if(state.cursor<0){
    let best=Infinity;state.cursor=path.length;
    for(let j=0;j<path.length;j++){const d=gap(c.x,c.z,...path[j]);if(d<best){best=d;state.cursor=j;}}
  }
  while(state.cursor<path.length&&gap(c.x,c.z,...path[state.cursor])<.85)state.cursor++;
  return path[state.cursor]||[L.grabX,L.grabZ];
}
export function recoveryContact(world,L,c){
  return gap(c.x,c.z,L.grabX,L.grabZ)<=LADDER.grabR&&inWaterAt(L,c.body,c.y,world.waterAtHeight?.(c.x,c.z,c.y)??world.water?.(c.x,c.z));
}
// The captain/another landed actor may move while we are on the rungs.
 // During the lip traverse, pause forward progress rather than cross a body.
export function recoveryProgressClear(c,p,L,other){
  if(p.y<L.yTop-.65)return true;
  return other.every(q=>{
    if(!q||Math.abs(q.y-p.y)>1.12)return true;
    const old=gap(c.x,c.z,q.x,q.z),next=gap(p.x,p.z,q.x,q.z);
    if(old<.60)return next>old+1e-7;
    return pointGap(q.x,q.z,c.x,c.z,p.x,p.z)>=.60-1e-7;
  });
}
export function setRecoveryRideLanding(ride,spot){
  ride.spot={...spot};
  ride.a=gap(ride.path.faceX,ride.path.faceZ,spot.pivotX,spot.pivotZ);
  ride.b=gap(spot.pivotX,spot.pivotZ,spot.x,spot.z);
  // Preserve the rung cadence. Longer dry moves over the top get time to
  // walk rather than slide/teleport, capped by ordinary walking speed.
  ride.overT=Math.max(ride.baseT*.28,(ride.a+ride.b)/2.4);
  ride.T=ride.upT+ride.overT;
}
export function recoveryRide(L,c,spot){
  const T=rideTime(L.yTop-c.y),ride={path:L,from:{x:c.x,y:c.y,z:c.z},t:0,baseT:T,upT:T*.72,p:{}};
  setRecoveryRideLanding(ride,spot);return ride;
}
export function stepRecoveryRide(ride,dt){
  ride.t=Math.min(ride.T,ride.t+Math.min(.1,Math.max(0,dt)));
  const v=ride.t>=ride.T?1:ride.t<=ride.upT?0:Math.min(1,(ride.t-ride.upT)/ride.overT);
  const k=ride.t<=ride.upT?.72*ride.t/ride.upT:.72+.28*v;
  const p=climbPath(ride.path,ride.from.x,ride.from.y,ride.from.z,k,ride.p);
  if(k>.72){
    const length=v*v*(3-2*v)*(ride.a+ride.b),s=ride.spot;
    if(length<=ride.a){const f=length/Math.max(1e-6,ride.a);p.x=ride.path.faceX+(s.pivotX-ride.path.faceX)*f;p.z=ride.path.faceZ+(s.pivotZ-ride.path.faceZ)*f;}
    else{const f=Math.min(1,(length-ride.a)/Math.max(1e-6,ride.b));p.x=s.pivotX+(s.x-s.pivotX)*f;p.z=s.pivotZ+(s.z-s.pivotZ)*f;}
    if(v>=1){p.x=s.x;p.z=s.z;p.y=ride.path.yTop;}
  }
  return {k,...p};
}
