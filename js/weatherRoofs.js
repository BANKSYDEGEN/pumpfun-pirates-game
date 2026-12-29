// Render-only weather exclusion volumes. Shared by rain and snow; no geometry, physics, or changes to weather authority.
import { Vector4, Matrix3, DataTexture, RGBAFormat, UnsignedByteType, NearestFilter, ClampToEdgeWrapping, NoColorSpace } from 'three';
import {GILLY_WEATHER_ROOM} from './island/areas/gillySite.js';
export const ROOF_LIMIT=4;
// Skull Cave is too irregular and high for the town's four roof rectangles.
// One small immutable map of its authored floor and ceiling protects the
// particles AND surface film, without shifting those rectangles or town maps.
export function makeCaveWeatherUniforms(){
  return {uPillyRoof:{value:new Vector4()},uCaveEnabled:{value:0},uCaveMap:{value:null},uCaveUV:{value:new Matrix3()},uCaveBaseY:{value:0},
    uFallsUV:{value:new Matrix3()},uCaveLimit:{value:new Vector4(1,1,0,0)},
    uGrottoEnabled:{value:0},uGrottoRoof:{value:new Vector4()},uGrottoBounds:{value:new Vector4()},
    uGillyEnabled:{value:0},uGillyRoof:{value:new Vector4()},uGillyBounds:{value:new Vector4()},
    uFortRoof:{value:new Vector4()},uFortBounds:{value:new Vector4()},uFortWell:{value:new Vector4()},uFortTop:{value:0}};
}
// Interior volume inset from the actual lagoonArt vault's side walls,
// back wall and scalloped mouth. Its top is inside the solid crown,
// not above it, so the exterior rock crown still gathers weather.
export function grottoWeatherVolume(g,worldToFoot){
  if(!g)return null;
  const xmin=g.x0+.42,xmax=g.x1-.42,zmin=g.z0+.15,zmax=g.z1-.345;
  return footWeatherVolume({x:(xmin+xmax)*.5,z:(zmin+zmax)*.5,hw:(xmax-xmin)*.5,hd:(zmax-zmin)*.5,y0:g.y-.105,ceil:g.y+6.90},worldToFoot);
}
export function footWeatherVolume(r,worldToFoot){
  if(!r||typeof worldToFoot!=='function'||r.hw<=0||r.hd<=0)return null;
  const a=worldToFoot(0,0),b=worldToFoot(1,0),c=worldToFoot(0,1);
  const ux=b[0]-a[0],uz=c[0]-a[0];
  if(!Number.isFinite(ux)||!Number.isFinite(uz)||Math.abs(ux*ux+uz*uz-1)>1e-4)return null;
  const fx=r.x-a[0],fz=r.z-a[1];
  const x=fx*ux+fz*(b[1]-a[1]),z=fx*uz+fz*(c[1]-a[1]);
  if(![x,z,r.y0,r.ceil].every(Number.isFinite))return null;
  return {...r,x,z,ux,uz};
}
export function createCaveWeather(FM,worldToFoot){
  const uniforms=makeCaveWeatherUniforms();
  // Cover the four galleries and the square returns separately from the
  // open parade ground. Keep the walk above the roof exposed to weather.
  const pilly=footWeatherVolume({x:-452,z:596,hw:69,hd:36,y0:6.35,ceil:12.6},worldToFoot);
  if(pilly)uniforms.uPillyRoof.value.set(pilly.x,pilly.z,pilly.ux,pilly.uz);
  // Gill's is far from town. A bounded local volume avoids stretching the
  // town surface-shelter atlas and leaves its texel density unchanged.
  const gilly=footWeatherVolume(GILLY_WEATHER_ROOM,worldToFoot);
  if(gilly){
    uniforms.uGillyRoof.value.set(gilly.x,gilly.z,gilly.ux,gilly.uz);
    uniforms.uGillyBounds.value.set(gilly.hw,gilly.hd,gilly.y0,gilly.ceil);
    uniforms.uGillyEnabled.value=1;
  }
  const grotto=grottoWeatherVolume(FM?.GROTTO,worldToFoot);
  if(grotto){
    const {x,z,ux,uz,hw,hd,y0,ceil}=grotto;
    uniforms.uGrottoRoof.value.set(x,z,ux,uz);uniforms.uGrottoBounds.value.set(hw,hd,y0,ceil);
    uniforms.uGrottoEnabled.value=1;
  }
  const gallery=FM?.FORT_GALLERY_COVER;
  if(gallery){
    const {x0,x1,z0,z1,wellX,wellZ0,wellZ1,y0,ceil}=gallery;
    const x=(x0+x1)*.5,z=(z0+z1)*.5;
    const vol=footWeatherVolume({x,z,hw:(x1-x0)*.5,hd:(z1-z0)*.5,y0,ceil},worldToFoot);
    if(vol){
      uniforms.uFortRoof.value.set(vol.x,vol.z,vol.ux,vol.uz);
      uniforms.uFortBounds.value.set(x0-x,x1-x,z0-z,z1-z);
      uniforms.uFortWell.value.set(wellX-x,wellZ0-z,wellZ1-z,y0);
      uniforms.uFortTop.value=ceil;
    }
  }
  if(!FM?.SKULL||!FM.skullWeatherRange||!worldToFoot)return uniforms;
  const {x,y,z}=FM.SKULL,x0=FM.SKULL_DESCENT?-80:-27;
  // Keep ~30 cm texels, including the deep fork. Use the compact atlas
  // on maps without the southern gallery.
  const [z0,sx,sz,w,h]=FM.SKULL_DESCENT?[-288,149,294,497,980]:[-45,38,51,128,170];
  // Pack the northern passage below the old mask. Its 4 channels
  // hold independent half-metre samples (0 = outdoors, 8 steps per metre).
  // The encoded floor is absolute, independent of Skull Peak's height.
  const passage=FM.FALLS_PASSAGE,rows=passage?372:0,width=passage?Math.max(504,w):w;
  const bytes=new Uint8Array(width*(h+rows)*4),enc=v=>Math.max(0,Math.min(65535,Math.round((v+112)*65535/128)));
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const r=FM.skullWeatherRange(x0+(i+.5)*sx/w,z0+(j+.5)*sz/h);
    if(!r)continue;
    const k=(j*width+i)*4,lo=enc(r[0]),hi=enc(r[1]);
    bytes[k]=lo>>8;bytes[k+1]=lo&255;bytes[k+2]=hi>>8;bytes[k+3]=hi&255;
  }
  if(passage){
    // Empty/unsheltered samples also need a visited bit: their packed
    // value is zero and overlapping stamp windows otherwise query them
    // again for every nearby centre-line station. This transient bitset
    // is under 94 KiB and never uploaded to the GPU.
    const seen=new Uint8Array(Math.ceil(width*rows*4/8));
    // Only sample near the centre lines, once per sub-pixel, including
    // the wider octagonal fork. Keep the narrow openings clear of weather.
    const stamp=([px,,pz],radius)=>{
      const cx=Math.floor(2*(passage.origin.x-px+326)),cz=Math.floor(2*(passage.origin.z-pz+560));
      for(let j=Math.max(0,cz-radius);j<Math.min(2*rows,cz+radius+1);j++)
      for(let i=Math.max(0,cx-radius);i<Math.min(2*width,cx+radius+1);i++){
        const k=((h+(j>>1))*width+(i>>1))*4+(j&1)*2+(i&1);
        const bit=(k-h*width*4),chunk=bit>>3,flag=1<<(bit&7);
        if(seen[chunk]&flag)continue;
        seen[chunk]|=flag;
        const X=i*.5-325.75,Z=j*.5-559.75;
        const bed=passage.bed(X,Z);
        if(bed!=null)bytes[k]=Math.round(bed*8)+1;
      }
    };
    for(const path of Object.values(passage.routes))for(const p of path)stamp(p,10);
    stamp(passage.hub,9);
    if(passage.hall)stamp([0,0,-14],30);
  }
  const map=new DataTexture(bytes,width,h+rows,RGBAFormat,UnsignedByteType);
  map.name='skull_cave_weather';map.colorSpace=NoColorSpace;
  map.magFilter=map.minFilter=NearestFilter;map.wrapS=map.wrapT=ClampToEdgeWrapping;
  map.flipY=false;map.generateMipmaps=false;map.needsUpdate=true;
  const a=worldToFoot(0,0),b=worldToFoot(1,0),c=worldToFoot(0,1);
  uniforms.uCaveUV.value.set((a[0]-b[0])/sx,(a[0]-c[0])/sx,(x-a[0]-x0)/sx,
    (a[1]-b[1])/sz,(a[1]-c[1])/sz,(z-a[1]-z0)/sz,0,0,1);
  if(passage){
    uniforms.uFallsUV.value.set(b[0]-a[0],c[0]-a[0],a[0]+326,b[1]-a[1],c[1]-a[1],a[1]+560,0,0,1);
    const u=w/width,v=h/(h+rows);
    uniforms.uCaveLimit.value.set(u,v,1/width,1/rows);
    uniforms.uCaveUV.value.premultiply(new Matrix3().set(u,0,0,0,v,0,0,0,1));
  }
  uniforms.uCaveMap.value=map;uniforms.uCaveBaseY.value=y;uniforms.uCaveEnabled.value=1;
  return uniforms;
}
export const caveWeatherGLSL=`
uniform int uCaveEnabled;
uniform sampler2D uCaveMap;
uniform mat3 uCaveUV,uFallsUV;
uniform vec4 uCaveLimit;
uniform float uCaveBaseY;
uniform int uGrottoEnabled;
uniform vec4 uGrottoRoof,uGrottoBounds;
uniform int uGillyEnabled;
uniform vec4 uGillyRoof,uGillyBounds;
uniform vec4 uPillyRoof,uFortRoof,uFortBounds,uFortWell;
uniform float uFortTop;
bool insidePillyGalleryWeather(vec3 p){
  if(p.y<6.35||p.y>=12.6)return false;
  vec2 d=p.xz-uPillyRoof.xy;
  if(dot(d,d)>6080.)return false;
  vec2 q=abs(vec2(dot(d,uPillyRoof.zw),dot(d,vec2(-uPillyRoof.w,uPillyRoof.z))));
  return (q.x<53.0&&q.y>28.0&&q.y<34.0)||(q.x>61.0&&q.x<67.0&&q.y<20.0)
    ||(q.x>=53.0&&q.x<69.0&&q.y>=20.0&&q.y<36.0);
}
bool insideFortGalleryWeather(vec3 p){
  if(p.y<uFortWell.w||p.y>=uFortTop)return false;
  vec2 d=p.xz-uFortRoof.xy;
  if(any(greaterThan(abs(d),vec2(8.0))))return false;
  vec2 q=vec2(dot(d,uFortRoof.zw),dot(d,vec2(-uFortRoof.w,uFortRoof.z)));
  return all(greaterThan(q,uFortBounds.xz))&&all(lessThan(q,uFortBounds.yw))
     && !(q.x<uFortWell.x && q.y>uFortWell.y && q.y<uFortWell.z);
}
bool insideStaticWeatherBox(vec3 p,vec4 r,vec4 b){
  if(p.y<b.z||p.y>b.w)return false;
  vec2 q=p.xz-r.xy;
  if(any(greaterThan(abs(q),vec2(16.0))))return false;
  return abs(dot(q,r.zw))<b.x && abs(dot(q,vec2(-r.w,r.z)))<b.y;
}
bool insideGrottoWeather(vec3 p){
  return uGrottoEnabled!=0 && insideStaticWeatherBox(p,uGrottoRoof,uGrottoBounds);
}
float caveUnpack(vec2 v){return dot(floor(v*255.0+.5),vec2(256.0,1.0))*128.0/65535.0-112.0;}
bool insideCaveWeather(vec3 p){
  if(insideGrottoWeather(p)||insideFortGalleryWeather(p)||insidePillyGalleryWeather(p))return true;
  if(uGillyEnabled!=0&&insideStaticWeatherBox(p,uGillyRoof,uGillyBounds))return true;
  if(uCaveEnabled==0)return false;
  if(uCaveLimit.w>0.0&&p.y>2.5&&p.y<32.0){
    vec2 q=(uFallsUV*vec3(p.xz,1.0)).xy;
    if(all(greaterThanEqual(q,vec2(0.)))&&all(lessThan(q,vec2(504.,372.)))){
      vec2 st=(floor(q)+.5)*uCaveLimit.zw;
      st.y=mix(uCaveLimit.y,1.,st.y);
      vec4 floors=texture2D(uCaveMap,st);
      vec2 ab=fract(q.y)<.5?floors.rg:floors.ba;
      float code=fract(q.x)<.5?ab.x:ab.y;
      float floorY=(floor(code*255.+.5)-1.)*.125;
      float roof=q.y>345.?11.5:5.35;
      return code>0.&&p.y>=floorY-.55&&p.y<=floorY+roof;
    }
  }
  // The deep floor reaches roughly -106 m below the skull.
  float y=p.y-uCaveBaseY;
  if(y< -112.0||y>16.0)return false;
  vec2 uv=(uCaveUV*vec3(p.xz,1.0)).xy;
  if(any(lessThan(uv,vec2(0.0)))||any(greaterThanEqual(uv,uCaveLimit.xy)))return false;
  vec4 r=texture2D(uCaveMap,uv);
  float lo=caveUnpack(r.rg),hi=caveUnpack(r.ba);
  return hi>lo+.01&&y>=lo&&y<=hi;
}`;

export const privateRoomWeather=(harbor,house,hull)=>!!(harbor&&(house?.inHouse||hull?.inHull));
export const roofGLSL=`
uniform int uRoofCount;
uniform vec4 uRoofFrame[${ROOF_LIMIT}];
uniform vec4 uRoofBound[${ROOF_LIMIT}];
${caveWeatherGLSL}
bool underRoof(vec3 p){
  if(insideCaveWeather(p))return true;
  for(int i=0;i<${ROOF_LIMIT};i++){
    if(i>=uRoofCount)break;
    vec4 b=uRoofBound[i];
    if(p.y<b.z||p.y>b.w)continue;
    vec4 r=uRoofFrame[i];
    vec2 q=p.xz-r.xy;
    if(abs(dot(q,r.zw))<b.x&&abs(dot(q,vec2(-r.w,r.z)))<b.y)return true;
  }
  return false;
}`;
export function makeRoofUniforms(){
 return {...makeCaveWeatherUniforms(),uRoofCount:{value:0},uRoofFrame:{value:Array.from({length:ROOF_LIMIT},()=>new Vector4())},
   uRoofBound:{value:Array.from({length:ROOF_LIMIT},()=>new Vector4())}};
}
export function makeRoofSelection(){
 return {len:0,rooms:new Array(ROOF_LIMIT),dist:new Float32Array(ROOF_LIMIT)};
}
export function nearbyRoofs(ha,rooms,out){
 out.len=0;if(!ha)return out;
 for(const r of rooms){
   const dx=ha.x-r.x,dz=ha.z-r.z,dy=Math.max(0,ha.y-r.ceil,r.y0-ha.y);
   if(Math.abs(dx)>r.hw+r.hd+22||Math.abs(dz)>r.hw+r.hd+22||dy>16)continue;
   const u=Math.max(0,Math.abs(dx*r.ux+dz*r.uz)-r.hw),v=Math.max(0,Math.abs(-dx*r.uz+dz*r.ux)-r.hd),d=u*u+v*v+dy*dy*2;
   if(d>22**2)continue;
   let j=out.len;
   while(j>0&&d<out.dist[j-1])j--;
   if(j>=ROOF_LIMIT)continue;
   for(let i=Math.min(out.len,ROOF_LIMIT-1);i>j;i--){out.dist[i]=out.dist[i-1];out.rooms[i]=out.rooms[i-1];}
   out.dist[j]=d;out.rooms[j]=r;out.len=Math.min(out.len+1,ROOF_LIMIT);
 }
 return out;
}
export function writeRoofs(uniforms,selection){
 const n=selection?.len||0;
 uniforms.uRoofCount.value=n;
 const cave=selection?.caveWeather;
 for(const k of ['uCaveEnabled','uCaveMap','uCaveUV','uCaveBaseY','uFallsUV','uCaveLimit','uGrottoEnabled','uGrottoRoof','uGrottoBounds','uGillyEnabled','uGillyRoof','uGillyBounds','uPillyRoof','uFortRoof','uFortBounds','uFortWell','uFortTop'])
   if(uniforms[k]){if(cave?.[k])uniforms[k].value=cave[k].value;else if(k==='uCaveEnabled'||k==='uGrottoEnabled'||k==='uGillyEnabled'||k==='uFortTop')uniforms[k].value=0;}
 for(let i=0;i<n;i++){
  const r=selection.rooms[i];uniforms.uRoofFrame.value[i].set(r.x,r.z,r.ux,r.uz);
  uniforms.uRoofBound.value[i].set(r.hw,r.hd,r.y0,r.ceil);
 }
}
