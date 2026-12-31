import {Matrix4, Vector3} from 'three';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const BODY_PAD=.27,HEAD=.87,CAMERA_PAD=.12;
const DIRECTIONS=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)]);

// The solid is the hull's real tapered length/breadth and keel, not the
// broad game-combat box or the invisible water culling lid. Keel clearance
// increases naturally when you dive; decorative rails and rigs aren't part of it.
export function hullSection(u,z){
  const p=u?.swimHull;if(!p)return null;
  const t=clamp(p.tAt(z),0,1);
  return {rim:p.rim(t,z),keel:p.shape.keel(t),shape:p.shape,t};
}

export function createShipSwimHull(){
  const cache=new WeakMap(),sample=new Vector3(),head=new Vector3(),near=[],cameraHulls=[];
  function capture(s,x,z){
    const mesh=s?.mesh,p=mesh?.userData?.swimHull;
    if(!s?.alive||s.sinking||!mesh?.visible||!mesh.parent||!p)return;
    if(Number.isFinite(s.x+s.z)&&Math.hypot(s.x-x,s.z-z)>p.maxReach*Math.max(1,mesh.scale.x,mesh.scale.z)+8)return;
    const body=mesh.userData.body||mesh;
    let c=cache.get(mesh);
    if(!c){
      c={frame:body.getObjectByName('pvpLift')||body,inv:new Matrix4(),p};
      cache.set(mesh,c);
    }
    if(near.includes(c))return;
    c.frame.updateWorldMatrix(true,false);
    const m=c.frame.matrixWorld.elements;
    // maxReach bounds the vertical extent and the length; culling only affects
    // ships too far away to touch, not wide bows or a premium hull's extra scale.
    c.scale=Math.max(.1,Math.min(Math.hypot(m[0],m[1],m[2]),Math.hypot(m[8],m[9],m[10])));
    c.inv.copy(c.frame.matrixWorld).invert();
    near.push(c);
  }
  function prepare(own,peers,x,z,bots,exclude=null){
    near.length=cameraHulls.length=0;
    if(own?.mesh!==exclude)capture(own,x,z);
    if(peers?.values)for(const peer of peers.values())if(peer.ship?.mesh!==exclude)capture(peer.ship,x,z);
    // Host-local and replicated Harbor AI both use actual ship meshes.
    // Skip missing/hidden/sinking models, just like peer player ships.
    if(bots?.values)for(const bot of bots.values())capture(bot,x,z);
  }
  function localDepth(c,x,y,z,body,guardDeck=false){
    sample.set(x,y,z).applyMatrix4(c.inv);
    const pad=(body?BODY_PAD:CAMERA_PAD)/c.scale,p=c.p;
    if(sample.z<p.z0-pad||sample.z>p.z1+pad)return 0;
    if(body)head.set(x,y+HEAD,z).applyMatrix4(c.inv);
    else head.copy(sample);
    // The curved hull only narrows from its maximum beam. On a rolled hull
    // the shoulder can be inside even when the swimmer's foot is outside.
    const offset=Math.min(Math.abs(sample.x),Math.abs(head.x));
    if(p.maxHalfWidth!=null&&offset>p.maxHalfWidth+pad)return 0;
    const z0=clamp(sample.z,p.z0,p.z1),t=clamp(p.tAt(z0),0,1);
    const rim=p.rim(t,z0),keel=p.shape.keel(t);
    // Test feet to shoulder, even when the foot is just below the keel.
    // The small horizontal radius stops the visible torso passing planks.
    const lo=Math.min(sample.y,head.y),hi=Math.max(sample.y,head.y);
    const maxY=Math.min(rim,hi+pad);
    if((!guardDeck&&lo>rim+pad)||maxY<keel)return 0;
    // Inverse of ships.js's rendered U-section (y exponent 1.1, x exponent .42).
    // Use the adjusted rim for the rope cut and skip per-stroke allocations.
    const u=Math.pow(Math.max(0,rim-maxY)/Math.max(.01,rim-keel),1/1.1);
    const width=p.shape.halfW(t)*Math.pow(Math.max(0,1-u*u),.21)*(1-.08*(1-u)**3);
    const distZ=Math.max(p.z0-sample.z,sample.z-p.z1,0);
    const hpad=Math.sqrt(Math.max(0,pad*pad-distZ*distZ));
    return Math.max(0,Math.min(width+hpad-offset,maxY-keel+pad));
  }
  function blocked(x,y,z,body=true){
    for(const c of near)if(localDepth(c,x,y,z,body)>1e-6)return true;
    return false;
  }
  function blocksMove(x,y,z,px,pz,guardDeck=false){
    for(const c of near){
      const next=localDepth(c,x,y,z,true,guardDeck);
      if(next>1e-6&&(!Number.isFinite(px+pz)||next>=localDepth(c,px,y,pz,true,guardDeck)-1e-5))return true;
    }
    return false;
  }
  function recover(w,valid){
    if(!blocked(w.x,w.y,w.z))return false;
    const {x,y,z}=w;
    // Never eject up into the ship or through the docks. Try the nearest
    // valid exterior point before the next stroke when a moving hull overlaps
    // a stationary swimmer. A tight gap can still be exited by natural motion.
    for(let r=.32;r<=19;r+=.32)for(const [dx,dz] of DIRECTIONS){
      const px=x+r*dx,pz=z+r*dz;
      if(blocked(px,y,pz)||!valid(px,y,pz))continue;
      w.x=px;w.z=pz;w.speed=0;return true;
    }
    return false;
  }
  function clampCamera(out,x,y,z){
    if(!near.length)return;
    cameraHulls.length=0;
    for(const c of near){
      // A straight camera segment remains straight in ship space. If both
      // ends lie beyond the same side of the hull, skip every sample on it.
      sample.set(x,y,z).applyMatrix4(c.inv);
      head.copy(out).applyMatrix4(c.inv);
      const p=c.p,pad=CAMERA_PAD/c.scale+1e-6;
      if(Math.max(sample.z,head.z)<p.z0-pad||Math.min(sample.z,head.z)>p.z1+pad)continue;
      const bound=(p.maxHalfWidth??Infinity)+pad;
      if(Math.max(sample.x,head.x)<-bound||Math.min(sample.x,head.x)>bound)continue;
      if(localDepth(c,x,y,z,false)>1e-6)return;
      cameraHulls.push(c);
    }
    if(!cameraHulls.length)return;
    const dx=out.x-x,dy=out.y-y,dz=out.z-z;
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dy,dz)/.16));
    for(let i=1;i<=n;i++){
      const q=i/n;
      for(const c of cameraHulls)if(localDepth(c,x+dx*q,y+dy*q,z+dz*q,false)>1e-6){
        const r=(i-1)/n;out.set(x+dx*r,y+dy*r,z+dz*r);return;
      }
    }
  }
  return {prepare,blocked,blocksMove,recover,clampCamera,get count(){return near.length;}};
}
