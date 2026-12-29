import {skyPhase,sunElevation} from '../skyCycle.js';
import * as T from 'three';
import {surface,parquet} from './surfaces.js';
const V=(...a)=>new T.Vector3(...a), Y=V(0,1,0), X=V(1,0,0),PI=Math.PI;
const vs=`
 varying vec3 p, norm, rgb, eye;
 varying vec2 tx;
 #include <fog_pars_vertex>
 void main(){
   p=position;norm=normal;rgb=color;tx=uv;
   vec4 mvPosition=modelViewMatrix*vec4(position,1.);
   eye=transpose(mat3(modelViewMatrix))*(-mvPosition.xyz);
   gl_Position=projectionMatrix*mvPosition;
   #include <fog_vertex>
 }`;
// Lantern light, window bounce, edge darkening and two orbiting gobo lights.
// Position varies in tavern axes regardless of the town frame or world yaw.
const fs=`
 uniform sampler2D albedo;
 uniform sampler2D shade;
 uniform float time,beat,brass,daylight;
 varying vec3 p, norm, rgb, eye; varying vec2 tx;
 #include <common>
 #include <fog_pars_fragment>
 float sq(vec2 v){return dot(v,v);}
 float spot(vec2 v,float w){float a=max(0.,1.-sq(v)/w);return a*a;}
 void main(){
   vec3 n=normalize(norm)*(gl_FrontFacing?1.:-1.), e=normalize(eye);
   vec3 base=texture2D(albedo,tx).rgb*rgb;
   vec2 xz=p.xz;
   float height=p.y;
   float up=max(0.,n.y);
   float edge=max(abs(p.x)-14.8,abs(p.z)-12.8);
   float outSun=smoothstep(-1.4,1.35,edge);
   float wave=.5+.5*sin(beat*6.28318);
   float sun=max(0.,dot(n,normalize(vec3(-.44,.57,.6))));
   // Only the existing exterior ambient/solar contribution follows the
   // shared daylight clock. Keep lantern, dance, shelf and indoor light intact.
   float exteriorDay=mix(1.,.44+.56*daylight,outSun);
   vec3 L=mix(vec3(.45,.36,.36),vec3(.95,.73,.64),up)*exteriorDay;
   L+=vec3(.8,.57,.38)*(outSun*daylight+.4*sun*exteriorDay)+vec3(.25,.52,.62)*max(0.,-n.x)*.65*exteriorDay;
   L+=vec3(1.25,.68,.31)*spot(vec2(abs(p.x)-12.,mod(p.z+3.1,6.2)-3.1),26.)*max(.15,1.-abs(height-2.)*.18);
   L+=vec3(1.9,.98,.46)*spot(vec2(p.x-12.,height-2.),13.)*(1.-smoothstep(3.8,6.,abs(p.z+.6)));
   L+=vec3(.12,1.2,1.5)*spot(vec2(abs(p.x)-5.,p.z+9.),28.);
   L+=vec3(1.5,.98,.55)*spot(vec2(p.x,(p.z+10.)*.6),47.);
   L+=vec3(1.25,.68,.28)*spot(vec2(abs(p.x)-5.,height-4.7),14.)*smoothstep(7.,11.,abs(p.z));
   float t=time*.55;
   vec2 d=xz+vec2(0.,1.35);
   vec2 a=vec2(cos(t),sin(t));
   float dance=spot(d,34.);
   L+=dance*(vec3(1.,.7,.45)+wave*vec3(.3,.12,.04));
   L+=vec3(.1,1.4,2.)*spot(d-a*3.,7.)+vec3(2.,.43,.12)*spot(d+a*3.,7.);
   float low=(1.-smoothstep(0.,2.,height))*(1.-outSun);
   float occ=texture2D(shade,(xz+vec2(16.,14.))/vec2(40.,28.)).r;
   L*=mix(1.,occ,1.-smoothstep(.07,.73,height));
   L*=1.-.34*low*(1.-up);
   L*=1.-.4*smoothstep(6.,13.,height);
   vec3 h=normalize(e+normalize(vec3(.6,.85,-.32)));
   float sheen=pow(max(0.,dot(n,h)),22.);
   float fres=pow(1.-abs(dot(n,e)),4.);
   vec3 col=base*L+(base+vec3(.075,.05,.03))*(sheen+.36*fres)*(.23+brass*2.1);
   col+=brass*(.045+.35*pow(.5+.5*sin(height*3.6+n.x*5.+p.z*.6),4.))*vec3(1.,.61,.22);
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
   #include <fog_fragment>
 }`;
// Cylinder caps repeat the same center vertex once per radial segment.
// Merge only bit-identical complete position/normal/UV tuples once per
// cached primitive. Preserve index order, winding, groups and all surface
// records; never weld a normal or UV seam. Box UV fitting is not involved.
export function compactTavernCylinder(g){
 const names=['position','normal','uv'],attrs=names.map(k=>g.attributes[k]);
 const bits=attrs.map(a=>new Uint32Array(a.array.buffer,a.array.byteOffset,a.array.length));
 const n=attrs[0].count,found=new Map(),keep=[],remap=new Uint32Array(n);
 for(let i=0;i<n;i++){
  let key='';for(let j=0;j<attrs.length;j++)for(let k=0;k<attrs[j].itemSize;k++)key+=bits[j][i*attrs[j].itemSize+k]+',';
  let dst=found.get(key);if(dst===undefined){dst=keep.length;found.set(key,dst);keep.push(i)}remap[i]=dst;
 }
 if(keep.length===n)return g;
 for(let j=0;j<attrs.length;j++){
  const a=attrs[j],out=new Float32Array(keep.length*a.itemSize),words=new Uint32Array(out.buffer);
  for(let i=0;i<keep.length;i++)for(let k=0;k<a.itemSize;k++)words[i*a.itemSize+k]=bits[j][keep[i]*a.itemSize+k];
  g.setAttribute(names[j],new T.BufferAttribute(out,a.itemSize,a.normalized));
 }
 const index=g.index.array,remapped=new index.constructor(index.length);
 for(let i=0;i<index.length;i++)remapped[i]=remap[index[i]];
 g.setIndex(new T.BufferAttribute(remapped,1));return g;
}
export function joinery(parent,low,albedos=null){
 let seed=11283;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const cache=new Map(),groups=new Map(),loaded=[],clock={value:0},pulse={value:0},daylight={value:1};
 const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,low?6:9,low?4:6);
 const transform=new T.Matrix4(),origin=V(),rot=new T.Quaternion(),euler=new T.Euler(),stretch=V(),nmat=new T.Matrix3(),v=V(),c=new T.Color();
 const cv=document.createElement('canvas');cv.width=low?320:800;cv.height=low?224:560;
 const ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);
 ctx.scale(cv.width/40,cv.height/28);ctx.translate(16,14);
 function shadow(x,z,w,d,a=.69){
  ctx.save();ctx.translate(x,z);ctx.scale(w,d);
  const g=ctx.createRadialGradient(0,0,.01,0,0,1);
  g.addColorStop(0,'rgba(0,0,0,'+a+')');g.addColorStop(.6,'rgba(0,0,0,'+a*.53+')');g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 const shade=new T.CanvasTexture(cv);shade.flipY=false;loaded.push(shade);
 const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);white.needsUpdate=true;
 function stamp(g,x,y,z,w,h,d,ink,mat,q,us=1,vs=1,boxUV=false){
  if(!groups.has(mat))groups.set(mat,{p:[],n:[],t:[],col:[],ix:[]});
  const b=groups.get(mat),at=b.p.length/3,{position,normal,uv}=g.attributes;
  transform.compose(origin.set(x,y,z),q,stretch.set(w,h,d));nmat.getNormalMatrix(transform);
  c.set(ink);
  const board=mat==='wood',o=mat==='dial'?0:rand()*6;
  for(let i=0;i<position.count;i++){
   v.fromBufferAttribute(position,i).applyMatrix4(transform);b.p.push(v.x,v.y,v.z);
   v.fromBufferAttribute(normal,i).applyMatrix3(nmat).normalize();b.n.push(v.x,v.y,v.z);
   let u=uv.getX(i),r=uv.getY(i);
   if(boxUV){
    let a=i<8?d:w,bb=i>=8&&i<16?d:h;
    if(board&&bb>a){[a,bb]=[bb,a];[u,r]=[r,1-u]}
    us=a/3;vs=bb/(board?.53:3);
   }
   b.t.push(u*us+o,r*vs+o);b.col.push(c.r,c.g,c.b);
  }
  if(g.index){for(const i of g.index.array)b.ix.push(i+at)}
  else for(let i=0;i<position.count;i++)b.ix.push(i+at);
 }
 const rotate=(ax,ay,az)=>rot.setFromEuler(euler.set(ax,ay,az,'YXZ'));
 const box=(x,y,z,w,h,d,color,mat='wood',yaw=0,rx=0,rz=0)=>stamp(cube,x,y,z,w,h,d,color,mat,rotate(rx,yaw,rz),1,1,true);
 function cyl(x,y,z,rt,rb,h,color,mat='wood',n=12,rx=0,rz=0){
  const ratio=rt/Math.max(rb,.0001),k='c'+n+':'+ratio;
  if(!cache.has(k))cache.set(k,compactTavernCylinder(new T.CylinderGeometry(ratio,1,1,n)));
  stamp(cache.get(k),x,y,z,rb,h,rb,color,mat,rotate(rx,0,rz),rb*2,h/2);
 }
 function ring(x,y,z,r,t,color,mat='metal',rx=0,ry=0){
  const k='t'+r/t;
  if(!cache.has(k))cache.set(k,new T.TorusGeometry(1,t/r,low?4:5,r>2?72:low?12:20));
  stamp(cache.get(k),x,y,z,r,r,r,color,mat,rotate(rx,ry,0));
 }
 const ball=(x,y,z,w,h,d,color,mat='plain')=>stamp(sphere,x,y,z,w,h,d,color,mat,rotate(0,0,0));
 function beam(a,b,w,h,color,mat='wood'){
  const dir=V(...b).sub(V(...a)),len=dir.length(),mid=V(...a).lerp(V(...b),.5);
  if(len<.0001)return;
  stamp(cube,mid.x,mid.y,mid.z,len,h,w,color,mat,rot.setFromUnitVectors(X,dir.normalize()),1,1,true);
 }
 function mesh(positions,indices,uv,color,mat,us=1,vs=1){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  stamp(g,0,0,0,1,1,1,color,mat,rotate(0,0,0),us,vs);g.dispose();
 }
 function finish(){
  for(const [mat,b] of groups){
   const g=new T.BufferGeometry();
   for(const [attr,f,size] of [['position','p',3],['normal','n',3],['uv','t',2],['color','col',3]])g.setAttribute(attr,new T.Float32BufferAttribute(b[f],size));
   g.setIndex(b.ix);g.computeBoundingSphere();
   let m;
   if(mat==='glow')m=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
   else{
    const tex=mat==='plain'?white:albedos?albedos.get(mat==='dial'?'parquet':mat):mat==='dial'?parquet(low):surface(mat,low);
    if(!tex)throw new Error('Missing tavern albedo '+mat);
    tex.anisotropy=low?1:4;loaded.push(tex);
    m=new T.ShaderMaterial({fog:true,vertexColors:true,side:T.DoubleSide,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),albedo:{value:tex},shade:{value:shade},time:clock,beat:pulse,daylight,brass:{value:mat==='metal'?1:0}},vertexShader:vs,fragmentShader:fs});
   }
   const mesh=new T.Mesh(g,m);mesh.name='Kraken • '+mat;mesh.matrixAutoUpdate=false;parent.add(mesh);
  }
  groups.clear();cube.dispose();sphere.dispose();for(const g of cache.values())g.dispose();cache.clear();
 }
 return {low,box,cyl,ring,ball,beam,mesh,shadow,rand,finish,light(t,b){clock.value=t;pulse.value=b;daylight.value=T.MathUtils.smoothstep(sunElevation(skyPhase()),-.16,.58)},dispose(){for(const t of loaded)t.dispose()}};
}
