// Hill Street. Dressed limestone voussoirs, shuttered upper apartments,
// limewash, a projecting loggia and a sculpted trade sign over each shop.
// Everything below the first sill is fitted to the surveyed street grade.
const sides=[-1,1],{PI,cos,sin}=Math;
const oak=0x704020,mahogany=0x4a2618,ebony=0x321f19,iron=0x262a29,gilt=0xf8ce77,
  bronze=0xb78343,ivory=0xf1d5a4,stone=0xbd996e,dark=0x513923;
export function guildArchitecture(P,s,{low,far}){
  const B=P.box,R=P.rod,Q=P.quad,T=P.tri,fine=!low&&!far;
  const {door,dx,base,lime,roof,style:k,storeys}=s;
  const X=s.w/2-.018,Z=s.d/2,r=door/2,w=X*2,h=6.42+2.76*(storeys-1);
  const eave=Z+.56,rise=[2.34,2.91,1.96,2.22,2.28,2.77,2.21][k];
  const bays=Math.floor((w-.5)/2.47),bay=(w-.5)/bays;
  const center=i=>(i-(bays-1)*.5)*bay;
  const strip=(mat,col,x,y,z,w,h)=>Q(mat,col,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  const floor=(mat,col,a,b,m,n,y)=>Q(mat,col,[a,y,m],[a,y,n],[b,y,n],[b,y,m]);
  // High gable and hip ends. Narrow parapets respect the shared party walls.
  const hip=[.2,0,2.34,.53,2.41,0,1.6][k],ridge=X-hip;
  for(const d of sides){
    const a=[-X,h,d*eave],b=[X,h,d*eave],c=[ridge,h+rise,0],e=[-ridge,h+rise,0];
    Q('slate',roof,...(d>0?[a,b,c,e]:[b,a,e,c]));
    T(hip>0?'slate':'plaster',hip>0?roof:lime,[d*X,h,d*eave],[d*X,h,-d*eave],[d*ridge,h+rise,0]);
    B('wood',mahogany,0,h-.094,d*(eave-.045),w,.2,.12);
    if(far)continue;
    B('copper',bronze,0,h-.03,d*eave,w,.082,.061);
    const pitch=Math.atan2(rise,eave);
    const courses=fine?18:8;
    for(let i=1;i<courses;i++){
      const u=i/courses;
      B('slate',roof,0,h+rise*u+.016,d*eave*(1-u),w-2*hip*u,.052,.097,0,d*pitch);
    }
    if(fine)for(let i=-Math.floor(X/.35);i<=Math.floor(X/.35);i++){
      const x=i*.35,f=Math.min(1,(X-Math.abs(x))/(hip||.01));
      if(f<.05)continue;
      R('slate',roof,[x,h+.035,d*eave],[x,h+f*rise+.035,d*eave*(1-f)],.037,5);
    }
    for(const j of sides)R('copper',bronze,[j*X,h,d*eave],[j*ridge,h+rise,0],.062,6);
  }
  B('slate',roof,0,h+rise+.04,0,2*ridge,.18,.23);
  // Sword Shop: a narrow full-depth, roofed party-wall wing closes the
  // original exposed gap to the coliseum entrance. It is part of the same
  // batched architecture in the near frontage and the far shell. Never
  // stretch the portal, lettering, display cases, or interior floor.
  if(s.partyEdge!=null){
    const a=s.partyEdge,b=-X,mid=(a+b)/2,span=b-a;
    // Low foundation follows the surveyed grade; upper courses stay plumb.
    B('plaster',lime,mid,(h-.72)/2,0,span,h+.72,s.d);
    for(const d of sides){
      Q('slate',roof,...(d>0?[[a,h,d*eave],[b,h,d*eave],[b,h+rise,0],[a,h+rise,0]]:
                            [[b,h,d*eave],[a,h,d*eave],[a,h+rise,0],[b,h+rise,0]]));
      B('wood',mahogany,mid,h-.094,d*(eave-.045),span,.2,.12);
      if(!far)B('copper',bronze,mid,h-.03,d*eave,span,.082,.061);
    }
    T('plaster',lime,[a,h,-eave],[a,h,eave],[a,h+rise,0]);
    B('slate',roof,mid,h+rise+.04,0,span,.18,.23);
    B('stone',stone,mid,.178,Z+.02,span,.396,.046);
    B('wood',ebony,mid,5.347,Z+.033,span,1.496,.169);
    B('paint',base,mid,5.357,Z+.111,span,1.292,.111);
    for(const y of [4.613,6.095])B('wood',mahogany,mid,y,Z+.089,span,.107,.332);
    for(let j=0;j<storeys-1;j++){
      const y=6.27+j*2.76;
      B('wood',mahogany,mid,y,Z+.156,span,.211,j===0?.85:.45);
    }
    // A recessed stone pilaster reads as a deliberate shared wall.
    B('stone',stone,a+.19,2.315,Z+.025,.38,4.63,.136);
    if(!far){
      for(const y of [.423,4.358])B('wood',base,mid,y,Z+.038,span,.084,.101);
      B('wood',ebony,a+.182,(h+6.3)/2,Z+.043,.244,h-6.3,.137);
      for(const d of sides)B('brass',bronze,mid,5.354+d*.63,Z+.181,span,.069,.087);
    }
  }

  if(k!==6&&k!==2){
    const cx=(k%2?1:-1)*(X-.92),cy=h+rise+(k===1?.6:0);
    B('brick',0x99624c,cx,cy-1.45,-1.42,.76,2.9,.86);
    B('stone',stone,cx,cy,-1.42,.93,.19,1.01);
    if(!far)for(const d of sides){
      R('copper',0x90533c,[cx+.186*d,cy,-1.42],[cx+.186*d,cy+.551,-1.42],.17,8,.124);
      R('iron',iron,[cx+.186*d,cy+.49,-1.42],[cx+.186*d,cy+.55,-1.42],.168,8);
    }
  }
  // Open storefront, continuous ceiling and back. No invisible door plane.
  B('plaster',lime,0,(h+4.65)*.5,0,w,h-4.65,s.d);
  B('plaster',lime,0,2.145,-Z+.25,w,5.01,.5);
  for(const d of sides){
    B('plaster',lime,d*(X-.25),2.145,0,.50,5.01,s.d-1);
    const jamb=dx+d*r,len=X-d*jamb,x=(jamb+d*X)*.5;
    B('plaster',lime,x,2.145,Z-.25,len,5.01,.5);
    B('stone',stone,x,.178,Z+.02,len,.396,.046);
    if(!far){
      B('wood',base,x,.423,Z+.038,len,.084,.101);
      // Rusticated corner blocks, each stone with its own proud lip.
      const m=low?6:11;
      for(let i=0;i<m;i++){
        const f=(i+.5)/m,ww=(i%2===0?.51:.372);
        B('stone',i%3?stone:ivory,d*(X-ww/2),f*4.63,Z+.023,ww,4.63/m-.019,.136);
      }
      B('wood',ebony,d*(X-.182),(h+6.3)/2,Z+.043,.244,h-6.3,.137);
      B('wood',mahogany,d*(X-.527),.50,0,.066,.96,s.d-1);
      for(const cy of [.122,.97])B('wood',oak,d*(X-.553),cy,0,.104,.088,s.d-.995);
      B('wood',mahogany,d*(X-.53),4.358,0,.178,.22,s.d-1);
    }
  }
  B('wood',ebony,0,-.167,0,w,.372,s.d);
  if(far){
    // A compact colored rear wall and shelves make the real open arch
    // read as an occupied shop rather than pale masonry at a distance.
    const z=-Z+.54;
    B('wood',base,0,2.17,z,w-.98,4.05,.07);
    B('wood',oak,0,1.05,z+.12,w-.94,.095,.27);
    for(const y of [2.02,3.15])B('wood',mahogany,0,y,z+.16,w-.98,.13,.41);
    for(const d of sides){
      B('wood',oak,d*(X-.68),2.2,z+.12,.20,3.85,.15);
      B('light',0xffb259,d*Math.min(X-1.2,1.8),3.72,z+.44,.24,.35,.22);
      P.lamp(d*Math.min(X-1.2,1.8),3.72,z+.44,.7);
    }
    P.crest(0,3.43,z+.10,.96,gilt,base);
  }
  const sy=2.72, ry=1.365, N=far?6:low?13:23;
  const curve=(i,thick,z)=>[dx+(r+thick)*cos(PI*i/N),sy+(ry+thick)*sin(PI*i/N),z];
  for(let i=0;i<N;i++){
    const a=curve(i,0,Z),b=curve(i+1,0,Z),c=curve(i,0,Z-.50),e=curve(i+1,0,Z-.50);
    Q('plaster',lime,b,a,[a[0],4.65,Z],[b[0],4.65,Z]);
    Q('plaster',lime,c,e,[e[0],4.65,Z-.5],[c[0],4.65,Z-.5]);
    Q('stone',stone,b,e,c,a);
    if(far){
      const z=Z+.154;
      Q('stone',ivory,curve(i,0,z),curve(i,.313,z),curve(i+1,.313,z),curve(i+1,0,z));
      continue;
    }
    const key=i===(N-1)/2,col=key?ivory:i%3===1?0xd2b68d:0xe7cfa7,z=Z+(key?.26:.154),t=key?.443:.313;
    const U=curve(i+.024,0,z),V=curve(i+1-.024,0,z),W=curve(i+1-.024,t,z),L=curve(i+.024,t,z);
    Q('stone',col,U,L,W,V);
    Q('stone',stone,U,V,b,a);
    Q('stone',stone,L,curve(i+.024,t,Z),curve(i+1-.024,t,Z),W);
    if(fine)for(const [u,v] of [[U,L],[W,V]])Q('stone',stone,u,v,[v[0],v[1],Z],[u[0],u[1],Z]);
    R('wood',ebony,c,e,.044,5);
  }
  for(const d of sides){
    const x=dx+d*(r+.193);
    B('stone',ivory,x,sy*.5,Z+.051,.379,sy,.18);
    if(far){
      B('light',0xffb259,dx+d*(r+.414),2.861,Z+.494,.25,.43,.25);
      P.lamp(dx+d*(r+.414),2.861,Z+.494,.7);
      continue;
    }
    B('wood',mahogany,x,1.51,Z+.146,.214,1.85,.052);
    B('brass',bronze,x,1.52,Z+.174,.053,1.82,.014);
    for(const [y,a,b] of [[.266,.496,.483],[.539,.526,.095],[2.515,.445,.122],[2.665,.527,.171]])
      B('stone',ivory,x,y,Z+.095,a,b,.281);
    // Carriage lamps hang beside the entrance clear of the headroom.
    const u=dx+d*(r+.414),v=Z+.494;
    B('iron',iron,u,3.43,Z+.262,.071,.088,.624);
    R('iron',iron,[u,3.105,Z+.071],[u,3.426,v],.036,5);
    R('iron',iron,[u,3.41,v],[u,3.231,v],.021,5);
    R('copper',bronze,[u,3.048,v],[u,3.263,v],.224,6,.066);
    R('light',0xffb259,[u,2.626,v],[u,3.059,v],.133,6,.19);
    R('copper',bronze,[u,2.456,v],[u,2.63,v],.045,6,.166);
    if(fine)for(let j=0;j<6;j++){
      const a=j*PI/3;R('iron',iron,[u+.151*sin(a),2.591,v+.151*cos(a)],[u+.201*sin(a),3.09,v+.201*cos(a)],.014,4);
    }
    P.lamp(u,2.861,v,1.24);
  }
  B('wood',ebony,0,5.347,Z+.033,w,1.496,.169);
  B('paint',base,0,5.357,Z+.111,w-.185,1.292,.111);
  const sw=Math.min(w-3.018,s.label.length*.459+1.315);
  if(far){
    for(const side of sides){
      const mid=(dx+side*r+side*X)*.5, available=X-side*(dx+side*r);
      if(k<2&&available>1.8){
        const width=Math.min(1.45,available*.54);
        B('wood',mahogany,mid,1.78,Z+.035,width+.08,1.92,.065);
        B('paint',base,mid,1.78,Z+.079,width,1.78,.025);
        P.crest(mid,1.78,Z+.105,width*.8,gilt,base);
      }
    }
    B('brass',bronze,0,5.35,Z+.185,sw+.151,1.146,.102);
    P.sign(s.label,0,5.35,Z+.25,sw,1.025,0xffe1a2,base);
    for(const d of sides) P.crest(d*(sw*.5+.724),5.363,Z+.257,1.14,gilt,base);
  }
  if(!far){
    for(const d of sides){
      B('brass',bronze,0,5.354+d*.63,Z+.181,w-.095,.069,.087);
      B('wood',mahogany,0,5.354+d*.741,Z+.089,w,.107,.332);
      const cx=d*(sw*.5+.724);
      R('brass',bronze,[cx,5.363,Z+.12],[cx,5.363,Z+.24],.599,low?12:28);
      P.crest(cx,5.363,Z+.257,1.14,gilt,base);
      if(w-sw>4.5)for(let i=0;i<3;i++)B('brass',bronze,d*(sw/2+1.512+i*.381),5.347,Z+.195,.174,.174,.062,0,0,PI/4);
    }
    B('brass',bronze,0,5.35,Z+.185,sw+.151,1.146,.102);
    P.sign(s.label,0,5.35,Z+.25,sw,1.025,0xffe1a2,base);
    // Ceiling boards, beams, standing joints, and pivot blocks above the walkway.
    B('wood',oak,0,4.621,0,w-.94,.091,s.d-.963);
    const lanes=low?8:Math.ceil(w/.324);
    const colors=k>=5?[0x967c61,0xb09171,0xac906f]:[0x9f6842,0xac7148,0x925735,0xa4693e];
    for(let i=0;i<lanes;i++){
      const a=(i/lanes-.5)*w,b=a+w/lanes-.011;
      floor(k>=5?'tile':'wood',colors[(7*i+13)%colors.length],a,b,-Z,Z,.025);
      if(fine)for(let j=0;j<3;j++){
        const z=-Z+(j+(.29+(i*31%9)*.045))*s.d/3;
        floor('shadow',dark,a,b,z-.0065,z+.0065,.0265);
      }
    }
    for(let i=-2;i<=2;i++){
      const z=i*(s.d-1.44)/4;
      B('wood',mahogany,0,4.494,z,w-.975,.207,.214);
      if(fine)for(const d of sides){
        B('copper',bronze,d*(X-.785),4.395,z,.093,.062,.235);
        R('wood',oak,[d*(X-.523),3.84,z],[d*(X-1.12),4.458,z],.087,5);
      }
    }
    // Thin edge strips sit under the woven carpets.
    for(const d of sides)floor('brass',bronze,d*(X-.634)-.016,d*(X-.634)+.016,-Z+.52,Z-.51,.029);
    B('stone',stone,dx,-.019,Z-.235,door,.098,.48);
  }
  // Planked galleries, louvered shutters and small leaded lights.
  for(let j=0;j<storeys-1;j++){
    const y=6.27+j*2.76, ledge=j===0||k===4;
    B('wood',mahogany,0,y,Z+.156,w,.211,ledge?.85:.45);
    for(let i=0;i<bays;i++){
      const x=center(i),a=Math.min(1.44,bay*.518),yc=y+1.311;
      B('wood',ebony,x,yc,Z+.018,a+.146,1.947,.158);
      strip('window',k===3?0x6d837c:(i+j+k)%4?0x435460:0xb18458,x,yc,Z+.109,a,1.788);
      if(far){
        for(const d of sides) B('wood',base,x+d*(a*.5+.257),yc,Z+.084,Math.min(.362,bay-a-.33),1.907,.126);
        strip('wood',oak,x,yc,Z+.152,.065,1.788);
        continue;
      }
      B('stone',stone,x,yc+.993,Z+.108,a+.374,.139,.234);
      B('stone',ivory,x,yc-.989,Z+.144,a+.349,.134,.297);
      B('wood',oak,x,yc,Z+.142,.079,1.902,.098);
      for(const d of sides){
        const u=x+d*(a*.5+.257),ww=Math.min(.362,bay-a-.33);
        B('wood',base,u,yc,Z+.084,ww,1.907,.126);
        B('wood',mahogany,x,yc+d*.303,Z+.137,a,.052,.054);
        if(fine)for(let m=0;m<10;m++)
          B('paint',base,u,yc-.805+m*.174,Z+.152,ww-.039,.121,.065,0,-.43);
      }
    }
    if(!ledge)continue;
    if(far){
      B('wood',oak,0,y+.959,Z+.53,w-.123,.11,.13);
      for(let i=0;i<=bays*2;i++)B('iron',iron,(i/(bays*2)-.5)*(w-.24),y+.526,Z+.53,.045,.852,.045);
      continue;
    }
    for(const y0 of [y+.22,y+.88])B('iron',iron,0,y0,Z+.53,w-.154,.057,.066);
    B('wood',oak,0,y+.959,Z+.53,w-.123,.11,.13);
    const den=bays*(low?6:11);
    for(let i=0;i<=den;i++){
      const x=(i/den-.5)*(w-.24);
      B('iron',iron,x,y+.526,Z+.53,.034,.852,.036);
      if(fine&&i%2)B('brass',bronze,x,y+.564,Z+.535,.096,.096,.056,0,0,PI/4);
    }
    for(let i=0;i<=bays;i++){
      const x=(i/bays-.5)*(w-.25);
      B('wood',mahogany,x,y+.511,Z+.526,.129,.982,.139);
      B('brass',bronze,x,y+1.042,Z+.526,.159,.086,.159);
    }
  }
  // The roof line varies by trade. The ironmongers keep a steep peak, the
  // merchants use a stepped parapet and the guild halls carry a pennant.
  const ped=[3.07,2.27,1.653,2.04,2.353,2.1,2.45][k],top=h+rise*.754;
  if(k===0||k===1||k===5){
    for(const z of [eave,eave-.315]){
      T('plaster',lime,[-ped,h-.02,z],[ped,h-.02,z],[0,top,z]);
    }
    for(const d of sides){
      Q('slate',roof,[0,top,eave-.315],[0,top,eave],[d*ped,h,eave],[d*ped,h,eave-.315]);
      R('wood',base,[0,top,eave],[d*ped,h,eave],.107,6);
    }
    B('wood',base,0,h,eave,ped*2,.153,.167);
  }else if(k!==2&&k!==3){
    for(let j=0;j<4;j++){
      B('plaster',lime,0,h+(j+.4)*.408,eave-.109,ped*2-j*.873,.419,.25);
      B('stone',ivory,0,h+(j+.91)*.408,eave-.11,ped*2-j*.839+.08,.06,.32);
    }
  }
  if(k!==2&&k!==3){
    R('brass',bronze,[0,h+.606,eave-.13],[0,h+.606,eave+.119],.536,far?8:20);
    P.crest(0,h+.606,eave+.139,.987,ivory,base);
  }
  {
    if(!far)for(let i=0,n=Math.ceil(w/.376);i<n;i++)B('wood',oak,(i+.5-n*.5)*w/n,h-.264,Z+.224,.128,.167,.458);
    if(k===3||k===2||k===0||k===6){
      const x=(k===0?-1:1)*(X-.83),y=h+2.59,z=eave-.169;
      R('wood',mahogany,[x,h-.035,z],[x,y+.176,z],.045,7);
      R('brass',bronze,[x,y+.087,z],[x,y+.242,z],.089,8,.012);
      const p=(i,v)=>[x-i*.36,y+v-.082*sin(i*1.53),z+.135*sin(i*1.35)];
      for(let i=0;i<5;i++){
        const b=-.953+i*.12;
        Q('cloth',base,p(i,b),p(i,0),p(i+1,0),p(i+1,b+.12));
        Q('cloth',gilt,p(i,b-.047),p(i,b),p(i+1,b+.12),p(i+1,b+.073));
      }
    }
  }
}
