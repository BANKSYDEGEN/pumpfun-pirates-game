import { STRIKES } from './island/areas/fishTune.js';
import * as THREE from 'three';
import {broadsideTime,bladeIndex} from './viewMotion.js';

// Loaded only on browsers that report immersive-vr. Controller input feeds the
// same game actions as the existing walker and helm. No separate damage path.
const clamp=THREE.MathUtils.clamp;
const forward=new THREE.Vector3(0,0,-1);
const axis=v=>Number.isFinite(v)&&Math.abs(v)>.17?Math.sign(v)*(Math.min(1,Math.abs(v))-.17)/.83:0;
export function stick(pad){
  const a=pad?.axes, start=a?.length>=4?2:0;
  return [axis(a?.[start]),axis(a?.[start+1])];
}
export function snapDirection(x,latched){
  if(Math.abs(x)<.25)return 0;
  if(latched||Math.abs(x)<.7)return null;
  return -Math.sign(x)*Math.PI/6;
}
function hand(){
  return {previous:new THREE.Vector3(),pull:0,downward:0,lastGrip:false,pad:null,source:null,ray:null,grip:null,b:[],pressed:[],motion:new THREE.Vector3(),last:null,
    squeeze:0,pinch:false,optical:false,palmQ:new THREE.Quaternion(),
    anatomy:{position:new THREE.Vector3(),orientation:new THREE.Quaternion()},
    position:new THREE.Vector3(),quaternion:new THREE.Quaternion(),tracked:false};
}
// With an optical hand, reconstruct a palm frame from the wrist and MCP
// joints. Keep its dorsal normal on +Y and the extended fingers on -Z.
// Incomplete joint samples fall back to the runtime's controller poses.
const sideAxis=new THREE.Vector3(),upAxis=new THREE.Vector3(),backAxis=new THREE.Vector3();
const handBasis=new THREE.Matrix4(),jointPoint=new THREE.Vector3();
function joints(h,src,frame,ref){
  if(!src?.hand||!frame.getJointPose)return false;
  const at=name=>{
    const joint=src.hand.get(name);
    return joint&&frame.getJointPose(joint,ref)?.transform.position;
  };
  const wrist=at('wrist'),index=at('index-finger-phalanx-proximal')||at('index-finger-metacarpal');
  const pinky=at('pinky-finger-phalanx-proximal')||at('pinky-finger-metacarpal');
  const middle=at('middle-finger-phalanx-proximal');
  if(!wrist||!index||!pinky||!middle)return false;
  backAxis.subVectors(wrist,middle);
  const length=backAxis.length();
  if(length<.025||length>.17)return false;
  backAxis.normalize();
  sideAxis.subVectors(pinky,index).multiplyScalar(src.handedness==='left'?-1:1);
  upAxis.crossVectors(backAxis,sideAxis);
  if(upAxis.lengthSq()<.00002)return false;
  upAxis.normalize();sideAxis.crossVectors(upAxis,backAxis);
  h.anatomy.position.copy(wrist);
  h.anatomy.orientation.setFromRotationMatrix(handBasis.makeBasis(sideAxis,upAxis,backAxis));
  const tip=at('middle-finger-tip'),thumb=at('thumb-tip'),finger=at('index-finger-tip');
  if(tip)h.squeeze=1-THREE.MathUtils.smoothstep(jointPoint.copy(tip).distanceTo(wrist)/length,.84,1.72);
  if(thumb&&finger)h.pinch=jointPoint.copy(thumb).distanceTo(finger)<(h.pinch?.033:.020);
  else h.pinch=false;
  h.grip=h.anatomy;
  return true;
}
function sample(h,src,frame,ref) {
  h.source=src;h.pad=src?.gamepad;
  h.ray=src?.targetRaySpace?frame.getPose(src.targetRaySpace,ref)?.transform:null;
  h.grip=src?.gripSpace?frame.getPose(src.gripSpace,ref)?.transform:null;
  const button=h.pad?.buttons?.[1];
  h.squeeze=clamp(button?.value||Number(!!button?.pressed),0,1);
  h.optical=joints(h,src,frame,ref);
  if(!h.optical)h.pinch=false;
  h.tracked=!!(h.grip||h.ray);
  if(!h.tracked)h.squeeze=0;
  for(let i=0;i<6;i++){
    const button=h.pad?.buttons?.[i];
    const v=h.tracked&&!!(button?.pressed||button?.value>.6||
      (h.optical&&((i===0&&h.pinch)||(i===1&&h.squeeze>(h.b[1]?.44:.66)))));
    h.pressed[i]=v&&!h.b[i];h.b[i]=v;
  }
}
function overlay(scene){
  const c=document.createElement('canvas');c.width=1024;c.height=192;
  const g=c.getContext('2d'), map=new THREE.CanvasTexture(c);
  map.colorSpace=THREE.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=THREE.LinearFilter;
  const panel=new THREE.Mesh(new THREE.PlaneGeometry(1.04,.195),
    new THREE.MeshBasicMaterial({map,depthTest:false,depthWrite:false,transparent:true,toneMapped:false}));
  panel.renderOrder=10005;panel.name='Headset instruments';panel.visible=false;scene.add(panel);
  const dot=new THREE.Mesh(new THREE.RingGeometry(.006,.010,24),
    new THREE.MeshBasicMaterial({color:0xffdd83,side:THREE.DoubleSide,depthWrite:false,depthTest:false,toneMapped:false}));
  dot.renderOrder=10004;dot.visible=false;scene.add(dot);
  let last='';
  return {
    update(view,lines,aim,menu){
      panel.visible=true;
      panel.position.set(0,menu?-.04:-.42,-1.38).applyQuaternion(view.quaternion).add(view.position);
      panel.quaternion.copy(view.quaternion);panel.scale.setScalar(menu?1.23:1);
      dot.visible=!!aim&&!menu;
      if(dot.visible){dot.position.copy(view.position).addScaledVector(aim,3);dot.quaternion.copy(view.quaternion);}
      const next=lines.join('|');if(last===next)return;last=next;
      g.clearRect(0,0,1024,192);g.fillStyle='rgba(10,23,29,.9)';
      g.beginPath();g.roundRect(4,4,1016,184,25);g.fill();
      g.strokeStyle='#ae8651';g.lineWidth=3;g.stroke();g.textAlign='center';
      lines.forEach((s,i)=>{g.font=(i===1?'bold 40':'600 29')+'px system-ui';g.fillStyle=['#88d7bb','#fff1cf','#e0be85'][i];
        g.fillText(s,512,[48,108,157][i],976);});
      map.needsUpdate=true;
    },
    hide(){panel.visible=dot.visible=false;}
  };
}
// Displacement is viewer-relative so leaning or turning the headset alone
// cannot move the character. A return stroke never produces reverse thrust.
// WebXR cannot see the flat-screen reel meter. Read the same live green
// window and pull counts, without changing the fight, input or payout rules.
export function headsetFishingCue(state){
  if(state?.phase==='bite')return ['A   Hook it now','Fish on the line'];
  if(state?.phase==='fight'&&state.fight){
    const f=state.fight,green=Math.abs(f.p-f.zc)<=f.zone/2;
    return [green?'GREEN   ·   A   Pull now':'Wait for green',
      f.got+'/'+f.need+' pulls   ·   '+(STRIKES-f.miss)+' strikes left'];
  }
  if(state?.phase==='wait')return ['Wait for a bite','Stay still'];
  if(state?.phase==='casting')return ['Casting…','Stay still'];
  if(state?.phase==='landing')return ['Landing your fish','Confirming the catch'];
  return null;
}

export function strokeInput(h,head,forward,dt,armed,relative) {
  const pos=h.grip?.position;
  h.pull=h.downward=0;
  if(!armed||!pos||!h.b[1]){h.lastGrip=false;return;}
  relative.copy(pos).sub(head);
  if(h.lastGrip&&dt>.001&&dt<=.1&&h.previous.distanceToSquared(relative)<.065){
    const horizontal=(h.previous.x-relative.x)*forward.x+(h.previous.z-relative.z)*forward.z;
    h.pull=clamp((horizontal/dt-.12)*.91,0,1);
    h.downward=clamp(((h.previous.y-relative.y)/dt-.06)*1.4,0,1);
  }
  h.lastGrip=true;h.previous.copy(relative);
}
export function createHeadset(ctx,onEnd,stations){
  const {scene,renderer,player,dock}=ctx, xr=renderer.xr;
  const origin=new THREE.Group(),camera=new THREE.PerspectiveCamera(70,1,.075,9000);
  origin.name='Player tracking origin';origin.add(camera);scene.add(origin);
  const left=hand(),right=hand(),q=new THREE.Quaternion(),r=new THREE.Quaternion();
  const base=new THREE.Vector3(), local=new THREE.Vector3(),lean=new THREE.Vector3();
  const look=new THREE.Vector3(),pointing=new THREE.Vector3(), saved=new THREE.Vector3();
  let session=null,live=false,closing=false,neutral=true,latched=false,sailLatch=false,calibrated=false;
  let rotation=0,shipHeading=0,normalShadows,menu=false,menuIndex=0,menuLatch=false,commands=[];
  let lastBlade=null;
  let steering=0,prevJoy=null,prevAim=null,ui=null,hasPose=false,swingReady=false,swingAt=0,gripX=null;
  const relative=new THREE.Vector3(),rawLook=new THREE.Vector3();
  const cordStart=new THREE.Vector3(),cordBack=new THREE.Vector3();
  let pulledSide='',spent=false;
  function pullCord(side){
    if(!side||!right.grip||!right.b[1]){
      pulledSide='';spent=false;return false;
    }
    relative.copy(right.grip.position).sub(local);
    if(pulledSide!==side){
      // Arm on a fresh squeeze so switching stations with a closed grip
      // cannot fire. A held or disconnected controller never repeats a shot.
      if(!right.pressed[1])return false;
      pulledSide=side;cordStart.copy(relative);spent=false;
      cordBack.copy(rawLook).negate();cordBack.y=0;cordBack.normalize();
      pulse(1,.16,22);return false;
    }
    const delta=relative.sub(cordStart);
    if(delta.lengthSq()>.42*.42||left.pressed[0]||right.pressed[0])spent=true;
    if(!spent&&delta.dot(cordBack)>.14){spent=true;return true;}
    return false;
  }
  let swimPush=0,stepPush=0,rideW=null,deckDelta=0,blink=null,pullRate=1;
  function pulse(i,amount,ms){
    const pad=i?right.pad:left.pad;
    try{
      const a=pad?.hapticActuators?.[0]||pad?.vibrationActuator;
      a?.pulse?.(amount,ms)?.catch?.(()=>{});
    }catch{}
  }
  function face(heading){
    if(!hasPose)return;
    const change=heading-Math.atan2(look.x,look.z);
    rotation+=change;origin.rotation.y=rotation;
    look.copy(rawLook).applyQuaternion(origin.quaternion);
  }
  const clear=()=>{
    left.lastGrip=right.lastGrip=false;pulledSide='';spent=false;
    stepPush=swimPush=0;pullRate=1;
    steering=0;gripX=null;
    clearFoot();
    left.last=right.last=lastBlade=null;swingReady=false;
  };
  const recenter=()=>{calibrated=false;};
  function finish(){
    if(!session)return;
    clear();ui?.hide();if(blink)blink.visible=false;origin.visible=false;live=false;closing=false;
    xr.enabled=false;renderer.shadowMap.enabled=normalShadows;
    session=null;hasPose=false;calibrated=false;menu=false;
    onEnd();
  }
  async function stop(){
    if(!session||closing)return;
    closing=true;clear();
    try {await session.end();}catch(e){closing=false;console.warn('[vr] exit failed',e);}
  }
  async function start(){
    if(session) return;
    // Request during the actual button click. Do not await an import first.
    const s=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','hand-tracking']});
    session=s;normalShadows=renderer.shadowMap.enabled;
    try{
      ui ||= overlay(scene);
      if(!blink){
        blink=new THREE.Mesh(new THREE.SphereGeometry(.45,16,8),
          new THREE.MeshBasicMaterial({color:0x06111b,transparent:true,side:THREE.BackSide,depthTest:false,depthWrite:false}));
        blink.visible=false;blink.renderOrder=10010;scene.add(blink);
      }
      origin.visible=true;neutral=true;latched=false;sailLatch=false;calibrated=false;menuIndex=0;
      ctx.releasePad();ctx.canvas.ownerDocument.exitPointerLock?.();
      xr.enabled=true;xr.setReferenceSpaceType('local');
      xr.setFramebufferScaleFactor(.85);xr.setFoveation(.55);
      renderer.shadowMap.enabled=false;
      s.addEventListener('visibilitychange',()=>{clear();neutral=true;});
      s.addEventListener('end',()=>{queueMicrotask(()=>{if(session===s)finish();});},{once:true});
      await xr.setSession(s);
      if(session!==s)throw Error('Session ended during setup');
      xr.getReferenceSpace()?.addEventListener?.('reset',recenter);
      live=true;
    }catch(err){
      try{await s.end();}catch{}
      finish();throw err;
    }
  }
  function actions(d,m){
    const rows=[];
    for(let i=0;i<4;i++){
      const a=d?.viewAction?.(i);
      if(a)rows.push([a,()=>d.viewPress(i)]);
    }
    if(m==='foot' && d?.onFoot) rows.push(['Crouch / stand',()=>d.viewCrouch()]);
    if(m==='helm' && d?.docking?.mode==='docked') rows.push(['Set sail',()=>d.setSail()]);
    if(m==='helm'&&stations){
      if(stations.boarding)rows.push(['Skip climb',()=>stations.select('')]);
      else if(d?.docking?.mode!=='docked'){
        rows.push(['Port gun',()=>stations.select('port')],['Starboard gun',()=>stations.select('star')],['Wheel',()=>stations.select('')]);
        if(d?.canViewDeck)rows.push(['Walk deck',()=>d.viewWalkDeck()]);
      }
    }
    rows.push(['Recenter',recenter],['Exit VR',stop]);
    return rows;
  }
  function weaponHand(d){
    const gear=d?.pirate?.viewLook?.gear||d?.pirate?.object?.userData?.gear||d?.battle?.rig?.fig?.userData?.gear;
    return bladeIndex(gear,d?.battle?.rig)?right:left;
  }
  function input(frame,dt,m){
    const d=dock(), w=d?.walker?.w, p=player(),sea=m==='helm';
    hasPose=false;left.tracked=right.tracked=false;
    if(!live||!frame||closing||session.visibilityState==='hidden'||session.visibilityState==='visible-blurred'){
      clear();return;
    }
    const ref=xr.getReferenceSpace(), head=frame.getViewerPose(ref)?.transform;
    if(!head){clear();return;}
    hasPose=true;
    const sources=Array.from(session.inputSources);
    sample(left,sources.find(s=>s.handedness==='left'),frame,ref);
    sample(right,sources.find(s=>s.handedness==='right')||sources.find(s=>s.handedness==='none'),frame,ref);
    const [lx,ly]=stick(left.pad), [rx,ry]=stick(right.pad);
    q.copy(head.orientation);local.copy(head.position);
    look.copy(forward).applyQuaternion(q);
    rawLook.copy(look);
    deckDelta=m==='deck'?(d?.deckYaw||0):0;
    if(!calibrated){
      base.copy(local);
      const face=sea?p.yaw+(stations?.binding?.offset||0):m==='canoe'?d.canoe.cam.yaw:w.camYaw+deckDelta;
      rotation=face-Math.atan2(look.x,look.z);
      calibrated=true;shipHeading=p.yaw;
    }
    if(sea){rotation+=p.yaw-shipHeading;shipHeading=p.yaw;}
    if(neutral){
      neutral=left.b.some(Boolean)||right.b.some(Boolean)||Math.abs(lx)+Math.abs(ly)+Math.abs(rx)+Math.abs(ry)>.2;
    }
    if(!neutral && !menu){
      const delta=snapDirection(rx,latched);
      if(delta!==null){rotation+=delta;latched=!!delta;}
    }
    origin.rotation.y=rotation;
    look.applyQuaternion(origin.quaternion);
    const heading=Math.atan2(look.x,look.z);
    if(m==='canoe')d.canoe.cam.yaw=heading;
    else if(!sea){w.camYaw=heading-deckDelta;w.look=performance.now();
      // Free-swim uses the same pitch convention as desktop. Do not use
      // controller pointing or the rendered XR array camera as swim heading.
      if(m==='foot'&&w.freeSwimming)w.pitch=-Math.asin(clamp(look.y,-1,1));
    }
    if(right.ray)pointing.copy(forward).applyQuaternion(r.copy(right.ray.orientation)).applyQuaternion(origin.quaternion);
    else pointing.copy(look);
    if(neutral){clear();return;}
    if(!sea||!right.tracked||!right.b[1]||stations?.boarding)pullCord('');
    const water=m==='foot'&&w?.body?.swim&&!w.ride;
    const ladder=w?.ridePose==='ladder'&&!!w.ride&&!sea;
    const blade=m==='foot'&&!w.ride&&(water?d.battle?.swimSword:d.battle?.zone===1)?weaponHand(d):null;
    // A sword stroke can never propel the swimmer. Leave the other hand
    // (including a hook) and the left stick available for forward travel.
    for(const h of [left,right])strokeInput(h,local,rawLook,dt,h!==blade&&!menu&&(water||ladder||stations?.boarding),relative);
    if(lx||ly||rx||ry||left.pressed.some(Boolean)||right.pressed.some(Boolean))ctx.activity();
    if(left.pressed[5]){
      menu=!menu;menuIndex=0;menuLatch=true;clear();
      if(menu)commands=actions(d,m);
      return;
    }
    if(menu){
      clear();
      if(Math.abs(ry)<.25)menuLatch=false;
      if(Math.abs(ry)>.55&&!menuLatch){menuIndex=(menuIndex+Math.sign(ry)+commands.length)%commands.length;menuLatch=true;}
      if(right.pressed[5])menu=false;
      else if(right.pressed[4]||right.pressed[0]){
        const entry=commands[menuIndex];menu=false;
        // A changing dock prompt must never turn a selection into another action.
        actions(d,m).find(a=>a[0]===entry?.[0])?.[1]();
      }
      return;
    }
    if(sea&&stations?.boarding){
      clearFoot();steering=0;
      stepPush=Math.max(stepPush*Math.exp(-dt*7),left.downward,right.downward);
      pullRate=left.lastGrip||right.lastGrip?stepPush:1;
      if(right.pressed[4]||left.pressed[4])stations.select('');
      return;
    }
    pullRate=1;
    if(right.pressed[4]&&d?.viewAction?.(0)){d.viewPress(0);return;}
    if(sea){
      clearFoot();
      if(d?.on&&d.docking&&d.docking.mode!=='sea'){
        steering=0;
        if(ly<-.6&&!sailLatch&&d.docking.mode==='docked')d.setSail();
        sailLatch=Math.abs(ly)>.38;return;
      }
      if(left.pressed[4]){stations?.cycle();pulse(0,.22,30);}
      // Squeeze and move the hand across the wheel to steer, or use the stick.
      const grip=!stations?.side&&right.b[1]&&right.grip;
      if(!grip)gripX=null;
      else gripX??=grip.position.x;
      steering=grip?clamp((gripX-grip.position.x)*5,-1,1):-lx;
      if(Math.abs(ly)<.3)sailLatch=false;
      if(Math.abs(ly)>.65&&!sailLatch){ctx.sail(p.sail-Math.sign(ly));sailLatch=true;}
      if(right.pressed[5])ctx.anchor();
      if(left.pressed[0])ctx.fire('port');
      if(right.pressed[0])ctx.fire('star');
      if(pullCord(stations?.side))ctx.fire(stations.side);
      return;
    }
    steering=0;gripX=null;
    if(prevJoy&&w.joy!==prevJoy)clearFoot();
    prevJoy=w.joy;
    prevJoy.on=(!w.ride||ladder)&&!!(lx||ly);prevJoy.x=lx;prevJoy.y=ly;
    if(water){
      swimPush=Math.max(swimPush*Math.exp(-dt*3.75),left.pull,right.pull);
      if(Math.abs(lx)+Math.abs(ly)<.12&&swimPush>.13){
        prevJoy.on=true;prevJoy.y=-swimPush;
      }
    }else swimPush=0;
    if(rideW&&rideW!==w)delete rideW.xrClimb;
    rideW=w;
    if(ladder&&(left.lastGrip||right.lastGrip)){
      stepPush=Math.max(stepPush*Math.exp(-dt*7),left.downward,right.downward);
      w.xrClimb=stepPush;
    }else{stepPush=0;delete w.xrClimb;}
    if(right.pressed[5] && !d.canoeing)d.walker.jump();
    if(right.pressed[3]){
      if(w.ride?.isZipline&&d.viewAction(1))d.viewPress(1);
      else if(m==='foot'&&!w.ride)d.viewCrouch();
    }
    if(left.pressed[4]&&m==='foot')d.viewCycle();
    if(blade!==left&&left.pressed[1]&&!water&&!ladder&&!w.ride?.isZipline&&d.viewAction(1)){d.viewPress(1);return;}
    const battle=d.battle;
    if(battle?.tps?.st){prevAim=battle.tps.st;prevAim.adsHeld=left.b[0]&&battle.tps.on;}
    const weapon=blade||right;
    const source=blade?.grip&&blade.source;
    if(source!==lastBlade||!source){
      left.last=right.last=null;swingReady=false;lastBlade=source;
    }
    let swing=false;
    if(source){
      const now=performance.now();
      // Motion relative to the head excludes room-scale steps. Establish
      // a quiet sample after a hand swap, lost tracking or a long frame.
      blade.motion.copy(blade.grip.position).sub(local);
      const elapsed=blade.last!==null?(now-blade.last)/1000:0;
      const gap=blade.motion.distanceTo(saved);
      const valid=elapsed>0&&elapsed<.10&&gap<.26;
      const speed=valid?gap/elapsed:0;
      saved.copy(blade.motion);blade.last=now;
      if(!valid)swingReady=false;
      else if(speed<.6)swingReady=true;
      if(blade.b[1]&&speed>1.9&&swingReady&&now>swingAt)swing=true;
      if(swing||blade.pressed[0]){swingReady=false;swingAt=now+360;}
    }
    if(m==='foot'&&(weapon.pressed[0]||swing)){
      const accepted=battle?.attack?.();
      if(blade&&accepted)pulse(blade===right?1:0,.26,42);
    }
  }
  function clearFoot(){
    if(rideW){delete rideW.xrClimb;rideW=null;}
    if(prevJoy){prevJoy.on=false;prevJoy.x=prevJoy.y=0;prevJoy=null;}
    if(prevAim){prevAim.adsHeld=false;prevAim=null;}
  }
  function place(eye,view,m,fade=0){
    if(!hasPose){ui?.hide();if(blink)blink.visible=false;return;}
    // Anchor seated and standing users at the same eye height. Clamp room-scale
    // translation to the player footprint, leaving simulator collision authoritative.
    lean.copy(local).sub(base);
    const dy=clamp(lean.y,-.45,.22);lean.y=0;lean.clampLength(0,.18);lean.y=dy;
    origin.position.copy(lean).sub(local).applyQuaternion(origin.quaternion).add(eye);
    origin.updateMatrixWorld(true);
    view.position.copy(local).applyMatrix4(origin.matrixWorld);
    view.quaternion.copy(origin.quaternion).multiply(q);
    if(blink){
      blink.visible=fade>.001;
      if(blink.visible){blink.position.copy(view.position);blink.material.opacity=clamp(fade,0,1);}
    }
    for(const h of [left,right]){
      const pose=h.grip||h.ray;if(!pose)continue;
      h.position.copy(pose.position).applyMatrix4(origin.matrixWorld);
      h.quaternion.copy(origin.quaternion).multiply(r.copy((h.ray||pose).orientation));
      h.palmQ.copy(origin.quaternion).multiply(r.copy(pose.orientation));
    }
  }
  function hud(m){
    if(!hasPose||!ui)return;
    const d=dock(),p=player(),atSea=m==='helm', me=d?.battle?.me, a=d?.viewAction?.(0,{ambient:true});
    const hp=Math.ceil(!atSea&&me?.onFoot?me.hp:p.hp);
    const weapon=['Unarmed','Sword','Musket'][d?.battle?.zone||0];
    const trigger=weaponHand(d)===left?'LT':'RT';
    const title=atSea?'HELM   /   SAIL '+p.sail:m==='deck'?'ON DECK':m==='canoe'?'CANOE':weapon.toUpperCase();
    const prompt=a?'A   '+a:atSea?'Triggers   Fire port / starboard':m==='canoe'?'Left stick   Paddle     Y   Actions':'X   Weapon     B   Jump     RT   Attack';
    const w=d?.walker?.w,cd=side=>{const sec=broadsideTime(p,side);return sec?sec.toFixed(1)+'s':'Ready';};
    let detail=atSea?'B   Anchor      Y   Actions':'Grip L   Secondary      Y   Actions';
    let caption=title+'     ·     '+hp+' HP',hint=prompt;
    if(m==='foot'&&weapon==='Sword'&&!a)hint='X   Weapon     B   Jump     '+trigger+'   Slash';
    if(atSea&&stations?.boarding){caption='BOARDING';hint='A   Skip climb';detail='Grip and pull down   ·   Release for auto climb';}
    else if(atSea&&d?.docking?.mode!=='docked'){
      caption=(stations?.side==='port'?'PORT GUN':stations?.side==='star'?'STARBOARD GUN':'HELM')+'   ·   Sail '+p.sail+'   ·   '+hp+' HP';
      hint='LT   Port '+cd('port')+'      RT   Starboard '+cd('star');
      detail=stations?.side?'Right grip + pull to fire   ·   X   Station   ·   Y   Actions':'X   Change station      B   Anchor      Y   Actions';
    }else if(!atSea&&w?.ridePose==='ladder'){
      hint='Grip and pull down to climb';detail='Release both for auto climb   ·   Y   Actions';
    }else if(!atSea&&w?.ride?.isZipline){
      hint='A   Drop     R3   Reverse';detail='X   Weapon     RT   Attack     Y   Actions';
    }else if(m==='foot'&&w?.body?.swim){
      const oxygen=d?.scubaOxygen?.airLeft;
      const depth=d.walker.freeSwim?.depth||0;
      caption=(w.freeSwimming?'DIVE   '+depth.toFixed(1)+' m':'SWIM')+(Number.isFinite(oxygen)?'    O₂ '+Math.ceil(oxygen)+' s':'')+'     ·     '+hp+' HP';
      hint=a?'A   '+a:'Pull both grips or use left stick';
      detail='X   Sword   ·   Y   '+(d?.viewAction?.(1)||'Actions');
      if(d?.battle?.swimSword){
        hint=trigger+'   Slash shark   ·   X   Sheathe';
        detail='Pull with the free hand or use the left stick';
      }
    }else if(m==='deck')detail='Y   Return to helm or open actions';
    const fish=!atSea&&headsetFishingCue(d?.viewFishing);
    if(fish){caption=(m==='canoe'?'CANOE':'')+' FISHING';[hint,detail]=fish;}
    const info=menu?['QUICK ACTIONS     '+(menuIndex+1)+' / '+commands.length,commands[menuIndex]?.[0],'Right stick   Browse      A   Select      B   Back']:
      [caption,hint,detail];
    ui.update(ctx.camera,info,!atSea&&d?.battle?.zone===2?pointing:null,menu);
  }
  return { start,stop,input,place,hud,camera,recenter,left,right,pulse,face,get pullRate(){return pullRate;},
    aim(out){if(hasPose)out.copy(pointing);},
    get active(){return live;}, get steering(){return steering;} };
}
