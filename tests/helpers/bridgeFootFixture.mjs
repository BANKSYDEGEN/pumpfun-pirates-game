import { register } from 'node:module';
register('./threeLoader.mjs',import.meta.url);
globalThis.location=new URL('http://localhost/?coast=1');
const T=await import('three');
const F=await import('../../js/island/foot.js');
const HR=await import('../../js/island/areas/hillRound.js');
const {createWalker}=await import('../../js/onfoot/walker.js');
const {PIER,PLATFORMS}=await import('../../js/island/areas/gillySite.js');
const mat=new T.MeshLambertMaterial(),MATS=new Proxy({},{get:()=>mat}),atlas={R:new Proxy({},{get:()=>[0,0,1,1]})};
function el(){return {style:{},getContext:()=>ctx,addEventListener(){}};}
const ctx=new Proxy({measureText:s=>({width:10*s.length}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(t,k)=>t[k]??(()=>ctx)});
globalThis.Image=class {};
globalThis.document={baseURI:location.href,createElement:el,createElementNS:el};
// No external fetches in this local fixture. The unrelated Skull Cave idol
// is a decoration that streams in the background on High, not route support.
globalThis.fetch=url=>{
 if(new URL(typeof url==='string'?url:(url.url??url.href)).pathname==='/assets/pirates/pirate_male_v7_lo.glb')return new Promise(()=>{});
 throw Error('Unexpected request in the bridge walk fixture: '+url);
};
globalThis.addEventListener=()=>{};
export const params={MATS,OUT:MATS,atlas,uTime:{value:0},uWaves:{value:0},decorHulls:false};
export function fixture(low){
 const scene=new T.Scene(),floor=F.createFoot({scene,low,...params});
 const world={ground:floor.groundAt,stand:floor.groundAt,water:floor.waterAt,blocked:floor.blocked,layer:floor.setLayer};
 const camera=new T.PerspectiveCamera(),obj=new T.Group();scene.add(obj);
 const walker=createWalker({camera,canvas:el(),world,pirate:{object:obj,update(){}},touch:low,low,canExplore:()=>true});
 const {ax,az,bx,bz,yaw,ya,yb,L,half}=HR._hb,paths=F.MAP_PATHS().areas;
 const high=paths.find(p=>p.id==='rb_plateau_path'),fish=paths.find(p=>p.id==='fish_approach');
 const pt=(d,o=0)=>[bx+Math.sin(yaw)*d+Math.cos(yaw)*o,bz+Math.cos(yaw)*d-Math.sin(yaw)*o];
 const land=pt(4), shore=pt(15.161), cast=F.INTERACT.find(q=>q.id==='lagoon_fish');
 const [, , ,z0,z1]=PLATFORMS.find(p=>p[0]==='lagoon_gilly_apron');
 const path=[[ax-Math.sin(yaw),az-Math.cos(yaw)],pt(-.30),land,shore,...high.pts,...fish.pts.slice(1),
  [PIER[0],(z0+z1)/2],PIER,[cast.x,cast.z+.8]];
 function walk(route,hz=60) {
   const [x,z]=route[0], [p,q]=route[1], {w}=walker;
   walker.enter(x,z,Math.atan2(p-x,q-z));
   const marks=[],errors=[];let prev=w.y,maxStep=0,maxEase=0,frames=0;
   for(const [x,z] of route.slice(1)){
     let n=0;
     while(Math.hypot(x-w.x,z-w.z)>.147&&n++<3600){
       w.camYaw=Math.atan2(x-w.x,z-w.z); w.keys.KeyW=true;
       walker.update(1/hz);frames++;
       const dy=Math.abs(prev-w.y); maxStep=Math.max(maxStep,dy);
       maxEase=Math.max(maxEase,Math.abs(w.body.off));
       if(w.swim||w.air||dy>.24)errors.push([w.x,w.z,w.y,dy,w.swim,w.air]);
       prev=w.y;
     }
     w.keys.KeyW=false;marks.push({goal:[x,z],actual:[w.x,w.z,w.y],n});
     if(n>=3600)break;
   }
   return {marks,err:errors.slice(0,8),count:errors.length,maxStep,maxEase,frames};
 }
 return {walk,path,fish,high,floor,pt,land,shore,HB:HR._hb,T,F,scene,cast,HR};
}
