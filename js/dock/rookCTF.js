// Rook CTF: shared authenticated server match, ordinary world movement.
// Server replies alone control team/flag ownership, capture score and Booty.
import * as THREE from 'three';
import { language, tr } from '../i18n.js';
import { TOWERS } from '../island/areas/roostSite.js';
const COLORS={red:0xe43b3b,blue:0x2b83ef,yellow:0xffd21c}, SIDES=Object.keys(COLORS);
export const CTF_MAX_TEAM=4, CTF_TARGET=3, CTF_PAY=100;
// Only occupied teams have a playable flag. The tall cloth standard is a
// permanent landmark. The small pickup and its blip track match ownership.
const occupied=(s,side)=>s?.counts?.[side]>0;
const defended=(s,side)=>occupied(s,side)&&(s.readyCounts?.[side]??1)>0;
const heldBy=(s,id)=>id&&SIDES.find(k=>k!==s?.side&&defended(s,k)&&s.flags?.[k]?.state==='held'&&s.flags[k].holder===id)||null;
// Read confirmed live team/flag state only; do not infer a carrier from
// nearby flag art or from an unauthenticated peer movement packet.
export function ctfFlagEscort(s,id,self,age=Infinity){
 if(!id||!s?.match||s.phase!=='live'||s.paused||s.waiting||!Number.isFinite(age)||age<0||age>10000)return null;
 const members=Array.isArray(s.players)?s.players:[];
 const p=members.find(q=>q.net===id),side=id===self?s.side:p?.side;
 if(!SIDES.includes(side)||!defended(s,side)||(id===self?s.ready===false:p?.ready===false)||p&&p.side!==side)return null;
 const flag=SIDES.find(k=>k!==side&&defended(s,k)&&s.flags?.[k]?.state==='held'&&s.flags[k].holder===id);
 if(!flag)return null;
 return {match:s.match,side,flag,rivals:members.filter(q=>q.net!==id&&q.ready!==false&&q.side!==side&&SIDES.includes(q.side)&&defended(s,q.side)).map(q=>q.net)};
}

export const nearCTF=(p,q,r=2.5,dy=1.15)=>!!p&&!!q&&Math.hypot(p.x-q.x,p.z-q.z)<=r&&Math.abs(p.y-q.y)<=dy;
export function ctfBases(layout,towers=TOWERS){
 return Object.fromEntries(towers.map(t=>{
  const p=(v)=>{const [x,z]=layout.footToHarbor(v.x,v.z);return{x,y:v.y,z};};
  const {side}=t;return [side,{side,name:t.name,home:p(t.flagHome),entry:p(t.entry),yaw:t.yaw}];
 }));
}
// The scoreboard is distinct from the queue prompt, flag meshes and polling
// radius. Proximity must be to the actual upper flag in all three dimensions.
export function ctfHudVisible(active,state,p,bases){
 return !!(active&&state&&(state.phase==='live'||SIDES.some(side=>nearCTF(p,bases[side]?.home))));
}
export function ctfPrompt(state,pos,bases,selfId){
 if(!pos?.ground||!pos.alive||pos.air)return null;
 if(!state?.side||state.phase==='finished'){
  for(const side of SIDES){
   const b=bases[side];
   if(!b||(!nearCTF(pos,b.entry,4,2)&&!nearCTF(pos,b.home)))continue;
   if(state?.restartIn)return {label:'NEXT ROUND IN '+state.restartIn+'s',disabled:true};
   if(state?.phase==='live'){
    const pair=SIDES.filter(k=>occupied(state,k));
    if(!pair.includes(side))return {label:pair.join(' vs ').toUpperCase()+' · NEXT ROUND HERE',disabled:true};
    if(pair.every(k=>state.counts[k]>=CTF_MAX_TEAM))return {label:'MATCH FULL',disabled:true};
   }
   if(state?.phase==='queue'&&occupied(state,side))
    return {label:'START AT '+SIDES.filter(k=>k!==side).join(' OR ').toUpperCase(),disabled:true};
   return {op:'join',team:side,label:'JOIN '+side.toUpperCase()+' · CTF'};
  }
  return null;
 }
 if(state.phase!=='live'||state.paused||state.waiting||state.ready===false)return null;
 const own=state.side,carried=heldBy(state,selfId),flag=state.flags?.[own];
 if(flag?.state==='dropped'&&nearCTF(pos,flag,2.8,1.5))
  return {op:'take',team:own,label:'RETURN YOUR FLAG'};
 if(carried){
  if(!nearCTF(pos,bases[own]?.home))return null;
  return flag?.state==='home'?{op:'capture',label:'CAPTURE · +100 BOOTY'}:{label:'RETURN YOUR FLAG FIRST',disabled:true};
 }
 for(const side of SIDES){
  if(side===own||!defended(state,side))continue;
  const f=state.flags?.[side];
  if(f?.state==='dropped'&&nearCTF(pos,f,2.8,1.5))
   return {op:'take',team:side,label:'RECOVER ENEMY FLAG'};
  if(f?.state==='home'&&nearCTF(pos,bases[side]?.home))
   return {op:'take',team:side,label:'TAKE '+side.toUpperCase()+' FLAG'};
 }
 return null;
}
function makeFlag(side){
 const g=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color:COLORS[side],roughness:.88,side:THREE.DoubleSide});
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.045,.06,1.8,8),new THREE.MeshStandardMaterial({color:0x9a6737,roughness:.9}));
 pole.position.y=.9;g.add(pole);
 const pennant=new THREE.Mesh(new THREE.PlaneGeometry(.88,.58),mat);pennant.position.set(.44,1.48,0);g.add(pennant);
 const gold=new THREE.Mesh(new THREE.SphereGeometry(.075,8,6),new THREE.MeshStandardMaterial({color:0xffc86a,roughness:.42}));gold.position.y=1.84;g.add(gold);
 return g;
}
function buildHUD(){
 const style=document.createElement('style');style.textContent=`
 #rook-ctf{position:fixed;z-index:8;top:calc(var(--safe-t,0px) + 10px);left:50%;transform:translateX(-50%);width:min(418px,68vw);box-sizing:border-box;background:var(--chrome-hud);border:1px solid var(--chrome-line);border-radius:12px;padding:8px 10px;color:#fff1ca;text-align:center;font:600 12px/1.35 system-ui;box-shadow:0 6px 25px #0006;pointer-events:none}
 #rook-ctf[hidden]{display:none}#rook-ctf .ctf-title{font-size:10px;letter-spacing:.12em;color:#e1b76e}#rook-ctf .ctf-score{display:flex;justify-content:space-around;gap:4px;font-size:15px;font-weight:800}
 #rook-ctf .yellow{color:#ffdc50}#rook-ctf .ctf-score span{white-space:nowrap}#rook-ctf .ctf-score [data-empty="true"]{opacity:.7}#rook-ctf .red{color:#ff8a79}#rook-ctf .blue{color:#84c5ff}#rook-ctf small{display:block;color:#d1dbe0;font-weight:600;line-height:1.3}
 #rook-ctf button{pointer-events:auto;touch-action:none;color:var(--action-ink);border:1px solid var(--action-line);border-radius:var(--action-radius);background:var(--action-fill);font:700 11px system-ui;padding:4px 12px;margin-top:5px;cursor:pointer;min-height:44px}
 #rook-ctf button:focus-visible{outline:2px solid #ffd689;outline-offset:2px}
 @media(max-width:600px){#rook-ctf{top:calc(var(--safe-t,0px) + 93px);width:min(342px,90vw);padding:5px 8px;font-size:10px}#rook-ctf .ctf-score{font-size:clamp(10px,3.25vw,13px)}#rook-ctf small{font-size:10px}}
 `;document.head.append(style);
 const h=document.createElement('section');h.id='rook-ctf';h.hidden=true;
 h.setAttribute('aria-label','Capture the Flag scoreboard');
 h.innerHTML='<div class="ctf-title">⚑ THE ROOKS · CAPTURE THE FLAG</div><div class="ctf-score"><span class="red"></span><span class="blue"></span><span class="yellow"></span></div><div class="ctf-status"></div><small></small><button type="button">LEAVE MATCH</button>';document.body.append(h);
 return{h,red:h.querySelector('.red'),blue:h.querySelector('.blue'),yellow:h.querySelector('.yellow'),status:h.querySelector('.ctf-status'),hint:h.querySelector('small'),leave:h.querySelector('button')};
}
export function createRookCTF({world,layout,call,refreshPresence=()=>{},scope=()=>({key:"local",room:null,live:false}),selfId,position,peerPosition,actorFor,toast=()=>{},gold=()=>{},respawnAt,low=false,now=()=>performance.now(),makeUi=typeof document!=='undefined'?buildHUD:null}){
 const bases=ctfBases(layout);
 if(!SIDES.every(s=>bases[s]))return null;
 let state=null,busy=false,queued=0,lastPoll=-Infinity,lastPulse=-Infinity,shown=false,active=false,lastSig='',localDrop=false,epoch=0,chain=Promise.resolve(),pendingCapture=null,lastReceipt=null,leaving=false;
 let scopeKey;
 const root=new THREE.Group();root.name='rook_ctf_dynamic';root.visible=false;world.root.add(root);
 const models=Object.fromEntries(SIDES.map(s=>{const f=makeFlag(s);f.visible=false;root.add(f);return[s,f];}));
 const rings=new Map(),ringGeo=new THREE.TorusGeometry(.45,.035,5,low?14:24),ringMats=Object.fromEntries(SIDES.map(s=>[s,new THREE.MeshBasicMaterial({color:COLORS[s],transparent:true,opacity:.9})]));
 const ui=makeUi?.();
 if(ui?.leave){ui.leave.addEventListener('pointerdown',e=>{e.stopPropagation();});ui.leave.addEventListener('click',()=>leave());}
 function relation(id){
  if(!active||!sameScope()||state?.phase!=='live'||!state.side||state.ready===false)return null;
  const p=state.players?.find(x=>x.net===id);
  return p&&p.ready!==false?p.side===state.side:null;
 }
 function mine(){return !!(active&&sameScope()&&state?.phase==='live'&&state.side&&state.ready!==false);}
 function carry(){return !localDrop&&mine()?heldBy(state,selfId()):null;}
 function escort(id=selfId()){
  if(!active||!sameScope()||id===selfId()&&(localDrop||leaving||!position()?.alive))return null;
  return ctfFlagEscort(state,id,selfId(),now()-(uniformUntil-50000));
 }

 function snapshot(p=position()){
  return p?{x:p.x,y:p.y,z:p.z,ground:p.ground===true,alive:p.alive===true}:{ground:false,alive:true};
 }
 const requestId=()=>globalThis.crypto?.randomUUID?.()||('ctf_'+Math.floor(Date.now()).toString(36)+'_'+Math.random().toString(36).slice(2,12));
 function setState(s){
  if(!s||!['queue','live','finished'].includes(s.phase))return;
  const old=state;state=s;uniformUntil=now()+50000;
  if(old?.match!==s.match)clearUniforms();
  if(old?.match!==s.match){pendingCapture=null;lastReceipt=null;localDrop=false;}
  if(!s.side||s.phase!=='live')localDrop=false;
  if(localDrop&&!heldBy(s,selfId()))localDrop=false;
  if(old?.phase==='live'&&old.side&&s.match===old.match&&s.phase==='finished')toast('CTF FINISHED · '+(s.winner?s.winner.toUpperCase()+' WINS':'DRAW')+' · '+String(s.reason||'round ended').toUpperCase(),3500);
  if(old?.paused!==s.paused&&s.phase==='live'&&s.side&&s.paused)toast('CTF PAUSED · WAIT FOR SMALLER TEAM',2500);
  drawHUD();render();
 }
 function drawHUD(){
  if(!ui)return;ui.h.hidden=!ctfHudVisible(active,state,position(),bases);if(ui.h.hidden)return;
  const s=state,c=s.counts||{},score=s.score||{},side=s.side,carried=carry();
  const sig=JSON.stringify([language(),s.phase,s.paused,s.waiting,c,score,side,SIDES.map(k=>s.flags?.[k]?.state),s.winner,s.reason,s.restartIn,s.ready,carried]);
  if(sig===lastSig)return;lastSig=sig;
  for(const k of SIDES){
   const el=ui[k];if(!el)continue;
   el.hidden=s.phase==='live'?!occupied(s,k):s.phase==='finished'&&!s.flags?.[k];
   el.textContent=k.toUpperCase()+' '+(score[k]||0)+' · '+(c[k]||0)+'/'+CTF_MAX_TEAM;
   el.setAttribute('data-empty',String(!occupied(s,k)));
  }
  const capacity=SIDES.filter(k=>occupied(s,k)).every(k=>c[k]===CTF_MAX_TEAM)?'MATCH LIVE · FULL':'MATCH LIVE · OPEN SLOTS';
  if(s.phase==='finished'){ui.status.textContent=(s.winner?s.winner.toUpperCase()+' WINS':'MATCH ENDED')+' · '+(s.reason||'round complete');ui.hint.textContent=s.restartIn?'Next round in '+s.restartIn+'s':'Join again at any Rook';}
  else if(s.paused){ui.status.textContent='PAUSED · TEAMS UNBALANCED';ui.hint.textContent='New players fill the smaller team';}
  else if(s.phase==='queue'){ui.status.textContent=side?'YOU: '+side.toUpperCase()+' · WAITING':'JOIN AT ANY ROOK';ui.hint.textContent='Choose two different Rooks · Up to four pirates per team';}
  else if(side&&s.ready===false){ui.status.textContent='YOU: '+side.toUpperCase()+' · REPORT TO YOUR ROOK';ui.hint.textContent='Walk to your team entry to activate your flag slot';}
  else if(s.waiting){ui.status.textContent='WAITING FOR TEAMS';ui.hint.textContent='Two teams must check in at their Rooks';}
  else {
   ui.status.textContent=side?'YOU: '+side.toUpperCase()+' · FIRST TO 3':tr(capacity);
   ui.hint.textContent=carried?('CARRYING '+carried.toUpperCase()+' FLAG · '+(s.flags?.[side]?.state==='home'?'RETURN TO YOUR UPPER DECK':'YOUR FLAG MUST BE HOME')):
    side?SIDES.filter(k=>defended(s,k)).map(k=>(k===side?'Yours':k[0].toUpperCase()+k.slice(1))+': '+(s.flags?.[k]?.state||'home')).join(' · '):'Steal one opposing flag and bring it to your Rook';
  }
  ui.leave.hidden=!side;
 }
 function resetScope(){
  clearUniforms();epoch++;state=null;localDrop=false;pendingCapture=null;lastReceipt=null;lastSig='';shown=false;
  root.visible=false;if(ui)ui.h.hidden=true;lastPoll=-Infinity;lastPulse=-Infinity;
 }
 const sameScope=()=>!!scopeKey&&scope()?.key===scopeKey;
 function syncScope(on){
  const next=on?scope():null,key=next?.key||null;
  if(scopeKey!==key){scopeKey=key;resetScope();}
  return next&&key?next:null;
 }
 async function doOp(op,team=null,p=position(),req=null,m=state?.match,gen=epoch,context=scope()){
  const net=selfId(),key=context?.key;
  if(!/^[a-z0-9]{6,20}$/.test(net||'')||!key||scope()?.key!==key||gen!==epoch&&op!=='leave')return null;
  busy=true;
  try{
   if(op!=='state'&&op!=='leave'&&op!=='ko'&&now()-lastPulse>12000){lastPulse=now();try{await refreshPresence();}catch{}}
   if(scope()?.key!==key||gen!==epoch&&op!=='leave')return null;
   const r=await call('isl_ctf',{op,team,match:m||null,reqId:req||undefined,net_id:net,...snapshot(p)});
   if(scope()?.key!==key)return r; // old seat/copy/epoch cannot restore local state
   if(gen!==epoch){
    // A join that committed just as the player left this Harbor must not
    // resurrect its HUD/flags. Release the exact departed match if safe.
    if(op==='join'&&r?.ok&&r.state?.side&&r.state.match){try{await call('isl_ctf',{op:'leave',match:r.state.match,net_id:net,...snapshot(p)});}catch{}}
    return r;
   }
   if(r?.state&&(!context.room||r.state.room===context.room))setState(r.state);
   if(r?.ok&&r.capture&&Number.isFinite(r.gold)&&r.match===m){
    gold(r);if(lastReceipt!==req){lastReceipt=req;toast('FLAG CAPTURED · +100 BOOTY',2500);}
   }
   if(op==='join'&&r?.ok&&r.state?.side&&(!context.room||r.state.room===context.room)){const picked=r.state.side;toast('JOINED '+picked.toUpperCase()+(picked!==team?' · AUTO BALANCED, REPORT TO YOUR ROOK':''),2500);}
   if(op==='capture'){
    if(r?.ok&&r.capture)pendingCapture=null;
    else if(r?.state)pendingCapture=null; // semantic refusal, not uncertain network
   }
   if(!r?.ok&&op!=='state'&&op!=='ko'&&op!=='leave')toast(String(r?.error||'CTF OFFLINE').toUpperCase(),2000);
   return r;
  }catch{if(op!=='state'&&op!=='ko')toast('CTF CONNECTION LOST · RETRY',2000);return null;}
  finally{busy=false;if(gen===epoch&&scope()?.key===key)lastPoll=now();}
 }
 function enqueue(op,team,p,req,m){queued++;const gen=epoch,context=scope();const task=()=>doOp(op,team,p,req,m,gen,context).finally(()=>queued--);chain=chain.then(task,task);return chain;}
 function act(q){
  if(!active||!sameScope()||!q||q.disabled||busy||queued)return;
  const p=position();if(!p?.ground||!p.alive||p.air)return;
  if(q.op==='capture'){pendingCapture||={req:requestId(),match:state.match};return enqueue('capture',null,p,pendingCapture.req,pendingCapture.match);}
  else return enqueue(q.op,q.team,p,null,state?.match);
 }
 function leave(silent=false){
  if(!sameScope()||leaving||!state?.side||!state.match)return false;
  const m=state.match,p=position();localDrop=true;leaving=true;syncUniforms();
  enqueue('leave',null,p,null,m).then(r=>{if(r?.ok&&!silent)toast('LEFT CAPTURE THE FLAG',1800);}).finally(()=>{leaving=false;});
  return true;
 }
 function exit(){if(state?.side)leave(true);resetScope();scopeKey=undefined;active=false;}
 function ko(p=position()){
  if(!mine())return false;localDrop=true;pendingCapture=null;if(p?.air){const floor=typeof p.groundY==='function'?p.groundY():p.groundY;p={...p,ground:p.ground&&Number.isFinite(floor)&&Math.abs(p.y-floor)<=4,y:floor??p.y};}enqueue('ko',null,p?{...p,alive:false}:null,null,state.match);return true;
 }
 function respawn(){
  if(!mine())return false;const b=bases[state.side];if(!b)return false;
  respawnAt?.(b.entry,b.yaw);return true;
 }
 // Resolve by network identity, including spectators seeing the match.
 // A remote actor can be parked or rebuilt between server replies.
 const uniforms=new Map();
 let uniformUntil=-Infinity;
 function clearUniforms(){
  for(const [actor] of uniforms)actor.setRookTeam(null);
  uniforms.clear();
 }
 function syncUniforms(){
  if(!actorFor)return;
  if(!active||state?.phase!=='live'||now()>uniformUntil){
   if(uniforms.size)clearUniforms();
   return;
  }
  const id=selfId(),players=state.players||[];
  for(const [actor,slot] of uniforms){
   const net=slot.net;
   if(actorFor(net)!==actor||!(net===id?state.side===slot.side&&!leaving:players.some(p=>p.net===net&&p.side===slot.side&&occupied(state,p.side)))){
    actor.setRookTeam(null);uniforms.delete(actor);
   }
  }
  for(const p of players){
   if(p.net===id||!occupied(state,p.side))continue;
   const actor=actorFor(p.net);
   if(actor?.setRookTeam&&!uniforms.has(actor)){actor.setRookTeam(p.side);uniforms.set(actor,{net:p.net,side:p.side});}
  }
  if(state.side&&!leaving){
   const actor=actorFor(id);
   if(actor?.setRookTeam&&!uniforms.has(actor)){actor.setRookTeam(state.side);uniforms.set(actor,{net:id,side:state.side});}
  }
 }
 function render(){
  syncUniforms();
  root.visible=shown&&!!state;
  if(!root.visible)return;
  for(const side of SIDES){
   const f=state.flags?.[side],m=models[side];let p=null,held=false;
   if(!defended(state,side)||state.phase==='finished'){m.visible=false;continue;}
   if(f?.state==='home')p=bases[side].home;
   else if(f?.state==='dropped')p=f;
   else if(f?.state==='held'&&f.holder){held=true;p=f.holder===selfId()?(localDrop?null:position()):peerPosition(f.holder);}
   m.visible=!!p&&[p.x,p.y,p.z].every(Number.isFinite);
   if(m.visible){m.position.set(p.x+(held?.3:0),p.y+(held?1.15:0),p.z);m.rotation.y=held?(p.yaw||0)+Math.PI/4:0;m.scale.setScalar(held?.8:1);}
  }
  const seen=new Set();
  if(state.phase==='live')for(const p of state.players||[]){
   const pos=p.net===selfId()?position():peerPosition(p.net);if(!pos||!pos.ground&&p.net===selfId())continue;
   let r=rings.get(p.net);if(!r){r=new THREE.Mesh(ringGeo,ringMats[p.side]||ringMats.red);r.rotation.x=-Math.PI/2;rings.set(p.net,r);root.add(r);}
   r.material=ringMats[p.side]||ringMats.red;r.position.set(pos.x,pos.y+.045,pos.z);r.visible=true;seen.add(p.net);
  }
  for(const [id,o] of rings)if(!seen.has(id)){o.removeFromParent();rings.delete(id);}
 }
 function tick(on){
  const context=syncScope(on);active=!!context;const p=position(),near=!!p&&SIDES.some(s=>Math.hypot(p.x-bases[s].entry.x,p.z-bases[s].entry.z)<85);
  shown=active&&(near||!!state?.side);drawHUD();render();
  if(!active||busy||queued)return;
  // One cold state read on every Harbor join to recover a brief reconnect;
  // no idle per-frame or global poll when away from the Rooks.
  // Keep known live scores fresh even if a spectator walks away. Once the
  // round ends, remote idle players again make no extra polls.
  const live=state?.phase==='live';
  // The authenticated modern Harbor beat carries only a room-scoped
  // live bit. It warrants a state lookup, not any local score/team change.
  const notice=context.live===true;
  if(!shown&&!live&&!notice&&lastPoll!==-Infinity)return;
  const gap=state?.side?4000:near||live||notice?10000:30000;
  if(now()-lastPoll<gap)return;
  if(pendingCapture&&pendingCapture.match===state?.match){enqueue('capture',null,p,pendingCapture.req,pendingCapture.match);return;}
  return enqueue('state',null,p,null,state?.match);
 }
 function prompt(){if(!active||!sameScope())return null;const q=ctfPrompt(state,position(),bases,selfId()),gen=epoch;if(!q&&busy)return null;return q?{...q,key:'E',primary:!q.disabled,fn:q.disabled?undefined:()=>{if(gen===epoch)return act(q);}}:null;}
 function blips(){
  if(!sameScope()||!shown||!state)return[];
  return SIDES.flatMap(side=>{const m=models[side];return m.visible?[{side,x:m.position.x,z:m.position.z}]:[];});
 }
 return{tick,exit,prompt,act,leave,ko,respawn,mine,carry,escort,relation,blips,get state(){return sameScope()?state:null;},root};
}
