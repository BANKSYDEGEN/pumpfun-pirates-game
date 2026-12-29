// Producer Ralph-HQ-Interior cumulative handoff (architecture only).
// The original render path remains available while Build Mode or a saved
// HQ edit is active. Keep token board placement and feed code in render.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HQ, HQ_WALK_DECKS, HQ_PROPS, HQ_TOWERS } from './site.js';
import { HQ_CHANDELIERS, HQ_LANTERNS } from './model.js';
import { hqNewParts } from './hqBuildingModel.js';
import { skyPhase, sunElevation } from '../skyCycle.js';
import { buildGatehouse } from './gatehouse.js';
import { buildExchangeHall } from './exchangeHall.js';
function buildParts(parts, low=false) {
 const group=new THREE.Group(),bins=new Map();
 for(const p of parts){if(p.detail&&low)continue;const geo=p.kind==='pill'?new THREE.CapsuleGeometry(p.h/2,p.w-p.h,4,low?8:12).rotateZ(Math.PI/2).scale(1,1,p.d/p.h):new THREE.BoxGeometry(p.w,p.h,p.d);geo.translate(p.x,p.y,p.z);(bins.get(p.c)||bins.set(p.c,[]).get(p.c)).push(geo);}
 for(const [c,geos] of bins){const geo=mergeGeometries(geos);geos.forEach(g=>g.dispose());group.add(new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color:c})));}
 return group;
}
let LOGO=null;function logo(low){return LOGO||(LOGO=new Promise(res=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>res(null);im.src='assets/skull_transparent.png';}));}
function flagMark(low){
 return new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(im);
   im.onerror=()=>resolve(logo(low));im.src='assets/pumpfun/flag_logo_'+(low?256:512)+'.webp';});
}
function fabric(low,base,trim,withLogo,aspect,extra,fray){const c=document.createElement('canvas');c.width=low?128:256;c.height=Math.round(c.width*aspect);const g=c.getContext('2d'),W=c.width,H=c.height;
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
 const paint=im=>{g.clearRect(0,0,W,H);g.fillStyle=base;g.fillRect(0,0,W,H);
  for(let x=0;x<W;x+=2){g.fillStyle=`rgba(0,0,0,${.05+.05*Math.sin(x*.9)})`;g.fillRect(x,0,1,H);}for(let y=0;y<H;y+=2){g.fillStyle='rgba(255,255,255,.025)';g.fillRect(0,y,W,1);}   // weave
  const fold=g.createLinearGradient(0,0,W,0);for(let i=0;i<=6;i++)fold.addColorStop(i/6,i%2?'rgba(0,0,0,.22)':'rgba(255,255,255,.06)');g.fillStyle=fold;g.fillRect(0,0,W,H);
  if(im){const s=fray?W*.984:Math.min(W*.79,H*.7),x=(W-s)/2,y=fray?(H-s)/2:H*.2;g.save();g.globalCompositeOperation='screen';g.drawImage(im,x,y,s,s);g.restore();}
  if(trim){
   if(!fray){
     g.strokeStyle='#c8a25a';g.lineWidth=.009*W;
     g.strokeRect(.082*W,.031*H,.836*W,.848*H);
     for(const y of [.102,.721]){
       g.beginPath();g.moveTo(.22*W,y*H);g.lineTo(.78*W,y*H);g.stroke();
       g.fillStyle=trim;g.beginPath();g.moveTo(.5*W,y*H-.082*W);g.lineTo(.567*W,y*H);g.lineTo(.5*W,y*H+.082*W);g.lineTo(.433*W,y*H);g.fill();
     }
   }
   g.fillStyle=trim;g.fillRect(0,0,W,W*.05);g.fillRect(0,0,W*.04,H);g.fillRect(W-W*.04,0,W*.04,H);if(!fray){g.clearRect(0,H*.915,W,H*.09);g.fillRect(0,H*.9,W,W*.084);for(let x=0;x<W;x+=W/12){g.beginPath();g.moveTo(x,H*.93);g.lineTo(x+W/24,H);g.lineTo(x+W/12,H*.93);g.fill();}}}
  if(fray){g.globalCompositeOperation='destination-out';for(let y=0;y<H;y+=3){const d=(Math.sin(y*1.7)*.5+.5)*W*.03+Math.random()*W*.02;g.fillRect(W-d,y,d,3);}for(let x=0;x<W;x+=3){const d=Math.random()*H*.02;g.fillRect(x,H-d,3,d);}g.globalCompositeOperation='source-over';}
  t.needsUpdate=true;};
 paint(null);if(withLogo)(fray?flagMark(low):logo(low)).then(im=>{try{paint(im);}catch(e){}});
 const m=new THREE.MeshLambertMaterial({map:t,side:THREE.FrontSide,transparent:!!fray,alphaTest:(fray||trim) ? .5 : 0});const u={value:0};
 m.onBeforeCompile=sh=>{sh.uniforms.uT=u;sh.vertexShader='uniform float uT;\nattribute vec2 aSw;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.z+=sin(uT*1.7+aSw.x*5.0+aSw.y*3.0)*0.07*'+(fray?'aSw.x * (1.85 + 0.6*sin(uT*1.28 + aSw.x*3.1))':'(1.0-aSw.y)')+';');};
 m.userData.tick=u;extra.push(m);return m;}
// two sheets back to back (front-face only): the back sheet has mirrored U and reversed winding, so the logo reads correctly from BOTH sides
function swayMesh(geo,mat){geo.setAttribute('aSw',geo.attributes.uv.clone());const back=geo.clone(),uv=back.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i));
 const ix=back.index.array;for(let i=0;i<ix.length;i+=3){const a=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=a;}back.computeVertexNormals();
 const g=new THREE.Group(),f=new THREE.Mesh(geo,mat),b=new THREE.Mesh(back,mat);f.onBeforeRender=()=>{mat.userData.tick.value=performance.now()/1000;};g.add(f,b);return g;}
function cloth(group,low,extra){const Y=HQ.floor,CEIL=Y+HQ.ceil,seg=low?2:6;
 const red=fabric(low,'#6e1a20','#d9a441',true,2.6,extra,false),green=fabric(low,'#173d2c','#d9a441',true,2.6,extra,false);
 for(const x of [-24.5,-12.5]) for(const [z,mt] of [[-44,red],[-52.5,green]]){const g=new THREE.PlaneGeometry(1.82,z===-44?3.52:2.88,low?8:24,seg);
  const pos=g.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setZ(i,.097*Math.sin(pos.getX(i)*12.7)*(.65+.35*pos.getY(i)/1.88));
  g.computeVertexNormals();g.translate(0,z===-44?-1.76:-1.44,0);const m=swayMesh(g,mt);m.position.set(x,CEIL-1.45,z);group.add(m);}
 const g=new THREE.PlaneGeometry(1.75,5.0,low?6:18,seg);const fabricPos=g.attributes.position;for(let i=0;i<fabricPos.count;i++)fabricPos.setZ(i,.064*Math.sin(10.9*fabricPos.getX(i))-.016*Math.cos(5.4*fabricPos.getX(i)));g.computeVertexNormals();g.translate(0,-2.5,0);const m=swayMesh(g,green);m.position.set(-11.8,Y+6.8,-29.25);group.add(m);}
function flags(group,low,extra){const Y=HQ.floor,TOP=Y+HQ.wallTop,mat=fabric(low,'#0b0b0c',null,true,1.0,extra,true),seg=low?5:12;
 const add=(w,h,x,y,z,ry)=>{const g=new THREE.PlaneGeometry(w,h,seg,seg>>1);g.translate(w/2,-h/2,0);const m=swayMesh(g,mat);m.position.set(x,y,z);m.rotation.y=ry;group.add(m);};

 for(const t of HQ_TOWERS)add(2.0,2.0,t.lx+.08,TOP+7.1,t.lz,0);}                                       // gun-tower flags
// Continuous plank and textile maps on the actual walk planes. Only the
// joinery has repeats. Wear, lamp colour and skirting shadows are evaluated
// in town metres so there is no checkerboard of light.
function deckShade(geo,low){
  const a=geo.attributes.position, v=[];
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),z=a.getZ(i);
    const wall=Math.min(x+32.4,-5-x,z+64.4,-30.6-z);
    const step=Math.abs(z-HQ.dais.lz1);
    const fade=.97-.51*Math.exp(-Math.max(0,wall)*1.91)-.32*Math.exp(-step*3);
    let lit=0;
    for(const [lx,lz] of HQ_LANTERNS)lit+=Math.exp(-((lx-x)**2+(lz-z)**2)/6.4);
    for(const lz of HQ_CHANDELIERS)lit+=Math.exp(-((x+18.5)**2+(lz-z)**2)/10);
    const gate=Math.exp(-((x+18.5)**2+(z+30)**2)/11)+Math.exp(-((x+5)**2+(z+44)**2)/7);
    let contact=1;
    if(z>-34||z<-61)for(const [,px,pz,w,d] of HQ_PROPS){
      const dx=Math.max(0,Math.abs(x-px)-w*.45),dz=Math.max(0,Math.abs(z-pz)-d*.45);
      contact*=1-.82*Math.exp(-8*(dx*dx+dz*dz));
    }
    const k=contact*fade*(.455+1.13*lit+.75*gate);
    v.push(k*(1-.23*gate),k*(.91+.04*gate),k*(.81+.44*gate));
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(v,3));
}
function hallFloor(group,low,extra){
 const cv=document.createElement('canvas'),N=low?512:1024;cv.width=cv.height=N;
 const g=cv.getContext('2d');
 let seed=171;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216;
 g.scale(N/1024,N/1024);
 g.fillStyle='#26130f';g.fillRect(0,0,1024,1024);
 for(let i=0;i<16;i++){
   const y=i*64;
   const cut=140+Math.floor(rand()*724);
   for(const [l,r] of [[0,cut],[cut,1024]]){
     g.save();g.beginPath();g.rect(l+.9,y+1,r-l-1.8,62.1);g.clip();
     const mid=['#84513a','#76422d','#915838','#7e4833','#88533b','#925a3e'][(rand()*6)|0];
     g.fillStyle=mid;g.fillRect(l,y,r-l,64);
     g.fillStyle='#14121a2c';g.fillRect(l,y,r-l,64);
     const knot=l+rand()*(r-l),v=y+19+rand()*26;
     for(let j=0;j<118;j++){
       const py=y+rand()*64;
       g.beginPath();g.moveTo(l,py);
       const f=.012+.006*rand(),amp=1+rand(),phase=rand()*.84+i;
       for(let x=l;x<=r+8;x+=8){
         const t=(x-knot)/48,u=(py-v)/15;
         const dy=Math.sin(x*f+phase)*amp+14*u*Math.exp(-t*t-u*u);
         g.lineTo(x,py+dy+(rand()-.5)*.95);
       }
       g.lineWidth=rand()*1.5+.34;
       g.strokeStyle=rand()<.4?'rgba(255,196,106,.076)':'rgba(33,9,3,.121)';g.stroke();
     }
     if(rand()<.67){
       for(let j=0;j<4;j++){
         g.beginPath();g.ellipse(knot,v,6+j*5,2+j*1.4,0,0,Math.PI*2);
         g.strokeStyle='rgba(45,9,2,.28)';g.stroke();
       }
     }
     const b=g.createLinearGradient(0,y,0,y+64);
     for(const [p,c] of [[0,'#080302ad'],[.049,'#ffcd7b4c'],[.12,'#ffe3ab0b'],[.77,'#2c090010'],[.98,'#2407034d']])b.addColorStop(p,c);
     g.fillStyle=b;g.fillRect(l,y,r-l,64);
     for(const x of [l+8,r-8])for(const v of [y+12,y+52]){
       g.fillStyle='#341c17';g.beginPath();g.arc(x,v,1.68,0,7);g.fill();
       g.fillStyle='#cf986a';g.fillRect(x-.9,v+1.52,1.93,.86);
     }
     g.restore();
   }
 }
 const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=low?4:8;
 const mat=new THREE.MeshLambertMaterial({map:t,vertexColors:true,emissive:0xbcbcbc,emissiveMap:t,emissiveIntensity:.4});extra.push(mat);
 const parts=[];
 const floor=(back,front,y,da)=>{
   const w=27.45,d=front-back;
   const geo=new THREE.PlaneGeometry(w,d,low?19:39,Math.ceil(d/(low?1.45:.74)));
   geo.rotateX(-Math.PI/2);geo.translate(-18.7,y,(back+front)/2);
   const a=geo.attributes.position,uv=geo.attributes.uv;
   for(let i=0;i<a.count;i++){
     const x=a.getX(i),z=a.getZ(i);uv.setXY(i,(da?x:z)/6.57,(da?z:x)/5.48);
   }
   deckShade(geo,low);parts.push(geo);
 };
 floor(HQ.dais.lz1,-30.59,HQ.floor+.034,false);
 floor(HQ.dais.lz0,HQ.dais.lz1+.04,HQ.floor+HQ.dais.rise+.04,true);
 const mesh=new THREE.Mesh(mergeGeometries(parts),mat);
 parts.forEach(g=>g.dispose());mesh.name='HQ heartwood';group.add(mesh);
}
// One padded textile atlas. The runner is tiled with a separate crossing
// panel, allowing a complete rose at the exact turn towards Hill Street.
function rugs(group,low,extra){
 const c=document.createElement('canvas');c.width=c.height=low?512:1024;
 const g=c.getContext('2d');g.scale(c.width/1024,c.height/1024);
 const gold='#eac076',chalk='#ffe3a2',rust='#af733b',sea='#146450',deep='#0d342f',dark='#081f22',jade='#298569';
 g.fillStyle='#0e2b21';g.fillRect(0,0,1024,1024);
 function poly(color,...p){g.fillStyle=color;g.beginPath();for(const [x,y] of p)g.lineTo(x,y);g.closePath();g.fill();}
 function gem(x,y,w,h,color){poly(color,[x-w,y],[x,y-h],[x+w,y],[x,y+h]);}
 function rose(x,y,r){
   g.save();g.translate(x,y);g.scale(r/150,r/150);
   for(const [a,color] of [[150,rust],[148,gold],[144,deep],[126,gold],[122,sea],[115,dark],[92,rust],[88,deep],[54,sea]]){
     g.beginPath();g.arc(0,0,a,0,7);g.fillStyle=color;g.fill();
   }
   for(let j=0;j<64;j++){g.rotate(Math.PI/32);g.fillStyle=j%4?rust:chalk;g.fillRect(-1.6,-142,3.2,j%4?7:13);}
   for(const v of [1,0])for(let j=0;j<8;j++){
     const b=v?8:15,h=v?74:j%2?96:120;
     g.save();g.rotate(Math.PI*(j+v*.5)/4);
     poly(v?jade:chalk,[0,-h],[-b,-b],[0,0]);poly(v?sea:rust,[0,-h],[b,-b],[0,0]);g.restore();
   }
   for(const [s,col] of [[19,gold],[14,deep],[8,chalk]]){g.fillStyle=col;g.beginPath();g.arc(0,0,s,0,7);g.fill();}
   g.restore();
 }
 function field(x,y,w,h){
   g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
   g.fillStyle='#105341';g.fillRect(x,y,w,h);
   for(let j=0;j<=8;j++)for(let i=0;i<=8;i++){
     const u=x+w/8*(i+(j%2)*.5-.25),v=y+h/8*j;
     gem(u,v,w/16,h/8,'#33705a');gem(u,v,w/16-3,h/8-5,'#105640');
     gem(u,v,2.9,4,'#ac9558');
   }
   g.restore();
 }
 function line(x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h);}
 function border(n,len){
   for(const [x,w,color] of [[0,58,deep],[4,5,rust],[9,3,chalk],[15,33,dark],[48,5,gold],[58,3,rust]])line(x,0,w,len,color);
   for(let j=0;j<n;j++){
     const y=(j+.5)*len/n;
     gem(31,y,15,24,rust);gem(31,y,11,20,gold);gem(31,y,7,13,deep);gem(31,y,3,5,jade);
   }
 }
 for(const y of [0,512]){
   g.save();g.translate(0,y);field(0,0,512,512);
   border(8,512);g.translate(512,0);g.scale(-1,1);border(8,512);g.restore();
 }
 rose(256,768,187);
 for(const y of [128,384]){gem(256,y,38,54,rust);gem(256,y,31,47,deep);gem(256,y,23,36,gold);gem(256,y,17,29,sea);gem(256,y,7,14,chalk);}
 // Weave around the perimeter of all six smaller rugs.
 g.save();g.translate(520,8);field(0,0,496,794);
 for(let i=0;i<2;i++){
   border(12,794);g.translate(496,0);g.rotate(Math.PI/2);border(8,496);g.translate(794,0);g.rotate(Math.PI/2);
 }
 rose(248,397,157);for(const y of [139,655]){gem(248,y,33,54,rust);gem(248,y,24,43,gold);gem(248,y,14,33,sea);}
 g.restore();
 // Woven highlights and slubs, anchored to the surface and mip filtered.
 for(let i=0;i<1024;i+=3){line(i,0,1,1024,'#020c1037');line(0,i,1024,1,'#ffda960f');}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=low?4:8;
 const mat=new THREE.MeshLambertMaterial({map:t,vertexColors:true,emissive:0xc1c1c1,emissiveMap:t,emissiveIntensity:.4});extra.push(mat);
 const parts=[];
 function tile(x,y,z,w,d,angle,kind){
   const geo=new THREE.PlaneGeometry(w,d,low?2:5,low?3:6);
   const uv=geo.attributes.uv;
   const [u,v,du,dv]=kind==='mat'?[521,9,494,792]:[1,kind==='rose'?513:1,510,510];
   for(let i=0;i<uv.count;i++)uv.setXY(i,(u+du*uv.getX(i))/1024,1-(v+dv*(1-uv.getY(i)))/1024);
   geo.rotateX(-Math.PI/2);geo.rotateY(angle);geo.translate(x,HQ.floor+y,z);
   deckShade(geo,low);parts.push(geo);
 }
 const deck=id=>HQ_WALK_DECKS.find(d=>d.id===id);
 const a=deck('hq_runner'),b=deck('hq_cross_runner');
 tile(a.lx,a.top,b.lz,2*a.hw,2*a.hw,0,'rose');
 for(const [l,r] of [[a.lz-a.hl,b.lz-a.hw],[b.lz+a.hw,a.lz+a.hl]]){
   const n=Math.round((r-l)/(2*a.hw)),d=(r-l)/n;
   for(let i=0;i<n;i++)tile(a.lx,a.top,l+(i+.5)*d,2*a.hw,d,0);
 }
 for(let i=0;i<5;i++)tile(b.lx-b.hw+(i+.5)*2*b.hw/5,b.top,b.lz,2*b.hl,2*b.hw/5,Math.PI/2);
 for(const d of HQ_WALK_DECKS)if(d.id.startsWith('hq_rug_'))tile(d.lx,d.top,d.lz,2*d.hl,2*d.hw,d.ry+Math.PI/2,'mat');
 const m=new THREE.Mesh(mergeGeometries(parts),mat);m.name='HQ knotted runners';
 parts.forEach(g=>g.dispose());group.add(m);
}
// [post-hq-castle] casino damask above the mahogany wainscot: ONE 256 px canvas pattern (128 on phones), lit Lambert, one merged mesh
function damask(group,low){const n=low?256:512,c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d'),k=n/512;
 // emerald tone-on-tone damask (the casino's motif family): ogee medallions on a half-drop lattice, gilt hairline, soft vertical sheen
 const bg=x.createLinearGradient(0,0,n,0);bg.addColorStop(0,'#0b302e');bg.addColorStop(.5,'#12463e');bg.addColorStop(1,'#0b302e');x.fillStyle=bg;x.fillRect(0,0,n,n);
 const med=(cx,cy,s)=>{x.save();x.translate(cx*k,cy*k);x.scale(k*s,k*s);
  x.fillStyle='#1a544a';x.beginPath();x.moveTo(0,-118);x.bezierCurveTo(70,-80,92,-20,0,118);x.bezierCurveTo(-92,-20,-70,-80,0,-118);x.fill();
  x.fillStyle='#216055';for(const sy of [-1,1]){x.beginPath();x.moveTo(0,sy*20);x.bezierCurveTo(40,sy*40,60,sy*90,0,sy*104);x.bezierCurveTo(-60,sy*90,-40,sy*40,0,sy*20);x.fill();}
  for(const sx of [-1,1]){x.beginPath();x.moveTo(sx*8,0);x.bezierCurveTo(sx*40,-28,sx*72,-8,sx*62,18);x.bezierCurveTo(sx*48,36,sx*22,16,sx*8,0);x.fill();}
  x.fillStyle='#417468';x.beginPath();x.arc(0,0,16,0,7);x.fill();x.fillStyle='#1a544a';x.beginPath();x.arc(0,0,8,0,7);x.fill();
  x.strokeStyle='rgba(214,164,74,0.45)';x.lineWidth=2.2;x.beginPath();x.moveTo(0,-118);x.bezierCurveTo(70,-80,92,-20,0,118);x.bezierCurveTo(-92,-20,-70,-80,0,-118);x.stroke();
  x.fillStyle='rgba(214,164,74,0.55)';for(const [dx,dy] of [[0,-128],[0,128],[0,-60],[0,60]]){x.beginPath();x.arc(dx,dy,3.2,0,7);x.fill();}x.restore();};
 for(const [cx,cy] of [[128,128],[384,384],[384,-128],[128,640],[-128,384],[640,384]])med(cx,cy,1);
 for(const [cx,cy] of [[384,128],[128,384],[384,640],[640,128],[-128,128],[128,-128]])med(cx,cy,.42);
 x.strokeStyle='rgba(214,164,74,0.18)';x.lineWidth=1.4*k;for(let i=-1;i<=2;i++){x.beginPath();x.moveTo(i*256*k,0);x.lineTo((i*256+512)*k,n);x.stroke();x.beginPath();x.moveTo((i*256+512)*k,0);x.lineTo(i*256*k,n);x.stroke();}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;
 const Y=HQ.floor,y0=Y+1.62,y1=Y+7.18,h=y1-y0,geos=[];
 const panel=(w,px,pz,ry)=>{const g=new THREE.PlaneGeometry(w,h);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/1.8,uv.getY(i)*h/1.8);g.rotateY(ry);g.translate(px,(y0+y1)/2,pz);geos.push(g);};
 const X0=HQ.lx0+.62,X1=HQ.lx1-1.02,Z0=HQ.lz0+.62,Z1=HQ.lz1-.62,D=HQ.hillDoor;
 panel(Z1-Z0,X0,(Z0+Z1)/2,Math.PI/2);panel(X1-X0,(X0+X1)/2,Z0,0);
 for(const [a,b] of [[Z0,D.lz-D.w/2-.3],[D.lz+D.w/2+.3,Z1]])panel(b-a,X1,(a+b)/2,-Math.PI/2);
 for(const [a,b] of [[X0,HQ.door.lx-HQ.door.w/2-.5],[HQ.door.lx+HQ.door.w/2+.5,X1]])panel(b-a,(a+b)/2,Z1,Math.PI);
 const mat=new THREE.MeshLambertMaterial({map:t,emissiveMap:t,emissive:0xf8ebda});
 const m=new THREE.Mesh(mergeGeometries(geos),mat);
 geos.forEach(g=>g.dispose());
 // Light the fabric through its own weave without washing out the surface.
 m.name='hq_damask';
 let next=0;
 m.onBeforeRender=()=>{
   const now=performance.now();
   if(now<next)return;
   next=now+500;
   mat.emissiveIntensity=.08+.32*hqNightAmount();
 };
 group.add(m);}
// [post-hq-castle] casino-style warmth with ZERO realtime lights: unlit flame cores + painted additive light pools on the floor,
// walls and ceiling (one 128 px gradient shared by every pool, all merged into ONE mesh).
function glow(group,low){
 const flames=hqNewParts().filter(p=>p.glow);if(flames.length){const g=buildParts(flames.map(p=>({...p,detail:false})),false);g.traverse(o=>{if(o.material){const c=o.material.color;o.material.dispose();o.material=new THREE.MeshBasicMaterial({color:c,toneMapped:false});}});group.add(g);}
 const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),r=x.createRadialGradient(64,64,2,64,64,64);
 r.addColorStop(0,'rgba(248,241,225,0.12)');r.addColorStop(.4,'rgba(244,239,225,0.055)');r.addColorStop(1,'rgba(244,239,225,0)');x.fillStyle=r;x.fillRect(0,0,128,128);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const Y=HQ.floor,geos=[];
 const pool=(w,px,py,pz,rx,ry)=>{const g=new THREE.PlaneGeometry(w,w);g.rotateX(rx);g.rotateY(ry);g.translate(px,py,pz);geos.push(g);};
 for(const z of HQ_CHANDELIERS){pool(11,-18.5,Y+.085,z,-Math.PI/2,0);if(!low)pool(6,-18.5,Y+HQ.ceil-.02,z,Math.PI/2,0);}
 for(const [px,pz] of HQ_LANTERNS){const s=px<-18?1:-1,wx=s>0?-32.25:-5.15;pool(5,px,Y+.085,pz,-Math.PI/2,0);}   // BANKSY t339u: no glow patches on the wall boards
 pool(10,HQ.board.lx,Y+HQ.dais.rise+.07,-61.8,-Math.PI/2,0);
 const m=new THREE.Mesh(mergeGeometries(geos),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2}));geos.forEach(g=>g.dispose());m.renderOrder=2;group.add(m);}
export const hqNightAmount=(p=skyPhase())=>{const e=sunElevation(p),t=Math.min(1,Math.max(0,(e+.05)/.3));return 1-t*t*(3-2*t);};

export function buildHQFinish(low=false){
 const group=new THREE.Group();group.name='HQ producer architecture';const extra=[];
 try{
   group.add(buildGatehouse(low,logo(low)),buildExchangeHall(low));
   for(const fn of [cloth,flags,rugs,hallFloor])fn(group,low,extra);
   damask(group,low);glow(group,low);
 }catch(e){
   group.traverse(o=>{o.geometry?.dispose?.();o.material?.map?.dispose?.();o.material?.dispose?.();});
   for(const m of extra){m.map?.dispose?.();m.dispose?.();}
   throw e;
 }
 return group;
}
