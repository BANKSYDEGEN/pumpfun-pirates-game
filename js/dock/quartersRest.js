// Walkable cabin rest anchors, independent of the old off-world cargo pocket.
// All points are ship-local; use the live deck matrix for hull stretch/roll.
import { cabinLayer } from '../shipAccess.js';

const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const yawSit=-Math.PI/2;

const clear=(r,x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&[[0,0],[.18,0],[-.18,0],[0,.18],[0,-.18]].every(([dx,dz])=>{
  const p=r.plan,o=p.opening;
  return Math.hypot(x+dx-p.crew.x,z+dz-p.crew.z)>.92&&!(o&&Math.abs(x+dx-o.x)<o.hx+.12&&Math.abs(z+dz-o.z)<o.hz+.12)&&cabinLayer(r,x+dx,z+dz)?.stage==='room';
});

export function quartersRestSpot(route,tag,nearX,nearZ,away=null){
  const p=route?.plan;
  if(!p||!(tag==='bed'||tag==='desk'))return null;
  const bed=tag==='bed',x=bed?p.bedX:p.seat,z=bed?p.head+1.74:p.deskZ,yaw=bed?0:yawSit;
  const candidates=[
    [bed?p.inside-.59:p.seat+.72,bed?p.head+1.23:p.deskZ+.20],
    [bed?p.inside-.70:p.seat+.65,bed?p.head+.85:p.deskZ-.32],
    [nearX,nearZ],
  ];
  const usable=(xx,zz)=>clear(route,xx,zz)&&(!away||Math.hypot(xx-away[0],zz-away[2])>.48);
  let stand=candidates.find(([xx,zz])=>usable(xx,zz));
  if(!stand){
    // A compact ship's new longitudinal stair occupies the usual side of
    // the bunk. Find the closest clear piece of the remaining aisle.
    const [ax,az]=candidates[0];let d=Infinity;
    for(let zz=p.z+.56;zz<p.end-.47;zz+=.12){
      for(let xx=-p.w+.56;xx<p.w-.52;xx+=.12){
        const gap=(xx-ax)**2+(zz-az)**2;
        if(gap<d&&usable(xx,zz)){stand=[xx,zz];d=gap;}
      }
    }
  }
  if(!stand)return null;
  const cameraZ=z+(bed?-.18:1.17);
  const ceiling=route.room.height;
  return {
    bed,yaw,anchor:[x,p.floor+(bed?.84:p.seatTop),z],
    stand:[stand[0],p.floor+.02,stand[1]],standYaw:bed?-Math.PI/2:Math.PI/2,
    cam:[bed?-.48:Math.min(.66,p.inside-.40),p.floor+Math.min(bed?2.02:1.93,ceiling-.37),clamp(cameraZ,p.z+.50,p.end-.62)],
    target:[bed?x-.10:x-.13,p.floor+(bed?.62:1.0),bed?p.head+1.03:z-.07],
    eye:[bed?x:x-.11,p.floor+(bed?.93:1.30),bed?p.head+.48:z],
    pitch:bed?.35:.24,
  };
}

const prompts=new WeakMap();
export function quartersRestPrompts(route){
  let hit=prompts.get(route);
  if(hit)return hit;
  const p=route.plan;
  if(!p)return null;
  const bed=quartersRestSpot(route,'bed'),desk=quartersRestSpot(route,'desk',undefined,undefined,bed?.stand)||quartersRestSpot(route,'desk');
  hit={bed:bed?[bed.stand[0],bed.stand[2]]:[p.inside,p.head+1.02],
    desk:desk?[desk.stand[0],desk.stand[2]]:[p.seat,p.deskZ]};
  prompts.set(route,hit);
  return hit;
}

// The two standard/chibi rigs have different distance from root to thigh.
// The cushion anchor stays fixed; only the pose's root translates.
export const seatedHip = female => female?.662:.493;
