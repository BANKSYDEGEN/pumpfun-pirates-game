import {earned as earlier,playScene as oldPlayer} from './powderTrailScenes.js'
import {playScene as player} from './fifthLightScenes.js'
export const films=[
 {id:'bird',stage:19,title:'First flight',speaker:'Pet Store keeper',lines:[
  'One trip to the pilot’s loft and back. Look what our courier pulled out of the eaves.',
  'The other half of the sailcloth. Hold it to the sun. Those holes line up. Show the gunsmith.']},
 {id:'rifle',stage:20,title:'Daylight through canvas',speaker:'Gunsmith',lines:[
  'That sight setting is right. Now look along the display barrel at the cloth. See the thread between those holes?',
  'Three crosses, stitched by hand. The Treasure Trader knows every sailmaker’s mark in port.']},
 {id:'map',stage:21,title:'Three red crosses',speaker:'The pilot’s note',lines:[
  'Kit, if my boat’s late, ask a friend to dig at the X. Two steps east of Mossbeard’s fire.',
  'I buried something there that’ll bring me home. You remember how to call me. Mum.']},
 {id:'brass',stage:22,title:'A silent bell',speaker:'Dock foreman’s log',lines:[
  'One bell, small enough for a boy’s hand. MERCY cut into the rim. No clapper inside.',
  'The empty loop is tied with red kite string. Captain Mossbeard was the last to see Kit.']},
 {id:'vault',stage:23,title:'The east alcove',speaker:'Kit',lines:[
  'I scratched my name there so Mum would know where I’d gone. Over here, by the east wall!',
  'You found her bell. I’ve been trying to work up the nerve to tell her what I did.']},
 {id:'kite',stage:24,title:'Caught on a nail',speaker:'Kit',lines:[
  'That tail used to reach all the way down our stairs. Mum sewed every bow on it.',
  'There, under the last plank. See that flash? Gilly’s got a longer line than mine.']},
 {id:'chime',stage:25,title:'The first note',speaker:'Gilly',lines:[
  'There’s the clapper. Hear that? Little thing nearly shook the nails out of my pier.',
  'Grandpa Gill’s stopped mending his net. Last time he did that, he’d heard a boat in trouble.']},
 {id:'fog',stage:26,title:'The herring boat',speaker:'A deckhand’s log',lines:[
  'At dawn we heard two bells, a gap, then one. The Mercy lay beside the Siren wreck, mast gone.',
  'We turned to help. A Man o’ War ran out her guns. We barely got the nets aboard.']},
 {id:'paper',stage:27,title:'A profitable lie',speaker:'Neon Ned',lines:[
  'Powder for the western forts. Stamped with the very seal the Pilly stole. Lovely.',
  'My buyer paid double to get that scrap of paper to the Commodore before supper.']},
 {id:'wake',stage:28,title:'Empty water',speaker:'Boone',lines:[
  'The watch has a clear route marked between here and the Mercy. Now sail carefully.',
  'Kit’s been polishing that bell on my sleeve. Come to Jetty 3. He’s ready to hand it over.']},
 {id:'mercy',stage:29,title:'A voice aboard',speaker:'Mercy’s pilot',lines:[
  'I was saving the last of our oil when I heard my boy’s bell. We rang back till the rope broke.',
  'There’s Redcoat in the plaza. Tell him we’re all here. I’ll meet you at the Kraken.']},
 {id:'supper',stage:30,title:'The last word',speaker:'Kit',lines:[
  'Mum tapped her cup twice, waited, then tapped it once. The whole tavern went quiet.',
  'I put the bell down. “You can just say goodnight now, Mum. I’m right here.”']}
]
export function earned(s){return earlier(s).concat(films.filter(f=>s.stage>=f.stage))}
export function cue(before,after){
 if(!before||before.cycle!==after.cycle)return null
 const old=earned(before)
 return earned(after).find(f=>!old.includes(f))||null
}
// The call is also written out in the objective and in the subtitles.
export const bellCues={
 chime:[[1.4,false]],fog:[[.75,true],[1.23,true],[2.62,true]],
 mercy:[[.72,false],[1.2,false],[2.59,false],[5.92,true],[6.4,true],[7.79,true]],
 supper:[[1.05,true],[1.53,true],[2.92,true]]
}
export function playScene(host,film,done,toll){
 if(!films.includes(film))return oldPlayer(host,film,done)
 const timers=[];let closed=false
 const close=player(host,film,()=>{closed=true;timers.forEach(id=>clearTimeout(id));done()},drawBell)
 if(toll&&!closed)for(const [at,reply] of bellCues[film.id]||[])timers.push(setTimeout(()=>toll(reply),1000*at))
 return close
}

// Painter's coordinates match the letterbox. One deterministic frame at a time.
function inks(g){
 function fill(c){g.fillStyle=c}
 function box(x,y,w,h,c){fill(c);g.fillRect(x,y,w,h)}
 function path(p,c,n=0){
  g.beginPath();g.moveTo(p[0],p[1])
  for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
  if(n){g.strokeStyle=c;g.lineWidth=n;g.stroke()}else{g.closePath();fill(c);g.fill()}
 }
 function oval(x,y,w,h,c,a=0){g.beginPath();g.ellipse(x,y,w,h,a,0,2*Math.PI);fill(c);g.fill()}
 function grad(y,h,...cs){let d=g.createLinearGradient(0,y,0,y+h);cs.forEach((c,i)=>d.addColorStop(i/(cs.length-1),c));return d}
 function glow(x,y,r,c){
  const d=g.createRadialGradient(x,y,0,x,y,r);d.addColorStop(0,c);d.addColorStop(1,c.slice(0,7)+'00');box(x-r,y-r,r*2,r*2,d)
 }
 function text(s,x,y,size,c,face='Georgia'){g.font='bold '+size+'px '+face;fill(c);g.fillText(s,x,y)}
 function at(x,y,z,angle,draw){g.save();g.translate(x,y);g.scale(z,z);g.rotate(angle);draw();g.restore()}
 function rand(i){const a=Math.sin(i*574.8+.3)*28974;return a-Math.floor(a)}
 return {fill,box,path,oval,grad,glow,text,at,rand}
}
export function drawChart(g,time){
 const {box,path,oval,grad,text,at,rand,glow}=inks(g)
 const ink='#563e2d',rust='#a03325',faint='#84572d70',t=Math.min(1,time/9)
 g.save();box(0,0,900,346,grad(0,346,'#9e7043','#e3c18a','#c09664'))
 glow(506,133,522,'#ffedbfe8')
 for(let i=0;i<500;i++)oval(rand(i)*900,rand(300+i)*346,rand(i+7)*4+1,.8,'#65381214')
 for(let i=0;i<3;i++)g.strokeStyle=i===1?ink:faint,g.lineWidth=i===1?2:1,g.strokeRect(13+i*5,13+i*5,874-10*i,320-10*i)
 for(let j=0;j<3;j++)for(let i=0;i<13;i++){
  let x=360+i*37,y=40+rand(24*j+i)*60+26*j
  path([x-15,y,x,y-25,x+18,y],faint,1.2)
  for(let n=0;n<5;n++)path([x+n*3,y-24+n*5,x-4+n*3,y-13+n*5],faint,1)
 }
 text('Mossbeard’s',49,91,43,ink);text('OUTPOST',51,126,27,rust)
 text('Two steps east',49,185,25,ink);text('of the fire.',49,216,25,ink)
 path([50,148,288,148],faint,2)
 for(let i=0;i<3;i++)at(69+42*i,278,1,0,()=>{
  path([-10,-9,10,9],rust,5);path([10,-9,-10,9],rust,5)
 })
 const fire=428
 for(let i=0;i<8;i++)oval(fire+32*Math.cos(i*.79),215+12*Math.sin(i*.79),9,6,ink)
 path([410,211,404,178,422,186,432,145,453,189,451,214],rust)
 path([421,211,433,177,442,211],'#f4d483')
 path([642,238,664,149,777,149,812,238,642,238],ink,3)
 path([664,151,704,239,636,239],ink)
 path([657,226,666,184,682,226],'#e9c288')
 for(let i=0;i<8;i++)path([674+i*14,155,707+i*14,235],faint,1)
 for(let i=0;i<6;i++)if(i/9<t)oval(477+i*13,216-4*Math.sin(i*.9),4,3,rust)
 const k=Math.min(1,Math.max(0,(t-.58)*5))
 if(k>0)at(582,214,k,-.08,()=>{
  for(let d of [-1,1])path([-24,-26*d,24,26*d],rust,11)
 })
 at(824,73,1,0,()=>{
  text('N',-8,-20,20,ink);path([0,-14,12,27,0,19,-12,27],ink)
  path([0,-11,0,17,9,23],'#ecd296')
 })
 for(let j=0;j<3;j++){
  const a=[];for(let x=345;x<862;x+=9)a.push(x,288+8*Math.sin(x*.045+j*.5)+j*10)
  path(a,faint,1)
 }
 g.restore()
}
export function drawBell(g,id,time){
 if(id==='map')return drawChart(g,time)
 const {box,path,oval,grad,glow,text,at,rand}=inks(g)
 const t=time,T=Math.min(1,t/11),{sin,cos}=Math,ink='#091925',dark='#112939',gold='#efaf53',cream='#ffedbe',rust='#b6442e'
 const warm=['bird','rifle','brass','paper','mercy','supper'].includes(id),inside=['rifle','brass','paper','supper'].includes(id)
 const fog=id==='fog',vault=id==='vault',supper=id==='supper',night=id==='chime'||id==='wake'
 g.save();g.lineJoin='round';g.lineCap='round'
 const sky=warm?['#2f4854','#d97847','#ffdc91']:night?['#102039','#2d5669','#83c6ba']:['#193748','#50838d','#ead6ad']
 box(0,0,900,346,grad(0,225,...sky))
 const sun=id==='bird'?592:665
 glow(sun,137,225,warm?'#ffbf67d9':'#ecf6db86')
 oval(sun,137,46,46,warm?'#fff1bc':'#dbf1d7')
 for(let i=0;i<42;i++){
  const x=(rand(i)*1190+t*2.5)%1190-90,y=rand(i+100)*139+25
  oval(x,y,28+rand(i+3)*100,rand(i+7)*4+1,'#f8d8ac26')
 }
 for(let j=0;j<3;j++){
  let a=[-30,237]
  for(let x=-30;x<=935;x+=12)a.push(x,180+j*17-(sin(x*.012+j*.7)*32+45)*(.6+rand(x+j)*.3)+sin(x*.03)*8)
  path([...a,935,237],['#274b5e42','#1f485767','#153844a6'][j])
 }
 if(id==='wake'||id==='mercy'||id==='bird'){
  for(let x of [85,210,806,835]){
   let y=137+sin(x)*24
   path([x-13,213,x-6,y,x+6,y,x+13,213],dark)
   box(x-10,y-7,20,5,ink);box(x-6,y-16,12,9,cream)
   path([x-13,y-16,x,y-30,x+13,y-16],dark)
   glow(x,y-12,44+4*sin(t*2+x),'#ffe18bbc')
  }
 }
 box(0,206,900,140,grad(206,140,warm?'#b8774d':'#56868b','#1a4550',ink))
 for(let i=0;i<385;i++){
  let d=rand(i+5)**2,x=(rand(i+987)*960+6*sin(t*1.1+i))%960,y=207+d*140
  box(x,y,rand(i+56)*(9+43*d),.6+1.9*d,Math.abs(x-sun)<28+rand(i)*106?'#ffedb893':'#8ec2c23c')
 }
 function boat(x,y,z,broken=false){
  at(x,y+2*sin(t*1.3+x),z,.017*sin(t+x),()=>{
   for(const [k,h] of [[-73,129],[0,170],[73,112]]){
    const m=broken?h*.27:h
    path([k,0,k,-m],ink,5);path([k-63,-8,k,-m+8,k+69,-5],ink,1.4)
    if(!broken){
     for(let j=0;j<3;j++){
      let w=22+j*10,v=-m+19+(m-34)*j/3,r=(m-38)/3
      path([k-w-7,v,k+w+5,v-3],ink,4)
      path([k-w,v,k+w,v-2,k+w+10,v+r*.5,k+w-1,v+r,k,v+r-4,k-w-5,v+r+1,k-w+2,v+r*.52],j===1&&fog?'#622e32':warm?'#f4c58a':'#182b39')
      path([k-w+2,v,k-w+10,v+r*.65,k+w-1,v+r],ink+'4c')
     }
     path([k,-m,k-28,-m+sin(t*3+k)*3,k-21,-m+7,k-36,-m+14,k,-m+11],rust)
    }
   }
   path([-143,-35,-77,-26,-63,-16,73,-18,106,-32,150,-36,112,3,-117,3],ink)
   path([-140,-30,-88,-18,66,-12,133,-27],gold,2.5)
   for(let i=0;i<12;i++)box(-108+i*18,-10,6,5,broken?gold:'#9b7048')
   if(broken){path([-94,-39,84,-54],ink,7);glow(36,-34,42,'#ffad56f0');box(33,-40,7,9,cream)}
   oval(0,8,141,5,'#83abae63')
  })
 }
 if(fog||id==='mercy'||id==='wake'){
  if(fog)boat(210+t*5,227,1.14)
  if(id==='mercy')boat(328+t*8,246,1.27)
  if(!night)boat(714-t*4,240,.92,true)
  if(night)for(let i=0;i<3;i++)boat(190-i*115-15*t,218+i*5,.31+i*.11)
  for(let i=0;i<29;i++)oval((rand(i)*1320-t*9+1320)%1320-178,178+rand(i+18)*108,200,rand(i)*10+3,fog?'#cbdfd735':'#fad6ad13')
 }
 function bird(x,y,s){
  at(x,y,s,.07*sin(2*t),()=>{
   path([-12,15,-115,77,-58,60,-71,78,18,25],'#11565a')
   path([-34,27,-118,70,-26,47],'#308e80')
   oval(0,0,61,38,'#348d67',-.44)
   oval(19,2,35,28,'#d6b24a',-.55)
   oval(38,-27,33,32,'#50ac70')
   oval(48,-32,22,19,'#f9dfa3')
   path([61,-44,83,-39,94,-24,89,-10,79,-20,62,-16],ink)
   oval(50,-36,6,6,ink);oval(52,-38,2,2,cream)
   path([81,-16,88,13],ink,2)
   path([64,6,110,9,115,36,66,34],cream);path([64,6,88,26,110,9],rust,2)
   at(-7,-4,1,.55*sin(t*5),()=>{
    for(let i=0;i<9;i++){
     const a=-.95+i*.15
     oval(-41-25*cos(a),-35+38*sin(a),75-i*4,9,['#113b4c','#186371','#2b9186'][Math.floor(i/3)],.63-i*.09)
    }
    oval(-32,-16,46,21,'#308259',.35)
   })
  })
 }
 if(id==='bird')bird(215+T*434,161+sin(t*1.5)*11,1.12+T*.14)
 if(id==='wake')bird(618-25*t,122+6*sin(t),.56)
 if(vault){
  for(let j=0;j<2;j++)for(let i=0;i<4;i++){
   let w=36+i*14,x=j?560+i*101:305-i*113
   box(x-w/2,0,w,300,grad(0,290,'#152933','#06202c'))
   box(x-w/2,0,6,272,'#b7925d64');box(x-w/2-14,215-i*5,w+28,13,'#10222b')
   box(x-w/2-7,232-i*5,w+14,56,ink)
  }
  for(let i=0;i<10;i++){
   let y=212+i*i*1.5,w=81+i*41
   box(450-w,y,2*w,5+i*4,i%2?dark:ink)
   box(450-w,y,2*w,2,i%2?gold:'#60807b')
  }
  path([0,0,900,0,900,46,520,74,473,54,410,73,0,54],ink)
  for(let i=0;i<19;i++)path([i*50,24,i*50+16,91+rand(i)*86,i*50+11,24],'#102d2c')
  glow(452,142,127,'#ffc76bb5')
  oval(475,164,10,11,ink);path([459,210,464,177,475,170,488,176,500,154,504,158,487,189,490,211],ink)
 }
 if(id==='kite'||id==='chime'){
  for(let j=0;j<9;j++){
   let x=65*j-40,y=305-j*9
   path([x,y,x+85,y-11,x+125,y+13,x+27,y+28],'#5d3e2c')
   path([x+27,y+28,x+125,y+13,x+125,y+20,x+27,y+36],ink)
  }
  for(const [x,y] of [[79,236],[345,171],[561,168]]){
   box(x,y,22,180,ink);oval(x+11,y,11,5,gold)
   for(let i=0;i<5;i++)box(x-2,y+13+i*4,26,2,'#987552')
  }
  if(id==='kite')at(343,129,1.05,.09*sin(t),()=>{
   path([0,-100,74,-26,0,87,-74,-26],rust)
   path([0,-100,74,-26,0,-26,0,87,-74,-26,0,-26],cream)
   path([0,-100,0,87],ink,3);path([-74,-26,74,-26],ink,3)
   const a=[]
   for(let i=0;i<90;i++){const x=i*3.6,y=87+i*1.15+16*sin(i*.08+t);a.push(x,y);if(i%12===0)path([x-11,y-8,x+12,y+7,x+12,y-8,x-11,y+8],rust)}
   path(a,rust,3)
  })
 }
 if(inside){
  box(0,0,900,346,'#0d1520bb')
  for(let j=0;j<9;j++){
   const x=10+j*116
   box(x,0,19,230,ink)
   glow(x+41,121,100,'#ff964b66')
   box(x+38,91,8,47,'#ffce8277')
  }
  box(0,232,900,116,grad(232,116,'#c27a3b','#522b20','#1b1820'))
  for(let i=0;i<85;i++)box(rand(i)*900,232+114*rand(i+34),rand(63+i)*122,1.2,'#190d1b55')
  for(let i=0;i<5;i++)path([i*177,232,i*207-40,346],ink,3)
  for(let x of [117,776]){
   const y=118+6*sin(x+t)
   path([x,0,x,y],ink,4);glow(x,y,156,'#fd9a38ce')
   box(x-27,y-12,54,78,ink);box(x-20,y-4,40,63,grad(y,60,gold,cream))
   path([x-38,y-12,x,y-47,x+38,y-12],dark)
   path([x-20,y-3,x+20,y+59],ink,3);path([x+20,y-3,x-20,y+59],ink,3)
   glow(x,y+18,58,'#ffcc625e')
  }
  if(id==='paper'||id==='rifle')at(453,167,1,-.08+.04*T,()=>{
   box(-211,-108,422,235,'#150d16a8')
   box(-218,-116,422,235,grad(-116,235,'#b97e48','#f5d29a','#cf9452'))
   if(id==='paper'){
    text('WESTERN FORTS',-175,-59,29,ink)
    text('Three wagons of powder',-175,-19,21,'#533626')
    for(let j=0;j<5;j++)box(-175,j*17,135+rand(j)*75,2,'#6d453199')
    at(117,48,.85+.13*T,0,()=>{
     for(let i=0;i<24;i++)oval(41*cos(i*.262),41*sin(i*.262),9,11,'#7a2520')
     oval(0,0,44,44,rust);path([-31,-9,-14,-4,-3,9,14,-12,32,-16],gold,5);path([-18,-17,-13,4],rust,6)
    })
   }else{
    for(let j=0;j<3;j++){
     const x=-108+j*102
     oval(x,-18,19,18,ink);glow(x,-18,38,'#fff4bd9c');oval(x,-18,9,9,cream)
     path([x-12,-79,x+13,-51],rust,6);path([x+13,-79,x-12,-51],rust,6)
    }
    path([-412,151,-180,50,352,50,341,79,-96,88,-278,168],'#49251c')
    path([-171,32,381,33,381,57,-171,58],'#142735')
    box(-171,35,550,4,'#dac08e');box(307,26,8,50,gold);box(-77,20,8,51,gold)
    path([-180,49,-130,49,-129,28,-165,8,-179,19],dark)
   }
  })
 }
 if(id==='brass'||id==='chime'||supper){
  const x=supper?459:id==='chime'?611:450,y=supper?126:96
  if(supper)for(let i of [-1,1]){
   at(455+i*204,239-9*sin(t*1.8+i),1,i*.12,()=>{
    oval(39,0,45,43,ink);oval(39,0,31,30,'#a55c2f')
    box(-55,-53,105,123,grad(-53,123,'#5e3828','#ba7034','#48231d'))
    for(let i of [-48,47])box(-56,i,110,12,gold)
    oval(-1,-51,55,12,cream);oval(-1,-51,44,8,'#663726')
   })
  }
  const a=id==='brass' ? .09:.28*sin(t*2.7)*(.6+.4*cos(t*.54))
  if(inside)oval(x,284,136,15,'#100c15a1')
  at(x,y,supper?.84:1,a,()=>{
   path([-7,-106,0,-22,28,-55],rust,9);oval(0,-10,24,27,gold);oval(0,-10,13,16,dark)
   let metal=g.createLinearGradient(-116,0,116,0)
   ;['#643417','#b46c26','#ffdf88','#f0af45','#80441e','#ffd379'].forEach((c,i)=>metal.addColorStop(i*.2,c))
   path([-114,139,-84,106,-70,36,-51,11,-23,0,26,0,54,13,71,40,86,107,114,139],metal)
   for(let h of [31,40,104,113])box(-64-h*.12,h,128+h*.24,3,'#7a401c')
   text('MERCY',-57,85,30,'#643514')
   oval(0,138,115,28,metal);oval(0,141,103,19,'#39211d')
   if(id!=='brass')at(0,130,1,-a*1.9,()=>{
    box(-7,0,14,42,'#a76926');oval(0,44,17,17,gold);oval(-4,38,6,5,cream)
   })
  })
  glow(x-53,y+47,72,'#fff1a951')
 }
 for(let i=0;i<50;i++){
  const x=rand(i)*900,y=(rand(i+12)*346+346-5*t)%346
  oval(x,y,rand(i+7)*1.8+.3,1.2,'#ffe9a961')
 }
 const edge=g.createRadialGradient(450,158,147,450,158,485)
 edge.addColorStop(0,'#020c1a00');edge.addColorStop(1,'#000916a8')
 box(0,0,900,346,edge);g.restore()
}
