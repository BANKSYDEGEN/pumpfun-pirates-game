// Shared cabin finish. One opaque draw for all timber, metal, bedding and
// charts, plus one thin glazing pass. Local coordinates follow the hull.
import * as THREE from 'three';
import { joinery, shipSeal } from './shipJoinery.js';

// Shared linear texture. R is stained timber, G is pore height, B is
// hammered-metal variation, A is a tileable fibre / ripple noise field.
let detailMap;
export function joineryMap(){
 if(detailMap)return detailMap;
 const n=512, pixels=new Uint8Array(n*n*4),grid=new Float32Array(n*n);
 let seed=392790;for(let i=0;i<grid.length;i++){seed=Math.imul(1664525,seed)+1013904223|0;grid[i]=(seed>>>0)/4294967296}
 const smooth=x=>x*x*(3-2*x),mix=(a,b,f)=>a+(b-a)*f;
 function noise(u,v,nx,ny){
   let a=u*nx,b=v*ny,ix=Math.floor(a),iy=Math.floor(b),kx=smooth(a-ix),ky=smooth(b-iy);
   let x0=ix&(nx-1),x1=(ix+1)&(nx-1),y0=(iy&(ny-1))*n,y1=((iy+1)&(ny-1))*n;
   return mix(mix(grid[x0+y0],grid[x1+y0],kx),mix(grid[x0+y1],grid[x1+y1],kx),ky);
 }
 const byte=x=>Math.round(Math.min(1,Math.max(0,x))*255);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const u=i/n,v=j/n,k=(i+j*n)*4,s=grid[k/4];
   const f=noise(u,v,8,8)*.48+noise(u,v,16,16)*.23+noise(u,v,32,32)*.15+noise(u,v,64,64)*.09+noise(u,v,128,128)*.05;
   const x=(u-.36)*3.8,y=(v-.68)*6.7,r=x*x+y*y;
   const warp=v+.042*(noise(u,v,4,4)-.5)+.008*(noise(u,v,8,32)-.5)+.11*y*Math.exp(-r*6);
   const fibre=noise(u,warp,8,256), coarse=noise(u,warp,4,32), pore=Math.pow(1-noise(u,warp,64,256),6);
   const ring=Math.pow(.5+.5*Math.cos(6.283185*(warp*39+coarse*.72)),5);
   const knot=Math.exp(-r*100)+Math.exp(-r*18)*(.5+.5*Math.cos(Math.sqrt(r)*110));
   const h=.46+.31*(fibre-.5)+.3*(coarse-.5)+.1*s-.14*ring-.43*pore-.52*knot;
   pixels[k]=byte(h);pixels[k+1]=byte(h*.69+s*.23+f*.08);
   pixels[k+2]=byte(.62*f+.24*s+.14*noise(u,v,128,128));pixels[k+3]=byte(f);
 }
 detailMap=new THREE.DataTexture(pixels,n,n,THREE.RGBAFormat);
 detailMap.wrapS=detailMap.wrapT=THREE.RepeatWrapping;
 detailMap.minFilter=THREE.LinearMipmapLinearFilter;detailMap.magFilter=THREE.LinearFilter;
 detailMap.generateMipmaps=true;detailMap.anisotropy=4;detailMap.needsUpdate=true;
 return detailMap;
}

const palette = {
  walnut:[0x63371f,0], teak:[0xa56a3e,0], ebony:[0x321c14,0], brass:[0xc49957,1], iron:[0x534d46,1],
  leather:[0x754431,2], green:[0x1e4841,2], blue:[0x213951,2], ivory:[0xe0d1ae,2], red:[0x902f22,2],
  parchment:[0xe3c998,3], map:[0xffffff,4], candle:[0xffda91,5], floor:[0x98704f,6], carpet:[0x992e23,7],
  seal:[0xffffff,8], islandChart:[0xffffff,9], gilding:[0xc89951,1], paint:[0x1b343b,0], glass:[0xb9dded,8]
};
export function finishPiece(g,key,size,structure=false) {
  const [hex,mode]=palette[key];
  const c=new THREE.Color(hex), n=g.attributes.position.count;
  const rgb=new Float32Array(n*3), dims=new Float32Array(n*3);
  if(!g.attributes.uv) g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2));
  const uv=g.attributes.uv;
  for(let i=0;i<n;i++){
    rgb[i*3]=c.r;rgb[i*3+1]=c.g;rgb[i*3+2]=c.b;
    dims.set(size,i*3);
    uv.setX(i,(mode+(structure&&(mode===0||mode===6)?10:0))*2+Math.max(.001,Math.min(.999,uv.getX(i))));
  }
  g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
  g.setAttribute('aRoom',new THREE.BufferAttribute(dims,3));
}

// No fictional geography while the real shared chart is loading. A single
// plain parchment canvas is the temporary/failure state for both charts.
function blankChart(){
  const cv=document.createElement('canvas');cv.width=650;cv.height=525;
  const g=cv.getContext('2d');g.fillStyle='#bc9d61';g.fillRect(0,0,cv.width,cv.height);
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;
  return t;
}
const vertex=`
attribute vec3 aRoom;
varying vec3 qP,qN,qSize;
varying vec2 qUV;
varying float qKind,qStructure;`;
const varying=`
varying vec3 qP,qN,qSize;
varying vec2 qUV;
varying float qKind,qStructure;`;
const surf=`
uniform sampler2D qIslandChart;
float qNoise(vec2 p){
  vec2 f=fract(p);f=f*f*(3.-2.*f);vec2 i=floor(p);
  vec3 a=fract(vec3(i.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);
  float a0=fract((a.x+a.y)*a.z);
  vec2 q=i+vec2(1.,0.);a=fract(q.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);
  float a1=fract((a.x+a.y)*a.z);
  q=i+vec2(0.,1.);a=fract(q.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);
  float a2=fract((a.x+a.y)*a.z);
  q=i+1.;a=fract(q.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);
  return mix(mix(a0,a1,f.x),mix(a2,fract((a.x+a.y)*a.z),f.x),f.y);
}
float qBand(float a,float b,float t,float e){return smoothstep(a-e,a+e,t)*(1.-smoothstep(b-e,b+e,t));}
float qGap(float v,float w,float e){return smoothstep(w-e,w+e,abs(fract(v+.5)-.5));}
`;
const detail=`
float kind=floor(qKind+.5);
vec3 p=qP;
vec3 N=normalize(qN)*(gl_FrontFacing?1.:-1.);
float W=qSize.x,L=qSize.y,H=qSize.z;
float closeUp=1.-smoothstep(.003,.027,length(fwidth(p)));
vec2 C=abs(N.x)>.66?p.zy:(abs(N.y)>.66?p.zx:p.xy);
float grain=qNoise(C*vec2(3.,96.));
float k=qNoise(C*vec2(2.7,12.));
float rough=qNoise(C*210.);
if(kind==0.||kind==6.){
  float g=qNoise(C*vec2(9.,185.)+vec2(.0,k*3.5));
  diffuseColor.rgb*=.64+.40*k+.34*(grain-.5)+closeUp*(.38*g+.20*rough-.16);
  if(kind==6.){
    float board=floor(C.y*6.1);float u=C.x*.37+fract(board*.43);
    float seam=qGap(C.y*6.1,.013,.011)*qGap(u,.0017,.0015);
    diffuseColor.rgb*=mix(.97,.25+.75*seam,closeUp)*(.83+.27*qNoise(vec2(floor(u),board)));
    float nail=length(vec2((abs(fract(u+.5)-.5)-.023)*2.7,(abs(fract(C.y*6.1)-.5)-.31)/6.1));
    diffuseColor.rgb*=.27+.73*smoothstep(.003,.009,nail);
  }
}else if(kind==4.||kind==9.){
  // The desk's curled sheet faces the reader (u right, v north). Fit the
  // identical 650 x 525 survey used on the wall without stretching its coast.
  vec2 chartUV=qUV;
  if(kind==4.){
    float deskDepth=min(.99,.8+.12*(W-1.68))-.23;
    float deskWidth=min(1.16,min(2.26,L*.56)-.85);
    float aspect=deskWidth/deskDepth, chartAspect=650./525.;
    vec2 fit=vec2(min(1.,chartAspect/aspect),min(1.,aspect/chartAspect));
    chartUV=(qUV-.5)/fit+.5;
  }
  float insideChart=step(0.,chartUV.x)*step(0.,chartUV.y)*step(chartUV.x,1.)*step(chartUV.y,1.);
  diffuseColor.rgb=mix(texture2D(qIslandChart,vec2(.01,.5)).rgb,
    texture2D(qIslandChart,clamp(chartUV,0.,1.)).rgb,insideChart);
}else if(kind==2.||kind==7.){
  float thread=sin(C.x*1530.)*cos(C.y*1770.);
  diffuseColor.rgb*=.85+.12*k+closeUp*(.18*rough+.045*thread);
  if(kind==7.){
    vec2 uv=abs(qUV-.5)*2.;
    float dist=max(uv.x,uv.y);
    float pattern=abs(sin(uv.x*45.)+cos(uv.y*103.));
    float med=(uv.x+.98*abs(uv.y-.1))+.025*cos(54.*uv.y);
    float dye=max(qBand(.76,.94,dist,.003),qBand(.09,.49,med,.005));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.013,.036,.044),dye);
    float threadGold=max(qBand(.78,.90,dist,.002)*step(1.,pattern),max(qBand(.69,.71,dist,.002),qBand(.48,.51,med,.002)));
    float knot=abs(fract(uv.x*6.5)-.5)+abs(fract(uv.y*14.)-.5);
    float weave=step(.41,knot)*step(knot,.54);
    float vine=qBand(.12,.60,dist,.005)*step(1.58,pattern);
    threadGold=max(threadGold,.77*max(vine,weave*step(.94,dist)));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.41,.222,.08),threadGold)*(.58+.33*rough+.18*weave);
  }
}else diffuseColor.rgb*=.78+.27*rough+.13*k;
`;
const microDetail=`
// Directional cut grain and individual end joints. Derivative filtering
// suppresses the fine thread and nail patterns at oblique viewing angles.
vec2 woodUV=C*vec2(.47,1.19);
if(kind==6.)woodUV+=vec2(fract(floor(C.y*6.1)*.383),fract(floor(C.y*6.1)*.729));
vec4 pores=texture2D(qPatina,woodUV);
vec4 speck=texture2D(qPatina,C*2.68);
float grainHeight=0.;
if(kind==0.||kind==6.){
 diffuseColor.rgb*=mix(vec3(.44,.34,.24),vec3(1.73,1.86,1.94),pores.r);
 diffuseColor.rgb*=.9+.19*speck.b;
 grainHeight=pores.g*.0016;
 if(kind==6.){
  float gap=abs(fract(C.y*6.1+.5)-.5);
  float lip=1.-smoothstep(.0,.051,gap);
  grainHeight-=.0018*lip;
  diffuseColor.rgb*=1.-.37*lip*closeUp;
 }
}else if(kind==1.){
 float copper=smoothstep(.56,.8,pores.a*.5+speck.b*.5);
 diffuseColor.rgb=mix(diffuseColor.rgb*vec3(1.,.9,.75),vec3(.045,.113,.083),copper*.87);
 grainHeight=speck.b*.00065;
}else if(kind==2.||kind==7.){
 float warp=cos(C.x*1390.+sin(C.y*880.)),weft=sin(C.y*1220.);
 float threadMask=1.-smoothstep(.0009,.004,length(fwidth(C)));
 diffuseColor.rgb*=.79+.37*speck.b+.09*warp*weft*threadMask;
 grainHeight=.001*speck.b+.00019*warp*weft*threadMask;
 if(kind==7.){
  vec2 uv=abs(qUV-.5)*2.;
  float edge=max(uv.x,uv.y);
  float flowers=length(fract(qUV*vec2(8.,20.))-.5);
  float embroidery=qBand(.18,.28,flowers,.028)*qBand(.78,.91,edge,.01);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.59,.385,.145),embroidery*.83);
 }
}
`;
const bump=`
vec3 ptX=dFdx(-vViewPosition),ptY=dFdy(-vViewPosition);
vec3 tangentX=cross(ptY,normal),tangentY=cross(normal,ptX);
float det=dot(ptX,tangentX);
normal=normalize(normal-closeUp*sign(det)*(dFdx(grainHeight)*tangentX+dFdy(grainHeight)*tangentY)/max(1.e-9,abs(det)));
`;
const lighting=`
float bayCount=W>2.63?7.:(W>1.95?5.:3.);
float pitch=(W+.02)*2./bayCount;
float penumbra=.009+.015*max(0.,p.z);
float rayX=(p.x-.365*p.z)/pitch+.5;
float rayH=(p.y+.77*p.z-.89)/(H-1.26);
float sun=qBand(-W,W,p.x-.365*p.z,penumbra)*qBand(0.,.97,rayH,penumbra)
  *qGap(rayX,.097,penumbra)*qGap(rayX*3.,.046,penumbra*2.)*qGap(rayH*4.,.032,penumbra*2.);
float inRoom=qBand(.01,L,p.z,.04)*qBand(-.04,H-.09,p.y,.035)*qBand(-W-.32,W+.32,p.x,.23);
vec3 toLamp=vec3(-W+.275,.974,min(.72,L*.124)+.17)-p;
float lampPower=(.22+.78*max(0.,dot(N,normalize(toLamp))))/(.09+dot(toLamp,toLamp));
float sconce=1./(.2+dot(vec3(0.,H-.66,L-.23)-p,vec3(0.,H-.66,L-.23)-p));
float edgeFloor=min(min(abs(p.z-L),abs(p.z)),abs(W+.16-abs(p.x)));
float occlusion=mix(min(abs(p.y),abs(H-.16-p.y)),edgeFloor,abs(N.y));
float ao=.26+.74*smoothstep(0.,.34,occlusion);
float contact=(1.-smoothstep(0.,.26,p.y)) * smoothstep(W-1.22,W-.7,abs(p.x))*qBand(.27,2.78,p.z,.25);
float underBed = qBand(W-min(1.22,W-.68)-.06,W+.1,p.x,.14)*qBand(.22,2.67,p.z,.18);
float underDesk = qBand(-W-.02,-W+1.12,p.x,.21)*qBand(.26,2.8,p.z,.23);
float deskTopShade=1.-.46*exp(-38.*abs(p.y-.813))*(1.-smoothstep(.0,.5,length(toLamp.xz)));
float fromSky=.46+.4*max(0.,-N.z)+.22*max(0.,N.y);
vec3 light=mix(vec3(.73),vec3(.23,.23,.22)*fromSky + vec3(.94,.86,.76)*(.22+.55*max(0.,-N.z))/(.68+p.z*.7),inRoom);
light+=inRoom*(vec3(1.,.50,.16)*(.32*lampPower+.18*sconce)
  +sun*max(0.,dot(N,normalize(vec3(-.365,.77,-1.))))*vec3(2.12,1.61,.94));
vec3 fill=diffuseColor.rgb*light*(1.-.7*contact)*mix(1.,ao,inRoom);
float bedside=qBand(.23,2.92,p.z,.13)*smoothstep(W-1.6,W-1.14,abs(p.x));
fill*=1.-.64*bedside*(1.-smoothstep(0.,.21,p.y));
float shadow=max(underBed,underDesk)*(1.-smoothstep(.0,.12,p.y));
fill*=1.-shadow*.82;
if(kind!=5.)fill*=deskTopShade;
outgoingLight=outgoingLight*mix(.56,.105,inRoom)+fill;
vec3 eye=normalize(vViewPosition);
vec3 viewRay=normalize((vec4(eye,0.)*viewMatrix).xyz);
float fres=pow(1.-clamp(abs(dot(eye,normal)),0.,1.),4.);
vec3 bounce=reflect(-viewRay,N);
float horizon=smoothstep(-.1,.24,bounce.y);
if(kind==0.||kind==6.){
 float lintel=1.-smoothstep(.65,1.,abs(bounce.y-.21));
 outgoingLight+=vec3(.95,.65,.36)*(.016+fres*.13)*lintel*ao;
}
if(kind==2.||kind==7.)outgoingLight+=diffuseColor.rgb*.24*fres;
if(kind==1.){
  float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
  vec3 r=reflect(-normalize(vViewPosition),normal);
  float film=.06+.43*horizon+.48*pow(.5+.5*cos(19.*bounce.y+2.2*bounce.x),6.)+3.1*pow(max(0.,dot(bounce,normalize(vec3(-.365,.77,-1.)))),24.);
  outgoingLight+=diffuseColor.rgb*(.11+film*(.19+.36*rough)+.42*edge);
}
if(kind==5.)outgoingLight=vec3(2.6,1.17,.33);
`;
let wallChart;
function islandChartTexture(){
  if(wallChart)return wallChart;
  const fallback=blankChart();
  if(typeof location==='undefined'||!('Image' in globalThis))return fallback;
  // One compact image, baked directly from the in-game Treasure Map sheet.
  // Set the same sampler object before downloading, avoiding shader recompiles.
  wallChart=fallback;
  wallChart.anisotropy=4;
  const im=new Image();
  im.onload=()=>{
    // Keep dimensions and image source stable even after WebGL allocated
    // immutable texture storage for the blank canvas.
    const canvas=wallChart.image;canvas.getContext('2d').drawImage(im,0,0,canvas.width,canvas.height);
    wallChart.needsUpdate=true;
  };
  // Public terrain rev22 survey, with the shared Swim Cove water and deck correction.
  im.src=new URL('../assets/ships/kit/cabin-island-chart.webp?v=1361',import.meta.url).href;
  return wallChart;
}
const cache=new Map();
export function cabinSurface(glass,lite){
  const key=glass?'glass':lite?'low':'fine';
  if(cache.has(key))return cache.get(key);
  const mat=new THREE.MeshStandardMaterial({name:'quarters.'+key,side:THREE.DoubleSide,roughness:glass ? .15 : .68,
    vertexColors:true,transparent:glass,opacity:glass ? .14 : 1,depthWrite:!glass});
  if(glass) mat.forceSinglePass=true;
  const island=glass?null:islandChartTexture();
  mat.customProgramCacheKey=()=> (!glass&&!lite?'quarters-v7-seal-':'quarters-v6-')+key;
  mat.onBeforeCompile=s=>{
    s.vertexShader=vertex+'\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      qP=position;qN=normal;qSize=aRoom;float encoded=floor(uv.x*.5);qStructure=step(10.,encoded);qKind=encoded-qStructure*10.;qUV=vec2(uv.x-encoded*2.,uv.y);`);
    if(glass){
      s.fragmentShader=varying+'\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),4.);
        float haze=.5+.5*sin(qP.y*4.3+sin(qP.x*4.+qP.z*3.));
        diffuseColor.a=.045+.27*rim+.026*haze;
        outgoingLight=mix(vec3(.22,.35,.44),vec3(.95,.68,.39),haze*.5)+rim*.34;
        #include <opaque_fragment>`);
    }else{
      s.uniforms.qIslandChart={value:island};
      if(!lite){
        s.uniforms.qPatina={value:joineryMap()};
        s.uniforms.qSeal={value:shipSeal('classic')};
      }
      if(!lite)s.fragmentShader='uniform sampler2D qPatina,qSeal;\n'+s.fragmentShader
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=kind==1.?.25+.24*speck.b:kind==0.||kind==6.?.39+.32*pores.b:.84;')
        .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor=kind==1.?.74:0.;')
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+bump);
      s.fragmentShader=varying+'\n'+surf+'\n'+s.fragmentShader
        .replace('#include <color_fragment>','#include <color_fragment>\n'+detail+(lite?'':microDetail+'\nif(kind==8.) diffuseColor.rgb=texture2D(qSeal,qUV).rgb;'))
        .replace('#include <opaque_fragment>',lighting+'\n#include <opaque_fragment>');
    }
  };
  cache.set(key,mat);return mat;
}

// Automatic palette follows the effective exterior; the decor tab controls
// placement, never overrides the captain's skin or paint.
const eliteStyles={golden:1,sunking:1,ghost:2,leviathan:2,poseidon:2,diamond:3,opal:3,celestial:4,kraken:2,flaming:5,commodore:4};
const safeColor=(x,fallback)=>typeof x==='string'&&/^#[a-f0-9]{6}$/i.test(x)||Number.isInteger(x)&&x>=0&&x<=0xffffff?new THREE.Color(x):new THREE.Color(fallback);
export function cabinPalette(skin,custom){
  const s=skin?.swatch||{},p=skin?.palette||{},id=skin?.id||'classic';
  const paint=custom&&id==='classic';
  const cloth=safeColor(paint?custom.hull:s.sail??p.sail,0x78432b);
  const wood=safeColor(paint?custom.hull:s.hull??p.wood,0x78432b);
  const trim=safeColor(paint?custom.trim:s.trim??p.trim,0xd2a257);
  const accent=safeColor(paint?custom.sails:s.stripe??p.stripe,0xa1743d);
  // Retain texture detail in deep blacks and highly saturated emissive skins.
  cloth.lerp(new THREE.Color(0x594b38),.11);
  const parts=skin?.parts||{};
  const structure=!!paint||id!=='classic';
  const boards=safeColor(paint?custom.hull:parts.plank??p.wood??s.hull,0x78432b);
  const deck=safeColor(paint?custom.deck??custom.hull:parts.deck??parts.plank??p.wood??s.hull,0x98704f);
  const film=id==='diamond'?1:id==='opal'?2:id==='celestial'?3:id==='ghost'?4:id==='golden'||id==='sunking'?5:0;
  const recipe=joinery(id);
  // Same authored theme in every high or compact cabin. Custom hull, trim
  // and sails are not overridden by the maker's default recipe.
  if(!paint && recipe){
    wood.set(recipe.wood);cloth.set(recipe.cloth);trim.set(recipe.trim);
    accent.set(recipe.accent);boards.set(recipe.wood);deck.set(recipe.deck);
  }
  return {id,cloth,wood,trim,accent,elite:eliteStyles[id]||0,structure,boards,deck,film};
}
const v3=c=>c.toArray().map(x=>x.toFixed(7)).join(',');
const colorTest=(name)=>'distance(diffuseColor.rgb,vec3('+v3(new THREE.Color(palette[name][0]))+'))<.011';
const themes=new WeakMap();
function themed(material,theme){
  const mat=material.clone();mat.name=material.name+'.ship-theme';
  const seals=material.name==='quarters.fine';
  mat.customProgramCacheKey=()=>material.customProgramCacheKey()+(seals?'-ship-theme-v4-seal':'-ship-theme-v3');
  const uniforms={qShipCloth:{value:theme.cloth},qShipWood:{value:theme.wood},qShipTrim:{value:theme.trim},qShipAccent:{value:theme.accent},qElite:{value:theme.elite},qShipBoards:{value:theme.boards},qShipDeck:{value:theme.deck},qStructureOn:{value:+theme.structure},qShipFilm:{value:theme.film}};
  if(seals)uniforms.qSeal={value:null};
  mat.onBeforeCompile=(shader,renderer)=>{
    material.onBeforeCompile(shader,renderer);
    if(seals)uniforms.qSeal.value??=shipSeal(theme.id);
    Object.assign(shader.uniforms,uniforms);
    shader.fragmentShader='uniform vec3 qShipCloth,qShipWood,qShipTrim,qShipAccent; uniform float qElite,qStructureOn,qShipFilm; uniform vec3 qShipBoards,qShipDeck;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        bool cabinUpper=qP.y>-.011 && qP.y<qSize.z && qP.z>=-.02 && qP.z<=qSize.y+.07;
        float cabinKind=floor(qKind+.5);
        bool cabinFabric=cabinKind==7. || (cabinKind==2. && (${colorTest('red')} || ${colorTest('blue')}));
        bool cabinPaint=cabinKind==0. && ${colorTest('paint')};
        bool cabinTimber=cabinKind==0. && (${colorTest('walnut')} || ${colorTest('teak')} || ${colorTest('ebony')});
        if(cabinUpper){
          if(cabinFabric) diffuseColor.rgb=qShipCloth;
          else if(cabinPaint) diffuseColor.rgb=mix(qShipWood,qShipAccent,.22);
          else if(cabinTimber) diffuseColor.rgb=mix(diffuseColor.rgb,qShipWood,qElite>.5?.46:.17);
          else if(cabinKind==1. && (${colorTest('brass')} || ${colorTest('gilding')})) diffuseColor.rgb=qShipTrim;
        }
        if(qStructureOn>.5 && qStructure>.5){
          // Structural boards retain the grain and distinct panel relief rather
          // than inheriting the unpainted furniture stain.
          float originalLight=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
          vec3 structurePaint=cabinKind==6.?qShipDeck:qShipBoards;
          diffuseColor.rgb=structurePaint*(.78+.44*smoothstep(.02,.36,originalLight));
        }`)
      .replace('vec3(.41,.222,.08),threadGold','qShipTrim,threadGold')
      .replace('vec3(.59,.385,.145),embroidery','qShipTrim,embroidery')
      .replace('#include <opaque_fragment>',`
        if(qStructureOn>.5 && qStructure>.5){
          // The same local timber grain continues underneath prestige finishes.
          // Cyan/violet prism and shell colours shift with view angle, not with
          // geometry or collision. The glass, metalwork and furniture are excluded.
          float prism=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),2.);
          float phase=dot(qP,vec3(.19,.33,.12))+.42*normal.x+.29*normal.y+.27*prism;
          vec3 spectrum=.5+.5*cos(6.283185*(phase+vec3(.0,.36,.67)));
          if(qShipFilm==1. || qShipFilm==2.){
            vec3 sheen=mix(vec3(.16,.31,.70),vec3(.75,.94,1.),spectrum);
            if(qShipFilm==2.)sheen=mix(vec3(.22,.48,.56),vec3(.95,.75,.98),spectrum);
            outgoingLight=mix(outgoingLight,sheen*(.48+.28*prism),.56)+sheen*(.09+.24*prism);
          }else if(qShipFilm==3.){
            vec3 nebula=mix(vec3(.025,.035,.15),vec3(.37,.09,.57),spectrum.r);
            outgoingLight=mix(outgoingLight,nebula,.45)+nebula*prism*.24;
          }else if(qShipFilm==4.)outgoingLight+=vec3(.035,.29,.13)*(.32+.7*prism);
          else if(qShipFilm==5.)outgoingLight+=vec3(.75,.43,.12)*(.15+.58*prism);
        }
        if(cabinUpper && qElite>0.5){
          // Distinct jacquard motifs, sewn metallic threads and fine inlay.
          // Derivative fade keeps them stable on mobile and at oblique angles.
          vec2 m=qUV*vec2(8.,12.);
          float f=1.-smoothstep(.02,.20,length(fwidth(m)));
          float ray=abs(sin(6.*atan(qUV.y-.5,qUV.x-.5)));
          float wave=abs(sin(m.x*3.14159+sin(m.y*1.7)));
          vec2 cell=abs(fract(m)-.5);
          float motif=qElite<1.5?1.-smoothstep(.13,.21,ray):
            qElite<2.5?1.-smoothstep(.06,.16,wave):
            qElite<3.5?1.-smoothstep(.03,.09,abs(cell.x+cell.y-.36)):
            qElite<4.5?1.-smoothstep(.06,.14,min(length(cell),abs(cell.x-cell.y)+max(cell.x,cell.y)*.3)):
            1.-smoothstep(.06,.16,abs(sin(m.y*3.2+sin(m.x*4.8))));
          if(cabinFabric)
            outgoingLight+=qShipAccent*motif*f*.24+qShipTrim*motif*f*.13;
          if(cabinKind==1.)outgoingLight+=qShipTrim*.09;
          if(cabinKind==5.)outgoingLight=mix(outgoingLight,qShipAccent*1.8+vec3(.55,.38,.24),.45);
          if(cabinPaint)outgoingLight+=qShipAccent*motif*f*.09;
          if(cabinTimber && qP.y>2.3 && qP.y<qSize.z-.35 && qP.z>qSize.y-.25) outgoingLight+=qShipTrim*motif*f*.11;
        }
        #include <opaque_fragment>`);
  };
  return {mat,uniforms};
}
export function applyCabinTheme(ship,skin,custom){
  const fitting=ship?.getObjectByName?.('quarters.fittings'),stock=fitting?.userData.cabinMaterial;
  if(!stock)return false;
  const theme=cabinPalette(skin,custom);
  const names=['quarters.chart-display','portLeaf','starboardLeaf','store.left','store.right'];
  for(const mesh of [fitting,...names.map(k=>ship.getObjectByName(k))].filter(Boolean)){
    // Default doors retain the stock look; a changed skin has an isolated
    // theme material per movable leaf. Resetting uses the existing stock again.
    const leaf=mesh!==fitting&&mesh.name!=='quarters.chart-display';
    if(leaf&&!theme.structure&&!themes.has(mesh))continue;
    let entry=themes.get(mesh);
    if(!entry){
      entry=themed(mesh.userData.cabinMaterial,theme);themes.set(mesh,entry);
      mesh.material=entry.mat;
      const previous=mesh.userData.dispose;
      mesh.userData.dispose=()=>{entry.mat.dispose();previous?.();themes.delete(mesh);};
    }else{
      for(const [k,v] of [['qShipCloth',theme.cloth],['qShipWood',theme.wood],['qShipTrim',theme.trim],['qShipAccent',theme.accent],['qShipBoards',theme.boards],['qShipDeck',theme.deck]])entry.uniforms[k].value.copy(v);
      if(entry.uniforms.qSeal)entry.uniforms.qSeal.value=shipSeal(theme.id);
      entry.uniforms.qElite.value=theme.elite;
      entry.uniforms.qStructureOn.value=+theme.structure;entry.uniforms.qShipFilm.value=theme.film;
    }
    if(leaf)mesh.material=theme.structure?entry.mat:mesh.userData.cabinMaterial;
  }
  const group=ship.getObjectByName('captain-quarters');if(group)group.userData.theme=theme;
  for(const object of group?.getObjectByName('cabin-decor-props')?.children||[])object.material.color.copy(theme.trim);
  return true;
}
// Three physical arrangements and optional wall-mounted compass medallions.
// The actual existing island chart is movable. None of these invade the
// walkable floor, hatch, furniture, doorway or access/interaction volumes.
export const CABIN_DECOR=Object.freeze([
  {id:'original',label:'Original layout',hex:0xc49957,chart:0,crest:0},
  {id:'raised-chart',label:'Raise island chart',hex:0xc49957,chart:.74,crest:0},
  {id:'port-compass',label:'Add port compass',hex:0xc49957,chart:0,crest:-1},
  {id:'center-compass',label:'Move compass above door',hex:0xc49957,chart:0,crest:1},
  {id:'gallery',label:'Raised chart + port compass',hex:0xc49957,chart:.74,crest:-1}
].map(Object.freeze));
let selectedDecor='original';const sessionByWallet=new Map();
const decorKey=wallet=>/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(wallet||'')?'pfp_cabin_layout_v2:'+wallet:null;
const localDecorStorage=()=>{try{return globalThis.localStorage;}catch{return null;}};
export function cabinDecorSaved(wallet,storage=localDecorStorage()){
  const key=decorKey(wallet);if(!key)return null;
  try{const id=storage?.getItem(key);return CABIN_DECOR.some(d=>d.id===id)?id:null;}catch{return null;}
}
export const cabinDecorStyle=(wallet,storage)=>decorKey(wallet)?sessionByWallet.get(wallet)||cabinDecorSaved(wallet,storage)||'original':selectedDecor;
export function clearCabinDecorSession(){selectedDecor='original';sessionByWallet.clear();}
export function applyCabinDecor(ship,id=selectedDecor){
  const spec=CABIN_DECOR.find(x=>x.id===id),group=ship?.getObjectByName?.('captain-quarters');
  const chart=group?.getObjectByName('quarters.chart-display'),room=ship?.userData.captainRoute?.room;
  if(!spec||!room||!chart)return false;
  chart.position.y=spec.chart;
  const old=group.getObjectByName('cabin-decor-props');
  if(old?.userData.crest===spec.crest)return true;
  if(old){old.userData.dispose();old.removeFromParent();}
  if(!spec.crest)return true;
  const props=new THREE.Group();props.name='cabin-decor-props';props.userData.crest=spec.crest;
  const x=spec.crest<0?-(room.half+.20+.69)/2:0,y=room.height-.48,z=room.length-.17;
  const mat=new THREE.MeshStandardMaterial({color:group.userData.theme?.trim??0xc49957,roughness:.37,metalness:.48});
  const face=new THREE.Mesh(new THREE.TorusGeometry(.17,.018,6,24),mat);face.position.set(x,y,z);props.add(face);
  const positions=[];
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,r=i%2?.093:.145,dx=Math.sin(a),dy=Math.cos(a);
    positions.push(x+dx*r,y+dy*r,z-.02,x+dy*.034,y-dx*.034,z-.02,x-dy*.034,y+dx*.034,z-.02);
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.computeVertexNormals();
  mat.side=THREE.DoubleSide;props.add(new THREE.Mesh(geometry,mat));
  props.traverse(o=>{o.userData.noMerge=true;o.userData.sharedGeo=true;});
  props.userData.dispose=()=>{props.traverse(o=>o.geometry?.dispose());mat.dispose();};
  group.add(props);return true;
}
export function setCabinDecorStyle(ship,id,wallet,storage=localDecorStorage()){
  if(!applyCabinDecor(ship,id))return false;
  const key=decorKey(wallet);if(key){sessionByWallet.set(wallet,id);try{storage?.setItem(key,id);}catch{}}else selectedDecor=id;
  return true;
}
