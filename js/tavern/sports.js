// Local two-player tavern games. Scores belong to this table session only.
const TAU=Math.PI*2, PI=Math.PI, clamp=(x,l,h)=>Math.max(l,Math.min(h,x)), len=Math.hypot;
const W=960,H=534,R=13,L=58,U=56,A=W-L,B=H-U,HALF=H/2;
const holes=[[L,U],[W/2,U-6],[A,U],[A,B],[W/2,B+6],[L,B]];
const targetOrder=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
const shade=['#fff7d6','#f4b510','#236ed9','#df3035','#7441aa','#fb7921','#027c64','#992233','#171921','#f2bc07'];
const unit=(x,y)=>{let s=len(x,y)||1;return [x/s,y/s]};
const between=(o,p,q)=>{const dx=q.x-p.x,dy=q.y-p.y,t=clamp(((o.x-p.x)*dx+(o.y-p.y)*dy)/(dx*dx+dy*dy||1),0,1);return len(o.x-p.x-t*dx,o.y-p.y-t*dy)};
function rack(){
 const balls=[{x:260,y:HALF}],order=[1,4,5,2,9,3,6,7,8];
 for(let i=0;i<5;i++){
  const n=3-Math.abs(i-2);
  for(let j=0;j<n;j++)balls[order.shift()]={x:638+(i-2)*22.8,y:HALF+(2*j-n+1)*13.13};
 }
 return balls.map((b,id)=>({...b,id,vx:0,vy:0,out:false}));
}
function respot(b,balls){
 for(let j=0;j<14;j++)for(let k=0;k<26;k++){
  const x=b.id?638+(k%2?-1:1)*Math.ceil(k*.5)*27:260+(k%2?-1:1)*Math.ceil(k*.5)*27;
  const y=HALF+(j%2?-1:1)*Math.ceil(j*.5)*27;
  if(x<L+R||x>A-R||y<U+R||y>B-R)continue;
  if(!balls.some(q=>q!==b&&!q.out&&len(q.x-x,q.y-y)<R*2+.02)){Object.assign(b,{x,y,vx:0,vy:0,out:false});return;}
 }
}
function roll(s,dt){
 let moving=false;
 for(const b of s.balls){
  if(b.out)continue;
  b.x+=b.vx*dt;b.y+=b.vy*dt;
  if(holes.some(([x,y])=>len(b.x-x,b.y-y)<(x===480?24:26))){
    b.out=true; b.vx=b.vy=0;s.pots.push(b);continue;
  }
  if((b.x<L+R&&b.vx<0)||(b.x>A-R&&b.vx>0)){b.vx*=-.82;s.knock=Math.max(s.knock,Math.abs(b.vx));}
  if((b.y<U+R&&b.vy<0)||(b.y>B-R&&b.vy>0)){b.vy*=-.82;s.knock=Math.max(s.knock,Math.abs(b.vy));}
  b.x=clamp(b.x,L+R,A-R);b.y=clamp(b.y,U+R,B-R);
  const v=len(b.vx,b.vy),k=v>.01?Math.max(0,1-(64+.24*v)*dt/v):0;
  b.vx*=k;b.vy*=k;
 }
 // Resolve the equal-mass contacts twice, including multi-ball break impacts.
 for(let pass=0;pass<2;pass++)for(const a of s.balls){
  if(a.out)continue;
  for(let j=a.id+1;j<s.balls.length;j++){
   const b=s.balls[j];if(b.out)continue;
   const dx=b.x-a.x,dy=b.y-a.y,ds=dx*dx+dy*dy;if(ds>=4*R*R)continue;
   const d=Math.sqrt(ds)||.001,nx=dx/d,ny=dy/d,sep=(2*R-d)*.5;
   a.x-=sep*nx;a.y-=sep*ny;b.x+=sep*nx;b.y+=sep*ny;
   const closing=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
   if(closing<=0)continue;
   if(!a.id)s.contact=true;
   const step=closing*.974;s.knock=Math.max(s.knock,step);
   a.vx-=step*nx;a.vy-=step*ny;b.vx+=step*nx;b.vy+=step*ny;
  }
 }
 for(const b of s.balls)if(!b.out&&len(b.vx,b.vy)>.1)moving=true;
 return moving;
}
function computer(s){
 const cue=s.balls[0];
 let best=-1e9,pick=null;
 for(const b of s.balls){
  if(b.out||!b.id)continue;
  const gap=(p,q)=>!s.balls.some(o=>!o.out&&o.id&&o!==b&&between(o,p,q)<2*R-.1);
  const [fx,fy]=unit(b.x-cue.x,b.y-cue.y),d=len(b.x-cue.x,b.y-cue.y);
  if(!pick)pick={angle:Math.atan2(fy,fx),power:.78};
  for(const [x,y] of holes){
   const [ax,ay]=unit(x-b.x,y-b.y),dist=len(x-b.x,y-b.y);
   const ghost={x:b.x-ax*2*R,y:b.y-ay*2*R};
   if(ghost.x<L+R||ghost.x>A-R||ghost.y<U+R||ghost.y>B-R)continue;
   const dot=fx*ax+fy*ay;
   if(dot<.28||!gap(cue,ghost)||!gap(b,{x,y}))continue;
   const value=dot*460-dist*.44-d*.36+Math.random()*64;
   if(value>best){
    best=value;
    pick={angle:Math.atan2(ghost.y-cue.y,ghost.x-cue.x)+(Math.random()-.5)*.018,
     power:clamp((Math.sqrt(165*(d+dist/dot))+130)/950,.4,.9)};
   }
  }
 }
 return pick;
}
const MID=320,T=234;
function dartPoints(x,y){
 const r=len(x-MID,y-MID)/T*170;
 if(r>170)return [0,'Miss'];
 if(r<=6.35)return [50,'Bullseye'];
 if(r<=15.9)return [25,'Outer bull'];
 const i=Math.round(Math.atan2(x-MID,MID-y)*20/TAU),n=targetOrder[(i+20)%20];
 return r>=162?[n*2,'Double '+n]:r>=99&&r<=107?[n*3,'Triple '+n]:[n,'Single '+n];
}
function circle(g,x,y,r,fill,stroke,w=1){
 g.beginPath();g.arc(x,y,r,0,TAU);if(fill){g.fillStyle=fill;g.fill()}
 if(stroke){g.lineWidth=w;g.strokeStyle=stroke;g.stroke()}
}
function poly(g,pts,paint,line,w=1){
 g.beginPath();for(const [x,y] of pts)g.lineTo(x,y);g.closePath();
 if(paint){g.fillStyle=paint;g.fill()}if(line){g.strokeStyle=line;g.lineWidth=w;g.stroke()}
}
function seg(g,x,y,x1,y1,c,w=1){
 g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);g.strokeStyle=c;g.lineWidth=w;g.stroke();
}
function ramp(grad,...tones){tones.forEach((c,i)=>grad.addColorStop(i/(tones.length-1),c));return grad}
function grain(g,w,h,n,streak=1){
 let seed=13;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<n;i++){g.fillStyle=rand()<.6?'#0000001e':'#fffad31f';g.fillRect(rand()*w,rand()*h,.4+rand()*streak,.45+rand()*.9)}
}
function wood(g,w,h){
 g.fillStyle=ramp(g.createLinearGradient(0,0,0,h),'#9b4f28','#502717','#793917','#482315','#844326');g.fillRect(0,0,w,h);
 for(let i=0;i<Math.ceil(h);i+=1.5){
  g.strokeStyle=i%3?'#f6b37321':'#27170b47';g.lineWidth=.8;g.beginPath();
  for(let j=-1;j<=w+36;j+=25)g.lineTo(j,i+1.5*Math.sin(i*.32+j/90)+1.7*Math.sin(i*.09+j/55));
  g.stroke();
 }
 grain(g,w,h,9500,11);
}
function poolTable(g){
 wood(g,W,H);g.strokeStyle='#dea95b';g.lineWidth=2;g.strokeRect(7,7,W-14,H-14);
 g.fillStyle='#311910';g.fillRect(33,32,W-66,H-64);
 g.fillStyle=ramp(g.createRadialGradient(W*.46,H*.32,25,W*.5,H*.47,W*.62),'#138b73','#0e675b','#04433e');
 g.fillRect(L,U,A-L,B-U);grain(g,W,H,60000);
 g.save();g.beginPath();g.rect(L,U,A-L,B-U);g.clip();
 g.shadowBlur=16;g.shadowColor='#001810aa';g.lineWidth=15;g.strokeStyle='#052e2e';g.strokeRect(L-9,U-9,A-L+18,B-U+18);g.restore();
 for(let i=0;i<4;i++){
  const x=i%2===0?L+18:W/2+18,y=i<2?U:B,d=i<2?-1:1,w=W/2-L-36;
  poly(g,[[x,y],[x+w,y],[x+w-11,y+d*19],[x+11,y+d*19]],ramp(g.createLinearGradient(x,y,x,y+d*19),'#0e7561','#064030'),'#032621',2);
  seg(g,x,y,x+w,y,'#3ca38a',1.5);
 }
 for(const x of [L,A]){
  const d=x===L?-1:1;
  poly(g,[[x,U+18],[x,B-18],[x+d*19,B-29],[x+d*19,U+29]],ramp(g.createLinearGradient(x,0,x+d*19,0),'#146853','#003529'),'#06322a',2);
  seg(g,x,U+20,x,B-20,'#369a88',1.7);
 }
 function sight(x,y){poly(g,[[x-4,y],[x,y-5],[x+4,y],[x,y+5]],'#f8df9e','#281808')}
 for(let i=1;i<8;i++)if(i!==4)for(const y of [21,H-21])sight(L+(A-L)*i/8,y);
 for(let i=1;i<4;i++)for(const x of [21,W-21])sight(x,U+(B-U)*i/4);
 for(const [x,y] of holes){
  circle(g,x,y,30,ramp(g.createLinearGradient(x-20,y-23,x+28,y+17),'#ffe78d','#9f5c26','#f4c772','#723719'),'#1f160b',2);
  circle(g,x,y,25,'#291e19','#1e1107',2);
  circle(g,x,y,21,ramp(g.createLinearGradient(x,y-22,x,y+22),'#050909','#051212','#172826'));
 }
 seg(g,260,U,260,B,'#c4ffe740',1.2);g.beginPath();g.arc(260,HALF,75,PI/2,1.5*PI);g.strokeStyle='#c4ffe740';g.stroke();
 circle(g,638,HALF,3,'#d8fced76');circle(g,260,HALF,3,'#d8fced76');
 g.save();g.translate(W/2,HALF);g.globalAlpha=.11;
 circle(g,0,0,63,null,'#baf6d5',2);circle(g,0,0,58,null,'#d4f7bd',1);
 for(let i=0;i<8;i++){g.rotate(PI/4);poly(g,[[0,0],[7,-11],[0,i%2?-68:-44],[-7,-11]],'#9bf6cc');}
 circle(g,0,0,15,'#0a514b','#d1ebc4',2);g.restore();
}
function ball(g,b){
 const {x,y,id}=b;
 circle(g,x+1,y+4,R+1,'#00130d84');circle(g,x,y,R,id===9?'#fff0cd':shade[id]);
 if(id===9){g.save();g.beginPath();g.arc(x,y,R,0,TAU);g.clip();g.fillStyle=shade[id];g.fillRect(x-R,y-7,2*R,14);g.restore()}
 if(id){circle(g,x,y,R*.55,'#fff4dc');g.font='bold 11px Arial';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#111b1d';g.fillText(id,x,y+.6)}
 circle(g,x,y,R,ramp(g.createRadialGradient(x-4,y-6,1,x-3,y-4,19),'#ffffff52','#fffffe08','#100a1568','#00091ce0'),'#000e1959');
 circle(g,x-5,y-7,2.55,'#ffffffc8');circle(g,x+1,y-9,1.1,'#eeeef6c8');
}
function aimPool(g,s){
 const cue=s.balls[0],dx=Math.cos(s.angle),dy=Math.sin(s.angle);
 let t=Math.min(((dx>0?A-R:L+R)-cue.x)/dx||1e5,Math.abs(dy)<.0001?1e6:((dy>0?B-R:U+R)-cue.y)/dy),hit=null;
 for(const b of s.balls){
  if(!b.id||b.out)continue;
  const a=b.x-cue.x,k=b.y-cue.y,h=a*dx+k*dy,d=a*dy-k*dx;
  if(h<=0||Math.abs(d)>=2*R)continue;
  const p=h-Math.sqrt(4*R*R-d*d);
  if(p<t){t=p;hit=b}
 }
 const tx=cue.x+dx*t,ty=cue.y+dy*t;
 g.save();g.setLineDash([7,6]);seg(g,cue.x,cue.y,tx,ty,'#e8fff2bd',1.6);g.setLineDash([]);
 circle(g,tx,ty,R,'#edf7d425','#feffe2cc',1.2);
 if(hit){const [u,v]=unit(hit.x-tx,hit.y-ty);seg(g,hit.x,hit.y,hit.x+u*75,hit.y+v*75,'#ffdc85ba',2.5)}
 g.translate(cue.x,cue.y);g.rotate(s.angle);g.translate(-R-7-s.power*50,0);
 poly(g,[[0,-2.7],[-280,-7],[-280,7],[0,2.7]],ramp(g.createLinearGradient(0,-7,0,7),'#774b2d','#ffe4a4','#ba814c'),'#421f17',.7);
 g.fillStyle='#263f45';g.fillRect(-6,-3,6,6);
 g.fillStyle='#36241a';g.fillRect(-186,-5,6,10);
 g.restore();
}
function board(g){
 wood(g,640,640);
 for(let i=0;i<640;i+=126){seg(g,0,i,640,i,'#1e0b06a6',3);seg(g,0,i+2,640,i+2,'#fac27568');}
 const mist=g.createRadialGradient(320,260,170,320,305,430);
 g.fillStyle=ramp(mist,'#05060925','#080d17cf');g.fillRect(0,0,640,640);
 g.save();g.translate(MID,MID);g.shadowOffsetY=10;g.shadowBlur=23;g.shadowColor='#000';
 circle(g,0,0,307,'#301a11','#1e110a',3);g.shadowBlur=0;g.shadowOffsetY=0;
 circle(g,0,0,299,'#99612c','#784823',4);
 circle(g,0,0,293,'#131d20','#f2c77d',2);
 for(const r of [238,245,278,284])circle(g,0,0,r,null,'#806d4f',1);
 const rad=k=>k*T/170;
 for(let i=0;i<20;i++){
   const mid=TAU*i/20-PI/2;
   const a=mid-TAU/40,b=mid+TAU/40;
   const arc=(inner,outer,paint)=>{
     g.beginPath();g.arc(0,0,rad(outer),a,b);g.arc(0,0,rad(inner),b,a,true);g.closePath();
     g.fillStyle=paint;g.fill();g.strokeStyle='#d7c294';g.lineWidth=1.2;g.stroke();
   };
   const alt=i%2===1;
   arc(15.9,99,alt?'#e7d5a6':'#1a2523');arc(99,107,alt?'#11805c':'#d24132');
   arc(107,162,alt?'#f0dcb2':'#182422');arc(162,170,alt?'#108060':'#e03c2b');
 }
 circle(g,0,0,rad(15.9),'#15805b','#f1cf89',2);
 circle(g,0,0,rad(6.35),'#d8342c','#ffe08d',1.5);
 g.save();g.beginPath();g.arc(0,0,T,0,TAU);g.clip();g.translate(-T,-T);grain(g,T*2,T*2,58000);g.restore();
 for(let i=0;i<20;i++){
   const a=TAU*i/20-PI/2,x=262*Math.cos(a),y=262*Math.sin(a);
   g.font='600 25px Georgia';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff3ce';g.fillText(targetOrder[i],x,y+.8);
   const c=Math.cos(a+TAU/40),s=Math.sin(a+TAU/40);
   circle(g,262*c,262*s,1.7,'#8f7548');
   circle(g,287*c,287*s,2.4,'#ebc16f');
 }
 g.restore();
 for(const x of [33,607])for(const y of [33,607]){
  circle(g,x,y,13,ramp(g.createLinearGradient(x,y-12,x+3,y+12),'#c59254','#6f3514'),'#301911',3);
  seg(g,x-6,y+4,x+6,y-4,'#301814',2.5);
 }
}
function flight(g,x,y,id){
 const color=id?'#4cdbdc':'#f5bd52';
 g.save();g.translate(x,y);g.rotate(-.77-.18*Math.sin(x*.23));g.shadowOffsetY=6;g.shadowOffsetX=-2;g.shadowBlur=4;g.shadowColor='#0303139c';
 seg(g,0,0,20,0,'#e6e4c3',2.25);seg(g,18,0,39,0,'#43707b',7);seg(g,39,0,68,0,'#e9e7cc',3);
 for(let i=20;i<39;i+=4)seg(g,i,-3,i,3,'#bcc9b3',2);
 g.shadowBlur=0;g.shadowColor='transparent';
 poly(g,[[53,0],[64,-10],[79,-7],[79,7],[64,10]],color,'#392012',.85);
 seg(g,53,0,79,0,'#402e28',2);g.restore();
}
function sight(g,q){
 const {x,y}=q;
 circle(g,x,y,15,'#05152d56','#041722',4);
 circle(g,x,y,15,null,'#82ffef',2);circle(g,x,y,3,'#ffecc3','#34200b',1);
 for(let i=0;i<4;i++){const c=Math.cos(i*PI/2),s=Math.sin(i*PI/2);seg(g,x+10*c,y+10*s,x+22*c,y+22*s,'#052635',4);seg(g,x+10*c,y+10*s,x+22*c,y+22*s,'#82ffef',2)}
}
const css=`
:host{all:initial;position:fixed;inset:0;z-index:2147483090;background:#001016bc;color:#f8f3dd;display:grid;place-items:center;font:500 14px/1.35 system-ui,Arial,sans-serif;user-select:none;touch-action:none;overscroll-behavior:none}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
section{--gold:#ffe1a1;--mint:#8de2d3;background:linear-gradient(145deg,#102e39,#061923 70%);border:1px solid #d9ae6b7a;border-radius:19px;padding:15px 20px;width:min(96vw,966px);box-shadow:0 24px 80px #00111dcc}
header,main,footer,.bar,.tabs,.side{display:flex;align-items:center;justify-content:space-between;gap:10px}
header{padding-bottom:12px;border-bottom:1px solid #a6deda38}
b{font:normal 29px/1 Georgia,serif;letter-spacing:-.02em}
small{display:block;text-transform:uppercase;color:var(--gold);font:700 10px/1.6 system-ui;letter-spacing:.18em;margin-bottom:3px}
button{font:600 13px/1 system-ui;color:inherit;background:transparent;border:1px solid #accaaf4f;border-radius:8px;min-height:38px;padding:8px 14px;cursor:pointer;white-space:nowrap;touch-action:manipulation}
button:hover{background:#66c8ca23}button:focus-visible{outline:2px solid var(--gold)}
.tabs{border:1px solid #98bcb747;background:#06161d;border-radius:9px;padding:3px;gap:0;margin-left:auto}
.tabs button{border:0;min-height:31px;padding:8px 14px;color:#aec7c6;border-radius:6px}
button.on{background:var(--gold);color:#1d2a2e}
#leave{padding:0;width:39px;height:39px;font:normal 24px/1 Georgia,serif}
.bar{margin:11px 0;align-items:stretch}.side{flex:1;padding:8px 13px;border:1px solid #88acaa3b;border-radius:10px;background:#04171e99}
.side strong{font:700 14px/1.1 system-ui}.side span{font:normal 25px/1.1 Georgia;color:var(--gold);font-variant-numeric:tabular-nums}.side i{color:#92b4b5;font:600 10px/1 system-ui;display:block;margin-top:4px}
.side.up{border-color:#f3cf7aa3;box-shadow:inset 3px 0 var(--gold);background:#dfbc7112}
.side.other span{color:var(--mint)}.side.other.up{border-color:#82deceae;box-shadow:inset 3px 0 var(--mint);background:#4ba69614}
#rule{align-self:center;text-align:center;font-size:12px;color:#c4d4cd;min-width:110px}
#rule small{font-size:10px;letter-spacing:.12em;margin:0}
main{position:relative;background:#01171f;border-radius:11px;box-shadow:0 0 0 1px #d7b17952,0 7px 19px #020d145f;overflow:hidden;justify-content:center}
canvas{width:100%;height:100%;display:block;cursor:crosshair;touch-action:none}
#meter{height:4px;background:#ffdc85;width:0;position:absolute;bottom:0;left:0;box-shadow:0 0 10px #ffde8f;pointer-events:none}
#banner{position:absolute;bottom:7%;left:50%;max-width:95%;transform:translateX(-50%);border-radius:9px;background:#061f2dec;border:1px solid #ffd79f85;color:#ffe3a9;text-align:center;font:600 14px/1.3 system-ui;box-shadow:0 2px 10px #0005;padding:9px 16px;pointer-events:none;width:max-content}
#banner:empty{display:none}
footer{padding-top:13px}#help{font-size:13px;color:#c5dcda}
#help strong{color:#fff2ce;margin-right:6px}#reset{color:var(--gold)}
@media(max-width:610px),(max-height:570px){
 section{padding:9px 11px;border-radius:12px}header{padding-bottom:7px}b{font-size:23px}header small{font-size:8px;margin-bottom:1px}
 .tabs button{font-size:11px;padding:6px 9px;min-height:28px}
 .side{padding:6px 9px;gap:5px}.side strong{font-size:12px}.side i{font-size:9px}.side span{font-size:20px}
 #rule{min-width:76px;font-size:10px}#rule small{font-size:8px}.bar{gap:5px;margin:7px 0}#help{font-size:11px}#reset{padding:7px 10px;font-size:11px;min-height:34px}
 footer{padding-top:8px;gap:7px}#leave{height:34px;width:34px;min-height:34px}#banner{padding:7px 10px;font-size:12px}header{gap:7px}
}
@media(max-height:460px){
 header small,.side i{display:none}.side{padding:4px 9px}.bar{margin:5px 0}.side strong{line-height:1}.side span{font-size:17px}header{padding-bottom:4px}footer{padding-top:5px}#rule{display:flex;align-items:center;gap:5px}section{padding-top:5px;padding-bottom:5px}
}
@media(max-width:350px){b{font-size:18px}.tabs button{padding:5px 7px}.side strong{font-size:11px}.side i{font-size:8px}#rule{min-width:56px}}
`;
export function createSports({cue=()=>{},onClose=()=>{},onOpen=()=>{}}={}){
 let kind=null,host,shadow,frame,prevFocus,signal,field,g,back,rot=false,solo=true,side,score,over,s,w,h,sx,sy;
 let last=0,now=0,lastSound=-1,noticeEnd=0,pending=null,gesture=null;
 const $=id=>shadow.getElementById(id),isPool=()=>kind==='pool',rival=()=>side===1&&solo,
       person=j=>j===0?solo?'You':'Player 1':solo?'House':'Player 2';
 const tell=(text,sec=1.5)=>{$('banner').textContent=text;noticeEnd=now+sec};
 function later(sec,fn){pending={due:now+sec,fn}}
 function scores(){
  const a=isPool();
  for(let j=0;j<2;j++){
   const el=$('seat'+j);el.classList.toggle('up',side===j);
   el.querySelector('strong').textContent=person(j);
   el.querySelector('span').textContent=score[j];
   el.querySelector('i').textContent=over?side===j?'Winner':'Final':a?side===j?'On the cue':'Waiting':
    s.calls[j].length?s.calls[j].join('   ·   '):side===j?(s.round>3?'1 throw':'3 throws'):'Waiting';
  }
  $('rule').innerHTML=a?'<small>Race to 5</small>One per ball':'<small>Round '+Math.min(3,s.round)+' / 3</small>'+(s.round>3?'Shootout':'High score');
  $('help').innerHTML=over?'<strong>Match over</strong> Start another round or close the table.':
   rival()?'<strong>House turn</strong> Watch the '+(a?'shot.':'throw.'):
   a?'<strong>Drag back anywhere</strong> Release to shoot. Pocket a ball to go again.':
   '<strong>Hold to aim</strong> Release to throw. '+(s.round>3?'One dart each.':'Three darts per turn.');
  $('reset').textContent=over?'Play again':a?'Re-rack':'Restart';
 }
 function finish(){
  over=true;pending=null;side=score[0]>score[1]?0:1;scores();
  tell((solo&&side===0?'You win':person(side)+' wins')+'  ·  '+score[0]+' – '+score[1],Infinity);
  cue(solo&&side===1?'clap':'win');
 }
 function turn(){
  scores();
  if(!rival())return;
  if(isPool()){
    const shot=computer(s);if(!shot)return;
    s.angle=shot.angle;s.power=shot.power;
    later(1.12,()=>strike());
  }else{
    const n=targetOrder.indexOf([20,19,18,20,20][Math.floor(Math.random()*5)]),a=n*TAU/20;
    s.target={x:MID+144*Math.sin(a)+(Math.random()+Math.random()-1)*104,y:MID-144*Math.cos(a)+(Math.random()+Math.random()-1)*103};
    later(.9,()=>throwDart(reticle()));
  }
 }
 function reset(){
  now=last=noticeEnd=0;pending=null;gesture=null;score=[0,0];side=0;over=false;lastSound=-1;
  s=isPool()?{balls:rack(),angle:0,power:0,shot:false,contact:false,pots:[],knock:0,remain:0}:
   {round:1,darts:[],calls:[[],[]],target:{x:MID,y:MID},hold:false};
  for(const [id,val] of [['solo',solo],['duo',!solo]]){$(id).classList.toggle('on',val);$(id).setAttribute('aria-pressed',String(val))}
  $('meter').style.width='0%';tell('');scores();
 }
 function strike(){
  if(s.shot||over)return;
  const b=s.balls[0];
  b.vx=950*s.power*Math.cos(s.angle);b.vy=950*s.power*Math.sin(s.angle);
  s.power=0;s.shot=true;s.contact=false;s.pots=[];s.knock=0;s.remain=0;
  $('meter').style.width='0%';tell('');cue('step');
 }
 function settle(){
  s.shot=false;const foul=s.balls[0].out||!s.contact,qty=s.pots.length,who=side;
  if(foul){
    const scratch=s.balls[0].out;
    for(const b of s.pots)respot(b,s.balls);
    if(!scratch)respot(s.balls[0],s.balls);
    side=1-side;tell((scratch?'Scratch':'Missed every ball')+' · '+person(side)+(solo&&side===0?' shoot':' shoots'));cue('miss');
  }else if(qty){
    score[who]+=qty;
    if(score[who]>=5){finish();return}
    cue('cheers');tell('+'+qty+'  ·  '+(solo&&side===0?'Shoot again':person(side)+' goes again'));
  }else{
    side=1-side;tell(solo&&side===0?'Your shot':person(side)+' to shoot',.83);
  }
  s.angle=0;turn();
 }
 function reticle(){
  const a=rival()?16:11;
  return {x:s.target.x+a*Math.sin(now*2.26+.1)+4*Math.sin(now*4.1),y:s.target.y+a*Math.cos(now*3.6)+4*Math.sin(now*5.26)};
 }
 function throwDart(q){
  if(over||s.hold)return;
  const [v,label]=dartPoints(q.x,q.y);
  cue(v>=40?'cheers':v?'step':'miss');s.darts.push({...q,id:side});s.calls[side].push(v);
  score[side]+=v;tell(v?label+'  ·  +'+v:label,.76);scores();
  s.hold=true;
  const limit=s.round>3?1:3;
  later(s.darts.length===limit?1.12:.42,()=>{
   s.hold=false;
   if(s.darts.length===limit){
     if(side===1&&s.round>=3&&score[0]!==score[1]){finish();return}
     if(side===1){s.round++;s.calls=[[],[]]}
     side=1-side;s.darts=[];s.target={x:MID,y:MID};
     tell(s.round>3?'Tie · One dart each':(solo&&side===0?'Your turn':person(side)+' to throw'),.8);
   }
   turn();
  });
 }
 function draw(ts){
  if(!host)return;
  const dt=last?clamp((ts-last)/1000,0,.085):0;last=ts;
  if(document.hidden){frame=requestAnimationFrame(draw);return}
  now+=dt;
  if(now>noticeEnd&&noticeEnd){$('banner').textContent='';noticeEnd=0}
  if(pending&&now>=pending.due){const f=pending.fn;pending=null;f()}
  if(isPool()&&s.shot){
    s.remain+=dt;const n=s.pots.length;
    while(s.remain>=1/180){s.remain-=1/180;if(!roll(s,1/180)){settle();break}}
    if(s.pots.length>n)cue('clap');
    else if(s.knock>90&&now-lastSound>.17){cue('step');lastSound=now}
    s.knock=0;
  }
  // Table lacquer, board markings and felt grain are baked once.
  g.setTransform(sx,0,0,sy,0,0);
  if(rot){g.translate(H,0);g.rotate(Math.PI/2)}
  g.drawImage(back,0,0,w,h);
  if(isPool()){
   if(!s.shot&&!over)aimPool(g,s);
   for(const b of s.balls)if(!b.out)ball(g,b);
  }else{
   for(const b of s.darts)flight(g,b.x,b.y,b.id);
   if(!over&&!s.hold)sight(g,reticle());
  }
  frame=requestAnimationFrame(draw);
 }
 function fit(){
  const section=shadow.querySelector('section'),main=shadow.querySelector('main');
  main.style.height='0px';main.style.width='100%';main.style.margin='auto';
  const vw=innerWidth,vh=innerHeight;
  const small=vw<=610||vh<=570;
  rot=isPool()&&vh>vw*1.36&&vw<700;
  const ratio=rot?h/w:w/h;
  section.style.width=Math.min(vw-16,isPool()?966:716,Math.max(415,(vh-(small?157:232))*ratio+42))+'px';
  let box=main.getBoundingClientRect();
  const size=Math.max(96,Math.min(box.width/ratio,vh-section.getBoundingClientRect().height-20));
  main.style.height=size+'px';main.style.width=Math.round(size*ratio)+'px';
  box=main.getBoundingClientRect();
  const dpr=Math.min(2.5,window.devicePixelRatio||1);
  field.width=Math.max(2,Math.round(box.width*dpr));field.height=Math.max(2,Math.round(box.height*dpr));
  sx=field.width/(rot?h:w);sy=field.height/(rot?w:h);
 }
 function spot(e){
  const r=field.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
  return rot?[y*w,(1-x)*h]:[x*w,y*h];
 }
 function move(e){
  if(over||rival()||s.shot||s.hold)return;
  if(gesture&&e.pointerId!==gesture.id)return;
  const [x,y]=spot(e);
  if(isPool()){
   if(!gesture)return;
   const u=gesture.x-x,v=gesture.y-y;
   if(len(u,v)>.5)s.angle=Math.atan2(v,u);
   s.power=clamp(len(u,v)/181,0,1);
   $('meter').style.width=(100*s.power)+'%';
  }else s.target={x:clamp(x,30,610),y:clamp(y-(e.pointerType==='touch'?41:0),30,610)};
 }
 function down(e){
  if(e.button!==0||over||rival()||s.hold||s.shot||gesture)return;
  e.preventDefault();field.setPointerCapture(e.pointerId);
  const [x,y]=spot(e);gesture={x,y,id:e.pointerId};move(e);
 }
 function up(e){
  if(!gesture||e.pointerId!==gesture.id)return;
  move(e);gesture=null;
  if(!isPool()){throwDart(reticle());return}
  if(s.power>=.053)strike();
  else{s.power=0;$('meter').style.width='0%';tell('Pull farther to strike',1)}
 }
 function cancel(e){
  if(!gesture||e.pointerId!==gesture.id)return;
  gesture=null;if(isPool()){s.power=0;$('meter').style.width='0%'}
 }
 function keys(e){
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  e.stopImmediatePropagation();
  if(e.type==='keyup')return;
  if(e.key==='Escape'){e.preventDefault();close();return}
  if(e.key==='Tab')return;
  if((e.key==='Enter'||e.code==='Space')&&shadow.activeElement?.tagName==='BUTTON')return;
  e.preventDefault();if(over||rival()||s.shot||s.hold||gesture)return;
  const dx=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),dy=(e.key==='ArrowDown')-(e.key==='ArrowUp');
  const trigger=!e.repeat&&(e.key==='Enter'||e.code==='Space');
  if(isPool()){
   s.angle+=dx*(e.shiftKey?.005:.04);
   if(dy)s.power=clamp((s.power||.45)-dy*.06,.09,1);
   $('meter').style.width=(s.power*100)+'%';
   if(trigger){s.power=s.power||.62;strike()}
  }else{
   s.target.x=clamp(s.target.x+dx*8,30,610);s.target.y=clamp(s.target.y+dy*8,30,610);
   if(trigger)throwDart(reticle());
  }
 }
 function close(){
  if(!host)return;
  const before=kind;
  signal.abort();cancelAnimationFrame(frame);host.remove();host=kind=shadow=field=g=back=pending=gesture=s=null;
  if(prevFocus?.isConnected)prevFocus.focus?.({preventScroll:true});prevFocus=null;
  onClose(before);
 }
 function open(type){
  if(type!=='pool'&&type!=='darts')return false;
  if(host)close();kind=type;prevFocus=document.activeElement;
  host=document.createElement('div');host.dataset.tavernSports=kind;
  shadow=host.attachShadow({mode:'open'});signal=new AbortController();
  const scorePanel=i=>'<div class="side '+(i?'other':'')+'" id="seat'+i+'"><div><strong></strong><i></i></div><span></span></div>';
  shadow.innerHTML='<style>'+css+'</style><section aria-label="'+(isPool()?'Pool':'Darts')+'" role="dialog" aria-modal="true"><header><div><small>Tavern games</small><b>'+(isPool()?'Pocket Pool':'Pub Darts')+'</b></div><div class="tabs"><button id="solo">vs CPU</button><button id="duo">2 players</button></div><button id="leave" aria-label="Exit game">×</button></header><div class="bar">'+scorePanel(0)+'<div id="rule"></div>'+scorePanel(1)+'</div><main><canvas tabindex="0" aria-label="'+(isPool()?'Pull back anywhere to aim. Release to shoot.':'Hold to aim the dart. Release to throw.')+'"></canvas><div id="meter"></div><div id="banner" role="status"></div></main><footer><div id="help"></div><button id="reset"></button></footer></section>';
  document.body.append(host);field=shadow.querySelector('canvas');g=field.getContext('2d');
  w=isPool()?W:640;h=isPool()?H:640;
  back=document.createElement('canvas');back.width=w*2;back.height=h*2;
  const bg=back.getContext('2d');bg.scale(2,2);(isPool()?poolTable:board)(bg);
  $('leave').onclick=close;
  $('solo').onclick=()=>{if(!solo){solo=true;reset()}field.focus({preventScroll:true})};
  $('duo').onclick=()=>{if(solo){solo=false;reset()}field.focus({preventScroll:true})};
  $('reset').onclick=()=>{reset();field.focus({preventScroll:true})};
  field.onpointerdown=down;field.onpointermove=move;field.onpointerup=up;field.onlostpointercapture=field.onpointercancel=cancel;
  host.oncontextmenu=e=>e.preventDefault();
  for(const ev of ['pointerdown','pointerup','pointermove','touchstart','touchmove','touchend','mousedown','mouseup','click','wheel'])host.addEventListener(ev,e=>e.stopPropagation(),{signal:signal.signal});
  for(const ev of ['keydown','keyup'])window.addEventListener(ev,keys,{capture:true,signal:signal.signal});
  window.addEventListener('resize',fit,{signal:signal.signal});
  reset();fit();field.focus({preventScroll:true});frame=requestAnimationFrame(draw);onOpen(type);return true;
 }
 return {open,close,dispose:close,get active(){return !!host},get kind(){return kind}};
}
