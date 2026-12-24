// CPU-only cosmetic clock for native human/Pilly and Pilly lite animation.
// The legacy merged shader and its uniforms are unchanged. State is owned
// weakly by the existing upper uniforms object; no GPU uniforms or timers.
export const GUN_POSE_SLOTS=16;
const sides=new WeakMap(),lowerLinks=new WeakMap(),POSE_IDLE=2.7;
const suffix=side=>side==='port'?'P':side==='star'?'S':null;
function newSide(){return {upper:new Float64Array(GUN_POSE_SLOTS).fill(-99),lower:new Float64Array(GUN_POSE_SLOTS).fill(-99),until:0};}
export function gunStation(muzzle){
 const u=muzzle?.userData,i=u?.station;
 return Number.isInteger(i)&&i>=0&&i<GUN_POSE_SLOTS&&!u.boardingOpening?i:-1;
}
export function exactGunRow(row){
 return Array.isArray(row)&&row.length>0&&row.every(m=>gunStation(m)>=0);
}
// Called only from the existing crewSteer tick or a real volley/launch.
// Drop an expired side beyond both real and legacy clip bounds. No global
// active ship list, per-frame state writes, or expired array retention.
export function expireGunPose(u,t){
 if(!u||!Number.isFinite(t))return;
 const r=sides.get(u);if(!r)return;
 if(t+.001<r.t){sides.delete(u);return;}
 if(r.P&&t>=r.P.until)r.P=null;
 if(r.S&&t>=r.S.until)r.S=null;
 if(!r.P&&!r.S)sides.delete(u);
}
export function beginGunPose(u,side,exact,t){
 const s=suffix(side);if(!s||!u)return;
 const broadside=u[s==='P'?'uFireP':'uFireS']?.value;
 if(!Number.isFinite(t))t=broadside;
 if(!Number.isFinite(t))return;
 expireGunPose(u,t);let r=sides.get(u);
 if(!exact){if(r){r[s]=null;if(!r.P&&!r.S)sides.delete(u);}return;}
 if(!r){r={P:null,S:null,t};sides.set(u,r);}
 if(!r[s])r[s]=newSide();
 const fallback=Number.isFinite(broadside)?broadside+Math.abs(u.uGap?.value||0)*(GUN_POSE_SLOTS-1)+POSE_IDLE:t+POSE_IDLE;
 r[s].until=Math.max(r[s].until,t+POSE_IDLE,fallback);r.t=t;
}
export function stampGunPose(u,side,muzzle,t){
 const s=suffix(side),i=gunStation(muzzle);
 if(!s||i<0||!Number.isFinite(t)||!u)return false;
 // An actual delayed launch may have remapped onto a freshly compiled hull.
 beginGunPose(u,side,true,t);
 const r=sides.get(u)?.[s];if(!r)return false;
 (muzzle.userData.lowerGun?r.lower:r.upper)[i]=t;
 return true;
}
export function linkLowerGunClocks(lower,upper){
 lowerLinks.set(lower,upper);
}
export function gunPoseAge(u,t,sx,index,exact=true){
 const port=sx>0;
 if(exact){
  const upper=lowerLinks.get(u),r=sides.get(upper||u)?.[port?'P':'S'];
  if(r){
   const at=(upper?r.lower:r.upper)[index];
   return Number.isFinite(at)?t-at:99;
  }
 }
 return t-(port?u.uFireP.value:u.uFireS.value)-index*u.uGap.value;
}
