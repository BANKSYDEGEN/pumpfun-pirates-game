import * as T from 'three';
import {iconUrl} from './slotMarks.js';
export const order=['seven','ruby','chest','doubloon','crown','skull','anchor'];
const turn=2*Math.PI;
export const PITCH=turn/7;
export const stopAngle=key=>((7-order.indexOf(key))%7)*PITCH;
export const displayedKeys=reels=>reels.map(m=>order[((-Math.round(m.rotation.x/PITCH)%7)+7)%7]);
const kits=new Map();
function texture(w,h,paint,low) {
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=low?1:4;
 paint(c.getContext('2d'),map);
 return new T.MeshBasicMaterial({map,toneMapped:false});
}
function resources(low){
 const tile=low?128:256;
 const band=texture(tile,7*tile,(c,map)=>{
  const g=c.createLinearGradient(0,0,tile,0);
  ['#8a592f','#f5d599','#fff6d7','#ffeec1','#bc874f'].forEach((s,i)=>g.addColorStop(i/4,s));
  c.fillStyle=g;c.fillRect(0,0,tile,7*tile);
  order.forEach((s,i)=>{
   const y=tile*i;c.fillStyle='#b18952';c.fillRect(0,y,tile,2);
   const img=new Image();img.onload=()=>{c.save();c.shadowColor='#502800aa';c.shadowBlur=7;c.shadowOffsetY=6;c.drawImage(img,tile*.061,y+tile*.061,tile*.878,tile*.878);c.restore();map.needsUpdate=true};
   img.src=iconUrl(s);
  });
 });
 const drum=new T.BufferGeometry(),v=[],uv=[],idx=[];
 const segments=low?8:12;
 for(let j=0;j<=7*segments;j++){
  const a=(j/segments-.5)*PITCH;
  for(const x of [-.108,.108]){v.push(x,-.238*Math.sin(a),.238*Math.cos(a));uv.push(x>0?1:0,1-j/(7*segments))}
  const n=2*j;if(j)idx.push(n-2,n,n-1,n-1,n,n+1);
 }
 drum.setAttribute('position',new T.Float32BufferAttribute(v,3));drum.setAttribute('uv',new T.Float32BufferAttribute(uv,2));drum.setIndex(idx);drum.computeVertexNormals();
 const sign=texture(1024,256,c=>{
  c.fillStyle='#0b2423';c.fillRect(0,0,1024,256);
  c.strokeStyle='#ba8b45';c.lineWidth=5;c.strokeRect(9,9,1006,238);
  c.fillStyle='#d2b978';c.textAlign='center';c.font='bold 32px Georgia';c.fillText('✦    T H E   G O L D E N   D O U B L O O N    ✦',512,70);
  const g=c.createLinearGradient(0,86,0,194);g.addColorStop(0,'#fffbe7');g.addColorStop(.58,'#ffe1a5');g.addColorStop(1,'#bf7628');c.fillStyle=g;c.font='bold 99px Georgia';c.fillText('TREASURE SLOTS',512,188,928);
 });
 const glass=texture(512,384,c=>{
  const shade=c.createLinearGradient(0,0,0,384);
  ['#150600f0','#30140080','#53260021','#ffffff05','#ffffff00','#160b0030','#12050090','#080300fd'].forEach((s,i)=>shade.addColorStop(i/7,s));
  c.fillStyle=shade;c.fillRect(0,0,512,384);
  c.fillStyle='#ffffff17';c.beginPath();c.moveTo(0,141);c.lineTo(0,105);c.lineTo(512,15);c.lineTo(512,22);c.fill();
  for(let x=0;x<=512;x+=512/3){const g=c.createLinearGradient(x-28,0,x+28,0);g.addColorStop(0,'#210c0000');g.addColorStop(.5,'#1a090086');g.addColorStop(1,'#210c0000');c.fillStyle=g;c.fillRect(x-28,0,56,384)}
 });
 glass.transparent=true;glass.depthWrite=false;
 const grain=texture(512,512,c=>{
  const im=c.createImageData(512,512);let seed=12;
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
   const f=x+7*Math.sin(.019*y+.01*x)+Math.sin(y*.053+x*.05),i=(y*512+x)*4;
   seed=seed*16807%2147483647;
   let a=154+14*Math.sin(.16*f)+8*Math.sin(.74*f)+7*Math.sin(2.3*f)+25*seed/2147483647;
   im.data.set([a,a*.425,a*.208,255],i);
  }c.putImageData(im,0,0);
 });
 grain.vertexColors=true;
 const bright=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
 const parts=[[],[]],gold='#cd8b3e',ink='#180e0a',light='#ffe39b';
 function add(geo,x,y,z,col,wood=false){
  const g=geo.index?geo.toNonIndexed():geo;g.translate(x,y,z);
  const c=new T.Color(col),rgb=[],p=g.attributes.position,n=g.attributes.normal;
  for(let i=0;i<p.count;i++){
   const a=p.getX(i),b=p.getY(i),u=n.getX(i),w=n.getY(i),d=n.getZ(i);
   let l=.55+.29*w+.19*d-.13*u;
   if(wood) l*=.57+.24*Math.cos(a*6+b*2);
   else if(col===gold||col===light)l+=Math.pow(.5+.5*Math.cos(a*17+b*9+u*4+w*7),6)*1.25+Math.pow(Math.max(0,d*.8+w*.56-u*.22),24)*1.6;
   else if(col==='#cb2113')l+=Math.pow(Math.max(0,d*.7+w*.58-u*.4),16)*3;
   rgb.push(c.r*l,c.g*l,c.b*l);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));parts[+wood].push(g);
 }
 const box=(x,y,z,w,h,d,c=gold)=>add(new T.BoxGeometry(w,h,d),x,y,z,c||'#fff',!c);
 const ball=(x,y,z,r,c)=>add(new T.SphereGeometry(r,low?6:8,low?4:5),x,y,z,c);
 const bar=(x,y,z,r,h,c,across=false)=>add(new T.CylinderGeometry(r,r,h,low?6:10).rotateZ(across?Math.PI/2:0),x,y,z,c);
 box(0,.45,-.015,.94,.9,.8,null);box(0,.07,0,1,.12,.88,ink);
 box(0,.14,0,.98,.035,.85);box(0,.49,.4,.76,.54,.034);box(0,.49,.42,.727,.51,.025,null);
 box(0,.95,.035,1,.14,.94,null);box(0,.89,.04,1.005,.022,.95);bar(0,1.016,.505,.012,1,gold,true);
 box(0,.954,.51,.32,.079,.012);box(0,.954,.518,.307,.065,.008,ink);
 box(0,1.39,-.115,.93,.86,.52,null);box(0,1.36,.16,.85,.7,.08,ink);
 for(const s of [-1,1]){
  box(s*.424,1.38,.24,.125,.81,.37,null);
  bar(s*.436,1.37,.431,.032,.73,gold);
  for(const y of [1.05,1.68])bar(s*.436,y,.431,.043,.043,light);
  for(const x of [.112,.34])bar(s*x,1.36,.429,.009,.505,gold);
  add(new T.ConeGeometry(.032,.047,3).rotateZ(s*Math.PI/2),s*.368,1.36,.47,light);
 }
 for(const y of [1.107,1.613]){box(0,y,.325,.743,.048,.26,ink);bar(0,y,.456,.012,.75,gold,true)}
 for(const y of [1.26,1.46])box(0,y,.462,.704,.003,.004,light);
 box(0,1.742,.075,1,.25,.76,null);box(0,1.742,.467,.887,.225,.035);
 box(0,1.889,.05,1.04,.055,.84,ink);bar(0,1.918,.461,.017,1.04,gold,true);
 for(let i=low?-4:-8;i<=(low?4:8);i++)ball(i*(low?.112:.056),1.885,.475,.012,'#fff6b2');
 for(let i=-1;i<=1;i++)box(i*.085,.955,.526,.061,.013,.01,gold);
 bar(.31,1.034,.417,.066,.028,gold);bar(.31,1.057,.417,.052,.03,'#cb2113');
 box(.509,1.12,.19,.09,.16,.18,ink);ball(.55,1.12,.21,.071,gold);
 function join(gs){
  const g=new T.BufferGeometry();
  for(const key of ['position','uv','color','normal'])g.setAttribute(key,new T.Float32BufferAttribute(gs.flatMap(t=>Array.from(t.attributes[key].array)),key==='uv'?2:3));
  return g;
 }
 return {drum,band,staticParts:[[join(parts[0]),bright],[join(parts[1]),grain],[new T.PlaneGeometry(.867,.207).translate(0,1.742,.486),sign],[new T.PlaneGeometry(.681,.484).translate(0,1.36,.455),glass]],
 shaft:new T.CylinderGeometry(.019,.026,.397,low?6:10).translate(0,.198,0),knob:new T.SphereGeometry(.066,low?8:12,low?5:8).translate(0,.402,0),brass:new T.MeshStandardMaterial({color:0xffc36a,metalness:.42,roughness:.23,emissive:0x734411}),red:new T.MeshStandardMaterial({color:0xec1711,roughness:.2,emissive:0x830503})};
}
export function machines(host,stations,low=false){
 if(!kits.has(low))kits.set(low,resources(low));
 const k=kits.get(low),bank=new T.Group();bank.name='Treasure bank';host.add(bank);
 const poses=stations.map(({id,x,y=0,z,yaw})=>{
  const root=new T.Group();root.name=id;root.position.set(x,y,z);root.rotation.y=yaw;bank.add(root);root.updateMatrix();
  const lever=new T.Group();lever.position.set(.55,1.12,.21);lever.rotation.x=.29;lever.add(new T.Mesh(k.shaft,k.brass),new T.Mesh(k.knob,k.red));root.add(lever);
  const reels=[-1,0,1].map((s,i)=>{const m=new T.Mesh(k.drum,k.band);m.position.set(.226*s,1.36,.212);m.rotation.x=stopAngle(['seven','crown','chest'][i]);root.add(m);return m});
  root.userData.treasure={lever,reels};return root;
 });
 for(const [geo,mat] of k.staticParts){
  const m=new T.InstancedMesh(geo,mat,poses.length);poses.forEach((o,i)=>m.setMatrixAt(i,o.matrix));m.computeBoundingSphere();bank.add(m);
 }
 return bank;
}
