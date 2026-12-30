// A single coffer prototype per detail tier. The lid turns about the back
// hinge pin. Timber, hardware and coins are batched separately, with no
// per-site textures, live lights or per-coin scene nodes.
import * as T from 'three';

const PI=Math.PI,HALF=PI/2,TAU=2*PI;
const OAK=0x994728,SHADOW=0x492115,IRON=0x353039,BRASS=0xc48437,
      LIGHT=0xf4bf5d,DARK=0x684021,INLAY=0x0a6466;
const cache=new Map();
function grain(){
  const w=256,h=128,data=new Uint8Array(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=i*TAU/w,y=j*TAU/h;
    const v=y+.064*Math.sin(2*x+.4*Math.cos(y))+.031*Math.cos(3*x+5*y)
        +.018*Math.sin(7*x-y)+.045*Math.sin(2*y-x);
    const line=Math.pow(Math.max(0,Math.cos(14*v+.68*Math.sin(5*v+x))),8);
    const q=208+16*Math.cos(v*4+.58*Math.sin(x))+11*Math.sin(21*v)+8*Math.cos(32*v+3*x)
       -37*line+10*Math.sin((j+23)*(i+11)*.17);
    data.set([q,q,q,255],4*(j*w+i));
  }
  const map=new T.DataTexture(data,w,h);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

function* build(low){
  const root=new T.Group(),lid=new T.Group();
  lid.name='coffer hinge';lid.position.set(0,.845,-.53);root.add(lid);
  const timber=new T.MeshStandardMaterial({map:grain(),vertexColors:true,roughness:.61});
  // A broad sky band and two soft glints give the bevels and facets a
  // changing reflection even on clients without an environment cubemap.
  function finish(metalness,roughness,strength,flatShading=false){
    const m=new T.MeshStandardMaterial({vertexColors:true,metalness,roughness,flatShading});
    m.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 v=normalize(vViewPosition);
        vec3 L=inverseTransformDirection(reflect(-v,normal),viewMatrix);
        float bank=1.-smoothstep(.02,.32,abs(L.y-.23));
        float sun=pow(max(0.,dot(L,normalize(vec3(-.42,.77,.44)))),34.);
        float edge=pow(1.-abs(clamp(dot(v,normal),-1.,1.)),3.);
        vec3 glint=mix(diffuseColor.rgb,vec3(1.,.90,.75),.19);
        outgoingLight+=${strength.toFixed(2)}*(diffuseColor.rgb*.13+glint*(.62*bank+1.4*sun+.24*edge));
        #include <opaque_fragment>
      `);
    };
    m.customProgramCacheKey=()=> 'buried fittings '+strength;
    return m;
  }
  const metal=finish(.37,.38,.48);
  const treasure=finish(.55,.26,.9);
  const gems=finish(.12,.18,.86,true);
  timber.emissive.setHex(0x35140b);timber.emissiveIntensity=.33;
  const tint=new T.Color(),batch=new Map(),vec=new T.Vector3(),norm=new T.Vector3(),euler=new T.Euler(),rot=new T.Quaternion();
  let parent=root;
  function add(g,mat,c,x,y,z,rx=0,ry=0,rz=0){
    let b=batch.get(mat);
    if(!b){b={position:[],normal:[],color:[],uv:[],index:[]};batch.set(mat,b)}
    const {position:p,normal:n,uv}=g.attributes,I=g.index?.array;
    const start=b.position.length/3,split=mat===gems&&I;
    const corners=I?.length??p.count;
    for(let i=0;i<corners;i++)b.index.push(start+(I&&!split?I[i]:i));
    rot.setFromEuler(euler.set(rx,ry,rz,'YXZ'));
    tint.set(c);
    for(let k=0;k<(split?corners:p.count);k++){
      const i=split?I[k]:k;
      vec.fromBufferAttribute(p,i).applyQuaternion(rot);
      norm.fromBufferAttribute(n,i).applyQuaternion(rot);
      b.position.push(vec.x+x,vec.y+y,vec.z+z);b.normal.push(norm.x,norm.y,norm.z);
      let lum=(mat===timber ? .9+.12*norm.y:1)*(parent===root ? .66+.34*Math.min(1,Math.max(0,(vec.y+y)/.42)):1);
      if(mat===treasure){
        const up=n.getY(i),h=p.getY(i);
        lum*=up>.8?1.10:(h<0 ? .38:.80);
      }
      if(mat===gems&&g.type!=='IcosahedronGeometry'){
        const facet=Math.floor(k/6);
        lum*=.61+.67*Math.sin(1.56+facet*1.4)**2;
      }
      const bounce=parent===lid && mat===timber && norm.y<0 ? .095*(1-Math.min(1,z)) : 0;
      b.color.push(tint.r*lum+bounce,tint.g*lum+bounce*.37,tint.b*lum+bounce*.034);
      if(mat===timber)b.uv.push(uv.getX(i)+x*.31,uv.getY(i)*.63+y*2.59+z*.43);
    }
    g.dispose();
  }
  function seal(){
    for(const [mat,b] of batch){
      const g=new T.BufferGeometry();
      g.setIndex(b.index);
      for(const [key,a] of Object.entries(b))if(key!=='index'&&a.length)g.setAttribute(key,new T.Float32BufferAttribute(a,key==='uv'?2:3));
      const mesh=new T.Mesh(g,mat);
      mesh.castShadow=mesh.receiveShadow=!low;
      parent.add(mesh);
    }
    batch.clear();
  }
  function box(x,y,z,w,h,d,c,mat=metal,rx=0,ry=0,rz=0,bevel=0){
    const n=bevel&&(!low||bevel>.015)?3:1,g=new T.BoxGeometry(w,h,d,n,n,n);
    if(n===3){
      const {position:p,normal:v}=g.attributes;
      const r=Math.min(w*.36,h*.36,d*.36,bevel);
      for(let i=0;i<p.count;i++){
        vec.fromBufferAttribute(p,i);
        for(let j=0;j<3;j++){
          const q=vec.getComponent(j),half=(j===0?w:j===1?h:d)*.5;
          vec.setComponent(j,Math.sign(q)*half);
          norm.setComponent(j,Math.abs(q)>half*.9?Math.sign(q):0);
        }
        norm.normalize();v.setXYZ(i,norm.x,norm.y,norm.z);
        p.setXYZ(i,vec.x-r*(Math.sign(vec.x)-norm.x),vec.y-r*(Math.sign(vec.y)-norm.y),vec.z-r*(Math.sign(vec.z)-norm.z));
      }
    }
    add(g,mat,c,x,y,z,rx,ry,rz);
  }
  function stud(x,y,z,r,c=LIGHT){
    add(new T.IcosahedronGeometry(r,0),metal,c,x,y,z);
  }
  function pin(x,y,z,r,h,c,rx=0,rz=0,mat=metal,n=10){
    add(new T.CylinderGeometry(r,r,h,n),mat,c,x,y,z,rx,0,rz);
  }
  function loop(x,y,z,r,w,c,side=false){
    add(new T.TorusGeometry(r,w,low?4:6,low?12:20),metal,c,x,y,z,0,side?HALF:0);
  }
  // A recessed bedding board and four sides with exposed plank seams.
  box(0,.24,0,1.615,.85,1.002,SHADOW,timber);
  box(0,.672,0,1.566,.022,.96,0x330f13,timber);
  for(const s of [-1,1]){
    box(0,.74,.493*s,1.633,.182,.04,SHADOW,timber);
    box(.796*s,.74,0,.055,.182,1,SHADOW,timber);
    box(0,.825,.509*s,1.641,.035,.074,BRASS,metal,0,0,0,.009);
    box(.805*s,.824,0,.072,.036,1.032,BRASS,metal,0,0,0,.009);
  }
  yield;
  const band=.591;
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const y=.107+.185*j;
      box(0,y,.51*s,1.664,.178,.056,[0x81371c,OAK,0xaf572b,0x9b4521][j],timber,0,0,0,.009);
      box(.825*s,y,0,1.044,.178,.059,[0x8a3b20,OAK,0xa65227,OAK][j],timber,0,HALF,0,.008);
    }
    for(const y of [.047,.787]){
      box(0,y,.546*s,1.727,.10,.044,IRON,metal,0,0,0,.008);
      box(.85*s,y,0,.044,.10,1.108,IRON,metal,0,0,0,.008);
      box(0,y+.028,.57*s,1.75,.014,.009,BRASS);
      box(.875*s,y+.028,0,.009,.014,1.12,BRASS);
    }
    yield;
    // Corner shoes, forged straps, two hinge barrels and side drop rings.
    for(const m of [-1,1]){
      box(.816*s,.422,.519*m,.12,.854,.105,IRON,metal,0,0,0,.013);
      box(band*s,.41,.551*m,.121,.815,.044,IRON,metal,0,0,0,.009);
      for(const dx of [-.049,.049])box(band*s+dx,.41,.575*m,.011,.792,.008,BRASS);
      for(const y of [.093,.31,.553,.737])stud(band*s,y,.577*m,.021);
      for(const y of [.076,.752]){
        box(.823*s,y,.527*m,.14,.142,.119,BRASS,metal,0,0,0,.017);
        stud(.826*s,y,.585*m,.023,LIGHT);stud(.892*s,y,.53*m,.021,LIGHT);
      }
      box(.864*s,.419,.366*m,.04,.714,.062,IRON,metal,0,0,0,.008);
      if(!low)for(const y of [.18,.655])stud(.885*s,y,.366*m,.016);
    }
    pin(band*s,.845,-.565,.043,.229,BRASS,0,HALF);
    box(.869*s,.499,0,.04,.228,.228,IRON,metal,PI*.25);
    pin(.902*s,.495,0,.078,.078,BRASS,0,HALF);
    loop(.946*s,.391,0,.115,.022,BRASS,true);
    stud(.949*s,.495,0,.04);
    yield;
  }
  // Brass escutcheon with recessed keyway and split hasp.
  box(0,.641,.582,.264,.262,.046,DARK,metal,0,0,PI*.25,.014);
  box(0,.644,.612,.212,.212,.032,BRASS,metal,0,0,PI*.25,.012);
  pin(0,.651,.637,.078,.022,LIGHT,HALF,0,metal,12);
  pin(0,.662,.652,.031,.017,0x1f1516,HALF);
  box(0,.626,.652,.032,.054,.019,0x1f1516);
  for(const x of [-.101,.101])stud(x,.642,.632,.014);
  // Coins lie on a shallow bed. Stacks have distinct rims and a stamped
  // centre. Only the top faces of the floor of loose pieces are needed.
  const hues=[0xe69822,0xffc13d,0xffda64,0xd98911,0xf4b338,0xffd96d];
  let seed=177;
  const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  function coin(x,y,z,r,ax,az,stamp,buried=false){
    const n=low?9:12;
    const col=hues[Math.floor(rnd()*hues.length)];
    if(buried){
      // Lower layers are dark between the brighter loose pieces.
      add(new T.CylinderGeometry(r,r,.054,8),treasure,rnd()<.45?0x985113:0xaf6a21,x,y,z,ax,0,az);
      return;
    }
    const profile=[[1,-.016],[1,.008],[.92,.014],[.79,.014],[.73,.008],[.001,.008]];
    if(!stamp&&(low||y<.82))add(new T.CylinderGeometry(r*.96,r,.026,n),treasure,col,x,y,z,ax,0,az);
    else{
      const g=new T.LatheGeometry(profile.map(([w,y])=>new T.Vector2(w*r,y)),n);
      add(g,treasure,col,x,y,z,ax,0,az);
    }
    if(stamp){
      const off=new T.Vector3(0,.009,0).applyEuler(new T.Euler(ax,0,az));
      add(new T.CylinderGeometry(.59*r,.59*r,.004,n),treasure,0xb06712,x+off.x,y+off.y,z+off.z,ax,0,az);
      if(!low)box(x+off.x,y+off.y+.003,z+off.z,.046,.005,.046,0xffe382,treasure,ax,0,az);
    }
  }
  yield;
  for(let j=0;j<6;j++)for(let i=0;i<10;i++){
    if(i===0)yield;
    const x=(i-4.5)*.147+(rnd()-.5)*.026,z=(j-2.5)*.144+(rnd()-.5)*.026;
    coin(x,.706+rnd()*.033,z,.096+.009*rnd(),(rnd()-.5)*.64,(rnd()-.5)*.56,false,true);
  }
  for(let j=0;j<5;j++)for(let i=0;i<9;i++){
    if(i===0)yield;
    const x=(i-4)*.16+(rnd()-.5)*.073,z=(j-2)*.162+(rnd()-.5)*.078;
    coin(x,.765+.044*rnd(),z,.074+.021*rnd(),(rnd()-.5)*1.15,(rnd()-.5)*.89,false);
  }
  for(const [x,z,count] of [[-.56,-.19,7],[-.36,-.18,4],[.55,-.21,8],[.36,-.24,5],[.47,-.008,3],[-.52,.09,4],[.12,-.24,3]]){
    yield;
    for(let j=0;j<count;j++){
      const y=.796+.029*j,top=j===count-1;
      if(!top)add(new T.CylinderGeometry(.087,.089,.027,low?9:13),treasure,j%2?0xcc7911:0xeb9926,x,y,z);
      else coin(x+rnd()*.011,y,z,.092,(rnd()-.5)*.09,(rnd()-.5)*.08,true);
    }
  }
  for(let j=0;j<(low?16:30);j++){
    if(j%6===0)yield;
    const x=rnd()*1.20-.60,z=rnd()*.41-.058;
    coin(x,.804+.054*rnd()+.042*(1-Math.abs(x)*1.5),z,.066+.021*rnd(),(rnd()-.5)*.83,(rnd()-.5)*.91,j%4===0);
  }
  yield;
  // Crown, girdle and pavilion, with a small table facet.
  function gem(x,y,z,r,c){
    const p=[[.01,-.72],[1,-.07],[1,.02],[.61,.43],[.37,.49],[0,.49]];
    const g=new T.LatheGeometry(p.map(([w,y])=>new T.Vector2(w*r,y*r)),8);
    g.scale(1,1,.88);
    add(g,gems,c,x,y,z,rnd()*.4,rnd()*1.6,(rnd()-.5)*.45);
  }
  gem(-.18,.926,-.05,.154,0x04ba91);gem(.26,.893,.025,.112,0xd80937);
  gem(.57,.86,.22,.089,0x158ee7);gem(-.56,.851,.26,.080,0xf33144);
  gem(.023,.875,-.21,.106,0x248ce2);
  for(let i=0;i<17;i++){
    const a=i*.207,x=-.035+.289*Math.cos(a),y=.923-.044*Math.sin(a)+.011*Math.cos(a*4),z=.037+.255*Math.sin(a);
    const pearl=new T.IcosahedronGeometry(.0325,low?0:1);
    add(pearl,gems,i%8===0?LIGHT:0xffedcf,x,y,z);
  }
  yield;
  seal();
  parent=lid;
  yield;
  // Curved stave section in the YZ plane. Both edges and the lining are
  // wood so the player can look into the fully opened lid from either side.
  const steps=low?8:12;
  function arch(t){return [.064+.31*Math.sin(t),.53-.554*Math.cos(t)]}
  for(let j=0;j<steps;j++){
    yield;
    const [y,z]=arch(PI*j/steps),[v,w]=arch(PI*(j+1)/steps);
    const a=(y+v)*.5,b=(z+w)*.5,l=Math.hypot(v-y,w-z),ang=-Math.atan2(v-y,w-z);
    box(0,a,b,1.72,.066,l+.002,[OAK,0x84371b,0x9c4d2b][j%3],timber,ang);
    for(const s of [-1,1]){
      const cy=Math.cos(ang),cz=Math.sin(ang);
      box(s*band,a+.038*cy,b+.038*cz,.124,.044,l*1.17,IRON,metal,ang);
      box(s*band,a-.036*cy,b-.036*cz,.085,.022,l*1.09,IRON,metal,ang);
      box(s*.835,a,b,.083,.115,l*1.22,BRASS,metal,ang);
      if(j%2===1){
        stud(s*band,a+.063*cy,b+.063*cz,.021);
        stud(s*band,a-.046*cy,b-.046*cz,.017);
      }
    }
  }
  for(const s of [-1,1]){
    const g=new T.CylinderGeometry(.54,.54,.061,steps,1,false,0,PI);
    g.rotateZ(HALF);g.scale(1,.562,1);
    add(g,timber,OAK,s*.802,.054,.53);
    box(0,.046,.53+.551*s,1.767,.092,.064,IRON,metal,0,0,0,.013);
    box(0,.019,.53+.551*s,1.772,.022,.071,BRASS);
    box(s*.835,.041,.53,.082,.085,1.115,IRON);
    for(const x of [-.79,-.59,-.35,.35,.59,.79])stud(x,.052,.53+.586*s,.019);
  }
  box(0,.016,1.131,.132,.176,.046,BRASS,metal,0,0,0,.011);
  box(0,-.036,1.16,.065,.03,.014,DARK);
  yield;
  // Compass rose pinned into the curved inner lid.
  pin(0,.279,.53,.224,.087,IRON,0,0,metal,24);
  pin(0,.231,.53,.201,.029,BRASS,0,0,metal,24);
  pin(0,.214,.53,.174,.018,INLAY,0,0,metal,24);
  for(let i=0;i<8;i++){
    const a=TAU*i/8,long=i%2===0,l=long ? .193:.122;
    const g=new T.ConeGeometry(long ? .052:.036,l,4).rotateX(HALF);
    add(g,metal,long?LIGHT:BRASS,Math.sin(a)*l*.5,.199,.53+Math.cos(a)*l*.5,0,a);
  }
  pin(0,.173,.53,.054,.039,BRASS);
  add(new T.IcosahedronGeometry(.045,0),gems,0x24d5bb,0,.144,.53);
  seal();
  root.name='buried coffer';root.userData.noFreeze=true;
  return root;
}
// Spread the first geometry build across approach frames. An immediate
// activation (teleport, reconnect) can finish the same pending iterator.
export function prepareCoffer(low,complete=false){
  const key=!!low;
  if(!cache.has(key))cache.set(key,{steps:build(key)});
  const state=cache.get(key);
  while(state.steps){
    const next=state.steps.next();
    if(next.done){state.model=next.value;state.steps=null;}
    if(!complete)break;
  }
  return state.model;
}
export function createCoffer(low){
  const chest=prepareCoffer(low,true).clone();
  return {chest,lid:chest.getObjectByName('coffer hinge')};
}
