// Bell & Bone on the Southern Islet. Trussed over an open workbench, the two
// falls share the shaft behind the three pawls. The approach faces local +Z.
const coral=0xc54e34, teal=0x124c4e, kelp=0x092f34, sea=0x168585, mint=0x4dcbb4,
  chalk=0xffe1a6, ochre=0xe39c35, gold=0xe6b150, brass=0xa87132, brassDark=0x6c4125,
  copper=0xa7552f, slate=0x373d40, tar=0x24262b, pitch=0x151821, salt=0xb6c2b4,
  oak=0x773f26, grain=0xaa6433, ash=0x613421, dark=0x43251c, line=0xc2965a;
const timber=[0x96572e,0x754126,0xa76230,0x81462c,0x985634,0xb3703d];
const {sin,cos,PI}=Math,tau=PI*2,both=[-1,1];
const flank=[[-5.04,2.62,1.56,1.24,-.27,0,1.16],[4.93,2.52,1.68,1.15,.29,0,1.10]];
// Footprints [x,z,w,d,yaw,lo,hi]. The nearest 2 m around (0,3) are open.
export const salvageBoxes=[
  [0,-.59,5.75,2.24,0,0,2.53],[-4.54,-.68,2.24,2.24,0,0,3.67],
  [4.43,-.75,2.04,1.12,0,0,3.70],
  ...both.map(s=>[s*6.15,-.7,.44,.55,0,0,5.19]),
  [0,-4.50,8.6,2.65,0,0,3.6],
  ...both.map(s=>[s*4.79,-4.34,1.29,2.19,0,0,3.57]),
  [-2.98,-2.58,1.60,1.19,0,0,1.3],[2.99,-2.56,1.71,1.22,0,0,1.22],
  ...flank
];

export function salvageQuay(P,{low=false,far=false}={}){
 const B=P.box,R=P.rod,Q=P.quad,T=P.tri;
 const fine=!far&&!low, N=far?8:low?12:20;
 const upright=(k,c,x,z,y,d,r,n=8,rt=r)=>R(k,c,[x,y,z],[x,y+d,z],r,n,rt);
 const coin=(k,c,x,y,z,r,d,n=N)=>R(k,c,[x,y,z-d],[x,y,z],r,n);
 const cross=(k,c,x,y,z,w,r,n=N)=>R(k,c,[x-w/2,y,z],[x+w/2,y,z],r,n);
 const pt=(x,y,z,a,r)=>[x+sin(a)*r,y+cos(a)*r,z];
 function rim(k,c,x,y,z,r,w,n=N){
   for(let i=0;i<n;i++){
     const a=i*tau/n,b=(i+1)*tau/n;
     Q(k,c,pt(x,y,z,a,r),pt(x,y,z,a,r-w),pt(x,y,z,b,r-w),pt(x,y,z,b,r));
   }
 }
 function tab(k,c,x,y,z,w,d){
   Q(k,c,[x-w/2,y-d/2,z],[x+w/2,y-d/2,z],[x+w/2,y+d/2,z],[x-w/2,y+d/2,z]);
 }
 // Sewn canvas, rope and net strands. Joined sides avoid stacks of end caps.
 function cord(a,b,r,sag=0,c=line,k='rope',n=sag?(fine?8:4):1){
   const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],D=Math.hypot(dx,dz);
   const X=D>1e-6?dz/D:1,Z=D>1e-6?-dx/D:0,m=fine?5:4;
   let prev;
   for(let j=0;j<=n;j++){
     const t=j/n,h=dy-4*sag*(1-2*t),f=r/Math.hypot(D,h),u=[];
     for(let i=0;i<m;i++){
       const v=i*tau/m,p=cos(v)*r,q=sin(v)*f;
       u.push([a[0]+dx*t+X*p+h*Z*q,a[1]+dy*t-4*t*(1-t)*sag+D*q,a[2]+dz*t+Z*p-h*X*q]);
     }
     if(j)for(let i=0;i<m;i++)Q(k,c,prev[i],prev[(i+1)%m],u[(i+1)%m],u[i]);
     prev=u;
   }
 }
 function strop(x,z,y,r){
   const count=fine?4:1;
   for(let i=0;i<count;i++)upright('rope',i%2?line:0xa87b47,x,z,y+i*.059,.225/count,r,8);
 }
 // A section of a cutter's split hull, cut down to serve as the yard wall.
 // Ribs follow the angled strakes. Broken ends expose the sections of oak.
 function hull(){
   const profile=[[0,-3.43],[.38,-4.08],[1.32,-4.96],[2.47,-5.43],[3.32,-5.64]];
   const panel=(i,t,offset)=>[0,profile[i][0]+t*(profile[i+1][0]-profile[i][0]),
     profile[i][1]+t*(profile[i+1][1]-profile[i][1])+offset];
   B('wood',dark,0,.16,-3.53,10.34,.48,.41);
   for(let j=0;j<4;j++){
     const cuts=far?1:3;
     for(let i=0;i<cuts;i++){
       const u=panel(j,i/cuts,.0),v=panel(j,(i+.98)/cuts,0);
       const end=5.18-.16*j-(j>1?.25*((j+i)%3):0);
       const x0=-end+.12*(i%2),x1=end-.34*(j===3);
       const c=j===2&&i?teal:j===3?ash:timber[(j*3+i)%6];
       Q('wood',c,[x0,u[1],u[2]],[x1,u[1],u[2]],[x1-.04,v[1],v[2]],[x0+.044,v[1],v[2]]);
       if(fine&&j>1)T('wood',c,[x0,u[1],u[2]],[x0+.044,v[1],v[2]],[x0-.44,u[1]+.054,u[2]-.02]);
     }
   }
   for(let k=-5;k<=5;k++){
     if(far&&k%2===0)continue;
     const x=k*.96;
     for(let j=0;j<4;j++){
       const a=panel(j,0,.11),b=panel(j,j===3?1.25+sin(k*9)*.294:1,.11);
       const depth=a[2]-b[2],h=b[1]-a[1];
       B('wood',k%2?oak:grain,x,(b[1]+a[1])/2,(a[2]+b[2])/2,.25,Math.hypot(depth,h)+.052,.25,0,-Math.atan2(depth,h));
       if(fine&&j>0)coin('iron',tar,x,a[1]+.086,a[2]+.147,.04,.08,6);
     }
   }
   B('paint',teal,0,2.18,-5.42,10.3,.52,.28);
   B('brass',brass,0,2.46,-5.44,10.31,.07,.21);
   // Broken mast and a ragged lateen panel frame the salvaged machinery.
   upright('wood',oak,-.54,-4.51,-.25,8.98,.27,N,.155);
   cross('wood',grain,-.54,7.25,-4.30,8.32,.123,8);
   if(!far)for(const y of [2.97,5.1,7.19,8.26])strop(-.54,-4.51,y,.23);
   for(const s of both){
     cord([-.54,8.38,-4.5],[-.54+s*3.82,7.25,-4.3],.044,.08);
     cord([-.54,8.43,-4.5],[s*5.04,.27,-3.6],.042,.12);
     if(!far)cord([-.54+s*3.83,7.28,-4.28],[s*6.15,5.12,-.7],.036,.17);
   }
   const cuts=far?6:low?12:26;
   const patch=(i,t)=>{
     const u=i/cuts;
     return [-4.03+u*6.92+t*(u-.5)*-.51,7.235-t*(3.29-.94*u+.16*sin(i*3.15)), -4.24+.46*sin(t*PI)+.13*sin(u*22+t*2)*t];
   };
   for(let i=0;i<cuts;i++){
     for(const j of (far?[0]:[0,1,2])){
       const v=far?1:1/3,t=j*v,k=far||j!==2||i%7!==4?1:.27;
       const col=i/cuts<.11||i/cuts>.89?ochre:teal;
       Q('cloth',col,patch(i,t),patch(i,t+v*k),patch(i+1,t+v),patch(i+1,t));
     }
   }
   coin('brass',brass,-.54,6.296,-3.69,.762,.59,far?10:24);
   P.crest(-.54,6.296,-3.666,1.52,chalk,kelp);
   // Swallow-tail pennon.
   Q('cloth',ochre,[-.52,8.62,-4.44],[-.52,7.84,-4.44],[.78,7.75,-4.32],[.74,8.52,-4.32]);
   T('cloth',ochre,[.74,8.52,-4.32],[.766,8.14,-4.32],[1.77,8.44,-4.56]);
   T('cloth',ochre,[.766,8.14,-4.32],[.78,7.75,-4.32],[1.52,7.63,-4.56]);
 }
 hull();
 // Timber headframe, lap joints, knees, sheaves, lamps and gilded fascia.
 B('wood',dark,0,4.97,-.73,13.65,.47,.52);
 B('paint',teal,0,5.246,-.73,13.73,.104,.60);
 for(const s of both){
   for(const x of [s*6.15,s*2.74]){
     B('wood',oak,x,2.485,-.70,.36,5.37,.41);
     B('paint',teal,x,.71,-.70,.394,1.39,.439);
     if(!far){
       for(const y of [.14,1.39,4.54,5.12])B('iron',slate,x,y,-.70,.419,.106,.462);
       B('brass',brass,x,1.30,-.70,.42,.05,.462);
       for(const y of [.14,1.39,4.54,5.12])coin('brass',gold,x,y,-.43,.064,.062,6);
     }
   }
   B('wood',grain,s*5.758,4.48,-.724,.225,1.325,.236,0,0,s*.797);
   coin('iron',tar,s*4.55,4.68,-.42,.35,.4);
   coin('brass',gold,s*4.55,4.68,-.396,.27,.036);
   if(!far){
     coin('iron',brassDark,s*4.55,4.68,-.358,.126,.039,8);
     cord([s*4.55,4.86,-.78],[s*.724,2.26,-.64],.038,.04);
     B('brass',gold,s*4.148,4.981,-.457,3.586,.054,.038);
     const x=s*2.615,z=-.094;
     B('iron',tar,x,3.55,-.39,.107,.11,.779);
     upright('iron',tar,x,z,3.187,.35,.028,5);
     upright('iron',slate,x,z,2.54,.092,.256,8);
     upright('light',0xffb249,x,z,2.632,.49,.165,8,.211);
     upright('brass',brass,x,z,3.119,.185,.26,8,.073);
     if(fine)for(let j=0;j<6;j++){
       const a=j*tau/6;
       R('iron',slate,[x+.18*sin(a),2.59,z+.18*cos(a)],[x+.211*sin(a),3.14,z+.211*cos(a)],.015,4);
     }
     P.lamp(x,2.87,z+.157,.69);
   }
 }
 B('wood',dark,0,4.16,-.336,6.69,1.276,.294);
 B('brass',brass,0,4.16,-.16,6.608,1.18,.076);
 B('paint',kelp,0,4.16,-.111,6.50,1.071,.053);
 P.sign('BELL & BONE',0,4.16,-.076,5.005,1.03,chalk,kelp);
 for(const s of both)P.crest(s*2.846,4.16,-.07,.701,gold,kelp);
 // Three separate pawls face the operator. Their enamel inlays repeat the
 // three control colours at sea level, when viewed just above the handles.
 function wheel(x,i){
   const y=1.17,c=[ochre,coral,mint][i],angle=[-1,1,3][i]*PI/4;
   coin('iron',tar,x,y,.242,.594,.21,N);
   coin('brass',brass,x,y,.31,.503,.089,N);
   if(far)return;
   coin('paint',kelp,x,y,.319,.451,.012);
   rim('brass',gold,x,y,.322,.477,.022);
   rim('brass',brass,x,y,.326,.279,.018);
   const m=low?8:16;
   for(let j=0;j<m;j++){
     const a=j*tau/m;
     if(fine)B('iron',slate,...pt(x,y,.178,a,.609),.077,.075,.173,0,0,-a+.17);
     const major=low||j%2===0,r=major?.329:.382,w=major?.057:.023;
     Q('brass',j===0?c:major?chalk:gold,pt(x,y,.328,a-w,.421),pt(x,y,.328,a-w*.81,r),pt(x,y,.328,a+w*.81,r),pt(x,y,.328,a+w,.421));
   }
   for(let j=0;j<5;j++){
     const a=j*tau/5+.314;
     Q('paint',teal,pt(x,y,.331,a-.29,.073),pt(x,y,.331,a-.15,.242),pt(x,y,.331,a+.15,.242),pt(x,y,.331,a+.29,.073));
   }
   T('paint',c,pt(x,y,.352,angle-PI/2,.117),pt(x,y,.352,angle+PI/2,.117),pt(x,y,.352,angle,.42));
   coin('brass',gold,x,y,.384,.099,.065,8);
   coin('iron',pitch,x,y,.41,.05,.029,6);
   const [u,v]=pt(x,y,.41,angle+PI,.317);
   coin('brass',brassDark,u,v,.453,.055,.142,7);
   coin('paint',c,u,v,.516,.082,.079,8);
   B('paint',c,x,.395,.153,1.01,.099,.051);
   for(let j=0;j<=i;j++)tab('paint',kelp,x+.063*(j-i/2),.399,.184,.028,.068);
   B('brass',brass,x,1.746,.242,.131,.113,.199);
   T('brass',chalk,[x-.064,1.801,.343],[x,1.68,.343],[x+.064,1.801,.343]);
 }
 function machine(){
   B('wood',dark,0,.141,-.65,5.55,.391,2.125);
   B('wood',oak,0,1.122,-.527,4.885,1.583,1.254);
   B('paint',teal,0,1.122,.085,4.82,1.414,.084);
   B('wood',grain,0,1.92,-.56,5.07,.157,1.644);
   cross('wood',dark,0,2.376,-.633,5.2,.284,N);
   for(const s of both){
     B('wood',grain,s*2.366,1.383,-.611,.288,2.338,1.58);
     if(!far){
       for(const y of [.438,1.786,2.373]){
         B('iron',slate,s*2.365,y,-.61,.304,.145,1.602);
         coin('brass',gold,s*2.365,y,.237,.059,.066,6);
       }
       B('brass',gold,s*2.108,1.133,.137,.044,1.46,.041);
       cross('brass',brass,s*2.461,2.376,-.633,.23,.307);
       cross('brass',gold,s*2.547,2.376,-.633,.11,.183,8);
     }
   }
   for(let i=0;i<3;i++){
     const x=(i-1)*1.32;
     wheel(x,i);
     if(far)continue;
     for(const s of both){
       cross('iron',tar,x+s*.551,2.376,-.633,.11,.441);
       cross('brass',brass,x+s*.505,2.376,-.633,.065,.449);
     }
     const turns=low?5:12,step=.947/turns;
     // Continuous wrappings, rendered as joined lathed segments.
     for(let j=0;j<turns;j++){
       const a=x-.474+j*step,n=low?8:12;
       const at=(u,k,r)=>[a+u*step,2.376+r*cos(k*tau/n),-.633+r*sin(k*tau/n)];
       for(let k=0;k<n;k++){
         Q('rope',j%2?line:0xd5ae72,at(0,k,.337),at(0,k+1,.337),at(.63,k+1,.364),at(.63,k,.364));
         Q('rope',0xad7942,at(.63,k,.364),at(.63,k+1,.364),at(1,k+1,.337),at(1,k,.337));
       }
     }
   }
   if(!far)for(const y of [.34,1.832]){
     B('brass',brass,0,y,.15,4.56,.053,.041);
     if(fine)for(let k=-8;k<=8;k++)coin('iron',tar,k*.252,y,.182,.016,.015,5);
   }
 }
 machine();
 // Riveted salvage bell, hung from its lifting bail. Flared rim, segmented
 // copper dome, steel meridian braces and thick blue-green porthole glass.
 function bell(){
   const x=-4.54,z=-.68;
   const rings=[[.218,1.007],[.37,1.007],[.54,.911],[1.69,.881],
     [2.074,.836],[2.369,.677],[2.611,.428],[2.732,.18]];
   const ring=(k,y,r)=>[x+sin(k*tau/N)*r,y,z+cos(k*tau/N)*r];
   for(let i=1;i<rings.length;i++){
     const [u,r]=rings[i-1],[v,s]=rings[i];
     for(let j=0;j<N;j++){
       const c=i===1?slate:i===2?brassDark:j%5===2?0xca8c3e:0xbf7936;
       Q('copper',c,ring(j,u,r),ring(j+1,u,r),ring(j+1,v,s),ring(j,v,s));
     }
   }
   upright('iron',tar,x,z,2.695,.244,.249,8);
   if(!far){
     for(const [y,r] of [[.46,.967],[.711,.93],[2.01,.874],[2.663,.367]])upright('brass',gold,x,z,y,.101,r,N,r-.029);
     for(let j=0;j<6;j++){
       const a=j*tau/6+PI/6;
       const at=(r,h)=>[x+r*sin(a),h,z+r*cos(a)];
       R('iron',slate,at(.932,.357),at(.881,2.053),.036,5);
       if(fine){
         for(let k=4;k<7;k++)R('brass',brassDark,at(rings[k][1]+.027,rings[k][0]),at(rings[k+1][1]+.027,rings[k+1][0]),.032,5);
         for(const h of [.62,1.13,1.63,1.91]){
           const r=.967-.031*h;
           R('brass',gold,at(r-.054,h),at(r+.046,h),.042,6);
         }
       }
     }
     for(const s of both)R('iron',slate,[x+s*.233,2.819,z],[x+s*.113,3.019,z],.049,5);
     rim('iron',tar,x,3.138,z+.02,.209,.093,12);
     rim('brass',brass,x,3.138,z+.033,.199,.018,12);
     coin('brass',gold,x,1.426,z+.998,.432,.299);
     coin('iron',slate,x,1.426,z+1.025,.362,.045);
   }
   coin('glass',kelp,x,1.426,z+1.043,.318,far?.35:.035);
   if(!far){
     rim('brass',gold,x,1.426,z+1.048,.281,.022);
     T('glass',sea,[x-.24,1.46,z+1.046],[x-.17,1.57,z+1.046],[x+.199,1.29,z+1.046]);
     T('glass',mint,[x-.125,1.624,z+1.046],[x-.093,1.668,z+1.046],[x+.12,1.426,z+1.046]);
     if(fine)for(let j=0;j<12;j++)coin('iron',slate,...pt(x,1.426,z+1.027,tau*j/12,.391),.023,.032,6);
     for(const d of [-.095,.095])B('iron',brassDark,x+d,1.427,z+1.068,.032,.593,.035);
   }
   const count=far?1:2;
   for(let j=0;j<count;j++)cord([x,far?2.91:3.26,z],[x+(j?.274:-.274),4.695,z],.046);
 }
 bell();
 // A recovered iron anchor hangs by the stock from the starboard sheave.
 function anchor(){
   const x=4.43,z=-.75;
   B('iron',slate,x,1.826,z,.218,2.459,.21);
   B('wood',oak,x,2.651,z,1.91,.232,.296);
   if(far)rim('iron',slate,x,3.204,z+.018,.309,.117);
   if(!far){
     for(const s of both)rim('iron',slate,x,3.204,z+s*.048,.309,.117);
     for(let i=0;i<N;i++)for(const r of [.309,.192]){
       const a=tau*i/N,b=tau*(i+1)/N;
       Q('iron',slate,pt(x,3.204,z-.048,a,r),pt(x,3.204,z+.048,a,r),pt(x,3.204,z+.048,b,r),pt(x,3.204,z-.048,b,r));
     }
   }
   if(!far)rim('brass',gold,x,3.204,z+.052,.26,.025);
   for(const s of both){
     cord([x,3.471,z],[4.55+s*.221,4.713,z],.038);
     const at=(a,t,r)=>[x+s*r*sin(a),1.661-r*cos(a),z+t];
     for(let i=0,n=far?2:fine?9:5;i<n;i++){
       const a=i*1.217/n,b=(i+1)*1.217/n;
       for(const d of both){
         Q('iron',slate,at(a,d*.115,.902),at(b,d*.115,.902),at(b,d*.115,1.136),at(a,d*.115,1.136));
       }
       for(const r of [.902,1.136])Q('iron',tar,at(a,-.115,r),at(b,-.115,r),at(b,.115,r),at(a,.115,r));
     }
     const A=(u,y,v)=>[x+s*u,y,z+v];
     for(const v of both){
       T('iron',slate,A(.687,1.057,v*.13),A(1.079,1.19,v*.13),A(1.081,1.746,v*.04));
       T('iron',tar,A(.687,1.057,v*.13),A(1.081,1.746,v*.04),A(.924,1.309,v*.24));
     }
     T('iron',salt,A(1.081,1.746,.04),A(1.079,1.19,-.13),A(1.079,1.19,.13));
     if(!far){
       for(const a of [.302,.797])B('iron',tar,x+s*a,2.651,z,.099,.258,.335);
       B('brass',brass,x+s*.692,2.651,z,.039,.246,.314);
       coin('brass',gold,x+s*.302,2.651,z+.184,.051,.035,6);
     }
   }
   coin('brass',gold,x,2.644,z+.214,.108,.084,8);
   if(!far){
     B('brass',brass,x,.686,z,.259,.235,.25);
     for(const y of [2.291,2.372,2.456])upright('rope',line,x,z,y,.072,.175,7);
     cord([x-.047,2.354,z+.103],[x+.858,1.259,z+.098],.035,.171);
   }
 }
 anchor();
 // Waterlogged oak cargo chests with battered teal lids. Ends have strap
 // handles. A pair of pierced planks on each face shares the yard seal.
 function chest(x,z,w,d,a,lo,h,mark){
   const C=cos(a),S=sin(a);
   const loc=(u,v,y)=>[x+u*C+v*S,lo+y,z-u*S+v*C];
   const box=(k,c,u,v,y,l,t,m)=>B(k,c,...loc(u,v,y),l,t,m,a);
   box('wood',dark,0,0,h*.413,w-.047,h*.84,d-.059);
   box('paint',teal,0,0,h*.869,w,h*.238,d);
   for(const s of both)box('brass',brass,s*w*.359,0,h*.495,.106,h*1.029,d+.016);
   if(far)return;
   for(const s of both){
     for(const y of [.144,.36,.58])box('wood',timber[Math.round(y*10)],0,s*(d/2-.012),y*h,w-.07,h*.198,.03);
     if(s===1)for(const y of [.071,.74])box('iron',slate,0,0,y*h,w+.014,.061,d+.029);
     box('iron',tar,s*w*.409,0,h*.186,.233,.121,d+.017);
     box('brass',gold,s*w*.482,0,h*.892,.076,h*.24,d+.017);
     if(fine){
       for(const dz of both)R('brass',brass,loc(s*w*.463,dz*.139,h*.484),loc(s*w*.551,dz*.139,h*.484),.041,6);
       R('iron',slate,loc(s*w*.544,-.139,h*.484),loc(s*w*.544,.139,h*.484),.038,6);
       for(const y of [.195,.856])R('brass',gold,loc(s*w*.359,d/2,h*y),loc(s*w*.359,d/2+.023,h*y),.019,5);
     }
   }
   box('brass',gold,0,d/2+.029,h*.774,.152,.221,.051);
   box('iron',tar,0,d/2+.058,h*.764,.047,.076,.014);
   if(mark)P.crest(...loc(0,d/2+.02,h*.41),.539,chalk,kelp,a);
 }
 for(const v of flank)chest(...v,true);
 chest(-2.98,-2.58,1.60,1.16,0,0,1.23,false);
 function barrel(x,z,y,r,h){
   const n=far?6:low?8:12;
   const p=(j,t,m)=>[x+r*m*sin(j*tau/n),y+h*t,z+r*m*cos(j*tau/n)];
   for(let j=0;j<n;j++){
     const c=timber[j%timber.length],s=j+(fine?.988:1);
     Q('wood',c,p(j,.0,.843),p(s,.0,.843),p(s,.5,1),p(j,.5,1));
     Q('wood',c,p(j,.5,1),p(s,.5,1),p(s,1,.843),p(j,1,.843));
     T('wood',oak,p(j,1,.843),p(s,1,.843),[x,y+h,z]);
   }
   if(!far){
     for(const t of fine?[.023,.241,.705,.903]:[.112,.794]){
       const rad=(a)=>r*(1.042-.314*Math.abs(a-.5));
       upright('iron',slate,x,z,y+t*h,.068*h,rad(t),n,rad(t+.068));
     }
     upright('brass',brass,x+r*.33,z,y+h-.027,.063,r*.14,6);
   }
 }
 barrel(2.596,-2.56,0,.44,1.187);barrel(3.414,-2.506,0,.367,.888);
 if(!far){
   // Recovered glass fishing floats and brass mooring line.
   for(let i=0;i<3;i++){
     const x=4.486+.435*i,z=2.592-.136*i,r=i===1?.211:.169,y=1.114;
     const c=[0x397c70,0x2b9995,0x83c8be][i];
     upright('glass',c,x,z,y,r,r*.44,8,r);
     upright('glass',c,x,z,y+r-.004,r*.85+.004,r,8,r*.423);
     upright('rope',line,x,z,y+1.846*r,.063,r*.41,8);
     if(fine)for(const s of both){
       cord([x,y+1.94*r,z],[x+s*r,y+.91*r,z+.062],.016);
       cord([x+s*r,y+.91*r,z+.062],[x,y+.036,z],.016);
     }
   }
   for(let i=0;i<(low?2:5);i++){
     const n=low?8:12,r=.392-.013*i;
     for(let j=0;j<n;j++){
       const coil=t=>[-5.12+r*cos(t*tau/n),1.202+.044*(i+t/n),2.62+r*sin(t*tau/n)];
       cord(coil(j),coil(j+1),.027);
     }
   }
   cord([-4.728,1.203,2.62],[-4.102,.12,2.781],.024,.052);
 }
}
