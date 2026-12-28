import {RAID_TERMINAL} from './raidAuthority.js';
// Dedicated shared battle HUD. All progress comes from checked snapshots.
export function createRaidHud({join,leave,choose,attack,weapon=()=> 'strike',accountEligible=()=>true}){
 let panel=null,signature='',lastPortrait=null;
 function build(){
  panel=document.createElement('aside');panel.id='pfp-raid-hud';panel.setAttribute('aria-label','Shared Thornwatch battle');
  panel.style.cssText='position:fixed;z-index:46;top:max(7px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);width:min(286px,44vw);box-sizing:border-box;color:#f8ead0;background:#10232ff8;border:1px solid #bfa15d;border-radius:10px;padding:6px 9px;box-shadow:0 4px 18px #0006;font:600 11px system-ui;text-align:center;'
  lastPortrait=null;
  panel.innerHTML='<div style="font-size:14px;color:#f5d99b;letter-spacing:.06em">⚔ THORNWATCH SIEGE</div><small data-raid-line style="display:block;margin:4px 0"></small><div style="display:flex;align-items:center;justify-content:space-between;margin-top:5px"><small>POWDER DOOR</small><span data-raid-door></span></div><div style="height:7px;background:#0b141b;border:1px solid #bfa15d;border-radius:8px;overflow:hidden"><div data-raid-door-fill style="height:100%;background:#dbb86b"></div></div><small data-raid-note style="display:block;color:#bdcbd2;margin:5px 0"></small><div data-raid-buttons style="display:flex;gap:5px;flex-wrap:wrap;justify-content:center"></div>';
  const buttons=panel.querySelector('[data-raid-buttons]');
  for(const [id,label,fn] of [['join','JOIN DEFENCE',join],['strike','CUTLASS',()=>choose('strike')],['shot','MUSKET',()=>choose('shot')],['attack','ATTACK',attack],['leave','LEAVE BATTLE',leave]]){
   const b=document.createElement('button');b.type='button';b.dataset.raidAction=id;b.textContent=label;
   b.style.cssText='min-height:40px;padding:5px 8px;border:1px solid #a88d51;border-radius:7px;background:#183847;color:#ffdf97;font:700 11px system-ui;cursor:pointer;';
   b.addEventListener('pointerdown',e=>e.stopPropagation());b.addEventListener('click',e=>{e.stopPropagation();fn();});buttons.append(b);
  }
  document.body.append(panel);
 }
 function clear(){panel?.remove();panel=null;signature='';}
 function paint(s){
  const snap=s?.snapshot;
  if(!snap||(!s.supported&&!(s.active&&RAID_TERMINAL.has(snap.phase)))||(!s.active&&RAID_TERMINAL.has(snap.phase))){clear();return;}
  if(!panel)build();
  const portrait=innerWidth<=600&&innerHeight>innerWidth;if(portrait!==lastPortrait){lastPortrait=portrait;panel.style.top=portrait?'max(105px,17%)':'max(7px,env(safe-area-inset-top))';panel.style.width=portrait?'min(270px,84vw)':'min(286px,44vw)';}
  const a=snap.actors.find(x=>x.id===s.actor),remaining=snap.enemies.filter(x=>x.hp>0).length;
  const seconds=Math.max(0,Math.ceil(((snap.phase==='waiting'?snap.startsAt:snap.endsAt)-(s.serverNow||snap.serverNow))/1000));
  const elapsed=snap.arrival?Math.max(0,(s.serverNow||snap.serverNow)-snap.arrival.scheduledAt):0;
  const waitingLine=!snap.arrival?'ASSEMBLING DEFENDERS':elapsed<Math.min(...snap.arrival.lanes.map(l=>l.approachMs))?'PILLY FLEET APPROACHING':elapsed<Math.max(...snap.arrival.lanes.map(l=>l.approachMs+3500+l.swimMs))?'RAIDERS LANDING':elapsed<Math.max(...snap.arrival.lanes.map(l=>l.readyMs))?'RAIDERS MARCHING':'DEFEND THORNWATCH';
  const sig=[waitingLine,snap.raidId,snap.phase,snap.doorHp,snap.wave,remaining,a?.hp,s.active,s.eligible,s.busy,s.stale,s.message,seconds,weapon(),accountEligible()].join('|');
  if(sig===signature)return;signature=sig;
  const q=k=>panel.querySelector(k);
  q('[data-raid-line]').textContent=({waiting:waitingLine+' · '+seconds+'s',live:'WAVE '+snap.wave+'/3 · '+remaining+' PILLY LEFT · '+seconds+'s',won:'VICTORY · THORNWATCH HELD',lost:'DEFEAT · DOOR BREACHED',expired:'BATTLE ENDED · TIME EXPIRED',cancelled:'BATTLE STOPPED'})[snap.phase];
  q('[data-raid-door]').textContent=snap.doorHp+' / 300';q('[data-raid-door-fill]').style.width=(snap.doorHp/3)+'%';

  q('[data-raid-note]').textContent=s.stale?'Connection stalled · waiting for server':s.message||(RAID_TERMINAL.has(snap.phase)?(snap.receipt?'Server outcome recorded':'Battle ended on server'):s.active?(a?.hp<=0?'Defeated · wait for outcome or leave':snap.phase==='waiting'?'Hold the fort until the raiders arrive':'R / RT attack · Q switch · move + aim'):accountEligible()!==true?'This account cannot join until wallet/save synchronization is supported.':'Travel to Thornwatch · up to 8 defenders · contribute to earn rewards');
  for(const b of panel.querySelectorAll('button')){
   const k=b.dataset.raidAction,selected=(k==='shot'||k==='strike')&&k===weapon();
   b.hidden=k==='join'?s.active||!s.eligible:k==='leave'?(!s.active||!RAID_TERMINAL.has(snap.phase)):!s.active||RAID_TERMINAL.has(snap.phase);
   b.disabled=k==='join'?!!s.busy:k==='attack'?snap.phase!=='live'||!a?.hp||s.stale:false;
   if(k==='strike'||k==='shot'){b.setAttribute('aria-pressed',String(selected));b.style.background=selected?'#6b5027':'#183847';}
  }
 }
 return {paint,clear};
}

// Rewards are visible only after a verified inbox response; terminal battle
// state is never interpreted as payment or eligibility.
export function createRaidRewardHud({claim,inbox}){
 let panel=null,last='',collapsed=false;
 const clear=()=>{panel?.remove();panel=null;last='';collapsed=false;};
 function paint(s){
  if(!s.verified||!s.rows.length){clear();return;}
  const rows=s.rows.filter(x=>!x.paid).slice(0,4), paid=s.rows.filter(x=>x.paid).slice(0,1);
  if(!rows.length&&!s.recoveryPending&&!s.msg){clear();return;}
  const sig=JSON.stringify([rows,paid,s.busy,s.msg,s.direct,s.recoveryPending,collapsed]);if(sig===last)return;last=sig;
  if(!panel){panel=document.createElement('aside');panel.setAttribute('aria-label','Thornwatch reward chest');panel.style.cssText='position:fixed;z-index:47;right:max(8px,env(safe-area-inset-right));bottom:max(68px,env(safe-area-inset-bottom));width:min(258px,76vw);padding:10px;box-sizing:border-box;background:#10232ff8;color:#f8ead0;border:1px solid #bfa15d;border-radius:9px;font:600 12px system-ui;box-shadow:0 4px 16px #0007';document.body.append(panel);}
  panel.replaceChildren();
  if(collapsed){const open=document.createElement('button');open.type='button';open.textContent='THORNWATCH CHEST'+(rows.length?' · '+rows.length:'');open.style.cssText='min-height:40px;width:100%;border:1px solid #a88d51;border-radius:6px;color:#ffdf97;background:#183847;font:700 12px system-ui';open.onclick=()=>{collapsed=false;last='';paint(s);};panel.append(open);return;}
  const title=document.createElement('strong');title.textContent='THORNWATCH REWARD CHEST';title.style.color='#f5d99b';panel.append(title);
  const close=document.createElement('button');close.type='button';close.setAttribute('aria-label','Minimize reward chest');close.textContent='−';close.style.cssText='float:right;min-height:40px;min-width:40px;margin:-5px -4px 0 4px;border:1px solid #a88d51;border-radius:6px;color:#ffdf97;background:#183847';close.onclick=()=>{collapsed=true;last='';paint(s);};panel.append(close);
  const details=document.createElement('div');details.textContent=s.msg||(s.direct?'Server-confirmed rewards':'Account reward synchronization unavailable');details.style.margin='6px 0';panel.append(details);
  for(const row of [...rows,...paid]){const b=document.createElement('button');b.type='button';b.style.cssText='min-height:40px;width:100%;margin:3px 0;border-radius:6px;border:1px solid #a88d51;color:#ffdf97;background:#183847;font:700 12px system-ui';b.disabled=s.busy||!s.direct;b.textContent=row.paid?'PAID · CHECK RECEIPT':'CLAIM 500 BOOTY + 250 XP';b.onclick=()=>claim(row);panel.append(b);}
  const refresh=document.createElement('button');refresh.type='button';refresh.textContent='REFRESH';refresh.style.cssText='min-height:40px;margin-top:4px;border:1px solid #a88d51;border-radius:6px;color:#ffdf97;background:#183847';refresh.disabled=s.busy;refresh.onclick=inbox;panel.append(refresh);
 }
 return {paint,clear};
}
