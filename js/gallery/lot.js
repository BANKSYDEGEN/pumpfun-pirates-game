// Hill Street, lot 47. The street grade is shared with the original hall.
// These hooks run before Foot records its shops or interactive stations.
import * as T from 'three';
import {t2w,t2wYaw} from '../island/coast.js';
import {CASINO_ON} from '../island/casinoData.js';
import {setGalleryLight} from './light.js';
import {makeSite} from './rooms.js';

let pending,model;
export const galleryPlaced=()=>!!model;
export const galleryBuilding=()=>model?.lod;
export function gallerySite({LOTS_MAP}){
 if(!model)return false;
 LOTS_MAP?.push({id:'gallery',lx:21.25,z:-50.4,w:16.6,d:14.4,side:1,label:'THE CAPTAINS’ GALLERY',col:'#ae8140',tc:'#ffe5b3',ldx:40,ldy:-60});
 return true;
}
async function image(url){
 const img=new Image();img.src=url;await img.decode();return img
}
export function loadGallery(low){
 if(!CASINO_ON)return Promise.resolve(null);
 return pending??=build(low).catch(error=>{
  pending=null;
  console.warn('Gallery unavailable',error);
  return null;
 });
}
async function build(low){
 // These are the game's existing twenty release-pinned captain portraits.
 const catalog=[1,10,11,12,13,15,16,33,74,100,106,172,224,250,253,307,310,321,325,333];
 const [skull,{buildGallery},sculpture]=await Promise.all([
  image('./assets/skull_transparent.png'),
  import('./exhibit.js'),import('./sculpture.js')
 ]);
 const images={};
 const rig=sculpture.studioModel().catch(e=>{console.warn('Gallery sculptures unavailable',e);return null});
 await Promise.all(catalog.map(async id=>{images[id]=await image('./assets/captains/'+id+'.jpg').catch(()=>skull)}));
 const site=makeSite(),{root}=buildGallery(T,{images,skull,low,site});
 root.name='CaptainsGallery';
 site.finish();
 const statue=await rig;
 if(statue)try{root.add(sculpture.pairedSculptures(T,statue))}catch(e){console.warn('Gallery sculpture bake failed',e)}
 const [x,z]=t2w(21.25,-50.4),p={x,y:2.72,z,yaw:t2wYaw(-Math.PI/2)};
 root.rotation.y=p.yaw;
 const lod=new T.LOD();lod.name='Gallery47';lod.position.set(x,p.y,z);
 lod.addLevel(root,0);lod.addLevel(new T.Group(),low?127:230);
 model={site,p,lod};
 return model
}

export function attachGallery(world,layout){
 if(!model||!world.foot?.root.getObjectByName('CaptainsGallery'))return world;
 const site=model.site.connect(world.foot,model.p);
 const at=(x,z)=>layout.footToHarbor(...site.toWorld(x,z));
 setGalleryLight(at(0,0),at(1,0));
 clearFoundation(world.foot.root,model.p);
 // Flocks already sample the terrain ahead of each wing beat. Include
 // the gallery in that survey, with a gradual approach on either side.
 world.foot.root.traverse(o=>{
  if(o.name!=='island_birds'||o.userData.galleryFlight)return;
  const tick=o.userData.tick;
  if(typeof tick!=='function')return;
  let ground;
  const clearance=(x,z)=>{
   const h=ground?.(x,z)??0;
   const u=model.p.x-x,v=model.p.z-z;
   const distance=Math.hypot(Math.max(-31.85-u,0,u-8.62),Math.max(-68.35-v,0,v-9.08));
   if(distance>60)return h;
   return Math.max(h,(model.p.y+25.7)*(1-T.MathUtils.smoothstep(distance,3.5,60)));
  };
  o.userData.tick=(t,cam,H)=>{ground=H;tick(t,cam,clearance)};
  o.userData.galleryFlight=true;
 });
 // Share the same indoor boundaries with Harbor weather. Leave both
 // outdoor terraces uncovered. The rear wall follows the Coliseum ramp.
 const rooms=world.weatherShelter?.rooms?.();
 if(rooms){
  for(let i=rooms.length-1;i>=0;i--)if(/^casino($|_)/.test(rooms[i].id))rooms.splice(i,1);
  function cover(l,r,b,f,base,ceiling){
   const a=(l+r)*.5,h=(b+f)*.5;
   const [x,z]=at(a,h),[u,v]=at(a+1,h);
   rooms.push({id:'captains_gallery_'+rooms.length,x,z,ux:u-x,uz:v-z,hw:(r-l)*.5,hd:(f-b)*.5,y0:base+2.54,ceil:ceiling+2.72});
  }
  for(const [base,top,front] of [[0,9.53,7.19],[9.54,14.02,4.67]]){
   cover(-31.71,8.19,-15.8,front,base,top);
   // Follow the two angled walls in short strips so the plaza stays outdoors.
   for(let i=0;i<12;i++){
    const f=-15.78-i*1.466,mid=f-.733;
    const left=mid> -26.157?-31.78+(-mid-15.816):-21.446+(-mid-26.157)*.473;
    cover(left,7.94,f-1.48,f,base,mid< -20.44&&base?21.72:top);
   }
   const high=base?21.72:top;
   cover(-17.96,7.94,-51.01,-33.32,base,high);
   for(let i=0;i<12;i++){
    const l=-17.96+2.16*i;
    cover(l,l+2.17,-51.01-(i+.5)*1.43,-50.99,base,high);
   }
  }
 }
 const clamp=world.camClamp;
 world.camClamp=(out,x,y,z)=>{
  clamp(out,x,y,z);
  return site.clamp(out,x,y,z,layout.harborToFoot);
 };
 return world
}

// Excavate only the hidden part of the ground mesh. The height field, street,
// Coliseum ramp and terrain editor remain untouched, including on LOD changes.
function clearFoundation(root,p){
 // The gallery sits in the urban terrain cell. Only this cell needs the
 // extra test. Streaming swaps its geometry but keeps the material.
 const cell=root.getObjectByName('chunk_1_2');
 if(!cell?.material||cell.material.userData.galleryCut)return;
 const base=cell.material,terrain=base.clone();
 cell.material=terrain;
 const prepare=base.onBeforeCompile,key=base.customProgramCacheKey();
 terrain.onBeforeCompile=function(s,r){
  prepare.call(this,s,r);
  s.uniforms.galleryOrigin={value:new T.Vector2(p.x,p.z)};
  s.fragmentShader='uniform vec2 galleryOrigin;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
    vec2 lotCoord=galleryOrigin-vOP.xz;
    if(lotCoord.x> -31.78 && lotCoord.x<7.59 && lotCoord.y<7.16 && lotCoord.y> -67.535){
     float x=lotCoord.x,z=lotCoord.y;
     float left;
     if(z> -26.157)left=max(-31.78,-47.60-z);
     else if(z> -33.36)left=-21.446-.473*(z+26.157);
     else left=-17.594;
     if(x>left && z> -50.795-.666*(x+17.594))discard;
    }`);
 };
 terrain.customProgramCacheKey=()=>key+'-gallery-foundation';
 terrain.userData.galleryCut=true;
 terrain.needsUpdate=true;
}
