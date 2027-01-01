// Cape Ember blacksmith and optical telegraph. +Z faces the open apron.
import {EMBER_FORGE} from '../../inventory/forgePosition.js';
// Flash centers sit just forward of the curved glass in the same order as
// the numbered brass plates, independent of the signal game's timing.
const lanterns=[0xf63524,0xffac17,0x08caa7,0x2277fe];
export const capeLamps=lanterns.map((color,i)=>[(2*i-3)*.94,3.18,-1.82,color]);
export const capeBoxes=[
  [0,-2.95,8.62,1.97,0,-.6,5.51], [0,-4.32,1.1,.92,0,-.7,14.28],
  [EMBER_FORGE.benchX,EMBER_FORGE.benchZ,EMBER_FORGE.w,EMBER_FORGE.d,0,-.3,2.77], [4.29,1.06,1.51,1.55,0,-.3,2.01],
  ...[-1,1].flatMap(s=>[[6.14*s,-4.04,.65,.65,0,-.45,1.35],
    [6.14*s,-.37,.31,7.15,0,-.2,.88],[6.14*s,3.22,.48,.48,0,-.4,1.32]])
];

const {cos,sin,PI,hypot}=Math,TAU=2*PI,S=[-1,1];
const honey=0xac6834,wood=0x794024,dark=0x402319,oil=0x251b1a,oak=0x87502c,iron=0x283036,
  rope=0xc2925c,flax=0x997040,tar=0x3d3432,slate=0x182733,navy=0x0f3843,green=0x14605e,
  brass=0xd18d35,gilt=0xffcc67,old=0x966129,copper=0xb2572c,cream=0xffedcc,
  scarlet=0xc33221,wine=0x7b211a,heather=0x952d1e;
const lerp=(a,b,f)=>a+(b-a)*f;
const weave=[0x794727,0x81412a,0x774327,0x95532b,0x633820,0xa16133];

export function capeEmber(P,{low=false,far=false}={}){
  const B=P.box,R=P.rod,Q=P.quad,T=P.tri;
  const fine=!low&&!far,n=far?6:low?9:15;
  const rise=(k,c,x,z,y,h,r,m=n,t=r)=>R(k,c,[x,y,z],[x,y+h,z],r,m,t);
  const stud=(k,c,x,y,z,h,r,m=n,t=r)=>R(k,c,[x,y,z],[x,y,z+h],r,m,t);
  const face=(k,c,x,y,z,w,h)=>Q(k,c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  function line(c,a,b,sag,r,N=fine?9:5){
    let prev=a;
    for(let i=1;i<=N;i++){
      const f=i/N,v=[lerp(a[0],b[0],f),lerp(a[1],b[1],f)-sag*4*f*(1-f),lerp(a[2],b[2],f)];
      R('rope',c,prev,v,r,fine?5:3);prev=v;
    }
  }
  function shaft(x,z,top){
    rise('wood',oak,x,z,-.47,top+.47,.225,far?6:n,.185);
    if(far)return;
    for(const y of [.06,top-.43,top-.135])rise('iron',iron,x,z,y,.094,.24,n);
    rise('brass',brass,x,z,top-.03,.079,.22,n,.185);
    rise('wood',honey,x,z,top+.049,.035,.176,n,.15);
    if(fine)for(let i=0;i<4;i++)rise('rope',i%2?flax:rope,x,z,top-.307+i*.041,.038,.224,10);
  }

  // Full-width watch cabinet, stepped crown mouldings and individually
  // framed sets of drawers for spare mirrors and colored glass.
  B('wood',wood,0,2.11,-3.031,7.99,4.42,1.097);
  B('paint',navy,0,3.129,-2.445,7.56,2.048,.165);
  B('wood',dark,0,4.693,-2.959,8.71,1.15,1.38);
  B('wood',oak,0,2.078,-2.778,8.443,.184,1.569);
  B('wood',dark,0,.232,-2.897,8.4,.415,1.59);
  B('wood',honey,0,5.31,-2.97,9,.147,1.54);
  B('paint',wine,0,4.68,-2.225,5.91,1.075,.172);
  P.sign('CAPE EMBER',0,4.674,-2.129,5.823,1.019,cream,wine);
  if(!far)P.sign('CAPE EMBER',0,4.675,-3.679,4.92,.867,cream,navy,PI);
  for(const s of S){
    B('wood',wood,s*4.014,2.58,-2.954,.466,5.503,1.72);
    B('paint',scarlet,s*4.012,2.648,-2.073,.383,4.866,.089);
    if(!far){
      for(const h of [.49,1.944,4.049,5.119]){
        B('iron',iron,s*4.018,h,-2.958,.529,.178,1.899);
        if(fine)for(const q of S)stud('brass',gilt,s*4.018+q*.141,h,-2.009,.028,.041,7);
      }
      stud('brass',old,s*3.436,4.674,-2.306,.124,.438,n*2);
      P.crest(s*3.436,4.674,-2.17,.858,gilt,navy);
      B('brass',gilt,0,4.676+s*.536,-2.131,5.956,.042,.042);
      B('brass',brass,0,3.117+s*.957,-2.351,7.491,.033,.046);
      B('brass',gilt,s*4.012,2.977,-2.019,.033,1.79,.028);
    }
  }
  if(!far){
    for(let i=0;i<5;i++)B('wood',dark,(i-2)*1.88,1.2,-2.356,.082,1.568,.392);
    for(let i=0;i<4;i++){
      const x=(i-1.5)*1.88;
      for(let j=0;j<3;j++){
        const y=.709+j*.495;
        B('wood',weave[(i+j*3)%6],x,y,-2.364,1.779,.466,.341);
        face('wood',honey,x,y,-2.187,1.634,.354);
        B('iron',iron,x,y,-2.166,.36,.165,.05);
        B('brass',brass,x,y,-2.108,.307,.048,.107);
        if(fine)for(const s of S)stud('brass',gilt,x+s*.694,y,-2.193,.026,.032,6);
      }
    }
    for(let i=0;i<18;i++)face('wood',weave[i%6],(i-8.5)*.42,3.116,-3.588,.411,1.77);
    for(const y of [.496,2.127,4.087])B('brass',brass,0,y,-2.01,8.181,.042,.05);
    for(const s of S){
      B('wood',oak,4.021*s,1.27,-3.813,.332,2.65,.43);
      B('wood',oak,4.01*s,4.342,-3.98,.248,2.18,.232,0,-.51);
    }
  }

  // Raised Fresnel lenses. Only the polished glass emits saturated light.
  // Roman numerals beneath each glass keep the order readable in silhouette.
  for(const [j,[x,y,,color]] of capeLamps.entries()){
    const m=far?8:low?16:30;
    const at=(i,r,z)=>[x+cos(TAU*i/m)*r,y+sin(TAU*i/m)*r,z];
    if(far){
      stud('brass',brass,x,y,-2.395,.277,.755,m);
      stud('light',color,x,y,-2.122,.195,.565,m);
      continue;
    }
    stud('iron',oil,x,y,-2.384,.134,.818,m);
    stud('brass',old,x,y,-2.264,.104,.775,m,.713);
    stud('brass',brass,x,y,-2.18,.104,.702,m,.673);
    stud('shadow',oil,x,y,-2.083,.034,.593,m);
    const profile=fine?[[.573,-2.039],[.511,-1.97],[.478,-1.979],[.432,-1.939],[.394,-1.949],
      [.328,-1.917],[.29,-1.924],[.202,-1.904],[.148,-1.91],[.08,-1.892]]:[[.573,-2.039],[.43,-1.951],[.277,-1.923],[.102,-1.895]];
    for(let i=0;i<m;i++){
      for(let k=0;k<profile.length-1;k++){
        const a=profile[k],b=profile[k+1];
        Q(k===0?'window':'light',color,at(i,...a),at(i+1,...a),at(i+1,...b),at(i,...b),k%2?.625:.875);
      }
      T('light',color,at(i,...profile.at(-1)),at(i+1,...profile.at(-1)),[x,y,-1.89]);
      if(fine){
        const a=at(i,.651,-2.054),b=at(i+1,.651,-2.054);
        Q('brass',gilt,at(i,.669,-2.083),at(i+1,.669,-2.083),b,a);
        Q('brass',old,a,b,at(i+1,.628,-2.083),at(i,.628,-2.083));
      }
    }
    for(let k=0;k<8;k++){
      const [u,v]=at(k*m/8,.644,0);
      stud('brass',k%2?copper:gilt,u,v,-2.078,.049,.039,6);
    }
    if(fine){
      for(let i=0;i<5;i++){
        const a=m*.28+.71*i;
        Q('glass',0xffedc1,at(a,.462,-1.946),at(a+.585,.462,-1.946),at(a+.585,.434,-1.926),at(a,.434,-1.926));
      }
    }
    B('brass',old,x,2.332,-2.158,1.219,.307,.118);
    face('paint',slate,x,2.332,-2.092,1.151,.25);
    const count=j===3?1:j+1;
    for(let i=0;i<count;i++)face('brass',gilt,x+(i-(count-1)*.5)*.12-(j===3?.119:0),2.332,-2.085,.041,.178);
    if(j===3)for(const s of S)B('brass',gilt,x+.071+s*.044,2.332,-2.082,.036,.186,.012,0,0,-s*.367);
  }

  // Rolled canvas canopy. Every other panel takes the opposing seam color.
  const strip=9.52/14,roofN=fine?6:low?3:1;
  function roof(u,v){
    return [u,6.566-1.097*v-.245*sin(v*PI)+.035*cos((u+4.76)*TAU/strip),-3.639+2.215*v];
  }
  for(let i=0;i<14;i++){
    const x=-4.76+i*strip,c=i%2?cream:scarlet;
    const widthSteps=fine?4:low?2:1;
    for(let j=0;j<widthSteps;j++){
      const a=x+strip*j/widthSteps,b=x+strip*(j+1)/widthSteps;
      for(let k=0;k<roofN;k++){
        const u=k/roofN,v=(k+1)/roofN;
        Q('cloth',c,roof(a,u),roof(a,v),roof(b,v),roof(b,u));
      }
      Q('cloth',i%2?0xf7ddad:wine,[a,5.463,-5.066],roof(a,0),roof(b,0),[b,5.463,-5.066]);
      const end=(p,z)=>[p,5.367-.166*sin((p-x)*PI/strip),z];
      const ab=end(a,-1.405),bb=end(b,-1.405);
      // A bound outer hem and a weighted point to each scallop.
      // Neither projects into the four flashing lenses.
      if(!far){
        const L=[a,ab[1]-.04,-1.391],D=[b,bb[1]-.04,-1.391];
        Q('cloth',i%2?wine:0xe0af53,L,D,[b,bb[1]+.024,-1.391],[a,ab[1]+.024,-1.391]);
        if(j===0){
          const xx=x+strip*.5;
          rise('rope',rope,xx,-1.395,5.069,.112,.017,5);
          rise('brass',0xffba53,xx,-1.395,5.031,.052,.04,6);
          rise('cloth',i%2?wine:cream,xx,-1.395,4.885,.154,.079,6,.025);
        }
      }
      Q('cloth',c,ab,bb,roof(b,1),roof(a,1));
      if(fine)Q('cloth',0xc18843,[a,ab[1]-.024,-1.406],[b,bb[1]-.024,-1.406],bb,ab);
    }
    if(fine)for(let k=0;k<roofN;k++)R('rope',rope,roof(x,k/roofN),roof(x,(k+1)/roofN),.011,4);
  }
  R('wood',dark,[-4.935,6.566,-3.639],[4.935,6.566,-3.639],.104,n);
  R('wood',oak,[-4.855,5.433,-1.575],[4.855,5.433,-1.575],.093,n);
  if(!far)for(const s of S){
    const x=s*4.614;
    R('wood',wood,[x,5.427,-5.072],[x,6.557,-3.629],.084,7);
    R('wood',wood,[x,6.557,-3.629],[x,5.432,-1.56],.087,7);
    R('wood',wood,[x,5.411,-5.081],[x,5.411,-1.546],.086,7);
    R('brass',gilt,[x,5.421,-1.56],[x+.29*s,5.421,-1.56],.117,8,.067);
    T('cloth',wine,[x,5.412,-1.61],[x,5.412,-5.076],[x,6.496,-3.661]);
  }

  // A salvaged topmast and two yards. The stays run to a separate pair of
  // timber bitts, so none of the low rigging crosses the front of the apron.
  const mz=-4.319;
  rise('wood',wood,0,mz,-.66,15.053,.306,n,.132);
  const yard=[[-5.621,5.621,9.815,.143],[-3.513,3.513,12.071,.098]];
  for(const [a,b,y,r] of yard)R('wood',honey,[a,y,mz+.244],[b,y,mz+.244],r,n);
  for(const s of S){
    shaft(6.14*s,-4.04,1.26);
    shaft(6.14*s,3.22,1.153);
    R('rope',flax,[6.14*s,1.066,-4.04],[s*5.052,9.806,mz+.224],.053,5);
    R('rope',rope,[s*5.053,9.806,mz+.224],[0,13.021,mz],.043,5);
    if(far){
      R('rope',rope,[s*6.14,.922,-4.04],[s*6.14,.922,3.22],.049,4);
      R('rope',rope,[s*3.329,12.081,mz+.244],[0,14.013,mz],.048,4);
      R('rope',tar,[s*6.14,.887,-4.04],[s*.174,11.817,mz+.1],.05,4);
      stud('brass',brass,s*3.436,4.674,-2.306,.124,.44,8);
      P.crest(s*3.436,4.674,-2.17,.858,gilt,navy);
      for(const h of [.49,1.944,4.049,5.119])B('iron',iron,s*4.018,h,-2.958,.529,.178,1.899);
      continue;
    }
    shaft(6.14*s,-.405,1.11);
    for(const [z,t] of [[-4.04,-.405],[-.405,3.22]]){
      for(const y of [.922,.536])line(rope,[s*6.14,y,z],[s*6.14,y,t],.162,.046,fine?7:3);
    }
    R('rope',tar,[s*6.14,.887,-4.04],[s*.174,11.817,mz+.1],.046,5);
    R('rope',rope,[s*3.329,12.081,mz+.244],[0,14.013,mz],.043,5);
    for(const [a,b,y,r] of yard)for(const u of [.176,.44,1.329]){
      R('brass',brass,[s*(b-u),y,mz+.244],[s*(b-u-.112),y,mz+.244],r+.03,8);
    }
    for(const h of [9.83,12.07]){
      R('rope',rope,[s*.54,h-.21,mz+.215],[s*.08,h+.292,mz+.373],.045,5);
      R('rope',flax,[s*.54,h+.21,mz+.215],[s*.08,h-.292,mz+.373],.041,5);
    }
  }
  if(!far){
    for(const h of [.261,1.732,4.028,6.7,7.143,9.479,10.121,11.833,12.296,14.048]){
      rise('iron',iron,0,mz,h,.121,.333-.012*h,n);
      if(fine)rise('brass',brass,0,mz,h+.123,.041,.325-.012*h,n);
    }
    rise('brass',gilt,0,mz,14.39,.16,.226,n,.182);
    rise('brass',brass,0,mz,14.543,.396,.181,n,.007);
    // Rope ladder between the spar and the upper yard.
    for(const x of [-.512,-.104])R('rope',flax,[x,6.285,mz-.441],[x,12.089,mz-.449],.024,4);
    for(let i=0;i<17;i++)R('wood',oak,[-.55,6.742+i*.317,mz-.445],[-.072,6.742+i*.317,mz-.445],.026,4);
  }

  // A fork-tailed ensign and hanging nautical signal flags. The curved folds
  // are sewn from double-sided geometry and stay legible without an atlas.
  const edge=fine?14:low?8:4;
  const pennant=(i,v)=>{
    const u=i/edge;
    return [.125+(4.325-.874*(1-Math.abs(2*v-1)))*u,
      14.209-.163*u+.137*sin(6.9*u)-v*(1.731-.735*u),
      mz+.034+u*(.35*sin(9.8*u-v*.43)+.109*cos(12.24*u))];
  };
  for(let i=0;i<edge;i++)for(let j=0;j<4;j++){
    const a=j*.25,b=a+.25;
    Q('cloth',j===1||j===2?scarlet:cream,pennant(i,a),pennant(i,b),pennant(i+1,b),pennant(i+1,a));
  }
  const flagSet=[[0x15436c,cream],[cream,scarlet],[scarlet,cream],[0xf7b123,navy],[green,cream],[cream,0x1f578a]];
  for(let i=0;i<6;i++){
    const x=(i-2.5)*1.773,[a,b]=flagSet[i],bottom=7.434+.305*cos(i*.83);
    const pt=(u,v)=>[x+(u-.5)*(1.268-.116*v)+.167*v,
      lerp(9.663,bottom,v)+.153*sin(4.1*u+i)*v,mz+.364+.162*sin(7.921*u+v*1.425+i)*v];
    const U=fine?8:far?2:4,V=fine?6:far?2:4;
    const color=(u,v)=>[(u>=.5)!==(v>=.5),v>.33&&v<.67,u>.33&&u<.67,
      (u>.39&&u<.61)||(v>.39&&v<.61),v>.5,(u>=.5)!==(v>=.5)][i]?b:a;
    for(let j=0;j<U;j++)for(let k=0;k<V;k++){
      const p=j/U,q=(j+1)/U,l=k/V,h=(k+1)/V;
      Q('cloth',color(.5*(p+q),.5*(l+h)),pt(p,l),pt(p,h),pt(q,h),pt(q,l));
    }
    if(!far)for(const s of S){
      const u=x+s*.526;
      rise('rope',rope,u,mz+.364,9.538,.354,.028,4);
      rise('brass',brass,u,mz+.364,9.613,.087,.051,6);
    }
  }

  // Observatory tripod, elevation axle, leather-wrapped eyepiece and
  // nested brass tubes aimed out over the southeast approaches.
  const x=4.29,z=1.06;
  for(let i=0;i<3;i++){
    const a=i*TAU/3+.11,u=x+.686*cos(a),v=z+.686*sin(a);
    R('wood',oak,[u,-.021,v],[x,1.264,z],.049,6,.088);
    if(!far){
      rise('brass',old,u,v,-.039,.112,.076,7);
      R('brass',brass,[u,.035,v],[x,.74,z],.019,5);
    }
  }
  rise('brass',old,x,z,1.179,.205,.174,n);
  rise('iron',iron,x,z,1.382,.195,.087,n);
  const tube=(d)=>[x+d*.524,1.557+d*.227,z+d*.821];
  const ring=(a,b,r,k,c,t=r)=>R(k,c,tube(a),tube(b),r,n,t);
  ring(-.608,.842,.077,'brass',brass,.193);
  if(!far){
    ring(-.691,-.604,.103,'iron',iron);
    ring(-.586,-.377,.093,'copper',copper);
    ring(-.373,-.32,.112,'brass',gilt);
    ring(-.247,.082,.146,'wood',dark);
    ring(.084,.141,.162,'brass',gilt);
    ring(.316,.46,.174,'brass',old);
    ring(.682,.907,.209,'brass',old);
    ring(.853,.921,.221,'brass',gilt);
    ring(.918,.933,.182,'iron',oil);
    ring(.93,.947,.154,'glass',0x2c98ad);
    R('brass',old,[x-.275,1.55,z+.171],[x+.275,1.55,z-.171],.061,9);
  }

  // The old port-side winch station is now the working blacksmith. This
  // compact hearth and anvil fit its pre-existing footprint, leaving the
  // central signal drill, keeper, telescope and approaches unobstructed.
  const wx=EMBER_FORGE.benchX,wz=EMBER_FORGE.benchZ,fx=wx-.53,ax=wx+.55;
  const stone=0x665a4e,brick=0x673a2d,steel=0xaeb9b6,hot=0xffa73a,coal=0x292829;
  B('stone',stone,wx,.123,wz,2.286,.268,1.245);
  B('brick',brick,fx,.49,wz,1.15,.71,1.21);
  B('stone',stone,fx,.865,wz,1.15,.13,1.21);
  B('iron',iron,fx,.96,wz,.99,.084,1.08);
  B('light',0xe06514,fx,1.008,wz,.74,.026,.79);
  B('brick',brick,fx,1.36,wz-.535,1.16,.83,.19);
  for(const sign of S)B('brick',brick,fx+sign*.49,1.36,wz,.19,.83,1.1);
  B('iron',iron,fx,1.79,wz,1.14,.10,1.16);
  const bottom=[[-.57,-.58],[.57,-.58],[.57,.58],[-.57,.58]],top=[[-.21,-.38],[.21,-.38],[.21,.09],[-.21,.09]];
  const point=(a,y,i)=>[fx+a[i%4][0],y,wz+a[i%4][1]];
  for(let i=0;i<4;i++)Q('iron',i===2?0x45515b:iron,point(bottom,1.84,i),point(top,2.38,i),point(top,2.38,i+1),point(bottom,1.84,i+1));
  B('iron',iron,fx,2.545,wz-.15,.42,.37,.47);
  B('brass',copper,fx,2.725,wz-.15,.49,.074,.52);
  // Anvil stump, cast steel foot/body, projecting horn and square face.
  rise('wood',oak,ax,wz,.246,.58,.415,far?6:n,.38);
  rise('iron',iron,ax,wz,.27,.086,.417,n);
  rise('iron',iron,ax,wz,.75,.067,.412,n);
  B('iron',iron,ax,.879,wz,.67,.158,.47);
  B('iron',iron,ax,1.075,wz,.48,.29,.34);
  B('iron',steel,ax,1.257,wz,.72,.115,.38);
  T('iron',steel,[ax-.33,1.20,wz-.19],[ax-.33,1.31,wz-.19],[ax-.61,1.26,wz]);
  T('iron',steel,[ax-.33,1.31,wz+.19],[ax-.33,1.20,wz+.19],[ax-.61,1.26,wz]);
  T('iron',steel,[ax-.33,1.31,wz-.19],[ax-.33,1.31,wz+.19],[ax-.61,1.26,wz]);
  // Sign and glowing coals remain legible at both near and far tiers.
  B('wood',dark,wx,2.22,wz+.584,2.22,.46,.08);
  P.sign('BLACKSMITH',wx,2.22,wz+.631,2.19,.43,cream,wine);
  for(let i=0;i<(fine?17:6);i++){
    const a=i*2.39,d=Math.sqrt((i+.5)/(fine?17:6))*.36;
    B(i%3?'iron':'light',i%3?coal:hot,fx+cos(a)*d,1.053+sin(i*2)*.035,wz+sin(a)*d,.124,.11,.133,a);
  }
  if(!far){
    P.lamp(fx,1.28,wz+.32,1.18);
    for(let i=0;i<(fine?7:3);i++){
      const x=fx+(i%3-1)*.17,z=wz+(i-3)*.108,h=.14+.19*Math.abs(sin(i*3.1));
      T('light',hot,[x-.07,1.066,z],[x+.07,1.066,z],[x,1.07+h,z+.02]);
    }
    // Decorative tool silhouettes only; no real-world crafting instructions.
    R('wood',honey,[ax+.16,1.32,wz-.1],[ax+.39,1.32,wz-.1],.034,5);
    B('iron',iron,ax+.18,1.36,wz-.1,.11,.13,.20);
    for(const q of [-1,1])B('brass',brass,ax+q*.16,.86,wz+.30,.19,.08,.14);
  }
}
