import {lampKit, checkKit, lampCount, serviceLamp, bulbs, beacons} from './lights.js'
import {watchRoute,challenge,attempt} from './watchRoute.js'
// Device-only objectives. No authority to grant items, gold, XP or kill credit.
export const route=[
 ['shirt','Bea · Outfitter','At the clothes shop, wear a top or borrow the trainee shirt.','shop_clothes'],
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
 ['map','The Commodore’s chart','Your map shows a bell scratched beside a pier. Find Grandpa Gill at the fishing dock.','lagoon_gill'],
 ['bell','Nell’s canoe · Casting head','Gill heard two knocks at the outer piling. Reach the far end of the fishing pier and recover the line.','lagoon_fish'],
 ['signal','Silas Wick · Cape Ember','Gill recognizes the chipped bell. Complete Silas Wick’s signal drill to identify its call.','cape_ember'],
 ['lights','Four Lights','Silas packed four bulbs. Reach the upper gallery at each corner. Use the test mirror to call Cape Ember.',null],
 ['report','Silas Wick · Cape Ember','All four lights answer. Return to Silas with the burnt bulbs.','cape_ember'],
 ...watchRoute
]
export const freshVoyage=()=>({version:2,at:0,step:0,wage:0,fill:0,tapped:false,loan:false,practice:false,visited:false,scouted:false,encounters:[],map:false,kit:lampKit()})
export function restoreVoyage(raw){
 const s=freshVoyage()
 if(!raw||!Number.isInteger(raw.at)||!route[raw.at])return s
 s.at=raw.at+(raw.version!==2&&raw.at>=14?1:0)
 if(!route[s.at])return freshVoyage()
 for(const k of ['loan','practice','visited','scouted'])s[k]=raw[k]===true
 s.wage=raw.wage===1?1:0
 s.fill=Number.isInteger(raw.fill)&&raw.fill>=0&&raw.fill<=6?raw.fill:0
 s.tapped=raw.tapped===true&&s.fill===4
 s.encounters=[...new Set((Array.isArray(raw.encounters)?raw.encounters:[]).filter(v=>typeof v==='string'&&v.length>0&&v.length<=128))].slice(0,3)
 s.map=s.at>=13
 if(s.at>=16){
 s.kit=checkKit(raw.kit)
 if(lampCount(s.kit)<4)s.at=16
 else if(s.at===16)s.at=17
 }
 if(Number.isInteger(raw.step)&&raw.step>=0&&challenge(route[s.at][0])?.[raw.step])s.step=raw.step
 return s
}
export function prompt(s){
 const [id,title,desc]=route[s.at]
 if(id==='lights')return [title+' · '+lampCount(s.kit)+'/4',bulbs(s.kit)+' spares. Climb the outside stairs to each lantern in any order.']
 if(id==='wages')return [title,s.wage?'Coiled rope · keep it on the pier.':'Cane sugar · send it to the factory.']
 if(id==='brew')return [title,s.tapped?'The order in Nell’s name calls for red wax. Match its seal.':s.fill>4?'Above the brass line. Drain back to four marks.':s.fill===4?'Right on the brass line. Close the tap.':'Bottle real rum here or fill a training cask to the fourth mark.']
 if(id==='delivery'&&s.practice)return [title,'Carry your practice cask to the bar and hand it over.']
 if(id==='hunt'&&s.scouted)return ['Pilly patrols · '+s.encounters.length+'/3','Defeat hostile patrols. Other pirates and arena waves do not count.']
 if(id==='gun'&&s.visited)return ['Musket range','Hit a range target with your musket.']
 return [title,desc]
}
export function controls(s){
 const task=challenge(route[s.at][0])?.[s.step]
 if(task)return task[1].map((label,i)=>['choice-'+i,label])
 switch(route[s.at][0]){
 case 'report':return [['report','Show Silas the burnt bulbs']]
 case 'shirt':return [['loan','Borrow practice shirt']]
 case 'wages':return [['send','Factory'],['keep','Pier']]
 case 'brew':return s.tapped?[['blue','Blue wax'],['seal','Red wax']]:
 [...(s.fill<6?[['fill','Fill +1']]:[]),...(s.fill<5?[['double','Fill +2']]:[]),...(s.fill?[['drain','Drain −1']]:[]),['close','Close tap']]
 case 'delivery':return s.practice?[['handoff','Deliver practice cask']]:[]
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
 const next=(extra={})=>({...s,...extra,at:s.at+1})
 const near=e.near===true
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
 case 'shirt':if(near&&(a==='wear'||a==='loan'))return next({loan:a==='loan'});break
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
 if(!s.scouted&&near&&a==='scout')return {...s,scouted:true}
 if(s.scouted&&a==='patrol'&&typeof e.key==='string'&&e.key.length&&e.key.length<=128&&!s.encounters.includes(e.key)){
 const encounters=[...s.encounters,e.key];return encounters.length===3?next({encounters}):{...s,encounters}}
 break
 case 'refit':if(near&&a==='refitted')return next();break
 case 'brief':if(near&&a==='bearing')return next();break
 case 'boss':if(a==='sunk'&&e.boss===true)return next({map:true});break
 case 'map':if(near&&s.map&&a==='show')return next();break
 case 'signal':if(a==='signal'&&e.station==='cape_ember')return next();break
 }
 return s
}
