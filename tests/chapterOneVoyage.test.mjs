import assert from 'node:assert/strict'
import fs from 'node:fs'
import {freshVoyage,reduceVoyage,restoreVoyage,route,missionAccepted,missionGivers,casePending,finalTrial} from '../js/dock/voyageRules.js'
import * as lights from '../js/dock/lights.js'
import * as watch from '../js/dock/watchRoute.js'
import * as leads from '../js/dock/borrowedSeal.js'
import {sceneFor} from '../js/dock/harborFilms.js'
import {cuts} from '../js/dock/voyageCuts.js'
import {lighthouseGallery} from '../js/dock/lighthouseClimb.js'
let state=freshVoyage()
assert.equal(reduceVoyage(state,{stage:0,action:'wear',near:true}),state)
assert.equal(reduceVoyage(state,{stage:0,action:'accept',near:false}),state)
state=reduceVoyage(state,{stage:0,action:'accept',near:true})
const issued=new Set()
function send(action,mustChange=true,extra={}){
 if(!missionAccepted(state)&&!casePending(state)&&route[state.at][0]!=='end'){
  assert(missionGivers[route[state.at][0]])
  assert.equal(reduceVoyage(state,{stage:state.at,action,...extra}),state)
  const prior=state
  state=reduceVoyage(state,{stage:state.at,action:'accept',near:true})
  const acceptFilm=sceneFor(prior,state,route[state.at][0],'accept');if(acceptFilm)issued.add(acceptFilm)
 }
 const s=reduceVoyage(state,{stage:state.at,action,...extra})
 assert.equal(s!==state,mustChange,action+' at '+route[state.at][0])
 const film=sceneFor(state,s,route[state.at][0],action)
 if(film){assert(cuts[film]);issued.add(film)}
 state=restoreVoyage(JSON.parse(JSON.stringify(s)))
}
const close={near:true},receipt={ok:true,owned:true,price:0,item:'gear:outfit:tshirt',receipt:'first_voyage_shirt_v1'},returned={...receipt,receipt:'first_voyage_redcoat_v1'}
send('loan',false);send('wear',false,close);send('shirt-turnin',false,close)
send('shirt-pickup',false,{...close,receipt:{...receipt,price:300}})
send('shirt-pickup',false,{...close,receipt:{...receipt,item:'gear:outfit:privateer_admiral'}})
send('shirt-pickup',true,{...close,receipt})
assert(state.shirtPickedUp);assert.equal(state.at,0)
send('shirt-turnin',false);send('shirt-turnin',true,{...close,receipt:returned})
send('sale');send('bottled');send('soldRum')
assert.equal(state.at,4)
state=freshVoyage()
send('shirt-pickup',true,{...close,receipt});send('shirt-turnin',true,{...close,receipt:returned});send('keep',false,close);send('send',true,close);send('keep',true,close)
send('seal',false,close);send('drain',false,close);send('close',false,close)
send('double',false);send('double',true,close);send('double',true,close)
send('seal',false,close);send('double',true,close);send('fill',false,close)
send('close',false,close);send('drain',true,close);send('drain',true,close)
assert.equal(state.fill,4);send('close',true,close);send('blue',false,close)
send('drain',false,close);send('fill',false,close);assert(state.tapped)
send('seal',true,close);send('handoff',false);send('handoff',true,close)
send('sword',true,close);send('wave');send('haul')
send('receipt',false,close);send('receipt',true,{near:true,inside:true})
send('target',false);send('draw',true,close);send('target')
send('patrol',false,{key:'A'});send('scout',true,close);send('patrol',true,{key:'A'})
send('patrol',false,{key:'A'});send('patrol',true,{key:'B'});send('patrol',true,{key:'C'})
send('refitted',false,close);assert.equal(state.at,10);send('watch',true,close);send('refitted',true,close);send('bearing',true,close)
send('sunk',false,{boss:false});send('sunk',true,{boss:true})
assert.equal(state.map,false)
assert(casePending(state))
assert.equal(restoreVoyage({version:2,at:13,map:true}).map,true)
assert.equal(restoreVoyage({version:2,at:13}).map,true)
send('accept',false,close)
for(const [caseStep,n] of [3,5,4].entries()){
 send('case-'+n,false,{near:false,caseStep})
 send('case-'+n,false,{near:true,caseStep:caseStep+1})
 send('case-999',false,{near:true,caseStep})
 send('case-'+n,true,{near:true,caseStep})
}
assert(state.map);assert(!missionAccepted(state))
function task(){
 const rows=watch.challenge(route[state.at][0])
 assert(rows)
 for(const [step,[,options,correct]] of rows.entries()){
  const act='choice-'+correct
  send(act,false,{near:false,step});send(act,false,{near:true,step:step-1})
  for(let n=0;n<options.length;n++)if(n!==correct)send('choice-'+n,false,{near:true,step})
  send(act,true,{near:true,step})
 }
}
send('show',true,close)
const tow=(a,ok=true,extra={})=>send(a,ok,{near:true,step:state.step,castMark:state.castMark,pull:state.pull,...extra})
tow('tow-cast',false)
for(let i=0;i<4;i++)tow('tow-right')
tow('tow-cast',false,{near:false});tow('tow-cast')
for(const a of ['reel','ease','reel','reel','ease','reel']){
 tow(a==='reel'?'tow-ease':'tow-reel',false)
 tow('tow-'+a)
}
tow('tow-seat-2',false,{step:1});tow('tow-seat-3',false);tow('tow-seat-2')
send('signal',false,{station:'bell_bone'});send('signal',true,{station:'cape_ember'})
const afterSignal=state
const rotate=[['left'],['right'],['right','right'],['right']]
function permute(ids){return ids.length?ids.flatMap(i=>permute(ids.filter(x=>x!==i)).map(rest=>[i,...rest])):[[]]}
for(const order of permute([0,1,2,3])){
 state=afterSignal
 send('report',false,close)
 for(const [n,i] of order.entries()){
 const loc={near:true,gallery:true,tower:lights.beacons[i].id}
 send('in',false,loc);send('out',false,{...loc,gallery:false});send('out',false,{...loc,tower:'false'});send('out',false,{...loc,near:false})
 send('out',true,loc);send('out',false,loc);send('in',true,loc);send('in',false,loc)
 assert.equal(lights.bulbs(state.kit),3-n)
 send('test',false,loc)
 for(const turn of rotate[i])send(turn,true,loc)
 send('test',true,loc);send('test',false,loc)
 assert.equal(lights.lampCount(state.kit),n+1)
 }
 send('report',false);send('report',true,close)
}
assert.equal(route[state.at][0],'seal')
const trail={
 seal:[['I','lead-i',false],['II','lead-ii'],['Press seal','lead-press',false],['Turn left','lead-left'],['Turn left','lead-left'],['Press seal','lead-press']],
 echo:[['Left arch','lead-left',false],['Ring bell','lead-ring'],['Left arch','lead-left',false],['Right arch','lead-right'],['Ring bell','lead-ring'],['Right arch','lead-right',false],['Left arch','lead-left'],['Lower grate','lead-low',false],['Upper grate','lead-high']],
 lookout:[['I','lead-i',false],['III','lead-iii'],['Mark post','lead-post',false],['Pan right','lead-right'],['Pan right','lead-right'],['Mark post','lead-post'],['Pan right','lead-right'],['Pan right','lead-right'],['Mark post','lead-post'],['Pan right','lead-right'],['Pan right','lead-right'],['Mark post','lead-post']]
}
for(const [id,actions] of Object.entries(trail)){
 assert.equal(route[state.at][0],id)
 for(const [,a,good=true] of actions){
  send(a,false,{near:false,inside:true,step:state.step,leadMark:state.leadMark})
  send(a,false,{near:true,inside:true,step:state.step,leadMark:state.leadMark+8})
  if(id==='echo')send(a,false,{near:true,inside:false,step:state.step,leadMark:state.leadMark})
  send(a,good,{near:true,inside:true,step:state.step,leadMark:state.leadMark})
 }
}
const ending={
 reverse:[['+45°','swing'],['+45°','swing'],['+45°','swing'],['+45°','swing'],['Lock bearing','lock'],['Pan right','right'],['Pan right','right'],['Mark light','mark']],
 dispatch:[['Wrap the tin','wrap'],['Covered lane','lane']],
 ribbon:[['Bell','bell'],['Tie to clapper','tie'],['Short','short'],['Short','short'],['Long','long']]
}
while(state.at<route.length-1){
 const list=ending[route[state.at][0]]
 if(!list){task();continue}
 for(const [_,command] of list){
  const action='last-'+command
  send(action,false,{near:false,step:state.step,bearing:state.bearing})
  send(action,false,{near:true,step:state.step,bearing:state.bearing+5})
  send(action,true,{near:true,step:state.step,bearing:state.bearing})
 }
}
assert(issued.has('berthB'));assert(issued.has('caveB'));assert(issued.has('pennantB'));
assert(issued.has('bossB'));assert(issued.has('caseB'));assert(issued.has('gillA'));assert(issued.has('gillB'));assert(!issued.has('shirtA'))
assert.equal(route[restoreVoyage({at:15}).at][0],'lights')
assert.equal(route[restoreVoyage({at:17,kit:{work:[3,3,3,3]}}).at][0],'seal')
assert.equal(state.at,route.length-1)
assert.deepEqual(restoreVoyage({at:-1}),freshVoyage())
console.log('All objective transitions passed, including duplicate and wrong-source checks.')

// Run the actual module against an isolated document, camera and game facade.
const src=fs.readFileSync(new URL('../js/dock/firstVoyage.js',import.meta.url),'utf8')
 .replace(/^import .*$/gm,'').replace('export function installVoyage','function installVoyage')
const rules=await import('../js/dock/voyageRules.js')
const {PATROL_SITES}=await import('../js/dock/pillyPatrol.js')
const {languages,language,tr,setLanguage}=await import('../js/i18n.js')
const stubs={...rules,PATROL_SITES,watchPlate:id=>id,language,tr,Vector3:class{set(){return this}project(){this.x=.2;this.y=.3;this.z=0;return this}},getRunLevels:()=>({armor:1}),TOWERS:[{id:'red_rook',x:240,y:72.5,z:-432,entry:{x:237,z:-438}}],RISE:17.28}
const values=new Map(),nodes=[];let actionReceiver=null
const document={querySelector:()=>null,getElementById:()=>null,createElement:element}
function element(tag=''){
 return {
  tag,style:{getPropertyValue(k){return this[k]||''},setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}},hidden:true,children:[],attrs:{},dataset:{},scrollTop:0,clientTop:0,clientHeight:800,
  getBoundingClientRect(){return {top:0,bottom:40,left:0,right:252,width:252,height:40}},
  append(...children){this.children.push(...children)},
  contains(node){return this===node||this.children.some(child=>child.contains(node))},
  replaceChildren(...children){
   if(this!==document.activeElement&&this.contains(document.activeElement))document.body.focus()
   this.children=children
  },
  querySelector(selector){return this.querySelectorAll(selector)[0]||null},
  querySelectorAll(selector){
   const matches=node=>{
    if(selector==='button:not(:disabled)')return node.tag==='button'&&!node.disabled
    const attr=selector.match(/^\[data-([\w-]+)(?:=([^\]]+))?\]$/)
    if(!attr)throw Error('Unexpected fixture selector '+selector)
    const key=attr[1].replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase())
    return attr[2]===undefined?Object.hasOwn(node.dataset,key):String(node.dataset[key])===attr[2]
   }
   return this.children.flatMap(child=>[...(matches(child)?[child]:[]),...child.querySelectorAll(selector)])
  },
  setAttribute(key,value){
   this.attrs[key]=value
   if(key.startsWith('data-'))this.dataset[key.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase())]=String(value)
  },
  focus(){if(!this.disabled)document.activeElement=this},
  addEventListener(){},remove(){}
 }
}
document.body=element('body');document.activeElement=document.body
document.body.append=(...children)=>nodes.push(...children)
Object.assign(stubs,{document,localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)},receiveVoyage:fn=>{actionReceiver=fn;return ()=>actionReceiver=null},chapterKey:key=>'pfp.chapterOne.harbor.v1.'+key,innerWidth:375,innerHeight:667})
Object.assign(stubs,lights,watch,leads,await import('../js/npcSpeech.js'),{lighthouseGallery,sceneFor})
const factory=Function(...Object.keys(stubs),src+'; return installVoyage')(...Object.values(stubs))
const w={x:10,z:12,y:1,active:true},spot=id=>({id,x:10,z:12,r:3})
let who='test',active=true,busy=false,moored=false,gear={},calls=0
const battle={me:{},stance:0,targets:[spot('range')]}
const settings={layout:{berths:[{ashore:spot('steps')}],interact:[...route.map(v=>spot(v[3])),spot('story_redcoat'),spot('story_ned'),spot('story_goldie')],footToHarbor:(x,z)=>[x,z]},
world:{footInteract:[spot('skull_idol_altar')],ground:()=>1},battle,walker:{w},camera:{},scope:()=>who,live:()=>active,blocked:()=>busy,foot:()=>true,hero:()=>null,
starterShirt:async (item,op)=>item?{...receipt,outfit:'tshirt'}:op==='return'?returned:op==='accept'?{ok:true,receipt:'first_voyage_redcoat_accepted_v1'}:{ok:true,accepted:true,choices:[receipt.item]},crate:()=>null,mooredBerth:()=>moored?{id:'B1',ashore:spot('berth')}:null,toast:()=>calls++}
const ui=factory(settings),[box]=nodes
assert.equal(nodes.length,1,'the journal does not allocate a world-space marker')
const tick=()=>ui.tick(.11),read=()=>JSON.parse(values.get('pfp.chapterOne.harbor.v1.'+who)||'{"at":0}')
function click(text){const b=box.children.find(x=>x.textContent===text);assert(b,text);b.focus();b.onclick({stopPropagation(){}});tick()}
function expand(){const b=box.children.find(x=>x.attrs?.['aria-expanded']==='false');if(b){b.onclick({stopPropagation(){}});tick()}}
const action=(action,extra={})=>{actionReceiver?.(action,extra);tick()}
const bea={def:{id:'bea'},duty:'shop',active:true,visible:true,fig:{visible:true},position:{x:18,z:20},y:1}
const barnaby={def:{id:'barnaby'},duty:'work',active:true,visible:true,fig:{visible:true},position:{x:38,z:20},y:1}
settings.world.harborLife={residents:[bea,barnaby]}
settings.layout.CO={t2w:(x,z)=>[x+76,z+10]}
w.x=51;tick();assert.equal(ui.target(),null);assert.equal(ui.questStart().name,'Cap’n Redcoat');assert.equal(ui.questStart().letter,'!')
w.x=10;w.z=12;tick();assert.equal(ui.leg(),null);action('wear',{near:true});assert.equal(read().at,0)
click('Talk to Cap’n Redcoat');assert.equal(box.attrs['data-offer-open'],'1');assert(ui.offerOpen);assert.equal(document.activeElement.textContent,'Accept mission');assert.equal(box.children.find(b=>b.textContent==='Accept mission').attrs['data-ok'],'yes');click('Not now');assert.equal(document.activeElement.textContent,'Talk to Cap’n Redcoat');assert.equal(box.attrs['data-offer-open'],'0');assert.equal(ui.leg(),null)
assert(fs.readFileSync(new URL('../js/gamepad.js',import.meta.url),'utf8').includes('#first-voyage-journal[data-offer-open="1"]'))
click('Talk to Cap’n Redcoat');w.x=60;tick();assert.equal(ui.leg(),null);assert.equal(ui.target(),null)
w.x=10;tick();click('Talk to Cap’n Redcoat');click('Accept mission');await Promise.resolve();await Promise.resolve();tick();assert.equal(ui.leg(),'shirt')
w.x=51;tick();assert.equal(ui.target().x,10);assert.equal(box.children[0].attrs['aria-expanded'],'false');assert.equal(nodes.length,1)
bea.duty='off';tick();assert.equal(ui.target().x,10)
w.x=10;w.z=12;tick();action('shirt-pickup',{near:true,receipt});assert.equal(read().shirtPickedUp,false)
// The real dock interaction uses this dynamic label, not the journal button.
const pickupPrompt=settings.world.footInteract.find(q=>q.kind==='voyage_offer')
assert.equal(pickupPrompt.src.hidden(),false)
for(const locale of Object.keys(languages)){
 await setLanguage(locale,false)
 assert.equal(pickupPrompt.label,tr('TALK TO {NAME}').replace('{NAME}','BEA'),locale+' pickup prompt')
}
await setLanguage('en',false);tick()
click('Talk to Bea · Clothes Shop');await Promise.resolve();await Promise.resolve();tick()
click('T-shirt');click('Claim & wear · 0 Booty');await Promise.resolve();await Promise.resolve();tick()
assert.equal(read().at,0);assert.equal(read().shirtPickedUp,true)
assert.equal(pickupPrompt.src.hidden(),false)
for(const locale of Object.keys(languages)){
 await setLanguage(locale,false)
 assert.equal(pickupPrompt.label,tr('REPORT TO CAP’N REDCOAT'),locale+' return prompt')
}
await setLanguage('en',false);tick()
click('Report to Cap’n Redcoat');click('Hand in receipt & get next job');await Promise.resolve();await Promise.resolve();tick();assert.equal(ui.target(),null);assert.equal(ui.questStart().name,'Barnaby')
barnaby.position.x=39;tick();assert.equal(ui.questStart().x,39)
barnaby.shelter=true;tick();assert.equal(ui.questStart().x,30)
barnaby.shelter=false;w.x=39;w.z=20;tick();click('Talk to Barnaby');click('Accept mission');click('Pier');assert(!read().wage)
click('Factory');click('Pier');tick();click('Talk to Barnaby');click('Accept mission')
w.x=10;w.z=12;tick()
click('Fill +2');click('Close tap');assert(!read().tapped)
click('Fill +2');click('Fill +1');click('Drain −1');click('Close tap')
click('Blue wax');assert.equal(read().at,2)
click('Red wax');assert.equal(read().at,3);assert.equal(ui.leg(),null);assert.equal(ui.questStart().name,'Kraken bartender')
for(const [x,z] of [[274,185.9],[280.4,188],[268.6,189],[275,189.4]]){
 w.x=x;w.z=z;tick();assert(!box.children.some(x=>x.textContent==='Deliver practice cask'))
}
active=false;assert.equal(ui.leg(),null);active=true
who='rival';w.x=85;tick();assert.equal(read().at,0);assert.equal(nodes.length,1);assert.equal(ui.leg(),null)
who='test';w.x=274.5;w.z=187.6;tick();click('Talk to Kraken bartender');click('Accept mission');w.x=268.7;w.z=186;tick();click('Deliver practice cask')
w.x=10;w.z=12;battle.stance=1;tick();click('Talk to Swordsmith');click('Accept mission');assert.equal(read().at,5)
active=false;action('wave');assert.equal(read().at,5);assert(box.hidden)
active=true;tick();click('Talk to Fight Master');click('Accept mission');action('wave');click('Talk to Neon Ned');click('Accept mission');action('haul');click('Talk to Tallow');click('Accept mission');click('Read the receipt')
battle.stance=2;tick();click('Talk to Musket salesman');click('Accept mission');action('target');assert.equal(read().at,9)
w.x=240;w.z=-432;w.y=72.5;tick();assert.equal(read().scouted,false)
w.y+=17.28;w.z-=5.9;tick();click('Talk to Pip');click('Accept mission');click('Ask Pip to mark the patrols');assert.equal(read().scouted,true)
const fixed=read().camp;expand();click('Next camp');assert.notEqual(read().camp,fixed);click('Nearest camp');assert.equal(read().camp,fixed)
assert.equal(restoreVoyage({version:2,at:9,scouted:true,camp:999}).camp,null)
assert.equal(restoreVoyage({version:2,at:11}).orderRead,true)
for(const key of ['a','a','b','c'])action('patrol',{key})
w.x=10;w.z=12;w.y=1;tick();click('Talk to Otto');click('Accept mission');click('02:00');assert.equal(read().at,10);click('04:00');tick();tick();click('Talk to Goldie');click('Accept mission');click('Read Goldie’s log');click('Talk to Goldie');click('Accept mission')
for(const boss of [false,true])action('sunk',{boss})
tick();assert.equal(read().at,13);assert(!read().map);assert.equal(ui.questStart(),null)
assert(!box.children.some(x=>x.textContent==='3'))
action('case-3',{near:true,caseStep:0});assert.equal(read().caseStep,0)
moored=true;tick();ui.padTracker();tick();assert.equal(box.attrs['data-puzzle-pad'],'1')
click('2');assert.equal(read().caseStep,0)
click('3');click('5');click('4');assert(read().map);assert.equal(box.attrs['data-puzzle-pad'],'0')
click('Talk to Grandpa Gill');click('Accept mission');click('Show Gill the chart');click('Talk to Grandpa Gill');click('Accept mission')
click('Cast line');assert.equal(read().step,0)
for(let j=0;j<4;j++)click('Hook right')
click('Cast line');click('Ease line');assert.equal(read().pull,0)
for(const cue of ['Reel in','Ease line','Reel in','Reel in','Ease line','Reel in'])click(cue)
click('Seat 1');assert.equal(read().at,14);click('Seat 2 · blue binding')
click('Talk to Silas Wick');click('Accept mission');action('signal',{station:'cape_ember'});assert.equal(read().at,16);click('Talk to Silas Wick');click('Accept mission')
const sites=settings.layout.FM={LIGHTHOUSES:lights.beacons.map((b,i)=>({id:b.id,x:80*i,z:200,y:2,opts:i?{height:14,base:'apron',sandWalk:{entryY:.035}}:{height:20,climbable:true}}))}
tick();assert.equal(ui.target().name,'Causeway');expand()
click('Change tower');assert.equal(ui.target().name,'Sandbar')
click('Choose a lighthouse');click('IV  Southstar · Southeast point');assert.equal(ui.target().name,'Southstar')
for(const i of [3,1,2,0]){
 const site=sites.LIGHTHOUSES[i]
 w.x=site.x+(i?1.98:2.53);w.z=site.z;w.y=2;tick()
 const missing=()=>assert(!box.children.some(x=>x.textContent==='Remove old bulb'))
 missing()
 w.y=site.y+(i?17.06:21.86)
 for(const flag of ['swim','ride','air']){w[flag]=true;tick();missing();w[flag]=false}
 w.x=site.x;tick();missing();w.x+=i?1.98:2.53;tick()
 click('Remove old bulb');click('Fit new bulb')
 click('Test light');assert.equal(read().kit.work[i],2)
 for(const action of rotate[i])click(action==='left'?'Turn left':'Turn right')
 click('Test light');tick();assert.equal(read().kit.work[i],3)
}
assert.equal(read().at,17);w.x=10;w.z=12;w.y=1;tick()
settings.layout.berths.push({id:'B11',remote:true,ashore:{x:180,z:8,y:3}},{id:'B6',ashore:{x:50,z:7,y:2}})
click('Talk to Silas Wick');click('Accept mission');click('Show Silas the burnt bulbs');assert.equal(read().at,18)
for(let n=18;n<route.length-1;n++){
 const [id]=route[n]
 const target={seal:[182,8,3],lookout:[239.64,-437.9,89.78],steps:[50,7,2],supper:[274.5,187.6,1],dispatch:[274.5,187.6,1],stage:[281.5,178,1]}[id]||[10,12,1]
 ;[w.x,w.z,w.y]=target
 tick()
 if(id==='steps'){
  // The tag sends players to the active cargo contact before they inspect B6.
  assert.equal(ui.questStart().name,'Barnaby')
  assert(!box.children.some(x=>x.textContent==='Accept mission'))
  w.x=39;w.z=20;w.y=1;tick()
  click('Talk to Barnaby');click('Not now')
  barnaby.shelter=true;w.x=30;tick()
  assert.equal(ui.questStart().name,'Dock foreman')
  click('Talk to Dock foreman');click('Accept mission')
  ;[w.x,w.z,w.y]=target;tick()
 }else{click('Talk to '+missionGivers[id][0]);click('Accept mission')}
 if(id==='ribbon'){const [x,z]=settings.layout.CO.t2w(-.42,-146.065);w.x=x;w.z=z;tick()}
 if(ending[id])for(const [text] of ending[id])click(text)
 else if(trail[id])for(const [text] of trail[id])click(text)
 else for(const [,choices,good] of watch.challenge(id)){
  click(choices[(good+1)%choices.length]);click(choices[good])
 }
 assert.equal(read().at,n+1)
}
// Real production cave landmarks are distinct: the actor/puzzle is about
// 17 m from the entrance. The old fixture used identical positions.
who='tallow-cave'
const mouth={id:'cave',x:980,z:330},inner={id:'skull_idol_altar',x:980,z:348.4}
settings.world.footInteract.unshift(mouth,inner)
settings.layout.FM.SKULL={y:1}
const caveAt=route.findIndex(r=>r[0]==='cave')
values.set('pfp.chapterOne.harbor.v1.'+who,JSON.stringify({...freshVoyage(),at:caveAt}))
Object.assign(w,{x:mouth.x,z:mouth.z,y:1});tick()
const tallowPin={x:inner.x+1.94,z:inner.z-1.58,letter:'!',name:'Tallow'}
assert.deepEqual(ui.questStart(),tallowPin)
assert.equal(ui.talk(),false,'no Tallow conversation at cave entrance')
Object.assign(w,{x:tallowPin.x,z:tallowPin.z});tick()
click('Talk to Tallow');click('Accept mission')
assert.equal(ui.leg(),'cave');assert.equal(ui.questStart(),null)
assert.equal(ui.target().x,tallowPin.x);assert.equal(ui.target().z,tallowPin.z)
click('Read the receipt');assert.equal(read().at,caveAt+1)
busy=true;tick();assert(box.hidden)
ui.dispose();assert.equal(ui.target(),null)
console.log('HUD, native bindings, character switch, scene hiding, Red Rook elevation and cleanup passed.')
