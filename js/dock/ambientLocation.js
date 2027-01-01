// Harbor listener classification, kept off the main-load path. Uses existing physical bounds,
// not the camera direction or stale ship position, so no outdoor noise when aboard below deck.
import { w2t } from '../island/coast.js';
import { CLUB_ON,CASINO_HALL,CASINO_WING,CASINO_ON,CASINO_Y,GALLERY_ON,OLD_CASINO_HALL,OLD_CASINO_WING } from '../island/casinoData.js';
import { CLUB_ROOMS,OLD_CLUB_ROOMS } from '../island/casinoClub.js';
import { SQUAD_HALL } from '../island/hillShops.js';

const rooms=[
 ...(CASINO_ON?[CASINO_HALL.inner,CASINO_WING.inner,...(CLUB_ON?CLUB_ROOMS.map(r=>r.rect):[])].map(r=>({...r,y0:CASINO_Y-.32,y1:CASINO_Y+7.28})):[]),
 ...(GALLERY_ON?[OLD_CASINO_HALL.inner,OLD_CASINO_WING.inner,...OLD_CLUB_ROOMS.map(r=>r.rect)].map(r=>({...r,y0:2.4,y1:10})):[])
];
const hall = SQUAD_HALL.interior;
const ramp = (v, span) => { const t = Math.max(0,Math.min(1,v/span)); return t*t*(3-2*t); };
const SEA = Object.freeze({ mode:'sea', fall:0, shelter:0, timber:false, seaMix:1 });
const SHELTER = Object.freeze({ mode:'inside', fall:0, shelter:1, timber:false, seaMix:0 });
const CANOE = Object.freeze({ mode:'canoe', fall:0, shelter:0, timber:false, seaMix:.73 });
const SWIM = Object.freeze({ mode:'swim', fall:0, shelter:0, timber:false, seaMix:.39 });
// Full ocean wash at the water and public jetty, then a continuous gradual
// transition to the existing quiet inland outdoor bed. Distance runs on the
// authored coast, not the camera or the captain's ship position.
export const INLAND_SEA_MIX=.2;
export function shoreSeaMix(signedDistance){
  if(!Number.isFinite(signedDistance))return INLAND_SEA_MIX;
  return INLAND_SEA_MIX+(1-INLAND_SEA_MIX)*(1-ramp(Math.max(0,-signedDistance-8),120));
}
const timberIds = /^(?:bw2_\d+|boardwalk|jetty_|stem\d|head\d)/;

export function createAmbientLocation(layout, world) {
  const deck = layout.CO ? layout.decks.filter(d=>timberIds.test(d.id)).map(d=>({...d,c:Math.cos(d.yaw),s:Math.sin(d.yaw)})) : [];
  const falls = world.foot?.pois?.find(p=>p.id==='falls') ?? null;
  const result = { mode:'land', fall:0, shelter:0, timber:false, seaMix:INLAND_SEA_MIX, pace:0 };
  return function listener({on, onFoot, inHull, inHouse, canoeing, w} = {}) {
    if (!on) return SEA;
    if (inHull || inHouse) return SHELTER;
    if (canoeing) return CANOE;
    if (!onFoot || !w?.active || !layout.harborToFoot) return SEA;
    const [x,z] = layout.harborToFoot(w.x,w.z), [lx,lz] = w2t(x,z);
    result.pace=0;
    result.seaMix=shoreSeaMix(layout.FM?.coastSD?.(x,z));
    if(layout.CO)for(const r of rooms){
      if(w.y<=r.y0||w.y>=r.y1)continue;
      const d=Math.min(lx-r.lx0,r.lx1-lx,lz-r.lz0,r.lz1-lz);
      if(d>0){result.mode='land';result.shelter=ramp(d,1.5);result.fall=0;result.timber=false;return result;}
    }
    const actualHall = layout.CO && layout.FM?.PV?.squadHall?.();
    if (actualHall && Number.isFinite(w.y) && w.y >= 4.0 && w.y <= 8.65) {
      // The west edge is the opening into the war room. Blend just inside instead of muting
      // on the whole lot (which includes the roof and street apron).
      const depth = Math.min(lx-hall.lx0,hall.lx1-lx,lz-hall.lz0,hall.lz1-lz);
      if (depth > 0) {
        result.mode='land';result.shelter=ramp(depth,1.75);result.fall=0;result.timber=false;
        return result;
      }
    }
    if (w.swim && !falls) return SWIM;
    result.mode=w.swim?'swim':'land';result.shelter=0;if(w.swim)result.seaMix=SWIM.seaMix;
    if (falls) {
      const distance=Math.hypot(x-falls.x,z-falls.z);
      // The standing height varies between the plunge pool and the upper viewing path.
      // Taper outside the fall's valley; don't let it bleed across the whole lake.
      const y=Number.isFinite(w.y)?w.y:20, rise=Math.max(0,18-y,y-56);
      result.fall=ramp(57-Math.hypot(distance,rise),37);
    } else result.fall=0;
    const overWood=!w.swim&&deck.some(d=>{
      const rx=w.x-d.x,rz=w.z-d.z;
      return Math.abs(rx*d.s+rz*d.c)<=d.hl&&Math.abs(rx*d.c-rz*d.s)<=d.hw;
    });
    // During a jump over the pier keep the same coastal bed. Grounded
    // timber detection remains independent; it owns only step/creak effects.
    const onWood=!w.swim&&!w.ride&&!w.air&&lz>=-2.5&&lz<=66&&w.y>1.9&&w.y<3.9&&deck.some(d=>{
      const rx=w.x-d.x,rz=w.z-d.z;
      return Math.abs(rx*d.s+rz*d.c)<=d.hl&&Math.abs(rx*d.c-rz*d.s)<=d.hw-.35&&Math.abs(w.y-d.y)<.55;
    });
    if (overWood) result.seaMix=1;
    if(onWood) result.mode='deck';
    result.timber=onWood&&w.speed>.85;
    const b=w.body||{};
    if(onWood&&!w.air&&!b.air&&!w.ride&&!w.climb&&!b.climb&&!w.swim&&!b.swim&&!b.wade&&!w.slide&&!w.crouch&&!w.rest&&!w.pose&&Number.isFinite(w.speed))result.pace=Math.min(9,Math.abs(w.speed));
    return result;
  };
}
