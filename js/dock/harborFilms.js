import {cuts} from './voyageCuts.js'
import {movieParts,unloadMovie} from './voyageMedia.js'
import {beacons} from './lights.js'

// The opener is queued on arrival. Later cues are earned by objective changes.
export const arrivalCue=(state,near)=>near&&state.at===0&&state.acceptedAt===0?'shirtA':null
export function sceneFor(before,after,id){
 if(before===after)return null
 if(id==='lights'){
  const index=after.kit.work.findIndex((v,i)=>v===3&&before.kit.work[i]!==3)
  return index<0?null:beacons[index].key+'B'
 }
 if(id==='hunt'&&!before.scouted&&after.scouted)return 'huntA'
 if(after.at===before.at)return null
 return ({shirt:'shirtB',wages:'wagesB',brew:'brewB',delivery:'deliveryB',blade:'bladeB',pit:'pitB',run:'runA',cave:'runB',gun:'gunB',hunt:'huntB',refit:'refitB',brief:'bossA',boss:'bossB',
 map:'gillA',bell:'gillB',signal:'wickB',report:'lampsB',seal:'berthB',echo:'caveB',lookout:'shipA',splice:'shipB',
 steps:'cookA',supper:'cookB',stage:'musicA',reverse:'hillB',dispatch:'mealA',ribbon:'mealB'})[id]||null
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
export function makeHarborFilms({ready,reset,position,notify,doc=document,win=window,now=()=>performance.now(),wall=()=>Date.now()}){
 const stage=doc.createElement('div'),v=doc.createElement('video')
 stage.style.cssText='position:fixed;inset:0;z-index:2147483645;background:#030607;pointer-events:auto;touch-action:none'
 stage.hidden=true;stage.setAttribute('role','dialog');stage.setAttribute('aria-label','Chapter 1 film')
 v.playsInline=true;v.disablePictureInPicture=true;v.disableRemotePlayback=true;v.preload='none'
 v.style.cssText='display:block;width:100%;height:100%;object-fit:contain;pointer-events:none'
 stage.append(v)
 const button=(txt,right,fn)=>{
  const b=doc.createElement('button');b.type='button';b.textContent=txt
  b.style.cssText='position:absolute;right:calc('+right+'px + env(safe-area-inset-right));top:calc(9px + env(safe-area-inset-top));color:#fff2d5;background:#091e26de;min-height:44px;border:1px solid #e1c1847a;border-radius:10px;padding:7px 13px;font:600 14px system-ui;pointer-events:auto'
  b.onclick=e=>{e.stopPropagation();fn()};stage.append(b);return b
 }
 const skip=button('Skip · Esc / B',12,()=>finish())
 let audio=false
 const mute=button('Sound on',155,()=>{audio=!audio;v.muted=!audio;mute.textContent=audio?'Mute':'Sound on'})
 doc.body.append(stage)
 let owner='',closed=false,disabled=false,active=null,prep=null,queue=[],seen=new Set(),raf=0,timer=0,lastB=false,idleSince=null
 function pad(){try{return Array.from(win.navigator?.getGamepads?.()||[]).some(p=>p?.buttons?.[1]?.pressed)}catch{return false}}
 function canPlay(){try{return !closed&&!disabled&&!doc.hidden&&ready()}catch{return false}}
 function persist(){try{win.sessionStorage.setItem(owner,JSON.stringify({queue,seen:[...seen]}))}catch{}}
 function safeReset(){try{reset()}catch{}}
 function finish(){
  if(!active&&!prep){idleSince=null;return}
  const was=active
  active=null;prep=null;idleSince=null;stage.hidden=true
  win.clearTimeout(timer);win.cancelAnimationFrame(raf)
  unloadMovie(v)
  if(was){safeReset();skip.blur?.();mute.blur?.()}
 }
 function account(key){
  const k=key+'.films.v1'
  if(owner===k)return
  finish();owner=k;queue=[];seen=new Set();disabled=false;audio=false
  try{
   disabled=win.localStorage.getItem(k+'.skip')==='1'
   const raw=JSON.parse(win.sessionStorage.getItem(k))
   if(Array.isArray(raw?.seen))seen=new Set(raw.seen.filter(x=>Object.hasOwn(cuts,x)))
   if(!disabled&&Array.isArray(raw?.queue))queue=[...new Set(raw.queue.filter(x=>seen.has(x)))].slice(0,Object.keys(cuts).length)
  }catch{}
 }
 function enqueue(id){
  if(closed||!Object.hasOwn(cuts,id)||seen.has(id)||!owner)return
  seen.add(id);if(!disabled)queue.push(id);persist()
 }
 function setSkip(value){
  disabled=!!value
  if(disabled){finish();queue=[];persist()}
  try{win.localStorage.setItem(owner+'.skip',disabled?'1':'0')}catch{}
 }
 function guard(){
  const a=active
  if(!a)return false
  let ok=false
  try{
   const p=position()
   ok=canPlay()&&now()<a.deadline&&wall()<a.wallEnd&&v.currentTime<a.end-.012&&
    v.currentTime>=a.start-.06&&Math.hypot(p.x-a.x,p.z-a.z)<=.09&&Math.abs(p.y-a.y)<=.15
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
 function abort(reason){
  if(!prep&&!active)return
  if(prep){queue.shift();persist()}
  finish()
  try{notify(reason+' · Chapter progress saved',2300)}catch{}
 }
 function begin(){
  if(!prep||!canPlay())return
  const {start,end}=prep,duration=Math.round((end-start)*1000),p=position()
  queue.shift();persist();prep=null
  const mark=active={start,end,x:p.x,y:p.y,z:p.z,deadline:now()+duration+800,wallEnd:wall()+duration+800}
  lastB=pad()
  try{
   reset();stage.hidden=false;skip.focus?.({preventScroll:true})
   v.onended=()=>{if(active===mark)finish()}
   v.onerror=()=>{if(active===mark)abort('Film interrupted')}
   v.muted=!audio;mute.textContent=audio?'Mute':'Sound on'
   timer=win.setTimeout(()=>{if(active===mark)finish()},duration+800)
   const started=v.play()
   started?.catch(()=>{
    if(active!==mark)return
    if(!audio)return abort('Playback unavailable')
    audio=false;v.muted=true;mute.textContent='Sound on'
    v.play()?.catch(()=>{if(active===mark)abort('Playback unavailable')})
   })
   monitor()
  }catch{abort('Playback unavailable')}
 }
 function prepare(){
  const parts=movieParts(...cuts[queue[0]])
  const p=prep={...parts[0],until:now()+9000}
  if(parts.length!==1)return abort('Film unavailable')
  const seek=()=>{if(prep===p)try{v.currentTime=p.start}catch{abort('Seek failed')}}
  v.onerror=()=>{if(prep===p)abort('Film unavailable')}
  try{
   if(v.src===p.src&&v.readyState>=1&&!v.error)seek()
   else{
    v.onloadedmetadata=seek;v.preload='auto'
    v.src=p.src
    v.load()
   }
  }catch{abort('Film unavailable')}
 }
 function tick(){
  if(closed)return
  if(active){if(guard())safeReset();return}
  if(!queue.length||disabled)return
  if(!canPlay()){idleSince=null;if(prep)finish();return}
  if(!prep)prepare()
  if(!prep)return
  if(now()>=prep.until)return abort('Film delayed')
  if(v.seeking||v.readyState<2||Math.abs(v.currentTime-prep.start)>.055)return
  if(idleSince===null)idleSince=now()
  if(now()-idleSince>=300)begin()
 }
 function key(e){
  if(!active)return
  e.stopImmediatePropagation();e.preventDefault()
  if(e.code==='Tab'||e.key==='Tab'){(e.target===skip?mute:skip).focus?.({preventScroll:true});return}
  if(!e.repeat&&['Enter','Space'].includes(e.code)&&(e.target===skip||e.target===mute)){e.target.click();return}
  if(!e.repeat&&(e.code==='Escape'||e.key==='Escape'))finish()
 }
 function hide(){if(doc.hidden)finish()}
 function suspend(){finish()}
 win.addEventListener('keydown',key,true);win.addEventListener('pagehide',suspend);win.addEventListener('blur',suspend)
 doc.addEventListener('visibilitychange',hide)
 function dispose(){
  closed=true;finish();stage.remove();v.removeAttribute('src');v.load()
  win.removeEventListener('keydown',key,true);win.removeEventListener('pagehide',suspend);win.removeEventListener('blur',suspend)
  doc.removeEventListener('visibilitychange',hide)
 }
 return {account,enqueue,tick,guard,finish,setSkip,dispose,get disabled(){return disabled},get pending(){return queue.length}}
}
