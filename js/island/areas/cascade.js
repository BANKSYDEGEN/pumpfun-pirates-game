// Waterfall Hill. The reservoir and the spilling sheet share their lip vertices.
// Everything is built in foot coordinates, including the animated effects.
import * as T from 'three';
import { SUMMIT as S, summitWaterY, summitDistance } from '../summit.js';

const clamp = x => Math.max(0, Math.min(1, x));
const ease = (a,b,v) => { const t=clamp((v-a)/(b-a));return t*t*(3-2*t); };
const rand = i => { const a=Math.sin(748.91*i+19.38)*3542.2301;return a-Math.floor(a); };
const lipY=summitWaterY(S.lipX,S.lipZ);
const flowWidth=low=>low?12:24;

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
    // Approximate the flow axis from the carved channel, so foam bends with it.
    let mid=S.x, deepest=Infinity;
    for(let x=S.x-6;x<S.lipX+5;x+=.5){
      const d=summitDistance(x,z);
      if(d<deepest){mid=x;deepest=d;}
    }
    const channel=ease(-241,-224,z);
    for(let i=0;i<=cols;i++){
      const x=S.x-24+i*dx,d=summitDistance(x,z);
      if(d>(far?3.5:2.4)||j===rows&&Math.abs(x-S.lipX)>S.lipWidth/2)continue;
      const y=summitWaterY(x,z),depth=y-H(x,z);
      at[j*(cols+1)+i]=p.length/3;
      p.push(x,y,z);
      uv.push(x-(S.x+(mid-S.x)*channel), z-S.lipZ);
      attributes.push(depth,d,channel);
    }
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=j*(cols+1)+i,b=a+cols+1;
    const [nw,ne,sw,se]=[at[a],at[a+1],at[b],at[b+1]];
    if(nw>=0&&sw>=0&&ne>=0)idx.push(nw,sw,ne);
    if(ne>=0&&sw>=0&&se>=0)idx.push(ne,sw,se);
  }
  return surface(p,uv,idx,attributes);
}

// Gravity increases the distance travelled between successive rows. Side
// braids split from the shoulders of the main jet and rejoin in the plunge.
function jet(lakeY,u,t,side=0){
  const lane=2*u-1, fan=ease(0,.75,t);
  let x=lane*(S.lipWidth*.5+3*fan);
  if(side)x=side*(4.45+6.4*fan)+lane*(.97+fan*.85);
  const gust=Math.sin(t*5.3+x*.58)*.29*t;
  const flute=(Math.sin(1.7*x)+.6*Math.sin(3.52*x+1.45))*ease(0,.31,t);
  const y=lipY-(lipY-lakeY+.6)*t*t;
  const z=S.lipZ+(21*t+3.35*t*(1-t)) + .42*flute + (side ? 3.7*ease(.11,.6,t)*(1-.88*ease(.64,1,t)) : 0);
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
  return surface(p,uv,idx);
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
  uniform float uTime;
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
      p.y+=.035*chop*smoothstep(.0,.68,water.x)*(1.-smoothstep(-3.,0.,uv.y));
    #else
      float t=1.-uv.y;
      float swell=.19*sin(uv.x*38.+t*9.-uTime*3.)+.08*sin(uv.x*61.-t*12.+uTime*5.2);
      p.z+=swell*smoothstep(0.,.25,t);
      p.x+=.18*sin(t*15.-uTime*3.)*t;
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
const waterFS=atm+`
  varying vec2 vUv;
  varying vec3 vW,vWater;
  varying mat3 vBasis;
  void main(){
    float t=uTime;
    vec2 p=vUv;
    float depth=max(vWater.x,0.),neck=vWater.z;
    float lip=smoothstep(-13.,.0,p.y);
    // The current accelerates into the spillway. The horizontal coordinate
    // follows the bends, while phase and speed remain bounded over a session.
    vec2 q=vec2(p.x,p.y*.40-.017*sq(min(p.y,0.)));
    vec4 flow=field(q*vec2(1.7,.50)-vec2(0.,.94*t));
    vec4 curl=field(p*vec2(.40,1.44)+vec2(.43*t,-.62*t)+.42*flow.xy);
    vec4 fine=field(p*vec2(3.8,6.7)+vec2(.72*t,-1.12*t)+1.1*curl.xy);
    vec2 g=(flow.xy-.5)*(.087+.25*neck)+(curl.zw-.5)*.135+(fine.xy-.5)*.085;
    #ifndef MOBILE
      vec4 glint=field(p*vec2(10.2,18.1)+vec2(.87*t,1.81*t)+fine.zw);
      g+=(glint.xy-.5)*.052;
    #endif
    vec3 N=normalize(vBasis*vec3(g.x,1.,g.y)), V=normalize(cameraPosition-vW);
    float cosV=abs(dot(N,V)), fres=.036+.84*pow(1.-min(1.,cosV),4.);
    vec3 refl=reflect(-V,N);
    float edge=1.-smoothstep(.0,.57,depth+.095*(curl.z-.5));
    float rocks=smoothstep(.11,.65,depth);
    vec3 sky=mix(uSkyHorizon,uSkyZenith,smoothstep(.03,.73,refl.y));
    vec3 mirror=mix(vec3(.014,.062,.054),sky,
                      smoothstep(.05,.34,refl.y+.07*(flow.w-.5)+neck*.1));
    float sun=clamp(dot(normalize(V+uSun),N),0.,1.);
    float spec=pow(sun,64.)*.66+pow(sun,520.)*5.;
    float optical=depth/(.74+.26*cosV);
    vec3 bed=mix(vec3(.16,.38,.31),vec3(.009,.20,.196),smoothstep(.0,1.8,optical));
    bed=mix(bed,vec3(.006,.060,.087),smoothstep(1.,4.3,optical));
    #ifndef MOBILE
      vec2 ray=p*1.95+g*.88;
      vec2 lattice=field(ray+vec2(t*.27,0.)).rg+field(ray.yx*1.35-vec2(t*.21,.3)).ba;
      bed+=vec3(.11,.27,.23)*exp(-38.*sq(1.-lattice.x)-19.*sq(.9-lattice.y))*
          (.27+curl.y*.72)*exp(-depth*.6);
    #endif
    bed*=.74+.31*curl.y+.13*fine.y;
    vec3 col=mix(bed,mirror,fres)*daylight()+uSunColor*spec*(1.-uStorm)*smoothstep(.0,.21,uSun.y);
    float foam=smoothstep(.43,.79,flow.a*.38+curl.r*.27+fine.b*.35+.17*lip);
    foam*=clamp(lip*.87+neck*.26+edge*.66,0.,1.);
    foam*=.52+.48*rocks;
    col=mix(col,vec3(.85,.99,.96)*daylight(),foam);
    float opacity=mix(.20,.93,smoothstep(.0,2.35,optical));
    opacity=max(opacity,fres*.94+foam*.8+spec*.67+neck*.21+lip*.37);
    float bank=1.-smoothstep(.65,2.35,vWater.y);
    gl_FragColor=vec4(col,clamp(opacity,.0,.99)*bank);
`+finish;


const veilFS=atm+`
  varying vec2 vUv;
  varying vec3 vW;
  varying mat3 vBasis;
  void main(){
    float u=vUv.x, flight=1.-vUv.y, t=uTime;
    float x=u+flight*(.013*sin(4.1*flight+21.*u)+.012*sin(t*1.7+flight*9.));
    float plume=smoothstep(.75,.985,flight);
    float rate=flight*3.08-t;
    #ifdef SIDE
      x=x*.31+.51;
    #endif
    vec4 sheet=field(vec2(11.7*x,rate*1.75));
    vec4 strand=field(vec2(43.*x+.64*sheet.x,rate*4.25));
    vec4 spray=field(vec2(113.*x,rate*12.)+strand.xy*.92);
    vec4 lane=field(vec2(21.*x,flight*1.35));
    float lace=.48*sheet.x+.33*strand.y+.19*spray.x;
    float density=clamp(.3+.55*lane.x+.52*(lane.z-.5)+plume*.25,.1,1.);
    float breaks=smoothstep(.13,.77,flight);
    float air=smoothstep(.18,.74,lace-.13+.27*breaks+.17*density+.18*plume);
    vec3 V=normalize(cameraPosition-vW);
    vec3 N=normalize(vBasis*vec3((strand.w-.5)*.71,1.,(sheet.r-.5)*.43));
    float sky=abs(dot(normalize(V+uSun),N));
    vec3 stream=mix(vec3(.013,.22,.26),vec3(.32,.58,.66),sheet.r*.53+air*.45);
    float shadow=.69+.24*lane.z+.13*spray.z;
    vec3 froth=mix(vec3(.51,.79,.88),vec3(1.),smoothstep(.14,.77,lace));
    vec3 col=mix(stream,froth,air)*daylight()*shadow+uSunColor*.42*pow(sky,85.)*smoothstep(.0,.22,uSun.y);
    #ifndef MOBILE
      float spindrift=field(vec2(x*319.,rate*35.)+spray.rb).a;
      col+=daylight()*smoothstep(.64,1.,spindrift)*(.08+.45*strand.y);
    #endif
    float edge=smoothstep(.0,.09,min(u,1.-u)+(.15*spray.b+.12*sheet.y-.117)*flight);
    float a=mix(.88,.49+.36*air,breaks)*(.36+.76*density);
    #ifdef SIDE
      a*=.76*smoothstep(.015,.17,flight);
    #endif
    gl_FragColor=vec4(col,clamp(a,.0,.99)*edge);
`+finish;

const poolFS=atm+`
  varying vec2 vP;
  void main(){
    float t=uTime;
    vec2 p=vP;
    vec2 origin=vec2(clamp(p.x,-6.8,6.8),0.);
    vec2 q=p-origin;
    float d=length(q);
    float norm=d/14.;
    vec4 sway=field(p*.54+vec2(t*.13,-t*.51));
    vec2 local=p+(.8+.25*d)*(sway.xy-.5);
    vec4 boil=field(local*1.95-vec2(.36*t,t*1.2));
    vec4 fine=field(local*6.7+boil.xy-vec2(.21*t,3.4*t));
    float border=d+2.3*(boil.y-.5)+3.5*(sway.r-.5);
    float ring=sin(2.6*border-t*3.6+.39*fine.x);
    float aeration=1.-smoothstep(.4,7.5,border+.83*ring);
    float flakes=smoothstep(.42,.83,.34*boil.r+.38*sway.b+.28*fine.g+.13*ring);
    float foam=clamp(aeration+flakes*.75,0.,1.);
    vec3 col=mix(vec3(.08,.65,.68),vec3(.96,.99,1.),foam)*daylight();
    float alpha=(sway.g*.21+.55+.24*fine.r)*(.89*foam+.23*aeration)*(1.-smoothstep(.48,.98,norm));
    gl_FragColor=vec4(col,alpha);
`+finish;

function weather({uTime,ocean,map}) {
  return {
    ...T.UniformsUtils.clone(T.UniformsLib.fog),uTime,uMap:{value:map},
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

export function waterfallFX({H,LAKE,low=false,uTime={value:0},ocean,deferStone=false}){
  const grp=new T.Group(),mats=[],map=noiseTile();
  grp.name='lagoon_falls_fx';
  const shared={low,uTime,ocean,map};
  const shader=(vs,fs,mode='')=>new T.ShaderMaterial({
    fog:true,transparent:true,depthWrite:false,forceSinglePass:true,side:T.DoubleSide,
    uniforms:weather(shared),defines:{...(low?{MOBILE:1}:{}),...(mode?{[mode]:1}:{})},
    vertexShader:vs,fragmentShader:fs
  });
  const g=headwaterGeometry(H,low);
  g.addEventListener('dispose',()=>map.dispose());
  attach(grp,mats,g,shader(waterVS,waterFS,'RESERVOIR'),'summit_lake',4);
  attach(grp,mats,fallGeometry(LAKE.y,low),shader(waterVS,veilFS),'lagoon_falls_veil',5);
  // On Low the coarse side ribbons clip into the cliff in visibly jagged strips.
  // Preserve the continuous main veil while avoiding two overdrawn curtains.
  if(!low)attach(grp,mats,fallGeometry(LAKE.y,low,true),shader(waterVS,veilFS,'SIDE'),'lagoon_falls_braids',5);
  const pool=attach(grp,mats,new T.PlaneGeometry(42,28),shader(poolVS,poolFS),'lagoon_falls_rings',6);
  pool.rotation.x=-Math.PI/2;pool.position.set(S.lipX,LAKE.y+.112,-182.86);
  attach(grp,mats,spindrift(LAKE.y,low),shader(sprayVS,sprayFS),'lagoon_falls_spray',7);
  const coarse=low||deferStone;
  const stone=basaltMaterial(coarse,map);
  const rim=attach(grp,null,outcrops(H,coarse),stone,'summit_basalt',0);
  rim.receiveShadow=true;
  let fine=null, fineShown=false;
  return {grp,mats,updateStone(cam){
    if(low||!deferStone||!cam)return;
    // At lagoon/dock distance the same rock clusters are covered by their coarse
    // silhouette. Build the detailed strata once, only on approaching the cliff.
    const d=Math.hypot(cam.x-S.lipX,Math.max(0,Math.abs(cam.y-46)-24),cam.z-(S.lipZ+9));
    if(d<(fineShown?94:76)&&!fine){
      fine=attach(grp,null,outcrops(H,false),basaltMaterial(false,map),'summit_basalt_high',0);
      fine.receiveShadow=true;
    }
    fineShown=!!fine&&d<(fineShown?94:76);
    rim.visible=!fineShown;
    if(fine)fine.visible=fineShown;
  }};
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
    vS=vec4(life*smoothstep(.15,foggy?4.2:1.2,dist),seed.x,age,foggy?1.:0.);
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


// Water-cut volcanic stone. Every ledge grows out of a sampled ground
// point. Uneven bevels erode toward a softer moss cap, and offset strata
// and undercuts break up its face. No geometry in the grotto or on trails.
function outcrops(H,low){
  const points=[],colors=[],indices=[],rock=new T.Color();
  const wet=new T.Color(.046,.071,.078),moss=new T.Color(.081,.183,.041);
  let group=0;
  function ledge(x,y,z,rx,ry,rz){
    const phase=group++*31.328;
    const sides=low?8:12,turn=rand(phase+7)*6.28;
    const tilt=(rand(phase+13)-.5)*.48;
    const tone=.11+rand(phase+11)*.11;
    const rings=low?[[-.96,.44],[-.49,.85],[.07,1.],[.54,.87],[.8,.55],[.91,0]]:
      [[-1,.48],[-.61,.82],[-.29,.97],[-.12,.90],[.08,1.],[.36,.91],[.61,.78],[.76,.56],[.81,.31],[.89,0]];
    const base=points.length/3;
    for(let j=0;j<rings.length;j++){
      const [h,w]=rings[j],last=j===rings.length-1;
      const band=.83+.25*rand(phase+j);
      for(let i=0;i<(last?1:sides);i++){
        const a=i*6.2831853/sides+turn+.16*rand(phase+i)-.08+.18*h;
        const bias=.77+.32*rand(phase+i)+.13*rand(phase+i+j*5);
        const dx=Math.cos(a)*w*bias,dz=Math.sin(a)*w*bias;
        const v=h+tilt*dx-.18*dz+.13*w*(rand(phase*7+i*3+h)-.5);
        points.push(x+rx*(dx+tilt*h+.08*Math.sin(h*7)),y+ry*v,z+rz*(dz+tilt*.71*h));
        const u=clamp(.52*v+.5),fleck=rand(phase+7*i+43*j);
        const l=tone*(.52+.74*u)*(.72+.36*fleck)*band;
        rock.setRGB(l*1.12,l*1.04,l*.88);
        rock.lerp(wet,.54*clamp((14-Math.abs(x-S.lipX))/7));
        rock.lerp(moss,.89*ease(.53,.79,h+.28*fleck-.09));
        colors.push(rock.r,rock.g,rock.b);
      }
      if(j>0){
        const prev=base+(j-1)*sides;
        for(let i=0;i<sides;i++){
          const a=prev+i,b=prev+(i+1)%sides;
          if(last)indices.push(a,prev+sides,b);
          else indices.push(a,a+sides,b,a+sides,b+sides,b);
        }
      }
    }
  }
  for(const s of [-1,1]){
    for(let i=0;i<(low?3:6);i++){
      const x=S.lipX+s*(5.54+1.6*rand(i*7+s)),z=S.lipZ-.63-3.27*rand(i*17+s);
      const r=.34+.63*rand(i*23+s);
      ledge(x,H(x,z)-r*.34,z,r*1.16,r,r*.84);
    }
    // The cliff slope itself already supplies the rock face. Separate ellipsoid
    // props on the steep face read as floating boulders from the lower dock;
    // keep only the grounded crest ledges, not decorative hanging stones.
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

// Use material lighting and fog unchanged. Project the same filtered noise
// tile across all outcrops to follow one continuous bedding plane.
function basaltMaterial(low,map){
  const m=low?new T.MeshLambertMaterial({vertexColors:true}):
    new T.MeshStandardMaterial({vertexColors:true,roughness:.63,metalness:.01});
  m.onBeforeCompile=shader=>{
    shader.uniforms.uBasalt={value:map};
    shader.vertexShader='varying vec3 vStone;\nvarying float vUp;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvStone=position;vUp=normal.y;');
    shader.fragmentShader='varying vec3 vStone;\nvarying float vUp;\nuniform sampler2D uBasalt;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 s=vec2(vStone.x+.39*vStone.z,vStone.y-.13*vStone.x+.12*vStone.z);
        vec4 grain=texture2D(uBasalt,s*vec2(.016,.028));
        vec4 grit=texture2D(uBasalt,s*.125);
        vec4 seam=texture2D(uBasalt,(s+grain.xy*.15)*vec2(.012,.088));
        float vein=smoothstep(.53,.90,seam.r+.14*grit.b);
        float cover=smoothstep(.47,.84,.48*grain.b+.33*grit.g+.42*vUp);
        vec3 mineral=diffuseColor.rgb*(.59+.48*grain.a+.32*grit.b-.28*vein);
        vec3 lichen=mix(vec3(.024,.078,.013),vec3(.17,.28,.061),grit.r);
        diffuseColor.rgb=mix(mineral,lichen,cover*.81);
      `);
  };
  return m;
}
