// A fore/aft deck route is deterministic from the shared clock, including
// its turnaround, so merged, native and compact Pilly crew stay aligned.
// The route, endpoints and period are unchanged. Ease the last/first .30s
// of each leg, then carry facing through the endpoint instead of flipping
// 180 degrees at full speed. No actor history, new shader pass or allocation.
const TURN_HALF=.30, MAX_WINDOW=.12;
const unit=v=>Math.max(0,Math.min(1,v));
const smooth=v=>{v=unit(v);return v*v*(3-2*v);};
export function deckPatrolMotion(out,t,ph,span,center){
  if(span<=.05){out.z=center;out.yaw=ph<.5?0:Math.PI;out.patrolClock=0;return out;}
  const rate=.9/Math.max(1,2*span), raw=t*rate+ph, s=raw-Math.floor(raw);
  const w=Math.min(MAX_WINDOW,rate*TURN_HALF);
  const f=Math.min(s,1-s), d=Math.min(f,.5-f);
  const q=unit(d/w), soft=d<w?w*q*q*(2-q):d;
  const eased=f<.25?f+soft-d:f+d-soft;
  const turnSign=ph<.5?1:-1;
  let yaw=0;
  if(s>=.5-w&&s<=.5+w)yaw=Math.PI*smooth((s-.5+w)/(2*w));
  else if(s>=1-w||s<=w){const wrap=s<.5?s:s-1;yaw=Math.PI*(1+smooth((wrap+w)/(2*w)));}
  else if(s>.5)yaw=Math.PI;
  out.z=center+span*(2*eased-.5);
  out.yaw=turnSign*yaw;
  // Slower absolute clip sampling during the actual planted reversal, with
  // zero phase offset at both endpoints and outside the turnaround window.
  out.patrolClock=(eased-f)/rate*(s<.5?1:-1);
  return out;
}
// Same pure calculation for merged deck crews. Keep endpoint colours,
// collision contacts and native/Pilly silhouette motion on the same route.
export const DECK_PATROL_GLSL=`
vec3 deckPatrol(float time, float ph, float span){
  if(span<=.05)return vec3(0.0, ph<.5?0.0:3.14159265, 0.0);
  float rate=.9/max(1.0,2.0*span), s=fract(time*rate+ph);
  float w=min(${MAX_WINDOW},rate*${TURN_HALF.toFixed(2)}), f=min(s,1.0-s), d=min(f,.5-f);
  float q=clamp(d/w,0.0,1.0), soft=d<w?w*q*q*(2.0-q):d;
  float eased=f<.25?f+soft-d:f+d-soft;
  float yaw=0.0;
  if(s>=.5-w&&s<=.5+w)yaw=3.14159265*smoothstep(0.0,1.0,(s-.5+w)/(2.0*w));
  else if(s>=1.0-w||s<=w){float wrap=s<.5?s:s-1.0;yaw=3.14159265*(1.0+smoothstep(0.0,1.0,(wrap+w)/(2.0*w)));}
  else if(s>.5)yaw=3.14159265;
  return vec3(span*(2.0*eased-.5), (ph<.5?1.0:-1.0)*yaw, (eased-f)/rate*(s<.5?1.0:-1.0));
}
`;
