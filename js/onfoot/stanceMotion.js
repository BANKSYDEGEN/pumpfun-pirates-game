// A single compact room value for stance. A peer can only request a pose,
// never change movement speed or send arbitrary collider dimensions.
// 0..2 are ground stances. 3..23 are ladder step-over. 45 is a held shore ledge.
// The existing fy field still carries height, including at the waterline.
export const stanceCode = w => w?.ride && w.ridePose === 'ladder'
  ? 3 + Math.round(20 * Math.max(0,Math.min(1,w.ladderOver || 0)))
  : w?.slide ? 2 : w?.crouch ? 1 : 0;
export const ladderWeight = (code, fy) => Number.isInteger(code) && code >= 3 && code <= 23 &&
  Number.isFinite(fy) ? (code-3) / 20 : null;
export function readStance(data, code, allowed = true) {
  data.slide = !!allowed && code === 2;
  data.crouch = data.slide || (!!allowed && code === 1);
}
export const stanceDrop = data => data?.slide ? .35 : data?.crouch ? .18 : 0;

// The surveyed shore ledge planner attaches grip(). Only a held ledge
// gets a new cosmetic pose; all pull-ups, vaults, boarding and ziplines
// retain the legacy wire and animation paths.
export function shoreHangCode(w) {
  if(!w?.hanging||!w.ride?.mantle||typeof w.ride.grip!=='function'||w.ridePose!=='climb'||
    stanceCode(w)!==0||!Number.isFinite(w.y)||Math.round(w.y*10)===0||Math.abs(Math.round(w.y*10))>2500)return null;
  return 45;
}
export const shoreHang=(code,fy)=>code===45&&Number.isFinite(fy)&&fy!==0&&Math.abs(fy)<=2500;
export const legacyStanceCode=code=>code===45?0:code;
