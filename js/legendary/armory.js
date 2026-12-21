import * as THREE from 'three';
import {smith} from './smith.js';
import {guns} from './gunPatterns.js';

// The art is authored on its side for engraving. Bake directly into the game's
// butt +Z frame so the normal carry, equipment and shooting rigs all agree.
const stocks=new Map(), metalwork=new Map();
export function legendaryMusket(base,low=false,gilded=false){
 if(!Object.hasOwn(guns,base))return null;
 const key=base+':'+Number(!!low),finish=Number(!!gilded);
 const spec=guns[base];
 if(!stocks.has(key)){
  const tools=smith(!!low);
  spec.carve(tools,spec);
  const g=tools.finish().rotateX(Math.PI*.5);
  g.name='Armoury / '+base;
  stocks.set(key,g);
 }
 if(!metalwork.has(finish)){
  const m=new THREE.ShaderMaterial({
   name:finish?'Gilded heirloom':'Engraved heirloom',vertexColors:true,side:THREE.DoubleSide,
   uniforms:{gilded:{value:finish}},toneMapped:false,vertexShader,fragmentShader
  });
  m.userData.shared=true;
  metalwork.set(finish,m);
 }
 const mesh=new THREE.Mesh(stocks.get(key),metalwork.get(finish));
 mesh.name='Heirloom / '+base;
 Object.assign(mesh.userData,{base,legendary:true,gilded:!!gilded,muzzle:[0,.06,spec.length],spark:spec.glow});
 return mesh;
}

const vertexShader=`
 attribute float finish;
 varying float k;
 varying vec3 tint,N,V,P;
 void main(){
  k=finish; tint=color; N=normalMatrix*normal; P=position;
  vec4 p=modelViewMatrix*vec4(position,1.);
  V=mix(-p.xyz,vec3(0.,0.,1.),float(isOrthographic));
  gl_Position=projectionMatrix*p;
 }`;
const fragmentShader=`
 varying float k;
 varying vec3 tint,N,V,P;
 uniform float gilded;
 float sat(float x){return clamp(x,0.,1.);}
 float hash(vec2 p){
   vec3 q=fract(vec3(p.xyx)*.1031);
   q+=dot(q,q.yzx+33.33);
   return fract((q.x+q.y)*q.z);
 }
 void main(){
  vec3 eye=normalize(V);
  vec3 n=normalize(N);
  n*=dot(eye,n)<0.?-1.:1.;
  vec3 R=reflect(-eye,n);
  float edge=pow(1.-sat(dot(eye,n)),3.);
  float lit=sat(dot(n,normalize(vec3(-.56,.8,.46))));
  vec2 uv=vec2(P.y+.57*P.x,P.z);
  float streak=(R.x*.24+R.y+.55*P.z+.11*sin(P.z*10.+P.y*9.));
  float metal=.16+1.48*smoothstep(-.28,.12,streak)-1.1*smoothstep(.18,.24,streak)
     +1.7*smoothstep(.42,.61,streak)-1.76*smoothstep(.62,.72,streak);
  float frost=smoothstep(.78,.98,abs(R.x*.81+R.y*.47+R.z*.31));
  float glint=pow(sat(dot(R,normalize(vec3(.21,.8,.56)))),16.);
  float wire=pow(sat(1.-abs(streak-.135)*4.),5.)+pow(sat(1.-abs(streak-.51)*3.),8.);
  float speck=hash(floor(uv*1300.));
  float patina=hash(floor(uv*197.));
  float grainy=sin(89.*uv.y+33.*uv.x)+.66*sin(100.*uv.x-12.*uv.y);
  float stria=hash(floor(vec2(uv.x*1640.+grainy*1.1,uv.y*12.)));
  float grain=.77+.124*speck+.149*stria+.149*patina;
  float burl=sin(uv.x*580.+grainy*2.+sin(uv.y*14.)*4.5);
  vec3 gold=vec3(.93,.5,.095);
  vec3 rgb=mix(tint,gold*(.22+dot(tint,vec3(.56))),gilded*.84);
  vec3 col=rgb*(metal+lit*.24)*grain;
  col+=mix(sqrt(rgb),vec3(1.),.15)*(frost*.65+glint*1.1+.24*wire);
  col+=edge*(.19+rgb*.49);
  if(k>.5 && k<1.5)col=rgb*(.72+lit*1.46)*grain*(.88+.12*burl+.11*stria)+.12*edge+.07*glint;
  if(k>1.5 && k<2.5)col=tint*(.18+2.25*pow(.5+.5*sin(dot(R,vec3(4.,8.,9.))),2.))+.2*edge+glint*1.41;
  if(k>2.5 && k<3.5)col=(1.49+.58*sin(uv.x*48.+uv.y*41.))*tint+.25*sqrt(tint)+.2*glint;
  if(k>3.5 && k<4.5)col=(tint*(.56+lit*.83)*(.78+.28*smoothstep(.05,.87,abs(n.z)))+.084*edge)*grain;
  if(k>4.5)col=tint*(.62+lit);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`;
