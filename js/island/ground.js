// Island terrain only. All chunk LODs, including editor rebuilds, share one
// material and one repeating texture array. The mesh owns its original weights.
import * as THREE from 'three';
import { gfxFlags } from '../phoneMode.js';

const sets = new Map();
export const groundTier = (low,compact=gfxFlags.compact) => low ? (compact ? 128 : 256) : 512;
export const groundEnabled = typeof location === 'undefined' || new URLSearchParams(location.search).get('ground') !== '0';

function makeTexture(bytes, size, layers) {
  const tex = new THREE.DataArrayTexture(bytes, size, size, layers);
  tex.name = 'Island strata ' + size;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = size === 512 ? 4 : (size === 256 ? 2 : 1);
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

// A single decode per tier. Only the desktop strip has signed slope / relief
// planes. Decode away from the render loop, then let WebGL build separate mips
// per layer. Lobby entry and the walk controller never await the art.
async function decode(size, layers) {
  const url = new URL('../../assets/island/tex/island-ground-1-' + size + '.jpg', import.meta.url);
  const image = await new THREE.ImageLoader().loadAsync(url.href);
  if (image.naturalWidth !== size || image.naturalHeight !== size * layers) {
    throw new Error('Incorrect island material dimensions');
  }
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size * layers;
  try {
    const ctx = canvas.getContext('2d',{alpha:false,willReadFrequently:true});
    ctx.drawImage(image,0,0);
    const pixels = ctx.getImageData(0,0,size,size*layers).data;
    return makeTexture(new Uint8Array(pixels.buffer,pixels.byteOffset,pixels.byteLength),size,layers);
  } finally {
    canvas.width = canvas.height = 1;
  }
}

export function groundSet(low) {
  const size = groundTier(low);
  if (sets.has(size)) return sets.get(size);
  const layers = low ? 7 : 13;
  const neutral = makeTexture(new Uint8Array(4*layers).fill(128),1,layers);
  const uniforms = {uGround:{value:neutral},uGroundReady:{value:0}};
  const item = {size,layers,uniforms,ready:Promise.resolve(false)};
  sets.set(size,item);
  if (typeof document !== 'undefined') {
    item.ready = decode(size,layers).then(tex=>{
      uniforms.uGround.value = tex;
      uniforms.uGroundReady.value = 1;
      neutral.dispose();
      return true;
    }).catch(error=>{
      sets.delete(size); // a later visit can retry a transient failure
      console.warn('[island] Ground art unavailable, using painted terrain',error);
      return false;
    });
  }
  return item;
}

export function groundMaterial(base,low,gate=null,canopy=null) {
  if (!groundEnabled || !base?.isMaterial) return base;
  const set = groundSet(low);
  const mat = low ? new THREE.MeshLambertMaterial({vertexColors:true}) :
    new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87,metalness:0});
  mat.name = 'Island ground';
  const lamps = gate && !(typeof location!=='undefined' && /[?&]skullGate=0(?:&|$)/.test(location.search));
  // Retain the exact road, surf, nanSafe and outdoor-weather hooks the dock
  // supplied. islandSurface selects the terrain-only program at compile time.
  mat.onBeforeCompile = (s,r) => {
    s.islandGround = set.uniforms;
    base.onBeforeCompile(s,r);
    if(canopy){
      Object.assign(s.uniforms,canopy);
      // Match the static canopy shade across terrain LODs. Inside the native
      // High shadow range retain only gentle contact occlusion; gradually
      // take over as the detailed tree shadows disappear.
      s.fragmentShader='uniform sampler2D uCanopyOcclusion;\nuniform vec4 uCanopyBounds;\n'+s.fragmentShader.replace(
        '#include <alphatest_fragment>',`#include <alphatest_fragment>
          float canopyCover=texture2D(uCanopyOcclusion,(vOP.xz-uCanopyBounds.xy)*uCanopyBounds.zw).r;
          float canopyWeight=${low?'.54':'.16+.38*smoothstep(9.,44.,length(vViewPosition))'};
          diffuseColor.rgb*=1.-canopyCover*canopyWeight*smoothstep(.2,2.5,vOP.y);
        `);
    }
    if (lamps) {
      // Flame baskets in skullSconces.js, after the portal's half turn.
      // A short warm spill on the threshold uses the real gate elevation.
      s.uniforms.uGateCenter={value:new THREE.Vector3(gate.x,gate.y+2.72,gate.z-9.17)};
      s.fragmentShader='uniform vec3 uGateCenter;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        vec3 lampDelta=vOP-uGateCenter;
        lampDelta.x=abs(lampDelta.x)-5.63;
        float lampDist=dot(lampDelta,lampDelta);
        float spill=max(0.,1.-lampDist/38.);
        totalEmissiveRadiance+=vec3(1.,.348,.082)*diffuseColor.rgb*(3.4*spill*spill/(1.+.16*lampDist));
      `);
    }
    if (!low && s.fragmentShader.includes('float wxWet=')) {
      s.fragmentShader=s.fragmentShader.replace('#include <lights_physical_fragment>',
        'roughnessFactor=mix(roughnessFactor,.31,wxWet);\n#include <lights_physical_fragment>');
    }
  };
  mat.customProgramCacheKey = ()=>'island_ground_1_'+set.size+(lamps?'_gate_':'_')+(canopy?'canopy_':'')+base.customProgramCacheKey();
  return mat;
}

function declarations(low) {
  return `
uniform highp sampler2DArray uGround;
uniform float uGroundReady;
varying float vMat; varying vec3 vOP; varying vec3 vON; varying vec4 vW0; varying vec4 vW1;
struct Stratum { vec3 pigment; vec3 slope; float height; };
vec3 groundFetch(vec2 p,float l,vec2 dx,vec2 dy){
  return textureGrad(uGround,vec3(p,l),dx,dy).rgb;
}
// Slopes are in object space. Reorient them by the same two projection
// vectors as colour. Explicit gradients keep mips valid at splat edges.
Stratum groundTile(float l,vec3 q,vec3 dx,vec3 dy,vec3 u,vec3 v,float scale,float blend){
  vec2 p=vec2(dot(q,u),dot(q,v))*scale;
  vec2 x=vec2(dot(dx,u),dot(dx,v))*scale;
  vec2 y=vec2(dot(dy,u),dot(dy,v))*scale;
  vec3 c=groundFetch(p,l,x,y);
  ${low ? `
  if((l==1.||l==3.||l==4.) && blend>.025) {
    mat2 turn=l==3.?mat2(-.808,.102,.102,.808):mat2(.264,.744,-.744,.264);
    vec3 alt=groundFetch(turn*p+vec2(.271,.723),l,turn*x,turn*y);
    float t=smoothstep(.08,.92,blend);
    c=.5+(mix(c,alt,t)-.5)*inversesqrt(1.-1.54*t*(1.-t));
  }
  return Stratum(c,vec3(0.),dot(c,vec3(.25,.65,.10)));
  ` : `
  vec3 relief=groundFetch(p,l+7.,x,y);
  vec2 g=relief.rg-.502;
  // Interleave irregular patches at two unrelated scales and azimuths.
  // Never rotate harbour paving, or turn the bedded rock strata upright.
  if(blend>.002){
    mat2 turn=l==3.?mat2(-.992,.126,.126,.992):mat2(.383,.924,-.924,.383);
    mat2 secondary=turn*.713;
    vec2 b=secondary*p+vec2(.271,.723);
    vec3 alt=groundFetch(b,l,secondary*x,secondary*y);
    vec3 h=groundFetch(b,l+7.,secondary*x,secondary*y);
    float t=smoothstep(.03,.97,blend+1.16*blend*(1.-blend)*(h.b-relief.b));
    c=.5+(mix(c,alt,t)-.5)*inversesqrt(1.-1.54*t*(1.-t));
    g=mix(g,(h.rg-.502)*turn,t);
    relief.b=mix(relief.b,h.b,t);
  }
  return Stratum(c,u*g.x+v*g.y,relief.b);
  `}
}
void addBed(inout Stratum sum,inout float total,Stratum s,float amount,vec3 tint,float relief){
  // Height has most influence at a boundary. A zero-painted layer never bleeds in.
  float w=amount*amount*(.35+1.30*s.height);
  vec3 grain=clamp(s.pigment*2.,vec3(.12),vec3(1.98));
  sum.pigment+=tint*grain*mix(vec3(1.),grain,.62)*w;
  sum.slope+=s.slope*relief*w;
  sum.height+=s.height*w;
  total+=w;
}
`;
}

function groundColor({low,road,harbor,dive,swash,lib}) {
  return `
const int isM=13;
float groundRough=.9;
vec3 groundGradient=vec3(0.);
vec3 gx=dFdx(vOP),gy=dFdy(vOP);
vec3 n=normalize(vON);
vec3 tri=pow(abs(n),vec3(5.));
tri/=max(.001,tri.x+tri.y+tri.z);
const vec3 X=vec3(1.,0.,0.), Y=vec3(0.,1.,0.), Z=vec3(0.,0.,1.);
// The two masks are linear distances in island space. Resolve the edge
// in the fragment, with a footprint for shallow camera angles.
vec2 pathField=${road?'texture2D(uRoad,(vOP.xz-uRoadUV.xy)*uRoadUV.zw).rg':'vec2(0.)'};
vec2 pathAA=min(vec2(.18),.5*fwidth(pathField));
// 8 cm edge, anti-aliased in screen space. Use the actual triangle
// for the cliff cut so a steep bank normal cannot stain adjacent paving.
float faceUp=abs(cross(gx,gy).y)/max(1.e-12,length(cross(gx,gy)));
float roadWeight=smoothstep(.49-pathAA.x,.51+pathAA.x,pathField.r)*smoothstep(.74,.83,faceUp);
float earthWeight=smoothstep(.335-pathAA.y,.635+pathAA.y,pathField.g)*smoothstep(.72,.88,n.y);
float harbor=${harbor?'harborPaint(vOP)':'0.'};
float shoreSand=harbor*(1.-smoothstep(-625.,-610.,vOP.x))*smoothstep(.05,.22,vOP.y)
  *(1.-smoothstep(.08,.58,vW1.z))*smoothstep(.12,.78,vW0.x+vW0.y)*(1.-smoothstep(4.3,6.8,vOP.y));
if(uGroundReady>.5){
  // All coordinates are in island metres, independent of streaming cell, world
  // origin and camera. Large climate patches remain after the small grains mip out.
  vec2 land=vOP.xz+vOP.y*vec2(.51,-.42);
  vec3 climate=texture(uGround,vec3(land*.0069,6.)).rgb;
  vec3 stain=texture(uGround,vec3(land*.0337+climate.rg*.039,6.)).rgb;
  vec3 chip=texture(uGround,vec3((vOP.xz+vOP.y*vec2(-.31,.77))*.218,6.)).rgb;
  float patchKey=smoothstep(.26,.74,.59*stain.g+.21*climate.b+.20*chip.r);
  float scatter=(stain.b-.5)*.69+(chip.g-.5)*.83+(climate.g-.5)*.44;
  float speck=chip.b-.5;
  // Use only low-frequency channels for UV drift. The blue channel is
  // high frequency and belongs exclusively to pigment and mask breakup.
  vec3 q=vOP+(climate.rgr-.5)*.71+(stain.grg-.5)*.043;
  vec3 dx=dFdx(q),dy=dFdy(q);
  float up=clamp(n.y,0.,1.);
  float sand=vW0.x+vW0.y;
  float grit=vW0.w;
  float turf=vW0.z;
  float forest=vW1.w;
  float rock=vW1.x+vW1.y;
  float roadEdge=roadWeight;
  float pave=mix(vW1.z,1.,roadEdge);
  // Sharpen the walk without the hard zigzags of the 4 m paint grid.
  float earthEdge=grit*(1.-grit)*(scatter+.20*(climate.b-.5));
  grit=max(0.,grit+earthEdge);
  turf*=max(.03,1.-.79*scatter);
  forest*=max(.03,1.+.82*scatter);
  rock*=max(.05,1.+.95*(chip.r-.5)+.62*(stain.r-.5));
  sand*=max(.07,1.-.72*(chip.r-.5));
  // Retain the original editor paint and water masks. Gently expose rock on
  // steep mixed banks, still giving the path and paving precedence.
  float scarp=(1.-smoothstep(.41,.79,up))*smoothstep(.01,.33,rock);
  rock+=scarp*.40;
  float verge=1.-earthWeight;
  sand*=verge;turf*=verge;forest*=verge;rock*=verge;
  grit=mix(grit,1.,earthWeight);
  float free=1.-roadEdge;
  sand*=free;grit*=free;turf*=free;forest*=free;rock*=free;
  float moist=clamp(vW0.y/max(.001,vW0.x+vW0.y),0.,1.);
${low || gfxFlags.ultra ? `  float seep=1.-smoothstep(.34,1.41,vOP.y+.39*(stain.r-.5)+.19*speck);` : `  float tideEdge=vOP.y+.57*(stain.r-.5)+.29*speck+.33*(climate.g-.5);
  float seep=1.-smoothstep(.46,1.97,tideEdge);`}
  moist=max(moist,seep*smoothstep(-1.6,.06,vOP.y));
  vec2 summit=(vOP.xz-vec2(93.,176.))/vec2(51.,61.);
  float peak=1.-smoothstep(.31,1.,dot(summit,summit));
  float damp=smoothstep(.42,.73,.49*climate.r+.34*stain.b+.17*chip.r);
  float total=0.;
  Stratum sum=Stratum(vec3(0.),vec3(0.),0.);
  if(sand>.014){
    Stratum s=groundTile(0.,q,dx,dy,vec3(.941,0.,.338),vec3(-.338,0.,.941),.391,patchKey);
${low || gfxFlags.ultra ? `    vec3 dry=mix(vec3(${gfxFlags.ultra&&!low?`.584,.398,.224`:`.635,.476,.294`}),vec3(${gfxFlags.ultra&&!low?`.85,.69,.48`:`.83,.69,.48`}),stain.r);
    vec3 wet=mix(vec3(${gfxFlags.ultra&&!low?`.209,.138,.083`:`.139,.103,.071`}),vec3(${gfxFlags.ultra&&!low?`.348,.261,.173`:`.313,.248,.151`}),climate.g);` : `    vec3 dry=mix(vec3(.584,.398,.224),vec3(.85,.69,.48),stain.r);
    vec3 wet=mix(vec3(.209,.138,.083),vec3(.348,.261,.173),climate.g);
    float strand=(1.-smoothstep(.08,.62,abs(tideEdge-1.42)))*smoothstep(.32,.68,chip.g);
    wet*=1.-.31*strand;
    dry*=1.-.12*strand;`}
    addBed(sum,total,s,sand,mix(dry,wet,moist),.49-.29*moist);
  }
  if(grit>.014){
    Stratum s=groundTile(1.,q,dx,dy,vec3(.967,0.,.255),vec3(-.255,0.,.967),.527,patchKey);
    // Trail shoulders can be almost vertical. Blend in side projections
    // before the top projection would stretch into a streak.
    if(tri.y<.96) {
      float fx=tri.x/(tri.x+tri.z);
      Stratum a=groundTile(1.,q,dx,dy,Z,-Y,.477,0.);
      Stratum b=groundTile(1.,q,dx,dy,X,-Y,.525,0.);
      float amount=1.-smoothstep(.18,.96,tri.y);
      s.pigment=mix(s.pigment,mix(b.pigment,a.pigment,fx),amount);
      s.slope=mix(s.slope,mix(b.slope,a.slope,fx),amount);
      s.height=mix(s.height,mix(b.height,a.height,fx),amount);
    }
    vec3 soil=mix(vec3(.156,.091,.046),vec3(.38,.246,.137),.66*climate.g+.34*stain.r);
    soil=mix(soil,vec3(.298,.218,.145),peak*.54)*(1.-damp*.32);
    addBed(sum,total,s,grit,soil,1.09);
  }
  if(turf>.014){
    Stratum s=groundTile(2.,q,dx,dy,X,Z,.63,1.-patchKey);
    float dry=smoothstep(.31,.73,climate.g*.68+stain.r*.32-.11*damp);
    vec3 green=mix(vec3(.069,.129,.039),vec3(.237,.219,.082),dry);
    green=mix(green,vec3(.113,.075,.038),smoothstep(.60,.81,.68*stain.b+.32*chip.g));
    addBed(sum,total,s,turf,green,.83);
  }
  if(forest>.014){
    Stratum s=groundTile(4.,q,dx,dy,vec3(.943,0.,.333),vec3(-.333,0.,.943),.608,patchKey);
    vec3 peat=mix(vec3(.112,.066,.034),vec3(.059,.098,.029),smoothstep(.33,.70,stain.g));
    addBed(sum,total,s,forest,peat*(1.16-.39*damp),.98);
  }
  if(rock>.014){
    // Deposited shelves follow height on cliffs. On top, the same limestone
    // weathers through the soil and catches moss in protected pockets.
    vec3 wall=q;wall.y+=q.x*.073-q.z*.115;
    vec3 wx=dx,wy=dy;wx.y+=dx.x*.073-dx.z*.115;wy.y+=dy.x*.073-dy.z*.115;
    Stratum slab=Stratum(vec3(0.),vec3(0.),0.);
    if(tri.y>.004){
      Stratum h=groundTile(3.,q,dx,dy,X,Z,.273,patchKey);
      slab=Stratum(h.pigment*tri.y,h.slope*tri.y,h.height*tri.y);
    }
    if(tri.x>.004){
      Stratum h=groundTile(3.,wall,wx,wy,Z,-Y,.223,patchKey);
      slab.pigment+=h.pigment*tri.x;slab.slope+=h.slope*tri.x;slab.height+=h.height*tri.x;
    }
    if(tri.z>.004){
      Stratum h=groundTile(3.,wall,wx,wy,X,-Y,.224,patchKey);
      slab.pigment+=h.pigment*tri.z;slab.slope+=h.slope*tri.z;slab.height+=h.height*tri.z;
    }
    float face=clamp(vW1.y/max(.001,vW1.x+vW1.y),0.,1.);
    vec3 lime=mix(vec3(.10,.113,.111),vec3(.33,.298,.244),smoothstep(.24,.83,.55*climate.r+.45*stain.g));
    lime=mix(lime,lime*vec3(1.10,.935,.78),face*.66);
    lime*=1.-.29*peak;
    float moss=smoothstep(.52,.78,.42*climate.b+.3*stain.b+.20*chip.g+.20*up-.15*slab.height);
    lime=mix(lime,vec3(.059,.083,.027),moss*.79);
    addBed(sum,total,slab,rock,lime,1.18);
  }
  if(pave>.014){
    // Never vary tile frequency along a walk. Multiplying an absolute
    // coordinate by a changing scale used to stretch stones at the hill.
    Stratum s;
    vec3 paving=${lib?'plazaStone':'vec3(.323,.321,.313)'};
    ${lib?`
    if(uLibOn>.5){
      vec2 p=vOP.xz*.5;
      vec4 stone=textureGrad(uLib,vec3(p,4.),gx.xz*.5,gy.xz*.5);
      // Keep mortar and crisp stone faces. Subtract the repeating broad
      // blemish at a 25 cm scale before applying island-scale colour.
      vec3 mean=textureLod(uLib,vec3(.5,.5,4.),12.).rgb;
      float level=log2(float(textureSize(uLib,0).x))-3.;
      vec3 local=textureLod(uLib,vec3(p,4.),level).rgb;
      float correct=1.-smoothstep(.065,.14,max(length(gx.xz),length(gy.xz))*.5);
      stone.rgb+=clamp(mean-local,vec3(-.072),vec3(.072))*(.91*correct);
      paving=walkSetts(paving,stone);
      vec3 relief=vec3(0.);
      ${low?'':`
      if(length(vViewPosition)<31.){
        vec2 dt=1./vec2(textureSize(uLib,0).xy);
        float h1=textureGrad(uLib,vec3(p+vec2(dt.x,0.),4.),gx.xz*.5,gy.xz*.5).a;
        float h2=textureGrad(uLib,vec3(p+vec2(0.,dt.y),4.),gx.xz*.5,gy.xz*.5).a;
        relief=vec3(h1-stone.a,0.,h2-stone.a)*.84*(1.-smoothstep(18.,31.,length(vViewPosition)));
      }`}
      s=Stratum(vec3(.5),relief,.5+(stone.a-.5)*.33);
    }else`:''}
    { s=groundTile(5.,vOP,gx,gy,X,Z,.5,0.); }
    // A flush dressed edge with a slim recessed joint. Derive the band
    // from the union so no diagonal seams cut across intersections.
    float aa=pathAA.x;
    float rim=1.-smoothstep(.568-aa,.578+aa,pathField.x);
    float seam=1.-smoothstep(.002+aa,.008+aa,abs(pathField.x-.579));
    paving*=1.+(.074*rim-.235*seam)*(1.-smoothstep(.008,.042,aa));
    addBed(sum,total,s,pave,paving,1.14);
  }
  float inv=1./max(.0001,total);
  float cavity=clamp(sum.height*inv,0.,1.);
  vec3 ground=sum.pigment*inv;
  // Preserve the baked field tint, depth rolloff and locally painted hues
  // by comparing the incoming vertex colour with its linear reference.
  vec3 ref=vW0.x*vec3(.76,.62,.445)+vW0.y*vec3(.35,.25,.16)+vW0.z*vec3(.198,.30,.117)+vW0.w*vec3(.376,.254,.165)
    +vW1.x*vec3(.25,.253,.231)+vW1.y*vec3(.275,.238,.188)+vW1.z*vec3(.474,.44,.386)+vW1.w*vec3(.117,.198,.095);
  vec3 paint=clamp(diffuseColor.rgb/max(vec3(.006),ref),vec3(.46),vec3(1.64));
  ground*=mix(vec3(1.),paint,mix(.43,.95,1.-smoothstep(-5.,0.,vOP.y))*(1.-roadEdge));
  ground*=mix(clamp(.97+.38*(climate.r-.5)+.44*(stain.r-.5)+.34*speck+.31*(cavity-.5),.45,1.50),1.,pave*.79);
  ground*=1.+pave*(.17*(climate.g-.5)+.085*(stain.g-.5));
  ${low?'':`
  float detail=1.-smoothstep(4.,21.,length(vViewPosition));
  vec3 grain=texture(uGround,vec3((vOP.xz+vOP.y*vec2(.53,-.77))*1.71,6.)).rgb-.5;
  ground*=1.+detail*(1.-.81*pave)*(grain.b*.46+grain.g*.29);
  groundGradient=sum.slope*inv*(1.-smoothstep(28.,105.,length(vViewPosition)));
  groundRough=clamp(.93-.077*rock-.19*pave-.47*moist*sand+.092*(stain.g-.5)+.14*(.5-cavity),.32,.99);
  `}
  // Ground is layer 13. Its fractional part carries cavity occlusion on
  // disturbed beach vertices, with no projected decal or separate shader.
  diffuseColor.rgb=ground*(1.-clamp(vMat-13.,0.,.91));
  ${dive ? `
  vec2 reefP=vOP.xz-vec2(-663.,-316.);
  if(vOP.y<-.45 && dot(reefP,reefP)<384.){
    vec2 reefLocal=reefP/vec2(13.,18.);
    float reefBlend=(1.-smoothstep(.58,1.12,dot(reefLocal,reefLocal)))*smoothstep(.45,2.2,-vOP.y);
    float ripplePhase=reefP.y*2.50+reefP.x*.71+.69*sin(reefP.x*.57)+.36*sin(reefP.y*.33);
    float trench=1.-smoothstep(.19,.44,abs(reefLocal.x+.085*sin(reefP.y*.25)));
    float cover=smoothstep(.22,.81,abs(reefLocal.x)+.46*(1.-tri.y)+.26*(stain.b-.5))*(1.-.82*trench);
    vec3 beds=mix(vec3(.30,.275,.19)*(1.+.16*sin(ripplePhase)),vec3(.144,.163,.118),cover);
    float lightFall=1.-.46*smoothstep(3.5,12.,-vOP.y);
    beds*=mix(vec3(.68,.91,.98),vec3(1.),lightFall)*lightFall*(.56+.88*cavity);
    diffuseColor.rgb=mix(diffuseColor.rgb,beds,reefBlend*.78);
  }
  ` : ''}
} else if(roadWeight>.01||earthWeight>.01) {
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.376,.254,.165),earthWeight);
  diffuseColor.rgb=mix(diffuseColor.rgb,${lib?'plazaStone':'vec3(.323,.321,.313)'},roadWeight);
}
${swash ? `
if(shoreSand>.001){
  vec2 d=vec2(.5,1.);
  ${swash}
  groundGradient*=clamp(2.*d.y-1.,0.,1.);
}
` : ''}
`;
}

const NORMAL=`
// Convert an object-space slope to a view-space surface gradient. Geometry
// derivatives only, so an abrupt change in pigment cannot create a false ridge.
vec3 ax=dFdx(-vViewPosition),ay=dFdy(-vViewPosition);
vec3 rx=cross(ay,normal),ry=cross(normal,ax);
float jac=dot(ax,rx);
vec3 slope=(dot(groundGradient,gx)*rx+dot(groundGradient,gy)*ry)*sign(jac)/max(1.e-8,abs(jac));
normal=normalize(normal+slope*min(1.,.91/max(length(slope),1.e-5)));
`;

export function shadeGround(s,options) {
  const {low,coast,caustics,light}=options;
  Object.assign(s.uniforms,s.islandGround);
  s.fragmentShader=s.fragmentShader
    .replace('#include <common>','#include <common>\n'+declarations(low)+(options.lib||'')+coast+caustics)
    .replace('#include <color_fragment>','#include <color_fragment>\n'+groundColor(options))
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=groundRough;')
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(low?'':NORMAL))
    .replace('#include <opaque_fragment>',light+'\n#include <opaque_fragment>');
}
