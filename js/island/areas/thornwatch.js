// Thornwatch. A raised, stone powder magazine supports one continuous fighting
// floor. Z increases towards the stair foot. All heights are local.
const {PI,sin,cos}=Math, tau=PI*2, side=[-1,1], Y=6.4, run=10, gate=5.4, risers=32;
export const thornDecks=[
 {x:0,z:-5,hw:8.6,hl:5,yaw:0,y:Y},
 {x:gate,z:run/2,hw:1.88,hl:run/2,yaw:0,y:Y,y1:0,exactContact:true,
  contactTreads:Array.from({length:risers},(_,i)=>Y*(risers-i)/risers)}
];
export const thornWalk=[
 [gate,11,0],[gate,run,0],[gate,run/2,Y/2],[gate,0,Y],[gate,-3.5,Y],[-2,-3.5,Y],[-2,-1.55,Y]
];
// Below the deck leave the last few risers' body clearance on the entry
// side of the magazine. A separate buried strip closes its top from below.
export const thornBoxes=[
 [0,-5,17.2,10,0,-1.5,Y-.82],
 [0,-5.55,17.2,8.9,0,Y-.82,Y],
 [-2.56,-.55,12.08,1.1,0,Y-.82,Y],
 [7.99,-.55,1.22,1.1,0,Y-.82,Y],
 [-2.05,.19,4.74,.38,0,-.7,5.76],
 [-6.24,7.93,4.05,.72,-.28,-.16,1.23],
 [-2.4,4.88,2.68,.92,.28,-.16,1.74],
 [1.31,8.4,1.28,1.27,0,-.14,1.38]
];
// Parapet sections run along local U. The horizontal slot between the sill
// and the wall cap needs to remain open for defenders on both flanks.
const walls=[
 [-2.3,-.365,0,11.96,[-5.52,-1.70,2.27,5.32]],
 [0,-9.62,PI,16.58,[-7.77,-4.43,0,4.43,7.77]],
 ...side.map(s=>[s*8.23,-5,s*PI/2,8.59,[-3.94,-1.50,1.46,3.94]])
];
const transform=(x,z,a,u,v=0)=>[x+u*cos(a)+v*sin(a),z-u*sin(a)+v*cos(a)];
for(const [x,z,a,length,merlons] of walls){
 thornBoxes.push([x,z,length,.66,a,Y-.04,Y+.73,true]);
 for(const u of merlons)thornBoxes.push([...transform(x,z,a,u),1.43,.71,a,Y+.71,Y+2.154,true]);
}
for(const s of side){
 // Solid stone cheeks keep feet and shots from passing through the sides.
 for(let i=0;i<risers;i++){
  const h=(risers-i)*Y/risers;
  thornBoxes.push([gate+s*1.753,(i+.5)*run/risers,.322,run/risers+.001,0,-1.32,h+.79,true]);
 }
 thornBoxes.push([gate+s*1.753,10,.513,.513,0,-.6,1.94]);
 thornBoxes.push([gate+s*1.753,-.32,.48,.48,0,Y-.08,Y+3.82]);
 for(const v of side)thornBoxes.push([s*6.58+v*1.31,-6.46,.22,.22,0,Y,Y+3.35]);
 thornBoxes.push([s*6.58,-7.82,3.62,3.62,0,Y+3.23,Y+3.73]);
 thornBoxes.push([s*4.4,-8.02,.28,.31,0,Y,Y+3.56]);
 thornBoxes.push([s*3.17,-6.08,1.27,1.08,.12*s,Y,Y+(s<0?1.95:1.13),true]);
}
thornBoxes.push([0,-8.77,.35,.35,0,Y,Y+8.15]);
const slate=0x484549,shadow=0x312f2c,base=0x726959,limestone=0xb6a283,cream=0xe6c693,
 oak=0x845031,wood=0x63391f,tar=0x38241b,rust=0x773026,burgundy=0x601e25,
 blue=0x153632,copper=0x3e7767,deep=0x194c42,iron=0x30302c,brass=0xc68b41,
 gold=0xf5c66d,bone=0xffedba,hemp=0xb08b56;
const stones=[0x958b77,0xa0937e,0x958071,0x897960,0x917f6e,0xab9977,0x7c715d,0xa59477];
const deck=[0x9e7149,0x875d3b,0x97643f,0xa36e46,0x89603d,0x92613b];
const rand=n=>{const t=sin(n*78.233+31.3)*43758.545;return t-Math.floor(t);};
const point=(x,y,z,a,u,h,v)=>[x+cos(a)*u+sin(a)*v,y+h,z-sin(a)*u+cos(a)*v];

export function thornwatch(P,{low=false,far=false}={}){
 const B=P.box,Q=P.quad,T=P.tri,R=P.rod,fine=!low&&!far;
 const course=(n)=>stones[(n>>>0)%stones.length];
 function board(kind,c,x,y,z,w,h,a=0){
  const p=(u,v)=>point(x,y,z,a,u,v,0);
  Q(kind,c,p(-w/2,-h/2),p(w/2,-h/2),p(w/2,h/2),p(-w/2,h/2));
 }
 function lantern(x,y,z){
  // The entrance beacons use the same emissive lens at every distance.
  // Far keeps just the silhouette in the masonry batch, without lamp sprites.
  const n=low||far?5:8;
  R('iron',iron,[x,y-.29,z],[x,y-.21,z],.23,n);
  R('light',0xffba53,[x,y-.217,z],[x,y+.191,z],.152,n,.168);
  R('copper',brass,[x,y+.185,z],[x,y+.37,z],.262,n,.075);
  if(fine)for(let j=0;j<4;j++){
   const u=x+sin(j*PI/2)*.163,v=z+cos(j*PI/2)*.163;
   B('iron',iron,u,y,v,.027,.42,.027);
  }
  if(!far)P.lamp(x,y,z,.54);
 }
 function crate(x,y,z,a,w,h,d){
  const p=(u,v,t)=>point(x,y,z,a,u,v,t);
  B('wood',oak,x,y+h/2,z,w,h,d,a);
  if(far)return;
  for(const s of side){
   for(const k of side)B('iron',iron,...p(s*(w*.5-.106),h*.5,k*d*.5),.098,h+.022,.036,a);
   B('wood',wood,...p(0,h/2,s*(d/2+.045)),Math.hypot(w-.22,h-.13),.115,.068,a,0,Math.atan2(h-.13,w-.22)*s);
   for(const k of side)B('wood',wood,...p(0,h*.5+k*(h/2-.064),s*(d/2+.016)),w,.109,.04,a);
  }
 }
 // Deep foundation, lip stones and soldier courses under the wooden platform.
 B('stone',far?base:slate,0,2.33,-5,17.14,7.72,9.94);
 B('stone',base,0,-.12,-5,17.45,.88,10.255);
 B('stone',limestone,0,5.938,-5,17.57,.322,10.381);
 B('wood',tar,0,6.184,-5,17.348,.176,10.188);
 B('wood',far?oak:tar,0,far?6.33:6.298,-5,17.2,far?.14:.064,10);
 if(!far){
  const count=low?17:31;
  for(let j=0;j<count;j++){
   const z=-10+(j+.5)*10/count;
   const split=(rand(64+j)-.5)*9;
   const pieces=low?[[-8.6,8.6]]:[[-8.6,split],[split,8.6]];
   for(const [l,r] of pieces)B('wood',deck[(j*5+(l> -8?3:0))%6],(l+r)*.5,6.355,z,r-l-.013,.09,10/count-.01);
   if(fine)for(const x of [-8.16,split-.12,split+.12,8.16])B('iron',iron,x,6.404,z,.035,.011,.034);
  }
  // Each run of ashlar is dressed on its outward face. Only the top and
  // side returns of the individual blocks need geometry beyond the mortar.
  function wall(x,z,a,w){
   const n=low?7:11;
   for(let i=0;i<n;i++){
    const h=5.47/n,y=.312+h*(i+.5),m=Math.round(w/(low?2.1:1.23)),l=w/m;
    let u=-w/2;
    for(let j=0;j<=m;j++){
     const end=j===m?w*.5:Math.min(w*.5,(j+(i%2?.46:.87)+.14*(rand(j+i*23)-.5))*l-w*.5);
     if(end-u<.045)break;
     const face=.068+.049*rand(j+i*97),p=(k,v,b=face)=>point(x,y,z,a,k,v,b);
     const L=u+.011,H=h*.5-.011,D=end-.011;
     const A=p(L,-H),C=p(D,-H),E=p(D,H),F=p(L,H),c=course(Math.floor(rand(44*i+3*j)*8));
     Q('stone',c,A,C,E,F);
     if(fine){
      Q('stone',c,E,p(D,H,-.03),p(L,H,-.03),F);
      Q('stone',c,F,p(L,H,-.03),p(L,-H,-.03),A);
      Q('stone',c,C,p(D,-H,-.03),p(D,H,-.03),E);
      Q('stone',c,A,p(L,-H,-.03),p(D,-H,-.03),C);
     }
     u=end;
    }
   }
   for(let k=0;k<5;k++){
    const m=(k-2)*w*.192;
    if(a===0&&m<2.7)continue;
    const pos=(u,h,v)=>point(x,0,z,a,m+u,h,v);
    board('shadow',0x231f1c,...pos(0,3.663,.127),.308,1.51,a);
    for(const s of side)B('stone',limestone,...pos(0,3.663+s*.817,.148),.792,.154,.233,a);
    if(fine)for(const s of side)B('iron',iron,...pos(s*.086,3.665,.179),.032,1.468,.031,a);
   }
  }
  wall(0,0,0,17.1);wall(0,-10,PI,17.1);
  for(const s of side)wall(s*8.6,-5,s*PI/2,9.95);
  for(const s of side)for(const d of side){
   const x=s*8.14,z=-5+d*4.58;
   B('stone',base,x,2.91,z,1.14,5.81,1.12);
   for(let i=0;i<(low?4:9);i++){
    const h=5.52/(low?4:9);
    B('stone',i%2?limestone:0x9a8b71,x,.276+h*(i+.5),z,i%2?1.194:1.327,h-.018,i%2?1.307:1.187);
   }
   B('stone',cream,x,5.76,z,1.375,.25,1.35);
  }
  for(const x of [-6.62,1.95]){
   B('wood',tar,x,3.193,.158,1.49,4.19,.085);
   board('cloth',burgundy,x,3.19,.211,1.394,4.109);
   T('cloth',burgundy,[x-.697,1.139,.211],[x,.491,.245],[x+.697,1.139,.211]);
   for(const s of side)board('cloth',brass,x+s*.613,3.184,.223,.056,4.102);
   P.crest(x,3.061,.24,1.354,bone,burgundy);
   R('wood',wood,[x-.894,5.248,.23],[x+.894,5.248,.23],.071,6);
  }
 }
 // Bolted, locked powder doors recessed in a limestone horseshoe arch.
 const lock=-2.05,span=1.849,spring=2.164;
 const arch=(a,r,z)=>[lock+r*cos(a),spring+r*sin(a),z];
 B('wood',tar,lock,1.013,.193,span*2,2.305,.112);
 for(let i=0;i<13;i++){
  const a=i*PI/13,b=(i+1)*PI/13;
  T('wood',tar,[lock,spring,.249],arch(a,span,.249),arch(b,span,.249));
  if(far)continue;
  const A=a+.006,D=b-.006,R=i===6?2.417:2.289;
  const l=arch(A,span,.424),r=arch(D,span,.424),u=arch(A,R,.424),v=arch(D,R,.424);
  Q('stone',i===6?cream:i%2?limestone:0x9f8b6d,l,u,v,r);
  Q('stone',base,l,r,arch(D,span,.083),arch(A,span,.083));
  // Narrow alternating collars on the outer arch. The two raised
  // springer stones terminate the course above the jambs.
  const m=i===6?.132:.086,z=.455;
  Q('stone',i%2?cream:limestone,arch(A,R-.03,z),arch(A,R+m,z),arch(D,R+m,z),arch(D,R-.03,z));
  Q('stone',base,arch(A,R+m,z),arch(A,R+m,.071),arch(D,R+m,.071),arch(D,R+m,z));
  if(fine){
    const p=arch((A+D)/2,span+.189,.435);
    P.rod('brass',brass,p,[p[0],p[1],.499],i===6?.121:.051,6);
  }
  Q('stone',base,u,arch(A,R,.083),arch(D,R,.083),v);
 }
 if(!far){
  for(let i=0;i<16;i++){
   const l=-span+i*span/8+.012,r=l+span/8-.024;
   const top=u=>spring+Math.sqrt(span*span-u*u)-.024;
   Q('wood',i%2?wood:0x623720,[lock+l,0,.258],[lock+r,0,.258],[lock+r,top(r),.258],[lock+l,top(l),.258]);
  }
  for(const s of side){
   B('stone',limestone,lock+s*(span+.22),.93,.252,.437,2.489,.353);
   B('stone',cream,lock+s*(span+.22),spring,.224,.606,.238,.526);
   B('wood',tar,lock+s*.064,1.992,.281,.095,3.981,.103);
   for(const y of [.399,1.15,2.55]){
    B('iron',iron,lock+s*.96,y,.303,1.647,.153,.102);
    if(fine)for(let j=0;j<5;j++)R('brass',brass,[lock+s*(.29+j*.334),y,.35],[lock+s*(.29+j*.334),y,.383],.026,6);
   }
   lantern(lock+s*2.084,1.677,.567);
  }
  P.crest(lock,1.848,.372,1.237,bone,blue);
  B('wood',tar,lock,5.106,.235,6.19,1.048,.212);
  P.sign('THORNWATCH',lock,5.106,.358,6,.911,bone,blue);
  for(const s of side)B('brass',brass,lock,5.106+s*.493,.344,6.18,.07,.063);
 }else P.sign('THORNWATCH',lock,5.102,.253,6.08,1.075,bone,blue);

 // A single wide stair flight. The outer cheeks are deliberately closed
 // to the ground so nobody can enter the walk surface from the side.
 const dz=run/risers,rise=Y/risers;
 for(let j=0;j<risers;j++){
  const z=j*dz,h=Y-rise*j;
  if(far){
   Q('stone',limestone,[3.52,h,z],[3.52,h,z+dz],[7.28,h,z+dz],[7.28,h,z]);
   Q('stone',base,[3.52,h-rise,z+dz],[7.28,h-rise,z+dz],[7.28,h,z+dz],[3.52,h,z+dz]);
  }else{
   B('stone',course(j*3),gate,h-.119,z+dz*.5,3.722,.238,dz);
   B('stone',j%2?limestone:cream,gate,h-.038,z+dz-.006,3.283,.077,.071);
   if(fine)for(const s of side)B('brass',brass,gate+s*1.288,h+.006,z+dz*.5,.058,.012,dz-.027);
  }
 }
 for(const s of side){
  const x=gate+s*1.753;
  if(far){
   for(const k of side)Q('stone',base,[x+k*.161,-.92,0],[x+k*.161,-.92,run],[x+k*.161,.69,run],[x+k*.161,Y+.69,0]);
   Q('stone',cream,[x-.161,Y+.69,0],[x-.161,.69,run],[x+.161,.69,run],[x+.161,Y+.69,0]);
  }else{
   for(let j=0;j<risers;j++){
    const z=j*dz,h=Y-rise*j;
    B('stone',course(j*7),x,(h-.719)*.5,z+dz/2,.34,h+1.99,dz-.002);
    B('stone',limestone,x,h+.672,z+dz/2,.427,.123,dz-.011);
    if(fine){
     const face=x+s*.172;
     for(let k=1;k<h+.79;k+=.56)Q('stone',base,[face,h+.618-k,z],[face,h+.618-k,z+dz],[face,h+.638-k,z+dz],[face,h+.638-k,z]);
    }
   }
  }
  R('wood',wood,[x,Y+.854,0],[x,.854,10],.093,far?5:8);
  for(let i=0;i<5;i++){
   const v=i/4,z=v*10,y=Y*(1-v);
   if(far&&i!==4&&i!==0)continue;
   B('wood',wood,x,y+.343,z,.247,1.19,.249);
   if(!far)B('brass',brass,x,y+.751,z,.27,.117,.272);
  }
  B('stone',limestone,x,.456,10,.515,1.775,.515);
  B('wood',tar,x,1.237,10,.623,.194,.625);
  lantern(x,1.59,10);
  B('wood',wood,x,Y+1.938,-.32,.443,3.884,.447);
  if(!far){
   for(const y of [.17,.496,2.91,3.581])B('brass',brass,x,Y+y,-.32,.472,.122,.476);
   R('wood',wood,[x,Y+2.371,-.312],[x-s*.915,Y+3.394,-.312],.108,6);
  }
  lantern(x,Y+2.124,.018);
 }
 B('wood',tar,gate,Y+3.567,-.32,4.583,.367,.58);
 B('copper',copper,gate,Y+3.816,-.32,4.739,.145,.698);
 if(!far){
  P.crest(gate,Y+3.643,.065,1.24,bone,burgundy);
  for(const s of side){
   R('brass',brass,[gate+s*.672,Y+3.572,-.029],[gate+s*1.996,Y+3.572,-.029],.034,6);
   B('wood',wood,gate+s*1.752,Y+3.964,-.32,.241,.292,.241);
  }
 }

 // Ashlar parapets, timber firing steps and copper shields. The heights
 // below correspond exactly to the low and tall portions of thornBoxes.
 for(const [x,z,a,length,merlons] of walls){
  const p=(u,v,b=0)=>point(x,Y,z,a,u,v,b);
  B('stone',base,...p(0,.31),length,.624,.584,a);
  B('stone',limestone,...p(0,.672),length+.009,.122,.663,a);
  for(const u of merlons){
   B('stone',base,...p(u,1.345),1.357,1.301,.621,a);
   B('stone',cream,...p(u,2.061),1.433,.182,.712,a);
   if(far)continue;
   for(const s of side)for(let j=0;j<3;j++){
    board('stone',course(Math.floor((u+10)*5)+j),...p(u,.929+j*.42,s*.315),1.348,.403,a);
   }
   const inside=p(u,1.368,-.342);
   board('wood',wood,...inside,1.216,.176,a);
   if(fine)for(const s of side)B('iron',iron,...p(u+s*.524,1.356,-.366),.073,1.223,.04,a);
  }
  if(!far){
   for(let i=0;i<Math.floor(length/1.21);i++){
    const u=(i+.5)*length/Math.floor(length/1.21)-length/2;
    board('stone',course(i+3),...p(u,.309,.298),length/Math.floor(length/1.21)-.023,.595,a);
   }
   if(a!==0)P.crest(...p(0,-1.396,.683),1.551,bone,blue,a);
  }
 }
 // Two oxidized copper sentry caps with a segmented eave, folded seams
 // and small spear finials. Open on all sides at eye level.
 for(const s of side){
  const x=s*6.58,z=-7.82,at=(i,r,h)=>[x+r*cos((i+.5)*PI/4),Y+h,z+r*sin((i+.5)*PI/4)];
  for(const k of side)for(const j of side){
   const a=x+1.31*k,b=z+1.36*j;
   B('wood',wood,a,Y+1.66,b,.224,3.324,.224);
   if(far)continue;
   for(const v of [.206,2.73,3.139])B('brass',brass,a,Y+v,b,.261,.103,.261);
   if(fine){
    R('wood',wood,[a,Y+2.544,b],[a-k*.682,Y+3.239,b],.081,6);
    R('wood',wood,[a,Y+2.544,b],[a,Y+3.241,b-j*.682],.081,6);
   }
  }
  for(let j=0;j<8;j++){
   const q=j+1;
   const strip=(kind,c,r,h,R,H)=>Q(kind,c,at(j,r,h),at(j,R,H),at(q,R,H),at(q,r,h));
   T('wood',tar,[x,Y+3.244,z],at(j,2.427,3.244),at(q,2.427,3.244));
   strip('wood',wood,2.427,3.244,2.427,3.517);
   strip('copper',j%2?copper:deep,2.427,3.517,1.501,3.991);
   strip('copper',j%2?deep:0x306455,1.501,3.991,.235,6.081);
   if(!far){
    strip('brass',brass,2.444,3.392,2.444,3.483);
    R('copper',0x749181,at(j,2.438,3.538),at(j,1.528,4.00),.044,5);
    R('copper',0x749181,at(j,1.528,4.00),at(j,.217,6.124),.04,5);
    if(fine)for(let l=1;l<6;l++){
     const m=l/6,rad=1.524-m*1.266,high=3.991+m*2.09;
     strip('copper',0x285047,rad+.016,high-.027,rad-.007,high+.013);
    }
   }
  }
  R('brass',brass,[x,Y+5.983,z],[x,Y+6.433,z],.349,8,.145);
  R('brass',gold,[x,Y+6.431,z],[x,Y+7.091,z],.158,6,.017);
  if(!far){
   R('iron',iron,[x,Y+3.241,z+.7],[x,Y+2.905,z+.7],.021,5);
   lantern(x,Y+2.575,z+.7);
  }
 }
 // Signal mast, reefed awning and forked black pennant. The gold binding
 // traces each fold and both halves of the split fly.
 const mz=-8.77;
 R('wood',wood,[0,Y,mz],[0,Y+8.21,mz],.176,far?6:10,.099);
 R('brass',gold,[0,Y+8.15,mz],[0,Y+8.611,mz],.144,8,.03);
 const fly=(t,v)=>{
  const f=.065*t+.422*Math.max(0,t-.596)*Math.max(0,1-2*Math.abs(v-.5));
  return [4.47*(t-f),Y+8.05-v*2.347-.34*t+.108*t*sin(8.34*t),mz+.127+.32*t*sin(9.35*t+.419*v)];
 };
 const folds=far?6:low?10:18;
 for(let j=0;j<folds;j++){
  const l=j/folds,r=(j+1)/folds;
  for(const [a,b,c] of [[0,.045,brass],[.045,.5,blue],[.5,.955,blue],[.955,1,brass]])
   Q('cloth',c,fly(l,a),fly(l,b),fly(r,b),fly(r,a));
 }
 // The hoist is planar under its two-sided stamped pirate seal.
 P.crest(1.298,Y+6.819,mz+.309,1.767,bone,blue);
 P.crest(1.298,Y+6.819,mz-.035,1.767,bone,blue,PI);
 for(const s of side){
  const x=s*4.4;
  B('wood',wood,x,Y+1.778,-8.02,.267,3.581,.303);
  if(!far){
   R('rope',hemp,[x,Y+3.447,-8.02],[0,Y+5.657,mz],.034,5);
   for(const v of [.17,.379,3.241])B('brass',brass,x,Y+v,-8.02,.291,.091,.33);
  }
  crate(s*3.17,Y,-6.08,s*.12,1.266,1.127,1.067);
 }
 crate(-3.17,Y+1.127,-6.08,-.12,1.216,.818,.979);
 B('wood',tar,0,Y+3.39,-8.02,9.239,.187,.221);
 const edge=(t,z)=>[(t-.5)*9.369,Y+3.543-.277*sin(PI*t)+(-z-8.02)*.466,z];
 const count=far?5:17;
 for(let i=0;i<count;i++){
  const a=i/count,b=(i+1)/count,color=i%4===0?0xbb975a:burgundy;
  Q('cloth',color,edge(a,-7.9),edge(b,-7.9),edge(b,-9.926),edge(a,-9.926));
  if(!far){
   const [x,h,z]=edge((a+b)/2,-7.9);
   T('cloth',color,edge(a,-7.9),[x,h-.35,z+.036],edge(b,-7.9));
  }
 }

 // Lower courtyard. Two offset barricades break up fire across the apron
 // while leaving a straight approach from the foot of the stair.
 for(const [x,z,w,d,a,lo,hi] of thornBoxes.slice(5,7)){
  const pt=(u,h,v)=>point(x,0,z,a,u,h,v);
  B('wood',wood,x,(lo+hi)*.5,z,w,hi-lo,d,a);
  if(far)continue;
  for(const s of side){
   for(let j=0;j<5;j++)board('wood',deck[j],...pt(0,hi*(j+.5)/5,s*(d/2+.008)),w-.044,hi/5-.018,a);
   for(const u of [-w*.45,0,w*.45])B('iron',iron,...pt(u,hi*.5,s*(d/2+.039)),.118,hi+.126,.072,a);
   B('wood',wood,...pt(0,hi-.062,s*(d/2+.015)),w+.021,.137,.202,a);
  }
  P.crest(...pt(0,hi*.52,d/2+.083),.847,bone,blue,a);
 }
 const cask=(x,z)=>{
  const c=(k,col,h,l,ra,rb,n=low?8:14)=>R(k,col,[x,h,z],[x,l,z],ra,n,rb);
  c('wood',oak,-.19,.693,.539,.638);
  c('wood',wood,.688,1.378,.636,.528);
  if(far)return;
  for(const y of [.107,.466,.915,1.241]){
   const r=.645-Math.abs(y-.693)*.146;
   c('iron',iron,y-.043,y+.043,r+.011,r+.011);
  }
  c('wood',oak,1.374,1.391,.479,.479);
 };
 cask(1.31,8.4);
 if(fine){
  // Climbing thorns take hold in the mortar joints and cascade around
  // the jambs. Leaf surfaces follow the actual wall planes.
  for(let j=0;j<9;j++){
   const u=[-8.27,-7.53,-5.6,-4.84,.72,1.08,2.784,7.688,8.137][j];
   const z=Math.abs(u)>7.3?.338:.146;
   const n=7+Math.floor(rand(j)*18);
   let last=[u,5.888,z+.061];
   for(let i=0;i<n;i++){
    const x=u+.122*sin((i+j)*.819),y=5.93-i*.184;
    const end=[x,y,z+.084*rand(i+j)];
    R('wood',0x504424,last,end,.024,4);last=end;
    for(const s of side){
     const w=s*(.127+.163*rand(j+i*71)),h=y-.207*rand(j*122+i);
     const v=[x+w*.418,h+.044,z+.13],mid=[x+w*.574,h-.076,z+.175],tip=[x+w,h-.213,z+.086];
     T('leaf',0x456037,end,v,mid);T('leaf',0x55703c,v,tip,mid);
     T('leaf',0x274428,end,mid,[x+w*.21,h-.179,z+.122]);
    }
   }
  }
 }
}
