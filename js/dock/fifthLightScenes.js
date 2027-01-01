// Small, self-contained animated cutscenes. No old film ranges or preloaded videos.
// Each cue is unlocked by a confirmed transaction and can be replayed in the log.
export const scenes=[
 {id:'mist',stage:0,title:'A light in the fog',speaker:'Cap’n Redcoat',
  lines:['The mail boat knew these waters. Last night her crew followed a light straight onto the reef.',
         'They made it ashore. Get fitted out, then find out who was holding that lantern.']},
 {id:'colors',stage:4,title:'On the waterfront',speaker:'Boone',
  lines:['There. A ship you’d know in a hundred sails.','See that warm window by the quay? The survivors are at the Gilded Kraken. Ask the bartender for work.']},
 {id:'rum',stage:5,title:'The captain’s account',speaker:'Mail boat captain',
  lines:['I called for a signal. Only one lamp answered, low over the rocks. By then my keel was gone.',
         'Find Silas Wick at the signal station outside the east side of the Blacksmith, off Doubloon Trail. Ask him why the other towers stayed quiet.']},
 {id:'four',stage:6,title:'One too many',speaker:'Silas Wick',
  lines:['Causeway. Sandbar. Crimson. Southstar. Four keepers reporting, all accounted for.',
         'Wait. That’s a fifth flash, beyond the reef. We’ve no tower out there. Tell Otto to ready your ship.']},
 {id:'bill',stage:8,title:'The hidden waybill',speaker:'Neon Ned',
  lines:['Under the straw, a lens wrapped in a shipping order. Same glass they use in the towers.',
         '“Deliver to the fort on Pilly Island.” Take this to Goldie on Cannon Hill. She can see the fort from there.']},
 {id:'home',stage:9,title:'Safe passage',speaker:'Goldie',
  lines:['Four guards down. My crew got inside and put the false light out.',
         'Look there. The next mail boat is through the reef. Four lamps, four answers. Welcome home, Captain.']}
]
export function earned(s){return scenes.filter(c=>c.stage<s.stage||c.stage===s.stage&&(s.stage>0||s.accepted))}
export function cue(before,after){
 if(!before||before.cycle!==after.cycle)return null
 return earned(after).find(c=>!earned(before).includes(c))||null
}

// Artwork in a 900 × 346 frame. Movement is time based and the sky, waves,
// ship, signal mirrors, rain and foreground have independent depths.
export function drawShot(g,id,time){
 const t=Math.min(1,time/11),pi=Math.PI, sin=Math.sin,cos=Math.cos
 const mist=id==='mist',warm=id==='colors'||id==='home',fort=id==='bill'||id==='home',home=id==='home'
 const rand=i=>{const v=sin(i*337.7+7.43)*41357.439;return v-Math.floor(v)}
 const fill=c=>g.fillStyle=c
 const rect=(x,y,w,h,c)=>{fill(c);g.fillRect(x,y,w,h)}
 function disc(x,y,r,c){fill(c);g.beginPath();g.arc(x,y,r,0,pi*2);g.fill()}
 function path(pts,c,stroke=0){
  g.beginPath();for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1])
  if(stroke){g.lineWidth=stroke;g.strokeStyle=c;g.stroke()}else{fill(c);g.closePath();g.fill()}
 }
 function wash(a,b,c,d,s){const q=g.createLinearGradient(a,b,c,d);s.forEach((v,i)=>q.addColorStop(i/(s.length-1),v));return q}
 function bloom(x,y,r,c){const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,c);q.addColorStop(1,'#ffc46500');disc(x,y,r,q)}
 function gleam(x,y,v=1,red=false){
  const c=red?'#ff784a':'#ffdfa2'
  g.save();g.globalAlpha=v;bloom(x,y,58,c);disc(x,y,6,'#fff7c4')
  path([x-38,y,x+38,y],c,1.2)
  for(let j=0;j<21;j++)rect(x+sin(j+time*1.8)*(2+j*.68)-j*.5,240+j*3,j+1,1.6,c+'b8')
  g.restore()
 }
 function tower(x,y,k,on,phase){
  g.save();g.translate(x,y);g.scale(k,k)
  path([-21,0,-11,-98,11,-98,21,0],'#12293a')
  path([-20,0,-10,-98,0,-98,-3,0],'#667373')
  for(const h of [26,61])path([-20+h*.09,-h,19-h*.09,-h,17-h*.09,-h-15,-18+h*.09,-h-15],'#7f4139')
  rect(-17,-101,34,5,'#081d2c');rect(-10,-119,20,18,'#182534')
  path([-15,-119,0,-132,15,-119],'#10222b');rect(-1,-141,2,15,'#172934')
  for(let j=-14;j<=14;j+=7)rect(j,-109,1.4,10,'#132536')
  rect(-15,-109,30,1.2,'#172532')
  if(on){
   const len=cos(time*1.6+phase)*178
   if(Math.abs(len)>1)path([0,-112,len,-139,len,-83,0,-108],wash(0,0,len,0,['#ffe6a993','#fff0ca00']))
   rect(-7,-116,14,11,'#fff2a3')
  }
  g.restore();if(on)gleam(x,y-110*k,.8+.19*cos(time*3+phase))
 }
 function ship(x,y,k,angle){
  g.save();g.translate(x,y);g.rotate(angle);g.scale(k,k)
  const ink='#091d2b',line='#442d2b'
  path([-107,-24,-54,-18,61,-15,109,-25,81,-1,42,6,-81,6,-99,-4],ink)
  path([-101,-17,-22,-11,60,-11,97,-18], '#d09351',2.8)
  for(let j=-78;j<70;j+=15)rect(j,-9,6,4,j<0?'#ffcd78':'#926342')
  rect(-95,-37,42,15,ink);rect(-100,-39,53,3,line)
  for(let j=-90;j<-56;j+=9)rect(j,-34,6,8,'#efb65c')
  path([77,-18,143,-49],line,3)
  for(const [u,h,w] of [[-56,113,63],[12,156,82],[72,91,45]]){
   rect(u-2,-h,4,h-17,ink)
   path([u-46,-18,u,-h+8,u+41,-19],ink,1)
   for(let j=0;j<2;j++){
    const top=-h+22+j*(h-47)*.5,span=w*(j?.53:.42),v=(h-52)/2,dr=sin(time*1.5+u)*3
    path([u-span-6,top,u+span+5,top],ink,3)
    g.beginPath();g.moveTo(u-span,top);g.lineTo(u+span,top)
    g.quadraticCurveTo(u+span+13,top+v*.6,u+span-3,top+v)
    g.quadraticCurveTo(u+dr,top+v+7,u-span-6,top+v-1)
    g.quadraticCurveTo(u-span+10,top+v*.55,u-span,top)
    fill(wash(u-span,0,u+span,0,warm?['#734336','#d6a567','#fff1bd']:['#26404b','#76898a','#dfcba5']));g.fill()
    for(let b=-2;b<=2;b++)path([u+b*span/3,top+1,u+b*span/3-2+dr,top+v],'#3c2a2330',1)
   }
   path([u,-h+2,u-16,-h+sin(time*4)*2,u-38,-h+2+sin(time*5)*4,u-31,-h+11+sin(time*5)*4,u-16,-h+10,u,-h+12],'#b64837')
  }
  gleam(-83,-30,.75);g.restore()
 }
 g.save()
 rect(0,0,900,245,wash(0,0,0,240,warm?['#152938','#8d5252','#ffb468']:['#07192e','#204056','#889aa0']))
 const sun=warm?643:223
 bloom(sun,103,155,warm?'#ffac60b0':'#9edcfe62');disc(sun,103,41,warm?'#ffe2a0':'#dee4d9')
 for(let j=1;j<110;j++)disc(rand(j)*900,rand(j+3)*180,rand(j+2)*1.25,'#fff1c377')
 for(let j=0;j<32;j++){
  const x=rand(j)*1040-130+time*(1+rand(j+8)),y=rand(j+6)*149
  rect(x,y,153,1+j%7,wash(x,0,x+153,0,['#263e5000','#20384b66','#14243800']))
 }
 for(let j=0;j<3;j++){
  const coast=[-30,245]
  for(let n=0;n<68;n++){
   const x=n*15-20-t*13*j
   coast.push(x,188+16*j+sin(n*.44+j)*13+rand(n+26*j)*13-20*cos(n*.17+j))
  }
  path([...coast,960,245],['#24394270','#263843ad','#162d36'][j])
 }
 rect(0,235,900,116,wash(0,235,0,350,['#35515a','#102838','#061422']))
 for(let j=0;j<480;j++){
  const y=rand(j+17),x=rand(j)*970-42+sin(time*1.2+j)*y*12
  rect(x,236+y*y*110,4+y*27,.6+y*1.6,Math.abs(x-sun)<(20+y*57)?'#ffda9188':j%2?'#7396a454':'#06182268')
 }
 if(fort){
  const x=id==='bill'?600:675
  for(let j=0;j<3;j++){
   const a=x+j*54,y=155+(j===1?21:0)
   rect(a,y,62,238-y,'#112432')
   for(let n=0;n<5;n++)rect(a+n*13,y-8,9,9,'#112432')
   for(let n=0;n<3;n++)rect(a+11+n*16,y+12,4,12,'#d68e51')
  }
  rect(x+80,91,3,89,'#141b25')
  path([x+83,92,x+121,98+sin(time*3)*3,x+132,121,x+83,116],'#842a2b')
  disc(x+102,106,7,'#f1cc8f');rect(x+98,111,8,5,'#f1cc8f')
  for(let i=0;i<2;i++)disc(x+99+i*6,105,1.7,'#492324')
  if(!home||t<.32)gleam(x+22,138,.86,true)
  else for(let j=0;j<8;j++)disc(x+22+sin(j)*6+j*4,138-j*7,4+j,'#20323c4a')
 }else if(id==='colors'){
  for(let j=0;j<10;j++){
   const x=j*46,y=160+rand(j)*40
   rect(x,y,44,236-y,'#172a37');path([x-5,y,x+23,y-32,x+49,y],'#30272b')
   for(let b=0;b<3;b++)rect(x+7+b*11,y+12,5,12,'#edac51')
  }
  tower(799,239,.94,true,1)
 }else if(id==='four'||id==='rum'){
  for(let i=0;i<4;i++)tower(106+i*180,238,.78+.21*cos(i*3),id==='four'&&time>i*1.21,i)
  if(id==='rum'||time>5.6)gleam(813,212,.56+.42*cos(time*3),true)
 }else gleam(743,213,.75+.23*cos(time*3),true)
 if(id==='home')for(let j=0;j<4;j++)tower(50+135*j,238,.38+.06*(j%2),true,j)
 if(id!=='four'&&id!=='bill'){
  const x=mist?210+210*t:home?150+387*t:id==='rum'?220+94*t:556+18*t
  ship(x,277+sin(time*1.7)*3,mist?1.19:.92,.025*sin(time*2)+(mist?.15*Math.max(0,t*2-1):0))
 }
 if(mist||id==='rum'){
  for(let i=0;i<40;i++){
   const x=rand(i)*1150-220+time*6,y=150+rand(i+37)*139
   rect(x,y,200,rand(i)*19,wash(x,0,x+200,0,['#bbd3da00','#b2c4c941','#bbd3da00']))
  }
  for(let i=0;i<160;i++){const y=(rand(i)*360+time*210)%360,x=(rand(i+8)*900-y*.3+900)%900;path([x,y,x-4,y+12],'#b7dcea55',1)}
 }
 if(id==='bill'){
  g.save();g.translate(246-25*t,170);g.rotate(-.09)
  rect(-148,-108,324,245,'#09131b75')
  rect(-155,-118,324,245,wash(-150,-118,169,127,['#ba8958','#f5d697','#c79060']))
  g.strokeStyle='#6b482e';g.lineWidth=1;g.strokeRect(-143,-106,300,221)
  g.textAlign='center';fill('#503021');g.font='bold 18px Georgia';g.fillText('GALLOWS  •  EXPORTS',5,-65)
  for(let j=0;j<4;j++)rect(-110,-42+14*j,171+23*rand(j),3,'#905b36aa')
  g.font='italic 23px Georgia';g.fillText('One signal lens',-14,40)
  if(t>.33){g.font='bold 24px Georgia';g.fillText('PILLY ISLAND',-18,85);disc(128,78,33,'#8d3022');disc(128,78,25,'#ae4531');disc(128,78,15,'#7d2924')}
  g.restore()
 }
 if(mist||home||id==='four')for(let j=0;j<6;j++){
  const x=550+j*73-60*t,y=302+rand(j)*38
  path([x-69,350,x-47,y+4,x-29,y,x,y-22,x+65,350],'#081925')
  path([x-47,y+4,x-29,y,x,y-22,x+5,y-16],'#778789',2)
 }
 for(let j=0;j<4;j++){
  const pts=[0,350]
  for(let x=0;x<=910;x+=7)pts.push(x,310+11*j+sin(x*.017+time+j)*8+sin(x*.055+2*time+j)*3)
  path([...pts,910,355],['#163344','#10293a','#0e2332','#081c28'][j]);path(pts,'#78a6a855',1.25)
 }
 g.restore()
}

// A nonmodal letterbox leaves movement, combat, and voice controls live.
export function playScene(host,scene,done,draw=drawShot){
 const box=document.createElement('section')
 box.setAttribute('aria-label','Story cutscene')
 box.style.cssText='position:absolute;left:0;top:0;width:min(510px,calc(100vw - 28px),76vh);background:#071921;border:1px solid #b99357;overflow:hidden;border-radius:9px;box-shadow:0 8px 32px #03101799;pointer-events:auto'
 const top=document.createElement('div'),canvas=document.createElement('canvas'),line=document.createElement('div'),skip=document.createElement('button')
 top.style.cssText='font:600 12px Georgia;color:#ffdc99;padding:9px 72px 9px 13px;letter-spacing:.08em;text-transform:uppercase'
 top.textContent=scene.title;canvas.width=900;canvas.height=346;canvas.style.cssText='width:100%;display:block;max-height:33vh;object-fit:cover'
 line.style.cssText='font:500 clamp(12px,2.3vmin,16px)/1.36 system-ui;color:#fdf1d6;padding:9px 14px 13px';line.setAttribute('aria-live','polite')
 skip.type='button';skip.style.cssText='position:absolute;right:0;top:0;padding:7px 14px;color:#ffe6ab;font:bold 13px system-ui;border:none;background:#1a3037;cursor:pointer';skip.textContent='Skip ›'
 box.append(top,canvas,line,skip);host.append(box)
 let last=-1,frame=0,ended=false,start=performance.now(),caption=-1
 const staticShot=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
 function close(){
  if(ended)return
  ended=true;cancelAnimationFrame(frame);box.remove();window.removeEventListener('keydown',escape,true);done()
 }
 function escape(e){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close()}}
 function paint(now){
  if(ended)return
  const t=Math.max(0,(now-start)/1000),index=t<5.5?0:1
  if(t>=11||document.hidden)return close()
  if(caption!==index||(!staticShot&&t-last>.055)){
   const g=canvas.getContext('2d')
   if(g)draw(g,scene.id,staticShot?index*6+3:t)
   if(index!==caption){caption=index;line.textContent=scene.speaker+'  ·  '+scene.lines[index]}
   last=t
  }
  frame=requestAnimationFrame(paint)
 }
 skip.onclick=e=>{e.stopPropagation();close()}
 window.addEventListener('keydown',escape,true);paint(start)
 return close
}
