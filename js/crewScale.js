// Deck cosmetics use the same standing world height as the walking player.
// Ship upgrades and a skin's nonuniform pvpLift still move the stations and
// their hardware; only the actor around its planted feet is compensated.
export const PIRATE_STANDING_HEIGHT = 1.75;
export const deckStature = (role, seed) => role > 2.5 ? 1 : .975 + .05*seed;
// Suppress round-off from pure ship roll/yaw so stationary gunner matrices
// are not uploaded again just because the deck rotated. Precision 0.01 mm/m.
const invAxis=(m,i)=>Math.round(1e5/Math.max(1e-5,Math.hypot(m[i],m[i+1],m[i+2])))*1e-5;
export function deckInverseAxes(matrix, out) {
  const m=matrix?.elements;
  if(!m)return out.set(1,1,1);
  return out.set(invAxis(m,0),invAxis(m,4),invAxis(m,8));
}
// Cancel scale in deck axes *after* the actor's yaw, keeping translation
// untouched. With an anisotropic skin, scaling in actor axes would stretch
// different limbs whenever a lookout turns or walks in the opposite lane.
export function compensateDeckBasis(matrix, inverse) {
  const m=matrix.elements;
  for(let c=0;c<12;c+=4){m[c]*=inverse.x;m[c+1]*=inverse.y;m[c+2]*=inverse.z;}
  return matrix;
}

const figures=new WeakMap();
export function trackDeckFigure(figure,modelScale=1){
  figures.set(figure,{modelScale,raw:figure.scale.clone()});
  refreshDeckFigure(figure);
}
export function refreshDeckFigure(figure){
  const track=figures.get(figure);
  if(!track||!figure.parent)return;
  figure.parent.updateWorldMatrix(true,false);
  deckInverseAxes(figure.parent.matrixWorld,track.raw).multiplyScalar(track.modelScale);
  figure.scale.copy(track.raw);
}
