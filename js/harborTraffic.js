import { hullR } from './shipCollide.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// Predict hull conflict. Local NPC desired heading/speed only.
export function harborTraffic(e,desired,target,others){
  const near=[];
  const er=hullR(e),h=Math.max(0,target);
  for(const o of others){
    if(!o||o===e||o.alive===false||o.sinking||
       !Number.isFinite(o.x)||!Number.isFinite(o.z))continue;
    const dx=o.x-e.x,dz=o.z-e.z,range=er+hullR(o)+7;
    const os=Math.max(0,o.speed||0),reach=range+5.2*(h+os)+5;
    if(dx*dx+dz*dz>reach*reach)continue;
    near.push({dx,dz,range,vx:Math.sin(o.yaw||0)*os,vz:Math.cos(o.yaw||0)*os});
  }
  if(!near.length)return [desired,1];
  const evalPath=(a,s)=>{
    let min=Infinity,end=Infinity,px=0,pz=0;
    const turn=clamp(wrap(a-e.yaw),-2.7,2.7);
    for(let i=1;i<=5;i++){
      const t=i*1.05,yaw=e.yaw+clamp(turn,-.48*(t-.525),.48*(t-.525));
      const sp=(e.speed||0)+clamp(h*s-(e.speed||0),-3*(t-.525),2.2*(t-.525));
      px+=Math.sin(yaw)*Math.max(0,sp)*1.05;
      pz+=Math.cos(yaw)*Math.max(0,sp)*1.05;
      for(const o of near){
        const g=Math.hypot(o.dx+o.vx*t-px,o.dz+o.vz*t-pz)-o.range;
        min=Math.min(min,g);if(i===5)end=Math.min(end,g);
      }
    }return [min,end];
  };
  if(evalPath(desired,1)[0]>=0)return [desired,1];
  let best=desired,scale=1,score=-Infinity;
  for(const a of [0,.48,.92,1.4,-.48,-.92,-1.4]){
    for(const s of [1,.62,.36]){
      const [gap,end]=evalPath(desired+a,s);
      const rank=Math.min(gap,12)*2+Math.min(end,18)*.24-Math.abs(a)*2.8-(1-s)*4-(a<0?.70:0);
      if(rank>score){score=rank;best=desired+a;scale=s;}
    }
  }return [best,scale];
}

// Keep the boss in fixed-size host AI snapshots so guests see the existing map marker.
export const harborBotRows=bots=>[...bots].filter(b=>!b.remote&&b.alive&&!b.fade).sort((a,b)=>Number(!!b.harborBoss)-Number(!!a.harborBoss)).slice(0,12);
