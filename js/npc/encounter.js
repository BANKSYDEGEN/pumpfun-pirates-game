// Neutral island pirates share collision and hit shapes with the on-foot game.
// Pilly, story contacts, crew and shopkeepers never enter this list.
import { diskShot, swordDisk } from '../raiderMotion.js';
import { makeMover } from '../onfoot/followPath.js';
import { SHORE_CREW, SHORE_MUSKET } from '../onfoot/shoreCrew.js';

export const DUEL = Object.freeze({ hp: 68, radius: .49, reach: 2.05, wind: .55,
  reload: 1.65, damage: 12, pursuit: 31, reset: 14, respawn: 60 });
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const finite = p => !!p && Number.isFinite(p.x) && Number.isFinite(p.z);
const face = (a,b) => Math.atan2(b.x-a.x,b.z-a.z);
const outside = (p,safe) => finite(p) && !safe(p.x,p.z);

export function createEncounter({world, safe, player, hurt, notice, remember, crewDefender=null, crewHurt=null}) {
  const {ground, blocked, water} = world;
  const dry = (x,z) => Number.isFinite(ground(x,z)) && water(x,z)==null && world.deckAt?.(x,z)==null;
  const eligible = p => p?.alive && !p.protected && outside(p,safe) && dry(p.x,p.z);
  const targetable = a => !!a?.ready && a.hp>0 && outside(a,safe) && dry(a.x,a.z);
  const actors = new Set();
  function clear(a,b,weapon=false) {
    const d=dist(a,b), n=Math.ceil(d/.4);
    const ay=(a.y??ground(a.x,a.z))+1.14, by=(b.y??ground(b.x,b.z))+1.14;
    if(!Number.isFinite(ay+by) || (!weapon && Math.abs(ay-by)>1.35))return false;
    if(d>.35 && world.rayTrees?.([a.x,ay,a.z],[(b.x-a.x)/d,(by-ay)/d,(b.z-a.z)/d],.1,d-.1)!=null)return false;
    let px=a.x,pz=a.z;
    for(let i=1;i<n;i++){
      const f=i/n,x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f;
      if(safe(x,z)||blocked(x,z,px,pz)||ground(x,z)>ay+(by-ay)*f-.08)return false;
      px=x;pz=z;
    }
    return true;
  }
  function spawn(def,start,end) {
    const a={id:def.id,def,x:start.x,z:start.z,start,end,yaw:face(start,end),
      hp:DUEL.hp,ready:false,mode:'roam',moving:false,goal:end,wait:0,
      wind:0,cool:0,flinch:0,anger:0,down:0,stuck:0,talking:false};
    a.y=ground(a.x,a.z);
    a.move=makeMover((x,z,px,pz)=>safe(x,z)||!dry(x,z)||blocked(x,z,px,pz)||
      Math.abs(ground(x,z)-ground(px,pz))>.52,[.54,-.54,1.05,-1.05]);
    actors.add(a);
    return a;
  }
  function disengage(a) {
    a.mode='return'; a.wind=a.anger=a.cool=a.flinch=0;
    a.goal=dist(a,a.start)<dist(a,a.end)?a.start:a.end;
    a.moving=false;a.wait=0;
  }
  function provoke(a,n,weapon) {
    const p=player();
    if(!actors.has(a)||!targetable(a)||!eligible(p)||!Number.isFinite(n)||n<=0||
       !clear(p,a,weapon==='musket'))return false;
    const first=a.anger<=0;
    a.talking=false;a.hp=Math.max(0,a.hp-n);
    a.wind=0;a.flinch=.2;a.cool=Math.max(.36,a.cool);a.wait=0;
    if(first)remember?.(a.id,'attack');
    if(!a.hp){
      a.mode='down';a.down=DUEL.respawn;a.anger=0;a.moving=false;
      notice?.(a,'down');
    }else{
      a.mode='pursue';a.anger=DUEL.reset;
      if(first)notice?.(a,'retaliate');
    }
    return true;
  }
  function crewHit(a,c,n,gun=false){
    const p=player();
    if(!actors.has(a)||!targetable(a)||!eligible(p)||!eligible({...c,alive:!c.shoreDead})||
       !a.anger||dist(c,a)>(gun?SHORE_MUSKET.reach:DUEL.reach)||!clear(c,a,gun)||!(n>0&&Number.isFinite(n)))return false;
    a.hp=Math.max(0,a.hp-n);a.wind=0;a.flinch=.2;a.cool=Math.max(.36,a.cool);a.anger=DUEL.reset;
    if(!a.hp){a.mode='down';a.down=DUEL.respawn;a.anger=0;a.moving=false;notice?.(a,'down');}
    return true;
  }
  // A provoked local resident can be fought with the same equipped weapon as
  // the rest of the shore crew. This is not a player strike or a reward receipt.
  function crewShot(a,c){
    const p=player();
    if(!c?.p||c.shoreDead||c.deckTransfer||(c.warmTransfer&&!c.p.object?.visible)||
       c.spectating||c.zip||c.body?.swim||c.body?.air||c.body?.climb||c.p.object?.userData?.canoeSeat||
       !eligible(p)||dist(c,p)>SHORE_CREW.leash||dist(c,a)<.75||
       Math.abs((c.y??ground(c.x,c.z))-ground(c.x,c.z))>=.9)return false;
    return crewHit(a,c,SHORE_MUSKET.damage,true);
  }
  const crewTargets=()=>eligible(player())?[...actors].filter(a=>targetable(a)&&a.anger>0)
    .map(a=>({actor:a,hit:(c,n)=>crewHit(a,c,n),shoot:c=>crewShot(a,c)})):[];
  function sword(p,f,s) {
    if(!eligible(player())||!outside(p,safe))return false;
    let struck=false;
    for(const a of actors){
      if(!targetable(a)||!swordDisk(a.x-p.x,a.z-p.z,f,s.reach,s.arc,DUEL.radius))continue;
      if(s.clearPath&&!s.clearPath(a.x,a.z,a.y))continue;
      if(provoke(a,s.dmg,'sword'))struck=true;
    }
    return struck;
  }
  function trace(x,z,f,max,vOk) {
    const p=player();
    if(!eligible(p)||safe(x,z)||!Number.isFinite(max)||max<=0)return null;
    let hit=null;
    for(const a of actors){
      if(!targetable(a))continue;
      const t=diskShot(a.x-x,a.z-z,f,DUEL.radius,max,vOk?d=>vOk(d,a.y+.02,a.y+1.83):null);
      if(t!==null && t<max && clear(p,a,true)){hit={a:t,pirate:a};max=t;}
    }
    return hit;
  }
  function walk(a,to,dt,speed){
    const d=dist(a,to);
    if(d<.09)return;
    const k=Math.min(1,dt*speed/d), x=a.x,z=a.z;
    a.move(a,(to.x-x)*k,(to.z-z)*k);
    a.moving=Math.hypot(a.x-x,a.z-z)>.001;
    if(a.moving)a.yaw=Math.atan2(a.x-x,a.z-z);
    a.stuck=a.moving?0:a.stuck+dt;
    a.y=ground(a.x,a.z);
  }
  function step(a,dt){
    dt=Math.min(.1,Math.max(0,dt));
    const p=player();
    a.moving=false;
    if(a.down>0){
      a.down=Math.max(0,a.down-dt);
      if(!a.down){
        a.hp=DUEL.hp;Object.assign(a,a.start);a.y=ground(a.x,a.z);
        disengage(a);a.goal=a.end;a.mode='roam';
      }
      return;
    }
    a.cool=Math.max(0,a.cool-dt);a.flinch=Math.max(0,a.flinch-dt);
    if(a.anger>0){
      a.anger=Math.max(0,a.anger-dt);
      if(!a.anger||!eligible(p)||!targetable(a)||dist(a,p)>DUEL.pursuit||
          Math.min(dist(p,a.start),dist(p,a.end))>DUEL.pursuit+10){disengage(a);return;}
      if(a.flinch>0)return;
      const target=a.wind>0?(a.strikeTarget||p):(crewDefender?.(a,p,c=>clear(a,c))||p);
      const valid=target===p||(!target.shoreDead&&eligible({...target,alive:true}));
      const d=valid?dist(a,target):Infinity;
      if(a.wind>0){
        a.wind=Math.max(0,a.wind-dt);
        if(!a.wind){
          const forward=(target.x-a.x)*Math.sin(a.yaw)+(target.z-a.z)*Math.cos(a.yaw);
          if(valid&&d<=DUEL.reach && (d<.2||forward>=d*.51) && clear(a,target)){
            if(target===p)hurt(DUEL.damage,a);else crewHurt?.(target,DUEL.damage);
          }
          a.strikeTarget=null;
          a.mode='recover';
        }
        return;
      }
      a.yaw=face(a,target);
      if(d>1.7){
        a.mode='pursue';walk(a,target,dt,4.75);
      }else if(!a.cool&&clear(a,target)){
        a.strikeTarget=target===p?null:target;
        a.wind=DUEL.wind;a.cool=DUEL.reload;a.mode='strike';notice?.(a,'wind');
      }
      return;
    }
    if(a.talking&&p){a.yaw=face(a,p);return;}
    if(a.mode==='return'&&dist(a,a.goal)<.7)a.mode='roam';
    if(a.mode==='roam')a.hp=Math.min(DUEL.hp,a.hp+dt*3);
    if(a.wait>0){a.wait-=dt;return;}
    if(dist(a,a.goal)<.18||a.stuck>1.25){
      a.goal=a.goal===a.end?a.start:a.end;a.wait=2.4;a.stuck=0;
    }else walk(a,a.goal,dt,a.mode==='return'?2.45:1.38);
  }
  const aimables=()=>eligible(player())?[...actors].filter(targetable)
    .map(a=>[a.x,a.z,DUEL.radius,a.y+.02,a.y+1.83,'resident']):[];
  return {spawn,actors,disengage,step,sword,trace,aimables,crewTargets,hit:(hit,n)=>provoke(hit?.pirate,n,'musket')};
}

// Pilly never inherit neutral allegiance. Keep the marksman on
// the firing line, split the other two attackers to either side of the player.
export function pillyApproach(e,p,d,walk) {
  if(e.marksman||d<4.5||d>16||e.slot===3)return p;
  const side=(e.slot%2===0?1:-1)*Math.min(3.1,(d-4.5)*.72)/d;
  const x=p.x+(p.z-e.z)*side,z=p.z-(p.x-e.x)*side;
  return walk(x,z)?{x,z}:p;
}
