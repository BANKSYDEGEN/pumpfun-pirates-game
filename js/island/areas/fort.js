import { dressDistrict } from '../courtFinish.js';
import { masonry, pirateSkull } from '../crownStair.js';
import { formatGoldAmount } from '../../goldFormat.js';
// [island-rework] HILLTOP FORT walk-in (BANKSY 2:46 PM "the inaccessible castle at top of hill"; 5:33 PM "fix those 3 first").
// [v252] BANKSY 8:28 PM "redo the castle": plaza-shop quality keep / gatehouse / walls / towers / courtyard (concept B3_fort.jpg);
//        fort spyglass = local optical lookout. Plan: PLAN.md §1c
// Was: foot.js built CO.FORT (lx 46, lz -232 = foot (-408, -44), knoll top y 36) as one solid 27 x 27 collider: no door, no path, a 1.6:1 knoll.
// Now (this module replaces that block; foot.js skips it while FORT_WALKIN):
//   - THE FORT STAIR from the town gate: leg 1 north along x -434 (y 20 -> 31), a landing, leg 2 east (31 -> 36) through the
//     GATEHOUSE arch in the west wall (portcullis up), stone parapets both sides (colliders), masonry down to the ground
//   - the COURTYARD: a flat 22.8 x 22.8 yard at y 36 (terrain pad), the well, crates, the training dummy, the flag mast (RAISE THE COLOURS)
//   - the KEEP (roofless stair hall, door on the west face): the map table (E: reads your treasure map / the fort chronicle)
//   - RAMPARTS: a stair up the inside of the north wall to the wall-walk (y 42) round all four walls + the four corner towers,
//     outer parapets (colliders), the sea-facing rampart battery, the SPYGLASS on the NE tower
// Deck axes (foot.js areaDeckAt): yaw 0 = hw across x, hl along z; yaw PI/2 = hw across z, hl along x.
// Walls / towers / keep are WALK DECKS at their top height, not colliders: from the yard or the knoll they are > 0.6 m up, so the
// walker can't step into them (same rule as any deck), and the wall-walk on top is the same deck. Only the outer parapet strips
// + the stair parapets + props are colliders. Cosmetic only: nothing pays gold (flags.js).
import { COLISEUM_ON } from '../coliseum.js';
import { buildCastleAscent, buildCastleSilhouette } from '../castleAscent.js';
const ZIP_ON = !(typeof location !== 'undefined' && /[?&]zipline=0(&|$)/.test(location.search)); // [v309] castle zipline embrasure
const ZIP_A_NE = ZIP_ON ? Math.atan2((-232) - (-57), (-188) - (-395)) : 0; // toward Waterfall Hill summit stand
import * as THREE from 'three';
import { Kit, M, box, cyl, ball, hash, sm, W, C, store, today } from './common.js';
import { AREA_GOLD_ON, PENDING } from './flags.js';
import { FLAG_DAILY, HOLDER_DAILY_GOLD } from '../../config.js';
// Hilltop Fort keep gallery: one layout for art, floor, guards and the local orbit camera.
// Coordinates in the Foot frame. Upstairs shares the north stair's existing y=42 landing.
export const UPPER = Object.freeze({
  y: 42, x0: -409.60, x1: -399.60, z0: -49, z1: -39, wall: .80,
  nx0: -403.95, nx1: -400.95, ez0: -45.60, ez1: -42.40,
  hx0: -406.40, hx1: -402.80, hz0: -46.02, hz1: -42.02,
  linkN: -36.18, linkE: -398.02, top: 45.40,
});
const U = UPPER;
// Keep stair rises straight through the previous war-room footprint. Decks
// and stone treads share the same riser profile and never overlap its well.
export const GRAND = Object.freeze({ x0:-408.79,x1:-401.34,z0:-45.60,z1:-42.40,n:29 });
const G=GRAND;
export const galleryFloor = [
  ['south', U.x0+U.wall, G.x1, U.z0+U.wall, G.z0],
  ['north', U.x0+U.wall, G.x1, G.z1, U.z1-U.wall],
  ['head_landing', G.x1,U.x1-U.wall, U.z0+U.wall,U.z1-U.wall],
  ['north_walk', U.nx0,U.nx1, U.z1-U.wall-.13,U.linkN],
  ['east_walk', U.x1-U.wall-.13,U.linkE, U.ez0,U.ez1],
];
export const galleryRails = [
  [G.x0,G.x1-.09,G.z0-.12,G.z0+.03], [G.x0,G.x1-.09,G.z1-.03,G.z1+.12],
  [U.nx0-.12,U.nx0+.12,U.z1,U.linkN], [U.nx1-.12,U.nx1+.12,U.z1,U.linkN],
  [U.x1,U.linkE,U.ez0-.12,U.ez0+.12], [U.x1,U.linkE,U.ez1-.12,U.ez1+.12],
];
// Masonry of the two upper door walls: the floor below is solid, with an open upper lintel.
export const galleryWalls = [
  [U.x0,U.nx0,U.z1-U.wall,U.z1,35, U.top], [U.nx1,U.x1,U.z1-U.wall,U.z1,35,U.top],
  [U.nx0,U.nx1,U.z1-U.wall,U.z1,35,U.y-.32],
  [U.nx0,U.nx1,U.z1-U.wall,U.z1,U.top-.22,U.top],
  [U.x1-U.wall,U.x1,U.z0,U.ez0,35,U.top], [U.x1-U.wall,U.x1,U.ez1,U.z1,35,U.top],
  [U.x1-U.wall,U.x1,U.ez0,U.ez1,35,U.y-.32],
  [U.x1-U.wall,U.x1,U.ez0,U.ez1,U.top-.22,U.top],
];
const cameraSolids = [
  ...galleryWalls,
  [U.x0,U.x1,U.z0,U.z0+U.wall,35,U.top],
  [U.x0,U.x0+U.wall,U.z0,-45.65,35,U.top], [U.x0,U.x0+U.wall,-42.35,U.z1,35,U.top],
  [U.x0,U.x0+U.wall,-45.65,-42.35,39.98,U.top],
  ...galleryFloor.map(([,a,b,c,d])=>[a,b,c,d,U.y-.32,U.y]),
  ...galleryRails.map(([a,b,c,d])=>[a,b,c,d,U.y,U.y+1.02]),
];
const CAM_PAD=.11;
// Only around the Fort. Clip the boom against actual wall/lintel/floor/rail
// volumes; upper and lower doors/lightwell remain open to the camera.
export function fortCameraFraction(x,y,z, bx,by,bz) {
  if(x<U.x0-5||x>U.x1+4||z<U.z0-2||z>U.z1+5||y<37||y>46.5) return 1;
  const dx=bx-x,dy=by-y,dz=bz-z,L=Math.hypot(dx,dy,dz); if(L<.12)return 1;
  let nearest=1;
  for(const [a,b,c,d,e,f] of cameraSolids){
    let lo=0,hi=nearest;
    for(const [o,v,m,n] of [[x,dx,a,b],[y,dy,e,f],[z,dz,c,d]]){
      if(Math.abs(v)<1e-8){if(o<m-CAM_PAD||o>n+CAM_PAD){hi=-1;break;}continue;}
      const t0=(m-CAM_PAD-o)/v,t1=(n+CAM_PAD-o)/v;
      lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));if(lo>hi)break;
    }
    if(lo>1e-5&&lo<=hi)nearest=lo;
  }
  return nearest===1?1:Math.max(.02,nearest-.06/L);
}

export const FORT_WALKIN = true;
export const FORT = { x: -408, z: -44, y: 36, half: 13, wall: 1.6, wallTop: 42, gateHW: 2.0, keep: { x: -404.6, z: -44, half: 5, wall: 0.8, h: 9, doorHW: 1.65 } }; // [fort-upper] keep nudged west so east wall-walk clears SE turret
const F = FORT, X0 = F.x - F.half, X1 = F.x + F.half, Z0 = F.z - F.half, Z1 = F.z + F.half, WT = F.wallTop;
// Mantle support uses the published coping and sill dimensions. These
// rectangles are only considered on the outer rampart, never in its rooms.
const CURTAIN_CLEAR=5, CURTAIN_SPAN=F.half*2-2*CURTAIN_CLEAR;
const WEST_SPAN=F.half-F.gateHW;
const CURTAIN_LINES=[
  [X0+CURTAIN_CLEAR,Z1-.25,X1-CURTAIN_CLEAR,Z1-.25],
  [X0+CURTAIN_CLEAR,Z0+.25,X1-CURTAIN_CLEAR,Z0+.25],
  [X1-.25,Z0+CURTAIN_CLEAR,X1-.25,Z1-CURTAIN_CLEAR],
  ...[-1,1].map(d=>[X0+.25,F.z+d*F.gateHW,X0+.25,F.z+d*(F.half-CURTAIN_CLEAR)]),
];
const FORT_CAPS=[],FORT_TEETH=[];
function cap(x,z,w,d,y){FORT_CAPS.push({x,z,hx:w/2,hz:d/2,y});}
cap(F.x,Z1-.28,CURTAIN_SPAN,.55,WT+1.245);
cap(F.x,Z0+.28,CURTAIN_SPAN,.55,WT+1.245);
cap(X1-.28,F.z,.55,CURTAIN_SPAN,WT+1.245);
for(const side of [-1,1]){
  let from=F.z+side*F.gateHW;
  for(const off of [5.72,8.32]){
    const z=F.z+side*off,a=z-side*.70,b=z+side*.70;
    cap(X0+.28,(from+a)/2,.55,Math.abs(from-a),WT+1.245);
    cap(X0+.28,z,.55,1.40,WT+.755);from=b;
  }
  const end=F.z+side*(F.gateHW+WEST_SPAN);
  cap(X0+.28,(from+end)/2,.55,Math.abs(from-end),WT+1.245);
}
for(const [a,b,c,d] of CURTAIN_LINES){
  const n=Math.floor(Math.hypot(c-a,d-b)/1.55);
  for(let i=0;i<n;i+=2){
    const u=(i+.5)/n,x=a+(c-a)*u,z=b+(d-b)*u;
    const q={x,z,hx:.475,hz:.475,y:WT+2.36};
    FORT_CAPS.push(q);FORT_TEETH.push(q);
  }
}
function nearOuterRampart(x,z,y){
  return y!=null&&y>=WT-.65&&y<=WT+5&&x>=X0-2&&x<=X1+2&&z>=Z0-2&&z<=Z1+2&&
    Math.max(Math.abs(x-F.x),Math.abs(z-F.z))>=F.half-1.5;
}
export function fortMantleFloor(x,z,y){
  if(!nearOuterRampart(x,z,y))return null;
  let floor=null;
  for(const q of FORT_CAPS)if(y>=q.y-.055&&Math.abs(x-q.x)<=q.hx&&Math.abs(z-q.z)<=q.hz)
    floor=Math.max(floor??-Infinity,q.y);
  return floor;
}
export function fortWestSillY(z){
  return [5.72,8.32].some(off=>Math.abs(Math.abs(z-F.z)-off)<.70)?WT+.755:WT+1.245;
}
export function fortMantleMerlon(x,z,y,r){
  return nearOuterRampart(x,z,y)&&FORT_TEETH.some(q=>y<q.y-.008&&y+1.78>WT+1.17&&Math.abs(x-q.x)<q.hx+Math.min(r,.29)&&Math.abs(z-q.z)<q.hz+Math.min(r,.29));
}
// The upper gallery's three interior decks are the lower hall's ceiling.
// Keep the exterior walkways and the grand stair's open lightwell exposed.
export const FORT_GALLERY_COVER=Object.freeze({
  x0:galleryFloor[0][1]+.02,x1:galleryFloor[2][2]-.02,
  z0:galleryFloor[0][3]+.02,z1:galleryFloor[1][4]-.02,
  wellX:galleryFloor[2][1]+.012,wellZ0:galleryFloor[0][4]-.012,wellZ1:galleryFloor[1][3]+.012,
  y0:F.y-.12,ceil:U.y-.31,
});
// Begin the uphill flight at the end of hillRound.CASTLE. The old 0.4 m
// overlap put a raised tread across the side entrance from the Coliseum.
const LEG1 = { x: -434, z0: COLISEUM_ON ? -63.6 : -72, z1: -46.5, hw: 2.0, y1: 31 }, LAND = { x: -434, z: -44, hw: 2.5 }, LEG2 = { z: -44, x0: -431.5, x1: X0 + 2.5, hw: F.gateHW }; // runs on through the gate arch onto the yard (covers the cut edge)
// Four west-wall embrasures, paired between the merlons either side of the gate.
export const FORT_BATTERY = Object.freeze([-5.72,5.72,-8.32,8.32].map((dz,k)=>Object.freeze({
  i: 6+k, x: X0+1.03, z: F.z+dz, y: WT, sx: X0+2.30, sz: F.z+dz,
  rest: -Math.PI/2, roof: true,
})));
const WEST_GALLERY={x0:X0+2.63,x1:X0+4.26,z0:F.z-10.1,z1:F.z+10.1};
const grandTop=i=>F.y+(WT-F.y)*(i+1)/G.n;
const RAMP = 1.5;                                                              // [fort-upper] WW = wall+RAMP = 3.1 m generous walkway
const NSTAIR = { z: Z1 - (F.wall + RAMP) - 1.1 - 0.05, x0: -416, x1: -404, hw: 1.1, treads: 32 };
const stairTop = i => F.y + (WT - F.y) * (i + 1) / NSTAIR.treads; // [fort-upper] z=-35.25 alongside hz1=-34.1; top tread reaches WT
const SPY = { x: X1 + 0.3, z: Z1 + 0.3 }, CHART = { x: U.x0-.23, z: -41.15 }, MAST = { x: F.x - 6, z: F.z - 6 }; // [fort-upper] spyglass centred on NE bastion
// The old straight-ahead view centered the opposite pavilion, not the
// open valley. Keep the tripod on the same pad and share its optical axis
// between the visible tube and the fixed camera.
const SPY_YAW=Math.PI*5/6, SPY_PITCH=-.035, SPY_EYE=1.55, SPY_NOSE=.95;
const GOLD_D = 0xd4a355, TRIM = 0xf6e5bd, ROOF = 0x9a3a2a, ROOF_D = 0x7a2a1a, RED_B = 0x9b2335;
// Original authored Breakwater Fort family: ashlar, salt-pale coping, weathered
// blue slate, dark oak and muted copper. Shapes use the existing island atlas/batch.
const KEEP_WARM = 0xd1c2a5, FOOT_STONE = 0x93846e, SALT_EDGE = 0xe5d6b8;
const QUAY_TILE = [0xb7aa8d,0xd5c5a7,0xc9b99b,0xd9ccaf], QUAY_INLAY = 0xd4a355;
const SLATE = 0x13646a, SLATE_D = 0x123d47, COPPER = 0xbf8b47, OAK = 0x503725, OX = 0x154851;
const A = { ashlar:21, trim:22, cobble:25, wood:26, slate:29, iron:30, cloth:32 };
const art = (k,g,c,m,layer,outline=false) => k.add(g,c,{m,mat:layer,outline});
function triangles(tris) {
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(tris.flat(2),3)); g.computeVertexNormals();return g;
}
function pavilion(r,h,n,coarse=false) {
  // A shallow flared eave and a steep inner crown; no underside across the open
  // lookout, and no change to the original lowest roof/tip or zipline envelopes.
  const rings=coarse?[[r,-h/2],[r*.28,h*.21]]:[[r*.92,-h/2],[r,-h*.46],[r*.58,-h*.16],[r*.25,h*.22]];
  const at=(q,a)=>[q[0]*Math.cos(a),q[1],q[0]*Math.sin(a)];
  const out=[];
  for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
    for(let j=0;j<rings.length-1;j++){
      const p=at(rings[j],a), q=at(rings[j+1],a), r0=at(rings[j],b), s0=at(rings[j+1],b);
      out.push([p,q,r0],[r0,q,s0]);
    }
    out.push([at(rings.at(-1),a),[0,h/2,0],at(rings.at(-1),b)]);
  }
  return triangles(out);
}
const roofTone=(p,i)=> p.y<-.9?SLATE_D : ((Math.floor(i/9)&1)?SLATE:0x20727a);
function compass(k,x,y,z,r,layer=A.trim) {
  // Compass rose is visual only; spokes lie below an existing walk-height lip,
  // never represent navigation inputs or change the map-table interaction.
  const out1=[],out2=[];
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/4,c=Math.cos(a),s=Math.sin(a),length=(i%2?.59:.94)*r;
    const tip=[x+c*length,y,z+s*length],mid=[x+c*r*.32,y,z+s*r*.32];
    out1.push([[x,y,z],[mid[0]-s*r*.12,y,mid[2]+c*r*.12],tip]);
    out2.push([[x,y,z],tip,[mid[0]+s*r*.12,y,mid[2]-c*r*.12]]);
  }
  art(k,triangles(out1),QUAY_INLAY,M(),layer);
  art(k,triangles(out2),0x50616a,M(),layer);
}
function pavingRing(k,x,y,z,inner,outer,n) {
  for(let i=0;i<n;i++){
    const a=2*Math.PI*(i+.018)/n,b=2*Math.PI*(i+.982)/n;
    const p=(t,r)=>[x+Math.cos(t)*r,y,z+Math.sin(t)*r];
    art(k,triangles([[p(a,inner),p(b,inner),p(a,outer)],[p(a,outer),p(b,inner),p(b,outer)]]),QUAY_TILE[i%4],M(),A.trim);
  }
}
function cutArch(k,x,depth,cz,cy,r,tall,thick,n) {
  // Dressed wedge trims face west (-X). The inner profile never goes below the
  // old gate lintel or appears in the lower keep door; preserving usable clearance.
  for(let i=0;i<n;i++){
    const u=Math.PI*(i+.035)/n,v=Math.PI*(i+.965)/n;
    const pt=(d,R,a)=>[x+d,cy+Math.sin(a)*R*tall,cz+Math.cos(a)*R];
    const a=pt(0,r,u),b=pt(0,r,v),c=pt(0,r+thick,v),d=pt(0,r+thick,u);
    const b0=pt(depth,r,v),a0=pt(depth,r,u),c0=pt(depth,r+thick,v),d0=pt(depth,r+thick,u);
    const g=triangles([[a,d,b],[b,d,c],[a,b,a0],[a0,b,b0],[d,d0,c],[c,d0,c0]]);
    art(k,g,i===Math.floor(n/2)?QUAY_INLAY:i%3?SALT_EDGE:KEEP_WARM,M(),A.trim);
  }
}
// The gateway and four lookout turrets share the Crown Stair's brass,
// dressed limestone and glazed blue-green inlay. The sculpted fittings
// all go into the fort's existing vertex-colour batch.
function citadel(k,low,H){
  const a=masonry(k,M(),low),{tri,quad,top,band,rose}=a;
  const cream=0xf6e5bd, gold=0xd4a355, blue=0x154851,ink=0x0f333c, stone=0xe5d6b8;
  const tau=Math.PI*2;
  // Plane normal points out. The local horizontal is right as seen
  // from outside, allowing relief work on all four elevations.
  const face=(x,y,z,azimuth,lean=0)=>{
    const c=Math.cos(azimuth),s=Math.sin(azimuth);
    return (u,v,d=0)=>[x+s*u+c*(d-lean*v),y+v,z-c*u+s*(d-lean*v)];
  };
  const strip=(p,u0,u1,v0,v1,d,c)=>quad(p(u0,v0,d),p(u1,v0,d),p(u1,v1,d),p(u0,v1,d),c);
  function bezel(p,r,skull=false){
    const n=low?16:32;
    const pt=(j,t,d)=>p(r*t*Math.cos(j*tau/n),r*t*Math.sin(j*tau/n),r*d);
    for(let i=0;i<n;i++){
      const j=i+1;
      quad(pt(i,1.06,-.11),pt(j,1.06,-.11),pt(j,.973,.106),pt(i,.973,.106),stone);
      quad(pt(i,.973,.106),pt(j,.973,.106),pt(j,.863,.106),pt(i,.863,.106),gold);
      tri(p(0,0,r*.106),pt(i,.863,.106),pt(j,.863,.106),ink);
    }
    if(skull){
      pirateSkull(a,(u,v)=>p(u*r*1.31,v*r*1.31,r*.142),0xfff7dd);
      return;
    }
    for(let i=0;i<8;i++){
      const k=i*n/8,end=pt(k,i%2?.51:.795,.121), center=p(0,0,r*.25);
      tri(center,end,pt(k+n/16,.208,.118),cream);
      tri(center,pt(k-n/16,.208,.118),end,gold);
    }
  }
  function lancet(p,r,h){
    const count=low?4:8;
    const rim=(i,w,d)=>p(Math.cos(i*Math.PI/count)*w,h+Math.sin(i*Math.PI/count)*w*1.45,d);
    strip(p,-r,r,0,h,.013,0x102f35);
    for(let i=0;i<count;i++){
      const j=i+1;
      tri(p(0,h,.013),rim(i,r,.013),rim(j,r,.013),ink);
      quad(rim(i,r,.034),rim(i,r+.142,.044),rim(j,r+.142,.044),rim(j,r,.034),i%2?stone:cream);
    }
    for(const s of [-1,1]){
      const u=s*(r+.071);
      strip(p,u-.071,u+.071,0,h,.034,stone);
    }
    strip(p,-r-.224,r+.224,-.127,0,.083,cream);
    strip(p,-r-.19,r+.19,-.205,-.127,.071,gold);
    if(!low){
      strip(p,-.023,.023,0,h+r*1.35,.049,gold);
      strip(p,-r,r,h*.55,h*.55+.045,.048,gold);
    }
  }
  // Flared hip roofs over the two gate towers. Leave the raised
  // portcullis and both of the original crest flags in full view.
  for(const sign of [-1,1]){
    const gx=X0-1.9,gz=F.z+sign*(F.gateHW+1.55);
    const hip=(d,y)=>[[-d,-d*.91],[-d,d*.91],[d,d*.91],[d,-d*.91]]
      .map(([x,z])=>[gx+x,WT+y,gz+z]);
    const courses=[[1.84,5.99],[1.99,6.13],[1.95,6.24],[1.25,6.86],
      [1.16,6.91],[.57,7.86],[.51,7.93],[.096,9.33],[.112,9.58]];
    const colors=[ink,gold,SLATE,ink,blue,gold,SLATE_D,gold];
    for(let i=1;i<courses.length;i++){
      const p=hip(...courses[i-1]),q=hip(...courses[i]);
      for(let j=0;j<4;j++){
        const b=(j+1)%4;
        quad(p[j],p[b],q[b],q[j],colors[i-1]);
        if(!low&&i>2&&i<8){
          const e=(v,w)=>[v[0]+(w[0]-v[0])*.031,v[1]+.024,v[2]+(w[2]-v[2])*.031];
          quad(e(p[j],p[b]),e(p[j],p[(j+3)%4]),e(q[j],q[(j+3)%4]),e(q[j],q[b]),gold);
        }
      }
    }
    const cap=hip(...courses.at(-1));
    for(let j=0;j<4;j++)tri(cap[j],cap[(j+1)%4],[gx,WT+10.09,gz],cream);
    // Deep blue belt just below the corbels, and a carved badge below the banner.
    for(const [w,d,y,h,c] of [[1.836,1.493,3.51,.119,gold],[1.794,1.46,3.63,.62,blue],[1.836,1.493,4.255,.137,gold]])
      band(gx-w,gx+w,gz-d,gz+d,WT+y,WT+y,h,c,0);
    bezel(face(gx-1.578,36.31,gz,Math.PI),.85);
    const p=face(gx-1.511,WT,gz,Math.PI);
    for(const u of [-.65,.65])lancet((x,y,d)=>p(x+u,y+.96,d),.22,1.5);
    if(!low){
      for(let i=0;i<8;i++)strip(p,-1.34,1.34,-9+i*.69,-8.974+i*.69,.001,0xa79476);
      for(let i=-3;i<=3;i++){
        const u=i*.441;
        quad(p(u-.116,3.92,.305),p(u,3.79,.305),p(u+.116,3.92,.305),p(u,4.05,.305),gold);
      }
    }
  }

  // A genuine vaulted outer passage with a wedge-by-wedge archivolt.
  // Its lowest inner corner sits above the crest of the gate flight.
  const entry=face(X0-3.48,39.04,F.z,Math.PI),n=low?12:22;
  const arc=(i,r,d)=>entry(Math.cos(i*Math.PI/n)*r,Math.sin(i*Math.PI/n)*r*1.12,d);
  for(let i=0;i<n;i++){
    const u=i,v=i+1,R=2.24;
    const topL=entry(Math.cos(i*Math.PI/n)*R,4.13,0),topR=entry(Math.cos(v*Math.PI/n)*R,4.13,0);
    quad(arc(v,R,0),arc(u,R,0),topL,topR,KEEP_WARM,A.ashlar);
    quad(arc(u,R,0),arc(v,R,0),arc(v,R,-1.9),arc(u,R,-1.9),FOOT_STONE,A.ashlar);
    quad(arc(v,R,-1.9),arc(u,R,-1.9),
      entry(Math.cos(i*Math.PI/n)*R,4.13,-1.9),entry(Math.cos(v*Math.PI/n)*R,4.13,-1.9),SALT_EDGE,A.trim);
    quad(arc(u,R-.01,.025),arc(u,R+.135,.025),arc(v,R+.135,.025),arc(v,R-.01,.025),blue);
    quad(arc(u+.027,R+.135,.118),arc(u+.027,R+.428,.091),arc(v-.027,R+.428,.091),arc(v-.027,R+.135,.118),i%2?cream:stone);
    quad(arc(u,R+.428,.096),arc(u,R+.493,.087),arc(v,R+.493,.087),arc(v,R+.428,.096),gold);
  }
  band(X0-3.585,X0-1.54,F.z-2.24,F.z+2.24,43.16,43.16,.22,stone);
  // Stone pediment and the Pumpfun Pirates skull above the name board.
  const e=face(X0-3.56,43.38,F.z,Math.PI);
  for(const z of [0,-.78]){
    const l=e(-2.23,0,z),r=e(2.23,0,z),t=e(0,1.82,z);
    if(z===0)tri(l,r,t,blue);else tri(r,l,t,KEEP_WARM);
  }
  for(const s of [-1,1]){
    const l=e(s*2.23,0,.11),r=e(0,1.82,.11),b=e(0,1.82,-.78),t=e(s*2.23,0,-.78);
    if(s>0)quad(l,r,b,t,gold);else quad(t,b,r,l,gold);
    const upper=v=>[v[0],v[1]+.09,v[2]];
    if(s>0)quad(r,l,upper(l),upper(r),cream);else quad(l,r,upper(r),upper(l),cream);
  }
  bezel(face(X0-3.605,44.015,F.z,Math.PI),.73,true);

  // Each tower is a twelve-sided battered drum. The shaft carries down
  // through the terrain rather than ending on a flat, exposed bottom.
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const x=F.x+sx*F.half,z=F.z+sz*F.half;
    const around=(j,y,r)=>[x+r*Math.cos(j*tau/12),y,z+r*Math.sin(j*tau/12)];
    const bottom=Math.min(25,...Array.from({length:12},(_,j)=>{
      const [u,,v]=around(j,0,4.1);
      return H(u,v)-1.25;
    }));
    // Broad plinth, pale weathering courses and a bronze-edged sea-green frieze.
    const profile=[
      [bottom,4.22],[29.78,4.004,FOOT_STONE],[30.24,3.83,KEEP_WARM],
      [33.87,3.69,KEEP_WARM],[34.03,3.86,SALT_EDGE],[34.26,3.86,stone],
      [34.39,3.72,FOOT_STONE],[34.76,3.72,blue],[34.875,3.74,gold],
      [34.97,3.64,stone],[40.51,3.477,KEEP_WARM],[40.625,3.698,SALT_EDGE],
      [40.725,3.71,gold],[41.22,3.747,blue],[41.302,3.83,gold],
      [41.6,3.862,stone],[41.69,3.7,SALT_EDGE]
    ];
    for(let i=0;i<12;i++){
      for(let j=1;j<profile.length;j++){
        const [y0,r0]=profile[j-1],[y1,r1,c]=profile[j];
        quad(around(i,y0,r0),around(i,y1,r1),around(i+1,y1,r1),around(i+1,y0,r0),
          c,c===KEEP_WARM?A.ashlar:0);
      }
      const az=(i+.5)*tau/12,c=Math.cos(az),s=Math.sin(az);
      if(c*sx+s*sz<-.24 || Math.abs(c*sx+s*sz)<.4)continue;
      const sheet=(y,r,lean=0)=>face(x+c*r,y,z+s*r,az,lean);
      if(i%3===1)bezel(sheet(36.33,3.557,.03),.681);
      if(!low){
        const p=sheet(35.03,3.531,.0285);
        for(let j=0;j<8;j++)
          strip(p,-.898,.898,.651*j,.651*j+.026,0,0xb6a284);
        // Gold lozenges march around the top course.
        const f=sheet(40.97,3.628);
        quad(f(-.15,0),f(0,-.156),f(.15,0),f(0,.156),cream);
      }
      if(i%2===0)lancet(sheet(38.33,3.44,.029),.298,1.02);
    }
    // Brass ribs run along the original pavilion seams, outside the walk
    // and far above the spyglass and zipline passage.
    const n=low?8:12;
    const roof=(j,r,h)=>{
      const u=j*tau/n;
      return [x+r*Math.cos(u),WT+h,z+r*Math.sin(u)];
    };
    const rings=[[3.956,3.765],[2.30,4.784],[1.002,6.076],[.175,6.914]];
    for(let j=0;j<n;j++){
      if(!low)for(let i=1;i<rings.length;i++){
        const [r,h]=rings[i-1],[s,t]=rings[i];
        quad(roof(j-.022,r,h),roof(j-.022,s,t),roof(j+.022,s,t),roof(j+.022,r,h),gold);
      }
      quad(roof(j,3.904,3.573),roof(j,3.957,3.743),roof(j+1,3.957,3.743),roof(j+1,3.904,3.573),gold);
    }
  }
  // A continuous gallery of narrow arched lights on the three long
  // approaches. The west curtain stops at the gate's projecting quoins.
  for(const [x,z,az] of [[F.x,Z0,-Math.PI/2],[F.x,Z1,Math.PI/2],
    [X1,F.z,0],[X0,F.z,Math.PI]]){
    const west=x===X0;
    const wall=face(x,F.y,z,az);
    for(const [l,r] of west?[[-9.66,-4.79],[4.79,9.66]]:[[-9.66,9.66]]){
      // Close the overhang against the ashlar at both edges, including
      // the end bays where the ledge meets the tower drum.
      quad(wall(l,4.625),wall(r,4.625),wall(r,4.625,.378),wall(l,4.625,.378),stone);
      quad(wall(l,5.332,.378),wall(r,5.332,.378),wall(r,5.332),wall(l,5.332),cream);
      strip(wall,l,r,4.69,5.27,.378,blue);
      strip(wall,l,r,4.625,4.69,.378,gold);
      strip(wall,l,r,5.27,5.332,.378,gold);
      if(!low)for(let i=Math.ceil((l+.26)/.745);i*.745<r-.26;i++){
        const u=i*.745;
        quad(wall(u-.138,4.98,.388),wall(u,4.836,.388),
          wall(u+.138,4.98,.388),wall(u,5.124,.388),i%2?gold:cream);
      }
    }
    for(const u of west?[-7.4,7.4]:[-6.8,-3.4,0,3.4,6.8])
      lancet((x,y,d)=>wall(x+u,y+2.053,d+.182),.248,1.054);
  }
  // Continue the stair's runner through the courtyard. The first inlay
  // meets the end of the last gate tread and the last meets the door.
  const start=X0+2.5,end=F.keep.x-F.keep.half-.24,mid=(start+end)/2;
  const y=F.y+.048,z=F.z;
  for(const side of [-1,1]){
    const stripe=side*.848;
    top(start,end,z+stripe-.027,z+stripe+.027,y,gold,0);
    top(start,end,z+side*.905-.013,z+side*.905+.013,y,cream,0);
  }
  top(start,end,z-.821,z+.821,y,blue,0);
  for(const side of [-1,1])for(const s of [.2,.33]){
    const x0=mid+side*s*(end-start);
    quad([x0-.125,y+.004,z],[x0,y+.004,z+.142],[x0+.125,y+.004,z],[x0,y+.004,z-.142],gold);
  }
  rose(mid,z,y+.009,.733);
  const K=F.keep;
  for(const side of [-1,1]){
    const centerZ=K.z+side*3.05;
    const facade=face(K.x-K.half-.11,F.y,centerZ,Math.PI);
    strip(facade,-1.36,1.36,5.14,5.57,.056,blue);
    strip(facade,-1.36,1.36,5.57,5.64,.061,gold);
    lancet((u,v,d)=>facade(u,v+6.08,d),.46,1.17);
  }
  const chart=face(CHART.x-.156,F.y+1.56,CHART.z,Math.PI);
  strip(chart,-.61,.61,-.43,-.38,.014,blue);
  strip(chart,-.61,.61,.37,.42,.014,gold);
  a.flush();
}

let P1 = [], P2 = [], Y20 = 20, approach;
const stepProf = (H, ax, az, bx, bz, y0, y1, n) => { const p = []; for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; p.push(Math.max(y0 + (y1 - y0) * (k + 1) / n, H(ax + (bx - ax) * u, az + (bz - az) * u) + 0.04)); }
  for (let k = 1; k < n; k++) p[k] = Math.max(p[k], p[k - 1]); return p; };
function fortSignTex(title, sub) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256); grd.addColorStop(0, '#3a1a10'); grd.addColorStop(1, '#1a0a08'); g.fillStyle = grd; g.fillRect(0, 0, 1024, 256);
  g.strokeStyle = '#ffc93c'; g.lineWidth = 14; g.strokeRect(10, 10, 1004, 236); g.strokeStyle = '#a8741a'; g.lineWidth = 4; g.strokeRect(28, 28, 968, 200);
  g.fillStyle = '#ffc93c'; for (const x of [70, 954]) { g.beginPath(); g.arc(x, 128, 22, 0, Math.PI * 2); g.fill(); g.fillStyle = '#1a0a08'; g.beginPath(); g.arc(x, 128, 10, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffc93c'; }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#3a1f0a';
  let px = 118; g.font = `bold ${px}px "Just Another Hand", Georgia, serif`; while (px > 64 && g.measureText(title).width > 780) { px -= 6; g.font = `bold ${px}px "Just Another Hand", Georgia, serif`; }
  g.fillText(title, 516, sub ? 108 : 138); g.fillStyle = '#ffd75a'; g.fillText(title, 512, sub ? 103 : 133);
  if (sub) { g.font = '42px "Just Another Hand", Georgia, serif'; g.fillStyle = '#c9a36b'; g.fillText(sub, 512, 178); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// [hilltop] BANKSY 10:11 PM "Flag must be the PUMPFUN PIRATES flag": the project's Jolly Roger (assets/skull_transparent.png on black, the
// same art as the ships' flags), one shared material; a plain black cloth until the image loads (and in node tests)
let PFP_FLAG = null;
export function pfpFlagMaterial() { if (PFP_FLAG) return PFP_FLAG;
  PFP_FLAG = new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.DoubleSide }); PFP_FLAG.userData.shared = true;
  if (typeof document !== 'undefined' && typeof Image !== 'undefined') { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = 512; c.height = 340; const g = c.getContext('2d');
    g.fillStyle = '#0b0b0b'; g.fillRect(0, 0, 512, 340); const sc = Math.min(512 * 0.8 / img.width, 340 * 0.8 / img.height), w = img.width * sc, hh = img.height * sc; g.drawImage(img, (512 - w) / 2, (340 - hh) / 2, w, hh);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; PFP_FLAG.map = t; PFP_FLAG.color.set(0xffffff); PFP_FLAG.needsUpdate = true; }; img.src = 'assets/skull_transparent.png'; }
  return PFP_FLAG; }

// [castle-flag-daily] holder claim day = America/Indiana/Indianapolis (matches pvp_holder_claim / pvpSave.indyDay)
export const indyDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Indiana/Indianapolis' }).format(new Date());
export function untilIndyMidnight(now = Date.now()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Indiana/Indianapolis', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(new Date(now));
  const g = (t) => +parts.find(p => p.type === t).value;
  let h = g('hour'); if (h === 24) h = 0; // some engines report 24:00
  const leftMin = Math.max(0, (23 - h) * 60 + (59 - g('minute')));
  const hh = Math.floor(leftMin / 60), mm = leftMin % 60;
  return hh > 0 ? `${hh}h ${mm}m` : `${mm}m`;
}
export function markFortFlagRaised() { store.upd(o => { o.fortFlag = indyDay(); }); }
export function fortFlagIsUp() { return store.get().fortFlag === indyDay() || store.get().fortFlag === today(); }
// The same one-batch far proxy can stream at visibility range before building detailed walls.
export function buildFortFar({ MATS, OUT }) {
    const Y=F.y,base=Y-6,far=new THREE.Group(); far.name='area_fort_far';
    // One merged distant silhouette: keep the courtyard open and show the west gate through the ramparts.
    // Buried cylinder caps and roof undersides trade for recognizable battlements at the original triangle budget.
    const kf = new Kit(), mid = (WT + 1.2 + base) / 2;
    const block = (w,h,d,c,x,y,z,yaw=0,pitch=0,closed=false) => {
      const g=box(w,h,d);
      if(!closed) {
        // Drop the buried/down-facing cap only. The gate bridge keeps its visible underside.
        const ix=[]; for(const face of [0,1,2,4,5]) for(let i=0;i<6;i++) ix.push(g.index.getX(face*6+i));
        g.setIndex(ix);
      }
      W(kf,g,c,M(x,y,z,yaw,pitch),false);
    };
    const tall = WT + 1.2 - base;
    const dressedStone = p => p.y > 0 ? KEEP_WARM : FOOT_STONE;
    for (const z of [Z0, Z1]) block(F.half * 2, tall, F.wall, dressedStone, F.x, mid, z);
    block(F.wall, tall, F.half * 2, dressedStone, X1, mid, F.z);
    for (const s of [-1, 1]) {
      block(F.wall, tall, F.half - F.gateHW, dressedStone, X0, mid, F.z + s * (F.half + F.gateHW) / 2);
      block(3.0, WT + 5.2 - base, 2.8, dressedStone, X0 - 1.9, (WT + 5.2 + base) / 2, F.z + s * (F.gateHW + 1.55));
    }
    // The hip roofs and raised arch remain visible at the horizon.
    for (const side of [-1,1]) {
      const x=X0-1.9,z=F.z+side*(F.gateHW+1.55),y=WT+5.2;
      const q=[[-1.86,-1.72],[-1.86,1.72],[1.86,1.72],[1.86,-1.72]].map(([u,v])=>[x+u,y,z+v]);
      art(kf,triangles(q.map((p,i)=>[p,q[(i+1)%4],[x,WT+9.6,z]])),SLATE,M(),A.slate);
    }
    block(2.8, WT + 1.2 - (Y + 3.7), F.gateHW * 2 + 0.02, dressedStone, X0 - 0.4, (WT + 1.2 + Y + 3.7) / 2, F.z, 0, 0, true);
    // Three-sided posts retain the open lookout profile and keep the one-draw far budget.
    const post = new THREE.CylinderGeometry(.20,.20,3.65,3,1,true);
    const canopy = (x,z,sx,sz) => {
      const inward=Math.atan2(-sz,-sx), zip=ZIP_ON && sx===1 && sz===-1;
      const keepClear=a=>Math.abs(Math.atan2(Math.sin(a-ZIP_A_NE),Math.cos(a-ZIP_A_NE)))>.57;
      for (const a of [inward+Math.PI*.61,inward+Math.PI,inward+Math.PI*1.39])
        if (!zip||keepClear(a)) W(kf,post.clone(),0xb3a186,M(x+Math.cos(a)*2.99,WT+1.82,z+Math.sin(a)*2.99,a),false);
    };
    const openTower = (x, z, rt, rb, bottom, top, roofR, roofH, roofY) => {
      W(kf, new THREE.CylinderGeometry(rt, rb, top - bottom, 6, 1, true), dressedStone, M(x, (top + bottom) / 2, z), false);
      art(kf,pavilion(roofR,roofH,4,true),roofTone,M(x,roofY,z),A.slate);
    };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x=F.x+sx*F.half,z=F.z+sz*F.half;
      openTower(x,z,3.4,3.8,base,WT+.08,3.95,3.4,WT+5.3);
      canopy(x,z,sx,sz);
    }
    post.dispose();
    block(F.keep.half * 2, F.keep.h + 1.4, F.keep.half * 2, dressedStone, F.keep.x, Y + (F.keep.h - 0.6) / 2, F.keep.z);
    { const x=F.keep.x+F.keep.half-.2,z=F.keep.z-F.keep.half+.2;
      W(kf,new THREE.CylinderGeometry(1.70,.42,1.78,6,1,true),dressedStone,M(x,Y+F.keep.h-2.13,z),false);
    }
    openTower(F.keep.x + F.keep.half - 0.2, F.keep.z - F.keep.half + 0.2, 1.6, 1.7,
      Y + F.keep.h - 1.25, Y + F.keep.h + 5.25, 1.9, 2.4, Y + F.keep.h + 7.0);
    if (COLISEUM_ON) buildCastleSilhouette(kf, LEG1, LAND, LEG2, 20.1, X0, Y);
    else {
      const stairRun = LEG1.z1 - LEG1.z0, stairRise = LEG1.y1 - Y20;
      block(LEG1.hw * 2, 2, Math.hypot(stairRun, stairRise), 0xb3a186, LEG1.x,
        (Y20 + LEG1.y1) / 2 - 1, (LEG1.z0 + LEG1.z1) / 2, 0, -Math.atan2(stairRise, stairRun));
    }
    far.add(kf.build(MATS, OUT));
    return far;
}
// Render-only rocky footing on the steep outer crown. Do not paint the yard or approach floor.
export function fortRidgeRock(x,z,h,slope) {
  if (h < 17.5 || h > 36.05 || slope < .28 || Math.abs(x-F.x)>31 || Math.abs(z-F.z)>26) return 0;
  const ring=Math.max(Math.abs(x-F.x),Math.abs(z-F.z)*1.12);
  return .81*sm(11.5,17,ring)*(1-sm(23,31,ring))*sm(17.5,26,h)*sm(.28,.70,slope);
}
export default {
  id: 'hilltop_fort', name: 'Hilltop Fort', rect: [-437, X1, -73, Z1],
  // The outer grid vertices behind the gate towers used to project
  // through the final steps. Lower only those shoulders of the hillside.
  terrain: { pads: [[X0, X1, Z0, Z1, F.y]], paths: [], cuts: [...(COLISEUM_ON ? [[-434,-77,20.1,-434,LEG1.z0,20.1,4],[-434,LEG1.z0,20.1,-434,-46.5,31,2.4],[-424,-48,35.12,-424,-40,35.12,.5]] : []), [LEG2.x0 - 1, LEG2.z, LEG1.y1, -427, LEG2.z, LEG1.y1 + (F.y - LEG1.y1) * 4.5 / (LEG2.x1 - LEG2.x0), LEG2.hw]] }, // leg 2 cut into the knoll: one even grade (0.45), no steep last metres
  register(h) {
    const { H } = h; Y20 = COLISEUM_ON ? 20.1 : H(LEG1.x, LEG1.z0);
    // the fort stair (2 legs + landing): treads of ~0.2 m
    const L1 = LEG1.z1 - LEG1.z0; P1 = stepProf(H, LEG1.x, LEG1.z0, LEG1.x, LEG1.z1, Y20, LEG1.y1, Math.ceil((LEG1.y1 - Y20) / 0.21));
    const firstFlight = { id: 'fort_stair_1', exactContact: true, treadApron: COLISEUM_ON?F.y:null, treadBevel: COLISEUM_ON&&!h.low, x: LEG1.x, z: (LEG1.z0 + LEG1.z1) / 2, hw: LEG1.hw, hl: L1 / 2, yaw: 0, y: P1[0], prof: P1, ya: Y20, yb: LEG1.y1 };
    h.addDeck(firstFlight);
    const turnDeck = { id: 'fort_landing', x: LAND.x, z: LAND.z, hw: LAND.hw, hl: LAND.hw, yaw: 0, y: LEG1.y1 };
    h.addDeck(turnDeck);
    const L2 = LEG2.x1 - LEG2.x0; P2 = stepProf(H, LEG2.x0, LEG2.z, LEG2.x1, LEG2.z, LEG1.y1, LEG1.y1 + (F.y - LEG1.y1) * (LEG2.x1 - LEG2.x0) / (X0 - LEG2.x0), Math.ceil((F.y - LEG1.y1) / 0.21 * (LEG2.x1 - LEG2.x0) / (X0 - LEG2.x0))).map(y => Math.min(y, F.y)); // reaches the yard level AT the gate line, flat through the arch
    const gateFlight = { id: 'fort_stair_2', exactContact: true, treadApron: COLISEUM_ON?F.y:null, treadBevel: COLISEUM_ON&&!h.low, x: (LEG2.x0 + LEG2.x1) / 2, z: LEG2.z, hw: LEG2.hw, hl: L2 / 2, yaw: Math.PI / 2, y: P2[0], prof: P2, ya: LEG1.y1, yb: F.y };
    h.addDeck(gateFlight);
    approach = [firstFlight, turnDeck, gateFlight];
    // stair parapets (colliders): leg 1 both sides, the landing's west + north edges, leg 2 both sides
    h.addBox(LEG1.x - LEG1.hw - 0.3, (LEG1.z0 + 3 + LEG1.z1) / 2, 0.5, L1 - 3, 0); h.addBox(LEG1.x + LEG1.hw + 0.3, (LEG1.z0 + 3 + LEG1.z1) / 2, 0.5, L1 - 3, 0);
    // The visible cheeks start at tread 3, ahead of the older continuous
    // guards. Cover only their missing lower sections with the real footprint
    // and height, leaving the open bottom approach and old collider IDs alone.
    { const d = L1 / P1.length;
      for (let i = 3; i < P1.length; i += 2) {
        const z = LEG1.z0 + (i + 0.5) * d;
        if (z - d - 0.025 >= LEG1.z0 + 3) break;
        for (const side of [-1,1]) h.addBox(LEG1.x + side * (LEG1.hw + 0.3), z, 0.5, 2 * d + 0.05, 0, { y0:P1[i], y1:P1[i] + 1 });
      }
    }
    h.addBox(LAND.x - LAND.hw - 0.3, LAND.z, 0.5, LAND.hw * 2 + 0.6, 0); h.addBox(LAND.x, LAND.z + LAND.hw + 0.3, LAND.hw * 2 + 0.6, 0.5, 0);
    for (const s of [-1, 1]) h.addBox((LEG2.x0 + X0) / 2, LEG2.z + s * (LEG2.hw + 0.3), X0 - LEG2.x0, 0.5, 0);
    // [fort-upper/v304] N/E/S wall-walk decks at WT; WEST split around the gate so y=36 LEG2 entry stays open.
    // Gate span uses HIGH_BRIDGES (setLayer) so y≈42 walkers get a continuous bridge while y=36 walkers see the yard floor.
    const wd = F.wall + RAMP, wc = F.half - wd / 2, TOWER_CLEAR = 5.0, paraSpan = F.half * 2 - 2 * TOWER_CLEAR;
    const gs = (F.half * 2 - F.gateHW * 2) / 2; // west curtain length each side of the gate
    h.addDeck({ id: 'fort_wall_n', x: F.x, z: F.z + wc, hw: F.half, hl: wd / 2, yaw: 0, y: WT });
    h.addDeck({ id: 'fort_wall_s', x: F.x, z: F.z - wc, hw: F.half, hl: wd / 2, yaw: 0, y: WT });
    h.addDeck({ id: 'fort_wall_e', x: F.x + wc, z: F.z, hw: wd / 2, hl: F.half, yaw: 0, y: WT });
    for (const s of [-1, 1]) h.addDeck({ id: 'fort_wall_w' + (s < 0 ? 's' : 'n'), x: F.x - wc, z: F.z + s * (F.gateHW + gs / 2), hw: wd / 2, hl: gs / 2, yaw: 0, y: WT });
    { const wx = F.x - wc, gz0 = F.z - F.gateHW, gz1 = F.z + F.gateHW;
      h.addHighBridge?.({ id: 'fort_gate_bridge', ax: wx, az: gz0, bx: wx, bz: gz1, L: F.gateHW * 2, yaw: 0, half: wd / 2 - 0.15, yAt: () => WT }); }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) h.addDeck({ id: 'fort_tower_' + sx + sz, x: F.x + sx * F.half, z: F.z + sz * F.half, r: 3.6, y: WT });
    // [v309] cantilevered zipline balcony deck + side guards on NE in-game turret [+1,-1]
    if (ZIP_ON) {
      const tx = F.x + F.half, tz = F.z - F.half, yaw = ZIP_A_NE;
      const ox = Math.cos(yaw), oz = Math.sin(yaw), sx = -oz, sz = ox; // side unit
      h.addDeck({ id: 'fort_zip_balc', x: tx + ox * 3.2, z: tz + oz * 3.2, yaw, hw: 1.5, hl: 1.7, y: WT });
      for (const s of [-1, 1]) h.addBox(tx + ox * 3.2 + sx * s * 1.5, tz + oz * 3.2 + sz * s * 1.5, 0.35, 2.8, -yaw);
    }
    // outer parapet colliders: N/S/E stop short of corner towers; WEST split around the gate (arch open at y=36)
    const sill={y0:-120,y1:WT+1.245};
    h.addBox(F.x, Z1 - 0.25, paraSpan, 0.5, 0,sill);
    h.addBox(F.x, Z0 + 0.25, paraSpan, 0.5, 0,sill);
    h.addBox(X1 - 0.25, F.z, 0.5, paraSpan, 0,sill);
    for (const s of [-1, 1]) h.addBox(X0 + 0.25, F.z + s * (F.gateHW + gs / 2), 0.5, gs, 0,{y0:-120,y1:WT+1.245,fortWestSill:true});
    // all 4 corner towers: outer ~210° rim colliders only; inner ~150° into the two wall-walks stays open
    // [v309] NE in-game turret [+1,-1]=(-395,-57): open ±0.42 rad embrasure toward Waterfall Hill zipline
    const zipA_NE = ZIP_A_NE;
    const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const tx = F.x + sx * F.half, tz = F.z + sz * F.half, inward = Math.atan2(-sz, -sx);
      const isZipTurret = ZIP_ON && sx === 1 && sz === -1;
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2; let d = a - inward; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        if (Math.abs(d) < Math.PI * 75 / 180) continue; // open mouth into the wall-walks
        if (isZipTurret && Math.abs(angDiff(a, zipA_NE)) < 0.55) continue; // zipline embrasure
        h.addBox(tx + Math.cos(a) * 3.15, tz + Math.sin(a) * 3.15, 0.85, 0.55, -a);
      }
    }
    // the north-wall stair (yard -> wall-walk)
    h.addDeck({ id: 'fort_rampart_stair', exactContact: true, treadOverhang: .0105, x: (NSTAIR.x0 + NSTAIR.x1) / 2, z: NSTAIR.z, hw: NSTAIR.hw, hl: (NSTAIR.x1 - NSTAIR.x0) / 2, yaw: Math.PI / 2, y: F.y, prof: Array.from({ length: NSTAIR.treads }, (_, k) => stairTop(k)), ya: F.y, yb: WT });
    // [hilltop] BANKSY 10:11 PM "steps up to the spyglass must connect": the rampart stair ended in mid-air at x -404 (a 6 m drop to the yard
    // beyond the top tread, the wall-walk only reachable by a sideways step through the cheek wall); a level landing runs on at the top into the
    // north wall-walk, which leads east to the NE tower (the spyglass): one continuous walk
    // [v267] BANKSY 10:47 AM falls through at top of stairs: hw/hl were SWAPPED under yaw π/2 (hl along x was only 1.45 m, so a ~1 m VOID
    // sat between the top tread at x -404 and the landing). Overlap the stair by 0.5 m for jump spam.
    // [v267b] BANKSY 10:55/10:56 AM stone upper level: landing fills the L into the north wall-walk (no yard visible through the junction).
    h.addDeck({ id: 'fort_rampart_land', x: -401.6, z: ((NSTAIR.z - NSTAIR.hw - 0.1) + Z1) / 2, hw: (Z1 - (NSTAIR.z - NSTAIR.hw - 0.1)) / 2, hl: 2.6, yaw: Math.PI / 2, y: WT }); // [fort-upper] overlap NSTAIR.x1 by 0.20 m only
    // [v267] rampart stair cheek colliders (visual cheeks had no footprint — jump sideways = 6 m drop to the yard)
    // [v276] BANKSY 12:02 PM "can't climb up to spy glass at all": full-span cheeks sealed the yard→stair mouth (south)
    // and pinched the top north step onto the landing. Leave ~4.5 m open at the bottom (entry) and ~2.0 m at the top
    // (stair → landing / wall-walk); cheeks only cover the fall-off mid-run.
    { const openBot = 4.5, openTop = 2.0, len = (NSTAIR.x1 - NSTAIR.x0) - openBot - openTop;
      const cx = NSTAIR.x0 + openBot + len / 2;
      // [v304] SOUTH cheek only (yard fall-off). North cheek removed: it sat at z≈-33.8 and with r=0.45
      // blocked the north-hug lane (z≈-34.4) — Attachment 1 stuck ~2-3 treads from the top when hugging the north wall.
      // NSTAIR sits fully in the courtyard south of fort_wall_n; no north fall-off collider needed.
      h.addBox(cx, NSTAIR.z - (NSTAIR.hw + 0.35), len, 0.4, 0); }
    // The west battery keeps its original parapet, and gains a sheltered inner
    // bypass and turning room. Leave both ends open to the round corner walks.
    const w=WEST_GALLERY;
    h.addDeck({id:'fort_battery_pass',x:(w.x0+w.x1)/2,z:F.z,hw:(w.x1-w.x0)/2,hl:(w.z1-w.z0)/2,y:WT,minLayer:WT-.57});
    h.addBox(w.x1-.10,F.z,.22,w.z1-w.z0-1.15,0,{y0:WT,y1:WT+1.03});
    h.addDeck({id:'fort_grand_stair',exactContact:true,treadOverhang:.0045,x:(G.x0+G.x1)/2,z:(G.z0+G.z1)/2,hw:(G.z1-G.z0)/2,hl:(G.x1-G.x0)/2,yaw:Math.PI/2,y:F.y,ya:F.y,yb:WT,prof:Array.from({length:G.n},(_,i)=>grandTop(i))});
    // Fit collision to the existing sloped handrails. Short height bands
    // leave the lower courtyard and both open mouths on their own layers.
    {
      const x0=G.x0+.25,x1=G.x1-.23,run=x1-x0,n=12;
      const e0=F.y+1.04,e1=WT+.86;
      for(const z of [G.z0-.07,G.z1+.07])for(let i=0;i<n;i++){
        const t=i/n,u=(i+1)/n;
        h.addBox(x0+run*(t+u)*.5,z,run/n,.16,0,{
          y0:e0+(e1-e0)*t-.86,y1:e0+(e1-e0)*u+.06
        });
      }
    }
    // Keep wall caps, the ascent, and its layered gallery.
    const K = F.keep, kw = K.wall, kt = F.y + K.h;
    const rectDeck = (id,a,b,c,d,y,minLayer) => h.addDeck({ id, x:(a+b)/2, z:(c+d)/2, hw:(b-a)/2, hl:(d-c)/2, yaw:0, y, minLayer });
    // The two new thresholds must not inherit the old keep-wall-top collision floor.
    rectDeck('fort_keep_n',U.x0,U.nx0,U.z1-kw,U.z1,kt);
    rectDeck('fort_keep_n_east',U.nx1,U.x1,U.z1-kw,U.z1,kt);
    rectDeck('fort_keep_e',U.x1-kw,U.x1,U.z0,U.ez0,kt);
    rectDeck('fort_keep_e_north',U.x1-kw,U.x1,U.ez1,U.z1,kt);
    for(const [id,a,b,c,d] of galleryFloor) rectDeck('fort_upper_'+id,a,b,c,d,U.y,U.y-.55);
    const band = (a,b,c,d,y0,y1) => h.addBox((a+b)/2,(c+d)/2,b-a,d-c,0,{y0,y1});
    for(const [a,b,c,d] of galleryRails)band(a,b,c,d,U.y+.03,U.y+1.02);
    band(U.nx0,U.nx1,U.z1-kw,U.z1,F.y-1,U.y-.31);
    band(U.x1-kw,U.x1,U.ez0,U.ez1,F.y-1,U.y-.31);
    // Two short plinth/guard runs prevent leaving the landing where there is
    // no floor; the new north gallery mouth itself remains completely open.
    const landEdge = NSTAIR.z-NSTAIR.hw-.1;
    band(-404.05,U.nx0,landEdge-.12,landEdge+.12,WT,WT+1.02);
    band(U.nx1,-399.1,landEdge-.12,landEdge+.12,WT,WT+1.02);
    h.addDeck({ id: 'fort_keep_s', x: K.x, z: K.z - K.half + kw / 2, hw: K.half, hl: kw / 2, yaw: 0, y: kt });
    const kg = (K.half * 2 - K.doorHW * 2) / 2; for (const s of [-1, 1]) h.addDeck({ id: 'fort_keep_w' + s, x: K.x - K.half + kw / 2, z: K.z + s * (K.doorHW + kg / 2), hw: kw / 2, hl: kg / 2, yaw: 0, y: kt });
    // props: well, table, mast, dummy, crates and west rampart carriages
    h.addCirc(F.x - 4, F.z + 6, 1.5); h.addCirc(MAST.x, MAST.z, 0.4); h.addCirc(F.x - 9, F.z - 8, 0.5);
    for (const g of FORT_BATTERY) h.addBox(g.x,g.z,1.25,1.31,0,{y0:WT,y1:WT+1.54}); // outer lane only
    h.addBox(F.x + 2.3, F.z - 8.7, 4.0, 2.6, 0);                                               // crates
    // [fort-upper] gatehouse flanking towers proud WEST of the curtain (clear of wall-walk + LEG2)
    for (const s of [-1, 1]) { const gx = X0 - 1.9, gz = F.z + s * (F.gateHW + 1.55);
      h.addBox(gx, gz, 3.0, 2.8, 0);
      h.addDeck({ id: 'fort_gatetower_' + s, x: gx, z: gz, hw: 1.5, hl: 1.4, yaw: 0, y: WT + 4.45 }); }
    h.poi('fort', 'Hilltop Fort', F.x, F.z, { clear: 22 }); h.poi('fort_stair', 'Fort stair', LEG1.x, (LEG1.z0 + LEG1.z1) / 2, { clear: 6 });
    h.INTERACT.push({ id: 'fort_table', area: 'hilltop_fort', x: CHART.x-.8, z: CHART.z, r: 1.5, label: 'E · COURTYARD CHART' });
    h.INTERACT.push({ id: 'fort_flag', area: 'hilltop_fort', x: MAST.x + 1.2, z: MAST.z, r: 2.4, label: 'E · RAISE THE COLOURS' });
    // [fort-upper] spacious NE lookout bastion — spyglass centred, large pad + interact
    h.addDeck({ id: 'fort_spy_pad', x: SPY.x, z: SPY.z, r: 2.6, y: WT });
    h.INTERACT.push({ id: 'fort_spyglass', area: 'hilltop_fort', x: SPY.x, z: SPY.z, r: 2.6, y: WT, yReach: 1.05, scopeFloor: WT, scopeX: SPY_NOSE*Math.sin(SPY_YAW), scopeZ: SPY_NOSE*Math.cos(SPY_YAW), scopeEye: SPY_EYE, scopeYaw: SPY_YAW, scopePitch: SPY_PITCH, label: 'E · USE SPYGLASS' });
  },
  buildFar: buildFortFar,
  farShowFloor: 300, // [harbor-skyline] keep this one very cheap proxy readable on Phone Auto
  // Keep direct spawns inside the fort synchronous. Normal approaches
  // build off-scene while the existing skyline stays visible.
  immediateRadius: 18,
  build(ctx) {
    const steps = this.buildSteps(ctx);
    let r;
    do { r = steps.next(); } while (!r.done);
    return r.value;
  },
  *buildSteps({ MATS, OUT, low, H, farPreview }) {
    const k = new Kit(), near = new THREE.Group(), far = farPreview || buildFortFar({ MATS, OUT }); near.name = 'area_fort';
    const Y = F.y, base = Y - 6, signs = [];
    const hi = !low; // desktop gets the full dress; phones skip half the trim
    if (COLISEUM_ON && approach) {
      k.detail('fort_castle_ascent', () => buildCastleAscent(k, H, low, approach));
      // Preserve the original numeric keys for the curtain, props and keep.
      // Two pieces per step, both cheek runs and six landing/sign pieces.
      k.pn += 2*(P1.length+P2.length)+2*Math.ceil((P1.length-3)/2)+2*Math.ceil(P2.length/2)+6;
    } else {
      // stair legs: one masonry block per tread (top = the tread you stand on, down to the lowest ground under it) + parapets
      // One exposed top plane per tread. The masonry keys into the coping
      // below that plane; only the coping's top is at the registered y.
      // Keep the lip across the flight, never along it into an adjoining tread.
      const tread = (x,z,w,d,top,run='landing') => {
        const bodyTop=top-.079;
        const lo=Math.min(bodyTop-.04,H(x-w/2,z-d/2)-.6,H(x+w/2,z+d/2)-.6,H(x,z)-.6);
        art(k,box(w,bodyTop-lo,d),FOOT_STONE,M(x,(bodyTop+lo)/2,z),A.ashlar);
        // Through the arch the last steps share the flat y=36 yard pad.
        // Raise only that rendered coping, without moving the walking height.
        const capTop=run==='x' && top>=Y-1e-6 ? top+.025 : top;
        art(k,box(w+(run==='z'?.1:0),.12,d+(run==='x'?.1:0)),SALT_EDGE,M(x,capTop-.06,z),A.trim);
      };
      // The cheek stones abut at their seams instead of overlapping on the
      // same plane. Keep the existing small extension at each free end only.
      const cheekSpan = (center, d, i, first, n) => {
        const before = i === first ? .025 : 0, after = i + 2 >= n ? .025 : 0;
        return [center + (after-before) / 2, 2 * d + before + after];
      };
      { const L = LEG1.z1 - LEG1.z0, n = P1.length; for (let i = 0; i < n; i++) tread(LEG1.x, LEG1.z0 + (i + 0.5) * L / n, LEG1.hw * 2, L / n, P1[i], 'z');
        for (const s of [-1, 1]) for (let i = 3; i < n; i += 2) { const [z, span] = cheekSpan(LEG1.z0 + (i + 0.5) * L / n, L / n, i, 3, n), y = P1[i]; W(k, box(0.5, 1.0, span), 0xb3a186, M(LEG1.x + s * (LEG1.hw + 0.3), y + 0.5, z), i % 6 === 3); } }
      { const y = P1[P1.length - 1]; tread(LAND.x, LAND.z, LAND.hw * 2, LAND.hw * 2, y); W(k, box(0.5, 1.0, LAND.hw * 2 + 0.6), 0xb3a186, M(LAND.x - LAND.hw - 0.3, y + 0.5, LAND.z)); W(k, box(LAND.hw * 2 + 0.6, 1.0, 0.5), 0xb3a186, M(LAND.x, y + 0.5, LAND.z + LAND.hw + 0.3));
        // a lamp on the landing + a TO THE FORT fingerboard
        if(!COLISEUM_ON) { W(k, cyl(0.1, 0.13, 3.2, 6), C.IRON, M(LAND.x - LAND.hw - 0.3, y + 2.6, LAND.z + LAND.hw + 0.3)); W(k, box(0.5, 0.6, 0.5), 0xffd27a, M(LAND.x - LAND.hw - 0.3, y + 4.3, LAND.z + LAND.hw + 0.3), false); }
        W(k, cyl(0.08, 0.1, 2.4, 5), C.WOOD_D, M(LAND.x + 1.6, y + 1.2, LAND.z - 1.6)); W(k, box(1.6, 0.5, 0.08), C.WOOD, M(LAND.x + 2.3, y + 2.2, LAND.z - 1.6), false);
        if (hi) signs.push([1.45, 0.38, new THREE.Matrix4().compose(new THREE.Vector3(LAND.x + 2.3, y + 2.2, LAND.z - 1.55), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1))]); }
      { const L = LEG2.x1 - LEG2.x0, n = P2.length; for (let i = 0; i < n; i++) tread(LEG2.x0 + (i + 0.5) * L / n, LEG2.z, L / n, LEG2.hw * 2, P2[i], 'x');
        for (const s of [-1, 1]) for (let i = 0; i < n; i += 2) { const [x, span] = cheekSpan(LEG2.x0 + (i + 0.5) * L / n, L / n, i, 0, n), y = P2[i]; W(k, box(span, 1.0, 0.5), 0xb3a186, M(x, y + 0.5, LEG2.z + s * (LEG2.hw + 0.3)), i % 6 === 0); } }
    }
    yield;
    // curtain walls: body tops at WT - walkH so the monolithic walk floor sits flush (no z-fight). [fort-upper]
    const walkH = 0.36, WW = F.wall + RAMP, TOWER_CLEAR = 5.0, paraSpan = F.half * 2 - 2 * TOWER_CLEAR;
    const wall = (x,z,w,d)=>{art(k,box(w,WT-walkH-base,d),p=>p.y<-.9?FOOT_STONE:KEEP_WARM,M(x,(WT-walkH+base)/2,z),A.ashlar,true);};
    const wd = F.wall, gs = (F.half * 2 - F.gateHW * 2) / 2;
    wall(F.x, Z1 - wd / 2, F.half * 2, wd); wall(F.x, Z0 + wd / 2, F.half * 2, wd); wall(X1 - wd / 2, F.z, wd, F.half * 2);
    for (const s of [-1, 1]) wall(X0 + wd / 2, F.z + s * (F.gateHW + gs / 2), wd, gs);
    // Original fitted wall panels on all four sides: molded base and coping,
    // outward-facing pilasters stop before tower mouths and the two gate jambs.
    k.detail('fort_curtain_facings',()=>{
      const panel=(x,z,span,yaw)=>{
        const xf=(u,v)=>[x+Math.cos(yaw)*u+Math.sin(yaw)*v,z-Math.sin(yaw)*u+Math.cos(yaw)*v];
        for(const [y,h,d,c,tag] of [[Y-.1,1.36,.25,FOOT_STONE,A.ashlar],[Y+.65,.22,.36,SALT_EDGE,A.trim],
          [WT-.98,.23,.31,SALT_EDGE,A.trim],[WT-.59,.19,.27,FOOT_STONE,A.trim]]){
          const [px,pz]=xf(0,d/2);
          art(k,box(span,h,d),c,M(px,y,pz,yaw),tag);
        }
        for(const pitch of (hi?[-.33,-.16,.16,.33]:[-.26,.26])){
          const [px,pz]=xf(span*pitch,.15);
          art(k,box(.44,4.78,.29),KEEP_WARM,M(px,Y+3.07,pz,yaw),A.trim);
          art(k,box(.65,.19,.39),SALT_EDGE,M(px,Y+5.53,pz,yaw),A.trim);
        }
      };
      panel(F.x,Z0,17,Math.PI);panel(F.x,Z1,17,0);panel(X1,F.z,17,Math.PI/2);
      for(const side of [-1,1])panel(X0,F.z+side*6.72,7.9,-Math.PI/2);
    });
    yield;
    // bridging slab across the west gate at walk height (arch below stays open; soffit ~40.7)
    W(k, box(wd, walkH + 0.55, F.gateHW * 2 + 0.5), 0xd5c5a7, M(X0 + wd / 2, WT - walkH / 2 - 0.1, F.z), false);
    // outer parapet + merlons stop short of all 4 corner towers
    const para = (x, z, w, d, h = 1.25) => { W(k, box(w, h, d), 0xb3a186, M(x, WT + h/2 - .005, z)); };
    para(F.x, Z1 - 0.28, paraSpan, 0.55); para(F.x, Z0 + 0.28, paraSpan, 0.55);
    para(X1 - 0.28, F.z, 0.55, paraSpan);
    // [v304] west outer parapet + TRIM + arrow slits SPLIT around the gate — never float bars across the arch (Attachment 2)
    for (const s of [-1,1]){
      let cursor=F.z+s*F.gateHW;const finish=F.z+s*(F.gateHW+gs);
      for(const g of FORT_BATTERY.filter(g=>Math.sign(g.z-F.z)===s)){
        const a=g.z-s*.70,b=g.z+s*.70;
        para(X0+.28,(cursor+a)/2,.55,Math.abs(a-cursor));
        para(X0+.28,g.z,.55,1.4,.76);cursor=b;
      }
      para(X0+.28,(cursor+finish)/2,.55,Math.abs(finish-cursor));
    }
    { const w=WEST_GALLERY,len=w.z1-w.z0,oldInner=X0+F.wall+RAMP,x=(oldInner+w.x1)/2;
      // Physical decks overlap for stable feet; art meets at the exact existing edge.
      art(k,box(w.x1-oldInner,.32,len),KEEP_WARM,M(x,WT-.16,F.z),A.ashlar);
      art(k,box(.22,.23,len-1.15),FOOT_STONE,M(w.x1-.10,WT+.113,F.z),A.ashlar);
      art(k,box(.25,.11,len-1.15),SALT_EDGE,M(w.x1-.10,WT+.994,F.z),A.trim);
      for(let i=0,n=hi?23:11;i<n;i++){
        const z=w.z0+.58+(len-1.16)*(i+.5)/n;
        art(k,box(.116,.80,.116),COPPER,M(w.x1-.10,WT+.56,z),A.iron);
      }
      for(const z of [F.z-8,F.z-4,F.z+4,F.z+8])
        art(k,box(1.65,.42,.31),FOOT_STONE,M(x,WT-.5,z,0,0,-.28),A.ashlar);
    }
    // horizontal banding + arrow slots (outer faces); west uses gs strips either side of the gate
    for (const yy of [Y + 1.6, Y + 3.8]) {
      W(k, box(paraSpan + 0.08, 0.22, 0.18), TRIM, M(F.x, yy, Z1 + 0.05), false); W(k, box(paraSpan + 0.08, 0.22, 0.18), TRIM, M(F.x, yy, Z0 - 0.05), false);
      W(k, box(0.18, 0.22, paraSpan + 0.08), TRIM, M(X1 + 0.05, yy, F.z), false);
      for (const s of [-1, 1]) W(k, box(0.18, 0.22, gs + 0.08), TRIM, M(X0 - 0.05, yy, F.z + s * (F.gateHW + gs / 2)), false);
    }
    if (hi) {
      for (let i = 0; i < 5; i++) { const u = -paraSpan / 2 + 1.2 + i * (paraSpan - 2.4) / 4; W(k, box(0.45, 1.1, 0.18), 0x1b1d22, M(F.x + u, Y + 2.7, Z1 + 0.08), false); W(k, box(0.45, 1.1, 0.18), 0x1b1d22, M(F.x + u, Y + 2.7, Z0 - 0.08), false); W(k, box(0.18, 1.1, 0.45), 0x1b1d22, M(X1 + 0.08, Y + 2.7, F.z + u), false); }
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) W(k, box(0.18, 1.1, 0.45), 0x1b1d22, M(X0 - 0.08, Y + 2.7, F.z + s * (F.gateHW + 2.2 + i * 3.2)), false);
    }
    yield;
    // merlons with coping caps — stop short of corner towers; west stops at the gate mouth
    const cren = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.floor(L / 1.55); for (let i = 0; i < n; i += 2) { const u = (i + 0.5) / n, x = ax + (bx - ax) * u, z = az + (bz - az) * u;
      W(k, box(0.85, 1.05, 0.85), 0xb3a186, M(x, WT + 1.7, z), false); W(k, box(0.95, 0.16, 0.95), TRIM, M(x, WT + 2.28, z), false); } };
    for(const line of CURTAIN_LINES)cren(...line);
    yield;
    // [fort-upper] BANKSY: ENTIRE upper level = ONE seamless castle STONE ShapeGeometry (added AFTER Kit merge — Kit merge NaNs Shape/Extrude).
    // Outer contour = 26×26 curtain with r=3.7 arcs at all 4 corner towers; inner hole = courtyard notched south around NSTAIR landing.
    // Support slabs (outline OFF, non-overlapping) sit under the seamless top so phones/low still read thickness.
    // These slabs have to overlap the round decks, not stop at the
    // parapet's 5 m opening. Stagger the soffit elevations where caps overlap.
    const walkSpan = F.half * 2 - 2 * 1.40;
    const sf = (x, z, w, d, h=walkH) => { W(k, box(w, h, d), 0xd5c5a7, M(x, WT - h / 2, z), false); };
    sf(F.x, F.z + (F.half - WW / 2), walkSpan, WW, walkH+.012); // N
    sf(F.x, F.z - (F.half - WW / 2), walkSpan, WW, walkH+.012); // S
    sf(F.x + (F.half - WW / 2), F.z, WW, walkSpan, walkH+.024); // E
    sf(F.x - (F.half - WW / 2), F.z, WW, walkSpan, walkH+.024); // W continuous over gate
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) W(k, cyl(3.55, 3.55, walkH, 20), 0xd5c5a7, M(F.x + sx * F.half, WT - walkH / 2, F.z + sz * F.half), false);
    // [fort-upper] landing notch ONLY (NSTAIR x=-416..-404 stays open to sky — no stone ceiling over the stair)
    const hx0 = X0 + WW, hx1 = X1 - WW, hz0 = Z0 + WW, hz1 = Z1 - WW;
    const sx0 = -404.05, sx1 = -399.1, szS = NSTAIR.z - NSTAIR.hw - 0.25;
    sf((sx0 + sx1) / 2, (szS + hz1) / 2, sx1 - sx0, hz1 - szS); // landing support under the notch only
    // Outer loop is the union of the square and four bastion circles.
    // Between tangent points each castle corner traverses the OUTER 270°.
    const TR = 3.62, sh = new THREE.Shape();
    sh.moveTo(X0+TR,Z1); sh.lineTo(X1-TR,Z1); sh.absarc(X1,Z1,TR,Math.PI,-Math.PI/2,true);
    sh.lineTo(X1,Z0+TR); sh.absarc(X1,Z0,TR,Math.PI/2,-Math.PI,true);
    sh.lineTo(X0+TR,Z0); sh.absarc(X0,Z0,TR,0,-Math.PI*1.5,true);
    sh.lineTo(X0,Z1-TR); sh.absarc(X0,Z1,TR,-Math.PI/2,-Math.PI*2,true);
    sh.closePath();
    const hole = new THREE.Path();
    hole.moveTo(hx0,hz0); hole.lineTo(hx0,hz1); hole.lineTo(sx0,hz1); hole.lineTo(sx0,szS);
    hole.lineTo(sx1,szS); hole.lineTo(sx1,hz1); hole.lineTo(hx1,hz1); hole.lineTo(hx1,hz0); hole.closePath();
    sh.holes.push(hole);
    const walkTopGeo = new THREE.ShapeGeometry(sh,low?12:18);
    // Shape's +Z faces rotate downward when its XY coordinates map onto XZ.
    // Reverse triangle winding so an above-floor view sees the stone.
    walkTopGeo.rotateX(Math.PI/2); walkTopGeo.translate(0,WT+.02,0);
    const wi=walkTopGeo.index;
    for(let i=0;i<wi.count;i+=3){const a=wi.getX(i);wi.setX(i,wi.getX(i+1));wi.setX(i+1,a);}
    walkTopGeo.computeVertexNormals();
    // inner stone kerb (0.42 m) along courtyard edge of all 4 walls + landing drop-off — NEVER across wall-walk / towers / NSTAIR
    const kerb = (x, z, w, d) => { W(k, box(w, 0.42, d), 0xb3a186, M(x, WT + 0.16, z), false); W(k, box(w + 0.04, 0.07, d + 0.04), TRIM, M(x, WT + 0.40, z), false); };
    const ki = F.half - WW, kx0 = X0 + WW + 0.15, kx1 = X1 - WW - 0.15, kz0 = Z0 + WW + 0.15, kz1 = Z1 - WW - 0.15;
    // north kerb split around landing mouth (stair itself stays clear)
    { const g0 = sx0 - 0.1, g1 = sx1 + 0.1;
      kerb((kx0 + g0) / 2, kz1, Math.max(0.5, g0 - kx0), 0.32);
      kerb((g1 + kx1) / 2, kz1, Math.max(0.5, kx1 - g1), 0.32);
      for(const [a,b] of [[sx0,U.nx0],[U.nx1,sx1]]) if (b-a>.2) kerb((a+b)/2,szS+.16,b-a,.32); // gallery threshold opens in the old landing guard
      kerb(sx1 - 0.16, (szS + kz1) / 2, 0.32, Math.max(0.5, kz1 - szS)); // east edge of landing
    }
    kerb(F.x, kz0, kx1 - kx0, 0.32); // south
    for(const [a,b] of [[kz0,U.ez0],[U.ez1,kz1]])kerb(kx1,(a+b)/2,.32,b-a); // east bridge mouth
    kerb(kx0, F.z, 0.32, kz1 - kz0); // west (continuous over gate — inner face)
    // corner towers: round body + outer-arc crenels/canopy posts only (inner ~150° into wall-walks stays open). [fort-upper]
    // [v309] NE in-game [+1,-1] opens merlon embrasure toward waterfall zipline; nudge canopy posts clear of the gap
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = F.x + sx * F.half, z = F.z + sz * F.half, inward = Math.atan2(-sz, -sx);
      yield;
      const open = (a) => { let d = a - inward; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return Math.abs(d) < Math.PI * 75 / 180; };
      const isZipTurret = ZIP_ON && sx === 1 && sz === -1;
      const zipGap = (a) => { if (!isZipTurret) return false; let d = a - ZIP_A_NE; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return Math.abs(d) < 0.55; };
      W(k, cyl(3.4, 3.8, (WT - walkH) - base, 12), 0xd5c5a7, M(x, ((WT - walkH) + base) / 2, z));
      for (const yy of [Y + 1.8, Y + 4.2]) W(k, cyl(3.61, 3.61, 0.16, 12), SALT_EDGE, M(x, yy, z), false);
      // Preserve keys for the retired tower slit boxes. Lancets now follow each facet.
      if (hi) for (let i=0;i<4;i++) {
        const a=i*Math.PI/2+.4;
        if(!open(a)&&!zipGap(a))k.pn++;
      }
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; if (open(a) || zipGap(a)) continue; W(k, box(0.95, 1.05, 0.65), 0xb3a186, M(x + Math.cos(a) * 3.2, WT + 0.55, z + Math.sin(a) * 3.2, -a), false); W(k, box(1.05, 0.14, 0.75), TRIM, M(x + Math.cos(a) * 3.2, WT + 1.12, z + Math.sin(a) * 3.2, -a), false); }
      // canopy posts on outer arc at r=3.15 — never inside wall-walk mouths; [v309] keep ≥0.50 rad clear of zip embrasure
      for (let a of [inward + Math.PI * 0.55, inward + Math.PI * 0.9, inward + Math.PI * 1.1, inward + Math.PI * 1.45]) {
        if (isZipTurret) {
          let d = a - ZIP_A_NE; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
          if (Math.abs(d) < 0.58) a = ZIP_A_NE + (d >= 0 ? 0.58 : -0.58);
        }
        W(k, cyl(0.16, 0.18, 3.6, 6), 0xb3a186, M(x + Math.cos(a) * 3.15, WT + 1.8, z + Math.sin(a) * 3.15), false);
      }
      art(k,pavilion(3.95,3.4,hi?12:8),roofTone,M(x,WT+5.3,z),A.slate,true);
      art(k,cyl(3.77,3.87,.19,hi?12:8),SLATE_D,M(x,WT+3.63,z),A.slate);
      if (hi) k.detail('roof_'+x+'_'+z, () => {
        for (let j=0;j<3;j++) {
          const radius = [3.41,2.37,1.13][j];
          art(k,cyl(radius-.05,radius+.09,.11,12),j===2?COPPER:SLATE_D,M(x,WT+4.25+j*.80,z),j===2?A.iron:A.slate);
        }
      });
      W(k, ball(0.28, 8, 6), C.GOLD, M(x, WT + 7.15, z), false); W(k, cyl(0.04, 0.04, 0.9, 4), C.IRON, M(x, WT + 7.6, z), false); W(k, box(0.04, 0.45, 0.7), RED_B, M(x, WT + 7.9, z + 0.3), false); }
    yield;
    // gatehouse: two taller square towers proud west of curtain (clear of wall-walk). [fort-upper]
    for (const s of [-1, 1]) { const z = F.z + s * (F.gateHW + 1.55), gx = X0 - 1.9;
      W(k, box(3.0, WT + 5.2 - base, 2.8), 0xb3a186, M(gx, (WT + 5.2 + base) / 2, z));
      // stepped corbel collar + crenellated cap
      W(k, box(3.7, 0.28, 3.1), TRIM, M(gx, WT + 4.55, z), false); W(k, box(3.9, 0.22, 3.3), 0xd5c5a7, M(gx, WT + 4.85, z), false);
      for (let i = 0; i < 3; i++) for (const side of [-1, 1]) W(k, box(0.7, 0.9, 0.55), 0xb3a186, M(gx + side * (1.1 - i * 0.05), WT + 5.4, z - 1.1 + i * 1.1), false);
      W(k, box(3.6, 0.18, 3.0), TRIM, M(gx, WT + 5.95, z), false);
      // quoin edges + banding
      for (const qx of [-1.55, 1.55]) for (const qz of [-1.25, 1.25]) W(k, box(0.35, WT + 5 - base, 0.35), TRIM, M(gx + qx, (WT + 5 + base) / 2, z + qz), false);
      for (const yy of [Y + 2.0, Y + 4.5, WT + 1.5]) W(k, box(3.55, 0.2, 2.95), yy > WT ? GOLD_D : 0xd5c5a7, M(gx, yy, z), false);
      if (hi) for (const yy of [Y + 3.0, WT + 0.5]) W(k, box(0.55, 1.2, 0.18), 0x1b1d22, M(gx - 1.75, yy, z), false);
      // Present the standards on the outside face, beyond the stone bands.
      const face = gx - 1.85;
      k.detail('gate_trim_'+s, () => {
        if (hi) {
          for (let j=0;j<5;j++) for (const side of [-1,1]) {
            W(k,box(0.42,0.56,0.45),j%2 ? TRIM : 0xd5c5a7,M(gx-1.51,WT+1.95+j*0.58,z+side*1.22),false);
          }
          for (const side of [-1,1]) {
            W(k,box(0.08,3.36,0.056),GOLD_D,M(face-0.05,WT-1.4,z+side*0.68),false);
          }
        }
      });
      const badge = new THREE.Mesh(new THREE.PlaneGeometry(1.29,1.29*340/512),pfpFlagMaterial());
      badge.position.set(face-.066,WT-1.12,z);
      badge.rotation.y=-Math.PI/2;
      badge.name = 'fort_crest_'+s; near.add(badge);
      W(k, box(0.08, 3.4, 1.5), s < 0 ? C.RED : 0x1a1a1a, M(face, WT - 1.4, z), false); W(k, box(0.1, 0.12, 1.55), C.GOLD, M(face, WT + 0.35, z), false);
      for (let i = 0; i < 5; i++) W(k, box(0.06, 0.25, 0.12), C.GOLD, M(face, WT - 3.2, z - 0.6 + i * 0.3), false);
      // wall lantern
      W(k, box(0.8, 0.08, 0.08), C.IRON, M(face, WT - 0.2, z + s * 1.06), false); W(k, box(0.32, 0.42, 0.32), 0xffd27a, M(face-0.34, WT - 0.5, z + s * 1.06), false); W(k, box(0.4, 0.08, 0.4), C.IRON, M(face-0.34, WT - 0.25, z + s * 1.06), false); }
    yield;
    // arch lintel + voussoirs + raised portcullis
    W(k, box(1.6, 1.14, F.gateHW * 2 + 0.4), 0xb3a186, M(X0 + 0.8, 41.07, F.z)); W(k, box(0.7, 0.7, F.gateHW * 2 + 0.2), TRIM, M(X0 - 1.05, 40.7 - 0.35, F.z), false); // lintel top = WT-walkH=41.64; soffit ~40.5; flush inside curtain
    if (hi) for (let i = -2; i <= 2; i++) W(k, box(0.55, 0.55, 0.45), TRIM, M(X0 - 0.55, WT - 0.55, F.z + i * 0.75), false); // voussoir row
    for (let i = 0; i < 6; i++) W(k, box(0.12, 1.7, 0.12), C.IRON, M(X0 - 0.2, WT - 2.2, F.z - F.gateHW + 0.3 + i * (F.gateHW * 2 - 0.6) / 5), false);
    W(k, box(0.12, 0.12, F.gateHW * 2 - 0.4), C.IRON, M(X0 - 0.2, WT - 3.0, F.z), false);
    // chains holding the portcullis
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) W(k, cyl(0.04, 0.04, 0.22, 5), C.IRON, M(X0 - 0.55, WT - 0.4 - i * 0.28, F.z + s * (F.gateHW - 0.3)), false);
    // HILLTOP FORT board on outer west face (flush under parapet — never onto the wall-walk)
    W(k, box(0.14, 1.1, 4.4), C.WOOD_D, M(X0 - 0.35, WT - 0.55, F.z)); W(k, box(0.16, 0.12, 4.55), C.GOLD, M(X0 - 0.33, WT + 0.05, F.z), false); W(k, box(0.16, 0.12, 4.55), C.GOLD, M(X0 - 0.33, WT - 1.15, F.z), false);
    k.detail('fort_crown_gate',()=>{
      citadel(k,low,H);
      art(k,box(.152,1.0,4.24),SLATE_D,M(X0-3.557,42.58,F.z),0);
      for(const s of [-1,1])art(k,box(.184,.097,4.28),GOLD_D,M(X0-3.57,42.58+s*.505,F.z),0);
    });
    signs.push([4.08, 0.868, new THREE.Matrix4().compose(new THREE.Vector3(X0 - 3.66, 42.58, F.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2), new THREE.Vector3(1, 1, 1))]);
    k.detail('fort_gate_voussoirs',()=>{
      cutArch(k,X0-.28,.19,F.z,40.58,2.16,.61,.32,hi?15:9);
      for(const s of [-1,1]){
        art(k,box(.27,4.24,.35),SALT_EDGE,M(X0-1.06,Y+2.39,F.z+s*2.38),A.trim);
        art(k,box(.37,.28,.49),KEEP_WARM,M(X0-1.06,Y+.24,F.z+s*2.38),A.ashlar);
        art(k,box(.45,.22,.51),SALT_EDGE,M(X0-1.06,40.48,F.z+s*2.38),A.trim);
      }
    });
    // wooden gate leaves (concept B3): plank doors with iron straps + studs, swung open into the yard
    for (const s of [-1, 1]) { const z = F.z + s * (F.gateHW + 0.08);
      W(k, box(2.15, 4.6, 0.2), C.WOOD_D, M(X0 + 2.85, Y + 2.3, z)); for (const yy of [0.7, 2.3, 3.9]) W(k, box(2.2, 0.18, 0.26), C.IRON, M(X0 + 2.85, Y + yy, z), false);
      if (hi) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) W(k, ball(0.06, 6, 4), C.IRON, M(X0 + 2.4 + c * 0.35, Y + 1.1 + r * 1.2, z + s * 0.12), false);
      W(k, box(0.32, 5.1, 0.32), C.WOOD, M(X0 + 1.75, Y + 2.55, z), false); W(k, box(0.18, 0.5, 0.18), C.IRON, M(X0 + 3.7, Y + 2.3, z + s * 0.05), false); }
    yield;
    // yard floor: packed earth + ring of flagstones + inner cobble ring around the mast
    W(k, box(F.half * 2 - 2 * wd, 0.1, F.half * 2 - 2 * wd), 0xb9a68a, M(F.x, Y - 0.025, F.z), false);
    // The old buried scatter no longer allocates geometry.
    for(let i=0;i<(hi?48:24);i++)if(Math.hypot(hash(i,3)*20-10,hash(i,4)*20-10)>=3.2)k.pn++;
    k.detail('fort_processional_court',()=>{
      const laneZ=F.z,lx0=X0+2.5,lx1=F.keep.x-F.keep.half-.02;
      const pts=hi?12:7;
      for(let j=0;j<pts;j++){
        const left=lx0+(lx1-lx0)*j/pts,right=lx0+(lx1-lx0)*(j+1)/pts;
        art(k,box(right-left-.024,.035,2.64),QUAY_TILE[j%4],M((left+right)/2,Y+.024,laneZ),A.cobble);
      }
      for(const side of [-1,1])
        art(k,box(lx1-lx0,.045,.22),QUAY_INLAY,M((lx0+lx1)/2,Y+.026,laneZ+side*1.40),A.trim);
      pavingRing(k,MAST.x,Y+.04,MAST.z,2.37,3.15,hi?28:14);
      pavingRing(k,MAST.x,Y+.041,MAST.z,3.15,3.29,hi?28:14);
      // A dry dressed drain beside the service yard, not a trench or a collider.
      for(const s of [-1,1])for(let i=0;i<(hi?10:5);i++){
        const n=hi?10:5;
        art(k,box(9.1/n-.022,.033,.43),QUAY_TILE[(i+s+4)%4],M(F.x-1.5+i*(9.1/n),Y+.021,F.z+s*9.2),A.trim);
      }
    });
    // raised circular flag base (concept: centre of courtyard)
    W(k, cyl(2.2, 2.4, 0.35, 16), 0xb3a186, M(MAST.x, Y + 0.18, MAST.z)); W(k, cyl(1.7, 1.7, 0.12, 16), TRIM, M(MAST.x, Y + 0.4, MAST.z), false);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; W(k, box(0.35, 0.28, 0.5), 0xd5c5a7, M(MAST.x + Math.cos(a) * 2.15, Y + 0.2, MAST.z + Math.sin(a) * 2.15, -a), false); }
    yield;
    // Readable open stone flight: 32 even saltstone noses, an uninterrupted
    // center aisle, and an oak handrail kept off both passage mouths.
    { const n=NSTAIR.treads,L=NSTAIR.x1-NSTAIR.x0,p=L/n;
      for(let i=0;i<n;i++){
        const x=NSTAIR.x0+(i+.5)*p,top=stairTop(i);
        art(k,box(p+.012,top-Y+.1,NSTAIR.hw*2),QUAY_TILE[i%4],M(x,(top+Y-.1)/2,NSTAIR.z),A.trim);
        art(k,box(.105,.065,NSTAIR.hw*2+.045),SALT_EDGE,M(x-p/2+.042,top-.031,NSTAIR.z),A.trim);
      }
      const railZ=NSTAIR.z-NSTAIR.hw-.34, a=NSTAIR.x0+4.5,b=NSTAIR.x1-2,ya=Y+6*(a-NSTAIR.x0)/L+.94,yb=Y+6*(b-NSTAIR.x0)/L+.94;
      art(k,box(Math.hypot(b-a,yb-ya),.13,.19),OAK,M((a+b)/2,(ya+yb)/2,railZ,0,0,Math.atan2(yb-ya,b-a)),A.wood);
      for(let i=0;i<4;i++){
        const x=a+(b-a)*i/3,top=Y+6*(x-NSTAIR.x0)/L;
        art(k,box(.17,.96,.22),FOOT_STONE,M(x,top+.45,railZ),A.ashlar);
        art(k,box(.24,.084,.29),COPPER,M(x,top+.91,railZ),A.iron);
      }
      W(k,cyl(.08,.1,2.6,5),C.IRON,M(NSTAIR.x0+.4,Y+1.3,NSTAIR.z-NSTAIR.hw-.55));
      W(k,box(.4,.5,.4),0xffd27a,M(NSTAIR.x0+.4,Y+2.7,NSTAIR.z-NSTAIR.hw-.55),false);
      // [fort-upper] landing under-masonry: south face + east face only (NO west wall — stairs come up at sx0)
      { const z0 = szS + 0.25, z1 = hz1, lx = (sx0 + sx1) / 2, lw = sx1 - sx0, lz = (z0 + z1) / 2, ld = Math.max(0.8, z1 - z0);
        W(k, box(lw, WT - Y - 0.15, 0.7), 0xb3a186, M(lx, (WT + Y) / 2 - 0.05, z0), false); // south face
        W(k, box(0.7, WT - Y - 0.15, ld), 0xb3a186, M(sx1 - 0.25, (WT + Y) / 2 - 0.05, lz), false); } // east face
    }
    yield;
    // the keep: taller dress, quoins, windows, stair-hall doorway, landings, corner lookout turret (concept round tower)
    { const K = F.keep, kw = K.wall, kt = Y + K.h, kg = (K.half * 2 - K.doorHW * 2) / 2;
      const solid = (a,b,c,d,bot,top,col,mat=A.ashlar) => art(k,box(b-a,top-bot,d-c),col,M((a+b)/2,(top+bot)/2,(c+d)/2),mat);
      for(const [a,b,c,d,bot,top] of galleryWalls)solid(a,b,c,d,bot,top,KEEP_WARM);
      W(k, box(K.half * 2, K.h + 1.4, kw), 0xb3a186, M(K.x, Y + (K.h - 0.6) / 2, K.z - K.half + kw / 2));
      k.detail('fort_keep_upper_gallery',()=>{
        for(const [id,a,b,c,d] of galleryFloor){
          solid(a,b,c,d,WT-.32,WT,id.endsWith('walk')?QUAY_INLAY:OAK,id.endsWith('walk')?A.trim:A.wood);
          if(!id.endsWith('walk'))for(let i=0;i<Math.ceil((b-a)/.53);i++){
            const x=a+.25+i*.53;if(x<b-.11)art(k,box(.038,.013,d-c-.08),FOOT_STONE,M(x,WT+.005,(c+d)/2),A.wood);
          }
        }
        for(const [a,b,c,d] of galleryRails){
          solid(a,b,c,d,WT,WT+.24,FOOT_STONE); solid(a-.025,b+.025,c-.025,d+.025,WT+.94,WT+1.04,SALT_EDGE,A.trim);
          const n=Math.max(2,Math.floor(Math.max(b-a,d-c)/.63));
          for(let i=0;i<n;i++){
            const u=(i+.5)/n,x=b-a>d-c?a+(b-a)*u:(a+b)/2,z=b-a>d-c?(c+d)/2:c+(d-c)*u;
            art(k,box(.106,.73,.106),COPPER,M(x,WT+.59,z),A.iron);
          }
        }
        for(const x of [U.nx0-.13,U.nx1+.13]){
          art(k,box(.26,3.14,.25),SALT_EDGE,M(x,WT+1.57,U.z1+.025),A.trim);
          art(k,box(.23,.46,.18),OAK,M(x+.31,WT+2.24,U.z1+.13),A.wood);
        }
        for(const z of [U.ez0-.13,U.ez1+.13])art(k,box(.25,3.14,.26),SALT_EDGE,M(U.x1+.027,WT+1.57,z),A.trim);
        art(k,box(U.nx1-U.nx0+.54,.21,.33),SALT_EDGE,M((U.nx0+U.nx1)/2,WT+3.21,U.z1+.035),A.trim);
        art(k,box(.33,.21,U.ez1-U.ez0+.54),SALT_EDGE,M(U.x1+.035,WT+3.21,(U.ez0+U.ez1)/2),A.trim);
      });
      for (const s of [-1, 1]) W(k, box(kw, K.h + 1.4, kg), 0xb3a186, M(K.x - K.half + kw / 2, Y + (K.h - 0.6) / 2, K.z + s * (K.doorHW + kg / 2)));
      // [v276] raise door clear to ~4.0 m (was 2.6) so war-room camera / headroom at the table isn't soffit-clipped
      W(k, box(kw + 0.15, K.h - 4.0, K.doorHW * 2 + 0.4), 0xb3a186, M(K.x - K.half + kw / 2, Y + 4.0 + (K.h - 4.0) / 2, K.z)); // over the door
      // quoins + cornice + banding
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) W(k, box(0.4, K.h + 1.4, 0.4), TRIM, M(K.x + sx * (K.half - 0.15), Y + (K.h - 0.6) / 2, K.z + sz * (K.half - 0.15)), false);
      // [v276] BANKSY 12:03 PM "war room table … low ceiling": banding was a SOLID full-footprint slab
      // (Y+2.2 / Y+5.0 / kt-0.4) so the war room read as a low ceiling over the map table. Exterior face strips only;
      // west face leaves the door gap open (a full-span west strip sat at Y+2.2 across the doorway = the low lintel).
      for (const yy of [Y + 5.0, kt - 0.4]) { // [v276] drop Y+2.2 belt (sat at door-head height)
        const col = yy > kt - 1 ? GOLD_D : 0xd5c5a7, t = 0.22;
        for(const [a,b] of [[U.x0,U.nx0],[U.nx1,U.x1]]) W(k,box(b-a,.2,t),col,M((a+b)/2,yy,U.z1+.02),false);
        W(k, box(K.half * 2 + 0.2, 0.2, t), col, M(K.x, yy, K.z - K.half - 0.02), false);
        for(const [a,b] of [[U.z0,U.ez0],[U.ez1,U.z1]]) W(k,box(t,.2,b-a),col,M(U.x1+.02,yy,(a+b)/2),false);
        for (const s of [-1, 1]) W(k, box(t, 0.2, kg), col, M(K.x - K.half - 0.02, yy, K.z + s * (K.doorHW + kg / 2)), false); }
      yield;
      // windows (N/S/E)
      if (hi) for (const [dx, dz, yaw] of [[0, K.half + 0.05, 0], [0, -K.half - 0.05, 0], [K.half + 0.05, 0, Math.PI / 2]]) for (const yy of [Y + 3.4, Y + 6.2]) { if (dx>0&&yy>WT)continue;
        W(k, box(dx ? 0.18 : 0.7, 1.15, dz ? 0.18 : 0.7), 0x1b1d22, M(K.x + dx, yy, K.z + dz, yaw), false); W(k, box(dx ? 0.22 : 0.85, 0.12, dz ? 0.22 : 0.85), TRIM, M(K.x + dx, yy + 0.65, K.z + dz, yaw), false); }
      // door frame (open) + studded leaves parked inside
      // [hilltop] BANKSY 10:11 PM "the door has been closed": the frame was one solid 3.3 m board across the doorway; now two jambs + a lintel, the doorway open
      for (const s of [-1, 1]) W(k, box(0.3, 4.0, 0.32), C.WOOD_D, M(K.x - K.half - 0.08, Y + 2.0, K.z + s * (K.doorHW + 0.12)), false);
      W(k, box(0.3, 0.34, K.doorHW * 2 + 0.7), C.WOOD_D, M(K.x - K.half - 0.08, Y + 4.05, K.z), false);
      for (const s of [-1, 1]) { W(k, box(0.16, 2.9, 1.15), C.WOOD, M(K.x - K.half + 0.55, Y + 1.45, K.z + s * 2.23), false); for (const yy of [0.6, 1.45, 2.3]) W(k, box(0.2, 0.12, 1.2), C.IRON, M(K.x - K.half + 0.55, Y + yy, K.z + s * 2.23), false); }
      // Ramparts wayfinding over the raised door
      W(k, box(0.12, 0.7, 2.6), C.WOOD_D, M(K.x - K.half - 0.2, Y + 5.0, K.z)); W(k, box(0.14, 0.1, 2.7), C.GOLD, M(K.x - K.half - 0.18, Y + 5.4, K.z), false);
      signs.push([2.4, 0.5, new THREE.Matrix4().compose(new THREE.Vector3(K.x - K.half - 0.28, Y + 5.0, K.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2), new THREE.Vector3(1, 1, 1)), 'war']);
      // The same Jolly Roger as the mast, carried above the war room door.
      k.detail('fort_keep_standard',()=>{
        art(k,box(.14,2.12,2.72),SLATE_D,M(K.x-K.half-.126,43.22,K.z),0);
        for(const side of [-1,1])art(k,box(.164,.095,2.8),GOLD_D,M(K.x-K.half-.137,43.22+side*1.042,K.z),0);
      });
      const banner=new THREE.Mesh(new THREE.PlaneGeometry(2.53,2.53*340/512),pfpFlagMaterial());
      banner.position.set(K.x-K.half-.23,43.22,K.z);
      banner.rotation.y=-Math.PI/2;banner.name='fort_keep_crest';near.add(banner);
      // roof beams + merlons on the keep top
      // The former fake crossbeams cut the new passage at head height; the open lightwell keeps the roofline unchanged.
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { W(k, box(0.85, 0.95, 0.85), 0xd5c5a7, M(K.x + s * (K.half - 0.4), kt + 1.0, K.z - K.half + 0.8 + i * 2.8), false); W(k, box(0.95, 0.14, 0.95), TRIM, M(K.x + s * (K.half - 0.4), kt + 1.55, K.z - K.half + 0.8 + i * 2.8), false); }
      yield;
      // Grand stair: real stone treads, dressed nosings, start piers and
      // bronze rail. Keep the old map hint as a flush courtyard chart.
      art(k,box(K.half*2-1.6,.12,K.half*2-1.6),FOOT_STONE,M(K.x,Y-.058,K.z),A.ashlar);
      const tread=(G.x1-G.x0)/G.n,w=G.z1-G.z0,cz=(G.z0+G.z1)/2;
      for(let i=0;i<G.n;i++){
        const x=G.x0+(i+.5)*tread,y=grandTop(i);
        art(k,box(tread+.009,y-Y,w),QUAY_TILE[i%4],M(x,(y+Y)/2,cz),A.ashlar);
        art(k,box(.073,.047,w+.016),SALT_EDGE,M(x-tread*.5+.035,y-.027,cz),A.trim);
        if(hi)for(const side of [-1,1])art(k,box(tread-.016,.01,.095),GOLD_D,M(x,y+.006,cz+side*(w*.5-.38)),A.trim);
      }
      for(const side of [-1,1]){
        const z=cz+side*(w*.5+.07),x0=G.x0+.25,x1=G.x1-.23,a=Y+1.04,b=WT+.86;
        art(k,box(Math.hypot(x1-x0,b-a),.115,.16),SALT_EDGE,M((x0+x1)/2,(a+b)/2,z,0,0,Math.atan2(b-a,x1-x0)),A.trim);
        for(let i=0,n=hi?12:7;i<=n;i++){
          const t=i/n,x=x0+(x1-x0)*t,y=a+(b-a)*t;
          art(k,box(i===0?.34:.112,.86,i===0?.34:.112),i===0?FOOT_STONE:COPPER,M(x,y-.43,z),i===0?A.ashlar:A.iron);
        }
      }
      art(k,box(.19,1.13,1.52),OAK,M(CHART.x,Y+1.57,CHART.z),A.wood);
      art(k,box(.045,.91,1.29),0xc8b58c,M(CHART.x-.113,Y+1.57,CHART.z),0);
      for(const dz of [-.39,0,.39])art(k,box(.017,.018,.27),OX,M(CHART.x-.144,Y+1.6+dz*.45,CHART.z+dz,0,0,dz*.6),A.trim);
      // wall banners inside + lanterns
      for (const [dx, dz] of [[-3.6, 3.4], [-3.6, -3.4], [3.4, 3.4], [3.4, -3.4]]) { W(k, cyl(0.05, 0.05, 1.5, 4), C.IRON, M(K.x + dx, Y + 2.5, K.z + dz), false); W(k, box(0.32, 0.42, 0.32), 0xffd27a, M(K.x + dx, Y + 3.35, K.z + dz), false); }
      if (hi) { W(k, box(0.06, 2.2, 1.1), C.RED, M(K.x + 0.2, Y + 4.5, K.z + K.half - 0.5), false); W(k, box(0.06, 2.2, 1.1), 0x1a1a1a, M(K.x + 0.2, Y + 4.5, K.z - K.half + 0.5), false); }
      // corner lookout turret on the SE keep corner (reads as the concept's round keep)
      { const tx = K.x + K.half - 0.2, tz = K.z - K.half + 0.2, r = 1.55;
        // The turret overhang is carried by stepped masonry seated into
        // the solid corner of the keep, not by a post on the walkable route.
        k.detail('fort_keep_turret_corbel',()=>{
          for(const [rad,lower,bot,top,col] of [[.68,.46,kt-3.0,kt-2.43,FOOT_STONE],
            [1.09,.68,kt-2.43,kt-1.86,KEEP_WARM],[1.54,1.09,kt-1.86,kt-1.30,KEEP_WARM],
            [1.658,1.54,kt-1.30,kt-1.23,SALT_EDGE]]){
            art(k,cyl(rad,lower,top-bot,12),col,M(tx,(top+bot)/2,tz),A.ashlar);
          }
        });
        W(k, cyl(r, r + 0.1, 6.5, 12), 0xd5c5a7, M(tx, kt + 2.0, tz)); for (const yy of [kt + 0.3, kt + 3.2, kt + 5.0]) W(k, cyl(r + 0.12, r + 0.12, 0.22, 12), yy > kt + 4 ? TRIM : GOLD_D, M(tx, yy, tz), false);
        if (hi) for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.5; W(k, box(0.4, 0.9, 0.14), 0x1b1d22, M(tx + Math.cos(a) * (r + 0.02), kt + 2.4, tz + Math.sin(a) * (r + 0.02), -a), false); }
        for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; W(k, box(0.55, 0.75, 0.4), 0xb3a186, M(tx + Math.cos(a) * (r - 0.05), kt + 5.55, tz + Math.sin(a) * (r - 0.05), -a), false); }
        art(k,pavilion(r+.35,2.4,hi?12:8),roofTone,M(tx,kt+7,tz),A.slate,true); W(k, ball(0.2, 8, 6), C.GOLD, M(tx, kt + 8.3, tz), false); } }
    yield;
    // yard props: the well, crates + barrels, the training dummy + weapon rack, torch posts
    { const x = F.x - 4, z = F.z + 6; W(k, cyl(1.35, 1.45, 1.0, 12), 0xd5c5a7, M(x, Y + 0.5, z)); W(k, cyl(1.05, 1.05, 0.12, 12), 0x2b5d6a, M(x, Y + 0.92, z), false);
      for (const s of [-1, 1]) W(k, box(0.18, 2.3, 0.18), C.WOOD_D, M(x + s * 1.15, Y + 1.65, z), false); W(k, box(2.7, 0.18, 0.22), C.WOOD_D, M(x, Y + 2.8, z), false);
      W(k, cyl(0.16, 0.2, 0.35, 8), C.WOOD, M(x, Y + 2.55, z + 0.9), false); W(k, cyl(0.04, 0.04, 1.1, 5), C.IRON, M(x, Y + 2.1, z + 0.5, 0.6), false); } // bucket on a rope
    for (let i = 0; i < (hi ? 8 : 5); i++) { const x = F.x + 0.6 + (i % 4) * 1.25, z = F.z - 9.4 + Math.floor(i / 4) * 1.2; W(k, box(1.1, 1.1, 1.1), i % 2 ? C.WOOD : C.WOOD_L, M(x, Y + 0.55, z, hash(i, 2) * 0.4)); }
    for (let i = 0; i < (hi ? 4 : 2); i++) W(k, cyl(0.45, 0.5, 0.85, 10), C.WOOD_D, M(F.x + 5.5 + (i % 2) * 1.1, Y + 0.42, F.z - 8.5 + Math.floor(i / 2) * 1.1), false);
    { const x = F.x - 9, z = F.z - 8; W(k, cyl(0.12, 0.12, 1.9, 5), C.WOOD_D, M(x, Y + 0.95, z)); W(k, box(1.45, 0.18, 0.18), C.WOOD_D, M(x, Y + 1.55, z), false); W(k, cyl(0.4, 0.34, 0.85, 8), 0xd9c08a, M(x, Y + 1.3, z)); W(k, ball(0.32, 8, 6), 0xd9c08a, M(x, Y + 2.0, z));
      W(k, box(0.22, 1.7, 2.4), C.WOOD_D, M(X0 + wd + 0.35, Y + 0.85, F.z - 8), false); for (let i = 0; i < 5; i++) W(k, box(0.06, 1.55, 0.06), 0xc0c4cc, M(X0 + wd + 0.55, Y + 0.95, F.z - 8.9 + i * 0.45), false); }
    // torch posts flanking the keep door + gate inside
    for (const [x, z] of [[KDoorX(), F.z - 3.2], [KDoorX(), F.z + 3.2], [X0 + 4.5, F.z - 3.5], [X0 + 4.5, F.z + 3.5]]) {
      W(k, cyl(0.1, 0.12, 2.8, 5), C.WOOD_D, M(x, Y + 1.4, z)); W(k, box(0.35, 0.45, 0.35), 0xffd27a, M(x, Y + 2.95, z), false); W(k, box(0.42, 0.08, 0.42), C.IRON, M(x, Y + 3.2, z), false); }
    function KDoorX() { return F.keep.x - F.keep.half - 1.6; }
    k.detail('fort_bastion_coping',()=>{
      for(const [x,z,yaw] of [[F.x,Z1-1.28,0],[F.x,Z0+1.31,0],[X1-1.4,F.z,Math.PI/2]]){
        // Flush navigation stripe with coping ends; the rampart landing and zipline remain open.
        for(let i=0;i<(hi?14:7);i++){
          const n=hi?14:7,a=-7+(i+.5)*14/n;
          art(k,box(14/n-.035,.018,.24),QUAY_TILE[i%4],M(x+a*Math.cos(yaw),WT+.032,z-a*Math.sin(yaw),yaw),A.trim);
        }
      }
    });
    yield;
    // The fixed view and the brass telescope point through the same opening.
    k.at(M(SPY.x,WT,SPY.z,SPY_YAW-Math.PI),()=>{
      for(const a of [0,2.1,4.2]) W(k,cyl(.05,.05,1.35,5),C.IRON,M(Math.cos(a)*.45,.55,Math.sin(a)*.45,0,.55),false);
      const lensY=d=>SPY_EYE+(SPY_NOSE-d)*Math.tan(SPY_PITCH);
      W(k,cyl(.08,.08,.25,6),C.IRON,M(0,lensY(0)-.238,0),false);
      W(k,cyl(.09,.14,1.35,8),C.GOLD,M(0,lensY(.35),-.35,0,Math.PI/2-SPY_PITCH),false);
      W(k,cyl(.16,.16,.12,8),GOLD_D,M(0,SPY_EYE,-SPY_NOSE,0,Math.PI/2-SPY_PITCH),false);
    });
    yield;
    near.add(k.build(MATS, OUT));
    { // Keep the triangulated walk top separate from Kit merge, with the same
      // textured ashlar attributes as the stone support slabs beneath it.
      const g=walkTopGeo.toNonIndexed(); walkTopGeo.dispose();
      const n=g.attributes.position.count, c=new THREE.Color(0xd5c5a7), rgb=new Float32Array(n*3);
      for(let i=0;i<n;i++)c.toArray(rgb,i*3);
      g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
      g.setAttribute('aMat',new THREE.BufferAttribute(new Float32Array(n).fill(A.ashlar),1));
      const m=MATS?.toon||new THREE.MeshLambertMaterial({vertexColors:true});
      const mesh=new THREE.Mesh(g,m);mesh.name='fort_walk_floor';near.add(mesh);
    }
    yield;
    // sign boards (shared HILLTOP FORT / GRAND STAIR canvas) — 0 on phones for the landing fingerboard already gated by hi
    if (typeof document !== 'undefined' && signs.length) {
      const groups = { fort: [], war: [] };
      for (const s of signs) (s[3] === 'war' ? groups.war : groups.fort).push(s);
      for (const [key, title, sub] of [['fort', 'HILLTOP FORT', 'GRAND STAIR · RAMPARTS'], ['war', 'GRAND STAIR', 'RAMPARTS · LOOKOUT']]) {
        const list = groups[key]; if (!list.length) continue;
        const pos = [], uv = [], idx = []; let baseI = 0;
        for (const [w, h, m] of list) { const pg = new THREE.PlaneGeometry(w, h); pg.applyMatrix4(m);
          pos.push(...pg.attributes.position.array); uv.push(...pg.attributes.uv.array); idx.push(...Array.from(pg.index.array, v => v + baseI)); baseI += pg.attributes.position.count; pg.dispose(); }
        const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sg.setIndex(idx);
        const font = '120px "Just Another Hand"', fonts = document.fonts;
        const refresh = fonts?.load && !fonts.check?.(font);
        const tex = fortSignTex(title, sub); const sm = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); sm.name = 'fort_signs_' + key; near.add(sm);
        if (!refresh) continue;
        // Repaint a visible fallback only when the font arrives; the area can
        // stream out before the promise settles, taking its private atlas.
        let retired = false;
        const retire = () => { retired = true; };
        sg.addEventListener('dispose', retire);
        fonts.load(font).then(() => {
          if (retired) return;
          const t2 = fortSignTex(title, sub);
          sm.material.map = t2; sm.material.needsUpdate = true; tex.dispose();
        }).catch(() => {}).finally(() => sg.removeEventListener('dispose', retire));
      }
    }
    // the flag mast: the pirate flag goes up when you RAISE THE COLOURS (today, local)
    const mast = new Kit(); W(mast, cyl(0.14, 0.18, 13, 6), C.WOOD_D, M(MAST.x, Y + 6.5, MAST.z)); W(mast, ball(0.28, 6, 4), C.GOLD, M(MAST.x, Y + 13.2, MAST.z), false); near.add(mast.build(MATS, OUT));
    const flag = new THREE.Group(); { const fm = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.85), pfpFlagMaterial()); fm.position.set(1.45, 0, 0); fm.name = 'fort_pfp_flag'; flag.add(fm); }   // [hilltop] the Pumpfun Pirates flag
    flag.name = 'fort_flag_live'; flag.userData.live = true; /* [flagfix] opt.js freezeStatic froze this group's matrix (v304), so the raise never showed */ flag.position.set(MAST.x, Y + 3.4, MAST.z); near.add(flag);
    const up = () => fortFlagIsUp(); let fy = up() ? 11.5 : 3.4, fyT = fy; flag.position.y = Y + fy;
    dressDistrict(near,low,'fort');
    return { near, far, flag, raise() { fyT = 11.5; }, lower() { fy = fyT = 3.4; flag.position.y = Y + fy; }, snapUp() { fy = fyT = 11.5; flag.position.y = Y + fy; }, tick(t) { if (fortFlagIsUp()) fyT = 11.5; /* [castle-flag-daily] claimed today → climb / stay up */ const dt = 1 / 60; if (Math.abs(fyT - fy) > 0.01) { fy += Math.sign(fyT - fy) * Math.min(Math.abs(fyT - fy), 3 * dt); flag.position.y = Y + fy; } flag.rotation.y = Math.sin(t * 1.3) * 0.15; } };
  },
  label(q) {
    if (q.id !== 'fort_flag') return null;
    if (!FLAG_DAILY) return fortFlagIsUp() ? 'THE COLOURS ARE FLYING' : 'RAISE THE COLOURS';
    // [castle-flag-daily] holder status comes from dock areaApi.holder() (set each frame / on interact)
    const h = (typeof globalThis !== 'undefined' && globalThis.__pfpFlagDailyHolder) || null;
    if (h && h.on && h.claimed) return `COME BACK TOMORROW · ${untilIndyMidnight()}`;
    if (h && h.on && !h.claimed) return `RAISE THE COLOURS · +${formatGoldAmount(HOLDER_DAILY_GOLD)} Booty`;
    return fortFlagIsUp() ? 'THE COLOURS ARE FLYING' : 'RAISE THE COLOURS';
  },
  activate(q, t, api, b) {
    if (q.id === 'fort_flag') {
      if (FLAG_DAILY) return flagDailyActivate(api, b);
      const first = !fortFlagIsUp(); store.upd(o => { o.fortFlag = indyDay(); o.fortFlags = (o.fortFlags || 0) + (first ? 1 : 0); }); b?.raise();
      return first ? `THE JOLLY ROGER FLIES OVER THE FORT!<br><small>raised ${store.get().fortFlags} day${store.get().fortFlags > 1 ? 's' : ''} · come back tomorrow</small>` : 'THE COLOURS ARE ALREADY FLYING<br><small>come back tomorrow</small>';
    }
    if (q.id === 'fort_table') { const m = api?.mapSpot?.() || null;
      return `THE COURTYARD CHART<br><small>${m ? 'your treasure map: X marks ' + m : 'an old chart of the island: the cove, the lagoon falls, the jungle temple…'}<br>"Held by the Brethren since the Siege of the Skull: the guns face the bay, the stair faces the town."${AREA_GOLD_ON ? '' : ''}</small>`; }
    if (q.id === 'fort_spyglass') return null; // [v252] handled in dock/index.js interact() (local optical view)
    return null;
  },
};
export const _fortPending = PENDING;

// [castle-flag-daily] raise the mast + call the existing holder_claim (server unchanged). Returns a toast string or a Promise of one.
function flagDailyActivate(api, b) {
  const h = api?.holder?.() || (typeof globalThis !== 'undefined' && globalThis.__pfpFlagDailyHolder) || null;
  const left = untilIndyMidnight();
  // already claimed today → flag stays / goes up, no second payout
  if (h && h.on && h.claimed) { markFortFlagRaised(); b?.raise(); return `COME BACK TOMORROW<br><small>daily Booty already claimed · resets in ${left}</small>`; }
  // holder, not claimed → raise + server claim
  if (h && h.on && !h.claimed && api?.claimDaily) {
    b?.raise(); markFortFlagRaised();
    const pending = api.claimDaily();
    return Promise.resolve(pending).then((r) => {
      const g = (r && r.gold) | 0;
      store.upd(o => { o.fortFlags = (o.fortFlags || 0) + 1; });
      return `THE JOLLY ROGER FLIES · +${formatGoldAmount(g || HOLDER_DAILY_GOLD)} daily Booty!<br><small>come back tomorrow · resets in ${untilIndyMidnight()}</small>`;
    }).catch((e) => {
      if (e?.status === 409) { markFortFlagRaised(); b?.raise(); return `COME BACK TOMORROW<br><small>already claimed · resets in ${untilIndyMidnight()}</small>`; }
      if (e?.status === 403) return 'HOLDER YOUR WALLET<br><small>hold $SUNK or $AHOY to claim daily Booty</small>';
      return `COULD NOT CLAIM<br><small>${String(e?.message || e).slice(0, 80)}</small>`;
    });
  }
  // not a holder (or holder status not ready): cosmetic raise only, point them at the perk
  const first = !fortFlagIsUp(); markFortFlagRaised(); if (first) store.upd(o => { o.fortFlags = (o.fortFlags || 0) + 1; }); b?.raise();
  if (!h || !h.on) return `THE JOLLY ROGER FLIES OVER THE FORT!<br><small>holders of $SUNK / $AHOY claim +${formatGoldAmount(HOLDER_DAILY_GOLD)} Booty here once a day</small>`;
  return first ? `THE JOLLY ROGER FLIES OVER THE FORT!<br><small>come back tomorrow</small>` : `COME BACK TOMORROW<br><small>resets in ${left}</small>`;
}

