// The Rook. Heights are relative to the upper deck. Both ends of the
// covered walk and the seven-metre bay facing the stairs remain open.
const S=[-1,1], {PI,cos,sin}=Math, tau=PI*2;
const front=-5.128, rear=-8.446, ridge=-6.775, sill=.824, lintel=2.444;
const embrasures=[[0,2.312],[-3.214,1.98],[3.214,1.98]];
const pylons=[[-4.533,.658],[-1.69,1.068],[1.69,1.068],[4.533,.658]];
const cover=[[-4.196,front,1.33,.284],[4.196,front,1.33,.284]];
const lockers=[[-4.2,-5.716,1.21,.832],[4.2,-5.716,1.21,.832]];
// Both the shingles and the collision survey use this ridge section.
export const roostRoof={ridge,W:4.938,D:1.787,H:4.853,slope:1.016};
export const roostLockers=lockers.map(b=>[...b,0,0,.824]);
export const roostHouseBoxes=[
  ...embrasures.map(([x,w])=>[x,rear,w,.308,0,0,sill]),
  ...pylons.map(([x,w])=>[x,rear,w,.346,0,0,2.963]),
  ...cover.map(b=>[...b,0,0,2.963]),
  ...roostLockers
];

const tar=0x311e19, dark=0x4c2b1e, oak=0x975a32, ash=0xc2874e, timber=0x704022,
  iron=0x252937, brass=0xb47a33, gold=0xf6c366, chalk=0xffe1a0, linen=0xefe0bb,
  slate=0x173533, verdigris=0x3a7266;
const board=[0x704022,0x845230,0x995935,0x955d32,0x874b29,0x774327];
const shingle=[0x2d514b,0x4c6854,0x284f47,0x476256,0x2d4540,0x304c4a,0x3a5854];

export function roostHouse(P,{low=false,far=false,palette,name}={}){
  const {ox,paint,fire}=palette;
  const B=P.box,Q=P.quad,R=P.rod,T=P.tri,fine=!low&&!far;
  const pane=(k,c,x,y,z,w,h)=>Q(k,c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  const plate=(k,c,x,y,z,r,d,n=8)=>R(k,c,[x,y,z],[x,y,z+d],r,n);
  const upright=(k,c,x,y,z,h,r,n=6,r1=r)=>R(k,c,[x,y,z],[x,y+h,z],r,n,r1);
  const beam=(k,c,x0,y0,x1,y1,z,h,d)=>B(k,c,(x0+x1)/2,(y0+y1)/2,z,
    Math.hypot(x1-x0,y1-y0),h,d,0,0,Math.atan2(y1-y0,x1-x0));
  const rafter=(k,c,x,y0,z0,y1,z1,w,h)=>B(k,c,x,(y0+y1)/2,(z0+z1)/2,w,h,
    Math.hypot(y1-y0,z1-z0),0,-Math.atan2(y1-y0,z1-z0));
  const stud=(x,y,z)=>plate('brass',gold,x,y,z,.026,.033,5);

  // Inside and outside faces have separate lashings. Low openings share
  // their sills with the gameplay breastwork. No ropes cross the sights.
  for(const [x,w] of embrasures){
    B('wood',dark,x,.362,rear,w,.724,.236);
    B('wood',ash,x,.769,rear,w,.11,.308);
    if(far)continue;
    B('wood',timber,x,.124,rear,w,.175,.294);
    for(const a of S){
      const z=rear+a*.126;
      for(let i=0;i<4;i++)pane('wood',board[(i+3)%6],x,.269+.122*i,z,w-.012,.116);
      for(const j of S)B('iron',iron,x+j*w*.358,.392,z,.091,.551,.024);
      if(fine)for(const j of S)for(const y of [.19,.361,.578])stud(x+j*w*.358,y,z+a*.021);
    }
  }
  for(const [x,w] of pylons){
    B('wood',timber,x,1.457,rear,w,2.914,.302);
    if(far)continue;
    const n=w<1?3:5;
    for(const a of S){
      const z=rear+a*.156;
      for(let i=0;i<n;i++)
        pane('wood',board[(i*11+2)%6],x+((i+.5)/n-.5)*w,1.439,z,w/n-.011,2.848);
      for(const j of S)B('wood',oak,x+j*(w/2-.063),1.481,rear+a*.158,.103,2.897,.047);
      if(fine)for(const v of [.474,2.149])for(const j of S)stud(x+j*(w/2-.061),v,rear+a*.182);
    }
    for(const y of [.117,.726,2.394,2.641]){
      B('iron',iron,x,y,rear,w+.018,.13,.351);
      if(fine){
        B('brass',brass,x,y+.043,rear,w+.035,.026,.36);
        for(const j of S)stud(x+j*(w/2-.097),y-.007,rear+.168);
      }
    }
    if(w>1){
      for(const a of S){
        const z=rear+a*.193;
        B('paint',ox,x,1.553,z,.751,1.361,.049);
        P.crest(x,1.6,z+a*.036,.716,chalk,ox,a>0?0:PI);
        if(fine)for(const j of S)B('brass',brass,x,1.579+j*.5,z+a*.033,.639,.027,.023);
      }
    }
  }
  // At either shoulder of the open frontage a full-height screen shields
  // the player. Fabric, the riveted edge and the jamb share its footprint.
  for(const [x,z,w] of cover){
    B('wood',timber,x,1.457,z,w,2.914,.248);
    if(far)continue;
    for(const k of S){
      B('wood',oak,x+k*.571,1.472,z,.182,2.944,.293);
      for(const y of [.271,.466,2.351,2.633]){
        B('iron',iron,x+k*.571,y,z,.202,.094,.317);
        if(fine)stud(x+k*.571,y,z+.155);
      }
    }
    for(const a of S){
      const face=z+a*.133;
      for(let i=0;i<5;i++)pane('wood',board[i],x+(i-2)*.194,1.414,face,.186,2.817);
      beam('wood',dark,x-.456,.316,x+.456,2.222,face,.116,.049);
      B('wood',dark,x,.19,z+a*.138,w-.371,.177,.058);
    }
    B('wood',oak,x,2.763,z,1.378,.175,.385);
    B('wood',ash,x,2.871,z,1.423,.069,.38);
  }

  // Sparred timber roof and two open trusses. Narrow bands and scarf
  // joints catch the light, with raised shingle lips along each course.
  const {W,D,H,slope}=roostRoof;
  const roof=(x,a,t,v=0)=>[x,H-t*slope+v,ridge+a*t];
  for(const a of S){
    const z=a===1?front:rear;
    B('wood',dark,0,2.775,z,9.684,.249,.241);
    B('wood',oak,0,2.909,z,9.772,.093,.328);
    if(a===-1)B('wood',timber,0,(2.701+lintel)/2,z,9.698,2.701-lintel,.246);
    Q('slate',slate,roof(-W,a,0),roof(-W,a,D),roof(W,a,D),roof(W,a,0));
    Q('wood',timber,roof(-W,a,0,-.113),roof(-W,a,D,-.113),roof(W,a,D,-.113),roof(W,a,0,-.113));
    B('wood',tar,0,2.938,ridge+a*D,9.899,.234,.112);
    B('paint',paint,0,2.946,ridge+a*(D+.033),9.933,.137,.077);
    if(far)continue;
    B('copper',brass,0,3.012,ridge+a*(D+.047),9.973,.056,.089);
    const rows=fine?11:8;
    for(let i=0;i<rows;i++){
      const count=fine?23+(i%2):10,step=2*W/count;
      for(let j=0;j<count;j++){
        const x=-W+j*step+.005,u=x+step-.01,y0=D*i/rows,y1=D*(i+1)/rows;
        const m=roof(x,a,y1,.062),n=roof(u,a,y1,.062);
        const col=shingle[(i*3+j*2+i*j%4)%shingle.length];
        Q('slate',col,roof(x,a,y0,.007),m,n,roof(u,a,y0,.007));
        if(fine)Q('slate',slate,m,roof(x,a,y1,.003),roof(u,a,y1,.003),n);
      }
    }
    for(let i=-5;i<=5;i++){
      const x=i*.917;
      rafter('wood',i%2?dark:tar,x,4.683,ridge,2.852,ridge+a*D,.115,.11);
      B('wood',timber,x,2.846,ridge+a*1.711,.171,.182,.295);
      if(fine)B('brass',brass,x,2.81,ridge+a*1.854,.149,.041,.074);
    }
    for(const y of [2.573,2.92])B('wood',ash,0,y,z,9.651,.087,.276);
    if(a===1)for(const j of S)beam('wood',dark,j*3.657,2.336,j*3.131,2.739,z,.115,.131);
  }
  R('tile',paint,[-4.988,H,ridge],[4.988,H,ridge],.133,far?5:10);
  if(fine)for(let i=0;i<18;i++){
    const x=i*.542-4.664;
    R('copper',brass,[x,H,ridge],[x+.052,H,ridge],.147,8);
  }
  // Twin shield gables face the canopy walks. A slatted vent under each
  // shield gives the roof depth when seen from the valley below.
  for(const a of S){
    const x=a*4.836;
    const face=(k,c,u,y,z,w,h)=>Q(k,c,[a*u,y-h/2,z+a*w/2],[a*u,y-h/2,z-a*w/2],
      [a*u,y+h/2,z-a*w/2],[a*u,y+h/2,z+a*w/2]);
    B('wood',oak,x,2.727,ridge,.198,.273,3.527);
    T('wood',dark,[x,2.803,ridge+a*D],[x,2.803,ridge-a*D],[x,4.846,ridge]);
    for(const j of S)rafter('wood',tar,a*4.886,4.807,ridge,2.901,ridge+j*D,.155,.178);
    if(far)continue;
    for(let i=0;i<10;i++){
      const y=2.931+i*.171;
      face('paint',i%3?slate:verdigris,4.855,y,ridge,2*(4.813-y-.035)/1.065,.159);
    }
    for(const j of S)rafter('brass',brass,a*4.959,4.824,ridge,2.892,ridge+j*D,.048,.048);
    R('brass',brass,[x,3.51,ridge],[a*4.96,3.51,ridge],.611,low?12:21);
    P.crest(a*4.973,3.51,ridge,1.169,palette.crest??chalk,paint,a*PI/2);
    B('paint',paint,a*4.962,2.754,ridge,.056,.177,3.441);
    if(fine)for(let j=-8;j<=8;j++)
      B('brass',gold,a*4.991,2.754,ridge+j*.186,.016,.064,.064,0,PI/4);
  }

  // Shallow cross gables at both eaves. The valley of each new roof runs
  // down to the slope of the main shed roof. Twin blades frame the skull.
  for(const a of S){
    const z=ridge+a*1.756, val=y=>ridge+a*((H-y)/slope),
      end=[0,4.721,z],tip=[0,4.721,val(4.721)],l=2.004;
    T('paint',ox,[-a*l,3.026,z],[a*l,3.026,z],end);
    for(const j of S){
      const x=l*j;
      T('tile',paint,end,[x,3.026,z],tip);
      beam('wood',dark,0,4.75,x,3.033,z,.183,.111);
      if(!far){
        beam('brass',gold,0,4.789,x,3.072,z+a*.064,.049,.034);
        for(let i=1;i<7;i++){
          const u=i/7,y=4.722-u*1.694;
          const m=[x*u,y+.022,z],n=[x*u,y+.022,val(y)];
          R('copper',brass,m,n,.024,4);
        }
      }
    }
    B('wood',dark,0,2.787,z,4.429,.652,.148);
    B('paint',paint,0,2.792,z+a*.074,4.272,.59,.058);
    P.sign(name.toUpperCase(),0,2.792,z+a*.113,4.141,.538,chalk,ox,a===1?0:PI);
    const mask=z+a*.126;
    P.crest(0,3.776,mask,1.028,palette.crest??chalk,paint,a===1?0:PI);
    if(far)continue;
    R('brass',brass,[0,3.776,z],[0,3.776,z+a*.095],.553,low?12:23);
    for(const j of S){
      B('brass',gold,0,2.799+j*.304,z+a*.081,4.359,.039,.048);
      B('brass',brass,2.178*j,2.797,z+a*.062,.071,.644,.085);
      for(const k of S)B('brass',gold,2.173*j,2.796+k*.283,z+a*.095,.14,.14,.036,0,0,PI/4);
      // Mirrored cutlasses. Each bevel is a separate strip and the basket
      // guards are built proud of the dark field behind each pommel.
      const sx=j*a,blade=(x,y,d)=>[sx*x,y,z+a*d];
      const points=[[1.128,3.292,.075],[.84,3.43,.087],[.408,3.665,.083],
        [.1,3.902,.064],[-.131,4.172,.049],[-.19,4.349,.009]];
      for(let i=1;i<points.length;i++){
        const [u,v,w]=points[i-1],[x,y,t]=points[i];
        for(const k of S)Q('iron',k>0?0xe4dec5:0x88979d,blade(u,v,.077),blade(x,y,.077),
          blade(x+t*k*.44,y+t*k,.057),blade(u+w*k*.44,v+w*k,.057));
      }
      const grip=blade(1.122,3.292,.081),pommel=blade(1.458,3.189,.084);
      R('wood',tar,grip,pommel,.054,5);
      R('brass',gold,blade(1.204,3.463,.077),blade(1.04,3.155,.077),.034,5);
      R('brass',brass,blade(1.43,3.198,.084),pommel,.079,6);
      if(fine){
        R('brass',gold,blade(1.197,3.441,.083),blade(1.393,3.361,.083),.019,4);
        R('brass',gold,blade(1.393,3.361,.083),pommel,.019,4);
      }
    }
  }
  // Swallowtail colors hug the corner shields, well clear of either
  // entrance. The gathered folds are cut to the points of the fork.
  for(const [x,z] of cover){
    const n=far?4:low?10:24;
    const pos=(i,v)=>{const u=i/n-.5;
      return [x+u*1.116,2.494-(1.61+.806*Math.abs(u))*v,
        z+.217+(.033+.017*v)*cos(10*PI*u)];};
    for(let i=0;i<n;i++){
      const m=i===0||i===n-1?gold:i%4?paint:fire;
      Q('cloth',m,pos(i,.972),pos(i+1,.972),pos(i+1,0),pos(i,0));
      if(!far)Q('cloth',gold,pos(i,1),pos(i+1,1),pos(i+1,.972),pos(i,.972));
    }
    P.crest(x,1.799,z+.269,.79,chalk,ox);
    if(far)continue;
    R('brass',brass,[x-.664,2.508,z+.217],[x+.664,2.508,z+.217],.046,7);
    for(const j of S)plate('brass',gold,x+j*.608,2.507,z+.125,.059,.148,7);
    B('brass',gold,x,1.185,z+.237,.135,.135,.036,0,0,PI/4);
  }
  // Small armoured powder chests behind the shields. Caps, straps and the
  // inset elm panels stay within the cover rectangles above.
  for(const [x,z,w,d] of lockers){
    B('wood',timber,x,.39,z,w-.046,.78,d-.038);
    B('wood',dark,x,.753,z,w,.142,d);
    if(far)continue;
    for(const k of S){
      const u=x+k*.428;
      B('iron',iron,u,.395,z,.089,.784,d+.012);
      B('iron',iron,u,.807,z,.097,.034,d+.023);
      B('brass',brass,x,.669,z+k*.419,w-.031,.047,.018);
      for(const j of S){
        B('iron',iron,x+j*.592,.375,z+k*.302,.044,.726,.097);
        B('brass',brass,x+j*.602,.747,z+k*.293,.028,.082,.121);
      }
    }
    for(let i=0;i<5;i++)
      pane('wood',board[i],x,.126+i*.108,z-.409,.754,.104);
    if(fine){
      // A closed forged hasp visibly joins the existing lid and elm front.
      // The hardware stays on the face inside the original latch envelope;
      // nothing alters the lid height, climb support, or locker footprint.
      B('iron',iron,x,.683,z-.421,.074,.174,.024);
      R('iron',0x4b4140,[x-.051,.749,z-.432],[x+.051,.749,z-.432],.012,6);
      // Folded brass body and a continuous, solid bent shackle (no internal
      // caps), reusing the gallery's single masonry/metal material.
      B('brass',0x9f6e39,x,.536,z-.435,.132,.106,.034);
      const bend=(i,r,d)=>{
        if(i<0||i>5)return [x+(i<0?1:-1)*r,.579,z-d];
        const a=i*PI/5;
        return [x+r*Math.cos(a),.601+r*Math.sin(a),z-d];
      };
      for(let i=-1;i<6;i++){
        const a=bend(i,.047,.452),b=bend(i+1,.047,.452);
        const c=bend(i+1,.029,.452),d=bend(i,.029,.452);
        const A=bend(i,.047,.434),B0=bend(i+1,.047,.434);
        const C0=bend(i+1,.029,.434),D0=bend(i,.029,.434);
        Q('iron',0x4d4947,a,d,c,b);
        Q('iron',iron,A,B0,C0,D0);
        Q('iron',iron,a,b,B0,A);
        Q('iron',iron,d,D0,C0,c);
      }
      const tip=z-.453;
      plate('iron',tar,x,.545,tip,.012,.002,6);
      T('iron',tar,[x-.009,.504,tip],[x+.009,.504,tip],[x,.543,tip]);
    }else{
      B('brass',brass,x,.593,z-.424,.174,.184,.039);
      plate('iron',iron,x,.611,z-.454,.045,.047,7);
    }
    if(fine){
      // Producer's missing protective corner fittings; retain the newer
      // forged hasp/shackle above. No pieces project over the locker lid.
      for(const u of S){
        B('iron',iron,x+u*.537,.759,z-.417,.133,.13,.022);
        stud(x+u*.53,.758,z-.449);
        for(const j of S)B('iron',iron,x+u*.599,.437,z+j*.112,.042,.104,.056);
        R('brass',gold,[x+u*.619,.416,z-.109],[x+u*.619,.416,z+.109],.019,6);
      }
      for(const j of S)for(const y of [.14,.58,.768])stud(x+j*.433,y,z-.454);
    }
  }
  if(far)return;

  // Raised collar beam, diagonal braces and small watch bell under each
  // gable. These are overhead fittings, clear of the route past the lockers.
  for(const s of S){
    const x=4.363*s;
    B('wood',oak,x,3.248,ridge,.112,.146,2.743);
    for(const k of S){
      rafter('wood',oak,x,4.458,ridge+k*.11,3.247,ridge+k*1.181,.127,.131);
      B('brass',brass,x,3.27,ridge+k*1.156,.127,.181,.116);
    }
    const n=low?7:12;
    upright('brass',brass,x,2.894,ridge,.364,.027,6);
    upright('brass',gold,x,2.799,ridge,.143,.126,n,.061);
    upright('brass',brass,x,2.642,ridge,.159,.156,n,.124);
    upright('brass',gold,x,2.558,ridge,.088,.224,n,.159);
    upright('iron',iron,x,2.562,ridge,.015,.183,n);
    upright('brass',brass,x,2.477,ridge,.089,.042,6);
    if(fine)upright('brass',gold,x,2.471,ridge,.04,.064,7);
    // Loop the service line outside the face of the front brace.
    const u=3.836*s,z=front-.185;
    const at=t=>[u+.133*sin(t),1.663+.373*cos(t),z-.035*sin(2*t)];
    const count=low?8:16;
    for(let i=0;i<count;i++)R('rope',ash,at(i*tau/count),at((i+1)*tau/count),.032,4);
    R('iron',iron,[u,1.979,z+.076],[u,1.979,z-.085],.049,6);
    if(fine){
      R('rope',ash,[u,1.938,z],[u+.028,1.033,z-.035],.018,4);
      for(let j=0;j<3;j++)R('rope',timber,[u-.101,1.918+j*.035,z],[u+.101,1.918+j*.035,z],.025,5);
    }
  }
  // Port sighting kit, with a brass drawtube on a triangular cradle.
  {
    const x=-4.22,z=-5.71;
    const from=t=>[x+.101*t,1.163+.057*t,z+.582*t];
    for(const j of S){
      B('wood',dark,x,1.003,z+j*.161,.114,.358,.102);
      B('brass',brass,x,1.119,z+j*.161,.166,.108,.135);
    }
    R('brass',brass,from(-.594),from(.396),.089,low?7:12,.132);
    R('wood',dark,from(-.444),from(-.09),.096,8,.116);
    R('brass',gold,from(-.644),from(-.571),.086,8);
    R('glass',slate,from(-.655),from(-.642),.069,8);
    if(fine)for(let i=0;i<4;i++)R('brass',gold,from(.108*i),from(.108*i+.037),.119+i*.007,10);
    for(let i=0;i<3;i++){
      const u=x-.331+.029*i,v=.866+i*.074;
      R('cloth',linen,[u,v,z-.25],[u,v,z+.248],.055,7);
      R('rope',dark,[u,v,z-.066],[u,v,z-.023],.06,7);
    }
  }
  // Starboard chart, folded at the corners, beside the watch bell mallet.
  {
    const x=4.21,z=-5.739;
    B('cloth',linen,x,.839,z,.74,.028,.592,.114);
    for(const k of S){
      B('brass',brass,x+k*.333,.868,z-k*.29,.061,.041,.062);
      B('wood',dark,x+.344*k,.921,z-.028,.061,.19,.245);
    }
    upright('brass',brass,x-.094,.846,z-.121,.081,.138,low?8:14);
    upright('glass',slate,x-.094,.919,z-.121,.013,.109,low?8:14);
    B('brass',gold,x-.094,.94,z-.121,.149,.016,.021,-.65);
    R('wood',oak,[x-.151,.879,z+.163],[x+.236,.882,z+.204],.026,6);
    R('iron',iron,[x+.212,.89,z+.084],[x+.186,.886,z+.247],.054,7);
  }
  // Glazed lanterns are suspended over lockers and against the rear
  // supports, away from the firing windows and either movement corridor.
  for(const s of S)for(const a of S){
    if(low&&a<0)continue;
    const x=a===1?s*4.216:s*1.69,z=a===1?front-.586:rear+.369;
    const y=a===1?2.18:2.17;
    B('wood',dark,x,2.696,ridge+(a===1?1.311:-1.39),.128,.121,.781);
    upright('iron',iron,x,y+.316,z,2.712-(y+.316),.023,4);
    upright('brass',brass,x,y+.171,z,.162,.21,7,.063);
    upright('light',0xffb756,x,y-.204,z,.387,.121,7,.171);
    upright('brass',brass,x,y-.283,z,.095,.069,7,.159);
    if(fine){
      for(let j=0;j<7;j++){
        const u=j*tau/7;
        R('iron',iron,[x+.128*cos(u),y-.209,z+.128*sin(u)],[x+.192*cos(u),y+.188,z+.192*sin(u)],.012,4);
      }
      upright('iron',iron,x,y+.162,z,.041,.196,7);
      upright('iron',iron,x,y-.211,z,.028,.144,7);
    }
    P.lamp(x,y,z,a===1?1:.748);
  }
}
