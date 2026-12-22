// Street coordinates and geometry use one origin per plot. The outfit lot
// extends 6 m farther inland than the three shorter storefronts.
import { HALL_BOARDS_ON } from './coast.js';
import { OUTFIT_STORE, outfitRooms, outfitWalls } from './outfitStore.js';
import { SHIP_STORE, shipRoom, shipWalls } from './shipStore.js';
import { atelierHall, atelierProps } from './atelierHall.js';
import { fishHall, fishProps } from './fishHall.js';
import { exchangeHall, exchangeProps } from './exchangeHall.js';
import { shipwrightHall, shipwrightProps, SHIPWRIGHT_SERVICE } from './shipwrightHall.js';

export const TRADE_ROW_ON = !HALL_BOARDS_ON && !(typeof location !== 'undefined' &&
  /[?&](tradehalls=0|plaza=[01]|coast=0)(&|$)/.test(location.search));
// Each work platform shares its position with a merchant's feet and blocker.
// [x, z, wood deck height above the room floor, depth]
export const workDecks = {
  outfit_store:[[-5,-10.53,.28,.78],[5.5,-10.53,.28,.78]],
  ship_store:[[SHIPWRIGHT_SERVICE.x,SHIPWRIGHT_SERVICE.stepZ,SHIPWRIGHT_SERVICE.stepH,SHIPWRIGHT_SERVICE.stepD]],
  fishmarket:[[0,-3.95,.37,1.03]],
  marketplace:[[0,-4.81,.32,.85]],
};
export const TRADE_SITES = [
  { ...OUTFIT_STORE, build:atelierHall, props:atelierProps },
  { ...SHIP_STORE, build:shipwrightHall, props:shipwrightProps },
  { id:'fishmarket', lx:73.2, w:32.6, door:4.4, build:fishHall, props:fishProps },
  { id:'marketplace', lx:47, w:18, door:3.4, build:exchangeHall, props:exchangeProps }
].map(s=>({...s,props:[...s.props,...workDecks[s.id].map(([x,z,h,d])=>[x,z,1.92,d])]}));
export const TRADE_Z = SHIP_STORE.lz;
export function tradeWalls(s){
  return s===TRADE_SITES[0]?outfitWalls():s===TRADE_SITES[1]?shipWalls():
    outfitWalls({...s, depth:12, facadeLz:SHIP_STORE.facadeLz, arches:[0]});
}
export function registerTradeRow({addBox, yaw0, T},camRoom,weather){
  for(const s of TRADE_SITES){
    for(const [x,z,w,d] of tradeWalls(s))addBox(...T(x,z),w,d,yaw0);
    for(const [x,z,w,d,yaw=0] of s.props)addBox(...T(s.lx+x,TRADE_Z+z),w,d,yaw0+yaw);
  }
  for(const room of outfitRooms())camRoom(room,OUTFIT_STORE.ceil);
  camRoom(shipRoom(),SHIP_STORE.ceil);
  for(const room of weather)camRoom(room,room.ceil-room.y0,room.y0);
}
