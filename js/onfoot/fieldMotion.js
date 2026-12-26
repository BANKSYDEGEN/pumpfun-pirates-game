// Render-only offsets. No forces, damage, movement, camera roll or world edits.
export function travelPose(o,w,dt){
  const u=o.userData;
  u.plunge=!!w.plunge;u.hanging=!!w.hanging;
  if(w.swim||w.ride||w.rest||!w.plunge||!w.air)return;
  const angle=Math.min(1.95,.75+w.body.airT*1.35),offset=.82*Math.sin(angle);
  o.rotation.x+=angle;
  o.position.y+=.82*(1-Math.cos(angle));
  o.position.x-=Math.sin(w.yaw)*offset;
  o.position.z-=Math.cos(w.yaw)*offset;
}
