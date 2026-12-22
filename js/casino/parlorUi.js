import { CLUB_ON } from '../island/casinoData.js';
import {getRoom,occupy,presentRoom} from '../island/clubPlay.js';
const TITLE={club_draw_1:'Pearl’s table',club_draw_2:'Red Jack’s table',club_tap:'High Seas Bar',club_bess:'The Copper Bar',casino_blackjack_2:'Five-seat blackjack',casino_dice_2:'Dead Man’s Dice'};
const css=`
.dbl{position:fixed;inset:0;z-index:2147483600;color:#ffe7bd;pointer-events:none;font:600 14px/1.32 system-ui;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:calc(10px + env(safe-area-inset-top)) 8px calc(12px + env(safe-area-inset-bottom));box-sizing:border-box;background:linear-gradient(#09060683,transparent 20%,transparent 74%,#0603088a)}
.dbl .cap,.dbl .moves{pointer-events:auto;display:flex;flex-wrap:wrap;gap:7px;align-items:center;justify-content:center;width:max-content;max-width:min(96vw,840px);border:1px solid #b68b50;border-radius:14px;background:linear-gradient(130deg,#21120deb,#0b181bf5);box-shadow:0 4px 20px #0006;box-sizing:border-box;padding:8px 12px}
.dbl .cap{justify-content:space-between;gap:15px}.dbl .cap strong{display:block;font:600 clamp(15px,2vw,21px) Georgia;letter-spacing:.015em}
.dbl small{font:600 11px/1.35 system-ui;color:#f5d598;letter-spacing:.055em}.dbl button{margin:0;cursor:pointer;min-height:43px;min-width:43px;font:700 14px system-ui;border:1px solid var(--action-line,#957542);background:var(--action-fill,#112431);color:var(--action-ink,#ffe9be);border-radius:var(--action-radius,9px);padding:6px 13px;touch-action:manipulation}
.dbl button:hover,.dbl button:focus-visible{outline:2px solid var(--action-focus,#fff1c1)}.dbl button.lead{background:var(--action-primary,linear-gradient(#f0cd82,#c4924b));border-color:var(--action-primary-line,#f0cd82);color:var(--action-primary-ink,#201612)}.dbl button.hot{background:var(--action-danger,#872b29);border-color:var(--action-danger-line,#c78173);color:var(--action-danger-ink,#ffe1d5)}
.dbl button:disabled{opacity:.55;cursor:wait}.dbl .status{flex-basis:100%;text-align:center;max-width:680px;overflow-wrap:anywhere}.dbl .clock{font-variant-numeric:tabular-nums;min-width:22px;color:#ffda7a}
.dbl .moves:empty{display:none}.dbl button[data-id=leave]{min-width:44px;font-size:19px}
@media(max-width:560px),(max-height:490px){.dbl .moves,.dbl .cap{padding:6px 8px;gap:5px}.dbl,.dbl button{font-size:12px}.dbl small{font-size:10px}.dbl .cap strong{font-size:15px}.dbl button{padding:4px 9px;min-height:39px}.dbl{padding-top:5px;padding-bottom:6px}.dbl .cap{gap:10px}}
.dbl .cap,.dbl .moves{background:linear-gradient(150deg,#182a36f5,#0e1922f7);border-color:#b29159;box-shadow:0 4px 18px #0006;border-radius:12px}
.dbl .cap strong{font:750 clamp(13px,2vw,18px)/1.25 system-ui;color:#fff0cb}
.dbl small{letter-spacing:.035em;color:#d4c6ad}
.dbl .status{font:600 12px/1.4 system-ui;color:#f1dfbd}
.dbl .clock{padding:4px 6px;border:1px solid #826a45;border-radius:6px;background:#0c1b24}
@media(pointer:coarse){.dbl button{min-height:44px;min-width:44px}}
`;
const quote=s=>String(s??'').replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'})[c]);
const act=(op,name,kind='')=>'<button type="button" data-id="'+op+'" class="'+kind+'">'+name+'</button>';
export function roomControls(r,selection){
 const p=r.seats.find(q=>q.me),game=r.game;
 let hint='',controls='';
 const move=(op,title,style)=>controls+=act(op,title,style);
 if(!p){
   hint='Watching · '+r.seats.length+' of '+r.capacity+' seats occupied';
   if(r.seats.length<r.capacity)move('join','Take a seat','lead');
 }else if(r.phase==='show'){
   hint=r.result+(p.playing?'  ·  '+(p.move||''):'');
 }else if(r.phase==='open'||r.phase==='count'){
   const rules={draw:'Five-card draw · Ante 2 · Exchange up to 3 · Bet 6 or check',bar:'Lock 6, 5, 4 in order. Highest cargo wins in three rolls.',blackjack:'Shared dealer · Stake 2 · Dealer stands at 17',dice:'Everyone bets 2 chips on the same roll.'};
   hint=p.ready?'Taking seats · Other captains can still join':rules[game];
   if(!p.ready)move('ready',r.round?'Next round':'Ready','lead');
   if(game==='bar'){move('lime','Lime ice');move('grog','Spiced grog');}
 }else if(!p.playing||p.fold)hint='Watching this hand · Join the next round';
 else if(p.done)hint='Waiting for the other seats · '+p.move;
 else if(r.phase==='draw'){
   hint='Tap your cards to exchange up to three · '+selection.length+' selected';
   move('swap',selection.length?'Draw '+selection.length:'Stand pat','lead');
   if(selection.length)move('reset','Clear');
 }else if(r.phase==='openBet'){
   hint='Pot '+r.pot+' · One fixed bet';
   move('check','Check');move('bet','Bet 6','lead');
 }else if(r.phase==='call'){
   hint='Pot '+r.pot+' · Match the bet or fold';
   move('fold','Fold','hot');move('call','Call 6','lead');
 }else if(r.phase==='hit'){
   hint='Get closer to 21 than the dealer';move('hit','Hit','lead');move('stay','Stand');if(p.cards.length===2)move('double','Double');
 }else if(r.phase==='pick'){
   hint='Stake 2 · Under or over returns 4, seven returns 8, doubles return 10';
   for(const [v,name] of [['under','Under 7'],['seven','Seven'],['over','Over 7'],['doubles','Doubles']])move(v,name);
 }else if(r.phase==='roll'){
   hint='Ship 6 · Captain 5 · Crew 4 · '+(p.roll?.total?'Cargo '+p.roll.total:'Lock in order');
   move('roll','Roll '+(p.rolls+1)+' of 3','lead');if(p.roll?.total)move('keep','Keep '+p.roll.total);
 }
 return {hint,controls};
}
export function createParlor({tableView,pvp=()=>null,transport=null,mode='LIVE',sfx=null}={}){
 let session=null;
 function close(){
   const s=session;if(!s)return;
   session=null;clearTimeout(s.timer);clearInterval(s.clock);s.detach?.();s.el.remove();
   if(s.joined)Promise.resolve(s.request({op:'leave',station:s.id})).catch(()=>{});
 }
 function open(id, leave, worldEye = false){
   if(session)return;
   const el=document.createElement('div');el.className='dbl on';el.id='doubloon-table-ui';el.classList.toggle('world-eye',worldEye);el.setAttribute('role','dialog');el.setAttribute('aria-label',TITLE[id]);
   const s=session={el,id,leave,selection:[],busy:false,joined:false,old:'',error:'',room:null};
   const me=()=>s.room?.seats.find(p=>p.me);
   s.request=transport||(async body=>{
     const p=pvp?.();
     if(!p?.inv?.call)return {ok:false,error:'Connect to the harbor to take a live seat'};
     return p.inv.call('casino_room',{...body,name:String(p.name||'Captain').slice(0,16)});
   });
   el.innerHTML='<style>'+css+'</style><div class="cap"><div><strong>'+TITLE[id]+'</strong><small class="meta"></small></div><span class="clock"></span>'+act('leave','×')+'</div><div class="moves"></div>';
   document.body.appendChild(el);
   const meta=el.querySelector('.meta'),moves=el.querySelector('.moves'),clock=el.querySelector('.clock');
   const leaveButton=el.querySelector('[data-id=leave]');
   leaveButton.setAttribute('aria-label','Leave table');leaveButton.focus({preventScroll:true});
   function timer(){
     const left=(s.room?.end||0)-(Date.now()+s.skew);
     clock.textContent=left>0?Math.ceil(left/1000)+'s':'';
   }
   function paint(){
     const r=s.room,p=me();
     const {hint,controls}=r?roomControls(r,s.selection):{hint:'Joining the table…',controls:''};
     meta.textContent=mode+(r?' · '+r.seats.filter(x=>!x.bot).length+' PLAYER'+(r.seats.filter(x=>!x.bot).length===1?'':'S')+' · '+(p?p.chips+' TABLE CHIPS':'WATCHING'):'');
     const html='<div class="status" role="status">'+quote(s.error||hint)+'</div>'+(s.error&&!r?act('retry','Reconnect'):controls);
     if(s.old!==html){s.old=html;moves.innerHTML=html;}
     for(const b of moves.querySelectorAll('button'))b.disabled=s.busy;
     timer();
   }
   function pick(i){
     if(s.busy||s.room?.phase!=='draw'||me()?.done||!me()?.playing)return;
     if(s.selection.includes(i))s.selection=s.selection.filter(v=>v!==i);
     else if(s.selection.length<3)s.selection.push(i);
     s.error='';presentRoom(s.room,s.selection);paint();
   }
   async function send(op){
     if(session!==s)return;
     if(s.busy){if(op!=='sync')s.queue=op;return;}
     clearTimeout(s.timer);s.busy=true;
     const r=s.room,p=me();
     const body={station:id,op,phase:r?.phase,round:r?.round,seq:p?.seq,cards:[...s.selection]};
     if(op!=='sync')paint();
     try{
       const reply=await s.request(body);
       if(session!==s){if(op==='join'&&reply?.ok)await s.request({op:'leave',station:id});return;}
       if(!reply?.ok||!reply.room)throw new Error(reply?.error||'Shared table offline');
       const next=reply.room;s.error=reply.error||'';
       if(next.round!==r?.round||next.phase!==r?.phase||next.seats.find(q=>q.me)?.done)s.selection=[];
       if(next.round!==r?.round||op==='roll'||op==='swap')sfx?.(next.game==='bar'||next.game==='dice'?'dice':'card');
       s.room=next;s.joined=!!me();s.skew=next.now-Date.now();
       presentRoom(next,s.selection);
     }catch(e){
       s.error=String(e?.message||'Connection interrupted').slice(0,115);
     }finally{
       s.busy=false;
       if(session===s){
         paint();
         const q=s.queue;s.queue=null;
         if(q&&r?.phase===s.room?.phase&&r?.round===s.room?.round)send(q);
         else s.timer=setTimeout(()=>send(s.room?'sync':'join'),s.error?3500:document.hidden?6000:1150);
       }
     }
   }
   el.onclick=e=>{
     const op=e.target.closest('[data-id]')?.dataset.id;if(!op)return;e.stopPropagation();
     if(op==='leave')return leave();
     if(op==='lime'||op==='grog'){getRoom(id).drink=op;presentRoom(s.room);return;}
     if(op==='reset'){s.selection=[];presentRoom(s.room,[]);paint();return;}
     if(op==='retry'&&!s.detach)return leave();
     send(op==='retry'?'join':op);
   };
   s.pick=pick;s.detach=occupy(id,{...tableView,worldEye},pick);
   if(!s.detach){s.error='The 3D table has not loaded. Leave and approach the table again.';paint();return;}
   s.clock=setInterval(timer,200);send('join');
 }
 function onKey(e){
   const s=session;if(!s||e.type!=='keydown'||e.repeat)return true;
   if(e.code==='Escape'){s.leave();return true;}
   if(/^Digit[1-5]/.test(e.code))s.pick(+e.code[5]-1);
   if(e.code==='Tab'){
     const choices=[...s.el.querySelectorAll('button:not(:disabled)')];
     const i=choices.indexOf(document.activeElement);
     choices[i<0?(e.shiftKey?choices.length-1:0):(i+(e.shiftKey?-1:1)+choices.length)%choices.length]?.focus();
   }else if((e.code==='Space'||e.code==='Enter')&&s.el.contains(document.activeElement))document.activeElement.click();
   return true;
 }
 return {get active(){return !!session;},open,onKey,close};
}
export const sharedStation=id=>CLUB_ON && Object.hasOwn(TITLE,id);
