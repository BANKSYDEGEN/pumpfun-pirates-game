// Town coordinates. The surveyed apron and crown are fixed endpoints.
// Terrain follows the nominal grade; feet use the authored tread tops.
import { buildGuildHall } from './guildFinish.js';
import { moleJoinY } from './coast.js';
export const RAMP = { lx0:122, lx1:174, lz0:-4, lz1:4, y0:2.6, y1:21 };
export const ASCENT = { flights:4, steps:25, rest:2 };
const { flights,steps,rest }=ASCENT;
const run=(RAMP.lx1-RAMP.lx0-(flights-1)*rest)/flights;
const rise=(RAMP.y1-RAMP.y0)/flights;
const tread=run/steps, riser=rise/steps, nose=.032, chamfer=.033;
const flightStart=f=>RAMP.lx0+f*(run+rest);
const flightBase=f=>RAMP.y0+f*rise;
const treadY=(f,i)=>flightBase(f)+(i+.5)*riser;
const clamp=t=>Math.max(0,Math.min(1,t));
export function rampY(x){
  const d=Math.max(0,x-RAMP.lx0),i=Math.min(flights-1,Math.floor(d/(run+rest)));
  return RAMP.y0+rise*(i+clamp((d-i*(run+rest))/run));
}
// Walkable surface only inside the actual eight-metre stone stair lane. The
// small brass inlays are decoration, not floor. Keep the bevel and three flat
// intermediate landings in sync with the visible mesh at both quality tiers.
export function stairTreadAt(lx,lz) {
  if (lx < RAMP.lx0 || lx > RAMP.lx1 || lz < RAMP.lz0 || lz > RAMP.lz1) return null;
  if (lx >= RAMP.lx1) return RAMP.y1;
  const f=Math.min(flights-1,Math.floor((lx-RAMP.lx0)/(run+rest)));
  const along=lx-flightStart(f);
  if (along>=run) return flightBase(f)+rise;
  const i=Math.min(steps-1,Math.floor(along/tread+1e-10));
  return treadY(f,i)-chamfer*(1-clamp((along-i*tread)/nose));
}
export const TRACK = { radius:17.5, height:.73, width:1.53 };
export const HILL_BOUNDS = { x0:-712,x1:-632,z0:8,z1:100 };

// Discard the old paper-thin ramp paving and cross-strips before the detailed
// and compact batches are uploaded. Keep the solid walls, gate and deck disc.
// Coordinates in the quantized GLB are relative to the signal mast.
export function lowerBraziers(g){
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    if(z>7 && Math.hypot(x,z)>18.4 && Math.abs(Math.atan2(x,z))<1.15)p.setY(i,p.getY(i)-1.32);
  }
  g.computeBoundingSphere();
}
export function dressHeadland(g) {
  const p=g.attributes.position,idx=g.index.array,keep=[];
  // Legacy sponge heads were offset from their shafts. Remove the two
  // detached cylinder batches and stow the swabs against each shot rack.
  const tools=new Uint8Array(p.count);
  for(let j=0;j<6;j++){
    const a=-.75+j*.3,s=Math.sin(a),c=Math.cos(a),k=-1.9*Math.sign(a);
    const x=15*s+k*c,z=15*c-k*s;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i);
      if(y<20.96 || y>24.1)continue;
      const u=p.getX(i)-x,v=p.getZ(i)-z;
      if(Math.abs(u*c-v*s)<.13 && (Math.abs(u*s+v*c-(y-21)*.365)<.13 ||
          (y>23.55 && Math.abs(u*s+v*c)<.25)))tools[i]=1;
    }
  }
  function rampSkin(i){
    const x=p.getX(i)+160,z=p.getZ(i)+42;
    return x>=121.985 && x<=174.015 && Math.abs(z)<4.015 &&
      Math.abs(p.getY(i)-2.6-(x-122)*18.4/52)<.065;
  }
  for(let j=0;j<idx.length;j+=3){
    const a=idx[j],b=idx[j+1],c=idx[j+2];
    if(tools[a]&&tools[b]&&tools[c])continue;
    if(!(rampSkin(a)&&rampSkin(b)&&rampSkin(c)))keep.push(a,b,c);
  }
  g.setIndex(keep);
  // Lower the old seaward parapet to a continuous gun sill. Set both
  // lit baskets down on it as rigid assemblies, clear of the outside bores.
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(z>7 && Math.hypot(x,z)>18.4 && Math.abs(Math.atan2(x,z))<1.15 && y>21){
      p.setY(i,y>22.71 ? y-1.32 : 21+(y-21)*.225);
    }
  }
  g.computeBoundingSphere();
}

const lime=[0xc7af8a,0xd5c19d,0xcfb996,0xbfa88a,0xdac7a7];
const slate=0x454749,iron=0x333538,gilt=0xc3934c,oak=0x815033;
function stair(P,low){
  for(let f=0;f<flights;f++){
    const start=flightStart(f),base=flightBase(f);
    for(let i=0;i<steps;i++){
      const x=start+i*tread,y=treadY(f,i);
      // A closed riser, recessed bed joint and splayed, light-catching nose.
      const profile=[[x,y-riser-.04],[x,y-chamfer],[x+nose,y],[x+tread,y]];
      const bands=low?[-4,4]:[-4,-3.65,-1.52,1.52,3.65,4];
      for(let j=1;j<bands.length;j++){
        const edge=!low&&(j===1||j===5);
        for(let a=0;a<3;a++){
          const [u,v]=profile[a],[w,b]=profile[a+1];
          const z=bands[j-1],e=bands[j];
          P.quad(edge?'slate':'paint',edge?slate:lime[(i*3+f+j*2)%5],
            [u,v,z],[u,v,e],[w,b,e],[w,b,z],a===0?.67:a===1?1.10:1);
        }
      }
      if(!low && i%5===0)for(const s of [-1,1])
        P.box('brass',gilt,x+.19,y+.003,s*3.82,.21,.012,.084);
    }
    if(f===flights-1)break;
    const x=start+run+rest/2,y=base+rise;
    P.box('stone',0x938978,x,y-.36,0,rest,.72,8);
    for(const s of [-1,1]){
      P.box('slate',slate,x,y+.004,s*3.82,rest,.016,.36);
      P.box('brass',gilt,x+s*.81,y+.004,0,.044,.013,7.25);
    }
    P.box('slate',slate,x,y+.007,0,.86,.02,.86,Math.PI/4);
    P.box('brass',gilt,x,y+.018,0,.35,.013,.35,Math.PI/4);
  }
  // Iron standards, continuous oak rails and polished ferrules follow every
  // change of slope. Their inside edges stay outside the eight-metre lane.
  for(const s of [-1,1]){
    const z=4.003*s;
    for(let f=0;f<flights;f++){
      const start=flightStart(f);
      for(let i=0;i<=4;i++){
        const x=start+run*i/4,top=rampY(x)+1.66;
        P.rod('iron',iron,[x,top-1.85,z],[x,top+.07,z],.071,8);
        P.rod('brass',gilt,[x,top-.13,z],[x,top+.11,z],.095,8);
      }
      const at=x=>[x,rampY(x)+1.62,z];
      P.rod('wood',oak,at(start),at(start+run),.092,8);
      if(f<flights-1)P.rod('wood',oak,at(start+run),at(start+run+rest),.092,8);
    }
  }
}
function station(P,q,low){
  const {lx:x,lz:z,a}=q, y=21+TRACK.height;
  const at=(r,d,h)=>[x+Math.sin(a)*r+Math.cos(a)*d,y+h,z+Math.cos(a)*r-Math.sin(a)*d];
  const drum=(k,c,r,h,b)=>P.rod(k,c,at(0,0,h),at(0,0,b),r,low?16:32);
  drum('stone',0x908673,TRACK.width,-.77,-.27);
  drum('slate',slate,1.51,-.27,-.16);
  drum('brass',gilt,1.52,-.22,-.185);
  drum('wood',oak,1.50,-.16,-.024);
  drum('iron',iron,1.48,-.024,0);
  for(let i=0,n=low?12:28;i<n;i++){
    const t=Math.PI*2*i/n;
    P.box('brass',gilt,x+Math.sin(t)*1.24,y+.004,z+Math.cos(t)*1.24,.042,.014,i%7===0?.17:.086,t);
  }
  if(!low){
    const side=Math.sign(a);
    const s=(u,h)=>at(u,side*1.81,h);
    P.rod('wood',oak,s(-3.15,-.70),s(-2.12,1.14),.036,8);
    P.rod('rope',0xc2ab82,s(-2.12,1.14),s(-1.96,1.41),.087,8);
    P.rod('brass',gilt,s(-2.18,1.03),s(-2.12,1.14),.05,8);
  }
  const p=at(-1.54,0,-.49);
  P.sign(['I','II','III','IV','V','VI'][q.i],...p,.64,.28,0xf7d794,0x1a2325,a+Math.PI);
}
function causeway(P){
  // Join the last plank of the boardwalk to the flat apron. The mole slab
  // already supplies the sea half of the fork. Only close its inland shoulder.
  for(const [a,b] of [[100,108],[108,110]]){
    const point=(x,z)=>[x,moleJoinY(x,2.75)+.012,z];
    P.quad('stone',0xb4a389,point(a,-4),point(a,0),point(b,0),point(b,-4));
    P.quad('slate',slate,point(a,-4),[a,2.21,-4],[b,2.21,-4],point(b,-4));
  }
  for(const s of [-1,1]){
    P.box('slate',slate,116,2.617,s*3.72,12,.03,.37);
    P.box('brass',gilt,116,2.634,s*3.63,12,.012,.039);
    // Retaining returns tie the gate landing into the cliff. A stone arch
    // course doubles as a drip ledge just below the uphill path.
    for(let i=0;i<13;i++){
      const x=124+4*i,y=rampY(x),z=s*4.84;
      P.box('stone',0x897762,x,y-10.2,z,4.012,19.6,.34);
      P.box('slate',0x655d50,x,y-.66,z,4.014,.27,.51);
      P.box('stone',0x96836c,x-1.86,y-10.31,z,.55,19.2,.9);
    }
  }
  P.box('wood',0x433224,171.49,24.99,0,.22,1.02,6.12);
  P.sign('CANNON HILL',171.36,25,0,5.94,.91,0xf7d794,0x173332,-Math.PI/2);
}
// The route bends from the gate to the gun circle. A single mitred
// cross-section at each turn avoids the doubled corners of overlapping quads.
function promenade(P,route){
  const cross=route.map(([x,z],i)=>{
    const [a,b]=route[Math.max(0,i-1)],[c,d]=route[Math.min(i+1,route.length-1)];
    const h=Math.hypot(d-b,c-a);
    return (k,y)=>[x+k*(b-d)/h,y,z+k*(c-a)/h];
  });
  for(let i=1;i<cross.length;i++){
    const a=cross[i-1],b=cross[i];
    function band(l,r,y,kind,color){
      P.quad(kind,color,a(l,y),a(r,y),b(r,y),b(l,y));
    }
    band(-2.35,2.35,21.014,'stone',0xb7a488);
    for(const s of [-1,1]){
      band(s*1.67,s*2.25,21.022,'slate',0x574f43);
      band(s*1.76,s*1.81,21.034,'brass',gilt);
      band(s*2.12,s*2.19,21.034,'paint',0xcab18a);
    }
  }
}
// Battered breastwork with individual masonry courses and toe blocks seated
// below the terrain. The crown stays below the platform at every azimuth.
function revetment(P,low){
  const n=low?23:46, r=20.63;
  const at=(a,r,y)=>[160+Math.sin(a)*r,y,42+Math.cos(a)*r];
  for(let i=0;i<n;i++){
    const a=-1.36+2.72*(i+.5)/n;
    const w=2.72*r/n;
    P.box('stone',0x756552,...at(a,r,15.63),w*1.08,10.38,.96,a);
    P.box('slate',0x514c44,...at(a,r,20.85),w*1.035,.23,1.24,a);
    if(!low){
      P.box('stone',lime[i%5],...at(a,r,20.985),w-.007,.064,1.18,a);
      if(i%4===1){
        P.box('stone',0x655c51,...at(a,r+.52,13.51),1.54,13.4,1.2,a);
        P.box('slate',slate,...at(a,r+.52,20.12),1.7,.31,1.4,a);
      }
    }
  }
}
export function hillWorks(low,guns,route,preserveBattery=false){
  return buildGuildHall({id:'cannon_hill',dress(P){
    stair(P,low);causeway(P);promenade(P,route);revetment(P,low);
    if(!preserveBattery)for(const q of guns)station(P,q,low);
  }},low);
}
