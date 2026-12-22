// Fountain Plaza art only. All walk geometry, obstruction and wish positions are owned by hillRound.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LIB_ID, libMaterial } from '../libTex.js';
import { softRamp } from '../look.js';
const limestone=0xaa9c88,coping=0xc7bba6,damp=0x7f8b83,slate=0x48606a,bronze=0xa67b50;
const TAU=Math.PI*2;
function painted(g,hex,layer=hex===coping||hex===damp?LIB_ID.stone_trim:hex===bronze?LIB_ID.iron:LIB_ID.stone_ashlar){
 const c=new T.Color(hex),p=g.attributes.position,n=g.attributes.normal;
 const a=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){const shade=.94+.06*Math.sin(p.getX(i)*4.9+p.getZ(i)*3.3)+.018*Math.cos(p.getY(i)*17+p.getX(i)*8);
   const f=shade*(n?.getY(i)<-.1?.91:1);a[i*3]=c.r*f;a[i*3+1]=c.g*f;a[i*3+2]=c.b*f;}
 const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,(layer*2+.5)/32,0);
 g.setAttribute('color',new T.BufferAttribute(a,3));return g;
}
function join(parts){
 const g=mergeGeometries(parts);for(const p of parts)p.dispose();g.computeBoundingSphere();return g;
}
const solidMat=new Map();
function stoneMat(low){
 if(!solidMat.has(low))solidMat.set(low,libMaterial(new T.MeshToonMaterial({vertexColors:true,gradientMap:softRamp()}),low));
 return solidMat.get(low);
}
// The Tide Clock. All dimensions are local to hillRound's uniform 1.4 scale.
// Each band owns its two edges. Shared positions remain exact while the
// outward, upward and underside surfaces can take different stone finishes.
const tide = {
  cream:0xe7d8b8, bright:0xf6e5bd, shade:0xb7a995, ashlar:0xd2c1a6,
  glaze:0x14535b, sea:0x1d7883, navy:0x163b47,
  gilt:0xe2b15f, sun:0xffdb84, brass:0xae7532
};
function tideMesh(){
  const positions=[], uv=[], colors=[], index=[], palette=new Map();
  function vertex(p,color,layer,light=1){
    const c=palette.get(color)||new T.Color(color);
    palette.set(color,c);
    positions.push(...p);
    colors.push(c.r*light,c.g*light,c.b*light);
    uv.push((layer*2+.5)/32,0);
    return positions.length/3-1;
  }
  function tile(a,b,c,d,col,light=1){
    const layer=col===tide.gilt||col===tide.sun||col===tide.brass?LIB_ID.iron:
      col===tide.ashlar?LIB_ID.stone_ashlar:LIB_ID.stone_trim;
    const k=vertex(a,col,layer,light);
    vertex(b,col,layer,light);vertex(c,col,layer,light);
    index.push(k,k+1,k+2);
    if(d){vertex(d,col,layer,light);index.push(k,k+2,k+3);}
  }
  // Profile is wound from the underside around the outside and back
  // across the rim. The last argument of each station colors its band.
  function turn(points,n){
    const at=([r,y,,flute=0],i)=>{
      const a=TAU*i/n, d=r+(i%2?flute:0);
      return [Math.sin(a)*d,y,Math.cos(a)*d];
    };
    for(let i=0;i<n;i++)for(let j=1;j<points.length;j++){
      const lo=points[j-1],hi=points[j],color=hi[2];
      const a=at(lo,i),b=at(lo,i+1),c=at(hi,i+1),d=at(hi,i);
      const f=color===tide.ashlar||color===tide.cream?.965+.018*((i*5+j*7)%5):1;
      if(hi[0]===0)tile(a,b,c,null,color,f);
      else if(lo[0]===0)tile(a,c,d,null,color,f);
      else tile(a,b,c,d,color,f);
    }
  }
  function geometry(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
  return {tile,turn,geometry};
}
function tideBowl(turn,r,h,deep,n){
  const {cream,bright,shade,glaze,sea,navy,gilt,sun}=tide;
  const edge=r*.041;
  turn([[r*.29,h-deep],[r*.48,h-deep*.88,shade,edge],[r*.74,h-deep*.60,cream,edge],
    [r*.86,h-.208,bright],[r*.915,h-.171,gilt],[r*.952,h-.082,glaze],
    [r,h-.044,sun],[r,h+.014,cream],[r*.977,h+.043,bright],
    [r*.921,h+.041,gilt],[r*.88,h-.084,sea],[r*.77,h-.208,navy]],n);
}
export function createFountainSolid(low=false,far=false){
  const {cream,bright,ashlar,shade,glaze,sea,navy,gilt,sun,brass}=tide;
  const {turn,tile,geometry}=tideMesh(),fine=!low&&!far;
  const n=far?8:low?16:32,col=fine?16:8;
  turn([[4.19,.012],[4.2,.113,ashlar],[4.09,.183,bright],[4.08,.255,gilt],
    [4.08,.527,glaze],[4.11,.579,sun],[4.187,.655,ashlar],[4.195,.731,cream],
    [4.127,.78,bright],[4.024,.78,gilt],[3.934,.78,bright],[3.875,.714,cream],
    [3.834,.472,sea],[3.57,.28,navy],[0,.28,sea]],n);
  if(!far){
    // Diamonds sit within the individual frieze facets, including on Low.
    for(let i=0;i<n;i++){
      if(fine && (i%4===0||i%4===3))continue;
      const a=TAU*(i+.5)/n, d=4.08*Math.cos(Math.PI/n)+.007;
      const p=(x,y,z=0)=>[(d+z)*Math.sin(a)+x*Math.cos(a),y,(d+z)*Math.cos(a)-x*Math.sin(a)];
      const w=i%2?.105:.21,top=p(0,.51),base=p(0,.271),l=p(-w,.39),r=p(w,.39);
      tile(l,base,r,top,i%2?cream:gilt);
      if(fine&&i%2===0){
        tile(p(-.139,.39,.005),p(0,.322,.005),p(.139,.39,.005),p(0,.456,.005),sea);
        for(const side of [-1,1]){
          const x=side*.309;
          tile(p(x-.038,.39),p(x,.349),p(x+.038,.39),p(x,.432),sun);
        }
      }
    }
  }
  if(!far)for(let i=0;i<8;i++){
    // Black enamel backed by a bevelled brass frame. The shared skull
    // emblem is seated by hillRound on the face at radius 4.166.
    const a=i*TAU/8;
    const p=(x,y,r)=>[Math.sin(a)*r+Math.cos(a)*x,.392+y,Math.cos(a)*r-Math.sin(a)*x];
    const square=(w,r)=>[p(-w,-w,r),p(w,-w,r),p(w,w,r),p(-w,w,r)];
    const inner=square(.186,4.158),face=square(.217,4.158),back=square(.238,4.014);
    tile(...inner,0x10252b);
    for(let j=0;j<4;j++){
      const next=(j+1)%4;
      tile(inner[j],face[j],face[next],inner[next],j===2?sun:gilt);
      tile(face[j],back[j],back[next],face[next],j===2?gilt:brass);
    }
  }
  turn([[1.244,.273],[1.248,.582,shade],[1.08,.694,bright],[1.064,.84,glaze],
    [.926,.91,gilt],[.945,1.04,cream],[.72,1.19,bright],[.484,1.76,ashlar,.078],
    [.478,2.06,cream,.084],[.69,2.398,bright],[.71,2.51,glaze],[.778,2.588,sun]],col);
  tideBowl(turn,2.13,3.14,.59,fine?24:12);
  turn([[.48,2.948],[.54,3.29,brass],[.421,3.395,sun],[.379,3.468,glaze],
    [.265,3.97,cream,.055],[.363,4.35,bright],[.46,4.409,glaze],[.461,4.523,gilt]],col);
  tideBowl(turn,1.08,4.92,.435,fine?24:far?8:12);
  // Armillary sphere above the upper bowl. Brass meridians and a tilted
  // ecliptic enclose a faceted blue globe and continue into the finial.
  turn([[.32,4.708],[.306,5.025,glaze],[.227,5.103,sun],[.084,5.221,brass],
    [.084,6.384,gilt],[.157,6.435,sun],[0,6.757,gilt]],8);
  turn([[0,5.494],[.238,5.603,navy],[.297,5.789,glaze],[.248,5.961,sea],[0,6.082,glaze]],fine?12:8);
  const ring=(r,t,rx,ry,w)=>{
    const move=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,0,'YXZ'));
    const p=(i,s,h)=>new T.Vector3(Math.cos(TAU*i/t)*(r+s),Math.sin(TAU*i/t)*(r+s),h)
      .applyMatrix4(move).add(new T.Vector3(0,5.79,0)).toArray();
    for(let i=0;i<t;i++){
      const section=[[-w,w],[w,w],[w,-w],[-w,-w]];
      for(let j=0;j<4;j++){
        const a=section[j],b=section[(j+1)%4];
        tile(p(i,...a),p(i,...b),p(i+1,...b),p(i+1,...a),[gilt,sun,gilt,brass][j]);
      }
    }
  };
  ring(.563,fine?24:12,0,.36,.038);
  if(fine)ring(.517,16,0,Math.PI/2+.36,.031);
  ring(.617,fine?24:12,1.25,-.37,.047);
  if(fine){
    // Swept scroll brackets spring from the plinth and support the bowl.
    for(let i=0;i<8;i++){
      const a=i*TAU/8;
      const local=(r,y,w)=>[Math.sin(a)*r+Math.cos(a)*w,y,Math.cos(a)*r-Math.sin(a)*w];
      const profile=[[.59,1.14,.143],[.82,1.22,.123],[.718,1.43,.107],[.61,1.76,.074],
        [.83,2.132,.088],[1.205,2.489,.117],[1.413,2.704,.18],[1.18,2.77,.139]];
      for(let j=1;j<profile.length;j++){
        const [r0,y0,w0]=profile[j-1],[r1,y1,w1]=profile[j];
        const l=local(r0,y0,-w0),r=local(r0,y0,w0),L=local(r1,y1,-w1),R=local(r1,y1,w1);
        tile(l,r,R,L,j<3||j>5?gilt:glaze);
        tile(local(.42,y0,-w0),l,L,local(.42,y1,-w1),cream);
        tile(r,local(.42,y0,w0),local(.42,y1,w1),R,shade);
      }
    }
  }
  const root=new T.Group();root.name='rb_fountain_glb';
  const mesh=new T.Mesh(geometry(),stoneMat(low));
  mesh.name='rb_fountain_glb_mesh';mesh.receiveShadow=!far;mesh.castShadow=fine;root.add(mesh);
  return root;
}
// The water and all spills use two merged meshes and a shared clock. The
// pools carry a baked depth gradient so distant and static views still read.
function wetGeometry(){
  const pos=[],uv=[],rgbs=[],index=[];
  function point(x,y,z,c,u,v){
    pos.push(x,y,z);uv.push(u,v);rgbs.push(c.r,c.g,c.b);
    return pos.length/3-1;
  }
  function finish(){
    const g=new T.BufferGeometry();
    for(const [name,array,size] of [['position',pos,3],['uv',uv,2],['color',rgbs,3]])
      g.setAttribute(name,new T.Float32BufferAttribute(array,size));
    g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
  return {point,index,finish};
}
const tideVertex=`
  varying vec3 vTint;
  varying vec3 vP;
  varying vec2 vFlow;
  varying float vFacing;
  #include <fog_pars_vertex>
  void main(){
    vec4 mvPosition=modelViewMatrix*vec4(position,1.);
    vTint=color;
    vP=position;
    vFlow=uv;
    vFacing=abs(dot(normalize(normalMatrix*normal),normalize(-mvPosition.xyz)));
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }`;
const tideFragment=`
  varying vec3 vTint;
  varying vec3 vP;
  varying vec2 vFlow;
  varying float vFacing;
  uniform float uClock;
  #include <fog_pars_fragment>
  void main(){
    vec3 col=vTint;
    #ifdef SPILL
      float wave=sin(vFlow.x*35.0-uClock*14.0+sin(vFlow.y*10.0));
      float lace=smoothstep(.17,.98,wave);
      col=mix(col,vec3(.88,1.,1.),.29*lace+.42*(1.-vFacing));
      gl_FragColor=vec4(col,.69+.19*lace);
    #else
      float r=length(vP.xz);
      float wave=sin(r*17.-uClock*3.6+sin(vP.x*7.+uClock*.8));
      float crossWave=cos(vP.x*10.+vP.z*6.+uClock*2.1);
      float glint=smoothstep(1.36,1.95,wave+crossWave);
      vec3 sky=vec3(.38,.74,.9);
      col=mix(col,sky,.045+.36*pow(max(0.,1.-vFacing),3.));
      col+=vec3(.43,.62,.63)*(.038*wave+.022*crossWave+.52*glint);
      gl_FragColor=vec4(col,1.);
    #endif
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;
export function createFountainWater(low=false,far=false){
  const root=new T.Group(), pool=wetGeometry(),spills=wetGeometry();
  const uniforms=T.UniformsUtils.clone(T.UniformsLib.fog);
  uniforms.uClock={value:0};
  const material=flow=>new T.ShaderMaterial({
    fog:true,uniforms,vertexColors:true,vertexShader:tideVertex,fragmentShader:tideFragment,
    defines:flow?{SPILL:1}:{},transparent:flow,opacity:flow?.81:1,depthWrite:!flow,
    side:flow?T.DoubleSide:T.FrontSide,forceSinglePass:true
  });
  const rows=far?1:low?2:4;
  function basin(r,y,n){
    const center=pool.point(0,y,0,new T.Color(0x096976),0,0);
    for(let j=1;j<=rows;j++){
      const t=j/rows;
      const c=new T.Color(0x0e7785).lerp(new T.Color(0x48c6c0),t*t);
      for(let i=0;i<n;i++){
        const angle=TAU*i/n;
        const k=pool.point(r*t*Math.sin(angle),y,r*t*Math.cos(angle),c,t,0);
        const next=i===n-1?k+1-n:k+1;
        if(j===1)pool.index.push(center,k,next);
        else pool.index.push(k-n,k,next,k-n,next,next-n);
      }
    }
  }
  basin(3.866,.62,far?8:low?16:32);
  basin(1.936,3.083,far||low?12:24);
  basin(.983,4.866,far?8:low?12:24);
  const top=new T.Mesh(pool.finish(),material(false));
  top.geometry.addEventListener('dispose', () => top.material.dispose());
  top.name='rb_fountain_water';root.add(top);
  if(!far){
    const foam=new T.Color(0xd5fffc),light=new T.Color(0x9adee7),blue=new T.Color(0x54aec6);
    // Integrate a constant horizontal velocity and gravity. The flow
    // narrows as it accelerates on the way down, then ends on the water.
    function arc(a,r0,y0,r1,y1,v,width){
      const n=low?7:12,m=low?3:5,dr=r1-r0,k=y0-y1+v;
      const sa=Math.sin(a),ca=Math.cos(a);
      for(let i=0;i<=n;i++){
        const t=i/n, dy=v-2*k*t,speed=Math.hypot(dr,dy);
        const r=r0+t*dr,h=y0+t*v-k*t*t;
        const w=width*Math.sqrt(Math.abs(dr)/speed);
        for(let j=0;j<m;j++){
          const u=j*TAU/m,x=w*Math.sin(u),d=w*Math.cos(u),rad=r-d*dy/speed;
          const p=spills.point(sa*rad+ca*x,h+d*dr/speed,ca*rad-sa*x,
            j===0?foam:j===2?blue:light,t,a+j/m);
          if(i>0){
            const next=j===m-1?p+1-m:p+1;
            spills.index.push(p-m,p,next,p-m,next,next-m);
          }
        }
      }
      // Shallow foam crown and a broken bright ripple at every impact.
      const x=sa*r1,z=ca*r1,steps=low?8:12;
      for(let j=0;j<steps;j++){
        const angle=j*TAU/steps;
        const at=(radius,h,c)=>spills.point(x+radius*Math.sin(angle),y1+h,z+radius*Math.cos(angle),c,j/steps,a);
        const center=at(width*.18,.014,foam);
        at(width*1.34,width*(j%2?1.56:.63),foam);
        at(width*2.25,.008,light);
        if(!low){at(width*3.09,.008,light);at(width*3.36,.008,foam);}
        const stride=low?3:5,next=j===steps-1?center-stride*j:center+stride;
        for(const f of low?[0,1]:[0,1,3]){
          const p=center+f,q=next+f;
          spills.index.push(p,p+1,q+1,p,q+1,q);
        }
      }
    }
    for(let i=0;i<4;i++){
      const a=TAU*(i+.5)/4;
      arc(a,.835,4.866,1.61,3.083,1.7,.065);
      arc(a,3.62,.62,2.35,.62,4.62,.078);
      if(!low)arc(a+.48,.33,4.866,.817,4.866,1.51,.037);
    }
    const count=low?4:8;
    for(let i=0;i<count;i++)arc(TAU*i/count+Math.PI/8,1.756,3.083,3.019,.62,2.23,.087);
    const spray=new T.Mesh(spills.finish(),material(true));
    spray.geometry.addEventListener('dispose', () => spray.material.dispose());
    spray.name='rb_fountain_spills';root.add(spray);
  }
  return {root,tick:t=>{uniforms.uClock.value=t;}};
}
// One inset compass with radial joints. Unlike the original kerb, the
// entire annulus fits on the terrace, including the two short sides.
export function createCourtPaving({cx,cz,y,rect,low,far=false}){
  const [x0,x1,z0,z1]=rect;
  const fit=Math.min(1,(Math.min(cx-x0,x1-cx,cz-z0,z1-cz)-.12)/9.28);
  const pos=[],uv=[],rgb=[],indices=[],white=tide.bright,gold=tide.gilt;
  const p=(a,r,h=.021)=>[cx+fit*r*Math.cos(a),y+h,cz+fit*r*Math.sin(a)];
  const face=(hex,...points)=>{
    const c=new T.Color(hex),i=pos.length/3;
    for(const v of points){
      pos.push(...v);rgb.push(c.r,c.g,c.b);
      uv.push((LIB_ID.stone_trim*2+.5)/32,0);
    }
    indices.push(i,i+1,i+2);
    if(points.length===4)indices.push(i,i+2,i+3);
  };
  const count=far?24:low?32:48;
  for(let i=0;i<count;i++){
    const a=i*TAU/count,b=(i+1)*TAU/count;
    const band=(r,s,c)=>face(c,p(a,r),p(b,r),p(b,s),p(a,s));
    band(5.79,6.13,i%2?gold:white);
    band(6.13,8.98,i%2?0x124754:0x15535d);
    band(8.98,9.21,i%2?tide.brass:gold);
  }
  // Split points in ivory and brass, with an alternating tide scale.
  for(let i=0;i<16;i++){
    const a=i*TAU/16,tip=p(a,i%2?8.06:i%4?8.58:8.86,.028);
    const foot=p(a,6.54,.028);
    face(white,foot,p(a+.159,6.22,.028),tip);
    face(gold,foot,tip,p(a-.159,6.22,.028));
    if(!far){
      const b=a+TAU/32;
      face(i%2?tide.sun:white,p(b,7.25,.028),p(b+.035,8.26,.028),p(b,8.82,.028),p(b-.035,8.26,.028));
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,stoneMat(low));
  mesh.name='rb_court_inlay';mesh.receiveShadow=!far;
  return mesh;
}
