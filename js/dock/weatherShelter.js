import {casinoRect} from '../island/casinoParcel.js';
// Verified roofed Harbor interiors only. Existing room footprints are not collision edits.
import * as plazaTown from '../island/plazaTown.js';
import { t2w, COAST_ON } from '../island/coast.js';
import { CLUB_ROOMS,TOP } from '../island/casinoClub.js';
import { CLUB_ON,CASINO_ON,CASINO_HALL,CASINO_WING,CASINO_Y } from '../island/casinoData.js';
import { MAIN_ST_SHOPS, RENTABLE_SHOPS } from '../island/hillShops.js';
import { makeRoofSelection, nearbyRoofs } from '../weatherRoofs.js';
import { HQ, HQ_COVER } from '../pumpfun/site.js';
import { EMBER,SOUTH_ON } from '../island/areas/southSites.js';
export function townWeatherRoom(id,r,y0,ceil,footToHarbor){
 const lx=(r.lx0+r.lx1)*.5,lz=(r.lz0+r.lz1)*.5;
 const [x,z]=footToHarbor(...t2w(lx,lz)),[ex,ez]=footToHarbor(...t2w(lx+1,lz));
 return {id,x,z,ux:ex-x,uz:ez-z,hw:(r.lx1-r.lx0)*.5,hd:(r.lz1-r.lz0)*.5,y0,ceil};
}
export function createHarborShelter({footToHarbor,camRooms,hillPlaces,hall}){
 let revision='',rooms=[];
 const selection=makeRoofSelection();
 const hq=COAST_ON && plazaTown.PLAZA_V2
   ? townWeatherRoom(HQ.id,HQ_COVER,HQ_COVER.y0,HQ_COVER.ceil,footToHarbor) : null;
 const refresh=()=>{
   rooms=camRooms.map(r=>{
     // Cover the whole timber ceiling and the inside faces of the walls
     // without using another one of the four nearby rain/snow slots.
     if(hq && r.id===HQ.id)return hq;
     const [x,z]=footToHarbor(r.x,r.z),[xx,zz]=footToHarbor(r.x+r.ux,r.z+r.uz);
     return {...r,x,z,ux:xx-x,uz:zz-z,y0:r.y0-.12};
   });
   if(SOUTH_ON){
     const [x,z]=footToHarbor(EMBER.x,EMBER.z+.19),[xx,zz]=footToHarbor(EMBER.x+1,EMBER.z+.19);
     rooms.push({id:EMBER.id,x,z,ux:xx-x,uz:zz-z,hw:7.14,hd:5.76,y0:EMBER.y-.12,ceil:EMBER.y+4.84});
   }
   for(const r of (plazaTown.PLAZA_WEATHER_HALLS || []))
     rooms.push(townWeatherRoom(r.id,r,r.y0-.12,r.ceil,footToHarbor));
   if(COAST_ON && plazaTown.PLAZA_V2)
     rooms.push(townWeatherRoom('gilded_kraken',{lx0:103,lx1:133,lz0:-37,lz1:-11},2.76,15.15,footToHarbor));
   if(CASINO_ON){
     if(CLUB_ON)rooms.push(townWeatherRoom('casino_balcony',casinoRect({lx0:14.55,lx1:43.65,lz0:-59.06,lz1:-57.62}),CASINO_Y-.12,CASINO_Y+10.1,footToHarbor));
     if(CLUB_ON)for(const r of CLUB_ROOMS)rooms.push(townWeatherRoom(r.id,r.rect,CASINO_Y-.12,CASINO_Y+TOP+.04,footToHarbor));
     const ceil=CASINO_Y+CASINO_HALL.ceil;
     for(const [id,r] of [['casino',CASINO_HALL.inner],['casino_wing',CASINO_WING.inner]])
       rooms.push(townWeatherRoom(id,r,CASINO_Y-.12,ceil,footToHarbor));
   }
   const present=new Set(hillPlaces.map(p=>p.key));
   // Skips fallback façades with no walk-in room. These IDs are the actual loaded lot geometry.
   for(const m of [...MAIN_ST_SHOPS,...RENTABLE_SHOPS]){
     if(!present.has(m.lot))continue;
     const r=m.interior,f=r.floorY,a=Math.min(f.atLz0,f.atLz1)-.15,b=Math.max(f.atLz0,f.atLz1)+3.4;
     rooms.push(townWeatherRoom(m.id,r,a,b,footToHarbor));
   }
   const h=hall();
   if(h&&present.has(h.lot))rooms.push(townWeatherRoom(h.id,h.interior,h.doorY-1.55,h.doorY+6.4,footToHarbor));
 };
 const all=()=>{
   const key=camRooms.length+':'+hillPlaces.length;
   if(key!==revision){revision=key;refresh();}
   return rooms;
 };
 const nearby=camera=>nearbyRoofs(camera,all(),selection);
 nearby.rooms=all;
 nearby.hq=hq;
 return nearby;
}
