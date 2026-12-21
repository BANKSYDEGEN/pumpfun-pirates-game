import * as T from 'three';
import {smith} from './smith.js';
import {patterns} from './patterns.js';
// Shared across captains, avatars, and the inventory viewer. These are the
// four original weapon IDs in the original grip frame. Never grant from here.
const models=new Map(), finishes=new Map();
const sparks={rusty:0xff681e,cutlass:0x3dfcdb,rapier:0xc48aff,bone:0x9def4b};
const vertexShader=`
 attribute float finish;
 varying float k;
 varying vec3 rgb,N,V,P;
 void main(){
  k=finish; rgb=color; N=normalMatrix*normal;P=position;
  vec4 p=modelViewMatrix*vec4(position,1.);
  V=mix(-p.xyz,vec3(0.,0.,1.),float(isOrthographic));
  gl_Position=projectionMatrix*p;
 }`;
const fragmentShader=`
 varying float k;
 varying vec3 rgb,N,V,P;
 float sat(float x){return clamp(x,0.,1.);}
 float hash(vec2 p){
   vec3 p3=fract(vec3(p.xyx)*.1031);
   p3+=dot(p3,p3.yzx+33.33);
   return fract((p3.x+p3.y)*p3.z);
 }
 void main(){
  vec3 eye=normalize(V);
  vec3 n=normalize(N);
  n*=dot(eye,n)<0.?-1.:1.;
  vec3 R=reflect(-eye,n);
  float edge=pow(1.-sat(dot(eye,n)),3.);
  float diffuse=sat(dot(n,normalize(vec3(-.6,.8,.52))));
  vec2 uv=vec2(P.z+P.x*.37,P.y);
  float streak=(R.x*.24+R.y+.56*P.y+.11*sin(P.y*11.+P.z*4.));
  float metal=.13+1.39*smoothstep(-.28,.12,streak)-1.04*smoothstep(.18,.24,streak)
     +1.7*smoothstep(.42,.61,streak)-1.83*smoothstep(.62,.72,streak);
  float frost=smoothstep(.78,.98,abs(R.x*.81+R.y*.47+R.z*.31));
  float glint=pow(sat(dot(R,normalize(vec3(.21,.8,.56)))),16.);
  float wire=pow(sat(1.-abs(streak-.135)*4.),5.)+pow(sat(1.-abs(streak-.51)*3.),8.);
  float speck=hash(floor(uv*1300.));
  float tool=hash(floor(uv*vec2(2900.,53.)));
  float brush=hash(floor(vec2(uv.x*1940.+sin(uv.y*77.+P.x*30.)*.73, uv.y*13.)));
  float mottled=hash(floor(uv*197.));
  float grain=.806+.123*speck+.04*tool+.12*brush+.106*mottled;
  float etch=sin(P.y*136.+sin(P.y*44.)*4.4+sin(P.z*105.)*1.2+P.z*45.);
  if(P.y>.18)grain*=.955+.06*etch+.07*smoothstep(.82,.95,etch);
  vec3 col=rgb*(metal+diffuse*.21)*grain;
  col+=mix(sqrt(rgb),vec3(1.),.17)*(frost*.68+glint*1.12+.18*wire);
  col+=edge*(.19+rgb*.49);
  col*=1.-.37*exp(-90.*abs(P.y-.183))*(1.-smoothstep(.012,.059,abs(P.x)));
  if(k>.5 && k<1.5) col=rgb*(.63+diffuse*1.45)*grain+.12*edge;
  if(k>1.5 && k<2.5) col=rgb*(.18+2.25*pow(.5+.5*sin(dot(R,vec3(4.,8.,9.))),2.))+.2*edge+glint*1.41;
  if(k>2.5 && k<3.5) col=(1.41+.52*sin(uv.x*48.+uv.y*41.))*rgb+.24*sqrt(rgb)+.2*glint;
  if(k>3.5 && k<4.5) col=(rgb*(.22+diffuse*1.16)*(.78+.28*smoothstep(.05,.87,abs(n.z)))+.083*edge)*grain;
  if(k>4.5)col=rgb*(.62+diffuse);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`;
function material(low){
 if(!finishes.has(low)){
  const m=new T.ShaderMaterial({name:'Forged relic',vertexColors:true,side:T.DoubleSide,vertexShader,fragmentShader,toneMapped:false});
  m.userData.shared=true;finishes.set(low,m);
 }
 return finishes.get(low);
}
export function legendaryGeometry(base,low=false){
 if(!Object.hasOwn(patterns,base))return null;
 const id=base+':'+Number(!!low);
 if(!models.has(id)){
  const work=smith(!!low),[z,y]=patterns[base](work);
  const g=work.finish();g.userData.tip=[0,y,-z];g.name='Relic / '+base;
  models.set(id,g);
 }
 return models.get(id);
}
export function legendarySword(base,low=false){
 const geometry=legendaryGeometry(base,low);if(!geometry)return null;
 const obj=new T.Mesh(geometry,material(!!low));
 obj.name='Relic / '+base;
 Object.assign(obj.userData,{base,legendary:true,tip:[...geometry.userData.tip],trail:sparks[base]});
 return obj;
}
