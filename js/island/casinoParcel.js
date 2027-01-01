// Golden Doubloon relocation: former decorative townhouses 4/5 on Rum Row.
// The old model's +Z doorway now faces the road (+town lz).
export const CASINO_ORIGIN = Object.freeze({lx:-26.5,lz:-127.65,y:9.85,yaw:0});
export const OLD_CASINO_ORIGIN = Object.freeze({lx:21.25,lz:-50.4,y:2.72,yaw:-Math.PI/2});
export const CASINO_RISE = CASINO_ORIGIN.y-OLD_CASINO_ORIGIN.y;
const Q=typeof location==='undefined'?null:new URLSearchParams(location.search);
export const CASINO_PARCEL_ON=!!Q && !['0','1'].includes(Q.get('plaza')) && Q.get('coast')!=='0' && Q.get('casino')!=='0' && Q.get('village')!=='0';
export const CASINO_REPLACED_LOTS=Object.freeze([4,5]);
export const casinoLocalToTown=(x,z)=>({lx:+(CASINO_ORIGIN.lx+x).toFixed(3),lz:+(CASINO_ORIGIN.lz+z).toFixed(3)});
export const casinoTownToLocal=(lx,lz)=>[lx-CASINO_ORIGIN.lx,lz-CASINO_ORIGIN.lz];
export const casinoOldToTown=(lx,lz)=>casinoLocalToTown(lz-OLD_CASINO_ORIGIN.lz,OLD_CASINO_ORIGIN.lx-lx);
export const casinoTownToOld=(lx,lz)=>{const [x,z]=casinoTownToLocal(lx,lz);return [OLD_CASINO_ORIGIN.lx-z,OLD_CASINO_ORIGIN.lz+x];};
export function casinoRect(r){const a=casinoOldToTown(r.lx0,r.lz0), b=casinoOldToTown(r.lx1,r.lz1);return {lx0:Math.min(a.lx,b.lx),lx1:Math.max(a.lx,b.lx),lz0:Math.min(a.lz,b.lz),lz1:Math.max(a.lz,b.lz)};}
export const withinCasinoParcel=(lx,lz,pad=0)=>lx>=-58.3-pad&&lx<=-18.15+pad&&lz>=-161.15-pad&&lz<=-120.4+pad;
