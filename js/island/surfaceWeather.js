import * as THREE from 'three';
import { caveWeatherGLSL, makeCaveWeatherUniforms } from '../weatherRoofs.js';

const unit=v=>Math.min(1,Math.max(0,v));
const settle=(v,to,dt,rate)=>to+(v-to)*Math.exp(-dt*rate);

export function weatherFilmStep(wet,snow,seconds,rain,winter){
  const dt=Number.isFinite(seconds)?Math.min(.25,Math.max(0,seconds)):0;
  const snowfall=winter===true, raining=!snowfall&&rain>.02;
  const ns=settle(snow,+snowfall,dt,snowfall?.155:raining?.084:.045);
  const melt=snowfall?0:unit(ns*.67);
  const target=raining?Math.max(melt,Math.min(.94,.50+rain*1.20)):melt;
  const nw=settle(wet,target,dt,raining?.68:snowfall?.25:.083);
  return [nw<.0005?0:nw,ns<.0005?0:ns];
}

function dataTexture(bytes,w,h){
  const t=new THREE.DataTexture(bytes,w,h,THREE.RGBAFormat,THREE.UnsignedByteType);
  t.minFilter=t.magFilter=THREE.NearestFilter;
  t.generateMipmaps=false;
  t.needsUpdate=true;
  return t;
}

// Sample the same inland-water query already used by swimming. Sea uses
// its existing datum; this small map preserves rivers, lake and cove.
function inlandMask(FM,worldToFoot){
  const size=192, bytes=new Uint8Array(size*size*4);
  const texture={value:dataTexture(new Uint8Array(4),1,1)}, bounds={value:new THREE.Matrix3().set(0,0,-2,0,0,-2,0,0,1)};
  const path=FM.MAP_PATHS?.(), lake=path?.lake, co=FM.CO;
  const pts=[...(path?.river||[])];
  if(lake)pts.push([lake.x-lake.r-8,lake.z-lake.r-8],[lake.x+lake.r+8,lake.z+lake.r+8]);
  if(co?.SWIM_COVE&&co?.t2w){
    const q=co.SWIM_COVE;for(const dx of [-q.ax-8,q.ax+8])for(const dz of [-q.az-8,q.az+8])pts.push(co.t2w(q.lx+dx,q.lz+dz));
  }
  const u=pts.map(p=>p[0]),v=pts.map(p=>p[1]);
  const minX=Math.min(...u)-16,minZ=Math.min(...v)-16;
  const sx=Math.max(...u)-minX+16,sz=Math.max(...v)-minZ+16;
  const a=worldToFoot(0,0),b=worldToFoot(1,0),c=worldToFoot(0,1);
  let row=0,revision=NaN,map=null;
  return {uniforms:{uWxWater:texture,uWxWaterUV:bounds},tick(){
    if(!pts.length||!FM.waterAt)return;
    const rev=FM.TERRAIN?.rev??0;
    if(rev!==revision){revision=rev;row=0;}
    if(row>=size)return;
    const out={};
    // Stagger CPU work; upload once after the last batch.
    for(let j=row;j<Math.min(size,row+8);j++)for(let i=0;i<size;i++){
      const x=minX+(i+.5)*sx/size,z=minZ+(j+.5)*sz/size,y=FM.waterAt(x,z,out);
      const p=4*(j*size+i);
      if(Number.isFinite(y)&&out.k!=='sea'){
        const h=Math.round(65535*unit((y+8)/48));bytes[p]=h>>8;bytes[p+1]=h&255;bytes[p+2]=255;
      }else bytes[p]=bytes[p+1]=bytes[p+2]=0;
    }
    row=Math.min(size,row+8);
    if(row===size){
      map ||= dataTexture(bytes,size,size);map.needsUpdate=true;
      texture.value=map;
      bounds.value.set((b[0]-a[0])/sx,(c[0]-a[0])/sx,(a[0]-minX)/sx,(b[1]-a[1])/sz,(c[1]-a[1])/sz,(a[1]-minZ)/sz,0,0,1);
    }
  }};
}

const VARY='\nvarying vec3 vWxPoint; varying float vWxUp;\n';
const VERT=`
#include <project_vertex>
vec4 wxVertex=vec4(transformed,1.0);
#ifdef USE_INSTANCING
  wxVertex=instanceMatrix*wxVertex;
#endif
vWxPoint=(modelMatrix*wxVertex).xyz;
vWxUp=inverseTransformDirection(transformedNormal,viewMatrix).y;
`;
const DECL=`
uniform vec2 uWxFilm;
uniform sampler2D uSurfaceShelter, uWxWater;
uniform vec4 uSurfaceShelterBounds;
uniform mat3 uWxWaterUV;
${caveWeatherGLSL}
bool wxInBounds(vec2 uv){return all(greaterThan(uv,vec2(0.0)))&&all(lessThan(uv,vec2(1.0)));}
float wxUnpack(vec2 v){return dot(floor(v*255.0+0.5),vec2(256.0,1.0))/65535.0;}
float wxExposure(vec3 w){
  if(w.y<0.23||insideCaveWeather(w))return 0.0;
  vec2 uv=(w.xz-uSurfaceShelterBounds.xy)*uSurfaceShelterBounds.zw;
  if(wxInBounds(uv)){
    vec4 box=texture2D(uSurfaceShelter,uv);
    float lo=wxUnpack(box.rg)*128.0-32.0, hi=wxUnpack(box.ba)*128.0-32.0;
    if(hi-lo>.01&&w.y>=lo-.42&&w.y<hi-.04)return 0.0;
  }
  vec2 inland=(uWxWaterUV*vec3(w.xz,1.0)).xy;
  if(wxInBounds(inland)){
    vec3 depth=texture2D(uWxWater,inland).rgb;
    if(depth.b>.5&&w.y<wxUnpack(depth.rg)*48.0-8.0+.04)return 0.0;
  }
  return smoothstep(.23,.46,w.y);
}
`;
const COLOR=`
float wxWet=0.0,wxSnow=0.0,wxPatch=0.0;
if(max(uWxFilm.x,uWxFilm.y)>.001){
  float exposed=wxExposure(vWxPoint); WX_INTERIOR
  if(exposed>.004){
    vec2 q=vWxPoint.xz;
    float drift=.51+.225*sin(dot(q,vec2(.28,.19))+.78*sin(q.y*.29))
                    +.185*sin(dot(q,vec2(.157,-.42))+.88*sin(q.x*.11));
    float laid=smoothstep(.36,.78,vWxUp);
    float scatter=smoothstep(.30,.58,drift+uWxFilm.y*.37);
    WX_DETAIL
    wxPatch=smoothstep(.24,.72,drift);
    wxSnow=exposed*laid*scatter*smoothstep(.03,.69,uWxFilm.y)*mix(.86,.98,wxPatch);
    wxWet=exposed*uWxFilm.x*(1.0-wxSnow)*mix(.58,1.0,laid);
    diffuseColor.rgb*=mix(vec3(1.0),vec3(.48,.55,.61),wxWet);
    vec3 frost=mix(vec3(.66,.75,.83),vec3(.93,.955,.98),wxPatch);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(frost,diffuseColor.rgb,.11),wxSnow);
  }
}
#include <normal_fragment_begin>
`;
const DETAIL='float grain=sin(q.x*9.3+q.y*4.7)*sin(q.y*8.3-q.x*2.8); drift+=grain*.046*(1.0-smoothstep(13.0,35.0,length(vViewPosition)));';
const FILM_LIGHT=`
if(wxWet>.001){
  float NoV=max(0.0,dot(normal,normalize(vViewPosition)));
  float edge=1.0-NoV;
  float sheen=edge*edge;
  float flatness=smoothstep(.26,.93,vWxUp);
  float lit=clamp(dot(outgoingLight,vec3(.2126,.7152,.0722))*1.45+.075,.075,.38);
  outgoingLight+=vec3(.64,.77,.86)*wxWet*lit*(.11+.54*sheen)*mix(.42,1.0,flatness)*mix(.67,1.43,wxPatch);
}
#include <opaque_fragment>
`;

// The surface mask intentionally drops partially covered texels. Use the
// exact particle prism for the merged hall so no wet/snowy fringe remains
// on the inner stonework. The warm minimum follows the material's albedo.
// Compile the fixed room bounds only into the harbor building shader.
function hallShading(r){
  const f=v=>v.toFixed(5);
  return `
vec2 hqOffset=vWxPoint.xz-vec2(${f(r.x)},${f(r.z)});
vec2 hqAxis=vec2(${f(r.ux)},${f(r.uz)});
bool inHall=vWxPoint.y>=${f(r.y0)} && vWxPoint.y<=${f(r.ceil)}
  && abs(dot(hqOffset,hqAxis))<${f(r.hw)}
  && abs(dot(hqOffset,vec2(-hqAxis.y,hqAxis.x)))<${f(r.hd)};
`;
}
const HALL_LIGHT=`
if(inHall){
  vec3 warm=diffuseColor.rgb*vec3(.27,.20,.135);
  outgoingLight=clamp(outgoingLight,warm,diffuseColor.rgb*vec3(.86,.78,.68));
}
`;

// Chain after existing toon, trim-atlas and shore shader work.
// No mesh, collision, shadow, particle or light is added.
export function surfaceWeatherMaterial(mat,weather,{low=false,copy=false,hq=null}={}){
  const upstream=mat.onBeforeCompile, cache=mat.customProgramCacheKey();
  const out=copy?mat.clone():mat;
  const hall=hq?hallShading(hq):'';
  // At grazing angles a multisampled edge can interpolate the pixel centre
  // beyond the wall. Sample the covered part of the pixel for shelter.
  const vary=hq?VARY.replace('varying vec3 vWxPoint','centroid varying vec3 vWxPoint'):VARY;
  out.onBeforeCompile=(s,r)=>{
    upstream?.call(out,s,r);
    Object.assign(s.uniforms,weather.uniforms);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>'+vary)
      .replace('#include <project_vertex>',VERT);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>'+vary+DECL)
      .replace('#include <normal_fragment_begin>',hall+COLOR.replace('WX_DETAIL',low?'':DETAIL)
        .replace('WX_INTERIOR',hq?'if(inHall)exposed=0.0;':mat.userData.armoryRoomFill?'if(vArmoryRoomFill>.15)exposed=0.0;':''))
      .replace('#include <opaque_fragment>',(hq?HALL_LIGHT:'')+FILM_LIGHT);
  };
  out.customProgramCacheKey=()=>cache+'|outdoor_weather_2'+(low?'l':'h')+hall;
  out.needsUpdate=true;
  return out;
}

export function createOutdoorWeather({shelter,FM,worldToFoot,caveWeather=makeCaveWeatherUniforms()}){
  const film={value:new THREE.Vector2()},inland=inlandMask(FM,worldToFoot);
  let cachedRooms=null;
  return {uniforms:{...shelter.uniforms,...inland.uniforms,...caveWeather,uWxFilm:film},step(dt,rain,winter,rooms){
    const v=film.value;
    if(!winter&&!(rain>.02)&&v.x===0&&v.y===0)return;
    v.set(...weatherFilmStep(v.x,v.y,dt,rain,winter));
    const r=rooms();
    if(r!==cachedRooms){shelter.update(r);cachedRooms=r;}
    inland.tick();
  }};
}
