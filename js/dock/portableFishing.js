// Portable fishing uses the deployed v112 server ticket contract, never a local catch.
import { requestFishing, confirmedFish } from '../island/areas/fishTune.js';
import { FISH } from '../inventory/catalog.js';

export const CAST_MIN=1.5, CAST_MAX=18, MAX_SPEED=.35;
const validNum=x=>Number.isFinite(x);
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
export function createPortableFishing({context,request=requestFishing,toast=()=>{},now=()=>performance.now(),onCast=()=>{},onClear=()=>{},eligible=()=>false,owned=eligible,equip=async()=>false,ready=()=>true,getIdentity=()=>null}){
  let phase='idle',seq=0,lastScan=-Infinity,preview=null,active=null,ticket=null,started=0,biteAt=0,identity=null,cooldown=0;
  const reset=()=>{seq++;phase='idle';ticket=null;active=null;identity=null;onClear();};
  function validActive(me){
    return !!me&&eligible()&&getIdentity()===identity&&me.platform===active?.platform&&Math.abs(me.speed)<=MAX_SPEED&&!me.moving&&!me.swimming&&!me.submerged&&!me.armed&&Math.hypot(me.x-active.x,me.z-active.z)<1.15&&Math.abs(me.y-active.y)<1.5;
  }
  function tick(){
    const n=now(),c=context();
    if(phase!=='idle'&&phase!=='equipping'&&!validActive(c?.me)){reset();preview=null;return;}
    if(phase==='wait'&&n>=biteAt){phase='bite';toast('FISH ON! · REEL IN',1800);}
    if(phase==='bite'&&n>biteAt+3000){reset();toast('THE FISH GOT AWAY',1600);}
    if(!owned()||!c){preview=null;return;}
    if(phase==='idle'&&n-lastScan>=(preview?300:650)){lastScan=n;preview=findPortableCast(c.me,c);}
  }
  async function press(){
    const n=now(),c=context();
    if(phase==='idle'){
      if(!owned()||!c||n<cooldown)return;
      const found=findPortableCast(c.me,c);if(!found)return;
      if(!eligible()){phase='equipping';identity=getIdentity();active={...c.me};const serial=++seq;const ok=await equip();if(seq!==serial)return;reset();if(ok&&eligible())toast('FISHING POLE EQUIPPED · CAST AGAIN',1800);else toast('EQUIP NOT CONFIRMED · CHECK YOUR CONNECTION',2200);return;}
      if(!ready())return;
      identity=getIdentity();if(!identity)return;
      active={...c.me,cast:{...found.cast,sessionId:'rod_'+Math.random().toString(36).slice(2,13)}};
      phase='casting';const serial=++seq;cooldown=n+4500;started=n;onCast(c.me,found.render);
      const reply=await request('inv_fish_bite',{mode:'pole',cast:active.cast});
      if(seq!==serial||phase!=='casting')return;
      if(!validActive(context()?.me)){reset();return;}
      if(reply?.ok!==true||reply.mode!=='pole'||reply.zone!==active.cast.zone||reply.platform!==active.platform||typeof reply.ticket!=='string'||!reply.ticket){reset();toast(reply?.error==='fishing pole required'?'FISHING POLE NOT CONFIRMED · RE-EQUIP IN WARDROBE':reply?.code==='moving_platform'?'STOP MOVING TO CAST':reply?.code==='dry_land'||reply?.code==='zone_mismatch'?'CAST INTO OPEN WATER · ADJUST POSITION':'CAST NOT CONFIRMED · TRY AGAIN',2400);return;}
      ticket=reply.ticket;started=now();biteAt=started+2200;phase='wait';toast('LINE CAST · WAIT FOR A BITE',1800);return;
    }
    if(phase!=='bite'||!validActive(c?.me)||n-started<1300||n-started>28000)return;
    phase='landing';const serial=seq,cast=active.cast,landTicket=ticket;ticket=null;
    const reply=await request('inv_fish_land',{mode:'pole',ticket:landTicket,cast:{zone:cast.zone,platform:cast.platform,sessionId:cast.sessionId}});
    if(seq!==serial||phase!=='landing')return;
    reset();const fish=reply?.mode==='pole'&&reply.zone===cast.zone&&reply.platform===cast.platform?confirmedFish(reply,FISH):null;
    if(!fish){toast('CATCH NOT CONFIRMED · CHECK INVENTORY',2400);return;}
    toast(FISH[fish.id].name.toUpperCase()+' · '+fish.cm+' CM · IN YOUR INVENTORY',3500);
  }
  return {tick,press,reset,get phase(){return phase;},label(){return phase==='idle'?(preview&&now()>=cooldown?(eligible()?'CAST FISHING POLE':'EQUIP FISHING POLE'):null):phase==='equipping'?'EQUIPPING FISHING POLE…':phase==='casting'?'CASTING…':phase==='wait'?'WAIT FOR A BITE…':phase==='bite'?'REEL IN!':'LANDING FISH…';}};
}
