// Cosmetic attention only: never change the seat, aim, inventory, or net state.
const tau=2*Math.PI;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));

export function crewLookScore(p,target,role){
 if(!target||p.hidden)return Infinity;
 const x=target.x-p.x,z=target.z-p.z,y=target.y-(p.y+1.14);
 const r=target.mode==='shore'?5.8:target.mode==='helm'?8.5:7.0;
 const d=x*x+z*z;
 if(d>.16&&d<r*r&&Math.abs(y)<2.0){
  const arc=Math.abs(wrap(Math.atan2(x,z)-p.yaw));
  if(arc<(target.mode==='shore'?1.71:2.27))return d+arc*arc+(role===2?6:0);
 }
 return Infinity;
}

export function easeCrewLook(out,seat,p,target,t,dt,busy,idle){
 const role=seat.info[0],ph=seat.info[2],clock=t+ph*7.29;
 let y=0,x=0,r=0;
 if(!busy&&target){
  const dx=target.x-p.x,dz=target.z-p.z,dy=target.y-(p.y+1.14);
  const bearing=wrap(Math.atan2(dx,dz)-p.yaw);
  const cap=role===0?.88:role===2?.43:.75;
  const emph=target.mode==='helm'?.59:target.mode==='shore'?.76:.91;
  // Attention follows a nearby passer, but individuals briefly check their station again.
  const period=5.5+ph*2,cycle=(clock%period+period)%period;
  const returnToWork=cycle>4.2?.26:1;
  const k=emph*returnToWork*(.82+.18*clamp(target.activity,0,1));
  y=clamp(bearing*k,-cap,cap);x=clamp(-Math.atan2(dy,Math.hypot(dx,dz))*.70,-.23,.18)*returnToWork;
  r=.022*Math.sin(clock*1.3)*Math.min(1,Math.abs(y)*2);
 }else if(!busy&&idle){
  // In a quiet watch one seated deckhand occasionally scans the horizon.
  const phase=(clock%8+8)%8,env=phase<1.7?Math.sin(Math.PI*phase/1.7)**2:0;
  y=.17*(ph<.5?-1:1)*env;x=.045*Math.sin(clock*tau/7)*env;
 }
 const f=1-Math.exp(-(busy?9:target?4.8:3.5)*Math.max(0,Math.min(.05,dt)));
 out.yaw+=(y-out.yaw)*f;out.pitch+=(x-out.pitch)*f;out.roll+=(r-out.roll)*f;
 if(Math.abs(out.yaw)<.002&&Math.abs(y)<.002)out.yaw=0;
 if(Math.abs(out.pitch)<.002&&Math.abs(x)<.002)out.pitch=0;
 if(Math.abs(out.roll)<.002&&Math.abs(r)<.002)out.roll=0;
 return out;
}
