// The pier starts at the straight edge of the shore apron. +Z points to
// shore. The planks, fender piles and rails share the same measured bents.
const sides=[-1,1], piles=Array.from({length:8},(_,i)=>-.43-i*3.96);
const head=piles[7], railX=1.605, wingX=5.21, ladder=-30.5;
const {sin,cos,PI}=Math, turn=2*PI;
const oak=[0xac865f,0x9b7555,0xa47e5e,0xb2906e,0x956c4a,0xa48262,0xaf8964];
const teak=0x815335,walnut=0x573523,wet=0x3a3028,ground=0x443425,coal=0x2b2c28,
 iron=0x273237,brass=0xc08b43,gilt=0xf0c77c,teal=0x155455,marine=0x153b3f,
 hemp=0xb89765,salt=0xead2a9,rust=0xa83720,sage=0x596445,torch=0xffc256;
const rnd=i=>{const v=sin(i*321.34+97.45)*17892.18;return v-Math.floor(v);};

// These narrow strips represent the two continuous ropes and their posts.
// The sides of the casting platform remain open to small boats and swimmers.
export const gillyRail=[
  ...sides.flatMap(s=>[
    [s*railX,(piles[0]+head)/2,.236,piles[0]-head+.245],
    [s*(railX+wingX)*.5,head,wingX-railX+.214,.355],
    [s*wingX,-34.204,.36,.39],
  ]),
  [-3.73,-28.63,2.18,.67],   // bait lockers and rod rack
  [4.65,-28.54,.99,.54],    // line basket and fender
];

export function gillyPier(P,{low=false,far=false,H=()=>-4,water=-2.6}={}){
  const B=P.box,R=P.rod,Q=P.quad,T=P.tri,fine=!low&&!far;
  const rise=(k,c,x,y,z,h,r,n=6,rt=r)=>R(k,c,[x,y,z],[x,y+h,z],r,n,rt);
  const front=(k,c,x,y,z,w,h)=>Q(k,c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  const hz=(k,c,x,y,z,w,d)=>Q(k,c,[x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2]);
  const pin=(x,z)=>{
    const r=.022,y=.0025;
    Q('iron',iron,[x-r,y,z],[x,y,z+r],[x+r,y,z],[x,y,z-r]);
    if(fine)T('brass',brass,[x-r*.64,y+.001,z],[x,y+.001,z+r*.67],[x+r*.71,y+.001,z]);
  };
  // Taut line and draped cordage use continuous uncapped tubes. A frame in
  // the plane of the bend keeps the rope cross sections from rolling over.
  function strand(pt,n,r,axis,col=hemp,sides=4,mat='rope'){
    const ring=(i,j)=>{
      const [x,y,z]=pt(i/n),a=j*turn/sides,f=r*cos(a),g=r*sin(a);
      if(axis===0)return [x,y+f,z+g];
      if(axis===1)return [x+f,y,z+g];
        return [x+f,y-g,z];
    };
    for(let i=0;i<n;i++)for(let j=0;j<sides;j++)
      Q(mat,col,ring(i,j),ring(i,j+1),ring(i+1,j+1),ring(i+1,j),j===2?.80:1);
  }
  function loop(x,y,z,r,t,col,mat='rope',n=12){
    const pt=(i,j)=>[x+cos(i*turn/n)*(r+j*t),y,z+sin(i*turn/n)*(r+j*t)];
    for(let i=0;i<n;i++){
      const a=pt(i,1),b=pt(i+1,1);
      Q(mat,col,pt(i,-1),pt(i+1,-1),b,a);
      Q(mat,col,[a[0],y-.043,a[2]],a,b,[b[0],y-.043,b[2]],.72);
    }
  }
  const top=far?0:-.035;
  B('wood',far?teak:ground,0,top-.116,-14,3.20,.232,28);
  B('wood',far?teak:ground,0,top-.116,-31.25,10.80,.232,6.50);

  // Waterlogged foot, dry barrel, two iron dog bands and an overhanging cap.
  // Pile depth follows the local lake bed all the way through the shore break.
  function pile(x,z,capped,mast){
    const bottom=Math.min(water-.62,H(x,z)-.35);
    const y=capped?1.024:.486,r=capped?.147:.159;
    if(far){
      B('wood',teak,x,(bottom+y)*.5,z,.242,y-bottom,.242);
      B('paint',teal,x,y-.124,z,.266,.252,.266);
      if(mast)B('light',torch,x,1.31,z,.217,.52,.217);
      return;
    }
    const n=low?6:9;
    rise('wood',wet,x,bottom,z,water+.18-bottom,r+.026,n,r+.009);
    rise('wood',teak,x,water+.18,z,y-water-.18,r+.01,n,r);
    if(fine){
      rise('wood',sage,x,water+.062,z,.166,r+.013,n);
      rise('iron',iron,x,-.49,z,.115,r+.026,n);
    }
    rise('iron',iron,x,.058,z,.115,r+.02,n);
    rise('paint',teal,x,y-.24,z,.246,r+.015,n);
    rise('brass',brass,x,y-.258,z,.047,r+.024,n);
    if(!mast){
      rise('wood',teak,x,y+.006,z,.051,r+.008,n,r-.015);
      if(fine)rise('iron',iron,x,y+.057,z,.03,.062,6);
      return;
    }
    // Lacquered green storm lantern, glazed core and caged oil burner.
    rise('iron',iron,x,y+.006,z,.119,.177,n,.117);
    rise('brass',brass,x,1.14,z,.061,.207,n);
    rise('light',torch,x,1.201,z,.354,.128,n,.158);
    rise('iron',iron,x,1.555,z,.056,.215,n);
    rise('copper',brass,x,1.611,z,.175,.229,n,.074);
    if(fine){
      rise('iron',coal,x,1.786,z,.064,.075,n);
      for(let i=0;i<6;i++){
        const a=i*PI/3;
        R('brass',brass,[x+.145*sin(a),1.17,z+.145*cos(a)],[x+.182*sin(a),1.603,z+.182*cos(a)],.015,4);
      }
      loop(x,1.374,z,.164,.012,iron,'iron',8);
    }
    P.lamp(x,1.376,z,.91);
  }
  for(let i=0;i<piles.length;i++){
    const z=piles[i];
    for(const d of sides){
      const x=railX*d;
      pile(x,z,true,i===0||i===4||i===7);
      if(i===7)continue;
      const end=piles[i+1];
      if(far){
        B('rope',hemp,x,.797,(z+end)*.5,.063,.063,z-end);
        continue;
      }
      const count=low?4:7;
      strand(u=>[x,.864-.661*u*(1-u),z+(end-z)*u],count,.036,2,hemp,low?3:5);
      strand(u=>[x,.415-.512*u*(1-u),z+(end-z)*u],count,.023,2,0x978063,3);
      if(fine){
        loop(x,.508,z,.161,.018,hemp,'rope',8);
        loop(x,.458,z,.161,.018,hemp,'rope',8);
        // Inverted knee under the outer bearer, with an iron fishplate.
        const h=Math.min(1.31,Math.max(.42,-water*.57));
        B('wood',teak,d*1.484,-.38-h*.5,z-1.19,.158,.154,Math.hypot(2.35,h),0,-Math.atan2(h,2.35));
      }
    }
    B('wood',wet,0,-.371,z,i===7?10.61:3.45,.259,.217);
  }
  for(const d of sides){
    B('wood',teak,d*1.565,far?-.197:-.175,-14,.142,.35,28);
    B('wood',wet,d*5.348,-.245,-31.25,.10,.32,6.5);
    pile(d*wingX,head,true,false);
    pile(d*wingX,-34.204,false,false);
    if(!far){
      for(const z of [-31.23,-34.204]){
        const y=Math.min(H(d*railX,z)-.26,water-.48);
        rise('wood',wet,d*railX,y,z,-y-.208,.175,6);
      }
      B('wood',teak,d*1.515,-.301,-31.218,.159,.32,6.45);
      for(const z of [head,-34.204]){
        const dx=d*(wingX-railX);
        R('wood',wet,[d*railX,-.58,z],[d*wingX,Math.min(-1.74,water+.25),z],.1,4);
        if(z===head)strand(u=>[d*railX+dx*u,.858-.31*u*(1-u),z],low?4:8,.044,0,hemp,4);
      }
    }
  }
  B('wood',wet,0,-.38,-34.19,10.8,.257,.235);
  B('wood',teak,0,-.237,-34.418,10.8,.215,.157);
  const heel=Math.min(-1.4,water-.59),rungs=1+Math.floor((-heel-.4)/.45);
  if(far){
    // The streaming proxy is shown before detail and has the same solid
    // wing boundaries and usable water ladder. Keep those boundaries visible.
    for(const d of sides){
      B('rope',hemp,d*(railX+wingX)*.5,.797,head,wingX-railX,.070,.078);
      const z=ladder+d*.44;
      B('iron',iron,5.537,(heel+.57)*.5,z,.086,.57-heel,.086);
      B('iron',iron,5.194,.287,z,.09,.546,.09);
      B('brass',brass,5.3655,.575,z,.39,.083,.085);
    }
    for(let i=0;i<rungs;i++)B('wood',wet,5.532,-.4-i*.45,ladder,.147,.071,.95);
    return;
  }

  // Each eased arris is a pair of narrow facets. Hairline seams read as
  // dark wood because a continuous underslab sits directly below the planks.
  function plank(a,b,z,d,seed){
    const t=z-d*.5+.005,u=z+d*.5-.005,c=oak[Math.floor(rnd(seed+.16)*oak.length)];
    const left=a+.005,right=b-.005,bevel=.013;
    const p=[left,0,t+bevel],q=[left,0,u-bevel],v=[right,0,u-bevel],w=[right,0,t+bevel];
    Q('wood',c,p,q,v,w);
    Q('wood',c,p,w,[right,-.041,t],[left,-.041,t],.60);
    Q('wood',c,q,[left,-.042,u],[right,-.042,u],v,1.10);
    if(!fine)return;
    for(const x of [left+.117,right-.117])pin(x,z+(rnd(seed*2.79+x)-.5)*.104);
    if(rnd(seed+77)>.38){
      const x=rnd(seed*91+55)>.5?left:right;
      const dir=x===left?1:-1,zz=z+d*.20;
      T('wood',ground,[x,.001,zz-.009],[x,.001,zz+.009],[x+dir*(.067+rnd(seed+1)*.31),.001,zz],.77);
    }
  }
  const count=low?56:78;
  for(let i=0;i<count;i++){
    const d=28/count,z=-(i+.5)*d;
    if(fine&&i%4===2){
      const seam=rnd(i-6)>.5?.53:-.53;
      plank(-1.494,seam,z,d,i);plank(seam,1.494,z,d,i+8);
    }else plank(-1.494,1.494,z,d,i);
  }
  for(const d of sides){
    hz('wood',oak[1],d*1.548,.001,-14,.101,27.998);
    hz('brass',brass,d*1.477,.003,-14,.024,27.975);
    hz('brass',brass,d*1.478,.003,-28.351,.025,.696);
  }
  const rows=low?13:18;
  for(let i=0;i<rows;i++){
    const d=6.50/rows,z=-28-(i+.5)*d,q=i%2===0?.33:-.33;
    plank(-5.4,-1.86+q,z,d,3*i);plank(-1.86+q,1.84+q,z,d,i+11);plank(1.84+q,5.4,z,d,4*i+19);
  }

  // Brass and holly inlaid wind rose on the broad casting head.
  const roseZ=-31.239,star=(i,r,y)=>[sin(i*PI/8)*r,y,roseZ-cos(i*PI/8)*r];
  const n=low?24:48;
  for(let i=0;i<n;i++){
    const a=i*16/n,b=(i+1)*16/n;
    T('paint',marine,[0,.006,roseZ],star(b,1.456,.006),star(a,1.456,.006));
    Q('brass',brass,star(a,1.414,.007),star(b,1.414,.007),star(b,1.459,.007),star(a,1.459,.007));
    if(fine)Q('brass',gilt,star(a,1.252,.008),star(b,1.252,.008),star(b,1.268,.008),star(a,1.268,.008));
  }
  for(let i=0;i<16;i++){
    const end=star(i,i%2?.577:i%4?1:1.369,.009);
    T('brass',gilt,[0,.009,roseZ],end,star(i-.5,.306,.009));
    T('brass',brass,[0,.009,roseZ],star(i+.5,.306,.009),end);
    if(fine&&i%4)T('paint',salt,star(i-.087,1.39,.01),star(i,1.29,.01),star(i+.087,1.39,.01));
  }
  rise('brass',brass,0,.01,roseZ,.012,.117,12);

  // The side rails continue into the water. Two gooseneck grips turn
  // over the edge and leave the walk-on step at x=4.72 completely free.
  for(const d of sides){
    const z=ladder+d*.44;
    rise('iron',iron,5.537,heel,z,.53-heel,.043,low?5:8);
    rise('iron',iron,5.194,.014,z,.516,.047,low?5:8);
    rise('brass',brass,5.194,.005,z,.067,.105,7);
    const p=i=>[5.3655+.1715*cos(i*PI/5),.53+.1715*sin(i*PI/5),z];
    for(let i=0;i<5;i++)R('brass',brass,p(i),p(i+1),.049,low?4:7);
    B('iron',iron,5.468,-.191,z,.215,.085,.107);
  }
  for(let i=0;i<rungs;i++){
    const y=-.4-i*.45; // matches the lagoon hand and foot targets in dock/ladders.js
    B('wood',i<rungs-3?oak[2]:wet,5.532,y,ladder,.147,.071,.95);
    if(fine)B('brass',brass,5.578,y+.037,ladder,.043,.015,.827);
  }
  // The plaque and two working stations sit well outside the centerline.
  function badge(x,z,angle){
    B('wood',walnut,x,.764,z,2.72,.839,.133);
    for(const d of sides){
      B('wood',teak,x+d*1.21,.48,z,.137,.969,.138);
      B('brass',brass,x,.76+d*.385,z+.081,2.782,.048,.051);
    }
    B('paint',marine,x,.766,z+.073,2.644,.684,.032);
    P.sign('GILLY’S PIER',x+.222,.761,z+.098,2.031,.546,salt,teal,angle);
    P.crest(x-1.053,.759,z+.10,.559,gilt,marine,angle);
  }
  badge(-3.39,head+.021,0);
  // An open, ventilated teak bait locker with brass strap hinges.
  const cx=-3.789,cz=-28.62;
  B('wood',walnut,cx,.274,cz,1.793,.543,.653);
  B('wood',oak[0],cx,.567,cz,1.882,.085,.695);
  for(const d of sides){
    B('brass',brass,cx+d*.711,.306,cz,.052,.599,.682);
    B('brass',brass,cx+d*.711,.607,cz,.075,.018,.687);
  }
  if(fine)for(let i=0;i<3;i++)front('wood',oak[(i+4)%7],cx,.142+i*.136,cz-.329,1.344,.093);
  B('iron',iron,cx,.512,cz-.346,.146,.168,.025);
  if(fine)R('brass',brass,[cx,.486,cz-.36],[cx,.486,cz-.414],.045,6);
  // Rod rack facing the water. Each cane tapers from the grip to the tip.
  const rodCount=low?2:3;
  for(let i=0;i<rodCount;i++){
    const x=cx-.59+i*.334,z=cz+.091,slope=-.07+i*.116;
    const at=(h,dz=0)=>[x+slope*h,.608+h,z-.124*h+dz];
    R('iron',iron,at(0),at(.376),.081,6);
    R('wood',oak[2],at(.374),at(.819),.047,6);
    R('wood',i%2?teak:brass,at(.819),at(2.473-i*.114),.026,5,.009);
    const a=at(.568,-.067);
    R('brass',brass,[a[0]-.082,a[1],a[2]],[a[0]+.082,a[1],a[2]],.103,low?6:10);
    if(fine){
      for(const h of [.327,.751,1.331,1.846])R('iron',iron,at(h),at(h+.044),h>.8?.029:.052,5);
      R('rope',salt,at(.617,-.094),at(2.473-i*.114),.004,3);
    }
  }
  // A coiled heaving line atop the basket by the ladder.
  const bx=4.648,bz=-28.588;
  rise('wood',teak,bx,.012,bz,.567,.235,low?8:12,.299);
  for(const y of [.105,.494])rise('iron',iron,bx,y,bz,.053,.257+y*.126,low?8:12);
  for(let i=0;i<(low?2:4);i++)loop(bx,.62+.042*i,bz,.235-.028*i,.043,hemp,'rope',low?8:14);
  // Tanned hanging net with cork floats. The mesh sags against the rail on the shore side.
  const v=(t,s)=>[1.884+t*2.131,.907-.106*sin(t*PI)-s*(.715+.411*sin(t*PI)),head+.147+.093*sin(s*PI)];
  if(fine){
    for(let i=0;i<13;i++){
      const t=i/12;
      for(const d of sides){
        const width=Math.min(1,d>0?(1-t)*5:t*5);
        if(width>.001)strand(u=>v(t+d*u*width/5,u*width),4,.009,1,0xa78b61,3);
      }
    }
    for(let i=1;i<=5;i++)
      strand(u=>v(u,i/5),6,.007,0,0x94764b,3);
  }
  strand(u=>v(u,0),6,.022,0,hemp,4);
  for(let i=0;i<=6;i++){
    const a=i/6;
    R('wood',i%2?rust:salt,v(a-.031,0),v(a+.031,0),.055,5);
  }
  // Four red panels and four bands of ivory canvas across a soft torus.
  const segments=low?16:32,round=low?5:8;
  const ring=(i,j)=>{
    const a=turn*i/segments,b=turn*j/round,r=.366+cos(b)*.106;
    return [3.229+r*cos(a),.728+r*sin(a),head-.169+sin(b)*.106];
  };
  for(let i=0;i<segments;i++)for(let j=0;j<round;j++)
    Q('cloth',i%(segments/4)<segments/16?salt:rust,ring(i,j),ring(i+1,j),ring(i+1,j+1),ring(i,j+1));
  for(const d of sides){
    B('wood',teak,3.229+d*.25,.588,head,.137,1.198,.165);
    B('brass',brass,3.229+d*.25,1.179,head,.155,.064,.181);
  }
}
