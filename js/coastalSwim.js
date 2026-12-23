import {coastContacts,coastView} from './wildlifeContact.js';
// Persistent shallow-water swimmers. All route coordinates are in the island
// frame. The ocean height query alone needs the harbor transform.
import {MARINE_SCALE,LENGTH,ASPECT} from './marineV9.js';
import * as T from 'three';
import { coastalMesh, strokeDrive } from './coastalRig.js';
import { waterSampler } from './breachSpray.js';

const { abs, cos, sin, atan2, exp, hypot, min, max, PI }=Math;
const { clamp, smoothstep }=T.MathUtils;
const ease=(from,to,hz,dt)=>from+(to-from)*(1-exp(-hz*dt));
const wrap=a=>atan2(sin(a),cos(a));

export function coastalSwimmers({footRoot, FM, footToHarbor, waveHeight, water, low, balanced,
  rayCount, turtleCount, anchorsX, anchorsZ, shadowMesh}) {
  const seaY=FM.FOOT_SWIM.seaY, range=low?43:55;
  const surface=waterSampler(waveHeight,water.cell);
  // Harbor loading should not build or upload either rig until a visible
  // animal has a valid position. Retain each batch after its first use.
  let rays=null,turtles=null;
  function meshFor(ray){
    if(ray&&rays)return rays;
    if(!ray&&turtles)return turtles;
    const m=coastalMesh(ray?'ray':'turtle',low,ray?rayCount:turtleCount,balanced);
    footRoot.add(m);
    if(ray)rays=m;else turtles=m;
    return m;
  }
  const probe={}, dummy=new T.Object3D();
  const swimmers=Array.from({length:rayCount+turtleCount},(_,slot)=>{
    const ray=slot<rayCount, i=ray?slot:slot-rayCount;
    const seed=(ray?1.93:4.17)+i*2.39996;
    // The narrowest storm channels need the smaller coastal animals.
    const model=ray?LENGTH.ray/ASPECT.ray:LENGTH.turtle/ASPECT.turtle;
    const age=ray?.79+.105*(i%3):.85+.075*(i%3);
    const compact=ray?1.07+.22*(i%3):1.27+.17*(i%3);
    return {ray,seed,order:2*i+(ray?0:1),scale:low?compact*MARINE_SCALE:model*age,
      sense:i%2?-1:1,active:false,homeX:0,homeZ:0,x:0,y:0,z:0,yaw:0,
      speed:0,alarm:0,turn:0,pitch:0,roll:0,clearance:0,escape:0};
  });
  // Alternate homes on narrow shelves so neither species takes all the space.
  swimmers.sort((a,b)=>a.order-b.order);
  let last=-Infinity;
  function bed(x,z){
    const top=FM.waterAt(x,z,probe);
    return Number.isFinite(top)&&probe.k==='sea'&&Number.isFinite(probe.h)?probe.h:Infinity;
  }

  // Keep a home through ordinary camera moves and anchor rescans. New
  // swimmers only enter an unoccupied patch, clear of the player's view point.
  function place(a,cam,n) {
    let score=Infinity;
    for(let k=0;k<n;k++){
      const x=anchorsX[k], z=anchorsZ[k], ds=(x-cam.x)**2+(z-cam.z)**2;
      const depth=seaY-bed(x,z);
      const need=a.scale*(a.ray?.84:1.05)+.33;
      if(ds<20||depth<Math.max(need,a.ray?2.05:2.65)||depth>8.6)continue;
      let busy=false;
      for(const b of swimmers){
        if(b!==a&&b.active&&((x-b.homeX)**2+(z-b.homeZ)**2<36||(x-b.x)**2+(z-b.z)**2<16)){
          busy=true;break;
        }
      }
      const s=ds+(a.ray?105:270)*abs(depth-Math.max(need+1.25,a.ray?6.9:7.6));
      if(!busy&&s<score){a.homeX=x;a.homeZ=z;score=s;}
    }
    if(!Number.isFinite(score))return false;
    a.x=a.homeX;a.z=a.homeZ;a.y=NaN;
    a.yaw=a.seed;a.turn=a.pitch=a.roll=0;
    a.speed=a.ray?.74:.49;
    a.escape=0;a.alarm=0;
    a.active=true;
    return true;
  }

  function move(a,cam,t,dt,drive){
    const {ray,seed,scale,x,z,yaw,sense}=a;
    const sx=sin(yaw),sz=cos(yaw);
    const hx=x-a.homeX,hz=z-a.homeZ,r=hypot(hx,hz);
    const radius=(ray?6:4.9)+1.4*sin(.19*t+seed);
    // A broad wandering circuit with a gentle restoring force at its edge.
    let target=atan2(hx,hz)+sense*(PI*.5+atan2(r-radius,3.3));
    target+=.32*sin(.43*t+seed)+.14*sin(.78*t-seed);
    let steer=clamp(wrap(target-yaw),-.48,.48);
    const look=scale*1.64+a.speed*1.55;
    const dx=x+sx*look,dz=z+sz*look;
    const ahead=seaY-bed(dx,dz);
    // In a swell turn before reaching the shallows. Leave an escape path
    // towards deeper water even when the swimmer is already on a shelf.
    const reserve=1.3*scale+3.48*water.slope;
    const danger=ahead<1.9||seaY-bed(x+sx*1.3,z+sz*1.3)<1.6||
      (ahead<reserve&&ahead<seaY-bed(x,z)-.06);
    if(danger&&!a.escape) {
      const left=bed(dx-sz*1.8,dz+sx*1.8), right=bed(dx+sz*1.8,dz-sx*1.8);
      a.escape=left===right?sense:right<left?1:-1;
    }
    if(!danger)a.escape=0;
    if(danger)steer=a.escape;
    // Reserve extra space in front. React to a nearby diver without
    // repeatedly reversing direction when they are behind the swimmer.
    let alert=0;
    for(let i=-1;i<swimmers.length;i++){
      const b=i<0?cam:swimmers[i];
      if(b===a||i>=0&&!b.active)continue;
      const bx=b.x-x,bz=b.z-z,d2=bx*bx+bz*bz;
      if(d2>36||abs(a.y-b.y)>2.2||bx*sx+bz*sz<-.45)continue;
      const weight=1-smoothstep(d2,1,i<0?32:25);
      if(!danger)steer+=(bx*sz-bz*sx>0?-1:1)*weight;
      if(i<0)alert=weight;
    }
    a.turn=ease(a.turn,clamp(steer,-1,1),danger?6:2.2,dt);
    a.yaw=wrap(yaw+a.turn*(ray?1.01:.88)*dt);
    a.alarm=ease(a.alarm,alert,alert>a.alarm?5.4:1.02,dt);
    // Paddles accelerate the body on the downstroke. Drag slows the glide.
    const propulsion=ray?1+.12*sin(t*3.72+seed):1-.35*cos(seed+t*(2.88+.21*sin(seed)));
    const cruise=ray?.51+.55*drive*propulsion:.28+.49*drive*propulsion;
    const speed=cruise*(1+.10*sin(seed))*(danger?.32:1+(ray?.72:.49)*a.alarm);
    a.speed=ease(a.speed,speed,danger?4:1.15,dt);
    const step=a.speed*dt;
    a.x+=sin(a.yaw)*step;a.z+=cos(a.yaw)*step;
    return max(drive,.91*a.alarm);
  }

  // Sample the centre, nose, both wing edges and the length of the tail.
  // The footprint also covers body roll and the largest measured stroke.
  function dive(a,t,dt){
    const {x,z,ray,scale,seed,yaw}=a;
    const s=sin(yaw)*scale,c=cos(yaw)*scale;
    const center=bed(x,z), fore=bed(x+.61*s,z+.61*c);
    const aft=bed(x-.54*s,z-.54*c);
    const left=bed(x-.71*c,z+.71*s),right=bed(x+.71*c,z-.71*s);
    let high=max(center,fore,aft,left,right,
      bed(x+.45*c+.36*s,z-.45*s+.36*c),bed(x-.45*c+.36*s,z+.45*s+.36*c),
      bed(x+.41*c-.36*s,z-.41*s-.36*c),bed(x-.41*c-.36*s,z+.41*s-.36*c));
    if(ray)high=max(high,bed(x-1.15*s,z-1.15*c));
    if(!Number.isFinite(high))return false;
    const [wx,wz]=footToHarbor(x,z);
    const wave=seaY+surface(wx,wz,t);
    const floor=high+scale*(ray?.41:.59)+.08;
    const top=scale*(ray?.43:.46)+.085;
    let ceiling=wave-top-water.slope*scale*(ray?1.18:.78);
    // Near a trough the global slope bound can be too pessimistic. Resolve
    // the eight surrounding points on the real ocean triangles. Every point
    // of the footprint is within 0.6 ring radii of one of these or the centre.
    if(ceiling<floor+.85||!ray){
      const r=scale*(ray?1.08:.74),d=r*Math.SQRT1_2;
      const lowWave=min(wave,seaY+min(
        surface(wx+r,wz,t),surface(wx-r,wz,t),surface(wx,wz+r,t),surface(wx,wz-r,t),
        surface(wx+d,wz+d,t),surface(wx+d,wz-d,t),surface(wx-d,wz+d,t),surface(wx-d,wz-d,t)));
      ceiling=max(ceiling,lowWave-top-.6*r*water.slope);
    }
    if(!(ceiling>floor))return false;
    const slope=clamp((fore-aft)/(1.15*scale),-.17,.17);
    let goal;
    if(ray){
      // Follow sand contours and lift slightly in a bank or on an upslope.
      goal=floor+.42*a.alarm+.09+.06*sin(.75*t+seed)+.18*abs(a.turn)+.46*max(0,slope);
    }else{
      // A slow ascent between long feeding dives. The shell stays underwater.
      const rise=smoothstep(sin(t*.082+seed),.69,1);
      const cruise=1.95+.44*sin(.28*t+seed)+.47*scale;
      goal=seaY-cruise*(1-rise)-.35*rise;
      goal=max(goal-.35*a.alarm,floor+.19);
    }
    goal=clamp(goal,floor,ceiling);
    const previous=Number.isFinite(a.y)?a.y:goal;
    a.y=clamp(ease(previous,goal,ray?3.4:1.25,dt),floor,ceiling);
    const vy=dt>0?(a.y-previous)/dt:0;
    const pitch=clamp(-atan2(vy,a.speed),-.19,.19);
    a.pitch=ease(a.pitch,ray?.45*pitch-.55*slope:pitch,3.1,dt);
    a.roll=ease(a.roll,-a.turn*(ray?.16:.19)+.024*sin(.75*t+seed),3.3,dt);
    a.clearance=a.y-center;
    return true;
  }

  function hide(){
    coastContacts.begin(null);
    if(rays){rays.visible=false;rays.count=0;}
    if(turtles){turtles.visible=false;turtles.count=0;}
    for(const a of swimmers)a.active=false;
    last=-Infinity;
  }
  function tick(cam,t,n,shadows){
    const gap=t-last;
    if(gap<0||gap>1)hide();
    const dt=Number.isFinite(last)?min(.18,gap):0;
    last=t;
    coastContacts.begin(coastView);
    if(rays)rays.count=0;
    if(turtles)turtles.count=0;
    for(const a of swimmers){
      if((a.x-cam.x)**2+(a.z-cam.z)**2>range*range)a.active=false;
      if(!a.active&&!place(a,cam,n))continue;
      const {scale,seed,ray}=a;
      const effort=move(a,cam,t,dt,strokeDrive(ray,t,seed));
      // A trough may temporarily occlude the whole route. Keep advancing
      // its state so the swimmer cannot teleport to a different home.
      if(!dive(a,t,dt))continue;
      const [hx,hz]=footToHarbor(a.x,a.z),kind=ray?'ray':'turtle';
      const resolved=coastContacts.steer(hx,a.y,hz,a.yaw,scale,kind);
      if(resolved.x!==hx||resolved.z!==hz){
        const ox=a.x,oz=a.z;
        a.x+=resolved.x-hx;a.z+=resolved.z-hz;
        if(!dive(a,t,0)){a.x=ox;a.z=oz;continue;}
      }
      const {x,y,z,yaw,clearance}=a;
      if(!coastView.diver&&(x-cam.x)**2+(y-cam.y)**2+(z-cam.z)**2<(.54*scale)**2)continue;
      coastContacts.record(resolved.x,y,resolved.z,yaw,a.pitch,scale,kind);
      const mesh=meshFor(ray);
      dummy.position.set(x,y,z);
      dummy.rotation.set(a.pitch,yaw,a.roll,'YXZ');
      dummy.scale.setScalar(scale);dummy.updateMatrix();
      mesh.userData.pose(mesh.count,t,seed,a.turn,effort,a.speed);
      mesh.setMatrixAt(mesh.count++,dummy.matrix);
      if(shadowMesh&&shadows<shadowMesh.instanceMatrix.count&&clearance<4.7){
        dummy.position.set(x+.13*clearance,y-clearance+.065,z+.10*clearance);
        dummy.rotation.set(0,yaw,0);
        dummy.scale.set(scale*(ray?1.27:.92),1,scale*(ray?.81:1.04));
        dummy.updateMatrix();
        shadowMesh.setMatrixAt(shadows++,dummy.matrix);
      }
    }
    if(rays){rays.visible=rays.count>0;if(rays.visible)rays.userData.flush(t);}
    if(turtles){turtles.visible=turtles.count>0;if(turtles.visible)turtles.userData.flush(t);}
    return shadows;
  }
  return {tick,hide};
}
