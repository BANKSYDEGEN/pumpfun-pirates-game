// The four active trade halls author permanent close and distant roof slabs
// in the same local frames. Survey their structure, not awnings, signs or
// decorative furniture, which remain on the existing ground colliders.
// No Build Mode pieces, collider IDs or rendering buffers are added.
import { TRADE_ROW_ON, TRADE_SITES, TRADE_Z } from './tradeConfig.js';
import { onTop, topY } from './climbTops.js';

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
function hip(eave,peak,xEdge,zBack,zFront,ridge,zRidge,x,z){
 const along=xEdge-ridge;
 const tx=along>0?clamp((xEdge-Math.abs(x))/along):1;
 const tz=z>=zRidge?clamp((zFront-z)/(zFront-zRidge)):clamp((z-zBack)/(zRidge-zBack));
 return eave+(peak-eave)*Math.min(tx,tz);
}
function linear(knots,x){
 const u=Math.abs(x);
 for(let i=1;i<knots.length;i++){
   if(u<=knots[i][0]){
     const [a,y]=knots[i-1],[b,z]=knots[i];
     return y+(z-y)*clamp((u-a)/(b-a));
   }
 }
 return null;
}
const shipCrest=[[0,11.87],[.89,11.735],[1.627,11.21],[2.37,10.176],[3.31,9.48],[4.96,9.06],[5.6,9.06]];
// Survey parameters and solid interior ceilings come from each hall builder.
export const TRADE_ROOF_SURVEYS=Object.freeze({
 outfit_store:{x:10.18,back:-12.18,front:6.55,eave:9.595,max:12.8,grade:.69,ceiling:5.20,
   at(x,z){
     const h=hip(9.595,12.63,10.18,-12.18,6.55,5.72,-3,x,z);
     return Math.max(h,Math.abs(z+3)<=.075&&Math.abs(x)<=5.72?12.705:-Infinity);
   }},
 ship_store:{x:11.179,back:-6,front:6.47,eave:8.683,max:12.1,grade:1.93,ceiling:8.18,
   at(x,z){
     let h=hip(8.683,11.258,11.179,-6,6.47,8.16,0,x,z);
     if(Math.abs(z)<=.114&&Math.abs(x)<=8.275)h=Math.max(h,11.3495);
     if(z>=5.79&&z<=6.38)h=Math.max(h,linear(shipCrest,x)??-Infinity);
     return h;
   }},
 marketplace:{x:9.15,back:-6.23,front:6.52,eave:9.06,max:12.02,grade:1.32,ceiling:4.50,
   at(x,z){
     let h=hip(9.06,11.35,9.15,-6.23,6.52,5.5,-.22,x,z);
     if(Math.abs(z+.22)<=.065&&Math.abs(x)<=5.5)h=Math.max(h,11.415);
     if(z>=5.32&&Math.abs(x)<=3.5) h=Math.max(h,11.01+(1.68-Math.abs(x))*Math.tan(.483)+.103/Math.cos(.483));
     return h;
   }},
 fishmarket:{x:16.49,back:-6.87,front:6.87,eave:7.55,max:12.26,grade:.80,ceiling:4.49,
   at(x,z){
     // The long wings are the two actual tilted boxes. The raised
     // central loft pitches across X; take the higher slab at the valley.
     let h=-Infinity;
     const u=Math.abs(x),v=Math.abs(z),c=Math.cos(.377),s=Math.sin(.377);
     if(u>=3.98&&u<=16.50&&v<=3.195+3.51*c+.111*s)
       h=8.685+Math.tan(.377)*(3.195-v)+.111/c;
     const q=Math.cos(.533),r=Math.sin(.533);
     if(u<=2.34+2.723*q+.108*r&&v<=6.8775)
       h=Math.max(h,10.63+Math.tan(.533)*(2.34-u)+.108/q);
     // The extreme front/back corners beyond a wing's slab are not roof.
     return Number.isFinite(h)?h:null;
   }}
});

export function createTradeRoofWalk({CO,streetY,toF,enabled=TRADE_ROW_ON}){
 const sites=enabled&&CO?.COAST_ON?TRADE_SITES.flatMap(s=>{
   const r=TRADE_ROOF_SURVEYS[s.id],a=CO.t2wYaw(0),c=Math.cos(a),sn=Math.sin(a);
   // Fish market has physically separate wing and loft slabs. Represent
   // their actual overhangs, not one enclosing rectangle spanning air.
   const wingZ=3.195+3.51*Math.cos(.377)+.111*Math.sin(.377),
     loftX=2.34+2.723*Math.cos(.533)+.108*Math.sin(.533);
   const ranges=s.id==='fishmarket'?[
     [-16.5,-3.98,-wingZ,wingZ],[-loftX,loftX,-6.8775,6.8775],[3.98,16.5,-wingZ,wingZ]
   ]:[[-r.x,r.x,r.back,r.front]];
   return ranges.map(([left,right,back,front])=>{
     const cx=(left+right)/2,cz=(back+front)/2,[x,z]=CO.t2w(s.lx+cx,TRADE_Z+cz);
     return {x,z,hx:(right-left)/2,hz:(front-back)/2,c,s:sn,y0:streetY+r.ceiling,
       y1:streetY+r.max,eave:streetY+r.eave,grade:r.grade,roofWalk:true,walkTop:true,
       profile:r,site:s,
       copingY(fx,fz){
         const [u,v]=CO.w2t(fx,fz),h=r.at(u-s.lx,v-TRADE_Z);
         return h===null?Infinity:streetY+h;
       }};
   });
 }):[];
 function find(fx,fz){
   if(!sites.length)return null;
   for(const o of sites)if(onTop(o,fx,fz)&&Number.isFinite(o.copingY(fx,fz)))return o;
   return null;
 }
 function local(x,z){return find(...toF(x,z));}
 function at(fx,fz,y,probe=false){
   if(!Number.isFinite(y))return null;
   const o=find(fx,fz);if(!o)return null;
   const h=topY(o,fx,fz);
   return y>=h-(probe?.015:.35)?o:null;
 }
 function floor(x,z,y){
   if(!Number.isFinite(y))return null;
   const [fx,fz]=toF(x,z),o=at(fx,fz,y);
   return o?topY(o,fx,fz):null;
 }
 function block(x,z,y,px,pz){
   if(!Number.isFinite(y))return null;
   const [fx,fz]=toF(x,z),o=find(fx,fz);
   if(!o){
     // The padded legacy ground wall can protrude beyond a sloped roof's
     // visual edge. During a true above-eave sweep, clear just that short
     // .47m perimeter margin, never a lower/adjacent building.
     for(const q of sites)if(onTop(q,fx,fz,.47)){
       const [u,v]=CO.w2t(fx,fz),r=q.profile,
         x=clamp(u-q.site.lx,-r.x+.006,r.x-.006);
       let back=r.back,front=r.front;
       if(q.site.id==='fishmarket'&&Math.abs(x)>4.76){back=-6.46;front=6.46;}
       const z=clamp(v-TRADE_Z,back+.006,front-.006),h=r.at(x,z);
       if(h!==null&&y>=streetY+h-.015)return false;
     }
     // A roof-to-outside step should be allowed to fall, not snag on the
     // original unbounded shop wall. Only the previous roof's overhang.
     if(px!=null){const [a,b]=toF(px,pz),prior=find(a,b);
       if(prior&&onTop(prior,fx,fz,.47)&&y>=topY(prior,a,b)-.04)return false;}
     return null;
   }
   const h=topY(o,fx,fz),prev=px==null?null:local(px,pz);
   if(y>=h-.015||prev?.site===o.site&&y>=topY(prev,...toF(px,pz))-.04&&y>=h-.35)return false;
   // Retain the exact ground interior and door rules. Above the actual
   // ceiling, the upper storey/roof body is solid until cleared.
   if(y+1.76>o.y0)return true;
   return null;
 }
 function ceiling(x,z,y){
   if(!Number.isFinite(y))return null;
   const [fx,fz]=toF(x,z),o=find(fx,fz);
   if(!o||y>=o.y0)return null;
   const [u,v]=CO.w2t(fx,fz);
   if(Math.abs(u-o.site.lx)>=o.site.w/2-.25||v<=TRADE_Z+6-(o.site.depth||12)+.25||v>=TRADE_Z+5.75)return null;
   return o.y0;
 }
 function clip(out,hx,hy,hz){
   const roof=floor(hx,hz,hy-1.5);
   if(roof===null||hy<roof+.25)return;
   const dx=out.x-hx,dy=out.y-hy,dz=out.z-hz,n=Math.ceil(Math.hypot(dx,dy,dz)/.16);
   for(let i=1;i<=n;i++){
     const f=i/n,x=hx+dx*f,z=hz+dz*f,h=hy+dy*f,[a,b]=toF(x,z),o=find(a,b);
     if(o&&h<topY(o,a,b)+.18){
       const t=Math.max(.035,(i-1)/n);out.set(hx+dx*t,hy+dy*t,hz+dz*t);return;
     }
   }
 }
 return {at,floor,block,ceiling,clip,sites};
}
