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
function sea(g){
 g.fillStyle=vertical(g,210,302,'#071e29','#031820','#10434a');
 g.fillRect(0,210,1216,302);
 for(let i=0;i<24;i++){
  const xy=[];
  for(let x=0;x<=1216;x+=8)xy.push(x,339+8*i+12*sin(.021*x+i*.24)+10*sin(.031*x-.12*i));
  path(g,xy,null,i%5?'#59ccb236':'#89e4c565',1.2);
 }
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
  for(let j=0;j<28;j++){
   const t=j/28,u=1-t,a=u*u*u,b=3*u*u*t,c=3*u*t*t,d=t*t*t;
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
  const advance=g.measureText(s.toUpperCase()).width+h*(arch?.066:.082);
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
// A hand-inked view of the harbor behind the band. The sea, ship and
// lighthouse are cached once. Only the music and light cues change on beat.
function harbor(g){
 const night='#031922',rim='#75cfbd',rand=rng(61);
 g.fillStyle=vertical(g,0,226,'#021421','#0a4050','#1b877e','#ffca78','#01404c');
 g.fillRect(0,0,1216,226);
 halo(g,378,122,162,'#ffd068a8');
 ring(g,378,122,66,vertical(g,56,132,'#fffcd8','#ffc46b'));
 for(let i=0;i<128;i++){
  const x=rand()*1216,y=rand()*107;
  if(i%9)ring(g,x,y,.4+rand()*.95,'#fffcca99');
  else star(g,x,y,2+rand()*4,LIGHT);
 }
 for(let i=0;i<65;i++){
  const x=rand()*1216,y=76+rand()*69;
  path(g,[x,y,x+5+rand()*79,y],null,i%2?'#ffebbb58':'#397c793b',rand()*3+.5);
 }
 // Raked masts and three yards of square sails against a harvest moon.
 g.save();g.translate(381,164);g.rotate(-.043);
 path(g,[-89,-11,-35,-4,55,-6,92,-21,65,0,-71,2],night);
 path(g,[-87,-9,-29,-2,57,-4,111,-24],null,night,3);
 for(const [x,h,w] of [[-45,75,41],[2,127,64],[51,96,46]]){
  const top=x-5;
  path(g,[x,0,top,-h],null,night,3.5);
  path(g,[x-37,-7,top,-h+11,x+32,-9],null,night,1.5);
  path(g,[top,-h+1,top-17,-h-3,top-36,-h+3,top-20,-h+4,top,-h+8],'#8b2f23');
  for(let k=0;k<3;k++){
   const y=-h*.82+k*(h*.23),d=w*(.30+k*.09),u=top+k*2;
   path(g,[u-d-3,y,u+d+3,y],null,night,2.2);
   path(g,[u-d,y,u+d,y,u+d+4,y+h*.10,u+d,y+h*.195,u,y+h*.175,u-d-6,y+h*.21,u-d+1,y+h*.10],night);
   path(g,[u+d-4,y+2,u+d,y+h*.1,u+d-3,y+h*.165],null,'#5d8274',1.4);
  }
 }
 for(let x=-63;x<61;x+=12)ring(g,x,-2.9,1.3,GOLD);
 g.restore();
 for(const [x,y,s] of [[458,66,8],[473,48,6],[487,59,4],[320,71,6]]){
  path(g,[x-s,y-2,x-s*.5,y-2,x,y+2,x+s*.5,y-3,x+s,y-4],null,night,1.8);
 }
 // Headland and lantern gallery, reflected across the anchorage.
 path(g,[820,70,593,85,593,138,820,75],'#ffefae73');
 path(g,[820,70,1104,97,1092,124,820,76],'#ffefae38');
 path(g,[658,169,698,153,727,154,744,141,766,136,782,119,815,121,850,112,875,132,910,127,932,146,977,140,1032,171],night);
 path(g,[802,126,810,85,830,85,839,126],night);
 path(g,[806,110,808,100,833,93,835,103],'#ffe1ac');
 path(g,[803,88,799,80,841,80,837,88],night);
 path(g,[810,81,810,66,830,66,830,81],LIGHT,night,3,true);
 path(g,[803,66,820,52,838,66],night);
 path(g,[820,53,820,43],null,night,2);
 halo(g,820,73,45,'#fff1b2c0');star(g,820,73,12,'#ffffdc');
 for(let x=728;x<935;x+=26){
  const y=144+sin(x)*7;
  path(g,[x-9,163,x-9,y,x,y-8,x+9,y,x+9,163],night);
  g.fillStyle=GOLD;
  for(const i of [-3,3])g.fillRect(x+i,y+2,3,5);
 }
 g.fillStyle=vertical(g,164,75,'#15585c','#0a333b','#021924');
 g.fillRect(0,164,1216,75);
 for(let i=0;i<285;i++){
  const x=rand()*1216,y=164+rand()*60,r=rand()*17;
  const light=Math.abs(x-378)<60||Math.abs(x-820)<30;
  path(g,[x-r,y,x+r,y],null,light?'#ffd2839e':rim+'55',rand()*1.7+.6);
 }
 g.fillStyle=vertical(g,174,105,'#06162400','#021520d7','#03151e');g.fillRect(0,174,1216,105);
}
function stageArt(g,skull){
 sea(g);
 harbor(g);
 crest(g,608,123,88,skull);
 tentacles(g);
 lettering(g,'Gilded Kraken',608,316,112,882);
 // An enamel nameplate between the two engraved arms.
 const plate=[294,409,343,361,873,361,922,409,922,444,875,483,341,483,294,444];
 path(g,plate,vertical(g,360,123,'#07343a','#061f2a','#021624'),GOLD,2.8,true);
 for(const side of [-1,1]){
  g.save();g.translate(608,360);g.scale(side,1);
  path(g,[20,-6,246,-6,265,-13],null,GOLD,1.8);
  path(g,[95,30,185,30],null,BRASS,2);
  star(g,191,30,6,LIGHT);star(g,274,-16,7,LIGHT);
  g.restore();
 }
 star(g,608,354,10,LIGHT);
 trim(g,1216,512);
}
function show(g,layer,t,beat,title,playing){
 g.drawImage(layer,0,0,1216,512);
 if(playing){
  const pulse=Math.pow(1-beat%1,3);
  g.save();
  g.globalCompositeOperation='lighter';
  halo(g,608,125,133,'rgba(255,202,86,'+(.025+.16*pulse)+')');
  halo(g,820,73,52,'rgba(255,214,97,'+(.15+.35*Math.cos(t*1.14)**6)+')');
  for(let i=0;i<18;i++){
   const x=72+(i*483.137)%1054,y=31+(i*41.31)%131;
   const a=.5+.5*sin(t*1.7+i*45.96);
   g.globalAlpha=a*.83;
   star(g,x,y,1+6*a);
  }
  g.restore();
  const grad=vertical(g,403,61,'#fff9c4','#efbd58','#74ffdc','#2bada7');
  for(const m of [-1,1])for(let i=0;i<13;i++){
   const x=608+m*(196+7.6*i);
   const power=.5+.25*sin(i*.61+beat*3)+.25*sin(i*2.43-beat*4.13);
   const h=4+sin(i/12*PI)*(14+power*28+pulse*14);
   g.fillStyle=grad;g.fillRect(x-2.6,432-h/2,5.2,h);
  }
 }else{
  for(const x of [366,850]){
   path(g,[x-30,430,x+30,430],null,GOLD,2);
   star(g,x,430,16,LIGHT);
  }
 }
 text(g,playing?'NOW PLAYING':'BAND AT REST',608,390,23,167,playing?AQUA:GOLD,'bold','Arial, sans-serif');
 text(g,title,608,437,50,368,'#fff6d3','italic bold');
}
// Pictograms repeat the actual service options and games at the tables.
function menuIcon(g,x,y,kind){
 g.save();g.translate(x,y);
 const line=points=>path(g,points,null,LIGHT,2.8);
 function tankard(u,v,s){
  g.save();g.translate(u,v);g.scale(s,s);
  path(g,[7,-8,17,-8,16,8,7,10],null,BRASS,5);
  path(g,[-14,-11,8,-11,10,14,-16,14],GOLD,LIGHT,2,true);
  for(const j of [-9,-3,3])path(g,[j,-7,j,10],null,BRASS,2.8);
  for(const j of [-10,-4,3])ring(g,j,-11,j===-4?7:5,'#fff1c9');
  g.restore();
 }
 switch(kind){
  case 'House drink':tankard(0,0,1);break;
  case 'Deliver rum':
   path(g,[-4,-16,4,-16,4,-8,11,-2,11,16,-11,16,-11,-2,-4,-8],'#077266',LIGHT,2.5,true);
   line([-6,-18,6,-18]);g.fillStyle=GOLD;g.fillRect(-10,2,20,10);
   star(g,0,7,5,INK);break;
  case 'Take a seat':
   for(const s of [-1,1])line([s*9,-3,s*13,16]);
   line([-11,8,11,8]);path(g,[-14,-13,14,-13,14,-4,-14,-4],'#b52c31',GOLD,3,true);break;
  case 'Corsair Dice':
   g.rotate(.27);g.fillStyle=LIGHT;g.fillRect(-14,-14,28,28);
   for(const u of [-8,8])for(const v of [-8,8])ring(g,u,v,2.6,INK);
   ring(g,0,0,2.6,INK);break;
  case 'Tankard Echo':tankard(-7,3,.74);tankard(7,-3,.76);break;
  default:
   ring(g,-3,0,16,INK,GOLD,2.7);ring(g,-3,0,11,LIGHT);
   text(g,'8',-3,1,19,19,INK);
   line([1,16,16,-6]);path(g,[9,-4,12,-9,20,-15,19,-7,15,-2],GOLD);break;
 }
 g.restore();
}
function barArt(g,skull){
 const w=900,h=350;
 g.fillStyle=vertical(g,0,h,'#291713','#6d3722','#36201b');g.fillRect(0,0,w,h);
 for(const [x,head,items] of [
  [225,'At the Bar',['House drink','Deliver rum','Take a seat']],
  [675,'Table Games',['Corsair Dice','Tankard Echo','Pool & Darts']]
 ]){
  const a=x-194,b=x+194;
  path(g,[a+27,29,b-27,29,b,56,b,294,b-27,321,a+27,321,a,294,a,56],
    vertical(g,28,292,'#194544','#08282d','#061d23'),GOLD,2.5,true);
  lettering(g,head,x,94,56,320,false);
  path(g,[x-146,117,x+146,117],null,GOLD,2.5);
  for(const s of [-1,1])star(g,x+s*150,117,7,LIGHT);
  for(let i=0;i<items.length;i++){
   const y=158+60*i;
   menuIcon(g,x-134,y,items[i]);
   text(g,items[i],x+27,y+2,42,257,'#fff4db');
   if(i<2)path(g,[x-150,y+30,x+150,y+30],null,'#c7bf8361',1.25);
  }
 }
 path(g,[450,24,450,326],null,GOLD,1.8);
 for(const y of [48,88,262,302])star(g,450,y,9,LIGHT);
 crest(g,450,175,45,skull);
 trim(g,w,h);
}
// Four different landmarks make destinations recognizable even before the
// doorway lettering comes into focus. These are painted onto the existing signs.
function landmark(g,x,y,name){
 g.save();g.translate(x,y);
 const accent={'HARBOR PLAZA':'#087473','CANNON HILL':'#933628','COLISEUM':'#80412b','LANTERN PATIO':'#166343'}[name]||'#18595b';
 ring(g,0,0,63,INK,BRASS,4);
 ring(g,0,0,54,vertical(g,-48,96,accent,'#061821'),GOLD,3.5);
 const line=(pts,w=5)=>path(g,pts,null,LIGHT,w);
 switch(name){
  case 'CANNON HILL':
   g.rotate(-.37);
   path(g,[-34,-22,27,-18,27,0,-34,5],GOLD,LIGHT,3,true);
   line([30,-21,30,3],9);line([-29,-22,-29,3],6);
   line([-37,8,14,8],6);
   ring(g,-12,9,18,INK,LIGHT,5);ring(g,-12,9,6,GOLD);
   break;
  case 'HARBOR PLAZA':
   ring(g,0,-28,10,null,LIGHT,6);
   line([0,-16,0,36],7);line([-19,-10,19,-10]);
   line([-34,8,-25,24,0,36,25,24,34,8],7);
   for(const i of [-1,1])path(g,[i*36,0,i*37,18,i*21,10],GOLD);
   break;
  case 'LANTERN PATIO':
   ring(g,0,-31,9,null,LIGHT,4);
   path(g,[-26,-18,26,-18,20,22,-20,22],GOLD,LIGHT,4,true);
   for(const s of [-1,1])path(g,[s*24,-18,-s*20,22],null,BRASS,5);
   path(g,[-32,-17,0,-32,32,-17],LIGHT);line([-25,28,25,28],8);
   star(g,0,1,18,'#fffbe2');break;
  case 'COLISEUM':
   path(g,[-37,-16,37,-27,37,22,-37,22],LIGHT);
   line([-39,-21,40,-33],4);line([-41,28,41,28],5);
   for(const i of [-1,0,1]){
    const u=i*23;
    path(g,[u-8,22,u-8,3,u-5,-3,u,-6,u+5,-3,u+8,3,u+8,22],INK);
    ring(g,u,-12-i*3,4,INK);
   }
   break;
  default:star(g,0,0,42,LIGHT,8,.32);
 }
 g.restore();
}
function signArt(g,name,w,h,skull){
 const feature=/KRAKEN|PIRATES/i.test(name),k=h/180;
 g.fillStyle=vertical(g,0,h,'#482414','#19130f','#54301a');
 g.fillRect(0,0,w,h);
 g.fillStyle=vertical(g,0,h,'#041620',feature?'#0a4e59':'#0a3638','#041317');
 g.fillRect(k*5,k*5,w-k*10,h-k*10);
 const rand=rng(24);
 for(let i=0;i<52;i++){
  const x=rand()*w,y=rand()*h;
  path(g,[x,y,x+rand()*w*.28,y+sin(i)*3],null,i%2?'#e6c47811':'#120c1216',rand()*2);
 }
 trim(g,w,h,k*.82);
 const crestRoom=w>3.6*h;
 if(feature&&crestRoom){
  for(const x of [h*.49,w-h*.49])crest(g,x,h*.5,h*.335,skull);
 }else if(crestRoom){
  landmark(g,h*.54,h*.5,name);
  // A smaller matching rosette at the opposite end saves room for long names.
  star(g,w-h*.34,h*.5,h*.143,GOLD,8,.33);star(g,w-h*.34,h*.5,h*.106,LIGHT);
 }
 const left=crestRoom?h*.98:h*.14,right=crestRoom?h*(feature?.98:.61):h*.14;
 const span=w-left-right,em=Math.min(h*.74,h*.46+span/name.length*.18);
 lettering(g,name,left+span*.5,h*.5+em*.31,em,Math.min(span,em*name.length*.9),false);
}
function dartArt(g){
 g.save();g.translate(320,320);
 const a=vertical(g,-320,640,'#fff1b7','#9e5124','#f0b05c','#ffeab6','#804022');
 ring(g,0,0,320,a);ring(g,0,0,311,'#381d12',LIGHT,1.5);
 ring(g,0,0,305,vertical(g,-300,600,'#173c3d','#071b23','#10191a'),GOLD,3);
 for(let i=0;i<100;i++){
  const t=tau*(i+.5)/100;
  if(i%5===2){
   const x=297*cos(t),y=297*sin(t);
   ring(g,x,y,5.5,BRASS,INK,2);ring(g,x-1,y-1,3.6,LIGHT);
   path(g,[x-2,y+2,x+2,y-2],null,BRASS,1.45);
  }else path(g,[294*cos(t),294*sin(t),300*cos(t),300*sin(t)],null,GOLD,1.6);
 }
 const order=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
 const rad=r=>r*234/170;
 // Keep the scoring radius, numbers and wire widths aligned with dartPoints.
 for(let i=0;i<20;i++){
  const angle=tau*i/20-PI/2,a=angle-tau/40,b=angle+tau/40;
  for(const [r1,r2,c] of [[15.9,99,false],[99,107,true],[107,162,false],[162,170,true]]){
   g.beginPath();g.arc(0,0,rad(r2),a,b);g.arc(0,0,rad(r1),b,a,true);g.closePath();
   g.fillStyle=c?i%2?'#07956b':'#eb3126':i%2?'#ffe6b8':'#141d20';g.fill();
   g.strokeStyle='#e4c393';g.lineWidth=1.35;g.stroke();
  }
  text(g,order[i],264*cos(angle),264*sin(angle)+1,39,53,'#fff9e2','bold','Arial, sans-serif');
  star(g,262*cos(a),262*sin(a),4.5,GOLD);
 }
 ring(g,0,0,rad(15.9),'#029666','#fff6cc',1.6);
 ring(g,0,0,rad(6.35),'#eb3126','#ffdf96',1.5);
 for(const r of [239,289])ring(g,0,0,r,null,a,1.65);
 const rand=rng(888);
 for(let i=0;i<2600;i++){
  const a=tau*rand(),r=234*Math.sqrt(rand());
  g.fillStyle=i%2?'#f8cc8824':'#210d0b28';g.fillRect(r*cos(a),r*sin(a),1,2.5);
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
  // Paused music has a still plate. Only a new title or logo changes it.
  if(last!==-Infinity&&track===title&&playing===live&&(!playing||(now>=last&&now-last<1/(low?7:13))))return;
  last=now;track=title;live=playing;
  show(stageG,base.canvas,now,beats,track,live);stage.needsUpdate=true;
 }
 stageArt(base,null);barArt(barG,null);update();
 function addLogos(){
  seal(base,608,123,88,skull);seal(barG,450,175,45,skull);bar.needsUpdate=true;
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
