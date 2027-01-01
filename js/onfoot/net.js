import {accessoriesFromWire,accessoryWire} from '../treasureAccessories.js';
import {collectionTrimFromWire} from '../collectionAuthority.js';
// [Emerly] PUMPFUN PIRATES: other pirates on foot in YOUR harbor room. No new service and no extra messages: the on-foot pose
// rides inside the state each client already sends to its room at the transport tick (js/transport.js batches + suppresses
// idle states), as two small fields:
//   dk: berth id your ship is moored at ('' = at sea)      ft: [x, z, yaw*100, speed*10] while you walk ('' = aboard)
// Keep the existing walking-model budget independent of room occupancy.
import { arrivals, nearRank } from '../dock/remoteWork.js';
import * as THREE from 'three';
import { alignRemoteCanoe, seatCanoeRider, CANOE_CREW_BENCHES } from './canoeSeat.js';
import { makeCanoeMesh } from '../dock/canoe.js';
import { currentFootSkin } from './skinChoice.js';
import { skinCode, skinName } from './footSkin.js';
import { ladderWeight, readStance, stanceCode, shoreHangCode, shoreHang } from './stanceMotion.js';
import { loadPirate } from './pirate.js';
import { jumpArc } from './walker.js';
import { newBody, placeBody, stepBody, jumpBody, poseBody, waterFX, bodyFX } from './physics.js'; // [Raul] remote pirates fall + swim too
import { zipGrip } from '../dock/zipline.js'; // [Emerly zipline-v2] peer overhead grip while fy
import { applyGear, cleanWire, gearFromWire, knownGearSkin, EYE_SWATCHES } from '../pirateGear.js';
import { createFollowers } from './followers.js'; // [remote-crew] their shore crew walks behind them here too
import { shoreCrewGear, crewWeaponsOf } from '../crewV4.js';
import { crewGear, crewFromWire, crewOutfitToneFromWire, crewColorFromWire } from '../crewLoadout.js';
import { createPetFollower } from './pets.js'; // [Raul items redo 2] their ground pet follows them here too (from 'gr', no new message)
import { localWireLook, decodeWeaponLook, setObjLook, wsyncOn } from './weaponLook.js'; // [Raul weapon-sync] 'wl' = rarity + musket attachments
import { isNetId } from '../safe.js'; // [security H5] // [Timothy] their shop gear ('gr')

const FT_MS = 330; // on-foot pose send interval (ms)
const WSYNC_ON = wsyncOn(); // [weapon-sync] &wsync=0 = no 'wl' sent / read
function nameTag(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.font = '40px "Just Another Hand", cursive'; const w = Math.min(248, g.measureText(text).width + 28);
  g.fillStyle = 'rgba(22,22,22,0.78)'; g.beginPath(); g.roundRect?.(128 - w / 2, 8, w, 48, 22); g.fill?.();
  g.fillStyle = '#ffcd77'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true, fog: false })); s.scale.set(2.4, 0.6, 1); s.renderOrder = 8; return s;
}
function disposeNameTag(tag) {
  if (!tag) return;
  tag.removeFromParent();
  tag.material.map.dispose();
  tag.material.dispose();
}
// River canoes ride roughly +20m at Gilly's dock. Trust the existing
// packet only for visuals and require the matching local water elevation
// before rendering a canoe above the previous sea-height envelope.
export function validatedPeerCanoe(cn,ft,world){
  if(!Array.isArray(cn)||cn.length!==3||!cn.every(Number.isFinite)||Math.abs(cn[1])>=1||Math.abs(cn[2])>=1)return null;
  const water=world?.canoeHydro?.(ft[0],ft[1]);
  if(Number.isFinite(water)&&water>2)return Math.abs(cn[0]-water)<=1.9?cn:null;
  return Math.abs(cn[0])<20?cn:null;
}
// Distinguish a late-arriving walker underground from a captain on the
// surface above. Never reuse fy (zipline/ladder), and never trust a supplied
// height as a collision/damage value. The code must match the exact receiver
// survey at the quantized sent pose. 0/absent is the legacy surface path.
export function fallsPoseCode(w,ft,world){
  if(!w||!ft||w.ride||w.swim||w.body?.swim||!Number.isFinite(w.y))return 0;
  const local=world?.peerFallsFloor?.(w.x,w.z,w.y);
  if(!Number.isFinite(local))return 0;
  const bed=world.peerFallsFloor(ft[0],ft[1]);
  return Number.isFinite(bed)&&Math.abs(local-bed)<1.5?Math.round(bed*10):0;
}
export function validatedPeerFalls(code,ft,world){
  if(!Number.isInteger(code)||code<20||code>320||!Array.isArray(ft)||ft.length!==4||!ft.every(Number.isFinite))return false;
  const bed=world?.peerFallsFloor?.(ft[0],ft[1]);
  return Number.isFinite(bed)&&Math.round(bed*10)===code;
}
export function peerFallsVisual(p,world){
  if(!p.fallsHint||p.cn||p.fy!=null){p.fallsPose=null;return null;}
  const bed=world?.peerFallsFloor?.(p.x,p.z);
  if(!Number.isFinite(bed)){p.fallsPose=null;return null;}
  // Separate presentation body; p.body remains the original simulation
  // consumed by battle targeting and other game systems.
  const V=p.fallsPose ||= newBody();
  V.y=V.last=bed;
  return V;
}
// A separate optional, quantized visual hint is constrained to the
// surveyed staircase, gallery or climbable top. Old clients simply omit it.
export function rookHeightCode(w,ft,world){
 if(!w||w.ride||w.air||w.body?.air||w.swim||w.body?.swim||!Number.isFinite(w.y))return 0;
 const h=world?.rookPoseFloor?.(ft[0],ft[1],w.y);
 return Number.isFinite(h)&&Math.abs(h-w.y)<.75?Math.round(h*10):0;
}
export function validatedRookHeight(code,ft,world){
 if(!Number.isInteger(code)||code<1||code>2300||!Array.isArray(ft)||ft.length!==4||!ft.every(Number.isFinite))return null;
 const h=world?.rookPoseFloor?.(ft[0],ft[1],code/10);
 return Number.isFinite(h)&&Math.abs(h-code/10)<.75?h:null;
}
export function createFootNet({ scene, low, world, docking, maxPeers = 3, getCamera = null, scopeTarget = null, crewSeats = null, spectatorRoster = null, followerStance = null, crewSafe = null, shoreAllowed = ()=>true }) {
  const peers = new Map();
  // Presentation-only scope roster. The existing room supplies these
  // positions; the normal 3-player combat/crew model budget is unchanged.
  const scopeRoster=new Map(), scopeModels=new Map();
  const SCOPE_LIMIT=13, SCOPE_RADIUS=150;
  function rememberScopePeer(m,ft){
    if(!ft){if('ft' in m)scopeRoster.delete(m.i);return;}
    if(!scopeRoster.has(m.i)&&scopeRoster.size>=16){
      const oldest=[...scopeRoster].sort((a,b)=>a[1].heard-b[1].heard)[0];
      scopeRoster.delete(oldest[0]);
    }
    scopeRoster.set(m.i,{m,ft,heard:performance.now()});
  }
  function clearScope(){
    scopeRoster.clear();
    for(const {pirate} of scopeModels.values())pirate.dispose();
    scopeModels.clear();
  }
  function tickScope(dt,now,viewer=null){
    const target=viewer||scopeTarget?.(),want=new Map();
    const entries=viewer?[...scopeRoster].sort((a,b)=>(a[0]===viewer.id?-1:b[0]===viewer.id?1:Math.hypot(a[1].ft[0]-viewer.x,a[1].ft[1]-viewer.z)-Math.hypot(b[1].ft[0]-viewer.x,b[1].ft[1]-viewer.z))):scopeRoster;
    const limit=viewer?(low?2:3):SCOPE_LIMIT;
    for(const [id,row] of entries){
      if(now-row.heard>6000){scopeRoster.delete(id);continue;}
      if(!target||peers.has(id)||(!viewer&&row.m.cn)||(id!==viewer?.id&&Math.hypot(row.ft[0]-target.x,row.ft[1]-target.z)>SCOPE_RADIUS)||want.size>=limit)continue;
      want.set(id,row);
    }
    let spawned=false,retired=false;
    for(const [id,p] of scopeModels){
      p.pirate.object.visible=want.has(id);
      if(!want.has(id)&&!retired){p.pirate.dispose();scopeModels.delete(id);retired=true;}
    }
    for(const [id,row] of want){
      const {m,ft}=row;
      let p=scopeModels.get(id);
      if(!p){
        if(spawned)continue;spawned=true; // at most one lightweight model per frame
        const look={skin:[...id].reduce((a,c)=>a+c.charCodeAt(0),0)%5,hair:id.charCodeAt(id.length-1)%5};
        const pirate=loadPirate({look,low:true,outline:false,bodyFromGear:true});
        scene.add(pirate.object);p={pirate,x:ft[0],z:ft[1],yaw:ft[2]/100,key:''};scopeModels.set(id,p);
      }
      const gw=cleanWire(m.gr),sk=knownGearSkin(m.sk)?m.sk:'classic',key=gw+'|'+sk;
      if(p.key!==key){p.key=key;applyGear(p.pirate,gearFromWire(gw),{skin:sk});}
      p.pirate.object.userData.footSkin=skinName(m.fs);
      const k=1-Math.exp(-dt*8);p.x+=(ft[0]-p.x)*k;p.z+=(ft[1]-p.z)*k;
      const angle=ft[2]/100-p.yaw;p.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*k;
      const known=validatedRookHeight(m.rh,ft,world);
      let ground=known==null?world.groundAtHeight?.(p.x,p.z,viewer?1e4:-1e4)??world.ground(p.x,p.z):world.rookPoseFloor?.(p.x,p.z,known)??known;
      if(viewer){const falls=validatedPeerFalls(m.fc,ft,world)?world.peerFallsFloor?.(p.x,p.z):null;const water=world.water?.(p.x,p.z);if(Number.isFinite(falls))ground=falls;else if(Number.isFinite(water))ground=Math.max(ground,water);const fy=Number.isFinite(m.fy)&&m.fy!==0?m.fy/10:null;if(fy!=null&&fy>=-10&&fy<=250&&Math.abs(fy-ground)<90)ground=fy;}
      if(!Number.isFinite(ground)){p.pirate.object.visible=false;continue;}
      p.pirate.object.visible=true;p.pirate.object.position.set(p.x,ground,p.z);p.pirate.object.rotation.y=p.yaw;
      p.pirate.update(dt,Math.max(0,Math.min(12,ft[3]/10)),null);
    }
  }
  // [dock-lag] BANKSY t3070u "lag when other players are loading in and out": a pirate going back aboard (or stepping off again) used to
  // dispose + rebuild their pirate, gear, name tag, shore crew and pet each time. Now they are PARKED (hidden, kept ~20 s) and reused when they
  // step ashore again: no rebuild, no re-dress, no new canvas name tag. Parked figures are freed one per frame after the grace period.
  const parked = new Map(), PARK_MS = 20000, spawnQ = new Map();
  function hidePeer(p) { arrivals.remove(p); p.queuedCrew = false; p.pirate.object.visible = false; if (p.tag) p.tag.visible = false; if (p.canoe) p.canoe.visible = false; try { p.crew?.exit?.(); } catch {} for (const c of p.crew?.list || []) c.p.object.visible = false; try { p.pet?.exit?.(); } catch {} }
  function park(id) { const p = peers.get(id); if (!p) return; peers.delete(id); hidePeer(p); p.parkedAt = performance.now(); const old = parked.get(id); if (old && old !== p) dropParked(old); parked.set(id, p); }
  function dropParked(p) { if (p.canoe) { p.canoe.removeFromParent(); p.canoe.traverse(o => o.geometry?.dispose()); } p.pet?.dispose(); p.crew?.dispose(); p.pirate.object.removeFromParent(); p.pirate.dispose(); disposeNameTag(p.tag); }
  const laterDrop = [];
  function cancelSpawn(id) {
    const task = spawnQ.get(id);
    if (task) { arrivals.remove(task); spawnQ.delete(id); }
  }
  function queueSpawn(m) {
    const task = spawnQ.get(m.i) || {};
    task.m = m; task.at = performance.now();
    spawnQ.set(m.i, task);
    arrivals.add(task, () => {
      spawnQ.delete(m.i);
      if (!peers.has(m.i) && peers.size < maxPeers && performance.now() - task.at < 6000)
        onPeerState(task.m, true);
    }, () => nearRank(getCamera?.(), { x:task.m.ft[0], z:task.m.ft[1] }));
  }
  const CREW_N = typeof location !== 'undefined' && /[?&](followers|rcrew)=0(&|$)/.test(location.search) ? 0 : low ? 1 : 2, CREW_PEERS = low ? 2 : 3; // [remote-crew] &rcrew=0 = off
  let ftLast = '', ftAt = 0, fcLast=0,rhLast=0;
  function netState(me, fast = false) { // fields merged into YOUR outgoing room state; the walk pose refreshes at most ~3 Hz (FT_MS), so the
    // transport (which only sends changed fields) adds ~3 small messages / s while you walk and nothing while you stand still
    const now = performance.now();
    if (me.active && me.w.ride) fast = true; // [Emerly zipline] sliding: send the pose at the fast rate
    if (!me.active) {ftLast='';fcLast=rhLast=0;} else if (!ftLast || now - ftAt >= (fast ? 90 : FT_MS)) { ftAt = now; const q = fast ? 10 : 2; ftLast = [Math.round(me.w.x * q) / q, Math.round(me.w.z * q) / q, Math.round(me.w.yaw * 20) * 5, Math.round(me.w.speed * 2) * 5]; fcLast=fallsPoseCode(me.w,ftLast,world);rhLast=rookHeightCode(me.w,ftLast,world); }
    // [v106] fj: your jump counter (changes once per jump; the transport only sends changed fields, older clients ignore it)
    // [weapon-sync] wl: your sword / musket rarity + fitted musket attachments (one int 0..511, js/onfoot/weaponLook.js; STATIC in transport.js)
    return { fs: skinCode(currentFootSkin()), fp: me.active ? (shoreHangCode(me.w) ?? stanceCode(me.w)) : 0,
      dk: docking.berth && docking.mode === 'docked' ? docking.berth.id : '', ds: docking.fresh?.() ? 1 : 0, ft: ftLast, fc:me.active&&Array.isArray(ftLast)?fcLast:0, rh:me.active&&Array.isArray(ftLast)?rhLast:0, ...(WSYNC_ON ? { wl: localWireLook() } : {}),   // [v152] ds = 1 for a few s after the join spawn moored you (older clients ignore it)
      ...(me.active && me.w.jumps ? { fj: me.w.jumps } : {}), ...(me.active && (me.w.ride || me.w.zipSent) ? { fy: (me.w.zipSent = !!me.w.ride) ? Math.round(me.w.y * 10) : 0 } : {}) }; // [Emerly zipline] fy = your height x10 while riding (0 = back on the ground)
  }
  function onPeerState(m, spawning = false) { // a peer's state (any transport); m.i = id, m.n = name
    if (!m || !isNetId(m.i)) return null;
    // A deferred avatar rebuild replays visual state only; it must not
    // revive an obsolete berth claim or produce a discarded relocation.
    const moved = !spawning && typeof m.dk === 'string' ? docking.onPeer(m.i,m.dk,m.ds===1?1:0) : null;
    let p = peers.get(m.i);
    const ft = Array.isArray(m.ft) && m.ft.length === 4 && m.ft.every(Number.isFinite) ? m.ft : null;
    // Coliseum benches use every valid room pose, independent of the walking-model budget below.
    if (!spawning) {spectatorRoster?.observe(m.i, ft, 'ft' in m, m.fy, m.cn);rememberScopePeer(m,ft);}
    if (ft) {
      if (!p && parked.has(m.i)) { p = parked.get(m.i); parked.delete(m.i); p.pirate.object.visible = true; if (p.tag) p.tag.visible = true; p.body = null; p.heard = performance.now(); p.x = p.tx = ft[0]; p.z = p.tz = ft[1]; peers.set(m.i, p); if (shoreAllowed() && p.crew && !p.crew.active) { try { p.crew.enter(); } catch {} } }
      if (!p && !spawning) {
        if (peers.size < maxPeers) queueSpawn(m);
        return moved;
      }
      if (!p) { if (peers.size >= maxPeers) return moved; const look = { skin: [...m.i].reduce((a, c) => a + c.charCodeAt(0), 0) % 5, hair: m.i.charCodeAt(m.i.length - 1) % 5 };
        const pirate = loadPirate({ look, low, bodyFromGear: true, voiceKey: m.i }); /* [v112] their BODY pick rides in 'gr' */ scene.add(pirate.object); p = { id: m.i, pirate, gw: null, tag: null, x: ft[0], z: ft[1], yaw: ft[2] / 100, tx: ft[0], tz: ft[1], tyaw: ft[2] / 100, speed: 0, heard: 0, name: '' }; peers.set(m.i, p); }
      p.pirate.object.userData.footSkin = skinName(m.fs);
      p.pirate.object.userData.smugglerCarry = Array.isArray(m.mc) && m.mc.length === 5 && m.mc[0] === 1;
      p.scuba=m.sc===1; // appearance only; never an entitlement or reward claim
      if('ba' in m)p.crewStance=Array.isArray(m.ba)&&m.ba.length>=7&&!m.ba[6] ? (m.ba[0]===1?1:m.ba[0]===2?2:0) : 0;
      // Existing battle state already carries the actually drawn model indices.
      // Keep them for visual follower weapons, including free/holstered gear.
      if('ba' in m){const ba=m.ba,sw=Array.isArray(ba)&&Number.isInteger(ba[5])&&ba[5]>=0&&ba[5]<128?ba[5]:null,mu=Array.isArray(ba)&&Number.isInteger(ba[7])&&ba[7]>=0&&ba[7]<128?ba[7]:null;
        if(p.crewWeaponLook?.sword!==sw||p.crewWeaponLook?.musket!==mu)p.crewWeaponLook={sword:sw,musket:mu};}
      p.footPose = m.fp === 2 ? 2 : m.fp === 1 ? 1 : 0;
      if (Number.isFinite(m.fj) && m.fj !== p.fj) { if (p.fj !== undefined) p.jt = performance.now(); p.fj = m.fj; } // [v106] they jumped: play the arc here
      const gw = cleanWire(m.gr), sk = knownGearSkin(m.sk) ? m.sk : 'classic', ec = Number.isInteger(m.ec) && m.ec > 0 && m.ec <= EYE_SWATCHES.length ? m.ec : 0, nt=collectionTrimFromWire(m.nc),tj=accessoriesFromWire(m.tj),gk = gw + '|' + sk + '|' + ec+'|'+nt+'|'+accessoryWire(tj); if (gk !== p.gw) { p.gw = gk; const g = {...gearFromWire(gw),trim:nt,treasureRing:tj.ring,treasureNecklace:tj.necklace}; p.petId = g.parrot; p.capG = g; p.ck = null; /* [crew-weapons] their crew re-reads the captain's weapons */ applyGear(p.pirate, { ...g, eyeColor: ec }, { skin: sk }); } // [v115] + eye colour ('ec') // validated; missing = shirtless; clothes = their ship skin ('sk')
      { const ck = String(m.cr ?? '') + '|' + String(m.cc ?? '')+'|'+String(m.co??'')+'|'+collectionTrimFromWire(m.ncc); if (ck !== p.ck) { p.ck = ck; p.crewG = shoreCrewGear({ ...crewGear({ ...crewFromWire(m.cr), crewtrim:collectionTrimFromWire(m.ncc),crewhatColor: crewColorFromWire(m.cc),crewoutfitColor:crewOutfitToneFromWire(m.co) }), ...crewWeaponsOf(p.capG) }); } p.sk = sk; } // [remote-crew] their Crew Shop loadout ('cr' / 'cc', already sent)
      { const lk = decodeWeaponLook(WSYNC_ON ? m.wl : 0); if (lk !== p.look) { p.look = lk; setObjLook(p.pirate.object, lk); } } // [weapon-sync] their look -> held + holstered weapons (battle.js / carryWeapons.js)
      p.cn=validatedPeerCanoe(m.cn,ft,world);
      p.ladder = ladderWeight(m.fp,m.fy);
      p.shoreHang = !p.cn && shoreHang(m.fp,m.fy);
      p.fy = Number.isFinite(m.fy) && (p.ladder != null || m.fy !== 0) ? m.fy / 10 : null;
      p.fallsHint=!p.cn&&p.fy==null&&validatedPeerFalls(m.fc,ft,world);
      p.rookHeight=m.rh?validatedRookHeight(m.rh,ft,world):null;
      p.fallsHintKnown=m.fc===0||p.fallsHint; // [Emerly zipline] riding a zipline: their height
      if (typeof m.pc === 'string') p.pc = m.pc.slice(0, 8); // [v340] Harbor squad party tag for on-foot minimap colors
      p.tx = ft[0]; p.tz = ft[1]; p.tyaw = ft[2] / 100; p.tspeed = ft[3] / 10; p.heard = performance.now();
      const name = String(m.n ?? p.name ?? '').replace(/[<>&"'`\\]/g, '').slice(0, 20) || 'PIRATE';
      if (name !== p.name) { p.name = name; disposeNameTag(p.tag); p.tag = nameTag(name); p.pirate.object.add(p.tag); p.tag.position.y = 2.75; }
    } else if (p && ('ft' in m)) park(m.i); // they went back aboard (parked, reused if they step ashore again)
    else if (!p && ('ft' in m)) cancelSpawn(m.i);
    else if (p) p.heard = performance.now();
    return moved;
  }
  function drop(id, forgetBerth=true) { if(forgetBerth)scopeRoster.delete(id); if(forgetBerth)docking.dropPeer(id); spectatorRoster?.forget(id); cancelSpawn(id); arrivals.remove(peers.get(id)); const pk = parked.get(id); if (pk) { parked.delete(id); laterDrop.push(pk); } const p = peers.get(id); if (!p) return; if (p.canoe) { p.canoe.removeFromParent(); p.canoe.traverse(o => o.geometry?.dispose()); } p.pet?.dispose(); p.crew?.dispose(); p.pirate.dispose(); disposeNameTag(p.tag); peers.delete(id); }
  const fx = waterFX(scene, low);
  function crewCount() { let n = 0; for (const q of peers.values()) if (q.crew) n++; return n; }
  function tick(dt) {
    const now = performance.now(), camera = getCamera ? getCamera() : null;
    for (const [id, p] of parked) if (now - p.parkedAt > PARK_MS) { parked.delete(id); laterDrop.push(p); }
    if (laterDrop.length) dropParked(laterDrop.shift()); // [dock-lag] free at most one parked pirate per frame
    for (const [id, p] of peers) {
      if (now - p.heard > 6000) { drop(id,false); continue; }
      const k = Math.min(1, dt * 8); p.x += (p.tx - p.x) * k; p.z += (p.tz - p.z) * k; let d = p.tyaw - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); p.yaw += d * k;
      p.speed += ((p.tspeed || 0) - p.speed) * k;
      if (!p.body) { p.body = newBody(); placeBody(p.body, world, p.x, p.z, world.layer ? 1e4 : null); } /* [roundabout-bridge] first seen on a high bridge's deck strip = up on the deck (the wire has no height; one under it drops down as they walk off the strip) */ stepBody(p.body, world, p.x, p.z, dt, p.speed); const visualFalls=peerFallsVisual(p,world);if(!visualFalls)bodyFX(fx, p.body, p.x, p.z, p.speed, dt, world.water);
      if (p.jt && p.jt !== p.jtH) { p.jtH = p.jt; if (p.body.swim) jumpBody(p.body, 0); }   // [Raul swim-anim] they jumped in deep water: the surface kick here too
      const visual=visualFalls||p.body;
      const jh = p.jt && !visual.swim && !visual.hop ? jumpArc((now - p.jt) / 1000) : 0; if (p.jt && now - p.jt > 900) p.jt = 0;
      const riding = p.fy != null, ladder = p.ladder != null && riding, heldLedge = riding && p.shoreHang;
      if (riding) {
        const B = p.body;
        B.y = p.fy; B.air = B.hop = B.swim = false;
        B.off = B.vy = B.wade = B.climb = 0; B.ev = null;
      } // [Emerly zipline] pin peer height to the cable
      const st = poseBody(p.pirate.object, visual, p.x, p.z, p.yaw, p.fy != null ? 0 : p.speed, now / 1000, p.fy != null ? 0 : jh);
      // Only adjust the displayed model. A normal jump onto a crate
      // may never have sent a ride pose. The old stair hint is optic-only.
      const target=scopeTarget?.();
      if(p.rookHeight!=null&&!riding&&!p.cn){
        const scope=target&&Math.hypot(p.x-target.x,p.z-target.z)<SCOPE_RADIUS;
        const y=scope?world.rookPoseFloor?.(p.x,p.z,p.rookHeight):
          world.ledgePoseFloor?.(p.x,p.z,p.rookHeight);
        if(Number.isFinite(y))p.pirate.object.position.y=y+jh;
      }
      readStance(p.pirate.object.userData, p.footPose, !p.cn && p.fy == null && !visual.swim &&
        !visual.climb && !p.pirate.object.userData.air);
      const poseData = p.pirate.object.userData;
      if (ladder) {
        const height = p.climbY == null ? p.fy : p.climbY + (p.fy-p.climbY)*(1-Math.exp(-dt*17));
        p.pirate.object.position.y = p.climbY = height;
        poseData.ladderStep = height / .32;
        poseData.ladderSpacing = .32;
        poseData.ladderOver = p.ladder;
      } else if (p.climbY != null) {
        p.climbY = null;
        delete poseData.ladderStep; delete poseData.ladderSpacing; delete poseData.ladderOver;
      }
      // Display only the surveyed shore hold, not a zipline overhead bar.
      // Moving pull-ups retain the established legacy animation.
      if(heldLedge){
        poseData.swimK=.12;poseData.hanging=true;
        // Surveyed hang anchors are lip-.90 and .50/.52/.54m from lip.
        poseData.lipHeight=.90;poseData.lipReach=.52;
      }else if(poseData.hanging){
        delete poseData.hanging;delete poseData.lipHeight;delete poseData.lipReach;
        if(st!=='climb'&&st!=='hop')delete poseData.swimK;
      }
      zipGrip(p.pirate, riding && !ladder && !heldLedge, dt); // [Emerly zipline-v2] both arms up on the bar
      p.pirate.object.userData.canoeSeat = !!p.cn;
      if (p.cn) { p.pirate.object.position.y = p.cn[0]; p.pirate.object.rotation.set(p.cn[1], p.yaw, p.cn[2], 'YXZ'); }
      const peerScuba=!!(p.scuba&&!p.cn&&!riding&&(visual.swim||(visual.air&&visual.hop)||visual.wade>=.23));
      p.pirate.setScubaOutfit(peerScuba);
      p.pirate.update(dt, p.cn || p.fy != null ? 0 : p.speed, p.cn ? 'canoe' : ladder ? 'ladder' : heldLedge ? 'climb' : st);
      if (p.cn) {
        if (!p.canoe) { p.canoe = makeCanoeMesh(); scene.add(p.canoe); }
        alignRemoteCanoe(p.pirate.object, p.canoe);
      } else if (p.canoe) p.canoe.visible = false;
      if (shoreAllowed() && CREW_N && !p.crew && !p.queuedCrew && p.body && crewCount() < CREW_PEERS) {
        p.queuedCrew = true;
        arrivals.add(p, () => {
          p.queuedCrew = false;
          if (!shoreAllowed() || peers.get(id) !== p || !p.body || p.crew || crewCount() >= CREW_PEERS) return;
          const W = { get x() { return p.x; }, get z() { return p.z; }, get yaw() { return p.yaw; }, get y() { return p.body?.y ?? 0; }, get jumps() { return p.fj | 0; }, get speed() { return p.speed || 0; } };
          p.crew = createFollowers({ scene, world, walker: { w: W }, low, count: CREW_N, gearOf: () => p.crewG, weaponLookOf: () => p.look, colorsOf: () => ({ skin: p.sk || 'classic' }), crewSafe, mirror:(obj,dt,suppress,fight=0,skirmish=null)=>followerStance?.(obj,skirmish&&suppress?0:fight||(suppress||p.cn||p.ladder!=null?0:p.crewStance),dt,p.look,!!fight&&!skirmish,skirmish,p.crewWeaponLook,p.capG) }); p.crew.enter();
        }, () => nearRank(getCamera?.(), p) + 60);
      }
      if(!shoreAllowed()){if(p.crew?.active)p.crew.exit();}
      else if(p.crew&&!p.crew.active)p.crew.enter();
      if (shoreAllowed() && !p.cn) for (const c of p.crew?.list || []) delete c.p.object.userData.canoeSeat;
      if(shoreAllowed()) {
      p.crew?.setSeats(!p.cn && p.fy==null ? crewSeats?.(id) || null : null);
      p.crew?.setScubaOutfit(peerScuba);p.crew?.update(dt, camera);
      if (p.cn && p.canoe) for (const [i, c] of (p.crew?.list || []).entries()) {
        if (i >= CANOE_CREW_BENCHES.length) { c.p.object.visible = false; continue; }
        seatCanoeRider(c.p, p.canoe, CANOE_CREW_BENCHES[i], dt);
      }
      }
      if (p.petId && p.petId !== 'none') (p.pet ||= createPetFollower({ scene, world, low })).update(dt, p, { camera, pirateObj: p.pirate.object, petId: p.petId }); else if (p.pet) { p.pet.dispose(); p.pet = null; }
    }
    tickScope(dt,now);
    fx?.update(now); // one shared ripple pool, even after the final swimmer exits
  }
  function clear() { clearScope();for (const id of spawnQ.keys()) cancelSpawn(id); for (const id of [...peers.keys()]) drop(id); for (const p of parked.values()) dropParked(p); parked.clear(); while (laterDrop.length) dropParked(laterDrop.shift()); }
  // Spectator uses only the already received cosmetic pose and bounded
  // scope models. No berth claim, follower combat, shop, or writable state.
  function observeSpectator(m,foot){
    if(!isNetId(m?.i))return;
    if(!foot){scopeRoster.delete(m.i);return;}
    if(Array.isArray(m.ft)&&m.ft.length===4&&m.ft.every(Number.isFinite))rememberScopePeer(m,m.ft);
  }
  function spectatorPose(id){const p=scopeModels.get(id),o=p?.pirate?.object;if(!o?.visible||!scopeRoster.has(id))return null;return{x:p.x,z:p.z,yaw:p.yaw,height:o.position.y};}
  function forgetSpectator(id){scopeRoster.delete(id);const p=scopeModels.get(id);if(p){p.pirate.dispose();scopeModels.delete(id);}}
  function tickSpectator(dt,viewer){tickScope(dt,performance.now(),viewer);}
  return { peers, netState, onPeerState, tick, clear, drop,observeSpectator,spectatorPose,forgetSpectator,tickSpectator,clearSpectator:clearScope };
}
