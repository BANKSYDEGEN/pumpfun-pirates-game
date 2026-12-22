import * as T from 'three';
import {rung,broadsideTime} from './viewMotion.js';
import {gunList} from './upgrades.js';
const {clamp,lerp,smoothstep:step}=T.MathUtils;
const v=()=>new T.Vector3();
const pi=Math.PI;
const shipFrame=ud=>ud.body?.getObjectByName('pvpLift')||ud.body;
// The three shrouds run from 1.14 to 0.12 m aft of each mast (standingRig).
// Score only the actual firing barrels. A change of sight never alters the volley.
function clearGun(p,side){
  const ud=p.mesh.userData,sign=side==='port'?1:-1,layout=ud.layout;
  const row=ud.muzzles?.[side],active=row?.length?gunList(p,side):null;
  let best=null,space=-Infinity;
  for(const g of ud.gunSlots||[]){
    if(g.sx!==sign||(active&&!active.includes(row[g.i])))continue;
    let gap=Infinity;
    if(layout?.zAt)for(const [t] of layout.mastDefs||[]){
      const dz=g.z-layout.zAt(t);
      gap=Math.min(gap,Math.max(-1.14-dz,dz+.12));
    }
    if(gap>space){space=gap;best=g;}
  }
  return best;
}
// Keep the same physical distance on phones. If necessary show more of
// the vertical field instead of stretching the reach or altering XR optics.
export function wheelFov(degrees,aspect){
  return Math.max(degrees,Math.min(126,Math.atan(.82/Math.max(.25,aspect))*360/Math.PI));
}
export function wheelPoint(anchor,scale,turn,i,out){
  // Same pivot, uniform, scale and radius as crew.js. Regrip at successive
  // spokes so a hard turn does not force one wrist across the other.
  const twist=-turn*2.4, gap=pi/4;
  const phase=twist/gap+(i?.145:-.145);
  const index=Math.floor(phase+.5), f=phase+.5-index;
  const handover=step(f,.675,1);
  const a=(i?pi*.691:pi*.309)+twist-gap*(index+handover);
  const lift=Math.sin(pi*handover);
  return out.set(anchor.x+scale*.419*Math.cos(a),anchor.y+scale*.419*Math.sin(a),
    anchor.z-scale*(.022+.063*lift));
}
function ropeLadder(){
  const group=new T.Group();group.name='Boarding ladder';
  const wood=new T.MeshStandardMaterial({color:0x93532b,roughness:.72});
  const rope=new T.MeshStandardMaterial({color:0xceb079,roughness:1});
  // One draw for the rungs and another for the rope stiles.
  const matrix=new T.Matrix4(),bar=new T.InstancedMesh(new T.BoxGeometry(.66,.064,.091),wood,23);
  for(let i=0;i<23;i++)bar.setMatrixAt(i,matrix.makeTranslation(0,-i*.32,0));
  const lines=new T.InstancedMesh(new T.CylinderGeometry(.028,.028,7.4,8),rope,2);
  for(let i=0;i<2;i++)lines.setMatrixAt(i,matrix.makeTranslation(i?.275:-.275,-3.41,0));
  group.add(bar,lines);group.matrixAutoUpdate=false;return group;
}
export function createStations(ctx){
  const {scene,player,dock,game}=ctx;
  const frameQ=new T.Quaternion(),axisZ=new T.Vector3(0,0,1);
  const aft=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),pi);
  const inv=new T.Matrix4(),local=v(),eye=v(),tmp=v();
  const ropeMatrix=new T.Matrix4(),rot=new T.Matrix4(),hit=new T.Matrix4();
  let station='',boarding=null,lastBoard=null,ladder=null,mesh=null,cord=null;
  let sight=null,sightCount=0,sightRow=null;
  const lineStart=v(),lineEnd=v(),axis=new T.Vector3(0,1,0);
  function lanyard(start,end){
    if(!cord){
      cord=new T.Mesh(new T.CylinderGeometry(.009,.009,1,7),new T.MeshStandardMaterial({color:0xf3c67b,roughness:.93}));
      cord.name='Broadside lanyard';scene.add(cord);
    }
    cord.position.lerpVectors(start,end,.5);
    lineEnd.copy(end).sub(start);
    cord.scale.y=lineEnd.length();cord.visible=cord.scale.y>.025;
    if(cord.visible)cord.quaternion.setFromUnitVectors(axis,lineEnd.normalize());
  }
  let skip=false,lastShot=-10,side='',lastHp=null;
  const bind={offset:0,pitch:0,reset:false,fade:0};
  function select(next){
    if(next!=='port'&&next!=='star')next='';
    if(next&&!player()?.mesh?.userData?.gunSlots?.length)return;
    if(station!==next){bind.reset=true;station=next;sight=null;}
    if(boarding){skip=true;bind.reset=true;}
  }
  function shot(fired,vr){
    lastShot=game.t;side=fired;skip=true;
    vr?.pulse(fired==='port'?0:1,.75,105);
  }
  function reset(){
    if(ladder)ladder.visible=false;
    if(cord)cord.visible=false;
    station='';sight=null;sightRow=null;boarding=null;lastBoard=dock()?.viewBoard;lastHp=null;
    mesh=null;lastShot=-10;bind.reset=false;skip=false;bind.fade=0;
  }
  function startBoard(info,p,ud,frame){
    if(!info||!ud.walkInfo||!frame||info.ship!==p.mesh||Math.abs(game.t-info.t)>.45)return;
    frame.updateWorldMatrix(true,false);
    inv.copy(frame.matrixWorld).invert();
    local.set(info.x,info.y,info.z).applyMatrix4(inv);
    const w=ud.walkInfo, sign=local.x<0?-1:1;
    // Choose a clear interval beside the rail, away from protruding gun tubes.
    let best=Infinity,z=0;
    for(let a=w.z0+.34;a<w.z1-.32;a+=.2){
      const crowded=ud.gunSlots?.some(g=>g.sx===sign&&Math.abs(a-g.z)<g.r+.43);
      const score=Math.abs(a-local.z)+(crowded?500:0);
      if(score<best){best=score;z=a;}
    }
    if(!Number.isFinite(best))return;
    const deck=w.deckY(z), x=sign*((w.half(z)+.12)/.9+.25);
    const bottom=clamp(local.y-deck,-5.8,-.15);
    if(!Number.isFinite(x+deck+z+bottom))return;
    boarding={sign,x,z,deck,bottom,start:game.t,clock:game.t,elapsed:0,duration:clamp(.93-.24*bottom,1.18,2.46)};
    if(!ladder){ladder=ropeLadder();scene.add(ladder);}
    skip=false;station='';bind.reset=true;
  }
  function climb(m,pos,frame,vr){
    const b=boarding;
    b.elapsed+=clamp(game.t-b.clock,0,.12)*(vr?.pullRate??1);b.clock=game.t;
    // A held controller can pause on a rung. Release resumes auto climb.
    const u=clamp(vr?Math.max(b.elapsed,(game.t-b.start-5)):game.t-b.start,0,b.duration)/b.duration;
    if(skip||u>=1){
      boarding=null;bind.reset=true;ladder.visible=false;return false;
    }
    const up=step(u,0,.78),over=step(u,.68,.94),y=lerp(b.bottom,1.49,up);
    bind.offset=-b.sign*pi/2;
    bind.pitch=lerp(-.24,.25,over);
    bind.fade=Math.max(1-step(u,0,.08),step(u,.92,1));
    m.kind='boarding';m.heading=player().yaw+bind.offset;
    frame.updateWorldMatrix(true,false);
    ropeMatrix.makeTranslation(b.x,b.deck+.64,b.z).multiply(rot.makeRotationY(bind.offset));
    hit.multiplyMatrices(frame.matrixWorld,ropeMatrix);
    ladder.matrix.copy(hit);ladder.matrixWorldNeedsUpdate=true;ladder.visible=true;
    // X is to port in ship space. Climb clear of the bulwark before crossing it.
    eye.set(0,y-.64,-.46+over*1.15).applyMatrix4(hit);
    pos.copy(eye);
    for(let i=0;i<2;i++){
      const hand=m.rungs[i],previous=hand.index;
      const k=rung((y-.64)/.32,.32,i,hand);
      m.reach[i].set(i?-.194:.194,Math.min(0,y-.64+k.y)-over*.08,-k.z-.03+over*.35).applyMatrix4(hit);
      m.contacts[i]=over<.86;
      if(previous!==k.index&&k.closed)vr?.pulse(i,.26,32);
    }
    return true;
  }
  function update(m,pos,d,p,mode,vr,quiet){
    bind.offset=bind.pitch=bind.fade=0;
    if(ladder)ladder.visible=false;
    if(cord)cord.visible=false;
    const info=d?.viewBoard;
    if(mode!=='helm'){
      if(station||boarding)reset();
      return bind;
    }
    if(mesh!==p.mesh){
      if(mesh){station='';bind.reset=true;}
      mesh=p.mesh;boarding=null;lastHp=null;
    }
    if(lastHp!=null&&p.hp<lastHp){vr?.pulse(0,.34,48);vr?.pulse(1,.34,48);skip=true;}
    lastHp=p.hp;
    const ud=mesh.userData,frame=shipFrame(ud)||mesh;
    if(info&&lastBoard!==info){lastBoard=info;startBoard(info,p,ud,frame);}
    if(boarding&&climb(m,pos,frame,vr))return bind;
    if(d?.docking?.mode==='docked')select('');
    const elapsed=game.t-lastShot;
    const kick=elapsed>=0&&elapsed<.42?Math.sin(Math.min(1,elapsed/.065)*pi/2)*Math.exp(-elapsed*8):0;
    m.fireSide=side;m.recoil=kick;m.station=station;
    const sign=station==='port'?1:-1;
    if(station&&(!sight||sightCount!==p.cannons||sightRow!==ud.gunSlots)){
      sight=clearGun(p,station);sightRow=ud.gunSlots;sightCount=p.cannons;
    }
    const slot=station&&sight;
    if(slot){
      m.kind='gun';bind.offset=sign*pi/2;bind.pitch=.193;
      m.heading=p.yaw+bind.offset;
      const shock=side===station?kick:0, recoil=vr||quiet?0:shock;
      // Set the eye over the breech in front of the seated gunner. No shot ever
      // originates at this eye. Every ball still uses the original gunList.
      const eyeX=(slot.inner??(slot.gx+sign*.38))+sign*.10;
      frame.localToWorld(pos.set(eyeX-sign*.065*recoil,slot.y+1.67+.044*recoil,slot.z));
      const reload=clamp(broadsideTime(p,station)/Math.max(.1,p.reload||1),0,1);
      for(let i=0;i<2;i++){
        const back=i?.20*shock:0, service=i?0:Math.sin(pi*reload);
        frame.localToWorld(m.reach[i].set(eyeX+sign*(.485-back+.113*service),slot.y+1.375-.045*shock+.047*service,
          slot.z+sign*(i?.194:-.194)));
        m.contacts[i]=true;
      }
      const handle=vr?.right;
      frame.localToWorld(lineStart.set(eyeX+sign*.69,slot.y+.78,slot.z));
      lanyard(lineStart,handle?.tracked&&handle.b[1]&&handle.position.distanceToSquared(lineStart)<1.8?handle.position:m.reach[1]);
      return bind;
    }
    if(station)select('');
    const cap=ud.anchors?.find(a=>a.role==='captain');
    if(!cap?.wheel)return bind;
    m.kind='wheel';m.heading=p.yaw;
    const steer=ud.crew?.uSteer?.value??-(p.turn||0),size=ud.crew?.uS?.value||1.35;
    const recoil=vr||quiet?0:kick;
    // Resolve the pose from the visible spindle, independent of the
    // third-person walk route and free-look yaw. Tracking is applied later.
    frame.updateWorldMatrix(true,false);
    frame.getWorldQuaternion(frameQ);
    const unit=size/1.35;
    const scale=frame.getWorldScale(tmp).z;
    m.rimSize=unit*scale;
    m.helmFrame ||= new T.Quaternion();
    m.helmFrame.copy(frameQ).multiply(aft);
    m.helmEye ||= v();
    const depth=vr?.555/scale:unit*(.575+.022*recoil);
    pos.copy(cap.wheel);
    pos.y+=.706*unit;
    pos.z-=depth;
    frame.localToWorld(pos);
    m.helmEye.copy(pos);
    if(!vr)bind.pitch=.095;
    m.rimQ ||= [new T.Quaternion(),new T.Quaternion()];
    m.rimLift ||= [0,0];
    for(let i=0;i<2;i++){
      const localHand=wheelPoint(cap.wheel,size,steer,i,m.reach[i]);
      const a=Math.atan2(localHand.y-cap.wheel.y,localHand.x-cap.wheel.x);
      m.rimLift[i]=clamp(((cap.wheel.z-localHand.z)/size-.022)/.063,0,1);
      m.rimQ[i].setFromAxisAngle(axisZ,a-pi/2).multiply(aft).premultiply(frameQ);
      frame.localToWorld(m.reach[i]);m.contacts[i]=true;
    }
    return bind;
  }
  return {update,reset,select,shot,hide(){if(ladder)ladder.visible=false;
    if(cord)cord.visible=false;},
    get boarding(){return !!boarding;},get side(){return station;},get binding(){return bind;},
    cycle(){select(boarding?'':station==='port'?'star':station?'':'port');}};
}
