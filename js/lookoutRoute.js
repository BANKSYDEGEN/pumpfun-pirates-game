// Mainmast climb in deck coordinates. The ladder is aft of the mast, the
// square sails fly forward of the yards, and the lookout exits to port.
export function lookoutRoute({ mast, floor, top, tower, scope }) {
  const radius = tower ? 1.82 : scope ? 1.68 : 1.52;
  const rungZ = mast - 0.51;
  const count = Math.ceil((top - floor) / 0.32);
  const base = { x: 0, y: floor, z: mast - 1.02 };
  const station = { x: 0.68, y: top, z: mast + 0.21 };
  return {
    mast, floor, top, radius, rungZ, count, spacing: (top-floor)/count,
    opening: 1.20, flag: { x: -1.02, y: top + 2.12, z: mast + 0.07 },
    station, scope: scope ? { x: station.x, y: top+1.43, z: mast+0.76 } : null,
    path: [base, { ...base, y: top }, { x: 0, y: top, z: mast-0.03 }, station]
  };
}

// The view sits at the eyepiece. The rendered barrel and objective extend
// up to 1.62 deck metres in front, and the fitted support is closer still.
// Focus beyond the whole fitting at any heading without hiding the prop
// from the deck or from other players. Convert the clearance to world units.
export function focusLookoutSpyglass(camera, scale) {
  const base = { fov: camera.fov, near: camera.near };
  const near = Math.max(base.near, 2.5 * scale);
  applyLookoutProjection(camera, 20, near);
  return { base, near };
}

export function applyLookoutProjection(camera, fov, near) {
  if (camera.fov === fov && camera.near === near) return;
  camera.fov = fov;
  camera.near = near;
  camera.updateProjectionMatrix();
}
