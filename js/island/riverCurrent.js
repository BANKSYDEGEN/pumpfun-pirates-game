// Current is a horizontal velocity field tied to the same ordered ribbon as the river mesh.
// Nothing here changes the lake/river/ocean height or applies drift to a replayed peer.
export const MAX_RIVER_CURRENT = 1.15; // m/s: comfortably below a normal swim stroke
const smooth = (a, b, t) => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

// Shared by the simulation and the static river vertex attributes. Distances
// are in metres along/across the channel. Fade before the 100 m tidal reach.
export function riverSpeed(radius,lakeRadius,remaining,cross,depth,swimDepth) {
  const inlet=smooth(lakeRadius+4,lakeRadius+30,radius);
  const outlet=smooth(106,147,remaining);
  const banks=1-smooth(3.4,10.4,Math.abs(cross));
  const wetted=smooth(swimDepth,swimDepth+1.05,depth);
  return MAX_RIVER_CURRENT*inlet*outlet*banks*wetted;
}

export function createRiverCurrent(path, lake, swimDepth) {
  const parts=[];
  let s=0;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    if(len<1e-4)continue;
    parts.push({x:a[0],z:a[1],dx,dz,len,s,tx:dx/len,tz:dz/len});s+=len;
  }
  const ends = [];
  for (let i=0;i<=parts.length;i++){
    const a=parts[Math.max(0,i-1)], b=parts[Math.min(parts.length-1,i)];
    if (!a || !b) break;
    const x=a.tx+b.tx,z=a.tz+b.tz,d=Math.hypot(x,z)||1;
    ends.push([x/d,z/d]);
  }
  return function at(x,z,depth,out){
    out.x=out.z=0;
    if (!(depth>swimDepth)) return out;
    const radius=Math.hypot(x-lake.x,z-lake.z);
    if (radius<=lake.r+4) return out;
    let best=10.4**2, at=-1, u=0;
    for(let i=0;i<parts.length;i++){
      const p=parts[i], dx=x-p.x,dz=z-p.z;
      const q=Math.max(0,Math.min(1,(dx*p.tx+dz*p.tz)/p.len));
      const d=(dx-p.dx*q)**2+(dz-p.dz*q)**2;
      if(d<best){best=d;at=i;u=q;}
    }
    if(at<0) return out;
    const p=parts[at], a=ends[at], b=ends[at+1];
    const speed=riverSpeed(radius,lake.r,s-(p.s+p.len*u),Math.sqrt(best),depth,swimDepth);
    const vx=a[0]+(b[0]-a[0])*u, vz=a[1]+(b[1]-a[1])*u, d=Math.hypot(vx,vz)||1;
    out.x = vx/d*speed; out.z = vz/d*speed;
    return out;
  };
}
