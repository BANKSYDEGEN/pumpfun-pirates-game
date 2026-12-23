// Waterfall Hill. Coordinates in the same metre space as H and zipLines.
// Keep water, walk height, the map and scenery tied to one shoreline.
export const SUMMIT = Object.freeze({
  x:-212, z:-244, rx:17, rz:14, y:67.2, lipZ:-204, lipX:-206, lipWidth:12,
  landingY:68.3, castle:[-228,-212], skull:[-192,-216],
});
const clamp = t => Math.min(1, Math.max(0,t));
const ease = (a,b,v) => { const t=clamp((v-a)/(b-a)); return t*t*(3-2*t); };
const lerp = (a,b,t) => a+(b-a)*t;
const blend = (a,b,width) => {
  const k = Math.max(0,width-Math.abs(a-b))/width;
  return Math.min(a,b)-width*k*k*.25;
};

export function summitWaterY(x,z) {
  return SUMMIT.y - .14*ease(-234,-205,z) - .21*ease(-212,SUMMIT.lipZ,z);
}

// Both the carved bed and the moving surface use this centreline.
export function summitAxis(z) {
  return SUMMIT.x+6*ease(-234,-207,z)-1.35*Math.sin((z+236)*.24)*ease(-208,-220,z);
}

// The pool stays calm. Only the wet centre of the authored flume
// pushes downstream, strengthening through the shallow spillway tail.
export function summitOutletCurrent(x,z,depth,out) {
  if(z<-226||z>SUMMIT.lipZ||x<-215||x>-197||depth<=.15)return out;
  const axis=summitAxis(z),across=Math.abs(x-axis);
  const traction=.76+.24*ease(1.0,1.65,depth);
  const speed=2.32*traction*ease(-226,-209,z)*(1-ease(2.55,4.5,across))*ease(.15,.45,depth);
  const slope=(summitAxis(z+.19)-axis)/.19, norm=Math.hypot(slope,1);
  out.x=speed*slope/norm;out.z=speed/norm;
  out.spill=z>=SUMMIT.lipZ-.30&&across<2.65&&speed>1.65;
  return out;
}

// Negative distances are inside the basin. A shallow neck flares into
// the rapids, then straightens into the full-width spillway at the edge.
export function summitDistance(x,z) {
  const u=(x-SUMMIT.x)/SUMMIT.rx, v=(z-SUMMIT.z)/SUMMIT.rz;
  const a=Math.atan2(v,u);
  const inset=1.25*Math.sin(3*a+.5)+.87*Math.sin(5*a+1.6)+.42*Math.cos(8*a-.5);
  const pool=(Math.hypot(u,v)-1)*15+inset;
  if(z<-244)return pool;
  const x0=summitAxis(z);
  const radius=4.4 + 1.6*ease(-217,-204,z) + .4*Math.sin((z+227)*.36)*ease(-209,-222,z);
  const chute=Math.hypot(x-x0,Math.max(0,z-SUMMIT.lipZ))-radius;
  return blend(pool,chute,4);
}

// The station-to-station route skirts the three natural coves. Its return
// leg is the timber span over the channel. No dependency on a zipline render.
function trace(points) {
  const out=[];
  for(let i=0;i<points.length-1;i++) {
    const p=points[i], q=points[i+1], prev=points[i-1]||p, next=points[i+2]||q;
    const n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/2);
    for(let j=0;j<n;j++) {
      const t=j/n;
      out.push([0,1].map(k => p[k] + t*.5*((q[k]-prev[k]) +
        t*((2*prev[k]-5*p[k]+4*q[k]-next[k]) +
        t*(3*(p[k]-q[k])+next[k]-prev[k])))));
    }
  }
  out.push(points[points.length-1]);
  return out;
}

export const summitPath=trace([
  SUMMIT.castle, [-225,-219], [-225,-224], [-232,-231], [-235,-241], [-233,-251],
  [-228,-259], [-217,-264], [-205,-265], [-194,-259], [-188,-248], [-188,-237],
  [-194,-228], [-196,-222], SUMMIT.skull,
]);


// This rectangle stays clear of the nearby trail across the northern saddle,
// and stops at the cliff lip. The chest occupies the lower shelf at z >= -200.
export const summitRect = { x0:-248, x1:-172, z0:-280, z1:-204 };
export const inSummit = (x,z) => z >= summitRect.z0 && z <= summitRect.z1 &&
  x >= summitRect.x0 && x <= summitRect.x1;

export function summitWaterAt(x,z,ground) {
  if (!inSummit(x,z)) return null;
  const level=summitWaterY(x,z);
  return ground<level && summitDistance(x,z)<1.9 ? level : null;
}

// Work only on the native 4 m terrain samples. The same grid drives both LODs,
// transitions above/below water, camera clearance and all saved terrain edits.
export function basinHeight(x,z,old) {
  if(!inSummit(x,z)) return old;
  const shelf=SUMMIT.landingY;
  const d=summitDistance(x,z);
  const level=summitWaterY(x,z);
  // Chalk ledges vary with exposure. Deep sand at the spring gives way to
  // gently shelving banks, then a firm, level apron beside each platform.
  const floor=4.30 + .12*Math.sin(.44*x-.12*z)+.1*Math.cos(.32*z);
  // Keep a swimmable channel under the crossing. It shoals only after
  // the downstream rail so feet cannot get caught on the underside.
  const outlet=1.88-1.33*ease(-212,SUMMIT.lipZ,z);
  const deep=lerp(floor,outlet,ease(-241,-224,z));
  const pool=level-deep*Math.min(1,Math.max(0,-d)/lerp(11,2.8,ease(-241,-224,z)));
  const plateau=shelf + (.27*Math.sin(.18*x+.26*z)+.15*Math.cos(.37*x-.12*z)+.41)*ease(-220,-252,z);
  const bank=lerp(level,plateau,clamp(d/3.6));
  const land=d<0?pool:bank;

  // Protect the full width of each approach. In the northern arc, leave
  // enough of the surrounding rise to reveal the natural skyline.
  const edge=Math.hypot((x+211)/27,(z+243)/24.5);
  const rim=1-ease(1.05,1.34,edge);
  const throat=ease(-239,-222,z)*ease(-244,-234,x)*ease(-171,-185,x);
  const shelfWeight=Math.max(rim,throat);
  if(!shelfWeight)return old;
  let y=lerp(old,land,shelfWeight);

  // Descending cable towards Hilltop Fort. A short outward-facing scarp
  // clears the rider, while the approach on its north side stays walkable.
  const dx=x-SUMMIT.castle[0], dz=z-SUMMIT.castle[1];
  const outward=-dx*.733+dz*.68, cross=dx*.68+dz*.733;
  y-= Math.max(0,outward-3.5)*.81*ease(7,2.2,Math.abs(cross))*shelfWeight;
  return y;
}


// Local +Z follows the cable out over the drop. All offsets are measured
// from its anchor. The rear apron meets grade at seven surveyed points.
export const fortBalcony = Object.freeze({radius:4.35, front:.55, back:2.28, run:.57, half:1.50, post:1.36, top:.09});
export function landingPlan(site, grade) {
  const castle=site==='castle', peak=site==='peak';
  const shape=castle ? fortBalcony : peak ?
    {front:1.38,back:1.7,run:2.0,half:2.1,post:1.8,top:.20} :
    {front:site==='west'?2.22:2.34,back:1.92,run:1.55,half:2.42,post:2.02,top:.112};
  const {front,back,run,half,post}=shape;
  let top=shape.top;
  // Fit the existing timber level to actual surveyed ground, including saved edits.
  if(peak)for(let i=0;i<=12;i++)for(let j=0;j<=12;j++){
    const u=half*(i/6-1),v=-back+(front+back)*j/12;
    top=Math.max(top,grade(u,v)+.025);
  }
  const apron=castle?half:peak?1.56:2.02;
  const toe=Array.from({length:7},(_,i)=>{
    if(castle)return .012;
    const ground=grade(apron*(i/3-1),-back-run);
    return Math.min(top+run*.42,Math.max(top-run*.42,ground+.016));
  });
  return {site,...shape,top,apron,toe,center:(front-back-run)/2,
    railStart:castle?-2.15:peak?-1.43:0, railEnd:castle?.36:site==='west'?1.24:front-.21,
    railX:castle?post:half-.2};
}

// The same interpolation drives the sloped boards and the walk height.
export function landingHeight(p,u,v) {
  if(v>=-p.back)return p.top;
  const k=3+3*Math.max(-1,Math.min(1,u/p.apron)), i=Math.min(5,Math.floor(k));
  return lerp(p.top,lerp(p.toe[i],p.toe[i+1],k-i),clamp((-v-p.back)/p.run));
}
