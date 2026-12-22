import {PATROL_SITES} from './pillyPatrol.js'
import {receiveVoyage} from './voyageEvents.js';
import {chapterKey} from './voyageStorage.js';
import {watchCast} from './watchCast.js'
import {challenge,guideClue} from './watchRoute.js'
import {Vector3} from 'three'
import {sceneFor,makeHarborFilms,fitToWatch,clearWalk} from './harborFilms.js'
import {lighthouseGallery} from './lighthouseClimb.js'
import {beacons, lampActions, instructions, lampCount} from './lights.js'
import {getRunLevels} from '../shop.js'
import {TOWERS,RISE} from '../island/areas/roostSite.js'
import {route,freshVoyage,restoreVoyage,prompt,controls,reduceVoyage,missionGivers,missionAccepted,STARTER_SHIRTS,hasStarterShirtReceipt} from './voyageRules.js'

export function installVoyage({layout,world,battle,walker,camera,scope,live,blocked,foot,hero,starterShirt,shirtFit,crate,activity=()=>({}),toast,watchState,anchors}){
 const panel=document.createElement('section'),pin=document.createElement('span')
 panel.style.cssText='position:fixed;z-index:24;top:calc(135px + env(safe-area-inset-top));left:12px;color:#fff4d8;font:14px/1.35 system-ui;width:min(var(--vh-rail,252px),63vw);box-sizing:border-box;max-width:calc(100vw - 24px);border-radius:12px;border:1px solid #b69a63aa;box-shadow:0 4px 14px #0006;background:#091d29f5;padding:8px;pointer-events:none'
 panel.id='first-voyage-journal';panel.setAttribute('aria-label','Chapter One · First Voyage')
 panel.style.maxHeight='calc(100dvh - 140px - env(safe-area-inset-top))'
 panel.style.overflowY='auto';panel.style.overscrollBehavior='contain'
 pin.style.cssText='position:fixed;z-index:23;transform:translate(-50%,-50%);white-space:nowrap;pointer-events:none;padding:4px 8px;border-radius:9px;font:600 13px system-ui;background:#061b22df;color:#ffe2a0'
 panel.hidden=pin.hidden=true;document.body.append(panel,pin)
 let state=freshVoyage(),owner='',last='',collapsed=true,lastNear=null,clock=0,destination=null,stopped=false,book=false
 const projected=new Vector3()
 let tracked=-1,reading=false,offerOpen=false,offerNear=false,available=null,shirtOptions=null,shirtSelected=null,shirtWork=null,shirtError='',shirtNeedsOrder=false
 const offerQ={id:'voyage_offer',kind:'voyage_offer',x:0,z:0,r:3.2,mapHidden:true,src:{hidden:()=>!offerNear||offerOpen},get label(){return (available?.mode==='pickup'?'TALK TO BEA':available?.mode==='turnin'?'REPORT TO CAP’N REDCOAT':'TALK TO '+(available?.name||'MISSION GIVER').toUpperCase())}}
 world.footInteract.push(offerQ)
 const cast=anchors?watchCast(anchors,(x,z)=>world.ground(x,z)):null
 const films=watchState?makeHarborFilms({
  ready:()=>!stopped&&live()&&!blocked()&&!offerOpen&&!shirtWork&&owner===chapterKey(scope())&&fitToWatch(watchState()),
  reset:()=>{clearWalk(walker.w)},
  position:()=>walker.w,notify:toast
 }):null
 function account(){
 const next=chapterKey(scope())
 if(next===owner)return
 owner=next;last='';destination=null;collapsed=true;lastNear=null;book=false;tracked=-1;reading=false;state=freshVoyage();offerOpen=offerNear=false;available=null;shirtOptions=shirtSelected=shirtWork=null;shirtError='';shirtNeedsOrder=false
 films?.account(owner);cast?.clear()
 try{state=restoreVoyage(JSON.parse(localStorage.getItem(owner)))}catch{}
 }
 function spot(id){return world.footInteract.find(x=>x.id===id)||layout.interact.find(x=>x.id===id)}
 const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
 // Survey fixed camp sites only. Never expose defeated/active enemy positions.
 const camps=PATROL_SITES.map((site,index)=>{
  const [x,z]=layout.footToHarbor(...site.home);
  return {x,z,leash:site.leash,id:site.firstId,label:'Camp '+(index+1)}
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
 (anchor==='rook'?climbed:anchor==='cave'?inside:anchor==='bar'?bar:d(w,goal)<(anchor==='lagoon_fish'?3.2:4.3)&&Math.abs(w.y-y)<(challenge(id)?1.9:4))
 return {goal,near,inside,climbed,actor,shift,guide}
 }
 function offerAt(loc=locate()){
 const [id]=route[state.at],giver=missionGivers[id]
 if(!giver||missionAccepted(state))return null
 let [name,anchor,dialogue]=giver
 let goal=loc.goal,actor=loc.actor,shift=loc.shift,castId=id
 if(anchor){
  goal=spot(anchor);actor=null
  if(anchor==='cave'&&goal)actor={...goal,y:goal.y??world.ground(goal.x,goal.z)}
  if(anchor==='pier'&&layout.CO?.t2w){const [x,z]=layout.footToHarbor(...layout.CO.t2w(-46,10));goal={x,z}}
  if(anchor==='pier')({goal,shift}=worker('wages',walker.w,goal))
 }
 if(!goal)return null
 // Barnaby follows a real day/night schedule; the distinct watch foreman
 // covers the cargo station when he is away, never duplicating Barnaby.
 if((id==='wages'||id==='brew')&&shift==='desk'){name='Dock foreman';actor=goal;castId='foreman'}
 const w=walker.w,y=goal.y??world.ground(goal.x,goal.z)
 const near=!!(foot()&&w.active&&!w.air&&!w.body?.air&&!w.swim&&!w.body?.swim&&!w.ride&&!w.rest&&!battle.me.down&&
  (anchor?d(w,goal)<3.2&&Math.abs(w.y-y)<1.65:loc.near&&d(w,goal)<3.2&&Math.abs(w.y-y)<1.65))
 return {name,dialogue,goal,actor,near,castId,mode:'offer'}
 }
 function starterAt(loc=locate()){
  if(route[state.at][0]!=='shirt'||!missionAccepted(state)||!loc.goal)return null
  const mode=state.shirtPickedUp?'turnin':shirtNeedsOrder?'reissue':'pickup'
  const w=walker.w,y=loc.goal.y??world.ground(loc.goal.x,loc.goal.z)
  const near=loc.near&&d(w,loc.goal)<2.9&&Math.abs(w.y-y)<1.5
  return {mode,near,goal:loc.goal,name:mode==='pickup'?'Bea · Clothes Shop':'Cap’n Redcoat',dialogue:mode==='pickup'?
   'Redcoat’s voucher covers one shirt. Pick yours, then claim and wear it for 0 Booty.':
   mode==='reissue'?'Let me confirm your order. Bea can then issue the free shirt I promised.':
   'Good. You’re ready to work. Barnaby is waiting at Jetty 3. Tell him I sent you for the cargo shift.'}
 }
 const conversation=()=>starterAt()||offerAt()
 function dismissOffer(){offerOpen=false;panel.setAttribute('data-offer-open','0');last=''}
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
 if(o.mode==='pickup'&&!shirtOptions&&!shirtWork)starterRequest(o)
 panel.querySelector('button:not(:disabled)')?.focus({preventScroll:true})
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
 const sig=[o.mode,owner,state.at,o.near,offerOpen,shirtOptions,shirtSelected,!!shirtWork,shirtError,films?.pending,films?.loading].join('/')
 if(last===sig)return
 last=sig;panel.replaceChildren();panel.style.pointerEvents='auto';panel.setAttribute('data-offer-open',offerOpen?'1':'0')
 const title=document.createElement('strong');title.textContent=(o.mode==='offer'?'! ':'')+o.name
 title.style.cssText='display:block;color:#ffe29c;font:700 16px system-ui;margin:2px 0 6px';panel.append(title)
 const at=state.at,expectedOwner=owner
 const info=document.createElement('div');info.textContent=offerOpen?o.dialogue:o.mode==='offer'?'Mission available':o.mode==='pickup'?'Choose your one free shirt':o.mode==='reissue'?'Confirm your shirt order':'Bring Bea’s receipt to Redcoat';panel.append(info)
 if(offerOpen){
  if(o.mode==='offer'||o.mode==='reissue'){
   if(shirtError){const err=document.createElement('div');err.setAttribute('role','status');err.textContent=shirtError;panel.append(err)}
   const accept=button(shirtWork?'Checking order…':o.mode==='offer'?'Accept mission':'Confirm my shirt order',async()=>{
    if(o.mode==='offer')return acceptOffer(at,expectedOwner)
    if(await confirmRedcoatOrder(starterAt(),at,expectedOwner)){dismissOffer();toast('Shirt order confirmed · Visit Bea’s counter',2400)}
   })
   accept.disabled=!!shirtWork;accept.setAttribute('data-ok','yes')
  }
  if(o.mode==='pickup'){
   const pickup=()=>starterAt()
   if(shirtError){const err=document.createElement('div');err.setAttribute('role','status');err.textContent=shirtError;err.style.color='#ffd98b';panel.append(err)}
   const body=shirtFit?.()===1?'_f':''
   for(const key of shirtOptions||[]){
    const pick=button(STARTER_SHIRTS[key],()=>{if(!shirtWork){shirtSelected=key;last='';renderOffer(o);panel.querySelector('[data-ok=yes]')?.focus({preventScroll:true})}})
    const tile=document.createElement('span'),art=document.createElement('img')
    tile.style.cssText='position:relative;display:block;width:44px;height:34px;overflow:hidden;order:-1;justify-self:center'
    art.alt='';art.decoding='async';art.setAttribute('aria-hidden','true')
    art.src='./assets/pirates/thumbs/refit807/outfit_'+key.split(':')[2]+body+'.png'
    art.style.cssText='position:absolute;top:-20px;left:50%;transform:translateX(-50%);width:108px;height:60px;max-width:none'
    art.addEventListener('error',()=>{tile.hidden=true;tile.style.display='none'})
    tile.append(art);pick.append(tile)
    pick.style.cssText+=';display:inline-grid;vertical-align:top;width:31%;min-width:0;min-height:65px;margin:5px 2px 4px 0;box-sizing:border-box;justify-items:center;align-content:start;gap:3px;text-align:center;font-size:11px;line-height:12px;padding:3px 1px'
    pick.setAttribute('aria-pressed',String(key===shirtSelected));pick.disabled=!!shirtWork
    if(key===shirtSelected)pick.style.borderColor='#ffcf65'
   }
   if(shirtWork)button('Checking with the shop…',()=>{}).disabled=true
   else if(shirtSelected)button('Claim & wear · 0 Booty',()=>starterRequest(pickup())).setAttribute('data-ok','yes')
   else if(!shirtOptions?.length)button('Retry the shirt counter',()=>{shirtSelected=null;starterRequest(pickup())}).setAttribute('data-ok','yes')
  }
  if(o.mode==='turnin'){
   if(shirtError){const err=document.createElement('div');err.setAttribute('role','status');err.textContent=shirtError;panel.append(err)}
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
    dismissOffer();toast('NEXT JOB · Meet Barnaby at Jetty 3',2700)
   })
   handIn.disabled=!!shirtWork;handIn.setAttribute('data-ok','yes')
  }
  button(o.mode==='offer'?'Not now':'Close conversation',dismissOffer).setAttribute('data-ok','no')
 }else button(o.mode==='turnin'?'Report to Cap’n Redcoat':'Talk to '+o.name,()=>openOffer(at,expectedOwner))
 if(!offerOpen)addSceneButton()
 }
 function addSceneButton(){
  if(!films?.pending)return
  const text=films.loading?'Cancel loading scene':'Watch scene · '+films.title
  const next=button(text,()=>{
   if(films.loading)films.finish()
   else films.watch()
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
 else if(prev.at!==state.at)toast('FIRST VOYAGE · '+route[state.at][1],2300)
 if(prev.at!==state.at){book=reading=false;destination=null;offerOpen=offerNear=false;available=null;collapsed=true;lastNear=null}
 last=''
 }
 function press(action,at,tower,expectedStep){
 if(!live()||blocked()||films?.guard())return
 account();if(at!==state.at||!missionAccepted(state))return
 const {near,inside,i}=locate()
 if(!near)return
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
 const b=document.createElement('button');b.type='button';b.textContent=text
 b.style.cssText='font:600 13px system-ui;min-height:42px;background:#23413f;color:#ffdf9f;border:1px solid #69847b;border-radius:8px;margin:4px 4px 0 0;padding:6px 10px;pointer-events:auto'
 for(const evt of ['pointerdown','mousedown','touchstart','touchend','pointerup'])b.addEventListener(evt,e=>e.stopPropagation())
 b.onclick=e=>{e.stopPropagation();fn()};panel.append(b);return b
 }
 function render(near,i,options,shift,guide){
 const sig=[state.orderRead,guide?.camp,guide?.inside,guide?.title,guide?.desc,owner,state.at,state.step,near,i,state.kit.work,state.kit.lens,state.fill,state.tapped,shift,state.wage,state.scouted,state.visited,state.encounters.length,collapsed,book,reading,films?.pending,films?.loading,films?.disabled].join('/')
 if(last===sig)return
 last=sig;panel.replaceChildren();panel.style.pointerEvents=near||book||!collapsed?'auto':'none'
 const [name,desc]=shirtNeedsOrder?['Confirm your shirt order','Return to Cap’n Redcoat to confirm your order before visiting the clothes shop.']:guide?[guide.title,guide.desc]:prompt(state),at=state.at
 const top=button('',()=>{collapsed=!collapsed;reading=false;if(collapsed)book=false;last=''})
 top.style.cssText='display:grid;width:100%;box-sizing:border-box;text-align:left;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:3px 8px;background:transparent;border:0;color:#ffe29c;min-height:38px;padding:0 2px;margin:0;pointer-events:auto;cursor:pointer'
 top.setAttribute('aria-expanded',String(!collapsed));top.setAttribute('aria-label',(collapsed?'Expand':'Collapse')+' mission '+name)
 const kicker=document.createElement('span');kicker.textContent='MISSION · '+(at===route.length-1?'COMPLETE':String(at+1)+'/'+(route.length-1));kicker.style.cssText='font:750 10px system-ui;letter-spacing:.08em;color:#f3cf88;grid-column:1'
 const title=document.createElement('span');title.textContent=name;title.style.cssText='font:750 13px system-ui;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;grid-column:1'
 const chev=document.createElement('span');chev.textContent=collapsed?'⌄':'⌃';chev.style.cssText='grid-column:2;grid-row:1/3;font:750 15px system-ui;color:#e5c687'
 top.append(kicker,title,chev)
 if(!collapsed){const track=document.createElement('div');track.style.cssText='background:#36525b;height:3px;margin:7px 0 9px;border-radius:3px'
 const progress=document.createElement('div');progress.style.cssText='background:#86e0bf;height:3px;width:'+Math.min(100,100*at/route.findIndex(x=>x[0]==='dispatch'))+'%';track.append(progress);panel.append(track)}
 if(!collapsed){
 const step=state.step,task=challenge(route[at][0])
 if(shift){
  const point=document.createElement('div')
  point.style.cssText='color:#99e4d8;font-weight:650;margin:3px 0 5px'
  point.textContent=shift==='desk'?(at?'Barnaby’s cargo station · Jetty 3':'Bea’s counter · Clothes Shop'):(at?'Find Barnaby on Jetty 3':'Meet Bea by the clothes shop')
  panel.append(point)
 }
 const info=document.createElement('div');info.textContent=near&&task?'Step '+(step+1)+'/'+task.length+' · '+task[step][0]:desc;panel.append(info)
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
 else if(options.length>1)button('Change tower',()=>{tracked=options[(options.findIndex(x=>x.i===i)+1)%options.length].i;last=''})
 if(!near)button(reading?'Close tower list':'Choose a lighthouse',()=>{reading=!reading;last=''})
 if(reading&&!near){
  const where=document.createElement('div')
  where.style.cssText='margin:6px 0 2px;color:#b3e3e2;font-size:13px'
  where.textContent='Pick a destination to mark it on the chart.'
  panel.append(where)
  for(const [idx,b] of beacons.entries()){
   const candidate=options.find(q=>q.i===idx)
   const label=b.mark+'  '+b.title+' · '+b.side
   if(candidate){
    button(label,()=>{tracked=idx;reading=false;last=''})
    const chosen=panel.children[panel.children.length-1]
    chosen.style.width='100%';chosen.style.textAlign='left'
    chosen.setAttribute('aria-pressed',String(i===idx))
    if(i===idx)chosen.style.borderColor='#ffc67b'
   }else{
    const done=document.createElement('div')
    done.style.cssText='padding:8px 4px;color:#9ae1d4'
    done.textContent=label+(state.kit.work[idx]===3?' · Lit':' · No stairs')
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
 if(films)button(films.disabled?'Enable films':'Skip all films',()=>{films.setSkip(!films.disabled);last=''})
 if(options)for(const [idx,b] of beacons.entries()){
 const line=document.createElement('div')
 line.textContent=b.title+' · '+['Unvisited','Socket empty','Test pending','Lit'][state.kit.work[idx]]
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
 if(near)for(const [a,t] of controls(state))button(t,()=>press(a,at,i,step))
 button(book?'Close notes':state.map?'Chart':'Notes',()=>{book=!book;last=''})
 }
 }
 function tick(dt){
 if(stopped)return
 if(!live()){films?.finish();cast?.clear();panel.hidden=pin.hidden=true;destination=null;available=null;dismissOffer();offerNear=false;return}
  if(films&&(films.pending||films.guard())){account();films.tick(state.at);if(films.guard()){panel.hidden=pin.hidden=true;return}}
  if(films&&(films.pending||films.guard())){account();films.tick();if(films.guard()){panel.hidden=pin.hidden=true;return}}
 clock-=dt;if(clock>0)return;clock=.09
 account()
 const loc=locate(),{goal,near,inside,climbed,i,options,actor,shift,guide}=loc,[id,title]=route[state.at]
 if(!missionAccepted(state)&&id!=='end'){
  const o=offerAt(loc);available=o;destination=null
  offerNear=!!(o?.near&&!blocked());if(!offerNear&&offerOpen)dismissOffer()
  if(o){offerQ.x=o.goal.x;offerQ.z=o.goal.z}
  cast?.tick(o?.castId||id,o?.actor,walker.w)
  panel.hidden=!offerNear;pin.hidden=true
  if(offerNear)renderOffer(o)
  else if(films?.pending&&foot()&&!blocked()){
   panel.hidden=false
   const signature=['scene',owner,state.at,films.pending,films.loading].join('/')
   if(last!==signature){last=signature;panel.replaceChildren();panel.style.pointerEvents='auto';addSceneButton()}
  }
  if(!offerNear&&o&&foot()&&!blocked()&&d(walker.w,o.goal)<48){
   projected.set(o.goal.x,(o.goal.y??world.ground(o.goal.x,o.goal.z))+2.65,o.goal.z).project(camera)
   if(Number.isFinite(projected.x+projected.y)&&projected.z<=1){
    pin.style.left=Math.max(65,Math.min(innerWidth-65,(1+projected.x)*innerWidth*.5))+'px'
    pin.style.top=Math.max(55,Math.min(innerHeight-100,(1-projected.y)*innerHeight*.5))+'px'
    pin.textContent='! '+o.name;pin.hidden=false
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
 const base=document.querySelector('#story-obj.on')||document.getElementById('hud-inv-row')||document.getElementById('hud-tl');
 const bottom=base?.getBoundingClientRect().bottom;
 if(bottom&&bottom+8<innerHeight)panel.style.top=Math.round(bottom+8)+'px';
 panel.hidden=blocked();pin.hidden=true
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
 const who=foot()?walker.w:hero()
 if(!who||!goal||(available?available.near:near)||guide?.inside)return
 projected.set(goal.x,(goal.y??world.ground(goal.x,goal.z))+2.65,goal.z).project(camera)
 if(!Number.isFinite(projected.x+projected.y))return
 const back=projected.z>1,dx=back?-projected.x:projected.x
 pin.style.left=Math.max(65,Math.min(innerWidth-65,(1+dx)*innerWidth*.5))+'px'
 pin.style.top=Math.max(55,Math.min(innerHeight-100,(1-projected.y)*innerHeight*.5))+'px'
 const distance=d(who,goal),rise=(goal.y??world.ground(goal.x,goal.z))-who.y
 const place=available?available.name:guide?guide.place:shift?(id==='shirt'?(shift==='desk'?'Clothes Shop':'Bea'):(shift==='desk'?'Jetty 3':'Barnaby')):options?name:actor&&goal===actor?name.split(' · ')[0]:id==='lookout'||id==='hunt'?'Red Rook':id==='echo'||id==='cave'?'Cave mouth':''
 pin.textContent=(back||Math.abs(dx)>1?(dx<0?'◀ ':'▶ '):'◆ ')+(place?place+' · ':'')+Math.round(distance)+' m'+(distance<12&&Math.abs(rise)>.7?' · '+(rise>0?'↑ ':'↓ ')+Math.ceil(Math.abs(rise))+' m':'')
 pin.hidden=false
 }
 const unsubscribe=receiveVoyage((action,extra)=>{if(action!=='accept'&&action!=='shirt-pickup'&&action!=='shirt-turnin')emit(action,extra)},()=>chapterKey(scope()))
 function dispose(){stopped=true;unsubscribe();films?.dispose();cast?.clear();panel.remove();pin.remove();destination=null;available=null;offerNear=false;const q=world.footInteract.indexOf(offerQ);if(q>=0)world.footInteract.splice(q,1)}
 return {tick,dispose,active:()=>live()&&(missionAccepted(state)||offerNear),showing:()=>!!films?.guard(),
  padTracker:()=>{if(offerNear){openOffer(state.at,owner);return}if(!missionAccepted(state))return;collapsed=false;book=!book;last='';panel.querySelector('button')?.focus()},
  talk:()=>openOffer(state.at,owner),dismissOffer,get offerOpen(){return offerOpen&&offerNear},
  get cardOpen(){return films?.guard()||false},get mission(){return missionAccepted(state)?route[state.at][0]:null},
  suspend:()=>{films?.finish();cast?.clear();offerNear=false;dismissOffer();available=null;destination=null},target:()=>live()?destination:null,
  questStart:()=>live()&&!missionAccepted(state)&&available?{x:available.goal.x,z:available.goal.z,letter:'!',name:available.name}:null,blips:()=>null,leg:()=>!stopped&&live()&&owner===chapterKey(scope())&&missionAccepted(state)?route[state.at][0]:null}
}
