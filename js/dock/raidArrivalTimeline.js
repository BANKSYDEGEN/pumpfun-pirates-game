// Presentation-only candidate. The route manifest must be validated against
// exact authored game geometry and pinned by the server before release.
// Time comes from the authenticated room snapshot, not the client wall clock.
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const pair=p=>Array.isArray(p)&&p.length===2&&p.every(finite);
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
export function compileRoute(points){
 if(!Array.isArray(points)||points.length<2||points.length>150||!points.every(pair))return null;
 const pts=points.map(p=>Object.freeze([...p])),offset=[0];
 for(let i=1;i<pts.length;i++){
  const d=distance(pts[i-1],pts[i]);if(d<.01||d>100)return null;
  offset.push(offset[i-1]+d);
 }
 return Object.freeze({pts:Object.freeze(pts),offset:Object.freeze(offset),length:offset.at(-1)});
}
export function sampleRoute(route,meters){
 if(!route||!finite(meters))return null;
 const d=Math.max(0,Math.min(route.length,meters));let j=1;
 while(j<route.offset.length-1&&route.offset[j]<d)j++;
 const a=route.pts[j-1],b=route.pts[j],f=(d-route.offset[j-1])/(route.offset[j]-route.offset[j-1]);
 return {x:a[0]+(b[0]-a[0])*f,z:a[1]+(b[1]-a[1])*f,yaw:Math.atan2(b[0]-a[0],b[1]-a[1])};
}
export const ARRIVAL_LIMITS=Object.freeze({shipSpeed:4,swimSpeed:2,marchSpeed:2.6,minDisembarkMs:3500,assemblyMs:5000});
export function compileArrivalLane(def){
 const ship=compileRoute(def?.ship),swim=compileRoute(def?.swim),march=compileRoute(def?.march);
 if(!ship||!swim||!march||!Number.isInteger(def.lane)||def.lane<1||def.lane>3||!Number.isInteger(def.shipClass)||def.shipClass<0||def.shipClass>5||!pair(def.deckExit)||!finite(def.deckY)||!finite(def.ropeRim)||def.deckY<.5||def.deckY>3||def.ropeRim<1||def.ropeRim>4)return null;
 // The disembark phase ends exactly at the start of the swim. It begins
 // at the fitted deck exit, supplied and verified with the hull manifest.
 if(distance(swim.pts.at(-1),march.pts[0])>.001)return null;
 const approachMs=Math.ceil(1000*ship.length/ARRIVAL_LIMITS.shipSpeed),
       swimMs=Math.ceil(1000*swim.length/ARRIVAL_LIMITS.swimSpeed),
       marchMs=Math.ceil(1000*march.length/ARRIVAL_LIMITS.marchSpeed),
       readyMs=approachMs+ARRIVAL_LIMITS.minDisembarkMs+swimMs+marchMs;
 return Object.freeze({lane:def.lane,shipClass:def.shipClass,deckExit:Object.freeze([...def.deckExit]),deckY:def.deckY,ropeRim:def.ropeRim,ship,swim,march,approachMs,swimMs,marchMs,readyMs});
}
export function parseArrivalPlan(raw,manifest,serverNow){
 if(!raw||raw.version!==1||raw.routeRev!==manifest?.routeRev||!/^[a-f0-9]{64}$/.test(raw.routeRev)||!finite(serverNow)||!Number.isSafeInteger(raw.scheduledAt)||!Number.isSafeInteger(raw.battleNotBefore)||raw.scheduledAt>serverNow+500||!Array.isArray(manifest.lanes)||manifest.lanes.length!==3)return null;
 const lanes=manifest.lanes.map(compileArrivalLane);
 if(lanes.some(l=>!l)||new Set(lanes.map(l=>l.lane)).size!==3)return null;
 const expected=raw.scheduledAt+Math.max(...lanes.map(l=>l.readyMs))+ARRIVAL_LIMITS.assemblyMs;
 if(raw.battleNotBefore!==expected||expected-raw.scheduledAt>180000)return null;
 return Object.freeze({scheduledAt:raw.scheduledAt,battleNotBefore:expected,routeRev:raw.routeRev,lanes:Object.freeze(lanes)});
}
export function sampleArrival(plan,serverNow){
 if(!plan||!finite(serverNow))return null;
 const elapsed=Math.max(0,serverNow-plan.scheduledAt);
 return plan.lanes.map(l=>{
  const ship=sampleRoute(l.ship,l.ship.length*Math.min(1,elapsed/l.approachMs));
  let state='aboard',crew=null,progress=Math.min(1,elapsed/l.approachMs);
  let dt=elapsed-l.approachMs;
  if(dt>=0){state='disembark';progress=Math.min(1,dt/ARRIVAL_LIMITS.minDisembarkMs);dt-=ARRIVAL_LIMITS.minDisembarkMs;
   if(dt>=0){state='swim';progress=Math.min(1,dt/l.swimMs);crew=sampleRoute(l.swim,l.swim.length*Math.min(1,dt/l.swimMs));dt-=l.swimMs;
    if(dt>=0){state='march';progress=Math.min(1,dt/l.marchMs);crew=sampleRoute(l.march,l.march.length*Math.min(1,dt/l.marchMs));dt-=l.marchMs;
     if(dt>=0)state='ready';
    }
   }
  }
  return {lane:l.lane,shipClass:l.shipClass,ship,crew,state,progress};
 });
}
