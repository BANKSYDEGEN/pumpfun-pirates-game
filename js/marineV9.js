// Sizes are authored game metres. Pod ranges describe visible local groups,
// with smaller groups at lower detail. Each habitat has a fixed seed.
import * as T from 'three';
const {sin,cos,exp}=Math;
const {clamp,smoothstep}=T.MathUtils;
// Keep the existing size of fish, turtles, rays and crabs. Only the large
// cetaceans and sharks receive the requested 30% increase on all three axes.
export const MARINE_SCALE=1.8;
export const LARGE_MARINE_SCALE=2.34;
const largeKinds=new Set(['shark','tiger','hammerhead','blacktip','dolphin','whale','blueWhale','orca']);
export const marineScale=kind=>largeKinds.has(kind)?LARGE_MARINE_SCALE:MARINE_SCALE;
const referenceLengths={
  shark:6.8,tiger:5.9,hammerhead:5.1,blacktip:2.7,dolphin:3.8,
  whale:20.5,blueWhale:32,orca:9.2,turtle:1.85,ray:2.8,fish:1.24,
  bait:.245,minnow:.16,perch:.36,koi:.88,pike:1.12,eel:1.3,carp:.8,snapper:.55,leviathan:3.18
};
export const LENGTH=Object.freeze(Object.fromEntries(
  Object.entries(referenceLengths).map(([kind,meters])=>[kind,kind==="blueWhale"||kind==="whale"?Math.min(50,meters*marineScale(kind)):meters*marineScale(kind)])
));
export const ASPECT={ray:1.565,turtle:1.005};
export const PODS={
  dolphin:[[2,2],[4,7],[6,11]],orca:[[2,2],[3,5],[4,7]],
  whale:[[1,1],[1,1],[1,2]],blacktip:[[1,1],[1,2],[2,4]],
  bait:[[16,24],[48,76],[72,120]],
  minnow:[[7,10],[12,19],[12,19]],perch:[[4,6],[7,11],[7,11]],
  snapper:[[4,5],[6,10],[6,10]],carp:[[2,3],[3,5],[3,5]],
  fish:[[6,9],[7,11],[8,13]]
};
export function groupSize(kind,tier,seed=1){
  const ranges=PODS[kind];if(!ranges)return 1;
  const [lo,hi]=ranges[tier==='low'?0:tier==='ultra'?2:1];
  return lo+Math.floor(clamp(seed,0,.999999)*(hi-lo+1));
}
// Smaller family members follow an adult. Parallel tracks
// can cross in a bend, so stagger swimmers by body length.
export function ageScale(kind,i){
  if(!i)return 1;
  if(kind==='whale')return .52;
  if(kind==='orca'&&i===2)return .54;
  if(kind==='dolphin'&&(i===2||i===8))return .65;
  return .935-.036*(i%4)+.041*sin(i*5.3);
}
export function podLag(kind,i){
  if(!i)return 0;
  if(kind==='whale')return 13*marineScale(kind);
  const s=kind==='orca'?11.5:kind==='dolphin'?5.5:4.25;
  return s*marineScale(kind)*(i===2?1.63:i===1?1:i-.22);
}
// Integrable speed changes. Their displacement is bounded even after hours
// of play. Adjacent animals share a pulse with a muscle-response delay.
const gait={
  shark:[.83,.23,.84,.20],hammerhead:[1.03,.23,.85,.23],blacktip:[1.52,.32,.81,.34],
  tiger:[.71,.24,.84,.25],orca:[.67,.37,.69,.46],dolphin:[1.14,.49,.72,.50],
  whale:[.37,.28,.65,.37],blueWhale:[.26,.19,.61,.39],fish:[1.75,.29,.8,.29]
};
export function glide(kind,t,seed,i,out){
  const a=gait[kind]||gait.fish;
  const phase=t*a[0]+seed-.28*i;
  const wave=sin(phase)+.21*sin(2*phase);
  out.distance=-a[1]*(cos(phase)+.105*cos(phase*2))/a[0];
  out.speed=1+a[1]*wave;
  out.effort=a[2]+a[3]*sin(phase+.54);
  out.bank=.039*sin(phase-.36);
  return out;
}
// Rate-independent phase through a change from approach, windup, strike
// to recoil. Do not multiply a new beat rate by the entire world clock.
export function strikeMotion(state,dt,stage,age,turn=0){
  const attack=stage==='lunge',hold=stage==='windup',recover=stage==='retreat';
  const freq=attack?6.8:hold?1.78:recover?4.6:3.9;
  dt=clamp(dt,0,.15);
  state.frequency+=(freq-state.frequency)*(1-exp(-8*dt));
  state.phase+=dt*state.frequency;
  const gait=hold?.47:attack?1.25:recover?1.02:.91;
  state.effort+=(gait-state.effort)*(1-exp(-6.5*dt));
  const gape=attack?1:hold?.12+.54*smoothstep(age,.17,1.06):.078;
  state.gape+=(gape-state.gape)*(1-exp(-dt*(recover?14:9)));
  state.bank+=(clamp(turn*.22,-.43,.43)-state.bank)*(1-exp(-dt*5));
  return state;
}
export const strikeState=()=>({frequency:3.9,phase:0,effort:.9,gape:.08,bank:0});

// A body-length spaced rotating shoal. The split impulse and slower return
// are integrated once per school. All slots retain their own place and phase.
export function baitSchool(){
  const dummy=new T.Object3D(),edge=new T.Vector3();
  let split=0,direction=0;
  function tick(mesh,t,dt,n,x,y,z,yaw,threat,seed=0){
    const dx=(threat?.x??x)-x,dz=(threat?.z??z)-z,dy=(threat?.y??y)-y;
    const h=Math.hypot(dx,dz,dy);
    const danger=threat?1-smoothstep(h/MARINE_SCALE,.94,5.4):0;
    split+=(danger-split)*(1-exp(-clamp(dt,0,.15)*(danger>split?7.2:1.38)));
    // The gap is an axis. Passing through the centre must not swap the
    // two halves. Pick the shorter rotation modulo pi, even across yaw wrap.
    if(danger>.02&&dx*dx+dz*dz>.02){
      const change=2*(Math.atan2(dx,dz)-direction);
      direction+=.5*Math.atan2(sin(change),cos(change))*(1-exp(-clamp(dt,0,.15)*4));
    }
    const size=MARINE_SCALE*(.68+.32*Math.sqrt(n/120)),cy=cos(yaw),sy=sin(yaw);
    const ux=cos(direction),uz=-sin(direction),squeeze=1-.15*split;
    n=Math.min(n,mesh.instanceMatrix.count);
    for(let i=0;i<n;i++){
      const f=(i+.5)/n,v=2*f-1,phase=seed+i*2.39996323;
      const band=Math.sqrt(1-v*v),a=t*.68+phase+.20*sin(phase*3+t*.92);
      const r=size*band*(.64+.32*cos(i*4.912)),px=r*1.58*cos(a),pz=r*2.14*sin(a);
      const localX=px*cy+pz*sy,localZ=pz*cy-px*sy,across=ux*localX+uz*localZ;
      const side=(i&1)?1:-1,spread=split*(side*MARINE_SCALE*(1.42+.148*sin(phase*6))-.54*across);
      const X=x+squeeze*localX+ux*spread;
      const Z=z+squeeze*localZ+uz*spread;
      const Y=y+size*(.93*v+.092*sin(2*a+t))+.17*side*split*MARINE_SCALE;
      const swivel=yaw+Math.atan2(-1.58*sin(a),2.14*cos(a));
      const swimX=sin(swivel),swimZ=cos(swivel);
      const correction=side*(danger-split)*1.7-.54*split*(swimX*ux+swimZ*uz);
      edge.set(squeeze*swimX+ux*correction,.14*cos(2*a+t),squeeze*swimZ+uz*correction);
      dummy.position.set(X,Y,Z);
      dummy.rotation.set(-Math.atan2(edge.y,Math.hypot(edge.x,edge.z)),Math.atan2(edge.x,edge.z),-.2+.11*sin(phase+t),'YXZ');
      dummy.scale.setScalar(LENGTH.bait*(.78+.19*cos(phase)));dummy.updateMatrix();
      mesh.userData.pose(i,phase,15+1.79*sin(phase),.72+.39*split,-.34);
      mesh.setMatrixAt(i,dummy.matrix);
    }
    mesh.visible=n>0;mesh.count=n;mesh.userData.flush();
    return split;
  }
  return {tick,reset(){split=direction=0}};
}
