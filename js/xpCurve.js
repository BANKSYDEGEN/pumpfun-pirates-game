// Exact extension of the original level 1–50 cost curve. No game level cap:
// only the JS safe-integer transport ceiling (9,007,199,254,740,991 XP).
// Remainder of quadratic modulo 25 repeats every 25 steps. BigInt avoids
// overflow/cancellation and binary search is logarithmic, not one row per level.
export const XP_TRANSPORT_MAX=Number.MAX_SAFE_INTEGER;
const correction=[0n];
for(let i=0n;i<25n;i++){const q=100n+45n*i+2n*i*i;correction.push(correction.at(-1)+25n*((q+12n)/25n)-q);}
function thresholdBig(level){
 const n=BigInt(level-1);
 return 100n*n+45n*n*(n-1n)/2n+n*(n-1n)*(2n*n-1n)/3n+(n/25n)*correction[25]+correction[Number(n%25n)];
}
export function levelFloorXp(level){
 if(!Number.isSafeInteger(level)||level<1)return null;
 const x=thresholdBig(level);
 return x>BigInt(XP_TRANSPORT_MAX)?null:Number(x);
}
export const safeXp=value=>Number.isFinite(value)&&value>0?Math.min(XP_TRANSPORT_MAX,Math.floor(value)):0;
export function continuousLevel(value){
 const xp=safeXp(value),big=BigInt(xp);
 let lo=1,hi=2;
 while(thresholdBig(hi)<=big){lo=hi;hi*=2;}
 while(hi-lo>1){const mid=Math.floor((lo+hi)/2);if(thresholdBig(mid)<=big)lo=mid;else hi=mid;}
 const floor=thresholdBig(lo),ceiling=thresholdBig(lo+1),cost=Number(ceiling-floor);
 return {xp,level:lo,floorXp:Number(floor),nextLevelXp:ceiling<=BigInt(XP_TRANSPORT_MAX)?Number(ceiling):null,
  inLevelXp:Number(big-floor),nextCost:cost,toNextLevelXp:Number(ceiling-big),isMaxLevel:false};
}
