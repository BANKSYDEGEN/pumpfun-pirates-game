// The three back rooms on Hill Street. Work from the finished inside faces
// so the full and compact meshes, merchants and collision agree on the slope.
const pair = [-1,1], {PI,cos,sin} = Math, tau = 2*PI;
const oak=0x8e5432, cedar=0x9c5230, mahogany=0x542c20, ebony=0x281c19, brass=0xd89a45,
  gold=0xffda87, pewter=0x83939b, iron=0x293237, tar=0x172025, linen=0xeed39d,
  wine=0x842837, bottle=0x154a40, copper=0xcb6733, rust=0x873519, leather=0x8a3324;

function plan(s) {
  const rum=s.id==='rent_3', fence=s.id==='rent_4';
  const side=s.w*.5-.5, back=.5-s.d*.5;
  return {
    side, back, front:-back, rum, fence,
    x:fence?1.85:0, w:rum?5.46:fence?2.58:4.18, z:back+1.64,
    color:rum?bottle:fence?0x222f44:wine,
    accent:rum?0xa1512b:fence?0x377874:0xc94a28,
  };
}

export function guildProps(s){
  const {rum,fence,x,z,w,side,back}=plan(s);
  const boxes=[[x,z,w,.84],[x,back+.8,1.62,.84],[0,back+.145,2*side,.29]];
  if(rum){
    for(const a of pair)boxes.push([a*(side-1.04),back+.8,1.97,1.46],
      [a*(side-.55),.17,1.1,4.3]);
  }else if(fence){
    boxes.push([-2.02,back+.35,3.65,.70],[side-.72,back+.91,1.44,1.82],
      [side-.64,.38,1.28,3.12],[-side+.68,-.61,1.36,2.96]);
  }else{
    boxes.push([side-.62,.62,1.24,1.4],[-side+.365,-.78,.73,2.51]);
  }
  return boxes;
}

// Suspended from a single pin so the existing horde event can swing the
// entire rim, boss, hammer marks and leather hangers with one rotation.
export function makeFightGong(T,s) {
  const pivot=new T.Group();
  pivot.name='fight_master_gong';
  pivot.position.set(0,3.54,-s.d*.5+.91);
  const metal=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.41,metalness:.32});
  const pts=[],colors=[],index=[],color=new T.Color();
  function v(x,y,z,c){
    color.setHex(c);pts.push(x,y,z);colors.push(color.r,color.g,color.b);
  }
  const shell=[[.001,.136,0xf5be65],[.086,.128,0xf1b94d],[.131,.084,0xbe6a26],[.151,.063,0x5b321f],
    [.19,.052,0xe79b3a],[.32,.034,0xeeb857],[.326,.034,0x733a18],[.337,.037,0xd98535],
    [.407,.048,0xdf8d31],[.42,.043,0x87441d],[.435,.051,0xe69b41],[.457,.063,0xf4c373],
    [.474,.047,0x934923],[.473,-.051,0x6e3a25],[.001,-.051,0xb87430]];
  const n=32;
  for(let j=0;j<shell.length;j++){
    const [r,depth,tint]=shell[j];
    for(let i=0;i<n;i++){
      const k=j*n+i,b=j*n+(i+1)%n;
      v(r*cos(tau*i/n),-.71+r*sin(tau*i/n),depth,tint);
      if(j)index.push(k-n,k,b,b,b-n,k-n);
    }
  }
  for(const a of pair){
    const k=pts.length/3;
    for(const [x,y] of [[-.018,.024],[.018,.024],[a*.225+.02,-.37],[a*.225-.02,-.37]])v(x,y,.026,mahogany);
    index.push(k,k+2,k+1,k,k+3,k+2);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(index);geo.computeVertexNormals();
  const disc=new T.Mesh(geo,metal);
  disc.name='prize_gong_bronze';
  pivot.add(disc);return pivot;
}

export function guildRooms(P,s,{low=false,far=false}={}){
  const {side,back,front,rum,fence,x,z,w,color,accent}=plan(s);
  const B=P.box,Q=P.quad,R=P.rod,T=P.tri, fine=!low&&!far;
  const post=(k,c,u,y,v,r,h,n=6,end=r)=>R(k,c,[u,y,v],[u,y+h,v],r,n,end);
  const disk=(k,c,u,y,v,r,d,n=16)=>R(k,c,[u,y,v],[u,y,v+d],r,n);
  const face=(k,c,u,y,v,a,b)=>Q(k,c,[u-a/2,y-b/2,v],[u+a/2,y-b/2,v],[u+a/2,y+b/2,v],[u-a/2,y+b/2,v]);
  const flat=(k,c,u,y,v,a,b)=>Q(k,c,[u-a/2,y,v-b/2],[u-a/2,y,v+b/2],[u+a/2,y,v+b/2],[u+a/2,y,v-b/2]);
  function ring(k,c,u,y,v,r,t,n=24){
    const p=(j,d)=>[u+d*cos(j*tau/n),y+d*sin(j*tau/n),v];
    for(let i=0;i<n;i++)Q(k,c,p(i,r),p(i+1,r),p(i+1,r-t),p(i,r-t));
  }
  function lathe(k,u,y,v,r,h,profile,n){
    const pt=(j,b)=>[u+cos(tau*j/n)*r*b[1],y+h*b[0],v+sin(tau*j/n)*r*b[1]];
    for(let i=1;i<profile.length;i++){
      const a=profile[i-1],b=profile[i];
      for(let j=0;j<n;j++)Q(k,b[2],pt(j,a),pt(j,b),pt(j+1,b),pt(j+1,a),j%2?1:.89);
    }
    const cap=profile.at(-1);
    for(let j=0;j<n;j++)T(k,cap[2],[u,y+h*cap[0],v],pt(j+1,cap),pt(j,cap));
  }
  function scroll(text,u,y,v,a,b){
    B('wood',mahogany,u,y,v,a+.20,b+.16,.11);
    B('brass',brass,u,y,v+.063,a+.085,b+.089,.036);
    P.sign(text,u,y,v+.089,a,b,gold,color);
    if(fine)for(const d of pair)B('brass',gold,u+d*(a/2+.073),y,v+.091,.083,.083,.018,0,0,PI/4);
  }
  function lantern(u,y,v){
    R('iron',iron,[u,4.64,v],[u,y+.3,v],.018,4);
    post('brass',brass,u,y+.16,v,.20,.16,6,.066);
    post('light',rum?0xffbb65:fence?0xffde92:0xffa259,u,y-.16,v,.127,.32,6,.152);
    post('iron',iron,u,y-.21,v,.18,.056,6);
    if(fine){
      for(let i=0;i<6;i++){
        const a=i*PI/3;
        R('iron',iron,[u+.13*sin(a),y-.18,v+.13*cos(a)],[u+.168*sin(a),y+.18,v+.168*cos(a)],.012,4);
      }
      post('brass',brass,u,y-.29,v,.018,.083,6,.12);
    }
    P.lamp(u,y,v,1);
  }
  // The cargo dealers have distinct projecting plaques in the public arcade.
  // Set the relief in the wider jamb, clear of the full entrance path.
  const jamb=s.dx>0?-1:1;
  const px=(jamb*s.w/2+s.dx+jamb*s.door/2)*.5, pz=s.d/2+.017;
  const r=Math.min(.803,(s.w/2+Math.abs(s.dx)-s.door/2)*.226);
  B('wood',mahogany,px,1.74,pz,1.98*r,2.54*r,.043);
  face('paint',color,px,1.74,pz+.024,1.872*r,2.38*r);
  B('wood',mahogany,x,.51,z,w,.99,.83);
  B('wood',oak,x,1,z,w,.07,.84);
  if(far){
    B('wood',color,0,1.705,back+.10,side*1.92,3.41,.2);
    return;
  }
  for(const d of pair){
    B('brass',brass,px+d*.931*r,1.74,pz+.034,.041,2.43*r,.02);
    B('brass',brass,px,1.74+d*1.18*r,pz+.034,1.89*r,.043,.02);
  }
  ring('brass',brass,px,1.91,pz+.051,.758*r,.038,low?16:28);
  if(rum){
    disk('wood',oak,px,1.91,pz+.052,.627*r,.022,16);
    ring('iron',tar,px,1.91,pz+.08,.61*r,.064);
    for(const d of pair)B('iron',iron,px,1.91+d*.218*r,pz+.084,r,.045,.029);
    disk('brass',gold,px,1.91-r*.273,pz+.096,.067,.046,8);
    B('brass',brass,px,1.91-r*.273-.071,pz+.127,.054,.15,.048);
  }else if(fence){
    ring('brass',gold,px,1.91+.3*r,pz+.068,.255*r,.067);
    B('brass',gold,px,1.91-.201*r,pz+.067,.092,.61*r,.035);
    for(const d of [.285,.459])B('brass',gold,px+.094,1.91-d*r,pz+.067,.206,.073,.035);
  }else{
    crossed(px,1.91,pz+.069,.45*r);
  }
  P.crest(px,1.74-.815*r,pz+.074,.52*r,gold,color);

  // Fitted counter. The platform raises the merchant above the slab, with
  // enough space between its back edge and the fitted shelves for the boots.
  B('wood',mahogany,x,.129,back+.8,1.62,.232,.834);
  B('wood',oak,x,.236,back+.80,1.62,.048,.84);
  B('brass',brass,x,.974,z+.419,w,.036,.035);
  B('wood',ebony,x,.133,z+.02,w,.16,.817);
  const n=rum?7:fence?3:5;
  for(let j=0;j<n;j++){
    const a=(w-.20)/n,u=x+(j-(n-1)*.5)*a;
    face('brass',brass,u,.568,z+.426,a-.049,.64);
    face('paint',color,u,.568,z+.429,a-.086,.592);
    face('velvet',accent,u,.568,z+.432,a-.148,.516);
    face('velvet',color,u,.568,z+.435,a-.182,.476);
    if(j===(n-1)/2)P.crest(u,.558,z+.442,.443,gold,color);
    else{
      B('brass',brass,u,.57,z+.45,.231,.231,.028,0,0,PI/4);
      B('paint',accent,u,.57,z+.47,.165,.165,.018,0,0,PI/4);
      if(fine)disk('brass',gold,u,.57,z+.479,.057,.021,8);
    }
  }
  for(const d of pair){
    B('brass',brass,x+d*(w/2-.055),.564,z+.412,.08,.705,.069);
    if(fine)for(const y of [.24,.88])disk('brass',gold,x+d*(w/2-.055),y,z+.448,.024,.024,6);
    const a=side-.065;
    B('wood',mahogany,d*a,.52,0,.125,.98,front-back);
    B('brass',brass,d*(a-.033),1.021,0,.161,.061,front-back);
    for(const v of [back+.23,0,front-.25]){
      B('wood',mahogany,d*(side-.088),2.34,v,.176,4.69,.186);
      B('wood',oak,d*(side-.159),4.21,v,.53,.23,.292);
      B('wood',ebony,d*(side-.135),4.42,v,.78,.21,.315);
      if(fine)B('brass',brass,d*(side-.151),4.081,v,.379,.034,.246);
    }
  }
  // Overhead coffered timber bays frame the sea lanterns.
  for(const v of [back+.23,0,front-.25]){
    B('wood',mahogany,0,4.56,v,2*side,.27,.239);
    B('brass',brass,0,4.414,v,2*side,.021,.111);
  }
  for(const d of pair){
    B('wood',oak,d*side*.53,4.547,0,.142,.171,2*front);
    lantern(d*side*.53,3.29,0);
    lantern(d*(side-1.14),3.32,back+1.54);
    if(fine){
      for(let j=1;j<10;j++)B('wood',ebony,d*side*.1*j,4.689,0,.05,.046,front*2);
    }
  }
  B('paint',color,0,2.175,back+.06,2*side-.215,4.33,.123);
  B('wood',oak,0,4.153,back+.158,2*side-.315,.211,.299);
  B('brass',gold,0,4.041,back+.20,2*side-.334,.049,.222);
  B('wood',mahogany,0,.546,back+.148,2*side-.28,1.04,.176);
  B('brass',brass,0,1.071,back+.17,2*side-.217,.036,.239);
  if(fine)for(let j=-6;j<=6;j++)B('wood',oak,j*(side-.31)/6,2.541,back+.135,.041,2.894,.039);

  if(rum)cellar();
  else if(fence)strongroom();
  else fightHall();

  // Scale the blade relief to fit the street plaque or the weapons wall.
  function crossed(u,y,v,a){
    for(const d of pair){
      const p=(s,t)=>[u+(s-t)*d*a,y+(s+t)*a,v+d*.014];
      const q=(k,c,i,j,b)=>Q(k,c,p(i,-b),p(j,-b),p(j,b),p(i,b));
      q('brass',brass,-.64,-.48,.078);
      q('iron',pewter,-.49,.67,.079);
      q('iron',0xefe8cf,-.43,.67,.031);
      q('brass',gold,-.55,-.48,.261);
      T('iron',pewter,p(.627,-.079),p(.871,.02),p(.627,.079));
      q('wood',mahogany,-.89,-.55,.069);
      q('brass',gold,-.936,-.891,.112);
    }
  }

  // A racked puncheon has a coopered bulge, raised end cants, iron hoops
  // and a bung. The first rack has a brass tasting tap on the lower barrel.
  function cask(u,y,v,r,l,tap=false){
    const n=fine?14:9;
    const point=(k,t,a)=>[u+cos(k*tau/n)*a*r,y+sin(k*tau/n)*a*r,v+t*l];
    const wood=[0x89512b,0x95512b,0xa66538,0x97532a,0x784025,0x9c592f,0xa06535];
    for(let j=0;j<n;j++){
      for(const d of pair){
        const p=point(j,d*.49,.85),q=point(j+1,d*.49,.85);
        if(fine){
          // Keep the original flat stave planes; make the seams and grain
          // continuous through the bulge, rather than growing the rack.
          const a=point(j,0,1),b=point(j+1,0,1);
          const along=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
          const panel=(c,l,h)=>Q('wood',c,along(a,b,l),along(a,b,h),along(p,q,h),along(p,q,l));
          panel(0x533320,0,.045);
          panel(wood[j%7],.045,.68);
          panel(wood[(j+3)%7],.68,.965);
          panel(0x73472c,.965,1);
        }else Q('wood',wood[j%7],point(j,0,1),point(j+1,0,1),q,p);
        const k=d*.397;
        Q('iron',iron,point(j,k,.913),point(j+1,k,.913),point(j+1,k+.046*d,.902),point(j,k+.046*d,.902));
      }
      Q('iron',iron,point(j,-.025,1.012),point(j+1,-.025,1.012),point(j+1,.025,1.012),point(j,.025,1.012));
      T('wood',oak,[u,y,v+l*.491],point(j,.491,.85),point(j+1,.491,.85));
    }
    ring('wood',mahogany,u,y,v+.494*l,r*.828,r*.073,n);
    if(fine){
      for(let j=-2;j<=2;j++){
        const y2=y+j*r*.222;
        face('wood',mahogany,u,y2,v+.496*l,2*r*Math.sqrt(.56-(j*.222)**2),.008);
      }
      disk('wood',mahogany,u,y-.36*r,v+.496*l,.058,.025,7);
      // Cooper's burnt diamond and tally marks, adapted from the producer
      // rack heads. Fit inside the existing display rim and tap clearance.
      const mark=(a,b)=>[u+a*r,y+(b+.17)*r,v+.498*l];
      for(const d of pair)for(const e of pair){
        const pts=[mark(d*.19,0),mark(0,e*.085),mark(0,e*.128),mark(d*.254,0)];
        Q('wood',0x512e1f,...(d*e>0?pts.reverse():pts));
      }
      const count=1+Math.abs(Math.round(u*3+y*2))%3;
      for(let i=0;i<count;i++)face('wood',0x41211a,u+(i-(count-1)*.5)*r*.075,y+.162*r,v+.499*l,r*.027,r*.112);
    }
    if(tap){
      disk('brass',brass,u,y-.36*r,v+.49*l,.047,.142,8);
      post('brass',brass,u,y-.36*r-.076,v+.49*l+.123,.043,.114,6);
      post('brass',gold,u,y-.36*r,v+.49*l+.118,.021,.119,6);
      B('wood',mahogany,u,y-.36*r+.123,v+.49*l+.118,.168,.036,.038);
    }
  }
  function flask(u,y,v,h,j){
    const tint=[0x486c49,0xb85c22,0x224b42,0x815128,0x486e70,0x7c2224][j%6];
    const r=h*(j%2?.167:.218);
    const profile=[[0,.96],[.564,1,tint],[.71,.31,tint],[.926,.31,tint],[1,.414,brass]];
    if(!fine){
      lathe('glass',u,y,v,r,h,profile,5);
      face('cloth',j%3?linen:gold,u,y+h*.305,v+.983*r,r*1.29,.263*h);
      return;
    }
    // Seven producer-inspired rum bottle finishes. Preserve original
    // maximum height/radius and the shelf count, pitch and placement.
    const k=j%7, neck=[.287,.343,.372,.295,.38,.314,.312][k],
      shoulder=[.48,.56,.61,.446,.49,.514,.637][k],
      hue=[0x1e5642,0x8c471d,0x185159,0x566139,0x653125,0x1f615d,0x75642d][k],
      paper=[0xd9b273,0xe7cf98,0xc6b989,0xd2a65e,0xd7c590,0xeddbb2,0xcfba7a][k],
      seal=[0x732620,0x263d37,0x203447,0x832921,0x343739,0x892d26,0x472920][k];
    const n=7, glassProfile=[[0,.96],[.056,1,hue],[shoulder,1,hue],[shoulder+.06,.91,hue],[.76,neck,hue],[.907,neck,hue],[.924,neck*1.33,seal],[.971,neck*1.33,seal],[1,neck*.91,0xa4794b]];
    // Retain the original seven-sided orientation and bound.
    lathe('glass',u,y,v,r,h,glassProfile,n);
    const point=(a,b)=>[u+cos(tau*a/n)*r,y+b*h,v+sin(tau*a/n)*r];
    const onFacet=(f,t,b,depth)=>{const a=point(f,b),z=point(f+1,b);
      const x=a[0]+(z[0]-a[0])*t, zz=a[2]+(z[2]-a[2])*t;
      return [u+(x-u)*depth,y+b*h,v+(zz-v)*depth];};
    const wrap=(f,l,a,z,b,c,material,depth=1.006)=>Q(material,c,onFacet(f,l,a,depth),onFacet(f,l,b,depth),onFacet(f,z,b,depth),onFacet(f,z,a,depth));
    // Follow the three front facets instead of floating a flat label
    // in front of the glass; leave a glass gap at each outer edge.
    for(const f of [0,1,2]){
      const l=f===0?.75:0, z=f===2?.25:1;
      wrap(f,l,.17,z,.43,paper,'cloth');
      for(const b of [.193,.394])wrap(f,l,b,z,b+.013,seal,'paint',1.009);
    }
    const badge=k%3;
    if(badge===0)Q('paint',seal,onFacet(1,.29,.30,1.01),onFacet(1,.5,.365,1.01),onFacet(1,.71,.30,1.01),onFacet(1,.5,.235,1.01));
    else if(badge===1)wrap(1,.25,.25,.75,.35,seal,'paint',1.01);
    else T('paint',seal,onFacet(1,.25,.25,1.01),onFacet(1,.5,.355,1.01),onFacet(1,.75,.25,1.01));
  }
  function runner(u,v,a,b){
    flat('velvet',color,u,.045,v,a,b);
    for(const d of pair){
      flat('cloth',brass,u+d*(a/2-.135),.049,v,.057,b-.185);
      flat('cloth',brass,u,.049,v+d*(b/2-.135),a-.285,.057);
      flat('cloth',accent,u+d*(a/2-.239),.051,v,.073,b-.365);
      if(fine)for(let i=-12;i<=12;i++){
        const xx=u+a*.033*i;
        T('rope',linen,[xx-.018,.049,v+d*b/2],[xx,.048,v+d*(b/2+.072)],[xx+.018,.049,v+d*b/2]);
      }
      for(let j=0;j<5;j++){
        const t=v+(j-2)*b*.152,q=u+d*(a/2-.242);
        Q('brass',gold,[q-.092,.055,t],[q,.055,t+.131],[q+.092,.055,t],[q,.055,t-.131]);
      }
    }
  }

  function cellar(){
    runner(.285,.576,3.04,5.56);
    // A brass-fitted bottle wall, shelves clear above the keeper's shoulders.
    const shelves=[2.167,2.783], f=back+.15;
    scroll('CASK RESERVE',0,3.673,f+.092,4.105,.48);
    for(const d of pair){
      B('wood',cedar,d*3.052,2.05,f+.059,.158,3.95,.309);
      B('brass',brass,d*3.052,2.253,f+.22,.054,3.38,.032);
    }
    for(const [row,y] of shelves.entries()){
      B('wood',oak,0,y,f+.103,6.026,.081,.291);
      B('brass',gold,0,y-.02,f+.25,6.072,.024,.047);
      for(let i=-9;i<=9;i+=(fine?1:2)){
        if(i===0&&row===0)continue;
        const h=.386+.049*((row+19+i)%3);
        flask(i*.296,y+.042,f+.109,h,i+10+row);
      }
    }
    for(const d of pair){
      const u=d*(side-1.04);
      B('wood',mahogany,u,.112,back+.76,1.841,.173,1.257);
      for(let i=0;i<3;i++){
        const y=.23+i*1.089;
        B('wood',mahogany,u,y,back+.795,1.953,.134,1.393);
        B('brass',brass,u,y+.046,back+1.497,1.94,.024,.019);
        for(const e of pair){
          cask(u+e*.46,y+.516,back+.80,.45,1.168,i===1&&e===-d);
          if(fine)B('wood',oak,u+e*.848,y+.157,back+1.036,.21,.18,.739);
        }
      }
      B('wood',oak,u,3.53,back+.76,1.973,.164,1.319);
      for(const e of pair)B('wood',mahogany,u+e*.923,1.79,back+.26,.102,3.582,.235);
      // Bonded stores along both sides leave the central aisle unobstructed.
      const a=d*(side-.551);
      B('wood',mahogany,a,.126,.17,1.088,.231,4.289);
      B('wood',mahogany,a,1.195,.17,1.088,.136,4.289);
      for(const e of pair){
        B('wood',oak,a,.74,.17+e*2.034,1.094,1.187,.146);
        for(const j of [0,1]){
          const v=.17+e*(.471+j*.962);
          const top=1.262;
          lathe('wood',a,top,v,.438,.974,[[0,.843],[.49,1,j?cedar:oak],[1,.851,oak]],fine?12:8);
          for(const t of [.123,.809])post('iron',iron,a,top+t,v,.93*.438,.066,low?8:12);
          if(fine){
            // Keep exact standing cask loft and hoop dimensions. The lid
            // receives planked end-grain, a small tally and the old bung.
            const yy=top+.975;
            for(let k=-2;k<=2;k++){
              const offset=k*.117, half=Math.sqrt(.355**2-offset**2)-.008;
              flat('wood',0x4d301d,a,yy,v+offset,2*half,.006);
            }
            for(const t of pair)flat('wood',0x89532f,a+t*.152,yy+.001,v+.037,.016,.12);
            post('wood',mahogany,a,top+.972,v,.05,.027,7);
          }
        }
      }
      for(const v of [-1.14,.17,1.49]){
        B('wood',oak,a,.672,v,.968,.824,1.268);
        for(const t of [-.316,.316])B('iron',iron,a,.672+t,v,1.006,.069,1.299);
        if(fine){
          // Bonded store casework: recessed grain colours and corner
          // fittings sit on the original aisle-facing box, inside its
          // existing iron-band and batten envelope.
          const faceX=a-d*.487;
          const panel=(kind,c,l,r,b,t,offset=0)=>{
            const x=faceX-d*offset, pts=[[x,b,v+l],[x,b,v+r],[x,t,v+r],[x,t,v+l]];
            Q(kind,c,...(d<0?pts.reverse():pts));
          };
          const grain=[0x956033,0xa57442,0x89532e,0xb07c4c];
          for(let i=-2;i<=2;i++){
            const c=v+i*.237;
            B('wood',mahogany,faceX,.68,c,.012,.705,.018);
            if(i<2){
              const l=i*.237+.012,r=(i+1)*.237-.012;
              panel('wood',grain[(i+2)%4],l,r,.34,.99,-.001);
              panel('wood',0xb59162,l+.018,l+.025,.37,.965);
            }
          }
          for(const t of pair){
            for(const q of pair)panel('iron',0x433831,t*.53-.033,t*.53+.033,.672+q*.316-.022,.672+q*.316+.022,.004);
          }
          panel('wood',0x604025,.040,.197,.565,.745,.002);
          panel('wood',0xb0804e,.055,.182,.578,.732,.003);
          panel('wood',0x512e1f,.104,.133,.595,.715,.004);
        }
      }
      for(let j=0;j<3;j++)flask(d*(2.22-.189*j),1.036,z+.05*cos(j*2),.39+.05*j,5+j+(d>0?1:0));
      B('wood',mahogany,d*1.235,1.082,z,.648,.097,.45,0,0,0);
      for(const a of [-1,0,1]){
        const p=d*1.235+a*.181;
        post('glass',0xf0ab54,p,1.13,z,.042,.131,5,.063);
        post('brass',gold,p,1.258,z,.065,.01,5);
      }
    }
    // Painted markings on brass-banded crates high above the cellar racks.
    for(const d of pair){
      const u=d*(side-1.04);
      B('wood',cedar,u,3.847,back+.71,1.532,.471,.728);
      for(const a of pair){
        B('iron',iron,u+a*.604,3.847,back+.71,.073,.481,.739);
        if(fine)for(const j of pair)disk('brass',gold,u+a*.604,3.847+j*.145,back+1.081,.019,.019,5);
      }
      P.crest(u,3.847,back+1.083,.356,gold,mahogany);
    }
    // Hand-hewn brass foot rail with knuckle blocks and turned end caps.
    R('brass',brass,[-2.56,.181,z+.492],[2.56,.181,z+.492],.029,6);
    for(let j=-2;j<=2;j++){
      disk('brass',brass,j*1.256,.17,z+.391,.035,.115,6);
      disk('wood',oak,j*1.256,.176,z+.491,.051,.041,6);
    }
    // Stock book secured by a leather strap, wax seal and goose feather.
    B('cloth',linen,.659,1.079,z-.019,.43,.084,.433);
    B('wood',wine,.659,1.13,z-.019,.46,.026,.461);
    B('brass',brass,.659,1.145,z-.019,.05,.012,.468);
    post('velvet',wine,.659,1.151,z-.044,.061,.017,7);
    post('glass',tar,.377,1.035,z+.209,.058,.11,6);
    R('wood',linen,[.377,1.122,z+.209],[.248,1.336,z+.209],.009,4);
    if(fine)T('cloth',linen,[.379,1.176,z+.209],[.294,1.211,z+.209],[.222,1.411,z+.209]);
  }

  function chest(u,y,v,k,open){
    const W=1.19*k,H=.58*k,D=.805*k;
    B('wood',oak,u,y+H*.5,v,W,H,D);
    for(const d of pair){
      B('iron',iron,u,y+.292*k,v+d*D/2,W+.031,.55*k,.036);
      B('wood',cedar,u,y+.29*k,v+d*(D/2+.019),W-.113,.421*k,.022);
      B('brass',brass,u+d*W*.306,y+.29*k,v,.053,.589*k,D+.095);
    }
    B('brass',gold,u,y+.456*k,v+D/2+.043,.174*k,.15*k,.051);
    disk('iron',tar,u,y+.454*k,v+D/2+.071,.031*k,.013,7);
    if(!open){
      const p=(a,j,l=1)=>[u+a*W*.5,y+H+.262*k*l*sin(PI*j/8),v+.41*k*l*cos(PI*j/8)];
      for(let i=0;i<8;i++){
        Q('wood',i%2?oak:cedar,p(-1,i),p(1,i),p(1,i+1),p(-1,i+1));
        for(const d of pair){
          Q('brass',brass,p(.574*d,i,1.02),p(.68*d,i,1.02),p(.68*d,i+1,1.02),p(.574*d,i+1,1.02));
          T('wood',mahogany,p(d,i),p(d,i+1),[u+d*W*.5,y+H,v]);
        }
      }
    }else{
      B('wood',mahogany,u,y+H+.345*k,v-.44*k,W,.746*k,.116,.153);
      B('velvet',wine,u,y+H+.344*k,v-.365*k,W-.12,.61*k,.036,.153);
      flat('brass',brass,u,y+H+.008,v,W-.051,.68*k);
      for(let j=-2;j<=2;j++)for(const t of pair){
        const h=.087+.032*((3+j*3+t)%3);
        post('brass',gold,u+j*.178*k,y+H,v+t*.118*k,.094*k,h,low?5:8);
        if(fine)post('brass',brass,u+j*.178*k,y+H+.044,v+t*.118*k,.099*k,.014,8);
      }
    }
  }
  function strongroom(){
    runner(-.77,.401,2.56,4.613);
    const u=-2.02,y=1.738,m=back+.39;
    // Wrought-steel vault with overlapping concentric races, keyed spokes,
    // compression dogs and two riveted hinges set into a stone plinth.
    B('stone',0x817c73,u,y,back+.22,3.501,3.294,.316);
    const n=fine?36:20;
    disk('iron',tar,u,y,m-.012,1.57,.092,n);
    disk('iron',0x435566,u,y,m+.074,1.428,.067,n);
    ring('brass',brass,u,y,m+.148,1.389,.045,n);
    ring('iron',pewter,u,y,m+.151,1.207,.134,n);
    ring('iron',tar,u,y,m+.155,1.168,.031,n);
    for(let j=0;j<12;j++){
      const t=tau*j/12,a=cos(t),b=sin(t);
      disk('brass',brass,u+1.272*a,y+1.272*b,m+.15,.051,.031,6);
      if(j%2===0){
        R('iron',tar,[u+a*.18,y+b*.18,m+.21],[u+a*.936,y+b*.936,m+.21],.043,6);
        B('brass',brass,u+a*.958,y+b*.958,m+.211,.219,.083,.112,0,0,t);
      }
      if(fine)for(const d of pair)disk('iron',pewter,u+1.487*cos(t+d*.111),y+1.487*sin(t+d*.111),m+.092,.041,.024,6);
    }
    ring('brass',brass,u,y,m+.272,.799,.068,n);
    disk('brass',brass,u,y,m+.156,.379,.134,12);
    disk('iron',iron,u,y,m+.286,.325,.018,16);
    P.crest(u,y,m+.315,.44,gold,iron);
    for(const d of pair){
      B('iron',iron,u-1.424,y+.755*d,m+.09,.493,.257,.145);
      post('brass',brass,u-1.57,y+.755*d-.225,m+.183,.099,.45,7);
    }
    scroll('CONTRABAND',x,3.391,back+.207,3.824,.629);
    // The service window's grilles frame the keeper instead of crossing the face.
    for(const d of pair){
      B('wood',mahogany,x+1.191*d,1.981,z-.039,.142,1.925,.184);
      for(const a of [.796,1.021])post('iron',iron,x+a*d,1.034,z,.021,1.857,6);
      for(const h of [1.336,2.646])B('brass',brass,x+1.01*d,h,z,.486,.072,.048);
      B('wood',mahogany,x+1.023*d,2.967,z,.522,.142,.198);
    }
    B('wood',mahogany,x,2.917,z,w,.17,.204);
    B('brass',brass,x,2.934,z+.112,w,.034,.037);
    for(const e of pair)for(const a of [.75,.94,1.101])post('brass',gold,x+a*e,1.034,z+.236,.07,(a-.601)*.341,7);

    // Stock is sorted into two aisles. The dealer faces the clear center
    // lane, where the active smuggling marker is projected on the floor.
    for(const d of pair){
      const a=d*(side-.692),v=d<0?-.602:.383;
      B('wood',mahogany,a,.219,v,1.25,.402,2.912);
      B('wood',oak,a,.443,v,1.262,.081,2.941);
      for(const k of pair){
        B('brass',brass,a,.339,v+k*1.332,1.277,.07,.156);
        chest(a,.484,v+k*.66,.926,k===d);
      }
      const px=d*(side-.149);
      B('wood',mahogany,px,2.411,v,.13,2.262,2.821);
      B('paint',0x144141,px-d*.07,2.446,v,.033,1.968,2.541);
      for(let j=-3;j<=3;j++)B('iron',iron,px-.129*d,2.446,v+j*.341,.047,2.043,.047);
      for(const h of [1.456,2.03,2.868,3.449])B('brass',brass,px-.161*d,h,v,.089,.048,2.66);
      P.crest(px-.22*d,2.445,v,.788,gold,color,-d*PI*.5);
    }
    // A flat bonded crate supports the strongbox against the back wall.
    const ax=side-.759,az=back+1.054;
    B('wood',cedar,ax,.422,az,1.359,.798,1.313);
    for(const d of pair){
      B('iron',iron,ax+d*.513,.421,az,.065,.811,1.339);
      B('wood',mahogany,ax,.413+d*.333,az+.67,1.353,.10,.059);
    }
    chest(ax,.826,az,1.054,false);
    if(fine){
      // A caught lamp glow on the grille, brass lock and coiled chains.
      const key=(u,y,v,scale)=>{
        ring('brass',gold,u,y,v,.087*scale,.026*scale,10);
        B('brass',brass,u,y-.21*scale,v,.038*scale,.291*scale,.04);
        for(const d of pair)B('brass',gold,u+.033*scale,y+(-.294+.035*d)*scale,v,.103*scale,.031*scale,.031);
      };
      for(const d of pair){
        const bx=x+1.034*d;
        disk('brass',gold,bx,2.639,z+.036,.034,.108,7);
        key(bx,2.58,z+.111,1.11);
        for(let j=0;j<8;j++)ring('brass',brass,bx+d*.155,1.988+j*.081,z+.094+(j%2)*.014,.058,.019,8);
      }
      const patch=side-.748;
      for(const k of pair){
        B('wood',mahogany,patch+k*.378,2.247,back+.198,.62,1.824,.118);
        for(let j=-1;j<=1;j++){
          const t=2.443+j*.524;
          disk('iron',iron,patch+k*.378,t,back+.225,.023,.176,6);
          key(patch+k*.378,t-.054,back+.353,.849);
        }
      }
    }
  }

  function fightHall(){
    // A flush octagonal inlay marks the muster spot. No rail crosses the
    // path from the left doorway to the prize desk or either display bay.
    const px=-.341,pz=.939;
    const p=(i,r,h)=>[px+r*cos(i*PI/4+PI/8),h,pz+r*sin(i*PI/4+PI/8)];
    for(let i=0;i<8;i++){
      const a=PI*i*.25,v=[px+.903*cos(a),.054,pz+.903*sin(a)];
      T('velvet',color,[px,.046,pz],p(i+1,1.892,.046),p(i,1.892,.046));
      for(const [r,t,c] of [[1.86,.048,gold],[1.76,.103,accent],[1.591,.035,brass]]){
        Q('cloth',c,p(i,r,.052),p(i+1,r,.052),p(i+1,r-t,.052),p(i,r-t,.052));
      }
      T('cloth',brass,p(i-1,.357,.054),[px,.054,pz],v);
      T('cloth',gold,[px,.054,pz],p(i,.357,.054),v);
    }
    const k=back+.27;
    scroll('PRIZE FIGHTS',0,3.862,k,3.314,.307);
    // Iron bracket on the fixed wall holds the live swing pivot.
    B('wood',mahogany,0,3.536,k+.025,.413,.127,.277);
    disk('brass',gold,0,3.54,k+.059,.058,.113,8);
    for(const d of pair){
      const a=d*1.995;
      B('wood',oak,a,3.422,k-.031,1.51,.093,.138);
      B('velvet',accent,a,2.376,k,1.361,2.163,.077);
      face('cloth',color,a,2.391,k+.047,1.236,2.091);
      T('velvet',color,[a-.62,1.33,k+.048],[a,1.079,k+.048],[a+.62,1.33,k+.048]);
      crossed(a,2.463,k+.111,.741);
      for(const e of pair)disk('brass',gold,a+e*.576,3.391,k+.074,.054,.019,7);
      disk('brass',brass,a,2.485,k+.136,.444,.071,18);
      disk('paint',color,a,2.485,k+.209,.387,.029,18);
      P.crest(a,2.485,k+.248,.523,gold,color);
    }
    // The punch bag hangs within a timber stand with a leather pad on
    // the floor. Four bridles meet one shackle under the beam.
    const a=side-.622,v=.62;
    B('wood',mahogany,a,3.998,v,1.206,.201,.172);
    R('wood',oak,[side-.18,3.184,v],[a-.496,3.976,v],.068,6);
    post('iron',iron,a,3.312,v,.032,.646);
    post('brass',brass,a,3.293,v,.078,.138,8);
    for(let i=0;i<4;i++){
      const u=a+.3*cos(i*PI/2),t=v+.3*sin(i*PI/2);
      R('iron',iron,[a,3.303,v],[u,2.79,t],.015,4);
    }
    lathe('velvet',a,.933,v,.366,1.873,[[0,.46],[.037,.89,mahogany],[.079,1,leather],[.182,1.027,rust],[.776,1.015,leather],[.923,.98,rust],[1,.84,mahogany]],fine?16:10);
    for(const h of [1.103,1.203,2.527,2.641])post('wood',mahogany,a,h,v,.384,.052,low?10:16);
    if(fine)for(let j=0;j<16;j++){
      const u=cos(j*tau/16),b=sin(j*tau/16);
      disk('brass',brass,a+u*.345,2.679,v+b*.345,.027,.012,5);
    }
    post('velvet',mahogany,a,.029,v,.562,.106,12);
    post('cloth',color,a,.138,v,.51,.034,12);
    // Brass cups on the left wall, with swept handles, polished lip
    // and an individually fitted plinth beneath each chased bowl.
    const u=-side+.383;
    B('wood',mahogany,u, .391,-.78,.644,.697,2.45);
    B('wood',mahogany,u-.238,2.093,-.78,.141,2.784,2.45);
    B('velvet',color,u-.161,2.093,-.78,.037,2.612,2.329);
    for(const d of pair){
      B('wood',mahogany,u,2.087,-.78+d*1.168,.647,2.781,.126);
      B('brass',brass,u+.329,2.087,-.78+d*1.168,.027,2.726,.043);
    }
    B('wood',oak,u,3.524,-.78,.661,.121,2.513);
    for(const y of [.737,1.663,2.591]){
      B('wood',oak,u+.075,y,-.78,.543,.091,2.484);
      for(const j of [-1,0,1]){
        const t=-.78+j*.737,m=j===0?brass:pewter;
        const q=u+.095;
        B('wood',mahogany,q,y+.119,t,.303,.154,.307);
        lathe('brass',q,y+.195,t,.138,.515,[[0,1],[.095,.83,m],[.218,.246,m],[.4,.201,m],[.487,.577,m],[.746,.994,m],[1,1.146,m]],low?6:9);
        post('brass',gold,q,y+.68,t,.164,.026,8);
        for(const e of pair){
          R('brass',m,[q,y+.617,t+e*.103],[q,y+.643,t+e*.226],.023,4);
          R('brass',m,[q,y+.643,t+e*.226],[q,y+.481,t+e*.083],.021,4);
        }
      }
    }
    // Front desk, book of stakes and the mallet laid beside the gong.
    for(let i=0;i<2;i++){
      const y=1.036+i*.098;
      B('cloth',i?linen:mahogany,-1.269,y+.046,z,.676,.088,.502);
      B('velvet',i?wine:color,-1.269,y+.091,z,.704,.019,.53);
    }
    R('wood',oak,[.863,1.096,z],[1.818,1.096,z-.071],.047,7);
    R('velvet',leather,[1.703,1.162,z-.231],[1.703,1.162,z+.102],.13,9);
    R('brass',brass,[1.703,1.162,z-.116],[1.703,1.162,z-.041],.138,9);
  }
}
