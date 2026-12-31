import { tr, onLanguageChange } from './i18n.js';
import * as THREE from 'three';
import {createMotion,broadsideTime} from './viewMotion.js';
import {createStations,wheelFov} from './viewStations.js';
import {localDigFrame} from './dock/digVisual.js';
import { createViewHands } from './viewHands.js';

const limit = THREE.MathUtils.clamp;
const storageKey = 'pfp_perspective_1';
const get = id => document.getElementById(id);
const editable = el => el?.isContentEditable || !!el?.closest?.('[role="textbox"]') || /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName || '');
const first = 'First person', third = 'Third person';
const presets=['Near','Medium','Far'];
const distances={foot:[3.8,7,12.8],deck:[3.8,7,12.8],canoe:[6.2,10.5,17.5],helm:[.71,1,1.49]};
const presetIndex=n=>Number.isInteger(n)&&n>=0&&n<presets.length?n:-1;
export function viewSettings(raw) {
  const num = (v,lo,hi,d) => Number.isFinite(v) ? limit(v,lo,hi) : d;
  return { first:raw?.first === true, fov:num(raw?.fov,60,100,78), sensitivity:num(raw?.sensitivity,.25,2.5,1) };
}
// A real immersive-vr capability is required before changing the game's
// default view. Device markers narrow this convenience to headset browsers,
// not ordinary desktops with a PC VR runtime, phones or Ray-Ban smart glasses.
// Vision Pro Safari may use the same desktop UA as Mac Safari: its positive
// immersive-vr capability, rather than a version number, is the discriminator.
export function headsetBrowser(ua='',supported=false,touchPoints=0) {
  if(supported!==true||typeof ua!=='string')return '';
  if(/\bOculusBrowser\//i.test(ua)&&/\b(?:Quest(?:\s+(?:[23]S?|Pro))?|VR)\b/i.test(ua))return 'quest';
  if(/\b(?:Apple Vision Pro|visionOS)\b/i.test(ua))return 'vision';
  if(/\bMacintosh\b/i.test(ua)&&/\bAppleWebKit\//i.test(ua)&&/\bVersion\//i.test(ua)&&/\bSafari\//i.test(ua)&&
    !/\b(?:iPhone|iPad|iPod|Mobile|Chrome|Chromium|CriOS|FxiOS|Edg|EdgiOS|Firefox|OPR)\b/i.test(ua)&&touchPoints===0)return 'vision';
  return '';
}
export function viewMode(d) {
  if (d?.canoeing) return 'canoe';
  if (d?.deckWalking) return 'deck';
  if (d?.walker?.active && (d.onFoot || d.inHull)) return 'foot';
  return 'helm';
}
export function eyeHeight(w) {
  if(w.freeSwimming) return Math.min(w.y+.89, (w.body?.surf ?? Infinity)-.17);
  if(w.body?.swim) return Number.isFinite(w.body.surf) ? w.body.surf+.32 : w.y+1.1;
  return w.y + (w.stairOffset || 0) + 1.55 - (w.cameraDrop || 0);
}
// The ocean's coarse triangle crest can sit above its smooth physics sample.
export function surfaceSwimEye(y, drawn) {
  if(!Number.isFinite(drawn))return y;
  const minimum=drawn+.25, delta=y-minimum, knee=.12;
  if(delta>=knee)return y;
  if(delta<=-knee)return minimum;
  // Round the clamp without lag at a passing crest; keep ordinary strokes unchanged.
  return minimum+(delta+knee)**2/(4*knee);
}
// Keep the horizon level. The feet follow the physical deck, but the player's head
// isn't parented to the animated skull or the ship's pitch and roll.
export function placeEye(out, d, player, mode) {
  const w=d?.walker?.w;
  if (mode==='canoe') {
    const c=d.canoe.state;
    out.set(0,1.26,.55);
    if (d.canoe.mesh) return d.canoe.mesh.localToWorld(out);
    return out.set(c.cx,c.y+1.26,c.cz);
  }
  if (mode==='foot' || mode==='deck') {
    if(mode==='deck') {
      if(d.viewRestEye?.(out))return out;
      d.pirate.object.getWorldPosition(out);
      out.y+=eyeHeight(w)-w.y-(w.stairOffset||0);
      return out;
    }
    return out.set(w.x,eyeHeight(w),w.z);
  }
  const mesh=player.mesh, ud=mesh.userData;
  const stand=ud.captainRoute?.stand || ud.anchors?.find(a=>a.role==='captain')?.pos;
  if(stand) {
    const body=ud.body || mesh, deck=body.getObjectByName('pvpLift') || body;
    return deck.localToWorld(out.set(stand.x,stand.y+2.04,stand.z));
  }
  if(ud.captainMesh) {
    ud.captainMesh.getWorldPosition(out);out.y+=2.04;return out;
  }
  return mesh.localToWorld(out.set(0,5,-(ud.len||24)*.32));
}
// The 3P lens normally sits meters back. A fort wall, tower room, water bank
// or interpolated boom can legitimately stop at the pirate's head instead.
// Never extend the boom through the wall; mask only the local render in the
// collision case. Keep the projection, physical body and aim ray untouched.
function createAvatarLensGuard(camera) {
  const eye = new THREE.Vector3(), plane = new THREE.Vector3(), inverse = new THREE.Matrix4();
  let close = false, prior = null;
  function within(p, pad) {
    const r2 = p.x*p.x + p.z*p.z;
    const head = p.y - limit(p.y,1.29,1.96), chest = p.y - limit(p.y,.45,1.25);
    return r2 + head*head < (.54+pad)**2 || r2 + chest*chest < (.44+pad)**2;
  }
  return actor => {
    if (actor !== prior || !actor?.visible) { prior = actor; close = false; }
    if (!actor?.visible) return false;
    // Quick reject of the normal, unobstructed boom. Parent transforms matter
    // aboard a ship and the pirate root can tilt or lower during swim/slide.
    actor.getWorldPosition(eye);
    if (camera.position.distanceToSquared(eye) > 16) { close = false; return false; }
    const proj = camera.projectionMatrix.elements, near = camera.near;
    const halfW = near / Math.abs(proj[0]), halfH = near / Math.abs(proj[5]);
    const margin = close ? .15 : .025; // hysteresis prevents flicker at the boundary
    plane.set(proj[8]*halfW,proj[9]*halfH,-near)
      .applyQuaternion(camera.quaternion).add(camera.position);
    inverse.copy(actor.matrixWorld).invert();
    plane.applyMatrix4(inverse);
    eye.copy(camera.position).applyMatrix4(inverse);
    close = within(eye,margin) ||
      within(plane,margin + Math.min(.45,Math.hypot(halfW,halfH)));
    return close;
  };
}
export function createPlayerView(ctx) {
  const {game, scene, camera, renderer, canvas, player, dock, blocked, spectating}=ctx;
  let opts=viewSettings(), distance=-1, appliedDistance=-1, distanceMode='', distanceOwner=null;
  try {
    const raw=JSON.parse(localStorage.getItem(storageKey));
    opts=viewSettings(raw);distance=presetIndex(raw?.distance);
  } catch {}
  const motion=createMotion(),stations=createStations(ctx);
  const seaUI=get('pv-sea'),cycle=get('pv-station'),deckButton=get('pv-deck'),steady=get('pv-steady'),fade=get('pv-fade');
  let dtView=0;
  let quiet=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches||false;
  try {const prior=localStorage.getItem('pfp_steady');if(prior!=null)quiet=prior==='1';}catch{}
  if(steady){steady.checked=quiet;steady.onchange=()=>{quiet=steady.checked;try{localStorage.setItem('pfp_steady',quiet?'1':'0');}catch{}};}
  const cycleStation=()=>{if(active&&mode==='helm'&&canControl())stations.cycle();};
  function deckAction(wheelOnly=false){
    const d=dock();
    if(!active||mode!=='helm'||xr()||d?.viewSuspended||!canControl()||stations.boarding||
      (wheelOnly&&stations.side&&d?.docking?.mode!=='docked')||!d?.canViewDeck)return false;
    if(!d.viewWalkDeck?.())return false;
    // Stay captured during a physical helm-to-deck transition; menus release below.
    return true;
  }
  const leaveDockWheel=()=>deckAction(true);
  if(cycle){cycle.onclick=cycleStation;cycle.title='Cycle port, starboard and helm';}
  if(deckButton)deckButton.onclick=()=>deckAction();
  function stationLabels(d,p,sea){
    if(!seaUI)return;
    const hasCannons=!!p.mesh.userData.gunSlots?.length;
    const stationAvailable=stations.boarding||d?.docking?.mode!=='docked'&&hasCannons;
    const walkAvailable=!!d?.canViewDeck&&!stations.boarding&&d?.docking?.mode!=='docked';
    const show=sea&&!xr()&&(stationAvailable||walkAvailable);
    seaUI.hidden=!show;if(!show)return;
    const side=stations.side;
    const cd=side?broadsideTime(p,side):0;
    if(cycle){
      cycle.hidden=!stationAvailable;
      const label=stations.boarding?tr('Skip climb'):side?(side==='port'?tr('Port')+' · Q':tr('Starboard')+' · E')+(cd?' · '+cd.toFixed(1)+' s':' · '+tr('Ready')):tr('Cannon view');
      if(cycle.textContent!==label)cycle.textContent=label;
    }
    if(deckButton){
      deckButton.hidden=!walkAvailable;
      const button=!side&&ctx.padDeckGlyph?.(),label=tr('Walk deck')+' · '+(button||'Z');
      if(deckButton.textContent!==label)deckButton.textContent=label;
      deckButton.title=ownLock?'Press Z, or press Alt to free the mouse.':'Walk the deck without stopping the ship · Z';
    }
  }
  function save(){try{localStorage.setItem(storageKey,JSON.stringify({...opts,distance}));}catch{}}
  let vr=null, pending=false, active=false, mode='', lastW=null, lastBody=null, hands=null, drag=null;
  let caveAuto=false,caveSafe=0;
  let nextCoverCheck=0,offset=0, elevation=.09, ownLock=false, lookRequested=false, cursorFree=false, hover=null, lockSeq=0, captureAt=-Infinity, freshCapture=false;
  const pos=new THREE.Vector3(), ropeAim=new THREE.Vector3(), dir=new THREE.Vector3(), original=new THREE.Vector3(), rotation=new THREE.Quaternion();
  const eyeRay={ origin:[0,0,0], direction:[0,0,1] };
  const status=get('pv-status'), toggleBtn=get('pv-toggle'), enter=get('pv-vr'), reticle=get('pv-dot');
  let detectedHeadset='',viewOverridden=false;
  const autoFirst=()=>!!detectedHeadset&&!viewOverridden;
  const preferredFirst=()=>opts.first||autoFirst();
  const xr=()=>!!vr?.active;
  const play=()=>game.state==='playing' && player()?.alive && !spectating() && !ctx.disabled();
  const canControl=()=>play()&&!blocked()&&!editable(document.activeElement);
  // World-eye casino/tavern tables may still render first person, but always need a free cursor.
  const canMouseLook=()=>opts.first&&!detectedHeadset&&!xr()&&canControl()&&ctx.desktopMouse?.()!==false&&
    !ctx.cursorBlocked?.()&&!dock()?.viewSuspended&&!dock()?.posed&&!dock()?.walker?.w?.down;
  onLanguageChange(() => labels());
  function labels(){
    const isFirst=preferredFirst();
    const label=isFirst ? tr(first) : distance<0 ? tr(third) : tr(third)+' · '+tr(presets[distance]);
    toggleBtn.textContent=label;
    toggleBtn.setAttribute('aria-pressed',String(isFirst));
    get('pv-options').hidden=!isFirst;
    const fovValue=opts.fov+'°', sensValue=Math.round(opts.sensitivity*100)+'%';
    get('pv-fov-value').textContent=fovValue;
    get('pv-sens-value').textContent=sensValue;
    get('pv-fov').setAttribute('aria-valuetext',fovValue);
    get('pv-sens').setAttribute('aria-valuetext',sensValue);
    get('pv-key').textContent=ctx.key() || 'Settings';
  }
  for (const [id,key,mul] of [['pv-fov','fov',1],['pv-sens','sensitivity',100]]) {
    const slider=get(id); slider.value=opts[key]*mul;
    slider.addEventListener('input',()=>{ opts[key]=+slider.value/mul;save();labels(); });
  }
  labels();
  function unlock(manual=false){
    if(manual)cursorFree=true;
    ++lockSeq;lookRequested=false;drag=null;hover=null;
    if(document.pointerLockElement===canvas)document.exitPointerLock?.();
    ownLock=false;
  }
  function lock(){
    if (!canMouseLook()||!canvas.requestPointerLock||lookRequested||document.pointerLockElement) return false;
    cursorFree=false;hover=null;lookRequested=true;
    const seq=++lockSeq, failed=()=>{if(lockSeq===seq&&!ownLock)lookRequested=false;};
    try {
      const result=canvas.requestPointerLock();
      if(result?.catch)result.catch(failed);
      else if(!ownLock)setTimeout(failed,1800); // older void-returning browsers can fail silently
      return true;
    } catch {failed();return false;}
  }
  document.addEventListener('pointerlockchange',()=>{
    const was=ownLock;
    ownLock=document.pointerLockElement===canvas;
    hover=null;drag=null;
    if(ownLock){captureAt=performance.now();freshCapture=true;}else freshCapture=false;
    if(ownLock && (!lookRequested||!canMouseLook())){unlock();return;}
    // Browser Escape may release without delivering a keydown; do not relock
    // under the player's mouse until they choose to enter the world again.
    if(!ownLock){if(was&&lookRequested)cursorFree=true;lookRequested=false;}
  });
  document.addEventListener('pointerlockerror',()=>{lookRequested=false;hover=null;});
  function toggle(capture=false){
    if(xr()||pending)return;
    // Changing the view is always a manual choice for this voyage.
    opts.first=preferredFirst();viewOverridden=true;
    opts.first=!opts.first;save();labels();
    if(!opts.first) { unlock();clearWalker(); }
    else {cursorFree=false;hover=null;if(capture)lock();}
    showPerspective();
  }
  function showPerspective(){
    dock()?.toast?.(preferredFirst()?(!detectedHeadset&&ctx.desktopMouse?.()?'FIRST PERSON · ALT TO FREE MOUSE':'FIRST PERSON'):distance<0?'THIRD PERSON':'THIRD PERSON · '+presets[distance].toUpperCase(),1100);
  }
  function cycleView(capture=false,settings=false){
    if(xr()||pending||(!settings&&!canControl()))return;
    const wasFirst=preferredFirst();viewOverridden=true;
    if(wasFirst){opts.first=false;distance=0;appliedDistance=-1;unlock();clearWalker();}
    else if(distance===2){opts.first=true;cursorFree=false;hover=null;if(capture)lock();}
    else distance++;
    save();labels();showPerspective();
  }
  function useDistance(d,m){
    if(distance<0)return;
    const owner=m==='helm'?player()?.mesh:m==='canoe'?d?.canoe?.cam:d?.walker?.w;
    if(!owner||(appliedDistance===distance&&distanceMode===m&&distanceOwner===owner))return;
    if(m==='helm')ctx.seaDistance?.(distances.helm[distance]);
    else owner.dist=distances[m][distance];
    appliedDistance=distance;distanceMode=m;distanceOwner=owner;
  }
  toggleBtn.onclick=()=>cycleView(false,true);
  addEventListener('keydown',e=>{
    if(e.repeat||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||editable(e.target))return;
    if(active&&mode==='helm'&&!xr()&&canControl()){
      if(e.code==='KeyZ'&&deckAction()){e.preventDefault();return;}
      if((e.code==='BracketLeft'||e.code==='BracketRight')&&dock()?.docking?.mode!=='docked'){
        const side=e.code==='BracketLeft'?'port':'star';
        stations.select(stations.side===side?'':side);e.preventDefault();return;
      }
    }
    if(ctx.isToggle(e.code)&&canControl()&&!ctx.cursorBlocked?.()){e.preventDefault();cycleView(true);}
  });
  addEventListener('keydown',e=>{if(e.key==='Alt' || e.key==='Escape')unlock(true);},true);
  addEventListener('blur',()=>unlock(true));
  // Resume is a fresh user gesture after Settings. Controller/touch do not get captured.
  get('btn-resume')?.addEventListener('click',e=>{
    if(e.detail>0&&canMouseLook())lock();
  });
  canvas.addEventListener('pointerdown',()=>{ if(ownLock)drag=null; });
  // The selected view is per voyage. Do not discard FOV, sensitivity or chase distance.
  function startAtHelm(){
    opts.first=false;viewOverridden=false;caveAuto=false;caveSafe=0;unlock();cursorFree=false;clearWalker();appliedDistance=-1;
    reset();labels();
  }
  function reset(){
    offset=0; elevation=.09;stations.select('');
    const d=dock(),w=d?.walker?.w;
    if(w?.active && (preferredFirst()||xr())){ w.camYaw=w.yaw; w.pitch=w.cabinRestPitch||0; }
    if(d?.canoeing)d.canoe.camBehind();
    vr?.recenter();
  }
  function look(dx,dy) {
    if(!active||xr())return false;
    const d=dock(), w=d?.walker?.w, k=opts.sensitivity*(w?.lookK??1);
    if(mode==='helm'){offset-=dx*k;elevation=limit(elevation+dy*k,-1.35,1.35);}
    else if(mode==='canoe'){
      const c=d.canoe.cam;c.yaw-=dx*k;c.pitch=limit(c.pitch+dy*k,-1.35,1.35);c.look=performance.now();
    }else if(w){w.camYaw-=dx*k;w.pitch=limit(w.pitch+dy*k,-1.35,1.35);w.look=performance.now();}
    return true;
  }
  // Normal FPS mouse capture begins on J or a single world click. If a
  // browser denies capture, moving the free pointer over the world still looks
  // without dragging. Touch/stylus and table-view gestures keep their old path.
  addEventListener('pointerdown',e=>{
    if(!active||xr()||e.target!==canvas||e.button!==0)return;
    // A closed inventory/chat search may still own text focus. Clicking the
    // game world explicitly returns input to play; never blur a live modal.
    if(e.pointerType==='mouse'&&preferredFirst()&&play()&&!blocked()&&!ctx.cursorBlocked?.()&&editable(document.activeElement))document.activeElement.blur?.();
    if(!canControl())return;
    if(e.pointerType==='mouse'&&canMouseLook()&&!ownLock){
      cursorFree=false;
      // Acquiring capture is not a gameplay click (no synthetic mousedown).
      if(lock()||lookRequested){e.preventDefault();e.stopImmediatePropagation();return;}
      hover={x:e.clientX,y:e.clientY};return;
    }
    if(!ownLock)drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  },true);
  addEventListener('pointermove',e=>{
    if(!active||xr())return;
    if(ownLock){e.stopImmediatePropagation();return;}
    if(e.pointerType==='mouse'&&canMouseLook()){
      if(cursorFree||e.target!==canvas){hover=null;return;}
      if(hover)look((e.clientX-hover.x)*.0022,(e.clientY-hover.y)*.0022);
      hover={x:e.clientX,y:e.clientY};
      // The separate orbit controller should never apply the same delta.
      e.stopImmediatePropagation();return;
    }
    hover=null;
    if(!drag||drag.id!==e.pointerId)return;
    const k=e.pointerType==='mouse'?.004:.006;
    look((e.clientX-drag.x)*k,(e.clientY-drag.y)*k);
    drag.x=e.clientX;drag.y=e.clientY;e.stopImmediatePropagation();
  },true);
  canvas.addEventListener('pointerleave',()=>{hover=null;});
  for(const type of ['pointercancel','pointerup'])addEventListener(type,e=>{if(drag?.id===e.pointerId)drag=null;},true);
  addEventListener('mousemove',e=>{
    if(!ownLock||!active||!canMouseLook())return;
    const x=e.movementX,y=e.movementY;
    if(!x&&!y)return;
    // Some browsers generate a recenter displacement immediately after
    // capture; don't jerk the camera when returning from an inventory/menu.
    if(freshCapture){freshCapture=false;if(performance.now()-captureAt<180&&Math.hypot(x,y)>220)return;}
    look(x*.0022,y*.0022);
  });
  function clearWalker(){
    if(lastW){lastW.eyeWall=0;eyeRay.barrel=null;}
    if(lastW){lastW.eyeView=false;lastW.eyeRay=null;lastW=null;}
  }
  const xrApi=navigator.xr, vrHelp=get('pv-help'), availability=get('pv-availability');
  const vrCard=availability?.closest('.settings-vr');
  const unavailable='Open the game in a WebXR-compatible headset browser to play in VR.';
  const returnCard=get('pv-return'), returnButton=get('pv-return-button'), returnNote=get('pv-return-note');
  let vrCheck=0, vrState='checking', returnArmed=false;
  const flatMenu=()=>{
    const shop=get('island-shop');
    return get('inv-panel')?.classList.contains('on') ||
      document.documentElement.classList.contains('isle-map-open') ||
      (shop && !shop.classList.contains('hidden')) || game.state==='shop';
  };
  function returnUi(flat=false) {
    if(!returnCard||!returnButton||!returnNote)return;
    if(game.state==='title'||game.state==='over'||!player()?.alive||spectating())returnArmed=false;
    // The original return-from-menu action doubles as the headset-only
    // Enter VR button when playing in detected flat first person. It still
    // requires a real button click to make the immersive request.
    const eligible=(returnArmed||autoFirst())&&!xr()&&!pending&&vrState==='ready';
    const note=eligible&&flat&&returnArmed;
    const ready=eligible&&!flat&&!flatMenu()&&canControl()&&!dock()?.viewSuspended&&!dock()?.posed&&!dock()?.walker?.w?.down;
    returnCard.hidden=!(note||ready);
    returnNote.hidden=!note;
    returnButton.hidden=!ready;
    const caption=tr(returnArmed?'Return to VR':'Enter VR');
    if(returnButton.textContent!==caption)returnButton.textContent=caption;
  }
  function showVr(state,message){
    vrState=state;
    if(availability)availability.textContent=message;
    if(vrCard)vrCard.dataset.vr=state;
    enter.disabled=state!=='ready'||pending||xr();
    if(vrHelp)vrHelp.hidden=state!=='ready';
    returnUi(returnArmed&&flatMenu());
  }
  function setDetectedHeadset(supported){
    const next=headsetBrowser(navigator.userAgent||'',supported,navigator.maxTouchPoints||0);
    if(next===detectedHeadset)return;
    detectedHeadset=next;
    labels();
  }
  async function checkVr(){
    const check=++vrCheck;
    if(!globalThis.isSecureContext||!xrApi?.isSessionSupported){
      setDetectedHeadset(false);showVr('unavailable',unavailable);
      return;
    }
    showVr('checking','Checking headset support…');
    let supportVerified=false;
    try {
      const supported=await xrApi.isSessionSupported('immersive-vr');
      if(check!==vrCheck)return;
      supportVerified=supported===true;
      setDetectedHeadset(supportVerified);
      if(!supported){showVr('unavailable',unavailable);return;}
      if(!vr){
        const {createHeadset}=await import('./headset.js');
        if(check!==vrCheck)return;
        vr=createHeadset(ctx,()=>{clearWalker();mode='';stations.reset();motion.reset();ctx.resize();enter.disabled=vrState!=='ready'||pending;returnUi(returnArmed&&flatMenu());},stations);
      }
      showVr('ready','Headset ready. Enter VR while playing (not while spectating).');
    }catch{
      if(check===vrCheck){if(!supportVerified)setDetectedHeadset(false);showVr('unavailable','Headset support could not be verified. Check browser permissions and reconnect your headset.');}
    }
  }
  xrApi?.addEventListener?.('devicechange',checkVr);
  checkVr();
  async function connectVr(fromMenuReturn, event){
    if(!vr||vrState!=='ready'||pending||xr())return;
    const message=fromMenuReturn?get('pv-return-status'):status;
    const d=dock();
    if(fromMenuReturn){
      if(event?.isTrusted!==true||!(returnArmed||autoFirst())||flatMenu()||!canControl()||d?.viewSuspended||d?.posed||d?.walker?.w?.down)return;
    }else if(spectating()||!player()?.alive||game.state!=='paused'){
      status.textContent='Join a game to enter VR.';return;
    }
    pending=true;enter.disabled=true;if(returnButton)returnButton.disabled=true;
    message.textContent='Connecting headset…';unlock();
    try {
      await vr.start();
      returnArmed=false;
      if (game.state==='paused')ctx.resume();
      message.textContent='';
    }catch(err){
      message.textContent='Could not enter VR. Try again or check headset permissions.';
      console.warn('[view] VR session unavailable',err);
    }finally{
      pending=false;enter.disabled=vrState!=='ready'||xr();if(returnButton)returnButton.disabled=false;
      returnUi(returnArmed&&flatMenu());
    }
  }
  enter.onclick=()=>connectVr(false);
  if(returnButton)returnButton.onclick=event=>connectVr(true,event);
  // The preferred camera never changes. A collision-compressed 3P boom
  // inside authored caves uses the actual eye/weapon path until clearance
  // remains stable; ordinary rooms, ship decks and manual FP stay unchanged.
  function caveEyeAllowed(d,w){
    if(preferredFirst()||xr()||!play()||blocked()||d?.viewSuspended||d?.posed||w?.down||
       !w?.active||w.ride||w.body?.swim||d?.walker?.freeSwim?.active||viewMode(d)!=='foot'||d?.poolShotEye)return false;
    return d?.world?.isCaveView?.(w.x,w.y+(w.stairOffset||0)+1.5-(w.cameraDrop||0),w.z)===true;
  }
  function begin(dt,frame){
    const d=dock(), w=d?.walker?.w;
    dtView=dt;
    const poolEye=d?.poolShotEye&&viewMode(d)==='foot';
    if(caveAuto&&!caveEyeAllowed(d,w)){caveAuto=false;caveSafe=0;}
    const desired=opts.first||xr()||poolEye||caveAuto||autoFirst();
    if(!desired&&d?.deckAtSea&&!d?.deckWake&&!d?.deckSeaManual)d.viewWalkDeck();
    if(!desired&&play()&&!d?.viewSuspended)useDistance(d,viewMode(d));
    // Only the captain's physical cabin supplies a fitted resting eye in flat-screen view.
    const cabinEye=preferredFirst()&&!xr()&&d?.ownCabinRestEye;
    const flat=(xr()||returnArmed)&&flatMenu();
    const next=desired&&play()&&!blocked()&&!(xr()&&flat)&&!d?.viewSuspended&&(!d?.posed||cabinEye)&&!w?.down;
    returnUi(flat);
    active=!!next;
    if((ownLock||lookRequested||hover)&&!canMouseLook())unlock();
    d?.viewSetDockHelm?.(active && !xr() && d.docking?.mode==='docked' && viewMode(d)==='helm' ? leaveDockWheel : null);
    if(!active){
      if(seaUI)seaUI.hidden=true;
      if(fade)fade.hidden=true;
      if(mode){motion.reset();stations.reset();}
      if(reticle.dataset.armed)delete reticle.dataset.armed;
      if(ownLock||lookRequested||drag||hover)unlock();
      clearWalker();mode='';lastBody=null;reticle.hidden=true;
      if(xr()&&!pending){
        if(flat&&!ctx.disabled()&&!spectating()&&player()?.alive&&!d?.viewSuspended&&!w?.down)returnArmed=true;
        vr.stop();
      }
      return;
    }
    const m=viewMode(d), isWalker=m==='foot'||m==='deck';
    if(m!==mode || (isWalker&&lastBody!==w?.body)){
      mode=m;lastBody=w?.body;offset=0;elevation=.09;drag=null;motion.reset();
      if(isWalker && !poolEye && !caveAuto && !w.ride && !w.freeSwimming){
        if(!(w.scopeLookUntil>performance.now()))w.pitch=cabinEye?(w.cabinRestPitch??0):0;
        delete w.scopeLookUntil;
      }
      if(m==='canoe')d.canoe.cam.pitch=.08;
      vr?.recenter();
    }
    if(lastW && (lastW!==w||!isWalker))clearWalker();
    if(isWalker){
      lastW=w;w.eyeView=true;w.look=performance.now();
      w.eyeRay=eyeRay;eyeRay.fov=opts.fov;eyeRay.immersive=xr();
      if(!xr()&&m==='foot'&&d.battle?.zone&&!w.ride&&!w.body?.swim&&d.world?.blocked){
        if(game.t>=nextCoverCheck||game.t<nextCoverCheck-.1){
          nextCoverCheck=game.t+.05;
          const x=Math.sin(w.camYaw),z=Math.cos(w.camYaw);
          d.world.layer?.(w.y);
          try{
            w.eyeWall=d.world.blocked(w.x+x*.58,w.z+z*.58)?1:d.world.blocked(w.x+x*.96,w.z+z*.96)?.55:0;
          }finally{d.world.layer?.(null);}
        }
      }else w.eyeWall=0;
    }
    if(xr()) vr.input(frame,dt,mode);
    if(isWalker)ray(d,w);
  }
  function storeEyeOrigin(d){
    const origin=mode==='deck'?d.viewWetRopeAim?.(pos,ropeAim)??pos:pos;
    origin.toArray(eyeRay.origin);
  }
  function ray(d,w){
    placeEye(pos,d,player(),mode);
    pos.y+=motion.eyes;
    storeEyeOrigin(d);
    const pitch=w.pitch-(d.battle?.tps?.st?.kick||0), cp=Math.cos(pitch);
    dir.set(Math.sin(w.camYaw)*cp,-Math.sin(pitch),Math.cos(w.camYaw)*cp);
    if(xr())vr.aim(dir);
    dir.toArray(eyeRay.direction);
  }
  const lensGuard=createAvatarLensGuard(camera);
  let applied=false, oldNear, oldFov, oldZoom, oldView, oldActor, wasVisible, hiddenShovel, thirdNear=null;
  function apply(){
    const d=dock(), p=player();
    // Observe the final clamped orbit from this frame, not the previous
    // frame. A narrow doorway must not show a blank local avatar for even
    // one draw; begin() installs the real eye ray/weapon controls now.
    const previous=caveAuto;
    if(caveEyeAllowed(d,d?.walker?.w)){
      if(lensGuard(d?.pirate?.object)){caveAuto=true;caveSafe=0;}
      else if(caveAuto){caveSafe+=Math.min(.05,dtView);if(caveSafe>=.18){caveAuto=false;caveSafe=0;}}
    }else{caveAuto=false;caveSafe=0;}
    if(previous!==caveAuto)begin(dtView);

    if(!active||!play()||d?.viewSuspended||viewMode(d)!==mode){reticle.hidden=true;return;}
    const w=d?.walker?.w, sea=mode==='helm', canoe=mode==='canoe';
    const c=canoe?d.canoe.cam:null;
    const data=d?.pirate?.object?.userData,vrNow=xr()?vr:null;
    motion.tick(dtView,game.t,w,data,mode,vrNow,quiet);
    placeEye(pos,d,p,mode);
    const station=stations.update(motion,pos,d,p,mode,vrNow,quiet);
    if(station.reset){
      offset=0;elevation=(stations.side||stations.boarding)?0:.09;station.reset=false;
      if(sea)vrNow?.face(p.yaw+station.offset);
    }
    if(fade){fade.hidden=!station.fade||xr();if(!fade.hidden)fade.style.opacity=station.fade;}
    stationLabels(d,p,sea);
    const deckYaw=mode==='deck'?(d.deckYaw||0):0;
    const yaw=sea?p.yaw+offset+station.offset:canoe?c.yaw:w.camYaw+deckYaw;
    if(motion.kind==='ladder'){
      motion.heading+=deckYaw;
      for(const pt of motion.reach){
        if(deckYaw)pt.applyAxisAngle(camera.up,deckYaw);
        if(mode==='deck')pt.add(d.pirate.object.position);
        else {pt.x+=w.x;pt.y+=w.y;pt.z+=w.z;}
      }
    }else if(motion.kind==='zip'){
      motion.heading=w.yaw;
      for(let i=0;i<2;i++)motion.contacts[i]=!!d.zipline?.viewGrip?.(i,motion.reach[i]);
      // Set the eyes just aft of the trolley bar, without changing drop physics.
      pos.x-=Math.sin(w.yaw)*.32;pos.z-=Math.cos(w.yaw)*.32;pos.y-=.18;
    }else if(!sea&&!canoe)pos.y+=motion.eyes;
    if(mode==='foot'&&!vrNow&&w.body?.swim&&!w.freeSwimming&&!w.body.air&&!w.body.hop&&d.isSurfaceSeaSwim?.()){
      pos.y=surfaceSwimEye(pos.y,ctx.drawnSeaSurface?.(pos.x,pos.z,game.t));
    }
    const tps=(!sea&&!canoe)?d.battle?.tps:null;
    const pitch=sea?limit(elevation+station.pitch,-1.41,1.41):canoe?c.pitch:w.pitch-(tps?.st.kick||0);
    if(!Number.isFinite(pos.x+pos.y+pos.z+yaw+pitch))return;
    oldNear=camera.near;oldFov=camera.fov;oldZoom=camera.zoom;oldView=camera.view;
    original.copy(camera.position);rotation.copy(camera.quaternion);applied=true;
    camera.near=.085;
    camera.fov=motion.kind==='wheel'&&!vrNow?wheelFov(opts.fov,camera.aspect):opts.fov;
    camera.view=null;
    camera.zoom=tps?.on?(tps.st.eyeZoom||1):1;
    camera.position.copy(pos);
    // Only the displayed eye releases from the rope. `pos` still feeds aim.
    if(mode==='foot'&&!vrNow)d.viewWetRopeEye?.(camera.position);
    camera.rotation.set(-pitch,Math.PI+yaw,motion.lean,'YXZ');
    if(xr())vr.place(pos,camera,mode,station.fade);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    if(!vrNow&&!sea&&!canoe)w?.casinoLens?.(); // blackjack reserves room beside the physical view
    const rig=d?.battle?.rig, reload=rig?.st?.reloadTime;
    const charging=!!(tps?.on && reload>0 && rig.st.reloadLength>0);
    const kind=charging?'reload':d?.battle?.zone===1?'blade':'dot';
    if(reticle.dataset.armed!==kind)reticle.dataset.armed=kind;
    reticle.hidden=xr()||(!!tps?.on&&!charging)||sea||!!w?.cabinRestPitch||motion.kind==='ladder'||(motion.kind==='zip'&&!tps?.on);
    if(charging&&!xr())reticle.style.setProperty('--pv-loaded',Math.round(360*limit(1-reload/rig.st.reloadLength,0,1))+'deg');
    if(!sea&&!canoe){
      if(!xr())camera.getWorldDirection(dir).toArray(eyeRay.direction);
      storeEyeOrigin(d);
    }
  }
  function beforeDraw(){
    const d=dock();
    if(!applied){
      // A clipped orbit may sit close to a solid wall. The usual .5 m
      // near plane can cut a hole into it at a glancing angle. Temporarily
      // fit only the affected interior lens, leaving gameplay rays intact.
      if(viewMode(d)==='foot'&&d?.onFoot&&!d?.inHull&&!d?.posed&&!d?.viewSuspended&&!ctx.disabled?.()&&!spectating?.()){
        const next=d?.world?.indoorCameraNear?.(camera);
        if(Number.isFinite(next)&&next<camera.near-1e-4){
          thirdNear=camera.near;camera.near=next;camera.updateProjectionMatrix();
        }
      }
      const thirdActor=viewMode(d)!=='helm' && !ctx.disabled?.() && !spectating?.()
        ? d?.pirate?.object : null;
      if(lensGuard(thirdActor)){
        oldActor=thirdActor;wasVisible=oldActor.visible;oldActor.visible=false;
      }
      return;
    }
    lensGuard(null);
    const sea=mode==='helm';
    oldActor=sea?player().mesh.userData.captainMesh:d?.pirate?.object;
    if(oldActor){wasVisible=oldActor.visible;oldActor.visible=false;}
    if(!sea&&d?.walker?.w?.cabinRestPitch){hands?.hide();if(xr())vr.hud(mode);return;}
    hands ||= createViewHands(scene);
    motion.dig=!sea&&!xr()&&motion.kind==='ground'?localDigFrame(oldActor):null;
    if(motion.dig?.tool?.visible){
      hiddenShovel=motion.dig.tool;hiddenShovel.visible=false;
    }
    hands.update(camera,mode==='foot'?d?.battle:null,d?.walker?.w,mode,game.t,xr()?vr:null,motion,sea ? oldActor?.userData : d?.pirate?.viewLook || oldActor?.userData);
    if(xr())vr.hud(mode);
  }
  function restore(){
    if(hiddenShovel){hiddenShovel.visible=true;hiddenShovel=null;}
    if(oldActor)oldActor.visible=wasVisible;
    oldActor=null;
    if(thirdNear!==null){camera.near=thirdNear;thirdNear=null;camera.updateProjectionMatrix();}
    if(!applied)return;
    stations.hide();hands?.hide();
    camera.position.copy(original);camera.quaternion.copy(rotation);
    camera.fov=oldFov;camera.near=oldNear;camera.zoom=oldZoom;camera.view=oldView;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();applied=false;
  }
  return { begin,apply,beforeDraw,restore,reset,startAtHelm,look,toggle,cycleView,labels,padLeaveHelm:()=>deckAction(true),
    shot(side){if(active&&mode==='helm'){stations.shot(side,xr()?vr:null);stationLabels(dock(),player(),true);}},
    get station(){return stations.side;},get movement(){return motion.kind;},
    get immersive(){return xr();},get xrCamera(){return vr?.camera;},
    get presenting(){return !!renderer.xr.isPresenting;},
    get steering(){return xr()?vr.steering:0;},
    get firstPerson(){return active;},get caveFallback(){return caveAuto;},get requested(){return preferredFirst();}
  };
}
