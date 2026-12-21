// Tavern-local axes match town LX/LZ. Render paths and resolve footsteps from
// the same strips, including the curved return to the Coliseum fish stair.
export const PARCEL = Object.freeze({lx:118, lz:-24, y:2.90, hw:15, hd:13});
export const PATIO = Object.freeze({x0:15, x1:23, z0:2, z1:13});
const EPS = 1e-6;
const onPatio=(x,z,pad)=>x>=PATIO.x0-pad && x<=PATIO.x1+pad && z>=PATIO.z0-pad && z<=PATIO.z1+pad;

// Each station is (x, z, unit vector across the lane toward its right edge).
// Distances are in metres and heights are relative to the main tavern floor.
function lane(id, targetY, stations) {
  const width = 4, run = [0];
  for (let i=1; i<stations.length; i++) {
    const [x,z] = stations[i], [ax,az] = stations[i-1];
    run.push(run[i-1] + Math.hypot(x-ax,z-az));
  }
  const points = stations.map(([x,z],i) => [x,(targetY-PARCEL.y)*run[i]/run.at(-1),z]);
  const positions=[], indices=[], uv=[];
  for (let i=0; i<points.length; i++) {
    const [x,y,z]=points[i], [,,rx,rz]=stations[i], half=width/2/Math.hypot(rx,rz);
    positions.push(x-rx*half,y,z-rz*half, x+rx*half,y,z+rz*half);
    uv.push(0,run[i], width,run[i]);
    if (i) { const k=i*2; indices.push(k-2,k-1,k, k,k-1,k+1); }
  }
  // The far end is flush with its destination. The two sides get their own
  // vertices so their vertical stone reveals keep a hard edge at the top.
  const topCount=indices.length;
  for (const side of [0,1]) {
    const first=positions.length/3;
    for (let i=0; i<points.length; i++) {
      const off=(i*2+side)*3, x=positions[off], y=positions[off+1], z=positions[off+2];
      positions.push(x,y,z, x,y-.85,z);
      uv.push(run[i],.85, run[i],0);
      if (!i) continue;
      const k=first+i*2;
      if (side) indices.push(k-2,k-1,k, k,k-1,k+1);
      else indices.push(k-2,k,k-1, k,k+1,k-1);
    }
  }
  return {id,width,points,mesh:{id,positions,indices,uv,topCount}};
}
const strips = [
  lane('plaza',2.73,[[-15,0,0,-1],[-19,0,0,-1]]),
  lane('hill',2.60,[[0,13,-1,0],[0,20,-1,0]]),
  // 3 m radius turn beyond the back door. Reach LX 99 south of both
  // torches, on the cobbled plaza at the foot of the 7.2 m wide stairs.
  lane('coliseum',2.73,[
    [-10,-13,1,0],[-10,-15,1,0],[-10.402,-16.5,.866,-.5],
    [-11.5,-17.598,.5,-.866],[-13,-18,0,-1],[-14.5,-17.598,-.5,-.866],
    [-17.5,-15.866,-.5,-.866],[-19,-15.464,0,-1]
  ])
];
export const PATHS = strips.map(({id,width,points})=>({id,width,points}));
export function pathGeometry() { return strips.map(s=>s.mesh); }

const faces=[];
for (const {mesh:{positions:p,indices,topCount}} of strips) {
  for (let i=0; i<topCount; i+=3) {
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
    const x=p[a],y=p[a+1],z=p[a+2];
    const bx=p[b]-x,bz=p[b+2]-z,cx=p[c]-x,cz=p[c+2]-z,det=bx*cz-cx*bz;
    faces.push({x,y,z, ux:cz/det,uz:-cx/det,vx:-bz/det,vz:bx/det,uy:p[b+1]-y,vy:p[c+1]-y});
  }
}

// Absolute support height or null for existing plaza, stair, ramp and sand.
export function walkY(lx,lz) {
  const x=lx-PARCEL.lx, z=lz-PARCEL.lz;
  if (Math.abs(x)<=PARCEL.hw+EPS && Math.abs(z)<=PARCEL.hd+EPS) {
    if (Math.abs(x)<=6.5+EPS && z<=-6.8+EPS)
      return PARCEL.y + (z<=-7.6+EPS ? .54 : z<=-7.2+EPS ? .36 : .18);
    return PARCEL.y;
  }
  if (onPatio(x,z,EPS)) return PARCEL.y;
  if (x < -19-EPS || x > 2+EPS || Math.abs(z)>20+EPS) return null;
  for (const f of faces) {
    const dx=x-f.x,dz=z-f.z,u=f.ux*dx+f.uz*dz,v=f.vx*dx+f.vz*dz;
    if (u>=-EPS && v>=-EPS && u+v<=1+EPS) return PARCEL.y+f.y+u*f.uy+v*f.vy;
  }
  return null;
}

// Four-metre grid under the plinth. Retain the plaza's edge, first ramp
// course and its 2.60 m apron. Only the curved approach reaches LZ -44.
export function ground(lx,lz,h) {
  if (lx<102-EPS || lx>142+EPS || lz< -44-EPS || lz> -8+EPS) return h;
  if (lx>134+EPS && lz< -24-EPS) return h;
  if (lz < -40-EPS && lx>110+EPS) return h;
  return 2.60;
}

// Also clear the roof overhang, the approach to each door and the old trunk
// colliders. Authored lamps, approach posts and the adjoining plaza stay put.
export function clear(lx,lz,pad=0) {
  const x=lx-PARCEL.lx,z=lz-PARCEL.lz;
  return (Math.abs(x)<=PARCEL.hw+pad && Math.abs(z)<=PARCEL.hd+pad) ||
    onPatio(x,z,pad) ||
    (x>=-19-pad && x<=-8+pad && z>=-20-pad && z<=-13+pad) ||
    (x>=-19-pad && x<=-15+pad && Math.abs(z)<=2+pad) ||
    (Math.abs(x)<=2+pad && z>=13-pad && z<=20+pad);
}
