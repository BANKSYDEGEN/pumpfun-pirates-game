// Local cosmetic shore roster: keep each existing actor on the captain's
// actual wet trail and authored recovery ladder. No spawn, warp or path search.
import { LADDER, climbPath, rideTime, inWaterAt } from '../dock/ladders.js';
import { dryDockSupport } from './dockFollowerFooting.js';

const gap=(x,z,a,b)=>Math.hypot(x-a,z-b);
const pointGap=(x,z,ax,az,bx,bz)=>{
  const dx=bx-ax,dz=bz-az,d=dx*dx+dz*dz,t=d?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/d)):0;
  return gap(x,z,ax+dx*t,az+dz*t);
};

// Only real, supported deck-side slots. Never choose the captain's body or
// another landed actor's body, nor force an unsupported/blocked lip route.
export function recoveryLanding(world,L,captain,other=[]){
  const ix=-L.outX,iz=-L.outZ,sx=L.outZ,sz=-L.outX;
  const avoid=[captain,...other].filter(c=>c&&Math.abs(c.y-L.yTop)<1.2);
  for(const [a,b] of [[.75,.95],[.75,-.95],[1.35,1.35],[1.35,-1.35],[1.65,0],[2.1,1.2],[2.1,-1.2],[.45,1.8],[.45,-1.8]]){
    const x=L.landX+ix*a+sx*b,z=L.landZ+iz*a+sz*b;
    if(avoid.some(c=>pointGap(c.x,c.z,L.faceX,L.faceZ,x,z)<.66||gap(c.x,c.z,x,z)<.82))continue;
    let valid=true,px=L.landX,pz=L.landZ;
    world.layer?.(L.yTop);
    try {
      const n=Math.ceil(gap(x,z,px,pz)/.23);
      for(let k=1;k<=n;k++){const qx=L.landX+(x-L.landX)*k/n,qz=L.landZ+(z-L.landZ)*k/n;
        if(world.blocked(qx,qz,px,pz)||!dryDockSupport(world,qx,qz,L.yTop)){valid=false;break;}
        px=qx;pz=qz;
      }
    }finally{world.layer?.(null);}
    if(valid)return {x,z};
  }
  return null;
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
export function recoveryRide(L,c,spot){
  return {path:{...L,landX:spot.x,landZ:spot.z},from:{x:c.x,y:c.y,z:c.z},t:0,T:rideTime(L.yTop-c.y),p:{}};
}
export function stepRecoveryRide(ride,dt){
  ride.t=Math.min(ride.T,ride.t+Math.min(.1,Math.max(0,dt)));
  const k=ride.t/ride.T;
  return {k,...climbPath(ride.path,ride.from.x,ride.from.y,ride.from.z,k,ride.p)};
}
