// Harbor adapter. The walker still owns input, camera collision, grounding and
// foot snapshots. Only a seated or performing captain yields locomotion.
import * as THREE from 'three';
import { audioState } from '../audio.js';
import { BONES, rig, arm, leg, eul, sm } from '../onfoot/swimPose.js';
import { EMOTE_POSES } from '../onfoot/emotePose.js';
import { createPub } from './pub.js';
import { prepareTavernAlbedos,keepTavernAlbedos } from './albedos.js';
import { clipBoom, seats, toLocal, toHarbor } from './layout.js';

const MOVE = ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
const KEYS = ['E','Q','H'];
const SIT_OFFSET = .06; // .52 m chair top, .46 m hip height on the native seated rig
const heading = yaw => yaw - Math.PI/2;
const upper = ['head','upperarm.R','forearm.R'];
const jig = EMOTE_POSES[7];
const localArm = new THREE.Vector3(), elbow = new THREE.Vector3();
let mugModel;

function mug() {
  if (!mugModel) {
    mugModel = new THREE.Group();
    mugModel.name = 'tavern_tankard';
    const brass = new THREE.MeshStandardMaterial({color:0xe1a048,metalness:.55,roughness:.37});
    function add(geo,mat,x,y) {
      const m = new THREE.Mesh(geo,mat);
      m.position.set(x,y,0);
      mugModel.add(m);
    }
    add(new THREE.CylinderGeometry(.092,.099,.21,12),new THREE.MeshStandardMaterial({color:0x783b18}),0,0);
    for (const y of [-.09,.088]) add(new THREE.CylinderGeometry(.103,.103,.026,12),brass,0,y);
    add(new THREE.CylinderGeometry(.088,.088,.037,12),new THREE.MeshStandardMaterial({color:0xffe3af}),0,.112);
    add(new THREE.TorusGeometry(.068,.014,6,12),brass,-.102,0);
  }
  return mugModel.clone();
}

// Runs in PirateGLB's normal post-mixer pass. One shared hook, inert after
// leaving, including when the game keeps a distant pirate parked for reuse.
function tavernBones() {
  const a = this.tavernMotion;
  if (!a) return;
  const r = rig(this);
  if (!r) return;
  const {B,R,dir} = r;
  const S = a.target ||= Object.fromEntries(BONES.map(n=>[n,new THREE.Quaternion()]));
  if (a.dance) {
    const t = (a.beat % 4) * jig.dur/4;
    jig.f(S,R,dir,t,t/jig.dur);
    for (const n of BONES) B[n].quaternion.slerp(S[n], Math.min(1,a.time*6));
    this.motionV8?.jig(t,Math.min(1,a.time*6));
    return;
  }
  if (a.remoteSit) {
    // Remote shore physics sends an ordinary idle clip. Mirror the local
    // walker 'sit' stance without advancing the remote mixer a second time.
    eul(S,R,'root',0,0,0);
    eul(S,R,'spine',.10+.012*Math.sin(a.time*2),0,0);
    eul(S,R,'head',.13,.07*Math.sin(a.time*.65),0);
    for (const side of ['L','R']) {
      arm(S,R,dir,side,.22,-.32,.92,.5);
      leg(S,R,side,-1.5,1.45,.06);
    }
    for (const n of BONES) B[n].quaternion.copy(S[n]);
  }
  if (!a.cup) return;
  // Raise the cup, tip it for two sips, then lower it onto the table.
  const k = sm(.25,1.18,a.time)*(1-sm(2.8,3.72,a.time));
  const sip = k*(.84+.16*Math.sin(a.time*7));
  eul(S,R,'head',.06-.27*sip,.12*k,0);
  arm(S,R,dir,'R',.36,-.72+.73*k,.66,.8+.94*k);
  for (const n of upper) B[n].quaternion.copy(S[n]);
  // Resolve the hand from the forearm's bind direction. The low and high
  // LODs share these bones, including outfits without a separate hand bone.
  const fore = B['forearm.R'];
  a.axis ||= fore.position.clone().normalize().applyQuaternion(R['forearm.R'].clone().invert());
  fore.updateWorldMatrix(true,false);
  elbow.setFromMatrixPosition(fore.matrixWorld);
  localArm.copy(a.axis).transformDirection(fore.matrixWorld).multiplyScalar(.26).add(elbow);
  a.root.worldToLocal(localArm);
  a.cup.position.copy(localArm);
  a.cup.position.x += .10;
  a.cup.position.y += .07;
  a.cup.rotation.set(-.68*sip,0,-.12*k);
}

function release(a) {
  if (a.model?.tavernMotion === a) a.model.tavernMotion = null;
  a.cup?.removeFromParent();
}

// A rear view can land inside a nearby wall. Check the two table-side
// angles once on entry, then leave orbit and zoom entirely to the walker.
function frameSeat(w) {
  const eye = new THREE.Vector3();
  const d = Math.min(w.dist,3.85), pitch = .26;
  let best = -1;
  for (const off of [1.02,-1.02,1.6,-1.6,2.18,-2.18]) {
    const yaw = w.yaw+off;
    eye.set(w.x-Math.sin(yaw)*d*Math.cos(pitch), w.y+1.7+Math.sin(pitch)*d,
      w.z-Math.cos(yaw)*d*Math.cos(pitch));
    clipBoom(eye,w.x,w.y+1.5,w.z);
    const reach = Math.hypot(eye.x-w.x,eye.z-w.z);
    if (reach>best) {best=reach; w.camYaw=yaw;}
    if (best>3) break;
  }
  w.pitch = pitch;
  w.dist = d;
}

export async function createNativeTavern({world,walker,pirate,fnet,battle,myId,low,camera,canvas,blocked,deliver,stillNeeded=()=>true}) {
  const w = walker.w, actors = new Map();
  let ready = false, lock = null, grace = 0, frame = 0, priorZoom = null;
  if (!stillNeeded()) return null;
  const albedos = await prepareTavernAlbedos(low);
  if (!keepTavernAlbedos(albedos,stillNeeded)) return null;
  const pub = createPub({parent:world.tavernRoot, low, myId, deliver, place, pose, camera, canvas, walker, pirate,albedos});

  function halt() {
    for (const code in w.keys) w.keys[code] = false;
    w.joy.on = false;
    w.joy.x = w.joy.y = 0;
    w.jumpQ = false;
    w.speed = w.vy = 0;
    w.drags.clear();
  }
  function place(x,z,yaw) {
    if (!ready || !w.active) return;
    [w.x,w.z] = toHarbor(x,z);
    w.yaw = heading(yaw);
    w.y = w.body.y = world.ground(w.x,w.z);
    w.camYaw = w.yaw+.52;
    w.pitch = .29;
    w.air = w.body.air = false;
    w.body.vy = 0;
    w.look = performance.now();
    halt();
    pirate.object.position.set(w.x,w.y,w.z);
    pirate.object.rotation.set(0,w.yaw,0);
  }
  function unlock() {
    if (lock && w.rest === lock) w.rest = null;
    if (priorZoom != null) { w.dist = priorZoom; priorZoom = null; }
    lock = null;
  }
  function pose(kind) {
    if (kind === 'idle' || kind === 'off' || !ready || pub.worldSports) { unlock(); return; }
    if (!lock) {
      if (battle?.stance) battle.setStance(0,true);
      walker.cancelCrouch?.();
      halt();
      grace = .26;
      pirate.object.userData.emote = null;
    }
    lock = pub.seat >= 0 || kind === 'sit' ? 'sit' : 'tavern';
    w.rest = lock;
  }
  function stand() {
    if (!pub.posed && !lock) return false;
    pub.stand();
    unlock();
    return true;
  }
  function before(dt,ashore,present=ashore) {
    if (!ashore && ready && w.active && !w.ride && pub.seat >= 0) {
      const [hx,hz] = toHarbor(seats[pub.seat].x,seats[pub.seat].z);
      if (Math.hypot(hx-w.x,hz-w.z) < .5) stand();
    }
    ready = ashore;
    const [x,z] = toLocal(w.x,w.z);
    const sound = audioState();
    pub.tick(dt,x,z,ready,sound.muted || !present,sound.master*sound.music,present);
    if (ready && pub.worldSports) { unlock(); pub.moveSportsWalker(); return; }
    if (!ready || !pub.posed) { unlock(); return; }
    pose(pub.kind);
    if (pub.modal) { halt(); return; }
    grace -= dt;
    if (grace <= 0 && (w.jumpQ || MOVE.some(k=>w.keys[k]) ||
      (w.joy.on && Math.hypot(w.joy.x,w.joy.y)>.17))) stand('move');
  }
  function prompts() {
    if (!ready) return null;
    if (pub.modal) return [];
    if (pub.kind === 'off' || blocked() || w.air || w.slide) return null;
    const choices = pub.prompt();
    if (!choices?.length) return null;
    return choices.slice(0,KEYS.length).map(({label},i)=>({
      label:String(label).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'),
      key:KEYS[i], primary:i===0, fn() {
        if (!ready || pub.modal || !w.active || blocked() || w.air) return;
        if (battle?.stance) battle.setStance(0,true);
        pub.use(i);
      }
    }));
  }
  function animate(root,kind,index,remote,dt) {
    const seat = seats[index];
    if (seat) {
      const [hx,hz] = toHarbor(seat.x,seat.z);
      root.position.set(hx,world.ground(hx,hz)+SIT_OFFSET,hz);
      root.rotation.set(0,heading(seat.yaw),0);
    }
    const remoteSit = remote && !!seat, dance = kind === 'dance', drink = kind === 'drink';
    if (!remoteSit && !drink && !dance) return;
    const model = root.userData.v4 || root.children.find(o=>o.userData.v4)?.userData.v4;
    if (!model?.addPost) return;
    let a = actors.get(root);
    if (!a || a.model !== model || a.kind !== kind) {
      if (a) release(a);
      a = {root,model,kind,time:0,dance};
      if (drink) {
        a.cup = mug();
        a.cup.position.set(-.31,1,.46);
        root.add(a.cup);
      }
      actors.set(root,a);
      model.tavernMotion = a;
      model.addPost('tavern',tavernBones,4);
    }
    a.time += dt;
    a.frame = frame;
    a.remoteSit = remoteSit;
    if (dance) {
      // The music clock stops when the game is muted or the browser blocks
      // audio playback. The visual jig must keep time in either case.
      const beat = pub.music?.playing ? pub.music.beat : null;
      a.beat = Number.isFinite(beat) && beat !== a.lastBeat ? beat :
        (a.beat ?? 0)+dt*(pub.music?.bpm || 107)/60;
      a.lastBeat = beat;
    }
  }
  function after(dt) {
    ++frame;
    if (lock && ready) {
      if (pub.seat >= 0 && priorZoom == null) {
        priorZoom = w.dist;
        frameSeat(w);
      }
      animate(pirate.object,pub.kind,pub.seat,false,dt);
      // Walker's bed branch intentionally omits its camera. Keep the regular
      // orbit, touch drag and wall checks for this open room.
      if (!w.camHook) walker.snapCam();
    }
    if (ready) for (const [id,p] of fnet.peers) {
      const guest = pub.social.get(id);
      if (!guest || guest.kind === 'idle' || !p.pirate.object.visible || p.cn || p.fy != null) continue;
      animate(p.pirate.object,guest.kind,guest.seat,true,dt);
    }
    for (const [obj,a] of actors) if (a.frame !== frame) {
      release(a);
      actors.delete(obj);
    }
  }
  function reset() {
    ready = false;
    pub.music?.pause();
    pub.reset();
    unlock();
    for (const a of actors.values()) release(a);
    actors.clear();
  }
  return {pub,before,after,prompts,stand,reset,
    get posed(){return pub.posed;}, get modal(){return pub.modal;},
    netState:pub.social.netState,onPeer:pub.social.onPeer};
}
