// The shipwright's loft. One local frame for the floor, service desks and
// solid furniture. The street is at +6 and the north wall at -6.
// Layout shared by solid furnishings, sole keeper and interaction.
export const SHIPWRIGHT_SERVICE=Object.freeze({
  id:'shop_upgrades', vendor:'shipwright', label:'OTTO · SHIPWRIGHT',
  x:0, z:-3.49, w:6.24, d:1.22, promptZ:-2.06, promptR:1.70,
  stepZ:-4.60, stepH:.255, stepD:.79,
});
const stock=[
  [-7.43,-4.52,4.04,1.18,'HULL TIMBER'],
  [ 7.43,-4.52,4.04,1.18,'CANVAS & RIGGING'],
  [-9.61,-1.06,1.08,3.07,'FITTINGS'],
  [ 9.61,-1.06,1.08,3.07,'YARD SUPPLIES'],
];
const service=SHIPWRIGHT_SERVICE;
export const shipwrightProps=[
  [service.x,service.z,service.w,service.d],
  ...stock.map(([x,z,w,d])=>[x,z,w,d]),
  ...[-1,1].map(s=>[10.23*s,0,.62,10.7]),
  [0,-5.28,20.8,.45],
];

// Producer Realistic Props casework: local to Otto's room, using the
// existing finish batches. It has no resources, collider or update loop.
const CASE_OAK=[0xaa7040,0x895032,0xb5804b,0x915b34,0x9c683d,0x805333,0xa96b3d,0x9c5c32,0xb7794a];
const caseShade=(ink,l)=>{
 const ch=i=>Math.min(255,Math.round((ink>>i&255)*l));
 return ch(16)<<16|ch(8)<<8|ch(0);
};
const caseRand=i=>{const u=Math.sin(i*23.293+87.32)*5271.71;return u-Math.floor(u)};
function casework(put,x,y,z,w,h,d,{yaw=0,low=false,rope=true,seed=0}={}){
 const {sin,cos,PI,min}=Math;
 const s=sin(yaw),c=cos(yaw),key=Math.floor(773*caseRand(seed+x*.661+z*2.13));
 const m=min(w,h,d),gap=m*.006,rail=m*.106;
 const P=(a,b,e)=>[x+a*c+e*s,y+b,z-a*s+e*c];
 const board=i=>caseShade(CASE_OAK[(key+i)%CASE_OAK.length],.82+.23*caseRand(key+i));
 const plane=(get,kind,col,l,t,r,b,v)=>put(kind,col,get(l,t,v),get(r,t,v),get(r,b,v),get(l,b,v));
 // The top is laid across the narrow axis and has no protruding hardware.
 const lid=(a,b,t)=>P(a,t,-b);
 plane(lid,'wood',0x473426,-w/2,-d/2,w/2,d/2,h-gap);
 const count=low?3:6;
 for(let j=0;j<count;j++)plane(lid,'wood',board(j),-w/2,-d/2+j*d/count+gap,w/2,-d/2+(j+1)*d/count-gap,h);
 for(let side=0;side<4;side++){
  const sign=side<2?1:-1,short=side%2,L=(short?d:w)/2,D=(short?w:d)/2;
  const a=(q,b,e)=>short?P(e*sign,b,-q*sign):P(q*sign,b,e*sign);
  const timber=(...v)=>plane(a,'wood',...v),strap=(...v)=>plane(a,'iron',...v);
  const depth=m*.043,v=D-depth;
  timber(0x332215,-L,0,L,h,v-gap);
  const n=low?3:Math.min(9,Math.max(4,Math.round(h/.227)));
  for(let j=0;j<n;j++){
   const b=h*j/n;
   timber(caseShade(board(j+side*2),j?.99:.61),-L+rail/2,b+gap,L-rail/2,b+h/n-gap,v);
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

export function shipwrightHall(P,{low,far,facade=false}){
  const B=P.box,Q=P.quad,T=P.tri,R=P.rod;
  const fine=!low&&!far;
  const {sin,cos,PI}=Math;
  const navy=0x14314a,blue=0x225671,green=0x1c5c59,ink=0x101e26;
  const brown=0x4e281a,tar=0x321d18,oak=0x8d4928,teak=0xb4723b;
  const gold=0xdca84a,edge=0xffd788,stone=0xd3bd95,cream=0xf1e0b7;
  const black=0x263132,pane=0x2d4852,rope=0xba9461,flame=0xffc67a;
  const sides=[-1,1],arches=[-6.5,0,6.5];
  const panel=(k,c,x,y,z,w,h)=>Q(k,c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  const flat=(k,c,x,y,z,w,d)=>Q(k,c,[x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2]);
  function line(x,y,z,u,v,w,c,k='brass'){
    const d=Math.hypot(u-x,v-y),dx=(y-v)/d*w*.5,dy=(u-x)/d*w*.5;
    Q(k,c,[x-dx,y-dy,z],[u-dx,v-dy,z],[u+dx,v+dy,z],[x+dx,y+dy,z]);
  }
  function ring(x,y,z,r,w,c,n=24){
    const at=(i,m)=>[x+m*cos(2*PI*i/n),y+m*sin(2*PI*i/n),z];
    for(let i=0;i<n;i++)Q('brass',c,at(i,r),at(i+1,r),at(i+1,r-w),at(i,r-w));
  }
  function helm(x,y,z,r,solid){
    const n=fine?32:far?12:20;
    for(let i=0;i<8;i++){
      const a=i*PI/4,u=cos(a)*r,v=sin(a)*r;
      if(solid){
        R('wood',oak,[x,y,z],[x+1.16*u,y+1.16*v,z],r*.055,6);
        R('brass',edge,[x+1.04*u,y+1.04*v,z],[x+1.19*u,y+1.19*v,z],r*.073,6,r*.052);
      }else{
        line(x,y,z,x+u*1.15,y+v*1.15,r*.066,gold);
        if(!far)line(x+u*.96,y+v*.96,z+.005,x+u*1.17,y+v*1.17,r*.112,edge);
      }
    }
    ring(x,y,z+.045*r,r*.91,r*.17,solid?teak:gold,n);
    if(solid){
      for(let i=0;i<n;i++){
        const a=i*2*PI/n,b=(i+1)*2*PI/n;
        const f=(a,m)=>[x+r*.91*cos(a),y+r*.91*sin(a),z+r*m];
        Q('wood',brown,f(a,.045),f(a,-.065),f(b,-.065),f(b,.045));
      }
    }
    if(!far)ring(x,y,z+.056*r,r*.872,.032*r,edge,n);
    ring(x,y,z+.068*r,r*.22,r*.21,edge,12);
    if(!far)R('brass',gold,[x,y,z-.03],[x,y,z+.14*r],r*.142,8);
  }
  function board(text,x,y,z,w,h,base=navy){
    B('wood',brown,x,y,z,w+.22,h+.21,.18);
    B('brass',gold,x,y,z+.101,w+.094,h+.096,.052);
    P.sign(text,x,y,z+.137,w,h,edge,base);
    if(!far) for(const side of sides){
      B('brass',edge,x,y+side*(h*.5+.095),z+.067,w+.30,.044,.12);
      if(fine)for(const u of sides)B('brass',gold,x+side*(w/2+.074),y+u*h*.37,z+.118,.077,.077,.061,0,0,PI/4);
    }
  }
  function lantern(x,y,z,pendant){
    if(pendant)R('iron',black,[x,8.61,z],[x,y+.41,z],.023,4);
    else {
      B('iron',black,x,y+.5,z-.25,.088,.09,.65);
      B('brass',gold,x,y+.39,z,.073,.24,.074);
    }
    R('brass',gold,[x,y+.28,z],[x,y+.442,z],.292,6,.068);
    R('light',flame,[x,y-.25,z],[x,y+.28,z],.179,6,.237);
    R('iron',black,[x,y-.33,z],[x,y-.244,z],.111,6,.219);
    if(fine)for(let j=0;j<6;j++){
      const a=j*PI/3, s=sin(a), c=cos(a);
      R('iron',black,[x+s*.185,y-.248,z+c*.185],[x+s*.25,y+.28,z+c*.25],.016,4);
    }
    P.lamp(x,y,z,1.14);
  }

  // The rear wall stops at the adjoining casino. A raised crown covers
  // the balustraded upper stern, leaving the full row of three doors open.
  B('plaster',0xdac9a8,0,4.3,-5.75,22,8.6,.5);
  for(const side of sides){
    B('plaster',0xd4be94,10.75*side,4.3,0,.5,8.6,11.04);
    for(const z of [-5.63,.12,5.68]){
      B('wood',brown,10.936*side,4.35,z,.235,8.7,.41);
      if(!far)B('brass',gold,11.057*side,4.52,z,.024,7.8,.064);
    }
  }
  // Floorboards, with a shadow reveal below the joints.
  B('wood',tar,0,-.04,0,21.82,.128,11.99);
  if(!far){
    const n=low?27:51;
    for(let i=0;i<n;i++){
      const w=21.2/n,x=-10.6+(i+.5)*w,depths=fine?[6,2.6-(i%5)*.82,-1.69-(i%5)*.82,-5.7]:[6,-5.7];
      for(let j=1;j<depths.length;j++){
        const a=depths[j-1],b=depths[j];
        flat('wood',[0xb77a49,0xc48957,0xa76c40,0xb57c52,0xa96e41][(i*7+j*3)%5],x,.032,(a+b)*.5,w-.012,a-b-.011);
      }
    }
  }
  B('wood',brown,0,8.725,0,22.18,.25,12);
  B('paint',navy,0,7.05,5.75,22,3.10,.5);
  // Four ashlar piers. The inner faces below the spring line follow
  // the shopWalls opening precisely, including the exterior masonry.
  for(const s of sides)for(const j of [0,1]){
    const x=(j?10:3.25)*s,w=j?2:1.5;
    B('stone',stone,x,2.75,5.75,w,5.5,.5);
    B('wood',navy,x,1.56,6.077,w*.72,3.12,.156);
    B('stone',0xa98e6e,x,.275,6.036,w,.55,.28);
    if(!far){
      for(const u of sides){
        const a=x+u*w*.31;
        B('wood',blue,a,1.8,6.183,.125,2.53,.077);
        panel('brass',gold,a,1.8,6.227,.028,2.44);
      }
      for(let i=0;i<3;i++)B('stone',i===1?0xc1a986:cream,x,2.956+i*.099,6.064,w+.047*i,.093,.36+i*.061);
      B('brass',gold,x,.601,6.036,w-.025,.066,.347);
      B('wood',brown,x,1.67,5.408,w*.81,3.34,.19);
      lantern(x,2.155,6.58,false);
    }
  }
  for(const x of arches){
    // Three archivolts with individual voussoirs, a shadow reveal, a
    // projecting central key and continuous intrados into the shop.
    const n=far?10:low?16:23;
    const f=(i,r,z)=>[x+r*cos(i*PI/n),3+r*sin(i*PI/n),z];
    for(let i=0;i<n;i++){
      const a=f(i,2.50,6),b=f(i+1,2.50,6);
      const top=p=>[p[0],5.51,p[2]];
      Q('stone',stone,b,a,top(a),top(b));
      Q('wood',brown,a,b,f(i+1,2.5,5.5),f(i,2.5,5.5));
      const c=f(i,2.5,5.5),d=f(i+1,2.5,5.5);
      Q('stone',stone,c,d,top(d),top(c));
      const key=Math.abs((i+.5)/n-.5)<.041,r=key?3.02:2.83;
      const z=key?6.335:6.229;
      Q('stone',key?cream:i%2?0xc5a674:stone,f(i,r,z),f(i+1,r,z),f(i+1,2.50,z),f(i,2.50,z));
      Q('wood',navy,f(i,2.50,z),f(i+1,2.50,z),b,a);
      if(!far){
        Q('wood',brown,f(i,r,z),f(i,r,5.99),f(i+1,r,5.99),f(i+1,r,z));
        Q('brass',key?edge:gold,f(i,2.60,z+.008),f(i+1,2.60,z+.008),f(i+1,2.553,z+.008),f(i,2.553,z+.008));
        Q('brass',gold,f(i,2.68,5.49),f(i,2.5,5.49),f(i+1,2.5,5.49),f(i+1,2.68,5.49));
      }
    }
    if(!far)B('brass',gold,x,.04,5.659,4.92,.018,.112);
  }
  // Quarter galleries in the high stern. The curved board fascia above
  // the arch ring has its own cornice and curved gilded cheek pieces.
  for(const y of [5.94,8.48]){
    B('wood',brown,0,y,6.098,22.3,.213,.44);
    B('brass',gold,0,y+.072,6.314,22.34,.069,.05);
    if(!far)B('paint',blue,0,y-.129,6.121,22.18,.083,.27);
  }
  for(const s of sides){
    const x=7.716*s;
    B('wood',tar,x,7.23,6.181,6.22,2.27,.42);
    B('wood',blue,x,6.104,6.18,6.44,.2,.69);
    B('brass',gold,x,8.352,6.18,6.42,.137,.716);
    for(let i=-2;i<=2;i++){
      const u=x+i*1.14;
      panel('window',i%2?pane:0x446473,u,7.23,6.409,1.05,1.934);
      if(!far){
        const k=.527;
        for(const side of sides){
          B('wood',teak,u+side*k,7.23,6.461,.076,2.069,.132);
          panel('brass',edge,u+side*k,7.23,6.535,.026,2.05);
        }
        panel('brass',gold,u,7.23,6.434,.042,1.94);
        for(let j=-1;j<=1;j++)panel('brass',gold,u,7.23+j*.495,6.434,1.04,.038);
        if(fine){
          const m=.466;
          line(u-m,7.82,6.44,u,8.178,.032,edge);
          line(u+m,7.82,6.44,u,8.178,.032,edge);
          B('wood',brown,u,6.244,6.393,1.174,.122,.248);
          B('brass',gold,u,6.057,6.404,.174,.218,.141,0,0,.7854);
        }
      }
    }
  }
  board('SHIP STORE',0,7.18,6.32,8.70,1.692);
  if(!far){
    for(const s of sides){
      const a=4.384*s;
      B('wood',oak,a,7.18,6.225,.256,2.407,.448);
      B('brass',gold,a,7.18,6.475,.079,2.121,.078);
    }
  }
  // A weathered, standing-seam hip roof just inside the side lots.
  const rise=11.258,hip=8.16,eave=8.683,hw=11.179,zf=6.47;
  const a=[-hw,eave,zf],b=[hw,eave,zf],c=[hw,eave,-6],d=[-hw,eave,-6],l=[-hip,rise,0],r=[hip,rise,0];
  Q('copper',0x35635e,a,b,r,l);
  T('copper',0x396962,b,c,r);
  Q('copper',0x345955,c,d,l,r);
  T('copper',0x396962,d,a,l);
  B('copper',0x639684,0,rise,0,hip*2+.23,.183,.228);
  if(!far){
    for(const [u,v] of [[a,l],[b,r],[c,r],[d,l]])R('copper',0x69937b,u,v,.075,5);
    for(let i=-12;i<=12;i++){
      const x=i/12;
      R('copper',0x5f8c79,[x*hw,eave,zf],[x*hip,rise,0],.034,4);
      if(fine)R('copper',0x5f8c79,[x*hw,eave,-6],[x*hip,rise,0],.036,4);
    }
  }
  // Raised crest cut to a ship's transom profile.
  const cut=[[0,11.87],[.89,11.735],[1.627,11.21],[2.37,10.176],[3.31,9.48],[4.96,9.06],[5.6,9.06]];
  for(const s of sides){
    for(let j=1;j<cut.length;j++){
      const pt=(i,z,y=cut[i][1])=>[s*cut[i][0],y,z];
      const u=s>0?j-1:j,v=s>0?j:j-1;
      Q('paint',navy,pt(u,6.379,8.477),pt(v,6.379,8.477),pt(v,6.379),pt(u,6.379));
      Q('wood',brown,pt(v,5.79,8.477),pt(u,5.79,8.477),pt(u,5.79),pt(v,5.79));
      Q('copper',0x4c8075,pt(u,6.38),pt(v,6.38),pt(v,5.79),pt(u,5.79));
      const [x,h]=cut[j-1],[t,f]=cut[j];
      line(s*x,h-.06,6.41,s*t,f-.06,.135,gold);
      if(!far)R('brass',edge,pt(u,6.419),pt(v,6.419),.045,6);
    }
    const x=s*5.54;
    B('wood',teak,x,8.86,6.08,.183,.4,.57);
    if(!far){
      R('brass',gold,[x,9.04,6.147],[x,9.45,6.147],.176,8,.038);
      for(let j=0;j<3;j++){
        const u=1.30+j*.19,v=2.5+j*.87;
        line(s*u,9.31-j*.15,6.409,s*v,9.707-j*.323,.091,edge);
        line(s*v,9.707-j*.323,6.409,s*(v-.29),9.45-j*.323,.079,gold);
      }
    }
  }
  helm(0,10.227,6.526,1.19,fine);
  B('wood',navy,0,8.69,6.128,11.52,.236,.666);
  B('brass',gold,0,8.822,6.257,11.67,.096,.583);
  if(far||facade){
    if(facade){
      B('wood',brown,0,1.009,-5.287,20.99,2.02,.415);
      B('wood',teak,0,2.031,-5.294,21.034,.099,.475);
      B('paint',navy,0,5.093,-5.444,20.89,6.07,.138);
      for(let j=-5;j<=5;j++){
        const x=1.857*j;
        B('wood',oak,x,5.745,-5.343,1.717,3.496,.136);
        panel('window',0x496778,x,5.778,-5.259,1.53,3.285);
        for(let k=-1;k<=1;k++)panel('brass',gold,x,5.78+k*.786,-5.229,1.53,.064);
      }
    }
    B('wood',brown,service.x,.531,service.z,service.w-.12,.995,service.d-.1);
    B('wood',teak,service.x,1.069,service.z,service.w,.137,service.d);
    if(facade)board('SHIPWRIGHT',0,3.09,-5.239,5.62,.83);
    return;
  }

  // A deck inlay of eight long points and eight half winds.
  const mark=(a,r,y)=>[r*cos(a),y,2.07+r*sin(a)];
  for(let j=0;j<48;j++){
    const a=PI*j/24,b=PI*(j+1)/24;
    T('wood',navy,[0,.041,2.07],mark(b,2.179,.041),mark(a,2.179,.041));
    Q('brass',gold,mark(a,2.23,.042),mark(a,2.151,.042),mark(b,2.151,.042),mark(b,2.23,.042));
    if(fine){
      Q('brass',j%3?gold:cream,mark(a,2.11,.043),mark(a,2.028,.043),mark(a+.027,2.028,.043),mark(a+.027,2.11,.043));
    }
  }
  for(let i=0;i<16;i++){
    const a=i*PI/8;
    const end=mark(a,i%2?1.169:1.976,.047),hub=[0,.047,2.07];
    T('brass',i%2?teak:edge,hub,mark(a+PI/16,.652,.047),end);
    T('brass',i%2?stone:gold,hub,end,mark(a-PI/16,.652,.047));
  }
  for(const s of sides){
    const x=6.33*s;
    flat('cloth',s<0?0x903a27:0x205779,x,.043,.55,3.854,7.05);
    for(const u of sides){
      flat('brass',gold,x+u*1.787,.049,.55,.067,6.86);
      flat('cloth',stone,x+u*1.644,.048,.55,.026,6.62);
      flat('brass',gold,x,.051,.55+u*3.34,3.55,.067);
    }
    // Wainscot follows the shallow solid berth beside each wall.
    const rail=s*10.271;
    B('wood',brown,rail,.699,0,.483,1.37,10.97);
    B('wood',teak,rail,1.402,0,.652,.091,10.991);
    if(fine)for(const u of sides){
      // A ship's pin rail with coils dressed over two of the belaying pins.
      const bank=1.23*u;
      B('wood',oak,s*10.227,1.344,bank,.488,.167,1.943);
      B('brass',gold,s*9.969,1.353,bank,.052,.053,1.967);
      for(let j=-2;j<=2;j++){
        const z=bank+j*.384;
        const peg=y=>[s*10.028,y,z];
        R('wood',teak,peg(1.169),peg(1.628),.039,7);
        R('brass',gold,peg(1.484),peg(1.513),.055,7);
        R('wood',oak,peg(1.593),peg(1.721),.065,7,.086);
        if(j!==u)continue;
        for(let k=0;k<3;k++){
          const turn=t=>{
            const h=cos(t);
            return [s*(9.88-k*.04+.145*Math.max(0,h)**5),
              1.014+(.551-.027*k)*h,z+(.172-.026*k)*sin(t)];
          };
          for(let n=0;n<16;n++)R('rope',k%2?stone:rope,turn(n*PI/8),turn((n+1)*PI/8),.032,5);
        }
      }
    }
    for(let j=0;j<4;j++){
      const z=-4.20+2.79*j;
      B('paint',blue,s*10.431,3.74,z,.157,4.39,2.45);
      if(fine)for(let k=0;k<5;k++){
        B('glass',pane,s*10.315,3.886,z+(k-2)*.422,.08,3.156,.371);
      }
      for(const y of [2.254,3.694,5.478])B('brass',gold,s*10.215,y,z,.124,.069,2.272);
    }
  }
  // Curved, ship-frame knees under a coffered ceiling. The pulled model
  // hangs from the central joist, above both desks and the camera lane.
  B('paint',navy,0,8.565,0,21,.07,11.142);
  for(let j=-2;j<=2;j++){
    const z=j*2.47;
    B('wood',brown,0,8.362,z,20.92,.355,.32);
    B('brass',gold,0,8.182,z,20.64,.036,.101);
    for(const s of sides){
      B('wood',brown,s*10.201,4.815,z,.364,6.803,.332);
      const knee=[[10.22,5.42],[9.96,6.44],[9.41,7.19],[8.24,7.944],[7.01,8.327]];
      for(let i=1;i<knee.length;i++){
        const [x,y]=knee[i-1],[a,b]=knee[i],span=Math.hypot(a-x,b-y);
        B('wood',oak,s*(a+x)/2,(b+y)/2,z,span+.046,.295,.279,0,0,Math.atan2(b-y,s*(a-x)));
        if(fine)line(s*x,y,z+.146,s*a,b,.046,gold);
      }
    }
  }
  for(const x of [-6.47,6.47]){
    B('wood',brown,x,8.16,0,.22,.23,11.17);
    for(const z of [-2.47,2.47])lantern(x,5.88,z,true);
  }
  B('wood',brown,0,1.009,-5.287,20.99,2.02,.415);
  B('wood',teak,0,2.031,-5.294,21.034,.099,.475);
  B('paint',navy,0,5.093,-5.444,20.89,6.07,.138);
  for(let j=-5;j<=5;j++){
    const x=1.857*j;
    B('wood',oak,x,5.745,-5.343,1.717,3.496,.136);
    panel('window',0x496778,x,5.778,-5.259,1.53,3.285);
    for(let k=-1;k<=1;k++){
      panel('brass',gold,x,5.78+k*.786,-5.229,1.53,.064);
      if(fine)panel('brass',gold,x+k*.389,5.78,-5.222,.053,3.29);
    }
  }
  B('wood',teak,0,3.889,-5.243,20.75,.21,.306);
  // One staffed counter, centered on the street's middle opening.
  // Tall stock stays against the walls; the original door lanes stay clear.
  const z=service.z, cap=service.w*.5;
  B('wood',brown,0,.527,z,service.w-.12,.985,service.d-.09);
  B('wood',teak,0,1.05,z,service.w,.15,service.d);
  B('wood',tar,0,.09,z,service.w-.04,.14,service.d-.02);
  B('brass',edge,0,.992,z+service.d*.5+.011,service.w-.06,.027,.024);
  for(let i=-2;i<=2;i++){
    const x=i*1.137;
    panel('wood',oak,x,.551,z+.578,1.03,.665);
    panel('paint',green,x,.552,z+.582,.93,.538);
    for(const s of sides)panel('brass',gold,x,.551+s*.259,z+.589,.93,.028);
    if(fine) B('brass',gold,x,.552,z+.60,.128,.128,.037,0,0,PI*.25);
  }
  for(const s of sides){
    B('brass',gold,s*(cap-.127),.572,z+.588,.043,.826,.028);
    B('wood',tar,s*2.07,1.142,z-.042,.47,.047,.381);
    R('brass',gold,[s*2.07,1.161,z-.042],[s*2.07,1.503,z-.042],.114,6,.066);
    R('light',flame,[s*2.07,1.235,z-.042],[s*2.07,1.46,z-.042],.095,6);
    if(fine)P.lamp(s*2.07,1.43,z-.04,.67);
  }
  flat('velvet',navy,0,1.13,z,2.31,.821);
  if(fine){
    // Small writing and measuring tools sit entirely on Otto's existing
    // desk. Keep the simplified distant and Low room builds unchanged.
    const x=-.563;
    // One continuous lathe with an actual recessed mouth. The shared
    // cross-sections avoid the buried top and bottom caps of stacked rods.
    const rings=[[1.132,.113],[1.151,.104],[1.231,.091],[1.264,.067],[1.283,.067],[1.283,.047],[1.273,.047]];
    const kinds=[['brass',0xa1753f],['glass',0x284759],['glass',navy],['brass',0xb88b49],['brass',0xb88b49],['ink',ink]];
    const pt=(k,j)=>[x+rings[k][1]*cos(j*2*PI/10),rings[k][0],z+rings[k][1]*sin(j*2*PI/10)];
    for(let j=0;j<10;j++){
      for(let k=0;k<kinds.length;k++)
        Q(...kinds[k],pt(k,j),pt(k+1,j),pt(k+1,j+1),pt(k,j+1));
      T('ink',ink,[x,1.273,z],pt(6,j+1),pt(6,j));
    }
    const feather=t=>[x-.018-.208*t-.028*t*t,1.287+.344*t,z-.017-.086*t];
    R('wood',oak,feather(0),feather(1),.007,5,.002);
    const vane=(s,j)=>{
      const t=.16+.84*j/7, v=feather(t);
      const w=(.004+.048*Math.sin(Math.PI*j/7))*(s<0?.8:1);
      return [v[0]+s*w*.84,v[1]+s*w*.52,v[2]+.004*s*Math.sin(j*.9)];
    };
    for(const s of sides)for(let j=0;j<7;j++){
      const a=feather(.16+.84*j/7),b=feather(.16+.84*(j+1)/7);
      Q('cloth',s>0?cream:0xd6ba89,a,vane(s,j),vane(s,j+1),b);
    }
    // Hinge and narrow steel tips make this a chart divider rather than
    // two unrelated pieces of brass.
    const pivot=[.951,1.149,z-.153];
    for(const s of sides){
      const joint=[.951+s*.084,1.149,z+.157], tip=[.951+s*.106,1.144,z+.238];
      const dx=tip[0]-pivot[0],dz=tip[2]-pivot[2],l=Math.hypot(dx,dz);
      // Fitted four-plane metal arms share their middle ring and the
      // hinge covers the open inner end; no hidden internal facings.
      const at=(v,r,j)=>[v[0]+dz/l*r*cos(j*PI/2),v[1]+r*.78*sin(j*PI/2),v[2]-dx/l*r*cos(j*PI/2)];
      for(let j=0;j<4;j++){
        Q('brass',0xb88d50,at(pivot,.013,j),at(joint,.009,j),at(joint,.009,j+1),at(pivot,.013,j+1));
        Q('iron',black,at(joint,.009,j),at(tip,.002,j),at(tip,.002,j+1),at(joint,.009,j+1));
      }
      Q('iron',black,at(tip,.002,0),at(tip,.002,1),at(tip,.002,2),at(tip,.002,3));
    }
    R('brass',gold,[.951,1.139,z-.153],[.951,1.168,z-.153],.027,8,.023);
  }
  B('wood',tar,.26,1.157,z+.074,1.06,.042,.495,0,.05);
  for(const s of sides){
    B('cloth',cream,.26+.237*s,1.181,z+.075,.453,.03,.449,0,.05,.034*s);
    for(let i=0;i<(fine?7:4);i++){
      const line=.26+.237*s;
      if(!fine){flat('ink',brown,line,1.213,z-.071+i*.050,.345,.009);continue;}
      const w=i===0?.244:.182+.072*(1+Math.cos(i*2.17+s));
      flat('ink',i===0?ink:brown,line-.172+w*.5,1.213,z-.071+i*.050,w,i===0?.012:.007);
    }
  }
  if(fine)flat('cloth',0x963b2c,.26,1.213,z+.157,.023,.324);
  board('OTTO · SHIPWRIGHT',0,3.12,-5.238,5.68,.878,green);
  for(const s of sides)R('brass',gold,[s*3.13,2.88,-5.188],[s*3.13,3.34,-5.188],.047,5);
  // Yard samples. None of the fixtures are a second checkout point.
  function crate(x,y,z,w=.69,d=.63,h=.46){
    if(fine){
      casework((kind,c,a,b,d,e)=>e?Q(kind,c,a,b,d,e):T(kind,c,a,b,d),x,y,z,w,h+.055,d,{seed:9});
      return;
    }
    B('wood',oak,x,y+h*.5,z,w,h,d);
    B('wood',teak,x,y+h+.027,z,w+.051,.071,d+.05);
    for(const s of sides){
      B('iron',black,x+s*w*.34,y+h*.47,z+d*.5+.007,.039,h*.92,.027);
      if(fine)for(const yy of [y+.106,y+h-.104])B('brass',gold,x+s*w*.34,yy,z+d*.5+.031,.04,.04,.023);
    }
  }
  function shelf(x,z,w,d,rows){
    for(const s of sides) {
      B('wood',brown,x+s*(w/2-.065),1.39,z,.108,2.742,d-.006);
      B('brass',gold,x+s*(w/2-.064),2.775,z,.157,.088,d+.014);
    }
    B('wood',tar,x,1.39,z-d/2+.078,w-.14,2.67,.072);
    for(const y of rows){
      B('wood',teak,x,y-.045,z,w-.20,.09,d-.038);
      B('wood',oak,x,y-.007,z+d/2-.009,w-.18,.106,.045);
      if(fine)B('brass',gold,x,y+.034,z+d/2+.023,w-.31,.019,.021);
    }
  }
  const rears=[.23,1.05,1.88,2.67];
  for(const [x,z,w,d,label] of stock.slice(0,2)){
    shelf(x,z,w,d,rears);
    board(label,x,3.164,z+d*.5-.065,w-.37,.351);
  }
  // Staggered ends, batten straps and exposed end grain on timber samples.
  for(let i=0;i<(fine?11:7);i++){
    const row=i%3,u=(i%2===0?1:-1);
    B('wood',[oak,teak,0xaf6a3d,0x986343][i%4],-7.44+u*(i%4)*.105,.298+Math.floor(i/3)*.101,-4.865+row*.246,2.99-.107*i,.096,.205);
  }
  for(const s of sides){
    B('iron',black,-7.43+s*.97,.486,-4.61,.051,.047,.894);
    crate(-7.43+s*.59,1.054,-4.48,1.0,.741,.572);
  }
  for(let i=0;i<(fine?6:4);i++){
    const x=-8.61+i*.455,y=2.23+(i%2)*.034;
    R('wood',[oak,teak,brown][i%3],[x,1.93,-4.76],[x,y+.309,-4.39],.067+(i%3)*.022,low?5:8);
    if(fine)R('brass',gold,[x,y+.276,-4.41],[x,y+.335,-4.375],.094,7);
  }
  // Rolled canvas, blocks and coils lean into the far shelf, not the aisle.
  for(let i=0;i<(fine?9:6);i++){
    const x=6.02+i*.342, y=.359+(i%2)*.087, c=[cream,rope,stone,0x8f6050,0x4d6661][i%5];
    R('cloth',c,[x,y,-4.997],[x+.052,y+.014,-4.109],.113,low?7:11);
    R('rope',brown,[x+.036,y+.008,-4.36],[x+.040,y+.010,-4.315],.119,low?7:11);
  }
  for(let i=0;i<4;i++){
    const x=6.051+.878*i;
    const n=fine?20:11;
    for(let j=0;j<n;j++){
      const a=j*PI*2/n,b=(j+1)*PI*2/n,pt=(t)=>[x+.231*cos(t),1.073+.025*cos(2*t),-4.47+.218*sin(t)];
      R('rope',i%2?rope:stone,pt(a),pt(b),.062,low?4:6);
    }
    B('brass',gold,x,1.146,-4.464,.167,.156,.113,0,PI/8);
    B('wood',tar,x,2.006,-4.495,.53,.23,.631);
    R('wood',teak,[x,2.123,-4.496],[x,2.444,-4.496],.239,low?6:10,.193);
    R('brass',gold,[x,2.158,-4.495],[x,2.185,-4.495],.247,low?6:10);
  }
  // Shallow side racks. Parts face the clear center aisle.
  for(const s of sides){
    const x=s*9.61, z=-1.06;
    for(const dz of [-1.49,1.49])B('wood',brown,x,1.14,z+dz,1.05,2.266,.103);
    B('wood',tar,x+s*.493,1.123,z,.083,2.23,2.95);
    for(const y of [.27,1.098,1.92])B('wood',teak,x,y-.033,z,1.04,.069,2.918);
    P.sign(s<0?'FITTINGS':'YARD SUPPLIES',x-s*.541,2.104,z,2.863,.304,edge,navy,-s*PI/2);
    for(let i=0;i<3;i++){
      const u=z+(i-1)*.875;
      crate(x,.28,u,.712,.683,.505);
      if(s>0){
        R('wood',oak,[x,1.119,u],[x,1.577,u],.283,low?7:11,.234);
        for(const h of [1.221,1.451]) R('iron',black,[x,h,u],[x,h+.055,u],.28,low?7:11);
      }else{
        B('wood',tar,x,1.154,u,.514,.103,.643);
        for(let j=0;j<3;j++){
          const zz=u+(j-1)*.184;
          R('brass',j%2?edge:gold,[x-s*.227,1.224,zz],[x+s*.201,1.446,zz],.04,low?5:7,.062);
          if(fine)B('iron',black,x-s*.222,1.232,zz,.099,.073,.10);
        }
      }
    }
  }

  // Broadside half-sections form both sides of a fully decked frigate.
  // The cabin sweeps up at the stern. Separate cambered cloth panels
  // bow away from their yards. All stay ends share the spar sockets.
  function frigate(cx,cy,cz,scale,coat,sail,showcase){
    const detail=showcase&&fine;
    const point=(x,y,z)=>[cx+x*scale,cy+y*scale,cz+z*scale];
    const rod=(k,c,a,b,r,n=4,r1=r)=>R(k,c,point(...a),point(...b),r*scale,n,r1*scale);
    const box=(k,c,x,y,z,w,h,d)=>B(k,c,...point(x,y,z),w*scale,h*scale,d*scale);
    const trace=(a,b)=>rod('rope',rope,a,b,detail?.011:.018,3);
    const stations=[[-3.32,.61,1.538],[-2.84,.79,1.457],[-2.32,.89,1.155],[-1.39,.938,1.018],[.57,.916,1.011],[1.76,.782,1.038],[2.68,.451,1.172],[3.52,.018,1.378]];
    const hull=(i,s,t)=>{const [x,z,y]=stations[i];return point(x*(.821+.179*t),.013+(y-.013)*t,z*s*(.058+1.418*t-.486*t*t))};
    const strakes=detail?[[0,.218,brown],[.218,.408,oak],[.408,.529,brown],[.529,.593,teak],[.593,.802,coat],[.802,.843,gold],[.843,.942,tar],[.942,1,gold]]:[[0,.553,oak],[.553,.789,coat],[.789,.88,gold],[.88,1,tar]];
    for(let i=1;i<stations.length;i++){
      for(const s of sides){
        const a=s>0?i-1:i,b=s>0?i:i-1;
        for(const [lower,upper,col] of strakes){
          Q(col===gold?'brass':'wood',col,hull(a,s,lower),hull(b,s,lower),hull(b,s,upper),hull(a,s,upper));
        }
      }
      Q('wood',teak,hull(i-1,1,1),hull(i,1,1),hull(i,-1,1),hull(i-1,-1,1));
      Q('wood',tar,hull(i-1,-1,0),hull(i,-1,0),hull(i,1,0),hull(i-1,1,0));
    }
    for(const [lower,upper] of strakes){
      for(const i of [0,stations.length-1]){
        const side=i===0?-1:1;
        Q('wood',coat,hull(i,side,lower),hull(i,-side,lower),hull(i,-side,upper),hull(i,side,upper));
      }
    }
    // Gunports and a gilt stern above the wale.
    if(showcase){
      for(const s of sides){
        if(detail){
          // Sheer rails follow each station, with turned stanchions under
          // the cap. The bowsprit stays pin directly into the foredeck.
          for(let j=1;j<stations.length;j++){
            const a=hull(j-1,s,1),b=hull(j,s,1);
            const span=Math.ceil((b[0]-a[0])/.41);
            const rail=(u,h)=>a.map((p,i)=>p+u*(b[i]-p)+(i===1?h*scale:0));
            const height=j<3?.216:.146;
            R('wood',teak,rail(0,height),rail(1,height),.021,5);
            for(let i=0;i<span;i++){
              R('brass',gold,rail(i/span,0),rail(i/span,height),.021,5);
            }
            if(j===2||j===stations.length-1)R('brass',gold,b,rail(1,height),.026,5);
          }
          trace([2.68,1.172,.443*s],[4.099,1.814,0]);
        }
        for(let n=-4;n<=4;n++){
          const x=n*.466,m=.796-.041*x*x-.052*x;
          box('brass',gold,x,.737+.028*x*x,s*m,.246,.208,.122);
          box('iron',ink,x,.737+.028*x*x,s*(m+.064),.17,.16,.069);
        }
        for(let i=0;i<4;i++){
          const x=-3.128+i*.196;
          box('brass',gold,x,1.155,s*(.613+i*.054),.177,.29,.072);
          box('light',flame,x,1.155,s*(.667+i*.054),.116,.203,.051);
        }
      }
    }
    box('wood',brown,-2.931,1.472,0,.776,.118,1.298);
    rod('wood',teak,[2.36,1.012,0],[4.107,1.813,0],.066,6,.024);
    const masts=[[-2.10,3.261,1.04],[-.402,4.032,1.37],[1.61,3.63,1.27]];
    function canvas(x,w,y,h,col){
      const nu=detail?8:3,nv=detail?4:2;
      const cloth=(u,v)=>{
        const belly=sin(PI*u),swell=sin(PI*v);
        return point(x+(u-.5)*w*(1+.091*v)+.042*v,y-v*(h+.082*belly),
          .106+.17*(.74+.26*belly)*swell+.033*v*belly+.021*sin(PI*6*u)*swell);
      };
      for(let j=0;j<nv;j++)for(let k=0;k<nu;k++){
        const a=cloth(k/nu,j/nv),b=cloth((k+1)/nu,j/nv),c=cloth((k+1)/nu,(j+1)/nv),d=cloth(k/nu,(j+1)/nv);
        const value=detail&&k%2?.955:1;
        Q('cloth',col,a,d,c,b,value);Q('cloth',col,b,c,d,a,value);
      }
      if(detail)for(let i=0;i<=nu;i+=2)for(let j=0;j<nv;j++)R('rope',stone,cloth(i/nu,j/nv),cloth(i/nu,(j+1)/nv),.009,3);
    }
    for(let j=0;j<3;j++){
      const [x,y,w]=masts[j];
      rod('wood',brown,[x,.88,0],[x,y,0],.076,6,.028);
      if(j<2)trace([x,y-.054,0],[masts[j+1][0],masts[j+1][1]-.064,0]);
      const top=y-.37;
      for(let k=0;k<2;k++){
        const h=k?top-.86:top, width=k?w*1.093:w*.79;
        rod('wood',teak,[x-width*.588,h,.034],[x+width*.588,h,.034],.04,5);
        canvas(x,width,h-.015,k?h-(j?1.221:1.324):.64,k?sail:cream);
      }
      rod('brass',gold,[x,top-.77,0],[x,top-.71,0],.17,7,.221);
      if(showcase)for(const s of sides){
        trace([x,y-.29,0],[x+s*w*.551,top,.034]);
        if(fine)for(let k=-1;k<=1;k++){
          trace([x+k*.065,y-.912,0],[x+k*.356,1.086,.731*s]);
        }
      }
      // Red split pennants above the spars.
      if(showcase||j===1){
        const a=point(x,y,0),b=point(x-.37,y+.03,.07),c=point(x-.148,y-.081,.056),d=point(x-.414,y-.192,.064),e=point(x,y-.176,0);
        for(const [p,q,r] of [[a,b,c],[a,c,e],[e,c,d]]){
          T('cloth',0xb93424,p,q,r);T('cloth',0xb93424,r,q,p);
        }
      }
    }
    trace([-3.28,1.48,0],[-2.1,3.24,0]);
    trace([1.61,3.61,0],[4.088,1.805,0]);
    const A=point(2.448,3.005,.006),D=point(2.534,1.546,.052),E=point(3.873,1.819,.002);
    T('cloth',cream,A,D,E);T('cloth',cream,A,E,D);
    if(showcase){
      // Twin slings pass beneath the keel rather than ending at the sails.
      for(const x of [-1.59,1.375]){
        for(const s of sides){
          const base=point(x,.018,0),knee=point(x,.461,s*.635),rim=point(x,1.01,s*.973);
          R('rope',rope,base,knee,.025,5);R('rope',rope,knee,rim,.025,5);
          R('rope',rope,rim,[rim[0],8.492,cz+s*1.173],.022,5);
          B('iron',black,rim[0],8.472,cz+s*1.173,.29,.14,.28);
        }
      }
    }
  }
  frigate(0,4.023,-.48,.996,navy,0xe6ce9a,true);
  // Woven tarred chain motif over the gallery rails.
  if(fine)for(const s of sides){
    const x=7.726*s;
    for(let j=0;j<10;j++){
      const a=x-2.82+j*.564,b=a+.564;
      line(a,6.16,6.573,b,6.421,.042,gold);
      line(a,6.421,6.573,b,6.16,.042,teak);
    }
    for(const y of [6.151,6.44])B('brass',gold,x,y,6.568,5.85,.05,.05);
  }
}
