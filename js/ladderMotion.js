import {held} from './keybinds.js';
// Wet ladders hang from the deck, so the final step stays the same
// on sloping wharves and in fresh water. Shared by art, player and crew.
export function dockRungLayout(yTop) {
  return { spacing:.32, datum:yTop-.21 };
}

// One signed movement axis shared by ship ladders: +up, -down, idle holds the rung.
export function ladderAxis(w){
  if(w?.joy?.on&&Math.hypot(w.joy.x||0,w.joy.y||0)>.12){
    const y=-(w.joy.y||0);
    return Math.abs(y)>.16?Math.max(-1,Math.min(1,y)):0;
  }
  const k=w?.keys||{};
  return +(!!(k.KeyW||k.ArrowUp))-(!!(k.KeyS||k.ArrowDown));
}
// Auto-entry requires walking, not running. A little stick drift is fine;
// the top of a ladder must not turn a strafe into a descent.
export function forwardLadderWalk(w, straight=false){
  const k=w.keys||{},j=w.joy, m=j?.on?Math.hypot(j.x||0,j.y||0):0;
  const forward=ladderAxis(w);
  if(forward<.22||(m>.12?m>.88:held('sprint',k)))return false;
  if(!straight)return true;
  const lateral=m>.12?(j.x||0):+!!(k.KeyD||k.ArrowRight)-+!!(k.KeyA||k.ArrowLeft);
  return Math.abs(lateral)<=forward*.45;
}

export function ladderStep(w,direction){
  const tracked=w?.vrClimbStrength??w?.xrClimb;
  return ladderAxis(w)||(w?.eyeView&&w.ridePose==='ladder'&&tracked>.04?direction*Math.min(1,tracked):0);
}
// + means look up, - means look down. The default 3P boom is already
// pitched 0.28 rad downward; only a deliberate look past it changes travel.
// Immersive hand-over-hand keeps its existing tracked direction.
export const LADDER_SLIDE_RATE=1.65;
export function ladderLook(w){
  if(w?.eyeRay?.immersive||!Number.isFinite(w?.pitch))return 0;
  return w.pitch>=.48?-1:w.pitch<=-.16?1:0;
}
// Each ride can have an authored route that advances upward or downward, and an
// existing neutral-camera forward direction. Preserve both, including Back.
export function ladderDrive({direction=1,forward=1,trackedDirection=direction,trackingThreshold=.04,axis=ladderAxis}={}){
  let intent=0;
  return (w,rungs=false)=>{
    const a=axis(w),look=a>.22?ladderLook(w):0;
    if(a<=.22||w?.eyeRay?.immersive)intent=0;
    else if(look)intent=look;
    if(a)return a*(intent||forward)*direction*(look<0&&rungs?LADDER_SLIDE_RATE:1);
    // Existing XR pull path. Camera direction never changes the tracked pull.
    const tracked=w?.vrClimbStrength??w?.xrClimb;
    return w?.eyeView&&w.ridePose==='ladder'&&tracked>trackingThreshold?trackedDirection*direction*Math.min(1,tracked):0;
  };
}
export function ladderGrab(w,x,z,r,down=false){
  const axis=ladderAxis(w);
  if((down?-axis:axis)<.22&&!(down&&axis>=.22&&ladderLook(w)<0))return false;
  return ladderReach(w,x,z,r);
}
export function ladderReach(w,x,z,r){
  const dx=x-w.x,dz=z-w.z,d=Math.hypot(dx,dz);
  if(d>r)return false;
  if(d<.22)return true;
  const yaw=w.camYaw??w.yaw??0,front=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/d;
  return front>.25;
}
