// Cape Ember blacksmith and optical telegraph. +Z faces the open apron.
import {EMBER_FORGE} from '../../inventory/forgePosition.js';
// Flash centers sit just forward of the curved glass in the same order as
// the numbered brass plates, independent of the signal game's timing.
const lanterns=[0xf63524,0xffac17,0x08caa7,0x2277fe];
export const capeLamps=lanterns.map((color,i)=>[(2*i-3)*.94,3.18,-1.82,color]);
export const capeBoxes=[
  [0,-2.95,8.62,1.97,0,-.6,5.51], [0,-4.32,1.1,.92,0,-.7,14.28],
  [EMBER_FORGE.benchX,EMBER_FORGE.benchZ,EMBER_FORGE.w,EMBER_FORGE.d,0,-.3,2.77], [4.29,1.06,1.51,1.55,0,-.3,2.01],
  [0,-4.62,12.96,.33,0,-.3,5.05],
  [-5.76,3.1,.90,2.2,0,-.2,1.45],[4.918,3.327,1.19,1.19,0,-.2,1.06],
  ...[-1,1].flatMap(s=>[
    [6.35*s,.12,.395,9.54,0,-.3,4.94],[4.46*s,4.91,3.76,.4,0,-.3,4.94],
    [2.55*s,5.31,.41,1.18,0,-.3,4.58],[5.61*s,-2.932,1,2.65,0,-.3,2.62]
  ])
];

const {cos,sin,PI,hypot}=Math,TAU=2*PI,S=[-1,1];
const honey=0xac6834,wood=0x794024,dark=0x402319,oil=0x251b1a,oak=0x87502c,iron=0x283036,
  rope=0xc2925c,flax=0x997040,tar=0x3d3432,slate=0x182733,navy=0x0f3843,green=0x14605e,
  brass=0xd18d35,gilt=0xffcc67,old=0x966129,copper=0xb2572c,cream=0xffedcc,
  scarlet=0xc33221,wine=0x7b211a,heather=0x952d1e;
const lerp=(a,b,f)=>a+(b-a)*f;
const weave=[0x794727,0x81412a,0x774327,0x95532b,0x633820,0xa16133];

// A pegged timber frame with a stone plinth and two open work bays.
// +Z is the front of the shop and the centreline of the approach.
function smithy(P,low,far){
  const B=P.box,R=P.rod,Q=P.quad,T=P.tri;
  const fine=!low&&!far, lime=0xe3bb85, mortar=0xa7957b, basalt=0x625953;
  const roof=0x37454b, trim=0x87311f, teak=0x774029;
  const wall=4.94,ridge=8.12,pitch=.50,edge=7.24,span=Math.sqrt(1+pitch*pitch);
  const post=(x,z,y=wall)=>{
    B('wood',teak,x,y*.5,z,.34,y,.34);
    B('stone',mortar,x,.31,z,.506,.64,.506);
    B('stone',basalt,x,.65,z,.55,.118,.55);
    if(!far)for(const h of [.795,y-.34]){
      B('iron',iron,x,h,z,.387,.154,.387);
      if(fine)B('brass',brass,x,h,z+.199,.064,.064,.014,0,0,.785);
    }
  };
  // A single floor on the same datum as the sill. Its side stones are
  // vertical returns to grade so the land mesh never shows through.
  B('stone',0x988775,0,-.15,.54,13.1,.424,10.78);
  B('stone',0xb69d7a,0,-.084,6.176,5.19,.245,.50);
  B('brick',0x8e6247,0,2.37,-4.62,12.96,4.97,.33);
  for(const s of S){
    const x=6.35*s;
    B('stone',mortar,x,.51,.12,.395,1.07,9.52);
    B('wood',dark,x,1.13,.12,.45,.171,9.55);
    B('wood',wood,x,4.611,.12,.431,.39,9.66);
    for(const z of [-4.57,-1.43,1.74,4.91])post(x,z,4.79);
    for(const z of [-3, .155,3.33]){
      // Deep jambs with an open middle bay for the telescope and sea view.
      for(const j of S){
        B('paint',trim,x,2.846,z+j*1.22,.259,3.29,.414);
        B('wood',dark,x,2.884,z+j*.974,.329,3.34,.107);
      }
      B('paint',lime,x,4.12,z,.229,.723,2.05);
      B('wood',teak,x,3.73,z,.344,.139,2.066);
      if(z!==.155||s<0){
        B('window',0xfdb251,x,2.44,z,.084,2.48,1.883);
        for(const a of [-.46,0,.46])B('iron',iron,x,2.44,z+a,.119,2.48,.051);
        for(const h of [2.01,2.85])B('iron',iron,x,h,z,.118,.061,1.93);
      }
    }
    // Masonry cheeks at the front leave the full centre bay walkable.
    const cx=4.46*s;
    B('stone',mortar,cx,.489,4.91,3.74,1.078,.36);
    B('wood',dark,cx,1.062,4.91,3.74,.165,.475);
    B('paint',lime,cx,4.116,4.91,3.74,1.237,.286);
    for(const j of S)B('wood',wood,cx+1.46*j,2.333,4.91,.56,2.407,.246);
    B('wood',teak,cx,3.519,4.91,3.72,.169,.438);
    if(!far){
      // Open shutters with black forged hinges on both returns.
      for(const j of S){
        const px=cx+j*1.449;
        for(let i=-1;i<=1;i++)B('paint',wine,px+i*.211,2.32,5.115,.201,2.241,.131);
        for(const y of [1.55,3.09])B('iron',iron,px,y,5.189,.622,.098,.043);
      }
      B('iron',iron,cx,3.12,4.92,2.34,.075,.086);
      for(let i=-2;i<=2;i++)
        B('iron',iron,cx+i*.401,3.32,4.92,.046,.396,.046);
    }
    for(const z of [4.91,5.71])post(2.55*s,z,4.58);
    B('wood',wood,2.55*s,4.332,5.341,.35,.37,1.34);
    B('wood',teak,s*2.286,4.136,5.71,.572,.185,.271,0,0,-s*.786);
    // End walls close under the bargeboards.
    const z=s>0?4.91:-4.62;
    T('paint',lime,[-6.39,wall-.1,z],[6.39,wall-.1,z],[0,ridge,z]);
    B('wood',dark,0,4.715,z,12.862,.361,.39);
    for(let i=-3;i<=3;i++){
      const h=ridge-wall-Math.abs(i)*.77;
      B('wood',teak,i*1.54,wall+h*.5,z,.198,h,.235);
    }
    // Slate courses are stepped toward the ridge. Broad eaves, drip boards,
    // paired rafters and a raised copper cap keep the silhouette at distance.
    const angle=-s*Math.atan(pitch);
    B('slate',roof,s*edge/2,ridge-edge*pitch/2,.186,edge*span+.08,.188,11.58,0,0,angle);
    if(!far){
      const courses=low?8:14,run=edge/courses;
      for(let i=0;i<courses;i++){
        const u=(i+.5)*run;
        B('slate',[0x414d52,0x374448,0x39474d,0x424e51][i%4],s*u,ridge-u*pitch+.114,.186,
          run*span+.027,.079,11.636,0,0,angle+s*.055);
      }
    }
    B('wood',dark,s*edge,4.446,.186,.218,.297,11.769);
    for(const face of [6.051,-5.68]){
      B('wood',dark,s*edge/2,ridge-edge*pitch/2,face,edge*span+.34,.44,.225,0,0,angle);
      B('paint',trim,s*edge/2,ridge-edge*pitch/2+.015,face+.128,.23+edge*span,.241,.06,0,0,angle);
      B('brass',old,s*edge/2,ridge-edge*pitch/2-.108,face+.167,.19+edge*span,.041,.038,0,0,angle);
    }
    for(const zz of far?[5.7]:[-4.49,-1.42,1.74,4.91,5.7]){
      B('wood',wood,s*3.495,ridge-1.989,zz,7.125*span,.25,.251,0,0,angle);
      if(zz<5.1)B('wood',teak,s*5.674,4.082,zz,1.865,.235,.22,0,0,s*.74);
    }
  }
  B('copper',old,0,ridge+.126,.19,.367,.279,11.957);
  if(!far)for(const z of [-1.42,1.74]){
    B('wood',dark,0,4.979,z,11.62,.267,.248);
    B('wood',teak,0,6.417,z,.222,2.89,.221);
    for(const s of S)B('wood',teak,1.59*s,5.776,z,3.59,.209,.193,0,0,-s*.44);
  }
  // Hung fascia. Leave the path axis open beneath the sign.
  B('wood',dark,0,4.497,5.73,5.88,.358,.385);
  for(const s of S) B('iron',iron,2.23*s,4.94,5.56,.102,.854,1.239);
  B('wood',dark,0,4.93,6.191,6.389,1.16,.249);
  B('brass',old,0,4.93,6.32,6.157,1.053,.096);
  B('paint',0x431e1b,0,4.93,6.382,6.029,.94,.057);
  P.sign('BLACKSMITH',0,4.932,6.42,5.634,.87,cream,0x401914);
  for(const s of S){
    for(const y of [4.57,5.29])R('brass',gilt,[s*2.933,y,6.407],[s*2.933,y,6.46],.055,6);
    // Caged carriage lights.
    const x=s*2.554;
    B('iron',iron,x,3.308,6.051,.108,.11,.776);
    R('iron',iron,[x,3.27,6.322],[x,3.036,6.322],.041,6);
    R('brass',brass,[x,2.973,6.322],[x,3.107,6.322],.296,6,.078);
    R('light',0xffd47e,[x,2.54,6.322],[x,2.97,6.322],.201,6,.232);
    R('iron',iron,[x,2.47,6.322],[x,2.551,6.322],.225,6);
    if(!far){
      for(let i=0;i<6;i++){
        const a=i*PI/3;
        R('iron',iron,[x+.212*cos(a),2.537,6.322+.212*sin(a)],[x+.249*cos(a),2.995,6.322+.249*sin(a)],.019,4);
      }
      P.lamp(x,2.778,6.35,1.06);
    }
  }
  // Cast anvil silhouette in a circular gold-edged maker's mark.
  for(const [z,r,c] of [[5.09,.855,dark],[5.2,.805,brass],[5.29,.729,navy]])
    R('paint',c,[0,6.472,z-.181],[0,6.472,z],r,far?12:24);
  B('brass',gilt,.081,6.671,5.342,.988,.187,.043);
  T('brass',gilt,[-.666,6.732,5.366],[-.378,6.732,5.366],[-.313,6.48,5.366]);
  Q('brass',gilt,[-.324,6.589,5.366],[.421,6.589,5.366],[.172,6.357,5.366],[-.072,6.357,5.366]);
  Q('brass',gilt,[-.078,6.38,5.366],[.181,6.38,5.366],[.426,6.172,5.366],[-.318,6.172,5.366]);
  B('brass',gilt,.046,6.137,5.343,.858,.089,.055);
  // Chimney continues directly out of the hood at the working anvil.
  const fx=EMBER_FORGE.benchX-.53,fz=EMBER_FORGE.benchZ-.15;
  B('brick',0x8f4935,fx,5.48,fz,.93,5.51,.927);
  for(const y of [2.82,3.01,5.475,5.83,7.83,8.121])B('brick',0x603627,fx,y,fz,1.107,.15,1.102);
  B('stone',basalt,fx,8.288,fz,1.209,.176,1.202);
  B('iron',oil,fx,8.382,fz,.821,.032,.827);
  if(far)return;
  // Quench tub, iron stock, split fuel and tools, outside the walking aisle.
  const tx=4.918,tz=3.327;
  R('wood',oak,[tx,.06,tz],[tx,1.011,tz],.51,12,.58);
  for(const y of [.237,.81,1.008])R('iron',iron,[tx,y-.047,tz],[tx,y+.047,tz],.539+.069*y,12);
  R('glass',0x477276,[tx,1.04,tz],[tx,1.067,tz],.527,12);
  B('wood',wood,-5.761,1.037,3.1,.895,.16,2.185);
  for(const z of [2.195,3.885])B('wood',dark,-5.74,.531,z,.702,.98,.152);
  for(let i=0;i<(fine?12:6);i++){
    const z=2.269+(i%6)*.31;
    B('iron',i%2?iron:0x59646a,-5.698,1.192+.119*Math.floor(i/6),z,.585,.118,.201);
  }
  for(const s of S){
    const x=s*5.61;
    for(const y of [.632,1.245])B('wood',teak,x,y,-2.932,.93,.112,2.646);
    for(const z of [-4.052,-1.811])B('wood',dark,x,1.365,z,.162,2.646,.184);
    for(let i=0;i<(fine?13:6);i++){
      const y=.79+i%3*.172,z=-3.84+Math.floor(i/3)*.449;
      R('wood',weave[i%6],[x-.406,y,z],[x+.406,y,z],.132,6,.114);
    }
  }
  B('wood',teak,-6.176,2.209,3.11,.17,.305,2.397);
  for(let i=0;i<5;i++){
    const z=2.37+i*.374;
    const x=-5.966;
    B('wood',honey,x,1.906,z,.071,.95,.087,0,0,.08);
    B('iron',iron,x,2.344,z,.327,.162,.165);
    for(const s of S)R('iron',iron,[x-.15,2.235,z+s*.074],[x+.088,2.235,z+s*.074],.028,5);
  }
}

export function capeEmber(P,{low=false,far=false}={}){
  const B=P.box,R=P.rod,Q=P.quad,T=P.tri;
  const fine=!low&&!far,n=far?6:low?9:15;
  const rise=(k,c,x,z,y,h,r,m=n,t=r)=>R(k,c,[x,y,z],[x,y+h,z],r,m,t);
  const stud=(k,c,x,y,z,h,r,m=n,t=r)=>R(k,c,[x,y,z],[x,y,z+h],r,m,t);
  const face=(k,c,x,y,z,w,h)=>Q(k,c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  smithy(P,low,far);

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

  // Stays meet iron shoes set over the rear corner posts.
  const mz=-4.319;
  rise('wood',wood,0,mz,-.66,15.053,.306,n,.132);
  const yard=[[-5.621,5.621,9.815,.143],[-3.513,3.513,12.071,.098]];
  for(const [a,b,y,r] of yard)R('wood',honey,[a,y,mz+.244],[b,y,mz+.244],r,n);
  for(const s of S){
    B('iron',iron,6.35*s,5.137,-4.554,.604,.126,.546,0,0,-s*Math.atan(.5));
    rise('iron',iron,6.35*s,-4.554,4.78,.665,.109,8);
    rise('brass',old,6.35*s,-4.554,5.334,.096,.146,8);
    R('rope',flax,[6.35*s,5.383,-4.554],[s*5.052,9.806,mz+.224],.053,5);
    R('rope',rope,[s*5.053,9.806,mz+.224],[0,13.021,mz],.043,5);
    if(far){
      R('rope',rope,[s*3.329,12.081,mz+.244],[0,14.013,mz],.048,4);
      stud('brass',brass,s*3.436,4.674,-2.306,.124,.44,8);
      P.crest(s*3.436,4.674,-2.17,.858,gilt,navy);
      for(const h of [.49,1.944,4.049,5.119])B('iron',iron,s*4.018,h,-2.958,.529,.178,1.899);
      continue;
    }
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
    const x=(i-2.5)*1.773,[a,b]=flagSet[i],bottom=8.49+.198*cos(i*.83);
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

  // Keep the surveyed crafting point and the signal drill independent. The
  // compact hearth and anvil fit its pre-existing footprint, leaving the
  // central signal drill, keeper, telescope and approaches unobstructed.
  const wx=EMBER_FORGE.benchX,wz=EMBER_FORGE.benchZ,fx=wx-.53,ax=wx+.55;
  const stone=0x665a4e,brick=0x673a2d,steel=0x626d74,hot=0xffa73a,coal=0x292829;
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
  rise('iron',iron,ax,wz,.944,.127,.235,8,.151);
  rise('iron',iron,ax,wz,1.071,.147,.151,8,.251);
  B('iron',0x384248,ax-.064,1.233,wz,.685,.132,.331);
  B('iron',steel,ax-.064,1.304,wz,.693,.036,.338);
  R('iron',steel,[ax+.268,1.205,wz],[ax+.606,1.286,wz],.117,9,.016);
  // Sign and glowing coals remain legible at both near and far tiers.
  B('iron',iron,fx,2.079,wz+.433,1.176,.377,.21);
  B('brass',old,fx,2.079,wz+.543,1.124,.334,.03);
  P.sign('FORGE',fx,2.079,wz+.564,1.087,.303,cream,wine);
  const count=fine?29:10;
  for(let i=0;i<count;i++){
    const a=i*2.39,d=Math.sqrt((i+.5)/count)*.375;
    const color=i%4?coal:0xff4912;
    B(i%4?'iron':'light',color,fx+cos(a)*d,1.058+sin(i*2)*.038,wz+sin(a)*d,.135,.114,.146,a,.34,.63*sin(a));
  }
  if(!far){
    P.lamp(fx,1.28,wz+.32,1.74);
    for(let i=0;i<(fine?9:5);i++){
      const x=fx+sin(i*2.34)*.252,z=wz+.24*cos(i*1.94),h=.214+.303*Math.abs(cos(i*2.6));
      const tip=[x+.076*sin(i),1.09+h,z+.043];
      T('light',i%2?hot:0xff6815,[x-.095,1.074,z],[x+.095,1.074,z],tip);
      T('light',0xffcb67,[x,1.086,z-.115],[x,1.086,z+.115],tip);
    }
    R('wood',honey,[ax-.18,1.392,wz-.04],[ax+.209,1.355,wz+.182],.034,7);
    B('iron',iron,ax-.18,1.391,wz-.04,.143,.138,.245,-.52);
    for(const q of S)stud('brass',old,ax+q*.232,.88,wz+.228,.024,.039,6);
  }
}
