// The tavern company. Each rigid part is painted into one skinned character.
// Axes are metres. +Z is forward. Beat position can come from a local instrument
// or from the synchronized house clock.
import * as T from 'three';

const {PI,sin,cos,abs,sqrt}=Math, TAU=PI*2;
const GOLD=0xf6b749,LIGHT=0xffdf82,BRASS=0xb16c23,LEATHER=0x432520,BOOT=0x221820,
      CREAM=0xffebc4,INK=0x171528,IRON=0x404957,BROWN=0x85452d,SILK=0xfff5d5;
const skin=[0xdf8955,0xbd6a40,0xffb087,0x935338,0x62352a,0xe2a170,0x9d593c,0xefa867];
const hair=[0x3e231f,0x211722,0xad3f22,0xf2b844,0x24181f,0x4a201a,0x1d1520,0xc5b19b];
const coat=[0x1e5363,0xa22931,0x372764,0x175342,0x95334b,0x28487a,0xac5522,0x332639];
const scarf=[0xbb2d32,0xf4b341,0x0da096,0xea6740,0x109097,0x8d2045,0xe2bf55,0x139589];
function tint(c,k) {
  const v=i=>Math.min(255,(c>>i&255)*k|0);
  return (v(16)<<16)|(v(8)<<8)|v(0);
}

function shapes(low){
  const positions=[],colors=[],bones=[],weights=[],index=[],col=new T.Color();
  let bone=0,origin=null;
  const sides=low?7:10;
  function point(x,y,z,c,v=1){
    if(origin){
      const a=x*origin.c-y*origin.s;
      y=x*origin.s+y*origin.c+origin.y;x=a+origin.x;z+=origin.z;
    }
    positions.push(x,y,z);col.setHex(c);colors.push(col.r*v,col.g*v,col.b*v);
    bones.push(bone,0,0,0);weights.push(1,0,0,0);
    return positions.length/3-1;
  }
  function quad(a,b,c,d){index.push(a,b,d,b,c,d)}
  function strip(start,n){
    for(let i=0;i<n;i++){
      const a=start+i,b=start+(i+1)%n;
      quad(a,a+n,b+n,b);
    }
  }
  // Rings are [height, horizontal radius, depth radius, x shift, z shift, tint].
  function lathe(x,y,z,c,rows,n=sides,caps=true){
    const start=positions.length/3;
    for(let j=0;j<rows.length;j++){
      const [h,r,d=r,dx=0,dz=0,k=1]=rows[j];
      for(let i=0;i<n;i++){
        const a=i*TAU/n;point(x+dx+sin(a)*r,y+h,z+dz+cos(a)*d,c,k*(.91+.09*cos(a)));
      }
      if(j)strip(start+(j-1)*n,n);
    }
    if(caps){
      const end=start+n*(rows.length-1);
      for(let j=1;j<n-1;j++)index.push(start,start+j,start+j+1,end,end+j+1,end+j);
    }
  }
  function oval(x,y,z,w,h,d,c,n=sides,m=low?4:6){
    const rows=[];
    for(let i=0;i<=m;i++){
      const a=PI*(i/m-.5),r=Math.max(.02,cos(a));
      rows.push([sin(a)*h,r*w,r*d,0,0,.89+.11*sin(a)]);
    }
    lathe(x,y,z,c,rows,n,false);
  }
  function box(x,y,z,w,h,d,c){
    const k=positions.length/3;
    for(let i=0;i<8;i++)point(x+(i&1?w:-w)/2,y+(i&2?h:-h)/2,z+(i&4?d:-d)/2,c,i&2?1:.82);
    for(const [a,b,d,e] of [[4,5,7,6],[1,0,2,3],[0,4,6,2],[5,1,3,7],[2,6,7,3],[0,1,5,4]])quad(k+a,k+b,k+d,k+e);
  }
  function pipe(a,b,r,c,n=low?4:6,r2=r){
    const ax=new T.Vector3(...a),by=new T.Vector3(...b),dir=by.clone().sub(ax).normalize();
    const u=new T.Vector3(abs(dir.y)>.9?1:0,abs(dir.y)>.9?0:1,0).cross(dir).normalize();
    const v=dir.clone().cross(u),k=positions.length/3;
    for(let j=0;j<2;j++){
      const o=j?by:ax,w=j?r2:r;
      for(let i=0;i<n;i++){
        const l=cos(i*TAU/n)*w,m=sin(i*TAU/n)*w;
        point(o.x+l*u.x+m*v.x,o.y+l*u.y+m*v.y,o.z+l*u.z+m*v.z,c);
      }
    }
    strip(k,n);
    for(let j=1;j<n-1;j++)index.push(k,k+j,k+j+1,k+n,k+n+j+1,k+n+j);
  }
  function face(points,c){
    const k=positions.length/3;
    for(const [x,y,z]of points)point(x,y,z,c);
    for(let i=1;i<points.length-1;i++)index.push(k,k+i,k+i+1);
  }
  function hoop(x,y,z,r,c){
    let p=[x,y+r,z];
    for(let i=1;i<=8;i++){
      const a=TAU*i/8,q=[x+r*sin(a),y+r*cos(a),z];pipe(p,q,.009,c,4);p=q;
    }
  }
  function geometry(skin=false){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(index);g.computeVertexNormals();
    if(skin){
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    }
    return g;
  }
  return {box,pipe,oval,lathe,hoop,face,geometry,attach:i=>bone=i,at:(x,y,z,a)=>origin={x,y,z,c:cos(a),s:sin(a)}};
}

function costume(g,b,seed,low,bar){
  const {attach,lathe,oval,pipe,face,box,hoop}=g;
  const female=!!(seed%2),n=seed%8,dermis=skin[n],locks=hair[(seed*3+1)%hair.length],
    jacket=bar?0x31595a:coat[(seed*3)%8],tie=bar?0x7a2436:scarf[(seed*7)%8];
  const hat=bar?2:seed%5===1||seed%5===3?1:0;
  const l=low?9:14;
  attach(b.hip);
  lathe(0,0,0,0x262032,[[-.075,.17,.113],[.018,.2,.128],[.103,.167,.113]]);
  attach(b.body);
  lathe(0,0,0,jacket,[[.013,.204,.148],[.145,.184,.127],[.346,.24,.16],[.434,.232,.145],[.486,.141,.112]],l);
  face([[-.15,.46,.145],[0,.12,.157],[.15,.46,.145],[0,.501,.123]],CREAM);
  lathe(0,.056,0,tie,[[-.034,.214,.158],[-.012,.216,.154],[.076,.201,.142]],l);
  lathe(0,.053,0,LEATHER,[[0,.216,.162],[.064,.205,.154]],l);
  box(0,.081,.168,.113,.073,.022,GOLD);box(0,.081,.181,.083,.047,.009,LEATHER);box(.012,.081,.188,.056,.01,.01,LIGHT);
  if(bar){box(0,.023,.14,.316,.36,.038,CREAM);box(0,.109,.17,.322,.022,.019,BROWN)}
  for(const s of [-1,1]){
    const a=[s*.181,.456,.121],v=[s*.139,.327,.161],d=[s*.024,.145,.146];
    face([a,[s*.122,.48,.145],d,v],tint(jacket,.56));
    pipe(a,v,.009,GOLD);pipe(v,d,.009,GOLD);
    for(let j=0;j<(low?2:3);j++)oval(s*(.122+j*.028),.187+j*.064,.138-j*.003,.014,.015,.012,LIGHT,5,3);
    if(!bar){
      oval(s*.244,.433,0,.108,.034,.10,BRASS,7,3);
      pipe([s*.242,.455,-.065],[s*.245,.455,.065],.016,LIGHT,6);
    }
    // Sash ends remain above a chair when sitting.
    if(s>0)face([[.158,.054,.121],[.22,.07,.082],[.239,-.147,.093],[.182,-.102,.121]],tie);
  }
  lathe(0,.453,0,tie,[[0,.181,.14],[.047,.153,.14],[.092,.116,.111]]);
  for(let i=0;i<3;i++)oval(0,.427-i*.052,.166,.061+i*.008,.037,.032,CREAM,7,3);

  attach(b.head);
  lathe(0,0,0,dermis,[[-.34,.128,.155,0,.021,.73],[-.309,.218,.221,0,.005,.87],[-.214,.307,.281],[-.072,.36,.33],[.081,.361,.329],[.242,.312,.289],[.336,.17,.164]],l);
  oval(0,-.131,.316,.036,.034,.036,tint(dermis,.92),7,4);
  // Smile and scar.
  pipe([-.07,-.192,.29],[0,-.212,.292],.011,0x59292b,5);
  pipe([0,-.212,.292],[.078,-.18,.298],.011,0x59292b,5);
  if(seed%4===0)pipe([.182,-.102,.284],[.208,-.17,.244],.006,0x9b4737);
  // Back hair mass plus hairline locks.
  oval(0,.033,-.113,.381,.313,.267,locks,l,low?5:7);
  for(const s of [-1,1]){
    oval(s*.349,-.081,-.004,.064,.086,.053,dermis,7,4);
    if(!low||s===1)hoop(s*.372,-.19,.035,.046,GOLD);
    oval(s*.314,.049,.102,.069,.143,.097,locks,7,4);
    pipe([s*.058,.057,.329],[s*.208,.095,.278],.017,locks,6,.022);
    pipe([s*.208,.095,.278],[s*.252,.072,.232],.022,locks,6,.011);
    if(female){
      oval(s*.324,-.129,-.166,.115,.258,.194,locks,8,5);
      for(let i=0;i<3;i++)oval(s*(.355+.019*cos(i*3.14)),-.258-i*.093,.026,.063-i*.008,.082,.094,tint(locks,1.19),7,4);
      lathe(s*.355,-.457,.026,GOLD,[[0,.054,.085],[.037,.056,.089]],7);
    }else{
      const full=n!==4;
      pipe([0,-.175,.324],[s*.102,-.197,.294],.024,locks,6,.037);
      pipe([s*.102,-.197,.294],[s*.177,-.179,.262],.037,locks,6,.005);
      if(full){
        pipe([s*.301,-.108,.129],[s*.195,-.276,.172],.05,locks,7,.092);
        pipe([s*.179,-.256,.188],[s*.076,-.372,.165],.095,locks,7,.08);
      }
    }
  }
  if(!female&&n!==4){
    lathe(0,-.25,.2,locks,[[-.187,.028,.061],[-.104,.154,.082],[-.05,.181,.103],[.005,.097,.062]],9);
    if(n===2)lathe(0,-.406,.2,GOLD,[[0,.065,.077],[.025,.079,.085]],8);
  }
  const fringe=seed%3===0?-1:1;
  pipe([fringe*.16,.212,.192],[-fringe*.121,.144,.289],.077,tint(locks,1.15),8,.05);
  pipe([-fringe*.12,.144,.289],[-fringe*.238,.099,.242],.046,locks,7,.002);
  if(hat===0){
    // Three swept corners, raised side gutters and a curled brass edge.
    lathe(0,.203,0,INK,[[-.05,.405,.392],[.128,.374,.344],[.237,.264,.245],[.251,.12,.126]],l);
    lathe(0,.144,0,tie,[[0,.407,.396],[.067,.413,.379]],l);
    const N=low?18:30;
    let prev;
    for(let i=0;i<=N;i++){
      const a=i*TAU/N,w=(1-Math.cos(3*a))*.5,r=.435+.205*w*w;
      const inner=[sin(a)*.359,.175,cos(a)*.35],outer=[sin(a)*r,.408-.195*w,cos(a)*r*.949];
      if(prev){
        face([prev.inner,prev.outer,outer,inner],0x242133);pipe(prev.outer,outer,.017,GOLD,5);
      }
      prev={inner,outer};
    }
    // Skull emblem on the front fold.
    for(const s of [-1,1])pipe([s*.087,.248,.412],[-s*.081,.352,.418],.008,LIGHT,4);
    oval(0,.32,.434,.062,.058,.019,CREAM,8,4);
    box(0,.265,.427,.065,.045,.018,CREAM);
    for(const s of [-1,1])oval(s*.024,.318,.451,.013,.016,.008,INK,5,3);
    // Curved plume at one corner.
    pipe([-.319,.202,.221],[-.451,.456,.164],.013,LIGHT,6,.022);
    pipe([-.451,.456,.164],[-.574,.499,.118],.041,tie,7,.002);
    pipe([-.358,.26,.204],[-.45,.457,.165],.003,tie,6,.065);
  }else{
    lathe(0,.176,0,bar?CREAM:tie,[[-.04,.378,.354],[.01,.395,.367],[.09,.379,.356],[.165,.319,.301],[.219,.171,.178],[.24,.065,.066]],l);
    lathe(0,.154,0,bar?tie:GOLD,[[0,.39,.368],[.016,.396,.369]],l);
    oval(-.368,.14,-.056,.085,.077,.082,tie,7,5);
    pipe([-.394,.125,-.082],[-.47,-.002,-.216],.066,tie,6,.022);
  }
  attach(b.eyes);
  for(const s of [-1,1]){
    const x=s*.145;
    if(!female&&seed%6===0&&s===1){
      attach(b.head);box(x,-.038,.315,.167,.135,.038,0x211923);oval(x,-.072,.307,.086,.075,.043,0x211923,8,4);
      pipe([.036,.048,.314],[.29,-.115,.193],.015,INK,5);
      continue;
    }
    oval(x,0,.292,.079,.094,.036,0x251927,8,5);
    oval(x,.002,.31,.07,.08,.025,0xffe4c0,8,4);
    oval(x-s*.006,.004,.331,.051,.068,.017,INK,8,5);
    oval(x-s*.006,-.028,.343,.034,.028,.006,seed%3?0x775338:0x226674,6,4);
    oval(x-.018,.028,.347,.018,.023,.008,0xffffff,6,4);
    if(female)pipe([s*.166,.063,.314],[s*.258,.076,.239],.019,locks,5,.001);
  }
  for(let id=0;id<2;id++){
    const part=b.limbs[id];
    attach(part.arm);
    lathe(0,0,0,bar?CREAM:jacket,[[-.262,.084,.085],[-.194,.078,.075],[-.066,.101,.104],[.008,.093,.084],[.049,.057,.038]],7);
    attach(part.lower);
    lathe(0,0,0,bar?dermis:jacket,[[-.203,.066,.067],[-.054,.082,.08],[.022,.076,.073]],7);
    lathe(0,0,0,bar?LEATHER:tint(jacket,.7),[[-.212,.078],[-.147,.091]],7);
    lathe(0,0,0,GOLD,[[-.163,.092],[-.142,.093]],7);
    attach(part.palm);
    oval(0,0,0,.072,.083,.076,dermis,7,4);
    oval((id?-.04:.04),.04,.044,.035,.054,.039,tint(dermis,1.04),5,3);
    attach(part.thigh);
    lathe(0,0,0,0x302739,[[-.264,.077,.08],[-.155,.084,.089],[.04,.1,.099]],7);
    attach(part.leg);
    lathe(0,0,0,BOOT,[[-.247,.079],[-.074,.096],[.026,.079]],7);
    lathe(0,-.09,0,LEATHER,[[0,.092],[.072,.113]],7);
    lathe(0,-.035,0,BRASS,[[0,.112],[.012,.114]],7);
    attach(part.foot);
    lathe(0,0,.064,BOOT,[[-.104,.095,.148],[-.055,.099,.153],[.001,.093,.141],[.066,.076,.079,0,-.054]],8);
    lathe(0,-.106,.066,LEATHER,[[0,.096,.153],[.029,.097,.153]],8);
    box(0,.022,.138,.086,.054,.018,GOLD);box(0,.022,.149,.049,.025,.007,LEATHER);
  }
}
function prop(kind,low){
 const g=shapes(low),{oval,pipe,box,lathe,hoop}=g;
 if(kind==='cup'){
   lathe(0,0,0,BROWN,[[-.092,.077],[.074,.087]],10);
   for(const h of [-.075,.047])lathe(0,h,0,GOLD,[[0,.087],[.019,.089]],10);
   oval(0,.074,0,.087,.031,.087,CREAM,9,4);
   for(let i=0;i<5;i++)oval(sin(i*1.2)*.045,.089,cos(i*1.2)*.04,.033,.025,.031,SILK,6,3);
   if(!low)for(let i=0;i<10;i++){const a=TAU*i/10;pipe([.077*sin(a),-.06,.077*cos(a)],[.086*sin(a),.06,.086*cos(a)],.004,LEATHER,4)}
   hoop(.10,0,0,.044,GOLD);
 }else if(kind==='drum'){
   pipe([0,0,-.095],[0,0,.011],.224,0x9e3321,14);
   pipe([0,0,.016],[0,0,.052],.232,BRASS,16);
   pipe([0,0,.043],[0,0,.056],.215,CREAM,18);
   for(let i=0;i<12;i++){const a=i*TAU/12;oval(.225*sin(a),.225*cos(a),.052,.012,.012,.009,LIGHT,5,3)}
 }else if(kind==='bow'){
   pipe([0,0,0],[0,.787,0],.009,0x573529);
   pipe([.016,0,0],[.016,.787,0],.004,SILK,4);
   pipe([0,-.034,0],[0,.068,0],.017,LEATHER);
   box(0,.011,0,.048,.022,.026,GOLD);
 }else{
   const v=kind==='fiddle',w=v?.11:.178,off=v?.135:.109;
   for(const s of [-1,1]){
     oval(s*off,0,0,w,w,.066,LEATHER,10);
     oval(s*off,0,.046,w*.97,w*.96,.048,v?0xb15123:0xe7ad65,11);
   }
   box(.01,0,.022,off*2,w*1.22,.116,v?0xb15123:0xe7ad65);
   if(!v) {
      oval(0,0,.10,.064,.064,.009,LEATHER,11,4);
      hoop(0,0,.11,.072,BRASS);
   }
   const length=v?.558:.613;
   box(length*.625,0,.028,length*.75,.072,.076,LEATHER);
   box(length-.023,0,.024,.13,.104,.082,BROWN);
   for(let i=0;i<6;i++){
     box(.217+.039*i,0,.078,.006,.074,.009,GOLD);
     if(i<3)for(const s of [-1,1])oval(length-.063+i*.045,.059*s,.02,.014,.021,.013,LIGHT,5,3);
   }
   box(-.156,0,.106,.038,.132,.023,BOOT);
   for(let s=-1;s<=1;s++)pipe([-.158,s*.019,.119],[length-.05,s*.015,.085],.0028,SILK,4);
   if(v)for(const s of [-1,1])pipe([-.056,.05*s,.086],[.064,.069*s,.086],.006,LEATHER,5);
 }
 return g.geometry();
}

const down=new T.Vector3(0,-1,0);
export function makeCast(parent,low=false){
 const cast=[],models={},mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
 mat.name='House company';
 // One draw for every foot shadow. The layer follows moving players and dance steps.
 const opacity=new Uint8Array(32*32*4);
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
    const w=Math.max(0,1-((x-15.5)**2+(y-15.5)**2)/236);
    opacity[(y*32+x)*4+3]=154*w*w;
 }
 const soft=new T.DataTexture(opacity,32,32);
 soft.magFilter=soft.minFilter=T.LinearFilter;soft.needsUpdate=true;
 const shades=new T.InstancedMesh(new T.PlaneGeometry(1.18,.82).rotateX(-PI/2),
   new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),64);
 shades.count=0;shades.frustumCulled=false;shades.userData.noMerge=true;
 shades.instanceMatrix.setUsage(T.DynamicDrawUsage);parent.add(shades);
 const v=new T.Vector3(),mShadow=new T.Matrix4();
 function add(x,y,z,yaw=0,initial='idle',seed=0){
   const root=new T.Group();seed=Math.abs(seed|0);
   const bones=[];
   function joint(name,base){
     const bone=new T.Bone();bone.name=name;
     if(base!==undefined)bones[base].add(bone);
     return bones.push(bone)-1;
   }
   const hip=joint('hip'),body=joint('coat',hip),head=joint('head',body),eyes=joint('eyes',head);
   const limbs=[-1,1].map(s=>{
     const arm=joint('sleeve'+s,body),lower=joint('cuff'+s,body),palm=joint('hand'+s,body);
     const thigh=joint('breeches'+s,hip),leg=joint('boot'+s,hip),foot=joint('foot'+s,hip);
     return {arm,lower,palm,thigh,leg,foot};
   });
   const g=shapes(low);
   costume(g,{hip,body,head,eyes,limbs},seed,low,initial==='bar');
   const mesh=new T.SkinnedMesh(g.geometry(true),mat),sk=new T.Skeleton(bones);
   mesh.add(bones[hip]);mesh.bind(sk);mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.49);
   mesh.name='Tavern performer';root.name='Patron '+seed;
   root.userData.noMerge=mesh.userData.noMerge=true;
   root.add(mesh);parent.add(root);root.position.set(x,y,z);root.rotation.y=yaw;
   const trunk=bones[body],dome=bones[head],hips=bones[hip];
   const sides=limbs.map(p=>Object.fromEntries(Object.entries(p).map(([k,i])=>[k,bones[i]])));
   let role='',main=null,extra=null;
   function equip(kind){
     if(!models[kind])models[kind]=prop(kind,low);
     const m=new T.Mesh(models[kind],mat);m.name=kind;m.userData.noMerge=true;
     trunk.add(m);return m;
   }
   function pose(k){
     if(k===role)return;
     role=k;if(main)trunk.remove(main);if(extra)trunk.remove(extra);
     main=extra=null;
     if(k==='fiddle'||k==='lute'||k==='drum'){
       main=equip(k);if(k==='fiddle')extra=equip('bow');
     }
     if(k==='drink'||k==='bar')main=equip('cup');
   }
   function link(b,x,y,z,tx,ty,tz,d){
     b.position.set(x,y,z);v.set(tx-x,ty-y,tz-z);
     const l=v.length();b.scale.y=l/d;
     if(l>.0001)b.quaternion.setFromUnitVectors(down,v.multiplyScalar(1/l));
   }
   function arm(p,s,x,y,z,bend=.12){
     const ax=s*.234,ay=.404;
     const mx=(ax+x)*.5+s*bend,my=(ay+y)*.5-Math.min(.13,abs(z)*.47+.012),mz=z*.44-.066;
     link(p.arm,ax,ay,0,mx,my,mz,.232);
     link(p.lower,mx,my,mz,x,y,z,.218);p.palm.position.set(x,y,z);
   }
   const phase=seed*2.361,sign=seed%2?-1:1;
   function animate(t,beat){
     const sit=role==='sit',dance=role==='dance',playing=role==='drum'||role==='fiddle'||role==='lute',bar=role==='bar';
     const q=beat*PI+(dance?sign*PI*.08:0);
     const swing=sin(q),bob=sin(q*2),soft=sin(t*2.15+phase),turn=sin(t*.63+phase);
     const lift=role==='drink'?Math.min(1,Math.max(0,2.42*cos(t*1.52+phase)+.05)):0;
     const step=dance?.089*swing:0;
     const rise=sit?.62:.591+(dance?.064*abs(swing):playing?.014*bob:.005*soft);
     hips.position.set(step,rise,0);hips.rotation.y=dance?.14*cos(q):0;
     trunk.rotation.set(sit?.06+.042*soft:playing?.037*bob:dance?.08*sin(q):.016*soft,
       dance?.39*sign*cos(q):.041*turn, dance?-.17*swing:playing?.034*swing:.017*soft);
     dome.position.set(0,.833+.006*soft,0);
     dome.rotation.set(-lift*.14+(playing||dance?.068*bob:.034*soft),playing?.1*swing:.19*turn,(dance||playing?.066*swing:.02*turn));
     bones[eyes].position.set(0,-.038,0);bones[eyes].scale.y=.086+.914*Math.min(1,abs(sin(.93*t+phase))*.55e2);
     if(role==='fiddle'){
       main.position.set(-.061,.399,.354);main.rotation.z=.206;
       extra.position.set(-.221+.071*swing,.143+.132*swing,.493);extra.rotation.z=-.506;
     }
     if(role==='lute'){main.position.set(-.052,.209,.298);main.rotation.z=.464}
     if(role==='drum'){main.position.set(0,.204,.315);main.rotation.x=-.25}
     if(bar||role==='drink'){
       main.position.set(.184-.151*lift,.24+.381*lift+.013*soft,.341+.111*lift);
       main.rotation.x=-1.07*lift;
     }
     for(let i=0;i<2;i++){
       const p=sides[i],s=i?1:-1,up=dance?.132*Math.max(0,-s*swing):0;
       const x=s*(dance?.237:.121)-step,h=.106+up-rise,f=sit?.336:dance?.086*cos(q)*s:.026*sin(phase)*s;
       const kx=sit?s*.153:x*.62+.045*s,ky=sit?-.021:h*.52,kz=sit?.266:f*.5+.061+up*.57;
       link(p.thigh,s*.11,.003,0,kx,ky,kz,.242);
       link(p.leg,kx,ky,kz,x,h,f,.246);p.foot.position.set(x,h,f);
       p.foot.rotation.set(-up*.99,s*.139,0);
       if(dance){
         const a=.55+.45*sin(q+s*1.31);
         arm(p,s,s*(.604-.142*a),.219+.57*a,.245+.077*cos(q),.092);
       }else if(role==='fiddle'){
         if(i)arm(p,s,.317+.056*soft,.467+.011*soft,.429,.056);
         else arm(p,s,extra.position.x,extra.position.y,.493,.075);
       }else if(role==='lute'){
         if(i)arm(p,s,.319+.049*soft,.373+.031*soft,.364,.064);
         else arm(p,s,-.13,.185+.081*bob,.421,.11);
       }else if(role==='drum'){
         arm(p,s,s*.117,.216+s*.074*swing,.392+.144*(.5+.5*s*bob),.108);
       }else if((role==='drink'||bar)&&i===1){
         arm(p,s,main.position.x+.142,main.position.y,main.position.z,.089);
       }else if(bar){
         arm(p,s,.053,.245+.073*soft,.371,.068);
       }else if(sit)arm(p,s,s*.221,.112,.218,.071);
       else arm(p,s,s*(.301+.026*soft),-.024+.018*s*soft,.054+.046*s*soft,.03);
     }
   }
   const actor={root,pose,animate,shadow(i){
      mShadow.makeRotationY(root.rotation.y);
      const shift=role==='sit'?.24:.043;
      mShadow.setPosition(root.position.x+shift*sin(root.rotation.y),root.position.y+.008,root.position.z+shift*cos(root.rotation.y));
      shades.setMatrixAt(i,mShadow);
   },dispose(){root.removeFromParent();mesh.geometry.dispose();sk.dispose()}};
   pose(initial);animate(0,0);cast.push(actor);return actor;
 }
 return {add,update(t,beat=t*1.8){let n=0;
    for(const a of cast){
      a.animate(t,beat);
      if(a.root.visible&&a.root.parent===parent&&n<64)a.shadow(n++);
    }
    shades.count=n;shades.instanceMatrix.needsUpdate=true;
 },dispose(){
    for(const a of cast)a.dispose();cast.length=0;
    for(const g of Object.values(models))g.dispose();mat.dispose();
    shades.removeFromParent();shades.geometry.dispose();shades.material.dispose();shades.dispose();soft.dispose();
 }};
}
