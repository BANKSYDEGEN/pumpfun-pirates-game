// Broken broadside, treasure carrack and foundered two-master.
// All the timbers are cut in longitudinal, deck-height and transverse coordinates.
// The opening through the keel runs across the ship at the broken waist.
export function wrecks(g,variant=0,low=false){
  const k=variant%3, brig=k===1, broken=k===2, aft=k===0;
  const pick=(a,b,c)=>k===0?a:k===1?b:c;
  const rng=()=>g.rand(), lerp=(x,y,t)=>x+(y-x)*t;
  const wood=pick(0x965439,0x8f6231,0x63574b), dark=pick(0x4a2b25,0x443124,0x332c2b);
  const ochre=pick(0xd4a158,0xc8a576,0xa6986f),pitch=0x1c1f20, rope=0x6d5a41;
  const stripe=pick(0x813b33,0x265f60,0x423936), iron=0x273032, glass=0x162934;
  const tint=(c,m)=> (Math.min(255,m*(c>>16))<<16)|(Math.min(255,m*((c>>8)&255))<<8)|Math.min(255,m*(c&255));
  const age=(c)=>tint(c,.75+.44*rng());
  const quad=(...p)=>g.quad(...p), tri=(...p)=>g.tri(...p);
  const beam=(a,b,w,d,c,r=0)=>g.beam(a,b,w,d,c,r);
  const tube=(a,b,r,s,c,n=6)=>g.tube(a,b,r,s,c,n);
  const ang=pick(.23,-.46,.04), co=Math.cos(ang),si=Math.sin(ang);
  const heel=pick(.115,-.19,.15), z0=pick(-6.55,-6.35,-5.83);
  const P=(u,v,w=0)=>{
    const h=broken&&u>0?-.54:heel, ct=Math.cos(h),st=Math.sin(h);
    const dx=u+(broken?Math.sign(u)*.58:0), dz=ct*w-st*(v-1.25)+(broken&&u>0?.09*u:0);
    const y=ct*(v-1.25)+st*w+1.22+pick(-.046,.031,-.04)*u;
    return [-co*dx-si*dz,Math.max(-.22,y-.36),z0-si*dx+co*dz];
  };
  function block(pts,pad=.03){
    const col=i=>pts.map(t=>t[i]),x=col(0),y=col(1),z=col(2);
    g.solid(Math.min(...x)-pad,Math.min(...y)-pad,Math.min(...z)-pad,Math.max(...x)+pad,Math.max(...y)+pad,Math.max(...z)+pad);
  }
  function line(a,b,width=.031,sag=.27,c=rope){
    const n=low?1:3;
    let q=a;
    for(let i=1;i<=n;i++){
      const t=i/n,r=a.map((x,j)=>lerp(x,b[j],t)-(j===1?sag*t*(1-t)*4:0));
      tube(q,r,width,width,c,3);q=r;
    }
  }
  // Section through the rounded hull. Narrow garboards and broad wales curve up
  // into the bow. The port and starboard faces are built individually.
  const stations=[-7.2,-5.6,-4,-2.5,-1.45,1.54,2.8,4.5,6,7.2,8.1];
  const widths=[1.52,1.93,2.22,2.32,2.34,2.35,2.31,2.07,1.62,.91,.11];
  const V=[.0,.76,1.48,2.13,2.95,3.55,3.95],W=[.14,.65,.9,1,1,.975,.94];
  const rise=i=>i<3?(3-i)**1.5*.14:i>6?(i-6)**1.65*pick(.129,.195,.093):0;
  const skin=(i,j,s,off=0,dy=0)=>P(stations[i],V[j]+rise(i)*(j/6)+dy,s*(widths[i]*W[j]+off));
  const cap=(i,s,h=0,d=0)=>skin(i,6,s,d,h);
  const mix=(a,b,t)=>a.map((v,j)=>lerp(v,b[j],t));
  const inside=(a,b,c,d,t,q)=>mix(mix(a,b,t),mix(d,c,t),q);
  for(const s of [1,-1]){
    for(let i=0;i<11;i++){
      const torn=i===4||i===5,stop=torn?(s>0?3:5):6;
      for(let j=0;j<stop;j++){
        if(low&&j%2===1)continue;
        const last=Math.min(stop,j+(low?2:1));
        const a=skin(i,j,s,-.078),b=skin(i,last,s,-.078);
        beam(a,b,.18,.2,age(dark));
        if(last===stop&&torn)beam(b,skin(i,last,s,-.26,.15+rng()*.7),.12,.115,wood);
      }
      if(i===10||i===4)continue;
      const edge=i===3||i===5;
      const gn=!edge&&(i===1||i===2||i===6||i===7);
      const top=broken&&i===6?4:6;
      for(let j=0;j<top;j++){
        const a=skin(i,j,s),b=skin(i+1,j,s),c=skin(i+1,j+1,s),d=skin(i,j+1,s);
        const q=(t,h)=>inside(a,b,c,d,t,h);
        if(gn&&j===3){
          // Blackened, recessed gun ports, hinged lids and flared bronze barrels.
          quad(a,b,c,d,pitch);
          for(const x of [0,.73])quad(q(x,0),q(x+.27,0),q(x+.27,1),q(x,1),age(stripe));
          const gun=(dr,dy=0)=>mix(skin(i,j,s,dr,.39+dy),skin(i+1,j,s,dr,.39+dy),.5);
          if(!(broken&&i>5)&&!(s===-1&&low)){
            tube(gun(-.47),gun(.91),.216,.145,iron,low?5:8);
            tube(gun(.85),gun(.935),.177,.18,0x655645,low?5:8);
            if(!low){
              tube(gun(.94),gun(.955),.122,.12,0x0d1113,7);
              tube(gun(.07),gun(.125),.21,.209,0x916239,7);
            }
            quad(q(.23,1),q(.77,1),mix(skin(i,4,s,.64,.32),skin(i+1,4,s,.64,.32),.77),
              mix(skin(i,4,s,.64,.32),skin(i+1,4,s,.64,.32),.23),age(wood));
          }
          continue;
        }
        const strips=low?1:2;
        for(let l=0;l<strips;l++){
          if(edge&&j>=3&&rng()<.35)continue;
          if(broken&&i===7&&j===5)continue;
          const plank=age(j===5?stripe:j===0?0x4a4a39:wood);
          const lo=l/strips, hi=(l+1)/strips;
          const brokenEnd=edge&&j>=1;
          const start=brokenEnd&&i===5?(.09+rng()*.37):0;
          const end=brokenEnd&&i===3?(.48+rng()*.51):1;
          const p=q(start,lo),r=q(end,lo),t=q(end,hi),u=q(start,hi);
          quad(p,r,t,u,tint(plank,.66),tint(plank,.66),plank,plank);
          if(brokenEnd){
            const l=i===3?r:p,y=i===3?t:u;
            tri(l,y,q(i===3?end+.22:start-.22,lo+.17),age(wood));
          }
        }
      }
      if(!edge||top<5){
        for(const j of (low?[2,top]:[2,4,top])){
          if(top===4&&j!==2)continue;
          beam(skin(i,j,s,.045),skin(i+1,j,s,.045),.145,j===2?.19:.12,j===6?age(ochre):dark);
        }
        if(!low&&top===6)beam(skin(i,5,s,.045),skin(i+1,5,s,.045),.07,.067,age(ochre));
        if(top===6&&i>=6&&(i!==7||!broken)){
          const h=brig?.58:.4;
          beam(cap(i,s,h),cap(i+1,s,h),.10,.12,age(wood));
          const n=low?1:3;
          for(let l=0;l<n;l++){
            const a=mix(cap(i,s),cap(i+1,s),l/n),b=[a[0],a[1]+h,a[2]];
            beam(a,b,.086,.086,age(ochre));
          }
        }
      }
      if(!edge){
        for(const [j,m]of [[0,2],[2,top]]){
          block([skin(i,j,s),skin(i,m,s),skin(i+1,j,s),skin(i+1,m,s)]);
        }
      }else block([skin(i,0,s),skin(i,2,s),skin(i+1,0,s),skin(i+1,2,s)]);
    }
  }
  // Main deck, facing planks on the undersides of the two exposed cross sections.
  for(let i=0;i<10;i++){
    if(i===4)continue;
    const edge=i===3||i===5, count=low?6:13;
    beam(cap(i,-1,-.26),cap(i,1,-.26),.18,.23,dark);
    beam(P(stations[i],.1),P(stations[i+1],.1),.28,.34,dark);
    if(!edge)block([cap(i,-1,-.21),cap(i,1),cap(i+1,-1,-.21),cap(i+1,1)],.01);
    if(broken&&i===6)continue;
    for(let j=0;j<count;j++){
      const a=(j+.025)/count,b=(j+.985)/count;
      if(edge&&rng()<.46)continue;
      const board=(s,t)=>mix(mix(cap(i,-1),cap(i,1),s),mix(cap(i+1,-1),cap(i+1,1),s),t);
      const start=i===5?rng()*.62:0,end=i===3?1-rng()*.62:1;
      quad(board(a,start),board(a,end),board(b,end),board(b,start),age(0x916445));
    }
  }
  for(let j=0;j<6;j++){
    const a=skin(0,j,1),b=skin(0,j,-1),c=skin(0,j+1,-1),d=skin(0,j+1,1);
    quad(a,b,c,d,age(j===4?stripe:wood));
    if(j>=2)beam(a,b,.11,.13,j===4?ochre:dark);
    block([a,b,c,d]);
  }
  // Overhanging stern gallery with a lattice of leaded lights and carved stringers.
  const tiers=aft?2:1;
  for(let level=0;level<tiers;level++){
    const y=4.56+level*1.24, stern=-7.41-level*.17, front=pick(-3.88,-5.31,-4.12)-level*.62;
    const gallery=(u,v,w)=>P(u-.105*v,y+v,w*(1-.035*v));
    function windows(a,b,n){
      const p=(t,v)=>gallery(lerp(a[0],b[0],t),v,lerp(a[1],b[1],t));
      for(const v of [0,.295,1.04,1.24]){
        beam(p(0,v),p(1,v),v===0?.21:.116,v===0?.19:.117,v===0?dark:age(ochre));
      }
      for(let j=0;j<n;j++){
        const l=j/n,h=(j+1)/n,mid=(j+.5)/n,w=rng();
        quad(p(l,0),p(h,0),p(h,.3),p(l,.3),age(stripe));
        quad(p(l,1),p(h,1),p(h,1.24),p(l,1.24),age(wood));
        if(w>.18)quad(p(l,.3),p(h,.3),p(h,1.04),p(l,1.04),glass,glass,0x355355,0x426366);
        beam(p(l,.2),p(l,1.13),.09,.104,age(wood));
        if(!low&&w>.18){
          beam(p(l,.655),p(h,.655),.035,.034,ochre);
          beam(p(mid,.3),p(mid,1.05),.036,.036,ochre);
        }
      }
      block([p(0,0),p(1,0),p(0,1.25),p(1,1.25)]);
    }
    windows([stern,-1.76],[stern,1.76],6);
    for(const s of [-1,1]){
      windows([stern,s*1.76],[front,s*2.07],aft?5:3);
      beam(gallery(stern,0,s*1.76),gallery(stern,1.33,s*1.76),.2,.2,age(ochre));
      if(!low)for(let i=0;i<3;i++){
        const u=lerp(stern,front,i/3);
        beam(P(u,y-.79,s*1.48),gallery(u,.02,s*1.89),.148,.148,age(wood));
      }
    }
    quad(gallery(front,0,-2.07),gallery(front,0,2.07),gallery(front,1.26,2.07),gallery(front,1.26,-2.07),age(dark));
    block([gallery(front,0,-2),gallery(front,1.26,2)]);
    if(!level){
      for(const s of [-1,1])quad(P(stern,4.56,s*1.76),P(front,4.56,s*2.07),P(front,3.9,s*2.07),P(stern,4.41,s*1.52),age(stripe));
    }
    for(let j=0;j<8;j++){
      const p=(u,z)=>gallery(u,1.24,z*(u===stern?1.75:2.07)),l=j*.25-1;
      quad(p(stern,l),p(front,l),p(front,l+.25),p(stern,l+.25),age(wood));
    }
    block([gallery(front,1.24,-2),gallery(front,1.24,2),gallery(stern,1.24,-1.75),gallery(stern,1.24,1.75)]);
  }
  const top=4.56+tiers*1.24;
  const stern=-7.6-(tiers-1)*.17;
  // The rail and its lower edge must both use the ship frame. Use the
  // upper gallery's rear roof edge so the carved crest meets its own roof
  // even when the hull is heeled or has settled nose-down.
  const crown=[[0,.61],[.71,.47],[1.32,.21],[1.7,.38]];
  const roofU=-7.41-(tiers-1)*.17-.105*1.24;
  for(const s of [-1,1]){
    const points=crown.map(([w,h])=>P(stern,top+h,s*w));
    const foot=crown.map(([w])=>P(roofU,top,s*w*(1.75/1.7)*(1-.035*1.24)));
    for(let j=0;j<3;j++){
      const a=points[j],b=points[j+1];
      quad(a,b,foot[j+1],foot[j],stripe);
      beam(a,b,.102,.102,ochre);
    }
    const lamp=h=>P(stern-.04,top+h,s*1.65);
    tube(lamp(0),lamp(.45),.06,.061,dark);
    tube(lamp(.45),lamp(.78),.114,.16,0xb88647);
    tube(lamp(.78),lamp(.93),.214,.04,0x474435);
  }
  // Bowsprit and stays. Broken stays end at the surviving chainplates.
  const bowsprit=brig?12.45:broken?9.67:11.4;
  const bow=P(bowsprit,brig?7.82:broken?4.85:6.41);
  beam(P(6.4,4.16),bow,.24,.23,wood);
  beam(P(8.1,.12),P(8.42,5.38),.24,.28,dark);
  line(P(8.25,2.75),bow,.049,.34);
  for(const s of [-1,1])line(P(6,4.39,s*1.5),bow,.027,.29);
  // Ratlines, fighting tops, split spars and fragments of tarred canvas. Each
  // surviving strip has its own length. The last row pulls to a frayed point.
  function mast(u,h,rake,lean,span,sail,flag=false){
    const at=(v,w=0,dx=0)=>P(u+rake*(v-3)+dx,v,lean*(v-3)+w);
    const pole=v=>at(v);
    const y=h-.99,turn=brig?.65:broken?-.46:.39;
    const cloth=pick(0xd5b782,0xcaaa7f,0x938161);
    tube(pole(1.8),pole(h),.219,.123,wood,low?6:9);
    for(let a=4.42;a<h-.36;a+=1.34)tube(pole(a),pole(a+.11),.206,.207,pitch);
    const spar=(w,v=0,dx=0)=>at(y+v+w*.087,w,w*turn+dx);
    tube(spar(-span),spar(0),.066,.118,wood);
    tube(spar(0),spar(span),.118,.068,wood);
    for(const s of [-1,1]){
      const rack=(d)=>P(u+d,3.69,s*2.08);
      const apex=pole(y-.36);
      line(rack(-.85),apex,.036,.04);
      line(rack(.82),apex,.036,.04);
      line(spar(s*span),P(u-1.85,3.78,s*2.01),.031,.46);
      if(!low){
        line(rack(.03),apex,.021,.04);
        for(let i=1;i<13;i++){
          beam(mix(rack(-.85),apex,i/15),mix(rack(.82),apex,i/15),.021,.021,rope);
        }
      }
    }
    if(h>7.9){
      tube(pole(y-.54),pole(y-.21),.34,.68,dark,8);
      tube(pole(y-.24),pole(y-.12),.714,.69,ochre,8);
    }
    if(sail){
      g.bend=.22;
      const n=low?12:24, m=low?3:6;
      const lengths=Array.from({length:n+1},(_,i)=>{
        const v=i/n,dist=Math.abs(v-.61);
        return (1.4+.8*Math.cos(7*v))*(.72+.44*rng())+dist*.77;
      });
      const fabric=(i,a,len=lengths[i])=>{
        const w=span*(2*i/n-1)*.96;
        return spar(w*(1-a*.08),-len*a-.056,.45*Math.sin(a*2.87)+.115*Math.cos(6*w)*a+.21*a);
      };
      for(let i=0;i<n;i++){
        if(rng()<.17)continue;
        const c=tint(cloth,.82+.19*rng());
        for(let j=0;j<m;j++){
          const b=j/m,t=(j+1)/m;
          if(j===m-1){
            tri(fabric(i,b),fabric(i+1,b),fabric(i,t,lengths[i]+rng()*.49),c);
          }else{
            quad(fabric(i,b),fabric(i+1,b),fabric(i+1,t),fabric(i,t),tint(c,.89),c,c,tint(c,.83));
          }
        }
      }
    }
    g.bend=0;
    if(flag){
      g.bend=.38;
      // An old split swallowtail. Its hoist follows the rake of the mast.
      const p=(t,f)=>at(h-f*1.21-t*.26,.24*Math.sin(7*t),-2.27*t);
      for(let i=0;i<8;i++){
        const t=i/8,z=t+.125,edge=.5-Math.max(0,z-.62)*.77;
        quad(p(t,0),p(z,0),p(z,edge),p(t,.5-Math.max(0,t-.62)*.77),stripe);
        quad(p(t,1),p(z,1),p(z,1-edge),p(t,.5+Math.max(0,t-.62)*.77),stripe);
      }
    }
    g.bend=0;
    return pole(h);
  }
  if(aft){
    const main=mast(-2.71,10.06,-.28,-.17,3.52,true,true);
    const fore=mast(4.59,7.58,.43,-.28,2.91,false);
    line(main,fore,.039,.52);line(fore,bow,.032,.24);
    // A yard lies on the foredeck at a precarious diagonal.
    tube(P(2.47,3.68,-1.64),P(6.73,5.42,2.33),.171,.079,age(wood));
  }else if(brig){
    const main=mast(-2.68,8.41,-.64,-.29,2.43,false);
    const fore=mast(4.46,9.78,-.23,-.24,3.28,true,true);
    line(main,fore,.031,.51);line(fore,bow,.036,.16);
    const a=P(6.20,5.14), b=P(10.82,7.5);
    for(let i=0;i<8;i++){
      const t=i/8,v=(i+1)/8;
      const edge=t=>mix(a,b,t),p=t=>mix(edge(t),fore,1-t);
      const f=t=>{const q=p(t);q[2]+=.42*Math.sin(t*3.14);return q;};
      if(i<6||i===7)quad(edge(t),edge(v),f(v),f(t),age(0x9f7051));
    }
  }else{
    const main=mast(-3,9.32,-.77,.14,2.5,true,true);
    line(main,P(-6.42,5.42,.95),.05,.35);
    const boom=P(4.52,1.46,6.71);
    tube(P(3.65,3.27,-1.52),boom,.237,.138,age(wood),8);
    line(P(6.77,4.01),boom,.037,.45);
  }
  // Debris field and its broken cargo. Placed in front of the broadside, away
  // from the center lane and the treasure's interaction point.
  function barrel(x,z,y){
    const p=(dy)=>[x,y+dy,z];
    tube(p(0),p(.52),.346,.428,age(wood),low?6:10);
    tube(p(.52),p(1.08),.428,.346,age(wood),low?6:10);
    for(const m of (low?[.14,.88]:[.12,.41,.63,.92])){
      const r=.355+.17*Math.min(m,1.08-m);
      tube(p(m),p(m+.062),r+.016,r+.016,iron,low?6:10);
    }
    if(!low){
      tube(p(1.07),p(1.092),.35,.33,age(ochre),10);
      tube(p(1.09),p(1.098),.284,.274,age(wood),10);
    }
  }
  const cx=brig?5.45:-5.18,cz=pick(.8,1.37,2.49);
  barrel(cx,cz,-.10);
  barrel(cx+.75,cz-.61,-.20);
  if(!low)barrel(cx-.22,cz-.92,-.16);
  block([[cx-.57,-.1,cz-1.17],[cx+1.15,.99,cz+.34]]);
  const nx=brig?-5.31:4.88,nz=pick(1.51,2.27,3.62);
  // A fluked anchor half buried on its crown.
  const A=(x,y,z=0)=>[nx+x-.58*y,y,nz+z-.15*y];
  tube(A(0,.02),A(0,2.26),.136,.093,0x393638);
  beam(A(0,1.76,-.79),A(0,1.76,.79),.18,.16,dark);
  for(const s of [-1,1]){
    beam(A(0,.13),A(.72*s,.38),.168,.151,iron);
    beam(A(.72*s,.38),A(1.1*s,.86),.139,.125,iron);
    tri(A(.81*s,.45,-.29),A(1.1*s,1.07),A(.81*s,.45,.29),age(0x735549));
  }
  const ring=a=>A(.196*Math.cos(a),2.39+.196*Math.sin(a));
  for(let i=0;i<10;i++)tube(ring(i*Math.PI*.2),ring((i+1)*Math.PI*.2),.048,.048,iron,4);
  for(let i=0;i<(low?14:36);i++){
    const x=(i%2?1:-1)*(2.96+rng()*6.7),z=rng()*7-2.78,a=rng()*Math.PI;
    const dx=Math.cos(a)*(.31+.89*rng()),dz=Math.sin(a)*(.25+.81*rng());
    beam([x-dx,-.035,z-dz],[x+dx,.025+rng()*.23,z+dz],.1+.19*rng(),.1,age(wood),.1*rng());
  }
  // Sponge chimneys, coralline crust and stalks on exposed strakes.
  const clusters=low?7:18;
  for(let i=0;i<clusters;i++){
    const section=[0,1,2,6,7,8,9][i%7],side=i%4?1:-1;
    const p=i<7?cap(section,side,.015):skin(section,2,side,.063);
    const t=i%3===0?0xb95439:i%3===1?0xc67846:0x739275;
    if(!low&&section!==6)g.rock(p,[.25,.12,.17],age(0x64806a),0,932+i);
    for(let j=0;j<(low?2:4);j++){
      const h=.09+rng()*.34,x=p[0]+.24*(rng()-.5),z=p[2]+.07*(rng()-.5);
      const b=[x+.095*(rng()-.5),p[1]+h,z+side*.14];
      tube([x,p[1]-.075,z],b,.042,.083,age(t),5);
      if(!low)tube(b,[b[0],b[1]+.015,b[2]],.056,.053,0x532e2e,5);
    }
  }
}
