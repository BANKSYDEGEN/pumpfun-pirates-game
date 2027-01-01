import {buildWorld as makeWorld} from '../js/dock/world.js?standard';
import {connectGallery} from './lot.js';
export * from '../js/dock/world.js?standard';
export async function buildWorld(args){
 const world=await makeWorld(args);
 const site=connectGallery(world.foot);
 if(site){
  // Share the same indoor boundaries with Harbor weather. Leave both
  // outdoor terraces uncovered. The rear wall follows the Coliseum ramp.
  const rooms=world.weatherShelter?.rooms?.();
  if(rooms){
   for(let i=rooms.length-1;i>=0;i--)if(/^casino($|_)/.test(rooms[i].id))rooms.splice(i,1);
   const at=(x,z)=>args.layout.footToHarbor(...site.toWorld(x,z));
   function cover(l,r,b,f,base,ceiling){
    const a=(l+r)*.5,h=(b+f)*.5;
    const [x,z]=at(a,h),[u,v]=at(a+1,h);
    rooms.push({id:'captains_gallery_'+rooms.length,x,z,ux:u-x,uz:v-z,hw:(r-l)*.5,hd:(f-b)*.5,y0:base+2.54,ceil:ceiling+2.72});
   }
   cover(-31.71,8.19,-15.74,7.19,0,9.53);
   cover(-20.43,7.94,-22.18,-15.71,0,9.53);
   cover(-8.04,7.94,-33.31,-22.15,0,9.53);
   cover(-31.71,8.19,-15.74,7.19,9.54,14.02);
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
   return site.clamp(out,x,y,z,args.layout.harborToFoot);
  };
 }
 return world
}
