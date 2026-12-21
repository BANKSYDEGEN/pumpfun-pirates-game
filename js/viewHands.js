import * as T from 'three';
import {groundPose,swimPose} from './viewMotion.js';

// Separate wrist and forearm pivots. Leather panels, curved fingers, linen
// sleeves, turned cuffs and brass buttons share the same lighting as the player.
function gauntlet(side,sleeve,open=false) {
  const vertices=[], colours=[], col=new T.Color();
  function part(geometry,tint,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0) {
    const geo=geometry.index?geometry.toNonIndexed():geometry;
    geo.scale(sx,sy,sz).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    const xyz=geo.attributes.position.array;
    col.setHex(tint);
    for(let i=0;i<xyz.length;i+=3){
      vertices.push(xyz[i],xyz[i+1],xyz[i+2]);colours.push(col.r,col.g,col.b);
    }
    geo.dispose();if(geo!==geometry)geometry.dispose();
  }
  function oval(c,x,y,z,w,h,d,r=0){
    part(new T.SphereGeometry(1,12,8),c,x,y,z,w,h,d,0,0,r);
  }
  const tube=(c,a,b,h,z)=>part(new T.CylinderGeometry(a,b,h,16),c,0,-.016,z,1,1,1,-Math.PI/2);
  if(sleeve){
  tube(0x284053,.071,.109,.448,.37);
  tube(0x4a2c22,.067,.079,.127,.124);
  tube(0x815336,.083,.084,.035,.182);
  tube(0xd8a554,.085,.085,.009,.199);
  tube(0xd8a554,.085,.085,.006,.164);
  tube(0xb99b71,.069,.072,.025,.064);
  oval(0xe0ad56,side*.044,.047,.139,.011,.009,.012);
  }else{
  oval(0x553126,side*.013,-.006,0,.054,.065,.071);
  oval(0x71452c,side*.041,.004,.003,.032,.056,.061);
  for(let i=0;i<4;i++){
    if(open){
      const x=side*(.048-.031*i), len=[.051,.056,.05,.042][i];
      oval(i%2?0x583325:0x663d2b,x,0,-.044-len,.016,.021,len+.014);
      oval(0x875536,x,.015,-.06,.013,.009,.019);
      continue;
    }
    const y=.037-i*.026;
    oval(i%2?0x583325:0x663d2b,side*.013,y,-.045,.047,.016,.026);
    oval(0x43251e,-side*.020,y,-.026,.022,.015,.031);
  }
  oval(0x784a32,-side*.025,.015,.008,.022,.049,.027,side*.53);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  g.computeVertexNormals();
  return g;
}
// Copy render nodes only. No gameplay state, rig callbacks, or ownership of the
// original geometry/materials. Shared weapon finishes can change while equipped.
function model(source,root=true) {
  const mesh=source.isMesh?new T.Mesh(source.geometry,source.material):new T.Group();
  if(!root){mesh.position.copy(source.position);mesh.quaternion.copy(source.quaternion);mesh.scale.copy(source.scale);mesh.visible=source.visible;}
  for(const child of source.children)if(child.isMesh||child.isGroup)mesh.add(model(child,false));
  return mesh;
}
const clamp=T.MathUtils.clamp;
const ease=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const guard=[.257,-.243,-.471,-.58,-.18,.065];
// Local +Y is the cutting edge. Both cuts pass through the reticle at the
// combat resolver's contact time, with a continuous velocity through contact.
// Knots are [x,y,z,pitch,yaw,roll] in the player's view.
const startA=[.346,-.069,-.402,-.52,.08,-.26], endA=[-.156,-.304,-.54,-1.67,-.32,.91];
const startB=[-.161,-.316,-.494,-1.51,-.4,1.01], endB=[.297,-.078,-.558,-.82,.26,-.45];
const impact=[.084,-.191,-.601,-1.289,0,.12];
export function swordPose(act,timing,out) {
  const hit=timing.hitAt,duration=timing.dur;
  const t=clamp(act.t,0,duration),wind=hit*.43,follow=hit+(duration-hit)*.43;
  const backhand=act.seq%2===0;
  const from=backhand?startB:startA,to=backhand?endB:endA;
  const a=ease(0,wind,t),b=ease(follow,duration,t);
  const pre=t<hit, span=pre?hit-wind:follow-hit;
  const f=clamp((t-(pre?wind:hit))/span,0,1);
  const f2=f*f, f3=f*f2, blend=3*f2-2*f3;
  for(let k=0;k<6;k++){
    const tangent=(to[k]-from[k])*1.45*span/(follow-wind);
    if(t<=wind)out[k]=T.MathUtils.lerp(guard[k],from[k],a);
    else if(t>=follow)out[k]=T.MathUtils.lerp(to[k],guard[k],b);
    else if(pre)out[k]=T.MathUtils.lerp(from[k],impact[k],blend)+(f3-f2)*tangent;
    else out[k]=T.MathUtils.lerp(impact[k],to[k],blend)+(f3-2*f2+f)*tangent;
  }
  return out;
}
export function reloadPhase(st){
  if(!(st?.reloadLength>0)||!(st.reloadTime>0))return 1;
  return clamp(1-st.reloadTime/st.reloadLength,0,1);
}
export function createViewHands(scene) {
  const group=new T.Group(),mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.79});
  group.name='Local view hands';group.visible=false;scene.add(group);
  const hands=[-1,1].map(side=>{
    const root=new T.Group(),glove=new T.Mesh(gauntlet(side,false),mat),sleeve=new T.Mesh(gauntlet(side,true),mat);
    glove.rotation.x=.51;glove.rotation.y=side*.25;
    const palm=new T.Mesh(gauntlet(side,false,true),mat);
    palm.visible=false;
    root.name=side<0?'Left glove':'Right glove';
    root.add(glove,sleeve,palm);group.add(root);return root;
  });
  const [left,right]=hands, swing=new Float32Array(6);
  const handPosition=new T.Vector3(), target=new T.Vector3(), axis=new T.Vector3(0,0,1);
  const elbow=new T.Vector3(),orient=new T.Quaternion();
  let source=null,held=null,drawTime=0,lastTime=0,wall=0,lag=0,priorYaw=null;
  const shoulder=new T.Vector3(),q=new T.Quaternion(),face=new T.Quaternion();
  const normal=new T.Vector3(0,1,0);
  function update(camera,battle,w,mode,t,vr,m) {
    group.visible=true;
    const rig=battle?.rig, st=rig?.st;
    const busy=m?.kind==='ladder'||m?.kind==='boarding'||m?.kind==='gun'||m?.kind==='wheel';
    const gun=!busy&&battle?.zone===2,blade=!busy&&battle?.zone===1;
    for(let i=0;i<2;i++){
      const h=hands[i],open=!gun&&!blade&&(m?.kind==='swim'||(m?.slide>.2&&i===0)||
        (m?.kind==='ladder'&&!m.rungs[i].closed));
      h.children[0].visible=!open;h.children[2].visible=open;
      h.children[0].rotation.set(.51,(i?1:-1)*.25,0);
      h.children[1].scale.set(1,1,1);
    }
    const item=gun?rig?.musket:blade?rig?.sword:null;
    const dt=clamp(t-lastTime,0,.06);lastTime=t;
    if(source!==item) {
      held?.removeFromParent();held=null;source=item;drawTime=t;
      if(item) {
        held=model(item);right.add(held);
        if(gun){held.scale.setScalar(.76);held.rotation.y=Math.PI;held.position.set(0,.029,.266);}
        else {held.scale.setScalar(.83);held.position.y=.062;}
      }
    }
    const recoil=clamp(st?.recoil||0,0,1), phase=reloadPhase(st);
    const service=ease(.08,.32,phase)*(1-ease(.69,.99,phase));
    const ads=gun?(battle.tps?.st?.ads||0):0;
    const kick=recoil*recoil;
    if(vr){
      for(let i=0;i<2;i++){
        const root=hands[i], h=i?vr.right:vr.left;
        root.visible=h.tracked;
        const sleeve=root.children[1];
        sleeve.quaternion.copy(root.children[0].quaternion);sleeve.scale.z=.48;
        if(h.tracked){root.position.copy(h.position);root.quaternion.copy(h.quaternion);}
      }
      if(gun&&held){held.rotation.x=-.08*kick;held.position.z=.266+.028*kick;}
    }else{
      if(gun&&held){held.rotation.x=0;held.position.z=.266;}
      // Quick draw. A turn lags the wrists a little but never changes the aim ray.
      const draw=1-ease(0,.21,t-drawTime);
      const turn=(w?.camYaw||0)-(priorYaw??w?.camYaw??0);priorYaw=w?.camYaw??null;
      lag=clamp(lag*Math.exp(-dt*14)+Math.sin(turn)*.125,-.039,.039);
      wall=T.MathUtils.damp(wall,w?.eyeWall||0,21,dt);
      const moving=Math.min(1,(w?.speed||0)/6);
      const sway=Math.sin(t*8)*.014*moving, breath=.005*Math.sin(t*2.4);
      if(blade&&st?.act)swordPose(st.act,battle.swordTiming,swing);
      for(let i=1;i>=0;i--){
        const root=hands[i],side=i?1:-1;
        root.visible=true;
        const bob=sway*side+breath;
        if(gun&&i){
          const sight=ads*(1-service);
          const relaxed=(1-sight)*(1-service)*(1-recoil);
          const sprint=(m?.run||0)*relaxed,slide=(m?.slide||0)*relaxed;
          const flare=/blunder/.test(rig?.musketId||'')?.026:0;
          const rest=1-sight, tuck=wall*.46+draw*.36;
          // Keep barrel, lock and flared mouths below the optical center.
          root.position.set(.192*rest+lag*rest+.035*service,
            -.211+(.078-flare)*sight+bob*rest-.052*service-.20*draw-.06*wall-.059*sprint+.035*slide-.067*(m?.knee||0)*relaxed,
            -.487+.025*sight+.058*kick+.05*service+.065*wall);
          root.rotation.set(.106*rest+.105*kick-.33*service-tuck-.19*sprint,.166*rest+.25*service+.39*sprint,-.38*service-.04*rest-.31*slide,'YXZ');
        }else if(gun){
          // Support the fore-end, travel to the lock, then return before the
          // weapon is ready. All phases follow the equipped gun's reload speed.
          const reach=ease(.29,.5,phase)*(1-ease(.63,.86,phase));
          handPosition.set(-.017,-.012,-.31);
          target.set(-.069,.057+.021*Math.sin(phase*41),-.026);
          handPosition.lerp(target,reach);
          handPosition.x-=.085*Math.sin(Math.PI*reach);
          root.position.copy(handPosition).applyQuaternion(right.quaternion).add(right.position);
          root.rotation.set(.21+.45*reach,-.43-.56*reach,.65+.54*reach,'YXZ');
        }else if(blade&&i){
          const a=st?.act?swing:guard;
          const resting=st?.act?0:1;
          root.position.set(a[0]+lag*resting,a[1]+(bob-.21*draw-.087*wall)*resting,a[2]+.062*wall*resting);
          root.rotation.set(a[3]-(draw*.55+wall*.42)*resting,a[4],a[5],'YXZ');
          if(resting&&m){
            root.position.y+=.051*m.run*Math.sin(m.stride)-.075*m.knee-.045*m.slide;
            root.rotation.z-=.36*m.slide;root.rotation.x-=.17*m.run;
          }
        }else if(m?.kind==='swim'){
          swimPose(root,i,m);
        }else if(m?.kind==='ground'&&!blade){
          groundPose(root,i,m);
        }else if(w?.swim||w?.ridePose==='ladder'){
          const phase=t*(w.swim?3.4:4.5)+i*Math.PI;
          root.position.set(.25*side,-.18+.17*Math.sin(phase),-.45-.15*Math.cos(phase));
          root.rotation.set(.2,-side*.28,.23*side);
        }else{
          const brace=blade&&st?.act?Math.sin(Math.PI*clamp(st.act.t/battle.swordTiming.dur,0,1)):0;
          root.position.set(side*(.26+.035*brace),-.294+bob+.06*brace,-.449-.05*side*Math.cos(t*8)*moving);
          root.rotation.set(.12,-side*.16,side*.29);
        }
      }
      // Aim the sleeves toward elbows just outside the frame. A blade turn
      // moves the wrist without rotating the elbow across the player's sight.
      for(let i=0;i<2;i++){
        const root=hands[i],sleeve=root.children[1];
        elbow.set(i?.315:-.315,-.54,-.075).sub(root.position);
        sleeve.scale.z=clamp(elbow.length()/.58,.79,1.42);
        orient.setFromUnitVectors(axis,elbow.normalize());
        sleeve.quaternion.copy(root.quaternion).invert().multiply(orient);
        root.position.applyQuaternion(camera.quaternion).add(camera.position);
        root.quaternion.premultiply(camera.quaternion);
      }
    }
    // World-space grips stay on their targets while the camera pans. A held VR
    // controller only snaps the last few centimetres, never the entire arm.
    if(m){
      face.setFromAxisAngle(normal,m.heading+Math.PI);
      for(let i=0;i<2;i++){
        const root=hands[i],side=i?1:-1,h=vr&&(i?vr.right:vr.left);
        const contact=m.contacts[i]&&!(i===1&&(gun||blade));
        if(!vr&&mode==='helm'&&!contact){root.visible=false;continue;}
        if(!root.visible)continue;
        const hold=contact&&(!vr||(h.b[1]&&h.position.distanceTo(m.reach[i])<.205));
        if(hold){
          root.position.copy(m.reach[i]);
          root.rotation.set(m.kind==='wheel'?-.13:.08,-side*.12,side*(m.kind==='wheel'?.92:1.33),'YXZ');
          root.quaternion.premultiply(face);
          root.children[0].rotation.x=.19;
        }
        if(hold||vr){
          // Aim from the wrist toward an elbow below the shoulder. Avoid the
          // eyes when looking back or bringing controllers near the face.
          shoulder.set(.275*side,-.48,-.075).applyQuaternion(vr?camera.quaternion:face).add(camera.position);
          elbow.copy(shoulder).sub(root.position);
          const sleeve=root.children[1];
          const length=elbow.length();
          sleeve.scale.z=clamp(length/.59,.15,1.47);
          if(length>.001){
            orient.setFromUnitVectors(axis,elbow.normalize());
            sleeve.quaternion.copy(q.copy(root.quaternion).invert()).multiply(orient);
          }
        }
      }
    }
    // Transmit only the local display transform to the cosmetic tracer. Keep
    // combat origin, cover, cooldowns and the network weapon rig unchanged.
    if(w?.eyeRay) {
      const ray=w.eyeRay;
      ray.barrel=null;
      if(gun&&held&&right.visible){
        held.updateWorldMatrix(true,false);ray.barrel=held.matrixWorld;
      }
    }
    if(mode==='canoe'||(mode==='helm'&&!m))group.visible=false;
  }
  return {update,hide(){group.visible=false;}};
}
