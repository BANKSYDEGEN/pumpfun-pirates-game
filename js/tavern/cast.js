// The tavern company. Each rigid part is painted into one skinned character.
// Axes are metres. +Z is forward. Beat position can come from a local instrument
// or from the synchronized house clock.
import * as T from 'three';
import { PirateGLB } from '../pirateGLB.js';
import { applyGear } from '../pirateGear.js';
import { registerNpcUltra,releaseNpcDetailRig } from '../npc/ultraNpcDetail.js';
import { BONES, rig, arm, leg, eul } from '../onfoot/swimPose.js';
import { EMOTE_POSES } from '../onfoot/emotePose.js';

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

// Reuse a bounded pool of the actual player rigs; no procedural humanoid
// fallback and no new models fetched until a visitor is close to the tavern.
export function makeCast(parent,low=false){
 const stations=[],pool=[],models={},mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
 const selected=[];
 let anchorX=Infinity,anchorZ=Infinity;
 const cap=low?4:8,jig=EMOTE_POSES[7];
 let pending=false,disposed=false,last=-1,retry=0;
 const opacity=new Uint8Array(32*32*4);
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){const w=Math.max(0,1-((x-15.5)**2+(y-15.5)**2)/236);opacity[(y*32+x)*4+3]=154*w*w;}
 const soft=new T.DataTexture(opacity,32,32);soft.magFilter=soft.minFilter=T.LinearFilter;soft.needsUpdate=true;
 const shades=new T.InstancedMesh(new T.PlaneGeometry(1.18,.82).rotateX(-PI/2),
   new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),cap);
 shades.count=0;shades.frustumCulled=false;shades.userData.noMerge=true;
 shades.instanceMatrix.setUsage(T.DynamicDrawUsage);parent.add(shades);
 const mShadow=new T.Matrix4(),elbow=new T.Vector3(),handle=new T.Vector3();
 const shadowPose=new Float64Array(cap*4).fill(NaN);
 function add(x,y,z,yaw=0,role='idle',seed=0){
  const station={x,y,z,yaw,role,seed};stations.push(station);
  anchorX=Infinity;
  return station;
 }
 // Staff must be visible from across the hall. Keep the bartender and
 // fiddler on both tiers, and the full band on High. Low's other two
 // slots can serve guests at the tables or the rest of the band up close.
 function assign(x,z){
  if(selected.length===Math.min(pool.length,stations.length)
    && (x-anchorX)**2+(z-anchorZ)**2<.16)return;
  anchorX=x;anchorZ=z;
  const order=stations.map(s=>{
   const d=Math.hypot(s.x-x,s.z-z);
   const band=s.role==='lute'||s.role==='drum';
   const distance=d-(selected.includes(s)?1.25:0);
   let priority=4;
   if(s.role==='bar'||s.role==='fiddle')priority=0;
   else if(band&&!low)priority=1;
   // Reserved seats stay occupied when players approach a game or its chairs.
   else if(s.role==='sit'&&distance<4.1)priority=2;
   else if(band&&distance<6.5)priority=3;
   return {s,priority,distance};
  });
  order.sort((a,b)=>a.priority-b.priority||a.distance-b.distance);
  selected.length=0;
  for(let i=0;i<pool.length&&i<order.length;i++)selected.push(order[i].s);
  for(const a of pool)if(!selected.includes(a.station))setStation(a,null);
  for(const s of selected)if(!pool.some(a=>a.station===s))setStation(pool.find(a=>!a.station),s);
 }
 function equip(kind){
  if(!models[kind])models[kind]=prop(kind,low);
  const m=new T.Mesh(models[kind],mat);m.name=kind;m.userData.noMerge=true;return m;
 }
 // Give this company a low amber bounce from the footlights. Gear can
 // share its source materials with outdoor NPCs. Always return the originals
 // before handing a rig back to the detail loader.
 const sleeves=new WeakMap();
 function footlights(p){
   const cached=new Map(),parts=[];
   const warm=src=>{
     if(!src||src.isMeshBasicMaterial||src.isShaderMaterial)return src;
     if(cached.has(src))return cached.get(src);
     const m=src.clone(),key=src.customProgramCacheKey();
     m.onBeforeCompile=function(s,r){
       src.onBeforeCompile.call(src,s,r);
       s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
         float amber=max(.0,.6-dot(outgoingLight,vec3(.21,.72,.07))/max(.033,dot(diffuseColor.rgb,vec3(.21,.72,.07))));
         outgoingLight+=diffuseColor.rgb*vec3(.94,.671,.412)*(.13+amber);
         #include <opaque_fragment>`);
     };
     m.customProgramCacheKey=()=>key+'_kraken_warm1';
     cached.set(src,m);return m;
   };
   p.root.traverse(o=>{
     if(!o.isMesh)return;
     parts.push([o,o.material]);o.material=Array.isArray(o.material)?o.material.map(warm):warm(o.material);
   });
   sleeves.set(p,()=>{for(const [o,src] of parts)o.material=src;for(const m of cached.values())m.dispose();sleeves.delete(p)});
 }
 async function grow(){
  const seed=pool.length, female=!!(seed%2);
  pending=true;
  let pirate;
  try{
   pirate=await PirateGLB.create({female,lod:'lo',v8Display:true});
   if(!pirate.v7)throw Error('Native tavern pirate not available');
   // Patrons use the same lit wardrobe as Harbor residents. Their shared
   // Low wardrobe meshes otherwise stay full-bright even on the patio at night.
   pirate.worldLitWardrobe=true;
   const gear={body:+female,outfit:seed%3===0?'shirt':'suit',hat:seed%3===0?'tricorn':seed%3===1?'bandana':'none',
     pants:'classic_pants',boots:'boots_classic',skinColor:1+(seed*3)%9,hairColor:1+(seed*2)%8,outfitColor:1+(seed*3)%12};
   await applyGear(pirate,gear);
   if(disposed){pirate.root.removeFromParent();return;}
   const r=rig(pirate);if(!r)throw Error('Native tavern pose rig missing');
   const bounds=new T.Box3().setFromObject(pirate.root);
   const scale=1.75/Math.max(.01,bounds.max.y-bounds.min.y);
   pirate.root.scale.setScalar(scale);
   const root=new T.Group();root.name='Native pirate patron';root.userData.noMerge=true;
   footlights(pirate);root.add(pirate.root);pirate.root.position.y=-bounds.min.y*scale;
   parent.add(root);root.visible=false;pirate.play('idle');
   const a={root,pirate,r,S:Object.fromEntries(BONES.map(n=>[n,new T.Quaternion()])),station:null,main:null,extra:null,baseY:pirate.root.position.y};
   if(!low)a.unregisterDetail=registerNpcUltra(root,async(high,valid)=>{
    if(disposed||!valid())return false;
    let p;
    try{
      p=await PirateGLB.create({female,lod:high?'hi':'lo',v8Display:true});
      if(disposed||!valid()||!p.v7||(high&&!p.v9)){await releaseNpcDetailRig(p);return false;}
      p.worldLitWardrobe=true;await applyGear(p,gear);
      const nextRig=rig(p);
      if(disposed||!valid()||!nextRig||!p.gearKey||(high&&Object.entries(a.pirate.items||{}).some(([slot,it])=>p.items?.[slot]?.id!==it.id))){await releaseNpcDetailRig(p);return false;}
      const b=new T.Box3().setFromObject(p.root),k=1.75/Math.max(.01,b.max.y-b.min.y);
      p.root.scale.setScalar(k);p.root.position.y=-b.min.y*k;p.play('idle');
      p.root.traverse(o=>{if(o.isMesh)o.castShadow=false;});
      footlights(p);root.add(p.root);const old=a.pirate;a.pirate=p;a.r=nextRig;a.baseY=p.root.position.y;
      old.root.removeFromParent();sleeves.get(old)?.();await releaseNpcDetailRig(old);
      return true;
    }catch(e){if(p&&a.pirate!==p)await releaseNpcDetailRig(p);return false;}
   });
   pool.push(a);
  }catch(e){pirate?.root.removeFromParent();retry=last+3;console.warn('[tavern] native patron unavailable',e);}
  finally{pending=false;}
 }
 function setStation(a,s){
  if(a.station===s)return;
  a.station=s;a.main?.removeFromParent();a.extra?.removeFromParent();a.main=a.extra=null;
  if(!s)return;
  const role=s.role;
  if(['fiddle','lute','drum'].includes(role)){
   a.main=equip(role);if(role==='fiddle')a.extra=equip('bow');
  }else if(role==='drink'||role==='bar')a.main=equip('cup');
  if(a.main)a.root.add(a.main);if(a.extra)a.root.add(a.extra);
  a.root.position.set(s.x,s.y,s.z);a.root.rotation.y=s.yaw;
 }
 function animate(a,t,beat,dt){
  const s=a.station,role=s.role,{r:{B,R,dir},S}=a;
  const q=beat*PI, swing=sin(q),soft=sin(t*2.15+s.seed*2.361),sit=role==='sit';
  const lift=role==='drink'?Math.max(0,Math.min(1,2.42*cos(t*1.52+s.seed)+.05)):0;
  a.pirate.update(dt);
  if(role==='dance')jig.f(S,R,dir,(beat%4)*jig.dur/4,(beat%4)/4);
  else{
   eul(S,R,'root',0,0,0);eul(S,R,'spine',sit?.10:.025*soft,0,.02*swing);
   eul(S,R,'head',-.21*lift,.12*soft,0);
   for(const side of ['L','R']){
    const sign=side==='L'?1:-1;leg(S,R,side,sit?-1.50:0,sit?1.45:0,.06);
    if(sit)arm(S,R,dir,side,.22,-.32,.92,.5);
    else if(role==='drink'&&side==='R')arm(S,R,dir,side,.36-.275*lift,-.59+1.22*lift,.66,.8+.05*lift);
    else if(role==='fiddle')arm(S,R,dir,side,.35,.05+sign*.15*swing,.8,.85);
    else if(role==='lute'||role==='drum'||role==='bar')arm(S,R,dir,side,.30,-.28+sign*.11*swing,.81,.85);
    else arm(S,R,dir,side,.21,-1,.08,.12);
   }
   if(a.main&&role!=='drink'&&role!=='bar'){
    a.main.position.set(0,role==='fiddle'?1.05:.90,.38);
    a.main.rotation.set(role==='drum'?-.25:0,0,role==='lute'?.46:role==='fiddle'?.20:0);
   }
   if(a.extra){a.extra.position.set(-.22+.071*swing,.93+.132*swing,.49);a.extra.rotation.z=-.506;}
  }
  for(const n of BONES)B[n].quaternion.copy(S[n]);
  a.pirate.root.position.y=a.baseY+(sit?.06:0);
  if(role==='drink'||role==='bar'){
   // Native rigs have no wrist bone. Resolve the same hand endpoint as
   // the player's drink pose, then pivot the tankard around its handle.
   const fore=B['forearm.R'],cup=a.main;
   a.gripAxis ||= fore.position.clone().normalize().applyQuaternion(R['forearm.R'].clone().invert());
   fore.updateWorldMatrix(true,false);
   elbow.setFromMatrixPosition(fore.matrixWorld);
   cup.position.copy(a.gripAxis).transformDirection(fore.matrixWorld).multiplyScalar(.26).add(elbow);
   a.root.worldToLocal(cup.position);
   cup.rotation.set(-.70*lift,PI,0);
   cup.position.sub(handle.set(.10,0,0).applyQuaternion(cup.quaternion));
  }
 }
 return {add,update(t,beat=t*1.8,x=0,z=0){
    const dt=Math.min(.12,Math.max(0,t-last));last=t;
    if(!disposed&&Math.hypot(x,z)<31&&pool.length<cap&&!pending&&t>=retry)grow();
    assign(x,z);
    let n=0,shadowDirty=false;
    for(const a of pool){a.root.visible=!!a.station;if(!a.station)continue;
      animate(a,t,beat,dt);
      const {x,y,z}=a.root.position,yaw=a.root.rotation.y,i=n*4;
      // Rig animation stays live, but only a different station pose moves its ground shadow.
      if(shadowPose[i]!==x||shadowPose[i+1]!==y||shadowPose[i+2]!==z||shadowPose[i+3]!==yaw){
       shadowPose[i]=x;shadowPose[i+1]=y;shadowPose[i+2]=z;shadowPose[i+3]=yaw;
       mShadow.makeRotationY(yaw);mShadow.setPosition(x,y+.008,z);shades.setMatrixAt(n,mShadow);shadowDirty=true;
      }
      n++;
    }
    shades.count=n;if(shadowDirty)shades.instanceMatrix.needsUpdate=true;
 },dispose(){
    disposed=true;
    for(const a of pool){a.unregisterDetail?.();sleeves.get(a.pirate)?.();a.root.removeFromParent();a.pirate.mixer?.stopAllAction();if(a.unregisterDetail)void releaseNpcDetailRig(a.pirate);else a.pirate.dispose?.();}
    for(const g of Object.values(models))g.dispose();mat.dispose();
    shades.removeFromParent();shades.geometry.dispose();shades.material.dispose();shades.dispose();soft.dispose();
 }};
}
