// Tiled albedos use a light base to keep the painted timber and stone tints.
import * as T from '../../vendor/three-0.165.0/build/three.module.min.js';
const {PI,sin,cos,abs,min,max,floor}=Math,TAU=PI*2;
function rng(n){return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}
function board(w,h=w,read=false){
 const c=typeof document!=='undefined'?document.createElement('canvas'):new OffscreenCanvas(w,h);
 c.width=w;c.height=h;return c.getContext('2d',read?{alpha:false,willReadFrequently:true}:{alpha:false});
}
function map(g,name){
 const m=new T.CanvasTexture(g.canvas);m.name='tavern_'+name;
 m.wrapT=m.wrapS=T.RepeatWrapping;m.anisotropy=4;m.colorSpace=T.SRGBColorSpace;
 return m;
}
function gray(v){const n=floor(max(0,min(v,255)));return 'rgb('+n+','+n+','+n+')'}
function poly(c,p,fill,stroke,w=1){
 c.beginPath();c.moveTo(...p[0]);for(let i=1;i<p.length;i++)c.lineTo(...p[i]);c.closePath();
 if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
function line(c,a,b,ink,w){
 c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineWidth=w;c.strokeStyle=ink;c.stroke();
}
function disc(c,x,y,r,fill,stroke,w=1){
 c.beginPath();c.arc(x,y,r,0,TAU);
 if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
}
function grad(c,x,y,u,v,...colors){
 const g=c.createLinearGradient(x,y,u,v);colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g
}
// Overlapping the first and last samples puts the interpolation on a torus.
// Blend the octaves on the canvas so all the masonry can share a grain pass.
function cloud(w,h,r,octaves){
 // Only this scratch canvas is always read back. Leave the painted
 // output canvases on their original raster path.
 const c=board(w,h,true),src=board(1);
 let total=0;
 for(const [nx,ny,gain] of octaves){
   const n=nx+1;src.canvas.width=n;src.canvas.height=ny+1;
   const img=src.createImageData(n,ny+1),v=new Uint32Array(img.data.buffer);
   for(let y=0;y<ny;y++){for(let x=0;x<nx;x++)v[y*n+x]=0xff000000+floor(r()*256)*0x10101;v[y*n+nx]=v[y*n]}
   v.copyWithin(n*ny,0,n);
   src.putImageData(img,0,0);
   total+=gain;c.globalAlpha=gain/total;
   c.drawImage(src.canvas,-.5*w/nx,-.5*h/ny,(nx+1)*w/nx,(ny+1)*h/ny);
 }
 return c.getImageData(0,0,w,h).data;
}
function timber(c,r){
 const {width:w,height:h}=c.canvas,img=c.createImageData(w,h),d=img.data;
 const warp=cloud(w,h,r,[[2,6,70],[5,23,13],[13,55,4]]);
 const detail=cloud(w,h,r,[[5,30,34],[12,74,30],[33,130,28]]);
 const rings=new Float32Array(2048);
 for(let i=0;i<2048;i++){
   const q=TAU*i/2048,a=sin(q)+.34*sin(q*2)+.13*sin(q*5+1);
   rings[i]=15*a+6*sin(3*q)-34*max(0,-a-.54);
 }
 for(let y=0,j=0;y<h;y++)for(let x=0;x<w;x++,j+=4){
   const u=(x+.5)/w,v=(y+.5)/h;
   const dx=u-.315,dy=v-.569,ex=u-.814,ey=v-.298;
   const rr=dx*dx*222+dy*dy*86,ss=ex*ex*630+ey*ey*185;
   const warpV=(warp[j]-127.5)*.087/255;
   const rad=v+warpV-.087*dy/(.085+rr)-.069*ey/(.097+ss);
   const q=rad*22+sin(TAU*(v*3-u))*.12,t=min(rr,ss);
   let k=208+(r()-.5)*32+(detail[j]-127.5)*.36+rings[floor(q*2048)&2047];
   if(t<1.8)k+=(1-t/1.8)*(-92*max(0,1-2.1*t)+31*sin(28*t));
   d[j]=k+7;d[j+1]=k;d[j+2]=k-11;d[j+3]=255;
 }
 c.putImageData(img,0,0);
}
let weather;
function grain(c,kind){
 const {width:w,height:h}=c.canvas,r=rng(922);
 if(kind==='wood')return timber(c,r);
 const damask=kind==='fabric',brass=kind==='metal',plaster=kind==='plaster';
 if(weather?.width!==w){
   const n=cloud(w,h,r,[[5,6,28],[19,22,25],[61,63,21],[105,116,25],[197,200,16],[w,h,32]]);
   const noise=new Int8Array(w*h);
   for(let i=0;i<noise.length;i++)noise[i]=(n[i*4]-127.5)*.595;
   weather={width:w,noise};
 }
 const {noise}=weather,img=c.getImageData(0,0,w,h),d=img.data;
 const red=brass?7:damask?9:kind==='roof'?0:4;
 const blue=brass?-16:damask?-4:plaster?-7:kind==='roof'?4:0;
 for(let j=0,i=0;j<d.length;j+=4,i++){
   let k=noise[i],a=red,b=blue;
   if(brass){k-=1.35*max(0,-k-15);a+=min(0,k*.33);b-=min(0,k*.2)}
   if(damask)k=k*.76+((i^(i/w|0))&1?10:-10);
   d[j]+=k+a;d[j+1]+=k;d[j+2]+=k+b;
 }
 c.putImageData(img,0,0);
}
function blocks(c,slate){
 const rowCount=8,step=512/rowCount;
 c.fillStyle=gray(slate?82:119);c.fillRect(0,0,512,512);
 // Carry the overlapping tail of the preceding shingle course round the repeat.
 for(let y=rowCount-1;y>=(slate?-1:0);y--){
   const j=(y+rowCount)%rowCount,N=slate?7:4+(j%3===2?1:0),w=512/N,r=rng(713+j*3791);
   const cuts=Array.from({length:N},(_,i)=>((j%2)*.5+i+(r()-.5)*(slate?.1:.32))*w);
   for(let i=0;i<N;i++){
     const left=cuts[i],len=(i===N-1?cuts[0]+512:cuts[i+1])-left;
     for(const shift of [-512,0,512]){
       if(left+shift+len<0||left+shift>512)continue;
       const g=rng(3181+i*91+j*6452),h=step+(slate?8:0),base=202+g()*46;
       c.save();c.translate(left+shift,y*step);
       const a=slate?1:1.85,b=slate?0:2,u=len-a,v=h-2+g()*1.6;
       const chip=slate?1+g()*8:3+g()*6;
       const p=[[a,b+chip],[a+chip,b],[u*.32,b+g()*2],[u*.7,b+g()*2],[u-3,b],[u,b+5],
         [u-.45,h*.5],[u,v-chip],[u-chip,v-1],[u*.57,v-1.4*g()],[u*.54,v-3.8*g()],[u*.51,v],
         [a+chip,v],[a,v-chip]];
       poly(c,p,slate?grad(c,0,0,3,h,gray(114),gray(base*.93),gray(base+14),gray(base+24)):
        grad(c,0,1,len*.09,h,gray(base+12),gray(base),gray(base-14)),gray(slate?87:138),2.2);
       c.clip();
       poly(c,p,null,slate?'#2020209c':'#27272773',4.6);
       line(c,[a,b+5],[a,v-5],'#ffffff9e',3.9);
       line(c,[a+chip,b],[u-4,b],'#ffffffb4',4.5);
       line(c,[a+chip,v-2],[u-chip,v-2],slate?'#ffffffbb':'#ffffff38',2);
       line(c,[u-2,b+3],[u-1,v],'#00000065',2.5);
       for(let k=0;k<34;k++){
        const x=g()*len,z=g()*h,sz=3+g()*23;
        line(c,[x,z],slate?[x+1.5+g()*2,z+sz]:[x+sz,z-1-g()*5],g()>.5?'#00000012':'#ffffff49',.4+g()*1.7)
       }
       if(g()<.48){
          let x=g()*len,z=v;
          for(let k=0;k<5;k++){const nx=x+g()*12-5,ny=z-g()*8;
            line(c,[x,z],[nx,ny],'#32323272',.6+g()*.9);x=nx;z=ny}
       }
       c.restore();
     }
   }
 }
}
function velvet(c){
 c.fillStyle=gray(194);c.fillRect(0,0,512,512);
 for(let y=0;y<=8;y++)for(let x=-1;x<=8;x++){
  c.save();c.translate((x+y%2*.5)*64,y*64);
  c.beginPath();c.moveTo(0,-32);c.bezierCurveTo(9,-11,33,-18,31,0);
  c.bezierCurveTo(25,17,5,15,0,32);c.bezierCurveTo(-5,15,-25,17,-31,0);c.bezierCurveTo(-33,-18,-9,-11,0,-32);
  c.strokeStyle=gray(229);c.lineWidth=2.8;c.stroke();
  for(const sign of [-1,1]){
   c.save();c.scale(sign,1);c.beginPath();c.moveTo(0,18);c.bezierCurveTo(-4,0,-11,-8,0,-19);
   c.bezierCurveTo(5,-11,2,0,0,5);c.bezierCurveTo(9,-17,28,-6,17,2);
   c.bezierCurveTo(17,-3,8,-3,0,18);c.fillStyle=gray(225);c.fill();c.restore();
  }
  c.restore();
 }
}
let lastBoard;
// A repeat covers 8.4 m of flooring. Draw across the tile boundary so even
// the long scarf joints and their paired pins line up on the next repeat.
// This replaces several hundred boxes for the deck, stage and patio.
function decking(low){
 const scale=low?.5:1,c=board(1024*scale,512*scale),r=rng(71234);
 const oak=lastBoard?.width===1024*scale?lastBoard:surface('wood',low).image;
 c.scale(scale,scale);c.fillStyle='#231514';c.fillRect(0,0,1024,512);
 const colors=['#c58b60','#cc8c60','#b8744e','#ba7751','#bb7c53','#cf9066'];
 for(let row=0;row<12;row++){
  const y=row*512/12,h=512/12,offset=97+row%2*206+r()*58;
  const w=421+r()*168;
  for(let i=0;i<2;i++){
   const x=offset+i*w,len=i?1024-w:w;
   const color=colors[floor(r()*colors.length)],u=r()*oak.width*.29,v=r()*oak.height*.26;
   for(const dx of [-1024,0]){
    if(x+len+dx<0)continue;
    c.save();c.translate(x+dx,y);
    c.fillStyle=color;c.fillRect(.85,1,len-1.7,h-1.7);
    c.globalCompositeOperation='multiply';
    c.drawImage(oak,u,v,.69*oak.width,.73*oak.height,0,0,len,h);
    c.globalCompositeOperation='source-over';
    c.fillStyle=grad(c,0,0,0,h,'#1e0b0074','#fae1ae19','#ffde9d11','#250b0044');
    c.fillRect(0,0,len,h);
    line(c,[2,2],[len-2,2],'#ffc6798a',1.55);
    line(c,[2,2],[2,h-1],'#f7c37a77',1.6);
    for(const X of [9,len-9])for(const Y of [10,h-10]){
     disc(c,X,Y,2.1,'#412317','#f0b46680',.9);
     disc(c,X-.3,Y-.35,1.18,'#ab7747');
    }
    c.restore();
   }
  }
 }
 return map(c,'deck');
}
export function surface(type,low=false){
 if(type==='deck')return decking(low);
 const wood=type==='wood',scale=low?.5:1;
 const c=board((wood?1024:512)*scale,(wood?160:512)*scale);
 if(!c)return null;
 c.scale(scale,scale);
 c.fillStyle=gray(wood?208:211);c.fillRect(0,0,1024,512);
 if(type==='stone'||type==='roof')blocks(c,type==='roof');
 if(type==='fabric')velvet(c);
 if(type==='metal'||type==='plaster'){
  const r=rng(7351),metal=type==='metal';
  for(let i=0;i<(metal?980:1750);i++){
   const x=r()*512,y=r()*512,len=.18+13*r()**4;
   for(const u of x>498?[x,x-512]:[x])for(const v of y>498?[y,y-512]:[y]){
    line(c,[u,v],[u+len,v+len*(metal?.16:.67)],r()>.48?'#ffffff69':'#281d102c',.45+r()*(metal?.65:2.65));
   }
  }
 }
 grain(c,type);if(wood)lastBoard=c.canvas;return map(c,type);
}
// Brass-bound dance floor. Coordinates are measured in hundredths of a metre.
export function parquet(low=false){
 const size=low?512:1024,c=board(size),r=rng(4328);
 c.scale(size/1024,size/1024);c.translate(512,512);
 const wood=lastBoard?.width===size?lastBoard:surface('wood',low).image;
 const black='#281312',bronze='#9e542b',ivory='#fff1be',gold='#e9ab55',ink='#113337',jade='#2db5a8';
 const gilt=grad(c,-310,-430,375,405,'#9d5427','#f3c076','#a96226','#ffdc82','#ac5624','#efb15a','#844521');
 function circle(R,fill,stroke,w=1){disc(c,0,0,R,fill,stroke,w)}
 function repeat(n,f,offset=0){
  c.save();c.rotate(offset);for(let i=0;i<n;i++){f(i);c.rotate(TAU/n)}c.restore();
 }
 function stud(x,y,R){
   disc(c,x,y,R,black);
   disc(c,x,y-.65,R*.78,gold,bronze,1);
   disc(c,x-.23*R,y-.28*R,.3*R,ivory);
 }
 function tintWood(x,y,w,h,tint){
   c.fillStyle=tint;c.fillRect(x,y,w,h);
   c.globalCompositeOperation='multiply';c.drawImage(wood,x,y,w,h);c.globalCompositeOperation='source-over';
 }
 // Hardwood planks laid on the diagonal. Pegs and lip highlights pick out each joint.
 c.fillStyle=black;c.fillRect(-512,-512,1024,1024);
 c.save();c.rotate(PI/4);
 for(let row=-14;row<14;row++){
   for(let col=-3;col<3;col++){
    const x=(col+abs(row%2)*.5)*324,y=row*54;
    tintWood(x+1,y+1,322,52,['#985330','#904427','#ac5e37','#894123','#b26331'][floor(r()*5)]);
    line(c,[x+1,y+3],[x+320,y+3],'#ebb76877',1.4);
    for(const dx of [9,315])for(const dy of [11,43])disc(c,x+dx,y+dy,1.7,black);
   }
 }
 c.restore();
 // Bevelled border with curling corner work around a shell-shaped palmette.
 for(const [w,material,thickness] of [[1004,black,15],[1004,gilt,9],[984,black,4],[980,gold,1.8]]){
    c.strokeStyle=material;c.lineWidth=thickness;c.strokeRect(-w/2,-w/2,w,w)
 }
 repeat(4,()=>{
  c.save();c.translate(-468,-468);c.rotate(PI*.75);
  for(const sign of [-1,1]){
   c.save();c.scale(sign,1);
   c.beginPath();c.moveTo(0,-33);
   c.bezierCurveTo(15,-96,60,-68,84,-113);
   c.bezierCurveTo(110,-159,146,-158,138,-131);
   c.bezierCurveTo(128,-111,109,-128,123,-137);
   c.bezierCurveTo(134,-141,139,-127,130,-127);
   for(const [w,col] of [[9,black],[5,gold],[1.5,ivory]]){c.strokeStyle=col;c.lineWidth=w;c.stroke()}
   c.beginPath();c.moveTo(12,-59);c.bezierCurveTo(20,-111,57,-102,77,-145);
   c.bezierCurveTo(69,-89,35,-108,12,-59);c.fillStyle=gold;c.fill();
   c.restore();
  }
  for(let i=-3;i<=3;i++){
   c.save();c.translate(0,-97);c.rotate(i*.22);const h=65-abs(i)*6;
   poly(c,[[0,0],[-7,-h+12],[0,-h],[7,-h+12]],i%2?jade:ivory,black,1.7);
   c.restore();
  }
  stud(0,-96,9);
  poly(c,[[0,-22],[-13,0],[0,22],[13,0]],ink,gold,3);stud(0,0,7);
  c.restore();
 });
 circle(482,black,'#f2be80',2);
 circle(474,gilt,bronze,3);
 circle(465,ink,black,3);
 // Interlaced outer brass wire with inset dots of ivory.
 repeat(64,i=>{
   const h=.5*TAU/64;
   poly(c,[[0,-459],[447*sin(h),-447*cos(h)],[0,-434],[-447*sin(h),-447*cos(h)]],i%2?'#23605c':'#123033',gold,2);
   if(i%4===0)stud(0,-447,7.5);else disc(c,0,-447,2.8,i%2?'#75c7af':ivory);
 });
 circle(430,gilt,black,3);circle(421,'#431f18',ivory,2);
 repeat(128,i=>{
   line(c,[0,-418],[0,i%4===0?-395:i%2===0?-403:-409],i%4?gold:ivory,i%4?2:4);
 });
 circle(391,gilt,black,2);
 // Book-matched timber rays beneath the rose.
 circle(384,black);c.save();c.clip();
 repeat(32,i=>{
   const p=384*Math.tan(PI/32);
   c.save();poly(c,[[0,0],[-p,-384],[p,-384]],black);c.clip();
   c.rotate(PI/2);
   tintWood(-385,-p,389,2*p,i%2?'#bb6233':'#82381f');
   line(c,[-385,-p],[0,0],'#32160f',3);
   c.restore();
 },PI/32);
 c.restore();
 for(const [w,material,thickness] of [[345,black,5],[345,gold,2],[338,bronze,3],[271,gold,2],[259,gold,1],[206,gold,2]])circle(w,null,material,thickness);
 repeat(16,()=>{
   poly(c,[[0,-365],[-10,-343],[0,-319],[10,-343]],ink,gold,2);
   poly(c,[[0,-357],[-5,-343],[0,-329],[5,-343]],jade);
   stud(0,-294,5);
 },PI/16);
 // Sixteen inlaid leaves meet at a common polygon. Each half has a different
 // grain and catches the light along an engraved gold seam.
 repeat(16,i=>{
   const main=!(i%4),minor=i%2;
   const R=main?415:minor?244:322,d=159*sin(PI/16),h=159*cos(PI/16);
   const p=[[0,-R],[d,-h],[0,0],[-d,-h]];
   c.lineJoin='bevel';poly(c,p,black,black,10);
   const left=main?['#ffe686','#ffface','#ffe0a0']:minor?['#ffd582','#eeb361','#ffdd83']:['#36ac9f','#5ee1bf','#1a8179'];
   const right=main?['#b66525','#eea849','#813812']:minor?['#9d4821','#bb5e27','#75331d']:['#135c5a','#0d4349','#0c262c'];
   poly(c,[p[0],p[2],p[3]],grad(c,0,-R,-d,0,...left));
   poly(c,[p[0],p[1],p[2]],grad(c,0,-R,d,0,...right));
   poly(c,p,null,gold,3);line(c,p[0],p[2],ivory,1.4);
   if(!minor){
     poly(c,[[0,-R+67],[13,-h],[0,-86],[-13,-h]],main?ink:'#672f1a',gold,2);
     poly(c,[[0,-R+107],[7,-h],[0,-104],[-7,-h]],main?jade:ivory);
     stud(0,-h,6);
   }
 });
 circle(83,black,gold,2);circle(76,gilt);circle(68,ink,black,3);
 repeat(16,()=>stud(0,-59,4.8));
 circle(49,bronze,ivory,3);
 repeat(8,()=>{
   poly(c,[[0,-45],[17,-20],[0,-6],[-17,-20]],gold,black,1.5);
   poly(c,[[0,-45],[-17,-20],[0,-6]],ivory);
 });
 circle(25,ink,black,3);
 repeat(8,i=>poly(c,[[0,0],[0,-21],[15,-15]],['#43c3a8','#1da999','#17877a','#055b57','#0b4942','#29665e','#58e8c6','#bcede0'][i]));
 // Oil, fine scoring and tannin mottling extend through the inlay.
 c.globalAlpha=.36;c.globalCompositeOperation='multiply';
 for(let i=0;i<7;i++)c.drawImage(wood,-512,-512+i*148,1024,148);
 c.globalCompositeOperation='source-over';c.globalAlpha=1;
 for(let i=0;i<(low?3100:9000);i++){
   const x=r()*1024-512,y=r()*1024-512,k=1+24*r()**8;
   line(c,[x,y],[x+k*.76,y+k*(r()-.5)],r()>.59?'#ffeeb552':'#29100748',.3+r()*1.5);
 }
 return map(c,'parquet');
}
