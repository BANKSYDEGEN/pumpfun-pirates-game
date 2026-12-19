// Render-only weather exclusion volumes. Shared by rain and snow; no geometry, physics, or changes to weather authority.
import { Vector4 } from 'three';
export const ROOF_LIMIT=4;
export const privateRoomWeather=(harbor,house,hull)=>!!(harbor&&(house?.inHouse||hull?.inHull));
export const roofGLSL=`
uniform int uRoofCount;
uniform vec4 uRoofFrame[${ROOF_LIMIT}];
uniform vec4 uRoofBound[${ROOF_LIMIT}];
bool underRoof(vec3 p){
  for(int i=0;i<${ROOF_LIMIT};i++){
    if(i>=uRoofCount)break;
    vec4 b=uRoofBound[i];
    if(p.y<b.z||p.y>b.w)continue;
    vec4 r=uRoofFrame[i];
    vec2 q=p.xz-r.xy;
    if(abs(dot(q,r.zw))<b.x&&abs(dot(q,vec2(-r.w,r.z)))<b.y)return true;
  }
  return false;
}`;
export function makeRoofUniforms(){
 return {uRoofCount:{value:0},uRoofFrame:{value:Array.from({length:ROOF_LIMIT},()=>new Vector4())},
   uRoofBound:{value:Array.from({length:ROOF_LIMIT},()=>new Vector4())}};
}
export function makeRoofSelection(){
 return {len:0,rooms:new Array(ROOF_LIMIT),dist:new Float32Array(ROOF_LIMIT)};
}
export function nearbyRoofs(ha,rooms,out){
 out.len=0;if(!ha)return out;
 for(const r of rooms){
   const dx=ha.x-r.x,dz=ha.z-r.z,dy=Math.max(0,ha.y-r.ceil,r.y0-ha.y);
   if(Math.abs(dx)>r.hw+r.hd+22||Math.abs(dz)>r.hw+r.hd+22||dy>16)continue;
   const u=Math.max(0,Math.abs(dx*r.ux+dz*r.uz)-r.hw),v=Math.max(0,Math.abs(-dx*r.uz+dz*r.ux)-r.hd),d=u*u+v*v+dy*dy*2;
   if(d>22**2)continue;
   let j=out.len;
   while(j>0&&d<out.dist[j-1])j--;
   if(j>=ROOF_LIMIT)continue;
   for(let i=Math.min(out.len,ROOF_LIMIT-1);i>j;i--){out.dist[i]=out.dist[i-1];out.rooms[i]=out.rooms[i-1];}
   out.dist[j]=d;out.rooms[j]=r;out.len=Math.min(out.len+1,ROOF_LIMIT);
 }
 return out;
}
export function writeRoofs(uniforms,selection){
 const n=selection?.len||0;
 uniforms.uRoofCount.value=n;
 for(let i=0;i<n;i++){
  const r=selection.rooms[i];uniforms.uRoofFrame.value[i].set(r.x,r.z,r.ux,r.uz);
  uniforms.uRoofBound.value[i].set(r.hw,r.hd,r.y0,r.ceil);
 }
}
