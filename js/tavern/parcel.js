// Tavern-local axes match town LX/LZ. Exterior stone belongs to the town.
export const PARCEL = Object.freeze({lx:118, lz:-24, y:2.90, hw:15, hd:13});
export const PATIO = Object.freeze({x0:15, x1:23, z0:2, z1:13});
const EPS = 1e-6;
const onPatio=(x,z,pad)=>x>=PATIO.x0-pad && x<=PATIO.x1+pad && z>=PATIO.z0-pad && z<=PATIO.z1+pad;

// Town-space joints. The quay ends at 99, the last plank at 100,
// the mole at 118. The first stair riser starts at 122. All three door
// landings share the same 2.90 m sill. No stone under the hall or patio.
export const COURT = [];
function bay(xs,c,d,near,far){
  for(let i=1;i<xs.length;i++){
    COURT.push([xs[i-1],xs[i],c,d,near[i-1],near[i],far[i-1],far[i]]);
  }
}
bay([99,103,133],-42,-37,[2.73,2.73,2.73],[2.73,2.9,2.9]);
bay([99,103],-37,-11,[2.73,2.9],[2.73,2.9]);
bay([99,100,103,108,118,122],-11,-4,
    [2.73,2.7725,2.9,2.9,2.9,2.9],[2.73,2.75,2.69375,2.6,2.6,2.6]);
bay([99,100,103,108,118,122],-4,0,
    [2.73,2.75,2.69375,2.6,2.6,2.6],[2.73,2.75,2.69375,2.6,2.6,2.6]);
bay([122,141],-11,-4,[2.9,2.9],[2.6,2.6]);
bay([118,122],0,4,[2.6,2.6],[2.6,2.6]);

// Triangle interpolation on the same NW–SE diagonal as the visible mesh.
export function courtY(x,z){
  for(const [a,b,c,d,A,B,C,D] of COURT){
    if(x<a-EPS || x>b+EPS || z<c-EPS || z>d+EPS)continue;
    const u=(x-a)/(b-a),v=(z-c)/(d-c);
    return A+(B-A)*Math.max(0,u-v)+(C-A)*Math.max(0,v-u)+(D-A)*Math.min(u,v);
  }
  return null;
}

// Centre lines for cartography and route planning only.
export const PATHS=[
  ['plaza',[[-15,0],[-19,0]]],
  ['hill',[[0,13],[0,20]]],
  ['coliseum',[[-10,-13],[-10,-15],[-11,-16],[-15,-16],[-19,-15.464]]]
].map(([id,points])=>({id,width:4,points:points.map(([x,z])=>
  [x,courtY(x+PARCEL.lx,z+PARCEL.lz)-PARCEL.y,z])}));

// Absolute support height or null for existing plaza, stair, ramp and sand.
export function walkY(lx,lz) {
  const x=lx-PARCEL.lx, z=lz-PARCEL.lz;
  if (Math.abs(x)<=PARCEL.hw+EPS && Math.abs(z)<=PARCEL.hd+EPS) {
    if (Math.abs(x)<=6.5+EPS && z<=-6.8+EPS)
      return PARCEL.y + (z<=-7.6+EPS ? .54 : z<=-7.2+EPS ? .36 : .18);
    return PARCEL.y;
  }
  if (onPatio(x,z,EPS)) return PARCEL.y;
  return courtY(lx,lz);
}

// Keep terrain vertices under the stone, including the low fork.
export function ground(lx,lz,h) {
  if(lx>=98 && lx<=122 && lz>=-12-EPS && lz<=4+EPS)return Math.min(h,2.43);
  if(lx>122 && lx<=142 && lz>=-12-EPS && lz<=-4+EPS)return 2.44;
  if(lx>=98 && lx<=134 && lz>=-44-EPS && lz<=-12+EPS)return 2.54;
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
    COURT.some(([a,b,c,d])=>lx>=a-pad && lx<=b+pad && lz>=c-pad && lz<=d+pad);
}
