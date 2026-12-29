// The exchange is a near-only interior. Local depth is positive into the
// hall. The real board meshes, both door bores and every walk surface
// remain independent of this batch.
import * as T from 'three';
import {HQ,HQ_PROPS,HQ_PANELS,HQ_SQUAD_BOARDS,HQ_BOARD_BAND} from './site.js';
import {HQ_TRUSSES,HQ_CHANDELIER_Y} from './hqBuildingModel.js';
import {HQ_CHANDELIERS,HQ_LANTERNS,HQ_LANTERN_Y} from './model.js';
import {meshBuffer,quarry} from './gatehouse.js';

const Y=HQ.floor, pi=Math.PI, tau=2*pi, cx=HQ.door.lx;
const oak=0x613222,heart=0x381c16,light=0x9e5b36,shade=0x1c1011,
      dark=0x0d2024,enamel=0x15524e,viridian=0x318376,
      brass=0xc5853d,gold=0xffcf76,rim=0xffeda8,iron=0x241d21,
      cream=0xc4a887,ash=0x856f5d;
const pair=[-1,1];
export function buildExchangeHall(low=false){
  const stock=meshBuffer(),face=stock.face;
  let P;
  const local=(x,z,nx,nz)=>{P=(u,y,d)=>[x+nz*u+nx*d,Y+y,z-nx*u+nz*d];};
  function rect(x,y,d,w,h,c,k=1){
    const a=x-w/2,b=x+w/2,t=y+h/2,l=y-h/2;
    face(P(a,l,d),P(b,l,d),P(b,t,d),P(a,t,d),c,k);
  }
  // Dressed front face at d. The back of a wall moulding is never visible.
  function beam(x,y,d,w,h,depth,c,k=1){
    const a=x-w/2,b=x+w/2,t=y+h/2,l=y-h/2,r=d-depth;
    rect(x,y,d,w,h,c,[.62*k,.65*k,1.26*k,1.2*k]);
    face(P(a,l,r),P(b,l,r),P(b,l,d),P(a,l,d),c,k*.55);
    face(P(a,t,d),P(b,t,d),P(b,t,r),P(a,t,r),c,k*1.3);
    face(P(a,l,r),P(a,l,d),P(a,t,d),P(a,t,r),c,k*.68);
    face(P(b,l,d),P(b,l,r),P(b,t,r),P(b,t,d),c,k*.73);
  }
  function frame(x,y,d,w,h,t,c,k=1){
    for(const s of pair){
      rect(x,y+s*(h-t)*.5,d,w,t,c,k*(s>0?1.23:.88));
      rect(x+s*(w-t)*.5,y,d,t,h-2*t,c,k);
    }
  }
  function gem(x,y,d,r,c=gold){
    const a=P(x-r,y,d),b=P(x,y-r*1.4,d),e=P(x+r,y,d),f=P(x,y+r*1.4,d);
    face(a,b,f,null,c,1.35);face(b,e,f,null,c,.63);
  }
  function arc(x,y,d,r,R,c,n,start=0,end=tau,aspect=1,k=1){
    const p=(a,r)=>P(x+r*Math.cos(a),y+r*aspect*Math.sin(a),d);
    for(let i=0;i<n;i++){
      const a=start+(end-start)*i/n,b=a+(end-start)/n;
      if(r>0)face(p(a,r),p(a,R),p(b,R),p(b,r),c,k*(1+.28*Math.sin(a)));
      else face(P(x,y,d),p(a,R),p(b,R),null,c,k);
    }
  }
  function rose(x,y,d,r){
    const n=low?24:48;
    arc(x,y,d,0,r,shade,n);
    arc(x,y,d+.012,r*.06,r*.95,enamel,n);
    arc(x,y,d+.021,r*.91,r*.97,gold,n);
    arc(x,y,d+.023,r*.56,r*.63,brass,n);
    for(let j=0;j<8;j++){
      const a=j*pi/4,pt=(a,t)=>P(x+r*t*Math.cos(a),y+r*t*Math.sin(a),d+.05);
      const A=pt(a,0),B=pt(a,j%2?.61:.89);
      face(A,pt(a-pi/8,.26),B,null,brass);
      face(A,B,pt(a+pi/8,.26),null,rim);
    }
    gem(x,y,d+.075,r*.108,rim);
  }

  // Bevelled mahogany panelling. The clear spans stop at the reveals.
  function dado(l,r){
    const m=(l+r)/2,w=r-l,n=Math.ceil(w/1.84),span=w/n;
    rect(m,.83,.052,w,1.66,heart);
    for(let j=0;j<n;j++){
      const x=l+(j+.5)*span;
      rect(x,.83,.068,span-.09,1.23,shade);
      frame(x,.83,.077,span-.17,1.16,.037,brass,.78);
      rect(x,.83,.084,span-.27,1.04,oak,[.38,.46,1.1,.84]);
      if(!low){frame(x,.83,.098,span-.36,.94,.04,light,.62);gem(x,.83,.11,.064,brass);}
    }
    beam(m,1.53,.19,w,.14,.16,oak);
    rect(m,1.56,.205,w,.04,gold);beam(m,.108,.139,w,.18,.11,heart);
    rect(m,.2,.15,w,.025,brass);
  }
  function pier(x){
    beam(x,5.14,.23,.67,10.22,.24,heart);
    rect(x,5,.24,.5,9.9,oak,[.54,.58,1.03,1.05]);
    for(const s of pair)rect(x+s*.224,5,.254,.043,9.92,brass);
    rect(x,5.1,.26,.26,8.81,heart);
    for(const y of [1.5,6.94,9.74]){
      beam(x,y,.31,.786,.25,.142,light);rect(x,y+.048,.322,.79,.053,gold);
    }
    for(const y of [2.31,5.93,8.33])gem(x,y,.27,.11);
  }
  // Board surrounds are outside the face footprint, including the lip.
  function surround(w,h,y,big=false){
    const a=w*.5,b=h*.5;
    rect(0,y-.05,.042,w+1.13,h+1.19,shade,[.43,.46,1,1]);
    for(const s of pair){
      beam(0,y+s*(b+.207),.285,w+.88,.398,.25,oak);
      beam(s*(a+.211),y,.287,.40,h+.008,.25,oak);
      beam(0,y+s*(b+.437),.347,w+1.08,.105,.322,heart);
      rect(0,y+s*(b+.439),.365,w+1.05,.051,gold);
      for(const t of pair){
        const x=s*(a+.22),v=y+t*(b+.205);
        rect(x,v,.31,.358,.356,dark);
        frame(x,v,.33,.33,.33,.029,brass);gem(x,v,.344,.097);
      }
    }
    frame(0,y,.295,w+.122,h+.122,.051,gold);
    frame(0,y,.301,w+.246,h+.246,.042,brass);
    if(!big){
      beam(0,6.814,.298,3.75,.187,.23,enamel);
      for(const s of pair)rect(s*.945,6.816,.321,1.387,.036,gold);
      gem(0,6.817,.329,.118,rim);
    }
  }
  function gallery(){
    // Fanlight with radial leading and pale, textured amber panes.
    const radii=[.19,.83,1.53,2.34],n=low?10:16;
    for(const s of pair)beam(s*2.47,7.45,.223,.236,.86,.214,oak);
    rect(0,7.465,.115,4.75,.88,dark);
    for(let i=0;i<9;i++){
      const x=(i-4)*.513;
      rect(x,7.49,.135,.451,.705,i%2?0xffc16b:0xffce8b,[.32,.42,1.45,1.28]);
    }
    for(let i=0;i<n;i++){
      const a=pi*i/n,b=pi*(i+1)/n;
      for(let j=0;j<3;j++){
        const r=radii[j],R=radii[j+1];
        arc(0,7.94,.144,r+.023,R-.02,j===1?0xffe4a3:j?0xffc066:0xffd586,1,a+.012,b-.012,.79,j===2?.76:1.13);
      }
    }
    arc(0,7.94,.123,0,2.77,heart,n,0,pi,.79);
    arc(0,7.94,.204,2.34,2.48,gold,n,0,pi,.79);
    arc(0,7.94,.213,2.62,2.68,brass,n,0,pi,.79);
    beam(0,7.922,.245,4.87,.086,.142,brass);
    arc(0,7.94,.28,0,.402,heart,n,0,pi);
    arc(0,7.94,.29,.322,.402,gold,n,0,pi);
    gem(0,8.08,.32,.107,rim);
  }

  // Room-side faces of the two working archways. The crown is a series of
  // individually cut limestone voussoirs with a stepped bronze archivolt.
  function doorway(r,h){
    const n=21;
    // A fitted spandrel closes the step joints and overlaps the plaster,
    // leaving the walkable opening untouched.
    for(let j=0;j<n;j++){
      const a=j*pi/n,b=(j+1)*pi/n;
      const p=(t,top)=>P(Math.cos(t)*r,top?10.03:h+Math.sin(t)*r,.127);
      face(p(a,0),p(b,0),p(b,1),p(a,1),heart,[1.3,1.3,.65,.65]);
    }
    for(const s of pair){
      rect(s*(r+1.29),h/2+3,.129,2.58,6+h,heart);
      rect(s*(r+1.355),h*.84,.208,.772,h*1.68,oak);
    }
    for(const s of pair){
      for(let j=0;j<7;j++)beam(s*(r+.308),h*(j+.5)/7,.306,.616,h/7-.016,.345,cream,j%3?.91:1);
      beam(s*(r+.325),.266,.396,.65,.49,.385,ash);
      beam(s*(r+.32),h,.385,.694,.156,.36,gold);
      beam(s*(r+.795),h*.5,.263,.31,h,.25,oak);
      rect(s*(r+.76),h*.5,.28,.065,h,gold);
    }
    for(let i=0;i<n;i++){
      const a=i*pi/n,b=(i+1)*pi/n,key=i===(n-1)*.5;
      arc(0,h,key?.467:.444,r-.074,r+(key?.827:.624),key?gold:cream,1,a+.003,b-.003,1,i%2?.93:1.16);
      const q=(t,d)=>P(Math.cos(t)*(r-.075),h+Math.sin(t)*(r-.075),d);
      const step=r===3 ? .407 : .251;
      face(q(a,.447),q(b,.447),q(b,step),q(a,step),ash);
    }
    arc(0,h,.268,r+.625,r+.97,heart,n,0,pi);
    arc(0,h,.297,r+.66,r+.75,gold,n,0,pi);
    arc(0,h,.299,r+.89,r+.949,brass,n,0,pi);
    gem(0,h+r+.319,.486,.128,brass);
    for(const s of pair){
      const u=s*(r+1.32);
      frame(u,h*.8,.294,.678,h*1.287,.059,brass);
      rect(u,h*.8,.313,.542,h*1.287-.21,enamel,[.4,.47,1.32,1.31]);
      for(const t of [-1,0,1])gem(u,h*.8+t*h*.34,.339,t?.104:.164);
    }
  }

  const W=HQ.lx0+.6,E=HQ.lx1-1,A=HQ.lz1-.6,B=HQ.lz0+.6;
  for(const [x,z,nx,nz,w,cut] of [[W,(A+B)/2,1,0,A-B],[E,-44,-1,0,A-B,2.2],[cx,A,0,-1,E-W,3],[cx,B,0,1,E-W]]){
    local(x,z,nx,nz);
    const a=nx?(nx===1?z-A:B-z):nz===1?W-x:x-E,b=a+w;
    if(!cut)dado(a,b);else{dado(a,-cut-1.72);dado(cut+1.72,b);}
    const top=7.16;
    rect((a+b)/2,(top+11.36)/2,.06,w,11.36-top,heart,[1.05,1.12,.4,.42]);
    for(const v of [top,10.08]){
      if(cut&&v===top){
        for(const [l,r] of [[a,-cut-1.04],[cut+1.04,b]]){
          beam((l+r)/2,v,.237,r-l,.19,.172,oak);
          rect((l+r)/2,v-.03,.25,r-l,.05,gold);
        }
        continue;
      }
      beam((a+b)/2,v,.245,w,.21,.191,oak);
      rect((a+b)/2,v-.041,.26,w,.055,gold);
    }
    if(nx){
      for(const side of HQ_TRUSSES)pier((z-side)*nx);
    }else if(cut){
      pier(-5.51);pier(5.51);pier(a+.48);pier(b-.48);
    }
    if(cut){
      doorway(cut,cut===3?4.6:4);
      const y=cut===3?9.329:8.635;
      for(const s of pair){
        rect(s*2.52,y,.272,3.41,.058,brass);
        rect(s*2.06,y+.18,.251,2.19,.034,gold);
        rect(s*2.06,y-.18,.251,2.19,.034,gold);
        gem(s*4.38,y,.31,.118);
      }
      rose(0,y,.333,.83);
    }
  }
  for(const p of [...HQ_PANELS,...HQ_SQUAD_BOARDS]){
    local(p.lx,p.lz,p.face==='w'?-1:p.face==='e'?1:0,p.face==='s'?-1:0);
    surround(p.w,p.h,HQ_BOARD_BAND.y);gallery();
  }

  // Main quotation wall and the raised timber apron.
  local(cx,B,0,1);
  surround(HQ.board.w,HQ.board.h,HQ.board.y-Y,true);
  for(const s of pair){
    pier(s*12.927);
    for(let j=0;j<3;j++){
      const w=11.1-2.16*j;
      rect(s*(1.18+w/2),9.927+(j-1)*.18,.272,w,.048,j===1?gold:brass);
    }
    for(let j=0;j<6;j++)gem(s*(1.82+j*1.72),9.927,.282,.133);
  }
  rose(0,9.927,.403,.86);
  for(let i=-6;i<=6;i++){
    const x=i*1.88;
    rect(x,1.873,.139,1.76,.438,enamel);
    frame(x,1.873,.164,1.72,.412,.026,brass);
    gem(x,1.873,.174,.099);
  }
  const lip=HQ.dais.lz1-B;
  beam(-.2,.22,lip+.033,E-W,.425,.1,oak);
  rect(-.2,.369,lip+.048,E-W,.047,gold);
  rect(-.2,.131,lip+.051,E-W,.029,brass);
  for(let i=-12;i<=12;i++)gem(i*1.04,.248,lip+.064,.056);
  // Timber bow braces, carved springers, bronze straps and hanging bosses.
  const top=HQ.ceil;
  for(const z of HQ_TRUSSES){
    for(const dir of pair){
      local(cx,z,0,dir);
      for(const s of pair){
        const x=s*((dir===s?E-cx:cx-W)-.296);
        const n=low?5:9;
        for(let i=0;i<n;i++){
          const u=i/n,v=(i+1)/n;
          const p=(t,b,d)=>P(x-s*4.14*(1-Math.cos(t*pi*.5)),7.95+(2.32+b)*Math.sin(t*pi*.5),d);
          const f=(b,t,d,c)=>face(p(u,b,d),p(u,t,d),p(v,t,d),p(v,b,d),c,[.55,.71,1.32,1.12]);
          f(-.22,.23,.327,oak);f(-.187,-.123,.345,gold);
          if(dir===1)face(p(u,-.22,-.327),p(v,-.22,-.327),p(v,-.22,.327),p(u,-.22,.327),heart);
        }
        beam(x,8.088,.421,.41,.558,.797,heart);
        beam(x,7.946,.433,.44,.126,.833,brass);
        beam(s*9.953,10.031,.357,.652,.29,.59,light);
        rect(x,8.228,.417,.358,.071,gold);
        beam(s*6,10.05,.377,.581,.43,.754,oak);gem(s*6,10.05,.386,.117);
      }
    }
  }

  // A coffer between each pair of trusses, with a gilt inner fillet.
  // Local upward in this frame is the hall's longitudinal axis.
  P=(x,z,d)=>[cx+x,Y+top-d,z];
  for(let j=0;j<8;j++){
    const k=j>>1,span=(HQ_TRUSSES[k]-HQ_TRUSSES[k+1])*.5,
          z=HQ_TRUSSES[k]-span*((j%2)+.5);
    for(let i=-3;i<=3;i++){
      const x=3.893*i;
      rect(x,z,.072,3.81,span-.396,heart);
      rect(x,z,.09,3.537,span-.641,i===0?enamel:oak,[.59,.65,1.07,.94]);
      frame(x,z,.11,3.31,span-.845,.036,brass);
      if(i===0&&j%2===0)rose(x,z,.13,.712);
      else if(!low)gem(x,z,.143,.143,brass);
    }
  }

  // Turned brass galleries with flared bases and slung stays.
  function lathe(x,y,z,profile,n,offset=0){
    const point=(s,i)=>[x+s[1]*Math.cos(i*tau/n+offset),Y+y+s[0],z+s[1]*Math.sin(i*tau/n+offset)];
    for(let j=1;j<profile.length;j++){
      const a=profile[j-1],b=profile[j];
      for(let i=0;i<n;i++){
        const k=.77+.41*Math.cos(2.57*i);
        face(point(a,i),point(a,i+1),point(b,i+1),point(b,i),b[2],[k,k,1.4,1.27]);
      }
    }
  }
  function strut(a,b,w,c){
    const [x,y,z]=a,[X,H,Z]=b,t=new T.Vector3(X-x,H-y,Z-z).normalize(),q=new T.Vector3(0,0,1).cross(t);
    if(q.lengthSq()<.002)q.set(1,0,0);
    q.normalize().multiplyScalar(w*.5);
    const r=new T.Vector3().crossVectors(t,q);
    const p=([x,y,z],i)=>{const s=i===1||i===2?1:-1,v=i>=2?-1:1;return [x+q.x*s+r.x*v,Y+y+q.y*s+r.y*v,z+q.z*s+r.z*v]};
    for(let i=0;i<4;i++){const j=(i+1)%4;face(p(a,i),p(a,j),p(b,j),p(b,i),c,i%2?1.32:.59);}
  }
  // Brass rails and suspension points must survive the coast's Low LOD.
  for(const x of [-24.5,-12.5])for(const z of [-44,-52.5]){
    strut([x-1.06,top-1.406,z],[x+1.06,top-1.406,z],.131,brass);
    for(const s of pair){
      strut([x+s*.813,top-1.39,z],[x+s*.813,top-.09,z],.043,brass);
      lathe(x+s*1.043,top-1.406,z,[[-.125,.021],[0,.116,gold],[.125,.021,brass]],6);
    }
  }
  const glow=[];
  for(const [id,z] of HQ_CHANDELIERS.entries()){
    const y=HQ_CHANDELIER_Y[id];
    strut([cx,y+.33,z],[cx,11.4,z],.102,brass);
    lathe(cx,y,z,[[-.56,.025],[-.32,.16,gold],[-.24,.12,brass],[-.08,.46,brass],[.11,.46,gold],[.19,.14,brass],[.47,.09,brass],[.51,.2,gold],[.71,.02,brass]],10);
    lathe(cx,y,z,[[-.126,1.13],[-.166,1.332,gold],[-.087,1.395,brass],[.094,1.395,heart],[.144,1.402,gold],[.144,1.124,brass],[-.126,1.13,iron]],low?10:20,pi/10);
    for(let i=0;i<10;i++){
      const a=i*pi/5,x=cx+1.25*Math.cos(a),v=z+1.25*Math.sin(a);
      if(!(i%2)){
        strut([x,y+.04,v],[cx,y+1.633,z],.046,brass);
        strut([x,y,v],[cx,y,z],.082,brass);
      }
      lathe(x,y,v,[[.12,.138],[.224,.087,brass],[.237,.152,gold],[.49,.087,0xffe695],[.539,.016,0xfffbd0]],low?4:7);
      glow.push([x,Y+y+.45,v,1.45]);
    }
    glow.push([cx,Y+y+.37,z,5.92]);
  }
  for(const [x,z] of HQ_LANTERNS){
    const y=HQ_LANTERN_Y;
    strut([x,y+.59,z],[x,top,z],.057,brass);
    lathe(x,y,z,[[-.83,.025],[-.616,.12,gold],[-.55,.105,brass],[-.424,.391,iron],[-.346,.39,gold],
      [-.32,.28,brass],[.354,.331,0xffdb86],[.389,.457,gold],[.49,.45,iron],[.698,.149,brass],[.791,.04,gold]],8);
    for(let j=0;j<8;j+=low?2:1){
      const a=j*pi/4,pt=(r,t)=>[x+r*Math.cos(a),y+t,z+r*Math.sin(a)];
      strut(pt(.28,-.351),pt(.334,.372),.041,iron);
    }
    glow.push([x,Y+y,z,2.7]);
  }
  // Keep cargo strictly within the existing corner colliders. Each barrel
  // swells at the bilge. Dissimilar oak staves sit beneath three iron hoops.
  function barrel(x,z,y){
    const n=low?10:16;
    const profile=[[.012,.395],[.24,.452],[.58,.475],[.93,.453],[1.154,.409]];
    for(let i=0;i<n;i++){
      const p=(v,j)=>[x+v[1]*Math.cos(j*tau/n),Y+y+v[0],z+v[1]*Math.sin(j*tau/n)];
      const color=[0x855435,0x754127,0x965e36,0x825137,0x6f3b23][i%5];
      for(let j=1;j<profile.length;j++){
        const a=profile[j-1],b=profile[j];
        face(p(a,i),p(a,i+1),p(b,i+1),p(b,i),color,[.52,.85,1.11,.76]);
      }
    }
    for(const [h,r] of [[.139,.459],[.606,.49],[1.047,.45]]){
      lathe(x,y,z,[[h-.057,r-.033],[h-.044,r,iron],[h+.028,r,0x454039],[h+.045,r-.006,brass],[h+.052,r-.039,iron]],n);
    }
    lathe(x,y,z,[[1.108,.419],[1.189,.416,oak],[1.19,.356,light],[1.142,.346,heart],[1.14,.001,light]],n);
    if(!low)for(let j=-2;j<=2;j++){
      const v=z+j*.122,r=Math.sqrt(.334**2-(j*.122)**2);
      strut([x-r,1.145+y,v],[x+r,1.145+y,v],.009,heart);
    }
  }
  function crate(x,z,y,r){
    const c=y+r;
    for(let i=0;i<4;i++){
      local(x,z,Math.round(Math.cos(i*pi/2)),Math.round(Math.sin(i*pi/2)));
      rect(0,c,r-.024,r*2,r*2,heart);
      for(let j=0;j<5;j++)rect(r*(j-2)*.383,c,r-.012,.371*r,1.883*r,j%2?0x855332:0x9a633b,[.45,.44,1,.94]);
      for(const s of pair){
        beam(s*r*.888,c,r,r*.224,2*r,.04,oak);
        beam(0,c+s*r*.886,r,1.549*r,r*.225,.04,light);
        for(const t of pair)gem(s*r*.88,c+t*r*.829,r+.009,r*.052,brass);
      }
      const a=r*.775,v=r*.263,d=r+.003;
      face(P(-a,c-a,d),P(-a+v,c-a,d),P(a,c+a-v,d),P(a,c+a,d),light);
      face(P(-a,c-a,d),P(a,c+a,d),P(a-v,c+a,d),P(-a,c-a+v,d),light);
    }
    const pt=(u,v)=>[x+u,Y+y+2*r,z+v];
    face(pt(-r,-r),pt(-r,r),pt(r,r),pt(r,-r),light);
  }
  for(const [type,x,z,w] of HQ_PROPS){
    const y=z<HQ.dais.lz1?HQ.dais.rise+.04:.034;
    if(type==='barrels'){
      const count=Math.round(w/1.15);
      for(let j=0;j<count;j++)barrel(x+(j-(count-1)*.5)*1.049,z,y);
    }else if(type==='crates'){
      crate(x,z,y,.433);crate(x+.044,z+.053,y+.866,.319);
    }
  }
  const group=new T.Group();group.name='HQ exchange';
  const room=stock.mesh(new T.MeshBasicMaterial({map:quarry(low),vertexColors:true,
    toneMapped:false,side:T.DoubleSide}),'HQ joinery and lamps');
  // Bake the eave and contact shade into the opaque batch. Warm highlights
  // follow each window bay, without a wall overlay across the board faces.
  const {position:points,color}=room.geometry.attributes;
  for(let j=0;j<points.count;j++){
    const x=points.getX(j),z=points.getZ(j),y=points.getY(j)-Y;
    const dx=Math.min(x-W,E-x),dz=Math.min(A-z,z-B);
    const near=Math.min(dx,dz);
    const joint=Math.max(0,1-.53*Math.max(dx,dz));
    const foot=Math.min(1,Math.max(0,(y-(z<HQ.dais.lz1 ? .44 : 0))*1.75));
    const roof=Math.max(0,y-9.43);
    const wash=Math.max(0,1-near*.23)*Math.max(0,1-Math.abs(y-7.45)*.275);
    const k=(1-.64*joint)*(.36+.64*foot)*(1-.21*roof)*(.76+.35*wash);
    const v=near>1&&y>6.4&&y<9.54?1:k;
    color.setXYZ(j,color.getX(j)*v*(1+.15*wash),color.getY(j)*v,color.getZ(j)*v*(1-.15*wash));
  }
  group.add(room);
  // One tiny falloff texture for the lanterns. No dynamic light list.
  const falloff=new Uint8Array(64*64*4);
  for(let i=0;i<4096;i++){
    const r=Math.min(1,Math.hypot((i%64-31.5)/32,((i>>6)-31.5)/32));
    falloff.set([255,194,82,Math.round(141*(1-r)**3)],4*i);
  }
  const map=new T.DataTexture(falloff,64,64);map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  const pts=[],uv=[],index=[],centres=[];
  for(const [x,y,z,w] of glow){
    const j=pts.length/3;
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      pts.push(x,y,z);uv.push(u,v);centres.push(w);
    }
    index.push(j,j+1,j+2,j,j+2,j+3);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('diameter',new T.Float32BufferAttribute(centres,1));geo.setIndex(index);
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  mat.onBeforeCompile=s=>{
    s.vertexShader='attribute float diameter;\n'+s.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n mvPosition.xy += (uv - 0.5) * diameter; gl_Position = projectionMatrix * mvPosition;');
  };
  const halo=new T.Mesh(geo,mat);halo.name='HQ flame bloom';halo.renderOrder=1;
  group.add(halo);return group;
}
