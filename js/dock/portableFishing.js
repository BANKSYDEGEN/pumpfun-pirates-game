// Portable fishing uses the deployed v112 server ticket contract, never a local catch.
import { requestFishing, confirmedFish, TIERS, STRIKES, FIGHT_S, BITE_S, makeReelFight, stepReel, reelPull } from '../island/areas/fishTune.js';
import { FISH } from '../inventory/catalog.js';

export const CAST_MIN=1.5, CAST_MAX=18, MAX_SPEED=.35;
const validNum=x=>Number.isFinite(x);
const canAim=me=>!!me&&['shore','dock','ship_deck','canoe'].includes(me.platform)&&!me.swimming&&!me.submerged&&!me.moving&&
  [me.x,me.y,me.z,me.yaw,me.speed].every(validNum)&&Math.abs(me.speed)<=MAX_SPEED;
export function findPortableCast(me, {water,ground,blocked,toFoot,zone}){
  if(!me||!['shore','dock','ship_deck','canoe'].includes(me.platform)||me.swimming||me.submerged||me.moving||
    ![me.x,me.y,me.z,me.yaw,me.speed].every(validNum)||Math.abs(me.speed)>MAX_SPEED)return null;
  // Longer casts first, straight in the view direction; verify actual water and line of sight.
  const angles=[0,-.22,.22,-.45,.45,-Math.PI/4,Math.PI/4,-Math.PI/2,Math.PI/2,-3*Math.PI/4,3*Math.PI/4,Math.PI,-Math.PI*.375,Math.PI*.375,-Math.PI*.625,Math.PI*.625,-Math.PI*.875,Math.PI*.875];
  for(const angle of angles)for(const dist of [14,10,7,4,2,17.5,1.6]){
    const yaw=me.yaw+angle, x=me.x+Math.sin(yaw)*dist,z=me.z+Math.cos(yaw)*dist;
    const y=water(x,z);if(!Number.isFinite(y)||me.y-y>14||me.y-y<-.35)continue;
    const kind=zone(x,z,y);let tag=me.platform==='ship_deck'||me.platform==='canoe'?me.platform:kind==='sea'?'shoreline':kind==='lake'?'lake':kind;
    if(!['ocean','shoreline','lagoon','lake','river','cove','ship_deck','canoe'].includes(tag))continue;
    let clear=true;
    for(let i=2;i<dist-.5;i+=1.5){
      const q=i/dist, xx=me.x+(x-me.x)*q,zz=me.z+(z-me.z)*q, yy=me.y+1.25+(y-me.y-1.25)*q+Math.sin(Math.PI*q)*1.6;
      if(ground(xx,zz)>yy-.35||(me.platform==='shore'&&blocked?.(xx,zz)&&ground(xx,zz)>yy-1.5)){clear=false;break;}
    }
    if(!clear)continue;
    const [fx,fz]=toFoot(me.x,me.z),[tx,tz]=toFoot(x,z);
    return {cast:{platform:me.platform,zone:tag,caster:{x:fx,y:me.y,z:fz},target:{x:tx,y,z:tz},waterY:y,speedMps:Math.abs(me.speed),moving:false,submerged:false,swimming:false,obstructed:false},render:{x,y,z}};
  }
  return null;
}
// Local-only landing preview. Match the station's waterline ring; a single
// cached mesh (no bloom, light, texture, or per-frame geometry allocation).
export function createPortableCastMarker(scene,T){
  let ring,projected;
  return {inView(p,camera){
    projected??=new T.Vector3();
    projected.set(p.x,p.y+.09,p.z).project(camera);
    return Math.abs(projected.x)<=1.1&&Math.abs(projected.y)<=1.1&&projected.z>=-1&&projected.z<=1;
  },update(p){
    if(!p){if(ring)ring.visible=false;return;}
    if(!ring){ring=new T.Mesh(new T.RingGeometry(.464,.609,24),new T.MeshBasicMaterial({
      color:0xd9ffea,opacity:.82,transparent:true,depthWrite:false
    }));ring.name='portable-cast-target';ring.renderOrder=6;ring.rotation.x=-Math.PI/2;scene.add(ring);}
    ring.visible=true;ring.position.set(p.x,p.y+.09,p.z);
  }};
}
const sameAim=(a,b)=>a&&b&&a.platform===b.platform&&Math.hypot(a.x-b.x,a.z-b.z)<=.005&&Math.abs(a.yaw-b.yaw)<=.0005;
const aimPose=({x,z,yaw,platform})=>({x,z,yaw,platform});
// Same skill rules as the legacy dock, but a portable cast always requires a
// signed pole-mode ticket. No fallback to the old catch endpoint.
export function createPortableFishing({context,request=requestFishing,toast=()=>{},now=()=>performance.now(),random=Math.random,onCast=()=>{},onClear=()=>{},onFrame=()=>{},onSignal=()=>{},onCatch=()=>{},eligible=()=>false,ready=()=>true,getIdentity=()=>null}){
  let phase='idle',seq=0,lastScan=-Infinity,preview=null,scanPose=null,settledPose=null,settledAt=0,active=null,ticket=null,started=0,biteAt=0,identity=null,cooldown=0,fight=null,tier=null,lastFrame=0,feedback='',feedbackUntil=0,phaseAt=0;
  const reset=()=>{seq++;phase='idle';ticket=null;active=null;identity=null;fight=null;tier=null;feedback='';settledPose=null;onClear();};
  function activePoseOK(me){
    return !!me&&eligible()&&getIdentity()===identity&&me.platform===active?.platform&&Math.abs(me.speed)<=MAX_SPEED&&!me.moving&&!me.swimming&&!me.submerged&&!me.armed&&Math.abs(me.y-active.y)<1.5;
  }
  const travelFromCast=me=>Math.hypot(me.x-active.x,me.z-active.z);
  function validActive(me){
    return activePoseOK(me)&&travelFromCast(me)<1.15;
  }
  function cancelInvalid(me){
    // A slow paddle does not mean a river canoe is stationary in the world.
    // Explain the existing cancellation without changing eligibility or tickets.
    const moved=phase!=='landing'&&me?.platform==='canoe'&&activePoseOK(me)&&travelFromCast(me)>=1.15;
    reset();
    if(moved)toast('CANOE MOVED · CAST FROM STILL WATER',2300);
  }
  const setPhase=(p,n=now())=>{phase=p;phaseAt=n;};
  const frame=(n=now())=>onFrame({phase,age:Math.max(0,(n-phaseAt)/1000),fight,tier,remaining:fight?Math.max(0,FIGHT_S-(n/1000-fight.t0)):phase==='bite'?Math.max(0,BITE_S-(n-biteAt)/1000):null,feedback:n<feedbackUntil?feedback:''});
  function lose(message){onSignal('snap');reset();toast(message,2300);}
  function tick(){
    const n=now(),c=context();
    if(!c||(phase!=='idle'&&!validActive(c.me))){
      if(phase!=='idle')cancelInvalid(c?.me);
      preview=null;settledPose=null;return;
    }
    if(phase==='wait'&&n>=biteAt){setPhase('bite',n);biteAt=n;onSignal('bite');}
    if(phase==='bite'&&n>biteAt+BITE_S*1000){lose('THE FISH GOT AWAY · HOOK FASTER NEXT TIME');return;}
    if(phase==='fight'){
      if(n/1000-fight.t0>FIGHT_S||n-started>=28000){lose('THE FISH SHOOK THE HOOK');return;}
      stepReel(fight,n/1000,Math.max(0,(n-lastFrame)/1000));lastFrame=n;
    }
    if(phase!=='idle')frame(n);
    if(!eligible()){preview=null;settledPose=null;return;}
    // Rendering is independent of the established prompt cadence. Never
    // flash a stale ring while the captain or camera is still moving.
    if(phase!=='idle'||n<cooldown||!canAim(c.me)||c.me.armed)settledPose=null;
    else if(!sameAim(settledPose,c.me)){settledPose=aimPose(c.me);settledAt=n;}
    if(phase==='idle'&&n-lastScan>=(preview?300:650)){lastScan=n;preview=findPortableCast(c.me,c);scanPose=c.me?aimPose(c.me):null;}
  }
  function aim(c,inView){
    const n=now(),me=c?.me;
    if(phase!=='idle'||!eligible()||!preview||n<cooldown||!canAim(me)||me.armed||
       !sameAim(settledPose,me)||n-settledAt<100||!sameAim(scanPose,me)||
       (inView&&!inView(preview.render)))return null;
    // The original resolver also checks candidates earlier in its search,
    // not just the cached arc. An obstruction may open a better target or
    // change the first valid choice. The visual never overrules a fresh cast.
    const point=findPortableCast(me,c)?.render;
    return point&&(!inView||inView(point))?point:null;
  }
  async function land(){
    if(phase!=='fight'||!ticket||fight?.got!==fight?.need)return;
    const n=now(),c=context();
    if(!validActive(c?.me)||n-started<1300||n-started>=28000){lose('CATCH WINDOW CLOSED · CAST AGAIN');return;}
    setPhase('landing',n);frame(n);onSignal('landing');const serial=seq,cast=active.cast,landTicket=ticket;ticket=null;
    const reply=await request('inv_fish_land',{mode:'pole',ticket:landTicket,cast:{zone:cast.zone,platform:cast.platform,sessionId:cast.sessionId}});
    if(seq!==serial||phase!=='landing')return;
    if(!validActive(context()?.me)){reset();preview=null;return;}
    reset();const fish=reply?.mode==='pole'&&reply.zone===cast.zone&&reply.platform===cast.platform?confirmedFish(reply,FISH):null;
    if(!fish){toast('CATCH NOT CONFIRMED · CHECK INVENTORY',2400);return;}
    onCatch({...fish,name:FISH[fish.id].name,rarity:FISH[fish.id].rarity});toast(FISH[fish.id].name.toUpperCase()+' · '+fish.cm+' CM · IN YOUR INVENTORY',3500);
  }
  async function press(){
    const n=now(),c=context();
    if(phase==='idle'){
      if(!eligible()||!c||n<cooldown)return;
      const found=findPortableCast(c.me,c);if(!found){preview=null;settledPose=null;return;}
      if(!ready())return;
      identity=getIdentity();if(!identity)return;
      active={...c.me,cast:{...found.cast,sessionId:'rod_'+Math.random().toString(36).slice(2,13)}};
      setPhase('casting',n);const serial=++seq;cooldown=n+4500;started=n;onCast(c.me,found.render);onSignal('cast');frame(n);
      const reply=await request('inv_fish_bite',{mode:'pole',cast:active.cast});
      if(seq!==serial||phase!=='casting')return;
      const current=context()?.me;
      if(!validActive(current)){cancelInvalid(current);return;}
      if(reply?.ok!==true||reply.mode!=='pole'||reply.zone!==active.cast.zone||reply.platform!==active.platform||typeof reply.ticket!=='string'||!reply.ticket||!Object.hasOwn(TIERS,reply.rarity)){reset();toast(reply?.error==='fishing pole required'?'FISHING POLE NOT CONFIRMED · EQUIP IN INVENTORY':reply?.code==='moving_platform'?'STOP MOVING TO CAST':reply?.code==='dry_land'||reply?.code==='zone_mismatch'?'CAST INTO OPEN WATER · ADJUST POSITION':'CAST NOT CONFIRMED · TRY AGAIN',2400);return;}
      ticket=reply.ticket;tier=reply.rarity;started=now();biteAt=started+1800+random()*1200;setPhase('wait',started);frame(started);return;
    }
    if(phase==='bite'){
      if(!validActive(c?.me))return;
      if(n-biteAt>BITE_S*1000){lose('THE FISH GOT AWAY · HOOK FASTER NEXT TIME');return;}
      fight=makeReelFight(tier,n/1000,random);fight.lastPull=n/1000;lastFrame=n;setPhase('fight',n);onSignal('hook');feedback='HOOKED!';feedbackUntil=n+650;frame(n);return;
    }
    if(phase!=='fight'||!validActive(c?.me))return;
    const result=reelPull(fight,n/1000,random);
    if(result==='wait')return;
    if(result==='expired'||result==='snap'){lose(result==='snap'?'SNAP! THE LINE BROKE':'THE FISH SHOOK THE HOOK');return;}
    if(result==='miss'){feedback='LINE STRAIN';onSignal('strain');}
    else{feedback=result==='perfect'?'PERFECT PULL!':'GOOD PULL';onSignal('reel');}
    feedbackUntil=n+650;frame(n);
    if(result==='land')return land();
  }
  return {tick,press,reset,aim,get phase(){return phase;},label(){return phase==='idle'?(preview&&eligible()&&now()>=cooldown?'CAST FISHING POLE':null):phase==='casting'?'CASTING…':phase==='wait'?'WAIT FOR A BITE…':phase==='bite'?'HOOK IT!':phase==='fight'?'REEL IN · HIT GREEN':'LANDING FISH…';}};
}
