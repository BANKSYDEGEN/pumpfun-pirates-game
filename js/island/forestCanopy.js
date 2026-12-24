// Instanced tropical woodland. All tiers share one branch atlas and one bark map.
// Both the detail tiers and the depth pass bend from the same rooted positions.
import * as T from 'three';
import { forestGeometry } from './forestGeometry.js';
import { shorePalm } from './shorePalm.js';

const vertexDecl=`
attribute float aSway;
attribute float aMat;
varying vec4 vSpray;
varying vec3 vGrowth;
uniform float uForestTime;
`;
const vertexWind=`
  vec3 plant=vec3(0.);
  #ifdef USE_INSTANCING
    plant=instanceMatrix[3].xyz;
  #endif
  // A single distant draw is shared by all silhouettes. Restore the
  // proportions of each tree above the trunk using the existing planted
  // height/width ratio, which is preserved even by the far thinning scale.
  #if defined(SHARED_FORM) && defined(USE_INSTANCING)
    float proportion=length(instanceMatrix[1].xyz)/max(.001,length(instanceMatrix[0].xyz));
    float form=mod(floor((proportion-.9)*(37./GROWTH)+.00002),3.);
    #ifdef IS_PALM
      float rise=form<.5?.837:form<1.5?1.:1.16;
      float reach=form<.5?.945:form<1.5?1.:1.05;
      float offset=form<.5?.79:form<1.5?0.:1.38;
      transformed.xz*=mix(1.,reach,smoothstep(3.2,9.5,position.y));
      transformed.x+=offset*smoothstep(3.2,10.6,position.y);
      transformed.y+=max(0.,position.y-3.2)*(rise-1.);
    #else
      float rise=form<.5?.985:form<1.5?.798:.886;
      float reach=form<.5?1.:form<1.5?1.12:1.04;
      transformed.xz*=mix(1.,reach,smoothstep(4.,7.,position.y));
      transformed.y+=max(0.,position.y-4.)*(rise-1.);
    #endif
  #endif
  float phase=dot(plant.xz,vec2(.103,.079));
  float variation=fract(sin(dot(plant.xz,vec2(.37,.523)))*4823.11);
  float branch=aMat-1.;
  vec2 tile=vec2(mod(branch,2.),1.-floor(branch*.5));
  vSpray=vec4(uv,aMat,variation);
  vGrowth=vec3((clamp(uv,.0,1.)*.974+.013+tile)*.5,position.y);
  #ifdef BREEZE
    float breeze=uForestTime*.82+phase;
    float gust=.64+.33*sin(uForestTime*.37+dot(plant.xz,vec2(.048,-.03)));
    float flutter=sin(2.91*uForestTime+phase+position.x*.81+position.y*.57);
    float weight=clamp(aSway,0.,1.);
    vec2 drift=vec2(.236*sin(breeze)+.049*flutter,.171*cos(.91*breeze));
    transformed.xz+=gust*weight*drift;
    transformed.y+=gust*weight*weight*.046*flutter;
  #endif
`;
const fragDecl=`
varying vec4 vSpray;
varying vec3 vGrowth;
uniform sampler2D uForestC,uForestB;
uniform float uBranchOK,uBarkOK;
`;
// An analytic spray is used while textures decode, or if the atlas is unavailable.
// It also covers devices which cannot read WebP.
const leaves=`
  vec4 spray;
  if(uBranchOK>.5){
    spray=texture2D(uForestC,vGrowth.xy);
  }else{
    vec2 q=vSpray.xy;
    float f=(q.x-.5)*2.,t=q.y;
    float edge=sqrt(max(.0,1.-pow(abs(t*2.-1.),2.)));
    float side=abs(f)*1.28;
    float mid=t-.31*side;
    float lobes=sin(mid*43.+.5*sin(f*12.));
    float mask=step(side,edge*(.84+.15*lobes))*step(-.04,mid)*step(-.32,lobes);
    spray=vec4(.085,.235,.047,max(mask,1.-step(.018,abs(f))));
  }
  if(spray.a<CUT_EDGE)discard;
`;

const terrainMaps=new Map();
function forestMaps(low,urls) {
  if(!urls&&terrainMaps.has(low))return terrainMaps.get(low);
  const u={uForestC:{value:null},uForestB:{value:null},uBranchOK:{value:0},uBarkOK:{value:0}};
  if(typeof Image==='undefined')return u;
  const loader=new T.TextureLoader();
  for (const [name,slot,ready]of [['sprays','uForestC','uBranchOK'],['bark','uForestB','uBarkOK']]){
    const path='assets/island/tex/forest-'+name+(low?'-low':'')+'.webp';
    const tex=loader.load(urls?.[path]||path,()=>{u[ready].value=1;},undefined,()=>{u[ready].value=0;});
    tex.colorSpace=T.SRGBColorSpace;
    if(name==='bark')tex.wrapT=tex.wrapS=T.MirroredRepeatWrapping;
    tex.anisotropy=low?1:2;
    tex.userData.shared=true;
    u[slot].value=tex;
  }
  if(!urls)terrainMaps.set(low,u);
  return u;
}
function coat(spec, uniforms, depth=false){
  const {palm,tier,low}=spec;
  const close=tier===0,far=tier===2;
  const options={side:T.DoubleSide,vertexColors:true};
  const m=depth?new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide}):
    close?new T.MeshStandardMaterial({...options,roughness:.88}):new T.MeshLambertMaterial(options);
  const name=['forest',palm?'palm':'canopy',tier,low?'low':'full',depth?'depth':'color'].join('_');
  // The near palm and canopy have the same Three material options and
  // wind vertex path. Keep their distinct silhouette/lighting math but use
  // a per-vertex species marker to share the actual GPU programs (both color and shadow).
  // This avoids first-use palm reflection when walking from helm to deck.
  const sharedClose=close&&Number.isInteger(spec.variant)&&spec.variant>=0;
  const family=sharedClose?['forest','near',low?'low':'full',depth?'depth':'color'].join('_'):name;
  m.name=family;m.customProgramCacheKey=()=>family;
  if(spec.variant===-1)m.defines={...m.defines,SHARED_FORM:1,GROWTH:palm?'0.4':'0.3',...(palm?{IS_PALM:1}:{})};
  if(!far)m.defines={...m.defines,BREEZE:1};
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader=(sharedClose?'attribute float aForestPalm; varying float vForestPalm;\n':'')+vertexDecl+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+(sharedClose?'vForestPalm=aForestPalm;\n':'')+vertexWind);
    const edge=far?'.315':tier===1?'.395':'.46';
    s.fragmentShader='#define CUT_EDGE '+edge+'\n'+(sharedClose?'varying float vForestPalm;\n':'')+fragDecl+s.fragmentShader;
    if(depth){
      if(sharedClose||!palm)s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',
        '#include <alphatest_fragment>\n if('+(sharedClose?'vForestPalm<.5 && ':'')+'vSpray.z>.5){'+leaves+'}');
      return;
    }
    const palmFoliage=`
      diffuseColor.rgb*=mix(vec3(.87,.96,1.05),vec3(1.15,1.07,.93),vSpray.w);
      ${far?'':`
      float ridge=sin(vSpray.x*94.+vSpray.y*13.)*.043+sin(vSpray.x*157.-vSpray.y*7.)*.025;
      diffuseColor.rgb*=(.86+.27*vSpray.y+ridge)*mix(vec3(.80,1.,1.12),vec3(1.16,1.04,.78),vSpray.y);
      `}
      totalEmissiveRadiance+=diffuseColor.rgb*.127;
    `;
    const canopyFoliage=`
      ${leaves}
      vec3 tint=spray.rgb;
      // Keep a cooler, translucent underside. Reduce the fluorescent edge on sunlit leaf tips.
      float bright=dot(tint,vec3(.22,.68,.10));
      tint=mix(tint,vec3(bright),.11);
      tint*=mix(vec3(.60,.85,1.02),vec3(.84,.95,.79),vSpray.w);
      float exposure=smoothstep(4.9,13.2,vGrowth.z);
      tint*=mix(vec3(.70,.83,.94),vec3(1.07,1.,.91),exposure);
      diffuseColor.rgb*=tint;
      totalEmissiveRadiance+=diffuseColor.rgb*(gl_FrontFacing?.102:.205);
    `;
    const palmTrunk=`
      ${far?'':'if(uBarkOK>.5){vec3 b=texture2D(uForestB,vSpray.xy*vec2(.77,1.46)).rgb; barkTone=dot(b,vec3(.27,.59,.14));diffuseColor.rgb*=clamp(.64+2.1*barkTone,.63,1.55);}'}
    `;
    const canopyTrunk=far?`
      diffuseColor.rgb*=vec3(.255,.149,.084);
    `:`
      vec3 b=uBarkOK>.5?texture2D(uForestB,vSpray.xy).rgb:vec3(.25,.137,.083);
      barkTone=dot(b,vec3(.24,.62,.14));
      float salt=smoothstep(.23,.47,barkTone);
      float damp=(1.-smoothstep(.13,2.4,vGrowth.z+.33*salt))*(1.-salt);
      vec3 timber=mix(b,vec3(barkTone),.27);
      timber*=mix(vec3(.66,.82,.97),vec3(1.13,1.02,.92),vSpray.w);
      timber*=1.-.23*smoothstep(3.15,6.9,vGrowth.z);
      timber*=mix(vec3(1.),vec3(.46,.69,.44),damp);
      diffuseColor.rgb*=timber;
    `;
    const foliage=sharedClose?`if(vForestPalm>.5){${palmFoliage}}else{${canopyFoliage}}`:palm?palmFoliage:canopyFoliage;
    const trunk=sharedClose?`if(vForestPalm>.5){${palmTrunk}}else{${canopyTrunk}}`:palm?palmTrunk:canopyTrunk;
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float barkTone=.0;
      if(vSpray.z>.5){${foliage}}else{${trunk}}
    `);
    if(close)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 ux=dFdx(-vViewPosition),uy=dFdy(-vViewPosition);
      vec3 gz=cross(uy,normal),gw=cross(normal,ux);
      float den=dot(ux,gz);
      vec3 grad=(dFdx(barkTone)*gz+dFdy(barkTone)*gw)*sign(den);
      if(vSpray.z<.5)normal=normalize(normal-.019*grad/max(1e-8,abs(den)));
    `);
  };
  return m;
}

// Landmark trees share the woodland's texture uploads and depth cutouts.
const landmarkPaints=new WeakMap();
export function landmarkTreePaint(clock,low,far){
  let paints=landmarkPaints.get(clock);
  if(!paints)landmarkPaints.set(clock,paints=new Map());
  const tier=far?2:low?1:0;
  if(paints.has(tier))return paints.get(tier);
  const maps=far&&terrainMaps.size?terrainMaps.values().next().value:forestMaps(low);
  const uniforms={...maps,uForestTime:clock},spec={palm:false,tier,low};
  const material=coat(spec,uniforms),depth=tier===0?coat(spec,uniforms,true):null;
  material.userData.shared=true;
  if(depth)depth.userData.shared=true;
  const pair={material,depth};paints.set(tier,pair);
  return pair;
}

// Order matters. The existing nearest-first streamer uses the first available
// batch, so each cheaper tier also accepts excess trees at shorter distances.
export function forestPlan(low=false,ultra=false){
  const batches=[];
  function add(palm,tier,variant,max,cap){
    const kind=palm?'palms':'trees',form=variant<0?(palm?1:0):variant;
    const id=(palm?'palm':'tree')+form+['','_middle','_far'][tier];
    batches.push({kind,palm,tier,variant,form,id,max,cap,shadow:!low&&tier===0});
  }
  if(!low){
    for(let i=0;i<3;i++)add(false,0,i,ultra?30:24,ultra?26:16);
    for(let i=0;i<3;i++)add(false,1,i,ultra?57:42,ultra?40:24);
  }else add(false,1,-1,15,14);
  add(false,2,-1,low?210:330,low?520:1700);
  if(!low)for(let i=0;i<3;i++)add(true,0,i,ultra?34:25,ultra?16:10);
  add(true,1,-1,low?17:55,low?12:42);
  add(true,2,-1,low?210:360,low?200:600);
  return batches;
}
export function islandForest({low=false,ultra=false,uTime={value:0},urls}={}){
  const uniforms={...forestMaps(low,urls),uForestTime:uTime}, geometries=new Map(),paints=new Map();
  function mesh(spec,count=spec.cap){
    const {palm,form,tier,shadow}=spec,sharedClose=tier===0&&Number.isInteger(spec.variant)&&spec.variant>=0,
      key=sharedClose?'near0':(palm?'p':'t')+tier+(spec.variant===-1?'Any':''),shape=(palm?'p':'t')+tier+form;
    if(!geometries.has(shape)){
      const g=(palm?shorePalm:forestGeometry)(form,tier);
      if(sharedClose)g.setAttribute('aForestPalm',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(palm?1:0),1));
      geometries.set(shape,g);
    }
    if(!paints.has(key))paints.set(key,coat({...spec,low},uniforms));
    const m=new T.InstancedMesh(geometries.get(shape),paints.get(key),count);
    m.name='foot_'+spec.kind+'_'+spec.id;
    m.castShadow=!!shadow; m.receiveShadow=!low&&tier!==2;
    if(shadow){
      if(!paints.has(key+'z'))paints.set(key+'z',coat({...spec,low},uniforms,true));
      m.customDepthMaterial=paints.get(key+'z');
    }
    m.userData.noMerge=true;
    return m;
  }
  return {batches:forestPlan(low,ultra),mesh,uniforms,
    plaza:(form,count)=>mesh({palm:true,form,tier:low?2:1,shadow:false,kind:'palms',id:'plaza'+form},count)};
}
