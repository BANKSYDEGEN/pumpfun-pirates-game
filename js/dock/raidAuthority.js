// Shared siege transport. Positions, health, waves and confirmed actions are
// exclusively authoritative snapshots. No local simulation or reward path.
import {parseArrivalPlan} from './raidArrivalTimeline.js';
import {ARRIVAL_MANIFEST} from './raidArrivalManifest.js';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const RAID_MAP='thorn-grid-v1',RAID_DOOR_HP=300,RAID_ACTOR_HP=100;
export const RAID_PHASES=new Set(['waiting','live','won','lost','expired','cancelled']);
export const RAID_TERMINAL=new Set(['won','lost','expired','cancelled']);
export const raidRoom=x=>typeof x==='string'&&/^pfp-harbor-(?:[1-9]|[1-5][0-9]|60)$/.test(x);
const int=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
const epoch=x=>typeof x==='string'?Date.parse(x):x;
const actorId=x=>typeof x==='string'&&UUID.test(x);
export const raidGridPoint=(ix,iz)=>[282+ix*.5,70+iz*.5];
export const raidAim=yaw=>((Math.round(yaw/(Math.PI/4))%8)+8)%8;
export function raidInput(dir,yaw,act='none'){
 const direction=dir&&Number.isFinite(dir[0]+dir[1])?dir:null;
 const a=direction?Math.atan2(direction[0],direction[1]):0;
 const n=direction&&Math.hypot(...direction)>.01?raidAim(a):null;
 const d=n===null?[0,0]:[[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]][n];
 return {dx:d[0],dz:d[1],aim:Number.isFinite(yaw)?raidAim(yaw):0,act:['strike','shot'].includes(act)?act:'none'};
}
function unit(r,enemy=false){
 const max=enemy?r?.maxHp:RAID_ACTOR_HP;
 if(!r||(enemy?!int(r.id,1,9):!actorId(r.id))||!int(r.ix,0,96)||!int(r.iz,0,44)||
 !int(max,1,100)||!int(r.hp,0,max)||!int(r.aim,0,7)||(!enemy&&!int(r.lastSeq,0,Number.MAX_SAFE_INTEGER)))return null;
 return {id:r.id,ix:r.ix,iz:r.iz,hp:r.hp,maxHp:max,aim:r.aim,
   active:enemy||r.active!==false,...(enemy?{}:{lastSeq:r.lastSeq}),
   lastAct:['strike','shot'].includes(r.lastAct)?r.lastAct:'none',actTick:int(r.actTick,0,Number.MAX_SAFE_INTEGER)?r.actTick:0};
}
export function parseRaidSnapshot(v,room){
 if(!v||v.version!==1||v.map!==RAID_MAP||!actorId(v.raidId)||v.room!==room||!raidRoom(room)||
 !RAID_PHASES.has(v.phase)||!int(v.tick,0,Number.MAX_SAFE_INTEGER)||!int(v.doorHp,0,RAID_DOOR_HP)||!int(v.wave,0,3)||
 !Array.isArray(v.actors)||v.actors.length>8||!Array.isArray(v.enemies)||v.enemies.length>9)return null;
 const serverNow=epoch(v.serverNow),startsAt=epoch(v.startsAt),endsAt=epoch(v.endsAt);
 if(!Number.isFinite(serverNow+startsAt+endsAt)||startsAt>endsAt)return null;
 const arrival=v.arrival==null?null:parseArrivalPlan(v.arrival,ARRIVAL_MANIFEST,serverNow);
 // An unknown or malformed prelude must not silently render a different route.
 if(v.arrival!=null&&(!arrival||startsAt<arrival.battleNotBefore))return null;
 const actors=v.actors.map(x=>unit(x)),enemies=v.enemies.map(x=>unit(x,true));
 if(actors.some(x=>!x)||enemies.some(x=>!x)||new Set(actors.map(x=>x.id)).size!==actors.length||
 new Set(enemies.map(x=>x.id)).size!==enemies.length)return null;
 const receipt=RAID_TERMINAL.has(v.phase)&&v.receipt?.raidId===v.raidId&&v.receipt.phase===v.phase&&v.receipt.version===1
 ?{raidId:v.raidId,phase:v.phase,version:1}:null;
 return {version:1,map:RAID_MAP,raidId:v.raidId,room,phase:v.phase,tick:v.tick,doorHp:v.doorHp,wave:v.wave,
 serverNow,startsAt,endsAt,actors,enemies,receipt,arrival};
}
const validAdmission=a=>raidRoom(a?.room)&&typeof a.seat==='string'&&a.seat.length>0&&typeof a.net==='string'&&a.net.length>0;
const sameAdmission=(a,b)=>validAdmission(a)&&a.room===b?.room&&a.seat===b?.seat&&a.net===b?.net;
const phaseActive=s=>s?.phase==='waiting'||s?.phase==='live';
function leaseOf(v){const jwt=v?.jwt,expiresAt=epoch(v?.expiresAt);return typeof jwt==='string'&&jwt.length<=4096&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(jwt)&&Number.isFinite(expiresAt)?{jwt,expiresAt}:null;}
// No lease or identity placed in localStorage, DOM, logs, or global.
export function createSharedRaid({edge,direct,admission,identity,capable,advertised,eligible,near,readInput,preflight=async()=>true,paint=()=>{},onEnter=()=>{},onExit=()=>{},onSnapshot=()=>{},clock=()=>performance.now(),wall=()=>Date.now(),visible=()=>true,uuid=()=>crypto.randomUUID()}){
 let generation=0,snapshot=null,actor=null,lease=null,context=null,proof=null,seq=0,
   seenAt=0,pollAt=0,inputAt=0,failures=0,busy=null,requestedAct='none',message='',startReq=null,controller=null,ready=false;
 const state=()=>({snapshot,actor,ready,active:!!actor,busy:!!busy,message,stale:!!actor&&clock()-seenAt>1400,
   serverNow:snapshot?snapshot.serverNow+Math.max(0,clock()-seenAt):null,supported:capable()===true,eligible:eligible()&&near()});
 const emit=()=>{paint(state());};
 function reset({sendLeave=false,keepSnapshot=false,why=''}={}){
  const old=actor,raid=snapshot?.raidId,a=context,same=proof;
  generation++;controller?.abort();controller=null;busy=null;actor=null;lease=null;seq=0;requestedAct='none';ready=false;
  context=null;proof=null;startReq=null;message=why;inputAt=pollAt=0;failures=0;
  if(!keepSnapshot){snapshot=null;seenAt=0;}
  if(old){onExit({reason:why,actor:old});if(sendLeave&&same?.()&&sameAdmission(a,admission())&&raid)void Promise.resolve(edge('raid_leave_v1',{raid,actor:old})).catch(()=>null);}
  onSnapshot(snapshot,actor);emit();
 }
 const identityValid=()=>context&&proof?.()&&sameAdmission(context,admission());
 const valid=()=>capable()===true&&identityValid();
 function bind(){const a=admission();if(!validAdmission(a))return false;context={...a};proof=identity();return !!proof?.();}
 function accept(r,{wantRaid=null,needsActor=false,resultOnly=false}={}){
  if(r?.ok!==true||(!resultOnly&&r.raidV1!==true))return false;
  ready=true;
  if(r.snapshot===null&&!needsActor&&!wantRaid&&!actor){snapshot=null;onSnapshot(null,null);return true;}
  const next=parseRaidSnapshot(r.snapshot,context.room);
  if(!next||(resultOnly&&!RAID_TERMINAL.has(next.phase))||(wantRaid&&next.raidId!==wantRaid)||snapshot?.raidId===next.raidId&&next.tick<snapshot.tick)return false;
  if(snapshot?.raidId===next.raidId&&snapshot.arrival&&(!next.arrival||snapshot.arrival.routeRev!==next.arrival.routeRev||snapshot.arrival.scheduledAt!==next.arrival.scheduledAt||snapshot.arrival.battleNotBefore!==next.arrival.battleNotBefore))return false;
  if(needsActor&&(!actorId(r.actor)||!next.actors.some(x=>x.id===r.actor)))return false;
  if(actor){const a=next.actors.find(x=>x.id===actor);if(a)seq=Math.max(seq,a.lastSeq);else return false;}
  seenAt=clock();snapshot=next;failures=0;
  onSnapshot(snapshot,actor);return true;
 }
 async function task(kind,fn,check=valid){
  if(busy)return false;
  const g=generation;busy=kind;emit();
  try{return await fn(()=>generation===g&&check());}
  catch{return false;}
  finally{if(generation===g){busy=null;emit();}}
 }
 // A scrubbed actor lease is no longer proof after terminal. The ordinary
 // verified identity can read the exact owned result even if a newer event
 // exists or the capability/signing key is paused.
 async function result(){
  if(!actor||!identityValid()||busy)return false;
  const id=actor,raid=snapshot?.raidId;
  return task('result',async alive=>{
   const r=await edge('raid_result_v1',{raid,actor:id});
   if(!alive()||!accept(r,{wantRaid:raid,resultOnly:true}))return false;
   lease=null;requestedAct='none';message='';return true;
  },identityValid);
 }
 async function poll(force=false){
  if(capable()!==true||!visible()||(!force&&clock()<pollAt))return false;
  if(!context&&!bind())return false;if(!valid())return false;
  pollAt=clock()+(phaseActive(snapshot)?(snapshot?.arrival&&snapshot.phase==='waiting'?6000:5000):15000);
  return task('state',async alive=>{
   const r=await edge('raid_state_v1',{room:context.room});
   if(!alive())return false;
   if(r?.ok===true&&r.raidV1===false){reset({why:'Shared battle unavailable'});return false;}
   if(actor&&r?.ok===true&&r.raidV1===true&&r.snapshot===null){reset({why:'Shared battle no longer active'});return false;}
   if(!accept(r,{wantRaid:actor?snapshot?.raidId:null})){message='Battle status unavailable';return false;}
   message='';return true;
  });
 }
 async function join(){
  if(actor||!phaseActive(snapshot)||!eligible()||!near()||!visible()||!valid())return false;
  const raid=snapshot.raidId;
  return task('join',async alive=>{
   if(!await preflight()||!alive()||!eligible()||!near()){message='Battle rig could not load';return false;}
   const r=await edge('raid_join_v1',{raid,...context});
   if(!alive()||!eligible()||!near())return false;
   const l=leaseOf(r?.lease);
   if(!l||!accept(r,{wantRaid:raid,needsActor:true})||!phaseActive(snapshot)){message='Could not enter shared battle';return false;}
   actor=r.actor;lease=l;seq=snapshot.actors.find(x=>x.id===actor).lastSeq;
   requestedAct='none';inputAt=clock();message='';onEnter(snapshot,actor);onSnapshot(snapshot,actor);return true;
  });
 }
 async function refreshLease(){
  if(!actor||!phaseActive(snapshot)||!valid())return false;
  const id=actor,raid=snapshot.raidId;
  return task('renew',async alive=>{
   let r;try{r=await edge('raid_join_v1',{raid,...context});}catch{if(alive()){message='Battle connection lost; reconnecting';inputAt=clock()+Math.min(5000,1000*2**Math.min(++failures,3));}return false;}
   if(!alive()||actor!==id)return false;
   const l=leaseOf(r?.lease);
   if(r?.actor!==id||!l||!accept(r,{wantRaid:raid,needsActor:true})){message='Battle connection lost; reconnecting';inputAt=clock()+Math.min(5000,1000*2**Math.min(++failures,3));return false;}
   lease=l;message='';return true;
  });
 }
 function queueAttack(act){if(!actor||snapshot?.phase!=='live'||!snapshot.actors.some(a=>a.id===actor&&a.hp>0&&a.active)||!valid()||!visible()||!['strike','shot'].includes(act))return false;
  requestedAct=act;return true;}
 async function sendInput(){
  if(busy||!actor||!phaseActive(snapshot)||!valid()||!visible())return false;
  if(!snapshot.actors.some(a=>a.id===actor&&a.active)||!lease||lease.expiresAt-(snapshot.serverNow+Math.max(0,clock()-seenAt))<5000){inputAt=clock()+1000;return refreshLease();}
  const a=snapshot.actors.find(x=>x.id===actor),dir=readInput();
  const sample=snapshot.phase==='live'&&a?.hp>0&&a?.active?raidInput(dir?.dir,dir?.yaw,requestedAct):raidInput(null,dir?.yaw);
  requestedAct='none';const raid=snapshot.raidId,id=actor,body={raid,actor:id,seq:++seq,...sample};
  // Waiting actors have no movement or damage. Reduce the 87s assembly
  // heartbeat to 1Hz, then resume the existing 4Hz near engagement.
  const until=snapshot.startsAt-(snapshot.serverNow+Math.max(0,clock()-seenAt));
  inputAt=clock()+(snapshot.arrival&&snapshot.phase==='waiting'?Math.max(250,Math.min(1000,until)):250);
  return task('input',async alive=>{
   const c=new AbortController();controller=c;const alarm=setTimeout(()=>c.abort(),2500);
   try{
    const r=await direct(lease.jwt,body,c.signal);
    if(!alive()||id!==actor)return false;
    if(!accept(r,{wantRaid:raid})){message='Battle connection lost; reconnecting';inputAt=clock()+Math.min(5000,500*2**Math.min(++failures,4));if(r?.status===401||r?.status===403)lease=null;return false;}
    message='';
    if(RAID_TERMINAL.has(snapshot.phase)){lease=null;requestedAct='none';}
    return true;
   }catch{if(alive()){message='Battle connection lost; reconnecting';inputAt=clock()+Math.min(5000,500*2**Math.min(++failures,4));}return false;}finally{clearTimeout(alarm);if(controller===c)controller=null;}
  });
 }
 async function start(){
  if(capable()!==true||!visible())return {ok:false,why:'Shared battle not available'};
  if(!context&&!bind()||!validAdmission(context)||!valid()||busy)return {ok:false,why:'Enter a public Harbor first'};
  if(phaseActive(snapshot))return {ok:false,why:'A shared battle is already active'};
  const result=await task('start',async alive=>{
   startReq ||= uuid();const r=await edge('admin_raid_start_v1',{req:startReq,...context});
   if(!alive()||!accept(r)||!phaseActive(snapshot)){message='Could not start shared battle';return false;}
   startReq=null;message='';pollAt=clock()+5000;return true;
  });return {ok:!!result,why:result?'':message||'Shared battle unavailable'};
 }
 async function stop(){
  if(!phaseActive(snapshot)||!valid()||busy)return {ok:false,why:'No active shared battle'};
  const raid=snapshot.raidId;
  const ok=await task('stop',async alive=>{
   const r=await edge('admin_raid_stop_v1',{raid});
   if(!alive()||!accept(r,{wantRaid:raid})||!RAID_TERMINAL.has(snapshot.phase)){message='Could not stop shared battle';return false;}
   lease=null;requestedAct='none';return true;
  });return {ok,why:ok?'':message||'Shared battle unavailable'};
 }
 function tick(){
  if(!validAdmission(admission())){if(context||actor||snapshot)reset({why:'Shared battle disconnected'});return;}
  if(capable()!==true){
   if(actor&&identityValid()&&RAID_TERMINAL.has(snapshot?.phase)){emit();return;}
   if(actor&&identityValid()&&!busy&&clock()>=pollAt){pollAt=clock()+5000;void result().then(ok=>{if(!ok&&!capable()&&actor)reset({why:'Shared battle disconnected'});});return;}
   if(!actor&&(context||snapshot))reset({why:'Shared battle disconnected'});return;
  }
  if(context&&!valid()){reset({why:'Shared battle disconnected'});return;}
  if(actor){
   if(!eligible()){reset({sendLeave:true,why:'You left the battle'});return;}
   if(!visible()){requestedAct='none';return;}
   if(failures>=3&&clock()>=pollAt&&!busy){pollAt=clock()+5000;void result().then(ok=>{if(!ok&&actor)void poll(true);});}
   else if(phaseActive(snapshot)&&clock()>=inputAt&&!busy)void sendInput();
   else if(!phaseActive(snapshot))requestedAct='none';
   emit();return;
  }
  if(!visible())return;
  if((near()||advertised?.(admission().room)||phaseActive(snapshot))&&clock()>=pollAt&&!busy)void poll();
  emit();
 }
 return {state,tick,poll,result,join,start,stop,queueAttack,leave:()=>reset({sendLeave:true,keepSnapshot:true,why:'Left shared battle'}),reset,
  get active(){return !!actor;},get available(){return capable()===true&&ready;},get fighting(){return !!actor&&snapshot?.phase==='live';}};
}
