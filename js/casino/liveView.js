import {mobileTableView,closeTableCamera} from './mobileTableView.js';
// [Emerly] LIVE ROULETTE v654: the table view. Pressing E at the hall's roulette table flies the camera over the REAL table (top-down on a
// phone in portrait, angled on a wide screen) and every tap / click is raycast onto the 3D felt (js/island/liveWheel.js) to find the bet spot.
// The camera is driven through walker.w.camHook (the same hook the musket camera and the indoor camera use) and is handed back on exit.
// Esc / X in the HUD (js/casino/liveTable.js) exits. No walker, no table (?livewheel=0) or an island viewer = null (the pop-up is used instead).
import * as THREE from 'three';
import { getLiveTable, fromLocal, PANEL_CX, PANEL_CZ, FELT_TOP, PW, PH } from '../island/liveWheel.js';
import { hitSpot, clock } from './liveRoulette.js';
import { serverNow } from './liveStore.js';
import { WHEEL_X } from '../island/liveWheel.js';

export function enterTableView({ tableView, onTap, onHover, insets = { top: 110, bottom: 225 } }) {
  try { globalThis.__ensureCasinoTables?.(); } catch {}   // [v659] the 3D tables are lazy: build them now if the player got here first
  const T = getLiveTable(tableView?.tableId), cam = tableView?.camera, W = tableView?.walker?.w, canvas = tableView?.canvas;
  if (!T || !cam || !W || !canvas) return null;
  const dummy = new THREE.PerspectiveCamera(), ray = new THREE.Raycaster(), V = new THREE.Vector3(), tgt = new THREE.Vector3(), pos = new THREE.Vector3(), up = new THREE.Vector3(), ez = new THREE.Vector3(), ex = new THREE.Vector3();
  const prev = W.camHook || null, prevNear = cam.near; let alive = true, near = prevNear;
  const goal = () => {
    const G = T.group; G.updateWorldMatrix(true, false);
    const H = innerHeight || 800, asp = (innerWidth || 400) / H, tn = Math.tan(THREE.MathUtils.degToRad(cam.fov || 50) / 2);
    ex.set(1, 0, 0).transformDirection(G.matrixWorld); ez.set(0, 0, 1).transformDirection(G.matrixWorld);
    if (asp < 1) {   // phone portrait: the felt runs up the screen (wheel end on top), straight down
      // [v668] during the roll and the winning number the phone camera frames the WHEEL (it was off the top of the screen), then goes back to the felt
      // [v670] BANKSY pt2969u: the WHOLE table (wheel + felt, so the winning highlight shows) all round long, fitted to the screen from the FOV
      const f = Math.max(0.35, (H - insets.top - insets.bottom) / H), vis = Math.max(3.1 / f, 1.3 / asp), d = vis / (2 * tn);
      up.copy(ex); V.set(-0.02, FELT_TOP, 0); G.localToWorld(tgt.copy(V));
      tgt.addScaledVector(up, -((insets.bottom - insets.top) / 2 / H) * vis);
      pos.copy(tgt); pos.y += d; pos.addScaledVector(ez, d * 0.12); near = Math.max(prevNear, d - 1.25);   // from above: clip the table lamp, chains and ceiling between the camera and the felt
    } else {          // wide screen: angled from the players' side, wheel + felt in frame
      near = prevNear; up.set(0, 1, 0); V.set(-0.1, FELT_TOP, 0.05); G.localToWorld(tgt.copy(V));
      const d = Math.max(1.7, Math.min(4, (3.5 / 2) / (tn * asp))), a = THREE.MathUtils.degToRad(64);
      tgt.y -= ((insets.bottom - insets.top) / 2 / H) * 2 * d * tn * 0.6; pos.copy(tgt); pos.y += d * Math.sin(a); pos.addScaledVector(ez, d * Math.cos(a));
    }
    dummy.position.copy(pos); dummy.up.copy(up); dummy.lookAt(tgt);
  };
  const worldEye = !!tableView.worldEye;
  const mobile=mobileTableView(), portrait=()=>innerWidth<innerHeight;
  const part=()=>clock(serverNow()).phase==='bets'?'felt':'wheel';
  const close=mobile?closeTableCamera(cam,canvas,T.group,
    ()=>part()==='felt'?[PANEL_CX-PW/2-.035,PANEL_CX+PW/2+.035,FELT_TOP+.008,PANEL_CZ-PH/2-.035,PANEL_CZ+PH/2+.035]:[WHEEL_X-.56,WHEEL_X+.56,1.02,-.56,.56],
    ()=>[document.querySelector('.lr-ov.hud .lr-top'),document.querySelector('.lr-ov.hud .lr-ph'),document.querySelector('.lr-ov.hud [data-k=game]')],()=>portrait()&&part()==='felt'):null;
  if (!worldEye || close) W.camHook = (dt) => {
    if (!alive) return; if(close){T.setPortrait?.(portrait()&&part()==='felt');close.tick();}else{goal(); const k = 1 - Math.exp(-Math.min(0.1, dt || 0.016) * 5);
    cam.position.lerp(pos, k); cam.quaternion.slerp(dummy.quaternion, k); if (Math.abs(cam.near - near) > 0.01) { cam.near += (near - cam.near) * k; cam.updateProjectionMatrix(); }}
    if (W.joy) { W.joy.on = false; W.joy.x = 0; W.joy.y = 0; } if (W.keys) for (const c in W.keys) W.keys[c] = false;
  };
  tableView.lock?.(true); T.setView(true); document.body.classList.add('pfp-seated');   // [v671] hide the E LIVE ROULETTE prompt while seated
  // taps: raycast onto the felt panel
  const rect = () => canvas.getBoundingClientRect();
  const pick = (e) => { const r = rect(); if (!r.width || !r.height) return null; T.felt.updateWorldMatrix(true, false); ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -(((e.clientY - r.top) / r.height) * 2 - 1) }, cam);
    const hit = ray.intersectObject(T.felt, false)[0]; if (!hit) return null; const p = T.group.worldToLocal(hit.point.clone()), [fx, fy] = fromLocal(p.x, p.z); return hitSpot(fx, fy); };
  let down = null;const touches=new Set();let multi=false;
  const own = (e) => e.target === canvas;
  const onDown = (e) => {
    if(!own(e))return;
    if(close&&e.pointerType==='touch'){touches.add(e.pointerId);if(touches.size>1){multi=true;down=null;e.stopImmediatePropagation();return;}}
    if (e.button !== 0 || e.isPrimary === false || e.shiftKey || document.pointerLockElement === canvas || multi || (close&&!close.revision)) return;
    if (!worldEye || close) e.stopImmediatePropagation();
    down = { x:e.clientX, y:e.clientY, t:performance.now(), id:e.pointerId, part:part(), portrait:portrait(), revision:close?.revision };
  };
  const onUp = (e) => {
    if(close&&e.pointerType==='touch'){touches.delete(e.pointerId);if(multi){if(!touches.size)multi=false;down=null;return;}}
    if (down?.id !== e.pointerId) return;
    const d = down; down = null;
    if (!own(e)) return;
    if (!worldEye || close) e.stopImmediatePropagation();
    if ((!close||d.part==='felt'&&part()==='felt'&&d.portrait===portrait()&&d.revision===close.revision) && !d.moved && Math.hypot(e.clientX-d.x,e.clientY-d.y) < 12 && performance.now()-d.t < 700) onTap?.(pick(e));
  };
  const onMove = (e) => {
    if (down?.id === e.pointerId && Math.hypot(e.clientX-down.x,e.clientY-down.y) >= 6) down.moved = true;
    if (!own(e)) return;
    if (worldEye && !close) return; // let the normal first-person drag look update the same camera as the felt ray
    if (e.pointerType === 'mouse') { e.stopImmediatePropagation(); onHover?.(pick(e)); }
    else if (down) e.stopImmediatePropagation();
  };
  const cancel = (e) => { down = null;if(e?.type==='pointercancel'){touches.delete(e.pointerId);if(!touches.size)multi=false;}else{touches.clear();multi=false;} };
  const stop = (e) => { if (own(e)) e.stopImmediatePropagation(); };
  // In eye view, capture is observation only: a drag or cancel cannot place a chip.
  const ev = [['pointerdown',onDown],['pointerup',onUp],['pointermove',onMove],['pointercancel',cancel],['blur',cancel]];
  if (!worldEye || close) ev.push(['mousedown',stop],['mouseup',stop],['click',stop],['touchstart',stop],['touchend',stop],['wheel',stop],['contextmenu',stop]);
  for (const [n,f] of ev) addEventListener(n,f,{capture:true,passive:false});
  return { exit() {
    if (!alive) return; alive = false;
    for (const [n,f] of ev) removeEventListener(n,f,{capture:true});
    if (!worldEye || close) {
      W.camHook = prev;close?.dispose();
      if (cam.near !== prevNear) { cam.near = prevNear; cam.updateProjectionMatrix(); }
    }
    document.body.classList.remove('pfp-seated'); T.setView(false); tableView.lock?.(false);
  } };
}
