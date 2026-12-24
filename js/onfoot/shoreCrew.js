// Local shore companion life/AI only. Never feeds player PvP or receipt APIs.
import { makeMover } from './followPath.js';
export const SHORE_CREW=Object.freeze({hp:100,leash:18,acquire:12,reach:1.8,speed:4.7,swing:1.48});
export const SHORE_MUSKET=Object.freeze({reach:18,aim:.43,reload:1.83,damage:12});
// Cosmetic V7/V9 sword sequence only. The two authored cuts share guard
// and contact timing. Alternate on the existing committed action, not on
// a render frame or target reevaluation. Stable slots start on opposite
// cuts; no gameplay RNG, authority, saved state or wire fields are used.
export function nextCrewSwing(visual,slot=0){
 const prior=visual.shoreSwingSeq??(slot&1);
 visual.shoreSwingSeq=(prior&1)+1;
}
const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function createShoreRoster({scope=()=> 'device',store,notice=()=>{}}={}){
 let key='',hp=[100,100,100];
 function load(){
  const next='pfp.shoreCrew.1.'+String(scope()||'device');
  if(next===key)return;
  key=next;hp=[100,100,100];
  try{const saved=JSON.parse(store?.getItem(key)||'null');if(Array.isArray(saved)&&saved.length===3)hp=saved.map(n=>Number.isFinite(n)?Math.max(0,Math.min(100,n)):100);}catch{}
 }
 function save(){try{store?.setItem(key,JSON.stringify(hp));}catch{}}
 function health(i){load();return hp[i]??100;}
 function hurt(i,n){load();if(!Number.isInteger(i)||i<0||i>2||!(n>0&&Number.isFinite(n))||hp[i]<=0)return false;
  hp[i]=Math.max(0,hp[i]-n);save();if(!hp[i])notice('CREWMATE DOWN · RETURN TO YOUR SHIP TO REPLENISH',2200);return true;}
 function recover(){load();const changed=hp.some(n=>n<100);if(changed){hp=[100,100,100];save();notice('CREW REPLENISHED',1500);}return changed;}
 return {health,hurt,recover};
}
export function createShoreCrewCombat({world,followers,player,targets,safe,enabled,canOrder=enabled,weapon=()=>1,shot=null}){
 const {ground,water,blocked}=world;
 const dry=(x,z)=>Number.isFinite(ground(x,z))&&water?.(x,z)==null&&world.deckAt?.(x,z)==null;
 const open=(p)=>p&&Number.isFinite(p.x+p.z)&&!safe(p.x,p.z)&&dry(p.x,p.z)&&Math.abs((p.y??ground(p.x,p.z))-ground(p.x,p.z))<.9;
 const walk=(x,z,fx,fz)=>!open({x,z})||blocked(x,z,fx,fz)||Math.abs(ground(x,z)-ground(fx,fz))>.55;
 // Local companion movement only: keep the same attack range, cadence and
 // receipt authority. Sweep real body separation as well as terrain.
 const CREW_CLEAR=.90, CAPTAIN_CLEAR=.86;
 let moving=null,bodyNear=[],captain=null;
 const collides=(x,z,fx,fz)=>{
  for(const a of bodyNear){const q=a.body;if(q===moving)continue;
   const tx=x-q.x,tz=z-q.z,from=(fx-q.x)**2+(fz-q.z)**2,to=tx*tx+tz*tz;
   if(to>=a.r*a.r||to>=from-1e-7)continue; // let an existing overlap escape
   if(Math.abs((q.y??ground(q.x,q.z))-ground(x,z))<1.20)return true;
  }
  return false;
 };
 const move=makeMover((x,z,fx,fz)=>walk(x,z,fx,fz)||collides(x,z,fx,fz)||(captain&&d({x,z},captain)>SHORE_CREW.leash&&d({x,z},captain)>=d({x:fx,z:fz},captain)),[.45,-.45,.9,-.9,1.35,-1.35]);
 function overlap(c){return bodyNear.some(({body:q,r})=>q!==c&&d(c,q)<r-.035&&Math.abs((q.y??ground(q.x,q.z))-(c.y??ground(c.x,c.z)))<1.2);}
 // A unique facing point on the same reachable circle. Shared targets
 // keep a little spread instead of three bodies rushing through each other.
 function approach(c,q,p,span,shared){
  if(!shared)return {x:q.x,z:q.z};
  const vx=q.x-p.x,vz=q.z-p.z,n=Math.hypot(vx,vz);
  if(n<.1)return {x:q.x,z:q.z};
  const angle=(c.shoreSlot===0?.78:c.shoreSlot===1?-.78:0),cs=Math.cos(angle),sn=Math.sin(angle);
  const r=SHORE_CREW.reach-.26,x=q.x-r*(vx*cs-vz*sn)/n,z=q.z-r*(vz*cs+vx*sn)/n;
  return open({x,z})?{x,z}:{x:q.x,z:q.z};
 }
 function advance(c,aim,max){
  const x=c.x,z=c.z,dx=aim.x-x,dz=aim.z-z,span=Math.hypot(dx,dz);
  if(span<.02||max<=0)return 0;
  const step=Math.min(span,max);moving=c;
  try{move(c,dx/span*step,dz/span*step);}finally{moving=null;}
  return Math.hypot(c.x-x,c.z-z);
 }
 // Bounded local route probe: sample real walkable segments, not a guessed
 // teleport. Cache a waypoint per crew for the duration of a tactical scan.
 // A corner can be rounded without seeing through it or granting damage.
 function routeClear(a,b,cap){
  const span=d(a,b);if(span<.02)return true;
  let px=a.x,pz=a.z;
  const steps=Math.ceil(span/.40);
  for(let j=1;j<=steps;j++){
   const x=a.x+(b.x-a.x)*j/steps,z=a.z+(b.z-a.z)*j/steps;
   if(d({x,z},cap)>SHORE_CREW.leash||walk(x,z,px,pz))return false;
   px=x;pz=z;
  }
  return true;
 }
 function flank(c,q,p,s,gun){
  if(now<s.routeUntil&&s.routeActor===q&&d(q,s.routeTarget)<1.5&&(!s.route||d(c,s.route)>.35))return s.route;
  s.route=null;s.routeUntil=now+.46+(c.shoreSlot||0)*.07;
  s.routeTarget={x:q.x,z:q.z};s.routeActor=q;
  const dx=q.x-c.x,dz=q.z-c.z,n=Math.hypot(dx,dz)||1;
  const sign=c.shoreSlot===1?1:-1;
  // Try a short lateral peek, then a longer corner; mirrored slots avoid
  // the entire crew exposing themselves on the same side.
  const offsets=[.9,-.9,1.7,-1.7],forwards=[.35,1.2];
  let best=null,cost=Infinity;
  for(const side of offsets)for(const forward of forwards){
   const v={x:c.x+dx/n*forward+dz/n*side*sign,z:c.z+dz/n*forward-dx/n*side*sign};
   if(!open(v)||!routeClear(c,v,p)||!sight(v,q))continue;
   if(bodyNear.some(({body:b,r})=>b!==c&&d(v,b)<r+.14))continue;
   const score=d(c,v)+.18*d(v,q)+(side<0?.25:0);
   if(score<cost){cost=score;best=v;}
  }
  s.route=best;return best;
 }
 const state=new WeakMap(),enemyFocus=new WeakMap();
 let order="protect",now=0;
 const orderReach=()=>order==="attack"?SHORE_CREW.leash:10;
 function clear(c){if(c.shoreFight){c.shoreAim=c.shoreRecoil=c.shoreReload=c.shorePitch=0;c.shoreFight=false;c.fight=null;c.speed=0;c.shoreStrike=0;c.shoreWind=0;if(c.p?.object)c.p.object.userData.shoreCrewStrike=0;}const s=state.get(c);if(s){s.target=null;s.wind=s.aim=0;s.route=null;s.routeUntil=0;}}
 function available(c){return c&&!c.deckTransfer&&(!c.warmTransfer||c.p?.object?.visible)&&!c.shoreDead&&!c.spectating&&!c.zip&&!c.body?.swim&&!c.body?.air&&!c.body?.climb&&!c.p?.object?.userData?.canoeSeat&&open(c);}
 function sight(a,b){
  const span=d(a,b);if(span<.02)return true;
  const ax=a.x,az=a.z,ay=ground(ax,az)+1.1,bx=b.x,bz=b.z,by=ground(bx,bz)+1.1;
  if(world.rayTrees?.([ax,ay,az],[(bx-ax)/span,(by-ay)/span,(bz-az)/span],.12,Math.max(.12,span-.12))!=null)return false;
  let px=ax,pz=az;
  for(let s=.4;s<span;s+=.4){const f=s/span,x=ax+(bx-ax)*f,z=az+(bz-az)*f;
   if(walk(x,z,px,pz)||ground(x,z)>ay+(by-ay)*f-.08)return false;px=x;pz=z;}
  return !walk(bx,bz,px,pz);
 }
 function list(){const p=player();return enabled()&&open(p)?(followers()?.list||[]).filter(c=>available(c)&&d(c,p)<SHORE_CREW.leash):[];}
 // Enemy chooses from real living local followers, no remote player objects.
 function defender(e,p,eligible=()=>true){
  if(!enabled()||!open(p))return p;
  const now=performance.now(),prior=enemyFocus.get(e);
  if(prior&&now<prior.until){
    if(!prior.target)return p;
    if(available(prior.target)&&eligible(prior.target)&&d(e,prior.target)<SHORE_CREW.acquire)return prior.target;
  }
  let best=p,score=d(e,p);
  for(const c of list()){if(eligible(c)&&sight(e,c)){const ds=d(e,c);if(ds<Math.min(score+.25,SHORE_CREW.acquire)){best=c;score=ds;}}}
  enemyFocus.set(e,{target:best===p?null:best,until:now+240});return best;
 }
 function hurt(c,n){const ok=followers()?.hurtShore?.(c,n)||false;const s=state.get(c);if(ok&&s){s.aim=s.wind=0;c.shoreAim=c.shoreRecoil=c.shoreWind=c.shoreStrike=0;if(c.p?.object)c.p.object.userData.shoreCrewStrike=0;c.shoreFlinch=.2;s.cool=Math.max(s.cool,.24);}return ok;}
 // A friend crossing the barrel cancels the shot. Step to a clear angle
 // during recovery, never turn a shot into a hit on another actor.
 function clearBarrel(c,q,span){
  if(span<.75)return false;
  const ux=(q.x-c.x)/span,uz=(q.z-c.z)/span;
  for(const {body:b} of bodyNear){
   if(b===c)continue;
   const x=b.x-c.x,z=b.z-c.z,t=x*ux+z*uz;
   if(t>0&&t<span&&Math.abs(x*uz-z*ux)<.62&&
     Math.abs(ground(b.x,b.z)-(ground(c.x,c.z)*(1-t/span)+ground(q.x,q.z)*t/span))<1.5)return false;
  }
  return true;
 }
 function aimGun(c,s,t,span,dt,p){
  const q=t.actor,G=SHORE_MUSKET;
  c.shoreReload=s.reload;c.shoreRecoil=Math.max(0,(c.shoreRecoil||0)-dt*5);
  const a=c.yaw=Math.atan2(q.x-c.x,q.z-c.z),ux=Math.sin(a),uz=Math.cos(a);
  const y=ground(c.x,c.z)+1.34,ty=ground(q.x,q.z)+1.06;
  c.shorePitch=-Math.atan2(ty-y,Math.max(.75,span));
  const blocked=!clearBarrel(c,q,span),tooClose=span<3.4;
  if(c.shoreFlinch||span>G.reach||blocked||s.cool>0||s.reload>0){
   s.aim=c.shoreAim=0;
   if(!c.shoreFlinch&&!c.shoreRecoil&&(tooClose||blocked||overlap(c)||span>G.reach)){
    const back=tooClose?-.97:span>G.reach?.9:0;
    const side=(c.shoreSlot%2?-1:1)*((blocked||!back) ? .92 : .25);
    c.speed=advance(c,{x:c.x+ux*back+uz*side,z:c.z+uz*back-ux*side},2.95*dt)/Math.max(.001,dt);
   }
   return;
  }
  if(!s.aim&&!sight(c,q)){
   const v=flank(c,q,p,s,true);
   if(v)c.speed=advance(c,v,SHORE_CREW.speed*.66*dt)/Math.max(.001,dt);
   else s.cool=.18;
   return;
  }
  s.aim+=dt;c.shoreAim=Math.min(1,s.aim/G.aim);
  if(s.aim<G.aim)return;
  s.aim=c.shoreAim=0;
  if(!sight(c,q)){s.cool=.18;return;}
  if(t.shoot?.(c)!==true){s.scan=0;s.cool=.18;return;}
  c.shoreRecoil=1;s.readyAt=now+G.reload;c.shoreReload=s.reload=G.reload;
  const tip=Math.min(.92,span*.55);
  shot?.(c.x+ux*tip,y+(ty-y)*tip/span,c.z+uz*tip,q.x,ty,q.z);
 }

 function tick(dt){
  const p=player(),F=followers(),all=F?.list||[];captain=p;
  now+=dt;const held=weapon(),gun=held===2;
  if(!enabled()||!open(p)||order==='regroup'||(!gun&&held!==1)){bodyNear=[];for(const c of all)clear(c);return;}
  // Three crew, <= installed nearby hostile budgets. No new render actors.
  const pool=targets().filter(t=>(!gun||typeof t.shoot==='function')&&t.actor!==p&&!all.includes(t.actor)&&!t.actor?.dead&&t.actor?.alive!==false&&!t.actor?.shoreDead&&open(t.actor)&&d(p,t.actor)<=orderReach());
  const assigned=new Map();
  bodyNear=[{body:p,r:CAPTAIN_CLEAR},...all.filter(available).map(body=>({body,r:CREW_CLEAR}))];
  for(const c of all){
   if(!available(c)||d(c,p)>SHORE_CREW.leash||(!c.shoreFight&&c.fight)){clear(c);continue;}
   let s=state.get(c);if(!s){s={target:null,cool:.18*(c.shoreSlot||0),scan:0,wind:0,aim:0,reload:0,held};state.set(c,s);}
   if(s.held!==held){clear(c);s.held=held;s.scan=0;}
   s.reload=Math.max(0,(s.readyAt||0)-now);c.shoreFlinch=Math.max(0,(c.shoreFlinch||0)-dt);
   s.cool=Math.max(0,s.cool-dt);s.scan-=dt;
   let t=pool.find(t=>t.actor===s.target);
   // Sword windup is committed to its original actor just like an aimed
   // musket. A better scan score must not re-start the arm animation.
   // If the original target becomes illegal, spend this same committed
   // swing's remaining windup + recovery instead of instantly attacking
   // another target. Resolve the actual hit with the original gates below.
   if(!gun&&s.wind>0&&(!t||d(c,t.actor)>SHORE_CREW.reach||!sight(c,t.actor)||(t.canStrike===false&&!t.intercept))){
    s.cool=Math.max(s.cool,s.wind+SHORE_CREW.swing);s.wind=c.shoreWind=0;s.scan=0;
   }
   if((!t&&s.target)||(s.scan<=0&&!(gun?s.aim:s.wind))){s.scan=.32+(c.shoreSlot||0)*.055;let score=Infinity;t=null;let occluded=null,occludedScore=Infinity;
    for(const q of pool){const ds=d(c,q.actor);if(ds>(gun?SHORE_MUSKET.reach:(order==="attack"?SHORE_CREW.acquire:9)))continue;
     const visible=sight(c,q.actor);
     // One bounded flank probe only for the current/nearest occluded foe.
     // An unreachable foe never traps a follower in combat forever.
     const cost=ds+4*(assigned.get(q.actor)||0)-(q.actor===s.target?1:0)+(visible?0:2)+(order==='protect'?.35*d(p,q.actor):0);
     if(!visible){if(cost<occludedScore){occluded=q;occludedScore=cost;}continue;}
     if(cost<score){score=cost;t=q;}}
    if(occluded&&occludedScore<score&&flank(c,occluded.actor,p,s,gun))t=occluded;
    if(t)s.visible=t!==occluded;
    if(s.target!==t?.actor){s.wind=s.aim=c.shoreWind=c.shoreAim=0;if(s.routeActor!==t?.actor){s.route=null;s.routeUntil=0;}s.lineUntil=0;}s.target=t?.actor||null;
   }
   if(!t){if(c.shoreFight)clear(c);continue;}
   assigned.set(t.actor,(assigned.get(t.actor)||0)+1);
   c.shoreFight=true;c.fight=gun?'gun':'sword';c.speed=0;
   if(gun){aimGun(c,s,t,d(c,t.actor),dt,p);continue;}
   const q=t.actor,dx=q.x-c.x,dz=q.z-c.z,span=d(q,c);c.yaw=Math.atan2(dx,dz);
   if(c.shoreFlinch){s.wind=c.shoreWind=0;continue;}
   if(s.wind>0){
    s.wind=Math.max(0,s.wind-dt);c.shoreWind=s.wind;
    if(!s.wind){s.cool=SHORE_CREW.swing;
      if(span<=SHORE_CREW.reach&&sight(c,q)){const ok=t.canStrike===false?t.intercept?.(c):t.hit(c,12);if(ok)c.shoreStrike=.31;}
    }
   }else if(span>SHORE_CREW.reach||s.visible===false){
    const shared=pool.length===1||(assigned.get(q)||0)>1;
    if(now>=(s.lineUntil||0)){s.visible=sight(c,q);s.lineUntil=now+.20;}
    const aim=s.visible?approach(c,q,p,span,shared):flank(c,q,p,s,false);
    if(!aim){clear(c);continue;}
    const traveled=advance(c,aim,Math.min(s.visible?Math.max(0,span-(SHORE_CREW.reach-.12)):d(c,aim),SHORE_CREW.speed*dt));
    c.speed=Math.min(SHORE_CREW.speed,traveled/Math.max(.001,dt));
   }else if(overlap(c)){
    // Already in reach but tangled with a companion/captain. A short
    // normal walk toward the side of the target clears only real space,
    // never a forced position or an extra hit from the movement.
    const aim=approach(c,q,p,span,true),gap=Math.hypot(aim.x-c.x,aim.z-c.z);
    if(gap>.05)c.speed=Math.min(SHORE_CREW.speed,advance(c,aim,Math.min(gap,SHORE_CREW.speed*dt*.65))/Math.max(.001,dt));
    if(!s.cool&&d(c,q)<=SHORE_CREW.reach&&sight(c,q)&&(t.canStrike!==false||t.intercept)){s.wind=.55;c.shoreDraw=.55;c.shoreWind=s.wind;nextCrewSwing(c,c.shoreSlot);}
   }else if(!s.cool&&sight(c,q)){
    // In a receipt-backed patrol the crew guards/holds a blade but
    // cannot fake a successful hit or issue a receipt as the captain.
    if(t.canStrike!==false||t.intercept){s.wind=.55;c.shoreDraw=.55;c.shoreWind=s.wind;nextCrewSwing(c,c.shoreSlot);}else s.cool=SHORE_CREW.swing;
   }
   if(c.shoreStrike>0){c.shoreStrike=Math.max(0,c.shoreStrike-dt);if(c.p?.object)c.p.object.userData.shoreCrewStrike=c.shoreStrike/.31;}
  }
 }
 function command(next){if(!['attack','protect','regroup'].includes(next)||!canOrder())return false;
  order=next;for(const c of followers()?.list||[])clear(c);return true;}
 return {tick,defender,hurt,command,get order(){return order;},clear:()=>{bodyNear=[];moving=null;for(const c of followers()?.list||[])clear(c);}};
}
