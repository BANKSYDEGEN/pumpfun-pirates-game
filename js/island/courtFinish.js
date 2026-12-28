// A single tile set for Compass Court. Worn edges, colour and relief stay
// on the existing geometry so stairs, editor ranges and walk heights agree.
import * as T from 'three';
export const COURT_DETAIL = !(typeof location !== 'undefined' && /[?&]courtdetail=0(?:&|$)/.test(location.search));
export const FINISH = {lime:0,ashlar:1,slate:2,brass:3,teak:4,canvas:5,roof:6,cobble:7,
  leaf:8,palm:9,bloom:10,bark:11,wood:12,grass:13,cliff:14,plain:15};
const scale=[1.76,3.2,1.34,.95,2.35,.73,1.87,2.12,.58,.64,.17,1,1.21,2.8,4.2,1];
const cache=new Map(),coats=new WeakMap();
// Terrain shares the same uniforms, even when it compiles long before
// the first near model is requested. Referencing them does not start I/O.
export function courtGroundMaps(low){
  const key=!!low;
  if(!cache.has(key))cache.set(key,{rgb:{value:null},normal:{value:null},ready:{value:0},relief:{value:0}});
  return cache.get(key);
}
export function courtMaps(low,urls){
  const maps=courtGroundMaps(low);
  if(maps.started||!COURT_DETAIL||typeof document==='undefined'||typeof Image==='undefined')return maps;
  maps.started=true;
  const loader=new T.TextureLoader();
  function request(url,slot,enabled){
    loader.load(urls?.[url]||'assets/island/tex/'+url,tex=>{
      tex.userData.shared=true;
      tex.anisotropy=low?1:4;
      slot.value=tex;enabled.value=1;
    },undefined,()=>{enabled.value=0;});
  }
  request(low?'court-low.webp':'court.webp',maps.rgb,maps.ready);
  if(!low)request('court-normal.webp',maps.normal,maps.relief);
  return maps;
}

// For merged kit triangles, select one projection per face and keep it
// continuous in island metres. Foliage supplies its own blade-local UVs.
function layer(mode,tag,r,g,b,ny,y,nx,nz){
  const up=Math.abs(ny)>.75;
  if(mode==='terrain')return ny<.77?14:13;
  if(mode==='lane')return 7;
  if(mode==='cottages'){
    if(tag===2)return 4;
    if(tag===4)return 6;
    if(tag===10)return 7;
    if(tag===6)return 8;
    if(tag===7)return 0;
  }
  if(tag===2||tag===26||tag===27||tag===28)return 4;
  if(tag===4||tag===29)return 6;
  if(tag===10||tag===25)return 7;
  if(tag===12||tag===32)return 5;
  if(tag===6||g>r*1.23&&g>b*1.38)return 8;
  if(tag===30||r>.21&&g<r*.7&&g>b*1.97&&b<.36)return 3;
  if(mode==='fort'&&y>40&&ny>.19&&ny<.89&&g>1.3*r)return 6;
  if(r<.082&&b>r*1.22||b>r*1.5&&g>r*1.35)return 2;
  if(r>.08&&r>g*2&&r>b*1.9)return 5;
  if(tag===0&&r>.67&&g>.67&&b>.61)return 15;
  if(tag===0&&r+g+b<.044)return 15;
  if(mode==='basin')return 0;
  if(tag===3||tag===21)return up?0:1;
  if(mode==='fort'&&!up&&y<47&&r>.12)return 1;
  return up||r>.57||Math.abs(ny)>.23?0:1;
}
export function projectFinish(g,mode,only=null) {
  if(g.attributes.aCourt)return g;
  const {position:p,color:c,normal:n,aMat:m}=g.attributes;
  if(!c||!n)return g;
  const data=new Float32Array(p.count*3);
  if(only)for(let i=2;i<data.length;i+=3)data[i]=15;
  const ids=g.index?.array;
  const intervals=only||[[0,ids?ids.length:p.count]];
  for(const [start,num] of intervals){
    for(let j=start;j<start+num;j+=3){
      const i=ids?ids[j]:j, nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
      const zFace=Math.abs(nz)>=Math.abs(nx), flat=Math.abs(ny)>.68;
      const k=layer(mode,m?.getX(i)||0,c.getX(i),c.getY(i),c.getZ(i),ny,p.getY(i),nx,nz);
      const d=scale[k];
      for(let l=0;l<3;l++){
        const v=ids?ids[j+l]:j+l;
        const x=p.getX(v),y=p.getY(v),z=p.getZ(v);
        data[v*3]=(flat||zFace?x:z)/d;
        data[v*3+1]=(flat?-z:y)/d;
        data[v*3+2]=k;
      }
    }
  }
  g.setAttribute('aCourt',new T.BufferAttribute(data,3));
  return g;
}
const vert='\nattribute vec3 aCourt; varying vec3 vCourt;\n';
const frag='\nvarying vec3 vCourt; uniform sampler2D courtRGB; uniform float courtReady;\n';
// The citadel remains visible across the harbor. Keep its masonry colour
// through the first model swap. Let the fine normals fade at the usual range.
const tint=(low,fort)=>`
  vec2 cST = vCourt.xy;
  float cLayer=floor(vCourt.z+0.5);
  vec2 cIdx=vec2(mod(cLayer,4.0),3.0-floor(cLayer*.25));
  vec2 cDx=dFdx(cST),cDy=dFdy(cST);
  float cLOD=clamp(0.5*log2(max(1.e-9,max(dot(cDx,cDx),dot(cDy,cDy))))+${low?'7.95':'8.95'},0.,${low?'3.0':'4.0'});
  vec2 cUV=.25*(cIdx+vec2(.015625)+fract(cST)*.96875);
  float cFade=(1.-smoothstep(${fort?(low?'128.,320.':'220.,465.'):'52.,129.'},length(vViewPosition)))*courtReady;
  vec3 cTex=textureLod(courtRGB,cUV,cLOD).rgb;
  vec3 cMod=clamp(cTex*cTex*1.676,vec3(.22),vec3(1.58));
  if(cLayer<14.5)diffuseColor.rgb*=mix(vec3(1.),cMod,cFade);
`;
const normals=`
  vec3 cN=textureLod(courtN,cUV,cLOD).xyz*2.-1.;
  vec3 cQx=dFdx(-vViewPosition),cQy=dFdy(-vViewPosition);
  vec3 cR1=cross(cQy,normal),cR2=cross(normal,cQx);
  vec3 cT=cR1*cDx.x+cR2*cDy.x,cB=cR1*cDx.y+cR2*cDy.y;
  float cInv=inversesqrt(max(1e-16,max(dot(cT,cT),dot(cB,cB))));
  float cWeight=cLayer==3.?0.46:(cLayer==1.||cLayer==14.?1.05:0.75);
  float reliefFade=(1.-smoothstep(52.,129.,length(vViewPosition)))*courtReady;
  if(cLayer<14.5)normal=normalize(normal+(cT*cN.x+cB*cN.y)*cInv*cWeight*reliefFade*cRelief);
`;
// Compose with the host's light, fog and weather program. The original
// material stays untouched for every kit outside the corridor.
export function finishMaterial(base,low,maps=courtMaps(low),green=false,fort=false){
  const mat=base.clone(),prior=base.onBeforeCompile,key=base.customProgramCacheKey();
  mat.name=green?'court_botany':'court_finish_'+base.name;
  mat.userData.shared=true;
  mat.onBeforeCompile=(shader,renderer)=>{
    prior.call(base,shader,renderer);
    Object.assign(shader.uniforms,{courtRGB:maps.rgb,courtReady:maps.ready});
    if(!low)Object.assign(shader.uniforms,{courtN:maps.normal,cRelief:maps.relief});
    shader.vertexShader=vert+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCourt=aCourt;');
    shader.fragmentShader=frag+(low?'':'uniform sampler2D courtN; uniform float cRelief;\n')+shader.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+tint(low,fort))
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(low?'':normals))
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,cLayer==3.?0.36:(cLayer==2.?0.5:roughnessFactor),cFade);');
  };
  mat.customProgramCacheKey=()=>key+'_court_'+(green?'leaf':fort?'fort':'stone')+(low?'_l':'_h');
  return mat;
}
export function coat(o,low,mode,only){
  if(!COURT_DETAIL||o.userData.courtFinish||!o.geometry?.attributes?.color)return;
  const base=o.material;
  if(!base||Array.isArray(base)||!base.vertexColors||base.isMeshBasicMaterial||base.isShaderMaterial)return;
  projectFinish(o.geometry,mode,only);
  if(!o.geometry.attributes.aCourt)return;
  o.userData.courtFinish=mode;
  let pair=coats.get(base);
  if(!pair){pair=[];coats.set(base,pair);}
  const fort=mode==='fort',i=(fort?2:0)+(low?0:1);
  o.material=pair[i]??(pair[i]=finishMaterial(base,low,undefined,false,fort));
}
export function dressDistrict(root,low,mode){
  if(!COURT_DETAIL)return;
  root.traverse(o=>{
    if(!o.isMesh||o.userData.outline||o.userData.botany)return;
    if(o.userData.bucket==='toon')coat(o,low,mode);
    else if(o.name==='rb_court_inlay'||o.parent?.name==='rb_fountain_glb'||o.name==='fort_walk_floor')coat(o,low,'basin');
  });
}

// Shared street-side indirect light in linear units. Sample the same hemisphere
// on every LOD so sunset, moonlight and storms move the whole frontage together.
export const STREET_BOUNCE = `
  float streetNight=0.;
  #if NUM_HEMI_LIGHTS > 0
    streetNight=1.-smoothstep(.17,.66,hemisphereLights[0].skyColor.r);
  #endif
  vec3 streetFill=mix(vec3(.042,.039,.035),vec3(.103,.096,.097),streetNight);
`;
