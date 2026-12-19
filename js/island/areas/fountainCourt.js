// Fountain Plaza art only. All walk geometry, obstruction and wish positions are owned by hillRound.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LIB_ID, libMaterial } from '../libTex.js';
import { softRamp } from '../look.js';
const limestone=0xaa9c88,coping=0xc7bba6,damp=0x7f8b83,slate=0x48606a,bronze=0xa67b50;
const TAU=Math.PI*2;
function painted(g,hex,layer=hex===coping||hex===damp?LIB_ID.stone_trim:hex===bronze?LIB_ID.iron:LIB_ID.stone_ashlar){
 const c=new T.Color(hex),p=g.attributes.position,n=g.attributes.normal;
 const a=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){const shade=.94+.06*Math.sin(p.getX(i)*4.9+p.getZ(i)*3.3)+.018*Math.cos(p.getY(i)*17+p.getX(i)*8);
   const f=shade*(n?.getY(i)<-.1?.91:1);a[i*3]=c.r*f;a[i*3+1]=c.g*f;a[i*3+2]=c.b*f;}
 const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,(layer*2+.5)/32,0);
 g.setAttribute('color',new T.BufferAttribute(a,3));return g;
}
function join(parts){
 const g=mergeGeometries(parts);for(const p of parts)p.dispose();g.computeBoundingSphere();return g;
}
const solidMat=new Map();
function stoneMat(low){
 if(!solidMat.has(low))solidMat.set(low,libMaterial(new T.MeshToonMaterial({vertexColors:true,gradientMap:softRamp()}),low));
 return solidMat.get(low);
}
function lathe(parts,profile,segments,hex){parts.push(painted(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),segments),hex));}
function bowl(parts,r,y,drop,n){
 // Open interior, rolled edge, exterior tapers away under the projecting drip lip.
 lathe(parts,[[r*.18,y-drop],[r*.68,y-drop*.64],[r*.92,y-drop*.26],[r,y-.065],[r,y+.02],
 [r*.97,y+.06],[r*.91,y+.02],[r*.87,y-.11],[r*.7,y-.17],[r*.28,y-.18]],n,limestone);
 lathe(parts,[[r*.93,y-.13],[r*.98,y-.095],[r*.98,y-.061],[r*.93,y-.06]],n,coping);
}
export function createFountainSolid(low=false,far=false){
 const n=far?8:low?12:24,parts=[];
 // Full outer ashlar ring + visible inner wall and floor, no solid cylinder under the waterline.
 lathe(parts,[[4.19,.025],[4.2,.16],[4.08,.19],[4.06,.54],[4.17,.63],[4.18,.73],
 [4.12,.79],[3.93,.79],[3.88,.71],[3.86,.44],[3.76,.31],[3.68,.24],[0,.24]],n,limestone);
 lathe(parts,[[4.173,.655],[4.197,.68],[4.19,.755],[4.135,.81],[3.96,.81],[3.918,.773]],n,coping);
 lathe(parts,[[3.879,.63],[3.865,.55],[3.86,.49],[3.858,.437]],n,damp);
 lathe(parts,[[0,.23],[3.56,.23],[3.79,.32],[3.82,.37]],n,slate);
 // Carved, shouldered plinth and cowl; matching heights/silhouette on all tiers.
 lathe(parts,[[1.23,.25],[1.23,.51],[1.05,.58],[1.03,.83],[.88,.94],[.94,1.02],[.94,1.12],
 [.7,1.22],[.55,1.64],[.49,2.06],[.58,2.38],[.73,2.47],[.73,2.62]],n,limestone);
 bowl(parts,2.13,3.14,.59,n);
 lathe(parts,[[.5,3.0],[.5,3.39],[.41,3.48],[.34,4.35],[.51,4.49]],n,limestone);
 bowl(parts,1.08,4.92,.43,n);
 lathe(parts,[[.3,4.77],[.26,5.1],[.14,5.35],[.115,5.49],[.2,5.55],[.18,5.67],[.061,5.78],[0,5.80]],n,bronze);
 if(!far) for(let i=0;i<8;i++){
   const a=i*TAU/8, x=Math.sin(a),z=Math.cos(a);
   parts.push(painted(new T.BoxGeometry(.61,.32,.065).rotateY(a).translate(4.065*x,.36,4.065*z),i%2?0x9a9384:0xa29d90));
   if(!low){parts.push(painted(new T.BoxGeometry(.32,.11,.074).rotateY(a).translate(4.09*x,.36,4.09*z),bronze));}
 }
 const root=new T.Group();root.name='rb_fountain_glb';
 const mesh=new T.Mesh(join(parts),stoneMat(low)); mesh.name='rb_fountain_glb_mesh';mesh.receiveShadow=!far;mesh.castShadow=!low&&!far;root.add(mesh);
 return root;
}
function waterGeo(radius,y,segments){
 return new T.CircleGeometry(radius,segments).rotateX(-Math.PI/2).translate(0,y,0);
}
export function createFountainWater(low=false,far=false){
 const n=far?8:low?12:24,parts=[];
 const v='varying vec3 vP;\n#include <fog_pars_vertex>\nvoid main(){vP=position;vec4 mvPosition=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}';
 const plane=new T.ShaderMaterial({fog:true,uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{uClock:{value:0}}]),
 vertexShader:v,fragmentShader:`uniform float uClock;varying vec3 vP;
 #include <fog_pars_fragment>
 void main(){
   float r=length(vP.xz),scale=vP.y>4.0?1.0:(vP.y>2.0?2.0:3.81);
   float edge=smoothstep(.73,1.0,r/scale);
   float rip=sin(r*23.0-uClock*3.3+sin(vP.x*6.0)*.18)+sin(vP.z*12.0+vP.x*6.0+uClock*1.5)*.52;
   float fres=smoothstep(.85,1.5,rip);
   vec3 water=mix(vec3(.032,.158,.17),vec3(.092,.275,.27),edge);
   vec3 col=water+vec3(.12,.18,.19)*(.13+fres*.47);
   gl_FragColor=vec4(col,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   #include <fog_fragment>
 }`});
 parts.push(waterGeo(3.85,.62,n),waterGeo(1.94,3.083,n),waterGeo(.98,4.866,n));
 const pool=new T.Mesh(join(parts),plane);pool.name='rb_fountain_water';
 const root=new T.Group();root.add(pool);
 const streams=[];
 if(!far){
   // Four thin spills per bowl, fed from the stone lip and arriving at the next real water level.
   const spill=(r0,y0,r1,y1,width,phase)=>{
     for(let j=0;j<4;j++){const a=phase+j*TAU/4;
       const pts=Array.from({length:low?6:10},(_,i)=>{const u=i/((low?6:10)-1),r=r0+(r1-r0)*u;
         return new T.Vector3(Math.sin(a)*r,y0+(y1-y0)*u*u,Math.cos(a)*r);});
       streams.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts),low?5:9,width,low?3:4,false));
     }
   };
   spill(1.06,4.92,1.66,3.09,.035,.28);
   spill(2.10,3.14,2.66,.64,.05,0);
   streams.push(new T.CylinderGeometry(.015,.045,.50,6,1,true).translate(0,5.94,0));
   const streamMat=new T.MeshBasicMaterial({color:0x98c8ca,transparent:true,opacity:.53,depthWrite:false});
   const m=new T.Mesh(join(streams),streamMat);m.name='rb_fountain_spills';root.add(m);
 }
 return {root, tick:t=>{plane.uniforms.uClock.value=t;}};
}
function quad(parts,A,B,C,D,hex){
 const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([...A,...B,...C,...D],3));
 g.setIndex([0,2,1,0,3,2]);g.setAttribute('uv',new T.Float32BufferAttribute([0,0,0,1,1,1,1,0],2));g.computeVertexNormals();
 parts.push(painted(g,hex,LIB_ID.stone_trim));
}
// Decorative flags stay inside supporting deck and < 3 cm above published walking plane.
export function createCourtPaving({cx,cz,y,rect,low,far=false}){
 const [x0,x1,z0,z1]=rect,parts=[],steps=far?16:low?24:40;
 const bounded=(x,z,h=.024)=>[Math.max(x0+.16,Math.min(x1-.16,x)),y+h,Math.max(z0+.16,Math.min(z1-.16,z))];
 const radial=(r,a,h)=>bounded(cx+Math.sin(a)*r,cz+Math.cos(a)*r,h);
 const flag=[0xbcb5a8,0xc0b9aa,0xb4afa4,0xc6bdaf];
 // Three laid ashlar bands broken by thin open joints; no glossy repeated bright spokes.
 for(const [i,r0,r1] of [[0,6.28,6.66],[1,6.73,8.12],[2,8.18,9.52],[3,9.59,9.95]]){
   for(let s=0;s<steps;s++){
     const a=(s+(i%2)*.5+.012)*TAU/steps,b=(s+1+(i%2)*.5-.012)*TAU/steps;
     quad(parts,radial(r0,a),radial(r0,b),radial(r1,b),radial(r1,a),i===0||i===3?0x888d87:flag[(s*7+i)%flag.length]);
   }
 }
 const ribbon=(A,B,width,col,n)=>{
  const dx=B[0]-A[0],dz=B[1]-A[1],l=Math.hypot(dx,dz),nx=-dz/l,nz=dx/l;
  const at=(t,o)=>bounded(A[0]+dx*t+nx*o,A[1]+dz*t+nz*o,.028);
  for(let i=0;i<n;i++){
   const a=(i+.038)/n,b=(i+.962)/n;
   quad(parts,at(a,-width*.5),at(b,-width*.5),at(b,width*.5),at(a,width*.5),i%3?col:0xb3ada0);
  }
 };
 ribbon([cx-9.7,cz],[x0+.35,cz],3.35,0xc5bdab,far?3:8); // Hill Street.
 ribbon([cx+9.7,cz],[x1-.4,cz],3.0,0xc1b8a9,far?3:8); // Bridge.
 ribbon([cx-7.2,cz+6.9],[-433.8,z1-.28],3.0,0x9fa7a9,far?3:7); // Castle stair, slate-gray border family.
 ribbon([cx-7.25,cz-6.85],[-428.9,z0+.31],3.0,0xb4ac98,far?3:7); // Pirates’ Climb.
 const m=new T.Mesh(join(parts),stoneMat(low));m.name='rb_court_inlay';m.receiveShadow=!far;return m;
}
