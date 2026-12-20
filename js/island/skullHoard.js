import * as THREE from 'three';

// A ship's strongbox, opened towards the aisle. Coordinates below are local
// to the box, measured from the surface of the vault floor.
export function addHoard(emit,low=false) {
  const brass=0xeab054, iron=0x34373a, pitch=0x181413, bronze=0x965420;
  const gold=[0xdea036,0xf6c74f,0xd68425,0xffdf87,0xfbb135,0xb76c1f];
  const plank=[0x683620,0x824426,0x572b19,0x723919,0x663116];
  const tau=Math.PI*2, c=Math.cos(.434), s=Math.sin(.434);
  let seed=53494;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const batches=new Map();
  function tri(col,mat,a,b,d) {
    const key=mat+col;
    if(!batches.has(key)) batches.set(key,{col,mat,p:[]});
    batches.get(key).p.push(...a,...b,...d);
  }
  function quad(col,mat,a,b,d,e) {
    tri(col,mat,a,b,d);tri(col,mat,d,e,a);
  }
  function block(x,y,z,w,h,d,col,mat='metal',bevel=0,yaw=0) {
    const ca=Math.cos(yaw),sa=Math.sin(yaw);
    const corners=(k,height)=>[[-1,1],[1,1],[1,-1],[-1,-1]].map(([u,v])=>{
      const a=u*(w*.5-k),b=v*(d*.5-k);
      return [x+ca*a-sa*b,height,z+sa*a+ca*b];
    });
    const bot=corners(0,y-h*.5),top=corners(bevel,y+h*.5);
    quad(col,mat,...top);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      quad(col,mat,bot[i],bot[j],top[j],top[i]);
    }
    if(y-h*.5>.001)quad(col,mat,...bot.reverse());
  }
  // Cask hoops, interior staves and pair of end caps share one sprung curve.
  const n=low?8:14;
  const lid=(x,i,r)=>[x,.712+.876*i/n-.088*r*Math.sin(i*Math.PI/n),
    -.423-.095*i/n-r*Math.sin(i*Math.PI/n)];
  function hoop(x,w,r,col,mat) {
    for(let j=0;j<n;j++){
      quad(col,mat,lid(x-w/2,j,r),lid(x+w/2,j,r),lid(x+w/2,j+1,r),lid(x-w/2,j+1,r));
    }
  }
  block(0,.343,0,1.738,.675,.84,pitch,'wood');
  const boards=low?4:6;
  for(let i=0;i<boards;i++) {
    const h=.625/boards,y=.046+h*(i+.5);
    block(0,y,0,1.752,h-.006,.853,plank[i%5],'wood');
  }
  for(const y of [.043,.674]) {
    block(0,y,0,1.828,.086,.92,iron);
    block(0,y+.028,0,1.836,.013,.924,brass,'gold');
    if(!low)block(0,y-.029,0,1.836,.009,.924,bronze,'gold');
  }
  // The brass-edged lip stands proud of the lining and the loose ducats.
  block(0,.719,0,1.76,.008,.85,pitch,'wood');
  for(const side of [-1,1]){
    block(0,.729,side*.434,1.818,.025,.034,brass,'gold');
    block(side*.89,.729,0,.038,.025,.835,brass,'gold');
  }
  for(let j=0;j<n;j++){
    const a=j+.016,b=j+1-.016;
    quad(plank[(j+1)%5],'wood',lid(-.875,a,.315),lid(.875,a,.315),lid(.875,b,.315),lid(-.875,b,.315));
    quad(plank[j%5],'wood',lid(-.875,b,.349),lid(.875,b,.349),lid(.875,a,.349),lid(-.875,a,.349));
    quad(pitch,'wood',lid(-.875,j,.326),lid(.875,j,.326),lid(.875,j+1,.326),lid(-.875,j+1,.326));
  }
  block(0,1.581,-.513,1.821,.076,.078,iron);
  block(0,1.599,-.472,1.825,.017,.012,brass,'gold');
  for(const side of [-1,1]){
    const e=side*.875;
    block(e,.373,0,.057,.568,.87,iron);
    for(let i=0;i<n;i++){
      const a=lid(e,i,.349),b=lid(e,i+1,.349);
      tri(0x462416,'wood',a,b,lid(e,n*.5,0));
      const cap=e+side*.004;
      if(i<n-1)tri(iron,'metal',lid(cap,i,.349),lid(cap,i+1,.349),lid(cap,i+1,.255));
      if(i>0)tri(iron,'metal',lid(cap,i+1,.255),lid(cap,i,.255),lid(cap,i,.349));
    }
    for(const u of [.544,.852]){
      const x=side*u;
      block(x,.358,.445,.103,.68,.048,iron);
      block(x,.354,.470,.013,.635,.008,bronze,'gold');
      hoop(x,.103,.287,iron,'metal');
      hoop(x,.024,.273,brass,'gold');
      if(!low)hoop(x,.103,.356,iron,'metal');
      const bolt=(x,y,z,w)=>{
        const a=[x-w,y,z],b=[x,y-w,z],d=[x+w,y,z],e=[x,y+w,z],q=[x,y,z+.016];
        tri(brass,'gold',a,b,q);tri(brass,'gold',b,d,q);
        tri(brass,'gold',d,e,q);tri(brass,'gold',e,a,q);
      };
      for(const y of (low?[.129,.58]:[.112,.273,.449,.612]))bolt(x,y,.475,.023);
      if(!low)for(const i of [3,7,11])bolt(...lid(x,i,.271),.022);
    }
    block(side*.56,.716,-.394,.151,.123,.112,brass,'gold');
    // The handles hinge out from iron end plates.
    for(const dz of [-.15,.15])block(side*.917,.445,dz,.051,.12,.082,brass,'gold');
    if(!low){
      for(let j=0;j<9;j++){
        const loop=(i,r)=>[side*(.949+.05*Math.sin(Math.PI*i/9)),.445-r*Math.sin(Math.PI*i/9),r*Math.cos(Math.PI*i/9)];
        quad(bronze,'gold',loop(j,.132),loop(j,.169),loop(j+1,.169),loop(j+1,.132));
      }
    }
  }
  // Raised brass escutcheon and keyway, facing the aisle.
  block(0,.471,.455,.259,.334,.065,iron);
  block(0,.473,.493,.208,.259,.028,brass,'gold',.012);
  const bezel=(a,r,z)=>[r*Math.sin(a),.508+r*Math.cos(a),z];
  const facets=low?8:16;
  for(let i=0;i<facets;i++){
    const a=tau*i/facets,b=tau*(i+1)/facets;
    quad(bronze,'gold',bezel(a,.078,.507),bezel(b,.078,.507),bezel(b,.060,.523),bezel(a,.060,.523));
    quad(0xffcf76,'gold',bezel(a,.060,.523),bezel(b,.060,.523),bezel(b,.035,.523),bezel(a,.035,.523));
    tri(pitch,'metal',bezel(a,.035,.523),bezel(b,.035,.523),bezel(0,0,.523));
  }
  quad(pitch,'metal',[-.014,.49,.525],[-.03,.402,.525],[.03,.402,.525],[.014,.49,.525]);
  block(0,1.574,-.433,.15,.17,.027,brass,'gold');
  if(!low)block(0,1.556,-.416,.070,.081,.014,iron);

  function turn(x,y,z,profile,count,col,mat='gold') {
    const row=([r,h])=>Array.from({length:count},(_,i)=>[x+r*Math.cos(i*tau/count),y+h,z+r*Math.sin(i*tau/count)]);
    let last=row(profile[0]);
    for(let j=1;j<profile.length;j++){
      const next=row(profile[j]);
      for(let i=0;i<count;i++){
        const k=(i+1)%count;
        if(profile[j-1][0])tri(col,mat,last[i],next[i],last[k]);
        if(profile[j][0])tri(col,mat,next[i],next[k],last[k]);
      }
      last=next;
    }
  }
  // Compass rose inlaid on the bowed inner lid.
  const badge=(a,r,d)=>[Math.cos(a)*r,1.125+Math.sin(a)*r,-.615-.108*Math.sin(a)*r+d];
  const seg=low?16:32;
  for(let i=0;i<seg;i++){
    const a=tau*i/seg,b=tau*(i+1)/seg;
    tri(0x20343b,'metal',badge(a,.276,0),badge(b,.276,0),badge(0,0,0));
    quad(bronze,'gold',badge(a,.276,.007),badge(b,.276,.007),badge(b,.276,-.19),badge(a,.276,-.19));
    quad(brass,'gold',badge(a,.276,.007),badge(b,.276,.007),badge(b,.254,.007),badge(a,.254,.007));
  }
  for(let j=0;j<8;j++){
    const a=j*tau/8,b=badge(a,j%2?.165:.24,.026);
    tri(0xffda7a,'gold',badge(a,.00,.047),badge(a-.51,.072,.021),b);
    tri(0xab6829,'gold',badge(a,.00,.047),b,badge(a+.51,.072,.021));
  }

  // Scalloped piles taper into the dust. Coins follow the mound's tangent
  // plane, keeping the lip seated on the slope.
  function pile(x,y,z,rx,rz,h,count) {
    const point=(u,v)=>[x+rx*u,y+h*(1-u*u-v*v),z+rz*v];
    const m=low?10:16, rings=low?2:4;
    let prev;
    for(let i=0;i<=rings;i++){
      const row=Array.from({length:m},(_,j)=>{
        const a=j*tau/m,r=i/rings;
        return point(r*Math.sin(a),r*Math.cos(a));
      });
      if(i)for(let j=0;j<m;j++){
        const b=(j+1)%m,col=gold[(i*3+j*5)%6];
        tri(col,'gold',row[j],row[b],prev[j]);
        if(i>1)tri(col,'gold',prev[j],row[b],prev[b]);
      }
      prev=row;
    }
    const sides=low?6:8;
    for(let i=0;i<count;i++){
      const a=i*2.39996,r=Math.sqrt((i+.19)/count)*.92, u=r*Math.sin(a),v=r*Math.cos(a);
      const [cx,cy,cz]=point(u,v),radius=(.044+rand()*.028)*(low?1.24:1);
      const coin=gold[Math.floor(rand()*6)],dy=.007+rand()*.013;
      const disk=Array.from({length:sides},(_,j)=>{
        const dx=radius*Math.sin(a+j*tau/sides),dz=radius*Math.cos(a+j*tau/sides);
        return [cx+dx,Math.max(y+.002,cy+dy-2*h*(u*dx/rx+v*dz/rz)),cz+dz];
      });
      for(let j=1;j<sides-1;j++)tri(coin,'gold',disk[0],disk[j],disk[j+1]);
      // Darken the exposed edges of coins that overhang the pile.
      if(r>(low?.84:.795))for(let j=0;j<sides;j++){
        const p=disk[j],q=disk[(j+1)%sides];
        if((p[0]-cx)*u+(p[2]-cz)*v<0) continue;
        const foot=([a,b,d])=>[a,y,d];
        quad(bronze,'gold',q,p,foot(p),foot(q));
      }
    }
  }
  pile(0,.723,0,.851,.407,.207,low?70:172);
  pile(-.613,0,.886,.529,.407,.158,low?36:94);
  pile(.461,0,.728,.581,.351,.119,low?24:72);
  // A loose scatter connects the separate mounds with the foot of the chest.
  for(let i=0;i<(low?7:17);i++){
    const side=i%2?1:-1;
    const x=side*(.94+.20*rand()),z=(side===1?.94:.325)+.29*rand();
    const h=.012+rand()*.009;
    turn(x,0,z,[[.052,0],[.052,h],[0,h]],low?6:8,gold[i%6]);
  }
  const stacks=low?3:7;
  for(let i=0;i<stacks;i++){
    const x=-.765+i*.148,z=1.282+.089*Math.sin(i*3.834),h=.054+.126*rand();
    turn(x,0,z,[[.059,0],[.059,h],[0,h]],low?6:10,gold[(i*7)%6]);
    if(!low)for(let j=1;j<4;j++)turn(x,0,z,[[.060,h*j/4],[.060,h*j/4+.006]],10,bronze);
  }
  // Truncated ingots and two hammered drinking cups.
  for(let i=0;i<4;i++){
    const y=(i===3?.096:0)+.048,z=i===3?1.186:1.021+i*.165;
    block(.58,y,z,.385,.096,.161,gold[(i+1)%6],'gold',.018,.053);
    if(!low)block(.58,y+.049,z,.083,.003,.041,bronze,'gold',0,.053);
  }
  for(const [x,y,z] of [[-1.102,0,.173],[1.078,0,.773]]){
    const chalice=[[.122,0],[.118,.029],[.025,.08],[.025,.208],[.13,.299],[.147,.438],[.124,.438],[.11,.34],[0,.302]];
    const coupe=[[.109,0],[.096,.018],[.026,.058],[.024,.134],[.145,.213],[.163,.294],[.144,.294],[.127,.23],[0,.158]];
    turn(x,y,z,x<0?chalice:coupe,low?7:12,brass);
    if(!low){
      turn(x,y,z,x<0?[[.023,.117],[.057,.146],[.025,.184]]:[[.025,.068],[.051,.095],[.025,.119]],10,bronze);
      turn(x,y,z,x<0?[[.145,.395],[.152,.417]]:[[.159,.265],[.166,.286]],12,0xffe29c);
    }
  }
  // Cut stones caught in the ducats.
  for(const [x,y,z,col] of [[-.42,.852,.043,0xc11033],[.34,.858,.011,0x0fb1a7],[-.689,.12,1.058,0xa40924],[.289,.091,.87,0x3cd6af],[.834,.013,.992,0x9c1838]]){
    turn(x,y,z,[[0,0],[.084,.065],[.048,.108],[0,.108]],low?5:8,col,'gem');
  }
  if(!low)for(let i=0;i<20;i++){
    const t=i/19,x=.097+.347*t,z=1.405+.105*Math.sin(t*Math.PI);
    turn(x,0,z,[[0,0],[.020,.019],[0,.04]],5,0xf6dfb5,'bone');
  }

  for(const {col,mat,p} of batches.values()){
    for(let i=0;i<p.length;i+=3){
      const x=p[i],z=p[i+2];
      p[i]=4.87+c*x-s*z;p[i+1]+=.035;p[i+2]=-10.56+s*x+c*z;
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.computeVertexNormals();emit(g,col,mat);
  }
}
