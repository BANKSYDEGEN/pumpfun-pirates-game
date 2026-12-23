// Isolate existing rigged player arm surfaces in bind space. The view never
// changes the world mesh, shared atlas, its skeleton, or the active wardrobe.
import * as T from 'three';

const cache=new WeakMap();
const smooth=T.MathUtils.smoothstep;
const kinds={open:0,plain:.38,stride:.53,gun:.66,rim:.70};
const C=(a,b,t)=>a+(b-a)*t;
const key=name=>name.replace(/\W/g,'').toLowerCase();
function weight(j,w,i,a,b){
  let f=0;
  for(let k=0;k<4;k++){const v=j.getComponent(i,k);if(v===a||v===b)f+=w.getComponent(i,k);}
  return f;
}
function slice(verts,plane,dir){
  const out=[];
  for(let i=0;i<verts.length;i++){
    const a=verts[i],b=verts[(i+1)%verts.length];
    const inside=dir*(a[0]-plane)>=0,next=dir*(b[0]-plane)>=0;
    if(inside)out.push(a);
    if(inside!==next){
      const t=(plane-a[0])/(b[0]-a[0]);
      out.push(a.map((v,k)=>C(v,b[k],t)));
    }
  }
  return out;
}
function part(mesh,side,female){
  const geo=mesh.geometry,a=geo.attributes,ind=geo.userData.baseIndex||geo.index;
  const {position:p,normal:n,uv,skinIndex:j,skinWeight:w,color:c,_tint:tag}=a;
  if(!p||!n||!j||!w||!ind)return null;
  const suffix=side<0?'l':'r',bones=mesh.skeleton?.bones??[];
  const lower=bones.findIndex(b=>key(b.name)==='forearm'+suffix);
  const upper=bones.findIndex(b=>key(b.name)==='upperarm'+suffix);
  if(lower<0||upper<0)return null;
  const flags=new Uint8Array(p.count),xSign=-side;
  const cuff=geo.userData.boneWrists?.[suffix];
  const low=female?.156:.171,wrist=cuff?Math.abs(cuff.x):(female?.385:.354);
  let tip=0;
  for(let i=0;i<p.count;i++){
    const x=xSign*p.getX(i),y=p.getY(i);
    if(x<low-.06||y<(female?.55:.525)||y>(female?.91:.875)||weight(j,w,i,lower,upper)<.36)continue;
    flags[i]=1;tip=Math.max(tip,x);
  }
  if(tip<wrist+.055||tip>wrist+.31)return null;
  const y0=cuff?.y??(female?.785:.715),z0=cuff?.z??(female?-.012:.007);
  const handScale=Math.min(1.30,.148/(tip-wrist)),crossScale=female?.98:.88;
  const skinMat=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;
  const nativeMap=skinMat?.map||null, coloured=!nativeMap&&!!c;
  const sample=new Map();
  function vertex(i){
    let r=sample.get(i);if(r)return r;
    const x=xSign*p.getX(i);
    const fixed=coloured?1:0;
    const visibility=geo.attributes._s9?.getX(i);
    const bone=visibility!=null ? .60+.40*visibility : 1;
    const amount=tag?+(Math.abs(tag.getX(i))<.11):1;
    r=[x,(p.getY(i)-y0)*crossScale,(p.getZ(i)-z0)*side*-crossScale,
      n.getX(i)*xSign,n.getY(i),n.getZ(i)*side*-1,
      uv?.getX(i)||0,uv?.getY(i)||0, fixed?c.getX(i):bone,fixed?c.getY(i):bone,fixed?c.getZ(i):bone,amount];
    sample.set(i,r);return r;
  }
  const faces={arm:[],hand:[]};
  for(let i=0;i<ind.count;i+=3){
    const x=ind.getX(i),y=ind.getX(i+1),z=ind.getX(i+2);
    if(!flags[x]||!flags[y]||!flags[z])continue;
    const v=[vertex(x),vertex(y),vertex(z)];
    const arm=slice(slice(v,low,1),wrist+.017,-1),hand=slice(v,wrist-.012,1);
    for(let k=1;k<arm.length-1;k++)faces.arm.push(arm[0],arm[k],arm[k+1]);
    for(let k=1;k<hand.length-1;k++)faces.hand.push(hand[0],hand[k],hand[k+1]);
  }
  const rgb=[],tone=[],norm=[],p0=[],tex=[],mask=[],bind=[];
  function geometry(vertices,hand,flex){
    rgb.length=tone.length=norm.length=p0.length=tex.length=mask.length=bind.length=0;
    const role=[],index=[],seen=new Map();
    for(const v of vertices){
      if(seen.has(v)){index.push(seen.get(v));continue;}
      const i=p0.length/3;index.push(i);seen.set(v,i);
      let [a,y,x,nz,ny,nx,u,vv,r,g,b,tint]=v;
      bind.push(a*xSign,y/crossScale+y0,-side*x/crossScale+z0);
      const distance=wrist-a, span=wrist-low;
      const t=Math.max(0,distance/span),tail=hand?0:.61-span*handScale;
      // Match the hand's longitudinal scale at the cuff. Put extra
      // reach farther toward the elbow, not in a visible seam at the wrist.
      const axial=handScale+tail*(4.8*t-4.2*t*t)/span;
      let z=distance*handScale+tail*t*t*(2.4-1.4*t);
      // Curl the real distal fingers under the palm; the wrist and thumb
      // root stay invariant across grips and retain their complete texture.
      const f=hand?flex*smooth(-z,.023,.140):0;
      if(f>0){
        const cos=Math.cos(f),sin=Math.sin(f),l=z+.028;
        z=l*cos-y*sin-.028;y=y*cos+l*sin;
        const q=ny;ny=q*cos-nz*sin;nz=nz*cos+q*sin;
      }
      const mag=Math.hypot(nx,ny,nz/axial)||1;
      p0.push(x,y,z);norm.push(nx/mag,ny/mag,-nz/axial/mag);
      rgb.push(r,g,b);tex.push(u,vv);mask.push(nativeMap?1:0,tint);
      tone.push(1);role.push(255);
    }
    const out=new T.BufferGeometry();
    out.setAttribute('position',new T.Float32BufferAttribute(p0,3));
    out.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    out.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    out.setAttribute('aNativeUv',new T.Float32BufferAttribute(tex,2));
    out.setAttribute('aNativeMask',new T.Float32BufferAttribute(mask,2));
    out.setAttribute('aNativeBind',new T.Float32BufferAttribute(bind,3));
    out.setIndex(index);
    out.userData.roles=Uint8Array.from(role);out.userData.tones=Float32Array.from(tone);
    out.userData.sourceArm=true;out.name='Atlas arm / '+mesh.name;
    return out;
  }
  if(faces.hand.length<90||faces.arm.length<90||faces.hand.length+faces.arm.length>9000)return null;
  const out={source:mesh,map:nativeMap,bare:geometry(faces.arm,false,0)};
  for(const [name,flex] of Object.entries(kinds))out[name]=geometry(faces.hand,true,flex);
  // The two grip poses use the same source triangles, UVs and wrist.
  // Arc the distal hand around the rim. Extend it again between grips.
  const hand=out.rim,raw=out.open.attributes.position,grip=hand.attributes.position;
  for(let i=0;i<grip.count;i++){
    const d=-raw.getZ(i),y=raw.getY(i),k=smooth(d,.004,.138);
    // The palm rises over the aft bevel, then the tips turn down across
    // the front lip. Keep the native wrist and thumb root in place.
    const a=.90-2.18*k;
    const lift=.071*smooth(d,.002,.091)-.054*smooth(d,.105,.154);
    const reach=.90*d+.012*smooth(d,.083,.148);
    const x=raw.getX(i);
    let yy=lift+y*Math.cos(a), zz=-reach+y*Math.sin(a)*smooth(d,0,.035);
    // Match the pose's fixed wrist offset and neutral pitch in the rim frame.
    // Let the soft grip meet the wood without skin showing through the brass.
    const c=Math.cos(.10),s=Math.sin(.10);
    let dy=yy*c-zz*s-.009,dz=yy*s+zz*c+.064+.022*1.35;
    const r=.419*1.35,inner=.39*1.35,outer=.45*1.35;
    const at=Math.hypot(x,r+dy),back=.026*1.35;
    const bevel=(Math.max(0,Math.abs(dz)-.018*1.35))*.93;
    const hi=outer-bevel,lo=inner+bevel;
    if(at>lo&&at<hi&&Math.abs(dz)<back){
      const inGap=at-lo,outGap=hi-at, face=back-Math.abs(dz);
      if(face<Math.min(inGap,outGap))dz=Math.sign(dz||1)*(back+.0015);
      else{
        const fit=outGap<=inGap?hi+.0015:lo-.0015;
        dy=Math.sqrt(Math.max(0,fit*fit-x*x))-r;
      }
      const dy0=dy+.009,dz0=dz-.064-.022*1.35;
      yy=dy0*c+dz0*s;zz=-dy0*s+dz0*c;
    }
    grip.setXYZ(i,x,yy,zz);
  }
  hand.computeVertexNormals();
  hand.morphAttributes.position=[raw];hand.morphAttributes.normal=[out.open.attributes.normal];
  return out;
}
export function nativeViewArms(mesh,side,female){
  if(!mesh?.isSkinnedMesh)return null;
  let pair=cache.get(mesh.geometry);
  if(!pair){pair=[];cache.set(mesh.geometry,pair);}
  const i=side<0?0:1;
  if(pair[i]===undefined)pair[i]=part(mesh,side,female);
  return pair[i];
}
// Exact already-equipped item geometry/material, refitted by a rigid change
// of axes and scale. No model is drawn when its matching item hasn't arrived.
const hooks=new WeakMap();
export function nativeViewHook(obj,side,female){
  if(!obj?.isSkinnedMesh||!obj.geometry?.getAttribute('position'))return null;
  const src=obj.geometry;
  if(hooks.has(src))return hooks.get(src);
  const out=src.clone(),p=out.getAttribute('position'),n=out.getAttribute('normal');
  const xSign=-side;
  let lo=Infinity,hi=-Infinity;
  for(let i=0;i<p.count;i++){const x=p.getX(i)*xSign;lo=Math.min(lo,x);hi=Math.max(hi,x);}
  if(hi-lo<.035||hi-lo>.45||lo<.12||hi>.73){out.dispose();hooks.set(src,null);return null;}
  // Centre the cuff on its own proximal cross-section, not the old generic
  // hand centroid. Left/right and male/female assets have different bind offsets.
  let y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;
  for(let i=0;i<p.count;i++){
    if(xSign*p.getX(i)>lo+.027)continue;
    const y=p.getY(i),z=p.getZ(i);y0=Math.min(y,y0);y1=Math.max(y,y1);z0=Math.min(z,z0);z1=Math.max(z,z1);
  }
  const center=(y0+y1)*.5,depth=(z0+z1)*.5;
  const cup=.022, bx=(z1-z0)*.5,by=(y1-y0)*.5;
  let px=0,py=0,c=0;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    p.setXYZ(i,-side*(z-depth),y-center,cup-(x*xSign-lo));
    if(xSign*x>=hi-.019){px+=p.getX(i);py+=p.getY(i);c++;}
    if(n)n.setXYZ(i,-side*n.getZ(i),n.getY(i),side*n.getX(i));
  }
  out.deleteAttribute('skinIndex');out.deleteAttribute('skinWeight');
  out.computeBoundingSphere();out.userData={...src.userData,sourceHook:true};out.name=obj.name;
  // The bend opens toward the wrist, just inboard of the tip. Capture it
  // once from the real silhouette so both hand models cradle at the same point.
  out.userData.hookFit={cup,bx,by,aperture:new T.Vector3(px/Math.max(1,c)*.76,py/Math.max(1,c)*.76,cup-(hi-lo)+.025)};
  hooks.set(src,out);return out;
}
export function viewArmAtlas(mesh){
  const source=Array.isArray(mesh?.material)?mesh.material[0]:mesh?.material;
  // Vertex colors on Costume meshes are their real original material, not a skin dye.
  const map=source?.map;
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.79,side:T.DoubleSide});
  const uniforms={armAtlas:{value:map||null},armDye:{value:new T.Color()},armDyeOn:{value:0}};
  m.userData.armUniforms=uniforms;
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader='attribute vec2 aNativeUv; attribute vec2 aNativeMask; varying vec2 vNativeUv; varying vec2 vNativeMask; varying vec3 vHandGrain;\n'+
      s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vNativeUv=aNativeUv;vNativeMask=aNativeMask;vHandGrain=position;');
    s.fragmentShader='uniform sampler2D armAtlas; uniform vec3 armDye; uniform float armDyeOn; varying vec2 vNativeUv; varying vec2 vNativeMask; varying vec3 vHandGrain;\n'+
      s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      ${map?`vec3 paint=texture2D(armAtlas,vNativeUv).rgb;
        float gray=dot(paint,vec3(.2126,.7152,.0722))/.43;
        paint=mix(paint,armDye*gray,armDyeOn*vNativeMask.y);
        diffuseColor.rgb*=mix(vec3(1.),paint,vNativeMask.x);`:''}
      float handDetail=1.-smoothstep(.0014,.0055,length(fwidth(vHandGrain)));
      vec2 threads=vec2(vHandGrain.z+.4*vHandGrain.y,vHandGrain.x-.4*vHandGrain.y);
      float fibers=sin(780.*threads.x)*sin(680.*threads.y);
      float folds=sin(141.*threads.y+2.2*sin(42.*threads.x));
      float fabric=1.-vNativeMask.x;
      diffuseColor.rgb*=1.+handDetail*mix(.018*fibers,.046*fibers+.027*folds,fabric);`);
  };
  m.customProgramCacheKey=()=>map?'real-arm-atlas-twill':'real-arm-colour-twill';
  return m;
}
