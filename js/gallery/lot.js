// Hill Street, lot 47. The street grade is shared with the original hall.
// These hooks run before Foot records its shops or interactive stations.
import * as T from 'three';
import {t2w,t2wYaw} from '../island/coast.js';
import {CASINO_ON} from '../island/casinoData.js';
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
 // Share the same indoor boundaries with Harbor weather. Leave both
 // outdoor terraces uncovered. The rear wall follows the Coliseum ramp.
 const rooms=world.weatherShelter?.rooms?.();
 if(rooms){
  for(let i=rooms.length-1;i>=0;i--)if(/^casino($|_)/.test(rooms[i].id))rooms.splice(i,1);
  const at=(x,z)=>layout.footToHarbor(...site.toWorld(x,z));
  function cover(l,r,b,f,base,ceiling){
   const a=(l+r)*.5,h=(b+f)*.5;
   const [x,z]=at(a,h),[u,v]=at(a+1,h);
   rooms.push({id:'captains_gallery_'+rooms.length,x,z,ux:u-x,uz:v-z,hw:(r-l)*.5,hd:(f-b)*.5,y0:base+2.54,ceil:ceiling+2.72});
  }
  cover(-31.71,8.19,-15.74,7.19,0,9.53);
  cover(-20.43,7.94,-22.18,-15.71,0,9.53);
  cover(-8.04,7.94,-33.31,-22.15,0,9.53);
  cover(-31.71,8.19,-15.74,4.67,9.54,14.02);
  cover(-20.43,7.94,-20.46,-15.71,9.54,14.02);
  cover(-17.96,7.94,-51.01,-20.44,9.54,21.72);
  for(let i=0;i<9;i++){
   const l=-17.96+2.88*i;
   cover(l,l+2.89,-51.01-(i+.5)*1.91,-50.99,9.54,21.72);
  }
 }
 const clamp=world.camClamp;
 world.camClamp=(out,x,y,z)=>{
  clamp(out,x,y,z);
  return site.clamp(out,x,y,z,layout.harborToFoot);
 };
 return world
}
