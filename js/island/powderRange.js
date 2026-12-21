// A 28 m square practice yard, in the unturned frame of RANGE_CENTER.
// Position the parent using rangeTown and RANGE_YAW. The flip axle and the
// front face of the backstop coincide with the live hit resolver.
const lanes=[-7,0,7], sides=[-1,1], line=7, target=-9.7, rear=-12.45, rail=3.7;
const {sin,cos,PI}=Math;
const larch=0xb78251,oak=0x84502f,timber=0x50341f,tar=0x342625,iron=0x253033,
  brass=0xba7d34,gilt=0xe8b854,rim=0xffda91,linen=0xe6d3af,canvas=0xe8c994,
  red=0x932833,navy=0x153444,soot=0x312c2a,stone=0xc2a17c,
  block=0x9f8064,cream=0xe6cda8,brick=0x884335,lamp=0xffc879;
const sand=[0xcbb594,0xd8be94,0xc1a880,0xa89576];
const tiles=[0xb16848,0xba6240,0x9d492f,0xc5794a,0xa75b3a];

export function rangeProps(){
  const shapes=[[0,-13.03,28,1.94]];
  for(const side of sides)shapes.push(
    [side*13.67,.55,.66,25.9],       // stone and timber side wall
    [side*4.27,13.10,2.54,1.8],     // leaves the original 6 m gate
    [side*9.65,13.57,8.7,.86],
    [side*11.48,12.10,3.70,1.84]     // arms rack and coopered powder barrels
  );
  for(const x of lanes){
    shapes.push([x,line,rail,.64]);
    for(const side of sides)shapes.push([x+side*.98,target,.31,.36]);
  }
  return shapes;
}

// Moving board only. Its origin is the hinge, NOT the center of the rings.
// Spinning the whole batch about local X carries both straps with it.
export function powderTarget(P,{low=false}={}){
  const B=P.box,R=P.rod,n=low?14:28,y=-1.05;
  const face=(i,r,z)=>[cos(i*2*PI/n)*r,y+sin(i*2*PI/n)*r,z];
  R('wood',oak,[0,y,.005],[0,y,.103],.72,n);
  R('brass',brass,[-.28,0,0],[.28,0,0],.06,low?5:8);
  for(const side of sides){
    const x=side*.164;
    B('iron',iron,x,-.228,.043,.065,.486,.045);
    if(!low)B('brass',gilt,x,-.079,.068,.084,.055,.013);
  }
  const rings=[[.72,brass],[.68,0xffedc8],[.54,0xb82629],[.395,0xf9dfac],[.25,0xc42c21],[.104,0x211b1a]];
  for(let i=0;i<n;i++){
    for(let j=0;j<rings.length;j++){
      const [r,col]=rings[j], next=rings[j+1]?.[0];
      const a=face(i,r,.104),b=face(i+1,r,.104);
      if(next)P.quad(j?'paint':'brass',col,a,b,face(i+1,next,.104),face(i,next,.104));
      else P.tri('paint',col,a,b,[0,y,.104]);
    }
  }
  if(!low)for(let i=0;i<8;i++){
    const a=face(i*n/8,.638,.104),b=[a[0],a[1],.116];
    R('iron',iron,a,b,.019,4);
  }
}

export function powderRange(P,s,{low=false,far=false}={}){
  const B=P.box,R=P.rod,Q=P.quad,T=P.tri,fine=!far&&!low;
  const flat=(k,c,x,y,z,w,d)=>Q(k,c,[x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2]);
  const panel=(k,c,x,y,z,w,h)=>Q(k,c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  const slope=(k,c,x0,y0,x1,y1,z,w,d)=>B(k,c,(x0+x1)/2,(y0+y1)/2,z,Math.hypot(x1-x0,y1-y0),w,d,0,0,Math.atan2(y1-y0,x1-x0));
  function lampPost(x,y,z,r){
    const a=low?5:8;
    R('iron',iron,[x,y-.35*r,z],[x,y-.24*r,z],r*.12,a,r*.22);
    R('light',lamp,[x,y-.25*r,z],[x,y+.218*r,z],r*.175,a,r*.206);
    R('copper',brass,[x,y+.217*r,z],[x,y+.363*r,z],r*.267,a,r*.072);
    R('iron',iron,[x,y+.35*r,z],[x,y+.45*r,z],r*.065,5,r*.036);
    if(fine)for(let i=0;i<4;i++){
      const u=Math.cos(PI*i*.5+.785)*r,v=Math.sin(PI*i*.5+.785)*r;
      R('iron',iron,[x+.197*u,y-.249*r,z+.197*v],[x+.22*u,y+.225*r,z+.22*v],r*.016,4);
    }
    P.lamp(x,y,z,r);
  }
  function badge(x,y,z,r,bg){
    const n=far?9:low?16:32;
    R('wood',timber,[x,y,z-.17],[x,y,z],r,n);
    if(far)return;
    R('brass',gilt,[x,y,z],[x,y,z+.031],r*.97,n);
    R('paint',bg,[x,y,z+.031],[x,y,z+.052],r*.866,n);
    P.crest(x,y,z+.061,1.58*r,rim,bg);
    if(fine)for(let i=0;i<12;i++) {
      const a=PI*i/6,u=x+cos(a)*.918*r,v=y+sin(a)*.918*r;
      R('brass',rim,[u,v,z+.031],[u,v,z+.052],r*.024,5);
    }
  }

  // Recessed sailcloth streamers cut to a swallowtail, with a rolled edge.
  function banner(side,x,y,z,w,h,col){
    const n=far?2:low?6:12;
    const pt=(i,f)=>[x+side*w*i/n,y-h*f-.13*i/n+.083*sin(i*PI*2/n),
      z+.10*sin(i*PI*3/n)+.05*f*cos(i*PI*2/n)];
    for(let i=0;i<n;i++){
      const a=pt(i,0),b=pt(i+1,0),c=pt(i+1,1),d=pt(i,1);
      if(i===n-1){
        const mid=pt(i,.5);
        T('cloth',col,a,b,mid);T('cloth',col,d,mid,c);
      }else Q('cloth',col,a,b,c,d);
      if(fine&&i<n-1){
        const lo=pt(i,.08),hi=pt(i+1,.08);
        Q('cloth',canvas,[a[0],a[1],a[2]+.004],[b[0],b[1],b[2]+.004],
          [hi[0],hi[1],hi[2]+.004],[lo[0],lo[1],lo[2]+.004]);
      }
    }
  }

  // Pointed terracotta caps with alternating courses of tiles.
  function hip(x,y,z,w,d,h){
    const a=[x-w,y,z+d],b=[x+w,y,z+d],c=[x+w,y,z-d],e=[x-w,y,z-d],v=[x,y+h,z];
    T('tile',brick,a,b,v);T('tile',brick,b,c,v);T('tile',brick,c,e,v);T('tile',brick,e,a,v);
    if(far)return;
    const edges=[a,b,c,e,a],tween=(p,t)=>[p[0]+(v[0]-p[0])*t,p[1]+(v[1]-p[1])*t,p[2]+(v[2]-p[2])*t];
    for(let i=0;i<4;i++){
      R('copper',brass,edges[i],v,.05,5);
      if(fine)for(let j=0;j<4;j++){
        const l=tween(edges[i],j/4),r=tween(edges[i+1],j/4);
        const u=tween(edges[i],(j+1)/4),t=tween(edges[i+1],(j+1)/4);
        l[1]+=.03;r[1]+=.03;u[1]+=.008;t[1]+=.008;
        if(j===3)T('tile',tiles[i],l,r,u);
        else Q('tile',tiles[(j+i)%5],l,r,t,u);
      }
    }
  }

  // The broad, low arch is a real soffit with individual cut voussoirs.
  function gate(){
    const n=far?8:low?14:26;
    const arc=(i,m,z)=>[cos(i*PI/n)*(3+.30*m),2.92+sin(i*PI/n)*(1.07+.33*m),z];
    B('wood',timber,0,4.84,13.07,7.84,1.36,1.17);
    for(let i=0;i<n;i++){
      const shade=i%3===1?stone:cream;
      const a=arc(i,0,13.79),b=arc(i+1,0,13.79),c=arc(i+1,0,12.35),d=arc(i,0,12.35);
      Q('wood',oak,b,a,d,c);
      for(const z of [12.35,13.79]){
        const A=arc(i,0,z),C=arc(i+1,0,z);
        Q('stone',shade,A,C,[C[0],4.38,z],[A[0],4.38,z]);
      }
      if(far)continue;
      const w=13.825+(i%3)*.009,l=i+.016,u=i+.984;
      Q('stone',i%4===1?stone:cream,arc(l,0,w),arc(l,1,w),arc(u,1,w),arc(u,0,w));
      if(fine)Q('stone',block,arc(l,0,13.79),arc(l,0,w),arc(u,0,w),arc(u,0,13.79));
    }
    B('wood',tar,0,4.91,13.74,6.93,1.29,.26);
    B('brass',gilt,0,4.91,13.884,6.63,1.128,.051);
    B('paint',navy,0,4.91,13.925,6.46,1.013,.051);
    P.sign('MUSKET RANGE',0,4.91,13.957,6.345,.984,0xffdf9c,navy);
    B('wood',oak,0,5.61,13.15,7.35,.22,1.55);
    B('brass',brass,0,5.72,13.15,7.42,.081,1.60);
    B('wood',timber,0,5.88,13.21,5.52,.36,.61);
    T('wood',oak,[-2.7,6.04,13.51],[2.7,6.04,13.51],[0,7.05,13.51]);
    T('wood',timber,[2.7,6.04,12.91],[-2.7,6.04,12.91],[0,7.05,12.91]);
    for(const u of sides){
      slope('wood',oak,u*2.89,5.98,0,7.10,13.21,.16,.82);
      if(!far)slope('brass',gilt,u*2.89,6.047,0,7.167,13.21,.06,.88);
    }
    // Crossed antique long guns, carved on the gate's tympanum.
    if(!far)for(const u of sides){
      const z=13.57+u*.052;
      slope('iron',iron,-2.30*u,5.86,2.44*u,6.90,z,.10,.10);
      slope('wood',larch,-2.33*u,5.78,1.68*u,6.678,z,.151,.105);
      slope('brass',gilt,1.38*u,6.65,1.45*u,6.663,z,.275,.13);
      slope('brass',brass,2.27*u,6.86,2.46*u,6.90,z,.162,.14);
      slope('wood',larch,-2.41*u,5.86,-1.74*u,5.96,z,.283,.12);
      slope('brass',brass,-2.43*u,5.86,-2.35*u,5.872,z,.315,.14);
    }
    badge(0,6.44,13.85,.99,red);
    for(const u of sides){
      const x=u*4.27;
      B('stone',block,x,2.67,13.04,2.41,5.35,1.45);
      B('stone',stone,x,.35,13.04,2.54,.75,1.67);
      B('stone',cream,x,3,13.04,2.50,.235,1.60);
      B('wood',timber,x,5.38,13.04,2.54,.22,1.66);
      hip(x,5.47,13.04,1.31,.90,1.0);
      R('wood',timber,[x,6.39,13.04],[x,8.29,13.04],.056,5,.042);
      banner(u,x,8.13,13.04,2.19,.88,u<0?red:navy);
      if(far)continue;
      R('brass',gilt,[x,8.25,13.04],[x,8.43,13.04],.116,7,.025);
      // Side returns and offset joints prevent a tiled grid of stones.
      for(let i=0;i<10;i++){
        const y=.965+i*.439;
        const width=(i%2?.64:1.34);
        for(const sign of sides){
          const c=sign<0?width:2.395-width;
          B('stone',i%4?stone:cream,x+sign*(1.2-c/2),y,13.791,c-.012,.418,.063);
        }
        if(fine)B('stone',i%4?stone:cream,x-1.226*u,y,13.04,.076,.417,1.47);
      }
      B('stone',cream,x,5.2,13.04,2.54,.115,1.73);
      B('wood',tar,x,4.09,13.835,1.24,1.77,.064);
      panel('paint',u<0?red:navy,x,4.09,13.873,1.15,1.69);
      badge(x,4.13,13.928,.53,u<0?red:navy);
      // Recessed shaded loopholes below the matching heraldic shields.
      B('stone',cream,x,1.89,13.856,.685,1.42,.09);
      panel('shadow',soot,x,1.89,13.906,.422,1.15);
      if(fine){
        B('iron',iron,x,1.89,13.935,.061,1.16,.059);
        B('iron',iron,x,1.89,13.935,.428,.062,.061);
      }
    }
  }

  // A timber retaining wall weathers where the sand meets it. The metal
  // ties and the heads of the carriage bolts sit on alternating uprights.
  function backstop(){
    B('wood',timber,0,1.285,rear-.649,27.98,2.68,1.24);
    B('wood',oak,0,2.597,-13.18,27.98,.206,1.46);
    if(far)return;
    for(let i=0;i<56;i++){
      const x=i*.5-13.75;
      panel('wood',[0x6b422e,0x76462d,0x623a26,0x8c5937][(i*7%19)%4],x,1.26,rear,.49,2.51);
      if(i%4===0){
        B('iron',iron,x,1.29,rear+.018,.147,2.56,.075);
        if(fine)for(const y of [.43,1.07,1.88,2.35])
          R('brass',brass,[x,y,rear+.05],[x,y,rear+.081],.038,5);
      }
      if(fine)for(let j=0;j<3;j++){
        const px=x+.19*sin(i*5.1+j*2),py=1.29+.78*cos(i*30.5+j*4);
        if(i%4)R('shadow',tar,[px,py,rear-.01],[px,py,rear+.007],.021+.009*sin(j*3.2+i),5);
      }
    }
    for(const y of [.42,2.34])B('wood',oak,0,y,rear+.078,27.9,.143,.079);
    // Low faceted cloth sacks abut the timber across its whole base.
    for(let i=0;i<29;i++){
      const x=-13.34+i*.952;
      if(low){B('cloth',sand[i%4],x,.17,-12.36,.94,.33,.55);continue;}
      const point=(j,lo)=>[x+cos(j*PI/4)*(lo?.53:.45),lo?.021:.334+.04*sin(i),-12.37+sin(j*PI/4)*(lo?.32:.225)];
      for(let j=0;j<8;j++){
        Q('cloth',sand[i%4],point(j,true),point(j,false),point(j+1,false),point(j+1,true));
        T('cloth',sand[i%4],point(j+1,false),point(j,false),[x,.39,-12.37]);
      }
    }
  }

  function walls(){
    for(const u of sides){
      const x=13.67*u;
      B('stone',block,x,.452,.57,.48,.99,25.59);
      B('stone',cream,x,.946,.57,.558,.166,25.69);
      for(const y of [1.181,1.621])B('wood',oak,x,y,.57,.151,.134,25.68);
      B('stone',block,u*9.53,.452,13.575,8.47,.99,.59);
      B('wood',timber,u*9.53,1.555,13.575,8.47,1.24,.32);
      B('wood',oak,u*9.53,2.185,13.575,8.47,.171,.51);
      for(let i=0;i<=8;i++){
        const z=-12.026+3.116*i;
        if(far&&i%2)continue;
        B('wood',timber,x,.932,z,.39,1.906,.354);
        if(far)continue;
        B('iron',iron,x,1.88,z,.46,.085,.43);
        B('stone',stone,x,.47,z,.624,1.025,.68);
        if([0,4,8].includes(i)){
          R('iron',iron,[x,1.88,z],[x,2.351,z],.07,6);
          lampPost(x,2.68,z,1);
        }
        if(fine){
          for(let j=0;j<3&&i<8;j++)for(let k=0;k<2;k++){
            const zz=z+.526+1.036*j;
            B('stone',(j+i*3+k)%6?stone:cream,u*13.41,.218+k*.438,zz,.057,.416,1.02);
          }
        }
      }
      if(far)continue;
      for(let j=0;j<26;j++){
        const xx=u*(5.527+.317*j);
        panel('wood',j%3?oak:larch,xx,1.58,13.754,.298,1.074);
        if(fine)panel('stone',j%5?stone:cream,xx,.492,13.876,.303,.877);
      }
      for(const center of [7.82,11.645]){
        const xx=center*u;
        for(const v of sides){
          slope('wood',timber,xx+v*1.58,1.015,xx-v*1.58,2.089,13.791,.127,.066);
          if(fine)for(const y of [1.05,2.07]){
            R('iron',iron,[xx+v*1.47,y,13.82],[xx+v*1.47,y,13.861],.043,6);
          }
        }
        R('brass',brass,[xx,1.549,13.821],[xx,1.549,13.881],.229,low?8:16);
        for(const [r,col,h] of [[.2,linen,.89],[.146,red,.90],[.10,linen,.91],[.054,red,.92]])
          R('paint',col,[xx,1.549,13+h-.013],[xx,1.549,13+h],r,low?8:16);
      }
      for(const n of [5.89,9.75,13.54]){
        const xx=n*u;
        B('stone',stone,xx,1.25,13.49,.57,2.55,.764);
        B('stone',cream,xx,2.593,13.49,.698,.149,.893);
        lampPost(xx,3.036,13.49,1.10);
      }
    }
  }

  function shootingRail(x,i){
    const color=[red,navy,red][i],z=line;
    B('wood',oak,x,.977,z,rail,.15,.624);
    B('wood',timber,x,.652,z,rail-.18,.538,.252);
    for(const u of sides)B('wood',timber,x+u*1.58,.444,z,.236,.955,.444);
    if(far)return;
    B('paint',color,x,.651,z+.135,3.431,.393,.05);
    for(const u of sides){
      const px=x+u*1.58;
      B('brass',brass,x,.651+u*.211,z+.158,3.51,.04,.047);
      B('iron',iron,px,.133,z,.303,.251,.475);
      B('brass',brass,px,.829,z,.261,.09,.466);
      B('wood',larch,px,.559,z+.232,.148,.656,.064);
      if(fine)for(const yy of [.375,.736])R('brass',gilt,[px,yy,z+.251],[px,yy,z+.277],.044,6);
    }
    B('wood',larch,x,1.057,z,3.691,.021,.592);
    for(const u of sides)B('brass',brass,x,1.072,z+u*.281,3.69,.012,.021);
    P.sign(['LANE I','LANE II','LANE III'][i],x,.653,z+.174,1.72,.378,rim,color);
    if(fine){
      // The table top stays below the center of the live aim ray.
      for(let j=0;j<22;j++)flat('iron',iron,x-1.47+j*.14,1.073,z+.185,.008,j%5?.055:.113);
    }
    // Bleached lane lines stay flush to avoid a false step or curb.
    for(const u of sides){
      flat('paint',canvas,x+2.06*u,.039,-1.33,.054,16.54);
      for(let m=1;m<=3;m++){
        flat('paint',linen,x+1.85*u,.041,z-m*5,.407,.083);
        if(fine)for(let j=1;j<=m;j++)flat('paint',linen,x+u*(1.632-.078*j),.041,z-m*5,.039,.183);
      }
    }
  }

  function gallery(x,i){
    const z=target;
    for(const u of sides){
      const xx=x+u*.98;
      B('wood',oak,xx,1.264,z,.197,2.536,.221);
      if(far)continue;
      B('iron',iron,xx,.26,z,.291,.512,.338);
      for(const y of [.53,1.94,2.31])B('brass',brass,xx,y,z,.225,.091,.242);
      if(fine)for(const y of [.30,2.20])
        R('brass',gilt,[xx,y,z+.121],[xx,y,z+.185],.041,6);
    }
    B('wood',timber,x,2.595,z,2.5,.211,.35);
    if(far)return;
    R('iron',iron,[x-.998,2.4,z],[x+.998,2.4,z],.039,7);
    B('paint',i===1?navy:red,x,2.91,z,2.17,.485,.186);
    B('brass',brass,x,3.155,z,2.345,.088,.284);
    P.sign(['I','II','III'][i],x,2.914,z+.105,.715,.386,rim,i===1?navy:red);
    // An independent tiled rain hood at each target.
    B('tile',brick,x,3.261,z,2.604,.113,.876,0,.184);
    B('wood',oak,x,3.182,z+.431,2.652,.132,.083);
    if(fine)for(let j=-5;j<=5;j++)
      R('tile',tiles[(j+5)%5],[x+j*.231,3.397,z-.454],[x+j*.231,3.233,z+.447],.044,5);
    for(const u of sides){
      const xx=x+u*.848;
      B('brass',gilt,xx,2.918,z+.116,.155,.155,.04,0,0,.785);
      B('iron',iron,xx,2.469,z,.082,.19,.122);
    }
  }

  function barrel(x,z,r,h){
    const n=low?7:12;
    const edge=t=>r*(.83+.17*sin(t*PI));
    if(low)R('wood',oak,[x,.03,z],[x,h,z],r,n);
    else{
      const pt=(angle,t)=>[x+edge(t)*cos(angle),.025+(h-.025)*t,z+edge(t)*sin(angle)];
      for(let i=0;i<n;i++){
        const a=2*PI*i/n,b=2*PI*(i+1)/n;
        for(let j=0;j<4;j++){
          const v=j/4,w=(j+1)/4;
          Q('wood',i%3?oak:larch,pt(a,v),pt(a,w),pt(b,w),pt(b,v));
        }
      }
    }
    for(const t of low?[.09,.86]:[.081,.254,.754,.94])
      R('iron',iron,[x,h*t,z],[x,h*t+.064,z],low?r+.02:edge(t)+.027,n);
    R('wood',larch,[x,h-.035,z],[x,h+.018,z],r*.826,n);
    if(fine)R('brass',brass,[x+.1,h+.016,z],[x+.1,h+.043,z],.056,7);
  }
  function arsenal(side){
    const x=11.48*side,z=12.701;
    // All rack footprints stop short of the east-side respawn strip.
    B('wood',timber,x,.39,z,3.49,.773,.637);
    B('wood',oak,x,.779,z,3.58,.109,.753);
    for(const u of sides)B('wood',oak,x+u*1.61,1.50,z,.14,1.94,.37);
    B('wood',oak,x,1.927,z,3.41,.146,.138);
    B('wood',timber,x,2.456,z,3.65,.213,.399);
    if(far)return;
    B('brass',brass,x,2.492,z-.193,3.68,.048,.04);
    for(let i=-3;i<=3;i++){
      const X=x+i*.40;
      B('wood',i%2?larch:oak,X,1.289,z-.14,.101,.965,.12,-.05,.078);
      B('iron',iron,X,1.935,z-.106,.061,.764,.066,0,.079);
      B('brass',gilt,X,1.572,z-.137,.142,.106,.144);
      if(fine){
        B('wood',timber,X,1.014,z-.201,.163,.378,.125,0,.161);
        B('brass',brass,X,.87,z-.224,.19,.07,.162);
        B('brass',brass,X,2.191,z-.089,.079,.038,.081);
      }
    }
    for(let i=-1;i<=1;i++)barrel(x+.961*i,11.847,.451,1.042+(i===0?.185:0));
  }

  gate();walls();backstop();
  // Hard-packed earth washes into a timber apron behind the firing line.
  B('plaster',0xab8152,0,-.048,0,27.57,.156,27.9);
  B('wood',oak,0,.031,10.52,26.96,.039,6.88);
  for(const u of sides)arsenal(u);
  for(const [i,x] of lanes.entries()){
    shootingRail(x,i);gallery(x,i);
  }
  if(far)return;
  for(let i=0;i<(low?14:28);i++){
    const z=7.08+(i+.5)*(low?.49:.245);
    for(let j=0;j<(low?1:5);j++)flat('wood',[oak,0x976340,0x8d5d3d,0x92613a][(j+3*i)%4],
      low?0:-10.76+j*5.38,.054,z,low?26.986:5.368,low?.475:.236);
  }
  flat('brass',gilt,0,.057,7.183,26.95,.113);
  for(const x of lanes){
    flat('paint',navy,x,.057,8.17,2.5,1.07);
    for(const side of sides)flat('brass',brass,x,.06,8.17+side*.48,2.5,.037);
    for(const side of sides)flat('brass',brass,x+1.19*side,.06,8.17,.037,1);
  }
  // Compass inlay centered on the clear entrance, completely flush.
  const pt=(a,r,y)=>[r*cos(a),y,11.16+r*sin(a)];
  const n=low?16:40;
  for(let i=0;i<n;i++){
    const a=i*2*PI/n,b=(i+1)*2*PI/n;
    T('paint',navy,pt(0,0,.06),pt(b,1.32,.06),pt(a,1.32,.06));
    Q('brass',gilt,pt(a,1.405,.06),pt(a,1.32,.06),pt(b,1.32,.06),pt(b,1.405,.06));
  }
  for(let i=0;i<8;i++){
    const a=i*PI/4,tip=pt(a,i%2?.805:1.27,.064);
    T('brass',gilt,pt(0,0,.064),pt(a+PI/8,.337,.064),tip);
    T('brass',brass,pt(0,0,.064),tip,pt(a-PI/8,.337,.064));
  }
  for(const side of sides){
    // Colors at the backstop mark the outer edges of the three live lanes.
    const x=side*11.737;
    R('wood',timber,[x,.25,-12.451],[x,5.34,-12.451],.098,7,.065);
    R('brass',gilt,[x,5.317,-12.451],[x,5.57,-12.451],.13,7,.03);
    banner(-side,x,5.206,-12.451,1.97,1.215,side<0?red:navy);
    badge(x,1.54,-12.195,.708,side<0?red:navy);
    // A suspended lamp at each entrance pier on the yard side.
    B('iron',iron,side*4.275,3.081,12.125,.079,.079,.641);
    lampPost(side*4.275,2.627,11.9,1.015);
  }
}
