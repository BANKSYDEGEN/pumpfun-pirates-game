// One signed movement axis shared by ship ladders: +up, -down, idle holds the rung.
export function ladderAxis(w){
  if(w?.joy?.on&&Math.hypot(w.joy.x||0,w.joy.y||0)>.12){
    const y=-(w.joy.y||0);
    return Math.abs(y)>.16?Math.max(-1,Math.min(1,y)):0;
  }
  const k=w?.keys||{};
  return +(!!(k.KeyW||k.ArrowUp))-(!!(k.KeyS||k.ArrowDown));
}
export function ladderStep(w,direction){
  const tracked=w?.vrClimbStrength??w?.xrClimb;
  return ladderAxis(w)||(w?.eyeView&&w.ridePose==='ladder'&&tracked>.04?direction*Math.min(1,tracked):0);
}
export function ladderGrab(w,x,z,r,down=false){
  const axis=ladderAxis(w);
  if((down?-axis:axis)<.22)return false;
  return ladderReach(w,x,z,r);
}
export function ladderReach(w,x,z,r){
  const dx=x-w.x,dz=z-w.z,d=Math.hypot(dx,dz);
  if(d>r)return false;
  if(d<.22)return true;
  const yaw=w.camYaw??w.yaw??0,front=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/d;
  return front>.25;
}
