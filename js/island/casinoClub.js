import {CASINO_ORIGIN,casinoLocalToTown,casinoRect} from './casinoParcel.js';
// Local coordinates follow the old hall GLB. X increases downhill, +Z faces Hill Street.
export const RISE=5.31-2.72, CLUB_Y=CASINO_ORIGIN.y+RISE;
export const POKER=[[-26.5,1.35],[-13.72,-7.75]];
export const BANK=[-15,-21.23];
export const OLD_CLUB_ROOMS=[
  {id:'casino_club',name:'POKER & BAR',rect:{lx0:14,lx1:29.35,lz0:-82.2,lz1:-58.75}},
  {id:'casino_gallery',name:'THE LANTERN GALLERY',rect:{lx0:29.35,lx1:43.65,lz0:-70.95,lz1:-58.4}}
];
export const CLUB_ROOMS=OLD_CLUB_ROOMS.map(r=>({...r,rect:casinoRect(r.rect)}));
export const clubAt=casinoLocalToTown;
// Cabinet faces follow station IDs, even if lazy jobs build a partial row.
const slotFaces = {
  casino_slots:'SAPPHIRE',
  casino_slots_2:'AMETHYST', casino_slots_3:'CORAL', casino_slots_4:'PEARL',
  casino_slots_5:'EMERALD', casino_slots_6:'SAPPHIRE', casino_slots_7:'AMETHYST',
  casino_slots_8:'CORAL', casino_slots_9:'PEARL', casino_slots_10:'EMERALD',
  house_slot_0:'SAPPHIRE', house_slot_1:'AMETHYST'
};
export const slotFace = id => Object.hasOwn(slotFaces,id) ? slotFaces[id] : 'SAPPHIRE';
export const slotCaption = id => {
  const title=slotFace(id)+' TREASURE SLOTS';
  return {title,label:'E · '+title};
};
export const CLUB_SLOTS=[-1,0,1].map((i,k)=>{
  const x=BANK[0]+1.3*i,z=BANK[1],id='casino_slots_'+(8+k);
  return {id,game:'slots',...slotCaption(id),at:clubAt(x,z),e:clubAt(x,z+1.42),r:.85};
});
export const CLUB_STOPS=[
  ...POKER.map(([x,z],i)=>['draw_'+(i+1),x,z+2.06,1.65,i?'FIVE-CARD DRAW · RED JACK & MARIS':'FIVE-CARD DRAW · PEARL & FLINT','draw']),
  ['bess',-25.45,-3.72,1.45,'BESS · BAR & DICE','bar'],
  ['squadhall',-27.2,5.25,1.65,'CREW BOARD']
];
// The uphill floor overlooks the original rooms. Both levels share one
// continuous volume. All walking surfaces and handrails use these bounds.
export const LIFT=3, TOP=9.04+LIFT;
export const WALLS=[
 [-31.8,-22,6.8,7.25],[-19.2,-8.35,6.8,7.25],[-31.8,-31.32,-8.1,6.8],
 [-31.32,-20.1,-8.1,-7.65],[-20.55,-20.1,-22.4,-8.1],
 [-20.1,-8,-22.4,-21.95]
];
export const STAIR=[-16,-8.15,-15.06,-12.74];
export const FRONT_STAIR=[-16,-8.15,-2.61,-.23];
export const STAIRS=[FRONT_STAIR,STAIR];
export const LANDINGS=STAIRS.map(([l,r,b,f])=>[r,-7.19,b,f,CASINO_ORIGIN.y,CASINO_ORIGIN.y]);
export const BALCONY=[[-21.99,-15.06],[-12.74,-2.61],[-.23,6.84]];
export const FLATS=[
 [-31.56,-8.15,-.23,7.35],[-31.56,-16,-2.61,-.23],[-31.56,-8.15,-7.86,-2.61],
 [-20.31,-8.15,-12.74,-7.86],[-20.31,-16,-15.06,-12.74],[-20.31,-8.15,-22.18,-15.06]
];
export const DECKS=[...FLATS,...LANDINGS,...STAIRS.map(s=>[...s,CLUB_Y,CASINO_ORIGIN.y])];
export const CLUB_BOXES=[...WALLS,
 ...BALCONY.map(([b,f])=>[-8.35,-7.51,b,f]),
 ...STAIRS.flatMap(([l,r,b,f])=>[[l,r,b-.16,b],[l,r,f,f+.16]]),
 [-30.9,-21.3,-7.68,-4.98],[-29.6,-24.9,6.41,6.81],[-17.06,-12.94,-21.8,-20.72],
 [-11.51,-9.99,-21.82,-19.9],[-19.46,-17.94,-21.82,-19.9],
 ...[-29.65,-28.25,-22.65].map(x=>[x-.32,x+.32,-4.92,-4.3]),
 ...POKER.flatMap(([x,z])=>[[x-1.87,x+1.87,z-1.16,z+1.16],[x-1.65,x+1.65,z-2.62,z-1.16]])];
export const CLUB_ACTORS=[
 ...POKER.flatMap(([x,z])=>[[-1,.56],[1,-.56]].map(([dx,a])=>[x+dx,1.42-z,RISE,a,2])),
 [-25.4,6.32,RISE+.377,0,3],
  // These two pirates have their own local cabinets, away from the player bank.
 [-18.7,20.19,RISE,Math.PI,4],[-10.75,20.19,RISE,Math.PI,4]
];
export function clubHeight(x,z){
  return STAIRS.some(([l,r,b,f])=>z>=b && z<=f && x>=l) ? CASINO_ORIGIN.y+RISE*Math.min(1,Math.max(0,(-x-8.15)/7.85)):CLUB_Y;
}
export function registerClub({at,addBox,addDeck,INTERACT,LOTS_MAP,yaw}){
  function center(l,r,b,f){return at((l+r)/2,(b+f)/2);}
  for(const [l,r,b,f] of CLUB_BOXES)addBox(...center(l,r,b,f),r-l,f-b,yaw);
  if(addDeck)for(const [l,r,b,f,y=CLUB_Y,y1=y] of DECKS){
    const [x,z]=center(l,r,b,f);
    addDeck({x,z,hw:(f-b)/2,hl:(r-l)/2,yaw:yaw+Math.PI/2,y,y1,tag:'casino_club'});
  }
  for(const [id,bx,bz,r,label,game] of CLUB_STOPS){
    const [x,z]=at(bx,bz);
    INTERACT.push({id:game?'club_'+id:id,x,z,r,label:'E · '+label,...(game?{game,casino:true}:{})});
  }
  const [x,z]=at(0,-29.62);
  INTERACT.push({id:'club_tap',x,z,r:1.12,label:'E · HIGH SEAS BAR',game:'bar',casino:true});
  for(const {name,rect:r} of CLUB_ROOMS)
    LOTS_MAP?.push({lx:(r.lx0+r.lx1)/2,z:(r.lz0+r.lz1)/2,w:r.lz1-r.lz0,d:r.lx1-r.lx0,side:1,label:name,col:'#bc9145',tc:'#ffe1aa'});
}
