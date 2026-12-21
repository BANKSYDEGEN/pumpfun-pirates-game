// All pieces share the room's batched materials and the furniture collision layout.
import {tables,casks,seats,pool,dart} from './layout.js';

export function furnishings({box,cyl,beam,ball,ring,low,rand}){
 const {sin,cos,PI}=Math,half=PI*.5,tau=PI*2,signs=[-1,1];
 const brass=0xefad55, edge=0xffd78c, antique=0xb67138, copper=0xc67540, iron=0x43332e,
       oak=0x9b5531, chestnut=0x71341f, mahogany=0x57251c, walnut=0x402219, ebony=0x241618,
       cream=0xffedc3, red=0xa72d2b, teal=0x077970, midnight=0x123239, felt=0x09806d;
 const enamel=[0xc64131,0x159d8b,0x295bb4,0x9b4d97];
 const barrelWood=[0x9f5931,0xbb7043,0x894526,0xb06336,0x975633];
 const wood='wood',metal='metal',raw='plain',cloth='fabric',lit='glow';
 const n=low?10:16;
 function disk(x,y,z,r,h,c,m=metal,N=n){cyl(x,y,z,r,r,h,c,m,N)}
 function end(x,y,z,r,h,c,m=metal,N=n){cyl(x,y,z,r,r,h,c,m,N,0,half)}
 function rod(x,y,z,r,d,c,m=metal,N=8){cyl(x,y,z,r,r,d,c,m,N,half)}
 function tray(x,y,z,r){
  disk(x,y+.009,z,r,.018,antique,metal,16);
  disk(x,y+.021,z,r*.98,.009,edge,metal,16);
  disk(x,y+.027,z,r*.86,.006,copper,metal,16);
 }
 function tankard(x,y,z,id,flip=1,scale=1){
  const k=scale;
  const band=(h,r,d,c,m)=>disk(x,y+h*k,z,r*k,d*k,c,m,low?7:10);
  cyl(x,y+.143*k,z,.105*k,.12*k,.264*k,oak,wood,low?7:10);
  band(.027,.128,.039,brass);band(.255,.115,.036,edge);
  band(.142,.121,.132,antique);
  band(.142,.123,.101,id===null?iron:enamel[id],metal);
  // Rivets and the hand-bent squared handle.
  for(const s of signs)box(x+flip*.16*k,y+(.142+s*.073)*k,z,.116*k,.027*k,.032*k,brass,metal);
  box(x+flip*.213*k,y+.142*k,z,.032*k,.17*k,.035*k,edge,metal);
  band(.274,.097,.016,cream,raw);
  if(!low){
   for(const s of signs)box(x,y+.142*k,z+s*.123*k,.047*k,.047*k,.009*k,edge,metal,0,0,PI/4);
   for(const [a,b,r] of [[-.053,.026,.05],[.023,-.039,.06],[.029,.069,.046]])bandFoam(a,b,r);
  }
  function bandFoam(a,b,r){disk(x+a*k,y+.283*k,z+b*k,r*k,.034*k,0xfff8da,raw,7)}
 }
 // A handful of bottle profiles and different vintages break up the ranks.
 const glass=[0x147767,0x853f24,0x154e59,0xc47126,0x953127,0x08665c,0x455139];
 const tones=[0x63dec0,0xffb350,0x7bd5d3,0xffd465,0xff8555,0x60c29f,0xc6bf6c];
 function bottle(x,y,z,id,h=.52,k=1,litFromBehind=false){
  const c=glass[id],r=(id===0||id===4?.103:id===1?.123:.084)*k,N=low?6:8;
  const part=(base,top,rt,rb,col,m=raw)=>cyl(x,y+h*(base+top)*.5,z,rt*r,rb*r,h*(top-base),col,m,N);
  part(0,.58,1,1,c);
  part(.58,.75,.38,1,c);
  part(.75,.96,.38,.38,c);
  part(.89,1,.51,.51,id%3===0?red:brass,metal);
  if(!low||!litFromBehind){
   part(.166,.416,1.015,1.015,id%3===2?edge:cream);
   box(x-r*1.02,y+h*.296,z,.007,.068,.065,id%2?red:midnight,raw,0,0,0);
   if(!low&&litFromBehind)box(x-r*.865,y+h*.35,z-r*.51,.016,.45*h,.014,tones[id],lit);
  }else part(.21,.35,1.03,1.03,edge);
 }
 function serviceTap(z){
  const x=11.17;
  box(x,1.034,z,.48,.028,1,iron,metal);
  for(let i=-5;i<=5;i++)box(x-.07,1.05,z+i*.076,.27,.011,.023,antique,metal);
  disk(x+.106,1.075,z,.123,.058,brass);
  disk(x+.106,1.23,z,.072,.30,copper);
  rod(x+.106,1.39,z,.083,.94,brass,metal,12);
  for(const s of signs)rod(x+.106,1.39,z+s*.47,.091,.045,edge);
  for(let i=-1;i<=1;i++){
   const v=z+i*.3;
   end(x-.005,1.389,v,.049,.236,brass);
   disk(x-.115,1.327,v,.025,.127,edge,metal,8);
   disk(x-.076,1.49,v,.018,.185,iron,metal,7);
   cyl(x-.076,1.606,v,.049,.026,.143,enamel[i+1],raw,8);
   disk(x-.076,1.679,v,.052,.024,edge,metal,8);
  }
 }
 function bar(){
  const Z=-.6,X=11.205;
  box(X,.463,Z,.72,.925,10.64,mahogany);
  for(const [x,y,w,h,d,c,m] of [
   [X,.069,.826,.138,10.72,walnut],[X,.163,.78,.047,10.71,oak],
   [X,.851,.789,.116,10.72,walnut],[X,.921,.854,.049,10.765,brass,metal],
   [X,.963,.89,.06,10.8,chestnut]
  ])box(x,y,Z,w,h,d,c,m);
  // Three runs of polished boards with a brass bullnose.
  for(let i=-1;i<=1;i++)box(X+i*.296,1.004,Z,10.8,.032,.292,i===0?0xad6132:0x99502c,wood,half);
  rod(10.762,.983,Z,.026,10.76,brass);
  rod(10.615,.205,Z,.033,10.41,brass);
  const bay=10.56/5;
  for(let j=0;j<=5;j++){
   const z=Z+(j-2.5)*bay;
   box(10.826,.502,z,.107,.651,.155,oak);
   for(const y of [.25,.757])box(10.81,y,z,.136,.067,.183,antique,metal);
   end(10.71,.205,z,.021,.236,antique);
   rod(10.615,.205,z,.044,.063,edge);
   if(j===5)break;
   const v=z+bay/2;
   box(10.839,.497,v,.035,.52,1.832,teal,cloth);
   for(const s of signs){
    box(10.809,.496+s*.257,v,.053,.052,1.875,oak);
    box(10.809,.496,v+s*.91,.053,.528,.049,oak);
    if(!low)box(10.8,.496+s*.202,v,.034,.018,1.68,brass,metal);
   }
   box(10.807,.496,v,.035,.231,.231,brass,metal,0,PI/4);
   box(10.789,.496,v,.029,.161,.161,mahogany,wood,0,PI/4);
   end(10.767,.496,v,.047,.021,edge,metal,8);
  }
  for(const s of signs){
   const z=Z+s*5.319;
   box(X,.498,z,.603,.561,.036,oak);
   box(X,.498,z+s*.015,.52,.471,.031,teal,cloth);
   box(X,.498,z+s*.035,.206,.206,.027,brass,metal,0,0,PI/4);
  }
  for(const z of [-3.52,2.68])serviceTap(z);
  for(const [z,dir] of [[-4.77,1],[-1.86,-1],[.975,1],[3.95,1]]){
   tray(X,1.02,z,.297);
   tankard(X-.067,1.05,z-.102,null,dir,.82);
   bottle(X+.1,1.05,z+.121,z<0?0:3,.425,.76);
  }
  // Service bell on the delivery ledger, with the centre kept clear for the barkeep.
  box(X,1.047,-.74,.47,.054,.56,midnight,wood,.055);
  box(X,1.087,-.74,.44,.027,.534,cream,raw,.055);
  for(let j=-3;j<=3;j++)box(X,1.102,-.74+j*.051,.338,.004,.006,0x985731,raw,.055);
  disk(X,1.046,-.193,.133,.05,mahogany,wood);
  disk(X,1.081,-.193,.122,.028,edge);
  ball(X,1.085,-.193,.113,.106,.113,brass,metal);
  disk(X,1.207,-.193,.025,.048,iron);
  disk(X,1.234,-.193,.059,.02,edge);
  backBar();
 }
 function backBar(){
  const Z=-.6;
  // The menu sits on the centre bay. The side bays house the two reserve barrels.
  box(14.546,2.78,Z,.275,5.56,10.55,walnut);
  box(14.397,2.95,Z,.05,4.88,10.27,midnight,cloth);
  box(14.242,.51,Z,.84,1.02,10.605,walnut);
  for(let i=0;i<10;i++){
   const z=Z+(i-4.5)*1.037;
   box(13.807,.535,z,.072,.861,.979,oak);
   box(13.767,.535,z,.041,.703,.82,chestnut);
   end(13.717,.767,z+(i%2?-.323:.323),.049,.092,brass,metal,8);
  }
  for(const [y,x,w,h,d,c,m] of [
   [1.04,14.17,1.064,.152,10.694,oak,wood],[1.046,13.62,.059,.043,10.676,brass,metal],
   [5.437,14.179,.692,.156,10.644,oak,wood],[5.535,14.125,.744,.075,10.73,brass,metal],
   [5.62,14.125,.862,.112,10.809,mahogany,wood]
  ])box(x,y,Z,w,h,d,c,m);
  const uprights=[-5.2,-2.83,-.944,.944,2.83,5.2];
  for(const u of uprights){
   const h=Math.abs(u)<1?2.12:4.29,z=Z+u;
   box(14.121,1.12+h/2,z,.535,h,.178,oak);
   box(13.833,1.12+h/2,z,.061,h,.087,chestnut);
   box(13.794,1.12+h/2,z,.019,h,.021,brass,metal);
   for(const y of [1.199,1.074+h])box(14.06,y,z,.633,.115,.249,brass,metal);
  }
  for(let i=0;i<5;i++){
   const a=Z+uprights[i]+.09,b=Z+uprights[i+1]-.09,z=(a+b)/2,w=b-a;
   for(let j=0;j<3;j++){
    const y=1.116+.691*j;
    box(14.354,y+.312,z,.043,.61,w-.02,0x633d26,wood);
    if(j){
     box(14.115,y-.05,z,.534,.095,w,chestnut);
     box(13.839,y-.035,z,.035,.032,w,brass,metal);
    }
    box(14.306,y+.042,z,.066,.081,w-.048,0xffba54,lit);
    box(14.31,y+.561,z,.052,.021,w-.042,0xf49b37,lit);
    const count=low?4:i===0||i===4?7:6;
    for(let k=0;k<count;k++){
     const id=Math.floor(rand()*glass.length),v=a+(k+.5)*w/count;
     const h=.375+rand()*.193;
     bottle(14.063+(rand()-.5)*.136,y,v,id,h,.98,true);
    }
   }
  }
  box(14.085,3.146,Z,.612,.114,10.39,oak);
  box(13.769,3.142,Z,.027,.043,10.4,edge,metal);
  box(14.277,4.36,Z,.197,2.294,5.52,walnut);
  for(const s of signs){
   const z=Z+s*4.02;
   box(14.29,4.258,z,.104,2.035,2.14,0x075454,cloth);
   for(const t of signs){
    beam([14.117,5.263,z+t*.505],[14.117,4.807,z+t*1.051],.131,.112,oak);
    beam([14.056,5.25,z+t*.421],[14.056,4.731,z+t*1.037],.041,.043,brass,metal);
    box(14.017,3.422,z+t*.46,.77,.393,.147,chestnut,wood,0,-t*.27);
   }
   box(14.08,3.344,z,.729,.174,1.617,walnut);
   end(14.023,4.157,z,.728,.632,oak,wood,22);
   end(13.724,4.157,z,.738,.105,iron,metal,22);
   end(13.664,4.157,z,.68,.038,brass,metal,22);
   end(13.63,4.157,z,.633,.05,oak,wood,22);
   for(let i=-3;i<=3;i++)box(13.599,4.157,z+i*.154,.014,Math.sqrt(.618**2-(i*.154)**2)*2,.011,walnut);
   end(13.582,4.241,z,.265,.036,antique,metal,16);
   end(13.558,4.241,z,.231,.029,midnight,cloth,16);
   box(13.529,4.241,z,.036,.187,.187,brass,metal,0,PI/4);
   for(const y of [4.175,4.311])end(13.508,y,z,.04,.031,cream,raw,7);
   end(13.553,3.803,z,.081,.151,brass);
   disk(13.499,3.767,z,.048,.156,edge);
  }
 }
 function poolRoom(x,z){
  for(const dx of signs)for(const dz of signs){
   const u=x+dx*1.64,v=z+dz*.873;
   disk(u,.06,v,.179,.118,walnut,wood,10);
   disk(u,.135,v,.156,.057,brass,metal,10);
   cyl(u,.289,v,.106,.148,.27,chestnut,wood,10);
   disk(u,.437,v,.169,.06,antique,metal,10);
   box(u,.56,v,.344,.24,.348,oak);
  }
  box(x,.729,z,3.928,.344,2.242,mahogany);
  box(x,.603,z,3.948,.035,2.265,brass,metal);
  box(x,.833,z,4,.039,2.332,oak);
  box(x,.898,z,4.036,.089,2.363,walnut);
  box(x,.948,z,4.081,.043,2.399,brass,metal);
  box(x,.984,z,4.087,.054,2.404,oak);
  box(x,.998,z,3.754,.04,2.053,0x0a3c36,raw);
  box(x,1.012,z,3.613,.028,1.913,felt,raw);
  box(x-.87,1.027,z,.008,.002,1.861,0x58af8b,raw);
  for(const s of signs){
   box(x+s*1.831,1.036,z,.087,.086,1.701,0x056256,raw);
   box(x+s*1.96,1.038,z,.173,.102,2.18,oak);
   box(x+s*2.038,1.09,z,.024,.01,2.047,edge,metal);
   box(x,1.038,z+s*1.113,3.946,.102,.18,oak);
   box(x,1.091,z+s*1.19,3.75,.011,.022,edge,metal);
   for(const j of signs)box(x+j*.898,1.035,z+s*.987,1.579,.085,.096,0x056256,raw);
   for(const u of [-1.36,-.903,-.45,.45,.903,1.36])
    box(x+u,1.091,z+s*1.106,.036,.009,.036,cream,raw,PI*.25);
   for(const w of [-.49,0,.49])box(x+s*1.947,1.091,z+w,.036,.009,.036,cream,raw,PI*.25);
   for(const j of [-1,0,1]){
    const u=x+1.836*j,v=z+s*1;
    disk(u,1.068,v,.143,.062,brass,metal,16);
    disk(u,1.101,v,.126,.009,ebony,raw,16);
    disk(u,1.107,v,.092,.005,0x070707,raw,16);
    box(x+1.707*j,.724,z+s*1.128,.237,.168,.037,antique,metal);
    box(x+1.707*j,.724,z+s*1.152,.107,.107,.017,iron,metal,0,0,.7854);
   }
  }
  // A real nine-ball diamond set in the same order as the playable break.
  const balls=[0xfff6cd,0xfbb700,0x055ee9,0xe32323,0x6d239b,0xed591e,0x029b6e,0x9e122b,0x17141c,0xf9b60d];
  const rack=[[1],[4,5],[2,9,3],[6,7],[8]];
  function spot(u,v,id){
   disk(u,1.0276,v,.042,.002,0x073e38,raw,9);
   ball(u,1.082,v,.056,.056,.056,balls[id]);
   if(id)disk(u,1.136,v,id===9?.034:.021,.004,cream,raw,8);
  }
  spot(x-.871,z,0);
  rack.forEach((a,i)=>a.forEach((id,j)=>spot(x+.439+.098*i,z+(j-(a.length-1)*.5)*.113,id)));
  for(const s of signs){
   const a=z+.612*s,b=x+.699*s;
   const point=t=>[b+s*t,1.048,a+t*.069];
   beam(point(-1.043),point(.41),.026,.03,cream);
   beam(point(.41),point(.809),.037,.036,s>0?red:midnight);
   beam(point(.809),point(.857),.04,.041,brass,metal);
   beam(point(-1.062),point(-1.043),.024,.024,0x1881ce,raw);
  }
  box(x+1.208,1.126,z+1.107,.078,.074,.078,0x1d80cf,raw,.22);
  disk(x+1.208,1.164,z+1.107,.019,.003,0x243372,raw,8);
 }
 function dice(x,z,y,yaw,id){
  const a=.17;
  box(x,y+a/2,z,a,a,a,cream,raw,yaw);
  const pips=[[[0,0]],[[-1,-1],[1,1]],[[0,0],[-1,-1],[1,1]],
   [[-1,-1],[1,-1],[-1,1],[1,1]],[[0,0],[-1,-1],[1,-1],[-1,1],[1,1]],
   [[-1,-1],[-1,0],[-1,1],[1,-1],[1,0],[1,1]]];
  for(const [m,k] of pips[id-1]){
   const u=x+.044*(m*cos(yaw)+k*sin(yaw)),v=z+.044*(-m*sin(yaw)+k*cos(yaw));
   disk(u,y+.171,v,.014,.003,id===1?red:ebony,raw,6);
  }
  for(let j=0;j<4;j++){
   const q=yaw+j*half;
   for(const [m,k] of pips[(j+(id===1?1:0))%4]){
    box(x+.043*m*cos(q)+.086*sin(q),y+.085+k*.043,z+.086*cos(q)-.043*m*sin(q),
     .023,.023,.003,ebony,raw,q,0,.785);
   }
  }
 }
 function table(x,z,kind){
  const play=kind==='dice';
  disk(x,.046,z,.451,.086,walnut,wood);
  cyl(x,.137,z,.201,.419,.106,chestnut,wood,n);
  disk(x,.209,z,.225,.063,antique);
  cyl(x,.413,z,.15,.187,.354,oak,wood,n);
  disk(x,.592,z,.202,.055,brass);
  cyl(x,.669,z,.452,.188,.117,chestnut,wood,n);
  const N=low?16:28;
  disk(x,.732,z,.794,.102,walnut,wood,N);
  disk(x,.78,z,.843,.034,brass,metal,N);
  disk(x,.819,z,.856,.058,oak,wood,N);
  disk(x,.852,z,.792,.013,antique,metal,N);
  disk(x,.861,z,.771,.013,chestnut,wood,N);
  disk(x,.87,z,.509,.015,brass,metal,N);
  disk(x,.878,z,.483,.012,play?0x952638:midnight,cloth,N);
  for(let j=0;j<8;j++){
   const a=tau*j/8;
   box(x+.711*sin(a),.869,z+.711*cos(a),.051,.007,.051,edge,metal,a+.785);
  }
  if(play){
   dice(x-.179,z-.093,.885,.34,5);
   dice(x+.138,z-.131,.885,-.21,1);
   dice(x+.034,z+.141,.885,.51,6);
   for(const s of signs){
    const u=x+s*.465,v=z+s*.416;
    tankard(u,.868,v,null,s,.88);
   }
   // Three low piles of brass pieces at the edge of the cloth.
   for(const [a,b,h] of [[.42,-.414,.055],[.502,-.376,.026],[.52,-.47,.073]]){
    disk(x+a,.868+h*.5,z+b,.046,h,antique,metal,9);
    disk(x+a,.874+h,z+b,.046,.013,edge,metal,9);
   }
  }else{
   tray(x,.884,z,.413);
   for(let j=0;j<4;j++){
    const s=j%2?1:-1;
    tankard(x+s*.163,.914,z+(j<2?-.164:.164),j,s);
   }
   bottle(x-.467,.868,z+.426,2,.451,.841);
  }
 }
 function chair({x,z,yaw,table}){
  const bar=table<0,ax=cos(yaw),az=-sin(yaw),seat=bar?red:tables[table][2]==='dice'?0xb53f35:teal;
  function p(u,h,v){return [x+ax*u-az*v,h,z+az*u+ax*v]}
  function board(u,h,v,w,d,b,c,m=wood){box(...p(u,h,v),w,d,b,c,m,yaw)}
  for(const a of signs){
   for(const b of signs){
    beam(p(.227*a,.008,.227*b),p(.163*a,.42,.163*b),.061,.061,chestnut);
    if(!low)board(.221*a,.053,.221*b,.065,.046,.066,antique,metal);
   }
   board(a*.201,.18,0,.042,.039,.406,oak);
   board(0,.158,a*.205,.406,.044,.039,bar?brass:oak,bar?metal:wood);
  }
  if(bar){
   disk(x,.408,z,.286,.079,mahogany,wood);
   disk(x,.449,z,.292,.037,brass);
   cyl(x,.493,z,.262,.283,.059,seat,cloth,n);
  }else{
   board(0,.412,0,.536,.081,.533,oak);
   board(0,.455,0,.541,.019,.535,antique,metal);
   board(0,.492,.01,.501,.059,.482,seat,cloth);
   for(const a of signs){
    board(.227*a,.691,-.25,.067,.665,.068,chestnut);
    board(.227*a,1.032,-.25,.076,.048,.078,brass,metal);
   }
   board(0,.859,-.256,.445,.235,.052,oak);
   board(0,.852,-.256,.319,.145,.074,seat,cloth);
   board(0,.999,-.253,.492,.057,.088,chestnut);
   box(...p(0,.85,-.297),.074,.074,.017,brass,metal,yaw,0,PI/4);
  }
 }
 function cask(x,z,id){
  const N=low?10:14;
  cyl(x,.34,z,.601,.476,.663,barrelWood[id%5],wood,N);
  cyl(x,.995,z,.48,.601,.652,barrelWood[(id+2)%5],wood,N);
  if(!low)for(let j=0;j<N;j++){
   const a=j*tau/N,p=(r,y)=>[x+sin(a)*r,y,z+cos(a)*r];
   beam(p(.477,.015),p(.602,.675),.012,.01,walnut);
   beam(p(.602,.675),p(.481,1.32),.012,.01,walnut);
  }
  for(const [y,r] of [[.12,.51],[.456,.578],[.901,.577],[1.22,.509]]){
   cyl(x,y,z,r+(y>.66?-.007:.007),r+(y>.66?.007:-.007),.083,iron,metal,N);
   if(!low)disk(x,y,z,r+.005,.014,antique,metal,N);
  }
  disk(x,1.317,z,.481,.047,chestnut,wood,N);
  disk(x,1.343,z,.421,.014,oak,wood,N);
  for(const i of [-2,-1,0,1,2])box(x,1.351,z+i*.145,2*Math.sqrt(.413**2-(i*.145)**2),.004,.012,walnut);
  disk(x-.169,1.359,z+.141,.073,.029,antique,metal,8);
  disk(x-.169,1.383,z+.141,.048,.029,oak,wood,8);
 }
 function darts(x,z){
  // The painted playing face is mounted separately on the centre boss at x = -14.45.
  const u=x-.119;
  box(u,1.671,z,.144,2.707,2.453,walnut);
  box(u+.075,1.689,z,.047,2.196,2.267,teal,cloth);
  for(const s of signs){
   box(u+.064,1.689,z+s*1.179,.168,2.697,.138,oak);
   box(u+.153,1.689,z+s*1.167,.029,2.632,.038,brass,metal);
   box(u+.087,1.697+s*1.263,z,.183,.161,2.509,chestnut);
   box(u+.18,1.697+s*1.214,z,.022,.041,2.423,brass,metal);
   for(const t of signs)box(u+.104,1.712+s*.883,z+t*.85,.063,.207,.207,brass,metal,0,PI/4);
  }
  end(x+.006,1.72,z,.967,.038,walnut,wood,28);
  end(x+.03,1.72,z,.843,.031,antique,metal,28);
  end(x+.054,1.72,z,.805,.031,midnight,cloth,28);
  ring(x+.075,1.72,z,.699,.019,edge,metal,0,half);
  box(x+.118,.713,z,.285,.103,1.877,oak);
  box(x+.26,.724,z,.019,.043,1.876,brass,metal);
  for(const s of signs)for(let j=0;j<3;j++){
   const v=z+s*(.73+.116*j);
   disk(x+.131,.87,v,.012,.232,brass,metal,6);
   for(const q of [0,half])box(x+.131,1.015,v,.086,.123,.011,s>0?red:teal,raw,q);
  }
 }
 bar();poolRoom(...pool);darts(...dart);
 for(const t of tables)table(...t);
 for(const s of seats)chair(s);
 casks.forEach(([x,z],j)=>cask(x,z,j));
}
