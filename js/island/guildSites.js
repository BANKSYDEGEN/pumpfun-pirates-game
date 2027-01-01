// Local +Z points out through the shop door. Center each room on the actual
// inside walls: the merged armory and the two end units have offset origins.
import { MAIN_ST_SHOPS, RENTABLE_SHOPS } from './hillShops.js';
import { GALLERY_ON } from './casinoData.js';
import { OLD_CLUB_ROOMS } from './casinoClub.js';
import { PET_STORE, PET_PROPS, PET_WALLS } from '../pumpfun/site.js';
import { VILLAGE_ON } from './village.js';
import { t2w,t2wYaw } from './coast.js';
import { RANGE_PRACTICE as RANGE } from './guildSwitch.js';
import { armsGallery, armsProps } from './armsGallery.js';
import { guildRooms, guildProps } from './guildRooms.js';
import { prizeRooms, prizeProps } from './prizeRooms.js';
import { powderRange, rangeProps } from './powderRange.js';
import { pirateAviary } from './pirateAviary.js';
import { GUILD_ON,GUILD_PET,GUILD_RANGE,MAIN_GATE_PLOT } from './guildSwitch.js';

const HALF=Math.PI/2;
// Label, secondary inscription, enamel, plaster, roof, front style.
const styles={
 musket_shop:['MUSKET SHOP','THE POWDER HOUSE',0x244256,0xd2ad80,0x444c52,0],
 sword_shop:['SWORD SHOP','CUTLASS FORGE',0x772a20,0xab7d60,0x362f32,1],
 rent_16:['FIGHT MASTER','THE RED CORNER',0x75292d,0xcc8756,0x60433a,2],
 rent_4:['HARBOR FENCE','NIGHT AUCTION',0x29333b,0x87918a,0x30414a,3],
 rent_3:['RUM IMPORTS','GALLOWS VALLEY',0x57311d,0xe1ad6a,0xa54b30,4],
 rent_2:['WANTED BOARD','BOUNTIES & CONTRACTS',0x64211f,0xddc290,0x663b32,5],
 rent_1:['TREASURE TRADER','THE SALVAGE HOUSE',0x174944,0xe6cca2,0x366461,6]
};
function hill(id){
 const S=MAIN_ST_SHOPS.find(q=>q.id===id)||RENTABLE_SHOPS.find(q=>q.id===id);
 const I=S.interior,f=Math.sign(S.facing), lx=(I.lx0+I.lx1)/2,center=(I.lz0+I.lz1)/2;
 // The downhill wall meets the casino. Allow for the 18 mm shell inset.
 // Keep the uphill end, door axis and floor grade on their survey marks.
 const extension=id==='musket_shop' && GALLERY_ON
   ? Math.max(0,OLD_CLUB_ROOMS.find(r=>r.id==='casino_club').rect.lz0+.025-(center+S.w/2)) : 0;
 const lz=center+extension/2,w=S.w+extension,d=S.d,dx=(lz-S.door.lz)*f,door=S.doorW;
 const [label,subtitle,base,lime,roof,style]=styles[id];
 const site={id,label,subtitle,base,lime,roof,style,lot:S.lot,lx,lz,w,d,dx,door,yaw:f*HALF,
    y:(I.floorY.atLz0+I.floorY.atLz1)/2-I.slope*extension/2,grade:f*I.slope,storeys:S.storeys,empty:S.empty,
    dress:style<2?armsGallery:style>4?prizeRooms:guildRooms};
 // Extend the solid Sword Shop party wall to the south face of the gate.
 // Keep the surveyed interior center, width, doorway and counter untouched.
 if(id==='sword_shop' && GUILD_RANGE){
   const edge=MAIN_GATE_PLOT.lz+MAIN_GATE_PLOT.w/2;
   site.partyEdge=edge-lz-.025; // embed 25 mm into the adjoining hallway masonry
 }
 const left=dx-door/2,right=dx+door/2;
 site.props=[[0,-d/2+.25,w,.5],[-w/2+.25,0,.5,d],[w/2-.25,0,.5,d],
   [(left-w/2)/2,d/2-.25,w/2+left,.5],[(right+w/2)/2,d/2-.25,w/2-right,.5],
   ...(style<2?armsProps:style>4?prizeProps:guildProps)(site)];
 // The new wing is solid masonry, never an invisible walkable side room.
 if(site.partyEdge!=null){
   const old=-w/2+.25; // overlap the original wall, not the shop interior
   site.props.push([(site.partyEdge+old)/2,0,old-site.partyEdge,d]);
 }
 return site;
}
function pet(){
 const S=PET_STORE,lx=(S.x0+S.x1)/2,lz=(S.z0+S.z1)/2;
 const box=([x,z,w,d])=>[lz-z,x-lx,d,w];
 return {id:'pet',label:'PET SHOP',lx,lz,yaw:HALF,w:S.z1-S.z0,d:S.x1-S.x0,
   dx:lz-S.door.lz,door:S.door.w,grade:0,y:S.floor,dress:pirateAviary,lot:VILLAGE_ON?'L5':'L4',
   props:[...PET_WALLS.map(box),...PET_PROPS.map(([,x,z,w,d])=>box([x,z,w,d]))]};
}
const yard={id:'range',label:'MUSKET RANGE',grade:0,lx:(RANGE.lx0+RANGE.lx1)/2,lz:(RANGE.lz0+RANGE.lz1)/2,
 yaw:Math.PI,y:RANGE.y,w:RANGE.lx1-RANGE.lx0,d:RANGE.lz1-RANGE.lz0,dx:0,
 door:RANGE.gateW,dress:powderRange,props:rangeProps()};
export const GUILD_SITES=[hill('musket_shop'),hill('sword_shop'),hill('rent_16'),yard,
 hill('rent_4'),hill('rent_3'),pet(),hill('rent_2'),hill('rent_1')];
export const activeGuild=s=>s.id==='pet'?GUILD_PET:s.id==='range'?GUILD_RANGE:GUILD_ON;
export function guildPoint(s,x,z){
 const sn=Math.sin(s.yaw),cs=Math.cos(s.yaw);
 return [s.lx+cs*x+sn*z,s.lz-sn*x+cs*z];
}
export function clearGuildDoor(side,z){
 return GUILD_ON&&GUILD_SITES.some(s=>s.lot&&activeGuild(s)&&s.lot[0]===(side<0?'L':'R')&&
    Math.abs(guildPoint(s,s.dx,0)[1]-z)<s.door/2+1.55);
}
function barriers(s,addBox){
 for(const [x,z,w,d,a=0] of s.props)addBox(...t2w(...guildPoint(s,x,z)),w,d,t2wYaw(s.yaw+a));
}
export function guildLot(key,lots,addBox,rect){
 if(!GUILD_ON)return false;
 if(key==='R1'||(VILLAGE_ON&&GUILD_PET&&key==='L4'))return true;
 const s=GUILD_SITES.find(b=>b.lot===key);
 if(!s||!activeGuild(s))return false;
 const min=s.partyEdge??(-s.w/2),max=s.w/2;
 rect.push([s.lx-s.d/2-.4,s.lx+s.d/2+.4,s.lz+min-.4,s.lz+max+.4]);
 lots?.push({lx:s.lx,z:s.lz+(min+max)/2,w:max-min,d:s.d,side:key[0]==='L'?-1:1,label:s.label,col:'#dfaa4c',tc:'#fff6d5'});
 // Pet collisions and the raised floor already belong to plazaTown.
 if(s.id!=='pet')barriers(s,addBox);
 return true;
}
export function guildFloors(addDeck,addBox){
 if(!GUILD_ON)return;
 for(const s of GUILD_SITES){
   if(!activeGuild(s)||s.id==='pet')continue;
   if(s.id==='range'){barriers(s,addBox);continue;}
   const [x,z]=t2w(s.lx,s.lz),half=s.w/2;
   addDeck({id:'guild_'+s.id,x,z,hw:s.d/2+.02,hl:half,yaw:t2wYaw(s.yaw+HALF),
     y:s.y-s.grade*half+.025,y1:s.y+s.grade*half+.025});
 }
}
