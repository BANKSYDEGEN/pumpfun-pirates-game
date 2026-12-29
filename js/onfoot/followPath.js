// [Raul items redo 2] the on-foot FOLLOW PATHING, shared by the crew followers (js/onfoot/followers.js, Emerly v106 + Timothy's
// collisions) and the ground pets (js/onfoot/pets.js): the same breadcrumb trail of where you actually walked (always walkable),
// the same wall-sliding / prop-deflecting mover, the same arena keep-out (wait at the gate), stuck recovery and "lost: regroup behind
// you" teleport. PURE (no three.js): tests/pets.test.mjs runs it against a fake world.
export function makeTrail(step = 0.8, n = 64) {
  const trail = [], _pt = [0, 0], lengths = [];
  return {
    trail,
    push(x, z) {
      const h = trail[0], distance = h ? Math.hypot(x - h[0], z - h[1]) : 0;
      if (!h || distance >= step) {
        trail.unshift([x, z]);
        // Segment i goes from crumb i to crumb i+1. Math.hypot is
        // sign-independent, so the push threshold is already its exact value.
        lengths.unshift(distance);
        if (trail.length > n) { trail.pop(); lengths.pop(); }
      }
    },
    clear() { trail.length = lengths.length = 0; },
    // point on the trail `d` metres behind (ox, oz) = you
    at(d, ox, oz, tangent = null) { let px = ox, pz = oz, acc = 0;
      // Optional local-crew lane heading from the same actual breadcrumb
      // segment. No additional trail traversal and no change to callers
      // that only need a point (pets, remote, ordinary NPC followers).
      if (tangent) tangent[0] = tangent[1] = 0;
      for (let i = 0; i < trail.length; i++) {
        const q = trail[i], s = i === 0 ? Math.hypot(q[0] - px, q[1] - pz) : lengths[i - 1];
        const priorX=tangent?.[0]||0,priorZ=tangent?.[1]||0;
        if (tangent && s > 1e-3) { tangent[0] = (px-q[0])/s; tangent[1] = (pz-q[1])/s; }
        if (acc + s >= d) { const f = (d - acc) / Math.max(1e-3, s);
          if(tangent&&s>1e-3){
            // Blend the two actual adjoining breadcrumb headings near a
            // corner, not the captain's camera. This removes an abrupt lane
            // snap while preserving the crumb's centre point.
            const from=d-acc,to=s-from;
            let adjX=0,adjZ=0,w=0;
            if(from<to&&from<.45){adjX=priorX;adjZ=priorZ;w=.5*(1-from/.45);}
            else if(to<=from&&to<.45&&trail[i+1]){
              const next=trail[i+1],len=lengths[i]||0;
              if(len>1e-3){adjX=(q[0]-next[0])/len;adjZ=(q[1]-next[1])/len;w=.5*(1-to/.45);}
            }
            if(w&&tangent[0]*adjX+tangent[1]*adjZ>-.8){
              const x=tangent[0]*(1-w)+adjX*w,z=tangent[1]*(1-w)+adjZ*w,len=Math.hypot(x,z);
              if(len>.5){tangent[0]=x/len;tangent[1]=z/len;}
            }
          }
          _pt[0] = px + (q[0] - px) * f; _pt[1] = pz + (q[1] - pz) * f; return _pt; } acc += s; px = q[0]; pz = q[1]; }
      _pt[0] = px; _pt[1] = pz; return _pt; },
    // the crumb just ahead of the one nearest (x, z): walk round a prop corner the way you did
    ahead(x, z) { let m = 0, md = 1e9; for (let q = 0; q < trail.length; q++) { const e = (trail[q][0] - x) ** 2 + (trail[q][1] - z) ** 2; if (e < md) { md = e; m = q; } } return trail[Math.max(0, m - 1)]; },
  };
}
// slide along walls like the walker, <= 0.3 m sub-steps; deflect = angles tried round a post / barrel (null = off)
export function makeMover(blocked, deflect) {
  return function move(c, dx, dz) {
    const k = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.3)); let got = 0;
    for (let i = 0; i < k; i++) { const sx = dx / k, sz = dz / k;
      if (!blocked(c.x + sx, c.z + sz, c.x, c.z)) { c.x += sx; c.z += sz; got++; }
      else if (!blocked(c.x + sx, c.z, c.x, c.z)) { c.x += sx; got += 0.5; }
      else if (!blocked(c.x, c.z + sz, c.x, c.z)) { c.z += sz; got += 0.5; }
      else if (deflect) for (const r of deflect) { const cs = Math.cos(r), sn = Math.sin(r), rx = sx * cs - sz * sn, rz = sx * sn + sz * cs;
        if (!blocked(c.x + rx, c.z + rz, c.x, c.z)) { c.x += rx; c.z += rz; got += 0.25; break; } } }
    return got / k; };
}
// A supported open pocket may have one nearby post, crate or wall corner.
// All eight probes must remain dry and on the same layer; two blocked
// directions still mean a constrained passage, so do not hard-block egress.
export function supportedCrewPocket(world,x,z,dry,maxObstructed=1){
  let obstructed=0;
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,u=x+1.05*Math.cos(a),v=z+1.05*Math.sin(a);
    if(!dry(u,v)||world.blocked(u,v,x,z)&&++obstructed>maxObstructed)return false;
  }
  return true;
}
// On an authored wharf, keep the actual
// follower substep from cutting through another visible grounded body.
// The ordinary terrain mover still selects and slides the step; no new
// collision applies to gangplanks, unsupported edges, bridges or swimming.
export function wharfCrewMotionGuard(world,c,leader,mates){
  const living=b=>b&&Number.isFinite(b.x+b.y+b.z)&&!b.shoreDead&&!b.spectating&&!b.deckTransfer&&!b.zip&&!b.ride&&!b.rest&&!b.swim&&!b.air&&!b.freeSwimming&&!(b.wade>.02)&&!b.body?.swim&&!b.body?.air&&!b.body?.climb&&!b.body?.hop&&!(b.body?.wade>.02)&&!b.p?.object?.userData?.canoeSeat&&b.p?.object?.userData?.ladderStep==null;
  if(!living(c)||!living(leader)||!c.p?.object?.visible)return null;
  const near=[leader,...mates].filter(b=>b!==c&&living(b)&&(b===leader||b.p?.object?.visible)&&Math.abs(b.y-c.y)<.55&&Math.hypot(b.x-c.x,b.z-c.z)<1.8);
  if(!near.length)return null;
  const dry=(x,z)=>{const h=world.deckAt?.crewDockAt?.(x,z);return Number.isFinite(h)&&Math.abs(h-c.y)<.45&&world.water?.(x,z)==null;};
  if(!dry(c.x,c.z)||!dry(leader.x,leader.z))return null;
  return (x,z,px,pz)=>{
    // Actual supported segment, rather than a ring that flickers at a
    // join or edge: narrow wharf lanes can queue without crossing a body.
    // The captain's open-pocket rule remains separate and preserves egress.
    if(!dry(px,pz)||!dry(x,z)||!dry((x+px)/2,(z+pz)/2))return false;
    for(const b of near){
      const r=b===leader?.65:.9,ax=px-b.x,az=pz-b.z,bx=x-b.x,bz=z-b.z,dx=bx-ax,dz=bz-az,den=dx*dx+dz*dz,from=ax*ax+az*az,to=bx*bx+bz*bz,r2=r*r;
      if(den<1e-12)continue;
      const t=Math.max(0,Math.min(1,-(ax*dx+az*dz)/den)),closest=(ax+dx*t)**2+(az+dz*t)**2;
      if(from<r2-1e-7){if(closest<from-1e-7||to<=from+1e-7)return true;}
      else if(closest<r2-1e-7)return true;
    }
    return false;
  };
}
// Soft local shore formation yield. Existing terrain mover stays in charge;
// never install a dynamic hard blocker on a narrow passage or wet/ship route.
// Return null for the exact old path unless an actual short sweep encounters
// a nearby living grounded actor.
export function dryCrewYield(world,c,leader,mates,tx,tz,dt,authoredDock=false){
  const active=b=>b&&Number.isFinite(b.x+b.y+b.z)&&!b.shoreDead&&!b.spectating&&!b.deckTransfer&&!b.zip&&!b.ride&&!b.rest&&!b.swim&&!b.air&&!b.freeSwimming&&!(b.wade>.02)&&!b.body?.swim&&!b.body?.air&&!b.body?.climb&&!b.body?.hop&&!(b.body?.wade>.02)&&!b.p?.object?.userData?.canoeSeat&&b.p?.object?.userData?.ladderStep==null;
  if(!active(c)||!active(leader)||!c.p?.object?.visible)return null;
  const near=[];
  for(const b of [leader,...mates]){
    if(b===c||!active(b)||(b!==leader&&!b.p?.object?.visible)||Math.abs(c.y-b.y)>.55||Math.hypot(c.x-b.x,c.z-b.z)>1.65)continue;
    near.push({b,r:b===leader?.78:.90});
  }
  if(!near.length)return null;
  const dx=tx-c.x,dz=tz-c.z,d=Math.hypot(dx,dz),anticipate=Math.min(d,Math.max(.40,Math.min(.65,(c.speed||0)*dt+.14)));
  const vx=d?dx/d*anticipate:0,vz=d?dz/d*anticipate:0;
  // A real swept step cannot cut across the body. Existing overlap must
  // monotonically escape, not deepen; avoid every additional contact.
  function blocked(x,z){
    let oldTotal=0,newTotal=0;
    for(const {b,r} of near){
      const ax=c.x-b.x,az=c.z-b.z,bx=x-b.x,bz=z-b.z,ux=bx-ax,uz=bz-az,den=ux*ux+uz*uz;
      const from=ax*ax+az*az,to=bx*bx+bz*bz,r2=r*r;
      const t=den?Math.max(0,Math.min(1,-(ax*ux+az*uz)/den)):0,closest=(ax+ux*t)**2+(az+uz*t)**2;
      if(from<r2-1e-7){if(closest<from-1e-7)return true;oldTotal+=r-Math.sqrt(from);newTotal+=Math.max(0,r-Math.sqrt(to));}
      else if(closest<r2-1e-7)return true;
    }
    return oldTotal>0&&newTotal>=oldTotal-1e-7;
  }
  if(!blocked(c.x+vx,c.z+vz))return null;
  const dry=(x,z)=>{if(authoredDock){const h=world.deckAt?.crewDockAt?.(x,z);return Number.isFinite(h)&&Math.abs(h-c.y)<.45&&world.water?.(x,z)==null;}return world.deckAt?.(x,z)==null&&world.water?.(x,z)==null&&Math.abs(world.ground(x,z)-c.y)<.45;};
  world.layer?.(c.y);
  try{
    if(!dry(c.x,c.z)||authoredDock&&!dry(leader.x,leader.z))return null;
    // An eight-point supported pocket means the actor can actually yield.
    // In doors, narrow ledges, non-wharf decks and water preserve the normal trail.
    if(!supportedCrewPocket(world,c.x,c.z,dry,authoredDock?1:0))return null;
    const yaw=d>.02?Math.atan2(dx,dz):Math.atan2(c.x-leader.x,c.z-leader.z)+(c.shoreSlot||0)*2.094;
    const sign=c.shoreSlot===1?-1:1,step=.42;
    let best=null,cost=Infinity;
    for(const off of [0,.55,-.55,1.05,-1.05,1.57,-1.57,2.1,-2.1,Math.PI]){
      const a=yaw+off*sign,x=c.x+Math.sin(a)*step,z=c.z+Math.cos(a)*step;
      if(blocked(x,z)||!dry(x,z)||!dry((x+c.x)/2,(z+c.z)/2)||world.blocked((x+c.x)/2,(z+c.z)/2,c.x,c.z)||world.blocked(x,z,(x+c.x)/2,(z+c.z)/2))continue;
      const penalty=Math.abs(off)+ (off<0?.025:0);
      // Prefer staying near the authored breadcrumb, not wandering.
      const score=penalty+.16*Math.hypot(x-tx,z-tz);
      if(score<cost){best={x,z};cost=score;}
    }
    return best||{x:c.x,z:c.z,hold:true};
  }finally{world.layer?.(null);}
}

// one follower step. c = { x, z, yaw, speed, stuck, idleT, look }, o = you { x, z, yaw }. env: { trail, move, free(x, z, fx, fz) (side
// offsets: world.blocked), ko(x, z, i) (arena keep-out -> waiting spot | null), back, side, i, lost, sp: { far, run, near, walk, base, k },
// cap(c, want) (swim / wade / climb), place(c) (after a snap / teleport) }. Returns 'tp' when it regrouped (teleported), else ''.
export const CREW_SPEED = { far: 5, run: 9.6, near: 0.9, walk: 4.2, base: 1.2, k: 1.6 };
export function followStep(c, o, dt, env) {
  const { trail, move, ko = () => null, back, side = 0, i = 0, lost = 40, sp = CREW_SPEED, cap = (c, w) => w, place = () => {}, free = () => true, deflect = true } = env;
  const fixed = env.fixedStart && trail.trail.length <= 1 ? env.fixedStart : null;
  const localLane=!!env.stableSide, tangent=localLane?(c.followTangent??=[0,0]):null;
  c.followTravelSpeed=localLane?0:null;
  const pt = fixed || trail.at(back, o.x, o.z,tangent); let tx = pt[0], tz = pt[1];
  let heading=o.yaw;
  if(localLane&&!fixed){
    // Camera turns are not travel. Keep the side slot on the actual path,
    // including at rest; genuine bends still rotate the local lane.
    if(Math.hypot(...tangent)>.5)c.followLaneYaw=Math.atan2(tangent[0],tangent[1]);
    heading=c.followLaneYaw??=o.yaw;
  }
  { const bx = -Math.sin(heading), bz = -Math.cos(heading), sx = -bz * side, sz = bx * side; if (!fixed && side && free(tx + sx, tz + sz, tx, tz)) { tx += sx; tz += sz; } }
  if (deflect && c.stuck > 0.3 && trail.trail.length > 1) { const q = trail.ahead(c.x, c.z); tx = q[0]; tz = q[1]; }
  const wait = ko(tx, tz, i) || (ko(o.x, o.z, i) ? ko(o.x, o.z, i) : null); if (wait) { tx = wait[0]; tz = wait[1]; }
  { const inside = ko(c.x, c.z, i); if (inside) { c.x = inside[0]; c.z = inside[1]; c.speed = 0; place(c); } }
  const yieldTo=localLane&&!wait?env.yieldGoal?.(c,o,tx,tz,dt):null;
  if(yieldTo){tx=yieldTo.x;tz=yieldTo.z;c.stuck=0;}
  const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), dp = Math.hypot(o.x - c.x, o.z - c.z);
  if (dp > lost && !wait) { const q0 = trail.at(back + 1, o.x, o.z), q = ko(q0[0], q0[1], i) || q0; c.x = q[0]; c.z = q[1]; c.speed = 0; c.stuck = 0; place(c); return 'tp'; }
  const want = cap(c, yieldTo?(yieldTo.hold?0:2.6):d > sp.far ? sp.run : d > sp.near ? Math.min(sp.walk, sp.base + d * sp.k) : 0);
  c.speed += (want - c.speed) * Math.min(1, dt * 6);
  if (c.speed > 0.15 && d > 0.05) {
    const px=c.x,pz=c.z;
    const distance=yieldTo?Math.min(d,2.6*dt,c.speed*dt):c.speed*dt;
    const got = move(c, dx / d * distance, dz / d * distance);
    // Only feed the native visual gait what actually travelled. Preserve
    // the existing mover, acceleration, stuck and physical-body inputs.
    const travelX=c.x-px,travelZ=c.z-pz,travel=localLane?Math.hypot(travelX,travelZ):0;
    if(localLane)c.followTravelSpeed=Math.min(c.speed,travel/Math.max(.001,dt));
    c.stuck = !yieldTo&&!c.wharfContactBlocked&&got < 0.3 ? c.stuck + dt : 0;
    const regrouped=c.stuck>1.5;
    if (regrouped) { const q = wait || trail.at(back, o.x, o.z), w2 = ko(q[0], q[1], i) || q; c.x = w2[0]; c.z = w2[1]; c.stuck = 0; }
    // Our dry local crew should face the actual accepted step when
    // sliding around a prop, rather than moonwalking toward the blocked
    // crumb. Below the existing .13m/s Walk deadband, legacy callers and all physical inputs stay old.
    const slide=localLane&&!regrouped&&c.followTravelSpeed>.13&&
      (Math.abs(travelX*dz-travelZ*dx)>1e-6*travel*d||travelX*dx+travelZ*dz<0);
    const walkHeading=slide?Math.atan2(travelX,travelZ):Math.atan2(dx,dz);
    let dy = walkHeading - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.yaw += dy * Math.min(1, dt * 10); c.idleT = 0;
  } else {   // idle: face you, glance around every few seconds
    c.idleT += dt; if (c.idleT > 3 + i) { c.idleT = 0; c.look = (Math.random() - 0.5) * 1.6; }
    const face = Math.atan2(o.x - c.x, o.z - c.z) + (c.idleT < 1.4 ? c.look : 0); let dy = face - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.yaw += dy * Math.min(1, dt * 3);
  }
  return '';
}

// Cosmetic local formation positions: deterministic slots and collision sweeps.
// Return null rather than forcing an unsupported spot. Caller keeps the old
// cramped-landing fallback; never move or push the captain or another player.
export function crewStartSpot(leader, i, prior, free){
 const distance=1.45+i*.95, sign=i===1?1:-1, bx=-Math.sin(leader.yaw),bz=-Math.cos(leader.yaw),sx=-bz,sz=bx;
 const preferred=i===2?0:sign*.65;
 for(const [b,a] of [[distance,preferred],[distance,0],[.5,sign*1.35],[.5,-sign*1.35],[-.7,sign*1.15],[-.7,-sign*1.15],[-1.6,0]]){
  const x=leader.x+b*bx+a*sx,z=leader.z+b*bz+a*sz;
  if(Math.hypot(x-leader.x,z-leader.z)<1||prior.some(q=>Math.hypot(x-q.x,z-q.z)<.9))continue;
  let px=leader.x,pz=leader.z,valid=true;const n=Math.ceil(Math.hypot(x-px,z-pz)/.3);
  for(let k=1;k<=n;k++){const nx=leader.x+(x-leader.x)*k/n,nz=leader.z+(z-leader.z)*k/n;if(!free(nx,nz,px,pz)){valid=false;break;}px=nx;pz=nz;}
  if(valid)return [x,z];
 }
 return null;
}
// Update-tick delays, not wall-time callbacks. Cancellation on exit/re-enter,
// seats, identity switch and disposal prevents stale hops in the next dock scene.
export function createCrewHops(){
 const pending=new Map();
 return {schedule(slots){for(let i=0;i<slots.length;i++)pending.set(slots[i],.12+i*.14);},
 clear(){pending.clear();},
 update(dt,eligible,perform){dt=Math.max(0,Math.min(.25,dt));for(const [slot,left] of pending){
   if(!eligible(slot)){pending.delete(slot);continue;}
   if(left<=dt+1e-9){pending.delete(slot);perform(slot);}else pending.set(slot,left-dt);
 }}};
}
