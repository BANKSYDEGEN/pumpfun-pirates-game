// Waterfall Hill. The reservoir and the spilling sheet share their lip vertices.
// Everything is built in foot coordinates, including the animated effects.
import * as T from 'three';
import { SUMMIT as S, summitWaterY, summitDistance, summitAxis } from '../summit.js';

const clamp = x => Math.max(0, Math.min(1, x));
const ease = (a,b,v) => { const t=clamp((v-a)/(b-a));return t*t*(3-2*t); };
const rand = i => { const a=Math.sin(748.91*i+19.38)*3542.2301;return a-Math.floor(a); };
const lipY=summitWaterY(S.lipX,S.lipZ);
const flowWidth=low=>low?12:24;
// Signed travel time in seconds. The derivative on the last metre of the
// chute matches the jet's initial horizontal speed dz/dt at release.
const flightTime=lakeY=>Math.sqrt(2*(lipY-lakeY+.6)/9.81);
export function spillTime(d,lakeY){
  return d*(flightTime(lakeY)/24.35-.010*d+.00015*d*d);
}
function crestNormals(g){
  const {position,normal}=g.attributes;
  for(let i=0;i<position.count;i++){
    if(Math.abs(position.getZ(i)-S.lipZ)<.0001)normal.setXYZ(i,0,1,0);
  }
  return g;
}

// Four independent periodic fields on a tiny, filtered tile. The GPU performs
// the interpolation and mip filtering. No screen captures or refraction pass.
function noiseTile(){
  const side=128, data=new Uint8Array(side*side*4);
  let n=13195;
  for(let i=0;i<data.length;i++){
    n^=n<<13;n^=n>>>17;n^=n<<5;
    data[i]=n>>>24;
  }
  const map=new T.DataTexture(data,side,side);
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

function surface(pos,uv,index,extra) {
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(extra)g.setAttribute('water',new T.Float32BufferAttribute(extra,3));
  g.setIndex(index);
  g.computeVertexNormals();
  g.computeBoundingSphere();g.boundingSphere.radius+=2;
  return g;
}

// A clipped grid, overlapping the banks where the 4m terrain lattice
// interpolates across bends. The last row is the first row of the curtain.
export function headwaterGeometry(H,low,far=false){
  const p=[],uv=[],idx=[],attributes=[];
  const dx=far?2:low?1:.5,dz=far||low?2:1;
  const rows=(S.lipZ-S.z+22)/dz,cols=48/dx;
  const at=new Int32Array((rows+1)*(cols+1)).fill(-1);
  for(let j=0;j<=rows;j++){
    const z=S.lipZ+(j-rows)*dz;
    const channel=ease(-241,-224,z);
    const mid=S.x+(summitAxis(z)-S.x)*channel;
    for(let i=0;i<=cols;i++){
      const x=S.x-24+i*dx,d=summitDistance(x,z);
      if(d>(far?3.5:2.4)||j===rows&&Math.abs(x-S.lipX)>S.lipWidth/2)continue;
      const y=summitWaterY(x,z),depth=y-H(x,z);
      at[j*(cols+1)+i]=p.length/3;
      p.push(x,y,z);
      uv.push(x-mid, z-S.lipZ);
      attributes.push(depth,d,channel);
    }
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=j*(cols+1)+i,b=a+cols+1;
    const [nw,ne,sw,se]=[at[a],at[a+1],at[b],at[b+1]];
    if(nw>=0&&sw>=0&&ne>=0)idx.push(nw,sw,ne);
    if(ne>=0&&sw>=0&&se>=0)idx.push(ne,sw,se);
  }
  return crestNormals(surface(p,uv,idx,attributes));
}

// Gravity increases the distance travelled between successive rows. Side
// braids split from the shoulders of the main jet and rejoin in the plunge.
function jet(lakeY,u,t,side=0){
  const lane=2*u-1, fan=ease(0,.75,t);
  let x=lane*(S.lipWidth*.5+3*fan);
  if(side)x=side*(4.45+3.9*fan+.46*Math.sin(7*t+side)*fan)+lane*(.87+fan*.56);
  const gust=Math.sin(t*5.3+x*.58)*.29*t;
  const flute=(Math.sin(1.7*x)+.6*Math.sin(3.52*x+1.45))*ease(0,.31,t);
  const y=lipY-(lipY-lakeY+.6)*t*t;
  const z=S.lipZ+(21*t+3.35*t*(1-t)) + .42*flute + (side ? 1.95*ease(.11,.6,t)*(1-ease(.64,1,t)) : 0);
  return [S.lipX+x+gust,y,z];
}
function fallGeometry(lakeY,low,sides=false){
  const p=[],uv=[],idx=[],nx=sides?(low?4:8):flowWidth(low),ny=low?32:64;
  for(const side of sides?[-1,1]:[0]){
    const begin=p.length/3;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const t=j/ny,u=i/nx;
      p.push(...jet(lakeY,u,t,side));uv.push(u,1-t);
      if(i<nx&&j<ny){
        const a=begin+j*(nx+1)+i,b=a+nx+1;
        idx.push(a,b,a+1,a+1,b,b+1);
      }
    }
  }
  return crestNormals(surface(p,uv,idx));
}

const atm=`
  #include <fog_pars_fragment>
  uniform float uTime,uStorm,uFlash;
  uniform vec3 uSun,uSunColor,uSkyHorizon,uSkyZenith;
  uniform sampler2D uMap;
  vec4 field(vec2 p){return texture2D(uMap,p/128.);}
  vec3 daylight(){
    return mix(vec3(.10,.17,.26),vec3(.66,.86,.97)+uSunColor*.22,
               smoothstep(-.16,.23,uSun.y))*(1.-.40*uStorm)+uFlash*.37;
  }
  float sq(float v){return v*v;}
`;
const finish=`
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;
const waterVS=`
  #include <fog_pars_vertex>
  uniform float uTime,uFlight;
  varying vec2 vUv;
  varying vec3 vW;
  varying mat3 vBasis;
  #ifdef RESERVOIR
    attribute vec3 water;
    varying vec3 vWater;
  #endif
  void main(){
    vec3 p=position;
    vUv=uv;
    #ifdef RESERVOIR
      vWater=water;
      float chop=sin(p.x*1.15+p.z*1.7-uTime*1.43)+.45*sin(p.x*1.9-p.z*3.5+.93*uTime);
      p.y+=.023*chop*smoothstep(.0,.68,water.x)*(1.-smoothstep(-4.,0.,uv.y));
    #else
      float t=1.-uv.y;
      float phase=t*uFlight-uTime;
      float swell=.16*sin(uv.x*38.+phase*3.)+.065*sin(uv.x*61.+phase*5.2);
      p.z+=swell*smoothstep(0.,.25,t);
      p.x+=.13*sin(phase*4.8)*t;
    #endif
    vec3 n=normalize(mat3(modelMatrix)*normal);
    vec3 b=normalize(cross(mat3(modelMatrix)*vec3(1.,0.,0.),n));
    vBasis=mat3(cross(n,b),n,b);
    vec4 wp=modelMatrix*vec4(p,1.);
    vW=wp.xyz;
    vec4 mvPosition=viewMatrix*wp;
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }`;

// The two meshes use the SAME optics and moving samples at time zero.
// A streak keeps its identity and stretches as the sheet falls. Only the
// aerated portion becomes opaque, leaving green channels between the plumes.
const waterFS=atm+`
  uniform float uFlight;
  varying vec2 vUv;
  varying vec3 vW;
  varying mat3 vBasis;
  #ifdef RESERVOIR
    varying vec3 vWater;
  #endif
  void main(){
    #ifdef RESERVOIR
      float x=vUv.x, d=vUv.y;
      float travel=d*(uFlight/24.35-.010*d+.00015*d*d);
      float neck=vWater.z, depth=max(.0,vWater.x);
      float bank=1.-smoothstep(.5,2.3,vWater.y);
      float proximity=smoothstep(-10.,0.,d);
      float edge=1.-smoothstep(.08,.56,depth);
      float flight=0.;
    #else
      float x=(vUv.x-.5)*${S.lipWidth.toFixed(1)}, flight=1.-vUv.y;
      float travel=flight*uFlight;
      float neck=1., depth=.55, bank=1., proximity=1., edge=0.;
    #endif
    float fall=smoothstep(.0,.36,flight), plunge=smoothstep(.73,.985,flight);
    float rush=smoothstep(-6.5,-.35,travel);
    float phase=travel-uTime;
    // A few slower lanes separate into filaments. All moving coordinates
    // depend on travel - time, avoiding accumulating UV shear on long runs.
    #ifdef SIDE
      x=x*.29+2.6;
    #endif
    vec4 lane=field(vec2(x*.81,travel*.24));
    vec4 body=field(vec2(x*.91,phase*1.46));
    float warp=(.32+.26*fall)*(body.g-.5)+.19*(lane.b-.5);
    vec4 curl=field(vec2((x+warp)*2.65,phase*3.96)+.61*body.zw);
    vec4 fine=field(vec2((x+warp*.8)*8.8,phase*11.6)+curl.xy*1.07);
    vec2 g=(body.xy-.5)*(.074+.18*neck)+(curl.zw-.5)*(.086+.21*rush)+(fine.xy-.5)*(.07+.12*rush);
    float fizz=fine.z;
    #ifndef MOBILE
      vec4 silk=field(vec2((x+warp*.78)*24.,phase*29.)+fine.rb);
      g+=(silk.xy-.5)*(.042+.09*rush);
      fizz=mix(fizz,silk.w,.38);
    #endif
    float envelope=mix(1.,.40+.37*lane.g+.34*body.x,fall);
    vec3 V=normalize(cameraPosition-vW);
    vec3 N=normalize(vBasis*vec3(g.x,1.,g.y));
    float nv=clamp(abs(dot(N,V)),.0,1.);
    float fres=.034+.85*pow(1.-nv,4.);
    vec3 R=reflect(-V,N);
    vec3 sky=mix(uSkyHorizon,uSkyZenith,smoothstep(.03,.78,R.y));
    vec3 mirror=mix(vec3(.010,.049,.054),sky,smoothstep(-.09,.32,R.y+.14*(body.g-.5)));
    float h=max(.0,dot(N,normalize(V+uSun)));
    float spec=(.33*pow(h,72.)+2.9*pow(h,530.))*(1.-uStorm)*smoothstep(.0,.21,uSun.y);
    float optical=mix(depth/(.74+.26*nv),1.4+.3*body.z,proximity);
    vec3 bed=mix(vec3(.11,.32,.237),vec3(.009,.172,.169),smoothstep(.0,1.85,optical));
    bed=mix(bed,vec3(.006,.055,.082),smoothstep(1.,4.3,optical));
    #if defined(RESERVOIR) && !defined(MOBILE)
      vec2 ray=vUv*1.93+g*.92;
      vec2 lattice=field(ray+vec2(uTime*.27,0.)).rg+field(ray.yx*1.35-vec2(uTime*.21,.3)).ba;
      bed+=vec3(.095,.23,.18)*exp(-38.*sq(1.-lattice.x)-19.*sq(.9-lattice.y))*
          (.25+curl.y*.7)*exp(-depth*.72)*(1.-proximity);
    #endif
    bed*=.69+.36*body.x+.13*fine.y;
    vec3 water=mix(bed,vec3(.025,.25,.29)*(.51+.78*body.y),fall);
    vec3 lit=daylight();
    vec3 col=mix(water,mirror,fres*(1.-.6*fall))*lit+uSunColor*spec;
    float turbulence=.28*body.a+.30*curl.r+.24*fizz+.18*lane.x;
    float contact=edge*(1.-proximity);
    float seam=1.-smoothstep(.025,.16,abs(.5-curl.g+.14*(fine.y-.5)));
    float bubbles=smoothstep(.58,.82,turbulence+.08*rush+.088*contact+.092*fall+.16*plunge);
    float foam=(bubbles+seam*.24*smoothstep(.42,.76,turbulence))*
               clamp(.09*neck+.55*contact+.66*rush+.21*proximity+.51*fall,.0,1.);
    foam=clamp(foam+fall*(.075+.26*fizz)+.29*plunge,0.,1.);
    vec3 froth=mix(vec3(.44,.73,.75),vec3(.96,.99,1.),.22+.58*fizz+.2*foam);
    col=mix(col,froth*lit*(.79+.27*body.g),foam);
    #ifdef RESERVOIR
      // Quieter headwater only. The spill/side curtains keep their original opacity.
      float opacity=mix(.15,.84,smoothstep(.0,2.7,optical));
    #else
      float opacity=mix(.17,.90,smoothstep(.0,2.35,optical));
    #endif
    opacity=max(opacity,clamp(fres*.88+.74*foam+spec*.7,.0,.99));
    opacity=mix(opacity,.81+.16*foam,proximity);
    vec2 sides=vec2(vUv.x,1.-vUv.x);
    #ifdef RESERVOIR
      sides=vec2(.5+x/${S.lipWidth.toFixed(1)},.5-x/${S.lipWidth.toFixed(1)});
    #endif
    float edgeFade=smoothstep(.0,.068,min(sides.x,sides.y)+(.17*body.r+.14*fizz-.155)*flight);
    float coverage=mix(bank,edgeFade,smoothstep(.89,1.,proximity));
    #ifdef SIDE
      coverage*=.72*smoothstep(.09,.29,flight)*smoothstep(.33,.73,.44*curl.r+.36*body.b+.2*fizz);
    #endif
    #ifndef RESERVOIR
      // Disperse in the splash line before the transparent sheet can show
      // its squared underwater edge through the surface of the pool.
      coverage*=1.-smoothstep(.969,.998,flight+.017*(fine.g-.5));
      // Let the torch line show through the bottom few metres at swim range.
      coverage*=1.-.76*plunge*(1.-smoothstep(1.5,13.,distance(cameraPosition,vW)));
    #endif
    gl_FragColor=vec4(col,min(.99,opacity*envelope)*coverage);
`+finish;
const poolFS=atm+`
  varying vec2 vP;
  void main(){
    float t=uTime;
    // The plane's +Y points toward the cliff after its -PI/2 rotation.
    vec2 p=vec2(vP.x,-vP.y);
    vec2 origin=vec2(clamp(p.x,-6.8,6.8),0.);
    vec2 q=(p-origin)*vec2(1.03,.91);
    float d=length(q);
    float norm=d/14.;
    vec4 sway=field(p*.54+vec2(t*.13,-t*.51));
    vec2 outward=normalize(q+vec2(.001,1.45));
    vec2 local=p+(.7+.11*d)*(sway.xy-.5);
    float advect=d+.95*(sway.r-.5)-t*1.66;
    vec4 boil=field(vec2(local.x*1.45,advect*1.58)+.41*sway.zw);
    vec4 fine=field(vec2(local.x*5.4,advect*5.77)+boil.xy+.28*outward);
    float border=d+2.3*(boil.y-.5)+3.5*(sway.r-.5);
    float ring=sin(2.12*advect+1.9*(boil.x-.5)+.6*fine.x);
    float aeration=1.-smoothstep(.3,5.,border+.58*ring);
    float flakes=smoothstep(.42,.83,.34*boil.r+.38*sway.b+.28*fine.g+.13*ring);
    float foam=clamp(aeration+flakes*.75,0.,1.);
    vec3 col=mix(vec3(.08,.65,.68),vec3(.96,.99,1.),foam)*daylight();
    float alpha=(sway.g*.19+.5+.27*fine.r)*(.83*foam+.28*aeration)
      *(1.-smoothstep(.26,.94,norm))*(1.-smoothstep(1.5,4.,-p.y));
    gl_FragColor=vec4(col,alpha);
`+finish;

function weather({uTime,ocean,map,uFlight}) {
  return {
    ...T.UniformsUtils.clone(T.UniformsLib.fog),uTime,uFlight,uMap:{value:map},
    uSun:ocean?.uSun||{value:new T.Vector3(-.45,.61,.61).normalize()},
    uSunColor:ocean?.uSunColor||{value:new T.Color(1.,.94,.82)},
    uSkyHorizon:ocean?.uSkyHorizon||{value:new T.Color(.65,.83,.92)},
    uSkyZenith:ocean?.uSkyZenith||{value:new T.Color(.14,.42,.77)},
    uStorm:ocean?.uStorm||{value:0},uFlash:ocean?.uFlash||{value:0},
  };
}

function attach(grp,mats,g,m,name,order){
  const mesh=new T.Mesh(g,m);
  mesh.name=name; mesh.renderOrder=order;
  g.addEventListener('dispose',()=>m.dispose());
  grp.add(mesh);mats?.push(m);
  return mesh;
}

const poolVS=`
  #include <fog_pars_vertex>
  varying vec2 vP;
  uniform float uTime;
  void main(){
    vP=position.xy;
    vec4 mvPosition=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }`;

export function waterfallFX({H,LAKE,low=false,uTime={value:0},ocean}){
  const grp=new T.Group(),mats=[],map=noiseTile();
  grp.name='lagoon_falls_fx';
  const shared=weather({uTime,ocean,map,uFlight:{value:flightTime(LAKE.y)}});
  const shader=(vs,fs,mode='')=>new T.ShaderMaterial({
    fog:true,transparent:true,depthWrite:false,forceSinglePass:true,side:T.DoubleSide,
    uniforms:{...shared},defines:{...(low?{MOBILE:1}:{}),...(mode?{[mode]:1}:{})},
    vertexShader:vs,fragmentShader:fs
  });
  const g=headwaterGeometry(H,low);
  g.addEventListener('dispose',()=>map.dispose());
  attach(grp,mats,g,shader(waterVS,waterFS,'RESERVOIR'),'summit_lake',4);
  attach(grp,mats,fallGeometry(LAKE.y,low),shader(waterVS,waterFS),'lagoon_falls_veil',5);
  // On Low the coarse side ribbons clip into the cliff in visibly jagged strips.
  // Preserve the continuous main veil while avoiding two overdrawn curtains.
  if(!low)attach(grp,mats,fallGeometry(LAKE.y,low,true),shader(waterVS,waterFS,'SIDE'),'lagoon_falls_braids',5);
  const pool=attach(grp,mats,new T.PlaneGeometry(42,28),shader(poolVS,poolFS),'lagoon_falls_rings',6);
  pool.rotation.x=-Math.PI/2;pool.position.set(S.lipX,LAKE.y+.112,-182.86);
  attach(grp,mats,spindrift(LAKE.y,low),shader(sprayVS,sprayFS),'lagoon_falls_spray',7);
  // Crest decoration cached its terrain height at mesh creation. It could float above
  // edited summit terrain and remained dark under winter snow. The cliff is
  // already solid terrain; leave the crest unobstructed in every graphics tier.
  return {grp,mats};
}

export function distantHeadwater(H){
  const g=headwaterGeometry(H,true,true);
  const m=new T.MeshBasicMaterial({color:0x25868f,transparent:true,opacity:.87,depthWrite:false});
  g.addEventListener('dispose',()=>m.dispose());
  const mesh=new T.Mesh(g,m);
  mesh.name='summit_lake_far';mesh.renderOrder=4;
  return mesh;
}

// Billboards in view space give the hanging mist a physical size even on
// devices with very low GL_ALIASED_POINT_SIZE_RANGE. Droplets use the same
// buffer and shader, but follow individual ballistic trajectories.
function spindrift(lakeY,low){
  const p=[],uv=[],idx=[],params=[];
  const droplets=low?112:384, clouds=low?22:48;
  for(let i=0;i<droplets+clouds;i++){
    const a=rand(i*5),b=rand(i*5+1),c=rand(i*5+2),d=rand(i*5+3);
    const mist=i>=droplets,upper=mist?i%4===0:i%7===0;
    const xyz=upper
      ? jet(lakeY,a,.06+.69*c)
      : [S.lipX+(a-.5)*18,lakeY+.21,-182.65+(b-.5)*2.9];
    const type=(mist?2:0)+(upper?1:0);
    const base=i*4;
    for(const [u,v] of [[0,0],[1,0],[0,1],[1,1]]){
      p.push(...xyz);params.push(b,c,d,type);uv.push(u,v);
    }
    idx.push(base,base+1,base+2,base+1,base+3,base+2);
  }
  const g=surface(p,uv,idx);
  g.setAttribute('seed',new T.Float32BufferAttribute(params,4));
  g.boundingSphere.radius+=22;
  return g;
}
const sprayVS=`
  #include <fog_pars_vertex>
  uniform float uTime;
  attribute vec4 seed;
  varying vec4 vS;
  varying vec2 vUv;
  void main(){
    vec3 p=position;
    bool foggy=seed.w>1.5;
    bool high=mod(seed.w,2.)>.5;
    float age=fract(seed.z+uTime*(foggy?.14+.13*seed.x:high?1.26:.63+.21*seed.y));
    float life=sin(age*3.14159265);
    vec2 halfSize;
    if(foggy){
      p.x+=age*(1.2+4.3*seed.y)+sin(seed.y*23.+age*4.5)*.97;
      p.y+=age*(high?-3.6:3.5+7.1*seed.x);
      p.z+=age*(high?4.1:7.9)+.74;
      halfSize=vec2(1.13,1.)*(1.7+1.9*seed.y+age*2.4);
    }else{
      float span=high?.64:1.14+seed.y*.69;
      p.x+=(seed.x-.5)*(high?1.8:4.2)*age;
      p.z+=(high?2.8:1.7+5.1*seed.x)*age+.38;
      p.y+=high?-(3.4+13.*seed.y)*age:4.91*span*span*age*(1.-age);
      halfSize=vec2(.019,.034)*(.85+seed.x);
    }
    vec4 mvPosition=modelViewMatrix*vec4(p,1.);
    float dist=-mvPosition.z;
    vS=vec4(life*smoothstep(.15,foggy?10.:1.2,dist),seed.x,age,foggy?1.:0.);
    vUv=uv;
    mvPosition.xy+=(uv*2.-1.)*halfSize;
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }`;
const sprayFS=atm+`
  varying vec4 vS;
  varying vec2 vUv;
  void main(){
    vec2 p=vUv*2.-1.;
    float r=length(p);
    float a;
    if(vS.w>.5){
      vec2 q=p*2.4+vS.y*223.-vec2(vS.z*.83,vS.z*1.36);
      vec4 clouds=field(q);
      float detail=field(q*2.54+1.39*clouds.rg).y;
      float edge=r+.25*(clouds.b-.5)+.13*(detail-.5);
      a=(1.-smoothstep(.01,.88,edge))*(.068+.20*clouds.x+.13*detail);
    }else{
      a=1.-smoothstep(.16,.91,r);
    }
    gl_FragColor=vec4(daylight(),vS.x*a);
`+finish;
