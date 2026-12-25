import { npcLine, endNpcLine } from '../npcSpeech.js';
import * as THREE from 'three'
import {watchPlate} from './voyageMedia.js'
import {finalTrial} from './voyageRules.js'
import {language, tr} from '../i18n.js'
import {leadTrial,markEvidence} from './borrowedSeal.js'
import {PATROL_SITES} from './pillyPatrol.js'
import {receiveVoyage} from './voyageEvents.js';
import {chapterKey} from './voyageStorage.js';
import {watchCast} from './watchCast.js'
import {challenge,guideClue} from './watchRoute.js'
import {sceneFor,makeHarborFilms,fitToWatch,clearWalk,filmText} from './harborFilms.js'
import {lighthouseGallery} from './lighthouseClimb.js'
import {beacons, lampActions, instructions, lampCount} from './lights.js'
import {getRunLevels} from '../shop.js'
import {TOWERS,RISE} from '../island/areas/roostSite.js'
import {route,freshVoyage,restoreVoyage,prompt,controls,reduceVoyage,missionGivers,missionAccepted,casePending,caseClues,dockPuzzle,towPrompt,STARTER_SHIRTS,hasStarterShirtReceipt} from './voyageRules.js'

export function installVoyage({layout,world,battle,walker,scope,live,blocked,foot,hero,starterShirt,shirtFit,crate,activity=()=>({}),mooredBerth=()=>null,bellSound,toast,watchState,anchors,switchChapter}){
 const panel=document.createElement('section')
 panel.style.cssText='position:fixed;z-index:24;top:var(--voyage-top,calc(135px + env(safe-area-inset-top,0px)));left:12px;color:#fff4d8;font:14px/1.35 system-ui;width:min(var(--vh-rail,252px),63vw);box-sizing:border-box;max-width:calc(100vw - 24px);border-radius:12px;border:1px solid #b69a63aa;box-shadow:0 4px 14px #0006;background:#091d29f5;padding:8px;pointer-events:none'
 panel.id='first-voyage-journal';panel.setAttribute('aria-label','Chapter One · First Voyage')
 panel.style.maxHeight='calc(100dvh - var(--voyage-top,calc(135px + env(safe-area-inset-top,0px))) - max(5px,env(safe-area-inset-bottom,0px)))'
 panel.style.overflowY='auto';panel.style.overscrollBehavior='contain'
 panel.hidden=true;document.body.append(panel)
 let state=freshVoyage(),owner='',last='',collapsed=true,lastNear=null,clock=0,destination=null,stopped=false,book=false
 let returnToTalk=false,filmFocus=null,chapterMenu=false
 let tracked=-1,reading=false,offerOpen=false,offerNear=false,available=null,shirtOptions=null,shirtSelected=null,shirtWork=null,shirtError='',shirtNeedsOrder=false,puzzlePad=false,puzzleFocus=false
 const offerQ={id:'voyage_offer',kind:'voyage_offer',x:0,z:0,r:3.2,mapHidden:true,src:{hidden:()=>!offerNear||offerOpen},get label(){return (available?.mode==='turnin'?tr('REPORT TO CAP’N REDCOAT'):tr('TALK TO {NAME}').replace('{NAME}',()=>String(available?.mode==='pickup'?'BEA':available?.name||'MISSION GIVER').toUpperCase()))}}
 world.footInteract.push(offerQ)
 let signal=null
 function clearSignal(){signal?.clear();signal=null}
 function updateSignal(dt){
  if(!anchors?.scene||!layout.CO?.t2wYaw||!foot()){clearSignal();return}
  const id=route[state.at][0],complete=id==='end'
  if(!(complete||id==='ribbon'||id==='dispatch'&&missionAccepted(state))){clearSignal();return}
  const dis=d(walker.w,hillDoor(layout))
  if(dis>62){clearSignal();return}
  if(!signal&&dis<52)signal=mountHillSignal(THREE,anchors.scene,layout)
  signal?.tick(dt,complete||id==='ribbon'&&state.step>=2,complete)
 }
 const cast=anchors?watchCast(anchors,(x,z)=>world.ground(x,z)):null
 const films=watchState?makeHarborFilms({
  ready:()=>!stopped&&live()&&!blocked()&&!offerOpen&&!shirtWork&&owner===chapterKey(scope())&&fitToWatch(watchState()),
  reset:()=>{clearWalk(walker.w)},
  position:()=>walker.w,notify:toast,
  restoreFocus:origin=>{
   const replay=origin?.dataset?.sceneReplay,watch=origin?.dataset?.sceneWatch
   // Loading and playing can rebuild or hide the journal. Recover the
   // original control after the next visible journal render.
   if(stopped||document.hidden||!replay&&!watch)return false
   filmFocus={replay,watch,owner};return true
  }
 }):null
 // These local journal choices use their original action handlers, but use
 // the same gamepad focus layer as the other journal-driven puzzles.
 function localPadChoices(){
  if(!missionAccepted(state))return false
  const id=route[state.at][0]
  return id==='brew'||id==='wages'||(id==='delivery'&&state.practice)||(id==='refit'&&!state.orderRead)
 }
 const padPuzzle=()=>localPadChoices()||dockPuzzle(state)
 function closePuzzle(){puzzlePad=puzzleFocus=false;panel.setAttribute('data-puzzle-pad','0');last=''}
 function account(){
 const next=chapterKey(scope())
 if(next===owner)return
 endNpcLine('voyage');clearSignal();closePuzzle();returnToTalk=false;filmFocus=null;owner=next;last='';destination=null;chapterMenu=false;collapsed=true;lastNear=null;book=false;tracked=-1;reading=false;state=freshVoyage();offerOpen=offerNear=false;available=null;shirtOptions=shirtSelected=shirtWork=null;shirtError='';shirtNeedsOrder=false
 films?.account(owner);cast?.clear()
 try{state=restoreVoyage(JSON.parse(localStorage.getItem(owner)))}catch{}
 }
 function spot(id){return world.footInteract.find(x=>x.id===id)||layout.interact.find(x=>x.id===id)}
 const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
 // Survey fixed camp sites only. Never expose defeated/active enemy positions.
 const camps=PATROL_SITES.map((site,index)=>{
  const [x,z]=layout.footToHarbor(...site.home);
  return {x,z,leash:site.leash,id:site.firstId,label:site.label || ('Camp '+(index+1))}
 })
 function nearestCamp(w){return camps.reduce((best,p)=>!best||d(w,p)<d(w,best)?p:best,null)}
 function chooseCamp(current,nearest){
  if(!live()||blocked()||films?.guard())return
  account()
  if(route[state.at][0]!=='hunt'||!state.scouted||!camps.length)return
  const p=nearest?nearestCamp(walker.w):camps[(camps.findIndex(x=>x.id===current)+1)%camps.length]
  if(p)emit('trackCamp',{camp:p.id})
 }
 // Follow the real shift. Never pin or spawn a duplicate resident.
 function worker(id,w,station){
  const name=id==='shirt'?'bea':'barnaby'
  const a=world.harborLife?.residents?.find(r=>r.def?.id===name)
  if(!a?.active||a.shelter||a.duty!==(id==='shirt'?'shop':'work')||!Number.isFinite(a.position?.x+a.position?.z))return {goal:station,shift:'desk'}
  const actor={x:a.position.x,z:a.position.z}
  const visible=!!(a.visible&&a.fig?.visible&&Number.isFinite(a.y))
  if(visible)actor.y=a.y
  const away=d(w,actor)>18
  if(!visible&&!away)return {goal:station,shift:'desk'}
  // Never drag the player away from a usable counter when a resident streams in.
  if(station&&d(w,station)<3.3&&d(w,actor)>4.3)return {goal:station,shift:'desk'}
  return {goal:actor,shift:visible?'resident':'route'}
 }
 function lighthouse(){
 const w=walker.w,person=foot()?w:hero()||w,options=[]
 for(const site of layout.FM?.LIGHTHOUSES||[]){
 const i=beacons.findIndex(t=>t.id===site.id)
 if(i<0||state.kit.work[i]===3)continue
 const o=site.opts
 if(!o?.climbable&&!o?.sandWalk)continue
 const gallery=lighthouseGallery(o.height,o.yaw,o.sandWalk?{rise:o.base==='apron'?1.2:0,entryY:o.sandWalk.entryY}:null)
 const [x,z]=layout.footToHarbor(site.x,site.z)
 const goal={x,z,y:site.y+gallery.floor},dist=d(w,goal)
 const near=!!(foot()&&w.active&&!w.air&&!w.body?.air&&!w.swim&&!w.body?.swim&&!w.ride&&!w.rest&&!battle.me.down&&
  Math.abs(w.y-goal.y)<.21&&dist>=gallery.inner-.09&&dist<=gallery.outer+.09)
 options.push({goal,i,near,meters:d(person,goal)})
 }
 options.sort((a,b)=>a.meters-b.meters)
 const pick=options.find(x=>x.near)||options.find(x=>x.i===tracked)||options[0]
 return {...(pick||{goal:null,near:false,i:-1}),options}
 }
 function locate(){
 const w=walker.w,[id,,,anchor]=route[state.at]
 if(id==='lights')return lighthouse()
 if(casePending(state)){
  const own=mooredBerth(),person=foot()?w:hero()||w
  const goal=own?.ashore||layout.berths.reduce((best,b)=>b.ashore&&(!best||d(person,b.ashore)<d(person,best))?b.ashore:best,null)
  const surface=goal?.y??(goal?world.ground(goal.x,goal.z):NaN)
  const near=!!(own?.ashore&&foot()&&w.active&&!w.air&&!w.body?.air&&!w.swim&&!w.body?.swim&&!w.ride&&!w.rest&&!w.down&&!w.carryK&&!battle.me.down&&
    d(w,goal)<4.1&&Math.abs(w.y-surface)<1.2)
  const desc=near?caseClues[state.caseStep]+' Check Notes for Goldie’s count.':'Moor at a berth. Step onto its pier to open the recovered case.'
  return {goal,near,guide:{title:'The brass case · '+state.caseStep+'/3',place:own?.id?'Berth '+own.id:'Berth',desc}}
 }
 let goal=anchor?spot(anchor):null,inside=false,climbed=false,actor=null
 if(anchor==='remote'){
  const berth=layout.berths.find(b=>b.id==='B11'&&b.remote)||layout.berths.find(b=>b.remote)
  if(berth?.ashore){
   const p=berth.ashore
   actor=goal={x:p.x+2,z:p.z,y:p.y}
  }
 }
 if(anchor==='b6')goal=layout.berths.find(b=>b.id==='B6')?.ashore
 if(anchor==='stage')goal={x:281.5,z:178}
 if(anchor==='bar')goal={x:274.5,z:187.6}
 if(anchor==='story_goldie'&&!goal)goal={x:219.5,z:212}
 if(anchor==='story_ned'&&!goal)goal={x:317.5,z:61.6}
 if(id==='wages'){
  if(layout.CO?.t2w){
   const [x,z]=layout.footToHarbor(...layout.CO.t2w(-46,10))
   goal={x,z}
  }else goal=layout.berths.find(b=>b.ashore)?.ashore
 }
 if(id==='shirt'&&!goal)goal=layout.interact.find(q=>q.vendor==='clothes')
 let shift=''
 // The first job is the real counter, not a moving target at Bea's roaming schedule.
 if(id==='wages')({goal,shift}=worker(id,w,goal))
 if(id==='shirt'&&(state.shirtPickedUp||shirtNeedsOrder))goal=spot('story_redcoat')

 let guide=null
 // Salt blue is L7. Stop outside the east-facing front door, clear of the wall.
 if(id==='ribbon'&&missionAccepted(state)){
  if(!layout.CO?.t2w)return {near:false,goal:null}
  goal=hillDoor(layout,-.42)
  guide={title:'The seventh bowl',place:'Salt blue · Hill Street',desc:'Look for the blue house between the yellow and red ones. Take the covered supper to the front step.'}
 }
 if(id==='pit'||id==='run'){
  const {arena,drop}=activity(),buyer=id==='run'?crate():null
  if(arena){
   const wave=arena.wave||1
   goal=arena
   const count=arena.count?' · '+arena.down+'/'+arena.count:''
   guide={title:'Coliseum · Wave '+wave+count,place:'Coliseum',
    desc:id==='run'?'Wave credited. Later waves are optional. Finish the fight or leave the ring for Gallows.':
     !arena.wave?'Get ready. Stay on the sand inside the glowing boundary.':
     !arena.count?'Wave clear. A confirmed paid wave counts; practice waves do not.':
     'Stay inside the glowing line. Keep moving between attacks.'}
  }else if(buyer){
   goal=buyer
   guide={title:buyer.name||'Harbor Fence',place:buyer.name||'Harbor Fence',desc:'Keep the crate dry. Walk to the counter and turn it in for a stamped receipt.'}
  }else if(id==='run'&&drop){
   goal=drop
   guide={title:'Recover crate · '+drop.seconds+'s',place:'Your crate',desc:'Get close to reclaim it before another pirate takes it. If it disappears, return to the mill.'}
  }
 }
 if(id==='refit'&&!goal)goal=layout.interact.find(q=>q.open==='upgrades')
 if(anchor==='cave'){
 const inner=spot('skull_idol_altar')
 if(inner){
  actor={x:inner.x+1.94,z:inner.z-1.58,y:layout.FM?.SKULL?.y??world.ground(inner.x,inner.z)}
  if(d(w,actor)<22)goal=actor
  inside=d(w,actor)<3.5&&Math.abs(w.y-actor.y)<1.35
 }
 }
 if(id==='gun'&&state.visited){
  goal=battle.voyageLine?.()||battle.targets?.[0]||goal
  guide={title:'Musket range',place:'Firing line',desc:'Stand behind the firing line. Draw the musket and hit any flip target.'}
 }
 if(anchor==='rook'){
 const t=TOWERS.find(t=>t.id==='red_rook')
 if(t&&(id==='lookout'||!state.scouted)){
 const high=w.y>=t.y+RISE-1.5
 const [x,z]=layout.footToHarbor(t.x-.36,t.z-5.9)
 const [ex,ez]=layout.footToHarbor(t.entry.x,t.entry.z)
 actor={x,z,y:t.y+RISE}
 goal=high?actor:{x:ex,z:ez,y:t.y}
 climbed=high&&d(w,actor)<3.7&&Math.abs(w.y-actor.y)<.42
 }else if(id==='hunt'&&state.scouted){
  const p=camps.find(x=>x.id===state.camp)||nearestCamp(w)
  goal=p
  if(p){
   const inside=(foot()&&d(w,p)<p.leash)
   guide={title:'Scouts · '+state.encounters.length+'/3 / '+p.label,place:p.label,camp:p.id,inside,
    desc:inside?'Search this area for hostile Pilly. Only confirmed patrol defeats count.':'Leave the tower by the stairs and follow the marker to the patrol area.'}
  }
 }else goal=null}
 if(!goal||!Number.isFinite(goal.x)||!Number.isFinite(goal.z))return {goal:null,near:false}
 const y=goal.y??world.ground(goal.x,goal.z)
 const bar=anchor==='bar'&&w.x>=268.7&&w.x<=280.3&&w.z>=186&&w.z<=189.3&&Math.abs(w.y-y)<1.9
 const near=foot()&&w.active&&!w.air&&!w.body?.air&&!w.body?.swim&&!w.swim&&!w.ride&&!w.rest&&!battle.me.down&&
 (anchor==='rook'?climbed:anchor==='cave'?inside:anchor==='bar'?bar:d(w,goal)<(id==='ribbon'&&missionAccepted(state)?2.25:anchor==='lagoon_fish'?3.2:4.3)&&Math.abs(w.y-y)<(challenge(id)?1.9:4))
 return {goal,near,inside,climbed,actor,shift,guide}
 }
 function offerAt(loc=locate()){
 const [id]=route[state.at],giver=missionGivers[id]
 if(!giver||missionAccepted(state)||casePending(state))return null
 let [name,anchor,dialogue]=giver
 let goal=loc.goal,actor=loc.actor,shift=loc.shift,castId=id
 // Tallow waits at the inner grate for both chapters. Keep the actor's
 // offer/map pin on that same anchor, not on the cave's travel waypoint.
 const innerTallow=anchor==='cave'&&(id==='cave'||id==='echo')
 if(innerTallow)goal=actor
 else if(anchor){
  goal=spot(anchor);actor=null
  if(anchor==='pier'&&layout.CO?.t2w){const [x,z]=layout.footToHarbor(...layout.CO.t2w(-46,10));goal={x,z}}
  if(anchor==='pier'&&goal)({goal,shift}=worker('wages',walker.w,goal))
 }
 if(!goal)return null
 // Barnaby follows a real day/night schedule; the distinct watch foreman
 // covers the cargo station when he is away, never duplicating Barnaby.
 if((id==='wages'||id==='brew'||id==='steps')&&shift==='desk'){
  name='Dock foreman';actor=goal;castId='foreman'
  if(id==='steps')dialogue='Barnaby left me his tally. One boat at B6, no cargo. Check the wet prints near the mooring.'
 }
 const w=walker.w,y=goal.y??world.ground(goal.x,goal.z)
 const near=!!(foot()&&w.active&&!w.air&&!w.body?.air&&!w.swim&&!w.body?.swim&&!w.ride&&!w.rest&&!battle.me.down&&
  (innerTallow?loc.near&&loc.inside&&d(w,goal)<3.2&&Math.abs(w.y-y)<1.65:anchor?d(w,goal)<3.2&&Math.abs(w.y-y)<1.65:loc.near&&d(w,goal)<3.2&&Math.abs(w.y-y)<1.65))
 return {name,dialogue,goal,actor,near,castId,mode:'offer'}
 }
 function starterAt(loc=locate()){
  if(route[state.at][0]!=='shirt'||!missionAccepted(state)||!loc.goal)return null
  const mode=state.shirtPickedUp?'turnin':shirtNeedsOrder?'reissue':'pickup'
  const w=walker.w,y=loc.goal.y??world.ground(loc.goal.x,loc.goal.z)
  const near=loc.near&&d(w,loc.goal)<2.9&&Math.abs(w.y-y)<1.5
  return {mode,near,goal:loc.goal,name:mode==='pickup'?'Bea · '+tr('Clothes Shop'):'Cap’n Redcoat',dialogue:mode==='pickup'?
   'Redcoat’s voucher covers one shirt. Pick yours, then claim and wear it for 0 Booty.':
   mode==='reissue'?'Let me confirm your order. Bea can then issue the free shirt I promised.':
   'Good. You’re ready to work. Go to Jetty 3 for the cargo shift. Tell Barnaby or the dock foreman I sent you.'}
 }
 const conversation=()=>starterAt()||offerAt()
 function dismissOffer(restoreTalk=false){
  endNpcLine('voyage')
  returnToTalk=restoreTalk&&panel.contains(document.activeElement)
  offerOpen=false;panel.setAttribute('data-offer-open','0');last=''
 }
 async function starterRequest(o){
  if(shirtWork||!o?.near||o.mode!=='pickup'||!offerOpen)return
  const initialOwner=owner,item=shirtSelected
  const task={};shirtWork=task;shirtError='';last='';renderOffer(o)
  let reply;try{reply=await starterShirt(item)}catch{}
  if(shirtWork!==task)return
  shirtWork=null;last='';account()
  if(owner!==initialOwner||route[state.at][0]!=='shirt'||!missionAccepted(state)||!live())return
  if(item){
   if(!hasStarterShirtReceipt(reply)||reply.outfit!==reply.item.split(':')[2]){
    shirtError='The shop couldn’t confirm your shirt. Try again. You won’t be charged.';return
   }
   // The request was made at the counter. A late receipt must not be lost if the
   // customer closes the card or steps away; identity and stage are still checked.
   emit('shirt-pickup',{near:true,receipt:reply})
   dismissOffer();destination=null;toast(STARTER_SHIRTS[reply.item].toUpperCase()+' COLLECTED · Return to Cap’n Redcoat',2700)
  }else if(reply?.ok===true&&Array.isArray(reply.choices)){
   if(!reply.accepted){
    shirtNeedsOrder=true;dismissOffer();toast('Check in with Cap’n Redcoat to confirm your shirt order',2500);return
   }
   shirtOptions=reply.choices.filter((key,index,all)=>Object.hasOwn(STARTER_SHIRTS,key)&&all.indexOf(key)===index)
   shirtSelected=shirtOptions.includes(reply.claimed)?reply.claimed:null
   if(!shirtOptions.length)shirtError='Your shirt choices could not be loaded. Try again.'
  }else shirtError='The shirt counter is temporarily unavailable. Try again. You won’t be charged.'
 }

 function openOffer(at,expectedOwner){
 if(!live()||blocked()||films?.guard())return false
 account()
 const o=conversation()
 if(at!==state.at||owner!==expectedOwner||!o?.near)return false
 offerOpen=true;last='';if(o.mode==='turnin')shirtError='';cast?.speak();renderOffer(o)
 // Only direct conversations can start speech. Rendering, hints and replays are silent.
 if(o.castId!=='foreman') npcLine('voyage',o.mode==='offer'?route[at][0]:o.mode,
   ()=>!stopped&&offerOpen&&live()&&at===state.at&&owner===expectedOwner&&!films?.guard()&&!!conversation()?.near)
 if(o.mode==='pickup'&&!shirtOptions&&!shirtWork)starterRequest(o)
 focusJournalControl(panel.querySelector('[data-offer-focus=busy]')||panel.querySelector('button:not(:disabled)'))
 return true
 }
 async function confirmRedcoatOrder(o,at,expectedOwner){
  if(shirtWork||!o?.near)return false
  const task={};shirtWork=task;shirtError='';last='';renderOffer(o)
  let receipt;try{receipt=await starterShirt(null,'accept')}catch{}
  if(shirtWork!==task)return false
  shirtWork=null;last='';account()
  if(owner!==expectedOwner||at!==state.at||!live())return false
  if(!receipt?.ok||receipt.receipt!=='first_voyage_redcoat_accepted_v1'){
   shirtError='Redcoat couldn’t confirm the order. Try again when connected.';return false
  }
  shirtNeedsOrder=false;return true
 }
 async function acceptOffer(at,expectedOwner){
 if(!live()||blocked()||films?.guard())return
 account()
 const o=offerAt()
 if(!offerOpen||at!==state.at||owner!==expectedOwner||!o?.near)return
 if(route[at][0]==='shirt'&&!(await confirmRedcoatOrder(o,at,expectedOwner)))return
 if(route[at][0]==='shirt'&&!live())return
 emit('accept',{near:true})
 dismissOffer();offerNear=false;available=null;destination=null;collapsed=true;lastNear=null;last=''
 toast('MISSION ACCEPTED · '+route[state.at][1],2200)
 }
 function renderOffer(o){
 const sig=[language(),o.mode,owner,state.at,o.name,o.dialogue,o.near,offerOpen,shirtOptions,shirtSelected,!!shirtWork,shirtError,films?.pending,films?.loading].join('/')
 if(last===sig)return
 const prior=panel.contains(document.activeElement)?document.activeElement.dataset.offerFocus:''
 const restore=returnToTalk&&!offerOpen&&(panel.contains(document.activeElement)||document.activeElement===document.body)
 returnToTalk=false
 last=sig;panel.replaceChildren();panel.style.pointerEvents='auto';panel.setAttribute('data-offer-open',offerOpen?'1':'0')
 const title=document.createElement('strong');title.textContent=(o.mode==='offer'?'! ':'')+o.name
 title.style.cssText='display:block;color:#ffe29c;font:700 16px system-ui;margin:2px 0 6px';panel.append(title)
 const at=state.at,expectedOwner=owner
 const info=document.createElement('div');info.textContent=tr(offerOpen?o.dialogue:o.mode==='offer'?'Mission available':o.mode==='pickup'?'Choose your one free shirt':o.mode==='reissue'?'Confirm your shirt order':'Bring Bea’s receipt to Redcoat');panel.append(info)
 if(offerOpen){
  if(shirtWork){
   const status=document.createElement('div');status.dataset.offerFocus='busy'
   status.setAttribute('role','status');status.tabIndex=-1
   status.textContent=tr(o.mode==='turnin'?'Checking receipt…':o.mode==='pickup'?'Checking with the shop…':'Checking order…')
   panel.append(status)
  }
  if(o.mode==='offer'||o.mode==='reissue'){
   if(shirtError){const err=document.createElement('div');err.setAttribute('role','status');err.textContent=tr(shirtError);panel.append(err)}
   const accept=button(shirtWork?'Checking order…':o.mode==='offer'?'Accept mission':'Confirm my shirt order',async()=>{
    if(o.mode==='offer')return acceptOffer(at,expectedOwner)
    if(await confirmRedcoatOrder(starterAt(),at,expectedOwner)){dismissOffer();toast('Shirt order confirmed · Visit Bea’s counter',2400)}
   })
   accept.disabled=!!shirtWork;accept.setAttribute('data-ok','yes')
  }
  if(o.mode==='pickup'){
   const pickup=()=>starterAt()
   if(shirtError){const err=document.createElement('div');err.setAttribute('role','status');err.textContent=tr(shirtError);err.style.color='#ffd98b';panel.append(err)}
   const body=shirtFit?.()===1?'_f':''
   for(const key of shirtOptions||[]){
    const pick=button(STARTER_SHIRTS[key],()=>{if(!shirtWork){shirtSelected=key;last='';renderOffer(o);focusJournalControl(panel.querySelector('[data-ok=yes]'))}})
    const tile=document.createElement('span'),art=document.createElement('img')
    tile.style.cssText='position:relative;display:block;width:44px;height:34px;overflow:hidden;order:-1;justify-self:center'
    art.alt='';art.decoding='async';art.setAttribute('aria-hidden','true')
    art.src='./assets/pirates/thumbs/refit807/outfit_'+key.split(':')[2]+body+'.png'
    art.style.cssText='position:absolute;top:-20px;left:50%;transform:translateX(-50%);width:108px;height:60px;max-width:none'
    art.addEventListener('error',()=>{tile.hidden=true;tile.style.display='none'})
    tile.append(art);pick.append(tile)
    pick.style.cssText+=';display:inline-grid;vertical-align:top;width:31%;min-width:0;min-height:65px;margin:5px 2px 4px 0;box-sizing:border-box;justify-items:center;align-content:start;gap:3px;text-align:center;font-size:11px;line-height:12px;padding:3px 1px'
    pick.dataset.offerFocus=key;pick.setAttribute('aria-pressed',String(key===shirtSelected));pick.disabled=!!shirtWork
    if(key===shirtSelected)pick.style.borderColor='#ffcf65'
   }
   if(!shirtWork&&shirtSelected)button('Claim & wear · 0 Booty',()=>starterRequest(pickup())).setAttribute('data-ok','yes')
   else if(!shirtWork&&!shirtOptions?.length)button('Retry the shirt counter',()=>{shirtSelected=null;starterRequest(pickup())}).setAttribute('data-ok','yes')
  }
  if(o.mode==='turnin'){
   if(shirtError){const err=document.createElement('div');err.setAttribute('role','status');err.textContent=tr(shirtError);panel.append(err)}
   const handIn=button(shirtWork?'Checking receipt…':'Hand in receipt & get next job',async()=>{
    if(!live()||blocked()||shirtWork)return
    account();if(!offerOpen||at!==state.at||owner!==expectedOwner||!starterAt()?.near)return
    const task={};shirtWork=task;last='';shirtError='';renderOffer(o)
    let receipt;try{receipt=await starterShirt(null,'return')}catch{}
    if(shirtWork!==task)return
    shirtWork=null;last='';account()
    if(at!==state.at||owner!==expectedOwner||!live())return
    emit('shirt-turnin',{near:true,receipt})
    if(at===state.at){shirtError='Redcoat couldn’t verify your receipt. Try again when connected.';return}
    dismissOffer();toast('NEXT JOB · Cargo shift at Jetty 3',2700)
   })
   handIn.disabled=!!shirtWork;handIn.setAttribute('data-ok','yes')
  }
  button(o.mode==='offer'?'Not now':'Close conversation',()=>dismissOffer(true)).setAttribute('data-ok','no')
  if(switchChapter&&!shirtWork&&o.mode==='offer')button('Play The Fifth Light · Chapters I–III',()=>switchChapter('fifth'))
  const primary=panel.querySelector('[data-ok=yes]');if(primary)primary.dataset.offerFocus='primary'
  panel.querySelector('[data-ok=no]').dataset.offerFocus='close'
 }else{
  const talk=button(o.mode==='turnin'?'Report to Cap’n Redcoat':tr('Talk to {name}').replace('{name}',()=>o.name),()=>openOffer(at,expectedOwner))
  if(switchChapter&&!shirtWork&&o.mode==='offer')button('Play The Fifth Light · Chapters I–III',()=>switchChapter('fifth'))
  talk.dataset.offerFocus='talk'
  if(restore)focusJournalControl(talk)
  addSceneButton()
 }
 if(offerOpen&&prior){
  const controls=[...panel.querySelectorAll('[data-offer-focus]')]
  const same=controls.find(el=>el.dataset.offerFocus===prior&&!el.disabled)
  const fallback=controls.find(el=>el.dataset.offerFocus==='busy')||controls.find(el=>el.dataset.offerFocus!=='close'&&!el.disabled)||controls.find(el=>!el.disabled)
  focusJournalControl(same||fallback)
 }
 }
 function earnedScenes(){
  const id=route[state.at][0],after=key=>state.at>route.findIndex(row=>row[0]===key)
  return [
   ...(state.map?['caseB']:[]),
   ...(after('bell')||id==='bell'&&missionAccepted(state)?['gillA']:[]),
   ...(after('bell')?['gillB']:[]),
   ...(after('signal')?['wickB']:[]),
   ...beacons.filter((_,i)=>state.kit.work[i]===3).map(b=>b.key+'B'),
   ...(after('report')?['lampsB']:[]),
   ...(after('seal')?['berthB']:[]),
   ...(after('echo')?['caveB']:[]),
   ...(after('lookout')?['pennantB']:[]),
   ...(after('splice')?['shipB']:[]),
   ...(after('steps')?['cookA']:[]),
   ...(after('supper')?['cookB']:[]),
   ...(after('stage')?['musicA']:[]),
   ...(after('reverse')?['hillB']:[]),
   ...(after('dispatch')||id==='dispatch'&&missionAccepted(state)?['mealA']:[]),
   ...(after('ribbon')?['mealB']:[])
  ]
 }
 function replayScenes(ids){
  if(!films||!ids.length)return
  const text=document.createElement('div')
  text.textContent='Earned scenes · Play in Safe Harbor with your ship moored.'
  text.style.cssText='border-top:1px solid #a78247;margin-top:8px;padding-top:6px;color:#a8e5d6';panel.append(text)
  const at=state.at,key=owner
  for(const id of ids)button('Replay · '+filmText[id][0],()=>{
   account();if(owner!==key||state.at!==at||!live()||blocked()||!earnedScenes().includes(id))return
   closePuzzle()
   if(films.offer(id,at))films.watch()
   else if(films.disabled)toast('Enable films in Notes to replay a scene.',2250)
  }).dataset.sceneReplay=id
 }
 function addSceneButton(){
  if(!films?.pending)return
  const text=films.loading?'Cancel loading scene':'Watch scene · '+films.title
  const next=button(text,()=>{
   if(films.loading)films.finish()
   else {closePuzzle();films.watch()}
   last=''
  })
  next.setAttribute('data-scene-watch','1')
 }
 function emit(action,extra={}){
 if(stopped||!live()||films?.guard())return
 account()
 const prev=state
 state=reduceVoyage(prev,{stage:state.at,action,...extra})
 if(prev===state)return
 try{localStorage.setItem(owner,JSON.stringify(state))}catch{}
 if(action==='accept')films?.finish()
 const film=sceneFor(prev,state,route[prev.at][0],action)
 if(film)films?.offer(film,state.at,{immediate:action==='accept'&&!offerOpen})
 if(action==='patrol')toast(state.encounters.length===3?'OUTER CHANNEL · 04:00 · Take the order to Otto':'Order strip '+state.encounters.length+'/3 · '+['OUTER','CHANNEL'][state.encounters.length-1],2800)
 else if(casePending(prev)&&state.map){closePuzzle();toast('CASE OPEN · Take the chart to Grandpa Gill',2600)}
 else if(prev.at!==state.at)toast('FIRST VOYAGE · '+route[state.at][1],2300)
 if(prev.at!==state.at){endNpcLine('voyage');closePuzzle();book=reading=false;destination=null;offerOpen=offerNear=false;available=null;collapsed=true;lastNear=null}
 last=''
 }
 function press(action,at,tower,expectedStep,puzzle,stamp){
 if(!live()||blocked()||films?.guard())return
 account();if(at!==state.at||!missionAccepted(state)&&!casePending(state))return
 const {near,inside,i}=locate()
 if(!near)return
 if(puzzle){
  if(stamp!==state||puzzle.bearing!==state.bearing||puzzle.owner!==owner||puzzle.caseStep!==state.caseStep||puzzle.castMark!==state.castMark||puzzle.pull!==state.pull||puzzle.leadMark!==state.leadMark||puzzle.step!==state.step)return
  const before=state
  const lead=leadTrial(route[at][0],state)
  emit(action,{near,inside,bearing:puzzle.bearing,caseStep:puzzle.caseStep,castMark:puzzle.castMark,pull:puzzle.pull,leadMark:puzzle.leadMark,step:puzzle.step})
  if((action==='last-short'||action==='last-long')&&before!==state){
   signal?.ring(action==='last-long')
   try{bellSound?.(action==='last-long')}catch{}
  }
  if(lead?.mode==='echo'&&action==='lead-ring')try{bellSound?.(lead.i===1)}catch{}
  if(before===state){
   const guide=finalTrial(before)?.hint||lead?.hint||(casePending(state)?'Check Goldie’s Notes and try that dial again.':
    action==='tow-cast'?'Aim beyond the fourth stake. The hook stayed where it was.':
    action.includes('seat')?'Look for blue thread on the rail of the seat.':
    action==='tow-ease'||action==='tow-reel'?'Watch the line: ease it on a tight pull; reel when slack.':'You reached the end of the casting marks.')
   toast(guide,1950)
  }else{clock=0;tick(0)} // A rapid second click uses the newly rendered dial/line phase.
  return
 }
 const task=challenge(route[at][0])?.[state.step]
 if(task){
  if(state.step!==expectedStep)return
  cast?.speak()
  if(action!=='choice-'+task[2]){toast(task[3],1900);return}
  emit(action,{near,step:expectedStep});return
 }
 if(action==='inspect-blade'||action==='inspect-gun'||action==='miscount'){
  const slot=route[at][0]
  if(!battle.voyageLoadout?.(slot)){toast('Equip a weapon at this counter first.',1700);return}
  if(action==='miscount'){toast('Four paid for. Just one left on the rack.',1900);return}
  if(action!=='inspect-'+slot)return
  if(slot==='blade')emit('sword',{near})
  if(slot==='gun'&&!state.visited)emit('draw',{near})
  return
 }
 if(action==='receipt'||action==='scout')cast?.speak()
 if(route[at][0]==='lights'){
 if(tower!==i)return
 const before=state.kit
 emit(action,{near,gallery:true,tower:beacons[i].id})
 if(action==='test'){
 if(state.kit===before)toast('Check the bearing on the test mirror.',1450)
 else{tracked=-1;toast(beacons[i].title+' answered · '+lampCount(state.kit)+'/4',1650)}
 }
 return
 }
 if(state.at===1&&action!==(state.wage?'keep':'send')){toast('Check the cargo label.',1300);return}
 if(route[at][0]==='brew'){
  if(action==='close'&&state.fill!==4){toast(state.fill<4?'Below the brass line. Keep filling.':'Drain back to four marks.',1800);return}
  if(action==='blue'){toast('Blue is Nell’s color. This order asks for red.',2000);return}
 }
 if(route[at][0]==='refit'&&(action==='early-watch'||action==='late-watch')){
  toast('Wrong sailing time. Check the completed order in Notes.',2300);return
 }
 emit(action,{near,inside,...(action==='scout'?{camp:nearestCamp(walker.w)?.id}:{})})
 }
 function button(text,fn){
 const b=document.createElement('button');b.type='button';b.textContent=tr(text)
 b.style.cssText='font:600 13px system-ui;min-height:42px;background:#23413f;color:#ffdf9f;border:1px solid #69847b;border-radius:8px;margin:4px 4px 0 0;padding:6px 10px;pointer-events:auto'
 for(const evt of ['pointerdown','mousedown','touchstart','touchend','pointerup'])b.addEventListener(evt,e=>e.stopPropagation())
 b.onclick=e=>{e.stopPropagation();fn()};panel.append(b);return b
 }
 // Keep keyboard/controller focus readable without scrolling the game's
 // viewport when the short-screen journal puts a control below the notes.
 function focusJournalControl(control){
  if(!control)return
  control.focus({preventScroll:true})
  const target=control.getBoundingClientRect(),box=panel.getBoundingClientRect()
  const top=box.top+panel.clientTop,bottom=top+panel.clientHeight
  if(target.top<top)panel.scrollTop+=target.top-top
  else if(target.bottom>bottom)panel.scrollTop+=target.bottom-bottom
 }
 function puzzleGauge(id){
  const bar=document.createElement('div')
  bar.style.cssText='display:flex;gap:4px;margin:8px 0 3px;align-items:center'
  const tag=(text,color,lit=false)=>{
   const c=document.createElement('span');c.textContent=text;c.style.cssText='flex:1;text-align:center;border-radius:6px;min-height:21px;padding:4px 0;background:'+color+';border:1px solid '+(lit?'#f8d186':'#60828a')+';font-weight:'+(lit?'800':'500')
   bar.append(c)
  }
  if(casePending(state)){
   bar.setAttribute('aria-label','Brass case: '+state.caseStep+' of three dials opened')
   for(let j=0;j<3;j++)tag(['Masts','Guns','Bells'][j],j<state.caseStep?'#235a56':j===state.caseStep?'#715027':'#163343',j===state.caseStep)
  }else if(id==='bell'){
   if(state.step===0){
    bar.setAttribute('aria-label','Outer pier casting marks: hook at '+state.castMark)
    for(let mark=1;mark<=6;mark++)tag(String(mark),state.castMark===mark?'#805926':mark===4?'#36474b':'#163343',state.castMark===mark)
   }else if(state.step===1){
    bar.setAttribute('aria-label',state.pull+' of six pulls completed')
    for(let j=0;j<6;j++)tag(j<state.pull?'✓':String(j+1),j<state.pull?'#235a56':'#163343',j===state.pull)
   }else{
    bar.setAttribute('aria-label','Canoe from bow to stern. A blue binding is visible on seat 2.')
    for(let i=1;i<=4;i++)tag(String(i),i===2?'#234f7e':'#654827',false)
   }
  }
  panel.append(bar)
 }
 function render(near,i,options,shift,guide){
 const sig=[language(),state.bearing,state.caseStep,state.castMark,state.pull,state.leadMark,puzzlePad,state.orderRead,guide?.camp,guide?.inside,guide?.title,guide?.desc,owner,state.at,state.step,near,i,state.kit.work,state.kit.lens,state.fill,state.tapped,shift,state.wage,state.scouted,state.visited,state.encounters.length,collapsed,book,reading,films?.pending,films?.loading,films?.disabled].join('/')
 if(last===sig)return
 const activeWithin=panel.contains(document.activeElement)?document.activeElement:null
 const priorChoice=activeWithin?.dataset.puzzleAction,priorJournal=activeWithin?.dataset.journalFocus
 let puzzleTarget=null
 last=sig;panel.replaceChildren();panel.style.pointerEvents=near||book||!collapsed?'auto':'none';panel.setAttribute('data-puzzle-pad',puzzlePad?'1':'0')
 const [name,desc]=shirtNeedsOrder?['Confirm your shirt order','Return to Cap’n Redcoat to confirm your order before visiting the clothes shop.']:guide?[guide.title,guide.desc]:prompt(state),at=state.at
 const top=button('',()=>{collapsed=!collapsed;reading=false;if(collapsed){book=false;closePuzzle()}last=''})
 top.style.cssText='display:grid;width:100%;box-sizing:border-box;text-align:left;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:3px 8px;background:transparent;border:0;color:#ffe29c;min-height:38px;padding:0 2px;margin:0;pointer-events:auto;cursor:pointer'
 top.dataset.journalFocus='header';top.setAttribute('aria-expanded',String(!collapsed));top.setAttribute('aria-label',(collapsed?'Expand':'Collapse')+' mission '+name)
 const kicker=document.createElement('span');kicker.textContent=tr('MISSION')+' · '+(at===route.length-1?'COMPLETE':String(at+1)+'/'+(route.length-1));kicker.style.cssText='font:750 10px system-ui;letter-spacing:.08em;color:#f3cf88;grid-column:1'
 const title=document.createElement('span');title.textContent=tr(name);title.style.cssText='font:750 13px system-ui;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;grid-column:1'
 const chev=document.createElement('span');chev.textContent=collapsed?'⌄':'⌃';chev.style.cssText='grid-column:2;grid-row:1/3;font:750 15px system-ui;color:#e5c687'
 top.append(kicker,title,chev)
 if(collapsed&&route[at][0]==='end')addSceneButton()
 if(!collapsed){const track=document.createElement('div');track.style.cssText='background:#36525b;height:3px;margin:7px 0 9px;border-radius:3px'
 const progress=document.createElement('div');progress.style.cssText='background:#86e0bf;height:3px;width:'+Math.min(100,100*at/route.findIndex(x=>x[0]==='dispatch'))+'%';track.append(progress);panel.append(track)}
 if(!collapsed){
 if(switchChapter)button('Play The Fifth Light · Chapters I–III',()=>switchChapter('fifth'))
 const step=state.step,id=route[at][0],finish=finalTrial(state),lead=missionAccepted(state)&&leadTrial(id,state),task=finish||lead||id==='bell'?null:challenge(id)
 if(shift){
  const point=document.createElement('div')
  point.style.cssText='color:#99e4d8;font-weight:650;margin:3px 0 5px'
  point.textContent=shift==='desk'?(at?'Barnaby’s cargo station · Jetty 3':'Bea’s counter · Clothes Shop'):(at?'Find Barnaby on Jetty 3':'Meet Bea by the clothes shop')
  panel.append(point)
 }
 const info=document.createElement('div');info.textContent=tr(near&&finish?finish.line:near&&lead?lead.line:near&&id==='bell'?towPrompt(state):near&&task?'Step '+(step+1)+'/'+task.length+' · '+task[step][0]:desc);panel.append(info)
 if(near&&finish){
  const plate=document.createElement('div')
  plate.style.cssText='position:relative;overflow:hidden;border-radius:7px;margin:8px 0 6px;background:#102831'
  const still=document.createElement('img')
  still.src=watchPlate(finish.art);still.alt=finish.line
  still.style.cssText='display:block;width:100%;height:clamp(72px,16vh,136px);object-fit:cover'
  plate.append(still)
  if(finish.art==='dial'){
   const disc=document.createElement('div')
   disc.style.cssText='position:absolute;inset:4px auto 4px 50%;transform:translateX(-50%);aspect-ratio:1;border-radius:50%;border:2px solid #ddb565;background:radial-gradient(circle,#113344 0 58%,transparent 59%),repeating-conic-gradient(#dabb78 0deg 1deg,#092333 1deg 15deg)'
   const hand=document.createElement('div')
   hand.style.cssText='position:absolute;bottom:50%;height:44%;width:6%;left:47%;background:#ffe4a1;clip-path:polygon(50% 0,100% 100%,0 100%);transform-origin:50% 100%;transform:rotate('+(65+state.bearing*15)+'deg)'
   disc.append(hand);plate.append(disc)
  }
  const data=document.createElement('div')
  data.textContent=tr(finish.detail);data.style.cssText='color:#fdd88b;font-weight:700;margin:4px 0 8px'
  panel.append(plate,data)
 }else if(near&&lead){
  const card=document.createElement('div')
  card.innerHTML=markEvidence(lead.mode,state.leadMark,lead.n,lead.i,lead.seen)
  panel.append(card)
 }else if(near&&dockPuzzle(state))puzzleGauge(id)
 if(near&&route[at][0]==='brew'){
  const gauge=document.createElement('div')
  gauge.style.cssText='display:flex;gap:3px;align-items:center;margin:10px 0;color:#ffde95'
  gauge.setAttribute('role','img');gauge.setAttribute('aria-label','Practice cask at '+state.fill+' marks. Goal is four.')
  for(let j=1;j<=6;j++){
   const mark=document.createElement('div')
   mark.style.cssText='flex:1;text-align:center;font-weight:700;line-height:24px;border-radius:3px;background:'+(j<=state.fill?(j<=4?'#835420':'#983e29'):'#233e45')+';border:1px solid '+(j===4?'#ffd97b':'#526c70')
   mark.textContent=String(j);gauge.append(mark)
  }
  panel.append(gauge)
 }
 addSceneButton()
 if(options){
 const tower=beacons[i],line=document.createElement('div')
 line.style.cssText='margin:5px 0;color:#9af6da;font-weight:600'
 line.textContent=tower?tower.mark+' · '+tower.title+' · '+(near?instructions(state.kit,i):tower.side):'Enable the island and sandbar stairs to reach the remaining lights.'
 panel.append(line)
 if(near)for(const [action,t] of lampActions(state.kit,i))button(t,()=>press(action,at,i))
 else if(options.length>1)button('Change tower',()=>{tracked=options[(options.findIndex(x=>x.i===i)+1)%options.length].i;last=''}).dataset.journalFocus='tower-cycle'
 if(!near)button(reading?'Close tower list':'Choose a lighthouse',()=>{reading=!reading;last=''}).dataset.journalFocus='tower-list'
 if(reading&&!near){
  const where=document.createElement('div')
  where.style.cssText='margin:6px 0 2px;color:#b3e3e2;font-size:13px'
  where.textContent='Pick a destination to mark it on the chart.'
  panel.append(where)
  for(const [idx,b] of beacons.entries()){
   const candidate=options.find(q=>q.i===idx)
   const label=b.mark+'  '+b.title+' · '+b.side
   if(candidate){
    const chosen=button(label,()=>{tracked=idx;reading=false;last=''})
    chosen.dataset.journalFocus='tower:'+b.id
    chosen.style.width='100%';chosen.style.textAlign='left'
    chosen.setAttribute('aria-pressed',String(i===idx))
    if(i===idx)chosen.style.borderColor='#ffc67b'
   }else{
    const done=document.createElement('div')
    done.style.cssText='padding:8px 4px;color:#9ae1d4'
    done.textContent=label+(state.kit.work[idx]===3?' · Signal clear':' · No stairs')
    panel.append(done)
   }
  }
 }
 }
 if(book){
 const record=document.createElement('div')
 record.style.cssText='border-top:1px solid #a78247;margin-top:6px;padding-top:5px;color:#a8e5d6'
 record.textContent=state.map?'✕  Fishing pier · Outer piling. The chart shows an empty canoe and a nick in a brass bell. Two taps and one long ring.':(at?'Last stop · '+route[at-1][1]:'No stops completed yet.')+' Practice items only count toward this voyage.'
 panel.append(record)
 if(casePending(state)){
  const count=document.createElement('div');count.textContent='Goldie’s log · Three masts. Five guns per side. Four bells from the flagship.';count.style.cssText='color:#ffdd97;padding-top:6px';panel.append(count)
 }
 if(at>=1)for(const clue of ['Nell stitched the blue binding on the crew shirts.','The rush order at Jetty 3 bore Nell’s name.','The order specified red wax. Nell used blue.','Nell never came to the Kraken. Someone left a swordsmith’s chit in her place.','Three blades went missing from the order.','The Pilly carried steel from Gallows.','The crate for the Fence bore the same red wax.','Tallow marked three Pilly scouts on the receipt.'].slice(0,at)){
  const note=document.createElement('div');note.textContent=clue;note.style.cssText='color:#ffdb91;padding-top:5px';panel.append(note)
 }
 if(state.encounters.length||at>9){
  const line=document.createElement('div')
  const count=at>9?3:state.encounters.length
  line.textContent='Sailing order · '+['OUTER','CHANNEL','04:00'].map((piece,i)=>i<count?piece:'···').join(' / ')
  line.style.cssText='color:#ffdf9f;padding-top:6px';panel.append(line)
 }
 if(at>13){
  for(const r of route.slice(0,at).reverse()){
   const clue=guideClue(r[0]);if(!clue)continue
   const line=document.createElement('div');line.textContent=clue;line.style.cssText='padding:5px 0;border-bottom:1px solid #527074;color:#ffdb91';panel.append(line)
  }
 }
 replayScenes(earnedScenes())
 if(films)button(films.disabled?'Enable films':'Skip all films',()=>{films.setSkip(!films.disabled);last=''})
 if(options)for(const [idx,b] of beacons.entries()){
 const line=document.createElement('div')
 line.textContent=b.title+' · '+['Unvisited','Socket empty','Test pending','Signal clear'][state.kit.work[idx]]
 panel.append(line)
 }
 }
 if(guide?.camp!=null){
  button('Next camp',()=>chooseCamp(guide.camp,false))
  button('Nearest camp',()=>chooseCamp(guide.camp,true))
 }
 if(near&&route[at][0]==='blade'){
  const clue=document.createElement('div');clue.textContent='The chit says four. One left on the rack. How many are missing?'
  clue.style.cssText='margin:6px 0;color:#9ae1d4';panel.append(clue)
  button('Two',()=>press('miscount',at));button('Three',()=>press('inspect-blade',at));button('Four',()=>press('miscount',at))
 }
 if(near&&route[at][0]==='gun'&&!state.visited)button('Inspect equipped musket',()=>press('inspect-gun',at))
 const puzzle=near&&dockPuzzle(state)?{owner,bearing:state.bearing,caseStep:state.caseStep,castMark:state.castMark,pull:state.pull,leadMark:state.leadMark,step}:null
 const stamp=state
 let firstChoice=null,priorButton=null
 if(near)for(const [a,t] of controls(state)){
  const b=button(t,()=>press(a,at,i,step,puzzle,stamp))
  if(puzzle||localPadChoices()){b.setAttribute('data-puzzle-action',a);firstChoice??=b;if(a===priorChoice)priorButton=b}
 }
 if(puzzleFocus&&firstChoice){puzzleFocus=false;firstChoice.setAttribute('data-ok','yes');puzzleTarget=firstChoice}
 else if(priorChoice)puzzleTarget=priorButton||firstChoice
 if(puzzlePad){
  const exit=button(id==='brew'?'Close cask controls':localPadChoices()?'Close mission controls':'Close puzzle controls',closePuzzle);exit.setAttribute('data-ok','no');exit.dataset.journalFocus='puzzle-close'
 }
 const notes=button(book?'Close notes':state.map?'Chart':'Notes',()=>{book=!book;last=''})
 notes.dataset.journalFocus='notes';notes.setAttribute('aria-expanded',String(book))
 }
 if(puzzleTarget)focusJournalControl(puzzleTarget)
 else if(priorJournal&&document.activeElement===document.body){
  const controls=[...panel.querySelectorAll('[data-journal-focus]')]
  const same=controls.find(el=>el.dataset.journalFocus===priorJournal&&!el.disabled)
  // A chosen route closes the list; return to its opener, never another route.
  const list=priorJournal.startsWith('tower:')&&controls.find(el=>el.dataset.journalFocus==='tower-list')
  focusJournalControl(same||list||top)
 }
 }
 function tick(dt){
  update(dt)
  if(!filmFocus)return
  if(stopped||!live()||blocked()||document.hidden||filmFocus.owner!==owner){filmFocus=null;return}
  if(document.activeElement!==document.body){filmFocus=null;return}
  if(panel.hidden)return
  const {replay,watch}=filmFocus
  filmFocus=null
  const target=replay&&[...panel.querySelectorAll('[data-scene-replay]')].find(b=>b.dataset.sceneReplay===replay)
   ||watch&&panel.querySelector('[data-scene-watch]')||panel.querySelector('button')
  target?.focus({preventScroll:true})
 }
 function update(dt){
 if(stopped)return
 if(!live()){clearSignal();closePuzzle();films?.finish();cast?.clear();panel.hidden=true;destination=null;available=null;dismissOffer();offerNear=false;return}
  if(films&&(films.pending||films.guard())){account();films.tick(state.at);if(films.guard()){endNpcLine('voyage');panel.hidden=true;return}}
 updateSignal(dt)
 clock-=dt;if(clock>0)return;clock=.09
 account()
 const loc=locate(),{goal,near,i,options,actor,shift,guide}=loc,[id,title]=route[state.at]
 // Use the same anchor for placement and the scrollable height. If the
 // expanded tracker leaves no usable strip, use the journal's default top.
 const stack=document.querySelector('#story-obj.on')||document.getElementById('hud-inv-row')||document.getElementById('hud-tl')
 const bottom=stack?.getBoundingClientRect().bottom
 const top=bottom&&innerHeight-bottom>=104?Math.round(bottom+8)+'px':''
 if(panel.style.getPropertyValue('--voyage-top')!==top){
  if(top)panel.style.setProperty('--voyage-top',top)
  else panel.style.removeProperty('--voyage-top')
 }
 if(puzzlePad&&(!near||blocked()||!padPuzzle()))closePuzzle()
 if(!missionAccepted(state)&&!casePending(state)&&id!=='end'){
  const o=offerAt(loc);available=o;destination=null
  offerNear=!!(o?.near&&!blocked());if(!offerNear&&offerOpen)dismissOffer()
  if(o){offerQ.x=o.goal.x;offerQ.z=o.goal.z}
  cast?.tick(o?.castId||id,o?.actor,walker.w)
  panel.hidden=!offerNear
  if(offerNear)renderOffer(o)
  else if(films&&foot()&&!blocked()){
   const replays=earnedScenes()
   if(films.pending||replays.length){
    panel.hidden=false
    const signature=['scene',language(),owner,state.at,films.pending,films.loading,films.disabled,book].join('/')
    if(last!==signature){
     const focus=panel.contains(document.activeElement)?document.activeElement.dataset.sceneMenuFocus:null
     last=signature;panel.replaceChildren();panel.style.pointerEvents='auto';addSceneButton()
     if(switchChapter)button('Play The Fifth Light · Chapters I–III',()=>switchChapter('fifth'))
     const browser=replays.length?button(book?'Close scene replays':'Scene replays',()=>{book=!book;last=''}):null
     if(browser){browser.dataset.sceneMenuFocus='browse';browser.setAttribute('aria-expanded',String(book))}
     let preference=null
     if(book){
      replayScenes(replays)
      preference=button(films.disabled?'Enable films':'Skip all films',()=>{films.setSkip(!films.disabled);last=''})
      preference.dataset.sceneMenuFocus='preference'
     }
     if(focus)focusJournalControl(focus==='preference'?preference||browser:browser)
    }
   }
  }
  if(!offerNear&&switchChapter&&live()&&!blocked()&&panel.hidden){
   panel.hidden=false;panel.style.pointerEvents='auto';
   const signature=['chapter-menu',owner,state.at,chapterMenu].join('/');
   if(last!==signature){
    last=signature;panel.replaceChildren();
    const toggle=button(chapterMenu?'MISSIONS ▴':'MISSIONS ▾',()=>{chapterMenu=!chapterMenu;last='';});
    toggle.dataset.missionsToggle='1';toggle.setAttribute('aria-expanded',String(chapterMenu));
    if(chapterMenu){
     const instruction=document.createElement('div');instruction.textContent='First Voyage · Talk to '+(o?.name||'the mission giver')+' to begin.';instruction.style.cssText='padding:6px 2px;font-size:12px';panel.append(instruction);
     button('Play The Fifth Light · Chapters I–III',()=>switchChapter('fifth'));
    }
   }
  }
  return
 }
 available=starterAt(loc);offerNear=!!(available?.near&&!blocked())
 if(!offerNear&&offerOpen)dismissOffer()
 if(lastNear!==near){lastNear=near;collapsed=!near&&!book;last=''}
 cast?.tick(id,actor,walker.w)
 const name=available?.name||guide?.place||beacons[i]?.title||(id==='gun'&&state.visited?'Musket range':title)
 destination=goal?{x:goal.x,z:goal.z,kind:'quest',name,r:guide?.camp!=null?goal.leash:3}:null
 panel.hidden=blocked()
 if(panel.hidden)return
 if(offerNear){
  offerQ.x=available.goal.x;offerQ.z=available.goal.z
  renderOffer(available);return
 }
 if(near){
 if(id==='blade'&&battle.stance===1)emit('sword',{near})
 if(id==='gun'&&battle.stance===2)emit('draw',{near})

 if(id==='refit'&&state.orderRead){const lv=getRunLevels();if(lv.armor>0||lv.cannons>0)emit('refitted',{near})}
 }
 if(route[state.at][0]!==id)return
 render(near,i,options,shift,guide)

 }
 const unsubscribe=receiveVoyage((action,extra)=>{if(typeof action==='string'&&!/^(accept$|shirt-|case-|tow-|lead-|last-)/.test(action))emit(action,extra)},()=>chapterKey(scope()))
 function dispose(){endNpcLine('voyage');clearSignal();stopped=true;unsubscribe();films?.dispose();cast?.clear();panel.remove();destination=null;available=null;offerNear=false;const q=world.footInteract.indexOf(offerQ);if(q>=0)world.footInteract.splice(q,1)}
 return {tick,dispose,active:()=>live()&&(missionAccepted(state)||casePending(state)||offerNear||!!switchChapter),showing:()=>!!films?.guard(),
  padTracker:()=>{if(offerNear){openOffer(state.at,owner);return}if(padPuzzle()&&locate().near&&!blocked()){collapsed=false;puzzlePad=puzzleFocus=true;last='';return}if(!missionAccepted(state)&&!casePending(state)){if(switchChapter){chapterMenu=!chapterMenu;last='';update(0.1);panel.querySelector('button')?.focus({preventScroll:true})}return;}collapsed=false;book=!book;last='';panel.querySelector('button')?.focus()},
  talk:()=>openOffer(state.at,owner),dismissOffer:()=>dismissOffer(true),get offerOpen(){return offerOpen&&offerNear},
  get cardOpen(){return films?.guard()||false},get mission(){return missionAccepted(state)?route[state.at][0]:null},
  suspend:()=>{clearSignal();closePuzzle();films?.finish();cast?.clear();offerNear=false;dismissOffer();available=null;destination=null},target:()=>live()?destination:null,
  questStart:()=>live()&&!missionAccepted(state)&&available?{x:available.goal.x,z:available.goal.z,letter:'!',name:available.name}:null,blips:()=>null,leg:()=>!stopped&&live()&&owner===chapterKey(scope())&&missionAccepted(state)?route[state.at][0]:null}
}

// L7 on Hill Street. Local axes are measured from the door seam at the sill.
// Keep these offsets in sync with lastStreet.py and the Salt blue facade.
function hillDoor(layout,lx=-2){
 const [x,z]=layout.footToHarbor(...layout.CO.t2w(lx,-146.065))
 return {x,z}
}
function mountHillSignal(T,scene,layout){
 const door=hillDoor(layout)
 const root=new T.Group()
 root.name='Salt blue · Nell’s signal'
 root.position.set(door.x,13.567,door.z)
 root.rotation.y=layout.CO.t2wYaw(Math.PI/2)
 // Bake each rigid part into one mesh so the distant house needs no new light.
 function batch(parent,name,build,luminous=false){
  const p=[],col=[],norm=[]
  function add(shape,hex,x=0,y=0,z=0,turn=0){
   const c=new T.Color(hex)
   shape.rotateX(turn);shape.translate(x,y,z)
   const a=shape.attributes.position,n=shape.attributes.normal
   for(let i=0;i<(shape.index?.count??a.count);i++){
    const v=shape.index?shape.index.getX(i):i
    p.push(a.getX(v),a.getY(v),a.getZ(v))
    col.push(c.r,c.g,c.b);norm.push(n.getX(v),n.getY(v),n.getZ(v))
   }
   shape.dispose()
  }
  build(add)
  const g=new T.BufferGeometry()
  for(const [name,values] of [['position',p],['normal',norm],['color',col]])g.setAttribute(name,new T.Float32BufferAttribute(values,3))
  const material=luminous?new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}):new T.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.32,side:T.DoubleSide})
  const m=new T.Mesh(g,material);m.name=name;parent.add(m);return m
 }
 const gold=0xffcd68,bronze=0xb9742c,blue=0x43c6ff
 const pane=batch(root,'Third flash',add=>{
  for(const dx of [-.401,.401])for(const [h,y] of [[.823,-.441],[.377,.25],[.34,.715]])
   add(new T.PlaneGeometry(.722,h),0xffe1a2,-1.7+dx,6.033+y,.162)
 },true)
 const bracket=batch(root,'Bell plate',add=>{
  add(new T.BoxGeometry(.44,.669,.045),0x173556,0,.226,.224)
  for(const x of [-.186,.186])for(const y of [-.06,.513])add(new T.SphereGeometry(.02,7,5),gold,x,y,.26)
  add(new T.CylinderGeometry(.031,.031,.32,10),bronze,0,.421,.38,Math.PI/2)
  add(new T.TorusGeometry(.067,.012,6,14),gold,0,.359,.54)
 })
 bracket.position.set(-.671,1.735,0)
 const bell=batch(bracket,'Chipped bell',add=>{
  const profile=[[.012,-.025],[.071,-.041],[.109,-.085],[.124,-.21],[.171,-.285],[.188,-.294],[.19,-.316],[.16,-.316],[.115,-.253],[.085,-.102],[.012,-.067]]
  const g=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),28,-Math.PI,Math.PI*2)
  const v=g.attributes.position
  for(let i=0;i<v.count;i++)if(v.getZ(i)>.13&&Math.abs(v.getX(i))<.01&&v.getY(i)<-.28)v.setY(i,v.getY(i)+.032)
  g.computeVertexNormals();add(g,gold)
  for(const [r,y] of [[.08,-.05],[.128,-.21],[.178,-.286]])add(new T.TorusGeometry(r,.007,5,24),bronze,0,y,0,Math.PI/2)
  add(new T.CylinderGeometry(.033,.037,.05,10),gold,0,-.01)
 })
 bell.position.set(0,.359,.54)
 const clapper=batch(bracket,'Clapper',add=>{
  add(new T.CylinderGeometry(.011,.011,.279,8),bronze,0,-.144)
  add(new T.SphereGeometry(.036,9,6),gold,0,-.29)
 })
 clapper.position.set(0,.193,.54)
 const tails=batch(clapper,'Nell’s binding',add=>{
  for(const side of [-1,1]){
   const len=side<0 ? .308 : .396
   const g=new T.PlaneGeometry(.04,len,1,10),p=g.attributes.position
   for(let i=0;i<p.count;i++){
    const u=.5-p.getY(i)/len
    p.setXYZ(i,p.getX(i)+side*u*(.074+.035*Math.sin(u*5)),-len*u,.05*u+.021*Math.sin(6*u))
   }
   g.computeVertexNormals();add(g,blue)
  }
  add(new T.SphereGeometry(.037,8,6),blue)
 })
 tails.position.set(0,-.277,.03)
 scene.add(root)
 let t=0,hit=-10,span=.54
 return {
  ring(long){hit=t;span=long?1.32:.54},
  tick(dt,tied,complete){
   t+=Math.min(.1,Math.max(0,dt))
   const age=t-hit,phase=(t%4)*24
   const pulse=complete?0:Math.max(0,...[[5,13],[18,26],[32,59]].map(([a,b])=>Math.min(1,(phase-a)/2,(b-phase)/2)))
   pane.material.color.setScalar(complete ? .86 : .14+.86*pulse)
   const swing=age<span?Math.sin(age*21)*(1-age/span):0
   bell.rotation.z=.23*swing
   clapper.rotation.z=-.31*swing
   tails.visible=tied
   tails.rotation.z=.104*Math.sin(3.2*t)-clapper.rotation.z*.59
  },
  clear(){root.removeFromParent();root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})}
 }
}
