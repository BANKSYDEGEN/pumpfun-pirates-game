// The Gilded Kraken. Canvas artwork is drawn once at the native sign size.
// Only the music display is composited again, at a reduced refresh rate.
import * as THREE from 'three';
const {PI,sin,cos,hypot}=Math, tau=PI*2;
const GOLD='#e8ae59', LIGHT='#ffebad', BRASS='#936134', INK='#061624', AQUA='#76edd6';
const serif='"Palatino Linotype", Georgia, "Times New Roman", serif';
function surface(w,h,scale=1) {
 const el=document.createElement('canvas');
 el.width=Math.round(w*scale); el.height=Math.round(h*scale);
 const g=el.getContext('2d');
 g.scale(el.width/w,el.height/h);
 g.lineCap=g.lineJoin='round'; g.textAlign='center'; g.textBaseline='middle';
 return g;
}
function ramp(grad,...stops){
 stops.forEach((c,i)=>grad.addColorStop(i/(stops.length-1),c));
 return grad;
}
function vertical(g,y,h,...c){return ramp(g.createLinearGradient(0,y,0,y+h),...c)}
function halo(g,x,y,r,c){
 g.fillStyle=ramp(g.createRadialGradient(x,y,0,x,y,r),c,'rgba(0,0,0,0)');
 g.fillRect(x-r,y-r,r*2,r*2);
}
function path(g,xy,fill,stroke,w=1,closed=false) {
 g.beginPath(); for(let i=0;i<xy.length;i+=2)g.lineTo(xy[i],xy[i+1]);
 if(closed)g.closePath();
 if(fill){g.fillStyle=fill;g.fill()}
 if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke()}
}
function ring(g,x,y,r,fill,stroke,w=1){
 g.beginPath();g.arc(x,y,r,0,tau);
 if(fill){g.fillStyle=fill;g.fill()}
 if(stroke){g.lineWidth=w;g.strokeStyle=stroke;g.stroke()}
}
function star(g,x,y,r,fill=LIGHT,n=4,k=.24){
 const xy=[];
 for(let i=0;i<n*2;i++){const a=i*PI/n,s=r*(i%2?k:1);xy.push(x+sin(a)*s,y-cos(a)*s)}
 path(g,xy,fill);
}
function text(g,s,x,y,size,max,color=LIGHT,font='bold',type=serif){
 g.fillStyle=color;g.font=font+' '+size+'px '+type;
 g.fillText(s,x,y,max);
}
function rng(seed=193){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function sea(g,w,h){
 const rand=rng();
 g.fillStyle=vertical(g,0,h,'#0a2732','#005059','#003038','#031924','#052532');
 g.fillRect(0,0,w,h);
 halo(g,w/2,-h*.4,h*1.27,'#23dec9ab');
 for(let i=0;i<48;i++){
  const x=rand()*w,r=rand()*54;
  path(g,[x,0,x+r,0,x*.84+r,h*.83,x*.84,h*.83],vertical(g,0,h*.78,'#95eedb10','#43e1ce00'));
 }
 for(let i=0;i<650;i++)ring(g,rand()*w,rand()*h,rand()*1.2+.2,'#b1fbec55');
 // Underwater contours and gold dust.
 for(let i=0;i<18;i++){
  const xy=[];
  for(let x=0;x<=w+4;x+=4)xy.push(x,h*(.875+.011*i+.024*sin(.02*x+i*.21)+.035*sin(.037*x-.12*i)));
  path(g,xy,null,i%5?'#59ccb236':'#89e4c565',1.1);
 }
 const v=g.createRadialGradient(w/2,h*.44,h*.15,w/2,h*.44,w*.54);
 g.fillStyle=ramp(v,'#00121e00','#0014221f','#010e19bc');g.fillRect(0,0,w,h);
}
function trim(g,w,h,k=1){
 const metal=vertical(g,0,h,'#ffd681','#ac6429','#fff7ad','#b96e30','#f7b759');
 g.save();
 for(const [u,size,col] of [[4,8,'#442818'],[6,4,metal],[14,1.5,metal]]){
  g.strokeStyle=col;g.lineWidth=size*k;
  g.strokeRect(u*k,u*k,w-2*u*k,h-2*u*k);
 }
 for(const x of [0,w])for(const y of [0,h]){
  g.save();g.translate(x,y);g.scale(x?-k:k,y?-k:k);
  path(g,[7,7,64,7,41,18,18,41,7,64],BRASS,LIGHT,1.15,true);
  path(g,[12,12,48,11,29,21,11,47],INK,GOLD,1.1,true);
  path(g,[12,55,28,53,53,28,55,12],null,GOLD,1.7);
  star(g,30,30,11,LIGHT);
  ring(g,11,11,5,'#58341d',GOLD,1.3);ring(g,10,10,2.7,LIGHT);
  g.restore();
 }
 g.restore();
}
// Engraved tapering arm from cubic centreline, with a ribbed mantle and
// shaded brass suckers spaced by arc length rather than parameter speed.
function arm(g,first,...sections){
 let [ax,ay,ar]=first;
 const p=[];
 for(const [bx,by,cx,cy,dx,dy,dr] of sections){
  for(let j=0;j<40;j++){
   const t=j/40,u=1-t,a=u*u*u,b=3*u*u*t,c=3*u*t*t,d=t*t*t;
   p.push([a*ax+b*bx+c*cx+d*dx,a*ay+b*by+c*cy+d*dy,u*ar+t*dr]);
  }
  ax=dx;ay=dy;ar=dr;
 }
 p.push([ax,ay,ar]);
 const edge=(i,k)=>{
  const [x,y,r]=p[i],[u,v]=p[Math.max(0,i-1)],[a,b]=p[Math.min(p.length-1,i+1)];
  const f=r*k/(hypot(a-u,b-v)||1); return [x+(b-v)*f,y-(a-u)*f];
 };
 const line=k=>p.flatMap((_,i)=>edge(i,k));
 const ribbon=(a,b,col,stroke,w=1)=>{
  path(g,line(a).concat(p.flatMap((_,i)=>edge(p.length-1-i,b))),col,stroke,w,true)
 };
 ribbon(-1,1,'#37221b',INK,7);
 ribbon(-1,1,vertical(g,80,360,'#ac6b22','#fff5bc','#ce8434','#663c24','#be8039'),LIGHT,1.8);
 ribbon(-.88,-.2,'#62391e');ribbon(-.1,.38,'#a86324');
 ribbon(.38,.9,vertical(g,60,330,'#fff7bc','#ffc76a','#a65c19','#ede6a1'));
 path(g,line(.19),null,LIGHT,1.2);
 path(g,line(-.22),null,GOLD,2.5);
 let dist=0;
 for(let i=1;i<p.length-1;i++){
  const [x,y,r]=p[i],[a,b]=p[i-1];
  dist+=hypot(x-a,y-b);
  if(i%2===0)path(g,[...edge(i,.77),...edge(i+1,.18)],null,'#481e1880',1.2);
  if(dist<r*.7+2||r<3.5)continue;
  dist=0;
  g.save();g.translate(...edge(i,-.57));g.rotate(Math.atan2(y-b,x-a));g.scale(1,1.18);
  ring(g,0,0,r*.295,'#7a4521','#ffce79',r*.069);
  ring(g,0,0,r*.16,'#351e16',LIGHT,r*.04);
  ring(g,-r*.12,r*-.19,r*.051,LIGHT);g.restore();
 }
}
function tentacles(g){
 for(const side of [1,-1]){
  g.save();if(side<0){g.translate(1216,0);g.scale(-1,1)}
  arm(g,[111,322,24],[97,228,26,177,59,95,13],[84,37,153,42,163,73,7],[176,111,127,103,144,80,1.1]);
  arm(g,[-42,310,44],[91,467,241,493,264,419,16],[283,364,194,352,196,405,9],[197,444,245,424,225,399,1]);
  arm(g,[-26,475,35],[154,445,158,376,103,293,27],[48,201,188,98,254,112,17],[360,135,282,230,237,189,10],[207,155,266,133,262,173,1]);
  g.restore();
 }
}
// Compass rose behind the ship's skull. The original silhouette comes from
// the game asset, tinted on a private canvas so holes remain transparent.
function crest(g,x,y,r,skull){
 g.save();g.translate(x,y);g.scale(r/100,r/100);
 halo(g,0,0,165,'#ffcb4575');
 for(let i=0;i<24;i++){
  g.rotate(tau/24);const h=(i+1)%3?100:116;
  path(g,[0,-h,8,-81,-8,-81],GOLD,LIGHT,1.2);
  path(g,[0,-h,0,-81,-7,-81],BRASS);
 }
 ring(g,0,0,90,'#082632',LIGHT,2);
 ring(g,0,0,85,null,GOLD,1);
 for(let i=0;i<60;i++){g.rotate(tau/60);path(g,[0,-80,0,i%5?-82:-85],null,LIGHT,i%5?1.1:2.3)}
 g.restore();seal(g,x,y,r,skull);
}
function seal(g,x,y,r,skull){
 g.save();g.translate(x,y);g.scale(r/100,r/100);
 ring(g,0,0,77,vertical(g,-74,148,'#188276','#063537','#061b29'),GOLD,3);
 if(skull)g.drawImage(skull,-61,-61,122,122);
 else {
  star(g,0,0,65,GOLD,8,.37);star(g,0,0,59,LIGHT,4,.2);
  ring(g,0,0,10,INK,LIGHT,2);
 }
 g.restore();
}
// Build the title a glyph at a time, with tall initials, graduated letter
// height and four struck layers giving a cast-metal bevel.
function lettering(g,words,x,y,h,w,arch=true){
 g.save();g.translate(x,y);g.textBaseline='alphabetic';
 let span=0;
 const chars=Array.from(words,(s,i)=>{
  const cap=i===0||words[i-1]===' ',size=h*(arch?(cap?1.23:.91):1);
  const font='bold '+size+'px '+serif;
  g.font=font;
  const advance=g.measureText(s.toUpperCase()).width+h*(arch?.026:.052);
  const pos=span+advance/2;span+=advance;
  return {s:s.toUpperCase(),pos,font,cap};
 });
 g.scale(w/span,1);
 const face=vertical(g,-.84*h,h,'#fff6c2','#ffc768','#fff4c0','#e9a13c','#fff390');
 for(const [offset,width,c] of [[.071,.089,INK],[.051,.056,'#7d421d'],[0,.029,'#fff6bf'],[0,.012,'#a15a28'],[0,0,face]]){
  g.lineWidth=h*width;g.fillStyle=g.strokeStyle=c;
  for(const {s,pos,font,cap} of chars){
   const u=pos/span*2-1;
   g.font=font;
   const b=h*(offset+(arch?(.13*u*u+(cap?.08:0)):0));
   if(width)g.strokeText(s,pos-span/2,b);
   else g.fillText(s,pos-span/2,b);
  }
 }
 g.restore();
}
function stageArt(g,skull){
 sea(g,1216,512);
 for(let i=0;i<46;i++){
  const a=i*tau/46,px=a=>608+cos(a)*520,py=a=>130+sin(a)*330;
  path(g,[608,130,px(a),py(a),px(a+.045),py(a+.045)],'#d9f6c80c');
 }
 for(const j of [1,-1]){
  g.save();g.translate(608,120);g.scale(j,1);
  for(let i=0;i<18;i++){
   const a=(i-8.5)*.057,l=i%2?170:216;
   path(g,[cos(a)*106,sin(a)*106,l*cos(a),sin(a)*l*.82],null,'#efa7518f',1.4);
  }
  star(g,246,0,21,GOLD);star(g,246,0,14,LIGHT);
  star(g,290,-51,7,AQUA);star(g,182,66,8,AQUA);
  g.restore();
 }
 crest(g,608,123,94,skull);
 tentacles(g);
 lettering(g,'Gilded Kraken',608,318,120,886);
 for(const x of [1,-1]){
  g.save();g.translate(608,363);g.scale(x,1);
  path(g,[20,0,280,0,300,-4],null,GOLD,1.8);
  path(g,[168,5,255,5,270,2],null,BRASS,1.2);
  star(g,309,-5,6,LIGHT);
  g.restore();
 }
 star(g,608,363,10,LIGHT);
 trim(g,1216,512);
}
function show(g,layer,t,beat,title,playing){
 g.drawImage(layer,0,0,1216,512);
 const pulse=playing?Math.pow(1-beat%1,3):0;
 g.save();
 g.beginPath();g.rect(16,16,1184,480);g.clip();
 g.globalCompositeOperation='lighter';
 for(let i=0;i<5;i++){
  const x=95+i*240+52*sin(t*.34+i*1.3);
  path(g,[x,12,x+16,12,x+150,460,x-29,460],vertical(g,0,430,'#4aefee14','#0c8ea800'));
 }
 halo(g,608,125,174,'rgba(255,195,56,'+(.05+.13*pulse)+')');
 for(let i=0;i<45;i++){
  const x=34+(i*477.571)%1148,y=39+(i*375.7)%178;
  const a=.5+.5*sin(t*1.7+i*45.96);
  g.globalAlpha=a*.85;
  star(g,x,y,1+6*a);
 }
 g.restore();
 const dyn=playing?beat:0;
 const grad=vertical(g,392,70,'#fff9c4','#efbd58','#74ffdc','#0e988c');
 for(const m of [-1,1]){
  for(let i=0;i<21;i++){
   const x=608+m*(178+6.55*i);
   const power=.5+.25*sin(i*.61+dyn*3)+.25*sin(i*2.43-dyn*4.13);
   const h=3+Math.pow(sin(i/20*PI),.72)*(playing?14+power*33+pulse*22:5+power*12);
   g.fillStyle=grad;g.fillRect(x-2,426-h/2,4,h);
  }
 }
 // A pair of notes when the band plays, a small rest between sets.
 if(playing){
  const y=390-2*pulse;
  path(g,[601,y+5,601,y-7,618,y-10,618,y+2],null,AQUA,2.7);
  path(g,[601,y-4,618,y-7],null,AQUA,1.65);
  g.save();g.translate(0,y);g.scale(1,.73);
  ring(g,597,7,5,AQUA);ring(g,614,3,5,AQUA);g.restore();
 }else {g.fillStyle=AQUA;g.fillRect(600,384,5,14);g.fillRect(611,384,5,14)}
 text(g,title,608,437,43,311,'#fff6d3','italic bold');
}
function barArt(g,skull){
 const w=900,h=350;
 sea(g,w,h);
 trim(g,w,h);
 for(const [x,head,items] of [
  [230,'House Rum',['Cottage Rum','Cane Reserve','Spice Reserve']],
  [670,'Table Games',['Corsair Dice','Tankard Echo','Pool  &  Darts']]
 ]){
  lettering(g,head,x,96,57,329,false);
  path(g,[x-145,124,x+145,124],null,GOLD,1.6);
  star(g,x-149,124,7,LIGHT);star(g,x+149,124,7,LIGHT);
  for(let i=0;i<items.length;i++)text(g,items[i],x,168+56*i,43,305,'#fff3cd');
 }
 path(g,[450,38,450,313],null,GOLD,1.6);
 for(const y of [42,67,284,309])star(g,450,y,10,LIGHT);
 crest(g,450,175,63,skull);
}
function signArt(g,name,w,h,skull){
 const feature=/KRAKEN|PIRATES/i.test(name),k=h/180;
 g.fillStyle=vertical(g,0,h,'#462514','#141813','#502a19');
 g.fillRect(0,0,w,h);
 g.fillStyle=vertical(g,0,h,'#07121e',feature?'#085963':'#0a383d','#071521');
 g.fillRect(k*5,k*5,w-k*10,h-k*10);
 const rand=rng(24);
 for(let i=0;i<74;i++){
  const x=rand()*w,y=rand()*h;
  path(g,[x,y,x+rand()*w*.28,y+sin(i)*3],null,i%2?'#e6c47811':'#120c1216',rand()*2);
 }
 trim(g,w,h,k*.82);
 const hasCrest=feature&&w>3.6*h;
 for(const x of [h*.49,w-h*.49]){
  if(hasCrest)crest(g,x,h*.5,h*.335,skull);
  else star(g,x,h*.5,h*.108,LIGHT);
 }
 const span=w-h*(hasCrest?1.86:1.43),em=Math.min(h*.79,h*.55+span/name.length*.11);
 lettering(g,name,w*.5,h*.5+em*.326,em,Math.min(span,em*name.length*.92),false);
}
function dartArt(g){
 g.save();g.translate(320,320);
 const a=vertical(g,-320,640,'#ffda89','#945329','#ffe5b1','#885121');
 ring(g,0,0,319,a);ring(g,0,0,309,'#44200c');ring(g,0,0,300,'#111a1e',GOLD,3);
 const order=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
 const rad=r=>r*234/170;
 // Same wire radii and numbering as the interactive board.
 for(let i=0;i<20;i++){
  const angle=tau*i/20-PI/2,a=angle-tau/40,b=angle+tau/40;
  for(const [r1,r2,c] of [[15.9,99,false],[99,107,true],[107,162,false],[162,170,true]]){
   g.beginPath();g.arc(0,0,rad(r2),a,b);g.arc(0,0,rad(r1),b,a,true);g.closePath();
   g.fillStyle=c?i%2?'#188766':'#db3628':i%2?'#f5deae':'#1a2123';g.fill();
   g.strokeStyle='#e3c28b';g.lineWidth=1.25;g.stroke();
  }
  text(g,order[i],263*cos(angle),263*sin(angle),30,57,'#fff4cc');
  ring(g,262*cos(a),262*sin(a),2.2,GOLD);
 }
 ring(g,0,0,rad(15.9),'#009267','#fff3b0',1.8);
 ring(g,0,0,rad(6.35),'#d5332a','#ffd696',1.8);
 for(const r of [240,289])ring(g,0,0,r,null,BRASS,1.3);
 const rand=rng(888);
 for(let i=0;i<3500;i++){
  const a=tau*rand(),r=234*Math.sqrt(rand());
  g.fillStyle=i%2?'#f8cc881e':'#210d0b25';g.fillRect(r*cos(a),r*sin(a),1,2.5);
 }
 g.restore();
}
export function createBoards(low=false,skullUrl){
 const textures=[],signs=new Map();
 let dead=false,skull=null,logo=null,last=-Infinity,now=0,beats=0,track='Lantern Reel',live=false;
 const scale=low?.625:1;
 const stageG=surface(1216,512,scale),base=surface(1216,512,scale),barG=surface(900,350,low?.64:1),dartG=surface(640,640,low?.60:1);
 function texture(g,name,moving=false){
  const tex=new THREE.CanvasTexture(g.canvas);
  tex.name='Kraken • '+name;tex.colorSpace=THREE.SRGBColorSpace;
  if(moving){tex.generateMipmaps=false;tex.minFilter=THREE.LinearFilter}
  else tex.anisotropy=low?1:4;
  textures.push(tex);return tex;
 }
 dartArt(dartG);
 const stage=texture(stageG,'Stage',true),bar=texture(barG,'House rum'),dart=texture(dartG,'Darts');
 function sign(label,width,height){
  const name=String(label||'').trim().toUpperCase(),ratio=Math.max(1,Math.min(16,(Number(width)||5)/(Number(height)||1)));
  const key=name+'|'+ratio.toFixed(3);
  if(signs.has(key))return signs.get(key).tex;
  const w=Math.round(180*ratio),h=180,feature=/KRAKEN|PIRATES/.test(name);
  const cap=(feature?1152:768)*(low?.62:1);
  const g=surface(w,h,Math.min(1,cap/w));
  signArt(g,name,w,h,skull);
  const tex=texture(g,name);signs.set(key,{tex,g,w,h,name,feature});return tex;
 }
 function update(t=0,beat=0,title='Lantern Reel',playing=false){
  if(dead)return;
  now=Number.isFinite(t)?t:0;beats=Number.isFinite(beat)?beat:0;
  title=String(title||'Lantern Reel').slice(0,42);
  if(track===title&&playing===live&&now>=last&&now-last<1/(playing?(low?7:13):(low?2:5)))return;
  last=now;track=title;live=playing;
  show(stageG,base.canvas,now,beats,track,live);stage.needsUpdate=true;
 }
 stageArt(base,null);barArt(barG,null);update();
 function addLogos(){
  seal(base,608,123,94,skull);seal(barG,450,175,63,skull);bar.needsUpdate=true;
  for(const {tex,g,w,h,feature} of signs.values()){
   if(feature&&w>3.6*h){
    for(const x of [h*.49,w-h*.49])seal(g,x,h*.5,h*.335,skull);
    tex.needsUpdate=true;
   }
  }
  last=-Infinity;update(now,beats,track,live);
 }
 if(skullUrl){
  logo=new Image();logo.crossOrigin='anonymous';
  logo.onload=()=>{
   if(dead)return;
   const tint=surface(196,196);
   tint.drawImage(logo,0,0,196,196);tint.globalCompositeOperation='source-in';
   tint.fillStyle=vertical(tint,0,196,'#fff6ba','#ffcf74','#fff6c9','#ecae50');tint.fillRect(0,0,196,196);
   skull=tint.canvas;addLogos();
  };
  logo.src=skullUrl;
 }
 function dispose(){
  if(dead)return;dead=true;
  if(logo)logo.onload=null;
  for(const tex of textures)tex.dispose();
  signs.clear();textures.length=0;
 }
 return {stage,bar,dart,sign,update,dispose};
}
