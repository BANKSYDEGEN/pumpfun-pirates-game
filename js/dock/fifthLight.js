import * as THREE from 'three';
import {campaignTr as ct, language, onLanguageChange} from '../i18n.js';
import {onPadMode,restorePadFocus,padActive} from '../gamepad.js';
import {jobs,locate,shirts,near,chapterFor} from './fifthLightCampaign.js';
import {cue,earned,playScene,drawChart} from './drownedBellScenes.js';
import {beacons} from './lights.js';
import {watchCast} from './fifthLightCast.js';
import {receiveVoyage} from './voyageEvents.js';
import {fitToWatch} from './harborFilms.js';
import {restoreFifthLight,reduceFifthLight,storyKey,storySkipKey} from './fifthLightLocal.js';

function evidenceCache(scene){
 const root=new THREE.Group(),wood=new THREE.MeshLambertMaterial({color:0x713c22}),brass=new THREE.MeshLambertMaterial({color:0xc5a264}),parts=[];
 function bar(mat,w,h,d,x,y,z){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);root.add(o);parts.push(o);}
 bar(wood,.72,.39,.49,0,.21,0);bar(brass,.74,.04,.51,0,.32,0);
 for(const x of [-.24,.24])bar(brass,.054,.41,.51,x,.215,0);
 bar(brass,.095,.108,.53,0,.282,0);root.visible=false;root.name='Story · evidence';scene.add(root);
 return {move(p,ground){root.visible=!!p;if(p)root.position.set(p.x,(p.y??ground(p.x,p.z))+.045,p.z);},
 dispose(){root.removeFromParent();parts.forEach(p=>p.geometry.dispose());wood.dispose();brass.dispose();}};
}
export function installVoyage(ctx){
 const {world,walker,scope,live,blocked,foot,toast}=ctx;
 let starterStatus='',starterRedeemed=false;
 let owner='',state=restoreFifthLight(null),loc={},active=true,epoch=0,open=false,expanded=false,busy=false,playing=null,scenePending=null,last='',timer=0,selected='',error='',replays=false,chart=false,skip=false,wait=false,wasLive=false,padFocus=false,localeRefresh=false;
 const host=document.createElement('div'),panel=document.createElement('section');
 host.style.cssText='position:fixed;left:max(10px,env(safe-area-inset-left,0px));z-index:24;pointer-events:none;top:130px';
 panel.id='first-voyage-journal';panel.dataset.campaignJournal='1';panel.setAttribute('aria-label',ct('The Fifth Light')+' · '+ct('Chapter One'));
 panel.style.cssText='width:min(272px,66vw);font:13px/1.4 system-ui;color:#f8ead1;background:#091c26f5;border-radius:10px;border:1px solid #ba914c99;box-shadow:0 5px 16px #0004;pointer-events:auto;padding:7px;box-sizing:border-box;overflow:auto;overscroll-behavior:contain';
 host.append(panel);document.body.append(host);host.hidden=true;
 const q={id:'voyage_offer',kind:'voyage_offer',r:3.2,x:0,z:0,mapHidden:true,src:{hidden:()=>loc.sea||!canTalk()||busy||wait||!!playing},get label(){return (state.accepted?ct(loc.action):ct('Talk to {name}',{name:ct(loc.label||'')}))?.toLocaleUpperCase(language())}};
 world.footInteract.push(q);
 const cast=ctx.anchors?.scene?watchCast(ctx.anchors,(x,z)=>world.ground(x,z)):null;let cache=null;
 function canTalk(){return active&&live()&&!blocked()&&!!loc.close&&!!loc.op;}
 // The expanded tracker stays nonmodal. Only an explicit controller log
 // request on land enters the standalone controls.
 function focusContext(){
  const w=walker.w;
  return active&&live()&&scope()===owner&&foot()&&w.active&&!w.air&&!w.body?.air&&!w.swim&&!w.body?.swim&&!w.ride&&!w.rest&&!blocked()&&!document.hidden&&!busy&&!playing;
 }
 function standalonePadReady(){if(!focusContext())return false;const at=current();return !at.close||!at.op;}
 function fitPanel(y=parseFloat(host.style.top)||130){
  // Reserve the controller's bottom hint, including safe-area, only while
  // focused; the passive tracker keeps its existing viewport and placement.
  const reserve=padFocus||(open&&language()!=='en'&&padActive());
  panel.style.maxHeight='calc(100dvh - '+(y+(reserve?56:12))+'px'+(reserve?' - env(safe-area-inset-bottom,0px)':'')+')';
  if(!padFocus)panel.style.scrollPaddingBlock=reserve?'7px':'';
 }
 function leavePadFocus(){
  if(!padFocus)return;
  padFocus=false;panel.dataset.campaignPad='0';panel.style.scrollPaddingBlock='';fitPanel();
  if(panel.contains(document.activeElement))document.activeElement.blur();
  last='';
 }
 const unsubPad=onPadMode(on=>{if(!on)leavePadFocus();fitPanel();});
 const unsubLocale=onLanguageChange(()=>{
  // Rendering is display-only: don't advance, re-locate, replay or write progress.
  // Retain the same focused control (including an NPC answer) across repaint.
  localeRefresh=true;last='';timer=0;fitPanel();
  if(active&&live()&&scope()===owner&&!blocked()&&!document.hidden&&!playing&&!host.hidden)render();
 });
 function account(){
  const id=scope();if(id===owner)return;
  leavePadFocus();epoch++;owner=id;starterStatus='';starterRedeemed=false;busy=false;open=false;expanded=false;wait=false;scenePending=null;chart=false;selected='';error='';last='';loc={};
  playing?.();cast?.clear();cache?.move(null);state=restoreFifthLight(null);skip=false;
  try{state=restoreFifthLight(JSON.parse(localStorage.getItem(storyKey(id))));skip=localStorage.getItem(storySkipKey(id))==='1';}catch{}
 }
 function apply(event){
  const old=state;state=reduceFifthLight(state,{stage:old.stage,...event});if(old===state)return false;
  error='';leavePadFocus();
  try{localStorage.setItem(storyKey(owner),JSON.stringify(state));}catch{error='Could not save this journal on this device.';}
  if(!skip)scenePending=cue({...old,cycle:0},{...state,cycle:0})||scenePending;
  if(old.stage!==state.stage){const chapter=chapterFor(state.stage);toast((state.stage===9?ct('CHAPTER TWO UNLOCKED'):state.stage===21?ct('CHAPTER THREE UNLOCKED'):ct(chapter.title))+' · '+ct(jobs[state.stage]?.title||'Story complete'),2300);open=false;wait=false;selected='';chart=false;}
  last='';timer=0;return true;
 }
 function current(){return locate(ctx,state,selected);}
 function ask(){
  if(!active||!live()||blocked()||busy||playing)return;
  account();loc=current();if(!canTalk())return;leavePadFocus();wait=false;open=true;expanded=true;error='';last='';fitPanel();render();
  panel.querySelector('[data-primary]')?.focus({preventScroll:true});
 }
 function close(){leavePadFocus();open=false;expanded=false;replays=false;chart=false;wait=!!loc.close;fitPanel();last='';timer=0;}
 async function act(op,value=null){
  if(!active||!live()||blocked()||!open||busy)return;
  account();const at=current();if(!at.close||at.op!==op||at.key!==loc.key||op==='lamp'&&at.value!==value){close();return;}
  const stamp=epoch,stage=state.stage,ownerProof=ctx.ownerProof?.()||(()=>true);
  if(stage===0&&['accept','claim','return'].includes(op)){
   busy=true;error='';last='';render();
   let r;try{r=await ctx.starterShirt(op==='claim'?value:null,op==='claim'?'':op);}catch{}
   if(!active||stamp!==epoch||scope()!==owner)return;
   busy=false;last='';if(!ownerProof()){error='Your account changed. Confirm the action again.';return;}
   if(op==='return'&&r?.ok===false&&r.reason==='account_reward_waiting_sync'){error='Starter payout awaiting account sync. Retry later; no payment confirmed.';return;}
   if(!apply({stage,op,near:true,receipt:r})){error='The shirt counter could not confirm this action. Try again when connected.';return;}
   if(op==='return'&&r?.reward?.protocol==='voyage_starter_reward_v1')paidStarter(r.reward);
   open=false;wait=false;return;
  }
  if(op==='inspectGear'&&value!==at.value)return;
  if(op==='stamp'&&at.answers&&!at.answers.some(([v])=>v===value))return;
  if(op==='stamp'&&!at.answers&&value!==at.value)return;
  if(op==='stamp'&&at.key==='glass')ctx.bearing?.();
  if(!apply({stage,op,value,near:true,step:state.step,hull:ctx.hull()})){if(op==='stamp'){error='That answer does not fit the evidence. Read the clue and try again.';last='';}return;}
  open=false;wait=false;
 }
 function paidStarter(r){
  starterRedeemed=true;
  starterStatus=r.alreadyPaid?ct('Starter reward already paid'):ct('Starter mission paid')+' · +'+r.bootyEarned+' '+ct('Booty')+' · +'+r.xpEarned+' XP';
  last='';timer=0;toast(starterStatus,3500);
 }
 async function redeemStarter(){
  if(!active||!live()||blocked()||busy||playing||state.stage===0||starterRedeemed||scope()!==owner)return;
  const stamp=epoch,proof=ctx.ownerProof?.()||(()=>true);
  busy=true;error='';last='';render();
  let r;try{r=await ctx.starterShirt(null,'redeem');}catch{}
  if(!active||stamp!==epoch||scope()!==owner)return;
  busy=false;last='';timer=0;
  if(!proof()){error='Your account changed. Confirm the action again.';return;}
  // A later device journal stage is not a payment receipt.
  if(r?.reward?.protocol==='voyage_starter_reward_v1')paidStarter(r.reward);
  else if(r?.ok===false&&r.reason==='account_reward_waiting_sync')error='Starter payout awaiting account sync. Retry later; no payment confirmed.';
  else starterStatus=ct('No confirmed starter reward to redeem yet.');
 }
 // Cinematics never grant combat immunity. Keep normal progress and
 // journal replay available, and only start/continue in the same existing
 // quiet protected on-foot context used by First Voyage.
 function watchReady(){
  return !!(active&&live()&&scope()===owner&&foot()&&!blocked()&&!document.hidden&&!busy&&!ctx.activity?.()?.arena&&ctx.watchState&&fitToWatch(ctx.watchState()));
 }
 function show(s,manual=false){
  if(!s||playing)return;
  if(!watchReady()){
   if(manual){error='Watch scenes when safely ashore with your ship moored.';last='';}
   return;
  }
  // Only consume the exact pending film after a safe start. A manual replay
  // of another earned film cannot erase a deferred automatic scene.
  if(scenePending===s)scenePending=null;
  leavePadFocus();open=false;error='';panel.hidden=true;playing=playScene(host,s,()=>{playing=null;last='';timer=0;},ctx.toll);
 }
 function node(tag,txt,css=''){const el=document.createElement(tag);el.textContent=txt;el.style.cssText=css;panel.append(el);return el;}
 function button(txt,fn,primary=false,key=''){
  const b=node('button',txt,'display:block;width:100%;text-align:left;border:0;min-height:40px;padding:6px 9px;cursor:pointer;border-radius:6px;font:600 13px/1.28 system-ui;margin:2px 0;'+(primary?'background:#f3ce83;color:#0c2630':'background:#173542;color:#f7e6c4'));
  b.type='button';if(primary)b.dataset.primary='1';if(key)b.dataset.journalControl=key;
  for(const e of ['pointerdown','mousedown','touchstart','touchend','pointerup'])b.addEventListener(e,x=>x.stopPropagation());
  b.onclick=e=>{e.preventDefault();e.stopPropagation();if(padFocus&&!focusContext()){leavePadFocus();return;}fn();};return b;
 }
 function render(){
  const job=jobs[state.stage],action=loc.close&&loc.op,signature=[language(),starterStatus,starterRedeemed,state.stage,state.step,state.accepted,state.shirt,state.cask,state.lamps.join(),state.fort.join(),loc.label,loc.task,action,selected,open,expanded,padFocus,error,busy,replays,chart,skip,wait,scenePending?.id].join('/');
  if(last===signature)return;
  const prior=(padFocus||localeRefresh||(open&&language()!=='en'&&padActive()))&&panel.contains(document.activeElement)?document.activeElement:null;
  const priorKey=prior?.dataset.journalControl;localeRefresh=false;
  last=signature;panel.replaceChildren();panel.hidden=false;panel.dataset.offerOpen=open?'1':'0';panel.dataset.campaignPad=padFocus?'1':'0';
  const chapter=chapterFor(state.stage);panel.setAttribute('aria-label',ct(chapter.title)+' · '+ct('Chapter '+chapter.n));
  const toggle=button(ct('MISSIONS')+(expanded?' ▴':' ▾'),()=>{if(expanded)close();else{expanded=true;last='';}},false,'missions');
  if(padFocus)toggle.dataset.journalFocus='campaign-close';
  toggle.dataset.missionsToggle='1';toggle.setAttribute('aria-expanded',String(expanded));
  if(!expanded)return;
  node('div',ct(chapter.title)+' · '+ct('CHAPTER '+chapter.n),'font-weight:750;color:#f3ce83;padding:5px');
  node('div',job?(state.stage-chapter.start+1)+'/'+chapter.count+' · '+ct(job.title):ct('All three chapters complete'),'font-weight:700;padding:5px');
  node('div',ct('Early access · Device save. Normal activity rewards work. Chapter bonus XP, Booty and free weapon vouchers are pending.'),'font-size:11px;color:#b8dbec;padding:5px');
  if(error)node('div',ct(error),'color:#ffbc99;padding:6px');
  if(busy){node('div',ct('Checking the ship’s log…'),'padding:7px');return;}
  if(job){
   node('div',state.accepted?ct(loc.label):ct(job.name)+' · '+ct(job.place),'font-weight:700;color:#ffd189;padding:5px');
   node('div',state.accepted?ct(loc.task):open?'“'+ct(job.line)+'”':ct('Talk to {name} to start this mission.',{name:ct(job.name)}),'padding:5px');
   if(state.accepted&&job.id==='lights'){
    node('div',ct('{done} / {total} lit',{done:state.lamps.length,total:4}),'padding:5px;color:#a4ebce');
    for(const b of beacons)if(state.lamps.includes(b.id))node('div','✓ '+ct(b.title),'padding:4px');else button((loc.value===b.id?'◆ ':'◇ ')+ct(b.title),()=>{selected=b.id;last='';timer=0;},false,'beacon:'+b.id);
   }
   if(state.accepted&&job.id==='raid')node('div',ct('{done} / {total} different guards defeated',{done:state.fort.length,total:4}),'padding:5px;color:#a4ebce');
   if(state.accepted&&job.steps)node('div',ct('Step')+' '+(state.step+1)+' / '+job.steps.length+(loc.sea?' · '+ct('From the helm'):''),'padding:5px;color:#a4ebce');
   if(state.accepted&&job.id==='intercept')node('div',ct('{done} / {total} escort guards defeated',{done:state.fort.length,total:3}),'padding:5px;color:#a4ebce');
   if(action){
    if(!open&&!wait)button(state.accepted?ct(loc.action):ct('Talk to {name}',{name:ct(loc.label)}),ask,true,'contact');
    if(open){
     if(job.id==='shirt'&&state.accepted&&!state.shirt){for(const [key,label] of Object.entries(shirts))button(ct(label)+' · '+ct('Free'),()=>act('claim',key),true,'shirt:'+key);}
     else if(state.accepted&&loc.answers){for(const [value,label] of loc.answers)button(ct(label),()=>act('stamp',value),true,'answer:'+value);}
     else button(ct(loc.action),()=>act(loc.op,loc.value),true,'action:'+loc.op);
     button(ct('Close conversation'),close,false,'close');
    }
   }
  }else node('div',ct('The Mercy’s crew made it home. Kit and his mother are together under the bell at the Gilded Kraken.'),'padding:7px');
  if(!open){
   if(state.stage>=21){button(ct(chart?'Fold the map':'Pilot’s treasure map'),()=>{chart=!chart;last='';},false,'chart');if(chart){const canvas=node('canvas','','width:100%;height:auto;border:1px solid #ba914c;border-radius:5px');canvas.width=900;canvas.height=346;const g=canvas.getContext('2d');if(g)drawChart(g,9);}}
   if(starterStatus)node('div',starterStatus,'font-size:11px;color:#a4ebce;padding:5px');
   if(state.stage>0&&ctx.starterShirt&&!starterRedeemed)button(ct('Check starter reward'),redeemStarter,false,'starter-reward');
   if(scenePending&&!skip)node('div',ct('Scene ready · watch when safely ashore.'),'font-size:11px;color:#b8dbec;padding:5px');
   button(ct(replays?'Close scenes':'Scenes & playback'),()=>{replays=!replays;last='';},false,'scenes');
   if(replays){
    button(ct(skip?'Turn cutscenes on':'Skip cutscenes'),()=>{skip=!skip;scenePending=null;try{localStorage.setItem(storySkipKey(owner),skip?'1':'0');}catch{}last='';},false,'skip');
    for(const film of earned(state))button('▶ '+ct(film.title),()=>show(film,true),false,'film:'+film.id);
   }
   // The old First Voyage is retained only as rollback data; this is the live campaign.
  }
  if(priorKey&&(padFocus||open)){
   const next=[...panel.querySelectorAll('[data-journal-control]')].find(el=>el.dataset.journalControl===priorKey)||toggle;
   if(!restorePadFocus(prior,next))next.focus({preventScroll:true});
   if(priorKey==='chart'&&chart)panel.querySelector('canvas')?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
 }
 function tick(dt){
  if(!active)return;
  if(!live()){leavePadFocus();if(wasLive){host.hidden=true;playing?.();cast?.clear();cache?.move(null);open=false;wait=false;wasLive=false;}return;}
  account();wasLive=true;
  if(padFocus&&!focusContext())leavePadFocus();
  // Check every controller tick while playing, before the slower journal
  // refresh. A threat, movement or leaving protection closes the letterbox.
  if(playing&&!watchReady())playing();
  timer-=dt;if(timer>0)return;timer=.12;loc=current();
  if(loc.goal){q.x=loc.goal.x;q.z=loc.goal.z;q.r=loc.radius;}
  if(!loc.close){open=false;wait=false;}
  const hidden=blocked()||document.hidden;host.hidden=hidden;
  const role=loc.key==='jetty'?'seal':loc.cast;
  if(!hidden&&!state.accepted&&role&&loc.goal&&foot()&&near(walker.w,loc.goal)<48)cast?.tick(role,loc.goal,walker.w);else cast?.clear();
  const evidence=loc.cache&&!hidden&&foot()&&loc.goal&&near(walker.w,loc.goal)<34&&Math.abs(walker.w.y-(loc.goal.y??world.ground(loc.goal.x,loc.goal.z)))<12;
  if(evidence&&ctx.anchors?.scene&&!cache)cache=evidenceCache(ctx.anchors.scene);cache?.move(evidence?loc.goal:null,(x,z)=>world.ground(x,z));
  if(hidden){leavePadFocus();open=false;panel.dataset.offerOpen='0';playing?.();last='';return;}
  const stack=document.querySelector('#story-obj.on')||document.getElementById('hud-inv-row')||document.getElementById('hud-tl');
  const y=Math.round(Math.min((stack?.getBoundingClientRect().bottom||115)+7,Math.max(9,innerHeight-230)));
  host.style.top=y+'px';fitPanel(y);
  if(scenePending&&!playing&&!open&&watchReady())show(scenePending);
  if(!playing)render();
 }
 const unsub=receiveVoyage((action,detail)=>{
  if(!active||!live()||scope()!==owner)return;
  if(action==='haul'&&state.stage===7)apply({op:'haul',paid:true});
  else if(action==='patrol'&&(state.stage===8||state.stage===16))apply({op:'patrol',paid:true,step:state.step,spawn:detail?.spawn});
  else if(action==='wave'&&state.stage===10)apply({op:'wave',paid:true,step:state.step});
 },()=>scope()+'|'+epoch+'|'+state.stage+'|'+state.step+'|'+state.accepted,action=>{
   if(!active||!live()||scope()!==owner)return null;
   const stable=s=>owner+'|'+s.stage+'|'+s.step+'|'+s.accepted;
   let persisted=null;try{const raw=JSON.parse(localStorage.getItem(storyKey(owner)));if(raw?.v===1&&Number.isInteger(raw.stage))persisted=stable(restoreFifthLight(raw));}catch{}
   const eligible=state.accepted&&(action==='haul'&&state.stage===7||action==='wave'&&state.stage===10&&state.step===1);
   return {current:stable(state),persisted,eligible};
 });

 function painted(){if(active&&live()&&scope()===owner&&ctx.atStand()&&state.stage===3)apply({op:'paint',near:true,applied:true});}
 function dispose(){leavePadFocus();unsubPad();unsubLocale();active=false;epoch++;playing?.();cast?.clear();cache?.dispose();unsub();host.remove();const i=world.footInteract.indexOf(q);if(i>=0)world.footInteract.splice(i,1);}
 return {tick,dispose,talk:ask,dismissOffer:close,get offerOpen(){return open;},get cardOpen(){return open;},active:()=>active&&live(),showing:()=>false,
  suspend:()=>{leavePadFocus();host.hidden=true;playing?.();cast?.clear();cache?.move(null);open=false;wait=false;wasLive=false;},leg:()=>state.accepted?jobs[state.stage]?.id:null,
  standalonePadReady,
  padTracker:(focus=false)=>{
   if(playing){playing();return;}
   if(!active||!live()||blocked()||document.hidden)return;
   account();loc=current();if(canTalk()){ask();return;}
   expanded=true;padFocus=focus===true&&focusContext();if(padFocus){panel.style.scrollPaddingBlock='7px';fitPanel();}last='';render();panel.querySelector('button')?.focus({preventScroll:true});
  },
  painted,blips:()=>null,questStart:()=>live()&&!state.accepted&&loc.goal?{x:loc.goal.x,z:loc.goal.z,letter:'!',name:loc.label}:null,
  target:()=>live()&&state.accepted&&loc.goal?{x:loc.goal.x,z:loc.goal.z,kind:'quest',pinOnly:true,name:loc.label,r:3}:null,
  inspectReady:()=>active&&live()&&!blocked()&&state.stage===6&&state.accepted&&ctx.hull()>0&&ctx.atStand(),
  inspect:()=>{if(active&&live()&&!blocked()&&ctx.atStand()&&state.stage===6)apply({op:'inspect',near:true,hull:ctx.hull()});}
 };
}
