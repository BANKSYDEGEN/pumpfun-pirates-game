// Connected, single V9 plait. Preserve the original woven topology, UVs,
// expression/scalp, tie and rig. Refine only the lower connected hair shell.
// No procedural strand meshes, textures, new draw calls or per-frame work.
import { BufferAttribute } from 'three';

export const PLAIT_NEUTRAL=128;
export const plaitTone=code=>1+(code-PLAIT_NEUTRAL)*(.66/255);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const STEP=.018;
function profile(P,L) {
  const bins=Array.from({length:56},()=>[Infinity,-Infinity,Infinity,-Infinity]);
  for(let i=0;i<P.count;i++){
    if(L.getX(i)<.95)continue;
    const y=P.getY(i),x=P.getX(i),z=P.getZ(i);
    if(y<.28||y>.77)continue;
    const j=Math.round(y/STEP);
    for(let k=Math.max(0,j-1);k<=Math.min(bins.length-1,j+1);k++){
      const b=bins[k];b[0]=Math.min(b[0],x);b[1]=Math.max(b[1],x);b[2]=Math.min(b[2],z);b[3]=Math.max(b[3],z);
    }
  }
  let last=null;for(let j=0;j<bins.length;j++){if(Number.isFinite(bins[j][0]))last=bins[j];else if(last)bins[j]=last.slice();}
  last=null;for(let j=bins.length-1;j>=0;j--){if(Number.isFinite(bins[j][0]))last=bins[j];else if(last)bins[j]=last.slice();}
  return bins.map((b,i)=>{
    let a=[0,0,0,0],n=0;
    for(let d=-2;d<=2;d++){const q=bins[clamp(i+d,0,bins.length-1)],w=3-Math.abs(d);if(!Number.isFinite(q[0]))continue;for(let j=0;j<4;j++)a[j]+=w*q[j];n+=w;}
    return n?[.5*(a[0]+a[1])/n,.5*(a[2]+a[3])/n,Math.max(.012,.5*(a[1]-a[0])/n),Math.max(.012,.5*(a[3]-a[2])/n)]:[0,-.15,.04,.04];
  });
}
function at(bins,y){
  const t=clamp(y/STEP,0,bins.length-1),j=Math.floor(t),f=t-j,a=bins[j],b=bins[Math.min(j+1,bins.length-1)];
  return a.map((v,k)=>v*(1-f)+b[k]*f);
}
export function refineFemalePlait(P,N,L,C) {
  if(!P||!N||!L||!C||![27268,8346].includes(P.count)||[N,L,C].some(a=>a.count!==P.count))return null;
  const result=P.clone(),normal=N.clone(),tone=new Uint8Array(P.count*3),bins=profile(P,L);
  for(let i=0;i<P.count;i++)tone[i*3]=PLAIT_NEUTRAL;
  const shape=(x,y,z,w)=>{
    const [cx,cz]=at(bins,y);
    const t=w*(1-smooth(y,.61,.78));
    // Taper below the nape and draw the traditional tied end up from the
    // knee without touching the scalp. Rounded lobes retain depth.
    const sx=1-.15*t,sz=1+.075*t;
    return [cx+(x-cx)*sx,y+.082*w*(1-smooth(y,.315,.78)),cz+(z-cz)*sz,sx,sz];
  };
  for(let i=0;i<P.count;i++){
    const w=L.getX(i),y=P.getY(i),x=P.getX(i),z=P.getZ(i);
    if(w<=0||y>=.78)continue;
    const Q=shape(x,y,z,w);
    result.setXYZ(i,Q[0],Q[1],Q[2]);
    // Inverse transpose of the local taper/length Jacobian. Keep the
    // authored normal away from this shell instead of smoothing the face.
    const h=.00015,A=shape(x,y-h,z,w),B=shape(x,y+h,z,w),dx=(B[0]-A[0])/(2*h),dy=(B[1]-A[1])/(2*h),dz=(B[2]-A[2])/(2*h);
    const nx=N.getX(i)/Q[3],nz=N.getZ(i)/Q[4],ny=(N.getY(i)-nx*dx-nz*dz)/Math.max(.64,dy),ln=Math.hypot(nx,ny,nz)||1;
    normal.setXYZ(i,nx/ln,ny/ln,nz/ln);
    // A restrained, intrinsic occlusion/strand relief. Follow the actual
    // interlocking convex/concave surface, not the old unreliable tint
    // atlas and not a synthetic zigzag stripe. This multiplies albedo
    // under normal scene light: no emission or screen-facing floor.
    if(C.getX(i)<.5)continue; // original tie and skin remain untouched
    const [cx,cz,rx,rz]=at(bins,y),u=(x-cx)/rx,v=(z-cz)/rz,r=Math.hypot(u,v),rad=Math.hypot(x-cx,z-cz)||1;
    const facing=clamp((N.getX(i)*(x-cx)+N.getZ(i)*(z-cz))/rad,-1,1);
    const ridge=smooth(r,.6,1.06)*smooth(facing,.14,.86);
    const fold=(1-smooth(r,.47,.91))*(.52+.48*(1-smooth(facing,.05,.76)));
    const seam=w*smooth(y,.295,.325)*(1-smooth(y,.69,.77));
    tone[3*i]=Math.round(clamp(PLAIT_NEUTRAL+seam*(52*ridge-108*fold),20,184));
    // Continuous original bind-space comb. The diagonal normal to the
    // interwoven strand direction follows alternating left/right lobes,
    // smooth near the center seam and along the taper. Preserve phase
    // through garment drape and skinning; never sample the old patchy UV.
    const side=Math.sqrt((x-cx)*(x-cx)+.000037);
    const comb=side-.78*(y-.47)*smooth(y,.415,.495)+.15*(z-cz)+.0035*Math.sin(53*y+11*x);
    tone[3*i+1]=Math.round(255*clamp(.5+comb/.36,0,1));
    tone[3*i+2]=Math.round(255*seam);
  }
  // Duplicated UV corners share exactly the same shaded weave signal, so
  // a dye change cannot reveal seams. Shape itself is coordinate-driven.
  const sums=new Map(),keys=new Array(P.count);
  for(let i=0;i<P.count;i++)if(L.getX(i)>.01&&P.getY(i)<.78&&C.getX(i)>.5){
    const key=[P.getX(i),P.getY(i),P.getZ(i)].map(x=>Math.round(x*20000)).join(',');keys[i]=key;
    const b=sums.get(key)||[0,0,0,0];b[0]+=tone[3*i];b[1]+=tone[3*i+1];b[2]+=tone[3*i+2];b[3]++;sums.set(key,b);
  }
  for(let i=0;i<keys.length;i++)if(keys[i]){const a=sums.get(keys[i]);for(let k=0;k<3;k++)tone[3*i+k]=Math.round(a[k]/a[3]);}
  return {position:result,normal,relief:new BufferAttribute(tone,3,true)};
}
