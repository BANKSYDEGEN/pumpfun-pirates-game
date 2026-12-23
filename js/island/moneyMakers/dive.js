import { FOOT_SWIM } from '../coast.js';
import { placeBody } from '../../onfoot/physics.js';
// A local dive ride, like a ladder/zipline: the regular swimmer takes over at the same surface spot.
// Site IDs and payout are handled by moneyMakers/index, not by the dive or its timing UI.
const beats = {
  chest: [['BRUSH AWAY THE SILT', 0.4, 0.46, 2.2], ['FREE THE WRECK CHAIN', 0.68, 0.38, 1.9], ['LIFT THE RUSTED LATCH', 0.34, 0.33, 1.8]],
  clam: [['CLEAR THE SHELL SEAM', 0.5, 0.48, 2.35], ['PRY THE SHELL OPEN', 0.68, 0.4, 2.0]],
};
const mix = (a, b, t) => a + (b - a) * t;
const clamp = v => Math.min(1, Math.max(0, v));
const ease = v => v*v*(3-2*v);
const SWIM_FLOAT = FOOT_SWIM.float;
const REACH = 0.92;
export function glintDirection(dx,dz,heading) {
  if(![dx,dz,heading].every(Number.isFinite)||Math.hypot(dx,dz)<.05)return 'ahead';
  const delta=Math.atan2(dx,dz)-heading, a=Math.atan2(Math.sin(delta),Math.cos(delta));
  if(Math.abs(a)<.34)return 'ahead';
  if(Math.abs(a)>2.68)return 'behind';
  return a>0?'right':'left';
}
export function createSalvageDive({ walker, world, pirate, camera, marker, ui, toast = () => {}, gather, oxygen=null }) {
  const w = walker.w;
  const s = { on: false, d: null, phase: '', o2: 100, stage: 0, cursor: 0 };
  let st, ride, look, pending = false;
  const field = (obj, key, original, own) => { if (obj[key] === own) obj[key] = original; };
  function clear() {
    if (!st) return;
    const ownsRide=w.ride===ride;
    field(w, 'ride', st.ride, ride); field(w, 'camHook', st.camHook, look);
    if(ownsRide){
      if(w.ridePose==='swim')w.ridePose=st.ridePose;
      w.jumpQ=false;
      if(pirate?.object)pirate.object.userData.swimK=st.swimK;
    }
    pirate?.setScuba?.(false);st = null;
    s.on = false; s.d = null; s.phase = ''; const m = marker?.(); if (m) m.visible=false; ui.show(false);
  }
  function stop() {
    if (!st) return;
    // Explicit cancellation uses the current wave and the normal body
    // placement, not the wave height saved when the dive started.
    if(w.ride===ride){
      const {x,z}=st, y=(world.water(x,z)??(st.y+SWIM_FLOAT))-SWIM_FLOAT;
      Object.assign(w,{x,z,y,speed:0,air:false,vy:0});
      if(w.active && w.body){
        placeBody(w.body,world,x,z,y);
        Object.assign(w,{y:w.body.y,swim:w.body.swim,wade:w.body.wade});
      }
    }
    clear();
  }
  function ascent(success = false, message = '') {
    if (!st || s.phase === 'surface') return;
    s.phase = 'surface'; st.elapsed = 0; st.ascent = [w.x, w.y, w.z];
    st.ascentTime = Math.min(3.1, Math.max(0.45, Math.abs(st.y - w.y) / 4));
    st.success = success; st.message = message;
    show();
  }
  const range = () => st ? Math.hypot(st.site.x - w.x, st.site.z - w.z) : Infinity;
  function show() {
    if (!st) return;
    const b = st.sequence[s.stage], t = s.phase;
    const [name, center, width] = b || ['', 0.5, 0];
    const m = marker?.();
    if (m) {
      m.visible = t === 'search' || t === 'release';
      if (m.visible) {
        m.position.set(st.site.x, st.floor + 0.73 + Math.sin(st.time * 2.7)*0.12, st.site.z);
        m.rotation.y = st.time * 1.7;
      }
    }
    const receipt=oxygen?.(); if(oxygen)s.o2=receipt?Math.max(0,Math.min(100,receipt.airLeft/receipt.maxAir*100)):null;
    ui.set(s.o2, s.stage / st.sequence.length, t === 'descend' ? 'FOLLOW THE BUOY LINE' : t === 'search' ? (s.d.kind === 'chest' ? 'SEARCH THE WRECK' : 'SEARCH THE CLAM BED') : t === 'surface' ? 'RETURNING TO THE SURFACE' : name,
      { timing: t === 'release', cursor: s.cursor, center, width, name: st.site.where,
        underwater: w.y < (world.water(w.x,w.z) ?? w.y) - 1.8,
        airLabel:oxygen?(receipt?(receipt.drowning?'OUT OF AIR · SURFACE':((receipt.entitled?'SCUBA · ':'')+'O₂ '+Math.ceil(receipt.airLeft)+'s / '+receipt.maxAir+'s')):'O₂ · SYNCING'):null,
        hint: t === 'descend' ? 'Descending to the seabed…' : t === 'search' ? (range() <= REACH ? 'Salvage within reach. Inspect it.' : `Glint ${glintDirection(st.site.x-w.x,st.site.z-w.z,w.camYaw??st.dir)} · ${range().toFixed(1)} m`) :
          t === 'surface' ? (st.success ? 'Salvage secured. Bringing it up…' : 'Heading back without salvage.') :
          st.miss > 0 ? 'The tool slipped. Wait for green.' : 'Act as the needle crosses the green band.' });
  }
  function act() {
    if (!st) return false;
    if (s.phase === 'search' && range() <= REACH) { s.phase = 'release'; st.elapsed = 0; s.cursor = 0; show(); return true; }
    if (s.phase !== 'release') return false;
    const [, center, width] = st.sequence[s.stage];
    if (Math.abs(s.cursor - center) <= width * 0.5) {
      s.stage++; st.elapsed = 0; s.cursor = 0; st.miss = 0;
      if (s.stage === st.sequence.length) { ascent(true); return true; }
    } else {
      if(!oxygen)s.o2 = Math.max(0, s.o2 - 8); st.miss = 1.2;
      if (!oxygen&&s.o2 <= 0) ascent(false, 'OUT OF BREATH · NO SALVAGE');
    }
    show();
    return true;
  }
  const leave = () => ascent(false, 'SURFACED · NO SALVAGE');
  function start(d) {
    if (st || pending || !w.active || w.ride || w.rest || w.freeSwimming || !d || !beats[d.kind] || Math.hypot(w.x-d.x,w.z-d.z) > 3.45) return false;
    const surface = world.water(w.x,w.z), water = world.water(d.x,d.z), bottom = world.ground(d.x,d.z);
    if (!Number.isFinite(surface) || !Number.isFinite(water) || !Number.isFinite(bottom) || surface-world.ground(w.x,w.z) < 1.45 || water-bottom < 2.5) {
      toast('SWIM OUT TO THE BUOY FIRST'); return false;
    }
    const y = surface - SWIM_FLOAT, floor = bottom + 0.38;
    const a = Math.atan2(d.x-w.x, d.z-w.z);
    const dir = Math.hypot(d.x-w.x,d.z-w.z)>0.1 ? a : w.yaw || 0;
    // Leave a real search swum with WASD or the usual virtual / pad stick. Pick the
    // nearest viable offset on this side of the wreck, never an above-water prop.
    let sx = d.x, sz = d.z, f0 = floor;
    for (const turn of [0,.55,-.55,1.1,-1.1,Math.PI]) {
      const x=d.x-2.5*Math.sin(dir+turn), z=d.z-2.5*Math.cos(dir+turn), g=world.ground(x,z), sw=world.water(x,z);
      if (sw == null || sw-g < 2.5 || world.blocked?.(x,z)) continue;
      sx=x; sz=z; f0=g+0.38; break;
    }
    st = { site:d, sequence:beats[d.kind], x:w.x,y,z:w.z, originY:w.y, floor, sx, sz, f0, elapsed:0, miss:0, dir, time:0,
      depthTime: Math.min(3.1,Math.max(1.1,(y-floor)/3.5)), ride:w.ride, camHook:w.camHook, ridePose:w.ridePose, swimK:pirate?.object?.userData?.swimK };
    Object.assign(s,{ on:true,d,phase:'descend',o2:100,stage:0,cursor:0 });
    w.jumpQ = false; w.ridePose = 'swim';
    look = () => {
      if (!camera || !st) return;
      const a = (w.camYaw ?? st.dir), bx = w.x - 2.5 * Math.sin(a), bz = w.z - 2.5 * Math.cos(a);
      const depth = w.y - st.floor, ground = world.ground(bx,bz);
      // A closer boom when a rock would intersect the underwater camera.
      if (ground > w.y+0.45) camera.position.set(w.x-0.65*Math.sin(a), w.y+1.35, w.z-0.65*Math.cos(a));
      else camera.position.set(bx, w.y+Math.min(1.55,1.13+depth*0.25), bz);
      camera.lookAt(mix(w.x,d.x,0.70), Math.max(st.floor-0.12,w.y+0.12), mix(w.z,d.z,0.70));
    };
    if (camera) w.camHook = look;
    ride = w.ride = dt => {
      dt = Math.min(0.1, Math.max(dt, 0));
      st.elapsed += dt; st.time += dt; st.miss -= dt;
      if (!oxygen&&s.phase !== 'surface') {
        s.o2 = Math.max(0,s.o2-dt*3.6);
        if (s.o2 <= 0) ascent(false, 'OUT OF BREATH · NO SALVAGE');
      }
      if (s.phase === 'descend') {
        const t = ease(clamp(st.elapsed/st.depthTime));
        w.x = mix(st.x,st.sx,t); w.z = mix(st.z,st.sz,t); w.y = mix(st.originY,st.f0,t);
        if (t === 1) {
          s.phase = 'search'; st.elapsed = 0;
          if (range() > 0.1) w.camYaw = Math.atan2(d.x-w.x,d.z-w.z);
        }
      } else if (s.phase === 'search') {
        const K = w.keys || {}, joy = w.joy;
        const f = joy?.on ? -joy.y : +(K.KeyW || K.ArrowUp || false) - +(K.KeyS || K.ArrowDown || false);
        const b = joy?.on ? joy.x : +(K.KeyD || K.ArrowRight || false) - +(K.KeyA || K.ArrowLeft || false);
        const mag = Math.hypot(f,b), heading=w.camYaw ?? st.dir;
        if (mag > 0.12) {
          const k = dt * 2.4 / Math.max(1,mag), dx = Math.sin(heading)*f+Math.cos(heading)*b, dz = Math.cos(heading)*f-Math.sin(heading)*b;
          const nx=w.x+dx*k, nz=w.z+dz*k, gy=world.ground(nx,nz), sw=world.water(nx,nz);
          if (Math.hypot(nx-d.x,nz-d.z) < 4.2 && sw != null && sw-gy > 2.3 && !world.blocked?.(nx,nz)) {
            w.x=nx; w.z=nz; w.y=mix(w.y,gy+0.38,Math.min(1,dt*10)); st.dir=Math.atan2(dx,dz);
          }
        }
      } else if (s.phase === 'release') {
        const p = st.elapsed/st.sequence[s.stage][3];
        s.cursor = 1 - Math.abs(1 - p%2);
      } else if (s.phase === 'surface') {
        const t = ease(clamp(st.elapsed/st.ascentTime));
        w.x = mix(st.ascent[0],st.x,t); w.z = mix(st.ascent[2],st.z,t);
        w.y = mix(st.ascent[1],(world.water(st.x,st.z)??(st.y+SWIM_FLOAT))-SWIM_FLOAT,t);
        if (t === 1) {
          const {success,site,message} = st; clear();
          if (success) { pending = true; Promise.resolve().then(() => gather(site)).catch(() => toast('SALVAGE COULD NOT BE CLAIMED')).finally(() => { pending = false; }); }
          else if (message) toast(message);
          return 'done';
        }
      }
      pirate?.setScuba?.(w.y < (world.water(w.x,w.z)??w.y)-1.8);
      w.yaw = st.dir;
      if (pirate?.object) pirate.object.userData.swimK = st.time*1.75;
      show();
      return 'active';
    };
    ui.show(true); show();
    return true;
  }
  function actions() {
    if (!st) return null;
    if (w.ride !== ride) { clear(); return null; }
    return {
      a: s.phase === 'search' && range() <= REACH ? { label: s.d.kind==='chest' ? 'TRACE THE CHAIN' : 'INSPECT THE CLAM', key:'E', tag:'collect', primary:true, fn:act }
        : s.phase === 'release' ? {label:'WORK THE SALVAGE', key:'E', tag:'collect', primary:true, fn:act} : null,
      b: s.phase !== 'surface' ? { label:'SURFACE', key:'Q', tag:'surface', fn:leave } : null,
    };
  }
  return { state:s,start,act,leave,stop,actions };
}
