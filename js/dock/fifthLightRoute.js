import {beacons} from './lights.js'
import {lighthouseGallery} from './lighthouseClimb.js'
import {STRONGHOLD_SITES} from './pillySites.js'
import {EMBER,WATCH} from '../island/areas/southSites.js'

export const shirts=Object.freeze({'gear:outfit:tank':'Tank top','gear:outfit:tshirt':'T-shirt','gear:outfit:shirt':'Pirate shirt'})
export const jobs=[
 {id:'shirt',xp:200,booty:10, title:'A place on the crew', name:'Cap’n Redcoat', place:'Harbor Plaza', at:'story_redcoat',
  line:'A mail boat ran aground last night. Its captain swears he followed the lights. I need a runner to find out what he saw. First, pick a shirt at Bea’s. It’s on my account.',
  task:'Choose a free shirt from Bea at the Clothes Shop in Harbor Plaza.'},
 {id:'blade',xp:300,booty:15,title:'A clean cut',name:'Swordsmith',place:'Cutlass Forge · Hill Street',at:'sword_shop',
  line:'Silas brought me this wire from the signal towers. See that clean edge? Somebody took a blade to it. Examine the Cutlass on the counter. The gunsmith has another piece of the wreck.',
  task:'Inspect the Cutlass at the counter. No purchase is needed for this story objective.'},
 {id:'gun',xp:350,booty:20,title:'Powder and shot',name:'Gunsmith',place:'Musket Shop · Hill Street',at:'musket_shop',
  line:'Found this ball in the mail boat’s mast. Whoever fired it was well beyond sword reach. Examine the Navy Musket. Boone is waiting on Jetty 3.',
  task:'Inspect the Navy Musket at the counter. No purchase is needed for this story objective.'},
 {id:'paint',xp:500,booty:30,title:'Your colors',name:'Boone',place:'Jetty 3 · waterfront',at:'jetty',
  line:'Before your first run, make that ship yours. Pick a color at your berth and put it on. The Kraken’s bartender has a job that might get our stranded captain talking.',
  task:'At your own berth, open Work on Ship, choose a color or theme, then Apply paint.'},
 {id:'rum',xp:1400,booty:75,title:'A round for the survivors',name:'Kraken bartender',place:'Gilded Kraken · rear bar',at:'bar',
  line:'The mail crew’s here, soaked through. Gallows has a cask set aside for them. Bring it to this bar and I’ll get the captain to tell you his story.',
  task:'Collect the tavern’s sealed rum cask at Gallows Rum Works. No cottage or purchase needed.'},
 {id:'lights',xp:3450,booty:160,title:'Four replies',name:'Silas Wick',place:'Blacksmith · signal station',at:'cape_ember',
  line:'The main lamps still burn. Someone cut the signal wires and smashed the bulbs. I’ve spliced the wires. These spares will let the keepers answer me. Take one to each upper gallery, in any order.',
  task:'Climb each lighthouse and fit one signal bulb at the upper gallery.'},
 {id:'refit',xp:1700,booty:100,title:'Beyond the reef',name:'Otto',place:'Ship Store · Harbor Plaza',at:'shop_upgrades',
  line:'That stray flash came from beyond the reef. A Sloop won’t stand up to those breakers. Fit a Cutter hull or better at your berth, then inspect it. Ned’s been tracking glass shipments.',
  task:'Use Work on Ship at your berth. Upgrade Hull Planks to a Cutter or better, then inspect the ship. Existing classes qualify.'},
 {id:'run',xp:2600,booty:155,title:'Under false papers',name:'Neon Ned',place:'Hill Street · Harbor Fence',at:'story_ned',
  line:'A smuggler at the Gallows windmill is shipping spare lamp glass. Carry his crate to the Harbor Fence. I’ll slip out the waybill while he counts your pay.',
  task:'Pick up contraband at the Gallows windmill and deliver it to the Harbor Fence. Either paid route counts.'},
 {id:'raid',xp:4500,booty:350,title:'The fifth light',name:'Goldie',place:'Cannon Hill · lookout',at:'story_goldie',
  line:'Ned’s waybill names Pilly Island. They’ve built a false beacon to steer ships onto the reef. Take out four different guards at the fort. My crew will slip in and douse it.',
  task:'Raid the fort on Pilly Island. Defeat four different guards in the west yard, treasury or east yard.'}
]
export const near=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function validState(s){
 return s?.ok===true&&Number.isInteger(s.cycle)&&s.cycle>=0&&Number.isInteger(s.stage)&&s.stage>=0&&s.stage<=jobs.length&&
  typeof s.accepted==='boolean'&&Array.isArray(s.lamps)&&s.lamps.every(id=>beacons.some(b=>b.id===id))&&
  new Set(s.lamps).size===s.lamps.length&&Number.isInteger(s.guards)&&s.guards>=0&&s.guards<=4&&
  (s.stage===jobs.length?!s.accepted:s.booty===jobs[s.stage].booty&&s.xp===jobs[s.stage].xp)
}

export function galleries(layout,done,w,person){
 const choices=[]
 for(const t of layout.FM?.LIGHTHOUSES||[]){
  const b=beacons.find(b=>b.id===t.id)
  if(!b||done.includes(t.id))continue
  const o=t.opts
  if(!o?.climbable&&!o?.sandWalk)continue
  const g=lighthouseGallery(o.height,o.yaw,o.sandWalk?{rise:o.base==='apron'?1.2:0,entryY:o.sandWalk.entryY}:null)
  const [x,z]=layout.footToHarbor(t.x,t.z),goal={x,z,y:t.y+g.floor}
  const r=near(w,goal)
  choices.push({goal,id:t.id,title:b.title,meters:near(person,goal),
    reached:Math.abs(w.y-goal.y)<.21&&r>=g.inner-.09&&r<=g.outer+.09})
 }
 return choices.sort((a,b)=>a.meters-b.meters)
}

// Interactions stay at the customer's side. Put the glow on the actual speaker.
const actors={story_redcoat:[270.5,66.5],story_ned:[317.5,61.6],story_goldie:[219.5,212],
 sword_shop:[355.031,81.718],musket_shop:[346.497,82.038],shop_upgrades:[290.6,86],
 bar:[274.5,189.65],shop_clothes:[296.15,11]}
export function locate(ctx,s,selected){
 const {world,walker,layout,hero,foot,battle,mooredBerth,crate,activity}=ctx
 const w=walker.w,job=jobs[s.stage]
 if(!job)return {}
 const spot=id=>world.footInteract.find(q=>q.id===id)||layout.interact.find(q=>q.id===id)
 const [jx,jz]=layout.footToHarbor(...layout.CO.t2w(-46,10))
 const fixed={bar:{x:274.5,z:187.6},jetty:{x:jx,z:jz}}
 let key=job.at, goal=fixed[key]||spot(key),label=job.name, task=job.task
 let op='accept',value=null,action='Accept mission',gallery=null,choices=null
 if(s.accepted){
  switch(job.id){
   case 'shirt':
    key=s.shirt?'story_redcoat':'shop_clothes';goal=spot(key);label=s.shirt?'Cap’n Redcoat':'Bea';op=s.shirt?'return':'claim';action=s.shirt?'Hand in shirt receipt':'Choose a shirt';if(s.shirt)task='Return to Cap’n Redcoat with your shirt receipt.';break
   case 'blade':case 'gun':
    op='inspectGear';action=job.id==='blade'?'Inspect Cutlass display':'Inspect Navy Musket display';value=job.id==='blade'?'cutlass':'navy';break
   case 'paint':case 'refit':{
    const b=mooredBerth()
    goal=b&&world.paintStands?.get(b.id)
    key='workshop';label='Ship workshop';op=null
    if(!goal)task='Dock your ship at a berth to use its workshop.'
    else if(job.id==='refit'&&ctx.hull()>0){
     op='inspect';action='Inspect hull';task='Your ship already meets Otto’s requirement. Inspect it at the berth workshop.'
    }
    break
   }
   case 'rum':
    if(s.cask){op='deliver';action='Deliver rum';task='Take the sealed cask to the rear bar of the Gilded Kraken.'}
    else{key='mm_rum_works';goal=spot(key);label='Gallows Rum Works';op='pickup';action='Collect sealed rum'}
    break
   case 'lights':
    choices=galleries(layout,s.lamps,w,foot()?w:hero()||w)
    gallery=choices.find(c=>c.reached)||choices.find(c=>c.id===selected)||choices[0]
    key='gallery';goal=gallery?.goal;label=gallery?.title||'Lighthouse';op='lamp';value=gallery?.id
    action='Fit signal bulb';break
   case 'run':{
    const buyer=crate(),drop=activity()?.drop
    key='haul';goal=buyer||drop||spot('mm_crate_windmill');op=null
    label=buyer?'Harbor Fence':drop?'Dropped crate':'Gallows windmill'
    if(buyer)task='Walk the contraband to the Harbor Fence. Keep it dry.'
    else if(drop)task='Recover your dropped crate or collect another at the mill.'
    break
   }
   case 'raid':{
    const [x,z]=layout.footToHarbor(...STRONGHOLD_SITES[1].home)
    key='fort';goal={x,z};label='Pilly Island fort';op=null;break
   }
  }
 }
 const grounded=!!(foot()&&w.active&&!w.air&&!w.body?.air&&!w.swim&&!w.body?.swim&&!w.ride&&!w.rest&&!battle.me.down)
 const radius=key==='bar'?6.5:key==='gallery'?4:key==='workshop'?2.3:Math.min(3.2,goal?.r||3.2)
 const close=!!(goal&&grounded&&near(w,goal)<radius&&
   (gallery?gallery.reached:key==='workshop'?ctx.atStand():Math.abs(w.y-(goal.y??world.ground(goal.x,goal.z)))<1.75)&&
   (key!=='bar'||(w.x>=268.7&&w.x<=280.3&&w.z>=186&&w.z<=189.3)))
 const actor=key===EMBER.id&&goal?layout.footToHarbor(EMBER.x+WATCH.x,EMBER.z+WATCH.z):actors[key], glow=actor?{x:actor[0],z:actor[1]}:goal
 return {job,key,goal,glow,label,task,close,op,value,action,choices,radius}
}
