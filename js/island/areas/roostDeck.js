// The walking surface is y=0 in roost coordinates. Positive angles turn
// from +Z towards +X, matching the winding of the last spiral tread.
const {sin,cos,PI,atan2,hypot,abs,min}=Math;
const tau=2*PI, mouth=PI/2, bore=4.8, railR=4.94;
const teak=0x915630,dock=0x513225,oak=0x84522e,pine=0xc78748,tar=0x362522,wet=0x3b3131,
  iron=0x333b3e,black=0x171f20,rivet=0x837d69,copper=0xc06835,gold=0xe1a74a,cream=0xffe0a0,
  rope=0xc6975d,sand=0xd3b781;
const both=[-1,1];
const planks=[0xa77046,0x90603c,0xa07250,0x9d6942,0xb17c54,0x865634,0xa96d47,0xac7951];
const radial=(a,r)=>[sin(a)*r,cos(a)*r];
const distance=a=>min(9/Math.max(abs(cos(a)),abs(sin(a))),15/(abs(cos(a))+abs(sin(a))));
const local=(x,z,yaw,u,v)=>[x+cos(yaw)*u+sin(yaw)*v,z-sin(yaw)*u+cos(yaw)*v];

// A single list drives the physical edges, firing ports and the visible
// parapets. Entries follow [x,z,width,depth,yaw,localBottom,localTop].
// The 29 cm radius piles use enclosing boxes. Low ports stop at the sill,
// leaving unobstructed downward shots over the south and west edges.
export const roostPosts=[[-6.84,-6.84],[6.84,-6.84],[-6.84,6.84],[6.84,6.84]];
export const roostDeckBoxes=roostPosts.map(([x,z])=>[x,z,.58,.58,0,-20,0]);
export const roostOuterVault=[];
const outer=[],inner=[],stanchions=new Map(),uprights=new Map();
function segment(list,a,b,h,t,posts){
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,dx=b[0]-a[0],dz=b[1]-a[1],len=hypot(dx,dz);
  const yaw=atan2(-dz,dx);
  list.push({x,z,yaw,len,h});
  const collider=[x,z,len+.036,t,yaw,-.04,h];
  roostDeckBoxes.push(collider);if(list===outer)roostOuterVault.push(collider);
  // Deduplicate the post at each shared edge. Side-on firing gaps have
  // solid uprights to either side but no crossbar at muzzle height.
  for(const p of [a,b]){
    const tag=p.map(v=>v.toFixed(4)).join('/');
    if(!posts.has(tag))posts.set(tag,[...p,yaw]);
  }
}
const bulwark=(a,b,h=.96)=>segment(outer,a,b,h,.21,stanchions);
const guard=(a,b)=>segment(inner,a,b,.88,.13,uprights);
const e=8.855,f=5.933;
for(const s of both){
  bulwark([s*5,-e],[s*f,-e]);
  for(const d of both)bulwark([s*f,d*e],[s*e,d*f],1.03);
  const marks=[-f,-3.65,-1.21,1.21,3.65,f];
  for(let j=0;j<5;j++)bulwark([s*e,marks[j]],[s*e,marks[j+1]],j%2?.365:.947);
  bulwark([s*f,e],[s*3.904,e]);bulwark([s*3.904,e],[s*1.524,e],.947);
}
bulwark([-1.524,e],[1.524,e],.297);
for(const [x,z,yaw] of stanchions.values()){
  roostDeckBoxes.push([x,z,.218,.218,yaw,-.04,1.133]);
}
// The handler leaves the final stair by walking +X at zero radians. No
// uprights or rope cross that seam. The return protects the far side.
for(let i=6;i<24;i++)guard(radial(i*PI/12,railR),radial((i+1)*PI/12,railR));
for(let i=0;i<3;i++)guard(radial(i*mouth/3,1.868),radial((i+1)*mouth/3,1.868));
for(const [a,b] of [[1.868,3.404],[3.404,railR]])guard(radial(mouth,a),radial(mouth,b));

// Replace just the stack facing the castle from Blue. The opposite stack
// stays as hard cover. Neither the legs nor the pivot is a mantle target.
export const rookMount={x:-6.751,z:6.751,height:1.55,nose:.96};
const legAngles=[PI/12,PI/12+tau/3,PI/12+2*tau/3];
for(const a of legAngles){
  roostDeckBoxes.push([rookMount.x+.36*sin(a),rookMount.z+.36*cos(a),.19,.19,0,0,.77]);
}
roostDeckBoxes.push([rookMount.x,rookMount.z,.42,.42,-PI/4,.74,rookMount.height+.14]);
const cargos=[
  [6.76,-6.76,3*PI/4,2.2,.999,1.09,'case'],
  [6.76,-6.76,3*PI/4,1.483,.955,.908,'case',1.09],
  [-6.78,-6.78,-3*PI/4,2.615,1.027,1.236,'cask'],
  [6.688,6.688,PI/4,2.904,1.073,1.314,'cask'],
];
export const roostCargoTops=[];
for(const [x,z,a,w,d,h,,y=0] of cargos){
  const collider=[x,z,w,d,a,y,y+h];roostDeckBoxes.push(collider);
  if(y===0&&!cargos.some(b=>b[0]===x&&b[1]===z&&(b[7]||0)>0)) roostCargoTops.push(collider);
}

// Recessed shoulders cover both flanks of the stair exit. Leave the outer
// lane continuous for a full turn around the gallery, including the cabin.
const screens=both.map(s=>[s*5.34,-s*1.16,.308,1.52,0,0,1.99]);
roostDeckBoxes.push(...screens);

// Reconciled producer casework/cooperage, local to the three Roost decks.
// No new shared shader, dependency, or asset-load work is required.
const {casework,cooper,roomFaces}=(()=>{
// Small cooperage and joinery shared by the island's different room builders.
// Emit faces into the caller's own finish batches. No material, tick or collider
// is allocated here. Lengths are actual metres, including the rims and feet.
const {cos,sin,PI,sqrt,min,max}=Math, tau=2*PI;
const oak=[0xaa7040,0x895032,0xb5804b,0x915b34,0x9c683d,0x805333,0xa96b3d,0x9c5c32,0xb7794a];
const iron=[0x343437,0x444446,0x4c4038,0x3d4240,0x403833,0x363537,0x473f3d];
const tint=(ink,l)=>{
 const ch=i=>min(255,Math.round((ink>>i&255)*l));
 return ch(16)<<16|ch(8)<<8|ch(0);
};
const random=i=>{const u=sin(i*23.293+87.32)*5271.71;return u-Math.floor(u)};
function roomFaces(P){
 return (m,c,a,b,d,e)=>e?P.quad(m,c,a,b,d,e):P.tri(m,c,a,b,d);
}

// A barrel is rolled along its axle. Positive t points at the display head.
// Keep the stave edges continuous through the bulge, with the hoops outside.
function cooper(put,x,y,z,r,h,{low=false,rack=false,laid=false,closed=true,seed=0,mark=true}={}){
 const n=low?8:rack?11:laid?14:16, u=tau/n, k=Math.floor(71*random(seed+2*x-z));
 const offset=.076+.122*random(k), scale=t=>.818+.154*(1-(2*t-1)**2);
 const p=(a,b,t)=>laid?[x+a*r,y+b*r,z+(t-.5)*h]:[x+a*r,y+t*h,z-b*r];
 const ring=(j,t,w=scale(t))=>p(w*cos(j*u+offset),w*sin(j*u+offset),t);
 const wall=(j,a,b,c,d,kind,col)=>put(kind,col,ring(j,a,c),ring(j+1,a,c),ring(j+1,b,d),ring(j,b,d));
 const steps=low?[0,.5,1]:rack?[0,.27,.73,1]:[0,.17,.5,.83,1];
 for(let j=0;j<n;j++){
  const wood=oak[(j*5+k+Math.floor(j/3))%oak.length];
  for(let i=1;i<steps.length;i++){
   const a=steps[i-1],b=steps[i],ca=scale(a),cb=scale(b);
   const light=laid?.92+.105*sin((j+.5)*u+offset):rack?.916:[.68,.91,1,.91][i-1];
   const ink=tint(wood,light*(.94+.086*random(k)));
   wall(j,a,b,ca,cb,'wood',ink);
   if(!low&&!rack){
    // A narrow dark strip on a tangent, inset visually between the staves.
    const f=(l,t)=>ring(j+l,t,scale(t)+.003);
    put('wood',0x3e291d,f(0,a),f(.038,a),f(.038,b),f(0,b));
   }
  }
  for(const t of low?[.082,.871]:rack?[.064,.476,.884]:[.048,.299,.652,.904]){
   const a=t,b=a+(low?.052:.048),v=scale(a)+.021,w=scale(b)+.021;
   const ink=iron[(j+k+Math.floor(t*5))%iron.length];
   wall(j,a,b,v,w,'iron',ink);
   if(!low){
    // Rolled edge and shadow of the strap on the stave underneath.
    wall(j,b,b,w,w-.05,'iron',0x887865);
    if(!rack)wall(j,a-.01,a,v-.012,v,'iron',0x231e1d);
    if((j+k)%4===0){
     const center=(a+b)/2,ra=(v+w)/2;
     const peg=(s,d)=>ring(j+.5+s,center+d,ra*cos(u/2)+.004+(w-v)*d/(b-a));
     put('iron',0xb19771,peg(-.054,0),peg(0,-.009),peg(.054,0),peg(0,.009));
    }
   }
  }
 }
 const heads=closed?[1,0]:[1];
 for(const side of heads){
  const sign=side?1:-1, t=side-sign*.018;
  const head=(kind,col,...v)=>put(kind,col,...(side?v:v.reverse()));
  const face=(a,b,d=0)=>p(a,b,t+d*sign);
  for(let j=0;j<n;j++){
   const a=ring(j,side,.818),b=ring(j+1,side,.818);
   if(low||(!laid&&!side)){
    head('wood',0x8c562e,a,b,p(0,0,low?t:side));continue;
   }
   const c=ring(j+1,side,.739),d=ring(j,side,.739),e=ring(j,t,.739),f=ring(j+1,t,.739);
   head('wood',oak[(k+j*2)%oak.length],a,b,c,d);
   head('wood',0x533423,d,c,f,e);
   head('wood',tint(0xb37c47,.86+.21*random(k)),e,f,p(0,0,t));
  }
  if(!laid&&!side)continue;
  if(low){
   const cap=(a,b)=>p(a,b,side);
   // Keep even the eight-sided lids legible at phone resolution.
   for(let i=-1;i<=1;i++){
    const b=i*.341,w=i===0?.713:.628;
    head('wood',0x513522,cap(-w,b),cap(w,b),cap(w,b+.021),cap(-w,b+.021));
   }
   continue;
  }
  // End boards are clipped to the circular lid, with a caulked join.
  for(let i=-2;i<=2;i++){
   const b=i*.267+.067*(random(k)-.5),a=sqrt(.709**2-b*b);
   head('wood',0x4d301d,face(-a,b,.0015),face(a,b,.0015),face(a,b+.016,.0015),face(-a,b+.016,.0015));
  }
  if(!rack&&side){
   // Short grain streaks following the sawn end boards.
   for(let i=0;i<12;i++){
    const b=.267*(i%5-2)+.036+.173*random(k+3*i),l=sqrt(max(0,.699**2-b*b));
    if(l<.18)continue;
    const a=-l*(.42+.58*random(k+4*i)),u=a+l*(.19+.82*random(k+i));
    head('wood',i%3?0x986136:0xc08e54,face(a,b,.0009),face(u,b,.0009),face(a+.08,b+.008,.0009));
   }
  }
  const dx=laid?0:.31,dy=laid?-.36:-.3;
  const bung=(j,b,v)=>face(dx+b*sin(j*tau/8),dy-b*cos(j*tau/8),v);
  for(let j=0;j<8;j++){
   head('iron',0x493525,bung(j,.119,.002),bung(j+1,.119,.002),bung(j+1,.086,.017),bung(j,.086,.017));
   head('wood',j<4?0xb48a53:0x96693e,bung(j,.086,.017),bung(j+1,.086,.017),face(dx,dy,.017));
  }
  if(mark){
   const a=(l,b)=>face(l,b+.142,.0034);
   // A cooper's burnt diamond and two tally strokes.
   for(const s of [-1,1]){
    for(const l of [-1,1]){
     const q=[a(l*.198,0),a(0,s*.105),a(0,s*.144),a(l*.258,0)];
     head('wood',0x512e1f,...(l*s>0?q.reverse():q));
    }
   }
   for(let i=0;i<1+k%3;i++){
    const b=(i-k%3/2)*.048;
    head('wood',0x41211a,a(b-.013,-.061),a(b+.013,-.061),a(b+.013,.06),a(b-.013,.06));
   }
  }
 }
}

// Closed shipping box with recessed boards, corner battens, blackened
// strapping and rope beckets on the short ends. The outer top is walkable.
function casework(put,x,y,z,w,h,d,{yaw=0,low=false,rope=true,seed=0}={}){
 const s=sin(yaw),c=cos(yaw),key=Math.floor(773*random(seed+x*.661+z*2.13));
 const m=min(w,h,d),gap=m*.006,rail=m*.106;
 const P=(a,b,e)=>[x+a*c+e*s,y+b,z-a*s+e*c];
 const board=i=>tint(oak[(key+i)%oak.length],.82+.23*random(key+i));
 const plane=(get,kind,col,l,t,r,b,v)=>put(kind,col,get(l,t,v),get(r,t,v),get(r,b,v),get(l,b,v));
 // The top is laid across the narrow axis and has no protruding hardware.
 const lid=(a,b,t)=>P(a,t,-b);
 plane(lid,'wood',0x473426,-w/2,-d/2,w/2,d/2,h-gap);
 const count=low?3:6;
 for(let j=0;j<count;j++)plane(lid,'wood',board(j),-w/2,-d/2+j*d/count+gap,w/2,-d/2+(j+1)*d/count-gap,h);
 for(let side=0;side<4;side++){
  const sign=side<2?1:-1,short=side%2,L=(short?d:w)/2,D=(short?w:d)/2;
  const a=(q,b,e)=>short?P(e*sign,b,-q*sign):P(q*sign,b,e*sign);
  const timber=(...v)=>plane(a,'wood',...v),strap=(...v)=>plane(a,'iron',...v);
  const depth=m*.043,v=D-depth;
  timber(0x332215,-L,0,L,h,v-gap);
  const n=low?3:Math.min(9,Math.max(4,Math.round(h/.227)));
  for(let j=0;j<n;j++){
   const b=h*j/n;
   timber(tint(board(j+side*2),j?.99:.61),-L+rail/2,b+gap,L-rail/2,b+h/n-gap,v);
   if(!low)timber(0xd1a570,-L+rail,b+h/n-gap*2,L-rail,b+h/n-gap,v+.001*m);
  }
  for(const t of [-1,1]){
   const q=t*(L-rail*.5);
   timber(board(side+3),q-rail/2,0,q+rail/2,h,D);
   put('wood',0x58361f,a(q-rail*t/2,0,D),a(q-rail*t/2,0,v-gap),a(q-rail*t/2,h,v-gap),a(q-rail*t/2,h,D));
   const b=t>0?h-rail*.82:0;
   timber(board(side+5),-L+rail,b,L-rail,b+rail*.82,D-gap);
   const r=b+(t<0?rail*.82:0);
   put('wood',t>0?0x482816:0xcda16a,a(-L+rail,r,v-gap),a(L-rail,r,v-gap),a(L-rail,r,D-gap),a(-L+rail,r,D-gap));
   if(low)continue;
   // Each vertical has a riveted corner shoe.
   for(const k of [0,1]){
    const yy=k?h-rail*.65:0;
    strap(0x3c3b39,q-rail*.49,yy,q+rail*.49,yy+rail*.65,D+.0018*m);
    const b=yy+.315*rail,r=.123*rail,u=D+.004*m;
    put('iron',0xbca07e,a(q-r,b,u),a(q,b-r,u),a(q+r,b,u),a(q,b+r,u));
   }
  }
  if(!short){
   const r=L-rail, y1=rail*.82,y2=h-y1;
   const end=(q,b)=>a(q,b,D-gap*1.8);
   const t=rail*1.11;
   put('wood',board(side+1),end(-r,y1+t),end(-r+t,y1),end(r,y2-t),end(r-t,y2));
   put('wood',0x422a19,end(-r+t,y1),a(-r+t,y1,v),a(r,y2-t,v),end(r,y2-t));
   put('wood',0xbd9361,end(-r,y1+t),end(r-t,y2),a(r-t,y2,v),a(-r,y1+t,v));
  }else if(rope&&!low){
   // U-shaped hemp handle with a dark underside and brass eye plates.
   const u=L*.39;
   for(const t of [-1,1]){
    strap(0x504132,t*u-rail*.394,.636*h,t*u+rail*.394,.757*h,v+.006*m);
    strap(0xb08a54,t*u-rail*.259,.672*h,t*u+rail*.259,.734*h,v+.009*m);
   }
   const at=(i,b,o)=>a((u+b)*cos(PI*i/10),.693*h-(m*.172+b)*sin(PI*i/10),v+.015*m+m*.044*sin(PI*i/10)+o);
   for(let i=0;i<10;i++){
    const t=rail*.19;
    put('rope',0x493820,at(i,t,0),at(i+1,t,0),at(i+1,0,t),at(i,0,t));
    put('rope',i%2?0xbc965b:0xd0a569,at(i,0,t),at(i+1,0,t),at(i+1,-t,0),at(i,-t,0));
   }
  }
 }
}

return {casework,cooper,roomFaces};
})();

export function roostDeck(P,{low=false,far=false,palette}={}){
  const B=P.box,T=P.tri,Q=P.quad,R=P.rod,fine=!low&&!far;
  const n=far?4:low?6:10;
  const beam=(kind,c,a,b,w,h)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],L=hypot(dx,dz);
    B(kind,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,hypot(L,dy),h,w,atan2(-dz,dx),0,atan2(dy,L));
  };
  // Radial split boards. Every polygon reaches the next elbow exactly,
  // including the clipped corners, the stair approach and the broad return.
  // Inlaid pitch lines share the plane of their planks instead of decals.
  const N=far?36:fine?144:72;
  const angles=Array.from({length:N+1},(_,i)=>tau*i/N);
  for(let i=0;i<4;i++)for(const phi of [atan2(6,9),atan2(9,6)])angles.push(i*PI/2+phi);
  angles.sort((a,b)=>a-b);
  for(let i=0;i<angles.length-1;i++){
    const a=angles[i],b=angles[i+1],A=distance(a),C=distance(b);
    const walk=(k,l,m,t,bridge=false)=>{
      const from=(theta,r,y)=>[sin(theta)*r,y,cos(theta)*r];
      const pt=(s,r,y=0)=>{
        const u=from(a,k+(l-k)*r,y),v=from(b,m+(t-m)*r,y);
        return [u[0]+s*(v[0]-u[0]),y,u[2]+s*(v[2]-u[2])];
      };
      const plank=(col,p,q,v,w)=>Q('wood',col,pt(p,v),pt(p,w),pt(q,w),pt(q,v));
      if(far)plank(oak,0,1,0,1);
      else{
        const gap=fine?.039:.024;
        const seam=.365+.074*(i%5);
        plank(tar,0,gap,0,1);
        if(bridge||low)plank(planks[(i+3)%8],gap,1,0,1);
        else{
          plank(planks[(i+3)%8],gap,1,0,seam);
          plank(wet,gap,1,seam,seam+.003);
          plank(planks[(i*3+1)%8],gap,1,seam+.003,1);
        }
        if(fine&&i%2===0){
          const xz=pt(.526,.938),x=xz[0],z=xz[2];
          Q('iron',iron,[x-.019,.003,z],[x,.003,z+.019],[x+.019,.003,z],[x,.003,z-.019]);
        }
      }
      const d=-.156;
      Q('wood',dock,pt(0,0,d),pt(1,0,d),pt(1,1,d),pt(0,1,d));
      if(bridge||a>=mouth-1e-5)Q('wood',oak,pt(0,0),pt(1,0),pt(1,0,d),pt(0,0,d));
      if(!bridge)Q('wood',oak,pt(1,1),pt(0,1),pt(0,1,d),pt(1,1,d));
      if(bridge&&b>=mouth-1e-5)Q('wood',oak,pt(1,1),pt(1,0),pt(1,0,d),pt(1,1,d));
    };
    walk(bore,A,bore,C);
    if(a<mouth-1e-5)walk(1.88,bore,1.88,bore,true);
  }
  // Ground-anchored piles. All substantial knees, ties and struts remain
  // outside the spiral cylinder, leaving the underside clear of the climb.
  for(const [x,z] of roostPosts){
    const sx=Math.sign(x),sz=Math.sign(z);
    R('wood',oak,[x,-20,z],[x,-.15,z],.29,n);
    if(!far){
      for(const y of [-15.91,-11.1,-5.862,-1.46]){
        R('iron',iron,[x,y-.125,z],[x,y+.125,z],.318,n);
        if(fine)for(const d of both)R('rope',rope,[x,y+.146*d-.026,z],[x,y+.146*d+.026,z],.341,n);
      }
      for(const d of both){
        const a=d>0?[x,-5.54,z]:[x,-5.86,z];
        const b=d>0?[sx*.783,-.534,z]:[x,-.534,sz*.783];
        beam('wood',oak,a,b,.275,.345);
        const u=d>0?[sx*8.79,-.32,z*.746]:[x*.746,-.32,sz*8.79];
        beam('wood',teak,[x,-3.8,z],u,.234,.286);
        if(fine){
          const knot=d>0?[x+sx*.265,-3.757,z]:[x,-3.757,z+sz*.265];
          R('brass',gold,[x,-3.757,z],knot,.074,6);
        }
      }
      beam('wood',dock,[x,-4.614,z],[sx*3.945,-.417,sz*3.945],.281,.336);
    }
  }
  const {team,trim}=palette;
  for(const [x,z,w,d,,,h] of screens){
    B('wood',dock,x,h/2,z,w-.072,h,d);
    if(far)continue;
    for(let i=0;i<6;i++)B('wood',planks[i],x,.96,z+(i-2.5)*.25,w-.05,1.91,.241);
    for(const u of [.22,1.57])B('iron',iron,x,u,z,w,.112,d);
    for(const side of both){
      B('wood',teak,x,h/2,z+side*.701,w,h,.118);
      B('paint',team,x+side*.138,.965,z,.036,1.03,.89);
      P.crest(x+side*.16,.97,z,.614,palette.crest??cream,team,side*PI/2);
      if(fine)for(const end of both)for(const y of [.22,1.57])
        B('brass',gold,x+side*.161,y,z+end*.567,.028,.056,.056);
    }
    B('wood',pine,x,1.946,z,w+.019,.096,d+.027);
  }
  if(!far){
    // The final inlay turns from the stairs toward the flag.
    const p=(x,z)=>[x,.018,z];
    Q('paint',palette.silk,p(0,2.54),p(1.48,2.54),p(1.39,2.69),p(0,2.69));
    Q('paint',palette.silk,p(1.48,2.54),p(2.23,3.43),p(2.08,3.48),p(1.39,2.69));
    Q('paint',palette.silk,p(2.23,3.43),p(2.23,4.18),p(2.08,4.18),p(2.08,3.48));
    for(const s of both)
      Q('paint',cream,p(2.155,4.94),p(2.155,5.14),p(2.155+s*.49,4.66),p(2.155+s*.49,4.46));
  }
  for(const d of both){
    B('wood',dock,6.84*d,-.426,0,.491,.51,17.55);
    B('wood',oak,0,-.362,6.84*d,17.55,.395,.421);
    if(!far){
      B('wood',oak,8.57*d,-.315,0,.246,.354,12.574);
      B('wood',teak,0,-.315,8.57*d,12.554,.354,.246);
      for(let i=-2;i<=2;i++){
        const a=i*2.21;
        B('wood',dock,a,-.278,6.955*d,.181,.235,3.412);
        B('wood',dock,6.955*d,-.278,a,3.412,.235,.181);
      }
      if(fine){
        // Tarred stays run through the knee beams, not the stair opening.
        for(const axis of [0,1]){
          const tie=t=>{
            const x=6.84*(t-1),y=-.623-2.21*t*(2-t);
            return axis?[6.84*d,y,x]:[x,y,6.84*d];
          };
          for(let j=0;j<12;j++)R('rope',rope,tie(j/6),tie((j+1)/6),.041,5);
        }
      }
    }
  }
  if(!far)for(let i=0;i<16;i++){
    const a=(i+.5)*PI/8;
    B('wood',dock,sin(a)*5.427,-.297,cos(a)*5.427,2.139,.309,.209,a);
  }

  // Waist-high bulwarks alternate with low firing shelves. Cross-braces,
  // interior kick plates and the outside rubbing strakes follow that cut.
  for(const {x,z,yaw,len:w,h} of outer){
    const pos=(u,v,d)=>{
      const [a,b]=local(x,z,yaw,u,d);
      return [a,v,b];
    };
    const sign=(x*sin(yaw)+z*cos(yaw))>0?1:-1;
    B('wood',oak,x,h*.5-.047,z,w,h+.094,.151,yaw);
    if(far)continue;
    B('wood',dock,x,-.19,z,w+.035,.224,.249,yaw);
    B('wood',teak,x,h-.043,z,w,.118,.226,yaw);
    B('paint',team,...pos(0,h-.13,.091*sign),w,.077,.051,yaw);
    const tall=h>.7,diag=w>3.38;
    if(!tall)continue;
    const dx=.119*sign;
    B('paint',team,...pos(0,.466,dx),w-.202,.566,.085,yaw);
    B('wood',pine,...pos(0,.168,-dx),w-.147,.102,.069,yaw);
    if(w>1.42){
      for(const s of both){
        const u=s*(w/2-.111);
        beam('wood',teak,pos(u,.728,-dx),pos(0,.112,-dx),.083,.117);
      }
      for(const v of [.243,.692]){
        const a=.159*sign;
        Q('brass',gold,pos(-w/2+.142,v,a),pos(w/2-.142,v,a),pos(w/2-.142,v+.024,a),pos(-w/2+.142,v+.024,a));
      }
    }
    if(fine){
      const N=Math.round(w/.348);
      for(let i=1;i<N;i++){
        const u=w*(i/N-.5),a=-.079*sign;
        Q('wood',tar,pos(u,.16,a),pos(u+.012,.16,a),pos(u+.012,.807,a),pos(u,.807,a));
      }
      B('brass',copper,...pos(0,h+.022,0),w-.192,.014,.042,yaw);
    }
    if(diag){
      // Two tails on each outside standard, inset below the rail cap.
      const folds=fine?14:6,at=(i,v)=>{
        const u=i/folds-.5;
        return pos(u*1.492,.724-v*(2.221+.91*abs(u)),sign*(.211+.055*sin(i*tau*2/folds)+v*.128));
      };
      for(let i=0;i<folds;i++){
        Q('cloth',i===0||i===folds-1?trim:team,at(i,0),at(i+1,0),at(i+1,.973),at(i,.973));
        Q('cloth',gold,at(i,.973),at(i+1,.973),at(i+1,1),at(i,1));
      }
      R('wood',tar,pos(0,-.449,.24*sign),pos(0,-.449,.371*sign),.576,low?8:16);
      P.crest(...pos(0,-.449,.383*sign),1.09,palette.crest??cream,team,yaw+(sign>0?0:PI));
      R('brass',gold,pos(-.85,.698,.211*sign),pos(.85,.698,.211*sign),.052,6);
    }
  }
  for(const [x,z,yaw] of stanchions.values()){
    B('wood',dock,x,.452,z,.206,1.333,.211,yaw);
    if(far)continue;
    B('iron',iron,x,1.062,z,.236,.093,.243,yaw);
    B('brass',gold,x,1.123,z,.176,.039,.176,yaw);
    if(fine){
      B('iron',iron,x,.176,z,.232,.126,.237,yaw);
      B('wood',oak,x,.963,z,.213,.055,.219,yaw);
      for(let i=0;i<3;i++)R('rope',rope,[x,.782+i*.045,z],[x,.818+i*.045,z],.152,8);
    }
  }
  // Short straight chords provide predictable collision at every detail
  // level. Omit the lower rope on distant meshes, keeping the full cap.
  for(const {x,z,yaw,len:w} of inner){
    B('wood',pine,x,.836,z,w+.025,.089,.145,yaw);
    if(far)continue;
    if(low)B('rope',rope,x,.431,z,w,.061,.052,yaw);
    else{
      const point=i=>{
        const u=i/4,v=.468-.34*u*(1-u),[a,b]=local(x,z,yaw,(u-.5)*w,0);
        return [a,v,b];
      };
      for(let i=0;i<4;i++)R('rope',rope,point(i),point(i+1),.031,5);
    }
  }
  if(!far)for(const [x,z,yaw] of uprights.values()){
    B('wood',oak,x,.426,z,.126,.913,.124,yaw);
    if(fine)B('iron',iron,x,.112,z,.148,.102,.145,yaw);
    B('brass',gold,x,.887,z,.149,.038,.148,yaw);
  }
  // Ropebound cases and tapered, iron-hooped cargo barrels. The lower
  // stack footprints are left broad enough to physically shield a player.
  for(const [x,z,a,w,d,h,type,y=0] of cargos){
    const pos=(u,b,t)=>{
      const [xx,zz]=local(x,z,a,u,t);
      return [xx,y+b,zz];
    };
    if(far){B('wood',oak,x,y+h/2,z,w,h,d,a);continue;}
    if(fine){
      if(type==='case'){
        casework(roomFaces(P),x,y,z,w,h,d,{yaw:a,seed:y});
        const f=-d/2;
        R('iron',iron,pos(0,h/2,f+.052),pos(0,h/2,f-.064),.264,12);
        P.crest(...pos(0,h/2,f-.074),.484,palette.crest??cream,team,a+PI);
      }else for(let i=-1;i<=1;i++){
        const [cx,cy,cz]=pos(i*w/3,0,0);
        cooper(roomFaces(P),cx,cy,cz,w*.161,h,{rack:true,closed:false,seed:i});
      }
      continue;
    }
    if(type==='case'){
      B('wood',teak,x,y+h/2,z,w-.074,h-.031,d-.091,a);
      for(const s of both){
        B('wood',pine,...pos(0,h*.5+s*(h*.5-.057),0),w,.113,d,a);
        B('wood',oak,...pos(s*(w/2-.067),h*.5,0),.122,h-.223,d-.009,a);
        B('iron',iron,...pos(s*(w/2-.181),h-.042,0),.096,.091,d+.01,a);
      }
      const f=-(d/2-.017);
      for(const s of both)beam('wood',pine,pos(-s*(w/2-.136),.129,f),pos(s*(w/2-.136),h-.129,f),.064,.093);
      R('iron',iron,pos(0,h/2,f+.041),pos(0,h/2,f-.073),.268,8);
      P.crest(...pos(0,h/2,f-.084),.484,palette.crest??cream,team,a+PI);
      if(fine){
        for(const s of both){
          B('iron',iron,...pos(s*(w/2-.181),.051,0),.097,.089,d+.014,a);
          for(const u of [.163,h-.178]){
            const v=s*(w/2-.064);
            R('brass',gold,pos(v,u,f+.008),pos(v,u,f-.033),.019,5);
          }
        }
        for(let j=0;j<4;j++){
          const b=.224+j*(h-.368)/4;
          Q('wood',tar,pos(-w/2+.128,b,f+.024),pos(w/2-.128,b,f+.024),
            pos(w/2-.128,b+.012,f+.024),pos(-w/2+.128,b+.012,f+.024));
        }
      }
    }else{
      const count=3,N=fine?12:7,width=w/count;
      for(let j=0;j<count;j++){
        const u=(j-1)*width,r=width*.478;
        const rim=(i,v,m)=>pos(u+r*m*cos(i*tau/N),h*v,r*m*sin(i*tau/N));
        const bands=fine?[[0,.821],[.049,.873],[.232,.946],[.293,.966],[.5,1],
          [.706,.966],[.767,.946],[.95,.873],[1,.821]]:[[0,.837],[.09,.891],[.5,1],[.909,.89],[1,.84]];
        for(let i=0;i<N;i++){
          const staves=planks[(i*3+2*j)%8];
          for(let k=1;k<bands.length;k++){
            const hoop=k===1||k===bands.length-1||(fine&&(k===3||k===6));
            const c=hoop?(j===1?copper:iron):staves;
            Q(hoop?'iron':'wood',c,rim(i,...bands[k-1]),rim(i,...bands[k]),
              rim(i+1,...bands[k]),rim(i+1,...bands[k-1]));
          }
          T('wood',pine,pos(u,h,0),rim(i+1,...bands[bands.length-1]),rim(i,...bands[bands.length-1]));
        }
        if(fine){
          const t=pos(u,h,.149);
          R('wood',dock,t,pos(u,h+.018,.149),.047,6);
          B('wood',tar,...pos(u,h+.003,0),r*1.607,.006,.012,a);
          for(const sign of both)B('wood',tar,...pos(u,h+.003,r*.399*sign),r*1.362,.006,.011,a);
        }
      }
    }
  }
}

// A riveted surveyor's tripod, geared yoke and three nested brass draws.
// Everything shares the deck's vertex batch, including the coated lenses.
export function roostSpyglass(P,{low,far,palette},{localYaw:a,scopePitch:p}){
  const {x,z,height:h,nose}=rookMount,R=P.rod,n=far?5:low?8:16,fine=!far&&!low;
  const bronze=0xad6429,sun=0xffd57a,leather=0x492821,ink=0x18212a;
  const at=(u,y,d)=>{
    const [xx,zz]=local(x,z,a,u,d);
    return [xx,y,zz];
  };
  const onAxis=(d,u=0,r=0)=>at(u,h-d*Math.tan(p)+r*cos(p),d+r*sin(p));
  const tube=(kind,col,start,end,r,b=r)=>R(kind,col,onAxis(start),onAxis(end),r,n,b);
  const ring=(d,r,w,c=sun)=>tube('brass',c,d-w/2,d+w/2,r);
  const post=(k,c,l,b,r,s=r)=>R(k,c,at(0,l,0),at(0,b,0),r,n,s);
  const legs=[];
  for(const angle of legAngles){
    const point=t=>{
      const radius=.48-.35*t;
      return [x+radius*sin(angle),.04+t*1.09,z+radius*cos(angle)];
    };
    R('wood',angle===legAngles[0]?pine:teak,point(0),point(1),.06,far?4:6,.081);
    if(far)continue;
    R('iron',iron,point(-.02),point(.11),.074,6);
    R('brass',gold,point(.085),point(.126),.077,6);
    R('iron',iron,point(.84),point(1),.089,6);
    legs.push(point(.365));
    if(fine){
      R('brass',gold,point(.347),point(.393),.081,6);
      R('brass',sun,point(.853),point(.879),.093,6);
    }
  }
  if(far){
    post('iron',iron,1.05,h,.16);
    tube('brass',gold,-.62,nose,.083,.178);
    return;
  }
  for(let i=0;i<3;i++)R('iron',iron,legs[i],legs[(i+1)%3],.021,5);
  post('brass',bronze,1.025,1.135,.24,.212);
  post('iron',ink,1.135,1.212,.193);
  post('brass',sun,1.204,1.241,.251);
  for(const side of both){
    const x=side*.172;
    R('iron',iron,at(x*.71,1.224,0),at(x,h,0),.066,7,.048);
    R('brass',gold,at(side*.12,h,0),at(side*.24,h,0),.096,n);
    R('iron',ink,at(side*.239,h,0),at(side*.26,h,0),.066,n);
    R('brass',sun,at(side*.257,h,0),at(side*.28,h,0),.035,6);
  }
  // Eyecup, draw tubes, leather grip, team enamel and flared sunshade.
  tube('iron',ink,-.688,-.568,.104,.071);
  tube('brass',gold,-.57,-.331,.069);
  tube('brass',bronze,-.336,-.162,.088);
  tube('wood',leather,-.166,.325,.118);
  tube('brass',gold,.32,.711,.139,.152);
  tube('glass',palette.team,.445,.58,.151,.154);
  tube('brass',bronze,.702,.836,.156,.196);
  tube('brass',gold,.833,nose,.196);
  ring(-.59,.086,.042);ring(-.338,.095,.034);ring(-.157,.13,.042);
  ring(0,.135,.087,gold);ring(.326,.15,.043);
  ring(.444,.157,.021);ring(.58,.159,.021);ring(.706,.166,.034);
  ring(nose-.02,.207,.046);
  if(fine){
    for(let i=0;i<7;i++)tube('iron',tar,.062+i*.036,.069+i*.036,.12);
    for(let i=0;i<6;i++)ring(-.31+i*.024,.092,.009,gold);
    for(let i=0;i<24;i++){
      const v=i*tau/24,point=r=>at(r*sin(v),1.244,r*cos(v));
      R('iron',ink,point(i%3?.22:.195),point(.245),.004,4);
    }
    for(const side of both){
      R('brass',bronze,at(.125*side,1.36,0),at(.125*side,1.29,-.385),.019,6);
      R('wood',teak,at(.125*side,1.29,-.374),at(.125*side,1.25,-.55),.039,8,.052);
    }
  }
  for(const [d,r,s] of [[nose,.172,1],[-.688,.077,-1]]){
    tube('iron',black,d,d+.009*s,r);
    tube('glass',0x126783,d+.009*s,d+.016*s,r*.86,r*.74);
    tube('glass',0x092237,d+.016*s,d+.021*s,r*.735,r*.66);
    if(fine)R('glass',0x9edfe1,onAxis(d+.021*s,-r*.24,r*.31),onAxis(d+.023*s,-r*.24,r*.31),r*.113,8);
  }
}
