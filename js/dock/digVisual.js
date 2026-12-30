// Cosmetic local dig: use the native pirate rig and the existing spot clock.
// The walker, camera, chest, inventory and rearm timer never read this state.
import * as T from 'three';
import { rig, sm } from '../onfoot/swimPose.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const DIG_MOTION_END = 1.92;
export const DIG_IMPACTS = Object.freeze([.40, 1.03]);
// Kept off userData so cloning or serializing the pirate never follows the tool.
const inProgress=new WeakMap();
export const localDigFrame=actor=>inProgress.get(actor);
const POSE = [
  // seconds, blade x / clearance / forward, shaft x / backward, lean
  [0,    -.10,.37,.45, .11,-.22,.03],
  [.22,  -.13,.51,.50, .14,-.30,.04],
  [.40,  -.13,0,  .68, .12,-.40,.25],
  [.53,  -.04,.03,.68, .01,-.45,.22],
  [.69,   .23,.20,.58,-.28,-.32,.12],
  [.85,   .09,.43,.50,-.11,-.28,.06],
  [1.03,  .08,0,  .67,-.10,-.40,.25],
  [1.16,  .16,.03,.69,-.20,-.40,.23],
  [1.35,  .29,.32,.57,-.34,-.33,.11],
  [1.54,  .13,.38,.48,-.12,-.26,.05],
  [1.92,  .06,.34,.43,-.06,-.24,0],
];
export function sampleDigMotion(t, out = new Float32Array(6)) {
  const k = Math.max(0, Math.min(DIG_MOTION_END,t)); let i=1;
  while(i<POSE.length-1 && POSE[i][0]<k)i++;
  const a=POSE[i-1],b=POSE[i], s=sm(a[0],b[0],k);
  for(let j=0;j<6;j++)out[j]=a[j+1]+(b[j+1]-a[j+1])*s;
  return out;
}
const Y=new T.Vector3(0,1,0), X=new T.Vector3(1,0,0);
function shovel() {
  const pieces=[];
  const add=(g,col)=>{const attr=g.attributes.position,c=new Float32Array(attr.count*3), tint=new T.Color(col);
    for(let i=0;i<attr.count;i++)tint.toArray(c,i*3);g.setAttribute('color',new T.BufferAttribute(c,3));pieces.push(g);};
  const blade=new T.Shape();
  blade.moveTo(0,0);blade.lineTo(-.101,.048);blade.lineTo(-.118,.179);blade.lineTo(-.084,.235);
  blade.lineTo(.084,.235);blade.lineTo(.118,.179);blade.lineTo(.101,.048);blade.closePath();
  // With +Y up, tip contacts the sand and the plate tilts with its shaft.
  add(new T.ExtrudeGeometry(blade,{depth:.027,steps:1,bevelEnabled:true,bevelSize:.01,bevelThickness:.009,bevelSegments:1}).translate(0,0,-.014),0x687679);
  const non=g=>{const a=g.toNonIndexed();g.dispose();return a;};
  add(non(new T.CylinderGeometry(.022,.026,.89,7).translate(0,.64,0)),0x805039);
  add(non(new T.CylinderGeometry(.035,.030,.13,8).translate(0,.268,0)),0x41484a);
  add(non(new T.CylinderGeometry(.031,.027,.13,7).translate(0,1.075,0)),0x37291e);
  add(non(new T.CylinderGeometry(.029,.029,.125,7).rotateZ(Math.PI/2).translate(0,1.15,0)),0x49382b);
  const g=mergeGeometries(pieces);for(const geom of pieces)geom.dispose();
  return new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.75}));
}

const sides=['L','R'];
const keys=['spine','head','upperarm.L','forearm.L','upperarm.R','forearm.R'];
function bodyOf(o){return o?.children?.find(c=>c.name==='pirate-v4')?.userData?.v4;}
export function createDigVisual({parent,pirate,ground,low=false,toolHand=()=>'R'}) {
  const pose=new Float32Array(6), v=new T.Vector3(), tip=new T.Vector3(), axis=new T.Vector3(), forward=new T.Vector3();
  const S=new T.Vector3(), E=new T.Vector3(), D=new T.Vector3(), A=new T.Vector3(), P=new T.Vector3(), grip=new T.Vector3(), lower=new T.Vector3();
  const q=new T.Quaternion(), iq=new T.Quaternion(), rot=new T.Quaternion(), fq=new T.Quaternion();
  const anchor=new T.Vector3(), slope=new T.Vector3();
  const effect=new T.Object3D(), matrix=new T.Matrix4(), origin=new T.Vector3();
  const N=low?9:17, offsets=new Float32Array(N*4);
  for(let i=0;i<N;i++){const a=i*2.39996323; offsets.set([Math.cos(a),Math.sin(a),.65+(i%7)*.12,.16+(i%5)*.037],i*4);}
  let action=null, tool=null, dust=null, dustAt=-Infinity;
  function create(){
    tool=shovel();tool.visible=false;tool.name='local_dig_shovel';tool.userData.noFreeze=true;tool.userData.grips={L:.7,R:.99};parent.add(tool);
    dust=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:1}),N);
    const col=new T.Color();
    for(let i=0;i<N;i++)dust.setColorAt(i,col.setScalar([.74,1,.62][i%3]));
    dust.name='local_dig_sand';dust.userData.noFreeze=true;dust.frustumCulled=false;dust.visible=false;parent.add(dust);
  }
  function stopPose(){
    if(action?.actor)inProgress.delete(action.actor);
    if(action?.p){
      if(action.sword && action.sword===action.p.carry?.sword)action.sword.visible=action.swordVisible;
      action.p.root.quaternion.copy(action.initial);
      for(const k of keys)action.r.B[k].quaternion.copy(action.save[k]);
      action.p.posts=action.p.posts?.filter(x=>x.key!=='localDig');
    }
    action=null;
    if(tool)tool.visible=false;
  }
  function clear(){stopPose();dustAt=-Infinity;if(dust)dust.visible=false;}
  function start(q,t){
    if(q?.kind!=='dig'||!Number.isFinite(t)||!Number.isFinite(q.x)||!Number.isFinite(q.z))return false;
    clear(); action={q,t,phase:-.001,hits:0,p:null};return true;
  }
  // Solve a simple two-link elbow from the actual rig's upper-arm length.
  // World-space grips then convert to each bone's current local basis.
  function aim(bone,dir,side,weight){
    bone.parent.getWorldQuaternion(iq).invert();
    v.copy(dir).applyQuaternion(iq).normalize();
    q.setFromUnitVectors(SIDE[side],v);
    bone.quaternion.slerp(q,weight);bone.updateWorldMatrix(false,false);
  }
  function reach(B,side,metres,weight){
    const u=B['upperarm.'+side],f=B['forearm.'+side];
    u.getWorldPosition(S);f.getWorldPosition(E);
    const a=S.distanceTo(E), b=a*1.08;if(a<.025)return;
    // Hands can slide a little on a real shaft. Intersect the shoulder's
    // reach sphere with the shaft, then pick the closest usable grip.
    D.copy(S).sub(tip);
    const along=D.dot(axis), radius=(a+b)*.985;
    const span=Math.sqrt(Math.max(0,radius*radius-(D.lengthSq()-along*along)));
    const alongShaft=Math.max(.38,Math.min(1.10,Math.max(along-span,Math.min(along+span,metres))));
    grip.copy(tip).addScaledVector(axis,alongShaft);
    tool.userData.grips[side]=alongShaft;
    D.copy(grip).sub(S);
    const raw=D.length();if(raw<.001)return;
    const d=Math.min(raw,(a+b)*.995);D.multiplyScalar(1/raw);
    P.set(side==='L' ? .78 : -.78,-.77,-.1).applyQuaternion(fq);
    A.crossVectors(D,P);if(A.lengthSq()<.00001)return;A.normalize();
    const bend=Math.acos(Math.max(-1,Math.min(1,(a*a+d*d-b*b)/(2*a*d))));
    P.copy(D).applyAxisAngle(A,bend).normalize();
    lower.copy(S).addScaledVector(D,d).sub(E.copy(S).addScaledVector(P,a)).normalize();
    aim(u,P,side,weight);aim(f,lower,side,weight);
  }
  function post(){
    const a=action;if(!a||a.p!==this||!a.w)return;
    const {B,R}=a.r,{x,y,z,yaw}=a.w, k=a.phase;
    const w=sm(0,.16,k)*(1-sm(1.52,DIG_MOTION_END,k));
    const angle=Math.hypot(a.q.x-x,a.q.z-z)>.18 ? Math.atan2(a.q.x-x,a.q.z-z) : yaw;
    const off=Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw));
    this.root.quaternion.copy(a.initial).multiply(rot.setFromAxisAngle(Y,off*w));
    for(const n of keys)B[n].quaternion.copy(a.save[n]);
    sampleDigMotion(k,pose);
    B.spine.quaternion.slerp(q.setFromAxisAngle(X,pose[5]).multiply(R.spine),w);
    B.head.quaternion.slerp(q.setFromAxisAngle(X,pose[5]*.37).multiply(R.head),w);
    this.motionV8?.excavate(k,w);
    this.root.updateWorldMatrix(true,true);
    this.root.getWorldQuaternion(fq);forward.set(0,0,1).applyQuaternion(fq);
    tip.set(pose[0],0,pose[2]).applyQuaternion(fq);tip.x+=x;tip.z+=z;
    const floor=ground(tip.x,tip.z);
    if(!Number.isFinite(floor)||Math.abs(floor-y)>.75){tool.visible=false;return;}
    const lift=Math.min(pose[1],Math.max(.06,y+.64-floor));
    tip.y=floor+lift+.015;
    // Aim the shaft from the blade toward the actual actor. This keeps the
    // shorter body from having to reach over the shovel on the mound crest.
    anchor.set(.035,1.055,.16).applyQuaternion(fq).add(v.set(x,y,z));
    axis.copy(anchor).sub(tip);axis.y=Math.max(.30,axis.y);axis.normalize();
    slope.set(pose[3],1,pose[4]).normalize().applyQuaternion(fq);
    axis.lerp(slope,.11).normalize();
    // Mount the tool after the skeletal pose, never on the controller/root.
    // A real cutting blade points with the upper hand and the second hand
    // supports the shaft lower down. An equipped hook gets the low support.
    const top=a.hand;
    if(this.carry?.sword && a.sword!==this.carry.sword){a.sword=this.carry.sword;a.swordVisible=a.sword.visible;}
    if(a.sword)a.sword.visible=false;
    for(const side of sides)reach(B,side,side===top ? .99 : .72,w);
    tool.visible=w>.66;
    if(tool.visible){
      tool.position.copy(tip);
      tool.quaternion.copy(fq).multiply(q.setFromUnitVectors(Y,slope.copy(axis).applyQuaternion(iq.copy(fq).invert())));
    }
    for(let i=0;i<DIG_IMPACTS.length;i++){
      if(a.hits&(1<<i)||k<DIG_IMPACTS[i])continue;
      a.hits|=1<<i;
      // Never spawn the missed puff at a wrong pose after a delayed reply.
      if(k-DIG_IMPACTS[i]>.10||!tool.visible)continue;
      dustAt=a.t+DIG_IMPACTS[i];origin.copy(tip);origin.y=floor+.032;
    }
  }
  function tick(t,w,allowed=true){
    if(!allowed||!w?.active||w.air||w.body?.air||w.body?.swim||w.body?.climb||w.swim||w.ride||w.rest||w.speed>.44||!pirate.object.visible){clear();return;}
    if(action){
      const k=t-action.t,p=bodyOf(pirate.object);
      const far=Math.hypot(w.x-action.q.x,w.z-action.q.z);
      if(action.p && action.p!==p){clear();return;}
      if(k>=DIG_MOTION_END||k<-.05||far>(action.q.r||3)+.35){stopPose();}
      else if(p?.addPost){
        if(!action.p){
          const r=rig(p);if(!r){stopPose();return;}
          if(!tool)create();
          dust.material.color.setHex(action.q.src?.soilColor??action.q.soilColor??0xb39b78);
          action.actor=pirate.object;
          action.frame={tool,time:k,hand:'R'};
          inProgress.set(action.actor,action.frame);
          action.p=p;action.r=r;action.initial=p.root.quaternion.clone();
          action.save=Object.fromEntries(keys.map(n=>[n,r.B[n].quaternion.clone()]));
          action.hand=toolHand();
          p.addPost('localDig',post,6);
        }
        action.phase=k;action.w=w;
        action.frame.time=k;action.frame.hand=action.hand;
      }
    }
    if(!dust)return;
    const k=t-dustAt;dust.visible=k>=0&&k<.46;
    if(!dust.visible)return;
    for(let i=0;i<N;i++){
      const j=i*4,h=offsets[j+2], rad=k*(.53+.28*h);
      effect.position.set(origin.x+offsets[j]*rad+forward.x*k*.28,
        origin.y+Math.max(0,offsets[j+3]*(4.3*k)-1.7*k*k),origin.z+offsets[j+1]*rad+forward.z*k*.28);
      effect.rotation.set(i*.81+k*8,i*1.54,i*2.1+k*5);
      effect.scale.setScalar((.025+.007*(i%4))*(1-k/.46));effect.updateMatrix();
      dust.setMatrixAt(i,matrix.copy(effect.matrix));
    }
    dust.instanceMatrix.needsUpdate=true;
  }
  return {start,tick,clear};
}
const SIDE={L:new T.Vector3(1,0,0),R:new T.Vector3(-1,0,0)};
