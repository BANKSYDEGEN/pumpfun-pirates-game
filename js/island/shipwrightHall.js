// The shipwright's loft. One local frame for the floor, service desks and
// solid furniture. The street is at +6 and the north wall at -6.
const desks=[-5.5,6];
export const shipwrightProps=[
  ...desks.map(x=>[x,-3.60,7.22,1.04]),
  ...[-1,1].map(s=>[10.23*s,0,.62,10.7]),
  [0,-5.28,20.8,.45]
];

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
      helm(0,2.318,-4.973,1.2,false);
    }
    for(const x of desks){
      B('wood',oak,x,.535,-3.6,7.2,1.04,1.0);
      if(facade){
        const col=x>0?0x195373:0x7f3824;
        B('wood',teak,x,1.069,-3.6,7.184,.138,.995);
        for(let i=-2;i<=2;i++){
          const X=x+i*1.379;
          panel('paint',col,X,.568,-3.126,1.104,.543);
          panel('brass',gold,X,.307,-3.116,1.095,.025);
          panel('brass',gold,X,.829,-3.116,1.095,.025);
        }
        lantern(x,5.88,-2.47,true);
        board(x>0?'SHIP SKINS':'UPGRADES',x,2.99,-5.239,5.977,.938,col);
      }
    }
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
  helm(0,2.318,-4.973,1.2,true);
  for(const x of desks){
    const right=x>0,z=-3.60,col=right?0x195373:0x7f3824;
    B('wood',brown,x,.513,z,6.978,.993,.902);
    B('wood',teak,x,1.069,z,7.184,.138,.995);
    B('brass',gold,x,1.03,z+.503,7.206,.031,.03);
    B('wood',tar,x,.09,z,7.178,.14,1.019);
    for(let i=-2;i<=2;i++){
      const X=x+i*1.379;
      panel('wood',oak,X,.568,z+.467,1.236,.68);
      panel('paint',col,X,.568,z+.474,1.104,.543);
      for(const s of sides)panel('brass',gold,X,.568+s*.261,z+.483,1.095,.025);
      if(fine)B('brass',gold,X,.568,z+.504,.226,.226,.056,0,0,PI/4);
    }
    flat('velvet',col,x,1.144,z,3.012,.8);
    B('wood',tar,x,2.99,-5.358,5.944,.837,.136);
    board(right?'SHIP SKINS':'UPGRADES',x,2.99,-5.239,5.977,.938,col);
    for(const s of sides){
      const X=x+s*2.922;
      B('wood',brown,X,1.171,z,.684,.07,.621);
      R('brass',gold,[X,1.205,z],[X,1.29,z],.164,6);
      R('light',flame,[X,1.291,z],[X,1.574,z],.116,6,.147);
      R('brass',gold,[X,1.573,z],[X,1.68,z],.179,6,.035);
      if(fine)P.lamp(X,1.471,z,.61);
    }
    // Open folio with vellum and ruled records in front of the merchant.
    B('wood',tar,x,1.168,z,.838,.046,.499);
    for(const s of sides){
      B('cloth',cream,x+.195*s,1.195,z,.37,.038,.446,0,0,.058*s);
      for(let j=0;j<4;j++)flat('iron',brown,x+.195*s,1.227,z-.117+j*.077,.247,.013);
    }
    if(fine){
      // Tied rolls of vellum and a pair of brass chart dividers.
      for(const s of sides){
        const roll=t=>[x+.726+.08*s+.062*t,1.214,z+t];
        R('cloth',s<0?stone:cream,roll(-.309),roll(.315),.068,9);
        R('wood',oak,roll(.307),roll(.319),.046,9);
        R('shadow',brown,roll(.318),roll(.322),.029,9);
        for(const t of [-.134,.103])R('velvet',col,roll(t),roll(t+.039),.073,9);
      }
      flat('cloth',cream,x-.739,1.148,z,.522,.577);
      for(const s of sides){
        R('brass',gold,[x-.744,1.171,z-.193],[x-.744+s*.142,1.171,z+.207],.024,6,.009);
      }
      R('brass',edge,[x-.744,1.154,z-.193],[x-.744,1.201,z-.193],.046,8);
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
  for(const s of sides){
    const x=6+1.762*s,z=-3.604;
    B('wood',tar,x,1.183,z,1.577,.091,.628);
    B('brass',gold,x,1.242,z,1.486,.047,.586);
    for(const u of sides)B('wood',teak,x+u*.217,1.297,z,.134,.113,.252);
    frigate(x,1.336,z,.198,s<0?green:0x762e23,s<0?0x2c7d7c:0xac4031,false);
  }
  // A brass deck gun and a spare helm on the upgrade bench.
  const z=-3.615;
  B('wood',brown,-7.169,1.19,z,1.389,.104,.698);
  for(const side of sides){
    const a=z+.227*side;
    B('wood',oak,-7.234,1.419,a,1.01,.275,.132);
    for(const x of [-7.633,-6.84]){
      R('wood',tar,[x,1.343,a-.076],[x,1.343,a+.076],.152,10);
      R('brass',gold,[x,1.343,a-.088],[x,1.343,a+.088],.062,8);
    }
  }
  const bore=t=>[-7.762+t,1.568+t*.127,z];
  R('brass',0xbe863a,bore(0),bore(1.391),.196,12,.144);
  for(const t of [0,.225,.555,1.30])R('brass',edge,bore(t),bore(t+.071),.226-t*.043,12);
  R('iron',ink,bore(1.385),bore(1.402),.104,10);
  B('wood',oak,-3.775,1.214,z,1.342,.147,.593);
  B('brass',gold,-3.775,1.524,z-.077,.184,.615,.169);
  helm(-3.775,1.811,z+.062,.474,fine);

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
