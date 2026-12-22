import * as T from 'three';
import {groundPose,swimPose} from './viewMotion.js';

import {clothColors,outfitColors,SKIN_SWATCHES} from './pirateGear.js';

// Sleeve, articulated-looking knuckles and fingers use four batched nodes per arm,
// only one of the hand shapes visible. Slot colours are baked only on wardrobe changes.
function buildArm(side,shape) {
  const vertices=[],normals=[],roles=[], tones=[];
  function part(geometry,role,tone,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0) {
    const geo=geometry.index?geometry.toNonIndexed():geometry;
    geo.scale(sx,sy,sz).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    const xyz=geo.attributes.position.array, n=geo.attributes.normal.array;
    for(let i=0;i<xyz.length;i+=3){
      vertices.push(xyz[i],xyz[i+1],xyz[i+2]);normals.push(n[i],n[i+1],n[i+2]);roles.push(role);tones.push(tone);
    }
    geo.dispose();if(geo!==geometry)geometry.dispose();
  }
  const oval=(role,tone,x,y,z,w,h,d,r=0)=>part(new T.SphereGeometry(1,10,7),role,tone,x,y,z,w,h,d,0,0,r);
  // +Z points toward the elbow. Cuff begins inside the wrist, so it never
  // separates from the hand as the forearm stretches or the player looks away.
  const tube=(role,tone,front,back,near,far)=>part(new T.CylinderGeometry(back,front,far-near,14),role,tone,0,-.007,(near+far)*.5,1,1,1,Math.PI/2);
  if(shape==='sleeve'){
    tube(0,1,.038,.049,-.013,.083);
    tube(1,.90,.048,.075,.066,.366);
    tube(1,.82,.074,.088,.364,.61);
    tube(2,.77,.049,.055,.046,.091);
    tube(2,1,.053,.053,.067,.075);
    oval(2,1.05,side*.027,.047,.088,.008,.005,.009);
  }else if(shape==='hook'){
    tube(3,.72,.045,.054,-.036,.044);
    tube(2,.95,.050,.053,-.047,-.027);
    part(new T.TorusGeometry(.039,.010,8,15,Math.PI*1.44),3,1,0,0,-.080,1,1,1,Math.PI/2,0,Math.PI*.69);
  }else{
    const open=shape==='open';
    oval(0,.95,side*.001,-.007,-.028,.047,.026,.058);
    oval(0,.87,-side*.025,-.01,-.019,.029,.028,.041);
    for(let i=0;i<4;i++){
      const x=side*(.034-.020*i),l=[.037,.050,.046,.034][i],y=open?-.005:.001;
      oval(0,.99-i*.026,x,y,-.074,.013,.018,.026);
      oval(0,.89,x+side*.004,open?-.011:-.023,-.086-l*(open?.47:.05),.011,open?.013:.026,l*(open?.60:.38));
      if(open)oval(0,1.065,x+side*.005,.002,-.091-l*.8,.007,.003,.010);
    }
    oval(0,.92,-side*.045,open?-.004:-.024,-.034,.018,.021,open?.033:.038,side*.52);
    oval(0,.87,-side*.047,open?-.007:-.027,-.059,.014,.017,.022,side*.42);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setAttribute('color',new T.BufferAttribute(new Float32Array(vertices.length),3));
  g.userData.roles=Uint8Array.from(roles);g.userData.tones=Float32Array.from(tones);
  return g;
}
function shade(mesh,palette){
  const g=mesh.geometry,{roles,tones}=g.userData,col=g.getAttribute('color');
  for(let i=0;i<roles.length;i++){
    const c=palette[roles[i]],t=tones[i];
    col.setXYZ(i,c.r*t,c.g*t,c.b*t);
  }
  col.needsUpdate=true;
}
const holdSize=.61;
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
    const root=new T.Group();
    root.name=side<0?'Left glove':'Right glove';
    for(const shape of ['grip','sleeve','open','hook']){
      const mesh=new T.Mesh(buildArm(side,shape),mat);
      mesh.name=shape;root.add(mesh);
    }
    group.add(root);return root;
  });
  const palette=Array.from({length:4},()=>new T.Color());
  let lastGear,lastColors,lastDiving,lastSkin,styled=false;
  function wardrobe(data){
    const gear=data?.gear, colors=data?.gearColors, diving=!!data?.scubaVisual;
    if(!styled||gear!==lastGear||colors!==lastColors||diving!==lastDiving||data?.pirateSkin!==lastSkin){
      styled=true;lastGear=gear;lastColors=colors;lastDiving=diving;lastSkin=data?.pirateSkin;
      const cloth=outfitColors(gear?.outfit,clothColors(gear,colors));
      const skin=lastSkin==='skeleton'?'#e5dfcd':lastSkin==='pilly'?'#57a64e':SKIN_SWATCHES[(gear?.skinColor||0)-1]?.[1]||'#e8b48a';
      const bare=!gear?.outfit||/^(shirtless|tank|singlet|tshirt)$/.test(gear.outfit);
      palette[0].set(diving?'#1c282a':skin);
      palette[1].set(diving?'#263c42':bare?skin:cloth.cloth);
      palette[2].set(diving?'#5daab0':bare?skin:cloth.trim);
      palette[3].set('#92959b');
      for(const h of hands)for(const part of h.children.slice(0,4))shade(part,palette);
    }
  }
  const [,right]=hands, swing=new Float32Array(6);
  const handPosition=new T.Vector3(), target=new T.Vector3(), axis=new T.Vector3(0,0,1);
  const elbow=new T.Vector3(),orient=new T.Quaternion();
  let source=null,held=null,heldHand=1,drawTime=0,lastTime=0,wall=0,lag=0,priorYaw=null;
  const shoulder=new T.Vector3(),q=new T.Quaternion(),face=new T.Quaternion();
  const normal=new T.Vector3(0,1,0);
  function update(camera,battle,w,mode,t,vr,m,appearance) {
    wardrobe(appearance);
    group.visible=true;
    const rig=battle?.rig, st=rig?.st;
    const busy=m?.kind==='ladder'||m?.kind==='boarding'||m?.kind==='mantle'||m?.kind==='gun'||m?.kind==='wheel';
    const gun=!busy&&battle?.zone===2,blade=!busy&&battle?.zone===1;
    const equippedHook=appearance?.gear?.hook;
    const hook=equippedHook&&equippedHook!=='none'?(appearance.gear.hookSide==='L'?0:1):-1;
    const arm=blade&&(rig?.swordHand==='L'||(!rig?.swordHand&&hook===1))?0:1;
    const gripSide=arm?1:-1;
    for(let i=0;i<2;i++){
      const h=hands[i],hasHook=i===hook&&!gun;
      const open=!hasHook&&(vr?!(i?vr.right:vr.left).b?.[1]:!gun&&!blade&&
        (m?.kind==='swim'||m?.kind==='mantle'||(m?.slide>.2&&i===0)||((m?.kind==='ladder'||m?.kind==='boarding')&&!m.rungs[i].closed)));
      h.children[0].visible=!open&&!hasHook;h.children[2].visible=open;h.children[3].visible=hasHook;
      h.children[0].rotation.set(0,(i?1:-1)*.085,0);
      h.children[1].scale.set(1,1,1);
    }
    const item=gun?rig?.musket:blade?rig?.sword:null;
    const dt=clamp(t-lastTime,0,.06);lastTime=t;
    if(source!==item||(item&&heldHand!==arm)) {
      held?.removeFromParent();held=null;source=item;heldHand=arm;drawTime=t;
      if(item) {
        held=model(item);hands[arm].add(held);
        if(gun){held.scale.setScalar(.76);held.rotation.y=Math.PI;held.position.set(0,.029,.266);}
        else {held.scale.setScalar(.83);held.position.y=.062;}
      }
    }
    const recoil=clamp(st?.recoil||0,0,1), phase=reloadPhase(st);
    const frameWidth=clamp((camera.aspect||1)/.94,.47,1);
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
          root.position.set(.192*rest*frameWidth+lag*rest+.035*service,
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
        }else if(blade&&i===arm){
          const a=st?.act?swing:guard;
          const resting=st?.act?0:1;
          root.position.set(gripSide*a[0]*frameWidth+lag*resting,a[1]+(bob-.21*draw-.087*wall)*resting,a[2]+.062*wall*resting);
          root.rotation.set(a[3]-(draw*.55+wall*.42)*resting,gripSide*a[4],gripSide*a[5],'YXZ');
          if(resting&&m){
            root.position.y+=.051*m.run*Math.sin(m.stride)-.075*m.knee-.045*m.slide;
            root.rotation.z-=gripSide*.36*m.slide;root.rotation.x-=.17*m.run;
          }
        }else if(m?.kind==='mantle'){
          const brace=Math.sin(Math.PI*m.mantle);
          root.position.set(side*(.245-.018*brace),-.306+.117*brace,-.46-.215*brace);
          root.rotation.set(.25-.73*brace,-side*.16,side*.33,'YXZ');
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
        if(!gun&&!(blade&&i===arm))root.position.x*=frameWidth;
        elbow.set((i?.345:-.345)*frameWidth,-.60,.02).sub(root.position);
        sleeve.scale.z=clamp(elbow.length()/holdSize,.24,1.74);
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
        const contact=m.contacts[i]&&!(i===arm&&(gun||blade));
        if(!vr&&mode==='helm'&&!contact){root.visible=false;continue;}
        if(!root.visible)continue;
        const hold=contact&&(!vr||(h.b[1]&&h.position.distanceTo(m.reach[i])<.205));
        if(hold){
          root.position.copy(m.reach[i]);
          root.rotation.set(m.kind==='wheel'?-.13:.08,-side*.12,side*(m.kind==='wheel'?.92:1.33),'YXZ');
          root.quaternion.premultiply(face);
          root.children[0].rotation.x=.10;
          if(vr&&hook!==i){root.children[0].visible=true;root.children[2].visible=false;}
        }
        if(hold||vr){
          // Aim from the wrist toward an elbow below the shoulder. Avoid the
          // eyes when looking back or bringing controllers near the face.
          shoulder.set(.275*side,-.48,-.075).applyQuaternion(vr?camera.quaternion:face).add(camera.position);
          elbow.copy(shoulder).sub(root.position);
          const sleeve=root.children[1];
          const length=elbow.length();
          sleeve.scale.z=clamp(length/holdSize,.15,1.62);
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
