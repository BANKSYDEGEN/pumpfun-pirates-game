import {deckPatrolMotion} from '../crewPatrolMotion.js';
import {forwardLadderWalk,ladderAxis,ladderDrive,ladderLook} from '../ladderMotion.js';
import {moveDir} from './ladders.js';
import {FOOT_JUMP} from '../onfoot/physics.js';
import { cabinLayer,inHold,holdStairLayer,holdFlightCoords,holdFlightNear,cargoFloor,cargoAt,boardingPlankY,OPEN_JUMP_DECK } from '../shipAccess.js';
// A ship-local walking surface for Fleet geometry. Collision operates in
// a fixed frame. Under sail the draw pass maps local feet to the live hull.
const FOOT=.23, STEP=.52;
const ROOF_RAIL_BACK=-.13, ROOF_RAIL_FRONT=.07, ROOF_FORWARD_LIP=.095, ROOF_RAIL_CLEAR=.94;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const treadEase=v=>{const t=clamp(v,0,1);return t*t*(3-2*t);};
// Round the shoulders at corners instead of inflating a square around
// every cannon. Stay outside the part while keeping real narrow passages.
function hits(r,x,z,p=FOOT){
  const dx=Math.max(r[0]-x,0,x-r[1]);
  if(!(dx<p))return false;
  const dz=Math.max(r[2]-z,0,z-r[3]);
  if(!(dz<p))return false;
  // Only rounded corners need a distance calculation.
  return dx===0||dz===0||Math.hypot(dx,dz)<p;
}

export function deckSurfaces(meta) {
  const r=meta?.captainRoute,w=meta?.walkInfo;
  if(!r?.lower||!r.path?.[0]||!r.stand||!w?.deckY||!w.half) return null;
  const lower=r.lower, upper=r.upper, door=r.door, start=r.path[0],castle=w.forecastle;
  const lookout=meta.lookoutRoute?.path?.length===4?meta.lookoutRoute:null;
  // Worker lanes include virtual aisle and gunner standing space. A boarded
  // player collides with actual scenery, cannon breeches, and upgraded props.
  const solid=(w.base||w.obs||[]).filter(q=>q!==r.reserved && !(q[0]===-.53&&q[1]===.53&&q[2]===door.z))
    .map(q=>q[0]===-.58&&q[1]===.58?[-.53,.53,q[2]+.05,q[3]-.05]:q);
  solid.push(...(meta.playerDeckProps||[]));
  const plankSolid=w.plankGunObstacles ? [...solid,...w.plankGunObstacles] : solid;
  if (w.base) for (const g of meta.gunSlots||[]) {
    const muzzle=g.x+g.sx*1.2, breech=g.inner, half=Math.max(g.r,.32);
    solid.push([Math.min(muzzle,breech),Math.max(muzzle,breech),g.z-half,g.z+half,g.y+w.gunHeight]);
  }
  const sill=door.width*.5-FOOT, aft=r.sternZ+.16, tierHalf=r.upperWidth*.5, span=tierHalf-FOOT;
  const plinthAft=r.plinthAft??r.sternZ;
  const innerWall=tierHalf+.035, rearWall=plinthAft-.105;
  const width=z=>Math.max(0,r.room&&z<=lower.toZ+.08?r.room.half+.14-FOOT:Math.min(w.half(z)-FOOT,span));
  const stairBounds=(f,z)=>f.stairBounds?.(z)??[f.x-f.width*.5,f.x+f.width*.5];
  const rampSide=(f,x,z,both=false)=>{
    if(!f||z<f.toZ-.13||z>f.fromZ-.035)return false;
    const [a,b]=stairBounds(f,z),s=both?Math.abs(x):x;
    return s>a-.09&&s<b+.09;
  };
  const stairs=[[lower,'stairs'],[upper,'upperStairs']];
  function flights(x,z){
    const out=[];
    for(const [f,n] of stairs){
      if(!f||z<f.toZ-.10||z>f.fromZ+.10)continue;
      const sx=n==='stairs'?Math.abs(x):x;
      const [a,b]=stairBounds(f,z);
      if(sx<a+.18||sx>b-.18)continue;
      const d=clamp((f.fromZ-z)/(f.fromZ-f.toZ),0,1);
      // Use the same top-of-tread heights as the sculpted boards. A ramp
      // interpolating beneath the nosings lets feet sink through each step.
      const count=f.count||0;
      const y=count?f.y+(f.top-f.y)*Math.min(1,Math.max(0,Math.ceil(d*count+.015)/count)):f.y+(f.top-f.y)*d;
      out.push({stage:n,y});
    }
    return out;
  }
  function onMainDeck(x,z){
    const bay=w.boardingBay;
    // The solid threshold extends to the rim in the ladder cutout.
    const lip=bay&&Math.abs(z-bay.z)<=bay.half-.09&&Math.abs(x)<=bay.rim;
    const byDoor=Math.abs(x)<=door.width*.5+FOOT;
    const overBoards=z>=door.z+(door.closed && byDoor ? .48 : .12)&&
      z<=(castle?castle.start-.16:w.z1-.06)&&(lip||Math.abs(x)<=w.half(z)-FOOT);
    if(!overBoards||rampSide(lower,x,z,true))return false;
    const foot=w.fourthMastFoot;
    if(foot&&Math.hypot(x-foot.x,z-foot.z)<foot.r+FOOT)return false;
    const hole=holdFlightCoords(r.plan?.hold?.stairs,x,z);
    return !(hole&&hole.a>=0&&hole.a<hole.run+.04&&Math.abs(hole.c)<hole.wide+.174);
  }
  // Check only the space above real, finite props. Never create a floor
  // on top of them or relax the separate walking and landing footprints.
  function propTop(x,z){
    if(!onMainDeck(x,z))return null;
    let top=-Infinity;
    for(const q of solid)if(hits(q,x,z)){
      if(!Number.isFinite(q[4]))return null;
      top=Math.max(top,q[4]);
    }
    return Number.isFinite(top)?top:null;
  }
  function layers(x,z){
    const out=flights(x,z);
    const plank=w.boardingBay?.plank;
    // Support reaches the actual timber nose and outside boards. The old
    // insets left a walkable-looking strip with no floor on angled landings.
    // Each edge board is 3 mm narrower than its authored pitch.
    if(plank&&Math.abs(x)>=plank.start-.12&&Math.abs(x)<=plank.end&&Math.abs(z-plank.z)<=plank.hw-.003&&!plankSolid.some(q=>hits(q,x,z)))
      out.push({stage:'plank',y:boardingPlankY(plank,x)});
    if(lookout){
      const z0=z-lookout.mast;
      // The visible basket uses a circle trimmed by a straight stern chord at
      // rungZ, not a full disk. Only a ladder ride crosses the rail opening.
      const insideRail=Math.hypot(x,z0)<=lookout.radius-FOOT-.035;
      const insideBack=z>=lookout.rungZ+FOOT;
      if(insideRail&&insideBack)out.push({stage:'lookout',y:lookout.top});
    }
    const byDoor=Math.abs(x)<=door.width*.5+FOOT;
    const inside=cabinLayer(r,x,z);
    if(inside)out.push(inside);
    else if(!r.plan){
      const approach=door.closed ? byDoor&&z>=door.z+.48&&z<=start.z+.54
        : Math.abs(x)<=sill&&z>=start.z-.16&&z<=door.z+.41;
      if(approach)out.push({stage:'cabin',y:w.deckY(z)});
    }
    const companion=holdStairLayer(r.plan,x,z);if(companion)out.push(companion);
    if(r.plan&&inHold(r.plan,x,z))out.push({stage:'hold',y:cargoFloor(r.plan,x,z)??r.plan.low});
    if(castle&&z>=castle.start+.04&&z<=castle.finish-.18&&Math.abs(x)<=castle.width(z)-FOOT)
      out.push({stage:'forecastle',y:castle.deckY(z)});
    if(onMainDeck(x,z)&&!solid.some(q=>hits(q,x,z)))out.push({stage:'deck',y:w.deckY(z)});
    // The cabin roof is rendered at this same level over the entire
    // stern, all the way to both gunwales; never add support outside it.
    const inPlinth=upper&&z>=rearWall-FOOT&&z<=upper.toZ+.04&&Math.abs(x)<innerWall+FOOT;
    const onSideOfStairs=upper&&Math.abs(x)>tierHalf+.27;
    if(z>=aft&&z<=lower.toZ+.08&&Math.abs(x)<=width(z)&&!inPlinth&&
       (!rampSide(upper,x,z)||onSideOfStairs))
      out.push({stage:'quarter',y:lower.top});
    if(Number.isFinite(lower.width)&&z>lower.toZ-.07&&z<=door.z-.20&&Math.abs(x)<=Math.max(0,lower.x-lower.width*.5-.20))
      out.push({stage:'quarterBridge',y:lower.top});
    if(upper&&z>=plinthAft+FOOT&&z<=upper.toZ+.035&&Math.abs(x)<=span)
      out.push({stage:'helm',y:upper.top});
    return out.filter(q=>{
      const mast=w.aftMastFoot;
      // The aft mast sits above the cabin, not inside it. Its visible
      // partner blocks the quarter landing and any elevated tread it meets.
      if(mast&&q.y>=mast.y-.02&&['quarter','quarterBridge','upperStairs','helm'].includes(q.stage)&&
        hits([-mast.r,mast.r,mast.z-mast.r,mast.z+mast.r],x,z))return false;
      if(!upper?q.stage!=='quarter':q.stage!=='helm')return true;
      // Wheel hub and binnacle occupy the raised level, not the cabin below.
      return !hits([r.helm.x-.18,r.helm.x+.18,r.helm.z-.10,r.helm.z+.11],x,z,.20) &&
             !hits([r.helm.x+.50,r.helm.x+.85,r.helm.z+.19,r.helm.z+.54],x,z,.20);
    });
  }
  // Prompts, jump checks, physics and water masks often share exact local
  // coordinates. A new hull mounts a new surface. Doors can move in place.
  // Cache the support list privately and still resolve height on each query.
  let lastX,lastZ,lastClosed,lastPassable,support;
  function at(x,z,previous){
    const doorHold=r.plan?.hold?.bulkhead,passable=doorHold&&!doorHold.closed&&doorHold.slide>=.999;
    if(!support||lastX!==x||lastZ!==z||lastClosed!==door.closed||lastPassable!==passable){
      lastPassable=passable;
      support=layers(x,z);
      lastX=x;lastZ=z;lastClosed=door.closed;
    }
    let best=null,d=Infinity;
    for(const q of support){
      const a=Number.isFinite(previous)?Math.abs(q.y-previous):Math.abs(q.y-start.y);
      if(a<d){d=a;best=q;}
    }
    return best&&{stage:best.stage,y:best.y};
  }
  const helm=(x,y,z)=>Math.hypot(x-r.stand.x,z-r.stand.z)<1.03&&Math.abs(y-r.stand.y)<.36;
  const api={start,helm,at,layers,propTop,route:r,lookout,castle};return api;
}

// Coordinates remain in the native walker world while moored. One affine
// projection applies scale + yaw + visual hull lift exactly once. Ship
// replacement or a revoked berth exits this session instead of reusing it.
export function stationaryGunners(seats,lookout,half){
  const base=lookout?.path?.[0];
  if(!base)return [];
  // Compact hulls have narrower aisles beside these stations. Keep the
  // inner lookout approach open while blocking the gunner's body.
  const radius=clamp(.31+.25*((half?.(base.z)??3)-2.2),.31,.46);
  const stations=(seats||[]).filter(c=>!c?.lower&&c?.info?.[0]===0&&c.o?.length===3&&c.o.every(Number.isFinite));
  return [-1,1].flatMap(side=>{
    let best=null, nearest=Infinity;
    for(const {o} of stations)if(o[0]*side>0){
      const gap=Math.hypot(o[0]-base.x,o[2]-base.z);
      if(gap<nearest){nearest=gap;best=o;}
    }
    return best?[[...best,radius]]:[];
  });
}
export function crewStationBlocks(gunners,x,y,z,px,pz){
  if(!Number.isFinite(px)||!Number.isFinite(pz))return false;
  return gunners.some(([cx,cy,cz,r=.46])=>{
    // Visible gunner's root in the actual ship frame (same position for the
    // instanced near model and baked crew). Don't block another hull tier.
    if(y<cy-.50||y>cy+1.30)return false;
    const d=(x-cx)**2+(z-cz)**2, from=(px-cx)**2+(pz-cz)**2;
    // An avatar loaded inside the capsule can always step out.
    return d<r*r&&d<from-1e-7;
  });
}

// Actual world-sized torso contacts, not the captain's wide hat, cloak,
// cutlass or musket. Sweep the step to prevent a diagonal tunnel. Escape
// a pre-existing overlap (moving sailor/boarding spawn) by reducing total
// overlap; never let that escape enter an additional body.
export function crewBodyBlocks(contacts,x,y,z,px,pz,sx=1,sy=1,sz=1){
  if(![x,y,z,px,pz].every(Number.isFinite)||(x===px&&z===pz))return false;
  let initial=0,ending=0;
  for(const c of contacts){
    const h=(y-c.y)*sy;
    if(h<-.50||h>1.30*c.size)continue;
    const radius=c.role===1?.18+.36*c.size:.18+.21*c.size,r2=radius*radius;
    const a=(px-c.x)*sx-c.hopX,b=(pz-c.z)*sz-c.hopZ;
    const d=(x-c.x)*sx-c.hopX,e=(z-c.z)*sz-c.hopZ;
    const prev=a*a+b*b,next=d*d+e*e;
    const vx=d-a,vz=e-b,ds=vx*vx+vz*vz;
    if(ds<1e-12)continue;
    const t=clamp(-(a*vx+b*vz)/ds,0,1),near=(a+vx*t)**2+(b+vz*t)**2;
    // A captain already touching a crew member may retreat, but not take
    // a chord through the torso merely because its far endpoint is farther.
    if(prev<r2-1e-7){if(near<prev-1e-7)return true;initial+=(radius-Math.sqrt(prev));ending+=Math.max(0,radius-Math.sqrt(next));continue;}
    if(near<r2-1e-7)return true;
  }
  return initial>0&&ending>=initial-1e-7;
}
// Stop an ordinary grounded captain crossing a visible local companion on
// open dry shore. Narrow passages, docks, water and active transitions
// retain existing egress; do not turn followers into permanent door plugs.
export function shoreCrewBlocks(world,w,contacts,x,z,px,pz){
  if(!w.active||w.ride||w.rest||w.jumpQ||w.air||w.body?.air||w.body?.jumpBuffer||
     w.swim||w.body?.swim||w.freeSwimming||w.wade>.02||w.body?.wade>.02)return false;
  const body=c=>({x:c.x,y:c.y,z:c.z,size:1,role:1,hopX:0,hopZ:0});
  const near=contacts.filter(c=>c.p?.object?.visible&&!c.shoreDead&&!c.spectating&&!c.deckTransfer&&!c.zip&&
    !c.body?.swim&&!c.body?.air&&!c.body?.climb&&!c.body?.hop&&!(c.body?.wade>.02)&&
    !c.p.object.userData?.canoeSeat&&c.p.object.userData?.ladderStep==null&&
    Math.abs(c.y-w.y)<.55&&Math.hypot(c.x-px,c.z-pz)<1.1);
  if(!near.some(c=>crewBodyBlocks([body(c)],x,w.y,z,px,pz)))return false;
  const dockAt=(x,z,y)=>{const h=world.deckAt?.crewDockAt?.(x,z);return Number.isFinite(h)&&Math.abs(h-y)<.45&&world.water?.(x,z)==null;};
  const dockPath=dockAt(px,pz,w.y)&&dockAt(x,z,w.y);
  const dry=(x,z,y)=>Number.isFinite(x+z+y)&&(dockPath?dockAt(x,z,y):world.deckAt?.(x,z)==null&&world.water?.(x,z)==null&&Math.abs(world.ground(x,z)-y)<.45);
  if(!dry(px,pz,w.y)||!dry(x,z,w.y))return false;
  const open=c=>{
    if(!dry(c.x,c.z,c.y))return false;
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,u=c.x+1.05*Math.cos(a),v=c.z+1.05*Math.sin(a);
      if(!dry(u,v,c.y)||world.blocked(u,v,c.x,c.z))return false;
    }
    return true;
  };
  return crewBodyBlocks(near.filter(open).map(body),x,w.y,z,px,pz);
}
// Three local slots use the ship's existing walk layers, not another
// physics world or copied rig. Positions remain in the fixed deck frame;
// the draw follows the live hull. The captain and crew yield both ways.
export function createDeckEscort(D,initial,contacts,clock){
  const S=D.surface,F=D.frame,sx=F.scale,sy=F.scaleY??sx,sz=F.scaleZ??sx;
  const allowed=new Set(['deck','stairs','quarter','quarterBridge','upperStairs','helm','forecastle','plank']);
  const actors=initial.map(p=>({x:p.x,y:p.y,z:p.z,yaw:p.yaw,speed:0,seat:p.seat,size:p.size??1}));
  // Use the same clock and per-seat lanes as the helm, native crew and
  // distant batch. Only the actual trip ashore uses the route finder.
  const lane={},straight=[0],detours=[0,.55,-.55,1.1,-1.1,1.57,-1.57],trail=[],back=[1.45,2.55,3.65];
  let elapsed=0;
  let lead=null,fixed=[];
  const valid=(x,z,y)=>{const q=S.deck.at(x,z,y);return q&&allowed.has(q.stage)&&Math.abs(q.y-y)*sy<.53?q:null;};
  function point(W){const [x,z]=S.local(W.x,W.z),y=(W.y-F.y)/sy;return {x,y,z,yaw:W.yaw-F.yaw};}
  function gap(a,b){return Math.hypot((a.x-b.x)*sx,(a.z-b.z)*sz);}
  function goal(i,L){
    let p=L,remain=back[i];
    for(const q of trail){const d=gap(p,q);if(d>=remain&&d>1e-6){const t=remain/d;return {x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t,z:p.z+(q.z-p.z)*t};}
      remain-=d;p=q;}
    // Short paths on the weather deck must not send all three actors
    // to the same oldest crumb. Preserve the remaining trail distance,
    // validate the authored surface, and try a distinct lateral slot.
    // Narrow deck transitions and gangplank lanes retain their old goals.
    if(L.stage!=='deck'){
      if(trail.length<2)return {x:L.x-Math.sin(L.yaw)*back[i]/sx,y:L.y,z:L.z-Math.cos(L.yaw)*back[i]/sz};
      return p;
    }
    const yaw=p.yaw??L.yaw;
    const x=p.x-Math.sin(yaw)*remain/sx,z=p.z-Math.cos(yaw)*remain/sz;
    for(const lateral of [0,(i===1?1:-1)*.65,(i===1?-1:1)*.65]){
      const u=x+Math.cos(yaw)*lateral/sx,v=z-Math.sin(yaw)*lateral/sz,q=valid(u,v,p.y);
      if(q&&!crewBodyBlocks(fixed,u,q.y,v,u+.25/sx,v,sx,sy,sz))return {x:u,y:q.y,z:v};
    }
    return actors[i];
  }
  function blocked(a,x,z,y,L,others,patrol=false){
    const q=valid(x,z,y);if(!q||(patrol&&q.stage!=='deck'))return null;
    // Test the sweep against all occupied stations; roamers use the actual
    // dynamic poses, never the old shader lane or a duplicate capsule.
    if(crewBodyBlocks(fixed,x,q.y,z,a.x,a.z,sx,sy,sz))return null;
    for(const b of others){if(b===a||b.departed||Math.abs((q.y-b.y)*sy)>1.12)continue;
      const r=b===L ? (patrol?.62:.58) : patrol ? .76 : L?.stage==='deck' ? .70 : .51;
      const dx=(a.x-b.x)*sx,dz=(a.z-b.z)*sz,vx=(x-a.x)*sx,vz=(z-a.z)*sz;
      const old=dx*dx+dz*dz,next=(dx+vx)**2+(dz+vz)**2,r2=r*r;
      const den=vx*vx+vz*vz,t=den?clamp(-(dx*vx+dz*vz)/den,0,1):0,near=(dx+vx*t)**2+(dz+vz*t)**2;
      // The same monotonic overlap escape applies to roaming crew.
      if(old<r2){if(next<=old+1e-7||near<old-1e-7)return null;continue;}
      if(near<r2-1e-7)return null;
    }
    return q;
  }
  // On board, a captain is just another occupied space. Walk the full
  // length of the assigned clear lane even when the captain stops, goes
  // below, climbs, or looks through the scope. Keep the current position
  // when squeezed, then ease back to the shared route without teleporting.
  function patrolLane(a,L,others,t,dt){
    const {o,info}=a.seat;
    deckPatrolMotion(lane,t,info[2],info[3],o[2]);
    const x0=a.x,z0=a.z;
    let dx=(o[0]-x0)*sx,dz=(lane.z-z0)*sz;
    const across=L?(o[0]-L.x)*sx:Infinity,along=L?Math.abs(z0-L.z)*sz:Infinity;
    const near=along<1.35&&Math.abs(across)<.88&&Math.abs(a.y-L.y)*sy<1.12;
    if(near){
      // Measure from the lane, not the moving actor. Otherwise the step
      // aside itself removes the obstruction and the next step undoes it.
      const side=Math.sign(across)||Math.sign(x0-L.x)||Math.sign(o[0])||1;
      const blend=treadEase((1.35-along)/.8);
      dx+=side*(.88-Math.abs(across))*blend;
    }
    const d=Math.hypot(dx,dz),h=Math.min(d,dt*1.85);
    if(h>1e-6){
      const dir=Math.atan2(dx,dz);
      // Stay on the assigned line unless yielding or returning to it.
      // Test the actual support and swept body contacts for every step.
      for(const off of near?detours:straight){
        const x=x0+Math.sin(dir+off)*h/sx,z=z0+Math.cos(dir+off)*h/sz;
        if(Math.abs(x-o[0])*sx>.92)continue;
        const q=blocked(a,x,z,a.y,L,others,true);
        if(q){a.x=x;a.z=z;a.y=q.y;break;}
      }
      // A sidestep around a gun may leave a corner between the walker
      // and its moving target. Rejoin the clear lane sideways first.
      if(!near&&a.x===x0&&a.z===z0&&Math.abs(dx)>.001){
        const x=x0+clamp(dx,-h,h)/sx;
        const q=blocked(a,x,z0,a.y,L,others,true);
        if(q){a.x=x;a.y=q.y;}
      }
    }
    const vx=(a.x-x0)*sx,vz=(a.z-z0)*sz;
    a.speed=Math.hypot(vx,vz)/Math.max(.001,dt);
    // The shared curve turns in place at each end. During a detour face
    // the direction of travel without snapping the body to the captain.
    const face=(near||d>.15)&&a.speed>.12?Math.atan2(vx,vz):lane.yaw;
    const yaw=face-a.yaw;
    a.yaw+=clamp(Math.atan2(Math.sin(yaw),Math.cos(yaw)),-9*dt,9*dt);
  }
  function stairAim(a,g){
    if(Math.abs((a.y-g.y)*sy)<.52)return g;
    const r=S.deck.route,lower=r.lower,upper=r.upper;
    const f=upper&&Math.max(a.y,g.y)>lower.top+.22?upper:lower;
    if(!f)return g;
    const up=g.y>a.y,sign=f===lower?(a.x<0?-1:1):1,x=f.x*sign;
    const q=S.deck.at(a.x,a.z,a.y);
    const on=q?.stage==='stairs'||q?.stage==='upperStairs';
    return {x,y:g.y,z:up?(on?f.toZ-.13:f.fromZ+.14):(on?f.fromZ+.15:f.toZ-.12)};
  }
  // A patrol lane can be separated from the departure point by a row of guns.
  // Search only after local steering fails, at a strictly bounded number
  // of expansions per update. No scene traversal, raycasts or eager navmesh.
  function beginSearch(a,target){
    const start={x:a.x,y:a.y,z:a.z,ix:0,iz:0,g:0,parent:null},heap=[],best=new Map();
    start.f=gap(start,target);heap.push(start);
    const key=n=>n.ix+','+n.iz+','+Math.round(n.y*10);
    best.set(key(start),0);
    return {target:{...target},start,heap,best,key,expanded:0,path:null,failed:false};
  }
  function heapPush(h,n){let i=h.length;h.push(n);while(i){const p=(i-1)>>1;if(h[p].f<=n.f)break;h[i]=h[p];i=p;}h[i]=n;}
  function heapPop(h){const o=h[0],n=h.pop();if(h.length){let i=0;while(2*i+1<h.length){let p=2*i+1;if(p+1<h.length&&h[p+1].f<h[p].f)p++;if(h[p].f>=n.f)break;h[i]=h[p];i=p;}h[i]=n;}return o;}
  function searchStep(n,max=42){
    const d=.25;
    while(n.heap.length&&max--&&n.expanded++<5200){
      const a=heapPop(n.heap);if(a.g>n.best.get(n.key(a))+1e-8)continue;
      if(gap(a,n.target)<.42&&Math.abs((a.y-n.target.y)*sy)<.46){
        const path=[];for(let p=a;p.parent;p=p.parent)path.push(p);
        n.path=path.reverse();return;
      }
      for(const [ix,iz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
        const x=a.x+ix*d/sx,z=a.z+iz*d/sz,q=valid(x,z,a.y);
        if(!q||crewBodyBlocks(fixed,x,q.y,z,a.x,a.z,sx,sy,sz))continue;
        // The half-cell must be walkable too, including diagonal cannon corners.
        if(!valid((x+a.x)*.5,(z+a.z)*.5,a.y))continue;
        const b={x,y:q.y,z,ix:a.ix+ix,iz:a.iz+iz,g:a.g+Math.hypot(ix,iz)*d,parent:a};
        const key=n.key(b);if((n.best.get(key)??Infinity)<=b.g)continue;
        n.best.set(key,b.g);b.f=b.g+gap(b,n.target)+Math.abs((b.y-n.target.y)*sy)*.8;
        heapPush(n.heap,b);
      }
    }
    if(!n.heap.length||n.expanded>=5200)n.failed=true;
  }
  function stepOne(a,target,L,dt){
    const others=L?[...actors,L]:actors;
    let g=stairAim(a,target);
    const dist=gap(a,target)+Math.abs((a.y-target.y)*sy);
    const changed=!a.navTarget||gap(a.navTarget,target)>1.1||Math.abs((a.navTarget.y-target.y)*sy)>.45;
    if(changed){a.nav=null;a.navTarget={...target};a.bestDist=dist;a.stall=0;a.retry=0;}
    if(dist<a.bestDist-.12){a.bestDist=dist;a.stall=0;}else a.stall=(a.stall||0)+dt;
    a.retry=Math.max(0,(a.retry||0)-dt);
    // Don't run path search for a nearby idle body or while yielding.
    const yieldNow=L&&Math.abs((a.y-L.y)*sy)<1.12&&gap(a,L)<.72;
    if(!yieldNow&&dist>.55&&a.stall>.55&&!a.nav&&!a.retry)a.nav=beginSearch(a,target);
    if(a.nav&&!yieldNow){
      if(a.nav.failed){a.nav=null;a.retry=.8;a.stall=0;}
      else if(!a.nav.path){searchStep(a.nav);a.speed=0;return;}
      else{
        while(a.nav.path.length&&gap(a,a.nav.path[0])<.095&&Math.abs((a.y-a.nav.path[0].y)*sy)<.5)a.nav.path.shift();
        if(a.nav.path.length)g=a.nav.path[0];
        else{a.nav=null;a.stall=0;}
      }
    }
    // Yield laterally/backwards if the captain approaches. If there is no
    // safe retreat, hold; the captain may always move away from an overlap.
    if(L&&Math.abs((a.y-L.y)*sy)<1.12&&gap(a,L)<.72){
      let dx=(a.x-L.x)*sx,dz=(a.z-L.z)*sz,n=Math.hypot(dx,dz);
      if(n<.001){dx=Math.cos(L.yaw);dz=-Math.sin(L.yaw);n=1;}
      g={x:a.x+dx/n*.9/sx,z:a.z+dz/n*.9/sz,y:a.y};
    }
    const dx=(g.x-a.x)*sx,dz=(g.z-a.z)*sz,d=Math.hypot(dx,dz);
    const max=Math.min(d,dt*(d>3?3.8:2.25));let got=0;
    if(d>(a.nav?.path?.length ? .075 : .20)&&max>.00001){
      // Small continuous substeps prevent diagonally walking through a body
      // or a cannon. Try limited detours rather than teleporting past walls.
      const n=Math.ceil(max/.14),h=max/n,angle=Math.atan2(dx,dz);
      for(let k=0;k<n;k++){
        let moved=false;
        for(const off of [0,.45,-.45,.9,-.9,1.35,-1.35,1.8,-1.8]){
          const yaw=angle+off,x=a.x+Math.sin(yaw)*h/sx,z=a.z+Math.cos(yaw)*h/sz;
          const q=blocked(a,x,z,a.y,L,others);
          if(!q)continue;a.x=x;a.z=z;a.y=q.y;a.yaw=yaw;got+=h;moved=true;break;
        }
        if(!moved)break;
      }
    }
    a.speed=got/Math.max(.001,dt);
    if(!got&&a.nav?.path?.length){a.pathIdle=(a.pathIdle||0)+dt;if(a.pathIdle>.7){a.nav=null;a.stall=.6;a.pathIdle=0;}}
    else a.pathIdle=0;
    if(!got&&L){const aim=Math.atan2((L.x-a.x)*sx,(L.z-a.z)*sz),v=aim-a.yaw;a.yaw+=Math.atan2(Math.sin(v),Math.cos(v))*Math.min(1,dt*5);}
  }
  function step(W,dt){
    dt=clamp(dt,0,.08);
    const L=W&&!W.swim&&!W.body?.swim?point(W):null;
    let walking=false;
    if(L&&!W.ride&&!W.rest&&!W.air&&!W.body?.air){
      const q=valid(L.x,L.z,L.y);
      if(q){
        L.y=q.y;L.stage=q.stage;walking=true;
        if(!lead||gap(L,trail[0]||L)>.35){trail.unshift({...L});if(trail.length>80)trail.pop();}
        lead=L;
      }
    }
    fixed=contacts().filter(c=>c.role!==1);
    const others=L?[...actors,L]:actors;
    elapsed=clock?.value??(elapsed+dt);
    for(let i=0;i<actors.length;i++){
      const a=actors[i],q=valid(a.x,a.z,a.y),o=a.seat.o;
      // A real actor that remains on a plank or another supported deck
      // stage must not be pinned there by the weather-deck patrol filter.
      // Preserve the proven narrow egress follower path when captain and
      // companions are on that runway, otherwise walk back to the lane.
      if(walking&&L.stage==='plank'&&q?.stage==='plank'){
        stepOne(a,goal(i,L),L,dt);
      }else if(q?.stage!=='deck'||Math.abs(a.x-o[0])*sx>.92){
        deckPatrolMotion(lane,elapsed,a.seat.info[2],a.seat.info[3],o[2]);
        const target={x:o[0],y:o[1],z:lane.z};
        stepOne(a,target,L,dt);
      }else patrolLane(a,L,others,elapsed,dt);
    }
    return actors;
  }
  function stepTo(i,target,dt){fixed=contacts().filter(c=>c.role!==1);const a=actors[i];stepOne(a,target,null,Math.min(.08,dt));return a;}
  return {actors,step,stepTo,point,gap,get lead(){return lead;}};
}

export function mountDeckSurface(meta,frame,w,seats,contacts){
  const deck=deckSurfaces(meta);if(!deck)return null;
  const s=frame.scale??1, sy=frame.scaleY??s, sz=frame.scaleZ??s;
  if(![s,sy,sz].every(k=>Number.isFinite(k)&&k>0)||![frame.x,frame.y,frame.z,frame.yaw].every(Number.isFinite))return null;
  const c=Math.cos(frame.yaw),sn=Math.sin(frame.yaw),gunners=stationaryGunners(seats,deck.lookout,meta.walkInfo.half);
  // Stable yaw-only collision space under way: retain each rendered axis
  // scale, while pitch, roll and heave still belong to the draw transform.
  const local=s===sz
    ?(x,z)=>{const a=(x-frame.x)/s,b=(z-frame.z)/s;return [a*c-b*sn,a*sn+b*c];}
    :(x,z)=>{const a=x-frame.x,b=z-frame.z;return [(a*c-b*sn)/s,(a*sn+b*c)/sz];};
  const global=s===sz
    ?(x,y,z)=>[frame.x+s*(x*c+z*sn),frame.y+y*sy,frame.z+s*(-x*sn+z*c)]
    :(x,y,z)=>[frame.x+x*s*c+z*sz*sn,frame.y+y*sy,frame.z-x*s*sn+z*sz*c];
  let layer=null, jumpFloor=null, quarterDrop=null;
  // The forward cabin roof ends at the brass rail. Its ordinary walking
  // inset and the closed door's opposite inset are not a mid-air wall.
  // The narrow centre has a real roof then a real lower plank, but no
  // post/lamp. The fixed rail rises .87m above the authored roof.
  function freezeJump(y){
    jumpFloor=y;
    if(y==null){
      if(quarterDrop&&w()?.body?.y<quarterDrop.top-.45*sy)quarterDrop.settled=true;
      else quarterDrop=null;
      return;
    }
    quarterDrop=null;
    const actor=w(),r=deck.route,z0=r.door.z;
    if(!actor||!r.plan)return;
    const [a,b]=local(actor.x,actor.z),q=deck.at(a,b,(y-frame.y)/sy);
    if(q?.stage==='quarterBridge'&&Math.abs(a)<=.30&&b>=z0-.67&&b<=z0-.19&&
       deck.layers(a,z0+.52).some(f=>f.stage==='deck'))
      quarterDrop={z:z0,top:frame.y+r.lower.top*sy,settled:false};
  }
  function quarterContact(x,z){
    if(!quarterDrop)return null;
    const actor=w(),[a,b]=local(x,z),{z:z0,top,settled}=quarterDrop,d=b-z0;
    if(Math.abs(a)>.30||d<-.22||d>=.48||
       !deck.layers(a,z0+.52).some(f=>f.stage==='deck'))return null;
    if(settled){
      const [u,v]=local(actor.x,actor.z);
      // A landing inside the narrow door approach may walk out normally;
      // ordinary approaches still use the original door/wall capsule.
      if(Math.abs(u)>.30||v<z0+ROOF_FORWARD_LIP||v>=z0+.48){quarterDrop=null;return null;}
      if(d<ROOF_FORWARD_LIP)return null;
    }else if(!actor?.body?.air&&actor?.body?.y>=top-.08*sy)return null;
    return {y:d<ROOF_FORWARD_LIP?top:frame.y+meta.walkInfo.deckY(b)*sy,d,top,settled};
  }
  function sample(x,z){
    const [a,b]=local(x,z), actor=w(), plan=deck.route.plan;
    const F=holdFlightNear(plan?.hold?.stairs,a,b)?plan.hold.stairs:plan?.stair;
    let yy=jumpFloor??layer??actor?.y;
    // The walker eases the drawn feet between treads; at ordinary walking
    // pace that offset can put the visual Y nearer the floor above, or more
    // than STEP from a perfectly valid next tread. On this compact flight,
    // resolve from the last grounded surface, not that cosmetic easing.
    const last=actor?.body?.last;
    if(jumpFloor==null&&!actor?.body?.air&&F&&Number.isFinite(last)&&Number.isFinite(yy)&&
       Math.abs(last-yy)<.60*sy&&holdFlightNear(F,a,b))yy=last;
    const ref=Number.isFinite(yy)?(yy-frame.y)/sy:deck.start.y;
    return {candidate:deck.at(a,b,ref),ref};
  }
  function jumpLanding(x,z){
    const body=w()?.body;
    // Keep lower support after impact for any remaining physics substeps.
    if(jumpFloor===null||!Number.isFinite(body?.y)||(!body.air&&body.y>=jumpFloor-.08*sy))return undefined;
    const [a,b]=local(x,z),feet=(body.y-frame.y)/sy;
    // Only authored exterior support counts. Do not jump through a roof,
    // into an interior/hold, outside the hull, or into a cannon's solid lane.
    let q=null;
    for(const f of deck.layers(a,b))if(OPEN_JUMP_DECK.has(f.stage)&&(!q||f.y>q.y))q=f;
    return q&&q.y<=feet+.075?q:null;
  }
  const ground=(x,z)=>{
    const drop=quarterContact(x,z);
    if(drop)return drop.y;
    const landing=jumpLanding(x,z);
    if(landing)return frame.y+landing.y*sy;
    const {candidate,ref}=sample(x,z);
    if(candidate&&Math.abs(candidate.y-ref)<STEP)return frame.y+candidate.y*sy;
    // A fast climb can leave animated feet more than STEP below their
    // own tread. Keep that same authored floor until the normal step
    // easing catches up; never change sideways or forward blockers.
    const body=w()?.body,last=body?.last;
    if(jumpFloor===null&&!body?.air&&Number.isFinite(last)){
      const prev=(last-frame.y)/sy,lag=prev-ref,r=deck.route;
      if(lag>=STEP&&lag<.86){
        const [a,b]=local(x,z);
        if(b>r.sternZ&&b<r.lower.fromZ+.40){
          const q=deck.at(a,b,prev);
          const apron=q?.stage==='helm'?r.upper:q?.stage==='quarter'?r.lower:null;
          if(q&&Math.abs(q.y-prev)<.003&&
             (q.stage==='stairs'||q.stage==='upperStairs'||apron&&Math.abs(b-apron.toZ)<.30&&Math.abs(q.y-apron.top)<.003))
            return frame.y+q.y*sy;
        }
      }
    }
    return frame.y+ref*sy;
  };
  // The visible companionway has solid treads, not a ramp. Only cancel
  // foot-height easing on those treads and the real transitions off them.
  function stairContact(x,z,floor){
    if(jumpFloor!==null)return false;
    const [a,b]=local(x,z),p=deck.route.plan,L=p?.hold?.stairs;
    const F=holdFlightNear(L,a,b,0,.18,.18)?L:p?.stair;
    const fc=holdFlightCoords(F,a,b);if(!fc||!holdFlightNear(F,a,b,-.075,.18,.18))return false;
    const q=deck.at(a,b,(floor-frame.y)/sy);
    if(!q||Math.abs(frame.y+q.y*sy-floor)>.002)return false;
    return q.stage==='holdStairs'||
      (q.stage===(F===L?'deck':'room')&&fc.a<=0&&Math.abs(q.y-F.top)<.04)||
      (q.stage==='hold'&&fc.a>=fc.run&&Math.abs(q.y-F.low)<.01);
  }
  // Keep the original step easing, but distinguish a real descending
  // aft riser from a cliff. The displayed/body Y can lag behind a stair's
  // actual grounded floor at 60 Hz; that lag is not a ledge.
  function stairContinuity(x,z,floor){
    const actor=w(),last=actor?.body?.last,drop=last-floor;
    if(jumpFloor!==null||actor?.body?.air||!Number.isFinite(drop)||drop<-.002)return false;
    const [a,b]=local(x,z),q=deck.at(a,b,(floor-frame.y)/sy);
    if(!q||Math.abs(frame.y+q.y*sy-floor)>.002)return false;
    for(const [f,stage,apron] of [[deck.route.lower,'stairs','deck'],[deck.route.upper,'upperStairs','quarter']]){
      if(!f?.count||drop>f.riser*sy+.035||b<f.toZ-.10||b>f.fromZ+.22)continue;
      const lx=stage==='stairs'?Math.abs(a):a;
      const [min,max]=f.stairBounds?.(b)??[f.x-f.width*.5,f.x+f.width*.5];
      if(lx<min+.18||lx>max-.18)continue;
      if(q.stage===stage||q.stage===apron&&b>=f.fromZ-.03&&Math.abs(q.y-f.y)<.05)return true;
    }
    return false;
  }
  // The walker eases step elevation for movement. Render the local captain
  // on the actual stern treads instead, easing tightly across each nosing
  // and handing back on the real adjoining apron. No collision uses this.
  const aftFlights=[deck.route.lower,deck.route.upper];
  function aftTreadDrawY(x,z){
    const actor=w(),body=actor?.body;
    if(jumpFloor!==null||!actor||actor.eyeView||actor.air||actor.ride||actor.rest||
       actor.down||actor.pose||body?.air||body?.swim||!Number.isFinite(body?.last)||
       !Number.isFinite(body.y)||!Number.isFinite(actor.speed)||actor.speed<.04)return null;
    const lag=Math.abs(body.last-body.y)/sy;
    if(lag<.018)return null; // planted feet, including the first frame after a jump
    const r=deck.route,[a,b]=local(x,z);
    for(const f of aftFlights){
      if(!f?.count||b<f.toZ-.42||b>f.fromZ+.42)continue;
      const lx=f===r.lower?Math.abs(a):a;
      const [min,max]=f.stairBounds?.(b)??[f.x-f.width*.5,f.x+f.width*.5];
      const side=Math.min(lx-min-.18,max-.18-lx);
      if(side<=0)continue;
      const q=deck.at(a,b,(body.last-frame.y)/sy);
      if(!q||Math.abs(frame.y+q.y*sy-body.last)>.003)continue;
      const stair=f===r.lower?'stairs':'upperStairs';
      const apron=b<f.toZ?(f===r.lower?'quarter':'helm'):(f===r.lower?'deck':'quarter');
      const edge=Math.max(f.toZ-b,b-f.fromZ,0);
      if(q.stage!==stair&&!(edge>0&&q.stage===apron))continue;
      const weight=(1-treadEase((edge-.07)/.35))*treadEase((actor.speed-.04)/.42)*treadEase(side/.14)*treadEase((lag-.018)/.047);
      let height=body.last;
      if(q.stage===stair){
        // Timber boards extend three millimetres past their nominal riser.
        const step=(f.fromZ-b+.003)/f.tread, edgeIndex=Math.round(step);
        const level=clamp(edgeIndex+treadEase((step-edgeIndex+.24)/.48),0,f.count);
        height=frame.y+(f.y+level*f.riser)*sy;
      }
      return body.y+clamp(height-body.y,-.50*sy,.50*sy)*weight;
    }
    return null;
  }
  const crewBlocked=(x,z,px,pz,feet=w()?.body?.y??w()?.y)=>{
    if((!contacts&&!gunners.length)||!Number.isFinite(px)||!Number.isFinite(pz))return false;
    const [a,b]=local(x,z),[pa,pb]=local(px,pz),ref=feet-frame.y;
    return Number.isFinite(ref)&&(contacts?crewBodyBlocks(contacts(),a,ref/sy,b,pa,pb,s,sy,sz):crewStationBlocks(gunners,a,ref/sy,b,pa,pb));
  };
  const blocked=(x,z,px,pz)=>{
    const drop=quarterContact(x,z);
    if(drop){
      const prior=local(px,pz)[1]-quarterDrop.z;
      const d=drop.d;
      const rail=Number.isFinite(prior)
        ? (d>=ROOF_RAIL_BACK&&d>prior&&prior<ROOF_RAIL_FRONT)||(d<ROOF_RAIL_FRONT&&prior>=ROOF_RAIL_FRONT)
        : d>=ROOF_RAIL_BACK&&d<ROOF_RAIL_FRONT;
      if(!drop.settled&&rail&&w().body.y<drop.top+ROOF_RAIL_CLEAR*sy)return true;
      return crewBlocked(x,z,px,pz);
    }
    const landing=jumpLanding(x,z);
    if(landing!==undefined)return !landing||crewBlocked(x,z,px,pz);
    const {candidate,ref}=sample(x,z);
    // No synthetic rails around the room stairs. A real change in level
    // still obeys the same maximum step height as the rest of the ship.
    return !candidate||Math.abs(candidate.y-ref)>STEP||crewBlocked(x,z,px,pz);
  };
  function camClamp(out,hx,hy,hz){
    if(!w())return;
    const [a,b]=local(hx,hz),current=deck.at(a,b,(w().y-frame.y)/sy);
    if(!current)return;
    const route=deck.route,p=route.plan,upper=route.upper;
    const flight=p?.hold?.stairs;
    if(current.stage==='holdStairs'&&holdFlightNear(flight,a,b,0,0,.008)){
      const t=.46/Math.max(.46,Math.hypot(out.x-hx,out.y-hy,out.z-hz));
      out.set(hx+(out.x-hx)*t,hy+(out.y-hy)*t,hz+(out.z-hz)*t);
      return;
    }
    const low=p&&current.stage==='hold',stair=p&&current.stage==='holdStairs';
    if(p&&(low||stair||current.stage==='room'||current.stage==='passage')){
      out.y=Math.min(out.y,frame.y+sy*(low?(cargoAt(p.hold,b)?.roof??p.floor)-.25:deck.route.lower.top-.42));
      out.y=Math.max(out.y,frame.y+sy*(current.y+.26));
    }
    let f=1;
    for(let i=1;i<=12;i++){
      const t=i/12,x=hx+(out.x-hx)*t,z=hz+(out.z-hz)*t,[lx,lz]=local(x,z);
      const portal=deck.route.door;
      const side=Math.sign(b-portal.z)||1;
      const behindDoor=!low&&!stair&&portal.closed&&(lz-portal.z)*side<.25;
      const inside=low||stair||current.stage==='room'||current.stage==='passage';
      const bulk=low&&p.hold.bulkhead;
      const crosses=bulk&&(b-bulk.z)*(lz-bulk.z)<=0&&b!==lz;
      const throughDoor=crosses&&(bulk.closed||bulk.slide<.999||Math.abs(a+(lx-a)*(bulk.z-b)/(lz-b))>bulk.half-.04);
      const blocked=throughDoor||inside&&!deck.layers(lx,lz).some(q=>Math.abs(q.y-current.y)<.46);
      const localY=(hy+(out.y-hy)*t-frame.y)/sy;
      const clipsPlinth=(current.stage==='quarter'||current.stage==='quarterBridge')&&upper&&
        lz>=(route.plinthAft??route.sternZ)-.10&&lz<=upper.toZ&&Math.abs(lx)<route.upperWidth*.5+.04&&
        localY>=route.lower.top-.08&&localY<upper.top+.065;
      if(behindDoor&&Math.abs(lx)<1&&current.y<portal.y+.55||blocked||clipsPlinth){
        f=Math.max(.045,(i-1)/12);break;
      }
    }
    out.set(hx+(out.x-hx)*f,hy+(out.y-hy)*f,hz+(out.z-hz)*f);
  }
  let lookoutBottomLatch=false;
  function lookoutNear(w){
    const L=deck.lookout;if(!L||!w||w.ride||w.body.air||w.body.swim)return null;
    const [x,z]=local(w.x,w.z), y=(w.y-frame.y)/sy;
    const dist=p=>Math.hypot(x-p.x,z-p.z);
    // Arrival with Forward still held must not immediately grab the ladder
    // again. Re-arm when the player lets go/reverses or walks clear of its foot.
    if(lookoutBottomLatch&&(ladderAxis(w)<=.12||dist(L.path[0])>.97))lookoutBottomLatch=false;
    if(!lookoutBottomLatch&&Math.abs(y-L.floor)<.42&&dist(L.path[0])<.84)return 'lookoutUp';
    if(Math.abs(y-L.top)<.38){
      if(L.scope&&dist(L.station)<.64)return 'spyglass';
      if(dist(L.path[2])<.62)return 'lookoutDown';
    }
    return null;
  }
  function lookoutCanMount(w,down){
    if(lookoutNear(w)!==(down?'lookoutDown':'lookoutUp')||
      w.jumpQ||w.air||w.slide||w.crouch||w.body?.jumpBuffer>0)return false;
    // Full stick is also a normal movement input on touch/controllers;
    // the walker's >.88 sprint threshold must not require half-stick skill
    // at a ladder. At the crown, deliberately look down into the opening
    // and approach it straight. A level/upward sprint still never mounts.
    const j=w.joy, axis=ladderAxis(w), look=ladderLook(w);
    const fullStick=j?.on&&Math.hypot(j.x||0,j.y||0)>.88&&
      axis>.22&&Math.abs(j.x||0)<=axis*.45;
    if(!(fullStick&&(!down||look<0))&&!forwardLadderWalk(w,true))return false;
    if(down&&look>0)return false;
    const L=deck.lookout, gate=L.path[down?2:0], rail=L.path[1];
    const [lx,lz]=local(w.x,w.z), motion=moveDir(w);
    if(!motion)return false;
    if(!down){
      // The visible rung plane faces aft. Only its close, centred approach
      // can grab, and only when movement crosses it nearly straight.
      const [nx,nz]=local(w.x+motion[0]*s,w.z+motion[1]*s);
      const dx=nx-lx,dz=nz-lz;
      return Math.abs(lx-gate.x)<=.40&&lz>=gate.z-.46&&lz<=gate.z+.23&&
        dz>.76&&Math.abs((lx-gate.x)+dx*(L.rungZ-lz)/dz)<=.39;
    }
    const [x,,z]=global(rail.x,gate.y,L.rungZ);
    // Only take over when the player walks forward toward the actual gap.
    // The viewing station, a sideways pass and standing near the lip are safe.
    if(Math.abs(lx-rail.x)>L.opening*.5-.12||Math.abs(lz-gate.z)>.39)return false;
    const d=Math.hypot(x-w.x,z-w.z);
    // A full-stick descent is stricter than walking: commit to the
    // opening, not a diagonal sprint grazing its edge.
    return d>.08*s&&d<=.86*s&&((x-w.x)*motion[0]+(z-w.z)*motion[1])/d>(fullStick ? .84 : .66);
  }

  function lookoutRide(w,object,down,controlled=false){
    const L=deck.lookout;
    if(!L||!w||w.ride||w.body.air||w.body.swim||lookoutNear(w)!==(down?'lookoutDown':'lookoutUp'))return false;
    const [lx,lz]=local(w.x,w.z), ly=(w.y-frame.y)/sy;
    // Retain the surveyed ladder endpoints and reversible path on every
    // hull scale; the new rung animation follows that path rather than
    // relocating the deck landing or introducing a clipping offset.
    const [a,b,c0,d]=L.path;
    const route=down?[{x:lx,y:ly,z:lz},c0,b,a]:[{x:lx,y:ly,z:lz},a,b,c0,d];
    const verticalStart=down?2:1;
    const durations=route.slice(1).map((p,i)=>i===verticalStart?clamp((L.top-L.floor)/1.8,1.25,11):Math.max(.16,Math.hypot(p.x-route[i].x,p.z-route[i].z)/2.3));
    const T=durations.reduce((a,b)=>a+b,0);
    const shaft=durations.slice(0,verticalStart).reduce((a,b)=>a+b,0);
    const progressDir=down?-1:1, drive=ladderDrive({direction:progressDir,forward:progressDir,trackedDirection:progressDir});
    const prior=object.userData.swimK;let owned=null,t=0,direction=1;
    const clean=()=>{
      if(owned!==null&&object.userData.swimK===owned){
        if(prior===undefined)delete object.userData.swimK;
        else object.userData.swimK=prior;
      }
      delete object.userData.ladderStep;delete object.userData.ladderSpacing;delete object.userData.ladderOver;
      owned=null;w.ridePose=null;w.pose='idle';
    };
    w.jumpQ=false;w.speed=0;w.zipVx=w.zipVz=null;
    // Looking down at the foot of the ladder in third person must not
    // strand a deliberate forward climb on its first rung. The entry
    // direction is upward until input is released/reversed or the camera
    // looks level/up; normal look-directed sliding then resumes.
    let upwardEntry=controlled&&!down&&ladderLook(w)<0;
    const ride=dt=>{
      if(upwardEntry&&(ladderAxis(w)<=.22||ladderLook(w)>=0))upwardEntry=false;
      let slide=controlled?(upwardEntry?ladderAxis(w):drive(w,t>=shaft&&t<shaft+durations[verticalStart])):direction;
      if(controlled&&t===0&&slide<0&&ladderAxis(w)>.22)slide=0;
      t=clamp(t+slide*clamp(dt,0,.10),0,T);
      let head=t,i=0;
      while(i<durations.length-1&&head>durations[i])head-=durations[i++];
      const k=clamp(head/durations[i],0,1), n=route[i], p=route[i+1];
      const lip=i===verticalStart+(down?-1:1);
      if(i===verticalStart||lip){
        // Use the same rung coordinate in either direction, including TURN BACK.
        const ud=object.userData, u=lip?1:down?1-k:k;
        const spacing=L.spacing || .32;
        ud.ladderSpacing=spacing*sy;
        ud.ladderStep=u*(L.top-L.floor)/spacing;
        ud.ladderOver=lip?(down?1-k:k):0;
        w.ridePose='ladder';
        owned=.72*u+.28*ud.ladderOver;ud.swimK=owned;
      }else if(owned!==null)clean();
      const xyz=global(n.x+(p.x-n.x)*k,n.y+(p.y-n.y)*k,n.z+(p.z-n.z)*k);
      w.x=xyz[0];w.y=xyz[1];w.z=xyz[2];
      const dx=p.x-n.x,dz=p.z-n.z;
      w.yaw=frame.yaw+(!lip&&Math.hypot(dx,dz)>.02?Math.atan2(dx,dz):0);
      w.jumpQ=false;
      if(slide===0||(slide>0?t<T:t>0))return 'active';
      if(controlled&&down&&slide>0)lookoutBottomLatch=true;
      w.ride=null;clean();return 'done';
    };
    if(controlled)ride.manualLadder=true;
    w.ride=ride;
    const cancel=()=>{if(w.ride===ride){w.ride=null;clean();}};
    cancel.reverse=()=>{if(controlled||w.ride!==ride)return false;direction=-direction;return true;};
    return cancel;
  }
  const start=global(deck.start.x,deck.start.y,deck.start.z);
  return {start,ground,stand:ground,blocked,stairContact,stairContinuity,aftTreadDrawY,crewBlocked,lookoutNear,lookoutCanMount,lookoutRide,freezeJump,
    // An enlarged Golden rail needs the same brief horizontal clearance
    // window as smaller hulls. Do not change any ordinary jump height.
    quarterJumpHeight:()=>{
      const body=w()?.body;
      return quarterDrop&&!quarterDrop.settled&&body&&!body.air&&Math.abs(body.y-quarterDrop.top)<.07*sy
        ? Math.max(FOOT_JUMP.h,1.09*sy):undefined;
    },
    water:()=>null,current:()=>null,surface:()=>null,
    layer:y=>{layer=y;},camClamp,nearHelm(){const W=w();const[x,z]=local(W.x,W.z);return deck.helm(x,(W.y-frame.y)/sy,z);},deck,local,global};
}

// Fishing uses the same physical floor as the walker. The stern roof and
// the cabin can share X/Z, so a footprint or the door's open bit is not enough.
const FISHING_DECK = new Set(['deck','quarter','quarterBridge','helm','forecastle','stairs','upperStairs','lookout']);
// Use the existing mirrored boarding aperture rather than putting furniture
// in a cannon aisle. Smaller hulls with only rope bays get a deck-edge station.
export function deckCanoeSites(meta,deck){
  const w=meta?.walkInfo,b=w?.boardingBay;
  if(!b||!deck)return [];
  const sites=[];
  for(const side of [-1,1]){
    if(b.plank){
      const p=b.plank,x=side*(p.end-.30),z=p.z,y=boardingPlankY(p,x);
      if(deck.at(x,z,y)?.stage==='plank'){sites.push({x,y,z,side});continue;}
    }
    const z=b.z,y=w.deckY(z);
    for(let inset=.24;inset<=.84;inset+=.10){
      const x=side*(w.half(z)-inset);
      if(deck.at(x,z,y)?.stage==='deck'){sites.push({x,y,z,side});break;}
    }
  }
  return sites;
}
export function nearDeckCanoeSite(D,W){
  if(!D||!W?.active||D.visit||D.scope||D.dockJump||D.deckHop||
    W.ride||W.rest||W.air||W.body?.air||W.swim||W.body?.swim||W.down)return null;
  const F=D.frame,S=D.surface,[x,z]=S.local(W.x,W.z),y=(W.y-F.y)/(F.scaleY??F.scale);
  const layer=S.deck.at(x,z,y);
  if(!layer||!['deck','plank'].includes(layer.stage))return null;
  return (D.canoeSites??=deckCanoeSites(D.mesh.userData,S.deck)).find(p=>
    Math.abs(y-p.y)<.36&&Math.hypot(x-p.x,z-p.z)<.75)||null;
}

export function isExposedFishingDeck({surface,frame}, W){
  const [x,z]=surface.local(W.x,W.z), y=(W.y-frame.y)/(frame.scaleY??frame.scale);
  const floor=surface.deck.at(x,z,y);
  return !!floor&&Math.abs(y-floor.y)<.43&&FISHING_DECK.has(floor.stage);
}

// The depth-only gunwale lid is a useful interior safeguard, but from a
// walking camera above deck it can project past the hull and hide adjacent
// ocean through the open gunports / boarding bay. Keep the vertex water cap
// (it reads the same lid's geometry even while it isn't drawn).
// The gangplank is outside the gunwale too; restoring the lid on this
// layer makes a straight strip of water disappear along the open flank.
const OPEN_DECK_WATER = new Set(['deck','quarter','quarterBridge','helm','forecastle','plank']);
export function createDeckWaterOcclusion(){
  const lids=new WeakMap();
  let active=null;
  const restore=()=>{if(active){active.visible=true;active=null;}};
  function update(D,W,enabled=true){
    if(!enabled||!D?.mesh||D.visit||D.scope||!W||W.rest||W.ride){restore();return;}
    const [x,z]=D.surface.local(W.x,W.z);
    const y=(W.y-D.frame.y)/(D.frame.scaleY??D.frame.scale);
    const stage=D.surface.deck.at(x,z,y)?.stage;
    if(!OPEN_DECK_WATER.has(stage)){restore();return;}
    let lid=lids.get(D.mesh);
    if(lid===undefined){
      lid=D.mesh.userData.capLid||null;
      if(!lid)D.mesh.traverse(o=>{if(!lid&&o.userData.waterMask&&o.geometry)lid=o;});
      lids.set(D.mesh,lid);
    }
    if(lid===active)return;
    restore();
    // Preview skins and other modes may already own this visibility.
    if(lid?.visible){active=lid;lid.visible=false;}
  }
  return {update,restore};
}
