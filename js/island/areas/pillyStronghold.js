// Pilly Island. All geometry, walkable surfaces and cover are in Foot metres
// from the existing dig28 treasury. Keep its map and salvage IDs stable.
import {buildGuildHall,beginGuildHall,tickGuild,disposeGuildHall} from '../guildFinish.js';
import * as T from 'three';
import {makePillTexture} from '../../commodoreCloth.js';
import {hitBox} from './roostSite.js';
import {strongholdTreasuryEnabled} from '../../worldPopulation.js';

const X=-452,Y=6.5,Z=596, sides=[-1,1], pad=[-524,-380,556,636,Y,12];
const insideCourt=(x,z)=>x>=pad[0]&&x<=pad[1]&&z>=pad[2]&&z<=pad[3];
// Keep the palm line along the beach except in the gate approaches.
export const inStronghold=(x,z)=>insideCourt(x,z)||
  (Math.abs(x-X)<9&&Math.abs(z-Z)<55)||(Math.abs(z-Z)<6&&Math.abs(x-X)<83);
const top=7.2, start=13.5, run=28-start, count=32, tread=run/count, rise=top/count;
const solids=[],decks=[],flights=[],shotSteps=[];
const gunStations=[],gunCover=new Map();
export function updatePillyGunCover(g,matrix,box){
  const row=gunCover.get(g.x+":"+g.z)??{inverse:new T.Matrix4(),box};
  row.inverse.copy(matrix).invert();row.box=box;gunCover.set(g.x+":"+g.z,row);
}
// Change only the geometry and placement here. The same instanced battery
// as Cannon Hill supplies the carriage, pivot, recoil and ballistic origin.
function station(x,z,ax,az){
  gunStations.push(Object.freeze({x:X+x,z:Z+z,y:Y+top,
    sx:X+x-ax*1.8,sz:Z+z-az*1.8,rest:Math.atan2(ax,az),roof:true,pilly:true}));
  part('gun',x,z,1.34,1.34,top+1.43,top);
}
function part(type,x,z,w,d,h,lo=-.35){solids.push({type,x,z,w,d,h,lo});}
function platform(id,x,z,w,d){
  // Only select this floor when standing on the walls, never below a gate.
  decks.push({id:'pilly_fort_'+id,x:X+x,z:Z+z,hw:w/2,hl:d/2,y:Y+top,minLayer:Y+top-.96});
}
function stair(a,b){
  const x=31*a;
  flights.push([x,b]);
  decks.push({id:'pilly_fort_stair_'+a+'_'+b,x:X+x,z:Z+b*(start+run/2),yaw:b>0?0:Math.PI,
    hw:2.8,hl:run/2,y:Y,y1:Y+top,ya:Y,exactContact:true,
    contactTreads:Array.from({length:count},(_,i)=>Y+(i+1)*rise)});
  for(let i=0;i<count;i++){
    shotSteps.push({x,z:b*(start+(i+.5)*tread),w:5.6,d:tread,h:rise*(i+1),lo:-.1});
  }
  for(const s of sides)for(let i=0;i<8;i++){
    part('rail',x+s*2.79,b*(start+(i+.5)*run/8),.42,run/8,(i+1)*top/8+.69);
  }
}
// Covered wall walk. u runs away from a gate, r runs from the courtyard
// to the sea. A single set of piers, heads and slabs drives art, clearance,
// projectiles and the camera on both storeys. Never register an infill box.
const roofY=5.48, headY=4.48, jamb=.78, back=5.24, halfDoor=2.04;
const runs=[],corners=[];
// Full leaves beside the main gate, folded pairs at stairs and returns.
// Keep a capsule clear between the parked leaf and the nearest buttress.
const shutter=(wide,u)=>wide&&u<36 ?
  {width:1.91,inner:2.257,edge:-.463,fold:false} :
  {width:1.06,inner:2.201,edge:-.564,fold:true};
function curtain(a,b,wide){
  const end=wide?53:20,doors=wide?[9.35,19.05,38.45,48.15]:[8.375,16.125];
  const at=(u,r)=>wide?[u*a,(28+r)*b]:[(61+r)*a,u*b];
  const wall=(kind,l,h,i,j,topY,base)=>part(kind,...at((l+h)/2,(i+j)/2),wide?h-l:j-i,wide?j-i:h-l,topY,base);
  const front=[];
  wall('wall',4.5,end,0,6,top,roofY);
  wall('masonry',4.5,end,back,6,roofY);
  let prev=4.5;
  for(const u of doors){
    front.push([prev,u-halfDoor]);
    for(const s of sides){
      const {width,inner:l,edge}=shutter(wide,u),r=l+width;
      wall('leaf',u+(s>0?l:-r),u+(s>0?r:-l),edge-.08,0,3.47);
    }
    wall('head',u-halfDoor,u+halfDoor,0,jamb,roofY,headY);
    prev=u+halfDoor;
  }
  front.push([prev,end]);
  for(const [l,r] of front)wall('masonry',l,r,0,jamb,roofY);
  runs.push({wide,a,b,end,doors,front,at});
}
function corner(a,b){
  corners.push({a,b});
  part('bastion',a*61,b*28,16,16,top,roofY);
  const panel=(x,X,z,Z)=>part('masonry',a*(x+X)/2,b*(z+Z)/2,X-x,Z-z,roofY);
  panel(68.1,69,20,36);panel(53,68.1,35.1,36);
  panel(53,53.78,20,28+jamb);panel(53.78,61+jamb,20,20.78);
  panel(53,53.78,28+back,35.1);panel(61+back,68.1,20,20.78);
  part('cargo',a*56.34,b*22.48,4.02,2.72,2.03);
  part('fittings',57.89*a,34.63*b,6.23,.834,b>0?2.21:2.08);
  part('fittings',67.65*a,26*b,.852,8.94,2.01);
  part('casks',a*66.41,b*33.42,3,2.91,1.79);
}
export function strongholdCeiling(x,z,y){
  if(y<Y-.6||y>=Y+top-.96||!insideCourt(x,z))return null;
  x=Math.abs(x-X);z=Math.abs(z-Z);
  if((x>=53 && x<=69 && z>=20 && z<=36))return Y+roofY;
  const wide=x<53&&z>=28&&z<=34;
  if(!wide&&!(z<20&&x>=61&&x<=67))return null;
  const u=wide?x:z,r=wide?z-28:x-61;
  if(u<=4.5)return Y+4.43;
  // Allow for the transverse arches and door heads on a high jump.
  return Y+(r<=jamb+.28 ? headY : 4.51);
}
// The square bastions intersect the four curtain walks. The two middle
// spans in each wall are open underneath, with a clear 9 m passage.
for(const a of sides){
  const side=a<0?'west':'east',end=a<0?'north':'south';
  platform(end,0,a*31,106.1,6);
  platform(side,a*64,0,6,40.1);
  part('bridge',0,a*31,9,6,top,4.8);
  part('bridge',a*64,0,6,9,top,4.8);
  part('outer',0,a*33.63,106,.74,top+.84,top);
  part('outer',a*66.63,0,.74,40,top+.84,top);
  part('inner',0,a*28.26,55,.52,top+.91,top);
  part('inner',a*61.26,0,.52,40,top+.91,top);
  for(const b of sides){
    platform('bastion_'+a+'_'+b,61*a,28*b,16,16);
    corner(a,b);
    curtain(a,b,true);
    curtain(a,b,false);
    part('inner',43.75*a,28.26*b,18.5,.52,top+.91,top);
    // Full traverse and depression through a 4.6 m embrasure. Leave
    // a boot-height stone curb in the opening and a clear lane behind it.
    for(const [lo,hi] of [[53,55.7],[60.3,69]]){
      part('outer',(lo+hi)*a/2,35.6*b,hi-lo,.8,top+.84,top);
      part('outer',68.6*a,(lo+hi-66)*b/2,.8,hi-lo,top+.84,top);
    }
    part('sill',58*a,35.6*b,4.6,.8,top+.21,top);
    part('sill',68.6*a,25*b,.8,4.6,top+.21,top);
    part('inner',57*a,20.25*b,8,.5,top+.91,top);
    part('inner',53.25*a,24*b,.5,8,top+.91,top);
    part('outer',53.3*a,35*b,.6,2,top+.84,top);
    part('outer',68*a,20.32*b,2,.64,top+.84,top);
    part('sentry',66.1*a,33.1*b,4.15,4.15,top+5.36,top);
    station(58*a,34.72*b,0,b);
    station(67.72*a,25*b,a,0);
    part('gatepost',6.35*a,34.67*b,3.7,1.34,top+3.2);
    part('pier',a*6,b*4,1.5,1.5,6.9);
    part('stores',a*22,b*14,4,7,2.2);
    part('cover',a*44,b*20,9,2,1.6);
    part('cargo',a*55,b*16,3,3,2.7);
    part('cover',a*11,b*22,7,2,1.6);
    stair(a,b);
  }
  part('vault',a*6,0,1.4,7,4.4);
  part('loot',a*4.4,0,1.7,5.2,1.3);
  part('beam',0,a*4,11,1.35,6.7,5.4);
}
part('ceiling',0,0,14,10,7,6.65);

// Merlons and their gaps leave firing lanes across the parapet. They share
// the raised lip's horizontal movement boundary and have individual shot boxes.
export const PILLY_BATTERY=Object.freeze(gunStations);
const battlements=[];
for(const q of solids)if(q.type==='outer'&&Math.max(q.w,q.d)>3){
  const wide=q.w>q.d,len=Math.max(q.w,q.d),n=Math.floor(len/2.75);
  for(let i=0;i<n;i++){
    const t=len*((i+.5)/n-.5),x=q.x+(wide?t:0),z=q.z+(wide?0:t);
    if(wide&&Math.abs(z)>35&&Math.abs(Math.abs(x)-58)<1.8)continue;
    if(!wide&&Math.abs(x)>68&&Math.abs(Math.abs(z)-25)<1.8)continue;
    if(wide&&Math.abs(z)<34&&Math.abs(x)<8.6)continue;
    battlements.push({x,z,w:wide?1.64:.82,d:wide?.82:1.64,h:top+1.86,lo:top+.84});
  }
}
// Keep static carriage blockers, but ray cover follows the rendered swivelling tube.
const cover=[...solids,...battlements];
// Camera only: use the authored solid gallery shell and door openings, not
// a blanket room rectangle. The lower gallery and rampart share X/Z, so
// only a lower head in/near an entrance is eligible. The upper orbit is
// unchanged. A small capsule around the boom keeps its near plane out of
// the stone; an open doorway remains an open doorway.
export function strongholdCameraFraction(x,y,z,tx,ty,tz){
  if(y<Y+.12||y>=Y+roofY-.08)return 1;
  const a=Math.abs(x-X),b=Math.abs(z-Z);
  const gallery=(a<=54&&b>=27.2&&b<=34.8)||(a>=60.2&&a<=67.8&&b<=20.8)||
    (a>=52.2&&a<=69.8&&b>=19.2&&b<=36.8);
  if(!gallery)return 1;
  const lx=x-X,ly=y-Y,lz=z-Z,dx=tx-x,dy=ty-y,dz=tz-z;
  const pad=.23;
  let t=1;
  for(const q of solids){
    const hit=hitBox(lx-q.x,ly,lz-q.z,dx,dy,dz,q.w/2+pad,q.d/2+pad,q.lo-pad,q.h+pad,0,t);
    if(hit!==null)t=Math.min(t,hit);
  }
  return t;
}
const origin=new T.Vector3(),direction=new T.Vector3();
for(const s of sides)cover.push({x:0,z:s*34.46,w:9.1,d:1.2,h:9.32,lo:top});
export function strongholdHit(o,d,min,max,ignoreGun=null){
  const x=o[0]-X,y=o[1]-Y,z=o[2]-Z;
  if(hitBox(x,y,z,...d,70,37,-.4,16,min,max)==null)return null;
  let nearest=null;
  for(const q of cover){
    const a=hitBox(x-q.x,y,z-q.z,...d,q.w/2,q.d/2,q.lo,q.h,min,nearest??max);
    if(a!=null)nearest=a;
  }
  for(const [key,row] of gunCover){
    if(ignoreGun&&key===ignoreGun.x+":"+ignoreGun.z)continue;
    origin.fromArray(o).applyMatrix4(row.inverse);
    direction.fromArray(d);const e=row.inverse.elements,dx=direction.x,dy=direction.y,dz=direction.z;
    direction.set(e[0]*dx+e[4]*dy+e[8]*dz,e[1]*dx+e[5]*dy+e[9]*dz,e[2]*dx+e[6]*dy+e[10]*dz);
    const b=row.box,cx=(b.min.x+b.max.x)/2,cz=(b.min.z+b.max.z)/2;
    const hit=hitBox(origin.x-cx,origin.y,origin.z-cz,direction.x,direction.y,direction.z,(b.max.x-b.min.x)/2,(b.max.z-b.min.z)/2,b.min.y,b.max.y,min,nearest??max);
    if(hit!==null)nearest=hit;
  }
  for(let i=0;i<flights.length;i++){
    const [cx,b]=flights[i];
    if(hitBox(x-cx,y,z-b*(start+run/2),...d,2.8,run/2,-.1,top,min,nearest??max)==null)continue;
    for(let j=i*count;j<(i+1)*count;j++){
      const q=shotSteps[j],a=hitBox(x-q.x,y,z-q.z,...d,2.8,tread/2,q.lo,q.h,min,nearest??max);
      if(a!=null)nearest=a;
    }
  }
  return nearest;
}

const rock=0x767066, ash=0x494448, sandstone=0xccaa75, chalk=0xffefbe, coal=0x1b2226,
  spruce=0x103638, mint=0x23db92, jade=0x097b5d, gold=0xeab554, copper=0x975437,
  beam=0x4e2d21, oak=0x86532e, pine=0xab7544, tile=0x175457;
// Reconciled shipping-box finish from Ralph-Realistic-Props. The current
// hold/cargo blockers already define the walkable top and the volume; this
// emitter only dresses those existing surfaces in the guild masonry batch.
// Hidden faces are omitted between adjoining cases; no new items are registered.
const caseOak=[0xaa7040,0x895032,0xb5804b,0x915b34,0x9c683d,0x805333,0xa96b3d,0x9c5c32,0xb7794a];
function caseTint(ink,l){
  const ch=i=>Math.min(255,Math.round((ink>>i&255)*l));
  return ch(16)<<16|ch(8)<<8|ch(0);
}
const caseRandom=i=>{const u=Math.sin(i*23.293+87.32)*5271.71;return u-Math.floor(u)};
function strongholdCasework(put,x,y,z,w,h,d,{low=false,rope=true,seed=0,exposed=[true,true,true,true],top=true}={}){
 const {sin,cos,PI,min}=Math,key=Math.floor(773*caseRandom(seed+x*.661+z*2.13));
 const m=min(w,h,d),gap=m*.006,rail=m*.106;
 const P=(a,b,e)=>[x+a,y+b,z+e];
 const board=i=>caseTint(caseOak[(key+i)%caseOak.length],.82+.23*caseRandom(key+i));
 const plane=(get,kind,col,l,t,r,b,v)=>put(kind,col,get(l,t,v),get(r,t,v),get(r,b,v),get(l,b,v));
 // The top is laid across the narrow axis and has no protruding hardware.
 const lid=(a,b,t)=>P(a,t,-b);
 if(top){
  plane(lid,'wood',0x473426,-w/2,-d/2,w/2,d/2,h-gap);
  const count=low?3:6;
  for(let j=0;j<count;j++)plane(lid,'wood',board(j),-w/2,-d/2+j*d/count+gap,w/2,-d/2+(j+1)*d/count-gap,h);
 }
 for(let side=0;side<4;side++){
  if(!exposed[side])continue;
  const sign=side<2?1:-1,short=side%2,L=(short?d:w)/2,D=(short?w:d)/2;
  const a=(q,b,e)=>short?P(e*sign,b,-q*sign):P(q*sign,b,e*sign);
  const timber=(...v)=>plane(a,'wood',...v),strap=(...v)=>plane(a,'iron',...v);
  const depth=m*.043,v=D-depth;
  timber(0x332215,-L,0,L,h,v-gap);
  const n=low?3:Math.min(9,Math.max(4,Math.round(h/.227)));
  for(let j=0;j<n;j++){
   const b=h*j/n;
   timber(caseTint(board(j+side*2),j?.99:.61),-L+rail/2,b+gap,L-rail/2,b+h/n-gap,v);
   if(!low)timber(0xd1a570,-L+rail,b+h/n-gap*2,L-rail,b+h/n-gap,v+.001*m);
  }
  for(const t of [-1,1]){
   const q=t*(L-rail*.5);
   timber(board(side+3),q-rail/2,0,q+rail/2,h,D);
   put('wood',0x58361f,a(q-rail*t/2,0,D),a(q-rail*t/2,0,v-gap),a(q-rail*t/2,h,v-gap),a(q-rail*t/2,h,D));
   const b=t>0?h-rail*.82:0;
   timber(board(side+5),-L+rail,b,L-rail,b+rail*.82,D-gap);
   const r=b+(t<0?rail*.82:0);
   put('wood',t>0?0x482816:0xcda16a,a(-L+rail,r,v-gap),a(L-rail,r,v-gap),a(L-rail,r,D-gap),a(-L+rail,r,D-gap));
   if(low)continue;
   // Each vertical has a riveted corner shoe.
   for(const k of [0,1]){
    const yy=k?h-rail*.65:0;
    strap(0x3c3b39,q-rail*.49,yy,q+rail*.49,yy+rail*.65,D+.0018*m);
    const b=yy+.315*rail,r=.123*rail,u=D+.004*m;
    put('iron',0xbca07e,a(q-r,b,u),a(q,b-r,u),a(q+r,b,u),a(q,b+r,u));
   }
  }
  if(!short){
   const r=L-rail, y1=rail*.82,y2=h-y1;
   const end=(q,b)=>a(q,b,D-gap*1.8);
   const t=rail*1.11;
   put('wood',board(side+1),end(-r,y1+t),end(-r+t,y1),end(r,y2-t),end(r-t,y2));
   put('wood',0x422a19,end(-r+t,y1),a(-r+t,y1,v),a(r,y2-t,v),end(r,y2-t));
   put('wood',0xbd9361,end(-r,y1+t),end(r-t,y2),a(r-t,y2,v),a(-r,y1+t,v));
  }else if(rope&&!low){
   // U-shaped hemp handle with a dark underside and brass eye plates.
   const u=L*.39;
   for(const t of [-1,1]){
    strap(0x504132,t*u-rail*.394,.636*h,t*u+rail*.394,.757*h,v+.006*m);
    strap(0xb08a54,t*u-rail*.259,.672*h,t*u+rail*.259,.734*h,v+.009*m);
   }
   const at=(i,b,o)=>a((u+b)*cos(PI*i/10),.693*h-(m*.172+b)*sin(PI*i/10),v+.015*m+m*.044*sin(PI*i/10)+o);
   for(let i=0;i<10;i++){
    const t=rail*.19;
    put('rope',0x493820,at(i,t,0),at(i+1,t,0),at(i+1,0,t),at(i,0,t));
    put('rope',i%2?0xbc965b:0xd0a569,at(i,0,t),at(i+1,0,t),at(i+1,-t,0),at(i,-t,0));
   }
  }
 }
}

const site={id:'pilly_stronghold',dress(P,_,{low,far}){
  const B=P.box,R=P.rod,detail=!low&&!far;
  function lamp(x,y,z){
    if(far)return;
    B('iron',coal,x,y,z,.54,1.15,.54);
    B('light',0xffbc49,x,y,z,.59,.73,.59);
    B('brass',gold,x,y+.55,z,.7,.11,.7);
    P.lamp(x,y,z,1.3);
  }
  // Two-tone capsule standards face both approaches.
  function flag(x,y,z,k=1){
    R('wood',beam,[x,y,z],[x,y+6*k,z],.12*k,6);
    R('brass',gold,[x,y+5.91*k,z],[x,y+6.24*k,z],.18*k,8,.08*k);
  }
  function roof(x,y,z,w,d,rise){
    B('wood',beam,x,y,z,w,.44,d);
    B('copper',gold,x,y+.23,z,w+.08,.16,d+.08);
    const corners=[[1,1],[1,-1],[-1,-1],[-1,1]].map(([a,b])=>[x+a*w/2,y+.32,z+b*d/2]);
    const peak=[x,y+rise,z];
    for(let i=0;i<4;i++){
      P.tri('tile',i%2?tile:spruce,corners[i],corners[(i+1)%4],peak);
      if(!far)R('copper',copper,corners[i],peak,.15,5);
    }
  }
  function crate(x,z,w,d,h){
    B('wood',oak,x,h/2,z,w,h,d);
    if(far)return;
    for(const a of sides){
      B('wood',pine,x,h/2+a*(h/2-.16),z,w+.08,.28,d+.1);
      for(const b of sides)B('wood',beam,x+a*(w/2-.13),h/2,z+b*(d/2-.13),.34,h,.34);
      if(detail)R('wood',pine,[x-w*.46,.2,z+a*d/2],[x+w*.46,h-.2,z+a*d/2],.15,4);
    }
  }
  // The same solid footprint, now with a continuous single-depth cabinet
  // front. Replace the inward box face (do not layer doors over the entire
  // cabinet); the five original outer faces and all physical volumes stay.
  const cabinetShells=new Map();
  function cabinet(x,z,w,d,h){
    if(!detail){B('wood',beam,x,h/2,z,w,h,d);return;}
    const wide=w>d,L=wide?w:d,side=wide?Math.sign(z):Math.sign(x),n=wide?3:4;
    const faceId=wide?(side>0?5:4):(side>0?1:0);
    let shell=cabinetShells.get(faceId);
    if(!shell){
      shell=new T.BoxGeometry();const indices=shell.index.array;
      const group=shell.groups.find(g=>g.materialIndex===faceId);
      shell.setIndex([...indices.subarray(0,group.start),...indices.subarray(group.start+group.count)]);
      shell.clearGroups();cabinetShells.set(faceId,shell);
    }
    P.add(shell,beam,new T.Matrix4().makeScale(w,h,d).setPosition(x,h*.5,z),'wood');
    const at=(u,y,o=0)=>wide?[x+u,y,z-side*(d*.5+o)]:[x-side*(w*.5+o),y,z+u];
    const panel=(kind,color,u0,y0,u1,y1,o=0)=>{
      const pts=[at(u0,y0,o),at(u1,y0,o),at(u1,y1,o),at(u0,y1,o)];
      if(wide?side>0:side<0)pts.reverse();
      P.quad(kind,color,...pts);
    };
    const half=L*.5,end=h-.12;
    panel('wood',pine,-half,end,half,h);
    panel('wood',oak,-half,0,half,.17);
    for(let i=0;i<n;i++){
      const a=-half+i*L/n,b=-half+(i+1)*L/n,u=(a+b)*.5;
      const left=a+(i?.035:0),right=b-(i===n-1?0:.035);
      // The front is tiled once, with contrasting thin timber seams.
      panel('wood',i%2?0x97633b:0x8e5a34,left,.17,right,end);
      if(i!==n-1)panel('wood',beam,b-.035,.17,b+.035,end);
      // Inlaid brass escutcheon plates, not extra bulky projecting handles.
      panel('brass',0xc7933e,u-.095,h*.61-.052,u+.095,h*.61+.052,.008);
    }
  }
  function stoneFace(x,z,w,d){
    const wide=w>d;
    const along=wide?w:d,len=along/2;
    const side=Math.sign(wide?z:x);
    const face=(k,c,t,y,off,a,h,b)=>B(k,c,x+(wide?t:side*off),y,z+(wide?side*off:t),wide?a:b,h,wide?b:a);
    for(const [y,h,extent,c] of [[.68,1.65,.23,ash],[1.55,.31,.32,sandstone],[5.9,.26,.14,sandstone],[6.78,.46,.34,ash]])
      face('stone',c,0,y,3,along,h,extent*2);
    if(far)return;
    const n=Math.round(along/6.3);
    for(let j=0;j<n;j++){
      const t=-len+(j+.5)*along/n;
      face('stone',ash,t,3.92,3,1.18,2.12,.23);
      face('shadow',coal,t,3.89,3.14,.55,1.84,.14);
      face('stone',sandstone,t,4.99,3.15,1.5,.25,.45);
      face('stone',sandstone,t,2.86,3.16,1.48,.23,.45);
      if(j>0){
        const off=t-along/(2*n);
        face('stone',0x8d7f67,off,3.18,3,1.34,6.38,1.15);
        face('stone',sandstone,off,5.63,3.09,1.65,.36,1.28);
        face('stone',ash,off,.64,3,1.85,1.57,1.6);
      }
      if(detail)for(const s of sides)face('stone',ash,t+1.9*s,6.37,3.05,.55,.54,.74);
    }
  }
  function gate(x,z,w,d){
    const northSouth=w>d,s=Math.sign(northSouth?z:x);
    const piece=(kind,c,u,y,v,a,h,b)=>B(kind,c,x+(northSouth?u:s*v),y,z+(northSouth?s*v:u),northSouth?a:b,h,northSouth?b:a);
    piece('stone',rock,0,6,0,9,2.4,6);
    piece('stone',sandstone,0,4.98,0,9.2,.36,6.38);
    piece('stone',sandstone,0,7.06,0,9.2,.28,6.28);
    for(const i of sides){
      for(const side of sides)piece('stone',ash,4.85*i,2.37,2.75*side,.72,5.1,.8);
      piece('stone',sandstone,4.87*i,4.56,0,.75,.48,6.7);
      if(!far)for(const side of sides)for(let j=0;j<5;j++)piece('stone',0xa48f70,4.81*i,.5+j*.85,2.77*side,.66,.56,.96);
    }
    if(!far)for(let i=-5;i<=5;i++){
      piece('iron',coal,i*.72,4.69,1.78,.13,.55,.18);
      piece('brass',copper,i*.72,4.45,1.78,.15,.14,.2);
    }
    piece('wood',beam,0,6,3.29,9,1.72,.6);
    piece('paint',spruce,0,6,3.6,8.85,1.48,.13);
    for(const i of sides)piece('brass',gold,0,6+i*.8,3.62,8.99,.13,.18);
    if(!far)P.sign('PILLY ISLAND',x+(northSouth?0:s*3.69),6,z+(northSouth?s*3.69:0),8.72,1.42,chalk,spruce,northSouth?(s<0?Math.PI:0):s*Math.PI/2);
    if(northSouth){
      piece('stone',rock,0,8.18,3.46,9.1,1.95,1.2);
      piece('stone',sandstone,0,9.17,3.47,9.2,.31,1.6);
      for(let j=-1;j<=1;j++)piece('stone',rock,j*3.22,9.68,3.47,1.72,.88,1.12);
      for(let j=-2;j<=2;j++)piece('iron',coal,j*1.72,8.3,4.1,.39,.88,.13);
    }
  }
  function lookout(x,z){
    const a=Math.sign(x),b=Math.sign(z);
    B('stone',ash,x,top+1.09,z,4.2,2.18,4.2);
    B('stone',sandstone,x,top+2.12,z,4.5,.38,4.5);
    B('paint',spruce,x,top+3.63,z,3.95,2.9,3.95);
    for(const i of sides){
      B('shadow',coal,x,top+3.62,z+2*i,3.2,1.68,.16);
      B('shadow',coal,x+i*2,top+3.62,z,.16,1.68,3.2);
      if(!far)for(const j of [-1,0,1]){
        B('wood',oak,x+j*1.86,top+3.6,z+i*2,.26,2.72,.37);
        B('wood',oak,x+i*2,top+3.6,z+j*1.86,.37,2.72,.26);
      }
    }
    roof(x,top+5.21,z,5.84,5.84,3.3);
    flag(x,top+8.3,z,1.21);
    if(!far)lamp(x-1.43*a,top+2.76,z-2.14*b);
  }
  // Compact gallery finish: all 24 open doors have visible leaves,
  // stone lintels and thresholds, with a warm lantern opposite. Use
  // two-sided low-segment arches (above head height) rather than thousands
  // of decorative fittings. The registered shell is the only wall body.
  for(const {wide,a,b,end,doors,at} of runs){
    const pt=(u,y,r)=>{const [x,z]=at(u,r);return [x,y,z];};
    const place=(k,c,u,y,r,l,h,d)=>B(k,c,...pt(u,y,r),wide?l:d,h,wide?d:l);
    const mid=(4.5+end)/2,len=end-4.5;
    if(!far){
      place('stone',0x97846c,mid,.02,3,len,.06,5.95);
      for(const r of [1.17,4.83])place('stone',ash,mid,.051,r,len,.012,.28);
    }
    // Exterior fascia above the old stone shell, preserving the silhouette.
    for(const r of [5.9])place('stone',sandstone,mid,5.45,r,len,.26,.2);
    for(const u of doors){
      if(far)continue; // retain the actual open shell/parked leaf at distance
      place('stone',sandstone,u,.017,-.42,4.32,.055,1.05);
      // Stone surrounds stay outside the 4.08 m clear doorway.
      for(const side of sides){
        place('stone',sandstone,u+side*(halfDoor+.19),1.8,.22,.34,3.6,.70);
        if(!low)place('stone',sandstone,u+side*(halfDoor+.19),3.54,.22,.54,.20,.78);
      }
      const n=5,arc=(j,outer,r)=>{
        const ang=(j/n-.5)*Math.PI,s=outer?1.105:1;
        return pt(u+halfDoor*s*Math.sin(ang),3.59+.89*s*Math.cos(ang)+(outer?.12:0),r);
      };
      for(let j=0;j<n;j++)for(const r of [-.012,.79]){
        const pts=[arc(j,false,r),arc(j+1,false,r),arc(j+1,true,r),arc(j,true,r)];
        // Double-sided material winding follows the wall axis.
        P.quad('stone',j%2?0xc2a77f:sandstone,...pts);
      }
      if(!far){
        const [lx,,lz]=pt(u,0,4.62);
        lamp(lx,3.26,lz);
      }
    }
  }
  // Simple finished corner rooms. Distinct names make routes legible
  // without a second decorative structure or extra collision.
  if(!far)for(const {a,b} of corners){
    B('stone',0x97846c,a*61,.018,b*28,15.8,.06,15.8);
    const label=a<0?(b<0?'PROVISIONS':'WEST WATCH'):(b<0?'ORDNANCE':'EAST WATCH');
    P.sign(label,a*61,3.45,b*34.98,5.5,.67,chalk,spruce,b>0?Math.PI:0);
    lamp(a*63,3.45,b*34.35);
  }
  for(const {x,z,w,d,lo,h} of battlements){
    B('stone',rock,x,(lo+h)/2,z,w,h-lo,d);
    if(!far)B('stone',sandstone,x,h+.055,z,w+.12,.16,d+.12);
  }
  // Tread tops match the contact profile in register(). The low mesh
  // uses the very same steps, with only the fine nosings removed.
  for(const [x,b] of flights){
    const n=far?8:count;
    for(let j=0;j<n;j++){
      const z=b*(start+(j+.5)*run/n),h=top*(j+1)/n;
      B('stone',j%2?0x978c7d:0x9f927e,x,h/2-.04,z,5.6,h+.08,run/n);
      if(detail)B('stone',sandstone,x,h-.064,z-b*(tread/2-.048),5.36,.125,.095);
    }
    for(const side of sides){
      const u=x+side*2.79;
      R('stone',sandstone,[u,.77,b*start],[u,top+.77,b*28],.26,4);
      B('stone',ash,u,.72,b*start,.76,1.51,.78);
      B('stone',sandstone,u,1.47,b*start,.9,.2,.92);
    }
  }
  for(const {type,x,z,w,d,h,lo} of solids){
    switch(type){
      case 'wall':case 'bastion':{
        // Actual roof slabs only. No masonry infill across the new lower
        // passage. Preserve the existing fort palette and top outline.
        B('stone',rock,x,(lo+6.7)/2,z,w,6.7-lo,d);
        B('stone',sandstone,x,6.88,z,w+.04,.42,d+.04);
        B('stone',0x9c8971,x,7.14,z,w,.12,d);
        break;
      }
      case 'masonry':case 'head':
        B('stone',rock,x,(lo+h)/2,z,w,h-lo,d);
        break;
      case 'leaf':
        B('wood',oak,x,(lo+h)/2,z,w,h-lo,d);
        if(!far)for(const y of low?[2.96]:[.56,2.96])B('iron',coal,x,y,z,w+(w>d?.03:.05),.16,d+(w>d?.05:.03));
        break;
      case 'fittings':
        cabinet(x,z,w,d,h);
        break;
      case 'casks':
        B('wood',oak,x,h/2,z,w,h,d);
        if(!far)B('iron',coal,x,h*.64,z,w+.035,.18,d+.035);
        break;
      case 'outer':case 'inner':
        B('stone',rock,x,(lo+h)/2,z,w,h-lo,d);
        B('stone',sandstone,x,h-.048,z,w+.068,.16,d+.068);
        break;
      case 'rail':{
        const b=Math.sign(z),m=(Math.abs(z)-start)*top/run;
        B('stone',ash,x,m/2-.28,z,w,m+.96,d);
        B('stone',rock,x,m+.22,z,w+.035,1.12,d*1.08,0,-b*Math.atan(top/run));
        break;
      }
      case 'sentry':lookout(x,z);break;
      case 'sill':B('stone',sandstone,x,(lo+h)/2,z,w,h-lo,d);break;
      case 'bridge':gate(x,z,w,d);break;
      case 'gatepost':{
        const s=Math.sign(z);
        B('stone',ash,x,5,z,3.7,10.78,1.34);
        for(const y of [.81,4.94,7.08,10.18])B('stone',sandstone,x,y,z,4.06,.46,1.77);
        for(const u of sides)B('stone',rock,x+1.25*u,10.9,z,1.13,1.13,1.36);
        B('cloth',jade,x,7.27,z+s*.99,2.45,4.87,.14);
        B('brass',gold,x,5.03,z+s*1.08,2.52,.17,.17);
        for(const u of sides)B('brass',gold,x+u*1.11,7.3,z+s*1.08,.09,4.5,.14);
        lamp(x,3.72,z+s*1.13);flag(x,10.32,z,.82);
        break;
      }
      case 'pier':{
        B('stone',rock,x,h/2-.2,z,w,h+.4,d);
        for(const y of [.48,h-1.22,h-.22])B('stone',sandstone,x,y,z,w+.3,.57,d+.3);
        B('cloth',jade,x,h*.58,z+Math.sign(z)*d/2,w*.68,h*.51,.1);
        lamp(x,3.6,z+Math.sign(z)*(d/2+.28));
        break;
      }
      case 'beam':
        B('wood',beam,x,(lo+h)/2,z,w,h-lo,d);
        if(!far)P.sign('TREASURY',0,6.08,z+Math.sign(z)*.71,6.4,1.26,gold,spruce,z<0?Math.PI:0);
        break;
      case 'ceiling':roof(x,6.9,z,16.3,11.7,6.6);flag(-1.7,12.5,0,1.65);break;
      case 'vault':{
        B('stone',ash,x,h/2,z,w,h,d);
        B('brass',gold,x,h,z,w+.1,.3,d+.1);
        for(let i=-2;i<=2;i++)B('iron',coal,x,5.42,z+i*1.29,.27,2.35,.27);
        break;
      }
      case 'loot':{
        for(const j of [-1,0,1]){
          const v=z+j*1.8;
          B('wood',copper,x,.48,v,1.55,1.04,1.62);
          B('brass',gold,x,1,v,1.63,.16,1.7);
          B('brass',0xffcf55,x,1.15,v,1.3,.23,1.45);
          if(!far)for(const s of sides){
            B('iron',coal,x,.53,v+s*.55,1.62,1.13,.15);
            B('brass',gold,x+s*.28,1.32,v,.45,.19,.92,.14*s);
            if(detail)for(let k=0;k<5;k++){
              // Ten cut jewels replace the ten old cubes. Eight faces per
              // jewel, varied facet shade; preserve the existing chest art
              // footprint and the High detail triangle allowance.
              const gx=x+s*.40,gz=v-.52+k*.24,gy=1.46,r=.112;
              const c=[0xff3c40,0x13d28c,0x63dfff][(k+(s>0?1:0))%3];
              const top=[gx,gy+.107,gz],bottom=[gx,gy-.098,gz];
              const ring=Array.from({length:4},(_,i)=>{
                const a=(i+.5)*Math.PI/2+k*.17;
                return [gx+Math.cos(a)*r,gy,gz+Math.sin(a)*r];
              });
              for(let i=0;i<4;i++){
                const j=(i+1)%4;
                P.tri('glass',c,top,ring[j],ring[i],i%2?1:.86);
                P.tri('glass',c,bottom,ring[i],ring[j],i%2?.83:.96);
              }
            }
          }
          // Two gold coin stacks take the remaining 40 triangles
          // (five-sided capped discs). These are decorative only.
          if(detail)for(let k=0;k<2;k++){
            const gx=x+((k%2)-.5)*.21,gz=v+(k-.5)*.60;
            R('brass',k===1?0xffcf55:0xe6aa3f,[gx,1.28,gz],[gx,1.333+.012*k,gz],.108,5);
          }
        }
        break;
      }
      case 'cover':
        B('stone',rock,x,.67,z,w,1.67,d);
        B('stone',sandstone,x,1.48,z,w+.08,.25,d+.08);break;
      case 'stores':case 'cargo':{
        if(!detail){
          if(far){crate(x,z,w,d,h);break;}
          // Realistic Props specifies compact casework on Low, using the
          // same climbable cover envelope as the detailed cases.
          const put=(kind,color,A,B,C,D)=>D?P.quad(kind,color,A,B,C,D):P.tri(kind,color,A,B,C);
          strongholdCasework(put,x,0,z,w,h,d,{low:true,rope:false,top:true});
          break;
        }
        // Two exact tiers are kept flush with the authored cover/walkTop.
        // The producer's slight shifted top boxes would leave a visual gap
        // beside a registered climbable edge; keep the existing envelope.
        const rows=type==='stores'?4:2,cols=2,a=w/cols,b=d/rows;
        const put=(kind,color,A,B,C,D)=>D?P.quad(kind,color,A,B,C,D):P.tri(kind,color,A,B,C);
        for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)for(let tier=0;tier<2;tier++){
          const X=x+(i-.5)*a,Z=z+(j-(rows-1)*.5)*b,k=i+2*j+3*tier;
          strongholdCasework(put,X,h*.5*tier,Z,a,h*.5,b,{
            low:k%3===2,rope:true,seed:k+2,top:tier===1,
            exposed:[j===rows-1,i===cols-1,j===0,i===0]
          });
        }
        break;
      }
    }
  }
  // A brass compass on the packed earth marks the dig without blocking it.
  if(!far)for(let i=0;i<24;i++){
    const a=i*Math.PI/12;
    B('brass',gold,Math.cos(a)*2.56,.027,Math.sin(a)*2.56,i%3?.16:.55,.06,.59,-a);
  }
}};
// One double-sided draw for all colours. The normal Pilly ships draw
// makePillTexture in main.js. Do not substitute the Commodore's special skin.
let colours;
export function fortStandards(){
  const v=[[-1.7,12.5,0,1.65]];
  for(const a of sides)for(const b of sides){
    v.push([a*66.1,top+8.3,b*33.1,1.21],[a*6.35,10.32,b*34.67,.82]);
  }
  return v;
}
export function flagGeometry(){
  const positions=[],uv=[],idx=[],amplitude=[];
  function cloth(x,y,z,w,h,moving){
    const n=moving?10:1,start=positions.length/3;
    for(let j=0;j<=n;j++){
      const u=j/n,sway=moving?u*.48:0;
      for(let row=0;row<2;row++){
        positions.push(x+w*u,y+h*row-(moving?.23*u*u:0),z+sway*Math.sin(8*u));
        uv.push(u,row);amplitude.push(sway);
      }
      if(j===n)break;
      const a=start+j*2;idx.push(a,a+2,a+1,a+1,a+2,a+3);
    }
  }
  for(const [x,y,z,k] of fortStandards()){
    const w=5*k,h=w*340/512;cloth(x,y+5.8*k-h,z,w,h,true);
  }
  for(const a of sides)for(const b of sides)cloth(6.35*a-1.045,6.62,b*35.83,2.09,2.09*340/512,false);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('fly',new T.Float32BufferAttribute(amplitude,1));
  g.setIndex(idx);g.computeVertexNormals();return g;
}
function position(g){
  g.position.set(X,Y,Z);
  if(!colours&&typeof document!=='undefined'&&document.createElement('canvas').getContext?.('2d')?.arc){
    colours=new T.MeshLambertMaterial({map:makePillTexture(),side:T.DoubleSide});
    colours.userData.shared=true;
    const clock=colours.userData.clock={value:0};
    colours.onBeforeCompile=shader=>{
      shader.uniforms.flyTime=clock;
      shader.vertexShader='attribute float fly; uniform float flyTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed.z += fly * sin(position.x*1.5 - flyTime*3.8); transformed.y += fly*.28*cos(position.x*2.1 - flyTime*4.7);');
    };
  }
  if(colours){
    const cloth=new T.Mesh(flagGeometry(),colours);
    cloth.name='pilly_fleet_colours';cloth.userData.noMerge=true;g.add(cloth);
  }
  return g;
}
function ready(ctx,near){
  const far=ctx.farPreview||pillyStronghold.buildFar();
  let inside=false;
  return {near,far,tick(t){tickGuild(t);if(colours)colours.userData.clock.value=t%4096;},
    player(p,api){
      const entered=insideCourt(...p);
      if(!inside&&entered){
        const active=strongholdTreasuryEnabled();
        api.toast?.('PILLY ISLAND · FORT'+(active?'<br><small>Defeat 4 different guards in 5 minutes for a daily treasury chart.</small>':''),4600);
      }
      inside=entered;
    },
    onDispose(){disposeGuildHall(near);disposeGuildHall(far);}
  };
}
export const pillyStronghold={
  id:site.id,rect:pad.slice(0,4),terrain:{pads:[pad]},nearRadius:[100,152],loadRadius:[147,202],farShowFloor:660,
  register(h){
    h.poi(site.id,'Pilly Fort',X,Z,{clear:10});
    for(const d of decks)h.addDeck({...d});
    for(const q of solids){
      // Body supports end below the coping so a short ascending stride
      // reaches the wall before its capsule meets the stone fascia.
      const support=q.type==='wall'||q.type==='bridge'||q.type==='bastion';
      // The wall walk and the raised coping are separate floors. Keep the
      // gate passage underneath and the original cover / gun geometry.
      const walkTop=['cargo','stores','cover','casks','inner','outer','sill','rail','loot'].includes(q.type);
      h.addBox(X+q.x,Z+q.z,q.w,q.d,0,{y0:Y+q.lo,y1:Y+q.h-(support ? .52 : 0),walkTop});
    }
    for(const q of battlements)h.addBox(X+q.x,Z+q.z,q.w,q.d,0,{y0:Y+q.lo,y1:Y+q.h,walkTop:true});
  },
  buildFar(){return position(buildGuildHall(site,true,true));},
  build(ctx){return ready(ctx,position(buildGuildHall(site,ctx.low,false)));},
  *buildSteps(ctx){
    const job=beginGuildHall(site,ctx.low);let g;
    do{yield;g=job.step(ctx.low?2:3);}while(!g);
    return ready(ctx,position(g));
  },
  onPlayer(p,t,api,b){b.player(p,api);}
};
