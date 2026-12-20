// The surveyor's chart is drawn once in the cottage texture cache. It is
// shared by the desk and the optional player-positioned wall chart.
const {sin,cos,PI,pow}=Math, TAU=2*PI;
export function drawSeaChart(c,w,h) {
  let seed=482;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const umber='#5a3724', wine='#9b3023', buff='#f6e4ac';
  const path=(pts,colour,width=1,fill=null)=>{
    c.beginPath();
    for(const [x,y] of pts)c.lineTo(x,y);
    if(fill){c.closePath();c.fillStyle=fill;c.fill();}
    if(colour){c.lineWidth=width;c.strokeStyle=colour;c.stroke();}
  };
  const ring=(x,y,r,colour,width=1,fill=null)=>{
    c.beginPath(); c.arc(x,y,r,0,TAU);
    if(fill){c.fillStyle=fill;c.fill();}
    c.strokeStyle=colour;c.lineWidth=width;c.stroke();
  };
  const label=(name,x,y,size=19)=>{
    c.fillStyle=umber;c.font='italic '+size+'px serif';c.textAlign='center';c.fillText(name,x,y);
  };
  c.save(); c.scale(w/1024,h/704);
  const wash=c.createRadialGradient(462,316,38,462,316,630);
  wash.addColorStop(0,'#f0dfb1');wash.addColorStop(.75,'#dfbf82');wash.addColorStop(.96,'#b6854b');wash.addColorStop(1,'#906437');
  c.fillStyle=wash;c.fillRect(0,0,1024,704);
  for(let i=0;i<2300;i++){
    c.fillStyle=i%2?'#79461b1c':'#fff8e938';
    c.fillRect(1024*rnd(),704*rnd(),1+4*rnd(),1+2*rnd());
  }
  for(const n of [18,23,36,40]){
    c.strokeStyle=umber;c.lineWidth=n===23?3:1;c.strokeRect(n,n,1024-2*n,704-2*n);
  }
  c.fillStyle=umber;
  for(let i=0;i<98;i+=2)for(const y of [24,669])c.fillRect(23+i*9.98,y,9.98,11);
  for(let i=0;i<66;i+=2)for(const x of [24,989])c.fillRect(x,23+i*9.97,11,9.97);
  c.beginPath();c.rect(40,40,944,624);c.clip();
  for(const [x,y] of [[201,504],[809,174],[658,540]]){
    for(let k=0;k<16;k++){
      const a=PI*k/16,dx=cos(a)*1200,dy=sin(a)*1200;
      path([[x-dx,y-dy],[x+dx,y+dy]],k%4?'#6248324d':'#85311e82',.9);
    }
  }
  // Two island chains, a cape, and soundings around the shallows.
  for(const [x,y,rx,ry] of [[71,181,164,154],[252,285,56,42],[324,329,20,18],[482,269,107,52],
      [581,336,56,36],[639,370,27,17],[813,436,111,65],[935,486,39,40],[1001,267,71,112],
      [723,400,17,9],[448,591,62,41],[535,518,34,22],[658,94,107,58],[359,126,53,31]]){
    const pts=[];
    let t=1;
    for(let i=0;i<96;i++){
      const a=i*TAU/96;
      t=.55*t+.45*(.7+.55*rnd());
      const r=t+.13*cos(5*a+x)+.08*sin(11*a+y);
      pts.push([x+r*rx*cos(a),y+r*ry*sin(a)+.23*rx*cos(a)]);
    }
    path(pts,'#70897e80',13,'#98a991');
    path(pts,'#f2d79d',6,'#a3a26b');
    path(pts,umber,1.7,'#a9a673');
    for(let i=0;i<rx*.22;i++){
      const u=x+(rnd()-.5)*rx,v=y+(rnd()-.5)*ry;
      path([[u-6,v+4],[u,v-6],[u+7,v+4]],'#674120c4',1.35,'#c7b882');
    }
    if(rx>45) for(let i=0;i<8;i++){
      const [u,v]=pts[i*12]; label(2+Math.floor(19*rnd()),x+1.36*(u-x),y+1.36*(v-y),12);
    }
  }
  c.setLineDash([8,9]);c.beginPath();c.moveTo(247,252);
  c.bezierCurveTo(272,506,529,395,633,264);c.bezierCurveTo(756,113,744,372,835,420);
  c.lineWidth=4;c.strokeStyle=wine;c.stroke();c.setLineDash([]);
  for(const sign of [-1,1]) path([[835-16,420+sign*16],[835+16,420-sign*16]],wine,6);
  label('Emerald Reach',424,353);label('Whaler’s End',830,567);
  label('Starlight Keys',623,617);label('Cabo de Oro',504,179);
  label('S O U T H   S E A',420,477,15);
  // Compass and two square-riggers.
  c.save();c.translate(201,504);
  for(const r of [60,65,85,90])ring(0,0,r,umber,r===85?2:1);
  for(let i=0;i<64;i++){
    const a=TAU*i/64;path([[79*cos(a),79*sin(a)],[85*cos(a),85*sin(a)]],umber,1.3);
  }
  for(let i=0;i<16;i++){
    const l=i%2?49:i%4?78:107;
    for(const s of [-1,1])path([[0,0],[0,-l],[s*10,-26]],umber,1,s>0?buff:i%4?umber:wine);
    c.rotate(PI/8);
  }
  ring(0,0,12,umber,2,buff);ring(0,0,6,umber,1,wine);
  for(const [n,x,y] of [['N',0,-114],['S',0,130],['W',-122,6],['E',122,6]])label(n,x,y,21);
  c.restore();
  for(const [x,y] of [[828,190],[612,495]]){
    path([[x-26,y],[x+31,y-3],[x+17,y+9],[x-17,y+7]],umber,2,umber);
    for(const d of [-13,5,20]){
      const top=y-(d===5?55:40);
      path([[x+d,y],[x+d,top]],umber,1.8);
      path([[x+d,top],[x+d-14,top+4],[x+d,top+6]],wine,1,wine);
      path([[x+d-11,top+10],[x+d+7,top+10],[x+d+11,y-8],[x+d-8,y-8]],umber,1.5,buff);
    }
    for(let i=0;i<3;i++)path([[x-32+i*4,y+14+i*4],[x+27-i*5,y+14+i*4]],umber,1);
  }
  c.restore();
}

// All measurements are in room-local metres. The desk, chair pads and
// backrests follow cabinRestSpots(), including the two different sit yaws.
export function cottageStudy({THREE,W,low,m,box,cyl,orb,bar,torus,geo,aoPad,chairBack}) {
  const {woodL,woodD,timber,gold,brass,curtain,cream,bookR,bookG,bookB,leaf,glow}=m;
  const sides=[-1,1], tx=W/2-2.2,tz=.2,wx=-W/2+.55,wz=-2.35;
  const n=low?6:10;
  function surface(mat,cols,rows,at){
    const p=[],uv=[],ix=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows, k=j*(cols+1)+i;
      p.push(...at(u,v)); uv.push(u,v);
      if(i<cols&&j<rows)ix.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);
    }
    const shape=new THREE.BufferGeometry();
    shape.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    shape.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    shape.setIndex(ix);shape.computeVertexNormals();
    return geo(mat,shape);
  }
  const turned=(mat,x,y,z,profile,segments=n)=>geo(mat,new THREE.LatheGeometry(
    profile.map(([h,r])=>new THREE.Vector2(r,h)),segments),x,y,z);
  const pin=(mat,x,y,z,r)=>geo(mat,new THREE.IcosahedronGeometry(r,0),x,y,z);

  // Paired trestles, turned legs with brass shoes and a gold fillet.
  aoPad(2.4,1.6,tx,tz,.38);
  box(woodD,tx,.929,tz,2.15,.122,1.3);
  box(brass,tx,.875,tz,2.156,.014,1.306);
  box(woodL,tx,.847,tz,2.085,.047,1.243);
  box(timber,tx,.792,tz,1.96,.09,1.13);
  box(woodD,tx,.358,tz,1.69,.089,.12);
  for(const s of sides){
    const x=tx+s*.85;
    box(woodD,x,.24,tz,.22,.11,1.077);
    box(woodL,x,.30,tz,.176,.046,1.02);
    for(const t of sides){
      const z=tz+t*.411;
      box(timber,x,.166,z,.19,.052,.206);
      turned(woodL,x,.32,z,low ? [[0,.087],[.12,.105],[.34,.056],[.44,.102]] :
        [[0,.087],[.042,.087],[.089,.106],[.146,.092],[.21,.062],[.34,.049],[.38,.088],[.45,.096]]);
      for(const y of low?[.683]:[.367,.676]) cyl(brass,x,y,z,.093,.093,.022,n);
      if(!low)pin(gold,tx+s*.982,.79,tz+t*.415,.022);
    }
    box(gold,tx,.992,tz+s*.588,1.955,.005,.009);
    box(gold,tx+s*.975,.992,tz,.009,.005,1.18);
  }
  // The rolls share the exact edges and UVs of the sheet.
  surface(m.chart,low?18:38,4,(u,v)=>{
    const curl=pow(Math.abs(u*2-1),16);
    return [tx-.145+(u-.5)*1.167, .998+.049*curl+.002*cos(19*u+v*3),tz+(.5-v)*.85];
  });
  // Open pocket compass and dividers, away from the seated player's hands.
  {
    const x=tx-.827,z=tz+.219;
    cyl(brass,x,1.019,z,.11,.109,.058,n*2);
    cyl(cream,x,1.052,z,.093,.093,.008,n*2);
    torus(gold,x,1.054,z,.099,.009,PI/2,0,0,n*2);
    for(const s of sides)box(s>0?bookR:timber,x+s*.029,1.061,z+s*.023,.076,.005,.014,-.68);
    pin(gold,x,1.063,z,.013);
    if(!low){
      torus(brass,x-.10,1.038,z+.084,.025,.005,PI/2,0,0,10);
      for(const s of sides)bar(brass,[tx-.47,1.018,tz+.22],[tx-.31,1.013,tz+.07+s*.056],.008,5);
      pin(gold,tx-.47,1.018,tz+.22,.016);
    }
  }
  // Small brass candlesticks leave the centre of the chart readable.
  for(const [dx,dz,h] of [[-.849,-.304,.26],[-.898,-.135,.157]]){
    const x=tx+dx,z=tz+dz;
    turned(brass,x,.99,z,[[0,.068],[.026,.073],[.064,.019],[.109,.02],[.122,.066],[.147,.06]]);
    cyl(cream,x,1.129+h*.5,z,.032,.037,h,n);
    cyl(glow,x,1.17+h,z,.003,.02,.085,6);
  }

  // Sea-green globe with continents, brass latitude rule and a tilted axis.
  {
    const x=tx+.74,y=1.357,z=tz-.321,r=.192;
    const ocean=new THREE.MeshStandardMaterial({color:0x1a6273,roughness:.42,metalness:.12,fog:false});
    ocean.userData.key='hs-globe';
    turned(woodD,x,.99,z,[[0,.163],[.031,.167],[.054,.12],[.069,.113],[.088,.06],[.157,.034]],n*2);
    cyl(brass,x,1.038,z,.153,.157,.012,n*2);
    geo(ocean,new THREE.SphereGeometry(r,n*2,n+2),x,y,z);
    // Project each miniature island outline onto the sphere.
    for(const [a,b,w,h] of [[-.55,.56,.55,.413],[-.29,-.19,.239,.452],[.69,.323,.48,.249],
        [.44,-.053,.269,.444],[1.26,.32,.339,.328],[1.57,-.46,.314,.185],[2.31,.08,.337,.47],
        [-1.69,.135,.424,.282],[-2.31,-.349,.375,.362]]){
      surface(woodL,low?9:17,low?2:3,(u,v)=>{
        const phi=u*TAU,rad=(.018+.982*v)*(.984+.151*sin(phi*3+a)+.134*cos(phi*5+b));
        const lng=a+rad*w*cos(phi),lat=b+rad*h*sin(phi),R=r+.003;
        return [x-R*cos(lng)*cos(lat),y+R*sin(lat),z+R*sin(lng)*cos(lat)];
      });
    }
    torus(gold,x,y,z,.217,.012,0,PI/2,0,n*3);
    torus(brass,x,y,z,.211,.007,PI/2-.20,0,0,n*3);
    bar(brass,[x,y-.216,z-.058],[x,y+.216,z+.058],.012,6);
    pin(gold,x,y+.22,z+.059,.025);
  }

  // Galleon model in a cradle. The transverse sections narrow at the
  // stern and sweep to a point at the bow. All three masts share a keel.
  {
    const X=tx+.694, Z=tz+.234;
    box(woodD,X,1.011,Z,.211,.042,.427);
    box(brass,X,1.038,Z,.195,.015,.409);
    const rope=(mat,a,b,r=.0023)=>bar(mat,[X+a[0],a[1],Z+a[2]],[X+b[0],b[1],Z+b[2]],r,4);
    const hull=(u,v)=>{
      const p=2*v-1;
      const width=(.095-.034*p*p)*(1-pow(v,6))+.002;
      return [X+width*sin((u-.5)*PI),1.04+.105*(1-sin(PI*u))+.034*p*p,Z+p*.252];
    };
    surface(woodL,6,low?5:9,hull);
    surface(woodD,1,8,(u,v)=>hull(u,v));
    for(const side of [0,1]){
      const S=low?4:7;
      for(let k=0;k<S;k++)bar(gold,hull(side,k/S),hull(side,(k+1)/S),.0055,4);
    }
    rope(woodL,[0,1.153,.153],[0,1.212,.333],.009);
    for(const [i,[dz,H]] of [[-.154,.279],[-.011,.425],[.136,.333]].entries()){
      const h=1.145+H;
      rope(woodL,[0,1.11,dz],[0,h+.03,dz],.006);
      for(const sign of sides)rope(timber,[sign*.079,1.152,dz-.051],[0,h-.008,dz]);
      for(let j=0;j<(i===0?1:2);j++){
        const w=(.241+(i===1? .063:0)-.073*j),top=h-.022-(j?H*.348:0),length=H*(j? .459:i===0? .662:.31);
        rope(woodD,[-w*.56,top,dz],[w*.56,top,dz],.005);
        surface(cream,low?3:6,low?3:5,(u,v)=>{
          const k=(u-.5)*2,wind=sin(v*PI)*(.84-.23*k*k);
          return [X+w*k*.5*(1+.135*v),top-length*v+.013*v*k*k,Z+dz+.059*wind+.015*k];
        });
      }
      surface(bookR,4,1,(u,v)=>[X+.015*sin(6*u),h+.036-.01*u-.041*(1-.93*u)*v,Z+dz-.105*u]);
    }
  }

  // Upholstered seats with openwork crest and turned side stiles.
  for(const sign of sides){
    const x=tx-.15,z=tz+sign*1.08,back=chairBack(z,sign<0?PI:0);
    aoPad(.71,.71,x,z,.35);
    box(woodD,x,.481,z,.52,.087,.52);
    box(brass,x,.524,z,.516,.018,.514);
    box(curtain,x,.558,z,.51,.064,.49);
    box(woodD,x,.949,back,.462,.692,.065);
    for(const side of sides){
      box(curtain,x,.959,back+side*.042,.393,.558,.029);
      for(const s of sides) {
        const lx=x+s*.214,lz=z+side*.208;
        turned(woodL,lx,.14,lz,low ? [[0,.036],[.206,.026],[.311,.044]] :
          [[0,.034],[.039,.041],[.078,.03],[.174,.022],[.241,.042],[.315,.043]],6);
        if(!low)for(const y of [.779,1.046,1.172])pin(brass,x+s*.141,y,back+side*.06,.011);
      }
    }
    for(const s of sides) {
      const px=x+s*.224;
      cyl(woodL,px,.953,back,.035,.047,.859,7);
      pin(gold,px,1.373,back,.037);
      bar(woodL,[x,1.384,back],[px,1.293,back],.045,6);
      box(brass,px,1.273,back,.081,.026,.081);
      if(!low)box(woodL,x+s*.214,.324,z,.026,.028,.448);
    }
    pin(brass,x,1.391,back,.05);
    box(woodL,x,.658,back,.406,.042,.094);
    box(woodL,x,1.264,back,.406,.042,.094);
  }

  // The west cabinet has a solid low cupboard, deep shadowed bays and
  // a stepped cornice. +X faces the hearth from the book spines.
  aoPad(1.04,1.96,wx+.061,wz,.45);
  box(timber,wx-.253,1.54,wz,.12,2.79,1.536);
  box(woodD,wx+.008,.53,wz,.645,.71,1.545);
  for(const [y,d,h,w,mat] of [[.188,.779,.096,1.755,timber],[.261,.72,.071,1.697,woodL],
      [.851,.76,.108,1.704,woodL],[.894,.774,.022,1.722,brass],[2.828,.74,.14,1.663,woodL],
      [2.914,.772,.035,1.69,gold],[2.984,.826,.105,1.746,woodD],[3.061,.874,.056,1.795,woodL]]){
    box(mat,wx,y,wz,d,h,w);
  }
  for(const s of sides){
    const z=wz+s*.769;
    box(woodD,wx,1.504,z,.657,2.54,.117);
    cyl(woodL,wx+.323,1.827,z,.047,.065,1.823,n);
    for(const y of [.971,2.712])cyl(brass,wx+.323,y,z,.07,.07,.047,n);
    const door=wz+s*.342;
    box(woodL,wx+.335,.548,door,.041,.465,.625);
    box(woodD,wx+.36,.548,door,.023,.403,.561);
    box(woodL,wx+.377,.548,door,.024,.3,.47);
    pin(gold,wx+.397,.55,wz+s*.099,.036);
    if(!low)for(const d of sides){
      box(gold,wx+.375,.548,door+d*.257,.015,.366,.009);
      box(gold,wx+.375,.548+d*.181,door,.015,.009,.52);
    }
  }
  for(const y of [1.365,1.828,2.291]){
    box(woodL,wx+.041,y,wz,.635,.059,1.47);
    box(brass,wx+.359,y,wz,.009,.013,1.431);
  }
  if(!low)for(let i=-7;i<=7;i++)box(woodL,wx+.398,2.98,wz+i*.104,.054,.074,.052);
  const books=[bookR,bookG,woodD,bookB,curtain,woodL];
  function row(z,y,count,k){
    for(let i=0;i<count;i++){
      const x=wx+.137+.012*cos(i+4*k),w=.066+.016*sin(i*2.71+k),h=.326+.058*cos(i*1.436+k);
      const mat=books[(3*i+i*i*2+k)%books.length];
      box(mat,x,y+h/2,z+w/2,.301,h,w);
      if(!low)box(cream,x-.015,y+h-.006,z+w/2,.232,.014,w*.77);
      for(const t of low?[.82]:[.16,.704,.831])box(brass,x+.151,y+t*h,z+w/2,.008,.008,w*.96);
      z+=w+.006;
    }
  }
  row(wz-.677,.906,low?13:18,0);
  row(wz-.679,1.395,low?7:10,1);
  row(wz-.239,1.858,low?9:12,2);
  row(wz-.668,2.321,low?6:10,3);
  if(!low)for(let i=0;i<3;i++){
    const x=wx+.114,y=2.36+.072*i,z=wz+.401;
    box(books[i],x,y,z,.328,.072,.415);
    box(cream,x+.159,y,z,.012,.044,.391);
  }

  // A fluted ceramic bowl with the fronds draping into the open bay.
  {
    const x=wx+.153,z=wz+.405;
    turned(curtain,x,1.395,z,[[0,.063],[.024,.088],[.103,.132],[.169,.111],[.192,.124]],n);
    cyl(brass,x,1.583,z,.124,.122,.024,n);
    cyl(timber,x,1.59,z,.11,.11,.018,n);
    for(let i=0;i<(low?8:14);i++){
      const a=2.4*i,dx=cos(a),dz=sin(a);
      const span=.128+.116*pow(cos(i*.94),2);
      const cascade=dx>.42? .34:.108;
      surface(i%3?leaf:bookG,2,low?4:7,(u,v)=>{
        const width=(u-.5)*.103*pow(sin(PI*v)+.001,.67);
        const arc=.20*sin(2.29*v)-cascade*pow(v,3);
        return [x+dx*span*v+dz*width,1.57+arc-Math.abs(width)*.58,z+dz*span*v-dx*width];
      });
    }
  }
  // Shell and pearl on the shelf above the planter.
  const px=wx+.145,pz=wz-.467;
  cyl(brass,px,1.884,pz,.149,.156,.052,n);
  surface(cream,low?12:24,low?3:6,(u,v)=>{
    const a=(u-.5)*2.675,k=.024+.237*v+.014*cos(12*TAU*u)*v;
    return [px-.067*v+.019*cos(12*TAU*u)*v,1.91+cos(a)*k,pz+.697*sin(a)*k];
  });
  orb(cream,px+.079,1.985,pz,.081);
}
