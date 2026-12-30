// Closed homes on the former rental lots. Both render paths consume the same
// dimensions and the same mesh, in a right-handed frame with +Z facing the road.
import * as THREE from 'three';
import { RENTABLE_SHOPS } from './hillShops.js';
import { VILLAGE_LOTS, lotFrame } from './village.js';

// Keep the trader, four working counters and civic buildings out of this set.
// L4/L5 are intercepted by the pet shop and Rum Row before they can be placed.
const vacant = new Map(RENTABLE_SHOPS.filter(o=>/^(?:L[45]|[LR](?:[6-9]|1[0-2]))$/.test(o.lot)).map(o=>[o.lot,o]));
export const isHillHouse = key=>vacant.has(key);
// Limewash, joinery, roof tile, secondary plaster, timber and cut stone.
const finishes = [
  ['Sea glass', 0x76aea3,0x194852,0xa54b31,0xe6ceb0,0x5a3828,0xdcc7a1],
  ['Marigold',  0xe2af58,0x245454,0x486272,0xfae3b4,0x54362c,0xe9d4af],
  ['Sienna',    0xc86c51,0x483c38,0x77362b,0xf2c890,0x512e23,0xead4aa],
  ['Salt blue', 0x7197ae,0x263649,0xad5432,0xe7d4a7,0x5d3626,0xf1dfb8],
  ['Ivory',     0xe8d6aa,0x733036,0x415562,0xdca766,0x4c3027,0xe9d9bd],
  ['Palm',      0x94a479,0x263f39,0x9e472b,0xf2d49e,0x563829,0xe4c89b],
  ['Indigo',    0x536c89,0x202c3a,0x584439,0xc9ad83,0x3c2b29,0xe1cfaf],
  ['Rose',      0xd88e78,0x375761,0x4b5359,0xf0d1a1,0x51342c,0xf2d9b7],
  ['Lagoon',    0x378486,0x133d42,0xa54830,0xd9af73,0x533024,0xf1deba],
  ['Clay',      0xb38056,0x4a3731,0x6a3730,0xe1cbb4,0x462c24,0xd6bd97],
];
const forms=['Gallery','Gabled house','Bay house','Veranda','Customs house','Mansard'];
// Authored house combinations, numbered in the same order as the lots.
// Style and colour are independent so facing houses never mirror one another.
const LEFT  = ['81','53','10','32','24','05','41','63','72']; // L4 onward
const RIGHT = ['74','41','63','80','51','15','22'];           // R6 onward
const BLOCK = ['30','11','82','43','24','65','84','21','55','70','13','41',
               '62','03','44','71','50','15','83','31','94','60',null,'25'];
function finish(spec,pair){
  const color=+pair[0], style=+pair[1], floors=spec.floors;
  const h=(spec.key==='V7'?5.75:spec.district==='Village'?5.02:4.63)+(floors-1)*3.36;
  return {...spec,h,color,style,name:finishes[color][0]+' · '+forms[style]};
}
export function hillHouse(key,door,center){
  const s=vacant.get(key); if(!s)return null;
  const num=+key.slice(1), sign=key[0]==='L'?1:-1;
  // On both end lots the street tapers at the fountain. The original
  // object origin remains fixed even though its last bay is offset.
  const offset=center??(num===12?-sign*2.2255:0);
  const dx=door?.x??(s.lz-s.door.lz)*sign;
  return finish({key,district:'Hill Street',street:'Hill Street',floors:s.storeys,
    w:s.w,d:door?door.z*2:s.d,du:dx-offset,doorW:s.doorW,slope:.11*sign,
    base:2.3,offset,seed:num+(sign<0?17:0)},sign>0?LEFT[num-4]:RIGHT[num-6]);
}
export function villageHouse(o,ph=3){
  if(!o||o.usa)return null;
  const f=lotFrame(o),w=f.w-.10;
  const street=o.n<=5||o.n===7||o.n===8?'Rum Row':
    [6,10,13,14,18,19,21,22].includes(o.n)?'Cutlass Lane':'Powder Lane';
  return finish({key:'V'+o.n,district:'Village',street,floors:o.fl,w,d:f.d-.10,
    du:f.du,doorW:Math.min(4,w*.36),slope:0,base:Math.max(.6,ph+.14),offset:0,seed:o.n+33},BLOCK[o.n-1]);
}
export const catalog=()=>[
  ...[...vacant.keys()].filter(k=>+k.slice(1)>=6).map(k=>hillHouse(k)),
  ...VILLAGE_LOTS.filter(o=>!o.usa).map(o=>villageHouse(o)),
];

// A face writer avoids a temporary BoxGeometry and a draw call for each
// shutter, sill and roof tile. Local UV.x codes match the shared town library.
const STONE=1,TRIM=2,PLASTER=4,TIMBER=6,PLANK=7,TILE=9,METAL=10;
// Generated vacant-house High-only material selectors. 17..21 retain the
// existing atlas sample but flag millimetre-scale relief (libTex/look).
// UV.x > 1 cannot alias normalized GLB codes (including casino 13..15).
// Compact and distant houses retain their original 0..12 codes.
const FACADE_RELIEF={ [STONE]:17,[TRIM]:18,[PLASTER]:19,[TIMBER]:20,[PLANK]:21 };
const shade=new THREE.Color(),cache=new Map();
function rgb(c){
  let v=cache.get(c);
  if(!v){shade.setHex(c);v=[shade.r,shade.g,shade.b];cache.set(c,v);}
  return v;
}
const ink=0x18252b,light=0xffdf94,brass=0xd49a42,iron=0x2b2e32;
// The same real roof rings as houseGeometry. Height is local to the lot,
// including the dormer slopes, ridge, seam and chimney caps that a player
// can see. No new terrain or phantom plane above the house.
function roofShape(spec){
 const {w,d,style}=spec,village=spec.district==='Village';
 const over=village?.038:.19,rx=w/2+over,rz=d/2+.314;
 const rise=Math.min(village?3.6:2.86,Math.min(w,d)*.244)+.24;
 return {over,rx,rz,rise,hip:style===1?0:Math.min(w*.29,d*.34)};
}
export function houseRoofSurvey(spec){
 const {w,d,h,style,seed}=spec,{rx,rz,rise,hip}=roofShape(spec),manor=spec.key==='V7';
 const y0=h+.068,seam=h+rise*.714,peak=h+rise;
 const ratio=(a,b,x)=>b>0?Math.max(0,(a-Math.abs(x))/b):Infinity;
 const cap=(x,z,cx,cz,hx,hz)=>Math.abs(x-cx)<=hx&&Math.abs(z-cz)<=hz;
 const slope=(q,run)=>run>0?q/run:0;
 const grade=style===5?Math.max(slope(seam-y0,rz*.234),slope(seam-y0,hip*.52),
   slope(peak-seam,rz*.766),slope(peak-seam,hip*.48)):
   Math.max(slope(peak-y0,rz),slope(peak-y0,hip));
 function at(x,z){
   let y=y0;
   if(style===5){
     const t=Math.min(1,ratio(rz,rz*.234,z),ratio(rx,hip*.52,x));
     y=y0+(seam-y0)*t;
     if(t===1){
       const u=Math.min(1,ratio(rz*.766,rz*.766,z),ratio(rx-hip*.52,hip*.48,x));
       y=seam+(peak-seam)*u;
     }
     if(cap(x,z,0,0,rx-hip*.52+.0195,rz*.77))y=Math.max(y,seam+.069);
   }else{
     const t=Math.min(1,ratio(rz,rz,z),ratio(rx,hip,x));
     y=y0+(peak-y0)*t;
   }
   if(cap(x,z,0,0,rx-hip+.0285,.16))y=Math.max(y,peak+.0985);
   const dormer=(u,span,a,b,v)=>{
     if(z>=0&&z<=v&&Math.abs(x-u)<=span)y=Math.max(y,a+(b-a)*(1-Math.abs(x-u)/span));
   };
   if(style===1||style===4||style===2||manor){
     const tall=style===1||manor;
     dormer(0,Math.min(w*(tall?.34:.27),manor?5:3.43),h+.058,h+rise*(tall?.98:.72),rz+.066);
   }
   if(style===5)for(const s of [-1,1])dormer(s*w*.203,1.05,h+.075,h+rise*.67,rz+.044);
   if(style!==3&&seed%4!==1){
     const px=(seed%2?1:-1)*Math.min(w*.308,rx-.71),pz=-d*.153,py=peak+.31;
     for(const [a,b,top] of [[.358,.3975,py],[.44,.4655,py+.21],[.373,.402,py+.2895]])
       if(cap(x,z,px,pz,a,b))y=Math.max(y,top);
   }
   return y;
 }
 return {at,eave:y0,max:peak+.60,grade};
}

export function houseGeometry(spec,low=false){
  const {w,d,h,floors,style,seed,slope,du,doorW,base}=spec;
  const village=spec.district==='Village', manor=spec.key==='V7';
  const [,paint,trim,roof,accent,wood,cream]=finishes[spec.color];
  const xh=w/2,z=d/2,ground=h-3.36*(floors-1), stone=seed%2?0xa79880:0xbba889;
  const pos=[],uv=[],col=[],ix=[];
  const lampSide=du>0?-1:1;
  const lampX=du+lampSide*(doorW/2+.64), lampY=slope*du+2.26;
  // Phone merges bake the house transforms. Preserve the in-plane distance
  // to the lantern on front faces only. Two 10-bit coordinates at 1/32 m
  // fit exactly in one UV float. V <= 1 keeps the original material meaning.
  const channel=d=>Math.max(0,Math.min(1023,512+Math.round(32*d)));
  const offset=p=>2+1024*channel(p[0]-lampX)+channel(p[1]-lampY);
  function face(c,mat,a,b,e,f){
    const n=pos.length/3,code=(2*(low?mat:(FACADE_RELIEF[mat]??mat))+.5)/32,t=rgb(c);
    // Hill's material reads negative UV.y as warm fill. Carry just the
    // lantern glass and lit panes through the phone merge and both LODs.
    const v = village || mat !== 0 ? .5 : c === light ? -1.45 :
      c === 0xe2ac5f || c === 0xaf6432 ? -.43 : .5;
    const front=!village && v>0 && Math.min(a[2],b[2],e[2],f?f[2]:z)>=z-.03;
    pos.push(...a,...b,...e);col.push(...t,...t,...t);
    if(front)uv.push(code,offset(a),code,offset(b),code,offset(e));
    else uv.push(code,v,code,v,code,v);
    ix.push(n,n+1,n+2);
    if(f){pos.push(...f);col.push(...t);uv.push(code,front?offset(f):v);ix.push(n,n+2,n+3);}
  }
  // Producer island-building joinery: High-only shaded dimensional forms.
  // Keep the current encoded lamp and facade-relief material channels intact.
  function gradeFace(c,m,a,b,e,f,l,r,u=l,t=r){
    face(c,m,a,b,e,f);
    for(let k=col.length-12;k<col.length;k+=3){
      const q=k-col.length, v=q===-12?l:q===-9?u:q===-6?t:r;
      col[k]*=v;col[k+1]*=v;col[k+2]*=v;
    }
  }
  function gradient(x,y,v,a,b,c,m,bot,top){
    const l=x-a*.5,r=x+a*.5,lo=y-b*.5,hi=y+b*.5;
    gradeFace(c,m,[l,lo,v],[r,lo,v],[r,hi,v],[l,hi,v],bot,top,bot*.8,top*.88);
  }
  function pullRing(x,y,v,r,t,c,n=10){
    const pt=(i,R)=>[x+Math.cos(i*2*Math.PI/n)*R,y+Math.sin(i*2*Math.PI/n)*R,v];
    for(let i=0;i<n;i++)face(i>=n*.5?0x9e6128:c,METAL,pt(i,r-t),pt(i,r),pt(i+1,r),pt(i+1,r-t));
  }
  // Front plates are used only against solid surfaces. Trims casting a
  // silhouette have returns. The building and eaves are closed on all sides.
  function plate(x,y,v,a,b,c,m=0){
    const l=x-a/2,r=x+a/2,lo=y-b/2,hi=y+b/2;
    face(c,m,[l,lo,v],[r,lo,v],[r,hi,v],[l,hi,v]);
  }
  function block(x,y,v,a,b,t,c,m=TRIM,back=false){
    const l=x-a/2,r=x+a/2,lo=y-b/2,hi=y+b/2,j=v-t/2,k=v+t/2;
    const A=[l,lo,k],B=[r,lo,k],C=[r,hi,k],D=[l,hi,k],E=[l,lo,j],F=[r,lo,j],G=[r,hi,j],H=[l,hi,j];
    face(c,m,A,B,C,D);face(c,m,E,A,D,H);face(c,m,B,F,G,C);
    face(c,m,D,C,G,H);face(c,m,E,F,B,A);if(back)face(c,m,F,E,H,G);
  }
  function stripe(x0,y0,x1,y1,v,t,c,m=TRIM){
    const l=Math.hypot(y1-y0,x1-x0),u=(y1-y0)*t*.5/l,b=(x1-x0)*t*.5/l;
    face(c,m,[x0+u,y0-b,v],[x1+u,y1-b,v],[x1-u,y1+b,v],[x0-u,y0+b,v]);
  }
  function arch(x,y,v,r,rise,border,c,m=TRIM){
    const n=low?8:14;
    const p=(i,t)=>[x+(r+t)*Math.cos(Math.PI*i/n),y+(rise+t)*Math.sin(Math.PI*i/n),v];
    for(let i=0;i<n;i++){
      if(border)face(c,m,p(i,0),p(i,border),p(i+1,border),p(i+1,0));
      else face(c,m,[x,y,v],p(i,0),p(i+1,0));
    }
  }
  function pendant(x,y,v){
    block(x,y+.44,v-.17,.082,.095,.44,iron,METAL,true);
    block(x,y+.3,v,.067,.24,.069,iron,METAL,true);
    block(x,y,v,.225,.38,.21,light,0,true);
    for(const t of [-1,1])block(x,y+t*.22,v,.30,.074,.28,iron,METAL,true);
    if(!low)for(const t of [-1,1])plate(x+t*.086,y,v+.109,.026,.38,wood,TIMBER);
  }
  // The stone skirt extends below the lowest sampled grade. The masonry,
  // doorway backing and both oak leaves are opaque down through the sill.
  const bottom=-base,skirt=ground-.25;
  block(0,(skirt+bottom)/2,0,w,skirt-bottom,d,style===4?stone:cream,style===4?STONE:PLASTER,true);
  block(0,(skirt+h)/2,0,w,h-skirt,d,paint,PLASTER,true);
  block(0,(.31+bottom)/2,0,w+.064,.31-bottom,d+.07,stone,STONE,true);
  block(0,skirt,0,w+.094,.23,d+.31,style===3?wood:trim,TIMBER,true);
  block(0,skirt+.165,0,w+.118,.11,d+.37,cream,TRIM,true);
  if(floors>2)block(0,ground+3.22,0,w+.07,.127,d+.21,accent,TRIM,true);
  for(const side of [-1,1]){
    const x=side*(xh-.218);
    block(x,h/2, z+.069,.392,h,.157,style===1?wood:stone,style===1?TIMBER:STONE);
    if(!low&&style!==1)for(let i=0;i<Math.floor(h/.72);i++){
      plate(side*(xh-.243),i*.72+.43,z+.16,.43,.305,cream,TRIM);
    }
  }

  // Portals have two meeting leaves, iron straps, brass pulls and either
  // a radial fanlight or a hood and a glazed row above the oak.
  const sill=slope*du, hw=doorW/2, doorTop=sill+(village?3.30:2.99);
  const curved=style!==2&&style!==5;
  const leaf=style===0||style===3?trim:wood, edge=leaf===wood?0x34251e:0x152f33;
  const db=sill-hw*Math.abs(slope)-.24;
  block(du,(doorTop+db)/2,z+.049,doorW+.08,doorTop-db,.179,edge,TIMBER);
  for(const side of [-1,1]){
    const dx=du+side*hw/2, ax=du+side*(hw+.142);
    block(dx,(doorTop+db)/2,z+.158,hw-.024,doorTop-db-.028,.062,leaf,PLANK);
    block(ax,(doorTop+db)/2,z+.126,.29,doorTop-db+.06,.295,style===1?wood:stone,TRIM);
    block(ax,doorTop-.024,z+.13,.41,.19,.374,cream);
    if(!low){
      for(let p=1;p<6;p++)plate(du+side*p*hw/6,(doorTop+db)/2,z+.195,.013,doorTop-db-.06,edge);
      for(const sy of [sill+.66,doorTop-.85]){
        const H=sy===sill+.66?.68:1.12;
        plate(dx,sy,z+.20,hw*.72,H,edge);
        plate(dx,sy,z+.205,hw*.72-.13,H-.128,leaf,TIMBER);
        plate(dx,sy+H*.5-.049,z+.212,hw*.72-.056,.042,0xbc8955,METAL);
      }
    }
    for(const yy of [sill+.31,doorTop-.30]){
      const ax=du+side*hw*.71;
      plate(ax,yy,z+.218,hw*.53,.092,iron,METAL);
      if(!low)for(const t of [-1,1])plate(ax+t*hw*.19,yy,z+.227,.042,.043,brass,METAL);
    }
    const knob=du+side*.173;
    plate(knob,sill+1.33,z+.226,.143,.32,iron,METAL);
    block(knob,sill+1.31,z+.258,.103,.133,.085,brass,METAL);
  }
  block(du,doorTop,z+.152,doorW+.03,.127,.225,edge,TIMBER);
  if(curved){
    arch(du,doorTop+.04,z+.097,hw,.704,0,ink,0);
    arch(du,doorTop+.04,z+.114,hw-.012,.69,.313,cream);
    if(!low)for(let i=1;i<8;i++){
      const a=i*Math.PI/8;
      stripe(du,doorTop+.045,du+hw*Math.cos(a),doorTop+.045+.69*Math.sin(a),z+.132,.041,brass,METAL);
    }
    block(du,doorTop+.855,z+.135,.31,.425,.315,stone);
  }else{
    plate(du,doorTop+.388,z+.075,doorW,.68,ink);
    for(const j of [-1,0,1])plate(du+j*hw*.53,doorTop+.37,z+.095,.059,.65,brass,METAL);
    block(du,doorTop+.739,z+.14,doorW+.54,.19,.39,wood,TIMBER);
    block(du,doorTop+.882,z+.17,doorW+.79,.114,.54,accent);
  }
  // Raised bolection mouldings and ring pulls stay within the existing
  // sealed door frame. No collision, position, or saved lot IDs change.
  if(!low){
    for(const side of [-1,1]){
      const dx=du+side*hw*.5;
      for(const yy of [sill+.66,doorTop-.85]){
        const hh=yy===sill+.66?.34:.56;
        for(const t of [-1,1]){
          gradient(dx,yy+t*(hh-.055),z+.224,hw*.72-.037,.056,leaf,TIMBER,t===1?.41:1.16,t===1?.85:2.44);
          gradient(dx+t*(hw*.36-.044),yy,z+.23,.066,hh*2-.076,leaf,TIMBER,t<0?1.62:.54,t<0?2.13:.83);
        }
      }
      const x=du+side*.173;
      pullRing(x,sill+1.204,z+.311,.114,.032,0xf1b85a,14);
    }
    if(curved){
      arch(du,doorTop+.043,z+.149,hw*.465,.323,.038,0xf1b85a,METAL);
      arch(du,doorTop+.043,z+.148,hw*.966,.642,.043,wood,TIMBER);
    }
  }
  pendant(lampX,lampY,z+.405);
  if(village&&!low)pendant(du-lampSide*(hw+.64),sill+2.26,z+.405);

  function window(x,cy,a,b,upper,i){
    const shutter=upper||style===0||style===1||style===5,shw=Math.min(.38,a*.275);
    const v=z+.135, gold=(i+seed)%5===1,frame=upper?cream:trim;
    // Inset glazing, reveal, reflected upper panes, lintel and sill.
    block(x,cy,z+.053,a+.20,b+.19,.136,frame,TIMBER);
    plate(x,cy,v,a,b,ink);
    if(low){
      plate(x,cy+b*.19,v+.005,a-.093,b*.50,gold?0xe2ac5f:0x436575);
      plate(x,cy-b*.238,v+.006,a-.094,b*.313,gold?0xaf6432:0x2e4755);
      plate(x,cy,v+.013,.064,b,frame,TIMBER);
      plate(x,cy+.033,v+.015,a,.063,frame,TIMBER);
    }else{
      // Producer depth read: shaded glass and two continuous panes.
      // Use current warm glass colors so Hill's baked light is retained.
      gradient(x,cy+b*.23,v+.009,a-.078,b*.46,gold?0xe2ac5f:0x436575,0,gold?.85:.55,gold?.58:1.15);
      gradient(x,cy-b*.23,v+.01,a-.078,b*.46,gold?0xaf6432:0x2e4755,0,gold?.42:.12,gold?.85:.55);
      plate(x,cy,v+.039,.063,b,frame,TIMBER);
      plate(x,cy+.033,v+.043,a,.064,frame,TIMBER);
      plate(x,cy+.257*b,v+.047,a,.044,frame,TIMBER);
      if((seed+i)%3!==1)plate(x,cy-.23*b,v+.047,a,.044,frame,TIMBER);
      for(const t of [-1,1]){
        const u=x+t*(a/2+.022),a0=u-t*.036;
        plate(u,cy,v+.066,.073,b+.115,frame,TIMBER);
        face(t<0?wood:frame,TIMBER,[a0,cy-b/2,v+.032-t*.034],[a0,cy-b/2,v+.032+t*.034],
             [a0,cy+b/2,v+.032+t*.034],[a0,cy+b/2,v+.032-t*.034]);
        plate(u+t*.037,cy,v+.071,.018,b+.117,cream,TRIM);
      }
      gradient(x,cy-b/2-.034,v+.069,a+.174,.088,frame,TIMBER,.64,1.16);
      gradient(x,cy+b/2+.034,v+.069,a+.174,.088,frame,TIMBER,.43,.86);
    }
    block(x,cy-b/2-.093,z+.12,a+.4,.143,.35,upper?cream:stone);
    if(shutter)for(const t of [-1,1]){
      const sx=x+t*(a/2+.123+shw/2);
      if(low)plate(sx,cy,z+.064,shw,b+.15,trim,PLANK);
      else {
        block(sx,cy,z+.062,shw,b+.134,.114,trim,TIMBER);
        plate(sx,cy,z+.124,shw*.82,b*.83,ink);
        for(let j=0;j<9;j++){
          const y=cy+(j-4)*b*.091,q=shw*.403;
          gradeFace(trim,TIMBER,[sx-q,y-.039*b,z+.181],[sx+q,y-.039*b,z+.181],
            [sx+q,y+.044*b,z+.124],[sx-q,y+.044*b,z+.124],1.41,.68);
        }
        for(const y of [-1,1])plate(sx,cy+y*b*.448,z+.149,shw*.96,.044,iron,METAL);
      }
    }
    if(!upper&&(style===0||style===4)){
      arch(x,cy+b/2+.035,z+.041,a/2,.415,0,ink,0);
      arch(x,cy+b/2+.035,z+.068,a/2,.415,.148,stone);
    }else if(!low)block(x,cy+b/2+.139,z+.112,a+.34,.094,.273,frame);
    if(!low&&upper&&(seed+i)%4===1){
      const y=cy-b/2-.20;
      block(x,y,z+.235,a+.13,.255,.46,wood,PLANK,true);
      block(x,y+.106,z+.24,a+.19,.063,.493,accent,TRIM,true);
      for(let j=0;j<5;j++){
        const u=x+(j-2)*a*.189;
        const H=.22+.09*((seed+j)%3);
        face(j%2?0x537044:0x345335,0,[u-.21,y+.11,z+.43],[u+.21,y+.11,z+.43],[u+.13,y+H,z+.40],[u-.12,y+H+.071,z+.40]);
        if(j%2)plate(u,y+H-.03,z+.458,.127,.119,seed%2?0xdd5540:0xf4ad5f);
      }
    }
  }
  for(const [a,b] of [[-xh+.51,du-hw-.48],[du+hw+.48,xh-.51]]){
    const count=Math.floor((b-a)/2.43);
    for(let j=0;j<count;j++){
      const stride=(b-a)/count,x=a+(j+.5)*stride;
      window(x,2.16+slope*x,Math.min(1.69,stride-1.22),1.94,false,j+(x>du?1:0));
    }
  }
  const bays=Math.max(3,Math.min(9,Math.round((w-.9)/(village?3.63:3.14))));
  const pitch=(w-.93)/bays;
  for(let level=1;level<floors;level++){
    const bottom=ground+(level-1)*3.36;
    for(let i=0;i<bays;i++){
      const x=(i-(bays-1)*.5)*pitch;
      window(x,bottom+1.59,Math.min(1.64,pitch-1.22),1.91,true,i+level);
    }
  }
  // Shallow shaded return windows keep the exposed end elevations readable
  // from bridges, side streets and the harbour. Keep them inside the party line.
  for(const s of [-1,1]){
    const u=s*(xh+.014);
    const n=Math.min(5,Math.round(d/4));
    for(let i=0;i<n;i++)for(let j=0;j<floors;j++){
      const y=j?ground+1.58+(j-1)*3.36:2.35;
      const cz=-(i-(n-1)/2)*d/n;
      const panel=(U,m,a,b,c)=>face(c,0,[U,y-b/2,cz+s*a/2],[U,y-b/2,cz-s*a/2],
        [U,y+b/2,cz-s*a/2],[U,y+b/2,cz+s*a/2]);
      panel(u,0,1.26,1.84,trim);panel(u+s*.007,0,.91,1.55,ink);
      if(!low)panel(u+s*.014,0,.96,.067,cream);
    }
  }
  for(let i=0;i<bays;i++)for(let j=1;j<floors;j++){
    const x=(i-(bays-1)*.5)*pitch,y=ground+1.55+(j-1)*3.36;
    plate(x,y,-z-.017,-1.31,1.94,trim);
    plate(x,y,-z-.026,-.99,1.69,ink);
    if(!low)plate(x,y,-z-.034,-1.04,.084,cream);
  }

  // Projecting galleries, short Juliet rails and the manor's second tier.
  // Brackets spring from the wall above the door and stay over head height.
  function gallery(y,len,depth,x,posts){
    const count=Math.max(2,Math.ceil(len/2.95));
    const v=z+depth-.09;
    block(x,y,z+depth/2,len,.187,depth,wood,TIMBER,true);
    block(x,y-.068,v,len+.034,.136,.17,accent,TRIM,true);
    for(const s of [-1,1]){
      block(x+s*(len/2-.069),y+.967,z+depth/2,.11,.108,depth,wood,TIMBER,true);
      block(x+s*(len/2-.069),y+.49,z+.116,.104,.95,.11,trim,TIMBER,true);
    }
    for(let i=0;i<=count;i++){
      const ux=x+(len-.18)*(i/count-.5),height=posts?3.18:1.046;
      block(ux,y+height/2,v,.15,height,.147,trim,TIMBER,true);
      if(!low){
        block(ux,y+height-.086,v,.209,.165,.202,accent,TRIM,true);
        for(const side of [-1,1]){
          const u=ux+side*.07;
          const p=[u,y-.81,z],q=[u,y-.123,z+depth*.84],r=[u,y-.123,z];
          face(wood,TIMBER,p,...(side>0?[r,q]:[q,r]));
        }
        face(trim,TIMBER,[ux-.07,y-.81,z],[ux+.07,y-.81,z],
          [ux+.07,y-.123,z+depth*.84],[ux-.07,y-.123,z+depth*.84]);
      }
    }
    for(const h of [.22,.955])block(x,y+h,v,len,.103,.166,trim,TIMBER,true);
    const rails=Math.ceil(len/(low?.41:.235));
    for(let j=0;j<rails;j++){
      const u=x+len*((j+.5)/rails-.5);
      if(low)plate(u,y+.56,v+.014,.065,.69,wood,TIMBER);
      else block(u,y+.56,v,.061,.695,.061,style===0?cream:iron,TIMBER,true);
    }
    if(posts){
      block(x,y+3.141,z+depth/2,len+.16,.185,depth+.15,wood,TIMBER,true);
      block(x,y+3.258,z+depth/2,len+.25,.112,depth+.23,roof,TILE,true);
    }
  }
  const railY=ground-.044;
  if(style===0||style===3||manor){
    gallery(railY,w-.58,style===0?1.13:1.37,0,style===3||manor);
    if(manor)gallery(railY+3.39,w*.65,1.01,0,false);
  }else if(style===2||style===4){
    const length=Math.min(w-.86,style===2?pitch*1.72:pitch*2.39);
    const center=style===2?Math.max(-xh+length/2+.39,Math.min(xh-length/2-.39,du)):0;
    gallery(railY,length,.82,center,false);
  }
  // Hipped, clipped gable and broken-slope roofs share a ridge and drip edge.
  const {over,rx,rz,rise,hip}=roofShape(spec);
  block(0,h-.156,0,w+over*1.27,.254,d+.26,wood,TIMBER,true);
  block(0,h-.01,0,rx*2,.16,rz*2,cream,TRIM,true);
  const ring=(y,u,v)=>[[-u,y,v],[u,y,v],[u,y,-v],[-u,y,-v]];
  function roofBand(a,b,top=false){
    for(let i=0;i<4;i++){
      const j=(i+1)%4, wall=style===1&&i%2;
      const c=wall?paint:roof, m=wall?PLASTER:TILE;
      if(top&&i%2)face(c,m,a[i],a[j],b[i]);
      else face(c,m,a[i],a[j],b[j],b[i]);
    }
  }
  const drip=ring(h+.068,rx,rz), peak=ring(h+rise,rx-hip,0);
  if(style===5){
    const seam=ring(h+rise*.714,rx-hip*.52,rz*.766);
    roofBand(drip,seam);roofBand(seam,peak,true);
    block(0,h+rise*.714,0,2*(rx-hip*.52)+.039,.138,rz*1.54,trim,TIMBER,true);
  }else roofBand(drip,peak,true);
  block(0,h+rise+.016,0,2*(rx-hip)+.057,.165,.32,roof,TILE,true);
  if(!low)for(let i=0;i<Math.floor(w/.69);i++){
    const px=(i+.5)*w/Math.floor(w/.69)-xh;
    block(px,h-.343,z+.105,.132,.211,.309,wood,TIMBER,true);
  }
  // Project the gable into the roof volume, so its hood has real sides
  // and a back support even when viewed from a higher roof or the fort.
  function dormer(x,span,a,peakY,v,back){
    const left=[x-span,a,v],right=[x+span,a,v],tip=[x,peakY,v];
    const l=[x-span,a,back],r=[x+span,a,back],t=[x,peakY,back];
    face(style===4?cream:accent,PLASTER,left,right,tip);
    face(roof,TILE,left,tip,t,l);face(roof,TILE,tip,right,r,t);
    face(roof,TILE,l,t,r);
    const H=peakY-a;
    for(const s of [-1,1]){
      stripe(x+s*span,a,x,peakY,v+.031,.156,cream);
      if(!low)stripe(x+s*span*.81,a+.025,x,peakY-.255,v+.033,.062,trim);
    }
    plate(x,a+.315*H,v+.045,.52*H,.394*H,wood,TIMBER);
    for(let i=0;i<3;i++)plate(x,a+(.211+i*.104)*H,v+.058,.442*H,.046,ink);
    block(x,a+.077,v,.13+2*span,.161,.18,cream,TRIM,true);
  }
  if(style===1||style===4||style===2||manor){
    const tall=style===1||manor;
    const span=Math.min(w*(tall?.34:.27),manor?5:3.43);
    dormer(0,span,h+.058,h+rise*(tall?.98:.72),rz+.066,0);
  }
  if(style===5){
    for(const s of [-1,1])dormer(s*w*.203,1.05,h+.075,h+rise*.67,rz+.044,0);
  }
  if(style!==3&&seed%4!==1){
    const px=(seed%2?1:-1)*Math.min(w*.308,rx-.71);
    const py=h+rise+.31;
    block(px,(py+h)/2,-d*.153,.716,py-h,.795,stone,STONE,true);
    block(px,py+.097,-d*.153,.88,.226,.931,cream,TRIM,true);
    block(px,py+.239,-d*.153,.746,.101,.804,iron,METAL,true);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute(new Float32Array(pos.length),3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(ix);geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  return geo;
}
