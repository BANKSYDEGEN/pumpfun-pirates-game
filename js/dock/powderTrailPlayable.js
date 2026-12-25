// The authored Powder Trail (stages 9–17) and its three closing letters
// (18–20). This local chapter journal cannot credit money/XP, grant gear,
// acquire pets, spawn fights or write server records. The ordinary activity
// system supplies the already-paid patrol callback at the real approach camp.
const FIRST=9, END=21
const trailStations={
 pier:['Jetty 3',240,14,2.95],
 exchange:['Harbor Exchange Hall',285.5,107,2.73],
 master:['Fight Master · Hill Street',373.69,78.81,11.1],
 ring:['Coliseum · center of the sand',386,121,9.2],
 hill:['Cannon Hill',219.5,212,21],
 firstGun:['North end gun',199.29,211.89,21],
 lastGun:['South end gun',199.29,228.11,21],
 mast:['Battery signal mast',210.7,220,21],
 castle:['Crown Citadel · courtyard chart',488.37,108.85,36],
 glass:['Northwest castle spyglass',469,93,44],
 blue:['Blue Rook · upper deck',412,-227,34.18],
 hall:['Hall behind the waterfall',684,-54,21],
 fork:['Waterfall tunnels · fork',684,-176,11.6],
 northExit:['East passage · red trail exit',1066,-374,26.2],
 red:['Red Rook · upper deck',1124,-285,89.78],
 yellow:['Yellow Rook · Skull Peak',976,435,161.28],
 altar:['Skull Cave · idol altar',980,348.4,110.15],
 lower:['Skull tunnels · lower fork',954,612,20.1],
 exit:['Skull tunnels · east mouth',1050,534,3.7],
 camp:['Thornwatch Approach',1105,275,null],
 stairs:['Thornwatch · stair foot',1199.4,229,16.25],
 door:['Thornwatch · magazine door',1191.95,219.8,16.25],
 roof:['Thornwatch · upper parapet',1192,216.45,22.65]
}
const letterStations={
 roof:['Thornwatch · upper parapet',1192,216.45,22.65],
 birds:['Pet Store · Hill Street',372.961,50.6,11.03],
 armory:['Musket Shop · Hill Street',344.48,79.33,7.9],
 trader:['Treasure Trader',323.1,53.8,5.8],
 post:['Jetty 3 · mail berth',240,14,2.95]
}
const trail=[
 {id:'dispatch',title:'The captain’s post',name:'Dock foreman',at:'pier',cast:'foreman',xp:950,booty:60,
  line:'That mail boat you brought through carried a warning. The Pilly copied a harbor seal off the wreck. Take the captain’s rubbing to Mara at the Exchange. Find the order they slipped into our books.',
  steps:[
   ['exchange','Compare the orders','Find Mara inside the Marketplace. The forged seal in the rubbing has a gull with a broken left wing. Pick the matching order.','powder',[['sails','Canvas · whole gull'],['powder','Powder · broken left wing'],['rum','Rum · broken right wing']]]
  ]},
 {id:'ring',title:'The sand keeps secrets',name:'Mara',at:'exchange',xp:1750,booty:125,
  line:'Three powder wagons, signed out to Cannon Hill. The driver left a Coliseum ticket in my book. The Fight Master saw him hide the delivery stub under the sand. Get me the destination.',
  steps:[
   ['master','Question the Fight Master','Ask about the driver’s ticket at the Fight Master’s counter on Hill Street.','ticket'],
   ['ring','Search the center mark','His ticket bears crossed oars. Clear one paid Pilly Horde wave through the Fight Master, or search the center of the Coliseum on foot for the matching stub. The search needs no wave or payment.','oars',[['crown','Crown · Ship Store'],['star','Star · Cape Ember'],['oars','Crossed oars · Cannon Hill']]]
  ]},
 {id:'battery',title:'Three wagons short',name:'Goldie',at:'hill',xp:1400,booty:90,
  line:'That order says I signed for three wagons. My gunners say none came up the hill. Read the tallies at both ends of the battery. If the powder’s missing, run the black pennant up the mast.',
  steps:[
   ['firstGun','Read north gun tally','Check the supply tally at the northernmost gun on Cannon Hill. Leave the cannon loaded.','north'],
   ['lastGun','Read south gun tally','North gun received zero wagons. Cross the battery to check the southernmost gun.','south'],
   ['mast','Send the warning','Both tallies are zero. Raise the missing-cargo signal at the mast to warn the castle.','black',[['white','White · delivery complete'],['black','Black · cargo missing'],['gold','Gold · hold fire']]]
  ]},
 {id:'watch',title:'Eyes above the trees',name:'Captain Iona',at:'castle',cast:'iona',xp:2150,booty:125,
  line:'We saw Goldie’s pennant. A Pilly courier has been flashing false orders inland. The three Rooks keep our countersign, one mark apiece. Take a bearing from the northwest wall, then reach Blue.',
  steps:[
   ['glass','Take a bearing','Climb the castle ramparts. At the northwest spyglass, read the pennant above the trees.','bearing'],
   ['blue','Copy the anchor','A blue pennant to the northwest. Climb the Blue treehouse and copy its anchor stamp near the upper railing. No flag match required.','anchor']
  ]},
 {id:'falls',title:'Ink under the falls',name:'Pip',at:'blue',cast:'pip',xp:2900,booty:200,
  line:'Blue keeps the anchor. I watched a courier take the tunnel behind the waterfall. I found his torn satchel strap in the lagoon. Follow his tracks toward the Red Rook.',
  steps:[
   ['hall','Search the wet satchel','Pass behind the waterfall above the lagoon. Look in the wide stone hall inside the curtain of water.','satchel'],
   ['fork','Read the route slip','A wet note reads “toward sunrise.” Follow the tunnel north and choose a branch at the underground fork.','east',[['west','West · setting sun'],['east','East · rising sun']]],
   ['northExit','Collect the torn order','Follow the eastern passage all the way to its north coast mouth. Recover the missing half of the order there.','order']
  ]},
 {id:'relay',title:'The broken countersign',name:'Rue',at:'red',cast:'rue',xp:2450,booty:150,
  line:'The two halves say “Open Thornwatch to the powder wagons.” They know our seal, but they don’t know the Rooks. Send Blue’s mark followed by my star. Yellow will answer from Skull Peak.',
  steps:[
   ['red','Send the two marks','At the Red treehouse, send the marks in the order you learned them. Blue keeps the anchor and Red keeps the star.','anchor-star',[['star-anchor','Star · Anchor'],['anchor-star','Anchor · Star'],['anchor-moon','Anchor · Moon']]],
   ['yellow','Read the reply','Climb the Yellow treehouse on Skull Peak. Take the moon stamp from its top deck.','moon']
  ]},
 {id:'descent',title:'The road under the skull',name:'Sable',at:'yellow',cast:'sable',xp:3250,booty:225,
  line:'Yellow answers with the moon. I saw those wagons waiting outside Thornwatch. Their escort cut through Skull Cave with a stolen gate key. My runner Tallow followed them down. Find him.',
  steps:[
   ['altar','Find Tallow’s chalk mark','Climb down Skull Peak and enter Skull Cave from the north face. Check the stone by the idol altar. No shards are needed.','chalk'],
   ['lower','Recover the gate key','Follow the chalk trail down the long central mine passage to the lower fork. Look between the two lamps for the key Tallow dropped.','key'],
   ['exit','Follow the east trail','Take the eastern branch to the opening on Doubloon Trail. Look for Tallow just outside.','escape']
  ]},
 {id:'intercept',title:'The last escort',name:'Tallow',at:'exit',cast:'echo',xp:3950,booty:250,
  line:'I got the key off their captain. Nearly got myself buried for it. The Pilly escort is regrouping on Thornwatch Approach. Break their line so the watch can take back the wagons.',
  steps:[
   ['camp','Check escort','Defeat three different Pilly at the Thornwatch Approach camp. Their sentries patrol around the clearing. Repeat kills and other camps don’t count.','guards']
  ]},
 {id:'thorn',title:'Keep the door shut',name:'Warden Vale',at:'stairs',cast:'vale',xp:2650,booty:275,
  line:'The wagons are ours again. I’ve got two sets of orders and both bear a perfect seal. Return the gate key, give me the marks in watch order, then signal the town from the roof.',
  steps:[
   ['door','Return the key','Bring the stolen key to the arched doors at the foot of Thornwatch. Keep the magazine shut.','lock'],
   ['door','Give the countersign','Read the stamps in travel order. Blue kept the anchor, Red the star, Yellow the moon.','anchor-star-moon',[['moon-star-anchor','Moon · Star · Anchor'],['star-moon-anchor','Star · Moon · Anchor'],['anchor-star-moon','Anchor · Star · Moon']]],
   ['roof','Raise the all-clear','The false order is void. Take the side stairs onto Thornwatch and hoist the green all-clear at the front parapet.','green']
  ]}
]
const letters=[
 {id:'wing',title:'A bird of your own',name:'Tess',at:'roof',cast:'tess',xp:1200,booty:75,
  line:'There goes the night mail. A strip of shot-torn sailcloth came in with the warning. The watch’s bird voucher is pending. Visit the Pet Store to inspect the courier register, while the watch courier searches the pilot’s loft for the other half.',
  steps:[
   ['birds','Inspect courier register','Visit the Pet Store on Hill Street and inspect the parrot register. Existing pets stay yours; no purchase or registration grant is required. The free voucher is pending.','bird']
  ]},
 {id:'sight',title:'One notch higher',name:'Gunsmith',at:'armory',xp:750,booty:90,
  line:'The watch courier brought me a strip full of shot holes. Pilly muskets, same as the night of the wreck. Let’s check the rear sight and inspect the upgrade display. The free musket upgrade voucher is pending.',
  steps:[
   ['armory','Set the rear sight','The test group landed below the bull’s-eye. Move the rear sight in the direction the group needs to travel.','raise',[['down','Lower it'],['raise','Raise it one notch'],['left','Shift left']]],
   ['armory','Inspect musket upgrade display','Inspect the level-two Navy Musket at the gunsmith’s upgrade display. If you own an upgraded musket already, you may inspect it here instead. No purchase or item grant is required; free upgrades are pending.','tune']
  ]},
 {id:'chart',title:'The pilot’s treasure map',name:'Treasure Trader',at:'trader',xp:1600,booty:135,
  line:'Three little stitches in that sailcloth. That’s how the pilot of the Mercy marks her sea chests. She hid a treasure map before she sailed. Search the mail berth.',
  steps:[
   ['post','Search the sea chest','Find the brass-bound chest at Jetty 3. Look under the lid for the pilot’s three stitches.','lid'],
   ['post','Read the journal map','Two scraps are blank on the back. The pilot stitched the third to the lining with three red crosses. Pull the right seam.','xxx',[['xx','Two red crosses'],['xxx','Three red crosses'],['iii','Three straight bars']]]
  ]}
]

export const chapter2Stations=Object.freeze({...trailStations,...letterStations});
export const chapter2Jobs=Object.freeze([...trail,...letters].map(j=>({...j,place:chapter2Stations[j.at][0]})));
const names={exchange:'invshop_market',hill:'story_goldie',master:'mm_fight',firstGun:'gun0',lastGun:'gun5',glass:'fort_spyglass',altar:'skull_idol_altar',birds:'shop_pets',armory:'musket_shop',trader:'invshop_antiques'};
const glowAt={exchange:[290.81,107,3.05],birds:[372.961,47.4],armory:[346.497,82.038],trader:[323.1,50.1]};
const loot=new Set(['hall','fork','northExit','lower','exit','ring']);
const guardIds=new Set([36,37,38,39]);
const jobAt=s=>Number.isInteger(s?.stage)&&s.stage>=FIRST&&s.stage<END?chapter2Jobs[s.stage-FIRST]:null;
const safeStep=(j,s)=>Number.isInteger(s.step)&&s.step>=0&&s.step<j.steps.length;

// Coordinates remain Harbor x,z,y (the authored tunnel levels require a
// height check, not just horizontal proximity). Existing interactables
// within the authored tolerance determine the accessible counter x/z.
export function locateChapter2(ctx,s,selected){
 const job=jobAt(s)
 if(!job||s.accepted&&!safeStep(job,s))return {}
 const [key,action,task,value,answers]=s.accepted?job.steps[s.step]:[job.at,'Accept mission','Talk to '+job.name+' to start this mission.',null]
 const station=chapter2Stations[key], [place,x,z,y]=station, w=ctx.walker?.w
 const maxDelta=['birds','armory','trader'].includes(key)?3:4
 const p=names[key]&&ctx.world?.footInteract?.find(p=>p.id===names[key]&&Math.hypot(p.x-x,p.z-z)<maxDelta)
 const gx=p?.x??x,gz=p?.z??z
 const level=key==='altar'?(ctx.layout?.FM?.SKULL?.y??y):y
 const gy=level??ctx.world?.ground?.(gx,gz)
 const goal={x:gx,z:gz,y:gy}
 const radius=key==='door'?1.95:key==='glass'?2.45:['birds','armory','trader','post'].includes(key)?3.15:3.2
 const grounded=!!(ctx.foot?.()&&w?.active&&!w.air&&!w.body?.air&&!w.swim&&!w.body?.swim&&!w.ride&&!w.rest&&!w.down&&!ctx.battle?.me?.down)
 const close=!!(grounded&&Number.isFinite(w.x)&&Number.isFinite(w.z)&&Number.isFinite(w.y)&&Number.isFinite(goal.y)&&
   Math.hypot(w.x-gx,w.z-gz)<radius&&Math.abs(w.y-goal.y)<(key==='altar'?2:['birds','armory','trader','post'].includes(key)?1.72:1.32))
 const actor=glowAt[key],glow=actor?{x:actor[0],z:actor[1],y:actor[2]??gy}:goal
 const op=!s.accepted?'accept':value==='guards'?null:'stamp'
 return {job,key,goal,glow,op,close,radius,value,answers,action,task,place,cast:!s.accepted?job.cast:null,
  cache:!!(s.accepted&&(loot.has(key)||job.id==='chart')),label:s.accepted?place:job.name}
}

// The parent controller supplies advance() to clear the previous job's
// transient state and advance the shared local journal. For the one real
// combat objective, distinct confirmed paid patrols 36–39 count; no manual
// stamp can replace them and no synthetic encounter/payout is created here.
export function reduceChapter2(s,e,advance){
 const j=jobAt(s)
 if(!j||!e||e.stage!==s.stage||typeof advance!=='function'||typeof s.accepted!=='boolean')return s
 if(!s.accepted){
  return e.op==='accept'&&e.near===true?{...s,accepted:true,step:0}:s
 }
 if(!safeStep(j,s))return s
 const [, , ,value]=j.steps[s.step]
 // Ordinary Horde payment can substitute for the authored on-foot search.
 if(s.stage===10&&s.step===1&&e.op==='wave'&&e.paid===true&&e.step===1)return advance()
 if(value==='guards'){
  if(e.op!=='patrol'||e.paid!==true||!guardIds.has(e.spawn))return s
  const prior=Array.isArray(s.fort)?[...new Set(s.fort.filter(id=>guardIds.has(id)))]:[]
  if(prior.length>=3||prior.includes(e.spawn))return s
  const fort=[...prior,e.spawn]
  return fort.length===3?advance():{...s,fort}
 }
 if(e.op!=='stamp'||e.near!==true||e.value!==value)return s
 return s.step+1===j.steps.length?advance():{...s,step:s.step+1}
}
