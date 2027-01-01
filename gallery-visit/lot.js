// Opt-in Harbor session. Normal launches retain the regular casino module.
import * as T from 'three';
import * as original from '../js/island/casino.js?standard';
import {makeSite} from './rooms.js';
export * from '../js/island/casino.js?standard';
let pending=null,model=null;
export const clubPlaced=()=>!!model||original.clubPlaced();
export function loadCasinoReady(low){
 return pending??=build(low).catch(err=>{
  console.error("Gallery could not load. Restoring the standard building.",err);
  return original.loadCasinoReady(low)
 });
}
async function image(url){
 const img=new Image();img.src=url;await img.decode();return img
}
async function build(low){
 const [catalog,skull,{buildGallery},{studioModel,pairedSculptures}]=await Promise.all([
  fetch(new URL('./art.json',import.meta.url)).then(r=>r.json()),image('./assets/skull_transparent.png'),
  import('./exhibit.js'),import('./sculpture.js')
 ]);
 const images={};
 const rig=studioModel();
 await Promise.all(Object.entries(catalog).map(async ([id,jpg])=>{images[id]=await image('data:image/jpeg;base64,'+jpg)}));
 const site=makeSite(),gallery=buildGallery(T,{images,skull,low,site});
 const root=gallery.root;root.name='CaptainsGallery';
 root.add(pairedSculptures(T,await rig));site.finish();
 const p=original.casinoPlace();root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw;
 // Keep the distant island view inexpensive. The furthest room is 69 m from the door.
 const lod=new T.LOD();lod.name='Gallery47';lod.position.copy(root.position);root.position.setScalar(0);
 lod.addLevel(root,0);lod.addLevel(new T.Group(),low?127:230);
 model={site,p,gallery,lod};
 return model
}
export function casinoSite(args){
 if(!model)return original.casinoSite(args);
 args.LOTS_MAP?.push({lx:21.25,z:-50.4,w:16.6,d:14.4,side:1,label:'THE CAPTAINS’ GALLERY',col:'#ae8140',tc:'#ffe5b3',ldx:40,ldy:-60});
 return true
}
export function buildCasino(roadY){return model?model.lod:original.buildCasino(roadY)}
export function connectGallery(foot){
 if(!model||!foot.root.getObjectByName('CaptainsGallery'))return null;
 return model.site.connect(foot,model.p)
}
