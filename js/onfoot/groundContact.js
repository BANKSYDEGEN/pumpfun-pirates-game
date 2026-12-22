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

function sourcePoints(o, accept, treadCrossCheck=false) {
  const g = o.geometry, P = g.attributes.position, I = g.index?.array;
  // One contact probe per small bind-space tile: use its lowest visible
  // vertex. This keeps heel and toe candidates through the articulated stride,
  // without scanning hundreds of skinned vertices per frame.
  const bins = new Map();
  const add = (i) => {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    if (Math.abs(x) < .018 || y > .067 || !accept(x)) return;
    const key = treadCrossCheck ? Math.floor(x/.08)+':'+Math.floor(z/.065) :
      (x > 0 ? 'l' : 'r') + ':' + Math.floor((Math.abs(x) - .09) / .075) + ':' + Math.floor(z / .075);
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
function contacts(p,treadCrossCheck=false) {
  const boot = p.footMesh || p.items?.boots?.obj, left = p.items?.legL?.obj, right = p.items?.legR?.obj, masks = [boot,left,right];
  const objects = [usable(boot) && boot, usable(left) && left, usable(right) && right, ...(p.atlasMeshes || [])].filter(usable);
  const indexes = objects.map((o) => o.geometry.index);
  const cache=treadCrossCheck ? '_walkTreadCheck' : '_walkContacts';
  const state=p[cache];
  if (state && state.objects.length === objects.length && objects.every((o,i) => state.objects[i] === o && state.indexes[i] === indexes[i])
      && masks.every((o,i) => o === state.masks[i])) return state.points;
  const points = [];
  for (const o of objects) {
    const sole = o === boot || o === left || o === right;
    const ids = sourcePoints(o, sole ? () => true : (x) => !usable(boot) && !usable(x > 0 ? left : right),treadCrossCheck);
    if (ids.length) points.push({ o, ids });
  }
  p[cache] = { objects, indexes, masks, points };
  return points;
}

export function makeGroundContact() {
  let actor = null, restY = 0, offset = 0, world = null, tread = false, fallback = false, x = 0, y = 0, z = 0;
  const fitTread = makeTreadLegs();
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
    sample(surface,w,stair=false,stairsOnly=false) {
      tread=stair; fallback=!stairsOnly&&wantsContact(w);
      world=stair||fallback?surface:null;
      if (world) { x=w.x; y=w.y; z=w.z; } else reset();
    },
    update(dt) { // post-mixer once on the on-foot figure only
      if (actor !== this) { reset(); actor = this; restY = this.root.position.y; }
      if(tread&&world&&this.v7&&this._swRig&&!this._sw?.w&&!this._zip?.w&&
         (this.clip==='walk'||this.clip==='run')) {
        reset();
        fitTread(this,typeof tread==='function'?tread:world.batteryFooting,dt);
        return;
      }
      fitTread.clear();
      if (!world || !fallback || !this.v7 || (this.clip !== 'walk' && this.clip !== 'idle')) { reset(); return; }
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

// Visual two-bone clearance. Rig has no independent ankle bone; the lowest
// visible sole point on each shin is the end effector. Solve the existing
// thigh and shin lengths; never translate a bone, the pelvis or the player.
function makeTreadLegs() {
  const H=new THREE.Vector3(),K=new THREE.Vector3(),F=new THREE.Vector3(),
    axis=new THREE.Vector3(),pole=new THREE.Vector3(),goal=new THREE.Vector3(),knee=new THREE.Vector3(),
    a=new THREE.Vector3(),b=new THREE.Vector3(),s=new THREE.Vector3(),at=new THREE.Vector3();
  const n=new THREE.Quaternion(),u=new THREE.Quaternion(),d1=new THREE.Vector3(),d2=new THREE.Vector3(),
    oldUpper=new THREE.Quaternion(),oldLower=new THREE.Quaternion();
  const state=[{gap:0,lift:0,foot:new THREE.Vector3()},{gap:0,lift:0,foot:new THREE.Vector3()}];
  function steer(bone,from,to){
    if(from.lengthSq()<1e-8||to.lengthSq()<1e-8)return false;
    n.setFromUnitVectors(from.normalize(),to.normalize());
    bone.parent.getWorldQuaternion(u);
    u.invert(); n.premultiply(u);
    n.multiply(u.invert());
    bone.quaternion.premultiply(n);
    bone.updateMatrixWorld(true);
    return true;
  }
  function scan(samples,height,side=null) {
    let low=Infinity;
    for(const {o,ids} of samples){
      const positions=o.geometry.attributes.position;
      for(const i of ids){
        const leg=positions.getX(i)>0?0:1;
        if(side!==null&&leg!==side)continue;
        at.fromBufferAttribute(positions,i);o.applyBoneTransform(i,at);at.applyMatrix4(o.matrixWorld);
        const y=height(at.x,at.z);
        if(y===null||!Number.isFinite(y))continue;
        const gap=at.y-y;
        if(side!==null){low=Math.min(low,gap);continue;}
        const w=state[leg];if(gap<w.gap){w.gap=gap;w.foot.copy(at);}
      }
    }
    return low;
  }
  function fit(p,height,dt){
    p.root.updateMatrixWorld(true);
    const samples=contacts(p), crossCheck=contacts(p,true);
    state[0].gap=state[1].gap=Infinity;
    scan(samples,height);
    const {B}=p._swRig;
    for(let i=0;i<2;i++){
      const side=i?'R':'L',w=state[i],upper=B['thigh.'+side],lower=B['shin.'+side];
      const desired=Number.isFinite(w.gap)?Math.min(.215,Math.max(0,-w.gap-.009)):0;
      const d=Math.min(.05,Math.max(0,dt));
      // A body's normal rise onto the next tread already lifts the whole
      // rig. Do not preserve the prior lift on top of the new footing.
      w.lift=Math.min(desired,w.lift+9.5*d);
      if(w.lift<.002||!Number.isFinite(w.gap))continue;
      H.setFromMatrixPosition(upper.matrixWorld);K.setFromMatrixPosition(lower.matrixWorld);
      F.copy(w.foot);
      const l1=H.distanceTo(K),l2=K.distanceTo(F);
      if(l1<.12||l2<.11||l2>.55)continue;
      goal.copy(F).y+=w.lift;
      axis.subVectors(goal,H);
      const dist=axis.length();
      if(dist<.001)continue;
      axis.divideScalar(dist);
      const span=Math.max(Math.abs(l1-l2)+.012,Math.min(dist,l1+l2-.008));
      const along=(l1*l1-l2*l2+span*span)/(2*span);
      pole.subVectors(K,H).addScaledVector(axis,-pole.dot(axis));
      if(pole.lengthSq()<.00004)continue;
      pole.normalize();
      knee.copy(H).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
      goal.copy(H).addScaledVector(axis,span);
      // Track the old sole through the thigh correction, then rotate the
      // lower segment to the target about its new knee.
      a.subVectors(K,H);b.subVectors(knee,H);
      if(a.angleTo(b)>.81)continue;
      s.subVectors(F,H).applyQuaternion(n.setFromUnitVectors(d1.copy(a).normalize(),d2.copy(b).normalize())).add(H);
      oldUpper.copy(upper.quaternion);oldLower.copy(lower.quaternion);
      if(!steer(upper,a,b))continue;
      K.setFromMatrixPosition(lower.matrixWorld);
      a.subVectors(s,K);b.subVectors(goal,K);
      steer(lower,a,b);
      // Never trade a submerged boot for a hovering or more submerged
      // one. Recheck the real visible probes after solving both joints.
      const feel=scan(samples,height,i), second=scan(crossCheck,height,i);
      if(feel>.041||second>.052||feel<w.gap-.008){
        upper.quaternion.copy(oldUpper);lower.quaternion.copy(oldLower);
        upper.updateMatrixWorld(true);
      }
    }
  }
  fit.clear=()=>{state[0].lift=state[1].lift=0;};
  return fit;
}
