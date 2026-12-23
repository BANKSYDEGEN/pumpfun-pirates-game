// Exact horizontal envelope of the rendered cargo room. Ocean fragments use
// world X/Z, so projecting only the bottom of a pitched/rolled compartment
// leaves water slivers through its upper walls. Keep adjacent sea visible:
// the fitted volume is also useful while looking down the open deck hatch.
export const HOLD_MASK_SAMPLES=25;
const CARGO_VIEW = new Set(['room','passage','cabin','hold','holdStairs']);
export function clearHoldWater(u){
  if(!u?.uHold)return;
  if(u.uCargoRange)u.uCargoRange.value.y=0;
  u.uHold.value.z=0;
  if(u.uHoldSide)u.uHoldSide.value.z=0;
}
export function projectHoldWater(u,p,matrix){
  if(!u?.uHold||!p?.hold||!matrix){clearHoldWater(u);return false;}
  const loft=p.hold.loft;
  if(loft&&u.uCargoRange){
    clearHoldWater(u);
    if(!Number.isFinite(matrix.determinant())||Math.abs(matrix.determinant())<1e-8)return false;
    u.uCargoLocal.value.copy(matrix).invert();
    u.uCargoRange.value.set(loft.a,(loft.b-loft.a)/(HOLD_MASK_SAMPLES-1),loft.b);
    const box=u.uCargoProfile.value;
    for(let i=0;i<HOLD_MASK_SAMPLES;i++){
      const q=loft.samples[i];box[i].set(q.w+.015,q.y-.035,q.roof+.045,0);
    }
    const f=p.stair;
    u.uCargoHatch.value.set(f.x,f.hx+.018,f.topZ-.009,f.bottomZ+.02);
    const secondary=p.hold.stairs;
    if(u.uCargoHatch2){
      if(secondary)u.uCargoHatch2.value.set(secondary.x,secondary.hx+.018,secondary.z-secondary.hz-.009,secondary.z+secondary.hz+.02);
      else u.uCargoHatch2.value.set(0,0,0,0);
    }
    return true;
  }
  if(u.uCargoRange)u.uCargoRange.value.y=0;
  const e=matrix.elements,n=Math.hypot(e[0],e[2]);
  if(!Number.isFinite(n)||n<.001){clearHoldWater(u);return false;}
  const ax=e[0]/n,az=e[2]/n;
  u.uHoldAxis.value.set(ax,az);
  const h=p.hold,lo=p.low-.03,hi=p.floor+.035;
  const cast=(out,x0,x1,z0,z1)=>{
    let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;
    for(let k=0;k<8;k++){
      const x=k&1?x1:x0,z=k&2?z1:z0,y=k&4?hi:lo;
      const wx=e[0]*x+e[4]*y+e[8]*z+e[12],wz=e[2]*x+e[6]*y+e[10]*z+e[14];
      const s=wx*ax+wz*az,t=wz*ax-wx*az;
      a=Math.min(a,s);b=Math.min(b,t);c=Math.max(c,s);d=Math.max(d,t);
    }
    const s=(a+c)*.5,t=(b+d)*.5;
    out.set(ax*s-az*t,az*s+ax*t,(c-a)*.5+.012,(d-b)*.5+.012);
  };
  cast(u.uHold.value,h.x-1.40,h.x+1.40,h.aft-.018,h.fore+.018);
  const side=h.side;
  if(u.uHoldSide){
    if(!side||side.outer<=side.inner+.02)u.uHoldSide.value.z=0;
    else{
      const z=side.z??p.hatch;
      cast(u.uHoldSide.value,side.inner-.018,side.outer,z-side.halfZ,z+side.halfZ);
    }
  }
  return true;
}
export function updateHoldWater(u,D,W){
  if(!u?.uHold)return;
  if(!D?.surface||!D.deckFrame||!W||W.ride||W.body?.swim||D.scope){
    clearHoldWater(u);return;
  }
  const [x,z]=D.surface.local(W.x,W.z);
  const y=(W.y-D.frame.y)/(D.frame.scaleY??D.frame.scale);
  const stage=D.surface.deck.at(x,z,y)?.stage;
  const p=D.surface.deck.route.plan,L=p?.hold?.stairs;
  // The depth lid is intentionally hidden from the weather deck. Inside
  // the actual fitted loft the sea must still be absent when the captain
  // looks down through the open hatch, including in first person.
  // Never enable the broad legacy horizontal mask from outside.
  const nearOpenHatch=stage==='deck'&&p?.hold?.loft&&L&&u.uCargoRange&&
    Math.hypot(Math.max(0,Math.abs(x-L.x)-L.hx),Math.max(0,Math.abs(z-L.z)-L.hz))<5.0;
  if(!CARGO_VIEW.has(stage)&&!nearOpenHatch){clearHoldWater(u);return;}
  // Use the pose the camera and mesh actually draw this frame, with current
  // hull bob, yaw, pitch and roll. Storage UI can pause movement, not waves.
  D.deckFrame.updateWorldMatrix(true,false);
  projectHoldWater(u,p,D.deckFrame.matrixWorld);
}
