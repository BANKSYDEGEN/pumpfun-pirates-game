// Working timber dock and the fisherman are presentation only. Lagoon owns all map/interaction/physics IDs.
import * as T from 'three';
import { Kit, M, W, box, cyl, hash, npc, C } from './common.js';
import { LIB_ID } from '../libTex.js';
const oak=[0x827260,0x898071,0x776d60,0x969082,0x8b7d69];
const wet=0x574d42,end=0x675847,iron=0x4b5350,ivory=0xe6d0aa,teal=0x365d60,light=0xe6b979;
export const GILL_DOCK_ON=typeof location==='undefined'||!/[?&]gilldock=0(?:&|$)/.test(location.search);
export function gillTimber(k,{DOCK:d,DOCK_Y:y,GILL:g,H,LAKE,low,far=false}){
 const {x,z0,z1,hw:w}=d,L=z0-z1,zc=(z0+z1)/2;
 const timber=(a,c,m)=>k.add(a,c,{m,mat:20+LIB_ID.planks_weathered,outline:false});
 const dark=(a,c,m)=>k.add(a,c,{m,mat:20+LIB_ID.timber,outline:false});
 const lamps=[];
 // Deck boards are seated on the existing rectangular collider, with the top flush at DOCK_Y.
 if(far)timber(box(w*2,.22,L+.4),oak[0],M(x,y-.11,zc));
 else{
   // The darkness between plank joints is the subdeck, not a visual gap into the lagoon.
   dark(box(w*2-.05,.095,L),wet,M(x,y-.075,zc));
   const n=low?43:59,dz=L/n;
   for(let i=0;i<n;i++){
     const z=z0-(i+.5)*dz;
     if(low)timber(box(w*2,.13,dz-.016),oak[(i*11)%oak.length],M(x,y-.065,z));
     else {
       const seam=(hash(i,5)-.5)*1.14,a=w+seam,b=w-seam;
       timber(box(a-.015,.13,dz-.011),oak[(i*9)%oak.length],M(x-w+a/2,y-.065,z));
       timber(box(b-.015,.13,dz-.011),oak[(i*7+3)%oak.length],M(x+w-b/2,y-.065,z));
     }
   }
   // Narrow sill still sits on the existing 0.5 m land-end deck overlap.
   dark(box(w*2,.12,.39),end,M(x,y-.06,z0+.195));
   timber(box(w*2,.11,.30),oak[3],M(x,y-.055,z1-.13));
 }
 for(const side of [-1,1]){
   dark(box(.19,.32,L),wet,M(x+side*(w-.11),y-.24,zc));
   // Rail and boarding end remain the same width. Cast tip stays completely open.
   dark(box(.12,.10,L-4.6),end,M(x+side*(w+.025),y+.88,zc+.58));
   if(!far)dark(box(.075,.07,L-4.6),oak[3],M(x+side*(w+.023),y+.465,zc+.58));
   for(let i=0;i<=8;i++){
     const z=z0-1-i*(L-2)/8,px=x+side*(w-.13),base=Math.min(H(px,z)-.55,LAKE.y-.75);
     if(i%2===0||!far)dark(cyl(.145,.184,Math.max(.35,y-base),low||far?5:8),wet,M(px,(y+base)/2,z));
     if(i<=7&&(!far||i%2===0))dark(box(.17,.96,.18),end,M(x+side*(w+.015),y+.445,z));
     if(!far&&(i===2&&side===-1||i===6&&side===1)){
       W(k,box(.28,.31,.29),iron,M(x+side*(w-.015),y+1.14,z),false);
       W(k,box(.22,.22,.226),light,M(x+side*(w-.015),y+1.14,z+.04),false);
       W(k,box(.31,.047,.31),teal,M(x+side*(w-.015),y+1.31,z),false);
       lamps.push([x+side*w,y+1.15,z]);
     }
     if(!far&&i%2===0&&i<8){
       dark(box(.16,Math.min(2.5,y-base),.13),wet,M(px,y-.92,z-1.0,0,side*.61));
       W(k,box(.27,.07,.27),iron,M(px,y-.14,z),false);
     }
   }
 }
 // Low companion sign on the land side; no overhead arch, pole or clutter in the walking lane.
 const sx=x+2.46,sz=z0+1.0,sy=Math.max(H(sx,sz),y-.56);
 const boardW=2.68,boardH=.79,boardY=sy+1.57;
 for(const s of [-1,1])dark(box(.13,1.96,.17),wet,M(sx+s*1.07,sy+.98,sz));
 dark(box(boardW,boardH,.16),teal,M(sx,boardY,sz));
 W(k,box(boardW+.12,.11,.24),teal,M(sx,boardY+boardH*.5,sz),false);
 W(k,box(boardW+.08,.075,.23),end,M(sx,boardY-boardH*.5,sz),false);
 if(far)return {lamps};
 // Base tackle landing is off the original walk. Crate and fisherman retain their old collider anchors.
 const bx=x+3.2,bz=z0+2.2,by=H(bx,bz);
 dark(box(1.13,.63,.85),wet,M(bx,by+.315,bz));
 timber(box(1.21,.10,.91),oak[3],M(bx,by+.68,bz));
 for(const s of [-1,1])W(k,box(.057,.62,.92),iron,M(bx+s*.38,by+.33,bz),false);
 const rx=x-2.75,rz=z0+.5,ry=H(rx,rz); // rod rack, outside the deck footprint
 for(const s of [-1,1])dark(box(.14,1.35,.2),wet,M(rx+s*.5,ry+.675,rz));
 dark(box(1.22,.09,.31),end,M(rx,ry+1.1,rz));
 for(let i=0;i<(low?2:3);i++){
   dark(cyl(.018,.026,2.33,5),oak[4],M(rx-.34+i*.31,ry+1.15,rz-.10,0,.17,(i-1)*.11));
   W(k,ballBob(i),ivory,M(rx-.33+i*.31,ry+1.42,rz+.07),false);
 }
 // Open tip, with dedicated rod sockets along the west rail and an unobstructed center cast point.
 const cz=z1+1.18;
 W(k,box(.09,.009,.42),ivory,M(x-w+.25,y+.007,cz),false);
 W(k,box(.09,.009,.42),ivory,M(x+w-.25,y+.007,cz),false);
 dark(box(.4,.51,.61),teal,M(x-w-.035,y+.17,z1+2.5));
 for(const s of [-1,1])dark(box(.1,2.4,.105),wet,M(x+w+.16,y-.78,z1+1.09+s*.35));
 for(let i=0;i<5;i++)W(k,box(.14,.065,.73),end,M(x+w+.14,y-.19-i*.39,z1+1.09),false);
 const lx=x-2.95,lz=z1+6;
 // Mooring-frame on the old rowboat side of the path, no collision or dock displacement.
 dark(box(1.05,.17,2.92),oak[0],M(lx,LAKE.y+.07,lz,0,.02,-.02));
 for(const s of [-1,1])dark(box(.1,.35,2.84),teal,M(lx+s*.52,LAKE.y+.25,lz));
 for(const os of [-.95,.95])timber(box(1.05,.11,.29),oak[3],M(lx,LAKE.y+.38,lz+os));
 return {lamps,sign:{x:sx,y:boardY,z:sz+.126,w:boardW-.09,h:boardH-.08}};
}
const ballBob=i=>new T.OctahedronGeometry(i%2===0?.045:.04,0);
export function gillSign(p){
 if(!p||typeof document==='undefined')return null;
 const c=document.createElement('canvas');c.width=384;c.height=112;const ctx=c.getContext('2d');if(!ctx)return null;
 ctx.fillStyle='#284649';ctx.fillRect(0,0,c.width,c.height);ctx.strokeStyle='#aa9471';ctx.lineWidth=2;ctx.strokeRect(6,7,372,98);
 ctx.fillStyle='#efdbb3';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 37px Georgia';ctx.fillText("GILL'S LAGOON",192,40);
 ctx.font='bold 17px sans-serif';ctx.fillText('BAIT   /   FRESHWATER FISHING',192,83);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 const mat=new T.MeshLambertMaterial({map:tex});const m=new T.Mesh(new T.PlaneGeometry(p.w,p.h),mat);m.position.set(p.x,p.y,p.z);m.name='gill_lagoon_sign';
 m.geometry.addEventListener('dispose',()=>{mat.dispose();tex.dispose();});return m;
}
export function gillyPirate({near,low,H,GILL,MATS,OUT}){
 const home=new T.Group();home.name='gilly_pirate';home.position.set(GILL.x,H(GILL.x,GILL.z),GILL.z);home.rotation.y=-.44;near.add(home);
 const k=new Kit();npc(k,{shirt:teal,pants:0x514238,beard:0xddd5c5,hat:'straw',prop:'rod'});
 const fallback=k.build(MATS,OUT);fallback.name='gilly_fallback';
 // Production's periodic static batching must not lift this waiting model out
 // of its switchable group while the native pirate is being loaded.
 fallback.traverse(o=>{o.userData.noMerge=true;if(o.userData.outline)o.visible=false;});
 fallback.scale.setScalar(1.88/2.33);home.add(fallback);
 const native=new T.Group();native.name='gilly_native';native.visible=false;home.add(native);
 let fig,dead=false,started=false;
 function tick(camera){
   if(started||dead||!camera)return;
   if(home.position.distanceToSquared(camera)>(low?37:62)**2)return;
   started=true;
   import('../../pirates.js').then(async({pirateFigure})=>{
     if(dead)return;
     const {gearOnReady,normalizeGear,setBodyLook}=await import('../../pirateGear.js');if(dead)return;
     const gear=normalizeGear({outfit:'shirt',outfitColor:3,pants:'sailor_trousers',boots:'boots_classic',beard:'beard_forked',hairColor:9});
     fig=pirateFigure({worldLitWardrobe:true,low:true,v8Display:!low,height:1.78,look:{skin:2,hair:3},clip:'idle',onReady:async p=>{
       if(dead)return;setBodyLook(p,gear);
       try{await gearOnReady({userData:{gear}},p);}catch{return;}
       if(dead)return;
       // Measure the skinned, dressed idle pose. Bind bounds can include
       // quantized geometry at a very different scale than the visible pirate.
       p.mixer.update(0);native.updateWorldMatrix(true,false);native.updateMatrixWorld(true);
       const bbox=new T.Box3().setFromObject(p.scene,true);
       const h=bbox.max.y-bbox.min.y;
       if(!Number.isFinite(h)||h<.02||!Number.isFinite(bbox.min.y))return;
       const scale=1.78/h;
       fig.scale.setScalar(scale);fig.position.y=(home.position.y-bbox.min.y)*scale;
       const hat=strawHat();hat.name='gilly_straw_hat';hat.position.set(0,1.76,.018);hat.rotation.z=-.07;native.add(hat);
       let hand=null,forearm=null;
       p.scene.traverse(o=>{
         if(o.isBone&&/^hand[_.-]?r$/i.test(o.name))hand=o;
         else if(o.isBone&&/^forearm[_.-]?r$/i.test(o.name))forearm=o;
       });
       hand ||= forearm;
       if(hand){
         const rod=new T.Mesh(new T.CylinderGeometry(.009,.019,1.55,5),new T.MeshLambertMaterial({color:0x795039}));
         rod.name='gilly_held_rod';
         // Exported hand bones can be authored in centimetres or another rig
         // scale. Convert the rod's metre-sized geometry and grip offset.
         const rig=hand.getWorldScale(new T.Vector3());
         if(Math.min(rig.x,rig.y,rig.z)>1e-5){
           rod.scale.set(1/rig.x,1/rig.y,1/rig.z);
           rod.position.set(.018/rig.x,.012/rig.y,.015/rig.z);
           rod.rotation.set(.58,0,-.28);hand.add(rod);
         }else{rod.geometry.dispose();rod.material.dispose();}
       }
       p.root.traverse(o=>{if(o.isMesh)o.castShadow=false;});
       // Body, hat and prop become visible together, with only one actor.
       fallback.visible=false;native.visible=true;
     }});
     native.add(fig);
   }).catch(()=>{});
 }
 return {tick,dispose(){
   if(dead)return;dead=true;
   for(const name of ['gilly_straw_hat','gilly_held_rod'])native.getObjectByName(name)?.traverse(o=>{if(o.isMesh)o.material.dispose();});
   fig?.userData.dispose?.();
 }};
}
function strawHat(){
 const g=new T.Group(),mat=new T.MeshLambertMaterial({color:0xb29256});
 const brim=new T.Mesh(new T.CylinderGeometry(.31,.32,.037,16),mat);
 const bowl=new T.Mesh(new T.CylinderGeometry(.174,.201,.11,14),mat);bowl.position.y=.071;g.add(brim,bowl);
 const band=new T.Mesh(new T.CylinderGeometry(.201,.21,.035,14),new T.MeshLambertMaterial({color:0x48605a}));band.position.y=.029;g.add(band);return g;
}
