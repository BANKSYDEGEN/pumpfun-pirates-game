// Foot-space centres surveyed from the chart. East is +x and south is +z.
export const SOUTH_ON=typeof location==='undefined'||!/[?&]southCoast=0(?:&|$)/.test(location.search);
export const THORN={id:'thornwatch',name:'Thornwatch',x:304,z:68,y:16.25,pad:16,fade:31,clear:18,icon:'thornwatch',w:17.2,d:20,entry:[5.4,11]};
export const WATCH={x:10.1,z:-1.55};
export const EMBER={id:'cape_ember',name:'Blacksmith',x:132,z:516,y:6.94,pad:11,fade:25,clear:14,icon:'cape_ember',w:13,d:11,entry:[WATCH.x+1.85,WATCH.z]};
export const BELL={id:'bell_bone',name:'Pilly Island',x:-330,z:560,y:6.12267828,pad:11,fade:15,clear:12,icon:'bell_bone',w:13,d:11,entry:[0,3]};
function islandLight(id,name,x,z,yaw){
 return {id,name,x,z,yaw,light:true,clear:12,entry:[8.8*Math.cos(yaw),-8.8*Math.sin(yaw)]};
}
export const STAR=islandLight('southstar_lh','Southstar Light',420,560,Math.PI);
// Point the landing at the Crimson Trail pier (492,-156), clear of both digs.
export const CRIMSON=islandLight('crimson_lh','Crimson Light',560,-420,Math.atan2(-264,-68));
export const COAST_LIGHTS=SOUTH_ON?[STAR,CRIMSON]:[];
export const STATIONS=SOUTH_ON?[THORN,EMBER,BELL]:[];
export const SOUTH_LIST=SOUTH_ON?[...STATIONS,...COAST_LIGHTS]:[];
export function gradeSouth(s,x,z,h){
 // Keep the separate landing level without changing the trail or the hillside.
 const dx=x-s.x,dz=z-s.z;
 const d=s===EMBER?Math.hypot(dx-Math.max(0,Math.min(dx,3.6)),dz):Math.hypot(dx,dz);
 if(d>=s.fade)return h;
 if(d<=s.pad)return s.y;
 const u=(d-s.pad)/(s.fade-s.pad);
 return s.y+(h-s.y)*u*u*(3-2*u);
}
export function clearSouth(x,z){
 for(const s of SOUTH_LIST)if(Math.abs(x-s.x)<s.clear&&(x-s.x)**2+(z-s.z)**2<s.clear**2)return true;
 return false;
}
// Same spiral and apron as the original Sandbar light. Sample the dry outer
// end of the causeway in the actual door direction on each individual islet.
export function sandbarSpec(id,x,z,yaw,H){
 const y=H(x,z)-.15,entryR=.16*14+.2+3.40+2.45;
 const entryY=H(x+Math.cos(yaw)*entryR,z-Math.sin(yaw)*entryR)+.035-y;
 const walk=typeof location==='undefined'||!/[?&]sandbarStairs=0(?:&|$)/.test(location.search);
 return {id,x,y,z,opts:{height:14,style:'stone',base:'apron',baseR:4.6,hut:false,yaw,seed:5,...(walk?{sandWalk:{entryY}}:{})}};
}
export function southLight(H,s){return sandbarSpec(s.id,s.x,s.z,s.yaw,H);}
