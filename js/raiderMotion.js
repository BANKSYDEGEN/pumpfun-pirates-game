// One attack clock for both renderers. Swing counts down in seconds and
// crosses RECOVERY at contact. Patrol holds the wind-up for its own warning.
export const RAIDER_WINDUP = .24, RAIDER_RECOVERY = .21;
export const RAIDER_FLINCH = .18, PATROL_FLINCH = .32, RAIDER_KO = 1.6;

function ease(lo, hi, value) {
  const u = Math.min(1, Math.max(0, (value - lo) / (hi - lo)));
  return u * u * (3 - 2 * u);
}

// Write into the actor's own scratch object. The blade accelerates through
// contact, then follows through as the shoulders unwind. All keys return
// exactly to the guard pose at either end, even on a truncated frame.
export function raiderPose(out, swing = 0, windup = RAIDER_WINDUP, hitT = 0, hitDuration = RAIDER_FLINCH) {
  const u = (windup + RAIDER_RECOVERY - swing) / windup;
  const v = 1 - swing / RAIDER_RECOVERY;
  out.coil = ease(0, .61, u) * (1 - ease(.64, 1, u));
  out.drive = ease(.63, 1, u) * (1 - ease(.1, 1, v));
  out.follow = ease(-.12, .32, v) * (1 - ease(.32, 1, v));
  const age = 1 - hitT / Math.max(RAIDER_FLINCH,hitDuration);
  out.flinch = ease(0, .19, age) * (1 - ease(.19, 1, age));
  return out;
}

// Face the direction chosen at wind-up. Moving behind a committed blade
// can evade it, but bodies overlapping at the origin still count.
export function inRaiderArc(e, actor, extra = 0) {
  const x = actor.x - e.x, z = actor.z - e.z, d = Math.hypot(x,z);
  return d <= e.K.reach + extra &&
    (d < .18 || x * Math.sin(e.yaw) + z * Math.cos(e.yaw) >= d * Math.cos(1.2));
}

// Cosmetic impulse away from the actual attacker, measured in the victim's
// facing frame at contact. These values never participate in hit/HP tests.
export function pillyImpactDirection(e,fromX,fromZ){
  const dx=e.x-fromX,dz=e.z-fromZ,n=Math.hypot(dx,dz);
  if(!(n>1e-4)||!Number.isFinite(n+e.yaw))return {};
  const sn=Math.sin(e.yaw),cs=Math.cos(e.yaw);
  return {recoilSide:-(dx*cs-dz*sn)/n,recoilForward:(dx*sn+dz*cs)/n};
}

export function raiderFall(o, remaining, ground, scale, pilly) {
  const t = RAIDER_KO - remaining;
  const tilt = ease(0, .46, t);
  const bounce = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - .46) / .16)));
  const size = scale * ease(0, .28, remaining);
  o.rotation.order = 'YXZ'; // fall backwards in the enemy's own frame
  o.rotation.x = -1.53 * tilt + .06 * bounce;
  o.scale.setScalar(size);
  o.position.y = ground + size * ((pilly ? .48 : .15) * tilt ** 4 + .028 * bounce);
}


// Land Pilly is wider than a normal pirate. Include a small tolerance for
// its moving hand/body silhouette and use exactly the same footprint for
// aim, sword contact and musket ray intersection (never the held weapon).
export const LAND_PILLY_HIT_R = .86;
export function pillyHitRadius(e) {
  const r = e?.pilly?.hitRadius ?? (e?.tag === 'horde' ? e?.pilly?.hordeRadius : 0);
  return Number.isFinite(r) && r > 0 ? r * (e.K?.scale || 1) : 0;
}
export function pillyAimCylinder(e, ground) {
  const r = pillyHitRadius(e);
  if (!r || e.dead || e.hp <= 0) return null;
  const y = ground(e.x,e.z), scale=e.K?.scale || 1;
  return [e.x,e.z,r,y-.08,y+1.88*scale,'pilly'];
}
// Distance from a body disk to a sword sector, not its centre to an arc.
export function swordDisk(dx,dz,f,reach,arc,r) {
  const d=Math.hypot(dx,dz);
  if(d<=r)return true;
  if(d>reach+r)return false;
  const forward=dx*f.x+dz*f.z,side=Math.abs(dx*f.z-dz*f.x);
  if(forward>=d*Math.cos(arc))return true;
  const q=forward*Math.cos(arc)+side*Math.sin(arc);
  const along=Math.max(0,Math.min(reach,q));
  return d*d-along*(2*q-along)<=r*r;
}
// First visible body contact, limited to the original impact distance.
// Sample elevation across the chord, allowing the shot to enter the
// height interval after first crossing the horizontal footprint.
export function diskShot(dx,dz,f,r,max,vertical=null) {
  const side=dx*f.z-dz*f.x,chord=r*r-side*side;
  if(chord<0)return null;
  const a=dx*f.x+dz*f.z,half=Math.sqrt(chord);
  const from=Math.max(.3,a-half),to=Math.min(max,a+half);
  if(from>to)return null;
  if(!vertical)return from;
  for(let i=0;i<=8;i++){
    const d=from+(to-from)*i/8;
    if(vertical(d))return d;
  }
  return null;
}

// Camera convergence and muzzle trace share the same stepped silhouette.
// Clip both the horizontal chord and vertical slab, including their end caps.
// t is in camera metres or horizontal metres depending on the supplied ray.
const PILLY_BANDS = [[-.04,.32,.72],[.32,1.48,1],[1.48,1.73,.82],[1.73,1.88,.56]];
export function pillyRay(c,o,d,max,min=.3) {
  const scale=(c[4]-c[3]-.08)/1.88, y=c[3]+.08;
  const x=c[0]-o[0], z=c[1]-o[2], a=d[0]*d[0]+d[2]*d[2];
  const proj=x*d[0]+z*d[2], side=x*d[2]-z*d[0];
  let best=null;
  for(const [lo,hi,width] of PILLY_BANDS){
    const radius=c[2]*width;
    let near=min,far=best??max;
    if(a<1e-12){
      if(x*x+z*z>radius*radius)continue;
    }else{
      const h=radius*radius*a-side*side;
      if(h<0)continue;
      const half=Math.sqrt(h);
      near=Math.max(near,(proj-half)/a);far=Math.min(far,(proj+half)/a);
    }
    if(near>far)continue;
    const bottom=y+lo*scale-o[1],top=y+hi*scale-o[1];
    if(Math.abs(d[1])<1e-10){
      if(bottom>0||top<0)continue;
    }else{
      const t0=bottom/d[1],t1=top/d[1];
      near=Math.max(near,Math.min(t0,t1));far=Math.min(far,Math.max(t0,t1));
    }
    if(near<=far+1e-8&&near<=max)best=Math.min(near,best??max);
  }
  return best;
}

export function pillyBodyShot(e,ground,x,z,f,max,vOk=null){
  const c=pillyAimCylinder(e,ground);
  if(!c)return null;
  if(vOk?.ray)return pillyRay(c,vOk.ray.o,vOk.ray.d,max);
  const y=c[3]+.08,scale=e.K?.scale||1,dx=e.x-x,dz=e.z-z;
  if(!vOk)return diskShot(dx,dz,f,c[2],max);
  // Older callers provide an elevation predicate only.
  let best=null;
  for(const [lo,hi,width] of PILLY_BANDS){
    const a=diskShot(dx,dz,f,c[2]*width,best??max,t=>vOk(t,y+lo*scale,y+hi*scale));
    if(a!==null&&(best===null||a<best))best=a;
  }
  return best;
}

// Small limb tolerance registers contact but never earns a precision reaction.
export function pillyHighHit(e,ground,t,ray){
  if(!ray || !pillyHitRadius(e))return false;
  const y=(ray.o[1]+t*ray.d[1]-ground(e.x,e.z))/(e.K?.scale||1);
  const side=(e.x-ray.o[0])*ray.d[2]-(e.z-ray.o[2])*ray.d[0];
  return y>=1.26 && y<=1.88 && Math.abs(side)<=pillyHitRadius(e)*.58;
}
