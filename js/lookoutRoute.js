// Mainmast climb in deck coordinates. The ladder is aft of the mast, the
// square sails fly forward of the yards, and the lookout exits to port.
export function lookoutRoute({ mast, floor, top, tower, scope, radiusOverride, zoomFovs, glassScale }) {
  const radius = radiusOverride ?? (tower ? 1.82 : scope ? 1.68 : 1.52);
  const rungZ = mast - 0.51;
  const count = Math.ceil((top - floor) / 0.32);
  const base = { x: 0, y: floor, z: mast - 1.02 };
  const station = { x: 0.68, y: top, z: mast + 0.21 };
  return {
    mast, floor, top, radius, rungZ, count, ...(zoomFovs?{zoomFovs,glassScale}:{}), spacing: (top-floor)/count,
    opening: 1.20, flag: { x: -1.02, y: top + 2.12, z: mast + 0.07 },
    station, scope: scope ? { x: station.x, y: top+1.43, z: mast+0.76 } : null,
    path: [base, { ...base, y: top }, { x: 0, y: top, z: mast-0.03 }, station]
  };
}

// The view sits at the eyepiece. The rendered barrel and objective extend
// up to 1.62 deck metres in front, and the fitted support is closer still.
// Focus beyond the whole fitting at any heading without hiding the prop
// from the deck or from other players. Convert the clearance to world units.
export function focusLookoutSpyglass(camera, scale, fovs=SCOPE_FOV) {
  const base = { fov: camera.fov, near: camera.near };
  const near = Math.max(base.near, 2.5 * scale);
  const scope = { base, near, level: 2,fovs,wheelDelta: 0 };
  applyLookoutProjection(camera, lookoutScopeFov(scope), near);
  return scope;
}

export function applyLookoutProjection(camera, fov, near) {
  if (camera.fov === fov && camera.near === near) return;
  camera.fov = fov;
  camera.near = near;
  camera.updateProjectionMatrix();
}


// Optical FOV detents. The prior 20° view is still the default; halving
// the tangent of the half-FOV doubles magnification, not the reach.
const SCOPE_FOV=Object.freeze([32,26,20,16,12,9]);
export const lookoutScopeFov=q=>(q.fovs||SCOPE_FOV)[q.level];
export function stepLookoutZoom(q,direction){
  if(!Number.isFinite(direction)||!direction)return false;
  const next=Math.max(0,Math.min((q.fovs||SCOPE_FOV).length-1,q.level+Math.sign(direction)));
  if(next===q.level)return false;
  q.level=next;
  return true;
}
export function lookoutZoomState(q){
  const t=Math.PI/360;
  return {
    less:q.level>0, more:q.level<(q.fovs||SCOPE_FOV).length-1,
    magnification:(Math.tan(q.base.fov*t)/Math.tan(lookoutScopeFov(q)*t)).toFixed(1)
  };
}
// An ordinary notch advances one detent. Accumulate small high-resolution
// trackpad scrolls without sending one step for every hardware event.
export function scrollLookoutZoom(q,{deltaY,deltaMode=0}){
  if(!Number.isFinite(deltaY)||!deltaY)return false;
  const px=deltaY*(deltaMode===1?16:deltaMode===2?80:1);
  if(Math.sign(px)!==Math.sign(q.wheelDelta))q.wheelDelta=0;
  q.wheelDelta+=px;
  if(Math.abs(q.wheelDelta)<24)return false;
  const direction=-Math.sign(q.wheelDelta);
  q.wheelDelta=0;
  return stepLookoutZoom(q,direction);
}
export function lookoutZoomKey(code){
  return code==='Equal'||code==='NumpadAdd'?1:code==='Minus'||code==='NumpadSubtract'?-1:0;
}
