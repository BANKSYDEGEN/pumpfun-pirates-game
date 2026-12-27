// Camera-only swept wall clearance. Never changes the capsule, collision
// registry, interacting feet or visibility of any building.
import {CASINO_Y,CASINO_HALL} from '../island/casinoData.js';
import {WALLS,TOP} from '../island/casinoClub.js';
import {w2t} from '../island/coast.js';
const M=.28, eps=1e-7;
function axis(origin,delta,lo,hi,interval){
  if(Math.abs(delta)<eps)return origin>=lo&&origin<=hi;
  let a=(lo-origin)/delta,b=(hi-origin)/delta;if(a>b){const t=a;a=b;b=t;}
  interval[0]=Math.max(interval[0],a);interval[1]=Math.min(interval[1],b);
  return interval[0]<=interval[1];
}
function fraction(a,h,b,x,y,z,lo,hi,bot,top,near,far){
  const q=[0,1],dx=x-a,dy=y-h,dz=z-b;
  // If a pivot is already inside an expanded safety margin (e.g. arriving
  // through a portal), permit escape toward the free side, not movement
  // deeper into the solid. Body clearance normally keeps it outside.
  if(a>=lo-M&&a<=hi+M&&h>=bot-M&&h<=top+M&&b>=near-M&&b<=far+M){
    const inside=(a>=lo&&a<=hi&&h>=bot&&h<=top&&b>=near&&b<=far);
    if(!inside){
      if(a<lo&&dx<=0||a>hi&&dx>=0||h<bot&&dy<=0||h>top&&dy>=0||b<near&&dz<=0||b>far&&dz>=0)return 1;
    }
    return 0;
  }
  return axis(a,dx,lo-M,hi+M,q)&&axis(h,dy,bot-M,top+M,q)&&axis(b,dz,near-M,far+M,q)?q[0]:1;
}
function makeBox(cx,cz,width,depth,y0,y1){return [cx-width/2,cx+width/2,y0,y1,cz-depth/2,cz+depth/2];}
// We use the actual loaded GLB shell dimensions and the exact replacement
// wall coordinates of openClub(). Ignore furniture/counters and the open
// balcony rail; only opaque structural walls, arch heads and roof slabs.
export function casinoCameraBoxes(K){
  if(!K?.lods?.length||!Number.isFinite(K.footprint?.ceil))return [];
  const H=K.footprint.ceil, W=K.wing?.ceil, result=[];
  const wall=(q,top)=>result.push(makeBox(q[1],q[2],q[3],q[4],0,top));
  for(const q of K.colliders){
    if(q[0]!=='b')continue;
    if((Math.abs(q[1])===8.075&&q[3]===.65)||(Math.abs(q[2]-6.9)<eps&&q[3]===6)||
       (Math.abs(q[2]-7.4)<eps&&q[3]===.92)||(Math.abs(q[2]+6.95)<eps&&q[3]===2.45))wall(q,H);
    else if(W&&((Math.abs(q[1])===7.725&&q[3]===.65)||(Math.abs(q[2]+33.2)<eps&&q[3]===16.1)))wall(q,W);
  }
  // Door headers exist above their clear openings, never across the floor.
  result.push(makeBox(0,6.9,4.8,.8,K.footprint.archH,H));
  if(W&&!K.club)result.push(makeBox(0,-6.95,12,.7,4.4,H));
  result.push(makeBox(0,0,16.7,14.5,H,H+.25));
  if(W)result.push(makeBox(0,-20.375,16,26.25,W,W+.25));
  if(K.club){
    for(const [l,r,b,f] of WALLS)result.push([l,r,0,TOP,b,f]);
    result.push([-31.8,-8.35,TOP,TOP+.25,-8.1,7.25],[-20.55,-8,TOP,TOP+.25,-22.4,-8.1]);
  }
  return result;
}
export function createIndoorWalls({toF,kit}){
  let oldKit=null,oldCols=null,oldCount=0,oldClub=false,oldHall=0,oldWing=0,boxes=[];
  function currentBoxes(){
    const K=kit(),cols=K?.colliders,count=cols?.length||0,club=!!K?.club,
      hall=K?.footprint?.ceil,wing=K?.wing?.ceil;
    // openClub changes the structural arrays before the kit resolves. Also
    // invalidate on swapped arrays/length or ceiling state, while later
    // lazy decor and table-kit updates do not rebuild this camera shell.
    if(K!==oldKit||cols!==oldCols||count!==oldCount||club!==oldClub||hall!==oldHall||wing!==oldWing){
      oldKit=K;oldCols=cols;oldCount=count;oldClub=club;oldHall=hall;oldWing=wing;
      boxes=casinoCameraBoxes(K);
    }
    return boxes;
  }
  function clipIndoor(out,hx,hy,hz){
    const [fx,fz]=toF(hx,hz), [lx,lz]=w2t(fx,fz);
    if(lx>0&&lx<70&&lz< -25&&lz> -95&&kit()){
      currentBoxes();
      if(boxes.length){
        const [tx,tz]=w2t(...toF(out.x,out.z)), a=lz-CASINO_HALL.lz,b=CASINO_HALL.lx-lx,x=tz-CASINO_HALL.lz,z=CASINO_HALL.lx-tx;
        let t=1;
        for(const q of boxes){t=Math.min(t,fraction(a,hy-CASINO_Y,b,x,out.y-CASINO_Y,z,...q));}
        if(t<1)out.set(hx+(out.x-hx)*t,hy+(out.y-hy)*t,hz+(out.z-hz)*t);
      }
    }
    return out;
  }
  // The normal 0.5m orbit near plane is wider than a player's body clearance
  // at a glancing wall. Shrink only for a camera actually close to one of
  // these opaque surfaces; the view owner restores the original lens after
  // drawing. In particular, never change an exterior/tavern/ship/cave lens.
  clipIndoor.near=(camera)=>{
    const {x,y,z}=camera.position,[lx,lz]=w2t(...toF(x,z));
    const original=camera.near;
    const tangent=Math.tan(camera.fov*Math.PI/360)/camera.zoom;
    const support=Math.hypot(1,tangent,tangent*camera.aspect);
    let clearance=Infinity;
    if(lx>0&&lx<70&&lz< -25&&lz> -95&&kit()){
      const a=lz-CASINO_HALL.lz,b=CASINO_HALL.lx-lx,h=y-CASINO_Y;
      for(const q of currentBoxes())clearance=Math.min(clearance,Math.hypot(
        Math.max(q[0]-a,a-q[1],0),Math.max(q[2]-h,h-q[3],0),Math.max(q[4]-b,b-q[5],0)));
    }
    return Math.max(.085,Math.min(original,(clearance-.02)/support));
  };
  return clipIndoor;
}
