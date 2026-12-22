// A pair of opposing observation posts. Gameplay is registered at map load,
// artwork streams independently for each side of the island.
import * as T from 'three';
import { TOWERS, RISE, registerRook } from './roostSite.js';
import { roostTree } from './roostTree.js';
import { roostSpiral } from './roostSpiral.js';
import { roostHouse } from './roostHouse.js';
import { roostDeck } from './roostDeck.js';
import { onGuildMark,drawGuildMark } from '../guildMark.js';
import { buildGuildHall,beginGuildHall,tickGuild,disposeGuildHall } from '../guildFinish.js';

function standard(P,{blue,far,low}){
 const z=8.73,accent=blue?0x155e9a:0xb52920,gold=0xe4aa51;
 P.rod('wood',0x52301d,[0,0,z],[0,6.28,z],.105,9,.073);
 for(const h of [.22,1.2,3.52,5.92,6.24])P.rod('brass',gold,[0,h-.09,z],[0,h+.09,z],.134,8);
 P.rod('brass',gold,[0,6.33,z],[0,6.64,z],.14,8,.015);
 // Team roundel inset into the fighting floor, aligned with flagHome.
 if(far)return;
 const pt=(a,r,h)=>[r*Math.sin(a),h,6.62+r*Math.cos(a)],n=low?24:48;
 for(let i=0;i<n;i++){
  const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
  P.tri('paint',accent,pt(0,0,.016),pt(a,1.19,.016),pt(b,1.19,.016));
  P.quad('brass',gold,pt(a,1.1,.018),pt(a,1.16,.018),pt(b,1.16,.018),pt(b,1.1,.018));
 }
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,r=i%2?.695:1.038;
  P.tri('brass',gold,pt(a,0,.024),pt(a-.3927,.255,.024),pt(a,r,.024));
  P.tri('paint',0xffebc0,pt(a,0,.024),pt(a,r,.024),pt(a+.3927,.255,.024));
 }
}
// Authored artwork is identical across LODs. Retain at most one canvas
// and uploaded image per team, independent of streaming eviction.
const cloth=new Map(),materials=new WeakMap(),fallbackClock={value:0};
function flagTexture(blue,color){
 if(typeof document==='undefined')return null;
 let art=cloth.get(blue);
 if(!art){
  const c=document.createElement('canvas');c.width=512;c.height=320;
  const p=c.getContext('2d');
  p.fillStyle=color;p.fillRect(0,0,512,320);
  p.fillStyle='#34181137';for(let i=0;i<320;i+=4)p.fillRect(0,i,512,1);
  p.strokeStyle='#ffdb88';p.lineWidth=6;p.strokeRect(13,14,486,292);
  p.fillStyle='#ebbf75';for(let i=0;i<6;i++)p.fillRect(8,26+i*52,9,8);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  art={map,branded:false,mark(img){
    if(art.branded)return;
    drawGuildMark(p,img,129,32,256,256,'#ffe7ab');
    art.branded=true;map.needsUpdate=true;
  }};
  cloth.set(blue,art);
 }
 // The logo may finish after the far preview. A stable subscription
 // de-duplicates pending callbacks, and a later stream reload can retry.
 if(!art.branded)onGuildMark(art.mark);
 return art.map;
}
function flag(blue,far,clock){
 const color=blue?'#085ca5':'#c2271e',map=flagTexture(blue,color);
 let pool=materials.get(clock);
 if(!pool){pool=new Map();materials.set(clock,pool);}
 let mat=pool.get(blue);
 if(!mat){
  mat=new T.MeshStandardMaterial({color:map?0xffffff:color,map,side:T.DoubleSide,roughness:.91});
  // The existing area and guild disposers release each mesh's unique
  // geometry but intentionally keep explicitly shared materials alive.
  mat.userData.shared=true;
  mat.customProgramCacheKey=()=> 'rook-standard-v2';
  mat.onBeforeCompile=s=>{
   s.uniforms.halyard=clock;
   s.vertexShader='uniform float halyard;\n'+s.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\nfloat f=mod(halyard,4096.)*3.5-uv.x*7.4;transformed.z+=uv.x*(.29*sin(f)+.11*cos(2.34*f+uv.y));transformed.y+=uv.x*(.14*sin(f*.66)-.19);');
  };
  pool.set(blue,mat);
 }
 // Only the silhouette tessellation changes at a distance, not its
 // design, clock, pose epoch or coat of arms.
 const geo=new T.PlaneGeometry(3.65,2.35,far?4:18,far?1:6);
 const m=new T.Mesh(geo,mat);m.name='rook_standard';m.position.set(1.912,4.75,8.73);m.userData.noMerge=true;
 return m;
}
export function parts(t){
 return [
  {id:t.id+'_tree',at:0,dress(P,s,o){roostTree(P,o);}},
  {id:t.id+'_spiral',at:0,dress(P,s,o){roostSpiral(P,{...o,blue:t.blue});}},
  {id:t.id+'_gallery',at:RISE,dress(P,s,o){
    const opt={...o,blue:t.blue};
    roostDeck(P,opt);roostHouse(P,opt);standard(P,opt);
  }}
 ];
}
function shell(t,far,clock){
 const root=new T.Group();root.name=t.id+(far?'_far':'_close');
 root.position.set(t.x,t.y,t.z);root.rotation.y=t.yaw;root.userData.noMerge=true;
 const pennant=flag(t.blue,far,clock);pennant.position.y+=RISE;root.add(pennant);
 return root;
}
function insert(parent,piece,model){model.position.y=piece.at;parent.add(model);}
export function buildTower(t,low=false,far=false,clock=fallbackClock){
 const root=shell(t,far,clock);
 for(const segment of parts(t))insert(root,segment,buildGuildHall(segment,low,far));
 return root;
}
function ready(near,far,clock){
 return {near,far,tick(time){tickGuild(time);if(clock===fallbackClock)clock.value=time;},
  onDispose(){for(const g of [near,far])disposeGuildHall(g);}};
}
export const rooks=TOWERS.map(t=>({
 id:t.id,rect:[t.x-10,t.x+10,t.z-10,t.z+10],nearRadius:[74,125],loadRadius:[106,172],
 register(h){registerRook(t,h);},
 buildFar({uTime=fallbackClock}={}){return buildTower(t,true,true,uTime);},
 build({low,farPreview,uTime=fallbackClock}){return ready(buildTower(t,low,false,uTime),farPreview||buildTower(t,true,true,uTime),uTime);},
 *buildSteps({low,farPreview,uTime=fallbackClock}){
  const near=shell(t,false,uTime);
  for(const p of parts(t)){
   const job=beginGuildHall(p,low);let model;
   do{yield;model=job.step(low?2.2:3.5);}while(!model);
   insert(near,p,model);
  }
  return ready(near,farPreview||buildTower(t,true,true,uTime),uTime);
 }
}));
