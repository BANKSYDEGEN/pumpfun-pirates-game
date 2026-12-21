// Prestige skeleton. One indexed, vertex-coloured draw on the player's own
// armature. All measurements come from the inverse binds, so equipping while
// running or in the middle of a strike cannot bake that pose into the mesh.
import * as THREE from 'three';

const PI = Math.PI, V = (x,y,z) => new THREE.Vector3(x,y,z);
const ivory=0xf2e5c1, edge=0xfff4d6, shade=0xb49a70, socket=0x181622, deep=0x090d18;
const red=0xb42536, wine=0x641d2a, coral=0xdd4a43, navy=0x172539, blue=0x25435a;
const gold=0xe5a340, light=0xffd675, leather=0x522e29, dark=0x291f24;

// A reusable surface of varying elliptical cross section. The parameter a
// runs from the front (+Z) toward the left (+X). Each ring is [y,rx,rz,z,x].
// Tubes can also be lofted in an arbitrary orthogonal frame.
function surfaces(lo) {
  const xyz=[],rgb=[],joints=[],indices=[],col=new THREE.Color(),pt=V(0,0,0);
  let joint=0;
  function vertex(x,y,z,c,k=1) {
    xyz.push(x,y,z);
    col.setHex(c); rgb.push(Math.round(col.r*k*255),Math.round(col.g*k*255),Math.round(col.b*k*255)); joints.push(joint,0,0,0);
  }
  function loft(rows, c, n=lo?8:14, map=null, arc=2*PI, angle=0) {
    const wrap = arc===2*PI, width = wrap ? n : n+1;
    let last;
    for(let i=0;i<rows.length;i++) {
      const [y,rx,rz,z=0,x=0,k=1]=rows[i], base=xyz.length/3;
      for(let j=0;j<width;j++) {
        const a=angle+arc*j/n, sn=Math.sin(a), cs=Math.cos(a);
        if (rx || j===0) {
          pt.set(x+rx*sn,y,z+rz*cs);
          if(map) map(pt,sn,cs,i);
          vertex(pt.x,pt.y,pt.z,Array.isArray(c)?c[i]:c,k);
        }
        if(i>0) {
          const h=(j+1)%width;
          const prev=rows[i-1][1];
          if(prev) indices.push(last+j,last+h,rx?base+j:base);
          if(rx) indices.push(base+j,prev?last+h:last,base+h);
        }
      }
      last=base;
    }
  }
  function oval(x,y,z,w,h,d,c,n=lo?6:10, tilt=0) {
    const rows=[], steps=n<8?4:Math.ceil(n/2);
    for(let j=0;j<=steps;j++) {
      const a=j*PI/steps, r=(j===steps ? 0 : Math.sin(a));
      rows.push([y-h*Math.cos(a),w*r,d*r,z,x,.92-.08*Math.cos(a)]);
    }
    loft(rows,c,n,tilt ? (v)=>{ v.y+=(v.x-x)*tilt; } : null);
  }
  function shaft(a,b,r,R,c,n=lo?5:9) {
    const Y=b.clone().sub(a), len=Y.length();
    if(len<1e-5) return;
    Y.normalize();
    const X=V(0,0,0).crossVectors(Y,Math.abs(Y.z)>.95 ? V(0,1,0) : V(0,0,1)).normalize();
    const Z=V(0,0,0).crossVectors(X,Y);
    loft([[0,0,0],[0,r,r],[len,R,R],[len,0,0]],c,n,p=>{
      const {x,y,z}=p;
      p.copy(a).addScaledVector(X,x).addScaledVector(Y,y).addScaledVector(Z,z);
    });
  }
  function curve(points,r,c,n=lo?5:7, loop=false) {
    // Parallel transport along the arc to avoid twisting through vertical.
    let last, X;
    for(let i=0;i<points.length;i++) {
      const base=xyz.length/3, a=points[i], count=points.length;
      const Y=points[loop?(i+1)%count:Math.min(count-1,i+1)].clone()
        .sub(points[loop?(i+count-1)%count:Math.max(0,i-1)]).normalize();
      if(!X) X=V(0,0,0).crossVectors(Y,Math.abs(Y.z)>.95 ? V(0,1,0) : V(0,0,1));
      const Z=V(0,0,0).crossVectors(X,Y).normalize();
      X=V(0,0,0).crossVectors(Y,Z).normalize();
      for(let j=0;j<n;j++) {
        const u=j*2*PI/n;
        pt.copy(a).addScaledVector(X,r*Math.sin(u)).addScaledVector(Z,r*Math.cos(u));
        vertex(pt.x,pt.y,pt.z,c);
        if(i||loop) {
          const h=(j+1)%n, prev=i?last:base+(count-1)*n;
          indices.push(prev+j,prev+h,base+j,base+j,prev+h,base+h);
        }
      }
      last=base;
    }
  }
  function finish() {
    const g = new THREE.BufferGeometry(), weights=new Uint8Array(joints.length);
    for(let i=0;i<weights.length;i+=4) weights[i]=255;
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new THREE.Uint8BufferAttribute(rgb,3,true));
    g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));
    g.setAttribute('skinWeight',new THREE.Uint8BufferAttribute(weights,4,true));
    g.setIndex(indices); g.computeVertexNormals(); g.computeBoundingSphere();
    return g;
  }
  return {loft,oval,shaft,curve,finish,use:i=>{joint=i;}};
}

function skull(S, head, lo) {
  const {loft,oval,shaft,curve}=S, n=lo?16:30;
  const y=head.y+.225, z=head.z*.46;
  // Barrel of the cranium, broad cheek arches and a narrower upper jaw.
  // Cut a recess in the front table under each orbital rim.
  loft([[-.165,.105,.066,.111,0,.62],[-.128,.14,.104,.09],[-.098,.19,.153,.035],
    [-.07,.23,.191,.006],[-.04,.237,.205,0],[.015,.253,.222,0],[.058,.258,.225,0],
    [.091,.254,.221,0],[.155,.231,.20,0],[.212,.154,.132,0],[.241,0,0]],ivory,n,(p)=>{
    const orbit=Math.hypot((Math.abs(p.x)-.108)/.106,(p.y-.008)/.095);
    if(p.z>.085 && orbit<1) p.z-=.064*(1-orbit*orbit);
    p.y+=y; p.z+=z;
  });
  for(const d of [-1,1]) {
    // Deep inset sockets with bevelled orbital shelves. These rings follow
    // the skull around its sides. Top inner edges incline into a scowl.
    const rings=[[0,0,0],[.013,.069,.066],[.024,.084,.077],[.035,.090,.083],
                 [.037,.099,.094],[.016,.111,.103],[-.028,.119,.110]];
    loft(rings,[deep,deep,socket,0x8c714d,edge,ivory,shade],n,(p,s,c)=>{
      const u=p.x, v=-p.z; // +Y axis of the section becomes +Z
      p.z=z+.179+p.y-d*u*.47-u*u*2.6-v*v*1.54;
      p.x=d*.11+u;
      p.y=y+.009+v+(.11+.23*Math.max(0,-c))*d*u;
    });
    oval(.104*d,y+.013,z+.201,.027,.035,.012,0x077a83,lo?7:12,d*.13);
    oval(.103*d,y+.015,z+.208,.016,.027,.010,0x46f6ce,lo?7:12,d*.13);
    oval(.103*d,y+.021,z+.216,.007,.014,.005,0xedfff3,6);
    oval(.171*d,y-.081,z+.123,.052,.032,.040,ivory,lo?7:12,d*.25);
    // Jaw hinge, gold lobe stud and solitary hoop.
    shaft(V(.121*d,y-.171,z+.088),V(.202*d,y-.065,z+.027),.029,.024,ivory);
    oval(d*.228,y-.05,z+.028,.021,.022,.021,gold);
    if(d>0) {
      const pts=[], count=lo?11:18;
      for(let i=0;i<count;i++){
        const a=i*PI*2/count;
        pts.push(V(d*(.239+.037*Math.sin(a)),y-.095+.05*Math.cos(a),z+.024+.015*Math.sin(a)));
      }
      curve(pts,.0095,gold,lo?5:8,true);
    }
  }
  // Pear-shaped nasal opening, with a bone septum at its base.
  loft([[-.103,0,0],[-.096,.03,.011],[-.079,.034,.015],[-.054,.019,.014],
    [-.037,.01,.009],[-.032,0,0]],socket,lo?8:12,p=>{p.z+=z+.198+(p.y+.063)*.39;p.y+=y;});
  oval(0,y-.1,z+.191,.007,.014,.011,ivory);
  oval(0,y-.163,z+.117,.137,.055,.076,ivory,n);
  oval(0,y-.143,z+.137,.143,.032,.061,deep,n);
  const toothCount=lo?3:4;
  for(let i=-toothCount;i<=toothCount;i++){
    const t=i/toothCount, x=.122*t, h=y-.143+.019*t*t, f=z+.204-.045*t*t;
    const w=.062/toothCount;
    loft([[-.009,0,0],[-.006,w*.90,.012],[.005,w,.016],[.029,w,.015],[.031,0,0]],
      i===-2?light:edge,lo?5:8,p=>{p.x+=x;p.z+=f;p.y+=h;});
    if(Math.abs(t)<.9) oval(x,h-.019,f-.007,w*.95,.0115,.013,ivory,lo?5:7);
  }
  // Asymmetric, folded head wrap and knot.
  const cloth=(p)=>{p.y+=y-.095*p.x;p.z+=z;};
  loft([[.083,.238,.211],[.101,.266,.236],[.131,.26,.233],[.151,.265,.228],
    [.18,.244,.218],[.232,.2,.179,0,-.011],[.269,.132,.12,-.014,-.021],[.279,0,0,0,-.031]],
    [wine,red,red,coral,red,red,wine,red],n,cloth);
  loft([[.11,.265,.236],[.117,.265,.237],[.122,.263,.236]],wine,n,cloth);
  loft([[.156,.263,.231],[.162,.26,.23]],gold,n,cloth);
  oval(-.245,y+.144,z-.073,.061,.05,.058,red,lo?8:14);
  for(const i of [0,1]){
    const x=-.25-i*.04, f=z-.094-i*.024;
    loft([[-.131+i*.076,.004,.003,.01,-.015],[-.094+i*.063,.036,.014,0,-.019],
      [.022+i*.037,.035,.019,-.017,-.033],[.14,.015,.014,0,.02]],[wine,red,coral,wine],lo?6:10,p=>{
      p.x+=x;p.y+=y;p.z+=f;
    });
  }
  // Brass setting and cut sea-glass on the wrap.
  oval(0,y+.14,z+.236,.038,.046,.014,gold,lo?7:12);
  oval(0,y+.14,z+.247,.024,.031,.011,0x148679,6);
  if(!lo) oval(-.006,y+.15,z+.256,.006,.008,.003,0x96ffde,6);
}

function trunk(S, bones, lo) {
  const {loft,oval,shaft,curve,use}=S, {root,spine,upperarmL:shoulder,head}=bones;
  const waist=root.y+.026, h=shoulder.y-waist, w=shoulder.x, n=lo?10:16;
  use(spine.index);
  // Spine, vertebrae, clavicles and exposed cage. The open waistcoat
  // wraps behind the ribs so their separations read even in silhouette.
  shaft(V(0,waist-.01,-.018),V(0,head.y+.10,-.018),.039,.036,shade);
  for(let i=0;i<5;i++) oval(0,waist+h*i*.25,-.018,.047,h*.085,.042,ivory,lo?6:8);
  // A short run of vertebrae and folded standing collar cover the neck
  // through the male and female rigs' different shoulder heights.
  for(let i=0;i<3;i++) oval(0,shoulder.y+.03+i*.031,-.014,.049,.018,.044,
    i===0?shade:ivory,lo?7:10);
  loft([[shoulder.y-.011,w*.73,.096],[shoulder.y+.018,w*.65,.091],
    [shoulder.y+.031,w*.77,.102],[shoulder.y+.038,w*.68,.098],[shoulder.y+.037,.042,.033]],
    [wine,red,wine,coral,wine],n);
  const vest=[[waist-.004,w*.66,.088,-.012],[waist+.062,w*.78,.104,-.005],
    [waist+h*.7,w*.975,.139,-.01],[shoulder.y-.002,w,.106,-.017],[shoulder.y+.032,w*.68,.094,-.023]];
  const theta=.72;
  loft(vest,[navy,blue,navy,blue,navy],n,null,2*PI-2*theta,theta);
  // Sample the actual coat surface for the trim. The two bases have
  // different chest widths and waist heights, as well as different postures.
  function trim(y,a) {
    let i=1;
    while(i<vest.length-1 && y>vest[i][0]) i++;
    const A=vest[i-1],B=vest[i],t=(y-A[0])/(B[0]-A[0]);
    const mix=k=>A[k]+(B[k]-A[k])*t;
    return V(mix(1)*Math.sin(a),y,mix(3)+mix(2)*Math.cos(a));
  }
  // Crossed bones and sea glass read from the chase camera.
  const by=waist+.54*h, bh=h*.209;
  for(const d of [-1,1]){
    const path=[];
    for(const u of [-1,-.5,0,.5,1]) path.push(trim(by+d*u*bh,PI-.53*u));
    curve(path,.011,light,lo?5:7);
    for(const pt of [path[0],path[4]]){
      oval(pt.x,pt.y,pt.z,.016,.016,.015,gold,lo?6:8);
      if(!lo) oval(pt.x*.89,pt.y+.012*Math.sign(pt.x)*d,pt.z-.003,.013,.012,.014,light,7);
    }
  }
  const back=trim(by,PI).z;
  oval(0,by,back-.005,.049,.049,.014,gold,lo?8:12);
  oval(0,by,back-.016,.034,.033,.011,0x117573,lo?7:10);
  for(const d of [-1,1]){
    curve(vest.map(([y,rx,rz,z])=>V(rx*d*Math.sin(theta),y,z+rz*Math.cos(theta))),.01,gold,lo?5:7);
    shaft(V(0,shoulder.y-.025,.067),V(d*w,shoulder.y,shoulder.z),.019,.026,edge);
    oval(d*w,shoulder.y,shoulder.z,.039,.04,.044,ivory);
    for(let i=0;i<4;i++) {
      const rx=w*(.805-.049*i), rz=.13-.007*i, b=waist+h*(.8-.145*i), points=[];
      const count=lo?5:9;
      for(let j=0;j<=count;j++) {
        const a=PI*j/count;
        // Arc forward to the sternum and return to the backbone inside
        // the jacket. A symmetric ellipse breaks through the coat at the back.
        const depth = Math.cos(a) * (a < PI/2 ? rz : .036);
        points.push(V(d*rx*Math.sin(a),b+.022*Math.cos(a)-.019*Math.sin(a),depth));
      }
      curve(points,Math.min(.015,h*.051),i===0?edge:ivory,lo?5:7);
    }
    if(!lo) for(let i=0;i<3;i++) {
      const stud=trim(waist+h*(.33+i*.21),d*.978);
      oval(stud.x,stud.y,stud.z,.012,.012,.012,light,7);
    }
  }
  shaft(V(0,waist+h*.31,.111),V(0,shoulder.y-.021,.119),.017,.025,ivory);
  use(root.index);
  loft([[waist-.118,0,0],[waist-.092,.136,.093],[waist-.039,.163,.122],[waist+.008,.142,.105],
    [waist+.014,0,0]],navy,n);
  const sash=(p)=>{p.y+=waist+.11*p.x;};
  loft([[-.046,.161,.122],[-.025,.171,.131],[.029,.157,.121],[.041,.134,.11]],
    [wine,red,coral,wine],n,sash);
  loft([[-.048,.163,.127],[-.039,.175,.135],[-.004,.17,.133],[.001,.158,.129]],leather,n,sash);
  oval(0,waist-.024,.136,.049,.037,.011,gold,lo?8:12);
  oval(0,waist-.024,.144,.034,.022,.008,dark,lo?7:10);
  shaft(V(-.039,waist-.024,.151),V(.01,waist-.024,.151),.006,.006,light,6);
}

function limbs(S, bones, d, grip, lo) {
  const {loft,oval,shaft,use}=S, side=d>0?'L':'R';
  const upper=bones['upperarm'+side], elbow=bones['forearm'+side];
  const hip=bones['thigh'+side], knee=bones['shin'+side];
  use(upper.index);
  shaft(upper,elbow,.026,.021,ivory);
  oval(elbow.x,elbow.y,elbow.z,.031,.034,.034,shade);
  shaft(upper.clone().lerp(elbow,.14),upper.clone().lerp(elbow,.39),.039,.035,red);
  use(elbow.index);
  // Both the wrist and knuckles follow the actual local arm axis used by
  // the held sword. Do not infer this from a T-pose or a world-space X.
  const at=(u,v=0,z=0)=>V(d*u,v,z).applyMatrix4(elbow.bind);
  for(const i of [-1,1]) shaft(at(0,i*.013),at(grip-.025,i*.013),.013,.011,ivory);
  shaft(at(grip-.054),at(grip-.035),.032,.035,leather);
  shaft(at(grip-.04),at(grip-.034),.036,.035,gold);
  const fist=at(grip);
  oval(fist.x,fist.y,fist.z,.038,.038,.043,shade);
  for(let j=-1;j<=1;j++){
    const p=at(grip+.014,.008,j*.021);
    oval(p.x,p.y,p.z,.031,.029,.013,edge,lo?5:8);
  }
  const thumb=at(grip-.008,.03,.016);
  oval(thumb.x,thumb.y,thumb.z,.031,.015,.021,ivory,lo?6:8);
  use(hip.index);
  shaft(hip,knee.clone().lerp(hip,.28),.067,.055,navy,lo?8:12);
  shaft(knee,knee.clone().lerp(hip,.38),.029,.03,ivory);
  const cuff=knee.clone().lerp(hip,.31);
  shaft(cuff,cuff.clone().lerp(hip,.20),.067,.061,blue);
  shaft(cuff,cuff.clone().lerp(hip,.04),.068,.068,gold);
  oval(knee.x,knee.y,knee.z,.052,.047,.054,ivory,lo?7:10);
  use(knee.index);
  const x=knee.x, y=knee.y, z=knee.z, n=lo?9:14;
  shaft(knee,V(x,.055,0),.031,.026,shade);
  loft([[.014,.067,.098,.027],[.064,.069,.085,.023],[y*.54,.055,.058,z*.5],
    [y*.78,.064,.067,z*.78],[y*.85,.079,.078,z*.85],[y*.90,.071,.07,z*.9],[y*.90,0,0,z*.9]],
    [dark,leather,dark,leather,leather,dark,dark],n,p=>{p.x+=x;});
  loft([[y*.74,.073,.076,z*.74],[y*.79,.076,.078,z*.79]],gold,n,p=>{p.x+=x;});
  if(!lo) {
    oval(x+d*.061,y*.743,z*.77+.028,.018,.022,.022,gold,8);
    oval(x+d*.072,y*.743,z*.77+.03,.008,.012,.013,leather,7);
  }
  loft([[.002,0,0],[.002,.073,.119,.045],[.022,.076,.122,.045],[.034,.074,.119,.045],
    [.065,.068,.102,.046],[.086,.038,.061,.033],[.094,0,0,.033]],
    [deep,dark,dark,leather,leather,leather,dark],n,p=>{p.x+=x;});
}

export function makeBonePirate(p) {
  const body=p.atlasMeshes[0], skel=body.skeleton, lo=p.lod==='lo';
  const inv=body.bindMatrix.clone().invert(), bones={};
  skel.bones.forEach((b,index)=>{
    const bind=skel.boneInverses[index].clone().invert().premultiply(inv);
    const pt=new THREE.Vector3().setFromMatrixPosition(bind);
    bones[b.name.replace(/[^a-zA-Z]/g,'')]=Object.assign(pt,{index,bind});
  });
  const S=surfaces(lo);
  S.use(bones.head.index);
  skull(S,bones.head,lo);
  trunk(S,bones,lo);
  for(const side of [-1,1]) limbs(S,bones,side,.15 / Math.max(.001,p.root.scale.x),lo);
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const mesh=new THREE.SkinnedMesh(S.finish(),mat);
  mesh.name='Prestige Skeleton';
  mesh.bind(skel,body.bindMatrix);
  mesh.frustumCulled=false;
  mesh.castShadow=body.castShadow;
  mesh.receiveShadow=body.receiveShadow;
  return mesh;
}
