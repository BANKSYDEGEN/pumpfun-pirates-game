// Foot coordinates (east, south). One shared floor profile for both towers.
// +/- 90 degrees aims each open gallery directly across the island.
import {rayTrunk} from '../treeCollision.js';
import {roostDeckBoxes} from './roostDeck.js';
import {roostHouseBoxes} from './roostHouse.js';
export const TOWERS_ON=typeof location==='undefined'||!/[?&]rooks=0(?:&|$)/.test(location.search);
export const RISE=17.28,TURN=5.76,STAIRS=90,STEP=RISE/STAIRS;
const TAU=2*Math.PI;
const tower=(id,name,x,y,z,s)=>({id,name,x,y,z,s,yaw:s*Math.PI/2,blue:s>0,
  // A walkable pad two metres inside the pennant. No capture rules are installed.
  flagHome:{x:x+s*6.62,y:y+RISE,z,r:1.18},entry:{x:x+s*3.34,y,z:z+s*6}});
export const TOWERS=TOWERS_ON?[
  tower('red_rook','The Red Rook',240,72.5,-432,-1),
  tower('blue_rook','The Blue Rook',-484,16.9,-380,1)
]:[];
export const CLEAR=15.7;
export const atTower=(x,z)=>TOWERS.some(t=>Math.abs(x-t.x)<CLEAR&&Math.abs(z-t.z)<CLEAR&&(x-t.x)**2+(z-t.z)**2<CLEAR*CLEAR);
export const inWorld=(t,x,z)=>[t.x+t.s*z,t.z-t.s*x];
export const local=(t,x,z)=>[-t.s*(z-t.z),t.s*(x-t.x)];
// Applied at the 4m height grid. Preserve the ridge away from the supporting posts.
export function towerGrade(t,x,z,h){
 const d=Math.hypot(x-t.x,z-t.z),u=Math.min(1,Math.max(0,(d-10.05)/12));
 return t.y+(h-t.y)*u*u*(3-2*u);
}
const inside=(x,z)=>Math.max(Math.abs(x),Math.abs(z))<=9&&Math.abs(x)+Math.abs(z)<=15;
const angle=(x,z)=>(Math.atan2(x,z)+TAU)%TAU;
const deck=(x,z,r,a)=>inside(x,z)&&(r>=4.8||r>=1.88&&a<=Math.PI/3);
// Several floors share x/z. Choose only surfaces at or below the current
// walk layer plus the game's step allowance. Seam at a=0 has no discontinuity.
export function localFloor(x,z,feet){
 if(!inside(x,z))return null;
 const r=Math.hypot(x,z),a=angle(x,z),limit=(feet??0)+.60;
 if(limit>=RISE&&deck(x,z,r,a))return RISE;
 if(r<1.88||r>4.8)return null;
 const first=a*TURN/TAU,turn=Math.min(2,Math.floor((limit-first)/TURN));
 if(turn<0)return null;
 return first+turn*TURN;
}
export function towerFloor(x,z,feet){
 for(const t of TOWERS){
  if(Math.abs(t.x-x)>9||Math.abs(t.z-z)>9)continue;
  const h=localFloor(-t.s*(z-t.z),t.s*(x-t.x),feet==null?0:feet-t.y);
  if(h!==null)return t.y+h;
 }
 return null;
}
const offsetBox=([x,z,w,d,yaw=0,lo=0,hi=1])=>[x,z,w,d,yaw,lo+RISE,hi+RISE];
export const obstacles=[...roostDeckBoxes,...roostHouseBoxes,[0,8.73,.202,.202,0,0,6.37]].map(offsetBox);
const spans=[];
for(let i=0;i<STAIRS;i++){
 const a=(i+.5)*TAU/30,S=Math.sin(a),C=Math.cos(a),h=(i+1)*STEP;
 // Short stair rail sections let walkers pass under the higher turns.
 obstacles.push([4.68*S,4.68*C,1.017,.145,a,h-.17,h+1.085]);
 spans.push([3.34*S,3.34*C,.705,2.92,a,h-.181,h]);
}
const boxData=([x,z,w,d,yaw,l,h])=>[x,z,w/2,d/2,Math.cos(yaw),Math.sin(yaw),l,h];
const cover=[...obstacles,...spans,offsetBox([0,-8.446,10,.33,0,2.444,3.05]),
 offsetBox([0,-6.79,10.5,4.3,0,3.05,3.26])].map(boxData);
const motion=obstacles.map(boxData);
export function localBlock(x,z,y,rad=.45){
 if(x*x+z*z<(1.99+rad)**2)return true;
 for(const [a,b,w,d,c,s,l,h] of motion){
  if(y>=h||y+1.8<=l)continue;
  const u=x-a,v=z-b;
  if(Math.abs(c*u-s*v)<w+rad&&Math.abs(s*u+c*v)<d+rad)return true;
 }
 return false;
}
// Oriented solid parts only. The embrasures and the hollow stairwell remain open.
// A direction can be a whole segment, so never assume that t is in metres.
function hitBox(x,y,z,dx,dy,dz,w,d,l,h,lo,hi){
 if(Math.abs(dx)<1e-10){if(Math.abs(x)>w)return null;}
 else {const a=(-w-x)/dx,b=(w-x)/dx;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));}
 if(lo>hi)return null;
 if(Math.abs(dz)<1e-10){if(Math.abs(z)>d)return null;}
 else {const a=(-d-z)/dz,b=(d-z)/dz;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));}
 if(lo>hi)return null;
 if(Math.abs(dy)<1e-10){if(y<l||y>h)return null;}
 else {const a=(l-y)/dy,b=(h-y)/dy;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));}
 return lo<=hi?lo:null;
}
const trunk={x:0,z:0,r:1.95,trunk:23.4};
export function towerHit(o,d,min,max){
 let best=null;
 for(const t of TOWERS){
  const x=-t.s*(o[2]-t.z),z=t.s*(o[0]-t.x),y=o[1]-t.y,dx=-t.s*d[2],dz=t.s*d[0],dy=d[1];
  if(hitBox(x,y,z,dx,dy,dz,9.6,9.6,-3,24,min,max)===null)continue;
  const body=rayTrunk([x,y,z],[dx,dy,dz],trunk,0,min,max);
  if(body!==null)best=max=body;
  // A broad plank hit is accepted only on actual floor, not in the stair void.
  const floor=hitBox(x,y,z,dx,dy,dz,9,9,RISE-.165,RISE,min,max);
  if(floor!==null){
   const a=x+dx*floor,b=z+dz*floor;
   if(deck(a,b,Math.hypot(a,b),angle(a,b)))best=max=floor;
  }
  for(const [a,b,w,f,c,s,lo,hi] of cover){
   const i=x-a,j=z-b;
   const u=hitBox(i*c-j*s,y,i*s+j*c,dx*c-dz*s,dy,dx*s+dz*c,w,f,lo,hi,min,max);
   if(u!==null)best=max=u;
  }
 }
 return best;
}
export function registerRook(t,h){
 h.poi(t.id,t.name,t.x,t.z,{clear:CLEAR,flagHome:t.flagHome});
 h.addCirc(t.x,t.z,1.99);
 for(const [a,b,w,d,yaw,lo,hi] of obstacles){
  const [x,z]=inWorld(t,a,b);h.addBox(x,z,w,d,t.yaw+yaw,{y0:t.y+lo,y1:t.y+hi});
 }
}
