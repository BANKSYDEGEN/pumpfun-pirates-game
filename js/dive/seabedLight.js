// One frame-scoped optical state for all underwater terrain, including the
// open ocean beyond authored meshes. Surface rendering is unchanged.
import * as T from 'three';
export const seabedUniforms = {
  uDiveParams:{value:new T.Vector4()}, // immersion, surface Y, direct sunlight, time
  uDiveSlope:{value:new T.Vector2()},  // refracted horizontal drift per metre of depth
};
export function seabedSun(sky,sun){
  const u=sky?.material?.uniforms,dir=u?.uSunDir?.value;
  const day=Math.max(0,Math.min(1,u?.uSunVis?.value ?? (sun?.intensity||0)/1.6));
  // Snell's law, air -> water. The horizontal component cannot get arbitrarily
  // steep at low sun; this also keeps floor caustics and the light beams aligned.
  const x=(dir?.x??.45)/1.333,z=(dir?.z??.25)/1.333;
  const y=Math.sqrt(Math.max(.23,1-x*x-z*z));
  return {day,sx:x/y,sz:z/y};
}
export function beginSeabedLight(surface,amount,day,clock,sx,sz){
  seabedUniforms.uDiveParams.value.set(amount,surface,day,clock);
  seabedUniforms.uDiveSlope.value.set(sx,sz);
}
export function endSeabedLight(){seabedUniforms.uDiveParams.value.set(0,0,0,0);seabedUniforms.uDiveSlope.value.set(0,0);}
export const DIVE_FLOOR_VERTEX = 'varying vec3 vDiveWorld;\n';
export const DIVE_FLOOR_ASSIGN = 'vDiveWorld = (modelMatrix * vec4(position, 1.0)).xyz;\n';
export const DIVE_FLOOR_DECL = `
uniform vec4 uDiveParams;
uniform vec2 uDiveSlope;
varying vec3 vDiveWorld;
// Same three-wave pool network used by the Drowned Atlas treasure sites.
// Two counter-drifting scales on desktop, a single layer on Low.
float divePool(vec2 uv,float t){
  vec2 p=uv+.105*sin(uv.yx*3.15+t*.37+sin(uv*.86+t*.7));
  p+=sin(p.yx*1.64+t*.84)*.24+.11*cos(p.yx*2.8-t*.96);
  vec3 b=vec3(p.x,.51*p.x+.866*p.y,.51*p.x-.866*p.y);
  vec3 v=sin(3.15*b+vec3(.65,-.93,.52)*t);
  float w=abs(dot(v,vec3(.55))+.23);
  return .95*exp(-18.*w)+.29*exp(-3.7*w);
}
`;
export function diveFloorLight(low){return `
if(isM == 13 && uDiveParams.x > .01){
  float sd=uDiveParams.y-vDiveWorld.y;
  if(sd>.06 && sd<40.){
    float dist=length(vViewPosition);
    float up=smoothstep(.03,.68,vON.y);
    float mask=uDiveParams.x*uDiveParams.z*exp(-.034*sd)
      *smoothstep(.06,.65,sd)*(1.-smoothstep(25.,40.,sd))*(1.-smoothstep(22.,48.,dist));
    if(mask>.002){
      vec2 q=vDiveWorld.xz+uDiveSlope*sd;
      float t=uDiveParams.w;
      float web=divePool(q*.91+vec2(.12,-.084)*t,t);
      ${low?'':'web+=.39*divePool(q*1.81+.056*t,t);'}
      float aa=1.-smoothstep(.22,.95,length(fwidth(q)));
      web=mix(.10,web,aa);
      // Keep the existing material grain and geometry: sunlight is additive
      // only, so neither the dry ground nor the painted seabed is replaced.
      vec3 base=mix(vec3(.25),diffuseColor.rgb,.62);
      outgoingLight+=mask*(vec3(.10,.24,.24)*(.35+.65*up)
        +vec3(.75,1.28,1.23)*base*web*(.18+.82*up)*1.9);
    }
  }
}
`;}
/**
 * Missing terrain chunks are intentionally skipped by the surface renderer.
 * Draw an underwater-only, bounded mesh over those cells (or beyond the grid),
 * sampled from exactly the existing collision height H. One mesh, one draw.
 * All authored terrain stays the original rendering/physics source.
 */
export function openSeabedGeometry(FM,existing,x,z,low=false){
  const {X0,Z0,G,NX,NZ,CH}=FM.TERRAIN,step=G*(low?2:1),radius=96, snap=32;
  const cx=X0+Math.floor((x-X0)/snap)*snap,cz=Z0+Math.floor((z-Z0)/snap)*snap;
  const x0=cx-radius,z0=cz-radius,n=Math.ceil(radius*2/step),stride=n+1;
  const p=[],cr=[],ids=[],norm=[],indices=[];
  const missing=(wx,wz)=>{
    const i=(wx-X0)/G,j=(wz-Z0)/G;
    return i<0||j<0||i>=NX||j>=NZ||!existing.has(Math.floor(i/CH)+','+Math.floor(j/CH));
  };
  // If no gaps are visible, no buffers or draw at all.
  let gaps=false;
  for(let j=0;j<n&&!gaps;j++)for(let i=0;i<n;i++)if(missing(x0+(i+.5)*step,z0+(j+.5)*step)){gaps=true;break;}
  if(!gaps)return null;
  const active=new Uint8Array(stride*stride);
  const color=new Float32Array(active.length*3),w0=new Float32Array(active.length*4),w1=new Float32Array(active.length*4);
  const weights=new Float32Array(8),pigment=[0,0,0];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const wx=x0+i*step,wz=z0+j*step,h=FM.H(wx,wz);
    p.push(wx,h-.018,wz);
    cr.push(0,0);ids.push(13);
    const dx=FM.H(wx-step,wz)-FM.H(wx+step,wz),dz=FM.H(wx,wz-step)-FM.H(wx,wz+step);
    const l=Math.hypot(dx,2*step,dz)||1;norm.push(dx/l,2*step/l,dz/l);
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    if(!missing(x0+(i+.5)*step,z0+(j+.5)*step))continue;
    const a=j*stride+i,b=a+1,c=a+stride,d=c+1;
    if(Math.max(p[a*3+1],p[b*3+1],p[c*3+1],p[d*3+1])>-.06)continue;
    indices.push(a,c,b,b,c,d);
    active[a]=active[b]=active[c]=active[d]=1;
  }
  if(!indices.length)return null;
  // The same strata and pigment on both sides of an authored chunk edge.
  // Sample only vertices referenced by the missing area, not the entire
  // square around the swimmer (most vertices can be unused near a seam).
  const sampled=!!FM.sampleSeabedPaint;
  if(!sampled){weights[0]=.90;weights[1]=.10;pigment[0]=.33;pigment[1]=.51;pigment[2]=.50;}
  for(let i=0;i<active.length;i++)if(active[i]){
    const j=i*3,k=i*4;
    if(sampled)FM.sampleSeabedPaint(p[j],p[j+2],p[j+1]+.018,weights,pigment);
    color.set(pigment,j);
    for(let a=0;a<4;a++){w0[k+a]=weights[a];w1[k+a]=weights[a+4];}
  }
  const g=new T.BufferGeometry();
  for(const [name,array,size] of [['position',p,3],['normal',norm,3],['color',color,3],['aMat',ids,1],['aW0',w0,4],['aW1',w1,4],['aCrimson',cr,2]])g.setAttribute(name,ArrayBuffer.isView(array)?new T.BufferAttribute(array,size):new T.Float32BufferAttribute(array,size));
  g.setIndex(indices);g.computeBoundingSphere();return g;
}
export function createOpenSeabed(FM,root,low){
  const chunks=root.children.filter(o=>/^chunk_\d+_\d+$/.test(o.name));
  if(!chunks.length)return ()=>null;
  const existing=new Set(chunks.map(o=>o.name.slice(6).replace('_',',')));
  const mat=chunks[0].material;let mesh=null,key='';
  return (x,z)=>{
    const {X0,Z0,rev}=FM.TERRAIN,k=Math.floor((x-X0)/32)+','+Math.floor((z-Z0)/32)+','+rev;
    if(key===k)return mesh?.geometry.index?.count?mesh:null;
    key=k;
    const g=openSeabedGeometry(FM,existing,x,z,low);
    if(mesh){mesh.geometry.dispose();mesh.geometry=g||new T.BufferGeometry();mesh.visible=false;}
    else if(g){mesh=new T.Mesh(g,mat);mesh.name='open_seabed_underwater_only';mesh.visible=false;mesh.castShadow=mesh.receiveShadow=false;root.add(mesh);}
    return g?mesh:null;
  };
}
