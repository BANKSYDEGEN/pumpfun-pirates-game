// Load on approach. No changes to ordinary harbor simulation, fishing or coastal wrecks.
import * as T from 'three';
import {buildDiveSite} from './gardens.js';
export function createVisit(parent,low){
 let site=null,area=null,worker=null,timer=0,shown=false,failed=false;
 const eye=new T.Vector3(),point=new T.Vector3();
 function clear(){
   clearTimeout(timer);worker?.terminate();worker=null;area?.dispose();site=area=null;failed=shown=false;
 }
 function prepare(q){
   if(q===site)return;
   clear();site=q;
   function receive(data){
     if(site!==q||area||failed)return;
     clearTimeout(timer);worker?.terminate();worker=null;
     try{area=buildDiveSite(q,low,data);area.root.visible=false;parent.add(area.root)}
     catch(e){failed=true;console.warn('Using standard coastal wreck',e)}
   }
   function fallback(){
     if(q!==site||failed||area)return;
     clearTimeout(timer);worker?.terminate();worker=null;
     timer=setTimeout(()=>receive(undefined),0);
   }
   try{
     worker=new Worker(new URL('./bakeWorker.js',import.meta.url),{type:'module',name:'Dive terrain'});
     worker.onmessage=e=>receive(e.data);
     worker.onerror=e=>{e.preventDefault();fallback()};
     timer=setTimeout(fallback,8000);worker.postMessage({q:{id:q.id,seed:q.seed},low});
   }catch{fallback()}
 }
 let c=1,s=0;
 function local(p,x,y,z){
   const o=area.root.position,dx=x-o.x,dz=z-o.z;
   return p.set(dx*c-dz*s,y-o.y,dx*s+dz*c);
 }
 function show(q,anchor,cam,time,recovered){
   if(!area||site!==q||!anchor||Math.abs(anchor.y+16.85)>1){hide();return false}
   const obj=area.root;
   obj.position.set(anchor.x,anchor.y-.55,anchor.z);obj.rotation.y=q.yaw;
   c=Math.cos(q.yaw);s=Math.sin(q.yaw);shown=true;
   local(eye,cam.x,cam.y,cam.z);
   // A cold-load camera can arrive underneath a proposed wall. Keep the
   // simple wreck for that approach until the viewer is clear.
   if(!obj.visible&&area.blocked(eye.x,eye.y,eye.z,true)){shown=false;return false}
   obj.visible=cam.y<1.4;
   if(obj.visible)area.update(time,eye,recovered);
   return true;
 }
 function hide(){shown=false;if(area)area.root.visible=false}
 function blocked(x,y,z,cam){
   if(!area||!shown)return false;
   const p=local(point,x,y,z);
   return area.blocked(p.x,p.y,p.z,cam);
 }
 function floor(x,z){
   if(!shown)return -Infinity;
   const p=local(point,x,0,z),r=p.x*p.x+p.z*p.z;
   if(r>18.5*18.5)return -Infinity;
   const base=area.root.position.y;
   if(Math.abs(p.x)<.82&&Math.abs(p.z)<.54)return base+1.17;
   return base+.044+Math.min(.16,.004*r)*(.65+.33*Math.sin(p.x*.9+p.z*.7)+.22*Math.cos(p.x*1.3-p.z*.91));
 }
 return {prepare,show,hide,clear,blocked,floor,get live(){return shown}};
}
