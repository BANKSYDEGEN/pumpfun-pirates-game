// Halloween sea fog. A single camera-facing batch anchored to a world grid.
// Keep the first few metres clear for swords, ladders and sight lines.
import * as T from 'three';
import {makeRoofUniforms,writeRoofs,roofGLSL} from '../weatherRoofs.js';

const fract=x=>x-Math.floor(x);
const hash=(x,z)=>fract(Math.sin(37.861*x+19.32*z)*1357.816);
const vertexShader=`
  attribute float seed;
  uniform float uClock,uRange;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vAlpha,vSeed;
  void main(){
    vec3 center=(modelMatrix*vec4(position,1.)).xyz;
    vec2 delta=center.xz-cameraPosition.xz;
    float d=max(.001,length(delta));
    vec2 right=vec2(-delta.y,delta.x)/d;
    float wave=sin(seed*93.+uClock*.48);
    vec3 p=center;
    p.xz+=right*uv.x*(8.8+4.5*seed);
    p.y+=uv.y*(1.42+.64*seed+.15*wave);
    vWorld=p; vUv=uv; vSeed=seed;
    vAlpha=smoothstep(3.1,11.,d)*(1.-smoothstep(uRange*.71,uRange,d))
          *(1.-smoothstep(9.,31.,abs(cameraPosition.y-p.y)));
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`;
const fragmentShader=`
  uniform float uClock;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vAlpha,vSeed;
  ${roofGLSL}
  float random2(vec2 p){
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float noise2(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(random2(i),random2(i+vec2(1,0)),f.x),
               mix(random2(i+vec2(0,1)),random2(i+vec2(1,1)),f.x),f.y);
  }
  void main(){
    float r=dot(vUv,vUv);
    if(r>=1.||vAlpha<.006)discard;
    vec2 q=vWorld.xz*.19+vec2(-uClock*.20+vSeed*37.,uClock*.047+vUv.y*2.6);
    float a=noise2(q);
    float f=.66*a+.34*noise2(2.61*q+vec2(a,-uClock*.24));
    // Feather into the sampled ground instead of cutting the billboards
    // off on a single hard depth edge at sea level.
    float foot=smoothstep(-.38,-.115,vUv.y+.091*(a-.5));
    float w=(1.-r)*(1.-r)*(.083+.57*f)*vAlpha*foot;
    if(w<.004||underRoof(vWorld))discard;
    vec3 col=mix(vec3(.109,.066,.191),vec3(.315,.62,.58),f);
    // Brief amber pairs in some shadow banks, shuttering to a slit.
    if(vSeed>.819){
      float tick=uClock+vSeed*91.;
      float opening=smoothstep(.51,.75,sin(tick*.81))*(1.-smoothstep(.95,.993,sin(tick*6.)));
      vec2 eye=vec2(abs(vUv.x+.031*sin(tick))-.018,vUv.y-.17-.043*sin(tick*.75));
      eye.y-=eye.x*2.65;
      float spark=opening*(1.-smoothstep(.1,1.,length(eye*vec2(84.,25.))));
      col+=vec3(1.,.225,.009)*spark*2.;
      w=max(w,.95*spark*vAlpha);
    }
    gl_FragColor=vec4(col,w);
    #include <colorspace_fragment>
  }`;

export function createMist({parent,low,ground,layout,shelter}){
  const reach=low?3:4,step=low?10:8.6,side=reach*2+1;
  const uniforms={...makeRoofUniforms(),uClock:{value:0},uRange:{value:(reach-.33)*step}};
  let bank=null,ix=NaN,iz=NaN,inside=false,blocked=false,disposed=false;
  const coords={x:0,y:0,z:0}, cache=new Map();
  function init(){
    const g=new T.BufferGeometry(),uv=[],indices=[];
    for(let i=0;i<side*side;i++){
      const j=4*i;
      uv.push(-1,-1,1,-1,1,1,-1,1);
      indices.push(j,j+1,j+2,j,j+2,j+3);
    }
    for(const [key,n] of [['position',3],['seed',1]])g.setAttribute(key,
      new T.BufferAttribute(new Float32Array(4*side*side*n),n).setUsage(T.DynamicDrawUsage));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
    const m=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,
      depthWrite:false,side:T.DoubleSide,forceSinglePass:true,toneMapped:false});
    bank=new T.Mesh(g,m);bank.name='halloween_sea_mist';
    bank.frustumCulled=false;bank.userData.noMerge=true;bank.renderOrder=3.10; // after displaced ocean, projected wake and decorative bulbs
    parent.add(bank);
  }
  function grid(x,z){
    const cx=Math.round(x/step),cz=Math.round(z/step);
    if(ix===cx&&iz===cz)return;
    ix=cx;iz=cz;
    const {position:p,seed:s}=bank.geometry.attributes;
    let k=0;
    // Reuse the overlapping rows. Only sample newly visible terrain.
    for(let j=iz-reach;j<=iz+reach;j++)for(let i=ix-reach;i<=ix+reach;i++){
      const key=i*2048+j,seed=hash(i,j);
      const x=(i+.47*(seed-.5))*step,z=(j+.47*(hash(j+7,i)-.5))*step;
      let y=cache.get(key);
      if(y===undefined){y=Math.max(0,ground(x,z))+.47+.32*seed;cache.set(key,y);}
      for(let r=0;r<4;r++){p.setXYZ(k,x,y,z);s.setX(k++,seed);}
    }
    if(cache.size>3*side*side)cache.clear();
    p.needsUpdate=s.needsUpdate=true;
  }
  function clear(){
    if(bank){bank.removeFromParent();bank.geometry.dispose();bank.material.dispose();bank=null;}
    cache.clear();ix=iz=NaN;
  }
  function sync(){if(bank)bank.visible=!inside&&!blocked;}
  function update(camera,t){
    if(disposed)return;
    const {x,z,y=2}=camera;
    if(Math.abs(x)>970||Math.abs(z)>970){clear();return;}
    const pair=layout?.footToHarbor?.(x,z);
    coords.x=pair?.[0]??x;coords.z=pair?.[1]??z;coords.y=y;
    const rooms=shelter?.(coords);
    inside=y<.08||y<ground(x,z)-1.15||!!(rooms?.len&&rooms.dist[0]<.001);
    if(!inside&&!blocked){
      if(!bank)init();
      grid(x,z);writeRoofs(uniforms,rooms);
      uniforms.uClock.value=t;
    }
    sync();
  }
  return {update,get visible(){return !!bank?.visible;},
    setBlocked(v){blocked=!!v;sync();},
    dispose(){disposed=true;clear();}
  };
}
