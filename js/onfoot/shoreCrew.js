// Local shore companion life/AI only. Never feeds player PvP or receipt APIs.
import { makeMover } from './followPath.js';
export const SHORE_CREW=Object.freeze({hp:100,leash:18,acquire:12,reach:1.8,speed:4.7,swing:1.48});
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
export function createShoreCrewCombat({world,followers,player,targets,safe,enabled,canOrder=enabled}){
 const {ground,water,blocked}=world;
 const dry=(x,z)=>Number.isFinite(ground(x,z))&&water?.(x,z)==null&&world.deckAt?.(x,z)==null;
 const open=(p)=>p&&Number.isFinite(p.x+p.z)&&!safe(p.x,p.z)&&dry(p.x,p.z)&&Math.abs((p.y??ground(p.x,p.z))-ground(p.x,p.z))<.9;
 const walk=(x,z,fx,fz)=>!open({x,z})||blocked(x,z,fx,fz)||Math.abs(ground(x,z)-ground(fx,fz))>.55;
 const move=makeMover(walk,[.45,-.45,.9,-.9]);
 const state=new WeakMap(),enemyFocus=new WeakMap();
 let order="protect";
 const orderReach=()=>order==="attack"?SHORE_CREW.leash:10;
 function clear(c){if(c.shoreFight){c.shoreFight=false;c.fight=null;c.speed=0;c.shoreStrike=0;c.shoreWind=0;if(c.p?.object)c.p.object.userData.shoreCrewStrike=0;}const s=state.get(c);if(s){s.target=null;s.wind=0;}}
 function available(c){return c&&!c.shoreDead&&!c.spectating&&!c.zip&&!c.body?.swim&&!c.body?.air&&!c.p?.object?.userData?.canoeSeat&&open(c);}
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
 function hurt(c,n){return followers()?.hurtShore?.(c,n)||false;}
 function tick(dt){
  const p=player(),F=followers(),all=F?.list||[];
  if(!enabled()||!open(p)||order==='regroup'){for(const c of all)clear(c);return;}
  // Three crew, <= installed nearby hostile budgets. No new render actors.
  const pool=targets().filter(t=>open(t.actor)&&d(p,t.actor)<=orderReach());
  const assigned=new Map();
  for(const c of all){
   if(!available(c)||d(c,p)>SHORE_CREW.leash||(!c.shoreFight&&c.fight)){clear(c);continue;}
   let s=state.get(c);if(!s){s={target:null,cool:.18*(c.shoreSlot||0),scan:0,wind:0};state.set(c,s);}
   s.cool=Math.max(0,s.cool-dt);s.scan-=dt;
   let t=pool.find(t=>t.actor===s.target);
   if(!t||s.scan<=0){s.scan=.32;let score=Infinity;t=null;
    for(const q of pool){const ds=d(c,q.actor);if(ds>(order==="attack"?SHORE_CREW.acquire:9)||!sight(c,q.actor))continue;
     const cost=ds+4*(assigned.get(q.actor)||0)-(q.actor===s.target?1:0);
     if(cost<score){score=cost;t=q;}}
    if(s.target!==t?.actor){s.wind=0;c.shoreWind=0;}s.target=t?.actor||null;
   }
   if(!t){clear(c);continue;}
   assigned.set(t.actor,(assigned.get(t.actor)||0)+1);
   c.shoreFight=true;c.fight='sword';c.speed=0;
   const q=t.actor,dx=q.x-c.x,dz=q.z-c.z,span=d(q,c);c.yaw=Math.atan2(dx,dz);
   if(s.wind>0){
    s.wind=Math.max(0,s.wind-dt);c.shoreWind=s.wind;
    if(!s.wind){s.cool=SHORE_CREW.swing;
      if(span<=SHORE_CREW.reach&&sight(c,q)&&t.hit(c,12))c.shoreStrike=.31;
    }
   }else if(span>SHORE_CREW.reach){
    const step=Math.min(span-SHORE_CREW.reach,SHORE_CREW.speed*dt),x=c.x,z=c.z;
    const side=(c.shoreSlot===0?-1:c.shoreSlot===1?1:0)*Math.min(.4,Math.max(0,(span-2.2)*.13));
    move(c,dx/span*step-dz/span*step*side,dz/span*step+dx/span*step*side);c.speed=Math.min(SHORE_CREW.speed,Math.hypot(c.x-x,c.z-z)/Math.max(.001,dt));
   }else if(!s.cool&&sight(c,q)){
    // In a receipt-backed patrol the crew guards/holds a blade but
    // cannot fake a successful hit or issue a receipt as the captain.
    if(t.canStrike!==false){s.wind=.55;c.shoreWind=s.wind;}else s.cool=SHORE_CREW.swing;
   }
   if(c.shoreStrike>0){c.shoreStrike=Math.max(0,c.shoreStrike-dt);if(c.p?.object)c.p.object.userData.shoreCrewStrike=c.shoreStrike/.31;}
  }
 }
 function command(next){if(!['attack','protect','regroup'].includes(next)||!canOrder())return false;
  order=next;for(const c of followers()?.list||[])clear(c);return true;}
 return {tick,defender,hurt,command,get order(){return order;},clear:()=>{for(const c of followers()?.list||[])clear(c);}};
}
