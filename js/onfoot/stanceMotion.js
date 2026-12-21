// A single compact room value for stance. A peer can only request a pose,
// never change movement speed or send arbitrary collider dimensions.
// 0..2 are ground stances. Ladder values also convey step-over weight.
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
