// Chapter Three: The Drowned Bell. Local, device-only story objectives.
// The authored v1211 locations and reward metadata remain intact for the
// eventual verified server chapter, but this module makes no account writes,
// item grants, kills, fishing/treasure claims, purchases or payouts.
// Stages 21–29; 18–20 belong to Chapter Two.
const near=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const stations={
 post:['Jetty 3 · mail berth',240,14,2.95],
 dig:['Mossbeard’s Outpost · east of the fire',892.1,-236.4,null],
 moss:['Mossbeard’s Outpost',898,-241.6,null],
 gate:['Sunken Ruins · first slab',935,-290.2,30],
 shrine:['Sunken Ruins · far altar',935,-316.6,30],
 court:['Sunken Ruins · east alcove',940,-315,30],
 landing:['Gilly’s Fishing Supply',694,85.2,22.72],
 cast:['Gilly’s pier · outer end',685,54.2,22.72],
 gill:['Grandpa Gill · lagoon shore',690.5,89.9,null],
 fish:['Fish Market',285.5,133.2,2.73],
 books:['Harbor Exchange Hall',285.5,107,2.73],
 fence:['Neon Ned · Harbor Fence',317.5,61.6,null],
 falseWest:['Blackwake wreck · at sea',43.22,-331.36,null],
 falseNorth:['Northstar wreck · at sea',361.59,-463.12,null],
 haven:['Siren wreck · at sea',832.42,-562.36,null],
 plaza:['Harbor Plaza',270.5,66.5,null],
 inn:['Gilded Kraken · rear bar',274.5,187.6,null]
}

export const chapter3Jobs=[
 {id:'heirloom',title:'What the fire kept',name:'Dock foreman',at:'post',cast:'foreman',xp:2200,booty:150,
  line:'The Mercy never came back from sounding the north channel. Her pilot left that map for her boy. He’s up at the ruins, still waiting. Find what she buried and take it to him.',
  steps:[
   ['dig','Search the marked X','The pilot’s map marks an X two paces east of the cooking fire, just outside the canopy. Search the marked earth for her oilskin note. This clue is part of the journal, not a buried-treasure payout.','dig'],
   ['dig','Open the oilskin','The note says “Home opens the lock.” Pick the marks the three Rooks sent you, in order.','home',[['back','Moon · Star · Anchor'],['home','Anchor · Star · Moon'],['cross','Star · Moon · Anchor']]]
  ]},
 {id:'temple',title:'The bell without a tongue',name:'Captain Mossbeard',at:'moss',xp:4550,booty:275,
  line:'That little brass bell belongs to Kit. His mother gave him a copy of the Mercy’s bell so they could call across the fog. He took the clapper into the ruins. Mind the floor.',
  steps:[
   ['gate','Enter the trap corridor','Head north from the outpost. Stand on the center of the first slab at the entrance to the Sunken Ruins.','entry'],
   ['shrine','Read Kit’s carving','Cross the four brass bands in order. Watch the darts, swinging log and loose slabs. Read the stone beyond the last band. The daily chest is separate.','bands']
  ]},
 {id:'kit',title:'The kite string',name:'Kit',at:'court',cast:'kit',xp:1950,booty:150,
  line:'I wanted the bell to carry all the way to sea. I tied the clapper to my kite, and the line snapped. Gilly saw it come down by the lagoon. You can still see the red tail from the pier.',
  steps:[
   ['landing','Find the torn kite','Go to Gilly’s shop at the lagoon. Check the wet kite frame by the counter.','kite'],
   ['cast','Trace the kite string','Walk to the end of Gilly’s pier. The wet thread with the red knot runs under the boards. Mark its float.','thread',[['blue','Blue cork'],['thread','Red knot'],['white','White feather']]]
  ]},
 {id:'line',title:'A curious catch',name:'Gilly',at:'landing',xp:2150,booty:200,
  line:'There’s a little brass weight on that line. I’ll lend you my handline for the clue. Work the slack out slowly; no fishing rod or catch is needed for this part of the story.',
  steps:[
   ['cast','Use Gilly’s handline','Use Gilly’s free story handline here. The thread goes slack. Choose how to take up the slack before the next tug. No rod, actual catch or purchase is required.','slack',[['give','Pay out line'],['slack','Reel in gently'],['jerk','Jerk the hook']]],
   ['cast','Lift the clapper','You feel the weight. The knot catches under a plank. Lower the tip to free it before lifting.','tip',[['haul','Haul straight up'],['tip','Lower, then lift']]]
  ]},
 {id:'echo',title:'An answer in the fog',name:'Grandpa Gill',at:'gill',xp:1650,booty:150,
  line:'Kit rings twice, waits, then once. Heard that very call off the north shore this morning. Fishmongers record the boats they pass. See who brought in the dawn catch.',
  steps:[
   ['fish','Read the landing slips','Find dawn’s catch at the Fish Market. The only boat that sailed north brought in silver herring.','herring',[['cod','Cod · west reef'],['herring','Herring · north channel'],['eel','Eel · lagoon']]]
  ]},
 {id:'leak',title:'Bait for a Commodore',name:'Fishmonger',at:'fish',xp:2100,booty:175,
  line:'Our herring boat found the Mercy crippled beside the Siren wreck. The Pilly Commodore is waiting for a rescue ship. Let’s put a cargo worth chasing on the other side of his chart.',
  steps:[
   ['books','Write a false manifest','At the Exchange, copy the forged gull from the powder order. Make the Pilly believe a powder ship is sailing west.','west',[['north','Whole gull · north'],['west','Broken left wing · west'],['east','Broken right wing · east']]],
   ['fence','Plant the manifest','Pass the false sailing order to Neon Ned at the Harbor Fence. Keep the Mercy’s real position off the paper.','plant']
  ]},
 {id:'screen',title:'The long way round',name:'Neon Ned',at:'fence',xp:5350,booty:325,
  line:'He took the bait. Keep the Pilly chasing shadows. Show our false colors at Blackwake, then slip the powder pennant onto a buoy at Northstar.',
  steps:[
   ['falseWest','Show the false colors','Sail your ship to the Blackwake wreck signal waters in the northwest and record the false colors in the journal. No naval kill or reward is required.','decoy'],
   ['falseNorth','Leave the powder pennant','Sail east to the Northstar wreck signal waters and record the powder pennant signal. Then return to Boone at Jetty 3. The journal does not award naval victory credit.','buoy']
  ]},
 {id:'rescue',title:'Two bells, then one',name:'Boone',at:'post',cast:'seal',xp:5650,booty:350,
  line:'The way’s clear. Kit fitted the clapper himself. Take his bell to the Siren wreck and give his mother the family call. Wait for her answer before you throw the line.',
  steps:[
   ['haven','Call the Mercy','Sail to the Siren wreck in the north. Ring Kit’s call. Two strokes, a pause, one stroke.','two-one',[['one-two','One · pause · two'],['three','Three together'],['two-one','Two · pause · one']]],
   ['haven','Record the rescue signal','Two clear notes, a pause, one more. The Mercy answers from the fog. Record the reply and the rescue-line scene in your story journal; no physical NPC boarding or rescue reward is required.','rescue'],
   ['post','Report the survivors’ arrival','Sail home, berth your ship and walk to Jetty 3. Report the pilot and crew’s reunion in the story. This does not claim a transport or rescue payout.','ashore']
  ]},
 {id:'family',title:'A place at the table',name:'Cap’n Redcoat',at:'plaza',xp:1350,booty:150,
  line:'Count the names on this roll. Every last one came home. Kit’s at the Kraken, trying to decide what to say. Bring him his bell. He’ll know what to do.',
  steps:[
   ['inn','Put the bell on the bar','Go to the rear bar of the Gilded Kraken, where the first shipwrecked crew told you about the false light. Return the bell to Kit.','return'],
   ['inn','Let Kit answer','His mother taps two notes, then one against her cup. Give Kit the last word.','answer']
  ]}
];
for(const [i,j] of chapter3Jobs.entries()){j.place=stations[j.at][0];j.stage=21+i;}
const names={moss:'jungle_mossbeard',shrine:'jungle_ruin_chest',landing:'lagoon_gilly_shop',cast:'lagoon_fish',gill:'lagoon_gill',fish:'invshop_fish',books:'invshop_market',fence:'story_ned',plaza:'story_redcoat'};
const glowAt={fish:[289.95,133.2]};
const offshore=new Set(['falseWest','falseNorth','haven']);
const jobAt=s=>Number.isInteger(s?.stage)&&s.stage>=21&&s.stage<=29?chapter3Jobs[s.stage-21]:null;
const stepAt=(s,j)=>s.accepted&&Number.isInteger(s.step)&&s.step>=0?j.steps[s.step]:null;

export function locateChapter3(ctx,s,selected){
 const job=jobAt(s);if(!job||!ctx?.world||!ctx.walker?.w)return {};
 const step=stepAt(s,job);if(s.accepted&&!step||!s.accepted&&s.step!==0)return {};
 const [key,action,task,value,answers]=s.accepted?step:[job.at,'Accept mission','Talk to '+job.name+' to start this mission.',null];
 const [place,x,z,y]=stations[key],w=ctx.walker.w,sea=offshore.has(key);
 const spot=names[key]&&ctx.world.footInteract?.find(p=>p?.id===names[key]&&Math.hypot(p.x-x,p.z-z)<3);
 const goal={x:spot?.x??x,z:spot?.z??z,y:y??(sea?0:ctx.world.ground(x,z))};
 const onLand=ctx.foot?.()===true&&w.active===true&&!w.air&&!w.body?.air&&!w.swim&&!w.body?.swim&&!w.ride&&!w.rest;
 const ranger=sea?ctx.hero?.():w,radius=sea?44:3.15;
 const byBar=key!=='inn'||(w.x>=268.7&&w.x<=280.3&&w.z>=186&&w.z<=189.3);
 // Only actual helm-at-sea, never foot, canoe, visitor or shore swimmer;
 // ctx.atSea is the dock controller's real sea-mode owner predicate.
 const atSite=!!(byBar&&!ctx.battle?.me?.down&&ranger&&ranger.alive!==false&&!ranger.sinking&&near(ranger,goal)<radius&&
   (sea?ctx.atSea?.()===true:onLand&&Math.abs(w.y-goal.y)<1.72));
 const missed=key==='shrine'&&atSite&&ctx.ruinsReady?.()!==true;
 const berth=value==='ashore'?ctx.mooredBerth?.():null,needsBerth=value==='ashore'&&(!berth||berth.remote);
 const actor=glowAt[key],glow=actor?{x:actor[0],z:actor[1],y:goal.y}:goal;
 return {job,key,goal,glow,label:s.accepted?place:job.name,action,op:s.accepted?'stamp':'accept',close:atSite&&!missed&&!needsBerth,radius,value,answers,place,sea,
  task:missed?'A band is still dark. Return to the first slab and cross every brass band on foot.':needsBerth?'Berth your ship in Harbor Quay, then walk to Jetty 3 to finish the report.':task,
  cast:!s.accepted?job.cast??null:null,cache:s.accepted&&(job.id==='heirloom'&&value==='home')};
}

export function reduceChapter3(s,e,advance){
 const job=jobAt(s);if(!job||!e||e.stage!==s.stage||e.near!==true)return s;
 if(s.accepted===false&&s.step===0&&e.op==='accept')return {...s,accepted:true};
 if(s.accepted!==true||e.op!=='stamp')return s;
 const step=stepAt(s,job);
 if(!step||e.value!==step[3])return s;
 return s.step===job.steps.length-1?advance():{...s,step:s.step+1};
}
