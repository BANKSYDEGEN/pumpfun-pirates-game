// Local visual contact only. The Walker owns ground, collision, body height,
// water, and camera; this adjusts the rendered pirate model below that root.
import * as THREE from 'three';

const usable = (o) => o?.visible && o.isSkinnedMesh;
const MAX_RISE = .095, MAX_DROP = .055, DEAD = .007, PROBE = .24;
export const wantsContact = (w) => !!(w?.active && !w.air && !w.slide && !w.swim && !w.wade
  && !w.body?.hop && !w.body?.climb && Math.abs(w.body?.off || 0) < .045
  && !w.pose && !w.rest && !w.ride && !w.camHook && w.speed < 4.45);
export function contactShift(y) {
  if (!Number.isFinite(y)) return 0;
  return y > DEAD ? -Math.min(MAX_DROP, y - DEAD)
    : y < -DEAD ? Math.min(MAX_RISE, -y - DEAD) : 0;
}

function sourcePoints(o, accept) {
  const g = o.geometry, P = g.attributes.position, I = g.index?.array;
  // One contact probe per small bind-space tile: use its lowest visible
  // vertex. This keeps heel and toe candidates through the articulated stride,
  // without scanning hundreds of skinned vertices per frame.
  const bins = new Map();
  const add = (i) => {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    if (Math.abs(x) < .018 || y > .067 || !accept(x)) return;
    const key = (x > 0 ? 'l' : 'r') + ':' + Math.floor((Math.abs(x) - .09) / .075) + ':' + Math.floor(z / .075);
    const previous = bins.get(key);
    if (previous === undefined || y < P.getY(previous)) bins.set(key, i);
  };
  if (I) {
    // The index buffer repeats shared vertices 3-6 times. Visit each
    // exactly once, in first-index order, preserving bin/tie selection.
    const seen=new Uint8Array(P.count);
    for(let j=0;j<I.length;j++){const i=I[j];if(!seen[i]){seen[i]=1;add(i);}}
  }
  else for (let i = 0; i < P.count; i++) add(i);
  return [...bins.values()];
}
function contacts(p) {
  const boot = p.footMesh || p.items?.boots?.obj, left = p.items?.legL?.obj, right = p.items?.legR?.obj, masks = [boot,left,right];
  const objects = [usable(boot) && boot, usable(left) && left, usable(right) && right, ...(p.atlasMeshes || [])].filter(usable);
  const indexes = objects.map((o) => o.geometry.index);
  const state = p._walkContacts;
  if (state && state.objects.length === objects.length && objects.every((o,i) => state.objects[i] === o && state.indexes[i] === indexes[i])
      && masks.every((o,i) => o === state.masks[i])) return state.points;
  const points = [];
  for (const o of objects) {
    const sole = o === boot || o === left || o === right;
    const ids = sourcePoints(o, sole ? () => true : (x) => !usable(boot) && !usable(x > 0 ? left : right));
    if (ids.length) points.push({ o, ids });
  }
  p._walkContacts = { objects, indexes, masks, points };
  return points;
}

export function makeGroundContact() {
  let actor = null, restY = 0, offset = 0, world = null, x = 0, y = 0, z = 0;
  const at = new THREE.Vector3(), scale = new THREE.Vector3();
  const reset = () => { if (actor && offset) actor.root.position.y = restY; offset = 0; };
  const blend = (wanted, dt) => {
    // A floor rejection at a bridge seam should release gently, not pop the
    // entire model by the previous frame's (potentially 9.5 cm) correction.
    const t=Math.min(.05,Math.max(0,dt)), lim=.95*t;
    const ease=1-Math.exp(-t*(wanted>offset?31:25));
    offset+=Math.max(-lim,Math.min(lim,(wanted-offset)*ease));
    if(Math.abs(offset)<.0002)offset=0;
    actor.root.parent?.getWorldScale(scale);
    actor.root.position.y=restY+offset/Math.max(.5,scale.y||1);
  };
  return {
    sample(surface, w) { world = wantsContact(w) ? surface : null; if (world) { x=w.x; y=w.y; z=w.z; } else reset(); },
    update(dt) { // post-mixer once on the on-foot figure only
      if (actor !== this) { reset(); actor = this; restY = this.root.position.y; }
      if (!world || !this.v7 || (this.clip !== 'walk' && this.clip !== 'idle')) { reset(); return; }
      // Read one small neighbourhood of the authoritative walk surface.
      // Do not extrapolate over a step, a ledge or a bridge height switch.
      let h, a, b, c, d;
      world.layer?.(y);
      try {
        h = world.ground(x,z); a = world.ground(x-PROBE,z); b = world.ground(x+PROBE,z);
        c = world.ground(x,z-PROBE); d = world.ground(x,z+PROBE);
      } finally { world.layer?.(null); }
      if (![h,a,b,c,d].every(Number.isFinite) || Math.abs(h-y)>.045
          || Math.max(Math.abs(a-h),Math.abs(b-h),Math.abs(c-h),Math.abs(d-h))>.18
          || Math.abs((a+b)*.5-h)>.022 || Math.abs((c+d)*.5-h)>.022) { blend(0,dt); return; }
      const sx=(b-a)/(2*PROBE), sz=(d-c)/(2*PROBE);
      this.root.position.y = restY;
      this.root.parent?.updateWorldMatrix(true,false);
      this.root.updateMatrixWorld(true);
      let lowest = Infinity;
      for (const {o,ids} of contacts(this)) {
        // applyBoneTransform uses current bone matrices directly, not the
        // renderer palette; the renderer uploads its own palette once.
        for (const i of ids) {
          at.fromBufferAttribute(o.geometry.attributes.position,i);
          o.applyBoneTransform(i,at); at.applyMatrix4(o.matrixWorld);
          const gap = at.y - (h + sx*(at.x-x) + sz*(at.z-z));
          lowest = Math.min(lowest,gap);
        }
      }
      blend(contactShift(lowest),dt);
    },
  };
}
