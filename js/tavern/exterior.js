// The full Kraken hall, games and cast are intentionally lazy. This Harbor
// exterior uses the same parcel, openings and main roof datum as that hall,
// so a fresh voyage (or a captain who never leaves their ship) still sees it.
import * as T from 'three';
import {Kit,M} from '../island/kit.js';
import {doors,walls} from './layout.js';
const PI=Math.PI,H=PI/2,oak=0x68371e,honey=0x975335,tar=0x311820,blue=0x14414e,
      green=0x13594e,cream=0xffe9ae,brass=0xf0b854,slate=0x36515c;
export const TAVERN_EXTERIOR='Gilded Kraken exterior';
export function syncTavernExterior(parent,detail){
 // Set both representations from the same decision. No frame with duplicate
 // roofs, and a failed/delayed lazy import always leaves a building in place.
 const face=parent?.getObjectByName(TAVERN_EXTERIOR);
 if(face)face.visible=!detail;
}
export function tavernDetailVisible(available,dist,low=false){
 return !!available&&Number.isFinite(dist)&&dist<(low?90:138);
}
export function createTavernExterior(parent,{mats,out}) {
 const k=new Kit();
 const box=(x,y,z,w,h,d,c,ry=0,rx=0,rz=0,mat=0,bucket='toon')=>k.add(new T.BoxGeometry(w,h,d),c,{m:M(x,y,z,ry,rx,rz),outline:false,mat,bucket});
 const cyl=(x,y,z,a,b,h,c,mat=0,bucket='toon')=>k.add(new T.CylinderGeometry(a,b,h,8,1),c,{m:M(x,y,z),outline:false,mat,bucket});
 function face(p,ix,c,mat=0){
  // Give both faces their own winding and normals so the top stays snow-
  // coated by the Harbor shader while the underside is correctly shaded.
  const pos=[];for(let i=0;i<ix.length;i+=3){const [a,b,c]=ix.slice(i,i+3);for(const j of [a,b,c,a,c,b])pos.push(...p.slice(j*3,j*3+3));}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();
  k.add(g,c,{outline:false,mat});
 }
 function post(x,z,h,w=.39){
  box(x,h/2,z,w,h,w,oak,0,0,0,2);
  box(x,.28,z,w+.14,.48,w+.14,tar,0,0,0,2);
  for(const y of [.62,h-.58,h-.17])box(x,y,z,w+.09,.09,w+.09,brass);
 }
 // Main deck and open terrace; actual floor/ramp heights and collisions are
 // still supplied by parcel.js/layout.js, never by the proxy.
 box(0,-.33,0,30,.49,26,0xd3b898,0,0,0,3);
 box(0,-.068,0,30,.114,26,oak,0,0,0,2);
 box(19,-.33,7.5,8,.49,11,0xd3b898,0,0,0,3);
 box(19,-.068,7.5,8,.114,11,oak,0,0,0,2);
 for(const [x,z,w,d] of walls){
  const side=w<d,run=Math.max(w,d),u=side?0:1,v=side?1:0;
  const panel=(a,b,y,h,th,ink,mid=0,bucket='toon')=>box(x+u*(a+b)/2,y,z+v*(a+b)/2,side?th:b-a,h,side?b-a:th,ink,0,0,0,mid,bucket);
  panel(-run/2,run/2,.34,.68,.48,0xcfb596,3);
  panel(-run/2,run/2,.94,.58,.4,blue);
  panel(-run/2,run/2,2.68,2.8,.32,green);
  panel(-run/2,run/2,5.45,2.64,.39,blue);
  for(const y of [1.25,4.13,5.98])panel(-run/2,run/2,y,.20,.56,honey,2);
  for(const y of [4.29,5.83])panel(-run/2,run/2,y,.055,.52,brass);
  const n=Math.max(1,Math.round(run/4.3)),r=run/n;
  for(let i=0;i<=n;i++){
   const a=-run/2+i*r;post(x+a*u,z+a*v,6.92);
   if(i===n||r<1.82)continue;
   const m=a+r/2;
   const U=x+u*m,V=z+v*m,sideYaw=side?H:0;
   const point=(a,h,b)=>[U+u*a+v*Math.sign(x)*b,h,V+v*a+u*Math.sign(z)*b];
   const blank=z< -12.9&&Math.abs(U)<7||x>14&&V<5||x< -14&&V< -4;
   for(const [w,c,b] of [[.55,blue,.24],[.29,brass,.264]])box(...point(0,5.06,b),w,w,.05,c,sideYaw,0,PI/4);
   if(blank){
     box(...point(0,2.68,.19),r-.67,2.41,.095,0x173e42,sideYaw);
     for(const sign of [-1,1])box(...point(0,2.68,.28),Math.hypot(r*.72,2.2),.17,.084,honey,sideYaw,0,sign*Math.atan2(2.2,r*.72));
     box(...point(0,2.68,.335),.59,.59,.081,brass,sideYaw,0,PI/4);
     panel(m-r*.24,m+r*.24,5.06,.65,.42,0xc68e43,0,'glow');
     continue;
   }
   box(...point(0,1.063,.349),r*.66,.324,.366,oak,sideYaw);
   box(...point(0,1.18,.522),r*.661,.056,.055,brass,sideYaw);
   for(let p=-2;p<=2;p++)box(...point(p*r*.126,1.268,.514),r*.135,.201,.211,p%2?0x528534:0x355c27,sideYaw,0,.21*p);
   panel(m-r*.31,m+r*.31,2.75,1.8,.36,tar,2);
   panel(m-r*.27,m+r*.27,2.75,1.56,.39,0xb98a48);
   panel(m-r*.24,m+r*.24,5.06,.65,.42,0xc68e43,0,'glow');
   for(const s of [-1,1])panel(m+s*r*.12-.045,m+s*r*.12+.045,2.75,1.62,.44,oak);
   panel(m-r*.27,m+r*.27,2.75,.07,.44,oak);
   panel(m-r*.28,m+r*.28,5.06-.04,.08,.45,honey);
  }
 }
 for(const {x,z,yaw:a,w} of doors){
  const X=(u,b=0)=>x+Math.cos(a)*u+Math.sin(a)*b,Z=(u,b=0)=>z-Math.sin(a)*u+Math.cos(a)*b;
  box(x,5.54,z,w,2.63,.42,blue,a);
  box(x,4.31,z,w+.44,.42,.71,oak,a,0,0,2);
  box(X(0,.95),5.66,Z(0,.95),w+1.59,.18,1.98,slate,a,.22,0,4);
  box(X(0,1.89),5.43,Z(0,1.89),w+1.62,.21,.16,oak,a,0,0,2);
  box(X(0,.43),4.98,Z(0,.43),w-.12,.82,.12,tar,a,0,0,2);
  for(const s of [-1,1]){
   post(X(s*w/2),Z(s*w/2),5.54,.55);
   const L=X(s*w/2,.57),R=Z(s*w/2,.57);
   cyl(L,2.69,R,.208,.169,.424,0xffc461,0,'glow');
   cyl(L,2.441,R,.196,.162,.094,brass);
   cyl(L,3.011,R,.064,.266,.21,oak);
   cyl(L,2.893,R,.261,.233,.065,brass);
   for(const d of [-1,1]){
     box(X(s*w/2+d*.17,.657),2.689,Z(s*w/2+d*.17,.657),.036,.47,.054,tar,a);
     box(X(s*w/2),3.774+d*.14,Z(s*w/2),.797+.117*d,.126,.969,honey,a);
   }
  }
  // Elliptical gold arch of the real three-metre opening.
  const p=[],ix=[];
  for(let i=0;i<=10;i++){
   const ang=PI*i/10;
   for(const r of [0,.19]){
    p.push(X((w*.5-.27+r)*Math.cos(ang),.31),2.9+(1.13+r)*Math.sin(ang),Z((w*.5-.27+r)*Math.cos(ang),.31));
   }
   if(i){let u=i*2;ix.push(u-2,u-1,u,u,u-1,u+1);}
  }
  face(p,ix,brass);
 }
 // The exact 12.25m roof ridge, teal gables, lane-facing cross gables and
 // lantern cupola make the familiar skyline read clearly even from a mast.
 const peak=12.25,tilt=Math.atan(.36);
 for(const s of [-1,1]){
  box(8.01*s,peak-2.88,0,17.1,.3,28.5,slate,0,0,-s*tilt,4);
  box(15.86*s,6.27,0,.34,.5,28.6,honey,0,0,0,2);
  box(16.03*s,6.18,0,.08,.077,28.58,brass);
 }
 for(const z of [-13,13]){
  face([-15,6.68,z,15,6.68,z,0,12.08,z],[0,1,2],blue);
  for(let i=-6;i<=6;i++)box(i*2,9.36-Math.abs(i)*.36,z,.22,5.54-Math.abs(i)*.72,.42,oak,0,0,0,2);
 }
 for(const side of [-1,1]){
  const z=side===1?8.5:0,x=side*16.44,g=(y,u,b=0)=>[x+side*b,y,z+u];
  face([...g(6.25,-3.64),...g(6.25,3.64),...g(8.86,0)],[0,1,2],0x165158);
  for(const s of [-1,1])face([...g(8.94,0,-7),...g(8.94,0,.35),...g(6.21,s*3.8,.35),...g(6.21,s*3.8,-.42)],[0,1,2,2,3,0],slate,4);
  box(...g(7.27,0,.20),.14,.90,1.18,0xffbf6c,0,0,0,0,'glow');
 }
 box(0,7.91,13.44,10,1.75,.35,tar,0,0,0,2);
 for(const side of [-1,1]){
   box(0,7.91+side*.812,13.633,10.02,.092,.08,brass);
   box(side*4.792,7.91,13.65,.472,.472,.09,brass,0,0,PI/4);
   box(side*3.472,7.91,13.64,2.01,.089,.086,brass);
   box(side*1.627,9.299,13.42,2.406,.238,.21,honey,0,0,-side*.35);
 }
 box(0,9.502,13.58,1.21,1.21,.168,brass,0,0,PI/4);
 box(0,9.502,13.71,.894,.894,.143,blue,0,0,PI/4);
 box(0,12.29,0,.68,.47,28.92,brass);
 cyl(0,12.27,1,1.32,1.48,.9,oak,2);
 cyl(0,12.72,1,1.57,1.43,.17,brass);
 cyl(0,13.41,1,1.19,1.19,1.23,0xffbd66,0,'glow');
 for(let i=0;i<8;i++)box(1.19*Math.cos(i*PI/4),13.41,1+1.19*Math.sin(i*PI/4),.18,1.32,.18,tar,i*PI/4,0,0,2);
 cyl(0,14.08,1,1.68,1.55,.16,brass);
 cyl(0,14.37,1,1,1.72,.49,0x38716d,4);
 cyl(0,15.06,1,.12,1,.89,0x38716d,4);
 for(const z of [2.12,12.88]){
  const d=z<7?1:-1;
  for(let i=0;i<8;i++){
   const v=i/8,q=(i+1)/8;
   face([15.46,5.69+.18*v,z+d*(4.87*v+.21),22.88,4.34,z,15.46,5.69+.18*q,z+d*(4.87*q+.21)],[0,1,2],i%2?cream:0x0f716a);
  }
  for(const x of [15.5,17.87,20.37,22.88])post(x,z,x===22.88?4.02:1.13,.23);
 }
 const group=k.build(mats,out);group.name=TAVERN_EXTERIOR;group.userData.noMerge=true;
 // Purely representational: no selectable Build Mode pieces or saved IDs.
 group.traverse(o=>{delete o.userData.kitItems;o.userData.noMerge=true;if(o.isMesh)o.name='Kraken exterior '+o.userData.bucket;});
 // Small shared wordmark, not the expensive tavern board/instrument system.
 if(typeof document!=='undefined'){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
  const ctx=canvas.getContext('2d');
  if(ctx){
   ctx.fillStyle='#311820';ctx.fillRect(0,0,512,96);
   ctx.strokeStyle='#c38e3e';ctx.lineWidth=5;ctx.strokeRect(4,4,504,88);
   ctx.font='bold 43px Georgia, serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffe9ae';
   ctx.fillText('THE GILDED KRAKEN',256,49);
   const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
   const mat=new T.MeshBasicMaterial({map,toneMapped:false});
   const service=document.createElement('canvas');service.width=512;service.height=96;
   const sc=service.getContext('2d');sc.drawImage(canvas,0,0);
   sc.fillStyle='#113944';sc.fillRect(7,7,498,82);sc.font='bold 53px Georgia, serif';
   sc.textAlign='center';sc.textBaseline='middle';sc.fillStyle='#ffe9ae';sc.fillText('RUM & MUSIC',256,50);
   const small=new T.CanvasTexture(service);small.colorSpace=T.SRGBColorSpace;
   const music=new T.MeshBasicMaterial({map:small,toneMapped:false});
   for(const [x,y,z,w,h,a] of [[0,7.91,13.72,9.5,1.45,0],[-15.50,4.98,0,4.7,.70,-H],[0,4.98,13.52,4.7,.70,0],[15.50,4.98,8.5,3.7,.70,H],[-10,4.98,-13.50,4.7,.70,PI]]){
    const sign=new T.Mesh(new T.PlaneGeometry(w,h),z===13.52?music:mat);sign.position.set(x,y,z);sign.rotation.y=a;sign.userData.noMerge=true;group.add(sign);
   }
  }
 }
 group.visible=true;parent.add(group);return group;
}
