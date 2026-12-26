// Movement-only local crew orders. Routes use existing dry captain breadcrumbs
// and the same world collision/floor; no new bodies, physics ownership, combat
// action, ship boarding, teleport, inventory or network state.
const finite=p=>p&&Number.isFinite(p.x+p.y+p.z);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const dryBody=c=>finite(c)&&!c.shoreDead&&!c.spectating&&!c.deckTransfer&&!c.zip&&!c.fight&&!c.body?.air&&!c.body?.swim&&!c.body?.hop&&!c.body?.climb&&!(c.body?.wade>.10)&&!c.p?.object?.userData?.canoeSeat;
function dryPoint(world,x,z,y,px,pz,allowed){
  world.layer?.(y);
  try{
    const g=world.ground(x,z),w=world.water?.(x,z);
    if(!Number.isFinite(g)||Math.abs(g-y)>.48||Number.isFinite(w)&&w-g>.10||
       world.blocked(x,z,px,pz)||allowed?.(x,z,px,pz)===false)return null;
    return {x,y:g,z};
  }finally{world.layer?.(null);}
}
function segment(world,a,b,allowed){
  const n=Math.max(1,Math.ceil(gap(a,b)/.24));let p=a;
  for(let i=1;i<=n;i++){
    const q=dryPoint(world,a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,p.y,p.x,p.z,allowed);
    if(!q)return null;p=q;
  }
  return p;
}
// Never invent a route across a canal, prop, unsupported step or an unvisited
// corner. A nearby destination may be approached directly; otherwise use
// connected, actually recorded breadcrumbs between two verified attachments.
export function planShoreOrder(world,start,crumbs,target,allowed){
  if(!finite(start)||!target||!Number.isFinite(target.x+target.z)||gap(start,target)>62)return null;
  if(gap(start,target)<=4){const p=segment(world,start,target,allowed);if(p&&(!Number.isFinite(target.y)||Math.abs(p.y-target.y)<.52))return [p];}
  if(!Array.isArray(crumbs)||!crumbs.length)return null;
  const points=crumbs.slice(0,320).filter(q=>Array.isArray(q)&&Number.isFinite(q[0]+q[1])).map(q=>({x:q[0],z:q[1]}));
  const starts=points.map((p,i)=>({p,i,d:gap(p,start)})).filter(q=>q.d<=2.8).sort((a,b)=>a.d-b.d).slice(0,5);
  const ends=points.map((p,i)=>({p,i,d:gap(p,target)})).filter(q=>q.d<=2.8).sort((a,b)=>a.d-b.d).slice(0,5);
  const pairs=starts.flatMap(a=>ends.map(b=>({a,b,score:a.d+b.d+.04*Math.abs(a.i-b.i)}))).sort((a,b)=>a.score-b.score).slice(0,5);
  for(const {a,b} of pairs){
    let p=segment(world,start,a.p,allowed);if(!p)continue;
    const path=[p],direction=Math.sign(b.i-a.i);let length=gap(start,p),good=true;
    if(direction)for(let k=a.i+direction;;k+=direction){
      const q=segment(world,p,points[k],allowed);if(!q){good=false;break;}
      length+=gap(p,q);if(length>62){good=false;break;}path.push(q);p=q;if(k===b.i)break;
    }
    if(!good)continue;
    const end=segment(world,p,target,allowed);
    if(end&&(!Number.isFinite(target.y)||Math.abs(end.y-target.y)<.52))return [...path,end];
  }
  return null;
}
// The three existing bodies cannot cross one another or the captain. An
// overlap already present may move outward, never deeper or into a second.
function contact(c,p,others,captain){
  for(const b of others){
    if(b===c||!finite(b)||b.shoreDead||b.spectating||b.deckTransfer||b.body?.air||b.body?.swim||Math.abs(p.y-b.y)>.55)continue;
    const r=b===captain ? .78 : .90;
    const ax=c.x-b.x,az=c.z-b.z,bx=p.x-b.x,bz=p.z-b.z,dx=bx-ax,dz=bz-az,d=dx*dx+dz*dz;
    const old=ax*ax+az*az,next=bx*bx+bz*bz,t=d?Math.max(0,Math.min(1,-(ax*dx+az*dz)/d)):0,near=(ax+dx*t)**2+(az+dz*t)**2;
    if(old<r*r-1e-8?(near<old-1e-8||next<=old-1e-8):near<r*r-1e-8)return true;
  }
  return false;
}
export function createShoreOrders({world,actors,leader,crumbs,behind,allowed,onBlocked}){
  const states=new Map();
  const live=()=>actors().filter(c=>!c.shoreDead&&!c.spectating);
  function issue(mode,destination=null){
    const a=live();
    if(!a.length)return false;
    if(mode==='follow'){
      // Following a held crew far away must not invoke the old lost-crew
      // teleport. Walk a connected route first, then normal formation resumes.
      for(const c of a)if(states.has(c))states.set(c,{mode:'rejoin',path:[],retry:0});
      return true;
    }
    if(a.some(c=>!dryBody(c)))return false;
    if(mode==='hold'){
      for(const c of a)states.set(c,{mode:'hold'});
      return true;
    }
    if(mode!=='return'||!destination?.valid?.())return false;
    const {point,yaw}=destination,plans=[];
    if(!finite(point)||!Number.isFinite(yaw))return false;
    const corners=[-1.14,0,1.14];
    // Every destination is physically supported. All three paths must be
    // valid before any order is installed; a missing breadcrumb stays put.
    const along=c=>c.x*Math.sin(yaw)+c.z*Math.cos(yaw);
    const ordered=a.slice().sort((x,y)=>along(x)-along(y));
    for(let i=0;i<ordered.length;i++){
      const c=ordered[i],off=corners[i%3],target={x:point.x+Math.sin(yaw)*off,y:point.y,z:point.z+Math.cos(yaw)*off};
      const path=planShoreOrder(world,c,crumbs(),target,allowed);
      if(!path)return false;plans.push({c,path});
    }
    for(const {c,path} of plans)states.set(c,{mode:'return',path,valid:destination.valid});
    return true;
  }
  function tick(c,dt){
    const o=states.get(c);if(!o)return false;
    if(c.shoreDead||c.spectating){states.delete(c);return false;}
    if(!dryBody(c)){c.speed=0;c.followTravelSpeed=0;return true;}
    if(o.mode==='return'&&!o.valid()){o.mode='hold';o.path=[];onBlocked?.('berth');}
    if(o.mode==='rejoin'){
      const w=leader(),tr=crumbs(),q=behind?.()||tr[3]||tr[1],target=q?{x:q[0],z:q[1]}:w;
      // Rejoin only when the captain and actual behind position are close
      // on a clear dry path; until then use bounded replanning, never warp.
      if(gap(c,w)<4.2&&segment(world,c,target,allowed)){states.delete(c);return false;}
      o.retry=Math.max(0,o.retry-dt);
      if(o.retry<=0&&(!o.path?.length||!o.goal||gap(o.goal,target)>1.2||o.stuck>.35)){
        o.retry=.65;o.goal=target;o.path=planShoreOrder(world,c,tr,target,allowed)||[];
        if(!o.path.length&&!o.warned){o.warned=true;onBlocked?.('route');}
      }
    }
    while(o.path?.length&&gap(c,o.path[0])<.065)o.path.shift();
    if(!o.path?.length||o.mode==='hold'){c.speed=0;c.followTravelSpeed=0;return true;}
    const goal=o.path[0],d=gap(c,goal),yaw=Math.atan2(goal.x-c.x,goal.z-c.z);
    const speed=Math.min(4.2,d/Math.max(dt,.001)),step=Math.min(.24,speed*Math.min(dt,.06));
    const startX=c.x,startZ=c.z;
    let p=null,hasDryStep=false;
    // Stay on the route; small real dry sidesteps may yield around a mate.
    for(const turn of [0,.45,-.45,.85,-.85]){
      const x=c.x+Math.sin(yaw+turn)*step,z=c.z+Math.cos(yaw+turn)*step;
      const q=dryPoint(world,x,z,c.y,c.x,c.z,allowed);
      if(q){hasDryStep=true;if(!contact(c,q,[leader(),...live()],leader())){p=q;break;}}
    }
    if(p){c.x=p.x;c.z=p.z;const face=Math.atan2(c.x-startX,c.z-startZ),a=face-c.yaw;c.yaw+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*10);}
    c.speed=c.followTravelSpeed=Math.hypot(c.x-startX,c.z-startZ)/Math.max(dt,.001);
    o.stuck=c.speed>.1?0:(o.stuck||0)+dt;
    if(!hasDryStep&&o.stuck>1.2&&!o.warned){o.warned=true;onBlocked?.('route');}
    return true;
  }
  return {issue,tick,clear(){states.clear();},has:c=>states.has(c),mode:c=>states.get(c)?.mode??null};
}
