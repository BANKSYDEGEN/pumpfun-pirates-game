import {earned as oldEarned,drawShot,playScene as player} from './fifthLightScenes.js'

export const films=[
 {id:'post',stage:9,title:'Through the reef',speaker:'Dock foreman',lines:[
  'Four true lamps and a boat full of letters. You gave us back a fair passage, Captain.',
  'This one’s for the harbor watch. The wreckers took a mold of our seal before you put out their light.']},
 {id:'sand',stage:11,title:'A second signature',speaker:'Fight Master',lines:[
  'There’s the delivery stub. Three wagons of powder, all signed for by Goldie.',
  'Funny thing. She was up on Cannon Hill watching your raid when the driver signed her name down here.']},
 {id:'anchor',stage:13,title:'The first mark',speaker:'Pip',lines:[
  'The castle’s asking for the old countersign. Blue sends an anchor. I haven’t flown that flag in years.',
  'A gull in wax is easy to copy. Getting three lookouts to vouch for you is another matter.']},
 {id:'water',stage:14,title:'Two torn halves',speaker:'The courier’s orders',lines:[
  '“Bring the wagons to Thornwatch. Show the harbor seal and demand they open the magazine.”',
  '“When the doors swing wide, the Pilly escort will take the fort.” The Red Rook stands just beyond the tunnel.']},
 {id:'moon',stage:15,title:'Three voices',speaker:'Sable',lines:[
  'An anchor from Blue, a star from Red. Here’s our answer from Yellow. A crescent moon.',
  'The watch will know you now. But that stolen key could still open the doors before you reach them.']},
 {id:'key',stage:16,title:'The narrow way',speaker:'Tallow',lines:[
  'Hear those wheels? They’ll reach the bend before long. I took the key right off the escort captain’s belt.',
  'Dropped it at the fork when they came after me. Good thing you found it. Now we can cut them off.']},
 {id:'clear',stage:18,title:'The green flag',speaker:'Warden Vale',lines:[
  'The doors held. Every wagon accounted for. That green flag tells the watch they can stand down.',
  'Look, Captain. Three flags answering across the hills. Tonight the mail goes out on time.']}
]
export function earned(s){
 return oldEarned(s).concat(films.filter(f=>s.stage>f.stage||s.stage===f.stage&&(f.stage!==9||s.accepted)))
}
export function cue(before,after){
 if(!before||before.cycle!==after.cycle)return null
 const old=earned(before)
 return earned(after).find(f=>!old.includes(f))||null
}
export function playScene(host,film,done){
 return player(host,film,done,films.includes(film)?drawTrail:drawShot)
}

// Painted silhouettes at multiple depths. All cue times share the Chapter One player.
export function drawTrail(g,id,time){
 const t=Math.max(0,Math.min(time/11,1)),tau=Math.PI*2,{sin,cos}=Math
 const ease=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)}
 const rnd=i=>{const q=sin(i*567.9+.61)*9352.3;return q-Math.floor(q)}
 const red='#dc5137',blue='#3688b3',gold='#f6bb49',pale='#ffe1a3',coal='#0a1b27',oak='#784935'
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
 function line(p,c,w=0){
  g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
  if(w){g.strokeStyle=c;g.lineWidth=w;g.stroke()}else{g.closePath();g.fillStyle=c;g.fill()}
 }
 function dot(x,y,r,c){g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill()}
 function shade(h,...colors){const a=g.createLinearGradient(0,0,0,h);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a}
 function light(x,y,r,c='#ffbd65aa'){const a=g.createRadialGradient(x,y,0,x,y,r);a.addColorStop(0,c);a.addColorStop(1,'#ef993500');dot(x,y,r,a)}
 function local(x,y,k,fn,angle=0){g.save();g.translate(x,y);g.scale(k,k);g.rotate(angle);fn();g.restore()}
 function flag(x,y,k,c){
  local(x,y,k,()=>{
   rect(-2,-4,4,91,coal);dot(0,-4,4,pale)
   const pts=[]
   for(let i=0;i<=28;i++){
    const u=i<=14?i:28-i,dy=sin(time*3-u*.48+x)*u*.33
    pts.push(u*5,(i<=14?0:36)+dy)
   }
   line(pts,c);line(pts.slice(0,30),'#ffe3b688',1.7)
   if(c===blue){
    dot(31,8,4,pale);dot(31,8,1.65,c);line([31,10,31,28],pale,3);line([24,15,38,15],pale,3)
    line([20,20,24,26,31,29,38,26,42,20],pale,3)
   }else if(c===red){
    const star=[]
    for(let j=0;j<10;j++){const r=j%2?5:13;star.push(31+sin(j*tau/10)*r,18-cos(j*tau/10)*r)}
    line(star,pale)
   }else if(c===gold){dot(31,18,13,coal);dot(37,14,11,c)}
   else{line([19,17,30,6,41,17,30,28],pale);dot(30,17,5,coal)}
  })
 }
 function hills(day){
  rect(0,0,900,346,day?shade(272,'#315672','#e19366','#ffe4a4'):shade(290,'#081a30','#1b4659','#bc8770'))
  for(let i=0;i<110;i++)dot(rnd(i)*900,rnd(i+3)*190,.35+rnd(8*i)*.9,day?'#ffdc9d33':'#d1edff99')
  const x=day?644:442
  light(x,100,155,day?'#ffcb6aee':'#81c5c999');dot(x,100,39,day?'#ffe0a2':'#ffedcd')
  for(let j=0;j<3;j++){
   const pts=[-5,360]
   for(let a=-5;a<=916;a+=18)pts.push(a,172+j*46-32*sin(.014*a+2*j+t*.3)-25*sin(a*.036+j*.7+t*.09)-17*rnd(7*j+a))
   line([...pts,916,360],['#38596a','#224251','#102a36'][j])
  }
  for(let i=0;i<52;i++){
   const x=18*i-5,y=251+23*sin(i*.23)+rnd(i)*22
   line([x-19,340,x,y-18,x+15,340],coal)
  }
 }
 function rook(x,y,k,c){
  local(x,y,k,()=>{
   for(let i=0;i<17;i++){
    const a=i*1.95
    dot(cos(a)*78,30+sin(a)*43,25+19*rnd(i),i%3===0?'#183d3a':'#102f32')
   }
   line([-20,25,20,25,37,370,-29,370],'#112029')
   for(let i=0;i<12;i++){
    const y=96+i*16;rect(-32+16*sin(i*.61),y,65,6,'#4a3834')
    line([-30,y,32,y+6],'#9d694c',1.4)
   }
   line([-68,78,-4,144,65,78],coal,9)
   rect(-57,14,111,66,'#513b36')
   for(let i=0;i<13;i++)rect(-56+8.5*i,16,1.5,60,'#29292b')
   line([-76,23,-10,-25,70,18,62,24,-73,29],coal)
   line([-75,22,-10,-25,71,18],'#c58a57',3)
   for(const a of [-39,-4,29]){
    rect(a,36,16,24,'#ffbd65');rect(a+7,36,2,24,oak);light(a+8,48,26)
   }
   rect(-85,75,170,11,coal);rect(-85,74,170,3,'#af8359')
   for(let n=-4;n<=4;n++)rect(n*20-2,54,4,22,coal)
   rect(-82,53,164,3,coal);flag(50,-61,.96,c)
  })
 }
 function note(x,y,k,title,mark){
  local(x,y,k,()=>{
   rect(-136,-96,294,219,'#09121b88');rect(-146,-104,295,220,shade(116,'#f8da9c','#be864d'))
   g.strokeStyle='#936039';g.lineWidth=1.5;g.strokeRect(-135,-93,273,197)
   g.textAlign='center';g.font='bold 19px Georgia';g.fillStyle='#4f3024';g.fillText(title,0,-55)
   for(let i=0;i<5;i++)rect(-104,-32+i*12,127+rnd(i)*79,2,'#9d663b')
   g.fillStyle='#633622';g.font='italic 21px Georgia';g.fillText(mark,-28,74)
   dot(93,67,32,'#8b2820');dot(93,67,24,'#b4442d');line([74,60,80,61],pale,3);line([86,64,93,71,100,61,111,58],pale,3)
  },-.094+sin(t*3)*.021)
 }
 function wagon(x,y,k){
  local(x,y,k,()=>{
   for(const a of [-57,-21,15,51]){
    rect(a,-70,33,52,'#8d5032')
    for(let i=0;i<3;i++)rect(a,-65+i*17,32,4,'#302c2b')
   }
   rect(-75,-39,160,30,'#523028');rect(-79,-41,167,5,'#af7547')
   line([74,-14,164,-24],coal,6)
   for(const a of [-42,54])local(a,0,1,()=>{
    dot(0,0,24,'#211f24');dot(0,0,18,'#805038')
    for(let n=0;n<10;n++)line([0,0,18*sin(n*.628),18*cos(n*.628)],coal,3)
    dot(0,0,5,'#be824c')
   },time*1.32)
  })
 }
 function fort(){
  rect(402,174,421,159,'#4a3940');rect(391,161,443,17,'#9b7557')
  for(let i=0;i<12;i++)rect(396+i*37,141,23,34,'#654e4d')
  for(let j=0;j<7;j++)for(let a=0;a<9;a++)rect(403+45*a+20*(j%2),179+j*20,44,19,['#62494a','#503d40','#70534b'][(a*7+j)%3])
  dot(560,241,66,'#aa805c');rect(494,241,132,89,'#aa805c')
  dot(560,241,54,coal);rect(506,241,108,94,coal)
  for(let a=-5;a<=5;a++)rect(556+9*a,240-Math.sqrt(2401-81*a*a),8,144,'#693c2b')
  rect(559,190,3,140,coal)
  for(const y of [238,288])rect(511,y,98,7,'#241f20')
  for(const x of [461,655]){light(x,236,65);rect(x-6,224,12,20,pale)}
  for(let i=0;i<13;i++)rect(704,174+i*11,56+12*i,10,'#8f6651')
  flag(700,152-111*ease(t*2.3),1.35,'#23976c')
 }
 g.save();g.lineJoin='round'
 const r=4*sin(time*1.3)
 if(id==='post'){
  drawShot(g,'colors',time)
  note(-218+410*ease(t*2.1),170+r,.98,'HARBOR WATCH','Seal copied')
 }else if(id==='sand'){
  hills(true)
  for(let i=0;i<13;i++){
   const x=i*77-33*t,y=86+41*cos(i*.48)
   rect(x,y,77,249,'#513438');rect(x,y,77,9,'#b77b4d');dot(x+37,y+56,24,coal);rect(x+13,y+56,48,138,coal)
  }
  rect(0,242,900,135,'#b17646')
  for(let i=0;i<210;i++)rect(rnd(i)*900,244+rnd(i*3)*102,1+7*rnd(i+1),1.4,'#633e3077')
  wagon(440+t*387,266+sin(time*9),1.15)
  note(230,464-300*ease(t*3.8),1.08,'CANNON HILL','Three wagons')
 }else if(id==='anchor'||id==='moon'){
  hills(false)
  if(id==='anchor'){
   for(let i=0;i<4;i++){rect(i*60,217,40,124,'#14222f');rect(0,241,238,104,'#14222f')}
   flag(147,117,1.28,'#1c2025')
   rook(639-61*t,108,1.35,blue)
  }else{
   rook(154,141,.87,blue);rook(446,112,1.12,red);rook(742,88,1.18,gold)
   for(let i=0;i<3;i++)light([195,497,799][i],[104,62,38][i],70*ease((t-i*.24)*7),'#ffe98dbb')
  }
 }else if(id==='water'||id==='key'){
  const falls=id==='water'
  rect(0,0,900,346,shade(346,'#335266','#a5d6cb','#175069'))
  if(falls){
   for(let i=0;i<147;i++){
    const y=(rnd(i)*420+time*(127+114*rnd(i+19)))%420-130
    rect(89+rnd(i*5)*469,y,1+rnd(i)*12,29+rnd(i*17)*165,'#d5ffff48')
   }
   for(let i=0;i<48;i++)dot(60+rnd(i)*536,274+8*sin(i+time),20+rnd(i*3)*23,'#dfffff23')
  }else{
   hills(true);rect(0,248,900,98,'#836549');wagon(-65+520*t,228,1);wagon(-283+520*t,229,1)
  }
  for(let j=0;j<3;j++){
   const e=35*j+12*t
   const pts=[0,355,0,0,910,0,910,355]
   for(let i=0;i<=20;i++){
    const a=i*Math.PI/20
    pts.push(331+(214+e+32*rnd(i))*cos(a),350-(250+e+rnd(i+26)*52)*sin(a))
   }
   line(pts,['#334657','#1b303d','#0a1925'][j])
  }
  rect(0,288,900,70,falls?'#091722':'#201f24')
  if(falls)for(let i=0;i<44;i++)rect(150+rnd(i)*309,288+rnd(i+4)*59,14+sin(i+time)*12,1.3,'#7bb7bc88')
  if(falls)note(692-26*t,180+r,1,'THORNWATCH','Open the gate')
  else local(684,172+r,1.27,()=>{
   light(0,-30,144);dot(0,-44,35,'#e2ac52');dot(0,-44,21,coal)
   rect(-8,-14,16,104,'#e5ba65');rect(0,54,39,12,'#d89b42');rect(0,77,30,14,'#d89b42')
   rect(-6,-10,3,96,'#ffe1a4')
  },.58-t*.28)
 }else{
  hills(true)
  for(const [i,c] of [blue,red,gold].entries())rook(60+i*133,184-i*21,.47,c)
  fort();rect(0,327,900,19,'#142026')
  for(let i=0;i<3;i++)wagon(57+i*152,312,.68)
 }
 for(let i=0;i<20;i++)dot((rnd(i)*900+time*(4+i))%906,306-rnd(i+9)*140+12*sin(i+time),.7+rnd(i), '#ffdf9970')
 g.restore()
}
