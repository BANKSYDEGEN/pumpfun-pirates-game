import {jobs,locate,shirts,near} from './fifthLightRoute.js';
import {cue,earned,playScene} from './fifthLightScenes.js';
import {beacons} from './lights.js';
import {watchCast} from './watchCast.js';
import {receiveVoyage} from './voyageEvents.js';
import {restoreFifthLight,reduceFifthLight,storyKey} from './fifthLightLocal.js';

export function installVoyage(ctx){
 const {world,walker,scope,live,blocked,foot,toast}=ctx;
 let owner='',state=restoreFifthLight(null),loc={},active=true,epoch=0,open=false,expanded=false,busy=false,playing=null,scenePending=null,last='',timer=0,selected='',error='',replays=false,skip=false,wait=false,wasLive=false;
 const host=document.createElement('div'),panel=document.createElement('section');
 host.style.cssText='position:fixed;left:max(10px,env(safe-area-inset-left,0px));z-index:24;pointer-events:none;top:130px';
 panel.id='first-voyage-journal';panel.setAttribute('aria-label','The Fifth Light · Chapter One');
 panel.style.cssText='width:min(272px,66vw);font:13px/1.4 system-ui;color:#f8ead1;background:#091c26f5;border-radius:10px;border:1px solid #ba914c99;box-shadow:0 5px 16px #0004;pointer-events:auto;padding:7px;box-sizing:border-box;overflow:auto;overscroll-behavior:contain';
 host.append(panel);document.body.append(host);host.hidden=true;
 const q={id:'voyage_offer',kind:'voyage_offer',r:3.2,x:0,z:0,mapHidden:true,src:{hidden:()=>!canTalk()||busy||wait||!!playing},get label(){return state.accepted?loc.action?.toUpperCase():'TALK TO '+(loc.label||'').toUpperCase()}};
 world.footInteract.push(q);
 const cast=ctx.anchors?.scene?watchCast(ctx.anchors,(x,z)=>world.ground(x,z)):null;
 function canTalk(){return active&&live()&&!blocked()&&!!loc.close&&!!loc.op;}
 function account(){
  const id=scope();if(id===owner)return;
  epoch++;owner=id;busy=false;open=false;expanded=false;wait=false;scenePending=null;selected='';error='';last='';loc={};
  playing?.();cast?.clear();state=restoreFifthLight(null);skip=false;
  try{state=restoreFifthLight(JSON.parse(localStorage.getItem(storyKey(id))));skip=localStorage.getItem(storyKey(id)+'.skip')==='1';}catch{}
 }
 function apply(event){
  const old=state;state=reduceFifthLight(state,{stage:old.stage,...event});if(old===state)return false;
  try{localStorage.setItem(storyKey(owner),JSON.stringify(state));}catch{error='Could not save this journal on this device.';}
  if(!skip)scenePending=cue({...old,cycle:0},{...state,cycle:0})||scenePending;
  if(old.stage!==state.stage){toast('THE FIFTH LIGHT · '+(jobs[state.stage]?.title||'Chapter One complete'),2300);open=false;wait=false;selected='';}
  last='';timer=0;return true;
 }
 function current(){return locate(ctx,state,selected);}
 function ask(){
  if(!active||!live()||blocked()||busy||playing)return;
  account();loc=current();if(!canTalk())return;wait=false;open=true;expanded=true;error='';last='';render();
  panel.querySelector('[data-primary]')?.focus({preventScroll:true});
 }
 function close(){open=false;expanded=false;replays=false;wait=!!loc.close;last='';timer=0;}
 async function act(op,value=null){
  if(!active||!live()||blocked()||!open||busy)return;
  account();const at=current();if(!at.close||at.op!==op||at.key!==loc.key||op==='lamp'&&at.value!==value){close();return;}
  const stamp=epoch,stage=state.stage,ownerProof=ctx.ownerProof?.()||(()=>true);
  if(stage===0&&['accept','claim','return'].includes(op)){
   busy=true;error='';last='';render();
   let r;try{r=await ctx.starterShirt(op==='claim'?value:null,op==='claim'?'':op);}catch{}
   if(!active||stamp!==epoch||scope()!==owner)return;
   busy=false;last='';if(!ownerProof()){error='Your account changed. Confirm the action again.';return;}
   if(!apply({stage,op,near:true,receipt:r})){error='The shirt counter could not confirm this action. Try again when connected.';return;}
   open=false;wait=false;return;
  }
  if(op==='inspectGear'&&value!==at.value)return;
  if(!apply({stage,op,value,near:true,hull:ctx.hull()}))return;
  open=false;wait=false;
 }
 function show(s){
  if(!s||playing||blocked()||!live())return;
  scenePending=null;open=false;panel.hidden=true;playing=playScene(host,s,()=>{playing=null;last='';timer=0;});
 }
 function node(tag,txt,css=''){const el=document.createElement(tag);el.textContent=txt;el.style.cssText=css;panel.append(el);return el;}
 function button(txt,fn,primary=false){
  const b=node('button',txt,'display:block;width:100%;text-align:left;border:0;min-height:40px;padding:6px 9px;cursor:pointer;border-radius:6px;font:600 13px/1.28 system-ui;margin:2px 0;'+(primary?'background:#f3ce83;color:#0c2630':'background:#173542;color:#f7e6c4'));
  b.type='button';if(primary)b.dataset.primary='1';
  for(const e of ['pointerdown','mousedown','touchstart','touchend','pointerup'])b.addEventListener(e,x=>x.stopPropagation());
  b.onclick=e=>{e.preventDefault();e.stopPropagation();fn();};return b;
 }
 function render(){
  const job=jobs[state.stage],action=loc.close&&loc.op,signature=[state.stage,state.accepted,state.shirt,state.cask,state.lamps.join(),state.fort.join(),loc.label,loc.task,action,selected,open,expanded,error,busy,replays,skip,wait].join('/');
  if(last===signature)return;
  last=signature;panel.replaceChildren();panel.hidden=false;panel.dataset.offerOpen=open?'1':'0';
  button(expanded?'MISSIONS ▴':'MISSIONS ▾',()=>{if(expanded)close();else{expanded=true;last='';}});
  if(!expanded)return;
  node('div','THE FIFTH LIGHT · CHAPTER ONE','font-weight:750;color:#f3ce83;padding:5px');
  node('div',job?(state.stage+1)+'/9 · '+job.title:'Chapter One complete','font-weight:700;padding:5px');
  node('div','Early access · Device save. Normal activity rewards work. Chapter bonus XP, Booty and free weapon vouchers are pending.','font-size:11px;color:#b8dbec;padding:5px');
  if(error)node('div',error,'color:#ffbc99;padding:6px');
  if(busy){node('div','Checking the ship’s log…','padding:7px');return;}
  if(job){
   node('div',state.accepted?loc.label:job.name+' · '+job.place,'font-weight:700;color:#ffd189;padding:5px');
   node('div',state.accepted?loc.task:open?'“'+job.line+'”':'Talk to '+job.name+' to start this mission.','padding:5px');
   if(state.accepted&&job.id==='lights'){
    node('div',state.lamps.length+' / 4 lit','padding:5px;color:#a4ebce');
    for(const b of beacons)if(state.lamps.includes(b.id))node('div','✓ '+b.title,'padding:4px');else button((loc.value===b.id?'◆ ':'◇ ')+b.title,()=>{selected=b.id;last='';timer=0;});
   }
   if(state.accepted&&job.id==='raid')node('div',state.fort.length+' / 4 different guards defeated','padding:5px;color:#a4ebce');
   if(action){
    if(!open&&!wait)button(state.accepted?loc.action:'Talk to '+loc.label,ask,true);
    if(open){
     if(job.id==='shirt'&&state.accepted&&!state.shirt){for(const [key,label] of Object.entries(shirts))button(label+' · Free',()=>act('claim',key),true);}
     else button(loc.action,()=>act(loc.op,loc.value),true);
     button('Close conversation',close);
    }
   }
  }else node('div','The false light is out. The four keepers have answered, and the mail boats can sail safely again.','padding:7px');
  if(!open){
   button(replays?'Close scenes':'Scenes & playback',()=>{replays=!replays;last='';});
   if(replays){
    button(skip?'Turn cutscenes on':'Skip cutscenes',()=>{skip=!skip;scenePending=null;try{localStorage.setItem(storyKey(owner)+'.skip',skip?'1':'0');}catch{}last='';});
    for(const film of earned(state))button('▶ '+film.title,()=>show(film));
   }
   button('Return to First Voyage',()=>ctx.switchChapter?.('legacy'));
  }
 }
 function tick(dt){
  if(!active)return;
  if(!live()){if(wasLive){host.hidden=true;playing?.();cast?.clear();open=false;wait=false;wasLive=false;}return;}
  account();wasLive=true;timer-=dt;if(timer>0)return;timer=.12;loc=current();
  if(loc.goal){q.x=loc.goal.x;q.z=loc.goal.z;q.r=loc.radius;}
  if(!loc.close){open=false;wait=false;}
  const hidden=blocked()||document.hidden;host.hidden=hidden;
  if(!hidden&&!state.accepted&&loc.key==='jetty'&&loc.goal&&foot()&&near(walker.w,loc.goal)<48)cast?.tick('seal',loc.goal,walker.w);else cast?.clear();
  if(hidden){open=false;panel.dataset.offerOpen='0';playing?.();last='';return;}
  const stack=document.querySelector('#story-obj.on')||document.getElementById('hud-inv-row')||document.getElementById('hud-tl');
  const y=Math.round(Math.min((stack?.getBoundingClientRect().bottom||115)+7,Math.max(9,innerHeight-230)));
  host.style.top=y+'px';panel.style.maxHeight='calc(100dvh - '+(y+12)+'px)';
  if(scenePending&&!playing&&!open&&!ctx.activity?.()?.arena)show(scenePending);
  if(!playing)render();
 }
 const unsub=receiveVoyage((action,detail)=>{
  if(!active||!live()||scope()!==owner)return;
  if(action==='haul'&&state.stage===7)apply({op:'haul',paid:true});
  else if(action==='patrol'&&state.stage===8)apply({op:'patrol',paid:true,spawn:detail?.spawn});
 },()=>scope()+'|'+epoch+'|'+state.stage+'|'+state.accepted);
 function painted(){if(active&&live()&&scope()===owner&&ctx.atStand()&&state.stage===3)apply({op:'paint',near:true,applied:true});}
 function dispose(){active=false;epoch++;playing?.();cast?.clear();unsub();host.remove();const i=world.footInteract.indexOf(q);if(i>=0)world.footInteract.splice(i,1);}
 return {tick,dispose,talk:ask,dismissOffer:close,get offerOpen(){return open;},get cardOpen(){return open;},active:()=>active&&live(),showing:()=>false,
  suspend:()=>{host.hidden=true;playing?.();cast?.clear();open=false;wait=false;wasLive=false;},leg:()=>state.accepted?jobs[state.stage]?.id:null,
  padTracker:()=>{if(playing){playing();return;}if(canTalk())ask();else{expanded=true;last='';render();panel.querySelector('button')?.focus({preventScroll:true});}},
  painted,blips:()=>null,questStart:()=>live()&&!state.accepted&&loc.goal?{x:loc.goal.x,z:loc.goal.z,letter:'!',name:loc.label}:null,
  target:()=>live()&&state.accepted&&loc.goal?{x:loc.goal.x,z:loc.goal.z,kind:'quest',pinOnly:true,name:loc.label,r:3}:null,
  inspectReady:()=>active&&live()&&!blocked()&&state.stage===6&&state.accepted&&ctx.hull()>0&&ctx.atStand(),
  inspect:()=>{if(active&&live()&&!blocked()&&ctx.atStand()&&state.stage===6)apply({op:'inspect',near:true,hull:ctx.hull()});}
 };
}
