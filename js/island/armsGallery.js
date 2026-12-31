// The two Hill Street workshops use the centers of their walkable rooms.
// All distances are in metres. The street is in the positive z direction.
const both=[-1,1];
// The counter bank stays on the doorway axis. Only the downhill rack
// gains bays when the shop extends to the casino.
const rearRack=(s,i)=>{
  const extra=i>0?-2*s.dx:0;
  return {x:s.dx+i*5.94+extra*.5,w:2.44+extra};
};
const desks=s=>s.id==='musket_shop'?both.map(i=>[s.dx+i*2.6,-2.583,3.7]):[[0,-2.423,4.5]];
export function armsProps(s){
  const gun=s.id==='musket_shop';
  return [
    ...desks(s).flatMap(([x,z,w])=>[[x,z,w,1.2],[x,z-.972,1.48,.74]]),
    ...(gun?[
      ...both.map(i=>{const {x,w}=rearRack(s,i);return [x,-3.495,w,.97];}),
      ...both.map(i=>[i*(s.w*.5-.93),.17,.84,5.55]),
      ...both.map(i=>[i*(s.w*.5-1.868),2.231,1.22,1.22]),
    ]:[
      [-3.145,-.07,1.53,2.55],[-3.46,2.37,.9,1.69],
      [3.49,0,.84,6.75],[2.63,1.21,.81,1.60]
    ])
  ];
}

export function armsGallery(P,s,{low=false,far=false}={}){
  const gun=s.id==='musket_shop',fine=!low&&!far;
  const B=P.box,Q=P.quad,T=P.tri,R=P.rod;
  const {sin,cos,PI}=Math, tau=PI*2;
  const oak=0x91502c,walnut=0x522813,tar=0x2b1e19,teak=0xbf7640;
  const brass=0xd19740,gilt=0xffdf92,copper=0xbf6631,steel=0xa3b6bc,burnish=0xe1edef;
  const iron=0x36424a,black=0x181c20,ash=0x515250,coal=0x302c2e;
  const red=0x8b2629,wine=0x431423,navy=0x15273d,blue=0x235368;
  const cloth=gun?blue:red,dark=gun?navy:wine,flame=0xffbf61;
  const X=s.w*.5-.5,Z=s.d*.5-.5;
  function front(k,c,x,y,z,w,h){
    Q(k,c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  }
  function mat(k,c,x,y,z,w,d){
    Q(k,c,[x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2]);
  }
  function rim(x,y,z,w,h,a,col){
    for(const i of both){
      front('brass',col,x+i*(w-a)*.5,y,z,a,h);
      front('brass',col,x,y+i*(h-a)*.5,z,w-2*a,a);
    }
  }
  function lamp(x,y,z){
    R('iron',black,[x,4.49,z],[x,y+.23,z],.021,5);
    R('brass',brass,[x,y+.178,z],[x,y+.314,z],.228,6,.065);
    R('light',flame,[x,y-.172,z],[x,y+.178,z],.15,6,.188);
    R('iron',black,[x,y-.26,z],[x,y-.172,z],.097,6,.185);
    if(fine)for(let j=0;j<6;j++){
      const a=j*PI/3;
      R('brass',brass,[x+sin(a)*.153,y-.20,z+cos(a)*.153],[x+sin(a)*.19,y+.207,z+cos(a)*.19],.012,4);
    }
    P.lamp(x,y,z,1.05);
  }
  // Local weapon profile with depth, for wall displays, racks and the
  // projecting street plaques. The paired bevels catch the light separately.
  function pose(x,y,z,size,tilt,yaw=0){
    const a=cos(tilt),b=sin(tilt),c=cos(yaw),d=sin(yaw);
    return (u,v,w=0)=>[x+size*((u*a+v*b)*c+w*d),y+size*(v*a-u*b),z+size*(w*c-(u*a+v*b)*d)];
  }
  function cutlass(x,y,z,size,tilt,detail=false,yaw=0){
    const p=pose(x,y,z,size,tilt,yaw);
    const curve=t=>.157*t*t*t;
    const blade=(t,i,w=0)=>p(curve(t)+i*(.041+.024*t),t*.993-.392,w);
    const count=detail?9:4;
    for(let j=0;j<count;j++){
      const a=j/count,b=(j+1)/count;
      Q('iron',steel,blade(a,-1),blade(a,0,.024),blade(b,0,.024),blade(b,-1));
      Q('iron',burnish,blade(a,0,.024),blade(a,1),blade(b,1),blade(b,0,.024));
      if(detail){
        Q('iron',iron,blade(a,-1),blade(b,-1),blade(b,1),blade(a,1));
        if(j>0&&j<count-1)Q('brass',brass,blade(a,-.63,.014),blade(a,-.48,.017),blade(b,-.48,.017),blade(b,-.63,.014));
      }
    }
    const tip=p(.285,.755);
    T('iron',steel,blade(1,-1),blade(1,0,.024),tip);
    T('iron',burnish,blade(1,0,.024),blade(1,1),tip);
    R('wood',walnut,p(0,-.711),p(0,-.421),size*.041,6);
    R('brass',gilt,p(-.173,-.398),p(.155,-.398),size*.032,5);
    R('brass',brass,p(0,-.746),p(0,-.696),size*.062,6,size*.044);
    let prev=p(-.124,-.396);
    for(let j=1;j<=4;j++){
      const t=j/4,next=p(-.123*(1-t)-.085*sin(t*PI),-.396-.331*t,.012*sin(t*PI));
      R('brass',brass,prev,next,size*.021,4);prev=next;
    }
    if(detail){
      for(let j=0;j<5;j++)R('brass',brass,p(-.039,-.46-j*.047,.025),p(.039,-.49-j*.047,.025),size*.009,4);
      R('brass',gilt,p(0,-.391,-.035),p(0,-.391,.045),size*.071,8);
      R('glass',cloth,p(0,-.391,.045),p(0,-.391,.068),size*.047,6,size*.025);
    }
  }
  function longarm(x,y,z,size,tilt,detail=false,yaw=0){
    const p=pose(x,y,z,size,tilt,yaw),r=size*.039;
    const bands=[[-.92,-.213,.012],[-.87,-.21,.014],[-.52,-.095,.015],[-.38,-.068,.018],[-.28,-.107,.012],[.5,-.032,.015]];
    for(let j=1;j<bands.length;j++){
      const [a,u,v]=bands[j-1],[b,l,h]=bands[j];
      const k=j===1?'brass':'wood',c=j===1?brass:oak;
      Q(k,c,p(u,a,.041),p(v,a,.041),p(h,b,.041),p(l,b,.041));
      Q(k,j===1?gilt:walnut,p(u,a,-.041),p(u,a,.041),p(l,b,.041),p(l,b,-.041));
      if(detail){
        Q(k,c,p(v,a,-.041),p(h,b,-.041),p(l,b,-.041),p(u,a,-.041));
        Q(k,c,p(v,a,.041),p(v,a,-.041),p(h,b,-.041),p(h,b,.041));
      }
    }
    R('iron',steel,p(.03,-.32),p(.03,.883),r,detail?8:5,r*.87);
    R('brass',brass,p(.03,.83),p(.03,.91),r*1.17,6);
    R('iron',black,p(.03,.91),p(.03,.913),r*.78,6);
    R('brass',gilt,p(-.037,-.365,.044),p(-.016,-.206,.044),r*.81,5);
    if(detail){
      for(const v of [-.12,.205,.460])R('brass',brass,p(0,v-.014),p(0,v+.014),r*1.93,8);
      R('iron',black,p(.028,-.32,.048),p(.116,-.389,.04),r*.42,5);
      R('brass',brass,p(.116,-.389,.04),p(.134,-.327,.04),r*.68,5);
      R('iron',iron,p(-.056,-.08),p(-.056,.74),r*.28,4);
      let prev=p(-.072,-.39);
      for(let j=1;j<6;j++){
        const v=-.39+j*.026, next=p(-.072-.07*sin(j*PI/5),v);
        R('brass',brass,prev,next,r*.28,4);prev=next;
      }
    }
  }
  function plaque(x,z){
    const w=gun?2.01:1.25,h=2.12,cy=1.767;
    B('wood',walnut,x,cy,z,w+.142,h+.125,.104);
    front('paint',dark,x,cy,z+.054,w,h);
    rim(x,cy,z+.06,w-.034,h-.032,.04,brass);
    if(fine){
      rim(x,cy,z+.063,w-.163,h-.177,.014,gilt);
      for(const i of both){
        B('wood',oak,x,cy+i*(h*.5+.059),z,w+.221,.063,.197);
        B('brass',brass,x,cy+i*(h*.5+.09),z+.05,w+.244,.027,.136);
        B('wood',walnut,x+i*(w*.5+.051),cy,z+.053,.076,h+.062,.125);
        for(const j of both){
          const u=x+i*(w/2-.108),v=cy+j*.974;
          T('brass',brass,[u,v,z+.068],[u-i*.204,v,z+.068],[u,v-j*.181,z+.068]);
        }
      }
    }
    for(const i of both){
      const f=gun?longarm:cutlass;
      f(x,cy-.03,z+.158+i*.053,gun?1.1:1.05,i*(gun?.702:.482),fine);
      if(fine)for(const j of both)B('brass',brass,x+i*(w/2-.14),cy+j*.931,z+.084,.093,.093,.038,0,0,PI/4);
    }
    R('brass',brass,[x,cy,z+.203],[x,cy,z+.277],.269,12);
    P.crest(x,cy,z+.284,.464,gilt,dark);
  }
  if(far){
    for(const [x,z,w] of desks(s))B('wood',walnut,x,.51,z,w,1.02,1.2);
    return;
  }
  for(const i of both)plaque((gun?s.dx/2:0)+i*(s.w+s.door)/4,Z+.575);

  // The counters use the original footprints. Raised oak boards behind
  // them put the shopkeepers at a comfortable working height.
  function counter(x,z,w){
    const f=z+.576;
    B('wood',walnut,x,.47,z,w-.094,.931,1.116);
    B('wood',tar,x,.09,z,w-.04,.154,1.162);
    B('wood',oak,x,.97,z,w,.126,1.2);
    B('brass',brass,x,.927,f+.023,w-.009,.033,.027);
    B('wood',oak,x,.142,z-.972,1.48,.236,.74);
    for(const side of both){
      B('wood',teak,x+side*(w/2-.103),.536,f,.107,.757,.092);
      if(fine)B('brass',brass,x+side*(w/2-.103),.536,f+.053,.022,.685,.025);
    }
    for(let i=-1;i<=1;i++){
      const a=(w-.378)/3,cx=x+i*a;
      front('paint',dark,cx,.531,f,a-.057,.626);
      front('paint',cloth,cx,.531,f+.004,a-.189,.487);
      rim(cx,.531,f+.01,a-.109,.563,.026,brass);
      if(i){
        B('brass',brass,cx,.53,f+.032,.216,.216,.033,0,0,PI/4);
        B('paint',dark,cx,.53,f+.049,.142,.142,.028,0,0,PI/4);
      }else{
        R('brass',brass,[cx,.53,f+.018],[cx,.53,f+.034],.262,14);
        P.crest(cx,.53,f+.04,.472,gilt,dark);
      }
    }
    mat('velvet',dark,x,1.038,z+.045,w-.51,.768);
    for(const i of both)mat('brass',brass,x,1.041,z+.045+i*.35,w-.58,.023);
    const side=x>0?1:-1,pl=x+side*(w/2-.34);
    R('brass',brass,[pl,1.035,z],[pl,1.165,z],.143,7,.094);
    R('light',flame,[pl,1.165,z],[pl,1.418,z],.083,7,.118);
    R('iron',iron,[pl,1.418,z],[pl,1.503,z],.142,7,.031);
    P.lamp(pl,1.276,z,.57);
    // Swordsmith's whetstone and oil tray, kept on the customer
    // side of the lamp and clear of the sample and invoice.
    if(!low&&!gun){
      const tx=x+side*(w/2-.42),tz=z+.312;
      B('wood',tar,tx,1.063,tz,.718,.058,.237);
      for(const k of both)B('brass',brass,tx,1.106,tz+.104*k,.736,.055,.024);
      B('iron',ash,tx-.103,1.139,tz,.381,.088,.136);
      R('glass',0x32464b,[tx+.197,1.093,tz],[tx+.197,1.261,tz],.078,8,.067);
      R('brass',brass,[tx+.197,1.261,tz],[tx+.197,1.34,tz],.043,7,.026);
    }
    // A small raised display stand with one specimen in profile. Leave
    // the space for the customer directly across from the keeper open.
    const u=x-side*(w/2-.824);
    B('wood',teak,u,1.083,z,1.414,.084,.345);
    for(const i of both){
      B('brass',brass,u+i*.369,1.208,z,.034,.184,.068);
      B('brass',gilt,u+i*.369,1.285,z,.034,.034,.202);
      if(fine)for(const j of both)B('brass',brass,u+i*.369,1.32,z+j*.094,.036,.09,.024);
    }
    (gun&&x<0?longarm:gun?scope:cutlass)(u,1.331,z,gun?.725:.89,PI/2,fine);
    if(fine){
      const a=x+side*.753;
      mat('cloth',0xe5c28e,a,1.052,z,.57,.633);
      for(let j=0;j<9;j++)mat('iron',walnut,a-.054+.02*(j%4),1.054,z-.18+.051*j,.362+.036*(j%3),.009);
      R('wood',walnut,[a-.166,1.075,z+.147],[a+.139,1.075,z-.185],.011,5);
    }
    const label=gun?(x<0?'MUSKETS':'UPGRADES'):'SWORDS';
    const y=gun?2.99:2.694;
    B('wood',tar,x,y,-Z+.129,2.988,.718,.101);
    B('brass',brass,x,y,-Z+.19,2.85,.609,.026);
    P.sign(label,x,y,-Z+.217,2.78,.552,gilt,dark);
  }
  function scope(x,y,z){
    for(let j=0;j<3;j++){
      const a=x-.642+.398*j;
      R('brass',j===1?copper:brass,[a,y,z],[a+.398,y,z],.072+j*.012,8);
      R('iron',iron,[a,y,z],[a+.042,y,z],.084+j*.012,8);
    }
    R('brass',brass,[x+.55,y,z],[x+.627,y,z],.116,9);
    R('glass',blue,[x+.627,y,z],[x+.631,y,z],.094,9);
  }

  for(const [x,z,w] of desks(s))counter(x,z,w);
  // Beam grid and knee braces at the spring line.
  for(const z of [-3.28,-.55,2.28]){
    B('wood',walnut,0,4.53,z,2*X,.291,.21);
    if(fine)B('brass',brass,0,4.381,z,2*X,.026,.054);
    for(const i of both){
      B('wood',oak,i*(X-.574),4.036,z,.149,1.498,.169,0,0,i*.804);
      B('brass',brass,i*(X-.172),3.649,z,.111,.143,.19,0,0,i*.804);
    }
  }
  for(const i of both){
    const x=i*(gun?4.46:2.28);
    B('wood',walnut,x,4.618,0,.257,.16,2*Z);
    lamp(x,3.41,-.55);
    lamp(x,3.282,2.28);
  }
  B('wood',walnut,0,4.629,0,.184,.132,2*Z);
  const aisle=gun?s.dx:0,rug=gun?3.225:2.626;
  mat('velvet',dark,aisle,.055,1.14,rug,4.68);
  mat('velvet',cloth,aisle,.058,1.14,rug-.169,4.507);
  for(const i of both){
    mat('cloth',brass,aisle+i*(rug*.5-.161),.061,1.14,.032,4.451);
    mat('cloth',brass,aisle,.061,1.14+i*2.207,rug-.36,.025);
    if(fine)for(let j=-7;j<=7;j++){
      const u=aisle+i*(rug*.5-.273),v=1.14+j*.267;
      Q('cloth',gilt,[u-.044,.062,v],[u,.062,v+.081],[u+.044,.062,v],[u,.062,v-.081]);
    }
  }
  function weaponCase(x,y,z,w,h){
    B('wood',walnut,x,y,z,w,h,.142);
    front('velvet',dark,x,y,z+.074,w-.103,h-.125);
    rim(x,y,z+.077,w-.15,h-.156,.021,brass);
    for(const side of both)B('wood',oak,x,y+side*(h/2-.058),z+.032,w+.04,.092,.181);
  }
  if(gun)gunroom();
  else forge();

  // Turned staves and rolled hoops. These kegs form a paired foreground
  // landmark next to the tall side cabinets in the gunmaker's hall.
  function keg(x,z,h,r){
    const n=fine?16:8;
    const p=(i,y,rad)=>[x+sin(i*tau/n)*r*rad,.01+y*h,z+cos(i*tau/n)*r*rad];
    for(let j=0;j<n;j++){
      const wood=[oak,walnut,teak,oak,0x793e25][j%5];
      Q('wood',wood,p(j,0,.82),p(j+1,0,.82),p(j+1,.5,1),p(j,.5,1));
      Q('wood',wood,p(j,.5,1),p(j+1,.5,1),p(j+1,1,.82),p(j,1,.82));
      T('wood',teak,p(j,1,.82),p(j+1,1,.82),[x,.01+h,z]);
      for(const a of fine?[.09,.34,.66,.91]:[.09,.91]){
        const rad=y=>1.029-.36*Math.abs(y-.5);
        Q('iron',iron,p(j,a-.026,rad(a-.026)),p(j+1,a-.026,rad(a-.026)),p(j+1,a+.026,rad(a+.026)),p(j,a+.026,rad(a+.026)));
      }
    }
    R('brass',brass,[x,.01+h,z],[x,.039+h,z],.068,7);
    R('brass',brass,[x,.52*h,z+r*.939],[x,.52*h,z+r*1.037],.17,10);
    P.crest(x,.52*h,z+r*1.05,.294,dark,gilt);
  }
  function gunroom(){
    // Three recessed cases frame the two service signs. The central bay has
    // crossed flintlocks on a linen-backed roundel with a gilt skull boss.
    const z=-Z+.10;
    for(const i of both){
      B('wood',walnut,s.dx+i*4.436,2.171,z,.228,4.32,.189);
      B('wood',oak,s.dx+i*.903,2.171,z,.205,4.32,.189);
      B('wood',oak,s.dx+i*2.61,4.097,z,3.301,.277,.235);
      B('wood',teak,s.dx+i*2.61,3.918,z+.035,3.411,.115,.267);
      B('wood',walnut,s.dx+i*2.61,1.32,z-.054,3.316,2.568,.094);
      front('paint',navy,s.dx+i*2.61,1.74,z+.005,3.031,1.47);
      if(fine)for(let j=-5;j<=5;j++){
        const u=s.dx+i*2.61+.26*j;
        B('wood',teak,u,.49,z+.066,.239,.845,.044);
        B('brass',brass,u,3.672,z+.02,.087,.28,.053,0,0,PI*.19);
      }
    }
    weaponCase(s.dx,2.31,z,1.725,3.75);
    for(const i of both)longarm(s.dx,2.399,z+.212+i*.059,1.398,i*.479,fine);
    R('brass',brass,[s.dx,2.31,z+.268],[s.dx,2.31,z+.382],.444,fine?32:12);
    P.crest(s.dx,2.31,z+.394,.798,gilt,navy);
    for(const i of both){
      const {x,w}=rearRack(s,i),leaves=Math.round(w/1.12),pitch=(w-.208)/leaves;
      weaponCase(x,2.733,z,w+.049,2.72);
      B('wood',walnut,x,.643,-3.488,w-.075,1.241,.941);
      B('wood',teak,x,1.222,-3.476,w,.126,.965);
      for(let j=0;j<leaves;j++){
        const center=x+(j-(leaves-1)*.5)*pitch;
        const handle=center+(j%2?-1:1)*(pitch*.5-.197);
        B('wood',oak,center,.653,-3.004,pitch-.055,.92,.041);
        rim(center,.653,-2.975,pitch-.116,.848,.017,brass);
        R('brass',brass,[handle,.746,-2.998],[handle,.746,-2.923],.045,6);
      }
      for(const y of [1.881,3.213]){
        B('wood',oak,x,y,z+.198,w-.075,.125,.205);
        B('brass',brass,x,y+.045,z+.29,w-.067,.038,.084);
      }
      const count=Math.round((w-.736)/.426)+1;
      for(let j=0;j<count;j++){
        const u=x+(j/(count-1)-.5)*(w-.736);
        longarm(u,2.621,z+.315,1.044,-i*.079,fine&&j%2===0);
        if(fine)for(const y of [1.844,3.19])B('brass',brass,u+.112,y,z+.318,.032,.119,.163);
      }
    }
    // Brass-pinned drawers and a second line of arms facing the center aisle.
    for(const i of both){
      const x=(X-.43)*i,n=fine?4:3;
      B('wood',walnut,x,.516,.17,.804,1.012,5.487);
      B('wood',teak,x,1.032,.17,.847,.115,5.55);
      B('wood',tar,x-i*.286,.09,.17,.237,.138,5.541);
      for(let j=-n;j<=n;j++){
        const pitch=5.344/(n*2+1),z=.17+j*pitch;
        for(let k=0;k<(fine?3:1);k++){
          const y=fine?.294+k*.255:.554;
          B('wood',j%2===0?oak:0x824429,x-.409*i,y,z,.034,fine?.237:.74,pitch-.033);
          R('brass',brass,[x-.419*i,y,z],[x-.457*i,y,z],.039,5);
        }
      }
      for(const j of [-1,1]){
        const z=.17+j*1.35;
        B('wood',walnut,(X-.086)*i,2.72,z,.141,2.88,2.61);
        B('velvet',navy,(X-.175)*i,2.72,z,.046,2.653,2.372);
        for(const k of both){
          B('wood',teak,(X-.158)*i,2.72,z+k*1.234,.229,2.773,.102);
          B('brass',brass,(X-.16)*i,2.72+k*1.338,z,.242,.038,2.438);
        }
        const m=fine?3:2;
        for(let u=0;u<m;u++){
          const y=2.72+(u-(m-1)*.5)*.695;
          longarm((X-.293)*i,y,z,1.082,1.445,false,-i*PI*.5);
          if(fine)for(const k of both)B('brass',brass,(X-.275)*i,y-.062,z+k*.538,.17,.068,.067);
        }
      }
      keg(i*(X-1.368),2.231,.965,.424);
      if(fine){
        // Ledger, trays, flasks and mixed metal fittings on both benches.
        for(let j=0;j<3;j++){
          const tz=.193+j*.839;
          B('wood',oak,x,1.123,tz,.59,.073,.642);
          for(const k of both){
            B('wood',teak,x+.277*k,1.18,tz,.049,.124,.642);
            B('wood',teak,x,1.18,tz+.307*k,.522,.124,.039);
          }
          for(const k of both)for(const h of both){
            const ax=x+k*.106,az=tz+h*.139,y=1.27+.046*((j+(k===h?1:0))%3);
            R(j===1?'copper':'brass',j===1?copper:brass,[ax,1.157,az],[ax,y,az],.077,6,.065);
            R('iron',iron,[ax,y,az],[ax,y+.058,az],.045,6);
          }
        }
      }
    }
    if(fine)for(const x of [-6.094,6.094])lamp(x,3.73,2.28);
  }

  function forge(){
    // The swordsmith has a lined, ember-lit forge, a rough stone apron
    // and a beaten metal hood. Keep the fire under the flue at both LODs.
    const fx=-3.146,fz=-.07;
    B('stone',ash,fx,.421,fz,1.493,.817,2.521);
    B('iron',black,fx,.862,fz,1.526,.136,2.545);
    B('brick',0x5d2f1d,-3.768,1.755,fz,.244,1.795,2.41);
    B('iron',iron,fx,2.728,fz,1.534,.192,2.538);
    for(const i of both){
      const z=fz+i*1.104;
      B('brick',0x894833,fx,1.770,z,1.475,1.687,.278);
      for(let j=0;j<(fine?7:3);j++){
        const pitch=1.671/(fine?7:3);
        B('brick',[0xa25a36,0x7b412b,0x97432b][j%3],-2.448,.931+pitch*(j+.5),z,.18,pitch-.023,.302);
      }
      B('brass',copper,fx,2.75,z+i*.178,1.493,.074,.027);
    }
    const lowRing=[[-3.89,-1.33],[-2.39,-1.33],[-2.39,1.19],[-3.89,1.19]];
    const highRing=[[-3.89,-.47],[-3.07,-.47],[-3.07,.33],[-3.89,.33]];
    for(let j=0;j<4;j++){
      const pt=(array,i,y)=>[array[i%4][0],y,array[i%4][1]];
      Q('iron',j===1?0x505152:iron,pt(lowRing,j,2.824),pt(highRing,j,3.816),pt(highRing,j+1,3.816),pt(lowRing,j+1,2.824));
      if(fine)R('copper',copper,pt(lowRing,j,2.821),pt(highRing,j,3.816),.029,5);
    }
    B('iron',black,-3.48,4.217,fz,.826,.802,.809);
    for(const y of [3.826,4.284,4.558])B('copper',copper,-3.48,y,fz,.864,.077,.848);
    B('light',0xe74411,-3.13,.947,fz,.932,.06,1.865);
    for(let j=0;j<(fine?33:15);j++){
      const a=j*2.39996,t=Math.sqrt((j+.5)/(fine?33:15));
      const x=fx+.44*t*cos(a),z=fz+.89*t*sin(a);
      B(j%4===0?'light':'iron',j%4===0?0xff8216:j%2?coal:ash,x,.989,z,.19,.147,.177,a,.21,.32);
    }
    for(let j=-4;j<=4;j++){
      const z=fz+j*.187,x=fx+.141*sin(j*8),h=.369+.351*Math.abs(sin(j*4.752+.21));
      const v=[x+.135,h+1.02,z-.043],a=[x-.151,1.03,z],b=[x,1.03,z+.124],c=[x+.113,1.03,z],d=[x,1.03,z-.127];
      T('light',0xe7420a,a,b,v);T('light',0xffbe31,b,c,v);T('light',0xfb8110,c,d,v);T('light',0xff5315,d,a,v);
      if(fine)T('light',0xffdc70,[x+.153,1.02,z-.102],[x+.135,1.31,z+.11],[x+.179,1.396,z]);
    }
    P.lamp(-2.714,1.367,fz,1.584);
    for(const i of both){
      P.lamp(-2.826,1.264,fz+i*.64,.982);
      R('iron',black,[-3.425,1.19,fz+i*.24],[-2.438,1.201,fz+i*.239],.028,5);
      R('light',0xff8a42,[-3.366,1.21,fz+i*.244],[-2.997,1.21,fz+i*.244],.034,5);
    }
    // Hand-bound water tub and hoops under the hood's front cheek.
    const tub=[-3.45,2.298];
    R('wood',oak,[tub[0],.019,tub[1]],[tub[0],.817,tub[1]],.368,12,.444);
    R('glass',0x346172,[tub[0],.82,tub[1]],[tub[0],.829,tub[1]],.394,12);
    for(const y of [.162,.636,.778])R('iron',black,[tub[0],y,tub[1]],[tub[0],y+.059,tub[1]],.394+y*.08,12);
    // A tapered anvil, with a distinct horn and hardy hole, set on a stump.
    const ax=2.63,az=1.21;
    R('wood',walnut,[ax,.024,az],[ax,.656,az],.392,11,.342);
    for(const y of [.075,.537])R('iron',iron,[ax,y,az],[ax,y+.065,az],.405-y*.068,11);
    B('iron',iron,ax,.716,az,.537,.134,.782);
    B('iron',ash,ax,.883,az,.358,.259,.406);
    B('iron',iron,ax,1.058,az,.397,.163,.828);
    B('iron',steel,ax,1.149,az,.397,.034,.827);
    R('iron',iron,[ax,1.038,az+.373],[ax,1.117,az+.798],.124,9,.011);
    B('iron',black,ax,1.168,az-.278,.093,.007,.093);
    R('wood',teak,[ax-.052,1.275,az-.055],[ax-.43,1.192,az+.441],.032,7);
    B('iron',iron,ax-.053,1.265,az-.058,.389,.198,.181,-.69);
    // Sale displays. Broad, stepped cabinets at the side, and a fan of
    // ceremonial sabres framing the backplate over the smith's head.
    const z=-Z+.099;
    weaponCase(0,3.008,z,4.222,2.663);
    for(const i of both){
      B('wood',oak,i*2.123,2.129,z,.171,4.198,.181);
      for(let j=0;j<3;j++){
        const x=i*(1.652-.133*j),y=3.574-.218*j;
        cutlass(x,y,z+.122+.066*j,.844,i*(.252+j*.066),fine);
      }
    }
    R('brass',brass,[0,3.734,z+.113],[0,3.734,z+.221],.505,fine?24:14);
    P.crest(0,3.734,z+.228,.91,gilt,wine);
    for(const i of both){
      B('wood',walnut,i*2.938,2.115,-Z+.057,1.256,4.165,.111);
      front('velvet',wine,i*2.938,2.172,-Z+.117,1.151,3.789);
      rim(i*2.938,2.172,-Z+.121,1.048,3.718,.035,brass);
      for(const j of both)cutlass(i*2.943,2.18+j*.815,-Z+.228,1.018,-i*.241,fine);
    }
    const mx=3.496;
    B('wood',walnut,mx,.574,0,.808,1.104,6.659);
    B('wood',oak,mx,1.156,0,.847,.131,6.749);
    for(let j=-4;j<=4;j++){
      B('wood',oak,mx-.407,.593,j*.717,.04,.91,.657);
      R('brass',brass,[mx-.42,.707,j*.717],[mx-.497,.707,j*.717],.059,6);
    }
    for(let j=-1;j<=1;j++){
      const v=j*2.19;
      B('wood',walnut,3.837,2.786,v,.132,2.936,2.091);
      B('velvet',wine,3.745,2.786,v,.062,2.748,1.896);
      for(const i of both){
        B('wood',teak,3.753,2.786,v+i*.976,.243,2.867,.084);
        B('brass',brass,3.753,2.786+i*1.389,v,.243,.035,2.071);
      }
      for(let k=-1;k<=1;k++){
        const u=v+k*.572;
        cutlass(3.573,2.782,u,1.139,.142,fine&&k===0,-PI/2);
        for(const height of [2.233,3.125])R('brass',brass,[3.826,height,u],[3.542,height,u],.029,5);
      }
    }
    // Foot-treadle wheel and crank. The near bronze hub covers the end
    // of a spindle running through both triangular mahogany supports.
    const wx=3.52,wy=1.818,wz=-.623;
    const wn=fine?24:12;
    R('stone',0xb59978,[wx-.119,wy,wz],[wx+.122,wy,wz],.451,wn);
    R('stone',0x927257,[wx-.136,wy,wz],[wx-.116,wy,wz],.41,wn);
    for(const k of both){
      const x=wx+k*.173;
      for(const j of both)R('wood',oak,[x,1.212,wz+j*.32],[x,wy,wz],.052,5);
      R('brass',brass,[x-.049,wy,wz],[x+.049,wy,wz],.106,8);
      if(fine)R('brass',gilt,[x-.051,wy,wz],[x+.051,wy,wz],.057,8);
    }
    R('iron',iron,[wx-.271,wy,wz],[wx+.267,wy,wz],.031,6);
    R('iron',black,[wx-.259,wy,wz],[wx-.259,wy-.184,wz-.11],.026,6);
    R('wood',walnut,[wx-.259,wy-.184,wz-.11],[wx-.417,wy-.184,wz-.11],.038,6);

    // Blanks, tongs, wedges and an assortment of colored stones beside
    // the armorer's bench. They remain inside the cabinet footprint.
    if(fine){
      for(let j=0;j<6;j++){
        const x=3.281+(j%3)*.169,y=1.265+(j>2?.106:0);
        B('iron',j%2===0?steel:ash,x,y,-1.806,.139,.106,.429);
        if(j>=3)continue;
        R('wood',teak,[x,1.24,1.537],[x,1.243,2.238],.026,6);
        B('iron',ash,x,1.285,2.234,.142,.116,.097);
      }
      for(const i of both)R('iron',iron,[3.297,1.249,-.029+i*.034],[3.499,1.249,.281-i*.046],.017,5);
      for(let j=-1;j<=1;j++){
        R('brass',brass,[3.399,1.22,.588+j*.208],[3.399,1.279,.588+j*.208],.079,7);
        R('glass',[0x2d786e,0x742a2b,0x385893][j+1],[3.399,1.279,.588+j*.208],[3.399,1.344,.588+j*.208],.074,7,.033);
      }
    }
  }
}
