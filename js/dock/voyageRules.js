import {leadTrial,leadMove,restoreLead,leadStepCap} from './borrowedSeal.js'
import {PATROL_SITES} from './pillyPatrol.js'
import {lampKit, checkKit, lampCount, serviceLamp, bulbs, beacons} from './lights.js'
import {watchRoute,challenge,attempt} from './watchRoute.js'
// Device-only objectives. No authority to grant items, gold, XP or kill credit.
export const route=[
 ['shirt','A Shirt for the Voyage','Choose one free shirt at the clothing counter in Harbor Plaza.','shop_clothes'],
 ['wages','Barnaby · Cargo shift','Sort the sugar and rope on the pier. A paid island sale also counts.','pier'],
 ['brew','Gallows Rum Works','Bottle a batch. Without a cottage, fill a training cask here.','mm_rum_works'],
 ['delivery','Gilded Kraken','Take the sealed rum to the rear bar. Deliver the training cask or sell the bottled rum.','bar'],
 ['blade','Sword shop','Show the chit at the sword shop. Check the rack with your blade sheathed, or draw it where allowed.','sword_shop'],
 ['pit','Fight Master','Three blades went missing. Ask the Fight Master to start the Pilly Horde. Clear one paid wave.','mm_fight'],
 ['run','Gallows windmill','The Pilly carried Gallows steel. Pick up a crate at the mill and walk it to the Harbor Fence. Either paid tier counts.','mm_crate_windmill'],
 ['cave','Skull Cave','The fence left a receipt at the inner grate. Follow the cave entrance and go inside.','cave'],
 ['gun','Musket shop','Inspect your musket at the shop. Take it to the range and hit a target.','musket_shop'],
 ['hunt','The Red Rook','Scout from the treehouse, then defeat three hostile Pilly patrols.','rook'],
 ['refit','Otto · Shipwright','Visit ship upgrades and fit armor or cannons. Existing levels count.','shop_upgrades'],
 ['brief','Goldie · Cannon Hill','Meet Goldie at the lookout for the Commodore’s bearing.','story_goldie'],
 ['boss','Outer channel','Take the helm. Sink a Commodore in the harbor world. Ordinary ships do not count.',null],
 ['map','The Commodore’s chart','The chart shows a bell scratched beside a pier. Find Grandpa Gill at the fishing dock.','lagoon_gill'],
 ['bell','Nell’s canoe · Casting head','Two knocks, no ring. Work the towline from the far end of Gilly’s fishing pier.','lagoon_fish'],
 ['signal','Silas Wick · Blacksmith','Gill recognizes the chipped bell. Find Silas at the outdoor signal station on the east side of the Blacksmith, off Doubloon Trail, and complete his signal drill.','cape_ember'],
 ['lights','Four Lights','Restore the four reply signals without shutting down the navigation lamps. Reach the upper galleries and test each mirror.',null],
 ['report','Silas Wick · Blacksmith','All four lights answer. Return to Silas outside the east side of the Blacksmith with the burnt bulbs.','cape_ember'],
 ...watchRoute
]

// A mission starts with a conversation at a character, never an automatic task.
// An optional anchor overrides the work location when the objective is elsewhere.
export const missionGivers={
 shirt:["Cap’n Redcoat","story_redcoat","Choose your one-time free shirt at Bea’s in the Harbor Plaza Clothes Shop. Tell her I sent you. Bring the receipt back here before you take your next job."],
 wages:["Barnaby",null,"Help me sort the cargo on the pier, or make a paid island sale. Either moves your voyage forward."],
 brew:["Barnaby","pier","The rum works needs a fresh batch. Take the order to Gallows."],
 delivery:["Kraken bartender",null,"The tavern is short of rum. Bring a sealed cask to my bar."],
 blade:["Swordsmith",null,"Three blades are missing from this order. Inspect the rack and get your own blade ready."],
 pit:["Fight Master",null,"Prove you can defend yourself in the ring. Clear a paid Pilly wave."],
 run:["Neon Ned","story_ned","The Gallows mill has a crate for me. Bring it here without losing the cargo."],
 cave:["Tallow","cave","The Fence’s receipt is hidden by this grate. Read it with me."],
 gun:["Musket salesman",null,"Time to practice with a musket. Equip one at my counter and hit a range target."],
 hunt:["Pip",null,"Three Pilly scouts have the missing sailing orders. I'll mark the patrol camps from the lookout."],
 refit:["Otto",null,"Read the sailing order and make sure your ship is ready for the voyage."],
 brief:["Goldie",null,"I've been watching the outer channel. Come read my log and find the Commodore."],
 boss:["Goldie","story_goldie","Take your ship into the outer channel and defeat the Commodore."],
 map:["Grandpa Gill",null,"Let me see the chart you recovered. There is something familiar about that bell."],
 bell:["Grandpa Gill","lagoon_gill","Two knocks, no ring. Cast past the fourth stake. Nell bound one seat in blue, just like Bea’s shirts."],
 signal:["Silas Wick",null,"Bring that bell's call to my signal station beside the Blacksmith. We'll identify the pattern."],
 lights:["Silas Wick","cape_ember","The navigation lamps still guide ships, but the four reply signals have gone quiet. Fit these spares in the test sockets and call my signal station."],
 report:["Silas Wick",null,"Bring back the old test bulbs. Something is plugging those sockets; let’s compare the marks."],
 seal:["Boone",null,"I stamped one crate. Silas found four matching plugs. Compare my presses and check who signed the manifest."],
 echo:["Tallow","cave","I signed for a crate of clean bulbs. Then Nell’s bell sounded through solid rock. Read the returns in the two alcoves."],
 lookout:["Pip",null,"Nell left a fragment of my pennant. Match its edge and read the signal posts in my journal."],
 splice:["Otto",null,"I tie every eye toward the pier. This one faces the water. Start at the loose end and find the tag they hid."],
 steps:["Barnaby","pier","I remember you from the sugar run. The last boat came in at B6 with a broken seal. Check the wet prints before the sun dries them."],
 supper:["Kraken bartender",null,"That ticket paid for six. I kept the stew warm all night. Match their places and we might find out where they went."],
 stage:["Kraken fiddler",null,"I know that mark. Nell used to tap it on my fiddle case. Play it back to me, then ask Goldie who answered."],
 reverse:["Goldie",null,"My log says two flashes. You heard three notes. Turn my sight inland and find out who played the third."],
 dispatch:["Kraken bartender",null,"Six places, seven paid. Nell always remembered his boy. Take this up to Ned on Hill Street."],
 ribbon:["Neon Ned",null,"See that blue house between the yellow and red ones? Leave supper on the step and ring the chipped bell. His boy knows the call."]
}
export const missionAccepted=s=>s.acceptedAt===s.at&&route[s.at][0]!=='end'
export const STARTER_SHIRTS=Object.freeze({'gear:outfit:tank':'Tank top','gear:outfit:tshirt':'T-shirt','gear:outfit:shirt':'Pirate Shirt'})
export const STARTER_SHIRT_RECEIPT='first_voyage_shirt_v1'
// No generic gear, shop or reward events can stand in for Bea's receipt.
export function hasStarterShirtReceipt(r){
 return r?.ok===true&&Object.hasOwn(STARTER_SHIRTS,r.item)&&r.price===0&&r.receipt===STARTER_SHIRT_RECEIPT&&r.owned===true
}
const isCamp=id=>Number.isInteger(id)&&PATROL_SITES.some(site=>site.firstId===id)
export const freshVoyage=()=>({version:2,at:0,acceptedAt:-1,step:0,wage:0,fill:0,tapped:false,shirtPickedUp:false,loan:false,practice:false,visited:false,scouted:false,camp:null,orderRead:false,encounters:[],map:false,caseStep:null,castMark:1,pull:0,leadMark:0,bearing:0,kit:lampKit()})
export function restoreVoyage(raw){
 const s=freshVoyage()
 if(!raw||!Number.isInteger(raw.at)||!route[raw.at])return s
 s.at=raw.at+(raw.version!==2&&raw.at>=14?1:0)
 if(!route[s.at])return freshVoyage()
 // Preserve already-started legacy missions, but never auto-start a fresh account.
 s.acceptedAt=Number.isInteger(raw.acceptedAt)?(raw.acceptedAt===raw.at?s.at:-1):(s.at>0?s.at:-1)
 for(const k of ['loan','practice','visited','scouted'])s[k]=raw[k]===true
 s.shirtPickedUp=s.at===0&&raw.shirtPickedUp===true
 s.wage=raw.wage===1?1:0
 s.fill=Number.isInteger(raw.fill)&&raw.fill>=0&&raw.fill<=6?raw.fill:0
 s.tapped=raw.tapped===true&&s.fill===4
 s.camp=isCamp(raw.camp)?raw.camp:null
 s.orderRead=s.at>10||s.at===10&&raw.orderRead===true
 s.encounters=[...new Set((Array.isArray(raw.encounters)?raw.encounters:[]).filter(v=>typeof v==='string'&&v.length>0&&v.length<=128))].slice(0,3)
 // Already recovered charts stay recovered; only a newly credited boss locks a case.
 const locked=route[s.at][0]==='map'&&raw.map===false&&[0,1,2].includes(raw.caseStep)
 s.caseStep=locked?raw.caseStep:null
 s.map=s.at>=route.findIndex(x=>x[0]==='map')&&!locked
 if(locked)s.acceptedAt=-1
 if(s.at>=16){
 s.kit=checkKit(raw.kit)
 if(lampCount(s.kit)<4)s.at=16
 else if(s.at===16)s.at=17
 }
 const id=route[s.at][0]
 if(restoreFinal(s,id,raw))return s
 if(restoreLead(s,id,raw))return s
 if(id==='bell'){
  // A legacy player who had already cast/reled keeps that completed phase.
  s.step=[0,1,2].includes(raw.step)?raw.step:0
  if(!s.step&&[1,2,3,4,5,6].includes(raw.castMark))s.castMark=raw.castMark
  if(s.step===1&&Number.isInteger(raw.pull)&&raw.pull>=0&&raw.pull<6)s.pull=raw.pull
 }else if(Number.isInteger(raw.step)&&raw.step>=0&&challenge(route[s.at][0])?.[raw.step])s.step=raw.step
 return s
}
export const casePending=s=>route[s.at][0]==='map'&&[0,1,2].includes(s.caseStep)&&!s.map
export const caseClues=Object.freeze(['Masts · How many stood above the flagship?','Guns · How many faced one side?','Bells · How many did Goldie hear?'])
const answer=[3,5,4], dialOptions=[[2,3,4],[4,5,6],[2,4,6]]
const stroke=['reel','ease','reel','reel','ease','reel']
export function towPrompt(s){
 if(s.step===0)return 'Hook at mark '+s.castMark+' of 6. Cast one mark past the fourth stake.'
 if(s.step===1)return 'Pull '+(s.pull+1)+' of 6 · '+(stroke[s.pull]==='reel'?'The line is slack.':'The rope is tight.')
 return 'Count from the bow. Look for the blue binding Nell used on the crew shirts.'
}
export function dockPuzzle(s){return casePending(s)||missionAccepted(s)&&(!!finalTrial(s)||route[s.at][0]==='bell'||leadStepCap(route[s.at][0])!==null)}
function towControls(s){
 if(s.step===0)return [['tow-left','Hook left'],['tow-right','Hook right'],['tow-cast','Cast line']]
 if(s.step===1)return [['tow-ease','Ease line'],['tow-reel','Reel in']]
 return [['tow-seat-1','Seat 1'],['tow-seat-2','Seat 2 · blue binding'],['tow-seat-3','Seat 3'],['tow-seat-4','Seat 4']]
}
function towMove(s,a){
 if(s.step===0){
  if(a==='tow-left'||a==='tow-right'){
   const mark=Math.max(1,Math.min(6,s.castMark+(a==='tow-right'?1:-1)))
   return mark===s.castMark?s:{...s,castMark:mark}
  }
  return a==='tow-cast'&&s.castMark===5?{...s,step:1,castMark:1}:s
 }
 if(s.step===1){
  if(a!=='tow-'+stroke[s.pull])return s
  return s.pull===5?{...s,step:2,pull:0}:{...s,pull:s.pull+1}
 }
 return a==='tow-seat-2'?{...s,at:s.at+1,step:0,castMark:1,pull:0}:s
}
export function prompt(s){
 const [id,title,desc]=route[s.at]
 if(casePending(s))return ['The brass case · '+s.caseStep+'/3','Moor your ship and open the recovered case at your berth.']
 if(id==='bell'&&missionAccepted(s))return [title,towPrompt(s)]
 if(id==='shirt'&&s.shirtPickedUp)return ['Return to Cap’n Redcoat','Bea issued your chosen shirt. Return to Harbor Plaza and show Redcoat the receipt.']
 if(id==='lights')return [title+' · '+lampCount(s.kit)+'/4',bulbs(s.kit)+' spares. Climb the outside stairs to each lantern in any order.']
 if(id==='wages')return [title,s.wage?'Coiled rope · keep it on the pier.':'Cane sugar · send it to the factory.']
 if(id==='brew')return [title,s.tapped?'The order in Nell’s name calls for red wax. Match its seal.':s.fill>4?'Above the brass line. Drain back to four marks.':s.fill===4?'Right on the brass line. Close the tap.':'Bottle real rum here or fill a training cask to the fourth mark.']
 if(id==='delivery'&&s.practice)return [title,'Carry your practice cask to the bar and hand it over.']
 if(id==='refit'&&!s.orderRead)return [title,'Read the Commodore’s sailing time to Otto. The completed order is in Notes.']
 if(id==='hunt'&&s.scouted)return ['Pilly patrols · '+s.encounters.length+'/3','Defeat hostile patrols. Other pirates and arena waves do not count.']
 if(id==='gun'&&s.visited)return ['Musket range','Hit a range target with your musket.']
 return [title,desc]
}
export function controls(s){
 const last=finalTrial(s)
 if(last)return last.buttons
 if(casePending(s))return dialOptions[s.caseStep].map(n=>['case-'+n,String(n)])
 if(!missionAccepted(s))return []
 const lead=leadTrial(route[s.at][0],s)
 if(lead)return lead.buttons
 if(route[s.at][0]==='bell')return towControls(s)
 const task=challenge(route[s.at][0])?.[s.step]
 if(task)return task[1].map((label,i)=>['choice-'+i,label])
 switch(route[s.at][0]){
 case 'report':return [['report','Show Silas the burnt bulbs']]
 case 'wages':return [['send','Factory'],['keep','Pier']]
 case 'brew':return s.tapped?[['blue','Blue wax'],['seal','Red wax']]:
 [...(s.fill<6?[['fill','Fill +1']]:[]),...(s.fill<5?[['double','Fill +2']]:[]),...(s.fill?[['drain','Drain −1']]:[]),['close','Close tap']]
 case 'delivery':return s.practice?[['handoff','Deliver practice cask']]:[]
 case 'refit':return s.orderRead?[]:[['early-watch','02:00'],['watch','04:00'],['late-watch','06:00']]
 case 'hunt':return s.scouted?[]:[['scout','Ask Pip to mark the patrols']]
 case 'cave':return [['receipt','Read the receipt']]
 case 'brief':return [['bearing','Read Goldie’s log']]
 case 'map':return [['show','Show Gill the chart']]
 }
 return []
}
export function reduceVoyage(s,e){
 if(!e||e.stage!==s.at)return s
 const [id]=route[s.at],a=e.action
 if(casePending(s)){
  if(e.near!==true||e.caseStep!==s.caseStep||a!=='case-'+answer[s.caseStep])return s
  return s.caseStep===2?{...s,caseStep:null,map:true}:{...s,caseStep:s.caseStep+1}
 }
 if(!missionAccepted(s)){
  return a==='accept'&&e.near===true&&id!=='end'?{...s,acceptedAt:s.at}:s
 }
 const next=(extra={})=>({...s,...extra,at:s.at+1})
 const near=e.near===true
 if(id==='bell')return near&&e.step===s.step&&e.castMark===s.castMark&&e.pull===s.pull?towMove(s,a):s
 if(leadStepCap(id)!==null)return near&&e.step===s.step&&e.leadMark===s.leadMark&&(id!=='echo'||e.inside===true)?leadMove(id,s,a):s
 if(finalTrial(s))return finalMove(s,e)
 if(challenge(id))return near&&e.step===s.step?attempt(s,id,a):s
 switch(id){
 case 'lights':{
 if(!near||!e.gallery)break
 const index=beacons.findIndex(t=>t.id===e.tower)
 const kit=serviceLamp(s.kit,index,a)
 if(kit===s.kit)break
 return lampCount(kit)===4?next({kit}):{...s,kit}
 }
 case 'report':if(a==='report'&&near&&lampCount(s.kit)===4)return next();break
 case 'shirt':
 if(!s.shirtPickedUp&&a==='shirt-pickup'&&near&&hasStarterShirtReceipt(e.receipt))return {...s,shirtPickedUp:true}
 if(s.shirtPickedUp&&a==='shirt-turnin'&&near&&e.receipt?.ok===true&&e.receipt.receipt==='first_voyage_redcoat_v1'&&Object.hasOwn(STARTER_SHIRTS,e.receipt.item))return next({shirtPickedUp:false})
 break
 case 'wages':if(a==='sale')return next()
 if(near&&a==='send'&&!s.wage)return {...s,wage:1}
 if(near&&a==='keep'&&s.wage)return next()
 break
 case 'brew':if(a==='bottled')return next({practice:false})
 if(!near)break
 if(!s.tapped){
  if(a==='fill'&&s.fill<6)return {...s,fill:s.fill+1}
  if(a==='double'&&s.fill<=4)return {...s,fill:s.fill+2}
  if(a==='drain'&&s.fill>0)return {...s,fill:s.fill-1}
  if(a==='close'&&s.fill===4)return {...s,tapped:true}
 }
 if(a==='seal'&&s.tapped&&s.fill===4)return next({practice:true})
 break
 case 'delivery':if(a==='soldRum'||(near&&s.practice&&a==='handoff'))return next();break
 case 'blade':if(near&&a==='sword')return next();break
 case 'pit':if(a==='wave')return next();break
 case 'run':if(a==='haul')return next();break
 case 'cave':if(near&&a==='receipt'&&e.inside)return next();break
 case 'gun':if(!s.visited&&near&&a==='draw')return {...s,visited:true}
 if(s.visited&&a==='target')return next();break
 case 'hunt':
 if(!s.scouted&&near&&a==='scout')return {...s,scouted:true,camp:isCamp(e.camp)?e.camp:null}
 if(s.scouted&&a==='trackCamp'&&isCamp(e.camp)&&e.camp!==s.camp)return {...s,camp:e.camp}
 if(s.scouted&&a==='patrol'&&typeof e.key==='string'&&e.key.length&&e.key.length<=128&&!s.encounters.includes(e.key)){
 const encounters=[...s.encounters,e.key];return encounters.length===3?next({encounters}):{...s,encounters}}
 break
 case 'refit':
 if(near&&!s.orderRead&&a==='watch')return {...s,orderRead:true}
 if(near&&s.orderRead&&a==='refitted')return next();break
 case 'brief':if(near&&a==='bearing')return next();break
 case 'boss':if(a==='sunk'&&e.boss===true)return next({map:false,caseStep:0});break
 case 'map':if(near&&s.map&&a==='show')return next();break
 case 'signal':if(a==='signal'&&e.station==='cape_ember')return next();break
 }
 return s
}

// The last sighting and optional Hill Street delivery. Store only the current
// detent or window. Every input also carries the phase shown on its button.
const finalSteps={reverse:1,dispatch:1,ribbon:4}
function restoreFinal(s,id,raw){
 if(!Object.hasOwn(finalSteps,id))return false
 if(!missionAccepted(s))return true
 if(Number.isInteger(raw.step)&&raw.step>=0&&raw.step<=finalSteps[id])s.step=raw.step
 if(id==='reverse'&&Number.isInteger(raw.bearing)&&raw.bearing>=0&&raw.bearing<(s.step?4:24))s.bearing=raw.bearing
 return true
}
const panes=['One long flash','Two short flashes','Two short, one long','Three long flashes']
export function finalTrial(s){
 const id=route[s.at][0]
 if(!missionAccepted(s)||!Object.hasOwn(finalSteps,id))return null
 const card=(art,line,detail,hint,options)=>({art,line,detail,hint,buttons:options.map(([key,label])=>['last-'+key,label])})
 if(id==='reverse'){
  if(s.step===0)return card('dial','Goldie sighted 065° at sea. Turn the brass pointer half a circle to look inland.',
   String((65+15*s.bearing)%360).padStart(3,'0')+'°  ·  Sea log 065°','The opposite bearing lies 180° from the sea log.',
   [['back','−15°'],['turn','+15°'],['swing','+45°'],['lock','Lock bearing']])
  return card('window','Scan the shutters for the fiddler’s call.',
   'Window '+(s.bearing+1)+' of 4  ·  '+panes[s.bearing],'Listen for two short notes followed by a held note.',
   [['left','Pan left'],['right','Pan right'],['mark','Mark light']])
 }
 if(id==='dispatch')return s.step===0?
  card('tin','Nell paid for seven. Pack the last supper for the watchman’s child.','Tin VII  ·  Open','Keep the spray out with the waxed cloth.',
   [['wrap','Wrap the tin'],['cloth','Leave it open']]):
  card('tin','Choose a route to Ned. The wind drives spray across the square.','Tin VII  ·  Sealed','The lane behind the tavern stays dry.',
   [['square','Open square'],['lane','Covered lane']])
 if(!s.step)return card('door','Find the knocker marked in the watch register.','Salt blue  ·  Hill Street','Look for a brass bell with a chip out of the lip.',
  [['anchor','Anchor'],['bell','Bell'],['shell','Shell']])
 if(s.step===1)return card('door','Set down the supper. Tie Nell’s blue thread where the child can ring it.','The loose end goes on the moving part.','The clapper swings inside the bell.',
  [['frame','Tie to frame'],['tie','Tie to clapper']])
 return card('door','Send the call the fiddler taught you.',
  ['Two taps and a held note','One tap sent','Two taps sent'][s.step-2],'Two short notes. Let the last one carry.',
  [['short','Short'],['long','Long']])
}
function finalMove(s,e){
 if(e.near!==true||e.step!==s.step||e.bearing!==s.bearing)return s
 const id=route[s.at][0],a=e.action
 const step=()=>s.step===finalSteps[id]?{...s,step:0,bearing:0,at:s.at+1}:{...s,step:s.step+1,bearing:0}
 if(id==='reverse'){
  const n=s.step?4:24
  const delta=(s.step?{'last-left':-1,'last-right':1}:{'last-back':-1,'last-turn':1,'last-swing':3})[a]
  if(Number.isInteger(delta))return {...s,bearing:(s.bearing+delta+n)%n}
  return s.step?(a==='last-mark'&&s.bearing===2?step():s):(a==='last-lock'&&s.bearing===12?step():s)
 }
 const sequence=id==='dispatch'?['wrap','lane']:['bell','tie','short','short','long']
 return a==='last-'+sequence[s.step]?step():s
}
