import * as T from 'three';
import {shoreMesh,spans} from './shoreLifeV9.js';
import {visualCrabSites as crabSites} from './crabSites.js';
// Visual-only native encounter roster. Pickup is deliberately unavailable
// until a trusted server-side position receipt exists. No inventory hooks.
export function wildCrabs(root,world,{low=false}={}){
  const clock={value:0},pose=new T.Object3D(),batches=new Map();
  const roster=crabSites.map((site,i)=>({site,phase:2.4*i,angle:i*2.73,x:site.x,z:site.z,y:site.y}));
  const active=[];
  // Check the expanded shell/leg footprint, not merely its centre.
  function footing(x,z,a,w,gap){
    const y=world.ground(x,z),r=spans[a.site.id]*.46;
    if(!Number.isFinite(y)||y<.28||Math.abs(y-a.site.y)>.62||world.blocked(x,z))return null;
    if(Math.abs(w.y-y)<1&&Math.hypot(w.x-x,w.z-z)<gap-.005)return null;
    for(const [dx,dz] of [[r,0],[-r,0],[0,r],[0,-r]]){
      const fy=world.ground(x+dx,z+dz);
      if(!Number.isFinite(fy)||fy<.18||Math.abs(fy-y)>.36||world.blocked(x+dx,z+dz))return null;
    }
    return y;
  }
  function tick(dt,w,onFoot,allowArt){
    clock.value+=Math.max(0,Math.min(.15,dt||0));active.length=0;
    for(const m of batches.values())m.count=0;
    if(onFoot&&w)for(const a of roster){
      const {site,angle,phase}=a,{id}=site,t=clock.value;
      if(Math.abs(site.x-w.x)>53||Math.abs(site.z-w.z)>53)continue;
      const axis=Math.cos(angle),other=Math.sin(angle),stroll=.81*Math.sin(t*1.15+phase)+.154*Math.sin(.65*t+phase);
      let x=site.x+axis*stroll,z=site.z-other*stroll;
      const dx=x-w.x,dz=z-w.z,d=Math.hypot(dx,dz);
      const gap=.29+.5*spans[id];
      if(d<gap&&Math.abs(w.y-site.y)<1){const k=gap-d;x+=k*(d>.0001?dx/d:axis);z+=k*(d>.0001?dz/d:-other);}
      let y=footing(x,z,a,w,gap);
      if(y===null){
        x=a.x;z=a.z;y=footing(x,z,a,w,gap);
        if(y===null)continue;
      }
      a.x=x;a.z=z;a.y=y;active.push(a);
    }
    // Close shell colors remain visible on phones, but do not draw every
    // animal in a crowded beach pocket. Sorted nearest first.
    active.sort((a,b)=>(a.x-w.x)**2+(a.z-w.z)**2-((b.x-w.x)**2+(b.z-w.z)**2));
    for(const a of active.slice(0,low?6:14)){
      const {site,angle,phase,x,y,z}=a,{id}=site;
      let m=batches.get(id);
      if(!m){m=shoreMesh(id,crabSites.filter(s=>s.id===id).length,clock,{low});m.castShadow=m.receiveShadow=!low;root.add(m);batches.set(id,m);}
      pose.position.set(x,y+.008,z);
      const step=spans[id]*.22;
      const rise=world.ground(x+step*Math.cos(angle),z-step*Math.sin(angle))-y;
      const tilt=Number.isFinite(rise)?T.MathUtils.clamp(Math.atan2(rise,step),-.24,.24):0;
      pose.rotation.set(0,angle+.12*Math.sin(1.15*clock.value+phase),tilt,'YXZ');
      pose.scale.setScalar(spans[id]);pose.updateMatrix();m.setMatrixAt(m.count++,pose.matrix);
    }
    for(const m of batches.values()){m.visible=m.count>0&&(allowArt?.(m,clock)??true);if(m.visible)m.instanceMatrix.needsUpdate=true;}
  }
  return {tick,get visibleCount(){return [...batches.values()].reduce((n,m)=>n+m.count,0)}};
}
