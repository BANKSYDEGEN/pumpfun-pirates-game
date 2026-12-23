// The captain's dry dock transfer is authoritative for local cosmetic crew.
// Don't put companions in the sea behind a ship-to-dock jump.
export function dryDockContext(world,w){
  if(!world.deckAt||w.swim||w.air||w.body?.swim||w.body?.air||!Number.isFinite(w.y))return false;
  const d=world.deckAt(w.x,w.z);return Number.isFinite(d)&&Math.abs(d-w.y)<.6;
}
export function dryDockSupport(world,x,z,y){
  const d=world.deckAt?.(x,z);
  if(Number.isFinite(d)&&Math.abs(d-y)<1.2)return true;
  // A deck can join a shore promenade. Allow supported dry ground at that
  // height too, but never infer dry footing just from world.blocked=false.
  if(!world.groundAtHeight||!world.waterAtHeight)return false;
  const g=world.groundAtHeight(x,z,y),s=world.waterAtHeight(x,z,y);
  return Number.isFinite(g)&&Math.abs(g-y)<1.2&&(!Number.isFinite(s)||s-g<.13);
}
export function dryDockFollowerStart(world,w,distance,i){
  const bx=-Math.sin(w.yaw),bz=-Math.cos(w.yaw),sx=-bz,sz=bx,side=i%2?-1:1;
  // Original behind slot first; if it is beyond the dry deck, try the
  // corresponding side/diagonal and then inward. A cramped landing can
  // always regroup at the captain before the usual trail separates them.
  for(const [back,a] of [[distance,0],[.35,side*.9],[0,side*1.15],[-.85,side*.75],[-1.4,side*.45],[-.8,0]]){
    const x=w.x+bx*back+sx*a,z=w.z+bz*back+sz*a;
    if(!world.blocked(x,z,w.x,w.z)&&dryDockSupport(world,x,z,w.y))return [x,z];
  }
  return [w.x,w.z];
}
