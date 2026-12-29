// All pieces share the room's batched materials and the furniture collision layout.
import {tables,casks,seats,pool,dart,poolHeight} from './layout.js';

export function furnishings({box,cyl,beam,ball,mesh,low,rand}){
 const {sin,cos,PI}=Math,half=PI*.5,tau=PI*2,signs=[-1,1];
 const brass=0xefad55, edge=0xffd78c, antique=0xb67138, copper=0xc67540, iron=0x43332e,
       oak=0x9b5531, chestnut=0x71341f, mahogany=0x57251c, walnut=0x402219, ebony=0x241618,
       cream=0xffedc3, red=0xa72d2b, teal=0x08716d, midnight=0x123239, felt=0x109884;
 const enamel=[0xc64131,0x159d8b,0x295bb4,0x9b4d97];
 const barrelWood=[0x9f5931,0xbb7043,0x894526,0xb06336,0x975633];
 const wood='wood',metal='metal',raw='plain',cloth='fabric',lit='glow';
 const n=low?10:16;
 // Group small castings by finish. Open profiles omit hidden end caps
 // between bands, and share the same material batches as the rest of the hall.
 const details=new Map();
 function batch(c,m){
  const key=m+c;
  if(!details.has(key))details.set(key,{p:[],ix:[],uv:[],c,m});
  return details.get(key);
 }
 function plate(c,m,...points){
  const {p,ix,uv}=batch(c,m),start=p.length/3;
  for(const [x,y,z] of points){p.push(x,y,z);uv.push((x+z)/3,y+z*.4)}
  for(let i=2;i<points.length;i++)ix.push(start,start+i-1,start+i);
 }
 function turn(x,y,z,profile,c,m=metal,N=n){
  const {p,ix,uv}=batch(c,m),start=p.length/3;
  for(let j=0;j<profile.length;j++){
   const [h,r]=profile[j];
   for(let i=0;i<N;i++){
    const a=tau*i/N;
    p.push(x+sin(a)*r,y+h,z+cos(a)*r);
    uv.push(r*sin(a),r*cos(a)+h);
    if(!j)continue;
    const u=start+j*N+i,v=start+j*N+(i+1)%N;
    ix.push(u-N,v-N,u,v-N,v,u);
   }
  }
 }
 function lid(x,y,z,r,c,m=metal,N=n){
  const pts=[];
  for(let i=0;i<N;i++)pts.push([x+r*sin(i*tau/N),y,z+r*cos(i*tau/N)]);
  plate(c,m,...pts);
 }
 // Two-tone compass points in the counter, table rims and barrel heads.
 function rose(point,r,light,dark,m=metal){
  for(let i=0;i<8;i++){
   const a=i*PI/4,d=i%2?r*.61:r;
   const tip=point(d*sin(a),d*cos(a));
   for(const s of signs){
    const b=a+s*PI/8;
    plate(s===1?light:dark,m,point(0,0),tip,point(.245*r*sin(b),.245*r*cos(b)));
   }
  }
 }
 // Thin fillets, arches and painted rings, without extra torus meshes.
 function ribbon(point,r,w,c,m=metal,count=32,A=0,B=tau){
  function at(i,d){
   const a=A+(B-A)*i/count;
   return point(d*sin(a),d*cos(a));
  }
  for(let i=0;i<count;i++)plate(c,m,at(i,r-w),at(i,r),at(i+1,r),at(i+1,r-w));
 }
 function disk(x,y,z,r,h,c,m=metal,N=n){cyl(x,y,z,r,r,h,c,m,N)}
 function end(x,y,z,r,h,c,m=metal,N=n){cyl(x,y,z,r,r,h,c,m,N,0,half)}
 function rod(x,y,z,r,d,c,m=metal,N=8){cyl(x,y,z,r,r,d,c,m,N,half)}
 function tray(x,y,z,r){
  const N=low?12:20;
  turn(x,y,z,[[0,r*.91],[.043,r],[.043,r*.94],[.03,r*.88]],brass,metal,N);
  lid(x,y+.03,z,r*.88,copper,metal,N);
 }
 // Repeat the four Tankard Echo symbols in the same order as the game.
 function badge(point,id){
  const line=(a,b,u,v)=>{
   const r=.0036/Math.hypot(u-a,v-b),dx=(v-b)*r,dy=(a-u)*r;
   plate(cream,raw,point(a-dx,b-dy),point(u-dx,v-dy),point(u+dx,v+dy),point(a+dx,b+dy));
  };
  if(id===0){
   ribbon((a,b)=>point(a,b+.031),.011,.006,cream,raw,8);
   line(0,.025,0,-.034);line(-.024,.011,.024,.011);
   for(const s of signs){
    line(0,-.033,s*.029,-.017);
    plate(cream,raw,point(.033*s,-.004),point(.033*s,-.024),point(.015*s,-.017));
   }
  }else if(id===1)rose(point,.043,cream,cream,raw);
  else if(id===2){
   ribbon(point,.032,.006,cream,raw,12);
   for(let j=0;j<4;j++){
    const a=sin(j*PI/4)*.042,b=cos(j*PI/4)*.042;
    line(-a,-b,a,b);
   }
  }else for(const h of [-.023,0,.023]){
   line(-.037,h,-.02,h+.009);line(-.02,h+.009,.02,h-.009);line(.02,h-.009,.037,h);
  }
 }
 function tankard(x,y,z,id,flip=1,scale=1){
  const k=scale,N=low?8:12;
  const band=(a,b,r,t,c,m=metal)=>turn(x,y,z,[[a*k,r*k],[b*k,t*k]],c,m,N);
  band(0,.042,.128,.126,brass);
  band(.042,.24,.126,.109,oak,wood);
  band(.24,.273,.109,.115,edge);
  band(.273,.274,.115,.099,brass);
  band(.074,.209,.126,.118,antique);
  band(.087,.196,.128,.121,id===null?iron:enamel[id],raw);
  const steps=low?5:8;
  function handle(i,r,w){
   const a=i*PI/steps;
   return [x+flip*k*(.102+(.11+r)*sin(a)),y+k*(.141+(.073+r)*cos(a)),z+k*w];
  }
  for(let i=0;i<steps;i++)for(const s of signs){
   const r=.013*s,w=.016*s;
   plate(s>0?edge:antique,metal,handle(i,r,-w),handle(i,r,w),handle(i+1,r,w),handle(i+1,r,-w));
   plate(brass,metal,handle(i,-r,w),handle(i,r,w),handle(i+1,r,w),handle(i+1,-r,w));
  }
  lid(x,y+.274*k,z,.099*k,cream,raw,N);
  if(id!==null)for(const s of signs)badge((a,b)=>[x+a*k,y+(.141+b)*k,z+s*.13*k],id);
  if(!low){
   if(id===null)for(const s of signs)box(x,y+.142*k,z+s*.123*k,.047*k,.047*k,.009*k,edge,metal,0,0,PI/4);
   for(const [a,b,r] of [[-.053,.026,.055],[.023,-.039,.06],[.029,.069,.046]]){
    turn(x+a*k,y,z+b*k,[[.272*k,r*k],[.304*k,r*.71*k]],0xfff8da,raw,6);
    lid(x+a*k,y+.304*k,z+b*k,r*.71*k,0xfff8da,raw,6);
   }
  }
 }
 // A handful of bottle profiles and different vintages break up the ranks.
 // Period hand-blown stock reads as darker olive and amber glass under
 // lamps, not glowing candy. Keep the seven existing silhouettes, glint
 // faces, label batches, count and Low artwork exactly as before.
 const glass=low?[0x147767,0x853f24,0x154e59,0xc47126,0x953127,0x08665c,0x455139]:[0x485a31,0x5e3d20,0x285148,0x775022,0x68392d,0x384b31,0x44472a];
 const tones=low?[0x63dec0,0xffb350,0x7bd5d3,0xffd465,0xff8555,0x60c29f,0xc6bf6c]:[0x87976e,0xb29662,0x7d9d95,0xbda16d,0xad7d65,0x849b77,0xa4a177];
 function bottle(x,y,z,id,h=.52,k=1,litFromBehind=false){
  const c=glass[id],r=[.103,.123,.089,.09,.108,.094,.086][id]*k,N=low?6:8;
  const shoulder=[.61,.48,.62,.53,.51,.5,.66][id]*h,neck=(id%3===1?.43:.36)*r;
  const profile=[[0,r],[shoulder,r],[.755*h,neck],[.9*h,neck]];
  if(!low)profile.splice(2,0,[shoulder+.055*h,.91*r]);
  turn(x,y,z,profile,c,raw,N);
  turn(x,y,z,[[.892*h,neck],[.918*h,neck*1.31],[h,neck*1.31]],id%3===0?red:brass,metal,N);
  lid(x,y+h,z,neck*1.31,id%3===0?red:oak,wood,N);
  // A compact old paper band leaves more dark glass exposed under HDR
  // lantern bloom; the original Low silhouette/label is unchanged.
  turn(x,y,z,[[low?.15*h:.218*h,1.029*r],[low?.424*h:.354*h,1.029*r]],id%3===2?edge:cream,raw,N);
  if(!low||!litFromBehind){
   const at=(a,b)=>[x-1.047*r,y+h*(.287+a*(low?1:.54)),z+b*r*(low?1:.84)];
   plate(id%2?red:midnight,raw,at(.102,0),at(0,.42),at(-.102,0),at(0,-.42));
   if(low){
    const glint=(a,b)=>[x-r*.96,y+a*h,z-r*b];
    plate(tones[id],lit,glint(.14,.29),glint(.18,.36),glint(.48,.36),glint(.47,.29));
    plate(tones[id],lit,glint(.48,.29),glint(.48,.35),[x-neck,y+.76*h,z-neck*.22]);
   }else{
    // Sit the original two hand-painted highlight faces just above the
    // real eight-sided glass, not inside its shoulder or paper label.
    // Fit to the existing profile's taper with no extra vertices/material.
    const a=shoulder/h, b=.41421356237309503;
    const glint=(f,u)=>{
     const at=f*h;
     let rad=r;
     for(let i=1;i<profile.length;i++)if(at<=profile[i][0]){
      const [lo,q]=profile[i-1],[hi,p]=profile[i];
      rad=q+(p-q)*(at-lo)/(hi-lo);
      break;
     }
     return [x-rad*(1-b*u)-.002,y+at,z-rad*u];
    };
    // Wind the same faces outward toward the guest (-X).
    plate(tones[id],lit,glint(a,.18),glint(a,.28),glint(Math.max(.447,a-.12),.28),glint(Math.max(.437,a-.135),.18));
    plate(tones[id],lit,glint(.746,.22),glint(a,.28),glint(a,.18));
   }
  }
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
   end(x-.127,1.58,v,.04,.016,cream,raw,8);
   if(!low)end(x-.137,1.58,v,.023,.01,enamel[i+1],raw,8);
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
  for(let i=-1;i<=1;i++)box(X+i*.296,1.004,Z,10.8,.032,.292,i===0?0x955330:0x72351d,wood,half);
  for(const s of signs){
   box(X+s*.403,1.021,Z,.012,.005,10.73,edge,metal);
   const z=Z+s*4.98;
   rose((a,b)=>[X+a,1.023,z+b],.258,edge,antique);
   ribbon((a,b)=>[X+a,1.023,z+b],.206,.01,brass,metal,20);
  }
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
   end(10.797,.496,v,.19,.041,brass,metal,16);
   end(10.766,.496,v,.169,.026,midnight,raw,16);
   rose((a,b)=>[10.748,.496+b,v+a],.157,edge,copper);
   for(const s of signs){
    const P=(a,b)=>[10.79,.496+b,v+s*a];
    plate(edge,metal,P(.221,0),P(.33,.047),P(.821,0),P(.33,-.047));
    for(const t of signs)plate(brass,metal,P(.285,.067*t),P(.75,.055*t),P(.63,.101*t));
   }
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
  for(let j=-3;j<=3;j++){
   const z=-.74+j*.054;
   box(X-.049,1.102,z,.15+.032*(j%3),.004,.006,0x592728,raw,.055);
   box(X+.121,1.102,z-.01,.065,.004,.006,0x592728,raw,.055);
  }
  box(X,1.102,-.493,.437,.011,.023,teal,cloth,.055);
  disk(X-.15,1.113,-.552,.043,.018,red,raw,9);
  // Quill and inkwell beside the rum ledger.
  const ink=X+.253;
  cyl(ink,1.083,-.426,.051,.091,.123,midnight,raw,8);
  disk(ink,1.147,-.426,.057,.021,brass,metal,8);
  beam([ink,1.15,-.426],[ink+.14,1.512,-.319],.008,.009,brass,metal);
  for(const s of signs){
   const spine=t=>[ink+.14*t,1.15+.362*t,-.426+.107*t];
   const feather=t=>{
    const [x,y,z]=spine(t);
    return [x+.004,y,z+s*.046*sin((t-.27)/.73*PI)];
   };
   for(let j=0;j<7;j++){
    const t=.28+j*.084;
    plate(s>0?cream:edge,raw,spine(t),feather(t+.12),feather(t+.186),spine(t+.077));
   }
  }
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
   // Carved scallops, a warm lip light and slim keeper rails in each bay.
   const arch=(v,y)=>[13.81,3.071+y*.3,z+v*w*.5];
   for(let k=0;k<12;k++){
    const p=k*PI/12,q=(k+1)*PI/12;
    plate(chestnut,wood,arch(cos(p),.08),arch(cos(q),.08),arch(cos(q),sin(q)-1),arch(cos(p),sin(p)-1));
   }
   ribbon((v,y)=>[13.8,2.78+y*.3,z+v*w*.5],1,.088,brass,metal,12,-half,half);
   for(let j=0;j<3;j++){
    const y=1.116+.691*j;
    box(14.354,y+.312,z,.043,.61,w-.02,0x231720,wood);
    if(j){
     box(14.115,y-.05,z,.534,.095,w,chestnut);
     box(13.839,y-.035,z,.035,.032,w,brass,metal);
    }
    box(14.306,y+.042,z,.066,low?.081:.049,w-.048,low?0xffba54:0xac7236,lit);
    box(14.31,y+.561,z,.052,.021,w-.042,low?0xf49b37:0x995d28,lit);
    box(13.861,y+.062,z,.02,.023,w,brass,metal);
    const count=low?4:i===0||i===4?7:6;
    for(let k=0;k<count;k++){
     const id=Math.floor(rand()*glass.length),v=a+(k+.5)*w/count;
     const h=low?.375+rand()*.193:.304+rand()*.278,offset=(rand()-.5)*(low?.136:.13);
     // Producer's varied rum stock, using existing material groups for
     // the terracotta jars and pewter cups instead of adding new shaders.
     const alternate=(k*7+i*3+j*5)%19;
     if(!low&&alternate===2){
       turn(14.038,y,v,[[0,.092],[.21,.113],[.27,.065],[.33,.066]],0xb16947,wood,8);
       turn(14.038,y,v,[[.223,.111],[.24,.097]],cream,raw,8);
       lid(14.038,y+.335,v,.068,oak,wood,8);
     }else if(!low&&alternate===6){
       for(let a=0;a<2;a++)turn(14.033,y+a*.153,v,[[0,.058],[.164,.081],[.174,.089]],0x8c8070,metal,8);
     }else if(low||alternate!==3||i%2===0){
       bottle(14.063+offset,y,v+(low?0:.018*sin(19*k+7*i+j)),id,h,low?.98:.94,true);
     }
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
   rose((a,b)=>[13.537,4.241+b,z+a],.205,edge,antique);
   ribbon((a,b)=>[13.59,4.157+b,z+a],.566,.019,walnut,wood);
   for(let i=0;i<12;i++){
    const angle=i*PI/6;
    end(13.642,4.157+cos(angle)*.656,z+sin(angle)*.656,.021,.016,iron,metal,6);
   }
   end(13.553,3.803,z,.081,.151,brass);
   disk(13.499,3.767,z,.048,.156,edge);
  }
 }
 function poolRoom(x,z){
  // Reuse the hall batches. Scale all pool-only vertices from the hall
  // floor, including cushions, cast leg collars, pocket wells and decals.
  const lowBox=(a,y,b,w,h,d,...args)=>box(a,poolHeight(y),b,w,poolHeight(h),d,...args);
  const lowCyl=(a,y,b,r1,r2,h,...args)=>cyl(a,poolHeight(y),b,r1,r2,poolHeight(h),...args);
  const lowDisk=(a,y,b,r,h,...args)=>disk(a,poolHeight(y),b,r,poolHeight(h),...args);
  const lowLid=(a,y,b,...args)=>lid(a,poolHeight(y),b,...args);
  const pointY=([a,y,b])=>[a,poolHeight(y),b];
  const lowPlate=(color,material,...pts)=>plate(color,material,...pts.map(pointY));
  const lowRibbon=(point,...args)=>ribbon((...uv)=>pointY(point(...uv)),...args);
  const lowRose=(point,...args)=>rose((...uv)=>pointY(point(...uv)),...args);
  for(const dx of signs)for(const dz of signs){
   const u=x+dx*1.64,v=z+dz*.873;
   lowDisk(u,.06,v,.179,.118,walnut,wood,10);
   lowDisk(u,.135,v,.156,.057,brass,metal,10);
   lowCyl(u,.289,v,.106,.148,.27,chestnut,wood,10);
   lowDisk(u,.437,v,.169,.06,antique,metal,10);
   lowBox(u,.56,v,.344,.24,.348,oak);
  }
  // Recessed leather wells. Each quadrant is a real cut-out, so a potted
  // ball can descend below the bed without passing through a painted disk.
  // Match sports.js TABLE_SCALE and offsets, including both side pockets.
  const X=1.836,Z=X*227/422,side=6*X/422,S=.17,bed=1.026,rail=1.089;
  const rubber=0x096253,leather=0x492723;
  lowBox(x,.729,z,3.928,.344,2.242,mahogany);
  lowBox(x,.603,z,3.948,.035,2.265,brass,metal);
  lowBox(x,.833,z,4,.039,2.332,oak);
  lowBox(x,.888,z,4.036,.089,2.363,walnut);
  lowBox(x,.927,z,4.081,.024,2.399,brass,metal);
  lowBox(x,.946,z,4.08,.02,2.4,0x080706,raw);
  function pocket(j,s){
   const u=x+j*X,v=z+s*(Z+(j?0:side));
   const N=low?4:6;
   for(const a of signs)for(const b of signs){
    const inside=b===-s&&(!j||a===-j),h=inside?bed:rail;
    const at=(i,r,y,square=false)=>{
     const A=i*half/N,dx=sin(A),dz=cos(A),k=square?r/Math.max(dx,dz):r;
     return [u+a*dx*k,y,v+b*dz*k];
    };
    for(let i=0;i<N;i++){
     lowPlate(inside?felt:leather,raw,at(i,.122,h),at(i+1,.122,h),at(i+1,S,h,true),at(i,S,h,true));
     lowPlate(inside?rubber:antique,inside?raw:metal,at(i,.111,h-.009),at(i+1,.111,h-.009),at(i+1,.122,h),at(i,.122,h));
     lowPlate(0x170e0d,raw,at(i,.111,.95),at(i+1,.111,.95),at(i+1,.111,h-.009),at(i,.111,h-.009));
    }
    if(!inside){
     if(b===-s)lowBox(u+a*.145,(rail+bed)/2,v,.055,rail-bed,.003,leather,raw);
     if(j&&a===-j)lowBox(u,(rail+bed)/2,v+b*.145,.003,rail-bed,.055,leather,raw);
    }
   }
   // Finish the rail behind each corner and the middle of each long side.
   if(j)lowBox(u+j*(S+.01),1.017,v,.02,.14,2*S,leather,raw);
   else lowBox(x,.991,z+s*(Z-S+side/2),2*S,.07,side,felt,raw);
   for(const a of signs)lowLid(u+a*.132,rail+.002,v+s*.117,.012,edge,metal,8);
  }
  lowBox(x,.991,z,2*X,.07,2*(Z-S),felt,raw);
  const head=-220*X/422,spot=158*X/422;
  lowBox(x+head,bed+.0007,z,.006,.001,1.956,0x59b09d,raw);
  for(const u of [head,spot])lowLid(x+u,bed+.0017,z,.019,0xb1dbbc,raw,12);
  lowRibbon((a,b)=>[x+head+a,bed+.0012,z+b],.332,.005,0x59b09d,raw,24,-PI,0);
  // Tone-on-tone screen printing sits below the balls and the aiming line.
  lowRose((a,b)=>[x+a,bed+.0008,z+b],.243,0x0e8b7a,0x189d88,raw);
  lowRibbon((a,b)=>[x+a,bed+.0012,z+b],.19,.005,0x0e8b7a,raw,32);
  for(const s of signs){
   lowBox(x+s*(X+.042),1.011,z,.084,.11,2*(Z-S),rubber,raw);
   lowBox(x+s*(X+.13),1.018,z,.092,.142,2*(Z-S),chestnut);
   lowBox(x+s*2.018,1.023,z,.045,.138,2.4,walnut);
   lowBox(x+s*2.009,1.094,z,.011,.008,2.365,edge,metal);
   lowBox(x,1.022,z+s*1.178,3.991,.138,.045,walnut);
   lowBox(x,1.094,z+s*1.181,4.005,.008,.01,edge,metal);
   for(const j of signs){
    lowBox(x+j*X/2,.991,z+s*(Z-S*.5),X-2*S,.07,S,felt,raw);
    lowBox(x+j*X/2,1.011,z+s*(Z+.042),X-2*S,.11,.084,rubber,raw);
    lowBox(x+j*X/2,1.018,z+s*(Z+.13),X-2*S,.142,.092,chestnut);
    if(!low)lowBox(x+j*X/2,1.091,z+s*1.085,X-2*S,.006,.006,brass,metal);
    lowBox(x+j*.85,.72,z+s*1.121,1.381,.151,.023,walnut);
    lowBox(x+j*.85,.72,z+s*1.135,1.33,.117,.012,teal,cloth);
    lowRose((a,b)=>[x+j*.85+a,.72+b,z+s*1.144],.065,edge,antique);
   }
   for(const u of [-1.36,-.903,-.45,.45,.903,1.36])
    lowBox(x+u,1.091,z+s*1.124,.039,.009,.039,cream,raw,PI*.25);
   for(const w of [-.49,0,.49])lowBox(x+s*1.961,1.091,z+w,.039,.009,.039,cream,raw,PI*.25);
   for(const j of [-1,0,1]){
    pocket(j,s);
    lowBox(x+1.707*j,.724,z+s*1.128,.237,.168,.037,antique,metal);
    lowBox(x+1.707*j,.724,z+s*1.152,.107,.107,.017,iron,metal,0,0,.7854);
   }
  }
  // Pool balls are actual live scene meshes, managed by createSports.
  lowBox(x+1.208,1.126,z+1.107,.078,.074,.078,0x1d80cf,raw,.22);
  lowDisk(x+1.208,1.164,z+1.107,.019,.003,0x243372,raw,8);
 }
 function dice(x,z,y,yaw,id){
  // Chamfered ivory dice. Opposite faces add to seven, including the
  // vertical faces that are visible at seated eye level.
  const pips=[[[0,0]],[[-1,-1],[1,1]],[[0,0],[-1,-1],[1,1]],
   [[-1,-1],[1,-1],[-1,1],[1,1]],[[0,0],[-1,-1],[1,-1],[-1,1],[1,1]],
   [[-1,-1],[-1,0],[-1,1],[1,-1],[1,0],[1,1]]];
  const at=(a,b,h,q=yaw)=>[x+a*cos(q)+b*sin(q),y+h,z+b*cos(q)-a*sin(q)];
  const s=.085,k=.071;
  const vertical=id===5?[1,3,6,4]:id===1?[2,3,5,4]:[3,2,4,5];
  function mark(which,point){
   for(const [u,v] of pips[which-1]){
    const pts=[];
    for(let j=0;j<(low?6:9);j++){
     const a=j*tau/(low?6:9);
     pts.push(point(.042*u+.014*cos(a),.042*v+.014*sin(a)));
    }
    plate(which===1?red:ebony,raw,...pts);
   }
  }
  plate(cream,raw,at(-k,-k,.17),at(-k,k,.17),at(k,k,.17),at(k,-k,.17));
  mark(id,(a,b)=>at(a,b,.1715));
  for(let i=0;i<4;i++){
   const p=(a,b,h)=>at(a,b,h,yaw+i*half);
   plate(cream,raw,p(-k,s,0),p(k,s,0),p(k,s,.156),p(-k,s,.156));
   plate(0xeac891,raw,p(k,s,0),p(s,k,0),p(s,k,.156),p(k,s,.156));
   plate(0xffdfaa,raw,p(-k,s,.156),p(k,s,.156),p(k,k,.17),p(-k,k,.17));
   plate(0xeac891,raw,p(k,s,.156),p(s,k,.156),p(k,k,.17));
   mark(vertical[i],(a,b)=>p(a,.0865,.081+b));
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
  disk(x,.727,z,.794,.092,walnut,wood,N);
  turn(x,0,z,[[.761,.79],[.788,.847],[.797,.849]],brass,metal,N);
  turn(x,0,z,[[.797,.849],[.829,.856],[.848,.832],[.848,.792]],oak,wood,N);
  turn(x,0,z,[[.848,.792],[.861,.771],[.867,.751]],antique,metal,N);
  turn(x,0,z,[[.867,.751],[.867,.509]],chestnut,wood,N);
  turn(x,0,z,[[.867,.509],[.884,.483]],brass,metal,N);
  lid(x,.884,z,.483,play?0x9d1c39:midnight,cloth,N);
  const inset=(a,b)=>[x+a,.886,z+b];
  ribbon(inset,.452,.008,edge,metal,N);
  if(play)rose(inset,.418,0x782234,0xaf3640,raw);
  for(let j=0;j<8;j++){
   const a=tau*j/8;
   const p=(d,t)=>[x+d*sin(a+t),.869,z+d*cos(a+t)];
   plate(edge,metal,p(.539,0),p(.632,.044),p(.731,0),p(.632,-.044));
   for(const s of signs)plate(antique,metal,p(.571,s*.061),p(.691,s*.061),p(.628,s*.262));
  }
  if(play){
   dice(x-.179,z-.093,.885,.34,5);
   dice(x+.138,z-.131,.885,-.21,1);
   dice(x+.034,z+.141,.885,.51,6);
   for(const s of signs){
    const u=x+s*.456,v=z+s*.412;
    tankard(u,.868,v,null,s,.88);
   }
   // Three low piles of brass pieces at the edge of the cloth.
   for(const [a,b,h] of [[.42,-.414,.055],[.502,-.376,.026],[.52,-.47,.073]]){
    turn(x+a,.868,z+b,[[0,.046],[h,.046],[h+.01,.048]],antique,metal,9);
    lid(x+a,.878+h,z+b,.048,edge,metal,9);
    if(!low)rose((u,v)=>[x+a+u,.879+h,z+b+v],.033,antique,copper);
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
   turn(x,0,z,[[.467,.269],[.496,.288],[.516,.269],[.522,.235]],seat,cloth,n);
   lid(x,.522,z,.235,seat,cloth,n);
   turn(x,0,z,[[.488,.287],[.496,.29]],edge,metal,n);
   rose((a,b)=>[x+a,.524,z+b],.128,0x7c1e26,0xbd4340,raw);
  }else{
   board(0,.412,0,.536,.081,.533,oak);
   board(0,.455,0,.541,.019,.535,antique,metal);
   board(0,.492,.01,.501,.059,.482,seat,cloth);
   for(const a of signs){
    board(.227*a,.691,-.25,.067,.665,.068,chestnut);
    board(.227*a,1.032,-.25,.076,.048,.078,brass,metal);
   }
   board(0,.859,-.256,.445,.235,.052,oak);
   board(0,.852,-.256,.381,.192,.074,seat,cloth);
   board(0,.999,-.253,.492,.057,.088,chestnut);
   for(const s of signs){
    rose((a,b)=>p(a,.852+b,-.256+s*.04),.076,edge,antique);
    for(const t of signs){
     const point=(a,b)=>p(t*a,.852+b,-.256+s*.04);
     plate(brass,metal,point(.066,0),point(.108,.02),point(.182,0),point(.108,-.02));
    }
   }
  }
 }
 function cask(x,z,id){
  const N=low?10:14;
  // Bowed continuous staves with cylindrical timber UVs. Keep every
  // following seeded furniture detail stable by consuming the old stamp
  // count, and omit the two hidden cylinder caps and chunky seam beams.
  const profile=low?[[.008,.476],[.28,.54],[.665,.601],[1.05,.54],[1.321,.481]]:
    [[.008,.476],[.12,.504],[.456,.567],[.665,.601],[.901,.566],[1.22,.500],[1.321,.481]];
  const p=[],ix=[],uv=[];
  for(let k=0;k<profile.length;k++){
   const [y,r]=profile[k];
   for(let i=0;i<=N;i++){
    const a=i*tau/N; p.push(x+sin(a)*r,y,z+cos(a)*r);uv.push(i/N,y/1.321);
    if(k&&i<N){const v=k*(N+1)+i,u=v-(N+1);ix.push(u,u+1,v,u+1,v+1,v);}
   }
  }
  mesh(p,ix,uv,barrelWood[id%5],wood,1.18,.66);
  if(!low){
   const p=[],ix=[],uv=[];
   for(let j=0;j<N;j++){
    const a=j*tau/N;
    for(let k=1;k<profile.length;k++){
     const [y0,r0]=profile[k-1],[y1,r1]=profile[k],point=(y,r,side)=>[x+sin(a+side*.004/r)*(r+.003),y,z+cos(a+side*.004/r)*(r+.003)],n=p.length/3;
     p.push(...point(y0,r0,-1),...point(y0,r0,1),...point(y1,r1,1),...point(y1,r1,-1));
     uv.push(j/N,y0/1.321,(j+.015)/N,y0/1.321,(j+.015)/N,y1/1.321,j/N,y1/1.321);
     ix.push(n,n+1,n+2,n,n+2,n+3);
    }
   }
   mesh(p,ix,uv,walnut,wood,1.18,.66);
   for(let i=0;i<2*N;i++)rand();
  }else rand();
  for(const [y,r] of [[.12,.51],[.456,.578],[.901,.577],[1.22,.509]]){
   const d=y>.66?-.007:.007;
   turn(x,y,z,[[-.042,r-d],[.042,r+d]],iron,metal,N);
   if(!low)turn(x,y,z,[[-.007,r+.005],[.007,r+.005]],antique,metal,N);
  }
  disk(x,1.317,z,.481,.047,chestnut,wood,N);
  turn(x,1.342,z,[[0,.421],[.008,.421]],oak,wood,N);
  lid(x,1.35,z,.421,oak,wood,N);
  rose((a,b)=>[x+a,1.354,z+b],.261,walnut,chestnut,wood);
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
  // Keep all ornament outside the 1.35 m playing face and its existing rim.
  const dial=(a,b)=>[x+.079,1.72+b,z+a];
  ribbon(dial,.78,.017,brass,metal,48);
  for(let i=0;i<20;i++){
   const a=i*PI/10;
   const P=(r,d)=>dial(sin(a+d)*r,cos(a+d)*r);
   plate(i%5===0?cream:edge,metal,P(.737,0),P(.795,-.023),P(i%5===0?.93:.863,0),P(.795,.023));
  }
  for(const s of signs)for(const t of signs){
   const v=z+t*.85;
   box(u+.14,1.712+s*.883,v,.019,.163,.163,midnight,raw,0,PI/4);
   rose((a,b)=>[u+.154,1.712+s*.883+b,v+a],.089,edge,antique);
   box(u+.156,1.712+s*.643,z+t*1.17,.066,.154,.102,antique,metal);
  }
  box(x+.063,2.969,z,.322,.103,1.925,walnut);
  box(x+.184,2.933,z,.091,.068,1.896,brass,metal);
  box(x+.118,2.899,z,.063,.043,1.821,0xffcd81,lit);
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
 for(const {p,ix,uv,c,m} of details.values())mesh(p,ix,uv,c,m);
}
