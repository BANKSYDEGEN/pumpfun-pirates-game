import {GILLY_CEILING} from './gillySite.js';
// Gilly's open-front tackle loft. +Z faces the landing. The dock module owns
// the finished floor and the five physical wall and post footprints.
const pair=[-1,1], {sin,cos,PI}=Math, tau=PI*2;
const tar=0x271c19, walnut=0x54311f, oak=0x96552a, honey=0xbe8048,
  navy=0x102d33, blue=0x114749, teal=0x196365, patina=0x3e8275,
  red=0xa03e2a, coral=0xca5432, paper=0xffe0a5, canvas=0xf0d2a0,
  iron=0x283136, brass=0xb77c36, gold=0xfac965, glass=0x39606a;
const shingles=[0xa44632,0xb84d31,0xb75a39,0x943827,0xa94b32,0xb24d36,0xb45738];
const wash=[0x135356,0x1d5d5b,0x1a6060,0x135458,0x125355,0x226869];

// Hand-carved blue marlin. The taper runs from the root of the bill to the
// caudal keel. The paired flanks meet along a dark spine and silver belly.
function billfish(P,low,far){
  // Set the trophy proud of the outer fascia, including its rostrum.
  const lift=([x,y,z])=>[x,y+.195,z+.217];
  const Q=(m,k,a,b,c,d)=>P.quad(m,k,lift(a),lift(b),lift(c),lift(d));
  const T=(m,k,a,b,c)=>P.tri(m,k,lift(a),lift(b),lift(c));
  const R=(m,k,a,b,...sizes)=>P.rod(m,k,lift(a),lift(b),...sizes);
  const fine=!low&&!far;
  const ink=0x0c283b, cobalt=0x155070, surf=0x24879a, ice=0x8bd4cb, pearl=0xf3e6bc;
  const section=[
    // x, curved center line, vertical and transverse radii
    [-1.95,7.49,.055,.045],[-1.77,7.463,.173,.126],[-1.557,7.455,.307,.237],
    [-1.31,7.476,.414,.316],[-1.02,7.53,.456,.357],[-.74,7.584,.473,.371],
    [-.42,7.615,.466,.367],[-.1,7.608,.449,.351],[.22,7.565,.399,.314],
    [.55,7.481,.34,.254],[.875,7.354,.261,.204],[1.134,7.241,.187,.15],
    [1.34,7.156,.124,.1],[1.56,7.103,.076,.069],[1.726,7.121,.091,.06]
  ];
  const profile=far?section.filter((_,i)=>!(i%2)):section;
  const colors=far?[ink,surf,pearl]:low?[ink,cobalt,surf,ice,pearl]:
    [ink,ink,cobalt,cobalt,surf,ice,pearl,pearl];
  const n=colors.length, z=4.642;
  const pt=([x,y,h,b],i,k)=>[x,y+cos(i*PI/n)*h,z+k*sin(i*PI/n)*b];
  for(const k of pair)for(let j=0;j<profile.length-1;j++){
    const a=profile[j],b=profile[j+1];
    for(let i=0;i<n;i++){
      const points=[pt(a,i,k),pt(a,i+1,k),pt(b,i+1,k),pt(b,i,k)];
      Q('fish',colors[i],...(k===1?points:points.reverse()));
    }
  }
  // Long rostrum and bottom jaw, separated at the mouth.
  R('fish',ink,[-1.89,7.516,z],[-3.136,7.59,z],.081,far?5:8,.008);
  if(!far){
    R('fish',paper,[-1.647,7.342,z],[-2.166,7.443,z],.081,6,.009);
    R('iron',ink,[-1.936,7.462,z+.053],[-1.622,7.392,z+.208],.017,4);
    for(const [offset,r,c] of [[.226,.114,ink],[.269,.085,gold],[.289,.06,ink]])
      R('glass',c,[-1.532,7.533,z+offset-.052],[-1.532,7.533,z+offset],r,low?8:15);
    if(fine)R('glass',paper,[-1.55,7.555,z+.286],[-1.55,7.555,z+.299],.017,6);
  }
  // Sweep each fin from root to cut edge. Ribs follow the visible taper.
  function fin(strip,edge=surf,vein=ice){
    for(let i=1;i<strip.length;i++){
      const [a,b]=strip[i-1],[c,d]=strip[i];
      Q('fish',i%3===1?ink:cobalt,a,c,d,b);
      if(!far)R('fish',edge,b,d,.019,4);
      if(fine)R('fish',vein,[a[0],a[1],a[2]+.007],[b[0],b[1],b[2]+.007],.009,3);
    }
  }
  const blade=(x,y,u,v,t=z)=>[[x,y,t],[u,v,t+.036]];
  fin([blade(-1.03,7.903,-1.06,8.05),blade(-.891,7.946,-.903,8.437),
    blade(-.669,7.98,-.579,8.773),blade(-.48,8.02,-.374,8.807),
    blade(-.27,8.02,-.23,8.529),blade(-.021,7.991,-.009,8.392),
    blade(.21,7.9,.24,8.322),blade(.49,7.746,.557,8.107),
    blade(.748,7.545,.849,7.81),blade(.941,7.46,1.09,7.484)]);
  fin([blade(1.72,7.118,1.59,7.142),blade(1.93,7.325,1.739,7.387),
    blade(2.116,7.559,1.932,7.61),blade(2.296,7.763,2.196,7.806),
    blade(2.473,7.905,2.503,7.949)]);
  fin([blade(1.72,7.117,1.59,7.095),blade(1.954,6.935,1.733,6.862),
    blade(2.132,6.729,1.953,6.657),blade(2.263,6.605,2.141,6.528),
    blade(2.381,6.506,2.37,6.466)]);
  fin([blade(-1.198,7.375,-1.136,7.236,z+.302),blade(-.997,7.421,-.596,6.902,z+.367),
    blade(-.706,7.314,-.167,6.792,z+.403),blade(-.36,7.165,.043,6.751,z+.42),
    blade(.22,6.804,.267,6.768,z+.41)],ice,surf);
  if(!far){
    T('fish',cobalt,[.469,7.226,z],[1.057,6.821,z+.074],[.925,7.116,z]);
    T('fish',cobalt,[1.013,7.33,z],[1.349,7.55,z+.05],[1.245,7.193,z]);
    R('fish',ink,[-1.226,7.776,z+.24],[-1.338,7.51,z+.323],.023,5);
    R('fish',ink,[-1.338,7.51,z+.323],[-1.229,7.19,z+.224],.021,5);
    for(let j=4;j<12;j++){
      const [x,y,h,b]=section[j];
      const a=[x+.03,y+h*.83,z+b*.555+.014],v=[x-.036,y+h*.455,z+b*.9+.016],
        d=[x+.029,y-h*.028,z+b+.018];
      T('fish',j%2?ice:surf,a,v,[v[0]+.072,v[1],v[2]]);
      T('fish',j%2?ice:surf,v,d,[v[0]+.072,v[1],v[2]]);
      if(fine)for(let i=1;i<=4;i++){
        const u=x+.093,v0=y-h*(.118+i*.085)-.012,t=z+b*Math.sqrt(1-(.14+i*.086)**2)+.026;
        T('fish',pearl,[u-.019,v0,t],[u+.01,v0-.024,t],[u+.034,v0+.007,t]);
      }
    }
  }
}

export function gillyHouse(P,{low=false,far=false}={}){
  const B=P.box,R=P.rod,Q=P.quad,T=P.tri, fine=!far&&!low;
  const flat=(k,c,x,y,z,w,h)=>Q(k,c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  const side=(k,c,s,x,y,z,w,h)=>Q(k,c,[s*x,y-h/2,z+s*w/2],[s*x,y-h/2,z-s*w/2],
    [s*x,y+h/2,z-s*w/2],[s*x,y+h/2,z+s*w/2]);
  const post=(k,c,x,y,z,h,r,n,end=r)=>R(k,c,[x,y,z],[x,y+h,z],r,n,end);
  const disk=(k,c,x,y,z,r,t,n)=>R(k,c,[x,y,z],[x,y,z+t],r,n);
  const batten=(k,c,x1,y1,x2,y2,z,h,d)=>B(k,c,(x1+x2)/2,(y1+y2)/2,z,Math.hypot(x2-x1,y2-y1),h,d,0,0,Math.atan2(y2-y1,x2-x1));
  // Weatherboard shell. All three inside wall faces stay clear for the
  // counter and racks, up to the underside of the ceiling at 4.3 m.
  B('wood',oak,0,2.972,-3.85,9.68,5.944,.3);
  const ceil=GILLY_CEILING;
  B('wood',walnut,0,ceil.y,ceil.z,ceil.w,ceil.h,ceil.d);
  B('wood',walnut,0,4.477,3.82,10.272,.354,.342);
  B('paint',blue,0,5.292,3.824,9.684,1.504,.302);
  for(const s of pair){
    B('wood',honey,4.99*s,2.992,-.17,.3,5.984,7.66);
    T('paint',blue,[-5.14*s,5.933,s*3.949],[5.14*s,5.933,s*3.949],[0,9.64,s*3.949]);
    if(!far){
      B('wood',oak,0,4.379,s*1.38,9.708,.157,.179);
      // Individual courses terminate at the rake under the barge boards.
      for(let j=0;j<14;j++){
        const y=6.009+j*.249,width=10.29*(9.65-y-.115)/3.70;
        if(width>.1)flat('paint',wash[(j*5)%wash.length],0,y,s*4.014,width,.242);
      }
      B('wood',walnut,s*4.979,2.994,-3.862,.34,5.995,.303);
      B('paint',navy,0,5.887,s*4.034,10.42,.291,.214);
      B('wood',honey,0,6.038,s*4.014,10.47,.056,.267);
    }
  }
  // Three posts only. Their shoes, bands and stops share the same footprints.
  for(const x of [-4.95,-.37,4.95]){
    const width=x===-.37?.24:.32;
    B('wood',oak,x,2.217,3.82,width,4.434,width);
    if(far)continue;
    B('paint',blue,x,1.932,3.82,width+.014,3.345,width+.014);
    B('iron',iron,x,.143,3.82,width+.055,.286,width+.055);
    for(const [y,w,h,c] of [[.287,.071,.059,brass],[.376,.041,.042,brass],[3.683,.045,.036,brass],
      [3.794,.049,.085,brass],[4.124,.119,.231,walnut],[4.263,.21,.085,honey]])
      B(c===brass?'brass':'wood',c,x,y,3.82,width+w,h,width+w);
    if(fine)for(const y of [.145,.221,3.967,4.112])for(const s of pair)
      disk('brass',gold,x+s*width*.28,y,3.82+width*.5+.02,.026,.047,6);
    for(const s of pair){
      if(x*s>1)continue;
      batten('wood',walnut,x+s*.047,3.452,x+s*.984,4.364,3.819,.16,.168);
      if(fine)batten('wood',oak,x+s*.057,3.537,x+s*.792,4.355,3.916,.061,.047);
    }
  }
  // Exposure changes from the dark, protected soffit to terracotta lifted
  // at the nose of each shingle. Board joints are staggered course to course.
  const slope=.71875, y0=9.732, X=5.749, Z=4.58;
  const at=(s,u,z,d=0)=>[s*u,y0-u*slope+d,z];
  for(const s of pair){
    const a=at(s,0,Z),b=at(s,X,Z),c=at(s,X,-Z),d=at(s,0,-Z);
    Q('tile',red,...(s>0?[a,b,c,d]:[d,c,b,a]));
    Q('wood',walnut,at(s,0,Z,-.092),at(s,X,Z,-.092),at(s,X,-Z,-.092),at(s,0,-Z,-.092));
    B('wood',walnut,s*X,y0-X*slope-.176,0,.161,.282,2*Z+.148);
    for(const j of pair){
      batten('wood',navy,0,y0-.152,s*X,y0-X*slope-.152,j*Z,.303,.225);
      if(!far)batten('wood',canvas,0,y0-.062,s*X,y0-X*slope-.062,j*(Z+.13),.067,.052);
    }
    if(far)continue;
    const courses=fine?18:13;
    for(let i=0;i<courses;i++){
      const u=i*X/courses,v=(i+1)*X/courses,count=fine?(i%2?21:20):1;
      for(let j=0;j<count;j++){
        const z=-Z+2*Z*j/count+.005,r=-Z+2*Z*(j+1)/count-.005;
        const col=shingles[(i*11+j*13+Math.abs(i+j)%4)%shingles.length];
        const l=at(s,u,r,.01),m=at(s,v,r,.063),n=at(s,v,z,.063),t=at(s,u,z,.01);
        Q('tile',col,...(s===1?[l,m,n,t]:[t,n,m,l]));
        Q('tile',red,m,at(s,v,r,.002),at(s,v,z,.002),n);
      }
    }
    for(let i=-5;i<=5;i++){
      const z=i*.855;
      B('wood',oak,s*5.449,5.49,z,.605,.165,.133,0,0,-s*.136);
      if(fine){
        B('wood',honey,s*5.633,5.417,z,.175,.17,.154);
        B('brass',brass,s*5.648,5.311,z,.147,.048,.138);
      }
    }
    B('copper',patina,s*(X+.068),y0-X*slope-.028,0,.153,.121,2*Z);
  }
  R('tile',coral,[0,y0,-Z-.107],[0,y0,Z+.107],.148,far?5:10);
  if(fine)for(let i=0;i<19;i++){
    const z=i*2*Z/19-Z;
    R('tile',shingles[i%7],[0,y0,z],[0,y0,z+.067],.169,8);
  }

  // Round, graduated metal bezel under a mounted fish. Index marks and
  // carved little sunbursts keep the rim legible between the fins.
  const haloY=7.703, seg=far?10:low?20:40;
  disk('brass',brass,0,haloY,3.967,1.377,.174,seg);
  disk('paint',navy,0,haloY,4.122,1.265,.051,seg);
  if(!far){
    const p=(a,r)=>[r*sin(a),haloY+r*cos(a),4.191];
    for(let i=0;i<seg;i++){
      const a=i*tau/seg,b=(i+1)*tau/seg;
      Q('brass',gold,p(a,1.205),p(a,1.236),p(b,1.236),p(b,1.205));
      Q('brass',brass,p(a,.734),p(a,.771),p(b,.771),p(b,.734));
      T('brass',i%5?brass:gold,p(a-.023,1.156),p(a+.023,1.156),p(a,i%5?1.041:.883));
    }
    for(let i=0;i<8;i++){
      const a=i*PI/4,r=i%2?.758:1.133;
      T('brass',gold,[0,haloY,4.192],p(a-.31,.307),p(a,r));
      T('brass',brass,[0,haloY,4.192],p(a,r),p(a+.31,.307));
    }
    for(const s of pair){
      disk('brass',brass,s*1.265,7.431,4.017,.067,.811,7);
      disk('brass',brass,s*.639,7.775,4.158,.079,.522,7);
    }
  }
  billfish(P,low,far);
  // Three-dimensional name panel and lower projecting enamel ribbon.
  B('wood',walnut,0,5.846,4.136,5.94,1.35,.253);
  B('paint',navy,0,4.967,4.209,4.531,.664,.229);
  P.sign('GILLY’S',0,5.873,4.277,5.537,1.119,paper,0x0c464b);
  P.sign('FISHING SUPPLY',0,4.978,4.337,4.399,.568,0xffde91,0x772c1a);
  for(const s of pair){
    const x=s*3.70;
    disk('wood',walnut,x,5.422,3.955,.741,.173,far?8:low?14:28);
    P.crest(x,5.422,4.149,1.399,gold,navy);
    if(far)continue;
    B('brass',gold,0,5.871+s*.604,4.253,5.743,.067,.097);
    B('wood',honey,0,5.897+s*.682,4.166,6.076,.087,.314);
    B('brass',brass,2.831*s,5.853,4.269,.073,1.217,.076);
    B('brass',brass,0,4.977+s*.318,4.282,4.605,.045,.119);
    B('brass',gold,s*2.222,4.961,4.296,.104,.471,.079);
    for(const j of pair){
      B('brass',gold,s*2.813,5.84+j*.599,4.276,.158,.158,.077,0,0,PI/4);
      B('wood',walnut,s*4.681,5.247+j*.152,4.108,.733,.143,.168);
    }
    if(fine)for(let i=0;i<18;i++){
      const a=i*PI/9;
      disk('brass',gold,x+.704*cos(a),5.422+.704*sin(a),4.122,.02,.025,5);
    }
  }

  // Laced raw canvas, scallops and piped valance. Alternate dyed strips
  // dip together in the middle and curl over the projecting round spar.
  const count=far?10:18;
  const sail=(i,t)=>{
    const a=i/count;
    return [(a-.5)*10.568,4.561-.418*t-.127*sin(t*PI)-.073*sin(a*PI),4.009+1.351*t];
  };
  for(let i=0;i<count;i++){
    const color=i%2?canvas:teal, slices=fine?6:far?1:3;
    for(let j=0;j<slices;j++){
      const v=j/slices,w=(j+1)/slices;
      Q('cloth',color,sail(i,v),sail(i,w),sail(i+1,w),sail(i+1,v));
    }
    const seam=(a,t)=>{const p=sail(a,1);p[1]-=t+.041;p[2]+=.019;return p;};
    const segs=far?1:low?3:6;
    for(let j=0;j<segs;j++){
      const a=j/segs,b=(j+1)/segs,h=t=>.169+.091*sin(PI*t);
      Q('cloth',color,seam(i+a,h(a)),seam(i+b,h(b)),sail(i+b,1),sail(i+a,1));
      if(!far)Q('cloth',gold,seam(i+a,h(a)+.024),seam(i+b,h(b)+.024),seam(i+b,h(b)),seam(i+a,h(a)));
    }
    if(fine)for(let j=0;j<slices;j++){
      const a=sail(i,j/slices),b=sail(i,(j+1)/slices);
      a[1]+=.008;b[1]+=.008;
      Q('rope',honey,a,b,[b[0]+.013,b[1],b[2]],[a[0]+.013,a[1],a[2]]);
    }
  }
  if(!far){
    R('wood',walnut,[-5.44,4.012,5.331],[5.44,4.012,5.331],.051,7);
    for(const s of pair){
      R('brass',brass,[s*5.213,4.012,5.331],[s*5.427,4.012,5.331],.084,7);
      R('wood',walnut,[s*4.96,3.216,3.894],[s*5.206,4.019,5.345],.061,7);
      R('rope',honey,[s*4.959,5.622,4.069],[s*5.283,4.018,5.371],.025,5);
      // Brass vent and cage lanterns. Keep the center and both bays open.
      const x=s*4.54,z=4.44;
      B('wood',oak,x,4.212,4.195,.112,.145,.808);
      post('iron',iron,x,3.461,z,.709,.021,5);
      post('brass',brass,x,3.309,z,.169,.236,7,.084);
      post('light',0xffb144,x,2.894,z,.418,.14,7,.195);
      post('brass',brass,x,2.796,z,.111,.084,7,.185);
      if(fine){
        post('iron',iron,x,2.898,z,.038,.17,8);
        post('iron',iron,x,3.282,z,.037,.215,8);
        for(let j=0;j<7;j++){
          const a=j*tau/7;
          R('iron',iron,[x+.147*sin(a),2.878,z+.147*cos(a)],[x+.206*sin(a),3.337,z+.206*cos(a)],.014,4);
        }
      }
      P.lamp(x,3.061,z,.97);
    }
  }
  // Side elevations face the pier and the forest. Twin shuttered lights
  // flank a carved life preserver with rope lashings and a skull medallion.
  for(const s of pair){
    const x=5.143*s;
    for(const j of pair){
      const z=j*2.39;
      B('wood',walnut,x,2.536,z,.189,2.212,1.577);
      side('window',glass,s,5.247,2.554,z,1.389,2.031);
      if(far)continue;
      B('wood',oak,5.246*s,2.554,z,.101,2.05,.071);
      for(const k of pair){
        B('wood',canvas,5.276*s,2.536+k*1.09,z,.248,.114,1.824);
        B('wood',walnut,5.225*s,2.536,z+k*.76,.16,2.077,.079);
        B('wood',oak,5.245*s,2.542+k*.363,z,.082,.055,1.415);
        const zz=z+k*1.055;
        B('paint',navy,x,2.528,zz,.143,2.165,.464);
        if(fine)for(let i=0;i<13;i++)B('paint',wash[(i*5)%6],5.228*s,1.639+i*.149,zz,.062,.12,.392,0,0,s*.366);
        else side('paint',teal,s,5.224,2.528,zz,.372,1.979);
        if(fine)for(const v of pair)B('iron',iron,s*5.289,2.516+.806*v,zz,.086,.074,.427);
      }
      // Shallow copper rain hood, tucked out of the walking lane.
      B('copper',patina,s*5.326,3.804,z,.596,.075,2.89,0,0,-s*.296);
      B('wood',walnut,s*5.566,3.686,z,.086,.117,2.921);
    }
    B('wood',walnut,s*5.167,4.552,0,.179,1.085,4.553);
    P.sign('GILLY’S',s*5.272,4.552,0,4.356,.902,paper,blue,s*PI/2);
    if(far)continue;
    for(const j of pair){
      B('brass',brass,s*5.258,4.552+j*.477,0,.072,.063,4.445);
      B('paint',blue,s*5.193,4.574,j*3.064,.179,1.073,1.298);
      for(let i=0;i<6;i++)B('wood',oak,s*5.29,4.164+i*.163,j*3.064,.093,.095,1.189,0,0,s*.29);
      B('wood',walnut,s*5.174,1.108,j*3.723,.171,2.236,.157);
    }
    B('paint',navy,x,.174,0,.184,.355,7.94);
    B('wood',oak,x,.415,0,.188,.121,7.976);
    B('wood',walnut,x,5.211,0,.211,.199,7.983);
    const n=low?13:23;
    for(let i=0;i<n;i++){
      const h=4.719/n,y=.448+h*(i+.5);
      side('paint',wash[(i*5)%6],s,5.15,y,-.136,7.683,h-.013);
      if(fine)side('wood',navy,s,5.154,y+.456*h,-.136,7.688,.021);
    }
    const ring=(a,r,u)=>[s*u,2.371+r*cos(a),r*sin(a)];
    const num=fine?40:24;
    for(let i=0;i<num;i++){
      const a=i*tau/num,b=(i+1)*tau/num,k=(i%(num/4))<num/8?paper:coral;
      Q('cloth',k,ring(a,.983,5.282),ring(b,.983,5.282),ring(b,.805,5.511),ring(a,.805,5.511));
      Q('cloth',k,ring(a,.805,5.511),ring(b,.805,5.511),ring(b,.606,5.281),ring(a,.606,5.281));
      Q('cloth',k,ring(a,.606,5.281),ring(b,.606,5.281),ring(b,.625,5.151),ring(a,.625,5.151));
      Q('cloth',k,ring(a,.983,5.282),ring(b,.983,5.282),ring(b,.916,5.151),ring(a,.916,5.151));
      if(fine)R('rope',honey,ring(a,1.031,5.243),ring(b,1.031,5.243),.026,4);
    }
    R('wood',walnut,[x,2.371,0],[s*5.298,2.371,0],.569,low?10:19);
    P.crest(s*5.309,2.371,0,1.083,gold,navy,s*PI/2);
    if(fine)for(let i=0;i<4;i++){
      const a=i*PI/2;
      R('rope',oak,ring(a,.602,5.316),ring(a,.811,5.521),.025,5);
      R('rope',oak,ring(a,.811,5.521),ring(a,1.037,5.251),.026,5);
    }
  }
  // Boat shed rear, viewed across the water. A louvered attic and
  // X-braced loading doors sit beneath the same projecting roof.
  for(const s of pair){
    B('paint',teal,s*2.395,2.855,-4.01,4.789,5.68,.052);
    B('wood',walnut,s*1.497,2.153,-4.066,2.875,4.254,.092);
    if(far)continue;
    for(const j of pair){
      batten('wood',oak,s*.159,2.158+j*1.957,s*2.865,2.158-j*1.957,-4.146+j*.018,.173,.119);
      B('iron',iron,s*2.725,2.166+j*1.545,-4.211,.582,.1,.073);
      B('wood',oak,s*3.948,2.507+j*.388,-4.208,1.218,.066,.089);
    }
    B('wood',oak,3.061*s,2.193,-4.109,.214,4.38,.208);
    B('wood',walnut,s*3.948,2.507,-4.087,1.305,2.059,.156);
    flat('window',glass,s*3.948,2.507,-4.169,1.176,1.923);
    B('wood',walnut,s*3.948,2.507,-4.219,.077,1.981,.066);
    B('iron',iron,s*.23,2.119,-4.188,.103,.444,.076);
    if(fine)for(let i=0;i<12;i++)B('wood',i%2?oak:honey,s*(.111+i*.243),2.145,-4.119,.221,4.175,.031);
  }
  if(!far){
    B('wood',walnut,0,4.41,-4.13,6.49,.27,.238);
    disk('wood',walnut,0,7.28,-4.24,1.158,.224,low?12:23);
    disk('paint',navy,0,7.28,-4.279,.983,.063,low?12:23);
    for(let i=-4;i<=4;i++)B('wood',oak,0,7.28+i*.189,-4.307,2*Math.sqrt(.975**2-(i*.189)**2),.109,.099,0,.35);
  }
}
