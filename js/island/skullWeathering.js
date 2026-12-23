import * as THREE from 'three';

// Repeatable four-channel limestone. The channels separate mineral colour,
// granular height, fracture distance and erosion pits. No external textures.
function karst(low){
  const N=low?128:256,n=N*N,map=new Uint8Array(4*n);
  const field=new Float32Array(n);
  let id=624071;
  for(let i=0;i<n;i++){id=(Math.imul(id,1664525)+1013904223)>>>0;field[i]=id/4294967296;}
  function noise(u,v,k){
    const x=Math.floor(u*k),y=Math.floor(v*k),a=u*k-x,b=v*k-y;
    const t=a*a*(3-2*a),s=b*b*(3-2*b);
    const p=x&(k-1),q=(x+1)&(k-1),r=(y&(k-1))*N,w=((y+1)&(k-1))*N;
    return (1-s)*(field[p+r]+(field[q+r]-field[p+r])*t)+s*(field[p+w]+(field[q+w]-field[p+w])*t);
  }
  for(let i=0;i<n;i++){
    const u=i%N/N,v=Math.floor(i/N)/N;
    const a=noise(u,v,4),b=noise(u,v,8),c=noise(u,v,16),d=noise(u,v,32),e=noise(u,v,64),h=field[i];
    const x=(u+.096*a+.024*c+.006*d+.005*e)*4;
    const y=(v+.072*b+.019*c+.007*e+.003*h)*4;
    const ix=Math.floor(x),iy=Math.floor(y);
    let r=8,t=8;
    for(let j=iy-1;j<=iy+1;j++)for(let k=ix-1;k<=ix+1;k++){
      const p=(k&3)*2+(j&3)*8;
      const l=(x-k-.12-.76*field[p])**2+(y-j-.12-.76*field[p+1])**2;
      if(l<r){t=r;r=l;}else if(l<t)t=l;
    }
    map[4*i]=255*(.28*a+.20*b+.21*c+.13*d+.10*e+.08*h);
    map[4*i+1]=255*(.31*d+.36*e+.33*h);
    map[4*i+2]=255*Math.min(1,1.45*(Math.sqrt(t)-Math.sqrt(r)));
    map[4*i+3]=255*(.53*h+.47*e);
  }
  const tex=new THREE.DataTexture(map,N,N);
  tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.magFilter=THREE.LinearFilter;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.needsUpdate=true;
  return tex;
}
const common=`
  varying vec3 vCliffPosition;
  varying vec3 vCliffNormal;
  varying vec3 vSurfaceLight;
`;
const stone=`
  uniform sampler2D uVein;
  uniform float uGateTime;
  vec4 gateTriplanar(vec3 q,vec3 w){
    #ifdef GATE_LITE
      return texture2D(uVein,w.y>.5?q.xz:(w.x>w.z?q.zy:q.xy));
    #else
      return w.x*texture2D(uVein,q.zy)+w.y*texture2D(uVein,q.zx)+w.z*texture2D(uVein,q.xy);
    #endif
  }
  float gateSat(float x){return clamp(x,0.,1.);}
  vec3 gateGradient(vec3 p,vec3 n,float h){
    vec3 dx=dFdx(p),dy=dFdy(p),a=cross(dy,n),b=cross(n,dx);
    float det=dot(dx,a);
    vec3 grad=(dFdx(h)*a+dFdy(h)*b)*sign(det)/max(1.e-8,abs(det));
    return normalize(n-grad*min(1.,.87/max(length(grad),1.e-5)));
  }
`;
const weather=`
  vec3 qGate=vCliffPosition;
  vec3 nr=normalize(vCliffNormal);
  vec3 weight=pow(abs(nr),vec3(7.));
  weight/=max(.001,dot(weight,vec3(1.)));
  float surface=floor(vSurfaceLight.z*255.+.5);
  vec4 bed=gateTriplanar(qGate*.079+vec3(.013)*sin(qGate.yzx*1.61+qGate*.56),weight);
  vec4 pores=gateTriplanar(qGate*.377+bed.r*.11,weight);
  vec4 grit=gateTriplanar(qGate*1.72+pores.r*.043,weight);
  float rockNoise=(bed.r-.5)*1.31+(pores.r-.5)*.91+(grit.r-.5)*.57+(pores.g-.5)*.38+(grit.a-.5)*.29;
  float pits=1.-smoothstep(.09,.25,pores.a+.17*(grit.g-.5));
  float worn=smoothstep(.25,.70,pores.r+.28*(grit.g-.5));
  float fissure=(1.-smoothstep(.004,.038,bed.b))*smoothstep(.47,.689,pores.r);
  fissure+=.65*(1.-smoothstep(.001,.061,pores.b))*smoothstep(.49,.63,bed.g);
  float hStone=.015*rockNoise-.013*fissure-.008*pits;
  float gain=vSurfaceLight.x;
  float candle=1.+.071*sin(8.6*uGateTime)+.045*sin(14.3*uGateTime+qGate.x);
  vec3 delta=vec3(sign(qGate.x)*5.63,2.72,9.16)-qGate;
  float lamp=candle*pow(max(0.,1.-dot(delta,delta)*.031),2.)/(.45+dot(delta,delta));
  vec3 burning=vec3(1.,.288,.052);
  if(surface<.5){
    // The skull has its own calcite rind. Runoff collects below the bony
    // openings. Occlusion was traced through the actual orbit and sinuses.
    vec2 sidePos=vec2(abs(qGate.x),qGate.y);
    float rim=length((sidePos-vec2(5.11,16.98))/vec2(3.93,3.42));
    float deposit=1.-smoothstep(.84,1.25,rim+.33*(pores.r-.5));
    vec4 streak=texture2D(uVein,qGate.xy*vec2(.47,.039)+.058*bed.r);
    float drip=smoothstep(.07,.34,.61-streak.r)*smoothstep(2.,3.3,sidePos.x)*(1.-smoothstep(7.,8.4,sidePos.x));
    drip*=smoothstep(7.8,13.2,qGate.y)*(1.-smoothstep(13.2,14.8,qGate.y))*smoothstep(6.,9.,qGate.z);
    // Coronal suture and lateral fissures fade where the bone is worn smooth.
    float seam=abs(qGate.z-1.82+.28*sidePos.x+1.81*(bed.r-.5)+.64*(pores.g-.5));
    float suture=(1.-smoothstep(.013,.112,seam))*smoothstep(18.,23.,qGate.y);
    float crack=abs(qGate.x+3.08+.41*(qGate.y-23.)+.7*sin(qGate.y*1.27)+1.42*(bed.r-.5)+.23*(grit.r-.5));
    suture+=.95*(1.-smoothstep(.014,.071,crack))*smoothstep(7.,8.,qGate.z)*smoothstep(19.9,21.5,qGate.y)*(1.-smoothstep(24.3,26.4,qGate.y));
    hStone+=.023*rockNoise-.024*fissure-.018*suture-.013*pits;
    float eroded=gateSat(.23+.98*rockNoise+.45*deposit+.29*drip);
    vec3 tone=mix(vec3(.71,.625,.49),vec3(.335,.272,.194),eroded);
    float stain=smoothstep(.56,.78,bed.r+.11*grit.g+.14*(pores.r-.5));
    float moss=stain*gateSat(.19+.72*nr.y+.25*(1.-smoothstep(10.,14.,qGate.y)));
    tone=mix(tone,vec3(.119,.135,.062),moss*.81);
    tone=mix(tone,tone*vec3(.54,.57,.63),gateSat(.62*deposit+drip));
    float grain=clamp(.932+.86*rockNoise+.70*(grit.g-.5)-.34*pits-.58*fissure-.57*suture,.092,1.51);
    gain=pow(max(.061,gain),1.59)*(.34+.66*vSurfaceLight.y);
    diffuseColor.rgb=tone*grain*gain;
  }else if(surface<1.5){
    float apical=smoothstep(5.04,7.45,qGate.y);
    diffuseColor.rgb*=vec3(.99,.97,.904)*(.94-.55*apical)*(.95+.45*rockNoise-.31*fissure-.21*pits);
    diffuseColor.rgb*=.27+.73*smoothstep(5.72,9.15,qGate.z);
    hStone*=.53;
  }else if(surface<2.5){
    float line=qGate.y*.79+qGate.x*.094+.23*sin(.84*qGate.x+.31*qGate.z)+.48*(bed.r-.5)+.32*(pores.r-.5);
    float seam=(1.-smoothstep(.004,.062,abs(fract(line)-.5)))*(1.-weight.y)*smoothstep(.32,.68,pores.r);
    float overhang=1.-smoothstep(4.73,10.2,qGate.y);
    float dark=1.-smoothstep(5.,10.,qGate.z);
    float mouth=1.-smoothstep(2.5,6.,abs(qGate.x));
    float ao=(.33+.67*smoothstep(-.33,1.53,qGate.y))*(.25+.75*overhang+.37*smoothstep(9.86,14.,abs(qGate.x)));
    ao*=1.-.86*dark*mouth;
    float green=smoothstep(.50,.79,pores.r+.35*(bed.g-.5)+.23*nr.y);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.058,.086,.026),green*.87);
    diffuseColor.rgb*=ao*clamp(1.03+1.79*rockNoise-.61*fissure-.56*seam-.54*pits,.069,1.72);
    hStone=.098*rockNoise-.046*fissure-.051*seam-.031*pits;
  }else if(surface==8.){
    vec2 f=vec2(abs(qGate.x)-8.36,qGate.y-5.73-sign(qGate.x)*.22);
    float r=length(f),a=atan(f.x,f.y+.0002);
    float b=mod(a+.392699,.785398)-.392699;
    float star=abs(r*sin(b))-.101*(1.-r*cos(b)/mix(.38,.735,step(.70,abs(cos(2.*a)))));
    float aa=max(.003,fwidth(qGate.x)*.63);
    float thread=1.-smoothstep(-aa,aa,star);
    thread+=1.-smoothstep(.015-aa,.015+aa,abs(r-.475));
    thread+=1.-smoothstep(.009-aa,.009+aa,abs(r-.532));
    thread+=1.-smoothstep(.024-aa,.024+aa,abs(abs(f.x)-.814));
    thread+=1.-smoothstep(.024-aa,.024+aa,abs(f.x));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.49,.174),gateSat(thread)*smoothstep(.1,.43,grit.a));
    diffuseColor.rgb*=.78+.72*rockNoise+.125*sin(qGate.y*271.);
    hStone=.003*rockNoise;
  }else if(surface==9.){
    // Exposed crown bedding: match the rocky walking slope rather than a
    // uniformly green cap. The mottled seams break up its broad rear face.
    float bedLine=qGate.y*.66+qGate.x*.06+.21*sin(qGate.x*.68+qGate.z*.45)+.42*(bed.r-.5);
    float bedding=(1.-smoothstep(.017,.087,abs(fract(bedLine)-.5)))*smoothstep(.25,.74,pores.r);
    float damp=smoothstep(.53,.82,bed.g+.25*(pores.r-.5));
    diffuseColor.rgb*=mix(vec3(.83,.88,.90),vec3(.77,.76,.64),damp*.54);
    diffuseColor.rgb*=clamp(.99+1.45*rockNoise-.49*fissure-.36*pits-.49*bedding,.26,1.60);
    hStone=.087*rockNoise-.040*fissure-.043*bedding;
  }else{
    diffuseColor.rgb*=.98+rockNoise*.67+.21*(grit.g-.5);
    if(surface==5.)totalEmissiveRadiance+=burning*2.45;
    hStone*=.23;
  }
  totalEmissiveRadiance+=burning*lamp*(.117+2.84*diffuseColor.rgb)*(.58+.42*dot(nr,normalize(delta)));
`;

export function gateLimestone(low,uTime){
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.845});
  mat.name='Skull Peak | salt and limestone';
  const tex=karst(low);
  mat.addEventListener('dispose',()=>tex.dispose());
  mat.customProgramCacheKey=()=>low?'skull_peak_mobile':'skull_peak_detail';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uVein={value:tex};shader.uniforms.uGateTime=uTime;
    shader.vertexShader=common+'attribute vec3 aWeather;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vCliffPosition=position;vCliffNormal=normal;vSurfaceLight=aWeather;');
    shader.fragmentShader=(low?'#define GATE_LITE\n':'')+common+stone+shader.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+weather)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n if(surface==3.||surface==4.)roughnessFactor=.393;')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n if(surface==3.||surface==4.)metalnessFactor=.54;')
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+
        (low?'':'normal=gateGradient(-vViewPosition,normal,hStone);'));
  };
  return mat;
}
