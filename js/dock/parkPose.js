// Actual visible lower-ship bounds, not the design beam (prestige cabins can be wider).
// Cache per rebuilt mesh; ignore bob/roll and upper sails/rigging when measuring.
import { Matrix4, Vector3 } from 'three';
const cache = new WeakMap();
export const PARK_GAP = 2;
export const BOARDING_PARK_GAP = .75;
export function hullHalfBeam(s) {
  const mesh = s.mesh, u = mesh?.userData || {};
  if (!mesh || !u.body) return (u.beam || 5.4) / 2;
  if (cache.has(mesh)) return cache.get(mesh);
  const body = u.body, scale = Math.abs(mesh.scale.x), ceiling = (u.deckY || 3) / scale + (u.depth || 3) / scale * 0.7;
  body.updateWorldMatrix(true, true);
  const inv = body.matrixWorld.clone().invert(), mat = new Matrix4(), v = new Vector3();
  let half = (u.beam || 5.4) / 2;
  body.traverseVisible(o => {
    const a=o.geometry?.attributes,pos=a?.position;
    if(!pos||!o.isMesh||o.userData.waterMask)return;
    // Celestial stardust is a shader billboard: its repeated
    // vertices contain particle centres, not visible physical hull
    // surfaces. Never let effect density/LOD determine berth position.
    // Keep every solid ornament, plank, gun and hull mesh in the bound.
    // Other skin-specific conservative envelopes retain their prior rule.
    if(u.skinId==='celestial'&&a.corner&&a.gl&&a.gcol&&o.material?.isShaderMaterial&&o.material.transparent&&!o.material.depthWrite)return;
    mat.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mat);
      if (v.y <= ceiling) half = Math.max(half, Math.abs(v.x) * scale);
    }
  });
  // Leviathan's actual moving tentacles are authored differently at
  // each LOD. Its skin supplies both source meshes, not guessed bounds.
  // Include their idle sway envelope and preserve the previous larger
  // conservative biolight extent, independent of active visual quality.
  if(u.parkCanonicalParts?.length){
    const lift=body.getObjectByName('pvpLift');
    if(lift){
      mat.multiplyMatrices(inv,lift.matrixWorld);
      const my=mat.elements[5],mx=Math.abs(mat.elements[0]);
      for(const geo of u.parkCanonicalParts){
        const a=geo?.attributes,pos=a?.position;
        if(!pos)continue;
        for(let i=0;i<pos.count;i++){
          v.fromBufferAttribute(pos,i).applyMatrix4(mat);
          const sway=.32*(a.aSway?.getX(i)||0)**2;
          if(v.y-.55*sway*Math.abs(my)<=ceiling)
            half=Math.max(half,(Math.abs(v.x)+sway*mx)*scale);
        }
      }
      for(const item of u.parkCanonicalEffects||[]){
        // Same Float32 representation as the actual authored geometry.
        v.set(Math.fround(item[0]),Math.fround(item[1]),Math.fround(item[2])).applyMatrix4(mat);
        if(v.y<=ceiling)half=Math.max(half,Math.abs(v.x)*scale);
      }
    }
  }
  cache.set(mesh, half); return half;
}
export function parkedPose(s, b) {
  if (!b.edge || !b.away) return b;
  const n = b.away, distance = (b.x-b.edge.x)*n.x + (b.z-b.edge.z)*n.z;
  // A real boarding plank is part of the measured lower envelope. Moor each
  // authored walkable hull at its own standoff, not the biggest berth's centre.
  // Legacy/non-walkable hulls retain the original conservative parking rule.
  const hasPlank=!!s.mesh?.userData?.walkInfo?.boardingBay?.plank;
  const target=hullHalfBeam(s)+(hasPlank?BOARDING_PARK_GAP:PARK_GAP);
  const extra=hasPlank?target-distance:Math.max(0,target-distance);
  return { x: b.x + n.x*extra, z: b.z + n.z*extra, yaw: b.yaw };
}
