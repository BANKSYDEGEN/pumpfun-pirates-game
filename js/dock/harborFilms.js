import {cuts} from './voyageCuts.js'
import {movieParts,unloadMovie} from './voyageMedia.js'
import {beacons} from './lights.js'

// These are the live Chapter One clips, not the preview cinema's full reel.
// Titles reflect the relevant story beat. Unsupported footage stays in
// the main-menu cinema; it is never substituted for a live conversation.
export const filmText=Object.freeze({
 shirtB:['Bea’s shirt','The clothes shop recognizes Nell’s work in the stitching.'],
 wagesB:['Barnaby’s order','The pier job turns up a cask order in Nell’s name.'],
 brewB:['A seal in red wax','The cask bears the mark that leads to the Gilded Kraken.'],
 deliveryB:['A chit for the swordsmith','The bartender settles the order and points you toward the missing blades.'],
 pitB:['What the Pilly carried','After the arena, check where the missing Gallows steel came from.'],
 runA:['A crate for the Harbor Fence','Use the windmill handoff to find the order’s red-wax trail.'],
 runB:['The receipt in Skull Cave','The receipt links the missing steel to three scouts.'],
 huntA:['Pip marks the scouts','Track the three patrols carrying pieces of the sailing order.'],
 huntB:['The completed sailing order','Read the sailing time before asking Otto to prepare your ship.'],
 refitB:['Ready to sail','The ship is prepared. Goldie has the next bearing.'],
 bossA:['The Commodore’s bearing','Goldie’s log points to the outer channel.'],
 bossB:['The flagship’s brass case','Recover the locked case at your berth. Goldie’s log is the key.'],
 caseB:['Chart from the brass case','The Commodore’s chart marks Gilly’s outer piling with a bell.'],
 gillA:['Gill and the towline','Gill remembers two knocks at the fishing pier.'],
 gillB:['Nell’s bell','The chip identifies the bell. Take its call to Silas at the Blacksmith’s outdoor signal station, off Doubloon Trail.'],
 wickB:['Four lights to answer','Silas gives you the bearings and the spare bulbs.'],
 causewayB:['Causeway signal clear','The lamp answers from Causeway.'],
 sandbarB:['Sandbar signal clear','The lamp answers from Sandbar.'],
 crimsonB:['Crimson signal clear','The lamp answers from Crimson.'],
 southstarB:['Southstar signal clear','The lamp answers from Southstar.'],
 lampsB:['The wax on the bulbs','Silas spots a trace of red wax from Crimson Berth.'],
 berthB:['Boone recognizes the seal','The seal points back to Tallow in Skull Cave.'],
 caveB:['The blue thread in Skull Cave','Take the clue to Pip at the Red Rook.'],
 pennantB:['Pip’s reversed pennant','Nell tore the flag to warn ships away from the false channel. Take the splice to Otto.'],
 shipB:['The tag marked B6','Find Barnaby on Jetty 3. The foreman covers his shift.'],
 cookA:['Twelve prints','Take the paid ticket to the Kraken bartender.'],
 cookB:['Two dots and a line','The table’s place settings record a signal.'],
 musicA:['Nell’s tune','Two short notes and one long. Take the reply to Goldie on Cannon Hill.'],
 hillB:['Goldie’s third flash','The first two lights came from the sea. The third came from a window on Hill Street.'],
 mealA:['The seventh bowl','Nell paid for a child’s supper. Take the covered lane to Neon Ned.'],
 mealB:['The answering light','A child leaves his lamp burning. Offshore, his father answers the call.'],
})
const finished=Object.freeze({wages:'wagesB',brew:'brewB',delivery:'deliveryB',pit:'pitB',
 cave:'runB',hunt:'huntB',refit:'refitB',brief:'bossA',boss:'bossB',bell:'gillB',
 signal:'wickB',report:'lampsB',seal:'berthB',echo:'caveB',lookout:'pennantB',splice:'shipB',steps:'cookA',supper:'cookB',stage:'musicA',reverse:'hillB',ribbon:'mealB'})
export function sceneFor(before,after,id,action){
 if(before===after||!before||!after)return null
 if(action==='accept'){
  if(before.acceptedAt===before.at||after.acceptedAt!==after.at||before.at!==after.at)return null
  return ({run:'runA',bell:'gillA',dispatch:'mealA'})[id]||null
 }
 if(id==='map'&&/^case-/.test(action)&&!before.map&&after.map)return 'caseB'
 if(before.acceptedAt!==before.at)return null
 if(id==='shirt'){
  // Only Bea actually handing out a shirt or a confirmed fitting counts;
  // a look around the clothes shop or the return to Redcoat is not this scene.
  if('shirtPickedUp' in before||'shirtPickedUp' in after)
   return !before.shirtPickedUp&&after.shirtPickedUp?'shirtB':null
  return after.at!==before.at&&['wear','loan'].includes(action)?'shirtB':null
 }
 if(id==='lights'){
  const index=after.kit?.work?.findIndex((v,i)=>v===3&&before.kit?.work?.[i]!==3)??-1
  return index<0?null:beacons[index].key+'B'
 }
 if(id==='hunt'&&!before.scouted&&after.scouted)return 'huntA'
 return after.at!==before.at?finished[id]||null:null
}
export function fitToWatch({w,foot,free,me,ship,docked,protectedShip,offLimits,quiet}){
 return !!(foot&&w?.active&&me?.onFoot&&ship?.alive&&ship.hp>0&&!ship.sinking&&!ship._wakeInQuarters&&me.hp>0&&
  docked&&protectedShip&&!free&&!w.air&&!w.body?.air&&!w.swim&&!w.body?.swim&&!w.ride&&!w.rest&&!w.down&&!w.carryK&&
  !me.down&&!me.arena&&!me.stance&&me.cool<=0&&!offLimits&&quiet&&
  Math.abs(w.speed||0)<.2&&Number.isFinite(w.x+w.y+w.z))
}
export function clearWalk(w){
 if(!w)return
 for(const k in w.keys)w.keys[k]=false
 if(w.joy){w.joy.on=false;w.joy.x=w.joy.y=0}
 w.jumpQ=false;w.speed=0;w.drags?.clear()
}

export function makeHarborFilms({ready,reset,position,notify,restoreFocus,doc=document,win=window,now=()=>performance.now()}){
 const stage=doc.createElement('div'),v=doc.createElement('video'),details=doc.createElement('div'),heading=doc.createElement('strong'),body=doc.createElement('span')
 stage.style.cssText='position:fixed;inset:0;z-index:2147483645;background:#030607;pointer-events:auto;touch-action:none'
 stage.hidden=true;stage.setAttribute('role','dialog');stage.setAttribute('aria-modal','true');stage.setAttribute('aria-label','Chapter One scene')
 v.playsInline=true;v.setAttribute('playsinline','');v.disablePictureInPicture=true;v.disableRemotePlayback=true;v.preload='none'
 v.style.cssText='display:block;width:100%;height:100%;object-fit:contain;pointer-events:none'
 details.style.cssText='position:absolute;top:calc(66px + env(safe-area-inset-top));left:calc(10px + env(safe-area-inset-left));max-width:min(84vw,480px);background:#07131be8;color:#fff1d6;border:1px solid #d7aa6e77;border-radius:9px;padding:7px 10px;font:13px/1.3 system-ui;pointer-events:none'
 heading.style.display='block';body.style.color='#e3d2b0';details.append(heading,body);stage.append(v,details)
 const button=(txt,right,fn)=>{
  const b=doc.createElement('button');b.type='button';b.textContent=txt
  b.style.cssText='position:absolute;right:calc('+right+'px + env(safe-area-inset-right));top:calc(9px + env(safe-area-inset-top));color:#fff2d5;background:#091e26e8;min-height:44px;border:1px solid #e1c1847a;border-radius:10px;padding:7px 13px;font:600 14px system-ui;pointer-events:auto'
  b.onclick=e=>{e.stopPropagation();fn()};stage.append(b);return b
 }
 const skip=button('Skip scene',12,()=>finish());skip.title='Escape or controller B'
 const mute=button('Sound on',115,()=>{v.muted=!v.muted;mute.textContent=v.muted?'Sound on':'Mute'})
 doc.body.append(stage)
 let owner='',closed=false,disabled=false,cue=null,active=null,timer=0,raf=0,lastB=false
 function pad(){try{return Array.from(win.navigator?.getGamepads?.()||[]).some(p=>p?.buttons?.[1]?.pressed)}catch{return false}}
 function canPlay(){try{return !closed&&!disabled&&!doc.hidden&&ready()}catch{return false}}
 function safeReset(){try{reset()}catch{}}
 function finish(retain=false){
  // Callers of finish() never restore a queued event; clear all attempt
  // handlers before stopping media so late events cannot reopen a film.
  if(!active){if(!retain)cue=null;return}
  const was=active
  active=null;if(!retain)cue=null;stage.hidden=true
  win.clearTimeout(timer);win.cancelAnimationFrame(raf)
  v.onseeked=v.oncanplay=v.onloadeddata=v.ontimeupdate=v.onwaiting=null
  unloadMovie(v)
  if(was.playing){
   safeReset()
   if(!restoreFocus?.(was.focus)&&was.focus?.isConnected)was.focus.focus?.({preventScroll:true})
  }
 }
 function account(key){
  const k=key+'.films.v1'
  if(owner===k)return
  finish();owner=k;disabled=false
  try{
   disabled=win.localStorage.getItem(k+'.skip')==='1'
   // Old autoscheduled queues are intentionally not restored.
   win.sessionStorage.removeItem(k)
  }catch{}
 }
 function setSkip(value){
  disabled=!!value
  if(disabled)finish()
  try{win.localStorage.setItem(owner+'.skip',disabled?'1':'0')}catch{}
 }
 function guard(){
  const a=active
  if(!a?.playing)return false
  let ok=false
  try{
   const p=position()
   ok=canPlay()&&now()<a.deadline&&v.currentTime<a.end-.02&&v.currentTime>=a.start-.08&&
     Math.hypot(p.x-a.x,p.z-a.z)<=.13&&Math.abs(p.y-a.y)<=.17
  }catch{}
  if(!ok)finish()
  return ok
 }
 function monitor(){
  if(!guard())return
  const b=pad()
  if(b&&!lastB)return finish()
  lastB=b;raf=win.requestAnimationFrame(monitor)
 }
 function fail(mark){
  if(active!==mark)return
  const note=filmText[mark.id][1]
  finish(true)
  try{notify(note+' · Scene unavailable; keep playing.',3900)}catch{}
 }
 function stillNear(mark){
  try{const p=position(),q=mark.requested;return Math.hypot(p.x-q.x,p.z-q.z)<.32&&Math.abs(p.y-q.y)<.29}catch{return false}
 }
 function loaded(mark){
  if(active!==mark||mark.starting)return
  if(!canPlay()||!stillNear(mark)){finish(true);return}
  if(v.seeking||v.readyState<2||Math.abs(v.currentTime-mark.start)>.10)return
  mark.starting=true
  const show=()=>{
   if(active!==mark)return
   if(!canPlay()||!stillNear(mark)){finish(true);return}
   const p=position();Object.assign(mark,{x:p.x,y:p.y,z:p.z,playing:true,deadline:now()+(mark.end-mark.start)*1000+900})
   win.clearTimeout(timer);timer=win.setTimeout(()=>{if(active===mark)finish()},(mark.end-mark.start)*1000+900)
   safeReset();lastB=pad();stage.hidden=false
   try{skip.focus({preventScroll:true})}catch{}
   monitor()
  }
  v.onplaying=()=>{if(!mark.playing)show()}
  try{
   const started=v.play()
   started?.then(()=>{if(!mark.playing)show()}).catch(()=>fail(mark))
  }catch{fail(mark)}
 }
 function watch(){
  if(closed||active||!cue||disabled)return false
  if(!canPlay()){
   try{notify(filmText[cue.id][1]+' · Watch while ashore in safety.',3800)}catch{}
   return false
  }
  const parts=movieParts(...cuts[cue.id])
  if(parts.length!==1)return false
  const {id}=cue,q=position(),mark=active={...parts[0],id,playing:false,focus:doc.activeElement,requested:{x:q.x,y:q.y,z:q.z}}
  const [title,description]=filmText[id];heading.textContent=title;body.textContent=description
  mute.textContent='Sound on';v.muted=true;v.defaultMuted=true
  const onReady=()=>loaded(mark)
  v.onloadedmetadata=()=>{
   if(active!==mark)return
   if(Number.isFinite(v.duration)&&(mark.start>=v.duration||mark.end>v.duration+.16)){fail(mark);return}
   try {v.currentTime=mark.start;onReady()}catch{fail(mark)}
  }
  v.onseeked=v.oncanplay=v.onloadeddata=onReady
  v.ontimeupdate=()=>{if(active===mark&&mark.playing&&v.currentTime>=mark.end-.02)finish()}
  v.onended=()=>{if(active===mark)finish()}
  v.onerror=()=>fail(mark)
  timer=win.setTimeout(()=>fail(mark),5600)
  try{v.preload='auto';v.src=mark.src;v.load()}catch{fail(mark);return false}
  return true
 }
 function offer(id,stage,{immediate=false}={}){
  if(closed||!owner||disabled||!filmText[id]||!cuts[id]||!Number.isInteger(stage))return false
  if(active)finish()
  cue={id,stage}
  if(immediate&&canPlay())watch()
  return true
 }
 function tick(nextStage){
  if(cue&&cue.stage!==nextStage){finish();return}
  if(active?.playing){if(guard())safeReset();return}
  if(active&&(!canPlay()||!stillNear(active)))finish(true)
 }
 function key(e){
  if(!active?.playing)return
  e.stopImmediatePropagation();e.preventDefault()
  if(e.code==='Tab'||e.key==='Tab'){(e.target===skip?mute:skip).focus?.({preventScroll:true});return}
  if(!e.repeat&&['Enter','Space'].includes(e.code)&&(e.target===skip||e.target===mute)){e.target.click();return}
  if(!e.repeat&&(e.code==='Escape'||e.key==='Escape'))finish()
 }
 function suspend(){finish()}
 function hide(){if(doc.hidden)suspend()}
 win.addEventListener('keydown',key,true);win.addEventListener('pagehide',suspend);win.addEventListener('blur',suspend)
 doc.addEventListener('visibilitychange',hide)
 function dispose(){
  closed=true;finish();stage.remove()
  win.removeEventListener('keydown',key,true);win.removeEventListener('pagehide',suspend);win.removeEventListener('blur',suspend)
  doc.removeEventListener('visibilitychange',hide)
 }
 return {account,offer,watch,tick,guard,finish,setSkip,dispose,get disabled(){return disabled},
  get pending(){return cue?.id||null},get title(){return cue?filmText[cue.id][0]:''},get loading(){return !!active&&!active.playing}}
}
