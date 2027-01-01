// Blacksmith, south-facing in local coordinates. The signal keeper's
// small instrument stand is outside the east wall, clear of the forge.
import {EMBER_FORGE} from '../../inventory/forgePosition.js';
import {WATCH} from './southSites.js';

const {cos,sin,PI}=Math,TAU=2*PI,S=[-1,1];
const honey=0xac6834,wood=0x794024,dark=0x402319,oil=0x251b1a,oak=0x87502c,iron=0x283036,
  navy=0x0f3843,brass=0xd18d35,gilt=0xffcc67,old=0x966129,copper=0xb2572c,cream=0xffedcc,
  wine=0x7b211a,steel=0x69777a,edge=0xafb5ac,coal=0x211d1c;
const weave=[0x794727,0x81412a,0x774327,0x95532b,0x633820,0xa16133];
const {benchX:ax,benchZ:az}=EMBER_FORGE;
export const smithAt=[ax+.23,az-.728];
export const capeLamps=[0xf63524,0xffac17,0x08caa7,0x2277fe].map((c,i)=>[WATCH.x-.81,2.04,WATCH.z-(i-1.5)*.74,c]);
export const capeBoxes=[
  [ax,az,EMBER_FORGE.w,EMBER_FORGE.d,0,-.3,1.11],
  [-3.207,-2.443,1.874,1.073,0,-.25,.81],
  [0,-3.19,3.88,2.55,0,-.3,5.96],[-3.23,-3.71,2.44,1.39,0,-.3,2.35],
  [4.42,-3.65,3.35,1.43,0,-.2,1.48],[4.67,.02,1.23,1.6,0,-.25,1.64],
  [0,-4.62,12.96,.33,0,-.3,5.05],
  [-5.76,2.86,.86,1.96,0,-.2,1.45],[-4.13,.13,1.16,1.13,0,-.2,.98],
  [5.61,3.17,1.02,2.43,0,-.2,1.48],[WATCH.x-1.246,WATCH.z,.85,3.56,0,-.3,2.59],
  ...S.flatMap(s=>[
    [6.35*s,.12,.395,9.54,0,-.3,4.94],[4.46*s,4.91,3.76,.4,0,-.3,4.94],
    [2.55*s,5.31,.41,1.18,0,-.3,4.58],[5.61*s,-2.93,1,2.65,0,-.3,2.62]
  ])
];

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
      // Deep jambs with a ventilated centre bay.
      for(const j of S){
        B('paint',trim,x,2.846,z+j*1.22,.259,3.29,.414);
        B('wood',dark,x,2.884,z+j*.974,.329,3.34,.107);
      }
      B('paint',lime,x,4.12,z,.229,.723,2.05);
      B('wood',teak,x,3.73,z,.344,.139,2.066);
      if(z===.155){
        B('wood',dark,x,2.437,z,.073,2.48,1.898);
        for(let i=0;i<12;i++)B('wood',weave[i%6],x,1.316+i*.204,z,.195,.212,1.89,0,0,-.412*s);
      }else{
        B('window',0x9c7550,x,2.44,z,.084,2.48,1.883);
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
}

// The flue, throat and chimney follow one continuous centreline. A deep
// recess keeps the flame behind the brick arch from every camera angle.
function firebox(P,low,far){
  const B=P.box,R=P.rod,Q=P.quad;
  const brick=0x8d4530,burnt=0x542d21,stone=0x76695b;
  const mouth=-2.32, fine=!low&&!far;
  B('brick',burnt,0,.445,-3.19,3.79,.94,2.52);
  B('stone',stone,0,.937,-3.166,3.89,.158,2.56);
  B('brick',0x78432c,0,2.07,-4.273,3.5,2.18,.312);
  for(const s of S){
    B('brick',brick,s*1.416,1.967,-3.413,.732,2.108,2.069);
    B('brick',burnt,s*1.126,1.976,-3.367,.177,1.942,1.96);
    B('stone',stone,s*1.489,2.014,-2.533,.746,.166,.547);
    B('brick',brick,s*1.564,1.52,mouth-.041,.484,1.036,.217);
    B('iron',iron,s*1.688,1.638,mouth+.096,.072,1.321,.071);
    for(const y of [1.217,1.85,2.208])
      R('iron',steel,[s*1.685,y,mouth+.114],[s*1.685,y,mouth+.177],.055,6);
  }
  B('brick',brick,0,3.108,-3.418,3.539,.552,2.067);
  // Segmented radial voussoirs. Fill behind the spandrels without
  // putting a flat face over the opening.
  const n=far?9:15;
  for(let i=0;i<n;i++){
    const crown=i===(n-1)/2,c=crown?0xb79368:[0x9c5239,brick,0x783d28,0xa84e31][i%4];
    const a=i*PI/n,b=(i+1)*PI/n;
    const at=(t,r,z)=>[r*cos(t),2.061+r*.746*sin(t),z];
    const f=mouth+(crown?.19:.114),r=crown?1.502:1.375;
    const u=at(a,1.026,f),v=at(b,1.026,f),w=at(b,r,f),x=at(a,r,f);
    Q('brick',c,u,v,w,x);
    Q('brick',0x241a17,u,at(a,1.026,-4.08),at(b,1.026,-4.08),v);
    Q('brick',c,w,x,at(a,r,-2.42),at(b,r,-2.42));
    Q('brick',brick,at(a,1.033,-2.391),at(b,1.033,-2.391),
      [v[0],3.162,-2.391],[u[0],3.162,-2.391]);
    if(!far)R('iron',0x42271e,u,x,.011,4);
  }
  for(const s of S){
    B('brick',brick,1.189*s,1.524,mouth,.301,.979,.23);
    for(const y of [1.251,1.484,1.721])B('brick',burnt,1.189*s,y,mouth+.12,.302,.018,.025);
  }
  B('iron',iron,0,3.245,-3.35,3.72,.123,2.283);
  B('stone',stone,0,3.397,-3.35,3.862,.194,2.344);
  for(let i=0;i<7;i++){
    B('brick',i%2?brick:0x81422e,0,3.62+i*.222,-3.493,3.543-i*.313,.246,1.934-i*.11);
  }
  B('brick',brick,0,7.403,-3.493,1.413,4.78,1.199);
  for(const y of [5.045,8.435,9.35,9.646])B('brick',burnt,0,y,-3.493,1.598,.164,1.361);
  B('stone',stone,0,9.888,-3.493,1.733,.215,1.502);
  B('iron',oil,0,10.006,-3.493,1.231,.043,.949);
  // Riveted smoke hood. The throat returns through the face of the stack.
  const hood=0x33383a;
  Q('iron',hood,[-1.672,2.779,-1.667],[1.672,2.779,-1.667],[.89,3.758,-2.69],[-.89,3.758,-2.69]);
  for(const s of S){
    Q('iron',0x282b2c,[1.672*s,2.779,-1.667],[1.672*s,2.779,-2.441],[.89*s,3.758,-2.892],[.89*s,3.758,-2.69]);
    R('iron',steel,[s*1.672,2.779,-1.667],[s*1.239,3.319,-2.231],.046,6);
    B('iron',iron,s*1.642,2.76,-2.081,.117,.125,.855);
  }
  B('iron',iron,0,2.756,-1.672,3.482,.156,.125);
  B('iron',steel,0,2.693,-1.663,3.538,.034,.152);
  if(!far){
    for(let i=-6;i<=6;i++){
      const x=i*.261;
      R('iron',i%3?steel:old,[x,2.759,-1.622],[x,2.759,-1.583],.034,7,.026);
    }
    for(const s of S){
      R('iron',0x505459,[s*.917,2.778,-1.643],[s*.681,3.319,-2.203],.03,6);
      // Rake, poker, and short shovel on cheek pins clear of the coals.
      for(let i=0;i<2;i++){
        const x=s*(1.169+.245*i),y=2.281-.151*i,z=-2.077;
        R('iron',iron,[x,y,-2.33],[x,y,z+.074],.031,6);
        R('wood',dark,[x,y+.06,z],[x,y-.271,z],.051,7,.037);
        R('iron',steel,[x,y-.24,z],[x,y-.884,z+.028],.021,5);
        R('brass',old,[x,y-.241,z],[x,y-.292,z],.043,7);
        if(i===0)B('iron',iron,x,y-.953,z+.034,.152,.214,.039,0,.22);
        else R('iron',iron,[x,y-.879,z+.026],[x+s*.093,y-.793,z+.091],.023,5);
      }
    }
  }
  // Fire bed and ash cleanout.
  B('iron',oil,0,.488,-1.907,1.412,.623,.066);
  B('iron',iron,0,.49,-1.865,1.256,.523,.054);
  for(let i=-3;i<=3;i++)B('shadow',oil,i*.141,.482,-1.831,.065,.278,.018);
  B('iron',coal,0,1.062,-3.025,2.068,.131,1.546);
  B('light',0xf54408,0,1.147,-2.96,1.184,.066,.822);
  if(far)return;
  for(let i=-5;i<=5;i++)R('iron',iron,[i*.179,1.061,-2.203],[i*.179,1.32,-2.203],.039,5);
  R('iron',iron,[-1.029,1.26,-2.194],[1.029,1.26,-2.194],.047,7);
  const coals=fine?77:35;
  for(let i=0;i<coals;i++){
    const t=i*2.399,r=Math.sqrt((i+.4)/coals),x=.947*r*cos(t),z=-2.981+.661*r*sin(t);
    const glow=r<.697&&i%4!==0;
    B(glow?'light':'iron',glow?(i%3?0xff5a0a:0xe12b05):coal,x,1.172+.212*(1-r),z,.226,.184,.22,t,sin(i)*.47,t*.13);
  }
  for(let i=0;i<(fine?21:9);i++){
    const x=sin(4.71*i+.03*i*i)*1.013;
    B('iron',coal,x,1.1+.112*sin(i*2.44),-2.416+.07*cos(i),.184,.214,.213,i,.45,-i);
  }
  P.lamp(0,1.56,-2.437,2.19);
  for(const s of S)P.lamp(s*.73,1.327,-2.244,1.05);
}

function workFloor(P,low,far){
  const B=P.box,R=P.rod,Q=P.quad;
  const fine=!low&&!far;
  const up=(k,c,x,y,z,r,h,m=10,r2=r)=>R(k,c,[x,y,z],[x,y+h,z],r,m,r2);
  // Charcoal bunker under the bellows, hooped and open at the top.
  const binX=-3.207,binZ=-2.443;
  B('wood',dark,binX,.306,binZ,1.8,.492,.974);
  for(const s of S){
    B('wood',wood,binX+s*.887,.434,binZ,.089,.734,1.06);
    for(let j=0;j<3;j++)B('wood',weave[j],binX,.167+.199*j,binZ+s*.483,1.731,.19,.074);
    for(const x of [-.775,.775])B('iron',iron,binX+x,.356,binZ+s*.537,.099,.603,.047);
  }
  B('iron',coal,binX,.572,binZ,1.69,.097,.904);
  for(let i=0;i<(fine?55:17);i++){
    const t=i*2.399,r=Math.sqrt(i/(fine?55:17));
    B('iron',i%3?0x1d1e20:0x313132,binX+.751*cos(t)*r,.621+.181*(1-r),binZ+.364*sin(t)*r,.229,.156,.248,t,.428,t*.84);
  }
  // Anvil. Flared foot, narrow waist, steel table, projecting round horn.
  up('wood',0x724429,ax,.061,az,.441,.602,12,.378);
  for(const [h,r] of [[.14,.45],[.545,.415]])up('iron',iron,ax,h,az,r,.082,12);
  B('iron',iron,ax,.701,az,.737,.102,.482);
  up('iron',iron,ax,.743,az,.267,.096,8,.152);
  up('iron',iron,ax,.839,az,.152,.127,8,.281);
  B('iron',0x354147,ax-.046,.963,az,.781,.139,.369);
  B('iron',steel,ax-.046,1.044,az,.791,.037,.37);
  R('iron',steel,[ax+.319,.964,az],[ax+.476,.988,az],.106,12,.079);
  R('iron',steel,[ax+.473,.987,az],[ax+.733,1.044,az],.079,12,.008);
  B('shadow',oil,ax-.334,1.064,az+.114,.073,.004,.07);
  if(!far)for(const s of S){
    // Dog irons keep the foot seated on its block.
    B('iron',iron,ax+s*.269,.711,az+.226,.076,.116,.089);
    R('iron',edge,[ax+s*.269,.751,az+.226],[ax+s*.269,.782,az+.226],.049,6);
    R('iron',iron,[ax+s*.269,.668,az+.238],[ax+s*.269,.52,az+.301],.028,6);
  }
  // A drawn point. The oxidised tang stays cool in the smith's jaws.
  R('light',0xff8c21,[ax-.378,1.083,az],[ax-.094,1.089,az],.01,6,.054);
  B('light',0xffc150,ax-.011,1.091,az,.175,.056,.102);
  B('light',0xe63a08,ax+.12,1.09,az,.09,.054,.096);
  B('iron',0x642d21,ax+.191,1.09,az,.054,.053,.093);
  B('iron',0x372e2a,ax+.277,1.09,az,.126,.053,.091);
  if(!far)P.lamp(ax-.066,1.108,az+.063,.148);
  // Split reins, cheek plates and cross pin. Both jaws surround the tang.
  for(const s of S){
    const joint=[ax+.415,1.106,az-.119];
    R('iron',steel,[ax+.269,1.09+.042*s,az],[ax+.344,1.09+.046*s,az],.026,6);
    R('iron',iron,[ax+.344,1.09+.046*s,az],joint,.023,6);
    R('iron',iron,joint,[ax+.628,1.116-.053*s,az-.558],.021,7,.018);
  }
  R('iron',edge,[ax+.379,1.106,az-.134],[ax+.451,1.106,az-.104],.034,8);
  if(fine)for(let i=1;i<68;i++){
    const a=i*2.399,r=.43+.751*(.5+.5*sin(i*57))**2;
    const near=i<42,dx=near?ax+r*cos(a):1.41*cos(a),dz=near?az+r*sin(a):-1.78+.62*sin(a)**2;
    B('iron',i%4?coal:steel,dx,.071,dz,.027+.021*cos(i),.014,.043,i,.12);
  }
  // Tapered oak staves with a wet inner wall and a recessed water line.
  const tx=-4.13,tz=.13;
  up('wood',dark,tx,.061,tz,.447,.721,14,.517);
  for(let i=0;i<14;i++){
    const a=i*TAU/14;
    B('wood',[0x754326,0x683c26,0x854e2e,0x5d341f,0x784928][i%5],
      tx+.496*sin(a),.505,tz+.496*cos(a),.246,.896+.012*cos(i),.066,a,.088);
  }
  for(const y of [.185,.687])up('iron',iron,tx,y-.033,tz,.508+.11*y,.068,14);
  // The top hoop has no cap. Leave the surface of the water visible.
  for(let i=0;i<14;i++){
    const a=i*TAU/14;
    B('iron',iron,tx+.577*sin(a),.873,tz+.577*cos(a),.267,.066,.023,a);
  }
  up('glass',0x0d2d2f,tx,.802,tz,.511,.01,14);
  // Benches at the rear and on the window return.
  const bench=(x,z,w,d)=>{
    B('wood',oak,x,1.012,z,w,.169,d);
    for(const s of S){
      for(const j of S)B('wood',wood,x+s*(w*.5-.13),.54,z+j*(d*.5-.11),.178,.962,.179);
      B('wood',dark,x,.858,z+s*(d*.5-.105),w-.219,.173,.156);
    }
    B('wood',wood,x,.284,z,w-.194,.113,d-.128);
  };
  bench(4.42,-3.65,3.35,1.41);
  bench(-5.76,2.86,.86,1.96);
  for(const s of S){
    B('wood',dark,5.75*s,1.36,-3.112,.923,.136,2.319);
    for(const z of [-4.076,-2.055])B('wood',wood,5.77*s,.733,z,.24,1.328,.172);
  }
  if(far)return;
  // Axle-mounted gritstone with a treadle and hand crank.
  const x=4.67,z=.02;
  for(const s of S){
    B('wood',wood,x+s*.364,.895,z,.163,.193,1.52);
    for(const j of S)B('wood',oak,x+s*.364,.464,z+j*.502,.146,.854,.177,0,j*.28);
    B('iron',iron,x+s*.364,1.023,z,.184,.212,.287);
    B('wood',wood,x,.397,z+.571*s,.887,.154,.154);
    B('wood',dark,5.61+s*.39,.457,3.17,.143,.799,2.34);
  }
  B('wood',wood,x,.256,z+.585,.274,.08,.877,0,-.14);
  const disc=(a,b,r,c,k='iron')=>R(k,c,[x+a,1.07,z],[x+b,1.07,z],r,fine?26:14);
  disc(-.199,.199,.546,0xa69780,'stone');
  disc(-.237,.237,.192,iron);
  disc(-.563,.535,.059,steel);
  R('iron',iron,[x-.546,1.07,z],[x-.546,1.288,z+.126],.046,7);
  R('wood',honey,[x-.546,1.288,z+.126],[x-.759,1.288,z+.126],.056,9);
  for(let i=0;i<(fine?24:12);i++){
    const j=i%6,k=Math.floor(i/6);
    R('wood',weave[(j+k)%6],[5.179,.234+k*.241,2.241+j*.357],[6.047,.224+k*.241,2.238+j*.357],.151,7,.142);
  }
  // Shipwright's samples on the window bench. Two lapped plates, studs,
  // a drilled strap and a shallow tray of the rivets sold at the anvil.
  B('iron',0x444d50,-5.711,1.133,3.411,.656,.072,.661,.012);
  B('iron',0x596369,-5.72,1.209,3.552,.613,.079,.346,-.032);
  for(let i=0;i<4;i++){
    const px=-5.944+.151*i;
    up('iron',0x242a2e,px,1.246,3.433,.039,.02,7,.025);
    up('iron',steel,px,1.173,3.18,.044,.123,7,.029);
  }
  // Battered iron tongs hang from the near shelf edge.
  for(let i=0;i<3;i++){
    const z=2.16+i*.308,y=1.134;
    R('iron',steel,[-5.414,1.022,z],[-5.146,1.022,z],.026,6);
    for(const s of S){
      R('iron',iron,[-5.221,y,z+s*.087],[-5.203,.883,z],.023,5);
      R('iron',steel,[-5.203,.883,z],[-5.172,.286+.072*i,z-s*.089],.019,5);
    }
    R('iron',old,[-5.244,.883,z],[-5.165,.883,z],.042,6);
  }
  // Forged bar stock, with offset courses and a raised bench vise.
  for(let i=0;i<(fine?6:4);i++){
    B('iron',i%3===1?steel:iron,-5.714,1.157+.12*Math.floor(i/3),2.265+i%3*.257,.551,.119,.209,.036*sin(i));
  }
  for(let i=0;i<5;i++){
    B('iron',i%2?iron:steel,-5.967+.117*i,.39,2.91,.099,.094,1.591+.142*sin(i));
    R('iron',i%3?iron:steel,[3.159,.401,-3.337-i*.147],[5.643+.207*sin(i),.401,-3.337-i*.147],.062,7);
  }
  for(const z of [-3.073,-2.907])B('iron',edge,3.451,1.527,z,.388,.112,.077);
  B('iron',iron,3.456,1.214,-3.181,.486,.28,.32);
  B('iron',steel,3.452,1.439,-3.102,.335,.157,.171);
  B('iron',iron,3.451,1.291,-2.865,.334,.457,.187);
  R('iron',steel,[3.45,1.24,-3.2],[3.45,1.24,-2.638],.067,8);
  R('iron',steel,[3.249,1.074,-2.655],[3.697,1.443,-2.655],.027,6);
  for(let i=0;i<6;i++){
    const h=1.16+Math.floor(i/3)*.123;
    B('iron',i%3?steel:iron,4.781,h,-3.369-i%3*.22,1.066,.121,.189);
  }
}

// Long tongs, curved ironwork and hanging hammers are built into the
// workshop's existing material batch. No separate mesh per tool.
function toolRoom(P,low){
  const B=P.box,R=P.rod,Q=P.quad;
  const arc=(x,y,z,r,start,end,thick,c=iron,steps=low?8:14)=>{
    const pt=i=>[x+cos(start+(end-start)*i/steps)*r,y+sin(start+(end-start)*i/steps)*r,z];
    for(let i=0;i<steps;i++)R('iron',c,pt(i),pt(i+1),thick,5);
  };
  // Double chamber leather bellows, suspended from a timber lever.
  for(const x of [-4.23,-2.365])for(const z of [-4.12,-3.117])
    B('wood',dark,x,.626,z,.141,1.168,.141);
  B('wood',wood,-3.288,1.172,-3.63,2.346,.155,1.298);
  R('iron',iron,[-1.683,1.269,-3.459],[-2.517,1.509,-3.459],.091,9,.16);
  const lip=(i,t)=>{
    const u=cos(t),s=sin(t),v=(i%2?.91:1);
    return [-3.423+1.087*u*v,1.582-.079*u+(i-4)*.104*(.95-.38*u),-3.51+.614*s*(1-.275*u)*v];
  };
  for(let i=0;i<8;i++){
    const rim=i===0||i===7||i===4;
    for(let j=0;j<14;j++){
      const a=j*TAU/14,b=(j+1)*TAU/14;
      Q(rim?'wood':'paint',rim?oak:i%2?0x612e20:0x381f1a,lip(i,a),lip(i,b),lip(i+1,b),lip(i+1,a));
      if(i===7)P.tri('wood',wood,lip(8,a),lip(8,b),[-3.42,1.982,-3.51]);
    }
  }
  R('wood',oak,[-4.815,2.964,-3.532],[-2.521,2.252,-3.53],.053,7,.091);
  R('rope',0xb78959,[-4.233,2.776,-3.52],[-4.232,2.029,-3.516],.036,5);
  B('wood',dark,-2.52,2.373,-3.935,.148,1.365,.152);
  for(const s of S){
    const x=3.852*s;
    B('wood',dark,x,2.78,-4.331,3.451,.285,.201);
    for(const k of [-1,1])R('iron',steel,[x+k*1.543,2.78,-4.242],[x+k*1.543,2.78,-4.152],.056,7);
    R('iron',steel,[x-1.552,2.714,-4.105],[x+1.552,2.714,-4.105],.032,7);
    for(let i=0;i<7;i++){
      const u=x+(i-3)*.425,len=[1.023,.851,.946,.734,.955,.882,1.099][i];
      if(s===-1&&i<5)continue;
      if(i===1||i===4||s===-1){
        R('wood',honey,[u,2.693,-4.013],[u-.064,2.709-len,-3.963],.041,6,.05);
        B('iron',iron,u,2.772,-4.026,.314,.147,.192);
        B('iron',steel,u+.142,2.772,-4.026,.059,.151,.199);
      }else{
        for(const k of S){
          R('iron',steel,[u+.082*k,2.807,-4.041],[u,2.534,-4.028],.024,5);
          R('iron',iron,[u,2.534,-4.028],[u-.137*k,2.743-len,-3.965],.025,5);
        }
        R('brass',old,[u,2.534,-4.057],[u,2.534,-3.982],.047,6);
      }
    }
    // Curved blanks with heels, on individual wall pegs.
    for(let i=s===1?0:1;i<(s===1?4:3);i++){
      const u=x+(i-1.5)*.668;
      R('iron',steel,[u,3.739,-4.5],[u,3.739,-4.198],.035,7);
      if(i===0||i===3){
        arc(u,3.662,-4.277,.12,0,1.24*PI,.026);
        R('iron',iron,[u+.12,3.662,-4.277],[u+.12,3.206,-4.277],.026,6);
        arc(u+.24,3.206,-4.277,.12,PI,1.97*PI,.026);
        continue;
      }
      arc(u,3.573,-4.277,.218,.22,PI-.22,.043,steel);
      for(const d of S)R('iron',steel,[u+.215*d,3.622,-4.277],[u+.168*d,3.343,-4.277],.042,6);
    }
    // Short chains drop from real roof ties. Shade the brass finials
    // independently of the light core.
    const u=s*2.44;
    R('iron',iron,[u,4.954,-1.42],[u,3.726,-1.42],.019,5);
    R('iron',iron,[u,3.533,-1.42],[u,3.743,-1.42],.265,8,.049);
    R('light',0xffba57,[u,3.121,-1.42],[u,3.534,-1.42],.174,8,.193);
    R('iron',iron,[u,3.061,-1.42],[u,3.128,-1.42],.208,8);
    for(let i=0;i<6;i++){
      const a=i*TAU/6,xx=u+.194*cos(a),z=-1.42+.194*sin(a);
      R('iron',iron,[xx,3.112,z],[xx,3.568,z],.017,4);
    }
    P.lamp(u,3.333,-1.39,1.074);
  }
  // Iron lengths and paired hammer rack by the active anvil.
  B('wood',dark,-6.158,2.237,2.963,.212,.284,2.31);
  for(let i=0;i<5;i++){
    const z=2.158+i*.396;
    for(const s of S)R('iron',steel,[-6.129,2.263,z+s*.087],[-5.842,2.263,z+s*.087],.024,5);
    const x=-5.952,len=[.67,.886,.71,.912,.774][i];
    B('wood',honey,x,2.365-len*.5,z,.089,len,.077,0,0,-.085);
    B('iron',iron,x,2.361,z,.413,.156,.164);
    B('iron',steel,x+.188,2.361,z,.055,.163,.17);
  }
  // Finished cutlasses. Each broadside curves away from its brass knuckle
  // bow. They rest across a pair of pins over the right-hand workbench.
  for(const z of [-3.818,-2.812]){
    B('wood',dark,5.977,2.261,z,.158,1.761,.122);
    for(let j=0;j<2;j++){
      const y=1.801+j*.652+(z>-3?.115:0);
      R('iron',steel,[6.017,y,z],[5.721,y,z],.027,6);
      R('iron',old,[5.732,y,z],[5.732,y+.096,z],.029,6);
    }
  }
  for(let j=0;j<2;j++){
    const y=1.903+.652*j,x=5.806;
    const blade=(u,w)=>[x,y+.27*u*u*u+w*(1-.92*Math.pow(u,7)),-3.943+1.51*u];
    for(let i=0;i<10;i++){
      const t=i/10,u=(i+1)/10;
      for(const s of S)Q('iron',s<0?edge:steel,blade(t,0),blade(u,0),blade(u,s*.081),blade(t,s*.081));
    }
    R('brass',brass,[x,y-.181,-3.969],[x,y+.155,-3.969],.035,7);
    R('wood',dark,[x,y,-4.359],[x,y,-3.969],.054,8);
    R('brass',brass,[x,y,-4.401],[x,y,-4.308],.069,8);
    R('brass',brass,[x,y-.172,-3.969],[x,y-.161,-4.24],.022,6);
    R('brass',brass,[x,y-.161,-4.24],[x,y,-4.366],.022,6);
  }
  // The stock of the finished anchor rests on two iron crooks.
  B('wood',dark,6.096,2.372,2.754,.235,.21,1.47);
  for(const s of S){
    const z=2.754+s*.393;
    R('iron',steel,[6.096,2.372,z],[5.572,2.394,z],.037,7);
    R('iron',steel,[5.572,2.394,z],[5.572,2.561,z],.036,7);
  }
  R('iron',iron,[5.674,1.363,2.754],[5.674,2.747,2.754],.061,8,.049);
  R('wood',wood,[5.674,2.476,2.124],[5.674,2.476,3.384],.064,6);
  for(const s of S){
    R('iron',iron,[5.674,1.37,2.754],[5.674,1.555,2.754+s*.461],.066,6);
    R('iron',iron,[5.674,1.555,2.754+s*.461],[5.674,1.827,2.754+s*.589],.062,6);
    P.tri('iron',steel,[5.674,1.724,2.754+s*.431],[5.674,1.949,2.754+s*.603],[5.674,1.665,2.754+s*.699]);
  }
}

function watchStand(P,far){
  const {x,z}=WATCH;
  const B=P.box,R=P.rod;
  B('wood',dark,x+.36,.003,z,3.762,.122,3.696);
  for(const s of S){
    B('wood',oak,x-1.267,1.282,z+s*1.584,.291,2.52,.212);
    B('iron',iron,x-1.267,2.406,z+s*1.584,.323,.1,.231);
  }
  B('wood',wood,x-1.324,1.347,z,.333,1.998,3.067);
  B('paint',navy,x-1.142,2.036,z,.087,.747,3.046);
  B('wood',dark,x-1.239,2.544,z,.82,.178,3.52);
  B('wood',oak,x-1.192,1.154,z,.912,.172,3.474);
  for(const [u,h,v,c] of capeLamps){
    R('brass',old,[u-.315,h,v],[u-.182,h,v],.303,12,.283);
    R('light',c,[u-.18,h,v],[u-.082,h,v],.234,12,.193);
  }
  if(!far){
    B('wood',wood,x-1.244,2.804,z,.192,.434,2.43);
    P.sign('SIGNALS',x-1.14,2.804,z,2.278,.367,cream,navy,PI/2);
    for(let i=0;i<11;i++)B('wood',weave[i%6],x-1.34+.34*i,.068,z,.334,.012,3.661);
  }
}

// Crossed ribbons inside the grate. The root stays attached to the
// coals while the heat field advects upward on the station clock.
export function forgeFire(T,parent,low){
  const positions=[],uvs=[],indices=[],clock={value:0};
  for(let i=0;i<3;i++){
    const k=i*4,x=i===0?0:i===1?-.321:.363;
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      const w=(u-.5)*(i?.837:1.743);
      positions.push(x+w,1.199+v*(i?.841:1.353),-2.891+(i===0?0:.18+w*(i===1?-.7:.7)));
      uvs.push(u+2*i,v);
    }
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(indices);
  const mat=new T.ShaderMaterial({
    uniforms:{clock},transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float clock; varying vec2 coord;
      float hash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
      }
      float noise2d(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
          mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float h=coord.y, x=mod(coord.x,2.);
        vec2 p=vec2(coord.x*9.,h*3.8-clock*2.82);
        p.x+=h*3.16*(noise2d(p*vec2(.62,.89))-.5);
        float v=noise2d(p)*.59+noise2d(p*2.09+8.1)*.32;
        ${low?'v+=.045;':'v+=noise2d(p*4.23)*.09;'}
        float a=abs(2.*x-1.);
        float f=(v*.995+.105-h-.424*a*a);
        float alpha=smoothstep(.014,.146,f)*(1.-smoothstep(.68,1.,a))*
          smoothstep(0.,.066,h)*(1.-smoothstep(.72,.98,h));
        vec3 flame=mix(vec3(1.,.145,.012),vec3(1.,.555,.033),smoothstep(.05,.31,f));
        flame=mix(flame,vec3(1.,.972,.581),smoothstep(.24,.56,f));
        gl_FragColor=vec4(flame,alpha*.946);
      }`
  });
  mat.forceSinglePass=true;
  const fire=new T.Mesh(g,mat);fire.name='coal_fire';fire.userData.noMerge=true;
  parent.add(fire);
  return t=>{clock.value=t;};
}

export function capeEmber(P,{low=false,far=false}={}){
  smithy(P,low,far);
  firebox(P,low,far);
  workFloor(P,low,far);
  if(!far)toolRoom(P,low);
  watchStand(P,far);
}
